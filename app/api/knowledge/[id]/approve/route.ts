/**
 * Approve a pending KB entry so it goes live. Gated by kb.approve; scoped.
 */
import { error, isResponse, json, requirePermission } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { approveKnowledge } from '@/lib/knowledge';

// Approving a pending KB entry is gated by the kb.approve permission.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requirePermission('kb.approve');
  if (isResponse(auth)) return auth;
  // Scoped: approving an entry outside the caller's departments returns 404.
  const ok = await approveKnowledge(params.id, departmentScope(auth));
  if (!ok) return error('Entry not found.', 404);
  return json({ ok: true });
}
