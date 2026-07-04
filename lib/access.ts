/**
 * Department isolation — the single, centralized access check. Server-only.
 *
 * Every data path that touches department-scoped data MUST derive its scope from
 * here, so the boundary is enforced in the backend (not just hidden in the UI).
 * A System Admin (wildcard or `departments.all` permission) is the only
 * cross-department role; everyone else is limited to the departments they are a
 * member of (department_members).
 *
 * The check reads the already-resolved scope attached to the session user by
 * getSessionUser (no extra query per call).
 */

import 'server-only';
import { and, eq, inArray, isNull, or, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { db } from './db';
import { departmentMembers, users } from './db/schema';
import { permissionsForUser } from './roles';
import type { Account } from './types';
import { agentReachesDepartment } from './dept-isolation';

/** A user's department scope: 'ALL' for System Admin, else the member set. */
export type DeptScope = 'ALL' | string[];

export function departmentScope(user: Account): DeptScope {
  if (user.isSystemAdmin) return 'ALL';
  return user.departmentIds ?? [];
}

/** Department-id list for query filters: undefined = unrestricted (System Admin),
    else the member set (possibly empty → caller filters to nothing). */
export function scopeIds(user: Account): string[] | undefined {
  return user.isSystemAdmin ? undefined : user.departmentIds ?? [];
}

/** True if the user may access data in the given department. The non-admin rule
 *  lives in the pure, unit-tested `agentReachesDepartment`. */
export function canAccessDepartment(user: Account, departmentId: string | null | undefined): boolean {
  if (user.isSystemAdmin) return true;
  return agentReachesDepartment(user.departmentIds ?? [], departmentId);
}

/** True if the user may administer the given department (System Admin or its Dept Admin). */
export function canAdminDepartment(user: Account, departmentId: string): boolean {
  if (user.isSystemAdmin) return true;
  return (user.deptAdminOf ?? []).includes(departmentId);
}

/**
 * Authorization for managing a config row (status, help topic, canned response,
 * mailbox) whose `departmentId` may be NULL (global) or a department:
 *   - global (NULL) config → System Admin only;
 *   - department config → that department's admin (or System Admin).
 */
export function canManageConfig(user: Account, departmentId: string | null | undefined): boolean {
  if (!departmentId) return !!user.isSystemAdmin;
  return canAdminDepartment(user, departmentId);
}

/**
 * Hard scope predicate over a department column, expressed from a DeptScope:
 *   'ALL' → undefined (no restriction); [] → false (nothing); ids → column IN (ids).
 * Use for department-owned data (tickets, knowledge, ticket-derived audit) where a
 * NULL department is NOT shared. Mirrors the DeptScope used across the KB layer.
 */
export function scopeFilter(scope: DeptScope, column: PgColumn): SQL | undefined {
  if (scope === 'ALL') return undefined;
  if (scope.length === 0) return sql`false`;
  return inArray(column, scope);
}

/**
 * Config scope predicate where NULL means "global/shared": a member sees global
 * config plus their own departments'; a System Admin sees everything; a member of
 * nothing sees only global. For config tables (statuses, help topics, canned
 * responses, email accounts) that may be global or department-scoped.
 */
export function configScopeFilter(scope: DeptScope, column: PgColumn): SQL | undefined {
  if (scope === 'ALL') return undefined;
  if (scope.length === 0) return isNull(column);
  return or(isNull(column), inArray(column, scope));
}

/**
 * Drizzle predicate restricting `column` to the user's accessible departments.
 * - System Admin → `undefined` (no restriction).
 * - Member → `column IN (their dept ids)`.
 * - Member of nothing → a guaranteed-false predicate (sees nothing).
 * Pass `{ includeGlobal: true }` for config columns where NULL means shared.
 */
export function departmentFilter(
  user: Account,
  column: PgColumn,
  opts: { includeGlobal?: boolean } = {},
): SQL | undefined {
  if (user.isSystemAdmin) return undefined;
  const ids = user.departmentIds ?? [];
  if (ids.length === 0) {
    // No memberships: see only global rows (if allowed), otherwise nothing.
    return opts.includeGlobal ? isNull(column) : inArray(column, ['__none__']);
  }
  const scoped = inArray(column, ids);
  return opts.includeGlobal ? or(isNull(column), scoped) : scoped;
}

/**
 * DB-backed check that an *arbitrary* user (by id, not the session user) may
 * access a department — for gating who can be added to department-scoped data
 * such as a ticket's watchers. A System Admin (wildcard / departments.all) may
 * access any; everyone else must be a member of that department. Mirrors the
 * per-user check in notifyMentions so the two stay consistent.
 */
export async function userCanAccessDepartment(userId: string, departmentId: string | null): Promise<boolean> {
  const [u] = await db.select({ role: users.role, roleId: users.roleId }).from(users).where(eq(users.id, userId));
  if (!u) return false;
  const perms = await permissionsForUser(u);
  if (perms.includes('*') || perms.includes('departments.all')) return true;
  if (!departmentId) return false;
  const [m] = await db
    .select({ d: departmentMembers.departmentId })
    .from(departmentMembers)
    .where(and(eq(departmentMembers.userId, userId), eq(departmentMembers.departmentId, departmentId)));
  return !!m;
}
