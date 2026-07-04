/**
 * Idempotent backfill for department isolation. Ensures a default department,
 * assigns all pre-existing department-scoped data to it, and migrates the old
 * single-valued users.departmentId into the department_members table. Safe to
 * run repeatedly (called from migrate.ts after migrations apply).
 */

import { isNull, sql } from 'drizzle-orm';
import { db } from './index';
import { departments, departmentMembers, helpTopics, knowledgeEntries, tickets, users } from './schema';

/** Ensure a default department exists and bring legacy data into the membership
    model. Idempotent; invoked by migrate.ts and runnable standalone. */
export async function backfillDepartments(): Promise<void> {
  // 1. Ensure a default department exists (reuse the first one if any).
  const existing = await db.select().from(departments).orderBy(departments.position).limit(1);
  let defaultId: string;
  if (existing.length) {
    defaultId = existing[0].id;
  } else {
    const [row] = await db
      .insert(departments)
      .values({ name: 'General', color: '#1f8376', position: 0 })
      .returning({ id: departments.id });
    defaultId = row.id;
  }

  // 2. Assign any unscoped department-scoped data to the default department.
  await db.update(tickets).set({ departmentId: defaultId }).where(isNull(tickets.departmentId));
  await db.update(knowledgeEntries).set({ departmentId: defaultId }).where(isNull(knowledgeEntries.departmentId));
  await db.update(helpTopics).set({ departmentId: defaultId }).where(isNull(helpTopics.departmentId));

  // 3. Migrate the legacy single-valued users.departmentId into memberships.
  //    Every user becomes a member of their primary department (or the default).
  const allUsers = await db.select({ id: users.id, departmentId: users.departmentId, role: users.role }).from(users);
  for (const u of allUsers) {
    const deptId = u.departmentId ?? defaultId;
    await db
      .insert(departmentMembers)
      .values({ departmentId: deptId, userId: u.id, isDeptAdmin: u.role === 'admin' })
      .onConflictDoNothing();
  }

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(departmentMembers);
  console.log(`✓ department backfill: default=${defaultId.slice(0, 8)}…, ${Number(n)} membership(s)`);
}

// Allow standalone run: `tsx lib/db/seed-departments.ts`
if (process.argv[1] && process.argv[1].endsWith('seed-departments.ts')) {
  backfillDepartments().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
}
