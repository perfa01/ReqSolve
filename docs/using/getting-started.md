# Getting started

Welcome to ReqSolve — a shared place for your team to receive, organize and answer requests,
with AI lending a hand along the way. This page gets you oriented.

## Signing in

Open ReqSolve in your browser and sign in with the email and password your administrator set up
for you. If you've forgotten your password, use **Forgot password** on the sign-in screen to
get a reset link by email.

<div class="screenshot"><span><strong>Screenshot:</strong> the ReqSolve sign-in screen.</span></div>

The very first person to open a brand-new ReqSolve creates the initial administrator account.
After that, accounts are created by an admin (see [Agents](/admin/agents)).

## What is a ticket?

A **ticket** is a single request from someone (a "requester") — for example an email asking
for help, a question routed from another department, or a submission from your web form.
Each ticket keeps the whole conversation, its status, who it's assigned to, and a timeline of
everything that happened to it.

## The layout

After signing in you land in the **Inbox**. The main areas are:

- **Sidebar (left):** your views — Dashboard, Inbox, Assigned to me, Overdue, Resolved,
  Knowledge — plus your team list, and (for admins) the Settings and "Give AI instructions" links.
- **List (middle):** the tickets in the current view, newest activity first.
- **Detail (right / main):** open a ticket to see the conversation, reply, and change its
  properties from the side panel.

<div class="screenshot"><span><strong>Screenshot:</strong> the inbox with the ticket list and a ticket open.</span></div>

## Navigating views

- **Dashboard** — a card overview of where your queue stands (see
  [Working tickets](/using/working-tickets#dashboard)).
- **Inbox** — all open tickets across the teams you can see.
- **Assigned to me** — tickets currently assigned to you.
- **Overdue** — open tickets past their due date, with a red count badge in the sidebar.
- **Resolved** — tickets that have been resolved or closed.
- **Knowledge** — your team's [knowledge base](/using/knowledge-base).

Use the **search** box at the top to find tickets, and the count badges in the sidebar to see
how much is open. As you type, a **suggestions dropdown** shows the best-matching tickets and
people — pick a ticket to jump straight to it, or a person to open the people list — and ↑/↓ + Enter
work without the mouse. Search matches **anywhere in the ticket** — the subject, ticket id,
requester, and the message body, replies and internal notes — so a word that only appears inside
the conversation still finds it. It's also **semantic**: alongside exact-text matches it finds
tickets that are *about the same thing* even when they use different words (e.g. searching
"can't log in" also surfaces a "password reset" ticket). Exact matches are listed first, then
related ones. You only ever see tickets from your own teams (search respects
[department isolation](/admin/department-isolation)).

::: info
Semantic matching uses the local embeddings service. If it isn't running, search still works as
a full-text match across the whole ticket.
:::

## Creating a ticket by hand

Most tickets arrive on their own (by email or the web form), but you can log one yourself with
**New request**: enter the requester's name and email (ReqSolve suggests people you've helped
before), pick a team, channel and priority, optionally choose a help topic, write the first
message, and add attachments. Then [work it](/using/working-tickets) like any other ticket.

## Next steps

- [Working tickets](/using/working-tickets) — replies, status, assignment and more.
- [AI assist](/using/ai-assist) — how ReqSolve helps you answer faster.
