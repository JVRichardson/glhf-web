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

interface TmdbSearchResponse {
  results?: TmdbMovieResult[];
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

export function buildTmdbImageUrl(
  path: string | null | undefined,
  size: 'w500' | 'w780' | 'w1280' = 'w780'
): string | null {
  if (!path || !path.startsWith('/')) return null;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

/**
 * Pure mapper from a TMDB movie search result into a staged `source_records` payload.
 */
export function mapTmdbMovieToRecord(
  movie: TmdbMovieResult,
  query: string
): IngestRecordInput | null {
  const id = movie.id;
  const title = movie.title?.trim() || movie.original_title?.trim();
  if (!id || !title) return null;

  const releaseYear = movie.release_date ? Number(movie.release_date.slice(0, 4)) : null;
  const posterUrl = buildTmdbImageUrl(movie.poster_path, 'w780');
  const backdropUrl = buildTmdbImageUrl(movie.backdrop_path, 'w1280');

  return {
    sourceName: 'TMDB',
    sourceType: 'api',
    externalId: `movie:${id}`,
    externalUrl: `https://www.themoviedb.org/movie/${id}`,
    verificationStatus: 'verified',
    isMockData: false,
    rawPayload: {
      recordKind: 'reference',
      tmdbId: id,
      name: title,
      description: movie.overview?.trim() ?? '',
      suggestedCategory: 'movies-tv',
      subcategory: 'Blu-ray',
      releaseYear: releaseYear && Number.isInteger(releaseYear) ? releaseYear : null,
      releaseDate: movie.release_date ?? null,
      region: 'AU / Region B',
      imageUrl: posterUrl,
      imageKind: posterUrl ? 'poster' : null,
      backdropUrl,
      manufacturerName: 'TMDB Reference',
      query,
      attribution: TMDB_ATTRIBUTION,
    },
  };
}

async function searchTmdbMovies(
  apiKey: string,
  query: string,
  limit: number
): Promise<IngestRecordInput[]> {
  const isBearerToken = apiKey.startsWith('eyJ') || apiKey.length > 60;
  const url = new URL('https://api.themoviedb.org/3/search/movie');
  url.searchParams.set('query', query);
  url.searchParams.set('include_adult', 'false');
  url.searchParams.set('language', 'en-AU');
  url.searchParams.set('page', '1');

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (isBearerToken) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    url.searchParams.set('api_key', apiKey);
  }

  const response = await fetch(url.toString(), { headers });
  if (!response.ok) {
    throw new Error(`TMDB search failed for "${query}" (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as TmdbSearchResponse;
  const records: IngestRecordInput[] = [];

  for (const movie of (data.results ?? []).slice(0, Math.max(1, Math.min(20, limit)))) {
    const mapped = mapTmdbMovieToRecord(movie, query);
    if (mapped) records.push(mapped);
  }

  return records;
}

/**
 * The Movie Database (TMDB) channel adapter for films, TV series, cast, and HD posters.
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
