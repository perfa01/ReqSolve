'use client';

/** Modal — the design system's dialog: a centered card over a backdrop, with an
 *  optional title and footer, closable via Escape or backdrop click. */
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { IconButton } from './IconButton';
import { Icon } from './Icon';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

/** Centered modal dialog with a scrim. Closes on Escape or scrim click. */
export function Modal({ open, title, onClose, children, footer, width = 520 }: ModalProps) {
  const tc = useTranslations('common');
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-scrim" onMouseDown={onClose}>
      <div
        className="modal"
        style={{ maxWidth: width }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal__head">
          <h2 className="modal__title">{title}</h2>
          <IconButton label={tc('close')} size="sm" onClick={onClose}>
            <Icon n="x" size={18} />
          </IconButton>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>
  );
}
