/** Department CRUD (Drizzle / Postgres). Server-only. */

import 'server-only';
import { and, asc, count, eq, ilike, ne, sql } from 'drizzle-orm';
import { db } from './db';
import { departmentMembers, departments, tickets, users } from './db/schema';
import type { Department } from './types';

type DeptRow = typeof departments.$inferSelect;
type Membership = { userId: string; isDeptAdmin: boolean };

function toDept(r: DeptRow, members: Membership[] = []): Department {
  return {
    id: r.id,
    name: r.name,
    color: r.color,
    email: r.email ?? undefined,
    managerId: r.managerId ?? undefined,
    defaultSlaPlanId: r.defaultSlaPlanId ?? null,
    position: r.position,
    memberIds: members.map((m) => m.userId),
    deptAdminIds: members.filter((m) => m.isDeptAdmin).map((m) => m.userId),
  };
}

/** All departments, ordered by position, each with its membership. */
export async function listDepartments(): Promise<Department[]> {
  const rows = await db.select().from(departments).orderBy(asc(departments.position), asc(departments.name));
  // Membership comes from the department_members join table — the same source the
  // access layer (getSessionUser) uses for isolation, so the UI reflects reality.
  const members = await db
    .select({ userId: departmentMembers.userId, departmentId: departmentMembers.departmentId, isDeptAdmin: departmentMembers.isDeptAdmin })
    .from(departmentMembers);
  return rows.map((r) => toDept(r, members.filter((m) => m.departmentId === r.id)));
}

/** A single department with its membership, or null if unknown. */
export async function getDepartment(id: string): Promise<Department | null> {
  const [row] = await db.select().from(departments).where(eq(departments.id, id));
  if (!row) return null;
  return toDept(row, await getDepartmentMembers(id));
}

/** The department's membership (with per-member dept-admin flag). */
export async function getDepartmentMembers(id: string): Promise<Membership[]> {
  return db
    .select({ userId: departmentMembers.userId, isDeptAdmin: departmentMembers.isDeptAdmin })
    .from(departmentMembers)
    .where(eq(departmentMembers.departmentId, id));
}

/**
 * Replaces a department's membership in department_members (the isolation source).
 * `deptAdminIds` (a subset of `memberIds`) are flagged as that department's admins.
 */
export async function setDepartmentMembership(id: string, memberIds: string[], deptAdminIds: string[] = []): Promise<Department | null> {
  const admins = new Set(deptAdminIds);
  const unique = Array.from(new Set(memberIds));
  await db.transaction(async (tx) => {
    await tx.delete(departmentMembers).where(eq(departmentMembers.departmentId, id));
    if (unique.length) {
      await tx.insert(departmentMembers).values(unique.map((userId) => ({ departmentId: id, userId, isDeptAdmin: admins.has(userId) })));
    }
  });
  return getDepartment(id);
}

/** True if another department already uses this name (case-insensitive). */
export async function departmentNameTaken(name: string, exceptId?: string): Promise<boolean> {
  const rows = await db
    .select({ id: departments.id })
    .from(departments)
    .where(exceptId ? and(ilike(departments.name, name), ne(departments.id, exceptId)) : ilike(departments.name, name));
  return rows.length > 0;
}

/** Creates a department, appending it after the current last position. */
export async function createDepartment(input: {
  name: string;
  color: string;
  email?: string | null;
  managerId?: string | null;
}): Promise<Department> {
  const [{ value: maxPos }] = await db
    .select({ value: sql<number>`coalesce(max(${departments.position}), -1)` })
    .from(departments);
  const [row] = await db
    .insert(departments)
    .values({
      name: input.name,
      color: input.color,
      email: input.email ?? null,
      managerId: input.managerId ?? null,
      position: Number(maxPos) + 1,
    })
    .returning();
  return toDept(row);
}

/** Applies a partial patch to a department (no-op patch returns it unchanged). */
export async function updateDepartment(
  id: string,
  patch: { name?: string; color?: string; email?: string | null; managerId?: string | null; defaultSlaPlanId?: string | null },
): Promise<Department | null> {
  const set: Partial<DeptRow> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.color !== undefined) set.color = patch.color;
  if (patch.email !== undefined) set.email = patch.email;
  if (patch.managerId !== undefined) set.managerId = patch.managerId;
  if (patch.defaultSlaPlanId !== undefined) set.defaultSlaPlanId = patch.defaultSlaPlanId;
  if (Object.keys(set).length === 0) return getDepartment(id);
  await db.update(departments).set(set).where(eq(departments.id, id));
  return getDepartment(id);
}

/** Number of tickets currently routed to this department. */
export async function departmentTicketCount(id: string): Promise<number> {
  const [row] = await db.select({ value: count() }).from(tickets).where(eq(tickets.departmentId, id));
  return row?.value ?? 0;
}

/** Deletes a department, first unsetting it on any users that point to it. */
export async function deleteDepartment(id: string): Promise<boolean> {
  await db.update(users).set({ departmentId: null }).where(eq(users.departmentId, id));
  const rows = await db.delete(departments).where(eq(departments.id, id)).returning({ id: departments.id });
  return rows.length > 0;
}
