/**
 * Auth: first-run bootstrap of the initial admin. Public, but self-closes once
 * any user exists (thereafter accounts are created by admins).
 */
import { error, json, validateEmail, validateName, validatePassword } from '@/lib/api';
import { countUsers, createSession, createUser } from '@/lib/auth';

// First-run only: creates the initial admin account. Closed once any user exists
// (further accounts are created by admins via /api/users).
export async function POST(req: Request) {
  if ((await countUsers()) > 0) return error('Registration is closed. Ask an admin to create your account.', 403);

  const body = await req.json().catch(() => ({}));
  const name = validateName(body.name);
  const email = validateEmail(body.email);
  const password = validatePassword(body.password);

  if (!name) return error('A name is required.');
  if (!email) return error('A valid email is required.');
  if (!password) return error('Password must be at least 8 characters.');

  const user = await createUser({ name, email, password, role: 'admin' });
  await createSession(user.id);
  return json({ user }, 201);
}
