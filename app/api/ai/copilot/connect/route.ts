/**
 * Microsoft 365 Copilot connect: kicks off the Entra delegated OAuth flow for
 * the signed-in agent (each agent links their own Microsoft account).
 */
import { NextResponse } from 'next/server';
import { isResponse, requireUser } from '@/lib/api';
import { isEncryptionConfigured } from '@/lib/crypto';
import { copilotConfigured, getAISettings, setSetting } from '@/lib/settings';
import { copilotAuthUrl } from '@/lib/ai/copilot';

// Starts the Entra delegated OAuth flow for the SIGNED-IN user (Copilot is
// per-user / delegated). Stores a one-time state to verify the callback.
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const { copilot } = await getAISettings();
  if (!copilotConfigured(copilot)) {
    return NextResponse.json({ error: 'Microsoft 365 Copilot is not configured. Add the tenant id, client id and client secret first.' }, { status: 400 });
  }
  // Per-user OAuth tokens are stored encrypted at rest; refuse without a key (M3).
  if (!isEncryptionConfigured()) {
    return NextResponse.json({ error: 'Set ENCRYPTION_KEY before connecting (your Microsoft tokens are stored encrypted). See .env.example.' }, { status: 503 });
  }
  const state = crypto.randomUUID();
  await setSetting(`copilot_oauth_pending:${auth.id}`, { state, at: Date.now() });
  return NextResponse.redirect(copilotAuthUrl(copilot, state));
}
