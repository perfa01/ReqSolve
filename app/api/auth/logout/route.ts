/**
 * Auth: log out by destroying the current session.
 */
import { json } from '@/lib/api';
import { destroySession } from '@/lib/auth';

// Clears the session cookie/record for the caller.
export async function POST() {
  await destroySession();
  return json({ ok: true });
}
