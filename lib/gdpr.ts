/** GDPR tools: data export, anonymization, and retention purge. Server-only. */

import 'server-only';
import { and, eq, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { db } from './db';
import { attachments, requesters, ticketEvents, tickets } from './db/schema';
import { getSystemSettings } from './settings/system';
import { storage } from './storage';
import { closedStatusKeys } from './statuses';

const REDACTED = '[redacted]';
const ANON_NAME = 'Anonymized user';
/** Escapes a literal string for safe use as a POSIX regex pattern in SQL. */
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Full export of everything ReqSolve holds about one requester — the directory
 * record, their tickets, every ticket event, and attachment metadata. After
 * erasure the redacted rows are what's exported, so the dump reflects reality.
 */
export async function exportRequester(id: string): Promise<Record<string, unknown> | null> {
  const [r] = await db.select().from(requesters).where(eq(requesters.id, id));
  if (!r) return null;
  const ts = await db.select().from(tickets).where(eq(tickets.requesterId, id));
  const ticketIds = ts.map((t) => t.id);
  // Events/attachments belonging to this person, whether still on one of their
  // tickets OR moved onto another ticket by a merge (matched via requesterId).
  const eventScope = ticketIds.length
    ? or(inArray(ticketEvents.ticketId, ticketIds), eq(ticketEvents.requesterId, id))
    : eq(ticketEvents.requesterId, id);
  const attScope = ticketIds.length
    ? or(inArray(attachments.ticketId, ticketIds), eq(attachments.requesterId, id))
    : eq(attachments.requesterId, id);
  const events = await db.select().from(ticketEvents).where(eventScope);
  // Attachment METADATA (no bytes) so the export is complete without bloating it.
  const atts = await db
    .select({
      id: attachments.id,
      ticketId: attachments.ticketId,
      eventId: attachments.eventId,
      filename: attachments.filename,
      mime: attachments.mime,
      size: attachments.size,
      uploadedBy: attachments.uploadedBy,
      createdAt: attachments.createdAt,
    })
    .from(attachments)
    .where(attScope);
  return {
    exportedAt: new Date().toISOString(),
    requester: r,
    tickets: ts,
    events,
    attachments: atts,
  };
}

/**
 * GDPR erasure: removes a requester's personal data while keeping the tickets
 * themselves (anonymized) for stats/history. Done in ONE transaction so the
 * scrub is all-or-nothing, covering every place the PII lives:
 *  - the directory record (name/email/org/notes),
 *  - denormalized ticket fields, the ticket SUBJECT, and the semantic EMBEDDING
 *    (which encodes subject+body PII and is searchable → nulled, falls back to
 *    lexical),
 *  - ticket-event bodies: the requester's own inbound messages are wiped, and any
 *    residual literal email mention in agent notes is scrubbed,
 *  - attachments the requester uploaded (inbound) — rows now, files after commit.
 */
export async function anonymizeRequester(id: string): Promise<{ ok: boolean; tickets: number }> {
  const [r] = await db.select().from(requesters).where(eq(requesters.id, id));
  if (!r) return { ok: false, tickets: 0 };
  const oldEmail = r.email;
  let ticketCount = 0;
  let pathsToRemove: string[] = [];

  await db.transaction(async (tx) => {
    const ts = await tx.select({ id: tickets.id }).from(tickets).where(eq(tickets.requesterId, id));
    const ticketIds = ts.map((t) => t.id);
    ticketCount = ticketIds.length;

    // Directory record (email is unique → keep it unique but opaque).
    await tx.update(requesters).set({ name: ANON_NAME, email: `anon+${id}@removed.invalid`, org: null, notes: null }).where(eq(requesters.id, id));

    if (ticketIds.length) {
      // Denormalized PII + subject + the searchable embedding.
      await tx
        .update(tickets)
        .set({ requesterName: ANON_NAME, requesterEmail: null, subject: REDACTED, embedding: null })
        .where(eq(tickets.requesterId, id));
    }

    // The requester's own inbound content, wherever it now lives — still on one
    // of their tickets, OR moved onto another ticket by a merge (requesterId).
    // Wipe their inbound message bodies + the From display name.
    const inboundEvents = ticketIds.length
      ? and(or(inArray(ticketEvents.ticketId, ticketIds), eq(ticketEvents.requesterId, id)), isNull(ticketEvents.actorId))
      : and(eq(ticketEvents.requesterId, id), isNull(ticketEvents.actorId));
    await tx.update(ticketEvents).set({ body: REDACTED, actorName: ANON_NAME }).where(inboundEvents);

    // Scrub any residual literal email mention from remaining (agent-authored)
    // event bodies on their tickets — case-insensitive, literal match.
    if (oldEmail && ticketIds.length) {
      await tx
        .update(ticketEvents)
        .set({ body: sql`regexp_replace(${ticketEvents.body}, ${escapeRegex(oldEmail)}, ${REDACTED}, 'gi')` })
        .where(and(inArray(ticketEvents.ticketId, ticketIds), sql`${ticketEvents.body} ILIKE ${'%' + oldEmail + '%'}`));
    }

    // Attachments the requester uploaded (inbound → uploadedBy null), on their
    // tickets OR merged elsewhere (requesterId). Delete rows in-transaction;
    // remove the files after commit (the filesystem isn't transactional).
    const attInbound = ticketIds.length
      ? and(or(inArray(attachments.ticketId, ticketIds), eq(attachments.requesterId, id)), isNull(attachments.uploadedBy))
      : and(eq(attachments.requesterId, id), isNull(attachments.uploadedBy));
    const atts = await tx
      .select({ id: attachments.id, storagePath: attachments.storagePath })
      .from(attachments)
      .where(attInbound);
    pathsToRemove = atts.map((a) => a.storagePath);
    if (atts.length) await tx.delete(attachments).where(inArray(attachments.id, atts.map((a) => a.id)));
  });

  // Remove the stored files outside the transaction (best-effort; rows are already gone).
  for (const p of pathsToRemove) await storage().remove(p).catch(() => {});

  return { ok: true, tickets: ticketCount };
}

/** Purges tickets closed longer than the configured retention window (0 = off). */
export async function runRetention(): Promise<number> {
  const { gdpr } = await getSystemSettings();
  if (!gdpr.retentionDays || gdpr.retentionDays <= 0) return 0;
  const closed = await closedStatusKeys();
  if (closed.length === 0) return 0;
  const cutoff = new Date(Date.now() - gdpr.retentionDays * 24 * 60 * 60 * 1000);
  // Closed tickets whose closure (or last update, if closedAt is missing) predates the cutoff.
  const stale = await db
    .select({ id: tickets.id })
    .from(tickets)
    .where(and(inArray(tickets.status, closed), lt(sql`coalesce(${tickets.closedAt}, ${tickets.updatedAt})`, cutoff)));
  if (stale.length === 0) return 0;
  const staleIds = stale.map((t) => t.id);
  // Collect the stored files BEFORE deleting the rows (attachment rows cascade
  // with the ticket, but the files on disk do not — delete them explicitly).
  const files = await db
    .select({ storagePath: attachments.storagePath })
    .from(attachments)
    .where(inArray(attachments.ticketId, staleIds));
  await db.delete(tickets).where(inArray(tickets.id, staleIds)); // events + attachment rows cascade
  for (const f of files) await storage().remove(f.storagePath).catch(() => {});
  return stale.length;
}
