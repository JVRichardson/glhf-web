import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import type {
  CategorySlug,
  CollectibleItem,
  MarketValueEstimate,
  ProductListing,
  Retailer,
} from '@/types/collectibles';

export interface MarketplaceFilters {
  query?: string;
  category?: CategorySlug | 'all';
  condition?: string;
  retailerId?: string;
}

export interface EnrichedListing {
  listing: ProductListing;
  item: CollectibleItem;
  retailer: Retailer | undefined;
  marketEstimate: MarketValueEstimate | undefined;
}

export const CONDITION_FILTER_OPTIONS = [
  'Sealed',
  'Complete in Box',
  'Opened',
  'Used',
  'New',
] as const;

export const marketplaceService = {
  async searchListings(filters: MarketplaceFilters = {}): Promise<EnrichedListing[]> {
    const [listings, items, retailers, estimates] = await Promise.all([
      collectiblesRepository.getAllListings(),
      collectiblesRepository.getAllItems(),
      collectiblesRepository.getAllRetailers(),
      collectiblesRepository.getAllMarketEstimates(),
    ]);

    const itemById = new Map(items.map((item) => [item.id, item]));
    const retailerById = new Map(retailers.map((retailer) => [retailer.id, retailer]));
    const estimateByItemId = new Map(estimates.map((estimate) => [estimate.itemId, estimate]));
    const q = (filters.query ?? '').trim().toLowerCase();

    return listings
      .map((listing) => {
        const item = itemById.get(listing.itemId);
        if (!item) return null;

        return {
          listing,
          item,
          retailer: retailerById.get(listing.retailerId),
          marketEstimate: estimateByItemId.get(item.id),
        };
      })
      .filter((entry): entry is EnrichedListing => entry !== null)
      .filter(({ listing, item, retailer }) => {
        if (filters.category && filters.category !== 'all' && item.category !== filters.category) {
          return false;
        }
        if (filters.retailerId && listing.retailerId !== filters.retailerId) {
          return false;
        }
        if (filters.condition) {
          const target = filters.condition.toLowerCase();
          const matchesCondition = listing.condition.toLowerCase() === target;
          const matchesCompleteness = listing.completeness.toLowerCase() === target;
          if (!matchesCondition && !matchesCompleteness) {
            return false;
          }
        }
        if (!q) return true;

        return (
          listing.title.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          (retailer?.name.toLowerCase().includes(q) ?? false)
        );
      });
  },

  async getRetailers(): Promise<Retailer[]> {
    return collectiblesRepository.getAllRetailers();
  },
};
