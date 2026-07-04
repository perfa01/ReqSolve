# Statuses & priorities

Settings → **Statuses** and **Priorities**. Customize the lifecycle states and priority levels
to match how your team works.

<div class="screenshot"><span><strong>Screenshot:</strong> the statuses editor with colors and open/closed flags.</span></div>

## Statuses

Each status has a **label**, a **color**, an order, and an **open/closed** flag:

- **Counts as open** — the ticket is still active; it shows in the inbox and SLA "Due" logic.
- Not open (closed) — resolved/closed states; these drive "Met" SLA, reopen behavior and
  auto-close.

You can add statuses (e.g. "Escalated"), recolor and reorder them, and set which one is the
**default for new tickets**. ReqSolve protects you from deleting the default status or one that's
still in use.

## Priorities

Each priority has a **label**, **color** and order, plus a **default** for new tickets. Add or
remove levels to fit your triage (e.g. add "Critical"). Priority drives the SLA "Due"
indicator and can be detected by AI.

## Channels

Settings → **Channels** configures the intake channels — where tickets come from. The defaults
are **Email**, **Web form**, **Phone**, **Chat** and **API**.

For each channel you can:

- **Rename** it — the label shows on tickets.
- **Enable or disable** it — a disabled channel is hidden on the New Request form.
- **Delete** it, or **add** a new one (e.g. "WhatsApp").

Channels can also be used as conditions in [routing rules](/admin/routing-rules), so tickets from
a given channel land with the right team.

::: info
Because these are configurable, the names used elsewhere in this manual (New, In progress,
Waiting, Resolved, Closed; Urgent/High/Normal/Low) are just the defaults — yours may differ.
:::
