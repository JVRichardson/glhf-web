import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import type { ItemSortOption, ItemSourceFilter } from '@/data/repositories/types';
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
  yearFrom?: number;
  yearTo?: number;
  sourceFilter?: ItemSourceFilter;
  sort?: ItemSortOption;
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
    filters: SearchFilters & { limit?: number; offset?: number } = {}
  ) {
    return collectiblesRepository.searchItems(filters);
  },

  async searchFranchisesByName(query: string, limit = 5): Promise<Franchise[]> {
    return collectiblesRepository.searchFranchisesByName(query, limit);
  },

  async getCatalogueStats() {
    return collectiblesRepository.getCatalogueStats();
  },

  async getItemIdentifiers() {
    return collectiblesRepository.getItemIdentifiers();
  },

  async getItemDetailBySlug(slug: string): Promise<ItemDetailBundle | null> {
    const item = await collectiblesRepository.getItemBySlug(slug);
    if (!item) return null;

    const relatedIds = item.relationships.map((rel) => rel.targetItemId);
    const [
      franchises,
      characters,
      manufacturer,
      relatedTargets,
      listings,
      sales,
      estimate,
    ] = await Promise.all([
      collectiblesRepository.getFranchisesByIds(item.franchiseIds),
      collectiblesRepository.getCharactersByIds(item.characterIds),
      collectiblesRepository.getManufacturerById(item.manufacturerId),
      collectiblesRepository.getItemsByIds(relatedIds),
      collectiblesRepository.getListingsByItemId(item.id),
      collectiblesRepository.getCompletedSalesByItemId(item.id),
      collectiblesRepository.getMarketEstimateByItemId(item.id),
    ]);

    const retailerIds = Array.from(new Set(listings.map((l) => l.retailerId)));
    const retailers =
      retailerIds.length > 0 ? await collectiblesRepository.getRetailersByIds(retailerIds) : [];
    const retailerById = new Map(retailers.map((r) => [r.id, r]));
    const relatedById = new Map(relatedTargets.map((i) => [i.id, i]));

    const relatedItems = item.relationships
      .map((rel) => {
        const target = relatedById.get(rel.targetItemId);
        return target ? { item: target, relationLabel: rel.label ?? rel.type } : null;
      })
      .filter((entry): entry is { item: CollectibleItem; relationLabel: string } => entry !== null);

    const itemListings = listings.map((listing) => ({
      listing,
      retailer: retailerById.get(listing.retailerId),
    }));

    return {
      item,
      franchises,
      characters,
      manufacturer: manufacturer ?? undefined,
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
