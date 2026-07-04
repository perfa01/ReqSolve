/**
 * Security regression tests for the two department-isolation fixes (C1, C2).
 * Run with: `npm test` (tsx --test). These exercise the pure decision functions
 * that the production paths delegate to, proving a Dept-A actor cannot reach
 * Dept-B data. No database required.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agentReachesDepartment,
  allowedRuleActions,
  cannedInScope,
  pickDeptSendingAccount,
  pickThreadTicket,
} from './dept-isolation';

const DEPT_A = 'dept-a';
const DEPT_B = 'dept-b';

// ── C1: canned-response render must not leak cross-department PII ──
// The render route gates ticket access with canAccessDepartment, whose non-admin
// core is agentReachesDepartment; the canned snippet itself is scoped via
// cannedInScope. Both must deny a Dept-A agent reaching Dept-B.

test('C1: a Dept-A agent cannot access a Dept-B ticket (render PII gate)', () => {
  const memberOfA = [DEPT_A];
  // The enumerable ticket id belongs to Dept-B → access denied → route 404s.
  assert.equal(agentReachesDepartment(memberOfA, DEPT_B), false);
  // Own department still works (behavior intact).
  assert.equal(agentReachesDepartment(memberOfA, DEPT_A), true);
  // Unscoped (null-department) data is never reachable by a plain member.
  assert.equal(agentReachesDepartment(memberOfA, null), false);
  // A member of nothing reaches nothing.
  assert.equal(agentReachesDepartment([], DEPT_A), false);
});

test('C1: a Dept-A agent cannot resolve a Dept-B canned response', () => {
  const scopeA = [DEPT_A];
  assert.equal(cannedInScope(DEPT_B, scopeA), false); // foreign snippet → null → 404
  assert.equal(cannedInScope(DEPT_A, scopeA), true); // own department works
  assert.equal(cannedInScope(null, scopeA), true); // global/shared stays visible
  assert.equal(cannedInScope(DEPT_B, 'ALL'), true); // System Admin sees all
});

// ── C2: inbound email threading must respect department isolation ──
// findThreadTicket scopes candidates to the receiving mailbox's department and
// then defers to pickThreadTicket; a foreign match must yield null so the caller
// opens a NEW ticket in the mailbox's department instead of threading/reopening.

test('C2: an email to Dept-A mailbox does not thread into a Dept-B ticket', () => {
  // Even if a candidate matched globally (guessed [REQ-N] tag / forged message-id),
  // it belongs to Dept-B → no thread → caller creates a new Dept-A ticket.
  assert.equal(pickThreadTicket([{ id: 'REQ-50', departmentId: DEPT_B }], DEPT_A), null);
});

test('C2: an email still threads into a same-department ticket (behavior intact)', () => {
  assert.equal(pickThreadTicket([{ id: 'REQ-7', departmentId: DEPT_A }], DEPT_A), 'REQ-7');
});

test('C2: a null-department mailbox only threads into null-department tickets', () => {
  assert.equal(pickThreadTicket([{ id: 'REQ-9', departmentId: null }], null), 'REQ-9');
  assert.equal(pickThreadTicket([{ id: 'REQ-9', departmentId: DEPT_B }], null), null);
});

// ── M1: KB-entry attachment download must respect department isolation ──
// The download route gates KB-linked files with canAccessDepartment against the
// entry's department (null = global) — the same non-admin core as above.
test('M1: a Dept-A agent cannot download a Dept-B KB entry’s attachment', () => {
  assert.equal(agentReachesDepartment([DEPT_A], DEPT_B), false); // foreign KB file → 404
  assert.equal(agentReachesDepartment([DEPT_A], DEPT_A), true); // own department works
});

// ── M10: an outbound reply must not leave through another department's mailbox ──
const A = { id: 'mbx-a', departmentId: DEPT_A };
const B = { id: 'mbx-b', departmentId: DEPT_B };
const GLOBAL = { id: 'mbx-g', departmentId: null };

test('M10: fallback never picks another department’s mailbox', () => {
  // Only a Dept-B mailbox is active; a Dept-A ticket must NOT fall back to it.
  assert.equal(pickDeptSendingAccount([B], DEPT_A), null);
  // A global (shared) mailbox is an acceptable fallback.
  assert.equal(pickDeptSendingAccount([B, GLOBAL], DEPT_A)?.id, 'mbx-g');
  // The ticket's own department mailbox is preferred over a global one.
  assert.equal(pickDeptSendingAccount([GLOBAL, A], DEPT_A)?.id, 'mbx-a');
  // No eligible mailbox at all → null (caller fails clearly, doesn't leak).
  assert.equal(pickDeptSendingAccount([], DEPT_A), null);
});

// ── M11: a manual rules re-run can't perform actions the agent lacks ──
test('M11: rule actions are gated by the agent’s own permissions', () => {
  // An agent with no ticket permissions may still tag, but not assign/transfer/priority.
  const none = allowedRuleActions(() => false);
  assert.deepEqual([...none].sort(), ['tag']);
  // A wildcard / fully-permissioned agent may do everything.
  const all = allowedRuleActions(() => true);
  assert.deepEqual([...all].sort(), ['assign', 'department', 'priority', 'tag']);
  // Per-permission: only the granted action types are allowed.
  const onlyAssign = allowedRuleActions((p) => p === 'tickets.assign');
  assert.equal(onlyAssign.has('assign'), true);
  assert.equal(onlyAssign.has('department'), false);
  assert.equal(onlyAssign.has('priority'), false);
});
