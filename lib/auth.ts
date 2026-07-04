/**
 * Server-side authentication & user management (Drizzle / Postgres).
 *
 * Password hashing (bcrypt), DB-backed sessions in an httpOnly cookie, user
 * CRUD, and password reset. Server-only.
 */

import 'server-only';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { and, count, eq, asc, isNull, ne, sql } from 'drizzle-orm';
import { db } from './db';
import { departmentMembers, passwordResets, sessions, users } from './db/schema';
import { getSystemSettings } from './settings/system';
import { permissionsForUser } from './roles';
import type { Account, Role } from './types';

/** Name of the httpOnly cookie holding the session token. */
export const SESSION_COOKIE = 'trove_session';
const SESSION_DAYS = 30;
const BCRYPT_ROUNDS = 10;
const RESET_TTL_MS = 60 * 60 * 1000;

export type { Role };
/** The session user as exposed to route handlers (alias of Account). */
export type PublicUser = Account;

type UserRow = typeof users.$inferSelect;

function toPublic(row: UserRow): Account {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    roleId: row.roleId,
    active: row.isActive,
    emailNotifications: row.emailNotifications,
    locale: row.locale,
    avatar: row.avatar,
    createdAt: row.createdAt.toISOString(),
  };
}

/* ── password helpers ── */
/** Hashes a plaintext password with bcrypt for storage. */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}
/** Verifies a plaintext password against a stored bcrypt hash. */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/* ── user queries ── */
/** Total number of user accounts (used to detect first-run setup). */
export async function countUsers(): Promise<number> {
  const [row] = await db.select({ value: count() }).from(users);
  return row?.value ?? 0;
}

/** All users, oldest first. */
export async function listUsers(): Promise<Account[]> {
  const rows = await db.select().from(users).orderBy(asc(users.createdAt));
  return rows.map(toPublic);
}

/** Public user by id, or null if not found. */
export async function getUserById(id: string): Promise<Account | null> {
  const [row] = await db.select().from(users).where(eq(users.id, id));
  return row ? toPublic(row) : null;
}

async function getUserRowByEmail(email: string): Promise<UserRow | undefined> {
  const [row] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
  return row;
}

/** True if an account already exists for the email. */
export async function emailTaken(email: string): Promise<boolean> {
  return !!(await getUserRowByEmail(email));
}

/** Creates a user with a hashed password and the given role. */
export async function createUser(input: {
  email: string;
  name: string;
  password: string;
  role: Role;
  roleId?: string | null;
}): Promise<Account> {
  const passwordHash = await hashPassword(input.password);
  const [row] = await db
    .insert(users)
    .values({ email: input.email.toLowerCase(), name: input.name, passwordHash, role: input.role, roleId: input.roleId ?? null })
    .returning();
  return toPublic(row);
}

/** Applies a partial update; deactivating a user also drops their sessions. */
export async function updateUser(
  id: string,
  patch: { name?: string; role?: Role; roleId?: string | null; active?: boolean; password?: string; avatar?: string | null },
): Promise<Account | null> {
  const set: Partial<UserRow> = { updatedAt: new Date() };
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.avatar !== undefined) set.avatar = patch.avatar;
  if (patch.role !== undefined) set.role = patch.role;
  if (patch.roleId !== undefined) set.roleId = patch.roleId;
  if (patch.active !== undefined) set.isActive = patch.active;
  if (patch.password !== undefined) set.passwordHash = await hashPassword(patch.password);
  const [row] = await db.update(users).set(set).where(eq(users.id, id)).returning();
  if (!row) return null;
  if (patch.active === false) await db.delete(sessions).where(eq(sessions.userId, id));
  return toPublic(row);
}

/** Deletes a user; true if a row was removed. */
export async function deleteUser(id: string): Promise<boolean> {
  const rows = await db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
  return rows.length > 0;
}

/* ── login ── */
/** Verifies credentials for an active user; null on bad email/password or inactive account. */
export async function authenticate(email: string, password: string): Promise<Account | null> {
  const row = await getUserRowByEmail(email);
  if (!row || !row.isActive) return null;
  const ok = await verifyPassword(password, row.passwordHash);
  return ok ? toPublic(row) : null;
}

/* ── sessions ── */
/** Issues a new session row and sets the httpOnly session cookie. */
export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const { auth } = await getSystemSettings();
  const days = auth.sessionDays || SESSION_DAYS;
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ token, userId, expiresAt: expires });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires,
  });
}

/**
 * Resolves the current request's session into a fully-scoped Account: the user
 * plus their permissions and department-isolation scope (System Admin flag,
 * member department ids, dept-admin ids). Returns null for missing/expired
 * sessions or inactive users; expired sessions are pruned in passing.
 */
export async function getSessionUser(): Promise<Account | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [session] = await db.select().from(sessions).where(eq(sessions.token, token));
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.delete(sessions).where(eq(sessions.token, token));
    return null;
  }
  const user = await getUserById(session.userId);
  if (!user || !user.active) return null;
  const [row] = await db.select({ role: users.role, roleId: users.roleId }).from(users).where(eq(users.id, session.userId));
  const permissions = row ? await permissionsForUser(row) : [];
  // Department isolation scope: System Admin (wildcard or departments.all) is
  // cross-department; everyone else is limited to their memberships.
  const isSystemAdmin = permissions.includes('*') || permissions.includes('departments.all');
  const memberships = await db
    .select({ departmentId: departmentMembers.departmentId, isDeptAdmin: departmentMembers.isDeptAdmin })
    .from(departmentMembers)
    .where(eq(departmentMembers.userId, session.userId));
  const departmentIds = memberships.map((m) => m.departmentId);
  const deptAdminOf = memberships.filter((m) => m.isDeptAdmin).map((m) => m.departmentId);
  return { ...user, permissions, isSystemAdmin, departmentIds, deptAdminOf };
}

/** Logs out: deletes the current session row and clears the cookie. */
export async function destroySession(): Promise<void> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.token, token));
  cookies().delete(SESSION_COOKIE);
}

/* ── password reset ── */
/** Issues a single-use reset token for an active user; null if no such user (no enumeration). */
export async function createPasswordReset(email: string): Promise<string | null> {
  const row = await getUserRowByEmail(email);
  if (!row || !row.isActive) return null;
  const token = randomBytes(32).toString('hex');
  await db.insert(passwordResets).values({
    token,
    userId: row.id,
    expiresAt: new Date(Date.now() + RESET_TTL_MS),
  });
  return token;
}

/** Resolves a valid (unused, unexpired) reset token to its user, for the reset form. */
export async function getResetTarget(token: string): Promise<{ name: string; email: string } | null> {
  const [row] = await db.select().from(passwordResets).where(eq(passwordResets.token, token));
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
  const user = await getUserById(row.userId);
  if (!user || !user.active) return null;
  return { name: user.name, email: user.email };
}

/** Redeems a reset token: sets the new password, marks the token used, and revokes all sessions. */
export async function consumePasswordReset(token: string, newPassword: string): Promise<boolean> {
  const [row] = await db.select().from(passwordResets).where(eq(passwordResets.token, token));
  if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) return false;
  const passwordHash = await hashPassword(newPassword);
  const now = new Date();
  await db.update(users).set({ passwordHash, updatedAt: now }).where(eq(users.id, row.userId));
  await db
    .update(passwordResets)
    .set({ usedAt: now })
    .where(and(eq(passwordResets.userId, row.userId), isNull(passwordResets.usedAt)));
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
  return true;
}

/** Self-service password change: requires the correct current password. */
export async function changeOwnPassword(userId: string, current: string, next: string): Promise<boolean> {
  const [row] = await db.select().from(users).where(eq(users.id, userId));
  if (!row) return false;
  const ok = await verifyPassword(current, row.passwordHash);
  if (!ok) return false;
  const passwordHash = await hashPassword(next);
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  // Changing the password evicts every OTHER session (a previously-stolen cookie
  // is now useless), keeping only the caller's current one so they stay signed
  // in — matching the reset flow's "log out everywhere else" behavior. (audit S3)
  const currentToken = cookies().get(SESSION_COOKIE)?.value;
  await db.delete(sessions).where(
    currentToken ? and(eq(sessions.userId, userId), ne(sessions.token, currentToken)) : eq(sessions.userId, userId),
  );
  return true;
}

/** Count active admins other than the given user — prevents self-lockout. */
export async function otherActiveAdmins(excludeId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(users)
    .where(and(eq(users.role, 'admin'), eq(users.isActive, true), ne(users.id, excludeId)));
  return row?.value ?? 0;
}

export { sql };
