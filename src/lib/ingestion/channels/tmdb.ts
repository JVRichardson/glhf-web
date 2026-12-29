import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

/**
 * The Movie Database (TMDB) channel adapter for films, TV series, cast, and posters.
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
      note: 'Commercial use requires a written license from sales@themoviedb.org.',
    };
  },

  async fetchRecords(_options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `TMDB channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    throw new Error(
      'TMDB connector fetch logic is not implemented yet. Add /3/search/movie and /3/movie/{id} queries inside src/lib/ingestion/channels/tmdb.ts.'
    );
  },
};
