'use client';

/**
 * UsersScreen — admin management of agent accounts (the staff who work tickets,
 * distinct from requesters). Lists agents with role/status, and offers a modal
 * to create, edit (role, active state, password reset), and delete agents.
 * Roles are loaded from /api/roles; accounts are mutated via /api/users.
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/lib/session';
import type { Account } from '@/lib/types';

interface RoleDef { id: string; name: string; permissions: string[]; isSystem: boolean }

interface EditState {
  mode: 'create' | 'edit';
  id?: string;
  name: string;
  email: string;
  password: string;
  roleId: string;
  active: boolean;
}

/** Agent account management admin screen. */
export function UsersScreen() {
  const t = useTranslations('agents');
  const tc = useTranslations('common');
  const { user: me, users, refreshUsers } = useSession();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [edit, setEdit] = useState<EditState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [roles, setRoles] = useState<RoleDef[]>([]);

  useEffect(() => {
    fetch('/api/roles', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setRoles(d.roles as RoleDef[]))
      .catch(() => {});
  }, []);

  const roleOptions = useMemo(() => roles.map((r) => ({ value: r.id, label: r.name })), [roles]);
  const roleNameById = useMemo(() => new Map(roles.map((r) => [r.id, r.name])), [roles]);
  // Default new agents to the seeded "Agent" role; map legacy users without a
  // roleId onto the matching system role for display/editing.
  const agentRoleId = useMemo(() => roles.find((r) => r.name === 'Agent')?.id ?? roles[0]?.id ?? '', [roles]);
  const adminRoleId = useMemo(() => roles.find((r) => r.name === 'Admin')?.id ?? '', [roles]);
  const resolveRoleId = (u: Account) => u.roleId ?? (u.role === 'admin' ? adminRoleId : agentRoleId);

  function openCreate() {
    setError(null);
    setEdit({ mode: 'create', name: '', email: '', password: '', roleId: agentRoleId, active: true });
  }
  function openEdit(u: Account) {
    setError(null);
    setEdit({ mode: 'edit', id: u.id, name: u.name, email: u.email, password: '', roleId: resolveRoleId(u), active: u.active });
  }

  async function save() {
    if (!edit) return;
    setBusy(true);
    setError(null);
    try {
      const isCreate = edit.mode === 'create';
      const url = isCreate ? '/api/users' : `/api/users/${edit.id}`;
      const method = isCreate ? 'POST' : 'PATCH';
      // Create sends email+password; edit omits email (immutable) and only
      // includes password when the reset field was filled in.
      const body: Record<string, unknown> = isCreate
        ? { name: edit.name, email: edit.email, password: edit.password, roleId: edit.roleId }
        : { name: edit.name, roleId: edit.roleId, active: edit.active };
      if (!isCreate && edit.password.trim()) body.password = edit.password;

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t('couldNotSave'));
        setBusy(false);
        return;
      }
      await refreshUsers();
      setEdit(null);
      toast(edit.mode === 'create' ? t('userCreated') : t('changesSaved'), 'success');
    } catch {
      setError(t('networkError'));
    } finally {
      setBusy(false);
    }
  }

  async function remove(u: Account) {
    const ok = await confirm({
      title: t('deleteUser'),
      message: t('deleteConfirm', { name: u.name }),
      confirmLabel: t('deleteUser'),
      danger: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast(data.error || t('couldNotDelete'), 'error');
      return;
    }
    await refreshUsers();
    toast(t('userDeleted', { name: u.name }), 'success');
  }

  const createValid = edit?.name.trim() && edit?.email.trim() && edit.password.length >= 8 && !!edit.roleId;
  const editValid = edit?.name.trim();

  return (
    <div className="users">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('title')}</h2>
          <p className="users__sub">{t('subtitle')}</p>
        </div>
        <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={openCreate}>
          {t('newAgent')}
        </Button>
      </div>

      <table className="qtable">
        <thead>
          <tr>
            <th>{t('colName')}</th>
            <th>{t('colEmail')}</th>
            <th>{t('colRole')}</th>
            <th>{t('colStatus')}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>
                <div className="q-requester">
                  <Avatar name={u.name} src={u.avatar ?? undefined} size="sm" />
                  <span className="q-requester__name">
                    {u.name}
                    {u.id === me.id && <span className="member-row__you"> · {t('you')}</span>}
                  </span>
                </div>
              </td>
              <td>
                <span className="users__email">{u.email}</span>
              </td>
              <td>
                <Badge tone={u.role === 'admin' ? 'brand' : 'neutral'}>
                  {roleNameById.get(resolveRoleId(u)) ?? (u.role === 'admin' ? t('roleAdmin') : t('roleAgent'))}
                </Badge>
              </td>
              <td>{u.active ? <Badge tone="success">{t('active')}</Badge> : <Badge tone="danger">{t('disabled')}</Badge>}</td>
              <td>
                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                  <IconButton label={t('editLabel', { name: u.name })} size="sm" onClick={() => openEdit(u)}>
                    <Icon n="settings" size={16} />
                  </IconButton>
                  {u.id !== me.id && (
                    <IconButton label={t('deleteLabel', { name: u.name })} size="sm" onClick={() => remove(u)}>
                      <Icon n="trash-2" size={16} />
                    </IconButton>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <Modal
        open={!!edit}
        title={edit?.mode === 'create' ? t('newUser') : t('editUser')}
        onClose={() => setEdit(null)}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>
              {tc('cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={save}
              loading={busy}
              disabled={busy || (edit?.mode === 'create' ? !createValid : !editValid)}
            >
              {edit?.mode === 'create' ? t('createUser') : t('saveChanges')}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="form-grid">
            <Input label={t('nameLabel')} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={t('namePlaceholder')} autoFocus />
            <Input
              label={t('emailLabel')}
              type="email"
              value={edit.email}
              onChange={(e) => setEdit({ ...edit, email: e.target.value })}
              placeholder={t('emailPlaceholder')}
              disabled={edit.mode === 'edit'}
              hint={edit.mode === 'edit' ? t('emailHint') : undefined}
            />
            <div className="form-row">
              <Select
                label={t('roleLabel')}
                value={edit.roleId}
                onChange={(e) => setEdit({ ...edit, roleId: e.target.value })}
                options={roleOptions}
              />
              {edit.mode === 'edit' && (
                <Select
                  label={t('statusLabel')}
                  value={edit.active ? 'active' : 'disabled'}
                  onChange={(e) => setEdit({ ...edit, active: e.target.value === 'active' })}
                  options={[
                    { value: 'active', label: t('active') },
                    { value: 'disabled', label: t('disabled') },
                  ]}
                />
              )}
            </div>
            <Input
              label={edit.mode === 'create' ? t('passwordLabel') : t('resetPassword')}
              type="password"
              value={edit.password}
              onChange={(e) => setEdit({ ...edit, password: e.target.value })}
              placeholder={edit.mode === 'create' ? t('passwordPlaceholderCreate') : t('passwordPlaceholderEdit')}
              hint={edit.mode === 'edit' ? t('passwordHint') : undefined}
            />
            {error && <div className="auth__error">{error}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
