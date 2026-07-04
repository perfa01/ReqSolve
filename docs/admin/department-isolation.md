# Department isolation

ReqSolve is **one system that is internally multi-tenant**: each team (department) only sees and
works with its own data. An IT agent never sees HR's tickets, knowledge, customers or audit
trail, and vice-versa — unless someone is explicitly given cross-department access.

::: info Enforced on the server
Isolation is enforced in the backend on every data path, not just hidden in the UI. Even a
hand-crafted API request only ever returns data from departments the caller belongs to.
:::

## The three role levels

| Role | Who they are | What they can see / do |
| --- | --- | --- |
| **System Admin** | Someone whose role holds the **"Access all departments (System Admin)"** permission — a separate checkbox from "Access settings" in [Roles & permissions](/admin/roles-permissions) (the built-in Admin role always holds it). | Everything, across **all** departments: all tickets, knowledge, requesters, audit, config. Manages departments, membership, roles, and global configuration. The only role that can run GDPR export/erasure and delete a requester. |
| **Department Admin** | A member who is marked as an **admin of their team** (currently assigned by a System Admin, not on the [Teams](/admin/teams) screen). | Everything **within their own department(s)** — and may manage that department's members, configuration, and mailbox. Cannot see or manage other departments. |
| **Agent** | A plain member of one or more teams. | Tickets, knowledge, requesters, etc. **within their team(s)** only. No management powers. |

A person can belong to several departments; their access is the **union** of those departments.
"System Admin" is about *cross-department reach*; "Department Admin" is about *managing one
department* — they're independent (you can be either, both, or neither).

## What is department-scoped

Every customer-facing data path respects the boundary:

- **Tickets** — list, search, detail, export, and all mutations are limited to your departments.
  A direct link to another department's ticket returns "not found".
- **Knowledge base & AI suggestions** — you only ever see, search, and retrieve knowledge from
  your departments. AI solution suggestions on a ticket draw **only** from that ticket's
  department (see [AI assist](/using/ai-assist) and [Knowledge base](/using/knowledge-base)).
- **Requesters (customers)** — you see a requester only if they have a ticket in one of your
  departments, and their ticket count reflects only those tickets.
- **Audit log** — shows only events for tickets in your departments.
- **Notifications** — you're not shown notifications about a ticket you can no longer access
  (for example after it's transferred away).
- **Configuration** — statuses, help topics, canned responses and mailboxes can be **global**
  (shared, set up by a System Admin) or **department-specific**. You see global config plus your
  own departments'.
- **Dashboard counts** reflect only your departments' tickets.

## How data crosses departments

The one deliberate bridge is a **transfer**: moving a ticket to another team hands over
visibility — the originating team loses access and the receiving team gains it, and the transfer
is recorded in the audit trail. There is no other way for one department's data to appear in
another.

## Managing membership & configuration

- **System Admin** creates and deletes departments and sets who belongs to each team on the
  [Teams](/admin/teams) screen, and assigns each team's admins; manages
  [roles](/admin/roles-permissions) and any global configuration.
- **Department Admin** manages their own team's members, configuration (statuses, help topics,
  canned responses) and mailbox — but only for departments they administer.
- Creating or editing a piece of **global** (shared) configuration is reserved for System Admins.

## Privacy operations

GDPR **data export** and **erasure/anonymization**, and **deleting a requester**, span a
person's records across *all* departments. Because of that they are **System Admin only** — a
Department Admin cannot reach data outside their departments this way. See
[Data & privacy (GDPR)](/admin/gdpr).
