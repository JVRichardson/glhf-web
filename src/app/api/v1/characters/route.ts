import type { NextRequest } from 'next/server';
import { handleRouteError, ok, parseSearchParams } from '@/lib/api/http';
import { directoryQuerySchema } from '@/lib/api/schemas';
import { entityDirectoryService } from '@/services/entities/entityDirectoryService';

export async function GET(request: NextRequest) {
  try {
    const query = directoryQuerySchema.parse(parseSearchParams(request.nextUrl.searchParams));
    const all = await entityDirectoryService.getAllCharactersWithContext();
    const q = (query.q ?? '').toLowerCase();

    const filtered = all.filter((entry) => {
      if (query.franchiseId && !entry.character.franchiseIds.includes(query.franchiseId)) {
        return false;
      }
      if (!q) return true;
      return (
        entry.character.name.toLowerCase().includes(q) ||
        entry.character.description.toLowerCase().includes(q)
      );
    });

    return ok(filtered, { cache: { sMaxAge: 300, staleWhileRevalidate: 3600 } });
  } catch (err) {
    return handleRouteError(err);
  }
}
