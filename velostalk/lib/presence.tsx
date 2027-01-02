//velostalk/lib/presence.tsx
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { connectSocket, disconnectSocket } from './socket';
import { useSession } from './session';

type PresenceCtx = {
  onlineUsers: Set<string>;
};

const PresenceContext = createContext<PresenceCtx>({ onlineUsers: new Set() });

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { session } = useSession();
  const userId = session?.userId;
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

  // connect after login, disconnect on logout
  useEffect(() => {
    const url = process.env.EXPO_PUBLIC_SOCKET_URL;
    if (!userId || !url) return;

    const socket = connectSocket(userId, url);

    socket.on('presence', (data: { userId: string; online: boolean }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        if (data.online) next.add(data.userId);
        else next.delete(data.userId);
        return next;
      });
    });

    socket.on('online-users', (ids: string[]) => {
      setOnlineUsers(new Set(ids));
    });

    socket.on('disconnect', () => setOnlineUsers(new Set()));

    return () => {
      disconnectSocket();
      setOnlineUsers(new Set());
    };
  }, [userId]);

  return (
    <PresenceContext.Provider value={{ onlineUsers }}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence() {
  return useContext(PresenceContext);
}