/**
 * Suggests the canned response that best fits a ticket. Session + department-
 * scoped: only the ticket's OWN department's canned responses ever enter the
 * model context or are returned (isolation intact). Gated by the `suggestions`
 * AI feature toggle. The returned body is rendered (variables resolved) so it
 * drops straight into the composer for the agent to review and edit.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope, type DeptScope } from '@/lib/access';
import { suggestCanned } from '@/lib/ai';
import { listCanned, renderCanned } from '@/lib/canned';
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

  if (!(await getAISettings()).features.suggestions) return json({ ok: false, reason: 'not_configured' });

  // Candidate canned responses are pre-filtered to the ticket's department.
  const scope: DeptScope = ticket.departmentId ? [ticket.departmentId] : departmentScope(auth);
  const candidates = await listCanned(scope);
  if (!candidates.length) return json({ ok: true, canned: null, reason: 'no_match' });

  const opening = ticket.events?.find((e) => e.kind === 'created')?.body ?? '';
  const res = await suggestCanned(
    { subject: ticket.subject, body: opening },
    candidates.map((c) => ({ id: c.id, title: c.title, body: c.body })),
  );
  if (!res.ok) return json({ ok: false, reason: res.reason, message: res.message });
  if (!res.data.cannedId) return json({ ok: true, canned: null, reason: 'no_match' });

  // renderCanned re-asserts scope, so a foreign id can never resolve.
  const rendered = await renderCanned(res.data.cannedId, ticketId, { id: auth.id, name: auth.name }, scope);
  if (rendered == null) return json({ ok: true, canned: null, reason: 'no_match' });
  const meta = candidates.find((c) => c.id === res.data.cannedId);
  return json({ ok: true, canned: { id: res.data.cannedId, title: meta?.title ?? '', body: rendered } });
}
