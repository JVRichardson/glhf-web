import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPlannerPrompt,
  discoveryPlanSchema,
  executeDiscoveryPlan,
  extractJsonObject,
  resolveAgentProvider,
} from '@/lib/ingestion/agent';

describe('AI discovery agent planner', () => {
  const originalGemini = process.env.GEMINI_API_KEY;
  const originalOpenAi = process.env.OPENAI_API_KEY;
  const originalEbayId = process.env.EBAY_CLIENT_ID;
  const originalEbaySecret = process.env.EBAY_CLIENT_SECRET;

  afterEach(() => {
    if (originalGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGemini;
    if (originalOpenAi === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalOpenAi;
    if (originalEbayId === undefined) delete process.env.EBAY_CLIENT_ID;
    else process.env.EBAY_CLIENT_ID = originalEbayId;
    if (originalEbaySecret === undefined) delete process.env.EBAY_CLIENT_SECRET;
    else process.env.EBAY_CLIENT_SECRET = originalEbaySecret;
    vi.restoreAllMocks();
  });

  it('extracts JSON safely from fenced markdown or plain text', () => {
    expect(extractJsonObject('```json\n{"summary":"ok","queries":[]}\n```')).toEqual({
      summary: 'ok',
      queries: [],
    });
    expect(extractJsonObject('Plan:\n{"summary":"hi","queries":[]}\nDone')).toEqual({
      summary: 'hi',
      queries: [],
    });
    expect(() => extractJsonObject('not json at all')).toThrow();
  });

  it('validates discovery plans with Zod and builds channel-aware prompts', () => {
    const valid = discoveryPlanSchema.parse({
      summary: 'Find classic Capcom fighting games, box art, wiki notes, and movies',
      queries: [
        { channel: 'igdb', query: 'Street Fighter II', limit: 3, reason: 'Core arcade classic' },
        { channel: 'thegamesdb', query: 'Street Fighter II', limit: 2, reason: 'Platform box art' },
        { channel: 'wikipedia', query: 'Street Fighter II', limit: 1, reason: 'Edition summary' },
        { channel: 'tmdb', query: 'Street Fighter', limit: 2, reason: 'Tie-in film' },
      ],
    });
    expect(valid.queries.length).toBe(4);

    const prompt = buildPlannerPrompt('90s Capcom', {
      readyChannels: ['wikidata', 'wikipedia', 'igdb', 'thegamesdb', 'tmdb'],
      maxQueries: 4,
    });
    expect(prompt).toContain('wikidata, wikipedia, igdb, thegamesdb, tmdb');
    expect(prompt).toContain('wikipedia:');
    expect(prompt).toContain('thegamesdb:');
    expect(prompt).toContain('NEVER invent items, barcodes, prices, or URLs');
    expect(prompt).toContain('at most 4 queries');
  });

  it('selects configured AI provider or fails clearly when none exist', () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    expect(() => resolveAgentProvider()).toThrow(/GEMINI_API_KEY/);

    process.env.GEMINI_API_KEY = 'test-gem-key';
    expect(resolveAgentProvider()).toBe('gemini');

    process.env.OPENAI_API_KEY = 'test-oai-key';
    expect(resolveAgentProvider('openai')).toBe('openai');
  });

  it('skips unconfigured channels gracefully during plan execution', async () => {
    delete process.env.EBAY_CLIENT_ID;
    delete process.env.EBAY_CLIENT_SECRET;

    const result = await executeDiscoveryPlan(
      {
        summary: 'Test skipping unconfigured eBay and query-less IGDB',
        queries: [
          { channel: 'ebay-au', query: 'CPS-2', limit: 2, reason: 'Not approved yet' },
        ],
      },
      { dryRun: true }
    );

    expect(result.executed.length).toBe(0);
    expect(result.errors.length).toBe(0);
    expect(result.skipped.length).toBe(1);
    expect(result.skipped[0].reason).toContain('EBAY_CLIENT_ID');
  });
});
