/**
 * AI suggestion for a ticket: retrieves the best-matching KB article and posts
 * it verbatim (the model only PICKS, never rewrites). Strictly department-scoped
 * to the ticket's department; results are cached per ticket+scope+provider.
 */
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope, type DeptScope } from '@/lib/access';
import { draftSuggestion, isSuggestionConfigured, suggestionProvider } from '@/lib/ai';
import { feedbackSignature, getKnowledge, knowledgeHelpfulness, knowledgeSignature, searchCandidates } from '@/lib/knowledge';
import { getTicket } from '@/lib/tickets';
import { getSystemSettings } from '@/lib/settings/system';
import { getAISettings } from '@/lib/settings';
import { db } from '@/lib/db';
import { tickets } from '@/lib/db/schema';

const MIN_LEXICAL = 0.01;

/** A KB-article suggestion for a ticket, or null when nothing clears the bar. */

type Suggestion = {
  knowledgeEntryId: string;
  /** The matched article's OWN content (verbatim) — not an AI rewrite. */
  solution: string;
  match: number;
  source: { id: string | null; title: string };
  /** Kept for backwards-compat; always false now — we post the article as-is. */
  aiDrafted: boolean;
  /** The article's flow diagram (sanitized SVG) and kept images, shown with it. */
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
} | null;

// Any signed-in user; returns (and caches) the suggestion for a ticket they can
// access. `force` bypasses the cache and recomputes.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const ticketId = typeof body.ticketId === 'string' ? body.ticketId : '';
  const force = body.force === true;
  if (!ticketId) return error('ticketId is required.');

  const ticket = await getTicket(ticketId);
  if (!ticket) return error('Ticket not found.', 404);
  // Department isolation: deny suggestions on a ticket outside the viewer's
  // departments (404, not just hidden) — same rule as the ticket data paths.
  if (!canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);

  // Respect the admin toggle: when "suggestions" is disabled, the panel is off —
  // do no retrieval or AI work, just return no suggestion.
  if (!(await getAISettings()).features.suggestions) return json({ ok: true, suggestion: null });

  // Retrieval is pre-filtered server-side to the TICKET's department (a ticket has
  // exactly one). The model receives only that department's knowledge as context,
  // so no instruction inside the ticket can cause cross-department knowledge to be
  // retrieved or surfaced. For an unscoped ticket (no department — only reachable by
  // a System Admin, since members are denied above) fall back to the viewer's scope.
  const scope: DeptScope = ticket.departmentId ? [ticket.departmentId] : departmentScope(auth);
  const scopeKey = scope === 'ALL' ? 'ALL' : [...scope].sort().join(',');

  const opening = ticket.events.find((e) => e.kind === 'created')?.body ?? '';
  const query = `${ticket.subject}\n${opening}`;

  // Provider-aware: Claude needs a key; Copilot needs the Entra app configured AND
  // this agent's Microsoft account connected (delegated, per-user).
  const aiOn = await isSuggestionConfigured(auth.id);
  const provider = await suggestionProvider();
  const minConfidence = (await getSystemSettings()).ai.similarityThreshold;
  const [kbSig, fbSig] = await Promise.all([knowledgeSignature(), feedbackSignature()]);
  // Scope AND provider are part of the cache key so a suggestion computed for one
  // department (or provider) is never served for another (e.g. after a transfer or
  // a provider switch).
  // `article-v2` bumps every cached suggestion so we recompute after switching
  // from AI-rewritten text to posting the article verbatim (with its diagram).
  const cacheKey = createHash('sha1').update(`article-v2|${query}|${kbSig}|${fbSig}|${minConfidence}|${scopeKey}|${provider}|${aiOn ? 'ai' : 'raw'}`).digest('hex');

  // Serve from cache unless the ticket content or knowledge base changed.
  const [row] = await db.select({ suggestion: tickets.suggestion, key: tickets.suggestionKey }).from(tickets).where(eq(tickets.id, ticketId));
  if (!force && row?.key === cacheKey && row.suggestion != null) {
    return json({ ok: true, suggestion: (row.suggestion as { result: Suggestion }).result, cached: true });
  }

  const result = await compute(ticket, opening, query, aiOn, minConfidence, scope, auth.id);

  // Cache the result (including "no match") so re-opening doesn't recompute.
  await db.update(tickets).set({ suggestion: { result }, suggestionKey: cacheKey }).where(eq(tickets.id, ticketId));
  return json({ ok: true, suggestion: result });
}

async function compute(
  ticket: { subject: string },
  opening: string,
  query: string,
  aiOn: boolean,
  minConfidence: number,
  scope: DeptScope,
  actorUserId: string,
): Promise<Suggestion> {
  // Retrieve within the department scope, then re-assert each candidate's department
  // (defense in depth) before it can enter the model context or be returned.
  const inScope = (departmentId: string | null) => scope === 'ALL' || (!!departmentId && scope.includes(departmentId));
  const candidates = (await searchCandidates(query, 8, scope)).filter((c) => inScope(c.departmentId));
  if (candidates.length === 0) return null;

  // Learn from past agent feedback: nudge entries that have solved similar
  // tickets up, and push down ones repeatedly marked "didn't help" so they stop
  // being suggested. delta is in confidence points (−25…+15).
  const help = await knowledgeHelpfulness(candidates.map((c) => c.id));
  const delta = (id: string) => Math.max(-25, Math.min(15, (help.get(id) ?? 0) * 5));

  if (aiOn) {
    // The AI is used ONLY to PICK the most relevant article — not to rewrite it.
    // We then post that article's own content + diagram, never an AI paraphrase.
    const drafted = await draftSuggestion(
      { subject: ticket.subject, body: opening },
      candidates.map((c) => ({ id: c.id, title: c.title, content: c.content })),
      { actorUserId },
    );
    if (drafted.ok && drafted.data.sourceId) {
      const src = candidates.find((c) => c.id === drafted.data.sourceId);
      // The model can only return an id from the scoped candidate set; ignore anything else.
      if (!src || !inScope(src.departmentId)) return null;
      const match = Math.max(0, Math.min(100, drafted.data.confidence + delta(src.id)));
      if (match < minConfidence) return null; // below the configured similarity threshold
      return await asArticleSuggestion(src, match, scope);
    }
    if (drafted.ok) return null; // model judged nothing relevant
  }

  // Non-AI fallback: rank by retrieval score plus the learned helpfulness nudge.
  const best = [...candidates].sort((a, b) => b.score + delta(b.id) / 100 - (a.score + delta(a.id) / 100))[0];
  if (best.score < MIN_LEXICAL || (help.get(best.id) ?? 0) <= -3) return null;
  return await asArticleSuggestion(best, Math.round(Math.min(1, best.score) * 100), scope);
}

/** Builds a suggestion that posts the article verbatim, with its diagram and images. */
async function asArticleSuggestion(
  src: { id: string; title: string; content: string; sourceTicketId: string | null; departmentId: string | null },
  match: number,
  scope: DeptScope,
): Promise<Suggestion> {
  // Fetch the chosen entry (scoped) for its diagram/images; fall back to the
  // candidate's content if it can't be loaded.
  const entry = await getKnowledge(src.id, scope).catch(() => null);
  return {
    knowledgeEntryId: src.id,
    solution: (entry?.content ?? src.content).trim(),
    match,
    source: { id: src.sourceTicketId, title: src.title },
    aiDrafted: false,
    diagramSvg: entry?.diagramSvg ?? null,
    imageAttachmentIds: entry?.imageAttachmentIds ?? [],
  };
}
