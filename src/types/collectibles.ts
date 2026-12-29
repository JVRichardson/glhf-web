export type CategorySlug =
  | 'video-games'
  | 'toys-figures'
  | 'movies-tv'
  | 'gaming-hardware'
  | 'other-collectibles';

export type CurrencyCode = 'AUD' | 'USD' | 'JPY' | 'GBP';

export type RelationshipType =
  | 'belongs_to_franchise'
  | 'features_character'
  | 'manufactured_by'
  | 'part_of_series'
  | 'related_to'
  | 'sequel_to'
  | 'prequel_to'
  | 'based_on'
  | 'compatible_with'
  | 'same_product_different_edition';

export interface ItemRelationship {
  targetItemId: string;
  type: RelationshipType;
  label?: string;
}

export interface VideoGameAttributes {
  platform: string;
  developer: string;
  publisher: string;
  genre: string[];
  arcadeBoard?: string;
  gameVersion?: string;
  players?: string;
}

export interface ToyFigureAttributes {
  productSeries?: string;
  scale?: string;
  material?: string;
  packagingType?: string;
  editionNumber?: string;
}

export interface MovieTvAttributes {
  director?: string;
  cast?: string[];
  studio?: string;
  runtimeMinutes?: number;
  format: 'Blu-ray' | 'DVD' | '4K UHD' | 'VHS' | 'Box Set';
  edition?: string;
}

export interface HardwareAttributes {
  hardwareType: 'Arcade Board' | 'Console' | 'Arcade Cabinet' | 'Controller' | 'Accessory' | 'Emulation';
  manufacturer: string;
  regionLock?: string;
  specs?: Record<string, string>;
}

export type CategoryAttributes =
  | VideoGameAttributes
  | ToyFigureAttributes
  | MovieTvAttributes
  | HardwareAttributes
  | Record<string, unknown>;

export type ItemIdentifierType =
  | 'EAN'
  | 'UPC'
  | 'GTIN'
  | 'JAN'
  | 'ISBN'
  | 'ASIN'
  | 'SKU'
  | 'ACN'
  | 'CATALOG_NO'
  | 'IMDB'
  | 'TMDB'
  | 'IGDB'
  | 'WIKIDATA'
  | 'TGDB';

export interface ItemIdentifier {
  type: ItemIdentifierType;
  value: string;
  region?: string;
}

export interface ItemImageMedia {
  url: string;
  altText?: string;
  variantId?: string;
  isPrimary?: boolean;
}

export interface ItemVariantSummary {
  id: string;
  slug: string;
  variantName: string;
  region: string;
  edition?: string;
  packagingType?: string;
  skuOrBarcode?: string;
  identifiers?: ItemIdentifier[];
  releaseYear?: number;
  imageUrl?: string;
  isDefault: boolean;
}

export interface CollectibleItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: CategorySlug;
  subcategory: string;
  manufacturerId: string;
  franchiseIds: string[];
  characterIds: string[];
  releaseYear: number;
  region: string;
  images: string[];
  imageMedia?: ItemImageMedia[];
  variants?: ItemVariantSummary[];
  categoryAttributes: CategoryAttributes;
  relationships: ItemRelationship[];
  sourceInfo: {
    sourceName: string;
    verificationStatus: 'mock' | 'verified' | 'community';
  };
  isMockData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Franchise {
  id: string;
  slug: string;
  name: string;
  description: string;
  relatedFranchiseIds: string[];
  isMockData: boolean;
}

export interface Character {
  id: string;
  slug: string;
  name: string;
  franchiseIds: string[];
  description: string;
  isMockData: boolean;
}

export interface Manufacturer {
  id: string;
  slug: string;
  name: string;
  country: string;
  isMockData: boolean;
}

export interface Retailer {
  id: string;
  slug: string;
  name: string;
  country: 'AU' | 'US' | 'JP' | 'UK';
  websiteUrl: string;
  isMockData: boolean;
}

export interface ProductListing {
  id: string;
  itemId: string;
  retailerId: string;
  title: string;
  askingPrice: number;
  shippingPrice: number | null;
  currency: CurrencyCode;
  condition: string;
  completeness: string;
  edition?: string;
  region: string;
  inStock: boolean;
  listingUrl: string;
  lastCheckedAt: string;
  isMockData: boolean;
}

export interface CompletedSaleRecord {
  id: string;
  itemId: string;
  soldPrice: number;
  currency: CurrencyCode;
  condition: string;
  completeness: string;
  soldDate: string;
  sourceName: string;
  isMockData: boolean;
}

export interface ConditionTierEstimate {
  tierLabel: string;
  completenessNote: string;
  estimatedMedian: number;
  sampleCount: number;
}

export interface MarketValueEstimate {
  itemId: string;
  currency: CurrencyCode;
  condition: string;
  completeness: string;
  estimatedLow: number;
  estimatedMedian: number;
  estimatedHigh: number;
  comparableSalesCount: number;
  conditionTiers?: ConditionTierEstimate[];
  updatedAt: string;
  isMockData: boolean;
}
