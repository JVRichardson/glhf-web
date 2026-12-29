import { connection, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { revalidateCatalogueTags } from '@/lib/cache/revalidate';
import { ingestRecordSchema } from '@/lib/ingestion/schemas';
import { promoteSourceRecord, stageSourceRecords } from '@/services/ingestion/ingestionService';

const ALLOWED_REFERENCE_SOURCES = new Set([
  'IGDB',
  'TMDB',
  'Wikidata',
  'Wikipedia',
  'TheGamesDB',
]);

const saveScoutItemSchema = z.object({
  record: ingestRecordSchema,
});

/**
 * Stages and promotes a single AI-scouted verified reference item (IGDB / TMDB / Wikidata)
 * into Neon so the user can immediately add it to their Watchlist or Wishlist.
 * Never accepts active asking listings or unverified prices.
 */
export async function POST(request: NextRequest) {
  await connection();
  try {
    const body = await request.json();
    const { record } = saveScoutItemSchema.parse(body);

    if (!ALLOWED_REFERENCE_SOURCES.has(record.sourceName)) {
      return apiError(
        400,
        'UNSUPPORTED_SOURCE',
        'Only verified IGDB, TMDB, or Wikidata reference records can be saved from AI Scout.'
      );
    }

    if (record.rawPayload.recordKind === 'listing') {
      return apiError(
        400,
        'INVALID_RECORD_KIND',
        'Active listing records cannot be saved as catalogue reference items.'
      );
    }

    const staged = await stageSourceRecords([
      {
        ...record,
        sourceType: 'api',
        verificationStatus: 'verified',
        isMockData: false,
      },
    ]);

    const sourceRecordId = staged.ids[0];
    if (!sourceRecordId) {
      return apiError(500, 'STAGING_FAILED', 'Could not stage scouted record.');
    }

    const promoted = await promoteSourceRecord(sourceRecordId);
    if (promoted.status !== 'promoted') {
      return apiError(
        422,
        'PROMOTION_FAILED',
        `Record could not be promoted (${promoted.status}).`
      );
    }

    revalidateCatalogueTags([
      'catalogue',
      'catalogue-items',
      'catalogue-filters',
      'catalogue-stats',
      `item-${promoted.slug}`,
    ]);

    return ok(promoted, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
