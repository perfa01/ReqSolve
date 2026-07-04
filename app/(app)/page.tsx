'use client';

/** The authenticated app shell (served at /). A single client page that holds
 *  the current route + open-ticket state and renders the matching screen inside
 *  AppShell. The whole location is reflected in the URL so every section is
 *  deep-linkable, bookmarkable and refresh-stable: a section is `/?view=<route>`
 *  (the inbox is plain `/`), and an open ticket is `/?ticket=<id>`. Back/forward
 *  navigate between them. */
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AdminScreen } from '@/components/AdminScreen';
import { DashboardScreen } from '@/components/DashboardScreen';
import { AdminOverview } from '@/components/AdminOverview';
import { AISettingsScreen } from '@/components/AISettingsScreen';
import { EmailSettingsScreen } from '@/components/EmailSettingsScreen';
import { CannedScreen } from '@/components/CannedScreen';
import { GeneralSettingsScreen, TicketSettingsScreen, AttachmentSettingsScreen, SecuritySettingsScreen, AiExtrasSettingsScreen } from '@/components/SystemSettingsScreens';
import { StatusesScreen, PrioritiesScreen, ChannelsScreen } from '@/components/StatusPriorityScreens';
import { RolesScreen } from '@/components/RolesScreen';
import { EmailTemplatesScreen } from '@/components/EmailTemplatesScreen';
import { SlaScreen } from '@/components/SlaScreen';
import { HelpTopicsScreen } from '@/components/HelpTopicsScreen';
import { CustomFieldsScreen } from '@/components/CustomFieldsScreen';
import { WebFormScreen } from '@/components/WebFormScreen';
import { NotificationsScreen } from '@/components/NotificationsScreen';
import { AuditLogScreen } from '@/components/AuditLogScreen';
import { KnowledgeGapsScreen } from '@/components/KnowledgeGapsScreen';
import { KnowledgeUsageScreen } from '@/components/KnowledgeUsageScreen';
import { GdprScreen } from '@/components/GdprScreen';
import { AppShell, SETTINGS_ROUTES, type Route } from '@/components/AppShell';
import { DetailScreen } from '@/components/DetailScreen';
import { AccountScreen } from '@/components/AccountScreen';
import { DepartmentsScreen } from '@/components/DepartmentsScreen';
import { KnowledgeScreen } from '@/components/KnowledgeScreen';
import { NewRequestModal } from '@/components/NewRequestModal';
import { QueueScreen } from '@/components/QueueScreen';
import { UsersScreen } from '@/components/UsersScreen';
import { RequestersScreen } from '@/components/RequestersScreen';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { useSession } from '@/lib/session';
import { slaLabel } from '@/lib/time';
import { useSystemSettings } from '@/lib/settings/client';
import type { Ticket } from '@/lib/types';

// Every addressable section; used to validate `?view=` deep links.
const ROUTES: readonly Route[] = [
  'dashboard',
  'queue',
  'mine',
  'overdue',
  'resolved',
  'knowledge',
  'settings',
  'departments',
  'agents',
  'requesters',
  'email',
  'templates',
  'canned',
  'general',
  'tickets',
  'statuses',
  'priorities',
  'channels',
  'sla',
  'help-topics',
  'custom-fields',
  'webform',
  'notifications',
  'audit',
  'gdpr',
  'roles',
  'attachments',
  'security',
  'ai-extras',
  'routing',
  'ai',
  'knowledge-gaps',
  'kb-usage',
  'account',
] as const;

export default function App() {
  const tn = useTranslations('nav');
  const ta = useTranslations('adminOverview');
  const tq = useTranslations('queue');
  const tc = useTranslations('common');
  const { user } = useSession();
  const { settings, isClosedStatus } = useSystemSettings();
  const [route, setRoute] = useState<Route>('queue');
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [newOpen, setNewOpen] = useState(false);

  // Every section is reflected in the URL so it can be linked, bookmarked and
  // survive a refresh. The inbox is plain `/`; any other section is `/?view=<route>`.
  // Navigating pushes a history entry so back/forward move between sections.
  const navigate = (key: Route) => {
    setRoute(key);
    setOpenId(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', key === 'queue' ? '/' : `/?view=${encodeURIComponent(key)}`);
    }
  };

  // A ticket's identity lives in the URL as ?ticket=<id>. Opening pushes a
  // history entry; closing returns to the inbox URL.
  const openTicket = (id: string) => {
    setRoute('queue');
    setOpenId(id);
    if (typeof window !== 'undefined') window.history.pushState({}, '', `/?ticket=${encodeURIComponent(id)}`);
  };

  const closeTicket = () => {
    setOpenId(null);
    if (typeof window !== 'undefined') window.history.pushState({}, '', '/');
  };

  // Restore the location from the URL on first load (deep link / refresh) and on
  // every history navigation (back/forward): an open ticket takes precedence,
  // then a `?view=` section, otherwise the inbox.
  useEffect(() => {
    const sync = () => {
      const params = new URLSearchParams(window.location.search);
      const id = params.get('ticket');
      if (id) {
        setOpenId(id);
        setRoute('queue');
        return;
      }
      setOpenId(null);
      const view = params.get('view');
      setRoute(view && (ROUTES as readonly string[]).includes(view) ? (view as Route) : 'queue');
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  // Topbar title, localized. Nav sections use the sidebar's own labels; every
  // settings sub-area reuses its adminOverview card title so terms stay in sync.
  const NAV_TITLE: Partial<Record<Route, string>> = {
    dashboard: tn('dashboard'),
    queue: tn('inbox'),
    mine: tn('assignedToMe'),
    overdue: tn('overdue'),
    resolved: tn('resolved'),
    knowledge: tn('knowledge'),
    settings: tn('settings'),
    routing: tn('giveAiInstructions'),
    account: tc('account'),
  };
  let title: string = NAV_TITLE[route] ?? ta(`card.${route}.title`);
  let body: ReactNode;
  let actions: ReactNode = null;
  let searchProps: { search?: string; onSearch?: (v: string) => void } = {};

  if (route === 'dashboard') {
    body = <DashboardScreen onNavigate={(r) => navigate(r as Route)} />;
  } else if (route === 'settings') {
    body = <AdminOverview onNavigate={navigate} />;
  } else if (route === 'routing') {
    body = <AdminScreen />;
  } else if (route === 'ai') {
    body = <AISettingsScreen />;
  } else if (route === 'email') {
    body = <EmailSettingsScreen />;
  } else if (route === 'templates') {
    body = <EmailTemplatesScreen />;
  } else if (route === 'canned') {
    body = <CannedScreen />;
  } else if (route === 'general') {
    body = <GeneralSettingsScreen />;
  } else if (route === 'tickets') {
    body = <TicketSettingsScreen />;
  } else if (route === 'statuses') {
    body = <StatusesScreen />;
  } else if (route === 'priorities') {
    body = <PrioritiesScreen />;
  } else if (route === 'channels') {
    body = <ChannelsScreen />;
  } else if (route === 'sla') {
    body = <SlaScreen />;
  } else if (route === 'help-topics') {
    body = <HelpTopicsScreen />;
  } else if (route === 'custom-fields') {
    body = <CustomFieldsScreen />;
  } else if (route === 'webform') {
    body = <WebFormScreen />;
  } else if (route === 'notifications') {
    body = <NotificationsScreen />;
  } else if (route === 'audit') {
    body = <AuditLogScreen />;
  } else if (route === 'gdpr') {
    body = <GdprScreen />;
  } else if (route === 'roles') {
    body = <RolesScreen />;
  } else if (route === 'attachments') {
    body = <AttachmentSettingsScreen />;
  } else if (route === 'security') {
    body = <SecuritySettingsScreen />;
  } else if (route === 'ai-extras') {
    body = <AiExtrasSettingsScreen />;
  } else if (route === 'knowledge-gaps') {
    body = <KnowledgeGapsScreen />;
  } else if (route === 'kb-usage') {
    body = <KnowledgeUsageScreen onNavigate={(r) => navigate(r as Route)} />;
  } else if (route === 'agents') {
    body = <UsersScreen />;
  } else if (route === 'requesters') {
    body = <RequestersScreen />;
  } else if (route === 'departments') {
    body = <DepartmentsScreen />;
  } else if (route === 'knowledge') {
    body = <KnowledgeScreen />;
  } else if (route === 'account') {
    body = <AccountScreen />;
  } else if (openId) {
    body = <DetailScreen requestId={openId} onBack={closeTicket} />;
    title = tc('request');
    actions = (
      <>
        <IconButton label={tc('previous')}>
          <Icon n="chevron-up" />
        </IconButton>
        <IconButton label={tc('next')}>
          <Icon n="chevron-down" />
        </IconButton>
        <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={() => setNewOpen(true)}>
          {tq('newRequest')}
        </Button>
      </>
    );
  } else {
    const filterRoute: ((r: Ticket) => boolean) | null =
      route === 'mine'
        ? (r) => r.assigneeId === user.id && !isClosedStatus(r.status)
        : route === 'overdue'
          ? (r) => !isClosedStatus(r.status) && slaLabel(r.createdAt, r.priority, r.status, r.dueAt, settings.sla.hours, Date.now(), isClosedStatus).key === 'overdue'
          : route === 'resolved'
            ? (r) => isClosedStatus(r.status)
            : null;
    const emptyHint =
      route === 'mine'
        ? tq('emptyMine')
        : route === 'overdue'
          ? tq('emptyOverdue')
          : route === 'resolved'
            ? tq('emptyResolved')
            : undefined;
    body = (
      <QueueScreen
        search={search}
        onOpen={openTicket}
        routeFilter={filterRoute}
        emptyHint={emptyHint}
        onNewRequest={() => setNewOpen(true)}
      />
    );
    searchProps = { search, onSearch: setSearch };
    actions = (
      <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={() => setNewOpen(true)}>
        New request
      </Button>
    );
  }

  // Settings sub-areas get a "back to Settings" affordance in the header.
  const backTo =
    route !== 'settings' && SETTINGS_ROUTES.includes(route)
      ? ({ route: 'settings', label: tn('settings') } as const)
      : undefined;

  return (
    <>
      <AppShell route={route} onNavigate={navigate} title={title} actions={actions} backTo={backTo} onOpenTicket={openTicket} {...searchProps}>
        {body}
      </AppShell>
      <NewRequestModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreated={(id) => {
          setNewOpen(false);
          openTicket(id);
        }}
      />
    </>
  );
}
