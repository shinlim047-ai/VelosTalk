//velostalk/lib/session.tsx
//velostalk/lib/session.tsx
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { clearSession, loadSession, Session } from './auth';

type Ctx = {
  session: Session | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const s = await loadSession();
    setSession(s);
  };

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  const signOut = async () => {
    await clearSession();
    setSession(null);
  };

  return (
    <SessionContext.Provider value={{ session, loading, signOut, refresh }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}