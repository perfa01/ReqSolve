'use client';

/**
 * Modal for agents to create a ticket on a requester's behalf. Captures subject,
 * requester (with directory autocomplete), help topic, team/channel/priority,
 * due date, message, custom fields, and attachments, then submits via the store.
 */

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { AttachmentPicker, uploadedIds, type UploadItem } from '@/components/AttachmentPicker';
import { CustomFieldInputs, type CustomFieldDef } from '@/components/CustomFieldInputs';
import { useSession } from '@/lib/session';
import { useStore } from '@/lib/store';
import { useSystemSettings } from '@/lib/settings/client';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}

/** Ticket-creation modal; calls onCreated with the new ticket id on success. */
export function NewRequestModal({ open, onClose, onCreated }: Props) {
  const t = useTranslations('newRequest');
  const tc = useTranslations('common');
  const { createTicket } = useStore();
  const { departments } = useSession();
  const { priorities, channels } = useSystemSettings();
  const defaultPriority = priorities.find((p) => p.isDefault)?.key ?? 'normal';
  const enabledChannels = channels.filter((c) => c.enabled);
  const [subject, setSubject] = useState('');
  const [requester, setRequester] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [helpTopicId, setHelpTopicId] = useState('');
  const [topics, setTopics] = useState<{ id: string; name: string; departmentId: string | null; defaultPriority: string }[]>([]);
  const [channel, setChannel] = useState<string>('Email');
  const [priority, setPriority] = useState<string>(defaultPriority);
  const [dueAt, setDueAt] = useState('');
  const [message, setMessage] = useState('');
  // Ticket vs Antrag: 'auto' lets the AI decide on creation.
  const [type, setType] = useState<'auto' | 'ticket' | 'antrag'>('auto');
  const [forWhom, setForWhom] = useState('');
  const [whatRequested, setWhatRequested] = useState('');
  const [approvedDocs, setApprovedDocs] = useState<UploadItem[]>([]);
  const [customDefs, setCustomDefs] = useState<CustomFieldDef[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, unknown>>({});
  const [attachments, setAttachments] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Requester autocomplete from the captured user directory.
  type Match = { id: string; name: string; email: string; org: string | null };
  const [matches, setMatches] = useState<Match[]>([]);
  const [showSug, setShowSug] = useState(false);
  const pickedRef = useRef(false); // suppress the dropdown right after a selection

  // Debounced requester lookup; skipped once right after a pick to avoid re-opening the dropdown.
  useEffect(() => {
    if (pickedRef.current) {
      pickedRef.current = false;
      return;
    }
    const term = requester.trim();
    if (term.length < 2) {
      setMatches([]);
      return;
    }
    const id = setTimeout(async () => {
      try {
        const res = await fetch(`/api/requesters?q=${encodeURIComponent(term)}`, { cache: 'no-store' });
        if (res.ok) {
          setMatches(((await res.json()).requesters as Match[]).slice(0, 6));
          setShowSug(true);
        }
      } catch {
        /* ignore */
      }
    }, 200);
    return () => clearTimeout(id);
  }, [requester]);

  // On open, load active help topics and the custom fields flagged to show on the form.
  useEffect(() => {
    if (!open) return;
    fetch('/api/help-topics?active=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setTopics(d.topics))
      .catch(() => {});
    fetch('/api/custom-fields?active=1', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCustomDefs((d.fields as CustomFieldDef[]).filter((f) => f.showOnForm)))
      .catch(() => {});
  }, [open]);

  // Picking a topic pre-fills its team and default priority (the user can still change them).
  function pickTopic(id: string) {
    setHelpTopicId(id);
    const topic = topics.find((x) => x.id === id);
    if (topic) {
      if (topic.departmentId) setDepartmentId(topic.departmentId);
      if (topic.defaultPriority) setPriority(topic.defaultPriority);
    }
  }

  function pick(m: Match) {
    pickedRef.current = true;
    setRequester(m.name);
    setRequesterEmail(m.email);
    setShowSug(false);
  }

  const valid = subject.trim() && requester.trim() && message.trim();

  function reset() {
    setSubject('');
    setRequester('');
    setRequesterEmail('');
    setMatches([]);
    setShowSug(false);
    setDepartmentId('');
    setHelpTopicId('');
    setChannel('Email');
    setPriority(defaultPriority);
    setDueAt('');
    setMessage('');
    setType('auto');
    setForWhom('');
    setWhatRequested('');
    setApprovedDocs([]);
    setCustomValues({});
    setAttachments([]);
    setError(null);
  }

  async function submit() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const ticket = await createTicket({
      subject: subject.trim(),
      requesterName: requester.trim(),
      requesterEmail: requesterEmail.trim(),
      departmentId: departmentId || null,
      helpTopicId: helpTopicId || null,
      channel,
      priority,
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      message: message.trim(),
      customFields: customValues,
      attachmentIds: uploadedIds(attachments),
      // 'auto' → omit the type so the AI detects Ticket vs Antrag on creation.
      type: type === 'auto' ? undefined : type,
      requestFields: type === 'antrag' ? { forWhom: forWhom.trim() || null, what: whatRequested.trim() || null } : undefined,
      approvedDocIds: type === 'antrag' ? uploadedIds(approvedDocs) : undefined,
    });
    setBusy(false);
    if (!ticket) {
      setError(t('createError'));
      return;
    }
    reset();
    onCreated(ticket.id);
  }

  return (
    <Modal
      open={open}
      title={t('title')}
      onClose={onClose}
      width={580}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={onClose}>
            {tc('cancel')}
          </Button>
          <Button variant="primary" size="sm" onClick={submit} loading={busy} disabled={!valid || busy}>
            {t('createRequest')}
          </Button>
        </>
      }
    >
      <div className="form-grid">
        <Input label={t('subject')} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('subjectPlaceholder')} autoFocus />
        <Select
          label={t('type')}
          value={type}
          onChange={(e) => setType(e.target.value as 'auto' | 'ticket' | 'antrag')}
          options={[
            { value: 'auto', label: t('typeAuto') },
            { value: 'ticket', label: t('typeTicket') },
            { value: 'antrag', label: t('typeAntrag') },
          ]}
        />
        {type === 'antrag' && (
          <div className="form-grid" style={{ padding: 12, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' }}>
            <Input label={t('forWhom')} value={forWhom} onChange={(e) => setForWhom(e.target.value)} placeholder={t('forWhomPlaceholder')} />
            <Textarea label={t('whatRequested')} value={whatRequested} onChange={(e) => setWhatRequested(e.target.value)} rows={2} placeholder={t('whatRequestedPlaceholder')} />
            <div className="tv-field">
              <label className="tv-field__label">{t('approvedDocs')} <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>· {t('optional')}</span></label>
              <AttachmentPicker items={approvedDocs} onChange={setApprovedDocs} />
            </div>
            <span className="tv-field__hint">{t('antragAiHint')}</span>
          </div>
        )}
        <div className="form-row">
          <div className="combo">
            <Input
              label={t('requester')}
              value={requester}
              onChange={(e) => setRequester(e.target.value)}
              onFocus={() => matches.length && setShowSug(true)}
              onBlur={() => setTimeout(() => setShowSug(false), 150)}
              placeholder={t('requesterPlaceholder')}
              autoComplete="off"
            />
            {showSug && matches.length > 0 && (
              <ul className="combo__list">
                {matches.map((m) => (
                  <li key={m.id}>
                    <button type="button" className="combo__item" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(m)}>
                      <span className="combo__name">{m.name}</span>
                      <span className="combo__meta">{m.email}{m.org ? ` · ${m.org}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Input label={t('email')} type="email" value={requesterEmail} onChange={(e) => setRequesterEmail(e.target.value)} placeholder={t('emailPlaceholder')} />
        </div>
        {topics.length > 0 && (
          <Select
            label={t('helpTopic')}
            value={helpTopicId}
            onChange={(e) => pickTopic(e.target.value)}
            options={[{ value: '', label: t('none') }, ...topics.map((topic) => ({ value: topic.id, label: topic.name }))]}
          />
        )}
        <div className="form-row form-row--3">
          <Select
            label={t('team')}
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={[{ value: '', label: t('unassigned') }, ...departments.map((d) => ({ value: d.id, label: d.name }))]}
          />
          <Select label={t('channel')} value={channel} onChange={(e) => setChannel(e.target.value)} options={enabledChannels.map((c) => ({ value: c.key, label: c.label }))} />
          <Select label={t('priority')} value={priority} onChange={(e) => setPriority(e.target.value)} options={priorities.map((p) => ({ value: p.key, label: p.label }))} />
        </div>
        <div className="tv-field">
          <label className="tv-field__label" htmlFor="new-due">
            {t('dueDate')} <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>· {t('optional')}</span>
          </label>
          <input
            id="new-due"
            className="tv-input"
            type="datetime-local"
            value={dueAt}
            onChange={(e) => setDueAt(e.target.value)}
          />
          <span className="tv-field__hint">{t('dueDateHint')}</span>
        </div>
        <Textarea label={t('message')} value={message} onChange={(e) => setMessage(e.target.value)} rows={5} placeholder={t('messagePlaceholder')} />
        <CustomFieldInputs fields={customDefs} values={customValues} onChange={(k, v) => setCustomValues((cv) => ({ ...cv, [k]: v }))} />
        <div className="tv-field">
          <label className="tv-field__label">{t('attachments')} <span style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>· {t('optional')}</span></label>
          <AttachmentPicker items={attachments} onChange={setAttachments} />
        </div>
        {error && <div className="auth__error">{error}</div>}
      </div>
    </Modal>
  );
}
