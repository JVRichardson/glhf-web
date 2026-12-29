import type { NextRequest } from 'next/server';
import { handleRouteError, ok, parseSearchParams } from '@/lib/api/http';
import { retailersQuerySchema } from '@/lib/api/schemas';
import { marketplaceService } from '@/services/marketplace/marketplaceService';

export async function GET(request: NextRequest) {
  try {
    const query = retailersQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const retailers = await marketplaceService.getRetailers();
    const filtered = query.country
      ? retailers.filter((r) => r.country === query.country)
      : retailers;

    return ok(filtered, { cache: { sMaxAge: 3600, staleWhileRevalidate: 7200 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
