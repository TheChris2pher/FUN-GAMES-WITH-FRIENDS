// Mission mini-games shown in the #task dialog. Each one is short, a little stressful and gives clear feedback.
const $ = id => document.getElementById(id);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (a, b) => a + Math.random() * (b - a);

const css = document.createElement('style');
css.textContent = `
#tbody .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.mg-pad{width:92px;height:92px;border-radius:22px;border:0;box-shadow:0 6px 0 rgba(0,0,0,.45);transition:filter .08s,transform .08s;filter:brightness(.55)}
.mg-pad.lit{filter:brightness(1.35) drop-shadow(0 0 14px currentColor);transform:scale(1.06)}
.mg-card{width:72px;height:88px;border-radius:12px;background:linear-gradient(135deg,#2a3b6b,#1a2550);box-shadow:0 4px 0 #0c1330;font-size:30px;font-weight:800;transition:transform .2s}
.mg-card.up{background:#f4f1ea;color:#1a2550;transform:rotateY(180deg) scale(-1,1)}
.mg-card.ok{background:#2e8b57;color:#fff}
.mg-sw{width:78px;height:78px;border-radius:16px;background:#2b2f3a;box-shadow:inset 0 -6px 0 rgba(0,0,0,.35);position:relative}
.mg-sw.on{background:radial-gradient(circle at 50% 40%,#fff6b0,#ffc24a 60%,#c98a10);box-shadow:0 0 22px rgba(255,194,74,.6),inset 0 -6px 0 rgba(0,0,0,.2)}
.mg-bar{position:relative;width:100%;height:46px;border-radius:12px;background:#151c38;overflow:hidden;border:2px solid rgba(255,255,255,.15)}
.mg-bar>b{position:absolute;top:0;bottom:0;background:rgba(126,224,138,.4);border-left:3px solid #7ee08a;border-right:3px solid #7ee08a}
.mg-bar>i{position:absolute;top:-4px;bottom:-4px;width:8px;margin-left:-4px;background:#fff;border-radius:4px;box-shadow:0 0 10px #fff}
.mg-v{display:flex;gap:26px;justify-content:center;align-items:flex-end;height:220px}
.mg-col{position:relative;width:56px;height:210px;border-radius:14px;background:#151c38;border:2px solid rgba(255,255,255,.15);overflow:hidden}
.mg-col>b{position:absolute;left:0;right:0;background:rgba(126,224,138,.35);border-top:3px solid #7ee08a;border-bottom:3px solid #7ee08a}
.mg-col>i{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(0deg,#3fd0c0,#7ee08a)}
.mg-big{min-width:180px;height:84px;border-radius:20px;font-size:26px;font-weight:800;background:#a8271e;box-shadow:0 6px 0 #5e140f}
.mg-big:active{transform:translateY(3px);box-shadow:0 3px 0 #5e140f}
.mg-dots{display:flex;gap:8px;justify-content:center}
.mg-dots i{width:16px;height:16px;border-radius:50%;background:rgba(255,255,255,.15)}
.mg-dots i.on{background:#7ee08a;box-shadow:0 0 8px #7ee08a}
.mg-shake{animation:mgshake .3s}
@keyframes mgshake{20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
.mg-pop{animation:mgpop .35s}
@keyframes mgpop{50%{transform:scale(1.18)}}
.mg-range{width:100%;height:44px;accent-color:#ffc24a}
`;
document.head.append(css);

let current = null;
export const taskOpen = () => !!current;
export function closeTask() { if (current) { current.stop(); current = null; } $('task').classList.add('hide'); }

export function openTask(def, onDone, sfx = () => {}) {
  closeTask();
  const body = $('tbody'); body.innerHTML = '';
  $('tTitle').textContent = def.label; $('tHint').textContent = '';
  $('task').classList.remove('hide');
  let raf = 0, alive = true;
  const id = Math.random(), cleanups = [];
  current = { id, stop() { alive = false; cancelAnimationFrame(raf); cleanups.forEach(f => f()); } };
  const loop = f => { let last = performance.now(); const step = now => { if (!alive) return; const dt = Math.min(.5, (now - last) / 1000); last = now; f(dt); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
  const finish = () => { if (!alive) return; alive = false; sfx('done'); $('tHint').textContent = 'Done! Nice work.'; body.classList.add('mg-pop'); setTimeout(() => { body.classList.remove('mg-pop'); if (current && current.id === id) closeTask(); onDone(); }, 550); };
  const fail = (el = body) => { sfx('bad'); el.classList.remove('mg-shake'); void el.offsetWidth; el.classList.add('mg-shake'); };
  $('taskX').onclick = closeTask;
  const el = (tag, cls, txt, css) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (css) e.style.cssText = css; return e; };
  const hint = t => $('tHint').textContent = t;
  const holdKey = (onDown, onUp) => { const kd = e => { if (e.code === 'Space') { e.preventDefault(); onDown(); } }, ku = e => { if (e.code === 'Space') onUp(); }; addEventListener('keydown', kd); addEventListener('keyup', ku); cleanups.push(() => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); }); };
  const holdBtn = (b, onDown, onUp) => { b.addEventListener('pointerdown', e => { e.preventDefault(); onDown(); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, onUp); holdKey(onDown, onUp); };
  const dots = (n) => { const d = el('div', 'mg-dots'); for (let i = 0; i < n; i++) d.append(el('i')); return { d, set(k) { [...d.children].forEach((c, i) => c.classList.toggle('on', i < k)); } }; };

  // ---------- wires: six tangled wires ----------
  if (def.type === 'wires') {
    hint('Tap a wire, then the same colour on the other side. Six wires, no mistakes allowed past three!');
    const cols = ['#ff5a4e', '#2f7de1', '#ffd23f', '#7ee08a', '#c77dff', '#ff9f1c'];
    const right = shuffle(cols.map((c, i) => i)), H = 300, gap = 48;
    const wrap = el('div', '', null, `position:relative;width:min(360px,100%);height:${H}px`);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 360 ${H}`); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    wrap.append(svg); body.append(wrap);
    let pick = null, made = 0, errors = 0;
    const btn = (x, y, c, side, idx) => {
      const b = el('button', '', null, `position:absolute;left:${x / 3.6}%;top:${y}px;width:60px;height:38px;margin-left:-30px;border-radius:10px;background:${c};box-shadow:0 4px 0 rgba(0,0,0,.35)`);
      b.setAttribute('aria-label', 'wire'); wrap.append(b);
      b.onclick = () => {
        if (b.dataset.done) return;
        if (side === 'L') { pick = { idx, b, y }; wrap.querySelectorAll('button').forEach(o => o.style.outline = ''); b.style.outline = '3px solid #fff'; sfx('tick'); }
        else if (pick) {
          if (pick.idx === idx) {
            const ln = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            ln.setAttribute('d', `M60 ${pick.y + 19} C180 ${pick.y + 19} 180 ${y + 19} 300 ${y + 19}`); ln.setAttribute('stroke', c); ln.setAttribute('stroke-width', '10'); ln.setAttribute('fill', 'none'); ln.setAttribute('stroke-linecap', 'round');
            svg.append(ln); pick.b.dataset.done = b.dataset.done = 1; pick.b.style.outline = ''; pick = null; sfx('tick');
            if (++made === cols.length) finish();
          } else if (++errors >= 3) { fail(wrap); hint('Sparks! All wires came loose. Start again.'); errors = 0; made = 0; svg.innerHTML = ''; wrap.querySelectorAll('button').forEach(o => { delete o.dataset.done; o.style.outline = ''; }); pick = null; }
          else { fail(b); hint(`Wrong wire! ${3 - errors} more mistake${errors === 2 ? '' : 's'} and it all resets.`); }
        }
      };
    };
    cols.forEach((c, i) => btn(40, 8 + i * gap, c, 'L', i));
    right.forEach((ci, k) => btn(320, 8 + k * gap, cols[ci], 'R', ci));
  }

  // ---------- coal: lumps that jump around ----------
  if (def.type === 'coal') {
    hint('Shovel 12 lumps of coal. They bounce around because the train is shaking!');
    const meter = el('div', 'meter'); const fill = el('i', '', null, 'width:0;background:linear-gradient(90deg,#ff9a2a,#ff4a1a)'); meter.append(fill);
    const box = el('div', '', null, 'position:relative;width:min(380px,100%);height:240px;border-radius:16px;background:radial-gradient(circle at 50% 120%,#ff7a1a55,#1a1010 70%);overflow:hidden');
    body.append(meter, box);
    let n = 0; const N = 12;
    const lumps = [];
    for (let k = 0; k < 5; k++) {
      const b = el('button', '', null, 'position:absolute;width:58px;height:50px;border-radius:40% 50% 45% 55%;background:radial-gradient(circle at 35% 30%,#666,#111);box-shadow:0 4px 0 #000;transition:left .35s,top .35s');
      b.setAttribute('aria-label', 'coal'); box.append(b); lumps.push(b);
      const place = () => { b.style.left = rnd(4, 80) + '%'; b.style.top = rnd(4, 74) + '%'; };
      place();
      b.onclick = () => { n++; fill.style.width = n / N * 100 + '%'; sfx('tick'); place(); if (n >= N) finish(); };
    }
    let tt = 0; loop(dt => { tt += dt; if (tt > 1.1) { tt = 0; lumps[Math.floor(Math.random() * lumps.length)].style.left = rnd(4, 80) + '%'; } });
  }

  // ---------- pressure / hold-type ----------
  if (def.type === 'pressure' || def.type === 'valve' || def.type === 'grab' || def.type === 'spray') {
    const simple = def.type !== 'pressure';
    const word = { valve: 'Turn', grab: 'Grab', spray: 'Spray' }[def.type] || 'Pump';
    hint(simple ? `Hold ${word} until the bar is full.` : 'Hold Pump to raise pressure. Gusts push the needle around. Keep it in the green for 3 seconds.');
    const meter = el('div', 'meter'); meter.style.height = '34px';
    const zone = el('b', '', null, 'left:58%;width:14%'), fill = el('i', '', null, 'width:0');
    if (!simple) meter.append(zone); meter.append(fill);
    const prog = el('div', 'meter'); prog.style.height = '10px'; const pf = el('i', '', null, 'width:0;background:#7ee08a'); prog.append(pf);
    const b = el('button', 'mg-big', word);
    body.append(meter, prog, b);
    let p = 20, hold = false, good = 0, gust = 0, gt = 1;
    holdBtn(b, () => hold = true, () => hold = false);
    const need = def.type === 'grab' ? 1.2 : def.type === 'spray' ? 2.2 : 2.5;
    loop(dt => {
      if (simple) { if (hold) good += dt; else good = Math.max(0, good - dt * .6); fill.style.width = Math.min(100, good / need * 100) + '%'; pf.style.width = fill.style.width; if (good >= need) finish(); return; }
      gt -= dt; if (gt <= 0) { gt = rnd(.8, 1.8); gust = rnd(-40, 40); }
      p += ((hold ? 55 : -38) + gust) * dt; p = Math.max(0, Math.min(100, p));
      fill.style.width = p + '%'; fill.style.background = p > 72 ? '#ff5a4e' : p >= 58 ? '#7ee08a' : '#3fd0c0';
      if (p >= 58 && p <= 72) good += dt; else good = Math.max(0, good - dt * .3);
      pf.style.width = Math.min(100, good / 3 * 100) + '%';
      if (good >= 3) finish();
    });
  }

  // ---------- order: 1..9 shuffled, reshuffles on a mistake ----------
  if (def.type === 'order') {
    const ticket = def.theme === 'ticket';
    hint(ticket ? 'Tap the tickets from 1 to 9. One mistake and the stack is shuffled!' : /bulb/i.test(def.label) ? 'Screw in the bulbs from 1 to 9. One mistake and they all pop out!' : 'Open the valves from 1 to 9. One mistake and they all close again!');
    const grid = el('div', 'tg', null, 'display:grid;grid-template-columns:repeat(3,76px);gap:10px'); body.append(grid);
    let next = 1;
    const build = () => {
      grid.innerHTML = ''; next = 1;
      shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).forEach(n => {
        const b = el('button', 'tb', String(n), ticket ? 'border-radius:6px;background:#efe3c2;color:#3a2a10;box-shadow:0 4px 0 #a89670' : 'border-radius:50%');
        b.onclick = () => {
          if (n === next) { b.classList.add('ok'); b.disabled = true; next++; sfx('tick'); if (next === 10) finish(); }
          else { fail(grid); setTimeout(build, 250); }
        };
        grid.append(b);
      });
    };
    build();
  }

  // ---------- code: five digits ----------
  if (def.type === 'code') {
    const code = String(Math.floor(10000 + Math.random() * 90000));
    const disp = el('div', '', code, 'font-size:44px;font-weight:800;letter-spacing:10px;min-height:60px;color:#ffc24a');
    const grid = el('div', '', null, 'display:grid;grid-template-columns:repeat(3,72px);gap:8px'); body.append(disp, grid);
    let typed = '', showing = true;
    hint('Memorise the code… quick!');
    const hideCode = () => { showing = false; disp.textContent = '_ _ _ _ _'; hint('Now type it. Peeking again costs you time.'); };
    let tm = setTimeout(hideCode, 2000); cleanups.push(() => clearTimeout(tm));
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '?']) {
      const b = el('button', 'tb', k); if (k === '?') b.setAttribute('aria-label', 'show the code again'); if (k === '⌫') b.setAttribute('aria-label', 'delete');
      b.onclick = () => {
        if (k === '?') { disp.textContent = code; showing = true; typed = ''; clearTimeout(tm); tm = setTimeout(hideCode, 900); return; }
        if (showing) return;
        if (k === '⌫') typed = typed.slice(0, -1); else typed += k;
        sfx('tick');
        disp.textContent = (typed + '_____').slice(0, 5).split('').join(' ');
        if (typed.length === 5) { if (typed === code) finish(); else { fail(disp); typed = ''; disp.textContent = 'WRONG'; setTimeout(() => { if (!showing) disp.textContent = '_ _ _ _ _'; }, 600); } }
      };
      grid.append(b);
    }
  }

  // ---------- radio: the signal drifts ----------
  if (def.type === 'radio') {
    hint('Find the station and stay locked on. The signal drifts, so keep adjusting!');
    let target = 15 + Math.random() * 70;
    const sig = el('div', 'meter'); const sf = el('i', '', null, 'width:0;background:#7ee08a'); sig.append(sf);
    const freq = el('div', '', '88.0 MHz', 'font-size:36px;font-weight:800;color:#7ee08a;font-variant-numeric:tabular-nums');
    const range = el('input', 'mg-range'); range.type = 'range'; range.min = 0; range.max = 100; range.step = .1; range.value = target > 50 ? 5 : 95; range.setAttribute('aria-label', 'radio dial');
    const prog = el('div', 'meter'); prog.style.height = '10px'; const pf = el('i', '', null, 'width:0;background:#ffc24a'); prog.append(pf);
    body.append(freq, sig, range, prog);
    let good = 0, drift = rnd(-6, 6);
    loop(dt => {
      target += drift * dt; if (target < 8 || target > 92) drift *= -1;
      const v = +range.value, s = Math.max(0, 1 - Math.abs(v - target) / 25);
      sf.style.width = s * 100 + '%'; freq.textContent = (88 + v * .2).toFixed(1) + ' MHz'; freq.style.opacity = .35 + s * .65;
      if (s > .82) good += dt; else good = Math.max(0, good - dt * .7);
      pf.style.width = Math.min(100, good / 2.2 * 100) + '%';
      if (good >= 2.2) finish();
    });
  }

  // ---------- bags: nine suitcases ----------
  if (def.type === 'bags') {
    hint('Which suitcase has the toolbox? Three wrong tries and the bags get shuffled.');
    const grid = el('div', '', null, 'display:grid;grid-template-columns:repeat(3,96px);gap:10px'); body.append(grid);
    const cols = ['#a0522d', '#2c3e50', '#8e44ad', '#16a085', '#c0392b', '#d35400', '#2f7de1', '#6b4f3a', '#3aa66b'];
    let wrong = 0;
    const build = () => {
      grid.innerHTML = ''; wrong = 0;
      shuffle(['Toolbox', 'Socks', 'Teddy', 'Teapot', 'Book', 'Umbrella', 'Hat', 'Snacks', 'Rubber duck']).forEach((it, k) => {
        const b = el('button', '', 'Open', `height:74px;border-radius:12px;background:${cols[k]};box-shadow:0 5px 0 rgba(0,0,0,.4);font-weight:800;font-size:15px`);
        b.onclick = () => { b.textContent = it; b.disabled = true; if (it === 'Toolbox') { b.style.outline = '3px solid #7ee08a'; finish(); } else { b.style.opacity = .5; if (++wrong >= 3) { fail(grid); hint('Oops! The bags slid off the rack. Try again.'); setTimeout(build, 500); } else sfx('bad'); } };
        grid.append(b);
      });
    };
    build();
  }

  // ---------- simon: repeat the light pattern ----------
  if (def.type === 'simon') {
    hint('Watch the lights, then repeat the pattern. Three rounds, each one longer.');
    const cols = ['#ff5a4e', '#2f7de1', '#ffd23f', '#7ee08a'], tones = [330, 440, 554, 660];
    const grid = el('div', '', null, 'display:grid;grid-template-columns:repeat(2,92px);gap:12px'); const d = dots(3);
    body.append(d.d, grid);
    const pads = cols.map((c, i) => { const b = el('button', 'mg-pad', null, `background:${c};color:${c}`); b.setAttribute('aria-label', 'light ' + (i + 1)); grid.append(b); return b; });
    let seq = [], pos = 0, round = 0, busy = true;
    const flash = (i, ms = 380) => new Promise(r => { pads[i].classList.add('lit'); sfx('tone' + i); setTimeout(() => { pads[i].classList.remove('lit'); setTimeout(r, 120); }, ms); });
    const play = async () => { busy = true; hint('Watch…'); await new Promise(r => setTimeout(r, 500)); for (const i of seq) { if (!alive) return; await flash(i); } busy = false; pos = 0; hint('Your turn!'); };
    const next = () => { round++; d.set(round - 1); const len = 3 + round; seq = Array.from({ length: len }, () => Math.floor(Math.random() * 4)); play(); };
    pads.forEach((b, i) => b.onclick = async () => {
      if (busy) return;
      flash(i, 160);
      if (seq[pos] !== i) { fail(grid); round = 0; d.set(0); hint('Wrong light! Back to round 1.'); setTimeout(next, 700); busy = true; return; }
      if (++pos === seq.length) { busy = true; if (round === 3) { d.set(3); finish(); } else setTimeout(next, 500); }
    });
    next();
  }

  // ---------- gauges: three at once ----------
  if (def.type === 'gauges') {
    hint('Get all three gauges into their green bands at the same time and hold them there.');
    const wrap = el('div', 'mg-v'); const prog = el('div', 'meter'); prog.style.height = '10px'; const pf = el('i', '', null, 'width:0;background:#7ee08a'); prog.append(pf);
    const ctr = el('div', '', null, 'display:grid;gap:6px;width:100%');
    body.append(wrap, ctr, prog);
    const gs = [0, 1, 2].map(k => {
      const col = el('div', 'mg-col'), band = el('b'), lvl = el('i'); col.append(band, lvl); wrap.append(col);
      const r = el('input', 'mg-range'); r.type = 'range'; r.min = 0; r.max = 100; r.step = .5; r.value = 10 + k * 30; r.setAttribute('aria-label', 'gauge ' + (k + 1)); ctr.append(r);
      return { band, lvl, r, c: rnd(25, 75), dv: rnd(-5, 5) };
    });
    let good = 0;
    loop(dt => {
      let all = true;
      for (const g of gs) {
        g.c += g.dv * dt; if (g.c < 15 || g.c > 85) g.dv *= -1;
        const v = +g.r.value, ok = Math.abs(v - g.c) < 8; all = all && ok;
        g.band.style.bottom = (g.c - 8) + '%'; g.band.style.height = '16%';
        g.lvl.style.height = v + '%'; g.lvl.style.background = ok ? 'linear-gradient(0deg,#3fd0c0,#7ee08a)' : 'linear-gradient(0deg,#a8271e,#ff5a4e)';
      }
      if (all) good += dt; else good = Math.max(0, good - dt * .8);
      pf.style.width = Math.min(100, good / 1.6 * 100) + '%';
      if (good >= 1.6) finish();
    });
  }

  // ---------- timing: hit the moving zone three times ----------
  if (def.type === 'timing') {
    hint('Press NOW when the light is inside the green zone. Three hits in a row. The zone shrinks!');
    const bar = el('div', 'mg-bar'), zone = el('b'), mark = el('i'); bar.append(zone, mark);
    const d = dots(3), b = el('button', 'mg-big', 'NOW!');
    body.append(d.d, bar, b);
    let x = 0, v = 70, hits = 0, zw = 22, zx = rnd(20, 70), cool = 0;
    const setZone = () => { zone.style.left = zx + '%'; zone.style.width = zw + '%'; };
    setZone();
    const hit = () => {
      if (cool > 0) return;
      cool = .25;
      if (x >= zx && x <= zx + zw) { hits++; d.set(hits); sfx('tick'); if (hits === 3) return finish(); zw = Math.max(8, zw - 6); zx = rnd(8, 90 - zw); v *= 1.25; setZone(); }
      else { hits = 0; d.set(0); zw = 22; v = 70; fail(bar); setZone(); }
    };
    b.onclick = hit; holdKey(hit, () => { });
    loop(dt => { cool -= dt; x += v * dt; if (x > 100) { x = 100; v = -Math.abs(v); } if (x < 0) { x = 0; v = Math.abs(v); } mark.style.left = x + '%'; });
  }

  // ---------- switches: lights-out puzzle ----------
  if (def.type === 'switches') {
    hint('Turn every light ON. Each switch also flips its neighbours. Think before you tap!');
    const grid = el('div', '', null, 'display:grid;grid-template-columns:repeat(3,78px);gap:10px'); body.append(grid);
    const on = Array(9).fill(true);
    const flip = i => { const r = Math.floor(i / 3), c = i % 3; for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 3 && cc >= 0 && cc < 3) on[rr * 3 + cc] = !on[rr * 3 + cc]; } };
    do { for (let k = 0; k < 4; k++) flip(Math.floor(Math.random() * 9)); } while (on.every(Boolean));
    const reset = on.slice();
    const btns = on.map((_, i) => { const b = el('button', 'mg-sw'); b.setAttribute('aria-label', 'switch ' + (i + 1)); grid.append(b); b.onclick = () => { flip(i); sfx('tick'); draw(); if (on.every(Boolean)) finish(); }; return b; });
    const draw = () => btns.forEach((b, i) => b.classList.toggle('on', on[i]));
    const rb = el('button', 'big alt', 'Reset', 'width:auto;padding:8px 20px;font-size:15px'); rb.onclick = () => { reset.forEach((v, i) => on[i] = v); draw(); };
    body.append(rb);
    draw();
  }

  // ---------- memory: six pairs ----------
  if (def.type === 'memory') {
    hint('Find all six pairs. Cards flip back if they do not match.');
    const icons = ['★', '♥', '♣', '♦', '☂', '♪'];
    const grid = el('div', '', null, 'display:grid;grid-template-columns:repeat(4,72px);gap:8px'); body.append(grid);
    const deck = shuffle([...icons, ...icons]);
    let open = [], found = 0, lock = false;
    deck.forEach(sym => {
      const b = el('button', 'mg-card', ''); b.setAttribute('aria-label', 'card'); grid.append(b);
      b.onclick = () => {
        if (lock || b.classList.contains('up') || b.classList.contains('ok')) return;
        b.classList.add('up'); b.textContent = sym; sfx('tick'); open.push(b);
        if (open.length === 2) {
          const [a, c] = open; open = [];
          if (a.textContent === c.textContent) { a.classList.add('ok'); c.classList.add('ok'); if (++found === icons.length) finish(); }
          else { lock = true; setTimeout(() => { sfx('bad'); for (const x of [a, c]) { x.classList.remove('up'); x.textContent = ''; } lock = false; }, 650); }
        }
      };
    });
  }
}
