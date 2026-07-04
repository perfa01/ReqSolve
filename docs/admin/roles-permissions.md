# Roles & permissions

Settings → **Roles & permissions**. Define exactly what each role can do with a per-permission
checkbox matrix. Permissions are enforced on the server everywhere, not just hidden in the UI.

<div class="screenshot"><span><strong>Screenshot:</strong> the permission matrix — roles as columns, permissions as rows.</span></div>

## The matrix

Each row is a permission; each column is a role. Tick a box to grant, untick to revoke. Changes
take effect right away. Permissions are grouped:

- **Tickets** — view tickets, reply to requesters, change status, assign, change priority,
  transfer to a team.
- **Knowledge** — create & edit knowledge, approve / correct knowledge.
- **Administration** — manage agents & users, access settings, **access all departments
  (System Admin)**. Ticking that last permission makes the role a System Admin with reach into
  every department — grant it sparingly.

## Default roles

- **Admin** — always has every permission (its column is locked on).
- **Agent** — a sensible working set (view, reply, status, assign, priority, transfer, manage
  knowledge) but **not** settings access.

Both are seeded defaults; you can edit the Agent role's permissions, and Admin stays full-access.

## Roles vs. department scope

Permissions decide **what actions** someone can take; **department membership** decides **which
data** they can take them on. The two combine into three effective levels:

- **System Admin** — cross-department reach: every team's data, plus department, membership and
  role management, and privacy operations. A role becomes a System Admin by holding the
  **"Access all departments (System Admin)"** permission (the built-in Admin role, which holds
  every permission, always qualifies).
- **Department Admin** — a member marked as admin of their team(s), currently assigned by a
  System Admin; manages their own team's members, config and mailbox only.
- **Agent** — a plain member; works within their team(s) only.

So a permission like "manage knowledge" only ever applies to the departments the person belongs
to. Granting permissions (editing roles) is a System-Admin action. See
[Department isolation](/admin/department-isolation) for exactly what each level sees.

## Custom roles

Add your own roles — for example a **Supervisor** with settings access, or a **Read-only**
viewer. Create the role, tick its permissions, then assign agents to it on the
[Agents](/admin/agents) screen. System roles (Admin/Agent) can't be deleted; custom ones can.

::: info
The legacy Admin/Agent label on an agent is derived from their assigned role (a role with
"Access settings" counts as admin), so existing safeguards like "can't remove the last admin"
keep working.
:::
