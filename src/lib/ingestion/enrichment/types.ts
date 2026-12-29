import type {
  CategorySlug,
  ItemIdentifier,
  RelationshipType,
} from '@/types/collectibles';

export type EnrichmentSourceId = 'wikipedia' | 'tmdb' | 'igdb' | 'thegamesdb';

export interface EnrichmentTarget {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: CategorySlug;
  releaseYear: number;
  region: string;
  categoryAttributes: Record<string, unknown>;
  existingImageUrls: string[];
  existingIdentifiers: ItemIdentifier[];
  useAi?: boolean;
  aiProvider?: string;
}

export interface EnrichmentVariantDraft {
  variantName: string;
  region: string;
  edition?: string;
  packagingType?: string;
  releaseYear?: number;
  skuOrBarcode?: string;
  identifiers?: ItemIdentifier[];
  imageUrls?: string[];
}

export interface EnrichmentRelationDraft {
  targetName: string;
  type: RelationshipType;
  label: string;
}

export interface EnrichmentPatch {
  sourceId: EnrichmentSourceId;
  sourceName: string;
  description?: string;
  attributes?: Record<string, unknown>;
  identifiers?: ItemIdentifier[];
  images?: string[];
  variants?: EnrichmentVariantDraft[];
  relatedLinks?: EnrichmentRelationDraft[];
}

export interface EnrichmentAdapter {
  readonly id: EnrichmentSourceId;
  readonly name: string;
  readonly categories: readonly CategorySlug[];
  isConfigured(): boolean;
  enrich(target: EnrichmentTarget): Promise<EnrichmentPatch | null>;
}

export interface EnrichmentItemSummary {
  itemId: string;
  slug: string;
  name: string;
  sourcesApplied: string[];
  aiUsed: boolean;
  descriptionUpdated: boolean;
  attributesAdded: string[];
  imagesAdded: number;
  variantsAdded: number;
  identifiersAdded: number;
  relationshipsAdded: number;
  charactersLinked: number;
  franchisesLinked: number;
  errors: string[];
}
