import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import type {
  CategorySlug,
  CollectibleItem,
  Franchise,
  Character,
  Manufacturer,
  ProductListing,
  CompletedSaleRecord,
  MarketValueEstimate,
  Retailer,
} from '@/types/collectibles';

export interface SearchFilters {
  query?: string;
  category?: CategorySlug | 'all';
  franchiseId?: string;
  manufacturerId?: string;
}

export interface ItemDetailBundle {
  item: CollectibleItem;
  franchises: Franchise[];
  characters: Character[];
  manufacturer: Manufacturer | undefined;
  relatedItems: Array<{ item: CollectibleItem; relationLabel: string }>;
  listings: Array<{ listing: ProductListing; retailer: Retailer | undefined }>;
  completedSales: CompletedSaleRecord[];
  marketEstimate: MarketValueEstimate | undefined;
}

export const discoveryService = {
  async searchItems(filters: SearchFilters = {}): Promise<CollectibleItem[]> {
    const result = await collectiblesRepository.searchItems(filters);
    return result.items;
  },

  async searchItemsPaginated(
    filters: SearchFilters & { yearFrom?: number; yearTo?: number; limit?: number; offset?: number } = {}
  ) {
    return collectiblesRepository.searchItems(filters);
  },

  async getItemDetailBySlug(slug: string): Promise<ItemDetailBundle | null> {
    const item = await collectiblesRepository.getItemBySlug(slug);
    if (!item) return null;

    const relatedIds = item.relationships.map((rel) => rel.targetItemId);
    const [franchises, characters, manufacturers, retailers, relatedTargets, listings, sales, estimate] =
      await Promise.all([
        collectiblesRepository.getAllFranchises(),
        collectiblesRepository.getAllCharacters(),
        collectiblesRepository.getAllManufacturers(),
        collectiblesRepository.getAllRetailers(),
        collectiblesRepository.getItemsByIds(relatedIds),
        collectiblesRepository.getListingsByItemId(item.id),
        collectiblesRepository.getCompletedSalesByItemId(item.id),
        collectiblesRepository.getMarketEstimateByItemId(item.id),
      ]);

    const relatedItems = item.relationships
      .map((rel) => {
        const target = relatedTargets.find((i) => i.id === rel.targetItemId);
        return target ? { item: target, relationLabel: rel.label ?? rel.type } : null;
      })
      .filter((entry): entry is { item: CollectibleItem; relationLabel: string } => entry !== null);

    const itemListings = listings.map((listing) => ({
      listing,
      retailer: retailers.find((r) => r.id === listing.retailerId),
    }));

    return {
      item,
      franchises: franchises.filter((f) => item.franchiseIds.includes(f.id)),
      characters: characters.filter((c) => item.characterIds.includes(c.id)),
      manufacturer: manufacturers.find((m) => m.id === item.manufacturerId),
      relatedItems,
      listings: itemListings,
      completedSales: sales,
      marketEstimate: estimate ?? undefined,
    };
  },

  async getFilterMetadata() {
    const [franchises, manufacturers] = await Promise.all([
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllManufacturers(),
    ]);
    return { franchises, manufacturers };
  },
};
