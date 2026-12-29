import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

export interface IgdbCompanyLink {
  developer?: boolean;
  publisher?: boolean;
  company?: { name?: string };
}

export interface IgdbGameResult {
  id?: number;
  name?: string;
  summary?: string;
  first_release_date?: number; // Unix seconds
  url?: string;
  cover?: { image_id?: string };
  platforms?: Array<{ name?: string }>;
  genres?: Array<{ name?: string }>;
  involved_companies?: IgdbCompanyLink[];
  franchises?: Array<{ name?: string }>;
}

interface TwitchTokenResponse {
  access_token?: string;
}

const DEFAULT_GAME_QUERIES = [
  'Alien vs. Predator',
  'Street Fighter II',
  'Super Street Fighter II Turbo',
  'Batman 1989',
  'Terminator 2: Judgment Day',
];

export function buildIgdbCoverUrl(
  imageId: string | undefined,
  size: 't_cover_big' | 't_cover_big_2x' = 't_cover_big_2x'
): string | null {
  const clean = imageId?.trim();
  if (!clean) return null;
  return `https://images.igdb.com/igdb/image/upload/${size}/${clean}.jpg`;
}

/**
 * Pure mapper from an IGDB `/v4/games` result into a staged `source_records` payload.
 */
export function mapIgdbGameToRecord(
  game: IgdbGameResult,
  query: string
): IngestRecordInput | null {
  const id = game.id;
  const name = game.name?.trim();
  if (!id || !name) return null;

  const releaseYear =
    typeof game.first_release_date === 'number' && Number.isFinite(game.first_release_date)
      ? new Date(game.first_release_date * 1000).getUTCFullYear()
      : null;

  const companies = game.involved_companies ?? [];
  const developer =
    companies.find((c) => c.developer && c.company?.name)?.company?.name ??
    companies.find((c) => c.publisher && c.company?.name)?.company?.name ??
    companies.find((c) => c.company?.name)?.company?.name ??
    null;

  const publisher =
    companies.find((c) => c.publisher && c.company?.name)?.company?.name ?? developer;

  const platforms = (game.platforms ?? [])
    .map((p) => p.name?.trim())
    .filter((n): n is string => Boolean(n));
  const genres = (game.genres ?? [])
    .map((g) => g.name?.trim())
    .filter((n): n is string => Boolean(n));
  const franchiseName = game.franchises?.find((f) => f.name)?.name ?? null;
  const imageUrl = buildIgdbCoverUrl(game.cover?.image_id, 't_cover_big_2x');

  return {
    sourceName: 'IGDB',
    sourceType: 'api',
    externalId: `game:${id}`,
    externalUrl: game.url ?? `https://www.igdb.com/games/${id}`,
    verificationStatus: 'verified',
    isMockData: false,
    rawPayload: {
      recordKind: 'reference',
      igdbId: id,
      name,
      description: game.summary?.trim() ?? '',
      suggestedCategory: 'video-games',
      subcategory: platforms.some((p) => p.toLowerCase().includes('arcade')) ? 'Arcade' : 'Video game',
      platform: platforms[0] ?? 'Multi-platform',
      platforms,
      genre: genres,
      releaseYear,
      manufacturerName: developer,
      publisher,
      franchiseName,
      imageUrl,
      imageKind: imageUrl ? 'cover' : null,
      query,
    },
  };
}

async function fetchTwitchAccessToken(): Promise<string> {
  const clientId = process.env.TWITCH_CLIENT_ID ?? '';
  const clientSecret = process.env.TWITCH_CLIENT_SECRET ?? '';

  const tokenUrl = new URL('https://id.twitch.tv/oauth2/token');
  tokenUrl.searchParams.set('client_id', clientId);
  tokenUrl.searchParams.set('client_secret', clientSecret);
  tokenUrl.searchParams.set('grant_type', 'client_credentials');

  const response = await fetch(tokenUrl.toString(), { method: 'POST' });
  if (!response.ok) {
    throw new Error(`Twitch OAuth token request failed (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as TwitchTokenResponse;
  if (!data.access_token) {
    throw new Error('Twitch OAuth response did not include an access_token.');
  }
  return data.access_token;
}

async function searchIgdbGames(
  clientId: string,
  accessToken: string,
  query: string,
  limit: number
): Promise<IngestRecordInput[]> {
  const safeQuery = query.replace(/"/g, '\\"');
  const clampedLimit = Math.max(1, Math.min(20, limit));
  const body = [
    `search "${safeQuery}";`,
    'fields id,name,summary,first_release_date,url,cover.image_id,platforms.name,genres.name,involved_companies.company.name,involved_companies.developer,involved_companies.publisher,franchises.name;',
    `limit ${clampedLimit};`,
  ].join(' ');

  const response = await fetch('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: {
      'Client-ID': clientId,
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'Content-Type': 'text/plain',
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`IGDB search failed for "${query}" (HTTP ${response.status}).`);
  }

  const games = (await response.json()) as IgdbGameResult[];
  const records: IngestRecordInput[] = [];
  for (const game of games) {
    const mapped = mapIgdbGameToRecord(game, query);
    if (mapped) records.push(mapped);
  }
  return records;
}

/**
 * IGDB (Twitch) channel adapter for video games, arcade releases, platforms, and HD covers.
 * Note: Free tier is non-commercial only; commercial apps require a Twitch/IGDB agreement.
 */
export const igdbChannel: SourceChannel = {
  id: 'igdb',
  name: 'IGDB',
  sourceType: 'api',
  dataKind: 'reference',
  license: 'Twitch Developer Agreement (non-commercial free tier)',
  commercialSafe: false,
  categories: ['video-games', 'gaming-hardware'],

  checkConfig() {
    const missingEnvVars: string[] = [];
    if (!process.env.TWITCH_CLIENT_ID) missingEnvVars.push('TWITCH_CLIENT_ID');
    if (!process.env.TWITCH_CLIENT_SECRET) missingEnvVars.push('TWITCH_CLIENT_SECRET');

    return {
      ready: missingEnvVars.length === 0,
      missingEnvVars,
      note: 'Register a Confidential app at dev.twitch.tv/console/apps (2FA required).',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `IGDB channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    const clientId = (process.env.TWITCH_CLIENT_ID ?? '').trim();
    const accessToken = await fetchTwitchAccessToken();
    const limitPerQuery = options.limit ?? 3;
    const queries = options.query?.trim() ? [options.query.trim()] : DEFAULT_GAME_QUERIES;

    const allRecords: IngestRecordInput[] = [];
    for (const q of queries) {
      const records = await searchIgdbGames(clientId, accessToken, q, limitPerQuery);
      allRecords.push(...records);
      if (queries.length > 1) {
        // Respect IGDB's 4 req/sec guideline
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
    }

    return allRecords;
  },
};
