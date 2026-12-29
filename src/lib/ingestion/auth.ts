import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';
import { apiError } from '@/lib/api/http';

/**
 * Constant-time check for protected `/api/v1/internal/*` ingestion endpoints.
 * Expects `x-ingestion-key` header matching `process.env.INGESTION_API_KEY`.
 */
export function requireIngestionKey(request: NextRequest) {
  const configuredKey = process.env.INGESTION_API_KEY;
  if (!configuredKey || configuredKey.trim().length === 0) {
    return apiError(
      503,
      'INGESTION_DISABLED',
      'INGESTION_API_KEY is not configured on this server.'
    );
  }

  const providedKey = request.headers.get('x-ingestion-key') ?? '';
  const a = Buffer.from(providedKey, 'utf8');
  const b = Buffer.from(configuredKey, 'utf8');

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return apiError(401, 'UNAUTHORIZED', 'Invalid or missing x-ingestion-key header.');
  }

  return null;
}
