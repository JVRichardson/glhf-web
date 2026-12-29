import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

export interface TmdbMovieResult {
  id?: number;
  title?: string;
  original_title?: string;
  overview?: string;
  release_date?: string; // YYYY-MM-DD
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  vote_average?: number;
}

export interface TmdbTvResult {
  id?: number;
  name?: string;
  original_name?: string;
  overview?: string;
  first_air_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  genre_ids?: number[];
  vote_average?: number;
}

export interface TmdbReleaseDateEntry {
  certification?: string;
  iso_639_1?: string;
  note?: string;
  release_date?: string;
  type?: number; // 1=Premiere, 2=Limited, 3=Theatrical, 4=Digital, 5=Physical, 6=TV
}

export interface TmdbVideoEntry {
  key?: string;
  name?: string;
  site?: string;
  type?: string;
  official?: boolean;
  iso_639_1?: string;
}

export interface TmdbTrailerInfo {
  key: string;
  name: string;
  url: string;
  embedUrl: string;
  official: boolean;
}

export interface TmdbMovieDetail extends TmdbMovieResult {
  runtime?: number | null;
  genres?: Array<{ id?: number; name?: string }>;
  production_companies?: Array<{ name?: string; origin_country?: string }>;
  external_ids?: {
    imdb_id?: string | null;
    wikidata_id?: string | null;
  };
  alternative_titles?: {
    titles?: Array<{ iso_3166_1?: string; title?: string; type?: string }>;
  };
  release_dates?: {
    results?: Array<{ iso_3166_1?: string; release_dates?: TmdbReleaseDateEntry[] }>;
  };
  images?: {
    backdrops?: Array<{ file_path?: string | null }>;
    posters?: Array<{ file_path?: string | null }>;
  };
  videos?: {
    results?: TmdbVideoEntry[];
  };
}

export interface TmdbTvDetail extends TmdbTvResult {
  number_of_seasons?: number;
  number_of_episodes?: number;
  genres?: Array<{ id?: number; name?: string }>;
  networks?: Array<{ name?: string }>;
  external_ids?: {
    imdb_id?: string | null;
    wikidata_id?: string | null;
  };
  alternative_titles?: {
    results?: Array<{ iso_3166_1?: string; title?: string; type?: string }>;
  };
  content_ratings?: {
    results?: Array<{ iso_3166_1?: string; rating?: string }>;
  };
  images?: {
    backdrops?: Array<{ file_path?: string | null }>;
    posters?: Array<{ file_path?: string | null }>;
  };
  videos?: {
    results?: TmdbVideoEntry[];
  };
}

export interface TmdbVariantDraft {
  variantName: string;
  region: string;
  edition?: string;
  releaseYear?: number;
  releaseDate?: string;
}

interface TmdbSearchResponse<T> {
  results?: T[];
}

const DEFAULT_MOVIE_QUERIES = [
  'Alien vs. Predator',
  'Alien',
  'Predator',
  'Star Wars',
  'Batman',
  'Terminator 2: Judgment Day',
];

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
const TMDB_ATTRIBUTION =
  'This product uses the TMDB API but is not endorsed or certified by TMDB.';

const RELEASE_TYPE_LABELS: Readonly<Record<number, string>> = {
  1: 'Premiere',
  2: 'Theatrical (Limited)',
  3: 'Theatrical',
  4: 'Digital Release',
  5: 'Physical Media (Blu-ray/DVD)',
  6: 'TV Broadcast',
};

const TARGET_REGIONS = ['AU', 'US', 'JP', 'GB'] as const;

const YOUTUBE_KEY_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Selects the best official YouTube trailer (or teaser fallback) from TMDB's `videos` payload.
 * Returns null if no valid 11-char YouTube key is present.
 */
export function pickBestYouTubeTrailer(
  videos?: TmdbVideoEntry[]
): TmdbTrailerInfo | null {
  if (!videos || videos.length === 0) return null;

  const candidates = videos.filter(
    (v): v is TmdbVideoEntry & { key: string } =>
      v.site === 'YouTube' &&
      typeof v.key === 'string' &&
      YOUTUBE_KEY_RE.test(v.key.trim()) &&
      (v.type === 'Trailer' || v.type === 'Teaser')
  );

  if (candidates.length === 0) return null;

  const score = (v: TmdbVideoEntry): number => {
    let total = 0;
    if (v.type === 'Trailer') total += 10;
    else if (v.type === 'Teaser') total += 5;
    if (v.official) total += 4;
    if (v.iso_639_1 === 'en' || !v.iso_639_1) total += 2;
    return total;
  };

  const best = [...candidates].sort((a, b) => score(b) - score(a))[0];
  const key = best.key.trim();

  return {
    key,
    name: best.name?.trim() || 'Official Trailer',
    url: `https://www.youtube.com/watch?v=${key}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${key}`,
    official: Boolean(best.official),
  };
}

export function buildTmdbImageUrl(
  path: string | null | undefined,
  size: 'w500' | 'w780' | 'w1280' = 'w780'
): string | null {
  if (!path || !path.startsWith('/')) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function extractTmdbReleaseVariants(
  baseTitle: string,
  detail?: TmdbMovieDetail
): {
  variants: TmdbVariantDraft[];
  auCertification: string | null;
} {
  const results = detail?.release_dates?.results ?? [];
  const variants: TmdbVariantDraft[] = [];
  const seen = new Set<string>();
  let auCertification: string | null = null;

  for (const countryCode of TARGET_REGIONS) {
    const country = results.find((r) => r.iso_3166_1 === countryCode);
    if (!country?.release_dates?.length) continue;

    if (countryCode === 'AU' && !auCertification) {
      auCertification =
        country.release_dates.find((d) => d.certification && d.certification.trim().length > 0)
          ?.certification?.trim() ?? null;
    }

    for (const entry of country.release_dates) {
      const editionLabel =
        (entry.note && entry.note.trim()) ||
        (entry.type ? RELEASE_TYPE_LABELS[entry.type] : undefined) ||
        'Release';
      const isoDate = entry.release_date?.slice(0, 10);
      const year = isoDate ? Number(isoDate.slice(0, 4)) : undefined;
      const key = `${countryCode}:${editionLabel.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      variants.push({
        variantName: `${baseTitle} (${countryCode} · ${editionLabel})`,
        region: countryCode === 'AU' ? 'AU / Region B' : countryCode,
        edition: editionLabel,
        releaseYear: year && Number.isInteger(year) ? year : undefined,
        releaseDate: isoDate || undefined,
      });

      if (variants.length >= 6) {
        return { variants, auCertification };
      }
    }
  }

  return { variants, auCertification };
}

export function collectTmdbGalleryImages(
  primaryPoster: string | null,
  primaryBackdrop: string | null,
  detail?: {
    images?: {
      backdrops?: Array<{ file_path?: string | null }>;
      posters?: Array<{ file_path?: string | null }>;
    };
  },
  maxImages = 6
): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const add = (url: string | null) => {
    if (!url || seen.has(url) || urls.length >= maxImages) return;
    seen.add(url);
    urls.push(url);
  };

  add(primaryPoster);
  add(primaryBackdrop);
  for (const b of detail?.images?.backdrops ?? []) {
    add(buildTmdbImageUrl(b.file_path, 'w1280'));
  }
  for (const p of detail?.images?.posters ?? []) {
    add(buildTmdbImageUrl(p.file_path, 'w780'));
  }
  return urls;
}

/**
 * Pure mapper from a TMDB movie search result (+ optional enriched detail payload)
 * into a staged `source_records` payload.
 */
export function mapTmdbMovieToRecord(
  movie: TmdbMovieResult,
  query: string,
  detail?: TmdbMovieDetail
): IngestRecordInput | null {
  const id = detail?.id ?? movie.id;
  const title =
    detail?.title?.trim() ||
    movie.title?.trim() ||
    detail?.original_title?.trim() ||
    movie.original_title?.trim();
  if (!id || !title) return null;

  const releaseDate = detail?.release_date ?? movie.release_date ?? null;
  const releaseYear = releaseDate ? Number(releaseDate.slice(0, 4)) : null;
  const posterUrl = buildTmdbImageUrl(detail?.poster_path ?? movie.poster_path, 'w780');
  const backdropUrl = buildTmdbImageUrl(detail?.backdrop_path ?? movie.backdrop_path, 'w1280');
  const galleryImages = collectTmdbGalleryImages(posterUrl, backdropUrl, detail);
  const { variants, auCertification } = extractTmdbReleaseVariants(title, detail);

  const alternativeNames = Array.from(
    new Set(
      (detail?.alternative_titles?.titles ?? [])
        .filter((t) => t.title && (!t.iso_3166_1 || TARGET_REGIONS.includes(t.iso_3166_1 as (typeof TARGET_REGIONS)[number])))
        .map((t) => t.title!.trim())
    )
  ).slice(0, 6);

  const studio =
    detail?.production_companies?.find((c) => c.name?.trim())?.name?.trim() ??
    'TMDB Reference';
  const imdbId = detail?.external_ids?.imdb_id?.trim() || null;
  const wikidataQid = detail?.external_ids?.wikidata_id?.trim() || null;
  const trailer = pickBestYouTubeTrailer(detail?.videos?.results);

  return {
    sourceName: 'TMDB',
    sourceType: 'api',
    externalId: `movie:${id}`,
    externalUrl: `https://www.themoviedb.org/movie/${id}`,
    verificationStatus: 'verified',
    isMockData: false,
    rawPayload: {
      recordKind: 'reference',
      mediaType: 'movie',
      tmdbId: id,
      imdbId,
      wikidataQid,
      name: title,
      description: detail?.overview?.trim() || movie.overview?.trim() || '',
      suggestedCategory: 'movies-tv',
      subcategory: 'Blu-ray',
      releaseYear: releaseYear && Number.isInteger(releaseYear) ? releaseYear : null,
      releaseDate,
      runtimeMinutes: detail?.runtime ?? null,
      auCertification,
      trailerYouTubeKey: trailer?.key ?? null,
      trailerTitle: trailer?.name ?? null,
      trailerUrl: trailer?.url ?? null,
      region: 'AU / Region B',
      imageUrl: posterUrl,
      imageKind: posterUrl ? 'poster' : null,
      backdropUrl,
      galleryImages,
      variants,
      alternativeNames,
      manufacturerName: studio,
      query,
      attribution: TMDB_ATTRIBUTION,
    },
  };
}

/**
 * Pure mapper from a TMDB TV search result (+ optional enriched detail payload)
 * into a staged `source_records` payload.
 */
export function mapTmdbTvToRecord(
  show: TmdbTvResult,
  query: string,
  detail?: TmdbTvDetail
): IngestRecordInput | null {
  const id = detail?.id ?? show.id;
  const title =
    detail?.name?.trim() ||
    show.name?.trim() ||
    detail?.original_name?.trim() ||
    show.original_name?.trim();
  if (!id || !title) return null;

  const firstAirDate = detail?.first_air_date ?? show.first_air_date ?? null;
  const releaseYear = firstAirDate ? Number(firstAirDate.slice(0, 4)) : null;
  const posterUrl = buildTmdbImageUrl(detail?.poster_path ?? show.poster_path, 'w780');
  const backdropUrl = buildTmdbImageUrl(detail?.backdrop_path ?? show.backdrop_path, 'w1280');
  const galleryImages = collectTmdbGalleryImages(posterUrl, backdropUrl, detail);

  const auCertification =
    detail?.content_ratings?.results?.find((r) => r.iso_3166_1 === 'AU')?.rating?.trim() ?? null;
  const alternativeNames = Array.from(
    new Set(
      (detail?.alternative_titles?.results ?? [])
        .filter((t) => t.title && (!t.iso_3166_1 || TARGET_REGIONS.includes(t.iso_3166_1 as (typeof TARGET_REGIONS)[number])))
        .map((t) => t.title!.trim())
    )
  ).slice(0, 6);

  const network =
    detail?.networks?.find((n) => n.name?.trim())?.name?.trim() ?? 'TMDB Reference';
  const imdbId = detail?.external_ids?.imdb_id?.trim() || null;
  const wikidataQid = detail?.external_ids?.wikidata_id?.trim() || null;
  const trailer = pickBestYouTubeTrailer(detail?.videos?.results);

  return {
    sourceName: 'TMDB',
    sourceType: 'api',
    externalId: `tv:${id}`,
    externalUrl: `https://www.themoviedb.org/tv/${id}`,
    verificationStatus: 'verified',
    isMockData: false,
    rawPayload: {
      recordKind: 'reference',
      mediaType: 'tv',
      tmdbId: id,
      imdbId,
      wikidataQid,
      name: title,
      description: detail?.overview?.trim() || show.overview?.trim() || '',
      suggestedCategory: 'movies-tv',
      subcategory: 'Box Set',
      releaseYear: releaseYear && Number.isInteger(releaseYear) ? releaseYear : null,
      releaseDate: firstAirDate,
      seasons: detail?.number_of_seasons ?? null,
      episodes: detail?.number_of_episodes ?? null,
      auCertification,
      trailerYouTubeKey: trailer?.key ?? null,
      trailerTitle: trailer?.name ?? null,
      trailerUrl: trailer?.url ?? null,
      region: 'AU / Region B',
      imageUrl: posterUrl,
      imageKind: posterUrl ? 'poster' : null,
      backdropUrl,
      galleryImages,
      alternativeNames,
      manufacturerName: network,
      query,
      attribution: TMDB_ATTRIBUTION,
    },
  };
}

function buildTmdbRequest(path: string, apiKey: string, params: Record<string, string> = {}) {
  const isBearerToken = apiKey.startsWith('eyJ') || apiKey.length > 60;
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (isBearerToken) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    url.searchParams.set('api_key', apiKey);
  }
  return { url: url.toString(), headers };
}

export async function fetchTmdbMovieDetail(
  tmdbId: number,
  apiKey = (process.env.TMDB_API_KEY ?? '').trim()
): Promise<TmdbMovieDetail | null> {
  if (!apiKey) return null;
  const req = buildTmdbRequest(`/movie/${tmdbId}`, apiKey, {
    language: 'en-AU',
    append_to_response: 'release_dates,alternative_titles,images,external_ids,videos',
    include_image_language: 'en,null',
  });
  const response = await fetch(req.url, { headers: req.headers });
  if (!response.ok) return null;
  return (await response.json()) as TmdbMovieDetail;
}

export async function fetchTmdbTvDetail(
  tmdbId: number,
  apiKey = (process.env.TMDB_API_KEY ?? '').trim()
): Promise<TmdbTvDetail | null> {
  if (!apiKey) return null;
  const req = buildTmdbRequest(`/tv/${tmdbId}`, apiKey, {
    language: 'en-AU',
    append_to_response: 'content_ratings,alternative_titles,images,external_ids,videos',
    include_image_language: 'en,null',
  });
  const response = await fetch(req.url, { headers: req.headers });
  if (!response.ok) return null;
  return (await response.json()) as TmdbTvDetail;
}

export async function searchTmdbMoviesRaw(
  query: string,
  limit = 3,
  apiKey = (process.env.TMDB_API_KEY ?? '').trim()
): Promise<TmdbMovieResult[]> {
  if (!apiKey) return [];
  const req = buildTmdbRequest('/search/movie', apiKey, {
    query,
    include_adult: 'false',
    language: 'en-AU',
    page: '1',
  });
  const response = await fetch(req.url, { headers: req.headers });
  if (!response.ok) {
    throw new Error(`TMDB search failed for "${query}" (HTTP ${response.status}).`);
  }
  const data = (await response.json()) as TmdbSearchResponse<TmdbMovieResult>;
  return (data.results ?? []).slice(0, Math.max(1, Math.min(20, limit)));
}

export async function searchTmdbTvRaw(
  query: string,
  limit = 2,
  apiKey = (process.env.TMDB_API_KEY ?? '').trim()
): Promise<TmdbTvResult[]> {
  if (!apiKey) return [];
  const req = buildTmdbRequest('/search/tv', apiKey, {
    query,
    include_adult: 'false',
    language: 'en-AU',
    page: '1',
  });
  const response = await fetch(req.url, { headers: req.headers });
  if (!response.ok) return [];
  const data = (await response.json()) as TmdbSearchResponse<TmdbTvResult>;
  return (data.results ?? []).slice(0, Math.max(1, Math.min(10, limit)));
}

async function searchTmdbMovies(
  apiKey: string,
  query: string,
  limit: number
): Promise<IngestRecordInput[]> {
  const results = await searchTmdbMoviesRaw(query, limit, apiKey);
  const records: IngestRecordInput[] = [];

  for (const movie of results) {
    const detail = movie.id ? await fetchTmdbMovieDetail(movie.id, apiKey) : null;
    const mapped = mapTmdbMovieToRecord(movie, query, detail ?? undefined);
    if (mapped) records.push(mapped);
  }

  return records;
}

/**
 * The Movie Database (TMDB) channel adapter for films, TV series, AU certifications,
 * regional release variants, cross-source external IDs (IMDb/Wikidata), and HD galleries.
 * Note: Free tier is non-commercial only and requires visible TMDB logo + attribution notice.
 */
export const tmdbChannel: SourceChannel = {
  id: 'tmdb',
  name: 'TMDB',
  sourceType: 'api',
  dataKind: 'reference',
  license: 'TMDB API Terms (non-commercial free tier + attribution required)',
  commercialSafe: false,
  categories: ['movies-tv'],

  checkConfig() {
    const missingEnvVars = process.env.TMDB_API_KEY ? [] : ['TMDB_API_KEY'];
    return {
      ready: missingEnvVars.length === 0,
      missingEnvVars,
      note: 'Supports v3 API key or v4 Bearer token. Commercial use requires a license from sales@themoviedb.org.',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `TMDB channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    const apiKey = (process.env.TMDB_API_KEY ?? '').trim();
    const limitPerQuery = options.limit ?? 3;
    const queries = options.query?.trim() ? [options.query.trim()] : DEFAULT_MOVIE_QUERIES;

    const allRecords: IngestRecordInput[] = [];
    for (const q of queries) {
      const records = await searchTmdbMovies(apiKey, q, limitPerQuery);
      allRecords.push(...records);
      if (queries.length > 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    return allRecords;
  },
};
