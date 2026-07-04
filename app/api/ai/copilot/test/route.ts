/**
 * Microsoft 365 Copilot connection test for the signed-in agent (delegated, so
 * it must run per-user rather than as an admin-level check).
 */
import { error, isResponse, json, requireUser } from '@/lib/api';
import { copilotTest } from '@/lib/ai/copilot';

// Tests the Entra app + the signed-in user's connection by creating a Copilot
// conversation with their delegated token.
export async function POST() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  try {
    await copilotTest(auth.id);
    return json({ ok: true });
  } catch (e) {
    return error(`Test failed: ${(e as Error).message}`, 502);
  }
}
