import { and, asc, desc, eq, gte, inArray, lte, or, sql, type SQL } from 'drizzle-orm';
import { getDb } from '@/db';
import {
  characterFranchises,
  characters,
  completedSales,
  franchiseRelations,
  franchises,
  itemCharacters,
  itemFranchises,
  itemImages,
  itemRelationships,
  items,
  itemVariants,
  manufacturers,
  marketEstimates,
  marketEstimateTiers,
  productListings,
  retailers,
  sourceRecords,
} from '@/db/schema';
import type {
  Character,
  CollectibleItem,
  CompletedSaleRecord,
  Franchise,
  ItemIdentifier,
  ItemImageMedia,
  ItemRelationship,
  ItemVariantSummary,
  Manufacturer,
  MarketValueEstimate,
  ProductListing,
  Retailer,
} from '@/types/collectibles';
import type {
  CatalogueStats,
  CollectiblesRepository,
  ItemSearchParams,
  PaginatedResult,
} from './types';

function toNumber(val: string | number): number {
  return typeof val === 'number' ? val : Number(val);
}

function groupByKey<T>(rows: T[], keyFn: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyFn(row);
    const list = map.get(key);
    if (list) {
      list.push(row);
    } else {
      map.set(key, [row]);
    }
  }
  return map;
}

async function hydrateItems(
  itemRows: Array<typeof items.$inferSelect>
): Promise<CollectibleItem[]> {
  if (itemRows.length === 0) return [];

  const db = getDb();
  const ids = itemRows.map((r) => r.id);
  const sourceIds = Array.from(
    new Set(itemRows.map((r) => r.sourceRecordId).filter((id): id is string => id !== null))
  );

  const [imgRows, frRows, chRows, relRows, variantRows, srcRows] = await Promise.all([
    db
      .select()
      .from(itemImages)
      .where(inArray(itemImages.itemId, ids))
      .orderBy(asc(itemImages.sortOrder)),
    db.select().from(itemFranchises).where(inArray(itemFranchises.itemId, ids)),
    db.select().from(itemCharacters).where(inArray(itemCharacters.itemId, ids)),
    db.select().from(itemRelationships).where(inArray(itemRelationships.sourceItemId, ids)),
    db.select().from(itemVariants).where(inArray(itemVariants.itemId, ids)),
    sourceIds.length > 0
      ? db.select().from(sourceRecords).where(inArray(sourceRecords.id, sourceIds))
      : Promise.resolve([]),
  ]);

  const imagesByItem = groupByKey(imgRows, (r) => r.itemId);
  const franchisesByItem = groupByKey(frRows, (r) => r.itemId);
  const charactersByItem = groupByKey(chRows, (r) => r.itemId);
  const relsByItem = groupByKey(relRows, (r) => r.sourceItemId);
  const variantsByItem = groupByKey(variantRows, (r) => r.itemId);
  const sourceById = new Map(srcRows.map((s) => [s.id, s]));

  return itemRows.map((row) => {
    const source = row.sourceRecordId ? sourceById.get(row.sourceRecordId) : undefined;
    const relationships: ItemRelationship[] = (relsByItem.get(row.id) ?? []).map((rel) => ({
      targetItemId: rel.targetItemId,
      type: rel.type,
      label: rel.label ?? undefined,
    }));

    const itemImgRows = imagesByItem.get(row.id) ?? [];
    const imageMedia: ItemImageMedia[] = itemImgRows.map((img) => ({
      url: img.url,
      altText: img.altText || undefined,
      variantId: img.variantId ?? undefined,
      isPrimary: img.isPrimary,
    }));
    const firstImageByVariant = new Map<string, string>();
    for (const img of itemImgRows) {
      if (img.variantId && !firstImageByVariant.has(img.variantId)) {
        firstImageByVariant.set(img.variantId, img.url);
      }
    }

    const variants: ItemVariantSummary[] = (variantsByItem.get(row.id) ?? []).map((v) => {
      const rawIds = v.variantAttributes?.identifiers;
      const identifiers = Array.isArray(rawIds)
        ? (rawIds as ItemIdentifier[]).filter(
            (entry) =>
              entry &&
              typeof entry.type === 'string' &&
              typeof entry.value === 'string' &&
              entry.value.length > 0
          )
        : undefined;

      return {
        id: v.id,
        slug: v.slug,
        variantName: v.variantName,
        region: v.region,
        edition: v.edition ?? undefined,
        packagingType: v.packagingType ?? undefined,
        skuOrBarcode: v.skuOrBarcode ?? undefined,
        identifiers: identifiers && identifiers.length > 0 ? identifiers : undefined,
        releaseYear: v.releaseYear ?? undefined,
        imageUrl: firstImageByVariant.get(v.id),
        isDefault: v.isDefault,
      };
    });

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      category: row.category,
      subcategory: row.subcategory,
      manufacturerId: row.manufacturerId,
      franchiseIds: (franchisesByItem.get(row.id) ?? []).map((f) => f.franchiseId),
      characterIds: (charactersByItem.get(row.id) ?? []).map((c) => c.characterId),
      releaseYear: row.releaseYear,
      region: row.region,
      images: itemImgRows.map((img) => img.url),
      imageMedia: imageMedia.length > 0 ? imageMedia : undefined,
      variants: variants.length > 0 ? variants : undefined,
      categoryAttributes: row.categoryAttributes,
      relationships,
      sourceInfo: {
        sourceName: source?.sourceName ?? 'PostgreSQL Catalogue',
        verificationStatus: row.verificationStatus,
      },
      isMockData: row.isMockData,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}

function mapListing(row: typeof productListings.$inferSelect): ProductListing {
  return {
    id: row.id,
    itemId: row.itemId,
    retailerId: row.retailerId,
    title: row.title,
    askingPrice: toNumber(row.askingPrice),
    shippingPrice: row.shippingPrice !== null ? toNumber(row.shippingPrice) : null,
    currency: row.currency,
    condition: row.condition,
    completeness: row.completeness,
    edition: row.edition ?? undefined,
    region: row.region,
    inStock: row.inStock,
    listingUrl: row.listingUrl,
    lastCheckedAt: row.lastCheckedAt.toISOString(),
    isMockData: row.isMockData,
  };
}

function mapSale(row: typeof completedSales.$inferSelect): CompletedSaleRecord {
  return {
    id: row.id,
    itemId: row.itemId,
    soldPrice: toNumber(row.soldPrice),
    currency: row.currency,
    condition: row.condition,
    completeness: row.completeness,
    soldDate: row.soldDate,
    sourceName: row.sourceName,
    isMockData: row.isMockData,
  };
}

async function hydrateEstimates(
  estRows: Array<typeof marketEstimates.$inferSelect>
): Promise<MarketValueEstimate[]> {
  if (estRows.length === 0) return [];

  const db = getDb();
  const estIds = estRows.map((e) => e.id);
  const tierRows = await db
    .select()
    .from(marketEstimateTiers)
    .where(inArray(marketEstimateTiers.marketEstimateId, estIds))
    .orderBy(asc(marketEstimateTiers.sortOrder));

  const tiersByEstimate = groupByKey(tierRows, (t) => t.marketEstimateId);

  return estRows.map((row) => {
    const tiers = tiersByEstimate.get(row.id) ?? [];
    return {
      itemId: row.itemId,
      currency: row.currency,
      condition: row.condition,
      completeness: row.completeness,
      estimatedLow: toNumber(row.estimatedLow),
      estimatedMedian: toNumber(row.estimatedMedian),
      estimatedHigh: toNumber(row.estimatedHigh),
      comparableSalesCount: row.comparableSalesCount,
      conditionTiers:
        tiers.length > 0
          ? tiers.map((t) => ({
              tierLabel: t.tierLabel,
              completenessNote: t.completenessNote,
              estimatedMedian: toNumber(t.estimatedMedian),
              sampleCount: t.sampleCount,
            }))
          : undefined,
      updatedAt: row.updatedAt.toISOString(),
      isMockData: row.isMockData,
    };
  });
}

export const postgresCollectiblesRepository: CollectiblesRepository = {
  async getAllItems(): Promise<CollectibleItem[]> {
    const db = getDb();
    const rows = await db.select().from(items).orderBy(asc(items.name));
    return hydrateItems(rows);
  },

  async getAllFranchises(): Promise<Franchise[]> {
    const db = getDb();
    const [rows, relRows] = await Promise.all([
      db.select().from(franchises).orderBy(asc(franchises.name)),
      db.select().from(franchiseRelations),
    ]);
    const relsByFranchise = groupByKey(relRows, (r) => r.franchiseId);

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      relatedFranchiseIds: (relsByFranchise.get(row.id) ?? []).map((r) => r.relatedFranchiseId),
      isMockData: row.isMockData,
    }));
  },

  async getAllCharacters(): Promise<Character[]> {
    const db = getDb();
    const [rows, linkRows] = await Promise.all([
      db.select().from(characters).orderBy(asc(characters.name)),
      db.select().from(characterFranchises),
    ]);
    const frByChar = groupByKey(linkRows, (r) => r.characterId);

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      franchiseIds: (frByChar.get(row.id) ?? []).map((r) => r.franchiseId),
      isMockData: row.isMockData,
    }));
  },

  async getAllManufacturers(): Promise<Manufacturer[]> {
    const db = getDb();
    const rows = await db.select().from(manufacturers).orderBy(asc(manufacturers.name));
    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      country: row.country,
      isMockData: row.isMockData,
    }));
  },

  async getAllRetailers(): Promise<Retailer[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(retailers)
      .where(eq(retailers.isActive, true))
      .orderBy(asc(retailers.name));

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      country: row.country,
      websiteUrl: row.websiteUrl,
      isMockData: row.isMockData,
    }));
  },

  async getAllListings(): Promise<ProductListing[]> {
    const db = getDb();
    const rows = await db.select().from(productListings).orderBy(asc(productListings.askingPrice));
    return rows.map(mapListing);
  },

  async getAllCompletedSales(): Promise<CompletedSaleRecord[]> {
    const db = getDb();
    const rows = await db.select().from(completedSales).orderBy(desc(completedSales.soldDate));
    return rows.map(mapSale);
  },

  async getAllMarketEstimates(): Promise<MarketValueEstimate[]> {
    const db = getDb();
    const rows = await db.select().from(marketEstimates);
    return hydrateEstimates(rows);
  },

  async getItemIdentifiers(): Promise<Array<{ id: string; slug: string }>> {
    const db = getDb();
    return db.select({ id: items.id, slug: items.slug }).from(items);
  },

  async getCatalogueStats(): Promise<CatalogueStats> {
    const db = getDb();
    const [
      [itemAgg],
      [franchiseAgg],
      [listingAgg],
      [retailerAgg],
      [estimateAgg],
    ] = await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          verified: sql<number>`count(*) FILTER (WHERE ${items.isMockData} = false)::int`,
          mock: sql<number>`count(*) FILTER (WHERE ${items.isMockData} = true)::int`,
        })
        .from(items),
      db.select({ count: sql<number>`count(*)::int` }).from(franchises),
      db.select({ count: sql<number>`count(*)::int` }).from(productListings),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(retailers)
        .where(eq(retailers.isActive, true)),
      db
        .select({
          totalMedian: sql<string>`coalesce(sum(${marketEstimates.estimatedMedian}), 0)`,
        })
        .from(marketEstimates),
    ]);

    return {
      totalItems: itemAgg?.total ?? 0,
      verifiedItems: itemAgg?.verified ?? 0,
      mockItems: itemAgg?.mock ?? 0,
      totalFranchises: franchiseAgg?.count ?? 0,
      totalActiveListings: listingAgg?.count ?? 0,
      totalTrackedRetailers: retailerAgg?.count ?? 0,
      totalEstimatedCatalogueMedianAUD: toNumber(estimateAgg?.totalMedian ?? 0),
    };
  },

  async searchFranchisesByName(query: string, limit = 5): Promise<Franchise[]> {
    const q = query.trim();
    if (!q) return [];
    const db = getDb();
    const pattern = `%${q}%`;
    const rows = await db
      .select()
      .from(franchises)
      .where(
        or(
          sql`${franchises.name} ILIKE ${pattern}`,
          sql`similarity(${franchises.name}, ${q}) > 0.25`
        )
      )
      .orderBy(desc(sql`similarity(${franchises.name}, ${q})`), asc(franchises.name))
      .limit(limit);

    if (rows.length === 0) return [];
    const relRows = await db
      .select()
      .from(franchiseRelations)
      .where(inArray(franchiseRelations.franchiseId, rows.map((r) => r.id)));
    const relsByFranchise = groupByKey(relRows, (r) => r.franchiseId);

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      relatedFranchiseIds: (relsByFranchise.get(row.id) ?? []).map((r) => r.relatedFranchiseId),
      isMockData: row.isMockData,
    }));
  },

  async getFranchisesByIds(ids: string[]): Promise<Franchise[]> {
    if (ids.length === 0) return [];
    const db = getDb();
    const [rows, relRows] = await Promise.all([
      db.select().from(franchises).where(inArray(franchises.id, ids)).orderBy(asc(franchises.name)),
      db.select().from(franchiseRelations).where(inArray(franchiseRelations.franchiseId, ids)),
    ]);
    const relsByFranchise = groupByKey(relRows, (r) => r.franchiseId);

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      relatedFranchiseIds: (relsByFranchise.get(row.id) ?? []).map((r) => r.relatedFranchiseId),
      isMockData: row.isMockData,
    }));
  },

  async getCharactersByIds(ids: string[]): Promise<Character[]> {
    if (ids.length === 0) return [];
    const db = getDb();
    const [rows, linkRows] = await Promise.all([
      db.select().from(characters).where(inArray(characters.id, ids)).orderBy(asc(characters.name)),
      db.select().from(characterFranchises).where(inArray(characterFranchises.characterId, ids)),
    ]);
    const frByChar = groupByKey(linkRows, (r) => r.characterId);

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      franchiseIds: (frByChar.get(row.id) ?? []).map((r) => r.franchiseId),
      isMockData: row.isMockData,
    }));
  },

  async getCharactersByFranchiseId(franchiseId: string): Promise<Character[]> {
    const db = getDb();
    const links = await db
      .select({ characterId: characterFranchises.characterId })
      .from(characterFranchises)
      .where(eq(characterFranchises.franchiseId, franchiseId));
    if (links.length === 0) return [];
    return this.getCharactersByIds(links.map((l) => l.characterId));
  },

  async getFranchiseItemCounts(): Promise<Record<string, number>> {
    const db = getDb();
    const rows = await db
      .select({
        franchiseId: itemFranchises.franchiseId,
        count: sql<number>`count(*)::int`,
      })
      .from(itemFranchises)
      .groupBy(itemFranchises.franchiseId);
    const counts: Record<string, number> = {};
    for (const row of rows) counts[row.franchiseId] = row.count;
    return counts;
  },

  async getCharacterItemCounts(): Promise<Record<string, number>> {
    const db = getDb();
    const rows = await db
      .select({
        characterId: itemCharacters.characterId,
        count: sql<number>`count(*)::int`,
      })
      .from(itemCharacters)
      .groupBy(itemCharacters.characterId);
    const counts: Record<string, number> = {};
    for (const row of rows) counts[row.characterId] = row.count;
    return counts;
  },

  async getManufacturerItemCounts(): Promise<
    Record<string, { count: number; subcategories: string[] }>
  > {
    const db = getDb();
    const rows = await db
      .select({
        manufacturerId: items.manufacturerId,
        subcategory: items.subcategory,
        count: sql<number>`count(*)::int`,
      })
      .from(items)
      .groupBy(items.manufacturerId, items.subcategory);

    const map: Record<string, { count: number; subcategories: string[] }> = {};
    for (const row of rows) {
      if (!map[row.manufacturerId]) {
        map[row.manufacturerId] = { count: 0, subcategories: [] };
      }
      map[row.manufacturerId].count += row.count;
      map[row.manufacturerId].subcategories.push(row.subcategory);
    }
    return map;
  },

  async getManufacturerById(id: string): Promise<Manufacturer | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, id))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      country: row.country,
      isMockData: row.isMockData,
    };
  },

  async getRetailersByIds(ids: string[]): Promise<Retailer[]> {
    if (ids.length === 0) return [];
    const db = getDb();
    const rows = await db
      .select()
      .from(retailers)
      .where(and(eq(retailers.isActive, true), inArray(retailers.id, ids)))
      .orderBy(asc(retailers.name));

    return rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      country: row.country,
      websiteUrl: row.websiteUrl,
      isMockData: row.isMockData,
    }));
  },

  async getItemBySlug(slug: string): Promise<CollectibleItem | null> {
    const db = getDb();
    const rows = await db.select().from(items).where(eq(items.slug, slug)).limit(1);
    if (rows.length === 0) return null;
    const [hydrated] = await hydrateItems(rows);
    return hydrated ?? null;
  },

  async getItemsByIds(ids: string[]): Promise<CollectibleItem[]> {
    if (ids.length === 0) return [];
    const db = getDb();
    const rows = await db.select().from(items).where(inArray(items.id, ids));
    return hydrateItems(rows);
  },

  async getFranchiseBySlug(slug: string): Promise<Franchise | null> {
    const db = getDb();
    const rows = await db.select().from(franchises).where(eq(franchises.slug, slug)).limit(1);
    if (rows.length === 0) return null;
    const row = rows[0];
    const rels = await db
      .select()
      .from(franchiseRelations)
      .where(eq(franchiseRelations.franchiseId, row.id));

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      relatedFranchiseIds: rels.map((r) => r.relatedFranchiseId),
      isMockData: row.isMockData,
    };
  },

  async getCharacterBySlug(slug: string): Promise<Character | null> {
    const db = getDb();
    const rows = await db.select().from(characters).where(eq(characters.slug, slug)).limit(1);
    if (rows.length === 0) return null;
    const row = rows[0];
    const links = await db
      .select()
      .from(characterFranchises)
      .where(eq(characterFranchises.characterId, row.id));

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      franchiseIds: links.map((l) => l.franchiseId),
      isMockData: row.isMockData,
    };
  },

  async getManufacturerBySlug(slug: string): Promise<Manufacturer | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.slug, slug))
      .limit(1);
    if (rows.length === 0) return null;
    const row = rows[0];

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      country: row.country,
      isMockData: row.isMockData,
    };
  },

  async getListingsByItemId(itemId: string): Promise<ProductListing[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(productListings)
      .where(eq(productListings.itemId, itemId))
      .orderBy(asc(productListings.askingPrice));
    return rows.map(mapListing);
  },

  async getCompletedSalesByItemId(itemId: string): Promise<CompletedSaleRecord[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(completedSales)
      .where(eq(completedSales.itemId, itemId))
      .orderBy(desc(completedSales.soldDate));
    return rows.map(mapSale);
  },

  async getMarketEstimateByItemId(itemId: string): Promise<MarketValueEstimate | null> {
    const db = getDb();
    const rows = await db
      .select()
      .from(marketEstimates)
      .where(eq(marketEstimates.itemId, itemId))
      .limit(1);
    if (rows.length === 0) return null;
    const [hydrated] = await hydrateEstimates(rows);
    return hydrated ?? null;
  },

  async searchItems(params: ItemSearchParams = {}): Promise<PaginatedResult<CollectibleItem>> {
    const db = getDb();
    const conditions: SQL[] = [];

    if (params.category && params.category !== 'all') {
      conditions.push(eq(items.category, params.category));
    }
    if (params.manufacturerId) {
      conditions.push(eq(items.manufacturerId, params.manufacturerId));
    }
    if (params.yearFrom !== undefined) {
      conditions.push(gte(items.releaseYear, params.yearFrom));
    }
    if (params.yearTo !== undefined) {
      conditions.push(lte(items.releaseYear, params.yearTo));
    }
    if (params.sourceFilter === 'verified') {
      conditions.push(eq(items.isMockData, false));
    } else if (params.sourceFilter === 'mock') {
      conditions.push(eq(items.isMockData, true));
    }
    if (params.franchiseId) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM ${itemFranchises}
          WHERE ${itemFranchises.itemId} = ${items.id}
            AND ${itemFranchises.franchiseId} = ${params.franchiseId}
        )`
      );
    }
    if (params.characterId) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM ${itemCharacters}
          WHERE ${itemCharacters.itemId} = ${items.id}
            AND ${itemCharacters.characterId} = ${params.characterId}
        )`
      );
    }

    const q = (params.query ?? '').trim();
    const ftsVector = sql`to_tsvector('english', coalesce(${items.name}, '') || ' ' || coalesce(${items.subcategory}, '') || ' ' || coalesce(${items.description}, ''))`;
    const tsQuery = sql`plainto_tsquery('english', ${q})`;

    if (q.length > 0) {
      const pattern = `%${q}%`;
      conditions.push(
        or(
          sql`${ftsVector} @@ ${tsQuery}`,
          sql`${items.name} % ${q}`,
          sql`${items.name} ILIKE ${pattern}`,
          sql`${items.description} ILIKE ${pattern}`,
          sql`${items.subcategory} ILIKE ${pattern}`,
          sql`EXISTS (
            SELECT 1 FROM ${manufacturers} m
            WHERE m.id = ${items.manufacturerId}
              AND (m.name ILIKE ${pattern} OR m.name % ${q})
          )`,
          sql`EXISTS (
            SELECT 1 FROM ${itemFranchises} ifj
            JOIN ${franchises} f ON f.id = ifj.franchise_id
            WHERE ifj.item_id = ${items.id}
              AND (f.name ILIKE ${pattern} OR f.name % ${q})
          )`,
          sql`EXISTS (
            SELECT 1 FROM ${itemCharacters} icj
            JOIN ${characters} c ON c.id = icj.character_id
            WHERE icj.item_id = ${items.id}
              AND (c.name ILIKE ${pattern} OR c.name % ${q})
          )`,
          sql`EXISTS (
            SELECT 1 FROM ${itemVariants} iv
            WHERE iv.item_id = ${items.id}
              AND (iv.sku_or_barcode ILIKE ${pattern} OR iv.variant_name ILIKE ${pattern})
          )`
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(items)
      .where(whereClause);

    const sort = params.sort ?? (q.length > 0 ? 'relevance' : 'name_asc');
    let query = db
      .select()
      .from(items)
      .where(whereClause)
      .$dynamic();

    if (sort === 'year_desc') {
      query = query.orderBy(desc(items.releaseYear), asc(items.name));
    } else if (sort === 'year_asc') {
      query = query.orderBy(asc(items.releaseYear), asc(items.name));
    } else if (sort === 'newest') {
      query = query.orderBy(desc(items.createdAt), asc(items.name));
    } else if (sort === 'relevance' && q.length > 0) {
      const lowerQ = q.toLowerCase();
      const prefixPattern = `${lowerQ}%`;
      const relevanceScore = sql<number>`
        (CASE
          WHEN lower(${items.name}) = ${lowerQ} THEN 100
          WHEN lower(${items.name}) LIKE ${prefixPattern} THEN 60
          WHEN lower(${items.name}) LIKE ${`%${lowerQ}%`} THEN 35
          ELSE 0
        END)
        + (ts_rank_cd(${ftsVector}, ${tsQuery}) * 20)
        + (similarity(${items.name}, ${q}) * 15)
      `;
      query = query.orderBy(desc(relevanceScore), asc(items.name));
    } else {
      query = query.orderBy(asc(items.name));
    }

    if (params.offset !== undefined && params.offset > 0) {
      query = query.offset(params.offset);
    }
    if (params.limit !== undefined) {
      query = query.limit(params.limit);
    }

    const rows = await query;
    const hydrated = await hydrateItems(rows);
    return { items: hydrated, total: count };
  },
};
