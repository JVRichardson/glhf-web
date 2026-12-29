import type { NextRequest } from 'next/server';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { slugSchema } from '@/lib/api/schemas';
import { discoveryService } from '@/services/search/discoveryService';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const validSlug = slugSchema.parse(slug);
    const bundle = await discoveryService.getItemDetailBySlug(validSlug);

    if (!bundle) {
      return apiError(404, 'ITEM_NOT_FOUND', `Item "${validSlug}" was not found.`);
    }

    return ok(bundle, { cache: { sMaxAge: 60, staleWhileRevalidate: 300 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
