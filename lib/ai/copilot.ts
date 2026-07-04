/**
 * Microsoft 365 Copilot provider — Entra ID (Azure AD) delegated OAuth + the
 * Microsoft 365 Copilot Chat API (Microsoft Graph, /copilot/ namespace). Server-only.
 *
 * Auth is delegated (NOT an API key): a customer admin registers ReqSolve as an Entra
 * app and grants consent; each agent connects their Microsoft account once, and
 * ReqSolve calls Copilot on their behalf with their delegated token (so it respects
 * their Microsoft 365 Copilot license and M365 permissions).
 *
 * Endpoints (per the Microsoft 365 Copilot APIs docs — Graph beta /copilot):
 *   POST {base}/copilot/conversations                  → create a conversation
 *   POST {base}/copilot/conversations/{id}/chat        → synchronous grounded chat
 * The exact request/response body and the precise delegated scope name are subject
 * to the live docs (which couldn't be fetched here — 403); the scope and API base
 * are therefore configurable, defaulting to the Graph `.default` (so whatever
 * delegated Copilot permission the admin adds to the app registration is requested)
 * and the beta `/copilot` base. Response parsing is defensive.
 */

import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { copilotConnections } from '../db/schema';
import { decryptSecret, encryptSecret } from '../crypto';
import { copilotConfigured, getAISettings, type CopilotConfig } from '../settings';

const DEFAULT_SCOPE = 'https://graph.microsoft.com/.default offline_access';
const DEFAULT_API_BASE = 'https://graph.microsoft.com/beta';

// Bound every Graph/Entra call so a stalled Microsoft endpoint can't hang a
// suggestion (Copilot provider), a connect/test, or token refresh. Generous
// because a Copilot chat completion is a real model round-trip.
const GRAPH_TIMEOUT_MS = 30_000;

function authorityBase(tenantId: string): string {
  return `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0`;
}
function scopeFor(c: CopilotConfig): string {
  return (c.scope && c.scope.trim()) || DEFAULT_SCOPE;
}
function apiBaseFor(c: CopilotConfig): string {
  return ((c.apiBase && c.apiBase.trim()) || DEFAULT_API_BASE).replace(/\/$/, '');
}

/** Redirect URI Entra calls back — must be registered on the app registration. */
export function copilotRedirectUri(): string {
  const base = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  return `${base}/api/ai/copilot/callback`;
}

/** The Entra authorize URL to start the delegated consent/connect flow. */
export function copilotAuthUrl(c: CopilotConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: c.clientId!,
    response_type: 'code',
    redirect_uri: copilotRedirectUri(),
    response_mode: 'query',
    scope: scopeFor(c),
    state,
  });
  return `${authorityBase(c.tenantId!)}/authorize?${params.toString()}`;
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

async function tokenRequest(c: CopilotConfig, form: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${authorityBase(c.tenantId!)}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: c.clientId!, client_secret: c.clientSecret!, ...form }),
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Entra token request failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as TokenResponse;
}

/** Look up the connected Microsoft account (UPN/email) for display. Best-effort. */
async function resolveAccount(accessToken: string): Promise<string> {
  try {
    const res = await fetch('https://graph.microsoft.com/v1.0/me?$select=userPrincipalName,mail', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
    });
    if (!res.ok) return '';
    const me = (await res.json()) as { mail?: string; userPrincipalName?: string };
    return me.mail || me.userPrincipalName || '';
  } catch {
    return '';
  }
}

/** Exchange an authorization code for tokens (delegated). */
export async function copilotExchangeCode(c: CopilotConfig, code: string): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date; account: string }> {
  const tok = await tokenRequest(c, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: copilotRedirectUri(),
    scope: scopeFor(c),
  });
  if (!tok.refresh_token) {
    throw new Error('Entra did not return a refresh token. Ensure "offline_access" is in the scope and consent was granted.');
  }
  return {
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token,
    expiresAt: new Date(Date.now() + tok.expires_in * 1000),
    account: await resolveAccount(tok.access_token),
  };
}

async function refresh(c: CopilotConfig, refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
  const tok = await tokenRequest(c, { grant_type: 'refresh_token', refresh_token: refreshToken, scope: scopeFor(c) });
  return {
    accessToken: tok.access_token,
    refreshToken: tok.refresh_token || refreshToken, // Entra may rotate the refresh token
    expiresAt: new Date(Date.now() + tok.expires_in * 1000),
  };
}

/* ── per-user connection storage (tokens encrypted at rest) ── */

/** A user's stored Copilot connection with secrets decrypted for use. */
export interface CopilotConnection {
  account: string | null;
  refreshToken: string | null;
  accessToken: string | null;
  expiresAt: Date | null;
}

/** Loads a user's connection, decrypting the stored tokens; null if none. */
export async function getConnection(userId: string): Promise<CopilotConnection | null> {
  const [row] = await db.select().from(copilotConnections).where(eq(copilotConnections.userId, userId));
  if (!row) return null;
  return {
    account: row.account,
    refreshToken: decryptSecret(row.refreshToken),
    accessToken: decryptSecret(row.accessToken),
    expiresAt: row.expiresAt,
  };
}

/** Whether the user has connected a Microsoft account (has a refresh token). */
export async function isUserConnected(userId: string): Promise<boolean> {
  const conn = await getConnection(userId);
  return !!conn?.refreshToken;
}

/** Upserts a user's connection, encrypting tokens at rest. */
export async function saveConnection(userId: string, c: { account: string; refreshToken: string; accessToken: string; expiresAt: Date }): Promise<void> {
  const values = {
    userId,
    account: c.account,
    refreshToken: encryptSecret(c.refreshToken),
    accessToken: encryptSecret(c.accessToken),
    expiresAt: c.expiresAt,
    updatedAt: new Date(),
  };
  await db.insert(copilotConnections).values(values).onConflictDoUpdate({ target: copilotConnections.userId, set: values });
}

/** Removes a user's stored connection (disconnect Microsoft account). */
export async function disconnect(userId: string): Promise<void> {
  await db.delete(copilotConnections).where(eq(copilotConnections.userId, userId));
}

/** A currently-valid delegated access token for the user, refreshing as needed. */
async function validAccessToken(userId: string, c: CopilotConfig): Promise<string> {
  const conn = await getConnection(userId);
  if (!conn?.refreshToken) throw new Error('Your Microsoft account is not connected. Connect it in AI settings to use Copilot.');
  const stillValid = conn.accessToken && conn.expiresAt && conn.expiresAt.getTime() - 60_000 > Date.now();
  if (stillValid) return conn.accessToken!;
  const next = await refresh(c, conn.refreshToken);
  await saveConnection(userId, { account: conn.account ?? '', refreshToken: next.refreshToken, accessToken: next.accessToken, expiresAt: next.expiresAt });
  return next.accessToken;
}

/* ── Copilot Chat API ── */

async function graphPost(base: string, path: string, token: string, body: unknown): Promise<unknown> {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!res.ok) {
    if (res.status === 402 || res.status === 403) {
      throw new Error(`Copilot API denied (${res.status}). The signed-in user likely lacks a Microsoft 365 Copilot license or the required delegated permission.`);
    }
    throw new Error(`Copilot API error ${res.status}: ${text.slice(0, 300)}`);
  }
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

/** Pull the assistant's answer text out of a Copilot chat response, defensively. */
function extractAnswer(resp: unknown): string {
  const r = resp as Record<string, unknown>;
  // Try the documented-ish shapes first, then fall back to any text-bearing field.
  const candidates: unknown[] = [
    (r?.messages as { text?: string }[] | undefined)?.map((m) => m?.text).filter(Boolean).join('\n'),
    (r?.responseMessages as { text?: string }[] | undefined)?.map((m) => m?.text).filter(Boolean).join('\n'),
    (r?.message as { text?: string } | undefined)?.text,
    r?.text,
    r?.contentText,
    (r?.body as { content?: string } | undefined)?.content,
  ];
  for (const c of candidates) if (typeof c === 'string' && c.trim()) return c.trim();
  return '';
}

/**
 * Runs one grounded chat turn against Microsoft 365 Copilot as `userId`, returning
 * the answer text. `message` already contains ONLY ReqSolve's department-scoped context
 * (assembled by the caller) plus the instruction to answer solely from it.
 */
export async function copilotChat(userId: string, message: string): Promise<string> {
  const { copilot } = await getAISettings();
  if (!copilotConfigured(copilot)) throw new Error('Microsoft 365 Copilot is not configured.');
  const base = apiBaseFor(copilot);
  const token = await validAccessToken(userId, copilot);

  const conv = (await graphPost(base, '/copilot/conversations', token, {})) as { id?: string };
  const conversationId = conv?.id;
  if (!conversationId) throw new Error('Copilot did not return a conversation id.');

  const resp = await graphPost(base, `/copilot/conversations/${encodeURIComponent(conversationId)}/chat`, token, {
    message: { text: message },
  });
  const answer = extractAnswer(resp);
  if (!answer) throw new Error('Copilot returned an empty answer.');
  return answer;
}

/** Test the Entra app + the user's connection by creating a Copilot conversation. */
export async function copilotTest(userId: string): Promise<void> {
  const { copilot } = await getAISettings();
  if (!copilotConfigured(copilot)) throw new Error('Configure the tenant id, client id and client secret first.');
  const base = apiBaseFor(copilot);
  const token = await validAccessToken(userId, copilot);
  await graphPost(base, '/copilot/conversations', token, {});
}
