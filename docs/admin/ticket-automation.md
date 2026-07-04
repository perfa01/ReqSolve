# Tickets & automation

Settings → **Tickets & SLA**. This page holds the baseline SLA targets, ticket behavior
toggles, and automation.

<div class="screenshot"><span><strong>Screenshot:</strong> the Tickets & SLA settings with behavior and automation toggles.</span></div>

## SLA targets

Set a baseline **resolution window per priority** (in hours). This drives the "Due in…" label
and the overdue state when a ticket isn't covered by a team [SLA plan](/admin/sla-business-hours).

## Behavior toggles

- **Ticket follows the agent's team** — assigning a ticket also routes it to that agent's team.
- **Suppress self-assignment notice** — don't notify an agent when they assign a ticket to
  themselves.
- **Strip quoted history on replies** — keep only the newly written text from inbound email
  replies.
- **Allow reopening resolved tickets** — let agents move a resolved/closed ticket back to open.
  The policy also applies to bulk status changes from the inbox: with reopening off, tickets that
  would be reopened are skipped (counted in the applied/skipped result).

## Automation

- **Require a reason to resolve/close** — agents must enter a reason when moving a ticket into a
  resolved/closed status (recorded on the timeline). This also applies to bulk status changes
  from the inbox: if no reason is provided, tickets that would be closed are skipped (counted in
  the applied/skipped result).
- **Auto-acknowledge new tickets** — send the new-ticket autoresponder on every channel (not
  just email). Requires that [template](/admin/email-templates) to be enabled.
- **Auto-close inactive tickets** — automatically close open tickets with no activity for a set
  number of days (0 disables it). Runs in the background.

::: info
Background automation (auto-close, [escalation](/admin/escalation), retention) runs on a
periodic sweep and is coordinated so it runs once per interval even if ReqSolve runs as multiple
instances.
:::
