import { cacheLife, cacheTag } from 'next/cache';
import { discoveryService } from '@/services/search/discoveryService';

export async function getCachedCatalogueStats() {
  'use cache';
  cacheLife('minutes');
  cacheTag('catalogue', 'catalogue-stats');
  return discoveryService.getCatalogueStats();
}

export async function getCachedFeaturedItems(limit = 5) {
  'use cache';
  cacheLife('minutes');
  cacheTag('catalogue', 'catalogue-items');
  const { items } = await discoveryService.searchItemsPaginated({
    limit,
    offset: 0,
    sort: 'newest',
  });
  return items;
}

export async function getCachedFilterMetadata() {
  'use cache';
  cacheLife('hours');
  cacheTag('catalogue', 'catalogue-filters');
  return discoveryService.getFilterMetadata();
}

export async function getCachedItemDetail(slug: string) {
  'use cache';
  cacheTag('catalogue', 'catalogue-items', `item-${slug}`);
  const bundle = await discoveryService.getItemDetailBySlug(slug);
  if (!bundle) {
    cacheLife('minutes');
    return null;
  }
  cacheLife('hours');
  return bundle;
}
