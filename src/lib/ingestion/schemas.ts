import { z } from 'zod';

export const ingestRecordSchema = z.object({
  sourceName: z.string().trim().min(1).max(120),
  sourceType: z.enum(['api', 'manual', 'affiliate_feed', 'mock']).default('api'),
  externalId: z.string().trim().min(1).max(200),
  externalUrl: z.string().url().max(500).optional(),
  verificationStatus: z.enum(['mock', 'community', 'verified']).default('community'),
  isMockData: z.boolean().default(false),
  rawPayload: z.record(z.string(), z.unknown()),
});

export const ingestBatchSchema = z.object({
  records: z.array(ingestRecordSchema).min(1).max(100),
});

export const reviewQuerySchema = z.object({
  status: z.enum(['pending_review', 'approved', 'rejected']).default('pending_review'),
  sourceName: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const reviewDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
});

export const recomputeEstimatesSchema = z.object({
  itemIds: z.array(z.string().trim().min(1).max(160)).max(200).optional(),
  currency: z.enum(['AUD', 'USD', 'JPY', 'GBP']).default('AUD'),
  windowDays: z.coerce.number().int().min(30).max(1825).default(365),
});

export type IngestRecordInput = z.infer<typeof ingestRecordSchema>;
