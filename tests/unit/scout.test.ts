import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/server', async () => {
  const actual = await vi.importActual<typeof import('next/server')>('next/server');
  return {
    ...actual,
    connection: vi.fn().mockResolvedValue(undefined),
  };
});

import { POST as scoutPost } from '@/app/api/v1/scout/route';
import { POST as scoutSavePost } from '@/app/api/v1/scout/save/route';

describe('AI Scout API routes', () => {
  it('rejects overly short prompts with 400', async () => {
    const req = new NextRequest(new URL('http://localhost:3000/api/v1/scout'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'a' }),
    });
    const res = await scoutPost(req);
    expect(res.status).toBe(400);
  });

  it('rejects unsupported sources and active listings on scout save', async () => {
    const badSourceReq = new NextRequest(new URL('http://localhost:3000/api/v1/scout/save'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        record: {
          sourceName: 'RandomSite',
          externalId: '1',
          rawPayload: { name: 'Fake Item' },
        },
      }),
    });
    const badSourceRes = await scoutSavePost(badSourceReq);
    expect(badSourceRes.status).toBe(400);

    const listingReq = new NextRequest(new URL('http://localhost:3000/api/v1/scout/save'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        record: {
          sourceName: 'IGDB',
          externalId: 'game:1',
          rawPayload: { recordKind: 'listing', name: 'Active Listing', askingPrice: 99 },
        },
      }),
    });
    const listingRes = await scoutSavePost(listingReq);
    expect(listingRes.status).toBe(400);
  });
});
