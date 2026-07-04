'use client';

/**
 * Notification preferences screen. Renders a matrix of notification events
 * against in-app and email channels, letting admins toggle delivery per event.
 * Each toggle persists to system settings with optimistic UI and rollback.
 */

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useToast } from '@/components/ui/Toast';
import { useSystemSettings } from '@/lib/settings/client';
import { NOTIFICATION_EVENTS, type SystemSettings } from '@/lib/settings/shared';

/** Persist a partial system-settings update; throws the parsed error body on failure. */
async function patchSettings(patch: Partial<SystemSettings>) {
  const res = await fetch('/api/settings/system', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  if (!res.ok) throw await res.json().catch(() => ({}));
}

/** Event-by-channel notification toggle matrix backed by system settings. */
export function NotificationsScreen() {
  const t = useTranslations('notif');
  const { settings, refresh } = useSystemSettings();
  const { toast } = useToast();
  const [n, setN] = useState(settings.notifications);

  // Optimistically apply the toggle, then persist; on failure roll back to prior state.
  async function set(event: string, channel: 'inApp' | 'email', value: boolean) {
    const next = { ...n, [event]: { ...n[event as keyof typeof n], [channel]: value } };
    setN(next);
    try { await patchSettings({ notifications: next }); await refresh(); }
    catch { setN(n); toast(t('couldNotSave'), 'error'); }
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 640 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('hint')}</p>
      </div>

      <div className="settings-section">
        <table className="perm-matrix">
          <thead>
            <tr><th style={{ textAlign: 'left' }}>{t('colEvent')}</th><th style={{ width: 90 }}>{t('colInApp')}</th><th style={{ width: 90 }}>{t('colEmail')}</th></tr>
          </thead>
          <tbody>
            {NOTIFICATION_EVENTS.map((ev) => {
              const v = n[ev.key];
              return (
                <tr key={ev.key}>
                  <td style={{ textAlign: 'left' }}>{t(`event.${ev.key}.label`)}<div className="settings-hint" style={{ margin: 0 }}>{t(`event.${ev.key}.desc`)}</div></td>
                  <td style={{ textAlign: 'center' }}><input type="checkbox" checked={v.inApp} onChange={(e) => set(ev.key, 'inApp', e.target.checked)} /></td>
                  <td style={{ textAlign: 'center' }}><input type="checkbox" checked={v.email} onChange={(e) => set(ev.key, 'email', e.target.checked)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
