/** Button — the design system's action button. Variants map to the palette
 *  (primary/secondary/ghost/danger/brass); `loading` swaps the leading icon for
 *  a spinner and sets aria-busy. */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'brass';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

/** ReqSolve primary action button. */
export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  loading = false,
  leadingIcon = null,
  trailingIcon = null,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    'tv-btn',
    `tv-btn--${size}`,
    variant !== 'primary' ? `tv-btn--${variant}` : '',
    block ? 'tv-btn--block' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="tv-btn__spinner" aria-hidden="true" /> : leadingIcon}
      {children != null && <span>{children}</span>}
      {!loading && trailingIcon}
    </button>
  );
}
