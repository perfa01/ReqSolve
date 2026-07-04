/** Avatar — a circular user marker. Shows an uploaded image when given a `src`,
 *  otherwise the person's initials on a deterministic tint derived from their
 *  name (so the same name always gets the same colour). */
import { useTranslations } from 'next-intl';
import type { HTMLAttributes } from 'react';

/* Deterministic, calm avatar tints (no reds/ambers — those mean status). */
const TINTS = ['#1f8376', '#2f6fed', '#6f5fd1', '#0f5249', '#4e5867', '#237a52'];

function tintFor(seed = ''): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

function initialsFrom(name = ''): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}

interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  name?: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  ring?: boolean;
}

/** Circular user avatar — image when available, deterministic initials otherwise. */
export function Avatar({ name = '', src, size = 'md', ring = false, className = '', ...rest }: AvatarProps) {
  const tc = useTranslations('common');
  const initials = initialsFrom(name);
  return (
    <span
      className={`tv-avatar tv-avatar--${size} ${ring ? 'tv-avatar--ring' : ''} ${className}`}
      style={!src ? ({ ['--_bg' as string]: tintFor(name) } as React.CSSProperties) : undefined}
      title={name || undefined}
      role="img"
      aria-label={name || tc('user')}
      {...rest}
    >
      {src ? <img src={src} alt={name} /> : initials}
    </span>
  );
}
