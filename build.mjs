// Builds every page of the site from content/site.json and content/games.json.
// Run:  node build.mjs      (Node 18+, no packages needed)
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
// Version tag for CSS/JS links, so browsers load the new files right after an update.
const ver = (f) => createHash('sha1').update(readFileSync(OUT + f)).digest('hex').slice(0, 8);
// The site lives in this folder: chris2pr.com/fun-games-with-friends/. Old addresses at the top level redirect there.
const OUT = 'fun-games-with-friends/';

const site = JSON.parse(readFileSync('content/site.json', 'utf8'));
const games = JSON.parse(readFileSync('content/games.json', 'utf8'));
const guides = existsSync('content/guides.json') ? JSON.parse(readFileSync('content/guides.json', 'utf8')) : [];
const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const base = site.url.endsWith('/') ? site.url : site.url + '/';
const client = (site.adsense?.client || '').trim();
const slots = site.adsense?.slots || {};
const year = new Date().getFullYear();
const brand = site.brand ? ` | ${site.brand}` : '';

function adUnit(name, root) {
  const slot = (slots[name] || '').trim();
  if (!client || !slot) return '';
  // Every banner sits at least 150px away from the game player (AdSense game-page policy).
  // No banner in the game page sidebar: it sits right next to the player.
  const size = name === 'article' ? `style="display:block;text-align:center" data-ad-layout="in-article" data-ad-format="fluid"`
    : name === 'multiplex' ? `style="display:block" data-ad-format="autorelaxed"`
    : name === 'side' ? `style="display:inline-block;width:300px;height:600px"`
    : `style="display:block" data-ad-format="auto" data-full-width-responsive="true"`;
  return `<div class="ad"><span class="lbl">Advertisement</span><ins class="adsbygoogle" ${size} data-ad-client="${esc(client)}" data-ad-slot="${esc(slot)}"></ins></div>`;
}

function page({ root, path, title, desc, image, body, current, jsonld, scene }) {
  const canonical = base + path;
  const og = image ? base + 'assets/img/' + image : base + 'assets/img/' + games[0].og;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="claude:search" content="A dark, colourful website of free browser games to play with friends. Visitors pick a game card, read its controls and tips, and press Play to start it in the page. Similar to an HTML5 game portal or arcade site.">
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canonical)}">
${site.searchConsole ? `<meta name="google-site-verification" content="${esc(site.searchConsole)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(og)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#07081a">
<script>document.documentElement.classList.add("js")</script>
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/css/site.css?v=${ver('assets/css/site.css')}">
${client ? `<meta name="google-adsense-account" content="${esc(client)}">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(client)}" crossorigin="anonymous"></script>` : '<!-- AdSense: set "client" in content/site.json and run node build.mjs -->'}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="tbar">
<button class="menu" type="button" id="menu" aria-label="Open menu" aria-controls="side" aria-expanded="false"><span></span><span></span><span></span></button>
<a class="logo" href="${root || './'}"><i aria-hidden="true">▶</i><span>Fun Games <b>With Friends</b></span></a>
<form class="tsearch" action="${root || './'}" method="get" role="search"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><input type="search" name="q" id="gq" placeholder="Search games by name or genre" aria-label="Search games by name or genre" autocomplete="off" enterkeyhint="search"><button type="button" class="clr" id="gclr" aria-label="Clear search" hidden>✕</button></form>
<nav class="nav" aria-label="Main">
<a href="${root}guides/"${current === 'guides' ? ' aria-current="page"' : ''}>Guides</a>
<a class="opt" href="${root}about.html"${current === 'about' ? ' aria-current="page"' : ''}>About</a>
</nav></div></header>
<div class="shell">
<aside class="sidenav" id="side" aria-label="Games menu"><nav>
<a href="${root || './'}" data-home${current === 'games' && !path ? ' aria-current="page"' : ''}><span class="ic" aria-hidden="true">🏠</span>Home</a>
<a href="${root || './'}#row-new"><span class="ic" aria-hidden="true">✨</span>New games</a>
<a href="${root || './'}?tag=Multiplayer#games"><span class="ic" aria-hidden="true">👥</span>Multiplayer</a>
<a href="${root || './'}#games"><span class="ic" aria-hidden="true">🎮</span>All games<small>${games.length}</small></a>
<p class="sh">Genres</p>
${genres.map(([n, c]) => `<a href="${genreUrl(n, root)}" data-genre-link="${esc(n)}"><span class="ic" aria-hidden="true">${genreIcon(n)}</span>${esc(n)}<small>${c}</small></a>`).join('\n')}
<p class="sh">More</p>
<a href="${root}guides/"${current === 'guides' ? ' aria-current="page"' : ''}><span class="ic" aria-hidden="true">📖</span>Guides</a>
<a href="${root}faq.html"><span class="ic" aria-hidden="true">❓</span>FAQ</a>
<a href="${root}about.html"${current === 'about' ? ' aria-current="page"' : ''}><span class="ic" aria-hidden="true">👋</span>About</a>
<a href="${root}contact.html"${current === 'contact' ? ' aria-current="page"' : ''}><span class="ic" aria-hidden="true">✉️</span>Contact</a>
</nav></aside>
<div class="scrim" id="scrim" hidden></div>
<div class="content">
<main id="main">
${body}
</main>
<footer class="foot"><div class="wrap">
<span>© ${year} ${esc(site.name)} · Games made by ${esc(site.owner)}</span>
<nav aria-label="Footer"><a href="${root}guides/">Guides</a><a href="${root}faq.html">FAQ</a><a href="${root}about.html">About</a><a href="${root}contact.html">Contact</a><a href="${root}privacy.html">Privacy Policy</a><a href="${root}terms.html">Terms of Use</a></nav>
</div></footer>
</div></div>
${scene ? `<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js" defer></script>
<script src="${root}assets/js/scene.js?v=${ver('assets/js/scene.js')}" defer></script>
` : ''}<script src="${root}assets/js/site.js?v=${ver('assets/js/site.js')}" defer></script>
</body>
</html>
`;
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
const dayMs = 864e5;
// Newest first: later "added" date first; same date, the one listed later in games.json first.
const byNew = games.map((g, i) => ({ g, i })).sort((a, b) => (b.g.added || '').localeCompare(a.g.added || '') || b.i - a.i).map((x) => x.g);
const latest = byNew[0]?.added;
const isNew = (g) => latest && g.added && (new Date(latest) - new Date(g.added)) / dayMs <= 1;
const genres = [...games.reduce((m, g) => m.set(g.genre, (m.get(g.genre) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const GICON = { 'Fighting': '🥊', 'Racing': '🏎️', 'Trivia': '🧠', 'Party': '🎉', 'Board game': '♟️', 'Drawing and guessing': '✏️', 'Puzzle': '🧩', 'Action': '💥', 'Sports': '⚽', 'Shooting': '🎯', 'Strategy': '🏰', 'Word': '🔤', 'Social deduction': '🕵️', 'Stealth': '🥷' };
const genreIcon = (n) => GICON[n] || '🎮';
const genreUrl = (genre, root) => `${root || './'}?genre=${encodeURIComponent(genre)}#games`;
const thumbOf = (g, root, cls = 'thumb') => g.thumb ? `<img class="${cls}" src="${root}assets/img/${g.thumb}" alt="${esc(g.title)} poster" width="1280" height="720" loading="lazy">` : `<span class="art" aria-hidden="true"><span class="ico">${g.icon || '🎮'}</span><span class="nm">${esc(g.title)}</span></span>`;

// Compact card for the searchable "All games" grid.
const card = (g, root) => `<a class="card gcard2 tilt" data-tilt="8" href="${root}games/${g.slug}/" style="--acc:${g.accent}" data-name="${esc(norm(g.title))}" data-genre="${esc(g.genre)}" data-find="${esc(norm([g.title, g.genre, ...g.tags].join(' ')))}" data-added="${esc(g.added || '')}" data-order="${byNew.indexOf(g)}">
<span class="tw">${thumbOf(g, root)}<span class="glare" aria-hidden="true"></span><span class="badge genre-b">${esc(g.genre)}</span>${isNew(g) ? '<span class="badge new-b">New</span>' : ''}</span>
<div class="body"><h3>${esc(g.title)}</h3><p>${esc(g.short)}</p><div class="tags">${g.tags.filter((t) => t !== g.genre).slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div><span class="play">▶ Play</span></div></a>`;

// Portal tiles: big featured tiles and small tiles in scrolling rows.
const tile = (g, big = false) => `<a class="tile${big ? ' big' : ''}" href="games/${g.slug}/" style="--acc:${g.accent}">
<span class="tim">${big && g.cover ? `<img src="assets/img/${g.cover}" alt="" width="1280" height="720"${big ? '' : ' loading="lazy"'}>` : thumbOf(g, '')}${isNew(g) ? '<span class="badge new-b">New</span>' : ''}<span class="tov"><b>${esc(g.title)}</b>${big ? `<small>${esc(g.short)}</small>` : ''}<span class="tplay">▶ Play</span></span></span>
${big ? '' : `<span class="tcap"><b>${esc(g.title)}</b><small>${esc(g.genre)}</small></span>`}</a>`;
const row = (id, title, list, more) => list.length ? `<section class="prow" id="${id}" aria-labelledby="${id}-h">
<div class="shead"><h2 id="${id}-h">${title}</h2><span class="rctl">${more ? `<a class="more" href="${more}">View all</a>` : ''}<button type="button" class="arr" data-dir="-1" aria-label="Scroll ${esc(title.replace(/<[^>]+>/g, ''))} left" hidden>‹</button><button type="button" class="arr" data-dir="1" aria-label="Scroll ${esc(title.replace(/<[^>]+>/g, ''))} right" hidden>›</button></span></div>
<div class="track">${list.map((g) => tile(g)).join('')}</div></section>` : '';

// ---------- guides helpers ----------
const gameOf = (d) => games.find((g) => g.slug === d.game);
const guideCard = (d, root) => { const g = gameOf(d); return `<a class="gcard tilt rv" data-tilt="6" href="${root}guides/${d.slug}.html" style="--acc:${g?.accent || 'var(--b)'}"><span class="genre">${esc(g?.title || 'Guide')} · ${d.read} min read</span><h3>${esc(d.title)}</h3><p>${esc(d.desc)}</p><span class="more">Read guide →</span></a>`; };
const block = ([t, v]) => t === 'h2' ? `<h2>${esc(v)}</h2>` : t === 'ul' ? `<ul>${v.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p>${esc(v)}</p>`;

// ---------- home ----------
const multi = byNew.filter((g) => g.tags.includes('Multiplayer'));
const home = `<div class="wrap home">
<section class="intro"><h1>Fun Games <em>With Friends</em></h1><p>${esc(site.tagline)}. Free, no download, no sign-up, on a phone or computer.</p></section>
<section class="feat" aria-label="Featured games">${byNew.slice(0, 3).map((g) => tile(g, true)).join('')}</section>
${adUnit('top')}
<div id="rows">
${row('row-new', 'New games', byNew, '#games')}
${multi.length && multi.length < games.length ? row('row-multi', '👥 Play with friends', multi, '?tag=Multiplayer#games') : ''}
${genres.filter(([, c]) => c >= 2).map(([n]) => row('row-' + norm(n).replace(/ /g, '-'), `${genreIcon(n)} ${esc(n)} games`, byNew.filter((g) => g.genre === n), genreUrl(n, ''))).join('')}
</div>
<section class="sec" id="games" aria-labelledby="games-h">
<div class="shead"><h2 id="games-h">All games</h2><span class="rctl"><span class="count" id="gcount" aria-live="polite">${games.length} games</span><button type="button" class="more linkish" id="gback" hidden>✕ Clear filters</button></span></div>
<div class="finder">
<div class="chips" id="gchips" role="group" aria-label="Filter games by genre"><button type="button" class="chip on" data-genre="" aria-pressed="true">All <span>${games.length}</span></button>${genres.map(([n, c]) => `<button type="button" class="chip" data-genre="${esc(n)}" aria-pressed="false">${genreIcon(n)} ${esc(n)} <span>${c}</span></button>`).join('')}</div>
<label class="sort"><span>Sort</span><select id="gsort" aria-label="Sort games"><option value="new">Newest first</option><option value="az">Name A–Z</option></select></label>
</div>
<div class="grid games" id="ggrid">${byNew.map((g) => card(g, '')).join('\n')}
<div class="card soon" id="gsoon"><p><b style="color:var(--tx)">More games coming soon</b><br>New games are added here as they are made.</p></div></div>
<div class="empty" id="gempty" hidden><p>No games found for <b id="gemptyq"></b>.</p><button type="button" class="btn ghost" id="greset">Show all games</button></div>
</section>
${guides.length ? `<section class="prow" id="row-guides" aria-labelledby="gd-h"><div class="shead"><h2 id="gd-h">📖 Guides and tips</h2><span class="rctl"><a class="more" href="guides/">View all</a><button type="button" class="arr" data-dir="-1" aria-label="Scroll guides left" hidden>‹</button><button type="button" class="arr" data-dir="1" aria-label="Scroll guides right" hidden>›</button></span></div><div class="track gtrack">${guides.slice().reverse().map((d) => guideCard(d, '')).join('')}</div></section>` : ''}
<section class="sec" aria-labelledby="how-h">
<div class="panel"><h2 id="how-h">How to play with friends</h2>
<div class="cols"><ul class="list" style="--acc:var(--a)">
<li>Open a game and press Play. Every game runs in your browser, so there is nothing to install.</li>
<li>Fight side by side in Stickman: Blitzknuckle or take turns in Sinking Island on one device. In online games, one player creates a room and shares the room code. Friends type the code on their own phone or computer to join.</li>
<li>No friends online? Most games have a solo or AI mode so you can practise first.</li></ul>
<div><p>Fun Games With Friends is a small home for games made by ${esc(site.owner)}, a self-taught game developer from ${esc(site.country)}. Each game page has the controls, tips and screenshots, so you know what to expect before you press Play.</p>
<a class="btn ghost" href="about.html">About the creator</a></div></div></div>
</section>
${adUnit('bottom')}
</div>`;

const out = {};
out['index.html'] = page({
  root: '', path: '', title: `${site.name} – Free browser games to play with friends${brand}`, desc: site.description, body: home, current: 'games', scene: false,
  jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, alternateName: site.brand ? `${site.name} by ${site.brand}` : undefined, url: base, description: site.description },
});

// ---------- game pages ----------
for (const g of games) {
  const root = '../../';
  const others = games.filter((o) => o.slug !== g.slug);
  const tall = g.orientation !== 'landscape';
  const body = `<div class="wrap" style="--acc:${g.accent}">${adUnit('top')}
</div><section class="gband" style="--acc:${g.accent}"><canvas class="scene3d" data-lite="1" data-accent="${g.accent}" aria-hidden="true"></canvas><div class="shade" aria-hidden="true"></div>
<div class="wrap"><p class="crumbs"><a href="${root || './'}">Home</a> › <a href="${root || './'}#games">Games</a> › ${esc(g.title)}</p>
<div class="gh"><div><a class="genre" href="${genreUrl(g.genre, root)}" title="More ${esc(g.genre)} games">${esc(g.genre)}</a><h1>${esc(g.title)}</h1><p>${esc(g.short)}</p></div><div class="tags">${g.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div></div></div></section>
<div class="wrap" style="--acc:${g.accent}">
<div class="layout"><div>
${g.external ? `<div class="pframe"><div class="player"><a class="start" href="${esc(g.playUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Play ${esc(g.title)} in a new tab" style="align-items:end;padding:0 0 5%;text-decoration:none">
<img src="${root}assets/img/${esc(g.cover)}" alt="" width="1280" height="720" style="opacity:1">
<strong class="btn" style="position:relative;justify-self:end;margin-right:5%;background:#ffe650;color:#180f34;border-radius:14px;padding:clamp(8px,1vw,12px) clamp(9px,2vw,25px);box-shadow:0 5px 0 #ee8032,0 9px 25px #09051f99;font-size:clamp(11px,1.65vw,21px);text-shadow:none"><span aria-hidden="true">▶</span> Play Jhapad Jatra ↗</strong></a></div></div>
<div class="bar"><span>Opens in a new tab · Guest play available</span></div>
<section class="panel" aria-label="Creator links" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;margin-top:16px;padding:18px"><strong>Follow ${esc(site.owner)}</strong><div style="display:flex;flex-wrap:wrap;gap:8px">${Object.entries(g.channels).map(([label,href]) => `<a class="btn ghost" style="padding:9px 13px;font-size:.94rem" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true" style="color:${({Instagram:"#ff76b4",YouTube:"#ff6668",Facebook:"#73aaff"})[label]}">●</span> ${esc(label)} ↗</a>`).join("")}</div></section>` : `<div class="pframe"><div class="player${tall ? ' tall' : ''}" id="player" data-src="${esc(g.playUrl)}" data-title="${esc(g.title)}">
<button class="start" type="button" aria-label="Play ${esc(g.title)}"><img src="${root}assets/img/${g.cover}" alt="" width="1280" height="720">
<span class="in"><span class="playbig" aria-hidden="true">▶</span><strong>Play ${esc(g.title)}</strong><small>Free · runs in your browser</small></span></button>
</div></div>
<div class="bar"><span id="status" role="status">Press Play to start. The first load can take up to a minute.</span>
<span class="acts"><button class="btn ghost" id="fullscreen" type="button">⛶ Fullscreen</button><a class="btn ghost" href="${esc(g.playUrl)}" target="_blank" rel="noopener">Open in new tab ↗</a></span></div>`}
<section class="panel rv" aria-labelledby="about-h"><h2 id="about-h">About ${esc(g.title)}</h2>${g.description.map((p) => `<p>${esc(p)}</p>`).join('')}</section>
${adUnit('bottom')}
<div class="cols">
<section class="panel rv" aria-labelledby="feat-h"><h2 id="feat-h">Features</h2><ul class="list">${g.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></section>
<section class="panel rv" aria-labelledby="ctrl-h"><h2 id="ctrl-h">How to play</h2><table class="keys"><tbody>${g.controls.map(([a, b]) => `<tr><td>${esc(a)}</td><td><kbd>${esc(b)}</kbd></td></tr>`).join('')}</tbody></table></section>
</div>
<section class="panel rv" aria-labelledby="tips-h"><h2 id="tips-h">Tips</h2><ul class="list">${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
${guides.filter((d) => d.game === g.slug).length ? `<section class="panel rv" aria-labelledby="gg-h"><h2 id="gg-h">${esc(g.title)} guides</h2><ul class="list">${guides.filter((d) => d.game === g.slug).map((d) => `<li><a href="${root}guides/${d.slug}.html">${esc(d.title)}</a></li>`).join('')}</ul></section>` : ''}
<section class="panel rv" aria-labelledby="shots-h"><h2 id="shots-h">Screenshots</h2><div class="shots">${g.screenshots.map(([s, c]) => `<figure><img src="${root}assets/img/${s}" alt="${esc(g.title)}: ${esc(c)}" width="1280" height="720" loading="lazy"><figcaption>${esc(c)}</figcaption></figure>`).join('')}</div></section>
${adUnit('multiplex')}
</div>
<aside class="side" aria-label="More games"><div class="sticky">
<h2 style="font-size:1.1rem;margin:0">More games</h2>
${others.map((o) => `<a class="mini" href="${root}games/${o.slug}/" style="--acc:${o.accent}">${o.thumb ? `<img src="${root}assets/img/${o.thumb}" alt="" width="1280" height="720" loading="lazy">` : `<span class="mart" aria-hidden="true">${o.icon || '🎮'}</span>`}<span><b>${esc(o.title)}</b><small>${esc(o.genre)}</small></span></a>`).join('\n')}
${others.length ? '' : '<p class="pill">More games coming soon</p>'}
</div></aside>
</div></div>`;
  out[`games/${g.slug}/index.html`] = page({
    root, path: `games/${g.slug}/`, title: `${g.title} – ${site.name}${brand}`, desc: `${g.short} Play ${g.title} free in your browser on ${site.name}.`, image: g.og, body, current: 'games', scene: true,
    jsonld: { '@context': 'https://schema.org', '@type': 'VideoGame', name: g.title, description: g.short, genre: g.genre, url: base + `games/${g.slug}/`, image: base + 'assets/img/' + g.og, playMode: g.tags.includes('Multiplayer') ? 'MultiPlayer' : 'SinglePlayer', gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any', author: { '@type': 'Person', name: site.owner }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
  });
}

// ---------- text pages ----------
const doc = (h, inner, ads = true) => `<article class="doc wrap"><h1>${h}</h1>${inner}${ads ? adUnit('bottom') : ''}</article>`; // no ads on error/contact pages
const updated = '21 December 2026';
out['about.html'] = page({ root: '', path: 'about.html', title: `About – ${site.name}${brand}`, desc: `About ${site.name} and its creator ${site.owner}.`, current: 'about', body: doc('About', `
<p>${esc(site.name)} is a home for free browser games made by <b>${esc(site.owner)}</b>, a self-taught game and web developer from ${esc(site.country)}.</p>
<p>The idea is simple: games you can open in a browser and play with your friends straight away. No downloads, no installs and no accounts needed to start. Play Stickman: Blitzknuckle or Sinking Island on one shared screen or use room codes in online games to play on separate devices.</p>
<h2>The games</h2><ul>${games.map((g) => `<li><a href="games/${g.slug}/">${esc(g.title)}</a>: ${esc(g.short)}</li>`).join('')}</ul>
<p>New games are added as they are made. Have an idea for a game, or found a bug? <a href="contact.html">Get in touch</a>.</p>
<h2>How the site is funded</h2><p>The games are free to play. The site may show ads to cover server costs and support new games. Ads are kept outside the game area so they do not get in the way of playing.</p>`) });
out['contact.html'] = page({ root: '', path: 'contact.html', title: `Contact – ${site.name}${brand}`, desc: `Contact ${site.name}.`, current: 'contact', body: doc('Contact', `
<p>Questions, bug reports, game ideas or business enquiries are all welcome.</p>
<p><b>Email:</b> <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>
<p>When you report a bug, please include the game name, your device and browser, and what happened. A screenshot helps a lot.</p>`, false) });
out['privacy.html'] = page({ root: '', path: 'privacy.html', title: `Privacy Policy – ${site.name}${brand}`, desc: `Privacy Policy of ${site.name}.`, body: doc('Privacy Policy', `
<p class="upd">Last updated: 31 December 2026</p>
<p>This Privacy Policy explains what information is collected when you visit ${esc(site.name)} (the "Site") and play the games on it, and how it is used. The Site is run by ${esc(site.owner)} (${esc(site.country)}). Contact: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>.</p>
<h2>Information you give</h2>
<p>The games do not require an account. In multiplayer games you choose a nickname, which is shown to the other players in your room. Do not use your real full name or other personal details as a nickname. If a game offers an optional account, the username and game progress you choose are stored on that game's server.</p>
<p>Jhapad Jatra stores guest progress on its game server. A recovery code saved in the browser lets you restore it. Keep the code private. Linking it to your signed-in account retires the guest code. The game records activity such as session duration, mode, rival and country when available. If you post your score, your nickname and qualifying score can appear on the leaderboards. The creator can message leading players in the game. Replies and badges are stored with the account.</p>
<h2>Information collected automatically</h2>
<p>Like most websites, the hosting providers of the Site and of the game servers may record technical data such as IP address, browser type and the pages requested, in order to deliver the pages and keep the service secure. The games store small amounts of data in your browser (local storage), such as your settings, progress and the room you joined, so that a refresh does not lose your game. You can clear this in your browser settings.</p>
<h2>Advertising and cookies</h2>
<p>The Site uses, or may use, Google AdSense to show ads. Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. Google's use of advertising cookies enables it and its partners to serve ads to you based on your visits to this Site and/or other sites on the Internet.</p>
<p>You may opt out of personalised advertising by visiting <a href="https://www.google.com/settings/ads" rel="noopener" target="_blank">Google Ads Settings</a>. You can also opt out of some third-party vendors' use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/" rel="noopener" target="_blank">www.aboutads.info</a>. To learn how Google uses information from sites that use its services, see <a href="https://policies.google.com/technologies/partner-sites" rel="noopener" target="_blank">How Google uses information from sites or apps that use our services</a>.</p>
<p>Visitors in the European Economic Area, the United Kingdom and Switzerland are asked for consent before personalised ads are shown, through a consent message.</p>
<h2>Children</h2>
<p>The Site is meant for a general audience. It is not directed at children under 13, and it does not knowingly collect personal information from them. If you believe a child has given personal information, contact us and it will be deleted.</p>
<h2>Third-party links and game servers</h2>
<p>Each game runs on its own game server and may open in a frame on this Site. Links to other websites are covered by those websites' own privacy policies.</p>
<h2>Changes</h2>
<p>This policy may be updated from time to time. The date at the top shows the latest version.</p>`) });
out['terms.html'] = page({ root: '', path: 'terms.html', title: `Terms of Use – ${site.name}${brand}`, desc: `Terms of Use of ${site.name}.`, body: doc('Terms of Use', `
<p class="upd">Last updated: ${updated}</p>
<p>By using ${esc(site.name)} you agree to these terms.</p>
<h2>Playing the games</h2><p>The games are free to play for personal, non-commercial use. They are provided "as is", without warranties. Game servers can be offline or restart, and progress or rooms may be lost.</p>
<h2>Fair play</h2><p>Do not cheat, attack the servers, or use offensive nicknames. Players who break these rules may be removed from games.</p>
<h2>Content</h2><p>The games, artwork and text on this Site belong to ${esc(site.owner)} unless stated otherwise. Do not copy or re-upload the games elsewhere without permission.</p>
<h2>Contact</h2><p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>`) });
out['404.html'] = page({ root: new URL(base).pathname, path: '404.html', title: `Page not found – ${site.name}${brand}`, desc: 'Page not found.', body: doc('Page not found', `<p>That page does not exist. <a href="${base}">Go to all games</a>.</p>`, false) });

// ---------- guides ----------
out['guides/index.html'] = page({ root: '../', path: 'guides/', title: `Game guides and tips – ${site.name}${brand}`, desc: `Guides, tips and how-tos for ${games.map((g) => g.title).join(' and ')}.`, current: 'guides', scene: false,
  body: `<section class="doc wrap" style="max-width:1100px"><h1>Guides and tips</h1><p style="color:var(--mut);max-width:640px">Learn the controls, scoring and strategies for every game on ${esc(site.name)}, and how to set up a game night with friends.</p><div class="glist" style="margin-top:26px">${guides.map((d) => guideCard(d, '../')).join('')}</div></section>` });
for (const d of guides) {
  const g = gameOf(d), root = '../', half = Math.ceil(d.body.length / 2);
  const others = guides.filter((x) => x.slug !== d.slug).slice(0, 3);
  out[`guides/${d.slug}.html`] = page({ root, path: `guides/${d.slug}.html`, title: `${d.title} – ${site.name}${brand}`, desc: d.desc, image: g?.og, current: 'guides',
    jsonld: { '@context': 'https://schema.org', '@type': 'Article', headline: d.title, description: d.desc, datePublished: d.date, dateModified: d.date, author: { '@type': 'Person', name: site.owner }, publisher: { '@type': 'Organization', name: site.name }, image: g ? base + 'assets/img/' + g.og : undefined, mainEntityOfPage: base + `guides/${d.slug}.html` },
    body: `<article class="doc wrap" style="--acc:${g?.accent || 'var(--b)'}">
<p class="crumbs"><a href="${root || './'}">Home</a> › <a href="${root}guides/">Guides</a></p>
<span class="genre">${esc(g?.title || 'Guide')}</span><h1>${esc(d.title)}</h1>
<p class="upd">By ${esc(site.owner)} · ${fmtDate(d.date)} · ${d.read} min read</p>
${d.body.slice(0, half).map(block).join('')}
${adUnit('article')}
${d.body.slice(half).map(block).join('')}
${g ? `<div class="cta-box"><div><b>Ready to play ${esc(g.title)}?</b><br><span>${esc(g.short)}</span></div><a class="btn" href="${root}games/${g.slug}/">▶ Play ${esc(g.title)}</a></div>` : ''}
${others.length ? `<h2>More guides</h2><ul>${others.map((o) => `<li><a href="${o.slug}.html">${esc(o.title)}</a></li>`).join('')}</ul>` : ''}
${adUnit('multiplex')}
</article>` });
}

// ---------- faq ----------
const faqs = [
  ['Are the games free?', `Yes. Every game on ${site.name} is free to play in your browser. There is nothing to buy.`],
  ['Do I need to download or install anything?', 'No. The games run in your web browser on a phone, tablet or computer. Chrome, Edge, Firefox and Safari all work.'],
  ['Do I need an account?', 'No account is needed to start playing. In multiplayer games you only type a nickname.'],
  ['How do I play with friends?', 'For Stickman: Blitzknuckle, choose 2 Players and use two controllers or share the keyboard. For Sinking Island, choose New game and set the number of human players sharing your device. For online play, open a game such as QuizRush, create a room and send the room code to your friends. They open the same game on their own device, type the code and join your room.'],
  ['How many people can play together?', 'QuizRush rooms hold up to 12 players. ACHOTA DRIVES online races hold up to 5 players, and you can also race against AI rivals.'],
  ['Why does a game take a while to load the first time?', 'The game servers go to sleep when nobody is playing. The first player wakes them up, which can take up to a minute. After that the game loads quickly.'],
  ['Can I play on my phone?', 'Yes. ACHOTA DRIVES shows on-screen buttons on phones and tablets, and QuizRush works with taps. For racing, turn your phone sideways.'],
  ['Why are there ads?', 'Ads help pay for the game servers and the time it takes to make new games, so the games can stay free. Ads are kept outside the game area.'],
  ['I found a bug or have an idea for a game. How do I tell you?', `Send an email to ${site.email}. Please include the game name, your device and browser, and what happened.`],
];
out['faq.html'] = page({ root: '', path: 'faq.html', title: `FAQ – ${site.name}${brand}`, desc: `Answers to common questions about ${site.name}: playing with friends, devices, loading and more.`,
  jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  body: doc('Frequently asked questions', faqs.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('') + `<p style="margin-top:28px">Still have a question? <a href="contact.html">Contact us</a>.</p>`) });

// ---------- extras ----------
out['ads.txt'] = client ? `google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n` : '# Add your AdSense line here once approved, e.g.\n# google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n';
out['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${new URL(base).origin}/sitemap.xml\n`;
const urls = ['', ...games.map((g) => `games/${g.slug}/`), 'guides/', ...guides.map((d) => `guides/${d.slug}.html`), 'faq.html', 'about.html', 'contact.html', 'privacy.html', 'terms.html'];
out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
out['.nojekyll'] = '';
out['favicon.svg'] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffcc4d"/><stop offset="1" stop-color="#ff5fa2"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><path d="M25 18l22 14-22 14z" fill="#1a0f2e"/></svg>\n`;

// Files that must stay at the top of the domain.
const TOP = ['ads.txt', 'robots.txt', 'sitemap.xml', '.nojekyll', 'favicon.svg', '404.html'];
for (const d of ['games', 'guides']) { if (existsSync(OUT + d)) rmSync(OUT + d, { recursive: true }); if (existsSync(d)) rmSync(d, { recursive: true }); }
const write = (p, c) => { const d = p.split('/').slice(0, -1).join('/'); if (d) mkdirSync(d, { recursive: true }); writeFileSync(p, c); };
for (const [p, c] of Object.entries(out)) write(TOP.includes(p) ? p : OUT + p, c);
if (OUT) write(OUT + 'favicon.svg', out['favicon.svg']);

// Redirects from the old top-level addresses (chris2pr.com/, /games/x/, /about.html ...) to the new folder.
const stub = (to) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(site.name)}</title><link rel="canonical" href="${esc(to)}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"><script>location.replace(${JSON.stringify(to)}+location.search+location.hash)</script></head><body><p><a href="${esc(to)}">${esc(site.name)}</a></p></body></html>\n`;
if (OUT) {
  const oldPaths = { 'index.html': '', 'about.html': 'about.html', 'contact.html': 'contact.html', 'faq.html': 'faq.html', 'privacy.html': 'privacy.html', 'terms.html': 'terms.html', 'guides/index.html': 'guides/' };
  for (const g of games) oldPaths[`games/${g.slug}/index.html`] = `games/${g.slug}/`;
  for (const d of guides) oldPaths[`guides/${d.slug}.html`] = `guides/${d.slug}.html`;
  for (const [from, to] of Object.entries(oldPaths)) write(from, stub(base + to));
}
console.log('Built', Object.keys(out).length, 'files for', games.length, 'games.');
