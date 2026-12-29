import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import { requireIngestionKey } from '@/lib/ingestion/auth';
import { parseCsvLine, parseCsvRecords } from '@/lib/ingestion/channels/csv';
import { getEbayBaseUrl, mapEbayItemSummaryToRecord } from '@/lib/ingestion/channels/ebayAu';
import { buildIgdbCoverUrl, mapIgdbGameToRecord } from '@/lib/ingestion/channels/igdb';
import { buildTmdbImageUrl, mapTmdbMovieToRecord } from '@/lib/ingestion/channels/tmdb';
import {
  buildPromotedListingDraft,
  matchItemIdByTitleOrBarcode,
} from '@/lib/ingestion/listingPromoter';
import {
  buildPromotedItemDraft,
  resolveCanonicalFranchise,
  slugify,
} from '@/lib/ingestion/promoter';
import { getChannel, getChannelIds, listChannels } from '@/lib/ingestion/registry';
import {
  computeMarketEstimateFromSales,
  hasListingSnapshotChanged,
  partitionOutliers,
  type SaleSample,
} from '@/lib/ingestion/valuation';

const REF_DATE = new Date('2026-12-29T00:00:00Z');

describe('valuation engine (completed sales only)', () => {
  it('flags extreme outliers using Tukey 1.5 * IQR fence when >= 4 sales exist', () => {
    const sales: SaleSample[] = [
      { id: 's1', soldPrice: 70, currency: 'AUD', condition: 'Sealed', completeness: 'CIB', soldDate: '2026-09-01' },
      { id: 's2', soldPrice: 75, currency: 'AUD', condition: 'Sealed', completeness: 'CIB', soldDate: '2026-10-01' },
      { id: 's3', soldPrice: 80, currency: 'AUD', condition: 'Sealed', completeness: 'CIB', soldDate: '2026-11-01' },
      { id: 's4', soldPrice: 82, currency: 'AUD', condition: 'Sealed', completeness: 'CIB', soldDate: '2026-12-01' },
      { id: 's5', soldPrice: 500, currency: 'AUD', condition: 'Sealed', completeness: 'CIB', soldDate: '2026-12-10' },
    ];

    const { inliers, outliers } = partitionOutliers(sales);
    expect(outliers.map((o) => o.id)).toEqual(['s5']);
    expect(inliers.length).toBe(4);

    const estimate = computeMarketEstimateFromSales(sales, {
      currency: 'AUD',
      windowDays: 365,
      referenceDate: REF_DATE,
    });
    expect(estimate).not.toBeNull();
    expect(estimate?.estimatedMedian).toBe(77.5);
    expect(estimate?.comparableSalesCount).toBe(4);
    expect(estimate?.outlierIds).toEqual(['s5']);
    expect(estimate?.calculationMethod).toBe('iqr_trimmed_median_365d');
  });

  it('filters out sales older than the window and other currencies', () => {
    const sales: SaleSample[] = [
      { id: 'old', soldPrice: 200, currency: 'AUD', condition: 'Used', completeness: 'Board Only', soldDate: '2024-01-01' },
      { id: 'usd', soldPrice: 120, currency: 'USD', condition: 'Used', completeness: 'Board Only', soldDate: '2026-11-01' },
      { id: 'ok1', soldPrice: 600, currency: 'AUD', condition: 'Used', completeness: 'Board Only', soldDate: '2026-10-01' },
      { id: 'ok2', soldPrice: 640, currency: 'AUD', condition: 'Used', completeness: 'Board Only', soldDate: '2026-11-15' },
    ];

    const estimate = computeMarketEstimateFromSales(sales, {
      currency: 'AUD',
      windowDays: 365,
      referenceDate: REF_DATE,
    });
    expect(estimate?.comparableSalesCount).toBe(2);
    expect(estimate?.estimatedMedian).toBe(620);
    expect(estimate?.estimatedLow).toBe(600);
    expect(estimate?.estimatedHigh).toBe(640);
  });

  it('detects changes accurately for append-only price observations', () => {
    const base = { askingPrice: 89.95, shippingPrice: 12, inStock: true };
    expect(hasListingSnapshotChanged(null, base)).toBe(true);
    expect(hasListingSnapshotChanged(base, { ...base })).toBe(false);
    expect(hasListingSnapshotChanged(base, { ...base, askingPrice: 79.95 })).toBe(true);
    expect(hasListingSnapshotChanged(base, { ...base, shippingPrice: null })).toBe(true);
    expect(hasListingSnapshotChanged(base, { ...base, inStock: false })).toBe(true);
  });

  it('returns null when no eligible sales exist', () => {
    expect(
      computeMarketEstimateFromSales([], { currency: 'AUD', referenceDate: REF_DATE })
    ).toBeNull();
  });
});

describe('channel registry & isolation', () => {
  const envBackup = {
    TWITCH_CLIENT_ID: process.env.TWITCH_CLIENT_ID,
    TWITCH_CLIENT_SECRET: process.env.TWITCH_CLIENT_SECRET,
    TMDB_API_KEY: process.env.TMDB_API_KEY,
    EBAY_CLIENT_ID: process.env.EBAY_CLIENT_ID,
    EBAY_CLIENT_SECRET: process.env.EBAY_CLIENT_SECRET,
  };

  afterEach(() => {
    for (const [key, val] of Object.entries(envBackup)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  it('registers all 7 isolated source channels with clear licensing and data kind', () => {
    expect(getChannelIds()).toEqual([
      'wikidata',
      'wikipedia',
      'igdb',
      'thegamesdb',
      'tmdb',
      'ebay-au',
      'csv',
    ]);
    expect(listChannels().length).toBe(7);
    expect(getChannel('unknown')).toBeNull();

    expect(getChannel('wikidata')?.commercialSafe).toBe(true);
    expect(getChannel('wikidata')?.checkConfig().ready).toBe(true);
    expect(getChannel('wikipedia')?.commercialSafe).toBe(true);
    expect(getChannel('wikipedia')?.checkConfig().ready).toBe(true);
    expect(getChannel('igdb')?.commercialSafe).toBe(false);
    expect(getChannel('thegamesdb')?.commercialSafe).toBe(false);
    expect(getChannel('tmdb')?.commercialSafe).toBe(false);
    expect(getChannel('ebay-au')?.dataKind).toBe('listings');
  });

  it('reports missing env vars cleanly for unconfigured keyed channels', () => {
    delete process.env.TWITCH_CLIENT_ID;
    delete process.env.TWITCH_CLIENT_SECRET;
    delete process.env.THEGAMESDB_API_KEY;
    delete process.env.TMDB_API_KEY;
    delete process.env.EBAY_CLIENT_ID;
    delete process.env.EBAY_CLIENT_SECRET;

    expect(getChannel('igdb')?.checkConfig().missingEnvVars).toEqual([
      'TWITCH_CLIENT_ID',
      'TWITCH_CLIENT_SECRET',
    ]);
    expect(getChannel('thegamesdb')?.checkConfig().missingEnvVars).toEqual(['THEGAMESDB_API_KEY']);
    expect(getChannel('tmdb')?.checkConfig().missingEnvVars).toEqual(['TMDB_API_KEY']);
    expect(getChannel('ebay-au')?.checkConfig().missingEnvVars).toEqual([
      'EBAY_CLIENT_ID',
      'EBAY_CLIENT_SECRET',
    ]);
  });

  it('parses RFC-4180 quoted CSV fields into staged ingestion records', () => {
    expect(parseCsvLine('a,"b, c","d ""e"""')).toEqual(['a', 'b, c', 'd "e"']);
    const csv = [
      'externalId,name,soldPrice,currency',
      'sale-au-1,"AvP, CPS-2 B-Board",620.00,AUD',
    ].join('\n');
    const records = parseCsvRecords(csv, 'CSV:test.csv');
    expect(records.length).toBe(1);
    expect(records[0].externalId).toBe('sale-au-1');
    expect(records[0].sourceType).toBe('manual');
    expect(records[0].isMockData).toBe(false);
    expect(records[0].rawPayload.name).toBe('AvP, CPS-2 B-Board');
  });
});

describe('requireIngestionKey', () => {
  const originalKey = process.env.INGESTION_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.INGESTION_API_KEY;
    } else {
      process.env.INGESTION_API_KEY = originalKey;
    }
  });

  it('returns 503 when INGESTION_API_KEY is unset', () => {
    delete process.env.INGESTION_API_KEY;
    const req = new NextRequest(new URL('http://localhost:3000/api/v1/internal/ingest'));
    const res = requireIngestionKey(req);
    expect(res?.status).toBe(503);
  });

  it('returns 401 for missing or mismatched keys and null for valid key', () => {
    process.env.INGESTION_API_KEY = 'test-secret-key-123';

    const missing = requireIngestionKey(
      new NextRequest(new URL('http://localhost:3000/api/v1/internal/ingest'))
    );
    expect(missing?.status).toBe(401);

    const wrong = requireIngestionKey(
      new NextRequest(new URL('http://localhost:3000/api/v1/internal/ingest'), {
        headers: { 'x-ingestion-key': 'wrong-key-value-9' },
      })
    );
    expect(wrong?.status).toBe(401);

    const valid = requireIngestionKey(
      new NextRequest(new URL('http://localhost:3000/api/v1/internal/ingest'), {
        headers: { 'x-ingestion-key': 'test-secret-key-123' },
      })
    );
    expect(valid).toBeNull();
  });
});

describe('promotion mapper (source_records -> canonical item draft)', () => {
  it('slugifies names and prefers real external image URLs with SVG fallback', () => {
    expect(slugify('Street Fighter II: Champion Edition!')).toBe('street-fighter-ii-champion-edition');

    const draft = buildPromotedItemDraft({
      sourceName: 'Wikidata',
      externalId: 'Q1133204',
      rawPayload: {
        name: 'Street Fighter II',
        description: '1991 arcade fighting game',
        suggestedCategory: 'video-games',
        franchiseSlug: 'street-fighter',
        releaseYear: 1991,
        manufacturerName: 'Capcom',
        imageUrl: 'https://commons.wikimedia.org/wiki/Special:FilePath/SF2.jpg?width=800',
        upc: '013388130115',
        acn: 'CAP-SF2-AU',
      },
    });

    expect(draft).not.toBeNull();
    expect(draft?.slug).toBe('street-fighter-ii-1991-q1133204');
    expect(draft?.manufacturerSlug).toBe('capcom');
    expect(draft?.skuOrBarcode).toBe('013388130115');
    expect(draft?.identifiers).toEqual([
      { type: 'UPC', value: '013388130115' },
      { type: 'ACN', value: 'CAP-SF2-AU' },
    ]);
    expect(draft?.images.length).toBe(2);
    expect(draft?.images[0].isPrimary).toBe(true);
    expect(draft?.images[0].url).toContain('commons.wikimedia.org');
    expect(draft?.images[1].url).toContain('/images/games/');
  });

  it('uses category placeholder SVG when no external image exists and skips nameless rows', () => {
    const noName = buildPromotedItemDraft({
      sourceName: 'Wikidata',
      externalId: 'Q999',
      rawPayload: { releaseYear: 1999 },
    });
    expect(noName).toBeNull();

    const fallbackOnly = buildPromotedItemDraft({
      sourceName: 'Wikidata',
      externalId: 'Q2904717',
      rawPayload: {
        name: 'Alien vs. Predator',
        suggestedCategory: 'video-games',
        releaseYear: 1993,
      },
    });
    expect(fallbackOnly?.images.length).toBe(1);
    expect(fallbackOnly?.images[0].url).toContain('/images/games/');
    expect(fallbackOnly?.manufacturerName).toBe('Unknown Manufacturer');
  });

  it('normalizes known and brand-new franchise universes for auto-hub creation', () => {
    expect(resolveCanonicalFranchise('Dragon Ball Z')).toEqual({
      slug: 'dragon-ball',
      name: 'Dragon Ball',
    });
    expect(resolveCanonicalFranchise('Neon Genesis Evangelion: End of Evangelion')).toEqual({
      slug: 'neon-genesis-evangelion',
      name: 'Neon Genesis Evangelion',
    });
    expect(resolveCanonicalFranchise('The Matrix')).toEqual({
      slug: 'the-matrix',
      name: 'The Matrix',
    });
    expect(resolveCanonicalFranchise('Cyberpunk 2077')).toEqual({
      slug: 'cyberpunk-2077',
      name: 'Cyberpunk 2077',
    });
    expect(resolveCanonicalFranchise(null)).toEqual({ slug: null, name: null });
  });
});

describe('eBay AU listing promoter & matcher', () => {
  it('accepts only active listing payloads and keeps null shipping honest', () => {
    expect(
      buildPromotedListingDraft({
        externalId: 'game:1',
        externalUrl: 'https://example.com',
        rawPayload: { recordKind: 'reference', name: 'DOOM', askingPrice: 50 },
      })
    ).toBeNull();

    const draft = buildPromotedListingDraft({
      externalId: 'v1|123|0',
      externalUrl: 'https://www.ebay.com.au/itm/123?campid=1',
      rawPayload: {
        recordKind: 'listing',
        title: 'NECA AvP Linn Kurosawa 7" Sealed',
        askingPrice: 89.95,
        shippingPrice: null,
        currency: 'AUD',
        condition: 'New',
        itemLocationCountry: 'AU',
        gtin: '0634482515655',
      },
    });
    expect(draft?.shippingPrice).toBeNull();
    expect(draft?.currency).toBe('AUD');
    expect(draft?.gtin).toBe('0634482515655');
  });

  it('prefers exact barcode/SKU match over title tokens and rejects weak matches', () => {
    const candidates = [
      {
        id: 'item-avp-arcade',
        name: 'Alien vs. Predator (1994 Arcade)',
        slug: 'avp-arcade',
        skuOrBarcodes: ['CPS2-AVP-OC'],
      },
      {
        id: 'item-neca-linn',
        name: 'NECA AvP Major Linn Kurosawa Figure',
        slug: 'neca-linn',
        skuOrBarcodes: ['0634482515655'],
      },
    ];

    const byBarcode = matchItemIdByTitleOrBarcode(
      { title: 'Collectible Action Figure Mint Box', gtin: '0634482515655' },
      candidates
    );
    expect(byBarcode).toEqual({ itemId: 'item-neca-linn', method: 'barcode', score: 1 });

    const byTitle = matchItemIdByTitleOrBarcode(
      { title: 'Capcom Alien vs Predator 1994 Arcade CPS-2 B-Board', gtin: null },
      candidates
    );
    expect(byTitle?.itemId).toBe('item-avp-arcade');
    expect(byTitle?.method).toBe('title');

    expect(
      matchItemIdByTitleOrBarcode({ title: 'Random Vintage Chair', gtin: null }, candidates)
    ).toBeNull();
  });
});

describe('eBay AU Browse API mapper', () => {
  it('switches cleanly between sandbox and production base URLs', () => {
    expect(getEbayBaseUrl('sandbox')).toBe('https://api.sandbox.ebay.com');
    expect(getEbayBaseUrl('production')).toBe('https://api.ebay.com');
    expect(getEbayBaseUrl(undefined)).toBe('https://api.ebay.com');
  });

  it('maps active AU listings with images, affiliate URL precedence, and strict listing kind', () => {
    const mapped = mapEbayItemSummaryToRecord(
      {
        itemId: 'v1|1234567890|0',
        title: 'NECA AvP Arcade Major Linn Kurosawa 7" Figure Sealed',
        price: { value: '89.95', currency: 'AUD' },
        condition: 'New',
        image: { imageUrl: 'https://i.ebayimg.com/images/g/example/s-l1600.jpg' },
        shippingOptions: [{ shippingCostType: 'FIXED', shippingCost: { value: '12.50', currency: 'AUD' } }],
        itemWebUrl: 'https://www.ebay.com.au/itm/1234567890',
        itemAffiliateWebUrl: 'https://www.ebay.com.au/itm/1234567890?campid=999999',
        seller: { username: 'au-retro-toys' },
        itemLocation: { country: 'AU' },
      },
      'NECA Linn Kurosawa'
    );

    expect(mapped).not.toBeNull();
    expect(mapped?.sourceName).toBe('eBay Australia (Browse API)');
    expect(mapped?.sourceType).toBe('affiliate_feed');
    expect(mapped?.externalUrl).toContain('campid=999999');
    expect(mapped?.rawPayload.recordKind).toBe('listing');
    expect(mapped?.rawPayload.askingPrice).toBe(89.95);
    expect(mapped?.rawPayload.shippingPrice).toBe(12.5);
    expect(mapped?.rawPayload.isAffiliateUrl).toBe(true);
    expect(mapped?.rawPayload.imageUrl).toContain('ebayimg.com');
  });

  it('treats calculated shipping as null (never $0) and rejects invalid items', () => {
    const calculated = mapEbayItemSummaryToRecord(
      {
        itemId: 'v1|999|0',
        title: 'CPS-2 Alien vs Predator B-Board',
        price: { value: '680.00', currency: 'AUD' },
        shippingOptions: [{ shippingCostType: 'CALCULATED' }],
      },
      'CPS-2'
    );
    expect(calculated?.rawPayload.shippingPrice).toBeNull();

    expect(mapEbayItemSummaryToRecord({ title: 'No ID' }, 'x')).toBeNull();
    expect(mapEbayItemSummaryToRecord({ itemId: '1', title: 'No Price' }, 'x')).toBeNull();
  });
});

describe('TMDB and IGDB mappers', () => {
  it('maps TMDB movie results with w780 poster, w1280 backdrop, and attribution', () => {
    expect(buildTmdbImageUrl('/abc123.jpg', 'w780')).toBe('https://image.tmdb.org/t/p/w780/abc123.jpg');
    expect(buildTmdbImageUrl('invalid')).toBeNull();

    const mapped = mapTmdbMovieToRecord(
      {
        id: 395,
        title: 'AVP: Alien vs. Predator',
        overview: 'Expedition beneath Antarctica discovers an ancient pyramid.',
        release_date: '2004-08-12',
        poster_path: '/avp-poster.jpg',
        backdrop_path: '/avp-backdrop.jpg',
      },
      'Alien vs. Predator'
    );

    expect(mapped).not.toBeNull();
    expect(mapped?.externalId).toBe('movie:395');
    expect(mapped?.rawPayload.suggestedCategory).toBe('movies-tv');
    expect(mapped?.rawPayload.releaseYear).toBe(2004);
    expect(mapped?.rawPayload.imageUrl).toBe('https://image.tmdb.org/t/p/w780/avp-poster.jpg');
    expect(mapped?.rawPayload.imageKind).toBe('poster');
    expect(String(mapped?.rawPayload.attribution)).toContain('TMDB');
    expect(mapTmdbMovieToRecord({ id: 1 }, 'x')).toBeNull();
  });

  it('maps IGDB game results with retina cover art, developer preference, and arcade detection', () => {
    expect(buildIgdbCoverUrl('co1234')).toBe(
      'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/co1234.jpg'
    );
    expect(buildIgdbCoverUrl('')).toBeNull();

    const mapped = mapIgdbGameToRecord(
      {
        id: 6998,
        name: 'Alien vs. Predator',
        summary: '3-player arcade beat-em-up.',
        first_release_date: 769392000, // 1994-05-20 UTC
        cover: { image_id: 'coavp1' },
        platforms: [{ name: 'Arcade' }],
        genres: [{ name: "Beat 'em up" }],
        involved_companies: [
          { developer: false, publisher: true, company: { name: 'Capcom USA' } },
          { developer: true, publisher: false, company: { name: 'Capcom' } },
        ],
        franchises: [{ name: 'Alien vs. Predator' }],
      },
      'Alien vs. Predator'
    );

    expect(mapped).not.toBeNull();
    expect(mapped?.externalId).toBe('game:6998');
    expect(mapped?.rawPayload.releaseYear).toBe(1994);
    expect(mapped?.rawPayload.subcategory).toBe('Arcade');
    expect(mapped?.rawPayload.manufacturerName).toBe('Capcom');
    expect(mapped?.rawPayload.publisher).toBe('Capcom USA');
    expect(mapped?.rawPayload.imageUrl).toBe(
      'https://images.igdb.com/igdb/image/upload/t_cover_big_2x/coavp1.jpg'
    );
    expect(mapped?.rawPayload.imageKind).toBe('cover');
    expect(mapIgdbGameToRecord({ id: 1 }, 'x')).toBeNull();
  });
});
