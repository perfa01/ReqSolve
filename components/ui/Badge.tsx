/** Badge — a small status label or count chip. Tones map to the semantic
 *  palette (success/warning/danger/etc.); used for statuses, counts and tags. */
import type { HTMLAttributes, ReactNode } from 'react';

type Tone = 'neutral' | 'brand' | 'info' | 'success' | 'warning' | 'danger' | 'accent' | 'count';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  children: ReactNode;
}

/** Small label or count chip. Tones map to the semantic palette. */
export function Badge({ tone = 'neutral', className = '', children, ...rest }: BadgeProps) {
  return (
    <span className={`tv-badge tv-badge--${tone} ${className}`} {...rest}>
      {children}
    </span>
  );
}
