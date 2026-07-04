/**
 * AI customer-reply drafting for a ticket: grounds on the SAME KB article the
 * suggestion already matched (cached on the ticket), and writes a customer-facing
 * reply for the agent to REVIEW and send — never auto-sent. Falls back to the
 * same department-scoped retrieval the suggestion uses when no suggestion is
 * cached yet. Strictly department-scoped; same prompt-injection hardening.
 */
import { eq } from 'drizzle-orm';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope, type DeptScope } from '@/lib/access';
import { draftCustomerReply, isSuggestionConfigured } from '@/lib/ai';
import { getKnowledge, searchCandidates } from '@/lib/knowledge';
import { getTicket } from '@/lib/tickets';
import { getAISettings } from '@/lib/settings';
import { getSystemSettings } from '@/lib/settings/system';
import { db } from '@/lib/db';
import { tickets } from '@/lib/db/schema';

type GroundingEntry = { id: string; title: string; content: string; departmentId: string | null };

// Any signed-in user who can access the ticket. Produces a customer-facing draft
// reply grounded in the matched KB article; the agent always reviews before sending.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const ticketId = typeof body.ticketId === 'string' ? body.ticketId : '';
  if (!ticketId) return error('ticketId is required.');

  const ticket = await getTicket(ticketId);
  if (!ticket) return error('Ticket not found.', 404);
  // Department isolation: deny on a ticket outside the viewer's departments
  // (404, not just hidden) — same rule as the suggestion / ticket data paths.
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);

  // Respect the AI toggle: drafting is part of the suggestion pipeline, so it is
  // gated by the same "suggestions" feature flag. Off ⇒ no retrieval / AI work.
  if (!(await getAISettings()).features.suggestions) return json({ ok: false, reason: 'not_configured' });

  // Provider must be ready (Claude key, or Copilot configured + this user connected).
  if (!(await isSuggestionConfigured(auth.id))) return json({ ok: false, reason: 'not_configured' });

  // Retrieval/grounding is pre-filtered to the TICKET's own department (a ticket
  // has exactly one); an unscoped ticket is only reachable by a System Admin, who
  // falls back to their own scope. No instruction inside the ticket can widen this.
  const scope: DeptScope = ticket.departmentId ? [ticket.departmentId] : departmentScope(auth);
  const inScope = (departmentId: string | null) => scope === 'ALL' || (!!departmentId && scope.includes(departmentId));

  const opening = ticket.events.find((e) => e.kind === 'created')?.body ?? '';
  const query = `${ticket.subject}\n${opening}`;

  // Prefer the article the SUGGESTION already matched, so the draft is grounded in
  // exactly what the agent sees in the panel (no separate, possibly-divergent pick).
  // getKnowledge re-asserts department scope, so a cached id from another scope is
  // ignored. Fall back to live retrieval only when there's no usable cached match.
  let grounded: GroundingEntry | null = null;
  const [row] = await db.select({ suggestion: tickets.suggestion }).from(tickets).where(eq(tickets.id, ticketId));
  const matchedId = (row?.suggestion as { result?: { knowledgeEntryId?: string } } | null)?.result?.knowledgeEntryId;
  if (matchedId) {
    const entry = await getKnowledge(matchedId, scope).catch(() => null);
    if (entry && inScope(entry.departmentId)) {
      grounded = { id: entry.id, title: entry.title, content: entry.content, departmentId: entry.departmentId };
    }
  }

  // The candidate set the model writes from: the single matched article when we
  // have one, otherwise the same department-scoped retrieval the suggestion uses.
  const candidates: GroundingEntry[] = grounded
    ? [grounded]
    : (await searchCandidates(query, 8, scope))
        .filter((c) => inScope(c.departmentId))
        .map((c) => ({ id: c.id, title: c.title, content: c.content, departmentId: c.departmentId }));
  if (candidates.length === 0) return json({ ok: true, reply: null, reason: 'no_match' });

  const { instanceName } = (await getSystemSettings()).general;
  const drafted = await draftCustomerReply(
    { subject: ticket.subject, body: opening },
    candidates.map((c) => ({ id: c.id, title: c.title, content: c.content })),
    { requesterName: ticket.requesterName, agentName: auth.name, instanceName, actorUserId: auth.id },
  );

  if (!drafted.ok) return json({ ok: false, reason: drafted.reason, message: drafted.message });

  // Resolve which article it wrote from. When we already pinned the matched
  // article, relevance was decided by the suggestion match — accept the written
  // reply even if the model didn't echo the id back. In the retrieval fallback we
  // still require the model to have picked an in-scope candidate.
  const pickedId = drafted.data.sourceId ?? (grounded ? grounded.id : null);
  const src = pickedId ? candidates.find((c) => c.id === pickedId) : null;
  if (!src || !inScope(src.departmentId) || !drafted.data.reply.trim()) {
    return json({ ok: true, reply: null, reason: 'no_match' });
  }
  return json({ ok: true, reply: drafted.data.reply, source: { id: src.id, title: src.title } });
}
