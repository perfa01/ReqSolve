/** Routing-rule engine: storage, name/department resolution, and automation. Server-only. */

import 'server-only';
import { and, asc, eq, sql } from 'drizzle-orm';
import { db } from './db';
import { departments, routingRules, ticketEvents, tickets, users } from './db/schema';
import { classifyRules, detectPriority } from './ai';
import { getAISettings } from './settings';
import { notify } from './notifications';
import { defaultPriorityKey, priorityKeys } from './priorities';
import type { RequestPriority } from './types';

const PRIORITIES: RequestPriority[] = ['urgent', 'high', 'normal', 'low'];

/** A rule's structured trigger: matches on keywords and/or arrival channels. */
export interface RuleConditions {
  keywords: string[];
  channels: string[];
}

/** A resolved action stored on a rule (ids already looked up). */
export type RuleAction =
  | { type: 'assign'; userId: string; label: string }
  | { type: 'department'; departmentId: string; label: string }
  | { type: 'priority'; priority: RequestPriority; label: string }
  | { type: 'tag'; tag: string; label: string };

/** What the AI returns before resolution (names, not ids). */
export interface RawRule {
  name: string;
  when: string;
  conditions: RuleConditions;
  actions: Array<
    | { type: 'assign'; assignee: string }
    | { type: 'department'; department: string }
    | { type: 'priority'; priority: string }
    | { type: 'tag'; tag: string }
  >;
}

/** A fully-resolved rule (ids looked up) for preview before saving. */
export interface ResolvedRulePreview {
  name: string;
  when: string;
  /** Human description of the actual matching conditions (what triggers the rule). */
  matches: string;
  conditions: RuleConditions;
  actions: RuleAction[];
  then: string[];
  departmentName: string | null;
  warnings: string[];
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Describes what a rule matches on, from its structured conditions. */
export function describeConditions(c: RuleConditions): string {
  const parts: string[] = [];
  if (c?.keywords?.length) parts.push(`mentions ${c.keywords.slice(0, 8).join(', ')}`);
  if (c?.channels?.length) parts.push(`arrives via ${c.channels.join(' or ')}`);
  if (parts.length === 0) return 'Any new ticket';
  return cap(parts.join(' or '));
}

/** Resolves AI-provided names (assignee, department) to real ids; collects warnings. */
export async function resolveRule(raw: RawRule): Promise<ResolvedRulePreview> {
  const userRows = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.isActive, true));
  const deptRows = await db.select({ id: departments.id, name: departments.name }).from(departments);

  const findUser = (q: string) => {
    const ql = q.trim().toLowerCase();
    return (
      userRows.find((u) => u.name.toLowerCase() === ql) ||
      userRows.find((u) => u.name.toLowerCase().split(/\s+/)[0] === ql) ||
      userRows.find((u) => u.name.toLowerCase().includes(ql))
    );
  };
  const findDept = (q: string) => {
    const ql = q.trim().toLowerCase();
    return deptRows.find((d) => d.name.toLowerCase() === ql) || deptRows.find((d) => d.name.toLowerCase().includes(ql));
  };

  const actions: RuleAction[] = [];
  const then: string[] = [];
  const warnings: string[] = [];
  let departmentName: string | null = null;

  for (const a of raw.actions ?? []) {
    if (a.type === 'assign') {
      const u = findUser(a.assignee);
      if (u) {
        actions.push({ type: 'assign', userId: u.id, label: `Assign to ${u.name}` });
        then.push(`Assign to ${u.name}`);
      } else {
        warnings.push(`No active user matching “${a.assignee}” — assignment skipped.`);
      }
    } else if (a.type === 'department') {
      const d = findDept(a.department);
      if (d) {
        actions.push({ type: 'department', departmentId: d.id, label: `Route to ${d.name}` });
        then.push(`Route to ${d.name}`);
        departmentName = d.name;
      } else {
        warnings.push(`No team matching “${a.department}” — routing skipped.`);
      }
    } else if (a.type === 'priority') {
      const p = a.priority.toLowerCase();
      if (PRIORITIES.includes(p as RequestPriority)) {
        actions.push({ type: 'priority', priority: p as RequestPriority, label: `Set priority to ${cap(p)}` });
        then.push(`Set priority to ${cap(p)}`);
      }
    } else if (a.type === 'tag' && a.tag?.trim()) {
      actions.push({ type: 'tag', tag: a.tag.trim(), label: `Add tag “${a.tag.trim()}”` });
      then.push(`Add tag “${a.tag.trim()}”`);
    }
  }

  const conditions = raw.conditions ?? { keywords: [], channels: [] };
  return {
    name: raw.name || 'Routing rule',
    when: raw.when || '',
    matches: describeConditions(conditions),
    conditions,
    actions,
    then,
    departmentName,
    warnings,
  };
}

/* ── Storage ── */
/** A stored rule shaped for the overview/edit UI (actions unpacked to targets). */
export interface ClientRule {
  id: string;
  name: string;
  when: string;
  matches: string;
  then: string[];
  enabled: boolean;
  departmentName: string | null;
  /** Structured trigger + action targets, so the rule can be edited in a form
   *  (not just created via the chat). */
  conditions: RuleConditions;
  assignUserId: string | null;
  departmentId: string | null;
  priority: string | null;
  tags: string[];
}

function toClient(r: typeof routingRules.$inferSelect): ClientRule {
  const acts = ((r.actions as RuleAction[]) ?? []);
  const assign = acts.find((a): a is Extract<RuleAction, { type: 'assign' }> => a.type === 'assign');
  const dept = acts.find((a): a is Extract<RuleAction, { type: 'department' }> => a.type === 'department');
  const prio = acts.find((a): a is Extract<RuleAction, { type: 'priority' }> => a.type === 'priority');
  const tags = acts.filter((a): a is Extract<RuleAction, { type: 'tag' }> => a.type === 'tag').map((a) => a.tag);
  return {
    id: r.id,
    name: r.name,
    when: r.whenText ?? '',
    matches: describeConditions((r.conditions as RuleConditions) ?? { keywords: [], channels: [] }),
    then: (r.thenText as string[]) ?? [],
    enabled: r.enabled,
    departmentName: r.departmentName,
    conditions: (r.conditions as RuleConditions) ?? { keywords: [], channels: [] },
    assignUserId: assign?.userId ?? null,
    departmentId: dept?.departmentId ?? null,
    priority: prio?.priority ?? null,
    tags,
  };
}

/** Builds resolved actions (ids → labels) from structured form selections, for
 *  the edit form. Mirrors resolveRule but takes ids the admin picked directly. */
async function buildActionsFromTargets(targets: {
  assignUserId?: string | null;
  departmentId?: string | null;
  priority?: string | null;
  tags?: string[];
}): Promise<{ actions: RuleAction[]; then: string[]; departmentName: string | null }> {
  const actions: RuleAction[] = [];
  const then: string[] = [];
  let departmentName: string | null = null;

  if (targets.assignUserId) {
    const [u] = await db.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, targets.assignUserId));
    if (u) {
      actions.push({ type: 'assign', userId: u.id, label: `Assign to ${u.name}` });
      then.push(`Assign to ${u.name}`);
    }
  }
  if (targets.departmentId) {
    const [d] = await db.select({ id: departments.id, name: departments.name }).from(departments).where(eq(departments.id, targets.departmentId));
    if (d) {
      actions.push({ type: 'department', departmentId: d.id, label: `Route to ${d.name}` });
      then.push(`Route to ${d.name}`);
      departmentName = d.name;
    }
  }
  if (targets.priority) {
    const p = targets.priority.toLowerCase();
    const validKeys = await priorityKeys();
    if (validKeys.includes(p)) {
      actions.push({ type: 'priority', priority: p as RequestPriority, label: `Set priority to ${cap(p)}` });
      then.push(`Set priority to ${cap(p)}`);
    }
  }
  for (const raw of targets.tags ?? []) {
    const tag = String(raw).trim();
    if (tag) {
      actions.push({ type: 'tag', tag, label: `Add tag “${tag}”` });
      then.push(`Add tag “${tag}”`);
    }
  }
  return { actions, then, departmentName };
}

/** Full edit of a rule from the overview form: name, trigger and actions are all
 *  rebuilt from the admin's structured selections. Returns null if not found, or
 *  throws-free; the route validates that at least one action results. */
export async function updateRule(
  id: string,
  input: {
    name: string;
    when: string;
    keywords: string[];
    channels: string[];
    enabled: boolean;
    assignUserId: string | null;
    departmentId: string | null;
    priority: string | null;
    tags: string[];
  },
): Promise<ClientRule | null> {
  const [existing] = await db.select().from(routingRules).where(eq(routingRules.id, id));
  if (!existing) return null;
  const { actions, then, departmentName } = await buildActionsFromTargets(input);
  const conditions: RuleConditions = {
    keywords: (input.keywords ?? []).map((k) => String(k).trim().toLowerCase()).filter(Boolean),
    channels: (input.channels ?? []).map((c) => String(c).trim()).filter(Boolean),
  };
  const [row] = await db
    .update(routingRules)
    .set({
      name: input.name.trim() || 'Routing rule',
      whenText: input.when,
      thenText: then,
      conditions,
      actions,
      departmentName,
      enabled: input.enabled,
      updatedAt: new Date(),
    })
    .where(eq(routingRules.id, id))
    .returning();
  return row ? toClient(row) : null;
}

/** All rules in evaluation (position) order. */
export async function listRules(): Promise<ClientRule[]> {
  const rows = await db.select().from(routingRules).orderBy(asc(routingRules.position));
  return rows.map(toClient);
}

/** Persists a new rule (already resolved) at the end of the order, enabled. */
export async function createRule(input: {
  name: string;
  when: string;
  conditions: RuleConditions;
  actions: RuleAction[];
  then: string[];
  departmentName: string | null;
  source?: 'chat' | 'manual';
  createdBy?: string | null;
}): Promise<ClientRule> {
  const [{ value: maxPos }] = await db
    .select({ value: sql<number>`coalesce(max(${routingRules.position}), -1)` })
    .from(routingRules);
  const [row] = await db
    .insert(routingRules)
    .values({
      name: input.name,
      whenText: input.when,
      thenText: input.then,
      conditions: input.conditions,
      actions: input.actions,
      departmentName: input.departmentName,
      enabled: true,
      source: input.source ?? 'chat',
      confirmed: true,
      createdBy: input.createdBy ?? null,
      position: Number(maxPos) + 1,
    })
    .returning();
  return toClient(row);
}

/** Permanently removes a rule. */
export async function deleteRule(id: string): Promise<boolean> {
  const rows = await db.delete(routingRules).where(eq(routingRules.id, id)).returning({ id: routingRules.id });
  return rows.length > 0;
}

/** Toggles a rule on/off without otherwise changing it. */
export async function setRuleEnabled(id: string, enabled: boolean): Promise<ClientRule | null> {
  const [row] = await db.update(routingRules).set({ enabled }).where(eq(routingRules.id, id)).returning();
  return row ? toClient(row) : null;
}

/* ── Automation: applied when a ticket is created ── */
function ruleMatches(conditions: RuleConditions, text: string, channel: string): boolean {
  const kws = conditions?.keywords ?? [];
  const chs = (conditions?.channels ?? []).map((c) => c.toLowerCase());
  if (kws.length === 0 && chs.length === 0) return true; // catch-all
  const kwMatch = kws.some((k) => text.includes(String(k).toLowerCase()));
  const chMatch = chs.includes(channel.toLowerCase());
  return kwMatch || chMatch;
}

/** Action types a rule can perform; used to gate a manual re-run by permission. */
export type RuleActionType = RuleAction['type'];

/**
 * Evaluates enabled rules against a new ticket and applies the first action of
 * each type (assign / department / priority / tags). Falls back to AI priority
 * detection when no rule set a priority. Records a single "routed" event.
 * Never throws into the caller — automation must not break ticket creation.
 *
 * `opts.allowedActions`, when given, restricts which action TYPES may be
 * applied. System-initiated runs (ticket creation, inbound email, web form)
 * omit it and apply everything; a manual re-run triggered by an agent passes
 * the agent's own permitted actions, so the re-run can't perform an
 * assign / transfer / priority change the agent couldn't do by hand. (M11)
 */
export async function applyAutomation(
  ticketId: string,
  opts?: { allowedActions?: Set<RuleActionType> },
): Promise<void> {
  const mayApply = (type: RuleActionType) => !opts?.allowedActions || opts.allowedActions.has(type);
  try {
    const [ticket] = await db.select().from(tickets).where(eq(tickets.id, ticketId));
    if (!ticket) return;
    const [created] = await db
      .select({ body: ticketEvents.body })
      .from(ticketEvents)
      .where(and(eq(ticketEvents.ticketId, ticketId), eq(ticketEvents.kind, 'created')))
      .limit(1);
    const opening = created?.body ?? '';
    const text = `${ticket.subject} ${opening}`.toLowerCase();

    const rules = await db.select().from(routingRules).where(eq(routingRules.enabled, true)).orderBy(asc(routingRules.position));

    // Decide which rules apply. With a key, the model matches by MEANING (so
    // "broken notebook key" counts as hardware); otherwise fall back to keywords.
    let matchedIds: Set<string> | null = null;
    const ai = await getAISettings();
    if (ai.apiKey && ai.features.routing && rules.length > 0) {
      const res = await classifyRules(
        { subject: ticket.subject, body: opening, channel: ticket.channel },
        rules.map((r) => ({ id: r.id, description: r.whenText || r.name })),
      );
      if (res.ok) matchedIds = new Set(res.data.ruleIds);
    }

    const ruleApplies = (rule: (typeof rules)[number]) =>
      matchedIds ? matchedIds.has(rule.id) : ruleMatches(rule.conditions as RuleConditions, text, ticket.channel);

    const applied: string[] = [];
    const set: Partial<typeof tickets.$inferInsert> = {};
    let tagsAcc = ((ticket.tags as string[]) ?? []).slice();
    let didDept = false;
    let didAssign = false;
    let didPriority = false;

    // Only apply (and log) actions that actually change the ticket, so re-running
    // automation on an already-routed ticket doesn't create duplicate events.
    for (const rule of rules) {
      if (!ruleApplies(rule)) continue;
      for (const a of (rule.actions as RuleAction[]) ?? []) {
        // Skip any action type the caller isn't permitted to perform (M11).
        if (!mayApply(a.type)) continue;
        if (a.type === 'department' && !didDept) {
          didDept = true;
          if (ticket.departmentId !== a.departmentId) {
            set.departmentId = a.departmentId;
            applied.push(a.label);
          }
        } else if (a.type === 'assign' && !didAssign) {
          didAssign = true;
          if (ticket.assigneeId !== a.userId) {
            set.assigneeId = a.userId;
            applied.push(a.label);
          }
        } else if (a.type === 'priority' && !didPriority) {
          didPriority = true;
          if (ticket.priority !== a.priority) {
            set.priority = a.priority;
            applied.push(a.label);
          }
        } else if (a.type === 'tag' && !tagsAcc.includes(a.tag)) {
          tagsAcc.push(a.tag);
          applied.push(a.label);
        }
      }
    }

    // If a rule assigned an agent but didn't set a team, the ticket inherits the
    // agent's team (assignment implies the team is responsible). Only do this
    // implicit transfer when transfers are permitted for this run (M11).
    if (set.assigneeId && set.departmentId === undefined && mayApply('department')) {
      const [u] = await db.select({ deptId: users.departmentId }).from(users).where(eq(users.id, set.assigneeId));
      if (u?.deptId && u.deptId !== ticket.departmentId) {
        set.departmentId = u.deptId;
        const [d] = await db.select({ name: departments.name }).from(departments).where(eq(departments.id, u.deptId));
        applied.push(`Route to ${d?.name ?? 'the agent’s team'}`);
      }
    }

    // AI priority detection — only when no rule set a priority and the ticket is
    // still at the default, so an explicitly chosen priority is kept. The detected
    // key must be one of the configured priorities.
    const defPriority = await defaultPriorityKey();
    if (!didPriority && mayApply('priority') && ticket.priority === defPriority) {
      const ai = await getAISettings();
      if (ai.apiKey && ai.features.priority) {
        const res = await detectPriority(ticket.subject, opening);
        const validKeys = await priorityKeys();
        if (res.ok && res.data.priority !== defPriority && validKeys.includes(res.data.priority)) {
          set.priority = res.data.priority;
          applied.push(`Set priority to ${cap(res.data.priority)} (AI: ${res.data.reason})`);
        }
      }
    }

    if (applied.length === 0) return;
    if (tagsAcc.length !== ((ticket.tags as string[]) ?? []).length) set.tags = tagsAcc;
    set.updatedAt = new Date();
    await db.update(tickets).set(set).where(eq(tickets.id, ticketId));
    await db.insert(ticketEvents).values({
      ticketId,
      kind: 'routed',
      actorId: null,
      actorName: 'ReqSolve',
      body: `Automation applied: ${applied.join(', ')}.`,
    });

    // Notify an agent a rule just assigned this ticket to.
    if (typeof set.assigneeId === 'string') {
      await notify(
        set.assigneeId,
        'assigned',
        {
          ticketId,
          title: `Assigned to you: ${ticket.subject} (${ticketId})`,
          body: `A routing rule assigned ${ticketId} to you.`,
          i18n: { titleKey: 'item.assigned.title', bodyKey: 'item.assignedByRule.body', params: { subject: ticket.subject, ref: ticketId } },
        },
        { email: true },
      );
    }
  } catch (err) {
    console.error('[reqsolve] automation failed for', ticketId, err);
  }
}
