import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

export interface EbayAmount {
  value?: string;
  currency?: string;
}

export interface EbayShippingOption {
  shippingCostType?: string;
  shippingCost?: EbayAmount;
}

export interface EbayItemSummary {
  itemId?: string;
  title?: string;
  price?: EbayAmount;
  condition?: string;
  conditionId?: string;
  image?: { imageUrl?: string };
  thumbnailImages?: Array<{ imageUrl?: string }>;
  shippingOptions?: EbayShippingOption[];
  itemWebUrl?: string;
  itemAffiliateWebUrl?: string;
  buyingOptions?: string[];
  seller?: { username?: string; feedbackPercentage?: string };
  itemLocation?: { country?: string; postalCode?: string };
  categories?: Array<{ categoryId?: string; categoryName?: string }>;
  epid?: string;
  gtin?: string;
}

interface EbaySearchResponse {
  itemSummaries?: EbayItemSummary[];
  total?: number;
}

interface EbayTokenResponse {
  access_token?: string;
}

const DEFAULT_AU_QUERIES = [
  'Alien vs Predator CPS-2',
  'NECA Alien vs Predator figure',
  'Street Fighter II arcade PCB',
  'Kenner Star Wars 1978 Darth Vader',
  'Batman 1989 Mega Drive PAL',
];

export function getEbayBaseUrl(env = process.env.EBAY_ENV): string {
  return env?.toLowerCase() === 'sandbox'
    ? 'https://api.sandbox.ebay.com'
    : 'https://api.ebay.com';
}

function parseMoney(amount?: EbayAmount): number | null {
  if (!amount?.value) return null;
  const parsed = Number(amount.value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function extractShippingPrice(options?: EbayShippingOption[]): number | null {
  if (!options || options.length === 0) return null;
  const first = options[0];
  if (first.shippingCostType === 'CALCULATED') return null;
  return parseMoney(first.shippingCost);
}

/**
 * Pure mapper from an eBay Browse API `itemSummary` to a staged `source_records` payload.
 * ALWAYS marks `recordKind: 'listing'` so Browse API asking prices are never mixed into `completed_sales`.
 */
export function mapEbayItemSummaryToRecord(
  summary: EbayItemSummary,
  query: string
): IngestRecordInput | null {
  const itemId = summary.itemId?.trim();
  const title = summary.title?.trim();
  const askingPrice = parseMoney(summary.price);

  if (!itemId || !title || askingPrice === null) return null;

  const shippingPrice = extractShippingPrice(summary.shippingOptions);
  const currency = summary.price?.currency?.toUpperCase() || 'AUD';
  const listingUrl = summary.itemAffiliateWebUrl || summary.itemWebUrl;
  const imageUrl =
    summary.image?.imageUrl || summary.thumbnailImages?.[0]?.imageUrl || null;

  return {
    sourceName: 'eBay Australia (Browse API)',
    sourceType: 'affiliate_feed',
    externalId: itemId,
    externalUrl: listingUrl,
    verificationStatus: 'verified',
    isMockData: false,
    rawPayload: {
      recordKind: 'listing',
      marketplace: 'EBAY_AU',
      query,
      ebayItemId: itemId,
      name: title,
      title,
      askingPrice,
      shippingPrice,
      currency,
      condition: summary.condition ?? 'Unknown',
      imageUrl,
      listingUrl: listingUrl ?? null,
      isAffiliateUrl: Boolean(summary.itemAffiliateWebUrl),
      buyingOptions: summary.buyingOptions ?? [],
      sellerUsername: summary.seller?.username ?? null,
      itemLocationCountry: summary.itemLocation?.country ?? null,
      categories: summary.categories?.map((c) => c.categoryName).filter(Boolean) ?? [],
      gtin: summary.gtin ?? null,
      epid: summary.epid ?? null,
      fetchedAt: new Date().toISOString(),
    },
  };
}

async function fetchEbayAccessToken(baseUrl: string): Promise<string> {
  const clientId = process.env.EBAY_CLIENT_ID ?? '';
  const clientSecret = process.env.EBAY_CLIENT_SECRET ?? '';
  const credentials = Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64');

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    scope: 'https://api.ebay.com/oauth/api_scope',
  });

  const response = await fetch(`${baseUrl}/identity/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`eBay OAuth token request failed (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as EbayTokenResponse;
  if (!data.access_token) {
    throw new Error('eBay OAuth response did not include an access_token.');
  }
  return data.access_token;
}

async function searchEbayListings(
  baseUrl: string,
  accessToken: string,
  query: string,
  limit: number
): Promise<IngestRecordInput[]> {
  const url = new URL(`${baseUrl}/buy/browse/v1/item_summary/search`);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(Math.max(1, Math.min(50, limit))));
  // Restrict to items located in Australia where possible for local AU pricing
  url.searchParams.set('filter', 'itemLocationCountry:AU');

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'X-EBAY-C-MARKETPLACE-ID': 'EBAY_AU',
    Accept: 'application/json',
  };

  const campaignId = process.env.EBAY_CAMPAIGN_ID?.trim();
  if (campaignId) {
    headers['X-EBAY-C-ENDUSERCTX'] = `affiliateCampaignId=${campaignId}`;
  }

  const response = await fetch(url.toString(), { headers });
  if (!response.ok) {
    throw new Error(`eBay Browse API search failed for "${query}" (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as EbaySearchResponse;
  const records: IngestRecordInput[] = [];

  for (const summary of data.itemSummaries ?? []) {
    const mapped = mapEbayItemSummaryToRecord(summary, query);
    if (mapped) records.push(mapped);
  }

  return records;
}

/**
 * eBay Australia Browse API channel adapter.
 * IMPORTANT: Browse API returns ACTIVE asking listings ONLY (`product_listings` + `price_observations`).
 * It never returns completed/sold items (`completed_sales`).
 */
export const ebayAuChannel: SourceChannel = {
  id: 'ebay-au',
  name: 'eBay Australia (Browse API)',
  sourceType: 'affiliate_feed',
  dataKind: 'listings',
  license: 'eBay Developers Program / eBay Partner Network',
  commercialSafe: true,
  categories: [
    'video-games',
    'toys-figures',
    'movies-tv',
    'gaming-hardware',
    'other-collectibles',
  ],

  checkConfig() {
    const missingEnvVars: string[] = [];
    if (!process.env.EBAY_CLIENT_ID) missingEnvVars.push('EBAY_CLIENT_ID');
    if (!process.env.EBAY_CLIENT_SECRET) missingEnvVars.push('EBAY_CLIENT_SECRET');

    return {
      ready: missingEnvVars.length === 0,
      missingEnvVars,
      note: 'Active EBAY_AU asking listings + images only. Set EBAY_ENV=sandbox|production (optional EBAY_CAMPAIGN_ID for EPN affiliate URLs).',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `eBay AU channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    const baseUrl = getEbayBaseUrl();
    const accessToken = await fetchEbayAccessToken(baseUrl);
    const limitPerQuery = options.limit ?? 5;
    const queries = options.query?.trim() ? [options.query.trim()] : DEFAULT_AU_QUERIES;

    const allRecords: IngestRecordInput[] = [];
    for (const q of queries) {
      const records = await searchEbayListings(baseUrl, accessToken, q, limitPerQuery);
      allRecords.push(...records);
      if (queries.length > 1) {
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    return allRecords;
  },
};
