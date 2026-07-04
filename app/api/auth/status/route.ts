/**
 * Auth: unauthenticated bootstrap probe for the welcome screen (first-run setup
 * vs. login) plus the current session user if any.
 */
import { json } from '@/lib/api';
import { countUsers, getSessionUser } from '@/lib/auth';

// Tells the welcome screen whether to show first-run setup or login.
export async function GET() {
  const [needsSetup, user] = await Promise.all([countUsers().then((n) => n === 0), getSessionUser()]);
  return json({ needsSetup, user });
}
