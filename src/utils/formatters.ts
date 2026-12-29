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
