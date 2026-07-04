/**
 * AI assist: polish an agent's draft reply. Any signed-in user; operates only
 * on the supplied text (no ticket lookup).
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { improveReply } from '@/lib/ai';
import { getAISettings } from '@/lib/settings';

// Returns the improved reply text, or an AI-unavailable reason.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  // The "clean-up / improve grammar & tone" feature governs this action too.
  if (!(await getAISettings()).features.cleanup) return json({ ok: false, reason: 'not_configured' });

  const body = await req.json().catch(() => ({}));
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) return error('Nothing to improve.');

  const result = await improveReply(text);
  if (!result.ok) return json({ ok: false, reason: result.reason, message: result.message });
  return json({ ok: true, reply: result.data.reply });
}
