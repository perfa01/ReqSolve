/** Roles & granular permissions. Server-only. */

import 'server-only';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { roles } from './db/schema';

/** The full catalog of granular permissions, grouped for the role editor UI. */
export const PERMISSIONS = [
  { key: 'tickets.view', label: 'View tickets', group: 'Tickets' },
  { key: 'tickets.reply', label: 'Reply to requesters', group: 'Tickets' },
  { key: 'tickets.status', label: 'Change status', group: 'Tickets' },
  { key: 'tickets.assign', label: 'Assign tickets', group: 'Tickets' },
  { key: 'tickets.priority', label: 'Change priority', group: 'Tickets' },
  { key: 'tickets.transfer', label: 'Transfer to a team', group: 'Tickets' },
  { key: 'kb.manage', label: 'Create & edit knowledge', group: 'Knowledge' },
  { key: 'kb.approve', label: 'Approve / correct knowledge', group: 'Knowledge' },
  { key: 'users.manage', label: 'Manage agents & users', group: 'Administration' },
  { key: 'settings.manage', label: 'Access settings', group: 'Administration' },
  { key: 'departments.all', label: 'Access all departments (System Admin)', group: 'Administration' },
] as const;

/** Union of all valid permission keys. */
export type PermKey = (typeof PERMISSIONS)[number]['key'];
/** Every permission key (what the '*' wildcard expands to). */
export const ALL_KEYS: string[] = PERMISSIONS.map((p) => p.key);

const AGENT_PERMS = ['tickets.view', 'tickets.reply', 'tickets.status', 'tickets.assign', 'tickets.priority', 'tickets.transfer', 'kb.manage'];

/** A role: a named set of permissions ('*' = all); system roles are protected. */
export interface RoleDef {
  id: string;
  name: string;
  permissions: string[];
  isSystem: boolean;
}

let seeded = false;
async function ensureSeeded(): Promise<void> {
  if (seeded) return;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(roles);
  if (Number(n) === 0) {
    await db.insert(roles).values([
      { name: 'Admin', permissions: ['*'], isSystem: true },
      { name: 'Agent', permissions: AGENT_PERMS, isSystem: true },
    ]).onConflictDoNothing();
  }
  seeded = true;
}

let cache: { at: number; rows: RoleDef[] } | null = null;
async function rows(): Promise<RoleDef[]> {
  if (cache && Date.now() - cache.at < 5_000) return cache.rows;
  await ensureSeeded();
  const r = await db.select().from(roles).orderBy(asc(roles.name));
  const out = r.map((x) => ({ id: x.id, name: x.name, permissions: (x.permissions as string[]) ?? [], isSystem: x.isSystem }));
  cache = { at: Date.now(), rows: out };
  return out;
}

/** All roles (cached briefly), seeding the system roles on first use. */
export async function listRoles(): Promise<RoleDef[]> {
  return rows();
}

function expand(perms: string[]): string[] {
  return perms.includes('*') ? ALL_KEYS : perms;
}

/** Resolves a user's effective permission keys from their role (or enum fallback). */
export async function permissionsForUser(user: { role: string; roleId: string | null }): Promise<string[]> {
  const all = await rows();
  if (user.roleId) {
    const r = all.find((x) => x.id === user.roleId);
    if (r) return expand(r.permissions);
  }
  const byName = all.find((x) => x.name.toLowerCase() === (user.role === 'admin' ? 'admin' : 'agent'));
  if (byName) return expand(byName.permissions);
  return user.role === 'admin' ? ALL_KEYS : AGENT_PERMS; // last-resort fallback
}

/** True if a permission set grants `key` (or holds the '*' wildcard). */
export function hasPermission(perms: string[], key: PermKey): boolean {
  return perms.includes('*') || perms.includes(key);
}

/** Looks up a role by id (null/unknown → null). */
export async function getRole(id: string | null | undefined): Promise<RoleDef | null> {
  if (!id) return null;
  const all = await rows();
  return all.find((x) => x.id === id) ?? null;
}

/**
 * Least-privilege guard for user management: an actor may only assign a role
 * whose permissions are a SUBSET of their own. A full admin ('*') may grant
 * anything; only a full admin may grant '*'. Prevents a settings.manage holder
 * who lacks '*'/departments.all from minting an Admin account and escalating. (audit S2)
 */
export function actorCanGrantRole(actorPermissions: string[], role: RoleDef): boolean {
  if (actorPermissions.includes('*')) return true;
  if (role.permissions.includes('*')) return false;
  const held = new Set(actorPermissions);
  return role.permissions.every((p) => held.has(p));
}

/** Derives the legacy admin/agent enum from a role's permissions so the
    last-admin guard and role-based fallbacks stay consistent. */
export async function legacyRoleFor(roleId: string | null | undefined): Promise<'admin' | 'agent'> {
  const r = await getRole(roleId);
  if (!r) return 'agent';
  return r.permissions.includes('*') || r.permissions.includes('settings.manage') ? 'admin' : 'agent';
}

function bust() { cache = null; }

/** Creates a custom (non-system) role. */
export async function createRole(name: string, permissions: string[]): Promise<RoleDef> {
  await ensureSeeded();
  const [row] = await db.insert(roles).values({ name: name.trim(), permissions, isSystem: false }).returning();
  bust();
  return { id: row.id, name: row.name, permissions: (row.permissions as string[]) ?? [], isSystem: row.isSystem };
}

/** Patches a role; system roles keep their name (permissions may still change). */
export async function updateRole(id: string, patch: { name?: string; permissions?: string[] }): Promise<RoleDef | null> {
  await ensureSeeded();
  const [existing] = await db.select().from(roles).where(eq(roles.id, id));
  if (!existing) return null;
  const set: Record<string, unknown> = {};
  if (patch.name !== undefined && !existing.isSystem) set.name = patch.name.trim();
  if (patch.permissions !== undefined) set.permissions = patch.permissions;
  if (Object.keys(set).length === 0) return { id: existing.id, name: existing.name, permissions: (existing.permissions as string[]) ?? [], isSystem: existing.isSystem };
  const [row] = await db.update(roles).set(set).where(eq(roles.id, id)).returning();
  bust();
  return { id: row.id, name: row.name, permissions: (row.permissions as string[]) ?? [], isSystem: row.isSystem };
}

/** Deletes a role, refusing system roles. */
export async function deleteRole(id: string): Promise<{ ok: boolean; error?: string }> {
  await ensureSeeded();
  const [r] = await db.select().from(roles).where(eq(roles.id, id));
  if (!r) return { ok: false, error: 'Not found.' };
  if (r.isSystem) return { ok: false, error: 'System roles cannot be deleted.' };
  await db.delete(roles).where(eq(roles.id, id));
  bust();
  return { ok: true };
}
