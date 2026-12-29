import { config } from 'dotenv';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';

config({ path: '.env.local' });
config();
import itemsData from '@/data/mock/items.json';
import entitiesData from '@/data/mock/entities.json';
import marketplaceData from '@/data/mock/marketplace.json';
import type {
  Character,
  CollectibleItem,
  CompletedSaleRecord,
  Franchise,
  Manufacturer,
  MarketValueEstimate,
  ProductListing,
  Retailer,
} from '@/types/collectibles';
import * as schema from './schema';

const MOCK_CATALOGUE_SOURCE_ID = 'src-mock-reference-catalogue';
const MOCK_AUCTION_SOURCE_ID = 'src-mock-auction-history-au';
const MOCK_ARCADE_SOURCE_ID = 'src-mock-arcade-collector-sales';

function toNumericString(value: number): string {
  return value.toFixed(2);
}

function getSaleSourceId(sourceName: string): string {
  if (sourceName === 'Mock Auction History AU') return MOCK_AUCTION_SOURCE_ID;
  if (sourceName === 'Mock Arcade Collector Sales') return MOCK_ARCADE_SOURCE_ID;
  return MOCK_CATALOGUE_SOURCE_ID;
}

async function seed() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL is missing. Copy .env.example to .env.local and add your Neon connection string.'
    );
  }

  const sql = neon(databaseUrl);
  const db = drizzle(sql, { schema });

  const items = itemsData as CollectibleItem[];
  const franchises = entitiesData.franchises as Franchise[];
  const characters = entitiesData.characters as Character[];
  const manufacturers = entitiesData.manufacturers as Manufacturer[];
  const retailers = entitiesData.retailers as Retailer[];
  const listings = marketplaceData.listings as ProductListing[];
  const completedSales = marketplaceData.completedSales as CompletedSaleRecord[];
  const marketEstimates = marketplaceData.marketEstimates as MarketValueEstimate[];

  console.log('Seeding source_records...');
  await db
    .insert(schema.sourceRecords)
    .values([
      {
        id: MOCK_CATALOGUE_SOURCE_ID,
        sourceName: 'Mock Reference Catalogue',
        sourceType: 'mock',
        verificationStatus: 'mock',
        reviewStatus: 'approved',
        isMockData: true,
      },
      {
        id: MOCK_AUCTION_SOURCE_ID,
        sourceName: 'Mock Auction History AU',
        sourceType: 'mock',
        verificationStatus: 'mock',
        reviewStatus: 'approved',
        isMockData: true,
      },
      {
        id: MOCK_ARCADE_SOURCE_ID,
        sourceName: 'Mock Arcade Collector Sales',
        sourceType: 'mock',
        verificationStatus: 'mock',
        reviewStatus: 'approved',
        isMockData: true,
      },
    ])
    .onConflictDoNothing();

  console.log(`Seeding ${manufacturers.length} manufacturers...`);
  for (const mfr of manufacturers) {
    await db
      .insert(schema.manufacturers)
      .values({
        id: mfr.id,
        slug: mfr.slug,
        name: mfr.name,
        country: mfr.country,
        isMockData: mfr.isMockData,
      })
      .onConflictDoUpdate({
        target: schema.manufacturers.id,
        set: {
          slug: mfr.slug,
          name: mfr.name,
          country: mfr.country,
          isMockData: mfr.isMockData,
          updatedAt: new Date(),
        },
      });
  }

  console.log(`Seeding ${franchises.length} franchises...`);
  for (const fr of franchises) {
    await db
      .insert(schema.franchises)
      .values({
        id: fr.id,
        slug: fr.slug,
        name: fr.name,
        description: fr.description,
        isMockData: fr.isMockData,
      })
      .onConflictDoUpdate({
        target: schema.franchises.id,
        set: {
          slug: fr.slug,
          name: fr.name,
          description: fr.description,
          isMockData: fr.isMockData,
          updatedAt: new Date(),
        },
      });
  }

  for (const fr of franchises) {
    for (const relatedId of fr.relatedFranchiseIds) {
      await db
        .insert(schema.franchiseRelations)
        .values({
          franchiseId: fr.id,
          relatedFranchiseId: relatedId,
          relationLabel: 'connected_universe',
        })
        .onConflictDoNothing();
    }
  }

  console.log(`Seeding ${characters.length} characters...`);
  for (const ch of characters) {
    await db
      .insert(schema.characters)
      .values({
        id: ch.id,
        slug: ch.slug,
        name: ch.name,
        description: ch.description,
        isMockData: ch.isMockData,
      })
      .onConflictDoUpdate({
        target: schema.characters.id,
        set: {
          slug: ch.slug,
          name: ch.name,
          description: ch.description,
          isMockData: ch.isMockData,
          updatedAt: new Date(),
        },
      });

    for (const franchiseId of ch.franchiseIds) {
      await db
        .insert(schema.characterFranchises)
        .values({ characterId: ch.id, franchiseId })
        .onConflictDoNothing();
    }
  }

  console.log(`Seeding ${items.length} items, images, join rows, and relationships...`);
  for (const item of items) {
    await db
      .insert(schema.items)
      .values({
        id: item.id,
        slug: item.slug,
        name: item.name,
        description: item.description,
        category: item.category,
        subcategory: item.subcategory,
        manufacturerId: item.manufacturerId,
        releaseYear: item.releaseYear,
        region: item.region,
        categoryAttributes: item.categoryAttributes,
        sourceRecordId: MOCK_CATALOGUE_SOURCE_ID,
        verificationStatus: item.sourceInfo.verificationStatus,
        isMockData: item.isMockData,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
      })
      .onConflictDoUpdate({
        target: schema.items.id,
        set: {
          slug: item.slug,
          name: item.name,
          description: item.description,
          category: item.category,
          subcategory: item.subcategory,
          manufacturerId: item.manufacturerId,
          releaseYear: item.releaseYear,
          region: item.region,
          categoryAttributes: item.categoryAttributes,
          verificationStatus: item.sourceInfo.verificationStatus,
          isMockData: item.isMockData,
          updatedAt: new Date(item.updatedAt),
        },
      });

    for (const [idx, url] of item.images.entries()) {
      await db
        .insert(schema.itemImages)
        .values({
          id: `${item.id}-img-${idx}`,
          itemId: item.id,
          url,
          altText: item.name,
          sortOrder: idx,
          isPrimary: idx === 0,
          sourceRecordId: MOCK_CATALOGUE_SOURCE_ID,
        })
        .onConflictDoUpdate({
          target: schema.itemImages.id,
          set: { url, altText: item.name, sortOrder: idx, isPrimary: idx === 0 },
        });
    }

    for (const franchiseId of item.franchiseIds) {
      await db
        .insert(schema.itemFranchises)
        .values({ itemId: item.id, franchiseId })
        .onConflictDoNothing();
    }

    for (const characterId of item.characterIds) {
      await db
        .insert(schema.itemCharacters)
        .values({ itemId: item.id, characterId })
        .onConflictDoNothing();
    }
  }

  for (const item of items) {
    for (const rel of item.relationships) {
      const relId = `${item.id}__${rel.type}__${rel.targetItemId}`;
      await db
        .insert(schema.itemRelationships)
        .values({
          id: relId,
          sourceItemId: item.id,
          targetItemId: rel.targetItemId,
          type: rel.type,
          label: rel.label ?? null,
          sourceRecordId: MOCK_CATALOGUE_SOURCE_ID,
        })
        .onConflictDoNothing();
    }
  }

  console.log(`Seeding ${retailers.length} retailers...`);
  for (const ret of retailers) {
    await db
      .insert(schema.retailers)
      .values({
        id: ret.id,
        slug: ret.slug,
        name: ret.name,
        country: ret.country,
        websiteUrl: ret.websiteUrl,
        isActive: true,
        isMockData: ret.isMockData,
      })
      .onConflictDoUpdate({
        target: schema.retailers.id,
        set: {
          slug: ret.slug,
          name: ret.name,
          country: ret.country,
          websiteUrl: ret.websiteUrl,
          isMockData: ret.isMockData,
          updatedAt: new Date(),
        },
      });
  }

  console.log(`Seeding ${listings.length} product_listings and initial price_observations...`);
  for (const lst of listings) {
    await db
      .insert(schema.productListings)
      .values({
        id: lst.id,
        itemId: lst.itemId,
        retailerId: lst.retailerId,
        sourceRecordId: MOCK_CATALOGUE_SOURCE_ID,
        title: lst.title,
        askingPrice: toNumericString(lst.askingPrice),
        shippingPrice: lst.shippingPrice !== null ? toNumericString(lst.shippingPrice) : null,
        currency: lst.currency,
        condition: lst.condition,
        completeness: lst.completeness,
        edition: lst.edition ?? null,
        region: lst.region,
        inStock: lst.inStock,
        listingUrl: lst.listingUrl,
        lastCheckedAt: new Date(lst.lastCheckedAt),
        isMockData: lst.isMockData,
      })
      .onConflictDoUpdate({
        target: schema.productListings.id,
        set: {
          title: lst.title,
          askingPrice: toNumericString(lst.askingPrice),
          shippingPrice: lst.shippingPrice !== null ? toNumericString(lst.shippingPrice) : null,
          currency: lst.currency,
          condition: lst.condition,
          completeness: lst.completeness,
          edition: lst.edition ?? null,
          region: lst.region,
          inStock: lst.inStock,
          listingUrl: lst.listingUrl,
          lastCheckedAt: new Date(lst.lastCheckedAt),
          updatedAt: new Date(),
        },
      });

    await db
      .insert(schema.priceObservations)
      .values({
        id: `obs-seed-${lst.id}`,
        listingId: lst.id,
        askingPrice: toNumericString(lst.askingPrice),
        shippingPrice: lst.shippingPrice !== null ? toNumericString(lst.shippingPrice) : null,
        currency: lst.currency,
        inStock: lst.inStock,
        observedAt: new Date(lst.lastCheckedAt),
      })
      .onConflictDoNothing();
  }

  console.log(`Seeding ${completedSales.length} completed_sales...`);
  for (const sale of completedSales) {
    await db
      .insert(schema.completedSales)
      .values({
        id: sale.id,
        itemId: sale.itemId,
        sourceRecordId: getSaleSourceId(sale.sourceName),
        soldPrice: toNumericString(sale.soldPrice),
        currency: sale.currency,
        condition: sale.condition,
        completeness: sale.completeness,
        soldDate: sale.soldDate,
        sourceName: sale.sourceName,
        isOutlier: false,
        isMockData: sale.isMockData,
      })
      .onConflictDoUpdate({
        target: schema.completedSales.id,
        set: {
          soldPrice: toNumericString(sale.soldPrice),
          currency: sale.currency,
          condition: sale.condition,
          completeness: sale.completeness,
          soldDate: sale.soldDate,
          sourceName: sale.sourceName,
        },
      });
  }

  console.log(`Seeding ${marketEstimates.length} market_estimates and tiers...`);
  for (const est of marketEstimates) {
    const estId = `est-${est.itemId}-${est.currency.toLowerCase()}`;
    await db
      .insert(schema.marketEstimates)
      .values({
        id: estId,
        itemId: est.itemId,
        currency: est.currency,
        condition: est.condition,
        completeness: est.completeness,
        estimatedLow: toNumericString(est.estimatedLow),
        estimatedMedian: toNumericString(est.estimatedMedian),
        estimatedHigh: toNumericString(est.estimatedHigh),
        comparableSalesCount: est.comparableSalesCount,
        calculationMethod: 'mock_seed',
        isMockData: est.isMockData,
        updatedAt: new Date(est.updatedAt),
      })
      .onConflictDoUpdate({
        target: schema.marketEstimates.id,
        set: {
          condition: est.condition,
          completeness: est.completeness,
          estimatedLow: toNumericString(est.estimatedLow),
          estimatedMedian: toNumericString(est.estimatedMedian),
          estimatedHigh: toNumericString(est.estimatedHigh),
          comparableSalesCount: est.comparableSalesCount,
          updatedAt: new Date(est.updatedAt),
        },
      });

    for (const [idx, tier] of (est.conditionTiers ?? []).entries()) {
      const tierSlug = tier.tierLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      await db
        .insert(schema.marketEstimateTiers)
        .values({
          id: `${estId}-${tierSlug}`,
          marketEstimateId: estId,
          tierLabel: tier.tierLabel,
          completenessNote: tier.completenessNote,
          estimatedMedian: toNumericString(tier.estimatedMedian),
          sampleCount: tier.sampleCount,
          sortOrder: idx,
        })
        .onConflictDoUpdate({
          target: schema.marketEstimateTiers.id,
          set: {
            completenessNote: tier.completenessNote,
            estimatedMedian: toNumericString(tier.estimatedMedian),
            sampleCount: tier.sampleCount,
            sortOrder: idx,
          },
        });
    }
  }

  console.log('Database seed complete.');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
