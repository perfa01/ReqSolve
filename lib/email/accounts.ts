/** Email-account storage and resolution. Server-only. */

import 'server-only';
import { asc, eq } from 'drizzle-orm';
import { db } from '../db';
import { emailAccounts } from '../db/schema';
import { decryptSecret, encryptSecret } from '../crypto';
import { configScopeFilter, type DeptScope } from '../access';
import { pickDeptSendingAccount } from '../dept-isolation';
import type { EmailAccountClient, EmailAccountKind } from './types';

/** A full email-account row (secrets may be encrypted or decrypted in-place). */
export type EmailAccountRow = typeof emailAccounts.$inferSelect;

/** Returns a row with its secrets decrypted for use by the transports. */
function decryptRow(r: EmailAccountRow): EmailAccountRow {
  return {
    ...r,
    authPass: decryptSecret(r.authPass),
    oauthRefreshToken: decryptSecret(r.oauthRefreshToken),
    oauthAccessToken: decryptSecret(r.oauthAccessToken),
  };
}

/** True for the OAuth-based Gmail kinds (share the same token flow). */
export function isOAuthKind(kind: string): boolean {
  return kind === 'gmail_oauth' || kind === 'gmail_api';
}

const GMAIL_DEFAULTS = {
  imapHost: 'imap.gmail.com',
  imapPort: 993,
  imapSecure: true,
  smtpHost: 'smtp.gmail.com',
  smtpPort: 465,
  smtpSecure: true,
};

/** Strips secrets for the client. */
export function toClient(r: EmailAccountRow): EmailAccountClient {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    kind: r.kind as EmailAccountKind,
    enabled: r.enabled,
    departmentId: r.departmentId,
    defaultPriority: r.defaultPriority,
    imapHost: r.imapHost,
    imapPort: r.imapPort,
    imapSecure: r.imapSecure,
    smtpHost: r.smtpHost,
    smtpPort: r.smtpPort,
    smtpSecure: r.smtpSecure,
    authUser: r.authUser,
    hasPassword: !!r.authPass,
    connected: isOAuthKind(r.kind) ? !!r.oauthRefreshToken : !!r.authPass,
    syncEnabled: r.syncEnabled,
    lastSyncAt: r.lastSyncAt ? r.lastSyncAt.toISOString() : null,
    lastError: r.lastError,
  };
}

/** Admin listing of email accounts, department-scoped: global (shared) mailboxes
 *  plus the viewer's departments' (System Admin sees all). Internal polling/sending
 *  uses getActiveAccounts and is intentionally not scoped. */
export async function listAccounts(scope: DeptScope): Promise<EmailAccountClient[]> {
  const where = configScopeFilter(scope, emailAccounts.departmentId);
  const rows = await db.select().from(emailAccounts).where(where).orderBy(asc(emailAccounts.createdAt));
  return rows.map(toClient);
}

/** Loads one account by id with its secrets decrypted, or null. */
export async function getAccountRow(id: string): Promise<EmailAccountRow | null> {
  const [row] = await db.select().from(emailAccounts).where(eq(emailAccounts.id, id));
  return row ? decryptRow(row) : null;
}

/** Accounts that should be polled / can send. */
export async function getActiveAccounts(): Promise<EmailAccountRow[]> {
  const rows = await db.select().from(emailAccounts).where(eq(emailAccounts.enabled, true));
  return rows.filter((r) => (isOAuthKind(r.kind) ? !!r.oauthRefreshToken : !!r.authPass)).map(decryptRow);
}

/** Whether at least one account is enabled and connected (poll/send ready). */
export async function hasActiveAccounts(): Promise<boolean> {
  return (await getActiveAccounts()).length > 0;
}

/** The account a reply should be sent through (the ticket's source mailbox, else first enabled). */
export async function getSendingAccount(): Promise<EmailAccountRow | null> {
  const active = await getActiveAccounts();
  return active[0] ?? null;
}

/**
 * A sending account confined to a ticket's own department: prefer a mailbox
 * belonging to that department, then a global (shared, department-less) mailbox.
 * Never returns another department's dedicated mailbox, so a reply can't go out
 * through a mailbox the ticket's department doesn't own. Returns null if no
 * eligible mailbox is active. (M10)
 */
export async function getSendingAccountForDept(departmentId: string | null): Promise<EmailAccountRow | null> {
  const active = await getActiveAccounts();
  return pickDeptSendingAccount(active, departmentId);
}

/** Fields accepted when creating an email account. */
export interface CreateAccountInput {
  name: string;
  address: string;
  kind: EmailAccountKind;
  departmentId?: string | null;
  defaultPriority?: string;
  imapHost?: string | null;
  imapPort?: number;
  imapSecure?: boolean;
  smtpHost?: string | null;
  smtpPort?: number;
  smtpSecure?: boolean;
  authUser?: string | null;
  authPass?: string | null;
}

/** Creates an account, applying Gmail host defaults and encrypting any password. */
export async function createAccount(input: CreateAccountInput): Promise<EmailAccountClient> {
  // Both Gmail kinds use OAuth (no IMAP/SMTP password); gmail_oauth still fills in
  // Gmail's IMAP/SMTP hosts for its transport.
  const isOAuth = isOAuthKind(input.kind);
  const useGmailHosts = input.kind === 'gmail_oauth';
  const [row] = await db
    .insert(emailAccounts)
    .values({
      name: input.name,
      address: input.address,
      kind: input.kind,
      departmentId: input.departmentId ?? null,
      defaultPriority: input.defaultPriority ?? 'normal',
      imapHost: input.imapHost ?? (useGmailHosts ? GMAIL_DEFAULTS.imapHost : null),
      imapPort: input.imapPort ?? (useGmailHosts ? GMAIL_DEFAULTS.imapPort : 993),
      imapSecure: input.imapSecure ?? true,
      smtpHost: input.smtpHost ?? (useGmailHosts ? GMAIL_DEFAULTS.smtpHost : null),
      smtpPort: input.smtpPort ?? (useGmailHosts ? GMAIL_DEFAULTS.smtpPort : 465),
      smtpSecure: input.smtpSecure ?? true,
      authUser: input.authUser ?? input.address,
      authPass: isOAuth ? null : encryptSecret(input.authPass ?? null),
    })
    .returning();
  return toClient(row);
}

/** Patch shape for updating an account; all fields optional. */
export type UpdateAccountInput = Partial<CreateAccountInput> & {
  enabled?: boolean;
  syncEnabled?: boolean;
};

/** Applies a partial update; only overwrites the password when one is supplied. */
export async function updateAccount(id: string, patch: UpdateAccountInput): Promise<EmailAccountClient | null> {
  const set: Partial<EmailAccountRow> = { updatedAt: new Date() };
  for (const k of [
    'name', 'address', 'departmentId', 'defaultPriority', 'imapHost', 'imapPort',
    'imapSecure', 'smtpHost', 'smtpPort', 'smtpSecure', 'authUser', 'enabled', 'syncEnabled',
  ] as const) {
    if (patch[k] !== undefined) (set as Record<string, unknown>)[k] = patch[k];
  }
  // Only overwrite the password when a non-empty value is supplied (the UI sends
  // blank to mean "unchanged").
  if (patch.authPass) set.authPass = encryptSecret(patch.authPass);
  const [row] = await db.update(emailAccounts).set(set).where(eq(emailAccounts.id, id)).returning();
  return row ? toClient(row) : null;
}

/** Deletes an account; returns whether a row was removed. */
export async function deleteAccount(id: string): Promise<boolean> {
  const rows = await db.delete(emailAccounts).where(eq(emailAccounts.id, id)).returning({ id: emailAccounts.id });
  return rows.length > 0;
}

/** Stores freshly obtained OAuth tokens (encrypted) and clears any last error. */
export async function setOAuthTokens(
  id: string,
  tokens: { refreshToken: string; accessToken: string; expiresAt: Date },
): Promise<void> {
  await db
    .update(emailAccounts)
    .set({
      oauthRefreshToken: encryptSecret(tokens.refreshToken),
      oauthAccessToken: encryptSecret(tokens.accessToken),
      oauthExpiresAt: tokens.expiresAt,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(eq(emailAccounts.id, id));
}

/** Records the outcome of a sync run (cursor + last error) on the account. */
export async function recordSync(
  id: string,
  patch: { lastUid?: number; gmailHistoryId?: string; error?: string | null },
): Promise<void> {
  const set: Partial<EmailAccountRow> = { lastSyncAt: new Date(), lastError: patch.error ?? null };
  if (patch.lastUid !== undefined) set.lastUid = patch.lastUid;
  if (patch.gmailHistoryId !== undefined) set.gmailHistoryId = patch.gmailHistoryId;
  await db.update(emailAccounts).set(set).where(eq(emailAccounts.id, id));
}
