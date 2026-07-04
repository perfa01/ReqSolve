/**
 * ReqSolve database schema (Drizzle ORM, PostgreSQL + pgvector).
 *
 * This is the authoritative data model (spec §6). Some tables are defined here
 * for the foundation but wired to the UI in later slices (e.g. SLA plans,
 * business hours, email templates). Server-only.
 */

import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  index,
  vector,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/** Embedding dimensions (BGE-M3 / local fallback). */
export const EMBEDDING_DIM = 1024;

/** Coarse account role; finer permissions come from the role matrix. */
export const userRole = pgEnum('user_role', ['admin', 'agent']);
/** Whether a routing rule was authored manually or generated from chat. */
export const ruleSource = pgEnum('rule_source', ['chat', 'manual']);
/** Lifecycle state of a knowledge entry. */
export const knowledgeStatus = pgEnum('knowledge_status', ['active', 'outdated']);
/** Agent rating of an AI suggestion / cited KB entry. */
export const feedbackType = pgEnum('feedback_type', ['not_applicable', 'outdated', 'helpful', 'not_helpful']);
/** Transport/auth flavor of a connected mailbox. */
export const emailAccountKind = pgEnum('email_account_kind', ['imap_smtp', 'gmail_oauth', 'gmail_api']);

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

/* ── Roles & permissions (granular matrix is a later slice) ── */
export const roles = pgTable('roles', {
  id: id(),
  name: text('name').notNull().unique(),
  permissions: jsonb('permissions').notNull().default(sql`'{}'::jsonb`),
  isSystem: boolean('is_system').notNull().default(false),
  createdAt: createdAt(),
});

/** Agent teams used for assignment and routing. */
export const teams = pgTable('teams', {
  id: id(),
  name: text('name').notNull().unique(),
  createdAt: createdAt(),
});

/** Top-level isolation unit; scopes tickets, KB, and topics to its members. */
export const departments = pgTable('departments', {
  id: id(),
  name: text('name').notNull().unique(),
  color: text('color').notNull(),
  email: text('email'),
  managerId: text('manager_id'),
  defaultTeamId: text('default_team_id'),
  defaultSlaPlanId: text('default_sla_plan_id'),
  // Isolation boundary: non-members never see this department's data; only a
  // System Admin is cross-department.
  isPrivate: boolean('is_private').notNull().default(false),
  position: integer('position').notNull().default(0),
  createdAt: createdAt(),
});

/** Department membership (many-to-many). Authoritative source for access scope.
    An agent may belong to several departments; isDeptAdmin marks a Department Admin. */
export const departmentMembers = pgTable(
  'department_members',
  {
    departmentId: text('department_id').notNull().references(() => departments.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    isDeptAdmin: boolean('is_dept_admin').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.departmentId, t.userId] }) }),
);

/** Agent/admin accounts (end requesters live in `requesters`). */
export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: userRole('role').notNull().default('agent'),
    roleId: text('role_id'),
    teamId: text('team_id'),
    departmentId: text('department_id'),
    isActive: boolean('is_active').notNull().default(true),
    emailNotifications: boolean('email_notifications').notNull().default(true),
    avatar: text('avatar'),
    signature: text('signature'),
    locale: text('locale'), // UI language preference ('en' | 'de'); null = default (en)
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({ emailIdx: uniqueIndex('users_email_idx').on(t.email) }),
);

/** Opaque login session tokens with expiry. */
export const sessions = pgTable('sessions', {
  token: text('token').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/** Single-use password-reset tokens. */
export const passwordResets = pgTable('password_resets', {
  token: text('token').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
});

/** Request categories that seed routing/priority defaults on new tickets. */
export const helpTopics = pgTable('help_topics', {
  id: id(),
  name: text('name').notNull(),
  departmentId: text('department_id').references(() => departments.id, { onDelete: 'set null' }),
  teamId: text('team_id'),
  defaultPriority: text('default_priority').notNull().default('normal'),
  isActive: boolean('is_active').notNull().default(true),
  position: integer('position').notNull().default(0),
  createdAt: createdAt(),
});

/** Admin-defined custom fields shown on tickets (values live in tickets.customFields). */
export const customFields = pgTable('custom_fields', {
  id: id(),
  key: text('key').notNull().unique(),
  label: text('label').notNull(),
  type: text('type').notNull().default('text'), // text | textarea | number | select | checkbox
  options: jsonb('options').notNull().default(sql`'[]'::jsonb`), // for select
  required: boolean('required').notNull().default(false),
  showOnForm: boolean('show_on_form').notNull().default(true), // also on the New Request / web form
  isActive: boolean('is_active').notNull().default(true),
  position: integer('position').notNull().default(0),
  createdAt: createdAt(),
});

/** End users who submit tickets (deduplicated by email). */
export const requesters = pgTable('requesters', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  org: text('org'),
  notes: text('notes'),
  createdAt: createdAt(),
});

/* ── Configurable statuses & priorities (keyed for stable UI styling) ── */
export const statuses = pgTable('statuses', {
  id: id(),
  key: text('key').notNull().unique(),
  label: text('label').notNull(),
  color: text('color').notNull(),
  isOpenState: boolean('is_open_state').notNull().default(true),
  departmentId: text('department_id'),
  isDefault: boolean('is_default').notNull().default(false),
  position: integer('position').notNull().default(0),
});

export const priorities = pgTable('priorities', {
  id: id(),
  key: text('key').notNull().unique(),
  label: text('label').notNull(),
  color: text('color').notNull(),
  isDefault: boolean('is_default').notNull().default(false),
  position: integer('position').notNull().default(0),
});

/** Configurable intake channels (e.g. Web form, Email). */
export const channels = pgTable('channels', {
  id: id(),
  key: text('key').notNull().unique(),
  label: text('label').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  position: integer('position').notNull().default(0),
});

/** Reusable labels applied to tickets. */
export const tags = pgTable('tags', {
  id: id(),
  name: text('name').notNull().unique(),
  color: text('color').notNull().default('#4e5867'),
  createdAt: createdAt(),
});

/** Response/resolution targets, optionally measured against business hours. */
export const slaPlans = pgTable('sla_plans', {
  id: id(),
  name: text('name').notNull().unique(),
  responseMinutes: integer('response_minutes'),
  resolutionMinutes: integer('resolution_minutes'),
  businessHoursId: text('business_hours_id'),
  createdAt: createdAt(),
});

/** Working-hours schedules + holidays that SLA clocks pause outside of. */
export const businessHours = pgTable('business_hours', {
  id: id(),
  name: text('name').notNull().unique(),
  schedule: jsonb('schedule').notNull().default(sql`'{}'::jsonb`),
  holidays: jsonb('holidays').notNull().default(sql`'[]'::jsonb`),
  createdAt: createdAt(),
});

/** Core support request. The conversation/audit trail lives in ticket_events. */
export const tickets = pgTable(
  'tickets',
  {
    id: text('id').primaryKey(), // REQ-<num>
    num: integer('num').notNull().unique(),
    subject: text('subject').notNull(),
    requesterName: text('requester_name').notNull(),
    requesterEmail: text('requester_email'),
    requesterId: text('requester_id').references(() => requesters.id, { onDelete: 'set null' }),
    departmentId: text('department_id').references(() => departments.id, { onDelete: 'set null' }),
    helpTopicId: text('help_topic_id').references(() => helpTopics.id, { onDelete: 'set null' }),
    channel: text('channel').notNull().default('Web form'),
    status: text('status').notNull().default('new'),
    priority: text('priority').notNull().default('normal'),
    assigneeId: text('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    teamId: text('team_id'),
    slaPlanId: text('sla_plan_id'),
    tags: jsonb('tags').notNull().default(sql`'[]'::jsonb`),
    customFields: jsonb('custom_fields').notNull().default(sql`'{}'::jsonb`),
    // Whether this is a plain support ticket or a formal request ("Antrag").
    // AI may auto-detect it on creation; an agent can override.
    type: text('type').notNull().default('ticket'),
    // Structured fields for an "Antrag": { forWhom, what, approvedDocIds: [attachmentId] }.
    requestFields: jsonb('request_fields').notNull().default(sql`'{}'::jsonb`),
    source: text('source'),
    dueAt: timestamp('due_at', { withTimezone: true }),
    // First-response SLA: the target (computed from the plan's responseMinutes,
    // honoring business hours) and when the first agent reply actually went out.
    responseDueAt: timestamp('response_due_at', { withTimezone: true }),
    firstResponseAt: timestamp('first_response_at', { withTimezone: true }),
    unread: boolean('unread').notNull().default(true),
    lockedBy: text('locked_by').references(() => users.id, { onDelete: 'set null' }),
    lockedAt: timestamp('locked_at', { withTimezone: true }),
    // Cached AI suggestion + a key over the inputs (ticket content + KB version).
    suggestion: jsonb('suggestion'),
    suggestionKey: text('suggestion_key'),
    // Embedding of subject + opening message, for semantic inbox search. Null
    // until embedded (best-effort on create; backfill via `npm run db:embed-tickets`).
    embedding: vector('embedding', { dimensions: EMBEDDING_DIM }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    escalatedAt: timestamp('escalated_at', { withTimezone: true }),
  },
  (t) => ({
    statusIdx: index('tickets_status_idx').on(t.status),
    assigneeIdx: index('tickets_assignee_idx').on(t.assigneeId),
    deptIdx: index('tickets_department_idx').on(t.departmentId),
    // Ordering the inbox and scanning for due/overdue tickets (escalation sweep).
    createdAtIdx: index('tickets_created_at_idx').on(t.createdAt),
    dueAtIdx: index('tickets_due_at_idx').on(t.dueAt),
    embeddingIdx: index('tickets_embedding_idx').using('hnsw', t.embedding.op('vector_cosine_ops')),
  }),
);

/** Append-only timeline per ticket: replies, notes, and system events. */
export const ticketEvents = pgTable(
  'ticket_events',
  {
    id: id(),
    ticketId: text('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    actorId: text('actor_id'),
    actorName: text('actor_name').notNull(),
    body: text('body').notNull().default(''),
    metadata: jsonb('metadata'),
    isPrivate: boolean('is_private').notNull().default(false),
    // The requester whose personal data this event carries (set for their own
    // inbound messages). Survives ticket merge — which only rewrites ticketId —
    // so GDPR erasure still finds content moved onto another ticket.
    requesterId: text('requester_id').references(() => requesters.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => ({
    ticketIdx: index('events_ticket_idx').on(t.ticketId),
    requesterIdx: index('events_requester_idx').on(t.requesterId),
  }),
);

/** Users following a ticket for notifications (many-to-many). */
export const ticketWatchers = pgTable(
  'ticket_watchers',
  {
    ticketId: text('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => ({ pk: primaryKey({ columns: [t.ticketId, t.userId] }) }),
);

/** Uploaded files linked to a ticket, event, or KB entry. */
export const attachments = pgTable('attachments', {
  id: id(),
  ticketId: text('ticket_id').references(() => tickets.id, { onDelete: 'cascade' }),
  eventId: text('event_id').references(() => ticketEvents.id, { onDelete: 'cascade' }),
  filename: text('filename').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  storagePath: text('storage_path').notNull(),
  uploadedBy: text('uploaded_by'),
  // Requester who uploaded this (set for inbound files). Survives ticket merge so
  // GDPR erasure removes their files even after their ticket was merged away.
  requesterId: text('requester_id').references(() => requesters.id, { onDelete: 'set null' }),
  knowledgeEntryId: text('knowledge_entry_id'), // links source/extracted images to a KB entry
  createdAt: createdAt(),
}, (t) => ({
  // Attachments are looked up per ticket (download access checks, exports).
  ticketIdx: index('attachments_ticket_idx').on(t.ticketId),
  requesterIdx: index('attachments_requester_idx').on(t.requesterId),
}));

/** Condition→action rules that auto-assign/route incoming tickets. */
export const routingRules = pgTable('routing_rules', {
  id: id(),
  name: text('name').notNull(),
  conditions: jsonb('conditions').notNull().default(sql`'{}'::jsonb`),
  actions: jsonb('actions').notNull().default(sql`'[]'::jsonb`),
  whenText: text('when_text'),
  thenText: jsonb('then_text'),
  departmentName: text('department_name'),
  enabled: boolean('enabled').notNull().default(true),
  position: integer('position').notNull().default(0),
  source: ruleSource('source').notNull().default('manual'),
  confirmed: boolean('confirmed').notNull().default(true),
  createdBy: text('created_by'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Saved reply snippets agents can insert into responses. */
export const cannedResponses = pgTable('canned_responses', {
  id: id(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  departmentId: text('department_id'),
  createdAt: createdAt(),
});

/** Templates for system-sent emails, keyed by `type`. */
export const emailTemplates = pgTable('email_templates', {
  id: id(),
  type: text('type').notNull().unique(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  updatedAt: updatedAt(),
});

/**
 * A connected mailbox. ReqSolve polls it for inbound mail (→ tickets) and sends
 * agent replies through it. Generic IMAP/SMTP works with any provider; the
 * gmail_oauth kind is the same transport with an OAuth token instead of a
 * password (host/port default to Gmail's servers). Secrets live here in plain
 * text — acceptable for a self-hosted single-tenant deployment.
 */
export const emailAccounts = pgTable('email_accounts', {
  id: id(),
  name: text('name').notNull(), // human label, e.g. "Support inbox"
  address: text('address').notNull(), // the mailbox address (From/To)
  kind: emailAccountKind('kind').notNull().default('imap_smtp'),
  enabled: boolean('enabled').notNull().default(true),
  // Inbound tickets from this mailbox are routed to this team by default.
  departmentId: text('department_id').references(() => departments.id, { onDelete: 'set null' }),
  defaultPriority: text('default_priority').notNull().default('normal'),
  // IMAP / SMTP connection (used for both kinds; Gmail defaults filled in).
  imapHost: text('imap_host'),
  imapPort: integer('imap_port').notNull().default(993),
  imapSecure: boolean('imap_secure').notNull().default(true),
  smtpHost: text('smtp_host'),
  smtpPort: integer('smtp_port').notNull().default(465),
  smtpSecure: boolean('smtp_secure').notNull().default(true),
  authUser: text('auth_user'), // usually the same as address
  authPass: text('auth_pass'), // app password (imap_smtp only)
  // Gmail OAuth (gmail_oauth only).
  oauthRefreshToken: text('oauth_refresh_token'),
  oauthAccessToken: text('oauth_access_token'),
  oauthExpiresAt: timestamp('oauth_expires_at', { withTimezone: true }),
  // Sync bookkeeping.
  syncEnabled: boolean('sync_enabled').notNull().default(true),
  lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
  lastUid: integer('last_uid'), // highest IMAP UID ingested (imap_smtp / gmail_oauth)
  gmailHistoryId: text('gmail_history_id'), // incremental sync cursor (gmail_api)
  lastError: text('last_error'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/**
 * Microsoft 365 Copilot delegated OAuth connections — one per ReqSolve user.
 * Copilot's Chat API is delegated-only (no app-only), so ReqSolve calls it on behalf
 * of the signed-in agent, under their identity/license. Tokens are encrypted at rest.
 */
export const copilotConnections = pgTable('copilot_connections', {
  userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  account: text('account'), // connected Microsoft account (UPN / email)
  refreshToken: text('refresh_token'), // encrypted (enc:v1:…)
  accessToken: text('access_token'), // encrypted (enc:v1:…)
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** KB articles, embedded for semantic retrieval and AI suggestions. */
export const knowledgeEntries = pgTable(
  'knowledge_entries',
  {
    id: id(),
    title: text('title').notNull(),
    category: text('category').notNull().default('General'),
    content: text('content').notNull(),
    embedding: vector('embedding', { dimensions: EMBEDDING_DIM }),
    sourceTicketId: text('source_ticket_id').references(() => tickets.id, { onDelete: 'set null' }),
    authorId: text('author_id'),
    departmentId: text('department_id').references(() => departments.id, { onDelete: 'set null' }),
    status: knowledgeStatus('status').notNull().default('active'),
    approved: boolean('approved').notNull().default(true),
    // Provenance + rich content for imported articles.
    language: text('language'),
    importedFrom: text('imported_from'), // original source filename
    sourceAttachmentId: text('source_attachment_id'),
    diagramSvg: text('diagram_svg'), // accepted AI-suggested flow diagram
    imageAttachmentIds: jsonb('image_attachment_ids').notNull().default(sql`'[]'::jsonb`),
    currentVersion: integer('current_version').notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    embeddingIdx: index('knowledge_embedding_idx').using('hnsw', t.embedding.op('vector_cosine_ops')),
  }),
);

/** Content history for a KB entry, one row per saved revision. */
export const knowledgeEntryVersions = pgTable('knowledge_entry_versions', {
  id: id(),
  knowledgeEntryId: text('knowledge_entry_id').notNull().references(() => knowledgeEntries.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  content: text('content').notNull(),
  editedBy: text('edited_by'),
  createdAt: createdAt(),
});

/** Agent feedback on AI suggestions, used to flag/retire stale KB entries. */
export const suggestionFeedback = pgTable('suggestion_feedback', {
  id: id(),
  ticketId: text('ticket_id').notNull().references(() => tickets.id, { onDelete: 'cascade' }),
  knowledgeEntryId: text('knowledge_entry_id').references(() => knowledgeEntries.id, { onDelete: 'set null' }),
  type: feedbackType('type').notNull(),
  actorId: text('actor_id'),
  createdAt: createdAt(),
});

/** Key/value store for instance-wide configuration. */
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: updatedAt(),
});

/** Per-agent saved inbox views (a named set of filters). Scoped to its owner. */
export const savedViews = pgTable('saved_views', {
  id: id(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  // { open?, status?, assignee?: 'me'|userId, unassigned?, priority?, type?, departmentId?, q? }
  filters: jsonb('filters').notNull().default(sql`'{}'::jsonb`),
  position: integer('position').notNull().default(0),
  createdAt: createdAt(),
}, (t) => ({
  userIdx: index('saved_views_user_idx').on(t.userId),
}));

/** Per-user in-app notifications. */
export const notifications = pgTable('notifications', {
  id: id(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  payload: jsonb('payload').notNull().default(sql`'{}'::jsonb`),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => ({
  // Every notifications query filters by recipient (the bell, unread counts).
  userIdx: index('notifications_user_idx').on(t.userId),
}));

/** Append-only record of sensitive actions with before/after snapshots. */
export const auditLog = pgTable('audit_log', {
  id: id(),
  actorId: text('actor_id'),
  action: text('action').notNull(),
  target: text('target'),
  before: jsonb('before'),
  after: jsonb('after'),
  createdAt: createdAt(),
});

/**
 * Knowledge-base import jobs. The upload request enqueues a job and returns
 * immediately; the heavy work (extraction + offline OCR + AI drafting) runs in
 * the background and updates `stage`/`progress`/`result` here, so a slow OCR or
 * AI step can no longer time out the HTTP request. Polled by the import UI.
 * Scoped to its creator (`createdBy`) — never readable across users/departments.
 */
export const importJobs = pgTable('import_jobs', {
  id: id(),
  createdBy: text('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: text('status').notNull().default('processing'), // processing | done | error
  stage: text('stage').notNull().default('extracting'), // extracting | drafting | done | error
  progress: jsonb('progress').notNull().default(sql`'{}'::jsonb`),
  sourceAttachmentId: text('source_attachment_id'),
  sourceName: text('source_name').notNull(),
  result: jsonb('result'), // the full review payload once done
  error: text('error'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
