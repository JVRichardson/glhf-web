import { connection, type NextRequest } from 'next/server';
import { handleRouteError, ok, parseSearchParams } from '@/lib/api/http';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { reviewQuerySchema } from '@/lib/ingestion/schemas';
import { listSourceRecords } from '@/services/ingestion/ingestionService';

export async function GET(request: NextRequest) {
  await connection();
  const authError = requireIngestionKey(request);
  if (authError) return authError;

  try {
    const query = reviewQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const records = await listSourceRecords(query);
    return ok(records);
  } catch (err) {
    return handleRouteError(err);
  }
}
