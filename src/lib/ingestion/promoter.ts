import type { CategoryAttributes, CategorySlug, ItemIdentifier } from '@/types/collectibles';

export const CATEGORY_PLACEHOLDER_IMAGES: Readonly<Record<CategorySlug, string>> = {
  'video-games': '/images/games/avp-arcade-placeholder.svg',
  'toys-figures': '/images/toys/neca-linn-placeholder.svg',
  'movies-tv': '/images/movies/avp-bluray-placeholder.svg',
  'gaming-hardware': '/images/hardware/cps2-aboard-placeholder.svg',
  'other-collectibles': '/images/games/avp-arcade-placeholder.svg',
};

const VALID_CATEGORIES = new Set<CategorySlug>([
  'video-games',
  'toys-figures',
  'movies-tv',
  'gaming-hardware',
  'other-collectibles',
]);

export interface PromotedItemDraft {
  itemId: string;
  slug: string;
  name: string;
  description: string;
  category: CategorySlug;
  subcategory: string;
  manufacturerName: string;
  manufacturerSlug: string;
  franchiseSlug: string | null;
  releaseYear: number;
  region: string;
  images: Array<{ url: string; altText: string; isPrimary: boolean; sortOrder: number }>;
  skuOrBarcode: string | null;
  identifiers: ItemIdentifier[];
  categoryAttributes: CategoryAttributes;
}

const IDENTIFIER_FIELD_MAP: ReadonlyArray<[string, ItemIdentifier['type']]> = [
  ['ean', 'EAN'],
  ['upc', 'UPC'],
  ['gtin', 'GTIN'],
  ['jan', 'JAN'],
  ['isbn', 'ISBN'],
  ['asin', 'ASIN'],
  ['sku', 'SKU'],
  ['acn', 'ACN'],
  ['catalogNo', 'CATALOG_NO'],
  ['catalog_no', 'CATALOG_NO'],
];

function extractIdentifiers(payload: Record<string, unknown>): {
  skuOrBarcode: string | null;
  identifiers: ItemIdentifier[];
} {
  const identifiers: ItemIdentifier[] = [];
  for (const [key, type] of IDENTIFIER_FIELD_MAP) {
    const val = payload[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      identifiers.push({ type, value: val.trim() });
    }
  }
  const direct =
    typeof payload.skuOrBarcode === 'string' && payload.skuOrBarcode.trim().length > 0
      ? payload.skuOrBarcode.trim()
      : typeof payload.barcode === 'string' && payload.barcode.trim().length > 0
        ? payload.barcode.trim()
        : identifiers[0]?.value ?? null;

  return { skuOrBarcode: direct, identifiers };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function asCategory(raw: unknown): CategorySlug {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as CategorySlug)) {
    return raw as CategorySlug;
  }
  return 'other-collectibles';
}

function defaultSubcategory(category: CategorySlug): string {
  switch (category) {
    case 'video-games':
      return 'Video game';
    case 'movies-tv':
      return 'Film';
    case 'toys-figures':
      return 'Action figures';
    case 'gaming-hardware':
      return 'Hardware';
    default:
      return 'Collectible';
  }
}

function buildCategoryAttributes(
  category: CategorySlug,
  manufacturerName: string,
  payload: Record<string, unknown>
): CategoryAttributes {
  if (category === 'video-games') {
    return {
      platform: typeof payload.platform === 'string' ? payload.platform : 'Multi-platform',
      developer: manufacturerName,
      publisher: manufacturerName,
      genre: Array.isArray(payload.genre)
        ? payload.genre.filter((g): g is string => typeof g === 'string')
        : ['Collectible Release'],
    };
  }
  if (category === 'movies-tv') {
    return {
      studio: manufacturerName,
      format: 'Blu-ray',
    };
  }
  return {};
}

/**
 * Pure mapper converting a staged `source_records.rawPayload` into a normalized canonical item draft.
 * Always includes a fallback category SVG so promoted items never render broken media.
 */
export function buildPromotedItemDraft(input: {
  sourceName: string;
  externalId: string | null;
  rawPayload: Record<string, unknown> | null;
}): PromotedItemDraft | null {
  const payload = input.rawPayload ?? {};
  const rawName = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (!rawName) return null;

  const category = asCategory(payload.suggestedCategory ?? payload.category);
  const rawYear = Number(payload.releaseYear);
  const releaseYear =
    Number.isInteger(rawYear) && rawYear >= 1900 && rawYear <= 2100 ? rawYear : 2000;

  const baseSlug = slugify(rawName);
  const externalSuffix = input.externalId ? `-${slugify(input.externalId)}` : '';
  const slug = slugify(`${baseSlug}-${releaseYear}${externalSuffix}`);
  const itemId = `item-${slugify(input.sourceName)}-${slugify(input.externalId ?? slug)}`;

  const manufacturerName =
    typeof payload.manufacturerName === 'string' && payload.manufacturerName.trim().length > 0
      ? payload.manufacturerName.trim()
      : 'Unknown Manufacturer';
  const manufacturerSlug = slugify(manufacturerName) || 'unknown-manufacturer';

  const rawFranchiseHint =
    typeof payload.franchiseSlug === 'string' && payload.franchiseSlug.trim().length > 0
      ? payload.franchiseSlug.trim()
      : typeof payload.franchiseName === 'string' && payload.franchiseName.trim().length > 0
        ? payload.franchiseName.trim()
        : typeof payload.query === 'string' && payload.query.trim().length > 0
          ? payload.query.trim()
          : null;

  let franchiseSlug: string | null = null;
  if (rawFranchiseHint) {
    const normalizedHint = rawFranchiseHint.toLowerCase();
    if (normalizedHint.includes('alien vs') || normalizedHint.includes('avp')) {
      franchiseSlug = 'alien-vs-predator';
    } else if (normalizedHint.includes('street fighter')) {
      franchiseSlug = 'street-fighter';
    } else if (normalizedHint.includes('star wars')) {
      franchiseSlug = 'star-wars';
    } else if (normalizedHint.includes('terminator')) {
      franchiseSlug = 'terminator';
    } else if (normalizedHint.includes('batman')) {
      franchiseSlug = 'batman';
    } else if (normalizedHint.includes('predator')) {
      franchiseSlug = 'predator';
    } else if (normalizedHint.includes('alien')) {
      franchiseSlug = 'alien';
    } else {
      franchiseSlug = slugify(rawFranchiseHint) || null;
    }
  }

  const fallbackUrl = CATEGORY_PLACEHOLDER_IMAGES[category];
  const rawImageUrl =
    typeof payload.imageUrl === 'string' && payload.imageUrl.trim().startsWith('http')
      ? payload.imageUrl.trim()
      : null;

  const images = rawImageUrl
    ? [
        { url: rawImageUrl, altText: rawName, isPrimary: true, sortOrder: 0 },
        { url: fallbackUrl, altText: `${rawName} placeholder`, isPrimary: false, sortOrder: 1 },
      ]
    : [{ url: fallbackUrl, altText: rawName, isPrimary: true, sortOrder: 0 }];

  const { skuOrBarcode, identifiers } = extractIdentifiers(payload);

  return {
    itemId,
    slug,
    name: rawName,
    description:
      typeof payload.description === 'string' ? payload.description.trim() : '',
    category,
    subcategory:
      typeof payload.subcategory === 'string' && payload.subcategory.trim().length > 0
        ? payload.subcategory.trim()
        : defaultSubcategory(category),
    manufacturerName,
    manufacturerSlug,
    franchiseSlug,
    releaseYear,
    region:
      typeof payload.region === 'string' && payload.region.trim().length > 0
        ? payload.region.trim()
        : 'International',
    images,
    skuOrBarcode,
    identifiers,
    categoryAttributes: buildCategoryAttributes(category, manufacturerName, payload),
  };
}
