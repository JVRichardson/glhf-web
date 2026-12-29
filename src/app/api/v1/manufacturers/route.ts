import type { NextRequest } from 'next/server';
import { handleRouteError, ok, parseSearchParams } from '@/lib/api/http';
import { directoryQuerySchema } from '@/lib/api/schemas';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';

export async function GET(request: NextRequest) {
  try {
    const query = directoryQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const all = await entityDirectoryService.getAllManufacturersWithCounts();
    const q = (query.q ?? '').toLowerCase();

    const filtered = q
      ? all.filter(
          (entry) =>
            entry.manufacturer.name.toLowerCase().includes(q) ||
            entry.manufacturer.country.toLowerCase().includes(q)
        )
      : all;

    return ok(filtered, { cache: { sMaxAge: 300, staleWhileRevalidate: 3600 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
