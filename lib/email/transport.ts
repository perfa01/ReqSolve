/** Builds IMAP (read) and SMTP (send) clients for an account. Server-only. */

import 'server-only';
import { ImapFlow } from 'imapflow';
import nodemailer, { type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import type { EmailAccountRow } from './accounts';
import { validAccessToken } from './oauth';

function requireImapHost(a: EmailAccountRow): string {
  if (!a.imapHost) throw new Error('IMAP host is not set.');
  return a.imapHost;
}
function requireSmtpHost(a: EmailAccountRow): string {
  if (!a.smtpHost) throw new Error('SMTP host is not set.');
  return a.smtpHost;
}

/**
 * Builds a useful message from an IMAP/SMTP error. imapflow and nodemailer often
 * throw errors whose `.message` is empty but carry detail on other fields
 * (auth response, server reply, errno), so fall back through those.
 */
export function describeMailError(e: unknown): string {
  const err = e as Record<string, unknown> & { message?: string };
  const parts: string[] = [];
  if (err?.message) parts.push(String(err.message));
  if (err?.authenticationFailed) parts.push('authentication failed — check the username and password / app password');
  if (err?.responseText) parts.push(String(err.responseText));
  else if (err?.response) parts.push(String(err.response));
  if (err?.code) parts.push(`(${err.code})`);
  const msg = parts.join(' ').trim();
  if (msg) return msg;
  // Connection-level failures (DNS/TLS/refused) sometimes surface only as a code.
  if (err?.code) return `connection error ${err.code}`;
  return 'connection failed (no response from server — check host, port and TLS)';
}

/** An IMAP client authenticated by password (imap_smtp) or XOAUTH2 (gmail_oauth). */
export async function imapClient(a: EmailAccountRow): Promise<ImapFlow> {
  const user = a.authUser || a.address;
  const auth =
    a.kind === 'gmail_oauth'
      ? { user, accessToken: await validAccessToken(a) }
      : { user, pass: a.authPass ?? '' };
  return new ImapFlow({
    host: requireImapHost(a),
    port: a.imapPort,
    secure: a.imapSecure,
    auth,
    logger: false,
    // Fail fast instead of hanging the "Test connection" / poll on a dead host.
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
}

/** An SMTP transport authenticated by password or OAuth2. */
export async function smtpTransport(a: EmailAccountRow): Promise<Transporter> {
  const user = a.authUser || a.address;
  const auth: SMTPTransport.Options['auth'] =
    a.kind === 'gmail_oauth'
      ? { type: 'OAuth2', user, accessToken: await validAccessToken(a) }
      : { user, pass: a.authPass ?? '' };
  return nodemailer.createTransport({
    host: requireSmtpHost(a),
    port: a.smtpPort,
    secure: a.smtpSecure,
    auth,
    // Bound the connect/greeting/socket phases so a stalled SMTP server surfaces
    // an error instead of blocking the send (mirrors the IMAP client above).
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
}

/** Verifies connectivity (Gmail API over HTTPS, or IMAP + SMTP). */
export async function verifyAccount(a: EmailAccountRow): Promise<{ ok: true } | { ok: false; error: string }> {
  if (a.kind === 'gmail_api') {
    const { verifyGmailApi } = await import('./gmail-api');
    return verifyGmailApi(a);
  }
  let imap: ImapFlow | null = null;
  try {
    imap = await imapClient(a);
    await imap.connect();
    await imap.logout();
  } catch (e) {
    console.error('[reqsolve] IMAP verify failed for', a.address, e);
    return { ok: false, error: `IMAP: ${describeMailError(e)}` };
  } finally {
    try { imap?.close(); } catch { /* already closed */ }
  }
  try {
    const smtp = await smtpTransport(a);
    await smtp.verify();
  } catch (e) {
    console.error('[reqsolve] SMTP verify failed for', a.address, e);
    return { ok: false, error: `SMTP: ${describeMailError(e)}` };
  }
  return { ok: true };
}
