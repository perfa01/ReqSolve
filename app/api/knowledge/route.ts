/**
 * Knowledge-base collection endpoint: list/search entries (any agent, scoped)
 * and create new entries (kb.manage). All access is department-isolated.
 */
import { error, isResponse, json, requirePermission, requireUser } from '@/lib/api';
import { canAccessDepartment, departmentScope } from '@/lib/access';
import { createKnowledge, listCategories, listKnowledge, searchKnowledgeManaged } from '@/lib/knowledge';
import { getTicket } from '@/lib/tickets';

export const dynamic = 'force-dynamic';

// List or (with ?q=) search KB entries plus their categories. Session required;
// scoped to the viewer's departments.
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  // Department isolation: list/search only the viewer's departments (System Admin = all).
  const scope = departmentScope(auth);
  // ?q= runs a relevance search (semantic + lexical + substring); empty lists all.
  const q = new URL(req.url).searchParams.get('q')?.trim() ?? '';
  const [entries, categories] = await Promise.all([
    q ? searchKnowledgeManaged(q, scope) : listKnowledge(scope),
    listCategories(scope),
  ]);
  return json({ entries, categories });
}

// Store a confirmed solution (creates it if a near-identical one doesn't exist).
export async function POST(req: Request) {
  const auth = await requirePermission('kb.manage');
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const content = typeof body.content === 'string' ? body.content.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : 'General';
  const sourceTicketId = typeof body.sourceTicketId === 'string' ? body.sourceTicketId : null;
  if (!title) return error('A title is required.');
  if (!content) return error('Content is required.');

  // Department isolation: a new entry inherits the department from its source ticket
  // (if any) or the requested/primary department of the author. The author must be
  // able to access whichever department it lands in.
  const requested = typeof body.departmentId === 'string' && body.departmentId ? body.departmentId : null;
  let departmentId: string | null = null;
  if (requested) {
    if (!canAccessDepartment(auth, requested)) return error('You can’t create knowledge in that department.', 403);
    departmentId = requested;
  } else if (sourceTicketId) {
    const ticket = await getTicket(sourceTicketId);
    if (!ticket || !canAccessDepartment(auth, ticket.departmentId)) return error('Source ticket not found.', 404);
    departmentId = ticket.departmentId;
  } else {
    departmentId = auth.departmentIds?.[0] ?? null;
  }
  if (!departmentId) return error('Select a department for this knowledge entry.', 422);

  const res = await createKnowledge({
    title,
    category,
    content,
    departmentId,
    sourceTicketId,
    authorId: auth.id,
  });
  return json({ ok: true, ...res }, res.created ? 201 : 200);
}
