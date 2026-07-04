'use client';

/** PriorityTag — renders a ticket priority as a coloured chip, resolving the
 *  label/colour from the admin-configurable priorities in system settings. */
import { useSystemSettings } from '@/lib/settings/client';

/** Signal-bar indicator for request priority, colored from the configured priority. */
export function PriorityTag({ priority, showLabel = true }: { priority: string; showLabel?: boolean }) {
  const { priorityMeta } = useSystemSettings();
  const m = priorityMeta(priority);
  return (
    <span className="tv-prio" style={{ color: m.color }}>
      <span className="tv-prio__bars" aria-hidden="true">
        <span className="tv-prio__bar" style={{ background: m.color }} />
        <span className="tv-prio__bar" style={{ background: m.color }} />
        <span className="tv-prio__bar" style={{ background: m.color }} />
      </span>
      {showLabel && m.label}
    </span>
  );
}
