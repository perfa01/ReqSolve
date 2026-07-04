# SLA escalation

Settings → **Tickets & SLA → SLA escalation**. Act automatically on tickets that pass their SLA
due date.

<div class="screenshot"><span><strong>Screenshot:</strong> the SLA escalation toggles.</span></div>

## What it does

When enabled, ReqSolve checks for overdue tickets on a periodic background sweep and can:

- **Raise priority on breach** — bump an overdue ticket up one priority level.
- **Notify the team manager on breach** — email the manager of the ticket's team.

Each ticket is **escalated only once**, so a manager isn't emailed repeatedly for the same
breach.

## Setting it up

1. Turn **Enable escalation** on.
2. Choose the actions you want (raise priority and/or notify the manager).
3. For manager notifications, make sure the ticket's [team](/admin/teams) has a **manager** set
   and that a [sending mailbox](/admin/email-config) is configured.

::: info
Escalation acts only on tickets with an **actual due date** — one set by an
[SLA plan](/admin/sla-business-hours) or entered manually on the ticket. Tickets covered only by
the baseline per-priority targets are shown as *Overdue* in the inbox, but they are **not**
escalated (no priority bump, no manager email).
:::
