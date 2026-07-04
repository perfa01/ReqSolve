'use client';

/** TokenInput — edits a list of short string values as removable chips instead
 *  of an error-prone comma-separated text field. Type + Enter (or comma) adds a
 *  value; optional `suggestions` render as one-click quick-adds. Values are
 *  passed through `normalize` (e.g. lowercase, strip a leading dot) and
 *  de-duplicated. Styled to match ReqSolve's inputs; keyboard-accessible. */
import { useTranslations } from 'next-intl';
import { useState, type KeyboardEvent } from 'react';

interface TokenInputProps {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  normalize?: (s: string) => string;
  ariaLabel?: string;
}

export function TokenInput({ values, onChange, placeholder, suggestions = [], normalize = (s) => s.trim(), ariaLabel }: TokenInputProps) {
  const tc = useTranslations('common');
  const [draft, setDraft] = useState('');

  function add(raw: string) {
    const v = normalize(raw);
    if (!v) return;
    if (!values.includes(v)) onChange([...values, v]);
    setDraft('');
  }
  function remove(v: string) {
    onChange(values.filter((x) => x !== v));
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(draft);
    } else if (e.key === 'Backspace' && !draft && values.length) {
      remove(values[values.length - 1]);
    }
  }

  const remaining = suggestions.filter((s) => !values.includes(normalize(s)));

  return (
    <div className="token-input">
      <div className="token-input__box">
        {values.map((v) => (
          <span key={v} className="token-chip">
            {v}
            <button type="button" className="token-chip__x" aria-label={tc('removeItem', { item: v })} onClick={() => remove(v)}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </span>
        ))}
        <input
          className="token-input__field"
          value={draft}
          aria-label={ariaLabel}
          placeholder={values.length ? '' : placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft && add(draft)}
        />
      </div>
      {remaining.length > 0 && (
        <div className="token-suggests">
          {remaining.map((s) => (
            <button type="button" key={s} className="token-suggest" onClick={() => add(s)}>+ {s}</button>
          ))}
        </div>
      )}
    </div>
  );
}
