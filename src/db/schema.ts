import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { CategoryAttributes } from '@/types/collectibles';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const categorySlugEnum = pgEnum('category_slug', [
  'video-games',
  'toys-figures',
  'movies-tv',
  'gaming-hardware',
  'other-collectibles',
]);

export const currencyCodeEnum = pgEnum('currency_code', ['AUD', 'USD', 'JPY', 'GBP']);

export const countryCodeEnum = pgEnum('country_code', ['AU', 'US', 'JP', 'UK']);

export const relationshipTypeEnum = pgEnum('relationship_type', [
  'belongs_to_franchise',
  'features_character',
  'manufactured_by',
  'part_of_series',
  'related_to',
  'sequel_to',
  'prequel_to',
  'based_on',
  'compatible_with',
  'same_product_different_edition',
]);

export const verificationStatusEnum = pgEnum('verification_status', [
  'mock',
  'community',
  'verified',
]);

export const reviewStatusEnum = pgEnum('review_status', [
  'pending_review',
  'approved',
  'rejected',
]);

export const sourceTypeEnum = pgEnum('source_type', [
  'mock',
  'api',
  'manual',
  'affiliate_feed',
]);

// ---------------------------------------------------------------------------
// Provenance & Ingestion Staging
// ---------------------------------------------------------------------------

export const sourceRecords = pgTable(
  'source_records',
  {
    id: text('id').primaryKey(),
    sourceName: text('source_name').notNull(),
    sourceType: sourceTypeEnum('source_type').notNull().default('mock'),
    externalId: text('external_id'),
    externalUrl: text('external_url'),
    rawPayload: jsonb('raw_payload').$type<Record<string, unknown>>(),
    verificationStatus: verificationStatusEnum('verification_status').notNull().default('mock'),
    reviewStatus: reviewStatusEnum('review_status').notNull().default('approved'),
    isMockData: boolean('is_mock_data').notNull().default(false),
    fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('source_records_source_external_idx')
      .on(table.sourceName, table.externalId)
      .where(sql`${table.externalId} IS NOT NULL`),
    index('source_records_review_status_idx').on(table.reviewStatus),
  ]
);

// ---------------------------------------------------------------------------
// Core Entities
// ---------------------------------------------------------------------------

export const franchises = pgTable(
  'franchises',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('franchises_name_idx').on(table.name)]
);

export const franchiseRelations = pgTable(
  'franchise_relations',
  {
    franchiseId: text('franchise_id')
      .notNull()
      .references(() => franchises.id, { onDelete: 'cascade' }),
    relatedFranchiseId: text('related_franchise_id')
      .notNull()
      .references(() => franchises.id, { onDelete: 'cascade' }),
    relationLabel: text('relation_label'),
  },
  (table) => [
    primaryKey({ columns: [table.franchiseId, table.relatedFranchiseId] }),
    index('franchise_relations_related_idx').on(table.relatedFranchiseId),
    check('franchise_relations_no_self', sql`${table.franchiseId} <> ${table.relatedFranchiseId}`),
  ]
);

export const characters = pgTable(
  'characters',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('characters_name_idx').on(table.name)]
);

export const characterFranchises = pgTable(
  'character_franchises',
  {
    characterId: text('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
    franchiseId: text('franchise_id')
      .notNull()
      .references(() => franchises.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.characterId, table.franchiseId] }),
    index('character_franchises_franchise_idx').on(table.franchiseId),
  ]
);

export const manufacturers = pgTable(
  'manufacturers',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    country: text('country').notNull(),
    websiteUrl: text('website_url'),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('manufacturers_name_idx').on(table.name)]
);

// ---------------------------------------------------------------------------
// Catalogue Items, Variants, Media & Cross-Category Graph
// ---------------------------------------------------------------------------

export const items = pgTable(
  'items',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    category: categorySlugEnum('category').notNull(),
    subcategory: text('subcategory').notNull(),
    manufacturerId: text('manufacturer_id')
      .notNull()
      .references(() => manufacturers.id, { onDelete: 'restrict' }),
    releaseYear: smallint('release_year').notNull(),
    region: text('region').notNull(),
    categoryAttributes: jsonb('category_attributes')
      .$type<CategoryAttributes>()
      .notNull()
      .default({}),
    sourceRecordId: text('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    verificationStatus: verificationStatusEnum('verification_status').notNull().default('mock'),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('items_category_subcategory_idx').on(table.category, table.subcategory),
    index('items_manufacturer_idx').on(table.manufacturerId),
    index('items_release_year_idx').on(table.releaseYear),
    index('items_category_attributes_gin_idx').using('gin', table.categoryAttributes),
  ]
);

export const itemVariants = pgTable(
  'item_variants',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull().unique(),
    variantName: text('variant_name').notNull(),
    region: text('region').notNull(),
    edition: text('edition'),
    packagingType: text('packaging_type'),
    skuOrBarcode: text('sku_or_barcode'),
    releaseYear: smallint('release_year'),
    variantAttributes: jsonb('variant_attributes')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('item_variants_item_idx').on(table.itemId),
    index('item_variants_sku_idx').on(table.skuOrBarcode),
  ]
);

export const itemImages = pgTable(
  'item_images',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    variantId: text('variant_id').references(() => itemVariants.id, { onDelete: 'set null' }),
    url: text('url').notNull(),
    altText: text('alt_text').notNull().default(''),
    sortOrder: smallint('sort_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
    sourceRecordId: text('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('item_images_item_sort_idx').on(table.itemId, table.sortOrder)]
);

export const itemFranchises = pgTable(
  'item_franchises',
  {
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    franchiseId: text('franchise_id')
      .notNull()
      .references(() => franchises.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.itemId, table.franchiseId] }),
    index('item_franchises_franchise_idx').on(table.franchiseId, table.itemId),
  ]
);

export const itemCharacters = pgTable(
  'item_characters',
  {
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    characterId: text('character_id')
      .notNull()
      .references(() => characters.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.itemId, table.characterId] }),
    index('item_characters_character_idx').on(table.characterId, table.itemId),
  ]
);

export const itemRelationships = pgTable(
  'item_relationships',
  {
    id: text('id').primaryKey(),
    sourceItemId: text('source_item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    targetItemId: text('target_item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    type: relationshipTypeEnum('type').notNull(),
    label: text('label'),
    sourceRecordId: text('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('item_relationships_unique_idx').on(
      table.sourceItemId,
      table.targetItemId,
      table.type
    ),
    index('item_relationships_source_idx').on(table.sourceItemId),
    index('item_relationships_target_idx').on(table.targetItemId),
    check('item_relationships_no_self', sql`${table.sourceItemId} <> ${table.targetItemId}`),
  ]
);

// ---------------------------------------------------------------------------
// Marketplace, Price History, Completed Sales & Market Estimates
// (Asking prices, completed sales, and market estimates are strictly separate)
// ---------------------------------------------------------------------------

export const retailers = pgTable(
  'retailers',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    country: countryCodeEnum('country').notNull().default('AU'),
    websiteUrl: text('website_url').notNull(),
    affiliateNetwork: text('affiliate_network'),
    isActive: boolean('is_active').notNull().default(true),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('retailers_country_active_idx').on(table.country, table.isActive)]
);

export const productListings = pgTable(
  'product_listings',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    variantId: text('variant_id').references(() => itemVariants.id, { onDelete: 'set null' }),
    retailerId: text('retailer_id')
      .notNull()
      .references(() => retailers.id, { onDelete: 'restrict' }),
    sourceRecordId: text('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    externalListingId: text('external_listing_id'),
    title: text('title').notNull(),
    askingPrice: numeric('asking_price', { precision: 12, scale: 2 }).notNull(),
    shippingPrice: numeric('shipping_price', { precision: 12, scale: 2 }),
    currency: currencyCodeEnum('currency').notNull().default('AUD'),
    condition: text('condition').notNull(),
    completeness: text('completeness').notNull(),
    edition: text('edition'),
    region: text('region').notNull(),
    inStock: boolean('in_stock').notNull().default(true),
    listingUrl: text('listing_url').notNull(),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }).notNull().defaultNow(),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('product_listings_item_stock_idx').on(table.itemId, table.inStock),
    index('product_listings_retailer_idx').on(table.retailerId),
    index('product_listings_currency_price_idx').on(table.currency, table.askingPrice),
    uniqueIndex('product_listings_retailer_external_idx')
      .on(table.retailerId, table.externalListingId)
      .where(sql`${table.externalListingId} IS NOT NULL`),
    check('product_listings_asking_non_negative', sql`${table.askingPrice} >= 0`),
    check(
      'product_listings_shipping_non_negative',
      sql`${table.shippingPrice} IS NULL OR ${table.shippingPrice} >= 0`
    ),
  ]
);

export const priceObservations = pgTable(
  'price_observations',
  {
    id: text('id').primaryKey(),
    listingId: text('listing_id')
      .notNull()
      .references(() => productListings.id, { onDelete: 'cascade' }),
    askingPrice: numeric('asking_price', { precision: 12, scale: 2 }).notNull(),
    shippingPrice: numeric('shipping_price', { precision: 12, scale: 2 }),
    currency: currencyCodeEnum('currency').notNull().default('AUD'),
    inStock: boolean('in_stock').notNull(),
    observedAt: timestamp('observed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('price_observations_listing_observed_idx').on(table.listingId, table.observedAt),
    check('price_observations_asking_non_negative', sql`${table.askingPrice} >= 0`),
  ]
);

export const completedSales = pgTable(
  'completed_sales',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    variantId: text('variant_id').references(() => itemVariants.id, { onDelete: 'set null' }),
    sourceRecordId: text('source_record_id').references(() => sourceRecords.id, {
      onDelete: 'set null',
    }),
    soldPrice: numeric('sold_price', { precision: 12, scale: 2 }).notNull(),
    shippingPrice: numeric('shipping_price', { precision: 12, scale: 2 }),
    currency: currencyCodeEnum('currency').notNull().default('AUD'),
    condition: text('condition').notNull(),
    completeness: text('completeness').notNull(),
    soldDate: date('sold_date').notNull(),
    sourceName: text('source_name').notNull(),
    externalSaleId: text('external_sale_id'),
    isOutlier: boolean('is_outlier').notNull().default(false),
    isMockData: boolean('is_mock_data').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('completed_sales_item_date_idx').on(table.itemId, table.soldDate),
    uniqueIndex('completed_sales_source_external_idx')
      .on(table.sourceName, table.externalSaleId)
      .where(sql`${table.externalSaleId} IS NOT NULL`),
    check('completed_sales_sold_positive', sql`${table.soldPrice} > 0`),
    check(
      'completed_sales_shipping_non_negative',
      sql`${table.shippingPrice} IS NULL OR ${table.shippingPrice} >= 0`
    ),
  ]
);

export const marketEstimates = pgTable(
  'market_estimates',
  {
    id: text('id').primaryKey(),
    itemId: text('item_id')
      .notNull()
      .references(() => items.id, { onDelete: 'cascade' }),
    variantId: text('variant_id').references(() => itemVariants.id, { onDelete: 'set null' }),
    currency: currencyCodeEnum('currency').notNull().default('AUD'),
    condition: text('condition').notNull(),
    completeness: text('completeness').notNull(),
    estimatedLow: numeric('estimated_low', { precision: 12, scale: 2 }).notNull(),
    estimatedMedian: numeric('estimated_median', { precision: 12, scale: 2 }).notNull(),
    estimatedHigh: numeric('estimated_high', { precision: 12, scale: 2 }).notNull(),
    comparableSalesCount: integer('comparable_sales_count').notNull().default(0),
    calculationMethod: text('calculation_method').notNull().default('mock_seed'),
    isMockData: boolean('is_mock_data').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('market_estimates_scope_unique_idx').on(
      table.itemId,
      sql`COALESCE(${table.variantId}, '')`,
      table.currency,
      table.condition,
      table.completeness
    ),
    index('market_estimates_item_idx').on(table.itemId),
    check(
      'market_estimates_range_ordered',
      sql`${table.estimatedLow} <= ${table.estimatedMedian} AND ${table.estimatedMedian} <= ${table.estimatedHigh}`
    ),
  ]
);

export const marketEstimateTiers = pgTable(
  'market_estimate_tiers',
  {
    id: text('id').primaryKey(),
    marketEstimateId: text('market_estimate_id')
      .notNull()
      .references(() => marketEstimates.id, { onDelete: 'cascade' }),
    tierLabel: text('tier_label').notNull(),
    completenessNote: text('completeness_note').notNull().default(''),
    estimatedMedian: numeric('estimated_median', { precision: 12, scale: 2 }).notNull(),
    sampleCount: integer('sample_count').notNull().default(0),
    sortOrder: smallint('sort_order').notNull().default(0),
  },
  (table) => [
    uniqueIndex('market_estimate_tiers_estimate_label_idx').on(
      table.marketEstimateId,
      table.tierLabel
    ),
    index('market_estimate_tiers_estimate_sort_idx').on(table.marketEstimateId, table.sortOrder),
  ]
);
