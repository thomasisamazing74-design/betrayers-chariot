/* Betrayer's Road: the offline service worker for the Home Screen app.
 * Registered by ui.js only when the page is top-level on https (or localhost), never inside the claude.ai
 * artifact frame. It is loaded through ../sw.js (a one-line shim at the game's root), because a worker's scope
 * can only cover its own folder and below, and this one must cover index.html.
 *
 *  - the game's own files: cache-first from a versioned cache, filled on install; bump VERSION whenever the game
 *    changes so phones fetch the new files (the old cache is deleted on activate). On localhost it is
 *    network-first instead, so editing the game while it is served locally is never hidden by the cache;
 *  - Google Fonts: the stylesheet index.html links (FONT_CSS) and its Latin font files are fetched on install as
 *    well, so the first cold start offline already has them; every other font request is cached the first time it
 *    is made, and all of them are cache-first from then on (the font URLs are versioned by Google, so they never
 *    change under a cached copy). Opaque responses are kept for the stylesheet only (a font file must be CORS).
 *    Offline with nothing cached: an empty stylesheet or no font; the game's CSS falls back to system fonts;
 *  - updates: a new deploy changes this file (VERSION), so the browser installs the new worker, which takes over at
 *    once (skipWaiting + clients.claim) and drops the old cache; ui.js reloads into the new version only on the
 *    title screen, never during a run;
 *  - anything else (other hosts) is left to the network.
 */
'use strict';
const VERSION = 'chariot-2026-12-26-1f1c9742';
const GAME_CACHE = VERSION + '-game';
const FONT_CACHE = 'chariot-fonts-v2';
// must match index.html's <link rel="stylesheet"> exactly (test/qa_app_native.js checks it)
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;700;800&family=Cinzel:wght@500;700;900&family=Lilita+One&display=swap';
const FILES = [
  './',
  'index.html',
  'js/rivals_underworld.js',
  'js/rivals_ocean.js',
  'js/rivals_olympus.js',
  'js/data.js',
  'js/cam.js',
  'js/art_world.js',
  'js/art_chars.js',
  'js/art_fx.js',
  'js/art_road.js',
  'js/art_rivals_underworld.js',
  'js/art_rivals_ocean.js',
  'js/art_rivals_olympus.js',
  'js/audio.js',
  'js/weapons.js',
  'js/foes.js',
  'js/fight_underworld.js',
  'js/fight_ocean.js',
  'js/fight_olympus.js',
  'js/core.js',
  'js/gacha.js',
  'js/road.js',
  'js/deeds.js',
  'js/ui.js',
  'app/manifest.webmanifest',
  'app/icon-180.png',
  'app/icon-192.png',
  'app/icon-512.png',
  'app/icon-512-maskable.png',
];
const scopeUrl = () => (self.registration && self.registration.scope) || new URL('./', self.location).href;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname);
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(GAME_CACHE);
    const base = scopeUrl();
    // one by one, so one missing file never stops the rest from being kept
    await Promise.all(FILES.map(async (f) => {
      try {
        const url = new URL(f, base).href;
        const res = await fetch(url, { cache: 'no-cache' });
        if (res && res.ok) await cache.put(url, res);
      } catch (e) { /* offline during install: the files are cached as they are used */ }
    }).concat([precacheFonts()]));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.indexOf('chariot-') === 0 && k !== GAME_CACHE && k !== FONT_CACHE).map((k) => caches.delete(k)));
    } catch (e) { /* ignore */ }
    await self.clients.claim();
  })());
});

/** The fonts stylesheet and the Latin font files it names (the game's text is all Latin), into FONT_CACHE. */
async function precacheFonts() {
  try {
    const cache = await caches.open(FONT_CACHE);
    let css = await cache.match(FONT_CSS);
    if (!css) {
      const res = await fetch(FONT_CSS, { mode: 'cors', credentials: 'omit' });
      if (!res || !res.ok) return;
      await cache.put(FONT_CSS, res.clone());
      css = res;
    }
    if (css.type === 'opaque') return;
    const text = await css.text();
    // each @font-face block follows a /* subset */ comment: keep the latin ones
    const urls = [];
    const re = /\/\*\s*([a-z-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g;
    let m;
    while ((m = re.exec(text))) {
      if (m[1] !== 'latin') continue;
      const u = /url\((['"]?)(https:\/\/fonts\.gstatic\.com\/[^'")]+)\1\)/.exec(m[2]);
      if (u && urls.indexOf(u[2]) < 0) urls.push(u[2]);
    }
    await Promise.all(urls.map(async (u) => {
      try {
        if (await cache.match(u)) return;
        const r = await fetch(u, { mode: 'cors', credentials: 'omit' });
        if (r && r.ok) await cache.put(u, r);
      } catch (e) { /* cached when first used instead */ }
    }));
  } catch (e) { /* offline during install: cached when first used */ }
}

async function fromCache(cacheName, req, opts) {
  try { const c = await caches.open(cacheName); return await c.match(req, opts); } catch (e) { return undefined; }
}
async function keep(cacheName, req, res) {
  try { if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(cacheName); await c.put(req, res.clone()); } } catch (e) { /* storage full or blocked */ }
  return res;
}
async function gameFile(event) {
  const req = event.request;
  const nav = req.mode === 'navigate';
  const base = scopeUrl();
  const indexUrl = new URL('index.html', base).href;
  const cached = () => fromCache(GAME_CACHE, req, { ignoreSearch: true })
    .then((r) => r || (nav ? fromCache(GAME_CACHE, indexUrl) : undefined));
  if (!LOCAL) {
    const hit = await cached();
    if (hit) return hit;
  }
  try {
    const res = await fetch(req);
    if (res && res.ok && req.method === 'GET') event.waitUntil(keep(GAME_CACHE, req, res.clone()));
    return res;
  } catch (e) {
    const hit = await cached();
    if (hit) return hit;
    if (nav) return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Road to Olympus</title><body style="background:#5EC8FF;color:#1A1020;font:18px system-ui;padding:40px;text-align:center">The road needs one online start before it can run offline.</body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    return Response.error();
  }
}
async function fontFile(event) {
  const req = event.request;
  const css = new URL(req.url).hostname === 'fonts.googleapis.com';
  // cache-first: an opaque copy only answers a no-cors request (a CORS request given one would fail)
  const hit0 = await fromCache(FONT_CACHE, req, { ignoreVary: true });
  if (hit0 && (hit0.type !== 'opaque' || req.mode === 'no-cors')) return hit0;
  try {
    const res = await fetch(req);
    if (res && (res.ok || (res.type === 'opaque' && css))) event.waitUntil(keep(FONT_CACHE, req, res.clone()));
    return res;
  } catch (e) {
    const hit = hit0;
    if (hit) return hit;
    // offline and never cached: an empty stylesheet keeps the page quiet; the CSS falls back to system fonts
    if (new URL(req.url).hostname === 'fonts.googleapis.com') return new Response('/* offline */', { status: 200, headers: { 'Content-Type': 'text/css' } });
    return new Response('', { status: 404, statusText: 'offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (FONT_HOSTS.indexOf(url.hostname) >= 0) { event.respondWith(fontFile(event)); return; }
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(scopeUrl())) return;
  if (url.pathname.indexOf('/test/') >= 0) return;          // the test pages and shots are never cached
  event.respondWith(gameFile(event));
});
