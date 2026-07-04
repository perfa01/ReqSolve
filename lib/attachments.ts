/** Attachment storage + ticket/event linking. Server-only. */

import 'server-only';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from './db';
import { attachments } from './db/schema';
import { storage } from './storage';
import { isBlockedFilename } from './upload-safety';

export interface AttachmentMeta {
  id: string;
  filename: string;
  mime: string;
  size: number;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export function checkUpload(
  filename: string,
  size: number,
  policy: { maxMb: number; blockedExtensions: string[] },
): { ok: true } | { ok: false; error: string } {
  if (size <= 0) return { ok: false, error: 'Empty file.' };
  const maxBytes = policy.maxMb * 1024 * 1024;
  if (size > maxBytes) return { ok: false, error: `File is too large (max ${policy.maxMb} MB).` };
  // Blocks the admin's configured extensions AND always-blocked script-capable
  // types (svg/html/…), which are a stored-XSS vector regardless of config.
  if (isBlockedFilename(filename, policy.blockedExtensions)) {
    return { ok: false, error: 'That file type is not allowed.' };
  }
  return { ok: true };
}

/** Persists a file to storage and records it (unlinked until a ticket/event claims it). */
export async function createAttachment(input: {
  buffer: Buffer;
  filename: string;
  mime: string;
  uploadedBy: string | null;
  ticketId?: string | null;
  eventId?: string | null;
  requesterId?: string | null;
}): Promise<AttachmentMeta> {
  const storagePath = await storage().save(input.buffer, input.filename);
  const [row] = await db
    .insert(attachments)
    .values({
      filename: input.filename.slice(0, 255),
      mime: input.mime || 'application/octet-stream',
      size: input.buffer.length,
      storagePath,
      uploadedBy: input.uploadedBy,
      ticketId: input.ticketId ?? null,
      eventId: input.eventId ?? null,
      requesterId: input.requesterId ?? null,
    })
    .returning();
  return { id: row.id, filename: row.filename, mime: row.mime, size: row.size };
}

/** Claims freshly-uploaded (still-unlinked) attachments for a ticket/event. */
export async function linkAttachments(
  client: Tx | typeof db,
  ids: string[],
  link: { ticketId: string; eventId: string; requesterId?: string | null },
): Promise<void> {
  if (!ids.length) return;
  await client
    .update(attachments)
    .set({ ticketId: link.ticketId, eventId: link.eventId, requesterId: link.requesterId ?? null })
    .where(and(inArray(attachments.id, ids), isNull(attachments.eventId)));
}

/** Claims freshly-uploaded (still-unlinked) attachments for a ticket WITHOUT an
 *  event — used for an Antrag's "approved documents", which belong to the ticket
 *  but are not timeline messages. Only unlinked uploads are claimed. */
export async function linkTicketDocuments(
  client: Tx | typeof db,
  ids: string[],
  ticketId: string,
): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await client
    .update(attachments)
    .set({ ticketId })
    .where(and(inArray(attachments.id, ids), isNull(attachments.eventId), isNull(attachments.ticketId)))
    .returning({ id: attachments.id });
  return rows.map((r) => r.id);
}

/** Metadata for the given attachment ids, in input order (missing ids dropped). */
export async function attachmentsByIds(ids: string[]): Promise<AttachmentMeta[]> {
  if (!ids.length) return [];
  const rows = await db
    .select({ id: attachments.id, filename: attachments.filename, mime: attachments.mime, size: attachments.size })
    .from(attachments)
    .where(inArray(attachments.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is AttachmentMeta => !!r);
}

/** Attachments grouped by their event, for rendering the timeline. */
export async function attachmentsForEvents(eventIds: string[]): Promise<Map<string, AttachmentMeta[]>> {
  const out = new Map<string, AttachmentMeta[]>();
  if (!eventIds.length) return out;
  const rows = await db
    .select({ id: attachments.id, filename: attachments.filename, mime: attachments.mime, size: attachments.size, eventId: attachments.eventId })
    .from(attachments)
    .where(inArray(attachments.eventId, eventIds));
  for (const r of rows) {
    if (!r.eventId) continue;
    const list = out.get(r.eventId) ?? [];
    list.push({ id: r.id, filename: r.filename, mime: r.mime, size: r.size });
    out.set(r.eventId, list);
  }
  return out;
}

export interface AttachmentFile extends AttachmentMeta {
  storagePath: string;
  /** Owning ticket (null for unlinked uploads / KB-import files). */
  ticketId: string | null;
  /** Owning KB entry (null for ticket files / unlinked uploads). */
  knowledgeEntryId: string | null;
}

export async function getAttachment(id: string): Promise<AttachmentFile | null> {
  const [row] = await db.select().from(attachments).where(eq(attachments.id, id));
  return row
    ? { id: row.id, filename: row.filename, mime: row.mime, size: row.size, storagePath: row.storagePath, ticketId: row.ticketId, knowledgeEntryId: row.knowledgeEntryId }
    : null;
}

/** Loads attachment rows + bytes for sending as email attachments. */
export async function loadAttachmentsWithData(ids: string[]): Promise<{ filename: string; mime: string; content: Buffer }[]> {
  if (!ids.length) return [];
  const rows = await db.select().from(attachments).where(inArray(attachments.id, ids));
  const out: { filename: string; mime: string; content: Buffer }[] = [];
  for (const r of rows) {
    try {
      out.push({ filename: r.filename, mime: r.mime, content: await storage().read(r.storagePath) });
    } catch {
      /* skip unreadable file */
    }
  }
  return out;
}

/**
 * Deletes the given attachments (rows + stored files) only if they are still
 * unlinked — not attached to any ticket, event, or knowledge entry. Used to
 * clean up import uploads when the agent discards the drafts. Returns the count
 * actually removed.
 */
export async function deleteUnlinkedAttachments(ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  const rows = await db
    .select()
    .from(attachments)
    .where(and(
      inArray(attachments.id, ids),
      isNull(attachments.ticketId),
      isNull(attachments.eventId),
      isNull(attachments.knowledgeEntryId),
    ));
  for (const r of rows) {
    await storage().remove(r.storagePath).catch(() => {});
    await db.delete(attachments).where(eq(attachments.id, r.id));
  }
  return rows.length;
}

/** Deletes one attachment (row + file) but only if it belongs to the given ticket
 *  — used when an agent removes an approved request document. */
export async function deleteTicketAttachment(attachmentId: string, ticketId: string): Promise<boolean> {
  const [row] = await db
    .select()
    .from(attachments)
    .where(and(eq(attachments.id, attachmentId), eq(attachments.ticketId, ticketId)));
  if (!row) return false;
  await storage().remove(row.storagePath).catch(() => {});
  await db.delete(attachments).where(eq(attachments.id, attachmentId));
  return true;
}
