/**
 * Backfills ticket embeddings (subject + opening message) for semantic inbox
 * search. New tickets are embedded on creation; run this once for tickets that
 * existed before the feature, or after switching embeddings provider/model.
 *
 * Run with: npm run db:embed-tickets
 */

import 'dotenv/config';
import { and, eq, isNull } from 'drizzle-orm';
import { db, pool } from './index';
import { tickets, ticketEvents } from './schema';
import { embedStrict, embedModel } from '../ai/embeddings';

async function main() {
  const onlyMissing = !process.argv.includes('--all');
  console.log(`Embedding tickets with Ollama model: ${embedModel()}${onlyMissing ? ' (missing only — pass --all to redo every ticket)' : ' (all)'}`);

  const rows = await db
    .select({ id: tickets.id, subject: tickets.subject })
    .from(tickets)
    .where(onlyMissing ? isNull(tickets.embedding) : undefined);

  if (rows.length === 0) {
    console.log('No tickets to embed.');
    await pool.end();
    return;
  }

  let done = 0;
  for (const r of rows) {
    const [opening] = await db
      .select({ body: ticketEvents.body })
      .from(ticketEvents)
      .where(and(eq(ticketEvents.ticketId, r.id), eq(ticketEvents.kind, 'created')))
      .limit(1);
    const vec = await embedStrict(`${r.subject}\n${opening?.body ?? ''}`.slice(0, 8000));
    await db.update(tickets).set({ embedding: vec }).where(eq(tickets.id, r.id));
    done += 1;
    process.stdout.write(`\r  ${done}/${rows.length}`);
  }
  console.log(`\n✓ embedded ${done} ticket${done === 1 ? '' : 's'}`);
  await pool.end();
}

main().catch((err) => {
  console.error('\nembed-tickets failed:', err.message || err);
  process.exit(1);
});
