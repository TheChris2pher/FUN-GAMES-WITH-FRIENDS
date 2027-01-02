// chris2pr games: page behaviour (ads + game player). Optional measurements live in insights.js.
(function () {
  // Ad units are only written into pages once an AdSense client id is set in content/site.json.
  document.querySelectorAll('ins.adsbygoogle').forEach(function () {
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
  });

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    const labels={home:'All games',new:'New games',trending:'Trending games',multi:'Multiplayer games'}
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
        const badge=c.querySelector('.rank')
        badge.hidden=!(view==='trending'&&r>=0)
        badge.textContent='#'+(r+1)
        const matches=view==='home'||view==='new'&&isNew||view==='trending'&&r>=0||view==='multi'&&c.dataset.multi==='true'
        c.hidden=!(matches&&(!genre||c.dataset.genre===genre)&&words.every(w=>c.dataset.find.includes(w)||w.length>3&&c.dataset.find.includes(w.replace(/(e|s|er|ing)$/,''))))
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
        u.hash='';try{history.replaceState(null,'',u)}catch{}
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
  // ---------- contact form ----------
  (function () {
    var form = document.getElementById('cform');
    if (!form) return;
    var $ = function (id) { return document.getElementById(id); };
    var box = { name: $('c-name'), email: $('c-email'), message: $('c-msg') };
    var status = $('c-status'), copy = $('c-copy');
    var all = form.querySelectorAll('input,select,textarea');
    // Keep what was typed if the page reloads in the same tab.
    try { var old = JSON.parse(sessionStorage.getItem('contact') || '{}'); all.forEach(function (e) { if (old[e.id]) e.value = old[e.id]; }); } catch (e) {}
    function problem(k) {
      var v = box[k].value.trim();
      if (k === 'name') return v ? '' : 'Enter your name.';
      if (k === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Enter an email address, such as name@example.com.';
      return v.length >= 10 ? '' : 'Write a few words about your question (at least 10 characters).';
    }
    function show(k, text) {
      var id = box[k].id + '-err', p = $(id);
      if (!p && text) { p = document.createElement('p'); p.id = id; p.className = 'err'; box[k].after(p); }
      if (p) { p.textContent = text; p.hidden = !text; }
      box[k].setAttribute('aria-invalid', text ? 'true' : 'false');
      if (k !== 'message') { if (text) box[k].setAttribute('aria-describedby', id); else box[k].removeAttribute('aria-describedby'); }
    }
    function check() {
      var first = null;
      Object.keys(box).forEach(function (k) { var t = problem(k); show(k, t); if (t && !first) first = box[k]; });
      if (first) { first.focus(); status.textContent = 'Please fix the fields marked in red.'; }
      return !first;
    }
    function mail() {
      var game = $('c-game').value, d = new FormData(form);
      return {
        subject: '[' + form.dataset.site + '] ' + d.get('reason') + (game ? ': ' + game : ''),
        body: d.get('message').trim() + '\n\nName: ' + d.get('name').trim() + '\nEmail: ' + d.get('email').trim() + '\nAbout: ' + d.get('reason') + (game ? '\nGame: ' + game : '')
      };
    }
    form.addEventListener('input', function (e) {
      Object.keys(box).forEach(function (k) { if (box[k] === e.target && box[k].getAttribute('aria-invalid') === 'true') show(k, problem(k)); });
      try { var o = {}; all.forEach(function (x) { o[x.id] = x.value; }); sessionStorage.setItem('contact', JSON.stringify(o)); } catch (x) {}
    });
    var to = form.dataset.to, api = form.dataset.endpoint, send = $('c-send'), other = $('c-mail');
    if (!api) {
      send.addEventListener('click', function (e) {
        if (!check()) return e.preventDefault();
        var m = mail();
        send.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
        status.textContent = 'Gmail is opening in a new tab. Press Send there to finish.';
      });
      other.addEventListener('click', function (e) {
        if (!check()) return e.preventDefault();
        var m = mail();
        other.href = 'mailto:' + to + '?subject=' + encodeURIComponent(m.subject) + '&body=' + encodeURIComponent(m.body);
        status.textContent = 'Your email app is opening. Press Send there to finish.';
      });
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!api) return send.click();
      if (!check()) return;
      var m = mail(), d = new FormData(form); d.set('subject', m.subject);
      send.disabled = true; status.textContent = 'Sending…';
      fetch(api, { method: 'POST', body: d, headers: { Accept: 'application/json' } }).then(function (r) {
        if (!r.ok) throw Error();
        form.reset(); try { sessionStorage.removeItem('contact'); } catch (x) {}
        status.textContent = 'Message sent. I will reply by email.';
      }).catch(function () { status.textContent = 'The message was not sent. Try again, or email ' + to + '.'; }).finally(function () { send.disabled = false; });
    });
    copy.addEventListener('click', function () {
      var done = function (t) { copy.textContent = t; setTimeout(function () { copy.textContent = 'Copy email address'; }, 2500); };
      try { navigator.clipboard.writeText(copy.dataset.copy).then(function () { done('Copied'); }, function () { done('Select the address to copy it'); }); } catch (x) { done('Select the address to copy it'); }
    });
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
