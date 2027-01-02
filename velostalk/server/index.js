//velostalk/server/index.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

const online = new Map();

io.on('connection', (socket) => {
  const userId = socket.handshake.query.userId;
  console.log('🔗 Client connected:', userId, socket.id);

  if (!userId) {
    console.log('❌ No userId in query — disconnecting');
    socket.disconnect();
    return;
  }

  if (!online.has(userId)) online.set(userId, new Set());
  online.get(userId).add(socket.id);

  io.emit('presence', { userId, online: true });
  socket.emit('online-users', Array.from(online.keys()));

  console.log('👥 Online users:', Array.from(online.keys()));

  socket.on('message:new', (payload) => {
    const { receiverId } = payload;
    console.log('📨 message:new', payload.senderId, '→', receiverId);
    const targetSockets = online.get(receiverId);
    if (targetSockets) {
      targetSockets.forEach((sid) => {
        io.to(sid).emit('message:new', payload);
      });
    }
    const senderSockets = online.get(payload.senderId);
    if (senderSockets) {
      senderSockets.forEach((sid) => {
        if (sid !== socket.id) io.to(sid).emit('message:new', payload);
      });
    }
  });

  socket.on('disconnect', () => {
    console.log('❌ Client disconnected:', userId);
    const sockets = online.get(userId);
    if (sockets) {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        online.delete(userId);
        io.emit('presence', { userId, online: false });
        console.log('👥 Online users:', Array.from(online.keys()));
      }
    }
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Socket server running on :${PORT}`);
});