/** Shared system-settings types + defaults (safe to import on client and server). */

import type { RequestPriority } from '../types';

/** The full system-settings shape, grouped by area (general, SLA, behavior, etc.). */
export interface SystemSettings {
  general: {
    instanceName: string;
    ticketPrefix: string; // e.g. "REQ" → REQ-1001
    timezone: string; // IANA tz, '' = browser/server local
    dateFormat: 'auto' | 'dmy' | 'mdy' | 'iso';
    locale: string; // BCP-47, '' = browser default
    logoUrl: string; // data URL or path; '' = built-in mark
  };
  sla: {
    /** Target resolution window in hours, per priority. */
    hours: Record<RequestPriority, number>;
  };
  behavior: {
    ticketFollowsAgentTeam: boolean;
    suppressSelfAssignNotice: boolean;
    stripQuotedReplies: boolean;
    allowReopen: boolean;
  };
  automation: {
    autoCloseDays: number; // 0 = off; close inactive open tickets after N days
    requireResolveReason: boolean; // require a reason when resolving/closing
    autoAck: boolean; // send the new-ticket autoresponse on every channel, not just email
  };
  escalation: {
    enabled: boolean;
    raisePriorityOnBreach: boolean; // bump priority one level when SLA is breached
    notifyManagerOnBreach: boolean; // email the team manager on breach
  };
  attachments: {
    maxMb: number;
    blockedExtensions: string[];
  };
  auth: {
    sessionDays: number;
    loginAttempts: number;
    loginWindowMinutes: number;
  };
  ai: {
    similarityThreshold: number; // 0–100; suggestions below are hidden
    showMatchPercent: boolean;
  };
  webform: {
    enabled: boolean;
    title: string;
    intro: string;
    confirmation: string; // shown after a successful submission
    showHelpTopic: boolean;
  };
  notifications: Record<NotificationEvent, { inApp: boolean; email: boolean }>;
  gdpr: {
    retentionDays: number; // 0 = keep forever; purge closed tickets older than this
  };
}

/** The notification events users can toggle in-app/email delivery for. */
export type NotificationEvent = 'assigned' | 'reply' | 'escalation';
/** Display metadata (label + description) for each notification event, for the settings UI. */
export const NOTIFICATION_EVENTS: { key: NotificationEvent; label: string; desc: string }[] = [
  { key: 'assigned', label: 'Ticket assigned to you', desc: 'When an agent is assigned a ticket.' },
  { key: 'reply', label: 'New reply on a followed ticket', desc: 'When a requester replies to a ticket you’re assigned to or watching.' },
  { key: 'escalation', label: 'SLA escalation', desc: 'When a ticket breaches its SLA (sent to the team manager).' },
];

/** Baseline system settings; stored partials are merged over these. */
export const DEFAULT_SETTINGS: SystemSettings = {
  general: { instanceName: 'ReqSolve', ticketPrefix: 'REQ', timezone: '', dateFormat: 'auto', locale: '', logoUrl: '' },
  sla: { hours: { urgent: 4, high: 8, normal: 24, low: 72 } },
  behavior: {
    ticketFollowsAgentTeam: true,
    suppressSelfAssignNotice: true,
    stripQuotedReplies: true,
    allowReopen: true,
  },
  automation: { autoCloseDays: 0, requireResolveReason: false, autoAck: false },
  escalation: { enabled: false, raisePriorityOnBreach: false, notifyManagerOnBreach: false },
  attachments: {
    maxMb: 25,
    blockedExtensions: ['exe', 'bat', 'cmd', 'com', 'msi', 'scr', 'js', 'jar', 'sh', 'ps1', 'vbs', 'app', 'dll', 'deb', 'dmg', 'svg', 'svgz', 'html', 'htm', 'xhtml'],
  },
  auth: { sessionDays: 30, loginAttempts: 10, loginWindowMinutes: 15 },
  ai: { similarityThreshold: 25, showMatchPercent: true },
  webform: {
    enabled: false,
    title: 'Submit a request',
    intro: 'Tell us what you need and we’ll get back to you by email.',
    confirmation: 'Thanks! We’ve received your request and will be in touch by email.',
    showHelpTopic: true,
  },
  notifications: {
    assigned: { inApp: true, email: true },
    reply: { inApp: true, email: true },
    escalation: { inApp: true, email: true },
  },
  gdpr: { retentionDays: 0 },
};

/** A configurable ticket status (open/closed semantics via isOpenState). */
export interface StatusDef {
  id: string;
  key: string;
  label: string;
  color: string;
  isOpenState: boolean;
  isDefault: boolean;
  position: number;
}

/** A configurable ticket priority. */
export interface PriorityDef {
  id: string;
  key: string;
  label: string;
  color: string;
  isDefault: boolean;
  position: number;
}

/** Client-side fallbacks shown until the live lists load (match the seed). */
export const DEFAULT_STATUSES: StatusDef[] = [
  { id: 'new', key: 'new', label: 'New', color: '#3b82f6', isOpenState: true, isDefault: true, position: 0 },
  { id: 'progress', key: 'progress', label: 'In progress', color: '#1f8376', isOpenState: true, isDefault: false, position: 1 },
  { id: 'waiting', key: 'waiting', label: 'Waiting', color: '#b8742a', isOpenState: true, isDefault: false, position: 2 },
  { id: 'resolved', key: 'resolved', label: 'Resolved', color: '#16a34a', isOpenState: false, isDefault: false, position: 3 },
  { id: 'closed', key: 'closed', label: 'Closed', color: '#6b7280', isOpenState: false, isDefault: false, position: 4 },
];
export const DEFAULT_PRIORITIES: PriorityDef[] = [
  { id: 'urgent', key: 'urgent', label: 'Urgent', color: '#dc2626', isDefault: false, position: 0 },
  { id: 'high', key: 'high', label: 'High', color: '#ea7317', isDefault: false, position: 1 },
  { id: 'normal', key: 'normal', label: 'Normal', color: '#4e5867', isDefault: true, position: 2 },
  { id: 'low', key: 'low', label: 'Low', color: '#9aa3af', isDefault: false, position: 3 },
];

/** A configurable intake channel (Email, Web form, etc.). */
export interface ChannelDef {
  id: string;
  key: string;
  label: string;
  enabled: boolean;
  position: number;
}

/** Client-side fallback channels shown until the live list loads (match the seed). */
export const DEFAULT_CHANNELS: ChannelDef[] = [
  { id: 'Email', key: 'Email', label: 'Email', enabled: true, position: 0 },
  { id: 'Web form', key: 'Web form', label: 'Web form', enabled: true, position: 1 },
  { id: 'Phone', key: 'Phone', label: 'Phone', enabled: true, position: 2 },
  { id: 'Chat', key: 'Chat', label: 'Chat', enabled: true, position: 3 },
  { id: 'API', key: 'API', label: 'API', enabled: true, position: 4 },
];

/** Deep-merges a stored partial over defaults (one level of nesting). */
export function mergeSettings(stored: Partial<SystemSettings> | null | undefined): SystemSettings {
  const s = stored ?? {};
  const out = {} as SystemSettings;
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof SystemSettings)[]) {
    out[k] = { ...(DEFAULT_SETTINGS[k] as object), ...((s[k] as object) ?? {}) } as never;
  }
  return out;
}
