'use client';

/** Public request form (/form) — the unauthenticated intake page. Loads the
 *  admin-configured form (fields, topics, intro), then POSTs a new ticket to
 *  /api/public/submit. Includes a honeypot field for basic spam protection. */
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

interface FieldDef { id: string; key: string; label: string; type: string; options: string[]; required: boolean }
interface FormConfig { title: string; intro: string; confirmation: string; showHelpTopic: boolean; topics: { id: string; name: string }[]; fields: FieldDef[] }

export default function PublicForm() {
  const t = useTranslations('publicForm');
  const [cfg, setCfg] = useState<FormConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [helpTopicId, setHelpTopicId] = useState('');
  const [company, setCompany] = useState(''); // honeypot
  const [custom, setCustom] = useState<Record<string, unknown>>({});

  useEffect(() => {
    fetch('/api/public/form', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setCfg(d))
      .catch(() => setUnavailable(true));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch('/api/public/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, subject, message, helpTopicId: helpTopicId || undefined, company, customFields: custom }),
    });
    setBusy(false);
    if (res.ok) { setDone('ok'); return; }
    setError((await res.json().catch(() => ({}))).error || t('submitError'));
  }

  if (unavailable) return <div className="auth"><div className="auth__card"><p className="auth__sub">{t('unavailable')}</p></div></div>;
  if (!cfg) return <div className="auth"><div className="auth__card"><p className="auth__sub">{t('loading')}</p></div></div>;
  if (done) return <div className="auth"><div className="auth__card"><h1 className="auth__title">{t('receivedTitle')}</h1><p className="auth__sub">{cfg.confirmation}</p></div></div>;

  return (
    <div className="auth">
      <div className="auth__card" style={{ maxWidth: 520 }}>
        <h1 className="auth__title">{cfg.title}</h1>
        {cfg.intro && <p className="auth__sub">{cfg.intro}</p>}
        <form onSubmit={submit} className="auth__form">
          <input style={{ display: 'none' }} tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} aria-hidden />
          <label className="tv-field"><span className="tv-field__label">{t('name')}</span>
            <input className="tv-input" value={name} onChange={(e) => setName(e.target.value)} required /></label>
          <label className="tv-field"><span className="tv-field__label">{t('email')}</span>
            <input className="tv-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          {cfg.showHelpTopic && cfg.topics.length > 0 && (
            <label className="tv-field"><span className="tv-field__label">{t('topic')}</span>
              <select className="tv-input" value={helpTopicId} onChange={(e) => setHelpTopicId(e.target.value)}>
                <option value="">{t('choose')}</option>
                {cfg.topics.map((tp) => <option key={tp.id} value={tp.id}>{tp.name}</option>)}
              </select></label>
          )}
          <label className="tv-field"><span className="tv-field__label">{t('subject')}</span>
            <input className="tv-input" value={subject} onChange={(e) => setSubject(e.target.value)} required /></label>
          <label className="tv-field"><span className="tv-field__label">{t('message')}</span>
            <textarea className="tv-input tv-textarea" rows={5} value={message} onChange={(e) => setMessage(e.target.value)} required /></label>
          {cfg.fields.map((f) => (
            <label className="tv-field" key={f.id}>
              <span className="tv-field__label">{f.label}{f.required ? ' *' : ''}</span>
              {f.type === 'textarea' ? (
                <textarea className="tv-input tv-textarea" rows={3} required={f.required} value={(custom[f.key] as string) ?? ''} onChange={(e) => setCustom({ ...custom, [f.key]: e.target.value })} />
              ) : f.type === 'select' ? (
                <select className="tv-input" required={f.required} value={(custom[f.key] as string) ?? ''} onChange={(e) => setCustom({ ...custom, [f.key]: e.target.value })}>
                  <option value="">—</option>
                  {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : f.type === 'checkbox' ? (
                <input type="checkbox" checked={!!custom[f.key]} onChange={(e) => setCustom({ ...custom, [f.key]: e.target.checked })} />
              ) : (
                <input className="tv-input" type={f.type === 'number' ? 'number' : 'text'} required={f.required} value={(custom[f.key] as string) ?? ''} onChange={(e) => setCustom({ ...custom, [f.key]: e.target.value })} />
              )}
            </label>
          ))}
          {error && <div className="auth__error">{error}</div>}
          <button type="submit" className="tv-btn tv-btn--md" disabled={busy}>{busy ? t('submitting') : t('submit')}</button>
        </form>
      </div>
    </div>
  );
}
