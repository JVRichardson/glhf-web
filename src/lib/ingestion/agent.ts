import { z } from 'zod';
import { getChannel, listChannels } from '@/lib/ingestion/registry';
import { runIngestionChannel, type RunChannelSummary } from '@/lib/ingestion/runner';

export type AgentProvider = 'gemini' | 'openai';

export const plannedQuerySchema = z.object({
  channel: z.enum(['wikidata', 'wikipedia', 'igdb', 'thegamesdb', 'tmdb', 'ebay-au']),
  query: z.string().trim().min(1).max(160).optional(),
  franchiseSlug: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(10).default(3),
  reason: z.string().trim().max(240).default(''),
});

export const discoveryPlanSchema = z.object({
  summary: z.string().trim().min(1).max(500),
  queries: z.array(plannedQuerySchema).min(1).max(12),
});

export type PlannedQuery = z.infer<typeof plannedQuerySchema>;
export type DiscoveryPlan = z.infer<typeof discoveryPlanSchema>;

export interface PlanExecutionResult {
  plan: DiscoveryPlan;
  executed: RunChannelSummary[];
  skipped: Array<{ planned: PlannedQuery; reason: string }>;
  errors: Array<{ planned: PlannedQuery; message: string }>;
}

/**
 * Strips optional markdown code fences and parses the first JSON object from an LLM response.
 */
export function extractJsonObject(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) {
      throw new Error('AI planner did not return valid JSON.');
    }
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

export function resolveAgentProvider(preferred?: string): AgentProvider {
  const normalized = preferred?.trim().toLowerCase();
  if (normalized === 'gemini') {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is not set in your environment.');
    }
    return 'gemini';
  }
  if (normalized === 'openai') {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY is not set in your environment.');
    }
    return 'openai';
  }
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  throw new Error(
    'No AI provider key found. Add GEMINI_API_KEY (or OPENAI_API_KEY) to .env.local.'
  );
}

export function buildPlannerPrompt(
  userPrompt: string,
  options: { readyChannels: string[]; maxQueries: number }
): string {
  return [
    'You are a collectibles catalogue discovery planner for an Australian collectibles database (AUD).',
    'NEVER invent items, barcodes, prices, or URLs. Your ONLY job is to output a JSON search plan for verified data channels.',
    '',
    `Available READY channels right now: ${options.readyChannels.join(', ') || 'none'}.`,
    'Channel capabilities:',
    '- igdb: video games, arcade games, regional platform variants, cover art (requires "query")',
    '- thegamesdb: retro video games, platform-specific front/back box art & variants (requires "query")',
    '- tmdb: movies & TV series, AU release dates/certifications, HD posters & backdrops (requires "query")',
    '- wikidata: CC0 cross-category reference metadata & IMDb/Wikipedia links (optional "franchiseSlug": alien-vs-predator, alien, predator, star-wars, batman, terminator, street-fighter)',
    '- wikipedia: CC BY-SA 4.0 encyclopaedic summaries, Wikidata QIDs, & edition context (requires "query")',
    '- ebay-au: active AU asking listings & product photos only (requires "query"; NEVER for completed sales)',
    '',
    `Output strictly valid JSON matching this schema (at most ${options.maxQueries} queries, only using READY channels):`,
    '{',
    '  "summary": "Brief 1-sentence plan description",',
    '  "queries": [',
    '    { "channel": "igdb", "query": "Short search term", "limit": 3, "reason": "Why this fits" }',
    '  ]',
    '}',
    '',
    `User request: ${userPrompt.trim()}`,
  ].join('\n');
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const model = process.env.AI_AGENT_MODEL?.trim() || 'gemini-3.1-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(30_000),
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        throw new Error('Gemini API returned an empty response.');
      }
      return text;
    }

    const errBody = (await response.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    const detail = errBody?.error?.message ? ` ${errBody.error.message}` : '';

    if ((response.status === 429 || response.status === 503) && attempt < maxAttempts) {
      const delayMs = attempt * 1500;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      continue;
    }

    throw new Error(`Gemini API request failed (HTTP ${response.status}).${detail}`);
  }

  throw new Error('Gemini API request failed after retries.');
}

async function callOpenAi(prompt: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY ?? '';
  const model = process.env.AI_AGENT_MODEL?.trim() || 'gpt-4o-mini';

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return strictly valid JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API request failed (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('OpenAI API returned an empty response.');
  }
  return text;
}

export async function callStructuredLlm(
  prompt: string,
  preferredProvider?: string
): Promise<{ provider: AgentProvider; rawText: string }> {
  const provider = resolveAgentProvider(preferredProvider);
  const rawText = provider === 'gemini' ? await callGemini(prompt) : await callOpenAi(prompt);
  return { provider, rawText };
}

export async function generateDiscoveryPlan(
  userPrompt: string,
  options: { provider?: string; maxQueries?: number } = {}
): Promise<{ provider: AgentProvider; plan: DiscoveryPlan }> {
  const maxQueries = Math.max(1, Math.min(12, options.maxQueries ?? 6));
  const readyChannels = listChannels()
    .filter((ch) => ch.id !== 'csv' && ch.checkConfig().ready)
    .map((ch) => ch.id);

  if (readyChannels.length === 0) {
    throw new Error('No external API ingestion channels are ready.');
  }

  const prompt = buildPlannerPrompt(userPrompt, { readyChannels, maxQueries });
  const { provider, rawText } = await callStructuredLlm(prompt, options.provider);

  const parsed = discoveryPlanSchema.parse(extractJsonObject(rawText));
  return {
    provider,
    plan: {
      summary: parsed.summary,
      queries: parsed.queries.slice(0, maxQueries),
    },
  };
}

/**
 * Executes a validated discovery plan through the existing isolated channel runner.
 * Skips unconfigured channels gracefully and isolates per-query failures.
 */
export async function executeDiscoveryPlan(
  plan: DiscoveryPlan,
  options: { dryRun?: boolean } = {}
): Promise<PlanExecutionResult> {
  const executed: RunChannelSummary[] = [];
  const skipped: PlanExecutionResult['skipped'] = [];
  const errors: PlanExecutionResult['errors'] = [];

  for (const planned of plan.queries) {
    const channel = getChannel(planned.channel);
    if (!channel) {
      skipped.push({ planned, reason: `Unknown channel "${planned.channel}".` });
      continue;
    }

    const config = channel.checkConfig();
    if (!config.ready) {
      skipped.push({
        planned,
        reason: `Missing env vars: ${config.missingEnvVars.join(', ')}`,
      });
      continue;
    }

    if (planned.channel !== 'wikidata' && !planned.query) {
      skipped.push({
        planned,
        reason: `Channel "${planned.channel}" requires a search query.`,
      });
      continue;
    }

    try {
      const summary = await runIngestionChannel({
        channelId: planned.channel,
        dryRun: options.dryRun,
        limit: planned.limit,
        query: planned.query,
        franchiseSlugs: planned.franchiseSlug ? [planned.franchiseSlug] : undefined,
      });
      executed.push(summary);
    } catch (err) {
      errors.push({
        planned,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { plan, executed, skipped, errors };
}
