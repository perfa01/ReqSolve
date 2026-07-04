# Notifications

Settings → **Notifications**. Choose how agents are notified for each kind of event.

<div class="screenshot"><span><strong>Screenshot:</strong> the per-event notification matrix.</span></div>

## The matrix

For each event, toggle two channels independently:

- **In-app** — shows in the bell menu inside ReqSolve.
- **Email** — also sends an email.

Events covered:

- **Ticket assigned to you** — when an agent is assigned a ticket.
- **New reply on a followed ticket** — when a requester replies to a ticket you're assigned to
  or watching.
- **SLA escalation** — when a ticket breaches its SLA (sent to the team manager).

::: info @-mentions are always on
When an agent is **@-mentioned** in a ticket note, the mentioned agent is notified in-app **and**
by email. Mentions are not part of the matrix above and can't be switched off here — only the
agent's personal email opt-out (below) suppresses the email.
:::

## Interaction with personal preferences

Each agent has their own **email notifications** toggle on [their account](/using/your-account).
That personal opt-out always wins: if an agent turns email off, ReqSolve won't email them even for
events enabled here. In-app notifications still appear.

## Links in notification emails

Notification emails include a **direct link to the ticket**. So that link points at your real
site (not `localhost`), set the **`APP_URL`** environment variable to your ReqSolve base URL, e.g.
`https://help.example.com`. In-app notifications always open the right ticket regardless.
