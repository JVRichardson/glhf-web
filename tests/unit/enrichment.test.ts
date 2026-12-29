import { describe, expect, it } from 'vitest';
import { mapIgdbGameToRecord } from '@/lib/ingestion/channels/igdb';
import { mapTheGamesDbGameToRecord } from '@/lib/ingestion/channels/theGamesDb';
import {
  mapTmdbMovieToRecord,
  mapTmdbTvToRecord,
  pickBestYouTubeTrailer,
} from '@/lib/ingestion/channels/tmdb';
import {
  extractWikipediaTitleFromUrl,
  mapWikipediaSummaryToRecord,
} from '@/lib/ingestion/channels/wikipedia';
import {
  cleanSearchTitle,
  dedupeNewImageUrls,
  mergeAttributesNonDestructive,
  mergeIdentifiers,
  shouldReplaceDescription,
} from '@/lib/ingestion/enrichment/merge';
import { buildPromotedItemDraft } from '@/lib/ingestion/promoter';
import { getChannelIds } from '@/lib/ingestion/registry';

describe('enrichment channels and non-destructive merging', () => {
  it('registers wikipedia and thegamesdb in the channel registry', () => {
    const ids = getChannelIds();
    expect(ids).toContain('wikipedia');
    expect(ids).toContain('thegamesdb');
  });

  it('extracts AU release variants, external IDs, and gallery images from TMDB movie details', () => {
    const record = mapTmdbMovieToRecord(
      { id: 395, title: 'AVP: Alien vs. Predator', release_date: '2004-08-12' },
      'Alien vs. Predator',
      {
        id: 395,
        title: 'AVP: Alien vs. Predator',
        overview: 'Expedition discovers an ancient pyramid.',
        release_date: '2004-08-12',
        runtime: 101,
        poster_path: '/poster.jpg',
        backdrop_path: '/backdrop.jpg',
        production_companies: [{ name: '20th Century Fox' }],
        external_ids: { imdb_id: 'tt0370263', wikidata_id: 'Q215993' },
        alternative_titles: {
          titles: [{ iso_3166_1: 'AU', title: 'Alien vs. Predator' }],
        },
        release_dates: {
          results: [
            {
              iso_3166_1: 'AU',
              release_dates: [
                { certification: 'M', release_date: '2004-11-04T00:00:00Z', type: 3 },
                { release_date: '2005-03-09T00:00:00Z', type: 5 },
              ],
            },
          ],
        },
        images: {
          backdrops: [{ file_path: '/backdrop2.jpg' }],
          posters: [{ file_path: '/poster2.jpg' }],
        },
      }
    );

    expect(record).not.toBeNull();
    expect(record?.rawPayload.imdbId).toBe('tt0370263');
    expect(record?.rawPayload.wikidataQid).toBe('Q215993');
    expect(record?.rawPayload.auCertification).toBe('M');
    expect((record?.rawPayload.variants as unknown[]).length).toBe(2);
    expect((record?.rawPayload.galleryImages as string[]).length).toBe(4);
  });

  it('picks the best valid official YouTube trailer and rejects invalid keys or non-YouTube sites', () => {
    const chosen = pickBestYouTubeTrailer([
      { site: 'Vimeo', key: '12345678901', type: 'Trailer', official: true },
      { site: 'YouTube', key: 'bad-key', type: 'Trailer', official: true },
      { site: 'YouTube', key: 'aaaaaaaaaaa', type: 'Teaser', official: true },
      { site: 'YouTube', key: 'bbbbbbbbbbb', type: 'Trailer', official: false },
      { site: 'YouTube', key: 'dQw4w9WgXcQ', type: 'Trailer', official: true, name: 'Official Trailer' },
    ]);

    expect(chosen).toEqual({
      key: 'dQw4w9WgXcQ',
      name: 'Official Trailer',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      official: true,
    });

    expect(
      pickBestYouTubeTrailer([
        { site: 'YouTube', key: 'javascript:1', type: 'Trailer', official: true },
      ])
    ).toBeNull();
  });

  it('maps TMDB TV shows cleanly with seasons and AU content rating', () => {
    const record = mapTmdbTvToRecord(
      { id: 890, name: 'Neon Genesis Evangelion', first_air_date: '1995-10-04' },
      'Evangelion',
      {
        id: 890,
        name: 'Neon Genesis Evangelion',
        first_air_date: '1995-10-04',
        number_of_seasons: 1,
        number_of_episodes: 26,
        poster_path: '/eva.jpg',
        content_ratings: { results: [{ iso_3166_1: 'AU', rating: 'M' }] },
        external_ids: { imdb_id: 'tt0112159', wikidata_id: 'Q662' },
      }
    );

    expect(record?.externalId).toBe('tv:890');
    expect(record?.rawPayload.auCertification).toBe('M');
    expect(record?.rawPayload.episodes).toBe(26);
  });

  it('extracts platform variants, artworks, and related ports/remakes from IGDB', () => {
    const record = mapIgdbGameToRecord(
      {
        id: 123,
        name: 'Street Fighter II',
        first_release_date: 665798400,
        cover: { image_id: 'cov1' },
        artworks: [{ image_id: 'art1' }],
        screenshots: [{ image_id: 'shot1' }],
        platforms: [{ name: 'Arcade' }, { name: 'SNES' }],
        alternative_names: [{ name: 'SF2' }],
        release_dates: [
          { y: 1991, region: 5, platform: { name: 'Arcade' } },
          { y: 1992, region: 3, platform: { name: 'SNES' } },
        ],
        ports: [{ id: 456, name: 'Street Fighter II Turbo' }],
      },
      'Street Fighter II'
    );

    expect(record).not.toBeNull();
    expect((record?.rawPayload.galleryImages as string[]).length).toBe(3);
    expect((record?.rawPayload.variants as unknown[]).length).toBe(2);
    expect((record?.rawPayload.relatedLinks as unknown[]).length).toBe(1);
    expect(record?.rawPayload.alternativeNames).toEqual(['SF2']);
  });

  it('maps Wikipedia summaries and extracts URL titles', () => {
    expect(
      extractWikipediaTitleFromUrl('https://en.wikipedia.org/wiki/Alien_vs._Predator_(video_game)')
    ).toBe('Alien vs. Predator (video game)');

    const record = mapWikipediaSummaryToRecord({
      title: 'Alien vs. Predator (1994 video game)',
      description: '1994 arcade beat em up video game',
      extract: 'Alien vs. Predator is a 1994 arcade beat em up developed and published by Capcom.',
      wikibase_item: 'Q2349464',
      content_urls: {
        desktop: { page: 'https://en.wikipedia.org/wiki/Alien_vs._Predator_(1994_video_game)' },
      },
    });

    expect(record?.sourceName).toBe('Wikipedia');
    expect(record?.externalId).toBe('Q2349464');
    expect(record?.rawPayload.suggestedCategory).toBe('video-games');
    expect(record?.rawPayload.releaseYear).toBe(1994);
  });

  it('maps TheGamesDB games with front/back box art and platform variants', () => {
    const record = mapTheGamesDbGameToRecord(
      {
        id: 42,
        game_title: 'Street Fighter II',
        release_date: '1992-06-10',
        platform: 6,
        region_id: 4,
        alternates: ['SFII'],
        overview: 'Classic fighting game.',
      },
      {
        platform: { data: { '6': { id: 6, name: 'Super Nintendo (SNES)' } } },
        boxart: {
          base_url: { large: 'https://cdn.thegamesdb.net/images/large/' },
          data: {
            '42': [
              { type: 'boxart', side: 'front', filename: 'boxart/front/42.jpg' },
              { type: 'boxart', side: 'back', filename: 'boxart/back/42.jpg' },
            ],
          },
        },
      },
      'Street Fighter II'
    );

    expect(record?.sourceName).toBe('TheGamesDB');
    expect(record?.externalId).toBe('tgdb:42');
    expect(record?.rawPayload.galleryImages).toEqual([
      'https://cdn.thegamesdb.net/images/large/boxart/front/42.jpg',
      'https://cdn.thegamesdb.net/images/large/boxart/back/42.jpg',
    ]);
    expect((record?.rawPayload.variants as Array<{ region: string; imageUrls?: string[] }>)[0].region).toBe('PAL / AU');
    expect((record?.rawPayload.variants as Array<{ imageUrls?: string[] }>)[0].imageUrls).toEqual([
      'https://cdn.thegamesdb.net/images/large/boxart/front/42.jpg',
      'https://cdn.thegamesdb.net/images/large/boxart/back/42.jpg',
    ]);
  });

  it('merges enrichment attributes, descriptions, identifiers, and images non-destructively', () => {
    expect(shouldReplaceDescription('Short note.', 'A much longer verified summary from Wikipedia about this release.')).toBe(true);
    expect(
      shouldReplaceDescription(
        'This is an already curated editorial description exceeding forty characters.',
        'Replacement text'
      )
    ).toBe(false);

    const { merged, addedKeys } = mergeAttributesNonDestructive(
      { platform: 'Arcade', alternativeNames: ['AVP'] },
      {
        sourceId: 'igdb',
        sourceName: 'IGDB',
        attributes: {
          platform: 'SNES', // must NOT overwrite existing value
          igdbId: 99,
          alternativeNames: ['AVP', 'Aliens vs Predator'],
        },
      }
    );

    expect(merged.platform).toBe('Arcade');
    expect(merged.igdbId).toBe(99);
    expect(merged.alternativeNames).toEqual(['AVP', 'Aliens vs Predator']);
    expect(merged.enrichmentSources).toEqual(['IGDB']);
    expect(addedKeys).toContain('igdbId');

    const idMerge = mergeIdentifiers(
      [{ type: 'UPC', value: '012345678905' }],
      [
        { type: 'UPC', value: '012345678905' },
        { type: 'IMDB', value: 'tt0370263' },
      ]
    );
    expect(idMerge.addedCount).toBe(1);
    expect(idMerge.merged.length).toBe(2);

    const newImages = dedupeNewImageUrls(
      ['https://example.com/1.jpg'],
      ['https://example.com/1.jpg', 'https://example.com/2.jpg', '/local/ignore.svg']
    );
    expect(newImages).toEqual(['https://example.com/2.jpg']);

    expect(cleanSearchTitle('Alien vs. Predator (1994 Arcade)')).toBe('Alien vs. Predator');
    expect(cleanSearchTitle('Super Street Fighter II Turbo (1994 CPS-2 B-Board)')).toBe(
      'Super Street Fighter II Turbo'
    );
    expect(cleanSearchTitle('AVP: Alien vs. Predator (2004) Unrated Blu-ray (Region B)')).toBe(
      'AVP: Alien vs. Predator'
    );
    expect(cleanSearchTitle('Batman (1989) 4K Ultra HD + Blu-ray Steelbook')).toBe('Batman');
  });

  it('preserves gallery images, variants, and cross-source IDs in promoted item drafts', () => {
    const draft = buildPromotedItemDraft({
      sourceName: 'TMDB',
      externalId: 'movie:395',
      rawPayload: {
        name: 'AVP: Alien vs. Predator',
        suggestedCategory: 'movies-tv',
        releaseYear: 2004,
        tmdbId: 395,
        imdbId: 'tt0370263',
        wikidataQid: 'Q215993',
        auCertification: 'M',
        imageUrl: 'https://image.tmdb.org/t/p/w780/p1.jpg',
        galleryImages: [
          'https://image.tmdb.org/t/p/w780/p1.jpg',
          'https://image.tmdb.org/t/p/w1280/b1.jpg',
        ],
        variants: [
          {
            variantName: 'AVP (AU · Theatrical)',
            region: 'AU / Region B',
            releaseYear: 2004,
            imageUrls: ['https://image.tmdb.org/t/p/w780/p1.jpg'],
          },
        ],
      },
    });

    expect(draft).not.toBeNull();
    expect(draft?.images.filter((i) => i.url.startsWith('http')).length).toBe(2);
    expect(draft?.variants.length).toBe(1);
    expect(draft?.variants[0].imageUrls).toEqual(['https://image.tmdb.org/t/p/w780/p1.jpg']);
    expect(draft?.identifiers.some((i) => i.type === 'IMDB' && i.value === 'tt0370263')).toBe(true);
    expect(draft?.skuOrBarcode).toBeNull();
  });
});
