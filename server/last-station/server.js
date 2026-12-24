// Last Station room server. Every player in a room shares a small "presence" object
// (name, look, position, actions, and for the host the whole game state). The server
// only relays presence; all game rules run in the host's browser.
const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const MAX_ROOM = 12, MAX_PRESENCE = 6000, NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
const rooms = new Map(); // name -> Map(id -> {ws, presence})
let nextId = 1;

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (req.url === '/' || req.url === '/stats') {
    let players = 0; for (const r of rooms.values()) players += r.size;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ game: 'Last Station', rooms: rooms.size, players }));
  }
  res.writeHead(404); res.end();
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(msg); };

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://x');
  const name = String(url.searchParams.get('room') || '').toLowerCase();
  if (!NAME_RE.test(name)) return ws.close(4000, 'bad room');
  let room = rooms.get(name);
  if (!room) { room = new Map(); rooms.set(name, room); }
  if (room.size >= MAX_ROOM) return ws.close(4001, 'room full');
  const id = (nextId++).toString(36) + Math.random().toString(36).slice(2, 8);
  const me = { ws, presence: {} };
  room.set(id, me);
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  send(ws, JSON.stringify({ t: 'hello', id, peers: [...room].filter(([k]) => k !== id).map(([k, v]) => [k, v.presence]) }));
  const others = (msg) => { for (const [k, v] of room) if (k !== id) send(v.ws, msg); };
  ws.on('message', (data) => {
    if (data.length > MAX_PRESENCE) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m && m.t === 'p' && m.p && typeof m.p === 'object' && !Array.isArray(m.p)) {
      for (const k of Object.keys(m.p)) { if (m.p[k] === null) delete me.presence[k]; else me.presence[k] = m.p[k]; }
      if (JSON.stringify(me.presence).length > MAX_PRESENCE) { me.presence = {}; return; }
      others(JSON.stringify({ t: 'p', id, p: m.p }));
    }
  });
  ws.on('close', () => {
    room.delete(id);
    if (!room.size) rooms.delete(name); else others(JSON.stringify({ t: 'bye', id }));
  });
});

// drop dead connections
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; try { ws.ping(); } catch { } }
}, 20000);

server.listen(PORT, () => console.log('Last Station room server on port ' + PORT));
