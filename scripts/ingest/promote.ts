import { config } from 'dotenv';
import { buildPromotedItemDraft } from '@/lib/ingestion/promoter';
import { listSourceRecords, promoteSourceRecord } from '@/services/ingestion/ingestionService';

config({ path: '.env.local' });
config();

/**
 * Promotes reviewed/pending `source_records` rows into canonical catalogue tables.
 *
 * Usage:
 *   npm run ingest:promote -- --dry-run --source=Wikidata --limit=5
 *   npm run ingest:promote -- --id=<sourceRecordId>
 *   npm run ingest:promote -- --source=Wikidata --limit=5
 */
function readArg(prefix: string): string | undefined {
  const found = process.argv.find((arg) => arg.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1) : undefined;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const singleId = readArg('--id');
  const sourceName = readArg('--source') ?? 'Wikidata';
  const limitRaw = readArg('--limit');
  const limit = limitRaw ? Math.max(1, Math.min(100, Number(limitRaw) || 5)) : 5;

  if (singleId) {
    if (dryRun) {
      console.log(`Dry-run is for batch previews; omit --dry-run to promote ${singleId}.`);
      return;
    }
    const result = await promoteSourceRecord(singleId);
    console.log('Promote result:', result);
    return;
  }

  const pending = await listSourceRecords({
    status: 'pending_review',
    sourceName,
    limit,
  });

  if (pending.length === 0) {
    console.log(`No pending_review records found for source "${sourceName}".`);
    return;
  }

  console.log(
    `${dryRun ? 'Previewing' : 'Promoting'} ${pending.length} pending_review "${sourceName}" records...`
  );

  let promoted = 0;
  let skipped = 0;

  for (const record of pending) {
    const draft = buildPromotedItemDraft({
      sourceName: record.sourceName,
      externalId: record.externalId,
      rawPayload: record.rawPayload,
    });

    if (!draft) {
      console.log(`  [SKIP] ${record.id} (missing name in rawPayload)`);
      skipped += 1;
      continue;
    }

    if (dryRun) {
      const hasImg = draft.images.some((i) => i.url.startsWith('http'));
      console.log(
        `  [PREVIEW] ${record.externalId} -> ${draft.slug} | ${draft.category} | ${draft.manufacturerName} | ${hasImg ? 'real-img' : 'svg-fallback'}`
      );
      continue;
    }

    const res = await promoteSourceRecord(record.id);
    if (res.status === 'promoted') {
      console.log(`  [PROMOTED] ${res.slug} (${res.hasExternalImage ? 'real-img' : 'svg-fallback'})`);
      promoted += 1;
    } else {
      console.log(`  [SKIP] ${record.id}: ${res.status}`);
      skipped += 1;
    }
  }

  console.log('Summary:', { dryRun, scanned: pending.length, promoted, skipped });
}

main().catch((err) => {
  console.error('Promotion failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
