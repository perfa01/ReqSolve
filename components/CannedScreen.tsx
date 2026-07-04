'use client';

/**
 * Admin screen for managing canned responses (reusable reply snippets).
 * Lists existing responses, supports create/edit/delete via a modal, and lets
 * the author scope each response to a department (or "all teams") and insert
 * template variables into the body.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { useSession } from '@/lib/session';

interface Canned {
  id: string;
  title: string;
  body: string;
  departmentId: string | null;
}

interface EditState {
  mode: 'create' | 'edit';
  id?: string;
  title: string;
  body: string;
  departmentId: string;
}

// Placeholder tokens an author can click to insert into the response body;
// these are interpolated against the ticket/agent when the response is used.
const VARIABLES = ['{{requester.name}}', '{{ticket.id}}', '{{ticket.subject}}', '{{agent.name}}', '{{agent.signature}}'];

/** Admin screen listing canned responses with create/edit/delete in a modal. */
export function CannedScreen() {
  const t = useTranslations('cannedAdmin');
  const tc = useTranslations('common');
  const { toast } = useToast();
  const confirm = useConfirm();
  const { departments } = useSession();
  const [rows, setRows] = useState<Canned[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const res = await fetch('/api/canned', { cache: 'no-store' });
    if (res.ok) setRows((await res.json()).canned as Canned[]);
    setLoaded(true);
  }
  // Load the list once on mount; refresh() is re-called after each mutation.
  useEffect(() => {
    refresh();
  }, []);

  async function save() {
    if (!edit) return;
    setBusy(true);
    const res =
      edit.mode === 'create'
        ? await fetch('/api/canned', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: edit.title, body: edit.body, departmentId: edit.departmentId || null }) })
        : await fetch(`/api/canned/${edit.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: edit.title, body: edit.body, departmentId: edit.departmentId || null }) });
    setBusy(false);
    if (res.ok) {
      setEdit(null);
      refresh();
      toast(edit.mode === 'create' ? t('created') : t('saved'), 'success');
    } else {
      const d = await res.json().catch(() => ({}));
      toast(d.error || t('couldNotSave'), 'error');
    }
  }

  async function remove(c: Canned) {
    const ok = await confirm({ title: t('deleteTitle'), message: t('deleteConfirm', { title: c.title }), confirmLabel: t('delete'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/canned/${c.id}`, { method: 'DELETE' });
    if (res.ok) { refresh(); toast(t('deleted'), 'success'); }
  }

  const deptName = (id: string | null) => (id ? departments.find((d) => d.id === id)?.name ?? t('team') : t('allTeams'));

  return (
    <div className="users">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('title')}</h2>
          <p className="users__sub">{t('subtitle')}</p>
        </div>
        <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={() => setEdit({ mode: 'create', title: '', body: '', departmentId: '' })}>
          {t('newCanned')}
        </Button>
      </div>

      {loaded && rows.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__title">{t('emptyTitle')}</div>
          <p className="settings-hint">{t('emptyHint')}</p>
        </div>
      ) : (
        <div className="rules-list">
          {rows.map((c) => (
            <div className="active-rule" key={c.id}>
              <div className="active-rule__top">
                <span className="active-rule__dept"><Icon n="message-square-text" size={15} /> {c.title}</span>
                <span style={{ display: 'flex', gap: 4 }}>
                  <IconButton label={t('edit')} size="sm" onClick={() => setEdit({ mode: 'edit', id: c.id, title: c.title, body: c.body, departmentId: c.departmentId || '' })}>
                    <Icon n="settings" size={15} />
                  </IconButton>
                  <IconButton label={t('delete')} size="sm" onClick={() => remove(c)}>
                    <Icon n="trash-2" size={15} />
                  </IconButton>
                </span>
              </div>
              <div className="active-rule__text" style={{ whiteSpace: 'pre-wrap' }}>{c.body}</div>
              <div className="settings-hint" style={{ marginTop: 6 }}>{deptName(c.departmentId)}</div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!edit}
        title={edit?.mode === 'create' ? t('newCanned') : t('editCanned')}
        width={620}
        onClose={() => setEdit(null)}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>{tc('cancel')}</Button>
            <Button variant="primary" size="sm" onClick={save} loading={busy} disabled={busy || !edit?.title.trim() || !edit?.body.trim()}>
              {edit?.mode === 'create' ? t('create') : tc('save')}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="form-grid">
            <div className="form-row">
              <Input label={t('fieldTitle')} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={t('titlePlaceholder')} autoFocus />
              <Select label={t('fieldScope')} value={edit.departmentId} onChange={(e) => setEdit({ ...edit, departmentId: e.target.value })} options={[{ value: '', label: t('allTeams') }, ...departments.map((d) => ({ value: d.id, label: d.name }))]} />
            </div>
            <Textarea label={t('fieldBody')} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} rows={7} placeholder={t('bodyPlaceholder')} />
            <div className="settings-hint">
              {t('variablesLabel')} {VARIABLES.map((v) => (
                <button key={v} type="button" className="canned-var" onClick={() => setEdit({ ...edit, body: edit.body + v })}>{v}</button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
