'use client';

/**
 * Client session context.
 *
 * Holds the signed-in account, the list of user accounts (for assignment /
 * watchers), and the configurable departments. The admin screens call the
 * refreshers after mutations.
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { Account, Department } from './types';

interface SessionValue {
  user: Account;
  setUser: (u: Account) => void;
  users: Account[];
  activeUsers: Account[];
  /** Teams (internally still "departments"): color, ticket routing, members. */
  departments: Department[];
  refreshUsers: () => Promise<void>;
  refreshDepartments: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

/** Provides the session context: signed-in user plus refreshable user/team lists. */
export function SessionProvider({ initialUser, children }: { initialUser: Account; children: ReactNode }) {
  const [user, setUser] = useState<Account>(initialUser);
  const [users, setUsers] = useState<Account[]>([initialUser]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const refreshUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/users', { cache: 'no-store' });
      if (res.ok) setUsers((await res.json()).users as Account[]);
    } catch {
      /* keep last known list */
    }
  }, []);

  const refreshDepartments = useCallback(async () => {
    try {
      const res = await fetch('/api/departments', { cache: 'no-store' });
      if (res.ok) setDepartments((await res.json()).departments as Department[]);
    } catch {
      /* keep last known list */
    }
  }, []);

  useEffect(() => {
    refreshUsers();
    refreshDepartments();
  }, [refreshUsers, refreshDepartments]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  }, []);

  const activeUsers = users.filter((u) => u.active);

  return (
    <SessionContext.Provider
      value={{ user, setUser, users, activeUsers, departments, refreshUsers, refreshDepartments, logout }}
    >
      {children}
    </SessionContext.Provider>
  );
}

/** Accesses the session context; throws if used outside a SessionProvider. */
export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within a SessionProvider');
  return ctx;
}
