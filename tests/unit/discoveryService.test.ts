import { describe, it, expect } from 'vitest';
import { discoveryService } from '@/services/search/discoveryService';

describe('discoveryService cross-category search', () => {
  it('returns arcade games, action figures, and movies for "Alien vs. Predator"', async () => {
    const results = await discoveryService.searchItems({ query: 'Alien vs. Predator' });
    const categories = new Set(results.map((item) => item.category));

    expect(results.length).toBeGreaterThanOrEqual(4);
    expect(categories.has('video-games')).toBe(true);
    expect(categories.has('toys-figures')).toBe(true);
    expect(categories.has('movies-tv')).toBe(true);
  });

  it('separates asking listings, completed sales, and market estimates on item detail', async () => {
    const bundle = await discoveryService.getItemDetailBySlug(
      'neca-avp-arcade-major-linn-kurosawa-7-inch'
    );

    expect(bundle).not.toBeNull();
    expect(bundle?.listings.length).toBeGreaterThan(0);
    expect(bundle?.completedSales.length).toBeGreaterThan(0);
    expect(bundle?.marketEstimate?.currency).toBe('AUD');
  });
});
