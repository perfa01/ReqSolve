# SLA & business hours

Settings → **SLA & business hours**. Define response/resolution targets and the working
schedules they're measured against, then assign a default plan to each team.

<div class="screenshot"><span><strong>Screenshot:</strong> SLA plans and business-hours schedules.</span></div>

## SLA plans

An **SLA plan** sets target times (in hours):

- **Response** — first-response target. New tickets get a **first-response deadline** computed
  from this (within business hours); ReqSolve records when the first agent reply actually goes out
  and shows whether it was on time. Internal notes and inbound mail don't count — only a reply
  to the requester.
- **Resolution** — resolution target. This is what gives a new ticket its **due date**.
- **Business hours** — which schedule the targets are counted within (or "calendar time / 24-7").

Create as many plans as you need (e.g. *Standard 24h*, *Priority 8h*, *Gold 4h*).

## Business hours

A **business-hours** schedule defines your working windows:

- Toggle each **day** on/off and set its **open/close** times.
- Add **holidays** as a list of dates.

Target time only counts **inside** these windows — so an 8-hour target opened late Friday lands
Monday, skipping the weekend and any holidays, and respects your timezone.

## Assigning a plan to a team

On a [team](/admin/teams), pick a **default SLA plan**. New tickets in that team then get a due
date computed from the plan and its business hours. An explicit due date set on a ticket always
wins. The simpler per-priority **SLA targets** under
[Tickets & automation](/admin/ticket-automation) act as the baseline when no plan applies.
