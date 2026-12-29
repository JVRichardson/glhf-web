import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import {
  characters,
  franchises,
  getDb,
  itemCharacters,
  itemFranchises,
  itemImages,
  itemRelationships,
  items,
  itemVariants,
} from '@/db';
import { slugify } from '@/lib/ingestion/promoter';
import {
  extractGroundedInsights,
  formatAiProvenanceLabel,
  normalizeVariantsWithAi,
} from '@/lib/ingestion/enrichment/aiEnricher';
import {
  dedupeNewImageUrls,
  mergeAttributesNonDestructive,
  mergeIdentifiers,
  shouldReplaceDescription,
} from '@/lib/ingestion/enrichment/merge';
import { igdbEnrichmentAdapter } from '@/lib/ingestion/enrichment/igdb';
import { theGamesDbEnrichmentAdapter } from '@/lib/ingestion/enrichment/theGamesDb';
import { tmdbEnrichmentAdapter } from '@/lib/ingestion/enrichment/tmdb';
import { wikipediaEnrichmentAdapter } from '@/lib/ingestion/enrichment/wikipedia';
import type {
  EnrichmentAdapter,
  EnrichmentItemSummary,
  EnrichmentSourceId,
  EnrichmentTarget,
  EnrichmentVariantDraft,
} from '@/lib/ingestion/enrichment/types';
import type { ItemIdentifier, RelationshipType } from '@/types/collectibles';

const ADAPTERS: Readonly<Record<EnrichmentSourceId, EnrichmentAdapter>> = {
  wikipedia: wikipediaEnrichmentAdapter,
  tmdb: tmdbEnrichmentAdapter,
  igdb: igdbEnrichmentAdapter,
  thegamesdb: theGamesDbEnrichmentAdapter,
};

export interface RunEnrichmentOptions {
  itemIds?: string[];
  slug?: string;
  limit?: number;
  sources?: EnrichmentSourceId[];
  dryRun?: boolean;
  useAi?: boolean;
  aiProvider?: string;
}

export async function runEnrichment(options: RunEnrichmentOptions = {}) {
  const db = getDb();
  const useAi = Boolean(options.useAi);
  const requestedSources =
    options.sources && options.sources.length > 0
      ? options.sources
      : (['wikipedia', 'tmdb', 'igdb', 'thegamesdb'] as EnrichmentSourceId[]);

  const activeAdapters = requestedSources
    .map((id) => ADAPTERS[id])
    .filter((adapter) => adapter && adapter.isConfigured());

  const skippedSources = requestedSources.filter((id) => !ADAPTERS[id]?.isConfigured());

  const [allCatalogueItems, allCharacters, allFranchises] = await Promise.all([
    db.select({ id: items.id, slug: items.slug, name: items.name }).from(items),
    useAi ? db.select({ id: characters.id, name: characters.name }).from(characters) : Promise.resolve([]),
    useAi ? db.select({ id: franchises.id, name: franchises.name }).from(franchises) : Promise.resolve([]),
  ]);
  const itemByLowerName = new Map(
    allCatalogueItems.map((i) => [i.name.trim().toLowerCase(), i])
  );

  let targetRows = await db.select().from(items);
  if (options.slug) {
    targetRows = targetRows.filter((r) => r.slug === options.slug);
  } else if (options.itemIds && options.itemIds.length > 0) {
    const idSet = new Set(options.itemIds);
    targetRows = targetRows.filter((r) => idSet.has(r.id));
  }
  if (options.limit !== undefined && options.limit > 0) {
    targetRows = targetRows.slice(0, options.limit);
  }

  const summaries: EnrichmentItemSummary[] = [];

  for (const row of targetRows) {
    const [imgRows, variantRows] = await Promise.all([
      db.select().from(itemImages).where(eq(itemImages.itemId, row.id)),
      db.select().from(itemVariants).where(eq(itemVariants.itemId, row.id)),
    ]);

    let currentDescription = row.description;
    let currentAttrs: Record<string, unknown> = { ...(row.categoryAttributes ?? {}) };
    const existingImageUrls = imgRows.map((img) => img.url);
    const existingVariantSlugs = new Set(variantRows.map((v) => v.slug));
    const existingVariantKeys = new Set(
      variantRows.map((v) => `${v.variantName.toLowerCase()}::${v.region.toLowerCase()}`)
    );

    const existingIdentifiers: ItemIdentifier[] = [];
    for (const v of variantRows) {
      const rawIds = v.variantAttributes?.identifiers;
      if (Array.isArray(rawIds)) {
        for (const entry of rawIds as ItemIdentifier[]) {
          if (entry && typeof entry.type === 'string' && typeof entry.value === 'string') {
            existingIdentifiers.push(entry);
          }
        }
      }
    }

    const summary: EnrichmentItemSummary = {
      itemId: row.id,
      slug: row.slug,
      name: row.name,
      sourcesApplied: [],
      aiUsed: false,
      descriptionUpdated: false,
      attributesAdded: [],
      imagesAdded: 0,
      variantsAdded: 0,
      identifiersAdded: 0,
      relationshipsAdded: 0,
      charactersLinked: 0,
      franchisesLinked: 0,
      errors: [],
    };

    const fetchedSourceTexts: string[] = [];
    const collectedNewImages: string[] = [];
    const collectedIdentifiers: ItemIdentifier[] = [...existingIdentifiers];
    let collectedVariants: EnrichmentVariantDraft[] = [];
    const variantImageOwner = new Map<string, string>(); // imageUrl -> variantId
    const collectedLinks: Array<{
      targetItemId: string;
      type: RelationshipType;
      label: string;
    }> = [];
    const collectedCharacterIds: string[] = [];
    const collectedFranchiseIds: string[] = [];

    for (const adapter of activeAdapters) {
      if (!adapter.categories.includes(row.category)) continue;

      const target: EnrichmentTarget = {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: currentDescription,
        category: row.category,
        releaseYear: row.releaseYear,
        region: row.region,
        categoryAttributes: currentAttrs,
        existingImageUrls: [...existingImageUrls, ...collectedNewImages],
        existingIdentifiers: collectedIdentifiers,
        useAi,
        aiProvider: options.aiProvider,
      };

      try {
        const patch = await adapter.enrich(target);
        if (!patch) continue;

        summary.sourcesApplied.push(patch.sourceName);
        if (patch.description && patch.description.trim().length > 20) {
          fetchedSourceTexts.push(`[${patch.sourceName}] ${patch.description.trim()}`);
        }

        if (shouldReplaceDescription(currentDescription, patch.description)) {
          currentDescription = patch.description!.trim();
          summary.descriptionUpdated = true;
        }

        const attrMerge = mergeAttributesNonDestructive(currentAttrs, patch);
        currentAttrs = attrMerge.merged;
        summary.attributesAdded.push(...attrMerge.addedKeys);

        if (patch.identifiers?.length) {
          const idMerge = mergeIdentifiers(collectedIdentifiers, patch.identifiers);
          collectedIdentifiers.length = 0;
          collectedIdentifiers.push(...idMerge.merged);
          summary.identifiersAdded += idMerge.addedCount;
        }

        if (patch.images?.length) {
          const newUrls = dedupeNewImageUrls(
            [...existingImageUrls, ...collectedNewImages],
            patch.images
          );
          collectedNewImages.push(...newUrls);
          summary.imagesAdded += newUrls.length;
        }

        for (const variant of patch.variants ?? []) {
          const key = `${variant.variantName.toLowerCase()}::${variant.region.toLowerCase()}`;
          if (existingVariantKeys.has(key)) continue;
          existingVariantKeys.add(key);
          collectedVariants.push(variant);
          summary.variantsAdded += 1;
        }

        for (const link of patch.relatedLinks ?? []) {
          const matched = itemByLowerName.get(link.targetName.trim().toLowerCase());
          if (!matched || matched.id === row.id) continue;
          collectedLinks.push({
            targetItemId: matched.id,
            type: link.type,
            label: link.label,
          });
          summary.relationshipsAdded += 1;
        }
      } catch (err) {
        summary.errors.push(
          `${adapter.name}: ${err instanceof Error ? err.message : String(err)}`
        );
      }

      // Gentle rate-limit spacing between external API calls
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    // Opt-in grounded AI structuring pass (never invents facts, prices, barcodes, or image URLs)
    if (useAi) {
      let aiProvenance: string | null = null;

      if (collectedVariants.length > 0) {
        try {
          const normalized = await normalizeVariantsWithAi(
            row.name,
            collectedVariants,
            options.aiProvider
          );
          collectedVariants = normalized.variants;
          aiProvenance = formatAiProvenanceLabel(normalized.provider);
          summary.aiUsed = true;
        } catch (err) {
          summary.errors.push(
            `AI variant normalization: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }

      if (fetchedSourceTexts.length > 0) {
        try {
          const insightRes = await extractGroundedInsights({
            target: {
              id: row.id,
              name: row.name,
              category: row.category,
              releaseYear: row.releaseYear,
              description: currentDescription,
            },
            sourceTexts: fetchedSourceTexts,
            canonicalItems: allCatalogueItems.map((i) => ({ id: i.id, name: i.name })),
            canonicalCharacters: allCharacters,
            canonicalFranchises: allFranchises,
            provider: options.aiProvider,
          });

          if (insightRes) {
            aiProvenance = formatAiProvenanceLabel(insightRes.provider);
            summary.aiUsed = true;

            const { conciseSummary, aliases, relationships, characterIds, franchiseIds } =
              insightRes.insights;

            if (
              conciseSummary &&
              (currentDescription.trim().length < 40 || currentDescription.trim().length > 450)
            ) {
              currentDescription = conciseSummary;
              summary.descriptionUpdated = true;
            }

            if (aliases.length > 0) {
              const attrMerge = mergeAttributesNonDestructive(currentAttrs, {
                sourceId: 'wikipedia',
                sourceName: aiProvenance,
                attributes: { alternativeNames: aliases },
              });
              currentAttrs = attrMerge.merged;
              summary.attributesAdded.push(...attrMerge.addedKeys);
            }

            const existingLinkKeys = new Set(
              collectedLinks.map((l) => `${l.targetItemId}:${l.type}`)
            );
            for (const rel of relationships) {
              const key = `${rel.targetItemId}:${rel.type}`;
              if (existingLinkKeys.has(key)) continue;
              existingLinkKeys.add(key);
              collectedLinks.push(rel);
              summary.relationshipsAdded += 1;
            }

            collectedCharacterIds.push(...characterIds);
            collectedFranchiseIds.push(...franchiseIds);
            summary.charactersLinked += characterIds.length;
            summary.franchisesLinked += franchiseIds.length;
          }
        } catch (err) {
          summary.errors.push(
            `AI insights: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }

      if (aiProvenance) {
        const existingSources = Array.isArray(currentAttrs.enrichmentSources)
          ? currentAttrs.enrichmentSources.filter((s): s is string => typeof s === 'string')
          : [];
        if (!existingSources.includes(aiProvenance)) {
          currentAttrs.enrichmentSources = [...existingSources, aiProvenance];
        }
        if (!summary.sourcesApplied.includes(aiProvenance)) {
          summary.sourcesApplied.push(aiProvenance);
        }
      }
    }

    if (!options.dryRun && summary.sourcesApplied.length > 0) {
      await db
        .update(items)
        .set({
          description: currentDescription,
          categoryAttributes: currentAttrs,
          updatedAt: new Date(),
        })
        .where(eq(items.id, row.id));

      // Insert new platform / regional release variants and map their dedicated artwork URLs
      const existingVariantIdByKey = new Map(
        variantRows.map((v) => [`${v.variantName.toLowerCase()}::${v.region.toLowerCase()}`, v.id])
      );
      for (const variant of collectedVariants) {
        const key = `${variant.variantName.toLowerCase()}::${variant.region.toLowerCase()}`;
        const vSlug = slugify(`${row.slug}-${variant.variantName}`).slice(0, 150);
        if (!vSlug) continue;
        let vId = existingVariantIdByKey.get(key);
        if (!vId && !existingVariantSlugs.has(vSlug)) {
          existingVariantSlugs.add(vSlug);
          vId = `var-${crypto.createHash('sha1').update(vSlug).digest('hex').slice(0, 12)}`;
          await db
            .insert(itemVariants)
            .values({
              id: vId,
              itemId: row.id,
              slug: vSlug,
              variantName: variant.variantName,
              region: variant.region,
              edition: variant.edition ?? null,
              packagingType: variant.packagingType ?? null,
              skuOrBarcode: variant.skuOrBarcode ?? null,
              releaseYear: variant.releaseYear ?? row.releaseYear,
              variantAttributes: variant.identifiers?.length
                ? { identifiers: variant.identifiers }
                : {},
              isDefault: false,
            })
            .onConflictDoNothing();
          existingVariantIdByKey.set(key, vId);
        }

        if (vId && variant.imageUrls?.length) {
          for (const url of variant.imageUrls) {
            const cleanUrl = url.trim();
            if (cleanUrl.startsWith('http') && !variantImageOwner.has(cleanUrl)) {
              variantImageOwner.set(cleanUrl, vId);
            }
          }
        }
      }

      // Append new images after existing sort orders, binding variantId when platform-specific
      let nextSortOrder =
        imgRows.reduce((max, img) => Math.max(max, img.sortOrder), -1) + 1;
      for (const url of collectedNewImages) {
        await db.insert(itemImages).values({
          id: `${row.id}-img-enr-${crypto.createHash('sha1').update(url).digest('hex').slice(0, 8)}`,
          itemId: row.id,
          variantId: variantImageOwner.get(url) ?? null,
          url,
          altText: row.name,
          sortOrder: nextSortOrder++,
          isPrimary: false,
        });
      }

      // Backfill variantId on any previously unlinked image now claimed by a platform variant
      for (const existingImg of imgRows) {
        if (!existingImg.variantId) {
          const ownerId = variantImageOwner.get(existingImg.url);
          if (ownerId) {
            await db
              .update(itemImages)
              .set({ variantId: ownerId })
              .where(eq(itemImages.id, existingImg.id));
          }
        }
      }

      // Upsert default variant to hold cross-source identifiers (IMDb, TMDB, IGDB, Wikidata, TGDB)
      if (summary.identifiersAdded > 0) {
        const defaultVariant = variantRows.find((v) => v.isDefault);
        if (defaultVariant) {
          await db
            .update(itemVariants)
            .set({
              variantAttributes: {
                ...(defaultVariant.variantAttributes ?? {}),
                identifiers: collectedIdentifiers,
              },
              updatedAt: new Date(),
            })
            .where(eq(itemVariants.id, defaultVariant.id));
        } else {
          await db
            .insert(itemVariants)
            .values({
              id: `${row.id}-default`,
              itemId: row.id,
              slug: `${row.slug}-default`,
              variantName: `${row.name} (Standard)`,
              region: row.region,
              releaseYear: row.releaseYear,
              variantAttributes: { identifiers: collectedIdentifiers },
              isDefault: true,
            })
            .onConflictDoNothing();
        }
      }

      // Insert validated character & franchise links idempotently
      for (const characterId of collectedCharacterIds) {
        await db
          .insert(itemCharacters)
          .values({ itemId: row.id, characterId })
          .onConflictDoNothing();
      }
      for (const franchiseId of collectedFranchiseIds) {
        await db
          .insert(itemFranchises)
          .values({ itemId: row.id, franchiseId })
          .onConflictDoNothing();
      }

      // Insert matched item relationships idempotently
      for (const link of collectedLinks) {
        const relId = `rel-${crypto
          .createHash('sha1')
          .update(`${row.id}:${link.targetItemId}:${link.type}`)
          .digest('hex')
          .slice(0, 12)}`;
        await db
          .insert(itemRelationships)
          .values({
            id: relId,
            sourceItemId: row.id,
            targetItemId: link.targetItemId,
            type: link.type,
            label: link.label,
          })
          .onConflictDoNothing();
      }
    }

    summaries.push(summary);
  }

  return {
    dryRun: Boolean(options.dryRun),
    useAi,
    itemsScanned: targetRows.length,
    activeSources: activeAdapters.map((a) => a.id),
    skippedSources,
    summaries,
  };
}
