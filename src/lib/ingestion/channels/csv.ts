import fs from 'node:fs';
import path from 'node:path';
import type { IngestRecordInput } from '@/lib/ingestion/schemas';
import type { ChannelFetchOptions, SourceChannel } from '@/lib/ingestion/types';

/**
 * Simple RFC-4180-compatible single-line CSV parser for curated AU collectibles & sales imports.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

export function parseCsvRecords(csvText: string, sourceLabel: string): IngestRecordInput[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]);
  const records: IngestRecordInput[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? '';
    });

    const externalId = row.externalId || row.external_id || row.slug || `row-${i}`;
    records.push({
      sourceName: sourceLabel,
      sourceType: 'manual',
      externalId,
      externalUrl: row.externalUrl || row.external_url || undefined,
      verificationStatus: 'community',
      isMockData: false,
      rawPayload: row,
    });
  }

  return records;
}

/**
 * Curated manual CSV channel for AU toys, arcade PCBs, and verified completed sales logs.
 */
export const csvChannel: SourceChannel = {
  id: 'csv',
  name: 'Curated CSV Import',
  sourceType: 'manual',
  dataKind: 'mixed',
  license: 'Internal / user-verified records',
  commercialSafe: true,
  categories: [
    'video-games',
    'toys-figures',
    'movies-tv',
    'gaming-hardware',
    'other-collectibles',
  ],

  checkConfig() {
    return {
      ready: true,
      missingEnvVars: [],
      note: 'Pass --csv=<path> to stage rows from a local CSV file into source_records.',
    };
  },

  async fetchRecords(options: ChannelFetchOptions = {}): Promise<IngestRecordInput[]> {
    if (!options.csvPath) {
      throw new Error('CSV channel requires options.csvPath (CLI flag: --csv=path/to/file.csv).');
    }

    const resolved = path.resolve(/*turbopackIgnore: true*/ options.csvPath);
    const content = fs.readFileSync(/*turbopackIgnore: true*/ resolved, 'utf8');
    const records = parseCsvRecords(content, `CSV:${path.basename(resolved)}`);

    return options.limit ? records.slice(0, options.limit) : records;
  },
};
