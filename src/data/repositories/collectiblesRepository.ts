import itemsData from '@/data/mock/items.json';
import entitiesData from '@/data/mock/entities.json';
import marketplaceData from '@/data/mock/marketplace.json';
import type {
  CollectibleItem,
  Franchise,
  Character,
  Manufacturer,
  Retailer,
  ProductListing,
  CompletedSaleRecord,
  MarketValueEstimate,
} from '@/types/collectibles';

export const collectiblesRepository = {
  async getAllItems(): Promise<CollectibleItem[]> {
    return itemsData as CollectibleItem[];
  },

  async getAllFranchises(): Promise<Franchise[]> {
    return entitiesData.franchises as Franchise[];
  },

  async getAllCharacters(): Promise<Character[]> {
    return entitiesData.characters as Character[];
  },

  async getAllManufacturers(): Promise<Manufacturer[]> {
    return entitiesData.manufacturers as Manufacturer[];
  },

  async getAllRetailers(): Promise<Retailer[]> {
    return entitiesData.retailers as Retailer[];
  },

  async getAllListings(): Promise<ProductListing[]> {
    return marketplaceData.listings as ProductListing[];
  },

  async getAllCompletedSales(): Promise<CompletedSaleRecord[]> {
    return marketplaceData.completedSales as CompletedSaleRecord[];
  },

  async getAllMarketEstimates(): Promise<MarketValueEstimate[]> {
    return marketplaceData.marketEstimates as MarketValueEstimate[];
  },
};
