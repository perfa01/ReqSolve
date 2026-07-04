# Working tickets

Open a ticket from the list to see its conversation and a side panel of properties. This is
where you do most of your work.

<div class="screenshot"><span><strong>Screenshot:</strong> an open ticket — conversation on the left, properties panel on the right.</span></div>

## Dashboard

The **Dashboard** (top of the sidebar) is a friendly card overview of where your queue stands.
Four **stat cards** lead — **open**, **overdue**, **unassigned** and **due soon** — each with a
tinted icon and a bold count; clicking a card takes you to the matching place — the overdue card
opens the **Overdue** view.

The wide **created vs. resolved** chart shows the last six months as paired bars over a real
y-axis, so you can see whether you're keeping up with inflow. Along its bottom sit three quiet
facts: **this month's** count with its change on the previous month, **median resolve** (typical
time from open to close) and **first-reply on time** (the share of tickets answered within their
response target). With little history the chart shows a short note rather than an empty frame.
Beside it, the **open by team** card shows each team's share as a bar, with the **priority mix**
of open work underneath.

**Overdue** also has its own place in the sidebar — a filtered list of every open ticket past its
due date, with its own link (`?view=overdue`) and a red count badge so you can see at a glance how
much is late.

The **overdue triage** list works top-down with the most-overdue ticket first. Each row shows
priority, the ticket's **team**, **how long it's been overdue** ("3 h overdue" / "2 days overdue")
with a compact lateness gauge (the later it is, the fuller and redder), and the assignee — an
**unassigned** ticket shows a dashed placeholder and an amber note instead. **View all** opens the
full **Overdue** view. When nothing is late you get a calm "all clear" state. Everything is scoped
to the teams you can access, so you only see your own departments' numbers, and each row links
straight to the ticket.

::: info
The cards and charts summarize the tickets currently loaded for your teams, so figures like median
resolve and first-reply reflect recent activity rather than an all-time server total.
:::

### Daily brief (AI)

The one colourful card on the page is the teal **Daily brief**. It **writes itself when you open
the dashboard** — no button to press. It leads with this week's **net flow** (tickets in vs. out),
then the AI reads this week's aggregate numbers (open, overdue, created vs. resolved, per team)
and a short brief appears highlighting any anomaly — a growing backlog, a spike in overdue, one
team carrying the load — and where to focus. It works only from those counts (no ticket content)
and is never sent to anyone. The brief is generated **once per day** — returning to the dashboard
later the same day shows the same text, and a fresh one is written the next day. If an admin has
turned the feature off under **AI settings → Thread summary**, the card simply doesn't appear.

## Linking to a ticket

Every open ticket has its **own link**. While a ticket is open, the address bar shows it (a
`?ticket=…` address), so you can **copy the URL, bookmark it, or paste it to a colleague**, and
opening that link goes straight to the ticket. Reloading the page keeps you on the same ticket
instead of dropping you back in the inbox, and the browser **Back** button returns to where you
were. If you're not signed in when you open such a link, ReqSolve asks you to sign in first and then
takes you straight to the ticket. (A colleague still needs permission for the ticket's team to see
it.) Notification emails link straight to the ticket the same way.

The same applies to **every section**, not just tickets: the inbox, **Assigned to me**,
**Overdue**, **Resolved**, the knowledge base and each settings page each have their **own link**
(a `?view=…` address). You can bookmark or share any of them, a reload keeps you on that section instead of
returning to the inbox, and **Back / Forward** move between the sections you visited.

## Working the inbox

Each row shows a **message count** when a ticket has more than one message, so you can spot long
threads at a glance. To act on several at once, tick the **checkboxes** on the left and use the
**bulk bar** to assign, set status or priority, or transfer them all together. A ticket is
skipped when you don't have access to it — and also when the change would violate your
workspace's status policy: reopening when your admin has disabled reopening, or resolving/closing
when a resolve reason is required (resolve those tickets individually so you can enter the
reason). The confirmation toast shows how many tickets were applied vs. skipped. With **two or
more** selected, **Merge** appears: pick which one to keep and the rest fold into it (see
[Merging tickets](#merging-tickets)).

Refine the list with the quick chips plus the **priority** and **type** drop-downs, then **Save
view** to keep that combination as a named, reusable filter (private to you). Saved views appear as
chips you can click to re-apply or remove. The **Export CSV** button in the toolbar downloads
the ticket list as a dated CSV file, limited to the teams you can access.

## Tickets vs. requests ("Anträge")

Every item is either a plain **Ticket** (an incident, question or problem) or a **Request
("Antrag")** — a formal ask to provision, grant or set something up for someone (e.g. "create an
email address for the new starter"). The type shows as a badge on the ticket and can be changed
any time from the **Type** control in the side panel.

When the type is **Antrag**, extra structured fields appear:

- **For whom is something requested?** — the person the request is for.
- **What is requested?** — a short description of the ask.
- **Approved request document(s)** — upload the signed/approved paperwork; these belong to the
  request (separate from the conversation) and download through the same access-controlled link.

On the **New request** form you can pick the type yourself or leave it on **Detect automatically
(AI)**. When AI is enabled, ReqSolve detects Ticket vs Antrag on creation and, for an Antrag,
**pre-fills "for whom" and "what"** from the request text — you always review and edit; the AI
never finalizes. See [AI assist](/using/ai-assist).

## Reply vs. internal note

At the bottom of a ticket you can write two kinds of message:

- **Reply** — goes to the requester. If a mailbox is connected, it's emailed to them and
  threaded onto the original conversation. Use this to actually answer.
- **Internal note** — visible only to your team, never sent to the requester. Use it for
  context, hand-offs, or "I checked X, it's a billing issue".

Choose the tab above the composer before you write. You can attach files to either.

::: tip
Replies require the "reply to requesters" permission; everyone with access can add internal
notes. If you can't reply, ask your admin about your [role](/admin/roles-permissions).
:::

## The status workflow

A ticket moves through statuses. The defaults are:

| Status | Meaning |
| --- | --- |
| **New** | Just arrived, nobody's started yet. |
| **In progress** | Someone is actively working it. |
| **Waiting** | Waiting on the requester (or a third party). |
| **Resolved** | Answered — counts as done. |
| **Closed** | Finished and archived. |

Change the status from the side panel. **New / In progress / Waiting** count as *open*;
**Resolved / Closed** count as *closed*. If a requester replies to a resolved ticket by email,
ReqSolve automatically **reopens** it so nothing slips through. You can also reopen manually,
unless your admin has turned that off. Depending on your workspace's settings, moving a ticket
to **Resolved** or **Closed** may ask you for a short reason first; it's saved to the ticket's
timeline.

::: info
Statuses, their colors and order are configurable, so your ReqSolve may show different names —
see [Statuses & priorities](/admin/statuses-priorities).
:::

## Priority

Set a ticket's priority (e.g. Urgent, High, Normal, Low) in the side panel. Priority drives
the SLA "due" indicator and helps you triage. ReqSolve can also
[suggest a priority with AI](/using/ai-assist#ai-priority-detection).

## Assigning & unassigning

Use the **Assignee** picker to assign the ticket to yourself or a teammate, or to clear the
assignment. The new assignee is notified (admins can suppress the notice when you assign a
ticket to yourself). If your workspace has "ticket follows the agent's team" enabled, assigning
a ticket can also route it to that agent's team.

## Transferring to another team

Use **Team** in the side panel to move a ticket to a different team — for example handing a
billing question from Support to Finance. The transfer is recorded on the timeline.

## Tags

Add free-form **tags** to group or flag tickets (e.g. `vip`, `bug`, `refund`). Type a tag and
press Enter; click the × on a tag to remove it. As you type, ReqSolve **suggests tags already in use**
on your teams' tickets, so you reuse existing ones instead of creating near-duplicates.

## Collaborators (CC)

Add **collaborators** — teammates CC'd on a ticket who should be kept in the loop without being
the assignee. They're notified of new replies and updates, just like the assignee. You can only
add colleagues who can access this ticket's team, so a collaborator never gains cross-team access.

## Mentioning a colleague

In an **internal note**, use the **@ Mention** picker to tag a colleague. They get a notification
(in-app and, if enabled, by email) — but only if they can access this ticket's team, so a mention
never reveals a ticket across teams.

## Merging tickets

If two tickets are the same issue, open one and use **Merge** (in the side panel): **pick the
target from the list** of your open tickets (no typing an ID by hand), or use **Merge in** on a
suggested related ticket to pre-select it. Because merging is irreversible, ReqSolve asks you to
**confirm** first; on confirmation the current ticket's messages and attachments move into the
target and the current one is closed with a pointer note. Requires the transfer permission.

You can also merge **from the inbox**: select two or more tickets, click **Merge** in the bulk bar,
and choose which one to keep — every other selected ticket is merged into it.

## Due dates

A ticket can have a **due date**. Leave it blank to let ReqSolve derive the target automatically
from priority (and, if your team uses them, [SLA plans](/admin/sla-business-hours)). The inbox
shows "Due in…" and flags overdue tickets.

## Attachments

Drag files into the composer or use the attachment button to add them to a reply or note.
Inbound email attachments appear on the ticket automatically. Attachments are private — only
signed-in agents can open them.

::: info
Your admin can set a maximum upload size and block certain file types — see
[General settings](/admin/general).
:::
