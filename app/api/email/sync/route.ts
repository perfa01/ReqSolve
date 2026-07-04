// On-demand mailbox sync trigger for the email settings screen.
import { isResponse, json, requireUser } from '@/lib/api';
import { syncAllAccounts } from '@/lib/email/sync';

// Manual "Sync now" (any signed-in agent) — polls every active mailbox for new mail.
export async function POST() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const result = await syncAllAccounts();
  return json({ ok: true, ...result });
}
