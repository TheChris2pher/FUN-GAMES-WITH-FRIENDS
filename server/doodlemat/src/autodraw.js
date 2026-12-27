// Turns a word's picture into drawing messages, in the order a person would draw it:
// outlines first, then the colors, then the outlines once more on top.
const MAX_POINTS = 5;

export function plan(help, boardIsEmpty) {
  const pictures = help.filter(h => h.lines);
  const steps = boardIsEmpty ? [] : [[[2]]];
  const scale = pictures.length > 1 ? 0.76 : 1.08;
  let first = 1;
  const flag = () => { const f = first; first = 0; return f; };   // one Undo removes the whole picture
  const strokes = [], finish = [];

  pictures.forEach((h, i) => {
    const cx = pictures.length > 1 ? 200 + i * 400 : 400;
    const place = pts => pts.map((v, k) => Math.round(k % 2 ? 300 + (v - 250) * scale : cx + (v - 250) * scale));
    const lines = h.lines.map(([color, width, pts]) => [color, Math.max(3, Math.round(width * scale)), place(pts)]);
    const fills = h.fills.map(([color, ...outlines]) => [color, ...outlines.map(place)]);
    // Solid pictures have no outlines of their own, so trace the edge first.
    strokes.push(...(lines.length ? lines : fills.flatMap(([color, ...o]) => o.map(p => [color || 12, 4, [...p, p[0], p[1]]]))));
    for (const [color, ...outlines] of fills) finish.push([[3, 0, color, ...outlines]]);
    if (fills.length) for (const part of chunk(lines.map(([c, w, p]) => [0, 0, c, w, ...p]), 40)) finish.push(part);
  });

  // Long outlines are cut into short pieces so everyone sees them being drawn.
  const total = strokes.reduce((n, s) => n + s[2].length / 2, 0), size = Math.max(MAX_POINTS, Math.ceil(total / 90));
  let step = [], count = 0;
  for (const [color, width, p] of strokes) {
    for (let i = 0; i + 2 < p.length; i += size * 2) {
      const piece = p.slice(i, i + size * 2 + 2);
      if (piece.length < 4) continue;
      step.push([0, flag(), color, width, ...piece]);
      count += piece.length / 2;
      if (count >= size) { steps.push(step); step = []; count = 0; }
    }
  }
  if (step.length) steps.push(step);
  return [...steps, ...finish];
}
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
