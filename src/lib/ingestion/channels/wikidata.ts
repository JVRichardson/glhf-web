import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

interface FranchiseTarget {
  slug: string;
  wikidataQid: string;
  name: string;
}

const FRANCHISE_TARGETS: FranchiseTarget[] = [
  { slug: 'alien-vs-predator', wikidataQid: 'Q2967318', name: 'Alien vs. Predator' },
  { slug: 'alien', wikidataQid: 'Q1990792', name: 'Alien' },
  { slug: 'predator', wikidataQid: 'Q2138108', name: 'Predator' },
  { slug: 'star-wars', wikidataQid: 'Q462', name: 'Star Wars' },
  { slug: 'batman', wikidataQid: 'Q4869422', name: 'Batman' },
  { slug: 'terminator', wikidataQid: 'Q620588', name: 'Terminator' },
  { slug: 'street-fighter', wikidataQid: 'Q288035', name: 'Street Fighter' },
];

interface SparqlBinding {
  item?: { value: string };
  itemLabel?: { value: string };
  itemDescription?: { value: string };
  typeLabel?: { value: string };
  firstRelease?: { value: string };
  makerName?: { value: string };
  image?: { value: string };
  logo?: { value: string };
  imdbId?: { value: string };
  wikiUrl?: { value: string };
}

interface SparqlResponse {
  results?: {
    bindings?: SparqlBinding[];
  };
}

function buildSparqlQuery(franchiseQid: string, limit: number): string {
  return `
SELECT ?item ?itemLabel ?itemDescription ?typeLabel (MIN(?releaseDate) AS ?firstRelease) (SAMPLE(?makerLabel) AS ?makerName) (SAMPLE(?img) AS ?image) (SAMPLE(?logoImg) AS ?logo) (SAMPLE(?imdb) AS ?imdbId) (SAMPLE(?article) AS ?wikiUrl) WHERE {
  { ?item wdt:P8345 wd:${franchiseQid}. }
  UNION
  { ?item wdt:P179 wd:${franchiseQid}. }

  {
    ?item wdt:P31 wd:Q7889.
    BIND("video-games" AS ?typeLabel)
  }
  UNION
  {
    ?item wdt:P31 wd:Q11424.
    BIND("movies-tv" AS ?typeLabel)
  }

  ?item wdt:P577 ?releaseDate.
  FILTER(YEAR(?releaseDate) >= 1970 && YEAR(?releaseDate) <= 2026)

  ?item schema:description ?enDesc.
  FILTER(LANG(?enDesc) = "en")

  OPTIONAL {
    { ?item wdt:P178 ?maker. }
    UNION
    { ?item wdt:P123 ?maker. }
    UNION
    { ?item wdt:P272 ?maker. }
    ?maker rdfs:label ?makerLabel.
    FILTER(LANG(?makerLabel) = "en")
  }

  OPTIONAL { ?item wdt:P18 ?img. }
  OPTIONAL { ?item wdt:P154 ?logoImg. }
  OPTIONAL { ?item wdt:P345 ?imdb. }
  OPTIONAL {
    ?article schema:about ?item;
             schema:isPartOf <https://en.wikipedia.org/>.
  }

  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
GROUP BY ?item ?itemLabel ?itemDescription ?typeLabel
ORDER BY ?firstRelease ?itemLabel
LIMIT ${limit}
`.trim();
}

function toWikimediaThumbnailUrl(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:') {
      parsed.protocol = 'https:';
    }
    if (
      parsed.hostname === 'commons.wikimedia.org' &&
      parsed.pathname.includes('/Special:FilePath/')
    ) {
      parsed.searchParams.set('width', '800');
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractQid(uri: string): string {
  const parts = uri.split('/');
  return parts[parts.length - 1] || uri;
}

async function fetchFranchiseRecords(
  target: FranchiseTarget,
  perFranchiseLimit: number
): Promise<IngestRecordInput[]> {
  const endpoint = new URL('https://query.wikidata.org/sparql');
  endpoint.searchParams.set('query', buildSparqlQuery(target.wikidataQid, perFranchiseLimit));
  endpoint.searchParams.set('format', 'json');

  const response = await fetch(endpoint.toString(), {
    headers: {
      Accept: 'application/sparql-results+json',
      'User-Agent': 'UniversalCollectiblesDB/0.1 (https://github.com/JVRichardson/glhf-web)',
    },
  });

  if (!response.ok) {
    throw new Error(`Wikidata HTTP ${response.status} for ${target.name}`);
  }

  const data = (await response.json()) as SparqlResponse;
  const bindings = data.results?.bindings ?? [];
  const seen = new Set<string>();
  const records: IngestRecordInput[] = [];

  for (const row of bindings) {
    const uri = row.item?.value;
    const label = row.itemLabel?.value;
    if (!uri || !label || /^Q\d+$/.test(label)) continue;

    const qid = extractQid(uri);
    if (seen.has(qid)) continue;
    seen.add(qid);

    const releaseYear = row.firstRelease?.value ? Number(row.firstRelease.value.slice(0, 4)) : null;
    const photoUrl = toWikimediaThumbnailUrl(row.image?.value);
    const logoUrl = toWikimediaThumbnailUrl(row.logo?.value);
    const imageUrl = photoUrl ?? logoUrl;
    const imageKind = photoUrl ? 'photo' : logoUrl ? 'logo' : null;
    const imdbId = row.imdbId?.value?.trim() || null;
    const wikipediaUrl = row.wikiUrl?.value?.trim() || null;

    records.push({
      sourceName: 'Wikidata',
      sourceType: 'api',
      externalId: qid,
      externalUrl: uri,
      verificationStatus: 'verified',
      isMockData: false,
      rawPayload: {
        wikidataQid: qid,
        imdbId,
        wikipediaUrl,
        name: label,
        description: row.itemDescription?.value ?? '',
        suggestedCategory: row.typeLabel?.value ?? 'other-collectibles',
        franchiseSlug: target.slug,
        franchiseName: target.name,
        releaseYear: releaseYear && Number.isFinite(releaseYear) ? releaseYear : null,
        manufacturerName: row.makerName?.value ?? null,
        imageUrl,
        imageKind,
        license: 'CC0-1.0',
      },
    });
  }

  return records;
}

/**
 * Wikidata SPARQL channel — zero API keys required, CC0 commercial-safe license.
 */
export const wikidataChannel: SourceChannel = {
  id: 'wikidata',
  name: 'Wikidata',
  sourceType: 'api',
  dataKind: 'reference',
  license: 'CC0-1.0',
  commercialSafe: true,
  categories: ['video-games', 'movies-tv', 'other-collectibles'],

  checkConfig() {
    return {
      ready: true,
      missingEnvVars: [],
      note: 'Public SPARQL endpoint; no API key required.',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const perFranchiseLimit = Math.max(1, Math.min(25, options.limit ?? 6));
    const targets =
      options.franchiseSlugs && options.franchiseSlugs.length > 0
        ? FRANCHISE_TARGETS.filter((t) => options.franchiseSlugs!.includes(t.slug))
        : FRANCHISE_TARGETS;

    const allRecords: IngestRecordInput[] = [];

    for (const target of targets) {
      const records = await fetchFranchiseRecords(target, perFranchiseLimit);
      allRecords.push(...records);
      await new Promise((resolve) => setTimeout(resolve, 600));
    }

    return allRecords;
  },
};
