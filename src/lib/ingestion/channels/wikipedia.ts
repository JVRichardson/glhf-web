import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

export interface WikipediaSummary {
  title?: string;
  description?: string;
  extract?: string;
  wikibase_item?: string;
  type?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
  content_urls?: {
    desktop?: { page?: string };
  };
}

interface WikipediaSearchResponse {
  query?: {
    search?: Array<{ pageid?: number; title?: string; snippet?: string }>;
  };
}

const WIKI_USER_AGENT =
  'UniversalCollectiblesDB/0.1 (https://github.com/JVRichardson/glhf-web)';
const WIKI_LICENSE = 'CC BY-SA 4.0 (attribution required)';

const DEFAULT_WIKI_QUERIES = [
  'Alien vs. Predator (arcade game)',
  'Street Fighter II',
  'Alien (film)',
  'Predator (film)',
];

function inferCategoryFromWiki(summary: WikipediaSummary): 'video-games' | 'movies-tv' | 'toys-figures' | 'gaming-hardware' | 'other-collectibles' {
  const hay = `${summary.title ?? ''} ${summary.description ?? ''} ${summary.extract ?? ''}`.toLowerCase();
  if (/(video game|arcade game|fighting game|beat 'em up|shooter game|action game|role-playing)/.test(hay)) {
    return 'video-games';
  }
  if (/(film|movie|television series|tv series|anime|animated series|sci-fi horror)/.test(hay)) {
    return 'movies-tv';
  }
  if (/(action figure|toy line|lego|figurine|collectible)/.test(hay)) {
    return 'toys-figures';
  }
  if (/(arcade system|console|hardware|motherboard|handheld)/.test(hay)) {
    return 'gaming-hardware';
  }
  return 'other-collectibles';
}

function inferYearFromWiki(text: string): number | null {
  const match = text.match(/\b(19[7-9]\d|20[0-2]\d)\b/);
  return match ? Number(match[1]) : null;
}

export function extractWikipediaTitleFromUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.endsWith('wikipedia.org')) return null;
    const prefix = '/wiki/';
    if (!parsed.pathname.startsWith(prefix)) return null;
    return decodeURIComponent(parsed.pathname.slice(prefix.length)).replace(/_/g, ' ');
  } catch {
    return null;
  }
}

/**
 * Pure mapper converting a Wikipedia REST summary into a staged `source_records` payload.
 */
export function mapWikipediaSummaryToRecord(
  summary: WikipediaSummary,
  query?: string
): IngestRecordInput | null {
  const title = summary.title?.trim();
  if (!title || summary.type === 'disambiguation') return null;

  const wikidataQid = summary.wikibase_item?.trim() || null;
  const pageUrl =
    summary.content_urls?.desktop?.page?.trim() ||
    `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
  const imageUrl = summary.originalimage?.source ?? summary.thumbnail?.source ?? null;
  const description = summary.extract?.trim() || summary.description?.trim() || '';
  const releaseYear = inferYearFromWiki(`${summary.description ?? ''} ${summary.extract ?? ''}`);

  return {
    sourceName: 'Wikipedia',
    sourceType: 'api',
    externalId: wikidataQid ?? title.toLowerCase().replace(/\s+/g, '-'),
    externalUrl: pageUrl,
    verificationStatus: 'verified',
    isMockData: false,
    rawPayload: {
      recordKind: 'reference',
      wikidataQid,
      wikipediaUrl: pageUrl,
      wikipediaTitle: title,
      name: title,
      description,
      shortDescription: summary.description?.trim() ?? '',
      suggestedCategory: inferCategoryFromWiki(summary),
      releaseYear,
      manufacturerName: 'Wikipedia Reference',
      imageUrl,
      imageKind: imageUrl ? 'photo' : null,
      license: WIKI_LICENSE,
      query: query ?? title,
    },
  };
}

export async function fetchWikipediaSummary(titleOrUrl: string): Promise<WikipediaSummary | null> {
  const title =
    extractWikipediaTitleFromUrl(titleOrUrl) ?? titleOrUrl.trim();
  if (!title) return null;

  const slug = encodeURIComponent(title.replace(/ /g, '_'));
  const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': WIKI_USER_AGENT,
    },
  });

  if (!response.ok) return null;
  const summary = (await response.json()) as WikipediaSummary;
  if (summary.type === 'disambiguation') return null;
  return summary;
}

export async function searchWikipediaTitles(query: string, limit = 3): Promise<string[]> {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  url.searchParams.set('action', 'query');
  url.searchParams.set('list', 'search');
  url.searchParams.set('srsearch', query);
  url.searchParams.set('srlimit', String(Math.max(1, Math.min(10, limit))));
  url.searchParams.set('format', 'json');
  url.searchParams.set('origin', '*');

  const response = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': WIKI_USER_AGENT,
    },
  });

  if (!response.ok) {
    throw new Error(`Wikipedia search failed for "${query}" (HTTP ${response.status}).`);
  }

  const data = (await response.json()) as WikipediaSearchResponse;
  return (data.query?.search ?? [])
    .map((entry) => entry.title?.trim())
    .filter((t): t is string => Boolean(t));
}

/**
 * Wikipedia REST channel — zero API keys required, CC BY-SA 4.0 license (attribution required).
 * Strong for rich encyclopaedic descriptions, Wikidata QID cross-links, and edition context.
 */
export const wikipediaChannel: SourceChannel = {
  id: 'wikipedia',
  name: 'Wikipedia',
  sourceType: 'api',
  dataKind: 'reference',
  license: WIKI_LICENSE,
  commercialSafe: true,
  categories: ['video-games', 'movies-tv', 'toys-figures', 'gaming-hardware', 'other-collectibles'],

  checkConfig() {
    return {
      ready: true,
      missingEnvVars: [],
      note: 'Public Wikimedia REST API; no API key required. Requires CC BY-SA 4.0 attribution.',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const limitPerQuery = Math.max(1, Math.min(10, options.limit ?? 3));
    const queries = options.query?.trim() ? [options.query.trim()] : DEFAULT_WIKI_QUERIES;
    const records: IngestRecordInput[] = [];
    const seen = new Set<string>();

    for (const q of queries) {
      const titles = await searchWikipediaTitles(q, limitPerQuery);
      for (const title of titles) {
        const summary = await fetchWikipediaSummary(title);
        if (!summary) continue;
        const mapped = mapWikipediaSummaryToRecord(summary, q);
        if (!mapped || seen.has(mapped.externalId)) continue;
        seen.add(mapped.externalId);
        records.push(mapped);
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    }

    return records;
  },
};
