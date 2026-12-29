import 'dotenv/config';
import { config as loadDotenv } from 'dotenv';
loadDotenv({ path: '.env.local', override: true });

import { runEnrichment } from '@/lib/ingestion/enrichment/runner';
import type { EnrichmentSourceId } from '@/lib/ingestion/enrichment/types';

const VALID_SOURCES = new Set<EnrichmentSourceId>([
  'wikipedia',
  'tmdb',
  'igdb',
  'thegamesdb',
]);

function parseArg(prefix: string): string | undefined {
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const useAi = process.argv.includes('--use-ai');
  const aiProvider = parseArg('--provider=');
  const limitRaw = parseArg('--limit=');
  const limit = limitRaw ? Number(limitRaw) : undefined;
  const slug = parseArg('--slug=');
  const itemId = parseArg('--item-id=');
  const sourcesRaw = parseArg('--source=') ?? parseArg('--sources=');

  const sources = sourcesRaw
    ? sourcesRaw
        .split(',')
        .map((s) => s.trim().toLowerCase() as EnrichmentSourceId)
        .filter((s) => VALID_SOURCES.has(s))
    : undefined;

  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Configure .env.local before running ingest:enrich.');
    process.exit(1);
  }

  const result = await runEnrichment({
    dryRun,
    useAi,
    aiProvider,
    limit: limit && Number.isInteger(limit) ? limit : undefined,
    slug,
    itemIds: itemId ? [itemId] : undefined,
    sources,
  });

  console.log(
    JSON.stringify(
      {
        dryRun: result.dryRun,
        useAi: result.useAi,
        itemsScanned: result.itemsScanned,
        activeSources: result.activeSources,
        skippedSources: result.skippedSources,
        totals: {
          imagesAdded: result.summaries.reduce((s, r) => s + r.imagesAdded, 0),
          variantsAdded: result.summaries.reduce((s, r) => s + r.variantsAdded, 0),
          identifiersAdded: result.summaries.reduce((s, r) => s + r.identifiersAdded, 0),
          relationshipsAdded: result.summaries.reduce((s, r) => s + r.relationshipsAdded, 0),
          charactersLinked: result.summaries.reduce((s, r) => s + r.charactersLinked, 0),
          franchisesLinked: result.summaries.reduce((s, r) => s + r.franchisesLinked, 0),
          descriptionsUpdated: result.summaries.filter((r) => r.descriptionUpdated).length,
          aiEnhancedItems: result.summaries.filter((r) => r.aiUsed).length,
          errors: result.summaries.reduce((s, r) => s + r.errors.length, 0),
        },
        summaries: result.summaries,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
