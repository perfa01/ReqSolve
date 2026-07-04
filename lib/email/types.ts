/** Shared email-layer types. */

/** How an account connects: IMAP/SMTP password, Gmail OAuth, or Gmail REST API. */
export type EmailAccountKind = 'imap_smtp' | 'gmail_oauth' | 'gmail_api';

/** A connected mailbox as exposed to the client (secrets redacted). */
export interface EmailAccountClient {
  id: string;
  name: string;
  address: string;
  kind: EmailAccountKind;
  enabled: boolean;
  departmentId: string | null;
  defaultPriority: string;
  imapHost: string | null;
  imapPort: number;
  imapSecure: boolean;
  smtpHost: string | null;
  smtpPort: number;
  smtpSecure: boolean;
  authUser: string | null;
  hasPassword: boolean;
  connected: boolean; // gmail_oauth: has a refresh token
  syncEnabled: boolean;
  lastSyncAt: string | null;
  lastError: string | null;
}

/** A decoded attachment extracted from an inbound message. */
export interface InboundAttachment {
  filename: string;
  mime: string;
  content: Buffer;
}

/** A parsed inbound message we turn into a ticket or thread reply. */
export interface InboundMessage {
  uid: number;
  messageId: string | null;
  inReplyTo: string | null;
  references: string[];
  fromName: string;
  fromEmail: string;
  subject: string;
  text: string;
  /** Raw HTML part, when present — used for structural quote stripping. */
  html: string;
  date: Date;
  attachments: InboundAttachment[];
  /** True for bounces / auto-replies / mailer-daemon — these must not become tickets. */
  auto: boolean;
}

/** A message to send out through a mailbox, with optional threading headers. */
export interface OutboundMessage {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string | null;
  references?: string[];
}
