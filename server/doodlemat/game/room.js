'use strict';
const crypto = require('node:crypto');
const { getWords, languages } = require('./words');

const MODES = ['normal', 'hidden', 'combination'];
const DEFAULTS = {
  lang: 'en', maxPlayers: 8, drawTime: 80, rounds: 3, mode: 'normal',
  wordCount: 3, hints: 2, customWords: '', onlyCustom: false
};
const RANGES = { maxPlayers: [2, 20], drawTime: [15, 240], rounds: [2, 10], wordCount: [1, 5], hints: [0, 5] };
const MIN_CUSTOM_ONLY = 10;

// How long each pause lasts, in milliseconds.
const PAUSES = { roundStart: 2500, choosing: 15000, turnEnd: 6000, gameOver: 12000, publicStart: 4000, reconnect: 15000 };

const BOARD = { colors: 24, minSize: 2, maxSize: 60, maxOps: 40000, maxNumbers: 600000 };

const pick = list => list[crypto.randomInt(list.length)];
const isLetter = ch => /[\p{L}\p{N}]/u.test(ch);

// "Ice-Cream!" and "ice cream" count as the same guess; accents are ignored.
function normalize(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
    .toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

// True when two words are exactly one typo apart. Korean is compared by jamo.
function isClose(a, b) {
  a = [...a.normalize('NFD')]; b = [...b.normalize('NFD')];
  if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let x = a.length, y = b.length;
  while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
  return Math.max(x - i, y - i) === 1;
}

function parseCustom(text) {
  const seen = new Set();
  for (const raw of String(text).split(/[,\n]/)) {
    const w = raw.replace(/\s+/g, ' ').trim().slice(0, 32);
    if (normalize(w)) seen.add(w);
  }
  return [...seen];
}

function cleanSettings(current, patch) {
  const next = { ...current };
  if (!patch || typeof patch !== 'object') return next;
  for (const [key, [lo, hi]] of Object.entries(RANGES)) {
    const n = Math.round(Number(patch[key]));
    if (key in patch && Number.isFinite(n)) next[key] = Math.min(hi, Math.max(lo, n));
  }
  if (languages.some(l => l.id === patch.lang)) next.lang = patch.lang;
  if (MODES.includes(patch.mode)) next.mode = patch.mode;
  if (typeof patch.customWords === 'string') next.customWords = patch.customWords.slice(0, 20000);
  if (typeof patch.onlyCustom === 'boolean') next.onlyCustom = patch.onlyCustom;
  return next;
}

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// Drawing messages:
//   [0, first, color, size, x, y, x, y, ...]  part of a line (first = 1 starts a new line)
//   [1, color, x, y]                          fill
//   [2]                                       clear
function validOp(op) {
  if (!Array.isArray(op)) return false;
  if (op[0] === 0) {
    if (op.length < 6 || op.length > 1204 || op.length % 2) return false;
    if (!int(op[1], 0, 1) || !int(op[2], 0, BOARD.colors - 1) || !int(op[3], BOARD.minSize, BOARD.maxSize)) return false;
    for (let i = 4; i < op.length; i++) if (!int(op[i], -400, 1200)) return false;
    return true;
  }
  if (op[0] === 1) return op.length === 4 && int(op[1], 0, BOARD.colors - 1) && int(op[2], 0, 799) && int(op[3], 0, 599);
  return op[0] === 2 && op.length === 1;
}

class Room {
  /** send(playerId, event, data) delivers to one player; onEmpty(room) runs when the last player is gone. */
  constructor({ code, isPublic = false, lang = 'en', send, onEmpty = () => {}, onRemoved = () => {} }) {
    Object.assign(this, { code, isPublic, send, onEmpty, onRemoved });
    this.settings = cleanSettings(DEFAULTS, { lang });
    this.players = new Map();
    this.banned = new Set();
    this.hostId = null;
    this.phase = 'lobby';
    this.round = 0;
    this.used = new Set();
    this.phaseTimer = null;
    this.hintTimers = [];
    this.resetTurn();
  }

  resetTurn() {
    this.drawerId = null; this.word = null; this.answers = []; this.mask = null; this.choices = null;
    this.ops = []; this.opNumbers = 0; this.turnPoints = new Map(); this.rated = new Set();
    this.result = null;
  }

  // ---------- players ----------
  get connected() { return [...this.players.values()].filter(p => p.connected); }
  get isFull() { return this.players.size >= this.settings.maxPlayers; }
  byToken(token) { return [...this.players.values()].find(p => p.token === token); }

  add({ name, avatar, token, device }) {
    const id = crypto.randomBytes(6).toString('hex');
    const p = { id, name, avatar, token, device, score: 0, guessed: false, drawnRound: 0, connected: true, votes: new Set(), graceTimer: null };
    this.players.set(id, p);
    if (!this.hostId) this.hostId = id;
    this.sync();
    this.say({ kind: 'join', text: `${name} joined.` }, q => q.id !== id);
    this.maybeStartPublic();
    return p;
  }

  reconnect(p) {
    clearTimeout(p.graceTimer);
    p.connected = true;
    this.sync();
    this.maybeStartPublic();
  }

  disconnect(id) {
    const p = this.players.get(id);
    if (!p || !p.connected) return;
    p.connected = false;
    p.graceTimer = setTimeout(() => this.remove(id, 'left'), PAUSES.reconnect);
    this.sync();
    this.checkAllGuessed();
  }

  remove(id, why = 'left') {
    const p = this.players.get(id);
    if (!p) return;
    clearTimeout(p.graceTimer);
    this.players.delete(id);
    for (const q of this.players.values()) q.votes.delete(id);
    if (this.players.size === 0) { this.destroy(); this.onEmpty(this); return; }
    if (this.hostId === id) {
      this.hostId = (this.connected[0] || [...this.players.values()][0]).id;
      this.sendSettings();
      if (!this.isPublic) this.say({ kind: 'info', text: `${this.players.get(this.hostId).name} is the new host.` });
    }
    this.say({ kind: 'leave', text: `${p.name} ${{ left: 'left', kicked: 'was kicked', banned: 'was banned' }[why]}.` });
    this.sync();
    if (this.phase === 'lobby' || this.phase === 'gameOver') return;
    if (this.players.size < 2) {
      this.say({ kind: 'info', text: 'Not enough players to keep going.' });
      this.toLobby();
    } else if (id === this.drawerId) {
      if (this.phase === 'drawing') this.endTurn('drawerLeft');
      else if (this.phase === 'choosing') this.nextTurn();
    } else this.checkAllGuessed();
  }

  publicPlayers() {
    return [...this.players.values()].map(p => ({
      id: p.id, name: p.name, avatar: p.avatar, score: p.score, guessed: p.guessed, connected: p.connected
    }));
  }

  // ---------- sending ----------
  broadcast(event, data, filter) {
    for (const p of this.players.values()) if (p.connected && (!filter || filter(p))) this.send(p.id, event, data);
  }
  sync() { this.broadcast('players', { players: this.publicPlayers(), hostId: this.hostId }); }
  say(msg, filter) { this.broadcast('chat', msg, filter); }
  knowsWord(p) { return p.id === this.drawerId || p.guessed; }

  phaseInfo(p) {
    const info = {
      phase: this.phase, round: this.round, rounds: this.settings.rounds, drawerId: this.drawerId,
      total: this.phaseMs || 0, remaining: this.phaseEnds ? Math.max(0, this.phaseEnds - Date.now()) : 0,
      mask: this.mask, mode: this.settings.mode, result: this.result
    };
    if (this.phase === 'choosing' && p.id === this.drawerId) info.choices = this.choices;
    if (this.phase === 'drawing' && this.knowsWord(p)) info.word = this.word;
    return info;
  }
  snapshot(p) {
    return {
      you: p.id, code: this.code, isPublic: this.isPublic, settings: this.settingsFor(p), hostId: this.hostId,
      players: this.publicPlayers(), ops: this.ops, state: this.phaseInfo(p)
    };
  }

  setPhase(phase, ms, then) {
    this.clearTimers();
    this.phase = phase;
    this.phaseMs = ms || 0;
    this.phaseEnds = ms ? Date.now() + ms : 0;
    if (ms) this.phaseTimer = setTimeout(then, ms);
    for (const p of this.players.values()) if (p.connected) this.send(p.id, 'phase', this.phaseInfo(p));
  }
  clearTimers() {
    clearTimeout(this.phaseTimer);
    this.hintTimers.forEach(clearTimeout);
    this.hintTimers = [];
  }
  destroy() {
    this.clearTimers();
    clearTimeout(this.publicTimer);
    for (const p of this.players.values()) clearTimeout(p.graceTimer);
  }

  // ---------- game flow ----------
  updateSettings(id, patch) {
    if (this.isPublic || id !== this.hostId || this.phase !== 'lobby') return;
    this.settings = cleanSettings(this.settings, patch);
    this.settings.maxPlayers = Math.max(this.settings.maxPlayers, this.players.size);
    this.sendSettings();
  }

  // Only the host sees the custom words; everyone else just learns how many there are.
  settingsFor(p) {
    const { customWords, ...rest } = this.settings;
    return { ...rest, customWords: p.id === this.hostId ? customWords : '', customCount: parseCustom(customWords).length };
  }
  sendSettings() { for (const p of this.connected) this.send(p.id, 'settings', this.settingsFor(p)); }

  maybeStartPublic() {
    if (!this.isPublic || this.phase !== 'lobby' || this.publicTimer || this.connected.length < 2) return;
    this.say({ kind: 'info', text: 'Starting in a few seconds.' });
    this.publicTimer = setTimeout(() => {
      this.publicTimer = null;
      if (this.phase === 'lobby' && this.connected.length >= 2) this.startGame();
    }, PAUSES.publicStart);
  }

  /** Host presses Start. Returns an error message, or null when the game starts. */
  start(id) {
    if (this.isPublic || id !== this.hostId || this.phase !== 'lobby') return 'Only the host can start the game.';
    if (this.connected.length < 2) return 'You need at least 2 players. Send a friend the invite link.';
    const custom = parseCustom(this.settings.customWords).length;
    if (this.settings.onlyCustom && custom < MIN_CUSTOM_ONLY)
      return `Add at least ${MIN_CUSTOM_ONLY} custom words to play with only those. You have ${custom}.`;
    this.startGame();
    return null;
  }

  startGame() {
    this.round = 0;
    this.used.clear();
    const custom = parseCustom(this.settings.customWords);
    this.pool = this.settings.onlyCustom ? custom : [...new Set([...custom, ...getWords(this.settings.lang)])];
    for (const p of this.players.values()) { p.score = 0; p.drawnRound = 0; p.guessed = false; }
    this.nextRound();
  }

  nextRound() {
    this.round++;
    this.resetTurn();
    if (this.round > this.settings.rounds) return this.endGame();
    this.setPhase('roundStart', PAUSES.roundStart, () => this.nextTurn());
  }

  nextTurn() {
    this.resetTurn();
    for (const p of this.players.values()) p.guessed = false;
    const drawer = this.connected.find(p => p.drawnRound < this.round);
    if (!drawer) { this.sync(); return this.nextRound(); }
    drawer.drawnRound = this.round;
    this.drawerId = drawer.id;
    this.choices = this.drawWords();
    this.sync();
    this.setPhase('choosing', PAUSES.choosing, () => this.beginDrawing(pick(this.choices)));
  }

  drawWords() {
    const perChoice = this.settings.mode === 'combination' ? 2 : 1;
    const need = this.settings.wordCount * perChoice;
    let fresh = this.pool.filter(w => !this.used.has(w));
    if (fresh.length < need) { this.used.clear(); fresh = [...this.pool]; }
    const got = [];
    while (got.length < need && fresh.length) got.push(...fresh.splice(crypto.randomInt(fresh.length), 1));
    got.forEach(w => this.used.add(w));
    const choices = [];
    for (let i = 0; i < got.length; i += perChoice) choices.push(got.slice(i, i + perChoice));
    return choices;
  }

  choose(id, index) {
    if (this.phase === 'choosing' && id === this.drawerId && int(index, 0, this.choices.length - 1)) this.beginDrawing(this.choices[index]);
  }

  beginDrawing(parts) {
    this.word = parts.join(' + ');
    this.answers = [normalize(parts.join('')), normalize([...parts].reverse().join(''))];
    this.choices = null;
    this.mask = this.settings.mode === 'hidden' ? null : [...this.word].map(ch => (isLetter(ch) ? '_' : ch));
    const ms = this.settings.drawTime * 1000;
    this.setPhase('drawing', ms, () => this.endTurn('time'));
    if (this.mask) {
      const letters = this.mask.filter(c => c === '_').length;
      const n = Math.min(this.settings.hints, letters - 1);
      for (let i = 1; i <= n; i++) this.hintTimers.push(setTimeout(() => this.revealHint(), ms * (0.35 + 0.6 * i / (n + 1))));
    }
  }

  revealHint() {
    const hidden = this.mask.flatMap((c, i) => (c === '_' ? [i] : []));
    if (hidden.length < 2) return;
    const i = pick(hidden);
    this.mask[i] = [...this.word][i];
    this.broadcast('mask', this.mask);
  }

  checkAllGuessed() {
    if (this.phase !== 'drawing') return;
    const guessers = this.connected.filter(p => p.id !== this.drawerId);
    if (guessers.length && guessers.every(p => p.guessed)) this.endTurn('allGuessed');
  }

  endTurn(reason) {
    const guessers = [...this.players.values()].filter(p => p.id !== this.drawerId);
    const earned = guessers.reduce((sum, p) => sum + (this.turnPoints.get(p.id) || 0), 0);
    // The drawer earns the average of what the guessers earned, so clear drawings pay off.
    if (this.players.has(this.drawerId) && guessers.length) this.turnPoints.set(this.drawerId, Math.round(earned / guessers.length));
    const points = [];
    for (const p of this.players.values()) {
      const gain = this.turnPoints.get(p.id) || 0;
      p.score += gain;
      points.push({ id: p.id, gain });
    }
    this.result = { word: this.word, reason, points: points.sort((a, b) => b.gain - a.gain) };
    this.sync();
    this.setPhase('turnEnd', PAUSES.turnEnd, () => this.nextTurn());
  }

  endGame() {
    this.round = this.settings.rounds;
    this.result = { ranking: [...this.players.values()].sort((a, b) => b.score - a.score).map(({ id, name, avatar, score }) => ({ id, name, avatar, score })) };
    this.setPhase('gameOver', PAUSES.gameOver, () => this.toLobby());
  }

  toLobby() {
    this.round = 0;
    this.resetTurn();
    for (const p of this.players.values()) { p.guessed = false; p.score = 0; }
    this.sync();
    this.setPhase('lobby');
    this.maybeStartPublic();
  }

  // ---------- drawing ----------
  draw(id, ops) {
    if (this.phase !== 'drawing' || id !== this.drawerId || !Array.isArray(ops) || ops.length > 200) return;
    const good = [];
    for (const op of ops) {
      if (!validOp(op) || this.ops.length >= BOARD.maxOps || this.opNumbers > BOARD.maxNumbers) continue;
      this.ops.push(op); this.opNumbers += op.length; good.push(op);
    }
    if (good.length) this.broadcast('draw', good, p => p.id !== id);
  }

  undo(id) {
    if (this.phase !== 'drawing' || id !== this.drawerId || !this.ops.length) return;
    let op;
    do { op = this.ops.pop(); this.opNumbers -= op.length; } while (this.ops.length && op[0] === 0 && op[1] === 0);
    this.broadcast('undo', null, p => p.id !== id);
  }

  // ---------- chat and guessing ----------
  chat(id, text) {
    const p = this.players.get(id);
    text = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (!p || !text) return;
    const msg = { kind: 'say', id, name: p.name, text };
    if (this.phase !== 'drawing') return this.say(msg);

    // People who know the word can only talk to each other until the turn ends.
    if (this.knowsWord(p)) return this.say({ ...msg, kind: 'secret' }, q => this.knowsWord(q));

    const guess = normalize(text);
    if (this.answers.includes(guess)) {
      const left = Math.max(0, this.phaseEnds - Date.now()) / this.phaseMs;
      this.turnPoints.set(id, Math.max(50, Math.round(500 * left)));
      p.guessed = true;
      this.send(id, 'word', this.word);
      this.say({ kind: 'correct', id, text: `${p.name} guessed the word!` });
      this.sync();
      return this.checkAllGuessed();
    }
    if (this.answers.some(a => isClose(guess, a))) {
      this.send(id, 'chat', msg);
      return this.send(id, 'chat', { kind: 'close', text: `"${text}" is close!` });
    }
    this.say(msg);
  }

  rate(id, liked) {
    const p = this.players.get(id);
    if (!p || this.phase !== 'drawing' || id === this.drawerId || this.rated.has(id)) return;
    this.rated.add(id);
    this.say({ kind: liked ? 'like' : 'dislike', text: `${p.name} ${liked ? 'likes' : 'dislikes'} the drawing.` });
  }

  // ---------- moderation ----------
  votekick(id, targetId) {
    const p = this.players.get(id), t = this.players.get(targetId);
    if (!p || !t || p === t || t.votes.has(id)) return;
    if (this.players.size < 3) return this.send(id, 'chat', { kind: 'info', text: 'A votekick needs at least 3 players.' });
    t.votes.add(id);
    const need = Math.max(2, Math.floor(this.players.size / 2) + 1);
    this.say({ kind: 'info', text: `${p.name} voted to kick ${t.name} (${t.votes.size}/${need}).` });
    if (t.votes.size >= need) this.eject(t, 'kicked');
  }

  hostKick(id, targetId, ban) {
    const t = this.players.get(targetId);
    if (this.isPublic || id !== this.hostId || !t || targetId === id) return;
    this.eject(t, ban ? 'banned' : 'kicked');
  }

  eject(p, why) {
    // A votekicked player in a public room stays out of that room.
    if (why === 'banned' || this.isPublic) this.banned.add(p.device);
    if (p.connected) this.send(p.id, 'removed', why);
    this.onRemoved(p.id);
    this.remove(p.id, why);
  }
}

module.exports = { Room, normalize, isClose, parseCustom, cleanSettings, validOp, DEFAULTS, PAUSES };
