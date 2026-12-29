import { connection, type NextRequest } from 'next/server';
import { handleRouteError, ok } from '@/lib/api/http';
import { revalidateCatalogueTags } from '@/lib/cache/revalidate';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { recomputeEstimatesSchema } from '@/lib/ingestion/schemas';
import { recomputeMarketEstimates } from '@/services/ingestion/ingestionService';

export async function POST(request: NextRequest) {
  await connection();
  const authError = requireIngestionKey(request);
  if (authError) return authError;

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = recomputeEstimatesSchema.parse(body);
    const result = await recomputeMarketEstimates(parsed);
    revalidateCatalogueTags(['catalogue', 'catalogue-items', 'catalogue-stats']);
    return ok(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
