// Users (agents/admins) collection API: list (any user) and create (Admin).
// Granular roleId is preferred; the legacy admin/agent enum is derived from it.
import {
  error,
  isResponse,
  json,
  requireAdmin,
  requireUser,
  validateEmail,
  validateName,
  validatePassword,
} from '@/lib/api';
import { createUser, emailTaken, listUsers, type Role } from '@/lib/auth';
import { getRole, legacyRoleFor, actorCanGrantRole } from '@/lib/roles';
import { writeAudit } from '@/lib/audit';

/** GET /api/users — list users. Any authenticated user (needed for assignment / watchers). */
// Any authenticated user can read the user list (needed for assignment / watchers).
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ users: await listUsers() });
}

/** POST /api/users — create a user. Admin only; rejects duplicate emails. */
// Admins create new users.
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const name = validateName(body.name);
  const email = validateEmail(body.email);
  const password = validatePassword(body.password);

  if (!name) return error('A name is required.');
  if (!email) return error('A valid email is required.');
  if (!password) return error('Password must be at least 8 characters.');
  if (await emailTaken(email)) return error('A user with that email already exists.', 409);

  // A granular role (roleId) is preferred; the legacy admin/agent enum is
  // derived from it so existing guards keep working.
  let roleId: string | null = null;
  let role: Role = body.role === 'admin' ? 'admin' : 'agent';
  if (typeof body.roleId === 'string' && body.roleId) {
    const target = await getRole(body.roleId);
    if (!target) return error('Unknown role.');
    // Can't grant a role broader than your own (privilege-escalation guard).
    if (!actorCanGrantRole(auth.permissions ?? [], target)) return error('You can’t assign a role with more permissions than your own.', 403);
    roleId = body.roleId;
    role = await legacyRoleFor(roleId);
  }

  const user = await createUser({ name, email, password, role, roleId });
  await writeAudit({ actorId: auth.id, action: 'agent.create', target: `${name} <${email}>`, after: { role, roleId } });
  return json({ user }, 201);
}
