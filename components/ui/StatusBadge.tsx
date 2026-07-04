'use client';

/** StatusBadge — renders a ticket status as a coloured badge, resolving the
 *  label/colour from the admin-configurable statuses in system settings. */
import type { CSSProperties } from 'react';
import { useSystemSettings } from '@/lib/settings/client';

/** Pill showing a request's lifecycle state, colored from the configured status. */
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const { statusMeta } = useSystemSettings();
  const m = statusMeta(status);
  const style = {
    ['--_dot']: m.color,
    ['--_bg']: `color-mix(in srgb, ${m.color} 14%, transparent)`,
    ['--_fg']: `color-mix(in srgb, ${m.color} 78%, var(--text-strong))`,
  } as CSSProperties;
  return (
    <span className="tv-status" style={style}>
      <span className="tv-status__dot" aria-hidden="true" />
      {label || m.label}
    </span>
  );
}
