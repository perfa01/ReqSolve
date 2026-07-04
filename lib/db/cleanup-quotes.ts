/**
 * One-time cleanup: re-strips quoted history from inbound email replies that
 * were stored before the trimmer existed. Safe to re-run — already-clean bodies
 * are left untouched. Run with: npm run email:cleanup
 */
import 'dotenv/config';
import { and, eq, sql } from 'drizzle-orm';
import { db, pool } from './index';
import { ticketEvents } from './schema';
import { stripQuotedReply } from '../email/quote';

async function main() {
  const rows = await db
    .select({ id: ticketEvents.id, body: ticketEvents.body })
    .from(ticketEvents)
    .where(and(eq(ticketEvents.kind, 'reply'), sql`${ticketEvents.metadata}->>'direction' = 'inbound'`));

  let changed = 0;
  for (const r of rows) {
    const cleaned = stripQuotedReply(r.body);
    if (cleaned !== r.body) {
      await db.update(ticketEvents).set({ body: cleaned }).where(eq(ticketEvents.id, r.id));
      changed++;
    }
  }
  console.log(`Inbound replies scanned: ${rows.length}, trimmed: ${changed}`);
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
