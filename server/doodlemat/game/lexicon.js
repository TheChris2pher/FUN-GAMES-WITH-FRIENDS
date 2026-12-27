'use strict';
// Looks up words, meanings and pictures. Used by the server and by one-screen mode.
const LEVELS = [
  { id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }, { id: 'expert', label: 'Expert' },
  { id: 'rising', label: 'Easy to Expert' }, { id: 'mixed', label: 'All mixed' }
];
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const CODE = Object.fromEntries([...ALPHABET].map((c, i) => [c, i]));

// Pictures are stored as text: every 3 characters are one point on a 512 x 512 grid.
function points(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 3) {
    const v = (CODE[text[i]] << 12) | (CODE[text[i + 1]] << 6) | CODE[text[i + 2]];
    out.push(v >> 9, v & 511);
  }
  return out;
}

class Lexicon {
  /** data.levels: four lists of [word, meaning, picture number, closest picture's name if the word has none of its own] */
  constructor(data) {
    this.data = data;
    this.lists = data.levels.map(rows => rows.map(r => r[0]));
    this.index = new Map(data.levels.flat().map(r => [r[0].toLowerCase(), r]));
  }
  /** Which list a round uses: 0 easy, 1 medium, 2 hard, 3 expert, or -1 for all of them. */
  levelFor(level, round, rounds) {
    if (level === 'mixed') return -1;
    if (level === 'rising') return rounds < 2 ? 0 : Math.round((round - 1) / (rounds - 1) * 3);
    return Math.max(0, LEVELS.findIndex(l => l.id === level));
  }
  /** Picks a word that is not in `used`. random(n) returns a whole number below n. */
  pick(list, used, random) {
    const words = this.lists[list < 0 ? random(4) : list];
    for (let i = 0; i < 200; i++) { const w = words[random(words.length)]; if (!used.has(w)) return w; }
    return words.find(w => !used.has(w)) ?? words[random(words.length)];
  }
  meaning(word) { return this.index.get(word.toLowerCase())?.[1] ?? ''; }
  /** What the drawer gets: the meaning and something to draw. `like` names the picture when it is only a close match. */
  help(word) {
    const row = this.index.get(word.toLowerCase());
    if (!row) return { word, meaning: '' };
    const [fills, lines] = this.data.sketches[row[2]];
    return { word, meaning: row[1], like: row[3] ?? '', fills: fills.map(f => [f[0], ...f.slice(1).map(points)]), lines: lines.map(l => [l[0], l[1], points(l[2])]) };
  }
}
module.exports = { Lexicon, LEVELS };
