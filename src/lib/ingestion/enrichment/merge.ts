import type { ItemIdentifier } from '@/types/collectibles';
import type { EnrichmentPatch } from '@/lib/ingestion/enrichment/types';

/**
 * Only fills missing or very short descriptions so curated/editorial copy is never overwritten.
 */
export function shouldReplaceDescription(
  current: string,
  candidate?: string
): boolean {
  if (!candidate) return false;
  const cleanCurrent = current.trim();
  const cleanCandidate = candidate.trim();
  if (!cleanCandidate) return false;
  return cleanCurrent.length < 40 && cleanCandidate.length > cleanCurrent.length;
}

/**
 * Additive merge: keeps all existing keys with non-empty values, adds missing keys,
 * and unions string arrays (like `alternativeNames`, `enrichmentSources`, `platforms`).
 */
export function mergeAttributesNonDestructive(
  current: Record<string, unknown>,
  patch: EnrichmentPatch
): {
  merged: Record<string, unknown>;
  addedKeys: string[];
} {
  const merged: Record<string, unknown> = { ...current };
  const addedKeys: string[] = [];

  for (const [key, value] of Object.entries(patch.attributes ?? {})) {
    if (value === null || value === undefined || value === '') continue;

    const existing = merged[key];
    if (Array.isArray(value)) {
      const existingArr = Array.isArray(existing)
        ? existing.filter((entry): entry is string => typeof entry === 'string')
        : [];
      const incomingArr = value.filter(
        (entry): entry is string => typeof entry === 'string' && entry.trim().length > 0
      );
      const union = Array.from(new Set([...existingArr, ...incomingArr]));
      if (union.length > existingArr.length) {
        merged[key] = union;
        addedKeys.push(key);
      }
      continue;
    }

    if (existing === null || existing === undefined || existing === '') {
      merged[key] = value;
      addedKeys.push(key);
    }
  }

  // Always track which enrichment sources contributed metadata
  const existingSources = Array.isArray(merged.enrichmentSources)
    ? merged.enrichmentSources.filter((s): s is string => typeof s === 'string')
    : [];
  if (!existingSources.includes(patch.sourceName)) {
    merged.enrichmentSources = [...existingSources, patch.sourceName];
  }

  return { merged, addedKeys };
}

export function mergeIdentifiers(
  existing: ItemIdentifier[],
  incoming: ItemIdentifier[]
): {
  merged: ItemIdentifier[];
  addedCount: number;
} {
  const seen = new Set(existing.map((id) => `${id.type}:${id.value.toLowerCase()}`));
  const merged = [...existing];
  let addedCount = 0;

  for (const ident of incoming) {
    const cleanVal = ident.value.trim();
    if (!cleanVal) continue;
    const key = `${ident.type}:${cleanVal.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ ...ident, value: cleanVal });
    addedCount += 1;
  }

  return { merged, addedCount };
}

export function dedupeNewImageUrls(existingUrls: string[], incomingUrls: string[]): string[] {
  const seen = new Set(existingUrls.map((u) => u.trim()));
  const added: string[] = [];

  for (const url of incomingUrls) {
    const clean = url.trim();
    if (!clean.startsWith('http') || seen.has(clean)) continue;
    seen.add(clean);
    added.push(clean);
  }

  return added;
}

/**
 * Strips parenthetical edition tags and physical-media/hardware suffixes so external
 * API searches match mock/collector titles cleanly (e.g. "Super Street Fighter II Turbo
 * (1994 CPS-2 B-Board)" -> "Super Street Fighter II Turbo").
 */
export function cleanSearchTitle(name: string): string {
  const cleaned = name
    .replace(/\([^)]*\)/g, ' ')
    .replace(
      /\b(4k ultra hd|4k uhd|unrated|blu-?ray|dvd|steelbook|collector'?s edition|special edition|region\s*[a-z0-9]+|midway y-unit|cps-?1|cps-?2|b-board|a-board|arcade pcb|pcb)\b/gi,
      ' '
    )
    .replace(/[+'–—-]+$/g, ' ')
    .replace(/\s+\+\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned.length >= 2 ? cleaned : name.trim();
}
