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
    const el=id=>document.getElementById(id)
    const cards=Array.from(grid.querySelectorAll('.gcard2'))
    const genreLinks=Array.from(document.querySelectorAll('[data-genre-link]'))
    const tabs=Array.from(document.querySelectorAll('[data-view]'))
    const params=new URLSearchParams(location.search)
    const sort=el('gsort'), empty=el('gempty'), back=el('gback')
    let genre=genreLinks.some(a=>a.dataset.genreLink===params.get('genre'))?params.get('genre'):''
    let view=location.hash==='#row-new'?'new':params.get('view')||'home'
    if(params.get('tag')==='Multiplayer')view='multi'
    if(!['new','trending','multi'].includes(view))view='home'
    const labels={home:'Home',new:'New games',trending:'Trending games',multi:'Multiplayer'}
    const norm=s=>s.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim()
    const fresh=(c,now)=>now>=Number(c.dataset.upload)&&now-Number(c.dataset.upload)<72*3600000
    let ranking=[],state='loading',busy=false,expiry
    const defaultSort=()=>view==='trending'?'trend':'new'
    sort.value=defaultSort()
    q.value=params.get('q')||''
    if(genre)el('genres').open=true
    function apply(save=true){
      const words=norm(q.value).split(' ').filter(Boolean), now=Date.now()
      let shown=0,next=Infinity
      const rank=c=>ranking.indexOf(c.dataset.slug)
      cards.forEach(c=>{
        const isNew=fresh(c,now)
        const uploaded=Number(c.dataset.upload)
        if(uploaded>now)next=Math.min(next,uploaded)
        if(isNew)next=Math.min(next,uploaded+72*3600000)
        const r=rank(c)
        const badge=c.querySelector('.new-b')
        badge.hidden=!(isNew||view==='trending'&&r>=0)
        badge.textContent=view==='trending'?'#'+(r+1):'New'
        const matches=view==='home'||view==='new'&&isNew||view==='trending'&&r>=0||view==='multi'&&c.dataset.multi==='true'
        c.hidden=!(matches&&(!genre||c.dataset.genre===genre)&&words.every(w=>c.dataset.find.includes(w)))
        if(!c.hidden)shown++
      })
      clearTimeout(expiry)
      if(Number.isFinite(next))expiry=setTimeout(()=>apply(false),Math.min(2147483000,Math.max(50,next-now+5)))
      cards.slice().sort((a,b)=>{
        if(sort.value==='az')return a.dataset.name.localeCompare(b.dataset.name)
        if(sort.value==='trend'){
          const offset=(rank(a)<0?Infinity:rank(a))-(rank(b)<0?Infinity:rank(b))
          if(offset)return offset
        }
        return b.dataset.upload-a.dataset.upload||Number(a.dataset.order)-Number(b.dataset.order)
      }).forEach(c=>grid.append(c))
      const filtered=!!(words.length||genre||view!=='home')
      document.body.classList.toggle('filtering',filtered)
      clr.hidden=!q.value;back.hidden=!filtered
      empty.hidden=shown>0
      el('gemptyq').textContent=words.length||genre?'No matching games. Try a different search.':
        view==='new'?'No games were added in the last 72 hours.':
        state==='loading'?'Checking recent plays…':state==='failed'?'Rankings are unavailable right now.':'No recorded plays in the last 24 hours.'
      el('games-h').textContent=words.length?'Results for “'+q.value.trim()+'”':genre||labels[view]
      el('gcount').textContent=shown+' game'+(shown===1?'':'s')
      el('period').textContent=view==='new'?'Last 72 hours':view==='trending'?'Most played in the last 24 hours':''
      sort.parentElement.hidden=view==='trending'
      sort.querySelector('option[value="trend"]').hidden=view!=='home'
      tabs.forEach(a=>{
        const on=a.dataset.view===view&&!genre
        if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
      })
      genreLinks.forEach(a=>a.classList.toggle('on',a.dataset.genreLink===genre))
      if(save){
        const u=new URL(location.href)
        for(const [k,v] of Object.entries({q:q.value.trim(),genre,view:view==='home'?'':view,tag:''})){
          if(v)u.searchParams.set(k,v);else u.searchParams.delete(k)
        }
        u.hash='';history.replaceState(null,'',u)
      }
    }
    function choose(v,g=''){
      q.value='';genre=g;view=v;sort.value=defaultSort();apply()
      window.scrollTo({top:0,behavior:reduce?'auto':'smooth'})
      if(v==='trending')refresh()
    }
    tabs.forEach(a=>a.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey)return
      e.preventDefault();choose(a.dataset.view)
    }))
    genreLinks.forEach(a=>a.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey)return
      e.preventDefault();choose('home',a.dataset.genreLink)
    }))
    q.addEventListener('input',()=>{apply();if(scrollY>150)window.scrollTo(0,0)})
    q.addEventListener('keydown',e=>{if(e.key==='Escape')choose('home')})
    q.form.addEventListener('submit',e=>{e.preventDefault();apply();q.blur();window.scrollTo(0,0)})
    sort.addEventListener('change',()=>{apply();if(sort.value==='trend')refresh()})
    back.onclick=el('greset').onclick=()=>choose('home')
    async function refresh(){
      if(busy||document.hidden)return
      busy=true
      try{
        const res=await fetch('https://fgwf-metrics-fgkm.onrender.com/trending',{credentials:'omit',referrerPolicy:'no-referrer'})
        if(!res.ok)throw Error()
        const result=await res.json()
        if(!Array.isArray(result.slugs))throw Error()
        ranking=result.slugs;state='ok'
      }catch{state='failed';ranking=[]}
      finally{busy=false;if(view==='trending'||sort.value==='trend')apply(false)}
    }
    function sync(){
      if(document.hidden)return
      apply(false)
      if(view==='trending'||sort.value==='trend')refresh()
    }
    document.addEventListener('visibilitychange',sync)
    setInterval(()=>{if(view==='trending'||sort.value==='trend')refresh()},60000)
    sync()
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
