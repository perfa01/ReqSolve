/**
 * Re-embeds every knowledge entry with the CURRENT embeddings provider.
 * Run this after switching EMBEDDINGS_PROVIDER (e.g. local-hash → ollama/bge-m3),
 * so stored vectors live in the same space as new query vectors.
 *
 * Run with: npm run db:reembed
 */

import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, pool } from './index';
import { knowledgeEntries } from './schema';
import { embedStrict, embedModel } from '../ai/embeddings';

async function main() {
  console.log(`Re-embedding knowledge entries with Ollama model: ${embedModel()}`);

  const rows = await db
    .select({ id: knowledgeEntries.id, title: knowledgeEntries.title, content: knowledgeEntries.content })
    .from(knowledgeEntries);

  if (rows.length === 0) {
    console.log('No knowledge entries to re-embed.');
    await pool.end();
    return;
  }

  let done = 0;
  for (const r of rows) {
    const vec = await embedStrict(`${r.title}\n${r.content}`);
    await db.update(knowledgeEntries).set({ embedding: vec }).where(eq(knowledgeEntries.id, r.id));
    done += 1;
    process.stdout.write(`\r  ${done}/${rows.length}`);
  }
  console.log(`\n✓ re-embedded ${done} entr${done === 1 ? 'y' : 'ies'}`);
  await pool.end();
}

main().catch((err) => {
  console.error('\nre-embed failed:', err.message || err);
  process.exit(1);
});
