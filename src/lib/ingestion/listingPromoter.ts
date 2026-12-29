import type { CurrencyCode } from '@/types/collectibles';

const VALID_CURRENCIES = new Set<CurrencyCode>(['AUD', 'USD', 'JPY', 'GBP']);

export interface PromotedListingDraft {
  externalListingId: string;
  title: string;
  askingPrice: number;
  shippingPrice: number | null;
  currency: CurrencyCode;
  condition: string;
  completeness: string;
  region: string;
  listingUrl: string;
  gtin: string | null;
  epid: string | null;
}

export interface ItemMatchCandidate {
  id: string;
  name: string;
  slug: string;
  skuOrBarcodes: string[];
}

function asCurrency(raw: unknown): CurrencyCode {
  if (typeof raw === 'string') {
    const upper = raw.toUpperCase() as CurrencyCode;
    if (VALID_CURRENCIES.has(upper)) return upper;
  }
  return 'AUD';
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

/**
 * Pure mapper converting a staged eBay AU / affiliate `source_records.rawPayload`
 * into a normalized `product_listings` draft. Rejects non-listing payloads so asking
 * prices never leak into `completed_sales`.
 */
export function buildPromotedListingDraft(input: {
  externalId: string | null;
  externalUrl: string | null;
  rawPayload: Record<string, unknown> | null;
}): PromotedListingDraft | null {
  const payload = input.rawPayload ?? {};
  if (payload.recordKind !== 'listing') return null;

  const externalListingId =
    input.externalId?.trim() ||
    (typeof payload.ebayItemId === 'string' ? payload.ebayItemId.trim() : '');
  const title =
    typeof payload.title === 'string' && payload.title.trim().length > 0
      ? payload.title.trim()
      : typeof payload.name === 'string'
        ? payload.name.trim()
        : '';

  const askingPrice = Number(payload.askingPrice);
  if (!externalListingId || !title || !Number.isFinite(askingPrice) || askingPrice < 0) {
    return null;
  }

  const rawShipping = payload.shippingPrice;
  const shippingPrice =
    rawShipping === null || rawShipping === undefined
      ? null
      : Number.isFinite(Number(rawShipping)) && Number(rawShipping) >= 0
        ? Number(rawShipping)
        : null;

  const listingUrl =
    (typeof payload.listingUrl === 'string' && payload.listingUrl.trim()) ||
    input.externalUrl?.trim() ||
    '';
  if (!listingUrl) return null;

  return {
    externalListingId,
    title,
    askingPrice: Math.round(askingPrice * 100) / 100,
    shippingPrice: shippingPrice === null ? null : Math.round(shippingPrice * 100) / 100,
    currency: asCurrency(payload.currency),
    condition:
      typeof payload.condition === 'string' && payload.condition.trim().length > 0
        ? payload.condition.trim()
        : 'Unknown',
    completeness:
      typeof payload.completeness === 'string' && payload.completeness.trim().length > 0
        ? payload.completeness.trim()
        : 'See Listing',
    region:
      typeof payload.itemLocationCountry === 'string' && payload.itemLocationCountry.trim()
        ? payload.itemLocationCountry.trim()
        : 'AU',
    listingUrl,
    gtin: typeof payload.gtin === 'string' && payload.gtin.trim() ? payload.gtin.trim() : null,
    epid: typeof payload.epid === 'string' && payload.epid.trim() ? payload.epid.trim() : null,
  };
}

/**
 * Matches a listing draft to an existing canonical item:
 * 1. Exact GTIN / barcode / SKU match wins immediately.
 * 2. Otherwise requires >= 60% overlap of canonical item title tokens (min 2 tokens).
 */
export function matchItemIdByTitleOrBarcode(
  draft: Pick<PromotedListingDraft, 'title' | 'gtin'>,
  candidates: ItemMatchCandidate[]
): { itemId: string; method: 'barcode' | 'title'; score: number } | null {
  if (draft.gtin) {
    const normalizedGtin = draft.gtin.toLowerCase();
    const barcodeHit = candidates.find((c) =>
      c.skuOrBarcodes.some((code) => code.toLowerCase() === normalizedGtin)
    );
    if (barcodeHit) {
      return { itemId: barcodeHit.id, method: 'barcode', score: 1 };
    }
  }

  const listingTokens = new Set(tokenize(draft.title));
  let best: { itemId: string; score: number } | null = null;

  for (const candidate of candidates) {
    const itemTokens = tokenize(candidate.name);
    if (itemTokens.length < 2) continue;

    let hits = 0;
    for (const token of itemTokens) {
      if (listingTokens.has(token)) hits += 1;
    }

    const score = hits / itemTokens.length;
    if (hits >= 2 && score >= 0.6 && (!best || score > best.score)) {
      best = { itemId: candidate.id, score };
    }
  }

  return best ? { itemId: best.itemId, method: 'title', score: Math.round(best.score * 100) / 100 } : null;
}
