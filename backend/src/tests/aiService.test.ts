import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { generateItinerary, generateLeadInsights, suggestChatReply } from '../services/aiService';

describe('ai service execution and fallback synthesis', () => {
  test('generateItinerary creates structured multi-day itinerary', async () => {
    const res = await generateItinerary({
      destination: 'Kashmir Paradise',
      daysCount: 5,
      travellers: 2,
      budgetStyle: 'Honeymoon & Romantic',
      customNotes: 'Include Dal Lake houseboat stay',
    });

    assert.ok(res.title.length > 0);
    assert.equal(res.daysCount, 5);
    assert.equal(res.days.length, 5);
    assert.ok(res.estimatedCost > 0);
    assert.ok(Array.isArray(res.inclusions) && res.inclusions.length > 0);
    assert.ok(Array.isArray(res.exclusions) && res.exclusions.length > 0);
    assert.ok(['gemini', 'openai', 'fallback_engine'].includes(res.provider));

    // Verify day 1 structure
    const day1 = res.days[0];
    assert.equal(day1.dayNumber, 1);
    assert.ok(day1.title.length > 0);
    assert.ok(day1.dayPlan.length > 0);
  });

  test('generateLeadInsights produces scores and sales pitch', async () => {
    const res = await generateLeadInsights({
      leadName: 'Vikram Seth',
      destination: 'Dubai Luxury Tour',
      budget: 150000,
      travellers: 4,
      stage: 'Proposal sent',
      notes: 'Interested in Desert Safari and Burj Khalifa VIP lounge',
    });

    assert.ok(typeof res.score === 'number' && res.score >= 0 && res.score <= 100);
    assert.ok(['Hot', 'Warm', 'Cold'].includes(res.temperature));
    assert.ok(res.summary.length > 0);
    assert.ok(res.salesPitch.length > 0);
    assert.ok(res.recommendedAction.length > 0);
  });

  test('suggestChatReply outputs 2 distinct conversation options', async () => {
    const res = await suggestChatReply({
      customerMessage: 'Can you please send me the package rates for 4 nights in Goa?',
      customerName: 'Pooja',
      destination: 'Goa Beach Holiday',
    });

    assert.ok(Array.isArray(res.suggestions));
    assert.ok(res.suggestions.length >= 2);
    assert.ok(res.suggestions[0].text.length > 0);
    assert.ok(res.suggestions[1].text.length > 0);
  });
});
