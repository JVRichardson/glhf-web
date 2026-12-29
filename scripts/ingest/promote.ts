import { config } from 'dotenv';
import { buildPromotedListingDraft } from '@/lib/ingestion/listingPromoter';
import { buildPromotedItemDraft } from '@/lib/ingestion/promoter';
import {
  listSourceRecords,
  promoteListingRecord,
  promoteSourceRecord,
} from '@/services/ingestion/ingestionService';

config({ path: '.env.local' });
config();

/**
 * Promotes staged `source_records` rows into canonical `items` or active `product_listings`.
 *
 * Usage:
 *   npm run ingest:promote -- --dry-run --source=Wikidata --limit=5
 *   npm run ingest:promote -- --source=IGDB --limit=10
 *   npm run ingest:promote -- --kind=listing --source="eBay Australia (Browse API)" --limit=10
 *   npm run ingest:promote -- --kind=listing --id=<sourceRecordId> --item-id=<canonicalItemId>
 */
function readArg(prefix: string): string | undefined {
  const found = process.argv.find((arg) => arg.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1) : undefined;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const kind = readArg('--kind') === 'listing' ? 'listing' : 'item';
  const singleId = readArg('--id');
  const itemIdOverride = readArg('--item-id');
  const sourceName =
    readArg('--source') ?? (kind === 'listing' ? 'eBay Australia (Browse API)' : 'Wikidata');
  const limitRaw = readArg('--limit');
  const limit = limitRaw ? Math.max(1, Math.min(100, Number(limitRaw) || 5)) : 5;
  const includeApproved = process.argv.includes('--include-approved');

  if (singleId) {
    if (dryRun) {
      console.log(`Dry-run is for batch previews; omit --dry-run to promote ${singleId}.`);
      return;
    }
    const result =
      kind === 'listing'
        ? await promoteListingRecord(singleId, { itemId: itemIdOverride })
        : await promoteSourceRecord(singleId);
    console.log('Promote result:', result);
    return;
  }

  const records = await listSourceRecords({
    status: includeApproved ? 'approved' : 'pending_review',
    sourceName,
    limit,
  });

  if (records.length === 0) {
    console.log(
      `No ${includeApproved ? 'approved' : 'pending_review'} records found for source "${sourceName}".`
    );
    return;
  }

  console.log(
    `${dryRun ? 'Previewing' : 'Promoting'} ${records.length} "${sourceName}" ${kind} records...`
  );

  let promoted = 0;
  let skipped = 0;

  for (const record of records) {
    if (kind === 'listing') {
      const draft = buildPromotedListingDraft({
        externalId: record.externalId,
        externalUrl: record.externalUrl,
        rawPayload: record.rawPayload,
      });

      if (!draft) {
        console.log(`  [SKIP] ${record.id} (not a valid listing payload)`);
        skipped += 1;
        continue;
      }

      if (dryRun) {
        console.log(
          `  [PREVIEW LISTING] ${draft.externalListingId} | ${draft.currency} ${draft.askingPrice.toFixed(2)} | ${draft.title}`
        );
        continue;
      }

      const res = await promoteListingRecord(record.id, { itemId: itemIdOverride });
      if (res.status === 'promoted') {
        console.log(
          `  [PROMOTED LISTING] ${res.listingId} -> ${res.itemId} (${res.matchMethod}:${res.matchScore}, obs=${res.observationRecorded})`
        );
        promoted += 1;
      } else {
        console.log(`  [SKIP] ${record.id}: ${res.status}`);
        skipped += 1;
      }
      continue;
    }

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
        `  [PREVIEW] ${record.externalId} -> ${draft.slug} | hub:${draft.franchiseSlug ?? 'none'} | ${hasImg ? 'real-img' : 'svg-fallback'}`
      );
      continue;
    }

    const res = await promoteSourceRecord(record.id);
    if (res.status === 'promoted') {
      console.log(
        `  [PROMOTED] ${res.slug} | hub:${draft.franchiseSlug ?? 'none'}${res.createdFranchise ? ' (NEW)' : ''} (${res.hasExternalImage ? 'real-img' : 'svg-fallback'})`
      );
      promoted += 1;
    } else {
      console.log(`  [SKIP] ${record.id}: ${res.status}`);
      skipped += 1;
    }
  }

  console.log('Summary:', { dryRun, kind, scanned: records.length, promoted, skipped });
}

main().catch((err) => {
  console.error('Promotion failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
