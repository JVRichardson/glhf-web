import { describe, expect, it } from 'vitest';
import { discoveryService } from '@/services/search/discoveryService';
import { collectiblesRepository } from '@/data/repositories/collectiblesRepository';
import { formatAttributeLabel, formatAttributeValue } from '@/utils/formatters';

describe('data fetching and UI formatting refinements', () => {
  it('computes catalogue stats and lean item identifiers', async () => {
    const [stats, identifiers] = await Promise.all([
      discoveryService.getCatalogueStats(),
      discoveryService.getItemIdentifiers(),
    ]);

    expect(stats.totalItems).toBe(identifiers.length);
    expect(stats.verifiedItems + stats.mockItems).toBe(stats.totalItems);
    expect(stats.totalFranchises).toBeGreaterThan(0);
    expect(stats.totalEstimatedCatalogueMedianAUD).toBeGreaterThan(0);
    expect(identifiers[0]).toHaveProperty('id');
    expect(identifiers[0]).toHaveProperty('slug');
  });

  it('supports sorting by release year and source filtering in searchItemsPaginated', async () => {
    const [descRes, ascRes, mockOnly, verifiedOnly] = await Promise.all([
      discoveryService.searchItemsPaginated({ sort: 'year_desc', limit: 5 }),
      discoveryService.searchItemsPaginated({ sort: 'year_asc', limit: 5 }),
      discoveryService.searchItemsPaginated({ sourceFilter: 'mock' }),
      discoveryService.searchItemsPaginated({ sourceFilter: 'verified' }),
    ]);

    expect(descRes.items.length).toBeGreaterThan(1);
    expect(descRes.items[0].releaseYear).toBeGreaterThanOrEqual(
      descRes.items[descRes.items.length - 1].releaseYear
    );
    expect(ascRes.items[0].releaseYear).toBeLessThanOrEqual(
      ascRes.items[ascRes.items.length - 1].releaseYear
    );
    expect(mockOnly.items.every((item) => item.isMockData)).toBe(true);
    expect(verifiedOnly.items.every((item) => !item.isMockData)).toBe(true);
  });

  it('supports targeted franchise lookup by name without fetching all rows', async () => {
    const matches = await collectiblesRepository.searchFranchisesByName('alien', 3);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((f) => f.name.toLowerCase().includes('alien'))).toBe(true);

    const empty = await collectiblesRepository.searchFranchisesByName('   ', 3);
    expect(empty).toEqual([]);
  });

  it('formats category attribute labels and values cleanly', () => {
    expect(formatAttributeLabel('hardwarePlatform')).toBe('Hardware Platform');
    expect(formatAttributeLabel('tmdbId')).toBe('TMDB ID');
    expect(formatAttributeLabel('runtimeMinutes')).toBe('Runtime (mins)');
    expect(formatAttributeValue(true)).toBe('Yes');
    expect(formatAttributeValue(false)).toBe('No');
    expect(formatAttributeValue(['AU', 'US'])).toBe('AU, US');
    expect(formatAttributeValue({ region: 'PAL', players: 2 })).toBe('Region: PAL · Players: 2');
    expect(formatAttributeValue(null)).toBe('—');
  });
});
