import type { CategorySlug, CurrencyCode } from '@/types/collectibles';

export const CATEGORY_LABELS: Record<CategorySlug, string> = {
  'video-games': 'Video Games',
  'toys-figures': 'Toys & Figures',
  'movies-tv': 'Movies & TV',
  'gaming-hardware': 'Gaming Hardware',
  'other-collectibles': 'Other Collectibles',
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'AUD'): string {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency,
  }).format(amount);
}

const ATTRIBUTE_LABEL_OVERRIDES: Record<string, string> = {
  igdbId: 'IGDB ID',
  tmdbId: 'TMDB ID',
  wikidataQid: 'Wikidata QID',
  upc: 'UPC',
  ean: 'EAN',
  gtin: 'GTIN',
  sku: 'SKU',
  pcb: 'PCB',
  imdbId: 'IMDb ID',
  runtimeMinutes: 'Runtime (mins)',
};

export function formatAttributeLabel(key: string): string {
  if (ATTRIBUTE_LABEL_OVERRIDES[key]) return ATTRIBUTE_LABEL_OVERRIDES[key];
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatAttributeValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  if (Array.isArray(value)) {
    return value.map((entry) => formatAttributeValue(entry)).filter((v) => v !== '—').join(', ') || '—';
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${formatAttributeLabel(k)}: ${formatAttributeValue(v)}`);
    return entries.length > 0 ? entries.join(' · ') : '—';
  }
  return String(value);
}
