# Audit log

Settings → **Audit log**. A searchable, read-only record of every change made across all
tickets.

<div class="screenshot"><span><strong>Screenshot:</strong> the audit log with filters.</span></div>

## What it shows

Each row is a recorded event. Two kinds are tracked:

- **Ticket actions** — created, status change, close/reopen, assignment, priority change,
  transfer, due-date change, note, and routing actions.
- **Admin, security & GDPR events** (System Admins only) — adding/changing/removing agents,
  roles and teams, mailbox setup and removal, AI-settings changes, and GDPR data exports and
  erasures. Secret values (passwords, API keys, OAuth tokens) and erased personal data are
  **never** recorded — only that the action happened, by whom, and to which target.

For each you see **when** it happened, the **type**, the **ticket** (for ticket actions), the
**actor**, and a short detail. Department Admins see their departments' ticket actions; the
global admin/security/GDPR events are visible to System Admins.

## Finding things

- **Search** by ticket ID, actor, or text in the detail.
- **Filter** by event type.
- **Paginate** through the history.

The audit log is read-only — it's a record, not something you edit. It's useful for answering
"who changed this and when", compliance reviews, and spotting unexpected activity.
