import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server as SocketIOServer } from 'socket.io';

import { db } from './db.js';
import { verifyToken } from './auth.js';
import { serializeProfile } from './serialize.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import shopRoutes from './routes/shop.js';
import passRoutes from './routes/pass.js';
import { GameRoom } from './game/GameRoom.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/shop', shopRoutes);
app.use('/api/pass', passRoutes);

app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

const server = http.createServer(app);
const io = new SocketIOServer(server, { cors: { origin: '*' } });

const room = new GameRoom(io);

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const payload = token && verifyToken(token);
  if (!payload) return next(new Error('unauthorized'));
  socket.data.userId = payload.sub;
  next();
});

io.on('connection', (socket) => {
  socket.on('join_match', () => {
    const acc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(socket.data.userId);
    if (!acc) return;
    room.addHuman(socket, acc);
  });

  socket.on('input', (input) => {
    if (input && typeof input === 'object') room.handleInput(socket, input);
  });

  socket.on('leave_match', () => {
    room.removeHuman(socket);
  });

  socket.on('request_profile', () => {
    socket.emit('profile', { profile: serializeProfile(socket.data.userId) });
  });

  socket.on('disconnect', () => {
    room.removeHuman(socket);
  });
});

server.listen(PORT, () => {
  console.log(`RIFTFALL.IO server listening on port ${PORT}`);
});
