import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/server', async () => {
  const actual = await vi.importActual<typeof import('next/server')>('next/server');
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});
import { GET as getDashboardSummary } from '@/app/api/v1/dashboard/summary/route';
import { GET as getFranchiseBySlug } from '@/app/api/v1/franchises/[slug]/route';
import { GET as getHealth } from '@/app/api/v1/health/route';
import { GET as getItemListings } from '@/app/api/v1/items/[slug]/listings/route';
import { GET as getItemBySlug } from '@/app/api/v1/items/[slug]/route';
import { GET as getItemSales } from '@/app/api/v1/items/[slug]/sales/route';
import { GET as getMarketplaceListings } from '@/app/api/v1/marketplace/listings/route';
import { GET as getSearch } from '@/app/api/v1/search/route';
import { getActiveDataSource } from '@/data/repositories/collectiblesRepository';

function makeRequest(path: string): NextRequest {
  return new NextRequest(new URL(path, 'http://localhost:3000'));
}

describe('API v1 routes (mock data source)', () => {
  it('reports mock health status by default', async () => {
    expect(getActiveDataSource()).toBe('mock');
    const res = await getHealth();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data).toEqual({ status: 'ok', source: 'mock', database: 'mock' });
    expect(body.meta.source).toBe('mock');
  });

  it('supports cross-category search with pagination and quick franchise matches', async () => {
    const res = await getSearch(makeRequest('/api/v1/search?q=alien&page=1&pageSize=2'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.length).toBeLessThanOrEqual(2);
    expect(body.pagination.total).toBeGreaterThanOrEqual(2);
    expect(body.pagination.page).toBe(1);
    expect(body.matches.franchises.length).toBeGreaterThan(0);
  });

  it('rejects invalid query parameters with 400', async () => {
    const res = await getSearch(makeRequest('/api/v1/search?pageSize=999'));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe('INVALID_REQUEST');
    expect(Array.isArray(body.error.details)).toBe(true);
  });

  it('returns item detail bundle, 404 for missing slug, and 400 for malformed slug', async () => {
    const okRes = await getItemBySlug(
      makeRequest('/api/v1/items/alien-vs-predator-arcade-cps2-1994'),
      { params: Promise.resolve({ slug: 'alien-vs-predator-arcade-cps2-1994' }) }
    );
    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.data.item.id).toBe('item-avp-arcade-1994');

    const notFoundRes = await getItemBySlug(makeRequest('/api/v1/items/does-not-exist'), {
      params: Promise.resolve({ slug: 'does-not-exist' }),
    });
    expect(notFoundRes.status).toBe(404);

    const badSlugRes = await getItemBySlug(makeRequest('/api/v1/items/BAD_SLUG!'), {
      params: Promise.resolve({ slug: 'BAD_SLUG!' }),
    });
    expect(badSlugRes.status).toBe(400);
  });

  it('keeps active asking listings and completed sales on separate endpoints', async () => {
    const slug = 'neca-avp-arcade-major-linn-kurosawa-7-inch';
    const [listingsRes, salesRes] = await Promise.all([
      getItemListings(makeRequest(`/api/v1/items/${slug}/listings`), {
        params: Promise.resolve({ slug }),
      }),
      getItemSales(makeRequest(`/api/v1/items/${slug}/sales`), {
        params: Promise.resolve({ slug }),
      }),
    ]);

    expect(listingsRes.status).toBe(200);
    expect(salesRes.status).toBe(200);

    const listingsBody = await listingsRes.json();
    const salesBody = await salesRes.json();

    expect(listingsBody.data.listings.length).toBeGreaterThan(0);
    expect(listingsBody.data.listings[0]).toHaveProperty('landedPrice');
    expect(salesBody.data.completedSales.length).toBeGreaterThan(0);
    expect(salesBody.data.completedSales[0]).toHaveProperty('soldPrice');
  });

  it('sorts marketplace listings by landed cost ascending with shippingKnown flag', async () => {
    const res = await getMarketplaceListings(
      makeRequest('/api/v1/marketplace/listings?sort=landed_asc&page=1&pageSize=10')
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    const prices = body.data
      .filter((entry: { landedPrice: number | null }) => entry.landedPrice !== null)
      .map((entry: { landedPrice: number }) => entry.landedPrice);

    for (let i = 1; i < prices.length; i += 1) {
      expect(prices[i]).toBeGreaterThanOrEqual(prices[i - 1]);
    }
    expect(body.data[0].shippingKnown).toBe(true);
  });

  it('serves franchise hubs and dashboard summary', async () => {
    const [frRes, dashRes] = await Promise.all([
      getFranchiseBySlug(makeRequest('/api/v1/franchises/alien-vs-predator'), {
        params: Promise.resolve({ slug: 'alien-vs-predator' }),
      }),
      getDashboardSummary(),
    ]);

    expect(frRes.status).toBe(200);
    expect(dashRes.status).toBe(200);

    const frBody = await frRes.json();
    const dashBody = await dashRes.json();

    expect(frBody.data.totalItemsCount).toBeGreaterThan(0);
    expect(dashBody.data.totalItems).toBe(15);
  });
});
