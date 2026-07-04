'use client';

/** ConfirmDialog — a promise-based confirm() modal exposed via context, so any
 *  component can `await confirm({...})` for a yes/no (e.g. before a delete)
 *  instead of wiring up its own dialog state. */
import { useTranslations } from 'next-intl';
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<ConfirmFn | null>(null);

/** In-app replacement for window.confirm — returns a promise that resolves on choice. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOpts(null);
  };

  const tc = useTranslations('common');
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={!!opts}
        title={opts?.title ?? ''}
        onClose={() => finish(false)}
        width={440}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => finish(false)}>
              {opts?.cancelLabel ?? tc('cancel')}
            </Button>
            <Button variant={opts?.danger ? 'danger' : 'primary'} size="sm" onClick={() => finish(true)}>
              {opts?.confirmLabel ?? tc('confirm')}
            </Button>
          </>
        }
      >
        <p className="confirm__message">{opts?.message}</p>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a ConfirmProvider');
  return ctx;
}
