import { defineConfig } from 'vitepress';

// ReqSolve help center / user manual. Static site served under /documentation.
// Bilingual: English (root, default) + German (/de/). The locale switcher in the
// nav is added automatically because more than one locale is configured.
export default defineConfig({
  title: 'ReqSolve Help Center',
  description: 'How to use and configure ReqSolve — the AI-assisted request-management system.',
  base: '/documentation/',
  cleanUrls: true,
  lastUpdated: true,
  head: [
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    ['link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@400;500;600&display=swap' }],
  ],
  themeConfig: {
    outline: { level: [2, 3], label: 'On this page' },
    docFooter: { prev: true, next: true },
    search: { provider: 'local' },
    socialLinks: [],
  },
  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      themeConfig: {
        nav: [
          { text: 'Using ReqSolve', link: '/using/getting-started' },
          { text: 'Settings & Admin', link: '/admin/overview' },
        ],
        sidebar: {
          '/using/': [
            {
              text: 'Using ReqSolve',
              items: [
                { text: 'Getting started', link: '/using/getting-started' },
                { text: 'Working tickets', link: '/using/working-tickets' },
                { text: 'AI assist', link: '/using/ai-assist' },
                { text: 'Knowledge base', link: '/using/knowledge-base' },
                { text: 'Canned responses', link: '/using/canned-responses' },
                { text: 'Email basics', link: '/using/email-basics' },
                { text: 'Your account', link: '/using/your-account' },
              ],
            },
          ],
          '/admin/': [
            {
              text: 'Settings & administration',
              items: [
                { text: 'Overview', link: '/admin/overview' },
                { text: 'AI settings', link: '/admin/ai-settings' },
                { text: 'Email configuration', link: '/admin/email-config' },
                { text: 'AI instructions & routing', link: '/admin/routing-rules' },
                { text: 'Teams', link: '/admin/teams' },
                { text: 'Agents', link: '/admin/agents' },
                { text: 'Roles & permissions', link: '/admin/roles-permissions' },
                { text: 'Department isolation', link: '/admin/department-isolation' },
                { text: 'Users (requesters)', link: '/admin/users' },
                { text: 'Canned responses', link: '/admin/canned-responses' },
                { text: 'Knowledge base admin', link: '/admin/knowledge-admin' },
                { text: 'Help topics', link: '/admin/help-topics' },
                { text: 'SLA & business hours', link: '/admin/sla-business-hours' },
                { text: 'Statuses & priorities', link: '/admin/statuses-priorities' },
                { text: 'Email templates', link: '/admin/email-templates' },
                { text: 'Ticket automation', link: '/admin/ticket-automation' },
                { text: 'SLA escalation', link: '/admin/escalation' },
                { text: 'Public web form', link: '/admin/web-form' },
                { text: 'Notifications', link: '/admin/notifications' },
                { text: 'Custom fields', link: '/admin/custom-fields' },
                { text: 'General, logo & locale', link: '/admin/general' },
                { text: 'Audit log', link: '/admin/audit-log' },
                { text: 'Data & privacy (GDPR)', link: '/admin/gdpr' },
              ],
            },
          ],
        },
      },
    },
    de: {
      label: 'Deutsch',
      lang: 'de-DE',
      link: '/de/',
      themeConfig: {
        outline: { level: [2, 3], label: 'Auf dieser Seite' },
        docFooter: { prev: 'Zurück', next: 'Weiter' },
        nav: [
          { text: 'ReqSolve verwenden', link: '/de/using/getting-started' },
          { text: 'Einstellungen & Verwaltung', link: '/de/admin/overview' },
        ],
        sidebar: {
          '/de/using/': [
            {
              text: 'ReqSolve verwenden',
              items: [
                { text: 'Erste Schritte', link: '/de/using/getting-started' },
                { text: 'Tickets bearbeiten', link: '/de/using/working-tickets' },
                { text: 'KI-Unterstützung', link: '/de/using/ai-assist' },
                { text: 'Wissensdatenbank', link: '/de/using/knowledge-base' },
                { text: 'Textbausteine', link: '/de/using/canned-responses' },
                { text: 'E-Mail-Grundlagen', link: '/de/using/email-basics' },
                { text: 'Ihr Konto', link: '/de/using/your-account' },
              ],
            },
          ],
          '/de/admin/': [
            {
              text: 'Einstellungen & Verwaltung',
              items: [
                { text: 'Übersicht', link: '/de/admin/overview' },
                { text: 'KI-Einstellungen', link: '/de/admin/ai-settings' },
                { text: 'E-Mail-Konfiguration', link: '/de/admin/email-config' },
                { text: 'KI-Anweisungen & Routing', link: '/de/admin/routing-rules' },
                { text: 'Teams', link: '/de/admin/teams' },
                { text: 'Agenten', link: '/de/admin/agents' },
                { text: 'Rollen & Berechtigungen', link: '/de/admin/roles-permissions' },
                { text: 'Abteilungsisolation', link: '/de/admin/department-isolation' },
                { text: 'Benutzer (Anfragende)', link: '/de/admin/users' },
                { text: 'Textbausteine', link: '/de/admin/canned-responses' },
                { text: 'Wissensdatenbank-Verwaltung', link: '/de/admin/knowledge-admin' },
                { text: 'Hilfethemen', link: '/de/admin/help-topics' },
                { text: 'SLA & Geschäftszeiten', link: '/de/admin/sla-business-hours' },
                { text: 'Status & Prioritäten', link: '/de/admin/statuses-priorities' },
                { text: 'E-Mail-Vorlagen', link: '/de/admin/email-templates' },
                { text: 'Ticket-Automatisierung', link: '/de/admin/ticket-automation' },
                { text: 'SLA-Eskalation', link: '/de/admin/escalation' },
                { text: 'Öffentliches Webformular', link: '/de/admin/web-form' },
                { text: 'Benachrichtigungen', link: '/de/admin/notifications' },
                { text: 'Benutzerdefinierte Felder', link: '/de/admin/custom-fields' },
                { text: 'Allgemein, Logo & Sprache', link: '/de/admin/general' },
                { text: 'Prüfprotokoll', link: '/de/admin/audit-log' },
                { text: 'Daten & Datenschutz (DSGVO)', link: '/de/admin/gdpr' },
              ],
            },
          ],
        },
      },
    },
  },
});
