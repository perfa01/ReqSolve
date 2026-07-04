// List / create email mailboxes (IMAP/SMTP or Gmail OAuth); per-department config gating.
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig, departmentScope } from '@/lib/access';
import { writeAudit } from '@/lib/audit';
import { isEncryptionConfigured } from '@/lib/crypto';
import { createAccount, listAccounts } from '@/lib/email/accounts';
import type { EmailAccountKind } from '@/lib/email/types';

// Lists mailboxes visible to the caller (global + their departments').
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: a Department Admin sees only global + their departments' mailboxes.
  return json({ accounts: await listAccounts(departmentScope(auth)) });
}

// Creates a mailbox; requires config rights on the target department (global ⇒ System Admin).
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const b = await req.json().catch(() => ({}));
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const address = typeof b.address === 'string' ? b.address.trim() : '';
  const departmentId = typeof b.departmentId === 'string' && b.departmentId ? b.departmentId : null;
  const kind: EmailAccountKind = b.kind === 'gmail_oauth' ? 'gmail_oauth' : 'imap_smtp';
  if (!name) return error('A name is required.');
  if (!address) return error('A mailbox address is required.');
  // Global mailbox → System Admin; a department mailbox → that department's admin.
  if (!canManageConfig(auth, departmentId)) return error('You don’t have permission to manage this mailbox.', 403);
  // Mailbox credentials/tokens are encrypted at rest — refuse to set up a mailbox
  // without a key rather than store them in plaintext (M3).
  if (!isEncryptionConfigured()) return error('Set ENCRYPTION_KEY before adding a mailbox (its password/tokens are stored encrypted). See .env.example.', 503);

  if (kind === 'imap_smtp') {
    if (!b.imapHost || !b.smtpHost) return error('IMAP and SMTP host are required.');
    if (!b.authPass) return error('A password / app password is required.');
  }

  const account = await createAccount({
    name,
    address,
    kind,
    departmentId,
    defaultPriority: b.defaultPriority ?? 'normal',
    imapHost: b.imapHost ?? null,
    imapPort: b.imapPort ? Number(b.imapPort) : undefined,
    imapSecure: b.imapSecure ?? true,
    smtpHost: b.smtpHost ?? null,
    smtpPort: b.smtpPort ? Number(b.smtpPort) : undefined,
    smtpSecure: b.smtpSecure ?? true,
    authUser: b.authUser ?? address,
    authPass: b.authPass ?? null,
  });
  await writeAudit({ actorId: auth.id, action: 'mailbox.create', target: `${name} <${address}>`, after: { kind, departmentId } });
  return json({ account }, 201);
}
