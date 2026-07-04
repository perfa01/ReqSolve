/**
 * Drizzle (PostgreSQL) client — a single pooled connection reused across hot
 * reloads. Used by server services and the migrate/seed scripts.
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const connectionString = process.env.DATABASE_URL || 'postgres://trove:trove@localhost:5432/trove';

const globalForDb = globalThis as unknown as { __reqsolvePool?: Pool };

export const pool: Pool =
  globalForDb.__reqsolvePool ?? new Pool({ connectionString, max: 10 });
if (process.env.NODE_ENV !== 'production') globalForDb.__reqsolvePool = pool;

export const db = drizzle(pool, { schema });
export { schema };
export * from './schema';
