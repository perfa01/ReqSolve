/**
 * CSV export of the (filtered) ticket list as a file download. Mirrors the
 * inbox filters and the same department scoping.
 */
import { isResponse, requireUser } from '@/lib/api';
import { scopeIds } from '@/lib/access';
import { exportCsv, type TicketFilters } from '@/lib/tickets';
import { statusKeys } from '@/lib/statuses';

// Stream matching tickets as a dated CSV attachment. Session required; results
// limited to the agent's accessible departments.
export async function GET(req: Request) {
  const auth = await requireUser();
  if (isResponse(auth)) return auth;

  const { searchParams } = new URL(req.url);
  const filters: TicketFilters = {};
  // Department isolation: CSV export is restricted to accessible departments.
  filters.departmentIds = scopeIds(auth);
  if (searchParams.get('open') === '1') filters.open = true;
  const status = searchParams.get('status');
  if (status && (await statusKeys()).includes(status)) filters.status = status;
  if (searchParams.get('assignee')) filters.assigneeId = searchParams.get('assignee')!;
  if (searchParams.get('unassigned') === '1') filters.unassigned = true;
  if (searchParams.get('q')) filters.q = searchParams.get('q')!;

  const csv = await exportCsv(filters);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="reqsolve-tickets-${stamp}.csv"`,
    },
  });
}
