import { cacheLife, cacheTag } from 'next/cache';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';
import { franchiseService } from '@/services/franchises/franchiseService';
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

export async function getCachedFranchisesWithCounts() {
  'use cache';
  cacheLife('hours');
  cacheTag('catalogue', 'catalogue-franchises');
  return franchiseService.getAllFranchisesWithCounts();
}

export async function getCachedFranchiseHub(slug: string) {
  'use cache';
  cacheTag('catalogue', 'catalogue-franchises', `franchise-${slug}`);
  const bundle = await franchiseService.getFranchiseHubBySlug(slug);
  if (!bundle) {
    cacheLife('minutes');
    return null;
  }
  cacheLife('hours');
  return bundle;
}

export async function getCachedCharactersWithContext() {
  'use cache';
  cacheLife('hours');
  cacheTag('catalogue', 'catalogue-characters');
  return entityDirectoryService.getAllCharactersWithContext();
}

export async function getCachedCharacterDetail(slug: string) {
  'use cache';
  cacheTag('catalogue', 'catalogue-characters', `character-${slug}`);
  const bundle = await entityDirectoryService.getCharacterDetailBySlug(slug);
  if (!bundle) {
    cacheLife('minutes');
    return null;
  }
  cacheLife('hours');
  return bundle;
}

export async function getCachedManufacturersWithCounts() {
  'use cache';
  cacheLife('hours');
  cacheTag('catalogue', 'catalogue-manufacturers');
  return entityDirectoryService.getAllManufacturersWithCounts();
}

export async function getCachedManufacturerDetail(slug: string) {
  'use cache';
  cacheTag('catalogue', 'catalogue-manufacturers', `manufacturer-${slug}`);
  const bundle = await entityDirectoryService.getManufacturerDetailBySlug(slug);
  if (!bundle) {
    cacheLife('minutes');
    return null;
  }
  cacheLife('hours');
  return bundle;
}
