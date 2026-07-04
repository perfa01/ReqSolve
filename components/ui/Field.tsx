/** Form field primitives (Input, Textarea): a labelled control with an optional
 *  hint, styled to match the rest of ReqSolve's inputs. Used across every form. */
import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
}

/** Single-line text input, styled to match ReqSolve selects. */
export function Input({ label, hint, id, className = '', ...rest }: InputProps) {
  const fid = id || (label ? `tv-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);
  return (
    <div className={`tv-field ${className}`}>
      {label && (
        <label className="tv-field__label" htmlFor={fid}>
          {label}
        </label>
      )}
      <input id={fid} className="tv-input" {...rest} />
      {hint && <span className="tv-field__hint">{hint}</span>}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
}

/** Multi-line text input. */
export function Textarea({ label, hint, id, className = '', ...rest }: TextareaProps) {
  const fid = id || (label ? `tv-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);
  return (
    <div className={`tv-field ${className}`}>
      {label && (
        <label className="tv-field__label" htmlFor={fid}>
          {label}
        </label>
      )}
      <textarea id={fid} className="tv-input tv-textarea" {...rest} />
      {hint && <span className="tv-field__hint">{hint}</span>}
    </div>
  );
}
