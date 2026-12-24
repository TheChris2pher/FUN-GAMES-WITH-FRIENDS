// Full gamepad control: movement, game buttons, and focus navigation for every menu and dialog.
const $ = id => document.getElementById(id);
const vis = el => !!el && el.getClientRects().length > 0 && !el.closest('.hide');

export function initPad(api) {
  let prev = [], active = false, repeatT = 0, lastDir = '', kb = null;
  const style = document.createElement('style');
  style.textContent = `.padfocus{outline:4px solid #ffc24a!important;outline-offset:3px;box-shadow:0 0 0 8px rgba(255,194,74,.25)!important}
#vkbd{position:fixed;inset:auto 0 0 0;z-index:60;background:#0f1733;border-top:2px solid rgba(255,236,200,.2);padding:12px;display:grid;gap:8px;justify-items:center}
#vkbd .k{display:grid;grid-template-columns:repeat(10,minmax(0,52px));gap:6px}
#vkbd button{height:46px;border-radius:10px;background:#2a3b6b;font-weight:800;font-size:18px}
#vkbd .v{font-size:26px;font-weight:800;min-height:36px;letter-spacing:2px;color:#ffc24a}`;
  document.head.append(style);

  function layer() {
    if (kb) return $('vkbd');
    for (const id of ['task', 'meet', 'endOv', 'role']) if (vis($(id))) return $(id).querySelector('.card') || $(id);
    if (vis($('sabMenu'))) return $('sabMenu');
    if (vis($('menu'))) return $('menu').querySelector('.side');
    if (vis($('lobby'))) return $('lobby');
    return null;
  }
  const focusables = root => [...root.querySelectorAll('button,input,[tabindex]')].filter(e => !e.disabled && vis(e) && e.getBoundingClientRect().width > 0);
  let cur = null;
  function setFocus(el) {
    if (cur) cur.classList.remove('padfocus');
    cur = el; if (!el) return;
    el.classList.add('padfocus'); el.focus({ preventScroll: false }); el.scrollIntoView({ block: 'nearest' });
  }
  function move(dir) {
    const root = layer(); if (!root) return;
    const list = focusables(root); if (!list.length) return;
    if (!cur || !list.includes(cur)) return setFocus(list[0]);
    if (cur.type === 'range' && (dir === 'left' || dir === 'right')) { cur.value = +cur.value + (dir === 'right' ? 2 : -2); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
    let best = null, bs = 1e9;
    for (const e of list) {
      if (e === cur) continue;
      const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const along = dx * v[0] + dy * v[1]; if (along <= 4) continue;
      const side = Math.abs(dx * v[1]) + Math.abs(dy * v[0]);
      const sc = along + side * 2.2; if (sc < bs) { bs = sc; best = e; }
    }
    if (best) setFocus(best);
  }
  function press() {
    const root = layer(); if (!root) return false;
    if (!cur || !focusables(root).includes(cur)) { move('down'); return true; }
    if (cur.tagName === 'INPUT' && cur.type !== 'range') { openKb(cur); return true; }
    cur.click(); return true;
  }
  // on-screen keyboard for name, room code and chat
  function openKb(input) {
    const code = input.id === 'codeIn';
    const keys = (code ? 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789?!.,').split('').concat(code ? [] : ['Space']).concat(['Del', 'Done']);
    kb = { input, prevFocus: input };
    const d = document.createElement('div'); d.id = 'vkbd';
    d.innerHTML = `<div class="v"></div><div class="k">${keys.map(k => `<button data-k="${k}" style="${k.length > 1 ? 'grid-column:span 2' : ''}">${k}</button>`).join('')}</div><div class="note" style="font-size:13px">A types · B closes · Start = Done</div>`;
    document.body.append(d);
    const show = () => d.querySelector('.v').textContent = input.value || ' ';
    show();
    d.addEventListener('click', e => {
      const k = e.target.closest('button')?.dataset.k; if (!k) return;
      if (k === 'Done') return closeKb(true);
      if (k === 'Del') input.value = input.value.slice(0, -1);
      else if (k === 'Space') input.value += ' ';
      else if (input.value.length < (+input.maxLength > 0 ? +input.maxLength : 80)) input.value += code ? k : (input.value.length && !/[ .!?]$/.test(input.value) ? k.toLowerCase() : k);
      input.dispatchEvent(new Event('input', { bubbles: true })); show();
    });
    setFocus(d.querySelector('button'));
  }
  function closeKb(done) {
    if (!kb) return; const { input } = kb; $('vkbd')?.remove(); kb = null;
    setFocus(input);
    if (done) { const send = { lobChat: 'lobSend', meetChat: 'meetSend', codeIn: 'joinBtn' }[input.id]; if (send && input.value) $(send).click(); }
  }
  function back() {
    if (kb) return closeKb(false);
    if (vis($('task'))) return $('taskX').click();
    if (vis($('sabMenu'))) return api.closeSab();
  }

  function poll(dt) {
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
    const gp = pads[0];
    if (!gp) { if (active) { active = false; api.setPad(false); } return { x: 0, y: 0 }; }
    const btn = i => !!gp.buttons[i]?.pressed;
    const down = i => btn(i) && !prev[i], up = i => !btn(i) && prev[i];
    const now = gp.buttons.map(b => b.pressed);
    if (!active && (now.some(Boolean) || Math.hypot(gp.axes[0] || 0, gp.axes[1] || 0) > .5)) { active = true; api.setPad(true); api.audio(); }
    if (!active) { prev = now; return { x: 0, y: 0 }; }
    let x = gp.axes[0] || 0, y = gp.axes[1] || 0; if (Math.hypot(x, y) < .2) x = y = 0;
    const dpad = btn(14) ? 'left' : btn(15) ? 'right' : btn(12) ? 'up' : btn(13) ? 'down' : '';
    const root = layer();
    const playing = api.playing() && !kb && !vis($('task')) && !vis($('meet')) && !vis($('endOv')) && !vis($('menu'));
    // focus navigation: d-pad always, stick too when not walking around
    const stickDir = !playing && Math.hypot(x, y) > .6 ? (Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up')) : '';
    const dir = (root && (dpad || stickDir)) || '';
    if (dir) { repeatT -= dt; if (dir !== lastDir || repeatT <= 0) { move(dir); repeatT = dir === lastDir ? .14 : .4; } } else repeatT = 0;
    lastDir = dir;
    if (cur && !vis(cur)) setFocus(null);
    const inTask = vis($('task'));
    // A
    if (down(0)) {
      if (kb || (root && root !== $('lobby') && !playing) || inTask || vis($('sabMenu'))) {
        if (inTask) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
        press();
      } else if (playing) api.useDown();
      else if (root) press();
    }
    if (up(0)) { if (inTask) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' })); api.useUp(); }
    if (down(1)) back();
    if (down(2)) { if (api.phase() === 'lobby') $('waveBtn').click(); else api.report(); }
    if (down(3)) { if (api.phase() === 'lobby') $('danceBtn').click(); else api.kill(); }
    if (down(5)) api.sab();
    if (down(4)) api.vent();
    if (down(9)) { if (kb) closeKb(true); else if (vis($('lobby')) && !$('startBtn').disabled) $('startBtn').click(); else if (vis($('endOv')) && !$('againBtn').disabled) $('againBtn').click(); else if (vis($('menu'))) $('soloBtn').focus(); }
    // when the lobby is up, the d-pad drives its buttons while the stick still walks
    prev = now;
    return playing || api.phase() === 'lobby' ? { x, y } : { x: 0, y: 0 };
  }
  addEventListener('gamepadconnected', () => api.toast('Controller connected. Press any button.'));
  return { poll, active: () => active };
}
