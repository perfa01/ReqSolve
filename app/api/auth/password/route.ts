/**
 * Auth: change your own password. Requires a valid session and the current password.
 */
import { error, isResponse, json, requireUser, validatePassword } from '@/lib/api';
import { changeOwnPassword } from '@/lib/auth';

// Change your own password (requires the current one).
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const current = typeof body.current === 'string' ? body.current : '';
  const next = validatePassword(body.next);
  if (!current) return error('Your current password is required.');
  if (!next) return error('New password must be at least 8 characters.');

  const ok = await changeOwnPassword(auth.id, current, next);
  if (!ok) return error('Your current password is incorrect.', 400);
  return json({ ok: true });
}
