'use client';

/**
 * Topbar notification bell with an unread badge and a dropdown panel. Polls the
 * notifications API while the tab is visible, marks items read on open, and
 * deep-links to the related ticket via onOpenTicket.
 */

import { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { relativeTime } from '@/lib/time';

/** A single notification; i18n holds message keys/params when text is localized server-side. */
interface Note {
  id: string;
  type: string;
  ticketId: string | null;
  title: string;
  body: string;
  i18n?: { titleKey: string; bodyKey: string; params?: Record<string, string | number> };
  readAt: string | null;
  createdAt: string;
}

/** Bell button + polling dropdown; onOpenTicket navigates to a notification's ticket. */
export function NotificationBell({ onOpenTicket }: { onOpenTicket: (id: string) => void }) {
  const t = useTranslations('notif');
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Note[]>([]);
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setItems(d.notifications as Note[]);
        setUnread(d.unread as number);
      }
    } catch {
      /* keep last */
    }
  }, []);

  // Poll every 15s, but only while the tab is visible to avoid background churn.
  useEffect(() => {
    refresh();
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 15_000);
    return () => clearInterval(id);
  }, [refresh]);

  async function markAll() {
    await fetch('/api/notifications/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
    refresh();
  }

  async function openItem(n: Note) {
    setOpen(false);
    // Mark just this one read (if unread) before deep-linking to its ticket.
    if (!n.readAt) {
      await fetch('/api/notifications/read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: n.id }) }).catch(() => {});
      refresh();
    }
    if (n.ticketId) onOpenTicket(n.ticketId);
  }

  return (
    <div className="notif">
      <button className="notif__btn" aria-label={t('title')} onClick={() => setOpen((o) => !o)}>
        <Icon n="bell" size={18} />
        {unread > 0 && <span className="notif__badge">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <>
          <div className="notif__backdrop" onClick={() => setOpen(false)} />
          <div className="notif__panel">
            <div className="notif__head">
              <span>{t('title')}</span>
              {unread > 0 && <button className="ai-inline" onClick={markAll}>{t('markAllRead')}</button>}
            </div>
            {items.length === 0 ? (
              <div className="settings-hint" style={{ padding: '14px 12px' }}>{t('empty')}</div>
            ) : (
              <ul className="notif__list">
                {items.map((n) => (
                  <li key={n.id}>
                    <button className={'notif__item' + (n.readAt ? '' : ' notif__item--unread')} onClick={() => openItem(n)}>
                      <span className="notif__item-title">{n.i18n ? t(n.i18n.titleKey, n.i18n.params) : n.title}</span>
                      <span className="notif__item-body">{n.i18n ? t(n.i18n.bodyKey, n.i18n.params) : n.body}</span>
                      <span className="notif__item-time">{relativeTime(n.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
