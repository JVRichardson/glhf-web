import { config } from 'dotenv';
import { runIngestionChannel } from '@/lib/ingestion/runner';

config({ path: '.env.local' });
config();

/**
 * Convenience wrapper for the isolated Wikidata CC0 channel (`src/lib/ingestion/channels/wikidata.ts`).
 */
async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const limitArg = process.argv.find((arg) => arg.startsWith('--limit='));
  const limit = limitArg ? Number(limitArg.split('=')[1]) : undefined;

  const summary = await runIngestionChannel({
    channelId: 'wikidata',
    dryRun,
    limit: limit && Number.isFinite(limit) ? limit : undefined,
  });

  console.log('Summary:', {
    channel: summary.channelId,
    dryRun: summary.dryRun,
    fetched: summary.fetched,
    unique: summary.unique,
    staged: summary.staged,
    skippedApproved: summary.skippedApproved,
  });
}

main().catch((err) => {
  console.error('Wikidata ingestion failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
