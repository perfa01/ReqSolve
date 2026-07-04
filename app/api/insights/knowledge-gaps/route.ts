/**
 * Knowledge-gap insights (admin): tickets where the KB suggestion didn't help —
 * candidates for new articles. Department-scoped to the admin's departments.
 */
import { isResponse, json, requireAdmin } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { knowledgeGaps } from '@/lib/knowledge';

export async function GET() {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  return json({ gaps: await knowledgeGaps(departmentScope(auth)) });
}
