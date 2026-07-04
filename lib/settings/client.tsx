'use client';

/**
 * Client context for system settings plus the configurable status / priority /
 * channel lists. Seeds from defaults, then fetches the live values; exposes
 * meta lookups for rendering. Also pushes the configured locale into the date
 * helpers.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_SETTINGS,
  DEFAULT_PRIORITIES,
  DEFAULT_STATUSES,
  DEFAULT_CHANNELS,
  type ChannelDef,
  type PriorityDef,
  type StatusDef,
  type SystemSettings,
} from '@/lib/settings/shared';
import { setDateLocale } from '@/lib/time';

interface Ctx {
  settings: SystemSettings;
  statuses: StatusDef[];
  priorities: PriorityDef[];
  channels: ChannelDef[];
  /** key → status meta (falls back to a neutral entry for unknown keys). */
  statusMeta: (key: string) => StatusDef;
  priorityMeta: (key: string) => PriorityDef;
  /** True for terminal (non-open) statuses, e.g. resolved/closed. */
  isClosedStatus: (key: string) => boolean;
  refresh: () => Promise<void>;
}

const SystemSettingsContext = createContext<Ctx | null>(null);

/** Provides system settings + status/priority/channel lists, loading them from the API. */
export function SystemSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [statuses, setStatuses] = useState<StatusDef[]>(DEFAULT_STATUSES);
  const [priorities, setPriorities] = useState<PriorityDef[]>(DEFAULT_PRIORITIES);
  const [channels, setChannels] = useState<ChannelDef[]>(DEFAULT_CHANNELS);

  const refresh = useCallback(async () => {
    try {
      const [s, st, pr, ch] = await Promise.all([
        fetch('/api/settings/system', { cache: 'no-store' }),
        fetch('/api/statuses', { cache: 'no-store' }),
        fetch('/api/priorities', { cache: 'no-store' }),
        fetch('/api/channels', { cache: 'no-store' }),
      ]);
      if (s.ok) {
        const next = (await s.json()).settings as SystemSettings;
        setSettings(next);
        setDateLocale(next.general.locale); // drive date helpers from the configured locale
      }
      if (st.ok) setStatuses((await st.json()).statuses as StatusDef[]);
      if (pr.ok) setPriorities((await pr.json()).priorities as PriorityDef[]);
      if (ch.ok) setChannels((await ch.json()).channels as ChannelDef[]);
    } catch {
      /* keep defaults */
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<Ctx>(() => {
    const sMap = new Map(statuses.map((s) => [s.key, s]));
    const pMap = new Map(priorities.map((p) => [p.key, p]));
    return {
      settings,
      statuses,
      priorities,
      channels,
      statusMeta: (key) => sMap.get(key) ?? { id: key, key, label: key, color: '#6b7280', isOpenState: true, isDefault: false, position: 99 },
      priorityMeta: (key) => pMap.get(key) ?? { id: key, key, label: key, color: '#6b7280', isDefault: false, position: 99 },
      isClosedStatus: (key) => sMap.get(key)?.isOpenState === false,
      refresh,
    };
  }, [settings, statuses, priorities, channels, refresh]);

  return <SystemSettingsContext.Provider value={value}>{children}</SystemSettingsContext.Provider>;
}

/** Accesses system settings context; throws if used outside SystemSettingsProvider. */
export function useSystemSettings(): Ctx {
  const ctx = useContext(SystemSettingsContext);
  if (!ctx) throw new Error('useSystemSettings must be used within SystemSettingsProvider');
  return ctx;
}
