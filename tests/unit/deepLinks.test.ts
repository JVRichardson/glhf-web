import { describe, expect, it } from 'vitest';
import {
  buildCandidateQueries,
  buildMarketplaceDeepLinks,
} from '@/lib/marketplace/deepLinks';

describe('marketplace deep links', () => {
  it('builds cleaned, properly encoded search URLs for AU classifieds, eBay Sold, CeX, and Mandarake', () => {
    const links = buildMarketplaceDeepLinks({
      name: 'Super Street Fighter II Turbo (1994 CPS-2 B-Board)',
      category: 'video-games',
      releaseYear: 1994,
    });

    const byId = new Map(links.map((l) => [l.id, l]));
    expect(byId.get('ebay-au-sold')?.url).toContain('LH_Sold=1');
    expect(byId.get('ebay-au-sold')?.url).toContain('LH_Complete=1');
    expect(byId.get('ebay-au-sold')?.url).toContain('Super%20Street%20Fighter%20II%20Turbo');
    expect(byId.get('gumtree-au')?.url).toBe(
      'https://www.gumtree.com.au/s-super-street-fighter-ii-turbo/k0'
    );
    expect(byId.get('fb-marketplace')?.url).toContain(
      'https://www.facebook.com/marketplace/search/?query=Super%20Street%20Fighter%20II%20Turbo'
    );
    expect(byId.get('cex-au')?.url).toContain('au.webuy.com/search?stext=');
    expect(byId.get('mandarake-jp')?.url).toContain('order.mandarake.co.jp');
    expect(byId.has('popcultcha-au')).toBe(false);
  });

  it('includes Popcultcha AU and Mandarake for toys & figures, omitting CeX AU', () => {
    const links = buildMarketplaceDeepLinks({
      name: 'NECA AvP Arcade Major Linn Kurosawa',
      category: 'toys-figures',
    });
    const ids = new Set(links.map((l) => l.id));
    expect(ids.has('popcultcha-au')).toBe(true);
    expect(ids.has('mandarake-jp')).toBe(true);
    expect(ids.has('cex-au')).toBe(false);
  });

  it('deduplicates primary title, Gemini/API alternative names, and barcode candidates', () => {
    const queries = buildCandidateQueries({
      name: 'Alien vs. Predator (1994 Arcade)',
      alternativeNames: ['alien vs. predator', 'AvP Arcade', 'Aliens vs Predator CPS-2'],
      skuOrBarcode: '012345678905',
    });

    expect(queries).toEqual([
      'Alien vs. Predator',
      'AvP Arcade',
      'Aliens vs Predator CPS-2',
      '012345678905',
    ]);
  });
});
