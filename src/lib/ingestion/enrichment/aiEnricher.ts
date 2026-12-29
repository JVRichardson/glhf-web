import { z } from 'zod';
import {
  callStructuredLlm,
  extractJsonObject,
  type AgentProvider,
} from '@/lib/ingestion/agent';
import type {
  EnrichmentTarget,
  EnrichmentVariantDraft,
} from '@/lib/ingestion/enrichment/types';
import type { RelationshipType } from '@/types/collectibles';

export interface CandidateSummary {
  id: string;
  title: string;
  releaseYear?: number | null;
  summary?: string;
  detail?: string;
}

export interface CanonicalEntityRef {
  id: string;
  name: string;
}

export const disambiguationResultSchema = z.object({
  matchedCandidateId: z.string().trim().min(1).nullable(),
  confidence: z.enum(['high', 'medium', 'low']).default('medium'),
  reason: z.string().trim().max(240).default(''),
});

export const normalizedVariantSchema = z.object({
  sourceIndex: z.number().int().min(0),
  variantName: z.string().trim().min(1).max(160),
  region: z.string().trim().min(1).max(60),
  edition: z.string().trim().max(80).nullable().optional(),
  packagingType: z.string().trim().max(80).nullable().optional(),
});

export const variantNormalizationResponseSchema = z.object({
  variants: z.array(normalizedVariantSchema).max(20),
});

const ALLOWED_REL_TYPES = [
  'based_on',
  'sequel_to',
  'prequel_to',
  'compatible_with',
  'same_product_different_edition',
  'related_to',
  'part_of_series',
] as const;

export const groundedInsightsSchema = z.object({
  conciseSummary: z.string().trim().min(20).max(520).nullable().optional(),
  aliases: z.array(z.string().trim().min(1).max(100)).max(8).default([]),
  relationships: z
    .array(
      z.object({
        targetItemId: z.string().trim().min(1),
        type: z.enum(ALLOWED_REL_TYPES),
        label: z.string().trim().min(1).max(80),
      })
    )
    .max(8)
    .default([]),
  characterIds: z.array(z.string().trim().min(1)).max(8).default([]),
  franchiseIds: z.array(z.string().trim().min(1)).max(4).default([]),
});

export type DisambiguationResult = z.infer<typeof disambiguationResultSchema>;
export type GroundedInsights = z.infer<typeof groundedInsightsSchema>;

export function formatAiProvenanceLabel(provider: AgentProvider): string {
  return provider === 'gemini' ? 'Gemini (grounded)' : 'OpenAI (grounded)';
}

export function buildDisambiguationPrompt(params: {
  target: Pick<EnrichmentTarget, 'name' | 'category' | 'releaseYear' | 'region' | 'description'>;
  sourceName: string;
  candidates: CandidateSummary[];
}): string {
  return [
    'You are matching an existing collectibles catalogue item to candidate API records.',
    'STRICT RULE: Choose ONLY one candidate "id" from the list below, or return null if none match accurately.',
    'Never invent IDs, titles, prices, barcodes, or URLs. Distinguish arcade vs console vs film carefully.',
    '',
    `Target item: ${JSON.stringify({
      name: params.target.name,
      category: params.target.category,
      releaseYear: params.target.releaseYear,
      region: params.target.region,
      description: params.target.description.slice(0, 260),
    })}`,
    `Source: ${params.sourceName}`,
    `Candidates: ${JSON.stringify(
      params.candidates.map((c) => ({
        id: c.id,
        title: c.title,
        releaseYear: c.releaseYear ?? null,
        detail: c.detail ?? null,
        summary: (c.summary ?? '').slice(0, 220),
      }))
    )}`,
    '',
    'Return strictly valid JSON:',
    '{ "matchedCandidateId": "<exact id or null>", "confidence": "high"|"medium"|"low", "reason": "brief reason" }',
  ].join('\n');
}

export function validateDisambiguationChoice(
  raw: unknown,
  candidates: CandidateSummary[]
): { candidateId: string | null; confidence: 'high' | 'medium' | 'low'; reason: string } {
  const parsed = disambiguationResultSchema.parse(raw);
  if (!parsed.matchedCandidateId) {
    return { candidateId: null, confidence: parsed.confidence, reason: parsed.reason };
  }
  const allowedIds = new Set(candidates.map((c) => c.id));
  if (!allowedIds.has(parsed.matchedCandidateId) || parsed.confidence === 'low') {
    return { candidateId: null, confidence: parsed.confidence, reason: parsed.reason };
  }
  return {
    candidateId: parsed.matchedCandidateId,
    confidence: parsed.confidence,
    reason: parsed.reason,
  };
}

export async function disambiguateCandidate(params: {
  target: Pick<EnrichmentTarget, 'name' | 'category' | 'releaseYear' | 'region' | 'description'>;
  sourceName: string;
  candidates: CandidateSummary[];
  provider?: string;
}): Promise<{ candidateId: string | null; provider: AgentProvider } | null> {
  if (params.candidates.length === 0) return null;
  const prompt = buildDisambiguationPrompt(params);
  const { provider, rawText } = await callStructuredLlm(prompt, params.provider);
  const choice = validateDisambiguationChoice(extractJsonObject(rawText), params.candidates);
  return { candidateId: choice.candidateId, provider };
}

export function buildVariantNormalizationPrompt(
  itemName: string,
  variants: EnrichmentVariantDraft[]
): string {
  return [
    'You are normalizing edition/platform variant strings for an Australian collectibles database.',
    'STRICT RULE: Preserve every sourceIndex 1-to-1. Do NOT invent new variants, barcodes, UPC/EAN/GTIN/ACN, prices, or image URLs.',
    '',
    `Item: ${itemName}`,
    `Input variants: ${JSON.stringify(
      variants.map((v, idx) => ({
        sourceIndex: idx,
        variantName: v.variantName,
        region: v.region,
        edition: v.edition ?? null,
        releaseYear: v.releaseYear ?? null,
      }))
    )}`,
    '',
    'Return strictly valid JSON:',
    '{ "variants": [{ "sourceIndex": 0, "variantName": "Clean name", "region": "PAL / AU", "edition": "SNES", "packagingType": "Cartridge Box or null" }] }',
  ].join('\n');
}

export function applyNormalizedVariants(
  original: EnrichmentVariantDraft[],
  raw: unknown
): EnrichmentVariantDraft[] {
  const parsed = variantNormalizationResponseSchema.parse(raw);
  const byIndex = new Map(parsed.variants.map((entry) => [entry.sourceIndex, entry]));

  return original.map((orig, idx) => {
    const norm = byIndex.get(idx);
    if (!norm) return orig;
    return {
      ...orig,
      variantName: norm.variantName || orig.variantName,
      region: norm.region || orig.region,
      edition: norm.edition ?? orig.edition,
      // Explicitly preserve original identifiers/barcodes/artwork untouched
      skuOrBarcode: orig.skuOrBarcode,
      identifiers: orig.identifiers,
      imageUrls: orig.imageUrls,
      packagingType: norm.packagingType ?? orig.packagingType,
    };
  });
}

export async function normalizeVariantsWithAi(
  itemName: string,
  variants: EnrichmentVariantDraft[],
  provider?: string
): Promise<{ variants: EnrichmentVariantDraft[]; provider: AgentProvider }> {
  const prompt = buildVariantNormalizationPrompt(itemName, variants);
  const res = await callStructuredLlm(prompt, provider);
  return {
    variants: applyNormalizedVariants(variants, extractJsonObject(res.rawText)),
    provider: res.provider,
  };
}

export function buildGroundedInsightsPrompt(params: {
  target: Pick<EnrichmentTarget, 'id' | 'name' | 'category' | 'releaseYear' | 'description'>;
  sourceTexts: string[];
  canonicalItems: CanonicalEntityRef[];
  canonicalCharacters: CanonicalEntityRef[];
  canonicalFranchises: CanonicalEntityRef[];
}): string {
  return [
    'You are a grounded metadata structurer for an Australian collectibles archive.',
    'STRICT RULES:',
    '- Rely ONLY on the provided source texts below. Do NOT invent facts.',
    '- NEVER generate prices, estimates, completed sales, barcodes, or image URLs.',
    '- For relationships, characterIds, and franchiseIds, ONLY output exact IDs from the provided canonical lists.',
    '- Keep conciseSummary to 2-3 clean collector-focused sentences grounded in the source text, or null if insufficient text.',
    '',
    `Target item: ${JSON.stringify({
      id: params.target.id,
      name: params.target.name,
      category: params.target.category,
      releaseYear: params.target.releaseYear,
    })}`,
    `Source texts:\n${params.sourceTexts.map((t) => `- ${t.slice(0, 1200)}`).join('\n')}`,
    '',
    `Canonical items (id | name):\n${params.canonicalItems.slice(0, 80).map((i) => `${i.id} | ${i.name}`).join('\n')}`,
    `Canonical characters (id | name):\n${params.canonicalCharacters.slice(0, 80).map((c) => `${c.id} | ${c.name}`).join('\n')}`,
    `Canonical franchises (id | name):\n${params.canonicalFranchises.slice(0, 50).map((f) => `${f.id} | ${f.name}`).join('\n')}`,
    '',
    'Return strictly valid JSON:',
    '{',
    '  "conciseSummary": "2-3 sentence summary or null",',
    '  "aliases": ["alternate title or common abbreviation"],',
    '  "relationships": [{ "targetItemId": "<exact id>", "type": "based_on|sequel_to|prequel_to|compatible_with|same_product_different_edition|related_to|part_of_series", "label": "Short label" }],',
    '  "characterIds": ["<exact id>"],',
    '  "franchiseIds": ["<exact id>"]',
    '}',
  ].join('\n');
}

export function validateGroundedInsights(
  raw: unknown,
  allowlists: {
    targetItemId: string;
    items: CanonicalEntityRef[];
    characters: CanonicalEntityRef[];
    franchises: CanonicalEntityRef[];
  }
): {
  conciseSummary: string | null;
  aliases: string[];
  relationships: Array<{ targetItemId: string; type: RelationshipType; label: string }>;
  characterIds: string[];
  franchiseIds: string[];
} {
  const parsed = groundedInsightsSchema.parse(raw);
  const validItems = new Set(allowlists.items.map((i) => i.id));
  const validChars = new Set(allowlists.characters.map((c) => c.id));
  const validFranchises = new Set(allowlists.franchises.map((f) => f.id));

  const relationships = parsed.relationships.filter(
    (rel) => rel.targetItemId !== allowlists.targetItemId && validItems.has(rel.targetItemId)
  );
  const characterIds = Array.from(
    new Set(parsed.characterIds.filter((id) => validChars.has(id)))
  );
  const franchiseIds = Array.from(
    new Set(parsed.franchiseIds.filter((id) => validFranchises.has(id)))
  );
  const aliases = Array.from(
    new Set(parsed.aliases.map((a) => a.trim()).filter(Boolean))
  );

  return {
    conciseSummary: parsed.conciseSummary ?? null,
    aliases,
    relationships,
    characterIds,
    franchiseIds,
  };
}

export async function extractGroundedInsights(params: {
  target: Pick<EnrichmentTarget, 'id' | 'name' | 'category' | 'releaseYear' | 'description'>;
  sourceTexts: string[];
  canonicalItems: CanonicalEntityRef[];
  canonicalCharacters: CanonicalEntityRef[];
  canonicalFranchises: CanonicalEntityRef[];
  provider?: string;
}): Promise<{
  provider: AgentProvider;
  insights: ReturnType<typeof validateGroundedInsights>;
} | null> {
  const texts = params.sourceTexts.map((t) => t.trim()).filter((t) => t.length >= 25);
  if (texts.length === 0) return null;

  const prompt = buildGroundedInsightsPrompt({
    target: params.target,
    sourceTexts: texts,
    canonicalItems: params.canonicalItems,
    canonicalCharacters: params.canonicalCharacters,
    canonicalFranchises: params.canonicalFranchises,
  });

  const { provider, rawText } = await callStructuredLlm(prompt, params.provider);
  const insights = validateGroundedInsights(extractJsonObject(rawText), {
    targetItemId: params.target.id,
    items: params.canonicalItems,
    characters: params.canonicalCharacters,
    franchises: params.canonicalFranchises,
  });

  return { provider, insights };
}
