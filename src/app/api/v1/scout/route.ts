import { connection, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import { executeDiscoveryPlan, generateDiscoveryPlan } from '@/lib/ingestion/agent';
import { buildPromotedItemDraft } from '@/lib/ingestion/promoter';
import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { CategorySlug } from '@/types/collectibles';

const scoutRequestSchema = z.object({
  prompt: z.string().trim().min(2).max(260),
  maxQueries: z.coerce.number().int().min(1).max(4).default(3),
});

export interface ScoutCandidate {
  key: string;
  sourceName: string;
  externalId: string;
  externalUrl?: string;
  name: string;
  description: string;
  category: CategorySlug;
  subcategory: string;
  releaseYear: number;
  manufacturerName: string;
  franchiseName: string | null;
  imageUrl: string;
  fallbackImageUrl?: string;
  alreadyInCatalogue: boolean;
  existingItemId?: string;
  existingSlug?: string;
  rawRecord: IngestRecordInput;
}

export async function POST(request: NextRequest) {
  await connection();
  if (!process.env.GEMINI_API_KEY && !process.env.OPENAI_API_KEY) {
    return apiError(
      503,
      'AI_SCOUT_NOT_CONFIGURED',
      'GEMINI_API_KEY (or OPENAI_API_KEY) is not loaded in the server environment. Add it to .env.local and restart `npm run dev`.'
    );
  }
  try {
    const body = await request.json();
    const parsed = scoutRequestSchema.parse(body);

    const [{ provider, plan }, existingItems] = await Promise.all([
      generateDiscoveryPlan(parsed.prompt, { maxQueries: parsed.maxQueries }),
      collectiblesRepository.getAllItems(),
    ]);

    // Filter out active-listing-only channels from reference scouting
    const referencePlan = {
      ...plan,
      queries: plan.queries.filter((q) => q.channel !== 'ebay-au'),
    };

    const execution = await executeDiscoveryPlan(referencePlan, { dryRun: true });
    const existingById = new Map(existingItems.map((i) => [i.id, i]));
    const existingBySlug = new Map(existingItems.map((i) => [i.slug, i]));

    const seenKeys = new Set<string>();
    const candidates: ScoutCandidate[] = [];

    for (const run of execution.executed) {
      for (const rec of run.preview) {
        const key = `${rec.sourceName}:::${rec.externalId}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        const draft = buildPromotedItemDraft({
          sourceName: rec.sourceName,
          externalId: rec.externalId,
          rawPayload: rec.rawPayload,
        });
        if (!draft) continue;

        const existing = existingById.get(draft.itemId) ?? existingBySlug.get(draft.slug);

        candidates.push({
          key,
          sourceName: rec.sourceName,
          externalId: rec.externalId,
          externalUrl: rec.externalUrl,
          name: draft.name,
          description: draft.description,
          category: draft.category,
          subcategory: draft.subcategory,
          releaseYear: draft.releaseYear,
          manufacturerName: draft.manufacturerName,
          franchiseName: draft.franchiseName,
          imageUrl: draft.images[0]?.url ?? '/images/games/avp-arcade-placeholder.svg',
          fallbackImageUrl: draft.images[1]?.url,
          alreadyInCatalogue: Boolean(existing),
          existingItemId: existing?.id,
          existingSlug: existing?.slug,
          rawRecord: rec,
        });
      }
    }

    return ok({
      provider,
      plan: referencePlan,
      candidates,
      skipped: execution.skipped,
      errors: execution.errors,
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'production' && err instanceof Error && err.name !== 'ZodError') {
      console.error('[API v1 scout]', err);
      return apiError(500, 'SCOUT_ERROR', err.message);
    }
    return handleRouteError(err);
  }
}
