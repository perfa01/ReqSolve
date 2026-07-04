/** Inbound email → tickets. Polls IMAP, threads replies, creates new tickets. Server-only. */

import 'server-only';
import { simpleParser } from 'mailparser';
import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../db';
import { ticketEvents, tickets } from '../db/schema';
import { createTicket, reembedTicket } from '../tickets';
import { applyAutomation } from '../rules';
import { createAttachment } from '../attachments';
import { notifyTicketFollowers } from '../notifications';
import { sendNewTicketAutoresponse } from './templates';
import { getSystemSettings } from '../settings/system';
import { closedStatusKeys, defaultStatusKey } from '../statuses';
import { getActiveAccounts, recordSync, type EmailAccountRow } from './accounts';
import { describeMailError, imapClient } from './transport';
import { extractReplyText } from './quote';
import { pickThreadTicket } from '../dept-isolation';
import type { InboundMessage } from './types';

const SUBJECT_TAG = /\[(REQ-\d+)\]/i;

/** Reads a header value as a string from a mailparser ParsedMail. */
function headerStr(parsed: { headers?: Map<string, unknown> }, name: string): string {
  const v = parsed.headers?.get(name);
  if (!v) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'object' && v !== null && 'value' in v) return String((v as { value: unknown }).value);
  return String(v);
}

/**
 * Detects bounces, delivery-status notifications, vacation/auto-replies and
 * mailer-daemon mail — none of which should become tickets (and replying to them
 * just creates an endless loop). Errs toward catching machine-generated mail.
 */
export function isAutomatedMessage(parsed: {
  headers?: Map<string, unknown>;
  from?: { value?: { address?: string; name?: string }[] };
  subject?: string;
}): boolean {
  const from = (parsed.from?.value?.[0]?.address || '').toLowerCase();
  const fromName = (parsed.from?.value?.[0]?.name || '').toLowerCase();
  if (headerStr(parsed, 'return-path').trim() === '<>') return true; // null return-path = bounce
  const autoSub = headerStr(parsed, 'auto-submitted').toLowerCase();
  if (autoSub && autoSub !== 'no') return true;
  const precedence = headerStr(parsed, 'precedence').toLowerCase();
  if (['bulk', 'auto_reply', 'junk', 'list'].includes(precedence)) return true;
  if (headerStr(parsed, 'x-autoreply') || headerStr(parsed, 'x-autorespond')) return true;
  if (/mailer-daemon|postmaster|no-?reply|do-?not-?reply|donotreply/.test(from)) return true;
  if (/mail delivery (sub)?system|delivery status notification|automatic reply|auto.?reply|abwesenheit/.test(fromName)) return true;
  const ct = headerStr(parsed, 'content-type').toLowerCase();
  if (ct.includes('multipart/report') || ct.includes('delivery-status')) return true;
  const subj = (parsed.subject || '').toLowerCase();
  if (/delivery status notification|undeliverable|mail delivery failed|returned mail|delivery (has )?failed|out of office|auto.?reply|abwesenheit/.test(subj)) return true;
  return false;
}

/** Maps mailparser attachments to our inbound shape (skips inline/empty parts). */
export function mapInboundAttachments(list: unknown): { filename: string; mime: string; content: Buffer }[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((a) => a && a.content && (a.disposition === 'attachment' || a.filename))
    .map((a) => ({
      filename: (a.filename as string) || 'attachment',
      mime: (a.contentType as string) || 'application/octet-stream',
      content: a.content as Buffer,
    }));
}

/**
 * Finds an existing ticket this message belongs to (by header refs, then subject
 * tag) — but ONLY within the receiving mailbox's department. Matching is scoped
 * in SQL to `departmentId`, and the result is re-checked by `pickThreadTicket`,
 * so an external sender can't inject a reply into (or reopen) another
 * department's ticket via a guessed [REQ-N] tag or forged message-id. When there
 * is no in-department match this returns null and the caller opens a NEW ticket.
 */
async function findThreadTicket(msg: InboundMessage, departmentId: string | null): Promise<string | null> {
  // Only tickets belonging to the receiving mailbox's department are candidates
  // (a null mailbox department matches only null-department tickets).
  const deptCond = departmentId === null ? isNull(tickets.departmentId) : eq(tickets.departmentId, departmentId);
  const candidates: { id: string; departmentId: string | null }[] = [];

  const refs = [msg.inReplyTo, ...msg.references].filter(Boolean) as string[];
  if (refs.length) {
    const rows = await db
      .select({ id: tickets.id, departmentId: tickets.departmentId })
      .from(ticketEvents)
      .innerJoin(tickets, eq(tickets.id, ticketEvents.ticketId))
      .where(and(inArray(sql`${ticketEvents.metadata}->>'messageId'`, refs), deptCond))
      .limit(1);
    candidates.push(...rows);
  }
  if (candidates.length === 0) {
    const tag = msg.subject.match(SUBJECT_TAG);
    if (tag) {
      const rows = await db
        .select({ id: tickets.id, departmentId: tickets.departmentId })
        .from(tickets)
        .where(and(eq(tickets.id, tag[1].toUpperCase()), deptCond))
        .limit(1);
      candidates.push(...rows);
    }
  }
  return pickThreadTicket(candidates, departmentId);
}

/** Skips an inbound message we've already ingested (idempotency for re-polls). */
async function alreadyIngested(messageId: string | null): Promise<boolean> {
  if (!messageId) return false;
  const rows = await db
    .select({ id: ticketEvents.id })
    .from(ticketEvents)
    .where(sql`${ticketEvents.metadata}->>'messageId' = ${messageId}`)
    .limit(1);
  return rows.length > 0;
}

function cleanSubject(s: string): string {
  return s.replace(SUBJECT_TAG, '').replace(/^\s*(re|aw|fwd?)\s*:\s*/i, '').trim() || '(no subject)';
}

/**
 * Turns one inbound message into a new ticket or a reply on its thread.
 * Skips automated mail and messages already ingested (idempotent re-polls).
 */
export async function ingestMessage(account: EmailAccountRow, msg: InboundMessage): Promise<'created' | 'appended' | 'skipped'> {
  if (msg.auto) return 'skipped'; // bounces / auto-replies / mailer-daemon never become tickets
  if (await alreadyIngested(msg.messageId)) return 'skipped';
  // Scope thread-matching to the receiving mailbox's department (isolation).
  const ticketId = await findThreadTicket(msg, account.departmentId);

  if (ticketId) {
    // The requester-of-record for this thread — stamped on the inbound message
    // and its files so GDPR erasure follows them even across a later merge.
    const [tRow] = await db.select({ requesterId: tickets.requesterId }).from(tickets).where(eq(tickets.id, ticketId));
    const requesterId = tRow?.requesterId ?? null;
    const stripQuoted = (await getSystemSettings()).behavior.stripQuotedReplies;
    const closed = await closedStatusKeys();
    const reopen = await defaultStatusKey();
    const statusExpr = closed.length
      ? sql`CASE WHEN ${tickets.status} IN (${sql.join(closed.map((k) => sql`${k}`), sql`, `)}) THEN ${reopen} ELSE ${tickets.status} END`
      : sql`${tickets.status}`;
    // Insert the reply (which carries the dedup marker) AND reopen the ticket in
    // ONE transaction. Otherwise a crash between them persists the reply — so the
    // re-poll skips it as already-ingested — while the ticket stays closed, and
    // the reply is buried forever. (audit B5)
    const ev = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(ticketEvents)
        .values({
          ticketId,
          kind: 'reply',
          actorId: null,
          actorName: msg.fromName || msg.fromEmail,
          body: stripQuoted ? extractReplyText({ text: msg.text, html: msg.html }) : msg.text,
          metadata: { messageId: msg.messageId, channel: 'Email', direction: 'inbound' },
          requesterId,
        })
        .returning({ id: ticketEvents.id });
      await tx.update(tickets).set({ unread: true, status: statusExpr, updatedAt: new Date() }).where(eq(tickets.id, ticketId));
      return row;
    });
    await storeInboundAttachments(msg, ticketId, ev.id, requesterId);
    // Refresh the semantic-search embedding to include the new inbound message.
    await reembedTicket(ticketId);
    // Tell the assignee/watchers the requester replied.
    const from = msg.fromName || msg.fromEmail;
    await notifyTicketFollowers(
      ticketId,
      'reply',
      {
        ticketId,
        title: `New reply on ${ticketId}`,
        body: `${from} replied to ${ticketId}.`,
        i18n: { titleKey: 'item.reply.title', bodyKey: 'item.reply.body', params: { ref: ticketId, from } },
      },
      { email: true },
    );
    return 'appended';
  }

  const ticket = await createTicket(
    {
      subject: cleanSubject(msg.subject),
      requesterName: msg.fromName || msg.fromEmail,
      requesterEmail: msg.fromEmail,
      departmentId: account.departmentId,
      channel: 'Email',
      priority: account.defaultPriority as never,
      message: msg.text,
      source: `email:${account.id}`,
    },
    { id: null, name: msg.fromName || msg.fromEmail },
  );
  // Tag the opening event with the Message-ID so future replies thread to it.
  const [createdEv] = await db
    .update(ticketEvents)
    .set({ metadata: { messageId: msg.messageId, channel: 'Email', direction: 'inbound' } })
    .where(and(eq(ticketEvents.ticketId, ticket.id), eq(ticketEvents.kind, 'created')))
    .returning({ id: ticketEvents.id });
  if (createdEv) {
    const [tRow] = await db.select({ requesterId: tickets.requesterId }).from(tickets).where(eq(tickets.id, ticket.id));
    await storeInboundAttachments(msg, ticket.id, createdEv.id, tRow?.requesterId ?? null);
  }
  await applyAutomation(ticket.id);
  // Acknowledge the requester if the autoresponder template is enabled.
  await sendNewTicketAutoresponse(ticket.id);
  return 'created';
}

/** Saves an inbound email's attachments and links them to its timeline event. */
async function storeInboundAttachments(msg: InboundMessage, ticketId: string, eventId: string, requesterId: string | null): Promise<void> {
  for (const a of msg.attachments) {
    try {
      await createAttachment({ buffer: a.content, filename: a.filename, mime: a.mime, uploadedBy: null, ticketId, eventId, requesterId });
    } catch (e) {
      console.error('[reqsolve] failed to store inbound attachment', a.filename, (e as Error).message);
    }
  }
}

/** Polls a Gmail-API account via HTTPS (no IMAP). */
async function syncViaApi(account: EmailAccountRow): Promise<{ created: number; appended: number; error?: string }> {
  let created = 0;
  let appended = 0;
  try {
    const { fetchNewViaApi } = await import('./gmail-api');
    const { messages, historyId, baseline } = await fetchNewViaApi(account);
    if (!baseline) {
      for (const msg of messages) {
        const outcome = await ingestMessage(account, msg);
        if (outcome === 'created') created++;
        else if (outcome === 'appended') appended++;
      }
    }
    await recordSync(account.id, { gmailHistoryId: historyId, error: null });
    return { created, appended };
  } catch (e) {
    const error = describeMailError(e);
    await recordSync(account.id, { error });
    return { created, appended, error };
  }
}

/** Polls one account for new mail (Gmail API over HTTPS, or IMAP by UID). */
export async function syncAccount(account: EmailAccountRow): Promise<{ created: number; appended: number; error?: string }> {
  if (!account.syncEnabled) return { created: 0, appended: 0 };
  if (account.kind === 'gmail_api') return syncViaApi(account);
  const client = await imapClient(account);
  let created = 0;
  let appended = 0;
  let maxUid = account.lastUid ?? 0;
  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const mailbox = client.mailbox;
      const uidNext = (mailbox && typeof mailbox !== 'boolean' && mailbox.uidNext) || 1;

      // First sync: record the high-water mark and skip the existing backlog.
      if (account.lastUid == null) {
        await recordSync(account.id, { lastUid: Math.max(0, uidNext - 1), error: null });
        return { created: 0, appended: 0 };
      }

      const range = `${account.lastUid + 1}:*`;
      for await (const m of client.fetch({ uid: range }, { uid: true, source: true })) {
        if (m.uid <= account.lastUid) continue; // IMAP returns the last msg for N:* even if none are new
        const parsed = await simpleParser(m.source as Buffer);
        const msg: InboundMessage = {
          uid: m.uid,
          messageId: parsed.messageId ?? null,
          inReplyTo: parsed.inReplyTo ?? null,
          references: parsed.references ? (Array.isArray(parsed.references) ? parsed.references : [parsed.references]) : [],
          fromName: parsed.from?.value?.[0]?.name ?? '',
          fromEmail: parsed.from?.value?.[0]?.address ?? '',
          subject: parsed.subject ?? '(no subject)',
          text: (parsed.text ?? parsed.html ?? '').toString().trim() || '(empty message)',
          html: typeof parsed.html === 'string' ? parsed.html : '',
          date: parsed.date ?? new Date(),
          attachments: mapInboundAttachments(parsed.attachments),
          auto: isAutomatedMessage(parsed),
        };
        if (!msg.fromEmail) { maxUid = Math.max(maxUid, m.uid); continue; }
        const outcome = await ingestMessage(account, msg);
        if (outcome === 'created') created++;
        else if (outcome === 'appended') appended++;
        maxUid = Math.max(maxUid, m.uid);
      }
    } finally {
      lock.release();
    }
    await client.logout();
    await recordSync(account.id, { lastUid: maxUid, error: null });
    return { created, appended };
  } catch (e) {
    const error = describeMailError(e);
    await recordSync(account.id, { error });
    try { client.close(); } catch { /* noop */ }
    return { created, appended, error };
  }
}

/** Polls every active, sync-enabled account. */
export async function syncAllAccounts(): Promise<{ created: number; appended: number; accounts: number; errors: string[] }> {
  const accounts = await getActiveAccounts();
  let created = 0;
  let appended = 0;
  const errors: string[] = [];
  for (const a of accounts) {
    const r = await syncAccount(a);
    created += r.created;
    appended += r.appended;
    if (r.error) errors.push(`${a.address}: ${r.error}`);
  }
  return { created, appended, accounts: accounts.length, errors };
}
