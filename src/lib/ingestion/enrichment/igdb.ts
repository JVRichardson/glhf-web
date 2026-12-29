import {
  buildIgdbCoverUrl,
  extractIgdbRelatedLinks,
  extractIgdbVariants,
  fetchIgdbGameById,
  fetchTwitchAccessToken,
  searchIgdbGamesRaw,
} from '@/lib/ingestion/channels/igdb';
import { disambiguateCandidate } from '@/lib/ingestion/enrichment/aiEnricher';
import { cleanSearchTitle } from '@/lib/ingestion/enrichment/merge';
import type {
  EnrichmentAdapter,
  EnrichmentPatch,
  EnrichmentTarget,
} from '@/lib/ingestion/enrichment/types';
import type { ItemIdentifier } from '@/types/collectibles';

let cachedToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value;
  }
  const token = await fetchTwitchAccessToken();
  cachedToken = { value: token, expiresAt: Date.now() + 45 * 60 * 1000 };
  return token;
}

function extractIgdbId(target: EnrichmentTarget): number | null {
  const fromAttr = Number(target.categoryAttributes.igdbId);
  if (Number.isInteger(fromAttr) && fromAttr > 0) return fromAttr;

  const fromIdent = target.existingIdentifiers.find((i) => i.type === 'IGDB')?.value;
  if (fromIdent) {
    const num = Number(fromIdent.replace(/^game:/, ''));
    if (Number.isInteger(num) && num > 0) return num;
  }

  const fromId = target.id.match(/igdb-game-(\d+)$/i);
  if (fromId) return Number(fromId[1]);

  return null;
}

export const igdbEnrichmentAdapter: EnrichmentAdapter = {
  id: 'igdb',
  name: 'IGDB',
  categories: ['video-games'],

  isConfigured() {
    return Boolean(
      process.env.TWITCH_CLIENT_ID?.trim() && process.env.TWITCH_CLIENT_SECRET?.trim()
    );
  },

  async enrich(target: EnrichmentTarget): Promise<EnrichmentPatch | null> {
    if (!this.isConfigured()) return null;

    const clientId = (process.env.TWITCH_CLIENT_ID ?? '').trim();
    const accessToken = await getAccessToken();

    const igdbId = extractIgdbId(target);
    let game = igdbId ? await fetchIgdbGameById(clientId, accessToken, igdbId) : null;

    if (!game) {
      const searchQuery = cleanSearchTitle(target.name);
      const results = await searchIgdbGamesRaw(
        clientId,
        accessToken,
        searchQuery,
        target.useAi ? 6 : 3
      );
      if (target.useAi && results.length > 1) {
        const picked = await disambiguateCandidate({
          target,
          sourceName: 'IGDB',
          candidates: results
            .filter((g) => Boolean(g.id))
            .map((g) => ({
              id: String(g.id),
              title: g.name ?? 'Untitled',
              releaseYear: g.first_release_date
                ? new Date(g.first_release_date * 1000).getUTCFullYear()
                : null,
              detail: (g.platforms ?? []).map((p) => p.name).filter(Boolean).join(', '),
              summary: g.summary,
            })),
          provider: target.aiProvider,
        });
        game = picked?.candidateId
          ? results.find((g) => String(g.id) === picked.candidateId) ?? null
          : null;
      } else {
        game =
          results.find((g) => {
            if (!g.first_release_date) return false;
            const yr = new Date(g.first_release_date * 1000).getUTCFullYear();
            return yr === target.releaseYear;
          }) ??
          results[0] ??
          null;
      }
    }

    if (!game?.id) return null;

    const images: string[] = [];
    const cover = buildIgdbCoverUrl(game.cover?.image_id, 't_cover_big_2x');
    if (cover) images.push(cover);
    for (const art of (game.artworks ?? []).slice(0, 3)) {
      const url = buildIgdbCoverUrl(art.image_id, 't_screenshot_big');
      if (url) images.push(url);
    }
    for (const shot of (game.screenshots ?? []).slice(0, 3)) {
      const url = buildIgdbCoverUrl(shot.image_id, 't_screenshot_big');
      if (url) images.push(url);
    }

    const platforms = (game.platforms ?? [])
      .map((p) => p.name?.trim())
      .filter((n): n is string => Boolean(n));
    const alternativeNames = Array.from(
      new Set(
        (game.alternative_names ?? [])
          .map((a) => a.name?.trim())
          .filter((n): n is string => Boolean(n))
      )
    ).slice(0, 8);

    const identifiers: ItemIdentifier[] = [{ type: 'IGDB', value: `game:${game.id}` }];
    const variants = extractIgdbVariants(game.name?.trim() || target.name, game.release_dates);

    // Only bind IGDB's game-level cover directly to a variant when there is a single unambiguous platform.
    if (cover && platforms.length === 1 && variants.length === 1) {
      variants[0] = { ...variants[0], imageUrls: [cover] };
    }

    return {
      sourceId: 'igdb',
      sourceName: 'IGDB',
      description: game.summary?.trim() || undefined,
      attributes: {
        igdbId: game.id,
        platforms,
        alternativeNames,
      },
      identifiers,
      images,
      variants,
      relatedLinks: extractIgdbRelatedLinks(game),
    };
  },
};
