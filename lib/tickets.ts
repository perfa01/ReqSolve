/** Ticket CRUD, thread/audit events, locking and CSV export (Drizzle / Postgres). Server-only. */

import 'server-only';
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from './db';
import { attachments, departments, ticketEvents, ticketWatchers, tickets, users } from './db/schema';
import { upsertRequester } from './requesters';
import { embed } from './ai/embeddings';
import { detectRequestType, draftRequestFields } from './ai';
import { getAISettings } from './settings';
import { attachmentsByIds, attachmentsForEvents, deleteTicketAttachment, linkAttachments, linkTicketDocuments } from './attachments';
import { notify } from './notifications';
import { sendTicketResolvedNotice } from './email/templates';
import { getSystemSettings } from './settings/system';
import { closedStatusKeys, defaultStatusKey, statusMap } from './statuses';
import { defaultPriorityKey } from './priorities';
import { dueDateForPlan, responseDueForPlan } from './sla';
import { getHelpTopic } from './helpTopics';
import { sanitizeCustomValues } from './customFields';
import { scopeFilter, type DeptScope } from './access';
import type {
  Channel,
  RequestFields,
  RequestPriority,
  RequestStatus,
  RequestType,
  Ticket,
  TicketEvent,
  TicketEventKind,
} from './types';

/** Normalizes the stored request_fields jsonb into a complete RequestFields shape. */
function toRequestFields(raw: unknown): RequestFields {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    forWhom: typeof r.forWhom === 'string' ? r.forWhom : null,
    what: typeof r.what === 'string' ? r.what : null,
    approvedDocIds: Array.isArray(r.approvedDocIds) ? r.approvedDocIds.filter((x): x is string => typeof x === 'string') : [],
  };
}

/** Trims + caps the editable Antrag text fields (forWhom / what). */
function sanitizeRequestText(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t ? t.slice(0, 2000) : null;
}

/** Who performed an action (for audit events); id is null for the requester/system. */
export interface Actor {
  id: string | null;
  name: string;
}

// List/search select every ticket column EXCEPT the heavy ones the client never
// needs — the 1024-dim embedding vector and the cached suggestion JSONB — so the
// inbox poll ships a small row instead of multi-KB per ticket. (audit P1)
const LIST_COLUMNS = {
  id: tickets.id, num: tickets.num, subject: tickets.subject,
  requesterName: tickets.requesterName, requesterEmail: tickets.requesterEmail, requesterId: tickets.requesterId,
  departmentId: tickets.departmentId, helpTopicId: tickets.helpTopicId, channel: tickets.channel,
  status: tickets.status, priority: tickets.priority, assigneeId: tickets.assigneeId,
  teamId: tickets.teamId, slaPlanId: tickets.slaPlanId, tags: tickets.tags,
  customFields: tickets.customFields, type: tickets.type, requestFields: tickets.requestFields,
  source: tickets.source, dueAt: tickets.dueAt, responseDueAt: tickets.responseDueAt,
  firstResponseAt: tickets.firstResponseAt, unread: tickets.unread, lockedBy: tickets.lockedBy,
  lockedAt: tickets.lockedAt, createdAt: tickets.createdAt, updatedAt: tickets.updatedAt,
  resolvedAt: tickets.resolvedAt, closedAt: tickets.closedAt, escalatedAt: tickets.escalatedAt,
} as const;
type TicketRow = typeof tickets.$inferSelect;
type TicketListRow = { [K in keyof typeof LIST_COLUMNS]: TicketRow[K] };
type EventRow = typeof ticketEvents.$inferSelect;

const iso = (d: Date | null) => (d ? d.toISOString() : null);

function toTicket(row: TicketListRow, opts: { preview?: string; watchers?: string[]; messageCount?: number } = {}): Ticket {
  return {
    id: row.id,
    num: row.num,
    subject: row.subject,
    requesterName: row.requesterName,
    requesterEmail: row.requesterEmail ?? '',
    departmentId: row.departmentId,
    channel: row.channel as Channel,
    status: row.status as RequestStatus,
    priority: row.priority as RequestPriority,
    assigneeId: row.assigneeId,
    tags: (row.tags as string[]) ?? [],
    watchers: opts.watchers ?? [],
    helpTopicId: row.helpTopicId,
    customFields: (row.customFields as Record<string, unknown>) ?? {},
    type: (row.type === 'antrag' ? 'antrag' : 'ticket'),
    // Structured request fields belong only to an Antrag. Gate them on the current
    // type so a ticket that was switched back from 'antrag' never surfaces stale
    // forWhom/what/approvedDocIds (the jsonb is retained in the DB, just not read).
    requestFields: row.type === 'antrag' ? toRequestFields(row.requestFields) : { forWhom: null, what: null, approvedDocIds: [] },
    messageCount: opts.messageCount,
    dueAt: iso(row.dueAt),
    responseDueAt: iso(row.responseDueAt),
    firstResponseAt: iso(row.firstResponseAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    closedAt: iso(row.closedAt),
    lockedBy: row.lockedBy,
    lockedAt: iso(row.lockedAt),
    preview: opts.preview ?? '',
  };
}

function toEvent(row: EventRow): TicketEvent {
  return {
    id: row.id,
    kind: row.kind as TicketEventKind,
    actorId: row.actorId,
    actorName: row.actorName,
    at: row.createdAt.toISOString(),
    body: row.body,
    meta: (row.metadata as Record<string, unknown>) ?? undefined,
  };
}

/** Query filters for listing/searching tickets, including department isolation scope. */
export interface TicketFilters {
  status?: RequestStatus;
  open?: boolean;
  assigneeId?: string;
  departmentId?: string;
  /** Department isolation scope. undefined = no restriction (System Admin);
      an array restricts to those departments (empty array = see nothing). */
  departmentIds?: string[];
  unassigned?: boolean;
  q?: string;
}

function whereFor(f: TicketFilters, closedKeys: string[]) {
  const conds = [];
  // Department isolation — applied first; an empty scope sees no tickets.
  if (f.departmentIds !== undefined) {
    conds.push(f.departmentIds.length ? inArray(tickets.departmentId, f.departmentIds) : sql`false`);
  }
  if (f.open && closedKeys.length) {
    conds.push(sql`${tickets.status} NOT IN (${sql.join(closedKeys.map((k) => sql`${k}`), sql`, `)})`);
  }
  if (f.status) conds.push(eq(tickets.status, f.status));
  if (f.assigneeId) conds.push(eq(tickets.assigneeId, f.assigneeId));
  if (f.unassigned) conds.push(isNull(tickets.assigneeId));
  if (f.departmentId) conds.push(eq(tickets.departmentId, f.departmentId));
  if (f.q) {
    const like = `%${f.q}%`;
    // Plain full-text match "anywhere in the ticket": subject / id / requester, PLUS
    // the conversation and internal notes (the opening message, replies and notes are
    // stored as ticket_events.body). Department isolation is unaffected — this OR-group
    // is ANDed with the department filter above, so a body match in another department
    // is still excluded.
    const contentMatch = db
      .select({ id: ticketEvents.ticketId })
      .from(ticketEvents)
      .where(and(inArray(ticketEvents.kind, ['created', 'reply', 'note']), ilike(ticketEvents.body, like)));
    conds.push(
      or(
        ilike(tickets.subject, like),
        ilike(tickets.id, like),
        ilike(tickets.requesterName, like),
        inArray(tickets.id, contentMatch),
      ),
    );
  }
  return conds.length ? and(...conds) : undefined;
}

/** Embeds a ticket's subject + opening for semantic search. Best-effort, non-fatal. */
export async function embedTicket(id: string, subject: string, opening: string): Promise<void> {
  try {
    const vec = await embed(`${subject}\n${opening}`.slice(0, 8000));
    if (vec) await db.update(tickets).set({ embedding: vec }).where(eq(tickets.id, id));
  } catch {
    // Ollama unreachable / embeddings off — lexical search still works.
  }
}

/**
 * Re-embeds a ticket from its CURRENT content — subject plus the opening and all
 * public replies — so semantic search reflects the latest thread, not just the
 * first message. Called after a reply is added (agent or inbound). Best-effort,
 * non-fatal: if embeddings are off/unreachable the existing vector is kept.
 */
export async function reembedTicket(id: string): Promise<void> {
  try {
    const [t] = await db.select({ subject: tickets.subject }).from(tickets).where(eq(tickets.id, id));
    if (!t) return;
    const rows = await db
      .select({ body: ticketEvents.body })
      .from(ticketEvents)
      .where(and(eq(ticketEvents.ticketId, id), inArray(ticketEvents.kind, ['created', 'reply'])))
      .orderBy(asc(ticketEvents.createdAt));
    const text = `${t.subject}\n${rows.map((r) => r.body).join('\n')}`.slice(0, 8000);
    const vec = await embed(text);
    if (vec) await db.update(tickets).set({ embedding: vec }).where(eq(tickets.id, id));
  } catch {
    // Ollama unreachable / embeddings off — lexical search still works.
  }
}

// Department condition mirroring whereFor's isolation: undefined = no restriction
// (System Admin), [] = sees nothing, otherwise restricted to those departments.
function deptCond(departmentIds?: string[]) {
  if (departmentIds === undefined) return undefined;
  return departmentIds.length ? inArray(tickets.departmentId, departmentIds) : sql`false`;
}

/** Semantic ticket matches (subject + opening), department-scoped. Empty if embeddings are off/unreachable. */
async function semanticTicketIds(q: string, departmentIds: string[] | undefined, k: number): Promise<{ id: string; sim: number }[]> {
  const { extras } = await getAISettings();
  if (!extras.embeddingsEnabled) return [];
  if (departmentIds !== undefined && departmentIds.length === 0) return [];
  const vec = await embed(q);
  if (!vec) return [];
  const literal = `[${vec.join(',')}]`;
  const conds = [sql`${tickets.embedding} IS NOT NULL`];
  const dc = deptCond(departmentIds);
  if (dc) conds.push(dc);
  const rows = await db
    .select({ id: tickets.id, sim: sql<number>`1 - (${tickets.embedding} <=> ${literal}::vector)` })
    .from(tickets)
    .where(and(...conds))
    .orderBy(sql`${tickets.embedding} <=> ${literal}::vector`)
    .limit(k);
  return rows.map((r) => ({ id: r.id, sim: Number(r.sim) }));
}

// Minimum cosine similarity for a ticket to count as "related" (filters noise).
const RELATED_MIN_SIM = 0.6;

/**
 * Tickets most similar to the given one, by their stored embeddings — for
 * duplicate / related detection. Department-scoped (pass the ticket's own scope)
 * and never returns the ticket itself. Empty when embeddings are off or the
 * ticket has no vector yet.
 */
export async function relatedTickets(
  ticketId: string,
  scope: DeptScope,
  k = 5,
): Promise<{ id: string; subject: string; status: string; sim: number }[]> {
  const { extras } = await getAISettings();
  if (!extras.embeddingsEnabled) return [];
  if (scope !== 'ALL' && scope.length === 0) return [];
  const srcEmb = sql`(SELECT embedding FROM ${tickets} WHERE id = ${ticketId})`;
  const conds = [
    sql`${tickets.embedding} IS NOT NULL`,
    sql`${tickets.id} <> ${ticketId}`,
    sql`(SELECT embedding FROM ${tickets} WHERE id = ${ticketId}) IS NOT NULL`,
  ];
  if (scope !== 'ALL') conds.push(inArray(tickets.departmentId, scope));
  const rows = await db
    .select({ id: tickets.id, subject: tickets.subject, status: tickets.status, sim: sql<number>`1 - (${tickets.embedding} <=> ${srcEmb})` })
    .from(tickets)
    .where(and(...conds))
    .orderBy(sql`${tickets.embedding} <=> ${srcEmb}`)
    .limit(k);
  return rows.map((r) => ({ id: r.id, subject: r.subject, status: r.status, sim: Number(r.sim) })).filter((r) => r.sim >= RELATED_MIN_SIM);
}

// Minimum cosine similarity for a semantic-only match to be shown (filters noise).
const SEMANTIC_MIN_SIM = 0.55;

/** Hybrid search: full-ticket lexical matches first (newest first), then semantically related ones. */
async function searchTicketRows(filters: TicketFilters, closedKeys: string[]): Promise<TicketListRow[]> {
  const lexRows = await db.select(LIST_COLUMNS).from(tickets).where(whereFor(filters, closedKeys)).orderBy(desc(tickets.createdAt));
  const lexIds = new Set(lexRows.map((r) => r.id));

  const sem = await semanticTicketIds(filters.q!, filters.departmentIds, 40);
  const extra = sem.filter((s) => s.sim >= SEMANTIC_MIN_SIM && !lexIds.has(s.id));
  if (extra.length === 0) return lexRows;

  // Re-fetch the semantic-only rows under the SAME filters as the lexical pass —
  // department isolation, open/status, assignee and unassigned — minus the `q`
  // lexical clause (these rows matched by meaning, not text). Without re-applying
  // status/assignee/unassigned, a semantic match could otherwise slip past those
  // filters (e.g. a CSV export scoped to one assignee). (M9)
  const conds = [inArray(tickets.id, extra.map((s) => s.id))];
  const base = whereFor({ ...filters, q: undefined }, closedKeys);
  if (base) conds.push(base);
  const fetched = await db.select(LIST_COLUMNS).from(tickets).where(and(...conds));
  const simOf = new Map(extra.map((s) => [s.id, s.sim]));
  fetched.sort((a, b) => (simOf.get(b.id) ?? 0) - (simOf.get(a.id) ?? 0));
  return [...lexRows, ...fetched];
}

/** Distinct tags currently in use across the caller's accessible tickets, sorted.
 *  Powers tag autocomplete so agents reuse existing tags instead of coining
 *  near-duplicates. Department-scoped. */
export async function distinctTags(scope: DeptScope): Promise<string[]> {
  if (scope !== 'ALL' && scope.length === 0) return [];
  const dept = scopeFilter(scope, tickets.departmentId);
  const rows = await db
    .select({ tag: sql<string>`jsonb_array_elements_text(${tickets.tags})` })
    .from(tickets)
    .where(dept ? and(dept) : undefined)
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  return rows.map((r) => r.tag).filter(Boolean);
}

/** Lists tickets matching the filters (hybrid search when `q` is set), with one-line previews. */
export async function listTickets(filters: TicketFilters = {}): Promise<Ticket[]> {
  const closedKeys = filters.open ? await closedStatusKeys() : [];
  const rows =
    filters.q && filters.q.trim()
      ? await searchTicketRows(filters, closedKeys)
      : await db.select(LIST_COLUMNS).from(tickets).where(whereFor(filters, closedKeys)).orderBy(desc(tickets.createdAt));
  if (rows.length === 0) return [];
  // Previews come from each ticket's opening ('created') event, fetched in one query.
  const ids = rows.map((r) => r.id);
  const created = await db
    .select({ ticketId: ticketEvents.ticketId, body: ticketEvents.body })
    .from(ticketEvents)
    .where(and(inArray(ticketEvents.ticketId, ids), eq(ticketEvents.kind, 'created')));
  const previews = new Map(created.map((e) => [e.ticketId, e.body.split('\n')[0].slice(0, 160)]));
  // Message counts (opening + replies + notes) per ticket, in one grouped query.
  const counts = await db
    .select({ ticketId: ticketEvents.ticketId, n: sql<number>`count(*)::int` })
    .from(ticketEvents)
    .where(and(inArray(ticketEvents.ticketId, ids), inArray(ticketEvents.kind, ['created', 'reply', 'note'])))
    .groupBy(ticketEvents.ticketId);
  const countMap = new Map(counts.map((c) => [c.ticketId, Number(c.n)]));
  return rows.map((r) => toTicket(r, { preview: previews.get(r.id) ?? '', messageCount: countMap.get(r.id) ?? 0 }));
}

/** Aggregate ticket counts for a dashboard / weekly-insights, department-scoped. */
export type TicketMetrics = {
  open: number;
  overdue: number;
  unassigned: number;
  createdLast7: number;
  resolvedLast7: number;
  byTeam: { departmentId: string | null; name: string; open: number }[];
};

export async function ticketMetrics(scope: DeptScope): Promise<TicketMetrics> {
  if (scope !== 'ALL' && scope.length === 0) {
    return { open: 0, overdue: 0, unassigned: 0, createdLast7: 0, resolvedLast7: 0, byTeam: [] };
  }
  const closedKeys = await closedStatusKeys();
  const dept = scopeFilter(scope, tickets.departmentId);
  const where = dept ? and(dept) : undefined;
  // count(*) FILTER (...) in one pass. `notClosed` excludes any configured closed status.
  const notClosed = closedKeys.length
    ? sql`${tickets.status} NOT IN (${sql.join(closedKeys.map((k) => sql`${k}`), sql`, `)})`
    : sql`TRUE`;
  const isClosed = closedKeys.length
    ? sql`${tickets.status} IN (${sql.join(closedKeys.map((k) => sql`${k}`), sql`, `)})`
    : sql`FALSE`;
  const weekAgo = sql`now() - interval '7 days'`;
  const [agg] = await db
    .select({
      open: sql<number>`count(*) FILTER (WHERE ${notClosed})::int`,
      overdue: sql<number>`count(*) FILTER (WHERE ${notClosed} AND ${tickets.dueAt} IS NOT NULL AND ${tickets.dueAt} < now())::int`,
      unassigned: sql<number>`count(*) FILTER (WHERE ${notClosed} AND ${tickets.assigneeId} IS NULL)::int`,
      createdLast7: sql<number>`count(*) FILTER (WHERE ${tickets.createdAt} >= ${weekAgo})::int`,
      resolvedLast7: sql<number>`count(*) FILTER (WHERE ${isClosed} AND coalesce(${tickets.resolvedAt}, ${tickets.closedAt}, ${tickets.updatedAt}) >= ${weekAgo})::int`,
    })
    .from(tickets)
    .where(where);
  const teamRows = await db
    .select({
      departmentId: tickets.departmentId,
      name: sql<string | null>`max(${departments.name})`,
      open: sql<number>`count(*)::int`,
    })
    .from(tickets)
    .leftJoin(departments, eq(tickets.departmentId, departments.id))
    .where(where ? and(where, notClosed) : notClosed)
    .groupBy(tickets.departmentId)
    .orderBy(desc(sql`count(*)`));
  return {
    open: Number(agg?.open ?? 0),
    overdue: Number(agg?.overdue ?? 0),
    unassigned: Number(agg?.unassigned ?? 0),
    createdLast7: Number(agg?.createdLast7 ?? 0),
    resolvedLast7: Number(agg?.resolvedLast7 ?? 0),
    byTeam: teamRows.map((r) => ({ departmentId: r.departmentId, name: r.name ?? '', open: Number(r.open) })),
  };
}

async function watchersFor(ticketId: string): Promise<string[]> {
  const rows = await db.select({ userId: ticketWatchers.userId }).from(ticketWatchers).where(eq(ticketWatchers.ticketId, ticketId));
  return rows.map((r) => r.userId);
}

/** Loads a single ticket with its full timeline (events + attached files), or null. */
export async function getTicket(id: string): Promise<(Ticket & { events: TicketEvent[] }) | null> {
  const [row] = await db.select().from(tickets).where(eq(tickets.id, id));
  if (!row) return null;
  const evRows = await db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, id)).orderBy(asc(ticketEvents.createdAt));
  const events = evRows.map(toEvent);
  // Attach files to their timeline events.
  const byEvent = await attachmentsForEvents(events.map((e) => e.id));
  for (const e of events) {
    const a = byEvent.get(e.id);
    if (a?.length) e.attachments = a;
  }
  const created = events.find((e) => e.kind === 'created');
  const watchers = await watchersFor(id);
  const ticket = toTicket(row, { preview: created ? created.body.split('\n')[0].slice(0, 160) : '', watchers });
  // Resolve the approved-request-document attachments for the detail view.
  const approvedDocs = ticket.requestFields.approvedDocIds.length
    ? await attachmentsByIds(ticket.requestFields.approvedDocIds)
    : [];
  return { ...ticket, approvedDocs, events };
}

async function insertEvent(
  ticketId: string,
  kind: TicketEventKind,
  actor: Actor,
  body: string,
  meta?: Record<string, unknown>,
  isPrivate = false,
): Promise<string> {
  const [row] = await db
    .insert(ticketEvents)
    .values({ ticketId, kind, actorId: actor.id, actorName: actor.name, body, metadata: meta ?? null, isPrivate })
    .returning({ id: ticketEvents.id });
  return row.id;
}

const touch = (id: string) => db.update(tickets).set({ updatedAt: new Date() }).where(eq(tickets.id, id));

/** Fields accepted when opening a new ticket; routing/SLA defaults fill the rest. */
export interface CreateTicketInput {
  subject: string;
  requesterName: string;
  requesterEmail?: string;
  departmentId?: string | null;
  helpTopicId?: string | null;
  customFields?: Record<string, unknown>;
  channel?: Channel;
  priority?: RequestPriority;
  dueAt?: string | null;
  message: string;
  source?: string;
  attachmentIds?: string[];
  /** Explicit Ticket/Antrag type. Omit (or 'auto') to let AI detect it on creation. */
  type?: RequestType;
  /** Structured Antrag fields the caller already filled (AI pre-fills the rest). */
  requestFields?: { forWhom?: string | null; what?: string | null };
  /** Approved-request-document attachment ids (linked to the ticket on create). */
  approvedDocIds?: string[];
}

/**
 * Resolves the request type + structured fields BEFORE the DB transaction (AI
 * calls are external and must not run inside it). Respects the `requests` AI
 * toggle and degrades gracefully — a slow/unavailable model never blocks ticket
 * creation, and only the ticket's OWN text is sent to the model (isolation
 * intact; the text is wrapped in untrusted-data markers in the AI task itself).
 */
async function resolveRequestMeta(
  input: CreateTicketInput,
): Promise<{ type: RequestType; forWhom: string | null; what: string | null }> {
  const { features } = await getAISettings();
  let type: RequestType = input.type ?? 'ticket';
  // Auto-detect only when the caller didn't pick a type (email / web form / "auto").
  if (input.type === undefined && features.requests) {
    const res = await detectRequestType(input.subject, input.message);
    if (res.ok) type = res.data.type;
  }
  let forWhom = sanitizeRequestText(input.requestFields?.forWhom);
  let what = sanitizeRequestText(input.requestFields?.what);
  // Pre-fill an Antrag's structured fields from the request text where the caller
  // left them blank (the agent reviews/edits later — AI never finalizes).
  if (type === 'antrag' && features.requests && (!forWhom || !what)) {
    const res = await draftRequestFields(input.subject, input.message);
    if (res.ok) {
      if (!forWhom) forWhom = sanitizeRequestText(res.data.forWhom);
      if (!what) what = sanitizeRequestText(res.data.what);
    }
  }
  return { type, forWhom, what };
}

/** Creates a ticket (number, routing, SLA due date, opening event) and embeds it best-effort. */
export async function createTicket(input: CreateTicketInput, _actor: Actor): Promise<Ticket> {
  // AI type-detection / field pre-fill happen before the transaction.
  const meta = await resolveRequestMeta(input);
  const approvedDocIds = (input.approvedDocIds ?? []).filter((x): x is string => typeof x === 'string').slice(0, 50);
  const result = await db.transaction(async (tx) => {
    // Serialize ticket-number allocation across concurrent creations. Without
    // this, two transactions read the same max(num) and collide on the unique
    // key, failing one create with a 500 (e.g. a burst of public submissions).
    // The lock is transaction-scoped and released on commit/rollback. (audit B4)
    await tx.execute(sql`SELECT pg_advisory_xact_lock(4700001)`);
    const [{ value: maxNum }] = await tx
      .select({ value: sql<number>`coalesce(max(${tickets.num}), 1000)` })
      .from(tickets);
    const num = Number(maxNum) + 1;
    const { general } = await getSystemSettings();
    const id = `${general.ticketPrefix || 'REQ'}-${num}`;
    const [defStatus, defPriority] = await Promise.all([defaultStatusKey(), defaultPriorityKey()]);

    // A help topic supplies routing defaults: its team (when the caller didn't
    // pick one) and its default priority (when none was chosen).
    const topic = input.helpTopicId ? await getHelpTopic(input.helpTopicId) : null;
    let departmentId = input.departmentId ?? topic?.departmentId ?? null;
    // Routing home: a ticket with no help topic and no explicit team would
    // otherwise be department-less and invisible in every team's queue (a
    // member only sees their departments). Land it in a real department — the
    // first one — so it is always reachable; routing rules may re-route it.
    if (!departmentId) {
      const [fallback] = await tx
        .select({ id: departments.id })
        .from(departments)
        .orderBy(asc(departments.position), asc(departments.name))
        .limit(1);
      departmentId = fallback?.id ?? null;
    }
    const priority = input.priority ?? topic?.defaultPriority ?? defPriority;
    const customValues = await sanitizeCustomValues(input.customFields);

    // Inherit the department's default SLA plan, which sets a real due date
    // (honoring business hours). An explicit dueAt from the caller wins.
    let slaPlanId: string | null = null;
    let dueAt: Date | null = input.dueAt ? new Date(input.dueAt) : null;
    let responseDueAt: Date | null = null;
    if (departmentId) {
      const [dept] = await tx.select({ planId: departments.defaultSlaPlanId }).from(departments).where(eq(departments.id, departmentId));
      slaPlanId = dept?.planId ?? null;
      if (slaPlanId) {
        const tz = general.timezone || 'UTC';
        const startIso = new Date().toISOString();
        if (!dueAt) {
          const due = await dueDateForPlan(slaPlanId, startIso, tz);
          if (due) dueAt = new Date(due);
        }
        // First-response target from the plan's responseMinutes (working hours).
        const respDue = await responseDueForPlan(slaPlanId, startIso, tz);
        if (respDue) responseDueAt = new Date(respDue);
      }
    }

    // Record the requester (keyed by email) so they build up a directory and can
    // be recommended when opening future tickets.
    const requesterId = await upsertRequester(tx, { name: input.requesterName, email: input.requesterEmail });
    const [row] = await tx
      .insert(tickets)
      .values({
        id,
        num,
        subject: input.subject,
        requesterName: input.requesterName,
        requesterEmail: input.requesterEmail ?? null,
        requesterId,
        departmentId,
        helpTopicId: input.helpTopicId ?? null,
        customFields: customValues,
        type: meta.type,
        requestFields: { forWhom: meta.forWhom, what: meta.what, approvedDocIds },
        channel: input.channel ?? 'Web form',
        status: defStatus,
        priority,
        slaPlanId,
        dueAt,
        responseDueAt,
        source: input.source ?? null,
      })
      .returning();
    const [created] = await tx
      .insert(ticketEvents)
      .values({ ticketId: id, kind: 'created', actorId: null, actorName: input.requesterName, body: input.message, requesterId })
      .returning({ id: ticketEvents.id });
    if (input.attachmentIds?.length) await linkAttachments(tx, input.attachmentIds, { ticketId: id, eventId: created.id, requesterId });
    // Approved request documents belong to the ticket but are not timeline messages.
    if (approvedDocIds.length) await linkTicketDocuments(tx, approvedDocIds, id);
    return { ticket: toTicket(row, { preview: input.message.split('\n')[0].slice(0, 160) }), id };
  });

  // Best-effort semantic embedding AFTER the ticket is committed, so a slow or
  // unavailable embeddings service never blocks or rolls back ticket creation.
  await embedTicket(result.id, input.subject, input.message);
  return result.ticket;
}

/** Appends a reply or internal note to a ticket's thread (notes are private). Returns false if missing. */
export async function addThreadEntry(
  id: string,
  kind: 'reply' | 'note',
  body: string,
  actor: Actor,
  meta?: Record<string, unknown>,
  attachmentIds?: string[],
): Promise<boolean> {
  const [t] = await db.select({ id: tickets.id, firstResponseAt: tickets.firstResponseAt }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  const eventId = await insertEvent(id, kind, actor, body, meta, kind === 'note');
  if (attachmentIds?.length) await linkAttachments(db, attachmentIds, { ticketId: id, eventId });
  // First-response SLA: stamp the time of the first public agent reply (notes
  // and inbound requester mail don't count — those don't pass through here).
  if (kind === 'reply' && !t.firstResponseAt) {
    await db.update(tickets).set({ firstResponseAt: new Date() }).where(eq(tickets.id, id));
  }
  await touch(id);
  // Keep the semantic-search embedding in step with the conversation.
  if (kind === 'reply') await reembedTicket(id);
  return true;
}

/** Changes status, stamps closed/resolved timestamps, logs it, and notifies on resolution. */
export async function setStatus(id: string, status: RequestStatus, actor: Actor, reason?: string): Promise<boolean> {
  const [t] = await db.select({ status: tickets.status }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  if (t.status === status) return true;
  const map = await statusMap();
  const nowClosed = map.get(status)?.isOpenState === false;
  const wasClosed = map.get(t.status)?.isOpenState === false;
  await db
    .update(tickets)
    .set({
      status,
      closedAt: nowClosed ? new Date() : null,
      resolvedAt: nowClosed ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(tickets.id, id));
  const kind: TicketEventKind = nowClosed ? 'closed' : wasClosed ? 'reopen' : 'status';
  const note = reason?.trim() ? ` Reason: ${reason.trim()}` : '';
  await insertEvent(id, kind, actor, `Status changed to ${status}.${note}`, { from: t.status, to: status, reason: reason?.trim() || undefined });
  // Tell the requester their ticket was resolved (if that template is enabled).
  if (nowClosed && !wasClosed) await sendTicketResolvedNotice(id);
  return true;
}

/** Updates a ticket's priority and logs the change. */
export async function setPriority(id: string, priority: RequestPriority, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ priority: tickets.priority }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  if (t.priority === priority) return true;
  await db.update(tickets).set({ priority, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'priority', actor, `Priority set to ${priority}.`, { from: t.priority, to: priority });
  return true;
}

/** (Re)assigns a ticket, notifies the assignee, and optionally routes it to the assignee's team. */
export async function setAssignee(id: string, assigneeId: string | null, assigneeName: string | null, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ departmentId: tickets.departmentId, subject: tickets.subject }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  await db.update(tickets).set({ assigneeId, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'assigned', actor, assigneeId ? `Assigned to ${assigneeName}.` : 'Unassigned.', { assigneeId });

  const { behavior } = await getSystemSettings();

  // Notify the new assignee (optionally even on self-assignment).
  if (assigneeId && (!behavior.suppressSelfAssignNotice || assigneeId !== actor.id)) {
    await notify(
      assigneeId,
      'assigned',
      {
        ticketId: id,
        title: `Assigned to you: ${t.subject} (${id})`,
        body: `${actor.name} assigned ${id} to you.`,
        i18n: { titleKey: 'item.assigned.title', bodyKey: 'item.assignedByAgent.body', params: { subject: t.subject, ref: id, actor: actor.name } },
      },
      { email: true },
    );
  }

  // The ticket follows the agent: if they belong to a team, route it there too.
  if (assigneeId && behavior.ticketFollowsAgentTeam) {
    const [u] = await db.select({ deptId: users.departmentId }).from(users).where(eq(users.id, assigneeId));
    if (u?.deptId && u.deptId !== t.departmentId) {
      const [d] = await db.select({ name: departments.name }).from(departments).where(eq(departments.id, u.deptId));
      await db.update(tickets).set({ departmentId: u.deptId, updatedAt: new Date() }).where(eq(tickets.id, id));
      await insertEvent(id, 'transfer', actor, `Routed to ${d?.name ?? 'the agent’s team'} (assignee’s team).`, { from: t.departmentId, to: u.deptId });
    }
  }
  return true;
}

/** Moves a ticket to another team and logs the transfer. */
export async function transferDepartment(id: string, departmentId: string, deptName: string, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ departmentId: tickets.departmentId }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  await db.update(tickets).set({ departmentId, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'transfer', actor, `Transferred to ${deptName}.`, { from: t.departmentId, to: departmentId });
  return true;
}

/** Sets or clears a ticket's due date and logs it. */
export async function setDue(id: string, dueAt: string | null, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  await db.update(tickets).set({ dueAt: dueAt ? new Date(dueAt) : null, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'due', actor, dueAt ? `Due date set to ${new Date(dueAt).toLocaleString()}.` : 'Due date cleared.', { dueAt });
  return true;
}

/** Merges submitted custom-field values (sanitized against definitions). */
export async function setCustomFields(id: string, values: Record<string, unknown>, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ cf: tickets.customFields }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  const clean = await sanitizeCustomValues(values);
  const merged = { ...((t.cf as Record<string, unknown>) ?? {}), ...clean };
  await db.update(tickets).set({ customFields: merged, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'note', actor, 'Updated ticket details.', { customFields: clean }, true);
  return true;
}

/**
 * Merges `sourceId` into `targetId`: moves the source's conversation, attachments
 * and watchers onto the target, then closes the source with a pointer note. The
 * source's opening becomes a normal reply on the target (so the target keeps one
 * opening). Returns a typed error rather than throwing. Department access for
 * both tickets is enforced by the caller.
 */
export async function mergeTickets(sourceId: string, targetId: string, actor: Actor): Promise<{ ok: boolean; error?: string }> {
  if (sourceId === targetId) return { ok: false, error: 'A ticket cannot be merged into itself.' };
  const closedKeys = await closedStatusKeys();
  const result = await db.transaction(async (tx) => {
    const [src] = await tx.select().from(tickets).where(eq(tickets.id, sourceId));
    const [tgt] = await tx.select().from(tickets).where(eq(tickets.id, targetId));
    if (!src || !tgt) return { ok: false, error: 'Ticket not found.' };
    // The source's opening message becomes a normal reply on the target.
    await tx.update(ticketEvents).set({ kind: 'reply' }).where(and(eq(ticketEvents.ticketId, sourceId), eq(ticketEvents.kind, 'created')));
    // Move the whole conversation + attachments to the target.
    await tx.update(ticketEvents).set({ ticketId: targetId }).where(eq(ticketEvents.ticketId, sourceId));
    await tx.update(attachments).set({ ticketId: targetId }).where(eq(attachments.ticketId, sourceId));
    // Move watchers (skip ones the target already has — composite PK).
    const srcWatchers = await tx.select({ userId: ticketWatchers.userId }).from(ticketWatchers).where(eq(ticketWatchers.ticketId, sourceId));
    for (const w of srcWatchers) {
      await tx.insert(ticketWatchers).values({ ticketId: targetId, userId: w.userId }).onConflictDoNothing();
    }
    await tx.delete(ticketWatchers).where(eq(ticketWatchers.ticketId, sourceId));
    // Record the merge on the target's thread.
    await tx.insert(ticketEvents).values({ ticketId: targetId, kind: 'note', actorId: actor.id, actorName: actor.name, body: `Merged ${sourceId} into this ticket.`, isPrivate: true });
    // Close the source and point it at the target.
    const set: Partial<typeof tickets.$inferInsert> = { updatedAt: new Date() };
    if (closedKeys.length) { set.status = closedKeys[0]; set.closedAt = new Date(); set.resolvedAt = new Date(); }
    await tx.update(tickets).set(set).where(eq(tickets.id, sourceId));
    await tx.insert(ticketEvents).values({ ticketId: sourceId, kind: 'note', actorId: actor.id, actorName: actor.name, body: `Merged into ${targetId}.`, isPrivate: true });
    return { ok: true };
  });
  // Refresh the target's semantic embedding to include the merged conversation.
  if (result.ok) await reembedTicket(targetId);
  return result;
}

/** Sets (or clears) a ticket's help topic — used to apply the AI categorization. */
export async function setHelpTopic(id: string, helpTopicId: string | null, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  await db.update(tickets).set({ helpTopicId, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'note', actor, helpTopicId ? 'Help topic set.' : 'Help topic cleared.', { helpTopicId }, true);
  return true;
}

/** Switches a ticket between 'ticket' and 'antrag' (an agent override of the AI guess). */
export async function setTicketType(id: string, type: RequestType, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ type: tickets.type }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  if (t.type === type) return true;
  await db.update(tickets).set({ type, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'note', actor, `Type changed to ${type}.`, { from: t.type, to: type }, true);
  return true;
}

/** Updates an Antrag's structured text fields (forWhom / what), preserving approved docs. */
export async function setRequestFields(
  id: string,
  values: { forWhom?: string | null; what?: string | null },
  actor: Actor,
): Promise<boolean> {
  const [t] = await db.select({ rf: tickets.requestFields }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  const current = toRequestFields(t.rf);
  const next: RequestFields = {
    forWhom: values.forWhom !== undefined ? sanitizeRequestText(values.forWhom) : current.forWhom,
    what: values.what !== undefined ? sanitizeRequestText(values.what) : current.what,
    approvedDocIds: current.approvedDocIds,
  };
  await db.update(tickets).set({ requestFields: next, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'note', actor, 'Updated request details.', { requestFields: { forWhom: next.forWhom, what: next.what } }, true);
  return true;
}

/** Links freshly-uploaded documents to the ticket as approved request documents. */
export async function addApprovedDocs(id: string, attachmentIds: string[], actor: Actor): Promise<boolean> {
  const [t] = await db.select({ rf: tickets.requestFields }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  const ids = attachmentIds.filter((x) => typeof x === 'string').slice(0, 50);
  const claimed = await linkTicketDocuments(db, ids, id);
  if (!claimed.length) return true;
  const current = toRequestFields(t.rf);
  const next: RequestFields = { ...current, approvedDocIds: [...current.approvedDocIds, ...claimed.filter((c) => !current.approvedDocIds.includes(c))] };
  await db.update(tickets).set({ requestFields: next, updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'note', actor, `Added ${claimed.length} approved request document(s).`, undefined, true);
  return true;
}

/** Removes an approved request document reference from the ticket (and deletes the file). */
export async function removeApprovedDoc(id: string, attachmentId: string, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ rf: tickets.requestFields }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  const current = toRequestFields(t.rf);
  if (!current.approvedDocIds.includes(attachmentId)) return true;
  const next: RequestFields = { ...current, approvedDocIds: current.approvedDocIds.filter((x) => x !== attachmentId) };
  await db.update(tickets).set({ requestFields: next, updatedAt: new Date() }).where(eq(tickets.id, id));
  await deleteTicketAttachment(attachmentId, id);
  await insertEvent(id, 'note', actor, 'Removed an approved request document.', undefined, true);
  return true;
}

async function getTags(id: string): Promise<string[] | null> {
  const [t] = await db.select({ tags: tickets.tags }).from(tickets).where(eq(tickets.id, id));
  return t ? ((t.tags as string[]) ?? []) : null;
}

/** Adds a tag (no-op if already present) and logs it. */
export async function addTag(id: string, tag: string, actor: Actor): Promise<boolean> {
  const tags = await getTags(id);
  if (!tags) return false;
  if (tags.includes(tag)) return true;
  await db.update(tickets).set({ tags: [...tags, tag], updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'tag', actor, `Added tag “${tag}”.`, { tag });
  return true;
}

/** Removes a tag and logs it. */
export async function removeTag(id: string, tag: string, actor: Actor): Promise<boolean> {
  const tags = await getTags(id);
  if (!tags) return false;
  await db.update(tickets).set({ tags: tags.filter((x) => x !== tag), updatedAt: new Date() }).where(eq(tickets.id, id));
  await insertEvent(id, 'tag', actor, `Removed tag “${tag}”.`, { tag });
  return true;
}

/** Adds a watcher to a ticket and logs it. */
export async function addWatcher(id: string, userId: string, userName: string, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  await db.insert(ticketWatchers).values({ ticketId: id, userId }).onConflictDoNothing();
  await insertEvent(id, 'watcher', actor, `Added ${userName} as a watcher.`, { userId });
  return true;
}

/** Removes a watcher from a ticket and logs it. */
export async function removeWatcher(id: string, userId: string, userName: string, actor: Actor): Promise<boolean> {
  const [t] = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.id, id));
  if (!t) return false;
  await db.delete(ticketWatchers).where(and(eq(ticketWatchers.ticketId, id), eq(ticketWatchers.userId, userId)));
  await insertEvent(id, 'watcher', actor, `Removed ${userName} as a watcher.`, { userId });
  return true;
}

const LOCK_TTL_MS = 5 * 60 * 1000;
/** Outcome of a lock attempt: success, or the name of the agent currently holding it. */
export type LockResult = { ok: true } | { ok: false; lockedByName: string };

/** Acquires the edit lock unless held fresh by another agent; null if the ticket is missing. */
export async function acquireLock(id: string, user: { id: string; name: string }): Promise<LockResult | null> {
  const [t] = await db.select({ lockedBy: tickets.lockedBy, lockedAt: tickets.lockedAt }).from(tickets).where(eq(tickets.id, id));
  if (!t) return null;
  const fresh = t.lockedAt && Date.now() - t.lockedAt.getTime() < LOCK_TTL_MS;
  if (t.lockedBy && t.lockedBy !== user.id && fresh) {
    const owner = await db.select({ name: users.name }).from(users).where(eq(users.id, t.lockedBy));
    return { ok: false, lockedByName: owner[0]?.name ?? 'another agent' };
  }
  await db.update(tickets).set({ lockedBy: user.id, lockedAt: new Date() }).where(eq(tickets.id, id));
  return { ok: true };
}

/** Releases the lock, but only if this user still holds it. */
export async function releaseLock(id: string, userId: string): Promise<void> {
  await db.update(tickets).set({ lockedBy: null, lockedAt: null }).where(and(eq(tickets.id, id), eq(tickets.lockedBy, userId)));
}

/** Exports the filtered ticket list as a CSV string (names resolved, fields RFC-escaped). */
export async function exportCsv(filters: TicketFilters = {}): Promise<string> {
  const list = await listTickets(filters);
  const deptRows = await db.select({ id: departments.id, name: departments.name }).from(departments);
  const userRows = await db.select({ id: users.id, name: users.name }).from(users);
  const deptNames = new Map(deptRows.map((d) => [d.id, d.name]));
  const userNames = new Map(userRows.map((u) => [u.id, u.name]));
  const headers = ['ID', 'Subject', 'Requester', 'Email', 'Department', 'Channel', 'Status', 'Priority', 'Assignee', 'Tags', 'Due', 'Created', 'Updated'];
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(',')];
  for (const t of list) {
    lines.push(
      [
        t.id,
        t.subject,
        t.requesterName,
        t.requesterEmail,
        t.departmentId ? deptNames.get(t.departmentId) ?? '' : '',
        t.channel,
        t.status,
        t.priority,
        t.assigneeId ? userNames.get(t.assigneeId) ?? '' : '',
        t.tags.join('; '),
        t.dueAt ?? '',
        t.createdAt,
        t.updatedAt,
      ]
        .map(esc)
        .join(','),
    );
  }
  return lines.join('\n');
}
