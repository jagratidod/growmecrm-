import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { Organization } from '../models/Organization';
import { BotFlow } from '../models/BotFlow';
import { Lead } from '../models/Lead';
import { Conversation } from '../models/Conversation';
import { executeBotFlow, syncConversationMessage } from '../services/botRunner';

async function main() {
  console.log('🤖 Starting WhatsApp Bot Flow Simulation...\n');
  await connectDB();

  // 1. Get or create active test organization
  let org = await Organization.findOne({ status: 'ACTIVE' });
  if (!org) {
    org = await Organization.create({
      name: 'Travel Demo Agency',
      email: 'demo@traveldemo.com',
      phone: '+919876543210',
      status: 'ACTIVE',
      plan: 'pro',
    });
    console.log(`✅ Created test organization: "${org.name}" (${org._id})`);
  } else {
    console.log(`🏢 Using active organization: "${org.name}" (${org._id})`);
  }

  // 2. Ensure an active Bot Flow exists for testing
  let flow = await BotFlow.findOne({ organizationId: org._id, enabled: true });
  if (!flow) {
    flow = await BotFlow.create({
      organizationId: org._id,
      name: 'Goa Holiday Bot',
      description: 'Auto-responds when customer asks about Goa holidays',
      channel: 'whatsapp',
      trigger: 'goa',
      triggerType: 'KEYWORD',
      triggerConfig: {
        keywords: ['goa', 'package', 'quote', 'price'],
      },
      enabled: true,
      stepsCount: 3,
      steps: [
        {
          id: 'step-1',
          stepNumber: 1,
          stepType: 'send_message',
          content: 'Hello! 🌴 Welcome to GrowMe Travels. We have special Goa 4N/5D holiday packages starting at ₹14,999/person.',
        },
        {
          id: 'step-2',
          stepNumber: 2,
          stepType: 'button_choices',
          content: 'Which package category would you like to explore?',
          options: ['Standard (3-Star)', 'Deluxe (4-Star Beachfront)', 'Luxury (5-Star Resort)'],
        },
        {
          id: 'step-3',
          stepNumber: 3,
          stepType: 'tag_lead',
          content: 'goa-lead',
        },
      ],
      stats: { totalTriggered: 0, totalCompleted: 0 },
    });
    console.log(`✅ Created sample Bot Flow: "${flow.name}" with trigger "goa, quote, price"`);
  } else {
    console.log(`⚡ Found existing active Bot Flow: "${flow.name}" (Trigger: ${flow.triggerType} "${flow.trigger}")`);
  }

  // 3. Simulate customer sending WhatsApp message
  const testPhone = '+919988776655';
  const customerName = 'Aarav Sharma';
  const incomingMessage = 'Hello, can you share Goa package details and price?';

  console.log(`\n📩 Incoming WhatsApp message:`);
  console.log(`   From: ${customerName} (${testPhone})`);
  console.log(`   Text: "${incomingMessage}"`);

  // 4. Find or create lead
  let lead = await Lead.findOne({ organizationId: org._id, phone: testPhone });
  const isNewLead = !lead;
  if (!lead) {
    lead = await Lead.create({
      organizationId: org._id,
      name: customerName,
      phone: testPhone,
      source: 'WhatsApp',
      status: 'New',
      customerType: 'B2C',
      destination: 'Goa',
      travelers: 2,
      budget: 30000,
      currency: 'INR',
      assignedTo: 'Unassigned',
      temperature: 'Hot',
      tags: ['whatsapp', 'inbound'],
      notes: `Simulated message: "${incomingMessage}"`,
      activities: [
        {
          type: 'created',
          description: `Lead initiated from WhatsApp. Message: "${incomingMessage}"`,
          timestamp: new Date(),
          author: 'WhatsApp Bot',
        },
      ],
    });
    console.log(`👤 Created new Lead: "${lead.name}" (${lead._id})`);
  } else {
    console.log(`👤 Existing Lead found: "${lead.name}" (${lead._id})`);
  }

  // Sync incoming message to Inbox
  await syncConversationMessage(org._id, customerName, testPhone, incomingMessage, 'contact', 'whatsapp');
  console.log(`📥 Synced customer message to Omnichannel Inbox (/inbox)`);

  // 5. Run the Bot Execution Engine
  console.log(`\n⚙️ Running Bot Execution Engine...`);
  const result = await executeBotFlow(org._id, lead, incomingMessage, isNewLead);

  console.log(`\n🎉 Bot Execution Result:`, result);

  // 6. Verify lead tags and conversation
  const updatedLead = await Lead.findById(lead._id);
  const updatedFlow = await BotFlow.findById(flow._id);
  const conv = await Conversation.findOne({ organizationId: org._id, contactPhone: testPhone });

  console.log(`\n📊 Verification Report:`);
  console.log(`   Lead Tags:`, updatedLead?.tags);
  console.log(`   Lead Assigned To:`, updatedLead?.assignedTo);
  console.log(`   Bot Total Triggered:`, updatedFlow?.stats.totalTriggered);
  console.log(`   Inbox Total Messages:`, conv?.messages?.length);
  if (conv?.messages) {
    console.log(`\n💬 Inbox Conversation Thread:`);
    conv.messages.forEach((m, idx) => {
      console.log(`   [${idx + 1}] (${m.sender.toUpperCase()} at ${m.timestamp}): ${m.content}`);
    });
  }

  console.log(`\n✅ TEST COMPLETED SUCCESSFULLY! Check /leads and /inbox in your browser.\n`);
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('❌ Simulation Error:', err);
  process.exit(1);
});
