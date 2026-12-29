import type { NextRequest } from 'next/server';
import { handleRouteError, paginated, parseSearchParams } from '@/lib/api/http';
import { searchQuerySchema } from '@/lib/api/schemas';
import { discoveryService } from '@/services/search/discoveryService';

export async function GET(request: NextRequest) {
  try {
    const parsed = searchQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const offset = (parsed.page - 1) * parsed.pageSize;
    const q = parsed.q?.trim() ?? '';

    const [{ items, total }, matchedFranchises] = await Promise.all([
      discoveryService.searchItemsPaginated({
        query: q || undefined,
        category: parsed.category,
        franchiseId: parsed.franchise,
        manufacturerId: parsed.manufacturer,
        yearFrom: parsed.yearFrom,
        yearTo: parsed.yearTo,
        sourceFilter: parsed.source,
        sort: parsed.sort,
        limit: parsed.pageSize,
        offset,
      }),
      q.length > 0 ? discoveryService.searchFranchisesByName(q, 5) : Promise.resolve([]),
    ]);

    return paginated(
      items,
      { page: parsed.page, pageSize: parsed.pageSize, total },
      {
        cache: { sMaxAge: 60, staleWhileRevalidate: 300 },
        extra:
          matchedFranchises.length > 0
            ? { matches: { franchises: matchedFranchises } }
            : undefined,
      }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
