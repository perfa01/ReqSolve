/**
 * Suggests a help topic (category) for a ticket. Department-scoped: only the
 * ticket's own department's topics enter the model context. Gated by the
 * `suggestions` AI toggle. The agent applies the suggestion (never auto-set).
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope, type DeptScope } from '@/lib/access';
import { suggestHelpTopic } from '@/lib/ai';
import { listActiveHelpTopics } from '@/lib/helpTopics';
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

  const scope: DeptScope = ticket.departmentId ? [ticket.departmentId] : departmentScope(auth);
  const topics = (await listActiveHelpTopics(scope)).map((tp) => ({ id: tp.id, name: tp.name }));
  const opening = ticket.events?.find((e) => e.kind === 'created')?.body ?? '';
  const res = await suggestHelpTopic({ subject: ticket.subject, body: opening }, topics);
  if (!res.ok) return json({ ok: false, reason: res.reason, message: res.message });
  if (!res.data.topicId) return json({ ok: true, topic: null });
  const topic = topics.find((tp) => tp.id === res.data.topicId);
  return json({ ok: true, topic: topic ? { id: topic.id, name: topic.name } : null });
}
