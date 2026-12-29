import { sql } from 'drizzle-orm';
import { getActiveDataSource } from '@/data/repositories/collectiblesRepository';
import { getDb } from '@/db';
import { apiError, ok } from '@/lib/api/http';

export async function GET() {
  const source = getActiveDataSource();

  if (source === 'postgres') {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      return ok({ status: 'ok', source, database: 'connected' });
    } catch (err) {
      console.error('[API v1 health]', err);
      return apiError(503, 'DATABASE_UNAVAILABLE', 'Database connectivity check failed.');
    }
  }

  return ok({ status: 'ok', source, database: 'mock' });
}
