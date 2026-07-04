'use client';

/**
 * AppShell — the authenticated app frame: left sidebar (requests, teams, admin,
 * user) plus a top bar (title, optional search, notifications, actions) wrapping
 * page content. Navigation is controlled by the parent via route/onNavigate;
 * the admin section is gated behind the "settings.manage" permission.
 */

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { NotificationBell } from '@/components/NotificationBell';
import { GlobalSearch } from '@/components/GlobalSearch';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import { useSystemSettings } from '@/lib/settings/client';
import { isModifiedClick, viewHref } from '@/lib/links';
import { slaLabel } from '@/lib/time';

/** Every navigable view in the agent app; the single source of truth for routing keys. */
export type Route =
  | 'dashboard'
  | 'queue'
  | 'mine'
  | 'overdue'
  | 'resolved'
  | 'knowledge'
  | 'settings'
  | 'departments'
  | 'agents'
  | 'requesters'
  | 'email'
  | 'templates'
  | 'canned'
  | 'general'
  | 'tickets'
  | 'statuses'
  | 'priorities'
  | 'channels'
  | 'sla'
  | 'help-topics'
  | 'custom-fields'
  | 'webform'
  | 'notifications'
  | 'audit'
  | 'gdpr'
  | 'roles'
  | 'attachments'
  | 'security'
  | 'ai-extras'
  | 'knowledge-gaps'
  | 'kb-usage'
  | 'routing'
  | 'ai'
  | 'account';

/** Settings sub-areas reached through the Settings hub ('routing' stays top-level). */
export const SETTINGS_ROUTES: Route[] = [
  'settings', 'general', 'departments', 'agents', 'requesters', 'email', 'templates',
  'canned', 'tickets', 'statuses', 'priorities', 'channels', 'sla', 'help-topics', 'custom-fields', 'webform', 'notifications', 'audit', 'gdpr', 'roles', 'attachments', 'security', 'ai', 'ai-extras', 'knowledge-gaps', 'kb-usage',
];

interface NavEntry {
  key: Route;
  label: string;
  icon: string;
  count?: number;
  accent?: boolean;
  danger?: boolean;
}

/** A single sidebar nav link with icon, label, and optional unread count badge.
 *  It's a real <a> (href = the section's deep link), so middle-click / Cmd-click /
 *  right-click "open in new tab" work natively; a plain left-click is intercepted
 *  for in-app navigation. */
function SidebarItem({ item, active, onActivate }: { item: NavEntry; active: boolean; onActivate: () => void }) {
  return (
    <a
      className={'nav-item' + (active ? ' nav-item--active' : '')}
      href={viewHref(item.key)}
      onClick={(e) => {
        if (isModifiedClick(e)) return; // let the browser open a new tab/window
        e.preventDefault();
        onActivate();
      }}
    >
      <span className="nav-item__icon">
        <Icon n={item.icon} />
      </span>
      <span className="nav-item__label">{item.label}</span>
      {item.count != null && item.count > 0 && (
        <span className={'nav-item__count' + (item.danger ? ' nav-item__count--danger' : '')}>{item.count}</span>
      )}
    </a>
  );
}

interface AppShellProps {
  route: Route;
  onNavigate: (key: Route) => void;
  title: string;
  search?: string;
  onSearch?: (value: string) => void;
  actions?: ReactNode;
  backTo?: { route: Route; label: string };
  onOpenTicket?: (id: string) => void;
  children: ReactNode;
}

/** Authenticated app frame (sidebar + topbar) wrapping page content; see file header. */
export function AppShell({ route, onNavigate, title, onSearch, actions, backTo, onOpenTicket, children }: AppShellProps) {
  const t = useTranslations('nav');
  const { tickets } = useStore();
  const { user, logout, departments } = useSession();
  const { settings, isClosedStatus } = useSystemSettings();

  // Settings/admin nav is gated by the granular "settings.manage" permission.
  const perms = user.permissions ?? [];
  const canManageSettings = perms.includes('*') || perms.includes('settings.manage');

  const openCount = tickets.filter((t) => !isClosedStatus(t.status)).length;
  const mineCount = tickets.filter((t) => t.assigneeId === user.id && !isClosedStatus(t.status)).length;
  const now = Date.now();
  const overdueCount = tickets.filter((t) =>
    !isClosedStatus(t.status) &&
    slaLabel(t.createdAt, t.priority, t.status, t.dueAt, settings.sla.hours, now, isClosedStatus).key === 'overdue'
  ).length;

  const requestNav: NavEntry[] = [
    { key: 'dashboard', label: t('dashboard'), icon: 'layout-dashboard' },
    { key: 'queue', label: t('inbox'), icon: 'inbox', count: openCount },
    { key: 'mine', label: t('assignedToMe'), icon: 'user-round', count: mineCount },
    { key: 'overdue', label: t('overdue'), icon: 'clock', count: overdueCount, danger: true },
    { key: 'resolved', label: t('resolved'), icon: 'circle-check' },
    { key: 'knowledge', label: t('knowledge'), icon: 'book-open' },
  ];

  // Most configuration lives behind one Settings hub (it scales as more settings
  // are added). "Give AI instructions" stays top-level — it's used frequently.
  const adminNav: NavEntry[] = [
    { key: 'settings', label: t('settings'), icon: 'settings' },
    { key: 'routing', label: t('giveAiInstructions'), icon: 'sparkles', accent: true },
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <a
          className="sidebar__brand"
          href={viewHref('queue')}
          title={t('goToInbox')}
          onClick={(e) => {
            if (isModifiedClick(e)) return;
            e.preventDefault();
            onNavigate('queue');
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={settings.general.logoUrl || '/reqsolve-mark.svg'} alt="" width={28} height={28} style={settings.general.logoUrl ? { objectFit: 'contain', borderRadius: 6 } : undefined} />
          <span className="sidebar__wordmark">{settings.general.instanceName || 'ReqSolve'}</span>
        </a>

        <div className="sidebar__section-label">{t('requests')}</div>
        <nav className="sidebar__nav">
          {requestNav.map((item) => (
            <SidebarItem key={item.key} item={item} active={route === item.key} onActivate={() => onNavigate(item.key)} />
          ))}
        </nav>

        {departments.length > 0 && (
          <>
            <div className="sidebar__section-label">{t('teams')}</div>
            <nav className="sidebar__nav">
              {departments.map((d) => (
                <button key={d.id} className="nav-item nav-item--quiet">
                  <span className="dept-dot" style={{ background: d.color }} />
                  <span className="nav-item__label">{d.name}</span>
                </button>
              ))}
            </nav>
          </>
        )}

        <div className="sidebar__spacer" />
        {canManageSettings && (
          <>
            <div className="sidebar__section-label">{t('admin')}</div>
            <nav className="sidebar__nav">
              {adminNav.map((item) => (
                <SidebarItem
                  key={item.key}
                  item={item}
                  active={item.key === 'settings' ? SETTINGS_ROUTES.includes(route) : route === item.key}
                  onActivate={() => onNavigate(item.key)}
                />
              ))}
            </nav>
          </>
        )}

        <div className="sidebar__user">
          <a
            className="sidebar__user-btn"
            href={viewHref('account')}
            title={t('accountSettings')}
            onClick={(e) => {
              if (isModifiedClick(e)) return;
              e.preventDefault();
              onNavigate('account');
            }}
          >
            <Avatar name={user.name} src={user.avatar ?? undefined} size="sm" />
            <div className="sidebar__user-meta">
              <div className="sidebar__user-name">{user.name}</div>
              <div className="sidebar__user-role">{user.role === 'admin' ? t('administrator') : t('agent')}</div>
            </div>
          </a>
          <IconButton label={t('signOut')} size="sm" onClick={logout}>
            <Icon n="log-out" />
          </IconButton>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          {backTo && (
            <a
              className="topbar__back"
              href={viewHref(backTo.route)}
              onClick={(e) => {
                if (isModifiedClick(e)) return;
                e.preventDefault();
                onNavigate(backTo.route);
              }}
            >
              <Icon n="arrow-left" size={16} /> {backTo.label}
            </a>
          )}
          <div className="topbar__title">{title}</div>
          <GlobalSearch
            onOpenTicket={onOpenTicket}
            onNavigate={(r) => onNavigate(r as Route)}
            onQueryChange={onSearch}
          />
          <div className="topbar__actions">
            {onOpenTicket && <NotificationBell onOpenTicket={onOpenTicket} />}
            {actions}
          </div>
        </header>
        <div className="content">{children}</div>
      </div>
    </div>
  );
}
