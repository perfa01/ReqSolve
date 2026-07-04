/**
 * Knowledge-base usage / impact statistics (admin): which articles get surfaced
 * and how their helpful vs. not-helpful feedback splits. Department-scoped to the
 * admin's departments (an article outside them never appears).
 */
import { isResponse, json, requireAdmin } from '@/lib/api';
import { departmentScope } from '@/lib/access';
import { knowledgeUsage } from '@/lib/knowledge';

export async function GET() {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;
  return json(await knowledgeUsage(departmentScope(auth)));
}
