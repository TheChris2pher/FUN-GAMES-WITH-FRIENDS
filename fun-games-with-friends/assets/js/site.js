// Fun Games With Friends: page behaviour (ads + game player). Optional measurements live in insights.js.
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

  // ---------- side menu (drawer on small screens) ----------
  var menu = document.getElementById('menu'), scrim = document.getElementById('scrim');
  function side(open) {
    document.body.classList.toggle('side-open', open);
    if (menu) { menu.setAttribute('aria-expanded', open ? 'true' : 'false'); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
    if (scrim) scrim.hidden = !open;
  }
  if (menu) menu.addEventListener('click', function () { side(!document.body.classList.contains('side-open')); });
  if (scrim) scrim.addEventListener('click', function () { side(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') side(false); });
  document.querySelectorAll('.sidenav a').forEach(function (a) { a.addEventListener('click', function () { side(false); }); });

  // ---------- scrolling rows with arrow buttons ----------
  document.querySelectorAll('.prow').forEach(function (r) {
    var t = r.querySelector('.track'), arrows = r.querySelectorAll('.arr');
    if (!t) return;
    function upd() {
      var over = t.scrollWidth > t.clientWidth + 4;
      arrows.forEach(function (b) {
        b.hidden = !over;
        b.disabled = b.getAttribute('data-dir') < 0 ? t.scrollLeft < 4 : t.scrollLeft + t.clientWidth > t.scrollWidth - 4;
      });
    }
    arrows.forEach(function (b) { b.addEventListener('click', function () { t.scrollBy({ left: b.getAttribute('data-dir') * t.clientWidth * 0.85, behavior: reduce ? 'auto' : 'smooth' }); }); });
    t.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  });

  // ---------- home: search games by name or genre ----------
  var grid = document.getElementById('ggrid');
  var q = document.getElementById('gq'), clr = document.getElementById('gclr');
  if (q && clr) {
    q.addEventListener('input', function () { clr.hidden = !q.value; });
    clr.addEventListener('click', function () { q.value = ''; clr.hidden = true; q.dispatchEvent(new Event('input')); q.focus(); });
  }
  if (grid && q) (function () {
    var form = q.form, sort = document.getElementById('gsort');
    var chips = [].slice.call(document.querySelectorAll('#gchips .chip'));
    var cards = [].slice.call(grid.querySelectorAll('.gcard2'));
    var soon = document.getElementById('gsoon'), empty = document.getElementById('gempty'), emptyQ = document.getElementById('gemptyq');
    var count = document.getElementById('gcount'), back = document.getElementById('gback'), title = document.getElementById('games-h');
    var sideLinks = [].slice.call(document.querySelectorAll('[data-genre-link]'));
    var total = cards.length, genre = '', tag = '';
    var norm = function (s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim(); };

    function setGenre(g) {
      genre = g;
      chips.forEach(function (c) { var on = c.getAttribute('data-genre') === g; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      sideLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-genre-link') === g); });
    }
    function apply(save, jump) {
      var words = norm(q.value).split(' ').filter(Boolean), shown = 0, t = norm(tag);
      cards.forEach(function (c) {
        var hay = c.getAttribute('data-find');
        var ok = (!genre || c.getAttribute('data-genre') === genre) && (!t || hay.indexOf(t) !== -1) && words.every(function (w) { return hay.indexOf(w) !== -1; });
        c.hidden = !ok; if (ok) shown++;
      });
      var filtering = !!(words.length || genre || tag);
      document.body.classList.toggle('filtering', filtering);
      if (soon) soon.hidden = filtering;
      clr.hidden = !q.value; back.hidden = !filtering;
      empty.hidden = shown > 0;
      emptyQ.textContent = [q.value.trim() ? '“' + q.value.trim() + '”' : '', genre ? 'in ' + genre : '', tag ? '(' + tag + ')' : ''].filter(Boolean).join(' ');
      title.textContent = q.value.trim() ? 'Results for “' + q.value.trim() + '”' : genre ? genre + ' games' : tag ? tag + ' games' : 'All games';
      count.textContent = filtering ? shown + ' of ' + total + ' games' : total + ' games';
      if (save !== false) try {
        var u = new URL(location.href);
        q.value.trim() ? u.searchParams.set('q', q.value.trim()) : u.searchParams.delete('q');
        genre ? u.searchParams.set('genre', genre) : u.searchParams.delete('genre');
        tag ? u.searchParams.set('tag', tag) : u.searchParams.delete('tag');
        history.replaceState(null, '', u.pathname + u.search + (filtering ? '#games' : ''));
      } catch (e) {}
      if (jump) { var top = document.getElementById('games').getBoundingClientRect().top + scrollY - 76; if (Math.abs(scrollY - top) > 40) scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' }); }
    }
    function reset() { q.value = ''; tag = ''; setGenre(''); apply(true); }
    function order() {
      var az = sort.value === 'az';
      cards.slice().sort(function (a, b) {
        return az ? a.getAttribute('data-name').localeCompare(b.getAttribute('data-name')) : (+a.getAttribute('data-order')) - (+b.getAttribute('data-order'));
      }).forEach(function (c) { grid.insertBefore(c, soon); });
    }
    var typed = false;
    q.addEventListener('input', function () { apply(true, !typed); typed = !!q.value; });
    q.addEventListener('keydown', function (e) { if (e.key === 'Escape') { q.value = ''; typed = false; apply(); } });
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); apply(true, true); q.blur(); });
    sort.addEventListener('change', order);
    chips.forEach(function (c) { c.addEventListener('click', function () { setGenre(c.getAttribute('data-genre')); apply(); }); });
    sideLinks.forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); tag = ''; setGenre(a.getAttribute('data-genre-link')); apply(true, true); }); });
    document.querySelectorAll('.sidenav a[href*="tag="]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); tag = new URL(a.href).searchParams.get('tag') || ''; setGenre(''); apply(true, true); }); });
    document.querySelectorAll('a.more[href*="?"]').forEach(function (a) { a.addEventListener('click', function (e) {
      var u = new URL(a.href); e.preventDefault(); q.value = ''; tag = u.searchParams.get('tag') || ''; setGenre(u.searchParams.get('genre') || ''); apply(true, true); }); });
    back.addEventListener('click', reset);
    document.getElementById('greset').addEventListener('click', function () { reset(); q.focus(); });
    document.querySelectorAll('.sidenav a[data-home], .sidenav a[href="./#games"], .sidenav a[href$="#row-new"]').forEach(function (a) { a.addEventListener('click', function () { if (document.body.classList.contains('filtering')) reset(); }); });

    try {
      var p = new URLSearchParams(location.search), pg = p.get('genre') || '';
      if (p.get('q')) q.value = p.get('q');
      tag = p.get('tag') || '';
      if (pg && chips.some(function (c) { return c.getAttribute('data-genre') === pg; })) setGenre(pg);
      if (q.value || genre || tag) { apply(false); setTimeout(function () { apply(false, true); }, 60); }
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
