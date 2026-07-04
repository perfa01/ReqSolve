/**
 * Auth: email/password login. Public, rate-limited; on success creates a session
 * and restores the user's saved UI locale.
 */
import { cookies } from 'next/headers';
import { clientKey, error, json, rateLimit } from '@/lib/api';
import { authenticate, createSession } from '@/lib/auth';
import { getSystemSettings } from '@/lib/settings/system';

// Verifies credentials, opens a session cookie, and returns the user.
export async function POST(req: Request) {
  // Throttle credential stuffing (configurable: attempts per window).
  const { auth } = await getSystemSettings();
  if (!rateLimit(clientKey(req, 'login'), auth.loginAttempts, auth.loginWindowMinutes * 60 * 1000)) {
    return error('Too many attempts. Please wait a few minutes and try again.', 429);
  }

  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) return error('Email and password are required.');

  const user = await authenticate(email, password);
  if (!user) return error('Invalid email or password.', 401);

  await createSession(user.id);
  // Apply the user's saved UI language so it follows them across devices/sessions.
  if (user.locale === 'de' || user.locale === 'en') {
    cookies().set('NEXT_LOCALE', user.locale, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
  }
  return json({ user });
}
