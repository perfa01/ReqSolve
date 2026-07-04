'use client';

/**
 * AdminOverview — the admin landing hub.
 *
 * Renders top-line stats (open tickets, teams, agents) and a grouped grid of
 * configuration cards. Each card navigates to a settings route via the
 * onNavigate callback supplied by AppShell.
 */

import { useTranslations } from 'next-intl';
import { Icon } from '@/components/ui/Icon';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import type { Route } from '@/components/AppShell';

interface Card {
  route: Route;
  icon: string;
  ai?: boolean;
}

interface Group {
  key: string;
  cards: Card[];
}

// Grouped so the hub scales cleanly as more settings are added.
const GROUPS: Group[] = [
  {
    key: 'system',
    cards: [
      { route: 'general', icon: 'settings' },
      { route: 'tickets', icon: 'sticky-note' },
      { route: 'sla', icon: 'clock' },
      { route: 'statuses', icon: 'git-branch' },
      { route: 'priorities', icon: 'flag' },
      { route: 'channels', icon: 'plug' },
      { route: 'help-topics', icon: 'tag' },
      { route: 'custom-fields', icon: 'list' },
      { route: 'attachments', icon: 'paperclip' },
      { route: 'security', icon: 'lock' },
    ],
  },
  {
    key: 'people',
    cards: [
      { route: 'departments', icon: 'users' },
      { route: 'agents', icon: 'user-round-check' },
      { route: 'requesters', icon: 'contact' },
      { route: 'roles', icon: 'shield' },
      { route: 'notifications', icon: 'bell' },
      { route: 'audit', icon: 'scroll-text' },
      { route: 'gdpr', icon: 'shield-check' },
    ],
  },
  {
    key: 'channels',
    cards: [
      { route: 'email', icon: 'mail' },
      { route: 'templates', icon: 'message-square-text' },
      { route: 'webform', icon: 'globe' },
    ],
  },
  {
    key: 'productivity',
    cards: [
      { route: 'canned', icon: 'reply' },
    ],
  },
  {
    key: 'ai',
    cards: [
      { route: 'ai', icon: 'wand', ai: true },
      { route: 'ai-extras', icon: 'sparkles', ai: true },
      { route: 'knowledge-gaps', icon: 'book-open', ai: true },
      { route: 'kb-usage', icon: 'layout-grid', ai: true },
    ],
  },
];

/** Admin settings hub: stat cards + grouped navigation grid. */
export function AdminOverview({ onNavigate }: { onNavigate: (r: Route) => void }) {
  const t = useTranslations('adminOverview');
  const { user } = useSession();
  const { tickets } = useStore();
  const { departments, users } = useSession();

  const stats = [
    { key: 'openTickets', value: tickets.filter((tk) => tk.status !== 'resolved' && tk.status !== 'closed').length },
    { key: 'teams', value: departments.length },
    { key: 'agents', value: users.length },
  ];

  return (
    <div className="admin-home">
      <div className="admin-home__intro">
        <h2>{t('title')}</h2>
        <p>{t('intro', { name: user.name.split(' ')[0] })}</p>
      </div>

      <div className="admin-home__stats">
        {stats.map((s) => (
          <div className="stat-card" key={s.key}>
            <div className="stat-card__value">{s.value}</div>
            <div className="stat-card__label">{t(`stat.${s.key}`)}</div>
          </div>
        ))}
      </div>

      {GROUPS.map((g) => (
        <div key={g.key} className="settings-group">
          <div className="settings-group__label">{t(`group.${g.key}`)}</div>
          <div className="admin-home__grid">
            {g.cards.map((c) => (
              <button key={c.route} className="config-card" onClick={() => onNavigate(c.route)}>
                <span className={'config-card__icon' + (c.ai ? ' config-card__icon--ai' : '')}>
                  <Icon n={c.icon} size={20} />
                </span>
                <div className="config-card__body">
                  <div className="config-card__title">{t(`card.${c.route}.title`)}</div>
                  <div className="config-card__desc">{t(`card.${c.route}.desc`)}</div>
                </div>
                <span className="config-card__chev">
                  <Icon n="chevron-right" size={16} />
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
