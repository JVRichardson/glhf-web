import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

/**
 * IGDB (Twitch) channel adapter for video games, arcade releases, platforms, and covers.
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

  async fetchRecords(_options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `IGDB channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    throw new Error(
      'IGDB connector fetch logic is not implemented yet. Add OAuth2 token exchange and /v4/games query inside src/lib/ingestion/channels/igdb.ts.'
    );
  },
};
