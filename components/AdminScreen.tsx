'use client';

/**
 * AdminScreen — routing-rules manager.
 *
 * Lists existing routing rules (filterable by which agent/team they target),
 * supports a structured edit/enable/delete flow, and offers a transient,
 * AI-assisted "add rule" chat that turns natural language into a rule preview
 * (via /api/ai/parse-rule) before saving it through /api/rules.
 */

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Input, Textarea } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/lib/session';
import { useSystemSettings } from '@/lib/settings/client';
import type { RoutingRule } from '@/lib/types';

/** A resolved preview returned by /api/ai/parse-rule (used only in the chat). */
interface RulePreview {
  name: string;
  when: string;
  matches: string;
  then: string[];
  conditions: unknown;
  actions: unknown[];
  departmentName: string | null;
  warnings: string[];
}

/** One bubble in the (transient, local) add-rule chat. */
interface ChatMsg {
  id: string;
  from: 'system' | 'admin' | 'reqsolve';
  body: string;
  rule?: { when: string; then: string[] };
}

/** The edit form's working state (comma-strings for free-text list fields). */
interface EditState {
  id: string;
  name: string;
  when: string;
  keywords: string;
  channels: string[];
  assignUserId: string;
  departmentId: string;
  priority: string;
  tags: string;
  enabled: boolean;
}

/** Chat-embedded preview of a parsed rule (when/then) with a save/confirm affordance. */
function RuleCard({ rule, confirmed, onConfirm }: { rule: { when: string; then: string[] }; confirmed: boolean; onConfirm: () => void }) {
  const t = useTranslations('adminHub');
  return (
    <div className="rule-card">
      <div className="rule-card__row">
        <span className="rule-card__key rule-card__key--when">{t('ruleWhen')}</span>
        <span className="rule-card__val">{rule.when}</span>
      </div>
      <div className="rule-card__row">
        <span className="rule-card__key rule-card__key--then">{t('ruleThen')}</span>
        <span className="rule-card__val">
          {rule.then.length === 0 ? (
            <span className="rule-pill">{t('noActionsUnderstood')}</span>
          ) : (
            rule.then.map((action, i) => (
              <span className="rule-pill" key={i}>
                <Icon n="corner-down-right" size={13} />
                {action}
              </span>
            ))
          )}
        </span>
      </div>
      {!confirmed ? (
        <div className="rule-card__foot">
          <Button variant="brass" size="sm" leadingIcon={<Icon n="check" size={16} />} onClick={onConfirm} disabled={rule.then.length === 0}>
            {t('saveRule')}
          </Button>
        </div>
      ) : (
        <div className="rule-card__foot" style={{ alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, font: 'var(--type-label)', color: 'var(--success-fg)' }}>
            <Icon n="check-circle-2" size={16} /> {t('ruleActive')}
          </span>
        </div>
      )}
    </div>
  );
}

/** Renders one chat bubble (system/admin/reqsolve), embedding a RuleCard when the message carries a parsed rule. */
function Message({ m, confirmed, onConfirm, adminName, adminAvatar }: { m: ChatMsg; confirmed: boolean; onConfirm: () => void; adminName: string; adminAvatar?: string | null }) {
  if (m.from === 'system') {
    return (
      <div className="msg msg--system">
        <div className="msg__bubble">{m.body}</div>
      </div>
    );
  }
  const isAdmin = m.from === 'admin';
  return (
    <div className={'msg msg--' + m.from}>
      <div className="msg__avatar">
        {isAdmin ? <Avatar name={adminName} src={adminAvatar ?? undefined} size="sm" /> : <span className="reqsolve-badge-av"><Icon n="sparkles" size={16} /></span>}
      </div>
      <div>
        <div className="msg__bubble">{m.body}</div>
        {m.rule && <RuleCard rule={m.rule} confirmed={confirmed} onConfirm={onConfirm} />}
      </div>
    </div>
  );
}

/** Routing-rules manager screen; see file header. */
export function AdminScreen() {
  const t = useTranslations('adminHub');
  const tc = useTranslations('common');
  const { user, departments, activeUsers } = useSession();
  const { priorities, channels } = useSystemSettings();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [rules, setRules] = useState<RoutingRule[]>([]);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  // Filter the overview by which agent/team a rule routes to ('' = all,
  // else 'team:<id>' or 'user:<id>').
  const [filter, setFilter] = useState('');

  // The add-rule chat is transient and local — no history is kept or shown on
  // the overview; it resets every time the dialog opens.
  const [chatOpen, setChatOpen] = useState(false);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const previews = useRef<Record<string, RulePreview>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const newId = () => `m${++seq.current}`;

  const deptColorByName = (name: string | null) =>
    (name && departments.find((d) => d.name === name)?.color) || 'var(--neutral-400)';

  async function refreshRules() {
    const res = await fetch('/api/rules', { cache: 'no-store' });
    if (res.ok) setRules((await res.json()).rules as RoutingRule[]);
  }
  useEffect(() => {
    refreshRules();
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [chat]);

  function openChat() {
    setChat([]);
    setDraft('');
    setConfirmed([]);
    previews.current = {};
    setChatOpen(true);
  }

  // Send the admin's free-text to the AI parser; keep the resolved preview in a
  // ref (keyed by message id) so it can be confirmed/saved later.
  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setChat((c) => [...c, { id: newId(), from: 'admin', body: text }]);
    setDraft('');
    setSending(true);
    try {
      const res = await fetch('/api/ai/parse-rule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (data.ok && data.preview) {
        const p = data.preview as RulePreview;
        const id = newId();
        previews.current[id] = p;
        setChat((c) => [
          ...c,
          {
            id,
            from: 'reqsolve',
            body: p.warnings.length ? t('understoodWithNote', { note: p.warnings.join(' ') }) : t('understoodRule'),
            rule: { when: p.when || p.matches, then: p.then },
          },
        ]);
      } else if (data.reason === 'not_configured') {
        setChat((c) => [...c, { id: newId(), from: 'reqsolve', body: t('aiNotEnabled') }]);
      } else {
        setChat((c) => [...c, { id: newId(), from: 'reqsolve', body: data.message || t('couldNotParse') }]);
      }
    } catch {
      setChat((c) => [...c, { id: newId(), from: 'reqsolve', body: t('aiServiceError') }]);
    } finally {
      setSending(false);
    }
  }

  async function confirmRule(m: ChatMsg) {
    const preview = previews.current[m.id];
    if (confirmed.includes(m.id) || !preview) return;
    const res = await fetch('/api/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preview),
    });
    if (res.ok) {
      setConfirmed((c) => [...c, m.id]);
      await refreshRules();
      toast(t('ruleSavedToast'), 'success');
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error || t('couldNotSaveRule'), 'error');
    }
  }

  function openEdit(rule: RoutingRule) {
    setEdit({
      id: rule.id,
      name: rule.name,
      when: rule.when,
      keywords: (rule.conditions?.keywords ?? []).join(', '),
      channels: rule.conditions?.channels ?? [],
      assignUserId: rule.assignUserId ?? '',
      departmentId: rule.departmentId ?? '',
      priority: rule.priority ?? '',
      tags: (rule.tags ?? []).join(', '),
      enabled: rule.enabled,
    });
  }

  const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);
  const editHasAction = !!edit && (!!edit.assignUserId || !!edit.departmentId || !!edit.priority || !!edit.tags.trim());

  async function saveEdit() {
    if (!edit || !editHasAction) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/rules/${edit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: edit.name,
          when: edit.when,
          keywords: splitList(edit.keywords),
          channels: edit.channels,
          assignUserId: edit.assignUserId || null,
          departmentId: edit.departmentId || null,
          priority: edit.priority || null,
          tags: splitList(edit.tags),
          enabled: edit.enabled,
        }),
      });
      if (res.ok) {
        await refreshRules();
        setEdit(null);
        toast(t('ruleUpdatedToast'), 'success');
      } else {
        const d = await res.json().catch(() => ({}));
        toast(d.error || t('couldNotSaveRule'), 'error');
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function toggleRule(rule: RoutingRule) {
    await fetch(`/api/rules/${rule.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    refreshRules();
  }

  async function removeRule(rule: RoutingRule) {
    const ok = await confirm({ title: t('deleteRuleTitle'), message: t('deleteRuleMessage', { name: rule.name }), confirmLabel: t('deleteRuleConfirm'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/rules/${rule.id}`, { method: 'DELETE' });
    if (res.ok) {
      refreshRules();
      toast(t('ruleDeletedToast'), 'success');
    }
  }

  const priorityOptions = [{ value: '', label: t('none') }, ...priorities.map((p) => ({ value: p.key, label: p.label }))];
  const userOptions = [{ value: '', label: t('none') }, ...activeUsers.map((u) => ({ value: u.id, label: u.name }))];
  const teamOptions = [{ value: '', label: t('none') }, ...departments.map((d) => ({ value: d.id, label: d.name }))];

  // Build the "routes to" filter from the agents/teams that rules actually
  // target, so it stays relevant (and lets you see each one's rules at a glance).
  const userName = (id: string) => activeUsers.find((u) => u.id === id)?.name ?? id;
  const deptName = (id: string) => departments.find((d) => d.id === id)?.name ?? id;
  const teamTargets = [...new Set(rules.map((r) => r.departmentId).filter((x): x is string => !!x))];
  const userTargets = [...new Set(rules.map((r) => r.assignUserId).filter((x): x is string => !!x))];
  const filtered = rules.filter((r) => {
    if (!filter) return true;
    const [kind, id] = filter.split(':');
    return kind === 'team' ? r.departmentId === id : r.assignUserId === id;
  });

  return (
    <div className="queue">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('overviewTitle')}</h2>
          <p className="users__sub">{t('overviewSubtitle')}</p>
        </div>
        <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={openChat}>
          {t('addRule')}
        </Button>
      </div>

      {rules.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon empty-state__icon--ai">
            <Icon n="sparkles" size={26} />
          </span>
          <div className="empty-state__title">{t('noRulesTitle')}</div>
          <p className="empty-state__text">{t('noRulesText')}</p>
          <button className="chip chip--active" onClick={openChat}>
            <Icon n="plus" size={16} /> {t('addRule')}
          </button>
        </div>
      ) : (
        <>
          {(teamTargets.length > 0 || userTargets.length > 0) && (
            <div className="queue__toolbar">
              <div style={{ maxWidth: 320, width: '100%' }}>
                <Select label={t('filterRoutesTo')} value={filter} onChange={(e) => setFilter(e.target.value)}>
                  <option value="">{t('filterAll')}</option>
                  {teamTargets.length > 0 && (
                    <optgroup label={t('groupTeams')}>
                      {teamTargets.map((id) => (
                        <option key={`team:${id}`} value={`team:${id}`}>{deptName(id)}</option>
                      ))}
                    </optgroup>
                  )}
                  {userTargets.length > 0 && (
                    <optgroup label={t('groupAgents')}>
                      {userTargets.map((id) => (
                        <option key={`user:${id}`} value={`user:${id}`}>{userName(id)}</option>
                      ))}
                    </optgroup>
                  )}
                </Select>
              </div>
            </div>
          )}
          {filtered.length === 0 ? (
            <p className="settings-hint" style={{ padding: '24px 4px' }}>{t('noRulesForFilter')}</p>
          ) : (
          <div className="kb-grid">
          {filtered.map((rule) => (
            <div className="kb-card" key={rule.id} onClick={() => openEdit(rule)} style={rule.enabled ? undefined : { opacity: 0.6 }}>
              <div className="kb-card__top">
                <span className="active-rule__dept" style={{ minWidth: 0 }}>
                  <span className="dept-dot" style={{ margin: 0, background: deptColorByName(rule.departmentName) }} />
                  {rule.name}
                </span>
                <span className="kb-card__actions" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button role="switch" aria-checked={rule.enabled} aria-label={t('enabledLabel')} className={'switch switch--sm' + (rule.enabled ? ' switch--on' : '')} onClick={() => toggleRule(rule)}>
                    <span className="switch__knob" />
                  </button>
                  <IconButton label={t('deleteRuleLabel')} size="sm" onClick={() => removeRule(rule)}>
                    <Icon n="trash-2" size={15} />
                  </IconButton>
                </span>
              </div>
              <div className="kb-card__title" style={{ marginTop: 8 }}>{rule.when || rule.matches}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
                {rule.then.length === 0 ? (
                  <span className="rule-pill">{t('noActionsUnderstood')}</span>
                ) : (
                  rule.then.map((action, i) => (
                    <span className="rule-pill" key={i}>{action}</span>
                  ))
                )}
              </div>
              {!rule.enabled && <div className="kb-card__meta" style={{ margin: '8px 0 0' }}>{t('ruleDisabled')}</div>}
            </div>
          ))}
          </div>
          )}
        </>
      )}

      {/* Add rule — transient chat (no history kept). */}
      <Modal open={chatOpen} title={t('addRule')} onClose={() => setChatOpen(false)} width={640} footer={<Button variant="ghost" size="sm" onClick={() => setChatOpen(false)}>{t('done')}</Button>}>
        <div className="admin__chat admin__chat--modal">
          <div className="admin__scroll" ref={scrollRef} style={{ maxHeight: 380 }}>
            <div className="admin__intro">
              <h2>{t('introTitle')}</h2>
              <p>{t('introBody')}</p>
            </div>
            {chat.map((m) => (
              <Message key={m.id} m={m} confirmed={confirmed.includes(m.id)} onConfirm={() => confirmRule(m)} adminName={user.name} adminAvatar={user.avatar ?? undefined} />
            ))}
          </div>
          <div className="admin__composer" style={{ marginTop: 12 }}>
            <div className="composer-box">
              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder={t('composerPlaceholder')}
              />
              <Button variant="primary" size="sm" onClick={send} loading={sending} trailingIcon={<Icon n="send" size={16} />}>
                {t('send')}
              </Button>
            </div>
            <div className="composer-hint">{t('composerHint')}</div>
          </div>
        </div>
      </Modal>

      {/* Edit rule — structured form. */}
      <Modal
        open={!!edit}
        title={t('editRuleTitle')}
        onClose={() => setEdit(null)}
        width={620}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>{tc('cancel')}</Button>
            <Button variant="primary" size="sm" onClick={saveEdit} loading={savingEdit} disabled={savingEdit || !editHasAction || !edit?.name.trim()}>
              {t('save')}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="form-grid">
            <Input label={t('fieldName')} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <Textarea label={t('fieldWhen')} hint={t('fieldWhenHint')} value={edit.when} onChange={(e) => setEdit({ ...edit, when: e.target.value })} rows={2} />
            <Input label={t('fieldKeywords')} hint={t('fieldKeywordsHint')} value={edit.keywords} onChange={(e) => setEdit({ ...edit, keywords: e.target.value })} placeholder={t('fieldKeywordsPlaceholder')} />
            {channels.length > 0 && (
              <div>
                <div className="tv-field__label">{t('fieldChannels')}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                  {channels.map((c) => {
                    const on = edit.channels.includes(c.key);
                    return (
                      <button
                        type="button"
                        key={c.key}
                        className={'chip' + (on ? ' chip--active' : '')}
                        onClick={() => setEdit({ ...edit, channels: on ? edit.channels.filter((k) => k !== c.key) : [...edit.channels, c.key] })}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="settings-hint" style={{ margin: '2px 0 0' }}>{t('thenLabel')}</div>
            <div className="form-row">
              <Select label={t('fieldAssignee')} options={userOptions} value={edit.assignUserId} onChange={(e) => setEdit({ ...edit, assignUserId: e.target.value })} />
              <Select label={t('fieldTeam')} options={teamOptions} value={edit.departmentId} onChange={(e) => setEdit({ ...edit, departmentId: e.target.value })} />
            </div>
            <div className="form-row">
              <Select label={t('fieldPriority')} options={priorityOptions} value={edit.priority} onChange={(e) => setEdit({ ...edit, priority: e.target.value })} />
              <Input label={t('fieldTags')} hint={t('fieldTagsHint')} value={edit.tags} onChange={(e) => setEdit({ ...edit, tags: e.target.value })} />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button type="button" role="switch" aria-checked={edit.enabled} className={'switch switch--sm' + (edit.enabled ? ' switch--on' : '')} onClick={() => setEdit({ ...edit, enabled: !edit.enabled })}>
                <span className="switch__knob" />
              </button>
              <span>{t('enabledLabel')}</span>
            </label>
            {!editHasAction && <div className="settings-hint">{t('needActionHint')}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
