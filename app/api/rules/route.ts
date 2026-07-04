// Routing rules collection API: list (any user) and create (Admin). Rules
// auto-assign/route incoming tickets; create takes the confirmed AI preview.
import { error, isResponse, json, requireAdmin, requireUser } from '@/lib/api';
import { createRule, listRules, type RuleAction, type RuleConditions } from '@/lib/rules';

/** GET /api/rules — list routing rules. Any authenticated user. */
export async function GET() {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;
  return json({ rules: await listRules() });
}

/** POST /api/rules — save a confirmed routing rule. Admin only. */
// Save a confirmed rule (admin). Body is the resolved preview from /api/ai/parse-rule.
export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (isResponse(auth)) return auth;

  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : 'Routing rule';
  const when = typeof body.when === 'string' ? body.when : '';
  const conditions = (body.conditions ?? { keywords: [], channels: [] }) as RuleConditions;
  const actions = Array.isArray(body.actions) ? (body.actions as RuleAction[]) : [];
  const then = Array.isArray(body.then) ? (body.then as string[]) : [];
  const departmentName = typeof body.departmentName === 'string' ? body.departmentName : null;

  if (actions.length === 0) return error('This rule has no actions to apply.');

  const rule = await createRule({
    name,
    when,
    conditions,
    actions,
    then,
    departmentName,
    source: 'chat',
    createdBy: auth.id,
  });
  return json({ rule }, 201);
}
