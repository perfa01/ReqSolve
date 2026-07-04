'use client';

/** Providers — wraps the authenticated app in the client-side context providers
 *  (session, system settings, toast, confirm) so screens can consume them. */
import type { ReactNode } from 'react';
import { SessionProvider } from '@/lib/session';
import { StoreProvider } from '@/lib/store';
import { SystemSettingsProvider } from '@/lib/settings/client';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import type { Account } from '@/lib/types';

/** Client provider stack for the authenticated app. */
export function Providers({ initialUser, children }: { initialUser: Account; children: ReactNode }) {
  return (
    <SessionProvider initialUser={initialUser}>
      <SystemSettingsProvider>
        <StoreProvider>
          <ToastProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </ToastProvider>
        </StoreProvider>
      </SystemSettingsProvider>
    </SessionProvider>
  );
}
