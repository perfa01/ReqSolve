// Gmail OAuth callback: validates the one-time state, exchanges the code, persists tokens.
import { NextResponse } from 'next/server';
import { isResponse, requireAdmin } from '@/lib/api';
import { exchangeCode } from '@/lib/email/oauth';
import { createAccount, getAccountRow, setOAuthTokens } from '@/lib/email/accounts';
import { getSetting, setSetting } from '@/lib/settings';

// Redirects back to the app root with a status query string (success/error reason).
const back = (params: string) => NextResponse.redirect(new URL(`/?${params}`, process.env.APP_URL || 'http://localhost:3000'));

interface Pending {
  state: string;
  name: string;
  accountId: string | null;
  kind?: 'gmail_oauth' | 'gmail_api';
}

// Google redirects here after consent (admin only). Exchanges the code, stores
// tokens, and creates (or reconnects) the Gmail mailbox.
export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const err = url.searchParams.get('error');
  if (err) return back(`email=error&reason=${encodeURIComponent(err)}`);
  if (!code || !state) return back('email=error&reason=missing_code');

  const pending = await getSetting<Pending>('email_oauth_pending');
  await setSetting('email_oauth_pending', { cleared: true });
  if (!pending || pending.state !== state) return back('email=error&reason=bad_state');

  try {
    const tok = await exchangeCode(code);
    let accountId = pending.accountId;
    if (accountId) {
      const existing = await getAccountRow(accountId);
      if (!existing) return back('email=error&reason=account_gone');
    } else {
      const created = await createAccount({
        name: pending.name || 'Gmail',
        address: tok.email,
        kind: pending.kind ?? 'gmail_api',
        authUser: tok.email,
      });
      accountId = created.id;
    }
    await setOAuthTokens(accountId, tok);
    return back('email=connected');
  } catch (e) {
    return back(`email=error&reason=${encodeURIComponent((e as Error).message.slice(0, 120))}`);
  }
}
