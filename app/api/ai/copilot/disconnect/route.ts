/**
 * Microsoft 365 Copilot disconnect: clears the signed-in agent's stored tokens.
 */
import { isResponse, json, requireUser } from '@/lib/api';
import { disconnect } from '@/lib/ai/copilot';

// Removes the signed-in user's stored Microsoft Copilot tokens.
export async function POST() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  await disconnect(auth.id);
  return json({ ok: true });
}
