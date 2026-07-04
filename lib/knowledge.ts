/** Knowledge / solution memory: retrieval, capture, categories, editing, versions. Server-only. */

import 'server-only';
import { and, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { db } from './db';
import { attachments, knowledgeEntries, knowledgeEntryVersions, suggestionFeedback, tickets } from './db/schema';
import { embed } from './ai/embeddings';
import { draftDiagram } from './ai';
import { getAISettings } from './settings';
import { scopeFilter, type DeptScope } from './access';

/**
 * Department isolation for the knowledge base (security boundary).
 *
 * Every retrieval/read/write path takes a `DeptScope` and constrains
 * `knowledge_entries.department_id` to it, so a member can never read or have
 * surfaced an entry from a department they don't belong to:
 *   - 'ALL'  → System Admin: no restriction.
 *   - []     → member of nothing: matches nothing.
 *   - [ids]  → department_id IN (ids).
 * Entries with a NULL department are visible ONLY to System Admin, mirroring the
 * access-helper rule that unscoped data is never visible to a plain member. The
 * scope is REQUIRED on every function so a caller cannot accidentally run an
 * unscoped (elevated) query.
 */

/** Conditions (for the query builder) restricting department_id to `scope`. */
function scopeConds(scope: DeptScope): SQL[] {
  if (scope === 'ALL') return [];
  if (scope.length === 0) return [sql`false`];
  return [inArray(knowledgeEntries.departmentId, scope)];
}

/** Raw-SQL fragment (already prefixed with " AND ") restricting department_id to `scope`. */
function scopeSql(scope: DeptScope): SQL {
  if (scope === 'ALL') return sql``;
  if (scope.length === 0) return sql` AND false`;
  return sql` AND department_id IN (${sql.join(scope.map((s) => sql`${s}`), sql`, `)})`;
}

/** True if a single row's department is within `scope` (single-entry read/write guard). */
function inScope(scope: DeptScope, departmentId: string | null | undefined): boolean {
  if (scope === 'ALL') return true;
  return !!departmentId && scope.includes(departmentId);
}

/** A retrieval hit: a KB entry plus its relevance score. */
export interface KnowledgeMatch {
  id: string;
  title: string;
  category: string;
  content: string;
  sourceTicketId: string | null;
  authorId: string | null;
  /** Owning department — carried through retrieval so callers can re-assert scope (defense in depth). */
  departmentId: string | null;
  score: number;
}

/** A full knowledge-base entry as exposed to the management UI. */
export interface KnowledgeEntry {
  id: string;
  title: string;
  category: string;
  content: string;
  /** Owning department (null only for legacy/unscoped rows visible to System Admin). */
  departmentId: string | null;
  status: 'active' | 'outdated';
  approved: boolean;
  language?: string | null;
  importedFrom?: string | null;
  sourceAttachmentId?: string | null;
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
  currentVersion: number;
  sourceTicketId: string | null;
  authorId: string | null;
  createdAt: string;
  updatedAt: string;
}

type Row = typeof knowledgeEntries.$inferSelect;
function toEntry(r: Row): KnowledgeEntry {
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    content: r.content,
    departmentId: r.departmentId,
    status: r.status,
    approved: r.approved,
    language: r.language,
    importedFrom: r.importedFrom,
    sourceAttachmentId: r.sourceAttachmentId,
    diagramSvg: r.diagramSvg,
    imageAttachmentIds: (r.imageAttachmentIds as string[]) ?? [],
    currentVersion: r.currentVersion,
    sourceTicketId: r.sourceTicketId,
    authorId: r.authorId,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** SQL fragment excluding entries older than the configured KB expiry (if any). */
async function freshnessClause() {
  const { extras } = await getAISettings();
  if (!extras.kbExpiryDays || extras.kbExpiryDays <= 0) return null;
  const cutoff = new Date(Date.now() - extras.kbExpiryDays * 24 * 60 * 60 * 1000);
  return sql`${knowledgeEntries.updatedAt} >= ${cutoff}`;
}

/** Top-k active knowledge entries most similar to the query text, within `scope`. */
export async function searchKnowledge(query: string, k: number, scope: DeptScope): Promise<KnowledgeMatch[]> {
  const { extras } = await getAISettings();
  if (!extras.embeddingsEnabled) return []; // semantic search disabled — lexical only
  const vec = await embed(query);
  if (!vec) return []; // Ollama unreachable — caller still has lexical search
  const literal = `[${vec.join(',')}]`;
  const conds = [eq(knowledgeEntries.status, 'active'), eq(knowledgeEntries.approved, true), sql`${knowledgeEntries.embedding} IS NOT NULL`, ...scopeConds(scope)];
  const fresh = await freshnessClause();
  if (fresh) conds.push(fresh);
  const rows = await db
    .select({
      id: knowledgeEntries.id,
      title: knowledgeEntries.title,
      category: knowledgeEntries.category,
      content: knowledgeEntries.content,
      sourceTicketId: knowledgeEntries.sourceTicketId,
      authorId: knowledgeEntries.authorId,
      departmentId: knowledgeEntries.departmentId,
      score: sql<number>`1 - (${knowledgeEntries.embedding} <=> ${literal}::vector)`,
    })
    .from(knowledgeEntries)
    .where(and(...conds))
    .orderBy(sql`${knowledgeEntries.embedding} <=> ${literal}::vector`)
    .limit(k);
  return rows.map((r) => ({ ...r, score: Number(r.score) }));
}

/** Lexical full-text search (catches keyword overlap the embedding may miss), within `scope`. */
export async function lexicalSearch(query: string, k: number, scope: DeptScope): Promise<KnowledgeMatch[]> {
  const words = Array.from(new Set((query.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])));
  if (words.length === 0) return [];
  const tsquery = words.join(' | ');
  const { extras } = await getAISettings();
  const cutoff = extras.kbExpiryDays && extras.kbExpiryDays > 0 ? new Date(Date.now() - extras.kbExpiryDays * 24 * 60 * 60 * 1000) : null;
  const rows = (await db.execute(sql`
    SELECT id, title, category, content, source_ticket_id, author_id, department_id,
           ts_rank(to_tsvector('simple', title || ' ' || content), to_tsquery('simple', ${tsquery})) AS score
    FROM knowledge_entries
    WHERE status = 'active'
      AND approved = true
      ${cutoff ? sql`AND updated_at >= ${cutoff}` : sql``}
      AND to_tsvector('simple', title || ' ' || content) @@ to_tsquery('simple', ${tsquery})${scopeSql(scope)}
    ORDER BY score DESC
    LIMIT ${k}
  `)) as unknown as { rows: { id: string; title: string; category: string; content: string; source_ticket_id: string | null; author_id: string | null; department_id: string | null; score: number }[] };
  return rows.rows.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    content: r.content,
    sourceTicketId: r.source_ticket_id,
    authorId: r.author_id,
    departmentId: r.department_id,
    score: Number(r.score),
  }));
}

/**
 * Combines vector + lexical retrieval into a de-duplicated candidate set.
 *
 * Vector cosine (~0–1) and lexical ts_rank (~0–0.1) live on different scales, so
 * sorting the union by raw score would let mediocre vector hits crowd out a strong
 * keyword hit. Instead we interleave the two ranked lists round-robin, which keeps
 * the top of EACH method in the candidate set — better recall for the AI re-ranker
 * (draftSuggestion), which only needs the right entry to be present, not first.
 */
export async function searchCandidates(query: string, k: number, scope: DeptScope): Promise<KnowledgeMatch[]> {
  const [vec, lex] = await Promise.all([searchKnowledge(query, k, scope), lexicalSearch(query, k, scope)]);
  const out: KnowledgeMatch[] = [];
  const seen = new Set<string>();
  const push = (m?: KnowledgeMatch) => {
    if (m && !seen.has(m.id)) {
      seen.add(m.id);
      out.push(m);
    }
  };
  for (let i = 0; i < Math.max(vec.length, lex.length) && out.length < k; i++) {
    push(vec[i]);
    push(lex[i]);
  }
  return out.slice(0, k);
}

/** A signature that changes whenever the knowledge base changes (for cache keys). */
export async function knowledgeSignature(): Promise<string> {
  const res = (await db.execute(
    sql`SELECT count(*)::int AS n, COALESCE(max(updated_at), to_timestamp(0))::text AS m FROM knowledge_entries`,
  )) as unknown as { rows: { n: number; m: string }[] };
  const row = res.rows[0] ?? { n: 0, m: '' };
  return `${row.n}:${row.m}`;
}

/** Changes whenever suggestion feedback is recorded, so cached suggestions re-learn. */
export async function feedbackSignature(): Promise<string> {
  const res = (await db.execute(
    sql`SELECT count(*)::int AS n FROM suggestion_feedback`,
  )) as unknown as { rows: { n: number }[] };
  return String(res.rows[0]?.n ?? 0);
}

/** All entries within `scope`, newest first (no relevance filter). */
export async function listKnowledge(scope: DeptScope): Promise<KnowledgeEntry[]> {
  const conds = scopeConds(scope);
  const rows = await db
    .select()
    .from(knowledgeEntries)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(knowledgeEntries.updatedAt));
  return rows.map(toEntry);
}

/**
 * Relevance search across the WHOLE knowledge base for the management screen
 * (includes outdated/pending entries). Combines, in priority order:
 *   1. semantic similarity via Ollama embeddings — catches non-exact matches
 *      (synonyms, paraphrases, related wording), searching title AND content;
 *   2. lexical full-text over title + content;
 *   3. substring (ILIKE) over title + content + category as a final fallback.
 * Degrades gracefully: if the embedding service is down, lexical + substring
 * still return results.
 */
export async function searchKnowledgeManaged(query: string, scope: DeptScope, limit = 50): Promise<KnowledgeEntry[]> {
  const q = query.trim();
  if (!q) return listKnowledge(scope);

  const ranked: string[] = [];
  const seen = new Set<string>();
  const add = (id: string) => { if (id && !seen.has(id)) { seen.add(id); ranked.push(id); } };

  // 1) Semantic (fuzzy) — over all entries that have an embedding, within scope.
  try {
    const vec = await embed(q);
    if (vec) {
      const literal = `[${vec.join(',')}]`;
      const rows = await db
        .select({ id: knowledgeEntries.id })
        .from(knowledgeEntries)
        .where(and(sql`${knowledgeEntries.embedding} IS NOT NULL`, ...scopeConds(scope)))
        .orderBy(sql`${knowledgeEntries.embedding} <=> ${literal}::vector`)
        .limit(limit);
      for (const r of rows) add(r.id);
    }
  } catch { /* embeddings unavailable — fall through to lexical/substring */ }

  // 2) Lexical full-text over title + content, within scope.
  const words = Array.from(new Set((q.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])));
  if (words.length) {
    const tsquery = words.join(' | ');
    const lex = (await db.execute(sql`
      SELECT id FROM knowledge_entries
      WHERE to_tsvector('simple', title || ' ' || content) @@ to_tsquery('simple', ${tsquery})${scopeSql(scope)}
      ORDER BY ts_rank(to_tsvector('simple', title || ' ' || content), to_tsquery('simple', ${tsquery})) DESC
      LIMIT ${limit}
    `)) as unknown as { rows: { id: string }[] };
    for (const r of lex.rows) add(r.id);
  }

  // 3) Substring fallback over title + content + category, within scope.
  const like = `%${q.toLowerCase()}%`;
  const subs = await db
    .select({ id: knowledgeEntries.id })
    .from(knowledgeEntries)
    .where(and(sql`(lower(${knowledgeEntries.title}) LIKE ${like} OR lower(${knowledgeEntries.content}) LIKE ${like} OR lower(${knowledgeEntries.category}) LIKE ${like})`, ...scopeConds(scope)))
    .limit(limit);
  for (const r of subs) add(r.id);

  if (ranked.length === 0) return [];
  const ids = ranked.slice(0, limit);
  // Final fetch re-applies the scope (defense in depth — ids already came from scoped queries).
  const rows = await db.select().from(knowledgeEntries).where(and(inArray(knowledgeEntries.id, ids), ...scopeConds(scope)));
  const byId = new Map(rows.map((r) => [r.id, toEntry(r)]));
  return ids.map((id) => byId.get(id)).filter((e): e is KnowledgeEntry => !!e);
}

/** Distinct category names in use within `scope`, alphabetized. */
export async function listCategories(scope: DeptScope): Promise<string[]> {
  const conds = scopeConds(scope);
  const rows = await db
    .selectDistinct({ category: knowledgeEntries.category })
    .from(knowledgeEntries)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(knowledgeEntries.category);
  return rows.map((r) => r.category);
}

/**
 * Knowledge gaps: tickets where the surfaced KB suggestion did NOT help (agents
 * marked it "not helpful" / "not applicable") — i.e. the knowledge base fell
 * short. Grouped per ticket, newest first, department-scoped. These are the
 * candidates for new articles to write.
 */
export async function knowledgeGaps(
  scope: DeptScope,
  limit = 50,
): Promise<{ ticketId: string; subject: string; signals: number; lastAt: string }[]> {
  const conds: SQL[] = [inArray(suggestionFeedback.type, ['not_helpful', 'not_applicable'])];
  const dept = scopeFilter(scope, tickets.departmentId);
  if (dept) conds.push(dept);
  const rows = await db
    .select({
      ticketId: suggestionFeedback.ticketId,
      subject: tickets.subject,
      signals: sql<number>`count(*)::int`,
      lastAt: sql<string>`max(${suggestionFeedback.createdAt})`,
    })
    .from(suggestionFeedback)
    .innerJoin(tickets, eq(suggestionFeedback.ticketId, tickets.id))
    .where(and(...conds))
    .groupBy(suggestionFeedback.ticketId, tickets.subject)
    .orderBy(desc(sql`max(${suggestionFeedback.createdAt})`))
    .limit(limit);
  return rows.map((r) => ({
    ticketId: r.ticketId,
    subject: r.subject,
    signals: Number(r.signals),
    lastAt: new Date(r.lastAt).toISOString(),
  }));
}

/**
 * Knowledge-base usage / impact statistics, department-scoped. For every entry
 * that has received feedback, how often it was surfaced-and-rated and the split
 * of helpful vs. not-helpful / not-applicable / outdated signals — so admins can
 * see which articles carry the load and which are missing the mark. Ordered by
 * most-rated first. Reuses suggestion_feedback (no new tables).
 */
export async function knowledgeUsage(
  scope: DeptScope,
  limit = 100,
): Promise<{
  totals: { helpful: number; notHelpful: number; notApplicable: number; outdated: number; rated: number; articles: number };
  entries: {
    id: string;
    title: string;
    category: string;
    helpful: number;
    notHelpful: number;
    notApplicable: number;
    outdated: number;
    total: number;
  }[];
}> {
  const conds: SQL[] = [];
  const dept = scopeFilter(scope, knowledgeEntries.departmentId);
  if (dept) conds.push(dept);
  const rows = await db
    .select({
      id: knowledgeEntries.id,
      title: knowledgeEntries.title,
      category: knowledgeEntries.category,
      helpful: sql<number>`count(*) FILTER (WHERE ${suggestionFeedback.type} = 'helpful')::int`,
      notHelpful: sql<number>`count(*) FILTER (WHERE ${suggestionFeedback.type} = 'not_helpful')::int`,
      notApplicable: sql<number>`count(*) FILTER (WHERE ${suggestionFeedback.type} = 'not_applicable')::int`,
      outdated: sql<number>`count(*) FILTER (WHERE ${suggestionFeedback.type} = 'outdated')::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(suggestionFeedback)
    .innerJoin(knowledgeEntries, eq(suggestionFeedback.knowledgeEntryId, knowledgeEntries.id))
    .where(conds.length ? and(...conds) : undefined)
    .groupBy(knowledgeEntries.id, knowledgeEntries.title, knowledgeEntries.category)
    .orderBy(desc(sql`count(*)`))
    .limit(limit);
  const entries = rows.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    helpful: Number(r.helpful),
    notHelpful: Number(r.notHelpful),
    notApplicable: Number(r.notApplicable),
    outdated: Number(r.outdated),
    total: Number(r.total),
  }));
  const totals = entries.reduce(
    (acc, e) => ({
      helpful: acc.helpful + e.helpful,
      notHelpful: acc.notHelpful + e.notHelpful,
      notApplicable: acc.notApplicable + e.notApplicable,
      outdated: acc.outdated + e.outdated,
      rated: acc.rated + e.total,
      articles: acc.articles + 1,
    }),
    { helpful: 0, notHelpful: 0, notApplicable: 0, outdated: 0, rated: 0, articles: 0 },
  );
  return { totals, entries };
}

/** A KB entry's owning department for access checks; null row ⇒ not found. */
export async function getKnowledgeEntryDept(id: string): Promise<{ departmentId: string | null } | null> {
  const [row] = await db
    .select({ departmentId: knowledgeEntries.departmentId })
    .from(knowledgeEntries)
    .where(eq(knowledgeEntries.id, id));
  return row ?? null;
}

/** A single entry plus its version history; "not found" if outside `scope`. */
export async function getKnowledge(id: string, scope: DeptScope): Promise<(KnowledgeEntry & { versions: { version: number; content: string; createdAt: string }[] }) | null> {
  const [row] = await db.select().from(knowledgeEntries).where(eq(knowledgeEntries.id, id));
  // Department isolation: an entry outside the viewer's departments is "not found".
  if (!row || !inScope(scope, row.departmentId)) return null;
  const versions = await db
    .select({ version: knowledgeEntryVersions.version, content: knowledgeEntryVersions.content, createdAt: knowledgeEntryVersions.createdAt })
    .from(knowledgeEntryVersions)
    .where(eq(knowledgeEntryVersions.knowledgeEntryId, id))
    .orderBy(desc(knowledgeEntryVersions.version));
  return { ...toEntry(row), versions: versions.map((v) => ({ ...v, createdAt: v.createdAt.toISOString() })) };
}

/** Similarity above which a new capture is treated as already existing (dedup). */
const DEDUP_SCORE = 0.92;

/**
 * Automatically draft a flow diagram for an article's content. The AI decides
 * whether the article warrants one ("bei Bedarf") — procedures/flows get a
 * diagram, prose/FAQs get none. On success returns the SVG or null (model judged
 * none needed); on AI failure (not configured, error) returns `fallback` so an
 * existing diagram is preserved rather than wiped. Never throws.
 */
async function autoDiagram(title: string, content: string, fallback: string | null): Promise<string | null> {
  const res = await draftDiagram({ title, content }).catch(() => null);
  if (!res || !res.ok) return fallback;
  return res.data.svg || null;
}

/**
 * Stores a confirmed solution with an embedding — unless a near-identical entry
 * already exists (by title or high similarity), in which case it returns that
 * entry. This is the "create it if it doesn't already exist" behavior.
 */
export async function createKnowledge(input: {
  title: string;
  category?: string;
  content: string;
  /** Owning department (required — every KB entry is department-scoped). */
  departmentId: string;
  sourceTicketId?: string | null;
  authorId?: string | null;
  /** Import provenance / rich content (optional). */
  language?: string | null;
  importedFrom?: string | null;
  sourceAttachmentId?: string | null;
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
  /** Skip auto-dedup (used when the agent has explicitly chosen "create new"). */
  skipDedup?: boolean;
}): Promise<{ id: string; created: boolean; existingTitle?: string }> {
  const category = input.category?.trim() || 'General';
  // Dedup is scoped to the entry's own department: two departments may legitimately
  // hold same-titled/near-identical entries, and dedup must never reveal or merge
  // into another department's entry.
  if (!input.skipDedup) {
    // Exact-title dedup (within department).
    const [byTitle] = await db
      .select({ id: knowledgeEntries.id, title: knowledgeEntries.title })
      .from(knowledgeEntries)
      .where(and(sql`lower(${knowledgeEntries.title}) = lower(${input.title})`, eq(knowledgeEntries.departmentId, input.departmentId)))
      .limit(1);
    if (byTitle) return { id: byTitle.id, created: false, existingTitle: byTitle.title };

    // Similarity dedup (within department).
    const matches = await searchKnowledge(`${input.title}\n${input.content}`, 1, [input.departmentId]);
    if (matches[0] && matches[0].score >= DEDUP_SCORE) {
      return { id: matches[0].id, created: false, existingTitle: matches[0].title };
    }
  }

  const vec = await embed(`${input.title}\n${input.content}`);
  const { extras } = await getAISettings();
  // Auto-draft a diagram when the article warrants one, unless the caller passed
  // an explicit value (e.g. a merge that carries one over).
  const diagramSvg = input.diagramSvg !== undefined ? input.diagramSvg : await autoDiagram(input.title, input.content, null);
  const [row] = await db
    .insert(knowledgeEntries)
    .values({
      title: input.title,
      category,
      content: input.content,
      departmentId: input.departmentId,
      embedding: vec,
      sourceTicketId: input.sourceTicketId ?? null,
      authorId: input.authorId ?? null,
      status: 'active',
      approved: !extras.kbApprovalRequired, // pending approval when required
      language: input.language ?? null,
      importedFrom: input.importedFrom ?? null,
      sourceAttachmentId: input.sourceAttachmentId ?? null,
      diagramSvg,
      imageAttachmentIds: input.imageAttachmentIds ?? [],
      currentVersion: 1,
    })
    .returning({ id: knowledgeEntries.id });
  await db.insert(knowledgeEntryVersions).values({
    knowledgeEntryId: row.id,
    version: 1,
    content: input.content,
    editedBy: input.authorId ?? null,
  });
  return { id: row.id, created: true };
}

/** Approves a pending KB entry so it becomes eligible for AI retrieval. Scoped:
 *  approving an entry outside the caller's departments is a no-op (returns false). */
export async function approveKnowledge(id: string, scope: DeptScope): Promise<boolean> {
  const rows = await db
    .update(knowledgeEntries)
    .set({ approved: true, updatedAt: new Date() })
    .where(and(eq(knowledgeEntries.id, id), ...scopeConds(scope)))
    .returning({ id: knowledgeEntries.id });
  return rows.length > 0;
}

/** Edits an entry (re-embedding/re-drafting as needed) and versions content
 *  changes; "not found" if outside `scope`. */
export async function updateKnowledge(
  id: string,
  patch: { title?: string; category?: string; content?: string; status?: 'active' | 'outdated'; diagramSvg?: string | null; addImageAttachmentIds?: string[] },
  editedBy: string | null,
  scope: DeptScope,
): Promise<KnowledgeEntry | null> {
  const [entry] = await db.select().from(knowledgeEntries).where(eq(knowledgeEntries.id, id));
  // Department isolation: cannot edit an entry outside the caller's departments
  // (treated as "not found"). The department itself is never changed here.
  if (!entry || !inScope(scope, entry.departmentId)) return null;
  const title = patch.title ?? entry.title;
  const category = patch.category ?? entry.category;
  const content = patch.content ?? entry.content;
  const status = patch.status ?? entry.status;
  const contentChanged = content !== entry.content;
  const nextVersion = contentChanged ? entry.currentVersion + 1 : entry.currentVersion;
  // Re-embed when the text changed; if Ollama is down (embed → null) keep the
  // existing vector rather than wiping it.
  const fresh = contentChanged || title !== entry.title ? await embed(`${title}\n${content}`) : null;
  const embedding = fresh ?? entry.embedding;
  // Keep the diagram in sync with the content: an explicit patch value wins;
  // otherwise, when the body changed, re-draft it automatically ("bei Bedarf" —
  // the AI may also decide none is warranted and clear it). On AI failure the
  // existing diagram is preserved.
  const diagramSvg = patch.diagramSvg !== undefined
    ? patch.diagramSvg
    : contentChanged
      ? await autoDiagram(title, content, entry.diagramSvg)
      : entry.diagramSvg;
  const imageAttachmentIds = patch.addImageAttachmentIds?.length
    ? Array.from(new Set([...((entry.imageAttachmentIds as string[]) ?? []), ...patch.addImageAttachmentIds]))
    : (entry.imageAttachmentIds as string[]) ?? [];

  const [row] = await db
    .update(knowledgeEntries)
    .set({ title, category, content, status, embedding, diagramSvg, imageAttachmentIds, currentVersion: nextVersion, updatedAt: new Date() })
    .where(eq(knowledgeEntries.id, id))
    .returning();
  if (contentChanged) {
    await db.insert(knowledgeEntryVersions).values({ knowledgeEntryId: id, version: nextVersion, content, editedBy });
  }
  return row ? toEntry(row) : null;
}

/** Deletes an entry; no-op (false) if outside `scope`. */
export async function deleteKnowledge(id: string, scope: DeptScope): Promise<boolean> {
  const rows = await db
    .delete(knowledgeEntries)
    .where(and(eq(knowledgeEntries.id, id), ...scopeConds(scope)))
    .returning({ id: knowledgeEntries.id });
  return rows.length > 0;
}

/** Agent verdict on a surfaced suggestion (feeds helpfulness learning). */
export type FeedbackType = 'not_applicable' | 'outdated' | 'helpful' | 'not_helpful';

/** Records suggestion feedback; "outdated" also versions a correction onto the entry.
 *  `scope` gates the correction so a member can only ever version an entry in their
 *  own departments (the route also verifies ticket + entry access before calling). */
export async function recordFeedback(
  input: {
    ticketId: string;
    knowledgeEntryId: string | null;
    type: FeedbackType;
    actorId: string | null;
    correction?: string;
  },
  scope: DeptScope,
): Promise<void> {
  await db.insert(suggestionFeedback).values({
    ticketId: input.ticketId,
    knowledgeEntryId: input.knowledgeEntryId,
    type: input.type,
    actorId: input.actorId,
  });
  if (input.type === 'outdated' && input.knowledgeEntryId && input.correction) {
    await updateKnowledge(input.knowledgeEntryId, { content: input.correction }, input.actorId, scope);
  }
}

/**
 * Aggregate helpfulness per knowledge entry, learned from agent feedback on past
 * suggestions. Returns net = (helpful − not_helpful − not_applicable) so the
 * suggester can boost entries that keep solving tickets and stop surfacing ones
 * that repeatedly don't fit.
 */
export async function knowledgeHelpfulness(ids: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (ids.length === 0) return out;
  const rows = await db
    .select({
      id: suggestionFeedback.knowledgeEntryId,
      net: sql<number>`SUM(CASE WHEN ${suggestionFeedback.type} = 'helpful' THEN 1 WHEN ${suggestionFeedback.type} IN ('not_helpful','not_applicable') THEN -1 ELSE 0 END)::int`,
    })
    .from(suggestionFeedback)
    .where(inArray(suggestionFeedback.knowledgeEntryId, ids))
    .groupBy(suggestionFeedback.knowledgeEntryId);
  for (const r of rows) if (r.id) out.set(r.id, Number(r.net));
  return out;
}

/** Token-overlap ratio between two titles (0–1), for offline duplicate hints. */
function titleOverlap(a: string, b: string): number {
  const toks = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []));
  const ta = toks(a); const tb = toks(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / Math.min(ta.size, tb.size);
}

/**
 * Finds a likely-duplicate existing entry for a draft. Uses semantic similarity
 * when embeddings are available, and ALWAYS also a lexical/title check so the
 * warning still works without the embedding service. Returns the best match.
 */
export async function findDuplicate(title: string, body: string, scope: DeptScope): Promise<{ id: string; title: string; score: number } | null> {
  const vec = await searchKnowledge(`${title}\n${body}`, 1, scope).catch(() => []);
  if (vec[0] && vec[0].score >= 0.82) return { id: vec[0].id, title: vec[0].title, score: Math.round(vec[0].score * 100) };

  const lex = await lexicalSearch(title, 5, scope).catch(() => []);
  let best: { id: string; title: string; score: number } | null = null;
  for (const m of lex) {
    const ov = titleOverlap(title, m.title);
    if (ov >= 0.6 && (!best || ov > best.score / 100)) best = { id: m.id, title: m.title, score: Math.round(ov * 100) };
  }
  // Exact (case-insensitive) title match always counts — within scope only.
  const [exact] = await db.select({ id: knowledgeEntries.id, title: knowledgeEntries.title })
    .from(knowledgeEntries).where(and(sql`lower(${knowledgeEntries.title}) = lower(${title})`, ...scopeConds(scope))).limit(1);
  if (exact) return { id: exact.id, title: exact.title, score: 100 };
  return best;
}

/** Associates uploaded attachments (source file, extracted images) with a KB entry. */
export async function linkAttachmentsToKnowledge(entryId: string, attachmentIds: string[]): Promise<void> {
  if (attachmentIds.length === 0) return;
  await db.update(attachments).set({ knowledgeEntryId: entryId }).where(inArray(attachments.id, attachmentIds));
}
