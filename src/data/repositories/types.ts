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

export type ItemSortOption = 'relevance' | 'name_asc' | 'year_desc' | 'year_asc' | 'newest';
export type ItemSourceFilter = 'all' | 'verified' | 'mock';

export interface ItemSearchParams {
  query?: string;
  category?: CategorySlug | 'all';
  franchiseId?: string;
  characterId?: string;
  manufacturerId?: string;
  yearFrom?: number;
  yearTo?: number;
  sourceFilter?: ItemSourceFilter;
  sort?: ItemSortOption;
  limit?: number;
  offset?: number;
}

export interface CatalogueStats {
  totalItems: number;
  verifiedItems: number;
  mockItems: number;
  totalFranchises: number;
  totalActiveListings: number;
  totalTrackedRetailers: number;
  totalEstimatedCatalogueMedianAUD: number;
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

  getItemIdentifiers(): Promise<Array<{ id: string; slug: string }>>;
  getCatalogueStats(): Promise<CatalogueStats>;
  searchFranchisesByName(query: string, limit?: number): Promise<Franchise[]>;
  getFranchisesByIds(ids: string[]): Promise<Franchise[]>;
  getCharactersByIds(ids: string[]): Promise<Character[]>;
  getCharactersByFranchiseId(franchiseId: string): Promise<Character[]>;
  getManufacturerById(id: string): Promise<Manufacturer | null>;
  getRetailersByIds(ids: string[]): Promise<Retailer[]>;
  getFranchiseItemCounts(): Promise<Record<string, number>>;
  getCharacterItemCounts(): Promise<Record<string, number>>;
  getManufacturerItemCounts(): Promise<Record<string, { count: number; subcategories: string[] }>>;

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
