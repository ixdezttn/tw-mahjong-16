import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 3001);
const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'tw-mahjong-16-server' });
});

// 正式建置後託管前端靜態檔案，單一埠即可讓手機/電腦連線對戰
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const rooms = new RoomManager(io);

io.on('connection', (socket) => {
  socket.on('room:create', (payload, ack) => rooms.createRoom(socket.id, payload, ack));
  socket.on('room:join', (payload, ack) => rooms.joinRoom(socket.id, payload, ack));
  socket.on('room:rejoin', (payload, ack) => rooms.rejoinRoom(socket.id, payload, ack));
  socket.on('room:leave', () => rooms.leaveCurrentRoom(socket.id));
  socket.on('room:profile', (payload) => rooms.updateProfile(socket.id, payload?.name ?? '', payload?.characterId ?? ''));
  socket.on('game:start', () => rooms.startGame(socket.id));
  socket.on('game:nextHand', () => rooms.nextHand(socket.id));
  socket.on('game:discard', (tile: string) => rooms.discardTile(socket.id, tile));
  socket.on('game:claim', (action) => rooms.respondClaim(socket.id, action));
  socket.on('game:selfHu', () => rooms.selfHu(socket.id));
  socket.on('game:selfKong', (opt) => rooms.selfKong(socket.id, opt));
  socket.on('disconnect', () => rooms.handleDisconnect(socket.id));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🀄 台灣16張麻將伺服器啟動於 http://localhost:${PORT}`);
});
