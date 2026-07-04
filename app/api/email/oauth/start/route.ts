// Entry point for the Gmail OAuth consent flow; redirects the admin to Google.
import { NextResponse } from 'next/server';
import { isResponse, requireAdmin } from '@/lib/api';
import { isEncryptionConfigured } from '@/lib/crypto';
import { authUrl, googleConfigured } from '@/lib/email/oauth';
import { setSetting } from '@/lib/settings';

// Kicks off the Gmail OAuth flow (admin only). Stores a one-time state to verify the callback.
export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  if (!googleConfigured()) {
    return NextResponse.json(
      { error: 'Gmail OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.' },
      { status: 400 },
    );
  }
  // The flow stores OAuth tokens encrypted at rest; refuse to start without a key (M3).
  if (!isEncryptionConfigured()) {
    return NextResponse.json({ error: 'Set ENCRYPTION_KEY before connecting a mailbox (OAuth tokens are stored encrypted). See .env.example.' }, { status: 503 });
  }
  const url = new URL(req.url);
  const name = url.searchParams.get('name') || 'Gmail';
  const accountId = url.searchParams.get('accountId'); // reconnect an existing account
  const kind = url.searchParams.get('kind') === 'gmail_oauth' ? 'gmail_oauth' : 'gmail_api';

  const state = crypto.randomUUID();
  await setSetting('email_oauth_pending', { state, name, accountId, kind, at: Date.now() });
  return NextResponse.redirect(authUrl(state));
}
