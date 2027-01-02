//velostalk/lib/socket.ts
import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function connectSocket(userId: string, url: string): Socket {
  if (socket) socket.disconnect();
  socket = io(url, {
    query: { userId },
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    console.log('✅ Socket connected, id:', socket?.id);
  });

  socket.on('connect_error', (err) => {
    console.error('❌ Socket connect_error:', err.message);
  });

  socket.on('disconnect', (reason) => {
    console.log('🔌 Socket disconnected:', reason);
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}