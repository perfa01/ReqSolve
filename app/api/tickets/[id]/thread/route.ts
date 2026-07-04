/**
 * Ticket thread endpoint: post a public reply or an internal note. Replies are
 * also emailed to the requester. Session required; department-scoped.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { addThreadEntry, getTicket } from '@/lib/tickets';
import { notifyMentions } from '@/lib/notifications';
import { sendTicketReply } from '@/lib/email/send';
import { hasActiveAccounts } from '@/lib/email/accounts';

// Append a reply (to the requester) or an internal note to the ticket thread.
// Replies are also emailed to the requester through the configured mailbox.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  // Department isolation: cannot post to a ticket outside your departments.
  const ticket = await getTicket(params.id);
  if (!ticket) return error('Ticket not found.', 404);
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);

  const body = await req.json().catch(() => ({}));
  const kind = body.kind === 'note' ? 'note' : body.kind === 'reply' ? 'reply' : null;
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  const attachmentIds = Array.isArray(body.attachmentIds) ? body.attachmentIds.filter((x: unknown) => typeof x === 'string') : [];
  if (!kind) return error('Invalid entry type.');
  if (!text && attachmentIds.length === 0) return error('Message cannot be empty.');

  // Public replies require the reply permission; internal notes need only access.
  if (kind === 'reply') {
    const perms = auth.permissions ?? [];
    if (!(perms.includes('*') || perms.includes('tickets.reply'))) return error('You don’t have permission to reply.', 403);
  }

  let meta: Record<string, unknown> | undefined;
  let emailed = false;
  let emailWarning: string | null = null;

  if (kind === 'reply') {
    const sent = await sendTicketReply(params.id, text, attachmentIds);
    if (sent.ok) {
      emailed = true;
      meta = { messageId: sent.messageId, channel: 'Email', direction: 'outbound', emailed: true };
    } else {
      meta = { direction: 'outbound', emailed: false, emailError: sent.reason };
      // Only warn the agent when email delivery was actually expected.
      if (await hasActiveAccounts()) emailWarning = sent.reason;
    }
  }

  const ok = await addThreadEntry(params.id, kind, text, { id: auth.id, name: auth.name }, meta, attachmentIds);
  if (!ok) return error('Ticket not found.', 404);

  // @-mentions in an internal note notify the named agents (dept-access checked
  // in notifyMentions, so a mention can't leak the ticket across departments).
  if (kind === 'note') {
    const mentions = Array.isArray(body.mentions) ? (body.mentions as unknown[]).filter((x): x is string => typeof x === 'string') : [];
    if (mentions.length) {
      await notifyMentions(params.id, ticket.departmentId, ticket.subject, mentions, { id: auth.id, name: auth.name });
    }
  }
  return json({ ticket: await getTicket(params.id), emailed, emailWarning });
}
