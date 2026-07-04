'use client';

/** Toast — transient notification system. A provider holds the queue and exposes
 *  a `toast(message, tone)` function via context that any component can call. */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Icon } from './Icon';

type ToastTone = 'success' | 'error' | 'info';
interface Toast {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastValue | null>(null);

const ICON: Record<ToastTone, string> = { success: 'check-circle-2', error: 'x', info: 'sparkles' };

function ToastItem({ t, onClose }: { t: Toast; onClose: () => void }) {
  const tc = useTranslations('common');
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);
  return (
    <div className={`toast toast--${t.tone}`} role="status">
      <span className="toast__icon">
        <Icon n={ICON[t.tone]} size={16} />
      </span>
      <span className="toast__msg">{t.message}</span>
      <button className="toast__close" aria-label={tc('dismiss')} onClick={onClose}>
        <Icon n="x" size={14} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((ts) => [...ts, { id, tone, message }]);
  }, []);

  const remove = useCallback((id: string) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} t={t} onClose={() => remove(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}
