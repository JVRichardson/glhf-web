import type {
  CategorySlug,
  Character,
  CollectibleItem,
  CompletedSaleRecord,
  Franchise,
  Manufacturer,
  MarketValueEstimate,
  ProductListing,
  Retailer,
} from '@/types/collectibles';

export type DataSource = 'mock' | 'postgres';

export interface ItemSearchParams {
  query?: string;
  category?: CategorySlug | 'all';
  franchiseId?: string;
  manufacturerId?: string;
  yearFrom?: number;
  yearTo?: number;
  limit?: number;
  offset?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export interface ListingSearchParams {
  query?: string;
  category?: CategorySlug | 'all';
  condition?: string;
  retailerId?: string;
  inStockOnly?: boolean;
}

export interface CollectiblesRepository {
  getAllItems(): Promise<CollectibleItem[]>;
  getAllFranchises(): Promise<Franchise[]>;
  getAllCharacters(): Promise<Character[]>;
  getAllManufacturers(): Promise<Manufacturer[]>;
  getAllRetailers(): Promise<Retailer[]>;
  getAllListings(): Promise<ProductListing[]>;
  getAllCompletedSales(): Promise<CompletedSaleRecord[]>;
  getAllMarketEstimates(): Promise<MarketValueEstimate[]>;

  getItemBySlug(slug: string): Promise<CollectibleItem | null>;
  getItemsByIds(ids: string[]): Promise<CollectibleItem[]>;
  getFranchiseBySlug(slug: string): Promise<Franchise | null>;
  getCharacterBySlug(slug: string): Promise<Character | null>;
  getManufacturerBySlug(slug: string): Promise<Manufacturer | null>;
  getListingsByItemId(itemId: string): Promise<ProductListing[]>;
  getCompletedSalesByItemId(itemId: string): Promise<CompletedSaleRecord[]>;
  getMarketEstimateByItemId(itemId: string): Promise<MarketValueEstimate | null>;
  searchItems(params?: ItemSearchParams): Promise<PaginatedResult<CollectibleItem>>;
}
