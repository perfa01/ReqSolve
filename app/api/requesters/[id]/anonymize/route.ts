// GDPR "right to erasure" endpoint for a requester. System Admin only.
import { error, isResponse, json, requireSystemAdmin } from '@/lib/api';
import { anonymizeRequester } from '@/lib/gdpr';
import { writeAudit } from '@/lib/audit';

/** POST /api/requesters/:id/anonymize — GDPR erasure of a requester. System Admin only (spans all departments). */
// GDPR erasure: scrub a requester's personal data. Affects the person's tickets
// across ALL departments, so it is restricted to a System Admin.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;
  const res = await anonymizeRequester(params.id);
  if (!res.ok) return error('Requester not found.', 404);
  // Record only the (non-PII) requester id + ticket count — never the erased
  // personal data, so the audit trail can't re-introduce what GDPR removed.
  await writeAudit({ actorId: auth.id, action: 'gdpr.erase', target: params.id, after: { tickets: res.tickets } });
  return json({ ok: true, tickets: res.tickets });
}
