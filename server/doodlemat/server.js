'use strict';
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const express = require('express');
const { Server } = require('socket.io');
const { Room } = require('./game/room');
const { languages } = require('./game/words');
const { publicRooms } = require('./game/config');

const PORT = Number(process.env.PORT) || 3000;
const MAX_ROOMS = 2000;

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));
app.get('/healthz', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = http.createServer(app);
const io = new Server(server, {
  // The page is served from chris2pr.com (or opened as a file) and talks to this server. No cookies are used.
  cors: { origin: '*' },
  maxHttpBufferSize: 100_000, pingInterval: 10_000, pingTimeout: 10_000
});

const rooms = new Map();        // code -> Room
const sockets = new Map();      // player id -> socket

function makeRoom(isPublic, lang) {
  if (rooms.size >= MAX_ROOMS) return null;
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do code = Array.from({ length: 6 }, () => alphabet[crypto.randomInt(alphabet.length)]).join(''); while (rooms.has(code));
  const room = new Room({
    code, isPublic, lang,
    send: (id, event, data) => sockets.get(id)?.emit(event, data),
    onRemoved: id => {
      const s = sockets.get(id);
      if (s) { s.data.room = s.data.playerId = null; sockets.delete(id); }
    },
    onEmpty: r => rooms.delete(r.code)
  });
  rooms.set(code, room);
  return room;
}

const cleanText = (v, max) => [...String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, max).join('').trim();
const cleanId = v => (typeof v === 'string' && /^[\w-]{8,64}$/.test(v) ? v : crypto.randomUUID());
const cleanAvatar = a => [0, 1, 2, 3].map(i => (Array.isArray(a) && Number.isInteger(a[i]) && a[i] >= 0 && a[i] < 32 ? a[i] : 0));

// Allows `burst` events at once, refilling at `perSecond`.
function limiter(burst, perSecond) {
  let tokens = burst, last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(burst, tokens + (now - last) / 1000 * perSecond);
    last = now;
    if (tokens < 1) return false;
    tokens--;
    return true;
  };
}

io.on('connection', socket => {
  const chatLimit = limiter(8, 2), drawLimit = limiter(120, 60), otherLimit = limiter(30, 5), joinLimit = limiter(6, 0.5);

  function attach(room, player) {
    const old = sockets.get(player.id);
    if (old && old !== socket) { old.data.room = old.data.playerId = null; old.emit('removed', 'elsewhere'); }
    sockets.set(player.id, socket);
    socket.data.room = room;
    socket.data.playerId = player.id;
  }
  function detach() {
    const { room, playerId } = socket.data;
    socket.data.room = socket.data.playerId = null;
    if (sockets.get(playerId) === socket) sockets.delete(playerId);
    return { room, playerId };
  }

  socket.on('join', (req, reply) => {
    if (typeof reply !== 'function') return;
    if (!req || typeof req !== 'object') return reply({ error: 'Something went wrong. Reload the page and try again.' });
    if (!joinLimit()) return reply({ error: 'Too many tries. Wait a few seconds and try again.' });
    if (socket.data.room) { const { room, playerId } = detach(); room.remove(playerId); }

    const token = cleanId(req.token), device = cleanId(req.device);
    let room;
    if (req.action === 'create') room = makeRoom(false, req.lang);
    else if (req.action === 'play') {
      if (!publicRooms) return reply({ error: 'Public rooms are turned off.' });
      const lang = languages.some(l => l.id === req.lang) ? req.lang : 'en';
      room = [...rooms.values()].filter(r => r.isPublic && r.settings.lang === lang && !r.isFull && !r.banned.has(device))
        .sort((a, b) => b.players.size - a.players.size)[0] || makeRoom(true, lang);
    } else {
      room = rooms.get(String(req.code).toUpperCase());
      if (!room) return reply({ error: 'There is no room with that code. Check the code, or create your own room.', gone: true });
    }
    if (!room) return reply({ error: 'The server is full right now. Try again in a few minutes.' });
    if (room.banned.has(device)) return reply({ error: "You can't join this room because you were removed from it.", gone: true });

    // Same tab coming back after a reload or a dropped connection: keep the seat and score.
    let player = room.byToken(token);
    if (player && (req.rejoin || !player.connected)) {
      attach(room, player);
      room.reconnect(player);
      return reply({ snapshot: room.snapshot(player) });
    }
    if (req.onlyRejoin) return reply({ error: '', gone: true });
    if (room.isFull) return reply({ error: 'That room is full.' });
    const name = cleanText(req.name, 20) || `Player ${crypto.randomInt(100, 1000)}`;
    player = room.add({ name, avatar: cleanAvatar(req.avatar), token: player ? crypto.randomUUID() : token, device });
    attach(room, player);
    reply({ snapshot: room.snapshot(player) });
  });

  // Runs a handler only when this socket is seated in a room and under its rate limit.
  const on = (event, limit, fn) => socket.on(event, (...args) => {
    const { room, playerId } = socket.data;
    if (room && limit()) fn(room, playerId, ...args);
  });
  on('settings', otherLimit, (r, id, patch) => r.updateSettings(id, patch));
  on('start', otherLimit, (r, id, reply) => { const error = r.start(id); if (typeof reply === 'function') reply({ error }); });
  on('choose', otherLimit, (r, id, i) => r.choose(id, i));
  on('draw', drawLimit, (r, id, ops) => r.draw(id, ops));
  on('undo', drawLimit, (r, id) => r.undo(id));
  on('rate', otherLimit, (r, id, liked) => r.rate(id, liked === true));
  on('votekick', otherLimit, (r, id, target) => r.votekick(id, target));
  on('kick', otherLimit, (r, id, target) => r.hostKick(id, target, false));
  on('ban', otherLimit, (r, id, target) => r.hostKick(id, target, true));
  socket.on('chat', text => {
    const { room, playerId } = socket.data;
    if (!room) return;
    if (chatLimit()) room.chat(playerId, text);
    else socket.emit('chat', { kind: 'info', text: 'Slow down a little. That message was not sent.' });
  });
  socket.on('leave', () => { if (socket.data.room) { const { room, playerId } = detach(); room.remove(playerId); } });
  socket.on('disconnect', () => { if (socket.data.room) { const { room, playerId } = detach(); room.disconnect(playerId); } });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Doodlemat is running at http://localhost:${PORT}`);
    for (const list of Object.values(os.networkInterfaces()))
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`On the same Wi-Fi: http://${a.address}:${PORT}`);
  });
}
module.exports = { server, io, rooms };
