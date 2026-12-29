import itemsData from '@/data/mock/items.json';
import entitiesData from '@/data/mock/entities.json';
import marketplaceData from '@/data/mock/marketplace.json';
import type {
  Character,
  CollectibleItem,
  CompletedSaleRecord,
  Franchise,
  Manufacturer,
  MarketValueEstimate,
  ProductListing,
  Retailer,
} from '@/types/collectibles';
import type {
  CatalogueStats,
  CollectiblesRepository,
  ItemSearchParams,
  PaginatedResult,
} from './types';

const items = itemsData as CollectibleItem[];
const franchises = entitiesData.franchises as Franchise[];
const characters = entitiesData.characters as Character[];
const manufacturers = entitiesData.manufacturers as Manufacturer[];
const retailers = entitiesData.retailers as Retailer[];
const listings = marketplaceData.listings as ProductListing[];
const completedSales = marketplaceData.completedSales as CompletedSaleRecord[];
const marketEstimates = marketplaceData.marketEstimates as MarketValueEstimate[];

function scoreItemRelevance(item: CollectibleItem, q: string): number {
  const name = item.name.toLowerCase();
  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.includes(q)) return 60;
  if (item.subcategory.toLowerCase().includes(q)) return 40;
  if (item.description.toLowerCase().includes(q)) return 25;
  return 10;
}

export const mockCollectiblesRepository: CollectiblesRepository = {
  async getAllItems(): Promise<CollectibleItem[]> {
    return items;
  },

  async getAllFranchises(): Promise<Franchise[]> {
    return franchises;
  },

  async getAllCharacters(): Promise<Character[]> {
    return characters;
  },

  async getAllManufacturers(): Promise<Manufacturer[]> {
    return manufacturers;
  },

  async getAllRetailers(): Promise<Retailer[]> {
    return retailers;
  },

  async getAllListings(): Promise<ProductListing[]> {
    return listings;
  },

  async getAllCompletedSales(): Promise<CompletedSaleRecord[]> {
    return completedSales;
  },

  async getAllMarketEstimates(): Promise<MarketValueEstimate[]> {
    return marketEstimates;
  },

  async getItemIdentifiers(): Promise<Array<{ id: string; slug: string }>> {
    return items.map((item) => ({ id: item.id, slug: item.slug }));
  },

  async getCatalogueStats(): Promise<CatalogueStats> {
    const verifiedItems = items.filter((item) => !item.isMockData).length;
    const mockItems = items.length - verifiedItems;
    const totalEstimatedCatalogueMedianAUD = marketEstimates.reduce(
      (sum, est) => sum + est.estimatedMedian,
      0
    );

    return {
      totalItems: items.length,
      verifiedItems,
      mockItems,
      totalFranchises: franchises.length,
      totalActiveListings: listings.length,
      totalTrackedRetailers: retailers.length,
      totalEstimatedCatalogueMedianAUD,
    };
  },

  async searchFranchisesByName(query: string, limit = 5): Promise<Franchise[]> {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return franchises.filter((f) => f.name.toLowerCase().includes(q)).slice(0, limit);
  },

  async getFranchisesByIds(ids: string[]): Promise<Franchise[]> {
    if (ids.length === 0) return [];
    const idSet = new Set(ids);
    return franchises.filter((f) => idSet.has(f.id));
  },

  async getCharactersByIds(ids: string[]): Promise<Character[]> {
    if (ids.length === 0) return [];
    const idSet = new Set(ids);
    return characters.filter((c) => idSet.has(c.id));
  },

  async getCharactersByFranchiseId(franchiseId: string): Promise<Character[]> {
    return characters.filter((c) => c.franchiseIds.includes(franchiseId));
  },

  async getFranchiseItemCounts(): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const item of items) {
      for (const fId of item.franchiseIds) {
        counts[fId] = (counts[fId] ?? 0) + 1;
      }
    }
    return counts;
  },

  async getCharacterItemCounts(): Promise<Record<string, number>> {
    const counts: Record<string, number> = {};
    for (const item of items) {
      for (const cId of item.characterIds) {
        counts[cId] = (counts[cId] ?? 0) + 1;
      }
    }
    return counts;
  },

  async getManufacturerItemCounts(): Promise<
    Record<string, { count: number; subcategories: string[] }>
  > {
    const map: Record<string, { count: number; subSet: Set<string> }> = {};
    for (const item of items) {
      if (!map[item.manufacturerId]) {
        map[item.manufacturerId] = { count: 0, subSet: new Set() };
      }
      map[item.manufacturerId].count += 1;
      map[item.manufacturerId].subSet.add(item.subcategory);
    }
    const result: Record<string, { count: number; subcategories: string[] }> = {};
    for (const [id, entry] of Object.entries(map)) {
      result[id] = { count: entry.count, subcategories: Array.from(entry.subSet) };
    }
    return result;
  },

  async getManufacturerById(id: string): Promise<Manufacturer | null> {
    return manufacturers.find((m) => m.id === id) ?? null;
  },

  async getRetailersByIds(ids: string[]): Promise<Retailer[]> {
    if (ids.length === 0) return [];
    const idSet = new Set(ids);
    return retailers.filter((r) => idSet.has(r.id));
  },

  async getItemBySlug(slug: string): Promise<CollectibleItem | null> {
    return items.find((i) => i.slug === slug) ?? null;
  },

  async getItemsByIds(ids: string[]): Promise<CollectibleItem[]> {
    if (ids.length === 0) return [];
    const idSet = new Set(ids);
    return items.filter((i) => idSet.has(i.id));
  },

  async getFranchiseBySlug(slug: string): Promise<Franchise | null> {
    return franchises.find((f) => f.slug === slug) ?? null;
  },

  async getCharacterBySlug(slug: string): Promise<Character | null> {
    return characters.find((c) => c.slug === slug) ?? null;
  },

  async getManufacturerBySlug(slug: string): Promise<Manufacturer | null> {
    return manufacturers.find((m) => m.slug === slug) ?? null;
  },

  async getListingsByItemId(itemId: string): Promise<ProductListing[]> {
    return listings.filter((l) => l.itemId === itemId);
  },

  async getCompletedSalesByItemId(itemId: string): Promise<CompletedSaleRecord[]> {
    return completedSales.filter((s) => s.itemId === itemId);
  },

  async getMarketEstimateByItemId(itemId: string): Promise<MarketValueEstimate | null> {
    return marketEstimates.find((e) => e.itemId === itemId) ?? null;
  },

  async searchItems(params: ItemSearchParams = {}): Promise<PaginatedResult<CollectibleItem>> {
    const q = (params.query ?? '').trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (params.category && params.category !== 'all' && item.category !== params.category) {
        return false;
      }
      if (params.franchiseId && !item.franchiseIds.includes(params.franchiseId)) {
        return false;
      }
      if (params.characterId && !item.characterIds.includes(params.characterId)) {
        return false;
      }
      if (params.manufacturerId && item.manufacturerId !== params.manufacturerId) {
        return false;
      }
      if (params.yearFrom !== undefined && item.releaseYear < params.yearFrom) {
        return false;
      }
      if (params.yearTo !== undefined && item.releaseYear > params.yearTo) {
        return false;
      }
      if (params.sourceFilter === 'verified' && item.isMockData) {
        return false;
      }
      if (params.sourceFilter === 'mock' && !item.isMockData) {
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

      const matchesVariant = (item.variants ?? []).some(
        (v) =>
          v.variantName.toLowerCase().includes(q) ||
          (v.skuOrBarcode?.toLowerCase().includes(q) ?? false) ||
          (v.identifiers?.some((id) => id.value.toLowerCase().includes(q)) ?? false)
      );

      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q) ||
        manufacturerName.includes(q) ||
        itemFranchises.some((name) => name.includes(q)) ||
        itemCharacters.some((name) => name.includes(q)) ||
        matchesVariant
      );
    });

    const sort = params.sort ?? (q ? 'relevance' : 'name_asc');
    const sorted = [...filtered].sort((a, b) => {
      if (sort === 'year_desc') return b.releaseYear - a.releaseYear || a.name.localeCompare(b.name);
      if (sort === 'year_asc') return a.releaseYear - b.releaseYear || a.name.localeCompare(b.name);
      if (sort === 'newest') return b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name);
      if (sort === 'relevance' && q) {
        return scoreItemRelevance(b, q) - scoreItemRelevance(a, q) || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });

    const total = sorted.length;
    const offset = params.offset ?? 0;
    const sliced =
      params.limit !== undefined ? sorted.slice(offset, offset + params.limit) : sorted.slice(offset);

    return { items: sliced, total };
  },
};
