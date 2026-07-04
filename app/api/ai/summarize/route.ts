/**
 * One-click AI summary of a ticket thread for the working agent. Session +
 * department-scoped (a ticket outside the viewer's departments 404s); reads only
 * the ticket's own conversation. Gated by the `summary` AI feature toggle.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { summarizeThread } from '@/lib/ai';
import { getTicket } from '@/lib/tickets';
import { getAISettings } from '@/lib/settings';

export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const ticketId = typeof body.ticketId === 'string' ? body.ticketId : '';
  if (!ticketId) return error('ticketId is required.');

  const ticket = await getTicket(ticketId);
  if (!ticket) return error('Ticket not found.', 404);
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);

  if (!(await getAISettings()).features.summary) return json({ ok: false, reason: 'not_configured' });

  // Only the conversational events (opening, replies, internal notes) — the
  // agent-visible thread of this one ticket.
  const entries = (ticket.events ?? [])
    .filter((e) => e.kind === 'created' || e.kind === 'reply' || e.kind === 'note')
    .map((e) => ({
      who: e.actorName,
      kind: e.kind === 'note' ? 'internal note' : e.kind === 'created' ? 'opening' : 'reply',
      body: e.body,
    }));

  const res = await summarizeThread({ subject: ticket.subject }, entries);
  if (!res.ok) return json({ ok: false, reason: res.reason, message: res.message });
  return json({ ok: true, summary: res.data.summary });
}
