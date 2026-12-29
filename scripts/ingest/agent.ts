import { config } from 'dotenv';
import { executeDiscoveryPlan, generateDiscoveryPlan } from '@/lib/ingestion/agent';

config({ path: '.env.local' });
config();

/**
 * AI-assisted discovery CLI: turns a natural-language prompt into verified queries
 * across our isolated ingestion channels (`igdb`, `tmdb`, `wikidata`, `ebay-au`)
 * and stages real results into Neon `source_records` (`pending_review`).
 *
 * Usage:
 *   npm run ingest:agent -- --prompt="90s Capcom fighting games and films" --plan-only
 *   npm run ingest:agent -- --prompt="Classic Aliens movies and games" --dry-run
 *   npm run ingest:agent -- --prompt="Retro Terminator 2 games and movies" --max-queries=4
 */
function readArg(prefix: string): string | undefined {
  const found = process.argv.find((arg) => arg.startsWith(`${prefix}=`));
  return found ? found.slice(prefix.length + 1) : undefined;
}

async function main() {
  const prompt = readArg('--prompt');
  if (!prompt || prompt.trim().length === 0) {
    console.error(
      'Missing --prompt="...". Example: npm run ingest:agent -- --prompt="90s Capcom arcade games" --dry-run'
    );
    process.exit(1);
  }

  const planOnly = process.argv.includes('--plan-only');
  const dryRun = process.argv.includes('--dry-run');
  const provider = readArg('--provider');
  const maxQueriesRaw = readArg('--max-queries');
  const maxQueries = maxQueriesRaw ? Number(maxQueriesRaw) : 6;

  console.log(`Planning discovery queries for prompt: "${prompt}"...`);
  const { provider: usedProvider, plan } = await generateDiscoveryPlan(prompt, {
    provider,
    maxQueries: Number.isFinite(maxQueries) ? maxQueries : 6,
  });

  console.log(`\nProvider: ${usedProvider}`);
  console.log(`Plan summary: ${plan.summary}`);
  console.log(`Planned queries (${plan.queries.length}):`);
  for (const [idx, q] of plan.queries.entries()) {
    const target = q.query ?? q.franchiseSlug ?? '(default)';
    console.log(
      `  ${idx + 1}. [${q.channel}] "${target}" (limit=${q.limit})${q.reason ? ` — ${q.reason}` : ''}`
    );
  }

  if (planOnly) return;

  console.log(`\nExecuting plan (${dryRun ? 'DRY RUN' : 'STAGE TO NEON source_records'})...`);
  const result = await executeDiscoveryPlan(plan, { dryRun });

  let totalFetched = 0;
  let totalStaged = 0;
  for (const run of result.executed) {
    totalFetched += run.fetched;
    totalStaged += run.staged;
    console.log(
      `  [OK] ${run.channelId}: fetched=${run.fetched}, unique=${run.unique}, staged=${run.staged}, skippedApproved=${run.skippedApproved}`
    );
    if (dryRun) {
      for (const rec of run.preview.slice(0, 3)) {
        const imgTag = rec.rawPayload.imageUrl
          ? ` | img:${String(rec.rawPayload.imageKind ?? 'yes')}`
          : '';
        console.log(`       - ${rec.externalId} | ${String(rec.rawPayload.name ?? '')}${imgTag}`);
      }
    }
  }

  for (const s of result.skipped) {
    console.log(`  [SKIP] ${s.planned.channel}: ${s.reason}`);
  }
  for (const e of result.errors) {
    console.warn(`  [ERR] ${e.planned.channel}: ${e.message}`);
  }

  console.log('\nDone:', {
    dryRun,
    runs: result.executed.length,
    totalFetched,
    totalStaged,
    skipped: result.skipped.length,
    errors: result.errors.length,
  });

  if (!dryRun && totalStaged > 0) {
    console.log(
      '\nReview/promote staged items with:\n  npm run ingest:promote -- --dry-run --source=IGDB --limit=10\n  npm run ingest:promote -- --dry-run --source=TMDB --limit=10'
    );
  }
}

main().catch((err) => {
  console.error('AI discovery agent failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
