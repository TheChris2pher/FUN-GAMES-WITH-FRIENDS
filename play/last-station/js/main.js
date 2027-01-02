// Last Station: game loop, multiplayer (room presence), host logic and UI.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld, loadKit, CARS, STATIONS, TEAM, FIRE_SPOTS, BELL, VALVE, VENTS, carX, jointX, leverPos, L } from './world.js';
import { makeChar, makeDowned, LOOK_OPTS, randomLook, cleanLook, TOP, loadPeople } from './chars.js';
import { openTask, closeTask, taskOpen } from './tasks.js';
import { initPad } from './pad.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (a, r = Math.random) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = { get(k, d) { try { const v = localStorage.getItem('ls_' + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ls_' + k, JSON.stringify(v)); } catch { } } };
const TASKS_EACH = 5;

// ---------------- renderer ----------------
$('bootMsg').textContent = 'Coupling the carriages…';
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const camera = new THREE.PerspectiveCamera(50, 1, .1, 900);
await loadKit();
const world = buildWorld(scene);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// ---------------- audio ----------------
let AC = null, muted = store.get('mute', false), chugT = 0;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { } } if (AC && AC.state === 'suspended') AC.resume().catch(() => { }); }
function tone(f, d = .15, type = 'sine', v = .15, f2) {
  if (!AC || muted) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
}
function noiseBurst(d = .08, v = .05, freq = 900) {
  if (!AC || muted) return; const t = AC.currentTime, n = AC.sampleRate * d, b = AC.createBuffer(1, n, AC.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = v;
  s.connect(f).connect(g).connect(AC.destination); s.start(t);
}
const sfx = k => ({
  tick: () => tone(880, .06, 'square', .05), bad: () => tone(160, .2, 'sawtooth', .08), done: () => { tone(660, .12, 'triangle', .12); setTimeout(() => tone(990, .2, 'triangle', .12), 110); },
  alarm: () => { tone(520, .3, 'square', .07, 380); setTimeout(() => tone(520, .3, 'square', .07, 380), 380); }, bell: () => { tone(1320, 1.2, 'sine', .16); tone(1980, .8, 'sine', .06); },
  thud: () => { tone(90, .3, 'sine', .3, 40); noiseBurst(.2, .12, 300); }, vent: () => noiseBurst(.35, .1, 1800), win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, .3, 'triangle', .14), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, .4, 'sawtooth', .07), i * 200)),
  step: () => noiseBurst(.05, .045, 260 + Math.random() * 120),
  horn: () => { tone(220, 1.1, 'sawtooth', .05); tone(277, 1.1, 'sawtooth', .04); tone(330, 1.1, 'sawtooth', .035); },
  hiss: () => noiseBurst(.6, .05, 5000),
  pop: () => tone(740, .08, 'sine', .08, 980),
  join: () => { tone(523, .12, 'triangle', .09); setTimeout(() => tone(784, .16, 'triangle', .09), 90); },
  beep: () => tone(1046, .09, 'square', .05),
  clank: () => { tone(140, .25, 'square', .08, 70); noiseBurst(.15, .1, 1200); },
  whoosh: () => noiseBurst(.9, .06, 600),
  vote: () => tone(600, .1, 'triangle', .1, 900),
  heart: () => { tone(60, .12, 'sine', .35, 40); setTimeout(() => tone(55, .1, 'sine', .25, 38), 160); },
  tone0: () => tone(330, .25, 'triangle', .12), tone1: () => tone(440, .25, 'triangle', .12), tone2: () => tone(554, .25, 'triangle', .12), tone3: () => tone(660, .25, 'triangle', .12),
}[k] || (() => { }))();

// ---------------- UI helpers ----------------
let toastT = 0;
function toast(t, ms = 2600) { const e = $('toast'); e.textContent = t; e.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.add('hide'), ms); }
const show = (id, on) => $(id).classList.toggle('hide', !on);
// Redraw an element only when its HTML really changed, so buttons are not replaced under the player's finger.
const setHTML = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------- local player ----------------
const me = { name: store.get('name', ''), look: cleanLook(store.get('look', randomLook())), x: carX(2), z: .4, rot: 0, moving: false };
let myAvatar = null;
function rebuildMe() { if (myAvatar) { scene.remove(myAvatar.root); myAvatar.dispose(); } myAvatar = makeChar(me.look); scene.add(myAvatar.root); }
rebuildMe();
window.claude?.hot?.snapshot?.(() => ({ name: me.name, look: me.look }));
const hotData = window.claude?.hot?.data;
if (hotData?.look) { me.look = cleanLook(hotData.look); me.name = hotData.name || me.name; rebuildMe(); }

// ---------------- network ----------------
let room = null, R = null, solo = false, myPeer = 'me', inRoom = false, roomCode = '';
const local = {};          // my presence object
const seenAct = {}, names = {};
let acts = [], actSeq = 0, chatSeq = 0, myChat = [];
let H = null, G = null, lastGFromHost = null;  // H = authoritative state (host only), G = state everyone renders

function pres(patch) {
  for (const k in patch) { if (patch[k] === null) delete local[k]; else local[k] = patch[k]; }
  if (R) R.presence(patch).catch(() => { });
}
function others() {
  if (!R) return [];
  return R.peers().filter(p => !p.sameTab && p.kind === 'viewer' && p.presence && typeof p.presence.n === 'string');
}
function allPlayers() {
  const list = others().map(p => ({ peer: p.peer, pr: p.presence }));
  list.push({ peer: myPeer, pr: local, me: true });
  for (const p of list) names[p.peer] = { n: String(p.pr.n || 'Player').slice(0, 14), lk: cleanLook(p.pr.lk) };
  return list;
}
function hostPeer() {
  let best = Number.isFinite(local.rk) ? { rk: local.rk, peer: myPeer } : { rk: Infinity, peer: null };
  for (const p of others()) {
    const rk = Number(p.presence.rk); if (!Number.isFinite(rk)) continue;
    if (rk < best.rk || (rk === best.rk && p.peer < best.peer)) best = { rk, peer: p.peer };
  }
  return best.peer;
}
const amHost = () => solo || (inRoom && hostPeer() === myPeer);
function act(type, arg) {
  acts.push([++actSeq, G ? G.v : 0, type, arg ?? null]); acts = acts.slice(-8);
  pres({ a: acts });
}
function say(text) {
  text = String(text).trim().slice(0, 80); if (!text) return;
  myAvatar.wave(); pres({ wv: (local.wv | 0) + 1 });
  myChat.push([++chatSeq, text]); myChat = myChat.slice(-5); pres({ ch: myChat });
}

(async () => {
  try { room = await Promise.race([window.claude?.use?.('room'), sleep(20000).then(() => null)]); } catch { room = null; }
  $('netNote').textContent = room ? (window.claude?.standalone ? 'Online play is ready. Create a room and send friends the code or invite link.' : 'Multiplayer is ready. Create a room and give your friends the code.') : 'Multiplayer could not connect here. Open this page signed in to Claude to play with friends. Solo practice still works.';
  $('createBtn').disabled = $('joinBtn').disabled = !room;
})();

async function enterRoom(code, create) {
  audio();
  roomCode = code.toUpperCase(); solo = false;
  toast('Connecting…', 2500);
  try { R = await room.join('ls-' + code.toLowerCase()); } catch (e) { toast(e?.message === 'room_full' ? 'That room is full (10 players).' : window.claude?.standalone ? 'Could not reach the game server. Check your connection and try again.' : 'Could not join the room. Try again.', 4500); R = null; return; }
  inRoom = true; H = null; G = null; lastGFromHost = null;
  R.onPeers(ch => { const m = ch.peers.find(p => p.sameTab); if (m) myPeer = m.peer; });
  for (let k = 0; k < 30 && myPeer === 'me'; k++) { const m = R.peers().find(p => p.sameTab); if (m) myPeer = m.peer; else await sleep(100); }
  acts = []; actSeq = 0; myChat = []; chatSeq = 0;
  pres({ n: me.name, lk: me.look, p: [me.x, me.z, 0], a: [], ch: [], mv: 0 });
  startPlaying();
  if (create) pres({ rk: 0 });
  else {
    $('lobCode').textContent = roomCode; toast('Looking for the room…', 1800);
    await sleep(1800);
    let mx = -1; for (const p of others()) { const rk = Number(p.presence.rk); if (Number.isFinite(rk)) mx = Math.max(mx, rk); }
    pres({ rk: mx + 1 });
    if (mx < 0) toast('Nobody else is in this room yet, so you are the host. Is the code right?', 4500);
  }
}
function startSolo() { audio(); solo = true; inRoom = false; R = null; myPeer = 'me'; roomCode = 'SOLO'; H = null; G = null; acts = []; actSeq = 0; pres({ n: me.name, lk: me.look, p: [me.x, me.z, 0], a: [], ch: [], rk: 0 }); startPlaying(); }
function leave() {
  closeTask(); if (R) R.leave().catch(() => { }); R = null; inRoom = false; solo = false; H = null; G = null; myPeer = 'me';
  for (const k in local) delete local[k];
  for (const p of Object.keys(avatars)) dropAvatar(p);
  for (const p of Object.keys(bodies)) dropBody(p);
  world.setAttached(6); world.setDoor(-1, false);
  mode = 'menu'; showMenu();
}

// ---------------- host: authoritative game ----------------
const isSabIn = (g, peer) => !!g && g.sb.includes(hash('S' + peer + '#' + g.gid).toString(36));
const tasksFor = (peer, gid, n = 8) => shuffle(STATIONS.map(s => s.i), rng(hash(peer + '|' + gid))).slice(0, n);
const nTasks = g => g?.cfg?.tp || 8;
const attached = (i, dc) => STATIONS[i].car < dc && (!STATIONS[i].to || STATIONS[i].to.car < dc);
const deadSet = g => new Set([...(g.dd || []), ...(g.lb || [])]);
function newLobby(cfg) { return { v: (H?.v || 0) + 1, ph: 'lobby', gid: 0, mode: 'coop', cfg: cfg || { m: 'auto', kc: 25, mt: 60, len: 10, tp: 8 }, pl: [], sb: [], dd: [], lb: [], dn: {}, pr: 0, spd: 1, sab: null, scd: 25, dc: 6, bd: [], kc: {}, em: {}, ecd: 10, mt: null, ej: null, t: 0, win: null, nd: 30, fx: 0 }; }
function taskCount(g) {
  let need = 0, done = 0;
  for (const p of g.pl) { if (isSabIn(g, p)) continue; const bits = g.dn[p] | 0; for (const i of tasksFor(p, g.gid, nTasks(g))) if (attached(i, g.dc)) { need++; if (bits & (1 << i)) done++; } }
  if (g.team) TEAM.forEach((t, k) => { if (t.a.car < g.dc && t.b.car < g.dc) { need++; if ((g.tm | 0) & (1 << k)) done++; } });
  return { need, done };
}
function endGame(w, why) { H.ph = 'end'; H.win = { w, why }; H.sab = null; }
function checkWin() {
  if (H.ph !== 'play' && H.ph !== 'eject') return;
  const dead = deadSet(H), sabs = H.pl.filter(p => isSabIn(H, p)), crew = H.pl.filter(p => !isSabIn(H, p));
  const aS = sabs.filter(p => !dead.has(p)).length, aC = crew.filter(p => !dead.has(p)).length;
  if (H.mode === 'sab') {
    if (aS === 0) return endGame('crew', 'Every saboteur was caught!');
    if (aS >= aC) return endGame('sab', 'The saboteurs took over the train!');
  } else if (aC === 0) return endGame('sab', 'Every passenger was left behind…');
  const { need, done } = taskCount(H);
  if (need === 0 && H.mode === 'coop') return endGame('sab', 'There was nobody left to do the missions…');
  if (H.pr >= 1) return endGame('sab', 'The train went over the broken bridge!');
}
function startGame() {
  const ps = allPlayers(), n = ps.length;
  let mode = H.cfg.m === 'auto' ? (n >= 4 ? 'sab' : 'coop') : H.cfg.m;
  if (mode === 'sab' && n < 3) { mode = 'coop'; toast('Saboteur mode needs at least 3 players.'); }
  const gid = (Math.random() * 1e9) | 0, pl = ps.map(p => p.peer);
  const sb = mode === 'sab' ? shuffle(pl).slice(0, n >= 7 ? 2 : 1).map(p => hash('S' + p + '#' + gid).toString(36)) : [];
  const cfg = H.cfg;
  H = { ...newLobby(cfg), ph: 'role', t: 4.5, gid, mode, pl, sb, nd: 25, team: n >= 2 ? 1 : 0, tm: 0, tt: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], fin: null, hz: 0 };
  for (const p of pl) if (isSabIn(H, p)) H.kc[p] = 15;
}
function startMeeting(by, rep) {
  H.ph = 'meet'; H.mt = { by, rep: rep || null, left: H.cfg.mt, votes: {} }; H.bd = []; H.sab = null; closeLocalStuff();
}
function host(dt) {
  if (!H) H = lastGFromHost ? JSON.parse(JSON.stringify(lastGFromHost)) : newLobby();
  const ps = allPlayers(), byPeer = Object.fromEntries(ps.map(p => [p.peer, p]));
  // actions
  for (const p of ps) {
    let last = seenAct[p.peer] || 0;
    for (const a of (Array.isArray(p.pr.a) ? p.pr.a : [])) {
      if (!Array.isArray(a) || !(a[0] > last)) continue; last = a[0];
      if ((a[1] | 0) >= H.v - 60) try { handle(p, a[2], a[3], byPeer); } catch (e) { console.warn(e); }
    }
    seenAct[p.peer] = last;
  }
  const dead = deadSet(H);
  const pos = peer => { const p = byPeer[peer]?.pr?.p; return Array.isArray(p) ? { x: +p[0] || 0, z: +p[1] || 0 } : null; };
  // players who left mid-game
  if (H.ph !== 'lobby' && H.ph !== 'end') for (const p of H.pl) if (!byPeer[p] && !dead.has(p)) { H.dd.push(p); H.dn[p] = 0x7ff; }
  if (H.ph === 'role') { H.t -= dt; if (H.t <= 0) H.ph = 'play'; }
  else if (H.ph === 'play') {
    const { need, done } = taskCount(H), frac = need ? done / need : 0;
    const len = H.cfg.len * 60;
    H.spd = (1 - .75 * frac) * (H.sab?.t === 'spd' ? 2.2 : 1);
    H.pr = Math.min(1, H.pr + dt / len * H.spd);
    for (const k in H.kc) H.kc[k] = Math.max(0, H.kc[k] - dt);
    H.scd = Math.max(0, H.scd - dt); H.ecd = Math.max(0, H.ecd - dt);
    if (H.mode === 'coop' && !H.sab) { H.nd -= dt; if (H.nd <= 0) { { const opts = ['dark', 'boil', 'door', 'spd', 'fire']; if (H.pl.filter(p => !dead.has(p)).length >= 2 && H.dc > 3) opts.push('cpl'); startSab(opts[Math.floor(Math.random() * opts.length)]); } H.nd = (24 + Math.random() * 16) * (1 - .35 * H.pr); } }
    // two-person team missions
    if (H.team) TEAM.forEach((tm, k) => {
      if ((H.tm | 0) & (1 << k)) return;
      const hold = { A: 0, B: 0 };
      for (const p of ps) { if (dead.has(p.peer)) continue; const th = p.pr.th; if (!Array.isArray(th) || th[0] !== k) continue; const sp = th[1] === 'A' ? tm.a : tm.b, q = pos(p.peer); if (q && Math.hypot(q.x - sp.x, q.z - sp.z) < 1.8) hold[th[1]] = 1; }
      const tt = H.tt[k]; tt[0] = hold.A; tt[1] = hold.B;
      tt[2] = hold.A && hold.B ? Math.min(3, tt[2] + dt) : Math.max(0, tt[2] - dt * .5);
      if (tt[2] >= 3) { H.tm |= 1 << k; H.fx++; }
    });
    // finale: when every mission is done, all living passengers must gather in the Engine and pull the brake
    if (need > 0 && done >= need) {
      if (!H.fin) H.fin = { t: 0 };
      const crew = H.pl.filter(p => !isSabIn(H, p) && !dead.has(p));
      const inEngine = crew.filter(p => { const q = pos(p); return q && Math.abs(q.x - carX(0)) <= L / 2; }).length;
      H.fin.n = inEngine; H.fin.of = crew.length;
      if (crew.length && inEngine === crew.length) H.fin.t += dt; else H.fin.t = Math.max(0, H.fin.t - dt * .5);
      if (H.fin.t >= 6) return endGame('crew', 'Everyone pulled the emergency brake! The train stopped before the bridge.');
    }
    if (H.sab) {
      const s = H.sab; s.left -= dt;
      if (s.t === 'cpl') {
        const hold = { A: false, B: false };
        for (const p of ps) { if (dead.has(p.peer)) continue; const hd = p.pr.hd; if (!Array.isArray(hd) || hd[0] !== s.j) continue; const lp = leverPos(s.j, hd[1]), q = pos(p.peer); if (q && Math.hypot(q.x - lp.x, q.z - lp.z) < 1.8) hold[hd[1]] = true; }
        s.hA = hold.A ? 1 : 0; s.hB = hold.B ? 1 : 0;
        s.h = hold.A && hold.B ? (s.h || 0) + dt : Math.max(0, (s.h || 0) - dt);
        if (s.h >= 1.5) { H.sab = null; H.fx++; }
      }
      if (H.sab && s.left <= 0) {
        if (s.t === 'boil') return endGame('sab', 'The boiler exploded!');
        if (s.t === 'fire') return endGame('sab', 'The fire spread and the train burned!');
        if (s.t === 'cpl') {
          const jx = jointX(s.j);
          for (const p of H.pl) { const q = pos(p); if (!dead.has(p) && q && q.x < jx) H.lb.push(p); }
          H.bd = H.bd.filter(b => b[1] > jx); H.dc = s.j + 1;
        }
        H.sab = null;
      }
    }
    checkWin();
  } else if (H.ph === 'meet') {
    const m = H.mt; m.left -= dt;
    const alive = H.pl.filter(p => !dead.has(p));
    if (m.left <= 0 || alive.every(p => m.votes[p])) {
      const tally = {}; for (const p of alive) { const v = m.votes[p] || 's'; tally[v] = (tally[v] || 0) + 1; }
      let top = null, best = 0, tie = false;
      for (const [k, n] of Object.entries(tally)) { if (n > best) { best = n; top = k; tie = false; } else if (n === best) tie = true; }
      if (!top || top === 's' || tie) H.ej = { p: null, tie, tally };
      else { H.ej = { p: top, s: isSabIn(H, top), tally, left: H.pl.filter(p => isSabIn(H, p) && !dead.has(p) && p !== top).length }; H.dd.push(top); }
      H.ph = 'eject'; H.t = 5.5; H.mt = null;
    }
  } else if (H.ph === 'eject') {
    H.t -= dt;
    if (H.t <= 0) { H.ph = 'play'; checkWin(); if (H.ph === 'play') { H.ecd = 15; for (const k in H.kc) H.kc[k] = Math.max(H.kc[k], H.cfg.kc * .6); H.scd = Math.max(H.scd, 12); } }
  }
}
function startSab(t) {
  const s = { t, left: { dark: 16, boil: H.mode === 'coop' ? 45 : 40, cpl: 32, door: 11, spd: 20, fire: H.mode === 'coop' ? 50 : 45 }[t] };
  if (t === 'cpl') { const opts = []; for (let j = 2; j < H.dc - 1; j++) opts.push(j); if (!opts.length) return false; s.j = opts[Math.floor(Math.random() * opts.length)]; s.h = 0; }
  if (t === 'door') s.d = Math.floor(Math.random() * (H.dc - 1));
  if (t === 'fire') { s.car = Math.floor(Math.random() * H.dc); s.f = [0, 0]; }
  H.sab = s; H.scd = 32; return true;
}
function handle(p, type, arg, byPeer) {
  const g = H, dead = deadSet(g), alive = !dead.has(p.peer), inGame = g.pl.includes(p.peer), sab = isSabIn(g, p.peer);
  const pos = q => { const a = byPeer[q]?.pr?.p; return Array.isArray(a) ? { x: +a[0], z: +a[1] } : null; };
  const near = (q, x, z, r) => { const a = pos(q); return a && Math.hypot(a.x - x, a.z - z) <= r; };
  if (type === 'start' && p.peer === myPeer && g.ph === 'lobby') return startGame();
  if (type === 'again' && p.peer === myPeer && g.ph === 'end') { H = newLobby(g.cfg); return; }
  if (type === 'cfg' && p.peer === myPeer && g.ph === 'lobby' && arg && typeof arg === 'object') { g.cfg = { ...g.cfg, ...arg }; return; }
  if (!inGame) return;
  if (g.ph === 'play') {
    if (type === 't' && !sab && Number.isInteger(arg) && tasksFor(p.peer, g.gid, nTasks(g)).includes(arg)) { g.dn[p.peer] = (g.dn[p.peer] | 0) | (1 << arg); return; }
    if (type === 'k' && sab && alive && (g.kc[p.peer] || 0) <= 0 && typeof arg === 'string' && g.pl.includes(arg) && !dead.has(arg) && !isSabIn(g, arg)) {
      const a = pos(p.peer), b = pos(arg);
      if (a && b && Math.hypot(a.x - b.x, a.z - b.z) < 2.6) { g.dd.push(arg); g.bd.push([arg, +b.x.toFixed(2), +b.z.toFixed(2)]); g.kc[p.peer] = g.cfg.kc; }
      return;
    }
    if (type === 'r' && alive && g.bd.some(b => b[0] === arg && near(p.peer, b[1], b[2], 3.5))) return startMeeting(p.peer, arg);
    if (type === 'e' && alive && !g.em[p.peer] && g.ecd <= 0 && !(g.sab && (g.sab.t === 'boil' || g.sab.t === 'cpl')) && near(p.peer, BELL.x, BELL.z, 2.6)) { g.em[p.peer] = 1; return startMeeting(p.peer, null); }
    if (type === 's' && sab && !g.sab && g.scd <= 0 && ['dark', 'boil', 'door', 'cpl', 'spd', 'fire'].includes(arg)) return startSab(arg);
    if (type === 'f' && alive && g.sab?.t === 'boil' && near(p.peer, VALVE.x, VALVE.z, 2.2)) { g.sab = null; g.fx++; return; }
    if (type === 'ff' && alive && g.sab?.t === 'fire' && (arg === 0 || arg === 1)) { const sp = FIRE_SPOTS[arg]; if (near(p.peer, carX(g.sab.car) + sp.lx, sp.lz, 2.4)) { g.sab.f[arg] = 1; if (g.sab.f[0] && g.sab.f[1]) { g.sab = null; g.fx++; } } return; }
  }
  if (g.ph === 'meet' && type === 'v' && alive && g.mt && !g.mt.votes[p.peer] && (arg === 's' || (g.pl.includes(arg) && !dead.has(arg)))) g.mt.votes[p.peer] = arg;
}

// ---------------- avatars of others ----------------
const avatars = {}, tags = {}, bodies = {};
function avatarFor(peer, lk) {
  const key = JSON.stringify(lk);
  let a = avatars[peer];
  if (a && a.key === key) return a;
  if (a) dropAvatar(peer);
  const c = makeChar(lk); scene.add(c.root);
  a = avatars[peer] = { c, key, x: null, z: 0, rot: 0, tx: 0, tz: 0, trot: 0, moving: false, ghost: null };
  return a;
}
function dropAvatar(peer) { const a = avatars[peer]; if (!a) return; scene.remove(a.c.root); a.c.dispose(); delete avatars[peer]; tags[peer]?.remove(); delete tags[peer]; }
function dropBody(peer) { const b = bodies[peer]; if (!b) return; scene.remove(b.root); b.dispose(); delete bodies[peer]; }
function tagFor(peer, name, color) {
  let t = tags[peer]; if (!t) { t = tags[peer] = document.createElement('div'); t.style.cssText = 'position:fixed;z-index:3;transform:translate(-50%,-100%);font-weight:800;font-size:14px;padding:1px 8px;border-radius:8px;background:rgba(0,0,0,.55);pointer-events:none;white-space:nowrap'; $('tags').append(t); }
  if (t.textContent !== name) t.textContent = name; t.style.color = color; return t;
}
const v3 = new THREE.Vector3();
function placeTag(t, x, y, z, visible) {
  if (!visible) { t.style.display = 'none'; return; }
  v3.set(x, y, z).project(camera);
  if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { t.style.display = 'none'; return; }
  t.style.display = ''; t.style.left = (v3.x * .5 + .5) * innerWidth + 'px'; t.style.top = (-v3.y * .5 + .5) * innerHeight + 'px';
}

// ---------------- menu + customizer ----------------
let mode = 'menu';
function renderOpts() {
  $('opts').innerHTML = LOOK_OPTS.map((o, i) => {
    if (o[1] < 2) return '';
    const v = me.look[i], label = o[2] === 'color' ? `<i style="background:${o[3][v]}"></i>${v + 1}/${o[1]}` : esc(o[3][v]);
    return `<div class="opt"><b>${o[0]}</b><button class="arrow" data-i="${i}" data-d="-1" aria-label="${o[0]} aghi">‹</button><span>${label}</span><button class="arrow" data-i="${i}" data-d="1" aria-label="${o[0]} pachhi">›</button></div>`;
  }).join('');
}
$('opts').addEventListener('click', e => {
  const b = e.target.closest('button[data-i]'); if (!b) return; audio(); sfx('tick');
  const i = +b.dataset.i, n = LOOK_OPTS[i][1]; me.look[i] = (me.look[i] + +b.dataset.d + n) % n; store.set('look', me.look); rebuildMe(); renderOpts();
});
$('randBtn').onclick = () => { audio(); me.look = randomLook(); store.set('look', me.look); rebuildMe(); renderOpts(); };
$('nameIn').value = me.name;
$('nameIn').addEventListener('input', () => { me.name = $('nameIn').value.trim().slice(0, 14); store.set('name', me.name); });
$('codeIn').addEventListener('input', () => { $('codeIn').value = $('codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); });
const needName = () => { if (!me.name) { me.name = 'Player' + Math.floor(Math.random() * 90 + 10); $('nameIn').value = me.name; store.set('name', me.name); } };
$('createBtn').onclick = () => { needName(); const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)]; enterRoom(c, true); };
$('joinBtn').onclick = () => { needName(); const c = $('codeIn').value.trim(); if (c.length !== 4) { toast('Type the 4-letter room code.'); return; } enterRoom(c, false); };
$('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('joinBtn').click(); });
$('soloBtn').onclick = () => { needName(); startSolo(); };
function showMenu() {
  mode = 'menu'; renderOpts();
  show('menu', true); show('hud', false); show('lobby', false); ['meet', 'ejectOv', 'endOv', 'role'].forEach(id => show(id, false));
  me.x = carX(2) + 1.2; me.z = .6; me.rot = 0;
}
function startPlaying() {
  mode = 'game'; show('menu', false); show('hud', true);
  $('codeChip').textContent = solo ? 'Practice' : 'Room ' + roomCode;
  $('lobCode').textContent = solo ? 'Solo' : roomCode;
  show('copyBtn', !solo);
  document.querySelector('#lobby h2').textContent = solo ? 'Practice run' : 'Waiting on the platform…';
  document.querySelector('#lobby h2 + .note').textContent = solo ? 'Co-op on your own. Fix disasters and do every mission.' : 'Give your friends this code';
  spawn(0);
}

// ---------------- movement + input ----------------
const keys = {};
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (mode !== 'game' || taskOpen()) return;
  if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); $('useBtn').click(); }
  if (e.code === 'KeyR') $('repBtn').click();
  if (e.code === 'KeyQ') $('killBtn').click();
  if (e.code === 'KeyF') $('sabBtn').click();
  if (e.code === 'KeyV') $('ventBtn').click();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyE' || e.code === 'Space') holdUse = false; });
const touch = matchMedia('(pointer:coarse)').matches;
show('joy', touch);
if (innerWidth < 700 || innerHeight < 500) $('tasks').classList.add('min');
const joy = { x: 0, y: 0, id: null };
$('joy').addEventListener('pointerdown', e => { joy.id = e.pointerId; $('joy').setPointerCapture(e.pointerId); joyMove(e); });
$('joy').addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyMove(e); });
const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; $('joy').firstElementChild.style.transform = ''; };
$('joy').addEventListener('pointerup', joyEnd); $('joy').addEventListener('pointercancel', joyEnd);
function joyMove(e) {
  const r = $('joy').getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), m = Math.min(1, Math.hypot(dx, dy) / 55), a = Math.atan2(dy, dx);
  joy.x = Math.cos(a) * m; joy.y = Math.sin(a) * m; $('joy').firstElementChild.style.transform = `translate(${joy.x * 40}px,${joy.y * 40}px)`;
}

function myDead() { return !!G && G.ph !== 'lobby' && G.pl.includes(myPeer) && deadSet(G).has(myPeer); }
function mySab() { return !!G && G.ph !== 'lobby' && G.pl.includes(myPeer) && isSabIn(G, myPeer); }
function walkState() { const dc = G ? G.dc : 6, locked = G?.sab?.t === 'door' ? G.sab.d : -1; return { dc, boxes: world.walkBoxes(dc, locked) }; }
function canBe(x, z, ws, ghost) { return world.inBoxes(x, z, ws.boxes) && (ghost || !world.blocked(x, z, ws.dc)); }
function moveMe(dt) {
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x + padMove.x;
  let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y + padMove.y;
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  const frozen = taskOpen() || (G && ['role', 'meet', 'eject'].includes(G.ph)) || holdLever;
  me.moving = !frozen && m > .1;
  if (me.moving && local.em) pres({ em: null });
  if (!me.moving) return;
  const ghost = myDead(), sp = (ghost ? 4.6 : 3.3) * dt, ws = walkState();
  const nx = me.x + ix * sp, nz = me.z + iz * sp;
  const free = !canBe(me.x, me.z, ws, ghost); // stuck somewhere invalid: let them walk out
  if (free || canBe(nx, me.z, ws, ghost)) me.x = nx;
  if (free || canBe(me.x, nz, ws, ghost)) me.z = nz;
  me.rot = Math.atan2(ix, iz);
}
function spawn(k) {
  const idx = Math.max(0, k);
  me.x = carX(2) + ((idx % 5) - 2) * 1.1; me.z = idx < 5 ? .1 : 1.2; me.rot = 0;
  sendPos(true);
}
let lastSend = 0, lastP = '';
function sendPos(force) {
  const now = performance.now(); if (!force && now - lastSend < 70) return;
  const p = [+me.x.toFixed(2), +me.z.toFixed(2), +me.rot.toFixed(2)], s = p.join() + (me.moving ? 1 : 0);
  if (!force && s === lastP) return; lastP = s; lastSend = now;
  pres({ p, mv: me.moving ? 1 : 0 });
}

// ---------------- interactions ----------------
let near = null, holdUse = false, holdLever = false, sabOpen = false, lastUseFlash = 0;
function myTasks() { return G && G.ph !== 'lobby' && G.pl.includes(myPeer) ? tasksFor(myPeer, G.gid, nTasks(G)).filter(i => attached(i, G.dc)) : []; }
const carry = {};  // carry missions picked up this round: key gid:index
const carried = i => !!carry[G?.gid + ':' + i];
const taskSpot = i => { const s = STATIONS[i]; return s.to && carried(i) ? s.to : s; };
function taskDone(i) { return !!G && ((G.dn[myPeer] | 0) & (1 << i)) !== 0; }
function findNear() {
  if (!G || G.ph !== 'play') return null;
  const dead = myDead(), sab = mySab(), d = (x, z) => Math.hypot(me.x - x, me.z - z);
  let best = null, bd = 1e9;
  const cand = (o, dist, r) => { if (dist > r) return; const sc = dist - (['fire', 'valve', 'lever', 'team'].includes(o.kind) ? 1 : 0); if (sc < bd) { bd = sc; best = o; } };
  for (const i of myTasks()) if (!taskDone(i)) { const sp = taskSpot(i); cand({ kind: 'task', s: STATIONS[i], sp }, d(sp.x, sp.z), 1.45); }
  if (!dead && G.team) TEAM.forEach((t, k) => { if (((G.tm | 0) & (1 << k)) || t.a.car >= G.dc || t.b.car >= G.dc) return; cand({ kind: 'team', k, side: 'A' }, d(t.a.x, t.a.z), 1.4); cand({ kind: 'team', k, side: 'B' }, d(t.b.x, t.b.z), 1.4); });
  if (!dead && G.sab?.t === 'fire') FIRE_SPOTS.forEach((sp, i) => { if (!G.sab.f[i]) cand({ kind: 'fire', i }, d(carX(G.sab.car) + sp.lx, sp.lz), 1.5); });
  if (!dead) {
    if (G.sab?.t === 'boil') cand({ kind: 'valve' }, d(VALVE.x, VALVE.z), 1.6);
    if (G.sab?.t === 'cpl') for (const sd of ['A', 'B']) { const lp = leverPos(G.sab.j, sd); cand({ kind: 'lever', side: sd }, d(lp.x, lp.z), 1.5); }
    cand({ kind: 'bell' }, d(BELL.x, BELL.z), 1.6);
    if (sab) VENTS.forEach((v, i) => { if (v.car < G.dc) cand({ kind: 'vent', i }, d(v.x, v.z), 1.1); });
  }
  return best;
}
function nearBody() { if (!G || G.ph !== 'play' || myDead()) return null; for (const b of G.bd) if (Math.hypot(me.x - b[1], me.z - b[2]) < 2.4) return b[0]; return null; }
function killTarget() {
  if (!G || G.ph !== 'play' || !mySab() || myDead() || (G.kc[myPeer] || 0) > 0) return null;
  const dead = deadSet(G); let best = null, bd = 1.9;
  for (const p of G.pl) { if (p === myPeer || dead.has(p) || isSabIn(G, p)) continue; const a = avatars[p]; if (!a || a.x == null) continue; const dd = Math.hypot(a.x - me.x, a.z - me.z); if (dd < bd) { bd = dd; best = p; } }
  return best;
}
$('useBtn').onclick = () => {
  audio(); if (!near) return;
  if (near.kind === 'task') {
    const s = near.s, i = s.i;
    if (s.to && !carried(i)) openTask(s, () => { carry[G.gid + ':' + i] = 1; pres({ cr: 1 }); toast(`Got it! Now take it to the ${CARS[s.to.car].name}.`, 3200); }, sfx);
    else if (s.to) openTask(s.to, () => { delete carry[G.gid + ':' + i]; pres({ cr: Object.keys(carry).some(k => k.startsWith(G.gid + ':')) ? 1 : 0 }); if (!mySab()) act('t', i); }, sfx);
    else openTask(s, () => { if (!mySab()) act('t', i); }, sfx);
  }
  if (near.kind === 'fire') { const i = near.i; openTask({ type: 'spray', label: 'Spray the extinguisher!' }, () => act('ff', i), sfx); }
  if (near.kind === 'valve') openTask({ type: 'valve', label: 'Turn the boiler valve!' }, () => act('f', 'boil'), sfx);
  if (near.kind === 'bell') { if (G.em[myPeer]) toast('You already rang the emergency bell.'); else if (G.ecd > 0) toast('The bell can be rung in ' + Math.ceil(G.ecd) + ' s.'); else if (G.sab && (G.sab.t === 'boil' || G.sab.t === 'cpl')) toast('Fix the sabotage first!'); else act('e'); }
  if (near.kind === 'vent') { const list = VENTS.map((v, i) => i).filter(i => VENTS[i].car < G.dc); const nx = list[(list.indexOf(near.i) + 1) % list.length]; me.x = VENTS[nx].x; me.z = VENTS[nx].z - .01; sfx('vent'); sendPos(true); }
};
// lever: hold the use button / E key
const leverDown = e => { if (near?.kind === 'lever' || near?.kind === 'team') { holdUse = true; e?.preventDefault?.(); } };
$('useBtn').addEventListener('pointerdown', leverDown);
addEventListener('keydown', e => { if ((e.code === 'KeyE' || e.code === 'Space') && e.target.tagName !== 'INPUT') leverDown(e); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('useBtn').addEventListener(ev, () => holdUse = false));
$('repBtn').onclick = () => { const b = nearBody(); if (b) act('r', b); };
$('killBtn').onclick = () => { const t = killTarget(); if (t) { act('k', t); sfx('thud'); myAvatar.punch?.(); pres({ pn: (local.pn | 0) + 1 }); } };
$('ventBtn').onclick = () => { if (near?.kind === 'vent') $('useBtn').click(); };
const SABS = [['fire', 'Start a fire'], ['dark', 'Tunnel: lights out'], ['boil', 'Boiler overheat'], ['cpl', 'Uncouple carriages'], ['door', 'Lock a door'], ['spd', 'Speed up the train']];
$('sabBtn').onclick = () => { if (!mySab() || myDead() && false) return; sabOpen = !sabOpen; renderSabMenu(); };
function renderSabMenu() {
  show('sabMenu', sabOpen && mySab() && G?.ph === 'play');
  if (!sabOpen) return;
  const wait = G.sab ? 'Another sabotage is running' : G.scd > 0 ? Math.ceil(G.scd) + 's cooldown' : '';
  setHTML($('sabMenu'), `<div class="lbl">Sabotage ${wait ? '· ' + wait : ''}</div>` + SABS.map(([k, t]) => `<button data-s="${k}" ${wait || (k === 'cpl' && G.dc <= 3) ? 'disabled' : ''}>${t}</button>`).join(''));
}
$('sabMenu').addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (!b) return; act('s', b.dataset.s); sabOpen = false; renderSabMenu(); });
$('muteBtn').onclick = () => { muted = !muted; store.set('mute', muted); $('muteBtn').textContent = muted ? 'Sound off' : 'Sound'; audio(); };
$('muteBtn').textContent = muted ? 'Sound off' : 'Sound';
$('leaveBtn').onclick = () => leave();
$('tasksH').onclick = () => $('tasks').classList.toggle('min');

// ---------------- lobby panel ----------------
const CFG = [['m', 'Mode', [['auto', 'Auto'], ['coop', 'Co-op'], ['sab', 'Saboteur']]], ['len', 'Train time', [[8, '8 min'], [10, '10 min'], [12, '12 min'], [15, '15 min']]], ['tp', 'Missions each', [[6, '6'], [8, '8'], [10, '10']]], ['kc', 'Out cooldown', [[15, '15 s'], [25, '25 s'], [35, '35 s']]], ['mt', 'Meeting time', [[45, '45 s'], [60, '60 s'], [90, '90 s']]]];
function renderLobby(ps) {
  const hostMe = amHost(), n = ps.length;
  $('plCount').textContent = `Passengers (${n}/10)`;
  const hp = hostPeer();
  const html = ps.map(p => { const nm = names[p.peer]; return `<div class="pl"><span class="dot" style="background:${TOP[nm.lk[3]]}"></span><span style="flex:1">${esc(nm.n)}${p.me ? ' (you)' : ''}</span>${p.peer === hp || (solo && p.me) ? '<span class="note">Host</span>' : ''}</div>`; }).join('');
  setHTML($('plist'), html);
  const cfg = { m: 'auto', len: 10, kc: 25, mt: 60, tp: 8, ...(G?.cfg || {}) };
  const sh = CFG.map(([k, t, opts]) => { const cur = opts.find(o => o[0] === cfg[k]) || opts[0]; return `<div class="set"><span>${t}</span><button data-k="${k}" ${hostMe ? '' : 'disabled'}>${cur[1]}</button></div>`; }).join('');
  setHTML($('hostSet'), sh);
  const m = cfg.m === 'auto' ? (n >= 4 ? 'sab' : 'coop') : cfg.m;
  $('modeNote').textContent = m === 'sab' ? `Saboteur mode: ${n >= 7 ? 2 : 1} hidden saboteur${n >= 7 ? 's' : ''}. Do missions and vote out whoever seems suspicious.` : 'Co-op mode: everyone is on one team. Fix disasters and finish every mission.';
  $('startBtn').disabled = !hostMe; $('startBtn').textContent = hostMe ? 'Start the train!' : 'Waiting for the host…';
}
$('hostSet').addEventListener('click', e => {
  const b = e.target.closest('button[data-k]'); if (!b || !amHost() || !H) return;
  const def = CFG.find(c => c[0] === b.dataset.k), opts = def[2], i = opts.findIndex(o => o[0] === H.cfg[def[0]]);
  H.cfg = { ...H.cfg, [def[0]]: opts[(i + 1) % opts.length][0] }; sfx('tick');
});
$('startBtn').onclick = () => { audio(); if (amHost()) act('start'); };
$('waveBtn').onclick = () => { audio(); myAvatar.wave(); pres({ wv: (local.wv | 0) + 1, em: null }); };
$('danceBtn').onclick = () => { audio(); pres({ em: local.em === 'dance' ? null : 'dance' }); };
$('againBtn').onclick = () => { if (amHost()) act('again'); };
$('copyBtn').onclick = () => {
  const link = window.claude?.standalone ? location.origin + location.pathname + '?room=' + roomCode : roomCode;
  navigator.clipboard?.writeText(link).then(() => toast(window.claude?.standalone ? 'Invite link copied!' : 'Code copied: ' + roomCode), () => toast('Code: ' + roomCode));
};
addEventListener('ls-net', e => { if (e.detail === 'waking') toast('Waking up the game server… the first game can take up to a minute.', 8000); });
try { const q = new URLSearchParams(location.search).get('room'); if (q && /^[A-Za-z0-9]{4}$/.test(q)) { $('codeIn').value = q.toUpperCase(); setTimeout(() => toast('Invite found: type your name and press Join.', 5000), 1500); } } catch { }
const sendChat = id => { const i = $(id); say(i.value); i.value = ''; };
$('lobSend').onclick = () => sendChat('lobChat'); $('lobChat').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat('lobChat'); });
$('meetSend').onclick = () => sendChat('meetChat'); $('meetChat').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat('meetChat'); });

// chat: collect new lines from everyone's presence
const chatSeen = {}, chatLog = [];
function pullChat(ps) {
  for (const p of ps) {
    const list = Array.isArray(p.pr.ch) ? p.pr.ch : [], last = chatSeen[p.peer] ?? (p.me ? 0 : -1);
    let mx = last;
    for (const c of list) {
      if (!Array.isArray(c) || !(c[0] > last)) continue; mx = Math.max(mx, c[0]);
      if (last === -1) continue; // first sight of this player: don't replay old lines
      const ghost = !!G && G.ph !== 'lobby' && deadSet(G).has(p.peer);
      chatLog.push({ peer: p.peer, t: String(c[1]).slice(0, 80), ghost });
    }
    chatSeen[p.peer] = Math.max(mx, 0);
  }
  if (chatLog.length > 60) chatLog.splice(0, chatLog.length - 60);
}
let chatDrawn = -1;
function drawChat() {
  if (chatDrawn === chatLog.length) return; chatDrawn = chatLog.length;
  const iAmDead = myDead();
  const html = chatLog.filter(c => !c.ghost || iAmDead).map(c => { const nm = names[c.peer] || { n: '?', lk: [0, 0, 0, 0] }; return `<p class="${c.ghost ? 'g' : ''}"><b style="color:${TOP[nm.lk[3]]}">${esc(nm.n)}:</b> ${esc(c.t)}</p>`; }).join('');
  for (const id of ['lobMsgs', 'meetMsgs']) { const e = $(id); e.innerHTML = html; e.scrollTop = e.scrollHeight; }
}

// ---------------- phase changes + overlays ----------------
let lastFin = false, lastPh = null, lastGid = null, lastFx = 0, lastSabT = null, lastDc = 6, voteSel = null, roleT = 0;
function closeLocalStuff() { closeTask(); sabOpen = false; holdUse = false; }
function onState() {
  if (!G) return;
  const ph = G.ph, changed = ph !== lastPh || G.gid !== lastGid;
  if (changed) {
    const prev = lastPh; lastPh = ph; lastGid = G.gid;
    closeLocalStuff();
    show('role', false); show('meet', false); show('ejectOv', false); show('endOv', false);
    if (ph === 'lobby') { world.setAttached(6); world.setDoor(-1, false); if (prev && prev !== 'lobby') spawn(allPlayers().findIndex(p => p.me)); }
    if (ph === 'role') {
      world.setAttached(6); lastDc = 6; pres({ cr: 0, th: null, hd: null });
      spawn(G.pl.indexOf(myPeer));
      const sab = mySab();
      $('roleSub').textContent = 'You are…';
      $('roleTitle').textContent = G.mode === 'coop' ? 'THE CREW' : sab ? 'SABOTEUR' : 'PASSENGER';
      $('roleTitle').style.color = sab ? '#ff5a4e' : '#7ee08a';
      const mates = sab ? G.pl.filter(p => p !== myPeer && isSabIn(G, p)).map(p => names[p]?.n || '?') : [];
      $('roleDesc').textContent = G.mode === 'coop' ? 'Work together, finish the missions and fix disasters. Stop the train before the bridge!' : sab ? 'Sabotage the train, knock out passengers and don\'t get caught.' + (mates.length ? ' Your partner: ' + mates.join(', ') : '') : `Do your missions and stop the train. ${G.sb.length} saboteur${G.sb.length > 1 ? 's are' : ' is'} hiding among you!`;
      show('role', true); sfx(sab ? 'alarm' : 'bell'); setTimeout(() => sfx('horn'), 900);
    }
    if (ph === 'meet') {
      spawn(G.pl.indexOf(myPeer)); voteSel = null; sfx('bell');
      const by = names[G.mt.by]?.n || '?';
      $('meetTitle').textContent = G.mt.rep ? 'Passenger down!' : 'Emergency meeting!';
      $('meetSub').textContent = G.mt.rep ? `${by} found ${names[G.mt.rep]?.n || '?'} knocked out.` : `${by} rang the bell.`;
      show('meet', true);
    }
    if (ph === 'eject') {
      const e = G.ej;
      if (!e.p) { $('ejT').textContent = e.tie ? 'It\'s a tie!' : 'Nobody was thrown off'; $('ejS').textContent = 'The train rolls on…'; }
      else { const n = names[e.p]?.n || '?'; $('ejT').textContent = `${n} was thrown off the train!`; $('ejS').textContent = G.mode === 'sab' ? (e.s ? `${n} WAS a saboteur.` : `${n} was NOT a saboteur.`) + ` ${e.left} saboteur${e.left === 1 ? '' : 's'} left.` : ''; }
      show('ejectOv', true); sfx('thud');
    }
    if (ph === 'end') {
      const sab = mySab(), crewWon = G.win.w === 'crew', iWon = G.mode === 'coop' ? crewWon : (sab ? !crewWon : crewWon);
      $('endT').textContent = G.mode === 'coop' ? (crewWon ? 'Train stopped! You win!' : 'The train was lost…') : crewWon ? 'Passengers win!' : 'Saboteurs win!';
      $('endT').style.color = iWon ? '#7ee08a' : '#ff5a4e';
      $('endS').textContent = G.win.why;
      const sbs = G.pl.filter(p => isSabIn(G, p)).map(p => names[p]?.n || '?');
      $('endRoles').textContent = sbs.length ? 'Saboteur: ' + sbs.join(', ') : '';
      $('againBtn').disabled = !amHost(); $('againNote').textContent = amHost() ? '' : 'The host can start a new round.';
      show('endOv', true); sfx(iWon ? 'win' : 'lose');
    }
  }
  if (G.fx !== lastFx) { if (lastFx && G.fx > lastFx) { sfx('done'); toast('Sabotage fixed!'); } lastFx = G.fx; }
  if (G.fin && !lastFin && ph === 'play') { sfx('horn'); sfx('alarm'); } lastFin = !!G.fin;
  const st = G.sab?.t || null; if (st !== lastSabT) { if (st && ph === 'play') { sfx(st === 'dark' ? 'whoosh' : st === 'door' ? 'clank' : 'alarm'); if (st === 'spd') sfx('horn'); } lastSabT = st; }
  if (G.dc !== lastDc) { world.setAttached(G.dc, G.dc < lastDc); if (G.dc < lastDc && ph === 'play') { sfx('thud'); toast('The rear carriages broke away!', 3500); if (deadSet(G).has(myPeer) && G.lb.includes(myPeer) && me.x < jointX(G.dc - 1)) spawn(0); } lastDc = G.dc; }
  world.setDoor(G.sab?.t === 'door' ? G.sab.d : -1, G.sab?.t === 'door');
}
function renderMeeting() {
  if (!G || G.ph !== 'meet' || !G.mt) return;
  const dead = deadSet(G), iDead = dead.has(myPeer), voted = !!G.mt.votes[myPeer];
  const grid = G.pl.map(p => {
    const nm = names[p] || { n: '?', lk: [0, 0, 0, 0, 0, 0] }, d = dead.has(p), hv = !!G.mt.votes[p];
    return `<button class="vote ${d ? 'dead' : ''} ${voteSel === p ? 'sel' : ''}" data-p="${esc(p)}" ${d || iDead || voted ? 'disabled' : ''}><span class="face" style="background:${['#f6d2b5', '#e8b48f', '#c98e62', '#9a6542', '#6b4429'][nm.lk[0]]}"><u style="background:${TOP[nm.lk[3]]}"></u></span>${esc(nm.n)}${p === myPeer ? ' (you)' : ''}${hv && !d ? '<span class="vd">vote</span>' : ''}</button>`;
  }).join('');
  setHTML($('meetGrid'), grid);
  $('voteBtn').disabled = !voteSel || iDead || voted;
  $('skipBtn').disabled = iDead || voted;
  $('voteBtn').textContent = voted ? 'Voted' : 'Vote (' + Math.ceil(G.mt.left) + 's)';
}
$('meetGrid').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b || b.disabled) return; voteSel = b.dataset.p; sfx('tick'); renderMeeting(); });
$('voteBtn').onclick = () => { if (voteSel) { act('v', voteSel); sfx('vote'); } };
$('skipBtn').onclick = () => { act('v', 's'); sfx('vote'); };

// ---------------- HUD ----------------
$('trainmap').innerHTML = CARS.map((c, i) => `<div data-c="${i}">${c.name}</div>`).join('');
const progColorTimer = 0;
function renderHud() {
  if (!G) return;
  const playing = G.ph !== 'lobby';
  show('lobby', G.ph === 'lobby' && mode === 'game');
  show('topbar', playing); show('tasks', playing && G.pl.includes(myPeer));
  show('actions', G.ph === 'play'); show('joy', touch && !['meet', 'eject'].includes(G.ph));
  if (!playing) return;
  const { need, done } = taskCount(G);
  $('progFill').style.width = G.pr * 100 + '%';
  $('tkFill').style.width = (need ? done / need * 100 : 0) + '%';
  $('progL').textContent = `Mission ${done}/${need}`;
  $('progR').textContent = `Bridge in ${Math.max(0, Math.round((1 - G.pr) * 100))}%`;
  $('prog').style.borderColor = G.pr > .75 ? `rgba(255,90,78,${.5 + .5 * Math.sin(performance.now() / (G.pr > .9 ? 120 : 260))})` : '';
  // train map
  const sab = mySab(), mine = myTasks();
  const myCar = carIndexAt(me.x);
  document.querySelectorAll('#trainmap div').forEach(d => {
    const i = +d.dataset.c;
    d.classList.toggle('gone', i >= G.dc);
    d.classList.toggle('alarm', G.ph === 'play' && ((!!G.sab && ((G.sab.t === 'boil' && i === 1) || (G.sab.t === 'fire' && i === G.sab.car) || (G.sab.t === 'cpl' && (i === G.sab.j || i === G.sab.j + 1)))) || (!!G.fin && i === 0)));
    const dots = mine.filter(t => !taskDone(t) && taskSpot(t).car === i).map((t, k) => `<i class="tk" style="left:${6 + k * 11}px"></i>`).join('') + (myCar === i ? `<i class="me" style="left:calc(50% - 5px)"></i>` : '');
    setHTML(d, `${CARS[i].name}${dots}`);
  });
  // task list
  const lst = mine.map(i => { const st = STATIONS[i], sp = taskSpot(i), stage = st.to ? (carried(i) ? ' (2/2: deliver)' : ' (1/2: pick up)') : ''; return `<li class="${taskDone(i) ? 'done' : ''} ${sab ? 'fake' : ''}">${CARS[sp.car].name}: ${taskDone(i) ? st.label : st.to && carried(i) ? st.to.label : st.label}${taskDone(i) ? '' : stage}</li>`; }).join('')
    + (G.team ? '<li style="margin-top:4px;color:#8fb6ff;font-weight:800">Team missions (2 people)</li>' + TEAM.map((t, k) => { const ok = ((G.tm | 0) & (1 << k)) !== 0, tt = G.tt?.[k] || [0, 0, 0]; return `<li class="${ok ? 'done' : ''}" style="color:#bcd3ff">${t.label}${ok ? '' : ` ${tt[0] ? '✓' : '○'}${tt[1] ? '✓' : '○'}`}</li>`; }).join('') : '');
  setHTML($('taskList'), lst);
  $('tasksN').textContent = sab ? 'Fake' : `${mine.filter(taskDone).length}/${mine.length}`;
  // sabotage alert
  const s = G.ph === 'play' ? G.sab : null;
  if (s && (s.t !== 'dark' || true)) {
    const M = { dark: () => ['Tunnel! Lights out!', 'Dark for ' + Math.ceil(s.left) + ' s'], boil: () => ['Boiler overheating! ' + Math.ceil(s.left) + ' s', 'Go to the Boiler car and turn the red valve'], cpl: () => [`${CARS[s.j].name}–${CARS[s.j + 1].name} coupling breaking! ${Math.ceil(s.left)} s`, `Needs two people: hold both levers at the same time ${s.hA ? '✓' : '○'} ${s.hB ? '✓' : '○'}`], door: () => ['A door is locked!', 'Opens in ' + Math.ceil(s.left) + ' s'], spd: () => ['The train is speeding up!', Math.ceil(s.left) + ' s'], fire: () => [`FIRE in the ${CARS[s.car].name}! ${Math.ceil(s.left)} s`, `Use both extinguishers ${s.f[0] ? '✓' : '○'} ${s.f[1] ? '✓' : '○'}`] }, msg = M[s.t] ? M[s.t]() : ['Sabotage!', ''];
    setHTML($('alert'), `${esc(msg[0])}<small>${esc(msg[1])}</small>`);
  }
  if (!s && G.ph === 'play' && G.fin) setHTML($('alert'), `FINAL BRAKE! Everyone to the Engine!<small>${G.fin.n || 0}/${G.fin.of || 0} passengers there · ${Math.max(0, 6 - G.fin.t).toFixed(1)} s to stop</small>`);
  show('alert', !!s || (G.ph === 'play' && !!G.fin));
  $('alert').style.background = !s && G.fin ? 'rgba(30,110,60,.92)' : '';
  const danger = s && (s.t === 'boil' || s.t === 'cpl' || s.t === 'fire');
  $('flash').style.opacity = danger ? (.5 + .5 * Math.sin(performance.now() / 180)) : G.ph === 'play' && G.pr > .9 ? .25 + .25 * Math.sin(performance.now() / 300) : 0;
  // buttons
  near = findNear();
  const nb = nearBody(), kt = killTarget(), dead = myDead();
  $('useBtn').classList.toggle('on', !!near && near.kind !== 'vent');
  $('useBtn').firstChild.textContent = near?.kind === 'lever' ? 'Pull' : near?.kind === 'team' ? 'Hold' : near?.kind === 'bell' ? 'Bell' : near?.kind === 'fire' ? 'Spray' : 'Use';
  $('repBtn').classList.toggle('on', !!nb); show('repBtn', !dead);
  show('killBtn', sab && !dead); show('sabBtn', sab); show('ventBtn', sab && !dead);
  $('killBtn').classList.toggle('on', !!kt);
  const kc = G.kc[myPeer] || 0; $('killBtn').firstChild.textContent = kc > 0 ? 'Out ' + Math.ceil(kc) : 'Out';
  $('sabBtn').classList.toggle('on', sab && !G.sab && G.scd <= 0);
  $('ventBtn').classList.toggle('on', near?.kind === 'vent');
  const pr = near ? (near.kind === 'task' ? (near.sp.label || near.s.label) + (sab ? ' (fake)' : '') : near.kind === 'team' ? TEAM[near.k].label + ': hold, a teammate must hold the other button' : near.kind === 'fire' ? 'Grab the extinguisher!' : near.kind === 'valve' ? 'Turn the valve!' : near.kind === 'lever' ? 'Hold the lever (a friend must hold the other one)' : near.kind === 'bell' ? 'Emergency bell' : 'Sneak through the vent') : nb ? 'Passenger down! Report it' : '';
  $('prompt').textContent = pr; show('prompt', !!pr && G.ph === 'play');
  if (sabOpen) renderSabMenu();
  renderMeeting();
}
function carIndexAt(x) { for (let i = 0; i < 6; i++) if (Math.abs(x - carX(i)) <= L / 2 + .7) return i; return -1; }

// ---------------- world sync each frame ----------------
const markerGeo = new THREE.OctahedronGeometry(.16), markerMat = new THREE.MeshStandardMaterial({ color: '#ffc24a', emissive: '#ffaa00', emissiveIntensity: 1.6 });
const markers = STATIONS.map(s => { const m = new THREE.Mesh(markerGeo, markerMat); m.position.set(s.x, 2.1, s.z); m.visible = false; scene.add(m); return m; });
const ringMat = new THREE.MeshBasicMaterial({ color: '#ffc24a', transparent: true, opacity: .5, depthWrite: false });
const rings = STATIONS.map(s => { const r = new THREE.Mesh(new THREE.RingGeometry(.35, .45, 32), ringMat); r.rotation.x = -Math.PI / 2; r.position.set(s.x, .04, s.z); r.visible = false; scene.add(r); return r; });
const teamRings = TEAM.flatMap(() => [0, 1]).map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.35, .47, 32), new THREE.MeshBasicMaterial({ color: '#5fa0ff', transparent: true, opacity: .65, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); return r; });
const fixRing = new THREE.Mesh(new THREE.RingGeometry(.4, .55, 32), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: .7, depthWrite: false })); fixRing.rotation.x = -Math.PI / 2; scene.add(fixRing);
function syncWorld(t, ps) {
  const playing = G && G.ph === 'play';
  const mine = new Set(myTasks().filter(i => !taskDone(i)));
  markers.forEach((m, i) => { const on = playing && mine.has(i); m.visible = on; rings[i].visible = on; if (on) { const sp = taskSpot(i); m.position.set(sp.x, 2.1 + Math.sin(t * 3 + i) * .1, sp.z); rings[i].position.set(sp.x, .04, sp.z); m.rotation.y = t * 2; } });
  world.setFire(playing && G.sab?.t === 'fire' ? G.sab.car : null, G?.sab?.f || [0, 0]);
  if (playing && G.sab?.t === 'fire') { const i = G.sab.f[0] ? 1 : 0, sp = FIRE_SPOTS[i]; fixRing.visible = true; fixRing.position.set(carX(G.sab.car) + sp.lx, .05, sp.lz); }
  // team mission spots glow blue for everyone
  teamRings.forEach((r, j) => { const k = j >> 1, tm = TEAM[k], sp = j & 1 ? tm.b : tm.a; r.visible = playing && !!G.team && !((G.tm | 0) & (1 << k)) && sp.car < G.dc; r.position.set(sp.x, .045, sp.z); });
  fixRing.visible = false;
  if (playing && G.sab?.t === 'boil') { fixRing.visible = true; fixRing.position.set(VALVE.x, .05, VALVE.z); }
  if (playing && G.sab?.t === 'cpl') { const lp = leverPos(G.sab.j, carIndexAt(me.x) <= G.sab.j ? 'A' : 'B'); fixRing.visible = true; fixRing.position.set(lp.x, .05, lp.z); }
  fixRing.scale.setScalar(1 + Math.sin(t * 6) * .15);
  world.setLeverAlarm(playing && G.sab?.t === 'cpl' ? G.sab.j : -1, t, playing && G.sab?.t === 'cpl' ? { A: G.sab.hA, B: G.sab.hB } : null);
  // bodies
  const want = new Set((G?.ph === 'play' ? G.bd : []).map(b => b[0]));
  for (const p of Object.keys(bodies)) if (!want.has(p)) dropBody(p);
  if (G?.ph === 'play') for (const b of G.bd) {
    if (!bodies[b[0]]) { const c = makeDowned(names[b[0]]?.lk || [0, 0, 0, 0, 0, 0]); c.root.position.set(b[1], 0, b[2]); scene.add(c.root); bodies[b[0]] = c; }
    bodies[b[0]].stars.rotation.y = t * 3;
  }
}

// ---------------- main loop ----------------
const clock = new THREE.Clock();
let lastCount = 0, beepAcc = 0, hissAcc = 0, padMove = { x: 0, y: 0 };
const pad = initPad({
  setPad(on) { document.body.classList.toggle('pad', on); const L = on ? { useBtn: 'A', repBtn: 'X', killBtn: 'Y', sabBtn: 'RB', ventBtn: 'LB' } : { useBtn: 'E', repBtn: 'R', killBtn: 'Q', sabBtn: 'F', ventBtn: 'V' }; for (const id in L) $(id).querySelector('small').textContent = L[id]; if (on) toast('Controller ready: stick moves, A uses, B goes back'); },
  audio, toast, playing: () => mode === 'game' && G?.ph === 'play',
  phase: () => mode === 'game' ? G?.ph : 'menu',
  useDown() { if (near?.kind === 'lever' || near?.kind === 'team') holdUse = true; else $('useBtn').click(); },
  useUp() { holdUse = false; },
  report() { $('repBtn').click(); }, kill() { $('killBtn').click(); }, vent() { $('ventBtn').click(); },
  sab() { $('sabBtn').click(); }, closeSab() { sabOpen = false; renderSabMenu(); },
});
let hornDone = 0, heartAcc = 0;
function sabSounds(dt) {
  if (G?.ph === 'play') {
    if (G.pr > .75 && hornDone !== G.gid) { hornDone = G.gid; sfx('horn'); toast('The broken bridge is close! Hurry!', 3000); }
    if (G.pr > .85) { heartAcc -= dt; if (heartAcc <= 0) { heartAcc = G.pr > .95 ? .45 : .75; sfx('heart'); } }
  }
  const s = G?.ph === 'play' ? G.sab : null;
  if (!s) return;
  if ((s.t === 'boil' || s.t === 'cpl' || s.t === 'fire') && s.left < 10) { beepAcc -= dt; if (beepAcc <= 0) { beepAcc = 1; sfx('beep'); } }
  if (s.t === 'boil') { hissAcc -= dt; if (hissAcc <= 0) { hissAcc = 2.5; sfx('hiss'); } }
}
let hostAcc = 0, pubAcc = 0, camX = carX(2), camZ = 0, shake = 0;
let lastReal = performance.now(), qAcc = 0, qN = 0, quality = window.__lowq ? 0 : 2;
function setQuality(q) {
  quality = q;
  renderer.setPixelRatio(q >= 2 ? Math.min(devicePixelRatio, 1.75) : q === 1 ? 1 : .7);
  renderer.shadowMap.enabled = q >= 1; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  resize();
}
if (quality === 0) setQuality(0);
window.fgwfPlayState = () => mode === 'game' && ['play','meet'].includes(G?.ph) ? 'on' : 'off';
function frame() {
  requestAnimationFrame(frame);
  try { step(); } catch (e) { console.error(e); }
}
function step() {
  const now = performance.now(), realDt = Math.min(1, (now - lastReal) / 1000); lastReal = now;
  const dt = Math.min(.05, clock.getDelta()), t = clock.elapsedTime;
  padMove = pad.poll(realDt);
  // drop quality on slow devices
  if (quality > 0) { qAcc += realDt; qN++; if (qAcc > 3) { if (qN / qAcc < 28) setQuality(quality - 1); qAcc = 0; qN = 0; } }
  let ps = [];
  if (mode === 'game') {
    ps = allPlayers();
    // host work
    if (amHost()) {
      hostAcc += realDt;
      if (hostAcc >= .1) { host(hostAcc); hostAcc = 0; }
      pubAcc += realDt;
      if (pubAcc >= .2 && H) { pubAcc = 0; H.v = (H.v || 0) + 1; pres({ g: H }); }
      G = H;
    } else {
      H = null;
      const hp = hostPeer(), hpres = others().find(p => p.peer === hp)?.presence;
      if (hpres?.g && typeof hpres.g === 'object' && hpres.g.ph) { G = hpres.g; lastGFromHost = G; }
      if (local.g) pres({ g: null });
    }
    if (G) { onState(); }
    moveMe(Math.min(.1, realDt));
    // lever holding
    holdLever = holdUse && (near?.kind === 'lever' || near?.kind === 'team') && G?.ph === 'play';
    const hd = holdLever && near.kind === 'lever' && G.sab?.t === 'cpl' ? [G.sab.j, near.side] : null;
    const th = holdLever && near.kind === 'team' ? [near.k, near.side] : null;
    if (JSON.stringify(th) !== JSON.stringify(local.th ?? null)) pres({ th });
    if (JSON.stringify(hd) !== JSON.stringify(local.hd ?? null)) pres({ hd });
    const tk = taskOpen() ? 1 : 0; if ((local.tk | 0) !== tk) pres({ tk });
    sendPos(false);
    if (ps.length > lastCount && lastCount > 0) sfx('join');
    lastCount = ps.length;
    const nChat = chatLog.length;
    pullChat(ps); drawChat();
    if (chatLog.length > nChat && chatLog[chatLog.length - 1].peer !== myPeer) sfx('pop');
    sabSounds(realDt);
    renderHud();
    if (G?.ph === 'lobby') renderLobby(ps);
    if (G?.ph === 'role') { /* overlay hides itself on phase change */ }
  }
  // my avatar
  const dead = myDead();
  myAvatar.root.position.set(me.x, dead ? .3 + Math.sin(t * 2) * .08 : 0, me.z);
  myAvatar.root.rotation.y = lerpAngle(myAvatar.root.rotation.y, me.rot, Math.min(1, dt * 14));
  myAvatar.update(dt, me.moving, 1, { reach: taskOpen(), lever: holdLever, anim: animFor(local, myPeer) });
  if (me.moving && mode === 'game') { stepT -= dt; if (stepT <= 0) { stepT = .3; if (!myDead()) sfx('step'); } }
  if (myAvatar.ghostOn !== dead) { myAvatar.setGhost(dead); myAvatar.ghostOn = dead; }
  setCrate(myAvatar, G?.ph === 'play' && !!local.cr);
  // others
  const seen = new Set();
  if (mode === 'game') for (const p of ps) {
    if (p.me) continue; seen.add(p.peer);
    const nm = names[p.peer], a = avatarFor(p.peer, nm.lk), q = Array.isArray(p.pr.p) ? p.pr.p : null;
    if (q) { a.tx = +q[0] || 0; a.tz = +q[1] || 0; a.trot = +q[2] || 0; if (a.x == null) { a.x = a.tx; a.z = a.tz; } }
    if (a.x == null) { a.c.root.visible = false; continue; }
    const k = Math.min(1, dt * 12); a.x += (a.tx - a.x) * k; a.z += (a.tz - a.z) * k;
    a.rot = lerpAngle(a.rot, a.trot, k);
    const theyDead = !!G && G.ph !== 'lobby' && G.pl.includes(p.peer) && deadSet(G).has(p.peer);
    const visible = !theyDead || dead;
    a.c.root.visible = visible && (G?.ph !== 'lobby' || true) && !(G && G.ph !== 'lobby' && !G.pl.includes(p.peer) && false);
    if (a.ghost !== theyDead) { a.c.setGhost(theyDead); a.ghost = theyDead; }
    a.c.root.position.set(a.x, theyDead ? .3 + Math.sin(t * 2 + 1) * .08 : 0, a.z); a.c.root.rotation.y = a.rot;
    a.c.update(dt, !!p.pr.mv, 1, { reach: !!p.pr.tk, lever: Array.isArray(p.pr.hd), anim: animFor(p.pr, p.peer) });
    setCrate(a.c, G?.ph === 'play' && !!p.pr.cr && visible);
    if (p.pr.pn !== a.pn) { if (a.pn !== undefined) a.c.punch?.(); a.pn = p.pr.pn; }
    if (p.pr.wv !== a.wv) { if (a.wv !== undefined) a.c.wave(); a.wv = p.pr.wv; }
    const tg = tagFor(p.peer, nm.n, TOP[nm.lk[3]]);
    const darkHide = G?.ph === 'play' && G.sab?.t === 'dark' && !mySab() && Math.hypot(a.x - me.x, a.z - me.z) > 3.2;
    placeTag(tg, a.x, 2.25, a.z, visible && !darkHide && mode === 'game');
    if (darkHide) a.c.root.visible = false;
  }
  for (const p of Object.keys(avatars)) if (!seen.has(p)) dropAvatar(p);
  if (mode === 'game') { const tg = tagFor('_me', me.name || 'You', '#ffffff'); placeTag(tg, me.x, 2.25 + (dead ? .3 : 0), me.z, true); }
  else if (tags._me) tags._me.style.display = 'none';
  syncWorld(t, ps);
  // camera
  let speed = 1;
  if (G && mode === 'game') { speed = G.ph === 'end' ? (G.win?.w === 'crew' ? 0 : 1.6) : G.ph === 'lobby' ? .6 : G.spd || 1; }
  else speed = .7;
  curSpeed += (speed - curSpeed) * Math.min(1, dt * .8);
  const darkOn = mode === 'game' && G?.ph === 'play' && G.sab?.t === 'dark';
  curDark += ((darkOn ? 1 : 0) - curDark) * Math.min(1, dt * 3);
  if (G?.ph === 'play' && G.sab?.t === 'boil') shake = .05; else shake *= .9;
  const phoneMenu = mode === 'menu' && innerWidth <= 760;
  if (phoneMenu) { if (!camera.view || camera.view.fullHeight !== Math.round(innerHeight * 1.6)) camera.setViewOffset(innerWidth, Math.round(innerHeight * 1.6), 0, Math.round(innerHeight * .6), innerWidth, innerHeight); }
  else if (camera.view) camera.clearViewOffset();
  if (mode === 'menu') {
    const tx = me.x, tz = me.z;
    const side = innerWidth > 760 ? -1.1 : 0;
    camera.position.set(tx + side + Math.sin(t * .25) * .3, phoneMenu ? 1.5 : 1.9, tz + (phoneMenu ? 5.2 : 3.6));
    camera.lookAt(tx + side, phoneMenu ? .95 : 1.05, tz);
    myAvatar.root.rotation.y = Math.sin(t * .6) * .6;
  } else {
    camX += (me.x - camX) * Math.min(1, dt * 6); camZ += (me.z - camZ) * Math.min(1, dt * 6);
    const narrow = innerWidth < innerHeight;
    camera.position.set(camX + (Math.random() - .5) * shake, (narrow ? 9.5 : 7.2) + (Math.random() - .5) * shake, camZ * .35 + (narrow ? 7.2 : 6.2));
    camera.lookAt(camX, .6, camZ * .6 - .3);
  }
  if (window.__cam) { const c = window.__cam; camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); }
  world.update(t, dt, { speed: curSpeed, boil: G?.ph === 'play' && G.sab?.t === 'boil', ring: G?.ph === 'meet' ? 1 : 0, dark: curDark, fx: me.x, fz: me.z, torch: mySab() ? 14 : 9, torchR: mySab() ? 12 : 5.5 });
  if (mode === 'game' && AC && !muted && curSpeed > .05) { chugT -= dt * curSpeed; if (chugT <= 0) { chugT = .42; noiseBurst(.06, .035, 420); setTimeout(() => noiseBurst(.05, .025, 380), 120); } }
  if (!window.__cam) world.cull(camera.position.x);
  renderer.render(scene, camera);
}
let curSpeed = .7, curDark = 0, stepT = 0;
const crateGeo = new THREE.BoxGeometry(.34, .26, .26), crateMat = new THREE.MeshStandardMaterial({ color: '#c58b4a', roughness: .7 });
function setCrate(holder, on) {
  if (on && !holder.crate) { holder.crate = new THREE.Mesh(crateGeo, crateMat); holder.crate.position.set(0, 1.08, .34); holder.crate.castShadow = true; holder.root.add(holder.crate); }
  if (holder.crate) holder.crate.visible = !!on;
}
function animFor(pr, peer) {
  if (!G || mode !== 'game') return null;
  if (G.ph === 'end' && G.win && G.pl.includes(peer)) { const sab = isSabIn(G, peer), crewWon = G.win.w === 'crew'; return (G.mode === 'coop' ? crewWon : sab ? !crewWon : crewWon) ? 'cheer' : 'cry'; }
  if (G.ph === 'lobby' && (pr.em === 'dance' || pr.em === 'talk')) return pr.em;
  return null;
}
function lerpAngle(a, b, k) { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; }

if (window.__test) window.__ls = { renderer, me, act, state: () => G, peer: () => myPeer, sendPos: () => sendPos(true), avatars, openTask: (d) => openTask(d, () => { window.__done = (window.__done || 0) + 1; }, sfx) };
(async () => {
  try {
    await loadPeople('models/people/', (l, t) => { $('bootMsg').textContent = 'Boarding the passengers… ' + (t ? Math.round(l / t * 100) + '%' : Math.round(l / 1024) + ' KB'); });
    rebuildMe();
  } catch (e) { console.warn('Could not load the people model, using built-in characters', e); }
  showMenu();
  $('boot').classList.add('hide');
  requestAnimationFrame(frame);
})();
