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
    const [items, franchises, characters, manufacturers] = await Promise.all([
      collectiblesRepository.getAllItems(),
      collectiblesRepository.getAllFranchises(),
      collectiblesRepository.getAllCharacters(),
      collectiblesRepository.getAllManufacturers(),
    ]);

    const q = (filters.query ?? '').trim().toLowerCase();

    return items.filter((item) => {
      if (filters.category && filters.category !== 'all' && item.category !== filters.category) {
        return false;
      }
      if (filters.franchiseId && !item.franchiseIds.includes(filters.franchiseId)) {
        return false;
      }
      if (filters.manufacturerId && item.manufacturerId !== filters.manufacturerId) {
        return false;
      }
      if (!q) return true;

      const itemFranchises = franchises
        .filter((f) => item.franchiseIds.includes(f.id))
        .map((f) => f.name.toLowerCase());
      const itemCharacters = characters
        .filter((c) => item.characterIds.includes(c.id))
        .map((c) => c.name.toLowerCase());
      const manufacturerName =
        manufacturers.find((m) => m.id === item.manufacturerId)?.name.toLowerCase() ?? '';

      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q) ||
        manufacturerName.includes(q) ||
        itemFranchises.some((name) => name.includes(q)) ||
        itemCharacters.some((name) => name.includes(q))
      );
    });
  },

  async getItemDetailBySlug(slug: string): Promise<ItemDetailBundle | null> {
    const [items, franchises, characters, manufacturers, retailers, listings, sales, estimates] =
      await Promise.all([
        collectiblesRepository.getAllItems(),
        collectiblesRepository.getAllFranchises(),
        collectiblesRepository.getAllCharacters(),
        collectiblesRepository.getAllManufacturers(),
        collectiblesRepository.getAllRetailers(),
        collectiblesRepository.getAllListings(),
        collectiblesRepository.getAllCompletedSales(),
        collectiblesRepository.getAllMarketEstimates(),
      ]);

    const item = items.find((i) => i.slug === slug);
    if (!item) return null;

    const relatedItems = item.relationships
      .map((rel) => {
        const target = items.find((i) => i.id === rel.targetItemId);
        return target ? { item: target, relationLabel: rel.label ?? rel.type } : null;
      })
      .filter((entry): entry is { item: CollectibleItem; relationLabel: string } => entry !== null);

    const itemListings = listings
      .filter((l) => l.itemId === item.id)
      .map((listing) => ({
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
      completedSales: sales.filter((s) => s.itemId === item.id),
      marketEstimate: estimates.find((e) => e.itemId === item.id),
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
