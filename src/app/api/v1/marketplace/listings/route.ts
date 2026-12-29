import type { NextRequest } from 'next/server';
import { handleRouteError, paginated, parseSearchParams } from '@/lib/api/http';
import { marketplaceQuerySchema } from '@/lib/api/schemas';
import { marketplaceService } from '@/services/marketplace/marketplaceService';

export async function GET(request: NextRequest) {
  try {
    const parsed = marketplaceQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const results = await marketplaceService.searchListings({
      query: parsed.q,
      category: parsed.category,
      condition: parsed.condition,
      retailerId: parsed.retailerId,
    });

    const filtered = results.filter((entry) => {
      if (parsed.inStock === 'true' && !entry.listing.inStock) return false;
      if (parsed.inStock === 'false' && entry.listing.inStock) return false;
      return true;
    });

    const enriched = filtered.map((entry) => {
      const shippingKnown = entry.listing.shippingPrice !== null;
      const landedPrice = shippingKnown
        ? entry.listing.askingPrice + entry.listing.shippingPrice!
        : null;
      const deltaPercent =
        entry.marketEstimate && entry.marketEstimate.estimatedMedian > 0
          ? Math.round(
              ((entry.listing.askingPrice - entry.marketEstimate.estimatedMedian) /
                entry.marketEstimate.estimatedMedian) *
                100
            )
          : null;

      return {
        ...entry,
        shippingKnown,
        landedPrice,
        deltaPercent,
      };
    });

    enriched.sort((a, b) => {
      switch (parsed.sort) {
        case 'asking_desc':
          return b.listing.askingPrice - a.listing.askingPrice;
        case 'landed_asc': {
          const aVal = a.landedPrice ?? Number.POSITIVE_INFINITY;
          const bVal = b.landedPrice ?? Number.POSITIVE_INFINITY;
          return aVal - bVal;
        }
        case 'delta_asc': {
          const aVal = a.deltaPercent ?? Number.POSITIVE_INFINITY;
          const bVal = b.deltaPercent ?? Number.POSITIVE_INFINITY;
          return aVal - bVal;
        }
        case 'asking_asc':
        default:
          return a.listing.askingPrice - b.listing.askingPrice;
      }
    });

    const offset = (parsed.page - 1) * parsed.pageSize;
    const sliced = enriched.slice(offset, offset + parsed.pageSize);

    return paginated(
      sliced,
      { page: parsed.page, pageSize: parsed.pageSize, total: enriched.length },
      { cache: { sMaxAge: 30, staleWhileRevalidate: 120 } }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
