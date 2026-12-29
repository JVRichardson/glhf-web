import { cleanSearchTitle } from '@/lib/ingestion/enrichment/merge';
import type { CategorySlug } from '@/types/collectibles';

export type DeepLinkKind =
  | 'sold_comps'
  | 'active_listings'
  | 'local_classifieds'
  | 'import';

export interface MarketplaceDeepLink {
  id: string;
  label: string;
  region: 'AU' | 'JP' | 'Global';
  kind: DeepLinkKind;
  url: string;
  queryUsed: string;
  note: string;
}

export interface BuildDeepLinksInput {
  name: string;
  category: CategorySlug;
  releaseYear?: number;
  queryOverride?: string;
}

function toGumtreeSlug(query: string): string {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'collectibles';
}

/**
 * Generates safe, zero-API, pre-filled search deep links for external marketplaces
 * (including closed classifieds like Gumtree AU and Facebook Marketplace that do
 * not offer public search APIs). Never scrapes or treats external asks as sold comps.
 */
export function buildMarketplaceDeepLinks(
  input: BuildDeepLinksInput
): MarketplaceDeepLink[] {
  const baseQuery = input.queryOverride?.trim() || cleanSearchTitle(input.name);
  const encoded = encodeURIComponent(baseQuery);
  const gumtreeSlug = toGumtreeSlug(baseQuery);

  const links: MarketplaceDeepLink[] = [
    {
      id: 'ebay-au-sold',
      label: 'eBay AU · Sold',
      region: 'AU',
      kind: 'sold_comps',
      url: `https://www.ebay.com.au/sch/i.html?_nkw=${encoded}&LH_Sold=1&LH_Complete=1&_sop=13`,
      queryUsed: baseQuery,
      note: 'Completed & sold listings',
    },
    {
      id: 'ebay-au-active',
      label: 'eBay AU · Active',
      region: 'AU',
      kind: 'active_listings',
      url: `https://www.ebay.com.au/sch/i.html?_nkw=${encoded}&LH_PrefLoc=1&_sop=15`,
      queryUsed: baseQuery,
      note: 'Australia-located asks',
    },
    {
      id: 'gumtree-au',
      label: 'Gumtree AU',
      region: 'AU',
      kind: 'local_classifieds',
      url: `https://www.gumtree.com.au/s-${gumtreeSlug}/k0`,
      queryUsed: baseQuery,
      note: 'Local private classifieds',
    },
    {
      id: 'fb-marketplace',
      label: 'FB Marketplace',
      region: 'AU',
      kind: 'local_classifieds',
      url: `https://www.facebook.com/marketplace/search/?query=${encoded}`,
      queryUsed: baseQuery,
      note: 'Local pickup asks',
    },
  ];

  if (
    input.category === 'video-games' ||
    input.category === 'movies-tv' ||
    input.category === 'gaming-hardware'
  ) {
    links.push({
      id: 'cex-au',
      label: 'CeX AU',
      region: 'AU',
      kind: 'active_listings',
      url: `https://au.webuy.com/search?stext=${encoded}`,
      queryUsed: baseQuery,
      note: 'Secondhand retail stock',
    });
  }

  if (
    input.category === 'toys-figures' ||
    input.category === 'movies-tv' ||
    input.category === 'other-collectibles'
  ) {
    links.push({
      id: 'popcultcha-au',
      label: 'Popcultcha AU',
      region: 'AU',
      kind: 'active_listings',
      url: `https://www.popcultcha.com.au/catalogsearch/result/?q=${encoded}`,
      queryUsed: baseQuery,
      note: 'AU figures & pop culture',
    });
  }

  if (
    input.category === 'video-games' ||
    input.category === 'toys-figures' ||
    input.category === 'gaming-hardware'
  ) {
    links.push({
      id: 'mandarake-jp',
      label: 'Mandarake (JP)',
      region: 'JP',
      kind: 'import',
      url: `https://order.mandarake.co.jp/order/listPage/list?keyword=${encoded}&lang=en`,
      queryUsed: baseQuery,
      note: 'Japanese retro & figures',
    });
  }

  return links;
}

export function buildCandidateQueries(input: {
  name: string;
  alternativeNames?: string[];
  skuOrBarcode?: string | null;
}): string[] {
  const seen = new Set<string>();
  const queries: string[] = [];

  const push = (raw?: string | null) => {
    if (!raw) return;
    const trimmed = raw.trim();
    const key = trimmed.toLowerCase();
    if (trimmed.length < 2 || seen.has(key)) return;
    seen.add(key);
    queries.push(trimmed);
  };

  push(cleanSearchTitle(input.name));
  for (const alt of (input.alternativeNames ?? []).slice(0, 3)) {
    push(alt);
  }
  push(input.skuOrBarcode);

  return queries;
}
