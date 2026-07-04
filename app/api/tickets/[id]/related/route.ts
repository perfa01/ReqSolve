/**
 * Related / possible-duplicate tickets, by embedding similarity. Department-
 * scoped to the ticket's own department (never surfaces another team's tickets).
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope, type DeptScope } from '@/lib/access';
import { getTicket, relatedTickets } from '@/lib/tickets';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const ticket = await getTicket(params.id);
  if (!ticket) return error('Ticket not found.', 404);
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);

  const scope: DeptScope = ticket.departmentId ? [ticket.departmentId] : departmentScope(auth);
  const related = await relatedTickets(params.id, scope, 5);
  return json({ related });
}
