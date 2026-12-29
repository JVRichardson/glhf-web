import type { NextRequest } from 'next/server';
import { apiError, handleRouteError, ok } from '@/lib/api/http';
import { slugSchema } from '@/lib/api/schemas';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const validSlug = slugSchema.parse(slug);
    const detail = await entityDirectoryService.getManufacturerDetailBySlug(validSlug);

    if (!detail) {
      return apiError(404, 'MANUFACTURER_NOT_FOUND', `Manufacturer "${validSlug}" was not found.`);
    }

    return ok(detail, { cache: { sMaxAge: 300, staleWhileRevalidate: 3600 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
