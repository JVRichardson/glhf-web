import crypto from 'node:crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  completedSales,
  franchises,
  getDb,
  itemFranchises,
  itemImages,
  items,
  itemVariants,
  manufacturers,
  marketEstimates,
  marketEstimateTiers,
  sourceRecords,
} from '@/db';
import { buildPromotedItemDraft } from '@/lib/ingestion/promoter';
import { computeMarketEstimateFromSales } from '@/lib/ingestion/valuation';
import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { CurrencyCode } from '@/types/collectibles';

function toNumericString(value: number): string {
  return value.toFixed(2);
}

export async function stageSourceRecords(records: IngestRecordInput[]) {
  const db = getDb();
  let staged = 0;
  let skippedApproved = 0;
  const ids: string[] = [];

  for (const record of records) {
    const existing = await db
      .select({ id: sourceRecords.id, reviewStatus: sourceRecords.reviewStatus })
      .from(sourceRecords)
      .where(
        and(
          eq(sourceRecords.sourceName, record.sourceName),
          eq(sourceRecords.externalId, record.externalId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      ids.push(current.id);
      if (current.reviewStatus === 'approved') {
        skippedApproved += 1;
        continue;
      }

      await db
        .update(sourceRecords)
        .set({
          externalUrl: record.externalUrl ?? null,
          rawPayload: record.rawPayload,
          verificationStatus: record.verificationStatus,
          isMockData: record.isMockData,
          fetchedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(sourceRecords.id, current.id));
      staged += 1;
      continue;
    }

    const id = `src-${crypto.randomUUID()}`;
    await db.insert(sourceRecords).values({
      id,
      sourceName: record.sourceName,
      sourceType: record.sourceType,
      externalId: record.externalId,
      externalUrl: record.externalUrl ?? null,
      rawPayload: record.rawPayload,
      verificationStatus: record.verificationStatus,
      reviewStatus: 'pending_review',
      isMockData: record.isMockData,
      fetchedAt: new Date(),
    });
    ids.push(id);
    staged += 1;
  }

  return { staged, skippedApproved, ids };
}

export async function listSourceRecords(options: {
  status: 'pending_review' | 'approved' | 'rejected';
  sourceName?: string;
  limit: number;
}) {
  const db = getDb();
  const whereClause = options.sourceName
    ? and(
        eq(sourceRecords.reviewStatus, options.status),
        eq(sourceRecords.sourceName, options.sourceName)
      )
    : eq(sourceRecords.reviewStatus, options.status);

  return db
    .select()
    .from(sourceRecords)
    .where(whereClause)
    .orderBy(desc(sourceRecords.fetchedAt))
    .limit(options.limit);
}

export async function reviewSourceRecord(
  sourceRecordId: string,
  decision: 'approve' | 'reject'
) {
  const db = getDb();
  const nextStatus = decision === 'approve' ? 'approved' : 'rejected';

  const updated = await db
    .update(sourceRecords)
    .set({
      reviewStatus: nextStatus,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(sourceRecords.id, sourceRecordId))
    .returning();

  return updated[0] ?? null;
}

/**
 * Promotes a staged `source_records` row into canonical catalogue tables:
 * `manufacturers` -> `items` -> `item_franchises` -> `item_images`,
 * and marks the source record `review_status = 'approved'`.
 */
export async function promoteSourceRecord(sourceRecordId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(sourceRecords)
    .where(eq(sourceRecords.id, sourceRecordId))
    .limit(1);

  if (rows.length === 0) {
    return { status: 'not_found' as const };
  }

  const record = rows[0];
  if (record.reviewStatus === 'rejected') {
    return { status: 'rejected' as const, sourceRecordId };
  }

  const draft = buildPromotedItemDraft({
    sourceName: record.sourceName,
    externalId: record.externalId,
    rawPayload: record.rawPayload,
  });

  if (!draft) {
    return { status: 'invalid_payload' as const, sourceRecordId };
  }

  // Resolve or create manufacturer idempotently by slug
  const existingMfr = await db
    .select({ id: manufacturers.id })
    .from(manufacturers)
    .where(eq(manufacturers.slug, draft.manufacturerSlug))
    .limit(1);

  let manufacturerId: string;
  if (existingMfr.length > 0) {
    manufacturerId = existingMfr[0].id;
  } else {
    manufacturerId = `mfr-${draft.manufacturerSlug}`;
    await db
      .insert(manufacturers)
      .values({
        id: manufacturerId,
        slug: draft.manufacturerSlug,
        name: draft.manufacturerName,
        country: 'International',
        isMockData: record.isMockData,
      })
      .onConflictDoNothing();
  }

  // Upsert canonical item idempotently by id
  await db
    .insert(items)
    .values({
      id: draft.itemId,
      slug: draft.slug,
      name: draft.name,
      description: draft.description,
      category: draft.category,
      subcategory: draft.subcategory,
      manufacturerId,
      releaseYear: draft.releaseYear,
      region: draft.region,
      categoryAttributes: draft.categoryAttributes,
      sourceRecordId: record.id,
      verificationStatus: record.verificationStatus,
      isMockData: record.isMockData,
    })
    .onConflictDoUpdate({
      target: items.id,
      set: {
        name: draft.name,
        description: draft.description,
        category: draft.category,
        subcategory: draft.subcategory,
        manufacturerId,
        releaseYear: draft.releaseYear,
        region: draft.region,
        categoryAttributes: draft.categoryAttributes,
        sourceRecordId: record.id,
        verificationStatus: record.verificationStatus,
        isMockData: record.isMockData,
        updatedAt: new Date(),
      },
    });

  // Link franchise if slug exists
  let linkedFranchise = false;
  if (draft.franchiseSlug) {
    const frRows = await db
      .select({ id: franchises.id })
      .from(franchises)
      .where(eq(franchises.slug, draft.franchiseSlug))
      .limit(1);
    if (frRows.length > 0) {
      await db
        .insert(itemFranchises)
        .values({ itemId: draft.itemId, franchiseId: frRows[0].id })
        .onConflictDoNothing();
      linkedFranchise = true;
    }
  }

  // Sync primary + fallback images cleanly
  await db.delete(itemImages).where(eq(itemImages.itemId, draft.itemId));
  for (const img of draft.images) {
    await db.insert(itemImages).values({
      id: `${draft.itemId}-img-${img.sortOrder}`,
      itemId: draft.itemId,
      url: img.url,
      altText: img.altText,
      sortOrder: img.sortOrder,
      isPrimary: img.isPrimary,
      sourceRecordId: record.id,
    });
  }

  // Upsert default variant with barcode / UPC / EAN / ACN / SKU when provided
  if (draft.skuOrBarcode || draft.identifiers.length > 0) {
    const variantId = `${draft.itemId}-default`;
    await db
      .insert(itemVariants)
      .values({
        id: variantId,
        itemId: draft.itemId,
        slug: `${draft.slug}-default`,
        variantName: `${draft.name} (Standard)`,
        region: draft.region,
        skuOrBarcode: draft.skuOrBarcode,
        releaseYear: draft.releaseYear,
        variantAttributes: { identifiers: draft.identifiers },
        isDefault: true,
      })
      .onConflictDoUpdate({
        target: itemVariants.id,
        set: {
          skuOrBarcode: draft.skuOrBarcode,
          variantAttributes: { identifiers: draft.identifiers },
          updatedAt: new Date(),
        },
      });
  }

  // Mark source record approved
  await db
    .update(sourceRecords)
    .set({
      reviewStatus: 'approved',
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(sourceRecords.id, record.id));

  return {
    status: 'promoted' as const,
    sourceRecordId: record.id,
    itemId: draft.itemId,
    slug: draft.slug,
    name: draft.name,
    manufacturerId,
    linkedFranchise,
    imageCount: draft.images.length,
    hasExternalImage: draft.images.some((img) => img.url.startsWith('http')),
  };
}

/**
 * Recomputes `market_estimates` and `market_estimate_tiers` strictly from `completed_sales`.
 * Active asking prices in `product_listings` are NEVER queried or included.
 */
export async function recomputeMarketEstimates(options: {
  itemIds?: string[];
  currency: CurrencyCode;
  windowDays: number;
}) {
  const db = getDb();
  const targetItems =
    options.itemIds && options.itemIds.length > 0
      ? await db.select({ id: items.id }).from(items).where(inArray(items.id, options.itemIds))
      : await db.select({ id: items.id }).from(items);

  let updatedCount = 0;
  let skippedNoSales = 0;
  let outliersFlagged = 0;

  for (const { id: itemId } of targetItems) {
    const saleRows = await db
      .select()
      .from(completedSales)
      .where(and(eq(completedSales.itemId, itemId), eq(completedSales.currency, options.currency)));

    const computed = computeMarketEstimateFromSales(
      saleRows.map((row) => ({
        id: row.id,
        soldPrice: Number(row.soldPrice),
        currency: row.currency,
        condition: row.condition,
        completeness: row.completeness,
        soldDate: row.soldDate,
        isMockData: row.isMockData,
      })),
      { currency: options.currency, windowDays: options.windowDays }
    );

    if (!computed) {
      skippedNoSales += 1;
      continue;
    }

    // Update outlier flags deterministically
    const outlierSet = new Set(computed.outlierIds);
    for (const row of saleRows) {
      const shouldBeOutlier = outlierSet.has(row.id);
      if (row.isOutlier !== shouldBeOutlier) {
        await db
          .update(completedSales)
          .set({ isOutlier: shouldBeOutlier })
          .where(eq(completedSales.id, row.id));
      }
      if (shouldBeOutlier) outliersFlagged += 1;
    }

    const estId = `est-${itemId}-${options.currency.toLowerCase()}`;
    await db
      .insert(marketEstimates)
      .values({
        id: estId,
        itemId,
        currency: computed.currency,
        condition: computed.condition,
        completeness: computed.completeness,
        estimatedLow: toNumericString(computed.estimatedLow),
        estimatedMedian: toNumericString(computed.estimatedMedian),
        estimatedHigh: toNumericString(computed.estimatedHigh),
        comparableSalesCount: computed.comparableSalesCount,
        calculationMethod: computed.calculationMethod,
        isMockData: computed.hasOnlyMockSales,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: marketEstimates.id,
        set: {
          condition: computed.condition,
          completeness: computed.completeness,
          estimatedLow: toNumericString(computed.estimatedLow),
          estimatedMedian: toNumericString(computed.estimatedMedian),
          estimatedHigh: toNumericString(computed.estimatedHigh),
          comparableSalesCount: computed.comparableSalesCount,
          calculationMethod: computed.calculationMethod,
          isMockData: computed.hasOnlyMockSales,
          updatedAt: new Date(),
        },
      });

    // Replace tiers cleanly for this estimate
    await db
      .delete(marketEstimateTiers)
      .where(eq(marketEstimateTiers.marketEstimateId, estId));

    for (const [idx, tier] of computed.tiers.entries()) {
      const tierSlug = tier.tierLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      await db.insert(marketEstimateTiers).values({
        id: `${estId}-${tierSlug}-${idx}`,
        marketEstimateId: estId,
        tierLabel: tier.tierLabel,
        completenessNote: tier.completenessNote,
        estimatedMedian: toNumericString(tier.estimatedMedian),
        sampleCount: tier.sampleCount,
        sortOrder: idx,
      });
    }

    updatedCount += 1;
  }

  return {
    itemsScanned: targetItems.length,
    updatedEstimates: updatedCount,
    skippedNoSales,
    outliersFlagged,
  };
}
