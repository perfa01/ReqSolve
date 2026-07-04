'use client';

/**
 * Knowledge base screen. Browses, searches (server-ranked relevance), reads,
 * creates, edits, approves, and deletes KB articles. Supports versions, embedded
 * diagrams/images, imported-source provenance, and an AI "improve" pass on edits.
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';
import { ArticleBody } from '@/components/ArticleBody';
import { svgDataUri } from '@/lib/svg';
import { relativeTime } from '@/lib/time';

/** A KB article as shown in the list/grid (lightweight row, no heavy assets). */
interface Entry {
  id: string;
  title: string;
  category: string;
  content: string;
  status: 'active' | 'outdated';
  approved: boolean;
  importedFrom?: string | null;
  currentVersion: number;
  updatedAt: string;
}

/** A fully-loaded entry for the read view (article + diagram + images + versions). */
interface ViewState extends Entry {
  versions?: { version: number; content: string; createdAt: string }[];
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
  sourceAttachmentId?: string | null;
}

/** Working state for the create/edit modal (form fields + loaded assets). */
interface EditState {
  mode: 'create' | 'edit';
  id?: string;
  title: string;
  category: string;
  content: string;
  versions?: { version: number; content: string; createdAt: string }[];
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
  sourceAttachmentId?: string | null;
  importedFrom?: string | null;
}

/** KB browse/search grid plus read and create/edit modals. */
export function KnowledgeScreen() {
  const t = useTranslations('knowledge');
  const tc = useTranslations('common');
  const { toast } = useToast();
  const confirm = useConfirm();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string>('All');
  const [edit, setEdit] = useState<EditState | null>(null);
  const [view, setView] = useState<ViewState | null>(null);
  const [busy, setBusy] = useState(false);
  const [improving, setImproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);

  // AI cleanup: send title+body, fold the returned title/category/content back into the draft.
  async function improveEntry() {
    if (!edit || !edit.content.trim()) return;
    setImproving(true);
    try {
      const res = await fetch('/api/ai/cleanup-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: edit.title ? `${edit.title}\n\n${edit.content}` : edit.content }),
      });
      const d = await res.json();
      if (d.ok) {
        setEdit({ ...edit, title: d.title || edit.title, category: d.category || edit.category, content: d.content || edit.content });
        toast(t('toast.improvedReview'), 'success');
      } else if (d.reason === 'not_configured') {
        toast(t('toast.aiNotEnabled'), 'info');
      } else {
        toast(d.message || t('toast.couldNotImproveEntry'), 'error');
      }
    } catch {
      toast(t('toast.couldNotImproveEntry'), 'error');
    } finally {
      setImproving(false);
    }
  }

  // Relevance search runs server-side (semantic via Ollama + lexical + substring)
  // so non-exact matches and detail/body matches work, not just titles.
  async function refresh() {
    const q = search.trim();
    const res = await fetch(`/api/knowledge${q ? `?q=${encodeURIComponent(q)}` : ''}`, { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setEntries(d.entries as Entry[]);
      if (Array.isArray(d.categories)) setCats(d.categories as string[]);
    }
    setLoaded(true);
  }
  // Debounce search input; also handles the initial load (search starts empty).
  useEffect(() => {
    const t = setTimeout(refresh, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const categories = useMemo(() => ['All', ...[...cats].sort()], [cats]);
  // Server already ranked by relevance for a query; only the category facet is client-side.
  const filtered = entries.filter((e) => activeCat === 'All' || e.category === activeCat);

  function openCreate() {
    setError(null);
    setShowVersions(false);
    setEdit({ mode: 'create', title: '', category: t('defaultCategory'), content: '' });
  }
  // Fetch the full entry (diagram, images, versions) on top of the list row.
  async function loadFull(e: Entry): Promise<ViewState> {
    const res = await fetch(`/api/knowledge/${e.id}`, { cache: 'no-store' });
    const data = res.ok ? await res.json() : { entry: e };
    return {
      ...e,
      versions: data.entry.versions,
      diagramSvg: data.entry.diagramSvg,
      imageAttachmentIds: data.entry.imageAttachmentIds ?? [],
      sourceAttachmentId: data.entry.sourceAttachmentId,
      importedFrom: data.entry.importedFrom ?? e.importedFrom,
    };
  }
  // Clicking an article opens a read view; editing is one click further in.
  async function openView(e: Entry) {
    setError(null);
    setShowVersions(false);
    setView(await loadFull(e));
  }
  async function openEdit(e: Entry) {
    setError(null);
    setShowVersions(false);
    const full = await loadFull(e);
    setView(null);
    setEdit({
      mode: 'edit', id: e.id, title: e.title, category: e.category, content: e.content, versions: full.versions,
      diagramSvg: full.diagramSvg, imageAttachmentIds: full.imageAttachmentIds ?? [],
      sourceAttachmentId: full.sourceAttachmentId, importedFrom: full.importedFrom,
    });
  }
  // From the read view, switch to editing the same (already-loaded) entry.
  function editFromView(v: ViewState) {
    setView(null);
    setError(null);
    setShowVersions(false);
    setEdit({
      mode: 'edit', id: v.id, title: v.title, category: v.category, content: v.content, versions: v.versions,
      diagramSvg: v.diagramSvg, imageAttachmentIds: v.imageAttachmentIds ?? [],
      sourceAttachmentId: v.sourceAttachmentId, importedFrom: v.importedFrom,
    });
  }

  async function save() {
    if (!edit) return;
    setBusy(true);
    setError(null);
    try {
      const isCreate = edit.mode === 'create';
      const res = await fetch(isCreate ? '/api/knowledge' : `/api/knowledge/${edit.id}`, {
        method: isCreate ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: edit.title, category: edit.category, content: edit.content }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t('toast.couldNotSave'));
        setBusy(false);
        return;
      }
      await refresh();
      setEdit(null);
      toast(isCreate ? (data.created ? t('toast.entryCreated') : t('toast.similarNotDuplicated')) : t('toast.entrySaved'), 'success');
    } catch {
      setError(t('toast.networkError'));
    } finally {
      setBusy(false);
    }
  }

  async function remove(e: Entry) {
    const ok = await confirm({ title: t('deleteEntry'), message: t('deleteConfirm', { title: e.title }), confirmLabel: t('delete'), danger: true });
    if (!ok) return;
    const res = await fetch(`/api/knowledge/${e.id}`, { method: 'DELETE' });
    if (res.ok) {
      refresh();
      toast(t('toast.entryDeleted'), 'success');
    }
  }

  async function approve(e: Entry) {
    const res = await fetch(`/api/knowledge/${e.id}/approve`, { method: 'POST' });
    if (res.ok) { refresh(); toast(t('toast.approved'), 'success'); }
    else toast((await res.json().catch(() => ({}))).error || t('toast.couldNotApprove'), 'error');
  }

  return (
    <div className="queue">
      <div className="users__toolbar">
        <div>
          <h2 className="users__title">{t('title')}</h2>
          <p className="users__sub">{t('subtitle')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="primary" size="sm" leadingIcon={<Icon n="plus" size={16} />} onClick={openCreate}>
            {t('newEntry')}
          </Button>
        </div>
      </div>

      {loaded && entries.length === 0 && !search.trim() ? (
        <div className="empty-state">
          <span className="empty-state__icon empty-state__icon--ai">
            <Icon n="book-open" size={26} />
          </span>
          <div className="empty-state__title">{t('emptyTitle')}</div>
          <p className="empty-state__text">
            {t('emptyText')}
          </p>
          <button className="chip chip--active" onClick={openCreate}>
            <Icon n="plus" size={16} /> {t('newEntry')}
          </button>
        </div>
      ) : (
        <>
          <div className="queue__toolbar">
            <div className="queue__filters">
              {categories.map((c) => (
                <button key={c} className={'chip' + (activeCat === c ? ' chip--active' : '')} onClick={() => setActiveCat(c)}>
                  {c === 'All' ? t('all') : c}
                </button>
              ))}
            </div>
            <div className="topbar__search" style={{ maxWidth: 260 }}>
              <Icon n="search" size={16} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('searchPlaceholder')} />
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="settings-hint" style={{ padding: '24px 4px' }}>{t('noMatch', { search })}</p>
          ) : (
          <div className="kb-grid">
            {filtered.map((e) => (
              <div className="kb-card" key={e.id} onClick={() => openView(e)}>
                <div className="kb-card__top">
                  <Badge tone="accent">{e.category}</Badge>
                  {e.status === 'outdated' && <Badge tone="warning">{t('outdated')}</Badge>}
                  {!e.approved && <Badge tone="warning">{t('pending')}</Badge>}
                  {e.importedFrom && <Badge tone="neutral">{t('imported')}</Badge>}
                  <span className="kb-card__actions" onClick={(ev) => ev.stopPropagation()}>
                    {!e.approved && (
                      <IconButton label={t('approve')} size="sm" onClick={() => approve(e)}>
                        <Icon n="check" size={15} />
                      </IconButton>
                    )}
                    <IconButton label={t('edit')} size="sm" onClick={() => openEdit(e)}>
                      <Icon n="pencil" size={15} />
                    </IconButton>
                    <IconButton label={t('delete')} size="sm" onClick={() => remove(e)}>
                      <Icon n="trash-2" size={15} />
                    </IconButton>
                  </span>
                </div>
                <div className="kb-card__title">{e.title}</div>
                <div className="kb-card__excerpt">{e.content}</div>
                <div className="kb-card__meta">
                  {t('meta', { version: e.currentVersion, time: relativeTime(e.updatedAt) })}
                </div>
              </div>
            ))}
          </div>
          )}
        </>
      )}

      {/* Read view — a clean article you can look things up in, with an Edit button. */}
      <Modal
        open={!!view}
        title={view?.title ?? ''}
        onClose={() => setView(null)}
        width={680}
        footer={
          <>
            {view && !view.approved && (
              <Button variant="secondary" size="sm" leadingIcon={<Icon n="check" size={15} />} onClick={async () => { await approve(view); setView(null); }}>
                {t('approve')}
              </Button>
            )}
            {view && (
              <Button variant="ghost" size="sm" leadingIcon={<Icon n="trash-2" size={15} />} onClick={async () => { const v = view; setView(null); await remove(v); }}>
                {t('delete')}
              </Button>
            )}
            <div style={{ flex: 1 }} />
            <Button variant="ghost" size="sm" onClick={() => setView(null)}>{t('close')}</Button>
            {view && (
              <Button variant="primary" size="sm" leadingIcon={<Icon n="pencil" size={15} />} onClick={() => editFromView(view)}>
                {t('edit')}
              </Button>
            )}
          </>
        }
      >
        {view && (
          <div className="form-grid">
            <div className="kb-card__top" style={{ margin: 0 }}>
              <Badge tone="accent">{view.category}</Badge>
              {view.status === 'outdated' && <Badge tone="warning">{t('outdated')}</Badge>}
              {!view.approved && <Badge tone="warning">{t('pending')}</Badge>}
              {view.importedFrom && <Badge tone="neutral">{t('imported')}</Badge>}
            </div>

            <ArticleBody content={view.content} diagramSvg={view.diagramSvg} imageAttachmentIds={view.imageAttachmentIds} />

            {view.importedFrom && (
              <div className="settings-hint" style={{ margin: 0 }}>
                <Icon n="file-text" size={13} /> {t('importedFrom')} <strong>{view.importedFrom}</strong>
                {view.sourceAttachmentId && <> · <a href={`/api/attachments/${view.sourceAttachmentId}`} target="_blank" rel="noreferrer">{t('openSourceFile')}</a></>}
              </div>
            )}

            {view.versions && view.versions.length > 1 && (
              <div>
                <button className="ai-inline" onClick={() => setShowVersions((v) => !v)}>
                  <Icon n="rotate-ccw" size={13} /> {showVersions ? t('hideVersionHistory', { count: view.versions.length }) : t('showVersionHistory', { count: view.versions.length })}
                </button>
                {showVersions && (
                  <div className="kb-versions">
                    {view.versions.map((v) => (
                      <div className="kb-version" key={v.version}>
                        <div className="kb-version__head">v{v.version} · {relativeTime(v.createdAt)}</div>
                        <div className="kb-version__body">{v.content}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="kb-card__meta" style={{ margin: 0 }}>
              {t('meta', { version: view.currentVersion, time: relativeTime(view.updatedAt) })}
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!edit}
        title={edit?.mode === 'create' ? t('newEntryTitle') : t('editEntryTitle')}
        onClose={() => setEdit(null)}
        width={620}
        footer={
          <>
            <Button
              variant="brass"
              size="sm"
              leadingIcon={<Icon n="wand" size={15} />}
              onClick={improveEntry}
              loading={improving}
              disabled={improving || busy || !edit?.content.trim()}
              title={t('improveTitle')}
            >
              {t('improveWithAi')}
            </Button>
            <div style={{ flex: 1 }} />
            <Button variant="ghost" size="sm" onClick={() => setEdit(null)}>
              {tc('cancel')}
            </Button>
            <Button variant="primary" size="sm" onClick={save} loading={busy} disabled={busy || !edit?.title.trim() || !edit?.content.trim()}>
              {edit?.mode === 'create' ? t('createEntry') : t('saveChanges')}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="form-grid">
            <div className="form-row">
              <Input label={t('fieldTitle')} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} autoFocus />
              <Input label={t('fieldCategory')} value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} placeholder={t('categoryPlaceholder')} />
            </div>
            <Textarea label={t('solution')} value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} rows={9} />
            {edit.importedFrom && (
              <div className="settings-hint" style={{ margin: 0 }}>
                <Icon n="file-text" size={13} /> {t('importedFrom')} <strong>{edit.importedFrom}</strong>
                {edit.sourceAttachmentId && <> · <a href={`/api/attachments/${edit.sourceAttachmentId}`} target="_blank" rel="noreferrer">{t('openSourceFile')}</a></>}
              </div>
            )}
            {edit.diagramSvg && (
              <div>
                <div className="settings-hint" style={{ margin: '0 0 4px' }}>{t('diagram')}</div>
                <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 8, padding: 10, overflow: 'auto' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={svgDataUri(edit.diagramSvg)} alt="" style={{ maxWidth: '100%' }} />
                </div>
              </div>
            )}
            {edit.imageAttachmentIds && edit.imageAttachmentIds.length > 0 && (
              <div>
                <div className="settings-hint" style={{ margin: '0 0 6px' }}>{t('images')}</div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {edit.imageAttachmentIds.map((id) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={id} href={`/api/attachments/${id}`} target="_blank" rel="noreferrer"><img src={`/api/attachments/${id}`} alt="" style={{ width: 110, height: 80, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border-subtle)' }} /></a>
                  ))}
                </div>
              </div>
            )}
            {edit.mode === 'edit' && edit.versions && edit.versions.length > 1 && (
              <div>
                <button className="ai-inline" onClick={() => setShowVersions((v) => !v)}>
                  <Icon n="rotate-ccw" size={13} /> {showVersions ? t('hideVersionHistory', { count: edit.versions.length }) : t('showVersionHistory', { count: edit.versions.length })}
                </button>
                {showVersions && (
                  <div className="kb-versions">
                    {edit.versions.map((v) => (
                      <div className="kb-version" key={v.version}>
                        <div className="kb-version__head">
                          v{v.version} · {relativeTime(v.createdAt)}
                        </div>
                        <div className="kb-version__body">{v.content}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {error && <div className="auth__error">{error}</div>}
          </div>
        )}
      </Modal>
    </div>
  );
}
