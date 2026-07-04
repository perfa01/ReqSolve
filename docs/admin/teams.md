# Teams

Settings → **Teams**. Teams (departments) are how you organize work — Support, Finance, IT, and
so on. Tickets are routed to a team, and agents belong to teams.

<div class="screenshot"><span><strong>Screenshot:</strong> the Teams list with colors and members.</span></div>

## Create / edit / delete

- **Create** a team with a **name** and a **color** (used as the team's dot/label throughout
  ReqSolve). Optionally set an **inbox email** (the address mail for this team is fetched from once
  email is connected) and a **manager**.
- **Edit** any of these later.
- **Delete** a team — ReqSolve won't let you delete a team that still has tickets, and **closed
  tickets count too**; transfer its tickets to another team first.

## Members

Assign agents to the team from the member list. Membership drives the sidebar team list and
features like "ticket follows the agent's team".

**Membership also defines what an agent can see** — ReqSolve is department-isolated, so an agent
only sees the tickets, knowledge, customers and audit trail of the teams they belong to. A member
can additionally be a **team admin**, which lets them manage that team's members, configuration
and mailbox (but no other team's). Team admins are currently assigned by a **System Admin**, not
on this screen. A **System Admin** manages all teams and membership. See
[Department isolation](/admin/department-isolation).

::: warning
Membership is the access boundary. Adding someone to a team grants them that team's data;
removing them revokes it. Only a System Admin or an existing admin of a team can change its
membership.
:::

## Ticket routing

- Inbound email can route to a team per mailbox (see [Email configuration](/admin/email-config)).
- [Help topics](/admin/help-topics) and [routing rules](/admin/routing-rules) can route to a team.
- Agents can transfer a ticket between teams at any time.

## Default SLA plan

A team can have a **default SLA plan**, which gives its new tickets a due date automatically.
See [SLA & business hours](/admin/sla-business-hours).
