import { Response } from 'express';
import { AuthenticatedRequest } from '../types';
import { Settings } from '../models/Settings';
import {
  generateItinerary,
  generateLeadInsights,
  suggestChatReply,
} from '../services/aiService';

// Helper: retrieve agency AI persona settings
const getAgencyAiConfig = async (organizationId: any) => {
  try {
    const s = await Settings.findOne({ organizationId }).select('aiAgent').lean();
    return {
      tone: s?.aiAgent?.tone || 'Professional & Courteous',
      systemPrompt: s?.aiAgent?.systemPrompt || '',
      keyFacts: s?.aiAgent?.keyFacts || '',
    };
  } catch {
    return {
      tone: 'Professional & Courteous',
      systemPrompt: '',
      keyFacts: '',
    };
  }
};

// 1. POST /api/ai/generate-itinerary
export const generateItineraryHandler = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const orgId = req.user?.organizationId;
    if (!orgId) {
      res.status(401).json({ error: 'Tenant context missing' });
      return;
    }

    const { destination, daysCount, travellers, budgetStyle, customNotes } = req.body;

    if (!destination || typeof destination !== 'string' || !destination.trim()) {
      res.status(400).json({ error: 'Destination is required to generate an itinerary' });
      return;
    }

    const aiConfig = await getAgencyAiConfig(orgId);

    const result = await generateItinerary({
      destination: destination.trim(),
      daysCount: Number(daysCount) || 4,
      travellers: Number(travellers) || 2,
      budgetStyle: budgetStyle || 'Moderate',
      customNotes: customNotes || '',
      agencyTone: aiConfig.tone,
      agencyKeyFacts: `${aiConfig.systemPrompt} ${aiConfig.keyFacts}`.trim(),
    });

    res.status(200).json(result);
  } catch (error: any) {
    console.error('[AiController] generateItinerary error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate itinerary' });
  }
};

// 2. POST /api/ai/lead-insights
export const generateLeadInsightsHandler = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const orgId = req.user?.organizationId;
    if (!orgId) {
      res.status(401).json({ error: 'Tenant context missing' });
      return;
    }

    const { leadName, destination, budget, travellers, stage, notes, source } = req.body;

    if (!leadName) {
      res.status(400).json({ error: 'Lead name is required' });
      return;
    }

    const aiConfig = await getAgencyAiConfig(orgId);

    const result = await generateLeadInsights({
      leadName,
      destination: destination || 'Holiday',
      budget: Number(budget) || undefined,
      travellers: Number(travellers) || 2,
      stage: stage || 'New',
      notes: notes || '',
      source: source || 'Direct',
      agencyTone: aiConfig.tone,
    });

    res.status(200).json(result);
  } catch (error: any) {
    console.error('[AiController] leadInsights error:', error);
    res.status(500).json({ error: error.message || 'Failed to generate lead insights' });
  }
};

// 3. POST /api/ai/suggest-reply
export const suggestReplyHandler = async (
  req: AuthenticatedRequest,
  res: Response
): Promise<void> => {
  try {
    const orgId = req.user?.organizationId;
    if (!orgId) {
      res.status(401).json({ error: 'Tenant context missing' });
      return;
    }

    const { customerMessage, customerName, destination } = req.body;

    if (!customerMessage || !customerMessage.trim()) {
      res.status(400).json({ error: 'Customer message is required' });
      return;
    }

    const aiConfig = await getAgencyAiConfig(orgId);

    const result = await suggestChatReply({
      customerMessage: customerMessage.trim(),
      customerName,
      destination,
      agencyTone: aiConfig.tone,
      agencyKeyFacts: `${aiConfig.systemPrompt} ${aiConfig.keyFacts}`.trim(),
    });

    res.status(200).json(result);
  } catch (error: any) {
    console.error('[AiController] suggestReply error:', error);
    res.status(500).json({ error: error.message || 'Failed to suggest reply' });
  }
};
