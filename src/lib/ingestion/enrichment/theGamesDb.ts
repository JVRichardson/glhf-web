import {
  mapTheGamesDbGameToRecord,
  searchTheGamesDbRaw,
} from '@/lib/ingestion/channels/theGamesDb';
import { disambiguateCandidate } from '@/lib/ingestion/enrichment/aiEnricher';
import { cleanSearchTitle } from '@/lib/ingestion/enrichment/merge';
import type {
  EnrichmentAdapter,
  EnrichmentPatch,
  EnrichmentTarget,
  EnrichmentVariantDraft,
} from '@/lib/ingestion/enrichment/types';
import type { ItemIdentifier } from '@/types/collectibles';

function normalizeTitleForMatch(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export const theGamesDbEnrichmentAdapter: EnrichmentAdapter = {
  id: 'thegamesdb',
  name: 'TheGamesDB',
  categories: ['video-games'],

  isConfigured() {
    return Boolean(process.env.THEGAMESDB_API_KEY?.trim());
  },

  async enrich(target: EnrichmentTarget): Promise<EnrichmentPatch | null> {
    if (!this.isConfigured()) return null;

    const searchQuery = cleanSearchTitle(target.name);
    const { games, include } = await searchTheGamesDbRaw(searchQuery);
    if (games.length === 0) return null;

    const targetNorm = normalizeTitleForMatch(target.name);
    const matchingGames = games.filter((g) => {
      const gNorm = normalizeTitleForMatch(g.game_title ?? '');
      return gNorm === targetNorm || gNorm.startsWith(targetNorm) || targetNorm.startsWith(gNorm);
    });

    let selected = (matchingGames.length > 0 ? matchingGames : [games[0]]).slice(0, 6);
    if (target.useAi && matchingGames.length === 0 && games.length > 1) {
      const picked = await disambiguateCandidate({
        target,
        sourceName: 'TheGamesDB',
        candidates: games
          .slice(0, 6)
          .filter((g) => Boolean(g.id))
          .map((g) => ({
            id: String(g.id),
            title: g.game_title ?? 'Untitled',
            releaseYear: g.release_date ? Number(g.release_date.slice(0, 4)) : null,
            detail:
              g.platform !== undefined
                ? include?.platform?.data?.[String(g.platform)]?.name ?? undefined
                : undefined,
            summary: g.overview,
          })),
        provider: target.aiProvider,
      });
      if (!picked?.candidateId) return null;
      selected = games.filter((g) => String(g.id) === picked.candidateId);
    }
    const variants: EnrichmentVariantDraft[] = [];
    const seenVariantKeys = new Set<string>();
    const allImages: string[] = [];
    const allAltNames = new Set<string>();
    const allPlatforms = new Set<string>();
    const identifiers: ItemIdentifier[] = [];
    let primaryDescription: string | undefined;
    let firstTgdbId: number | undefined;

    for (const game of selected) {
      const mapped = mapTheGamesDbGameToRecord(game, include, target.name);
      if (!mapped) continue;

      const payload = mapped.rawPayload;
      if (typeof payload.tgdbId === 'number') {
        if (firstTgdbId === undefined) firstTgdbId = payload.tgdbId;
        identifiers.push({ type: 'TGDB', value: String(payload.tgdbId) });
      }
      if (!primaryDescription && typeof payload.description === 'string' && payload.description) {
        primaryDescription = payload.description;
      }
      if (Array.isArray(payload.alternativeNames)) {
        for (const n of payload.alternativeNames) {
          if (typeof n === 'string' && n.trim()) allAltNames.add(n.trim());
        }
      }
      if (Array.isArray(payload.platforms)) {
        for (const p of payload.platforms) {
          if (typeof p === 'string' && p.trim()) allPlatforms.add(p.trim());
        }
      }
      if (Array.isArray(payload.galleryImages)) {
        for (const u of payload.galleryImages) {
          if (typeof u === 'string' && u.trim()) allImages.push(u.trim());
        }
      }
      if (Array.isArray(payload.variants)) {
        for (const v of payload.variants as EnrichmentVariantDraft[]) {
          const key = `${v.variantName.toLowerCase()}::${v.region.toLowerCase()}`;
          if (seenVariantKeys.has(key)) continue;
          seenVariantKeys.add(key);
          variants.push(v);
        }
      }
    }

    if (variants.length === 0 && allImages.length === 0) return null;

    return {
      sourceId: 'thegamesdb',
      sourceName: 'TheGamesDB',
      description: primaryDescription,
      attributes: {
        tgdbId: firstTgdbId,
        alternativeNames: Array.from(allAltNames),
        platforms: Array.from(allPlatforms),
      },
      identifiers,
      images: allImages,
      variants,
    };
  },
};
