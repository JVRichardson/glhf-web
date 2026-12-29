import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

/**
 * eBay Australia Browse API channel adapter.
 * IMPORTANT: Browse API returns ACTIVE asking listings ONLY (`product_listings` + `price_observations`).
 * It never returns completed/sold items (`completed_sales`).
 */
export const ebayAuChannel: SourceChannel = {
  id: 'ebay-au',
  name: 'eBay Australia (Browse API)',
  sourceType: 'affiliate_feed',
  dataKind: 'listings',
  license: 'eBay Developers Program / eBay Partner Network',
  commercialSafe: true,
  categories: [
    'video-games',
    'toys-figures',
    'movies-tv',
    'gaming-hardware',
    'other-collectibles',
  ],

  checkConfig() {
    const missingEnvVars: string[] = [];
    if (!process.env.EBAY_CLIENT_ID) missingEnvVars.push('EBAY_CLIENT_ID');
    if (!process.env.EBAY_CLIENT_SECRET) missingEnvVars.push('EBAY_CLIENT_SECRET');

    return {
      ready: missingEnvVars.length === 0,
      missingEnvVars,
      note: 'Active EBAY_AU asking listings only. Never write Browse API prices into completed_sales.',
    };
  },

  async fetchRecords(_options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    const config = this.checkConfig();
    if (!config.ready) {
      throw new Error(
        `eBay AU channel is missing environment variables: ${config.missingEnvVars.join(', ')}`
      );
    }

    throw new Error(
      'eBay Browse API connector fetch logic is not implemented yet. Add OAuth token exchange and X-EBAY-C-MARKETPLACE-ID=EBAY_AU item_summary query inside src/lib/ingestion/channels/ebayAu.ts.'
    );
  },
};
