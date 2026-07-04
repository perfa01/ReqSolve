/** Select — a native <select> styled to match ReqSolve's inputs (custom chevron).
 *  Accepts either an `options` array (strings or {value,label}) or raw children
 *  (e.g. <optgroup>s) for grouped lists. */
import type { SelectHTMLAttributes } from 'react';

type Option = string | { value: string; label: string };

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  options?: Option[];
}

/** Native select, styled to match ReqSolve inputs. */
export function Select({ label, hint, id, className = '', options = [], children, ...rest }: SelectProps) {
  const selId = id || (label ? `tv-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);
  return (
    <div className={`tv-field ${className}`}>
      {label && (
        <label className="tv-field__label" htmlFor={selId}>
          {label}
        </label>
      )}
      <div className="tv-selectwrap">
        <select id={selId} className="tv-select" {...rest}>
          {children ||
            options.map((o) => {
              const value = typeof o === 'string' ? o : o.value;
              const text = typeof o === 'string' ? o : o.label;
              return (
                <option key={value} value={value}>
                  {text}
                </option>
              );
            })}
        </select>
        <span className="tv-selectwrap__chev" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>
      {hint && <span className="tv-field__hint">{hint}</span>}
    </div>
  );
}
