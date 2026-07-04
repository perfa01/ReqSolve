// GDPR "right to access" endpoint: downloadable JSON dump of a requester. System Admin only.
import { error, isResponse, requireSystemAdmin } from '@/lib/api';
import { exportRequester } from '@/lib/gdpr';
import { writeAudit } from '@/lib/audit';

/** GET /api/requesters/:id/export — GDPR data export as a JSON download. System Admin only (spans all departments). */
// GDPR data export for a single requester. Spans the person's tickets across ALL
// departments, so it is restricted to a System Admin (not a single Department Admin).
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const auth = await requireSystemAdmin();
  if (isResponse(auth)) return auth;
  const data = await exportRequester(params.id);
  if (!data) return error('Requester not found.', 404);
  // Record the access (who exported whose data) — id only, never the exported PII.
  await writeAudit({ actorId: auth.id, action: 'gdpr.export', target: params.id });
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="requester-${params.id}.json"`,
    },
  });
}
