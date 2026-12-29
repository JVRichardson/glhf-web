import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

export interface IgdbCompanyLink {
  developer?: boolean;
  publisher?: boolean;
  company?: { name?: string };
}

export interface IgdbReleaseDate {
  y?: number;
  human?: string;
  region?: number; // 1=EU, 2=NA, 3=AU, 4=NZ, 5=JP, 6=CN, 7=ASIA, 8=WW, 9=KR, 10=BR
  platform?: { name?: string };
}

export interface IgdbRelatedRef {
  id?: number;
  name?: string;
}

export interface IgdbGameResult {
  id?: number;
  name?: string;
  summary?: string;
  first_release_date?: number; // Unix seconds
  url?: string;
  cover?: { image_id?: string };
  artworks?: Array<{ image_id?: string }>;
  screenshots?: Array<{ image_id?: string }>;
  platforms?: Array<{ name?: string }>;
  genres?: Array<{ name?: string }>;
  involved_companies?: IgdbCompanyLink[];
  franchises?: Array<{ name?: string }>;
  alternative_names?: Array<{ name?: string; comment?: string }>;
  release_dates?: IgdbReleaseDate[];
  parent_game?: IgdbRelatedRef;
  version_parent?: IgdbRelatedRef;
  remakes?: IgdbRelatedRef[];
  ports?: IgdbRelatedRef[];
}

export interface IgdbVariantDraft {
  variantName: string;
  region: string;
  edition?: string;
  releaseYear?: number;
  imageUrls?: string[];
}

export interface IgdbRelationDraft {
  targetName: string;
  type: 'same_product_different_edition' | 'based_on' | 'related_to';
  label: string;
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

const IGDB_REGION_LABELS: Readonly<Record<number, string>> = {
  1: 'PAL / EU',
  2: 'NTSC-U / NA',
  3: 'PAL / AU',
  4: 'PAL / NZ',
  5: 'NTSC-J / JP',
  6: 'CN',
  7: 'ASIA',
  8: 'Worldwide',
  9: 'KR',
  10: 'BR',
};

const IGDB_FIELDS = [
  'id',
  'name',
  'summary',
  'first_release_date',
  'url',
  'cover.image_id',
  'artworks.image_id',
  'screenshots.image_id',
  'platforms.name',
  'genres.name',
  'involved_companies.company.name',
  'involved_companies.developer',
  'involved_companies.publisher',
  'franchises.name',
  'alternative_names.name',
  'alternative_names.comment',
  'release_dates.y',
  'release_dates.human',
  'release_dates.region',
  'release_dates.platform.name',
  'parent_game.id',
  'parent_game.name',
  'version_parent.id',
  'version_parent.name',
  'remakes.id',
  'remakes.name',
  'ports.id',
  'ports.name',
].join(',');

export function buildIgdbCoverUrl(
  imageId: string | undefined,
  size: 't_cover_big' | 't_cover_big_2x' | 't_screenshot_big' | 't_1080p' = 't_cover_big_2x'
): string | null {
  const clean = imageId?.trim();
  if (!clean) return null;
  return `https://images.igdb.com/igdb/image/upload/${size}/${clean}.jpg`;
}

export function extractIgdbVariants(
  baseName: string,
  releaseDates?: IgdbReleaseDate[]
): IgdbVariantDraft[] {
  if (!releaseDates || releaseDates.length === 0) return [];

  const variants: IgdbVariantDraft[] = [];
  const seen = new Set<string>();

  for (const rd of releaseDates) {
    const platform = rd.platform?.name?.trim();
    const region = rd.region ? IGDB_REGION_LABELS[rd.region] ?? 'International' : 'International';
    if (!platform) continue;

    const key = `${platform.toLowerCase()}:${region.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    variants.push({
      variantName: `${baseName} (${platform} · ${region})`,
      region,
      edition: platform,
      releaseYear:
        typeof rd.y === 'number' && Number.isInteger(rd.y) && rd.y >= 1970 && rd.y <= 2100
          ? rd.y
          : undefined,
    });

    if (variants.length >= 8) break;
  }

  return variants;
}

export function extractIgdbRelatedLinks(game: IgdbGameResult): IgdbRelationDraft[] {
  const links: IgdbRelationDraft[] = [];
  const push = (
    ref: IgdbRelatedRef | undefined,
    type: IgdbRelationDraft['type'],
    label: string
  ) => {
    const name = ref?.name?.trim();
    if (!name) return;
    links.push({ targetName: name, type, label });
  };

  push(game.version_parent, 'same_product_different_edition', 'Edition of');
  push(game.parent_game, 'based_on', 'Parent Game');
  for (const remake of (game.remakes ?? []).slice(0, 4)) {
    push(remake, 'same_product_different_edition', 'Remake');
  }
  for (const port of (game.ports ?? []).slice(0, 4)) {
    push(port, 'same_product_different_edition', 'Port');
  }

  return links;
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
  const alternativeNames = Array.from(
    new Set(
      (game.alternative_names ?? [])
        .map((a) => a.name?.trim())
        .filter((n): n is string => Boolean(n))
    )
  ).slice(0, 8);

  const franchiseName = game.franchises?.find((f) => f.name)?.name ?? null;
  const imageUrl = buildIgdbCoverUrl(game.cover?.image_id, 't_cover_big_2x');

  const galleryImages: string[] = [];
  const seenUrls = new Set<string>();
  const addGallery = (url: string | null) => {
    if (!url || seenUrls.has(url) || galleryImages.length >= 6) return;
    seenUrls.add(url);
    galleryImages.push(url);
  };
  addGallery(imageUrl);
  for (const art of game.artworks ?? []) {
    addGallery(buildIgdbCoverUrl(art.image_id, 't_screenshot_big'));
  }
  for (const shot of game.screenshots ?? []) {
    addGallery(buildIgdbCoverUrl(shot.image_id, 't_screenshot_big'));
  }

  const variants = extractIgdbVariants(name, game.release_dates);
  const relatedLinks = extractIgdbRelatedLinks(game);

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
      alternativeNames,
      variants,
      relatedLinks,
      releaseYear,
      manufacturerName: developer,
      publisher,
      franchiseName,
      imageUrl,
      imageKind: imageUrl ? 'cover' : null,
      galleryImages,
      query,
    },
  };
}

export async function fetchTwitchAccessToken(): Promise<string> {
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

export async function searchIgdbGamesRaw(
  clientId: string,
  accessToken: string,
  query: string,
  limit = 3
): Promise<IgdbGameResult[]> {
  const safeQuery = query.replace(/"/g, '\\"');
  const clampedLimit = Math.max(1, Math.min(20, limit));
  const body = [`search "${safeQuery}";`, `fields ${IGDB_FIELDS};`, `limit ${clampedLimit};`].join(' ');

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

  return (await response.json()) as IgdbGameResult[];
}

export async function fetchIgdbGameById(
  clientId: string,
  accessToken: string,
  igdbId: number
): Promise<IgdbGameResult | null> {
  const body = [`where id = ${igdbId};`, `fields ${IGDB_FIELDS};`, 'limit 1;'].join(' ');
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

  if (!response.ok) return null;
  const rows = (await response.json()) as IgdbGameResult[];
  return rows[0] ?? null;
}

async function searchIgdbGames(
  clientId: string,
  accessToken: string,
  query: string,
  limit: number
): Promise<IngestRecordInput[]> {
  const games = await searchIgdbGamesRaw(clientId, accessToken, query, limit);
  const records: IngestRecordInput[] = [];
  for (const game of games) {
    const mapped = mapIgdbGameToRecord(game, query);
    if (mapped) records.push(mapped);
  }
  return records;
}

/**
 * IGDB (Twitch) channel adapter for video games, arcade releases, regional platform variants,
 * alternative names, related ports/remakes, artworks/screenshots, and HD covers.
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
