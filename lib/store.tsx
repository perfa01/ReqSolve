'use client';

/**
 * Client data store.
 *
 * Tickets are served by the backend API (/api/tickets). Routing rules live in
 * the database too (/api/rules) and are managed by the admin screen directly.
 * Only the "Give AI instructions" chat transcript is kept locally (it is just a
 * conversation log).
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ChatMessage, Channel, RequestPriority, Ticket } from './types';

const CHAT_KEY = 'reqsolve.chat.v1';

const INTRO: ChatMessage = {
  id: 'intro',
  from: 'system',
  at: '',
  body:
    'Tell me what to do in plain language — e.g. “assign all email tickets to Peter” or “treat anything mentioning outage as urgent”. I’ll turn it into a rule you can review and save. It then runs automatically on new tickets.',
};

interface NewTicketInput {
  subject: string;
  requesterName: string;
  requesterEmail: string;
  departmentId: string | null;
  helpTopicId?: string | null;
  customFields?: Record<string, unknown>;
  channel: Channel;
  priority: RequestPriority;
  dueAt?: string | null;
  message: string;
  attachmentIds?: string[];
  type?: 'ticket' | 'antrag';
  requestFields?: { forWhom?: string | null; what?: string | null };
  approvedDocIds?: string[];
}

interface StoreValue {
  tickets: Ticket[];
  ticketsLoaded: boolean;
  refreshTickets: () => Promise<void>;
  createTicket: (input: NewTicketInput) => Promise<Ticket | null>;
  chat: ChatMessage[];
  addChatMessage: (msg: Omit<ChatMessage, 'id'>) => string;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Provides the client data store: the polled ticket list plus the local AI-instructions chat. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketsLoaded, setTicketsLoaded] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>([INTRO]);

  const refreshTickets = useCallback(async () => {
    try {
      const res = await fetch('/api/tickets', { cache: 'no-store' });
      if (res.ok) setTickets((await res.json()).tickets as Ticket[]);
    } catch {
      /* keep last known list */
    } finally {
      setTicketsLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshTickets();
    // Live inbox: poll every 15s so new tickets and email replies appear without
    // a manual refresh. Pauses while the tab is hidden to avoid wasted requests.
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') refreshTickets();
    }, 15_000);
    return () => clearInterval(id);
  }, [refreshTickets]);

  const createTicket = useCallback(
    async (input: NewTicketInput): Promise<Ticket | null> => {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) return null;
      const ticket = (await res.json()).ticket as Ticket;
      await refreshTickets();
      return ticket;
    },
    [refreshTickets],
  );

  // Chat transcript persists locally.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CHAT_KEY);
      if (raw) setChat(JSON.parse(raw) as ChatMessage[]);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(CHAT_KEY, JSON.stringify(chat));
    } catch {
      /* ignore */
    }
  }, [chat]);

  const addChatMessage = useCallback((msg: Omit<ChatMessage, 'id'>): string => {
    const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setChat((c) => [...c, { ...msg, id }]);
    return id;
  }, []);

  const value = useMemo<StoreValue>(
    () => ({ tickets, ticketsLoaded, refreshTickets, createTicket, chat, addChatMessage }),
    [tickets, ticketsLoaded, refreshTickets, createTicket, chat, addChatMessage],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Accesses the data store; throws if used outside a StoreProvider. */
export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within a StoreProvider');
  return ctx;
}
