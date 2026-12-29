import type { NextRequest } from 'next/server';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { slugSchema } from '@/lib/api/schemas';
import { franchiseService } from '@/services/franchises/franchiseService';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const validSlug = slugSchema.parse(slug);
    const hub = await franchiseService.getFranchiseHubBySlug(validSlug);

    if (!hub) {
      return apiError(404, 'FRANCHISE_NOT_FOUND', `Franchise "${validSlug}" was not found.`);
    }

    return ok(hub, { cache: { sMaxAge: 300, staleWhileRevalidate: 3600 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
