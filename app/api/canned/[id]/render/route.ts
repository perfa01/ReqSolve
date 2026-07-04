/**
 * Render a canned response's variables for a given ticket + acting agent,
 * returning ready-to-insert text. Session required.
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { renderCanned } from '@/lib/canned';
import { getTicket } from '@/lib/tickets';
import { canAccessDepartment, departmentScope } from '@/lib/access';

// Resolves a canned response's variables against a ticket + the acting agent.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const b = await req.json().catch(() => ({}));
  const ticketId = typeof b.ticketId === 'string' ? b.ticketId : '';
  if (!ticketId) return error('ticketId is required.');
  // Department isolation: rendering interpolates the ticket's requester PII
  // (name / email / subject). Ticket ids are sequential and enumerable, so an
  // agent must not render against a ticket outside their departments — treat a
  // foreign (or missing) ticket as not found.
  const ticket = await getTicket(ticketId);
  if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);
  // Scope the canned response too, so a foreign-department snippet isn't reachable.
  const body = await renderCanned(params.id, ticketId, { id: auth.id, name: auth.name }, departmentScope(auth));
  if (body === null) return error('Canned response not found.', 404);
  return json({ body });
}
