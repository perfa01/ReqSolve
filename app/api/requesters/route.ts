// Requesters collection API: list/search and manual create. Reads are
// department-scoped for isolation (System Admin sees all).
import { error, isResponse, json, requireUser, validateEmail } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { createRequester, listRequesters } from '@/lib/requesters';

/** GET /api/requesters — list/search requesters, department-scoped to the caller. */
// Lists requesters (the people who submit tickets). Supports ?q= for search and
// the new-ticket autocomplete. Department-scoped: a viewer only sees requesters who
// have a ticket in their departments (System Admin sees all).
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const q = new URL(req.url).searchParams.get('q') ?? undefined;
  return json({ requesters: await listRequesters(q, departmentScope(auth)) });
}

/** POST /api/requesters — manually add a requester. Any authenticated user; rejects duplicate emails. */
// Manually add a user/requester.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  const b = await req.json().catch(() => ({}));
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const email = validateEmail(b.email);
  if (!name) return error('A name is required.');
  if (!email) return error('A valid email is required.');
  const created = await createRequester({ name, email, org: b.org, notes: b.notes });
  if (!created) return error('A user with that email already exists.', 409);
  return json({ id: created.id }, 201);
}
