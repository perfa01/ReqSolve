/**
 * Applies migrations. Ensures the pgvector extension exists first (the schema
 * has a vector column + HNSW index), then runs the generated Drizzle migrations.
 *
 * Run with: npm run db:migrate
 */

import 'dotenv/config';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { sql } from 'drizzle-orm';
import { db, pool } from './index';

async function main() {
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS vector`);
  await migrate(db, { migrationsFolder: './drizzle' });
  console.log('✓ migrations applied');
  // Idempotent data backfill for department isolation (default dept + memberships).
  const { backfillDepartments } = await import('./seed-departments');
  await backfillDepartments();
  await pool.end();
}

main().catch((err) => {
  console.error('migration failed:', err);
  process.exit(1);
});
