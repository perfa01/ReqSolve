/**
 * Distinct ticket tags for autocomplete — department-scoped to the caller's
 * accessible tickets, so agents reuse existing tags rather than coining
 * near-duplicates. Read-only.
 */
import { isResponse, json, requireUser } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { distinctTags } from '@/lib/tickets';

export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ tags: await distinctTags(departmentScope(auth)) });
}
