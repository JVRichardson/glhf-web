import type { NextRequest } from 'next/server';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import { handleRouteError, paginated, parseSearchParams } from '@/lib/api/http';
import { searchQuerySchema } from '@/lib/api/schemas';
import { discoveryService } from '@/services/search/discoveryService';

export async function GET(request: NextRequest) {
  try {
    const parsed = searchQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const offset = (parsed.page - 1) * parsed.pageSize;

    const [{ items, total }, franchises] = await Promise.all([
      discoveryService.searchItemsPaginated({
        query: parsed.q,
        category: parsed.category,
        franchiseId: parsed.franchise,
        manufacturerId: parsed.manufacturer,
        limit: parsed.pageSize,
        offset,
      }),
      collectiblesRepository.getAllFranchises(),
    ]);

    const q = (parsed.q ?? '').toLowerCase();
    const matchedFranchises = q
      ? franchises.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 5)
      : [];

    const response = paginated(
      items,
      { page: parsed.page, pageSize: parsed.pageSize, total },
      { cache: { sMaxAge: 60, staleWhileRevalidate: 300 } }
    );

    if (matchedFranchises.length > 0) {
      const body = await response.json();
      return new Response(
        JSON.stringify({ ...body, matches: { franchises: matchedFranchises } }),
        {
          status: response.status,
          headers: response.headers,
        }
      );
    }

    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
