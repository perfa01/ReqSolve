'use client';

/**
 * Admin screen for editing the system's transactional email templates (e.g.
 * ticket received, reply, resolution). Each template type pairs a server-defined
 * definition (label, description, available variables) with the saved subject /
 * body / enabled flag, edited per card and persisted individually.
 */

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/Toast';

// Server-defined template metadata: its variables and built-in default copy.
interface TemplateDef { type: string; label: string; desc: string; vars: string[]; defaultSubject: string; defaultBody: string }
// The org's saved override for a template type, plus its enabled state.
interface Template { type: string; subject: string; body: string; enabled: boolean; updatedAt: string }

/** Editable card for one template type: subject/body fields, an enabled toggle,
 *  and a variable reference. Lifts saves up via `onSaved` to keep the list in sync. */
function Card({ def, tpl, onSaved }: { def: TemplateDef; tpl: Template; onSaved: (t: Template) => void }) {
  const t = useTranslations('emailTemplates');
  const tc = useTranslations('common');
  const { toast } = useToast();
  const [subject, setSubject] = useState(tpl.subject);
  const [body, setBody] = useState(tpl.body);
  const [enabled, setEnabled] = useState(tpl.enabled);
  const [busy, setBusy] = useState(false);

  // Enable the Save button only when subject/body differ from the saved copy.
  const dirty = subject !== tpl.subject || body !== tpl.body;

  async function save(patch: Record<string, unknown>) {
    setBusy(true);
    const res = await fetch(`/api/email-templates/${def.type}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    setBusy(false);
    if (!res.ok) { toast((await res.json().catch(() => ({}))).error || t('couldNotSave'), 'error'); return; }
    const saved = (await res.json()).template as Template;
    onSaved(saved);
    setSubject(saved.subject); setBody(saved.body); setEnabled(saved.enabled);
    toast(t('saved'), 'success');
  }

  async function toggle() {
    const next = !enabled;
    setEnabled(next);
    await save({ enabled: next });
  }

  return (
    <div className="settings-section">
      <div className="active-rule__top" style={{ marginBottom: 4 }}>
        <div>
          <h3 className="settings-section__title" style={{ marginBottom: 2 }}>{def.label}</h3>
          <p className="settings-hint" style={{ margin: 0 }}>{def.desc}</p>
        </div>
        <button role="switch" aria-checked={enabled} className={'switch' + (enabled ? ' switch--on' : '')} onClick={toggle} disabled={busy} title={enabled ? t('enabled') : t('disabled')}><span className="switch__knob" /></button>
      </div>

      <div style={{ marginTop: 12 }}>
        <Input label={t('subject')} value={subject} onChange={(e) => setSubject(e.target.value)} />
        <div style={{ marginTop: 12 }}>
          <Textarea label={t('body')} value={body} onChange={(e) => setBody(e.target.value)} rows={8} />
        </div>
        <p className="settings-hint" style={{ marginTop: 8 }}>
          {t('variables')} {def.vars.map((v) => <code key={v} style={{ marginRight: 6 }}>{`{{${v}}}`}</code>)}
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          <Button variant="primary" size="sm" onClick={() => save({ subject, body })} loading={busy} disabled={!dirty} leadingIcon={<Icon n="check" size={15} />}>{tc('save')}</Button>
        </div>
      </div>
    </div>
  );
}

/** Lists all transactional email templates as editable cards. */
export function EmailTemplatesScreen() {
  const t = useTranslations('emailTemplates');
  const [defs, setDefs] = useState<TemplateDef[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);

  async function load() {
    const res = await fetch('/api/email-templates', { cache: 'no-store' });
    if (res.ok) {
      const d = await res.json();
      setDefs(d.defs as TemplateDef[]);
      setTemplates(d.templates as Template[]);
    }
  }
  // Fetch definitions + saved templates once on mount.
  useEffect(() => { load(); }, []);

  return (
    <div className="settings-screen" style={{ maxWidth: 680 }}>
      <div className="settings-section" style={{ borderBottom: 'none', paddingBottom: 0 }}>
        <h2 className="settings-section__title">{t('title')}</h2>
        <p className="settings-hint">{t('intro')}</p>
      </div>
      {defs.map((def) => {
        const tpl = templates.find((x) => x.type === def.type);
        return tpl ? <Card key={def.type} def={def} tpl={tpl} onSaved={(saved) => setTemplates((ts) => ts.map((x) => (x.type === saved.type ? saved : x)))} /> : null;
      })}
    </div>
  );
}
