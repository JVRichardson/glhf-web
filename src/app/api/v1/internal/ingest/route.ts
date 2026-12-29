import { connection, type NextRequest } from 'next/server';
import { handleRouteError, ok } from '@/lib/api/http';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { ingestBatchSchema } from '@/lib/ingestion/schemas';
import { stageSourceRecords } from '@/services/ingestion/ingestionService';

export async function POST(request: NextRequest) {
  await connection();
  const authError = requireIngestionKey(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const parsed = ingestBatchSchema.parse(body);
    const result = await stageSourceRecords(parsed.records);
    return ok(result, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
