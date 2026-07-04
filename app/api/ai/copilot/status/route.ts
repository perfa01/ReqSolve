/**
 * Microsoft 365 Copilot status: tenant/app config + this agent's connection
 * state, so the UI can render setup vs. connect. Never leaks the client secret.
 */
import { isResponse, json, requireUser } from '@/lib/api';
import { copilotConfigured, getAISettings } from '@/lib/settings';
import { getConnection } from '@/lib/ai/copilot';

// Copilot setup + this user's connection state. Never returns the client secret.
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const { copilot } = await getAISettings();
  const conn = await getConnection(auth.id);
  return json({
    configured: copilotConfigured(copilot),
    tenantId: copilot.tenantId,
    clientId: copilot.clientId,
    hasSecret: !!copilot.clientSecret,
    connected: !!conn?.refreshToken,
    account: conn?.account ?? null,
  });
}
