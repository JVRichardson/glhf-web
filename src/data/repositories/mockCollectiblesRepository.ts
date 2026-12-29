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
      if (params.manufacturerId && item.manufacturerId !== params.manufacturerId) {
        return false;
      }
      if (params.yearFrom !== undefined && item.releaseYear < params.yearFrom) {
        return false;
      }
      if (params.yearTo !== undefined && item.releaseYear > params.yearTo) {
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

    const total = filtered.length;
    const offset = params.offset ?? 0;
    const sliced =
      params.limit !== undefined ? filtered.slice(offset, offset + params.limit) : filtered.slice(offset);

    return { items: sliced, total };
  },
};
