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
  priceObservations,
  productListings,
  retailers,
  sourceRecords,
} from '@/db';
import {
  buildPromotedListingDraft,
  matchItemIdByTitleOrBarcode,
} from '@/lib/ingestion/listingPromoter';
import { buildPromotedItemDraft, slugify } from '@/lib/ingestion/promoter';
import {
  computeMarketEstimateFromSales,
  hasListingSnapshotChanged,
} from '@/lib/ingestion/valuation';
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

  // Resolve or auto-create franchise hub idempotently by slug
  let linkedFranchise = false;
  let createdFranchise = false;
  if (draft.franchiseSlug && draft.franchiseName) {
    const frRows = await db
      .select({ id: franchises.id })
      .from(franchises)
      .where(eq(franchises.slug, draft.franchiseSlug))
      .limit(1);

    let franchiseId: string;
    if (frRows.length > 0) {
      franchiseId = frRows[0].id;
    } else {
      franchiseId = `fr-${draft.franchiseSlug}`;
      await db
        .insert(franchises)
        .values({
          id: franchiseId,
          slug: draft.franchiseSlug,
          name: draft.franchiseName,
          description: `Cross-category collectibles hub for the ${draft.franchiseName} universe.`,
          isMockData: record.isMockData,
        })
        .onConflictDoNothing();
      createdFranchise = true;
    }

    await db
      .insert(itemFranchises)
      .values({ itemId: draft.itemId, franchiseId })
      .onConflictDoNothing();
    linkedFranchise = true;
  }

  // Persist regional / platform release variants discovered during ingestion
  // and map any variant-specific artwork URLs to their variantId.
  const variantIdByImageUrl = new Map<string, string>();
  for (const variant of draft.variants) {
    const vSlug = slugify(`${draft.slug}-${variant.variantName}`).slice(0, 150);
    if (!vSlug) continue;
    const vId = `var-${crypto.createHash('sha1').update(vSlug).digest('hex').slice(0, 12)}`;
    await db
      .insert(itemVariants)
      .values({
        id: vId,
        itemId: draft.itemId,
        slug: vSlug,
        variantName: variant.variantName,
        region: variant.region,
        edition: variant.edition ?? null,
        releaseYear: variant.releaseYear ?? draft.releaseYear,
        variantAttributes: {},
        isDefault: false,
      })
      .onConflictDoNothing();

    for (const url of variant.imageUrls ?? []) {
      const clean = url.trim();
      if (clean && !variantIdByImageUrl.has(clean)) {
        variantIdByImageUrl.set(clean, vId);
      }
    }
  }

  // Sync primary + gallery + fallback images cleanly, linking variant_id when known
  await db.delete(itemImages).where(eq(itemImages.itemId, draft.itemId));
  for (const img of draft.images) {
    await db.insert(itemImages).values({
      id: `${draft.itemId}-img-${img.sortOrder}`,
      itemId: draft.itemId,
      variantId: variantIdByImageUrl.get(img.url) ?? null,
      url: img.url,
      altText: img.altText,
      sortOrder: img.sortOrder,
      isPrimary: img.isPrimary,
      sourceRecordId: record.id,
    });
  }

  // Upsert default variant with barcode / UPC / EAN / ACN / SKU / external IDs when provided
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
    createdFranchise,
    imageCount: draft.images.length,
    hasExternalImage: draft.images.some((img) => img.url.startsWith('http')),
  };
}

/**
 * Promotes a staged active listing `source_records` row (e.g., eBay AU Browse API)
 * into `product_listings` + append-only `price_observations` (only when price/shipping/stock changed).
 * Never writes into `completed_sales`.
 */
export async function promoteListingRecord(
  sourceRecordId: string,
  options: { itemId?: string } = {}
) {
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

  const draft = buildPromotedListingDraft({
    externalId: record.externalId,
    externalUrl: record.externalUrl,
    rawPayload: record.rawPayload,
  });

  if (!draft) {
    return { status: 'invalid_payload' as const, sourceRecordId };
  }

  let matchedItemId = options.itemId?.trim() || null;
  let matchMethod: 'explicit' | 'barcode' | 'title' = 'explicit';
  let matchScore = 1;

  if (!matchedItemId) {
    const [itemRows, variantRows] = await Promise.all([
      db.select({ id: items.id, name: items.name, slug: items.slug }).from(items),
      db
        .select({ itemId: itemVariants.itemId, skuOrBarcode: itemVariants.skuOrBarcode })
        .from(itemVariants),
    ]);

    const codesByItem = new Map<string, string[]>();
    for (const v of variantRows) {
      if (!v.skuOrBarcode) continue;
      const list = codesByItem.get(v.itemId);
      if (list) list.push(v.skuOrBarcode);
      else codesByItem.set(v.itemId, [v.skuOrBarcode]);
    }

    const match = matchItemIdByTitleOrBarcode(
      draft,
      itemRows.map((i) => ({
        id: i.id,
        name: i.name,
        slug: i.slug,
        skuOrBarcodes: codesByItem.get(i.id) ?? [],
      }))
    );

    if (!match) {
      return { status: 'unmatched_item' as const, sourceRecordId, title: draft.title };
    }

    matchedItemId = match.itemId;
    matchMethod = match.method;
    matchScore = match.score;
  }

  // Ensure live AU retailer exists
  const retailerId = 'ret-ebay-au-live';
  await db
    .insert(retailers)
    .values({
      id: retailerId,
      slug: 'ebay-australia-live',
      name: 'eBay Australia',
      country: 'AU',
      websiteUrl: 'https://www.ebay.com.au',
      affiliateNetwork: 'eBay Partner Network',
      isActive: true,
      isMockData: false,
    })
    .onConflictDoNothing();

  const existingRows = await db
    .select()
    .from(productListings)
    .where(
      and(
        eq(productListings.retailerId, retailerId),
        eq(productListings.externalListingId, draft.externalListingId)
      )
    )
    .limit(1);

  const existing = existingRows[0] ?? null;
  const listingId = existing?.id ?? `lst-ebay-${crypto.createHash('sha1').update(draft.externalListingId).digest('hex').slice(0, 12)}`;
  const now = new Date();

  const changed = hasListingSnapshotChanged(
    existing
      ? {
          askingPrice: Number(existing.askingPrice),
          shippingPrice: existing.shippingPrice === null ? null : Number(existing.shippingPrice),
          inStock: existing.inStock,
        }
      : null,
    {
      askingPrice: draft.askingPrice,
      shippingPrice: draft.shippingPrice,
      inStock: true,
    }
  );

  await db
    .insert(productListings)
    .values({
      id: listingId,
      itemId: matchedItemId,
      retailerId,
      sourceRecordId: record.id,
      externalListingId: draft.externalListingId,
      title: draft.title,
      askingPrice: toNumericString(draft.askingPrice),
      shippingPrice: draft.shippingPrice !== null ? toNumericString(draft.shippingPrice) : null,
      currency: draft.currency,
      condition: draft.condition,
      completeness: draft.completeness,
      region: draft.region,
      inStock: true,
      listingUrl: draft.listingUrl,
      lastCheckedAt: now,
      isMockData: false,
    })
    .onConflictDoUpdate({
      target: productListings.id,
      set: {
        itemId: matchedItemId,
        title: draft.title,
        askingPrice: toNumericString(draft.askingPrice),
        shippingPrice: draft.shippingPrice !== null ? toNumericString(draft.shippingPrice) : null,
        currency: draft.currency,
        condition: draft.condition,
        completeness: draft.completeness,
        region: draft.region,
        inStock: true,
        listingUrl: draft.listingUrl,
        lastCheckedAt: now,
        updatedAt: now,
      },
    });

  if (changed) {
    await db.insert(priceObservations).values({
      id: `obs-${crypto.randomUUID()}`,
      listingId,
      askingPrice: toNumericString(draft.askingPrice),
      shippingPrice: draft.shippingPrice !== null ? toNumericString(draft.shippingPrice) : null,
      currency: draft.currency,
      inStock: true,
      observedAt: now,
    });
  }

  await db
    .update(sourceRecords)
    .set({
      reviewStatus: 'approved',
      reviewedAt: now,
      updatedAt: now,
    })
    .where(eq(sourceRecords.id, record.id));

  return {
    status: 'promoted' as const,
    sourceRecordId: record.id,
    listingId,
    itemId: matchedItemId,
    matchMethod,
    matchScore,
    observationRecorded: changed,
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
