import { connection, type NextRequest } from 'next/server';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { reviewDecisionSchema } from '@/lib/ingestion/schemas';
import { reviewSourceRecord } from '@/services/ingestion/ingestionService';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sourceRecordId: string }> }
) {
  await connection();
  const authError = requireIngestionKey(request);
  if (authError) return authError;

  try {
    const { sourceRecordId } = await context.params;
    const body = await request.json();
    const { decision } = reviewDecisionSchema.parse(body);

    const updated = await reviewSourceRecord(sourceRecordId, decision);
    if (!updated) {
      return apiError(404, 'SOURCE_RECORD_NOT_FOUND', `Source record "${sourceRecordId}" not found.`);
    }

    return ok(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}
