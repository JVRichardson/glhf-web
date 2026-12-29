import {
  fetchWikipediaSummary,
  searchWikipediaTitles,
  type WikipediaSummary,
} from '@/lib/ingestion/channels/wikipedia';
import { disambiguateCandidate } from '@/lib/ingestion/enrichment/aiEnricher';
import { cleanSearchTitle } from '@/lib/ingestion/enrichment/merge';
import type {
  EnrichmentAdapter,
  EnrichmentPatch,
  EnrichmentTarget,
} from '@/lib/ingestion/enrichment/types';
import type { ItemIdentifier } from '@/types/collectibles';

export const wikipediaEnrichmentAdapter: EnrichmentAdapter = {
  id: 'wikipedia',
  name: 'Wikipedia',
  categories: ['video-games', 'movies-tv', 'toys-figures', 'gaming-hardware', 'other-collectibles'],

  isConfigured() {
    return true;
  },

  async enrich(target: EnrichmentTarget): Promise<EnrichmentPatch | null> {
    const directUrl =
      typeof target.categoryAttributes.wikipediaUrl === 'string'
        ? target.categoryAttributes.wikipediaUrl
        : undefined;
    const directTitle =
      typeof target.categoryAttributes.wikipediaTitle === 'string'
        ? target.categoryAttributes.wikipediaTitle
        : undefined;

    let summary =
      (directUrl ? await fetchWikipediaSummary(directUrl) : null) ??
      (directTitle ? await fetchWikipediaSummary(directTitle) : null);

    if (!summary) {
      const cleanName = cleanSearchTitle(target.name);
      const hint =
        target.category === 'video-games'
          ? `${cleanName} video game`
          : target.category === 'movies-tv'
            ? `${cleanName} film`
            : cleanName;
      const titles = await searchWikipediaTitles(hint, target.useAi ? 4 : 2);
      const candidates: Array<{ id: string; summary: WikipediaSummary }> = [];
      for (const title of titles) {
        const candidate = await fetchWikipediaSummary(title);
        if (candidate?.extract) {
          candidates.push({ id: title, summary: candidate });
        }
      }

      if (candidates.length > 0) {
        if (target.useAi && candidates.length > 1) {
          const picked = await disambiguateCandidate({
            target,
            sourceName: 'Wikipedia',
            candidates: candidates.map((c) => ({
              id: c.id,
              title: c.summary.title ?? c.id,
              summary: c.summary.extract ?? c.summary.description,
              detail: c.summary.description,
            })),
            provider: target.aiProvider,
          });
          summary = picked?.candidateId
            ? candidates.find((c) => c.id === picked.candidateId)?.summary ?? null
            : null;
        } else {
          summary = candidates[0].summary;
        }
      }
    }

    if (!summary) return null;

    const identifiers: ItemIdentifier[] = [];
    if (summary.wikibase_item?.trim()) {
      identifiers.push({ type: 'WIKIDATA', value: summary.wikibase_item.trim() });
    }

    const pageUrl = summary.content_urls?.desktop?.page?.trim();
    const images: string[] = [];
    if (summary.originalimage?.source) images.push(summary.originalimage.source);
    else if (summary.thumbnail?.source) images.push(summary.thumbnail.source);

    return {
      sourceId: 'wikipedia',
      sourceName: 'Wikipedia',
      description: summary.extract?.trim() || undefined,
      attributes: {
        wikipediaUrl: pageUrl,
        wikipediaTitle: summary.title?.trim(),
        wikidataQid: summary.wikibase_item?.trim() || undefined,
        wikipediaLicense: 'CC BY-SA 4.0',
      },
      identifiers,
      images,
    };
  },
};
