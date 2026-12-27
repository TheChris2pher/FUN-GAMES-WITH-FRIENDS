// The drawing surface. Every pixel is an index into PALETTE and lines have hard edges,
// so a fill gives exactly the same result on every player's screen.
export const W = 800, H = 600;
export const PALETTE = [
  '#ffffff', '#c9ced6', '#ff5a52', '#ff9838', '#ffe14a', '#5fd35b', '#35d6b5', '#4cb8ff', '#4a6bff', '#a566ff', '#ff86c8', '#c98a5b',
  '#14181f', '#6b7280', '#a81e22', '#c65a00', '#d9a400', '#1c7a35', '#0b7f73', '#0b5fa8', '#1b2a9b', '#5b1fa3', '#b3327f', '#6e4023'
];
const RGBA = PALETTE.map(h => (0xff000000 | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16)) >>> 0);

export class Board {
  constructor(canvas) {
    canvas.width = W; canvas.height = H;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.image = this.ctx.createImageData(W, H);
    this.rgba = new Uint32Array(this.image.data.buffer);
    this.px = new Uint8Array(W * H);
    this.ops = [];
    this.dirty = null;
    this.load([]);
  }
  load(ops) { this.ops = [...ops]; this.repaint(); }
  repaint() { this.wipe(); for (const op of this.ops) this.paint(op); }
  apply(op) { this.ops.push(op); this.paint(op); }
  undo() {
    if (!this.ops.length) return;
    let op;
    do op = this.ops.pop(); while (this.ops.length && (op[0] === 0 || op[0] === 3) && op[1] === 0);
    this.repaint();
  }
  wipe() { this.px.fill(0); this.rgba.fill(RGBA[0]); this.touch(0, 0, W - 1, H - 1); }

  paint(op) {
    if (op[0] === 2) this.wipe();
    else if (op[0] === 1) this.fill(op[2], op[3], op[1]);
    else if (op[0] === 3) this.shape(op.slice(3), op[2]);
    else {
      if (op.length === 6) this.segment(op[4], op[5], op[4], op[5], op[3] / 2, op[2]);
      for (let i = 4; i + 3 < op.length; i += 2) this.segment(op[i], op[i + 1], op[i + 2], op[i + 3], op[3] / 2, op[2]);
    }
  }

  segment(x0, y0, x1, y1, r, color) {
    const l = Math.max(0, Math.floor(Math.min(x0, x1) - r)), t = Math.max(0, Math.floor(Math.min(y0, y1) - r));
    const R = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + r)), b = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + r));
    if (l > R || t > b) return;
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy, rr = r * r, c = RGBA[color];
    for (let y = t; y <= b; y++) for (let x = l, i = y * W + l; x <= R; x++, i++) {
      const k = len ? Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / len)) : 0;
      const ex = x - x0 - k * dx, ey = y - y0 - k * dy;
      if (ex * ex + ey * ey <= rr) { this.px[i] = color; this.rgba[i] = c; }
    }
    this.touch(l, t, R, b);
  }

  // Fills a shape made of closed outlines; an outline inside another one makes a hole.
  shape(outlines, color) {
    let top = H, bottom = 0;
    const edges = [];
    for (const o of outlines) for (let i = 0, n = o.length; i < n; i += 2) {
      const x0 = o[i], y0 = o[i + 1], x1 = o[(i + 2) % n], y1 = o[(i + 3) % n];
      if (y0 === y1) continue;
      edges.push(y0 < y1 ? [x0, y0, x1, y1] : [x1, y1, x0, y0]);
      top = Math.min(top, y0, y1); bottom = Math.max(bottom, y0, y1);
    }
    top = Math.max(0, top); bottom = Math.min(H, bottom);
    if (top >= bottom) return;
    for (let y = top; y < bottom; y++) {
      const m = y + 0.5, xs = [];
      for (const [x0, y0, x1, y1] of edges) if (m > y0 && m < y1) xs.push(x0 + (m - y0) * (x1 - x0) / (y1 - y0));
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil(xs[k] - 0.5)), to = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
        for (let x = from, i = y * W + from; x <= to; x++, i++) { this.px[i] = color; this.rgba[i] = RGBA[color]; }
      }
    }
    this.touch(0, top, W - 1, bottom - 1);
  }

  fill(x, y, color) {
    const { px, rgba } = this, from = px[y * W + x], c = RGBA[color];
    if (from === color) return;
    const stack = [y * W + x];
    while (stack.length) {
      let i = stack.pop();
      if (px[i] !== from) continue;
      const row = i - (i % W), end = row + W;
      while (i > row && px[i - 1] === from) i--;
      let up = false, down = false;
      for (; i < end && px[i] === from; i++) {
        px[i] = color; rgba[i] = c;
        if (row > 0) { const m = px[i - W] === from; if (m && !up) stack.push(i - W); up = m; }
        if (end < W * H) { const m = px[i + W] === from; if (m && !down) stack.push(i + W); down = m; }
      }
    }
    this.touch(0, 0, W - 1, H - 1);
  }

  touch(l, t, r, b) {
    if (!this.dirty) { this.dirty = [l, t, r, b]; requestAnimationFrame(() => this.flush()); return; }
    const d = this.dirty;
    d[0] = Math.min(d[0], l); d[1] = Math.min(d[1], t); d[2] = Math.max(d[2], r); d[3] = Math.max(d[3], b);
  }
  flush() {
    if (!this.dirty) return;
    const [l, t, r, b] = this.dirty;
    this.dirty = null;
    this.ctx.putImageData(this.image, 0, 0, l, t, r - l + 1, b - t + 1);
  }
}

// Turns mouse, pen and touch input into drawing messages. `tool()` returns {kind, color, size} or null when drawing is off.
export function attachPen(board, tool, send) {
  const el = board.canvas;
  let line = null, pending = [], timer = null;
  const at = e => {
    const r = el.getBoundingClientRect();
    const clamp = (v, hi) => Math.max(-200, Math.min(hi, Math.round(v)));
    return [clamp((e.clientX - r.left) / r.width * W, 1000), clamp((e.clientY - r.top) / r.height * H, 800)];
  };
  const flush = () => {
    clearTimeout(timer); timer = null;
    if (pending.length) { send(pending); pending = []; }
  };
  const push = op => { board.apply(op); pending.push(op); timer ??= setTimeout(flush, 40); };
  const stop = () => { line = null; flush(); };

  el.addEventListener('pointerdown', e => {
    const t = tool();
    if (!t || e.button !== 0 || line) return;
    e.preventDefault();
    const [x, y] = at(e);
    if (t.kind === 'fill') {
      if (x >= 0 && x < W && y >= 0 && y < H && board.px[y * W + x] !== t.color) { push([1, t.color, x, y]); flush(); }
      return;
    }
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    line = { id: e.pointerId, x, y, color: t.color, size: t.size };
    push([0, 1, t.color, t.size, x, y]);
  });
  el.addEventListener('pointermove', e => {
    if (!line || e.pointerId !== line.id) return;
    if (!tool()) return stop();
    const events = e.getCoalescedEvents?.() ?? [];
    const pts = [line.x, line.y];
    for (const ev of events.length ? events : [e]) {
      const [x, y] = at(ev);
      if (x === line.x && y === line.y) continue;
      pts.push(x, y); line.x = x; line.y = y;
    }
    if (pts.length > 2) push([0, 0, line.color, line.size, ...pts]);
  });
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, e => { if (line && e.pointerId === line.id) stop(); });
  return { flush, cancel: () => { line = null; pending = []; clearTimeout(timer); timer = null; }, busy: () => !!line };
}
