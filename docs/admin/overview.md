# Settings & administration

Everything in this section is configured **inside ReqSolve** by an administrator. Open the
**Settings** area from the sidebar. Settings are grouped into a hub; each card opens its own
page with a "← Settings" link back.

<div class="screenshot"><span><strong>Screenshot:</strong> the Settings hub with grouped configuration cards.</span></div>

This documentation covers only the in-app settings — there is no server, environment-variable
or installation content, because configuration happens through the UI.

## What you can configure

**System**
- [General, logo & locale](/admin/general) · [Attachments](/admin/general#attachments-policy) · [Security](/admin/general#security)
- [Tickets & SLA targets](/admin/ticket-automation), [SLA & business hours](/admin/sla-business-hours)
- [Statuses & priorities](/admin/statuses-priorities) · [Channels](/admin/statuses-priorities#channels) · [Email templates](/admin/email-templates)
- [Ticket automation](/admin/ticket-automation) · [SLA escalation](/admin/escalation)

**People**
- [Teams](/admin/teams) · [Agents](/admin/agents) · [Roles & permissions](/admin/roles-permissions)
- [Users / requesters](/admin/users)

**Channels & intake**
- [Email configuration](/admin/email-config) · [Public web form](/admin/web-form)
- [Help topics](/admin/help-topics) · [Custom fields](/admin/custom-fields)

**Productivity & AI**
- [Canned responses](/admin/canned-responses) · [Knowledge base admin](/admin/knowledge-admin)
- [AI settings](/admin/ai-settings) · [AI suggestions](/admin/ai-settings#suggestion-tuning)
- [Knowledge gaps](/admin/ai-settings#knowledge-gaps) · [Knowledge usage](/admin/knowledge-admin#usage-statistics)
- [AI instructions & routing](/admin/routing-rules)

**Governance**
- [Notifications](/admin/notifications) · [Audit log](/admin/audit-log)
- [Data & privacy (GDPR)](/admin/gdpr)

## Who can see Settings

Access to Settings is controlled by the **"Access settings" permission**. By default the
**Admin** role has it and the **Agent** role does not. You can define finer-grained access with
[roles & permissions](/admin/roles-permissions). All settings changes are enforced on the
server, not just hidden in the UI.
