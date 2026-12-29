import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

export interface TheGamesDbBoxart {
  id?: number;
  type?: string; // 'boxart' | 'fanart' | 'banner' | 'screenshot' | 'clearlogo'
  side?: 'front' | 'back' | string;
  filename?: string;
  resolution?: string;
}

export interface TheGamesDbGame {
  id?: number;
  game_title?: string;
  release_date?: string; // YYYY-MM-DD
  platform?: number;
  region_id?: number;
  overview?: string;
  players?: number;
  coop?: string;
  alternates?: string[];
  rating?: string;
  genres?: number[];
  developers?: number[];
  publishers?: number[];
}

export interface TheGamesDbInclude {
  boxart?: {
    base_url?: {
      original?: string;
      large?: string;
      medium?: string;
      thumb?: string;
    };
    data?: Record<string, TheGamesDbBoxart[]>;
  };
  platform?: {
    data?: Record<string, { id?: number; name?: string; alias?: string }>;
  };
}

interface TheGamesDbResponse {
  data?: {
    games?: TheGamesDbGame[];
  };
  include?: TheGamesDbInclude;
}

const DEFAULT_TGDB_QUERIES = [
  'Alien vs. Predator',
  'Street Fighter II',
  'Terminator 2',
  'Batman',
];

const TGDB_REGION_LABELS: Readonly<Record<number, string>> = {
  1: 'NTSC-U / NA',
  2: 'NTSC-J / JP',
  3: 'PAL / EU',
  4: 'PAL / AU',
  5: 'International',
};

export interface TheGamesDbVariantDraft {
  variantName: string;
  region: string;
  edition?: string;
  releaseYear?: number;
  imageUrls?: string[];
}

/**
 * Pure mapper converting a TheGamesDB v1 game entry + include maps
 * into a staged `source_records` payload with front/back box art and platform variant data.
 */
export function mapTheGamesDbGameToRecord(
  game: TheGamesDbGame,
  include: TheGamesDbInclude | undefined,
  query: string
): IngestRecordInput | null {
  const id = game.id;
  const title = game.game_title?.trim();
  if (!id || !title) return null;

  const platformName =
    (game.platform !== undefined ? include?.platform?.data?.[String(game.platform)]?.name : undefined)?.trim() ??
    'Multi-platform';
  const region =
    (game.region_id !== undefined ? TGDB_REGION_LABELS[game.region_id] : undefined) ?? 'International';
  const releaseYear = game.release_date ? Number(game.release_date.slice(0, 4)) : null;

  const baseUrl =
    include?.boxart?.base_url?.large ??
    include?.boxart?.base_url?.original ??
    include?.boxart?.base_url?.medium ??
    '';
  const boxarts = include?.boxart?.data?.[String(id)] ?? [];
  const frontArt = boxarts.find((b) => b.type === 'boxart' && b.side === 'front' && b.filename);
  const backArt = boxarts.find((b) => b.type === 'boxart' && b.side === 'back' && b.filename);

  const toUrl = (entry?: TheGamesDbBoxart) =>
    entry?.filename && baseUrl ? `${baseUrl}${entry.filename}` : null;

  const galleryImages: string[] = [];
  const seenUrls = new Set<string>();
  const addUrl = (url: string | null) => {
    if (!url || seenUrls.has(url) || galleryImages.length >= 6) return;
    seenUrls.add(url);
    galleryImages.push(url);
  };
  addUrl(toUrl(frontArt));
  addUrl(toUrl(backArt));
  for (const extra of boxarts) {
    addUrl(toUrl(extra));
  }

  const variants: TheGamesDbVariantDraft[] = [
    {
      variantName: `${title} (${platformName} · ${region})`,
      region,
      edition: platformName,
      releaseYear: releaseYear && Number.isInteger(releaseYear) ? releaseYear : undefined,
      imageUrls: galleryImages.length > 0 ? galleryImages : undefined,
    },
  ];

  const alternativeNames = Array.from(
    new Set((game.alternates ?? []).map((a) => a.trim()).filter(Boolean))
  ).slice(0, 6);

  return {
    sourceName: 'TheGamesDB',
    sourceType: 'api',
    externalId: `tgdb:${id}`,
    externalUrl: `https://thegamesdb.net/game.php?id=${id}`,
    verificationStatus: 'community',
    isMockData: false,
    rawPayload: {
      recordKind: 'reference',
      tgdbId: id,
      name: title,
      description: game.overview?.trim() ?? '',
      suggestedCategory: 'video-games',
      subcategory: platformName.toLowerCase().includes('arcade') ? 'Arcade' : 'Video game',
      platform: platformName,
      platforms: [platformName],
      players: game.players ? String(game.players) : undefined,
      alternativeNames,
      variants,
      releaseYear: releaseYear && Number.isInteger(releaseYear) ? releaseYear : null,
      releaseDate: game.release_date ?? null,
      region,
      manufacturerName: 'TheGamesDB Reference',
      imageUrl: galleryImages[0] ?? null,
      imageKind: galleryImages[0] ? 'boxart' : null,
      galleryImages,
      query,
    },
  };
}

export async function searchTheGamesDbRaw(
  query: string,
  apiKey = (process.env.THEGAMESDB_API_KEY ?? '').trim()
): Promise<{ games: TheGamesDbGame[]; include?: TheGamesDbInclude }> {
  if (!apiKey) return { games: [] };
  const url = new URL('https://api.thegamesdb.net/v1/Games/ByGameName');
  url.searchParams.set('apikey', apiKey);
  url.searchParams.set('name', query);
  url.searchParams.set('include', 'boxart,platform');
  url.searchParams.set('fields', 'players,publishers,genres,overview,rating,platform,alternates,coop');

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`TheGamesDB search failed for "${query}" (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as TheGamesDbResponse;
  return {
    games: data.data?.games ?? [],
    include: data.include,
  };
}

/**
 * TheGamesDB v1 channel adapter — community-driven retro game box art (front/back),
 * regional platform variants, and alternate titles.
 */
export const theGamesDbChannel: SourceChannel = {
  id: 'thegamesdb',
  name: 'TheGamesDB',
  sourceType: 'api',
  dataKind: 'reference',
  license: 'TheGamesDB API Terms (community metadata; verify commercial usage)',
  commercialSafe: false,
  categories: ['video-games'],

  checkConfig() {
    const missingEnvVars = process.env.THEGAMESDB_API_KEY ? [] : ['THEGAMESDB_API_KEY'];
    return {
      ready: missingEnvVars.length === 0,
      missingEnvVars,
      note: 'Request a free API key at https://thegamesdb.net/ (community-driven retro box art & variants).',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `TheGamesDB channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    const apiKey = (process.env.THEGAMESDB_API_KEY ?? '').trim();
    const limitPerQuery = Math.max(1, Math.min(20, options.limit ?? 4));
    const queries = options.query?.trim() ? [options.query.trim()] : DEFAULT_TGDB_QUERIES;

    const records: IngestRecordInput[] = [];
    for (const q of queries) {
      const { games, include } = await searchTheGamesDbRaw(q, apiKey);
      for (const game of games.slice(0, limitPerQuery)) {
        const mapped = mapTheGamesDbGameToRecord(game, include, q);
        if (mapped) records.push(mapped);
      }
      if (queries.length > 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    return records;
  },
};
