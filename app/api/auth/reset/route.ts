/**
 * Auth: complete a password reset by redeeming the emailed token. Public; the
 * token is single-use and time-limited.
 */
import { error, json, validatePassword } from '@/lib/api';
import { consumePasswordReset } from '@/lib/auth';

// Sets the new password if the reset token is valid and unexpired.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body.token === 'string' ? body.token : '';
  const password = validatePassword(body.password);
  if (!token) return error('Invalid reset link.');
  if (!password) return error('Password must be at least 8 characters.');

  const ok = await consumePasswordReset(token, password);
  if (!ok) return error('This reset link is invalid or has expired.', 400);
  return json({ ok: true });
}
