import {
  collectTmdbGalleryImages,
  extractTmdbReleaseVariants,
  fetchTmdbMovieDetail,
  fetchTmdbTvDetail,
  pickBestYouTubeTrailer,
  searchTmdbMoviesRaw,
  searchTmdbTvRaw,
  buildTmdbImageUrl,
} from '@/lib/ingestion/channels/tmdb';
import { disambiguateCandidate } from '@/lib/ingestion/enrichment/aiEnricher';
import { cleanSearchTitle } from '@/lib/ingestion/enrichment/merge';
import type {
  EnrichmentAdapter,
  EnrichmentPatch,
  EnrichmentTarget,
} from '@/lib/ingestion/enrichment/types';
import type { ItemIdentifier } from '@/types/collectibles';

function extractNumericId(target: EnrichmentTarget, attrKey: string, idType: 'TMDB'): number | null {
  const fromAttr = Number(target.categoryAttributes[attrKey]);
  if (Number.isInteger(fromAttr) && fromAttr > 0) return fromAttr;

  const fromIdent = target.existingIdentifiers.find((i) => i.type === idType)?.value;
  if (fromIdent) {
    const num = Number(fromIdent.replace(/^(movie|tv):/, ''));
    if (Number.isInteger(num) && num > 0) return num;
  }

  const fromSlug = target.id.match(/(?:movie|tv)-(\d+)$/i);
  if (fromSlug) return Number(fromSlug[1]);

  return null;
}

export const tmdbEnrichmentAdapter: EnrichmentAdapter = {
  id: 'tmdb',
  name: 'TMDB',
  categories: ['movies-tv'],

  isConfigured() {
    return Boolean(process.env.TMDB_API_KEY?.trim());
  },

  async enrich(target: EnrichmentTarget): Promise<EnrichmentPatch | null> {
    if (!this.isConfigured()) return null;

    const isTv =
      target.categoryAttributes.mediaType === 'tv' ||
      target.id.includes('-tv-') ||
      target.name.toLowerCase().includes('series');

    let tmdbId = extractNumericId(target, 'tmdbId', 'TMDB');
    let foundTv = isTv;

    if (!tmdbId) {
      const searchQuery = cleanSearchTitle(target.name);
      if (isTv) {
        const tvResults = await searchTmdbTvRaw(searchQuery, target.useAi ? 5 : 2);
        if (target.useAi && tvResults.length > 1) {
          const picked = await disambiguateCandidate({
            target,
            sourceName: 'TMDB TV',
            candidates: tvResults
              .filter((r) => Boolean(r.id))
              .map((r) => ({
                id: String(r.id),
                title: r.name ?? r.original_name ?? 'Untitled',
                releaseYear: r.first_air_date ? Number(r.first_air_date.slice(0, 4)) : null,
                summary: r.overview,
                detail: 'TV Series',
              })),
            provider: target.aiProvider,
          });
          if (picked?.candidateId) {
            tmdbId = Number(picked.candidateId);
            foundTv = true;
          }
        } else {
          const match =
            tvResults.find((r) => r.first_air_date?.startsWith(String(target.releaseYear))) ??
            tvResults[0];
          if (match?.id) {
            tmdbId = match.id;
            foundTv = true;
          }
        }
      } else {
        const movieResults = await searchTmdbMoviesRaw(searchQuery, target.useAi ? 5 : 3);
        if (target.useAi && movieResults.length > 1) {
          const picked = await disambiguateCandidate({
            target,
            sourceName: 'TMDB Movie',
            candidates: movieResults
              .filter((r) => Boolean(r.id))
              .map((r) => ({
                id: String(r.id),
                title: r.title ?? r.original_title ?? 'Untitled',
                releaseYear: r.release_date ? Number(r.release_date.slice(0, 4)) : null,
                summary: r.overview,
                detail: 'Movie',
              })),
            provider: target.aiProvider,
          });
          if (picked?.candidateId) {
            tmdbId = Number(picked.candidateId);
            foundTv = false;
          }
        } else {
          const match =
            movieResults.find((r) => r.release_date?.startsWith(String(target.releaseYear))) ??
            movieResults[0];
          if (match?.id) {
            tmdbId = match.id;
            foundTv = false;
          }
        }
      }
    }

    if (!tmdbId) return null;

    if (foundTv) {
      const detail = await fetchTmdbTvDetail(tmdbId);
      if (!detail) return null;

      const identifiers: ItemIdentifier[] = [{ type: 'TMDB', value: `tv:${tmdbId}` }];
      if (detail.external_ids?.imdb_id) {
        identifiers.push({ type: 'IMDB', value: detail.external_ids.imdb_id });
      }
      if (detail.external_ids?.wikidata_id) {
        identifiers.push({ type: 'WIKIDATA', value: detail.external_ids.wikidata_id });
      }

      const auCert =
        detail.content_ratings?.results?.find((r) => r.iso_3166_1 === 'AU')?.rating?.trim() ??
        undefined;
      const images = collectTmdbGalleryImages(
        buildTmdbImageUrl(detail.poster_path, 'w780'),
        buildTmdbImageUrl(detail.backdrop_path, 'w1280'),
        detail
      );

      const trailer = pickBestYouTubeTrailer(detail.videos?.results);

      return {
        sourceId: 'tmdb',
        sourceName: 'TMDB',
        description: detail.overview?.trim() || undefined,
        attributes: {
          tmdbId,
          mediaType: 'tv',
          imdbId: detail.external_ids?.imdb_id ?? undefined,
          wikidataQid: detail.external_ids?.wikidata_id ?? undefined,
          auCertification: auCert,
          seasons: detail.number_of_seasons ?? undefined,
          episodes: detail.number_of_episodes ?? undefined,
          trailerYouTubeKey: trailer?.key ?? undefined,
          trailerTitle: trailer?.name ?? undefined,
          trailerUrl: trailer?.url ?? undefined,
        },
        identifiers,
        images,
      };
    }

    const detail = await fetchTmdbMovieDetail(tmdbId);
    if (!detail) return null;

    const identifiers: ItemIdentifier[] = [{ type: 'TMDB', value: `movie:${tmdbId}` }];
    if (detail.external_ids?.imdb_id) {
      identifiers.push({ type: 'IMDB', value: detail.external_ids.imdb_id });
    }
    if (detail.external_ids?.wikidata_id) {
      identifiers.push({ type: 'WIKIDATA', value: detail.external_ids.wikidata_id });
    }

    const { variants, auCertification } = extractTmdbReleaseVariants(
      detail.title?.trim() || target.name,
      detail
    );
    const alternativeNames = Array.from(
      new Set(
        (detail.alternative_titles?.titles ?? [])
          .filter((t) => t.title?.trim())
          .map((t) => t.title!.trim())
      )
    ).slice(0, 6);
    const images = collectTmdbGalleryImages(
      buildTmdbImageUrl(detail.poster_path, 'w780'),
      buildTmdbImageUrl(detail.backdrop_path, 'w1280'),
      detail
    );

    const trailer = pickBestYouTubeTrailer(detail.videos?.results);

    return {
      sourceId: 'tmdb',
      sourceName: 'TMDB',
      description: detail.overview?.trim() || undefined,
      attributes: {
        tmdbId,
        mediaType: 'movie',
        imdbId: detail.external_ids?.imdb_id ?? undefined,
        wikidataQid: detail.external_ids?.wikidata_id ?? undefined,
        runtimeMinutes: detail.runtime ?? undefined,
        auCertification: auCertification ?? undefined,
        trailerYouTubeKey: trailer?.key ?? undefined,
        trailerTitle: trailer?.name ?? undefined,
        trailerUrl: trailer?.url ?? undefined,
        alternativeNames,
      },
      identifiers,
      images,
      variants,
    };
  },
};
