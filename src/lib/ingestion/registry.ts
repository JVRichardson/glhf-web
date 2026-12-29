import { csvChannel } from '@/lib/ingestion/channels/csv';
import { ebayAuChannel } from '@/lib/ingestion/channels/ebayAu';
import { igdbChannel } from '@/lib/ingestion/channels/igdb';
import { theGamesDbChannel } from '@/lib/ingestion/channels/theGamesDb';
import { tmdbChannel } from '@/lib/ingestion/channels/tmdb';
import { wikidataChannel } from '@/lib/ingestion/channels/wikidata';
import { wikipediaChannel } from '@/lib/ingestion/channels/wikipedia';
import type { ChannelId, SourceChannel } from '@/lib/ingestion/types';

const CHANNEL_REGISTRY: Readonly<Record<ChannelId, SourceChannel>> = {
  wikidata: wikidataChannel,
  wikipedia: wikipediaChannel,
  igdb: igdbChannel,
  thegamesdb: theGamesDbChannel,
  tmdb: tmdbChannel,
  'ebay-au': ebayAuChannel,
  csv: csvChannel,
};

export function getChannelIds(): ChannelId[] {
  return Object.keys(CHANNEL_REGISTRY) as ChannelId[];
}

export function listChannels(): SourceChannel[] {
  return Object.values(CHANNEL_REGISTRY);
}

export function getChannel(id: string): SourceChannel | null {
  return (CHANNEL_REGISTRY as Record<string, SourceChannel>)[id] ?? null;
}
