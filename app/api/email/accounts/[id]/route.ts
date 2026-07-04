// Update / delete a single email mailbox; gated per-department by canManageConfig.
import { error, isResponse, json, requireUser } from '@/lib/api';
import { canManageConfig } from '@/lib/access';
import { writeAudit } from '@/lib/audit';
import { isEncryptionConfigured } from '@/lib/crypto';
import { deleteAccount, getAccountRow, updateAccount } from '@/lib/email/accounts';

// Patches mailbox fields; requires config rights on the mailbox's department.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getAccountRow(params.id);
  if (!existing) return error('Account not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this mailbox.', 403);

  const b = await req.json().catch(() => ({}));
  const patch: Record<string, unknown> = {};
  for (const k of [
    'name', 'address', 'departmentId', 'defaultPriority', 'imapHost', 'imapPort',
    'imapSecure', 'smtpHost', 'smtpPort', 'smtpSecure', 'authUser', 'authPass', 'enabled', 'syncEnabled',
  ]) {
    if (b[k] !== undefined) patch[k] = b[k];
  }
  if (patch.imapPort !== undefined) patch.imapPort = Number(patch.imapPort);
  if (patch.smtpPort !== undefined) patch.smtpPort = Number(patch.smtpPort);
  // Storing a new password requires the at-rest key (M3).
  if (patch.authPass && !isEncryptionConfigured()) {
    return error('Set ENCRYPTION_KEY before changing the mailbox password (it’s stored encrypted). See .env.example.', 503);
  }
  // Reassigning a mailbox to another department requires admin rights there too.
  if (patch.departmentId !== undefined && !canManageConfig(auth, (patch.departmentId as string | null) || null)) {
    return error('You don’t have permission to move this mailbox to that department.', 403);
  }

  const account = await updateAccount(params.id, patch);
  if (!account) return error('Account not found.', 404);
  return json({ account });
}

// Deletes the mailbox; requires config rights on its department.
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const existing = await getAccountRow(params.id);
  if (!existing) return error('Account not found.', 404);
  if (!canManageConfig(auth, existing.departmentId)) return error('You don’t have permission to manage this mailbox.', 403);
  const ok = await deleteAccount(params.id);
  if (!ok) return error('Account not found.', 404);
  await writeAudit({ actorId: auth.id, action: 'mailbox.delete', target: `${existing.name} <${existing.address}>` });
  return json({ ok: true });
}
