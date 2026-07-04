/**
 * Records agent feedback on an AI suggestion / KB entry so retrieval can learn
 * from it. Department-scoped; the "outdated" correction requires kb.approve.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope } from '@/lib/access';
import { getKnowledge, recordFeedback } from '@/lib/knowledge';
import { getTicket } from '@/lib/tickets';

// Writes a feedback record for a ticket (and optional KB entry), both checked against the viewer's departments.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const ticketId = typeof body.ticketId === 'string' ? body.ticketId : '';
  const allowed = ['not_applicable', 'outdated', 'helpful', 'not_helpful'] as const;
  const type = allowed.includes(body.type) ? (body.type as (typeof allowed)[number]) : null;
  if (!ticketId || !type) return error('ticketId and a valid type are required.');

  // Department isolation: only give feedback on a ticket in your departments.
  const ticket = await getTicket(ticketId);
  if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);

  const scope = departmentScope(auth);
  const knowledgeEntryId = typeof body.knowledgeEntryId === 'string' ? body.knowledgeEntryId : null;
  // Department isolation: the referenced KB entry must be in your departments too.
  if (knowledgeEntryId && !(await getKnowledge(knowledgeEntryId, scope))) return error('Knowledge entry not found.', 404);

  // Correcting/versioning a KB entry ("outdated") is an approval action.
  if (type === 'outdated') {
    const perms = auth.permissions ?? [];
    if (!(perms.includes('*') || perms.includes('kb.approve'))) return error('You don’t have permission to correct knowledge.', 403);
  }

  await recordFeedback(
    {
      ticketId,
      knowledgeEntryId,
      type,
      actorId: auth.id,
      correction: typeof body.correction === 'string' ? body.correction : undefined,
    },
    scope,
  );
  return json({ ok: true });
}
