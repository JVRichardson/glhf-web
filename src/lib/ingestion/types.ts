import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { CategorySlug } from '@/types/collectibles';

export type ChannelId =
  | 'wikidata'
  | 'wikipedia'
  | 'igdb'
  | 'thegamesdb'
  | 'tmdb'
  | 'ebay-au'
  | 'csv';

export type ChannelDataKind = 'reference' | 'listings' | 'sales' | 'mixed';

export interface ChannelConfigStatus {
  ready: boolean;
  missingEnvVars: string[];
  note?: string;
}

export interface ChannelFetchOptions {
  limit?: number;
  franchiseSlugs?: string[];
  query?: string;
  csvPath?: string;
}

/**
 * Isolated adapter contract implemented by every ingestion source ("channel").
 * Adding a new external source means adding one file under `src/lib/ingestion/channels/`
 * and registering it in `src/lib/ingestion/registry.ts`.
 */
export interface SourceChannel {
  readonly id: ChannelId;
  readonly name: string;
  readonly sourceType: 'api' | 'manual' | 'affiliate_feed';
  readonly dataKind: ChannelDataKind;
  readonly license: string;
  readonly commercialSafe: boolean;
  readonly categories: readonly CategorySlug[];
  checkConfig(): ChannelConfigStatus;
  fetchRecords(options?: ChannelFetchOptions): Promise<IngestRecordInput[]>;
}
