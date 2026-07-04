'use client';

/**
 * KnowledgeGapsScreen — admin insight listing tickets where the AI's KB
 * suggestion didn't help (agents marked it "not helpful" / "not applicable").
 * These are the candidates for new knowledge-base articles. Read-only; each row
 * links to the ticket. Department-scoped server-side.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { timelineStamp } from '@/lib/time';
import { ticketHref } from '@/lib/links';

interface Gap { ticketId: string; subject: string; signals: number; lastAt: string }

const GAPS_LIMIT = 50;

export function KnowledgeGapsScreen() {
  const t = useTranslations('knowledgeGaps');
  const [gaps, setGaps] = useState<Gap[] | null>(null);

  useEffect(() => {
    fetch('/api/insights/knowledge-gaps', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setGaps(d ? (d.gaps as Gap[]) : []))
      .catch(() => setGaps([]));
  }, []);

  return (
    <div className="settings-screen" style={{ maxWidth: 900 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('subtitle')}</p>
      </div>

      <div className="settings-section">
        {gaps === null ? (
          <p className="settings-hint">{t('loading')}</p>
        ) : gaps.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon"><Icon n="book-open" size={26} /></span>
            <div className="empty-state__title">{t('emptyTitle')}</div>
            <p className="empty-state__text">{t('emptyText')}</p>
          </div>
        ) : (
          <table className="qtable">
            <thead>
              <tr>
                <th>{t('colTicket')}</th>
                <th style={{ width: 110 }}>{t('colSignals')}</th>
                <th style={{ width: 160 }}>{t('colLast')}</th>
              </tr>
            </thead>
            <tbody>
              {gaps.map((g) => (
                <tr key={g.ticketId}>
                  <td>
                    <a href={ticketHref(g.ticketId)} style={{ color: 'inherit', textDecoration: 'none' }}>
                      <span className="q-id">{g.ticketId}</span> <span className="q-title">{g.subject}</span>
                    </a>
                  </td>
                  <td>{t('signals', { count: g.signals })}</td>
                  <td><span className="users__email">{timelineStamp(g.lastAt)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {gaps && gaps.length >= GAPS_LIMIT && <p className="settings-hint">{t('truncated', { count: GAPS_LIMIT })}</p>}
      </div>
    </div>
  );
}
