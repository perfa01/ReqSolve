/** Outbound email: send an agent reply through the mailbox, threaded. Server-only. */

import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { ticketEvents, tickets } from '../db/schema';
import { getAccountRow, getSendingAccount, getSendingAccountForDept, type EmailAccountRow } from './accounts';
import { describeMailError, smtpTransport } from './transport';
import { loadAttachmentsWithData } from '../attachments';

function subjectFor(ticketId: string, subject: string): string {
  const base = subject.replace(/^\s*re\s*:\s*/i, '').trim();
  const tagged = base.includes(`[${ticketId}]`) ? base : `${base} [${ticketId}]`;
  return `Re: ${tagged}`;
}

/**
 * Picks the account a ticket's replies should go through: its own source mailbox
 * when still enabled, otherwise a mailbox in the ticket's OWN department (or a
 * global one). The fallback is department-confined so a reply never goes out
 * through another department's mailbox. (M10)
 */
async function accountForTicket(source: string | null, departmentId: string | null): Promise<EmailAccountRow | null> {
  const m = source?.match(/^email:(.+)$/);
  if (m) {
    const acc = await getAccountRow(m[1]);
    if (acc && acc.enabled) return acc;
  }
  return getSendingAccountForDept(departmentId);
}

/**
 * Sends a plain notification email to an internal address through the configured
 * mailbox. Best-effort: returns false if no mailbox is set up or sending fails.
 */
export async function sendNotificationEmail(to: string, subject: string, text: string): Promise<boolean> {
  const account = await getSendingAccount();
  if (!account) return false;
  try {
    if (account.kind === 'gmail_api') {
      const { sendViaApi } = await import('./gmail-api');
      await sendViaApi(account, { to, subject, text });
      return true;
    }
    const transport = await smtpTransport(account);
    await transport.sendMail({ from: { name: account.name, address: account.address }, to, subject, text });
    return true;
  } catch (e) {
    console.error('[reqsolve] notification email failed:', describeMailError(e));
    return false;
  }
}

/**
 * Emails an agent reply to the ticket's requester. Returns the sent Message-ID
 * (to store on the reply event) or an error. No-op-safe: returns a reason when
 * email isn't possible so the in-app reply still succeeds.
 */
export async function sendTicketReply(
  ticketId: string,
  body: string,
  attachmentIds: string[] = [],
): Promise<{ ok: true; messageId: string } | { ok: false; reason: string }> {
  const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
  if (!ticket) return { ok: false, reason: 'Ticket not found.' };
  if (!ticket.requesterEmail) return { ok: false, reason: 'Requester has no email address.' };

  const account = await accountForTicket(ticket.source, ticket.departmentId);
  if (!account) return { ok: false, reason: 'No email account is configured to send from for this ticket’s team.' };

  // Build threading headers from every Message-ID seen on this ticket.
  const refRows = await db
    .select({ mid: sql<string>`${ticketEvents.metadata}->>'messageId'` })
    .from(ticketEvents)
    .where(and(eq(ticketEvents.ticketId, ticketId), sql`${ticketEvents.metadata}->>'messageId' IS NOT NULL`))
    .orderBy(asc(ticketEvents.createdAt));
  const refs = refRows.map((r) => r.mid).filter(Boolean);
  const inReplyTo = refs[refs.length - 1];

  const subject = subjectFor(ticket.id, ticket.subject);
  const files = await loadAttachmentsWithData(attachmentIds);
  try {
    if (account.kind === 'gmail_api') {
      const { sendViaApi } = await import('./gmail-api');
      const { messageId } = await sendViaApi(account, {
        to: ticket.requesterEmail,
        subject,
        text: body,
        inReplyTo: inReplyTo || undefined,
        references: refs.length ? refs : undefined,
        attachments: files,
      });
      return { ok: true, messageId };
    }
    const transport = await smtpTransport(account);
    const info = await transport.sendMail({
      from: { name: account.name, address: account.address },
      to: ticket.requesterEmail,
      subject,
      text: body,
      inReplyTo: inReplyTo || undefined,
      references: refs.length ? refs : undefined,
      attachments: files.map((f) => ({ filename: f.filename, content: f.content, contentType: f.mime })),
    });
    return { ok: true, messageId: info.messageId };
  } catch (e) {
    return { ok: false, reason: describeMailError(e) };
  }
}
