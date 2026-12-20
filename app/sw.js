/* Betrayer's Chariot: the offline service worker for the Home Screen app.
 * Registered by ui.js only when the page is top-level on https (or localhost), never inside the claude.ai
 * artifact frame. It is loaded through ../sw.js (a one-line shim at the game's root), because a worker's scope
 * can only cover its own folder and below, and this one must cover index.html.
 *
 *  - the game's own files: cache-first from a versioned cache, filled on install; bump VERSION whenever the game
 *    changes so phones fetch the new files (the old cache is deleted on activate). On localhost it is
 *    network-first instead, so editing the game while it is served locally is never hidden by the cache;
 *  - Google Fonts: network-first, falling back to the cached copy, and to an empty stylesheet or no font when
 *    offline with nothing cached (the game's CSS has fallback fonts), so an offline start never fails;
 *  - anything else (other hosts) is left to the network.
 */
'use strict';
const VERSION = 'chariot-2026-12-20-c4ad4f6b';
const GAME_CACHE = VERSION + '-game';
const FONT_CACHE = 'chariot-fonts-v1';
const FILES = [
  './',
  'index.html',
  'js/data.js',
  'js/cam.js',
  'js/art_world.js',
  'js/art_chars.js',
  'js/art_fx.js',
  'js/audio.js',
  'js/weapons.js',
  'js/foes.js',
  'js/core.js',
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
    }));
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
    if (nav) return new Response('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Betrayer\'s Chariot</title><body style="background:#5EC8FF;color:#1A1020;font:18px system-ui;padding:40px;text-align:center">The chariot needs one online start before it can ride offline.</body>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    return Response.error();
  }
}
async function fontFile(event) {
  const req = event.request;
  try {
    const res = await fetch(req);
    event.waitUntil(keep(FONT_CACHE, req, res.clone()));
    return res;
  } catch (e) {
    const hit = await fromCache(FONT_CACHE, req);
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
