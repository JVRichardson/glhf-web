import { describe, it, expect } from 'vitest';
import { marketplaceService } from '@/services/marketplace/marketplaceService';

describe('marketplaceService filtering', () => {
  it('filters active listings by condition and completeness', async () => {
    const sealedListings = await marketplaceService.searchListings({ condition: 'Sealed' });
    expect(sealedListings.length).toBe(1);
    expect(sealedListings[0].listing.condition).toBe('Sealed');

    const cibListings = await marketplaceService.searchListings({ condition: 'Complete in Box' });
    expect(cibListings.length).toBe(1);
    expect(cibListings[0].listing.completeness).toBe('Complete in Box');
  });

  it('filters active listings by Australian retailer', async () => {
    const gamesmenListings = await marketplaceService.searchListings({ retailerId: 'ret-gamesmen' });
    expect(gamesmenListings.length).toBe(2);
    expect(gamesmenListings.every((entry) => entry.retailer?.id === 'ret-gamesmen')).toBe(true);
  });
});
