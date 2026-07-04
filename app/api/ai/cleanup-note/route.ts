/**
 * AI assist: tidy an agent's internal note. Any signed-in user; read-only on the
 * ticket (full ticket context is passed so the rewrite stays on-topic).
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canAccessDepartment } from '@/lib/access';
import { cleanupNote } from '@/lib/ai';
import { getAISettings } from '@/lib/settings';
import { getTicket } from '@/lib/tickets';

// Rewrites the supplied note text; returns the cleaned text or an AI-unavailable reason.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  // Respect the admin toggle: when the "clean-up" feature is off, don't call the
  // AI (reported as not-enabled — the graceful path the UI already handles).
  if (!(await getAISettings()).features.cleanup) return json({ ok: false, reason: 'not_configured' });

  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return error('Nothing to clean up.');

  // Always give the AI the full ticket context, not just the note.
  let context: { subject: string; body: string } | undefined;
  if (typeof body.ticketId === 'string' && body.ticketId) {
    const ticket = await getTicket(body.ticketId);
    // Department isolation: never feed a ticket from outside the agent's
    // departments to the model (ticket ids are enumerable). Matches ai/suggest.
    if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) return error('Ticket not found.', 404);
    const opening = ticket.events.find((e) => e.kind === 'created')?.body ?? '';
    context = { subject: ticket.subject, body: opening };
  }

  const result = await cleanupNote(text, context);
  if (!result.ok) return json({ ok: false, reason: result.reason, message: result.message });
  return json({ ok: true, ...result.data });
}
