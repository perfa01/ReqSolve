/** Google OAuth for Gmail mailbox access (IMAP/SMTP via XOAUTH2). Server-only. */

import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { emailAccounts } from '../db/schema';
import { encryptSecret } from '../crypto';
import type { EmailAccountRow } from './accounts';

// Full mailbox access (IMAP + SMTP) plus the address of the connected account.
const SCOPES = ['https://mail.google.com/', 'https://www.googleapis.com/auth/userinfo.email'];
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

export function googleConfigured(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** The redirect URI Google calls back. Must be registered in the Google Cloud client. */
export function redirectUri(): string {
  const base = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  return `${base}/api/email/oauth/callback`;
}

export function authUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent', // force a refresh token every time
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

/** Exchanges an auth code for tokens and resolves the mailbox address. */
export async function exchangeCode(code: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  email: string;
}> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status} ${await res.text()}`);
  const tok = (await res.json()) as TokenResponse;
  if (!tok.refresh_token) {
    throw new Error('Google did not return a refresh token. Remove ReqSolve from your Google account access and reconnect.');
  }
  const profile = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tok.access_token}` },
  });
  const email = profile.ok ? ((await profile.json()) as { email?: string }).email ?? '' : '';
  return {
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token,
    expiresAt: new Date(Date.now() + tok.expires_in * 1000),
    email,
  };
}

async function refresh(refreshToken: string): Promise<{ accessToken: string; expiresAt: Date }> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${res.status} ${await res.text()}`);
  const tok = (await res.json()) as TokenResponse;
  return { accessToken: tok.access_token, expiresAt: new Date(Date.now() + tok.expires_in * 1000) };
}

/**
 * Returns a currently-valid access token for a Gmail account, refreshing and
 * persisting a new one when the cached token is missing or near expiry.
 */
export async function validAccessToken(account: EmailAccountRow): Promise<string> {
  if (!account.oauthRefreshToken) throw new Error('Gmail account is not connected.');
  const stillValid = account.oauthAccessToken && account.oauthExpiresAt && account.oauthExpiresAt.getTime() - 60_000 > Date.now();
  if (stillValid) return account.oauthAccessToken!;
  const { accessToken, expiresAt } = await refresh(account.oauthRefreshToken);
  await db
    .update(emailAccounts)
    .set({ oauthAccessToken: encryptSecret(accessToken), oauthExpiresAt: expiresAt })
    .where(eq(emailAccounts.id, account.id));
  return accessToken;
}
