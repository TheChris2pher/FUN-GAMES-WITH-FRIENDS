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
