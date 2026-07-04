# Agents

Settings → **Agents**. Agents are the people who sign in to ReqSolve and work tickets.

<div class="screenshot"><span><strong>Screenshot:</strong> the Agents table with roles and status.</span></div>

## Create an agent

Click **New agent** and enter their **name**, **email**, a starting **password**, and a
**role**. They can change their own name and password later from
[their account](/using/your-account).

## Role

Assign a **role** from the picker. Out of the box there are two:

- **Admin** — full access, including Settings.
- **Agent** — works tickets, no Settings access.

You can also create custom roles with specific permissions — see
[Roles & permissions](/admin/roles-permissions). The role chosen here determines what the
agent can do, enforced on the server.

## Enable / disable

Set an agent to **disabled** to revoke their access without deleting their account (their
sign-in sessions are ended immediately). Re-enable any time.

## Reset a password

Edit an agent and set a new password in the **reset password** field. Leave it blank to keep
their current one. Agents can also reset their own password via **Forgot password** on sign-in.

## Delete

Delete removes the account permanently. ReqSolve prevents removing or demoting the **last active
admin**, so you can't accidentally lock yourself out.
