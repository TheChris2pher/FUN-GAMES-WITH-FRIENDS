// Room connection for the website version of Heist Crew 3D (outside claude.ai).
// Heist Crew shares the Last Station room server: it only relays presence, and room names start with "heist-".
// It gives the game the same small "room" interface it uses inside Claude:
// join a named room, share a presence object, and see everyone else's.
(function () {
  if (window.claude && window.claude.use) return; // inside claude.ai the platform provides rooms
  var SERVER = /(^|\.)chris2pr\.com$/.test(location.hostname) ? 'wss://fgwf-last-station.onrender.com' : (location.protocol === 'https:' ? 'wss://' : 'ws://') + (location.hostname || 'localhost') + ':3000';
  if (window.HEIST_CREW_SERVER) SERVER = window.HEIST_CREW_SERVER;

  function joinRoom(name) {
    return new Promise(function (resolve, reject) {
      var ws, me = null, mine = {}, peers = new Map(), subs = new Set(), conn = new Set(), open = false, closed = false;
      var pending = null, timer = 0, scheduled = false, settled = false, retry = 0;
      function snapshot() {
        var list = [{ peer: me || 'me', presence: Object.freeze(Object.assign({}, mine)), sameTab: true, isMe: true, kind: 'viewer', by: null, guest: false, updatedAt: Date.now() }];
        peers.forEach(function (v, k) { list.push({ peer: k, presence: v.p, sameTab: false, isMe: false, kind: 'viewer', by: null, guest: false, updatedAt: v.t }); });
        return list;
      }
      var snap = snapshot();
      function changed() {
        if (scheduled) return; scheduled = true;
        requestAnimationFrame(function () { scheduled = false; snap = snapshot(); subs.forEach(function (f) { try { f({ peers: snap, joined: [], left: [], updated: [] }); } catch (e) { console.error(e); } }); });
        setTimeout(function () { if (scheduled) { scheduled = false; snap = snapshot(); subs.forEach(function (f) { f({ peers: snap, joined: [], left: [], updated: [] }); }); } }, 250);
      }
      function flush() {
        timer = 0;
        if (!pending || !open) return;
        try { ws.send(JSON.stringify({ t: 'p', p: pending })); } catch (e) { }
        pending = null;
      }
      function connect() {
        ws = new WebSocket(SERVER + '/?room=' + encodeURIComponent(name));
        var wake = setTimeout(function () { if (!open && !settled) window.dispatchEvent(new CustomEvent('hc-net', { detail: 'waking' })); }, 2500);
        ws.onopen = function () { clearTimeout(wake); open = true; retry = 0; pending = Object.assign({}, mine); flush(); conn.forEach(function (f) { f(true); }); };
        ws.onmessage = function (e) {
          var m; try { m = JSON.parse(e.data); } catch (x) { return; }
          if (m.t === 'hello') {
            me = m.id; peers.clear();
            (m.peers || []).forEach(function (p) { peers.set(p[0], { p: Object.freeze(p[1] || {}), t: Date.now() }); });
            changed();
            if (!settled) { settled = true; resolve(api); }
          } else if (m.t === 'p') {
            var cur = peers.get(m.id), next = Object.assign({}, cur ? cur.p : {});
            for (var k in m.p) { if (m.p[k] === null) delete next[k]; else next[k] = m.p[k]; }
            peers.set(m.id, { p: Object.freeze(next), t: Date.now() }); changed();
          } else if (m.t === 'bye') { peers.delete(m.id); changed(); }
        };
        ws.onclose = function (e) {
          clearTimeout(wake); open = false; conn.forEach(function (f) { f(false); });
          if (closed) return;
          if (!settled && (e.code === 4001 || e.code === 4000)) { settled = true; reject(new Error(e.code === 4001 ? 'room_full' : 'bad_room')); return; }
          retry++;
          if (!settled && retry > 6) { settled = true; reject(new Error('unreachable')); return; }
          setTimeout(connect, Math.min(8000, 800 * retry));
        };
        ws.onerror = function () { };
      }
      var api = {
        name: name,
        presence: function (patch) {
          for (var k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; }
          pending = Object.assign(pending || {}, patch);
          if (!timer) timer = setTimeout(flush, 45);
          return Promise.resolve();
        },
        peers: function () { return snap; },
        onPeers: function (f) { subs.add(f); setTimeout(function () { f({ peers: snap, joined: snap, left: [], updated: [] }); }); return function () { subs.delete(f); }; },
        connected: function () { return open; },
        onConnection: function (f) { conn.add(f); setTimeout(function () { f(open); }); return function () { conn.delete(f); }; },
        emit: function () { return Promise.resolve(); }, on: function () { return function () { }; },
        leave: function () { closed = true; try { ws.close(); } catch (e) { } return Promise.resolve(); },
      };
      connect();
      setTimeout(function () { if (!settled) { settled = true; closed = true; try { ws.close(); } catch (e) { } reject(new Error('timeout')); } }, 90000);
    });
  }
  var lobby = { join: joinRoom, peers: function () { return []; }, presence: function () { return Promise.resolve(); }, onPeers: function () { return function () { }; } };
  window.claude = { use: function (n) { return Promise.resolve(n === 'room' ? lobby : null); }, standalone: true };
})();
