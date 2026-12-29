import { NextResponse } from 'next/server';
import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';
import { getActiveDataSource } from '@/data/repositories/collectiblesRepository';

export interface ApiMeta {
  source: 'mock' | 'postgres';
  generatedAt: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface CacheOptions {
  sMaxAge: number;
  staleWhileRevalidate?: number;
}

function buildHeaders(cache?: CacheOptions): HeadersInit {
  if (!cache) {
    return { 'Cache-Control': 'no-store' };
  }
  const swr = cache.staleWhileRevalidate ?? cache.sMaxAge * 2;
  return {
    'Cache-Control': `public, s-maxage=${cache.sMaxAge}, stale-while-revalidate=${swr}`,
  };
}

export function buildMeta(): ApiMeta {
  return {
    source: getActiveDataSource(),
    generatedAt: new Date().toISOString(),
  };
}

export function ok<T>(data: T, options?: { status?: number; cache?: CacheOptions }) {
  return NextResponse.json(
    {
      data,
      meta: buildMeta(),
    },
    {
      status: options?.status ?? 200,
      headers: buildHeaders(options?.cache),
    }
  );
}

export function paginated<T>(
  data: T[],
  pagination: { page: number; pageSize: number; total: number },
  options?: { cache?: CacheOptions; extra?: Record<string, unknown> }
) {
  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));
  return NextResponse.json(
    {
      data,
      pagination: {
        page: pagination.page,
        pageSize: pagination.pageSize,
        total: pagination.total,
        totalPages,
      } satisfies PaginationMeta,
      ...(options?.extra ?? {}),
      meta: buildMeta(),
    },
    {
      status: 200,
      headers: buildHeaders(options?.cache),
    }
  );
}

export function apiError(
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    {
      status,
      headers: { 'Cache-Control': 'no-store' },
    }
  );
}

export function handleRouteError(err: unknown) {
  unstable_rethrow(err);

  if (err instanceof ZodError) {
    return apiError(
      400,
      'INVALID_REQUEST',
      'One or more request parameters are invalid.',
      err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }))
    );
  }

  console.error('[API v1 error]', err);
  return apiError(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
}

export function parseSearchParams(searchParams: URLSearchParams): Record<string, string> {
  const result: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    if (value !== '') {
      result[key] = value;
    }
  });
  return result;
}
