/** Drops and recreates the public schema. Run via npm run db:reset (then migrate+seed). */

import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db, pool } from './index';

async function main() {
  await db.execute(sql`DROP SCHEMA IF EXISTS public CASCADE`);
  await db.execute(sql`DROP SCHEMA IF EXISTS drizzle CASCADE`);
  await db.execute(sql`CREATE SCHEMA public`);
  console.log('✓ schema reset');
  await pool.end();
}

main().catch((err) => {
  console.error('reset failed:', err);
  process.exit(1);
});
