/**
 * AI Assistant Execution Engine for GrowMe CRM
 * Supports Google Gemini API (v1beta), OpenAI API, and intelligent fallback synthesis.
 */

export interface ItineraryDayPlan {
  dayNumber: number;
  title: string;
  dayPlan: string;
  hotel?: string;
  meals?: string[];
  activities?: string[];
}

export interface GeneratedItineraryResponse {
  title: string;
  summary: string;
  destination: string;
  daysCount: number;
  estimatedCost: number;
  currency: string;
  inclusions: string[];
  exclusions: string[];
  days: ItineraryDayPlan[];
  provider: 'gemini' | 'openai' | 'fallback_engine';
}

export interface LeadInsightsResponse {
  score: number;
  temperature: 'Hot' | 'Warm' | 'Cold';
  summary: string;
  keyObservations: string[];
  salesPitch: string;
  recommendedAction: string;
  provider: 'gemini' | 'openai' | 'fallback_engine';
}

export interface SuggestReplyResponse {
  suggestions: Array<{ label: string; text: string }>;
  provider: 'gemini' | 'openai' | 'fallback_engine';
}

// 1. Core LLM caller
export const callLlm = async (
  prompt: string,
  systemInstruction?: string
): Promise<{ text: string; provider: 'gemini' | 'openai' | 'fallback_engine' }> => {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  // Try Google Gemini
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;

      const contents: any[] = [{ role: 'user', parts: [{ text: prompt }] }];
      const payload: any = {
        contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2500,
        },
      };

      if (systemInstruction) {
        payload.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data: any = await res.json();
        const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (candidateText) {
          return { text: candidateText, provider: 'gemini' };
        }
      } else {
        const errText = await res.text();
        console.warn('[AI Service] Gemini API returned error:', res.status, errText);
      }
    } catch (err: any) {
      console.warn('[AI Service] Gemini network error:', err.message);
    }
  }

  // Try OpenAI as secondary
  if (openaiKey) {
    try {
      const messages: any[] = [];
      if (systemInstruction) {
        messages.push({ role: 'system', content: systemInstruction });
      }
      messages.push({ role: 'user', content: prompt });

      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages,
          temperature: 0.7,
        }),
      });

      if (res.ok) {
        const data: any = await res.json();
        const reply = data?.choices?.[0]?.message?.content;
        if (reply) {
          return { text: reply, provider: 'openai' };
        }
      }
    } catch (err: any) {
      console.warn('[AI Service] OpenAI network error:', err.message);
    }
  }

  // Safe fallback offline engine
  return { text: '', provider: 'fallback_engine' };
};

// 2. Helper to safely extract JSON from LLM markdown fences
function parseJsonFromLlmText(text: string): any | null {
  try {
    const clean = text.replace(/```json\s*/gi, '').replace(/```\s*$/gi, '').trim();
    return JSON.parse(clean);
  } catch {
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(text.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

// 3. Fallback Heuristic Generator for Itineraries (Zero-failure guarantee)
function buildFallbackItinerary(destination: string, daysCount: number, travellers = 2): GeneratedItineraryResponse {
  const days: ItineraryDayPlan[] = [];
  const baseCostPerDay = 4500;
  const estimatedCost = baseCostPerDay * daysCount * Math.max(1, travellers);

  const activitiesMap: Record<string, string[]> = {
    day1: ['Airport / Station Welcome & Private Transfer', 'Hotel Check-in & Welcome Drink', 'Evening Leisure Walk & Local Market Exploration'],
    day2: ['Guided City Heritage Tour & Iconic Landmarks', 'Authentic Regional Lunch Experience', 'Scenic Sunset Point View with Evening Tea'],
    day3: ['Excursion to Famous Nature Spots & Adventure Valley', 'Photography & Outdoor Activities', 'Traditional Cultural Show / Dinner'],
    day4: ['Scenic Day Trip to Surrounding Lakes / Mountains', 'Local Artisan & Handicraft Shopping', 'Special Gala Dinner at Partner Resort'],
    dayDefault: ['Morning Sightseeing & Leisure', 'Local Cafe Hopping & Souvenir Hunting', 'Farewell Hotel Checkout & Airport Drop'],
  };

  for (let i = 1; i <= daysCount; i++) {
    let dayActivities = activitiesMap.dayDefault;
    if (i === 1) dayActivities = activitiesMap.day1;
    else if (i === 2) dayActivities = activitiesMap.day2;
    else if (i === 3) dayActivities = activitiesMap.day3;
    else if (i === 4) dayActivities = activitiesMap.day4;

    days.push({
      dayNumber: i,
      title: i === 1 ? `Arrival in ${destination} & Leisure` : i === daysCount ? `Farewell & Departure from ${destination}` : `${destination} Exploration & Sightseeing`,
      dayPlan: `Day ${i}: Enjoy an immersive experience across ${destination}.\n- ${dayActivities.join('\n- ')}`,
      hotel: `${destination} Luxury Comfort Hotel / Resort`,
      meals: i === 1 ? ['Dinner'] : i === daysCount ? ['Breakfast'] : ['Breakfast', 'Dinner'],
      activities: dayActivities,
    });
  }

  return {
    title: `${daysCount}-Day Spectacular ${destination} Holiday`,
    summary: `Experience the best of ${destination} curated with premium stays, seamless private transfers, authentic cuisine, and iconic highlights.`,
    destination,
    daysCount,
    estimatedCost,
    currency: 'INR',
    inclusions: [
      `Deluxe accommodation for ${daysCount - 1} Nights`,
      'Daily Breakfast & Dinners included',
      'All airport/station transfers in private air-conditioned vehicle',
      'Dedicated local tour coordinator and toll/parking fees',
    ],
    exclusions: [
      'Flight / Train tickets (unless requested)',
      'Personal expenses, laundry, and shopping',
      'Adventure sports entry fees (optional on-spot)',
    ],
    days,
    provider: 'fallback_engine',
  };
}

// 4. Generate Itinerary
export const generateItinerary = async (params: {
  destination: string;
  daysCount?: number;
  travellers?: number;
  budgetStyle?: string;
  customNotes?: string;
  agencyTone?: string;
  agencyKeyFacts?: string;
}): Promise<GeneratedItineraryResponse> => {
  const {
    destination,
    daysCount = 4,
    travellers = 2,
    budgetStyle = 'Moderate',
    customNotes = '',
    agencyTone = 'Professional & Warm',
    agencyKeyFacts = '',
  } = params;

  const systemInstruction = `You are an expert travel designer for a premier travel agency.
Tone: ${agencyTone}
${agencyKeyFacts ? `Agency Information: ${agencyKeyFacts}` : ''}
Always respond with strictly valid JSON only without conversational preamble.`;

  const prompt = `Create a detailed ${daysCount}-day travel itinerary for "${destination}" for ${travellers} travellers.
Budget/Style: ${budgetStyle}.
${customNotes ? `Client Preferences/Notes: ${customNotes}` : ''}

Output Format: JSON matching this exact structure:
{
  "title": "Tour Title",
  "summary": "2-3 sentences overview",
  "destination": "${destination}",
  "daysCount": ${daysCount},
  "estimatedCost": 45000,
  "currency": "INR",
  "inclusions": ["List item 1", "List item 2", "List item 3"],
  "exclusions": ["List item 1", "List item 2"],
  "days": [
    {
      "dayNumber": 1,
      "title": "Day 1 Title",
      "dayPlan": "Full day plan description",
      "hotel": "Hotel Name/Category",
      "meals": ["Breakfast", "Dinner"],
      "activities": ["Activity 1", "Activity 2"]
    }
  ]
}`;

  const { text, provider } = await callLlm(prompt, systemInstruction);

  if (text) {
    const parsed = parseJsonFromLlmText(text);
    if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
      return {
        ...parsed,
        destination,
        daysCount,
        provider,
      };
    }
  }

  // Fallback to intelligent synthesis
  return buildFallbackItinerary(destination, daysCount, travellers);
};

// 5. Generate Lead Insights & Scoring
export const generateLeadInsights = async (params: {
  leadName: string;
  destination: string;
  budget?: number;
  travellers?: number;
  stage?: string;
  notes?: string;
  source?: string;
  agencyTone?: string;
}): Promise<LeadInsightsResponse> => {
  const {
    leadName,
    destination,
    budget,
    travellers = 2,
    stage = 'New',
    notes = '',
    source = 'Direct',
    agencyTone = 'Professional & Persuasive',
  } = params;

  const systemInstruction = `You are a high-performing CRM Sales Strategist for a luxury holiday agency. Tone: ${agencyTone}. Respond in strictly valid JSON.`;

  const prompt = `Analyze this travel lead and provide sales qualification insights:
Lead Name: ${leadName}
Destination: ${destination}
Budget: ₹${budget || 'Not specified'}
Travellers: ${travellers}
Stage: ${stage}
Source: ${source}
Notes: ${notes || 'None'}

Provide JSON:
{
  "score": 85,
  "temperature": "Hot",
  "summary": "Brief 1-2 sentence lead summary",
  "keyObservations": ["Observation 1", "Observation 2"],
  "salesPitch": "Personalized 2-3 sentence pitch to convert this customer",
  "recommendedAction": "Immediate actionable next step for the sales agent"
}`;

  const { text, provider } = await callLlm(prompt, systemInstruction);

  if (text) {
    const parsed = parseJsonFromLlmText(text);
    if (parsed && typeof parsed.score === 'number') {
      return {
        ...parsed,
        provider,
      };
    }
  }

  // Fallback heuristic scoring
  const hasBudget = Boolean(budget && budget > 0);
  const isFarAlong = ['Qualified', 'Proposal sent', 'Negotiation'].includes(stage);
  const score = isFarAlong ? 85 : hasBudget ? 75 : 60;
  const temperature = score >= 80 ? 'Hot' : score >= 65 ? 'Warm' : 'Cold';

  return {
    score,
    temperature,
    summary: `${leadName} is interested in ${destination} for ${travellers} travellers.${hasBudget ? ` Target budget: ₹${budget?.toLocaleString('en-IN')}.` : ''}`,
    keyObservations: [
      `Inquired for ${destination} with high seasonal demand`,
      hasBudget ? `Declared budget matches standard package rates` : 'Budget not yet finalized, offer 2 tier options',
      `Current pipeline stage: ${stage}`,
    ],
    salesPitch: `Hi ${leadName}, we have curated our top-rated ${destination} itineraries featuring verified 4-star stays, private sightseeing, and exclusive local experiences within your preferred dates!`,
    recommendedAction: `Schedule a 5-minute call or share the customized ${destination} itinerary via WhatsApp/Email today.`,
    provider: 'fallback_engine',
  };
};

// 6. Suggest Quick Reply
export const suggestChatReply = async (params: {
  customerMessage: string;
  customerName?: string;
  destination?: string;
  agencyTone?: string;
  agencyKeyFacts?: string;
}): Promise<SuggestReplyResponse> => {
  const {
    customerMessage,
    customerName = 'Customer',
    destination = 'your holiday',
    agencyTone = 'Friendly & Professional',
    agencyKeyFacts = '',
  } = params;

  const systemInstruction = `You are a helpful travel agency assistant. Tone: ${agencyTone}. ${agencyKeyFacts ? `Facts: ${agencyKeyFacts}` : ''} Respond with strictly valid JSON only.`;

  const prompt = `Customer "${customerName}" asked regarding "${destination}":
"${customerMessage}"

Draft 2 distinct ready-to-send reply options:
1. Short & Direct
2. Detailed & Engaging

Provide JSON:
{
  "suggestions": [
    { "label": "Direct Confirmation", "text": "..." },
    { "label": "Detailed Consultation", "text": "..." }
  ]
}`;

  const { text, provider } = await callLlm(prompt, systemInstruction);

  if (text) {
    const parsed = parseJsonFromLlmText(text);
    if (parsed && Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
      return {
        suggestions: parsed.suggestions,
        provider,
      };
    }
  }

  // Fallback replies
  return {
    suggestions: [
      {
        label: 'Quick Follow-up',
        text: `Hi ${customerName}! Thank you for reaching out regarding ${destination}. I'm reviewing our best available hotel and transfer options right now and will share the full quote shortly!`,
      },
      {
        label: 'Detailed Consultation',
        text: `Hello ${customerName}, wonderful choice with ${destination}! To make sure this trip is tailored perfectly, could you let us know your preferred travel dates and how many travelers will be joining?`,
      },
    ],
    provider: 'fallback_engine',
  };
};
