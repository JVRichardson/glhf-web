import { z } from 'zod';

export const CATEGORY_SLUGS = [
  'video-games',
  'toys-figures',
  'movies-tv',
  'gaming-hardware',
  'other-collectibles',
] as const;

export const categoryFilterSchema = z.enum(['all', ...CATEGORY_SLUGS]);

export const slugSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9-]+$/, 'Slug must contain lowercase letters, numbers, or hyphens only.');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});

export const itemSourceFilterSchema = z.enum(['all', 'verified', 'mock']);
export const itemSortSchema = z.enum(['relevance', 'name_asc', 'year_desc', 'year_asc', 'newest']);

export const searchQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(200).optional(),
  category: categoryFilterSchema.optional(),
  franchise: z.string().trim().max(120).optional(),
  manufacturer: z.string().trim().max(120).optional(),
  yearFrom: z.coerce.number().int().min(1900).max(2100).optional(),
  yearTo: z.coerce.number().int().min(1900).max(2100).optional(),
  source: itemSourceFilterSchema.optional(),
  sort: itemSortSchema.optional(),
});

export const itemsQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(200).optional(),
  category: categoryFilterSchema.optional(),
  franchiseId: z.string().trim().max(120).optional(),
  manufacturerId: z.string().trim().max(120).optional(),
  yearFrom: z.coerce.number().int().min(1900).max(2100).optional(),
  yearTo: z.coerce.number().int().min(1900).max(2100).optional(),
  source: itemSourceFilterSchema.optional(),
  sort: itemSortSchema.optional(),
});

export const itemListingsQuerySchema = z.object({
  condition: z.string().trim().max(80).optional(),
  retailerId: z.string().trim().max(120).optional(),
  inStock: z.enum(['true', 'false']).optional(),
});

export const itemSalesQuerySchema = z.object({
  condition: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const directoryQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  franchiseId: z.string().trim().max(120).optional(),
});

export const marketplaceQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(200).optional(),
  category: categoryFilterSchema.optional(),
  condition: z.string().trim().max(80).optional(),
  retailerId: z.string().trim().max(120).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  sort: z.enum(['asking_asc', 'asking_desc', 'landed_asc', 'delta_asc']).default('asking_asc'),
});

export const retailersQuerySchema = z.object({
  country: z.enum(['AU', 'US', 'JP', 'UK']).optional(),
});
