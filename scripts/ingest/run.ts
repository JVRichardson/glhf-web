import { config } from 'dotenv';
import { listChannels } from '@/lib/ingestion/registry';
import { runIngestionChannel } from '@/lib/ingestion/runner';

config({ path: '.env.local' });
config();

/**
 * Generic CLI entry point for all isolated ingestion channels.
 *
 * Usage:
 *   npm run ingest -- --list
 *   npm run ingest -- --channel=wikidata --dry-run --limit=5
 *   npm run ingest -- --channel=wikidata --franchise=alien-vs-predator,star-wars
 *   npm run ingest -- --channel=csv --csv=./imports/au-arcade-sales.csv --dry-run
 */
function readArg(prefix: string): string | undefined {
  const found = process.argv.find((arg) => arg.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1) : undefined;
}

async function main() {
  if (process.argv.includes('--list')) {
    console.log('Registered ingestion channels:');
    for (const channel of listChannels()) {
      const status = channel.checkConfig();
      const readyLabel = status.ready ? 'READY' : `NEEDS ${status.missingEnvVars.join(', ')}`;
      const commercialLabel = channel.commercialSafe ? 'commercial-safe' : 'non-commercial free tier';
      console.log(
        `  - ${channel.id.padEnd(10)} | ${channel.dataKind.padEnd(9)} | ${commercialLabel.padEnd(24)} | ${readyLabel}`
      );
      if (status.note) {
        console.log(`      ${status.note}`);
      }
    }
    return;
  }

  const channelId = readArg('--channel');
  if (!channelId) {
    console.error('Missing --channel=<id>. Run `npm run ingest -- --list` to see available channels.');
    process.exit(1);
  }

  const dryRun = process.argv.includes('--dry-run');
  const limitRaw = readArg('--limit');
  const limit = limitRaw ? Number(limitRaw) : undefined;
  const franchiseArg = readArg('--franchise');
  const franchiseSlugs = franchiseArg
    ? franchiseArg.split(',').map((s) => s.trim()).filter(Boolean)
    : undefined;
  const query = readArg('--query');
  const csvPath = readArg('--csv');

  console.log(`Running ingestion channel "${channelId}" (${dryRun ? 'DRY RUN' : 'STAGE TO NEON'})...`);

  const summary = await runIngestionChannel({
    channelId,
    dryRun,
    limit: limit && Number.isFinite(limit) ? limit : undefined,
    franchiseSlugs,
    query,
    csvPath,
  });

  console.log('Summary:', {
    channel: summary.channelId,
    dryRun: summary.dryRun,
    fetched: summary.fetched,
    unique: summary.unique,
    staged: summary.staged,
    skippedApproved: summary.skippedApproved,
  });

  if (summary.dryRun && summary.preview.length > 0) {
    console.log('\nPreview:');
    for (const record of summary.preview) {
      const imgTag = record.rawPayload.imageUrl
        ? ` | img:${String(record.rawPayload.imageKind ?? 'yes')}`
        : ' | no-img';
      const priceTag =
        typeof record.rawPayload.askingPrice === 'number'
          ? ` | ${String(record.rawPayload.currency ?? 'AUD')} ${record.rawPayload.askingPrice.toFixed(2)}`
          : '';
      console.log(
        `  - [${record.sourceName}] ${record.externalId} | ${String(record.rawPayload.name ?? '')}${priceTag}${imgTag}`
      );
    }
    if (summary.unique > summary.preview.length) {
      console.log(`  ...and ${summary.unique - summary.preview.length} more.`);
    }
  }
}

main().catch((err) => {
  console.error('Ingestion failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
