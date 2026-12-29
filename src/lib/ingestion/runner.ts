import { getChannel, getChannelIds } from '@/lib/ingestion/registry';
import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions } from '@/lib/ingestion/types';
import { stageSourceRecords } from '@/services/ingestion/ingestionService';

export interface RunChannelOptions extends ChannelFetchOptions {
  channelId: string;
  dryRun?: boolean;
}

export interface RunChannelSummary {
  channelId: string;
  channelName: string;
  dryRun: boolean;
  fetched: number;
  unique: number;
  staged: number;
  skippedApproved: number;
  preview: IngestRecordInput[];
}

function deduplicateRecords(records: IngestRecordInput[]): IngestRecordInput[] {
  const unique = new Map<string, IngestRecordInput>();
  for (const record of records) {
    const key = `${record.sourceName}:::${record.externalId}`;
    if (!unique.has(key)) {
      unique.set(key, record);
    }
  }
  return Array.from(unique.values());
}

/**
 * Shared execution harness for any registered ingestion channel.
 * Channel-specific fetching and parsing stay strictly inside `src/lib/ingestion/channels/*`.
 */
export async function runIngestionChannel(
  options: RunChannelOptions
): Promise<RunChannelSummary> {
  const channel = getChannel(options.channelId);
  if (!channel) {
    throw new Error(
      `Unknown ingestion channel "${options.channelId}". Available channels: ${getChannelIds().join(', ')}`
    );
  }

  const config = channel.checkConfig();
  if (!config.ready) {
    throw new Error(
      `Channel "${channel.id}" is not configured. Missing env vars: ${config.missingEnvVars.join(', ')}. ${config.note ?? ''}`.trim()
    );
  }

  const rawRecords = await channel.fetchRecords({
    limit: options.limit,
    franchiseSlugs: options.franchiseSlugs,
    query: options.query,
    csvPath: options.csvPath,
  });

  const uniqueRecords = deduplicateRecords(rawRecords);

  if (options.dryRun) {
    return {
      channelId: channel.id,
      channelName: channel.name,
      dryRun: true,
      fetched: rawRecords.length,
      unique: uniqueRecords.length,
      staged: 0,
      skippedApproved: 0,
      preview: uniqueRecords.slice(0, 10),
    };
  }

  if (uniqueRecords.length === 0) {
    return {
      channelId: channel.id,
      channelName: channel.name,
      dryRun: false,
      fetched: 0,
      unique: 0,
      staged: 0,
      skippedApproved: 0,
      preview: [],
    };
  }

  const result = await stageSourceRecords(uniqueRecords);

  return {
    channelId: channel.id,
    channelName: channel.name,
    dryRun: false,
    fetched: rawRecords.length,
    unique: uniqueRecords.length,
    staged: result.staged,
    skippedApproved: result.skippedApproved,
    preview: [],
  };
}
