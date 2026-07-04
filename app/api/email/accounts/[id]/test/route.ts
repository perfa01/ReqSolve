// Connectivity test endpoint for a saved mailbox's IMAP/SMTP credentials.
import { error, isResponse, json, requireAdmin } from '@/lib/api';
import { getAccountRow } from '@/lib/email/accounts';
import { verifyAccount } from '@/lib/email/transport';

// Verifies IMAP + SMTP connectivity for a saved account (admin only).
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  const account = await getAccountRow(params.id);
  if (!account) return error('Account not found.', 404);
  const result = await verifyAccount(account);
  return json(result.ok ? { ok: true } : { ok: false, error: result.error });
}
