import type { NextRequest } from 'next/server';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import { apiError, handleRouteError, ok, parseSearchParams } from '@/lib/api/http';
import { itemSalesQuerySchema, slugSchema } from '@/lib/api/schemas';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const validSlug = slugSchema.parse(slug);
    const query = itemSalesQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));

    const item = await collectiblesRepository.getItemBySlug(validSlug);
    if (!item) {
      return apiError(404, 'ITEM_NOT_FOUND', `Item "${validSlug}" was not found.`);
    }

    const sales = await collectiblesRepository.getCompletedSalesByItemId(item.id);
    const filtered = sales
      .filter((s) =>
        query.condition ? s.condition.toLowerCase() === query.condition.toLowerCase() : true
      )
      .sort((a, b) => b.soldDate.localeCompare(a.soldDate))
      .slice(0, query.limit);

    return ok(
      { itemId: item.id, slug: item.slug, completedSales: filtered },
      { cache: { sMaxAge: 300, staleWhileRevalidate: 600 } }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
