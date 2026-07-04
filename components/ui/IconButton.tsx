/** IconButton — a square, icon-only button for toolbar and table-row actions.
 *  `label` is required and becomes the accessible name (aria-label + title). */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'plain' | 'solid';
  active?: boolean;
  label: string;
  children: ReactNode;
}

/** Square, icon-only button (toolbar actions, table row actions). */
export function IconButton({
  size = 'md',
  variant = 'plain',
  active = false,
  label,
  className = '',
  children,
  ...rest
}: IconButtonProps) {
  const classes = [
    'tv-iconbtn',
    `tv-iconbtn--${size}`,
    variant === 'solid' ? 'tv-iconbtn--solid' : '',
    active ? 'tv-iconbtn--active' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} aria-label={label} aria-pressed={active || undefined} {...rest}>
      {children}
    </button>
  );
}
