import type { NextRequest } from 'next/server';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import { apiError, handleRouteError, ok, parseSearchParams } from '@/lib/api/http';
import { itemListingsQuerySchema, slugSchema } from '@/lib/api/schemas';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const validSlug = slugSchema.parse(slug);
    const filters = itemListingsQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));

    const item = await collectiblesRepository.getItemBySlug(validSlug);
    if (!item) {
      return apiError(404, 'ITEM_NOT_FOUND', `Item "${validSlug}" was not found.`);
    }

    const [listings, retailers] = await Promise.all([
      collectiblesRepository.getListingsByItemId(item.id),
      collectiblesRepository.getAllRetailers(),
    ]);

    const filtered = listings
      .filter((lst) => {
        if (filters.retailerId && lst.retailerId !== filters.retailerId) return false;
        if (filters.inStock === 'true' && !lst.inStock) return false;
        if (filters.inStock === 'false' && lst.inStock) return false;
        if (filters.condition) {
          const target = filters.condition.toLowerCase();
          if (
            lst.condition.toLowerCase() !== target &&
            lst.completeness.toLowerCase() !== target
          ) {
            return false;
          }
        }
        return true;
      })
      .map((listing) => ({
        listing,
        retailer: retailers.find((r) => r.id === listing.retailerId),
        landedPrice:
          listing.shippingPrice !== null ? listing.askingPrice + listing.shippingPrice : null,
      }));

    return ok(
      { itemId: item.id, slug: item.slug, listings: filtered },
      { cache: { sMaxAge: 30, staleWhileRevalidate: 120 } }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
