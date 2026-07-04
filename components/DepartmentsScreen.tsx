'use client';

/**
 * Admin screen for managing departments / teams. Lists teams in a table and
 * provides a create/edit modal covering name, color, inbox email, manager,
 * default SLA plan, and member assignment. Mutations go through the session's
 * `refreshDepartments()` so the rest of the app sees changes immediately.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/lib/session';
import type { Department } from '@/lib/types';

const PRESET_COLORS = ['#2f6fed', '#2f9e6b', '#6f5fd1', '#c98f33', '#d6453d', '#1f8376', '#4e5867'];

interface EditState {
  mode: 'create' | 'edit';
  id?: string;
  name: string;
  color: string;
  email: string;
  managerId: string;
  defaultSlaPlanId: string;
  memberIds: string[];
}

interface SlaPlanOpt { id: string; name: string }

/** Admin screen listing teams with a create/edit modal for team settings and members. */
export function DepartmentsScreen() {
  const t = useTranslations('departments');
  const tc = useTranslations('common');
  const { departments, users, refreshDepartments } = useSession();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState<EditState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slaPlans, setSlaPlans] = useState<SlaPlanOpt[]>([]);
  const activeUsers = users.filter((u) => u.active);

  // Load SLA plans once for the "default SLA plan" dropdown in the edit modal.
  useEffect(() => {
    fetch('/api/sla-plans', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setSlaPlans(d.plans)).catch(() => {});
  }, []);

  function openCreate() {
    setError(null);
    setEdit({ mode: 'create', name: '', color: PRESET_COLORS[0], email: '', managerId: '', defaultSlaPlanId: '', memberIds: [] });
  }
  function openEdit(d: Department) {
    setError(null);
    setEdit({ mode: 'edit', id: d.id, name: d.name, color: d.color, email: d.email ?? '', managerId: d.managerId ?? '', defaultSlaPlanId: d.defaultSlaPlanId ?? '', memberIds: d.memberIds });
  }

  function toggleMember(uid: string) {
    if (!edit) return;
    setEdit({ ...edit, memberIds: edit.memberIds.includes(uid) ? edit.memberIds.filter((x) => x !== uid) : [...edit.memberIds, uid] });
  }

  async function save() {
    if (!edit) return;
    setBusy(true);
    setError(null);
    try {
      const isCreate = edit.mode === 'create';
      const body: Record<string, unknown> = { name: edit.name, color: edit.color, email: edit.email || null, managerId: edit.managerId || null, defaultSlaPlanId: edit.defaultSlaPlanId || null };
      if (!isCreate) body.memberIds = edit.memberIds;
      const res = await fetch(isCreate ? '/api/departments' : `/api/departments/${edit.id}`, {
        method: isCreate ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t('couldNotSave'));
        setBusy(false);
        return;
      }
      // For a new team, apply chosen members in a follow-up call.
      if (isCreate && edit.memberIds.length && data.department?.id) {
        await fetch(`/api/departments/${data.department.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ memberIds: edit.memberIds }),
        });
      }
      await refreshDepartments();
      setEdit(null);
      toast(isCreate ? t('teamCreated') : t('changesSaved'), 'success');
    } catch {
      setError(t('networkError'));
    } finally {
      setBusy(false);
    }
  }

  async function remove(d: Department) {
    const ok = await confirm({
      title: t('deleteTeam'),
      message: t('deleteConfirm', { name: d.name }),
      confirmLabel: t('deleteTeam'),
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/departments/${d.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast(data.error || t('couldNotDelete'), 'error');
      return;
    }
    await refreshDepartments();
    toast(t('teamDeleted', { name: d.name }), 'success');
  }

  return (
    <div className="users">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('title')}</h2>
          <p className="users__sub">{t('subtitle')}</p>
        </div>
        <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={openCreate}>
          {t('newTeam')}
        </Button>
      </div>

      <table className="qtable">
        <thead>
          <tr>
            <th>{t('colTeam')}</th>
            <th>{t('colMembers')}</th>
            <th>{t('colInboxEmail')}</th>
            <th>{t('colManager')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {departments.map((d) => (
            <tr key={d.id}>
              <td>
                <span className="q-dept">
                  <span className="dept-dot" style={{ margin: 0, background: d.color }} />
                  {d.name}
                </span>
              </td>
              <td>
                <div className="team-members" style={{ margin: 0 }}>
                  {d.memberIds.length === 0 ? (
                    <span className="users__email">—</span>
                  ) : (
                    d.memberIds.slice(0, 5).map((id) => {
                      const u = users.find((x) => x.id === id);
                      return u ? <Avatar key={id} name={u.name} src={u.avatar ?? undefined} size="sm" /> : null;
                    })
                  )}
                  {d.memberIds.length > 5 && <span className="users__email">+{d.memberIds.length - 5}</span>}
                </div>
              </td>
              <td>
                <span className="users__email">{d.email || '—'}</span>
              </td>
              <td>
                <span className="q-requester__name">
                  {d.managerId ? users.find((u) => u.id === d.managerId)?.name ?? '—' : '—'}
                </span>
              </td>
              <td>
                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                  <IconButton label={t('editLabel', { name: d.name })} size="sm" onClick={() => openEdit(d)}>
                    <Icon n="pencil" size={16} />
                  </IconButton>
                  <IconButton label={t('deleteLabel', { name: d.name })} size="sm" onClick={() => remove(d)}>
                    <Icon n="trash-2" size={16} />
                  </IconButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal
        open={!!edit}
        title={edit?.mode === 'create' ? t('newTeam') : t('editTeam')}
        onClose={() => setEdit(null)}
        width={560}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>
              {tc('cancel')}
            </Button>
            <Button variant="primary" size="sm" onClick={save} loading={busy} disabled={busy || !edit?.name.trim()}>
              {edit?.mode === 'create' ? t('createTeam') : t('saveChanges')}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="form-grid">
            <Input label={t('name')} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={t('namePlaceholder')} autoFocus />
            <div>
              <label className="tv-field__label" style={{ marginBottom: 8, display: 'block' }}>
                {t('color')}
              </label>
              <div className="color-row">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={'color-dot' + (edit.color.toLowerCase() === c ? ' color-dot--active' : '')}
                    style={{ background: c }}
                    aria-label={c}
                    onClick={() => setEdit({ ...edit, color: c })}
                  />
                ))}
                <input type="color" className="color-picker" value={edit.color} onChange={(e) => setEdit({ ...edit, color: e.target.value })} aria-label={t('customColor')} />
              </div>
            </div>
            <Input
              label={t('inboxEmail')}
              type="email"
              value={edit.email}
              onChange={(e) => setEdit({ ...edit, email: e.target.value })}
              placeholder={t('inboxEmailPlaceholder')}
              hint={t('inboxEmailHint')}
            />
            <Select
              label={t('manager')}
              value={edit.managerId}
              onChange={(e) => setEdit({ ...edit, managerId: e.target.value })}
              options={[{ value: '', label: t('none') }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
            />
            <Select
              label={t('defaultSlaPlan')}
              value={edit.defaultSlaPlanId}
              onChange={(e) => setEdit({ ...edit, defaultSlaPlanId: e.target.value })}
              options={[{ value: '', label: t('noneNoDueDate') }, ...slaPlans.map((p) => ({ value: p.id, label: p.name }))]}
            />
            <div>
              <div className="settings-section__label">{t('members')}</div>
              {activeUsers.length === 0 ? (
                <p className="settings-hint">{t('noAgentsYet')}</p>
              ) : (
                <div className="member-list">
                  {activeUsers.map((u) => (
                    <label className="member-row" key={u.id} style={{ cursor: 'pointer' }}>
                      <input type="checkbox" checked={edit.memberIds.includes(u.id)} onChange={() => toggleMember(u.id)} />
                      <Avatar name={u.name} src={u.avatar ?? undefined} size="sm" />
                      <span className="member-row__name">{u.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            {error && <div className="auth__error">{error}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
