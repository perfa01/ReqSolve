/**
 * Product configuration — option lists used by selects across the app.
 * Departments are now user-configurable and live in the database (see the
 * session context + /api/departments), so they are no longer hardcoded here.
 */

import type { Department } from './types';

// Channels are DB-backed; read from useSystemSettings().channels (client) or
// lib/channels (server).
// Status/priority option lists are now DB-backed and read from the client
// settings context (useSystemSettings().statuses / .priorities).

// SLA target hours moved to DB-backed system settings (lib/settings) so they're
// editable in the UI. See getSystemSettings().sla.hours.

const FALLBACK_DOT = 'var(--neutral-400)';

/** Looks up a department by id from a list, with a safe fallback for display. */
export function deptById(departments: Department[], id: string | null): Department | null {
  if (!id) return null;
  return departments.find((d) => d.id === id) ?? null;
}

/** Department's display color, or a neutral fallback for unknown/unassigned. */
export function deptColor(departments: Department[], id: string | null): string {
  return deptById(departments, id)?.color ?? FALLBACK_DOT;
}

/** Department's name, or "Unassigned" for unknown/null ids. */
export function deptName(departments: Department[], id: string | null): string {
  return deptById(departments, id)?.name ?? 'Unassigned';
}
