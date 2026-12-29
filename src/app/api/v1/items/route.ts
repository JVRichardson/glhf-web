import type { NextRequest } from 'next/server';
import { handleRouteError, paginated, parseSearchParams } from '@/lib/api/http';
import { itemsQuerySchema } from '@/lib/api/schemas';
import { discoveryService } from '@/services/search/discoveryService';

export async function GET(request: NextRequest) {
  try {
    const parsed = itemsQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const offset = (parsed.page - 1) * parsed.pageSize;

    const { items, total } = await discoveryService.searchItemsPaginated({
      query: parsed.q,
      category: parsed.category,
      franchiseId: parsed.franchiseId,
      manufacturerId: parsed.manufacturerId,
      yearFrom: parsed.yearFrom,
      yearTo: parsed.yearTo,
      sourceFilter: parsed.source,
      sort: parsed.sort,
      limit: parsed.pageSize,
      offset,
    });

    return paginated(
      items,
      { page: parsed.page, pageSize: parsed.pageSize, total },
      { cache: { sMaxAge: 60, staleWhileRevalidate: 300 } }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
