import { request } from './api';

export interface GeneratedItinerary {
  title: string;
  summary: string;
  destination: string;
  daysCount: number;
  estimatedCost: number;
  currency: string;
  inclusions: string[];
  exclusions: string[];
  days: Array<{
    dayNumber: number;
    title: string;
    dayPlan: string;
    hotel?: string;
    meals?: string[];
    activities?: string[];
  }>;
  provider: 'gemini' | 'openai' | 'fallback_engine';
}

export interface LeadInsights {
  score: number;
  temperature: 'Hot' | 'Warm' | 'Cold';
  summary: string;
  keyObservations: string[];
  salesPitch: string;
  recommendedAction: string;
  provider: 'gemini' | 'openai' | 'fallback_engine';
}

export interface SuggestedReplies {
  suggestions: Array<{ label: string; text: string }>;
  provider: 'gemini' | 'openai' | 'fallback_engine';
}

export const aiService = {
  // 1. Generate full travel itinerary with AI
  async generateItinerary(payload: {
    destination: string;
    daysCount?: number;
    travellers?: number;
    budgetStyle?: string;
    customNotes?: string;
  }): Promise<GeneratedItinerary> {
    return request<GeneratedItinerary>('/ai/generate-itinerary', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 2. Score and qualify lead with AI
  async getLeadInsights(payload: {
    leadName: string;
    destination?: string;
    budget?: number;
    travellers?: number;
    stage?: string;
    notes?: string;
    source?: string;
  }): Promise<LeadInsights> {
    return request<LeadInsights>('/ai/lead-insights', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 3. Suggest chat replies for customer conversations
  async suggestReply(payload: {
    customerMessage: string;
    customerName?: string;
    destination?: string;
  }): Promise<SuggestedReplies> {
    return request<SuggestedReplies>('/ai/suggest-reply', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
