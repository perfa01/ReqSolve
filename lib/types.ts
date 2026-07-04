/**
 * ReqSolve domain types — the contracts shared between the API and the UI.
 */

// Statuses and priorities are now admin-configurable (stored in DB), so these are
// open string keys. The seed set is new/progress/waiting/resolved/closed and
// urgent/high/normal/low; custom keys are allowed.
/** Status key (admin-configurable, DB-backed). */
export type RequestStatus = string;
/** Priority key (admin-configurable, DB-backed). */
export type RequestPriority = string;
// Channels are admin-configurable (DB-backed); seed set is Email/Web form/Phone/Chat/API.
export type Channel = string;

/** Coarse account role; granular permissions come from the optional roleId. */
export type Role = 'admin' | 'agent';

/** A user account (matches the API's public user shape). */
export interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Assigned granular role (roles table). Drives effective permissions when set. */
  roleId?: string | null;
  active: boolean;
  emailNotifications: boolean;
  /** UI language preference ('en' | 'de'); null/undefined = default (en). */
  locale?: string | null;
  /** Profile picture as a data URL (downscaled on upload); null = use initials. */
  avatar?: string | null;
  /** Effective permission keys (resolved from the user's role); only set for the session user. */
  permissions?: string[];
  /** Department access (session user only). isSystemAdmin ⇒ cross-department. */
  isSystemAdmin?: boolean;
  departmentIds?: string[]; // departments this user is a member of
  deptAdminOf?: string[]; // subset they administer
  createdAt: string;
}

/**
 * A Team that owns requests (called "department" internally for historical
 * reasons). Has a color, routes tickets, and has members (agent ids).
 */
export interface Department {
  id: string;
  name: string;
  color: string;
  email?: string;
  managerId?: string;
  defaultSlaPlanId?: string | null;
  position: number;
  memberIds: string[];
  /** Subset of memberIds who administer this department (department_members.isDeptAdmin). */
  deptAdminIds: string[];
}

/** The kinds of entries that can appear in a ticket's thread/audit trail. */
export type TicketEventKind =
  | 'created'
  | 'routed'
  | 'reply'
  | 'note'
  | 'status'
  | 'assigned'
  | 'priority'
  | 'transfer'
  | 'due'
  | 'reopen'
  | 'closed'
  | 'tag'
  | 'watcher';

/** Lightweight metadata for a stored attachment (no bytes). */
export interface AttachmentMeta {
  id: string;
  filename: string;
  mime: string;
  size: number;
}

/** One entry in a ticket's thread / audit trail. */
export interface TicketEvent {
  id: string;
  kind: TicketEventKind;
  /** Acting user id, or null for the requester / system. */
  actorId: string | null;
  actorName: string;
  at: string;
  body: string;
  /** Extra structured detail (e.g. from/to for transfers). */
  meta?: Record<string, unknown>;
  attachments?: AttachmentMeta[];
}

/** Whether an item is a plain support ticket or a formal request ("Antrag"). */
export type RequestType = 'ticket' | 'antrag';

/** Structured fields for an "Antrag" (request): for whom, what, and approved
 *  request documents (attachment ids). All optional / agent-editable. */
export interface RequestFields {
  forWhom: string | null;
  what: string | null;
  approvedDocIds: string[];
}

/** A request / ticket. Summary form omits `events`. */
export interface Ticket {
  id: string;
  num: number;
  subject: string;
  requesterName: string;
  requesterEmail: string;
  departmentId: string | null;
  channel: Channel;
  status: RequestStatus;
  priority: RequestPriority;
  assigneeId: string | null;
  tags: string[];
  watchers: string[]; // user ids
  helpTopicId?: string | null;
  customFields?: Record<string, unknown>;
  /** 'ticket' (default) or 'antrag' (a formal request with structured fields). */
  type: RequestType;
  /** Structured Antrag fields (for whom / what / approved documents). */
  requestFields: RequestFields;
  /** Metadata of the approved-request-document attachments (detailed view only). */
  approvedDocs?: AttachmentMeta[];
  /** Count of conversational events (opening + replies + notes); list view only. */
  messageCount?: number;
  dueAt: string | null;
  /** First-response SLA target and the time the first agent reply went out. */
  responseDueAt: string | null;
  firstResponseAt: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  preview: string;
  events?: TicketEvent[];
}

/** API envelope for the ticket list endpoint. */
export interface TicketListResult {
  tickets: Ticket[];
}

/** A saved, DB-backed routing rule (the client view). */
export interface RoutingRule {
  id: string;
  name: string;
  when: string;
  /** Human description of what triggers the rule (from its conditions). */
  matches: string;
  then: string[];
  enabled: boolean;
  departmentName: string | null;
  /** Structured trigger + action targets, for editing a rule in a form. */
  conditions: { keywords: string[]; channels: string[] };
  assignUserId: string | null;
  departmentId: string | null;
  priority: string | null;
  tags: string[];
}

/** A message in the "Give AI instructions" chat (the conversation is client-side). */
export interface ChatMessage {
  id: string;
  from: 'system' | 'admin' | 'reqsolve';
  at: string;
  body: string;
  /** A rule preview shown as a card for confirmation. */
  rule?: { when: string; then: string[] };
}
