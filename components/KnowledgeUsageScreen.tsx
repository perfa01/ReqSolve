'use client';

/**
 * KnowledgeUsageScreen — admin insight on knowledge-base impact: which articles
 * get surfaced as suggestions and how their feedback splits (helpful vs. not
 * helpful / not applicable / outdated). Read-only; department-scoped server-side.
 * Built entirely from existing suggestion_feedback data.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { viewHref } from '@/lib/links';

const USAGE_LIMIT = 100;

interface Entry {
  id: string;
  title: string;
  category: string;
  helpful: number;
  notHelpful: number;
  notApplicable: number;
  outdated: number;
  total: number;
}
interface Totals {
  helpful: number;
  notHelpful: number;
  notApplicable: number;
  outdated: number;
  rated: number;
  articles: number;
}

export function KnowledgeUsageScreen({ onNavigate }: { onNavigate?: (r: string) => void }) {
  const t = useTranslations('kbUsage');
  const [data, setData] = useState<{ totals: Totals; entries: Entry[] } | null>(null);

  useEffect(() => {
    fetch('/api/insights/kb-usage', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d ?? { totals: { helpful: 0, notHelpful: 0, notApplicable: 0, outdated: 0, rated: 0, articles: 0 }, entries: [] }))
      .catch(() => setData({ totals: { helpful: 0, notHelpful: 0, notApplicable: 0, outdated: 0, rated: 0, articles: 0 }, entries: [] }));
  }, []);

  const totals = data?.totals;
  const helpfulRate = totals && totals.rated > 0 ? Math.round((totals.helpful / totals.rated) * 100) : null;

  return (
    <div className="settings-screen" style={{ maxWidth: 900 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('subtitle')}</p>
      </div>

      {data === null ? (
        <div className="settings-section"><p className="settings-hint">{t('loading')}</p></div>
      ) : data.entries.length === 0 ? (
        <div className="settings-section">
          <div className="empty-state">
            <span className="empty-state__icon"><Icon n="book-open" size={26} /></span>
            <div className="empty-state__title">{t('emptyTitle')}</div>
            <p className="empty-state__text">{t('emptyText')}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="dash-stats">
            <div className="dash-stat"><div className="dash-stat__value">{totals!.articles}</div><div className="dash-stat__label">{t('stat.articles')}</div></div>
            <div className="dash-stat"><div className="dash-stat__value">{totals!.rated}</div><div className="dash-stat__label">{t('stat.rated')}</div></div>
            <div className="dash-stat"><div className="dash-stat__value">{helpfulRate === null ? '—' : `${helpfulRate}%`}</div><div className="dash-stat__label">{t('stat.helpfulRate')}</div></div>
          </div>

          <div className="settings-section">
            <table className="qtable">
              <thead>
                <tr>
                  <th>{t('colArticle')}</th>
                  <th style={{ width: 90 }}>{t('colHelpful')}</th>
                  <th style={{ width: 90 }}>{t('colNotHelpful')}</th>
                  <th style={{ width: 110 }}>{t('colTotal')}</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <a
                        href={viewHref('knowledge')}
                        title={t('openInKb')}
                        style={{ color: 'inherit', textDecoration: 'none' }}
                        onClick={(ev) => { if (onNavigate && !ev.metaKey && !ev.ctrlKey) { ev.preventDefault(); onNavigate('knowledge'); } }}
                      >
                        <span className="q-title">{e.title}</span>
                        <span className="users__email" style={{ marginLeft: 8 }}>{e.category}</span>
                      </a>
                    </td>
                    <td><span className="kb-usage__pos">{e.helpful}</span></td>
                    <td><span className={e.notHelpful + e.notApplicable > 0 ? 'kb-usage__neg' : ''}>{e.notHelpful + e.notApplicable}</span></td>
                    <td>{e.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.entries.length >= USAGE_LIMIT && <p className="settings-hint">{t('truncated', { count: USAGE_LIMIT })}</p>}
          </div>
        </>
      )}
    </div>
  );
}
