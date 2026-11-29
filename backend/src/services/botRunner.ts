import { Types } from 'mongoose';
import { BotFlow, IBotFlow } from '../models/BotFlow';
import { Lead, ILead } from '../models/Lead';
import { Conversation, IConversation } from '../models/Conversation';
import { sendWhatsAppTextMessage, sendWhatsAppChoicesMessage } from './whatsappService';
import { broadcastRealtimeEvent } from '../utils/realtimeEvents';

/**
 * Helper: Sync message into Omnichannel Conversation (Inbox)
 */
export async function syncConversationMessage(
  organizationId: Types.ObjectId | string,
  contactName: string,
  contactPhone: string,
  content: string,
  sender: 'contact' | 'agent' | 'system' = 'contact',
  channel: 'whatsapp' | 'instagram' = 'whatsapp'
): Promise<IConversation | null> {
  try {
    const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
    const cleanPhone = contactPhone.replace(/\D/g, '');
    const searchRegex = cleanPhone.length >= 10 ? new RegExp(cleanPhone.slice(-10)) : new RegExp(cleanPhone);

    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      sender,
      content: content.trim(),
      timestamp: currentTime,
      status: sender === 'contact' ? ('delivered' as const) : ('sent' as const),
    };

    let conv = await Conversation.findOne({
      organizationId: orgId,
      contactPhone: { $regex: searchRegex },
    });

    if (conv) {
      conv.messages.push(newMessage);
      conv.lastMessage = content.trim();
      conv.lastMessageTime = currentTime;
      if (sender === 'contact') {
        conv.unreadCount = (conv.unreadCount || 0) + 1;
      }
      await conv.save();
      broadcastRealtimeEvent(orgId, {
        type: 'message:new',
        data: {
          conversationId: conv._id.toString(),
          contactName: conv.contactName,
          contactPhone: conv.contactPhone,
          channel: conv.channel,
          lastMessage: conv.lastMessage,
          lastMessageTime: conv.lastMessageTime,
          unreadCount: conv.unreadCount,
          message: newMessage,
        },
        title: sender === 'contact' ? `💬 New WhatsApp from ${conv.contactName}` : undefined,
        description: content,
      });
      return conv;
    } else {
      conv = await Conversation.create({
        organizationId: orgId,
        channel,
        contactName: contactName || `WhatsApp User ${cleanPhone}`,
        contactPhone: contactPhone.startsWith('+') ? contactPhone : `+${contactPhone}`,
        contactHandle: '',
        contactAvatar: '',
        lastMessage: content.trim(),
        lastMessageTime: currentTime,
        unreadCount: sender === 'contact' ? 1 : 0,
        stage: 'New',
        isFavourite: false,
        assignedTo: 'Unassigned',
        messages: [newMessage],
      });
      broadcastRealtimeEvent(orgId, {
        type: 'message:new',
        data: {
          conversationId: conv._id.toString(),
          contactName: conv.contactName,
          contactPhone: conv.contactPhone,
          channel: conv.channel,
          lastMessage: conv.lastMessage,
          lastMessageTime: conv.lastMessageTime,
          unreadCount: conv.unreadCount,
          message: newMessage,
        },
        title: sender === 'contact' ? `💬 New Chat from ${conv.contactName}` : undefined,
        description: content,
      });
      return conv;
    }
  } catch (error) {
    console.error('[BotRunner] syncConversationMessage error:', error);
    return null;
  }
}

/**
 * Checks if current time is outside normal business hours (e.g. 9:00 AM - 8:00 PM)
 */
function isOffHours(start = '20:00', end = '09:00'): boolean {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const [sHour, sMin] = start.split(':').map(Number);
  const [eHour, eMin] = end.split(':').map(Number);

  const startMinutes = (sHour || 20) * 60 + (sMin || 0);
  const endMinutes = (eHour || 9) * 60 + (eMin || 0);

  // If start is greater than end (e.g., 20:00 to 09:00 spans midnight)
  if (startMinutes > endMinutes) {
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  }
  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

/**
 * Main Execution Engine: Matches trigger and runs BotFlow steps
 */
export async function executeBotFlow(
  organizationId: Types.ObjectId | string,
  lead: ILead,
  incomingText: string,
  isNewLead = false
): Promise<{ executed: boolean; flowName?: string; stepsRun?: number }> {
  try {
    const orgId = typeof organizationId === 'string' ? new Types.ObjectId(organizationId) : organizationId;
    const textLower = (incomingText || '').toLowerCase().trim();

    // 1. Fetch all enabled bot flows for this agency & channel
    const activeFlows = await BotFlow.find({
      organizationId: orgId,
      enabled: true,
      channel: { $in: ['all', 'whatsapp'] },
    }).sort({ createdAt: 1 });

    if (!activeFlows.length) {
      return { executed: false };
    }

    // 2. Evaluate triggers
    let matchedFlow: IBotFlow | null = null;

    for (const flow of activeFlows) {
      // Trigger: FIRST_MESSAGE
      if (flow.triggerType === 'FIRST_MESSAGE') {
        if (isNewLead || !lead.activities || lead.activities.length <= 1) {
          matchedFlow = flow;
          break;
        }
      }

      // Trigger: GET_QUOTE
      if (flow.triggerType === 'GET_QUOTE') {
        const quoteKeywords = ['quote', 'quotation', 'price', 'pricing', 'cost', 'package', 'itinerary', 'rates'];
        if (quoteKeywords.some((kw) => textLower.includes(kw))) {
          matchedFlow = flow;
          break;
        }
      }

      // Trigger: KEYWORD
      if (flow.triggerType === 'KEYWORD') {
        const keywords = flow.triggerConfig?.keywords?.length
          ? flow.triggerConfig.keywords
          : [flow.trigger];

        const matches = keywords.some((kw) => {
          const cleanedKw = kw.toLowerCase().trim();
          return cleanedKw && textLower.includes(cleanedKw);
        });

        if (matches) {
          matchedFlow = flow;
          break;
        }
      }

      // Trigger: OFF_HOURS
      if (flow.triggerType === 'OFF_HOURS') {
        const start = flow.triggerConfig?.offHoursStart || '20:00';
        const end = flow.triggerConfig?.offHoursEnd || '09:00';
        if (isOffHours(start, end)) {
          matchedFlow = flow;
          break;
        }
      }
    }

    if (!matchedFlow || !matchedFlow.steps?.length) {
      return { executed: false };
    }

    console.log(`[BotRunner] Executing Flow "${matchedFlow.name}" (${matchedFlow._id}) for lead ${lead._id}`);

    // Sort steps sequentially
    const sortedSteps = [...matchedFlow.steps].sort((a, b) => a.stepNumber - b.stepNumber);
    let stepsRun = 0;

    for (const step of sortedSteps) {
      // Step: Send Message
      if (step.stepType === 'send_message' || step.stepType === 'ask_question') {
        await sendWhatsAppTextMessage(orgId, lead.phone, step.content);

        // Sync into Conversation thread as bot system message
        await syncConversationMessage(orgId, lead.name, lead.phone, step.content, 'system');

        // Log into Lead activities
        lead.activities.push({
          type: 'whatsapp',
          description: `Bot automated response: "${step.content}"`,
          timestamp: new Date(),
          author: `${matchedFlow.name} (Bot)`,
        });

        stepsRun++;
      }

      // Step: Button Choices
      else if (step.stepType === 'button_choices') {
        await sendWhatsAppChoicesMessage(orgId, lead.phone, step.content, step.options || []);

        const choiceText = `${step.content} [${(step.options || []).join(' | ')}]`;
        await syncConversationMessage(orgId, lead.name, lead.phone, choiceText, 'system');

        lead.activities.push({
          type: 'whatsapp',
          description: `Bot presented options: "${choiceText}"`,
          timestamp: new Date(),
          author: `${matchedFlow.name} (Bot)`,
        });

        stepsRun++;
      }

      // Step: Tag Lead
      else if (step.stepType === 'tag_lead') {
        const tag = step.content.trim().toLowerCase();
        if (tag && !lead.tags.includes(tag)) {
          lead.tags.push(tag);
        }
        stepsRun++;
      }

      // Step: Assign Agent
      else if (step.stepType === 'assign_agent') {
        if (step.content?.trim()) {
          lead.assignedTo = step.content.trim();
        }
        stepsRun++;
      }
    }

    // Save lead updates
    await lead.save();

    // Update BotFlow statistics
    matchedFlow.stats = {
      totalTriggered: (matchedFlow.stats?.totalTriggered || 0) + 1,
      totalCompleted: (matchedFlow.stats?.totalCompleted || 0) + 1,
      lastTriggeredAt: new Date(),
    };
    await matchedFlow.save();

    return { executed: true, flowName: matchedFlow.name, stepsRun };
  } catch (error) {
    console.error('[BotRunner] executeBotFlow error:', error);
    return { executed: false };
  }
}
