import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema';

export type AppDatabase = NeonHttpDatabase<typeof schema>;

let cachedDb: AppDatabase | null = null;

/**
 * Lazily returns a Drizzle client connected to Neon PostgreSQL via HTTP.
 * Kept lazy so builds, static prerenders, and Vitest unit tests using
 * `DATA_SOURCE=mock` never fail when `DATABASE_URL` is unset.
 */
export function getDb(): AppDatabase {
  if (cachedDb) return cachedDb;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL is not set. Add it to .env.local or set DATA_SOURCE=mock for offline development.'
    );
  }

  const sql = neon(databaseUrl);
  cachedDb = drizzle(sql, { schema });
  return cachedDb;
}

export * from './schema';
