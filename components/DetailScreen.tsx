'use client';

/**
 * Ticket detail screen — the main agent workspace for a single ticket. Shows the
 * conversation timeline, a reply/internal-note composer (with canned responses,
 * attachments, and AI assist), and a right-hand aside for assignment, status,
 * priority, due date, watchers, tags, and custom fields. Acquires a soft edit
 * lock and polls for live updates while open. Also hosts the AI suggestion panel
 * and the inline "teach ReqSolve" knowledge-capture form.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { ArticleBody } from '@/components/ArticleBody';
import { CustomFieldInputs, type CustomFieldDef } from '@/components/CustomFieldInputs';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { Input, Textarea } from '@/components/ui/Field';
import { PriorityTag } from '@/components/ui/PriorityTag';
import { Select } from '@/components/ui/Select';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AttachmentPicker, uploadedIds, type UploadItem } from '@/components/AttachmentPicker';
import { useToast } from '@/components/ui/Toast';
import { deptColor } from '@/lib/config';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import { useSystemSettings } from '@/lib/settings/client';
import { firstResponseLabel, slaLabel, timelineStamp } from '@/lib/time';
import { ticketHref } from '@/lib/links';
import type { Ticket, TicketEvent, TicketEventKind } from '@/lib/types';

// Per-event-kind icon name + CSS modifier used to render each timeline row.
const TL_ICON: Record<TicketEventKind, { n: string; cls: string }> = {
  created: { n: 'mail', cls: '' },
  routed: { n: 'git-branch', cls: '' },
  reply: { n: 'reply', cls: 'tl-icon--reply' },
  note: { n: 'sticky-note', cls: 'tl-icon--note' },
  status: { n: 'refresh-cw', cls: '' },
  assigned: { n: 'user-round-check', cls: '' },
  priority: { n: 'flag', cls: '' },
  transfer: { n: 'arrow-left-right', cls: '' },
  due: { n: 'clock', cls: '' },
  reopen: { n: 'rotate-ccw', cls: '' },
  closed: { n: 'check-circle-2', cls: 'tl-icon--reply' },
  tag: { n: 'tag', cls: '' },
  watcher: { n: 'eye', cls: '' },
};

/** One row in the ticket timeline. Conversational kinds (created/reply/note)
 *  render the body as message text; everything else as a compact meta line. */
/** Renders a note/reply body with any "@Name" mentions of known users visually
 *  highlighted, so a mentioned agent who opens the ticket later sees it in context
 *  (not only in the notification bell). Names are matched longest-first so
 *  multi-word names win over a prefix. */
function renderWithMentions(body: string, names: string[]): React.ReactNode {
  const known = names.filter(Boolean).sort((a, b) => b.length - a.length);
  if (known.length === 0) return body;
  const re = new RegExp('@(' + known.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g');
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    if (m.index > last) out.push(body.slice(last, m.index));
    out.push(<mark key={key++} className="tl-mention">{m[0]}</mark>);
    last = m.index + m[0].length;
  }
  if (last < body.length) out.push(body.slice(last));
  return out.length ? out : body;
}

function TimelineItem({ ev, avatarSrc, mentionNames }: { ev: TicketEvent; avatarSrc?: string | null; mentionNames?: string[] }) {
  const t = useTranslations('detail');
  const ic = TL_ICON[ev.kind] ?? TL_ICON.note;
  const conversational = ev.kind === 'created' || ev.kind === 'reply' || ev.kind === 'note';
  return (
    <div className="tl-item">
      {/* For a person's message, the timeline node is their avatar (the text label
          already states the action); system events keep the kind-coded icon. */}
      {conversational && ev.actorId ? (
        <Avatar className="tl-avatar" name={ev.actorName} src={avatarSrc ?? undefined} size="sm" />
      ) : (
        <div className={'tl-icon ' + ic.cls}>
          <Icon n={ic.n} size={14} />
        </div>
      )}
      <div className="tl-head">
        <span className="tl-actor">{ev.actorName}</span>
        <span className="tl-action">{t(`timeline.${ev.kind}`)}</span>
        <span className="tl-time">{timelineStamp(ev.at)}</span>
      </div>
      {conversational ? (
        <div className={'tl-body' + (ev.kind === 'note' ? ' tl-body--note' : '')}>
          {ev.kind === 'note' && mentionNames ? renderWithMentions(ev.body, mentionNames) : ev.body}
        </div>
      ) : (
        <div className="tl-body tl-body--meta">{ev.body}</div>
      )}
      {ev.attachments && ev.attachments.length > 0 && <AttachmentList items={ev.attachments} />}
    </div>
  );
}

/** Formats a byte count as a short human-readable size (B / KB / MB). */
function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Renders a timeline event's attachments: images as thumbnails, others as
 *  downloadable file chips. */
function AttachmentList({ items }: { items: NonNullable<TicketEvent['attachments']> }) {
  return (
    <div className="tl-attachments">
      {items.map((a) => {
        const url = `/api/attachments/${a.id}`;
        const isImg = a.mime.startsWith('image/');
        return isImg ? (
          <a key={a.id} className="tl-att tl-att--img" href={url} target="_blank" rel="noreferrer" title={a.filename}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={a.filename} />
          </a>
        ) : (
          <a key={a.id} className="tl-att" href={url} target="_blank" rel="noreferrer" download={a.filename}>
            <Icon n="paperclip" size={14} />
            <span className="tl-att__name">{a.filename}</span>
            <span className="tl-att__size">{fmtSize(a.size)}</span>
            <Icon n="download" size={13} />
          </a>
        );
      })}
    </div>
  );
}

/** Converts an ISO timestamp to the local `YYYY-MM-DDTHH:mm` string expected by
 *  a `<input type="datetime-local">` (empty string when null). */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A knowledge-base suggestion returned by the RAG endpoint for a ticket:
 *  the matched solution, its match score, source article, and optional media. */
interface Suggestion {
  knowledgeEntryId: string;
  solution: string;
  match: number;
  source: { id: string | null; title: string };
  aiDrafted: boolean;
  diagramSvg?: string | null;
  imageAttachmentIds?: string[];
}

/**
 * Inline "teach ReqSolve" form, shown when there's no suggestion yet. Lets the agent
 * capture the solution into the knowledge base (with optional AI cleanup) so it
 * surfaces on similar future tickets. This is the only place to teach from a
 * ticket — the internal-note area no longer carries a "save solution" action.
 */
function TeachForm({ ticketId, onSaved }: { ticketId: string; onSaved: () => void }) {
  const t = useTranslations('detail');
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(() => t('defaultCategory'));
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState<null | 'improve' | 'save'>(null);

  async function improve() {
    if (!content.trim()) return;
    setBusy('improve');
    try {
      const res = await fetch('/api/ai/cleanup-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: title ? `${title}\n\n${content}` : content, ticketId }),
      });
      const d = await res.json();
      if (d.ok) {
        setTitle(d.title || title);
        setCategory(d.category || category);
        setContent(d.content || content);
        toast(t('toast.cleanedReview'), 'success');
      } else if (d.reason === 'not_configured') {
        toast(t('toast.aiNotEnabledKb'), 'info');
      } else {
        toast(d.message || t('toast.couldNotImproveText'), 'error');
      }
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!title.trim() || !content.trim()) return;
    setBusy('save');
    try {
      const res = await fetch('/api/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), category: category.trim() || 'General', content: content.trim(), sourceTicketId: ticketId }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        toast(d.created ? t('toast.savedSuggested') : t('toast.similarExists', { title: d.existingTitle }), 'success');
        setOpen(false);
        setTitle(''); setContent(''); setCategory('General');
        onSaved();
      } else {
        toast(t('toast.couldNotSave'), 'error');
      }
    } finally {
      setBusy(null);
    }
  }

  if (!open) {
    return (
      <Button variant="secondary" size="sm" block leadingIcon={<Icon n="graduation-cap" size={15} />} onClick={() => setOpen(true)}>
        {t('teach.teachHow')}
      </Button>
    );
  }
  return (
    <div className="ai-teach">
      <input className="tv-input" placeholder={t('teach.titlePlaceholder')} value={title} onChange={(e) => setTitle(e.target.value)} />
      <input className="tv-input" placeholder={t('teach.categoryPlaceholder')} value={category} onChange={(e) => setCategory(e.target.value)} style={{ marginTop: 6 }} />
      <textarea className="tv-input tv-textarea" rows={5} placeholder={t('teach.stepsPlaceholder')} value={content} onChange={(e) => setContent(e.target.value)} style={{ marginTop: 6 }} />
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <Button variant="brass" size="sm" leadingIcon={<Icon n="wand" size={15} />} onClick={improve} loading={busy === 'improve'} disabled={!content.trim() || busy !== null}>
          {t('improveWithAi')}
        </Button>
        <Button variant="primary" size="sm" onClick={save} loading={busy === 'save'} disabled={!title.trim() || !content.trim() || busy !== null}>
          {t('teach.saveToKnowledge')}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>{t('cancel')}</Button>
      </div>
    </div>
  );
}

/**
 * AI solution-suggestion panel. Fetches a real suggestion from the knowledge
 * memory (RAG) for this ticket. It's agent-facing reference, never inserted as a
 * customer reply; instead the agent rates whether it helped, which ReqSolve uses to
 * learn which answers work for which tickets. Empty until similar cases exist.
 */
function AiSuggestionPanel({ ticketId }: { ticketId: string }) {
  const t = useTranslations('detail');
  const { toast } = useToast();
  const { settings } = useSystemSettings();
  const [loading, setLoading] = useState(true);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [answered, setAnswered] = useState<null | 'helpful' | 'not_helpful'>(null);
  const [outdatedMode, setOutdatedMode] = useState(false);
  const [correction, setCorrection] = useState('');
  const [expanded, setExpanded] = useState(false);

  const fetchSuggestion = useCallback((force = false) => {
    let active = true;
    setLoading(true);
    fetch('/api/ai/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId, force }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (active) setSuggestion(d.ok ? d.suggestion : null);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [ticketId]);

  useEffect(() => {
    setAnswered(null);
    setDismissed(false);
    return fetchSuggestion();
  }, [fetchSuggestion]);

  async function sendFeedback(type: 'not_applicable' | 'outdated' | 'helpful' | 'not_helpful', text?: string) {
    await fetch('/api/ai/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId, knowledgeEntryId: suggestion?.knowledgeEntryId, type, correction: text }),
    }).catch(() => {});
  }

  if (loading) {
    return (
      <div className="ai-panel ai-panel--empty">
        <div className="ai-panel__head">
          <span className="ai-panel__icon">
            <Icon n="sparkles" size={15} />
          </span>
          <span className="ai-panel__title">{t('ai.suggestedSolution')}</span>
        </div>
        <div className="ai-panel__sub">{t('ai.lookingForCases')}</div>
      </div>
    );
  }

  if (!suggestion || dismissed) {
    return (
      <div className="ai-panel ai-panel--empty">
        <div className="ai-panel__head">
          <span className={'ai-panel__icon' + (dismissed ? ' ai-panel__icon--muted' : '')}>
            <Icon n="sparkles" size={15} />
          </span>
          <span className="ai-panel__title">{dismissed ? t('ai.thanksNoted') : t('ai.suggestedSolution')}</span>
        </div>
        <div className="ai-panel__sub">
          {dismissed
            ? t('ai.dismissedSub')
            : t('ai.noCaseSub')}
        </div>
        <div style={{ marginTop: 10 }}>
          <TeachForm ticketId={ticketId} onSaved={() => { setDismissed(false); fetchSuggestion(true); }} />
        </div>
      </div>
    );
  }

  return (
    <div className="ai-panel">
      <div className="ai-panel__head">
        <span className="ai-panel__icon">
          <Icon n="book-open" size={15} />
        </span>
        <span className="ai-panel__title">{t('ai.relevantArticle')}</span>
        <button className="ai-inline" style={{ marginLeft: 'auto' }} onClick={() => setExpanded(true)} title={t('ai.expand')}>
          <Icon n="maximize-2" size={13} /> {t('ai.expand')}
        </button>
      </div>
      <div className="ai-panel__sub">{t('ai.articleSub')}</div>

      {settings.ai.showMatchPercent && (
        <div className="ai-match">
          <span>{t('ai.match')}</span>
          <span className="ai-confidence">
            <span style={{ width: `${Math.min(100, suggestion.match)}%` }} />
          </span>
          <span>{suggestion.match}%</span>
        </div>
      )}

      {/* Click the article to read it in a large popup instead of the cramped aside. */}
      <button type="button" className="ai-solution ai-solution--clickable" onClick={() => setExpanded(true)} title={t('ai.expand')}>
        <div className="ai-solution__preview">
          <ArticleBody content={suggestion.solution} diagramSvg={suggestion.diagramSvg} imageAttachmentIds={suggestion.imageAttachmentIds} />
        </div>
        <span className="ai-solution__more">{t('ai.expand')}</span>
      </button>
      <div className="ai-source">
        <Icon n="link" size={14} />
        <span>{t('ai.from')}</span>
        {suggestion.source.id ? (
          <span className="ai-source__id">{suggestion.source.id}</span>
        ) : (
          <span>{suggestion.source.title}</span>
        )}
      </div>

      <Modal
        open={expanded}
        title={suggestion.source.title || t('ai.relevantArticle')}
        onClose={() => setExpanded(false)}
        width={820}
        footer={<Button variant="ghost" size="sm" onClick={() => setExpanded(false)}>{t('ai.close')}</Button>}
      >
        <div className="form-grid">
          <div className="ai-panel__sub" style={{ margin: 0 }}>{t('ai.articleSub')}</div>
          {settings.ai.showMatchPercent && (
            <div className="ai-match" style={{ margin: 0 }}>
              <span>{t('ai.match')}</span>
              <span className="ai-confidence"><span style={{ width: `${Math.min(100, suggestion.match)}%` }} /></span>
              <span>{suggestion.match}%</span>
            </div>
          )}
          <ArticleBody content={suggestion.solution} diagramSvg={suggestion.diagramSvg} imageAttachmentIds={suggestion.imageAttachmentIds} />
          <div className="ai-source" style={{ margin: 0 }}>
            <Icon n="link" size={14} />
            <span>{t('ai.from')}</span>
            {suggestion.source.id ? <span className="ai-source__id">{suggestion.source.id}</span> : <span>{suggestion.source.title}</span>}
          </div>
        </div>
      </Modal>

      {/* Helpfulness rating — ReqSolve learns which answers work for which tickets. */}
      {outdatedMode ? (
        <div className="ai-correct">
          <textarea
            className="tv-input tv-textarea"
            rows={4}
            value={correction}
            placeholder={t('ai.writeCorrected')}
            onChange={(e) => setCorrection(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <Button
              variant="primary"
              size="sm"
              disabled={!correction.trim()}
              onClick={async () => {
                await sendFeedback('outdated', correction.trim());
                setOutdatedMode(false);
                setDismissed(true);
                toast(t('toast.solutionUpdated'), 'success');
              }}
            >
              {t('ai.saveCorrection')}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setOutdatedMode(false)}>
              {t('cancel')}
            </Button>
          </div>
        </div>
      ) : answered ? (
        <div className="ai-helped ai-helped--done">
          <Icon n={answered === 'helpful' ? 'check-circle-2' : 'circle-check'} size={15} />
          {answered === 'helpful'
            ? t('ai.thanksFavour')
            : t('ai.notedStop')}
          {answered === 'not_helpful' && (
            <button className="ai-inline" style={{ marginLeft: 8 }} onClick={() => { setCorrection(suggestion.solution); setOutdatedMode(true); }}>
              <Icon n="rotate-ccw" size={13} /> {t('ai.outdatedFix')}
            </button>
          )}
        </div>
      ) : (
        <div className="ai-helped">
          <span className="ai-helped__q">{t('ai.didThisHelp')}</span>
          <div className="ai-helped__btns">
            <button
              className="ai-feedback__btn ai-feedback__btn--yes"
              onClick={async () => { setAnswered('helpful'); await sendFeedback('helpful'); }}
            >
              <Icon n="thumbs-up" size={14} /> {t('ai.helped')}
            </button>
            <button
              className="ai-feedback__btn"
              onClick={async () => { setAnswered('not_helpful'); await sendFeedback('not_helpful'); }}
            >
              <Icon n="thumbs-down" size={14} /> {t('ai.didntHelp')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Composer dropdown to search canned responses and insert a resolved one. */
function CannedMenu({ ticketId, onInsert }: { ticketId: string; onInsert: (text: string) => void }) {
  const t = useTranslations('detail');
  const tc = useTranslations('common');
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<{ id: string; title: string; body: string }[]>([]);
  const [q, setQ] = useState('');
  const [loaded, setLoaded] = useState(false);

  async function load() {
    setOpen((o) => !o);
    if (loaded) return;
    const res = await fetch('/api/canned', { cache: 'no-store' });
    if (res.ok) setItems((await res.json()).canned);
    setLoaded(true);
  }

  async function pick(id: string) {
    setOpen(false);
    setQ('');
    const res = await fetch(`/api/canned/${id}/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId }),
    });
    if (res.ok) onInsert((await res.json()).body);
    else toast(t('toast.couldNotInsertCanned'), 'error');
  }

  const filtered = items.filter((c) => c.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="canned-menu">
      <IconButton label={t('canned.cannedResponse')} onClick={load}>
        <Icon n="message-square-text" />
      </IconButton>
      {open && (
        <div className="canned-menu__pop">
          <input className="tv-input" placeholder={t('canned.searchCanned')} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          {filtered.length === 0 ? (
            <div className="settings-hint" style={{ padding: '8px 6px' }}>{loaded ? t('canned.noneFound') : tc('loading')}</div>
          ) : (
            <ul className="canned-menu__list">
              {filtered.map((c) => (
                <li key={c.id}>
                  <button type="button" className="canned-menu__item" onClick={() => pick(c.id)}>
                    <span className="canned-menu__title">{c.title}</span>
                    <span className="canned-menu__preview">{c.body.slice(0, 70)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// Tag chip colors cycled through by index so adjacent tags differ visually.
const TAG_TONES = ['brand', 'neutral', 'warning', 'info', 'accent'] as const;

/** Full ticket detail view: timeline, reply/note composer, and the
 *  assignment/metadata aside. `onBack` returns to the inbox list. */
export function DetailScreen({ requestId, onBack }: { requestId: string; onBack: () => void }) {
  const t = useTranslations('detail');
  const tc = useTranslations('common');
  const ts = useTranslations('sla');
  const { tickets: allTickets, refreshTickets } = useStore();
  const { activeUsers, users, departments } = useSession();
  const { settings, statuses, priorities, isClosedStatus } = useSystemSettings();
  const { toast } = useToast();
  const [aiBusy, setAiBusy] = useState<null | 'cleanup' | 'priority' | 'rules' | 'reply' | 'draftReply' | 'summary' | 'canned' | 'helpTopic'>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [related, setRelated] = useState<{ id: string; subject: string; status: string; sim: number }[]>([]);
  const [topicSuggestion, setTopicSuggestion] = useState<{ id: string; name: string } | null>(null);
  const [improvedReply, setImprovedReply] = useState<string | null>(null);
  // True after a customer reply was AI-drafted into the composer, so we can show
  // the explicit "review before sending — ReqSolve never sends automatically" notice.
  const [aiDraftNotice, setAiDraftNotice] = useState(false);

  const notConfiguredToast = () =>
    toast(t('toast.aiNotEnabledYet'), 'info');

  const [ticket, setTicket] = useState<(Ticket & { events: TicketEvent[] }) | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [lockedByOther, setLockedByOther] = useState<string | null>(null);
  const [replyTab, setReplyTab] = useState<'reply' | 'note'>('reply');
  const [draft, setDraft] = useState('');
  // Composer textarea auto-grows with its content (incl. programmatic fills like
  // AI drafts, canned responses) instead of scrolling inside a fixed box.
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const autoGrow = useCallback(() => {
    const el = composerRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useEffect(autoGrow, [draft, replyTab, autoGrow]);
  const [attachments, setAttachments] = useState<UploadItem[]>([]);
  const [approvedUpload, setApprovedUpload] = useState<UploadItem[]>([]);
  // @-mentioned agent ids on an internal note (collected from the mention picker).
  const [mentionIds, setMentionIds] = useState<string[]>([]);
  const [mergeTarget, setMergeTarget] = useState('');
  const [merging, setMerging] = useState(false);
  const [mergeConfirm, setMergeConfirm] = useState(false);
  // Approved-doc removal is irreversible (deletes the file); confirm first, and
  // track the in-flight id so a fast double-click can't fire duplicate deletes.
  const [removeDocConfirm, setRemoveDocConfirm] = useState<{ id: string; name: string } | null>(null);
  const [removingDoc, setRemovingDoc] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [customDefs, setCustomDefs] = useState<CustomFieldDef[]>([]);
  const [reasonModal, setReasonModal] = useState<{ value: string; label: string } | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [reasonBusy, setReasonBusy] = useState(false);
  const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);

  // Load active custom-field definitions once to render the aside "Details" block.
  useEffect(() => {
    fetch('/api/custom-fields?active=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCustomDefs(d.fields as CustomFieldDef[]))
      .catch(() => {});
    // Existing tags across the agent's tickets — feeds the add-tag autocomplete
    // so agents reuse tags instead of coining near-duplicates.
    fetch('/api/tags', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTagSuggestions(d.tags as string[]))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tickets/${requestId}`, { cache: 'no-store' });
    if (res.ok) setTicket((await res.json()).ticket);
    setLoaded(true);
  }, [requestId]);

  // Load + acquire an edit lock for collision avoidance; release on leave.
  // Related / possible-duplicate tickets (by embedding similarity), for the aside.
  useEffect(() => {
    let on = true;
    setRelated([]);
    setTopicSuggestion(null);
    fetch(`/api/tickets/${requestId}/related`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (on && d) setRelated(d.related ?? []); })
      .catch(() => {});
    return () => { on = false; };
  }, [requestId]);

  useEffect(() => {
    load();
    let active = true;
    fetch(`/api/tickets/${requestId}/lock`, { method: 'POST' })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (active && !ok && d?.lockedByName) setLockedByOther(d.lockedByName);
      })
      .catch(() => {});
    // Live thread: refresh the open ticket every 15s so inbound email replies
    // and teammates' updates show up without reopening it.
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 15_000);
    return () => {
      active = false;
      clearInterval(poll);
      fetch(`/api/tickets/${requestId}/lock`, { method: 'DELETE', keepalive: true }).catch(() => {});
    };
  }, [requestId, load]);

  const act = useCallback(
    async (action: string, value: unknown): Promise<boolean> => {
      const res = await fetch(`/api/tickets/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, value }),
      });
      if (res.ok) {
        setTicket((await res.json()).ticket);
        refreshTickets();
        return true;
      }
      toast((await res.json().catch(() => ({}))).error || t('toast.couldNotUpdateTicket'), 'error');
      return false;
    },
    [requestId, refreshTickets, t, toast],
  );

  // Performs the status change (with an optional reason note).
  async function doStatusChange(value: string, reason?: string) {
    const res = await fetch(`/api/tickets/${requestId}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'status', value, reason }),
    });
    if (res.ok) { setTicket((await res.json()).ticket); refreshTickets(); }
    else toast((await res.json().catch(() => ({}))).error || t('toast.couldNotChangeStatus'), 'error');
  }

  // Status change — opens the reason modal first when resolving/closing is gated.
  async function changeStatus(value: string) {
    const target = statuses.find((s) => s.key === value);
    const becomingClosed = target && target.isOpenState === false;
    if (becomingClosed && settings.automation.requireResolveReason) {
      setReasonModal({ value, label: target?.label ?? value });
      setReasonText('');
      return;
    }
    await doStatusChange(value);
  }

  async function confirmReason() {
    if (!reasonModal || !reasonText.trim()) return;
    setReasonBusy(true);
    await doStatusChange(reasonModal.value, reasonText.trim());
    setReasonBusy(false);
    setReasonModal(null);
  }

  async function submitDraft() {
    const body = draft.trim();
    const attachmentIds = uploadedIds(attachments);
    if ((!body && attachmentIds.length === 0) || sending) return;
    setSending(true);
    const res = await fetch(`/api/tickets/${requestId}/thread`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: replyTab, body, attachmentIds, mentions: replyTab === 'note' ? mentionIds : undefined }),
    });
    if (res.ok) {
      const data = await res.json();
      setTicket(data.ticket);
      setDraft('');
      setAttachments([]);
      setMentionIds([]);
      setAiDraftNotice(false);
      refreshTickets();
      if (replyTab === 'reply') {
        if (data.emailed) toast(t('toast.replySent'), 'success');
        else if (data.emailWarning) toast(t('toast.emailFailed', { error: data.emailWarning }), 'error');
      }
    }
    setSending(false);
  }

  function submitTag() {
    const t = tagDraft.trim();
    if (!t) return;
    act('addTag', t);
    setTagDraft('');
  }

  async function cleanupWithAI() {
    const text = draft.trim();
    if (!text || aiBusy) return;
    setAiBusy('cleanup');
    try {
      const res = await fetch('/api/ai/cleanup-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, ticketId: requestId }),
      });
      const data = await res.json();
      if (data.ok) {
        setDraft(data.content);
        toast(t('toast.noteCleanedReview'), 'success');
      } else if (data.reason === 'not_configured') {
        notConfiguredToast();
      } else {
        toast(data.message || t('toast.aiCleanupFailed'), 'error');
      }
    } catch {
      toast(t('toast.aiCleanupFailed'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function improveReplyAI() {
    const text = draft.trim();
    if (!text || aiBusy) return;
    setAiBusy('reply');
    try {
      const res = await fetch('/api/ai/improve-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (data.ok) setImprovedReply(data.reply);
      else if (data.reason === 'not_configured') notConfiguredToast();
      else toast(data.message || t('toast.couldNotImproveReply'), 'error');
    } catch {
      toast(t('toast.couldNotImproveReply'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function draftReplyAI() {
    if (aiBusy) return;
    setAiBusy('draftReply');
    try {
      const res = await fetch('/api/ai/draft-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: requestId }),
      });
      const data = await res.json();
      if (data.ok && data.reply) {
        // Lands in the composer as editable text — the agent always reviews and sends.
        setReplyTab('reply');
        setDraft(data.reply);
        setAiDraftNotice(true);
        toast(t('toast.replyDraftedReview'), 'success');
      } else if (data.ok) {
        toast(t('toast.noReplyDraft'), 'info'); // no confident KB match to ground on
      } else if (data.reason === 'not_configured') {
        notConfiguredToast();
      } else {
        toast(data.message || t('toast.couldNotDraftReply'), 'error');
      }
    } catch {
      toast(t('toast.couldNotDraftReply'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function doMerge() {
    const target = mergeTarget.trim();
    if (!target || merging) return;
    setMerging(true);
    try {
      const res = await fetch(`/api/tickets/${requestId}/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId: target }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        toast(t('toast.merged', { target }), 'success');
        setMergeTarget('');
        refreshTickets();
        onBack(); // the source is now closed; return to the inbox
      } else {
        toast(data.error || t('toast.couldNotMerge'), 'error');
      }
    } catch {
      toast(t('toast.couldNotMerge'), 'error');
    } finally {
      setMerging(false);
    }
  }

  async function summarizeThreadAI() {
    if (aiBusy) return;
    setAiBusy('summary');
    try {
      const res = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: requestId }),
      });
      const data = await res.json();
      if (data.ok && data.summary) setSummary(data.summary);
      else if (data.reason === 'not_configured') notConfiguredToast();
      else toast(data.message || t('toast.couldNotSummarize'), 'error');
    } catch {
      toast(t('toast.couldNotSummarize'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function suggestHelpTopicAI() {
    if (aiBusy) return;
    setAiBusy('helpTopic');
    try {
      const res = await fetch('/api/ai/suggest-help-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: requestId }),
      });
      const data = await res.json();
      if (data.ok && data.topic) setTopicSuggestion(data.topic);
      else if (data.ok) toast(t('toast.noTopic'), 'info');
      else if (data.reason === 'not_configured') notConfiguredToast();
      else toast(t('toast.couldNotSuggestTopic'), 'error');
    } catch {
      toast(t('toast.couldNotSuggestTopic'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function suggestCannedAI() {
    if (aiBusy) return;
    setAiBusy('canned');
    try {
      const res = await fetch('/api/ai/suggest-canned', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: requestId }),
      });
      const data = await res.json();
      if (data.ok && data.canned) {
        setReplyTab('reply');
        setDraft((d) => (d.trim() ? `${d}\n\n${data.canned.body}` : data.canned.body));
        toast(t('toast.cannedInserted', { title: data.canned.title }), 'success');
      } else if (data.ok) {
        toast(t('toast.noCannedMatch'), 'info');
      } else if (data.reason === 'not_configured') {
        notConfiguredToast();
      } else {
        toast(data.message || t('toast.couldNotSuggestCanned'), 'error');
      }
    } catch {
      toast(t('toast.couldNotSuggestCanned'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function detectPriorityAI() {
    if (aiBusy) return;
    setAiBusy('priority');
    try {
      const res = await fetch('/api/ai/detect-priority', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: requestId }),
      });
      const data = await res.json();
      if (data.ok) {
        await act('priority', data.priority);
        toast(t('toast.prioritySet', { priority: data.priority, reason: data.reason }), 'success');
      } else if (data.reason === 'not_configured') {
        notConfiguredToast();
      } else {
        toast(data.message || t('toast.couldNotDetectPriority'), 'error');
      }
    } catch {
      toast(t('toast.couldNotDetectPriority'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  async function runRules() {
    if (aiBusy) return;
    setAiBusy('rules');
    try {
      const res = await fetch(`/api/tickets/${requestId}/apply-rules`, { method: 'POST' });
      if (res.ok) {
        const updated = (await res.json()).ticket;
        setTicket(updated);
        refreshTickets();
        const routed = updated.events.filter((e: TicketEvent) => e.kind === 'routed');
        const last = routed[routed.length - 1];
        toast(last ? last.body : t('toast.noRulesMatched'), last ? 'success' : 'info');
      } else {
        toast(t('toast.couldNotRunRules'), 'error');
      }
    } catch {
      toast(t('toast.couldNotRunRules'), 'error');
    } finally {
      setAiBusy(null);
    }
  }

  if (!loaded) {
    return (
      <div className="detail">
        <div className="detail__main">
          <button className="detail__back" onClick={onBack}>
            <Icon n="arrow-left" size={16} /> {t('inbox')}
          </button>
          <p className="settings-hint">{tc('loading')}</p>
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="detail">
        <div className="detail__main">
          <button className="detail__back" onClick={onBack}>
            <Icon n="arrow-left" size={16} /> {t('inbox')}
          </button>
          <div className="empty-state">
            <div className="empty-state__title">{t('requestNotFound')}</div>
            <p className="empty-state__text">{t('requestRemoved')}</p>
          </div>
        </div>
      </div>
    );
  }

  const r = ticket;
  const ro = !!lockedByOther; // read-only when another agent holds the lock
  const sla = slaLabel(r.createdAt, r.priority, r.status, r.dueAt, settings.sla.hours, Date.now(), isClosedStatus);
  const fr = firstResponseLabel(r.responseDueAt, r.firstResponseAt);
  const userName = new Map(users.map((u) => [u.id, u.name]));
  const userAvatar = new Map(users.map((u) => [u.id, u.avatar]));
  const mentionNames = users.map((u) => u.name);
  const availableWatchers = activeUsers.filter((u) => !r.watchers.includes(u.id));

  return (
    <div className="detail">
      <div className="detail__main">
        <button className="detail__back" onClick={onBack}>
          <Icon n="arrow-left" size={16} /> {t('inbox')}
        </button>

        {ro && (
          <div className="lock-banner">
            <Icon n="lock" size={15} /> {t('lockBanner', { name: lockedByOther ?? '' })}
          </div>
        )}

        <div className="detail__header">
          <div className="detail__meta-row">
            <span className="q-id">{r.id}</span>
            <StatusBadge status={r.status} />
            <PriorityTag priority={r.priority} />
            {r.type === 'antrag' && <Badge tone="brand">{t('typeAntrag')}</Badge>}
          </div>
          <h1 className="detail__title">{r.subject}</h1>
          <div className="detail__facts">
            <div className="fact">
              <span className="fact__k">{t('requester')}</span>
              <span className="fact__v">
                <Avatar name={r.requesterName} size="xs" />
                {r.requesterName}
              </span>
            </div>
            <div className="fact">
              <span className="fact__k">{t('team')}</span>
              <span className="fact__v">
                <span className="dept-dot" style={{ margin: 0, background: deptColor(departments, r.departmentId) }} />
                {departments.find((d) => d.id === r.departmentId)?.name ?? '—'}
              </span>
            </div>
            <div className="fact">
              <span className="fact__k">{t('channel')}</span>
              <span className="fact__v">{r.channel}</span>
            </div>
            <div className="fact">
              <span className="fact__k">{t('sla')}</span>
              <span className="fact__v" style={sla.soon ? { color: 'var(--danger-fg)' } : undefined}>
                {ts(sla.key, sla.params)}
              </span>
            </div>
            {fr && (
              <div className="fact">
                <span className="fact__k">{t('firstResponse')}</span>
                <span className="fact__v" style={fr.soon ? { color: 'var(--danger-fg)' } : fr.met ? { color: 'var(--success-fg)' } : undefined}>
                  {ts(fr.key, fr.params)}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="timeline">
          <div className="tl-section-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>{t('historyNotes')}</span>
            {!ro && r.events.length > 2 && (
              <button className="ai-inline" onClick={summarizeThreadAI} disabled={!!aiBusy} title={t('summarizeTitle')}>
                <Icon n="sparkles" size={13} /> {aiBusy === 'summary' ? t('summarizing') : t('summarize')}
              </button>
            )}
          </div>
          {summary && (
            <div className="reply-improve" role="status" style={{ marginBottom: 10 }}>
              <div className="reply-improve__head">
                <Icon n="sparkles" size={14} /> {t('threadSummary')}
              </div>
              <div className="reply-improve__body" style={{ whiteSpace: 'pre-wrap' }}>{summary}</div>
              <div className="reply-improve__foot">
                <Button variant="ghost" size="sm" onClick={() => setSummary(null)}>{t('dismiss')}</Button>
              </div>
            </div>
          )}
          {r.events.map((ev) => (
            <TimelineItem key={ev.id} ev={ev} avatarSrc={ev.actorId ? userAvatar.get(ev.actorId) : undefined} mentionNames={mentionNames} />
          ))}
        </div>

        <div className="reply-box" style={ro ? { opacity: 0.5, pointerEvents: 'none' } : undefined}>
          <div className="reply-box__tabs">
            <button
              className={'reply-tab' + (replyTab === 'reply' ? ' reply-tab--active' : '')}
              onClick={() => setReplyTab('reply')}
            >
              {t('reply')}
            </button>
            <button
              className={'reply-tab' + (replyTab === 'note' ? ' reply-tab--active' : '')}
              onClick={() => setReplyTab('note')}
            >
              {t('internalNote')}
            </button>
          </div>
          <textarea
            ref={composerRef}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (!e.target.value.trim()) setAiDraftNotice(false); // cleared → no longer an AI draft
            }}
            onInput={autoGrow}
            placeholder={
              replyTab === 'reply'
                ? t('replyPlaceholder', { name: r.requesterName.split(' ')[0] || t('requester') })
                : t('notePlaceholder')
            }
          />
          {replyTab === 'reply' && aiDraftNotice && (
            <div className="reply-improve" role="status">
              <div className="reply-improve__head">
                <Icon n="sparkles" size={14} /> {t('aiDraftNotice')}
              </div>
            </div>
          )}
          {replyTab === 'reply' && improvedReply && (
            <div className="reply-improve">
              <div className="reply-improve__head">
                <Icon n="wand" size={14} /> {t('aiImprovedReply')}
              </div>
              <div className="reply-improve__body">{improvedReply}</div>
              <div className="reply-improve__foot">
                <Button
                  variant="brass"
                  size="sm"
                  leadingIcon={<Icon n="check" size={15} />}
                  onClick={() => {
                    setDraft(improvedReply);
                    setImprovedReply(null);
                  }}
                >
                  {t('take')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setImprovedReply(null)}>
                  {t('discard')}
                </Button>
              </div>
            </div>
          )}
          <div className="reply-box__foot">
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <AttachmentPicker items={attachments} onChange={setAttachments} />
              <CannedMenu ticketId={r.id} onInsert={(text) => setDraft((d) => (d.trim() ? `${d}\n\n${text}` : text))} />
              {replyTab === 'reply' && (
                <button className="ai-inline" onClick={suggestCannedAI} disabled={!!aiBusy} title={t('suggestCannedTitle')}>
                  <Icon n="sparkles" size={13} /> {aiBusy === 'canned' ? t('suggesting') : t('suggestCanned')}
                </button>
              )}
              {replyTab === 'note' && (
                <select
                  className="watcher-add"
                  value=""
                  title={t('mentionTitle')}
                  onChange={(e) => {
                    const u = activeUsers.find((x) => x.id === e.target.value);
                    if (!u) return;
                    setDraft((d) => `${d}${d && !d.endsWith(' ') ? ' ' : ''}@${u.name} `);
                    setMentionIds((ids) => (ids.includes(u.id) ? ids : [...ids, u.id]));
                  }}
                >
                  <option value="">{t('mention')}</option>
                  {activeUsers.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {/* Draft from the KB when the box is empty; once there's text, offer
                  to improve it — but never "improve" a fresh AI draft (it's already AI). */}
              {replyTab === 'reply' && !draft.trim() && (
                <Button
                  variant="brass"
                  size="sm"
                  leadingIcon={<Icon n="sparkles" size={15} />}
                  onClick={draftReplyAI}
                  loading={aiBusy === 'draftReply'}
                  disabled={!!aiBusy}
                  title={t('draftReplyTitle')}
                >
                  {t('draftReply')}
                </Button>
              )}
              {replyTab === 'reply' && !!draft.trim() && !aiDraftNotice && (
                <Button
                  variant="brass"
                  size="sm"
                  leadingIcon={<Icon n="wand" size={15} />}
                  onClick={improveReplyAI}
                  loading={aiBusy === 'reply'}
                  disabled={!!aiBusy}
                  title={t('improveReplyTitle')}
                >
                  {t('improveWithAi')}
                </Button>
              )}
              {replyTab === 'note' && (
                <Button
                  variant="brass"
                  size="sm"
                  leadingIcon={<Icon n="wand" size={15} />}
                  onClick={cleanupWithAI}
                  loading={aiBusy === 'cleanup'}
                  disabled={!draft.trim() || !!aiBusy}
                  title={t('cleanUpTitle')}
                >
                  {t('cleanUpWithAi')}
                </Button>
              )}
              {replyTab === 'note' ? (
                <Button variant="secondary" size="sm" onClick={submitDraft} loading={sending} disabled={!draft.trim() && uploadedIds(attachments).length === 0}>
                  {t('saveNote')}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  trailingIcon={<Icon n="send" size={16} />}
                  onClick={submitDraft}
                  loading={sending}
                  disabled={!draft.trim() && uploadedIds(attachments).length === 0}
                >
                  {t('sendReply')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <aside className="detail__aside" style={ro ? { opacity: 0.6, pointerEvents: 'none' } : undefined}>
        <AiSuggestionPanel ticketId={r.id} />

        <Button
          variant="secondary"
          size="sm"
          block
          leadingIcon={<Icon n="refresh-cw" size={15} />}
          onClick={runRules}
          loading={aiBusy === 'rules'}
          disabled={!!aiBusy}
          className="run-rules-btn"
        >
          {t('runRoutingRules')}
        </Button>

        <div className="aside-block">
          <div className="aside-block__title">{t('assignment')}</div>
          <div className="aside-field">
            <Select
              label={t('assignee')}
              value={r.assigneeId ?? ''}
              onChange={(e) => act('assignee', e.target.value || null)}
              options={[{ value: '', label: t('unassigned') }, ...activeUsers.map((u) => ({ value: u.id, label: u.name }))]}
            />
          </div>
          <div className="aside-field">
            <Select
              label={t('team')}
              value={r.departmentId ?? ''}
              onChange={(e) => e.target.value && act('transfer', e.target.value)}
              options={[
                { value: '', label: t('unassigned') },
                ...departments.map((d) => ({ value: d.id, label: d.name })),
              ]}
            />
          </div>
          <div className="aside-field">
            <Select
              label={t('status')}
              value={r.status}
              onChange={(e) => changeStatus(e.target.value)}
              options={statuses.map((s) => ({ value: s.key, label: s.label }))}
            />
          </div>
          <div className="aside-field">
            <div className="field-label-row">
              <label className="tv-field__label">{t('priority')}</label>
              <button
                className="ai-inline"
                onClick={detectPriorityAI}
                disabled={!!aiBusy}
                title={t('detectTitle')}
              >
                <Icon n="sparkles" size={13} /> {aiBusy === 'priority' ? t('detecting') : t('detect')}
              </button>
            </div>
            <Select
              value={r.priority}
              onChange={(e) => act('priority', e.target.value)}
              options={priorities.map((p) => ({ value: p.key, label: p.label }))}
            />
          </div>
          <div className="aside-field">
            <label className="tv-field__label" htmlFor="due-input" style={{ marginBottom: 8, display: 'block' }}>
              {t('dueDate')}
            </label>
            <input
              id="due-input"
              className="tv-input"
              type="datetime-local"
              value={toLocalInput(r.dueAt)}
              onChange={(e) => act('due', e.target.value ? new Date(e.target.value).toISOString() : null)}
            />
          </div>
        </div>

        <div className="aside-block">
          <div className="aside-block__title">{t('watchers')}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {r.watchers.map((w) => (
              <button key={w} className="watcher" title={t('removeWatcher', { name: userName.get(w) ?? t('watcherFallback') })} onClick={() => act('removeWatcher', w)}>
                <Avatar name={userName.get(w) ?? '?'} src={userAvatar.get(w) ?? undefined} size="sm" ring />
              </button>
            ))}
            {availableWatchers.length > 0 && (
              <select
                className="watcher-add"
                value=""
                onChange={(e) => e.target.value && act('addWatcher', e.target.value)}
                aria-label={t('addWatcher')}
              >
                <option value="">{t('addWatcher')}</option>
                {availableWatchers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="settings-hint" style={{ marginTop: 6, marginBottom: 0 }}>{t('collaboratorsHint')}</p>
        </div>

        {!ro && (
          <div className="aside-block">
            <div className="aside-block__title">{t('helpTopicTitle')}</div>
            <button className="ai-inline" onClick={suggestHelpTopicAI} disabled={!!aiBusy} title={t('suggestTopicTitle')}>
              <Icon n="sparkles" size={13} /> {aiBusy === 'helpTopic' ? t('suggesting') : t('suggestTopic')}
            </button>
            {topicSuggestion && (
              <div className="reply-improve" style={{ marginTop: 8 }}>
                <div className="reply-improve__head">
                  <Icon n="sparkles" size={14} /> {t('suggestedTopic', { name: topicSuggestion.name })}
                </div>
                <div className="reply-improve__foot">
                  <Button variant="brass" size="sm" onClick={async () => { const name = topicSuggestion.name; if (await act('helpTopic', topicSuggestion.id)) { setTopicSuggestion(null); toast(t('toast.topicApplied', { name }), 'success'); } }}>{t('apply')}</Button>
                  <Button variant="ghost" size="sm" onClick={() => setTopicSuggestion(null)}>{t('dismiss')}</Button>
                </div>
              </div>
            )}
          </div>
        )}

        {related.length > 0 && (
          <div className="aside-block">
            <div className="aside-block__title">{t('relatedTitle')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {related.map((rt) => (
                <div key={rt.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <a href={ticketHref(rt.id)} title={rt.subject} style={{ color: 'inherit', textDecoration: 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span className="q-id">{rt.id}</span> {rt.subject}
                  </a>
                  {!ro && (
                    <button className="ai-inline" title={t('mergeInTitle')} onClick={() => setMergeTarget(rt.id)}>{t('mergeIn')}</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {!ro && (
          <div className="aside-block">
            <div className="aside-block__title">{t('merge')}</div>
            <p className="settings-hint" style={{ marginTop: 0 }}>{t('mergeHint')}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {/* Pick the target from the accessible open tickets — no typing an ID
                  by hand (error-prone). The related-tickets "Merge in" buttons above
                  pre-select here too. */}
              <Select
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
                options={[
                  { value: '', label: t('mergeSelect') },
                  ...allTickets
                    .filter((tk) => tk.id !== r.id && !isClosedStatus(tk.status))
                    .map((tk) => ({ value: tk.id, label: `${tk.id} · ${tk.subject}` })),
                ]}
              />
              <Button variant="secondary" size="sm" onClick={() => setMergeConfirm(true)} loading={merging} disabled={!mergeTarget.trim() || merging}>
                {t('mergeButton')}
              </Button>
            </div>
          </div>
        )}

        <div className="aside-block">
          <div className="aside-block__title">{t('tags')}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {r.tags.map((t2, i) => (
              <span key={t2} className="tag-chip">
                <Badge tone={TAG_TONES[i % TAG_TONES.length]}>{t2}</Badge>
                <button className="tag-chip__x" aria-label={t('removeTag', { tag: t2 })} onClick={() => act('removeTag', t2)}>
                  <Icon n="x" size={12} />
                </button>
              </span>
            ))}
            {r.tags.length === 0 && <span className="settings-hint">{t('noTags')}</span>}
          </div>
          <input
            className="tv-input"
            list="ticket-tag-suggestions"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitTag();
              }
            }}
            placeholder={t('addTagPlaceholder')}
          />
          <datalist id="ticket-tag-suggestions">
            {tagSuggestions.filter((tg) => !r.tags.includes(tg)).map((tg) => <option key={tg} value={tg} />)}
          </datalist>
        </div>

        <div className="aside-block">
          <div className="aside-block__title">{t('typeLabel')}</div>
          <Select
            value={r.type}
            onChange={(e) => act('type', e.target.value)}
            options={[
              { value: 'ticket', label: t('typeTicket') },
              { value: 'antrag', label: t('typeAntrag') },
            ]}
          />
        </div>

        {r.type === 'antrag' && (
          <div className="aside-block">
            <div className="aside-block__title">{t('antragTitle')}</div>
            <div className="aside-field">
              <label className="tv-field__label">{t('forWhom')}</label>
              <Input
                key={requestId}
                defaultValue={r.requestFields.forWhom ?? ''}
                placeholder={t('forWhomPlaceholder')}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v !== (r.requestFields.forWhom ?? '')) act('requestFields', { forWhom: v || null });
                }}
              />
            </div>
            <div className="aside-field">
              <label className="tv-field__label">{t('whatRequested')}</label>
              <Textarea
                key={requestId}
                defaultValue={r.requestFields.what ?? ''}
                rows={2}
                placeholder={t('whatRequestedPlaceholder')}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v !== (r.requestFields.what ?? '')) act('requestFields', { what: v || null });
                }}
              />
            </div>
            <div className="aside-field">
              <label className="tv-field__label">{t('approvedDocs')}</label>
              {(r.approvedDocs ?? []).length > 0 && (
                <div className="tl-attachments" style={{ marginBottom: 8 }}>
                  {(r.approvedDocs ?? []).map((a) => (
                    <span key={a.id} className="tl-att" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <a href={`/api/attachments/${a.id}`} target="_blank" rel="noreferrer" download={a.filename} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none', color: 'inherit' }}>
                        <Icon n="paperclip" size={14} />
                        <span className="tl-att__name">{a.filename}</span>
                      </a>
                      {!ro && (
                        <button className="ai-inline" title={t('removeDoc')} onClick={() => setRemoveDocConfirm({ id: a.id, name: a.filename })}>
                          <Icon n="x" size={13} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {!ro && (
                <>
                  <AttachmentPicker items={approvedUpload} onChange={setApprovedUpload} />
                  {uploadedIds(approvedUpload).length > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      style={{ marginTop: 8 }}
                      onClick={async () => {
                        await act('addApprovedDocs', uploadedIds(approvedUpload));
                        setApprovedUpload([]);
                      }}
                    >
                      {t('addDocs')}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {customDefs.length > 0 && (
          <div className="aside-block">
            <div className="aside-block__title">{t('details')}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <CustomFieldInputs
                fields={customDefs}
                values={r.customFields ?? {}}
                onChange={(k, v) => act('customFields', { [k]: v })}
              />
            </div>
          </div>
        )}
      </aside>

      <Modal
        open={!!reasonModal}
        title={t('resolveCloseTitle', { label: reasonModal?.label ?? '' })}
        onClose={() => setReasonModal(null)}
        width={460}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setReasonModal(null)}>{t('cancel')}</Button>
            <Button variant="primary" size="sm" onClick={confirmReason} loading={reasonBusy} disabled={!reasonText.trim() || reasonBusy}>{t('confirm')}</Button>
          </>
        }
      >
        <Textarea
          label={t('reason')}
          value={reasonText}
          onChange={(e) => setReasonText(e.target.value)}
          rows={4}
          autoFocus
          placeholder={t('reasonPlaceholder')}
          hint={t('reasonHint')}
        />
      </Modal>

      <Modal
        open={mergeConfirm}
        title={t('mergeConfirmTitle')}
        onClose={() => setMergeConfirm(false)}
        width={460}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setMergeConfirm(false)}>{t('cancel')}</Button>
            <Button variant="primary" size="sm" loading={merging} disabled={merging} onClick={async () => { setMergeConfirm(false); await doMerge(); }}>{t('mergeButton')}</Button>
          </>
        }
      >
        <p className="settings-hint" style={{ margin: 0 }}>{t('mergeConfirmBody', { target: mergeTarget.trim(), id: r.id })}</p>
      </Modal>

      <Modal
        open={!!removeDocConfirm}
        title={t('removeDocConfirmTitle')}
        onClose={() => setRemoveDocConfirm(null)}
        width={440}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setRemoveDocConfirm(null)}>{t('cancel')}</Button>
            <Button
              variant="danger"
              size="sm"
              loading={removingDoc}
              disabled={removingDoc}
              onClick={async () => {
                if (!removeDocConfirm) return;
                setRemovingDoc(true);
                try {
                  await act('removeApprovedDoc', removeDocConfirm.id);
                } finally {
                  setRemovingDoc(false);
                  setRemoveDocConfirm(null);
                }
              }}
            >
              {t('removeDoc')}
            </Button>
          </>
        }
      >
        <p className="settings-hint" style={{ margin: 0 }}>{t('removeDocConfirmBody', { name: removeDocConfirm?.name ?? '' })}</p>
      </Modal>
    </div>
  );
}
