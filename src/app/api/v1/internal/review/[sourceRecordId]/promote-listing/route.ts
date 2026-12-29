import { connection, type NextRequest } from 'next/server';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { revalidateCatalogueTags } from '@/lib/cache/revalidate';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { promoteListingRecord } from '@/services/ingestion/ingestionService';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sourceRecordId: string }> }
) {
  await connection();
  const authError = requireIngestionKey(request);
  if (authError) return authError;

  try {
    const { sourceRecordId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { itemId?: string };
    const result = await promoteListingRecord(sourceRecordId, {
      itemId: typeof body.itemId === 'string' ? body.itemId : undefined,
    });

    if (result.status === 'not_found') {
      return apiError(404, 'SOURCE_RECORD_NOT_FOUND', `Source record "${sourceRecordId}" not found.`);
    }
    if (result.status === 'rejected') {
      return apiError(409, 'SOURCE_RECORD_REJECTED', 'Rejected records cannot be promoted.');
    }
    if (result.status === 'invalid_payload') {
      return apiError(422, 'INVALID_LISTING_PAYLOAD', 'Source record payload is not a valid active listing.');
    }
    if (result.status === 'unmatched_item') {
      return apiError(
        422,
        'UNMATCHED_ITEM',
        'No confident barcode or title match found. Pass { "itemId": "..." } to link manually.'
      );
    }

    revalidateCatalogueTags(['catalogue', 'catalogue-items', 'catalogue-stats']);

    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
