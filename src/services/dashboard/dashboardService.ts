import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import type {
  CategorySlug,
  CollectibleItem,
  CompletedSaleRecord,
  MarketValueEstimate,
  ProductListing,
  Retailer,
} from '@/types/collectibles';

export interface CategoryBreakdown {
  category: CategorySlug;
  count: number;
  percentage: number;
}

export interface MarketHighlightRow {
  listing: ProductListing;
  item: CollectibleItem;
  retailer: Retailer | undefined;
  marketEstimate: MarketValueEstimate | undefined;
  deltaPercent: number | null;
}

export interface DashboardSummary {
  totalItems: number;
  totalFranchises: number;
  totalActiveListings: number;
  totalTrackedRetailers: number;
  totalEstimatedCatalogueMedianAUD: number;
  categoryBreakdown: CategoryBreakdown[];
  marketHighlights: MarketHighlightRow[];
  recentSales: Array<{ sale: CompletedSaleRecord; item: CollectibleItem | undefined }>;
}

export const dashboardService = {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const [items, franchises, listings, retailers, sales, estimates] = await Promise.all([
      collectiblesRepository.getAllItems(),
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllListings(),
      collectiblesRepository.getAllRetailers(),
      collectiblesRepository.getAllCompletedSales(),
      collectiblesRepository.getAllMarketEstimates(),
    ]);

    const itemById = new Map(items.map((item) => [item.id, item]));
    const retailerById = new Map(retailers.map((retailer) => [retailer.id, retailer]));
    const estimateByItemId = new Map(estimates.map((estimate) => [estimate.itemId, estimate]));

    const categoryCounts = new Map<CategorySlug, number>();
    for (const item of items) {
      categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1);
    }

    const categoryBreakdown: CategoryBreakdown[] = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({
        category,
        count,
        percentage: items.length > 0 ? Math.round((count / items.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const marketHighlights: MarketHighlightRow[] = listings
      .map((listing) => {
        const item = itemById.get(listing.itemId);
        if (!item) return null;

        const marketEstimate = estimateByItemId.get(item.id);
        const deltaPercent =
          marketEstimate && marketEstimate.estimatedMedian > 0
            ? Math.round(
                ((listing.askingPrice - marketEstimate.estimatedMedian) /
                  marketEstimate.estimatedMedian) *
                  100
              )
            : null;

        return {
          listing,
          item,
          retailer: retailerById.get(listing.retailerId),
          marketEstimate,
          deltaPercent,
        };
      })
      .filter((row): row is MarketHighlightRow => row !== null);

    const totalEstimatedCatalogueMedianAUD = estimates.reduce(
      (sum, est) => sum + est.estimatedMedian,
      0
    );

    const recentSales = [...sales]
      .sort((a, b) => b.soldDate.localeCompare(a.soldDate))
      .map((sale) => ({
        sale,
        item: itemById.get(sale.itemId),
      }));

    return {
      totalItems: items.length,
      totalFranchises: franchises.length,
      totalActiveListings: listings.length,
      totalTrackedRetailers: retailers.length,
      totalEstimatedCatalogueMedianAUD,
      categoryBreakdown,
      marketHighlights,
      recentSales,
    };
  },
};
