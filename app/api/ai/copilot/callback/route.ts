/**
 * Microsoft 365 Copilot OAuth callback: Entra redirects here after consent.
 * Delegated/per-user flow — tokens are tied to the signed-in agent.
 */
import { NextResponse } from 'next/server';
import { isResponse, requireUser } from '@/lib/api';
import { getAISettings, getSetting, setSetting } from '@/lib/settings';
import { copilotExchangeCode, saveConnection } from '@/lib/ai/copilot';

const back = (params: string) => NextResponse.redirect(new URL(`/?${params}`, process.env.APP_URL || 'http://localhost:3000'));

// Entra redirects here after consent. Exchanges the code for delegated tokens and
// stores them (encrypted) for THIS user.
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const err = url.searchParams.get('error_description') || url.searchParams.get('error');
  if (err) return back(`copilot=error&reason=${encodeURIComponent(err.slice(0, 120))}`);
  if (!code || !state) return back('copilot=error&reason=missing_code');

  const key = `copilot_oauth_pending:${auth.id}`;
  const pending = await getSetting<{ state: string }>(key);
  await setSetting(key, { cleared: true });
  if (!pending || pending.state !== state) return back('copilot=error&reason=bad_state');

  try {
    const { copilot } = await getAISettings();
    const tok = await copilotExchangeCode(copilot, code);
    await saveConnection(auth.id, { account: tok.account, refreshToken: tok.refreshToken, accessToken: tok.accessToken, expiresAt: tok.expiresAt });
    return back('copilot=connected');
  } catch (e) {
    return back(`copilot=error&reason=${encodeURIComponent((e as Error).message.slice(0, 120))}`);
  }
}
