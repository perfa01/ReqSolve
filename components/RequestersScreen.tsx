'use client';

/**
 * RequestersScreen — admin/agent directory of end-user requesters (the people
 * who file tickets). Supports debounced server search, create, edit, and
 * (admin-only) delete via a modal form backed by /api/requesters.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/lib/session';
import { relativeTime } from '@/lib/time';

interface Requester {
  id: string;
  name: string;
  email: string;
  org: string | null;
  notes: string | null;
  ticketCount: number;
  createdAt: string;
}

interface EditState {
  mode: 'create' | 'edit';
  id?: string;
  name: string;
  email: string;
  org: string;
  notes: string;
}

/** Requester directory screen: lists, searches, and edits requester records. */
export function RequestersScreen() {
  const t = useTranslations('requesters');
  const tc = useTranslations('common');
  const { toast } = useToast();
  const confirm = useConfirm();
  const { user: me } = useSession();
  const [rows, setRows] = useState<Requester[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<EditState | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh(query = q) {
    const res = await fetch(`/api/requesters${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`, { cache: 'no-store' });
    if (res.ok) setRows((await res.json()).requesters as Requester[]);
    setLoaded(true);
  }
  useEffect(() => {
    refresh('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced search.
  useEffect(() => {
    const id = setTimeout(() => refresh(q), 250);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  async function save() {
    if (!edit) return;
    setBusy(true);
    // Create POSTs the full record; edit PATCHes only mutable fields (email is fixed).
    const res =
      edit.mode === 'create'
        ? await fetch('/api/requesters', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: edit.name, email: edit.email, org: edit.org, notes: edit.notes }),
          })
        : await fetch(`/api/requesters/${edit.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: edit.name, org: edit.org, notes: edit.notes }),
          });
    setBusy(false);
    if (res.ok) {
      setEdit(null);
      refresh();
      toast(edit.mode === 'create' ? t('userAdded') : t('userUpdated'), 'success');
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error || t('couldNotSave'), 'error');
    }
  }

  async function remove(r: Requester) {
    const ok = await confirm({ title: t('deleteUser'), message: t('deleteUserConfirm', { name: r.name, email: r.email }), confirmLabel: t('delete'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/requesters/${r.id}`, { method: 'DELETE' });
    if (res.ok) {
      refresh();
      toast(t('userRemoved'), 'success');
    } else {
      toast(t('couldNotRemove'), 'error');
    }
  }

  return (
    <div className="users">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('title')}</h2>
          <p className="users__sub">{t('subtitle')}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ width: 240 }}>
            <Input label="" placeholder={t('searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={() => setEdit({ mode: 'create', name: '', email: '', org: '', notes: '' })}>
            {t('newUser')}
          </Button>
        </div>
      </div>

      {loaded && rows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__title">{q.trim() ? t('noMatchingUsers') : t('noUsersYet')}</div>
          <p className="settings-hint">{q.trim() ? t('tryDifferentSearch') : t('usersAppearAuto')}</p>
        </div>
      ) : (
        <table className="qtable">
          <thead>
            <tr>
              <th>{t('colName')}</th>
              <th>{t('colEmail')}</th>
              <th>{t('colOrganization')}</th>
              <th>{t('colTickets')}</th>
              <th>{t('colAdded')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="q-requester">
                    <Avatar name={r.name} size="sm" />
                    <span className="q-requester__name">{r.name}</span>
                  </div>
                </td>
                <td><span className="users__email">{r.email}</span></td>
                <td>{r.org || <span style={{ color: 'var(--text-subtle)' }}>—</span>}</td>
                <td><Badge tone="neutral">{r.ticketCount}</Badge></td>
                <td><span className="users__email">{relativeTime(r.createdAt)}</span></td>
                <td>
                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                    <IconButton label={t('editAria', { name: r.name })} size="sm" onClick={() => setEdit({ mode: 'edit', id: r.id, name: r.name, email: r.email, org: r.org || '', notes: r.notes || '' })}>
                      <Icon n="settings" size={16} />
                    </IconButton>
                    {me.role === 'admin' && (
                      <IconButton label={t('deleteAria', { name: r.name })} size="sm" onClick={() => remove(r)}>
                        <Icon n="trash-2" size={16} />
                      </IconButton>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Modal
        open={!!edit}
        title={edit?.mode === 'create' ? t('newUser') : t('editUser')}
        onClose={() => setEdit(null)}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>{tc('cancel')}</Button>
            <Button
              variant="primary"
              size="sm"
              onClick={save}
              loading={busy}
              disabled={busy || !edit?.name.trim() || (edit?.mode === 'create' && !edit?.email.trim())}
            >
              {edit?.mode === 'create' ? t('addUser') : tc('save')}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="form-grid">
            <div className="form-row">
              <Input label={t('fieldName')} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} autoFocus />
              <Input
                label={t('fieldEmail')}
                type="email"
                value={edit.email}
                disabled={edit.mode === 'edit'}
                onChange={(e) => setEdit({ ...edit, email: e.target.value })}
                placeholder={t('emailPlaceholder')}
              />
            </div>
            <Input label={t('fieldOrganization')} value={edit.org} onChange={(e) => setEdit({ ...edit, org: e.target.value })} placeholder={t('orgPlaceholder')} />
            <Textarea label={t('fieldNotes')} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} rows={4} placeholder={t('notesPlaceholder')} />
          </div>
        )}
      </Modal>
    </div>
  );
}
