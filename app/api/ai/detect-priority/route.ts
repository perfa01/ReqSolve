/**
 * AI assist: suggest a ticket priority from its subject + opening message.
 * Any signed-in user; read-only — the caller decides whether to apply it.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { detectPriority } from '@/lib/ai';
import { getAISettings } from '@/lib/settings';
import { getTicket } from '@/lib/tickets';

// Returns the inferred priority, or an AI-unavailable reason.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  // Respect the admin toggle: skip the AI when priority detection is disabled.
  if (!(await getAISettings()).features.priority) return json({ ok: false, reason: 'not_configured' });

  const body = await req.json().catch(() => ({}));
  const ticketId = typeof body.ticketId === 'string' ? body.ticketId : '';
  if (!ticketId) return error('ticketId is required.');

  const ticket = await getTicket(ticketId);
  // Department isolation: don't derive AI output from a ticket outside the
  // agent's departments (ticket ids are enumerable). Matches ai/suggest.
  if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);
  const opening = ticket.events.find((e) => e.kind === 'created')?.body ?? '';

  const result = await detectPriority(ticket.subject, opening);
  if (!result.ok) return json({ ok: false, reason: result.reason, message: result.message });
  return json({ ok: true, ...result.data });
}
