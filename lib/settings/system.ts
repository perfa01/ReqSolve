/**
 * System settings — DB-backed, editable replacements for what used to be
 * hardcoded constants. Stored as one JSON blob under the `system` settings key,
 * always merged over DEFAULTS so missing fields fall back safely. Server-only;
 * the client receives a copy via GET /api/settings/system.
 */

import 'server-only';
import { getSetting, setSetting } from '../settings';
import { DEFAULT_SETTINGS, mergeSettings, type SystemSettings } from './shared';

export { DEFAULT_SETTINGS, type SystemSettings } from './shared';

let cache: { at: number; val: SystemSettings } | null = null;
const TTL = 5_000;

/** Returns the merged system settings, served from a short-lived in-process cache. */
export async function getSystemSettings(): Promise<SystemSettings> {
  if (cache && Date.now() - cache.at < TTL) return cache.val;
  const stored = await getSetting<Partial<SystemSettings>>('system');
  const val = mergeSettings(stored);
  cache = { at: Date.now(), val };
  return val;
}

/** Deep-merges a patch over current settings and persists; busts the cache. */
export async function saveSystemSettings(patch: Partial<SystemSettings>): Promise<SystemSettings> {
  const current = await getSystemSettings();
  const next = {} as SystemSettings;
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof SystemSettings)[]) {
    next[k] = { ...(current[k] as object), ...((patch[k] as object) ?? {}) } as never;
  }
  await setSetting('system', next);
  cache = { at: Date.now(), val: next };
  return next;
}
