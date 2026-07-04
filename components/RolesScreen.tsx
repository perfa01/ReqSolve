'use client';

/**
 * RolesScreen — admin permission matrix. Renders roles as columns and grouped
 * permission keys as rows, toggling each role/permission via checkboxes.
 * System roles (notably Admin, which holds the '*' wildcard) are locked;
 * custom roles can be added, renamed inline, and deleted. Backed by /api/roles.
 */

import { Fragment, useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

interface PermDef { key: string; label: string; group: string }
interface Role { id: string; name: string; permissions: string[]; isSystem: boolean }

/** Role/permission matrix admin screen. */
export function RolesScreen() {
  const t = useTranslations('roles');
  const { toast } = useToast();
  const confirm = useConfirm();
  const [roles, setRoles] = useState<Role[]>([]);
  const [perms, setPerms] = useState<PermDef[]>([]);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch('/api/roles', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setRoles(data.roles as Role[]);
      setPerms(data.permissions as PermDef[]);
    }
  }
  useEffect(() => { load(); }, []);

  // Permission keys grouped for display, preserving catalog order.
  const groups = useMemo(() => {
    const map = new Map<string, PermDef[]>();
    for (const p of perms) {
      if (!map.has(p.group)) map.set(p.group, []);
      map.get(p.group)!.push(p);
    }
    return [...map.entries()];
  }, [perms]);

  function has(role: Role, key: string) {
    return role.permissions.includes('*') || role.permissions.includes(key);
  }

  async function toggle(role: Role, key: string) {
    // Admin holds the wildcard ('*') and is locked to all permissions.
    if (role.permissions.includes('*')) {
      toast(t('toast.adminAlways'), 'error');
      return;
    }
    const next = has(role, key) ? role.permissions.filter((k) => k !== key) : [...role.permissions, key];
    // Optimistic update; reload from server on failure to undo.
    setRoles((rs) => rs.map((r) => (r.id === role.id ? { ...r, permissions: next } : r)));
    const res = await fetch(`/api/roles/${role.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ permissions: next }) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('toast.couldNotSave'), 'error'); await load(); }
  }

  async function rename(role: Role, name: string) {
    const res = await fetch(`/api/roles/${role.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('toast.couldNotRename'), 'error'); await load(); return; }
    await load();
  }

  async function add() {
    if (!newName.trim()) return;
    setBusy(true);
    const res = await fetch('/api/roles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newName.trim(), permissions: [] }) });
    setBusy(false);
    if (res.ok) { setNewName(''); await load(); toast(t('toast.roleAdded'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('toast.couldNotAdd'), 'error');
  }

  async function remove(role: Role) {
    const ok = await confirm({ title: t('deleteRole'), message: t('deleteConfirm', { name: role.name }), confirmLabel: t('delete'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/roles/${role.id}`, { method: 'DELETE' });
    if (res.ok) { await load(); toast(t('toast.deleted'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('toast.couldNotDelete'), 'error');
  }

  return (
    <div className="settings-screen" style={{ maxWidth: 920 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('subtitle')}</p>
      </div>

      <div className="settings-section" style={{ overflowX: 'auto' }}>
        <table className="perm-matrix">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>{t('permission')}</th>
              {roles.map((r) => (
                <th key={r.id} style={{ minWidth: 120 }}>
                  {r.isSystem ? (
                    <span title={r.permissions.includes('*') ? t('fullAccess') : undefined}>{r.name}</span>
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <input className="tv-input" defaultValue={r.name} onBlur={(e) => e.target.value.trim() && e.target.value !== r.name && rename(r, e.target.value.trim())} style={{ maxWidth: 100, textAlign: 'center' }} />
                      <IconButton label={t('deleteRole')} size="sm" onClick={() => remove(r)}><Icon n="trash-2" size={14} /></IconButton>
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map(([group, list]) => (
              <Fragment key={`g-${group}`}>
                <tr className="perm-matrix__group">
                  <td colSpan={roles.length + 1}>{t(`group.${group}`)}</td>
                </tr>
                {list.map((p) => (
                  <tr key={p.key}>
                    <td style={{ textAlign: 'left' }}>{t(`perm.${p.key}`)} <span className="settings-hint" style={{ margin: 0 }}>· {p.key}</span></td>
                    {roles.map((r) => (
                      <td key={r.id} style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={has(r, p.key)}
                          disabled={r.permissions.includes('*')}
                          onChange={() => toggle(r, p.key)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      <div className="settings-section" style={{ borderBottom: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ flex: 1, maxWidth: 240 }}>
            <Input label={t('newRole')} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t('newRolePlaceholder')} />
          </div>
          <Button variant="primary" onClick={add} loading={busy} disabled={!newName.trim()} leadingIcon={<Icon n="plus" size={16} />}>{t('addRole')}</Button>
        </div>
      </div>
    </div>
  );
}
