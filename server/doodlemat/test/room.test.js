'use strict';
const { test, mock, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { Room, normalize, isClose, parseCustom, cleanSettings, validOp, DEFAULTS, PAUSES } = require('../game/room');

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'] }));
afterEach(() => mock.timers.reset());
const wait = ms => mock.timers.tick(ms);

function setup(n, settings = {}, opts = {}) {
  const sent = [];
  const room = new Room({ code: 'TESTROOM', send: (id, event, data) => sent.push({ id, event, data: structuredClone(data) }), ...opts });
  const ps = Array.from({ length: n }, (_, i) => room.add({ name: 'P' + i, avatar: [0, 0, 0, 0], token: 'token-' + i, device: 'device-' + i }));
  if (!opts.isPublic) room.updateSettings(ps[0].id, { drawTime: 60, rounds: 2, ...settings });
  return { room, ps, sent };
}
function toDrawing(room) { wait(PAUSES.roundStart); room.choose(room.drawerId, 0); assert.equal(room.phase, 'drawing'); }

test('guess matching', () => {
  assert.equal(normalize('  Ice-Cream! '), normalize('ice cream'));
  assert.equal(normalize('Café'), 'cafe');
  assert.equal(normalize('김밥'), '김밥');
  assert.ok(isClose('aple', 'apple')); assert.ok(isClose('applee', 'apple')); assert.ok(isClose('spple', 'apple'));
  assert.ok(isClose('김밤', '김밥'));
  assert.ok(!isClose('apple', 'apple')); assert.ok(!isClose('grape', 'apple')); assert.ok(!isClose('cat', 'bat'));
});

test('settings are clamped and bad input is ignored', () => {
  const s = cleanSettings(DEFAULTS, { maxPlayers: 999, drawTime: 1, rounds: 'x', hints: -4, mode: 'nope', level: '__proto__', onlyCustom: 'yes' });
  assert.deepEqual([s.maxPlayers, s.drawTime, s.rounds, s.hints, s.mode, s.level, s.onlyCustom], [20, 15, 3, 0, 'normal', 'easy', false]);
  assert.deepEqual(parseCustom('a, b,\n b , ,!!'), ['a', 'b']);
});

test('drawing messages are checked', () => {
  assert.ok(validOp([0, 1, 12, 8, 5, 5])); assert.ok(validOp([1, 3, 799, 599])); assert.ok(validOp([2]));
  for (const bad of [null, {}, [0, 1, 99, 8, 5, 5], [0, 1, 1, 8, 5], [0, 1, 1, 8, 5, NaN], [0, 1, 1, 500, 5, 5], [1, 0, 800, 0], [2, 1], [3]]) assert.ok(!validOp(bad), JSON.stringify(bad));
});

test('a full game: everyone draws once per round, then a podium, then the lobby', () => {
  const { room, ps, sent } = setup(3);
  assert.match(room.start(ps[1].id), /host/);
  assert.equal(room.start(ps[0].id), null);
  const drawers = [];
  for (let turn = 0; turn < 6; turn++) {
    if (room.phase === 'roundStart') wait(PAUSES.roundStart);
    assert.equal(room.phase, 'choosing');
    drawers.push(room.drawerId);
    room.choose(room.drawerId, 1);
    wait(10_000);
    for (const p of ps) if (p.id !== room.drawerId) room.chat(p.id, room.word);
    assert.equal(room.phase, 'turnEnd');
    wait(PAUSES.turnEnd);
  }
  assert.deepEqual(drawers, [...ps, ...ps].map(p => p.id));
  assert.equal(room.phase, 'gameOver');
  assert.equal(new Set(ps.map(p => p.score)).size, 1); // same speed each turn, so equal scores
  assert.ok(ps[0].score > 0);
  wait(PAUSES.gameOver);
  assert.equal(room.phase, 'lobby');
  assert.ok(sent.some(m => m.event === 'phase' && m.data.phase === 'gameOver' && m.data.result.ranking.length === 3));
});

test('faster guesses earn more, and the drawer earns nothing', () => {
  const { room, ps } = setup(3);
  room.start(ps[0].id); toDrawing(room);
  wait(6_000); room.chat(ps[1].id, room.word);
  wait(24_000); room.chat(ps[2].id, room.word);
  assert.deepEqual(ps.map(p => p.score), [0, 450, 250]);
});

test('the word never reaches someone who has not guessed it', () => {
  const { room, ps, sent } = setup(3, { hints: 5 });
  room.start(ps[0].id); wait(PAUSES.roundStart);
  const choices = room.choices.flat();
  assert.ok(sent.some(m => m.id === ps[0].id && m.data?.choices?.[0][0].meaning), 'the drawer sees meanings');
  room.choose(ps[0].id, 0);
  const word = room.word, meaning = room.help[0].meaning;
  room.chat(ps[1].id, word.toUpperCase());
  room.chat(ps[1].id, `it is ${word}`);
  room.chat(ps[0].id, `I drew ${word}`);
  wait(59_000);
  assert.equal(room.phase, 'drawing');
  const seen = sent.filter(m => m.id === ps[2].id).map(m => JSON.stringify(m.data)).join('\n').toLowerCase();
  for (const w of choices) assert.ok(!seen.includes(`"${w.toLowerCase()}"`) && !seen.includes(`${w.toLowerCase()} `), w);
  assert.ok(!seen.includes(meaning.toLowerCase()) && !seen.includes('"help"'), 'meaning and picture stay with the drawer');
  assert.ok(room.mask.includes('_'), 'at least one letter stays hidden');
  const late = room.add({ name: 'Late', avatar: [], token: 't', device: 'd' });
  const snap = room.snapshot(late);
  assert.equal(snap.state.word, undefined); assert.equal(snap.state.choices, undefined);
});

test('close guesses are only shown to the guesser', () => {
  const { room, ps, sent } = setup(3);
  room.start(ps[0].id); toDrawing(room);
  room.word = 'banana'; room.answers = ['banana'];
  sent.length = 0;
  room.chat(ps[1].id, 'bananna');
  assert.deepEqual([...new Set(sent.map(m => m.id))], [ps[1].id]);
  assert.ok(sent.some(m => m.data.kind === 'close'));
});

test('only the drawer can draw, and undo removes one whole line', () => {
  const { room, ps } = setup(2);
  room.start(ps[0].id); toDrawing(room);
  room.draw(ps[1].id, [[2]]); assert.equal(room.ops.length, 0);
  room.draw(ps[0].id, [[0, 1, 12, 8, 1, 1], [0, 0, 12, 8, 1, 1, 9, 9], [0, 1, 3, 8, 50, 50], [0, 0, 3, 8, 50, 50, 60, 60], [0, 0, 3, 8, 60, 60, 70, 70], ['bad']]);
  assert.equal(room.ops.length, 5);
  room.undo(ps[1].id); assert.equal(room.ops.length, 5);
  room.undo(ps[0].id); assert.equal(room.ops.length, 2);
  room.undo(ps[0].id); room.undo(ps[0].id); assert.equal(room.ops.length, 0);
});

test('hidden mode gives no length; combination needs both words in any order', () => {
  let { room, ps } = setup(2, { mode: 'hidden' });
  room.start(ps[0].id); toDrawing(room); assert.equal(room.mask, null); wait(50_000);
  ({ room, ps } = setup(2, { mode: 'combination' }));
  room.start(ps[0].id); toDrawing(room);
  const [a, b] = room.word.split(' + ');
  room.chat(ps[1].id, a); assert.ok(!ps[1].guessed);
  room.chat(ps[1].id, `${b} ${a}`); assert.ok(ps[1].guessed);
});

test('a word is picked if the drawer does not choose, and the turn ends on time', () => {
  const { room, ps } = setup(2);
  room.start(ps[0].id); wait(PAUSES.roundStart); wait(PAUSES.choosing);
  assert.equal(room.phase, 'drawing'); assert.ok(room.word);
  wait(60_000); assert.equal(room.phase, 'turnEnd'); assert.equal(room.result.reason, 'time');
});

test('dropped players keep their seat for a while; leaving moves the game on', () => {
  const { room, ps } = setup(3);
  room.start(ps[0].id); toDrawing(room);
  room.chat(ps[1].id, room.word);
  room.disconnect(ps[1].id); wait(5_000); room.reconnect(room.byToken('token-1'));
  assert.ok(room.players.get(ps[1].id).guessed);
  room.remove(ps[0].id);
  assert.equal(room.phase, 'turnEnd'); assert.equal(room.hostId, ps[1].id);
  assert.ok(ps[1].score > 0);
  room.disconnect(ps[2].id); wait(PAUSES.reconnect);
  assert.equal(room.phase, 'lobby'); assert.equal(room.players.size, 1);
});

test('votekick needs a majority; the host can ban; empty rooms close', () => {
  let empty = 0;
  const { room, ps } = setup(4, {}, { onEmpty: () => empty++ });
  room.votekick(ps[1].id, ps[3].id); room.votekick(ps[1].id, ps[3].id); room.votekick(ps[2].id, ps[3].id);
  assert.equal(room.players.size, 4);
  room.votekick(ps[0].id, ps[3].id); assert.equal(room.players.size, 3);
  room.hostKick(ps[1].id, ps[2].id, true); assert.equal(room.players.size, 3);
  room.hostKick(ps[0].id, ps[2].id, true); assert.equal(room.players.size, 2); assert.ok(room.banned.has('device-2'));
  room.remove(ps[0].id); room.remove(ps[1].id); assert.equal(empty, 1);
});

test('only-custom needs enough words and then uses just those', () => {
  const { room, ps } = setup(2, { onlyCustom: true, customWords: 'one, two' });
  assert.match(room.start(ps[0].id), /at least 10/);
  const words = Array.from({ length: 10 }, (_, i) => 'word' + i);
  room.updateSettings(ps[0].id, { customWords: words.join(',') });
  assert.equal(room.start(ps[0].id), null); toDrawing(room); assert.ok(words.includes(room.word));
});

test('over 10,000 words, each with a meaning and a picture, in four levels', () => {
  const { lexicon } = require('../game/words');
  assert.ok(lexicon.index.size > 10000, String(lexicon.index.size));
  assert.equal(lexicon.index.size, lexicon.lists.flat().length, 'no word is in two levels');
  assert.ok(lexicon.lists.every(l => l.length > 700));
  for (const w of lexicon.lists.flat()) {
    assert.match(w, /^[a-z][a-z' -]*$/);
    const h = lexicon.help(w);
    assert.ok(h.meaning && (h.lines.length || h.fills.length), w);
  }
  assert.deepEqual([1, 2, 3, 4].map(r => lexicon.levelFor('rising', r, 4)), [0, 1, 2, 3]);
  assert.deepEqual([1, 2].map(r => lexicon.levelFor('rising', r, 2)), [0, 3]);
});

test('every picture makes drawing messages the server accepts, and one undo removes it', async () => {
  const { lexicon } = require('../game/words');
  const { plan } = await import('../src/autodraw.js');
  const seen = new Set();
  let longest = 0;
  for (const row of lexicon.data.levels.flat()) {
    if (seen.has(row[2])) continue;
    seen.add(row[2]);
    const help = lexicon.help(row[0]);
    for (const h of [[help], [help, help]]) {
      const steps = plan(h, false);
      longest = Math.max(longest, steps.length);
      for (const s of steps) { assert.ok(s.length <= 200); for (const op of s) assert.ok(validOp(op), row[0] + JSON.stringify(op).slice(0, 80)); }
      assert.equal(steps.flat().filter(op => op[0] !== 2 && op[1] === 1).length, 1, row[0]);
      assert.ok(JSON.stringify(steps.flat()).length < 400000);
    }
  }
  assert.ok(longest < 260, `longest picture takes ${longest} steps`);
  const { room, ps } = setup(2);
  room.start(ps[0].id); toDrawing(room);
  room.draw(ps[0].id, [[0, 1, 12, 8, 1, 1]]);
  for (const s of plan(room.help, false)) room.draw(ps[0].id, s);
  room.undo(ps[0].id); room.undo(ps[0].id);
  assert.equal(room.ops.length, 1);
});

test('custom words show up often even with the big list', () => {
  const { room, ps } = setup(2, { customWords: 'aaa one, bbb two, ccc three, ddd four' });
  room.start(ps[0].id); wait(PAUSES.roundStart);
  let own = 0;
  for (let i = 0; i < 40; i++) { room.used.clear(); if (room.drawWords().flat().some(w => /^(aaa|bbb|ccc|ddd)/.test(w))) own++; }
  assert.ok(own > 20, String(own));
});

test('custom words are only shown to the host', () => {
  const { room, ps, sent } = setup(2);
  sent.length = 0;
  room.updateSettings(ps[0].id, { customWords: 'secret thing' });
  assert.equal(sent.find(m => m.id === ps[0].id).data.customWords, 'secret thing');
  assert.equal(sent.find(m => m.id === ps[1].id).data.customWords, '');
  assert.equal(sent.find(m => m.id === ps[1].id).data.customCount, 1);
});

test('public rooms start by themselves', () => {
  const { room } = setup(2, {}, { isPublic: true });
  wait(PAUSES.publicStart); assert.equal(room.phase, 'roundStart');
});
