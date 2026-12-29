import { connection } from 'next/server';
import { handleRouteError, ok } from '@/lib/api/http';
import { CATEGORY_SLUGS } from '@/lib/api/schemas';
import { CONDITION_FILTER_OPTIONS } from '@/services/marketplace/marketplaceService';
import { discoveryService } from '@/services/search/discoveryService';

export async function GET() {
  await connection();
  try {
    const metadata = await discoveryService.getFilterMetadata();
    return ok(
      {
        categories: CATEGORY_SLUGS,
        conditions: CONDITION_FILTER_OPTIONS,
        franchises: metadata.franchises,
        manufacturers: metadata.manufacturers,
      },
      { cache: { sMaxAge: 300, staleWhileRevalidate: 3600 } }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
