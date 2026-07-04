/**
 * Auth: the current user — read their session profile, or update their own name.
 */
import { error, isResponse, json, requireUser, validateName } from '@/lib/api';
import { getSessionUser, updateUser } from '@/lib/auth';

// Returns the signed-in user (or null when there's no session); never throws on no auth.
export async function GET() {
  return json({ user: await getSessionUser() });
}

// Update your own profile (name only; role/active are admin-controlled).
export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const body = await req.json().catch(() => ({}));
  const name = validateName(body.name);
  if (!name) return error('A valid name is required.');
  const user = await updateUser(auth.id, { name });
  return json({ user });
}
