// Fun Games With Friends: page behaviour (ads + game player). No tracking of its own.
(function () {
  // Ad units are only written into pages once an AdSense client id is set in content/site.json.
  document.querySelectorAll('ins.adsbygoogle').forEach(function () {
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  });

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // reveal on scroll
  var rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });

  // 3D tilt with moving glare
  if (fine && !reduce) document.querySelectorAll('.tilt').forEach(function (el) {
    var k = +(el.dataset.tilt || 10);
    el.addEventListener('pointermove', function (e) {
      var b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
      el.style.setProperty('--rx', ((0.5 - y) * k).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((x - 0.5) * k).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      el.classList.add('hot');
    });
    el.addEventListener('pointerleave', function () { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.classList.remove('hot'); });
  });

  // count-up numbers
  document.querySelectorAll('[data-count]').forEach(function (el) {
    var end = +el.dataset.count, suf = el.dataset.suffix || '';
    if (reduce || !('IntersectionObserver' in window)) { el.textContent = end.toLocaleString() + suf; return; }
    var o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect();
      var t0 = performance.now();
      (function step(now) { var p = Math.min(1, (now - t0) / 1400), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
        el.textContent = v.toLocaleString() + suf; if (p < 1) requestAnimationFrame(step); })(t0);
    }); o.observe(el);
  });

  // ---------- home: search games by name or genre ----------
  var grid = document.getElementById('ggrid');
  if (grid) (function () {
    var q = document.getElementById('gq'), clr = document.getElementById('gclr'), sort = document.getElementById('gsort');
    var chips = [].slice.call(document.querySelectorAll('#gchips .chip'));
    var cards = [].slice.call(grid.querySelectorAll('.gcard2'));
    var soon = document.getElementById('gsoon'), empty = document.getElementById('gempty'), emptyQ = document.getElementById('gemptyq');
    var count = document.getElementById('gcount'), total = cards.length, genre = '';
    var norm = function (s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim(); };

    function setGenre(g) {
      genre = g;
      chips.forEach(function (c) { var on = c.getAttribute('data-genre') === g; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    }
    function apply(push) {
      var words = norm(q.value).split(' ').filter(Boolean), shown = 0;
      cards.forEach(function (c) {
        var hay = c.getAttribute('data-find');
        var ok = (!genre || c.getAttribute('data-genre') === genre) && words.every(function (w) { return hay.indexOf(w) !== -1; });
        c.hidden = !ok; if (ok) { shown++; c.classList.add('in'); }
      });
      var filtering = words.length || genre;
      if (soon) soon.hidden = !!filtering;
      clr.hidden = !q.value;
      empty.hidden = shown > 0;
      emptyQ.textContent = [q.value.trim() ? '“' + q.value.trim() + '”' : '', genre ? 'in ' + genre : ''].filter(Boolean).join(' ');
      count.textContent = filtering ? shown + ' of ' + total + ' games' : total + ' games';
      if (push !== false) try {
        var u = new URL(location.href);
        q.value.trim() ? u.searchParams.set('q', q.value.trim()) : u.searchParams.delete('q');
        genre ? u.searchParams.set('genre', genre) : u.searchParams.delete('genre');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) {}
    }
    function order() {
      var az = sort.value === 'az';
      cards.slice().sort(function (a, b) {
        return az ? a.getAttribute('data-name').localeCompare(b.getAttribute('data-name')) : (+a.getAttribute('data-order')) - (+b.getAttribute('data-order'));
      }).forEach(function (c) { grid.insertBefore(c, soon); });
    }

    q.addEventListener('input', function () { apply(); });
    q.addEventListener('keydown', function (e) { if (e.key === 'Escape') { q.value = ''; apply(); } });
    clr.addEventListener('click', function () { q.value = ''; apply(); q.focus(); });
    sort.addEventListener('change', order);
    chips.forEach(function (c) { c.addEventListener('click', function () { setGenre(c.getAttribute('data-genre')); apply(); }); });
    document.getElementById('greset').addEventListener('click', function () { q.value = ''; setGenre(''); apply(); q.focus(); });
    document.querySelectorAll('[data-focus]').forEach(function (a) {
      a.addEventListener('click', function () { var t = document.getElementById(a.getAttribute('data-focus')); setTimeout(function () { t && t.focus({ preventScroll: true }); }, reduce ? 0 : 450); });
    });

    try {
      var p = new URLSearchParams(location.search), pg = p.get('genre') || '';
      if (p.get('q')) q.value = p.get('q');
      if (pg && chips.some(function (c) { return c.getAttribute('data-genre') === pg; })) setGenre(pg);
      if (q.value || genre) apply(false);
    } catch (e) {}
  })();

  var player = document.getElementById('player');
  if (!player) return;
  var url = player.getAttribute('data-src');
  var status = document.getElementById('status');

  function load() {
    if (player.querySelector('iframe')) return;
    var f = document.createElement('iframe');
    f.src = url;
    f.title = player.getAttribute('data-title') + ' game';
    f.allow = 'fullscreen; gamepad; autoplay; clipboard-write';
    f.setAttribute('allowfullscreen', '');
    var start = player.querySelector('.start');
    player.appendChild(f);
    if (start) start.remove();
    if (status) {
      status.textContent = 'Loading… the game server can take up to a minute to wake up the first time.';
      f.addEventListener('load', function () { status.textContent = 'Have fun! If the game stays blank, use Open in new tab.'; });
    }
    setTimeout(function () { try { f.focus(); } catch (e) {} }, 400);
  }

  var startBtn = player.querySelector('.start');
  if (startBtn) startBtn.addEventListener('click', load);

  var fs = document.getElementById('fullscreen');
  if (fs) fs.addEventListener('click', function () {
    load();
    var el = player;
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) { try { req.call(el); } catch (e) {} }
    else window.open(url, '_blank', 'noopener');
  });
})();
