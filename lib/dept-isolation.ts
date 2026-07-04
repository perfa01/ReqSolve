/**
 * Pure department-isolation decisions, with NO runtime imports (the `DeptScope`
 * import is type-only and erased at build), so the security boundary can be
 * unit-tested in isolation — without a database or the `server-only` modules
 * that wrap the real data paths. Production code delegates to these so the
 * tested decision IS the one that runs.
 */
import type { DeptScope } from './access';

/**
 * Core of `canAccessDepartment` for a non-System-Admin: an agent reaches a
 * department only if they're a member of it. Unscoped data (null department) is
 * never reachable by a plain member. (System-Admin bypass lives in the caller.)
 */
export function agentReachesDepartment(memberDepartmentIds: string[], departmentId: string | null | undefined): boolean {
  if (!departmentId) return false;
  return memberDepartmentIds.includes(departmentId);
}

/**
 * Whether a canned response is visible to `scope`. A null department means
 * "global/shared" (visible to everyone); otherwise it must be within scope.
 * Mirrors `configScopeFilter` so the single-row check matches list filtering.
 */
export function cannedInScope(departmentId: string | null, scope: DeptScope): boolean {
  if (scope === 'ALL') return true;
  if (departmentId === null) return true; // global / shared
  return scope.includes(departmentId);
}

/**
 * Decides which candidate ticket an inbound email may thread into: only one in
 * the SAME department as the receiving mailbox. Returns null when there is no
 * in-department match — the caller then creates a NEW ticket in the mailbox's
 * department rather than threading into (and reopening) a foreign one.
 */
export function pickThreadTicket(
  candidates: { id: string; departmentId: string | null }[],
  receivingDepartmentId: string | null,
): string | null {
  const match = candidates.find((c) => c.departmentId === receivingDepartmentId);
  return match ? match.id : null;
}

/**
 * Picks the mailbox an outbound reply may use, confined to the ticket's own
 * department: prefer a mailbox in that department, then a global (shared,
 * department-less) one. NEVER returns another department's dedicated mailbox, so
 * a reply can't leave through a mailbox the ticket's team doesn't own. (M10)
 */
export function pickDeptSendingAccount<T extends { departmentId: string | null }>(
  active: T[],
  departmentId: string | null,
): T | null {
  if (departmentId) {
    const own = active.find((a) => a.departmentId === departmentId);
    if (own) return own;
  }
  return active.find((a) => a.departmentId === null) ?? null;
}

/** The action types a routing-rule re-run may apply, derived from an agent's
 *  permissions. Tags aren't permission-gated for manual ticket edits, so they
 *  are always allowed; assign / transfer / priority require the matching
 *  ticket permission, so a manual re-run can't escalate beyond what the agent
 *  could do by hand. (M11) */
export function allowedRuleActions(can: (perm: string) => boolean): Set<'assign' | 'department' | 'priority' | 'tag'> {
  const allowed = new Set<'assign' | 'department' | 'priority' | 'tag'>(['tag']);
  if (can('tickets.assign')) allowed.add('assign');
  if (can('tickets.transfer')) allowed.add('department');
  if (can('tickets.priority')) allowed.add('priority');
  return allowed;
}
