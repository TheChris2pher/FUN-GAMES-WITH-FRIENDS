import { Board, attachPen, PALETTE, W } from './board.js';
import { avatarSVG, randomAvatar, COUNTS } from './avatar.js';
import { play, setSound } from './sound.js';
import { io } from 'socket.io-client';
import config from '../game/config.js';
import { Lexicon, LEVELS } from '../game/lexicon.js';
import { plan } from './autodraw.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
};
const face = (avatar, cls = 'face') => el('div', { className: cls, innerHTML: avatarSVG(avatar) });

// Browser storage can be blocked; the game still works without it.
const store = (area, key, value) => {
  try {
    if (value === undefined) return JSON.parse(area().getItem(key));
    area().setItem(key, JSON.stringify(value));
  } catch { return null; }
};
const local = (k, v) => store(() => localStorage, 'doodlemat.' + k, v);
const tab = (k, v) => store(() => sessionStorage, 'doodlemat.' + k, v);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const device = local('device') || newId(); local('device', device);
const token = tab('token') || newId(); tab('token', token);

// On the website, or opened as a file, online rooms run on the separate game server.
const away = location.protocol === 'file:' || /(^|\.)chris2pr\.com$/.test(location.hostname);
const socket = io(away ? config.server : undefined, { autoConnect: false, timeout: 60000, reconnectionDelayMax: 3000 });
const emit = (event, ...args) => (S?.local ? localGame[event]?.(...args) : socket.emit(event, ...args));
let lexicon = null;
// The word list is big, so it is only loaded for one-screen mode. Online, the server sends what is needed.
const loadWords = () => (lexicon ? Promise.resolve() : new Promise((ok, fail) => {
  const s = el('script', { src: 'words-data.js?v=__WORDS_VERSION__', onerror: fail, onload: () => { lexicon = new Lexicon(globalThis.DOODLEMAT_WORDS); ok(); } });
  document.head.append(s);
}));
let S = null;                 // the room as this player sees it; null on the home screen
let deadline = 0, lastTick = 0;
const muted = new Set();

/* ---------- Home ---------- */
let avatar = local('avatar') || randomAvatar();
const inviteCode = () => (/[?&]room=([A-Za-z0-9]{6})\b/.exec(location.search) || [])[1]?.toUpperCase();
const setUrl = code => { try { history.replaceState(null, '', code ? '?room=' + code : location.pathname); } catch { /* not allowed for files in some browsers */ } };

function showAvatar() { $('avatar').innerHTML = avatarSVG(avatar); local('avatar', avatar); }
['color', 'body', 'eyes', 'mouth'].forEach((part, i) => $('parts').append(el('button', {
  type: 'button', textContent: 'Change ' + part, onclick() { avatar[i] = (avatar[i] + 1) % COUNTS[i]; showAvatar(); }
})));
showAvatar();
$('name').value = local('name') || '';

let pending = null, statusTimer, giveUpTimer;
function showStatus(text) { $('joinStatus').textContent = text || ''; $('joinStatus').hidden = !text; }
function stopJoining() {
  pending = null;
  clearTimeout(statusTimer); clearTimeout(giveUpTimer);
  showStatus('');
  for (const id of ['createBtn', 'codeBtn', 'publicBtn']) $(id).disabled = false;
}
function showHome(error) {
  stopJoining();
  S = null;
  $('room').hidden = true; $('home').hidden = false; $('offline').hidden = true;
  if ($('playerDialog').open) $('playerDialog').close();
  const code = inviteCode();
  $('localBtn').disabled = false;
  $('createBtn').textContent = code ? "Join your friend's room" : 'Create room';
  $('codeRow').hidden = $('localBtn').hidden = !!code;
  $('publicBtn').hidden = !!code || !config.publicRooms;
  $('joinError').hidden = !error; $('joinError').textContent = error || '';
}
function join(req) {
  stopJoining();
  $('joinError').hidden = true;
  for (const id of ['createBtn', 'codeBtn', 'publicBtn']) $(id).disabled = true;
  local('name', $('name').value.trim());
  pending = req;
  if (socket.connected) return sendJoin();
  statusTimer = setTimeout(() => showStatus('Waking up the game server. This can take up to a minute.'), 1500);
  giveUpTimer = setTimeout(() => {
    socket.disconnect();
    showHome("The online server isn't answering. Try again in a minute, or play on one screen.");
  }, 90000);
  socket.connect();
}
function sendJoin() {
  const req = pending;
  socket.timeout(10000).emit('join', { name: $('name').value, avatar, token, device, level: local('level') || 'easy', ...req }, (err, res) => {
    if (pending !== req) { if (!err && res.snapshot) socket.emit('leave'); return; }
    if (err) return showHome("The server didn't answer. Check your connection and try again.");
    if (!res.snapshot) {
      if (res.gone) tab('code', null);
      if (res.gone && res.error) setUrl();
      return showHome(res.error);
    }
    stopJoining();
    enter(res.snapshot);
  });
}
function joinByCode() {
  const code = $('code').value.trim().toUpperCase();
  if (/^[A-Z0-9]{6}$/.test(code)) return join({ action: 'code', code });
  $('joinError').textContent = 'Type the 6-character room code from your friend.'; $('joinError').hidden = false;
  $('code').focus();
}
$('join').onsubmit = e => {
  e.preventDefault();
  const code = inviteCode();
  if (code) join({ action: 'code', code });
  else if ($('code').value.trim()) joinByCode();
  else join({ action: 'create' });
};
$('codeBtn').onclick = joinByCode;
$('publicBtn').onclick = () => join({ action: 'play' });
$('localBtn').onclick = () => openLocal();
// Start waking the server while the player picks a name.
if (away) fetch(config.server + '/healthz', { mode: 'no-cors' }).catch(() => {});

// The pad on the home page draws a snail, then it's yours to scribble on.
const demo = new Board($('demo'));
{
  const ops = [], stroke = (color, size, pts) => {
    pts = pts.map(Math.round);
    ops.push([0, 1, color, size, pts[0], pts[1]]);
    for (let i = 0; i + 3 < pts.length; i += 2) ops.push([0, 0, color, size, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]]);
  };
  const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)).flat();
  const wob = t => Math.sin(t * 37) * 2.500;
  stroke(12, 9, curve(46, t => [340 + 170 * Math.cos(t * 6.400 + 1.600) + wob(t), 285 + 160 * Math.sin(t * 6.400 + 1.600) + wob(t + 1)]));
  stroke(12, 9, curve(60, t => { const r = 122 * (1 - t) + 8, a = t * 13 + 1.600; return [340 + r * 1.050 * Math.cos(a), 285 + r * Math.sin(a)]; }));
  stroke(12, 9, curve(40, t => [150 + 470 * t, 462 + Math.sin(t * 9) * 5]));
  stroke(12, 9, [150, 462, 178, 440, 214, 424, 248, 410]);
  stroke(12, 9, curve(26, t => [620 + 55 * Math.sin(t * 3.100), 462 - 215 * t]));
  stroke(12, 9, curve(20, t => [620 - 62 * Math.sin(t * 1.570), 247 + 110 * t * t - 20 * Math.sin(t * 3.140)]));
  stroke(12, 9, [558, 337, 548, 372, 516, 396, 458, 404]);
  stroke(12, 7, [598, 250, 588, 205, 570, 172]); stroke(12, 7, [630, 252, 640, 205, 660, 176]);
  stroke(12, 20, [568, 166]); stroke(12, 20, [664, 170]);
  stroke(12, 14, [622, 300]);
  stroke(12, 7, [604, 342, 618, 354, 636, 350, 648, 338]);
  ops.push([1, 4, 235, 285], [1, 3, 610, 400]);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) demo.load(ops);
  else {
    let i = 0;
    const step = () => { for (let k = 0; k < 2 && i < ops.length; k++) demo.apply(ops[i++]); if (i < ops.length) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  attachPen(demo, () => ({ kind: 'brush', color: 8, size: 9 }), () => {});
}

/* ---------- Entering and leaving a room ---------- */
function enter(snap) {
  const back = S && S.code === snap.code;
  $('chat').hidden = false; $('localPanel').hidden = true;
  S = { ...snap, guessed: false };
  if (!snap.isPublic) setUrl(snap.code);
  tab('code', snap.code);
  $('home').hidden = true; $('room').hidden = false;
  if (!back) { $('log').replaceChildren(); muted.clear(); }
  pen.cancel(); board.load(snap.ops);
  setState(snap.state, true);
}
function leave() { clearTimeout(localTimer); emit('leave'); tab('code', null); setUrl(); showHome(); }
$('leaveBtn').onclick = () => { if (S.state.phase === 'lobby' || leaveArmed()) leave(); };
let armedAt = 0;
function leaveArmed() {
  if (Date.now() - armedAt < 4000) return true;
  armedAt = Date.now();
  addLog({ kind: 'info', text: 'Press leave again to quit this game.' });
  return false;
}

socket.on('connect', () => {
  $('offline').hidden = true;
  if (S && !S.local) pending = { action: 'code', code: S.code, rejoin: true };
  if (pending) sendJoin();
});
socket.on('disconnect', () => { if (S && !S.local) $('offline').hidden = false; });
socket.on('removed', why => {
  tab('code', null); setUrl();
  showHome({ kicked: 'You were kicked from the room.', banned: 'You were banned from the room.', elsewhere: 'You opened this game in another tab.' }[why]);
});

/* ---------- Game state ---------- */
const board = new Board($('board'));
const me = () => S.players.find(p => p.id === S.you);
const nameOf = id => S.players.find(p => p.id === id)?.name ?? 'Someone';
const drawing = () => S?.state.phase === 'drawing' && S.state.drawerId === S.you;
const isHost = () => S.hostId === S.you && !S.isPublic;

socket.on('players', ({ players, hostId }) => {
  if (!S) return;
  const hostChanged = S.hostId !== hostId, count = S.players.length;
  S.players = players; S.hostId = hostId;
  renderPlayers();
  if (S.state.phase === 'lobby' && (hostChanged || count !== players.length)) renderOverlay();
});
socket.on('settings', s => { if (S) { S.settings = s; if (S.state.phase === 'lobby') renderOverlay(); } });
socket.on('phase', st => { if (S) setState(st); });
socket.on('mask', mask => { if (S) { S.state.mask = mask; renderWord(); } });
socket.on('word', word => { if (S) { S.state.word = word; renderWord(); renderRating(); play('you'); } });
socket.on('draw', ops => { if (S) for (const op of ops) board.apply(op); });
socket.on('undo', () => { if (S) board.undo(); });
socket.on('chat', m => { if (S) { addLog(m); if (['join', 'leave', 'correct'].includes(m.kind) && m.id !== S.you) play(m.kind); } });

function setState(st, quiet) {
  S.state = st;
  deadline = performance.now() + st.remaining; lastTick = 0;
  if (!quiet) {
    if (['roundStart', 'choosing', 'lobby'].includes(st.phase)) { pen.cancel(); board.load([]); }
    if (st.phase === 'drawing') { S.rated = false; if (st.drawerId === S.you) { tool.kind = 'brush'; tool.color = 12; tool.size = 8; } }
    if (st.phase === 'turnEnd') {
      play(st.result.reason === 'allGuessed' ? 'correct' : 'timeUp');
      addLog({ kind: 'info', text: `The word was "${st.result.word}".` });
    }
    if (st.phase === 'choosing' && st.drawerId === S.you) play('turn');
    if (st.phase === 'gameOver') play('win');
  }
  $('rulerTicks').style.setProperty('--n', Math.max(1, st.total / 1000));
  $('ruler').style.visibility = st.phase === 'drawing' || st.phase === 'choosing' ? 'visible' : 'hidden';
  $('roundLabel').textContent = st.phase === 'lobby' ? (S.local ? 'One screen' : S.isPublic ? 'Public room' : 'Private room') : `Round ${st.round} of ${st.rounds}`;
  $('stage').classList.toggle('lobby', st.phase === 'lobby');
  $('board').classList.toggle('live', drawing());
  $('tools').hidden = !drawing();
  stopAuto(); renderHelp();
  $('saveBtn').hidden = st.phase !== 'turnEnd' || !board.ops.length;
  renderTools(); renderPlayers(); renderWord(); renderRating(); renderOverlay(); updateInput();
  if (S.local) renderLocalPanel();
}

setInterval(() => {
  if (!S || !S.state.total) return;
  const left = Math.max(0, deadline - performance.now()), secs = Math.ceil(left / 1000);
  $('rulerFill').style.transform = `scaleX(${left / S.state.total})`;
  $('seconds').textContent = secs;
  const low = S.state.phase === 'drawing' && secs <= 10;
  $('ruler').classList.toggle('low', low);
  if (low && secs > 0 && secs !== lastTick) { lastTick = secs; play('tick'); }
}, 100);

function renderPlayers() {
  const st = S.state, ranks = [...S.players].sort((a, b) => b.score - a.score);
  const old = $('players').scrollTop;
  $('players').replaceChildren(...S.players.map(p => {
    const isDrawer = p.id === st.drawerId, tags = [];
    if (p.id === S.hostId && !S.isPublic) tags.push('Host');
    if (!p.connected) tags.push('Reconnecting');
    const pic = face(p.avatar);
    if (isDrawer) pic.append(el('div', { className: 'badge', title: 'Drawing', innerHTML: PENCIL }));
    const sub = el('span', { className: 'sub', textContent: [st.phase === 'lobby' ? '' : `${p.score} points`, ...tags].filter(Boolean).join(', ') || 'Ready' });
    if (muted.has(p.id)) sub.append(el('span', { className: 'muted-mark', textContent: ' muted' }));
    const b = el('button', { type: 'button', onclick: () => { if (!S.local) playerMenu(p.id); } },
      el('span', { className: 'rank', textContent: st.phase === 'lobby' ? '' : ranks.findIndex(q => q.score === p.score) + 1 }),
      el('span', { className: 'who' }, el('span', { className: 'nm', textContent: p.name + (p.id === S.you && !S.local ? ' (you)' : '') }), sub), pic);
    b.className = [p.id === S.you && 'me', p.guessed && 'guessed', !p.connected && 'away'].filter(Boolean).join(' ');
    return el('li', {}, b);
  }));
  $('players').scrollTop = old;
}
const PENCIL = '<svg viewBox="0 0 24 24"><path d="M3 21l1.500-6L16 3.500 20.500 8 9 19.500z" fill="#ffc531" stroke="#14181f" stroke-width="1.800" stroke-linejoin="round"/><path d="M3 21l1-3.500L6.500 20z" fill="#14181f"/></svg>';

function renderWord() {
  const st = S.state, box = $('word');
  let label = '', word = '';
  box.classList.toggle('peek', !!S.local && st.phase === 'drawing');
  if (S.local && st.phase === 'drawing') return renderPeek(false);
  if (st.phase === 'lobby') label = S.local ? '' : S.isPublic ? 'Waiting for more players' : 'Waiting for the host to start';
  else if (st.phase === 'drawing') {
    if (st.word) { label = drawing() ? 'Draw this' : 'You got it'; word = st.word; }
    else if (!st.mask) { label = 'Guess this'; word = 'Hidden'; }
    else label = 'Guess this';
  } else if (st.phase === 'turnEnd') { label = 'The word was'; word = st.result.word; }
  $('wordLabel').textContent = label;
  if (st.phase === 'drawing' && !st.word && st.mask) {
    const counts = st.mask.join('').split(/[^\p{L}\p{N}_]+/u).filter(Boolean).map(w => [...w].length);
    box.replaceChildren(...st.mask.map(c => el('span', { textContent: c === ' ' ? '\u00a0' : c })), el('sup', { textContent: counts.join(' ') }));
    box.setAttribute('aria-label', `${counts.join(' and ')} letters`);
  } else { box.textContent = word; box.removeAttribute('aria-label'); }
}
const canRate = () => !S.local && S.state.phase === 'drawing' && !drawing() && !S.rated;
function renderRating() { $('rating').hidden = !canRate(); }
$('likeBtn').onclick = () => { socket.emit('rate', true); S.rated = true; renderRating(); };
$('dislikeBtn').onclick = () => { socket.emit('rate', false); S.rated = true; renderRating(); };

/* ---------- Overlay ---------- */
function renderOverlay() {
  const st = S.state, box = $('overlay');
  let kids = null;
  if (st.phase === 'lobby') return S.local ? renderLocalSetup() : renderLobby();
  if (st.phase === 'pass') kids = passCard();
  if (st.phase === 'roundStart') kids = [el('h2', { textContent: `Round ${st.round}` }), st.level ? el('p', { textContent: `${st.level} words` }) : null];
  if (st.phase === 'choosing') {
    if (st.choices) kids = [el('h2', { textContent: S.settings.mode === 'combination' ? 'Choose two words to draw together' : 'Choose a word to draw' }),
      el('div', { className: 'choices' }, ...st.choices.map((c, i) => el('div', { className: 'choice' },
        el('button', { className: 'btn primary', type: 'button', textContent: c.map(x => x.word).join(' + '), onclick: () => emit('choose', i) }),
        ...c.filter(x => x.meaning).map(x => el('span', { textContent: (c.length > 1 ? `${x.word}: ` : '') + x.meaning })))))];
    else kids = [face(S.players.find(p => p.id === st.drawerId)?.avatar, 'bigface'), el('h2', { textContent: `${nameOf(st.drawerId)} is choosing a word` })];
  }
  if (st.phase === 'turnEnd') {
    const why = { allGuessed: 'Everyone guessed it!', time: "Time's up!", drawerLeft: 'The drawer left.' }[st.result.reason] ?? st.result.reason;
    kids = [el('p', { textContent: why }), el('h2', { textContent: st.result.word }), st.result.meaning ? el('p', { className: 'note', textContent: st.result.meaning }) : null,
      el('ul', { className: 'gains' }, ...st.result.points.map(g => el('li', {}, el('span', { textContent: nameOf(g.id) }),
        el('span', { className: g.gain ? 'up' : 'zero', textContent: g.gain ? `+${g.gain}` : '0' })))), S.local ? nextButton('Next turn', nextLocalTurn) : null];
  }
  if (st.phase === 'gameOver') {
    const r = st.result.ranking, best = r.filter(p => p.score === r[0]?.score);
    const title = !r[0]?.score ? 'Nobody scored this time' : best.length > 1 ? "It's a tie!" : `${r[0].name} wins!`;
    const step = (p, place, cls) => p && el('div', { className: cls }, face(p.avatar), el('b', { textContent: p.name }), el('span', { textContent: `${p.score} points` }), el('div', { className: 'step', textContent: place }));
    const place = i => r.findIndex(p => p.score === r[i]?.score) + 1;
    kids = [el('h2', { textContent: title }), el('div', { className: 'podium' }, step(r[1], place(1), 'second'), step(r[0], 1, 'first'), step(r[2], place(2), 'third')), S.local ? nextButton('Play again', () => localPhase({ phase: 'lobby' })) : null];
  }
  box.hidden = !kids;
  if (kids) box.replaceChildren(el('div', { className: 'inner' }, ...kids.filter(Boolean)));
}

const OPTIONS = [
  ['level', 'Word level', LEVELS.map(l => l.id), id => LEVELS.find(l => l.id === id).label],
  ['maxPlayers', 'Players', Array.from({ length: 19 }, (_, i) => i + 2)],
  ['drawTime', 'Draw time', [15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 150, 180, 210, 240], v => `${v} sec`],
  ['rounds', 'Rounds', [2, 3, 4, 5, 6, 7, 8, 9, 10]],
  ['mode', 'Game mode', ['normal', 'hidden', 'combination'], v => ({ normal: 'Normal', hidden: 'Hidden', combination: 'Combo' })[v]],
  ['wordCount', 'Word choices', [1, 2, 3, 4, 5]],
  ['hints', 'Hints', [0, 1, 2, 3, 4, 5]]
];
const MODE_HELP = {
  normal: 'Guessers see one blank for each letter.',
  hidden: "Guessers don't see the word length or any hints.",
  combination: 'The drawer draws two words at once, and guessers need both.'
};
function renderLobby() {
  const box = $('overlay');
  box.hidden = false;
  if (S.isPublic) {
    box.replaceChildren(el('div', { className: 'inner' }, face(me()?.avatar, 'bigface'), el('h2', { textContent: S.players.length > 1 ? 'Starting soon' : 'Waiting for another player' }),
      S.players.length > 1 ? null : el('p', { textContent: 'The game starts by itself when someone joins. To play with friends, leave and create a private room.' })));
    return;
  }
  // Someone is typing custom words: leave the form alone.
  if (document.activeElement?.id === 'customWords' && box.contains(document.activeElement)) return;
  const host = isHost(), s = S.settings, change = patch => { if (patch.level) local('level', patch.level); socket.emit('settings', patch); };
  const row = ([key, label, values, fmt = String]) => {
    const list = values.map(v => [v, fmt(v)]);
    return el('label', {}, label, el('select', { disabled: !host, onchange: e => change({ [key]: e.target.value }) }, ...list.map(([v, t]) => new Option(t, v, false, v === s[key]))));
  };
  const custom = el('textarea', { id: 'customWords', disabled: !host, value: s.customWords, maxLength: 20000, placeholder: host ? 'Separate words with commas, like: my cat, Friday pizza, our teacher' : s.customCount ? `${s.customCount} added. Only the host can see them.` : 'None added', onchange: e => change({ customWords: e.target.value }) });
  const only = el('input', { type: 'checkbox', disabled: !host, checked: s.onlyCustom, onchange: e => change({ onlyCustom: e.target.checked }) });
  const link = `${away ? config.site : location.origin + location.pathname}?room=${S.code}`;
  const linkBox = el('input', { readOnly: true, value: link, onfocus: e => e.target.select() });
  linkBox.setAttribute('aria-label', 'Invite link');
  const copy = el('button', { type: 'button', className: 'btn', textContent: 'Copy link', async onclick() {
    try { await navigator.clipboard.writeText(link); } catch { linkBox.select(); document.execCommand('copy'); }
    copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy link'; }, 1500);
  } });
  const error = el('p', { className: 'error', hidden: true }); error.setAttribute('role', 'alert');
  const start = el('button', { type: 'button', className: 'btn primary', textContent: 'Start game', onclick() {
    socket.emit('start', r => { if (r.error) { error.textContent = r.error; error.hidden = false; } });
  } });
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  box.replaceChildren(el('div', { className: 'inner' },
    el('p', {}, 'Room code: ', el('span', { className: 'code', textContent: S.code })),
    el('div', { className: 'invite' }, linkBox, copy),
    isLocal ? el('p', { className: 'note', textContent: 'This link only works on this computer. Put the game online to invite friends.' }) : null,
    el('div', { className: 'settings' }, ...OPTIONS.map(row), el('p', { className: 'note', style: 'align-self:center', textContent: MODE_HELP[s.mode] }),
      el('label', { className: 'wide' }, 'Custom words', custom), el('label', { className: 'check' }, only, 'Use only custom words')),
    error, host ? start : el('p', { textContent: `${nameOf(S.hostId)} can change the settings and start the game.` })));
}

/* ---------- Help for the drawer: meaning and auto draw ---------- */
let autoTimer = null;
function helpText() {
  return (S.state.help || []).map(h => [S.state.help.length > 1 ? `${h.word}:` : '', h.meaning, h.like ? `(Picture shows: ${h.like})` : ''].filter(Boolean).join(' ')).join('; ');
}
function renderHelp() {
  $('help').hidden = !drawing();
  if (!drawing()) return;
  const can = (S.state.help || []).some(h => h.lines);
  $('autoBtn').disabled = !can || !!autoTimer;
  $('autoBtn').querySelector('span').textContent = autoTimer ? 'Drawing' : 'Draw it for me';
  // On one screen everybody can read this line, so the meaning only shows while the drawer holds the word.
  $('meaning').textContent = S.local ? "Don't know how to draw it? Press the button." : can ? helpText() : 'Custom words have no picture or meaning.';
}
function stopAuto() { clearInterval(autoTimer); autoTimer = null; }
$('autoBtn').onclick = () => {
  if (!drawing() || autoTimer || pen.busy()) return;
  pen.flush();
  const steps = plan(S.state.help, !board.ops.length);
  autoTimer = setInterval(() => {
    const step = steps.shift();
    if (!step || !drawing()) { stopAuto(); renderHelp(); return; }
    for (const op of step) board.apply(op);
    emit('draw', step);
  }, 60);
  renderHelp();
};

/* ---------- Drawing tools ---------- */
const tool = { kind: 'brush', color: 12, size: 8 };
const SIZES = [4, 8, 16, 28, 44];
const pen = attachPen(board, () => (drawing() && !autoTimer ? tool : null), ops => emit('draw', ops));
const undo = () => { if (!drawing() || autoTimer || pen.busy() || !board.ops.length) return; pen.flush(); board.undo(); emit('undo'); };
const clear = () => { if (!drawing() || autoTimer || pen.busy() || !board.ops.length) return; pen.flush(); board.apply([2]); emit('draw', [[2]]); };
const ICONS = {
  brush: '<svg viewBox="0 0 24 24"><path d="M4 20l1-4L16.500 4.500 19.500 7.500 8 19z"/></svg>',
  erase: '<svg viewBox="0 0 24 24"><path d="M9 20l-5-5L14 5l6 6-9 9zM9 10l6 6M9 20h11"/></svg>',
  fill: '<svg viewBox="0 0 24 24"><path d="M10 4l8 8-7 7-7-7zM10 4L8 2M4 12h14M20.500 15.500s-1.500 2-1.500 3a1.500 1.500 0 003 0c0-1-1.500-3-1.500-3z"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M8 5L4 9l4 4M4 9h10a5 5 0 010 10H9"/></svg>',
  clear: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>'
};
const iconButton = (icon, label, key, onclick) => {
  const b = el('button', { type: 'button', innerHTML: ICONS[icon], title: `${label} (${key})`, onclick });
  b.setAttribute('aria-label', label);
  return b;
};
const setTool = patch => { Object.assign(tool, patch); renderTools(); };
const toolButtons = {
  brush: iconButton('brush', 'Brush', 'B', () => setTool({ kind: 'brush', color: tool.color || 12 })),
  erase: iconButton('erase', 'Eraser', 'E', () => setTool({ kind: 'brush', color: 0 })),
  fill: iconButton('fill', 'Fill', 'F', () => setTool({ kind: 'fill' }))
};
$('actions').append(...Object.values(toolButtons), iconButton('undo', 'Undo', 'U', undo), iconButton('clear', 'Clear everything', 'C', clear));
const NAMES = ['white', 'light grey', 'red', 'orange', 'yellow', 'green', 'mint', 'sky blue', 'blue', 'purple', 'pink', 'tan',
  'black', 'grey', 'dark red', 'dark orange', 'mustard', 'dark green', 'teal', 'ocean blue', 'navy', 'violet', 'magenta', 'brown'];
$('colors').append(...PALETTE.map((c, i) => { const b = el('button', { type: 'button', title: NAMES[i], onclick: () => setTool({ color: i }) }); b.style.background = c; b.setAttribute('aria-label', NAMES[i]); return b; }));
$('sizes').append(...SIZES.map((s, i) => { const d = 5 + i * 6, b = el('button', { type: 'button', title: `Size ${i + 1} (${i + 1})`, onclick: () => setTool({ size: s }) }, el('i', { style: `width:${d}px;height:${d}px` })); b.setAttribute('aria-label', `Brush size ${i + 1}`); return b; }));

function renderTools() {
  [...$('colors').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tool.color));
  [...$('sizes').children].forEach((b, i) => b.setAttribute('aria-pressed', SIZES[i] === tool.size));
  toolButtons.brush.setAttribute('aria-pressed', tool.kind === 'brush' && tool.color !== 0);
  toolButtons.erase.setAttribute('aria-pressed', tool.kind === 'brush' && tool.color === 0);
  toolButtons.fill.setAttribute('aria-pressed', tool.kind === 'fill');
  const cv = $('board');
  if (!drawing()) { cv.style.cursor = 'default'; return; }
  if (tool.kind === 'fill') { cv.style.cursor = 'crosshair'; return; }
  const d = Math.max(4, Math.round(tool.size * cv.clientWidth / W)), box = d + 4, m = box / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}"><circle cx="${m}" cy="${m}" r="${d / 2}" fill="${PALETTE[tool.color]}" stroke="#fff" stroke-width="3"/><circle cx="${m}" cy="${m}" r="${d / 2}" fill="none" stroke="#14181f"/></svg>`;
  cv.style.cursor = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(m)} ${Math.round(m)}, crosshair`;
}
addEventListener('resize', () => { if (S) renderTools(); });
addEventListener('keydown', e => {
  if (!S || e.target.closest('input, textarea, select, dialog')) return;
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && drawing()) { e.preventDefault(); return undo(); }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (drawing()) {
    // e.code is the physical key, so shortcuts also work with a Korean keyboard layout on.
    const act = { KeyB: () => toolButtons.brush.click(), KeyE: () => toolButtons.erase.click(), KeyF: () => toolButtons.fill.click(), KeyU: undo, KeyC: clear }[e.code];
    if (act) { e.preventDefault(); return act(); }
    const n = /^Digit([1-5])$/.exec(e.code);
    if (n) return setTool({ size: SIZES[n[1] - 1] });
  } else if (e.key.length === 1 && e.key !== ' ' && !S.local && S.state.phase !== 'lobby') $('chatInput').focus();
});
$('saveBtn').onclick = () => el('a', { href: board.canvas.toDataURL('image/png'), download: `doodlemat ${S.state.result?.word ?? 'drawing'}.png` }).click();

/* ---------- Chat ---------- */
function addLog(m) {
  if (m.id && muted.has(m.id) && (m.kind === 'say' || m.kind === 'secret')) return;
  const log = $('log'), stick = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
  const li = el('li', { className: m.kind });
  if (m.name) li.append(el('b', { textContent: m.name + ': ' }));
  li.append(m.text);
  log.append(li);
  while (log.children.length > 200) log.firstChild.remove();
  if (stick || m.id === S.you) log.scrollTop = log.scrollHeight;
}
$('chatForm').onsubmit = e => {
  e.preventDefault();
  const text = $('chatInput').value.trim();
  if (text) socket.emit('chat', text);
  $('chatInput').value = ''; updateInput();
};
$('chatInput').oninput = updateInput;
function updateInput() {
  const n = [...$('chatInput').value.trim()].length;
  $('count').textContent = n || '';
  $('chatInput').placeholder = S?.state.phase === 'drawing' && !S.state.word ? 'Type your guess' : 'Say something';
}

/* ---------- Player menu, sound ---------- */
function playerMenu(id) {
  const p = S.players.find(q => q.id === id), d = $('playerDialog');
  if (!p) return;
  const item = (text, run, cls = 'btn') => el('button', { className: cls, textContent: text, onclick: run });
  const list = [];
  if (id !== S.you) {
    list.push(item(muted.has(id) ? 'Unmute' : 'Mute', () => { muted.has(id) ? muted.delete(id) : muted.add(id); renderPlayers(); }));
    list.push(item('Vote to kick', () => socket.emit('votekick', id)));
    if (isHost()) list.push(item('Kick', () => socket.emit('kick', id)), item('Ban from this room', () => socket.emit('ban', id)));
  }
  d.replaceChildren(el('form', { method: 'dialog' }, face(p.avatar, 'bigface'), el('h2', { textContent: p.name }), ...list, item('Close', null, 'btn primary')));
  d.showModal();
}
let soundOn = local('sound') !== false;
function renderSound() {
  setSound(soundOn);
  $('soundBtn').innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${soundOn ? '<path d="M16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/>' : '<path d="M17 9.500l5 5M22 9.500l-5 5"/>'}</svg>`;
  const label = soundOn ? 'Turn sound off' : 'Turn sound on';
  $('soundBtn').title = label; $('soundBtn').setAttribute('aria-label', label);
}
$('soundBtn').onclick = () => { soundOn = !soundOn; local('sound', soundOn); renderSound(); };
renderSound();
/* ---------- One screen: pass the device around, guess out loud ---------- */
let localTimer;
const localSetup = { level: 'easy', drawTime: 60, rounds: 2, ...local('localSetup') };
const seat = (name, look) => ({ id: newId(), name, avatar: look, score: 0, guessed: false, connected: true });
async function openLocal() {
  stopJoining(); socket.disconnect();
  $('localBtn').disabled = true;
  try { await loadWords(); } catch { return showHome('The word list did not load. Check your connection and try again. If you opened a file, keep words-data.js next to index.html.'); }
  $('localBtn').disabled = false;
  local('name', $('name').value.trim());
  S = { local: true, you: null, hostId: null, settings: localSetup, state: { phase: 'lobby' }, players: [seat($('name').value.trim() || 'Player 1', avatar), seat('Player 2', randomAvatar())] };
  $('home').hidden = true; $('room').hidden = false; $('chat').hidden = true; $('localPanel').hidden = false;
  board.load([]);
  localPhase({ phase: 'lobby' });
}
function localPhase(st, ms = 0, then) {
  clearTimeout(localTimer);
  setState({ round: S.round || 1, rounds: localSetup.rounds, drawerId: null, total: ms, remaining: ms, mask: null, result: null, ...st });
  if (ms) localTimer = setTimeout(then, ms);
}
const nextButton = (text, onclick) => el('button', { type: 'button', className: 'btn primary', textContent: text, onclick });
const drawerNow = () => S.players[S.turn];

function renderLocalSetup() {
  const box = $('overlay'), names = el('div', { className: 'names' });
  box.hidden = false;
  const redraw = () => { renderPlayers(); renderLocalSetup(); };
  S.players.forEach((p, i) => {
    const input = el('input', { value: p.name, maxLength: 20, oninput: e => { p.name = e.target.value.trim() || `Player ${i + 1}`; renderPlayers(); } });
    input.setAttribute('aria-label', `Name of player ${i + 1}`);
    const x = el('button', { type: 'button', className: 'icon', textContent: '×', disabled: S.players.length <= 2, onclick: () => { S.players.splice(i, 1); redraw(); } });
    x.setAttribute('aria-label', `Remove ${p.name}`);
    names.append(el('div', {}, input, x));
  });
  const pickOne = (key, label, options) => el('label', {}, label, el('select', { onchange: e => { localSetup[key] = key === 'level' ? e.target.value : +e.target.value; local('localSetup', localSetup); } },
    ...options.map(([v, t]) => new Option(t, v, false, v === localSetup[key]))));
  box.replaceChildren(el('div', { className: 'inner' }, el('h2', { textContent: "Who's playing?" }), names,
    S.players.length < 10 ? el('button', { type: 'button', className: 'btn', textContent: 'Add a player', onclick: () => { S.players.push(seat(`Player ${S.players.length + 1}`, randomAvatar())); redraw(); } }) : null,
    el('div', { className: 'settings' }, pickOne('level', 'Word level', LEVELS.map(l => [l.id, l.label])), pickOne('drawTime', 'Draw time', [30, 45, 60, 90, 120].map(v => [v, `${v} sec`])), pickOne('rounds', 'Rounds', [1, 2, 3, 4, 5].map(v => [v, v]))),
    nextButton('Start game', () => { S.players.forEach(p => { p.score = 0; }); S.used = new Set(); S.round = 1; S.turn = 0; passTurn(); })));
}
function passTurn() { S.you = null; board.load([]); localPhase({ phase: 'pass', drawerId: drawerNow().id }); }
function passCard() {
  const p = drawerNow();
  return [face(p.avatar, 'bigface'), el('h2', { textContent: `Pass the screen to ${p.name}` }), el('p', { textContent: 'Everyone else, look away while the word is picked.' }), nextButton('Show my words', showChoices)];
}
function showChoices() {
  const list = lexicon.levelFor(localSetup.level, S.round, localSetup.rounds), choices = [];
  while (choices.length < 3) {
    const word = lexicon.pick(list, S.used, n => Math.floor(Math.random() * n));
    S.used.add(word); choices.push([{ word, meaning: lexicon.meaning(word) }]);
  }
  S.you = drawerNow().id;
  localPhase({ phase: 'choosing', drawerId: S.you, choices });
}
const localGame = {
  choose(i) {
    const { word } = S.state.choices[i][0];
    localPhase({ phase: 'drawing', drawerId: S.you, word, help: [lexicon.help(word)], mask: [...word].map(c => (/[\p{L}\p{N}]/u.test(c) ? '_' : c)) }, localSetup.drawTime * 1000, () => endLocalTurn());
  }
};
function endLocalTurn(winner) {
  const { word, total } = S.state, d = drawerNow(), gain = new Map();
  if (winner) {
    const pts = Math.max(50, Math.round(500 * Math.max(0, deadline - performance.now()) / total));
    gain.set(winner, pts);
    winner.score += pts;
  }
  const points = S.players.map(p => ({ id: p.id, gain: gain.get(p) || 0 })).sort((a, b) => b.gain - a.gain);
  localPhase({ phase: 'turnEnd', drawerId: d.id, result: { word, meaning: lexicon.meaning(word), reason: winner ? `${winner.name} guessed it!` : "Time's up!", points } });
}
function nextLocalTurn() {
  if (++S.turn >= S.players.length) { S.turn = 0; S.round++; }
  if (S.round <= localSetup.rounds) return passTurn();
  S.round = localSetup.rounds;
  localPhase({ phase: 'gameOver', result: { ranking: [...S.players].sort((a, b) => b.score - a.score) } });
}
function renderLocalPanel() {
  const box = $('localPanel'), st = S.state;
  if (st.phase === 'drawing') box.replaceChildren(el('h2', { textContent: 'Who guessed it?' }), el('p', { textContent: 'Shout your guesses. Tap the first player to get it right.' }),
    ...S.players.filter(p => p.id !== st.drawerId).map(p => el('button', { type: 'button', className: 'btn', textContent: p.name, onclick: () => endLocalTurn(p) })));
  else box.replaceChildren(el('h2', { textContent: 'How it works' }), el('p', { textContent: 'One player picks a word in secret and draws it here. Everyone else shouts guesses. Only the player who guesses it scores, and faster answers score more.' }));
}
// The word stays covered because everyone can see this screen. The drawer holds it down to look again.
function renderPeek(show) {
  $('wordLabel').textContent = show ? 'Draw this' : 'Drawer: hold to see the word';
  $('word').removeAttribute('aria-label');
  $('meaning').textContent = show ? helpText() : "Don't know how to draw it? Press the button.";
  if (show) $('word').textContent = S.state.word;
  else $('word').replaceChildren(...S.state.mask.map(c => el('span', { textContent: c === ' ' ? '\u00a0' : c })));
}
$('wordArea').addEventListener('pointerdown', e => { if (S?.local && S.state.phase === 'drawing') { e.preventDefault(); renderPeek(true); } });
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { if (S?.local && S.state.phase === 'drawing') renderPeek(false); });

showHome();
{
  // After a reload, go straight back to the seat this tab had.
  const last = tab('code'), code = inviteCode();
  if (last && (!code || code === last)) join({ action: 'code', code: last, onlyRejoin: true });
}
