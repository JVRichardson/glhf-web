import { describe, expect, it } from 'vitest';
import {
  applyNormalizedVariants,
  buildDisambiguationPrompt,
  buildGroundedInsightsPrompt,
  formatAiProvenanceLabel,
  validateDisambiguationChoice,
  validateGroundedInsights,
} from '@/lib/ingestion/enrichment/aiEnricher';

describe('grounded AI enrichment guardrails', () => {
  it('accepts only exact candidate IDs and rejects low-confidence or hallucinated matches', () => {
    const candidates = [
      { id: 'igdb-100', title: 'Alien vs. Predator', releaseYear: 1994, detail: 'Arcade' },
      { id: 'igdb-200', title: 'Alien vs. Predator', releaseYear: 1993, detail: 'SNES' },
    ];

    const prompt = buildDisambiguationPrompt({
      target: {
        name: 'Alien vs. Predator (1994 Arcade)',
        category: 'video-games',
        releaseYear: 1994,
        region: 'WW',
        description: 'Capcom CPS-2 arcade beat-em-up.',
      },
      sourceName: 'IGDB',
      candidates,
    });
    expect(prompt).toContain('igdb-100');
    expect(prompt).toContain('Never invent IDs');

    expect(
      validateDisambiguationChoice(
        { matchedCandidateId: 'igdb-100', confidence: 'high', reason: 'Matches 1994 Arcade' },
        candidates
      ).candidateId
    ).toBe('igdb-100');

    expect(
      validateDisambiguationChoice(
        { matchedCandidateId: 'igdb-999', confidence: 'high', reason: 'Hallucinated ID' },
        candidates
      ).candidateId
    ).toBeNull();

    expect(
      validateDisambiguationChoice(
        { matchedCandidateId: 'igdb-200', confidence: 'low', reason: 'Uncertain' },
        candidates
      ).candidateId
    ).toBeNull();
  });

  it('normalizes variants strictly by sourceIndex without overwriting barcodes or artwork URLs', () => {
    const original = [
      {
        variantName: 'Street Fighter II (SNES · PAL / AU)',
        region: 'PAL / AU',
        edition: 'SNES',
        skuOrBarcode: '045496830106',
        identifiers: [{ type: 'UPC' as const, value: '045496830106' }],
        imageUrls: ['https://cdn.example.com/snes-front.jpg'],
      },
    ];

    const normalized = applyNormalizedVariants(original, {
      variants: [
        {
          sourceIndex: 0,
          variantName: 'Street Fighter II — SNES PAL Australia',
          region: 'PAL / AU',
          edition: 'SNES',
          packagingType: 'Cartridge Box',
        },
        {
          sourceIndex: 99, // unknown index must be ignored (no invented variants)
          variantName: 'Invented Limited Edition',
          region: 'JP',
          edition: 'Special',
        },
      ],
    });

    expect(normalized.length).toBe(1);
    expect(normalized[0].variantName).toBe('Street Fighter II — SNES PAL Australia');
    expect(normalized[0].packagingType).toBe('Cartridge Box');
    expect(normalized[0].skuOrBarcode).toBe('045496830106');
    expect(normalized[0].identifiers).toEqual([{ type: 'UPC', value: '045496830106' }]);
    expect(normalized[0].imageUrls).toEqual(['https://cdn.example.com/snes-front.jpg']);
  });

  it('validates grounded insights strictly against canonical DB allowlists and blocks self-links', () => {
    const prompt = buildGroundedInsightsPrompt({
      target: {
        id: 'item-avp-arcade-1994',
        name: 'Alien vs. Predator (1994 Arcade)',
        category: 'video-games',
        releaseYear: 1994,
        description: '',
      },
      sourceTexts: ['Capcom released Alien vs. Predator for CPS-2 in 1994 featuring Major Linn Kurosawa.'],
      canonicalItems: [
        { id: 'item-avp-arcade-1994', name: 'Alien vs. Predator (1994 Arcade)' },
        { id: 'item-cps2-a-board', name: 'Capcom CPS-2 A-Board' },
      ],
      canonicalCharacters: [{ id: 'char-linn', name: 'Major Linn Kurosawa' }],
      canonicalFranchises: [{ id: 'fr-avp', name: 'Alien vs. Predator' }],
    });
    expect(prompt).toContain('NEVER generate prices');
    expect(formatAiProvenanceLabel('gemini')).toBe('Gemini (grounded)');
    expect(formatAiProvenanceLabel('openai')).toBe('OpenAI (grounded)');

    const validated = validateGroundedInsights(
      {
        conciseSummary:
          'Released by Capcom in 1994 for CPS-2, Alien vs. Predator is a sci-fi arcade beat-em-up starring Major Linn Kurosawa.',
        aliases: ['AvP Arcade', 'AvP CPS-2'],
        relationships: [
          { targetItemId: 'item-cps2-a-board', type: 'compatible_with', label: 'Runs on CPS-2' },
          { targetItemId: 'item-avp-arcade-1994', type: 'related_to', label: 'Self link blocked' },
          { targetItemId: 'item-hallucinated', type: 'sequel_to', label: 'Must be stripped' },
        ],
        characterIds: ['char-linn', 'char-fake'],
        franchiseIds: ['fr-avp', 'fr-fake'],
      },
      {
        targetItemId: 'item-avp-arcade-1994',
        items: [
          { id: 'item-avp-arcade-1994', name: 'Alien vs. Predator (1994 Arcade)' },
          { id: 'item-cps2-a-board', name: 'Capcom CPS-2 A-Board' },
        ],
        characters: [{ id: 'char-linn', name: 'Major Linn Kurosawa' }],
        franchises: [{ id: 'fr-avp', name: 'Alien vs. Predator' }],
      }
    );

    expect(validated.relationships).toEqual([
      { targetItemId: 'item-cps2-a-board', type: 'compatible_with', label: 'Runs on CPS-2' },
    ]);
    expect(validated.characterIds).toEqual(['char-linn']);
    expect(validated.franchiseIds).toEqual(['fr-avp']);
    expect(validated.aliases).toEqual(['AvP Arcade', 'AvP CPS-2']);
  });
});
