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

// Small line icons for the side menu.
const ICO = {
  home: 'M3 11l9-8 9 8M5.5 9.5V20h13V9.5', trending: 'M3 17l6-6 4 4 8-9M15 6h6v6', new: 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z',
  multi: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 010 6.3M18 14.5c2.3.7 3.5 2.7 3.5 5.5', genres: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  about: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v5.5M12 7.5v.1', faq: 'M21 12a8.5 8.5 0 01-12.5 7.5L4 21l1.5-4.5A8.5 8.5 0 1121 12zM9.8 9.8c0-3 4.7-2.8 4.7 0 0 1.8-2.3 1.900-2.3 3.7M12.200 16v.1', contact: 'M3 6h18v13H3zM3.5 7l8.5 6.5L20.5 7',
};
const ico = (n) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICO[n]}"/></svg>`;
const PLAY = '<svg viewBox="0 0 24 24" width="50" height="50" aria-hidden="true"><path d="M8 5l11 7-11 7z" fill="#12275a" stroke="#12275a" stroke-width="3" stroke-linejoin="round"/></svg>';

function page({ root, path, title, desc, image, body, current, jsonld, ads = true }) {
  const canonical = base + path;
  const og = image ? base + 'assets/img/' + image : base + 'assets/img/' + games[0].og;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="claude:search" content="A sky blue website of free browser games to play with friends. Visitors pick a game by its logo and name, press Play to start it in the page, and read its controls, tips and guide below. It has search, genres and a contact form. Similar to an HTML5 game portal or arcade site.">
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
<meta name="theme-color" content="#27b0ff">
<script>document.documentElement.classList.add("js")</script>
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/css/site.css?v=${ver('assets/css/site.css')}">
${client ? `<meta name="google-adsense-account" content="${esc(client)}">${ads ? `
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(client)}" crossorigin="anonymous"></script>` : ''}` : '<!-- AdSense: set "client" in content/site.json and run node build.mjs -->'}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="tbar">
<button class="menu" type="button" id="menu" aria-label="Open menu" aria-controls="side" aria-expanded="false"><span></span><span></span><span></span></button>
<a class="logo" href="${root || './'}"><img src="${root}assets/img/logo.svg" alt="${esc(site.name)}" width="356" height="46"></a>
<form class="tsearch" action="${root || './'}" method="get" role="search"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><input type="search" name="q" id="gq" placeholder="Search games by name or genre" aria-label="Search games by name or genre" autocomplete="off" enterkeyhint="search"><button type="button" class="clr" id="gclr" aria-label="Clear search" hidden>✕</button></form>
</div></header>
<div class="shell">
<aside class="sidenav" id="side" aria-label="Games menu"><nav>
<a href="${root || './'}" data-home data-view="home"${current === 'games' && !path ? ' aria-current="page"' : ''}>${ico('home')}Home</a>
<a data-view="trending" href="${root || './'}?view=trending">${ico('trending')}Trending</a>
<a data-view="new" href="${root || './'}?view=new">${ico('new')}New games</a>
<a data-view="multi" href="${root || './'}?view=multi">${ico('multi')}Multiplayer</a>
<details class="genre-fold" id="genres"><summary>${ico('genres')}Genres</summary>
${genres.map(([n, c]) => `<a href="${genreUrl(n, root)}" data-genre-link="${esc(n)}">${esc(n)}<small>${c}</small></a>`).join('\n')}
</details>
<hr>
<a href="${root}about.html"${current === 'about' ? ' aria-current="page"' : ''}>${ico('about')}About</a>
<a href="${root}faq.html"${current === 'faq' ? ' aria-current="page"' : ''}>${ico('faq')}FAQ</a>
<a href="${root}contact.html"${current === 'contact' ? ' aria-current="page"' : ''}>${ico('contact')}Contact</a>
</nav></aside>
<div class="scrim" id="scrim" hidden></div>
<div class="content">
<main id="main">
${body}
</main>
</div></div>
<footer class="foot"><div class="wrap">
<div><img src="${root}assets/img/logo.svg" alt="${esc(site.name)}" width="325" height="42" loading="lazy"><p>© ${year} ${esc(site.name)}. Games made by ${esc(site.owner)}.</p></div>
<nav aria-label="Footer"><a href="${root || './'}">All games</a><a href="${root}about.html">About</a><a href="${root}faq.html">FAQ</a><a href="${root}contact.html">Contact</a><a href="${root}privacy.html">Privacy Policy</a><a href="${root}terms.html">Terms of Use</a></nav>
</div></footer>
<script src="${root}assets/js/insights.js?v=${ver('assets/js/insights.js')}" defer></script>
<script src="${root}assets/js/site.js?v=${ver('assets/js/site.js')}" defer></script>
</body>
</html>
`;
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
// New entries get a stable upload instant. A date is the fallback for migrated games.
const uploaded = g => Date.parse(g.uploadedAt || g.added);
let changed=false;
for(const g of games) {
  if(!g.uploadedAt) {
    g.uploadedAt = g.added && (g.added.includes('T') || Date.parse(g.added) < Date.now()-86400000) ? new Date(g.added).toISOString() : new Date().toISOString();
    g.added ||= g.uploadedAt.slice(0,10);
    changed=true;
  }
  if (!Number.isFinite(uploaded(g))) throw Error('Missing upload time: '+g.slug)
}
if(changed) writeFileSync('content/games.json',JSON.stringify(games,null,2)+'\n')
const byNew = games.slice().reverse().sort((a,b)=>uploaded(b)-uploaded(a));
const genres = [...games.reduce((m, g) => m.set(g.genre, (m.get(g.genre) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const genreUrl = (genre, root) => `${root || './'}?genre=${encodeURIComponent(genre)}#games`;
// Square logo of a game. New games without a logo file use their poster, cropped.
const logoOf = (g, root) => g.logo ? `${root}assets/img/icons/${g.logo}` : `${root}assets/img/${g.thumb || g.cover}`;

// Game card: logo and name only. The data-* values drive search, sorting and the menu.
const card = (g, root) => `<a class="gtile gcard2" data-slug="${g.slug}" data-upload="${uploaded(g)}" data-multi="${g.tags.includes('Multiplayer')}" href="${root}games/${g.slug}/" data-name="${esc(norm(g.title))}" data-genre="${esc(g.genre)}" data-find="${esc(norm([g.title, g.genre, ...g.tags].join(' ')))}" data-order="${byNew.indexOf(g)}"><span class="rank" hidden></span><img src="${logoOf(g, root)}" alt="" width="400" height="400"><span class="gname">${esc(g.title)}</span></a>`;
const tile = (g, root) => `<a class="gtile" href="${root}games/${g.slug}/"><img src="${logoOf(g, root)}" alt="" width="400" height="400" loading="lazy"><span class="gname">${esc(g.title)}</span></a>`;

// ---------- guides helpers ----------
const guidesOf = (g) => guides.filter((d) => d.game === g.slug);
const block = ([t, v]) => t === 'h2' ? `<h3>${esc(v)}</h3>` : t === 'ul' ? `<ul>${v.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p>${esc(v)}</p>`;

// ---------- home ----------

const home = `<div class="wrap home">
<section class="intro"><h1>Free games to play with friends</h1><p>No download and no sign-up, on a phone or computer.</p></section>
<nav class="browse" aria-label="Game collections"><a href="./" data-view="home" aria-current="page">Home</a><a href="?view=trending" data-view="trending">Trending</a><a href="?view=new" data-view="new">New games</a><a href="?view=multi" data-view="multi">Multiplayer</a></nav>
<section id="games" aria-labelledby="games-h">
<div class="shead"><h2 id="games-h">All games</h2><span id="period" class="count"></span><span class="rctl"><span class="count" id="gcount" aria-live="polite">${games.length} games</span><button type="button" class="linkish" id="gback" hidden>Show all games</button>
<label class="sort"><span>Sort</span><select id="gsort" aria-label="Sort games"><option value="new">Newest first</option><option value="trend">Trending first</option><option value="az">Name A–Z</option></select></label></span>
</div>
<div class="games" id="ggrid">${byNew.map((g) => card(g, '')).join('\n')}
</div>
<div class="empty" id="gempty" hidden><p id="gemptyq"></p><button type="button" class="btn ghost" id="greset">Show all games</button></div>
</section>
${adUnit('top')}
<section class="panel sec2" aria-labelledby="what-h"><h2 id="what-h">What you can play</h2>
<ul class="about-games">${byNew.map((g) => `<li><img src="${logoOf(g, '')}" alt="" width="56" height="56" loading="lazy"><div><a href="games/${g.slug}/">${esc(g.title)}</a><p>${esc(g.short)}</p></div></li>`).join('')}</ul>
</section>
<section class="panel" aria-labelledby="how-h"><h2 id="how-h">How to play with friends</h2>
<div class="cols"><ul class="list">
<li>Open a game and press Play. Every game runs in your browser, so there is nothing to install.</li>
<li>In online games, one player creates a room and shares the room code. Friends type the code on their own phone or computer to join.</li>
<li>Sharing one device? Play Stickman: Blitzknuckle side by side, or take turns in Sinking Island, Chess and Doodlemat.</li>
<li>No friends online? Most games have a solo or bot mode, so you can practise first.</li></ul>
<div><p>${esc(site.name)} is a small home for games made by ${esc(site.owner)}, a self-taught game developer from ${esc(site.country)}. Every game page has the controls, tips, screenshots and a full guide under the game.</p>
<a class="btn ghost" href="about.html">About the creator</a></div></div>
</section>
${adUnit('bottom')}
</div>`;

const out = {};
out['index.html'] = page({
  root: '', path: '', title: `${site.name} – Free browser games to play with friends${brand}`, desc: site.description, body: home, current: 'games',
  jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, alternateName: ['chris2pr', 'Fun Games With Friends'], url: base, description: site.description },
});

// ---------- game pages ----------
for (const g of games) {
  const root = '../../';
  const others = games.filter((o) => o.slug !== g.slug);
  const tall = g.orientation !== 'landscape';
  const gds = guidesOf(g);
  const half = (d) => Math.ceil(d.body.length / 2);
  const body = `<div class="wrap">
<p class="crumbs"><a href="${root}">Home</a> › <a href="${genreUrl(g.genre, root)}">${esc(g.genre)}</a> › ${esc(g.title)}</p>
<div class="gh"><img src="${logoOf(g, root)}" alt="" width="92" height="92"><div><h1>${esc(g.title)}</h1><p>${esc(g.short)}</p></div></div>
<div class="layout"><div>
<div class="player${tall ? ' tall' : ''}" id="player" data-src="${esc(g.playUrl)}" data-title="${esc(g.title)}">
<button class="start" type="button" aria-label="Play ${esc(g.title)}"><img src="${root}assets/img/${g.cover}" alt="" width="1280" height="720"><span class="in"><span class="playbig" aria-hidden="true">${PLAY}</span><strong>Play ${esc(g.title)}</strong></span></button>
</div>
<div class="bar"><span id="status" role="status">Press Play to start. The first load can take up to a minute.</span>
<span class="acts"><button class="btn ghost" id="fullscreen" type="button">Fullscreen</button><a class="btn ghost" href="${esc(g.playUrl)}" target="_blank" rel="noopener">Open in new tab</a></span></div>
<nav class="jump" aria-label="On this page"><a href="#about-h">About</a><a href="#ctrl-h">Controls</a><a href="#tips-h">Tips</a>${gds.length ? `<a href="#${gds[0].slug}">Guide</a>` : ''}<a href="#shots-h">Screenshots</a></nav>
<section class="panel" aria-labelledby="about-h"><h2 id="about-h">About ${esc(g.title)}</h2>${g.description.map((p) => `<p>${esc(p)}</p>`).join('')}</section>
${adUnit('bottom')}
<div class="pair">
<section class="panel" aria-labelledby="ctrl-h"><h2 id="ctrl-h">Controls</h2><table class="keys"><tbody>${g.controls.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</tbody></table></section>
<section class="panel" aria-labelledby="feat-h"><h2 id="feat-h">Features</h2><ul class="list">${g.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></section>
</div>
<section class="panel" aria-labelledby="tips-h"><h2 id="tips-h">Quick tips</h2><ul class="list">${g.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
${gds.map((d) => `<article class="panel guide" id="${d.slug}"><h2>${esc(d.title)}</h2>
<p class="upd">Guide by ${esc(site.owner)}, ${fmtDate(d.date)}. ${d.read} min read.</p>
${d.body.slice(0, half(d)).map(block).join('')}
${adUnit('article')}
${d.body.slice(half(d)).map(block).join('')}</article>`).join('\n')}
<section class="panel" aria-labelledby="shots-h"><h2 id="shots-h">Screenshots</h2><div class="shots">${g.screenshots.map(([s, c]) => `<figure><img src="${root}assets/img/${s}" alt="${esc(g.title)}: ${esc(c)}" width="1280" height="720" loading="lazy"><figcaption>${esc(c)}</figcaption></figure>`).join('')}</div></section>
${adUnit('multiplex')}
</div>
<aside class="side" aria-labelledby="more-h"><h2 id="more-h">More games</h2>
<div class="games">${others.map((o) => tile(o, root)).join('\n')}</div>
</aside>
</div></div>`;
  out[`games/${g.slug}/index.html`] = page({
    root, path: `games/${g.slug}/`, title: `${g.title} – ${site.name}${brand}`, desc: `${g.short} Play ${g.title} free in your browser on ${site.name}.`, image: g.og, body, current: 'games',
    jsonld: { '@context': 'https://schema.org', '@type': 'VideoGame', name: g.title, description: g.short, genre: g.genre, url: base + `games/${g.slug}/`, image: base + 'assets/img/' + g.og, playMode: 'MultiPlayer', gamePlatform: 'Web browser', applicationCategory: 'Game', operatingSystem: 'Any', author: { '@type': 'Person', name: site.owner }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
  });
}

// ---------- text pages ----------
const doc = (h, inner, ads = true, cls = '') => `<article class="doc wrap${cls}"><div class="sheet"><h1>${h}</h1>${inner}</div>${ads ? adUnit('bottom') : ''}</article>`; // no ads on error/contact pages
const updated = '3 January 2027';
out['about.html'] = page({ root: '', path: 'about.html', title: `About – ${site.name}${brand}`, desc: `About ${site.name} and its creator ${site.owner}.`, current: 'about', body: doc('About', `
<p>${esc(site.name)} is a home for free browser games made by <b>${esc(site.owner)}</b>, a self-taught game and web developer from ${esc(site.country)}.</p>
<p>The idea is simple: games you can open in a browser and play with your friends straight away. No downloads, no installs and no accounts needed to start. Play Stickman: Blitzknuckle or Sinking Island on one shared screen or use room codes in online games to play on separate devices.</p>
<h2>The games</h2><ul>${games.map((g) => `<li><a href="games/${g.slug}/">${esc(g.title)}</a>: ${esc(g.short)}</li>`).join('')}</ul>
<p>New games are added as they are made. Have an idea for a game, or found a bug? <a href="contact.html">Get in touch</a>.</p>
<h2>How the site is funded</h2><p>The games are free to play. The site may show ads to cover server costs and support new games. Ads are kept outside the game area so they do not get in the way of playing.</p>`) });
const REASONS = ['Bug in a game', 'Idea for a game', 'Work with me', 'Advertising', 'Privacy', 'Something else'];
out['contact.html'] = page({ root: '', path: 'contact.html', title: `Contact – ${site.name}${brand}`, desc: `Report a bug, suggest a game or ask about working together. Contact ${site.name} with the form or by email.`, current: 'contact', ads: false, body: doc('Contact', `
<p>Found a bug, have an idea for a game, or want to work together? Fill in the form or write to me directly.</p>
<div class="contact">
<form class="cform" id="cform" novalidate data-to="${esc(site.email)}" data-site="${esc(site.name)}"${site.contactEndpoint ? ` data-endpoint="${esc(site.contactEndpoint)}"` : ''}>
<div class="field"><label for="c-name">Your name</label><input id="c-name" name="name" autocomplete="name" maxlength="80" required></div>
<div class="field"><label for="c-email">Your email</label><input id="c-email" name="email" type="email" autocomplete="email" maxlength="120" required></div>
<div class="field"><label for="c-reason">What is it about?</label><select id="c-reason" name="reason">${REASONS.map((r) => `<option>${r}</option>`).join('')}</select></div>
<div class="field"><label for="c-game">Which game? <span>(optional)</span></label><select id="c-game" name="game"><option value="">No game in particular</option>${games.map((g) => `<option>${esc(g.title)}</option>`).join('')}</select></div>
<div class="field full"><label for="c-msg">Your message</label><textarea id="c-msg" name="message" maxlength="1500" required aria-describedby="c-hint"></textarea></div>
<p class="note full" id="c-hint">For a bug, say which device and browser you use and what happened.</p>
<div class="send full">${site.contactEndpoint ? `<button class="btn" type="submit" id="c-send">Send message</button>` : `<a class="btn" id="c-send" href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=${encodeURIComponent(site.email)}" target="_blank" rel="noopener">Send with Gmail</a><a class="btn ghost" id="c-mail" href="mailto:${esc(site.email)}">Use another email app</a>`}</div>
<p class="note full" id="c-status" role="status">${site.contactEndpoint ? '' : 'Gmail opens with your message filled in. Press Send there to finish.'}</p>
</form>
<div class="direct"><h2>Email</h2><p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p><p class="note"><button class="linkish" type="button" id="c-copy" data-copy="${esc(site.email)}">Copy email address</button></p><h2>Before you write</h2><p class="note">The <a href="faq.html">FAQ</a> covers room codes, slow loading and playing on a phone.</p></div>
</div>`, false, ' wide') });
out['privacy.html'] = page({ root: '', path: 'privacy.html', title: `Privacy Policy – ${site.name}${brand}`, desc: `Privacy Policy of ${site.name}.`, ads: false, body: doc('Privacy Policy', `
<p class="upd">Last updated: ${updated}</p>
<p>This Privacy Policy explains what information is collected when you visit ${esc(site.name)} (the "Site") and play the games on it, and how it is used. The Site is run by ${esc(site.owner)} (${esc(site.country)}). Contact: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>.</p>
<h2>Information you give</h2>
<p>The games do not require an account. In multiplayer games you choose a nickname, which is shown to the other players in your room. Do not use your real full name or other personal details as a nickname. If a game offers an optional account, the username and game progress you choose are stored on that game's server.</p>
<p>If you use the contact form, your name, email address and message are ${site.contactEndpoint ? 'sent to us through a form service' : 'put into an email that you send from your own email account'}. We use them only to answer you. The Site does not store them.</p>
<h2>Information collected automatically</h2>
<p>Like most websites, the hosting providers of the Site and of the game servers may record technical data such as IP address, browser type and the pages requested, in order to deliver the pages and keep the service secure. The games store small amounts of data in your browser (local storage), such as your settings, progress and the room you joined, so that a refresh does not lose your game. You can clear this in your browser settings.</p>
<h2>Optional game statistics</h2>
<p>If you choose Allow stats, we use a random browser ID and a preference cookie for 30 days across chris2pr.com and its game subdomains. We count pages, launch clicks, play sessions, visible playtime, times of visits, device category, referral category and approximate country. The analytics service uses the network address for country estimation and traffic limits but does not store it in the activity table. We do not include player names, chats, room codes or search text in these events. Our analytics runs on Render in Singapore. Records are kept for up to 30 days. You can decline without losing game features or change your choice below. Global Privacy Control and Do Not Track disable optional analytics.</p>
<button class="btn ghost" type="button" data-analytics-settings>Change analytics choice</button>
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
out['terms.html'] = page({ root: '', path: 'terms.html', title: `Terms of Use – ${site.name}${brand}`, desc: `Terms of Use of ${site.name}.`, ads: false, body: doc('Terms of Use', `
<p class="upd">Last updated: ${updated}</p>
<p>By using ${esc(site.name)} you agree to these terms.</p>
<h2>Playing the games</h2><p>The games are free to play for personal, non-commercial use. They are provided "as is", without warranties. Game servers can be offline or restart, and progress or rooms may be lost.</p>
<h2>Fair play</h2><p>Do not cheat, attack the servers, or use offensive nicknames. Players who break these rules may be removed from games.</p>
<h2>Content</h2><p>The games, artwork and text on this Site belong to ${esc(site.owner)} unless stated otherwise. Do not copy or re-upload the games elsewhere without permission.</p>
<h2>Contact</h2><p><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>`) });
out['404.html'] = page({ root: new URL(base).pathname, path: '404.html', title: `Page not found – ${site.name}${brand}`, desc: 'Page not found.', ads: false, body: doc('Page not found', `<p>That page does not exist. <a href="${base}">Go to all games</a>.</p>`, false) });

// ---------- faq ----------
const faqs = [
  ['Are the games free?', `Yes. Every game on ${site.name} is free to play in your browser. There is nothing to buy.`],
  ['Do I need to download or install anything?', 'No. The games run in your web browser on a phone, tablet or computer. Chrome, Edge, Firefox and Safari all work.'],
  ['Do I need an account?', 'No account is needed to start playing. In multiplayer games you only type a nickname.'],
  ['How do I play with friends?', 'For Stickman: Blitzknuckle, choose 2 Players and use two controllers or share the keyboard. For Sinking Island, choose New game and set the number of human players sharing your device. For online play, open a game such as QuizRush, create a room and send the room code to your friends. They open the same game on their own device, type the code and join your room.'],
  ['How many people can play together?', 'QuizRush rooms hold up to 12 players. ACHOTA DRIVES online races hold up to 6 players, Doodlemat rooms up to 20 and Flashlight Hide & Seek rooms up to 24. You can also play most games alone against bots.'],
  ['Why does a game take a while to load the first time?', 'The game servers go to sleep when nobody is playing. The first player wakes them up, which can take up to a minute. After that the game loads quickly.'],
  ['Can I play on my phone?', 'Yes. ACHOTA DRIVES shows on-screen buttons on phones and tablets, and QuizRush works with taps. For racing, turn your phone sideways.'],
  ['Why are there ads?', 'Ads help pay for the game servers and the time it takes to make new games, so the games can stay free. Ads are kept outside the game area.'],
  ['Where are the game guides?', 'Every game has its own guide. Open the game and scroll down past the controls and tips, or press Guide under the game.'],
  ['I found a bug or have an idea for a game. How do I tell you?', `Use the form on the Contact page, or send an email to ${site.email}. Please include the game name, your device and browser, and what happened.`],
];
out['faq.html'] = page({ root: '', path: 'faq.html', title: `FAQ – ${site.name}${brand}`, desc: `Answers to common questions about ${site.name}: playing with friends, devices, loading and more.`, current: 'faq',
  jsonld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  body: doc('Frequently asked questions', faqs.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('') + `<p style="margin-top:28px">Still have a question? <a href="contact.html">Contact us</a>.</p>`) });

// ---------- extras ----------
out['ads.txt'] = client ? `google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n` : '# Add your AdSense line here once approved, e.g.\n# google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n';
out['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${new URL(base).origin}/sitemap.xml\n`;
const urls = ['', ...games.map((g) => `games/${g.slug}/`), 'faq.html', 'about.html', 'contact.html', 'privacy.html', 'terms.html'];
out['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`;
out['.nojekyll'] = '';
out['favicon.svg'] = readFileSync(OUT + 'assets/img/logo-icon.svg', 'utf8');

// Files that must stay at the top of the domain.
const TOP = ['ads.txt', 'robots.txt', 'sitemap.xml', '.nojekyll', 'favicon.svg', '404.html'];
for (const d of ['games', 'guides']) { if (existsSync(OUT + d)) rmSync(OUT + d, { recursive: true }); if (existsSync(d)) rmSync(d, { recursive: true }); }
const write = (p, c) => { const d = p.split('/').slice(0, -1).join('/'); if (d) mkdirSync(d, { recursive: true }); writeFileSync(p, c); };
for (const [p, c] of Object.entries(out)) write(TOP.includes(p) ? p : OUT + p, c);
if (OUT) write(OUT + 'favicon.svg', out['favicon.svg']);

// Redirects from the old top-level addresses (chris2pr.com/, /games/x/, /about.html ...) to the new folder.
const stub = (to) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(site.name)}</title><link rel="canonical" href="${esc(to.split('#')[0])}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"><script>location.replace(${JSON.stringify(to)}${to.includes('#') ? '' : '+location.search+location.hash'})</script></head><body><p><a href="${esc(to)}">${esc(site.name)}</a></p></body></html>\n`;
if (OUT) {
  const oldPaths = { 'index.html': '', 'about.html': 'about.html', 'contact.html': 'contact.html', 'faq.html': 'faq.html', 'privacy.html': 'privacy.html', 'terms.html': 'terms.html', 'guides/index.html': '' };
  for (const g of games) oldPaths[`games/${g.slug}/index.html`] = `games/${g.slug}/`;
  // Guides now live on their game's page. The old guide addresses jump to them.
  const moved = { 'guides/index.html': '' };
  for (const d of guides) moved[`guides/${d.slug}.html`] = `games/${d.game}/#${d.slug}`;
  for (const [from, to] of Object.entries(moved)) write(OUT + from, stub(base + to));
  Object.assign(oldPaths, moved);
  for (const [from, to] of Object.entries(oldPaths)) write(from, stub(base + to));
}
console.log('Built', Object.keys(out).length, 'files for', games.length, 'games.');
