import { describe, it, expect } from 'vitest';
import { franchiseService } from '@/services/franchises/franchiseService';

describe('franchiseService hub discovery', () => {
  it('groups Alien vs. Predator items across multiple categories with connected franchises', async () => {
    const hub = await franchiseService.getFranchiseHubBySlug('alien-vs-predator');

    expect(hub).not.toBeNull();
    expect(hub?.relatedFranchises.map((f) => f.slug)).toContain('alien');
    expect(hub?.relatedFranchises.map((f) => f.slug)).toContain('predator');
    expect(Object.keys(hub?.itemsByCategory ?? {})).toEqual(
      expect.arrayContaining(['video-games', 'toys-figures', 'movies-tv'])
    );
  });
});
