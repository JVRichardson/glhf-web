import { connection, type NextRequest } from 'next/server';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { revalidateCatalogueTags } from '@/lib/cache/revalidate';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { promoteSourceRecord } from '@/services/ingestion/ingestionService';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sourceRecordId: string }> }
) {
  await connection();
  const authError = requireIngestionKey(request);
  if (authError) return authError;

  try {
    const { sourceRecordId } = await context.params;
    const result = await promoteSourceRecord(sourceRecordId);

    if (result.status === 'not_found') {
      return apiError(404, 'SOURCE_RECORD_NOT_FOUND', `Source record "${sourceRecordId}" not found.`);
    }
    if (result.status === 'rejected') {
      return apiError(409, 'SOURCE_RECORD_REJECTED', 'Rejected records cannot be promoted.');
    }
    if (result.status === 'invalid_payload') {
      return apiError(422, 'INVALID_SOURCE_PAYLOAD', 'Source record payload is missing required item fields.');
    }

    revalidateCatalogueTags([
      'catalogue',
      'catalogue-items',
      'catalogue-filters',
      'catalogue-stats',
      `item-${result.slug}`,
    ]);

    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
