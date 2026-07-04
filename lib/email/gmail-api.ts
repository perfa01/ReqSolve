/**
 * Gmail transport over the REST API (HTTPS / 443) — for networks that block
 * IMAP/SMTP ports. Reads with users.history/messages, sends with messages.send.
 * OAuth-only; reuses the same token flow as the IMAP-based gmail_oauth kind.
 * Server-only.
 */

import 'server-only';
import { simpleParser } from 'mailparser';
import { validAccessToken } from './oauth';
import { mapInboundAttachments, isAutomatedMessage } from './sync';
import type { EmailAccountRow } from './accounts';
import type { InboundMessage, OutboundMessage } from './types';

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

// Bound every Gmail REST call so a stalled connection can't hang a sync poll or
// an outbound send indefinitely; on timeout the fetch aborts and the caller
// surfaces the error. Generous because a send/read can carry attachments.
const GMAIL_TIMEOUT_MS = 20_000;

async function call(account: EmailAccountRow, path: string, init?: RequestInit): Promise<Response> {
  const token = await validAccessToken(account);
  return fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
    signal: init?.signal ?? AbortSignal.timeout(GMAIL_TIMEOUT_MS),
  });
}

async function callJson<T>(account: EmailAccountRow, path: string, init?: RequestInit): Promise<T> {
  const res = await call(account, path, init);
  if (!res.ok) throw new Error(`Gmail API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

/** base64url <-> Buffer (Gmail uses URL-safe base64 without padding). */
const fromB64Url = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const toB64Url = (b: Buffer) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Verifies API access by reading the mailbox profile. */
export async function verifyGmailApi(account: EmailAccountRow): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await callJson(account, '/profile');
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

async function profileHistoryId(account: EmailAccountRow): Promise<string> {
  const p = await callJson<{ historyId: string }>(account, '/profile');
  return p.historyId;
}

async function parseRawMessage(account: EmailAccountRow, id: string): Promise<InboundMessage | null> {
  const msg = await callJson<{ raw?: string; internalDate?: string }>(account, `/messages/${id}?format=raw`);
  if (!msg.raw) return null;
  const parsed = await simpleParser(fromB64Url(msg.raw));
  return {
    uid: 0,
    messageId: parsed.messageId ?? null,
    inReplyTo: parsed.inReplyTo ?? null,
    references: parsed.references ? (Array.isArray(parsed.references) ? parsed.references : [parsed.references]) : [],
    fromName: parsed.from?.value?.[0]?.name ?? '',
    fromEmail: parsed.from?.value?.[0]?.address ?? '',
    subject: parsed.subject ?? '(no subject)',
    text: (parsed.text ?? parsed.html ?? '').toString().trim() || '(empty message)',
    html: typeof parsed.html === 'string' ? parsed.html : '',
    date: parsed.date ?? new Date(),
    attachments: mapInboundAttachments(parsed.attachments),
    auto: isAutomatedMessage(parsed),
  };
}

/**
 * Lists messages added since the account's stored historyId. Returns the parsed
 * messages plus the new cursor. On first run (no cursor) or an expired cursor,
 * it baselines to the current historyId and returns nothing (skips the backlog).
 */
export async function fetchNewViaApi(
  account: EmailAccountRow,
): Promise<{ messages: InboundMessage[]; historyId: string; baseline: boolean }> {
  if (!account.gmailHistoryId) {
    return { messages: [], historyId: await profileHistoryId(account), baseline: true };
  }

  const ids: string[] = [];
  let pageToken: string | undefined;
  let newHistoryId = account.gmailHistoryId;
  try {
    do {
      const qs = new URLSearchParams({ startHistoryId: account.gmailHistoryId, historyTypes: 'messageAdded' });
      if (pageToken) qs.set('pageToken', pageToken);
      const page = await callJson<{
        history?: { messagesAdded?: { message: { id: string; labelIds?: string[] } }[] }[];
        historyId?: string;
        nextPageToken?: string;
      }>(account, `/history?${qs.toString()}`);
      for (const h of page.history ?? []) {
        for (const m of h.messagesAdded ?? []) {
          // Skip drafts and messages we ourselves sent.
          const labels = m.message.labelIds ?? [];
          if (labels.includes('DRAFT') || labels.includes('SENT')) continue;
          ids.push(m.message.id);
        }
      }
      if (page.historyId) newHistoryId = page.historyId;
      pageToken = page.nextPageToken;
    } while (pageToken);
  } catch (e) {
    // History older than ~1 week expires (404) — re-baseline to current.
    if ((e as Error).message.includes('404')) {
      return { messages: [], historyId: await profileHistoryId(account), baseline: true };
    }
    throw e;
  }

  const messages: InboundMessage[] = [];
  for (const id of Array.from(new Set(ids))) {
    const m = await parseRawMessage(account, id);
    if (m && m.fromEmail) messages.push(m);
  }
  return { messages, historyId: newHistoryId, baseline: false };
}

interface OutAttachment {
  filename: string;
  mime: string;
  content: Buffer;
}

/** Sends a message via the Gmail API. Returns the RFC822 Message-ID we set (for threading). */
export async function sendViaApi(
  account: EmailAccountRow,
  msg: OutboundMessage & { threadId?: string | null; attachments?: OutAttachment[] },
): Promise<{ messageId: string }> {
  const domain = account.address.split('@')[1] || 'mail.gmail.com';
  const messageId = `<${crypto.randomUUID()}@${domain}>`;
  const baseHeaders = [
    `From: ${account.name} <${account.address}>`,
    `To: ${msg.to}`,
    `Subject: ${msg.subject}`,
    `Message-ID: ${messageId}`,
    msg.inReplyTo ? `In-Reply-To: ${msg.inReplyTo}` : '',
    msg.references?.length ? `References: ${msg.references.join(' ')}` : '',
    'MIME-Version: 1.0',
  ].filter(Boolean);

  let mime: string;
  const atts = msg.attachments ?? [];
  if (atts.length === 0) {
    mime = [...baseHeaders, 'Content-Type: text/plain; charset=utf-8', '', msg.text].join('\r\n');
  } else {
    // multipart/mixed: a text part followed by each attachment (base64).
    const boundary = `reqsolve_${crypto.randomUUID()}`;
    const parts: string[] = [
      `--${boundary}`,
      'Content-Type: text/plain; charset=utf-8',
      '',
      msg.text,
    ];
    for (const a of atts) {
      const b64 = a.content.toString('base64').replace(/(.{76})/g, '$1\r\n');
      parts.push(
        `--${boundary}`,
        `Content-Type: ${a.mime || 'application/octet-stream'}; name="${a.filename.replace(/"/g, '')}"`,
        'Content-Transfer-Encoding: base64',
        `Content-Disposition: attachment; filename="${a.filename.replace(/"/g, '')}"`,
        '',
        b64,
      );
    }
    parts.push(`--${boundary}--`, '');
    mime = [...baseHeaders, `Content-Type: multipart/mixed; boundary="${boundary}"`, '', ...parts].join('\r\n');
  }

  const raw = toB64Url(Buffer.from(mime, 'utf8'));
  await callJson(account, '/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(msg.threadId ? { raw, threadId: msg.threadId } : { raw }),
  });
  return { messageId };
}
