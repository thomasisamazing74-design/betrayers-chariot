window.G = window.G || {};
// BETRAYER'S CHARIOT: art_world.js
// G.ART.init, drawBackground, drawForeground, drawEnemy and the shared helper set G.ART.util.
// Procedural canvas art only. Everything is drawn in logical units (CONTRACT); static parts are
// pre-rendered to offscreen canvases per scale bucket, so a frame is mostly drawImage calls.
(() => {
  'use strict';
  const G = window.G;
  G.ART = G.ART || {};
  const ART = G.ART;

  // ------------------------------------------------------------------ constants
  const INK = '#120C10';
  const TEAL = '#5CF2D6';
  const MAG = '#FF3D7F';
  const TAU = Math.PI * 2;
  const NO = Object.freeze({});
  const HAS_DOM = typeof document !== 'undefined' && !!document.createElement;

  // ------------------------------------------------------------------ math + colour
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth01 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(n) {
    let x = Math.imul((n | 0) ^ 0x9E3779B9, 374761393) + 668265263;
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }

  const RGB = Object.create(null);
  function rgbOf(c) {
    if (typeof c !== 'string') return [128, 128, 128];
    let m = RGB[c];
    if (m) return m;
    let r = 128, g = 128, b = 128;
    if (c[0] === '#') {
      let h = c.slice(1);
      if (h.length === 3 || h.length === 4) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h.slice(0, 6), 16);
      if (!isNaN(n)) { r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255; }
    } else {
      const mm = /rgba?\(([^)]+)\)/.exec(c);
      if (mm) { const p = mm[1].split(','); r = parseFloat(p[0]) | 0; g = parseFloat(p[1]) | 0; b = parseFloat(p[2]) | 0; }
    }
    m = [r, g, b];
    RGB[c] = m;
    return m;
  }
  function toHex(r, g, b) {
    const R = clamp(Math.round(r), 0, 255), Gg = clamp(Math.round(g), 0, 255), B = clamp(Math.round(b), 0, 255);
    return '#' + ((1 << 24) | (R << 16) | (Gg << 8) | B).toString(16).slice(1);
  }
  const MIXM = new Map();
  function mix(a, b, t) {
    t = clamp(+t || 0, 0, 1);
    const key = a + '|' + b + '|' + Math.round(t * 1000);
    let v = MIXM.get(key);
    if (v) return v;
    const A = rgbOf(a), B = rgbOf(b);
    v = toHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
    if (MIXM.size > 4000) MIXM.clear();
    MIXM.set(key, v);
    return v;
  }
  // amt < 0 darkens toward a cool ink-violet, amt > 0 lightens toward warm white
  function shade(c, amt) { return amt >= 0 ? mix(c, '#FFF4DC', amt) : mix(c, '#1A1222', -amt); }
  function rgba(c, a) { const p = rgbOf(c); return 'rgba(' + p[0] + ',' + p[1] + ',' + p[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  // the thrall tint (DESIGN §4.0): every fill darkened 35% toward #2A2433
  function thrall(c, k) { return mix(c, '#2A2433', k == null ? 0.35 : k); }

  // ------------------------------------------------------------------ view
  const VIEW = { w: 960, h: 540, horizonY: 205, roadTop: 300, roadBottom: 510, skyTop: 70, skyBottom: 270, lanes: [335, 405, 475], top: 0 };
  function view() {
    const V = (G.DATA && G.DATA.VIEW) || NO;
    VIEW.w = +V.w || 960;
    VIEW.h = +V.h || 540;
    VIEW.horizonY = +V.horizonY || 205;
    VIEW.roadTop = +V.roadTop || 300;
    VIEW.roadBottom = +V.roadBottom || 510;
    VIEW.skyTop = +V.skyTop || 70;
    VIEW.skyBottom = +V.skyBottom || 270;
    VIEW.lanes = Array.isArray(V.lanes) && V.lanes.length === 3 ? V.lanes : [335, 405, 475];
    // tall portrait views add sky above y = 0 (DESIGN §3.3)
    VIEW.top = typeof V.top === 'number' ? V.top : Math.min(0, 540 - VIEW.h);
    return VIEW;
  }
  function depthScale(y) { return clamp(0.85 + 0.30 * ((y - 300) / 210), 0.78, 1.22); }

  // ------------------------------------------------------------------ canvases + cache
  function makeCanvas(w, h) {
    if (!HAS_DOM) return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  // Phones (a coarse pointer or a page under 600 px wide) get smaller canvas budgets: iOS Safari and WKWebView
  // cap total canvas memory and evict the page past it, which loses the run. Re-checked at most once a second.
  const PHONE = { v: false, t: -1e9, dpr: 1 };
  function isPhone() {
    const tn = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    if (tn - PHONE.t < 1000) return PHONE.v;
    PHONE.t = tn;
    try {
      PHONE.v = typeof window !== 'undefined' && ((window.innerWidth > 0 && window.innerWidth < 600) ||
        !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
      PHONE.dpr = typeof window !== 'undefined' ? Math.min(2, Math.max(1, +window.devicePixelRatio || 1)) : 1;
    } catch (err) { PHONE.v = false; }
    return PHONE.v;
  }
  // the device pixel ratio as the main canvas uses it (core caps it at 2), refreshed with isPhone
  function devDpr() { isPhone(); return PHONE.dpr; }
  // Offscreen-canvas cache, LRU by pixels: about 6e6 px on desktop, 3e6 px on phones. Entries a frame drew in
  // the last 1.5 s are never evicted (no rebuild churn, no popping), so the budget is soft when the working set
  // is larger; past it, old resolution steps go first, then the least recently used. Evicted canvases are
  // released at once (width = height = 0) rather than left for the GC.
  const CACHE = new Map();
  const CC = { px: 0, tick: 0, evictT: -1e9, keepMs: 1500, built: 0, evicted: 0, log: null };
  let cacheWarned = 0;
  // 12 M px desktop / 9 M px phone since the RESTYLE views (the derivation is at the view-sprite runtime below)
  function cacheBudget() { return isPhone() ? 9e6 : 12e6; }
  function freeEntry(e) {
    CC.px -= e.px || 0;
    if (CC.px < 0) CC.px = 0;
    if (e.canvas) { e.canvas.width = 0; e.canvas.height = 0; }
    e.canvas = null;
  }
  // a background tile or enemy frame built for a resolution step the main canvas no longer uses
  function staleRes(e) {
    if (e.rk === 'bg') return !!BG.res && e.rr !== BG.res;
    if (e.rk === 'en') return !!ENC.mainRes && e.rr !== Math.min(ENC.mainRes, e.mr || 3);
    return false;
  }
  function evictCache(budget, keepMs) {
    if (CC.px <= budget) return;
    const cand = [];
    for (const e of CACHE.values()) {
      if (CC.tick - e.used < keepMs) continue;
      // the current biome's tiles and the next biome's prebuilt ones stay, so a biome change never hitches
      if (e.rk === 'bg' && (e.bk === BG.pinA || e.bk === BG.pinB) && !staleRes(e)) continue;
      cand.push(e);
    }
    cand.sort((a, b) => (staleRes(b) - staleRes(a)) || (a.used - b.used));
    for (let i = 0; i < cand.length && CC.px > budget; i++) { CACHE.delete(cand[i].key); freeEntry(cand[i]); CC.evicted++; if (CC.log) CC.log.push('-' + cand[i].key); }
  }
  // Draws once into an offscreen canvas of w x h logical units at `res` px per unit.
  // The drawing function gets a context whose origin is the anchor (ax, ay) of the box.
  function cache(key, w, h, draw, opts) {
    opts = opts || NO;
    const res = opts.res || 1;
    const k = key + '@' + res;
    let e = CACHE.get(k);
    if (e) { e.used = CC.tick; return e; }
    const ax = opts.ax || 0, ay = opts.ay || 0;
    const cv = makeCanvas(w * res, h * res);
    e = { canvas: cv, w, h, res, ax, ay, key: k, bytes: cv ? cv.width * cv.height * 4 : 0, px: cv ? cv.width * cv.height : 0,
      used: CC.tick, rk: opts.rk || '', rr: opts.rr || 0, mr: opts.mr || 0, bk: opts.bk || '' };
    if (cv) {
      const c = cv.getContext('2d');
      c.setTransform(res, 0, 0, res, ax * res, ay * res);
      try { draw(c, w, h); } catch (err) {
        if (cacheWarned++ < 3) console.warn('[art_world] cache draw failed for ' + key, err);
      }
      if (opts.trim) e.why = draw;
    }
    CACHE.set(k, e);
    CC.px += e.px;
    CC.built++;
    if (CC.log && CC.log.length < 5000) CC.log.push('+' + k);
    // evict at most twice a second when everything over the budget is still in use
    if (CC.px > cacheBudget() && CC.tick - CC.evictT > 500) { CC.evictT = CC.tick; evictCache(cacheBudget(), CC.keepMs); }
    return e;
  }
  /** SPEED: the part of a picture that is painted at all, in its dots [x, y, w, h] (null = all of it). A cloud or a tree fills little more than half of its box, and an empty dot costs as much to lay down as a painted one. */
  const TRIM = { t: 0 };
  function trimOf(draw, w, h, ax, ay, res, cv) {
    const B = ART._reach && ART._reach((c) => draw(c, w, h)); if (!B) return null;
    const x0 = Math.max(0, Math.floor((B[0] + ax) * res) - 2), y0 = Math.max(0, Math.floor((B[1] + ay) * res) - 2), x1 = Math.min(cv.width, Math.ceil((B[2] + ax) * res) + 2), y1 = Math.min(cv.height, Math.ceil((B[3] + ay) * res) + 2);
    return x1 > x0 && y1 > y0 && (x1 - x0) * (y1 - y0) < 0.9 * cv.width * cv.height ? [x0, y0, x1 - x0, y1 - y0] : null;
  }
  /** Lays the picture of a cache entry into the box (x, y, w, h), without its empty border. */
  function lay(ctx, e, x, y, w, h) {
    if (e.why && TRIM.t !== CC.tick && CC.tick > 5000) { TRIM.t = CC.tick; e.tr = trimOf(e.why, e.w, e.h, e.ax, e.ay, e.res, e.canvas); e.why = null; }   // worked out later, one a frame, and not while the first screen is being made
    const q = e.tr, cv = e.canvas; if (!q) { ctx.drawImage(cv, x, y, w, h); return; }
    const u = w / cv.width, v = h / cv.height; ctx.drawImage(cv, q[0], q[1], q[2], q[3], x + q[0] * u, y + q[1] * v, q[2] * u, q[3] * v);
  }
  function uncache(prefix) {
    for (const [k, e] of Array.from(CACHE)) if (k.indexOf(prefix) === 0) { CACHE.delete(k); freeEntry(e); }
  }
  // Draw a cache entry so its anchor lands on (x, y), scaled, optionally mirrored.
  function blit(ctx, e, x, y, sc, flip) {
    if (!e || !e.canvas) return;
    sc = sc || 1;
    const w = e.w * sc, h = e.h * sc;
    if (!flip) { ctx.drawImage(e.canvas, x - e.ax * sc, y - e.ay * sc, w, h); return; }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(e.canvas, -e.ax * sc, -e.ay * sc, w, h);
    ctx.restore();
  }
  function pxScale(ctx) {
    if (!ctx || !ctx.getTransform) return 1;
    const m = ctx.getTransform();
    return Math.sqrt(m.a * m.a + m.b * m.b) || 1;
  }
  // quantised px-per-unit for caches: 0.5 steps, capped
  function resBucket(scale, maxRes) {
    const r = Math.ceil(scale * 2 - 0.2) / 2;
    return clamp(r, 1, maxRes || 3);
  }

  // cached radial glow sprite, drawn additively
  function glowSprite(col) {
    return cache('glow:' + col, 64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba(col, 1));
      g.addColorStop(0.35, rgba(col, 0.45));
      g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }, { res: 1 });
  }
  function drawGlow(ctx, col, x, y, r, alpha) {
    const e = glowSprite(col);
    if (!e.canvas || r <= 0) return;
    const op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ga * clamp(alpha == null ? 1 : alpha, 0, 1);
    ctx.drawImage(e.canvas, x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = ga;
  }
  function shadowEllipse(ctx, x, y, rx, ry, a) {
    ctx.fillStyle = 'rgba(0,0,0,' + (a == null ? 0.25 : a) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, TAU);
    ctx.fill();
  }
  function outline(ctx, w, col) {
    ctx.lineWidth = w == null ? 2 : w;
    ctx.strokeStyle = col || INK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // ------------------------------------------------------------------ path primitives
  // Every primitive opens its own subpath with moveTo, so several can share one path.
  function circ(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
  function ell(c, x, y, rx, ry, rot) {
    rot = rot || 0;
    c.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
    c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  }
  function poly(c, p) {
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
  }
  // Catmull-Rom spline through flat [x0,y0,x1,y1,...] points
  function spline(c, p, closed, k) {
    k = k == null ? 1 / 6 : k;
    const n = p.length >> 1;
    if (n < 2) return;
    c.moveTo(p[0], p[1]);
    const N = closed ? n : n - 1;
    for (let i = 0; i < N; i++) {
      const i0 = closed ? (i - 1 + n) % n : Math.max(0, i - 1);
      const i2 = (i + 1) % n;
      const i3 = closed ? (i + 2) % n : Math.min(n - 1, i + 2);
      const x0 = p[i0 * 2], y0 = p[i0 * 2 + 1], x1 = p[i * 2], y1 = p[i * 2 + 1];
      const x2 = p[i2 * 2], y2 = p[i2 * 2 + 1], x3 = p[i3 * 2], y3 = p[i3 * 2 + 1];
      c.bezierCurveTo(x1 + (x2 - x0) * k, y1 + (y2 - y0) * k, x2 - (x3 - x1) * k, y2 - (y3 - y1) * k, x2, y2);
    }
    if (closed) c.closePath();
  }
  // a tapered capsule between two circles (limbs, necks, tails)
  function capsule(c, x1, y1, x2, y2, r1, r2) {
    const dx = x2 - x1, dy = y2 - y1;
    const L = Math.hypot(dx, dy) || 0.001;
    const a = Math.atan2(dy, dx);
    const off = Math.acos(clamp((r1 - r2) / L, -0.999, 0.999));
    c.moveTo(x1 + r1 * Math.cos(a + off), y1 + r1 * Math.sin(a + off));
    c.arc(x1, y1, r1, a + off, a + TAU - off);
    c.arc(x2, y2, r2, a - off, a + off);
    c.closePath();
  }

  // ------------------------------------------------------------------ the form painter
  // One light direction (overhead, so a mirrored sprite stays lit the same way):
  // base fill, a shadow plane along the bottom, a light edge along the top, and an ink outline.
  // The outline is stroked first at double width so overlapping subpaths show only their outer edge.
  function form(c, path, col, o) {
    o = o || NO;
    const ink = o.ink == null ? 2 : o.ink;
    if (ink > 0) {
      c.beginPath(); path(c);
      c.lineWidth = ink * 2; c.strokeStyle = o.inkCol || INK;
      c.lineJoin = 'round'; c.lineCap = 'round';
      c.stroke();
    }
    const sd = o.sd == null ? 3 : o.sd;
    const lh = o.lh == null ? 1.2 : o.lh;
    c.beginPath(); path(c);
    if (sd <= 0 && lh <= 0) { c.fillStyle = col; c.fill(); return; }
    c.save();
    c.fillStyle = lh > 0 ? (o.light || shade(col, 0.3)) : col;
    c.fill();
    c.clip();
    c.save(); c.translate(0, lh > 0 ? lh : 0); c.beginPath(); path(c); c.restore();
    c.fillStyle = sd > 0 ? (o.shadow || shade(col, -0.34)) : col;
    c.fill();
    if (sd > 0) {
      c.clip();
      c.save(); c.translate(o.sdx || 0, -sd); c.beginPath(); path(c); c.restore();
      c.fillStyle = col;
      c.fill();
    }
    c.restore();
  }
  const limb = (c, x1, y1, x2, y2, r1, r2, col, o) => form(c, (cc) => capsule(cc, x1, y1, x2, y2, r1, r2), col, o);
  const blob = (c, pts, col, o) => form(c, (cc) => spline(cc, pts, true), col, o);
  const oval = (c, x, y, rx, ry, rot, col, o) => form(c, (cc) => ell(cc, x, y, rx, ry, rot), col, o);
  // a stroked curve with an ink casing (hair strands, threads, ropes)
  function inkLine(c, draw, w, col, inkW) {
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (inkW !== 0) { c.beginPath(); draw(c); c.lineWidth = w + (inkW == null ? 2 : inkW) * 2; c.strokeStyle = INK; c.stroke(); }
    c.beginPath(); draw(c); c.lineWidth = w; c.strokeStyle = col; c.stroke();
  }
  // soft glowing dot baked at cache time (no shadowBlur): teal eyes, embers, horn light
  function bakedGlow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a == null ? 0.8 : a));
    g.addColorStop(0.4, rgba(col, (a == null ? 0.8 : a) * 0.35));
    g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.beginPath(); circ(c, x, y, r); c.fill();
  }
  function eye(c, x, y, r, col) {
    bakedGlow(c, x, y, r * 3.2, col || TEAL, 0.75);
    c.fillStyle = col || TEAL; c.beginPath(); circ(c, x, y, r); c.fill();
    c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x - r * 0.2, y - r * 0.25, r * 0.42); c.fill();
  }
  // two-segment leg / arm by angles from straight down (+ = forward); returns the end point
  function joint(x, y, len, ang) { return [x + Math.sin(ang) * len, y + Math.cos(ang) * len]; }

  const util = {
    INK, TEAL, MAG, TAU,
    clamp, lerp, smooth01, rng, hash,
    rgbOf, toHex, mix, shade, rgba, thrall,
    view, depthScale,
    makeCanvas, cache, uncache, blit, pxScale, resBucket,
    glowSprite, drawGlow, shadow: shadowEllipse, outline,
    circ, ell, poly, spline, capsule,
    form, limb, blob, oval, inkLine, bakedGlow, eye, joint,
  };
  ART.util = util;

  // ================================================================== BIOMES (DESIGN §8.3, §14.2, §14.3)
  const TW = 1024;          // parallax tile width (u)
  const OV = 6;             // wrapped overlap on the right of each tile, hides seams
  const BIOME_ORDER = ['argos', 'thessaly', 'obsidian', 'groves', 'etna', 'broken_gates'];
  const BIOMES = {
    argos: {
      sky: ['#2B1B3D', '#7E3550', '#F08A4B'], sun: '#FFD27A', sunGlow: '#FF9A4A', sunX: 0.72, sunY: 166, sunR: 30,
      ground: ['#E9A46A', '#B87846'], haze: '#F6A86A', far: ['#B8665E', '#7E3E4A'],
      road: '#D9A066', rut: '#B97A45', verge: '#8C5A32', dust: '#F2C98A', stone: '#A8703E',
      accent: '#CFC2A8', bronze: '#8A6A3A', dark: '#3A2418', shimmer: 0.8,
    },
    thessaly: {
      sky: ['#9CC8E8', '#C4DEEF', '#EAF2F5'], sun: '#FFFBEA', sunGlow: '#FFF2C8', sunX: 0.8, sunY: 64, sunR: 22,
      ground: ['#F2F4F0', '#D8D0C0'], haze: '#F4F8F8', far: ['#BFCCD8', '#A2B0BC'],
      road: '#E8E2D4', rut: '#CFC6B8', verge: '#C4BAA6', dust: '#FFFFFF', stone: '#B8AE9C',
      accent: '#9AA0A6', bone: '#D9D2BC', dark: '#6A6458', shimmer: 1.0,
    },
    obsidian: {
      sky: ['#3A1C2E', '#5E2430', '#8C2F1E'], sun: '#FFA060', sunGlow: '#FF6A3A', sunX: 0.62, sunY: 150, sunR: 24,
      ground: ['#8A3A26', '#5A2620'], haze: '#A8452A', far: ['#7A2C28', '#4E1A1C'],
      road: '#6B4B3A', rut: '#4E3428', verge: '#4A2A24', dust: '#C9906A', stone: '#5A3A2E',
      accent: '#5A1E1E', rope: '#8C6A3A', bronze: '#B8862E', dark: '#140C10', shimmer: 0.5,
    },
    groves: {
      sky: ['#4A2A5E', '#8A4466', '#E07A6A'], sun: '#FFC890', sunGlow: '#FF8A6A', sunX: 0.75, sunY: 174, sunR: 30,
      ground: ['#C07070', '#6A5442'], haze: '#E88A78', far: ['#94506E', '#603658'],
      road: '#7A6A55', rut: '#5E5040', verge: '#544A36', dust: '#C8B496', stone: '#6A5C48',
      accent: '#3A4A2A', flame: '#FFB347', grave: '#3B2F2F', dark: '#2A2018', shimmer: 0.4,
    },
    etna: {
      sky: ['#1E1416', '#3A1C1A', '#6E2A1A'], sun: '#E8603A', sunGlow: '#C8401A', sunX: 0.82, sunY: 118, sunR: 18,
      ground: ['#5A2C22', '#2A2626'], haze: '#7A3420', far: ['#40262A', '#261A1E'],
      road: '#3B3030', rut: '#2A2222', verge: '#2A2626', dust: '#8A6A60', stone: '#4A3E3C',
      ember: '#FF7A2A', lava: '#FF5A1A', dark: '#120C0E', shimmer: 0.9,
    },
    broken_gates: {
      sky: ['#0B0A18', '#16122A', '#2A1E3A'], sun: null, sunGlow: null, sunX: 0.7, sunY: 120, sunR: 22,
      ground: ['#3E3A52', '#3A4038'], haze: '#3A3A5A', far: ['#2A2440', '#1C1830'],
      road: '#4A5248', rut: '#3A4238', verge: '#3A4038', dust: '#8A9A88', stone: '#3E463C',
      asphodel: '#F2EBC0', gate: '#1A1420', mist: TEAL, dark: '#0E0C14', shimmer: 0.3,
    },
  };
  function biomeKey(id) {
    if (typeof id === 'number' && isFinite(id)) return BIOME_ORDER[((id % 6) + 6) % 6];
    if (id && typeof id === 'object' && id.id) id = id.id;
    if (typeof id === 'string' && (BIOMES[id] || CB[id])) return id;
    if (typeof id === 'string') {
      const lo = id.toLowerCase();
      for (const k of BIOME_ORDER) if (lo.indexOf(k.split('_')[0]) >= 0) return k;
    }
    return 'argos';
  }

  // periodic noise over one tile: integer frequencies keep it seamless
  function pnoise(seed, terms) {
    const R = rng(seed);
    const T = [];
    for (let i = 0; i < terms.length; i += 2) T.push([terms[i], terms[i + 1], R() * TAU]);
    return (x) => { let v = 0; for (const t of T) v += t[1] * Math.sin(TAU * t[0] * x / TW + t[2]); return v; };
  }
  // run fn(x) for a prop at x of half-width m, plus its wrapped copy if it crosses a tile edge
  function wrapX(x, m, fn) {
    fn(x);
    if (x + m > TW) fn(x - TW);
    if (x - m < OV) fn(x + TW);
  }
  // place n props evenly with jitter, keeping m clear of both tile edges (props never wrap)
  function slots(R, n, m, jit) {
    const out = [];
    const span = (TW - 2 * m) / n;
    for (let i = 0; i < n; i++) out.push(m + span * (i + 0.5) + (R() - 0.5) * span * (jit == null ? 0.6 : jit));
    return out;
  }

  // ------------------------------------------------------------------ background prop painters
  function pColumn(c, x, by, h, r, col, o) {
    o = o || NO;
    const ink = o.ink == null ? 1.1 : o.ink, ic = o.inkCol || INK;
    const top = by - h, sh = shade(col, -0.32);
    form(c, (cc) => poly(cc, [x - r * 1.4, by, x - r * 1.4, by - 3.5, x + r * 1.4, by - 3.5, x + r * 1.4, by]), col, { ink, inkCol: ic, sd: 1.2, lh: 0.8 });
    const shaft = (cc) => {
      if (o.broken) {
        const j = o.broken;
        cc.moveTo(x - r, by - 3.5); cc.lineTo(x - r * 0.9, top + 3);
        cc.lineTo(x - r * 0.5, top - 2 - j); cc.lineTo(x - r * 0.1, top + 2); cc.lineTo(x + r * 0.35, top - 5 + j);
        cc.lineTo(x + r * 0.9, top + 1); cc.lineTo(x + r, by - 3.5); cc.closePath();
      } else poly(cc, [x - r, by - 3.5, x - r * 0.86, top + 5, x + r * 0.86, top + 5, x + r, by - 3.5]);
    };
    form(c, shaft, col, { ink, inkCol: ic, sd: 0, lh: 1 });
    c.save(); c.beginPath(); shaft(c); c.clip();
    c.fillStyle = rgba(sh, 0.5); c.fillRect(x - r * 1.2, top - 12, r * 0.8, h + 12);
    c.strokeStyle = rgba(sh, 0.45); c.lineWidth = 0.7;
    for (let i = -2; i <= 2; i++) { const fx = x + i * r * 0.36; c.beginPath(); c.moveTo(fx, by - 4); c.lineTo(fx * 0.97 + x * 0.03, top - 6); c.stroke(); }
    if (o.broken) { c.fillStyle = rgba(shade(col, 0.35), 0.8); c.fillRect(x - r, top - 8, r * 2, 2.5); }
    c.restore();
    if (!o.broken) {
      form(c, (cc) => { cc.moveTo(x - r * 0.86, top + 5); cc.quadraticCurveTo(x - r * 1.3, top + 3, x - r * 1.4, top); cc.lineTo(x + r * 1.4, top); cc.quadraticCurveTo(x + r * 1.3, top + 3, x + r * 0.86, top + 5); cc.closePath(); }, col, { ink, inkCol: ic, sd: 1, lh: 0.6 });
      form(c, (cc) => poly(cc, [x - r * 1.55, top, x - r * 1.55, top - 3.5, x + r * 1.55, top - 3.5, x + r * 1.55, top]), col, { ink, inkCol: ic, sd: 1, lh: 0.8 });
    }
  }
  function pDrum(c, x, by, r, len, col, o) {   // a fallen column drum lying on its side
    o = o || NO;
    const ink = o.ink == null ? 1.1 : o.ink, ic = o.inkCol || INK;
    form(c, (cc) => { cc.moveTo(x - len / 2, by); cc.lineTo(x - len / 2, by - r * 2); cc.lineTo(x + len / 2, by - r * 2); cc.lineTo(x + len / 2, by); cc.closePath(); }, col, { ink, inkCol: ic, sd: r * 0.7, lh: 1 });
    c.strokeStyle = rgba(shade(col, -0.3), 0.5); c.lineWidth = 0.7;
    for (let i = 1; i < 4; i++) { const yy = by - r * 2 * i / 4; c.beginPath(); c.moveTo(x - len / 2 + 1, yy); c.lineTo(x + len / 2 - 1, yy); c.stroke(); }
    form(c, (cc) => ell(cc, x + len / 2, by - r, r * 0.42, r), shade(col, 0.12), { ink, inkCol: ic, sd: 0, lh: 0 });
    c.strokeStyle = rgba(shade(col, -0.25), 0.6); c.beginPath(); ell(c, x + len / 2, by - r, r * 0.22, r * 0.55); c.stroke();
  }
  function pRock(c, x, by, w, h, col, R, o) {
    o = o || NO;
    const pts = [];
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const rr = 0.78 + R() * 0.32;
      pts.push(x + Math.cos(a) * w * 0.5 * rr, by + Math.sin(a) * h * rr * (i === 0 || i === n - 1 ? 0.3 : 1));
    }
    pts.push(x + w * 0.46, by + 1.5, x - w * 0.46, by + 1.5);
    blob(c, pts, col, { ink: o.ink == null ? 1.1 : o.ink, inkCol: o.inkCol, sd: h * 0.38, lh: 1.1 });
    if (o.facet !== false) {
      c.strokeStyle = rgba(shade(col, 0.35), 0.7); c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(x - w * 0.1, by - h * 0.85); c.quadraticCurveTo(x + w * 0.05, by - h * 0.45, x + w * 0.22, by - h * 0.25); c.stroke();
    }
  }
  function pTree(c, x, by, h, col, R, o) {   // bare dead tree
    o = o || NO;
    const segs = [];
    const grow = (x1, y1, ang, len, w, d) => {
      const x2 = x1 + Math.sin(ang) * len, y2 = y1 - Math.cos(ang) * len;
      const bend = (R() - 0.5) * len * 0.3;
      segs.push([x1, y1, (x1 + x2) / 2 + bend, (y1 + y2) / 2, x2, y2, w]);
      if (d <= 0) return;
      const k = d >= 3 ? 2 : (R() < 0.65 ? 2 : 1);
      for (let i = 0; i < k; i++) grow(x2, y2, ang + (k === 1 ? (R() - 0.5) * 0.8 : (i ? 0.45 : -0.45) + (R() - 0.5) * 0.5), len * (0.62 + R() * 0.12), w * 0.6, d - 1);
    };
    grow(x, by, (R() - 0.5) * 0.25, h * 0.4, Math.max(1.6, h * 0.075), o.depth || 4);
    const ink = o.ink == null ? 1 : o.ink;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of segs) { c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[2], s[3], s[4], s[5]); c.lineWidth = s[6] + ink * 2; c.strokeStyle = o.inkCol || INK; c.stroke(); }
    for (const s of segs) { c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[2], s[3], s[4], s[5]); c.lineWidth = s[6]; c.strokeStyle = col; c.stroke(); }
    c.strokeStyle = shade(col, 0.3);
    for (const s of segs) if (s[6] > 1.4) { c.beginPath(); c.moveTo(s[0] + s[6] * 0.25, s[1] - 0.3); c.quadraticCurveTo(s[2] + s[6] * 0.25, s[3] - 0.3, s[4] + s[6] * 0.2, s[5]); c.lineWidth = s[6] * 0.3; c.stroke(); }
    return segs;
  }
  function pSkull(c, x, by, s, col, o) {
    o = o || NO;
    const ink = o.ink == null ? 0.9 : o.ink;
    blob(c, [x - 4 * s, by - 1 * s, x - 4.4 * s, by - 5 * s, x - 1 * s, by - 8 * s, x + 3.6 * s, by - 6.4 * s, x + 4.6 * s, by - 2.5 * s, x + 3 * s, by, x - 1 * s, by + 0.4 * s], col, { ink, sd: 1.6 * s, lh: 0.8 });
    c.fillStyle = INK;
    c.beginPath(); ell(c, x + 1.6 * s, by - 4 * s, 1.3 * s, 1.5 * s); ell(c, x - 1.6 * s, by - 4.2 * s, 1.1 * s, 1.4 * s); c.fill();
    c.fillRect(x + 0.2 * s, by - 1.4 * s, 2.6 * s, 0.7 * s);
  }
  function pBones(c, x, by, s, col, R) {
    for (let i = 0; i < 4; i++) {
      const a = (R() - 0.5) * 1.4, L = (6 + R() * 5) * s, cx = x + (R() - 0.5) * 12 * s, cy = by - R() * 2 * s;
      limb(c, cx - Math.cos(a) * L / 2, cy - Math.sin(a) * L / 2, cx + Math.cos(a) * L / 2, cy + Math.sin(a) * L / 2, 1.2 * s, 1.2 * s, col, { ink: 0.8, sd: 0.6 * s, lh: 0.4 });
    }
    pSkull(c, x + 3 * s, by, s, col);
  }
  function pMound(c, x, by, w, h, col, o) {
    o = o || NO;
    blob(c, [x - w / 2, by + 1, x - w * 0.34, by - h * 0.7, x, by - h, x + w * 0.36, by - h * 0.66, x + w / 2, by + 1], col, { ink: o.ink == null ? 1 : o.ink, inkCol: o.inkCol, sd: h * 0.35, lh: 1 });
  }
  function pStele(c, x, by, h, col, o) {
    o = o || NO;
    const w = h * 0.42, tilt = o.tilt || 0;
    c.save(); c.translate(x, by); c.rotate(tilt);
    form(c, (cc) => { cc.moveTo(-w / 2, 0); cc.lineTo(-w / 2, -h + w * 0.45); cc.quadraticCurveTo(0, -h - w * 0.15, w / 2, -h + w * 0.45); cc.lineTo(w / 2, 0); cc.closePath(); }, col, { ink: o.ink == null ? 1 : o.ink, inkCol: o.inkCol, sd: 1.5, lh: 1 });
    c.fillStyle = rgba(shade(col, -0.35), 0.7);
    c.fillRect(-w * 0.3, -h * 0.62, w * 0.6, 1); c.fillRect(-w * 0.3, -h * 0.5, w * 0.6, 1); c.fillRect(-w * 0.3, -h * 0.38, w * 0.45, 1);
    c.restore();
  }
  function pTuft(c, x, by, h, col, R, n) {
    c.lineCap = 'round';
    n = n || 5;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * 1.3 + (R() - 0.5) * 0.15;
        const hh = h * (0.6 + 0.4 * Math.cos(a));
        c.beginPath(); c.moveTo(x + (i - n / 2) * 0.8, by);
        c.quadraticCurveTo(x + Math.sin(a) * hh * 0.4, by - hh * 0.6, x + Math.sin(a) * hh, by - hh);
        c.lineWidth = pass ? 1 : 2.4; c.strokeStyle = pass ? (i % 2 ? col : shade(col, 0.25)) : INK; c.stroke();
      }
    }
  }
  function pOlive(c, x, by, s, B, R, burning) {
    const trunk = burning ? '#3A2A22' : '#6A5A48';
    // twisted trunk: two strands
    inkLine(c, (cc) => { cc.moveTo(x - 3 * s, by); cc.bezierCurveTo(x - 6 * s, by - 10 * s, x + 4 * s, by - 14 * s, x - 1 * s, by - 24 * s); }, 3.4 * s, trunk, 1);
    inkLine(c, (cc) => { cc.moveTo(x + 3 * s, by); cc.bezierCurveTo(x + 6 * s, by - 9 * s, x - 2 * s, by - 16 * s, x + 4 * s, by - 23 * s); }, 2.6 * s, shade(trunk, 0.15), 1);
    const leaf = burning ? '#2A2A1E' : B.accent;
    const blobs = [[-9, -28, 9, 6.5], [3, -33, 10, 7], [11, -26, 8, 6], [-2, -24, 9, 5.5]];
    for (const b of blobs) {
      const bx = x + b[0] * s, byy = by + b[1] * s, rx = b[2] * s, ry = b[3] * s;
      blob(c, [bx - rx, byy + ry * 0.3, bx - rx * 0.6, byy - ry * 0.8, bx + rx * 0.1, byy - ry, bx + rx * 0.8, byy - ry * 0.6, bx + rx, byy + ry * 0.2, bx + rx * 0.3, byy + ry * 0.9, bx - rx * 0.5, byy + ry * 0.85], leaf, { ink: 1, sd: ry * 0.6, lh: 1, light: burning ? '#4A3A22' : '#8A9A6A' });
    }
    if (!burning) {
      c.fillStyle = rgba('#B8C8A0', 0.55);
      for (let i = 0; i < 14; i++) { c.beginPath(); ell(c, x + (R() - 0.5) * 30 * s, by - (24 + R() * 12) * s, 1.4 * s, 0.6 * s, -0.4); c.fill(); }
    } else {
      c.fillStyle = rgba('#FF7A2A', 0.6);
      for (let i = 0; i < 8; i++) { c.beginPath(); circ(c, x + (R() - 0.5) * 26 * s, by - (22 + R() * 12) * s, 0.9 * s); c.fill(); }
    }
  }
  function pCypress(c, x, by, h, col) {
    const w = h * 0.16;
    blob(c, [x, by - h, x + w * 0.55, by - h * 0.7, x + w, by - h * 0.32, x + w * 0.7, by - 3, x - w * 0.7, by - 3, x - w, by - h * 0.32, x - w * 0.55, by - h * 0.7], col, { ink: 1, sd: h * 0.12, lh: 1 });
    c.fillStyle = INK; c.fillRect(x - 1, by - 4, 2, 4);
  }
  function pAsphodel(c, x, by, s, B, R) {
    c.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 6; i++) {
      const a = (i / 5 - 0.5) * 1.6;
      c.beginPath(); c.moveTo(x, by); c.quadraticCurveTo(x + a * 4 * s, by - 4 * s, x + a * 7 * s, by - (3 + Math.cos(a) * 4) * s);
      c.lineWidth = pass ? 1.1 * s : 2.4 * s; c.strokeStyle = pass ? '#5E6E54' : INK; c.stroke();
    }
    const stalks = 2 + (R() * 2 | 0);
    for (let k = 0; k < stalks; k++) {
      const sx = x + (k - (stalks - 1) / 2) * 3 * s, top = by - (12 + R() * 7) * s;
      inkLine(c, (cc) => { cc.moveTo(sx, by - 2 * s); cc.lineTo(sx + (R() - 0.5) * 2 * s, top); }, 1 * s, '#7A8A66', 0.7);
      for (let j = 0; j < 5; j++) {
        const fy = top + j * 1.8 * s, fx = sx + (j % 2 ? 1.3 : -1.3) * s;
        c.fillStyle = INK; c.beginPath(); circ(c, fx, fy, 1.6 * s); c.fill();
        c.fillStyle = B.asphodel || '#F2EBC0'; c.beginPath(); circ(c, fx, fy, 1.05 * s); c.fill();
      }
    }
  }

  // ------------------------------------------------------------------ larger set pieces
  function pTemple(c, x, by, s, col, R) {
    const ic = INK;
    form(c, (cc) => poly(cc, [x - 34 * s, by, x - 34 * s, by - 4 * s, x + 34 * s, by - 4 * s, x + 34 * s, by]), shade(col, -0.05), { ink: 1, sd: 1.5, lh: 0.8 });
    form(c, (cc) => poly(cc, [x - 30 * s, by - 4 * s, x - 30 * s, by - 7.5 * s, x + 30 * s, by - 7.5 * s, x + 30 * s, by - 4 * s]), col, { ink: 1, sd: 1.2, lh: 0.8 });
    const hs = [46, 46, 30 + R() * 8, 18 + R() * 10];
    for (let i = 0; i < 4; i++) pColumn(c, x - 22 * s + i * 14.6 * s, by - 7.5 * s, hs[i] * s, 3.6 * s, col, { broken: i >= 2 ? 1 + R() * 3 : 0, inkCol: ic });
    // architrave fragment across the two standing columns, cracked at its right end
    const ty = by - 7.5 * s - 46 * s - 3.5;
    form(c, (cc) => { cc.moveTo(x - 28 * s, ty); cc.lineTo(x - 28 * s, ty - 7 * s); cc.lineTo(x - 2 * s, ty - 7 * s); cc.lineTo(x - 5 * s, ty - 3 * s); cc.lineTo(x - 1 * s, ty); cc.closePath(); }, col, { ink: 1, sd: 2, lh: 1 });
    c.fillStyle = rgba(shade(col, -0.35), 0.6); c.fillRect(x - 27 * s, ty - 4.2 * s, 22 * s, 0.8);
    // fallen drum in front
    pDrum(c, x + 26 * s, by, 3.4 * s, 10 * s, col);
  }
  function pBronzeHead(c, x, by, s, B) {   // a toppled bronze statue's helmeted head, half sunk in the sand
    const br = '#7A6A44', pat = '#5E8A6A';
    // helmet dome lying on its side
    blob(c, [x - 16 * s, by, x - 18 * s, by - 10 * s, x - 10 * s, by - 20 * s, x + 4 * s, by - 22 * s, x + 14 * s, by - 16 * s, x + 17 * s, by - 6 * s, x + 14 * s, by], br, { ink: 1, sd: 6 * s, lh: 1.2, light: '#C8A060' });
    // face opening (T-shaped visor) and a cheek guard
    form(c, (cc) => { cc.moveTo(x + 2 * s, by); cc.lineTo(x + 3 * s, by - 9 * s); cc.lineTo(x + 12 * s, by - 10 * s); cc.lineTo(x + 12 * s, by - 6 * s); cc.lineTo(x + 7 * s, by - 6 * s); cc.lineTo(x + 7 * s, by); cc.closePath(); }, '#1A1218', { ink: 0.8, sd: 0, lh: 0 });
    c.fillStyle = rgba('#D9C08A', 0.9); c.beginPath(); circ(c, x + 9.5 * s, by - 8 * s, 1 * s); c.fill();
    // verdigris streaks
    c.strokeStyle = rgba(pat, 0.8); c.lineWidth = 1.2 * s;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x - 12 * s + i * 6 * s, by - 18 * s + i); c.lineTo(x - 13 * s + i * 6 * s, by - 6 * s); c.stroke(); }
    // crest, broken and leaning
    inkLine(c, (cc) => { cc.moveTo(x - 8 * s, by - 20 * s); cc.quadraticCurveTo(x - 22 * s, by - 26 * s, x - 28 * s, by - 8 * s); }, 3 * s, '#7A3A2A', 1);
    pMound(c, x - 4 * s, by + 1, 44 * s, 5 * s, B.ground[1], { ink: 0.8 });
  }
  function pGraveMound(c, x, by, s, B, R) {
    pMound(c, x, by, 40 * s, 13 * s, shade(B.verge, 0.05), { ink: 1 });
    for (let i = 0; i < 5; i++) pRock(c, x - 14 * s + i * 7 * s + (R() - 0.5) * 3, by - 2 - R() * 7 * s, 4 * s, 3 * s, B.stone, R, { ink: 0.7, facet: false });
    pStele(c, x - 4 * s, by - 9 * s, 14 * s, '#A8987E', { tilt: -0.15, ink: 0.9 });
  }
  function pStoneWarrior(c, x, by, s, col) {
    const o = { ink: 1, sd: 1.2, lh: 0.6 };
    const L = (x1, y1, x2, y2, r1, r2, cc) => limb(c, x + x1 * s, by + y1 * s, x + x2 * s, by + y2 * s, r1 * s, r2 * s, cc || col, o);
    form(c, (cc) => poly(cc, [x - 12 * s, by + 1, x - 12 * s, by - 3 * s, x + 12 * s, by - 3 * s, x + 12 * s, by + 1]), shade(col, -0.1), { ink: 1, sd: 1, lh: 0.6 });
    L(-1, -22, -7, -12, 2.6, 2.2); L(-7, -12, -10, -3, 2.2, 1.9);
    L(-2, -32, -9, -27, 2, 1.8); L(-9, -27, -10, -36, 1.8, 1.6);
    inkLine(c, (cc) => { cc.moveTo(x - 11 * s, by - 46 * s); cc.lineTo(x - 9 * s, by - 8 * s); }, 1.2 * s, shade(col, -0.15), 0.8);
    blob(c, [x - 5 * s, by - 34 * s, x + 4 * s, by - 35 * s, x + 5 * s, by - 26 * s, x + 3 * s, by - 20 * s, x - 4 * s, by - 20 * s, x - 6 * s, by - 27 * s], col, { ink: 1, sd: 3 * s, lh: 0.8 });
    L(1, -22, 7, -13, 2.6, 2.2); L(7, -13, 7, -3, 2.2, 1.9);
    oval(c, x + 0.5 * s, by - 39 * s, 4 * s, 4.4 * s, 0, col, { ink: 1, sd: 1.5 * s, lh: 0.6 });
    inkLine(c, (cc) => { cc.moveTo(x - 3 * s, by - 43 * s); cc.quadraticCurveTo(x - 8 * s, by - 47 * s, x - 12 * s, by - 40 * s); }, 2.2 * s, shade(col, 0.1), 0.9);
    oval(c, x + 6 * s, by - 27 * s, 6 * s, 7 * s, 0, shade(col, 0.05), { ink: 1, sd: 2.5 * s, lh: 0.8 });
    c.strokeStyle = rgba(shade(col, -0.45), 0.8); c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(x + 3 * s, by - 33 * s); c.lineTo(x + 6 * s, by - 26 * s); c.lineTo(x + 4 * s, by - 21 * s); c.stroke();
    c.beginPath(); c.moveTo(x - 2 * s, by - 18 * s); c.lineTo(x - 4 * s, by - 13 * s); c.stroke();
  }
  function pCentaurBones(c, x, by, s, col, R) {
    const o = { ink: 0.9, sd: 0.8, lh: 0.4 };
    inkLine(c, (cc) => { cc.moveTo(x - 24 * s, by - 6 * s); cc.quadraticCurveTo(x - 4 * s, by - 13 * s, x + 16 * s, by - 7 * s); }, 2 * s, col, 0.9);
    for (let i = 0; i < 7; i++) {
      const rx = x - 18 * s + i * 4.6 * s, ry = by - 9.5 * s - Math.sin((i + 0.5) / 7 * Math.PI) * 2 * s;
      inkLine(c, (cc) => { cc.moveTo(rx, ry); cc.quadraticCurveTo(rx + 5 * s, ry + 2 * s, rx + 3 * s, by - 0.5); }, 1.2 * s, col, 0.8);
    }
    // horse skull
    blob(c, [x + 16 * s, by - 7 * s, x + 21 * s, by - 10 * s, x + 30 * s, by - 6 * s, x + 31 * s, by - 2 * s, x + 18 * s, by - 1 * s], col, { ink: 0.9, sd: 1.5 * s, lh: 0.6 });
    c.fillStyle = INK; c.beginPath(); circ(c, x + 21 * s, by - 6 * s, 1.2 * s); c.fill();
    // leg bones scattered
    for (let i = 0; i < 3; i++) { const lx = x - 22 * s + i * 13 * s; limb(c, lx, by - 1, lx + 9 * s, by - 2 - R() * 2, 1.1 * s, 1 * s, col, o); }
    pSkull(c, x - 28 * s, by, 0.8 * s, col);
  }
  function pSaltPillar(c, x, by, h, s) {
    blob(c, [x - 6 * s, by + 1, x - 5 * s, by - h * 0.5, x - 2 * s, by - h, x + 2.5 * s, by - h * 0.92, x + 5 * s, by - h * 0.45, x + 7 * s, by + 1], '#F4F2EC', { ink: 1, inkCol: '#7A7468', sd: 2.5 * s, lh: 0, shadow: '#C8C4BA' });
    c.strokeStyle = rgba('#B8B2A6', 0.8); c.lineWidth = 0.7;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x - 5 * s, by - h * i / 4.2); c.lineTo(x + 5 * s, by - h * i / 4.2 + 1.5); c.stroke(); }
  }
  function pRockPillar(c, x, by, h, w, col) {
    blob(c, [x - w * 0.6, by + 1, x - w * 0.5, by - h * 0.4, x - w * 0.42, by - h * 0.8, x - w * 0.2, by - h, x + w * 0.3, by - h * 0.97, x + w * 0.45, by - h * 0.7, x + w * 0.55, by - h * 0.3, x + w * 0.65, by + 1], col, { ink: 1, sd: 6, lh: 1.2 });
    c.save(); c.beginPath(); spline(c, [x - w * 0.6, by + 1, x - w * 0.5, by - h * 0.4, x - w * 0.42, by - h * 0.8, x - w * 0.2, by - h, x + w * 0.3, by - h * 0.97, x + w * 0.45, by - h * 0.7, x + w * 0.55, by - h * 0.3, x + w * 0.65, by + 1], true); c.clip();
    c.fillStyle = rgba(shade(col, -0.35), 0.5); c.fillRect(x - w, by - h, w * 0.55, h + 2);
    c.strokeStyle = rgba(shade(col, 0.25), 0.55); c.lineWidth = 0.9;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(x - w, by - h * i / 6); c.quadraticCurveTo(x, by - h * i / 6 - 3, x + w, by - h * i / 6 + 1); c.stroke(); }
    c.restore();
  }
  function pRopeBridge(c, x1, x2, ty, B) {
    const sag = (x2 - x1) * 0.12;
    const yAt = (u) => ty + Math.sin(u * Math.PI) * sag;
    // planks hanging from the lower rope
    for (let i = 1; i < 18; i++) {
      const u = i / 18, px = lerp(x1, x2, u), py = yAt(u) + 4;
      form(c, (cc) => poly(cc, [px - 1.6, py, px + 1.6, py, px + 1.6, py + 3.2, px - 1.6, py + 3.2]), '#6A4A2E', { ink: 0.7, sd: 0.8, lh: 0.4 });
    }
    for (const dy of [0, 4]) inkLine(c, (cc) => { cc.moveTo(x1, ty + dy); cc.quadraticCurveTo((x1 + x2) / 2, ty + dy + sag * 2, x2, ty + dy); }, 1.2, B.rope, 0.7);
    for (let i = 1; i < 12; i++) { const u = i / 12, px = lerp(x1, x2, u); inkLine(c, (cc) => { cc.moveTo(px, yAt(u)); cc.lineTo(px, yAt(u) + 4); }, 0.7, B.rope, 0.4); }
    for (const px of [x1, x2]) {
      limb(c, px, ty + 8, px, ty - 8, 1.6, 1.4, B.bronze, { ink: 0.9, sd: 0.8, lh: 0.6 });
      oval(c, px, ty - 9, 2.2, 1.8, 0, B.bronze, { ink: 0.9, sd: 0.6, lh: 0.5 });
    }
  }
  function pSpire(c, x, by, h, s) {
    form(c, (cc) => poly(cc, [x - 7 * s, by + 1, x - 4 * s, by - h * 0.55, x - 1 * s, by - h, x + 3 * s, by - h * 0.62, x + 8 * s, by + 1]), '#16121A', { ink: 1, sd: 0, lh: 0 });
    c.strokeStyle = rgba('#B8A8C8', 0.75); c.lineWidth = 1.2 * s;
    c.beginPath(); c.moveTo(x - 1 * s, by - h * 0.9); c.lineTo(x + 2 * s, by - h * 0.3); c.stroke();
    c.strokeStyle = rgba('#FFFFFF', 0.6); c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(x - 0.5 * s, by - h * 0.86); c.lineTo(x + 0.8 * s, by - h * 0.6); c.stroke();
  }
  function pFarmstead(c, x, by, s, B, R) {
    const stone = '#8A7A6A';
    const wall = (x0, x1, h0, h1) => form(c, (cc) => { cc.moveTo(x + x0 * s, by); cc.lineTo(x + x0 * s, by - h0 * s); let k = 0; for (let u = x0 + 3; u < x1; u += 3) cc.lineTo(x + u * s, by - (lerp(h0, h1, (u - x0) / (x1 - x0)) + ((k++ % 2) ? -2 : 1)) * s); cc.lineTo(x + x1 * s, by - h1 * s); cc.lineTo(x + x1 * s, by); cc.closePath(); }, stone, { ink: 1, sd: 2.5, lh: 1 });
    wall(-24, -4, 22, 14); wall(2, 22, 10, 18);
    form(c, (cc) => poly(cc, [x - 3.5 * s, by, x - 3.5 * s, by - 13 * s, x + 2 * s, by - 13 * s, x + 2 * s, by]), '#1E1614', { ink: 0.8, sd: 0, lh: 0 });
    c.strokeStyle = rgba(shade(stone, -0.35), 0.7); c.lineWidth = 0.7;
    for (let i = 0; i < 6; i++) { const yy = by - (3 + i * 3.2) * s; c.beginPath(); c.moveTo(x - 23 * s, yy); c.lineTo(x - 5 * s, yy); c.stroke(); }
    // broken roof beams with a few tiles
    inkLine(c, (cc) => { cc.moveTo(x - 26 * s, by - 20 * s); cc.lineTo(x - 6 * s, by - 32 * s); }, 1.6 * s, '#4A3424', 0.9);
    inkLine(c, (cc) => { cc.moveTo(x - 8 * s, by - 30 * s); cc.lineTo(x + 6 * s, by - 18 * s); }, 1.4 * s, '#4A3424', 0.9);
    for (let i = 0; i < 4; i++) { const u = 0.2 + i * 0.18; oval(c, lerp(x - 26 * s, x - 6 * s, u), lerp(by - 20 * s, by - 32 * s, u) - 1.5, 3 * s, 1.5 * s, -0.55, '#8A4A3A', { ink: 0.7, sd: 0.6, lh: 0.4 }); }
  }
  function pChimney(c, x, by, h, s) {
    const st = '#3E3432';
    // forge hut at the foot
    blob(c, [x - 16 * s, by + 1, x - 15 * s, by - 10 * s, x - 6 * s, by - 15 * s, x + 6 * s, by - 15 * s, x + 15 * s, by - 10 * s, x + 16 * s, by + 1], '#2E2626', { ink: 1, sd: 3, lh: 1 });
    form(c, (cc) => { cc.moveTo(x - 4 * s, by); cc.lineTo(x - 4 * s, by - 6 * s); cc.arc(x, by - 6 * s, 4 * s, Math.PI, 0); cc.lineTo(x + 4 * s, by); cc.closePath(); }, '#FF7A2A', { ink: 0.8, sd: 0, lh: 0 });
    bakedGlow(c, x, by - 4 * s, 14 * s, '#FF6A1A', 0.45);
    form(c, (cc) => poly(cc, [x + 4 * s, by - 12 * s, x + 5.5 * s, by - h, x + 13.5 * s, by - h, x + 15 * s, by - 12 * s]), st, { ink: 1, sd: 0, lh: 1 });
    c.save(); c.beginPath(); poly(c, [x + 4 * s, by - 12 * s, x + 5.5 * s, by - h, x + 13.5 * s, by - h, x + 15 * s, by - 12 * s]); c.clip();
    c.fillStyle = rgba('#000000', 0.3); c.fillRect(x + 3 * s, by - h, 4.5 * s, h);
    c.fillStyle = rgba('#6A5A56', 0.8);
    for (let i = 0; i < 4; i++) c.fillRect(x + 3 * s, by - h + (8 + i * 14) * s, 14 * s, 1.4 * s);
    c.restore();
    form(c, (cc) => poly(cc, [x + 4 * s, by - h, x + 4 * s, by - h - 3.5 * s, x + 15 * s, by - h - 3.5 * s, x + 15 * s, by - h]), '#4A3E3A', { ink: 1, sd: 1, lh: 0.8 });
    bakedGlow(c, x + 9.5 * s, by - h - 4 * s, 10 * s, '#FF7A2A', 0.6);
  }
  function pTomb(c, x, by, s, B) {
    const st = '#5A5A66';
    form(c, (cc) => poly(cc, [x - 16 * s, by + 1, x - 16 * s, by - 22 * s, x + 16 * s, by - 22 * s, x + 16 * s, by + 1]), st, { ink: 1, sd: 3, lh: 1 });
    form(c, (cc) => poly(cc, [x - 19 * s, by - 22 * s, x, by - 32 * s, x + 19 * s, by - 22 * s]), shade(st, 0.08), { ink: 1, sd: 2, lh: 1 });
    form(c, (cc) => { cc.moveTo(x - 6 * s, by); cc.lineTo(x - 6 * s, by - 12 * s); cc.arc(x, by - 12 * s, 6 * s, Math.PI, 0); cc.lineTo(x + 6 * s, by); cc.closePath(); }, '#0C0A12', { ink: 0.8, sd: 0, lh: 0 });
    bakedGlow(c, x, by - 6 * s, 9 * s, TEAL, 0.25);
    c.strokeStyle = rgba('#1A1420', 0.9); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(x + 9 * s, by - 22 * s); c.lineTo(x + 11 * s, by - 13 * s); c.lineTo(x + 8 * s, by - 6 * s); c.stroke();
  }
  function pOpenGrave(c, x, by, s, B, R) {
    pMound(c, x + 9 * s, by, 18 * s, 7 * s, '#6A5A44', { ink: 0.9 });
    form(c, (cc) => ell(cc, x - 4 * s, by - 1, 11 * s, 3 * s), B.grave, { ink: 0.9, sd: 0, lh: 0 });
    c.fillStyle = rgba('#000000', 0.5); c.beginPath(); ell(c, x - 4 * s, by - 0.4, 9 * s, 2 * s); c.fill();
    pStele(c, x - 16 * s, by - 1, 12 * s, '#8A8478', { tilt: -0.25 - R() * 0.2, ink: 0.9 });
  }
  function pVolcano(c, x, by, B) {
    const pts = [x - 260, by, x - 140, by - 60, x - 50, by - 128, x - 20, by - 140, x + 22, by - 138, x + 56, by - 122, x + 150, by - 54, x + 270, by];
    blob(c, pts, '#2E1E20', { ink: 0, sd: 0, lh: 2, light: '#5A3028' });
    c.save(); c.beginPath(); spline(c, pts, true); c.clip();
    // shadow flank away from the light, fading softly across the cone (no hard seam)
    const sg = c.createLinearGradient(x - 200, 0, x + 30, 0);
    sg.addColorStop(0, rgba('#000000', 0.3)); sg.addColorStop(0.7, rgba('#000000', 0.12)); sg.addColorStop(1, rgba('#000000', 0));
    c.fillStyle = sg; c.fillRect(x - 280, by - 150, 320, 160);
    // lava rivulets meandering down the flank, thinning as they cool
    c.lineCap = 'round'; c.lineJoin = 'round';
    const rivers = [[x - 8, -136, x - 40, -70, x - 70, -20, 1.3], [x + 10, -136, x + 30, -90, x + 60, -30, 2.1], [x - 2, -138, x - 6, -100, x - 22, -60, 3.4]];
    for (const L of rivers) {
      const P = [];
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
        const px = a * L[0] + b * L[2] + d * L[4], py = by + a * L[1] + b * L[3] + d * L[5];
        const tx = 2 * (1 - u) * (L[2] - L[0]) + 2 * u * (L[4] - L[2]), ty = 2 * (1 - u) * (L[3] - L[1]) + 2 * u * (L[5] - L[3]);
        const tl = Math.hypot(tx, ty) || 1, wob = Math.sin(u * 11 + L[6] * 2.3) * 2.6 * u + Math.sin(u * 23 + L[6]) * 0.9;
        P.push(px - ty / tl * wob, py + tx / tl * wob);
      }
      for (let i = 0; i < 14; i++) {
        const u = i / 14;
        c.strokeStyle = rgba('#FF5A1A', 0.38 * (1 - u * 0.6)); c.lineWidth = 5.5 - u * 3;
        c.beginPath(); c.moveTo(P[i * 2], P[i * 2 + 1]); c.lineTo(P[i * 2 + 2], P[i * 2 + 3]); c.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const u = i / 14;
        c.strokeStyle = u < 0.5 ? '#FFB060' : '#FF8A3A'; c.lineWidth = 1.8 - u * 1.1;
        c.beginPath(); c.moveTo(P[i * 2], P[i * 2 + 1]); c.lineTo(P[i * 2 + 2], P[i * 2 + 3]); c.stroke();
      }
    }
    c.restore();
    bakedGlow(c, x, by - 138, 46, '#FF5A1A', 0.55);
    c.strokeStyle = '#FFB060'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - 20, by - 139); c.quadraticCurveTo(x, by - 134, x + 22, by - 137); c.stroke();
  }
  function pGate(c, x, by, B) {
    const g = B.gate;
    bakedGlow(c, x, by - 60, 120, TEAL, 0.35);
    // inner void between the pillars
    c.fillStyle = rgba('#0A1A1E', 0.9);
    c.beginPath(); c.moveTo(x - 46, by); c.lineTo(x - 46, by - 120); c.quadraticCurveTo(x, by - 160, x + 46, by - 120); c.lineTo(x + 46, by); c.closePath(); c.fill();
    bakedGlow(c, x, by - 40, 70, TEAL, 0.55);
    const pil = (px) => form(c, (cc) => poly(cc, [px - 16, by, px - 14, by - 150, px + 14, by - 150, px + 16, by]), g, { ink: 0, sd: 0, lh: 1.5, light: '#3A3050' });
    pil(x - 62); pil(x + 62);
    // broken lintel: two pieces with a gap
    form(c, (cc) => poly(cc, [x - 84, by - 150, x - 84, by - 168, x - 10, by - 170, x - 4, by - 160, x - 12, by - 150]), g, { ink: 0, sd: 0, lh: 1.5, light: '#3A3050' });
    form(c, (cc) => poly(cc, [x + 10, by - 152, x + 4, by - 163, x + 12, by - 172, x + 84, by - 168, x + 84, by - 150]), g, { ink: 0, sd: 0, lh: 1.5, light: '#3A3050' });
    // the doors: one hanging askew, one torn off and leaning
    form(c, (cc) => poly(cc, [x - 46, by - 116, x - 46, by - 6, x - 14, by - 22, x - 16, by - 124]), '#221A2C', { ink: 0, sd: 0, lh: 1.2, light: '#40345A' });
    form(c, (cc) => poly(cc, [x + 50, by, x + 86, by - 96, x + 110, by - 84, x + 76, by]), '#221A2C', { ink: 0, sd: 0, lh: 1.2, light: '#40345A' });
    c.strokeStyle = rgba(TEAL, 0.6); c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(x - 30, by - 100); c.lineTo(x - 26, by - 70); c.lineTo(x - 32, by - 40); c.stroke();
    c.beginPath(); c.moveTo(x - 62, by - 140); c.lineTo(x - 58, by - 110); c.stroke();
    c.beginPath(); c.moveTo(x + 64, by - 130); c.lineTo(x + 60, by - 90); c.lineTo(x + 66, by - 60); c.stroke();
    // studs on the doors
    c.fillStyle = rgba('#6A5A80', 0.8);
    for (let i = 0; i < 4; i++) { c.beginPath(); circ(c, x - 38 + i * 6, by - 90 + i * 6, 1.5); c.fill(); }
  }

  // ------------------------------------------------------------------ tile generators
  // Far (layer 1, speed 0.05): silhouettes standing on the horizon.
  const FAR = { y0: 24, y1: 214, speed: 0.05 };
  const MID = { y0: 70, y1: 266, speed: 0.2 };
  const NEAR = { y0: 186, y1: 300, speed: 0.5 };
  const ROAD = { y0: 284, y1: 548, speed: 1.0 };

  function ridgePath(c, fn, yb) {
    c.moveTo(-2, yb);
    for (let x = -2; x <= TW + OV + 2; x += 3) c.lineTo(x, fn(x));
    c.lineTo(TW + OV + 2, yb);
    c.closePath();
  }
  function ridge(c, fn, col, B, o) {
    o = o || NO;
    const yb = FAR.y1 + 2;
    const g = c.createLinearGradient(0, o.top || 60, 0, yb);
    g.addColorStop(0, col);
    g.addColorStop(1, mix(col, B.haze, o.haze == null ? 0.45 : o.haze));
    c.fillStyle = g;
    c.beginPath(); ridgePath(c, fn, yb); c.fill();
    if (o.rim !== false) {
      c.strokeStyle = rgba(shade(col, 0.28), o.rimA || 0.7); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(-2, fn(-2));
      for (let x = -2; x <= TW + OV + 2; x += 3) c.lineTo(x, fn(x) + 0.6);
      c.stroke();
    }
  }
  function genFar(c, B, key) {
    const H = 205;
    const anchors = [];
    if (key === 'argos') {
      const a = pnoise(11, [2, 1, 3, 0.8, 5, 0.45, 8, 0.25]), b = pnoise(12, [1, 1, 3, 0.5, 6, 0.3]);
      const mesa = (x) => { const p = smooth01((a(x) - 0.15) / 0.18); return H - 6 - p * (46 + 16 * b(x)) - 4 * Math.abs(Math.sin(x * 0.05)); };
      ridge(c, mesa, B.far[0], B, { haze: 0.5 });
      c.save(); c.beginPath(); ridgePath(c, mesa, FAR.y1 + 2); c.clip();
      c.strokeStyle = rgba(shade(B.far[0], 0.25), 0.35); c.lineWidth = 1.2;
      for (const yy of [H - 38, H - 30, H - 22]) { c.beginPath(); c.moveTo(0, yy); c.lineTo(TW + OV, yy + 0.5); c.stroke(); }
      c.restore();
      const hills = pnoise(13, [3, 1, 7, 0.4, 13, 0.18]);
      ridge(c, (x) => H - 4 - 10 * (0.6 + 0.4 * hills(x)), B.far[1], B, { haze: 0.35 });
    } else if (key === 'thessaly') {
      const a = pnoise(21, [1, 1, 2, 0.7, 4, 0.35, 9, 0.12]);
      ridge(c, (x) => H - 34 - 26 * a(x), B.far[0], B, { haze: 0.55 });
      const b = pnoise(22, [2, 1, 5, 0.4, 11, 0.15]);
      ridge(c, (x) => H - 8 - 7 * (0.6 + 0.4 * b(x)), B.far[1], B, { haze: 0.4 });
    } else if (key === 'obsidian') {
      const a = pnoise(31, [2, 1, 5, 0.6, 11, 0.35, 23, 0.2]);
      const cliff = (x) => H - 70 - 60 * Math.abs(a(x)) - 8 * Math.abs(Math.sin(x * 0.11));
      ridge(c, cliff, B.far[0], B, { haze: 0.5, top: 30 });
      c.save(); c.beginPath(); ridgePath(c, cliff, FAR.y1 + 2); c.clip();
      c.strokeStyle = rgba('#000000', 0.25); c.lineWidth = 1;
      for (let i = 0; i < 40; i++) { const xx = (i * 97) % TW; c.beginPath(); c.moveTo(xx, 60); c.lineTo(xx + 6, H); c.stroke(); }
      c.restore();
      const b = pnoise(32, [3, 1, 8, 0.5, 17, 0.25]);
      const front = (x) => H - 26 - 22 * Math.abs(b(x));
      ridge(c, front, B.far[1], B, { haze: 0.3 });
    } else if (key === 'groves') {
      const a = pnoise(41, [1, 1, 3, 0.6, 6, 0.25]);
      ridge(c, (x) => H - 30 - 18 * a(x), B.far[0], B, { haze: 0.55 });
      const b = pnoise(42, [2, 1, 5, 0.5, 9, 0.2]);
      const fr = (x) => H - 12 - 9 * (0.5 + 0.5 * b(x));
      ridge(c, fr, B.far[1], B, { haze: 0.35 });
      c.fillStyle = mix(B.far[1], '#1A1020', 0.25);
      for (let x = 10; x < TW - 10; x += 9 + (hash(x) * 9 | 0)) {
        const y = fr(x), r = 2.5 + hash(x + 7) * 2;
        c.beginPath(); circ(c, x, y - r * 0.8, r); c.fill();
        c.fillRect(x - 0.5, y - r * 0.5, 1, r);
      }
    } else if (key === 'etna') {
      const a = pnoise(51, [2, 1, 5, 0.5, 13, 0.2]);
      ridge(c, (x) => H - 18 - 14 * a(x), B.far[0], B, { haze: 0.4 });
      pVolcano(c, 560, H + 2, B);
      anchors.push({ k: 'plume', x: 560, y: H - 140, p: 0 });
      const b = pnoise(52, [3, 1, 7, 0.5, 15, 0.2]);
      ridge(c, (x) => H - 6 - 6 * (0.5 + 0.5 * b(x)), B.far[1], B, { haze: 0.3 });
    } else { // broken_gates
      const a = pnoise(61, [2, 1, 4, 0.5, 9, 0.2]);
      ridge(c, (x) => H - 16 - 14 * a(x), B.far[0], B, { haze: 0.35, rimA: 0.4 });
      pGate(c, 560, H + 4, B);
      anchors.push({ k: 'mist', x: 560, y: H - 6, p: 0, s: 1.6 });
      anchors.push({ k: 'mist', x: 470, y: H - 2, p: 0.4, s: 1.0 });
      anchors.push({ k: 'mist', x: 660, y: H - 2, p: 0.7, s: 1.1 });
      const b = pnoise(62, [3, 1, 8, 0.4]);
      ridge(c, (x) => H - 4 - 5 * (0.5 + 0.5 * b(x)), B.far[1], B, { haze: 0.25, rimA: 0.3 });
    }
    return anchors;
  }

  // Mid (layer 2, speed 0.2): ruins and set pieces on the plain, hazed toward the horizon.
  function genMid(c, B, key, v) {
    const R = rng(1000 + BIOME_ORDER.indexOf(key) * 31 + v * 7);
    const A = [];
    const base = () => 232 + R() * 20;
    if (key === 'argos') {
      const xs = slots(R, 5, 60);
      const order = v ? ['temple', 'mound', 'head', 'column', 'mound'] : ['mound', 'column', 'temple', 'drums', 'head'];
      xs.forEach((x, i) => {
        const by = base(), s = 0.75 + (by - 232) / 80;
        const k = order[i];
        if (k === 'temple') pTemple(c, x, by, s, B.accent, R);
        else if (k === 'column') { pColumn(c, x, by, (34 + R() * 16) * s, 3.4 * s, B.accent, { broken: 2 }); pDrum(c, x + 16 * s, by, 3 * s, 9 * s, B.accent); }
        else if (k === 'drums') { pDrum(c, x - 8, by, 3.2 * s, 10 * s, B.accent); pDrum(c, x + 9, by + 1, 3 * s, 8 * s, B.accent); pStele(c, x + 22, by, 16 * s, '#B8A88E', { tilt: 0.1 }); }
        else if (k === 'head') pBronzeHead(c, x, by, s, B);
        else { pGraveMound(c, x, by, s, B, R); A.push({ k: 'smoke', x: x + 2, y: by - 12 * s, p: R() }); A.push({ k: 'wisp', x: x - 6, y: by - 10 * s, p: R() }); }
      });
    } else if (key === 'thessaly') {
      const xs = slots(R, 5, 55);
      const order = v ? ['warrior', 'pillar', 'centaur', 'warrior', 'pillar'] : ['centaur', 'warrior', 'pillar', 'warrior', 'centaur'];
      xs.forEach((x, i) => {
        const by = base(), s = 0.75 + (by - 232) / 80;
        const k = order[i];
        if (k === 'warrior') { pStoneWarrior(c, x, by, s, B.accent); if (R() < 0.5) pStoneWarrior(c, x + 22 * s, by + 2, s * 0.92, shade(B.accent, 0.08)); }
        else if (k === 'pillar') { pSaltPillar(c, x, by, 30 * s, s); pSaltPillar(c, x + 11 * s, by + 1, 18 * s, s * 0.8); }
        else pCentaurBones(c, x, by, s, B.bone, R);
      });
    } else if (key === 'obsidian') {
      if (v === 0) {
        pRockPillar(c, 250, 250, 120, 46, '#5A2020');
        pRockPillar(c, 470, 248, 104, 40, '#4E1C1E');
        pRopeBridge(c, 262, 462, 146, B);
        pSpire(c, 640, 250, 60, 1); pSpire(c, 660, 252, 38, 0.8);
        pRockPillar(c, 860, 252, 70, 36, '#5A2020');
        pSpire(c, 110, 252, 44, 0.9);
      } else {
        pRockPillar(c, 180, 252, 86, 40, '#4E1C1E');
        pSpire(c, 330, 250, 66, 1.1); pSpire(c, 352, 252, 34, 0.8);
        pRockPillar(c, 560, 248, 124, 44, '#5A2020');
        pRockPillar(c, 790, 250, 112, 42, '#4E1C1E');
        pRopeBridge(c, 572, 778, 140, B);
      }
    } else if (key === 'groves') {
      const xs = slots(R, 6, 50);
      const order = v ? ['tree', 'burn', 'farm', 'tree', 'tree', 'burn'] : ['burn', 'tree', 'tree', 'farm', 'burn', 'tree'];
      xs.forEach((x, i) => {
        const by = base(), s = 0.85 + (by - 232) / 60;
        const k = order[i];
        if (k === 'farm') pFarmstead(c, x, by, s, B, R);
        else {
          const burn = k === 'burn';
          pOlive(c, x, by, s, B, R, burn);
          if (burn) { A.push({ k: 'flame', x: x - 5 * s, y: by - 30 * s, p: R(), s: s }); A.push({ k: 'flame', x: x + 6 * s, y: by - 33 * s, p: R(), s: s * 0.8 }); A.push({ k: 'smoke', x: x, y: by - 40 * s, p: R() }); }
        }
      });
    } else if (key === 'etna') {
      const xs = slots(R, 4, 70);
      const order = v ? ['chimney', 'rocks', 'chimney', 'cone'] : ['rocks', 'chimney', 'cone', 'chimney'];
      xs.forEach((x, i) => {
        const by = base(), s = 0.85 + (by - 232) / 70;
        const k = order[i];
        if (k === 'chimney') { const h = (56 + R() * 20) * s; pChimney(c, x, by, h, s); A.push({ k: 'smoke', x: x + 9.5 * s, y: by - h - 6, p: R(), s: 1.4 }); }
        else if (k === 'cone') { pMound(c, x, by, 70 * s, 26 * s, '#2E2424', { ink: 1 }); bakedGlow(c, x, by - 25 * s, 14, '#FF5A1A', 0.5); A.push({ k: 'smoke', x: x, y: by - 26 * s, p: R() }); }
        else { pRock(c, x, by, 40 * s, 22 * s, '#2A2224', R); pRock(c, x + 20 * s, by + 1, 22 * s, 12 * s, '#322A2A', R); }
      });
    } else { // broken_gates
      const xs = slots(R, 6, 50);
      const order = v ? ['cypress', 'tomb', 'stelae', 'cypress', 'meadow', 'stelae'] : ['stelae', 'cypress', 'meadow', 'tomb', 'cypress', 'meadow'];
      xs.forEach((x, i) => {
        const by = base(), s = 0.8 + (by - 232) / 70;
        const k = order[i];
        if (k === 'cypress') { pCypress(c, x, by, (50 + R() * 20) * s, '#1A2420'); pCypress(c, x + 12 * s, by + 1, (34 + R() * 10) * s, '#1E2A24'); }
        else if (k === 'tomb') { pTomb(c, x, by, s, B); A.push({ k: 'wisp', x: x, y: by - 8 * s, p: R() }); }
        else if (k === 'stelae') { pStele(c, x - 8, by, 18 * s, '#5E5E6A', { tilt: -0.12 }); pStele(c, x + 7, by + 1, 13 * s, '#54545E', { tilt: 0.2 }); }
        else for (let j = 0; j < 3; j++) pAsphodel(c, x + (j - 1) * 12 * s, by + j, 0.7 * s, B, R);
      });
    }
    // aerial perspective: tint everything drawn toward the haze colour
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(B.haze, key === 'broken_gates' ? 0.12 : 0.22); c.fillRect(-10, MID.y0 - 10, TW + OV + 20, MID.y1 - MID.y0 + 20); c.restore();
    return A;
  }

  // Near (layer 3, speed 0.5): verge rocks, trees, bones and flowers just beyond the road.
  function genNear(c, B, key, v) {
    const R = rng(2000 + BIOME_ORDER.indexOf(key) * 37 + v * 11);
    const A = [];
    const n = 9;
    const xs = slots(R, n, 40, 0.8);
    xs.forEach((x, i) => {
      const by = 270 + R() * 24, s = 0.9 + (by - 270) / 70;
      const pick = hash(i * 13 + v * 101 + key.length) * 10 | 0;
      if (key === 'argos') {
        if (pick < 3) pRock(c, x, by, (16 + R() * 16) * s, (9 + R() * 8) * s, shade(B.verge, 0.05), R);
        else if (pick < 5) pTree(c, x, by, (40 + R() * 20) * s, '#4A3020', R);
        else if (pick < 7) pBones(c, x, by, s, '#D9D2BC', R);
        else { pTuft(c, x, by, 8 * s, '#B98A3A', R); pTuft(c, x + 7, by + 1, 6 * s, '#A87A30', R); }
      } else if (key === 'thessaly') {
        if (pick < 4) { pRock(c, x, by, (14 + R() * 12) * s, (5 + R() * 4) * s, '#F2F0EA', R, { inkCol: '#6A6458' }); pRock(c, x + 10 * s, by + 1, 8 * s, 3 * s, '#E4E0D6', R, { inkCol: '#6A6458' }); }
        else if (pick < 6) pBones(c, x, by, s, '#D9D2BC', R);
        else if (pick < 8) pTuft(c, x, by, 7 * s, '#8A9488', R, 7);
        else pStoneWarrior(c, x, by, 0.55 * s, '#A8ACB0');
      } else if (key === 'obsidian') {
        if (pick < 4) pRock(c, x, by, (18 + R() * 16) * s, (10 + R() * 10) * s, '#6A2A22', R);
        else if (pick < 7) { pSpire(c, x, by, (16 + R() * 14) * s, 0.6 * s); pSpire(c, x + 8 * s, by + 1, (10 + R() * 8) * s, 0.45 * s); }
        else pRock(c, x, by, 22 * s, 9 * s, '#3A1A1A', R);
      } else if (key === 'groves') {
        if (pick < 3) pOpenGrave(c, x, by, s, B, R);
        else if (pick < 5) pRock(c, x, by, (12 + R() * 10) * s, (7 + R() * 5) * s, '#6A5C4A', R);
        else if (pick < 7) pTree(c, x, by, (30 + R() * 14) * s, '#3A2A20', R, { depth: 3 });
        else { pTuft(c, x, by, 9 * s, '#5A6A3A', R, 6); pTuft(c, x + 8, by + 1, 7 * s, '#4A5A32', R); }
      } else if (key === 'etna') {
        if (pick < 5) {
          const w = (18 + R() * 18) * s, h = (10 + R() * 10) * s;
          pRock(c, x, by, w, h, '#2A2224', R, { inkCol: '#000000' });
          c.strokeStyle = '#FF6A2A'; c.lineWidth = 1;
          c.beginPath(); c.moveTo(x - w * 0.2, by - h * 0.7); c.lineTo(x, by - h * 0.35); c.lineTo(x - w * 0.05, by); c.stroke();
          bakedGlow(c, x, by - h * 0.35, 8, '#FF5A1A', 0.35);
        } else if (pick < 7) pTree(c, x, by, (24 + R() * 14) * s, '#1A1212', R, { depth: 2 });
        else { pMound(c, x, by, 22 * s, 6 * s, '#3A302E', { ink: 0.9 }); A.push({ k: 'ember', x: x, y: by - 4, p: R() }); }
      } else {
        if (pick < 5) { pAsphodel(c, x, by, s, B, R); pAsphodel(c, x + 10 * s, by + 2, 0.8 * s, B, R); }
        else if (pick < 7) pRock(c, x, by, (14 + R() * 10) * s, (6 + R() * 6) * s, '#4A4E48', R);
        else if (pick < 8) pSkull(c, x, by, 1.3 * s, '#C8C2AC');
        else pStele(c, x, by, 16 * s, '#5A5A64', { tilt: (R() - 0.5) * 0.5 });
      }
    });
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = rgba(B.haze, 0.08); c.fillRect(-10, NEAR.y0 - 10, TW + OV + 20, NEAR.y1 - NEAR.y0 + 20); c.restore();
    return A;
  }

  // Road (layer 4, speed 1.0): far verge lip, packed road with two ruts, pebbles, cracks, near verge.
  function genRoad(c, B, key) {
    const R = rng(3000 + BIOME_ORDER.indexOf(key) * 41);
    const W = TW + OV;
    // far verge strip and the darker lip at roadTop
    c.fillStyle = B.ground[1]; c.fillRect(-2, ROAD.y0, W + 4, 300 - ROAD.y0 + 1);
    const lip = pnoise(71, [9, 1, 23, 0.5, 51, 0.3]);
    // road body with vertical shading
    const g = c.createLinearGradient(0, 300, 0, 512);
    g.addColorStop(0, shade(B.road, -0.22)); g.addColorStop(0.12, shade(B.road, -0.04)); g.addColorStop(0.5, shade(B.road, 0.05));
    g.addColorStop(0.9, B.road); g.addColorStop(1, shade(B.road, -0.12));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(-2, 512);
    for (let x = -2; x <= W + 2; x += 4) c.lineTo(x, 299 + lip(x) * 0.9);
    c.lineTo(W + 2, 512); c.closePath(); c.fill();
    c.strokeStyle = rgba(shade(B.road, -0.45), 0.85); c.lineWidth = 2.2;
    c.beginPath(); for (let x = -2; x <= W + 2; x += 4) { const y = 300 + lip(x) * 0.9; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    // packed-earth blotches
    for (let i = 0; i < 90; i++) {
      const x = R() * TW, y = 306 + R() * 196, rx = 8 + R() * 26, ry = 2 + R() * 5;
      const col = R() < 0.5 ? shade(B.road, -0.1) : shade(B.road, 0.1);
      const a = 0.18 + R() * 0.2;
      wrapX(x, rx, (xx) => { c.fillStyle = rgba(col, a); c.beginPath(); ell(c, xx, y, rx, ry); c.fill(); });
    }
    // two wheel ruts on the lane lines (they double as lane hints)
    for (const ry of [370, 440]) {
      const wob = pnoise(80 + ry, [4, 1, 11, 0.4]);
      c.lineCap = 'round';
      c.strokeStyle = rgba(B.rut, 0.9); c.lineWidth = 4;
      c.beginPath(); for (let x = -2; x <= W + 2; x += 4) { const y = ry + wob(x) * 1.6; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
      c.strokeStyle = rgba(shade(B.rut, -0.3), 0.6); c.lineWidth = 1.2;
      c.beginPath(); for (let x = -2; x <= W + 2; x += 4) { const y = ry - 1.4 + wob(x) * 1.6; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
      c.strokeStyle = rgba(shade(B.road, 0.3), 0.55); c.lineWidth = 1;
      c.beginPath(); for (let x = -2; x <= W + 2; x += 4) { const y = ry + 2.6 + wob(x) * 1.6; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    }
    // cracks
    c.strokeStyle = rgba(shade(B.road, -0.35), 0.6); c.lineWidth = 0.9;
    for (let i = 0; i < 16; i++) {
      const x0 = 20 + R() * (TW - 40), y0 = 312 + R() * 190;
      c.beginPath(); c.moveTo(x0, y0);
      let x = x0, y = y0;
      for (let k = 0; k < 4; k++) { x += 4 + R() * 9; y += (R() - 0.5) * 6; c.lineTo(x, y); }
      c.stroke();
    }
    // pebbles (bigger toward the viewer)
    for (let i = 0; i < 70; i++) {
      const x = 8 + R() * (TW - 16), y = 306 + R() * 200, s = 0.7 + (y - 300) / 300;
      const rx = (1.4 + R() * 2.2) * s, ry = rx * (0.55 + R() * 0.2);
      oval(c, x, y, rx, ry, 0, R() < 0.5 ? B.stone : shade(B.road, -0.18), { ink: 0.7, sd: ry * 0.7, lh: 0.5 });
    }
    if (key === 'thessaly') { // salt crust polygons
      c.strokeStyle = rgba('#FFFFFF', 0.55); c.lineWidth = 1;
      for (let i = 0; i < 26; i++) {
        const x = 30 + R() * (TW - 60), y = 316 + R() * 180, r = 8 + R() * 8;
        c.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + R() * 0.3; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.35; if (k) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.stroke();
      }
    } else if (key === 'groves') { // fallen leaves
      for (let i = 0; i < 40; i++) { const x = 10 + R() * (TW - 20), y = 310 + R() * 190; c.fillStyle = rgba(R() < 0.5 ? '#6A7A4A' : '#8A6A3A', 0.7); c.beginPath(); ell(c, x, y, 1.8, 0.8, R() * 3); c.fill(); }
    } else if (key === 'obsidian') { // glassy black chips
      for (let i = 0; i < 30; i++) { const x = 10 + R() * (TW - 20), y = 310 + R() * 190; form(c, (cc) => poly(cc, [x - 2, y + 1, x, y - 2.5, x + 2.5, y + 1]), '#14101A', { ink: 0.6, sd: 0, lh: 0.6, light: '#8A7A9A' }); }
    } else if (key === 'broken_gates') { // faint grave-dust and teal flecks
      for (let i = 0; i < 24; i++) { const x = 10 + R() * (TW - 20), y = 310 + R() * 190; c.fillStyle = rgba(TEAL, 0.18); c.beginPath(); circ(c, x, y, 0.9); c.fill(); }
    }
    // near verge with an uneven top edge
    const vt = pnoise(90, [7, 1, 19, 0.6, 43, 0.4]);
    const vg = c.createLinearGradient(0, 506, 0, ROAD.y1);
    vg.addColorStop(0, B.verge); vg.addColorStop(1, shade(B.verge, -0.35));
    c.fillStyle = vg;
    c.beginPath(); c.moveTo(-2, ROAD.y1 + 2);
    for (let x = -2; x <= W + 2; x += 3) c.lineTo(x, 511 + vt(x) * 2.2);
    c.lineTo(W + 2, ROAD.y1 + 2); c.closePath(); c.fill();
    c.strokeStyle = rgba(INK, 0.8); c.lineWidth = 1.4;
    c.beginPath(); for (let x = -2; x <= W + 2; x += 3) { const y = 511 + vt(x) * 2.2; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    c.strokeStyle = rgba(shade(B.verge, 0.3), 0.6); c.lineWidth = 1;
    c.beginPath(); for (let x = -2; x <= W + 2; x += 3) { const y = 512.6 + vt(x) * 2.2; if (x < 0) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke();
    // verge dressing
    for (let i = 0; i < 26; i++) {
      const x = 14 + R() * (TW - 28), y = 518 + R() * 22;
      if (key === 'argos') pTuft(c, x, y, 6 + R() * 4, '#B98A3A', R);
      else if (key === 'thessaly') pRock(c, x, y, 8 + R() * 6, 3 + R() * 2, '#F2F0EA', R, { inkCol: '#6A6458', facet: false });
      else if (key === 'obsidian') pSpire(c, x, y, 6 + R() * 8, 0.5);
      else if (key === 'groves') pTuft(c, x, y, 7 + R() * 4, '#5A6A3A', R, 6);
      else if (key === 'etna') pRock(c, x, y, 8 + R() * 8, 3 + R() * 3, '#1E1A1A', R, { inkCol: '#000000', facet: false });
      else if (i % 2) pAsphodel(c, x, y, 0.7, B, R); else pTuft(c, x, y, 6, '#5E6E54', R);
    }
    if (key === 'etna') { // lava cracks on the verge (their glow pulses live from a second tile)
      c.strokeStyle = '#6A1A0A'; c.lineWidth = 3;
      const cr = rng(77);
      for (let i = 0; i < 8; i++) { const x0 = 40 + cr() * (TW - 80); c.beginPath(); c.moveTo(x0, 516); c.lineTo(x0 + 8, 524 + cr() * 4); c.lineTo(x0 + 4, 532); c.lineTo(x0 + 14, 544); c.stroke(); }
    }
    return [];
  }
  function genRoadGlow(c) {   // etna only: the lava cracks' glowing core, blended additively and pulsed
    const cr = rng(77);
    for (let i = 0; i < 8; i++) {
      const x0 = 40 + cr() * (TW - 80), y1 = 524 + cr() * 4;
      c.strokeStyle = rgba('#FF5A1A', 0.5); c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, 516); c.lineTo(x0 + 8, y1); c.lineTo(x0 + 4, 532); c.lineTo(x0 + 14, 544); c.stroke();
      c.strokeStyle = '#FFB060'; c.lineWidth = 1.3; c.stroke();
    }
  }

  // ================================================================== background runtime
  const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  const BG = { res: 0, used: [], warned: 0, pinA: '', pinB: '', bossT: -1e9, lastT: -1, lastWall: 0, lastKey: '', changedT: -1e9 };
  const LAYER = { far: FAR, mid: MID, near: NEAR, road: ROAD };

  function bgTile(key, layer, v, res) {
    const L = LAYER[layer];
    const r = layer === 'far' ? Math.max(0.75, res * 0.75) : res;
    let anchors = null;
    const e = cache('bg:' + key + ':' + layer + ':' + v, TW + OV, L.y1 - L.y0, (c) => {
      const B = BIOMES[key] || BIOMES.argos;
      if (layer === 'far') anchors = genFar(c, B, key);
      else if (layer === 'mid') anchors = genMid(c, B, key, v);
      else if (layer === 'near') anchors = genNear(c, B, key, v);
      else if (layer === 'road') anchors = genRoad(c, B, key);
      else genRoadGlow(c);
    }, { res: r, ax: 0, ay: -L.y0, rk: 'bg', rr: res, bk: key });
    if (anchors) e.anchors = anchors;
    return e;
  }
  function touchBiome(key) {
    const i = BG.used.indexOf(key);
    if (i === BG.used.length - 1 && i >= 0) return;
    if (i >= 0) BG.used.splice(i, 1);
    BG.used.push(key);
    while (BG.used.length > 3) uncache('bg:' + BG.used.shift() + ':');
  }
  function setBgRes(res) {
    if (BG.res === res) return;
    uncache('bg:');
    BG.res = res;
  }
  function biomeJobs(key, res) {
    const jobs = [];
    const L = [['far', 0], ['mid', 0], ['mid', 1], ['near', 0], ['near', 1], ['road', 0]];
    if (key === 'etna') L.push(['glow', 0]);
    for (const l of L) jobs.push(() => { if (BG.res === res) bgTile(key, l[0], l[1], res); });
    return jobs;
  }

  // idle queue: builds caches between frames so a new biome or enemy does not hitch
  const IDLE = [];
  let idleTimer = 0;
  function idle(fn) { IDLE.push(fn); if (!idleTimer && typeof setTimeout === 'function') idleTimer = setTimeout(runIdle, 50); }
  function runIdle() {
    idleTimer = 0;
    const t0 = now();
    while (IDLE.length && now() - t0 < 7) { const f = IDLE.shift(); try { f(); } catch (e) { /* a failed prebuild just builds lazily later */ } }
    if (IDLE.length) idleTimer = setTimeout(runIdle, 34);
  }
  const queued = Object.create(null);   // key@res -> -1 while its jobs wait, else when it was last checked
  function prebuildBiome(key, res) {
    const k = key + '@' + res, q = queued[k];
    if (q === -1 || (q !== undefined && CC.tick - q < 2000)) return;
    queued[k] = CC.tick;
    // still cached (or never evicted): nothing to do; else build it again in idle time
    if (q !== undefined && CACHE.has('bg:' + key + ':road:0@' + res) && CACHE.has('bg:' + key + ':mid:0@' + res)) return;
    queued[k] = -1;
    const jobs = biomeJobs(key, res);
    jobs.push(() => { queued[k] = CC.tick; });
    for (const j of jobs) idle(j);
  }

  // soft (non-additive) dot sprite for smoke, dust and mist
  function softSprite(col) {
    return cache('soft:' + col, 64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.5, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0));
      c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    }, { res: 1 });
  }
  function softDot(ctx, col, x, y, r, a) {
    if (a <= 0.003 || r <= 0) return;
    const e = softSprite(col);
    if (!e.canvas) return;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * clamp(a, 0, 1);
    ctx.drawImage(e.canvas, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = ga;
  }

  // ---- live anchor animations (smoke, wisps, flames, mist, plume, embers)
  const ANCH = {
    smoke(ctx, x, y, t, a) {
      const s = a.s || 1;
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.26 + i / 4 + a.p) % 1;
        const fade = ph < 0.15 ? ph / 0.15 : 1 - (ph - 0.15) / 0.85;
        softDot(ctx, '#5E5452', x + ph * 18 * s + Math.sin(t * 1.3 + i * 2) * 2, y - ph * 46 * s, (3 + ph * 10) * s, fade * 0.34);
      }
    },
    wisp(ctx, x, y, t, a) {
      const ph = (t * 0.42 + a.p) % 1;
      const px = x + Math.sin(ph * 7 + a.p * 9) * 4, py = y - ph * 34;
      const al = Math.sin(ph * Math.PI);
      drawGlow(ctx, TEAL, px, py, 7, al * 0.55);
      ctx.strokeStyle = rgba(TEAL, al * 0.8); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 5, py + 4, px + 1, py + 9); ctx.stroke();
    },
    flame(ctx, x, y, t, a) {
      const s = a.s || 1;
      drawGlow(ctx, '#FF8A2A', x, y - 3 * s, 16 * s, 0.35 + 0.1 * Math.sin(t * 11 + a.p * 7));
      for (let i = 0; i < 3; i++) {
        const fx = x + (i - 1) * 3.4 * s, h = (6 + 4 * Math.sin(t * 9 + i * 2.1 + a.p * 6)) * s * (i === 1 ? 1.3 : 1);
        const sw = Math.sin(t * 6 + i + a.p * 3) * 1.5 * s;
        ctx.fillStyle = '#FF8A2A';
        ctx.beginPath(); ctx.moveTo(fx - 2.6 * s, y); ctx.quadraticCurveTo(fx - 2.2 * s, y - h * 0.6, fx + sw, y - h); ctx.quadraticCurveTo(fx + 2.2 * s, y - h * 0.5, fx + 2.6 * s, y); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFE08A';
        ctx.beginPath(); ctx.moveTo(fx - 1.2 * s, y); ctx.quadraticCurveTo(fx - 1 * s, y - h * 0.4, fx + sw * 0.6, y - h * 0.62); ctx.quadraticCurveTo(fx + 1 * s, y - h * 0.3, fx + 1.2 * s, y); ctx.closePath(); ctx.fill();
      }
    },
    mist(ctx, x, y, t, a) {
      const s = a.s || 1;
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.07 + i / 3 + a.p) % 1;
        softDot(ctx, TEAL, x + (ph - 0.5) * 120 * s, y - 6 - Math.sin(ph * Math.PI) * 10, (22 + 10 * Math.sin(ph * Math.PI)) * s, 0.13 * Math.sin(ph * Math.PI));
      }
    },
    plume(ctx, x, y, t) {
      for (let i = 0; i < 6; i++) {
        const ph = (t * 0.05 + i / 6) % 1;
        softDot(ctx, '#2A2022', x - ph * 70 + Math.sin(t * 0.4 + i) * 4, y - ph * 90, 10 + ph * 26, (1 - ph) * 0.55);
      }
      drawGlow(ctx, '#FF5A1A', x, y + 4, 26, 0.25 + 0.1 * Math.sin(t * 2));
    },
    ember(ctx, x, y, t, a) {
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.5 + i / 3 + a.p) % 1;
        const px = x + Math.sin(ph * 5 + i) * 6, py = y - ph * 40;
        drawGlow(ctx, '#FF7A2A', px, py, 4, (1 - ph) * 0.9);
      }
    },
  };
  function drawAnchors(ctx, list, ox, t, w) {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i], x = ox + a.x;
      if (x < -140 || x > w + 140) continue;
      const f = ANCH[a.k];
      if (f) f(ctx, x, a.y, t, a);
    }
  }
  function drawLayer(ctx, key, layer, scrollX, x0, x1, res, t, w) {
    const L = LAYER[layer];
    const off = scrollX * L.speed;
    let k = Math.floor((off + x0) / TW);
    let x = k * TW - off;
    const variants = layer === 'mid' || layer === 'near' ? 2 : 1;
    const H = L.y1 - L.y0;
    const m = ctx.getTransform ? ctx.getTransform() : null;
    const upright = m && m.b === 0 && m.c === 0 && m.a > 0 && Math.abs(m.a - m.d) < 1e-6;
    let guard = 0;
    while (x < x1 && guard++ < 4) {
      const v = variants > 1 ? (hash(k * 7 + 3) < 0.5 ? 0 : 1) : 0;
      const e = bgTile(key, layer, v, res);
      if (e.canvas) {
        // a tile built at exactly the device scale is copied 1:1 at whole pixels (no per-frame resampling)
        if (upright && Math.abs(m.a - e.res) < 1e-3) {
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(e.canvas, Math.round(m.a * x + m.e), Math.round(m.d * L.y0 + m.f));
          ctx.restore();
        } else ctx.drawImage(e.canvas, x, L.y0, TW + OV, H);
      }
      if (e.anchors && e.anchors.length) drawAnchors(ctx, e.anchors, x, t, w);
      x += TW; k++;
    }
  }

  // ---- sky, sun, moon, eclipse, stars
  function sunSprite(key, B) {
    return cache('sun:' + key, B.sunR * 2 + 4, B.sunR * 2 + 4, (c) => {
      const R = B.sunR;
      const g = c.createRadialGradient(-R * 0.2, -R * 0.25, 0, 0, 0, R);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(0.35, mix(B.sun, '#FFFFFF', 0.5)); g.addColorStop(1, B.sun);
      c.fillStyle = g; c.beginPath(); circ(c, 0, 0, R); c.fill();
      if (key === 'argos' || key === 'groves' || key === 'obsidian') { // sunset bands across the disc
        c.save(); c.beginPath(); circ(c, 0, 0, R); c.clip();
        c.fillStyle = rgba(B.sky[2], 0.55);
        for (const yy of [0.35, 0.58, 0.78]) c.fillRect(-R, R * yy, R * 2, R * 0.09);
        c.restore();
      }
    }, { res: 2, ax: B.sunR + 2, ay: B.sunR + 2 });
  }
  function moonSprite() {
    return cache('moon', 44, 44, (c) => {
      const g = c.createRadialGradient(-5, -6, 0, 0, 0, 20);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#C8D0E4');
      c.fillStyle = g; c.beginPath(); circ(c, 0, 0, 20); c.fill();
      c.fillStyle = rgba('#8A94B0', 0.5);
      for (const p of [[-6, -4, 4], [5, 6, 5], [7, -8, 2.5], [-4, 9, 2]]) { c.beginPath(); circ(c, p[0], p[1], p[2]); c.fill(); }
    }, { res: 2, ax: 22, ay: 22 });
  }
  function drawSky(ctx, key, B, V, x0, x1, yTop, t, WXs) {
    const hz = V.horizonY;
    const g = ctx.createLinearGradient(0, yTop, 0, hz + 8);
    g.addColorStop(0, B.sky[0]); g.addColorStop(0.55, B.sky[1]); g.addColorStop(1, B.sky[2]);
    ctx.fillStyle = g;
    ctx.fillRect(x0, yTop, x1 - x0, hz + 12 - yTop);
    const night = WXs.night, ecl = WXs.eclipse;
    if (night > 0.01 && key !== 'broken_gates') {
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 60; i++) {
        const sx = x0 + hash(i * 5 + 1) * (x1 - x0), sy = yTop + hash(i * 5 + 2) * (hz - 40 - yTop);
        const tw = 0.55 + 0.45 * Math.sin(t * (1 + hash(i) * 2) + i);
        const r = hash(i * 5 + 3) < 0.15 ? 1.6 : 1;
        ctx.globalAlpha = night * tw;
        ctx.fillRect(sx, sy, r, r);
      }
      ctx.globalAlpha = 1;
    }
    const sx = B.sunX * V.w, sy = B.sunY;
    const day = (1 - night) * (1 - ecl);
    if (B.sun && day > 0.01) {
      drawGlow(ctx, B.sunGlow, sx, sy, B.sunR * 4.2, 0.55 * day);
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * day;
      blit(ctx, sunSprite(key, B), sx, sy, 1, false);
      ctx.globalAlpha = ga;
    }
    if (night > 0.01 && key !== 'broken_gates') {
      drawGlow(ctx, '#9AB0FF', sx, sy - 10, 60, 0.3 * night);
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * night;
      blit(ctx, moonSprite(), sx, sy - 10, 1, false);
      ctx.globalAlpha = ga;
    }
    if (ecl > 0.01) { // a black sun with a thin gold rim
      const r = Math.max(22, B.sunR);
      drawGlow(ctx, '#FFB040', sx, sy, r * 3, 0.45 * ecl);
      ctx.globalAlpha = ecl;
      ctx.fillStyle = '#050304'; ctx.beginPath(); circ(ctx, sx, sy, r); ctx.fill();
      ctx.strokeStyle = '#FFC24A'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  function drawGround(ctx, B, V, x0, x1) {
    const g = ctx.createLinearGradient(0, V.horizonY, 0, 292);
    g.addColorStop(0, B.ground[0]); g.addColorStop(1, B.ground[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x0, V.horizonY - 1, x1 - x0, 292 - V.horizonY + 1);
  }
  function drawShimmer(ctx, key, B, V, x0, x1, t, amt) {
    if (amt <= 0) return;
    const hz = V.horizonY;
    const col = key === 'thessaly' ? '#FFFFFF' : shade(B.haze, 0.3);
    for (let k = 0; k < 2; k++) {
      const y = hz + 3 + k * 8;
      ctx.fillStyle = rgba(col, (key === 'thessaly' ? 0.35 : 0.2) * amt);
      ctx.beginPath(); ctx.moveTo(x0, y + 3);
      for (let x = x0; x <= x1 + 16; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + t * (2.3 + k * 0.9) + k * 2) * 1.4);
      ctx.lineTo(x1 + 16, y + 3.4); ctx.closePath(); ctx.fill();
    }
  }
  function drawStreaks(ctx, B, scrollX, x0, x1, spd) {
    const n = 18, span = (x1 - x0) + 160;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = rgba(B.dust, pass ? 0.42 : 0.22);
      ctx.lineWidth = pass ? 1 : 2;
      ctx.beginPath();
      for (let i = pass; i < n; i += 2) {
        const base = hash(i * 3 + 1) * span, y = 308 + hash(i * 3 + 2) * 196, vk = 1.04 + hash(i * 3 + 3) * 0.22;
        let xx = (base - scrollX * vk) % span; if (xx < 0) xx += span;
        const x = x0 - 80 + xx;
        const len = (8 + spd * 0.1) * (0.6 + hash(i * 7) * 0.8);
        ctx.moveTo(x, y); ctx.lineTo(x + len, y);
      }
      ctx.stroke();
    }
  }
  function steleSprite() {
    return cache('stele', 30, 40, (c) => {
      pStele(c, 0, 0, 34, '#B8AE98', { ink: 1.4 });
      form(c, (cc) => poly(cc, [-12, 2, -12, -2, 12, -2, 12, 2]), '#8A8270', { ink: 1.2, sd: 1, lh: 0.6 });
    }, { res: 3, ax: 15, ay: 37 });
  }
  function drawSteles(ctx, scrollX, V, WXs) {
    const m = WXs.distance != null ? WXs.distance : scrollX / 10;
    const rx = WXs.focusX != null ? WXs.focusX : 0.3 * V.w;
    const n0 = Math.round(m / 500);
    for (let n = n0 - 1; n <= n0 + 1; n++) {
      if (n <= 0) continue;
      const x = rx + (n * 500 - m) * 10;
      if (x < -40 || x > V.w + 40) continue;
      blit(ctx, steleSprite(), x, 297, 1, false);
      ctx.fillStyle = '#3A3226';
      ctx.font = '700 6.5px Cinzel, "Times New Roman", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const label = String(n * 500).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      ctx.fillText(label, x, 297 - 14);
    }
  }
  function drawBridge(ctx, B, scrollX, x0, x1, a, t) {
    if (a <= 0.01) return;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
    const W = x1 - x0;
    const deep = B.dark || '#120C10';
    let g = ctx.createLinearGradient(0, 292, 0, 342);
    g.addColorStop(0, shade(B.ground[1], -0.3)); g.addColorStop(0.2, deep); g.addColorStop(1, '#050306');
    ctx.fillStyle = g; ctx.fillRect(x0, 292, W, 50);
    g = ctx.createLinearGradient(0, 470, 0, 548);
    g.addColorStop(0, '#050306'); g.addColorStop(0.6, deep); g.addColorStop(1, mix(deep, '#5A1A10', 0.5));
    ctx.fillStyle = g; ctx.fillRect(x0, 470, W, 80);
    // the deck
    ctx.fillStyle = '#6A4A30'; ctx.fillRect(x0, 338, W, 134);
    const off = ((scrollX % 14) + 14) % 14;
    ctx.strokeStyle = 'rgba(30,18,10,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = x0 - off; x < x1 + 14; x += 14) { ctx.moveTo(x, 340); ctx.lineTo(x, 470); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,170,0.08)';
    for (let x = x0 - off; x < x1 + 14; x += 28) ctx.fillRect(x + 1, 340, 6, 130);
    // bronze-banded edge beams
    for (const y of [336, 466]) {
      ctx.fillStyle = INK; ctx.fillRect(x0, y - 1, W, 8);
      ctx.fillStyle = '#7A5A3A'; ctx.fillRect(x0, y, W, 6);
      ctx.fillStyle = '#B8862E'; ctx.fillRect(x0, y + 1, W, 1.4);
    }
    // far railing: posts and a sagging rope
    const poff = ((scrollX % 64) + 64) % 64;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? (B.rope || '#8C6A3A') : INK; ctx.lineWidth = pass ? 1.4 : 3.4;
      ctx.beginPath();
      for (let x = x0 - poff; x < x1 + 64; x += 64) { ctx.moveTo(x, 336); ctx.quadraticCurveTo(x + 32, 330, x + 64, 322); }
      ctx.stroke();
    }
    for (let x = x0 - poff; x < x1 + 64; x += 64) {
      ctx.fillStyle = INK; ctx.fillRect(x - 2.6, 318, 5.2, 20);
      ctx.fillStyle = '#B8862E'; ctx.fillRect(x - 1.6, 319, 3.2, 18);
    }
    ctx.globalAlpha = ga;
  }
  function drawNearRailing(ctx, B, scrollX, x0, x1, a) {
    if (a <= 0.01) return;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
    const poff = ((scrollX % 64) + 64) % 64;
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? (B.rope || '#8C6A3A') : INK; ctx.lineWidth = pass ? 2 : 4.4;
      ctx.beginPath();
      for (let x = x0 - poff; x < x1 + 64; x += 64) { ctx.moveTo(x, 486); ctx.quadraticCurveTo(x + 32, 494, x + 64, 486); }
      ctx.stroke();
    }
    for (let x = x0 - poff; x < x1 + 64; x += 64) {
      ctx.fillStyle = INK; ctx.fillRect(x - 3.4, 480, 6.8, 30);
      ctx.fillStyle = '#B8862E'; ctx.fillRect(x - 2.2, 481, 4.4, 28);
      ctx.fillStyle = '#E0B060'; ctx.fillRect(x - 2.2, 481, 1.2, 28);
    }
    ctx.globalAlpha = ga;
  }

  // ---- weather state shared by drawBackground, drawForeground and drawEnemy
  const WX = { storm: 0, night: 0, eclipse: 0, bridge: 0, focusX: null, focusY: 405, speed: 150, distance: null, lastScroll: null, lastT: null };
  const first = function () { for (let i = 0; i < arguments.length; i++) { const v = arguments[i]; if (v != null && v === v) return v; } return null; };
  function readWeather(w, scrollX, t) {
    w = w || NO;
    WX.storm = clamp(+first(w.storm, w.dust, w.dustStorm, 0) || 0, 0, 1);
    WX.reduced = !!w.reduced;
    let night = +first(w.night, 0) || 0;
    let ecl = +first(w.eclipse, 0) || 0;
    if (w.eclipse == null) {
      if (night > 1) { ecl = clamp(night - 1, 0, 1); night = 0; }
      const leg = +w.leg || 0;
      const cyc = w.cycle != null ? +w.cycle : (leg > 0 ? Math.floor((leg - 1) / 6) + 1 : 0);
      if (cyc >= 3) { ecl = 1; night = 0; } else if (cyc === 2 && w.night == null) night = 1;
    }
    WX.eclipse = clamp(ecl, 0, 1);
    WX.night = clamp(night, 0, 1) * (1 - WX.eclipse);
    WX.bridge = clamp(+first(w.bridge, 0) || 0, 0, 1);
    const fo = w.focus || w.runner || NO;
    WX.focusX = first(w.focusX, w.cx, w.runnerX, fo.x, null);
    WX.focusY = first(w.focusY, w.cy, w.runnerY, fo.y, 405);
    WX.distance = first(w.distance, null);
    let spd = first(w.speed, null);
    if (spd != null) { spd = +spd; if (spd > 0 && spd < 40) spd *= 10; WX.speed = spd || WX.speed; }
    else if (WX.lastT != null && t > WX.lastT && t - WX.lastT < 0.5 && WX.lastScroll != null) {
      const inst = (scrollX - WX.lastScroll) / (t - WX.lastT);
      if (inst >= 0 && inst < 2000) WX.speed = lerp(WX.speed, inst, 0.12);
    }
    WX.lastScroll = scrollX; WX.lastT = t;
  }

  // ---- whole scene for one biome (used twice while crossfading)
  function drawScene(ctx, key, scrollX, t, V, x0, x1, yTop, res) {
    const B = BIOMES[key] || BIOMES.argos;
    drawSky(ctx, key, B, V, x0, x1, yTop, t, WX);
    drawLayer(ctx, key, 'far', scrollX, x0, x1, res, t, V.w);
    drawGround(ctx, B, V, x0, x1);
    drawShimmer(ctx, key, B, V, x0, x1, t, B.shimmer * (1 - WX.night * 0.7));
    drawLayer(ctx, key, 'mid', scrollX, x0, x1, res, t, V.w);
    drawLayer(ctx, key, 'near', scrollX, x0, x1, res, t, V.w);
    drawLayer(ctx, key, 'road', scrollX, x0, x1, res, t, V.w);
    if (key === 'etna') {
      const op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ga * (0.45 + 0.35 * Math.sin(t * 2.2));
      drawLayer(ctx, key, 'glow', scrollX, x0, x1, res, t, V.w);
      ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
    }
    drawSteles(ctx, scrollX, V, WX);
    drawStreaks(ctx, B, scrollX, x0, x1, WX.speed);
    drawBridge(ctx, B, scrollX, x0, x1, WX.bridge, t);
  }
  LAYER.glow = { y0: ROAD.y0, y1: ROAD.y1, speed: 1.0 };

  const SCN = { cur: null, from: null, fadeT0: 0, lastT: -1, lastWall: 0 };
  ART.drawBackground = function (ctx, scrollX, t, biomeId, weather) {
    if (!ctx) return;
    CC.tick = now();   // the cache's clock: entries drawn in the last 1.5 s are kept
    scrollX = +scrollX || 0; t = +t || 0;
    if (weather && weather.cam && +weather.cam.W > 0) {   // RESTYLE: the third-person backdrop in screen space
      ctx.save();
      try { drawBackgroundCam(ctx, scrollX, t, biomeId, weather); } catch (err) {
        if (BGV.warned++ < 3) console.warn('[art_world] drawBackground (cam) failed', err);
        const cam = weather.cam, ov = +cam.overscan || 16, hz = +cam.horizonY || cam.H * 0.3;
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#5EC8FF'; ctx.fillRect(-ov, -ov, cam.W + 2 * ov, hz + ov + 1);
        ctx.fillStyle = '#7ED957'; ctx.fillRect(-ov, hz, cam.W + 2 * ov, cam.H - hz + ov);
      }
      ctx.restore();
      return;
    }
    // the boss window that warms the next biome (below) waits while the game is paused (the hand-off card)
    if (t === BG.lastT && BG.lastWall) BG.bossT += CC.tick - BG.lastWall;
    BG.lastT = t; BG.lastWall = CC.tick;
    const V = view();
    const pad = 18;
    const x0 = -pad, x1 = V.w + pad, yTop = V.top - pad;
    ctx.save();
    try {
      readWeather(weather, scrollX, t);
      const res = resBucket(pxScale(ctx), 2);
      setBgRes(res);
      const key = biomeKey(biomeId);
      // automatic 3 s sky crossfade when the biome changes mid-run (DESIGN §8.3)
      const w = weather || NO;
      let from = null, blend = 1;
      if (w.fromBiome != null && w.blend != null && +w.blend < 1) { from = biomeKey(w.fromBiome); blend = clamp(+w.blend, 0, 1); }
      else {
        const wall = now();
        if (SCN.cur !== key) {
          if (SCN.cur && t >= SCN.lastT && t - SCN.lastT < 1 && wall - SCN.lastWall < 1500) { SCN.from = SCN.cur; SCN.fadeT0 = t; }
          else SCN.from = null;
          SCN.cur = key;
        }
        if (SCN.from) {
          if (t < SCN.fadeT0) SCN.from = null;
          else { blend = (t - SCN.fadeT0) / 3; if (blend >= 1) { SCN.from = null; blend = 1; } else from = SCN.from; }
        }
        SCN.lastT = t; SCN.lastWall = wall;
      }
      if (from && from !== key) {
        touchBiome(from); touchBiome(key);
        drawScene(ctx, from, scrollX, t, V, x0, x1, yTop, res);
        ctx.globalAlpha = smooth01(blend);
        drawScene(ctx, key, scrollX, t, V, x0, x1, yTop, res);
        ctx.globalAlpha = 1;
      } else {
        touchBiome(key);
        drawScene(ctx, key, scrollX, t, V, x0, x1, yTop, res);
      }
      // overlays over the whole background
      if (WX.storm > 0.01) { ctx.fillStyle = rgba('#8A6A44', 0.24 * WX.storm); ctx.fillRect(x0, yTop, x1 - x0, 560 - yTop); }
      if (WX.night > 0.01) { ctx.fillStyle = rgba('#0B1030', 0.35 * WX.night); ctx.fillRect(x0, yTop, x1 - x0, 560 - yTop); }
      if (WX.eclipse > 0.01) { ctx.fillStyle = rgba('#5A0A0A', 0.25 * WX.eclipse); ctx.fillRect(x0, yTop, x1 - x0, 560 - yTop); }
      // warm (and keep) the next biome's tiles only while a boss is on the road: the biome changes at the
      // Turning that follows it, and holding a second biome all leg long would double the background memory
      const nxt = BIOME_ORDER[(BIOME_ORDER.indexOf(key) + 1) % BIOME_ORDER.length];
      if (key !== BG.lastKey) { BG.lastKey = key; BG.changedT = CC.tick; }
      // (not in the first 10 s of a biome: the freed mount still on screen belongs to the Turning just passed)
      const bossNear = CC.tick - BG.bossT < 8000 && CC.tick - BG.changedT > 10000;
      BG.pinA = key; BG.pinB = bossNear ? nxt : '';
      if (bossNear) prebuildBiome(nxt, res);
      warmEnemies(res, ctx);
    } catch (err) {
      if (BG.warned++ < 3) console.warn('[art_world] drawBackground failed', err);
      ctx.fillStyle = '#2B1B3D'; ctx.fillRect(x0, yTop, x1 - x0, 300 - yTop);
      ctx.fillStyle = '#D9A066'; ctx.fillRect(x0, 300, x1 - x0, 248);
    }
    ctx.restore();
  };

  // ================================================================== FOREGROUND (layer 5 and weather on top of entities)
  function fragmentSprite() {
    return cache('fgfrag', 70, 36, (c) => {
      pDrum(c, -8, 0, 9, 30, '#6A5A4A', { ink: 2 });
      pRock(c, 18, 0, 26, 14, '#4A3E34', rng(5), { ink: 2 });
    }, { res: 2, ax: 35, ay: 30 });
  }
  function stormMask() {
    // one pre-rendered radial mask: clear inside r 280 around the chariot, brown outside
    return cache('stormmask', 2200, 2000, (c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1100);
      const col = '#6E4E30';
      g.addColorStop(0, rgba(col, 0)); g.addColorStop(240 / 1100, rgba(col, 0));
      g.addColorStop(320 / 1100, rgba(col, 1)); g.addColorStop(1, rgba(col, 1));
      c.fillStyle = g; c.fillRect(-1100, -1000, 2200, 2000);
    }, { res: 0.25, ax: 1100, ay: 1000 });
  }
  ART.drawForeground = function (ctx, scrollX, t, biomeId, weather) {
    if (!ctx) return;
    scrollX = +scrollX || 0; t = +t || 0;
    if (weather && weather.cam && +weather.cam.W > 0) {
      ctx.save();
      try { drawForegroundCam(ctx, scrollX, t, biomeId, weather); } catch (err) {
        if (BGV.warned++ < 3) console.warn('[art_world] drawForeground (cam) failed', err);
      }
      ctx.restore();
      return;
    }
    const V = view();
    const x0 = -18, x1 = V.w + 18, yTop = V.top - 18;
    ctx.save();
    try {
      if (weather) readWeatherLite(weather);
      const key = biomeKey(biomeId);
      const B = BIOMES[key] || BIOMES.argos;
      drawNearRailing(ctx, B, scrollX, x0, x1, WX.bridge);
      // the odd column fragment rushing past below the road (never over the chariot box)
      const fo = scrollX * 1.3, span = 1900;
      const k0 = Math.floor(fo / span);
      for (let k = k0; k <= k0 + 1; k++) {
        if (hash(k * 11 + 5) < 0.45) continue;
        const fx = k * span + 200 + hash(k * 3) * (span - 400) - fo;
        if (fx < -60 || fx > V.w + 60) continue;
        ctx.globalAlpha = 0.6;
        blit(ctx, fragmentSprite(), fx, 552, 1, hash(k) < 0.5);
        ctx.globalAlpha = 1;
      }
      // dust motes (max 20)
      const span2 = (x1 - x0) + 60;
      ctx.fillStyle = rgba(B.dust, 0.38);
      ctx.beginPath();
      for (let i = 0; i < 20; i++) {
        const hb = hash(i * 9 + 2);
        let xx = (hb * span2 - scrollX * 1.3 * (0.8 + 0.4 * hash(i * 9 + 3)) - t * 12) % span2; if (xx < 0) xx += span2;
        const x = x0 - 30 + xx, y = 290 + hash(i * 9 + 4) * 250 + Math.sin(t * 0.8 + i) * 6;
        const r = 0.9 + hash(i * 9 + 5) * 1.6;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
      // wind streaks (many more in a dust storm)
      const ns = 6 + Math.round(WX.storm * 26);
      ctx.lineCap = 'round';
      ctx.strokeStyle = WX.storm > 0.05 ? rgba('#D8B080', 0.16 + 0.22 * WX.storm) : rgba(B.dust, 0.14);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < ns; i++) {
        let xx = (hash(i * 13 + 7) * span2 - scrollX * 1.6 - t * (140 + 200 * WX.storm)) % span2; if (xx < 0) xx += span2;
        const x = x0 - 30 + xx, y = yTop + 40 + hash(i * 13 + 8) * (540 - yTop - 40);
        const len = 30 + hash(i * 13 + 9) * 70;
        ctx.moveTo(x, y); ctx.lineTo(x + len, y + len * 0.04);
      }
      ctx.stroke();
      if (key === 'etna') { // embers drifting up across the scene
        for (let i = 0; i < 10; i++) {
          const ph = (t * (0.12 + hash(i) * 0.1) + hash(i * 7 + 1)) % 1;
          let xx = (hash(i * 5 + 3) * span2 - scrollX * 0.9 - ph * 60) % span2; if (xx < 0) xx += span2;
          drawGlow(ctx, '#FF7A2A', x0 - 30 + xx, 540 - ph * (560 - yTop), 3.2, Math.sin(ph * Math.PI) * 0.9);
        }
      }
      // dust storm: one radial mask, swirling clouds, darker edges
      if (WX.storm > 0.01) {
        const fx = WX.focusX != null ? WX.focusX : 0.3 * V.w, fy = WX.focusY != null ? WX.focusY : 405;
        for (let i = 0; i < 8; i++) {
          let xx = (hash(i * 17 + 1) * span2 * 1.4 - t * (160 + hash(i) * 120) - scrollX * 0.4) % (span2 * 1.4); if (xx < 0) xx += span2 * 1.4;
          softDot(ctx, '#9A7650', x0 - 120 + xx, yTop + 80 + hash(i * 17 + 2) * (560 - yTop - 80), 70 + hash(i * 17 + 3) * 60, 0.22 * WX.storm);
        }
        const m = stormMask();
        if (m.canvas) {
          ctx.globalAlpha = 0.45 * WX.storm;
          ctx.drawImage(m.canvas, fx - m.ax, fy - m.ay, m.w, m.h);
          ctx.globalAlpha = 1;
        }
      }
      if (WX.night > 0.01) { ctx.fillStyle = rgba('#0B1030', 0.12 * WX.night); ctx.fillRect(x0, yTop, x1 - x0, 560 - yTop); }
      if (WX.eclipse > 0.01) { ctx.fillStyle = rgba('#5A0A0A', 0.08 * WX.eclipse); ctx.fillRect(x0, yTop, x1 - x0, 560 - yTop); }
    } catch (err) {
      if (BG.warned++ < 3) console.warn('[art_world] drawForeground failed', err);
    }
    ctx.restore();
  };
  // the foreground may be drawn without a fresh background call (title art, tests)
  function readWeatherLite(w) {
    WX.storm = clamp(+first(w.storm, w.dust, w.dustStorm, WX.storm) || 0, 0, 1);
    if (w.bridge != null) WX.bridge = clamp(+w.bridge || 0, 0, 1);
    const fo = w.focus || w.runner || NO;
    const fx = first(w.focusX, w.cx, w.runnerX, fo.x, null);
    if (fx != null) { WX.focusX = fx; WX.focusY = first(w.focusY, w.cy, w.runnerY, fo.y, 405); }
    if (w.night != null || w.eclipse != null || w.leg != null || w.cycle != null) {
      const keepScroll = WX.lastScroll, keepT = WX.lastT, keepSpeed = WX.speed;
      readWeather(w, keepScroll || 0, keepT || 0);
      WX.lastScroll = keepScroll; WX.lastT = keepT; WX.speed = keepSpeed;
    }
  }

  // ================================================================== ENEMIES (DESIGN §6, §14.4, §14.6)
  // Each enemy is drawn facing right with its origin at the ground point (flyers: at the body centre),
  // cached per state frame and scale bucket, and mirrored with ctx.scale(-1, 1) to face left.
  const BONE = '#D9D2BC', BONE_SH = '#9E957C';
  const EN = Object.create(null);

  // a tube through joints with a radius per joint, as one closed outline (limbs, necks, tails, serpents)
  function tube(c, p, w) {
    const n = p.length >> 1;
    const L = [], Rr = [];
    for (let i = 0; i < n; i++) {
      let dx, dy;
      if (i === 0) { dx = p[2] - p[0]; dy = p[3] - p[1]; }
      else if (i === n - 1) { dx = p[i * 2] - p[i * 2 - 2]; dy = p[i * 2 + 1] - p[i * 2 - 1]; }
      else { dx = p[i * 2 + 2] - p[i * 2 - 2]; dy = p[i * 2 + 3] - p[i * 2 - 1]; }
      const d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
      L.push(p[i * 2] + nx * w[i], p[i * 2 + 1] + ny * w[i]);
      Rr.push(p[i * 2] - nx * w[i], p[i * 2 + 1] - ny * w[i]);
    }
    const ex = p[n * 2 - 2] - p[n * 2 - 4], ey = p[n * 2 - 1] - p[n * 2 - 3], ed = Math.hypot(ex, ey) || 1;
    const sx = p[0] - p[2], sy = p[1] - p[3], sdd = Math.hypot(sx, sy) || 1;
    const out = L.slice();
    out.push(p[n * 2 - 2] + ex / ed * w[n - 1] * 0.9, p[n * 2 - 1] + ey / ed * w[n - 1] * 0.9);
    for (let i = n - 1; i >= 0; i--) out.push(Rr[i * 2], Rr[i * 2 + 1]);
    out.push(p[0] + sx / sdd * w[0] * 0.9, p[1] + sy / sdd * w[0] * 0.9);
    spline(c, out, true);
  }
  const tubeF = (c, p, w, col, o) => form(c, (cc) => tube(cc, p, w), col, o);
  function boneL(c, x1, y1, x2, y2, w, knob, ink) {
    limb(c, x1, y1, x2, y2, w * 0.5, w * 0.42, BONE, { ink: ink || 1.3, sd: w * 0.45, lh: 0.4, shadow: BONE_SH });
    if (knob) oval(c, x2, y2, w * 0.62, w * 0.62, 0, BONE, { ink: (ink || 1.3) * 0.85, sd: w * 0.35, lh: 0.3, shadow: BONE_SH });
  }
  // a two-segment limb through a joint; returns [kneeX, kneeY, endX, endY]
  function limb2(c, hx, hy, a1, l1, a2, l2, r1, r2, r3, col, o) {
    const k = joint(hx, hy, l1, a1), f = joint(k[0], k[1], l2, a2);
    tubeF(c, [hx, hy, k[0], k[1], f[0], f[1]], [r1, r2, r3], col, o);
    return [k[0], k[1], f[0], f[1]];
  }
  function hoof(c, x, y, a, s, col) {
    c.save(); c.translate(x, y); c.rotate(-a);
    form(c, (cc) => poly(cc, [-2.2 * s, -2.4 * s, 2.4 * s, -2.4 * s, 3.2 * s, 1.2 * s, -2.6 * s, 1.2 * s]), col || '#16121A', { ink: 1.1, sd: 0.8, lh: 0.6 });
    c.restore();
  }
  // gallop leg angles for one leg at phase q (radians): [upper, lower]
  function gallop(q, front, k) {
    k = k || 1;
    if (front) {
      const a1 = 0.12 + 0.62 * Math.sin(q) * k;
      const lift = Math.max(0, Math.sin(q + 1.6));
      return [a1, a1 - (0.1 + 1.5 * lift) * k];
    }
    const a1 = -0.32 + 0.55 * Math.sin(q) * k;
    const lift = Math.max(0, Math.sin(q + 1.6));
    return [a1, a1 + (0.55 + 0.9 * lift) * k];
  }
  function teethRow(c, x0, y0, x1, y1, n, h, col) {
    c.fillStyle = col || '#F2EEDC';
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      const ax = lerp(x0, x1, u0), ay = lerp(y0, y1, u0), bx = lerp(x0, x1, u1), by = lerp(y0, y1, u1);
      c.moveTo(ax, ay); c.lineTo((ax + bx) / 2, (ay + by) / 2 + h); c.lineTo(bx, by); c.closePath();
    }
    c.fill();
  }

  function defEnemy(id, o) {
    o.id = id;
    o.bw = o.box[2] - o.box[0] + 8;
    o.bh = o.box[3] - o.box[1] + 8;
    o.ax = -(o.box[0] - 4);
    o.ay = -(o.box[1] - 4);
    o.top = o.top || -o.box[1];
    o.fps = o.fps || {};
    o.alias = o.alias || {};
    EN[id] = o;
    return o;
  }

  // ------------------------------------------------------------------ spartos: Spartoi Skeleton
  function drawSpartos(c, st, f, n) {
    const p = (f / n) * TAU;
    let lean = 0.08, bob = 0, spearX = 0, spearA = -0.3, shieldDY = 0;
    let qN = p, qF = p + Math.PI, stride = 1;
    if (st === 'run') bob = -1.3 * Math.abs(Math.sin(p));
    if (st === 'atk') { lean = f ? 0.3 : 0.02; spearX = f ? 8 : -5; spearA = f ? -0.05 : -0.4; qN = 0.9; qF = -0.9 + Math.PI; stride = 0.9; }
    if (st === 'hurt') { lean = -0.25; spearX = -4; spearA = -0.75; shieldDY = -3; qN = -0.6; qF = 2.2; stride = 0.7; }
    const hipX = 0, hipY = -14 + bob;
    const legA = (q) => { const a1 = 0.72 * Math.sin(q) * stride; return [a1, a1 - (0.15 + 1.0 * Math.max(0, Math.cos(q))) * stride]; };
    c.save();
    // far leg
    let a = legA(qF);
    let k = joint(hipX - 1, hipY, 7, a[0]), ft = joint(k[0], k[1], 7.5, a[1]);
    c.globalAlpha = 1;
    boneL(c, hipX - 1, hipY, k[0], k[1], 2.2, true, 1.2); boneL(c, k[0], k[1], ft[0], ft[1], 1.9, false, 1.2);
    boneL(c, ft[0] - 1, ft[1], ft[0] + 3.2, ft[1] + 0.2, 1.6, false, 1.1);
    // torso lean around the hips
    c.translate(hipX, hipY); c.rotate(lean); c.translate(-hipX, -hipY);
    const nx = 1.5, ny = hipY - 11;
    // far arm and spear
    const hand = [1 + spearX * 0.6, ny + 7];
    boneL(c, nx - 0.5, ny + 1, nx - 3 + spearX * 0.3, ny + 6, 1.7, true, 1.1);
    boneL(c, nx - 3 + spearX * 0.3, ny + 6, hand[0], hand[1], 1.5, false, 1.1);
    c.save(); c.translate(hand[0], hand[1]); c.rotate(spearA);
    limb(c, -12, 0, 16, 0, 0.9, 0.9, '#6A4A2E', { ink: 1.1, sd: 0.6, lh: 0.4 });
    form(c, (cc) => poly(cc, [15, -2.2, 22, 0, 15, 2.2]), '#C08A3A', { ink: 1.1, sd: 0.8, lh: 0.6 });
    c.restore();
    // spine, then the ribcage: a dark chest hollow crossed by 4 bone-white ribs and a sternum, left clear of the
    // (smaller, lower) shield so the skeleton reads at play size
    boneL(c, hipX, hipY, nx, ny, 2.1, false, 1.2);
    c.fillStyle = rgba(INK, 0.62);
    c.beginPath(); ell(c, nx + 2.6, ny + 5, 3.6, 4.6, 0.1); c.fill();
    for (let i = 0; i < 4; i++) {
      const ry = ny + 1.8 + i * 2.3, rx0 = lerp(nx, hipX, (i + 1) / 7);
      inkLine(c, (cc) => { cc.moveTo(rx0 - 0.4, ry); cc.quadraticCurveTo(nx + 6.8 - i * 0.5, ry - 1.2, nx + 5.6 - i * 0.55, ry + 1.9); }, 1.6, BONE, 0.8);
    }
    inkLine(c, (cc) => { cc.moveTo(nx + 6, ny + 1.4); cc.lineTo(nx + 4.6, ny + 8.2); }, 1.2, BONE, 0.7);
    form(c, (cc) => { cc.moveTo(hipX - 3.6, hipY - 1); cc.quadraticCurveTo(hipX, hipY - 3.4, hipX + 3.4, hipY - 1); cc.quadraticCurveTo(hipX + 1, hipY + 2, hipX - 3.6, hipY - 1); cc.closePath(); }, BONE, { ink: 1.2, sd: 1, lh: 0.4, shadow: BONE_SH });
    // the bare skull: two dark sockets with teal eye-sparks, a nose hole, a grinning row of teeth over a
    // hanging jaw; the rusted crestless helmet sits back on the crown like a cap, leaving the face open
    const hx = nx + 2, hy = ny - 4.6;
    blob(c, [hx - 4, hy + 1.2, hx - 4.2, hy - 3, hx - 0.4, hy - 5.8, hx + 4, hy - 4.6, hx + 6, hy - 0.8, hx + 5.6, hy + 2.6, hx + 2.6, hy + 3.4, hx - 0.6, hy + 3.4], BONE, { ink: 1.3, sd: 1.2, lh: 0.5, shadow: BONE_SH });
    form(c, (cc) => poly(cc, [hx - 0.2, hy + 3.2, hx + 5.4, hy + 3.2, hx + 5, hy + 6, hx + 1.2, hy + 6.2, hx - 0.8, hy + 4.4]), BONE, { ink: 1.1, sd: 0.8, lh: 0.3, shadow: BONE_SH });
    c.fillStyle = INK;
    c.beginPath(); ell(c, hx + 3.6, hy - 0.2, 1.75, 2); ell(c, hx + 0.3, hy - 0.2, 1.2, 1.7); poly(c, [hx + 5.3, hy + 0.9, hx + 5.9, hy + 2.2, hx + 4.6, hy + 2.2]); c.fill();
    c.fillRect(hx + 0.4, hy + 2.7, 5.2, 1.1);
    c.fillStyle = '#F4F0E0';
    for (let i = 0; i < 4; i++) { c.fillRect(hx + 0.9 + i * 1.2, hy + 2.7, 0.8, 0.5); c.fillRect(hx + 1.4 + i * 1.1, hy + 3.3, 0.7, 0.5); }
    eye(c, hx + 3.7, hy - 0.2, 0.75); eye(c, hx + 0.4, hy - 0.2, 0.55);
    blob(c, [hx - 5, hy + 1.6, hx - 5.2, hy - 3.4, hx - 1.4, hy - 7.4, hx + 3.6, hy - 6.8, hx + 6, hy - 3.8, hx + 2.6, hy - 3.2, hx - 1.4, hy - 2.6, hx - 2.4, hy + 1.8], '#6E5238', { ink: 1.3, sd: 1.4, lh: 0.8, light: '#A07A4A' });
    c.fillStyle = rgba('#A0522D', 0.8);
    c.beginPath(); circ(c, hx - 2.4, hy - 3.8, 0.9); circ(c, hx + 1.4, hy - 5.6, 0.7); c.fill();
    // near leg
    a = legA(qN);
    k = joint(hipX + 0.6, hipY, 7, a[0]); ft = joint(k[0], k[1], 7.5, a[1]);
    c.restore();
    c.save();
    boneL(c, hipX + 0.6, hipY, k[0], k[1], 2.3, true, 1.2); boneL(c, k[0], k[1], ft[0], ft[1], 2, false, 1.2);
    boneL(c, ft[0] - 1, ft[1], ft[0] + 3.4, ft[1] + 0.2, 1.7, false, 1.1);
    // the near bone arm holding a small shield low and forward, below the ribs
    c.translate(hipX, hipY); c.rotate(lean); c.translate(-hipX, -hipY);
    const sx = 9.4, sy = ny + 10.6 + shieldDY;
    const el = [nx + 2.4, ny + 6.6 + shieldDY * 0.4];
    boneL(c, nx + 0.4, ny + 1.4, el[0], el[1], 1.8, true, 1.1);
    boneL(c, el[0], el[1], sx - 1.2, sy - 0.4, 1.6, false, 1.1);
    oval(c, sx, sy, 4.2, 5.4, 0, '#8A5A2E', { ink: 1.3, sd: 1.8, lh: 0.8, light: '#B8803E' });
    c.strokeStyle = TEAL; c.lineWidth = 1; c.beginPath(); ell(c, sx, sy, 3.3, 4.5); c.stroke();
    oval(c, sx + 0.3, sy, 1.3, 1.5, 0, '#B8862E', { ink: 0.8, sd: 0.5, lh: 0.3 });
    c.restore();
  }
  defEnemy('spartos', {
    box: [-20, -40, 30, 4], head: [4, -29], shR: 11, face: 1, flyer: false,
    states: { run: 6, atk: 2, hurt: 1 }, base: 'run', fps: { run: 12 },
    alias: { recoil: 'hurt', bounce: 'hurt', knock: 'hurt' },
    draw: drawSpartos,
  });

  // ------------------------------------------------------------------ harpy
  // Wing frames: rotate so the wing's local +x runs shoulder to tip along `ang` (facing right, pi = straight back),
  // then flip so the feathered trailing edge (local +y) faces backward and down, whatever the beat.
  const WING_BEAT = [-1.85, -2.65, 2.55, -2.95];
  function wingRot(c, ang) {
    c.rotate(ang);
    if (Math.sin(ang) + 0.5 * Math.cos(ang) > 0) c.scale(1, -1);
  }
  function harpyWing(c, ang, near, col) {
    const L = 24;
    c.save(); wingRot(c, ang);
    const pts = [0, -2.4, L * 0.35, -5, L * 0.72, -4.4, L, -1.2, L * 0.92, 1.4, L * 0.84, 0.4, L * 0.78, 4, L * 0.66, 1.8, L * 0.56, 5.4, L * 0.44, 2.6, L * 0.32, 5.8, L * 0.18, 3, L * 0.06, 5, 0, 3];
    form(c, (cc) => poly(cc, pts), near ? col : shade(col, -0.25), { ink: 1.3, sd: 2.2, lh: 0.8, light: shade(col, 0.35) });
    c.strokeStyle = rgba(shade(col, -0.45), 0.8); c.lineWidth = 0.7;
    c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(L * 0.14 * i, -2.8); c.lineTo(L * 0.14 * i + 1.6, 3.2); } c.stroke();
    c.restore();
  }
  // a hag's head and shoulders on a vulture's body
  function drawHarpy(c, st, f, n) {
    const col = '#4B3F5C', skin = '#A9A78C', feath = '#8A8494';
    const wA = st === 'fly' ? WING_BEAT[f] : st === 'tele' ? [-1.8, 2.6][f] : st === 'dive' ? -2.8 : [-1.75, 2.5][f];
    const legsOut = st === 'tele' || st === 'dive';
    const dive = st === 'dive';
    c.save();
    // far wing behind the body
    c.save(); c.translate(-1.5, -6); harpyWing(c, wA - 0.45, false, col); c.restore();
    // ragged tail
    form(c, (cc) => poly(cc, [-4, 4, -13, 9, -10.6, 10.6, -12, 13.4, -7, 10.6, -6.4, 14, -2.6, 7.6]), shade(feath, -0.2), { ink: 1.2, sd: 1.2, lh: 0.5 });
    // talons, reaching down in the hover and the dive
    const talon = (x, dx) => {
      const ex = x + (legsOut ? 3 : -2) + dx, ey = legsOut ? 15 : 11;
      inkLine(c, (cc) => { cc.moveTo(x, 5); cc.lineTo(ex, ey); }, 1.4, '#D9B44A', 1);
      c.strokeStyle = INK; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath();
      for (let i = -1; i <= 1; i++) { c.moveTo(ex, ey); c.quadraticCurveTo(ex + 2.6 + (legsOut ? 1 : 0), ey + i * 1.6 + 0.4, ex + 2.2 + i * 0.6, ey + 2.4 + i * (legsOut ? 1.2 : 0.4)); }
      c.stroke();
      c.strokeStyle = '#D9B44A'; c.lineWidth = 1; c.stroke();
    };
    talon(-1.5, 0); talon(1.5, 1);
    // feathered belly and thighs
    blob(c, [-6, 5, -6.4, -1, -3, -4, 3, -4.2, 5.6, -0.6, 4.6, 5.4, 0, 8.4, -3.6, 8], feath, { ink: 1.4, sd: 2.6, lh: 1, light: '#B0AAB8' });
    c.strokeStyle = rgba('#5E586A', 0.9); c.lineWidth = 0.8;
    c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-3 + i * 2.6, 1 + i * 1.6); c.arc(-1.6 + i * 2.6, 1 + i * 1.6, 1.4, Math.PI, 0, true); } c.stroke();
    // bony sallow torso and shoulders
    blob(c, [-4.4, -2, -5, -8, -2.6, -11.6, 2.6, -11.4, 4.6, -7.4, 3.6, -2.4], skin, { ink: 1.3, sd: 1.8, lh: 0.7 });
    c.strokeStyle = rgba('#6E6C58', 0.9); c.lineWidth = 0.7;
    c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(-1 + i * 0.4, -9 + i * 1.8); c.quadraticCurveTo(1.4, -9.6 + i * 1.8, 3.4, -8.4 + i * 1.8); } c.stroke();
    // stringy black hair streaming back
    c.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 6; i++) {
      c.beginPath(); c.moveTo(3.4 + i * 0.6, -17.4 + i * 0.5);
      c.bezierCurveTo(-1, -19 + i, -6, -13 + i * 1.6, -11 - i * 0.7 + (dive ? -2 : 0), -9 + i * 2.2 + (f % 2) * 1.2);
      c.lineWidth = pass ? 1 : 2.6; c.strokeStyle = pass ? '#241C26' : INK; c.stroke();
    }
    // hag face in profile: heavy brow, hooked nose, a mouth of crooked teeth
    const hx = 5.6, hy = -15;
    blob(c, [hx - 3.6, hy + 2.4, hx - 3.8, hy - 2.4, hx - 0.6, hy - 5, hx + 3, hy - 4, hx + 4, hy - 1.6, hx + 6.6, hy + 0.6, hx + 4, hy + 1.4, hx + 3.6, hy + 4, hx + 0.6, hy + 5], skin, { ink: 1.3, sd: 1.6, lh: 0.6 });
    c.fillStyle = '#2A1420'; c.beginPath(); ell(c, hx + 2.2, hy + 2.8, 1.5, dive || st === 'tele' ? 1.1 : 0.5); c.fill();
    c.fillStyle = '#E8E0C8'; c.fillRect(hx + 1.4, hy + 2.2, 0.7, 0.8); c.fillRect(hx + 2.6, hy + 2.3, 0.6, 0.7);
    c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(hx - 0.6, hy - 2.6); c.lineTo(hx + 3.4, hy - 1.8); c.stroke();
    eye(c, hx + 1.4, hy - 1, 0.9);
    // near wing in front
    c.save(); c.translate(0, -8); harpyWing(c, wA, true, col); c.restore();
    c.restore();
  }
  defEnemy('harpy', {
    box: [-30, -32, 30, 24], head: [6, -20], shR: 11, face: -1, flyer: true, skyY: 150,
    states: { fly: 4, tele: 2, dive: 1, climb: 2 }, base: 'fly', fps: { fly: 9, tele: 6, climb: 8 },
    alias: { hover: 'tele', aim: 'tele', attack: 'dive', swoop: 'dive', lunge: 'dive', strike: 'dive', rise: 'climb', flee: 'climb', retreat: 'climb' },
    draw: drawHarpy,
  });

  // ------------------------------------------------------------------ vrykolakas: the Restless Dead
  function drawVrykolakas(c, st, f, n) {
    const p = (f / n) * TAU;
    const sway = st === 'walk' ? Math.sin(p) * 0.12 : 0;
    const lurch = st === 'walk' ? (f % 2 ? -1 : 0) : 0;
    const skin = '#7A8C6E', cloth = '#B9B29A';
    c.save();
    c.translate(0, lurch); c.rotate(sway);
    const hipY = -12;
    // far leg (dragging)
    limb2(c, -1.5, hipY, -0.2 + Math.sin(p) * 0.35, 6.4, -0.1 + Math.sin(p) * 0.2, 6.4, 2, 1.7, 1.5, shade(skin, -0.2), { ink: 1.2, sd: 1, lh: 0.4 });
    // far arm outstretched
    limb2(c, 2.6, -21, 1.25 + Math.sin(p + 1) * 0.1, 6.5, 1.45, 6, 1.6, 1.4, 1.2, shade(skin, -0.2), { ink: 1.2, sd: 0.8, lh: 0.4 });
    // body wrapped in grave-cloth, hunched forward
    blob(c, [-4.6, hipY + 2, -5, hipY - 4, -2.6, -20, 2.4, -23.6, 6, -21.4, 4.6, -15, 3.6, hipY + 1.6, 0, hipY + 3.4], cloth, { ink: 1.4, sd: 2.6, lh: 0.8 });
    // torn hem strips
    form(c, (cc) => poly(cc, [-4.6, hipY + 1, -5.4, hipY + 6, -3.6, hipY + 3.6, -2.4, hipY + 7.4, -1, hipY + 3.4, 0.8, hipY + 6.6, 2, hipY + 3, 3.6, hipY + 1]), shade(cloth, -0.1), { ink: 1.2, sd: 1, lh: 0.3 });
    c.strokeStyle = rgba('#7A7260', 0.9); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(-4, -16); c.lineTo(4, -19); c.moveTo(-4.4, -12.6); c.lineTo(4.4, -15.4); c.stroke();
    // head forward, sunken, teal pinprick eyes, the ferryman's coin in the mouth
    const hx = 7.4, hy = -24.4;
    blob(c, [hx - 3.2, hy + 2, hx - 3.4, hy - 2.4, hx - 0.4, hy - 4.6, hx + 3, hy - 3.6, hx + 4, hy - 0.4, hx + 3.6, hy + 2.6, hx + 0.6, hy + 3.4], skin, { ink: 1.3, sd: 1.5, lh: 0.6 });
    c.strokeStyle = INK; c.lineWidth = 1.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx - 3, hy - 2.8); c.quadraticCurveTo(hx - 1, hy - 6, hx + 1.4, hy - 4.6); c.moveTo(hx - 2, hy - 3.4); c.lineTo(hx - 3.6, hy - 6); c.stroke();
    c.fillStyle = INK; c.beginPath(); ell(c, hx + 1.6, hy - 0.6, 1.3, 1.1); c.fill();
    eye(c, hx + 1.8, hy - 0.6, 0.55);
    c.fillStyle = INK; c.beginPath(); ell(c, hx + 2.4, hy + 2, 1.5, 0.9); c.fill();
    c.fillStyle = '#FFD54A'; c.beginPath(); circ(c, hx + 2.6, hy + 2, 0.75); c.fill();
    c.fillStyle = '#FFFFFF'; c.fillRect(hx + 2.4, hy + 1.6, 0.5, 0.5);
    // near leg
    limb2(c, 1, hipY, -0.15 + Math.sin(p + Math.PI) * 0.4, 6.4, -0.05 + Math.sin(p + Math.PI) * 0.25, 6.4, 2.1, 1.8, 1.6, skin, { ink: 1.2, sd: 1, lh: 0.4 });
    // near arm outstretched with clawed fingers
    const e = limb2(c, 3.6, -20, 1.3 + Math.sin(p) * 0.12, 6.6, 1.5, 6.4, 1.8, 1.5, 1.3, skin, { ink: 1.2, sd: 0.8, lh: 0.4 });
    c.strokeStyle = INK; c.lineWidth = 1;
    c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(e[2], e[3]); c.lineTo(e[2] + 2.4, e[3] + i * 1.1 + 0.6); } c.stroke();
    c.restore();
  }
  defEnemy('vrykolakas', {
    box: [-14, -34, 26, 4], head: [7, -27], shR: 10, face: 1, flyer: false, canRise: true,
    states: { walk: 4 }, base: 'walk', fps: { walk: 6 },
    draw: drawVrykolakas,
  });

  // ------------------------------------------------------------------ monokeros: Unicorn Charger
  function drawMonokeros(c, st, f, n) {
    const coat = '#C9C3D6', mane = '#6E6488';
    const p = (f / n) * TAU;
    const charge = st === 'charge';
    const tele = st === 'tele';
    const k = charge ? 1.25 : 1;
    const bodyY = -26 + (st === 'run' || charge ? -1.2 * Math.abs(Math.sin(p)) : 0);
    const bodyRot = tele ? 0.08 : charge ? -0.05 : 0;
    const legO = { ink: 1.3, sd: 1.2, lh: 0.4 };
    const legsAt = (far) => {
      const lc = far ? shade(coat, -0.28) : coat;
      const hind = [-11 + (far ? -2 : 0), bodyY + 3], front = [11 + (far ? -2 : 0), bodyY + 3];
      let qh = p + (far ? 0.6 : 0), qf = p + Math.PI * 0.9 + (far ? 0.6 : 0);
      let ah = gallop(qh, false, k), af = gallop(qf, true, k);
      if (tele) { ah = [-0.25, 0.32]; af = far ? [0.2, 0.05] : [0.9 + 0.3 * f, -0.6]; }
      const h = limb2(c, hind[0], hind[1], ah[0], 9, ah[1], 9.5, 2.6, 1.6, 1.2, lc, legO); hoof(c, h[2], h[3], ah[1], 1, '#16121A');
      const fr = limb2(c, front[0], front[1], af[0], 9, af[1], 9.5, 2.4, 1.5, 1.2, lc, legO); hoof(c, fr[2], fr[3], af[1], 1, '#16121A');
    };
    c.save(); c.translate(0, bodyY); c.rotate(bodyRot); c.translate(0, -bodyY);
    legsAt(true);
    // tattered tail
    const tw = charge ? -0.2 : Math.sin(p) * 0.15;
    form(c, (cc) => { cc.moveTo(-15, bodyY - 4); cc.bezierCurveTo(-24, bodyY - 8 + tw * 10, -30, bodyY + 2, -34, bodyY + 2 + tw * 6); cc.lineTo(-29, bodyY + 3); cc.lineTo(-31, bodyY + 7); cc.lineTo(-26, bodyY + 4); cc.lineTo(-25, bodyY + 9); cc.bezierCurveTo(-21, bodyY + 3, -17, bodyY + 1, -14, bodyY - 1); cc.closePath(); }, mane, { ink: 1.3, sd: 1.4, lh: 0.6 });
    // barrel body
    blob(c, [-16, bodyY + 1, -14, bodyY - 6.6, -4, bodyY - 8.4, 8, bodyY - 8, 15, bodyY - 5, 16, bodyY + 2, 9, bodyY + 6.6, -4, bodyY + 6.4, -13, bodyY + 5.6], coat, { ink: 1.6, sd: 4.5, lh: 1.2 });
    // neck and head; lowered horn-first in the telegraph
    const hd = tele ? 0.55 : charge ? 0.35 : 0;
    c.save(); c.translate(13, bodyY - 4); c.rotate(hd);
    tubeF(c, [0, 2, 5, -6, 9, -12], [6, 4.6, 3.6], coat, { ink: 1.5, sd: 2, lh: 1 });
    // head: long and lean, muzzle forward-down
    blob(c, [6, -13, 9, -17, 14, -16.4, 19.6, -12, 21, -9.6, 18.6, -8.2, 13, -9.6, 8.4, -8.6], coat, { ink: 1.5, sd: 2, lh: 0.8 });
    c.fillStyle = INK; c.beginPath(); circ(c, 19.6, -10.6, 0.7); c.fill();
    c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(17, -8.8); c.lineTo(20.6, -9.3); c.stroke();
    eye(c, 12.6, -13.6, 1);
    form(c, (cc) => poly(cc, [8.6, -16, 9.6, -20.4, 11.4, -16.4]), coat, { ink: 1.1, sd: 0.6, lh: 0.4 });
    // the spiral horn, glowing teal
    bakedGlow(c, 18, -21, 9, TEAL, tele ? 0.75 : 0.45);
    form(c, (cc) => poly(cc, [11.4, -17.2, 24, -26.6, 13.4, -15.4]), '#E8F8F4', { ink: 1.2, sd: 0, lh: 0 });
    c.strokeStyle = TEAL; c.lineWidth = 0.9;
    c.beginPath(); for (let i = 0; i < 4; i++) { const u = (i + 0.5) / 4; const x = lerp(12.4, 23.4, u), y = lerp(-16.4, -26, u); c.moveTo(x - 1.4 * (1 - u), y - 1 * (1 - u)); c.lineTo(x + 1.2 * (1 - u), y + 1.2 * (1 - u)); } c.stroke();
    // tattered mane along the neck
    const ms = charge ? 1.6 : 1;
    form(c, (cc) => { cc.moveTo(8.6, -16); cc.lineTo(2, -14 - ms); cc.lineTo(3.6, -11); cc.lineTo(-2.4, -10 - ms * 2); cc.lineTo(-0.6, -6); cc.lineTo(-6.6, -5 - ms * 2); cc.lineTo(-3, -2); cc.lineTo(-8, 0 - ms); cc.lineTo(0, 1); cc.lineTo(6, -7); cc.closePath(); }, mane, { ink: 1.3, sd: 1.2, lh: 0.6 });
    c.restore();
    legsAt(false);
    c.restore();
  }
  defEnemy('monokeros', {
    box: [-40, -64, 46, 6], head: [26, -46], shR: 22, face: -1, flyer: false,
    states: { run: 4, charge: 4, tele: 2 }, base: 'run', fps: { run: 10, charge: 16, tele: 5 },
    alias: { attack: 'charge', dash: 'charge', paw: 'tele', aim: 'tele', idle: 'tele' },
    draw: drawMonokeros,
  });

  // ------------------------------------------------------------------ centaur: Centaur Raider
  function drawCentaur(c, st, f, n) {
    const dun = '#8C6A4A', skin = '#7A8C6E';
    const p = (f / n) * TAU;
    const run = st === 'run';
    const bodyY = -22 + (run ? -1 * Math.abs(Math.sin(p)) : 0);
    const rear = st === 'hurt' ? -0.35 : 0;
    const legO = { ink: 1.3, sd: 1.2, lh: 0.4 };
    c.save(); c.translate(-10, bodyY + 4); c.rotate(rear); c.translate(10, -bodyY - 4);
    const legsAt = (far) => {
      const lc = far ? shade(dun, -0.3) : dun;
      const q = run ? p : 0.4;
      const ah = run ? gallop(q + (far ? 0.6 : 0), false) : [-0.2, 0.35];
      const af = run ? gallop(q + Math.PI * 0.9 + (far ? 0.6 : 0), true) : (st === 'hurt' ? [1.1, 0.2] : [0.1, 0.0]);
      const h = limb2(c, -14 + (far ? -2 : 0), bodyY + 3, ah[0], 8, ah[1], 8.5, 3, 1.8, 1.3, lc, legO); hoof(c, h[2], h[3], ah[1], 1.05);
      const fr = limb2(c, 6 + (far ? -2 : 0), bodyY + 3, af[0], 8, af[1], 8.5, 2.8, 1.7, 1.3, lc, legO); hoof(c, fr[2], fr[3], af[1], 1.05);
    };
    legsAt(true);
    // shaggy black tail
    form(c, (cc) => { cc.moveTo(-19, bodyY - 3); cc.bezierCurveTo(-26, bodyY - 4, -30, bodyY + 4, -29, bodyY + 10); cc.lineTo(-26, bodyY + 6); cc.lineTo(-25, bodyY + 11); cc.bezierCurveTo(-22, bodyY + 4, -21, bodyY + 1, -18, bodyY + 1); cc.closePath(); }, '#1E1A1E', { ink: 1.3, sd: 1.2, lh: 0.6, light: '#4A4048' });
    // horse body with white rib arcs
    blob(c, [-20, bodyY + 1, -18, bodyY - 6, -6, bodyY - 7.4, 6, bodyY - 7, 11, bodyY - 3, 10, bodyY + 5, 0, bodyY + 6.4, -12, bodyY + 6, -19, bodyY + 4.6], dun, { ink: 1.6, sd: 4, lh: 1.2 });
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-6 + i * 4.2, bodyY + 3.4, 4.6, -2.3, -0.8); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.2; c.strokeStyle = BONE; c.stroke(); }
    // human torso rising at the front in a rusted cuirass
    const aim = st === 'tele', shoot = st === 'atk';
    tubeF(c, [8, bodyY - 2, 9.6, bodyY - 10, 10.4, bodyY - 18], [5.4, 5, 5.2], '#8A5A36', { ink: 1.5, sd: 2.4, lh: 1, light: '#C08048' });
    c.fillStyle = rgba('#A0522D', 0.85);
    for (const q of [[7.6, bodyY - 12, 1.2], [11.4, bodyY - 8, 1], [9.4, bodyY - 16, 0.9]]) { c.beginPath(); circ(c, q[0], q[1], q[2]); c.fill(); }
    c.strokeStyle = rgba('#5A3A22', 0.9); c.lineWidth = 0.8; c.beginPath(); c.moveTo(6, bodyY - 6); c.quadraticCurveTo(10, bodyY - 4.6, 14, bodyY - 6.6); c.stroke();
    // far arm: draws the string back when aiming
    const shX = 11.6, shY = bodyY - 17;
    const bowX = 22, bowY = bodyY - 18;
    const drawX = aim ? 12.6 : shoot ? 16 : 16.6;
    limb2(c, shX - 2, shY, 1.4, 5.6, aim ? -1.6 : 1.5, aim ? 4.2 : 5.4, 1.7, 1.5, 1.3, shade(skin, -0.22), { ink: 1.2, sd: 0.8, lh: 0.3 });
    // head with shaggy beard and teal eyes
    const hx = 11.4, hy = bodyY - 25.4;
    c.save(); c.translate(hx, hy + 3); c.scale(1.28, 1.28); c.translate(-hx, -hy - 3);
    // long black hair down the back of the head
    form(c, (cc) => { cc.moveTo(hx - 1, hy - 4.6); cc.quadraticCurveTo(hx - 5.6, hy - 4, hx - 6, hy + 4); cc.lineTo(hx - 4.4, hy + 2.6); cc.lineTo(hx - 4, hy + 5.4); cc.quadraticCurveTo(hx - 2, hy + 1, hx - 1.6, hy - 1.6); cc.closePath(); }, '#16121A', { ink: 1.1, sd: 0.6, lh: 0.5, light: '#4A4048' });
    blob(c, [hx - 3.4, hy + 1.6, hx - 3.6, hy - 2.6, hx - 0.4, hy - 4.8, hx + 3, hy - 3.8, hx + 4.4, hy - 1, hx + 5, hy + 1, hx + 3.4, hy + 2.6, hx, hy + 3.2], skin, { ink: 1.3, sd: 1.4, lh: 0.6, light: '#A8B898' });
    // shaggy beard under the jaw, brow ridge, a strip of hair over the crown
    form(c, (cc) => { cc.moveTo(hx - 0.6, hy + 2.6); cc.lineTo(hx + 3.8, hy + 2.4); cc.lineTo(hx + 3, hy + 4.8); cc.lineTo(hx + 2, hy + 4.2); cc.lineTo(hx + 1.2, hy + 6); cc.lineTo(hx, hy + 4.4); cc.lineTo(hx - 1.2, hy + 5.2); cc.closePath(); }, '#16121A', { ink: 1.1, sd: 0.6, lh: 0.5, light: '#4A4048' });
    form(c, (cc) => { cc.moveTo(hx - 3.8, hy - 1); cc.quadraticCurveTo(hx - 3, hy - 5.6, hx + 1, hy - 5.6); cc.quadraticCurveTo(hx + 3.6, hy - 5, hx + 3.4, hy - 3.6); cc.quadraticCurveTo(hx, hy - 4, hx - 2.2, hy - 0.6); cc.closePath(); }, '#16121A', { ink: 1.1, sd: 0.6, lh: 0.5, light: '#4A4048' });
    c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); c.moveTo(hx + 0.4, hy - 2.4); c.lineTo(hx + 3.6, hy - 2); c.stroke();
    eye(c, hx + 2.2, hy - 1, 0.8);
    c.restore();
    // recurve bow held out front
    c.save(); c.translate(bowX, bowY);
    inkLine(c, (cc) => { cc.moveTo(-1.6, -9); cc.quadraticCurveTo(2.6, -7, 1.2, -3.4); cc.quadraticCurveTo(0, 0, 1.2, 3.4); cc.quadraticCurveTo(2.6, 7, -1.6, 9); }, 1.6, '#5A3A22', 1);
    c.strokeStyle = '#D8D0C0'; c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(-1.6, -9); c.lineTo(drawX - bowX, 0); c.lineTo(-1.6, 9); c.stroke();
    if (aim) {
      inkLine(c, (cc) => { cc.moveTo(drawX - bowX, 0); cc.lineTo(4, 0); }, 0.8, '#3A2A1A', 0.6);
      form(c, (cc) => poly(cc, [3.6, -1.6, 7.4, 0, 3.6, 1.6]), MAG, { ink: 0.8, sd: 0, lh: 0 });
    }
    c.restore();
    legsAt(false);
    // near arm holding the bow
    limb2(c, shX + 0.6, shY + 0.6, 1.25, 5.2, 1.62, 5.6, 1.6, 1.35, 1.2, skin, { ink: 1.1, sd: 0.7, lh: 0.4, light: '#A8B898' });
    c.restore();
  }
  defEnemy('centaur', {
    box: [-34, -64, 34, 4], head: [11, -52], shR: 19, face: 1, flyer: false,
    states: { run: 4, tele: 1, atk: 1, hurt: 1 }, base: 'run', fps: { run: 10 },
    alias: { aim: 'tele', shoot: 'atk', dodge: 'hurt' },
    draw: drawCentaur,
  });

  // ------------------------------------------------------------------ hellhound (two-headed)
  function drawHellhound(c, st, f, n) {
    const fur = '#1E1A22', rim = '#4E4660';
    const p = (f / n) * TAU;
    let bodyY = -12, tilt = 0, stretch = 1, headDY = 0;
    if (st === 'run') { bodyY += -1.6 * Math.abs(Math.sin(p)); tilt = Math.sin(p) * 0.1; }
    if (st === 'tele') { bodyY = -8; tilt = 0.22; headDY = 3; }
    if (st === 'atk') { bodyY = -15 - f * 2; tilt = -0.12; stretch = 1.25; }
    const o = { ink: 1.3, sd: 1.2, lh: 0.6, light: rim };
    c.save(); c.translate(0, bodyY); c.rotate(tilt); c.translate(0, -bodyY);
    const legs = (far) => {
      const lc = far ? '#120E16' : fur;
      let ah, af;
      if (st === 'run') { ah = gallop(p + (far ? 0.5 : 0), false, 1.1); af = gallop(p + Math.PI + (far ? 0.5 : 0), true, 1.1); }
      else if (st === 'tele') { ah = [-0.9, 0.9]; af = [0.5, -0.9]; }
      else { ah = [-1.25, -1.0]; af = [1.25, 1.35]; }
      const h = limb2(c, -9 + (far ? -1.5 : 0), bodyY + 2, ah[0], 6 * stretch, ah[1], 6.6, 2.4, 1.6, 1.1, lc, o);
      inkLine(c, (cc) => { cc.moveTo(h[2], h[3]); cc.lineTo(h[2] + 1.8, h[3] + 0.2); }, 1.2, lc, 0.8);
      const fr = limb2(c, 8 + (far ? -1.5 : 0), bodyY + 2, af[0], 6 * stretch, af[1], 6.4, 2.2, 1.5, 1.1, lc, o);
      inkLine(c, (cc) => { cc.moveTo(fr[2], fr[3]); cc.lineTo(fr[2] + 2, fr[3] + 0.2); }, 1.2, lc, 0.8);
    };
    legs(true);
    // ragged tail
    const tw = st === 'run' ? Math.sin(p * 1) * 2 : 0;
    form(c, (cc) => { cc.moveTo(-12, bodyY - 3); cc.bezierCurveTo(-18, bodyY - 6, -21, bodyY - 12 + tw, -24, bodyY - 13 + tw); cc.lineTo(-21.6, bodyY - 10.6 + tw); cc.lineTo(-23.4, bodyY - 9 + tw); cc.lineTo(-20, bodyY - 8.6 + tw); cc.bezierCurveTo(-17, bodyY - 4, -15, bodyY - 1, -11, bodyY + 0.6); cc.closePath(); }, fur, o);
    // lean body: deep chest, tucked waist
    blob(c, [-13 * stretch, bodyY + 0.6, -12 * stretch, bodyY - 4.6, -2, bodyY - 5.4, 8, bodyY - 6.6, 12, bodyY - 2, 10, bodyY + 4.4, 3, bodyY + 4.6, -4, bodyY + 2, -10 * stretch, bodyY + 3.4], fur, { ink: 1.5, sd: 2.6, lh: 1, light: rim });
    c.strokeStyle = rgba(rim, 0.8); c.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(1 + i * 2.6, bodyY - 1); c.quadraticCurveTo(2.6 + i * 2.6, bodyY + 1.6, 1.6 + i * 2.6, bodyY + 3.6); c.stroke(); }
    // two heads on forked necks, each with a spiked bronze collar
    const head = (hx, hy, s, dark) => {
      const hc = dark ? '#120E16' : fur;
      tubeF(c, [8, bodyY - 2, (8 + hx) / 2 + 1, (bodyY - 2 + hy) / 2 - 1, hx - 3, hy + 1], [4, 3.2, 2.8], hc, o);
      // collar with spikes
      const cx = (8 + hx) / 2 + 0.6, cy = (bodyY - 2 + hy) / 2 - 0.6;
      c.save(); c.translate(cx, cy); c.rotate(-0.9);
      form(c, (cc) => poly(cc, [-4, -1.3, 4, -1.3, 4, 1.3, -4, 1.3]), '#B8862E', { ink: 1, sd: 0.8, lh: 0.5 });
      c.fillStyle = '#E0B060'; c.strokeStyle = INK; c.lineWidth = 0.8;
      for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 2.6 - 1, -1.3); c.lineTo(i * 2.6, -3.6); c.lineTo(i * 2.6 + 1, -1.3); c.closePath(); c.fill(); c.stroke(); }
      c.restore();
      // the head: muzzle, ear, open jaw with teeth
      const open = st === 'atk' ? 1 : st === 'tele' ? 0.5 : 0.25;
      c.save(); c.translate(hx, hy); c.scale(s, s);
      form(c, (cc) => poly(cc, [-2, 2.4, 8.4, 1.8 + open * 2.4, 9.2, 3.4 + open * 2.8, 0, 4.6]), hc, { ink: 1.2, sd: 0.6, lh: 0.3, light: rim });
      teethRow(c, 0.4, 2.6, 8.4, 2.2 + open * 2.4, 5, -1.2, '#E8E0D0');
      blob(c, [-4, 1.6, -3.6, -2.8, 0, -4.2, 4, -2.8, 10.4, -1, 10.6, 1.4, 3, 2.6], hc, { ink: 1.3, sd: 1.4, lh: 0.7, light: rim });
      c.fillStyle = INK; c.beginPath(); circ(c, 10.2, 0, 1); c.fill();
      form(c, (cc) => poly(cc, [-2.4, -2.8, -3.4, -8.6, 0.6, -3.8]), hc, { ink: 1, sd: 0.6, lh: 0.6, light: rim });
      eye(c, 2.6, -1.2, 1);
      c.restore();
    };
    head(11 + (stretch - 1) * 10, bodyY - 13 + headDY, 0.95, true);
    legs(false);
    head(17 + (stretch - 1) * 12, bodyY - 2 + headDY, 1.05, false);
    c.restore();
  }
  defEnemy('hellhound', {
    box: [-30, -36, 38, 6], head: [14, -26], shR: 14, face: 1, flyer: false,
    states: { run: 4, tele: 1, atk: 2 }, base: 'run', fps: { run: 12 },
    alias: { crouch: 'tele', lunge: 'atk', pounce: 'atk', leap: 'atk' },
    draw: drawHellhound,
  });

  // ------------------------------------------------------------------ gorgon: Gorgon Sister (flyer)
  function gorgonWing(c, ang, near) {
    const col = near ? '#B8862E' : shade('#B8862E', -0.32);
    c.save(); c.rotate(ang);
    for (let i = 4; i >= 0; i--) {
      const a = -0.6 + i * 0.3, L = 24 - Math.abs(i - 1.4) * 2;
      c.save(); c.rotate(a);
      form(c, (cc) => { cc.moveTo(0, -2); cc.quadraticCurveTo(L * 0.5, -4.4, L, 0); cc.quadraticCurveTo(L * 0.5, 4.4, 0, 2); cc.closePath(); }, col, { ink: 1.15, sd: 1.5, lh: 0.8, light: near ? '#EAC27A' : '#B89048' });
      c.strokeStyle = rgba('#5A3A10', 0.65); c.lineWidth = 0.6;
      c.beginPath(); c.moveTo(2, 0); c.lineTo(L - 2.5, 0); c.stroke();
      c.restore();
    }
    oval(c, 0, 0, 2.6, 2.6, 0, col, { ink: 1, sd: 1, lh: 0.5 });
    c.restore();
  }
  function drawGorgon(c, st, f, n) {
    const scale = '#3E5A3A', face = '#6E8A58';
    const flap = st === 'fly' ? [-1.95, -2.3, -2.65, -2.3][f] : st === 'tele' ? -1.9 : st === 'atk' ? -1.8 : -2.2;
    const lunge = st === 'tele' ? (f ? 2 : -1) : st === 'atk' ? 3 : 0;
    const wig = (f / Math.max(1, n)) * TAU + (st === 'tele' ? 1 : 0);
    c.save();
    // far wing fan
    c.save(); c.translate(-5, -7); gorgonWing(c, flap - 0.35, false); c.restore();
    // coiled serpent tail hanging below the torso
    tubeF(c, [0, 5, -2, 13, -7, 19, -13, 19.6, -16, 15, -13, 11.4, -9.6, 13], [5.4, 4.8, 4, 3.2, 2.4, 1.6, 0.9], scale, { ink: 1.4, sd: 2.4, lh: 0.8, light: '#5E7E54' });
    c.strokeStyle = rgba('#8FA870', 0.55); c.lineWidth = 0.7;
    c.beginPath(); for (let i = 0; i < 4; i++) { const y = 7 + i * 3; c.moveTo(-3 + i * -1.2, y); c.quadraticCurveTo(-0.6 - i, y + 1.6, 1.6 - i * 1.6, y + 0.6); } c.stroke();
    // far arm, clawed
    limb2(c, 2, -5, 1.0, 6, 1.6, 6, 1.6, 1.3, 1.1, shade(scale, -0.25), { ink: 1.1, sd: 0.8, lh: 0.4 });
    // scaled torso leaning into the gaze
    c.translate(lunge * 0.5, 0);
    blob(c, [-5.4, 6, -6.4, -2, -4.6, -9, 1, -11.4, 6.6, -8.4, 6.4, -1, 3.6, 6.4], scale, { ink: 1.5, sd: 3, lh: 1, light: '#5E7E54' });
    c.save(); c.beginPath(); spline(c, [-5.4, 6, -6.4, -2, -4.6, -9, 1, -11.4, 6.6, -8.4, 6.4, -1, 3.6, 6.4], true); c.clip();
    c.strokeStyle = rgba('#24361F', 0.8); c.lineWidth = 0.7;
    c.beginPath();
    for (let r = 0; r < 6; r++) for (let k = 0; k < 5; k++) { const x = -6 + k * 3 + (r % 2) * 1.5, y = -9 + r * 2.6; c.moveTo(x - 1.4, y); c.quadraticCurveTo(x, y + 1.8, x + 1.4, y); }
    c.stroke(); c.restore();
    // bronze girdle
    form(c, (cc) => poly(cc, [-5.8, 2, 5.4, 1.2, 5, 3.8, -5.6, 4.6]), '#B8862E', { ink: 1, sd: 0.8, lh: 0.5 });
    c.save(); c.translate(-3.5, -6); gorgonWing(c, flap, true); c.restore();
    // head: the snakes behind, the tusked face, the snakes in front
    const hx = 5 + lunge, hy = -16;
    const snake = (i, front) => {
      const a = -2.75 + i * 0.47;
      const sx = hx + Math.cos(a) * 4.4, sy = hy + Math.sin(a) * 4.4;
      const L = 8.5 + (i % 2) * 1.6, w = Math.sin(wig + i * 1.9) * 2.4;
      const px = -Math.sin(a), py = Math.cos(a);
      const pts = [sx, sy];
      for (let k = 1; k <= 3; k++) { const u = k / 3; pts.push(sx + Math.cos(a) * L * u + px * w * Math.sin(u * 3.4 + i), sy + Math.sin(a) * L * u + py * w * Math.sin(u * 3.4 + i)); }
      tubeF(c, pts, [1.5, 1.2, 1.1, 1.5], front ? '#5A8A44' : '#3E6A34', { ink: 1, sd: 0.7, lh: 0.4, light: '#8ABA64' });
      const ex = pts[6], ey = pts[7];
      c.fillStyle = TEAL; c.beginPath(); circ(c, ex + Math.cos(a) * 0.6, ey + Math.sin(a) * 0.6 - 0.4, 0.45); c.fill();
    };
    for (let i = 0; i < 6; i += 2) snake(i, false);
    blob(c, [hx - 4.8, hy + 1.6, hx - 5.2, hy - 3, hx - 1.4, hy - 6, hx + 3.6, hy - 5, hx + 6, hy - 1.4, hx + 5.4, hy + 3.4, hx + 1.4, hy + 5.6, hx - 2.6, hy + 4.4], face, { ink: 1.4, sd: 2, lh: 0.8 });
    // one wide glare: two staring eyes under a single heavy brow
    const glare = st === 'tele' ? (f ? 1 : 0.5) : st === 'atk' ? 1.3 : 0;
    if (glare > 0) bakedGlow(c, hx + 2.6, hy - 1.4, 8 + glare * 7, TEAL, 0.5 + glare * 0.4);
    c.fillStyle = '#F4F0E0';
    c.beginPath(); ell(c, hx + 0.6, hy - 1.2, 1.7, 1.5); ell(c, hx + 4.2, hy - 1.2, 1.6, 1.5); c.fill();
    c.strokeStyle = INK; c.lineWidth = 0.7; c.stroke();
    eye(c, hx + 0.9, hy - 1.1, glare > 0.9 ? 0.6 : 0.85); eye(c, hx + 4.4, hy - 1.1, glare > 0.9 ? 0.6 : 0.8);
    c.strokeStyle = INK; c.lineWidth = 1.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx - 1.4, hy - 3.4); c.quadraticCurveTo(hx + 2.4, hy - 2.2, hx + 6, hy - 3.8); c.stroke();
    // mouth and tusks
    c.fillStyle = '#1A0E14'; c.beginPath(); ell(c, hx + 2.6, hy + 2.6, 2.6, glare > 0 ? 1.5 : 0.9); c.fill();
    form(c, (cc) => { poly(cc, [hx + 0.4, hy + 2, hx + 1.4, hy + 2.2, hx + 0.6, hy + 5.4]); poly(cc, [hx + 3.8, hy + 2.2, hx + 4.8, hy + 2, hx + 4.8, hy + 5.6]); }, '#F2EEDC', { ink: 0.7, sd: 0.4, lh: 0 });
    for (let i = 1; i < 6; i += 2) snake(i, true);
    c.restore();
    // near arm reaching
    const e = limb2(c, 5 + lunge * 0.5, -5, 1.25 + (st === 'tele' ? 0.25 : 0), 6.4, 1.75, 6, 1.8, 1.5, 1.2, scale, { ink: 1.2, sd: 0.8, lh: 0.4, light: '#5E7E54' });
    c.strokeStyle = INK; c.lineWidth = 0.9;
    c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(e[2], e[3]); c.lineTo(e[2] + 2.2, e[3] + i * 1 + 0.8); } c.stroke();
  }
  defEnemy('gorgon', {
    box: [-30, -32, 30, 26], head: [7, -18], shR: 15, face: -1, flyer: true, skyY: 125,
    states: { fly: 4, tele: 2, atk: 1 }, base: 'fly', fps: { fly: 7 },
    alias: { gaze: 'atk', fire: 'atk', stare: 'atk', hover: 'fly', aim: 'tele', open: 'tele', cone: 'tele' },
    draw: drawGorgon,
  });

  // ------------------------------------------------------------------ pegasos: Pegasus Rider (flyer)
  function pegWing(c, ang, near) {
    const col = near ? '#3A3050' : '#262038', tip = near ? BONE : BONE_SH, lite = near ? '#5A4E78' : '#3A3050';
    c.save(); wingRot(c, ang);
    // primaries fanned from the wrist, bone-white at the ends
    for (let i = 4; i >= 0; i--) {
      const a = 0.05 + i * 0.22, L = 22 - i * 2.6;
      const fe = (cc) => { cc.moveTo(0, -1.9); cc.quadraticCurveTo(L * 0.6, -2.8, L, 0); cc.quadraticCurveTo(L * 0.6, 2.6, 0, 1.9); cc.closePath(); };
      c.save(); c.translate(16, 0.6); c.rotate(a);
      form(c, fe, tip, { ink: 1.1, sd: 0.9, lh: 0.4, shadow: BONE_SH });
      c.save(); c.beginPath(); c.rect(-3, -5, L * 0.6, 10); c.clip();
      c.fillStyle = col; c.beginPath(); fe(c); c.fill();
      c.fillStyle = lite; c.fillRect(-3, -5, L * 0.6, 3.6);
      c.restore();
      c.restore();
    }
    // arm and coverts with scalloped secondaries
    const cov = [0, -3, 8, -5.6, 16, -4.6, 21, -1.6, 19.6, 2.8, 16, 5.6, 13, 4, 10, 7, 7, 4.6, 4, 6.4, 1.4, 4.2];
    form(c, (cc) => spline(cc, cov, true, 0.12), col, { ink: 1.4, sd: 2.6, lh: 1, light: lite });
    c.strokeStyle = rgba('#120E1A', 0.8); c.lineWidth = 0.7;
    c.beginPath(); for (let i = 1; i < 4; i++) { c.moveTo(i * 4.6, -3.6); c.quadraticCurveTo(i * 4.6 + 2, 0, i * 4.6 + 0.6, 4); } c.stroke();
    c.restore();
  }
  function drawPegasos(c, st, f, n) {
    const coat = '#2A2433', rim = '#4E4466', mane = '#EDE8DC';
    const wA = st === 'fly' ? WING_BEAT[f] : st === 'dive' ? -2.9 : st === 'climb' ? [-1.8, 2.5][f] : st === 'tele' ? -1.75 : -2.3;
    const tele = st === 'tele', atk = st === 'atk';
    c.save();
    if (tele) c.rotate(-0.18);
    // far wing
    c.save(); c.translate(3, -5); pegWing(c, wA - 0.22, false); c.restore();
    // streaming tail
    const tw = st === 'fly' ? Math.sin(f / n * TAU) * 1.6 : 0;
    form(c, (cc) => { cc.moveTo(-17, 0); cc.bezierCurveTo(-26, -2 + tw, -32, 4 + tw, -40, 2 + tw); cc.lineTo(-35, 5 + tw); cc.lineTo(-38, 8 + tw); cc.lineTo(-32, 7.4); cc.bezierCurveTo(-27, 7, -22, 6, -16, 4); cc.closePath(); }, mane, { ink: 1.3, sd: 1.2, lh: 0.5, shadow: '#B8B0A0' });
    // tucked far legs
    const legO = { ink: 1.2, sd: 1, lh: 0.4, light: rim };
    const fold = st === 'dive' ? 0.25 : 0;
    let h = limb2(c, -14, 6, -1.0 - fold, 7.4, -0.45 - fold, 7.6, 2.4, 1.5, 1.1, '#1C1824', legO); hoof(c, h[2], h[3], -0.45, 0.95);
    h = limb2(c, 10, 7, 1.0 + fold, 6.6, -0.7, 6.8, 2.2, 1.4, 1.1, '#1C1824', legO); hoof(c, h[2], h[3], -0.7, 0.95);
    // barrel
    blob(c, [-18, 2, -16, -5, -5, -7.4, 8, -7, 15, -3.6, 15, 4, 6, 8.4, -6, 8.4, -15, 7], coat, { ink: 1.6, sd: 4, lh: 1.2, light: rim });
    // neck, head, mane
    tubeF(c, [11, -1, 17, -8, 22, -14], [6, 4.6, 3.6], coat, { ink: 1.5, sd: 2, lh: 1, light: rim });
    blob(c, [19.6, -15.4, 23, -19.6, 28, -18.6, 33.4, -13.4, 34.6, -10.6, 31.6, -9.6, 26.4, -11, 21.4, -10.6], coat, { ink: 1.5, sd: 2, lh: 0.8, light: rim });
    form(c, (cc) => poly(cc, [21.6, -18, 22.6, -22.6, 24.4, -18.6]), coat, { ink: 1.1, sd: 0.6, lh: 0.4, light: rim });
    c.fillStyle = INK; c.beginPath(); circ(c, 33.2, -12, 0.7); c.fill();
    eye(c, 26.4, -15.6, 1);
    form(c, (cc) => { cc.moveTo(22.6, -18); cc.lineTo(15, -17.4); cc.lineTo(17.4, -14.4); cc.lineTo(10.6, -12.4); cc.lineTo(13.4, -9.4); cc.lineTo(6.6, -7); cc.lineTo(11, -4.4); cc.lineTo(17.6, -10); cc.closePath(); }, mane, { ink: 1.2, sd: 1, lh: 0.5, shadow: '#B8B0A0' });
    // near legs tucked under
    h = limb2(c, -12, 7, -1.15 - fold, 7.4, -0.5 - fold, 7.8, 2.6, 1.6, 1.2, coat, legO); hoof(c, h[2], h[3], -0.5, 1);
    h = limb2(c, 12, 8, 1.15 + fold, 6.6, -0.6, 7, 2.4, 1.5, 1.2, coat, legO); hoof(c, h[2], h[3], -0.6, 1);
    // near wing, under the rider so the skeleton shows in every wing frame
    c.save(); c.translate(2, -5); pegWing(c, wA, true); c.restore();
    // the skeleton rider (a Spartoi: bare skull under a cap-like helmet, ribs over a dark chest hollow)
    const rx = -1, ry = -7;
    const lanceA = tele ? -0.55 : st === 'dive' ? 0.35 : 0.12;
    if (!atk) { // the lance, couched (or raised to throw)
      c.save(); c.translate(rx + 6, ry - 9); c.rotate(lanceA);
      limb(c, -14, 0, 26, 0, 0.95, 0.85, '#6A4A2E', { ink: 1.1, sd: 0.6, lh: 0.4 });
      form(c, (cc) => poly(cc, [25, -2.2, 33, 0, 25, 2.2]), '#C08A3A', { ink: 1.1, sd: 0.8, lh: 0.6 });
      c.restore();
    }
    boneL(c, rx, ry, rx + 1.6, ry - 11, 2, false, 1.2);
    c.fillStyle = rgba(INK, 0.62); c.beginPath(); ell(c, rx + 3, ry - 6.4, 2.8, 3.8, 0.1); c.fill();
    for (let i = 0; i < 3; i++) inkLine(c, (cc) => { const yy = ry - 9.4 + i * 2.3; cc.moveTo(rx + 1.2, yy); cc.quadraticCurveTo(rx + 5.6, yy - 0.8, rx + 4.2, yy + 2); }, 1.5, BONE, 0.8);
    const sx = rx + 3, sy = ry - 15;
    blob(c, [sx - 3.4, sy + 1, sx - 3.6, sy - 2.6, sx - 0.4, sy - 5, sx + 3.4, sy - 4, sx + 5.2, sy - 0.6, sx + 4.8, sy + 2.2, sx + 2.2, sy + 2.9, sx - 0.6, sy + 2.9], BONE, { ink: 1.2, sd: 1, lh: 0.4, shadow: BONE_SH });
    form(c, (cc) => poly(cc, [sx - 0.2, sy + 2.7, sx + 4.6, sy + 2.7, sx + 4.3, sy + 5.1, sx + 1, sy + 5.3, sx - 0.7, sy + 3.8]), BONE, { ink: 1, sd: 0.6, lh: 0.3, shadow: BONE_SH });
    c.fillStyle = INK;
    c.beginPath(); ell(c, sx + 3.1, sy - 0.2, 1.5, 1.7); ell(c, sx + 0.3, sy - 0.2, 1, 1.4); poly(c, [sx + 4.6, sy + 0.8, sx + 5.1, sy + 1.9, sx + 4, sy + 1.9]); c.fill();
    c.fillRect(sx + 0.4, sy + 2.3, 4.4, 0.95);
    c.fillStyle = '#F4F0E0';
    for (let i = 0; i < 4; i++) { c.fillRect(sx + 0.8 + i * 1, sy + 2.3, 0.65, 0.45); c.fillRect(sx + 1.2 + i * 0.95, sy + 2.8, 0.6, 0.45); }
    eye(c, sx + 3.2, sy - 0.2, 0.65); eye(c, sx + 0.4, sy - 0.2, 0.45);
    blob(c, [sx - 4.3, sy + 1.4, sx - 4.5, sy - 3, sx - 1.2, sy - 6.4, sx + 3.2, sy - 5.8, sx + 5.2, sy - 3.2, sx + 2.2, sy - 2.7, sx - 1.2, sy - 2.2, sx - 2, sy + 1.6], '#6E5238', { ink: 1.2, sd: 1.2, lh: 0.7, light: '#A07A4A' });
    // the rider's near leg along the flank and lance arm
    boneL(c, rx + 0.4, ry, rx + 6, ry + 4, 2, true, 1.1); boneL(c, rx + 6, ry + 4, rx + 4.4, ry + 10, 1.7, false, 1.1);
    if (atk) { boneL(c, sx - 1, sy + 5, sx + 5, sy + 2, 1.6, true, 1.1); boneL(c, sx + 5, sy + 2, sx + 11, sy + 4, 1.4, false, 1.1); }
    else if (tele) { boneL(c, sx - 1, sy + 5, sx - 4, sy - 1, 1.6, true, 1.1); boneL(c, sx - 4, sy - 1, sx + 0.6, sy - 4.4, 1.4, false, 1.1); }
    else { boneL(c, sx - 1, sy + 5, sx + 2, sy + 9, 1.6, true, 1.1); boneL(c, sx + 2, sy + 9, sx + 4.4, sy + 6, 1.4, false, 1.1); }
    c.restore();
  }
  defEnemy('pegasos', {
    box: [-46, -50, 50, 34], head: [27, -16], shR: 19, face: 1, flyer: true, skyY: 115,
    states: { fly: 4, tele: 1, dive: 1, climb: 2, atk: 1 }, base: 'fly', fps: { fly: 8, climb: 7 },
    alias: { aim: 'tele', path: 'tele', windup: 'tele', swoop: 'dive', attack: 'dive', charge: 'dive', throw: 'atk', lance: 'atk', rise: 'climb', exit: 'climb', flee: 'climb' },
    draw: drawPegasos,
  });

  // ------------------------------------------------------------------ stymphalian bird (flyer)
  function stymWing(c, ang, near) {
    c.save(); wingRot(c, ang);
    const col = near ? '#B8862E' : '#7A5A26';
    form(c, (cc) => poly(cc, [0, -1.6, 6, -3.2, 12.6, -2, 15, 0, 12, 1.2, 10.4, 3, 8, 1.8, 6.4, 3.6, 4, 2, 2, 3.4, 0, 2]), col, { ink: 1.1, sd: 1.3, lh: 0.6, light: '#F0C870' });
    c.strokeStyle = rgba('#FFF0C0', near ? 0.75 : 0.35); c.lineWidth = 0.6;
    c.beginPath(); c.moveTo(1.5, -1); c.lineTo(12, -1.3); c.stroke();
    c.restore();
  }
  function drawStymphalian(c, st, f, n) {
    const body = '#6E4A22';
    const wA = st === 'fly' ? WING_BEAT[f] : -1.7;
    c.save();
    c.save(); c.translate(0, -1.5); stymWing(c, wA - 0.25, false); c.restore();
    // forked metal tail
    form(c, (cc) => poly(cc, [-4, -0.6, -12.6, -3, -10, 0, -12.8, 2.8, -4, 1.6]), '#8A6430', { ink: 1, sd: 0.8, lh: 0.4, light: '#D8A850' });
    // legs trailing (dropping a feather in the attack frame: tail fanned, wings high)
    inkLine(c, (cc) => { cc.moveTo(-1, 3); cc.lineTo(-6, 6); cc.moveTo(0.6, 3); cc.lineTo(-4.4, 6.6); }, 0.8, '#3A2A1A', 0.6);
    blob(c, [-5.4, 0.4, -3, -3.2, 2.4, -3.8, 5.6, -2, 5, 1.8, 0.6, 3.8, -3.6, 3], body, { ink: 1.3, sd: 1.8, lh: 0.8, light: '#B8862E' });
    // head and long bronze beak
    blob(c, [3.6, -2.4, 5, -5.4, 8.4, -5.8, 9.8, -3.6, 8.4, -1.2, 5, -0.6], body, { ink: 1.2, sd: 1, lh: 0.6, light: '#B8862E' });
    form(c, (cc) => poly(cc, [8.6, -5, 17, -3.2, 8.8, -2.2]), '#B8862E', { ink: 1, sd: 0.6, lh: 0.5, light: '#F4D488' });
    c.fillStyle = INK; c.beginPath(); c.moveTo(9, -3.6); c.lineTo(14, -3.2); c.lineWidth = 0.5; c.strokeStyle = INK; c.stroke();
    eye(c, 7.4, -4, 0.7);
    // near wing
    c.save(); c.translate(0.6, -1.2); stymWing(c, wA, true); c.restore();
    c.restore();
  }
  defEnemy('stymphalian', {
    box: [-16, -18, 19, 13], head: [7, -5], shR: 8, face: -1, flyer: true, skyY: 105,
    states: { fly: 4, atk: 1 }, base: 'fly', fps: { fly: 12 },
    alias: { drop: 'atk', feather: 'atk', shoot: 'atk', aim: 'atk', tele: 'atk' },
    draw: drawStymphalian,
  });

  // ------------------------------------------------------------------ cyclops: Cyclops Hurler
  function boulder(c, x, y, r) {
    blob(c, [x - r, y + r * 0.1, x - r * 0.8, y - r * 0.7, x - r * 0.1, y - r, x + r * 0.75, y - r * 0.75, x + r, y, x + r * 0.7, y + r * 0.75, x - r * 0.1, y + r * 0.95, x - r * 0.8, y + r * 0.6], '#6A6058', { ink: 1.6, sd: r * 0.5, lh: 1.4, light: '#9A9088' });
    c.strokeStyle = rgba('#3A3430', 0.8); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(x - r * 0.3, y - r * 0.5); c.lineTo(x + r * 0.1, y - r * 0.1); c.lineTo(x + r * 0.05, y + r * 0.4); c.moveTo(x + r * 0.1, y - r * 0.1); c.lineTo(x + r * 0.5, y - r * 0.2); c.stroke();
  }
  function drawCyclops(c, st, f, n) {
    const skin = '#6E7F8C', rim = '#9AAAB6', fur = '#5A3A22';
    const p = (f / n) * TAU;
    const walk = st === 'walk';
    const bob = walk ? -1.6 * Math.abs(Math.sin(p)) : 0;
    const lean = st === 'atk' ? 0.22 : st === 'tele' ? -0.08 * f : 0.05;
    const hipY = -33 + bob;
    const o = { ink: 1.8, sd: 3.4, lh: 1.2, light: rim };
    c.save();
    // far leg
    const legA = (q) => walk ? [0.34 * Math.sin(q), 0.34 * Math.sin(q) - 0.25 * Math.max(0, Math.cos(q))] : (st === 'atk' ? [-0.35, -0.05] : [-0.08, 0]);
    let a = legA(p + Math.PI);
    let L = limb2(c, -5, hipY, a[0], 16, a[1], 16, 10, 8, 6.6, shade(skin, -0.25), o);
    form(c, (cc) => ell(cc, L[2] + 3, L[3] - 1.4, 9, 4), shade(skin, -0.3), { ink: 1.6, sd: 1.4, lh: 0.6 });
    c.translate(0, hipY); c.rotate(lean); c.translate(0, -hipY);
    // far arm (behind the body)
    const farA = st === 'atk' ? [-1.2, -0.6] : st === 'tele' ? [0.4 + f * 0.25, 1.6 + f * 0.3] : walk ? [-0.3 * Math.sin(p), 0.3] : [0.1, 0.3];
    L = limb2(c, -14, -74 + bob, farA[0], 19, farA[1], 18, 9, 7.4, 6.4, shade(skin, -0.25), o);
    oval(c, L[2], L[3], 7, 6, 0, shade(skin, -0.25), { ink: 1.6, sd: 1.6, lh: 0.6 });
    // the hulking torso and pot belly
    const tb = [-17, hipY + 4, -23, -50 + bob, -26, -72 + bob, -16, -88 + bob, 2, -92 + bob, 18, -86 + bob, 27, -70 + bob, 27, -54 + bob, 22, -40 + bob, 10, hipY + 7];
    blob(c, tb, skin, { ink: 2, sd: 9, lh: 1.8, light: rim });
    // shaggy hair on the hunched back
    c.fillStyle = '#3A3E48';
    c.beginPath(); for (let i = 0; i < 5; i++) { const x = -18 + i * 5, y = -84 + bob + Math.abs(i - 2) * 1.6; c.moveTo(x - 2.4, y + 2); c.lineTo(x - 0.6, y - 2.6); c.lineTo(x + 2.2, y + 2); c.closePath(); } c.fill();
    c.strokeStyle = rgba('#4A5A66', 0.85); c.lineWidth = 1.1; c.lineCap = 'round';
    c.beginPath(); c.moveTo(4, -70 + bob); c.quadraticCurveTo(10, -66 + bob, 16, -70 + bob); c.moveTo(14, -56 + bob); c.quadraticCurveTo(18, -50 + bob, 15, -45 + bob); c.moveTo(-4, -72 + bob); c.quadraticCurveTo(-2, -66 + bob, 2, -64 + bob); c.stroke();
    c.fillStyle = '#4A5A66'; c.beginPath(); circ(c, 13, -50 + bob, 0.9); c.fill();
    // shaggy fur loincloth
    const lc = [];
    lc.push(-18, hipY - 2, 20, hipY - 4);
    for (let i = 0; i <= 8; i++) { const x = 20 - i * 4.8; lc.push(x, hipY + 8 + (i % 2 ? 4 : 0)); }
    form(c, (cc) => poly(cc, lc), fur, { ink: 1.6, sd: 3, lh: 1, light: '#8A6040' });
    c.strokeStyle = rgba('#3A2414', 0.85); c.lineWidth = 0.9;
    c.beginPath(); for (let i = 0; i < 7; i++) { const x = -15 + i * 5; c.moveTo(x, hipY); c.lineTo(x - 1.4, hipY + 6); } c.stroke();
    form(c, (cc) => poly(cc, [-19, hipY - 4, 21, hipY - 6, 21, hipY - 1.6, -19, hipY + 0.4]), '#3A2A1A', { ink: 1.2, sd: 0.8, lh: 0.6 });
    // small head sunk between the shoulders, one huge eye
    const hx = 14, hy = -86 + bob;
    blob(c, [hx - 9, hy + 6, hx - 10, hy - 4, hx - 4, hy - 11, hx + 5, hy - 11, hx + 11, hy - 4, hx + 12, hy + 5, hx + 6, hy + 10, hx - 4, hy + 10], skin, { ink: 1.8, sd: 3.4, lh: 1.2, light: rim });
    form(c, (cc) => poly(cc, [hx - 10, hy - 1, hx - 13, hy - 5, hx - 9, hy - 4]), skin, { ink: 1.2, sd: 0.6, lh: 0.4, light: rim });
    const eo = st === 'tele' ? 0.6 : 0;
    c.fillStyle = '#F4F0E4'; c.beginPath(); ell(c, hx + 3.6, hy - 2, 5.4, 4.6 + eo); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
    eye(c, hx + 5, hy - 2, 2.5);
    c.fillStyle = INK; c.beginPath(); circ(c, hx + 5.4, hy - 2, 1.1); c.fill();
    c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, hx + 4.2, hy - 3.4, 0.7); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(hx - 3, hy - 7 - eo * 2); c.quadraticCurveTo(hx + 3, hy - 9.6, hx + 10, hy - 6 - eo * 2); c.stroke();
    c.fillStyle = '#2A1A1E'; c.beginPath(); c.moveTo(hx + 2, hy + 5.4); c.quadraticCurveTo(hx + 6, hy + 8 + (st === 'atk' ? 2 : 0), hx + 10, hy + 4.6); c.closePath(); c.fill();
    teethRow(c, hx + 3, hy + 5.6, hx + 9.4, hy + 5, 3, -1.6, '#E8E0C8');
    // near arm with the boulder
    let hand, bl = null;
    if (st === 'tele') { hand = [[32, -70], [26, -98], [8, -112]][f]; bl = [hand[0], hand[1] - 8]; }
    else if (st === 'atk') { hand = f ? [40, -24] : [30, -40]; if (!f) bl = [hand[0] + 5, hand[1] + 4]; }
    else { hand = walk ? [26 + Math.sin(p) * 2, -38 + bob] : [26, -38]; bl = [hand[0] + 2, hand[1] + 9]; }
    const shx = 13, shy = -74 + bob;
    const dx = hand[0] - shx, dy = hand[1] - shy, D = Math.hypot(dx, dy), ux = dx / D, uy = dy / D;
    const bend = Math.sqrt(Math.max(0, 36 * 36 / 4 - D * D / 4)) * (st === 'tele' ? -1 : 1);
    const ex = (shx + hand[0]) / 2 - uy * bend * 0.6, ey = (shy + hand[1]) / 2 + ux * bend * 0.6;
    if (bl && st === 'tele') boulder(c, bl[0], bl[1], 10);
    tubeF(c, [shx, shy, ex, ey, hand[0], hand[1]], [10, 8, 6.6], skin, o);
    if (bl && st !== 'tele') boulder(c, bl[0], bl[1], 10);
    oval(c, hand[0], hand[1], 7.2, 6.4, 0, skin, { ink: 1.6, sd: 2, lh: 0.8, light: rim });
    c.strokeStyle = rgba('#4A5A66', 0.9); c.lineWidth = 0.9;
    c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(hand[0] + 2, hand[1] - 2 + i * 2.6); c.lineTo(hand[0] + 6, hand[1] - 2 + i * 2.6); } c.stroke();
    c.restore();
    // near leg in front
    a = legA(p);
    L = limb2(c, 7, hipY, a[0], 16, a[1], 16, 10.6, 8.4, 7, skin, o);
    form(c, (cc) => ell(cc, L[2] + 3.4, L[3] - 1.4, 9.4, 4.2), shade(skin, -0.08), { ink: 1.6, sd: 1.4, lh: 0.8, light: rim });
  }
  defEnemy('cyclops', {
    box: [-42, -124, 58, 4], head: [16, -98], shR: 30, face: -1, flyer: false, bar: true,
    states: { walk: 4, idle: 1, tele: 3, atk: 2 }, base: 'walk', fps: { walk: 5 },
    alias: { raise: 'tele', lift: 'tele', aim: 'tele', bowl: 'atk', throw: 'atk', hurl: 'atk', stop: 'idle', stand: 'idle', hold: 'idle' },
    draw: drawCyclops,
  });

  // ------------------------------------------------------------------ khalkeos: Bronze Sentinel
  const VERD = '#4F8A7A', VERD_L = '#86BCA8', VERD_S = '#2C564C', BRZ = '#B8862E';
  function rivets(c, pts) { c.fillStyle = '#E0B060'; c.beginPath(); for (let i = 0; i < pts.length; i += 2) circ(c, pts[i], pts[i + 1], 0.9); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.5; c.stroke(); }
  function drawKhalkeos(c, st, f, n) {
    const p = (f / n) * TAU;
    const walk = st === 'walk';
    const bob = walk ? -1.4 * Math.abs(Math.sin(p)) : 0;
    const twist = st === 'tele' ? -0.08 - f * 0.04 : st === 'atk' ? 0.12 : 0;
    const hipY = -54 + bob;
    const o = { ink: 1.8, sd: 3, lh: 1.2, light: VERD_L, shadow: VERD_S };
    const legA = (q) => walk ? [0.26 * Math.sin(q), 0.26 * Math.sin(q) - 0.2 * Math.max(0, Math.cos(q))] : st === 'atk' ? [-0.3, -0.1] : st === 'tele' ? [0.2, 0.05] : [0, 0];
    const leg = (x, q, far) => {
      const a = legA(q);
      const col = far ? shade(VERD, -0.25) : VERD;
      const L = limb2(c, x, hipY, a[0], 26, a[1], 24, 10.6, 7.4, 6, col, Object.assign({}, o, far ? { light: VERD } : NO));
      // bronze greave rim at the knee
      oval(c, L[0], L[1], 5.4, 4.6, 0, far ? shade(BRZ, -0.25) : BRZ, { ink: 1.4, sd: 1.4, lh: 0.8 });
      form(c, (cc) => { cc.moveTo(L[2] - 6, L[3] + 2); cc.lineTo(L[2] - 5, L[3] - 4); cc.lineTo(L[2] + 6, L[3] - 3.4); cc.lineTo(L[2] + 11, L[3] + 2); cc.closePath(); }, col, Object.assign({}, o, { sd: 1.6 }));
      if (!far) {
        if (FANCH) FANCH.vein = [L[2] + 1, L[3] - 3];
        bakedGlow(c, L[2] + 1, L[3] - 3, 10, TEAL, 0.7);
        inkLine(c, (cc) => { cc.moveTo(L[2] - 3, L[3] - 7); cc.lineTo(L[2], L[3] - 4); cc.lineTo(L[2] - 1, L[3] - 1); cc.lineTo(L[2] + 3, L[3] + 1); }, 1.6, TEAL, 0.7);
        c.strokeStyle = '#E8FFFB'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(L[2] - 2.6, L[3] - 6.4); c.lineTo(L[2], L[3] - 4); c.stroke();
      }
    };
    leg(-6, p + Math.PI, true);
    c.save(); c.translate(0, hipY); c.rotate(twist); c.translate(0, -hipY);
    // far arm
    const fa = st === 'tele' ? [0.9, 1.9] : st === 'atk' ? [-1.0, -0.6] : walk ? [-0.28 * Math.sin(p), 0.15] : [0, 0.1];
    let L = limb2(c, -20, -100 + bob, fa[0], 23, fa[1], 21, 9, 7, 6.4, shade(VERD, -0.25), Object.assign({}, o, { light: VERD }));
    form(c, (cc) => ell(cc, L[2], L[3] + 2, 6.4, 6), shade(VERD, -0.25), { ink: 1.6, sd: 2, lh: 0.8 });
    // pteruges skirt of bronze-edged strips
    for (let i = 0; i < 7; i++) {
      const x = -18 + i * 6;
      form(c, (cc) => poly(cc, [x, hipY - 4, x + 5.4, hipY - 4, x + 5, hipY + 9, x + 0.4, hipY + 9]), i % 2 ? shade(VERD, -0.1) : VERD, { ink: 1.2, sd: 2, lh: 0.8, light: VERD_L, shadow: VERD_S });
      c.fillStyle = BRZ; c.fillRect(x + 0.6, hipY + 7, 4.2, 1.6);
    }
    // muscle cuirass
    const tb = [-15, hipY - 2, -18, -78 + bob, -28, -98 + bob, -16, -108 + bob, 16, -108 + bob, 30, -98 + bob, 20, -78 + bob, 15, hipY - 2];
    blob(c, tb, VERD, { ink: 2, sd: 8, lh: 1.8, light: VERD_L, shadow: VERD_S });
    c.save(); c.beginPath(); spline(c, tb, true); c.clip();
    c.strokeStyle = rgba(VERD_S, 0.9); c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(2, -100 + bob); c.lineTo(2, hipY - 2); c.moveTo(-14, -86 + bob); c.quadraticCurveTo(-6, -80 + bob, 2, -86 + bob); c.quadraticCurveTo(10, -80 + bob, 18, -86 + bob);
    c.moveTo(-12, -72 + bob); c.quadraticCurveTo(2, -68 + bob, 16, -72 + bob); c.stroke();
    c.strokeStyle = rgba(BRZ, 0.9); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-24, -98 + bob); c.quadraticCurveTo(0, -104 + bob, 25, -98 + bob); c.stroke();
    c.fillStyle = rgba('#2A4A40', 0.5); c.beginPath(); ell(c, 10, -78 + bob, 3, 5); ell(c, -10, -92 + bob, 2, 3); c.fill();
    c.restore();
    rivets(c, [-17, -96 + bob, -8, -101 + bob, 8, -101 + bob, 18, -96 + bob, -16, hipY - 4, -4, hipY - 4, 8, hipY - 4, 17, hipY - 4]);
    form(c, (cc) => poly(cc, [-21, hipY - 6, 21, hipY - 6, 21, hipY - 1, -21, hipY - 1]), BRZ, { ink: 1.3, sd: 1, lh: 0.8 });
    // the blank helm with its teal slit
    const hx = 3, hy = -118 + bob;
    c.save(); c.translate(hx, hy + 10); c.scale(1.18, 1.18); c.translate(-hx, -hy - 10);
    form(c, (cc) => { cc.moveTo(hx - 11, hy + 10); cc.lineTo(hx - 12, hy - 1); cc.quadraticCurveTo(hx - 10, hy - 13, hx + 1, hy - 13); cc.quadraticCurveTo(hx + 12, hy - 12, hx + 13, hy - 1); cc.lineTo(hx + 12, hy + 7); cc.lineTo(hx + 4, hy + 12); cc.lineTo(hx - 4, hy + 12); cc.closePath(); }, VERD, { ink: 2, sd: 4, lh: 1.4, light: VERD_L, shadow: VERD_S });
    c.strokeStyle = BRZ; c.lineWidth = 1.3; c.beginPath(); c.moveTo(hx - 11, hy - 3); c.quadraticCurveTo(hx, hy - 6, hx + 13, hy - 3); c.stroke();
    bakedGlow(c, hx + 6, hy + 1, 10, TEAL, st === 'tele' ? 0.9 : 0.6);
    c.fillStyle = '#0C0A10'; c.beginPath(); c.moveTo(hx - 3, hy + 0.4); c.lineTo(hx + 13, hy - 0.4); c.lineTo(hx + 13, hy + 2.6); c.lineTo(hx - 3, hy + 2.6); c.closePath(); c.fill();
    c.fillStyle = TEAL; c.fillRect(hx - 1.6, hy + 1, 14, 1.2);
    c.fillStyle = '#E8FFFB'; c.fillRect(hx + 4, hy + 1.2, 5, 0.6);
    rivets(c, [hx - 8, hy + 6, hx + 1, hy - 9, hx - 7, hy - 7]);
    c.restore();
    // near arm: swinging, wound back for the punch, or punching
    const na = st === 'tele' ? [-0.7 - f * 0.4, 0.5 + f * 0.6] : st === 'atk' ? (f ? [1.75, 1.55] : [1.25, 1.65]) : walk ? [0.28 * Math.sin(p), 0.2] : [0.05, 0.12];
    L = limb2(c, 20, -100 + bob, na[0], 23, na[1], 22, 9.6, 7.4, 6.8, VERD, o);
    oval(c, L[0], L[1], 5.6, 4.8, 0, BRZ, { ink: 1.4, sd: 1.4, lh: 0.8 });
    form(c, (cc) => ell(cc, L[2], L[3] + 1, 7.6, 7), VERD, { ink: 1.8, sd: 2.6, lh: 1, light: VERD_L, shadow: VERD_S });
    c.strokeStyle = rgba(VERD_S, 0.9); c.lineWidth = 0.9; c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(L[2] + 2.4, L[3] - 2 + i * 2.6); c.lineTo(L[2] + 6, L[3] - 2 + i * 2.6); } c.stroke();
    oval(c, 20, -100 + bob, 10, 7.6, -0.2, VERD, { ink: 1.8, sd: 3, lh: 1.2, light: VERD_L, shadow: VERD_S });
    rivets(c, [16, -102 + bob, 23, -103 + bob]);
    c.restore();
    leg(6, p, false);
  }
  defEnemy('khalkeos', {
    box: [-50, -138, 72, 4], head: [6, -133], shR: 34, face: -1, flyer: false, bar: true,
    states: { walk: 4, tele: 2, atk: 2, hurt: 1 }, base: 'walk', fps: { walk: 4 },
    alias: { punch: 'atk', windup: 'tele', aim: 'tele', block: 'walk', recoil: 'hurt' },
    draw: drawKhalkeos,
    live(ctx, e, s, t, ph) {   // the ankle vein pulses
      const v = e.anch && e.anch.vein;
      if (v) drawGlow(ctx, TEAL, v[0], v[1], 9 + Math.sin(t * 5 + ph * 6) * 2.5, 0.5 + 0.25 * Math.sin(t * 5 + ph * 6));
    },
  });

  // ------------------------------------------------------------------ bone_chariot: the Bone Chariot (elite)
  function skeletalHorse(c, x, y, p, far, st) {
    c.save(); c.translate(x, y); c.scale(1.3, 1.3); c.translate(-x, -y);
    const B = far ? BONE_SH : BONE, ink = 1.2;
    const tele0 = st === 'tele', hd0 = tele0 ? 0.45 : 0;
    // the ghost of the horse's body, a dark soul-mist the bones hang in
    c.fillStyle = far ? 'rgba(20,40,44,0.5)' : 'rgba(30,62,64,0.55)';
    c.beginPath(); spline(c, [x - 16, y, x - 12, y - 6, x + 2, y - 7, x + 11, y - 6, x + 16 + hd0 * 4, y - 13 + hd0 * 10, x + 20 + hd0 * 4, y - 12 + hd0 * 10, x + 14, y + 2, x + 4, y + 6, x - 10, y + 5], true); c.fill();
    const bl = (x1, y1, x2, y2, w, knob) => {
      limb(c, x1, y1, x2, y2, w * 0.5, w * 0.42, B, { ink, sd: w * 0.45, lh: 0.4, shadow: far ? '#7A725E' : BONE_SH });
      if (knob) oval(c, x2, y2, w * 0.6, w * 0.6, 0, B, { ink: ink * 0.85, sd: w * 0.35, lh: 0.3, shadow: far ? '#7A725E' : BONE_SH });
    };
    const leg = (hx, hy, a) => {
      const k = joint(hx, hy, 8, a[0]), e = joint(k[0], k[1], 8.4, a[1]);
      bl(hx, hy, k[0], k[1], 2.2, true); bl(k[0], k[1], e[0], e[1], 1.8, false);
      hoof(c, e[0], e[1], a[1], 0.85, far ? '#2A2430' : '#16121A');
    };
    const tele = st === 'tele';
    const q = tele ? 0.6 : p;
    leg(x - 11, y + 3, tele ? [-0.5, 0.1] : gallop(q + 0.5, false));
    leg(x + 9, y + 3, tele ? [0.7, -0.3] : gallop(q + Math.PI * 0.9 + 0.5, true));
    // spine, ribs, pelvis
    bl(x - 13, y - 2, x + 11, y - 3, 2.4, false);
    for (let i = 0; i < 4; i++) { c.lineCap = 'round'; c.beginPath(); c.arc(x - 3 + i * 3.6, y + 1, 4.4, -2.5, -0.4); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.3; c.strokeStyle = B; c.stroke(); }
    oval(c, x - 13, y, 3.8, 3, 0, B, { ink, sd: 1.2, lh: 0.4, shadow: BONE_SH });
    // neck and skull, head lowered for the ram
    const hd = tele ? 0.45 : 0;
    const nx = x + 11, ny = y - 3;
    const hx = nx + 8 + hd * 4, hy = ny - 9 + hd * 10;
    bl(nx, ny, hx - 2, hy + 1, 2.4, false);
    // teal flame mane
    c.save(); c.globalAlpha = far ? 0.7 : 1;
    c.fillStyle = TEAL;
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const u = i / 3, mx = lerp(nx - 1, hx - 3, u), my = lerp(ny - 1, hy - 1, u);
      const fl = 4 + Math.sin(p * 2 + i * 1.7) * 1.6;
      c.moveTo(mx - 1.6, my); c.quadraticCurveTo(mx - 3, my - fl * 0.6, mx - 4.4 - fl * 0.4, my - fl); c.quadraticCurveTo(mx, my - fl * 0.5, mx + 1.6, my); c.closePath();
    }
    c.fill();
    c.fillStyle = '#E8FFFB';
    c.beginPath(); for (let i = 0; i < 4; i++) { const u = i / 3, mx = lerp(nx - 1, hx - 3, u), my = lerp(ny - 1, hy - 1, u); c.moveTo(mx - 0.6, my); c.lineTo(mx - 1.8, my - 2.4); c.lineTo(mx + 0.6, my); c.closePath(); } c.fill();
    c.restore();
    c.save(); c.translate(hx, hy); c.rotate(0.35 + hd);
    blob(c, [-3, -2.4, 1, -3.6, 7, -2, 9.4, 0.2, 8.6, 2, 3, 2.4, -2.6, 2], B, { ink, sd: 1.4, lh: 0.4, shadow: BONE_SH });
    c.fillStyle = INK; c.beginPath(); ell(c, 1.2, -0.8, 1.6, 1.3); c.fill();
    eye(c, 1.3, -0.8, 0.6);
    teethRow(c, 3.4, 1.8, 8.4, 1.6, 3, 1.2, '#FFFFFF');
    c.restore();
    c.restore();
    return [hx, hy];
  }
  function drawBoneChariot(c, st, f, n) {
    const p = (f / Math.max(1, n)) * TAU;
    const run = st === 'run' || st === 'aim' || st === 'throw';
    const pp = run ? p : st === 'atk' ? p * 0.5 : 0.3;
    const tilt = st === 'atk' ? (f ? 0.05 : -0.04) : 0;
    c.save();
    c.translate(-20, 0); c.rotate(tilt); c.translate(20, 0);
    // far horse, then the pole and yoke
    skeletalHorse(c, 20, -31, pp + 0.5, true, st);
    // far wheel peeking out behind the car
    const wheel = (wx, wy, r, far) => {
      const rot = (f / 4) * (Math.PI / 3) * (run || st === 'atk' ? 1 : 0);
      const col = far ? BONE_SH : BONE;
      c.save(); c.translate(wx, wy);
      // scythe blade from the hub, sweeping back along the road
      if (!far) {
        form(c, (cc) => { cc.moveTo(-2, -1.6); cc.quadraticCurveTo(-14, -4, -27, 3); cc.quadraticCurveTo(-15, 1.2, -2, 1.6); cc.closePath(); }, '#B8862E', { ink: 1.2, sd: 1, lh: 0.8, light: '#F0C870' });
      }
      c.strokeStyle = INK; c.lineWidth = 5.4; c.beginPath(); circ(c, 0, 0, r); c.stroke();
      c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath(); circ(c, 0, 0, r); c.stroke();
      c.strokeStyle = rgba('#FFFFFF', far ? 0.2 : 0.5); c.lineWidth = 0.8; c.beginPath(); c.arc(0, 0, r + 0.6, -2.6, -0.8); c.stroke();
      for (let i = 0; i < 6; i++) {
        const a = rot + i * Math.PI / 3;
        const x2 = Math.cos(a) * (r - 1), y2 = Math.sin(a) * (r - 1);
        limb(c, 0, 0, x2, y2, 1.1, 0.8, col, { ink: 1, sd: 0.5, lh: 0.3, shadow: BONE_SH });
      }
      oval(c, 0, 0, 3.4, 3.4, 0, col, { ink: 1.2, sd: 1.2, lh: 0.5, shadow: BONE_SH });
      c.fillStyle = INK; c.beginPath(); circ(c, 0.8, -0.4, 0.8); circ(c, -0.9, -0.4, 0.8); c.fill();
      c.restore();
    };
    wheel(-24, -14, 13.4, true);
    limb(c, -6, -18, 34, -28, 1.4, 1.1, '#4A3A2A', { ink: 1.1, sd: 0.6, lh: 0.4 });
    // the spearman at the back of the car
    const spx = -40, spy = -16;
    const aim = st === 'aim', thr = st === 'throw';
    boneL(c, spx, spy, spx - 1, spy - 9, 2, false, 1.1);
    boneL(c, spx - 1, spy - 9, spx + 0.6, spy - 20, 2, false, 1.1);
    const shx = spx + 0.6, shy = spy - 18;
    const sk = (x, y, helmCol) => {
      blob(c, [x - 3, y + 1, x - 3.2, y - 2.6, x, y - 4.6, x + 3.4, y - 3.2, x + 4.4, y, x + 3.2, y + 2.4, x + 0.4, y + 2.8], BONE, { ink: 1.2, sd: 1.4, lh: 0.4, shadow: BONE_SH });
      c.fillStyle = INK; c.beginPath(); ell(c, x + 2.2, y - 0.4, 1.3, 1.5); c.fill();
      eye(c, x + 2.3, y - 0.4, 0.6);
      blob(c, [x - 4, y + 1.4, x - 4.2, y - 2.8, x - 1, y - 6, x + 3.4, y - 5.4, x + 5, y - 2.2, x + 1.4, y - 2.4, x - 1, y - 0.8, x - 1.2, y + 1.8], helmCol, { ink: 1.2, sd: 1.2, lh: 0.7, light: '#A07A4A' });
    };
    sk(spx + 1.4, spy - 24, '#6E5238');
    if (!thr) {
      c.save(); c.translate(shx + (aim ? -4 : 3), shy + (aim ? -4 : 2)); c.rotate(aim ? -0.35 : -1.35);
      limb(c, -12, 0, 22, 0, 0.9, 0.8, '#6A4A2E', { ink: 1, sd: 0.5, lh: 0.4 });
      form(c, (cc) => poly(cc, [21, -2, 28, 0, 21, 2]), '#C08A3A', { ink: 1, sd: 0.7, lh: 0.5 });
      c.restore();
    }
    if (aim) { boneL(c, shx, shy + 1, shx - 5, shy - 2, 1.6, true, 1); boneL(c, shx - 5, shy - 2, shx - 4, shy - 6, 1.4, false, 1); }
    else if (thr) { boneL(c, shx, shy + 1, shx + 6, shy - 2, 1.6, true, 1); boneL(c, shx + 6, shy - 2, shx + 12, shy - 3, 1.4, false, 1); }
    else { boneL(c, shx, shy + 1, shx + 3, shy + 5, 1.6, true, 1); boneL(c, shx + 3, shy + 5, shx + 4, shy + 1, 1.4, false, 1); }
    // the driver, leaning into the reins, whip raised
    const dx = -24, dy = -16;
    boneL(c, dx, dy, dx + 1, dy - 9, 2, false, 1.1);
    boneL(c, dx + 1, dy - 9, dx + 4, dy - 19, 2, false, 1.1);
    sk(dx + 5.4, dy - 24, '#5A4630');
    const whipUp = st === 'tele' || (run && f % 2 === 0);
    const wh = whipUp ? [dx + 2, dy - 30] : [dx + 9, dy - 22];
    boneL(c, dx + 4, dy - 18, (dx + 4 + wh[0]) / 2 - 2, (dy - 18 + wh[1]) / 2 + 1, 1.5, true, 1);
    boneL(c, (dx + 4 + wh[0]) / 2 - 2, (dy - 18 + wh[1]) / 2 + 1, wh[0], wh[1], 1.3, false, 1);
    inkLine(c, (cc) => { cc.moveTo(wh[0], wh[1]); cc.bezierCurveTo(wh[0] + 6, wh[1] - 8, wh[0] + 16, wh[1] - 6, wh[0] + 22, wh[1] + (whipUp ? -2 : 6)); }, 0.8, '#3A2A1A', 0.6);
    boneL(c, dx + 4, dy - 17, dx + 9, dy - 12, 1.5, true, 1); boneL(c, dx + 9, dy - 12, dx + 14, dy - 14, 1.3, false, 1);
    // the car: a breastwork of ribs capped with skulls
    const car = [-50, -14, -50, -22, -44, -27, -30, -34, -16, -34, -10, -26, -8, -14];
    form(c, (cc) => poly(cc, car), '#4A3E34', { ink: 1.6, sd: 2, lh: 0.8, light: '#6A5A4A' });
    c.save(); c.beginPath(); poly(c, car); c.clip();
    c.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const x = -48 + i * 6; c.beginPath(); c.moveTo(x, -13); c.quadraticCurveTo(x + 4, -24, x + 1.6, -36); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = BONE; c.stroke(); }
    c.restore();
    inkLine(c, (cc) => { cc.moveTo(-50, -14); cc.lineTo(-8, -14); }, 2.4, BONE_SH, 1);
    for (let i = 0; i < 3; i++) pSkull(c, -40 + i * 10, -31.6 - (i === 1 ? 2.4 : 0), 0.8, BONE);
    // near wheel with the scythe
    wheel(-22, -13.4, 13.4, false);
    // near horse in front
    skeletalHorse(c, 28, -29, pp, false, st);
    inkLine(c, (cc) => { cc.moveTo(dx + 14, dy - 14); cc.quadraticCurveTo(22, -34, 50, -40); }, 0.6, '#2A1E16', 0.4);
    c.restore();
  }
  defEnemy('bone_chariot', {
    box: [-64, -66, 76, 6], head: [-18, -46], shR: 40, shW: 66, shX: 4, face: 1, flyer: false, bar: true,
    states: { run: 4, tele: 1, atk: 2, aim: 1, throw: 1 }, base: 'run', fps: { run: 10, atk: 8 },
    alias: { ram: 'atk', swerve: 'atk', side_ram: 'atk', bracket: 'tele', spear: 'throw', throw_spear: 'throw', shoot: 'throw' },
    draw: drawBoneChariot,
  });

  // ------------------------------------------------------------------ hydra_spawn: Young Hydra (elite)
  const HY = '#2E4A2A', HY_L = '#4E6E44', HY_S = '#1A2A18', HY_BELLY = '#7A8A52';
  function drawHydraBody(c, st, f, n) {
    const p = (f / n) * TAU;
    const pts = [], rad = [];
    const N = 9;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const x = lerp(-64, 14, u);
      const y = -6 - Math.max(0, Math.sin(u * 6.2 - p)) * 7 * (0.4 + u * 0.6) - u * 6;
      pts.push(x, y); rad.push(lerp(1.4, 9.4, Math.pow(u, 0.8)));
    }
    // belly plates and a ridged back
    tubeF(c, pts, rad, HY, { ink: 1.8, sd: 4, lh: 1.4, light: HY_L, shadow: HY_S });
    c.save(); c.beginPath(); tube(c, pts, rad); c.clip();
    c.strokeStyle = rgba(HY_BELLY, 0.85); c.lineWidth = 1;
    c.beginPath();
    for (let i = 1; i < N; i++) { const x = pts[i * 2], y = pts[i * 2 + 1] + rad[i] * 0.75; c.moveTo(x - rad[i] * 0.5, y); c.lineTo(x + rad[i] * 0.3, y - 0.4); }
    c.stroke();
    c.fillStyle = rgba('#14200F', 0.55);
    c.beginPath(); for (let i = 2; i < N; i++) { const x = pts[i * 2], y = pts[i * 2 + 1]; ell(c, x + 1, y - rad[i] * 0.1, rad[i] * 0.22, rad[i] * 0.16); } c.fill();
    c.restore();
    c.fillStyle = '#1A2A18'; c.strokeStyle = INK; c.lineWidth = 0.9;
    for (let i = 2; i < N - 1; i++) {
      const x = pts[i * 2], y = pts[i * 2 + 1] - rad[i] + 0.6;
      c.beginPath(); c.moveTo(x - 2, y + 0.6); c.lineTo(x - 0.4, y - 2.6 - i * 0.2); c.lineTo(x + 1.6, y + 0.6); c.closePath(); c.fill(); c.stroke();
    }
    // the chest where the necks rise
    oval(c, 14, -14, 9.6, 8.4, 0, HY, { ink: 1.8, sd: 3.4, lh: 1.2, light: HY_L, shadow: HY_S });
    c.strokeStyle = rgba(HY_BELLY, 0.9); c.lineWidth = 1;
    c.beginPath(); for (let i = 0; i < 3; i++) { c.moveTo(16 + i * 1.8, -9 + i * 1.2); c.lineTo(21 + i * 0.6, -12 + i * 1.4); } c.stroke();
  }
  defEnemy('__hydra_body', {
    box: [-68, -26, 26, 4], head: [14, -40], shR: 40, face: 1, states: { slither: 4 }, base: 'slither', fps: { slither: 6 },
    draw: drawHydraBody,
  });
  function drawHydraHead(c, st, f, n) {
    if (st === 'stump' || st === 'sealed') {
      // the cut end of a neck, pointing right
      form(c, (cc) => { cc.moveTo(-6, -4.4); cc.lineTo(1, -4.8); cc.lineTo(2.6, -3); cc.lineTo(1.6, -1.2); cc.lineTo(3, 0.6); cc.lineTo(1.4, 2.6); cc.lineTo(2.2, 4.2); cc.lineTo(-6, 4.4); cc.closePath(); }, HY, { ink: 1.4, sd: 1.6, lh: 0.8, light: HY_L, shadow: HY_S });
      if (st === 'stump') {
        form(c, (cc) => ell(cc, 1.6, 0, 1.8, 4.2), '#7A9A5A', { ink: 1.1, sd: 0.8, lh: 0.5, light: '#A8C880' });
        c.fillStyle = '#4E6E3A'; c.beginPath(); ell(c, 1.8, 0, 0.8, 2.2); c.fill();
      } else {
        form(c, (cc) => { cc.moveTo(0, -5.4); cc.quadraticCurveTo(7.4, -5, 7.6, 0); cc.quadraticCurveTo(7.4, 5, 0, 5.4); cc.closePath(); }, '#8E8E8A', { ink: 1.3, sd: 1.6, lh: 0.8, light: '#C8C8C0' });
        c.strokeStyle = rgba('#4A4A48', 0.9); c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(2, -3.6); c.lineTo(4, -1); c.lineTo(3, 1.6); c.moveTo(5.4, 2.6); c.lineTo(4.4, 4); c.stroke();
      }
      return;
    }
    const small = st === 'small';
    const open = f === 1;
    c.save();
    if (small) c.scale(0.68, 0.68);
    // teal frill fanned behind the head
    const fr = [];
    for (let i = 0; i <= 6; i++) { const a = Math.PI * (0.55 + i * 0.15); const r = i % 2 ? 6 : 10.4; fr.push(-1 + Math.cos(a) * r, -1 + Math.sin(a) * r * 0.95); }
    fr.push(-1, 3);
    form(c, (cc) => poly(cc, fr), '#2E8C7E', { ink: 1.3, sd: 1.4, lh: 0.8, light: TEAL });
    c.strokeStyle = rgba('#8CFFF0', 0.85); c.lineWidth = 0.7;
    c.beginPath(); for (let i = 0; i <= 6; i += 2) { const a = Math.PI * (0.55 + i * 0.15); c.moveTo(-1, -1); c.lineTo(-1 + Math.cos(a) * 8.6, -1 + Math.sin(a) * 8.2); } c.stroke();
    // jaw (open shows the magenta mouth)
    const jo = open ? 4 : 0.6;
    form(c, (cc) => { cc.moveTo(-2, 1); cc.lineTo(10, 1.6 + jo * 0.4); cc.lineTo(12.4, 2.6 + jo); cc.lineTo(4, 4.6 + jo * 0.5); cc.lineTo(-2, 3.6); cc.closePath(); }, HY, { ink: 1.2, sd: 1, lh: 0.4, light: HY_L, shadow: HY_S });
    if (open) {
      c.fillStyle = MAG; c.beginPath(); c.moveTo(1, 1.2); c.lineTo(11.6, 0.4); c.lineTo(11.6, 2.6 + jo * 0.8); c.lineTo(3, 3.6); c.closePath(); c.fill();
      bakedGlow(c, 10, 1.6, 6, MAG, 0.55);
      c.fillStyle = '#FFE0EC'; c.beginPath(); circ(c, 9.4, 1.6, 0.8); c.fill();
    }
    // skull: long, ridged brow, nostril
    blob(c, [-3, 0.4, -2.6, -3.4, 2, -5.4, 8, -4.2, 13, -1.4, 13.4, 0.6, 8, 1.2, 2, 1.6], HY, { ink: 1.4, sd: 1.6, lh: 0.8, light: HY_L, shadow: HY_S });
    teethRow(c, 4, 1.2, 12.4, 0.6, 4, 1.4, '#F2EEDC');
    if (open) teethRow(c, 4.6, 4.2 + jo * 0.5, 11.6, 2.6 + jo, 3, -1.2, '#F2EEDC');
    c.fillStyle = INK; c.beginPath(); circ(c, 12, -1.6, 0.6); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.1; c.beginPath(); c.moveTo(1.4, -4.4); c.quadraticCurveTo(4.6, -5.6, 7.4, -3.4); c.stroke();
    eye(c, 5.4, -2.6, 1);
    c.restore();
  }
  defEnemy('__hydra_head', {
    box: [-14, -14, 16, 12], head: [0, 0], shR: 6, face: 1, states: { alive: 2, small: 2, stump: 1, sealed: 1 }, base: 'alive',
    draw: drawHydraHead,
  });
  function headState(h) {
    if (h == null) return { st: 'alive', small: false, aim: 0, regrow: 0, flash: 0 };
    if (typeof h === 'string') return { st: h === 'dead' ? 'stump' : (EN.__hydra_head.states[h] || h === 'regrow') ? h : 'alive', small: h === 'small', aim: 0, regrow: 0.5, flash: 0 };
    if (typeof h === 'number') return { st: h > 0 ? 'alive' : 'stump', small: false, aim: 0, regrow: 0, flash: 0 };
    let st = h.state || (h.sealed ? 'sealed' : (h.dead || (h.hp != null && h.hp <= 0)) ? (h.regrow != null && h.regrow > 0 ? 'regrow' : 'stump') : h.small ? 'small' : 'alive');
    if (st === 'dead') st = 'stump';
    return { st, small: st === 'small' || !!h.small, aim: +first(h.aim, h.telegraph, h.tele, 0) || 0, regrow: +h.regrow || 0, flash: +h.flash || 0 };
  }
  function drawHydra(ctx, x, y, s, sc, facing, t, ph, res, touched) {
    const body = EN.__hydra_body, hd = EN.__hydra_head;
    const heads = Array.isArray(s.heads) && s.heads.length ? s.heads : (typeof s.heads === 'number' ? new Array(Math.max(0, Math.min(5, s.heads | 0))).fill('alive') : ['alive', 'alive', 'alive']);
    shadowEllipse(ctx, x - 16 * sc * facing, y, 48 * sc, 9 * sc, 0.25);
    const fl = +s.flash || 0, tint = statusTint(s), stormA = stormAlpha(x, y);
    const bf = Math.floor(t * 8 + ph * 8) % 8;
    const tg = clamp(+s.telegraph || 0, 0, 1) || (/tele|aim|spit/.test(s.anim || '') ? 0.7 : 0);
    const fire = /atk|burst|fire|shoot|spit_fire/.test(s.anim || '');
    ctx.save();
    ctx.translate(x, y);
    if (facing < 0) ctx.scale(-1, 1);
    ctx.scale(sc, sc);
    stackFrame(ctx, body, 'slither', bf, res, touched, tint, stormA, fl);
    // necks and heads: fanned from up-forward to forward
    const bob = Math.sin(t * 6 + ph * TAU) * 0.8;
    const n = heads.length;
    const tintC = tint && TINTS[tint] ? TINTS[tint] : null;
    const colOf = (c0, k) => { let c1 = c0; if (tintC) c1 = mix(c1, tintC.col, tintC.a); if (stormA > 0) c1 = mix(c1, '#22170F', stormA); if (k > 0.01) c1 = mix(c1, '#FFFFFF', k); return c1; };
    const necks = [];
    for (let i = 0; i < n; i++) {
      const H = headState(heads[i]);
      const u = n > 1 ? i / (n - 1) : 0.5;
      const bx = 8 + u * 10, by = -17 + bob - u * 1.5;
      const stump = H.st === 'stump' || H.st === 'sealed' || H.st === 'regrow';
      const aim = clamp(H.aim || tg, 0, 1);
      const ang = (n > 3 ? lerp(-1.7, -0.05, u) : lerp(-1.5, -0.2, u)) + Math.sin(t * 2.2 + i * 1.7 + ph * 6) * 0.1 - aim * 0.2 + (fire ? 0.2 : 0);
      const L = (stump ? 16 : H.small ? 30 : 44) * (1 - aim * 0.12 + (fire ? 0.08 : 0));
      const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx;
      const wv = Math.sin(t * 3 + i * 2.1 + ph * 5) * (stump ? 1 : 3.6);
      const hx = bx + dx * L, hy = by + dy * L;
      const pts = [bx, by, bx + dx * L * 0.35 + px * wv, by + dy * L * 0.35 + py * wv, bx + dx * L * 0.7 - px * wv, by + dy * L * 0.7 - py * wv, hx, hy];
      const rr = H.small ? [4, 3, 2.6, 2.4] : [5.6, 4.4, 3.8, 3.6];
      necks.push({ H, pts, rr, hx, hy, ang, stump, aim, fl: Math.max(fl, H.flash) });
    }
    if (touched) {
      ctx.lineWidth = 2 * 2 + 5; ctx.strokeStyle = TEAL; ctx.lineJoin = 'round';
      for (const k of necks) { ctx.beginPath(); tube(ctx, k.pts, k.rr); ctx.stroke(); }
    }
    for (const k of necks) {
      tubeF(ctx, k.pts, k.rr, colOf(HY, k.fl), { ink: 1.6, sd: 2, lh: 0.9, light: colOf(HY_L, k.fl), shadow: colOf(HY_S, k.fl) });
    }
    for (const k of necks) {
      const H = k.H;
      const ha = k.stump ? Math.atan2(k.hy - k.pts[5], k.hx - k.pts[4]) : k.ang * 0.35 + (k.aim > 0.5 ? -0.15 : 0);
      ctx.save(); ctx.translate(k.hx, k.hy); ctx.rotate(ha);
      if (H.st === 'regrow') {
        stackFrame(ctx, hd, 'stump', 0, res, touched, tint, stormA, k.fl);
        const g = clamp(H.regrow || 0.5, 0, 1);
        for (let q = -1; q <= 1; q += 2) {
          const ba = q * 0.5 - 0.2, bl = 3 + g * 12;
          const ex = Math.cos(ba) * bl, ey = Math.sin(ba) * bl;
          tubeF(ctx, [1, q * 1.6, ex * 0.5, ey * 0.5 + q, ex, ey], [2, 1.8, 1.6].map((r) => r * (0.5 + g * 0.5)), colOf(HY, k.fl), { ink: 1.1, sd: 0.8, lh: 0.4, light: colOf(HY_L, k.fl), shadow: colOf(HY_S, k.fl) });
          ctx.save(); ctx.translate(ex, ey); ctx.scale(0.3 + g * 0.5, 0.3 + g * 0.5); stackFrame(ctx, hd, 'small', 0, res, touched, tint, stormA, k.fl); ctx.restore();
        }
      } else {
        const st = k.stump ? H.st : (H.small ? 'small' : 'alive');
        stackFrame(ctx, hd, st, (k.aim > 0.45 || fire) && !k.stump ? 1 : 0, res, touched, tint, stormA, k.fl);
      }
      ctx.restore();
    }
    let topY = -24;
    for (const k of necks) topY = Math.min(topY, k.hy - 10);
    ctx.restore();
    // overlays above the tallest head
    const top = y + topY * sc;
    if (touched) flameCrown(ctx, x + 10 * sc * facing, top, sc * 0.9, t, ph);
    if (s.status || s.charmed || s.marked) statusMarks(ctx, s, x + 20 * sc * facing, top, x - 10 * sc * facing, y - 14 * sc, 40 * sc, t);
    const hp = s.hp;
    if (hp != null && hp < 0.995 && hp > 0) hpBar(ctx, x - 10 * sc * facing, top - 8, 60, hp);
  }
  defEnemy('hydra_spawn', {
    box: [-68, -70, 60, 4], head: [26, -52], shR: 44, face: 1, flyer: false, bar: true,
    states: { slither: 4 }, base: 'slither', fps: { slither: 6 },
    draw: drawHydraBody, custom: drawHydra,
  });

  // ------------------------------------------------------------------ ker_reaper: Ker Reaper (elite)
  function harpe(c, x, y, ang, s) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
    limb(c, -7, 0, 2, 0, 1.2, 1.1, '#3A2A1A', { ink: 1.1, sd: 0.6, lh: 0.4 });
    form(c, (cc) => { cc.moveTo(1.6, -1.6); cc.lineTo(13, -1.8); cc.bezierCurveTo(19, -2.6, 23, -8, 21, -14); cc.bezierCurveTo(20.6, -9, 17.6, -4.6, 13.4, 1.4); cc.lineTo(1.6, 1.6); cc.closePath(); }, '#B8862E', { ink: 1.2, sd: 1, lh: 0.8, light: '#F4D488' });
    c.strokeStyle = rgba('#FFF4D0', 0.8); c.lineWidth = 0.6; c.beginPath(); c.moveTo(3, -1); c.lineTo(13, -1.2); c.bezierCurveTo(17.6, -2, 20.6, -6, 20.4, -11); c.stroke();
    c.restore();
  }
  function drawKer(c, st, f, n) {
    const robe = '#1A1420', rim = '#3E3254';
    const p = (f / Math.max(1, n)) * TAU;
    const fl = (i) => Math.sin(p + i * 1.3) * 1.8;
    const lean = st === 'atk' ? 0.2 : st === 'tele' ? -0.1 : 0.05;
    c.save();
    c.translate(0, -14); c.rotate(lean); c.translate(0, 14);
    // folded black feathered wings behind the back
    const wing = (dx, col) => {
      form(c, (cc) => { cc.moveTo(-4 + dx, -60); cc.bezierCurveTo(-16 + dx, -64, -24 + dx, -50, -22 + dx, -30); cc.lineTo(-25 + dx, -20); cc.lineTo(-20 + dx, -24); cc.lineTo(-21 + dx, -14); cc.lineTo(-16 + dx, -22); cc.lineTo(-15 + dx, -14); cc.lineTo(-11 + dx, -26); cc.bezierCurveTo(-8 + dx, -40, -4 + dx, -50, -2 + dx, -56); cc.closePath(); }, col, { ink: 1.4, sd: 3, lh: 1, light: rim });
      c.strokeStyle = rgba('#3A3050', 0.9); c.lineWidth = 0.8;
      c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(-8 - i * 3 + dx, -54 + i * 4); c.quadraticCurveTo(-14 - i * 2 + dx, -44 + i * 6, -16 - i * 1.4 + dx, -30 + i * 3); } c.stroke();
    };
    wing(3, '#0E0A12');
    wing(0, '#16121C');
    // far arm
    const tele = st === 'tele', atk = st === 'atk';
    let hand;
    if (tele) hand = [-12 - f * 2, -60 - f * 3];
    else if (atk) hand = f ? [22, -26] : [18, -44];
    else hand = [14, -34 + fl(2) * 0.4];
    // tattered robe, a bell from the shoulders to a ragged hem
    const hem = [];
    for (let i = 0; i <= 8; i++) { const x = 16 - i * 4; hem.push(x, -10 + (i % 2 ? -5 : 0) + fl(i) * (i % 2 ? 0.5 : 1)); }
    const rb = [-6, -58, 6, -60, 12, -48, 16, -26].concat(hem, [-18, -24, -14, -44]);
    form(c, (cc) => spline(cc, rb, true, 0.12), robe, { ink: 1.8, sd: 6, lh: 1.6, light: rim });
    c.strokeStyle = rgba('#2E2638', 0.95); c.lineWidth = 1;
    c.beginPath(); c.moveTo(4, -50); c.quadraticCurveTo(6, -32, 8, -14); c.moveTo(-6, -48); c.quadraticCurveTo(-8, -30, -10, -14); c.stroke();
    // hood with the skull inside
    const hx = 6, hy = -62;
    form(c, (cc) => { cc.moveTo(hx - 9, hy + 9); cc.bezierCurveTo(hx - 12, hy - 2, hx - 8, hy - 12, hx - 4, hy - 16); cc.bezierCurveTo(hx + 2, hy - 12, hx + 8, hy - 8, hx + 9, hy + 1); cc.lineTo(hx + 6, hy + 9); cc.closePath(); }, robe, { ink: 1.8, sd: 3, lh: 1.2, light: rim });
    c.fillStyle = '#060408'; c.beginPath(); ell(c, hx + 2.6, hy + 1, 5.2, 6.4); c.fill();
    blob(c, [hx - 1, hy + 2, hx - 0.6, hy - 2.6, hx + 2.6, hy - 4.6, hx + 6, hy - 3, hx + 6.6, hy + 1, hx + 5.4, hy + 4.6, hx + 2, hy + 5.4], BONE, { ink: 1.1, sd: 1.6, lh: 0.3, shadow: BONE_SH });
    c.fillStyle = INK; c.beginPath(); ell(c, hx + 4, hy - 0.4, 1.5, 1.7); ell(c, hx + 0.8, hy - 0.4, 1.1, 1.5); c.fill();
    // teal eye-fires licking upward
    c.fillStyle = rgba(TEAL, 0.85);
    c.beginPath(); for (const ex of [hx + 4, hx + 0.9]) { c.moveTo(ex - 1.1, hy - 0.6); c.quadraticCurveTo(ex - 0.8, hy - 4 - fl(1) * 0.4, ex + 0.4, hy - 5.4); c.quadraticCurveTo(ex + 0.4, hy - 2.6, ex + 1.1, hy - 0.6); c.closePath(); } c.fill();
    eye(c, hx + 4.1, hy - 0.4, 0.8); eye(c, hx + 1, hy - 0.4, 0.6);
    c.fillStyle = INK; c.fillRect(hx + 2, hy + 3, 3.4, 0.6);
    // sleeve and bony arm holding the harpe
    const shx = 4, shy = -50;
    const mx = (shx + hand[0]) / 2 + (tele ? 4 : -2), my = (shy + hand[1]) / 2 + (tele ? 4 : 4);
    form(c, (cc) => capsule(cc, shx, shy, mx, my, 4.4, 3.4), robe, { ink: 1.5, sd: 2, lh: 0.8, light: rim });
    boneL(c, mx, my, hand[0], hand[1], 1.6, false, 1.1);
    const ha = tele ? -2.4 - f * 0.3 : atk ? (f ? 0.9 : 0.2) : -0.6 + fl(0) * 0.02;
    harpe(c, hand[0], hand[1], ha, 1.15);
    oval(c, hand[0], hand[1], 1.7, 1.7, 0, BONE, { ink: 1, sd: 0.6, lh: 0.3, shadow: BONE_SH });
    c.restore();
  }
  defEnemy('ker_reaper', {
    box: [-34, -86, 40, 4], head: [8, -70], shR: 20, face: 1, flyer: false, bar: true, hover: 9, bob: [2.4, 1.6],
    states: { float: 4, tele: 2, atk: 2 }, base: 'float', fps: { float: 6 },
    alias: { sweep: 'atk', sickle: 'atk', attack: 'atk', swing: 'atk', windup: 'tele', aim: 'tele', arc: 'tele' },
    blink: { blink: 1, teleport: 1, vanish: 1, appear: 1, shimmer: 1 },
    draw: drawKer,
  });

  // ------------------------------------------------------------------ pig (Circe's swine)
  function drawPig(c, st, f, n) {
    const pink = '#F4A6B8', light = '#FFD6E0', dark = '#C87890';
    const p = (f / n) * TAU;
    const bob = -Math.abs(Math.sin(p)) * 1.2;
    const o = { ink: 1.2, sd: 1, lh: 0.4, light, shadow: dark };
    const lg = (x, q, far) => { const a = 0.5 * Math.sin(q); limb(c, x, -6 + bob, x + Math.sin(a) * 5, -1 + bob * 0.2, 1.6, 1.3, far ? dark : pink, o); c.fillStyle = '#5A3A44'; c.beginPath(); ell(c, x + Math.sin(a) * 5, -0.4, 1.4, 0.8); c.fill(); };
    lg(-6, p + Math.PI, true); lg(6, p, true);
    // curly tail
    inkLine(c, (cc) => { cc.moveTo(-10, -10 + bob); cc.bezierCurveTo(-14, -12 + bob, -14, -16 + bob, -12, -15 + bob); cc.bezierCurveTo(-10, -14 + bob, -12, -11 + bob, -14, -12 + bob); }, 1.1, pink, 0.8);
    blob(c, [-11, -8 + bob, -9, -14 + bob, 0, -16 + bob, 8, -14 + bob, 11, -9 + bob, 8, -4 + bob, 0, -3 + bob, -8, -4 + bob], pink, { ink: 1.4, sd: 2.4, lh: 1, light, shadow: dark });
    // head, snout, ear
    blob(c, [7, -10 + bob, 8, -15 + bob, 12, -16 + bob, 15, -13 + bob, 15.4, -9 + bob, 11, -7.4 + bob], pink, { ink: 1.3, sd: 1.4, lh: 0.6, light, shadow: dark });
    form(c, (cc) => ell(cc, 16, -11.4 + bob, 1.8, 2.2), light, { ink: 1.1, sd: 0.6, lh: 0, shadow: pink });
    c.fillStyle = '#8A4A5A'; c.beginPath(); circ(c, 16.3, -12.2 + bob, 0.45); circ(c, 16.3, -10.6 + bob, 0.45); c.fill();
    form(c, (cc) => poly(cc, [9.6, -15 + bob, 9, -19 + bob, 12.4, -15.6 + bob]), pink, { ink: 1, sd: 0.6, lh: 0.4, light, shadow: dark });
    c.fillStyle = INK; c.beginPath(); circ(c, 12.8, -12.8 + bob, 0.8); c.fill();
    c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, 12.6, -13.1 + bob, 0.3); c.fill();
    lg(-4, p, false); lg(8, p + Math.PI, false);
  }
  defEnemy('pig', {
    box: [-16, -22, 19, 3], head: [12, -14], shR: 9, face: -1, flyer: false, prop: true, noCrown: true,
    states: { run: 4 }, base: 'run', fps: { run: 14 },
    draw: drawPig,
  });

  // ------------------------------------------------------------------ event props (DESIGN §8.4)
  function drawRoadblock(c, st, f) {
    const col = '#CFC2A8', R = rng(31 + f * 7);
    pDrum(c, -16, 0, 8, 22, shade(col, -0.18), { ink: 1.6 });
    pDrum(c, 12, 0, 9, 18, shade(col, -0.08), { ink: 1.6 });
    c.save(); c.translate(-2, -14); c.rotate(f ? 0.12 : -0.18);
    pDrum(c, 0, 0, 7, 40, col, { ink: 1.6 });
    c.restore();
    pRock(c, -30, 1, 12, 6, '#8A7A60', R, { ink: 1.4 });
    pRock(c, 27, 1, 10, 5, '#8A7A60', R, { ink: 1.4 });
    if (st === 'cracked') {
      c.strokeStyle = INK; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(-6, -21); c.lineTo(-2, -16); c.lineTo(-5, -11); c.moveTo(10, -14); c.lineTo(14, -8); c.lineTo(12, -3); c.stroke();
    }
  }
  defEnemy('roadblock', {
    box: [-40, -34, 40, 4], head: [0, -30], shR: 34, face: 1, prop: true, still: true,
    states: { whole: 2, cracked: 2 }, base: 'whole',
    pick: (s, t, ph) => [s.hp != null && s.hp < 0.5 ? 'cracked' : 'whole', s.uid != null ? (s.uid | 0) & 1 : (ph < 0.5 ? 0 : 1)],
    draw: drawRoadblock,
  });
  function drawSiren(c, st, f) {
    const feath = '#C8B8D8', skin = '#E8D2C0', hair = '#6A2A3A';
    // talons gripping the rock, bird body, folded wing
    inkLine(c, (cc) => { cc.moveTo(-2, -4); cc.lineTo(-3, 0); cc.moveTo(2, -4); cc.lineTo(2.6, 0); }, 1.2, '#D9B44A', 0.8);
    form(c, (cc) => poly(cc, [-6, -10, -15, -6, -13, -4, -16, -2, -6, -5]), shade(feath, -0.15), { ink: 1.1, sd: 0.8, lh: 0.4 });
    blob(c, [-7, -6, -6, -12, 0, -15, 5, -12, 5, -6, 0, -3], feath, { ink: 1.3, sd: 2, lh: 0.8, light: '#F0E8FA' });
    form(c, (cc) => { cc.moveTo(-1, -13); cc.quadraticCurveTo(-10, -16, -14, -8); cc.quadraticCurveTo(-8, -9, -2, -7); cc.closePath(); }, shade(feath, -0.25), { ink: 1.1, sd: 1, lh: 0.6, light: feath });
    // woman's torso and singing face
    tubeF(c, [1, -13, 2, -19, 3, -23], [3.2, 2.8, 2.4], skin, { ink: 1.2, sd: 1, lh: 0.5 });
    blob(c, [0.4, -24, 1, -28, 4.2, -29.4, 7, -27.4, 7, -24, 4, -21.6], skin, { ink: 1.2, sd: 1, lh: 0.5 });
    form(c, (cc) => { cc.moveTo(5, -29.4); cc.bezierCurveTo(0, -31, -4, -27, -3, -18); cc.lineTo(-1, -20); cc.lineTo(0, -16); cc.bezierCurveTo(1, -22, 0.6, -26, 3, -27); cc.closePath(); }, hair, { ink: 1.1, sd: 0.8, lh: 0.6, light: '#A04A5A' });
    eye(c, 5, -26.4, 0.6);
    c.fillStyle = '#5A1A2A'; c.beginPath(); ell(c, 6.2, -23.6, 0.9, f ? 1.2 : 0.6); c.fill();
    // notes of the song
    if (f) {
      c.fillStyle = TEAL; c.strokeStyle = TEAL; c.lineWidth = 0.6;
      c.beginPath(); ell(c, 11, -26, 1.1, 0.8, -0.4); ell(c, 14, -30, 1.1, 0.8, -0.4); c.fill();
      c.beginPath(); c.moveTo(12, -26.4); c.lineTo(12, -31); c.moveTo(15, -30.4); c.lineTo(15, -35); c.lineTo(12, -31); c.stroke();
    }
  }
  defEnemy('siren', {
    box: [-18, -38, 18, 3], head: [4, -27], shR: 10, face: -1, flyer: false,
    states: { sing: 2, hurt: 1 }, base: 'sing', fps: { sing: 2 },
    draw: (c, st, f) => drawSiren(c, st, st === 'hurt' ? 0 : f),
  });
  defEnemy('sirens_rock', {
    box: [-70, -64, 70, 6], head: [0, -60], shR: 60, face: 1, prop: true, still: true,
    states: { idle: 1 }, base: 'idle',
    draw(c) {
      const R = rng(808);
      blob(c, [-66, 2, -58, -20, -40, -38, -20, -52, 0, -58, 14, -50, 30, -44, 48, -28, 62, -10, 66, 2], '#4A4450', { ink: 2, sd: 14, lh: 2, light: '#7A7488' });
      c.strokeStyle = rgba('#2A2430', 0.85); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(-30, -36); c.lineTo(-24, -20); c.lineTo(-30, -6); c.moveTo(20, -42); c.lineTo(26, -26); c.moveTo(40, -20); c.lineTo(46, -6); c.stroke();
      // bones of the sailors who listened
      pSkull(c, -36, 0, 1.1, BONE); pBones(c, 10, 1, 1.2, BONE, R); pSkull(c, 34, 0, 0.9, BONE);
      pTuft(c, -52, 1, 8, '#5A6A4A', R, 4); pTuft(c, 52, 1, 7, '#5A6A4A', R, 3);
    },
  });
  function drawRam(c, st, f, n) {
    const fleece = '#F2C04A', fl = '#FFE8A0', fs = '#B8862E';
    const p = (f / n) * TAU;
    const bob = -Math.abs(Math.sin(p)) * 1.6;
    const legO = { ink: 1.2, sd: 0.8, lh: 0.4 };
    const leg = (x, q, far, front) => { const a = gallop(q, front, 0.9); const L = limb2(c, x, -14 + bob, a[0], 7, a[1], 7, 1.8, 1.4, 1.1, far ? '#5A4A3A' : '#7A6A54', legO); hoof(c, L[2], L[3], a[1], 0.8); };
    leg(-11, p + 0.5, true, false); leg(9, p + Math.PI * 0.9 + 0.5, true, true);
    // curly golden fleece
    const body = [-15, -12 + bob, -14, -22 + bob, -4, -26 + bob, 8, -25 + bob, 14, -18 + bob, 12, -10 + bob, 0, -8 + bob, -10, -8 + bob];
    blob(c, body, fleece, { ink: 1.6, sd: 4, lh: 1.4, light: fl, shadow: fs });
    c.save(); c.beginPath(); spline(c, body, true); c.clip();
    c.strokeStyle = rgba('#C8902A', 0.9); c.lineWidth = 0.9;
    c.beginPath(); for (let i = 0; i < 14; i++) { const x = -13 + (i % 7) * 4.2 + (i > 6 ? 2 : 0), y = -22 + Math.floor(i / 7) * 6 + bob; c.moveTo(x + 1.6, y); c.arc(x, y, 1.6, 0, Math.PI * 1.6); } c.stroke();
    c.restore();
    bakedGlow(c, -2, -18 + bob, 16, '#FFD27A', 0.35);
    // head with curled horns
    blob(c, [10, -22 + bob, 13, -26 + bob, 18, -25 + bob, 21, -20 + bob, 19.6, -16.6 + bob, 14, -17 + bob], '#E8D8B8', { ink: 1.3, sd: 1.2, lh: 0.6 });
    c.fillStyle = INK; c.beginPath(); circ(c, 20.4, -19 + bob, 0.5); c.fill();
    eye(c, 16, -22.2 + bob, 0.7, '#FFD27A');
    inkLine(c, (cc) => { cc.moveTo(13, -25 + bob); cc.bezierCurveTo(9, -31 + bob, 4, -25 + bob, 8, -21 + bob); cc.bezierCurveTo(10, -19 + bob, 12, -22 + bob, 10.6, -23 + bob); }, 2.4, '#C8A060', 1);
    leg(-9, p, false, false); leg(11, p + Math.PI * 0.9, false, true);
  }
  defEnemy('golden_ram', {
    box: [-20, -36, 26, 4], head: [16, -24], shR: 16, face: -1, flyer: false, prop: true, bar: true,
    states: { run: 4 }, base: 'run', fps: { run: 11 },
    draw: drawRam,
  });
  defEnemy('tomb_hoard', {
    box: [-34, -30, 36, 6], head: [0, -26], shR: 28, face: 1, prop: true, still: true, bar: true,
    states: { whole: 1, cracked: 1 }, base: 'whole',
    pick: (s) => [s.hp != null && s.hp < 0.5 ? 'cracked' : 'whole', 0],
    draw(c, st) {
      // a toppled sarcophagus, lid askew, coins spilling out
      form(c, (cc) => poly(cc, [-30, 0, -28, -16, 26, -18, 30, 0]), '#8A8078', { ink: 1.8, sd: 4, lh: 1.2, light: '#B8B0A4' });
      c.strokeStyle = rgba('#5A524C', 0.9); c.lineWidth = 1;
      c.beginPath(); for (let i = 0; i < 4; i++) { const x = -20 + i * 13; c.moveTo(x, -3); c.lineTo(x + 0.6, -14); } c.stroke();
      c.fillStyle = '#5A524C'; c.beginPath(); ell(c, -2, -9, 4, 3); c.fill();
      c.save(); c.translate(-4, -18); c.rotate(-0.16);
      form(c, (cc) => poly(cc, [-28, 0, -24, -7, 28, -7, 31, 0]), '#9A9088', { ink: 1.6, sd: 2, lh: 1, light: '#C8C0B4' });
      c.restore();
      const coin = (x, y, r) => { form(c, (cc) => ell(cc, x, y, r, r * 0.6), '#FFD54A', { ink: 1, sd: 0.6, lh: 0.4, light: '#FFF0A0' }); };
      coin(28, 0, 2.4); coin(33, -1, 2); coin(25, -2.6, 2.2); coin(-31, 0, 2);
      bakedGlow(c, 20, -16, 10, '#FFD54A', 0.35);
      coin(20, -17, 2.2); coin(24, -18.4, 1.8);
      if (st === 'cracked') { c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-14, -16); c.lineTo(-10, -9); c.lineTo(-13, -2); c.moveTo(12, -17); c.lineTo(9, -10); c.stroke(); }
    },
  });
  defEnemy('cursed_amphora', {
    box: [-12, -34, 12, 4], head: [0, -32], shR: 9, face: 1, prop: true,
    states: { idle: 4 }, base: 'idle', fps: { idle: 4 },
    draw(c, st, f) {
      bakedGlow(c, 0, -14, 18, '#FF3B3B', 0.18 + 0.08 * Math.sin(f / 4 * TAU));
      const body = [0, 0, -5, -2, -8.6, -10, -8, -18, -3.6, -22, -3, -26, 3, -26, 3.6, -22, 8, -18, 8.6, -10, 5, -2];
      blob(c, body, '#1E1A20', { ink: 1.8, sd: 4, lh: 1.4, light: '#4A4250' });
      form(c, (cc) => poly(cc, [-4.4, -26, 4.4, -26, 4, -29, -4, -29]), '#1E1A20', { ink: 1.4, sd: 0.8, lh: 0.6, light: '#4A4250' });
      inkLine(c, (cc) => { cc.moveTo(-3.6, -24); cc.bezierCurveTo(-9, -25, -10, -19, -7, -17); cc.moveTo(3.6, -24); cc.bezierCurveTo(9, -25, 10, -19, 7, -17); }, 1.2, '#2A2430', 0.8);
      // teal meander band and runes
      c.strokeStyle = TEAL; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(-8, -13); for (let i = 0; i < 6; i++) { const x = -8 + i * 2.8; c.lineTo(x, -15.4); c.lineTo(x + 1.4, -15.4); c.lineTo(x + 1.4, -13); c.lineTo(x + 2.8, -13); } c.stroke();
      bakedGlow(c, 0, -8, 6, TEAL, 0.4 + 0.2 * Math.sin(f / 4 * TAU));
      c.fillStyle = TEAL; c.beginPath(); circ(c, -2, -8, 0.8); circ(c, 2, -8, 0.8); c.fill();
    },
  });
  defEnemy('oracle_shrine', {
    box: [-30, -70, 30, 6], head: [0, -64], shR: 26, face: 1, prop: true,
    states: { idle: 4 }, base: 'idle', fps: { idle: 3 },
    draw(c, st, f) {
      const marble = '#E8E0CC';
      form(c, (cc) => poly(cc, [-26, 2, -26, -5, 26, -5, 26, 2]), shade(marble, -0.1), { ink: 1.6, sd: 2, lh: 0.8 });
      pColumn(c, -18, -5, 42, 3.2, marble, { ink: 1.4 }); pColumn(c, 18, -5, 42, 3.2, marble, { ink: 1.4 });
      form(c, (cc) => poly(cc, [-27, -47, 27, -47, 27, -52, -27, -52]), marble, { ink: 1.6, sd: 2, lh: 1 });
      form(c, (cc) => poly(cc, [-29, -52, 0, -66, 29, -52]), marble, { ink: 1.6, sd: 2.6, lh: 1 });
      c.fillStyle = '#C8A050'; c.beginPath(); circ(c, 0, -57, 2.4); c.fill(); c.strokeStyle = INK; c.lineWidth = 0.8; c.stroke();
      // the bronze tripod with laurel smoke
      inkLine(c, (cc) => { cc.moveTo(-6, -5); cc.lineTo(-2, -20); cc.moveTo(6, -5); cc.lineTo(2, -20); cc.moveTo(0, -5); cc.lineTo(0, -20); }, 1.2, '#B8862E', 0.8);
      form(c, (cc) => { cc.moveTo(-7, -22); cc.quadraticCurveTo(0, -15, 7, -22); cc.closePath(); }, '#B8862E', { ink: 1.2, sd: 1.2, lh: 0.6, light: '#F0C870' });
      bakedGlow(c, 0, -26, 12, '#FFD27A', 0.5);
      c.fillStyle = rgba('#F4EEDC', 0.55);
      for (let i = 0; i < 3; i++) { const u = (i + f / 4) / 3; c.beginPath(); circ(c, Math.sin(u * 6 + i) * 3, -24 - u * 18, 2 + u * 3); c.fill(); }
      c.strokeStyle = '#4A7A3A'; c.lineWidth = 1.4;
      c.beginPath(); c.arc(0, -40, 5, 0.3, Math.PI - 0.3, true); c.stroke();
    },
  });
  defEnemy('hermes_cart', {
    box: [-34, -40, 36, 4], head: [0, -36], shR: 26, face: 1, prop: true,
    states: { run: 4 }, base: 'run', fps: { run: 10 },
    draw(c, st, f) {
      const wood = '#8A5A34';
      const wA = [-0.9, -0.4, 0.1, -0.4][f];
      // wings on the wheel hub, like the god's sandals
      const wing = (near) => { c.save(); c.translate(-6, -12); c.rotate(wA - Math.PI * 0.85); form(c, (cc) => poly(cc, [0, -1.6, 8, -3.6, 15, -2, 18, 0, 14, 1.4, 11, 3.6, 7, 2, 4, 4, 0, 2]), near ? '#F4F0E4' : '#C8C0B0', { ink: 1.2, sd: 1, lh: 0.6 }); c.restore(); };
      wing(false);
      // the cart bed piled with wares
      blob(c, [-24, -22, -20, -30, -10, -32, -2, -28, 4, -33, 14, -30, 20, -22], '#B85A3A', { ink: 1.4, sd: 2, lh: 0.8 });
      oval(c, -12, -29, 5, 4, 0, '#C8A060', { ink: 1.2, sd: 1.2, lh: 0.6 });
      oval(c, 8, -30, 4, 5, 0.3, '#3A6A8A', { ink: 1.2, sd: 1.2, lh: 0.6 });
      form(c, (cc) => poly(cc, [-28, -12, -26, -22, 24, -22, 28, -12]), wood, { ink: 1.6, sd: 2, lh: 1, light: '#B8804A' });
      c.fillStyle = '#FFD54A'; c.beginPath(); circ(c, 18, -26, 1.6); circ(c, 21, -24, 1.4); c.fill();
      // caduceus pennant
      inkLine(c, (cc) => { cc.moveTo(24, -22); cc.lineTo(26, -40); }, 1, '#B8862E', 0.8);
      form(c, (cc) => poly(cc, [26, -40, 34, -37, 26, -34]), '#F2C04A', { ink: 1, sd: 0.6, lh: 0.4 });
      // the wheel, turning
      c.save(); c.translate(-6, -10);
      c.strokeStyle = INK; c.lineWidth = 4.4; c.beginPath(); circ(c, 0, 0, 9.4); c.stroke();
      c.strokeStyle = wood; c.lineWidth = 2; c.beginPath(); circ(c, 0, 0, 9.4); c.stroke();
      for (let i = 0; i < 4; i++) { const a = f * Math.PI / 8 + i * Math.PI / 4; inkLine(c, (cc) => { cc.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); cc.lineTo(-Math.cos(a) * 9, -Math.sin(a) * 9); }, 1.1, wood, 0.6); }
      oval(c, 0, 0, 2.4, 2.4, 0, '#B8862E', { ink: 1, sd: 0.6, lh: 0.4 });
      c.restore();
      wing(true);
    },
  });
  defEnemy('oasis', {
    box: [-112, -96, 112, 26], head: [0, -60], shR: 100, face: 1, prop: true, noShadow: true,
    states: { idle: 4 }, base: 'idle', fps: { idle: 3 },
    draw(c, st, f) {
      // the pool: a 200 x 40 strip, with glints
      form(c, (cc) => ell(cc, 0, 2, 102, 21), '#C8B080', { ink: 1.6, sd: 0, lh: 0 });
      const g = c.createLinearGradient(0, -16, 0, 20);
      g.addColorStop(0, '#3AB0C0'); g.addColorStop(1, '#1E6A88');
      c.fillStyle = g; c.beginPath(); ell(c, 0, 2, 96, 17.6); c.fill();
      c.strokeStyle = rgba('#E8FFFF', 0.8); c.lineWidth = 1;
      c.beginPath(); for (let i = 0; i < 6; i++) { const x = -70 + i * 26 + ((f + i) % 4) * 3, y = -6 + (i % 3) * 7; c.moveTo(x, y); c.lineTo(x + 8, y); } c.stroke();
      // palms and reeds
      const palm = (x, h, lean) => {
        inkLine(c, (cc) => { cc.moveTo(x, -6); cc.quadraticCurveTo(x + lean * 0.4, -h * 0.5, x + lean, -h); }, 3.2, '#8A6A44', 1.2);
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (i - 2.5) * 0.55 + Math.sin(f / 4 * TAU + i) * 0.04;
          const ex = x + lean + Math.cos(a) * 20, ey = -h + Math.sin(a) * 14 + 8;
          form(c, (cc) => { cc.moveTo(x + lean, -h); cc.quadraticCurveTo((x + lean + ex) / 2 + Math.cos(a + 1.2) * 3, (-h + ey) / 2 - 6, ex, ey); cc.quadraticCurveTo((x + lean + ex) / 2, (-h + ey) / 2, x + lean, -h + 1.6); cc.closePath(); }, '#3E7A3A', { ink: 1.1, sd: 1, lh: 0.6, light: '#6AAA54' });
        }
      };
      palm(-74, 70, -6); palm(70, 82, 8); palm(58, 54, -4);
      const R = rng(55);
      pTuft(c, -40, -10, 10, '#4E8A3A', R, 5); pTuft(c, 30, -12, 9, '#4E8A3A', R, 4); pTuft(c, -6, 22, 8, '#4E8A3A', R, 4);
    },
  });
  defEnemy('urn', {
    box: [-10, -22, 10, 3], head: [0, -20], shR: 7, face: 1, prop: true,
    states: { idle: 4 }, base: 'idle', fps: { idle: 5 },
    draw(c, st, f) {
      bakedGlow(c, 0, -10, 14, TEAL, 0.3 + 0.1 * Math.sin(f / 4 * TAU));
      blob(c, [0, 0, -4, -1, -6.4, -7, -5.6, -12, -3, -15, 3, -15, 5.6, -12, 6.4, -7, 4, -1], '#1E1A20', { ink: 1.4, sd: 2.4, lh: 1, light: '#4A4250' });
      form(c, (cc) => poly(cc, [-3.6, -15, 3.6, -15, 3, -18, -3, -18]), '#1E1A20', { ink: 1.2, sd: 0.6, lh: 0.4, light: '#4A4250' });
      c.fillStyle = '#C8783A'; c.beginPath(); c.moveTo(-5.6, -9); c.lineTo(5.6, -9); c.lineTo(5.6, -7); c.lineTo(-5.6, -7); c.closePath(); c.fill();
      c.fillStyle = TEAL; c.beginPath(); circ(c, 0, -11.6, 1); c.fill();
    },
  });
  // labyrinth wall segment (Ariadne's Minotaur), red-and-ochre stone, 2 lanes long
  defEnemy('labyrinth_wall', {
    box: [-18, -40, 18, 6], head: [0, -38], shR: 16, face: 1, prop: true, still: true, bar: true,
    states: { idle: 1 }, base: 'idle',
    draw(c) {
      form(c, (cc) => poly(cc, [-14, 2, -14, -34, 14, -34, 14, 2]), '#B8563A', { ink: 1.8, sd: 4, lh: 1.4, light: '#D8804A' });
      c.strokeStyle = rgba('#6A2A1A', 0.9); c.lineWidth = 1;
      c.beginPath(); for (let r = 0; r < 5; r++) { const y = -28 + r * 6.4; c.moveTo(-14, y); c.lineTo(14, y); for (let k = 0; k < 2; k++) { const x = -7 + k * 14 + (r % 2) * 7 - 3.5; c.moveTo(x, y); c.lineTo(x, y - 6.4); } } c.stroke();
      form(c, (cc) => poly(cc, [-16, -34, 16, -34, 16, -38, -16, -38]), '#D8A04A', { ink: 1.4, sd: 1, lh: 0.8 });
      c.strokeStyle = '#D8A04A'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(-10, -12); c.lineTo(-10, -20); c.lineTo(-2, -20); c.lineTo(-2, -15); c.lineTo(6, -15); c.lineTo(6, -24); c.lineTo(10, -24); c.stroke();
    },
  });

  // ================================================================== enemy runtime
  const ENC = { mainRes: 0, warned: 0 };
  let FANCH = null;   // named points a frame's draw function records (khalkeos' ankle vein)
  const TINTS = {
    w: { col: '#FFFFFF', a: 1, mode: 'source-in' },      // hit flash silhouette
    teal: { col: TEAL, a: 1, mode: 'source-in' },        // Grave-touched outline source
    d: { col: '#22170F', a: 1, mode: 'source-in' },      // dust-storm silhouette
    g: { col: '#8E8E8A', a: 0.72, mode: 'source-atop' }, // petrified / stone feet
    c: { col: '#9AD8FF', a: 0.4, mode: 'source-atop' },  // frozen (Pandora's frost)
    f: { col: '#4FC23A', a: 0.5, mode: 'source-atop' },  // frog-green (Cauldron Splash)
    p: { col: '#FF8CC0', a: 0.38, mode: 'source-atop' }, // charmed
    o: { col: '#FF6A1A', a: 0.3, mode: 'source-atop' },  // burning
    v: { col: '#7CFF6B', a: 0.26, mode: 'source-atop' }, // poisoned
  };
  function enemyFrame(o, st, f, variant, res) {
    const base = 'en:' + o.id + ':' + st + ':' + f + ':';
    const opts = { res, ax: o.ax, ay: o.ay, rk: 'en', rr: res, mr: maxResOf(o) };
    if (variant === 'n') {
      let got = null;
      const e = cache(base + 'n', o.bw, o.bh, (c) => { FANCH = {}; try { o.draw(c, st, f, o.states[st] || 1); } finally { got = FANCH; FANCH = null; } }, opts);
      if (got) e.anch = got;
      return e;
    }
    const n = enemyFrame(o, st, f, 'n', res);
    if (variant === 't') {
      const sil = enemyFrame(o, st, f, 'teal', res);
      return cache(base + 't', o.bw, o.bh, (c) => {
        if (!n.canvas || !sil.canvas) return;
        c.setTransform(1, 0, 0, 1, 0, 0);
        const d = 2.5 * res;
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.drawImage(sil.canvas, Math.cos(a) * d, Math.sin(a) * d); }
        c.drawImage(n.canvas, 0, 0);
      }, opts);
    }
    const T = TINTS[variant] || TINTS.w;
    return cache(base + variant, o.bw, o.bh, (c) => {
      if (!n.canvas) return;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(n.canvas, 0, 0);
      c.globalCompositeOperation = T.mode; c.globalAlpha = T.a; c.fillStyle = T.col;
      c.fillRect(0, 0, n.canvas.width, n.canvas.height);
    }, opts);
  }
  function maxResOf(o) { if (!o.maxRes) o.maxRes = clamp(Math.floor(440 / Math.max(o.bw, o.bh) * 2) / 2, 1, 3); return o.maxRes; }
  function enemyRes(ctx, o) {
    const mr = maxResOf(o);
    const want = resBucket(pxScale(ctx), mr);
    if (ENC.mainRes && want <= ENC.mainRes * 1.5) return Math.min(ENC.mainRes, mr);
    return want;
  }
  const WARM_ORDER = ['spartos', 'harpy', 'vrykolakas', 'monokeros', 'centaur', 'hellhound', 'gorgon', 'pegasos', 'stymphalian', 'cyclops', 'khalkeos', 'bone_chariot', '__hydra_body', '__hydra_head', 'ker_reaper', 'pig'];
  // build every enemy frame in idle time once the main canvas scale is known
  function warmEnemies(bgRes, ctx) {
    const r = resBucket(pxScale(ctx), 3);
    if (ENC.mainRes === r) return;
    if (ENC.mainRes) { uncache('en:'); snapClear(); }
    ENC.mainRes = r;
    for (const id of WARM_ORDER) {
      const o = EN[id];
      if (!o) continue;
      for (const st in o.states) for (let f = 0; f < o.states[st]; f++) {
        // only while the cache has room: past its budget a prebuilt frame would just be evicted again
        idle(() => { if (ENC.mainRes === r && CC.px < cacheBudget() * 0.85) { const rr = Math.min(r, maxResOf(o)); enemyFrame(o, st, f, 'n', rr); enemyFrame(o, st, f, 'w', rr); } });
      }
    }
  }

  const words = (s) => { const o = Object.create(null); for (const w of s.split(' ')) o[w] = 1; return o; };
  const ATK = words('attack strike thrust lunge dive charge throw shoot fire punch sweep ram spit bowl swerve bite stomp swipe slash release fling');
  const TELE = words('aim crouch raise windup wind_up telegraph tele prepare gaze paw rear charge_up lift ready');
  const HURT = words('hurt hit recoil bounce knock stagger flinch');
  function pickFrame(o, s, t, ph) {
    if (o.rig) { const Q = poseOf(o, s, t, ph); PFR[0] = Q.st; PFR[1] = Q.st === 'mv' ? Q.f8 : Q.f3; return PFR; }   /* ANIM P3: the layered figures */
    if (o.pick) return o.pick(s, t, ph);
    if (o.still) { const n0 = o.states[o.base] || 1; PFR[0] = o.base; PFR[1] = s.frame != null ? ((s.frame | 0) % n0 + n0) % n0 : Math.floor(ph * n0) % n0; return PFR; }
    const a = typeof s.anim === 'string' ? s.anim : '';
    let st = null;
    if (a) {
      if (o.alias[a]) st = o.alias[a];
      else if (o.states[a]) st = a;
      else if (ATK[a] && o.states.atk) st = 'atk';
      else if (TELE[a] && o.states.tele) st = 'tele';
      else if (HURT[a] && o.states.hurt) st = 'hurt';
    }
    const tg = +s.telegraph || 0;
    if (!st && tg > 0.001 && o.states.tele) st = 'tele';
    if (!st || !o.states[st]) st = o.base;
    const n = o.states[st] || 1;
    const fps = o.fps[st];
    let f;
    const progressDriven = (st === 'tele' && tg > 0) || (s.animT != null && st !== o.base);
    if (fps && !progressDriven) f = Math.floor(t * fps + ph * n);
    else {
      const prog = st === 'tele' && tg > 0 ? tg : s.animT != null ? +s.animT : (t * 4) % 1;
      f = Math.floor(clamp(prog, 0, 0.999) * n);
    }
    if (s.frame != null) f = s.frame | 0;
    f = ((f % n) + n) % n;
    PFR[0] = st; PFR[1] = f;
    return PFR;
  }
  const PFR = ['', 0];   // pickFrame's result, reused (callers read it at once)
  function phaseOf(s, x, y) {
    if (s.uid != null) return hash((s.uid | 0) * 7 + 1);
    if (s.seed != null) return hash(s.seed | 0);
    return (((x * 0.0123 + y * 0.0371) % 1) + 1) % 1;
  }
  function active(v) {
    if (!v) return false;
    if (typeof v !== 'object') return !!v;
    const left = first(v.sec, v.left, v.time, v.dur, null);
    return left == null || left > 0;
  }
  function statusTint(s) {
    const st = s.status || NO;
    if (active(st.petrify) || s.petrified) return 'g';
    if (active(st.freeze) || active(st.frozen) || active(st.frost) || s.frozen) return 'c';
    if (active(st.frog) || s.frog) return 'f';
    if (active(st.charm) || s.charmed) return 'p';
    if (active(st.burn)) return 'o';
    if (active(st.poison)) return 'v';
    return null;
  }
  function altitudeOf(o, s, y) {
    let alt = first(s.alt, s.altitude, s.z, null);
    if (alt == null && s.bodyY != null) alt = y - s.bodyY;
    if (alt == null && s.airY != null) alt = y - s.airY;
    if (alt == null) {
      alt = Math.max(0, y - (o.skyY || 150) - (y - 300) * 0.25);
      if ((s.anim === 'dive' || s.anim === 'swoop') && s.animT != null) alt *= 1 - clamp(+s.animT, 0, 1);
    }
    return Math.max(0, +alt || 0);
  }
  // nose-down angle for flyers in a dive or climb, from s.pitch, s.angle or s.vx/vy
  function pitchOf(o, s, st, facing) {
    if (s.pitch != null) return +s.pitch * facing;
    let vx = null, vy = null;
    if (s.angle != null) { vx = Math.cos(+s.angle); vy = Math.sin(+s.angle); }
    else if (s.vx != null && s.vy != null) { vx = +s.vx; vy = +s.vy; }
    if (vx != null && (st === 'dive' || st === 'climb')) return clamp(Math.atan2(vy, Math.abs(vx) + 1e-3), -1.1, 1.1) * facing;
    if (st === 'dive') return 0.7 * facing;
    if (st === 'climb') return -0.4 * facing;
    return 0;
  }

  // ---- live overlays: Grave-touched crown, status marks, HP bar
  function flameCrown(ctx, x, y, s, t, ph) {
    drawGlow(ctx, TEAL, x, y - 3 * s, 10 * s, 0.55);
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? '#E8FFFB' : TEAL;
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        const fx = x + i * 2.3 * s, w = (pass ? 0.8 : 1.5) * s;
        const h = ((i === 0 ? 7 : Math.abs(i) === 1 ? 5.4 : 3.8) + Math.sin(t * 14 + i * 1.9 + ph * 20) * 1.1) * s * (pass ? 0.55 : 1);
        ctx.moveTo(fx - w, y); ctx.quadraticCurveTo(fx - w * 0.6, y - h * 0.6, fx + Math.sin(t * 9 + i) * 0.6 * s, y - h);
        ctx.quadraticCurveTo(fx + w * 0.6, y - h * 0.6, fx + w, y); ctx.closePath();
      }
      ctx.fill();
    }
  }
  function star5(ctx, x, y, r) {
    ctx.moveTo(x, y - r);
    for (let i = 1; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }
  function statusMarks(ctx, s, hx, hy, cx, cy, rad, t) {
    const st = s.status || NO;
    if (active(st.stun)) {
      ctx.fillStyle = '#FFE36A'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; star5(ctx, hx + Math.cos(a) * 7, hy - 5 + Math.sin(a) * 2.4, 2.4); }
      ctx.fill(); ctx.stroke();
    }
    if (active(st.charm) || s.charmed) {
      const by = hy - 8 + Math.sin(t * 4) * 1.5;
      ctx.fillStyle = '#FF6FA8'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, by + 3.4);
      ctx.bezierCurveTo(hx - 5, by - 0.6, hx - 2.4, by - 4.6, hx, by - 2); ctx.bezierCurveTo(hx + 2.4, by - 4.6, hx + 5, by - 0.6, hx, by + 3.4);
      ctx.fill(); ctx.stroke();
    }
    if (active(st.mark) || s.marked) {
      const r = rad + 4, a0 = t * 1.5;
      ctx.strokeStyle = 'rgba(255,214,107,0.9)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = a0 + i * Math.PI / 2; ctx.moveTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); ctx.lineTo(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 3)); }
      ctx.stroke();
    }
  }
  function hpBar(ctx, x, y, w, hp) {
    ctx.fillStyle = 'rgba(18,12,16,0.85)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 4.4);
    ctx.fillStyle = '#12302C'; ctx.fillRect(x - w / 2, y, w, 2.4);
    ctx.fillStyle = TEAL; ctx.fillRect(x - w / 2, y, w * clamp(hp, 0, 1), 2.4);
  }

  const ALIAS = {
    skeleton: 'spartos', spartoi: 'spartos', spartoi_skeleton: 'spartos', harpies: 'harpy', restless_dead: 'vrykolakas', zombie: 'vrykolakas',
    unicorn: 'monokeros', unicorn_charger: 'monokeros', centaur_raider: 'centaur', hellhounds: 'hellhound', gorgon_sister: 'gorgon',
    pegasus: 'pegasos', pegasus_rider: 'pegasos', stymphalian_bird: 'stymphalian', stymphalian_flock: 'stymphalian', cyclopes: 'cyclops', cyclops_hurler: 'cyclops',
    talos: 'khalkeos', bronze_sentinel: 'khalkeos', sentinel: 'khalkeos', young_hydra: 'hydra_spawn', hydra: 'hydra_spawn',
    ker: 'ker_reaper', reaper: 'ker_reaper', chariot_bone: 'bone_chariot',
    sirens: 'siren', column_wall: 'roadblock', columns: 'roadblock', wall_of_columns: 'roadblock', fallen_columns: 'roadblock', roadblock_wall: 'roadblock', column: 'roadblock',
    tomb: 'tomb_hoard', ram: 'golden_ram', amphora: 'cursed_amphora', shrine: 'oracle_shrine', cart: 'hermes_cart',
    labyrinth_walls: 'labyrinth_wall', wall: 'labyrinth_wall', knot: 'thread_knot', burial_urn: 'urn', chest: 'urn',
  };

  function stormAlpha(x, y) {
    if (WX.storm <= 0.05) return 0;
    const fx = WX.focusX != null ? WX.focusX : 0.3 * VIEW.w, fy = WX.focusY != null ? WX.focusY : 405;
    return clamp((Math.hypot(x - fx, y - fy) - 270) / 50, 0, 1) * clamp(WX.storm * 1.5, 0, 1) * 0.92;
  }
  // Exact-size copies. A frame drawn at a fractional scale is resampled on every draw, which software
  // canvas rasterisers pay for per pixel (several times the cost of a 1:1 copy). Upright sprites are
  // drawn instead from a copy pre-scaled to their device size, quantised to steps of 1.6% of the box
  // (1.5 to 3 px), and blitted 1:1 at whole device pixels. LRU bounded by bytes; at most `cap` new copies per
  // 12 ms window, past which a frame falls back to the direct scaled draw.
  // bytes: 24 MB on desktop, 16 MB on phones (8 MB on a 1x phone, whose copies are a quarter the size)
  const SNAP = { map: new Map(), bytes: 0, budget: 24e6, phoneBudget: 16e6, win: 0, made: 0, cap: 8, on: true };
  function snapFree(c) { SNAP.bytes -= c.bytes; c.cv.width = 0; c.cv.height = 0; }
  function snapGet(k) { const c = SNAP.map.get(k); if (c) { SNAP.map.delete(k); SNAP.map.set(k, c); } return c; }
  // q = box size in whole steps of `step` px
  function snapCopy(e, q, S, step, flip) {
    const pre = e.key + (flip ? '|m' : '|n');
    let c = snapGet(pre + q);
    if (c) return c;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (now - SNAP.win > 12) { SNAP.win = now; SNAP.made = 0; }
    if (SNAP.made >= SNAP.cap) {   // busy: borrow a copy up to 3 steps off rather than resample again
      for (let d = 1; d <= 2; d++) { c = SNAP.map.get(pre + (q - d)) || SNAP.map.get(pre + (q + d)); if (c) return c; }
      return null;
    }
    SNAP.made++;
    const Dq = q * step / S, k = pre + q;
    const fw = e.w * Dq, fh = e.h * Dq;
    const cv = makeCanvas(fw, fh);
    if (!cv) return null;
    const g = cv.getContext('2d');
    if (flip) { g.translate(fw, 0); g.scale(-1, 1); }
    g.drawImage(e.canvas, 0, 0, fw, fh);
    c = { cv, ax: flip ? fw - e.ax * Dq : e.ax * Dq, ay: e.ay * Dq, bytes: cv.width * cv.height * 4 };
    SNAP.map.set(k, c);
    SNAP.bytes += c.bytes;
    const budget = isPhone() ? SNAP.phoneBudget * (devDpr() < 1.5 ? 0.5 : 1) : SNAP.budget;
    while (SNAP.bytes > budget && SNAP.map.size > 1) {
      const old = SNAP.map.keys().next().value;
      snapFree(SNAP.map.get(old));
      SNAP.map.delete(old);
    }
    return c;
  }
  function snapClear() { for (const c of SNAP.map.values()) snapFree(c); SNAP.map.clear(); SNAP.bytes = 0; }
  // 1:1 blit of a frame whose anchor is the current origin; false when the transform is not upright
  function putSnapped(ctx, e) {
    if (!SNAP.on || !ctx.getTransform) return false;
    const m = ctx.getTransform();
    const D = m.d;
    if (m.b !== 0 || m.c !== 0 || !(D > 0) || Math.abs(Math.abs(m.a) - D) > D * 1e-6) return false;
    const flip = m.a < 0;
    const S = Math.max(e.w, e.h), step = e.snapStep || (e.snapStep = clamp(S * e.res * 0.016, 1.5, 3));
    let src, ax, ay;
    if (!flip && Math.abs(D - e.res) * S < 0.75) { src = e.canvas; ax = e.ax * e.res; ay = e.ay * e.res; }
    else {
      const c = snapCopy(e, Math.max(1, Math.round(D * S / step)), S, step, flip);
      if (!c) return false;
      src = c.cv; ax = c.ax; ay = c.ay;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(src, Math.round(m.e - ax), Math.round(m.f - ay));
    ctx.restore();
    return true;
  }
  // draw a cached frame whose anchor is the current origin; strips > 0 slices it for the blink shimmer
  function put(ctx, e, strips, t) {
    if (!e || !e.canvas) return;
    if (!strips) { if (!putSnapped(ctx, e)) ctx.drawImage(e.canvas, -e.ax, -e.ay, e.w, e.h); return; }
    const N = 9, cw = e.canvas.width, ch = e.canvas.height;
    for (let i = 0; i < N; i++) {
      const off = Math.sin(i * 2.3 + t * 47) * strips * 7;
      ctx.drawImage(e.canvas, 0, ch * i / N, cw, ch / N, -e.ax + off, -e.ay + e.h * i / N, e.w, e.h / N + 0.05);
    }
  }
  // one sprite frame with its variant overlays: Grave-touched outline, status tint, storm silhouette, hit flash
  function stackFrame(ctx, o, st, f, res, touched, tint, stormA, fl, strips, t) {
    const e = enemyFrame(o, st, f, touched ? 't' : 'n', res);
    put(ctx, e, strips, t);
    const ga = ctx.globalAlpha;
    if (tint) put(ctx, enemyFrame(o, st, f, tint, res), strips, t);
    if (stormA > 0.02) { ctx.globalAlpha = ga * stormA; put(ctx, enemyFrame(o, st, f, 'd', res), strips, t); }
    if (fl > 0.01) { ctx.globalAlpha = ga * clamp(fl, 0, 1); put(ctx, enemyFrame(o, st, f, 'w', res), strips, t); }
    ctx.globalAlpha = ga;
    return e;
  }

  function drawEnemyImpl(ctx, id, x, y, s) {
    let key = typeof id === 'string' ? id : (id && id.id) ? String(id.id) : String(id);
    const stt = s.status || NO;
    if (s.pig || s.pigged || active(stt.pig)) key = 'pig';
    key = ALIAS[key] || key;
    const o = EN[key] || fallbackDef(key);
    const t = +s.t || 0;
    const res = enemyRes(ctx, o);
    const ph = phaseOf(s, x, y);
    const touched = !!(s.touched || s.graveTouched || s.grave) && !o.prop;
    const dsc = typeof s.depth === 'number' ? s.depth : depthScale(y);
    const sc = dsc * (s.scale > 0 ? +s.scale : 1) * (touched ? 1.3 : 1);
    const facing = s.facing > 0 ? 1 : s.facing < 0 ? -1 : (s.vx > 4 ? 1 : s.vx < -4 ? -1 : o.face);
    if (o.custom) { o.custom(ctx, x, y, s, sc, facing, t, ph, res, touched); return; }
    let bx = x, by = y;
    if (o.flyer) {
      const alt = altitudeOf(o, s, y);
      by = y - alt;
      const k = 1 - Math.min(0.55, alt / 420);
      if (!VW.noShadow) shadowEllipse(ctx, x, y, o.shR * sc * k, o.shR * sc * k * 0.32, 0.1 + 0.15 * k);
    } else {
      if (!o.noShadow && !VW.noShadow) shadowEllipse(ctx, x + (o.shX || 0) * sc * facing, y, (o.shW || o.shR) * sc, o.shR * sc * 0.3, o.hover ? 0.18 : 0.25);
      if (o.hover) by = y - o.hover * sc;
    }
    const fr = pickFrame(o, s, t, ph);
    const st = fr[0], f = fr[1];
    const pitch = o.flyer ? pitchOf(o, s, st, facing) : 0;
    const rise = o.canRise && (s.anim === 'rise' || s.anim === 'claw' || s.anim === 'emerge') ? clamp(s.animT != null ? +s.animT : 1, 0, 1) : -1;
    const blinkK = o.blink && o.blink[s.anim] ? clamp(s.animT != null ? +s.animT : 0.5, 0, 1) : -1;
    ctx.save();
    ctx.translate(bx, by);
    if (pitch) ctx.rotate(pitch);
    if (rise >= 0) {
      ctx.beginPath(); ctx.rect(-300, -600, 600, 600.5); ctx.clip();
      ctx.translate(0, (1 - smooth01(rise)) * o.top * sc * 0.95);
    }
    if (facing < 0) ctx.scale(-1, 1);
    if (o.bob) ctx.translate(0, Math.sin(t * o.bob[0] + ph * TAU) * o.bob[1] * sc);
    ctx.scale(sc, sc);
    let strips = 0;
    if (blinkK >= 0) {   // fades out into shimmering slices, then back in at the destination
      const vis = Math.abs(1 - 2 * blinkK);
      strips = 1 - vis;
      ctx.globalAlpha *= 0.15 + 0.85 * vis;
    }
    const e = stackFrame(ctx, o, st, f, res, touched, statusTint(s), VW.noShadow ? 0 : stormAlpha(x, y), +s.flash || 0, strips, t);
    if (o.live && e) o.live(ctx, e, s, t, ph);
    ctx.restore();
    if (blinkK >= 0) {
      const vis = Math.abs(1 - 2 * blinkK);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.7 + t * 9, r = (8 + 14 * (1 - vis)) * sc;
        drawGlow(ctx, TEAL, bx + Math.cos(a) * r, by - o.top * sc * (0.2 + 0.12 * i) + Math.sin(a) * 4, 4 * sc, (1 - vis) * 0.8);
      }
    }
    if (rise >= 0 && rise < 0.95) {   // clods of grave-dirt kicked up as it claws out
      ctx.fillStyle = '#4A3A2A';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) { const a = -Math.PI * (0.15 + 0.7 * i / 4); const r = (6 + rise * 16) * sc; circ(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 - rise * 4, 1.4 * sc); }
      ctx.fill();
      shadowEllipse(ctx, x, y, 10 * sc, 3 * sc, 0.4);
    }
    const hx = bx + o.head[0] * sc * facing, hy = by + o.head[1] * sc;
    if (touched && !o.noCrown) flameCrown(ctx, hx, hy - 2 * sc, sc * 0.9, t, ph);
    if (s.status || s.charmed || s.marked) statusMarks(ctx, s, hx, hy - (touched ? 8 : 2) * sc, bx, by - o.top * sc * 0.45, o.shR * sc, t);
    const hp = s.hp;
    if (hp != null && hp < 0.995 && hp > 0 && (o.bar || touched)) hpBar(ctx, bx, by - o.top * sc - (touched ? 14 : 7), clamp(o.shR * 2 * sc, 18, 64), hp);
  }

  // unknown ids: a hooded grave-shade silhouette, sized from G.DATA.ENEMIES when present
  function fallbackDef(id) {
    const k = '__fb:' + id;
    if (EN[k]) return EN[k];
    const d = (G.DATA && G.DATA.ENEMIES && G.DATA.ENEMIES[id]) || NO;
    const r = clamp(+d.radius || 14, 6, 60);
    const cols = ['#5A5468', '#4A5A52', '#5E5048', '#46506A'];
    const col = cols[(hash(String(id).length * 31 + (String(id).charCodeAt(0) || 0)) * 4) | 0];
    return defEnemy(k, {
      box: [-r * 1.4, -r * 3.4, r * 1.4, 4], head: [r * 0.2, -r * 2.6], shR: r, face: -1, flyer: !!d.flying, skyY: 150,
      states: { idle: 4 }, base: 'idle', fps: { idle: 5 },
      draw(c, st, f) {
        const w = Math.sin(f / 4 * TAU);
        blob(c, [-r * 1.1, 0, -r * 1.2, -r * 1.4, -r * 0.7, -r * 2.6, r * 0.2, -r * 3.1, r * 1, -r * 2.5, r * 1.15, -r * 1.2, r * 1.05 + w, 0, r * 0.5, -r * 0.3, 0, 0.2, -r * 0.5, -r * 0.3], col, { ink: 2, sd: r * 0.6, lh: 1.2 });
        c.fillStyle = '#0C0A10'; c.beginPath(); ell(c, r * 0.45, -r * 2.2, r * 0.55, r * 0.45); c.fill();
        eye(c, r * 0.35, -r * 2.2, Math.max(0.8, r * 0.09)); eye(c, r * 0.75, -r * 2.2, Math.max(0.7, r * 0.08));
      },
    });
  }

  function drawEnemyViewed(ctx, id, x, y, s) {
    let key = typeof id === 'string' ? id : (id && id.id) ? String(id.id) : String(id);
    const stt = s.status || NO;
    if (s.pig || s.pigged || active(stt.pig)) key = 'pig';
    key = ALIAS[key] || key;
    const view = s.view === 'back' ? 'back' : s.view === 'front' ? 'front' : 'side';
    if (view !== 'side' && VD[key] && key.indexOf('__') !== 0) {
      const touched = !!(s.touched || s.graveTouched || s.grave) && !VD[key].o.prop;
      ctx.save(); ctx.translate(x, y);
      drawEnemyView(ctx, key, s, view, touched);
      ctx.restore();
      return;
    }
    if (!EN[key] && VD[key]) { drawEnemyViewed(ctx, key, x, y, Object.assign({}, s, { view: 'front' })); return; }   // the new worlds' enemies have no side view
    if (EN[key]) {   // props and events (roadblock, sirens, urns...) and the 'side' view: the side sprite at depth 1
      const s2 = Object.assign({}, s, { depth: 1, alt: 0 });
      if (view !== 'side' && !EN[key].prop && !EN[key].face) s2.facing = view === 'back' ? 1 : -1;
      VW.noShadow = true;
      try { drawEnemyImpl(ctx, key, x, y, s2); } finally { VW.noShadow = false; }
      return;
    }
    ctx.save(); ctx.translate(x, y); fallbackView(ctx, key, s, view); ctx.restore();
  }

  ART.drawEnemy = function (ctx, id, x, y, s) {
    if (!ctx) return;
    s = s || NO;
    x = +x || 0; y = +y || 0;
    if (!s.view && VD[id] && !EN[id]) s = Object.assign({}, s, { view: 'front' });
    if (s.view) {   // RESTYLE D4: drawn at the ground point under core's projection; no y-derived depth, lift or shadow
      try { drawEnemyViewed(ctx, id, x, y, s); } catch (err) {
        VW.noShadow = false;
        if (ENC.warned++ < 3) console.warn('[art_world] drawEnemy (view) failed for ' + id, err);
        try { ctx.save(); ctx.translate(x, y); fallbackView(ctx, String(id), s, s.view); ctx.restore(); } catch (e2) { /* nothing more to try */ }
      }
      return;
    }
    try { drawEnemyImpl(ctx, id, x, y, s); } catch (err) {
      if (ENC.warned++ < 3) console.warn('[art_world] drawEnemy failed for ' + id, err);
      ctx.fillStyle = '#5A5468'; ctx.beginPath(); circ(ctx, x, y - 12, 10); ctx.fill();
      ctx.fillStyle = TEAL; ctx.beginPath(); circ(ctx, x + 3, y - 14, 1.6); ctx.fill();
    }
  };

  // ================================================================== RESTYLE P3: cartoon kit (RESTYLE §2.1)
  // Flat base fill, one hard cel shadow (base darkened 22%, on the side away from the upper-left light), one white
  // highlight blob at 55% alpha, and a thick round ink outline (#1A1020, 2.6 world units; bosses 3.2). No gradients
  // on bodies. CK.far is the simplified far-sprite pass: silhouette, outline and eyes only.
  const CT = { ink: '#1A1020', ow: 2.6, owBoss: 3.2, sd: 0.22, hi: 0.55, farK: 0.5, read: false };
  function ct() {
    if (!CT.read) {
      const C = G.DATA && G.DATA.CARTOON;
      if (C) {
        if (typeof C.ink === 'string') CT.ink = C.ink;
        if (+C.outline > 0) CT.ow = +C.outline;
        if (+C.outlineBoss > 0) CT.owBoss = +C.outlineBoss;
        if (C.shadowDarken != null) CT.sd = clamp(+C.shadowDarken || 0, 0, 1);
        if (C.highlightAlpha != null) CT.hi = clamp(+C.highlightAlpha || 0, 0, 1);
        if (+C.farSpriteK > 0) CT.farK = +C.farSpriteK;
      }
      CT.read = !!C;
    }
    return CT;
  }
  const CK = { far: false, ow: 2.6 };
  function cdark(col, k) { return mix(col, '#000000', k == null ? ct().sd : k); }
  // stroke the current path in cartoon ink (width w, default the sprite's outline width)
  function cink(c, w) {
    c.lineWidth = w == null ? CK.ow : w;
    c.strokeStyle = ct().ink;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.stroke();
  }
  // one cel-shaded part: path(c) builds the path; o: {sd: shadow shift (0 = none), sx: its x share, shadow: colour,
  // hi: [x, y, rx, ry, rot] highlight blob, ink: outline width (0 = none)}
  function cel(c, path, base, o) {
    o = o || NO;
    c.beginPath(); path(c);
    c.fillStyle = base; c.fill();
    if (!CK.far && o.sd !== 0) {
      const s = o.sd == null ? 2.2 : o.sd;
      c.save(); c.clip();
      c.fillStyle = o.shadow || cdark(base);
      c.fillRect(-1e4, -1e4, 2e4, 2e4);
      c.translate(-s * (o.sx == null ? 0.7 : o.sx), -s);
      c.beginPath(); path(c);
      c.fillStyle = base; c.fill();
      c.restore();
    }
    if (!CK.far && o.hi) {
      c.save(); c.beginPath(); path(c); c.clip();
      c.fillStyle = 'rgba(255,255,255,' + ct().hi + ')';
      c.beginPath(); ell(c, o.hi[0], o.hi[1], o.hi[2], o.hi[3] || o.hi[2], o.hi[4] || 0); c.fill();
      c.restore();
    }
    if (o.ink !== 0) { c.beginPath(); path(c); cink(c, o.ink == null ? CK.ow : o.ink); }
  }
  // thin parts get a thinner outline (at most ~0.85 of their radius) so a bone or limb never drowns in ink
  function thin(o, r) {
    const w = Math.max(CK.ow * 0.4, Math.min(CK.ow, r * 0.85));
    if (o && o.ink != null) return o;
    if (w >= CK.ow) return o;
    return Object.assign({}, o || NO, { ink: w });
  }
  const kC = (c, x, y, r, col, o) => cel(c, (q) => circ(q, x, y, r), col, thin(o, r));
  const kE = (c, x, y, rx, ry, col, o, rot) => cel(c, (q) => ell(q, x, y, rx, ry, rot), col, thin(o, Math.min(rx, ry) * 1.3));
  const kP = (c, pts, col, o) => cel(c, (q) => poly(q, pts), col, o);
  const kB = (c, pts, col, o) => cel(c, (q) => spline(q, pts, true), col, o);
  const kL = (c, x1, y1, x2, y2, r1, r2, col, o) => cel(c, (q) => capsule(q, x1, y1, x2, y2, r1, r2), col, thin(o, Math.min(r1, r2) * 1.2));
  const kT = (c, pts, w, col, o) => cel(c, (q) => tube(q, pts, w), col, thin(o, Math.min.apply(null, w) * 1.2));
  // a thin ink line (detail strokes: ribs, seams, mouths); skipped in the far pass unless keep
  function kLine(c, pts, w, keep) {
    if (CK.far && !keep) return;
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    cink(c, w == null ? CK.ow * 0.5 : w);
  }
  // a big cartoon eye: white sclera, coloured iris, ink pupil and a glint. lx, ly: look direction (-1..1)
  function kEye(c, x, y, r, iris, lx, ly, sq) {
    const ry = r * (sq || 1.15);
    c.beginPath(); ell(c, x, y, r, ry); c.fillStyle = '#FFFFFF'; c.fill(); cink(c, Math.max(0.7, CK.ow * 0.5));
    const ir = r * 0.66, ix = x + (lx || 0) * r * 0.28, iy = y + (ly || 0) * ry * 0.28;
    if (iris) { c.fillStyle = iris; c.beginPath(); circ(c, ix, iy, ir); c.fill(); }
    c.fillStyle = ct().ink; c.beginPath(); circ(c, ix, iy, ir * (iris ? 0.48 : 0.7)); c.fill();
    if (!CK.far) { c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, ix - ir * 0.32, iy - ir * 0.38, ir * 0.3); c.fill(); }
  }
  // an angry brow line over an eye
  function kBrow(c, x1, y1, x2, y2, w) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); cink(c, w == null ? CK.ow * 0.9 : w); }
  // a cartoon highlight blob only (for parts drawn without cel)
  function kHi(c, x, y, rx, ry) { if (CK.far) return; c.fillStyle = 'rgba(255,255,255,' + ct().hi + ')'; c.beginPath(); ell(c, x, y, rx, ry); c.fill(); }

  // ================================================================== RESTYLE P3: enemies in front and back views (RESTYLE §2.2)
  // Each drawing is in world units with (0, 0) the ground point (flyers: the body centre), seen from in front (facing
  // the camera, eyes always visible) or from behind (headgear and silhouette keys). Frames: mv (run / fly / walk cycle),
  // tele (wind-up), atk (attack, 2 frames) and hurt.
  const VD = Object.create(null);
  function defView(id, o) {
    o.states = o.states || { mv: 4, tele: 1, atk: 2, hurt: 1 };
    o.base = 'mv';
    o.fps = o.fps || { mv: 8 };
    o.alias = o.alias || {};
    const mk = (view) => {
      const d = Object.assign({}, o);
      d.id = id + ':' + view; d.view = view; d.vid = id;
      d.bw = o.box[2] - o.box[0] + 12; d.bh = o.box[3] - o.box[1] + 12;
      d.ax = -(o.box[0] - 6); d.ay = -(o.box[1] - 6);
      d.top = o.top || -o.box[1];
      d.draw = (c, st, f, n) => o.draw(c, view, st, f, n);
      return d;
    };
    VD[id] = { o, front: mk('front'), back: mk('back') };
    return o;
  }
  const BONEC = '#EFE6CC', BRONZE = '#E0A63A', TEALC = '#5CF2D6', MAGC = '#FF2E88';
  /* ANIM P3: the layer kit. An enemy is a few cached pictures (legs / body / wing / head) that `o.rig(Q, put)` puts together: near, or in any act of its own,
   * layer by layer with joints that move continuously (bob, sway, tilt, wing fold); far and only walking as one composite frame, 4 poses (1 drawImage).
   * Layer art is drawn in the figure's own units; `piv` is the point it turns about. Layer states: whatever its draw(c, fr, st, f, n) knows. Q (poseOf):
   *   st 'mv' | 'stand' | 'charge' | 'tele' | 'atk' | 'rec' | 'hurt' | 'slack' (dying), u 0..1 inside it, f3 its drawing 0..2; ph the leg cycle 0..1, f8, w the wing beat
   *   0..1, w8; g the gait; am 1 (0.5 with reduced motion); lv 1 = live joints, 0 = composite; t seconds; fr front view; s the caller's object. */
  const MOVE = words('run walk fly float climb slither gallop swim'), STAND = words('idle stop stand hold rest');
  const G8 = { a: 0, b: 0, za: 0, zb: 0, ka: 0, kb: 0, bob: 1, sw: 0, cs: 1, p: 0 };
  // one leg at phase q (0..1): it swings forward through the first `sf` of the cycle, then stands and is carried back. l lift, z fore (+1) .. aft (-1), k heel up behind
  function legAt(q, sf, o) { q -= Math.floor(q); if (q < sf) { const u = q / sf; o.l = Math.sin(u * Math.PI); o.z = -Math.cos(u * Math.PI); o.k = Math.max(0, Math.sin(u * Math.PI * 1.6)) * (1 - u); } else { o.l = 0; o.z = 1 - 2 * (q - sf) / (1 - sf); o.k = 0; } return o; }
  const LG = { l: 0, z: 0, k: 0 };
  // two legs half a cycle apart: a, b lifts of the left and right leg on the screen, za, zb fore and aft, ka, kb heel kick; bob 1 = body high; run: a moment of flight
  function gait8(ph, run) {
    const p = ph * TAU, sf = run ? 0.6 : 0.42, g = G8;
    legAt(ph, sf, LG); g.a = LG.l; g.za = LG.z; g.ka = LG.k; legAt(ph + 0.5, sf, LG); g.b = LG.l; g.zb = LG.z; g.kb = LG.k;
    g.bob = run ? 0.5 + 0.5 * Math.cos(2 * (p - (sf - 0.5) * Math.PI)) : 0.5 - 0.5 * Math.cos(2 * p - 0.5); g.sw = Math.sin(p); g.cs = Math.cos(p); g.p = p;
    return g;
  }
  const POSE = { st: 'mv', u: 0, f3: 0, ph: 0, f8: 0, w: 0, w8: 0, g: G8, am: 1, lv: 1, t: 0, fr: true, s: NO, ph0: 0, still: false, walk: 'mv' };
  const F3 = (u) => (u < 0.34 ? 0 : u < 0.72 ? 1 : 2);
  function poseOf(o, s, t, ph0) {
    const Q = POSE, own = s !== NO && Object.isExtensible(s), a = typeof s.anim === 'string' ? s.anim : '', tg = clamp(+s.telegraph || 0, 0, 1), st0 = s.status || NO;
    Q.s = s; Q.t = t; Q.am = s.reduced ? 0.5 : 1; Q.lv = 1; Q.ph0 = ph0;
    const stop = !!(s.petrified || s.frozen || active(st0.petrify) || active(st0.freeze) || active(st0.frozen) || active(st0.stun));
    let st = 'mv', u = 0;
    const aT = clamp(s.animT != null ? +s.animT || 0 : 0, 0, 1);
    if (s.blow > 0) { const b = clamp(+s.blow, 0, 1); if (b < 0.6) { st = 'tele'; u = b / 0.6; } else { st = 'atk'; u = (b - 0.6) / 0.4; } }
    else if (a && o.alias[a]) st = o.alias[a];
    else if (MOVE[a]) st = 'mv';
    else if (STAND[a]) st = 'stand';
    else if (a === 'charge') st = 'charge';
    else if (a && a !== 'mv' && o.states[a]) st = a;
    else if (ATK[a]) st = 'atk'; else if (TELE[a]) st = 'tele'; else if (HURT[a]) st = 'hurt';
    else if (a === 'slack') st = 'slack';
    else if (tg > 0.001) st = 'tele';
    if (!(s.blow > 0)) { if (st === 'tele') u = tg > 0 ? tg : clamp((+s.animT || 0) * 2, 0, 1); else if (st === 'atk' || st === 'slack') u = aT; }
    if ((st === 'mv' || st === 'stand') && s.rec > 0) { st = 'rec'; u = 1 - clamp(+s.rec, 0, 1); }
    if ((st === 'mv' || st === 'stand' || st === 'rec' || st === 'charge') && s.hitAge != null && s.hitAge < 0.12) { st = 'hurt'; u = clamp(+s.hitAge / 0.12, 0, 1); }
    // the clocks: legs from the ground really covered (s.gv units a second, core), wings on their own beat; both kept on the caller's object, so that a change of speed never jumps
    const gv = s.gv != null && s.gv === s.gv ? +s.gv : -1, ch = st === 'charge' || (o.fastAtk && st === 'atk');
    Q.still = !o.flyer && !ch && gv >= 0 && gv < 14;
    const hz = ch ? 2.25 : gv >= 0 ? clamp(gv / (o.stride || 70), o.hz0 || 0.9, o.hz1 || 1.85) : o.hz || 1.6, wz = (o.beat || 1.6) * (a === 'climb' ? 1.35 : st === 'tele' ? 1.15 : 1);
    let M = s.__m;
    if (!M || M.id !== o.vid0) { M = { id: o.vid0, t, g: ph0 + t * (o.hz || 1.6), w: ph0 * 1.7 + t * (o.beat || 1.6), up: 0 }; if (own) s.__m = M; }
    const dt = stop ? 0 : clamp(t - M.t, 0, 0.1); M.t = t;
    if (!Q.still) M.g += hz * dt;
    M.w += wz * dt;
    Q.ph = M.g - Math.floor(M.g); Q.w = M.w - Math.floor(M.w); Q.stop = stop;
    Q.st = st; Q.u = u; Q.f3 = st === 'atk' ? F3(u) : Math.min(2, Math.floor(u * 2.999));
    Q.f8 = Math.floor(Q.ph * 8) & 7; Q.w8 = Math.floor(Q.w * 8) & 7;
    Q.g = gait8(Q.ph, o.run !== false);
    if (Q.still) { const g = Q.g, b = Math.sin(t * 2.4 + ph0 * 9); g.a = g.b = g.ka = g.kb = 0; g.bob = 0.45 + 0.3 * b; g.sw = 0.22 * Math.sin(t * 1.2 + ph0 * 9); g.cs = 0.2 * b; }
    return Q;
  }
  // the same pose for a composite frame (far, or a test that asks for one): state and frame number only
  function poseAt(o, view, st, f, n) {
    const Q = POSE; Q.s = NO; Q.t = 0; Q.am = 1; Q.lv = 0; Q.ph0 = 0; Q.stop = false; Q.fr = view === 'front'; Q.st = st; Q.still = false;
    Q.ph = st === 'mv' || st === 'charge' ? f / Math.max(1, n) : 0.12; Q.w = st === 'mv' ? f / Math.max(1, n) : 0; Q.f3 = Math.min(2, f); Q.u = n > 1 ? f / (n - 1) : 0.5; Q.f8 = Math.floor(Q.ph * 8 + 1e-6) & 7; Q.w8 = Math.floor(Q.w * 8 + 1e-6) & 7;
    Q.g = gait8(Q.ph, o.run !== false); return Q;
  }
  // which picture of a body layer with the usual states { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }
  function bodyF(Q, put, name, x, y, r, sx, sy) {
    const st = Q.st === 'tele' || Q.st === 'atk' ? Q.st : Q.st === 'rec' || Q.st === 'hurt' ? Q.st : Q.st === 'slack' ? 'hurt' : 'mv';
    put(name, st, st === 'mv' ? (Q.still ? Math.floor(Q.t * 1.7 + Q.ph0 * 4) & 3 : Q.f8 >> 1) : st === 'tele' || st === 'atk' ? Q.f3 : 0, x, y, r, sx, sy);
  }
  const PUT = { o: null, ctx: null, view: 'front', res: 1, far: false, pass: 0, tint: null, fl: 0, alpha: 1, strips: 0, t: 0, noK: false };
  function putComposite(name, st, f, x, y, r, sx, sy) {
    const L = PUT.o.lay[name], c = PUT.ctx, p = L.piv, n = L.states[st] || 1; c.save(); c.translate(p[0] + (x || 0), p[1] + (y || 0)); if (r) c.rotate(r); if (sx != null) c.scale(sx, sy == null ? sx : sy); c.translate(-p[0], -p[1]);
    L.draw(c, PUT.view === 'front', L.states[st] ? st : L.base, f % n, n); c.restore();
  }
  function putLive(name, st, f, x, y, r, sx, sy) {
    const P = PUT, L = P.o.lay[name], V = P.view === 'front' ? L.front : L.back, c = P.ctx, p = L.piv; if (!L.states[st]) st = L.base; f %= L.states[st];
    c.save(); c.translate(p[0] + (x || 0), p[1] + (y || 0)); if (r) c.rotate(r); if (sx != null) c.scale(sx, sy == null ? sx : sy); c.translate(-p[0], -p[1]);
    if (P.pass) putV(c, viewFrame(V, st, f, 't', P.res, P.far), 0, 0); else stackView(c, V, st, f, P.res, P.far, false, P.tint, P.fl, P.alpha, P.strips, P.t, P.noK || L.wing);
    c.restore();
  }
  function defRig(id, o) {
    o.states = o.states || { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }; o.vid0 = id;
    o.draw = (c, view, st, f, n) => { const P = Object.assign({}, PUT); PUT.o = o; PUT.ctx = c; PUT.view = view; try { o.rig(poseAt(o, view, st, f, n), putComposite); } finally { Object.assign(PUT, P); } };
    for (const k in o.lay) {
      const L = o.lay[k]; L.piv = L.piv || [0, 0]; L.base = L.base || Object.keys(L.states)[0]; L.id = k;
      const mk = (view) => ({ id: id + '#' + k + ':' + view, vid: id + '#' + k, view, box: L.box, bw: L.box[2] - L.box[0] + 8, bh: L.box[3] - L.box[1] + 8, ax: 4 - L.box[0], ay: 4 - L.box[1], states: L.states, base: L.base, ow: L.ow || o.ow,
        draw: (c, st, f, n) => L.draw(c, view === 'front', st, f, n) });
      L.front = mk('front'); L.back = L.one ? L.front : mk('back');
    }
    return defView(id, o);
  }
  /* ANIM P3, B6: a wing with an elbow, the right one, shoulder at (0, 0): inner bone to the wrist, outer bone with the hand feathers. Eight drawings of one beat: 0 high, the
   * stroke down to 4.4 (55 % of the beat) with the whole wing spread, then up with the hand folded in (span under 60 %); f 8, 9 the dive (half, then shut); 10 slack, streaming up in a fall. */
  const WING = [[1.02, 1.2, 1], [0.74, 1.02, 1], [0.2, 0.52, 1], [-0.24, -0.02, 1], [-0.58, -0.62, 1], [-0.42, -1.42, 0.84], [0.12, -1.3, 0.76], [0.72, -0.2, 0.84], [0.95, -0.35, 0.8], [1.12, -1.0, 0.62], [1.1, 1.75, 0.9]];
  function kWingE(c, f, L1, L2, ch, col, tip, o) {
    o = o || NO; const K = WING[f], a1 = K[0], a2 = K[1], e = K[2], ex = Math.cos(a1) * L1 * e, ey = -Math.sin(a1) * L1 * e, tx = ex + Math.cos(a2) * L2 * e, ty = ey - Math.sin(a2) * L2 * e;
    const n = o.n || 4, m = o.m || 3, pts = [0, -2.4, ex * 0.5 - Math.sin(a1) * 1.4, ey * 0.5 - Math.cos(a1) * 1.4 - 1, ex, ey - 1.2], tips = [];
    // hand feathers fan from along the outer bone round to straight behind the wing
    const back = (a) => { const x = Math.sin(a) * 0.8, y = Math.cos(a) * 0.8 + 0.45, l = Math.hypot(x, y) || 1; return Math.atan2(-y / l, x / l); };
    const b1 = back(a1), fold = f >= 5 && f <= 9 ? 0.75 : 1; let b2 = back(a2); while (b2 > a2) b2 -= TAU; while (b2 < a2 - Math.PI) b2 += TAU;
    for (let i = 0; i < n; i++) {
      const u = i / Math.max(1, n - 1), ox = lerp(tx, ex, u * 0.8), oy = lerp(ty, ey, u * 0.8), a = lerp(a2, b2, 0.12 + u * 0.8 * fold), l = ch * (1.12 - u * 0.2) * (0.72 + 0.28 * e);
      const px = ox + Math.cos(a) * l, py = oy - Math.sin(a) * l; tips.push([ox, oy, px, py]);
      if (i) { const q = tips[i - 1]; pts.push((q[0] * 0.32 + q[2] * 0.68 + ox * 0.32 + px * 0.68) / 2 - Math.cos(a) * l * 0.1, (q[1] * 0.32 + q[3] * 0.68 + oy * 0.32 + py * 0.68) / 2 + Math.sin(a) * l * 0.1); }
      const w = 1.5 * (o.fw || 1); pts.push(px + Math.sin(a) * w, py + Math.cos(a) * w * 0.4, px - Math.sin(a) * w, py - Math.cos(a) * w * 0.4);
    }
    for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, bx = lerp(ex, 0, u), by = lerp(ey, 0, u), l = ch * (0.86 - 0.16 * u) * (0.8 + 0.2 * e), px = bx + Math.cos(b1) * l, py = by - Math.sin(b1) * l; pts.push(lerp(ex, 0, i / m) + Math.cos(b1) * l * 0.72, lerp(ey, 0, i / m) - Math.sin(b1) * l * 0.72, px + 1.2, py, px - 1.4, py - 0.6); }
    pts.push(-0.6, 3.6);
    const P = (q) => poly(q, pts); cel(c, P, col, { sd: 1.6, sx: 0.5 });
    if (!CK.far) {
      c.save(); c.beginPath(); P(c); c.clip(); c.fillStyle = tip; c.beginPath();
      for (const q of tips) { const mx = lerp(q[0], q[2], 0.5), my = lerp(q[1], q[3], 0.5), nx = -(q[3] - q[1]) * 0.42, ny = (q[2] - q[0]) * 0.42; c.moveTo(mx + nx, my + ny); c.lineTo(q[2] + (q[2] - q[0]) * 0.2 + nx, q[3] + (q[3] - q[1]) * 0.2 + ny); c.lineTo(q[2] + (q[2] - q[0]) * 0.2 - nx, q[3] + (q[3] - q[1]) * 0.2 - ny); c.lineTo(mx - nx, my - ny); c.closePath(); }
      c.fill(); c.restore();
      for (let i = 1; i < tips.length; i++) { const q = tips[i], r = tips[i - 1]; kLine(c, [lerp(q[0], r[0], 0.5), lerp(q[1], r[1], 0.5), lerp(q[0], q[2], 0.62) * 0.5 + lerp(r[0], r[2], 0.62) * 0.5, lerp(q[1], q[3], 0.62) * 0.5 + lerp(r[1], r[3], 0.62) * 0.5], CK.ow * 0.36); }
      c.beginPath(); P(c); cink(c);
    }
    kT(c, [0, 0, ex, ey, tx, ty], [2.6 * (o.arm || 1), 2 * (o.arm || 1), 0.9 * (o.arm || 1)], o.bone || mix(col, '#FFFFFF', 0.16), { sd: 0, ink: CK.ow * 0.6 });
  }
  // both wings of a flyer: which drawing, and a small live turn at the shoulder, so that the beat runs on between two drawings
  function wings(Q, put, x, y, k) {
    const d = Q.st === 'slack' ? 10 : Q.fold > 0 ? (Q.fold < 0.55 ? 8 : 9) : Q.w8, fr = Q.w * 8 - Q.w8 - 0.5, lead = Q.lv && d < 8 ? (d < 4 ? 0.17 : d > 4 ? -0.16 : 0) * fr * Q.am : 0; k = k || 1;
    put('wing', 'mv', d, x, y, lead, k, k); put('wing', 'mv', d, -x, y, -lead, -k, k);
  }

  // ------------------------------------------------------------------ foot soldiers: legs that run under a body that acts
  /* ANIM P3, B5, B7. Legs: eight drawings of a run, the fore foot nearer the camera and lower, the lifted one with its heel up behind; the body above is a layer of
   * its own (arms, shield, weapon: 4 of the run, 3 raised, 3 struck, 1 on the way back, 1 hurt), so that a soldier strikes while he runs. o: colours and shapes. */
  function soldierLegs(c, fr, st, f, n, o) {
    const g = gait8(st === 'stand' ? 0 : f / n, true), stand = st === 'stand', d = fr ? 1 : -1, H = 13;
    const one = (s) => {
      const l = stand ? 0 : s < 0 ? g.a : g.b, z = stand ? s * d * 0.45 : (s < 0 ? g.za : g.zb) * d, k = stand ? 0 : s < 0 ? g.ka : g.kb;
      const hx = s * 3.2 + g.sw * (stand ? 0 : 0.7), fx = s * (4 + (z > 0 ? 0.6 : 0)) , fy = -l * 6.6 - k * 2.4 + z * 1.7, kx = s * (4.4 + l * 1.3), ky = lerp(-H + 1, fy, 0.52) - l * 1.2 + k * 1.2, w = 1 + z * 0.13;
      o.leg(c, s, hx, -H + 1.4 - g.bob * 0.6, kx, ky, fx, fy, w, l, fr);
    };
    // the leg that is farther from the camera first
    const left = (s) => (stand ? s * d * 0.45 : (s < 0 ? g.za : g.zb) * d); if (left(-1) > left(1)) { one(1); one(-1); } else { one(-1); one(1); }
  }
  // weapon hand and spear, from the front: hand x, y, direction of the point, length before and behind the hand, size of the point (big = it comes at the camera)
  const SPEAR = { tele: [[-10.6, -22, -1.95, 21, 9, 1], [-13, -31, -1.3, 15, 10, 1.1], [-11.4, -36, 1.95, 8, 9, 1.55]], atk: [[-7.6, -30, 1.8, 8, 8, 1.65], [-2.6, -25, 1.45, 6, 7, 2], [-3.6, -20, 1.2, 6.5, 8, 1.45]], rec: [[-7.4, -17.6, 2.7, 14, 9, 1.15]], hurt: [[-12, -20, -2.2, 22, 9, 1]] };
  function soldierTop(c, fr, st, f, n, o) {
    const p = (f / n) * TAU, mv = st === 'mv', sw = mv ? Math.sin(p) : 0, cs = mv ? Math.cos(p) : 0, d = fr ? 1 : -1, act = st === 'tele' ? [0.5, 0.85, 1][f] : st === 'atk' ? [0.2, -1, -0.8][f] : st === 'rec' ? -0.4 : 0, hurt = st === 'hurt';
    const S = mv ? [-8.8 + cs * 0.5, -16.5 + sw * 2.6, -Math.PI / 2 - 0.05 + cs * 0.12, 23, 9, 1] : SPEAR[st][f % SPEAR[st].length];
    // from behind everything is mirrored, and a thrust goes away from the camera: the point small, the shaft before the hand short
    const hx = S[0] * d, hy = S[1], a = fr ? S[2] : Math.PI - (st === 'atk' || (st === 'tele' && f === 2) ? -S[2] * 0.9 - 0.2 : S[2]), k = fr ? S[5] : Math.min(1, 2 - S[5]), ca = Math.cos(a), sa = Math.sin(a);
    const spear = () => {
      const tx = hx + ca * S[3], ty = hy + sa * S[3], w = o.shaftW || 1; kL(c, hx - ca * S[4], hy - sa * S[4], tx, ty, 0.9 * w, 0.9 * w * (1 + (k - 1) * 0.5), o.shaft, { sd: 0 });
      const L = 7.6 * k, W = 2.6 * k; kP(c, [tx - sa * W, ty + ca * W, tx + ca * L, ty + sa * L, tx + sa * W, ty - ca * W, tx - ca * 2.4 * k, ty - sa * 2.4 * k], o.tip, { sd: 0, hi: k > 1.2 ? [tx + ca * L * 0.3, ty + sa * L * 0.3, 0.8 * k, 1.6 * k, a - 1.57] : null });
    };
    const tw = act * 1.4 * d;   // the chest turns with the arm
    if (o.back) o.back(c, fr, sw, cs, st);
    if (!fr) spear();
    o.torso(c, fr, tw, sw);
    // shield arm: swings against the legs; it comes up in front on the wind-up and is thrown back by the blow
    const sx = d * (9.6 - Math.max(0, -act) * -1.8 - Math.max(0, act) * 2.4) + (hurt ? d * 2.4 : 0), sy = -18.5 - sw * 1.7 - Math.max(0, act) * 3 + Math.max(0, -act) * 1.6 - (hurt ? 5 : 0);
    o.arm(c, d * 5.8 + tw * 0.4, -25, lerp(d * 5.8, sx, 0.62) + d * 2, (-25 + sy) / 2 + 2.6, sx * 0.94, sy + 1.6);
    const ex = (-d * 5.8 + hx) / 2 - d * (hy < -26 ? 3.4 : 2.2), ey = (-25 + hy) / 2 + (hy < -26 ? 1 : 2.4);
    if (hy < -24) { o.head(c, fr, st, f, cs); if (!fr) { o.arm(c, -d * 5.8 + tw * 0.4, -25, ex, ey, hx, hy); } }
    if (fr || hy >= -24) o.arm(c, -d * 5.8 + tw * 0.4, -25, ex, ey, hx, hy);
    if (fr) spear();
    o.hand(c, hx, hy);
    o.shield(c, sx, sy, fr);
    if (!fr) o.hand(c, sx * 0.96, sy + 0.8);
    if (hy >= -24) o.head(c, fr, st, f, cs);
  }
  // the run under it: the body rises and dips twice a stride, sways over the standing foot and turns against the hips; the blow throws it forward
  function soldierRig(Q, put) {
    const g = Q.g, k = Q.am, w = Q.st === 'tele' ? Q.u : 0, a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0, d = Q.fr ? 1 : -1;
    put('legs', Q.still ? 'stand' : 'mv', Q.still ? 0 : Math.floor(Q.ph * 8) & 7, 0, 0);
    bodyF(Q, put, 'top', (g.sw * 0.9) * k, (0.9 - g.bob * 2.2) * k + w * 1.6 + a * 2.2 * d, (g.sw * 0.045) * k - w * 0.07 * d + a * 0.08 * d, 1 + a * 0.05 * d, 1 + a * 0.02 * d);
  }
  const SOLDIER = (id, box, o) => { o.legs = o.legs || o; return { box, head: [0, -41], shR: 11, hz: 1.7, stride: 86, rig: soldierRig, lay: {
    legs: { box: [-10, -15, 10, 4], states: { mv: 8, stand: 1 }, draw: (c, fr, st, f, n) => soldierLegs(c, fr, st, f, n, o) },
    top: { box: o.topBox || [-23, -50, 23, -3], piv: [0, -13], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw: (c, fr, st, f, n) => soldierTop(c, fr, st, f, n, o) } } }; };
  // ------------------------------------------------------------------ spartos: a skeleton hoplite
  defRig('spartos', Object.assign(SOLDIER('spartos', [-24, -52, 24, 4], {
    shaft: '#8A5A2E', tip: BRONZE,
    leg(c, s, hx, hy, kx, ky, fx, fy, w) { kL(c, hx, hy, kx, ky, 1.7, 1.5, BONEC, { sd: 0.8 }); kL(c, kx, ky, fx, fy - 1.2, 1.5 * w, 1.3 * w, BONEC, { sd: 0.8 }); kC(c, kx, ky, 1.9 * w, BONEC, { sd: 0.6 }); kE(c, fx + s * 0.4, fy - 0.6, 2.9 * w, 1.6 * w, BONEC, { sd: 0 }); },
    arm(c, x0, y0, ex, ey, hx, hy) { kL(c, x0, y0, ex, ey, 1.35, 1.1, BONEC, { sd: 0 }); kL(c, ex, ey, hx, hy, 1.15, 1.05, BONEC, { sd: 0 }); kC(c, ex, ey, 1.35, BONEC, { sd: 0 }); },
    hand(c, x, y) { kC(c, x, y, 1.8, BONEC, { sd: 0 }); },
    torso(c, fr, tw) {
      kE(c, 0, -13.5, 5.4, 2.8, BONEC, { sd: 1 });
      if (fr) {
        kB(c, [-6 + tw, -25, tw, -27, 6 + tw, -25, 5 + tw * 0.5, -17, 0, -15, -5 + tw * 0.5, -17], BONEC, { sd: 1.4, hi: [-2.5 + tw, -24, 2, 1.4] });
        c.fillStyle = 'rgba(26,16,32,0.75)'; c.beginPath(); ell(c, -2.3 + tw * 0.8, -20.5, 1.4, 3.4); ell(c, 2.3 + tw * 0.8, -20.5, 1.4, 3.4); c.fill(); kLine(c, [tw, -26, 0, -15.5], CK.ow * 0.45);
      } else {
        kB(c, [-6 + tw, -25, tw, -26.5, 6 + tw, -25, 5, -17, 0, -15.5, -5, -17], BONEC, { sd: 1.2 });
        for (let i = 0; i < 4; i++) kLine(c, [-4.6 + i * 0.4 + tw, -23.5 + i * 2.2, 4.6 - i * 0.4 + tw, -23.5 + i * 2.2], CK.ow * 0.4);
        kL(c, tw, -26, 0, -14, 1.3, 1.3, BONEC, { sd: 0 });
      }
    },
    // the shield (hoplon): bronze face with a lambda from the front, the wooden inside and strap from behind
    shield(c, sx, sy, fr) {
      if (fr) {
        kC(c, sx, sy, 8.6, BRONZE, { sd: 2, hi: [sx - 3, sy - 3.4, 2.6, 1.8] }); c.beginPath(); circ(c, sx, sy, 6.4); cink(c, CK.ow * 0.4);
        if (!CK.far) { c.beginPath(); c.moveTo(sx - 3.4, sy + 3.4); c.lineTo(sx, sy - 3.8); c.lineTo(sx + 3.4, sy + 3.4); cink(c, CK.ow * 0.85); c.strokeStyle = MAGC; c.lineWidth = CK.ow * 0.45; c.stroke(); }
      } else { kC(c, sx, sy, 8.6, '#A86A34', { sd: 2 }); kL(c, sx - 4, sy, sx + 4, sy, 1.1, 1.1, '#5A3A22', { sd: 0 }); }
    },
    // skull and Corinthian helmet; a tall red crest runs front to back and lags behind the step; the jaw drops with the blow
    head(c, fr, st, f, cs) {
      const jaw = st === 'atk' ? 2.4 : st === 'tele' ? 1 + f * 0.5 : st === 'hurt' ? 2 : 0, hx = st === 'hurt' ? 1.6 : 0, hy = -33 + (st === 'tele' ? 0.8 : st === 'atk' ? 1.2 : st === 'hurt' ? -1.4 : 0);
      kE(c, hx + cs * 1.1, hy - 6.5, 1.9, 6, '#E8453C', { sd: 0.8, sx: 1 }, cs * 0.12);
      if (fr) {
        kE(c, hx, hy + 4.8 + jaw * 0.6, 4.2, 2.6, BONEC, { sd: 0.8 });
        kB(c, [hx - 7, hy - 2, hx - 6.4, hy - 7.6, hx, hy - 9.4, hx + 6.4, hy - 7.6, hx + 7, hy - 2, hx + 6.2, hy + 4.4, hx + 3, hy + 4.8, hx + 2.4, hy + 0.6, hx - 2.4, hy + 0.6, hx - 3, hy + 4.8, hx - 6.2, hy + 4.4], BRONZE, { sd: 1.6, hi: [hx - 3.4, hy - 6, 2.2, 1.2] });
        c.fillStyle = BONEC; c.beginPath(); poly(c, [hx - 5, hy - 2.6, hx + 5, hy - 2.6, hx + 5, hy + 0.4, hx + 2.2, hy + 0.4, hx + 2.2, hy + 4.6, hx - 2.2, hy + 4.6, hx - 2.2, hy + 0.4, hx - 5, hy + 0.4]); c.fill(); cink(c, CK.ow * 0.5);
        const lx = st === 'hurt' ? 0.8 : 0; kEye(c, hx - 2.5, hy - 1.1, 1.9, TEALC, lx, 0.2, 0.9); kEye(c, hx + 2.5, hy - 1.1, 1.9, TEALC, lx, 0.2, 0.9);
        if (!CK.far) { c.fillStyle = ct().ink; c.fillRect(hx - 1.8, hy + 3, 3.6, 0.8 + jaw * 0.7); }
      } else {
        kB(c, [hx - 7, hy, hx - 6.6, hy - 7.6, hx, hy - 9.4, hx + 6.6, hy - 7.6, hx + 7, hy, hx + 7.6, hy + 4.4, hx, hy + 3.4, hx - 7.6, hy + 4.4], BRONZE, { sd: 1.8, hi: [hx - 3.4, hy - 6, 2.2, 1.2] }); kLine(c, [hx - 6, hy + 1.6, hx + 6, hy + 1.6], CK.ow * 0.4);
      }
      kE(c, hx + cs * 1.9, hy - 11.4, 1.6, 1.4, '#B8302A', { sd: 0, ink: CK.ow * 0.4 });
    },
  }), {}));
  // ------------------------------------------------------------------ vrykolakas: the Restless Dead (shambling: one leg steps, the other drags)
  defRig('vrykolakas', {
    box: [-20, -44, 20, 4], head: [0, -33], shR: 10, hz: 1.15, hz0: 0.7, hz1: 1.5, stride: 90, run: false,
    lay: {
      legs: { box: [-9, -15, 9, 4], states: { mv: 8, stand: 1 }, draw(c, fr, st, f, n) {
        const g = gait8(st === 'stand' ? 0 : f / n, false), d = fr ? 1 : -1, stand = st === 'stand';
        for (const s of [-1, 1]) { // his left foot never leaves the ground
          const drag = s > 0, l = stand ? 0 : (s < 0 ? g.a : g.b) * (drag ? 0.18 : 1), z = stand ? s * 0.4 : (s < 0 ? g.za : g.zb) * d, fx = s * 3.8 + (drag ? 1.4 : 0), fy = -l * 5.4 + z * 1.6, kx = s * (3.6 + l * 1.2), ky = -6.4 + fy * 0.5 - l;
          kL(c, s * 2.9, -12, kx, ky, 2, 1.8, '#8FB878', { sd: 0.8 }); kL(c, kx, ky, fx, fy - 1, 1.8, 1.6, '#8FB878', { sd: 0.8 }); kE(c, fx + (drag ? 1.2 : 0), fy - 0.6, 2.8, 1.6, '#5E7A50', { sd: 0 }, drag ? 0.35 : 0);
        }
      } },
      top: { box: [-20, -43, 20, -5], piv: [0, -12], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f, n) {
        const skin = '#8FB878', cloth = '#C9BFA2', p = st === 'mv' ? f / n * TAU : 0.8, sw = Math.sin(p), cs = Math.cos(p);
        const A = st === 'tele' ? [0.4, 0.8, 1][f] : 0, B = st === 'atk' ? [0.4, 1, 0.75][f] : st === 'rec' ? 0.35 : 0, hurt = st === 'hurt', hem = (i) => Math.sin(p + i * 1.7) * 0.9;
        kP(c, [-6, -24, 0, -25.5, 6, -24, 7, -15, 5.4 + hem(0), -10.6, 3.6, -13, 2 + hem(1), -10, 0, -12.6, -2 + hem(2), -9.8, -4, -12.8, -6 + hem(3), -10.4, -7, -15], cloth, { sd: 1.8, hi: [-3, -21, 1.8, 2.6] });
        if (!fr) kLine(c, [-1, -22, 1, -18, -0.6, -15], CK.ow * 0.45);
        // two arms that reach: raised over the head on the wind-up, then both claws come down at the camera
        const claw = (s) => {
          const up = A * 15, dn = B * 9, hx = s * (6.8 + A * 3 - B * 2.4 + (hurt ? 5 : 0)) + (fr ? 0 : s * 1), hy = (fr ? -14.5 : -12.6) + s * sw * 2.2 + cs * 0.6 - up * 1.3 + dn * (fr ? 0.5 : -0.9) - (hurt ? 9 : 0), ex = s * (8.4 + A * 2.4), ey = (-22 + hy) / 2 + 1.6 - A * 1.4, k = 1 + B * (fr ? 0.5 : -0.1);
          kL(c, s * 5.4, -22.5, ex, ey, 1.9, 1.7, skin, { sd: 0.8 }); kL(c, ex, ey, hx, hy, 1.7, 1.6 * k, skin, { sd: 0.8 });
          kB(c, [hx - 2.6 * k, hy - 1 * k, hx, hy - 2.4 * k, hx + 2.6 * k, hy - 1 * k, hx + 2 * k, hy + 2.6 * k, hx - 2 * k, hy + 2.6 * k], skin, { sd: 0.9, ink: 1.6 });
          const m = A > 0.5 ? -1 : 1; for (const q of [-1.2, 0, 1.2]) kLine(c, [hx + q * k, hy + m * 1.8 * k, hx + q * k * 1.3, hy + m * 3.8 * k], CK.ow * 0.42, true);
        };
        if (!fr || A > 0) { claw(-1); claw(1); }
        const hy = -30 + B * 1.4 - (hurt ? 1.6 : 0), hx = 0.6 + cs * 1 + (hurt ? 2 : 0), rl = cs * 0.09 + (hurt ? 0.3 : 0) - A * 0.14;
        c.save(); c.translate(hx, hy + 5); c.rotate(rl); c.translate(0, -5);
        kC(c, 0, 0, 6.4, skin, { sd: 1.6, hi: [-2.6, -3, 1.8, 1.3] });
        if (fr) {
          kEye(c, -3, -0.6, 2.1, TEALC, 0.2, 0.3); kEye(c, 2.2, -0.2, 1.6, TEALC, -0.2, 0.3); kBrow(c, 0.6, -3.6, 4, -2.6, CK.ow * 0.6);
          const m = B > 0 ? 2.6 : A > 0 ? 1.9 : 1.2; if (m > 1.3) kE(c, -0.2, 3.6, 2.1, m, '#5A2030', { sd: 0, ink: CK.ow * 0.4 }); kE(c, -0.2, 3.4 + (m > 1.3 ? m * 0.5 : 0), 1.5, 1, '#FFD54A', { sd: 0, ink: CK.ow * 0.4 });
          kP(c, [-6.6, -1, -5.6, -6.4, -0.6, -7.6, 4.8, -6, 6 - cs * 0.6, -1.4, 3.4, -4.6, 0.4, -4.4, -3.6 - cs * 0.6, -3.8], '#4A4038', { sd: 0 });
        } else kP(c, [-7.2, 2, -6.6, -5.6, -0.6, -7.6, 5.4, -5.6, 6.4, 2, 3.4 - cs, 4.8, 1.4 - cs, 2.4, -1.6 - cs, 5, -4.6 - cs, 2.6], '#4A4038', { sd: 1.2 });
        c.restore();
        if (fr && !(A > 0)) { claw(-1); claw(1); }
      } },
    },
    // he falls onto the good leg, hauls the other after him and lolls over it
    rig(Q, put) {
      const g = Q.g, k = Q.am, w = Q.st === 'tele' ? Q.u : 0, a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0, d = Q.fr ? 1 : -1;
      put('legs', Q.still ? 'stand' : 'mv', Q.still ? 0 : Q.f8, 0, 0);
      bodyF(Q, put, 'top', (g.sw * 1.5) * k, (0.8 - g.bob * 1.6 + (g.sw < 0 ? -g.sw * 1.2 : 0)) * k + w * 1.2 + a * 2, (g.sw * 0.11 + 0.02) * k - w * 0.1 * d + a * 0.1 * d, 1 + a * 0.05, 1 + a * 0.02);
    },
  });
  // ------------------------------------------------------------------ harpy (flyer: origin at the body centre)
  const FLYBODY = { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 };
  // the body of a flyer: thrown up by the downstroke, sinking on the up; it banks into a turn, pulls its head back before a dive and tips over into it
  function flyRig(o) {
    return (Q, put) => {
      const up = Math.cos(Q.w * TAU - 3.4), k = Q.am, s = Q.s, dive = Q.st === 'atk' && s.anim === 'dive', a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0, w = Q.st === 'tele' ? Q.u : 0, tilt = clamp((+s.bank || 0), -1, 1) * 0.3;
      Q.fold = dive ? clamp(Q.u * 6, 0.01, 1) * (Q.u > 0.86 ? 0.5 : 1) : 0;
      const by = (dive ? 0 : up * (o.heave || 2.4) * k) - w * 2.6 + (dive ? 0 : a * 2.4), r = tilt + Math.sin(Q.w * TAU * 0.5 + Q.ph0 * 9) * 0.03 * k;
      if (Q.lv && (r || by)) { const c = PUT.ctx; c.rotate(r); c.translate(0, by); }
      wings(Q, put, o.wx, o.wy + (o.wb || 0) * up * k);
      const b = Q.st === 'mv' || Q.st === 'stand' ? 'mv' : Q.st === 'slack' ? 'hurt' : Q.st, f = b === 'mv' ? (Q.w8 >> 1) : b === 'tele' ? Q.f3 : b === 'atk' ? (dive ? (Q.u < 0.12 ? 0 : Q.u < 0.72 ? 1 : 2) : Q.f3) : 0;
      put('body', b, f, 0, -up * 0.8 * k, 0, 1 + a * 0.06, 1 + a * 0.03 - (b === 'mv' ? up * 0.02 * k : 0));
    };
  }
  defRig('harpy', {
    box: [-38, -36, 38, 26], head: [0, -14], shR: 11, flyer: true, beat: 2.1,
    rig: flyRig({ wx: 3, wy: -6 }),
    lay: {
      wing: { wing: true, box: [-5, -32, 38, 32], states: { mv: 11 }, draw(c, fr, st, f) { kWingE(c, f, 15, 13, 12.5, fr ? '#6A5A8C' : '#4E406E', '#2E2448', { n: 4, m: 3 }); } },
      body: { box: [-13, -28, 13, 24], states: FLYBODY, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.6, sw = Math.sin(p), cs = Math.cos(p), t = st === 'tele' ? [0.4, 0.8, 1][f] : 0, dv = st === 'atk' ? f : -1, hurt = st === 'hurt';
        // legs: they trail and kick with the beat, are drawn up on the wind-up and swing out, claws wide, at the end of the dive
        const leg = (s) => {
          const L = dv === 2 ? 1 : 0, x = s * (3.4 + L * 3 + (hurt ? 2 : 0)), y = dv === 2 ? 14 : dv === 1 ? 7 : dv === 0 ? 8 : 9.4 + s * sw * 1.6 - t * 4 + (hurt ? 2 : 0), kx = s * (4.4 + t * 1.6 + L * 1.6), ky = 4.6 - t * 0.6;
          kL(c, s * 2.4, 1, kx, ky, 1.5, 1.1, '#D9B44A', { sd: 0 }); kL(c, kx, ky, x, y, 1.1, 0.9 + L * 0.4, '#D9B44A', { sd: 0 });
          const cl = 2.4 + L * 2.6, op = 1.6 + L * 1.6; for (const d of [-1, 0, 1]) kLine(c, [x, y, x + d * op, y + cl * (d ? 0.8 : 1)], CK.ow * (0.55 + L * 0.25), true);
        };
        if (dv !== 2) { leg(-1); leg(1); }
        kP(c, [-4, 3, -3 + sw * 0.6, 10 + cs, 0 + sw, 8, 3 + sw * 0.6, 10 - cs, 4, 3], fr ? '#4E406E' : '#4E406E', { sd: 0 });
        kB(c, [-5.4, -8, 0, -11, 5.4, -8, 5, 2, 0, 6.6, -5, 2], fr ? '#B6AFC4' : '#8C8794', { sd: 1.6, hi: [-2, -5, 1.5, 2.4] });
        if (fr && !CK.far) { kLine(c, [-2.4, -2, 0, -0.6, 2.4, -2], CK.ow * 0.35); kLine(c, [-2, 1.4, 0, 2.8, 2, 1.4], CK.ow * 0.35); }
        if (dv === 2) { leg(-1); leg(1); }
        const hy = -14 - t * 2.4 + (dv >= 0 ? 3 : 0) - (hurt ? 2 : 0), hx = hurt ? 2 : 0, w = (i) => Math.sin(p + i * 1.4) * 1.3, st2 = dv >= 0 ? 4 : 0;
        kB(c, [hx - 8.6, hy + 3, hx - 9 + w(0), hy - 4 - st2, hx - 4 + w(1), hy - 9.6 - st2, hx + 3 + w(2), hy - 10 - st2, hx + 8.8 + w(3), hy - 5 - st2, hx + 8.4, hy + 4, hx + 5, hy + 1, hx + w(1) * 0.6, hy + 6.4, hx - 5, hy + 1], '#2A2236', { sd: 1.2 });
        if (fr) {
          kC(c, hx, hy, 5.4, '#E8B9A0', { sd: 1.2, hi: [hx - 2, hy - 2.4, 1.4, 1] });
          kEye(c, hx - 2.1, hy - 0.4, 1.9, TEALC, 0, 0.3); kEye(c, hx + 2.1, hy - 0.4, 1.9, TEALC, 0, 0.3); kBrow(c, hx - 4, hy - 3.6, hx - 0.8, hy - 2.4); kBrow(c, hx + 4, hy - 3.6, hx + 0.8, hy - 2.4);
          if (!CK.far) { const m = dv >= 0 || hurt ? 2.2 : t * 1.4; if (m > 0.3) { c.fillStyle = '#5A2030'; c.beginPath(); ell(c, hx, hy + 3.1, 1.7, 0.5 + m * 0.7); c.fill(); cink(c, CK.ow * 0.35); } else { c.beginPath(); c.moveTo(hx - 1.8, hy + 3); c.quadraticCurveTo(hx, hy + 2.2, hx + 1.8, hy + 3); cink(c, CK.ow * 0.45); } }
        }
      } },
    },
  });
  // ------------------------------------------------------------------ four legs seen end-on: a bound in eight drawings
  /* ANIM P3, B4, B8. A gallop from in front (or behind): the forelegs reach, strike the ground one after the other and fold; the hind legs swing in under the
   * belly outside them half a stride later; the chest sinks on the forelegs and flies up when all four are gathered. q8 gives lifts and reaches: f0, f1 forelegs, h0, h1 hind. */
  const Q8 = { f0: 0, f1: 0, h0: 0, h1: 0, zf0: 0, zf1: 0, zh0: 0, zh1: 0, up: 0, pitch: 0, p: 0 };
  function q8(ph) {
    const o = Q8, L = (q, k) => { const r = legAt(q, 0.62, LG); o[k] = r.l; o['z' + k] = r.z; };
    L(ph, 'f0'); L(ph + 0.13, 'f1'); L(ph + 0.52, 'h0'); L(ph + 0.63, 'h1'); o.p = ph * TAU; o.up = Math.sin(o.p - 0.35); o.pitch = Math.cos(o.p - 0.35); return o;
  }
  // one such leg: hip (x, y), foot with lift and reach (z > 0 = toward the camera), knee pushed out and up; w thickness, foot 'hoof' or 'paw'
  function leg8(c, x, y, len, w, l, z, col, foot, footCol, out, fx0) {
    const fy = -l * len * 0.52 + z * 1.9, k = 1 + z * 0.14, fx = x + (fx0 || 0), kx = lerp(x, fx, 0.5) + out * (1 + l * 2.2), ky = lerp(y, fy, 0.48) - l * len * 0.1;
    kT(c, [x, y, kx, ky, fx, fy - (foot === 'hoof' ? w * 0.5 : 0)], [w * 1.12, w * 0.9 * k, w * 0.72 * k], col, { sd: w * 0.6, sx: 1 });
    if (foot === 'hoof') { const v = w * k; kP(c, [fx - v * 0.8, fy - v * 1.1, fx + v * 0.8, fy - v * 1.1, fx + v * 1.05, fy + v * 0.2, fx - v * 1.05, fy + v * 0.2], footCol, { sd: 0 }); if (l > 0.55 && z < 0.3) kLine(c, [fx - v * 0.6, fy - v * 0.1, fx + v * 0.6, fy - v * 0.1], CK.ow * 0.3); }
    else { kE(c, fx, fy - w * 0.25, w * 1.2 * k, w * 0.72 * k, footCol || col, { sd: 0 }); if (!CK.far) for (const d of [-0.45, 0.45]) kLine(c, [fx + d * w * k, fy - w * 0.2, fx + d * w * k, fy + w * 0.35 * k], CK.ow * 0.3); }
  }
  // a horse's rig: legs and trunk in eight drawings, the head a piece of its own that nods against the stride, is tucked before the charge and carried low in it
  function horseRig(o) {
    return (Q, put) => {
      const g = q8(Q.ph), k = Q.am, st = Q.st, ch = st === 'charge' || st === 'atk', t = st === 'tele' ? Q.u : 0, fr = Q.fr, stand = Q.still || st === 'stand', b = stand ? Math.sin(Q.t * 2.1 + Q.ph0 * 8) * 0.5 : 0;
      const B = t || st === 'tele' ? 'tele' : stand ? 'stand' : 'mv', bf = B === 'tele' ? [0, 1, 2, 1][Math.floor(Q.t * 7) & 3] : B === 'stand' ? 0 : Q.f8;
      const up = stand || B === 'tele' ? b : g.up, hy = (stand || B === 'tele' ? b * 0.7 : -g.pitch * 1.8) * k + (ch ? 7 + Math.sin(g.p * 2) * 0.6 : 0) + (t ? 4 + t * 3 + Math.sin(Q.t * 9) * 0.7 * k : 0);
      const hr = (stand ? Math.sin(Q.t * 0.9 + Q.ph0 * 5) * 0.06 : g.f0 * 0.04 - g.f1 * 0.04) * k + (t ? Math.sin(Q.t * 4.6) * 0.1 * k : 0) + (st === 'hurt' ? 0.22 : 0), hs = ch ? 1.06 : 1;
      const H = () => put('head', ch ? 'low' : st === 'hurt' ? 'toss' : t > 0.3 ? 'low' : 'calm', stand ? 0 : (Q.f8 >> 1) & 1, 0, hy - up * (o.bob || 1.8) * (B === 'mv' ? 1 : 0.3) * k, hr, hs, hs);
      if (!fr) H();
      put('body', B, bf, 0, (B === 'mv' ? 0 : b * 0.4), 0);
      if (fr) H();
    };
  }
  // ------------------------------------------------------------------ monokeros: the unicorn charger
  defRig('monokeros', {
    box: [-24, -78, 24, 5], head: [0, -60], shR: 22, hz: 1.7, stride: 150, hz1: 1.9, fastAtk: true, alias: { paw: 'tele', aim: 'tele', ram: 'charge' },
    states: { mv: 4, charge: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, rig: horseRig({ bob: 1.8 }),
    lay: {
      body: { box: [-18, -52, 18, 5], states: { mv: 8, stand: 1, tele: 3 }, draw(c, fr, st, f, n) {
        const g = q8(st === 'mv' ? f / n : 0), mv = st === 'mv', coat = '#EDE6FA', dk = cdark(coat, 0.12), mane = '#9A7ADB', hoofC = '#3A2E48', by = -30 - (mv ? g.up * 1.8 : 0), rx = 11.5 - (mv ? g.pitch * 0.5 : 0), ry = 12 + (mv ? g.pitch * 0.6 : 0);
        // pawing: the near foreleg lifted, dragged back, lifted
        const paw = st === 'tele' ? [[1, 0.6], [0.45, 1], [0.05, -0.9]][f] : null, d = fr ? 1 : -1;
        const fore = (s) => leg8(c, s * 6.6, by + 6, 25, 2.9, mv ? (s < 0 ? g.f0 : g.f1) : paw && s < 0 ? paw[0] : 0, (mv ? (s < 0 ? g.zf0 : g.zf1) : paw && s < 0 ? paw[1] : 0.3) * d, fr ? coat : dk, 'hoof', hoofC, s, s * 0.6);
        const hind = (s) => leg8(c, s * 6, by + 5, 25, fr ? 2.4 : 3.1, mv ? (s < 0 ? g.h0 : g.h1) * 0.9 : 0, (mv ? (s < 0 ? g.zh0 : g.zh1) : -0.4) * d, fr ? dk : coat, 'hoof', hoofC, s, s * (mv ? 2.6 + g.pitch : 2));
        if (fr) {
          hind(-1); hind(1); kE(c, 0, by, rx, ry, coat, { sd: 2.6, hi: [-4, by - 5, 3, 2.4] }); fore(-1); fore(1);
        } else {
          fore(-1); fore(1);
          kB(c, [-rx - 0.5, by - 1, -8, by - 11, 0, by - 9, 8, by - 11, rx + 0.5, by - 1, 9, by + 10, 0, by + 8, -9, by + 10], coat, { sd: 2.6, hi: [-6, by - 6, 2.6, 2] }); kLine(c, [0, by - 6, 0, by + 7], CK.ow * 0.5); hind(-1); hind(1);
          const a = mv ? g.p : f * 1.6, tw = Math.sin(a - 0.6) * 3.4, t2 = Math.sin(a - 1.6) * 4, ft = mv ? g.up * 2.4 : 0; kT(c, [0, by - 8, tw * 0.6, by - 2 - ft, t2, by + 7 - ft, t2 * 1.3 - tw * 0.4, by + 14 - ft * 1.4], [2.6, 3.4, 3, 1.4], mane, { sd: 1, sx: 1 });
        }
      } },
      head: { box: [-10, -76, 10, -28], piv: [0, -36], states: { calm: 2, low: 2, toss: 1 }, draw(c, fr, st, f) {
        const coat = '#EDE6FA', mane = '#9A7ADB', low = st === 'low', toss = st === 'toss', w = f ? 1.4 : -1.4;
        if (fr) {
          const hy = -47;
          kB(c, [-5.5, hy - 6, 0, hy - 9, 5.5, hy - 6, 6, hy + 6, 0, hy + 14, -6, hy + 6], coat, { sd: 2, hi: [-2.6, hy - 3, 1.6, 2.6] }); kE(c, 0, hy + 10, 4.6, 3.6, '#F7CFE4', { sd: 0.8 });
          if (toss) kE(c, 0, hy + 12.4, 2.6, 1.6, '#7A3050', { sd: 0, ink: CK.ow * 0.4 });
          if (!CK.far) { c.fillStyle = ct().ink; c.beginPath(); circ(c, -1.6, hy + 10.4, low ? 1.1 : 0.8); circ(c, 1.6, hy + 10.4, low ? 1.1 : 0.8); c.fill(); }
          for (const s of [-1, 1]) kP(c, low || toss ? [s * 3.6, hy - 5.4, s * 9.4, hy - 8.4, s * 6.2, hy - 2.6] : [s * 3.4, hy - 6.4, s * 6.4, hy - 13 + (f && s > 0 ? 1 : 0), s * 6.6, hy - 5.4], coat, { sd: 0 });
          kEye(c, -3.2, hy + 0.6, 2.2, TEALC, 0.3, 0.2); kEye(c, 3.2, hy + 0.6, 2.2, TEALC, -0.3, 0.2); kBrow(c, -5.2, hy - 2.6, -1.2, hy - 1.2); kBrow(c, 5.2, hy - 2.6, 1.2, hy - 1.2);
          const hl = low ? 10 : 15; // the horn: long, spiralled, aimed at the camera when charging
          kP(c, [-2.4, hy - 7.5, 0, hy - 7.5 - hl, 2.4, hy - 7.5], TEALC, { sd: 0.8, ink: CK.ow * 0.62 }); if (!CK.far) for (let i = 1; i < 4; i++) kLine(c, [-1.9 * (1 - i / 4), hy - 7.5 - hl * i / 4 + 1, 1.9 * (1 - i / 4), hy - 7.5 - hl * i / 4 - 0.6], CK.ow * 0.35);
          kB(c, [-3.2, hy - 7, -1.6 + w, hy - 11.6, 3.2, hy - 7, 1.8 - w * 0.6, hy - 2.6, -1.6 - w * 0.4, hy - 3.4], mane, { sd: 1 });
        } else {
          const hy = -48;
          kE(c, 0, hy, 5, 5.6, coat, { sd: 1.2 }); for (const s of [-1, 1]) kP(c, [s * 1.8, hy - 4, s * (low ? 7 : 4.6), hy - (low ? 7 : 10), s * 5.2, hy - 2.6], coat, { sd: 0 });
          kP(c, [-2, hy - 6, 0, hy - (low ? 14 : 18), 2, hy - 6], TEALC, { sd: 0, ink: CK.ow * 0.62 }); kB(c, [-3.6, hy - 4, 3.6, hy - 4, 4.4 + w * 0.7, hy + 9, w, hy + 11, -4.4 + w * 0.7, hy + 9], mane, { sd: 1 });
        }
      } },
    },
  });
  // ------------------------------------------------------------------ centaur raider: an undead centaur archer
  defRig('centaur', {
    box: [-24, -74, 24, 5], head: [0, -60], shR: 19, hz: 1.7, stride: 130, hz1: 1.9, alias: { aim: 'tele', shoot: 'atk', dodge: 'hurt' },
    lay: {
      body: { box: [-16, -44, 16, 5], states: { mv: 8, stand: 1 }, draw(c, fr, st, f, n) {
        const g = q8(st === 'mv' ? f / n : 0), mv = st === 'mv', horse = '#B0805A', dk = cdark(horse, 0.12), hoofC = '#3A2A20', by = -24 - (mv ? g.up * 1.7 : 0), d = fr ? 1 : -1, rx = 10.5 - (mv ? g.pitch * 0.5 : 0);
        const fore = (s) => leg8(c, s * 6.2, by + 5, 20, 2.7, mv ? (s < 0 ? g.f0 : g.f1) : 0, (mv ? (s < 0 ? g.zf0 : g.zf1) : 0.3) * d, fr ? horse : dk, 'hoof', hoofC, s, s * 0.6), hind = (s) => leg8(c, s * 5.5, by + 4, 20, fr ? 2.3 : 2.9, mv ? (s < 0 ? g.h0 : g.h1) * 0.9 : 0, (mv ? (s < 0 ? g.zh0 : g.zh1) : -0.4) * d, fr ? dk : horse, 'hoof', hoofC, s, s * (mv ? 2.4 + g.pitch : 1.8));
        if (fr) { hind(-1); hind(1); kE(c, 0, by, rx, 10 + (mv ? g.pitch * 0.5 : 0), horse, { sd: 2.4, hi: [-4, by - 4, 2.6, 2] }); fore(-1); fore(1); } else {
          fore(-1); fore(1); kB(c, [-rx - 0.5, by, -8, by - 9, 0, by - 8, 8, by - 9, rx + 0.5, by, 8, by + 9, 0, by + 7, -8, by + 9], horse, { sd: 2.4, hi: [-5.5, by - 5, 2.4, 1.8] }); kLine(c, [0, by - 4, 0, by + 6], CK.ow * 0.5); hind(-1); hind(1);
          const a = mv ? g.p : 0, tw = Math.sin(a - 0.6) * 3, t2 = Math.sin(a - 1.6) * 3.6, ft = mv ? g.up * 2 : 0; kT(c, [0, by - 7, tw * 0.6, by - 1 - ft, t2, by + 7 - ft, t2 * 1.3 - tw * 0.4, by + 12 - ft * 1.4], [2.2, 3, 2.6, 1.2], '#3A2A20', { sd: 0.8 });
        }
      } },
      top: { box: [-21, -72, 21, -26], piv: [0, -33], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.6, sw = st === 'mv' ? Math.sin(p) : 0, cs = Math.cos(p), skin = '#A6C48C', cuir = '#8A6A44', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt', d = fr ? 1 : -1;
        c.save(); c.translate(0, -33); const tw = (t >= 0 ? (t + 1) * 0.6 : a >= 0 ? 0.6 : 0) * d;
        if (!fr) { kP(c, [3.4, -21, 7.4, -19, 4.6, -4, 0.8, -6], '#7A4A2A', { sd: 1 }); for (let i = 0; i < 3; i++) kL(c, 4 + i * 1.3, -20.6 + i * 0.6, 5.4 + i * 1.6, -25 + i * 0.3, 0.5, 0.5, '#E8453C', { sd: 0, ink: CK.ow * 0.4 }); }
        kB(c, [-6.4 + tw, -16, tw, -18, 6.4 + tw, -16, 5.2, -2, 0, 0, -5.2, -2], fr ? cuir : skin, { sd: 1.6, hi: [-2.6 + tw, -14, 1.6, 2.2] });
        if (fr) { kLine(c, [-4.6, -9, 4.6, -9], CK.ow * 0.4); kLine(c, [tw, -16, 0, -2], CK.ow * 0.4); } else kL(c, -4, -15, 5, -3, 0.9, 0.9, '#7A4A2A', { sd: 0, ink: CK.ow * 0.4 });
        // bow arm out to the side; the other hand fetches an arrow, draws to the cheek in three steps, lets go and flies back open
        const up = t >= 0 ? [1, 2, 2.4][t] : a >= 0 ? [2.4, 2, 1][a] : 0, bx = -d * (hurt ? 13 : 11.4), byy = -14 - up + (st === 'mv' ? sw * 1.4 : 0) - (hurt ? 6 : 0);
        const S = t >= 0 ? [[3, -15], [-0.6, -16.4], [4.6, -17.6]][t] : a >= 0 ? [[10, -20], [13, -17], [11, -12]][a] : hurt ? [12, -20] : [7.4 + cs * 0.4, -10.4 - sw * 2.6], hx = d * S[0], hy2 = S[1], strung = t >= 1;
        const bend = strung ? 1.5 * t : a === 0 ? -1.4 : 0;   // the bow bends as it is drawn, springs past straight when the string goes
        kL(c, -d * 5 + tw, -15, (bx - d * 5) / 2, byy + 1.4, 1.6, 1.5, skin, { sd: 0 }); kL(c, (bx - d * 5) / 2, byy + 1.4, bx, byy, 1.5, 1.3, skin, { sd: 0 });
        const y0 = byy - 12 + bend, y1 = byy + 12 - bend, tip = d * bend * 1.2; c.beginPath(); c.moveTo(bx + tip, y0); c.quadraticCurveTo(bx - d * (4 + bend), byy - 6, bx - d * 1.4, byy); c.quadraticCurveTo(bx - d * (4 + bend), byy + 6, bx + tip, y1); cink(c, CK.ow * 0.95); c.strokeStyle = '#8A5A2E'; c.lineWidth = CK.ow * 0.45; c.stroke();
        const nx = strung ? hx : bx + tip + (a === 0 ? -d * 1.2 : 0), ny = strung ? hy2 : byy; c.beginPath(); c.moveTo(bx + tip, y0); c.lineTo(nx, ny); c.lineTo(bx + tip, y1); c.lineWidth = 0.6; c.strokeStyle = ct().ink; c.stroke();
        if (t >= 1) { kL(c, hx, hy2, bx - d * 3, byy, 0.6, 0.6, '#E8D8B0', { sd: 0, ink: CK.ow * 0.35 }); kP(c, [bx - d * 3, byy - 2, bx - d * 8, byy + 0.2, bx - d * 3, byy + 2], '#C9CED6', { sd: 0, ink: CK.ow * 0.45 }); }
        const hy = -23 - (t >= 0 ? 0.3 * t : 0) - (hurt ? 1.4 : 0), x0 = hurt ? d * 2 : t >= 1 ? -d * 0.8 : 0;
        const armR = () => { const ex = d * (Math.abs(hx) * 0.3 + 8.4), ey = (-15 + hy2) / 2 + (hy2 < -14 ? 0.6 : 2); kL(c, d * 5 + tw, -15, ex, ey, 1.6, 1.5, skin, { sd: 0 }); kL(c, ex, ey, hx, hy2, 1.5, 1.4, skin, { sd: 0 }); kC(c, hx, hy2, 1.7, skin, { sd: 0 }); };
        if (!fr) armR();
        kC(c, x0, hy, 5.4, skin, { sd: 1.4, hi: [x0 - 2, hy - 2.4, 1.4, 1] });
        if (fr) {
          kB(c, [x0 - 4.6, hy + 1.6, x0 + 4.6, hy + 1.6, x0 + 3 + sw * 0.6, hy + 7.4, x0 + sw, hy + 9 - cs * 0.6, x0 - 3 + sw * 0.6, hy + 7.4], '#2A2026', { sd: 0 });
          if (t === 2) { kLine(c, [x0 - 3.4, hy - 1, x0 - 0.8, hy - 0.8], CK.ow * 0.6); kEye(c, x0 + 2, hy - 1, 1.8, TEALC, -0.4, 0.2); } else { kEye(c, x0 - 2, hy - 1, 1.8, TEALC, 0, 0.2); kEye(c, x0 + 2, hy - 1, 1.8, TEALC, 0, 0.2); }
          kBrow(c, x0 - 3.8, hy - 3.6, x0 - 0.6, hy - 2.6); kBrow(c, x0 + 3.8, hy - 3.6, x0 + 0.6, hy - 2.6); kP(c, [x0 - 5.6, hy - 2, x0 - 4, hy - 6.6, x0, hy - 5.4, x0 + 4, hy - 6.6, x0 + 5.6, hy - 2, x0, hy - 4], '#2A2026', { sd: 0 });
        } else kB(c, [x0 - 5.6, hy + 2, x0 - 5, hy - 5, x0, hy - 6.4, x0 + 5, hy - 5, x0 + 5.6, hy + 2, x0 + sw, hy + 4.6], '#2A2026', { sd: 1 });
        if (!CK.far) for (let i = -2; i <= 2; i++) kE(c, x0 + i * 2.3, hy - 4.6 - (2 - Math.abs(i)) * 0.5, 1.1, 0.7, BRONZE, { sd: 0, ink: CK.ow * 0.35 }, i * 0.4);   // a laurel of bronze leaves
        if (fr) armR();
        c.restore();
      } },
    },
    rig(Q, put) {
      const g = q8(Q.ph), k = Q.am, d = Q.fr ? 1 : -1, a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI) : 0, b = Q.still ? Math.sin(Q.t * 2.1 + Q.ph0 * 8) * 0.5 : 0, hu = Q.st === 'hurt' ? 1 : 0, aim = Q.st === 'tele' || Q.st === 'atk' ? 0.45 : 1;
      put('body', Q.still ? 'stand' : 'mv', Q.still ? 0 : Q.f8, 0, 0, hu * 0.05 * d);
      bodyF(Q, put, 'top', 0, Q.still ? b : -(g.up * 1.7 + g.pitch * 0.8 * aim) * k, ((g.f0 - g.f1) * 0.05 * aim) * k - (Q.st === 'tele' ? Q.u * 0.05 : 0) * d + a * 0.07 * d - hu * 0.12 * d, 1, 1);   // his back takes the gallop, so that the aim stays still
    },
  });
  // ------------------------------------------------------------------ hellhound
  // a hound's rig: the bound in eight drawings, crouch and leap of their own, the head on a neck that reaches and gives
  function houndRig(o) {
    return (Q, put) => {
      const g = q8(Q.ph), k = Q.am, st = Q.st, t = st === 'tele' ? Q.u : 0, at = st === 'atk', fr = Q.fr, d = fr ? 1 : -1, stand = Q.still && !t && !at, j = at ? Math.sin(clamp(Q.u, 0, 1) * Math.PI) : 0;
      const B = st === 'tele' ? 'tele' : at ? 'atk' : stand ? 'stand' : 'mv', bf = B === 'mv' ? Q.f8 : B === 'stand' ? 0 : Q.f3, up = B === 'mv' ? g.up * 2.2 : stand ? Math.sin(Q.t * 3 + Q.ph0 * 7) * 0.5 : 0;
      const y = -j * 3, wag = st === 'tele' ? Math.sin(Q.t * 30) * 0.25 * t * k : 0;
      const H = () => put('head', at || st === 'hurt' ? 'open' : st === 'tele' ? 'low' : 'calm', at ? (Q.f3 === 2 ? 1 : 0) : (Q.w8 >> 2) & 1, wag, y - (B === 'mv' ? (up + g.pitch * 1.5) * k : up) + (st === 'tele' ? 2 + t * 4.4 : 0) - (at ? [5, 8, 4][Q.f3] : 0) + (at && fr ? 1.6 : 0), (B === 'mv' ? (g.f0 - g.f1) * 0.06 * k : 0) + (st === 'hurt' ? 0.3 : 0), at && fr ? 1.08 : 1);
      if (!fr) H();
      put('body', B, bf, wag, y, 0);
      if (fr) H();
    };
  }
  const HOUND = { mv: 8, stand: 1, tele: 3, atk: 3 };
  // trunk height, lifts and reaches of one drawing of a hound: the bound, the crouch, the leap (forelegs thrown up at the camera, hind legs streaming)
  function houndPose(st, f, n, d) {
    const g = q8(st === 'mv' ? f / n : 0), P = { by: -15, f0: 0, f1: 0, h0: 0, h1: 0, zf0: 0.3 * d, zf1: 0.3 * d, zh0: -0.3 * d, zh1: -0.3 * d, sq: 1, sp: 0, g };
    if (st === 'mv') { P.by = -15 - g.up * 2.2; for (const k of ['f0', 'f1', 'h0', 'h1']) { P[k] = g[k]; P['z' + k] = g['z' + k] * d; } P.sq = 1 + g.pitch * 0.07; P.sp = 1.6 + g.pitch * 1.2; }
    else if (st === 'tele') { const u = [0.5, 0.85, 1][f]; P.by = -15 + u * 4.6; P.sq = 1 - u * 0.16; P.sp = u * 1.8; }
    else if (st === 'atk') { P.by = [-20, -23, -19][f]; P.f0 = [1, 1.35, 0.7][f]; P.f1 = [0.7, 1.25, 0.9][f]; P.zf0 = P.zf1 = [0.6, 1, 0.8][f] * d; P.h0 = [0, 0.9, 0.9][f]; P.h1 = [0.2, 0.8, 1][f]; P.zh0 = P.zh1 = -1 * d; P.sq = [1.1, 1.06, 0.98][f]; P.sp = [0.6, 2.2, 1.6][f]; }
    return P;
  }
  defRig('hellhound', {
    box: [-18, -46, 18, 5], head: [0, -28], shR: 14, hz: 2.05, stride: 120, hz0: 1.2, hz1: 2.25, alias: { crouch: 'tele', lunge: 'atk', pounce: 'atk', leap: 'atk' }, rig: houndRig({}),
    lay: {
      body: { box: [-13, -46, 13, 5], states: HOUND, draw(c, fr, st, f, n) {
        const P = houndPose(st, f, n, fr ? 1 : -1), by = P.by, fur = '#4A3A66', dark = '#2E2444', L = 12;
        const fore = (s) => leg8(c, s * 5.6, by + 3, L, 2.4, s < 0 ? P.f0 : P.f1, s < 0 ? P.zf0 : P.zf1, fr ? fur : dark, 'paw', fr ? fur : dark, s, s * P.sp * 0.5), hind = (s) => leg8(c, s * 5, by + 3, L, fr ? 2 : 2.6, s < 0 ? P.h0 : P.h1, s < 0 ? P.zh0 : P.zh1, fr ? dark : fur, 'paw', fr ? dark : fur, s, s * P.sp);
        if (fr) { hind(-1); hind(1); kE(c, 0, by, 8.4 / P.sq, 7 * P.sq, fur, { sd: 2, hi: [-3, by - 3, 2, 1.4] }); fore(-1); fore(1); } else {
          fore(-1); fore(1); const q = P.sq; kB(c, [-8.6 / q, by, -6, by - 6.6 * q, 0, by - 5.6 * q, 6, by - 6.6 * q, 8.6 / q, by, 6, by + 6 * q, -6, by + 6 * q], fur, { sd: 2, hi: [-4, by - 3.6, 1.8, 1.2] }); hind(-1); hind(1);
          // the tail ends in a teal flame
          const a = st === 'mv' ? P.g.p : f * 1.7, tw = Math.sin(a - 0.5) * 3, t2 = Math.sin(a - 1.5) * 3.6, h = st === 'atk' ? -5 : 0; kT(c, [0, by - 4, tw, by - 9 - h * 0.4, t2, by - 14 - h], [1.6, 1.4, 1.2], fur, { sd: 0 }); kB(c, [t2 - 2.4, by - 13 - h, t2 + tw * 0.4, by - 20 - Math.abs(tw) - h, t2 + 2.4, by - 13 - h, t2, by - 11 - h], TEALC, { sd: 0 });
        }
      } },
      head: { box: [-10, -38, 10, -11], piv: [0, -19], states: { calm: 2, low: 1, open: 2 }, draw(c, fr, st, f) {
        const fur = '#4A3A66', dark = '#2E2444', low = st === 'low', op = st === 'open', hy = fr ? -23 : -22;
        if (fr) {
          kE(c, 0, hy + 4.4, 7.6, 1.8, BRONZE, { sd: 0 });
          for (const s of [-1, 1]) kP(c, low || op ? [s * 3.4, hy - 4.6, s * 10, hy - 9, s * 7.2, hy - 1.6] : [s * 3, hy - 5, s * (7.4 + (f ? 0.8 : 0)), hy - 12 + (f ? 1.6 : 0), s * 7, hy - 2.4], dark, { sd: 0 });
          const open = op ? (f ? 3.4 : 5.4) : low ? 1.2 : 2 + f; kB(c, [-4, hy + 1.4, 4, hy + 1.4, 3, hy + 2.6 + open, 0, hy + 3.4 + open, -3, hy + 2.6 + open], MAGC, { sd: 0 });
          kB(c, [-7.4, hy - 2, -4.6, hy - 6.6, 0, hy - 7.4, 4.6, hy - 6.6, 7.4, hy - 2, 4.6, hy + 2.4, 0, hy + 3, -4.6, hy + 2.4], fur, { sd: 1.6, hi: [-3, hy - 4, 1.6, 1] });
          if (!CK.far) { c.fillStyle = '#FFFFFF'; c.beginPath(); for (const s of [-1, 1]) poly(c, [s * 3.8, hy + 2.2, s * 2.2, hy + 2.4, s * 3, hy + 2.2 + (op ? 3.2 : 2.2)]); c.fill(); }
          if (low) { c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 1.4, hy - 2.6); c.lineTo(s * 2.4, hy - 1.4); } cink(c, CK.ow * 0.35); }
          kE(c, 0, hy - 0.6, 2.4, 1.6, dark, { sd: 0 }); kEye(c, -3.4, hy - 3, 1.8, TEALC, 0.2, 0.2); kEye(c, 3.4, hy - 3, 1.8, TEALC, -0.2, 0.2); kBrow(c, -5.4, hy - 5.4, -1.8, hy - 4); kBrow(c, 5.4, hy - 5.4, 1.8, hy - 4);
        } else { kE(c, 0, hy, 5.4, 4.6, fur, { sd: 1 }); for (const s of [-1, 1]) kP(c, [s * 2.4, hy - 3, s * (low || op ? 8 : 6 + f * 0.8), hy - (low || op ? 6.4 : 9 - f), s * 5.6, hy - 0.6], dark, { sd: 0 }); kE(c, 0, hy + 3.4, 5.8, 1.6, BRONZE, { sd: 0 }); }
      } },
    },
  });
  // ------------------------------------------------------------------ gorgon sister (flyer): golden wings, serpent hair
  defRig('gorgon', {
    box: [-38, -40, 38, 34], head: [0, -20], shR: 15, flyer: true, beat: 1.5, rig: flyRig({ wx: 4, wy: -10, heave: 2.8 }),
    alias: { gaze: 'atk', fire: 'atk', stare: 'atk', hover: 'mv', aim: 'tele', open: 'tele', cone: 'tele' },
    lay: {
      wing: { wing: true, box: [-5, -34, 40, 34], states: { mv: 11 }, draw(c, fr, st, f) { kWingE(c, f, 15, 14, 13.5, '#F2B83A', '#C98A1E', { n: 4, m: 3, fw: 1.2 }); } },
      body: { box: [-21, -36, 21, 32], states: FLYBODY, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.8 + f * 0.9, body = '#6FAE5A', scale = '#4E8A44', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt', sw = (i) => Math.sin(p - i * 0.8) * (2 + i * 0.7);
        // serpent tail: a wave runs down the coils
        kT(c, [0, 0, -4 + sw(0), 8, 4 + sw(1), 15, -1 + sw(2), 22, 3 + sw(3), 27 - (a >= 0 ? 3 : 0)], [5, 4.4, 3.4, 2.2, 1], body, { sd: 1.6, sx: 1 });
        if (!CK.far) for (let i = 0; i < 4; i++) { const x = [-2 + sw(0) * 0.5, sw(0.5), sw(1.2) + 1.6, sw(2) * 0.7][i]; kLine(c, [x - 2.2 + i * 0.3, 4 + i * 5, x + 2.2 - i * 0.3, 4 + i * 5], CK.ow * 0.35); }
        // clawed hands: low while she hangs there, lifted beside her face in three steps, thrown open with the gaze
        const H = t >= 0 ? [[10, -9], [12, -16], [10.6, -24]][t] : a >= 0 ? [[14, -26], [17, -20], [14, -13]][a] : hurt ? [15, -20] : [9.6, 0.5], arm = (s) => { const hx = s * H[0], hy = H[1] + (st === 'mv' ? Math.sin(p + s) * 1.3 : 0), ex = s * (H[0] * 0.5 + 5.4), ey = (-10 + hy) / 2 + 2.2; kL(c, s * 5.4, -10, ex, ey, 2, 1.7, body, { sd: 0 }); kL(c, ex, ey, hx, hy, 1.7, 1.5, body, { sd: 0 }); const m = hy < -8 ? -1 : 1; for (const d of [-1, 0, 1]) kLine(c, [hx, hy, hx + d * 2 + s * 0.6, hy + m * 3.8], CK.ow * 0.5, true); kC(c, hx, hy, 1.9, BRONZE, { sd: 0 }); };
        if (!fr) { arm(-1); arm(1); }
        kB(c, [-6, -12, 0, -14, 6, -12, 6.4, -2, 4, 3, -4, 3, -6.4, -2], fr ? body : scale, { sd: 1.6, hi: [-2.6, -9, 1.6, 2.2] }); if (fr) kB(c, [-4, -11, 4, -11, 3, -4, -3, -4], BRONZE, { sd: 0.8 });
        const hy = -20 - (t >= 0 ? t * 0.7 : 0) + (a >= 0 ? 1.4 : 0) - (hurt ? 1.4 : 0), x0 = hurt ? 1.8 : 0, sn = 7;
        // writhing snakes for hair; they stiffen and rise as she opens her eyes, and strike out with the gaze
        for (let i = 0; i < sn; i++) {
          const g = -Math.PI / 2 + (i - (sn - 1) / 2) * (a === 1 ? 0.5 : t >= 0 ? 0.42 - t * 0.03 : 0.42), w = Math.sin(p + i * 1.3) * (t >= 0 ? 0.14 : 0.34), L = (9 + (i % 2) * 2) * (t >= 0 ? 1.06 + t * 0.06 : a === 1 ? 1.3 : 1), x1 = x0 + Math.cos(g + w) * L, y1 = hy + Math.sin(g + w) * L, b = 1.6 * Math.cos(p + i * 1.3);
          kT(c, [x0 + Math.cos(g) * 4, hy + Math.sin(g) * 4, x0 + Math.cos(g) * L * 0.62 + Math.cos(g + 1.6) * b, hy + Math.sin(g) * L * 0.62 + Math.sin(g + 1.6) * b, x1, y1], [1.5, 1.3, 1.1], '#3E7A3A', { sd: 0, ink: CK.ow * 0.55 }); kE(c, x1, y1, 1.8, 1.4, '#3E7A3A', { sd: 0, ink: CK.ow * 0.5 }, g);
        }
        if (fr) {
          kC(c, x0, hy, 5.6, body, { sd: 1.4, hi: [x0 - 2.2, hy - 2.4, 1.4, 1] }); const er = a >= 0 ? [2.3, 2.7, 2.3][a] : t >= 0 ? [1.9, 1.6, 1.4][t] : 2, glow = a >= 0 ? '#FFE45E' : TEALC;
          kEye(c, x0 - 2.3, hy - 0.6, er, glow, 0, 0.2); kEye(c, x0 + 2.3, hy - 0.6, er, glow, 0, 0.2); kBrow(c, x0 - 4.4, hy - 3.8 + (a >= 0 ? -1 : t >= 0 ? 0.5 : 0), x0 - 1, hy - 2.8); kBrow(c, x0 + 4.4, hy - 3.8 + (a >= 0 ? -1 : t >= 0 ? 0.5 : 0), x0 + 1, hy - 2.8);
          if (a >= 0 || hurt) kE(c, x0, hy + 3.4, 1.8, 1.5, '#5A2030', { sd: 0, ink: CK.ow * 0.35 }); for (const s of [-1, 1]) kP(c, [x0 + s * 1.4, hy + 2.6, x0 + s * 2.8, hy + 2.6, x0 + s * 2.6, hy + 5.4], '#FFFFFF', { sd: 0, ink: CK.ow * 0.4 });
          if (a >= 0 && !CK.far) { c.strokeStyle = 'rgba(255,228,94,0.85)'; c.lineWidth = 0.9; c.beginPath(); for (let i = 0; i < 6; i++) { const g = i * TAU / 6 + a * 0.5, r0 = 3 + a * 2.4; c.moveTo(x0 + Math.cos(g) * r0, hy + Math.sin(g) * r0); c.lineTo(x0 + Math.cos(g) * (r0 + 5), hy + Math.sin(g) * (r0 + 5)); } c.stroke(); }   // the petrifying gaze: rays at the camera
        } else kC(c, x0, hy, 5.6, '#3E7A3A', { sd: 1.4 });
        if (fr) { arm(-1); arm(1); }
      } },
    },
  });
  // ------------------------------------------------------------------ pegasos: a dark winged horse with a bone rider
  defRig('pegasos', {
    box: [-46, -62, 46, 34], head: [0, -44], shR: 19, flyer: true, beat: 1.45, hz: 1.45, stride: 200, hz0: 1.2, hz1: 1.7,
    alias: { aim: 'tele', path: 'tele', windup: 'tele', swoop: 'atk', charge: 'atk', throw: 'atk', lance: 'atk' },
    lay: {
      wing: { wing: true, box: [-5, -40, 46, 38], states: { mv: 11 }, draw(c, fr, st, f) { kWingE(c, f, 18, 16.5, 15.5, '#5A4E80', '#F2ECD8', { n: 5, m: 3, arm: 1.15, fw: 1.2 }); } },
      horse: { box: [-14, -28, 14, 32], states: { mv: 8, dive: 1 }, draw(c, fr, st, f, n) {
        const coat = '#4A3E66', dk = '#3A3052', mane = '#F2ECD8', g = q8(f / n), dive = st === 'dive', by = -2;
        // he gallops on the air: forelegs reach and fold, hind legs drive out behind; in the dive all four are tucked
        const leg = (x, y, s, l, z, col, len, w) => { if (dive) { l = 0.9; z = -0.6; } const kx = x + s * (1.6 + l * 2.2), ky = y + len * (0.46 - l * 0.16), fx = x + s * 0.6 + z * s * 0.8, fy = y + len * (1 - l * 0.46) + z * 1.8; kT(c, [x, y, kx, ky, fx, fy], [w, w * 0.84, w * 0.68], col, { sd: 0.8 }); kE(c, fx, fy + 0.6, w * 0.92, w * 0.6, '#2A2030', { sd: 0 }); };
        if (fr) { for (const s of [-1, 1]) leg(s * 5, by + 4, s, s < 0 ? g.h0 : g.h1, s < 0 ? g.zh0 : g.zh1, dk, 19, 2.3); for (const s of [-1, 1]) leg(s * 5.4, by + 5, s, s < 0 ? g.f0 : g.f1, s < 0 ? g.zf0 : g.zf1, coat, 17, 2.7); kE(c, 0, by, 10, 9 + g.pitch * 0.4, coat, { sd: 2.2, hi: [-4, by - 3.6, 2.4, 1.8] }); }
        else {
          for (const s of [-1, 1]) leg(s * 5, by + 4, s, s < 0 ? g.f0 : g.f1, -(s < 0 ? g.zf0 : g.zf1), dk, 15, 2.3); kB(c, [-10, by, -7, by - 8, 0, by - 7, 7, by - 8, 10, by, 7, by + 8, -7, by + 8], coat, { sd: 2.2, hi: [-5, by - 4.4, 2, 1.6] }); kLine(c, [0, by - 4, 0, by + 6], CK.ow * 0.5);
          for (const s of [-1, 1]) leg(s * 6, by + 4, s, s < 0 ? g.h0 : g.h1, -(s < 0 ? g.zh0 : g.zh1), coat, 21, 2.9); const w = Math.sin(g.p - 0.5) * 2.6, w2 = Math.sin(g.p - 1.5) * 3.4; kT(c, [0, by - 5, 1 + w, by + 4, w2, by + 12 - g.up, w2 * 1.3, by + 18 - g.up * 2], [2, 2.8, 2.4, 1.2], mane, { sd: 0.8 });
        }
      } },
      neck: { box: [-9, -27, 9, 5], piv: [0, -7], states: { mv: 2, low: 1 }, draw(c, fr, st, f) {
        const coat = '#4A3E66', mane = '#F2ECD8', w = f ? 1.4 : -1.2, low = st === 'low', by = -2;
        if (fr) { const hy = by - 9; kB(c, [-4.6, hy - 5, 0, hy - 7.6, 4.6, hy - 5, 5, hy + 5, 0, hy + 11, -5, hy + 5], coat, { sd: 1.6, hi: [-2, hy - 3, 1.3, 2] }); kE(c, 0, hy + 8, 3.8, 3, '#6A5A88', { sd: 0 }); if (!CK.far) { c.fillStyle = ct().ink; c.beginPath(); circ(c, -1.3, hy + 8.2, low ? 0.9 : 0.6); circ(c, 1.3, hy + 8.2, low ? 0.9 : 0.6); c.fill(); }
          for (const s of [-1, 1]) kP(c, low ? [s * 2.6, hy - 5, s * 7.4, hy - 7.6, s * 5, hy - 3] : [s * 2.4, hy - 5.4, s * 5, hy - 11, s * 5.4, hy - 4], coat, { sd: 0 }); kB(c, [-2.6, hy - 6, w * 0.8, hy - 10.6, 2.6, hy - 6, w * 0.4, hy - 2], mane, { sd: 0 }); kEye(c, -2.6, hy, 1.8, TEALC, 0.3, 0.2); kEye(c, 2.6, hy, 1.8, TEALC, -0.3, 0.2); }
        else { const hy = by - 12; kE(c, 0, hy, 4.4, 5, coat, { sd: 1 }); for (const s of [-1, 1]) kP(c, [s * 1.6, hy - 3.6, s * (low ? 6 : 4), hy - (low ? 6 : 9), s * 4.4, hy - 2], coat, { sd: 0 }); kB(c, [-2, hy - 4, 2, hy - 4, 2.6 + w, hy + 5, -2.6 + w, hy + 5], mane, { sd: 0.6 }); }
      } },
      rider: { box: [-18, -58, 18, 9], piv: [0, -12], states: { mv: 2, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f) {
        const t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, d = fr ? 1 : -1, ry = fr ? -22 : -16, hurt = st === 'hurt', w = st === 'mv' ? (f ? 0.8 : -0.8) : 0;
        // the lance: carried upright, swung back, levelled; then driven down past the horse's neck
        const L = t >= 0 ? [[9, 2, -1.3, 16, 6, 1], [11, -3, -0.75, 15, 8, 1], [11.4, -4, 1.85, 10, 10, 1.35]][t] : a >= 0 ? [[11, 1, 1.75, 12, 9, 1.55], [11.6, 6, 1.62, 13, 9, 1.75], [11, 5, 1.5, 12, 8, 1.4]][a] : hurt ? [12, -3, -0.9, 15, 7, 1] : [8.6, 2 - w * 0.6, -1.42 + w * 0.05, 16, 7, 1];
        const hx = d * L[0], hy = ry + L[1], an = fr ? L[2] : Math.PI - (a >= 0 || t === 2 ? -L[2] * 0.8 - 0.3 : L[2]), ca = Math.cos(an), sa = Math.sin(an), k = fr ? L[5] : Math.min(1, 1.9 - L[5]);
        const lance = () => { const tx = hx + ca * L[3], ty = hy + sa * L[3]; kL(c, hx - ca * L[4], hy - sa * L[4], tx, ty, 0.9, 1, '#8A5A2E', { sd: 0 }); kP(c, [tx - sa * 2.2 * k, ty + ca * 2.2 * k, tx + ca * 7 * k, ty + sa * 7 * k, tx + sa * 2.2 * k, ty - ca * 2.2 * k], BRONZE, { sd: 0 }); };
        const arm = (s, x, y) => { const ex = (s * 4.6 + x) / 2 + s * 1.8, ey = (ry + y) / 2 + 1.8; kL(c, s * 4.6, ry, ex, ey, 1.3, 1.1, BONEC, { sd: 0 }); kL(c, ex, ey, x, y, 1.1, 1, BONEC, { sd: 0 }); };
        if (!fr) lance();
        const lean = a >= 0 ? 1.2 : t >= 0 ? -0.5 * t : 0; kB(c, [-5, ry - 2, 5, ry - 2, 4, ry + 8, -4, ry + 8], BONEC, { sd: 1 }); for (let i = 0; i < 3; i++) kLine(c, [-3.4, ry + i * 2.4, 3.4, ry + i * 2.4], CK.ow * 0.4);
        arm(-d, -d * (a >= 0 ? 8 : 5.6), ry + (a >= 0 ? 2 : 6) - w * 0.6); arm(d, hx, hy); if (fr) lance(); kC(c, hx, hy, 1.5, BONEC, { sd: 0 });
        const x0 = (hurt ? 1.8 : 0) + w * 0.4, sy = ry - 5 + lean - (hurt ? 1 : 0); kC(c, x0, sy, 4.4, BONEC, { sd: 1 }); if (fr) { kEye(c, x0 - 1.6, sy - 0.4, 1.4, TEALC); kEye(c, x0 + 1.6, sy - 0.4, 1.4, TEALC); if (a >= 0 || hurt) kE(c, x0, sy + 3, 1.4, 1.1, '#3A2030', { sd: 0, ink: 0.7 }); }
      } },
    },
    rig(Q, put) {
      const up = Math.cos(Q.w * TAU - 3.4), k = Q.am, s = Q.s, dive = Q.st === 'atk' && s.anim === 'dive', w = Q.st === 'tele' ? Q.u : 0, a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0, g = q8(Q.ph), fr = Q.fr;
      Q.fold = dive ? clamp(Q.u * 7, 0.01, 1) * (Q.u > 0.84 ? 0.5 : 1) : 0; const by = (dive ? 0 : up * 3 * k) - w * 2.4;
      if (Q.lv) { const c = PUT.ctx; c.rotate(clamp(+s.bank || 0, -1, 1) * 0.26 + g.up * 0.02 * k); c.translate(0, by); }
      const nk = () => put('neck', dive || w > 0.4 ? 'low' : 'mv', (Q.f8 >> 1) & 1, 0, -g.pitch * 1.3 * k + (dive ? 3 : w * 1.6), g.pitch * 0.03 * k), rd = () => bodyRider(Q, put, 0, -up * 0.9 * k + g.up * 0.8 * k, (w * -0.05 + a * 0.08) * (fr ? 1 : -1));
      wings(Q, put, 6, -8); if (!fr) nk(); put('horse', dive ? 'dive' : 'mv', dive ? 0 : Q.f8, 0, 0, 0); if (fr) { rd(); nk(); } else rd();
    },
  });
  function bodyRider(Q, put, x, y, r) { const b = Q.st === 'tele' || Q.st === 'atk' ? Q.st : Q.st === 'rec' || Q.st === 'hurt' ? Q.st : Q.st === 'slack' ? 'hurt' : 'mv'; put('rider', b, b === 'mv' ? (Q.f8 >> 2) & 1 : b === 'atk' && Q.s.anim === 'dive' ? (Q.u < 0.12 ? 0 : 1) : b === 'tele' || b === 'atk' ? Q.f3 : 0, x, y, r); }
  // ------------------------------------------------------------------ stymphalian bird (flyer): bronze feathers, a spear of a beak
  defRig('stymphalian', {
    box: [-28, -26, 28, 22], head: [0, -6], shR: 8, flyer: true, ow: 1.8, beat: 2.6, rig: flyRig({ wx: 3, wy: -2, heave: 2 }), alias: { drop: 'atk', feather: 'atk', shoot: 'atk' },
    lay: {
      wing: { wing: true, box: [-4, -24, 27, 24], states: { mv: 11 }, draw(c, fr, st, f) { kWingE(c, f, 10, 9.4, 9, BRONZE, '#A8701E', { n: 4, m: 2, bone: '#F2C25A', arm: 0.8, fw: 0.8 }); } },
      body: { box: [-9, -18, 9, 17], states: FLYBODY, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.6, sw = Math.sin(p), cs = Math.cos(p), t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt', x0 = hurt ? 1.6 : 0;
        const tuck = t >= 0 ? t * 0.8 : 0;
        if (fr) for (const s of [-1, 1]) { const y = 9 - tuck * 1.6 + s * sw * 0.8 + (a >= 0 ? 2 : 0); kL(c, s * 2, 4.4, s * (2.4 + (a >= 0 ? 1 : 0)), y, 0.8, 0.7, '#9AA0A6', { sd: 0 }); for (const d of [-1, 0, 1]) kLine(c, [s * (2.4 + (a >= 0 ? 1 : 0)), y, s * 2.4 + d * 1.6, y + 2.4], CK.ow * 0.4, true); }
        else kP(c, [-4.4, 4, -3.4 - cs * 0.8, 11 + a, 0, 13.4 + sw, 3.4 + cs * 0.8, 11 + a, 4.4, 4], '#A8701E', { sd: 0 });
        kE(c, 0, 0, 5.4 + tuck * 0.4, 6.4 - tuck * 0.4, fr ? '#F2C25A' : BRONZE, { sd: 1.4, hi: [-2, -2.4, 1.2, 1.8] });
        if (!CK.far) { kLine(c, [-2.6, 0.6, 0, 2, 2.6, 0.6], CK.ow * 0.32); kLine(c, [-2, 3.2, 0, 4.4, 2, 3.2], CK.ow * 0.32); }
        if (fr) {
          const hy = -6 - tuck * 0.9 + (a >= 0 ? 1.4 : 0) - (hurt ? 1 : 0), op = a >= 0 ? [1.8, 2.6, 1.2][a] : hurt ? 1.6 : 0;
          kP(c, [x0 - 2.4, hy - 3, x0 - 1 + sw, hy - 8.4, x0 + 0.6, hy - 5, x0 + 2.4 + sw, hy - 7.4, x0 + 2.6, hy - 3], '#A8701E', { sd: 0, ink: CK.ow * 0.6 }); kC(c, x0, hy, 4.2, BRONZE, { sd: 1, hi: [x0 - 1.6, hy - 1.6, 1, 0.8] });
          kEye(c, x0 - 2, hy - 1, 1.6, '#FF2E88'); kEye(c, x0 + 2, hy - 1, 1.6, '#FF2E88'); kBrow(c, x0 - 3.6, hy - 3.6, x0 - 0.6, hy - 2.4); kBrow(c, x0 + 3.6, hy - 3.6, x0 + 0.6, hy - 2.4);
          if (op) kP(c, [x0 - 1.3, hy + 1.6, x0 + 1.3, hy + 1.6, x0, hy + 4.4 + op * 1.6], '#6E747A', { sd: 0, ink: CK.ow * 0.6 }); kP(c, [x0 - 1.6, hy + 1, x0 + 1.6, hy + 1, x0, hy + 7.6 - op * 1.2], '#9AA0A6', { sd: 0, ink: CK.ow * 0.8 });
        } else { kC(c, x0, -6.4 - tuck, 3.8, BRONZE, { sd: 1 }); kLine(c, [-1.4, 6, 0, 11, 1.4, 6], CK.ow * 0.35); }
      } },
    },
  });
  // ------------------------------------------------------------------ the two giants: cut pieces hung on live joints (ANIM P3, B1, B5)
  // a piece hung between two joints: drawn down the +y axis, `len` long, turned and stretched to reach from (x0, y0) to (x1, y1)
  function hang(put, name, st, f, x0, y0, x1, y1, len, flip) { const dx = x1 - x0, dy = y1 - y0; put(name, st, f, x0, y0, Math.atan2(-dx, dy), flip || 1, clamp(Math.hypot(dx, dy) / len, 0.45, 1.1)); }
  // the elbow or knee between two joints, bones l1 and l2, bent towards side b; into JT
  const JT = [0, 0];
  function joint(x0, y0, x1, y1, l1, l2, b) {
    let dx = x1 - x0, dy = y1 - y0; const d0 = Math.hypot(dx, dy) || 1, d = Math.min(d0, (l1 + l2) * 0.998); dx /= d0; dy /= d0; const a = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * b;
    if (d0 > d) { JT[0] = (x0 + x1) / 2; JT[1] = (y0 + y1) / 2; } else { JT[0] = x0 + dx * a - dy * h; JT[1] = y0 + dy * a + dx * h; } return JT;
  }
  // a giant's elbow: always out to the side and a little down, however he holds the hand (the pieces shorten towards the camera)
  function elbow(x0, y0, x1, y1, L, s) { const d = Math.hypot(x1 - x0, y1 - y0) / 2, h = Math.sqrt(Math.max(0, L * L - d * d)) * 0.8; JT[0] = (x0 + x1) / 2 + s * h; JT[1] = (y0 + y1) / 2 + h * 0.28; return JT; }
  // smooth way through keys [u, a, b, c, ...] at u
  const KY = [];
  function keyAt(T, u) { let i = 0; while (i < T.length - 2 && u > T[i + 1][0]) i++; const A = T[i], B = T[i + 1] || A, v = smooth01((u - A[0]) / Math.max(1e-4, B[0] - A[0])); for (let k = 1; k < A.length; k++) KY[k - 1] = lerp(A[k], B[k], v); return KY; }
  // a giant's legs: he puts a foot down, the whole body drops onto it and shudders; o: hip x, y, bone lengths, foot x
  function giantLegs(Q, put, by, sx, o) {
    const g = Q.g, d = Q.fr ? 1 : -1, one = (s) => {
      const l = s < 0 ? g.a : g.b, z = Q.still || Q.st === 'tele' || Q.st === 'atk' ? (s < 0 ? 0.6 : -0.6) * d : (s < 0 ? g.za : g.zb) * d, L = Q.still ? 0 : l, fx = s * o.fx + (z > 0 ? s * 0.8 : 0), fy = -L * o.lift + z * 2.6 - o.ank, hx = s * o.hx + sx, hy = o.hy + by, kx = lerp(hx, fx, 0.5) + s * (o.kx + L * 3.4), ky = lerp(hy, fy, 0.5) - L * 5;
      hang(put, 'thigh', 'n', 0, hx, hy, kx, ky, o.l1, s); put('shin', 'n', 0, kx, ky, Math.atan2(-(fx - kx), fy - ky), s, clamp(Math.hypot(fx - kx, fy - ky) / o.l2, 0.5, 1.12));
    };
    const zl = g.za * d; if (zl > 0 && !Q.still) { one(1); one(-1); } else { one(-1); one(1); }
  }
  // ------------------------------------------------------------------ cyclops: the boulder hurler with one great eye
  // rx, ry: how far out and how high his hands are (measured from the ground), rock: 0 none, else its height; bow: how far he bends
  const CYC = { tele: [[0, 27, -37, 0, 0], [0.24, 13, -13, 10, 1], [0.34, 13, -14, 10, 0.95], [0.62, 15, -66, 62, 0.1], [0.84, 13, -112, 110, -0.25], [1, 12.4, -117, 116, -0.5]], atk: [[0, 12, -114, 0, -0.3], [0.32, 17, -78, 0, 0.75], [0.55, 15, -36, 0, 1.15], [1, 21, -34, 0, 0.6]], rec: [[0, 21, -34, 0, 0.6], [1, 27, -37, 0, 0]] };
  defRig('cyclops', {
    box: [-40, -150, 40, 8], head: [0, -98], shR: 30, bar: true, top: 122, hz: 0.85, stride: 92, hz0: 0.6, hz1: 1.1, run: false,
    alias: { raise: 'tele', lift: 'tele', bowl: 'atk', throw: 'atk', hurl: 'atk' },
    lay: {
      thigh: { one: true, box: [-9, -9, 9, 27], states: { n: 1 }, draw(c) { kL(c, 0, 0, 0, 18, 7.4, 6.6, '#8FA6C8', { sd: 2.2 }); } },
      shin: { one: true, box: [-9, -8, 14, 26], states: { n: 1 }, draw(c) { kL(c, 0, 0, 0, 15, 6.6, 5.8, '#8FA6C8', { sd: 2 }); kE(c, 1, 18.4, 8.4, 3.8, '#7990B0', { sd: 0 }); if (!CK.far) for (const x of [-3, 0.6, 4.4]) kLine(c, [x, 19.6, x, 21.4], CK.ow * 0.4); kE(c, 0, 1, 3.4, 2.6, '#9DB3D4', { sd: 0, ink: CK.ow * 0.35 }); } },
      uarm: { one: true, box: [-9, -9, 9, 26], states: { n: 1 }, draw(c) { kL(c, 0, 0, 0, 17, 6.8, 5.8, '#8FA6C8', { sd: 2 }); } },
      farm: { one: true, box: [-9, -8, 9, 27], states: { fist: 1, open: 1 }, draw(c, fr, st) { kL(c, 0, 0, 0, 14, 5.9, 5.4, '#8FA6C8', { sd: 2 }); if (st === 'open') { for (const x of [-4.6, -1.6, 1.6, 4.4]) kL(c, x * 0.7, 17, x * 1.15, 22.6, 1.7, 1.5, '#7F96B8', { sd: 0, ink: CK.ow * 0.6 }); kC(c, 0, 17, 5.2, '#849BBD', { sd: 1.2 }); } else { kC(c, 0, 18, 6.2, '#849BBD', { sd: 1.4 }); if (!CK.far) for (const x of [-2.4, 0.4, 3]) kLine(c, [x, 19.6, x, 22.4], CK.ow * 0.4); } } },
      torso: { box: [-24, -80, 24, -22], piv: [0, -40], states: { n: 1 }, draw(c, fr) {
        const skin = '#8FA6C8', fur = '#8A5A34'; kB(c, [-19, -70, 0, -76, 19, -70, 21, -48, 13, -34, -13, -34, -21, -48], skin, { sd: 4, hi: [-8, -64, 4, 5] });
        if (fr) { c.beginPath(); c.arc(0, -50, 6, 0.2, Math.PI - 0.2); cink(c, CK.ow * 0.5); kLine(c, [-10, -60, -5, -58], CK.ow * 0.4); kLine(c, [10, -60, 5, -58], CK.ow * 0.4); } else kLine(c, [0, -70, 0, -50], CK.ow * 0.45);
        kP(c, [-18, -42, 18, -42, 17, -30, 11, -26, 6, -31, 0, -25, -6, -31, -11, -26, -17, -30], fur, { sd: 2, hi: [-9, -39, 3, 1.4] }); if (!fr) kL(c, -18, -67, 14, -44, 1.6, 1.6, fur, { sd: 0 });
      } },
      head: { box: [-16, -109, 16, -75], piv: [0, -80], states: { calm: 1, blink: 1, strain: 1, roar: 1, hurt: 1 }, draw(c, fr, st) {
        const skin = '#8FA6C8', Hy = -88; kB(c, [-12, Hy, -11, Hy - 12, 0, Hy - 17, 11, Hy - 12, 12, Hy, 9, Hy + 9, 0, Hy + 11, -9, Hy + 9], skin, { sd: 3, hi: [-5, Hy - 11, 3, 2] }); for (const s of [-1, 1]) kE(c, s * 12, Hy - 1, 2.4, 3.6, skin, { sd: 0 });
        if (!fr) { kB(c, [-5, Hy - 14, 0, Hy - 19, 5, Hy - 14, 0, Hy - 11], '#8A5A34', { sd: 0 }); kLine(c, [-5, Hy + 6, 5, Hy + 6], CK.ow * 0.4); return; }
        const roar = st === 'roar', hurt = st === 'hurt', br = roar || st === 'strain' ? 1.4 : 0;
        if (st === 'blink' || hurt) { kE(c, 0, Hy - 4, 6.4, 6, cdark(skin, 0.1), { sd: 0, ink: CK.ow * 0.6 }); c.beginPath(); c.arc(0, Hy - 6, 6, 0.4, Math.PI - 0.4); cink(c, CK.ow * 0.8); } else kEye(c, 0, Hy - 4, 6.4, TEALC, 0, st === 'strain' ? -0.5 : 0.3, 1);
        kBrow(c, -8, Hy - 12 + br, 0, Hy - 9.6 + br, CK.ow * 1.2); kBrow(c, 8, Hy - 12 + br, 0, Hy - 9.6 + br, CK.ow * 1.2);
        const m = roar ? 10.4 : hurt ? 9 : 8; kB(c, st === 'strain' ? [-6.4, Hy + 4, 6.4, Hy + 4, 5.4, Hy + 8, -5.4, Hy + 8] : [-6, Hy + (roar ? 3.4 : 4.4), 6, Hy + (roar ? 3.4 : 4.4), 4.6, Hy + m, -4.6, Hy + m], '#5A2030', { sd: 0 });
        if (!CK.far) { c.fillStyle = '#FFFFFF'; c.beginPath(); if (st === 'strain') c.rect(-4.6, Hy + 5, 9.2, 1.9); else { poly(c, [-4, Hy + 4.4, -2.4, Hy + 4.4, -3.2, Hy + 6.6]); poly(c, [4, Hy + 4.4, 2.4, Hy + 4.4, 3.2, Hy + 6.6]); } c.fill(); }
      } },
      rock: { one: true, box: [-19, -18, 19, 18], states: { n: 1 }, draw(c) { kB(c, [-15, 4, -9, -12, 4, -15, 15, -6, 16, 8, 6, 14, -8, 14], '#A89F92', { sd: 4, hi: [-6, -7, 3.6, 2.4] }); if (!CK.far) { kLine(c, [-4, 0, 1, -4, 4, 2]); kLine(c, [8, -8, 10, -2]); } } },
    },
    rig(Q, put) {
      const g = Q.g, k = Q.am, st = Q.st, d = Q.fr ? 1 : -1, K = CYC[st], act = st === 'tele' || st === 'atk', walk = !Q.still && !act, br = Math.sin(Q.t * 1.7 + Q.ph0 * 9);
      const stomp = walk ? Math.exp(-((Q.ph * 2 + 0.16) % 1) * 7) : 0;
      let hx = 27, hy = -37, rock = 0, bow = 0; if (K) { const v = keyAt(K, Q.u); hx = v[0]; hy = v[1]; rock = v[2]; bow = v[3]; if (st === 'tele' && Q.u < 0.24) rock = 10 * (Q.u / 0.24); }
      const shake = st === 'tele' && Q.u > 0.36 ? Math.sin(Q.t * 34) * 0.7 * k * Math.min(1, (Q.u - 0.36) * 3) : 0, sq = Math.max(0, bow);
      const by = walk ? (1.6 - g.bob * 4 + stomp * 2.4) * k : act ? (st === 'tele' ? (Q.u < 0.4 ? sq * 15 : 3 - Q.u * 4) : sq * 7) : br * 0.7 * k, sx = walk ? g.sw * 2.6 * k : act ? shake : Math.sin(Q.t * 0.8 + Q.ph0 * 7) * 1.4 * k, r = (walk ? g.sw * 0.05 : shake * 0.012) * k + (st === 'hurt' ? 0.07 : 0);
      giantLegs(Q, put, by, sx * 0.7, { hx: 9, hy: -38, fx: 11, kx: 1.2 + (sq > 0 ? sq * 4 : 0), l1: 18, l2: 17, ank: 18.6 * 0.12 + 1.4, lift: 11 });
      const bend = sq * (act ? 12 : 0), hsx = sx * 1.3, tx = sx, ty = by + bend * 0.35, arm = (s) => {
        // walking: the arm swings against the leg of its side, nearer = lower; standing: hands open and close
        const w = s < 0 ? -g.sw : g.sw, x1 = s * (act || st === 'rec' ? hx : st === 'hurt' || st === 'slack' ? 35 : 27 - Math.max(0, w) * 3) + sx * (act ? 0.6 : 1.2), y1 = (act || st === 'rec' ? hy : st === 'hurt' ? -56 : st === 'slack' ? -50 - 52 * Math.min(1, Q.u * 2.4) + Math.sin(Q.t * 26 + s) * 4 * k : -37 + (walk ? w * 7 * d * k : br * 1.6)) + (hy < -60 || act || st === 'slack' ? 0 : by), x0 = s * 18.5 + tx, y0 = -67 + ty + bend * 0.5; elbow(x0, y0, x1, y1, 18.5, s); const ex = JT[0], ey = JT[1];
        hang(put, 'uarm', 'n', 0, x0, y0, ex, ey, 17, s); put('farm', rock > 0 || st === 'atk' && Q.u > 0.2 || (Q.still && Math.sin(Q.t * 1.3 + s) > 0.2) ? 'open' : 'fist', 0, ex, ey, Math.atan2(-(x1 - ex), y1 - ey), s, clamp(Math.hypot(x1 - ex, y1 - ey) / 17, 0.55, 1.1));
      };
      const stone = () => { if (rock > 0) put('rock', 'n', 0, shake * 1.4, -rock - 10 + (rock < 12 ? 4 : 0), shake * 0.03); }, front = Q.fr || rock < 80;
      const hd = () => put('head', st === 'atk' ? 'roar' : st === 'tele' && Q.u > 0.2 ? 'strain' : st === 'hurt' || st === 'slack' ? 'hurt' : (Q.t * 0.31 + Q.ph0) % 1 < 0.05 ? 'blink' : 'calm', 0, hsx + (st === 'hurt' ? 3 : 0), ty + bend * 0.9 + stomp * 1.6 * k - (st === 'tele' && Q.u > 0.6 ? 1.6 : 0), -r * 0.7 + (Q.still ? Math.sin(Q.t * 0.55 + Q.ph0 * 5) * 0.05 : 0) + (st === 'hurt' ? 0.14 : 0));
      if (!Q.fr && (rock > 0 || st === 'atk') && !(rock > 80)) { stone(); arm(-1); arm(1); }
      put('torso', 'n', 0, tx, ty, r, 1, 1 - sq * (act ? 0.08 : 0) + br * 0.008 * k); if (rock > 80) stone(); hd(); if (Q.fr && rock <= 80) stone();
      if (Q.fr || !(rock > 0 || st === 'atk') || rock > 80) { arm(-1); arm(1); }
    },
  });
  // ------------------------------------------------------------------ khalkeos: the bronze sentinel (Talos), with its one vein at the ankle
  // the striking fist: x, y; how far the shoulders turn into it; the big fist is a drawing of its own, not the small one blown up
  const KHA = { tele: [[0, 36, -60, 0], [0.3, 41, -84, -0.5], [0.62, 40, -122, -0.9], [1, 33, -134, -1.1]], atk: [[0, 38, -124, -0.6], [0.3, 40, -72, 1], [0.55, 37, -56, 1.2], [1, 36, -56, 0.8]], rec: [[0, 36, -56, 0.8], [1, 36, -60, 0]] };   // ANIM REPAIR (effects): the blow goes down beside him, on the side of the lane he hits (s.mir), not before his own feet
  defRig('khalkeos', {
    box: [-54, -160, 54, 10], head: [0, -132], shR: 34, bar: true, top: 150, hz: 0.7, stride: 86, hz0: 0.5, hz1: 0.95, run: false,
    alias: { punch: 'atk', windup: 'tele', aim: 'tele', block: 'stand', recoil: 'hurt' },
    lay: {
      thigh: { one: true, box: [-12, -12, 12, 32], states: { n: 1 }, draw(c) { kL(c, 0, 0, 0, 21, 9.4, 8.4, '#5FB89E', { sd: 3 }); kLine(c, [-5, 12, 5, 12], CK.ow * 0.4); } },
      // the vein of ichor at the ankle, sealed by a bronze nail
      shin: { box: [-13, -10, 17, 30], states: { n: 1 }, draw(c) { kL(c, 0, 0, 0, 18, 7.8, 7.2, '#E0A63A', { sd: 2 }); kE(c, 1.4, 21.4, 10.4, 4.2, '#3A7A6A', { sd: 0 }); kE(c, 0, 0.6, 5, 4, '#F0BC52', { sd: 1, ink: CK.ow * 0.5 }); kC(c, -5.4, 13.6, 2.4, TEALC, { sd: 0 }); kLine(c, [-5.4, 11.2, -5.4, 5.6], CK.ow * 0.6, true); } },
      uarm: { one: true, box: [-15, -13, 15, 30], states: { n: 1 }, draw(c) { kL(c, 0, 0, 0, 21, 8.8, 7.8, '#5FB89E', { sd: 3 }); kE(c, 0, -1.4, 11.4, 8.4, '#E0A63A', { sd: 2.6, hi: [-4, -5, 3, 1.6] }); } },
      farm: { box: [-19, -10, 19, 39], states: { fist: 1, big: 1 }, draw(c, fr, st) {
        const big = st === 'big' && fr; kL(c, 0, 0, 0, 16, 7.8, 7, '#E0A63A', { sd: 2.4 }); const R = big ? 15 : 8, y = big ? 21 : 20; kC(c, 0, y, R, '#5FB89E', { sd: 3, hi: [-R * 0.35, y - R * 0.4, R * 0.3, R * 0.2] });
        if (!CK.far) for (let i = -1; i <= 1; i++) kLine(c, [i * R * 0.34, y + R * 0.05, i * R * 0.34, y + R * 0.62], CK.ow * (big ? 0.6 : 0.42)); if (big) { c.beginPath(); c.arc(0, y - 1, R * 0.72, 0.5, Math.PI - 0.5); cink(c, CK.ow * 0.5); }
      } },
      torso: { box: [-30, -121, 30, -41], piv: [0, -60], states: { n: 1 }, draw(c, fr) {
        const verd = '#5FB89E', brz = '#E0A63A'; kB(c, [-26, -112, 0, -118, 26, -112, 22, -76, 14, -56, -14, -56, -22, -76], verd, { sd: 5, hi: [-11, -106, 5, 6] });
        if (fr) { kLine(c, [0, -112, 0, -60]); c.beginPath(); c.arc(-8, -98, 8, 0.4, Math.PI - 0.4); c.moveTo(16, -98); c.arc(8, -98, 8, 0.4, Math.PI - 0.4); cink(c, CK.ow * 0.6); for (let i = 0; i < 3; i++) kLine(c, [-9, -84 + i * 8, 9, -84 + i * 8], CK.ow * 0.45); }
        else { kLine(c, [0, -114, 0, -60]); kLine(c, [-16, -102, -4, -90]); kLine(c, [16, -102, 4, -90]); }
        kP(c, [-18, -62, 18, -62, 16, -44, -16, -44], brz, { sd: 2, hi: [-9, -59, 4, 1.4] }); for (let i = -2; i <= 2; i++) kLine(c, [i * 6.4, -60, i * 6, -45], CK.ow * 0.4);
      } },
      head: { box: [-16, -158, 16, -116], piv: [0, -120], states: { calm: 1, lit: 1 }, draw(c, fr, st) {
        const Hy = -128, lit = st === 'lit'; kB(c, [-12, Hy + 6, -13, Hy - 8, 0, Hy - 16, 13, Hy - 8, 12, Hy + 6, 0, Hy + 10], '#E0A63A', { sd: 3, hi: [-6, Hy - 10, 3, 2] }); kP(c, [-2, Hy - 16, 0, Hy - 28, 2, Hy - 16], MAGC, { sd: 0 });
        if (fr) { kB(c, [-9, Hy - 4, 9, Hy - 4, 8, Hy, -8, Hy], '#1A1020', { sd: 0, ink: CK.ow * 0.5 }); c.fillStyle = lit ? '#FFFFFF' : TEALC; c.beginPath(); ell(c, -4.4, Hy - 2, 2.6, lit ? 1.7 : 1.2); ell(c, 4.4, Hy - 2, 2.6, lit ? 1.7 : 1.2); c.fill(); if (!CK.far && !lit) { c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, -5, Hy - 2.4, 0.7); circ(c, 3.8, Hy - 2.4, 0.7); c.fill(); } kLine(c, [0, Hy, 0, Hy + 8], CK.ow * 0.5); } else kLine(c, [-11, Hy + 2, 11, Hy + 2], CK.ow * 0.5);
      } },
    },
    rig(Q, put) {
      const g = Q.g, k = Q.am, st = Q.st, d = Q.fr ? 1 : -1, K = KHA[st], act = st === 'tele' || st === 'atk', walk = !Q.still && !act;
      const jolt = walk ? Math.exp(-((Q.ph * 2 + 0.16) % 1) * 9) * Math.cos(((Q.ph * 2 + 0.16) % 1) * 24) : 0;   // bronze: every step rings through him
      let fx = 36, fy = -60, tw = 0; if (K) { const v = keyAt(K, Q.u); fx = v[0]; fy = v[1]; tw = v[2]; }
      const shake = st === 'tele' && Q.u > 0.5 ? Math.sin(Q.t * 40) * 0.8 * k * (Q.u - 0.5) * 2 : 0, by = walk ? (1.4 - g.bob * 3.4 + jolt * 2.2) * k : act ? Math.abs(tw) * 3 : Math.sin(Q.t * 1.3 + Q.ph0 * 8) * 0.5, sx = walk ? g.sw * 3 * k : tw * (st === 'tele' ? 3 : 8) * d + shake, r = (walk ? g.sw * 0.035 : 0) * k + tw * (st === 'tele' ? 0.07 : 0.13) * d + (st === 'hurt' ? 0.05 : 0);
      giantLegs(Q, put, by, sx * 0.6, { hx: 12, hy: -58, fx: 13.4, kx: 0.8, l1: 24, l2: 23, ank: 5, lift: 13 });
      const ca = Math.cos(r), sa = Math.sin(r), arm = (s) => {
        const p = s * d > 0 && (act || st === 'rec'), w = s < 0 ? -g.sw : g.sw, x0 = sx + s * 26 * ca + 48 * sa * 1, y0 = -60 + by - 46 * ca + s * 26 * sa, x1 = p ? s * fx + sx * 0.3 : s * (st === 'hurt' || st === 'slack' ? 44 : act ? 36 + tw * 3 : 36 - Math.max(0, w) * 3) + sx, y1 = p ? fy : (st === 'hurt' ? -78 : st === 'slack' ? -70 - 66 * Math.min(1, Q.u * 2.4) + Math.sin(Q.t * 24 + s) * 4 * k : act ? -66 - tw * 8 : -60 + (walk ? w * 8 * d * k : 0)) + by;
        elbow(x0, y0, x1, y1, 23, s * (p && st === 'atk' ? 0.8 : 1)); const ex = JT[0], ey = JT[1], big = p && st === 'atk' && Q.fr || (p && st === 'rec' && Q.u < 0.4 && Q.fr);
        hang(put, 'uarm', 'n', 0, x0, y0, ex, ey, 21, s); put('farm', big ? 'big' : 'fist', 0, ex, ey, Math.atan2(-(x1 - ex), y1 - ey), s * (big ? (st === 'atk' && Q.u > 0.24 && Q.u < 0.7 ? 1.1 : 0.96) : 1), clamp(Math.hypot(x1 - ex, y1 - ey) / 19, 0.55, 1.1));
      };
      if (!Q.fr && act) arm(d); if (Q.fr) arm(-d); put('torso', 'n', 0, sx, by, r); put('head', st === 'tele' && (Q.u < 0.6 || Math.sin(Q.t * 22) > 0) || st === 'atk' ? 'lit' : 'calm', 0, sx * 1.1 + 58 * sa, by + jolt * 1.6 * k + (act ? tw * 2 : 0), -r * 0.6 + jolt * 0.02 * k + (st === 'hurt' ? 0.12 : 0));
      if (!Q.fr) arm(-d); if (Q.fr || !act) arm(d);
    },
  });
  // ------------------------------------------------------------------ bone chariot: two skeletal horses and a bone driver with scythed wheels
  // one bone horse of the pair in one of the eight drawings of its gallop
  function boneHorse(c, x, fr, ph) {
    const g = q8(ph), d = fr ? 1 : -1, by = -28 - g.up * 1.6, leg = (s, l, z, col, w) => leg8(c, x + s * 3.4, by + 3, 22, w, l, z * d, col, 'hoof', '#6A6458', s * 0.7, s * 0.5);
    if (fr) {
      for (const s of [-1, 1]) leg(s, s < 0 ? g.h0 : g.h1, s < 0 ? g.zh0 : g.zh1, '#CFC5AA', 1.4); kB(c, [x - 7, by - 2, x, by - 7, x + 7, by - 2, x + 5, by + 6, x - 5, by + 6], BONEC, { sd: 1.6 }); c.fillStyle = 'rgba(26,16,32,0.7)'; c.beginPath(); ell(c, x - 2.4, by, 1.6, 3.4); ell(c, x + 2.4, by, 1.6, 3.4); c.fill();
      for (const s of [-1, 1]) leg(s, s < 0 ? g.f0 : g.f1, s < 0 ? g.zf0 : g.zf1, BONEC, 1.7);
      const hy = by - 12 + g.pitch * 1.8, w = Math.sin(g.p - 0.8) * 1.5; kB(c, [x - 4, hy - 4, x, hy - 6, x + 4, hy - 4, x + 3.6, hy + 6, x, hy + 10, x - 3.6, hy + 6], BONEC, { sd: 1.2, hi: [x - 1.6, hy - 2, 1, 1.6] }); kEye(c, x - 2, hy, 1.6, TEALC); kEye(c, x + 2, hy, 1.6, TEALC);
      if (!CK.far) { c.fillStyle = ct().ink; c.beginPath(); circ(c, x - 1.2, hy + 7.4, 0.6); circ(c, x + 1.2, hy + 7.4, 0.6); c.fill(); } kB(c, [x - 1.8, hy - 5, x + w, hy - 12 - g.up, x + 1.8, hy - 5, x, hy - 2], TEALC, { sd: 0, ink: CK.ow * 0.7 });
    } else {
      const hy = by - 13 + g.pitch * 1.4, w = Math.sin(g.p - 0.6) * 2.2; kE(c, x, hy, 3.4, 4.6, BONEC, { sd: 1 });
      for (const s of [-1, 1]) leg(s, s < 0 ? g.f0 : g.f1, s < 0 ? g.zf0 : g.zf1, '#CFC5AA', 1.4); kB(c, [x - 6, by, x, by - 5, x + 6, by, x + 4, by + 7, x - 4, by + 7], BONEC, { sd: 1.2 }); for (const s of [-1, 1]) leg(s, s < 0 ? g.h0 : g.h1, s < 0 ? g.zh0 : g.zh1, BONEC, 1.6); kB(c, [x - 1, by - 5, x + 1, by - 5, x + 2 + w, by + 7 - g.up, x - 2 + w, by + 5 - g.up], TEALC, { sd: 0, ink: CK.ow * 0.7 });
    }
  }
  defRig('bone_chariot', {
    box: [-44, -78, 44, 6], head: [0, -54], shR: 40, bar: true, top: 64, hz: 1.7, stride: 150, hz1: 1.9,
    alias: { ram: 'charge', swerve: 'charge', side_ram: 'charge', atk: 'charge', bracket: 'tele', spear: 'atk', throw_spear: 'atk', shoot: 'atk', aim: 'tele', throw: 'atk' }, states: { mv: 4, charge: 4, tele: 3, atk: 3, rec: 1, hurt: 1 },
    lay: {
      team: { box: [-19, -56, 19, 5], states: { mv: 8 }, draw(c, fr, st, f) { boneHorse(c, -9, fr, f / 8); boneHorse(c, 9, fr, (f / 8 + 0.37) % 1); } },
      car: { box: [-23, -44, 23, -14], piv: [0, -14], states: { n: 1 }, draw(c, fr) {
        const wood = '#7A5A8A'; if (fr) { kP(c, [-19, -40, 19, -40, 17, -22, -17, -22], wood, { sd: 2, hi: [-12, -37, 3, 1.2] }); kP(c, [-20, -42, 20, -42, 20, -38.6, -20, -38.6], BONEC, { sd: 0, ink: CK.ow * 0.7 }); }
        else { kP(c, [-19, -40, -15, -40, -15, -22, -19, -22], wood, { sd: 1 }); kP(c, [19, -40, 15, -40, 15, -22, 19, -22], wood, { sd: 1 }); kP(c, [-19, -26, 19, -26, 18, -20, -18, -20], wood, { sd: 1.4, hi: [-10, -25, 3, 0.8] }); }
      } },
      // the wheel seen nearly edge-on, with its scythe: four drawings of an eighth of a turn, so the spokes and the blade go round
      wheel: { one: true, box: [-8, -14, 20, 14], states: { mv: 6 }, draw(c, fr, st, f) {
        const sp = f / 6 * Math.PI / 2, r = 11; kE(c, 0, 0, r * 0.46, r, '#5A4068', { sd: 0 }); c.beginPath(); ell(c, 0, 0, r * 0.46 - 1.5, r - 1.7); cink(c, CK.ow * 0.4);
        for (let i = 0; i < 4; i++) { const a = sp + i * Math.PI / 2, q = r - 2.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * q * 0.46, Math.sin(a) * q); c.strokeStyle = i ? '#BFA8CC' : '#F2D27A'; c.lineWidth = 1.5; c.lineCap = 'round'; c.stroke(); }
        const b = Math.sin(sp * 4), k = 0.62 + 0.38 * Math.cos(sp * 4); kP(c, [1, -1.8 * k, 9, -3.4 * k + b, 16, -4.4 * k + b * 2.4, 14, 1.6 * k + b * 1.4, 1, 1.8 * k], '#C9CED6', { sd: 0, ink: CK.ow * 0.7 }); kC(c, 0.6, 0, 2.2, BONEC, { sd: 0, ink: CK.ow * 0.5 });
      } },
      driver: { box: [-19, -86, 19, -36], piv: [0, -38], states: { mv: 2, tele: 3, atk: 3, rec: 1, hurt: 1, lash: 2 }, draw(c, fr, st, f) {
        const bone = BONEC, ry = -50, t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, d = fr ? 1 : -1, lash = st === 'lash', hurt = st === 'hurt', w = st === 'mv' ? (f ? 1 : -1) : 0;
        const L = t >= 0 ? [[11, -5, -1.35, 17, 8, 1], [13, -11, -0.95, 15, 9, 1], [11, -15, 2.2, 8, 10, 1.4]][t] : a >= 0 ? [[7, -9, 0, 0, 0, 0], [4, 4, 0, 0, 0, 0], [6, 7, 0, 0, 0, 0]][a] : lash ? (f ? [10, 2, -1.1, 15, 7, 1] : [12, -7, -1.7, 15, 7, 1]) : hurt ? [13, -6, -0.8, 15, 7, 1] : [10, -3 + w, -1.5, 17, 7, 1];
        const hx = d * L[0], hy = ry + L[1], an = fr ? L[2] : Math.PI - (t === 2 ? -L[2] * 0.9 - 0.2 : L[2]), ca = Math.cos(an), sa = Math.sin(an), k = fr ? L[5] : Math.min(1, 1.9 - L[5]);
        const spear = () => { if (!L[3]) return; const tx = hx + ca * L[3], ty = hy + sa * L[3]; kL(c, hx - ca * L[4], hy - sa * L[4], tx, ty, 0.95, 1, '#8A6A3A', { sd: 0 }); kP(c, [tx - sa * 2.2 * k, ty + ca * 2.2 * k, tx + ca * 6.6 * k, ty + sa * 6.6 * k, tx + sa * 2.2 * k, ty - ca * 2.2 * k], '#C9CED6', { sd: 0 }); };
        const arm = (s, x, y) => { const ex = (s * 5 + x) / 2 + s * 2.4, ey = (ry + 1.4 + y) / 2 + (y < ry - 4 ? -0.4 : 2); kL(c, s * 5, ry + 1.4, ex, ey, 1.35, 1.15, bone, { sd: 0 }); kL(c, ex, ey, x, y, 1.15, 1.05, bone, { sd: 0 }); kC(c, x, y, 1.6, bone, { sd: 0 }); };
        if (!fr) spear(); if (!fr || !(a >= 1)) arm(d, hx, hy); kB(c, [-5, ry - 1, 5, ry - 1, 4.2, ry + 12, -4.2, ry + 12], bone, { sd: 1 }); for (let i = 0; i < 3; i++) kLine(c, [-3.4, ry + 2 + i * 2.6, 3.4, ry + 2 + i * 2.6], CK.ow * 0.4);
        arm(-d, -d * (7 + (lash ? 3 : 0)), ry + 9 + (lash && f ? -4 : 0) - w); if (fr && a >= 1) arm(d, hx, hy); if (fr) spear();
        const x0 = hurt ? 1.8 : w * 0.4, sy = ry - 5 + (a >= 0 ? 1.4 : t >= 0 ? -t * 0.4 : lash ? 1 : 0); kC(c, x0, sy, 4.6, bone, { sd: 1.2, hi: [x0 - 1.6, sy - 2, 1, 0.8] });
        if (fr) { kEye(c, x0 - 1.7, sy - 0.4, 1.5, TEALC); kEye(c, x0 + 1.7, sy - 0.4, 1.5, TEALC); if (a >= 0 || lash || hurt) kE(c, x0, sy + 3.4, 1.6, 1.3, '#3A2030', { sd: 0, ink: 0.7 }); }
      } },
    },
    rig(Q, put) {
      const g = q8(Q.ph), k = Q.am, st = Q.st, fr = Q.fr, ch = st === 'charge', jig = Math.abs(Math.sin(g.p + 0.7)) * 1.6 * k + (Math.sin(Q.t * 31 + Q.ph0 * 9) * 0.35) * k * (Q.still ? 0 : 1), r = Math.sin(g.p) * 0.03 * k + (st === 'hurt' ? 0.05 : 0) + clamp(+Q.s.bank || 0, -1, 1) * 0.12, a = st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0;
      const wf = Math.floor(Q.ph * 4 * 6) % 6, wh = () => { put('wheel', 'mv', wf, 21, -12 - jig * 0.3, 0, 1, 1); put('wheel', 'mv', (wf + 2) % 6, -21, -12 - jig * 0.3, 0, -1, 1); }, team = () => put('team', 'mv', Q.still ? 3 : Q.f8, 0, ch ? 1.6 : 0, 0);
      const dst = ch ? 'lash' : st === 'tele' || st === 'atk' || st === 'rec' || st === 'hurt' ? st : 'mv', df = dst === 'lash' ? Math.floor(Q.t * 6) & 1 : dst === 'mv' ? (Q.f8 >> 2) & 1 : dst === 'tele' || dst === 'atk' ? Q.f3 : 0;
      const drv = () => put('driver', dst, df, r * -20, 0.6 - jig * 1.4 + (ch ? 2 : 0) + a * 2, -r * 1.4 + (ch ? 0.06 : 0) * (fr ? 1 : -1), 1);
      if (fr) { drv(); put('car', 'n', 0, 0, -jig, r); wh(); team(); } else { team(); drv(); put('car', 'n', 0, 0, -jig, r); wh(); }
    },
  });
  // ------------------------------------------------------------------ ker reaper: a hooded spirit of violent death with a golden harpe
  const HARPE = { tele: [[13, -47, -1.4], [15, -56, -2], [12, -64, -2.6]], atk: [[15, -58, -0.9], [9, -40, 0.85], [-1, -35, 1.9]], rec: [[6, -39, 0.7]], hurt: [[17, -50, -1.6]], mv: [[12, -42, -0.95], [12.4, -41, -0.82], [12, -40, -0.7], [11.6, -41, -0.84]] };
  defRig('ker_reaper', {
    box: [-40, -92, 40, 6], head: [0, -66], shR: 20, bar: true, top: 84, hover: 8, bob: [2.4, 1.6], hz: 0.75, stride: 400, hz0: 0.7, hz1: 0.9, beat: 1.05,
    alias: { sweep: 'atk', sickle: 'atk', attack: 'atk', swing: 'atk', windup: 'tele', aim: 'tele', arc: 'tele', float: 'mv' }, blink: { blink: 1, teleport: 1, vanish: 1, appear: 1, shimmer: 1 },
    lay: {
      // a ragged bat's wing: arm, wrist and three fingers, the skin hung between them; eight drawings of a slow beat, folding on the way up
      wing: { wing: true, box: [-4, -32, 34, 32], states: { mv: 11 }, draw(c, fr, st, f) {
        const K = WING[f], a1 = K[0] * 0.8 + 0.12, a2 = K[1] * 0.75 + 0.1, e = K[2], ex = Math.cos(a1) * 13 * e, ey = -Math.sin(a1) * 13 * e, F = [0, 0.55, 1.15].map((q, i) => { const a = a2 - q * (f > 4 && f < 8 ? 0.8 : 1), l = (15 - i * 2) * (0.7 + 0.3 * e); return [ex + Math.cos(a) * l, ey - Math.sin(a) * l]; });
        const P = [0, -4, ex, ey, F[0][0], F[0][1], lerp(F[0][0], F[1][0], 0.5) * 0.82 + ex * 0.18, lerp(F[0][1], F[1][1], 0.5) * 0.82 + ey * 0.18, F[1][0], F[1][1], lerp(F[1][0], F[2][0], 0.5) * 0.82 + ex * 0.18, lerp(F[1][1], F[2][1], 0.5) * 0.82 + ey * 0.18, F[2][0], F[2][1], lerp(F[2][0], 0, 0.45), lerp(F[2][1], 14, 0.45) - 3, 0, 14];
        kP(c, P, '#3A2E58', { sd: 2, sx: 0.4 }); for (const q of F) kLine(c, [ex, ey, q[0], q[1]], CK.ow * 0.5); kT(c, [0, 0, ex, ey, lerp(ex, F[0][0], 0.6), lerp(ey, F[0][1], 0.6)], [2.2, 1.8, 0.9], '#564684', { sd: 0, ink: CK.ow * 0.6 });
      } },
      robe: { box: [-20, -62, 20, 0], piv: [0, -56], states: { mv: 8 }, draw(c, fr, st, f) {
        const p = f / 8 * TAU, fl = (i) => Math.sin(p - i * 0.9) * 2.3, fy = (i) => Math.cos(p - i * 0.9) * 1.6; kP(c, [-9, -58, 0, -62, 9, -58, 13, -28, 15 + fl(0), -9 + fy(0), 11 + fl(1), -14, 7 + fl(2), -6 + fy(2), 3 + fl(3), -13, -1 + fl(4), -4 + fy(4), -5 + fl(5), -13, -9 + fl(6), -6 + fy(6), -12 + fl(7), -14, -15 + fl(8), -9 + fy(8), -13, -28], '#4A3A6E', { sd: 3.4, hi: [-5, -50, 2.4, 6] }); for (const x of [-4.4, 1, 6]) kLine(c, [x * 0.7, -44, x + fl(x) * 0.5, -20], CK.ow * 0.4);
      } },
      arms: { box: [-34, -92, 40, -14], piv: [0, -54], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f) {
        const robe = '#4A3A6E', T = HARPE[st] || HARPE.mv, H = T[f % T.length], d = fr ? 1 : -1, hx = d * H[0], hy = H[1], ang = H[2], lead = st === 'atk';
        const sl = (s, x, y) => { const ex = (s * 7 + x) / 2 + s * 2.4, ey = (-52 + y) / 2 + (y < -52 ? 0.6 : 2.4); kL(c, s * 7, -52, ex, ey, 2.8, 2.7, robe, { sd: 0 }); kL(c, ex, ey, x, y, 2.6, 3.2, robe, { sd: 0 }); kC(c, x, y + 0.4, 1.9, BONEC, { sd: 0, ink: CK.ow * 0.6 }); };
        // the harpe: raised in three steps over her shoulder, then swept right across at the camera, a gold streak behind the blade
        const oth = st === 'tele' ? [-12 - f, -46 - f * 2] : lead ? [-11, -45] : st === 'hurt' ? [-14, -50] : [-10, -38 + (f & 1)];
        const blade = () => {
          const sx = hx + d * Math.cos(ang) * 6, sy = hy + Math.sin(ang) * 6, k = lead && f === 1 && fr ? 1.3 : 1; kL(c, hx - d * Math.cos(ang) * 4, hy - Math.sin(ang) * 4, sx, sy, 0.9, 0.9, '#5A3A22', { sd: 0 }); c.save(); c.translate(sx, sy); c.scale(d * k, k); c.rotate(ang);
          if (lead && f < 2 && !CK.far) { c.globalAlpha *= 0.5; c.fillStyle = '#FFE9A0'; c.beginPath(); c.moveTo(20, -9); c.quadraticCurveTo(16, -26, -2, -30 + f * 4); c.quadraticCurveTo(10, -20, 14, -4); c.closePath(); c.fill(); c.globalAlpha /= 0.5; }
          kP(c, [0, -1.8, 13, -3.4, 18.4, -10, 17, -17.4, 21.6, -9, 13.6, 2.6, 0, 2], '#FFC83D', { sd: 0, ink: CK.ow * 0.66 }); c.restore();
        };
        sl(-d, d * oth[0], oth[1]); blade(); sl(d, hx, hy);
      } },
      hood: { box: [-12, -81, 12, -53], piv: [0, -57], states: { calm: 1, open: 1 }, draw(c, fr, st) {
        const Hy = -64, op = st === 'open'; kB(c, [-9, Hy + 6, -9, Hy - 6, 0, Hy - 14, 9, Hy - 6, 9, Hy + 6, 0, Hy + 8], '#4A3A6E', { sd: 2.4, hi: [-4, Hy - 8, 1.8, 2.4] });
        if (fr) { kE(c, 0, Hy, 6, 6.6, '#2E2448', { sd: 0, ink: CK.ow * 0.5 }); if (op) kE(c, 0, Hy + 4.2, 3, 2.4, BONEC, { sd: 0 }); kE(c, 0, Hy + 0.6 - (op ? 0.8 : 0), 4.4, op ? 4.4 : 5, BONEC, { sd: 1 }); const e = op ? 2 : 1.7; kEye(c, -1.8, Hy - 0.4 - (op ? 0.8 : 0), e, TEALC, 0, 0.2); kEye(c, 1.8, Hy - 0.4 - (op ? 0.8 : 0), e, TEALC, 0, 0.2); if (!CK.far) { c.fillStyle = ct().ink; c.fillRect(-1.6, Hy + 3, 3.2, op ? 1.8 : 0.7); } }
        else kLine(c, [0, Hy - 12, 0, Hy + 6], CK.ow * 0.45);
      } },
    },
    rig(Q, put) {
      const g = Q.g, k = Q.am, st = Q.st, d = Q.fr ? 1 : -1, w = st === 'tele' ? Q.u : 0, a = st === 'atk' ? Q.u : 0, tw = -w * 0.12 + (a ? Math.sin(Math.min(1, a * 1.4) * Math.PI * 0.6) * 0.2 : 0), up = Math.cos(Q.w * TAU - 3.4);
      const y = -up * 1.2 * k - w * 3 + (a ? 3 : 0), b = st === 'tele' || st === 'atk' || st === 'rec' || st === 'hurt' ? st : 'mv', f = b === 'mv' ? Q.f8 >> 1 : b === 'tele' || b === 'atk' ? Q.f3 : 0, back = () => wingsAt(Q, put, 6, -55 + y);
      if (Q.fr) back(); put('robe', 'mv', Q.f8, 0, y, g.sw * 0.03 * k + tw * 0.4 * d); if (!Q.fr) { back(); put('arms', b, f, 0, y, tw * 0.5 * d); }
      put('hood', a || st === 'hurt' ? 'open' : 'calm', 0, tw * 6 * d, y - w, g.sw * 0.04 * k + (st === 'hurt' ? 0.2 : tw * 0.4 * d)); if (Q.fr) put('arms', b, f, 0, y, tw * 0.5 * d);
    },
  });
  function wingsAt(Q, put, x, y) { const d = Q.st === 'slack' ? 10 : Q.w8, l = Q.lv ? (d < 4 ? 0.13 : -0.12) * (Q.w * 8 - Q.w8 - 0.5) * Q.am : 0; put('wing', 'mv', d, x, y, l); put('wing', 'mv', d, -x, y, -l, -1, 1); }

  // ------------------------------------------------------------------ pig (Circe's curse): a small pink pig
  defView('pig', {
    box: [-13, -25, 13, 4], head: [0, -16], shR: 9, prop: true, noCrown: true, ow: 1.5, fps: { mv: 15 },
    states: { mv: 8 },
    draw(c, view, st, f, n) {
      const g = q8(f / n), fr = view === 'front', d = fr ? 1 : -1, pink = '#FFA3C4', dk = '#F28AB0', bodyY = -9 - g.up * 1.4, leg = (x, l, z, col) => leg8(c, x, bodyY + 3, 6, 1.6, l * 1.3, z * d * 0.7, col, 'hoof', '#C25A86', Math.sign(x) * 0.4, 0);
      const F = () => { leg(-3.8, g.f0, g.zf0, fr ? pink : dk); leg(3.8, g.f1, g.zf1, fr ? pink : dk); }, H = () => { leg(-3.4, g.h0, g.zh0, fr ? dk : pink); leg(3.4, g.h1, g.zh1, fr ? dk : pink); };
      if (fr) H(); else F(); kE(c, 0, bodyY, 7.6 - g.pitch * 0.3, 6.4 + g.pitch * 0.4, pink, { sd: 1.6, hi: [-3, bodyY - 3, 1.6, 1.2] }); if (fr) F(); else H();
      if (fr) {
        const hy = bodyY - 3 + g.pitch * 1.1, e = Math.sin(g.p - 0.7) * 1.6; for (const s of [-1, 1]) kP(c, [s * 2, hy - 4.4, s * (6 + e * 0.4), hy - 7.4 - e, s * 5, hy - 2], pink, { sd: 0 });
        kC(c, 0, hy, 5, pink, { sd: 1 }); kE(c, 0, hy + 2, 2.6, 1.8, '#FF7AA8', { sd: 0 }); if (!CK.far) { c.fillStyle = ct().ink; c.beginPath(); circ(c, -0.9, hy + 2, 0.5); circ(c, 0.9, hy + 2, 0.5); c.fill(); } kEye(c, -2, hy - 1.6, 1.2, '#5A3A22'); kEye(c, 2, hy - 1.6, 1.2, '#5A3A22');
      } else {
        const e = Math.sin(g.p - 0.7) * 1.2, w = Math.sin(g.p) * 1.4; for (const s of [-1, 1]) kP(c, [s * 2, bodyY - 5, s * 5, bodyY - 9 - e, s * 4.6, bodyY - 4], pink, { sd: 0 }); c.beginPath(); c.moveTo(0, bodyY - 2); c.bezierCurveTo(3 + w, bodyY - 5, 3 + w, bodyY + 1, 0.4 + w * 0.6, bodyY - 0.4); cink(c, CK.ow * 0.6);
      }
    },
  });
  // ------------------------------------------------------------------ hydra spawn: coiled body cached; necks and heads drawn live
  const HYC = { body: '#4E9A4A', belly: '#C9D27A', frill: TEALC, mouth: MAGC };
  defView('__hydra_body', {
    box: [-38, -32, 38, 3], head: [0, -26], shR: 40, fps: { mv: 6 }, states: { mv: 8 },
    draw(c, view, st, f, n) {
      const fr = view === 'front';
      /* ANIM P3, B5: eight drawings; a wave goes through the coils from side to side, the tail follows late */
      const p = f / n * TAU, tw = Math.sin(p - 0.8) * 4, h = (i) => Math.sin(p - i * 0.9) * 1.7;
      if (!fr) kT(c, [0, -6, 10 + tw, -2, 20, -1, 28 - tw, -4], [8, 6, 4, 1.6], HYC.body, { sd: 2, sx: 1 });
      kB(c, [-30 - h(0) * 0.6, 0, -28 - h(1) * 0.7, -14 - h(1), -14, -24 - h(2), 0, -26 - h(3), 14, -24 - h(4), 28 + h(5) * 0.7, -14 - h(5), 30 + h(6) * 0.6, 0], HYC.body, { sd: 4, hi: [-12, -18 - h(2), 5, 2.4] });
      kB(c, [-18, -2, -16, -12 - h(1) * 0.7, 0, -16 - h(3) * 0.8, 16, -12 - h(5) * 0.7, 18, -2], fr ? HYC.belly : cdark(HYC.body, 0.12), { sd: 2 });
      if (!CK.far) for (let i = -2; i <= 2; i++) kLine(c, [i * 6, -13 + Math.abs(i) * 1 - h(i + 3) * 0.8, i * 6.8, -2], CK.ow * 0.4);
      if (fr) kT(c, [24, -4, 30 + tw * 0.7, -12, 26 + Math.sin(p - 1.8) * 4, -20 + Math.cos(p - 1.8) * 2.4], [3.6, 2.6, 1.2], HYC.body, { sd: 1 });
    },
  });
  defView('__hydra_head', {
    box: [-11, -11, 11, 11], head: [0, 0], shR: 6, states: { alive: 2, small: 2, stump: 1, sealed: 1 },
    draw(c, view, st, f, n) {
      const fr = view === 'front';
      if (st === 'stump' || st === 'sealed') {
        kE(c, 0, 0, 5, 4, HYC.body, { sd: 1 });
        if (st === 'sealed') { kE(c, 0, -1, 4.4, 3, '#FF7A2A', { sd: 0 }); kE(c, 0, -1.4, 2.4, 1.6, '#FFE45E', { sd: 0, ink: 0 }); }
        else kE(c, 0, -1, 3.6, 2.4, MAGC, { sd: 0 });
        return;
      }
      const sm = st === 'small' ? 0.72 : 1;
      c.save(); c.scale(sm, sm);
      // frill fan behind the head
      kP(c, [-9, 2, -10, -6, -5, -10, 0, -12, 5, -10, 10, -6, 9, 2, 0, -2], HYC.frill, { sd: 0 });
      if (fr) {
        kB(c, [-6, -2, -4.6, -7, 0, -8, 4.6, -7, 6, -2, 4.6, 5, 0, 7, -4.6, 5], HYC.body, { sd: 1.6, hi: [-2.4, -5, 1.2, 1] });
        const open = f ? 4.4 : 1.6;
        kB(c, [-4, 2, 4, 2, 2.6, 3 + open, 0, 3.6 + open, -2.6, 3 + open], MAGC, { sd: 0 });
        if (!CK.far) { c.fillStyle = '#FFFFFF'; c.beginPath(); for (const s of [-1, 1]) poly(c, [s * 3.4, 2, s * 2, 2, s * 2.8, 4]); c.fill(); }
        kEye(c, -2.6, -2.4, 1.8, '#FFE45E', 0, 0.3); kEye(c, 2.6, -2.4, 1.8, '#FFE45E', 0, 0.3);
        kBrow(c, -4.6, -5, -1.2, -4); kBrow(c, 4.6, -5, 1.2, -4);
      } else {
        kB(c, [-6, -1, -4.6, -7, 0, -8.4, 4.6, -7, 6, -1, 0, 4], HYC.body, { sd: 1.6 });
        kLine(c, [-3, -4, 0, -6, 3, -4], CK.ow * 0.4);
      }
      c.restore();
    },
  });
  defView('hydra_spawn', {
    box: [-40, -76, 40, 4], head: [0, -60], shR: 44, bar: true, fps: { mv: 6 },
    draw(c, view, st, f, n) { VD.__hydra_body.o.draw(c, view, 'mv', f * 2 % 8, 8); },
    custom: true,
  });

  // ================================================================== WORLDS B.3: the nine enemies of the new worlds
  // Same kit, same frames and the same sizes as the enemy whose behaviour they borrow, so shadows, hit rings and bars fit.
  // A foot soldier with shield and spear: the skeleton's run and blow, the look in `o` (ANIM P3: legs and body are two layers, soldierLegs / soldierTop)
  const FOOT = (id, o) => Object.assign(o, {
    topBox: [-24, -60, 24, -3],
    leg(c, s, hx, hy, kx, ky, fx, fy, w) {
      kL(c, hx, hy, kx, ky, 2.5, 2.3, o.skin, { sd: 0.9 }); kL(c, kx, ky, fx, fy - 2, 2.2 * w, 1.9 * w, o.skin, { sd: 0.6 });
      const mx = (kx + fx) / 2, my = (ky + fy) / 2 - 1; kP(c, [mx - 2.5 * w, my - 2.6, mx + 2.5 * w, my - 2.6, fx + 2.3 * w, fy - 1.4, fx - 2.3 * w, fy - 1.4], o.metal, { sd: 0.8, ink: 1.6 }); kE(c, fx + s * 0.4, fy - 1, 3.4 * w, 1.9 * w, o.boot || o.metal, { sd: 0 });
    },
    arm(c, x0, y0, ex, ey, hx, hy) { kL(c, x0, y0, ex, ey, 2.1, 1.8, o.skin, { sd: 0 }); kL(c, ex, ey, hx, hy, 1.9, 1.7, o.skin, { sd: 0 }); },
    hand(c, x, y) { kC(c, x, y, 2.1, o.skin, { sd: 0 }); },
    torso(c, fr, tw, sw) {
      const h = sw * 1.3; kP(c, [-6.8, -17, 6.8, -17, 8.2 + h, -9.4, 4 + h, -11, h * 1.3, -8.8, -4 + h, -11, -8.2 + h, -9.4], o.cloth, { sd: 1.4 });
      kB(c, [-7 + tw, -27, tw, -28.6, 7 + tw, -27, 6, -16, 0, -14.6, -6, -16], o.chest, { sd: 1.8, hi: [-3 + tw, -24.4, 1.8, 2.4] });
      if (o.chestMark) { c.save(); c.translate(tw * 0.6, 0); o.chestMark(c, fr, 0); c.restore(); }
    },
    head(c, fr, st, f, cs) { o.face(c, -34 + (st === 'tele' ? 0.8 : st === 'atk' ? 1.4 : st === 'hurt' ? -1.4 : 0), fr, cs, st); },
  });
  const GHOST = '#7CFFE0';
  defRig('shade_hoplite', SOLDIER('shade_hoplite', [-25, -58, 25, 4], FOOT('shade_hoplite', { skin: '#A79FC8', metal: '#5E5684', cloth: '#4A3E78', chest: '#7A72A6', shaft: '#4A4060', tip: '#B9B4D6',
    chestMark(q, fr, by) { kLine(q, [-4.6, -21 + by, 0, -19 + by, 4.6, -21 + by], CK.ow * 0.4); },
    back(q, fr, sw, cs, st) { const w = st === 'mv' ? cs * 2 : st === 'atk' ? -3 : 1.4; kP(q, [-6, -27, 6, -27, 9 + sw * 1.6 + w, -7 + cs, 5 + sw * 1.4 + w, -10, 1 + sw * 1.6 + w, -5.6 - cs, -4 + sw + w, -10, -9 + sw * 1.6 + w, -6.6], '#3A3060', { sd: 1.4 }); },
    shield(q, x, y, fr) {   // a round shield split by a crack, a bite out of its rim
      const P = (z) => { z.moveTo(x + 9, y); for (let i = 1; i <= 16; i++) { const a = i / 16 * TAU, r = i === 14 ? 5.4 : 9; z.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } z.closePath(); };
      cel(q, P, fr ? '#8E86B8' : '#5A4E7E', { sd: 2, hi: fr ? [x - 3, y - 3.4, 2.4, 1.6] : null }); if (fr) { kC(q, x, y, 3, '#5E5684', { sd: 0 }); kLine(q, [x + 3.6, y - 6.6, x + 1, y - 3, x + 3.4, y + 0.6, x - 1, y + 3.4, x + 0.6, y + 8], CK.ow * 0.55); } else kL(q, x - 4, y, x + 4, y, 1.1, 1.1, '#3A3060', { sd: 0 });
    },
    face(q, hy, fr, cs, st) {
      kP(q, [-2, hy - 6, -4.6 + cs * 1.4, hy - 14, cs * 1.8, hy - 16.4, 4.6 + cs * 1.4, hy - 14, 2, hy - 6], '#3A3060', { sd: 1 });
      kB(q, [-7.4, hy - 1, -6.8, hy - 7.4, 0, hy - 9.6, 6.8, hy - 7.4, 7.4, hy - 1, 6.8, hy + 5, 0, hy + 6.4, -6.8, hy + 5], '#7E76AC', { sd: 1.8, hi: [-3.4, hy - 6, 2.2, 1.2] });
      const e = st === 'atk' || st === 'tele' ? 1.25 : 1;
      if (fr) { q.fillStyle = '#1E1636'; q.beginPath(); poly(q, [-5.4, hy - 3.4, 5.4, hy - 3.4, 5, hy + 0.8, 1.8, hy + 1.2, 1.8, hy + 5.6, -1.8, hy + 5.6, -1.8, hy + 1.2, -5, hy + 0.8]); q.fill(); q.fillStyle = GHOST; q.beginPath(); ell(q, -2.9, hy - 1.2, 1.7 * e, 1.3 * e, 0.2); ell(q, 2.9, hy - 1.2, 1.7 * e, 1.3 * e, -0.2); q.fill(); q.fillStyle = '#FFFFFF'; q.beginPath(); circ(q, -2.9, hy - 1.2, 0.6 * e); circ(q, 2.9, hy - 1.2, 0.6 * e); q.fill(); }
      else kLine(q, [0, hy - 8, 0, hy + 5], CK.ow * 0.4);
    } })));
  defRig('cloud_guard', SOLDIER('cloud_guard', [-25, -60, 25, 4], FOOT('cloud_guard', { skin: '#F2C9A4', metal: '#FFC83D', cloth: '#8FC7F2', chest: '#FFFDF4', shaft: '#C98A3A', tip: '#FFC83D', boot: '#C98A3A',
    chestMark(q, fr, by) { const GOLD = '#FFC83D'; kP(q, [-6.6, -18 + by, 6.6, -18 + by, 6.6, -15.6 + by, -6.6, -15.6 + by], GOLD, { sd: 0, ink: 1.4 }); if (fr && !CK.far) kP(q, [0.8, -26 + by, -2.8, -22 + by, -0.4, -22 + by, -1.4, -19 + by, 2.8, -23 + by, 0.4, -23 + by], GOLD, { sd: 0, ink: 1 }); },
    shield(q, x, y, fr) { const GOLD = '#FFC83D', WH = '#FFFDF4'; kC(q, x, y, 8.8, fr ? WH : '#D8B070', { sd: 2, shadow: fr ? '#C9D6EA' : null, hi: fr ? [x - 3, y - 3.6, 2.2, 1.4] : null }); if (fr) { q.beginPath(); circ(q, x, y, 6.2); q.strokeStyle = GOLD; q.lineWidth = 2; q.stroke(); kP(q, [x + 1.4, y - 5.4, x - 3.6, y + 0.8, x - 0.4, y + 0.8, x - 1.6, y + 5.4, x + 3.6, y - 1, x + 0.6, y - 1], GOLD, { sd: 0, ink: 1.4 }); } else kL(q, x - 4, y, x + 4, y, 1.1, 1.1, '#8A5A2E', { sd: 0 }); },
    face(q, hy, fr, cs, st) {
      const b = cs * 1.3, GOLD = '#FFC83D', v = -cs * 0.7;   // the crest is a small cloud, blown about by the run
      cel(q, (z) => { circ(z, -4.6 + b, hy - 10.4 + v, 3.8); z.moveTo(3, hy - 13); circ(z, 0.4 + b * 1.5, hy - 13.4, 4.8); z.moveTo(8, hy - 10); circ(z, 5 + b, hy - 10.6 - v, 3.6); }, '#FFFFFF', { sd: 0 });
      q.fillStyle = '#FFFFFF'; q.beginPath(); ell(q, 0.2 + b, hy - 11.2, 5.4, 3.2); q.fill();
      if (!fr) { kB(q, [-7.2, hy - 1, -6.6, hy - 7.2, 0, hy - 9.2, 6.6, hy - 7.2, 7.2, hy - 1, 7.6, hy + 4.8, 0, hy + 3.8, -7.6, hy + 4.8], GOLD, { sd: 1.7 }); return; }
      kB(q, [-7.2, hy - 1, -6.6, hy - 7.2, 0, hy - 9.2, 6.6, hy - 7.2, 7.2, hy - 1, 6.6, hy + 4.6, 3, hy + 5, 2.6, hy + 0.8, -2.6, hy + 0.8, -3, hy + 5, -6.6, hy + 4.6], GOLD, { sd: 1.7, hi: [-3.4, hy - 6, 2.2, 1.2] });
      q.fillStyle = '#F2C9A4'; q.beginPath(); poly(q, [-5.2, hy - 3, 5.2, hy - 3, 5, hy + 0.6, 2.4, hy + 0.8, 2.2, hy + 5, -2.2, hy + 5, -2.4, hy + 0.8, -5, hy + 0.6]); q.fill(); cink(q, CK.ow * 0.5); kEye(q, -2.6, hy - 1.2, 1.9, '#2F86C8', 0, 0.2, 0.95); kEye(q, 2.6, hy - 1.2, 1.9, '#2F86C8', 0, 0.2, 0.95);
      if (st === 'atk' || st === 'hurt') { q.fillStyle = '#5A2030'; q.beginPath(); ell(q, 0, hy + 3.4, 1.4, 1.2); q.fill(); } else kLine(q, [-1.4, hy + 3.4, 1.4, hy + 3.4], CK.ow * 0.35);
    } })));
  // the Fury: black wings, snakes for hair, a bronze whip that cracks at the camera
  defRig('fury', {
    box: [-40, -40, 40, 28], head: [0, -15], shR: 11, flyer: true, beat: 2, rig: flyRig({ wx: 3, wy: -7 }),
    lay: {
      wing: { wing: true, box: [-5, -34, 40, 34], states: { mv: 11 }, draw(c, fr, st, f) { kWingE(c, f, 15.5, 14, 13, '#2E2A3E', '#6A2A3E', { n: 4, m: 3, bone: '#4E4866' }); } },
      body: { box: [-26, -34, 26, 26], states: FLYBODY, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.7, sw = Math.sin(p), cs = Math.cos(p), SK = '#C9B4C4', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt';
        const fold = a >= 0 ? 3 : 0;   // skirt and feet stream back in the attack
        kP(c, [-5.4, -1, 5.4, -1, 7 + sw - fold * 0.6, 11 - fold, 4 + sw + cs * 0.6, 9, 1.4 + sw * 1.6, 16 - fold, -1.6 + sw * 1.6, 10, -4.6 + sw - cs * 0.6, 14 - fold, -7 + sw, 8], '#7A1E34', { sd: 1.6 });
        kB(c, [-5.8, -9, 0, -11.6, 5.8, -9, 5, 1, 0, 3, -5, 1], '#9E2A40', { sd: 1.6, hi: [-2.4, -6, 1.4, 2.2] }); kP(c, [-5.4, -1.6, 5.4, -1.6, 5.4, 1, -5.4, 1], BRONZE, { sd: 0, ink: 1.5 });
        // the whip arm: drawn back and up in three steps, the lash following late; then it cracks down across her
        const d = fr ? -1 : 1, A = t >= 0 ? [[10.6, -9], [12, -16], [9.6, -23]][t] : a >= 0 ? [[7, -20], [10, -4], [3, 1]][a] : hurt ? [12, -14] : [9.6, -3 + sw * 1.4], hx = d * A[0], hy2 = A[1];
        const W = t === 0 ? [7, 3, 12, 9, 8, 15] : t === 1 ? [8, 1, 13, 8, 9, 16] : t === 2 ? [7, -6, 15, -3, 16, 8] : a === 0 ? [-6, -7, -14, -4, -18, 4] : a === 1 ? [-4, 8, -12, 15, -26, 21] : a === 2 ? [-7, 6, -14, 13, -20, 11] : [7, 5 + sw * 2, 3 + cs * 2, 12, 9 - sw * 2, 16 - cs * 1.6];
        const wp = [hx, hy2]; for (let i = 0; i < W.length; i += 2) wp.push(hx + d * W[i], hy2 + W[i + 1]);
        const other = a >= 0 ? [-10, -9] : t >= 0 ? [-10.5, -6 + t] : [-9, sw * 1.2];
        kL(c, -d * 5, -8, d * (other[0] * 0.8 - 1), -2, 1.8, 1.6, SK, { sd: 0 }); kL(c, d * (other[0] * 0.8 - 1), -2, d * other[0], other[1], 1.6, 1.4, SK, { sd: 0 });
        const ex = d * (Math.abs(A[0]) * 0.55 + 5), ey = (-8 + hy2) / 2 + 1.4; kL(c, d * 5, -8, ex, ey, 1.8, 1.6, SK, { sd: 0 }); kL(c, ex, ey, hx, hy2, 1.6, 1.5, SK, { sd: 0 });
        kT(c, wp, [1.8, 1.7, 1.4, 1], BRONZE, { sd: 0 }); kC(c, hx, hy2, 1.9, SK, { sd: 0 });
        const hy = -15 - (t >= 0 ? t * 0.8 : 0) + (a >= 0 ? 1.6 : 0) - (hurt ? 1.4 : 0), hx0 = hurt ? 1.8 : 0;
        for (let i = 0; i < 7; i++) {
          const g = -Math.PI / 2 + (i - 3) * 0.44, w = Math.sin(p + i * 1.4) * 0.3, L = (9.6 + (i % 2) * 2) * (t >= 0 ? 1 + t * 0.05 : a >= 0 ? 0.9 : 1), x1 = hx0 + Math.cos(g + w) * L, y1 = hy + Math.sin(g + w) * L;
          kT(c, [hx0 + Math.cos(g) * 4, hy + Math.sin(g) * 4, hx0 + Math.cos(g) * L * 0.6 + Math.cos(g + 1.6) * (1.6 + cs), hy + Math.sin(g) * L * 0.6 + Math.sin(g + 1.6) * (1.6 + cs), x1, y1], [1.6, 1.4, 1.2], '#4E8A5A', { sd: 0, ink: CK.ow * 0.55 }); kE(c, x1, y1, 2, 1.5, '#4E8A5A', { sd: 0, ink: CK.ow * 0.5 }, g);
        }
        if (fr) {
          kC(c, hx0, hy, 5.6, SK, { sd: 1.3, hi: [hx0 - 2, hy - 2.4, 1.4, 1] }); kEye(c, hx0 - 2.2, hy - 0.4, 2, '#FFC83D', 0, 0.3); kEye(c, hx0 + 2.2, hy - 0.4, 2, '#FFC83D', 0, 0.3); kBrow(c, hx0 - 4.4, hy - 4, hx0 - 0.8, hy - 2.4); kBrow(c, hx0 + 4.4, hy - 4, hx0 + 0.8, hy - 2.4);
          if (!CK.far) { c.fillStyle = ct().ink; c.beginPath(); ell(c, hx0, hy + 3.3, a >= 0 ? 2 : 1.4, a >= 0 || hurt ? 1.8 : t >= 0 ? 0.7 + t * 0.4 : 0.7); c.fill(); }
        } else kC(c, hx0, hy, 5.8, '#3E6E48', { sd: 1.4 });
      } },
    },
  });
  // the Empousa: a two-legged runner with hair of fire and one leg of bronze; she crouches before she leaps
  defRig('empousa', {
    box: [-22, -68, 22, 4], head: [0, -39], shR: 13, hz: 1.75, hz1: 1.87, stride: 120, alias: { crouch: 'tele', lunge: 'atk', pounce: 'atk', leap: 'atk' },
    lay: {
      legs: { box: [-14, -24, 14, 5], states: { mv: 8, stand: 1, tele: 3, atk: 3 }, draw(c, fr, st, f, n) {
        const g = gait8(st === 'mv' ? f / n : 0, true), d = fr ? 1 : -1, SK = '#E8B79A', br = fr ? 1 : -1, cr = st === 'tele' ? [3, 6, 8][f] : 0, at = st === 'atk' ? f : -1;
        for (const s of [-1, 1]) {
          const act = st !== 'mv', l = at >= 0 ? (s < 0 ? [0.5, 1.1, 0.7][at] : [0.2, 0.5, 0.2][at]) : act ? 0 : s < 0 ? g.a : g.b, z = act ? s * 0.4 : (s < 0 ? g.za : g.zb) * d, k = act ? 0 : s < 0 ? g.ka : g.kb, w = 1 + z * 0.1;
          const hy = -15 + cr * 0.86 - (at >= 0 ? [3, 7, 3][at] : 0), fx = s * (4.2 + cr * 0.35 + (at === 1 ? 2.4 : 0)), fy = -l * 8 - k * 2.6 + z * 1.7 + (at === 1 && s > 0 ? -3 : 0), kx = s * (4.4 + cr * 0.62 + l * 1.6 + (at === 1 ? 2.6 : 0)), ky = lerp(hy, fy, 0.5) - cr * 0.14 - l * 1.4;
          kT(c, [s * 3.2, hy, kx, ky, fx, fy - 1.6], [2.9, 2.5 * w, 2 * w], s === br ? BRONZE : SK, { sd: 0.9 });
          if (s === br) { kP(c, [fx - 3, fy - 4.6, fx + 3, fy - 4.6, fx + 3.8 * w, fy, fx - 3.8 * w, fy], '#B8782A', { sd: 0 }); kC(c, kx, ky, 2.6, BRONZE, { sd: 0.8 }); } else kE(c, fx + s * 0.4, fy - 1, 3.2 * w, 1.7 * w, SK, { sd: 0 });
        }
      } },
      top: { box: [-23, -66, 23, 0], piv: [0, -16], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : st === 'atk' ? 2 + f : 0.6 + f * 0.8, sw = st === 'mv' ? Math.sin(p) : 0, cs = Math.cos(p), SK = '#E8B79A', RED = '#8A2A5A', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt';
        const hy = -33 + (t >= 0 ? 1 + t : a >= 0 ? 1.4 : hurt ? -1.4 : 0), hx0 = hurt ? 1.8 : 0, lift = a === 1 ? 5 : 0;
        // her hair: tongues that flick up in turn, blown back flat in the leap
        const hair = (k, col) => { const w = (i) => 2.6 * Math.sin(p + i * 1.9), b = a >= 0 ? 5 : 0, P = [-9, 5, -13 - b, -4 - b * 0.4, -12 + w(0) - b * 0.6, -14 + b * 0.4, -6.4, -10, -3 + w(1), -23 + w(3) + b, 3.4, -12, 8 + w(2) + b * 0.6, -18 - w(1) * 0.8 + b * 0.6, 11.6 + b, -5 - b * 0.4, 9, 5, 0, 8].map((v, i) => (i % 2 ? hy + v * k : hx0 + v * k)); kP(c, P, col, { sd: 0, ink: k > 0.9 ? CK.ow * 0.8 : 0 }); };
        kP(c, [-6, -18, 6, -18, 8.6 + sw * 1.8, -8 - lift, 4.6 + cs, -10.6, 1 + sw * 1.8, -6 - lift, -3.4 + cs, -10.6, -8.6 + sw * 1.8, -7.6 - lift], RED, { sd: 1.6 });
        kB(c, [-6, -26, 0, -28, 6, -26, 4.6, -17, 0, -15.6, -4.6, -17], RED, { sd: 1.6, hi: [-2.6, -23.6, 1.4, 2.2] }); kP(c, [-5, -19, 5, -19, 5, -16.6, -5, -16.6], BRONZE, { sd: 0, ink: 1.4 });
        const arm = (s) => {
          const q = s < 0 ? 1 : -1, H = t >= 0 ? [[9.6, -13], [10.8, -11], [11.6, -14]][t] : a >= 0 ? [[14, -38], [12, -25], [7, -15]][a] : hurt ? [14, -31] : [9.4 - Math.max(0, q * sw) * 2.4, -17 - q * sw * 4.6], k = a === 1 ? 1.45 : 1, hx = s * H[0], h2 = H[1], ex = s * (Math.abs(H[0]) * 0.55 + 4.6), ey = (-24.6 + h2) / 2 + (h2 < -26 ? 0 : 2.4);
          kL(c, s * 5.4, -24.6, ex, ey, 2, 1.8, SK, { sd: 0 }); kL(c, ex, ey, hx, h2, 1.8, 1.6 * k, SK, { sd: 0 }); const m = a === 0 || hurt ? -1 : 1; for (const d of [-1, 0, 1]) kLine(c, [hx, h2, hx + (d * 2.2 + s) * k, h2 + m * 4.4 * k], CK.ow * 0.55 * k, true); kC(c, hx, h2, 2.1 * k, SK, { sd: 0 });
        };
        if (!(a >= 1 && fr)) { arm(-1); arm(1); }
        hair(1.12, '#FF6A1E'); hair(0.78, '#FFC83D');
        if (fr) {
          const o2 = a >= 0 ? 1 : hurt ? 0.6 : t >= 0 ? 0.25 * t : 0;
          kC(c, hx0, hy + 0.6, 7.4, SK, { sd: 1.4, hi: [hx0 - 2.4, hy - 2.8, 1.5, 1] }); c.fillStyle = '#FFFFFF'; c.beginPath(); ell(c, hx0 - 3, hy, 2, 1.7); ell(c, hx0 + 3, hy, 2, 1.7); c.fill(); c.fillStyle = '#C3152A'; c.beginPath(); circ(c, hx0 - 2.7, hy + 0.1, 1.3); circ(c, hx0 + 2.7, hy + 0.1, 1.3); c.fill(); kLine(c, [hx0 - 5, hy - 4, hx0 - 1.4, hy - 2.4], CK.ow * 0.6); kLine(c, [hx0 + 5, hy - 4, hx0 + 1.4, hy - 2.4], CK.ow * 0.6);
          c.fillStyle = ct().ink; c.beginPath(); ell(c, hx0, hy + 3.4 + o2 * 0.5, 2.4, 1 + o2 * 1.2); c.fill(); if (!CK.far) { c.fillStyle = '#FFFFFF'; c.beginPath(); for (const s of [-1, 1]) poly(c, [hx0 + s * 1.9, hy + 2.6, hx0 + s * 0.7, hy + 2.6, hx0 + s * 1.3, hy + 4.6]); c.fill(); }
        } else { hair(0.86, '#FF6A1E'); hair(0.5, '#FFC83D'); }
        if (a >= 1 && fr) { arm(-1); arm(1); }
      } },
    },
    rig(Q, put) {
      const g = Q.g, k = Q.am, w = Q.st === 'tele' ? Q.u : 0, at = Q.st === 'atk', j = at ? Math.sin(Math.min(1, Q.u) * Math.PI) : 0, d = Q.fr ? 1 : -1, cr = Q.st === 'tele' ? [3, 6, 8][Q.f3] * 0.86 : 0;
      const L = Q.st === 'tele' || at ? Q.st : Q.still ? 'stand' : 'mv';
      put('legs', L, L === 'mv' ? Q.f8 : L === 'stand' ? 0 : Q.f3, 0, -j * 4);
      bodyF(Q, put, 'top', g.sw * 0.9 * (at || w ? 0 : k), (at ? -[3, 7, 3][Q.f3] - j * 4 : w ? cr : (0.8 - g.bob * 2.4) * k), at ? 0.05 * d : g.sw * 0.05 * k * (w ? 0 : 1), 1 + j * 0.05 * d, 1 + j * 0.02);
    },
  });
  // Karkinos: a wide crab on six feet, one claw far bigger than the other
  defRig('crab_guard', {
    box: [-38, -46, 38, 4], head: [0, -26], shR: 16, hz: 1.7, stride: 74,
    lay: {
      legs: { box: [-30, -20, 30, 4], states: { mv: 8, stand: 1 }, draw(c, fr, st, f, n) {
        const p = st === 'stand' ? -1 : f / n;
        for (let i = 2; i >= 0; i--) for (const s of [-1, 1]) {   // three pairs, each a third of a step after the one before it: a ripple; the feet reach out and are drawn in
          const o = p < 0 ? (LG.l = 0, LG.z = 0, LG.k = 0, LG) : legAt(p + i / 3 + (s > 0 ? 0.5 : 0), 0.45, LG), l = o.l, r = o.z, fx = s * (12.4 + i * 5.2 + r * 2.3), fy = -l * 6 + (i === 0 ? 0.6 : i === 2 ? -1.2 : 0);
          kT(c, [s * (7 + i * 2), -10, s * (12.8 + i * 4.8 + r), -16 + i * 1.6 - l * 3.4, fx, fy - 0.8], [2.2, 2, 1.1], '#C23E2C', { sd: 0.7 });
        }
      } },
      top: { box: [-37, -46, 37, 3], piv: [0, -13], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.5, sw = Math.sin(p), cs = Math.cos(p), by = -13, RED = '#F2603E', DK = '#C23E2C', BL = '#FFD9B0', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt', d = fr ? 1 : -1;
        const claw = (s, k, x, y, op, r) => {
          const bx = s * 10, mx = lerp(bx, x, 0.55) + s * 3, my = lerp(by, y, 0.4) + 2.4; kT(c, [bx, by, mx, my, x, y], [2.6, 2.6, 2.4], DK, { sd: 0 });
          c.save(); c.translate(x, y); c.rotate(r * s); const X = (v) => s * v * k;
          kB(c, [X(-4), 1 * k, X(-5), -6 * k, X(-1), -13 * k, X(0.4), -6.4 * k, X(op * 1.2), -6.4 * k, X(3 + op), -12.4 * k, X(6.6), -5 * k, X(3.6), 2 * k], RED, { sd: 1.4 * k, hi: [X(-2.6), -5 * k, 1.1 * k, 2 * k] }); kLine(c, [X(0.2), -6 * k, X(0.6), -2.6 * k], CK.ow * 0.6); c.restore();
        };
        // the big claw: lifted and opened in three steps, then brought down shut, over the body, at the camera
        const B = t >= 0 ? [[21, -21, 1.8, 0.1], [22, -25, 2.4, 0.2], [19, -27, 3, -0.1]][t] : a >= 0 ? [[14, -26, 1.8, -0.9], [9, -19, 0.1, -2.2], [11, -16, 0.4, -1.8]][a] : hurt ? [25, -17, 2.6, 0.6] : [20 + cs * 1.2, -15 + sw * 2.2, 1.6 + cs * 0.5, sw * 0.08];
        const S = t >= 0 ? [-17, -13 + t * 0.6, 0.8, 0.1] : a >= 0 ? [-19, -14, 1.2, 0.3] : hurt ? [-20, -18, 1.6, 0.5] : [-17.6 - cs, -14.4 - sw * 2.2, 1 + sw * 0.4, 0];
        const big = () => claw(d, a === 1 ? 1.95 : 1.7, d * B[0], B[1], B[2], B[3]), small = () => claw(-d, 0.95, d * S[0], S[1], S[2], S[3]);
        if (!fr) { big(); small(); }
        kB(c, [-16, by + 3, -15, by - 6, -7, by - 11.4, 7, by - 11.4, 15, by - 6, 16, by + 3, 8, by + 8, -8, by + 8], RED, { sd: 2.8, hi: [-7, by - 7, 4, 1.8] });
        if (fr) {
          kB(c, [-10, by + 2.6, 10, by + 2.6, 7, by + 7.4, -7, by + 7.4], BL, { sd: 1.2 }); const m = a >= 0 || hurt ? 1.8 : 0; if (m) kE(c, 0, by + 4.8, 3.4, m, '#5A2030', { sd: 0, ink: CK.ow * 0.5 }); else kLine(c, [-3.4, by + 4.6, 0, by + 4.6 + sw * 0.7, 3.4, by + 4.6], CK.ow * 0.5);
          for (const s of [-1, 1]) { const ex = s * (5.6 + (hurt ? 2 : 0)) + sw * 0.9, ey = by - 16.4 + s * cs * 1.1 + (a >= 0 ? 2.4 : 0) - (t >= 0 ? t * 0.6 : 0); kL(c, s * 4.6, by - 9, ex, ey + 1.4, 1.4, 1.4, DK, { sd: 0 }); kEye(c, ex, ey, 3, '#FFC83D', -s * 0.2, 0.3); kBrow(c, ex + s * 3.4, ey - 4.6, ex - s * 2.6, ey - 2.6); }
          small(); big();
        } else for (const q of [[-7, -4], [0, -6.4], [7, -4], [-3.6, 0.6], [3.6, 0.6]]) kE(c, q[0], by + q[1], 1.7, 1.2, DK, { sd: 0, ink: 1.1 });
      } },
    },
    rig(Q, put) {
      const g = Q.g, k = Q.am, w = Q.st === 'tele' ? Q.u : 0, a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0, d = Q.fr ? 1 : -1;
      put('legs', Q.still ? 'stand' : 'mv', Q.still ? 0 : Q.f8, 0, 0);
      bodyF(Q, put, 'top', g.sw * 1.3 * k, (0.7 - g.bob * 1.8) * k + w * 1.6 + a * 1.4, (g.sw * 0.06) * k + (w * -0.08 + a * 0.12) * d, 1, 1);
    },
  });
  // the Triton Hunter: green beard, fins on arms and calves, a quiver of darts
  defRig('triton', {
    box: [-30, -84, 30, 4], head: [0, -62], shR: 17, hz: 1.5, stride: 120, alias: { aim: 'tele', shoot: 'atk', dodge: 'hurt' },
    lay: {
      legs: { box: [-19, -29, 19, 4], states: { mv: 8, stand: 1 }, draw(c, fr, st, f, n) {
        const stand = st === 'stand', g = gait8(stand ? 0 : f / n, true), d = fr ? 1 : -1, SK = '#5FBFA8', Z = (s) => (stand ? s * 0.5 : (s < 0 ? g.za : g.zb) * d);
        for (const s of Z(-1) > Z(1) ? [1, -1] : [-1, 1]) {
          const l = stand ? 0 : s < 0 ? g.a : g.b, z = Z(s), k = stand ? 0 : s < 0 ? g.ka : g.kb, w = 1 + z * 0.1, fx = s * 7, fy = -l * 9.6 - k * 3 + z * 2, kx = s * (7.8 + l * 1.8), ky = lerp(-24, fy, 0.5) - l * 2.4;
          kP(c, [kx + s, ky - 2, kx + s * 7.6, ky + 1 - l * 2, kx + s * 5.4, ky + 5, fx + s * 1.8, fy - 5], '#FF9E7A', { sd: 0 });
          kT(c, [s * 5, -24 - g.bob, kx, ky, fx, fy - 3], [4.6, 3.8 * w, 3 * w], SK, { sd: 1.6 }); kP(c, [fx - 3 * w, fy - 4, fx + 3 * w, fy - 4, fx + s * 6 * w, fy - 0.4, fx, fy + 0.6, fx - s * 4 * w, fy], '#2F8A82', { sd: 0 });
        }
      } },
      top: { box: [-29, -84, 29, -10], piv: [0, -26], states: { mv: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.6, sw = st === 'mv' ? Math.sin(p) : 0, cs = Math.cos(p), SK = '#5FBFA8', FIN = '#FF9E7A', BRD = '#2E8A4E', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt', d = fr ? -1 : 1, tw = (t >= 0 ? -(t + 1) * 0.7 : a >= 0 ? 1.6 : 0) * -d;
        if (!fr) { kP(c, [3, -52, 11, -49, 6, -27, -1, -30], '#8A5A3A', { sd: 1.4 }); for (let i = 0; i < 3; i++) kL(c, 5 + i * 2.4, -51, 7.4 + i * 3, -60 + i, 0.7, 0.7, '#F2E6CC', { sd: 0 }); }
        const h = sw * 2 + cs * 0.6; kP(c, [-8.4, -29, 8.4, -29, 10 + h, -17, 5 + h * 0.5, -20, h * 1.3, -15.6, -5 + h * 0.5, -20, -10 + h, -16.6], '#C9A063', { sd: 1.8 });
        kB(c, [-11 + tw, -48, tw, -51, 11 + tw, -48, 8, -28, 0, -25.6, -8, -28], SK, { sd: 2.6, hi: [-5 + tw, -43, 2.6, 3.4] });
        if (fr) { kLine(c, [-5 + tw, -38, tw, -36.4, 5 + tw, -38], CK.ow * 0.5); kLine(c, [0, -35, 0, -30], CK.ow * 0.45); kL(c, -8 + tw, -47, 7, -31, 1.3, 1.3, '#8A5A3A', { sd: 0 }); } else if (!CK.far) for (const q of [[-5, -41], [-1, -43], [-4, -35], [0, -37]]) { c.beginPath(); c.arc(q[0], q[1], 2, 0.2, Math.PI - 0.2); cink(c, 1); }
        // the throwing arm: back and up in three steps behind the ear, over the top, down across the body; the other points at the target, then is pulled in
        const T = t >= 0 ? [[17, -44, -0.1], [19.4, -53, -0.5], [15.6, -62, -0.9]][t] : a >= 0 ? [[10, -62, 9], [7, -40, 9], [-3, -26, 9]][a] : hurt ? [19, -44, -0.7] : st === 'rec' ? [9, -26, 9] : [14.4 + cs * 0.4, -29 + sw * 4, 0.2 - sw * 0.12];
        const U = t >= 0 ? [16.5 - t * 1.4, -40 - t * 3] : a >= 0 ? [13 - a * 1.6, -31] : hurt ? [18, -39] : [14 + cs * 0.4, -29 - sw * 4], hx = d * T[0], h2 = T[1];
        const arm = (q, x, y) => { const up = y < -46, ex = q * (Math.abs(x) * 0.42 + 9.4), ey = (-46 + y) / 2 + (up ? 5 : 1); kP(c, [ex, ey - 3, ex + q * 7, ey + (up ? 3 : 1), ex, ey + 5], FIN, { sd: 0 }); kT(c, [q * 9.4 + tw, -46, ex, ey, x, y], [3.6, 3.1, 2.6], SK, { sd: 1.2 }); kC(c, x, y, 3, SK, { sd: 0.8 }); };
        const dart = () => { if (T[2] === 9) return; c.save(); c.translate(hx, h2); c.rotate(T[2] * d); kL(c, 0, 8, 0, -12, 1, 1, '#F2E6CC', { sd: 0 }); kP(c, [-2.6, -12, 0, -19, 2.6, -12], BRONZE, { sd: 0 }); kP(c, [-2.6, 11, 0, 5, 2.6, 11], FIN, { sd: 0 }); c.restore(); };
        arm(-d, -d * U[0], U[1]); if (!(fr && a >= 1)) { arm(d, hx, h2); dart(); }
        const hy = -58 + (a >= 0 ? 1.8 : t >= 0 ? -0.6 * t : hurt ? -1.6 : 0), x0 = hurt ? -d * 2 : 0;
        for (const s of [-1, 1]) kP(c, [x0 + s * 6, hy - 3, x0 + s * (14 + cs), hy - 9 - cs * 1.4, x0 + s * 12.6, hy - 2, x0 + s * 13.6, hy + 3 + cs, x0 + s * 6.4, hy + 3], FIN, { sd: 1 });
        kC(c, x0, hy, 8.6, SK, { sd: 2, hi: [x0 - 3.2, hy - 4, 2, 1.4] });
        kP(c, [x0 - 7.6, hy - 4, x0 - 5 + cs * 0.6, hy - 11, x0 - 2.6, hy - 7.4, x0 + cs * 1.2, hy - 15, x0 + 2.6, hy - 7.4, x0 + 5 + cs * 0.6, hy - 11, x0 + 7.6, hy - 4], FIN, { sd: 1.4 });
        if (fr) {
          const w = sw * 1.8 + (a >= 0 ? 2.6 : 0), v = cs * 0.8; kB(c, [x0 - 7.4, hy + 0.8, x0 - 3, hy + 2.4, x0 + 3, hy + 2.4, x0 + 7.4, hy + 0.8, x0 + 7.4, hy + 9, x0 + 4 + w, hy + 17 + v, x0 + w * 1.4, hy + 20.4 - v, x0 - 4 + w, hy + 17 - v, x0 - 7.4, hy + 9], BRD, { sd: 2 }); kLine(c, [x0 - 3, hy + 8, x0 - 2 + w, hy + 15], CK.ow * 0.45); kLine(c, [x0 + 3, hy + 8, x0 + 2 + w, hy + 15], CK.ow * 0.45);
          if (!CK.far) { c.fillStyle = '#7A1E2A'; c.beginPath(); ell(c, x0, hy + 5.2, 2.2, a >= 0 || hurt ? 2.2 : t >= 0 ? 1 + t * 0.4 : 1); c.fill(); }
          kEye(c, x0 - 3.3, hy - 1.6, 2.5, '#FFC83D', 0, 0.2); kEye(c, x0 + 3.3, hy - 1.6, 2.5, '#FFC83D', 0, 0.2); kBrow(c, x0 - 6.6, hy - 5.8, x0 - 1.2, hy - 4); kBrow(c, x0 + 6.6, hy - 5.8, x0 + 1.2, hy - 4);
        } else { kB(c, [x0 - 7.8, hy + 1, x0 - 7, hy - 6, x0, hy - 8, x0 + 7, hy - 6, x0 + 7.8, hy + 1, x0 + 4, hy + 9, x0, hy + 7, x0 - 4, hy + 9], BRD, { sd: 1.6 }); kP(c, [x0 - 2, hy - 7, x0, hy - 15, x0 + 2, hy - 7, x0, hy + 5], FIN, { sd: 0 }); }
        if (fr && a >= 1) arm(d, hx, h2);
      } },
    },
    rig(Q, put) {
      const g = Q.g, k = Q.am, w = Q.st === 'tele' ? Q.u : 0, a = Q.st === 'atk' ? Math.sin(Math.min(1, Q.u * 1.7) * Math.PI * 0.62) : 0, d = Q.fr ? 1 : -1;
      put('legs', Q.still ? 'stand' : 'mv', Q.still ? 0 : Q.f8, 0, 0);
      bodyF(Q, put, 'top', g.sw * 1.2 * k, (1.2 - g.bob * 3) * k + w * 1.4 + a * 1.6, g.sw * 0.04 * k + (w * 0.09 - a * 0.1) * -d * -1, 1 + a * 0.03 * d, 1);
    },
  });
  // the wild hippocamp: a horse to the ribs, a fish's tail coiling behind, spray at the hooves
  defRig('hippocamp', {
    box: [-30, -84, 30, 6], head: [0, -60], shR: 22, hz: 1.7, stride: 150, hz1: 1.9, fastAtk: true, alias: { paw: 'tele', aim: 'tele', ram: 'charge' },
    states: { mv: 4, charge: 4, tele: 3, atk: 3, rec: 1, hurt: 1 }, rig: horseRig({ bob: 1.8 }),
    lay: {
      body: { box: [-22, -72, 30, 6], states: { mv: 8, stand: 1, tele: 3 }, draw(c, fr, st, f, n) {
        const g = q8(st === 'mv' ? f / n : 0), mv = st === 'mv', COAT = '#58B4CC', DK = '#4596AC', TAIL = '#2F86A0', FIN = '#FF9E7A', by = -30 - (mv ? g.up * 1.8 : 0), rx = 11.8 - (mv ? g.pitch * 0.5 : 0), d = fr ? 1 : -1, a = mv ? g.p : f * 0.9, s1 = Math.sin(a - 0.4) * 2.6, s2 = Math.sin(a - 1.3) * 3.6, s3 = Math.sin(a - 2.2) * 4.4;
        const paw = st === 'tele' ? [[1, 0.6], [0.45, 1], [0.05, -0.9]][f] : null;
        const tail = (k) => {   // a wave runs down the coil and out through the fin
          kT(c, [0, by + 3, -5 + s1, by + 14, 6 + s1 * 0.4, -9, 16 + s2 * 0.6, -12, 17 + s2, -25], [9.4 * k, 8 * k, 6 * k, 4.4, 2.6], TAIL, { sd: 2.6, sx: 1 });
          const x = 17 + s2; kP(c, [x, -23, x - 9 + s3 * 0.5, -36 + s3 * 0.6, x - 0.4 + s3 * 0.4, -32, x + 3 + s3 * 0.7, -41, x + 5 + s3 * 0.4, -31, x + 11 + s3 * 0.3, -31 - s3 * 0.6, x + 3, -22], FIN, { sd: 1.4 });
        };
        const leg = (s) => leg8(c, s * 7, by + 6, 25, 2.9, mv ? (s < 0 ? g.f0 : g.f1) : paw && s < 0 ? paw[0] : 0, (mv ? (s < 0 ? g.zf0 : g.zf1) : paw && s < 0 ? paw[1] : 0.3) * d, fr ? COAT : DK, 'hoof', '#1F5F7A', s, s * 0.6);
        const spray = () => { for (const s of [-1, 1]) { const q = mv ? ((s < 0 ? f : f + 7) % 8) / 8 : paw && s < 0 ? f / 3 : -1; if (q < 0) continue; const u = q > 0.62 ? (q - 0.62) / 0.38 : q < 0.25 ? 0.6 + q * 1.6 : -1; if (u < 0) continue; for (let i = 0; i < 3; i++) kC(c, s * (8 + i * 3 + u * 4), -1.6 - Math.sin(u * Math.PI) * (3 + i * 2.6), Math.max(0.5, (3.2 - i * 0.6) * (1 - u * 0.55)), '#FFFFFF', { sd: 0, ink: 1.4 }); } };
        if (fr) { tail(1); kE(c, 0, by, rx, 12.4 + (mv ? g.pitch * 0.6 : 0), COAT, { sd: 2.8, hi: [-4.4, by - 5, 3, 2.4] }); for (const y of [2, 6.4]) kLine(c, [-5, by + y, 0, by + y + 1.8, 5, by + y], CK.ow * 0.45); leg(-1); leg(1); spray(); }
        else { leg(-1); leg(1); kE(c, 0, by, rx, 12, COAT, { sd: 2.8, hi: [-5, by - 5, 2.8, 2] }); spray(); tail(0.6); }
      } },
      head: { box: [-15, -78, 15, -26], piv: [0, -36], states: { calm: 2, low: 2, toss: 1 }, draw(c, fr, st, f) {
        const COAT = '#58B4CC', MANE = '#E8FFFB', FIN = '#FF9E7A', low = st === 'low', toss = st === 'toss', w = f ? 1.5 : -1.5;
        if (fr) {
          const hy = -47; for (const s of [-1, 1]) kP(c, [s * 4.4, hy - 2, s * (13 + (low ? 1.6 : 0)), hy - 9 + (low ? 5 : 0) + w * 0.5 * s, s * 11.4, hy - 1 + (low ? 2 : 0), s * 13, hy + 5 + w * 0.5 * s, s * 5, hy + 5], FIN, { sd: 1.2 });
          kB(c, [-5.8, hy - 6, 0, hy - 9, 5.8, hy - 6, 6.2, hy + 6, 0, hy + 14.4, -6.2, hy + 6], COAT, { sd: 2.2, hi: [-2.6, hy - 3, 1.6, 2.6] }); kE(c, 0, hy + 10, 4.8, 3.7, '#A8E4EC', { sd: 0.8 }); if (toss) kE(c, 0, hy + 12.6, 2.6, 1.6, '#1F5F7A', { sd: 0, ink: CK.ow * 0.4 });
          if (!CK.far) { c.fillStyle = ct().ink; c.beginPath(); circ(c, -1.7, hy + 10.4, low ? 1.2 : 0.9); circ(c, 1.7, hy + 10.4, low ? 1.2 : 0.9); c.fill(); }
          for (const s of [-1, 1]) kP(c, low || toss ? [s * 3, hy - 6.4, s * 9, hy - 10.4, s * 6, hy - 4.4] : [s * 2.4, hy - 7, s * 5.4, hy - 14 + (f && s > 0 ? 1.2 : 0), s * 6.4, hy - 5.6], COAT, { sd: 0 });
          kEye(c, -3.3, hy + 0.6, 2.4, '#FFC83D', 0.3, 0.2); kEye(c, 3.3, hy + 0.6, 2.4, '#FFC83D', -0.3, 0.2); kBrow(c, -5.6, hy - 2.8, -1.2, hy - 1.2); kBrow(c, 5.6, hy - 2.8, 1.2, hy - 1.2);
          const u = low ? 3 : 0; kP(c, [-3, hy - 3, -4 + w, hy - 12 + u, -1, hy - 9.6, 1 + w, hy - 18 + u * 1.6, 2.4, hy - 9.6, 4.4 + w, hy - 12 + u, 3, hy - 3, 0, hy - 0.6], MANE, { sd: 1.2 });
        } else { const hy = -48; kE(c, 0, hy, 5.4, 6, COAT, { sd: 1.4 }); for (const s of [-1, 1]) kP(c, [s * 1.8, hy - 4, s * (low ? 7.4 : 4.8), hy - (low ? 8 : 11), s * 5.4, hy - 2.6], COAT, { sd: 0 }); kP(c, [-5, hy - 3, -3 + w, hy - 11, 0, hy - 7, 3 + w, hy - 13, 5, hy - 3, 6 + w * 0.6, hy + 10, w, hy + 16, -6 + w * 0.6, hy + 10], MANE, { sd: 1.2, ink: CK.ow * 0.8 }); }
      } },
    },
  });
  // Hephaestus's golden hound: plates, joints and rivets
  defRig('gold_hound', {
    box: [-20, -50, 20, 5], head: [0, -28], shR: 14, hz: 2.05, stride: 120, hz0: 1.2, hz1: 2.25, alias: { crouch: 'tele', lunge: 'atk', pounce: 'atk', leap: 'atk' }, rig: houndRig({}),
    lay: {
      body: { box: [-13, -44, 13, 5], states: HOUND, draw(c, fr, st, f, n) {
        const P = houndPose(st, f, n, fr ? 1 : -1), by = P.by - 1, AU = '#FFC83D', DK = '#C98A1E', q = P.sq;
        const leg = (x, y, w, l, z, col, s, sp) => { const fx = x + s * sp, fy = -l * 6.4 + z * 1.7, k = 1 + z * 0.14, kx = lerp(x, fx, 0.5) + s * (1.6 + l * 2), ky = lerp(y, fy, 0.48) - l * 1.6; kL(c, x, y, kx, ky, w, w * 0.85, col, { sd: 0.8 }); kL(c, kx, ky, fx, fy - 1, w * 0.85 * k, w * 0.75 * k, col, { sd: 0 }); kC(c, kx, ky, w * 0.9, DK, { sd: 0, ink: 1.4 }); kE(c, fx, fy - 0.8, w * 1.25 * k, w * 0.74 * k, DK, { sd: 0 }); };
        const fore = (s) => leg(s * 5.8, by + 3, 2.5, s < 0 ? P.f0 : P.f1, s < 0 ? P.zf0 : P.zf1, fr ? AU : DK, s, P.sp * 0.5 + 0.4), hind = (s) => leg(s * 5, by + 3, fr ? 2.1 : 2.6, s < 0 ? P.h0 : P.h1, s < 0 ? P.zh0 : P.zh1, fr ? DK : AU, s, P.sp);
        if (fr) { hind(-1); hind(1); kP(c, [-8, by - 5 * q, -4, by - 8 * q, 4, by - 8 * q, 8, by - 5 * q, 8.4 / q, by + 3, 4, by + 7.4 * q, -4, by + 7.4 * q, -8.4 / q, by + 3], AU, { sd: 2.2, hi: [-3.6, by - 4, 1.8, 1.2] }); kLine(c, [-4, by + 3, 0, by + 5, 4, by + 3], CK.ow * 0.5); fore(-1); fore(1); } else {
          fore(-1); fore(1); kP(c, [-8.6 / q, by - 1, -6, by - 7 * q, 0, by - 5.6 * q, 6, by - 7 * q, 8.6 / q, by - 1, 6, by + 6 * q, -6, by + 6 * q], AU, { sd: 2.2, hi: [-4, by - 3.6, 1.8, 1.2] }); kLine(c, [0, by - 5, 0, by + 5], CK.ow * 0.5); for (const s of [-1, 1]) kC(c, s * 4.6, by, 1.1, DK, { sd: 0, ink: 1 }); hind(-1); hind(1);
          const a = st === 'mv' ? P.g.p : f * 1.7; let y = by - 5; for (let i = 0; i < 4; i++) { kC(c, Math.sin(a - 0.4 - i * 0.7) * i * 1.3, y, 2.3 - i * 0.3, i & 1 ? DK : AU, { sd: 0, ink: 1.6 }); y -= st === 'atk' ? 2.4 : 3.6; }
        }
      } },
      head: { box: [-12, -43, 12, -12], piv: [0, -20], states: { calm: 2, low: 1, open: 2 }, draw(c, fr, st, f) {
        const AU = '#FFC83D', DK = '#C98A1E', low = st === 'low', op = st === 'open', hy = fr ? -25 : -24;
        if (fr) {
          const open = op ? (f ? 3.4 : 5.6) : low ? 1.2 : 1.8 + f;
          for (const s of [-1, 1]) kP(c, low || op ? [s * 2, hy - 4, s * 10.4, hy - 11.4, s * 9.4, hy - 1.4] : [s * 1.4, hy - 5, s * (6.4 + f * 0.8), hy - 15.4 + f * 1.4, s * 9.6, hy - 2.6], AU, { sd: 0, ink: CK.ow * 0.75 });
          kP(c, [-3.8, hy + 1.6, 3.8, hy + 1.6, 3, hy + 3 + open, -3, hy + 3 + open], DK, { sd: 0 }); if (!CK.far) { c.fillStyle = '#FF7A2A'; c.fillRect(-2.2, hy + 1.8, 4.4, open * 0.7); c.fillStyle = '#FFFFFF'; c.beginPath(); for (const s of [-1, 1]) poly(c, [s * 3.4, hy + 1.6, s * 1.8, hy + 1.6, s * 2.6, hy + (op ? 5 : 4)]); c.fill(); }
          kP(c, [-7.6, hy - 3.4, -4.6, hy - 7, 4.6, hy - 7, 7.6, hy - 3.4, 5, hy + 1.4, 3.4, hy + 3.2, -3.4, hy + 3.2, -5, hy + 1.4], AU, { sd: 1.7, hi: [-3, hy - 5, 1.8, 0.9] }); kLine(c, [0, hy - 7, 0, hy - 2.4], CK.ow * 0.45); kE(c, 0, hy + 0.4, 2, 1.3, ct().ink, { sd: 0, ink: 0 });
          kEye(c, -3.6, hy - 2.8, 1.8, '#5CF2D6', 0.2, 0.2); kEye(c, 3.6, hy - 2.8, 1.8, '#5CF2D6', -0.2, 0.2); kBrow(c, -6, hy - 5.4, -1.8, hy - 4); kBrow(c, 6, hy - 5.4, 1.8, hy - 4);
        } else { for (const s of [-1, 1]) kP(c, [s * 1, hy - 3, s * (low || op ? 8.4 : 5.6 + f * 0.8), hy - (low || op ? 9.4 : 13.4 - f), s * 8.4, hy - 1], AU, { sd: 0, ink: CK.ow * 0.75 }); kE(c, 0, hy, 5.6, 4.8, AU, { sd: 1.2 }); }
      } },
    },
  });
  // the storm eagle: dark, pale-headed, sparks at the tips of its wings
  defRig('storm_eagle', {
    box: [-34, -30, 34, 24], head: [0, -8], shR: 9, flyer: true, ow: 2, beat: 2.2, alias: { drop: 'atk', feather: 'atk', shoot: 'atk' },
    rig: flyRig({ wx: 3, wy: -2, heave: 2.2 }),
    lay: {
      wing: { wing: true, box: [-4, -30, 34, 30], states: { mv: 11 }, draw(c, fr, st, f) {
        kWingE(c, f, 12.4, 11.4, 11, '#4E4A6E', '#2E2C4A', { n: 5, m: 3, bone: '#6A5E86' });
        const K = WING[f], tx = (Math.cos(K[0]) * 12.4 + Math.cos(K[1]) * 11.4) * K[2] + Math.cos(K[1]) * 7, ty = (-Math.sin(K[0]) * 12.4 - Math.sin(K[1]) * 11.4) * K[2] - Math.sin(K[1]) * 7, j = f % 2 ? 1 : -1, z = (f % 3) * 0.4 + 0.9;
        if (f < 9) kP(c, [tx - 1.6, ty - 5 * j * z, tx + 2, ty - 0.6, tx, ty + 0.4, tx + 3.4, ty + 5 * j * z, tx - 1.4, ty + 1.4, tx + 0.2, ty], '#FFE36B', { sd: 0, ink: 0.8 });
      } },
      body: { box: [-10, -23, 10, 18], states: FLYBODY, draw(c, fr, st, f, n) {
        const p = st === 'mv' ? f / n * TAU : 0.6, sw = Math.sin(p), cs = Math.cos(p), BD = '#6A5E86', t = st === 'tele' ? f : -1, a = st === 'atk' ? f : -1, hurt = st === 'hurt', x0 = hurt ? 1.8 : 0, hy = -9 - (t >= 0 ? t * 0.8 : 0) + (a >= 0 ? 1.6 : 0) - (hurt ? 1.2 : 0);
        if (!fr) kP(c, [-4.6, 4, -5.4 - cs, 13, sw * 0.8, 11, 5.4 + cs, 13, 4.6, 4], '#F4EFE2', { sd: 1 });
        const leg = (s) => { const y = a === 1 ? 12.5 : a >= 0 ? 10.5 : 8.4 - (t >= 0 ? t : 0) + s * sw * 0.8, x = s * (3 + (a >= 0 ? 1.6 : 0)), k = a === 1 ? 1.5 : 1; kL(c, s * 2.4, 4.6, x, y, 1.2, 1, '#FFC83D', { sd: 0 }); for (const d of [-1, 0, 1]) kLine(c, [x, y, x + d * 1.7 * k, y + 2.6 * k], CK.ow * 0.5 * k, true); };
        if (fr && a !== 1) { leg(-1); leg(1); }
        kE(c, 0, 0, 5.8, 7, BD, { sd: 1.6, hi: [-2, -2.4, 1.2, 1.8] }); if (!CK.far) for (const q of [[-2, 0], [1.6, -0.6], [0, 2.6]]) kLine(c, [q[0] - 1, q[1], q[0], q[1] + 1, q[0] + 1, q[1]], CK.ow * 0.3);
        if (fr) {
          if (a === 1) { leg(-1); leg(1); }
          kP(c, [x0 - 4.4, hy - 3, x0 - 2.4 + sw * 0.8, hy - 9 - (t >= 0 ? t : 0), x0 + 0.4, hy - 5.4, x0 + 3 + sw * 0.8, hy - 9.4 - (t >= 0 ? t : 0), x0 + 4.6, hy - 3], '#F4EFE2', { sd: 0, ink: CK.ow * 0.7 }); kC(c, x0, hy, 6.8, '#F4EFE2', { sd: 1.6, shadow: '#C9BCD6' });
          for (const q of [-1, 1]) { c.fillStyle = '#FFC83D'; c.beginPath(); circ(c, x0 + q * 3.1, hy - 0.8, 1.7); c.fill(); c.fillStyle = ct().ink; c.beginPath(); circ(c, x0 + q * 2.9, hy - 0.6, 0.9); c.fill(); kLine(c, [x0 + q * 5.4, hy - 3.6, x0 + q * 1.3, hy - 1.9], CK.ow * 0.6); }
          const op = a >= 0 || hurt ? 2.2 : 0; if (op) kP(c, [x0 - 1.6, hy + 3.6, x0 + 1.6, hy + 3.6, x0, hy + 7.6 + op], '#B8503A', { sd: 0, ink: CK.ow * 0.5 }); kP(c, [x0 - 2.4, hy + 1, x0 + 2.4, hy + 1, x0 + 0.7, hy + 7.6 - op, x0 - 0.7, hy + 7.6 - op], '#FFC83D', { sd: 0, ink: CK.ow * 0.6 });
        } else kC(c, x0, hy + 1, 4.8, '#F4EFE2', { sd: 1.2 });
      } },
    },
  });
  const NEWFOE = { shade_hoplite: 1, fury: 1, empousa: 1, crab_guard: 1, triton: 1, hippocamp: 1, cloud_guard: 1, gold_hound: 1, storm_eagle: 1 };
  // ================================================================== RESTYLE P3: view-sprite runtime (RESTYLE §2.1 caching, D4)
  // Cache key: 'ev:<id>:<view>:<anim>:<frame>:<variant>@<pxBucket>' ('ef:' for the simplified far sprites, drawn when
  // k < CARTOON.farSpriteK CSS px per unit). pxBucket is the half-octave bucket of the device px per world unit
  // (s.px = k·dpr·Z, else read from the transform): 2^(round(2·log2(px·4))/2)/4, so a sprite is never upscaled by more
  // than ≈19%. Buckets are capped so no sprite canvas exceeds VW.maxSide px (above it the sprite is upscaled).
  //
  // Budget (recomputed for the views, RESTYLE §2.1). Working set while fighting, per device class:
  //   ids on screen ≈ 6 × views 2 × frames ≈ 5 live (4 cycle + 1 transient) × variants ≈ 1.5 (normal + hit flash /
  //   rear outline) × buckets in use at once ≈ 3 (of the ≈6 half-octaves between the horizon and the rear band)
  //   = 270 sprites. Mean sprite area ≈ 4500 u² (small foes 2500, big ones 12000) × bucket² (desktop dpr 1–2: mean
  //   px ≈ 1.6 → 2.6 px²/u²; phone dpr 2: mean px ≈ 2.2 → 4.8) → ≈ 12 k px desktop, ≈ 22 k px phone per sprite
  //   → ≈ 3.2 M px desktop, ≈ 5.9 M px phone, plus the backdrop (ridge tile 2·W·ridgeH, clouds, props: ≈ 2 M px) and
  //   art_world's older side-view sprites still used by props. So the shared LRU budget is 12 M px (48 MB) on desktop
  //   and 9 M px (36 MB) on phones (it was 6 M / 3 M for the side view). Entries drawn in the last 1.5 s are never
  //   evicted, so a larger working set only grows past it softly.
  const VW = { maxSide: 640, hist: Object.create(null), seen: Object.create(null), warm: [], warmKey: '', warned: 0, frameT: -1 };
  function pxBucket(px) {
    px = Math.max(0.05, +px || 1);
    return Math.round(Math.pow(2, Math.round(2 * Math.log2(px * 4)) / 2) / 4 * 1e4) / 1e4;
  }
  function viewRes(o, px) {
    const S = Math.max(o.bw, o.bh);
    let b = pxBucket(px);
    while (b > 0.25 && b * S > VW.maxSide) b /= Math.SQRT2;
    return Math.max(0.25, Math.round(b * 1e4) / 1e4);
  }
  // PLAYTEST1 §4.3: with enemies approaching through depth, a sprite family uses only the ladder {0.5, 0.75, 1, 2, 3}
  // (0.75 serves the far band), and each enemy keeps its bucket while the need stays within ±30% of it (stored on the
  // enemy's persistent draw state), so an approaching pack crosses few bucket changes, all pre-warmed by warmEnemy.
  const EBL = [0.5, 0.75, 1, 2, 3];
  const EB = { changes: 0 };
  function capRes(o, b) {
    const S = Math.max(o.bw, o.bh);
    while (b > 0.25 && b * S > VW.maxSide) b /= Math.SQRT2;
    return Math.max(0.25, Math.round(b * 1e4) / 1e4);
  }
  function enemyResH(o, px, s, key, view) {
    let li = -1;
    const keep = s && s !== NO && s.__ebId === key && s.__ebV === view;
    if (keep) {
      li = s.__eb;
      const b = EBL[li];
      if (px > b * 1.3 || px < b * 0.7) { const l2 = pickLadder(EBL, px); if (l2 !== li) { li = l2; EB.changes++; } }
    } else li = pickLadder(EBL, px);
    if (s && s !== NO && Object.isExtensible(s)) { s.__ebId = key; s.__ebV = view; s.__eb = li; }
    return capRes(o, EBL[li]);
  }
  const VTINT = Object.assign({ ink: { col: CT.ink, a: 1, mode: 'source-in' } }, TINTS);
  // a numeric memo in front of viewFrame (no key strings built per frame): far, state, frame, variant, resolution
  const VFM = { st: Object.create(null), nst: 0, va: Object.create(null), nva: 0 };
  /* ANIM P3: while the game runs, at most two new foe pictures are made in one frame. One that is missing beyond that is queued, and for that frame its nearest sister stands in: the same picture at another size, else another step of the same movement; a flash, a tint or a splinter waits */
  const BUD = { on: false, t: -1, n: 0, late: 0 }, NOPIC = { canvas: null, w: 0, h: 0, ax: 0, ay: 0 };
  function budgetTick(n) { if (BUD.t !== CC.tick) { BUD.t = CC.tick; BUD.n = 0; } BUD.n += n; }
  function standIn(o, st, f, variant, res, far) {
    const id = ':' + o.vid + ':' + o.view + ':' + st + ':', p0 = far ? 'ef' : 'ev', at = (p, g, v, r) => { const e = CACHE.get(p + id + g + ':' + v + '@' + r); return e && e.canvas ? e : null; };
    if (at(p0, f, variant, res)) return null;
    budgetTick(0); const need = variant === 'n' || at(p0, f, 'n', res) ? 1 : 2;
    if (BUD.n < 2) { BUD.n += need; return null; }
    let e = null; BUD.late++;
    if (EW.q.length < 400) EW.q.unshift([o, st, f, res, far, variant]);
    for (let i = 0; i < EBL.length && !e; i++) { const r = capRes(o, EBL[EBL.length - 1 - i]); if (r !== res) e = at(p0, f, variant, r); }
    if (!e) e = at(far ? 'ev' : 'ef', f, variant, res);
    if (e || o.vid.charCodeAt(0) === 95 || (variant !== 'n' && variant !== 't')) { if (e) e.used = CC.tick; return e || NOPIC; }
    const n = o.states[st] || 1; for (let d = 1; d < n && !e; d++) e = at(p0, (f + d) % n, variant, res) || at(p0, (f - d + n) % n, variant, res);
    if (!e && variant === 't') e = at(p0, f, 'n', res);
    if (e) e.used = CC.tick;
    return e;   // null: nothing like it is there yet, so it is made after all
  }
  function viewFrame(o, st, f, variant, res, far) {
    const si = VFM.st[st] != null ? VFM.st[st] : (VFM.st[st] = VFM.nst++);
    const vi = VFM.va[variant] != null ? VFM.va[variant] : (VFM.va[variant] = VFM.nva++);
    const mk = (((far ? 1 : 0) * 64 + si) * 64 + (f & 63)) * 64 + vi;
    const rk = Math.round(res * 1e4);
    const M = o.__vfm || (o.__vfm = new Map());
    let row = M.get(mk);
    if (row && row.rk === rk && row.e.canvas) { row.e.used = CC.tick; return row.e; }
    if (BUD.on) { const q = standIn(o, st, f, variant, res, far); if (q) return q; }
    const e = viewFrame0(o, st, f, variant, res, far);
    if (!row) { row = { rk, e }; M.set(mk, row); } else { row.rk = rk; row.e = e; }
    return e;
  }
  /* ANIM P3: a picture gets no more room than its drawing needs (a leg layer or a folded wing fills a third of the box the whole figure was given). The drawing is asked once with a
   * context that draws nothing and only notes how far its lines reach; clipped shading counts as far as the clip. Whole box if anything unknown is asked of it. */
  const SPY = (() => {
    let a, b, c, d, e, f, K, S, P, B, bad; const INF = 1e9, no = () => {};
    const box = () => [INF, INF, -INF, -INF], grow = (q, x, y) => { if (x < q[0]) q[0] = x; if (y < q[1]) q[1] = y; if (x > q[2]) q[2] = x; if (y > q[3]) q[3] = y; };
    const pt = (x, y) => { if (!(isFinite(x) && isFinite(y))) return; grow(P, a * x + c * y + e, b * x + d * y + f); }, rc = (x, y, w, h) => { pt(x, y); pt(x + w, y); pt(x, y + h); pt(x + w, y + h); };
    /* a curve reaches only as far as its own bend, not to its handles (a figure's box is an eighth smaller for it) */
    let X0 = NaN, Y0 = 0; const to = (x, y) => { X0 = a * x + c * y + e; Y0 = b * x + d * y + f; pt(x, y); }, ends = (p, q, r, s, two) => {   // the turning points 0..1 of one coordinate
      if (two) { const n = p - 2 * q + s, t = n ? (p - q) / n : -1; return t > 0 && t < 1 ? [t] : []; } const A = -p + 3 * q - 3 * r + s, B = 2 * (p - 2 * q + r), D = q - p; if (Math.abs(A) < 1e-9) { const t = B ? -D / B : -1; return t > 0 && t < 1 ? [t] : []; } const h = B * B - 4 * A * D; if (h < 0) return []; const g = Math.sqrt(h); return [(-B + g) / (2 * A), (-B - g) / (2 * A)].filter((t) => t > 0 && t < 1); };
    const cu = (x, y, u, v, w, z, two) => {
      if (!isFinite(X0 + x + y + u + v + w + z)) { pt(x, y); pt(u, v); to(w, z); return; } const S1 = [X0, Y0], A1 = [a * x + c * y + e, b * x + d * y + f], B1 = [a * u + c * v + e, b * u + d * v + f], E1 = [a * w + c * z + e, b * w + d * z + f];
      const at = (t) => { const o = 1 - t, q = [0, 0]; for (const i of [0, 1]) q[i] = two ? o * o * S1[i] + 2 * o * t * A1[i] + t * t * E1[i] : o * o * o * S1[i] + 3 * o * o * t * A1[i] + 3 * o * t * t * B1[i] + t * t * t * E1[i]; grow(P, q[0], q[1]); };
      for (const i of [0, 1]) for (const t of ends(S1[i], A1[i], B1[i], E1[i], two)) at(t); to(w, z); };
    const add = (q, r) => { const x0 = Math.max(q[0] - r, K[0]), y0 = Math.max(q[1] - r, K[1]), x1 = Math.min(q[2] + r, K[2]), y1 = Math.min(q[3] + r, K[3]); if (x1 > x0 && y1 > y0) { grow(B, x0, y0); grow(B, x1, y1); } };
    const G0 = { addColorStop: no }, C = {
      lineWidth: 1, lineJoin: 'miter', lineCap: 'butt', globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', globalCompositeOperation: 'source-over', font: '', textAlign: '', textBaseline: '', lineDashOffset: 0, miterLimit: 10, imageSmoothingEnabled: true,
      save() { S.push([a, b, c, d, e, f, K, C.lineWidth, C.lineJoin, C.lineCap, C.globalAlpha]); }, restore() { const q = S.pop(); if (q) { a = q[0]; b = q[1]; c = q[2]; d = q[3]; e = q[4]; f = q[5]; K = q[6]; C.lineWidth = q[7]; C.lineJoin = q[8]; C.lineCap = q[9]; C.globalAlpha = q[10]; } },
      translate(x, y) { e += a * x + c * y; f += b * x + d * y; }, scale(x, y) { a *= x; b *= x; c *= y; d *= y; }, rotate(r) { C.transform(Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0); },
      transform(A, Bb, Cc, D, E, F) { const a0 = a, b0 = b, c0 = c, d0 = d; e += a0 * E + c0 * F; f += b0 * E + d0 * F; a = a0 * A + c0 * Bb; b = b0 * A + d0 * Bb; c = a0 * Cc + c0 * D; d = b0 * Cc + d0 * D; }, setTransform() { bad = true; }, resetTransform() { bad = true; },
      beginPath() { P = box(); X0 = NaN; }, closePath() { X0 = NaN; }, moveTo: to, lineTo: to, quadraticCurveTo(x, y, u, v) { cu(x, y, x, y, u, v, true); }, bezierCurveTo(x, y, u, v, w, z) { cu(x, y, u, v, w, z, false); }, arcTo(x, y, u, v) { pt(x, y); pt(u, v); X0 = NaN; }, rect: rc, roundRect: rc,
      arc(x, y, r) { r = Math.abs(r); rc(x - r, y - r, 2 * r, 2 * r); X0 = NaN; }, ellipse(x, y, r, s) { r = Math.max(Math.abs(r), Math.abs(s)); rc(x - r, y - r, 2 * r, 2 * r); X0 = NaN; },   // (where an arc ends is not worked out: a curve right after one counts with its handles)
      fill(q) { if (q && typeof q === 'object') bad = true; add(P, 0); }, stroke(q) { if (q && typeof q === 'object') bad = true; add(P, C.lineWidth * 0.5 * Math.max(Math.hypot(a, b), Math.hypot(c, d)) * (C.lineJoin === 'round' ? 1 : 2.5)); },
      clip(q) { if (q && typeof q === 'object') bad = true; K = [Math.max(K[0], P[0]), Math.max(K[1], P[1]), Math.min(K[2], P[2]), Math.min(K[3], P[3])]; },
      fillRect(x, y, w, h) { const q = P; P = box(); rc(x, y, w, h); add(P, 0); P = q; }, strokeRect(x, y, w, h) { const q = P; P = box(); rc(x, y, w, h); add(P, C.lineWidth); P = q; }, clearRect: no, setLineDash: no, getLineDash: () => [],
      createLinearGradient: () => G0, createRadialGradient: () => G0, drawImage(im, x, y, w, h, X, Y, W, H) { if (W != null) C.fillRect(X, Y, W, H); else if (w != null) C.fillRect(x, y, w, h); else bad = true; }, fillText() { bad = true; }, strokeText() { bad = true; },
    };
    let busy = false; return { reach(draw) { if (busy) return null; busy = true; try { return SPY.ask(draw); } finally { busy = false; } }, ask(draw) { a = d = 1; b = c = e = f = 0; K = [-INF, -INF, INF, INF]; S = []; P = box(); B = box(); bad = false; C.lineWidth = 1; C.lineJoin = 'miter'; C.globalAlpha = 1; try { draw(C); } catch (err) { return null; } return bad || B[2] < B[0] ? null : B; } };
  })();
  ART._reach = SPY.reach;   // SPEED: art_chars.js asks it how much of a large picture is painted at all
  function cutOf(o, st, f, far) {
    const M = o.__cut || (o.__cut = Object.create(null)), k = (far ? 'f' : 'n') + st + f; let q = M[k]; if (q) return q;
    q = M[k] = { w: o.bw, h: o.bh, ax: o.ax, ay: o.ay }; const f0 = CK.far, w0 = CK.ow; CK.far = !!far; CK.ow = o.ow || ct().ow; let B = null; try { B = SPY.reach((c) => o.draw(c, st, f, o.states[st] || 1)); } finally { CK.far = f0; CK.ow = w0; }
    if (!B) return q;   // steps of 4 units keep the pixels where they were at every size of the ladder; 4.5 for the ring round a touched foe
    const x0 = Math.max(0, Math.floor((B[0] + o.ax - 4.5) / 4) * 4), y0 = Math.max(0, Math.floor((B[1] + o.ay - 4.5) / 4) * 4), x1 = Math.min(o.bw, Math.ceil((B[2] + o.ax + 4.5) / 4) * 4), y1 = Math.min(o.bh, Math.ceil((B[3] + o.ay + 4.5) / 4) * 4);
    if (x1 - x0 >= 4 && y1 - y0 >= 4) { q.w = x1 - x0; q.h = y1 - y0; q.ax = o.ax - x0; q.ay = o.ay - y0; } return q;
  }
  function viewFrame0(o, st, f, variant, res, far) {
    const base = (far ? 'ef:' : 'ev:') + o.vid + ':' + o.view + ':' + st + ':' + f + ':';
    const Z = cutOf(o, st, f, far), opts = { res, ax: Z.ax, ay: Z.ay, rk: 'ev' };
    if (variant === 'n') {
      return cache(base + 'n', Z.w, Z.h, (c) => {
        CK.far = !!far; CK.ow = o.ow || ct().ow;
        try { o.draw(c, st, f, o.states[st] || 1); } finally { CK.far = false; CK.ow = ct().ow; }
      }, opts);
    }
    const n = viewFrame(o, st, f, 'n', res, far);
    if (variant === 't' || variant === 'k') {
      // 't': the Grave-touched teal outline (1.3 × the outline width) behind the sprite; 'k': an ink ring just outside
      // the sprite, drawn at full alpha over a translucent body (rear occlusion, s.alpha)
      const ring = variant === 't';
      const sil = viewFrame(o, st, f, ring ? 'teal' : 'ink', res, far);
      return cache(base + variant, Z.w, Z.h, (c) => {
        if (!n.canvas || !sil.canvas) return;
        c.setTransform(1, 0, 0, 1, 0, 0);
        const d = Math.max(1, (ring ? ct().ow * 1.3 : ct().ow * 0.55) * res);
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.drawImage(sil.canvas, Math.cos(a) * d, Math.sin(a) * d); }
        if (ring) c.drawImage(n.canvas, 0, 0);
        else { c.globalCompositeOperation = 'destination-out'; c.drawImage(n.canvas, 0, 0); }
      }, opts);
    }
    const T = VTINT[variant] || TINTS.w;
    if (variant === 'ink') T.col = ct().ink;
    return cache(base + variant, Z.w, Z.h, (c) => {
      if (!n.canvas) return;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(n.canvas, 0, 0);
      c.globalCompositeOperation = T.mode; c.globalAlpha = T.a; c.fillStyle = T.col;
      c.fillRect(0, 0, n.canvas.width, n.canvas.height);
    }, opts);
  }
  // draw a cached view frame scaled into place (no exact-size copies: depth changes the size every frame)
  function putV(ctx, e, strips, t) {
    if (!e || !e.canvas) return;
    if (CUTY != null) { const h = clamp(CUTY + e.ay, 0, e.h); if (h > 0.5) ctx.drawImage(e.canvas, 0, 0, e.canvas.width, e.canvas.height * h / e.h, -e.ax, -e.ay, e.w, h); return; }   // ANIM B3
    if (!strips) { ctx.drawImage(e.canvas, -e.ax, -e.ay, e.w, e.h); return; }
    const N = 9, cw = e.canvas.width, ch = e.canvas.height;
    for (let i = 0; i < N; i++) {
      const off = Math.sin(i * 2.3 + t * 47) * strips * 7;
      ctx.drawImage(e.canvas, 0, ch * i / N, cw, ch / N, -e.ax + off, -e.ay + e.h * i / N, e.w, e.h / N + 0.05);
    }
  }
  // normal frame (or Grave-touched), status tint and hit flash; alpha < 1: translucent body under a full ink ring
  function stackView(ctx, o, st, f, res, far, touched, tint, fl, alpha, strips, t, noK) {
    const ga = ctx.globalAlpha;
    if (alpha < 0.999) ctx.globalAlpha = ga * alpha;
    putV(ctx, viewFrame(o, st, f, touched ? 't' : 'n', res, far), strips, t);
    if (tint) putV(ctx, viewFrame(o, st, f, tint, res, far), strips, t);
    if (fl > 0.01) { ctx.globalAlpha = ga * (alpha < 0.999 ? alpha : 1) * clamp(fl, 0, 1); putV(ctx, viewFrame(o, st, f, 'w', res, far), strips, t); }
    ctx.globalAlpha = ga;
    if (alpha < 0.999 && !noK) putV(ctx, viewFrame(o, st, f, 'k', res, far), strips, t);
  }
  // squash and stretch (RESTYLE §2.1): wind-up −8% height over the first 30% of an attack, +10% on release,
  // a ±3% bob on the move cycle, 0.85 on hurt; returns [sx, sy]
  const SQ = [1, 1];   // squashOf's result, reused (read at once by drawEnemyView)
  function sq2(x, y) { SQ[0] = x; SQ[1] = y; return SQ; }
  function squashOf(o, st, s, t, ph) {
    const aT = s.animT != null ? clamp(+s.animT, 0, 1) : -1;
    if (st === 'atk' && aT >= 0) {
      if (aT < 0.3) { const k = Math.sin(aT / 0.3 * Math.PI * 0.5); return sq2(1 + 0.05 * k, 1 - 0.08 * k); }
      const k = Math.max(0, 1 - (aT - 0.3) / 0.5);
      return sq2(1 - 0.05 * k, 1 + 0.1 * k);
    }
    if (st === 'tele') { const k = clamp(+s.telegraph || 0.5, 0, 1); return sq2(1 + 0.04 * k, 1 - 0.06 * k); }
    if (st === 'hurt') return sq2(1.1, 0.85);
    const fl = clamp(+s.flash || 0, 0, 1);
    if (fl > 0) return sq2(1 + 0.06 * fl, 1 - 0.1 * fl);
    const r = (o.fps && o.fps.mv) || 8;
    const b = 0.03 * Math.sin((t * r + ph * 4) * Math.PI);
    return sq2(1 - b * 0.5, 1 + b);
  }
  /* ANIM P3: a layered figure's own squash (the step is in its joints already): gathered on the wind-up, stretched by the blow, a quick give when it is hit */
  function rigSquash(st, s) {
    const Q = POSE, u = Q.u, k = Q.am;
    if (st === 'tele') return sq2(1 + 0.03 * u, 1 - 0.05 * u + (u > 0.6 ? Math.sin(Q.t * 38) * 0.006 * k : 0));
    if (st === 'atk') { const v = Math.max(0, 1 - Math.abs(u - 0.42) / 0.4); return sq2(1 - 0.02 * v, 1 + 0.05 * v); }
    if (st === 'hurt') { const v = Math.sin((1 - u) * Math.PI * 0.5); return sq2(1 + 0.07 * v, 1 - 0.09 * v); }
    return sq2(1, 1);
  }
  /* ANIM REPAIR (effects): a figure of several pictures is coloured (hit flash, burning, poisoned, frozen) as ONE: its plain pictures are put together on one shared canvas in the size of
   * the screen, the colour goes over all of it at once, and it is laid down in one piece. So nothing flashes limb by limb while pictures are still being made, and no white or tinted twin is kept. */
  const WHO = { L: [], tick: -1, n: 0 }, WHOS = [128, 192, 288, 448];   // SPEED: a sheet for each size of figure. A sheet is copied whole every time it is used again, so a small figure must not use the largest one
  function wholeFig(ctx, box, tint, fl, alpha, draw) {
    if (!(tint || fl > 0.01) || !BUD.on || !ctx.getTransform || typeof document === 'undefined') return false;
    if (WHO.tick !== CC.tick) { WHO.tick = CC.tick; WHO.n = 0; } if (WHO.n >= 14) return false;
    const M = ctx.getTransform(), mg = Math.max(16, (box[3] - box[1]) * 0.32), x = [box[0] - mg, box[2] + mg], y = [box[1] - mg, box[3] + mg * 0.6]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < 4; i++) { const X = x[i & 1], Y = y[i >> 1], u = M.a * X + M.c * Y + M.e, v = M.b * X + M.d * Y + M.f; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
    const cv = ctx.canvas; x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(cv ? cv.width : 1e4, Math.ceil(x1)); y1 = Math.min(cv ? cv.height : 1e4, Math.ceil(y1));
    const w = x1 - x0, h = y1 - y0; if (!(w > 1 && h > 1)) return true; if (w * h > 1.1e6) return false;
    let k = 0; while (k < WHOS.length && WHOS[k] < Math.max(w, h)) k++;
    let S = WHO.L[k]; if (!S) { const q = document.createElement('canvas'), z = q.getContext('2d'); if (!z) return false; q.width = q.height = WHOS[k] || 1; S = WHO.L[k] = { c: q, g: z }; }
    const c = S.c, g = S.g; WHO.n++; if (c.width < w || c.height < h) { c.width = Math.max(c.width, w + 32); c.height = Math.max(c.height, h + 32); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.setTransform(M.a, M.b, M.c, M.d, M.e - x0, M.f - y0);
    g.save(); draw(g); g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; const T = tint && TINTS[tint]; if (T) { g.globalAlpha = T.a; g.fillStyle = T.col; g.fillRect(0, 0, w, h); } if (fl > 0.01) { g.globalAlpha = clamp(fl, 0, 1); g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= alpha; ctx.drawImage(c, 0, 0, w, h, x0, y0, w, h); ctx.restore(); return true;
  }
  // POSE is still what pickFrame just made of this enemy. Far and only walking: one composite frame. Else its layers
  function rigView(ctx, o, V, view, f8, res, far, touched, tint, fl, alpha, strips, t, noK) {
    const Q = POSE, P = PUT; Q.fr = view === 'front';
    if (far && Q.st === 'mv' && !Q.still && !o.flyer) { const n = V.states.mv; stackView(ctx, V, 'mv', Math.floor(f8 * n / 8) % n, res, true, touched, tint, fl, alpha, strips, t, noK); return; }
    P.o = o; P.ctx = ctx; P.view = view; P.res = res; P.far = far; P.tint = tint; P.fl = fl; P.alpha = alpha; P.strips = strips; P.t = t; P.noK = noK;
    const dust = Q.st === 'charge' && Q.s !== NO ? () => { for (let i = 0; i < 2; i++) { const p = (Q.t * 3 + i * 0.5 + Q.ph0) % 1; putSmall(ctx, DUST, Math.min(3, Math.floor(p * 4)), i ? 6 : -6, 2 - p * 3, 0, (o.top > 60 ? 0.9 : 0.5) + 0.32 * p, res, far, Math.min(1, (1 - p) * 2)); } } : null;   // B4: a charge raises dust behind it
    if (dust && view === 'front') dust();
    const all = () => { if (touched) { P.ctx.save(); P.pass = 1; o.rig(Q, putLive); P.pass = 0; P.ctx.restore(); } o.rig(Q, putLive); };
    if (strips || (alpha < 0.999 && !noK) || !wholeFig(ctx, o.box, tint, fl, alpha, (g) => { P.ctx = g; P.tint = null; P.fl = 0; P.alpha = 1; P.noK = true; try { all(); } finally { P.ctx = ctx; P.tint = tint; P.fl = fl; P.alpha = alpha; P.noK = noK; } })) all();
    if (dust && view !== 'front') dust();
  }
  function noteBucket(id, b) {
    VW.hist[b] = (VW.hist[b] || 0) + 1;
    VW.seen[id] = CC.tick;
  }

  /* ANIM P3, B10: fire and poison are seen on the body. Three flames (one behind it), or three bubbles that rise, grow and burst; core picks the ten nearest foes (s.dot) */
  let BUB = null;
  const bubble = () => BUB || (BUB = small('__bubble', [-6, -6, 6, 6], { p: 3 }, (c, st, f) => {
    if (f < 2) { const r = f ? 4.3 : 3; c.beginPath(); circ(c, 0, 0, r); c.fillStyle = 'rgba(143,210,78,0.78)'; c.fill(); c.strokeStyle = '#2F6A2A'; c.lineWidth = 1.5; c.stroke(); c.strokeStyle = '#F6FFDC'; c.lineWidth = 1.1; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * 0.58, 3.5, 4.9); c.stroke(); }
    else { c.strokeStyle = '#2F6A2A'; c.lineCap = 'round'; for (const w of [2.6, 1.2]) { c.lineWidth = w; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; c.moveTo(Math.cos(a) * 2.8, Math.sin(a) * 2.8); c.lineTo(Math.cos(a) * 4.8, Math.sin(a) * 4.8); } c.stroke(); c.strokeStyle = '#C9F77E'; } }
  }));
  function dotMarks(ctx, V, s, t, ph, sc, res, far, behind) {
    const top = V.o.top || -V.o.box[1], w = V.o.shR || top * 0.3, q = Math.min(2.2, Math.max(0.8, top / 58)), am = s.reduced ? 0.5 : 1;
    if (s.dot === 'burn') {
      if (!ART.flame) return;
      for (let i = behind ? 2 : 0; i < (behind ? 3 : 2); i++) ART.flame(ctx, (i === 0 ? -0.78 : i === 1 ? 0.8 : 0.1) * w * sc, (i === 0 ? -0.22 : i === 1 ? -0.5 : -0.74) * top * sc, (i === 2 ? 21 : i ? 11 : 13) * q * sc, ph * 5 + i * 1.3, t, 'fire', i === 2 ? 2 : i, (0.1 * Math.sin(t * 5 + i * 2 + ph * 9) - (i === 0 ? 0.12 : i === 1 ? -0.12 : 0)) * am);
    } else if (!behind) {
      for (let i = 0; i < 3; i++) { const u = (t * 0.85 + i / 3 + ph) % 1, k = q * sc * (0.7 + 0.5 * Math.min(1, u * 1.4)); putSmall(ctx, bubble(), u > 0.86 ? 2 : u > 0.4 ? 1 : 0, ((i - 1) * 0.95 * w + Math.sin(u * 7 + i * 2) * 2.4 * am) * sc, -top * (0.34 + 0.2 * (i & 1) + 0.62 * u) * sc, 0, k, res, far, u < 0.08 ? u / 0.08 : 1); }
    }
  }
  function drawEnemyView(ctx, key, s, view, touched) {
    const V = VD[key];
    const o = view === 'back' ? V.back : V.front;
    const t = +s.t || 0;
    const ph = phaseOf(s, 0, 0); BUD.on = !!s.live;
    const scl = s.scale > 0 ? +s.scale : 1;
    const sc = scl * (touched ? 1.3 : 1);
    const px = (s.px > 0 ? +s.px : pxScale(ctx)) * sc;
    const kcss = (s.px > 0 ? +s.px : pxScale(ctx)) / Math.max(1, devDpr()) * scl;
    const far = kcss < ct().farK;
    const res = enemyResH(o, px, s, key, view);
    noteBucket(key, res);
    const fr = pickFrame(o, s, t, ph);
    const st = fr[0], f = fr[1];
    const tint = statusTint(s);
    const fl = +s.flash || 0;
    const alpha = s.alpha != null && s.alpha === s.alpha ? clamp(+s.alpha, 0, 1) : 1;
    const rise = (key === 'vrykolakas') && (s.anim === 'rise' || s.anim === 'claw' || s.anim === 'emerge') ? clamp(s.animT != null ? +s.animT : 1, 0, 1) : -1;
    const blinkK = V.o.blink && V.o.blink[s.anim] ? clamp(s.animT != null ? +s.animT : 0.5, 0, 1) : -1;
    const sq = V.o.rig ? rigSquash(st, s) : squashOf(V.o, st, s, t, ph);
    ctx.save();
    if (rise >= 0) {
      ctx.beginPath(); ctx.rect(-300, -600, 600, 600.5); ctx.clip();
      ctx.translate(0, (1 - smooth01(rise)) * o.top * sc * 0.95);
    }
    if (V.o.hover) ctx.translate(0, -V.o.hover * sc);
    if (V.o.bob) ctx.translate(0, Math.sin(t * V.o.bob[0] + ph * TAU) * V.o.bob[1] * sc);
    const lean = clamp(+s.lean || 0, -1, 1);
    if (Math.abs(lean) > 0.08) ctx.rotate(lean * 0.12);   // SPEED: half a degree cannot be seen, but any tilt makes a picture twice as dear
    ctx.scale(sc * sq[0], sc * sq[1]);
    let strips = 0;
    const dot = s.dot && !s.petrified && !(rise >= 0 && rise < 0.9) ? s.dot : null; if (dot) dotMarks(ctx, V, s, t, ph, 1, res, far, true);   // B10
    if (blinkK >= 0) { const vis = Math.abs(1 - 2 * blinkK); strips = 1 - vis; ctx.globalAlpha *= 0.15 + 0.85 * vis; }
    if (key === 'hydra_spawn') { if (strips || !wholeFig(ctx, V.o.box, tint, fl, alpha, (g) => hydraView(g, view, s, t, ph, res, far, touched, null, 0, 1, st))) hydraView(ctx, view, s, t, ph, res, far, touched, tint, fl, alpha, st); }
    else if (V.o.rig && s.mir) { ctx.save(); ctx.scale(-1, 1); rigView(ctx, V.o, o, view, f, res, far, touched, tint, fl, alpha, strips, t, !!s.noOutline); ctx.restore(); }
    else if (V.o.rig) rigView(ctx, V.o, o, view, f, res, far, touched, tint, fl, alpha, strips, t, !!s.noOutline);
    else stackView(ctx, o, st, f, res, far, touched, tint, fl, alpha, strips, t, !!s.noOutline);
    if (dot) dotMarks(ctx, V, s, t, ph, 1, res, far, false);
    ctx.restore();
    // overlays: the Grave-touched flame crown, status marks and the HP bar, above the head
    const lift = (V.o.hover || 0) * sc;
    const hx = V.o.head[0] * sc, hy = V.o.head[1] * sc * sq[1] - lift;
    if (touched && !V.o.noCrown) flameCrown(ctx, hx, hy - 6 * sc, sc * 1.1, t, ph);
    if (s.status || s.charmed || s.marked) statusMarks(ctx, s, hx, hy - (touched ? 12 : 4) * sc, 0, hy * 0.5, V.o.shR * sc, t);
    const hp = s.hp;
    BUD.on = false;
    if (hp != null && hp < 0.995 && hp > 0 && (V.o.bar || touched)) hpBar(ctx, 0, -o.top * sc * sq[1] - lift - (touched ? 16 : 8), clamp(V.o.shR * 2 * sc, 18, 64), hp);
  }

  // the hydra from in front or behind: the cached coiled body, live necks, cached heads (s.heads as foes.js sets it)
  function hydraView(ctx, view, s, t, ph, res, far, touched, tint, fl, alpha, st) {
    const fr = view === 'front';
    const body = fr ? VD.__hydra_body.front : VD.__hydra_body.back;
    const hd = fr ? VD.__hydra_head.front : VD.__hydra_head.back;
    const heads = Array.isArray(s.heads) && s.heads.length ? s.heads : (typeof s.heads === 'number' ? new Array(Math.max(0, Math.min(5, s.heads | 0))).fill('alive') : ['alive', 'alive', 'alive']);
    const bf = Math.floor(t * 8 + ph * 8) % 8;
    const tg = clamp(+s.telegraph || 0, 0, 1) || (/tele|aim|spit/.test(s.anim || '') ? 0.7 : 0);
    const fire = st === 'atk' || /atk|burst|fire|shoot|spit_fire/.test(s.anim || '');
    const n = heads.length, lu = fire && s.animT != null ? Math.sin(clamp(+s.animT, 0, 1) * Math.PI) * (s.reduced ? 0.5 : 1) : 0;   // ANIM P3: the blow, 0..1..0: the heads shoot forward one after the other and come back
    const necks = [];
    for (let i = 0; i < n; i++) {
      const H = headState(heads[i]);
      const u = n > 1 ? i / (n - 1) : 0.5;
      const stump = H.st === 'stump' || H.st === 'sealed' || H.st === 'regrow';
      const aim = clamp(H.aim || tg, 0, 1);
      // fanned across: splayed out toward the camera from the front, rising away from behind
      const spread = lerp(-1, 1, u) * (n > 3 ? 1.15 : 1);
      const sway = Math.sin(t * 2.2 + i * 1.7 + ph * 6) * 2.4;
      const L = (stump ? 0.4 : H.small ? 0.75 : 1) * (1 - aim * 0.1 + (fire ? 0.08 : 0));
      const bx = spread * 10, by = -20;
      const fall = s.fall > 0 ? +s.fall : 0, hx = bx + spread * (22 + 24 * fall) * L + sway * (1 - fall) + (n % 2 && i === (n - 1) / 2 ? fall * 20 : 0) - spread * 5 * lu, hy = lerp(by - (fr ? 34 : 40) * L + Math.abs(spread) * 8 * L - aim * (fr ? -4 : 0) + (stump ? 0 : fr ? 13 : -15) * lu * (1 - 0.25 * Math.abs(spread)), 0, fall * fall);   // fall: ANIM B3
      const mx = (bx + hx) / 2 + spread * 4 - sway * 0.5, my = (by + hy) / 2 + (fr ? 2 : -2);
      necks.push({ H, pts: [bx, by, mx, my, hx, hy], w: H.small ? [4.6, 3.6, 3] : [6, 4.8, 4], hx, hy, stump, aim, fl: Math.max(fl, H.flash) });
    }
    const ga = ctx.globalAlpha;
    const drawNecks = () => {
      for (const k of necks) {
        let col = HYC.body;
        if (tint && TINTS[tint]) col = mix(col, TINTS[tint].col, TINTS[tint].a);
        if (k.fl > 0.01) col = mix(col, '#FFFFFF', clamp(k.fl, 0, 1));
        ctx.beginPath(); tube(ctx, k.pts, k.w);
        ctx.fillStyle = col; ctx.fill();
        ctx.lineWidth = ct().ow; ctx.strokeStyle = ct().ink; ctx.lineJoin = 'round'; ctx.stroke();
      }
    };
    if (touched) {
      ctx.lineWidth = ct().ow * 1.3 * 2 + ct().ow; ctx.strokeStyle = TEAL; ctx.lineJoin = 'round';
      for (const k of necks) { ctx.beginPath(); tube(ctx, k.pts, k.w); ctx.stroke(); }
    }
    // from behind the necks rise beyond the body (drawn first); from the front they come over it at the camera
    if (!fr) { ctx.globalAlpha = ga * alpha; drawNecks(); ctx.globalAlpha = ga; }
    stackView(ctx, body, 'mv', bf, res, far, touched, tint, fl, alpha, 0, t);
    if (fr) { ctx.globalAlpha = ga * alpha; drawNecks(); ctx.globalAlpha = ga; }
    for (const k of necks) {
      const H = k.H;
      ctx.save(); ctx.translate(k.hx, k.hy); if (lu > 0.01 && fr && !k.stump) ctx.scale(1 + 0.1 * lu, 1 + 0.1 * lu);
      const st2 = H.st === 'regrow' ? 'stump' : k.stump ? H.st : (H.small ? 'small' : 'alive');
      const f2 = (k.aim > 0.45 || fire) && !k.stump ? 1 : 0;
      stackView(ctx, hd, st2, Math.min(f2, (hd.states[st2] || 1) - 1), res, far, touched, tint, k.fl, alpha, 0, t);
      if (H.st === 'regrow') {
        const g2 = clamp(H.regrow || 0.5, 0, 1);
        for (const q of [-1, 1]) { ctx.save(); ctx.translate(q * (3 + g2 * 6), -3 - g2 * 8); ctx.scale(0.3 + g2 * 0.4, 0.3 + g2 * 0.4); stackView(ctx, hd, 'small', 0, res, far, touched, tint, k.fl, alpha, 0, t); ctx.restore(); }
      }
      ctx.restore();
    }
  }

  /* ANIM P3, B3: a foe falls before it is gone. core hands over the picture's last state (s, view, size) for 0.5 s, u 0..1; the enemy itself is long out of the game.
   * Its own layers fall, each a little later than the one before; bone and stone go to pieces. At most 6 drawImage and no path of its own (giants: their ten joints). */
  let CUTY = null;   // putV: what lies below this height of the figure is gone already (it dissolves from the feet up)
  const FALL = { spartos: 'bones', bone_chariot: 'wreck', vrykolakas: 'back', empousa: 'back', triton: 'back', gorgon: 'spin', monokeros: 'four', centaur: 'four', hellhound: 'four', gold_hound: 'four', hippocamp: 'four', harpy: 'spin', fury: 'spin',
    stymphalian: 'spin', storm_eagle: 'spin', pegasos: 'spin', cyclops: 'giant', khalkeos: 'giant', shade_hoplite: 'wisp', cloud_guard: 'wisp', ker_reaper: 'wisp', crab_guard: 'flip', pig: 'flip', hydra_spawn: 'sink' };
  const FEATHER = { harpy: '#C9B48E', fury: '#6A4A7A', stymphalian: '#C98A4A', storm_eagle: '#8FB4E8', pegasos: '#FFFFFF', gorgon: '#7ED957' }, WISPC = { shade_hoplite: '#B9A8FF', cloud_guard: '#E4F4FF', ker_reaper: '#7A5AA8' };
  const small = (vid, box, states, draw) => ({ id: vid, vid, view: 'front', box, bw: box[2] - box[0] + 8, bh: box[3] - box[1] + 8, ax: 4 - box[0], ay: 4 - box[1], states, base: Object.keys(states)[0], draw });
  const DEBRIS = small('__debris', [-16, -13, 16, 13], { p: 13 }, (c, st, f) => {
    if (f === 0) {   // skull in its helmet, the crest bent
      kE(c, -1, -9, 5.4, 2.6, '#E8453C', { sd: 0.8 }, -0.3); kE(c, 0, 5, 4.2, 2.8, BONEC, { sd: 0.8 }); kB(c, [-7, -1, -6.4, -6.6, 0, -8.4, 6.4, -6.6, 7, -1, 6.2, 5.4, 3, 5.8, 2.4, 1.6, -2.4, 1.6, -3, 5.8, -6.2, 5.4], BRONZE, { sd: 1.6, hi: [-3.4, -5, 2.2, 1.2] });
      c.fillStyle = BONEC; c.beginPath(); poly(c, [-5, -1.6, 5, -1.6, 5, 1.4, 2.2, 1.4, 2.2, 5.6, -2.2, 5.6, -2.2, 1.4, -5, 1.4]); c.fill(); cink(c, CK.ow * 0.5); c.fillStyle = ct().ink; c.beginPath(); ell(c, -2.5, -0.1, 1.7, 1.3); ell(c, 2.5, -0.1, 1.7, 1.3); c.fill();
    } else if (f === 1) {   // rib cage
      kB(c, [-6.4, -5, 0, -7.2, 6.4, -5, 5, 3.4, 0, 6, -5, 3.4], BONEC, { sd: 1.4, hi: [-2.5, -4, 2, 1.3] }); c.fillStyle = 'rgba(26,16,32,0.75)'; c.beginPath(); ell(c, -2.6, -0.6, 1.5, 3.4); ell(c, 2.6, -0.6, 1.5, 3.4); c.fill(); kLine(c, [0, -6, 0, 5], CK.ow * 0.45);
    } else if (f === 2) { kC(c, 0, 0, 8.6, BRONZE, { sd: 2, hi: [-3, -3.4, 2.6, 1.8] }); c.beginPath(); circ(c, 0, 0, 6.2); cink(c, CK.ow * 0.4); if (!CK.far) { c.beginPath(); c.moveTo(-3.4, 3.4); c.lineTo(0, -3.8); c.lineTo(3.4, 3.4); cink(c, CK.ow * 0.85); c.strokeStyle = MAGC; c.lineWidth = CK.ow * 0.45; c.stroke(); }
    } else if (f === 3) { kL(c, -14, 0, 8, 0, 1, 1, '#8A5A2E', { sd: 0 }); kP(c, [7, -2.8, 15, 0, 7, 2.8, 5, 0], BRONZE, { sd: 0 });
    } else if (f === 4) { kL(c, -6, 0, 6, 0, 1.7, 1.7, BONEC, { sd: 0.6 }); for (const x of [-7, 7]) for (const y of [-1.7, 1.7]) kC(c, x, y, 2, BONEC, { sd: 0, ink: CK.ow * 0.7 }); c.fillStyle = BONEC; c.fillRect(-6.5, -1.1, 13, 2.2);
    } else if (f === 5) { kL(c, -5, -4, 0, 2, 1.5, 1.4, BONEC, { sd: 0.5 }); kL(c, 0, 2, 7, 3, 1.4, 1.3, BONEC, { sd: 0.5 }); kC(c, 0, 2, 2.2, BONEC, { sd: 0 }); kE(c, 8, 4, 3, 1.8, BONEC, { sd: 0 });   // an arm, bent
    } else if (f === 6) { kB(c, [-5, -9, 0, -14, 5, -9, 0, -6], TEALC, { sd: 0, ink: CK.ow * 0.7 }); kB(c, [-5, -7, 0, -9, 5, -7, 4.4, 6, 0, 11, -4.4, 6], BONEC, { sd: 1.4, hi: [-2, -4, 1.2, 2] }); c.fillStyle = ct().ink; c.beginPath(); ell(c, -2.4, -2, 1.5, 2); ell(c, 2.4, -2, 1.5, 2); circ(c, -1.3, 7.6, 0.8); circ(c, 1.3, 7.6, 0.8); c.fill();   // a horse's skull
    } else if (f === 7) { kP(c, [-15, -5, 12, -7, 15, -1, 8, 6, 2, 3, -5, 7, -14, 4], '#7A5A8A', { sd: 2, hi: [-8, -3, 3, 1.2] }); kL(c, -14, -6, 11, -8, 1.5, 1.5, BONEC, { sd: 0 });   // the car's front, broken off
    } else if (f === 8) { kC(c, 0, -1, 5, BONEC, { sd: 1.2, hi: [-1.6, -3, 1, 0.8] }); c.fillStyle = ct().ink; c.beginPath(); circ(c, -1.8, -1.2, 1.3); circ(c, 1.8, -1.2, 1.3); ell(c, 0, 2.4, 1.6, 0.8); c.fill();   // the driver's skull
    } else { const k = [[-11, 5, -8, -8, 3, -10, 11, -3, 9, 8, -3, 9], [-9, 6, -10, -3, -1, -8, 9, -5, 8, 6], [-7, 6, -6, -5, 4, -7, 8, 1, 4, 7], [-13, 4, -6, -6, 6, -7, 13, 2, 6, 6, -5, 8]][f - 9]; kP(c, k, '#B9B4C8', { sd: 2.6, hi: [-3, -3, 2.6, 1.6] }); if (!CK.far) { kLine(c, [-3, 1, 1, -2, 4, 2], CK.ow * 0.45); } }   // stone
  });
  // one cloud of dust with one outline, that runs out to both sides, tears in two and thins; four drawings
  const DUST = small('__falldust', [-32, -18, 32, 5], { d: 4 }, (c, st, f) => {
    const L = [[[-9, -3, 4], [-3.6, -5.4, 5], [3, -5, 5.2], [9, -2.6, 3.8]], [[-19, -2.6, 3.6], [-13.4, -5.6, 5], [-7, -4.4, 4.4], [0.6, -2.4, 3], [7.6, -4.8, 4.6], [14, -5.8, 4.8], [19.6, -2.6, 3.4]], [[-25, -4, 3], [-20, -7.6, 4], [-14.6, -5, 2.8], [14.6, -5.4, 3], [20.4, -8, 4], [25.6, -4, 2.8]], [[-26, -8, 1.8], [-22, -10.4, 2.4], [21.6, -10, 2.4], [26, -7.6, 1.7]]][f];
    const w = CK.ow * 0.62; for (const p of [[ct().ink, w, 0, 0], ['#D8BC88', 0, 0, 0], ['#F0DDB6', -0.7, -0.6, -0.9]]) { c.fillStyle = p[0]; c.beginPath(); for (const q of L) circ(c, q[0] + p[2], q[1] + p[3], Math.max(0.3, q[2] + p[1])); c.fill(); }
  });
  const FTH = Object.create(null), WSP = Object.create(null);
  const featherPuff = (col) => FTH[col] || (FTH[col] = small('__fth' + col, [-27, -30, 27, 5], { d: 4 }, (c, st, f) => {
    const u = [0.16, 0.45, 0.72, 0.95][f]; for (let i = 0; i < 7; i++) { const a = -0.3 - i * 0.42 - (i & 1) * 0.12, R = (8 + 17 * Math.sqrt(u)) * (0.7 + 0.3 * ((i * 7) % 5) / 4), x = Math.cos(a) * R, y = Math.sin(a) * R * 0.9 - 4 + u * u * 8, L = (6.2 + (i % 3)) * (1 - 0.4 * u), r = a + 1.2 + i + u * 2.4, dx = Math.cos(r) * L, dy = Math.sin(r) * L * 0.7; kB(c, [x - dx, y - dy, x - dy * 0.42, y + dx * 0.42, x + dx, y + dy, x + dy * 0.42, y - dx * 0.42], col, { sd: 0.8, ink: CK.ow * 0.6 }); }
    if (f < 2) kC(c, 0, -5, 6 - f * 2, '#FFF7E4', { sd: 1, ink: CK.ow * 0.6 });
  }));
  const wispOf = (col) => WSP[col] || (WSP[col] = small('__wisp' + col, [-13, -32, 13, 6], { d: 3 }, (c, st, f) => {
    // a lick of mist with a curled head: whole, drawn out, torn in two; its line is its own colour made dark, so a whole row of them stays mist and does not turn into scratches
    const L = [[[0, 3, 7, -1, 8, -8, 4, -14, 8.6, -20, 1, -20.6, -5, -15, -8, -7, -6.6, 0]], [[0, 2, 5, -3, 5, -11, 3, -17, 8.8, -26, -0.4, -25.6, -4.4, -17, -6, -8, -4.6, -1]], [[-1, 2, 2.6, -1.6, 1, -6.4, -3.8, -5.4, -4.6, -0.6], [0, -11, 3.6, -15, 3.2, -20, 8, -28, 0, -26.6, -3.6, -19.4, -3, -13.6]]][f];
    const path = () => { c.beginPath(); for (const p of L) spline(c, p, true); }; path(); c.strokeStyle = mix(col, '#1A1032', 0.62); c.lineWidth = CK.ow * 1.1; c.lineJoin = 'round'; c.stroke(); c.fillStyle = col; c.fill();
    if (!CK.far) { c.save(); path(); c.clip(); c.translate(-1.6, -1.2); path(); c.fillStyle = mix(col, '#FFFFFF', 0.45); c.fill(); c.restore(); }
  }));
  function putSmall(ctx, V, f, x, y, r, k, res, far, a) { if (a != null && a <= 0) return; const ga = ctx.globalAlpha; ctx.save(); if (a != null) ctx.globalAlpha = ga * a; ctx.translate(x, y); if (r) ctx.rotate(r); if (k !== 1) ctx.scale(k, k); putV(ctx, viewFrame(V, V.base, f, 'n', res, far), 0, 0); ctx.restore(); }
  // pieces: [which, where it was in the figure x, y, its turn there, speed out, speed up, spin, size]
  const PIECES = {
    bones: [[4, -4, -6, 1.5, -26, 46, 7, 1], [5, 9, -20, 0.4, 62, 78, -9, 1], [1, 0, -21, 0, 10, 66, 4, 1.05], [2, 9, -18, 0, 54, 40, 6, 1], [3, -9, -22, -1.5, -58, 92, -7, 1.1], [0, 0, -38, 0, -14, 120, -8, 1]],
    wreck: [[6, -9, -38, 0, -40, 104, -5, 1.1], [6, 9, -38, 0, 46, 88, 6, 1.1], [7, 0, -30, 0, 6, 70, 3, 1.25], [8, 0, -56, 0, -12, 128, 7, 1.05], ['w', 21, -12, 0, 78, 40, 0, 1], ['w', -21, -12, 0, -84, 48, 0, 1]],
    stone: [[9, -7, -8, 0, -34, 34, 3, 1.05], [12, 7, -9, 0.3, 38, 30, -4, 1], [9, 1, -21, 2, 14, 62, 4, 1], [10, -8, -27, 0, -46, 76, -5, 1], [11, 8, -31, 0, 50, 88, 6, 1], [10, 0, -40, 1.6, -8, 112, 5, 1]]
  };
  function fallPieces(ctx, V, T, u, dir, H, res, far, am) {
    const t = u * 0.5, K = H / 46, g = 620 * K;
    for (let i = 0; i < T.length; i++) {
      const p = T[i], d = Math.max(0, t - i * 0.012), gy = p[0] === 'w' ? -11 : -4.5 * p[7], vy = p[5] * K, y0 = p[2] * K, tl = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, gy - y0))) / g;   // until it lands
      let x = p[1] * K, y, r = p[3], lie = 0; if (d < tl) { x += p[4] * K * d; y = y0 - vy * d + g * d * d / 2; r += p[6] * d * am; } else { const e = d - tl, v2 = (g * tl - vy) * 0.32, tb = 2 * v2 / g, q = Math.min(e, tb); x += p[4] * K * (tl + q * 0.6 + (p[0] === 'w' ? e * 0.7 : 0)); y = gy - v2 * q + g * q * q / 2; r += p[6] * (tl + q * 0.4) * am; lie = e > tb ? 1 : 0; }
      const a = clamp((1 - u) / 0.16, 0, 1), k = p[7] * (0.62 + 0.38 * K) * (0.7 + 0.3 * a);
      if (p[0] === 'w') { PUT.o = V.o; PUT.ctx = ctx; PUT.view = 'front'; PUT.res = res; PUT.far = far; PUT.tint = null; PUT.fl = 0; PUT.alpha = 1; PUT.strips = 0; const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a; putLive('wheel', 'mv', Math.floor(d * 40) % 6, x * (dir > 0 ? 1 : 1), y, clamp((d - 0.24) * 3, 0, 1.1) * (p[1] > 0 ? 1 : -1), p[1] > 0 ? 1 : -1, 1); ctx.globalAlpha = ga; }
      else putSmall(ctx, DEBRIS, p[0], x * dir, y, r * dir, k, res, far, a);
      void lie;
    }
  }
  const FL = { k: 1, wst: 0, dir: 1 };
  // the layers of a falling body: what is above comes after
  function putFall(name, st, f, x, y, r, sx, sy) {
    const u = FL.u, d = FL.dir, lag = name === 'head' || name === 'neck' || name === 'hood' || name === 'rider' ? 1 : name === 'top' || name === 'arms' || name === 'driver' ? 0.55 : 0;
    if (lag) { const w = u < 0.5 ? -Math.sin(Math.min(1, u / 0.42) * Math.PI) * 0.34 : Math.sin(Math.min(1, (u - 0.5) / 0.3) * Math.PI) * 0.22; r = (r || 0) + w * lag * d * FL.k; y = (y || 0) + (FL.drop || 0) * lag; }
    putLive(name, st, f, x, y, r, sx, sy);
  }
  function drawCorpse0(ctx, id, u, s) {
    const key = ALIAS[id] || id, V = VD[key]; if (!V || !(u >= 0) || u >= 1) return false;
    const view = s.view === 'back' ? 'back' : 'front', o = view === 'back' ? V.back : V.front, sc = (s.scale > 0 ? +s.scale : 1) * (s.touched ? 1.3 : 1), t = +s.t || 0, dir = hash((s.uid | 0) * 3 + 1) < 0.5 ? -1 : 1, am = s.reduced ? 0.5 : 1;
    const px = (s.px > 0 ? +s.px : pxScale(ctx)) * sc, far = px / sc / Math.max(1, devDpr()) * (s.scale > 0 ? +s.scale : 1) < ct().farK, res = enemyResH(o, px, s, key, view);
    let F = s.petrified ? 'stone' : FALL[key] || 'back'; const out = clamp((1 - u) / 0.14, 0, 1);
    ctx.save(); ctx.scale(sc, sc);
    if (PIECES[F]) { if (F !== 'bones') putSmall(ctx, DUST, Math.min(3, Math.floor(u * 4.6)), 0, 0, 0, F === 'wreck' ? 1.3 : 1, res, far, clamp((0.86 - u) / 0.2, 0, 1)); fallPieces(ctx, V, PIECES[F], u, F === 'wreck' ? 1 : dir, F === 'stone' ? clamp(-V.o.head[1] + 4, 30, 130) : 46, res, far, am); ctx.restore(); return true; }
    if (F === 'sink') {   // the hydra: necks and heads flop out to the sides, the coils go flat
      const q = smooth01(u / 0.6); if (u > 0.3 && u < 0.95) putSmall(ctx, DUST, clamp(Math.floor((u - 0.3) * 6), 0, 3), 0, 0, 0, 1.5, res, far, 1); ctx.scale(1 + 0.16 * q, 1 - 0.34 * q); ctx.globalAlpha *= out; s.fall = q; hydraView(ctx, view, s, t, phaseOf(s, 0, 0), res, far, false, null, 0, 1, 'hurt'); s.fall = 0; ctx.restore(); return true;
    }
    if (F === 'wisp') {   // a spirit is torn into three strips that rise, thin out and are gone
      const e = viewFrame(o, 'mv', 1, 'n', res, far), W0 = wispOf(WISPC[key] || '#C9F7EE'), hov = V.o.hover || 0; if (hov) ctx.translate(0, -hov);
      for (let i = 0; i < 3; i++) {
        const v = clamp((u - (2 - i) * 0.09) / 0.8, 0, 1), up = (20 + 26 * (2 - i) * 0.6) * v * v * am + v * 9, wx = Math.sin(v * 5 + i * 2.1) * 9 * v * am, n = 1 - smooth01(v * 1.5), h = e.h / 3, y = -e.ay + h * i, ga = ctx.globalAlpha;
        if (e.canvas && n > 0.03) { ctx.globalAlpha = ga * clamp(n * 1.8, 0, 1); ctx.drawImage(e.canvas, 0, e.canvas.height * i / 3, e.canvas.width, e.canvas.height / 3, wx - e.ax * (0.35 + 0.65 * n), y - up, e.w * (0.35 + 0.65 * n), h * (1 + v * 0.5)); }
        ctx.globalAlpha = ga; if (v > 0.12 && !(far && i === 1)) { const m = Math.min(1, (v - 0.12) * 4); putSmall(ctx, W0, Math.min(2, Math.floor(v * 3.2)), wx + (i - 1) * 9 * (1 + v), y - up + h * 0.9, (i - 1) * 0.16 + Math.sin(v * 6 + i) * 0.12 * am, 0.45 + 0.5 * m, res, far, 0.9 * clamp((1 - v) * 2.4, 0, 1)); }
      }
      ctx.restore(); return true;
    }
    s.anim = 'slack'; s.telegraph = 0; s.blow = 0; s.rec = 0; s.hitAge = null; s.animT = u;
    const fl = V.o.flyer, H = V.o.top || -V.o.box[1], Q = V.o.rig ? poseOf(V.o, s, t, phaseOf(s, 0, 0)) : null;
    let rot = 0, x = 0, y = 0, kx = 1, ky = 1, piv = 0, dust = -1, dk = 1, dx = 0, gx = 0, gs = 0.76; CUTY = null; FL.u = u; FL.dir = dir; FL.k = am; FL.drop = 0;
    if (Q) { Q.st = 'slack'; Q.u = u; Q.f3 = 0; Q.still = false; Q.am = am; }
    const land = (at) => { const v = u - at; if (v > 0) { const q = Math.exp(-v * 13) * Math.cos(v * 30); ky *= 1 - 0.17 * q * am; kx *= 1 + 0.12 * q * am; } return v; };
    if (F === 'back') {   // thrown back, over at the hips, flat on the road, gone from the feet up
      const p = clamp(u / 0.48, 0, 1); rot = dir * 1.42 * (p * p * 0.45 + p * 0.55); piv = -H * 0.42; y = -Math.sin(p * Math.PI) * 11 * am + (H * 0.42 - 9) * p * p; x = dir * 7 * p; const v = land(0.48); if (v > 0) { y -= Math.max(0, Math.sin(Math.min(1, v / 0.13) * Math.PI)) * 3.4 * am; dust = v / 0.42; dx = dir * 7; }
      Q.ph = 0.1 + 0.62 * p; Q.f8 = Math.floor(Q.ph * 8) & 7; Q.g = gait8(Q.ph, true); gx = 0.08; gs = 0.72;
    } else if (F === 'four') {   // the forelegs give way: nose down, it slides and rolls onto its side
      const p = smooth01(u / 0.26), q = smooth01((u - 0.2) / 0.36); piv = -H * 0.36; y = 5 * p * (1 - q) - Math.sin(q * Math.PI) * 7 * am + (H * 0.36 - 11) * q; ky = 1 - 0.13 * p + 0.1 * q; rot = dir * 1.36 * q; x = dir * 4 * q; FL.drop = 8 * p * (1 - q * 0.6); land(0.56); dust = (u - 0.1) / 0.66; dk = 1.1; dx = dir * 3;
      Q.st = 'mv'; Q.ph = 0.42 + 0.5 * clamp(u / 0.62, 0, 1); Q.f8 = Math.floor(Q.ph * 8) & 7; Q.g = gait8(Q.ph, true); gx = 0.14; gs = 0.74;
    } else if (F === 'spin') {   // shot down: the wings stream up, it turns over and hits the road (core brings it down in the first 0.6)
      const p = clamp(u / 0.6, 0, 1); rot = dir * (p * p * 2.6 + p * 0.8) * (s.reduced ? 0.35 : 1); const v = land(0.6); y = p * 2 - (v > 0 ? 5 + Math.max(0, Math.sin(Math.min(1, v / 0.14) * Math.PI)) * 4 * am : 0); if (v > 0) { rot = dir * (s.reduced ? 1.19 : 3.4 + 0.16 * Math.min(1, v / 0.1)); dust = v / 0.36; } Q.w = p; Q.w8 = 0; Q.fold = 0;
    } else if (F === 'giant') {   // over like a tree: arms thrown up, one leg off the ground, dust where he lands
      const p = clamp(u / 0.62, 0, 1), th = p * p * (0.35 + 0.65 * p); rot = dir * 1.38 * th; x = dir * 8 * p; piv = 0; const v = u - 0.62; if (v > 0) { rot -= dir * 0.07 * am * Math.max(0, Math.sin(Math.min(1, v / 0.15) * Math.PI)); dust = v / 0.36; dk = 2.3; dx = dir * H * 0.55; land(0.62); y = -4; }
      const g = Q.g; g.a = dir > 0 ? 0.15 : smooth01(p * 1.5); g.b = dir > 0 ? smooth01(p * 1.5) : 0.15; g.za = g.zb = 0; g.sw = 0; g.cs = 0; g.bob = 0.4; gx = 0.5; gs = 0.8;
    } else if (F === 'flip') {   // over onto its shell, legs in the air
      const p = clamp(u / 0.5, 0, 1); rot = dir * Math.PI * smooth01(p); piv = -H * 0.36; y = -Math.sin(p * Math.PI) * 15 * am + H * 0.02 * p; const v = land(0.5); if (v > 0) dust = v / 0.4; if (Q) { Q.st = 'mv'; Q.ph = (u * 3.4) % 1; Q.f8 = Math.floor(Q.ph * 8) & 7; Q.g = gait8(Q.ph, true); }
    }
    // ANIM REPAIR (effects): he goes in one piece: he settles flat into the road while dust rolls up all along him and closes over him; no cut line, no loose parts (the clip from the feet up is gone)
    const go = clamp((u - gs) / (0.985 - gs), 0, 1);
    if (dust >= 0 && dust < 1) putSmall(ctx, F === 'spin' && FEATHER[key] ? featherPuff(FEATHER[key]) : DUST, Math.min(3, Math.floor(dust * 4)), dx, fl ? 9 : 1, 0, dk, res, far, clamp((1 - dust) * 3, 0, 1));
    const ga0 = ctx.globalAlpha; ctx.globalAlpha *= clamp((1 - go) / 0.3, 0, 1); ctx.save(); if (go > 0) ctx.scale(1 + 0.1 * go, 1 - 0.8 * go * go); if (V.o.hover && !fl) ctx.translate(0, -V.o.hover * (1 - smooth01(u * 2)));
    ctx.translate(x, y + piv); if (kx !== 1 || ky !== 1) ctx.scale(kx, ky); if (rot) ctx.rotate(rot); ctx.translate(0, -piv);
    if (Q) { const P = PUT; Q.fr = view === 'front'; P.o = V.o; P.ctx = ctx; P.view = view; P.res = res; P.far = far; P.tint = null; P.fl = 0; P.alpha = 1; P.strips = 0; P.t = t; P.noK = true; P.pass = 0; try { V.o.rig(Q, fl || F === 'giant' ? putLive : putFall); } finally { CUTY = null; } }
    else { putV(ctx, viewFrame(o, 'mv', Math.floor(u * 11) % (o.states.mv || 1), 'n', res, far), 0, 0); CUTY = null; }
    ctx.restore(); ctx.globalAlpha = ga0;
    if (go > 0) for (let i = 0; i < 3; i++) { const v = clamp(go * 1.35 - i * 0.14, 0, 1), k = (H / 95) * (0.72 + 0.16 * ((i * 2) % 3)); if (v > 0 && v < 1) putSmall(ctx, fl && FEATHER[key] && i === 1 ? featherPuff(FEATHER[key]) : DUST, Math.min(3, Math.floor(v * 4)), x + dir * H * (gx + (i - 1) * 0.3), 2 + (i === 1 ? 2 : 0), 0, k, res, far, 1); }
    ctx.restore(); return true;
  }
  ART.drawCorpse = function (ctx, id, u, s) { try { BUD.on = !!(s && s.live); const r = drawCorpse0(ctx, String(id), +u, s || {}); BUD.on = false; return r; } catch (e) { CUTY = null; BUD.on = false; if (ENC.warned++ < 6) console.warn('[art_world] drawCorpse failed for ' + id, e); return false; } };
  ART.corpseKind = (id) => FALL[ALIAS[id] || id] || 'back';

  // unknown ids with a view: a palette-coloured outlined capsule 60 u tall, two eyes on the front (RESTYLE §2.4)
  function fallbackView(ctx, id, s, view) {
    const d = (G.DATA && G.DATA.ENEMIES && G.DATA.ENEMIES[id]) || NO;
    const pal = (G.DATA && G.DATA.CARTOON && G.DATA.CARTOON.palette) || NO;
    const cols = [pal.hostile || MAGC, pal.stone || '#C7C1D9', '#B36BFF', pal.warn || '#FFD23F'];
    const col = (d.colors && (d.colors.body || d.colors.skin || d.colors.coat)) || cols[(hash(String(id).length * 31 + (String(id).charCodeAt(0) || 0)) * 4) | 0];
    const sc = s.scale > 0 ? +s.scale : 1;
    ctx.save(); ctx.scale(sc, sc);
    CK.ow = ct().ow;
    kL(ctx, 0, -48, 0, -12, 12, 12, col, { sd: 3, hi: [-4, -50, 3, 4] });
    if (view !== 'back') { kEye(ctx, -4, -46, 3, TEALC); kEye(ctx, 4, -46, 3, TEALC); }
    const fl = +s.flash || 0;
    if (fl > 0.01) { ctx.globalAlpha *= fl; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); capsule(ctx, 0, -48, 0, -12, 12, 12); ctx.fill(); }
    ctx.restore();
  }

  // pre-warm (RESTYLE §2.1): on a biome change, build the move cycle of the recently seen enemies (both views) at the
  // 3 most used buckets, at most 2 ms of building per frame (run from drawBackground)
  function queueWarm(key) {
    if (VW.warmKey === key) return;
    VW.warmKey = key;
    VW.warm.length = 0;
    const bs = Object.keys(VW.hist).map(Number).sort((a, b) => VW.hist[b] - VW.hist[a]).slice(0, 3);
    if (!bs.length) bs.push(0.75, 1, 2);
    const ids = Object.keys(VW.seen).filter((id) => CC.tick - VW.seen[id] < 120000);
    for (const id of ['spartos', 'vrykolakas', 'harpy']) if (ids.indexOf(id) < 0) ids.push(id);
    for (const id of ids) {
      const V = VD[id];
      if (!V || id === 'hydra_spawn' || (V.o && V.o.lay)) continue;   // ANIM P3: near by, a layered figure is never drawn as one picture; warmEnemy makes its layers
      for (const b of bs) for (const v of ['back', 'front']) {
        const o = V[v];
        const r = capRes(o, EBL[pickLadder(EBL, b)]);
        for (let f = 0; f < (o.states.mv || 1); f++) VW.warm.push(() => viewFrame(o, 'mv', f, 'n', r, false));
      }
    }
  }
  function runWarm() {
    if (!VW.warm.length) return;
    const t0 = now();
    while (VW.warm.length && now() - t0 < 2) { const fn = VW.warm.shift(); try { fn(); } catch (e) { /* builds lazily later */ } }
  }

  // PLAYTEST1 §4.3: G.ART.warmEnemy(id, px) - core calls it when the director first queues a type; px = device px per
  // world unit at the runner (k_R x dpr). It queues the type's front-view move frames at every (far, bucket) pair an
  // approach from the spawn point (k about 0.25 x k_R) to the runner and a little past will use, built one sprite per >= 8 ms.
  const EW = { q: [], done: Object.create(null), lastT: 0, built: 0 };
  function warmEnemy(id, px) {
    let key = ALIAS[id] || id;
    if (!VD[key]) return 0;
    px = +px > 0 ? +px : 2;
    const pq = Math.round(px * 4);
    if (EW.done[key] === pq) return 0;
    EW.done[key] = pq;
    const dpr = Math.max(1, devDpr());
    const lay = VD[key].o.lay, views = lay ? Object.keys(lay).map((k) => lay[k].front).concat(VD[key].o.flyer ? [] : [VD[key].front]) : key === 'hydra_spawn' ? [VD.__hydra_body.front, VD.__hydra_head.front] : [VD[key].front];   /* ANIM P3: a layered figure's own pictures; far away it walks as one */
    const pairs = [];
    for (let need = px * 0.22; need <= px * 1.25; need *= 1.03) {
      const far = need / dpr < ct().farK;
      const li = pickLadder(EBL, need);
      // the pick, and the bucket below it while the hysteresis still holds it (an approach only grows the need)
      for (let l = li; l >= Math.max(0, li - 1); l--) {
        if (l < li && EBL[l] * 1.3 < need) break;
        const tag = (far ? 'f' : 'n') + l;
        if (pairs.indexOf(tag) < 0) pairs.push(tag);
      }
    }
    let n = 0;
    for (const o of views) {
      if (!o) continue;
      const st = o.states.mv ? 'mv' : o.base;
      const nf = o.states[st] || 1, whole = lay && o === VD[key].front;
      for (const tag of pairs) {
        const far = tag[0] === 'f', r = capRes(o, EBL[+tag.slice(1)]);
        if (lay && !VD[key].o.flyer && whole !== far) continue;
        for (let f = 0; f < nf; f++) { EW.q.push([o, st, f, r, far]); n++; }
      }
    }
    // ANIM P3: then what it needs at close quarters (wind-up, blow, hurt) at the size it has beside the hero, and what is left of it when it falls
    if (lay) { const r0 = capRes(views[0], EBL[pickLadder(EBL, px)]); for (const k in lay) { const o = lay[k].front; for (const st in o.states) if (st !== 'mv' && st !== o.base) for (let f = 0; f < o.states[st]; f++) { EW.q.push([o, st, f, r0, false]); n++; } } }
    const fam = FALL[key], bits = [];
    if (fam === 'bones') for (let f = 0; f < 6; f++) bits.push([DEBRIS, 'p', f]); else if (fam === 'wreck') for (const f of [6, 7, 8]) bits.push([DEBRIS, 'p', f]);
    if (fam === 'wisp') for (let f = 0; f < 3; f++) bits.push([wispOf(WISPC[key] || '#C9F7EE'), 'd', f]); else for (let f = 0; f < 4; f++) { bits.push([DUST, 'd', f]); if (FEATHER[key]) bits.push([featherPuff(FEATHER[key]), 'd', f]); }
    const near = pairs.filter((q) => q[0] === 'n'), two = pairs.filter((q) => q[0] === 'f').slice(-1).concat(near.slice(-2));   // three sizes are enough, another one stands in for a frame
    for (const tag of two) for (const b of bits) { EW.q.push([b[0], b[1], b[2], capRes(b[0], EBL[+tag.slice(1)]), tag[0] === 'f']); n++; }
    return n;
  }
  function runEnemyWarm() {
    if (!EW.q.length) return;
    const t = now();
    if (t - EW.lastT < 8) return;
    EW.lastT = t; BUD.on = false;
    const j = EW.q.shift();
    try { const b = CC.built; viewFrame(j[0], j[1], j[2], j[5] || 'n', j[3], j[4]); budgetTick(CC.built - b); EW.built++; } catch (e) { /* built lazily later */ }
  }
  ART.warmEnemy = function (id, px) { try { return warmEnemy(String(id), px); } catch (e) { return 0; } };

  // ================================================================== RESTYLE P3: the perspective backdrop (RESTYLE §1.5 step 1, §2.2)
  // When weather.cam (a G.CAM.frame() snapshot) is set, drawBackground and drawForeground draw in screen space (CSS px)
  // over the full W x H plus cam.overscan px past every edge: sky, sun, 3 rows of clouds, far mountains and near hills
  // (two cached tiles, parallax 0.03 and 0.06 with camY), the ground with cross stripes, the projected road (cross bands every 80 world x
  // scrolling with scrollX, lane dashes at y 370 and 440, kerbs), scenery billboards beside the road, the bridge deck
  // and rails, and the storm, night and eclipse tints. Below the zMin line the road and ground continue with the true
  // perspective (nothing in the world is projected there, the backdrop just extends the road edges).
  const CB = {
    argos: { sky: ['#5EC8FF', '#B8ECFF'], sun: '#FFE45E', cloud: '#FFFFFF', ridge: ['#A9CDF2', '#78ABDF'], ground: ['#7ED957', '#70CB4B'],
      road: '#E9B872', roadDark: '#D9A35E', lane: '#FFF4D6', kerb: ['#E8453C', '#FFF4D6'], stone: '#EEE6F4', leaf: '#3FA34A', trunk: '#8A5A34',
      accent: '#FFC83D', fire: '#FF8A2A', props: ['cypress', 'olive', 'column', 'statue', 'rock', 'shrine', 'brazier'], feature: 'temple' },
    thessaly: { sky: ['#7FC4F0', '#E4F4FF'], sun: '#FFF6C0', cloud: '#FFFFFF', ridge: ['#D2DEF4', '#A6BCE6'], ground: ['#F4F8FF', '#E3ECF8'],
      road: '#D9CBB2', roadDark: '#C8B89C', lane: '#FFFFFF', kerb: ['#3A7BD5', '#FFFFFF'], stone: '#DCE0EE', leaf: '#2E7A5A', trunk: '#6A4A34',
      accent: '#9AD8FF', fire: '#FF9A3A', props: ['pine', 'rock', 'column', 'statue', 'shrine', 'brazier', 'deadtree'], feature: 'snow' },
    obsidian: { sky: ['#FF8A5B', '#FFD2A0'], sun: '#FFE45E', cloud: '#FFE2C8', ridge: ['#9A6A9A', '#6A3A70'], ground: ['#5A4470', '#4E3B62'],
      road: '#D2A276', roadDark: '#BE8C62', lane: '#FFE9C8', kerb: ['#FF5A3A', '#2E2238'], stone: '#7A6A8E', leaf: '#4E7A3A', trunk: '#5A3A2A',
      accent: '#FF5A3A', fire: '#FF8A2A', props: ['spike', 'rock', 'column', 'brazier', 'statue', 'spike', 'deadtree'], feature: 'spikes' },
    groves: { sky: ['#B98BE8', '#FFCFB8'], sun: '#FFD27A', cloud: '#FFE8F0', ridge: ['#9AA6DE', '#6A7AC0'], ground: ['#62C462', '#56B556'],
      road: '#DDBE8E', roadDark: '#CCA878', lane: '#FFF4D6', kerb: ['#FFC83D', '#8A5A34'], stone: '#ECE2F0', leaf: '#2E8A4A', trunk: '#7A4A2A',
      accent: '#FFC83D', fire: '#FF9A3A', props: ['olive', 'cypress', 'shrine', 'statue', 'brazier', 'olive', 'column'], feature: 'temple' },
    etna: { sky: ['#FF6A3D', '#FFC06B'], sun: '#FFF0A0', cloud: '#9A7A78', ridge: ['#8A4A48', '#5A2E34'], ground: ['#5A4A50', '#4E4046'],
      road: '#A8988C', roadDark: '#968678', lane: '#FFD2A0', kerb: ['#FF5A1A', '#2A2226'], stone: '#8A7E80', leaf: '#5A6A3A', trunk: '#3A2A26',
      accent: '#FF5A1A', fire: '#FF7A2A', props: ['vent', 'spike', 'rock', 'deadtree', 'brazier', 'column', 'vent'], feature: 'volcano' },
    broken_gates: { sky: ['#3A2A7E', '#8A6AD0'], sun: null, moon: '#EAF2FF', cloud: '#5E4EA6', ridge: ['#5A4A9A', '#30266A'], ground: ['#44507A', '#3C476E'],
      road: '#9AA8C0', roadDark: '#8696B0', lane: '#D8FFF6', kerb: ['#5CF2D6', '#2A2440'], stone: '#9A9AC0', leaf: '#3A6A6A', trunk: '#2A2440',
      accent: '#5CF2D6', fire: '#5CF2D6', props: ['gate', 'column', 'statue', 'deadtree', 'brazier', 'spike', 'rock'], feature: 'gates' },
  };
  // WORLDS B.2: the fourteen biomes of the Underworld, the Ocean and Olympus. `amb`: what drifts in the foreground
  // (ember, bubble, petal, snow, wisp, mote, spark); `river`: a band of fire or black water beside the left verge.
  Object.assign(CB, {
    asphodel: { sky: ['#3B3F7A', '#B9A6D8'], sun: null, cloud: '#8E88BE', ridge: ['#7E78B4', '#5F6A96'], ground: ['#6A7A8A', '#5E6C7E'],
      road: '#B8B2C8', roadDark: '#A39DB6', lane: '#F2EBC0', kerb: ['#E9E2C0', '#3A3560'], stone: '#C4BEDA', leaf: '#8FA0A8', trunk: '#EFEAF4',
      accent: '#F2EBC0', fire: '#5CF2A0', amb: 'wisp', flowers: '#F6F0D0', props: ['poplar', 'bone_heap', 'poplar', 'urn_grave', 'soul_brazier', 'rock', 'deadtree'], feature: 'grove' },
    styx: { sky: ['#16304A', '#4FA08E'], sun: null, cloud: '#3E7078', ridge: ['#2E6068', '#24485A'], ground: ['#35505A', '#2C444E'],
      road: '#8E9AA2', roadDark: '#7C8890', lane: '#D8E8E4', kerb: ['#5CF2D6', '#1C2A3A'], stone: '#8E9CA8', leaf: '#3A6A5E', trunk: '#5A5048',
      accent: '#C9A24A', fire: '#5CF2A0', amb: 'wisp', water: 1, river: ['#0A1826', '#1E4656', '#6CC4B8'], props: ['ferry_post', 'soul_brazier', 'urn_grave', 'black_column', 'rock', 'spike', 'ferry_post'], feature: 'ferry' },
    phlegethon: { sky: ['#3A0F2A', '#E0562E'], sun: null, cloud: '#6A2A3A', ridge: ['#8A2E34', '#5A2230'], ground: ['#4A2A3A', '#3E2230'],
      road: '#97868E', roadDark: '#85747C', lane: '#FFD2A0', kerb: ['#FF7A2A', '#2A1622'], stone: '#7E6A78', leaf: '#5A4A3A', trunk: '#33202A',
      accent: '#FF7A2A', fire: '#FF7A2A', amb: 'ember', river: ['#7A1E16', '#FF6A1E', '#FFD54A'], props: ['soul_brazier', 'spike', 'bone_heap', 'black_column', 'rock', 'spike', 'deadtree'], feature: 'volcano' },
    house_of_hades: { sky: ['#1A1238', '#6A3FA8'], sun: null, cloud: '#3E2C70', ridge: ['#4A3488', '#2C2258'], ground: ['#3A3060', '#302852'],
      road: '#A9A0C4', roadDark: '#968DB2', lane: '#F0E2B0', kerb: ['#C9A24A', '#1E1636'], stone: '#4A4070', leaf: '#4A6A6A', trunk: '#D8D0EC',
      accent: '#C9A24A', fire: '#5CF2A0', amb: 'wisp', props: ['black_column', 'soul_brazier', 'black_column', 'poplar', 'urn_grave', 'spike', 'rock'], feature: 'palace' },
    foam_shore: { sky: ['#39B8F0', '#D8F6FF'], sun: '#FFF6B8', cloud: '#FFFFFF', ridge: ['#2FA0D8', '#D2B87E'], ground: ['#DCC48E', '#CDB47C'],
      road: '#EBD3A0', roadDark: '#D8BE8A', lane: '#FFFFFF', kerb: ['#FFFFFF', '#2F86C8'], stone: '#E4DCCB', leaf: '#4FA878', trunk: '#8A5A34',
      accent: '#FF8FA0', fire: '#FFC24A', amb: 'bubble', wall: 0.8, props: ['anchor', 'amphora_wreck', 'kelp', 'shell_lamp', 'rock', 'kelp', 'statue'], feature: 'ship' },
    drowned_city: { sky: ['#1E86C4', '#9CE6EE'], sun: '#F4FFEE', cloud: '#D8F6FA', ridge: ['#1C7AB4', '#8CAE9E'], ground: ['#9FB49A', '#8FA48C'],
      road: '#D9CDB0', roadDark: '#C6B99A', lane: '#FFFBEA', kerb: ['#7FD8C8', '#2C5A78'], stone: '#E4DEC8', leaf: '#3F9A78', trunk: '#6A7A5A',
      accent: '#E88A6A', fire: '#FFC24A', amb: 'bubble', wall: 1.15, props: ['drowned_column', 'amphora_wreck', 'kelp', 'drowned_column', 'coral', 'statue', 'rock'], feature: 'temple' },
    coral_deep: { sky: ['#1A6FB4', '#7FE0DC'], sun: '#EFFFF0', cloud: '#A8ECEC', ridge: ['#17609C', '#B98E8C'], ground: ['#C9A892', '#BC9880'],
      road: '#EAD0B0', roadDark: '#D8BC9A', lane: '#FFF4E4', kerb: ['#FF8FA0', '#23507E'], stone: '#D8B8A8', leaf: '#4FB08A', trunk: '#A86A6A',
      accent: '#FF8FA0', fire: '#FFC24A', amb: 'bubble', wall: 1.25, props: ['coral', 'kelp', 'coral', 'shell_lamp', 'coral', 'rock', 'kelp'], feature: 'coral' },
    black_trench: { sky: ['#0A2348', '#2A6A98'], sun: null, cloud: '#2A5684', ridge: ['#0E2E58', '#36566E'], ground: ['#4A6070', '#3E5262'],
      road: '#A6B2B8', roadDark: '#94A0A6', lane: '#E8F4F0', kerb: ['#5CF2D6', '#0E1E38'], stone: '#8A98A8', leaf: '#3A7A72', trunk: '#4A5A5A',
      accent: '#5CF2D6', fire: '#5CF2D6', amb: 'bubble', wall: 1.7, props: ['anchor', 'drowned_column', 'shell_lamp', 'kelp', 'rock', 'rock', 'anchor'], feature: 'whale' },
    sea_throne: { sky: ['#0E4C8A', '#58C8D8'], sun: '#EFFFF0', cloud: '#8CD8E4', ridge: ['#125A9A', '#74A4A8'], ground: ['#8FB0AC', '#7EA09C'],
      road: '#E8DCC0', roadDark: '#D6C8A8', lane: '#FFFDF0', kerb: ['#FFC83D', '#1F4E8C'], stone: '#F0E8E0', leaf: '#4FA890', trunk: '#8A7A6A',
      accent: '#FF9E7A', fire: '#FFC83D', amb: 'bubble', wall: 1.35, props: ['shell_lamp', 'drowned_column', 'coral', 'shell_lamp', 'statue', 'anchor', 'coral'], feature: 'palace' },
    cloud_stairs: { sky: ['#58B8F4', '#FFF1D0'], sun: '#FFE27A', cloud: '#FFFFFF', ridge: ['#A8CCF0', '#8CB8C8'], ground: ['#8CCB74', '#7CBA66'],
      road: '#EFE6D2', roadDark: '#DDD3BC', lane: '#FFC83D', kerb: ['#FFFFFF', '#7FA6CC'], stone: '#FAF4EA', leaf: '#4FA856', trunk: '#8A5A34',
      accent: '#FFC83D', fire: '#FF9A3A', amb: 'mote', props: ['marble_column', 'cloud_bank', 'laurel_tree', 'marble_column', 'olive', 'cloud_bank', 'shrine'], feature: 'stair' },
    muse_meadow: { sky: ['#6FC4F6', '#FFE3EC'], sun: '#FFF1A8', cloud: '#FFFFFF', ridge: ['#A8CFEA', '#7CBE8C'], ground: ['#72C46A', '#62B25C'],
      road: '#E9DDC2', roadDark: '#D8CAAC', lane: '#FFFFFF', kerb: ['#FFC83D', '#6E9A58'], stone: '#FAF2EC', leaf: '#3F9E54', trunk: '#8A5A34',
      accent: '#FF9EC4', fire: '#FF9A3A', amb: 'petal', flowers: '#FF9EC4', props: ['laurel_tree', 'marble_column', 'laurel_tree', 'gold_brazier', 'olive', 'shrine', 'laurel_tree'], feature: 'tholos' },
    eagle_crags: { sky: ['#4A9BE0', '#FFD9A8'], sun: '#FFD27A', cloud: '#FFF4E4', ridge: ['#8AA4C8', '#8E94A2'], ground: ['#9A9C9E', '#8A8C90'],
      road: '#D9D2C6', roadDark: '#C8C0B2', lane: '#FFFFFF', kerb: ['#C98A3A', '#56606E'], stone: '#C2C2C8', leaf: '#5A8A5A', trunk: '#6A5240',
      accent: '#C98A3A', fire: '#FF9A3A', amb: 'snow', props: ['eagle_perch', 'rock', 'cloud_bank', 'lightning_mast', 'olive', 'rock', 'shrine'], feature: 'eagle' },
    storm_terrace: { sky: ['#3A4270', '#B9A8C8'], sun: null, cloud: '#6A6C98', ridge: ['#6E76A4', '#5E6690'], ground: ['#7E86A0', '#70789A'],
      road: '#CFCBD6', roadDark: '#BCB8C6', lane: '#FFFFFF', kerb: ['#FFE36B', '#3E4468'], stone: '#DAD8E6', leaf: '#5A7A6A', trunk: '#5A4A4A',
      accent: '#C98A3A', fire: '#FFB03A', amb: 'spark', storm: 1, props: ['lightning_mast', 'marble_column', 'cloud_bank', 'lightning_mast', 'gold_brazier', 'olive', 'shrine'], feature: 'masts' },
    thunder_throne: { sky: ['#2A2F66', '#FFC97A'], sun: '#FFE9A8', cloud: '#B88CA8', ridge: ['#8C7CB4', '#8A76A8'], ground: ['#A89CC0', '#988CB4'],
      road: '#F0E4C4', roadDark: '#DED0AC', lane: '#FFFFFF', kerb: ['#FFC83D', '#4A3A78'], stone: '#FBF2E6', leaf: '#5A9A6A', trunk: '#7A5A44',
      accent: '#FFC83D', fire: '#FF9A3A', amb: 'mote', props: ['gold_brazier', 'marble_column', 'eagle_perch', 'marble_column', 'cloud_bank', 'gold_brazier', 'shrine'], feature: 'temple' },
  });
  const BGV = { warned: 0, lastKey: '', ah: 0.85, rc: 0.55, lastT: null, lastScroll: null };
  function camConsts() {
    const C = (G.DATA && G.DATA.CAMERA) || NO;
    BGV.ah = +C.aheadStretch || 0.85; BGV.rc = +C.rearCompress || 0.55;
  }
  // raw depth of sim x (may fall below zMin: the backdrop keeps the true perspective there)
  function bz(cam, x) { const d = x - cam.anchorX; return cam.back + (d >= 0 ? d * BGV.ah : d * BGV.rc); }
  function bx(cam, z) { const d = z - cam.back; return cam.anchorX + (d >= 0 ? d / BGV.ah : d / BGV.rc); }
  function bsy(cam, z) { return cam.horizonY + cam.height * cam.f / z; }
  function bzOfSy(cam, sy) { return cam.height * cam.f / Math.max(1e-3, sy - cam.horizonY); }
  function bsx(cam, y, z) { return cam.cx + (y - cam.camY) * cam.latMul * cam.f / z; }
  // one projected ground quad: lateral y0..y1, depth z0 (near) .. z1 (far)
  function gquad(ctx, cam, y0, y1, z0, z1) {
    const s0 = bsy(cam, z0), s1 = bsy(cam, z1);
    ctx.moveTo(bsx(cam, y0, z0), s0); ctx.lineTo(bsx(cam, y1, z0), s0);
    ctx.lineTo(bsx(cam, y1, z1), s1); ctx.lineTo(bsx(cam, y0, z1), s1); ctx.closePath();
  }
  function camRes(ctx) { return clamp(Math.ceil(pxScale(ctx) * 2 - 0.25) / 2, 1, 3); }

  // ---- sprites: sun, clouds, the ridge tile and the billboards
  function cSun(B, r, res) {
    return cache('cb:sun:' + (B.sun || B.moon) + ':' + Math.round(r), r * 2.6, r * 2.6, (c) => {
      const x = r * 1.3;
      const g = c.createRadialGradient(x, x, r * 0.8, x, x, r * 1.3);
      g.addColorStop(0, rgba(B.sun || B.moon, 0.5)); g.addColorStop(1, rgba(B.sun || B.moon, 0));
      c.fillStyle = g; c.fillRect(0, 0, r * 2.6, r * 2.6);
      CK.ow = Math.max(2, r * 0.09);
      kC(c, x, x, r, B.sun || B.moon, { sd: B.sun ? r * 0.12 : r * 0.25, shadow: B.sun ? cdark(B.sun, 0.08) : '#B8C4E0', hi: [x - r * 0.35, x - r * 0.4, r * 0.28, r * 0.2] });
      CK.ow = ct().ow;
    }, { res, rk: 'cb' });
  }
  function cCloud(B, v, w, res) {
    const h = w * 0.5;
    // (the canvas leaves room for the end puffs and their ink, so no cloud has a cut-off straight side)
    const m = Math.ceil(w * 0.14);
    return cache('cb:cloud:' + B.cloud + ':' + v + ':' + Math.round(w), w + 8 + m * 2, h * 1.35 + 8, (c) => {
      c.translate(m, h * 0.35);
      const R = rng(v * 97 + 13);
      const n = 4 + (v % 3);
      const puffs = [];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const r = h * (0.28 + 0.22 * Math.sin(u * Math.PI)) * (0.85 + R() * 0.3);
        puffs.push([4 + w * (0.1 + 0.8 * u), 4 + h - r * 0.9 - 2, r]);
      }
      const path = (q) => { for (const p of puffs) circ(q, p[0], p[1], p[2]); q.rect(4 + w * 0.1, 4 + h * 0.6, w * 0.8, h * 0.4 - 2); };
      // outline first (thick, so overlapping puffs show only their outer edge), then the fill and a flat cel base
      c.beginPath(); path(c); c.lineWidth = Math.max(3, w * 0.04) * 2; c.strokeStyle = ct().ink; c.lineJoin = 'round'; c.stroke();
      c.beginPath(); path(c); c.fillStyle = B.cloud; c.fill();
      c.save(); c.beginPath(); path(c); c.clip();
      c.fillStyle = cdark(B.cloud, 0.12); c.fillRect(0, 4 + h * 0.72, w + 8, h);
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); ell(c, puffs[1][0], puffs[1][1] - puffs[1][2] * 0.4, puffs[1][2] * 0.4, puffs[1][2] * 0.22); c.fill();
      c.restore();
    }, { res, rk: 'cb', trim: true });
  }
  // ---- PLAYTEST2 §8: two hill tiles that sit on the ground, nothing floating.
  //   cFar:  the far mountains (parallax 0.03), no buildings; their foot is hazed by colour inside the opaque tile.
  //   cNear: the near hills (0.06). Every landmark stands on a terrace: the crest is flattened under its footprint + 20 %
  //          and eased back over 30 % more; the landmark is painted first with its foundation 4 px below the terrace line
  //          and the hill is painted over it, so the hill always covers the base. The foot blends into farGround,
  //          which is also the colour the ground starts with.
  const LAND = {   // u: place along the tile; w: footprint in ridge heights; trees: clumps on the crest
    argos: { far: 'roll', marks: [['temple', 0.24, 0.42], ['village', 0.56, 0.66], ['temple', 0.86, 0.3]], tree: 'cypress', trees: [0.12, 0.38, 0.72] },
    thessaly: { far: 'snow', marks: [['shrine', 0.22, 0.26], ['hut', 0.6, 0.28]], tree: 'pine', trees: [0.1, 0.36, 0.46, 0.8, 0.9] },
    obsidian: { fog: 0.13, far: 'mesa', marks: [['spikes', 0.18, 0.4], ['arch', 0.52, 0.36], ['spikes', 0.82, 0.46]], tree: 'dead', trees: [0.35, 0.68] },
    groves: { far: 'roll', marks: [['temple', 0.26, 0.38], ['farm', 0.62, 0.42]], tree: 'olive', trees: [0.1, 0.42, 0.48, 0.8, 0.88] },
    etna: { fog: 0.13, far: 'volcano', marks: [['tower', 0.24, 0.2], ['tower', 0.74, 0.16]], tree: 'dead', trees: [0.12, 0.42, 0.56, 0.9] },
    broken_gates: { fog: 0.2, far: 'cliff', marks: [['gate', 0.28, 0.5], ['stumps', 0.66, 0.44]], tree: 'dead', trees: [0.1, 0.48, 0.86] },
  };
  // WORLDS B.2. tall: the near tile's height (room for a tall landmark over the crest)
  Object.assign(LAND, {
    asphodel: { fog: 0.25, tall: 1.2, far: 'roll', marks: [['grove', 0.2, 0.62], ['stumps', 0.52, 0.3], ['grove', 0.82, 0.7]], tree: 'bare', trees: [0.06, 0.36, 0.42, 0.66] },
    styx: { fog: 0.2, tall: 1.2, far: 'cliff', marks: [['ferry', 0.27, 0.74], ['stumps', 0.72, 0.34]], tree: 'dead', trees: [0.08, 0.5, 0.92] },
    phlegethon: { fog: 0.16, tall: 1.1, far: 'volcano', marks: [['spikes', 0.2, 0.4], ['tower', 0.52, 0.17], ['spikes', 0.82, 0.46]], tree: 'dead', trees: [0.38, 0.68] },
    house_of_hades: { fog: 0.2, tall: 1.5, far: 'cliff', marks: [['palace', 0.26, 1.02], ['palace', 0.76, 0.6]], tree: 'bare', trees: [0.05, 0.5, 0.56] },
    foam_shore: { tall: 1.2, far: 'seawall', marks: [['ship', 0.26, 0.74], ['shells', 0.72, 0.36]], tree: 'kelp', trees: [0.08, 0.48, 0.9] },
    drowned_city: { tall: 1.25, far: 'seawall', marks: [['leaning', 0.24, 0.56], ['stumps', 0.54, 0.36], ['leaning', 0.84, 0.4]], tree: 'kelp', trees: [0.08, 0.4, 0.68] },
    coral_deep: { tall: 1.3, far: 'seawall', marks: [['coralarch', 0.27, 0.9], ['shells', 0.76, 0.36]], tree: 'coral', trees: [0.05, 0.54, 0.6, 0.92] },
    black_trench: { fog: 0.2, tall: 1.2, far: 'seawall', marks: [['whale', 0.28, 1.0], ['stumps', 0.78, 0.3]], tree: 'kelp', trees: [0.06, 0.56, 0.94] },
    sea_throne: { tall: 1.5, far: 'seawall', marks: [['shellpalace', 0.27, 0.96], ['shells', 0.76, 0.36]], tree: 'coral', trees: [0.05, 0.55, 0.92] },
    cloud_stairs: { tall: 1.4, far: 'roll', marks: [['stair', 0.26, 0.8], ['temple', 0.74, 0.34]], tree: 'laurel', trees: [0.05, 0.5, 0.58, 0.92] },
    muse_meadow: { tall: 1.3, far: 'roll', marks: [['tholos', 0.26, 0.5], ['temple', 0.62, 0.36], ['tholos', 0.88, 0.3]], tree: 'laurel', trees: [0.08, 0.42, 0.48, 0.76] },
    eagle_crags: { tall: 1.45, far: 'snow', marks: [['eagle', 0.26, 0.56], ['shrine', 0.72, 0.24]], tree: 'pine', trees: [0.06, 0.46, 0.54, 0.92] },
    storm_terrace: { fog: 0.25, tall: 1.4, far: 'snow', marks: [['masts', 0.24, 0.66], ['temple', 0.56, 0.36], ['masts', 0.85, 0.44]], tree: 'laurel', trees: [0.06, 0.42, 0.7] },
    thunder_throne: { fog: 0.28, tall: 1.55, far: 'snow', marks: [['greattemple', 0.27, 1.0], ['masts', 0.77, 0.4]], tree: 'laurel', trees: [0.05, 0.56, 0.94] },
  });
  const HILL = { probe: Object.create(null), fg: Object.create(null) };
  function farGround(key) {
    const B = CB[key] || CB.argos;
    return HILL.fg[key] || (HILL.fg[key] = mix(B.ground[0], B.sky[1], (LAND[key] || LAND.argos).fog || 0.35));
  }
  function waveFn(TWd, terms, seed) {   // 0..1, seamless over the tile
    const T = [], r2 = rng(seed);
    let n = 0;
    for (let i = 0; i < terms.length; i++) { T.push([terms[i], r2() * TAU, 1 / (i + 1)]); n += 1 / (i + 1); }
    return (x) => { let v = 0; for (const t of T) v += Math.sin(TAU * t[0] * x / TWd + t[1]) * t[2]; return 0.5 + 0.5 * v / n; };
  }
  // one opaque hill: the outline of the crest only (no ink down the sides or along the foot)
  function hillBand(c, TWd, h, crest, fill, inkCol, lw) {
    c.beginPath(); c.moveTo(-4, h);
    for (let x = -4; x <= TWd + 4; x += 2) c.lineTo(x, crest(((x % TWd) + TWd) % TWd));
    c.lineTo(TWd + 4, h); c.closePath(); c.fillStyle = fill; c.fill();
    c.beginPath();
    for (let x = -4; x <= TWd + 4; x += 2) { const y = crest(((x % TWd) + TWd) % TWd); if (x < -2) c.moveTo(x, y); else c.lineTo(x, y); }
    c.lineWidth = lw; c.strokeStyle = inkCol; c.lineJoin = 'round'; c.lineCap = 'butt'; c.stroke();
  }
  // the parted sea: an opaque wall of water with a foam crest, light shafts and fish as shapes inside it. layer 0: the deep
  // wall, layer 1: the paler, lower swell in front. Both wrap; camScene lets them drift sideways slowly.
  function cSeawall(key, B, W, rh, res, layer) {
    const TWd = Math.round(W * 1.2), H0 = rh * (B.wall || 1) * (layer ? 0.62 : 1), h = Math.round(H0 + rh * 0.14) + 4;
    return cache('cb:far:' + key + ':sea' + layer + ':' + TWd + ':' + Math.round(rh), TWd, h, (c) => {
      const seed = key.length * 11 + 3 + layer * 7, w0 = waveFn(TWd, [3, 7, 12], seed), lw = Math.max(1.4, rh * 0.026);
      const top = layer ? mix(B.ridge[0], B.sky[1], 0.3) : B.ridge[0], deep = mix(B.ridge[0], '#071A34', layer ? 0.1 : 0.28);
      const crest = (x) => h - H0 * (0.9 + 0.1 * w0(x));
      const g = c.createLinearGradient(0, h - H0, 0, h); g.addColorStop(0, top); g.addColorStop(0.55, mix(top, deep, 0.7)); g.addColorStop(1, layer ? mix(deep, B.sky[1], 0.25) : deep);
      hillBand(c, TWd, h, crest, g, mix(ct().ink, top, 0.25), lw);
      const R = rng(seed);
      c.save(); c.beginPath(); c.moveTo(-4, h); for (let x = -4; x <= TWd + 4; x += 2) c.lineTo(x, crest(((x % TWd) + TWd) % TWd) + lw * 0.5); c.lineTo(TWd + 4, h); c.closePath(); c.clip();
      c.fillStyle = rgba(mix(B.sky[1], '#FFFFFF', 0.3), layer ? 0.16 : 0.13);   // light falling through the wall
      for (let i = 0; i < 6; i++) { const x = TWd * (i + 0.2 + R() * 0.5) / 6, w = rh * (0.1 + R() * 0.14); for (const ox of [-TWd, 0, TWd]) { c.beginPath(); poly(c, [x + ox, h - H0, x + ox + w, h - H0, x + ox + w * 0.6 - rh * 0.3, h, x + ox - rh * 0.34, h]); c.fill(); } }
      if (!layer) {   // fish and one whale, darker shapes in the water, never in the air
        c.fillStyle = mix(deep, '#04101E', 0.35);
        const fish = (x, y, s, d) => { c.beginPath(); ell(c, x, y, s, s * 0.42); poly(c, [x - d * s * 0.7, y, x - d * s * 1.5, y - s * 0.46, x - d * s * 1.3, y, x - d * s * 1.5, y + s * 0.46]); c.fill(); };
        for (let i = 0; i < 7; i++) { const x = rh * 0.2 + (TWd - rh * 0.4) * (i + R() * 0.7) / 7, y = h - H0 * (0.3 + R() * 0.42), d = R() > 0.5 ? 1 : -1, s = rh * (0.045 + R() * 0.03); fish(x, y, s, d); if (R() > 0.4) fish(x - d * s * 2.4, y + s, s * 0.7, d); }
        const wx = TWd * 0.62, wy = h - H0 * 0.56, ws = rh * 0.3 * Math.min(1.3, B.wall || 1);
        c.beginPath(); c.moveTo(wx - ws, wy + ws * 0.05); c.quadraticCurveTo(wx - ws * 0.9, wy - ws * 0.34, wx - ws * 0.2, wy - ws * 0.32); c.quadraticCurveTo(wx + ws * 0.5, wy - ws * 0.26, wx + ws * 1.0, wy - ws * 0.05);
        c.lineTo(wx + ws * 1.36, wy - ws * 0.3); c.lineTo(wx + ws * 1.24, wy + ws * 0.02); c.lineTo(wx + ws * 1.36, wy + ws * 0.24); c.lineTo(wx + ws * 0.96, wy + ws * 0.06); c.quadraticCurveTo(wx, wy + ws * 0.34, wx - ws, wy + ws * 0.05); c.fill();
      }
      // the foam crest: a white band with scallops hanging from it
      c.fillStyle = mix('#FFFFFF', B.sky[1], layer ? 0.1 : 0.3); c.beginPath(); c.moveTo(-4, -4);
      const n = Math.round(TWd / (rh * 0.2)), st = TWd / n; c.lineTo(-4, crest(0) + rh * 0.05);
      for (let i = 0; i < n; i++) { const x0 = i * st, x1 = x0 + st, m = crest(((x0 + st / 2) % TWd)) + rh * (0.1 + 0.07 * hash(i * 3 + seed)); c.quadraticCurveTo(x0 + st / 2, m + rh * 0.03, x1, crest(x1 % TWd) + rh * 0.045); }
      c.lineTo(TWd + 4, -4); c.closePath(); c.fill();
      c.restore();
    }, { res, ax: 0, ay: 0, rk: 'cb', bk: key });
  }
  function cFar(key, B, W, rh, res) {
    if (B.wall) return cSeawall(key, B, W, rh, res, 0);
    const TWd = Math.round(W * 1.2), h = rh + 4;
    return cache('cb:far:' + key + ':' + TWd + ':' + Math.round(rh), TWd, h, (c) => {
      const kind = (LAND[key] || LAND.argos).far, seed = key.length * 7 + 1;
      const base = kind === 'cliff' ? mix(B.ridge[0], '#1A1440', 0.18) : mix(B.ridge[0], B.sky[1], 0.35), ink = mix(ct().ink, base, 0.4), lw = Math.max(1.4, rh * 0.026);
      const peaks = [];
      let crest;
      if (kind === 'snow' || kind === 'cliff') {
        const R = rng(seed), n = 5;
        for (let i = 0; i < n; i++) peaks.push({ x: TWd * (i + 0.3 + R() * 0.4) / n, y: rh * (0.55 + 0.4 * R()), w: rh * (1.1 + R() * 0.7) });
        const w0 = waveFn(TWd, [3, 7, 11], seed);
        crest = (x) => {
          let v = rh * (0.2 + 0.16 * w0(x));
          for (const p of peaks) { let d = Math.abs(x - p.x); d = Math.min(d, TWd - d); v = Math.max(v, p.y * (1 - (kind === 'cliff' ? (d < p.w * 0.16 ? d / p.w * 0.35 : 0.2 + Math.floor((d / p.w - 0.16) * 5) * 0.17 + smooth01(((d / p.w - 0.16) * 5 % 1) * 3 - 1) * 0.17) : d / p.w))); }
          return h - v;
        };
      } else if (kind === 'mesa') {
        const w0 = waveFn(TWd, [2, 3, 5], seed);
        crest = (x) => { const v = w0(x) * 4.2, f = Math.floor(v); return h - rh * (0.2 + 0.19 * (f + smooth01((v - f - 0.62) / 0.38))); };
      } else {
        const w0 = waveFn(TWd, [2, 3, 5], seed);
        crest = (x) => h - rh * (0.3 + (kind === 'volcano' ? 0.22 : 0.58) * w0(x));
      }
      const foot = mix(base, B.sky[1], 0.45);
      const g = c.createLinearGradient(0, h - rh, 0, h);
      g.addColorStop(0, base); g.addColorStop(0.45, base); g.addColorStop(1, foot);
      if (kind === 'volcano') {   // Etna's cone behind the low range, with a lava line and smoke
        const vx = TWd * 0.36, vw = rh * 1.55, cw = vw * 0.15, top = h - rh * 0.86;
        const smoke = mix(B.cloud, B.sky[0], 0.25);
        c.fillStyle = smoke;
        c.beginPath(); for (const q of [[0, -0.02, 0.09], [0.1, -0.05, 0.08], [0.22, -0.07, 0.07], [0.34, -0.08, 0.05]]) circ(c, vx + q[0] * rh, top + q[1] * rh, q[2] * rh); c.fill();
        const cone = (q) => { q.moveTo(vx - vw, h); q.quadraticCurveTo(vx - vw * 0.36, h - rh * 0.3, vx - cw, top); q.quadraticCurveTo(vx, top + rh * 0.07, vx + cw, top); q.quadraticCurveTo(vx + vw * 0.36, h - rh * 0.3, vx + vw, h); q.closePath(); };
        c.beginPath(); cone(c); const cg = c.createLinearGradient(0, top, 0, h); const cc = mix(B.ridge[1], B.sky[1], 0.2);
        cg.addColorStop(0, cc); cg.addColorStop(0.5, cc); cg.addColorStop(1, foot); c.fillStyle = cg; c.fill();
        c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
        c.save(); c.beginPath(); cone(c); c.clip();
        c.fillStyle = '#FF7A2A'; c.beginPath(); c.moveTo(vx - cw * 1.2, top - 3); c.lineTo(vx + cw * 1.2, top - 3); c.lineTo(vx + cw * 0.8, top + rh * 0.12); c.lineTo(vx + cw * 0.25, top + rh * 0.1);
        c.lineTo(vx + cw * 0.5, top + rh * 0.42); c.lineTo(vx + cw * 0.05, top + rh * 0.2); c.lineTo(vx - cw * 0.35, top + rh * 0.3); c.lineTo(vx - cw * 0.7, top + rh * 0.09); c.closePath(); c.fill();
        c.restore();
      }
      hillBand(c, TWd, h, crest, g, ink, lw);
      if (kind === 'snow') {   // a cap on each peak, clipped to the mountain, with a zigzag snow line
        c.save(); c.beginPath(); c.moveTo(-4, h); for (let x = -4; x <= TWd + 4; x += 2) c.lineTo(x, crest(((x % TWd) + TWd) % TWd) + lw * 0.5); c.lineTo(TWd + 4, h); c.closePath(); c.clip();
        c.fillStyle = '#FFFFFF';
        for (const p of peaks) for (const ox of [-TWd, 0, TWd]) {
          const x = p.x + ox, y = h - p.y, d = p.y * 0.34, hw = p.w * 0.36;
          c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + hw, y + d); c.lineTo(x + hw * 0.55, y + d * 0.8); c.lineTo(x + hw * 0.25, y + d * 1.15); c.lineTo(x - hw * 0.1, y + d * 0.75);
          c.lineTo(x - hw * 0.45, y + d * 1.1); c.lineTo(x - hw, y + d); c.closePath(); c.fill();
        }
        c.restore();
      }
    }, { res, ax: 0, ay: 0, rk: 'cb', bk: key });
  }
  // little buildings, (x, y) = the middle of the foundation line, w = footprint; all opaque
  function landmark(c, kind, x, y, w, B, hill, lw) {
    const ink = ct().ink;
    const st = mix(B.stone, B.sky[1], 0.16), sh = mix(st, ink, 0.24), ac = mix(B.accent, B.sky[1], 0.12);
    const rf = key2roof(B);
    const box = (x0, y0, ww, hh, col) => { c.beginPath(); c.rect(x0, y0, ww, hh); c.fillStyle = col; c.fill(); c.stroke(); };
    const pol = (pts, col) => { c.beginPath(); poly(c, pts); c.fillStyle = col; c.fill(); c.stroke(); };
    c.strokeStyle = ink; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
    const house = (hx, hw, hh) => {
      box(hx - hw / 2, y - hh, hw, hh, st);
      pol([hx - hw * 0.62, y - hh, hx, y - hh - hw * 0.42, hx + hw * 0.62, y - hh], rf);
      c.fillStyle = mix(ink, st, 0.2); c.fillRect(hx - hw * 0.11, y - hh * 0.55, hw * 0.22, hh * 0.55);
    };
    switch (kind) {
      case 'temple': case 'shrine': {
        const n = kind === 'temple' ? 5 : 3, stp = w * 0.055, top = y - stp * 2, ch = w * (kind === 'temple' ? 0.4 : 0.6), cw = w * (kind === 'temple' ? 0.085 : 0.13);
        box(x - w / 2, y - stp, w, stp + 1, st); box(x - w * 0.46, top, w * 0.92, stp, st);
        c.fillStyle = sh; c.fillRect(x - w * 0.4, top - ch, w * 0.8, ch);
        c.lineWidth = lw * 0.7;
        for (let i = 0; i < n; i++) { const cx = x - w * 0.37 + w * 0.74 * i / (n - 1); box(cx - cw / 2, top - ch, cw, ch, st); }
        c.lineWidth = lw;
        box(x - w * 0.46, top - ch - w * 0.07, w * 0.92, w * 0.07, st);
        pol([x - w * 0.52, top - ch - w * 0.07, x, top - ch - w * 0.27, x + w * 0.52, top - ch - w * 0.07], ac);
        break;
      }
      case 'village': house(x - w * 0.29, w * 0.3, w * 0.2); house(x + w * 0.31, w * 0.27, w * 0.17); house(x + w * 0.02, w * 0.33, w * 0.27); break;
      case 'hut': house(x, w * 0.8, w * 0.46); box(x + w * 0.16, y - w * 0.95, w * 0.14, w * 0.24, sh); break;
      case 'farm': box(x - w * 0.42, y - w * 0.2, w * 0.4, w * 0.2, st); pol([x - w * 0.48, y - w * 0.2, x - w * 0.36, y - w * 0.32, x + w * 0.02, y - w * 0.32, x + w * 0.06, y - w * 0.2], rf); house(x + w * 0.2, w * 0.42, w * 0.32); break;
      case 'tower': {
        const hh = w * 1.9;
        pol([x - w * 0.42, y, x - w * 0.32, y - hh, x + w * 0.1, y - hh, x + w * 0.16, y - hh * 0.84, x + w * 0.32, y - hh * 0.78, x + w * 0.42, y], st);
        c.fillStyle = mix(ink, st, 0.2); c.fillRect(x - w * 0.08, y - hh * 0.62, w * 0.16, w * 0.3);
        c.fillStyle = B.fire; c.beginPath(); poly(c, [x - w * 0.24, y - hh, x - w * 0.18, y - hh - w * 0.3, x - w * 0.1, y - hh - w * 0.12, x - w * 0.02, y - hh - w * 0.34, x + w * 0.06, y - hh]); c.fill();
        break;
      }
      case 'spikes': for (const q of [[-0.3, 0.36, 0.62], [0.3, 0.34, 0.5], [0, 0.42, 1.0]]) { const sx = x + q[0] * w, sw = q[1] * w, hh = q[2] * w * 0.95;
        pol([sx - sw / 2, y, sx - sw * 0.06, y - hh, sx + sw * 0.1, y - hh * 0.93, sx + sw / 2, y], mix(hill, ink, 0.22));
        c.fillStyle = mix(hill, '#FFFFFF', 0.16); c.beginPath(); poly(c, [sx - sw * 0.34, y, sx - sw * 0.05, y - hh * 0.9, sx - sw * 0.04, y]); c.fill(); } break;
      case 'arch': box(x - w * 0.46, y - w * 0.72, w * 0.2, w * 0.72, st); box(x + w * 0.24, y - w * 0.56, w * 0.2, w * 0.56, st);
        pol([x - w * 0.52, y - w * 0.72, x - w * 0.52, y - w * 0.86, x + w * 0.12, y - w * 0.86, x + w * 0.02, y - w * 0.72], st); break;
      case 'gate': box(x - w / 2, y - w * 0.07, w, w * 0.07 + 1, st); box(x - w * 0.42, y - w * 0.14, w * 0.84, w * 0.07, st);
        box(x - w * 0.36, y - w * 0.84, w * 0.17, w * 0.7, st); box(x + w * 0.19, y - w * 0.84, w * 0.17, w * 0.7, st);
        pol([x - w * 0.44, y - w * 0.84, x - w * 0.44, y - w * 0.97, x + w * 0.08, y - w * 0.97, x - w * 0.02, y - w * 0.84], st);
        pol([x + w * 0.16, y - w * 0.84, x + w * 0.24, y - w * 0.95, x + w * 0.42, y - w * 0.95, x + w * 0.42, y - w * 0.84], st);
        c.fillStyle = B.accent; c.fillRect(x - w * 0.19 + lw * 0.5, y - w * 0.56, w * 0.38 - lw, w * 0.42 - lw * 0.5); break;
      case 'stumps': [[-0.36, 0.34], [-0.1, 0.58], [0.16, 0.24], [0.38, 0.46]].forEach((q) => { const hh = q[1] * w; pol([x + q[0] * w - w * 0.07, y, x + q[0] * w - w * 0.07, y - hh, x + q[0] * w, y - hh * 0.88, x + q[0] * w + w * 0.07, y - hh * 1.05, x + q[0] * w + w * 0.07, y], st); }); break;
      // WORLDS B.2: the landmarks of the three new worlds; (x, y) = the middle of the foundation line, as above
      case 'grove': for (const q of [[-0.4, 0.62], [-0.2, 0.86], [0.02, 0.7], [0.22, 0.92], [0.42, 0.66]]) hillTree(c, 'bare', x + q[0] * w, y, w * q[1] * 0.62, B, lw * 0.9); break;
      case 'ferry': {   // a jetty on posts, a lantern, the black ferry moored against it
        const wd = mix('#6A5A50', B.sky[1], 0.12);
        for (const q of [-0.46, -0.3, -0.12]) box(x + q * w, y - w * 0.12, w * 0.045, w * 0.12, wd);
        box(x - w * 0.5, y - w * 0.16, w * 0.5, w * 0.05, wd); box(x - w * 0.16, y - w * 0.44, w * 0.035, w * 0.3, wd);
        pol([x - w * 0.19, y - w * 0.52, x - w * 0.095, y - w * 0.52, x - w * 0.11, y - w * 0.42, x - w * 0.175, y - w * 0.42], B.fire);
        pol([x - w * 0.02, y - w * 0.2, x + w * 0.06, y - w * 0.13, x + w * 0.38, y - w * 0.13, x + w * 0.44, y - w * 0.3, x + w * 0.52, y - w * 0.36, x + w * 0.42, y, x + w * 0.06, y], mix('#2A2440', B.sky[1], 0.12));
        box(x + w * 0.28, y - w * 0.5, w * 0.025, w * 0.38, wd); break;
      }
      case 'palace': {   // the black palace: a stepped base, a front of six columns, two towers and tall green-lit doors
        const bk = mix('#3A3060', B.sky[1], 0.14), bs = mix('#241C44', B.sky[1], 0.08), gd = mix('#C9A24A', B.sky[1], 0.1);
        box(x - w * 0.5, y - w * 0.05, w, w * 0.05 + 1, bk); box(x - w * 0.45, y - w * 0.1, w * 0.9, w * 0.05, bk);
        for (const d of [-1, 1]) { box(x + d * w * 0.38 - w * 0.07, y - w * 0.6, w * 0.14, w * 0.5, bk); pol([x + d * w * 0.38 - w * 0.09, y - w * 0.6, x + d * w * 0.38, y - w * 0.78, x + d * w * 0.38 + w * 0.09, y - w * 0.6], bs); c.fillStyle = B.fire; c.fillRect(x + d * w * 0.38 - w * 0.02, y - w * 0.5, w * 0.04, w * 0.09); }
        box(x - w * 0.3, y - w * 0.42, w * 0.6, w * 0.32, bs);
        c.fillStyle = B.fire; c.fillRect(x - w * 0.055, y - w * 0.32, w * 0.11, w * 0.22); c.fillStyle = mix(B.fire, '#FFFFFF', 0.6); c.fillRect(x - w * 0.02, y - w * 0.29, w * 0.04, w * 0.19);
        for (const q of [-0.27, -0.17, -0.09, 0.09, 0.17, 0.27]) box(x + q * w - w * 0.022, y - w * 0.42, w * 0.044, w * 0.32, bk);
        box(x - w * 0.32, y - w * 0.47, w * 0.64, w * 0.05, gd); pol([x - w * 0.34, y - w * 0.47, x, y - w * 0.64, x + w * 0.34, y - w * 0.47], bk); break;
      }
      case 'ship': {   // beached and leaning: the keel lies in the sand, the mast broken off half way
        const wd = mix('#A8683A', B.sky[1], 0.1), dk = mix('#7A4426', B.sky[1], 0.1);
        c.save(); c.translate(x, y); c.rotate(-0.09);
        box(-w * 0.03, -w * 0.62, w * 0.05, w * 0.44, dk); pol([w * 0.02, -w * 0.58, w * 0.32, -w * 0.5, w * 0.28, -w * 0.3, w * 0.02, -w * 0.28], mix('#FFF6E4', B.sky[1], 0.1));
        pol([-w * 0.52, -w * 0.4, -w * 0.4, -w * 0.22, w * 0.36, -w * 0.22, w * 0.5, -w * 0.42, w * 0.44, -w * 0.04, w * 0.34, w * 0.06, -w * 0.32, w * 0.06, -w * 0.44, -w * 0.06], wd);
        c.lineWidth = lw * 0.7; for (const q of [-0.14, -0.05]) { c.beginPath(); c.moveTo(-w * 0.43, q * w); c.lineTo(w * 0.44, q * w); c.stroke(); }
        c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, w * 0.38, -w * 0.18, w * 0.035); c.fill(); c.restore(); break;
      }
      case 'shells': for (const q of [[-0.28, 0.34, ac], [0.22, 0.46, st]]) { const sx = x + q[0] * w, r = q[1] * w; c.beginPath(); c.moveTo(sx, y); for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.08 - 1.16 * i / 6); c.lineTo(sx + Math.cos(a) * r, y - Math.max(0, Math.sin(a)) * r * 1.1 - (i % 2 ? 0 : r * 0.05)); } c.closePath(); c.fillStyle = q[2]; c.fill(); c.stroke(); c.lineWidth = lw * 0.6; c.beginPath(); for (let i = 1; i < 6; i++) { const a = Math.PI * (1.08 - 1.16 * i / 6); c.moveTo(sx, y); c.lineTo(sx + Math.cos(a) * r * 0.86, y - Math.sin(a) * r * 0.94); } c.stroke(); c.lineWidth = lw; } break;
      case 'leaning': c.save(); c.translate(x, y); c.rotate(0.14); c.translate(-x, -y); landmark(c, 'temple', x, y + w * 0.09, w * 0.94, B, hill, lw); c.restore(); break;
      case 'coralarch': {   // one great arch, both feet on the hill
        const co = mix('#FF7F92', B.sky[1], 0.08), c2 = mix('#FFB04A', B.sky[1], 0.08);
        const stub = (px, py, a, l) => { for (let ps = 0; ps < 2; ps++) { c.strokeStyle = ps ? c2 : ink; c.lineWidth = w * 0.05 + (ps ? 0 : lw * 2); c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke(); } };
        for (const q of [[-0.36, -0.36, -2.2, 0.2], [-0.42, -0.5, -1.5, 0.1], [-0.08, -0.55, -1.75, 0.14], [0.22, -0.5, -1.2, 0.22], [0.27, -0.63, -0.5, 0.1]]) stub(x + q[0] * w, y + q[1] * w, q[2], w * q[3]);
        c.lineWidth = lw; c.strokeStyle = ink;
        c.beginPath(); c.moveTo(x - w * 0.5, y); c.bezierCurveTo(x - w * 0.46, y - w * 0.8, x + w * 0.46, y - w * 0.8, x + w * 0.5, y); c.lineTo(x + w * 0.3, y); c.bezierCurveTo(x + w * 0.28, y - w * 0.52, x - w * 0.28, y - w * 0.52, x - w * 0.3, y); c.closePath(); c.fillStyle = co; c.fill(); c.stroke();
        c.fillStyle = mix(co, '#FFFFFF', 0.4); c.beginPath(); for (const q of [[-0.39, 0.2], [-0.27, 0.44], [0, 0.52], [0.25, 0.46], [0.39, 0.22]]) circ(c, x + q[0] * w, y - q[1] * w, w * 0.022); c.fill(); break;
      }
      case 'whale': {   // a skeleton lying on the ground: skull, spine, ribs that stand in the sand
        const bo = mix('#E9E2CC', B.sky[1], 0.12);
        for (let ps = 0; ps < 2; ps++) { c.strokeStyle = ps ? bo : ink; c.lineWidth = w * 0.032 + (ps ? 0 : lw * 1.8); c.beginPath(); for (let i = 0; i < 7; i++) { const u = i / 6, bx0 = x - w * 0.14 + u * w * 0.44, hh = w * (0.36 - 0.2 * u); c.moveTo(bx0, y - hh); c.quadraticCurveTo(bx0 - w * 0.09, y - hh * 0.6, bx0 - w * 0.045, y); } c.stroke();
          c.lineWidth = w * 0.045 + (ps ? 0 : lw * 1.8); c.beginPath(); c.moveTo(x - w * 0.2, y - w * 0.35); c.quadraticCurveTo(x + w * 0.2, y - w * 0.3, x + w * 0.44, y - w * 0.02); c.stroke(); }
        c.lineWidth = lw; c.strokeStyle = ink;
        pol([x - w * 0.5, y, x - w * 0.5, y - w * 0.1, x - w * 0.34, y - w * 0.33, x - w * 0.19, y - w * 0.37, x - w * 0.15, y - w * 0.2, x - w * 0.2, y], bo);
        c.fillStyle = mix(ink, B.sky[1], 0.15); c.beginPath(); ell(c, x - w * 0.255, y - w * 0.22, w * 0.045, w * 0.055); c.fill(); c.beginPath(); c.moveTo(x - w * 0.48, y - w * 0.055); c.lineTo(x - w * 0.24, y - w * 0.09); c.stroke(); break;
      }
      case 'shellpalace': {   // a great scallop shell behind a marble front, two round towers with shell caps
        const pk = mix('#FF9E7A', B.sky[1], 0.12), gd = mix('#FFC83D', B.sky[1], 0.1), r = w * 0.36, by = y - w * 0.18;
        c.beginPath(); c.moveTo(x - r * 0.4, by + w * 0.1); for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); c.quadraticCurveTo(x + Math.cos(a + 0.19) * r * 1.1, by - Math.sin(a + 0.19) * r * 1.3, x + Math.cos(a) * r, by - Math.sin(a) * r * 1.16); } c.lineTo(x + r * 0.4, by + w * 0.1); c.closePath(); c.fillStyle = pk; c.fill(); c.stroke();
        c.lineWidth = lw * 0.7; c.beginPath(); for (let i = 1; i < 8; i++) { const a = Math.PI * (1 - i / 8); c.moveTo(x, by + w * 0.06); c.lineTo(x + Math.cos(a) * r * 0.9, by - Math.sin(a) * r * 1.04); } c.stroke(); c.lineWidth = lw;
        for (const d of [-1, 1]) { box(x + d * w * 0.4 - w * 0.07, y - w * 0.42, w * 0.14, w * 0.42, st); c.beginPath(); c.moveTo(x + d * w * 0.4 - w * 0.095, y - w * 0.42); c.quadraticCurveTo(x + d * w * 0.4, y - w * 0.66, x + d * w * 0.4 + w * 0.095, y - w * 0.42); c.closePath(); c.fillStyle = gd; c.fill(); c.stroke(); }
        box(x - w * 0.5, y - w * 0.05, w, w * 0.05 + 1, st); c.fillStyle = sh; c.fillRect(x - w * 0.26, y - w * 0.25, w * 0.52, w * 0.2);
        for (const q of [-0.24, -0.12, 0, 0.12, 0.24]) box(x + q * w - w * 0.026, y - w * 0.25, w * 0.052, w * 0.2, st);
        box(x - w * 0.3, y - w * 0.31, w * 0.6, w * 0.06, st); break;
      }
      case 'stair': {   // a wide stair climbing to two gate pillars with a gold lintel
        const n = 6; for (let i = 0; i < n; i++) { const ww = w * (0.96 - i * 0.075); box(x - ww / 2, y - w * 0.045 * (i + 1), ww, w * 0.047, i & 1 ? mix(st, ink, 0.08) : st); }
        const ty = y - w * 0.045 * n; for (const d of [-1, 1]) { box(x + d * w * 0.2 - w * 0.045, ty - w * 0.34, w * 0.09, w * 0.34, st); box(x + d * w * 0.2 - w * 0.065, ty - w * 0.38, w * 0.13, w * 0.045, st); }
        box(x - w * 0.3, ty - w * 0.45, w * 0.6, w * 0.07, ac); break;
      }
      case 'tholos': {   // the round temple of the Muses
        box(x - w * 0.5, y - w * 0.07, w, w * 0.07 + 1, st); box(x - w * 0.43, y - w * 0.14, w * 0.86, w * 0.07, st);
        c.fillStyle = sh; c.fillRect(x - w * 0.34, y - w * 0.56, w * 0.68, w * 0.42);
        for (const q of [-0.35, -0.23, 0, 0.23, 0.35]) box(x + q * w - w * 0.04, y - w * 0.56, w * 0.08, w * 0.42, st);
        box(x - w * 0.43, y - w * 0.64, w * 0.86, w * 0.08, st);
        c.beginPath(); c.moveTo(x - w * 0.45, y - w * 0.64); c.quadraticCurveTo(x - w * 0.3, y - w * 0.95, x, y - w * 0.97); c.quadraticCurveTo(x + w * 0.3, y - w * 0.95, x + w * 0.45, y - w * 0.64); c.closePath(); c.fillStyle = ac; c.fill(); c.stroke();
        c.beginPath(); circ(c, x, y - w * 0.99, w * 0.045); c.fillStyle = B.kerb[0]; c.fill(); c.stroke(); break;
      }
      case 'eagle': {   // a crag, and on it a great stone eagle with half-open wings
        const rk = mix(hill, ink, 0.14);
        pol([x - w * 0.5, y, x - w * 0.36, y - w * 0.3, x - w * 0.18, y - w * 0.42, x + w * 0.2, y - w * 0.4, x + w * 0.34, y - w * 0.22, x + w * 0.5, y], rk);
        const by = y - w * 0.4;
        for (const d of [-1, 1]) pol([x + d * w * 0.08, by - w * 0.46, x + d * w * 0.3, by - w * 0.62, x + d * w * 0.46, by - w * 0.52, x + d * w * 0.4, by - w * 0.3, x + d * w * 0.3, by - w * 0.32, x + d * w * 0.26, by - w * 0.14, x + d * w * 0.1, by - w * 0.14], st);
        pol([x - w * 0.15, by, x - w * 0.15, by - w * 0.4, x, by - w * 0.55, x + w * 0.15, by - w * 0.4, x + w * 0.15, by], st);
        c.beginPath(); circ(c, x, by - w * 0.6, w * 0.12); c.fillStyle = st; c.fill(); c.stroke();
        pol([x - w * 0.05, by - w * 0.62, x + w * 0.05, by - w * 0.62, x, by - w * 0.48], ac); break;
      }
      case 'masts': {   // bronze lightning masts on stone blocks, wired together
        const bz0 = mix('#C98A3A', B.sky[1], 0.12); const P = [[-0.4, 0.7], [0, 0.95], [0.4, 0.6]];
        for (const q of P) { const mx = x + q[0] * w, hh = q[1] * w * 0.72; box(mx - w * 0.07, y - w * 0.1, w * 0.14, w * 0.1 + 1, st); box(mx - w * 0.02, y - hh, w * 0.04, hh - w * 0.1, bz0); pol([mx - w * 0.05, y - hh, mx, y - hh - w * 0.13, mx + w * 0.05, y - hh], '#FFE36B'); for (const u of [0.4, 0.7]) box(mx - w * 0.045, y - w * 0.1 - (hh - w * 0.1) * u, w * 0.09, w * 0.025, bz0); }
        c.lineWidth = lw * 0.8; c.beginPath(); for (let i = 0; i < 2; i++) { const a = P[i], b = P[i + 1]; c.moveTo(x + a[0] * w, y - a[1] * w * 0.6); c.quadraticCurveTo(x + (a[0] + b[0]) * w / 2, y - (a[1] + b[1]) * w * 0.2, x + b[0] * w, y - b[1] * w * 0.6); } c.stroke(); break;
      }
      case 'greattemple': {
        const gd = mix('#FFC83D', B.sky[1], 0.08); for (let i = 0; i < 4; i++) box(x - w * (0.5 - i * 0.03), y - w * 0.03 * (i + 1), w * (1 - i * 0.06), w * 0.032, st);
        const ty = y - w * 0.12, ch = w * 0.28; c.fillStyle = mix('#5A4A8A', B.sky[1], 0.1); c.fillRect(x - w * 0.36, ty - ch, w * 0.72, ch);
        c.fillStyle = gd; c.fillRect(x - w * 0.06, ty - ch * 0.86, w * 0.12, ch * 0.86);
        for (const q of [-0.35, -0.24, -0.125, 0.125, 0.24, 0.35]) box(x + q * w - w * 0.03, ty - ch, w * 0.06, ch, st);
        box(x - w * 0.41, ty - ch - w * 0.055, w * 0.82, w * 0.055, gd); pol([x - w * 0.44, ty - ch - w * 0.055, x, ty - ch - w * 0.235, x + w * 0.44, ty - ch - w * 0.055], st);
        pol([x + w * 0.02, ty - ch - w * 0.19, x - w * 0.045, ty - ch - w * 0.12, x - w * 0.005, ty - ch - w * 0.125, x - w * 0.02, ty - ch - w * 0.07, x + w * 0.045, ty - ch - w * 0.135, x + w * 0.008, ty - ch - w * 0.135], gd); break;
      }
      default: house(x, w * 0.7, w * 0.4);
    }
  }
  function key2roof(B) { return B === CB.thessaly ? '#8A6A5A' : mix('#D8694A', B.sky[1], 0.15); }
  function hillTree(c, kind, x, y, h, B, lw) {
    const lf = mix(B.leaf, B.sky[1], 0.12), tr = B.trunk;
    c.strokeStyle = ct().ink; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round';
    if (kind === 'cypress') { c.beginPath(); c.moveTo(x, y - h); c.quadraticCurveTo(x + h * 0.24, y - h * 0.35, x + h * 0.1, y); c.lineTo(x - h * 0.1, y); c.quadraticCurveTo(x - h * 0.24, y - h * 0.35, x, y - h); c.closePath(); c.fillStyle = lf; c.fill(); c.stroke(); }
    else if (kind === 'pine') { c.beginPath(); poly(c, [x, y - h, x + h * 0.2, y - h * 0.5, x + h * 0.12, y - h * 0.5, x + h * 0.28, y - h * 0.08, x + h * 0.05, y - h * 0.08, x + h * 0.05, y, x - h * 0.05, y, x - h * 0.05, y - h * 0.08, x - h * 0.28, y - h * 0.08, x - h * 0.12, y - h * 0.5, x - h * 0.2, y - h * 0.5]); c.fillStyle = lf; c.fill(); c.stroke(); }
    else if (kind === 'olive') { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * 0.4); c.lineWidth = lw * 2.2; c.stroke(); c.lineWidth = lw; c.beginPath(); ell(c, x, y - h * 0.55, h * 0.44, h * 0.32); c.fillStyle = lf; c.fill(); c.stroke(); }
    else if (kind === 'laurel') { c.beginPath(); c.rect(x - h * 0.05, y - h * 0.4, h * 0.1, h * 0.4); c.fillStyle = tr; c.fill(); c.stroke(); c.beginPath(); ell(c, x, y - h * 0.64, h * 0.26, h * 0.36); c.fillStyle = lf; c.fill(); c.stroke(); }
    else if (kind === 'kelp' || kind === 'coral') { const n = 3; c.lineCap = 'round'; for (let ps = 0; ps < 2; ps++) { c.strokeStyle = ps ? (kind === 'coral' ? mix(B.accent, B.sky[1], 0.12) : lf) : ct().ink; c.lineWidth = ps ? h * 0.09 : h * 0.09 + lw * 1.6; c.beginPath(); for (let i = 0; i < n; i++) { const q = i - 1, hh = h * (q ? 0.7 : 0.95); c.moveTo(x + q * h * 0.05, y); if (kind === 'coral') { c.lineTo(x + q * h * 0.3, y - hh * 0.6); c.lineTo(x + q * h * 0.3, y - hh); } else c.bezierCurveTo(x + q * h * 0.1 + h * 0.12, y - hh * 0.35, x + q * h * 0.2 - h * 0.12, y - hh * 0.65, x + q * h * 0.24, y - hh); } c.stroke(); } }
    else if (kind === 'bare') { for (let ps = 0; ps < 2; ps++) { c.strokeStyle = ps ? tr : ct().ink; c.lineWidth = ps ? h * 0.07 : h * 0.07 + lw * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h * 1.15); for (const q of [[-1, 0.4], [1, 0.52], [-1, 0.68], [1, 0.8]]) { c.moveTo(x, y - h * q[1]); c.quadraticCurveTo(x + q[0] * h * 0.13, y - h * (q[1] + 0.06), x + q[0] * h * 0.15, y - h * (q[1] + 0.32)); } c.stroke(); } }
    else { c.lineWidth = lw * 1.5; c.strokeStyle = mix(tr, ct().ink, 0.45); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.moveTo(x, y - h * 0.45); c.lineTo(x - h * 0.26, y - h * 0.8); c.moveTo(x, y - h * 0.6); c.lineTo(x + h * 0.24, y - h * 0.92); c.stroke(); }
  }
  function nearColor(key, B) { return mix(B.ridge[1], B.ground[0], 0.3); }
  function cNear(key, B, W, rh, res) {
    const TWd = Math.round(W * 1.45), h = Math.round(rh * 0.92 * ((LAND[key] || LAND.argos).tall || 1)) + 2;
    return cache('cb:near:' + key + ':' + TWd + ':' + Math.round(rh), TWd, h, (c) => {
      const D = LAND[key] || LAND.argos, seed = key.length * 13 + 5, lw = Math.max(1, rh * 0.02);
      const w0 = waveFn(TWd, [2, 3, 5], seed);
      const raw = (x) => h - 2 - rh * (0.30 + 0.25 * w0(((x % TWd) + TWd) % TWd));
      const marks = D.marks.map((m) => { const w = m[2] * rh, x = m[1] * TWd; return { k: m[0], x, w, y: raw(x) }; });
      const crest = (x) => {
        let y = raw(x);
        for (const m of marks) {
          const d = Math.abs(x - m.x), a = m.w * 0.7, b = m.w;   // flat to footprint/2 + 20 %, eased over 30 % more
          if (d < b) y = lerp(m.y, y, smooth01((d - a) / (b - a)));
        }
        return y;
      };
      const col = nearColor(key, B), foot = farGround(key);
      // trees and landmarks first ...
      const R = rng(seed + 3);
      for (const u of D.trees) {
        const n = 2 + (R() * 3 | 0);
        for (let i = 0; i < n; i++) { const x = u * TWd + (i - (n - 1) / 2) * rh * 0.13 + R() * 3; hillTree(c, D.tree, x, crest(x) + 3, rh * (0.17 + R() * 0.1), B, lw); }
      }
      for (const m of marks) { c.save(); landmark(c, m.k, m.x, m.y + 4, m.w, B, col, lw); c.restore(); }
      // ... then the hill over their bases
      const hTop = h - 2 - rh * 0.55, g = c.createLinearGradient(0, hTop, 0, h);
      g.addColorStop(0, col); g.addColorStop(0.55, mix(col, foot, 0.25)); g.addColorStop(1, foot);
      hillBand(c, TWd, h, crest, g, mix(ct().ink, col, 0.12), Math.max(1.5, rh * 0.028));
      // flat cel folds and a few bushes well inside the hill
      c.save(); c.beginPath(); c.moveTo(-4, h); for (let x = -4; x <= TWd + 4; x += 2) c.lineTo(x, crest(((x % TWd) + TWd) % TWd) + rh * 0.05); c.lineTo(TWd + 4, h); c.closePath(); c.clip();
      const w1 = waveFn(TWd, [3, 5, 8], seed + 9);
      c.beginPath(); c.moveTo(-4, h); for (let x = -4; x <= TWd + 4; x += 3) c.lineTo(x, h - rh * (0.1 + 0.2 * w1(((x % TWd) + TWd) % TWd))); c.lineTo(TWd + 4, h); c.closePath();
      c.fillStyle = mix(col, foot, 0.55); c.fill();
      const g2 = c.createLinearGradient(0, h - rh * 0.17, 0, h - 1); g2.addColorStop(0, rgba(foot, 0)); g2.addColorStop(1, foot); c.fillStyle = g2; c.fillRect(0, h - rh * 0.17, TWd, rh * 0.17);
      c.restore();
      HILL.probe[key] = { TWd, h, marks: marks.map((m) => ({ kind: m.k, x: m.x, w: m.w, base: m.y + 4, crest0: crest(m.x - m.w / 2), crest1: crest(m.x + m.w / 2) })) };
    }, { res, ax: 0, ay: 0, rk: 'cb', bk: key });
  }
  // billboard props, front view, drawn in world units with (0, 0) at the foot. Returns [width, height]
  const PROP = {
    cypress: [34, 130], pine: [44, 120], olive: [80, 84], column: [24, 108], statue: [40, 88], rock: [56, 34], shrine: [86, 80],
    brazier: [26, 52], spike: [34, 96], vent: [64, 30], gate: [100, 150], deadtree: [60, 96],
  };
  Object.assign(PROP, {   // WORLDS B.2
    poplar: [56, 150], bone_heap: [62, 34], urn_grave: [44, 62], soul_brazier: [34, 66], ferry_post: [56, 104], black_column: [34, 128],
    coral: [70, 76], kelp: [46, 100], amphora_wreck: [72, 46], anchor: [70, 88], shell_lamp: [44, 58], drowned_column: [58, 92],
    marble_column: [38, 132], laurel_tree: [68, 104], gold_brazier: [40, 70], eagle_perch: [62, 118], cloud_bank: [120, 44], lightning_mast: [44, 170],
  });
  /* ANIM P3, B9: braziers burn. Kind + '~' is the same bowl with coals and no flame; ART.flame burns live on the six nearest, the far ones keep the whole picture. [rim y, flame height, shape] */
  const BURN = { brazier: [-33, 21, 2], soul_brazier: [-38, 27, 1], gold_brazier: [-42, 30, 2], camp_brazier: [-37, 31, 2] };
  let NOFIRE = false;
  const coals = (c, y, w) => { kB(c, [-w, y + 1, -w * 0.5, y - 4, w * 0.1, y - 3, w * 0.6, y - 4.4, w, y + 1], '#6A2A1C', { sd: 0 }); kB(c, [-w * 0.6, y, -w * 0.1, y - 2.4, w * 0.6, y], '#FF9A3A', { sd: 0, ink: 0 }); };
  const burnPal = (kind, B) => kind === 'soul_brazier' ? 'green' : B.fire === '#5CF2D6' && kind === 'brazier' ? 'teal' : 'fire';
  // (0, 0) is the foot of every prop: each one ends in a base at y = 0
  function drawWorldProp(c, kind, B) {
    CK.ow = 3.2;
    if (kind === 'poplar' || kind === 'laurel_tree' || kind === 'amphora_wreck' || kind === 'anchor') c.translate(0, -1.8);   // their mounds bulge a little under the line
    const GOLD = '#FFC83D', MAR = '#FBF4EA', BLK = '#463C66', BNZ = '#C98A3A', GRN = '#5CF2A0';
    const flame = (y, s, a, b) => { if (NOFIRE) { coals(c, y, 11 * s); return; } kB(c, [-10 * s, y, -7 * s, y - 14 * s, -2 * s, y - 8 * s, 2 * s, y - 24 * s, 7 * s, y - 9 * s, 10 * s, y], a, { sd: 0 }); kB(c, [-4.6 * s, y, -1 * s, y - 10 * s, 3 * s, y - 4 * s, 4.6 * s, y], b, { sd: 0, ink: 0 }); };
    switch (kind) {
      case 'poplar': kT(c, [0, -2, -2, -50, 2, -100, 0, -146], [6.4, 5, 3.4, 1.4], B.trunk, { sd: 2.4, sx: 1 });
        for (const q of [[-1, -36, -16, -58, -18, -92], [1, -50, 16, -70, 17, -106], [0, -74, -11, -92, -12, -122], [1, -88, 11, -104, 11, -132]]) kT(c, q, [2.8, 2, 1.1], B.trunk, { sd: 0 });
        for (const q of [[-1, -24], [1.4, -62], [-0.4, -96]]) kLine(c, [q[0] - 3, q[1], q[0] + 2, q[1] - 1], 1.6); kB(c, [-15, 0, -8, -8, 0, -6, 7, -9, 15, 0], cdark(B.ground[0], 0.12), { sd: 2 }); break;
      case 'bone_heap': kB(c, [-30, 0, -24, -10, -4, -16, 16, -13, 30, 0], '#CFC6B2', { sd: 3 });
        kL(c, -22, -4, 0, -13, 2.6, 2.6, '#EFE6CC', { sd: 0 }); kL(c, 22, -4, 4, -11, 2.6, 2.6, '#EFE6CC', { sd: 0 }); kL(c, -8, -3, 14, -4, 2.4, 2.4, '#EFE6CC', { sd: 0 });
        for (const q of [[-10, -19, 8.4], [11, -17, 7.4]]) { kC(c, q[0], q[1], q[2], '#EFE6CC', { sd: 2, hi: [q[0] - 3, q[1] - 3, 2, 1.4] }); kP(c, [q[0] - 4, q[1] + q[2] * 0.6, q[0] + 4, q[1] + q[2] * 0.6, q[0] + 3, q[1] + q[2] + 3, q[0] - 3, q[1] + q[2] + 3], '#EFE6CC', { sd: 0, ink: 1.8 }); c.fillStyle = ct().ink; c.beginPath(); ell(c, q[0] - 3, q[1] + 1, 2.2, 2.6); ell(c, q[0] + 3, q[1] + 1, 2.2, 2.6); c.fill(); } break;
      case 'urn_grave': kP(c, [-20, -9, 20, -9, 20, 0, -20, 0], '#7A7292', { sd: 2 }); kP(c, [-15, -16, 15, -16, 15, -9, -15, -9], '#8E86A6', { sd: 2 });
        kB(c, [-6, -17, -14, -34, -8, -48, 8, -48, 14, -34, 6, -17], '#B0623A', { sd: 4, hi: [-6, -38, 2.4, 5] }); kP(c, [-9, -55, 9, -55, 6, -47, -6, -47], '#B0623A', { sd: 1 }); kP(c, [-11, -60, 11, -60, 10, -55, -10, -55], '#2A2036', { sd: 0 });
        c.strokeStyle = '#2A2036'; c.lineWidth = 2; c.beginPath(); c.moveTo(-12, -34); c.lineTo(-7, -30); c.lineTo(-2, -34); c.lineTo(3, -30); c.lineTo(8, -34); c.lineTo(12, -31); c.stroke(); break;
      case 'soul_brazier': for (const d of [-1, 1]) kL(c, d * 7, -28, d * 13, -2, 2.6, 2.6, '#3A3252', { sd: 0 }); kL(c, 0, -28, 0, -2, 2.6, 2.6, '#3A3252', { sd: 0 }); kB(c, [-15, -40, 15, -40, 10, -27, -10, -27], '#4E4470', { sd: 3 }); flame(-39, 1.05, GRN, '#EFFFF0'); break;
      case 'ferry_post': kP(c, [-24, -8, 24, -8, 26, 0, -26, 0], '#5A4E48', { sd: 2 }); kP(c, [-5, -100, 5, -100, 6, -8, -6, -8], '#6E5E52', { sd: 3 }); for (const y of [-30, -62]) kP(c, [-7, y, 7, y - 2, 7, y + 5, -7, y + 7], '#C9B48A', { sd: 0, ink: 1.8 });
        kL(c, 0, -92, 21, -92, 2.4, 2.4, '#6E5E52', { sd: 0 }); kLine(c, [19, -90, 19, -80], 2); kP(c, [12, -80, 26, -80, 24, -58, 14, -58], GRN, { sd: 0 }); kP(c, [10, -84, 28, -84, 26, -78, 12, -78], '#3A3252', { sd: 0 }); kP(c, [12, -58, 26, -58, 26, -54, 12, -54], '#3A3252', { sd: 0 }); c.fillStyle = '#FFFFFF'; c.beginPath(); ell(c, 19, -68, 2.4, 5); c.fill(); break;
      case 'black_column': kP(c, [-17, -10, 17, -10, 17, 0, -17, 0], BLK, { sd: 2 }); kP(c, [-12, -112, 12, -112, 12, -10, -12, -10], BLK, { sd: 5, hi: [-6, -78, 2, 20] }); for (const x of [-4, 3]) kLine(c, [x, -108, x, -14], 1.6);
        kP(c, [-13, -34, 13, -34, 13, -26, -13, -26], GOLD, { sd: 1, ink: 2 }); kP(c, [-17, -122, 17, -122, 13, -110, -13, -110], BLK, { sd: 2 }); kP(c, [-19, -128, 19, -128, 19, -121, -19, -121], GOLD, { sd: 1 }); break;
      case 'coral': kB(c, [-24, 0, -16, -10, 14, -11, 26, 0], '#B98A8A', { sd: 3 });
        for (let ps = 0; ps < 2; ps++) { c.lineCap = 'round'; c.lineJoin = 'round'; const br = (P, w, col) => { c.beginPath(); c.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) c.lineTo(P[i], P[i + 1]); c.lineWidth = ps ? w : w + 6.4; c.strokeStyle = ps ? col : ct().ink; c.stroke(); };
          for (const P of [[-2, -6, -4, -34, -10, -66], [-4, -30, -24, -42, -27, -62], [-14, -36, -14, -50], [0, -24, 12, -40, 11, -58]]) br(P, 8.6, '#FF7F92'); }
        for (let ps = 0; ps < 2; ps++) for (const P of [[14, -4, 17, -22, 26, -38], [16, -18, 8, -28], [18, -20, 30, -22]]) { c.beginPath(); c.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) c.lineTo(P[i], P[i + 1]); c.lineWidth = ps ? 6 : 12.4; c.strokeStyle = ps ? '#FFB04A' : ct().ink; c.stroke(); }
        c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -36); c.lineTo(-11, -62); c.moveTo(-23, -46); c.lineTo(-27, -58); c.stroke(); break;
      case 'kelp': kB(c, [-18, 0, -10, -8, 10, -8, 18, 0], '#8A8A7A', { sd: 2 });
        for (const q of [[-8, -70, '#3F9A6A', 1], [7, -84, '#3F9A6A', -1], [0, -96, '#57B87E', 1]]) { const s = q[3]; kB(c, [q[0] - 3, -4, q[0] - 5 + s * 9, -30, q[0] - 4 - s * 5, -56, q[0] + s * 5, q[1], q[0] + 5 - s * 3, -54, q[0] + 5 + s * 9, -28, q[0] + 3, -4], q[2], { sd: 2 }); kLine(c, [q[0], -8, q[0] + s * 8, -30, q[0] - s * 3, -54, q[0] + s * 4, q[1] + 8], 1.4); } break;
      case 'amphora_wreck': kB(c, [-34, 0, -26, -5, 10, -6, 36, 0], '#CDB88A', { sd: 1 });
        c.save(); c.translate(-6, -15); c.rotate(-1.25); kB(c, [-5, -26, -14, -8, -11, 10, 0, 24, 11, 10, 14, -8, 5, -26], '#C8693A', { sd: 4, hi: [-7, -4, 2, 6] }); kP(c, [-7, -33, 7, -33, 6, -25, -6, -25], '#C8693A', { sd: 1 }); c.strokeStyle = '#4A2618'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-13, -4); c.lineTo(13, -4); c.moveTo(-12, 5); c.lineTo(12, 5); c.stroke(); c.restore();
        kB(c, [10, 0, 13, -22, 20, -14, 26, -26, 32, 0], '#C8693A', { sd: 3 }); break;
      case 'anchor': kB(c, [-32, 0, -20, -8, 20, -9, 34, 0], '#CDB88A', { sd: 1 }); c.save(); c.translate(0, -6); c.rotate(0.2);
        for (let ps = 0; ps < 2; ps++) { c.strokeStyle = ps ? '#7A8496' : ct().ink; c.lineCap = 'round'; c.lineWidth = ps ? 8 : 14; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -62); c.moveTo(-17, -50); c.lineTo(17, -50); c.moveTo(-28, -20); c.quadraticCurveTo(-22, 0, 0, 2); c.quadraticCurveTo(22, 0, 28, -20); c.stroke(); }
        for (const d of [-1, 1]) kP(c, [d * 34, -16, d * 28, -32, d * 19, -19], '#7A8496', { sd: 0 }); c.beginPath(); c.arc(0, -71, 8, 0, TAU); c.strokeStyle = ct().ink; c.lineWidth = 10; c.stroke(); c.strokeStyle = '#7A8496'; c.lineWidth = 4.6; c.stroke(); c.restore();
        kB(c, [-24, 2, -16, -8, 0, -11, 14, -8, 24, 2], '#CDB88A', { sd: 1 }); break;
      case 'shell_lamp': kP(c, [-9, -22, 9, -22, 13, 0, -13, 0], '#E9DDC2', { sd: 2 }); kP(c, [-12, -27, 12, -27, 9, -21, -9, -21], GOLD, { sd: 1 });
        c.save(); c.translate(0, -26); { const P = (q) => { q.moveTo(-6, 0); for (let i = 0; i <= 5; i++) { const a = Math.PI * (1.04 - 1.08 * i / 5); q.quadraticCurveTo(Math.cos(a + 0.2) * 24, -Math.sin(a + 0.2) * 30, Math.cos(a) * 20, -Math.max(0, Math.sin(a)) * 27 - 1); } q.lineTo(6, 0); q.closePath(); }; cel(c, P, '#FFB4A0', { sd: 3 }); for (let i = 1; i < 5; i++) { const a = Math.PI * (1 - i / 5); kLine(c, [0, -1, Math.cos(a) * 18, -Math.sin(a) * 24], 1.5); } } kC(c, 0, -9, 6.4, '#FFF6C8', { sd: 0 }); c.restore(); break;
      case 'drowned_column': kP(c, [-24, -9, 24, -9, 24, 0, -24, 0], B.stone, { sd: 2 }); kP(c, [-12, -80, -4, -90, 3, -76, 12, -84, 12, -9, -12, -9], B.stone, { sd: 4, hi: [-6, -50, 2, 14] }); for (const x of [-4, 3]) kLine(c, [x, -74, x, -13], 1.6);
        kB(c, [-14, -8, -14, -40, -8, -26, -2, -44, 3, -20, 8, -8], '#4FA88A', { sd: 2, ink: 2.2 }); kC(c, 8, -44, 3.4, '#FFB4A0', { sd: 0, ink: 1.6 }); kC(c, 4, -53, 2.6, '#FFB4A0', { sd: 0, ink: 1.6 }); break;
      case 'marble_column': kP(c, [-18, -9, 18, -9, 18, 0, -18, 0], MAR, { sd: 2 }); kP(c, [-14, -16, 14, -16, 14, -9, -14, -9], MAR, { sd: 1 }); kP(c, [-11, -112, 11, -112, 12, -16, -12, -16], MAR, { sd: 5, shadow: '#D3C8D8', hi: [-6, -76, 2, 20] }); for (const x of [-4, 3]) kLine(c, [x, -108, x, -20], 1.5);
        kB(c, [-18, -120, -13, -114, 13, -114, 18, -120, 14, -126, -14, -126], GOLD, { sd: 1 }); kP(c, [-19, -132, 19, -132, 19, -125, -19, -125], MAR, { sd: 1 }); break;
      case 'laurel_tree': kT(c, [0, -2, 3, -24, 0, -48], [6, 4.6, 4], B.trunk, { sd: 2 }); kB(c, [-16, 0, -8, -7, 0, -5, 8, -8, 16, 0], cdark(B.ground[0], 0.12), { sd: 2 });
        kB(c, [-24, -40, -32, -62, -22, -88, 0, -101, 22, -88, 32, -62, 24, -40, 0, -32], B.leaf, { sd: 7, hi: [-12, -78, 7, 5] });
        for (const q of [[-14, -58], [6, -48], [14, -72], [-4, -80], [-20, -74], [20, -54]]) { c.fillStyle = cdark(B.leaf, 0.3); c.beginPath(); ell(c, q[0], q[1], 5, 2, q[0] * 0.06); c.fill(); }
        c.fillStyle = GOLD; c.beginPath(); for (const q of [[-8, -66], [10, -62], [2, -90], [-20, -50]]) circ(c, q[0], q[1], 2.6); c.fill(); break;
      case 'gold_brazier': kP(c, [-15, -8, 15, -8, 15, 0, -15, 0], MAR, { sd: 2 }); kP(c, [-4, -32, 4, -32, 8, -8, -8, -8], GOLD, { sd: 2 }); kB(c, [-18, -44, 18, -44, 12, -30, -12, -30], GOLD, { sd: 3, hi: [-8, -39, 4, 2] }); flame(-43, 1.15, B.fire, '#FFF0A0'); break;
      case 'eagle_perch': kP(c, [-22, -10, 22, -10, 22, 0, -22, 0], B.stone, { sd: 2 }); kP(c, [-14, -58, 14, -58, 16, -10, -16, -10], B.stone, { sd: 4 }); kP(c, [-19, -65, 19, -65, 19, -57, -19, -57], BNZ, { sd: 1 });
        for (const d of [-1, 1]) kP(c, [d * 7, -102, d * 20, -108, d * 27, -92, d * 23, -72, d * 14, -66, d * 7, -70], '#C98A3A', { sd: 3 }); kB(c, [-9, -65, -11, -86, 0, -101, 11, -86, 9, -65], '#E0A63A', { sd: 3, hi: [-4, -86, 2, 4] }); kC(c, 0, -106, 8, '#F4E6C0', { sd: 2 }); kP(c, [-3.4, -106, 3.4, -106, 1, -96, -1, -96], GOLD, { sd: 0, ink: 1.8 }); kLine(c, [-6, -111, -2, -108.6], 1.8); kLine(c, [6, -111, 2, -108.6], 1.8); break;
      case 'cloud_bank': { const P = (q) => { q.moveTo(-56, 0); q.bezierCurveTo(-64, -16, -48, -26, -38, -20); q.bezierCurveTo(-34, -42, -8, -46, -2, -30); q.bezierCurveTo(8, -44, 32, -38, 32, -20); q.bezierCurveTo(46, -26, 62, -14, 56, 0); q.closePath(); }; cel(c, P, B.storm ? '#C4C2DC' : '#FFFFFF', { sd: 7, shadow: B.storm ? '#9A98BC' : '#CFDDF2' }); break; }
      case 'lightning_mast': kP(c, [-18, -14, 18, -14, 20, 0, -20, 0], B.stone, { sd: 2 }); kP(c, [-4, -146, 4, -146, 5, -14, -5, -14], BNZ, { sd: 2 }); for (const y of [-44, -78, -112]) kE(c, 0, y, 13 - (-y) * 0.04, 4, '#E0A63A', { sd: 1 }); kP(c, [0, -170, 7, -146, -7, -146], '#FFE36B', { sd: 0 });
        kP(c, [-20, -140, -12, -147, -4, -140, -12, -133], BNZ, { sd: 0 }); kP(c, [20, -140, 12, -147, 4, -140, 12, -133], BNZ, { sd: 0 }); break;
      default: return false;
    }
    CK.ow = ct().ow; return true;
  }
  function drawProp(c, kind, B) {
    if (kind === 'palisade' || kind === 'spear_banner' || kind === 'camp_brazier' || kind === 'shield_stack') { drawCampProp(c, kind); return; }
    CK.ow = 3.2;
    const st = B.stone, lf = B.leaf, tr = B.trunk;
    switch (kind) {
      case 'cypress': kL(c, 0, -4, 0, -14, 4, 4, tr, { sd: 1.4 }); kB(c, [0, -130, 12, -90, 16, -40, 10, -10, -10, -10, -16, -40, -12, -90], lf, { sd: 5, hi: [-6, -90, 3, 16] }); break;
      case 'pine': kL(c, 0, -4, 0, -16, 5, 5, tr, { sd: 1 });
        for (let i = 0; i < 3; i++) { const y = -18 - i * 32, w = 22 - i * 6; kP(c, [-w, y, 0, y - 46, w, y], lf, { sd: 4 }); kP(c, [-w * 0.55, y - 20, 0, y - 46, w * 0.55, y - 20, 0, y - 26], '#FFFFFF', { sd: 0, ink: 1.6 }); } break;
      case 'olive': kT(c, [0, 0, -4, -24, 4, -44], [7, 5, 4], tr, { sd: 2 });
        kB(c, [-38, -50, -30, -74, -6, -84, 18, -80, 38, -60, 30, -40, 6, -36, -20, -38], lf, { sd: 6, hi: [-16, -70, 8, 4] });
        if (!CK.far) { c.fillStyle = '#6A4A8A'; c.beginPath(); for (const p of [[-18, -56], [4, -66], [20, -52], [-4, -48]]) circ(c, p[0], p[1], 2.6); c.fill(); } break;
      case 'column': kP(c, [-14, -8, 14, -8, 14, 0, -14, 0], st, { sd: 2 }); kP(c, [-10, -100, 10, -100, 10, -8, -10, -8], st, { sd: 4, hi: [-5, -70, 2, 18] });
        for (const x of [-4, 2]) kLine(c, [x, -96, x, -12], 1.6); kP(c, [-16, -108, 16, -108, 13, -100, -13, -100], st, { sd: 2 }); break;
      case 'statue': kP(c, [-18, -16, 18, -16, 18, 0, -18, 0], st, { sd: 3 });
        kB(c, [-9, -62, 9, -62, 12, -40, 8, -16, -8, -16, -12, -40], st, { sd: 4, hi: [-4, -54, 2, 6] });
        kL(c, 9, -58, 18, -72, 3, 3, st, { sd: 0 }); kC(c, 0, -72, 8, st, { sd: 2, hi: [-3, -75, 2, 2] }); kLine(c, [-4, -80, 3, -66]); break;
      case 'rock': kB(c, [-28, 0, -24, -18, -8, -32, 12, -30, 28, -14, 26, 0], st, { sd: 6, hi: [-10, -24, 5, 3] }); break;
      case 'shrine': kP(c, [-40, -10, 40, -10, 40, 0, -40, 0], st, { sd: 2 });
        for (const x of [-30, -10, 10, 30]) kP(c, [x - 4, -58, x + 4, -58, x + 4, -10, x - 4, -10], st, { sd: 2 });
        kP(c, [-44, -58, 44, -58, 44, -66, -44, -66], st, { sd: 2 }); kP(c, [-46, -66, 0, -82, 46, -66], B.accent, { sd: 3 }); break;
      case 'brazier': kP(c, [-3, -30, 3, -30, 8, 0, -8, 0], '#B8862E', { sd: 1 }); kB(c, [-13, -34, 13, -34, 9, -26, -9, -26], '#B8862E', { sd: 2 });
        if (NOFIRE) { coals(c, -34, 9); break; } kB(c, [-9, -34, -6, -46, -1, -40, 2, -52, 6, -40, 9, -34], B.fire, { sd: 0 }); kB(c, [-4, -34, -1, -42, 3, -36, 4, -34], '#FFE45E', { sd: 0, ink: 0 }); break;
      case 'spike': kP(c, [-16, 0, -4, -96, 6, -60, 16, 0], '#3A2A4A', { sd: 5, hi: [-6, -50, 1.6, 14, 0.12] }); kP(c, [8, 0, 18, -40, 24, 0], '#4A3A5A', { sd: 2 }); break;
      case 'vent': kE(c, 0, -6, 30, 8, '#3A2E30', { sd: 3 }); kE(c, 0, -8, 18, 4, B.accent, { sd: 0 }); kE(c, 0, -9, 10, 2, '#FFE45E', { sd: 0, ink: 0 });
        for (let i = 0; i < 3; i++) kC(c, -6 + i * 7, -18 - i * 6, 5 + i * 2, '#9A8A8A', { sd: 1.6 }); break;
      case 'gate': for (const x of [-40, 40]) kP(c, [x - 9, -140, x + 9, -140, x + 10, 0, x - 10, 0], '#3A3060', { sd: 4 });
        kP(c, [-52, -150, 52, -150, 50, -136, -50, -136], '#3A3060', { sd: 3 });
        for (let i = -2; i <= 2; i++) kL(c, i * 14, -134, i * 14 + (i === 1 ? 6 : 0), i === 1 ? -60 : -10, 2, 2, '#5A5080', { sd: 0 });
        kC(c, 0, -143, 4, B.accent, { sd: 0 }); break;
      case 'deadtree': kT(c, [0, 0, -2, -40, 4, -70, 0, -92], [6, 4.4, 3, 1.6], tr, { sd: 2 });
        kT(c, [-1, -44, -18, -60, -26, -78], [2.6, 2, 1.2], tr, { sd: 0 }); kT(c, [2, -58, 18, -72, 24, -88], [2.4, 1.8, 1.1], tr, { sd: 0 }); break;
      default: if (drawWorldProp(c, kind, B)) return; CK.ow = 3.2; kB(c, [-20, 0, -16, -30, 16, -30, 20, 0], st, { sd: 3 });
    }
    CK.ow = ct().ow;
  }
  function cProp(kind, key, B, res) {
    const bare = kind.charCodeAt(kind.length - 1) === 126, base = bare ? kind.slice(0, -1) : kind, d = PROP[base] || [40, 40];   // 126: '~', the bowl without its flame (B9)
    const pw = d[0] + 24, ph = d[1] + 24;
    while (res > 0.25 && Math.max(pw, ph) * res > 512) res /= Math.SQRT2;
    res = Math.round(res * 1e4) / 1e4;
    return cache('cb:prop:' + key + ':' + kind, pw, ph, (c) => { NOFIRE = bare; try { drawProp(c, base, B); } finally { NOFIRE = false; } }, { res, ax: pw / 2, ay: ph - 12, rk: 'cb', bk: key, trim: true });
  }

  // ---- the scene for one biome in screen space
  // PLAYTEST1 §4.2: every pass multiplies the caller's globalAlpha (the biome crossfade draws the incoming scene at
  // smooth01(blend), and nothing inside resets it to 1, so the incoming road no longer pops in at full alpha); far
  // ground stripes, kerb stripes, cross bands and lane dashes thinner than 2 px are drawn at alpha height/2 (no shimmer);
  // props fade in far away and out near the camera, with a per-prop sprite bucket chosen with hysteresis (no size snaps).
  // PLAYTEST2 §8: no haze strip any more. The haze is a colour change in the ground and road themselves (farGround at
  // the horizon, the true colour 5 % of H lower), the same on both sides of the horizon, and the road runs to zSurf.
  const SKYG = new Map();   // gradient per biome|top|horizon|ctx (two biomes during a crossfade: no new gradient a frame)
  const GNDG = new Map(), ROADG = new Map(), KERBG = new Map(), CHASMG = new Map();
  function gradOf(M, ctx, key, y0, y1, stops) {
    let e = M.get(key);
    if (e && e.ctx === ctx) return e.g;
    if (M.size > 24) M.clear();
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    const st = typeof stops === 'function' ? stops() : stops;
    for (let i = 0; i < st.length; i += 2) g.addColorStop(st[i], st[i + 1]);
    M.set(key, { g, ctx });
    return g;
  }
  const ZSURF = 40000;
  const SCP = { hz: 0, roadEnd: 0, key: '', rh: 0, nearX: 0, nearY: 0, W: 0, res: 1 };   // for _sceneProbe
  const LATER = {}; for (const id of ['asphodel', 'styx', 'phlegethon', 'broken_gates', 'house_of_hades', 'foam_shore', 'drowned_city', 'coral_deep', 'black_trench', 'sea_throne', 'cloud_stairs', 'muse_meadow', 'eagle_crags', 'storm_terrace', 'thunder_throne']) LATER[id] = 1;
  // how many units from its foot up a strip of hills is opaque all along; read once per strip
  function solidRows(e) {
    if (!e || !e.canvas) return 0;
    if (e.solid != null) return e.solid;
    e.solid = 0;
    try {
      const w = e.canvas.width, h = e.canvas.height, q = document.createElement('canvas'); q.width = w; q.height = h;
      const c = q.getContext('2d', { willReadFrequently: true }); c.drawImage(e.canvas, 0, 0);
      const d = c.getImageData(0, 0, w, h).data; let y = h - 1;
      for (let skip = 0; y >= 0; y--) { let ok = true; for (let i = (y * w + 1) * 4 + 3, n = ((y + 1) * w - 1) * 4; i < n; i += 4) if (d[i] < 250) { ok = false; break; } if (!ok && (y < h - 3 || ++skip > 2)) break; }
      e.solid = Math.max(0, (h - 1 - y) / h * e.h - 1); q.width = q.height = 0;
    } catch (err) { /* drawn whole */ }
    return e.solid;
  }
  function camScene(ctx, key, cam, scrollX, t) {
    const B = CB[key] || CB.argos;
    const W = cam.W, H = cam.H, ov = cam.overscan || 16, hz = cam.horizonY;
    const L = -ov, R = W + ov, T = -ov, Bt = H + ov;
    const res = camRes(ctx);
    const ga0 = ctx.globalAlpha;
    // sky (the gradient object is kept while the biome, top and horizon stay the same: no new gradient a frame)
    const gk = key + '|' + T + '|' + hz;
    ctx.fillStyle = gradOf(SKYG, ctx, gk, T, hz, [0, B.sky[0], 1, B.sky[1]]);
    ctx.fillRect(L, T, R - L, hz - T + 2);
    // sun (or the underworld's pale moon)
    const sr = clamp(Math.min(W, H) * 0.07, 18, 60);
    const sun = B.sun || B.moon ? cSun(B, sr, res) : NO;
    if (sun.canvas) ctx.drawImage(sun.canvas, W * 0.74 - sr * 1.3, hz * 0.32 - sr * 1.3, sr * 2.6, sr * 2.6);
    // 3 rows of puffy clouds drifting slowly, with a little parallax on camY
    const lat = (cam.camY - 405) * cam.latMul * (cam.kR || 1);
    const rh = Math.max(26, Math.min(Math.max(H * 0.1, Math.min(W, H) * 0.14), hz * 0.45));
    const cloudLow = hz - Math.max(1.05, (B.wall || 0) * 1.05 + 0.1, ((LAND[key] || LAND.argos).tall || 1) * 0.9) * rh;   // no cloud hangs lower than the mountain tops
    for (let row = 0; row < 3; row++) {
      const cw = Math.min(clamp(Math.min(W, H * 1.2) * (0.13 + row * 0.04), 60, 190) * (B.feature === 'volcano' ? 1.2 : 1), hz * 0.55);
      const yy = hz * (0.12 + row * 0.24) + T * 0.2;
      const span = W + cw * 2 + 40, n = 2 + (W > 700 ? 2 : 1);
      for (let i = 0; i < n; i++) {
        const sp = 6 + row * 5;
        let x = (hash(row * 17 + i * 5) * span + i * span / n - t * sp - lat * (0.01 + row * 0.01)) % span; if (x < 0) x += span;
        const e = cCloud(B, (row * 3 + i) % 6, Math.max(20, Math.round(cw / 20) * 20), res);
        if (e.canvas) lay(ctx, e, x - cw - 20, Math.min(yy - e.h * 0.35 + hash(row * 7 + i) * hz * 0.08, cloudLow - e.h + 6), e.w, e.h);
      }
    }
    // the far mountains, then the near hills with their landmarks; sideways with camY only
    const par = -(cam.camY - 405) * cam.latMul * (cam.kR || 1) * 4;
    if (B.storm) skyBolt(ctx, W, hz, rh, t);
    // the later worlds do not paint what the hills in front hide (their taller hills are paid for with it); while a biome fades only the far wave behind the near one is cut, so that its hills are 3 layers like everyone's
    const thrift = ga0 > 0.999 && LATER[key], solidN = thrift ? solidRows(cNear(key, B, W, rh, res)) : 0;
    const M = ctx.getTransform ? ctx.getTransform() : null, whole = M && M.b === 0 && M.c === 0 && Math.abs(M.a - M.d) < 1e-9 && M.a > 0;   // SPEED: the hills stand on whole pixels: a picture that needs no in-between pixels costs a tenth
    for (let j = 0; j < (B.wall ? 3 : 2); j++) {
      const i = j === (B.wall ? 2 : 1) ? 1 : 0;
      const e = i ? cNear(key, B, W, rh, res) : j ? cSeawall(key, B, W, rh, res, 1) : cFar(key, B, W, rh, res);
      if (!e.canvas) continue;
      let off = (par * (i ? 0.06 : 0.03) - e.w * 0.12 + (B.wall && !i ? t * (j ? 5 : -3) : 0)) % e.w; if (off > 0) off -= e.w;
      let y = hz - e.h + 2 + (B.wall && j === 1 ? Math.sin(t * 0.7) * rh * 0.02 + rh * 0.02 : 0);
      if (whole && !(B.wall && !i)) { off = (Math.round(M.a * off + M.e) - M.e) / M.a; y = (Math.round(M.d * y + M.f) - M.f) / M.d; }   // (waves move on their own and slowly: they keep their in-between steps)
      if (i) { SCP.nearX = off; SCP.nearY = y; }
      let hide = i ? 0 : solidN;
      if (LATER[key] && B.wall && j === 0) hide = Math.max(hide, solidRows(cSeawall(key, B, W, rh, res, 1)) - rh * 0.04);
      const eh = whole && e.res === M.a && Math.abs(e.w * M.a - e.canvas.width) < 1e-6 ? e.canvas.height / M.a : e.h;   // its own height to the pixel (e.h rounded up)
      const sh = hide > 6 ? Math.min(e.canvas.height, Math.ceil((e.h - hide + 3) / e.h * e.canvas.height)) : 0, dh = sh / e.canvas.height * eh;
      if (thrift && i && solidN > 6) { ctx.fillStyle = B.ridge[1]; for (let x = off + e.w; x < R; x += e.w) ctx.fillRect(x - 1, hz + 2 - solidN, 2, solidN); }   // behind the joint of two tiles
      for (let x = off; x < R; x += e.w) if (x + e.w > L) { if (sh > 0) ctx.drawImage(e.canvas, 0, 0, e.canvas.width, sh, x, y, e.w, dh); else if (!hide || hide < e.h) ctx.drawImage(e.canvas, x, y, e.w, eh); }
    }
    SCP.hz = hz; SCP.key = key; SCP.rh = rh; SCP.W = W; SCP.res = res;
    // the ground starts in farGround (where the hills end) and reaches its own colour 5 % of H lower: this is the haze
    const fg = farGround(key), hzH = H * 0.05;
    ctx.fillStyle = gradOf(GNDG, ctx, key + '|' + hz + '|' + H, hz, hz + hzH, [0, fg, 1, B.ground[0]]);
    // (while a biome fades in, the hills above are 3 stacked layers: as many ground coats keep the two sides of the horizon equal)
    // SPEED: below its haze each of the three large surfaces (ground, kerbs, road) has one plain colour: only the haze is painted with the gradient (it costs several times as much a pixel)
    const plain = ga0 > 0.999, yM = hz + hzH + 1, zM = bzOfSy(cam, yM), zM1 = bzOfSy(cam, yM + 1), yF = Math.round(yM * res) / res, zF1 = bzOfSy(cam, yF);   // yF: on a whole dot, so that two halves that are laid over what is there meet without a line
    if (plain) { ctx.fillRect(L, hz, R - L, hzH + 2); ctx.fillStyle = B.ground[0]; ctx.fillRect(L, yM, R - L, Bt - yM); }
    else { ctx.globalAlpha = 1 - (1 - ga0) * (1 - ga0) * (1 - ga0); ctx.fillRect(L, hz, R - L, yF - hz); ctx.fillStyle = B.ground[0]; ctx.fillRect(L, yF, R - L, Bt - yF); ctx.globalAlpha = ga0; }   // SPEED: as strong as three coats, in one; and here too the gradient only in the haze
    const zFar = 2400, zNear = bzOfSy(cam, Bt);
    const xNear = bx(cam, zNear), xFar = bx(cam, zFar), zS = ZSURF;
    SCP.roadEnd = bsy(cam, zS);
    ctx.fillStyle = B.ground[1];
    ctx.beginPath();
    const thinLv = (h) => Math.min(3, Math.floor((h - 0.5) / 0.375)), thinA = (l) => 0.34 + 0.1875 * l;
    let farM = false;
    for (let k = Math.floor((xNear + scrollX) / 160); k * 160 - scrollX < xFar; k++) {
      if (k & 1) continue;
      const x0 = Math.max(xNear, k * 160 - scrollX), x1 = Math.min(xFar, (k + 1) * 160 - scrollX);
      const s0 = bsy(cam, bz(cam, x0)), s1 = bsy(cam, bz(cam, x1));
      const h = s0 - s1;
      if (h < 0.6) break;
      if (h < 2) {   // anti-shimmer: a sub-2 px stripe is drawn at alpha h/2
        const lv = thinLv(h); if (farM !== lv) { ctx.fill(); farM = lv; ctx.globalAlpha = ga0 * thinA(lv); ctx.beginPath(); }
        ctx.rect(L, s1, R - L, h);
      } else ctx.rect(L, s1, R - L, h);
    }
    ctx.fill();
    ctx.globalAlpha = ga0;
    if (B.river && WX.bridge < 0.99) drawRiver(ctx, B, cam, scrollX, t, zNear, zS, fg, ga0);
    // bridge: a chasm instead of the ground beside the road
    const br = WX.bridge;
    if (br > 0.01) {
      ctx.globalAlpha = ga0 * br;
      ctx.fillStyle = gradOf(CHASMG, ctx, key + '|' + hz + '|' + H, hz, hz + hzH * 1.6, () => [0, fg, 0.5, mix(fg, '#2A1E3E', 0.75), 1, '#2A1E3E']); ctx.fillRect(L, hz, R - L, Bt - hz);
      ctx.fillStyle = '#3A2C56';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const z = 300 * Math.pow(1.45, i); const sy = bsy(cam, z); ctx.rect(L, sy, R - L, Math.max(1, (bsy(cam, z / 1.2) - sy) * 0.4)); }
      ctx.fill();
      ctx.globalAlpha = ga0;
    }
    if (B.flowers && br < 0.5) drawFlowers(ctx, B, cam, scrollX, xNear);
    // billboards beside the road, far to near (front view only)
    if (br < 0.99) { ctx.globalAlpha = ga0 * (1 - br); drawProps(ctx, key, B, cam, scrollX, xNear, bx(cam, PP.zFar), res); ctx.globalAlpha = ga0; }
    // the road: kerbs, surface, cross bands, lane dashes
    const ry0 = 300, ry1 = 510, kw = 12;
    const zN = zNear, zF = zFar;
    if (br < 0.99) {
      const gk2 = ga0 * (1 - br);
      ctx.globalAlpha = gk2;
      ctx.fillStyle = gradOf(KERBG, ctx, key + '|' + hz + '|' + H, hz, hz + hzH, () => [0, mix(mix(B.kerb[0], B.kerb[1], 0.5), fg, 0.5), 0.6, mix(B.kerb[0], B.kerb[1], 0.6), 1, B.kerb[1]]);
      if (plain && br <= 0.01) { ctx.beginPath(); gquad(ctx, cam, ry0 - kw, ry1 + kw, zM1, zS); ctx.fill(); ctx.fillStyle = B.kerb[1]; ctx.beginPath(); gquad(ctx, cam, ry0 - kw, ry0 + 4, zN, zM); gquad(ctx, cam, ry1 - 4, ry1 + kw, zN, zM); ctx.fill(); }   // SPEED: the two kerbs, not the road between them
      else if (br <= 0.01) { const kb = (a, b) => { ctx.beginPath(); gquad(ctx, cam, ry0 - kw, ry0 + 1.5, a, b); gquad(ctx, cam, ry1 - 1.5, ry1 + kw, a, b); ctx.fill(); }; kb(zF1, zS); ctx.fillStyle = B.kerb[1]; kb(zN, zF1); }   // SPEED: a road that fades in: also only the two kerbs, and the gradient only in the haze
      else { ctx.beginPath(); gquad(ctx, cam, ry0 - kw, ry1 + kw, zN, zS); ctx.fill(); }
      ctx.fillStyle = B.kerb[0];
      ctx.beginPath();
      farM = false;
      for (let k = Math.floor((xNear + scrollX) / 40); k * 40 - scrollX < xFar; k++) {
        if (k & 1) continue;
        const x0 = Math.max(xNear, k * 40 - scrollX), x1 = Math.min(xFar, (k + 1) * 40 - scrollX);
        const z0 = bz(cam, x0), z1 = bz(cam, x1);
        const h = bsy(cam, z0) - bsy(cam, z1);
        if (h < 0.5) break;
        if (h < 2) {   // thinner than two dots: fainter instead, in four steps (one drawing each, not one per stripe)
          const lv = thinLv(h); if (farM !== lv) { ctx.fill(); farM = lv; ctx.globalAlpha = gk2 * thinA(lv); ctx.beginPath(); }
          gquad(ctx, cam, ry0 - kw, ry0, z0, z1); gquad(ctx, cam, ry1, ry1 + kw, z0, z1);
        } else { gquad(ctx, cam, ry0 - kw, ry0, z0, z1); gquad(ctx, cam, ry1, ry1 + kw, z0, z1); }
      }
      ctx.fill();
      ctx.globalAlpha = ga0;
    }
    const rcol = br > 0.5 ? '#9A6A44' : B.road;
    ctx.fillStyle = gradOf(ROADG, ctx, key + (br > 0.5 ? 'b|' : '|') + hz + '|' + H, hz, hz + hzH, () => [0, mix(rcol, fg, 0.6), 1, rcol]);
    if (plain) { ctx.beginPath(); gquad(ctx, cam, ry0, ry1, zM1, zS); ctx.fill(); ctx.fillStyle = rcol; ctx.beginPath(); gquad(ctx, cam, ry0, ry1, zN, zM); ctx.fill(); }
    else { ctx.beginPath(); gquad(ctx, cam, ry0, ry1, zF1, zS); ctx.fill(); ctx.fillStyle = rcol; ctx.beginPath(); gquad(ctx, cam, ry0, ry1, zN, zF1); ctx.fill(); }
    // cross bands every 80 world x scrolling with scrollX (planks on the bridge)
    const bw = br > 0.5 ? 20 : 80;
    ctx.fillStyle = br > 0.5 ? '#86583A' : B.roadDark;
    ctx.beginPath();
    farM = false;
    for (let k = Math.floor((xNear + scrollX) / bw); k * bw - scrollX < xFar; k++) {
      if (k & 1) continue;
      const x0 = Math.max(xNear, k * bw - scrollX), x1 = Math.min(xFar, (k + 1) * bw - scrollX);
      const z0 = bz(cam, x0), z1 = bz(cam, x1);
      const h = bsy(cam, z0) - bsy(cam, z1);
      if (h < 0.5) break;
      if (h < 2) {
        const lv = thinLv(h); if (farM !== lv) { ctx.fill(); farM = lv; ctx.globalAlpha = ga0 * thinA(lv); ctx.beginPath(); }
        gquad(ctx, cam, ry0, ry1, z0, z1);
      } else gquad(ctx, cam, ry0, ry1, z0, z1);
    }
    ctx.fill();
    ctx.globalAlpha = ga0;
    // lane dashes at y 370 and 440 (40 of every 80 world x)
    if (br < 0.5) {
      ctx.fillStyle = B.lane;
      ctx.beginPath();
      farM = false;
      for (let k = Math.floor((xNear + scrollX) / 80); k * 80 - scrollX < xFar; k++) {
        const x0 = Math.max(xNear, k * 80 + 20 - scrollX), x1 = Math.min(xFar, k * 80 + 60 - scrollX);
        if (x1 <= x0) continue;
        const z0 = bz(cam, x0), z1 = bz(cam, x1);
        const h = bsy(cam, z0) - bsy(cam, z1);
        if (h < 0.8) break;
        if (h < 2) {
          const lv = thinLv(h); if (farM !== lv) { ctx.fill(); farM = lv; ctx.globalAlpha = ga0 * thinA(lv); ctx.beginPath(); }
          gquad(ctx, cam, 367, 373, z0, z1); gquad(ctx, cam, 437, 443, z0, z1);
        } else { gquad(ctx, cam, 367, 373, z0, z1); gquad(ctx, cam, 437, 443, z0, z1); }
      }
      ctx.fill();
      ctx.globalAlpha = ga0;
    }
    // road edge ink lines, straight to the vanishing point and thinning with the distance (so they never blob there)
    const lwN = Math.max(1.5, (cam.kR || 1) * 1.6), sN = bsy(cam, zN), sF = bsy(cam, zS), sT = hz + H * 0.12;
    const yy0 = br > 0.5 ? ry0 : ry0 - kw, yy1 = br > 0.5 ? ry1 : ry1 + kw;
    ctx.fillStyle = ct().ink;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) {
      const y = i ? yy1 : yy0, xN = bsx(cam, y, zN), xF = bsx(cam, y, zS), xT = lerp(xF, xN, (sT - sF) / (sN - sF)), a = lwN * 0.75, b = 0.4;
      ctx.moveTo(xN - a, sN); ctx.lineTo(xT - a * 0.8, sT); ctx.lineTo(xF - b, sF); ctx.lineTo(xF + b, sF); ctx.lineTo(xT + a * 0.8, sT); ctx.lineTo(xN + a, sN); ctx.closePath();
    }
    ctx.fill();
    drawMood(ctx, cam, scrollX, t, ry0, ry1, zN, zS, ga0);
    if (br > 0.01) drawRails(ctx, cam, scrollX, xNear, bx(cam, PP.zFar), br);
  }
  // WORLDS C.2: what a final boss does to the place (art_chars sets ART._mood while it draws him; core draws the warnings later, on top):
  // sea = the water over the road (drawFlood; below 1 only its far part), dark = the light goes for a moment
  const MOOD_OFF = { sea: 0, dark: 0, storm: 0, at: -1e9 };
  function drawMood(ctx, cam, scrollX, t, y0, y1, zN, zS, ga) {
    const M = ART._mood || MOOD_OFF; if (M.sea <= 0 && M.dark <= 0) return;
    if ((typeof performance !== 'undefined' ? performance.now() : 0) - M.at > 250) { M.sea = M.dark = M.storm = 0; return; }
    if (M.dark > 0.01) { ctx.globalAlpha = ga * 0.42 * M.dark; ctx.fillStyle = '#120E2A'; ctx.fillRect(-60, -60, cam.W + 120, cam.H + 120); }
    if (M.storm > 0.01) {   // BOSSES2 PA, A8: Zeus's last third: a black sky behind his hall, and a bolt in it about every second and a half
      const hz = cam.horizonY; ctx.globalAlpha = ga * 0.74 * M.storm; ctx.fillStyle = '#070512'; ctx.fillRect(-60, -60, cam.W + 120, hz + 60);
      ctx.globalAlpha = ga * M.storm; skyBolt(ctx, cam.W, hz, hz * 0.62, t, 1.5, 0.05);
    }
    if (M.sea > 0.01) drawFlood(ctx, cam, scrollX, t, y0, y1, zN, zS, M.sea, ga);
    ctx.globalAlpha = ga;
  }
  /* The flooded road (Poseidon's last third): deep water from kerb to kerb with swells that run at you, their crests, and foam along both edges
   * and at the front while it is still coming in (sea < 1). Much darker than the blue of a low attack's mark, so red and blue marks stand out on it. */
  const FLOOD = { deep: '#12506E', swell: '#1E7390', crest: '#A9E9F0', X: [], ink: '#0E2C42' };
  function drawFlood(ctx, cam, scrollX, t, y0, y1, zN, zS, sea, ga) {
    const zf = Math.min(zS, 2400), z0 = lerp(zf * 0.9, zN, sea), xa = bx(cam, z0), sc = scrollX + t * 70, out = 24;
    const edge = (u, s) => Math.sin(u * 0.021 + s) * 7 + Math.sin(u * 0.047 + s * 2.1 + t * 1.7) * 4;
    const X = FLOOD.X; X.length = 0; X.push(xa);
    for (let k = Math.ceil((xa + scrollX + 6) / 46), i = 0; i < 40; k++, i++) { const x = k * 46 - scrollX; if (bz(cam, x) > 1700) break; X.push(x); }
    X.push(bx(cam, zf));
    const n = X.length;
    ctx.globalAlpha = ga * 0.9; ctx.fillStyle = FLOOD.deep; ctx.beginPath();
    for (let i = 0; i < n; i++) { const z = bz(cam, X[i]); ctx.lineTo(bsx(cam, y0 - out + edge(X[i] + scrollX, 1), z), bsy(cam, z)); }
    for (let i = n - 1; i >= 0; i--) { const z = bz(cam, X[i]); ctx.lineTo(bsx(cam, y1 + out + edge(X[i] + scrollX, 4), z), bsy(cam, z)); }
    ctx.closePath(); ctx.fill();
    // the swells: wavy bands across the whole road
    const wv = (k, y) => 15 * Math.sin(y * 0.043 + k * 1.9 + t * 1.6) + 6 * Math.sin(y * 0.11 + k), Y0 = y0 - 14, dY = (y1 - y0 + 28) / 8, k0 = Math.floor((xa + sc) / 92);
    ctx.fillStyle = FLOOD.swell; ctx.beginPath();
    let kE = k0;
    for (let k = k0; k < k0 + 24; k++) {
      const x = k * 92 - sc, za = bz(cam, Math.max(xa, x)), zb = bz(cam, Math.max(xa, x + 42)); kE = k;
      if (za > zf || bsy(cam, za) - bsy(cam, zb) < 0.8 && x > xa) break;
      for (let i = 0; i <= 8; i++) { const y = Y0 + dY * i, z = bz(cam, Math.max(xa, x + wv(k, y))); if (i) ctx.lineTo(bsx(cam, y, z), bsy(cam, z)); else ctx.moveTo(bsx(cam, y, z), bsy(cam, z)); }
      for (let i = 8; i >= 0; i--) { const y = Y0 + dY * i, z = bz(cam, Math.max(xa, x + 34 + 10 * Math.sin(y * 0.03 + k) + wv(k, y) * 0.5)); ctx.lineTo(bsx(cam, y, z), bsy(cam, z)); }
      ctx.closePath();
    }
    ctx.fill();
    // the crests on them: short curved strokes, three to a swell
    ctx.globalAlpha = ga * 0.85; ctx.fillStyle = FLOOD.crest; ctx.beginPath();
    for (let k = k0; k < kE; k++) for (let j = 0; j < 3; j++) {
      const y = y0 + 6 + (j + 0.15 + 0.7 * hash(k * 7 + j)) * (y1 - y0 - 12) / 3, x = k * 92 - sc + wv(k, y) - 3; if (x < xa) continue;
      const z = bz(cam, x), kk = cam.f / z, w = (13 + hash(k * 5 + j) * 12) * kk * cam.latMul, h = Math.max(0.5, 3.4 * kk), SX = bsx(cam, y, z), SY = bsy(cam, z);
      ctx.moveTo(SX - w, SY); ctx.quadraticCurveTo(SX, SY - h * 2.6, SX + w, SY); ctx.quadraticCurveTo(SX, SY - h * 0.9, SX - w, SY);
    }
    ctx.fill();
    // foam: ink first, then white, so it reads as the game's other foam does
    ctx.globalAlpha = ga;
    for (let q = 0; q < 2; q++) {
      ctx.fillStyle = q ? '#FFFFFF' : FLOOD.ink; ctx.beginPath();
      for (let k = Math.ceil((xa + scrollX) / 27), i = 0; i < 34; k++, i++) {
        const u = k * 27, z = bz(cam, u - scrollX), kk = cam.f / z, b = 8.5 + 3.5 * Math.sin(k * 2.4 + t * 2.6), r = b * kk + (q ? 0 : Math.min(2, 2.2 * kk)); if (b * kk < 1.3) break;
        for (let e = 0; e < 2; e++) { const SX = bsx(cam, e ? y1 + out + edge(u, 4) : y0 - out + edge(u, 1), z), SY = bsy(cam, z) - b * 0.3 * kk; if (SX < -20 || SX > cam.W + 20) continue; ctx.moveTo(SX + r, SY); ctx.ellipse(SX, SY, r, r * 0.72, 0, 0, TAU); }
      }
      if (sea < 0.985) for (let i = 0, z = bz(cam, xa), kk = cam.f / z; i <= 16; i++) {
        const y = y0 - out + (y1 - y0 + 2 * out) * i / 16, b = 9 + 4 * Math.sin(i * 2.1 + t * 5), r = b * kk + (q ? 0 : Math.min(2, 2.2 * kk)), SX = bsx(cam, y, z), SY = bsy(cam, z) - b * 0.3 * kk;
        ctx.moveTo(SX + r, SY); ctx.ellipse(SX, SY, r, r * 0.8, 0, 0, TAU);
      }
      ctx.fill();
    }
  }
  /** Is the road flooded at the near end, 0..1? Core draws the water round the feet on it with drawWade. */
  ART.floodNow = function () { const M = ART._mood; return M && M.sea > 0.9 && (typeof performance !== 'undefined' ? performance.now() : 0) - M.at < 250 ? clamp((M.sea - 0.9) * 10, 0, 1) : 0; };
  /** The foam round the shins of someone who runs through it (as at the sea-horses' feet): at his ground point, in his own units; ph = his
   *  run phase, w = half its width. White with an ink rim, so it reads on the water and on a blue mark alike. */
  ART.drawWade = function (ctx, t, ph, w) {
    for (let q = 0; q < 2; q++) {
      ctx.fillStyle = q ? '#FFFFFF' : FLOOD.ink; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const u = i / 3 - 1, r = w * (0.27 - 0.09 * u * u + 0.035 * Math.sin(t * 7 + i * 2.3)) + (q ? 0 : 2.4), x = u * w * 0.92, y = -w * 0.1 + w * 0.13 * (1 - u * u) - (i & 1 ? 1 : 0) * 2; ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 0.86, 0, 0, TAU); }
      ctx.fill();
    }
    ctx.beginPath();   // drops thrown up at the knees, one on each side in turn
    for (let i = 0; i < 6; i++) { const v = ph * 2 + i * 0.31, u = v - Math.floor(v), sd = i & 1 ? 1 : -1, x = sd * w * (0.4 + 0.6 * u), y = -w * 0.4 - Math.sin(u * Math.PI) * w * (0.3 + 0.12 * (i % 3)), r = 2.4 * (1 - u * 0.6); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
    ctx.fill();
  };
  // WORLDS B.2: a river beside the left verge (black water, or fire): two flat bands and drifting glints, between the props and the kerb
  function drawRiver(ctx, B, cam, scrollX, t, zN, zS, fg, ga) {
    const C = B.river, hz = cam.horizonY, H = cam.H;
    ctx.globalAlpha = ga * (1 - WX.bridge);
    if (B.water) { drawStyx(ctx, C, cam, scrollX, t, zN, fg); ctx.globalAlpha = ga; return; }
    ctx.fillStyle = mix(C[0], fg, 0.2); ctx.beginPath(); gquad(ctx, cam, 30, 186, zN, zS); ctx.fill();
    ctx.fillStyle = C[1]; ctx.beginPath(); gquad(ctx, cam, 44, 172, zN, 9000); ctx.fill();
    ctx.fillStyle = C[2]; ctx.beginPath();
    const sc = scrollX + t * 46, x0 = bx(cam, zN), x1 = bx(cam, 2000);
    for (let k = Math.floor((x0 + sc) / 70); k * 70 - sc < x1; k++) {
      const a = Math.max(x0, k * 70 - sc), y = 56 + hash(k * 3) * 84, l = 26 + hash(k * 5) * 26, z = bz(cam, a), z2 = bz(cam, a + l);
      if (bsy(cam, z) - bsy(cam, z2) < 0.6) break;
      gquad(ctx, cam, y, y + 9 + hash(k) * 16, z, z2);
    }
    ctx.fill(); ctx.globalAlpha = ga; void hz; void H;
  }
  // the Styx: water, so its banks wander and its ripples lie across the flow (straight edges and dashes along it read as a second road)
  function drawStyx(ctx, C, cam, scrollX, t, zN, fg) {
    const x0 = bx(cam, zN), Z = [zN], O = [scrollX + x0];
    for (let k = Math.ceil((x0 + scrollX + 8) / 64), i = 0; i < 34; k++, i++) { const x = k * 64 - scrollX, z = bz(cam, x); if (z > 2600) break; Z.push(z); O.push(k * 64); }
    Z.push(9000); O.push(O[O.length - 1]);
    const N = Z.length, wob = (u, s) => Math.sin(u * 0.0105 + s) * 15 + Math.sin(u * 0.027 + s * 2.3) * 8;
    for (let q = 0; q < 2; q++) {
      const d = q ? 15 : 0; ctx.fillStyle = q ? C[1] : mix(C[0], fg, 0.2); ctx.beginPath();
      for (let i = 0; i < N; i++) { const X = bsx(cam, 22 + d + wob(O[i], 1), Z[i]), Y = bsy(cam, Z[i]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
      for (let i = N - 1; i >= 0; i--) ctx.lineTo(bsx(cam, 188 - d + wob(O[i], 4) * 0.6, Z[i]), bsy(cam, Z[i]));
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = C[2]; ctx.globalAlpha *= 0.6; ctx.beginPath();
    const sc = scrollX + t * 22, x1 = bx(cam, 1500);
    for (let k = Math.floor((x0 + sc) / 34); k * 34 - sc < x1; k++) {
      const x = k * 34 + hash(k * 7) * 20 - sc; if (x < x0) continue;
      const z = bz(cam, x), kk = cam.f / z, w = (16 + hash(k * 5) * 26) * kk, h = Math.max(0.6, 2.2 * kk), X = bsx(cam, 72 + hash(k * 3) * 70, z), Y = bsy(cam, z);
      ctx.moveTo(X - w, Y); ctx.quadraticCurveTo(X, Y - h * 2.4, X + w, Y); ctx.quadraticCurveTo(X, Y - h * 0.4, X - w, Y);
    }
    ctx.fill();
  }
  // flowers on the meadows: small heads in one fill, each on the ground where it grows
  function drawFlowers(ctx, B, cam, scrollX, xNear) {
    ctx.fillStyle = B.flowers; ctx.beginPath();
    const x1 = bx(cam, 1500);
    for (let k = Math.floor((xNear + scrollX) / 46); k * 46 - scrollX < x1; k++) for (let sd = 0; sd < 2; sd++) {
      const x = k * 46 + hash(k * 7 + sd) * 40 - scrollX; if (x < xNear) continue;
      const z = bz(cam, x), kk = cam.f / z, sx = bsx(cam, sd ? 534 + hash(k * 3 + sd) * 330 : 276 - hash(k * 5 + sd) * 330, z), r = 2.6 * kk; if (sx < -20 || sx > cam.W + 20) continue;
      const sy = bsy(cam, z) - 3 * kk; ctx.moveTo(sx + r, sy); ctx.ellipse(sx, sy, r, r * 0.7, 0, 0, TAU);
    }
    ctx.fill();
  }
  // storm_terrace: one bolt far off in the clouds, at most once in 4.6 s and small; none when flashes are reduced (weather.reduced or the device)
  let RMQ = null;
  function calm() { if (WX.reduced) return true; try { if (RMQ == null) RMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : NO; return !!RMQ.matches; } catch (e) { return false; } }
  function skyBolt(ctx, W, hz, rh, t, every, top) {   // every, top (BOSSES2 PA): for the storm of Zeus's last third
    const ev = every || 4.6, n = Math.floor(t / ev), u = t - n * ev; if (u > 0.3 || calm()) return;
    const x = W * (0.12 + 0.76 * hash(n * 7 + 3)), y0 = hz * (top || 0.42), y1 = hz - rh * 0.7, ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - u / 0.3) * 0.9; drawGlow(ctx, '#FFE36B', x, y0, rh * 0.9, 0.5);
    ctx.beginPath(); for (let i = 0; i <= 5; i++) { const q = i / 5, xx = x + (hash(n + i * 3) - 0.5) * rh * 0.34 * (i ? 1 : 0), yy = lerp(y0, y1, q); if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
    ctx.lineJoin = 'miter'; ctx.strokeStyle = '#FFF6C8'; ctx.lineWidth = Math.max(2, rh * 0.045); ctx.stroke(); ctx.globalAlpha = ga;
  }
  // ---- props (PLAYTEST1 §4.2, §4.3): a pooled list of reused tuples; fade-in alpha smoothstep(zFar, zFar - 600, z),
  // fade-out near x (1 - smoothstep(1.2 H, 1.6 H, h)); the sprite bucket of each prop instance is chosen once from the
  // ladder {0.25, 0.5, 1, 2.5} and changed only past ±30% (stored by road index k*2 + side in a small ring per biome), so a
  // prop crosses at most 3 bucket changes on its approach (PLAYTEST2 §8.2: props now come from depth 4800; each has a
  // contact shadow at its foot, and beyond 2400 only every second slot is used, the others fade in at 2500);
  // drawn with fractional sizes so the sprite scales smoothly between buckets. propProbe() lists the last frame's props.
  const PBL = [0.25, 0.5, 1, 2.5];
  function pickLadder(L, need) {
    for (let i = 0; i < L.length; i++) if (L[i] * 1.25 >= need) return i;
    return L.length - 1;
  }
  const PP = { list: [], n: 0, probe: [], pn: 0, ring: Object.create(null), changes: 0, t: 0, fadeZ: 600, zFar: 4800, zOdd: 2500 };
  function propRing(key) {
    let r = PP.ring[key];
    if (!r) r = PP.ring[key] = { idx: new Float64Array(256).fill(NaN), b: new Int8Array(256) };
    return r;
  }
  function propSlot(i) { return ((i % 256) + 256) % 256; }
  // cProp through a memo (no key strings built per frame): biome -> kind -> ladder index -> cache entry
  const PROPM = Object.create(null), BARE = { brazier: 'brazier~', soul_brazier: 'soul_brazier~', gold_brazier: 'gold_brazier~', camp_brazier: 'camp_brazier~' };
  function cPropL(kind, key, B, li) {
    const mk = PROPM[key] || (PROPM[key] = Object.create(null));
    const arr = mk[kind] || (mk[kind] = []);
    const e = arr[li];
    if (e && e.canvas) { e.used = CC.tick; return e; }
    return (arr[li] = cProp(kind, key, B, PBL[li]));
  }
  function drawProps(ctx, key, B, cam, scrollX, xNear, xFar, res) {
    const dpr = pxScale(ctx);   // device px per CSS px (dpr·Z)
    const list = PP.list;
    let n = 0;
    const xOdd = bx(cam, PP.zOdd);
    // PLAYTEST3 C3.6: while the war-camp gate is on the road, new slots coming into view are the camp's (all of them when the
    // gate appears close by); the row is denser, and no prop stands beyond the gate
    const camp = CC.tick - GATE.t < 600;
    if (!camp) GATE.k0 = null;
    else if (GATE.k0 == null) GATE.k0 = GATE.dist < 1800 ? -Infinity : Math.floor((bx(cam, 2300) + scrollX) / 120);
    const xGate = camp ? cam.anchorX + GATE.dist - 60 : Infinity;
    for (let side = 0; side < 2; side++) {
      for (let k = Math.floor((xNear + scrollX) / 120) - 1; k * 120 - scrollX < xFar; k++) {
        const hs = hash(k * 2 + side * 7919 + key.length * 104729);
        const cp = camp && k >= GATE.k0;
        if (!cp && hs < 0.22) continue;
        const x = k * 120 + 60 + (hash(k * 5 + side * 31) - 0.5) * 120 - scrollX;
        if (x < xNear || x > xFar || x > xGate || ((k & 1) && x > xOdd)) continue;
        const p = list[n] || (list[n] = { x: 0, y: 0, kind: '', idx: 0 });
        p.x = x;
        p.y = side ? 550 + hash(k * 3 + 11) * 100 : -140 + hash(k * 3 + 17) * 100;
        p.kind = B.props[(hash(k * 13 + side * 3 + 5) * B.props.length) | 0];
        if (cp) { const V = GATE.verge || CAMP; p.kind = V[(((k + side * 3) % V.length) + V.length) % V.length]; p.y = side ? 578 + hash(k * 3 + 11) * 40 : 232 - hash(k * 3 + 17) * 40; }
        p.idx = k * 2 + side;
        n++;
      }
    }
    // far to near (descending x): an insertion sort over reused tuples (no comparator closure, no new arrays)
    for (let i = 1; i < n; i++) {
      const p = list[i];
      let j = i - 1;
      while (j >= 0 && list[j].x < p.x) { list[j + 1] = list[j]; j--; }
      list[j + 1] = p;
    }
    PP.n = n;
    const ring = propRing(key);
    const ga = ctx.globalAlpha;
    const H = cam.H;
    // the contact shadows of all props in one path, under every sprite (too small to see on props a few px wide)
    ctx.globalAlpha = ga * 0.2; ctx.fillStyle = ct().ink; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = list[i], z = Math.max(bz(cam, p.x), 30), k = cam.f / z, d = PROP[p.kind] || PROP.rock, sw = d[0] * k;
      if (sw < 5 || d[1] * k > 1.4 * H) continue;
      const sx = bsx(cam, p.y, z), sy = bsy(cam, z);
      if (sx + sw < -20 || sx - sw > cam.W + 20) continue;
      ctx.moveTo(sx + sw * 0.66, sy); ctx.ellipse(sx + sw * 0.06, sy, sw * 0.6, Math.max(0.8, sw * 0.13), 0, 0, TAU);
    }
    ctx.fill();
    let fires = 0; for (let i = 0; i < n; i++) if (BURN[list[i].kind]) fires++;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      const z = Math.max(bz(cam, p.x), 30);
      const k = cam.f / z;
      const sx = bsx(cam, p.y, z), sy = bsy(cam, z);
      const d = PROP[p.kind] || PROP.rock, bn = BURN[p.kind] && ART.flame && fires-- <= 6 && d[1] * k > 7 ? BURN[p.kind] : null;
      if (sx + d[0] * k < -cam.overscan - 20 || sx - d[0] * k > cam.W + cam.overscan + 20) continue;
      const hpx = d[1] * k;
      const a = ((p.idx >> 1) & 1 ? smooth01((PP.zOdd - z) / 400) : smooth01((PP.zFar - z) / PP.fadeZ)) * (1 - smooth01((hpx - 1.2 * H) / (0.4 * H)));
      if (a <= 0.004) continue;
      // the bucket with hysteresis: keep it while the need stays within 0.7x..1.3x of it
      const need = k * dpr;
      const sl = propSlot(p.idx);
      let li;
      if (ring.idx[sl] === p.idx) {
        li = ring.b[sl];
        const b = PBL[li];
        if (need > b * 1.3 || need < b * 0.7) { const l2 = pickLadder(PBL, need); if (l2 !== li) { li = l2; PP.changes++; } }
      } else li = pickLadder(PBL, need);
      ring.idx[sl] = p.idx; ring.b[sl] = li;
      const e = cPropL(bn ? BARE[p.kind] : p.kind, key, B, li);
      if (e.canvas) {
        ctx.globalAlpha = ga * a;
        if (p.kind === 'kelp' && hpx > 14) { ctx.save(); ctx.transform(1, 0, Math.sin(PP.t * 1.6 + p.idx) * 0.1, 1, sx, sy); lay(ctx, e, -e.ax * k, -e.ay * k, e.w * k, e.h * k); ctx.restore(); }   // rooted, it leans with the current
        else lay(ctx, e, sx - e.ax * k, sy - e.ay * k, e.w * k, e.h * k);
        if (bn) ART.flame(ctx, sx, sy + bn[0] * k, bn[1] * k, (p.idx & 15) * 0.37, PP.t, burnPal(p.kind, B), bn[2], 0.05 * Math.sin(PP.t * 1.7 + p.idx));   // B9
      }
      if (PP.pn < 192) {
        const q = PP.probe[PP.pn] || (PP.probe[PP.pn] = { key: '', idx: 0, alpha: 0, h: 0, b: 0, sy: 0, gy: 0 });
        q.key = key; q.idx = p.idx; q.alpha = ga * a; q.h = hpx; q.b = PBL[li]; q.sy = sy; q.gy = cam.horizonY + cam.height * cam.f / z;
        PP.pn++;
      }
    }
    ctx.globalAlpha = ga;
  }
  // PLAYTEST1 §4.2: each biome's prop kinds x the 4 prop buckets built ahead of time, one sprite per >= 8 ms
  const PW = { q: [], done: Object.create(null), lastT: 0 };
  function queuePropWarm(key) {
    if (!key || PW.done[key]) return;
    PW.done[key] = 1;
    const B = CB[key];
    if (!B) return;
    const seen = Object.create(null);
    for (const kind of B.props) {
      if (seen[kind]) continue;
      seen[kind] = 1;
      for (let li = 0; li < PBL.length; li++) { PW.q.push([key, kind, li]); if (BARE[kind]) PW.q.push([key, BARE[kind], li]); }
    }
  }
  function runPropWarm() {
    if (!PW.q.length) return;
    const t = now();
    if (t - PW.lastT < 8) return;
    PW.lastT = t;
    const j = PW.q.shift();
    try { cPropL(j[1], j[0], CB[j[0]], j[2]); } catch (e) { /* built lazily later */ }
  }
  function drawRails(ctx, cam, scrollX, xNear, xFar, a) {
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
    const ink = ct().ink;
    for (const y of [294, 516]) {
      const tops = [];
      for (let k = Math.floor((xNear + scrollX) / 64); k * 64 - scrollX < xFar; k++) {
        const x = k * 64 - scrollX;
        if (x < xNear) continue;
        const z = bz(cam, x), kk = cam.f / z;
        if (kk * 4 < 0.4) break;
        const sx = bsx(cam, y, z), sy = bsy(cam, z), top = cam.horizonY + (cam.height - 30) * kk;
        tops.push([sx, top, kk]);
        ctx.fillStyle = ink; ctx.fillRect(sx - 3.2 * kk, top - kk, 6.4 * kk, sy - top + kk);
        ctx.fillStyle = '#E0A63A'; ctx.fillRect(sx - 2 * kk, top, 4 * kk, sy - top);
      }
      // the sagging rope between post tops
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (let i = 0; i + 1 < tops.length; i++) {
          const p = tops[i], q2 = tops[i + 1];
          ctx.moveTo(p[0], p[1] + p[2] * 3); ctx.quadraticCurveTo((p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2 + p[2] * 8, q2[0], q2[1] + q2[2] * 3);
        }
        ctx.lineWidth = pass ? Math.max(1, (cam.kR || 1) * 1.2) : Math.max(2, (cam.kR || 1) * 2.8);
        ctx.strokeStyle = pass ? '#B8864A' : ink; ctx.lineCap = 'round'; ctx.stroke();
      }
    }
    ctx.globalAlpha = ga;
  }

  // ================================================================ PLAYTEST3 C3.6: the war-camp gate, the teaser, the story pictures
  // Gate units are world u with the foot of the gate's middle at (0, 0). The towers stand outside the kerbs (the road is 241 u wide
  // here); the doorway is 356 u wide. Above the doors a gap shows Mount Olympus. Four cached layers: vista, left door, right door, front.
  const GT = { half: 330, top: 372, dw: 178, dh: 178, lint: 274, lintH: 48 };
  function gateLayer(name, w, h, ax, ay, res, paint) {
    return cache('cb:gate:' + name, w, h, paint, { res, ax, ay, rk: 'cb', bk: name.indexOf(':') < 0 ? 'etna' : GATE_BIOME[name.split(':')[0]] || '' });
  }
  const GATE_BIOME = { hades_gate: 'house_of_hades', sea_gate: 'sea_throne', thunder_gate: 'thunder_throne' };
  // Mount Olympus as on the icon: sun and rays, the blue mountain, a green shoulder, the orange-roofed temple. (cx, y) = its foot line
  function olympus(c, cx, y, w, o) {
    o = o || NO;
    const h = w * 0.62, ty = y - h, r = w * 0.3, ow = CK.ow;
    if (o.sky !== false) { const g = c.createLinearGradient(0, ty - w * 0.4, 0, y); g.addColorStop(0, '#2FB4EE'); g.addColorStop(1, '#BDF0FF'); c.fillStyle = g; c.fillRect(cx - w * 1.2, ty - w, w * 2.4, h + w); }
    c.fillStyle = 'rgba(255,246,200,0.5)';
    if (o.rays !== false) for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.13; c.beginPath(); c.moveTo(cx, ty - w * 0.06); c.lineTo(cx + Math.cos(a) * w * 3.4, ty + Math.sin(a) * w * 3.4); c.lineTo(cx + Math.cos(a + 0.22) * w * 3.4, ty + Math.sin(a + 0.22) * w * 3.4); c.closePath(); c.fill(); }
    kC(c, cx, ty - w * 0.06, r, '#FFD23E', { sd: r * 0.12, hi: [cx - r * 0.4, ty - w * 0.06 - r * 0.45, r * 0.2, r * 0.13] });
    kP(c, [cx - w * 0.74, y + 8, cx - w * 0.44, y - h * 0.5, cx - w * 0.33, y - h * 0.43, cx - w * 0.17, y - h * 0.98, cx + w * 0.17, y - h * 0.98, cx + w * 0.3, y - h * 0.5, cx + w * 0.42, y - h * 0.58, cx + w * 0.74, y + 8], '#6F9BE0', { sd: w * 0.09 });
    c.fillStyle = '#FFFFFF'; c.beginPath(); poly(c, [cx - w * 0.165, y - h * 0.96, cx + w * 0.165, y - h * 0.96, cx + w * 0.235, y - h * 0.72, cx + w * 0.13, y - h * 0.8, cx + w * 0.03, y - h * 0.68, cx - w * 0.08, y - h * 0.82, cx - w * 0.21, y - h * 0.71]); c.fill();
    // the temple
    const b = w * 0.36, by = y - h * 0.95, ch = b * 0.4; CK.ow = ow * 0.75;
    kP(c, [cx - b * 0.56, by - b * 0.09, cx + b * 0.56, by - b * 0.09, cx + b * 0.56, by, cx - b * 0.56, by], '#FFF6E4', { sd: 1 });
    c.fillStyle = '#8A5A3C'; c.fillRect(cx - b * 0.44, by - b * 0.09 - ch, b * 0.88, ch);
    for (let i = 0; i < 4; i++) { const x = cx - b * 0.4 + b * 0.8 * i / 3; kP(c, [x - b * 0.06, by - b * 0.09 - ch, x + b * 0.06, by - b * 0.09 - ch, x + b * 0.06, by - b * 0.09, x - b * 0.06, by - b * 0.09], '#FFF6E4', { sd: b * 0.02 }); }
    kP(c, [cx - b * 0.62, by - b * 0.09 - ch, cx, by - b * 0.46 - ch, cx + b * 0.62, by - b * 0.09 - ch], '#F2762E', { sd: b * 0.05 });
    CK.ow = ow;
  }
  function paintGateVista(c) {
    CK.ow = 2.6;
    c.save(); c.beginPath(); c.rect(-GT.dw - 4, -GT.lint - 4, GT.dw * 2 + 8, GT.lint + 6); c.clip();
    olympus(c, 0, -112, 152);
    // the hills below it and the road running on up to the mountain
    kB(c, [-230, 10, -200, -104, -110, -138, -30, -112, 40, -122, 130, -140, 210, -100, 230, 10], '#62B84E', { sd: 8 });
    kP(c, [-120, 6, -24, -96, 6, -112, -10, -120, 2, -120, 22, -110, 14, -92, 120, 6], '#E9B872', { sd: 5 });
    c.restore();
  }
  function paintGateDoor(c, sd) {   // one leaf, hinge at x = 0, reaching GT.dw towards sd
    const w = GT.dw + 1, h = GT.dh, X = (v) => v * sd; CK.ow = 4;
    kP(c, [X(0), -h, X(w), -h, X(w), 0, X(0), 0], '#7A4A2A', { sd: 6 });
    c.fillStyle = '#653B20'; for (let i = 1; i < 6; i += 2) c.fillRect(Math.min(X(i * w / 6), X((i + 1) * w / 6)), -h + 3, w / 6, h - 6);
    for (let i = 1; i < 6; i++) kLine(c, [X(i * w / 6), -h + 4, X(i * w / 6), -3], 2.4);
    for (const y of [-h + 22, -h * 0.5, -26]) {
      kP(c, [X(2), y - 9, X(w - 3), y - 9, X(w - 3), y + 9, X(2), y + 9], '#4C4658', { sd: 3 });
      for (let i = 0; i < 6; i++) { c.fillStyle = '#A9A2BC'; c.beginPath(); circ(c, X(16 + i * (w - 32) / 5), y - 1, 3.4); c.fill(); }
    }
    kC(c, X(w - 22), -h * 0.5 + 24, 12, '#B8862E', { sd: 2 }); kC(c, X(w - 22), -h * 0.5 + 24, 5.4, '#4A2C18', { sd: 0 });
  }
  function boarHelm(c, x, y, s) {   // a bronze helmet with boar tusks and a red crest, front view
    c.save(); c.translate(x, y); c.scale(s, s); const ow = CK.ow; CK.ow = 3.2;
    kB(c, [-9, -44, -30, -76, 0, -92, 30, -76, 9, -44], '#D4222E', { sd: 5 });
    kB(c, [-32, 2, -34, -30, -20, -50, 0, -56, 20, -50, 34, -30, 32, 2, 22, 22, 12, 24, 8, -4, -8, -4, -12, 24, -22, 22], '#C9862B', { sd: 6, hi: [-16, -36, 4, 9] });
    c.fillStyle = ct().ink; for (const d of [-1, 1]) { c.beginPath(); poly(c, [d * 5, -14, d * 24, -22, d * 22, -8, d * 7, -5]); c.fill(); c.fillStyle = '#FF5A2E'; c.beginPath(); ell(c, d * 14, -13, 3.6, 2.6); c.fill(); c.fillStyle = ct().ink; }
    kP(c, [-3.4, -20, 3.4, -20, 2.4, 6, -2.4, 6], '#E0A84A', { sd: 1 });
    for (const d of [-1, 1]) kP(c, [d * 14, 12, d * 34, 14, d * 46, -4, d * 47, -24, d * 53, -4, d * 40, 25, d * 16, 25], '#FFF3D6', { sd: 3 });
    CK.ow = ow; c.restore();
  }
  function paintGateFront(c) {
    CK.ow = 4.4;
    const H = GT.half, T = GT.top;
    c.fillStyle = 'rgba(26,16,32,0.36)'; for (const d of [-1, 1]) { c.beginPath(); ell(c, d * 256, 2, 96, 13); c.fill(); }
    for (const d of [-1, 1]) {
      const a = d * GT.dw, b = d * H, X = (u) => a + (b - a) * u;
      // the tower, its courses, the arrow slit and the battlements
      kP(c, [X(-0.02), -T + 40, X(1.02), -T + 40, X(1.06), 0, X(-0.04), 0], '#8E8290', { sd: d > 0 ? 12 : 9 });
      c.fillStyle = '#766A7A';
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) if (hash(i * 7 + j * 3 + d) > 0.52) { const u = 0.07 + j * 0.31 + (i & 1 ? 0.08 : 0), yy = -T + 62 + i * 34; c.fillRect(Math.min(X(u), X(u + 0.2)), yy, Math.abs(b - a) * 0.2, 13); }
      kP(c, [X(0.43), -196, X(0.57), -196, X(0.57), -148, X(0.43), -148], '#2A1E2E', { sd: 0 });
      kP(c, [X(-0.1), -T + 26, X(1.1), -T + 26, X(1.1), -T + 46, X(-0.1), -T + 46], '#A79AA8', { sd: 4 });
      for (let i = 0; i < 4; i++) kP(c, [X(-0.1 + i * 0.32), -T, X(0.14 + i * 0.32), -T, X(0.14 + i * 0.32), -T + 27, X(-0.1 + i * 0.32), -T + 27], '#A79AA8', { sd: 4 });
      kP(c, [X(-0.12), -22, X(1.12), -22, X(1.16), 0, X(-0.14), 0], '#6C6070', { sd: 4 });
      // a long red banner with a spear on the tower
      const m = X(0.5), k = 34;
      kLine(c, [m - k - 6, -T + 66, m + k + 6, -T + 66], 9); kP(c, [m - k - 6, -T + 64, m + k + 6, -T + 64, m + k + 6, -T + 69, m - k - 6, -T + 69], '#C9862B', { sd: 0, ink: 0 });
      kP(c, [m - k, -T + 70, m + k, -T + 70, m + k, -T + 156, m, -T + 176, m - k, -T + 156], '#D4222E', { sd: 6 });
      kLine(c, [m, -T + 82, m, -T + 158], 8); c.fillStyle = '#FFD98A'; c.fillRect(m - 2, -T + 96, 4, 60);
      kP(c, [m, -T + 76, m + 10, -T + 96, m, -T + 104, m - 10, -T + 96], '#FFD98A', { sd: 2 });
    }
    // the timber lintel over the doorway, carried by two corner braces, a helmet on it
    const y0 = -GT.lint - GT.lintH;
    for (const d of [-1, 1]) kP(c, [d * GT.dw, -GT.lint + 44, d * GT.dw, -GT.lint, d * (GT.dw - 46), -GT.lint], '#5A3620', { sd: 3 });
    kP(c, [-GT.dw - 22, y0, GT.dw + 22, y0, GT.dw + 22, -GT.lint, -GT.dw - 22, -GT.lint], '#6A3F24', { sd: 9 });
    for (const y of [y0 + 17, y0 + 34]) kLine(c, [-GT.dw - 18, y, GT.dw + 18, y], 1.8);
    for (const d of [-1, 1]) { kP(c, [d * 108 - 9, y0 - 3, d * 108 + 9, y0 - 3, d * 108 + 9, -GT.lint + 3, d * 108 - 9, -GT.lint + 3], '#4C4658', { sd: 3 }); kP(c, [d * 62, y0, d * 74, y0 - 34, d * 86, y0], '#4A2C18', { sd: 2 }); kP(c, [d * 128, y0, d * 140, y0 - 34, d * 152, y0], '#4A2C18', { sd: 2 }); }
    boarHelm(c, 0, -GT.lint - 26, 0.9);
  }
  // WORLDS D.1: the gates of the other three worlds, on the same plan (GT): towers outside the kerbs, two leaves, a gap over the doors
  function gateTowers(c, col, cap, base, body) {   // body(X, d, m): what stands on each tower; X(u) runs from the doorway (0) to the outer edge (1)
    const T = GT.top;
    c.fillStyle = 'rgba(26,16,32,0.36)'; for (const d of [-1, 1]) { c.beginPath(); ell(c, d * 256, 2, 96, 13); c.fill(); }
    for (const d of [-1, 1]) {
      const X = (u) => d * (GT.dw + (GT.half - GT.dw) * u);
      kP(c, [X(-0.02), -T + 40, X(1.02), -T + 40, X(1.05), 0, X(-0.03), 0], col, { sd: d > 0 ? 12 : 9 });
      body(X, d, X(0.5));
      kP(c, [X(-0.12), -22, X(1.12), -22, X(1.16), 0, X(-0.14), 0], base, { sd: 4 });
      kP(c, [X(-0.1), -T + 24, X(1.1), -T + 24, X(1.1), -T + 46, X(-0.1), -T + 46], cap, { sd: 4 });
    }
  }
  function gateLeaf(c, sd, col, dark, band, stud) {
    const w = GT.dw + 1, h = GT.dh, X = (v) => v * sd; CK.ow = 4;
    kP(c, [X(0), -h, X(w), -h, X(w), 0, X(0), 0], col, { sd: 6 });
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) kP(c, [X(16 + i * 78), -h + 26 + j * 78, X(84 + i * 78), -h + 26 + j * 78, X(84 + i * 78), -h + 88 + j * 78, X(16 + i * 78), -h + 88 + j * 78], dark, { sd: 0, ink: 2.6 });
    for (const y of [-h + 12, -h * 0.5, -10]) { kP(c, [X(2), y - 6, X(w - 3), y - 6, X(w - 3), y + 6, X(2), y + 6], band, { sd: 2, ink: 2.6 }); c.fillStyle = stud; c.beginPath(); for (let i = 0; i < 6; i++) circ(c, X(14 + i * (w - 28) / 5), y, 2.6); c.fill(); }
    return X;
  }
  function skull(c, x, y, r, col) { kC(c, x, y, r, col, { sd: r * 0.2, hi: [x - r * 0.4, y - r * 0.45, r * 0.2, r * 0.14] }); kP(c, [x - r * 0.52, y + r * 0.66, x + r * 0.52, y + r * 0.66, x + r * 0.4, y + r * 1.35, x - r * 0.4, y + r * 1.35], col, { sd: 0 }); c.fillStyle = ct().ink; c.beginPath(); ell(c, x - r * 0.4, y + r * 0.1, r * 0.27, r * 0.32); ell(c, x + r * 0.4, y + r * 0.1, r * 0.27, r * 0.32); poly(c, [x, y + r * 0.36, x - r * 0.12, y + r * 0.6, x + r * 0.12, y + r * 0.6]); c.fill(); }
  const gateGap = (c, f) => { CK.ow = 2.6; c.save(); c.beginPath(); c.rect(-GT.dw - 4, -GT.lint - 4, GT.dw * 2 + 8, GT.lint + 6); c.clip(); f(); c.restore(); };
  const skyFill = (c, a, b) => { const g = c.createLinearGradient(0, -GT.lint, 0, 0); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(-190, -GT.lint - 4, 380, GT.lint + 8); };
  const GATES = {
    hades_gate: {
      torch: ['#5CF2A0', '#EFFFF0', '#3A3252', 206, -120], verge: ['soul_brazier', 'black_column', 'urn_grave', 'black_column', 'soul_brazier', 'bone_heap'],
      vista(c) { gateGap(c, () => { skyFill(c, '#1A1238', '#6A3FA8'); kP(c, [-190, 4, -190, -150, -140, -210, -96, -170, -50, -236, 0, -196, 44, -240, 92, -176, 140, -220, 190, -160, 190, 4], '#33246A', { sd: 8 }); for (const x of [-120, 0, 120]) kB(c, [x - 10, -186, x - 7, -206, x, -200, x + 3, -218, x + 9, -186], '#5CF2A0', { sd: 0, ink: 2 }); kP(c, [-120, 6, -14, -188, 14, -188, 120, 6], '#A9A0C4', { sd: 5 }); }); },
      door(c, sd) { const X = gateLeaf(c, sd, '#B0752E', '#8A5620', '#6A3F1E', '#FFD98A'); for (const y of [-118, -40]) skull(c, X(89), y - 6, 13, '#E0A84A'); kC(c, X(GT.dw - 24), -GT.dh * 0.5 + 24, 12, '#E0A84A', { sd: 2 }); kC(c, X(GT.dw - 24), -GT.dh * 0.5 + 24, 5.4, '#5A3416', { sd: 0 }); },
      front(c) {
        CK.ow = 4.4;
        gateTowers(c, '#463C66', '#5E5286', '#352C52', (X, d, m) => {
          c.fillStyle = '#3A3158'; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) if (hash(i * 7 + j * 3 + d) > 0.55) { const u = 0.07 + j * 0.31 + (i & 1 ? 0.08 : 0); c.fillRect(Math.min(X(u), X(u + 0.2)), -GT.top + 62 + i * 34, 30, 13); }
          kP(c, [m - 26, -286, m, -312, m + 26, -286, m + 26, -190, m - 26, -190], '#241C44', { sd: 0 }); skull(c, m, -250, 19, '#E9DFC8');
          kP(c, [X(-0.1), -GT.top + 24, X(0.12), -GT.top - 34, X(0.3), -GT.top + 24], '#463C66', { sd: 4 }); kP(c, [X(0.36), -GT.top + 24, X(0.56), -GT.top - 14, X(0.72), -GT.top + 24], '#463C66', { sd: 4 }); kP(c, [X(0.78), -GT.top + 24, X(0.96), -GT.top - 34, X(1.1), -GT.top + 24], '#463C66', { sd: 4 });
        });
        const y0 = -GT.lint - GT.lintH;
        kP(c, [-GT.dw - 22, y0, GT.dw + 22, y0, GT.dw + 22, -GT.lint, -GT.dw - 22, -GT.lint], '#5E5286', { sd: 9 });
        for (const d of [-1, 1]) { kP(c, [d * GT.dw, -GT.lint + 40, d * GT.dw, -GT.lint, d * (GT.dw - 40), -GT.lint], '#463C66', { sd: 3 }); for (const x of [70, 108, 146]) kP(c, [d * x - 9, y0 + 14, d * x + 9, y0 + 14, d * x, y0 + 36], '#C9A24A', { sd: 1, ink: 2.6 }); }
        kP(c, [-44, y0 - 26, 44, y0 - 26, 30, -GT.lint + 14, -30, -GT.lint + 14], '#463C66', { sd: 6 }); skull(c, 0, -GT.lint - 36, 25, '#E9DFC8');
        c.fillStyle = '#5CF2A0'; c.beginPath(); for (const d of [-1, 1]) circ(c, d * 10, -GT.lint - 33, 3.6); c.fill();
      },
    },
    sea_gate: {
      torch: null, verge: ['shell_lamp', 'coral', 'anchor', 'shell_lamp', 'coral'],
      vista(c) { gateGap(c, () => { skyFill(c, '#0E4C8A', '#58C8D8'); for (let i = 0; i < 3; i++) kB(c, [-230, 20, -210, -190 + i * 40, -120, -206 + i * 40, -40, -184 + i * 40, 40, -208 + i * 40, 130, -186 + i * 40, 220, -200 + i * 40, 230, 20], ['#1C78BE', '#1660A0', '#104A82'][i], { sd: 0, ink: 2 }); kP(c, [-120, 6, -16, -140, 16, -140, 120, 6], '#E8DCC0', { sd: 5 }); }); },
      door(c, sd) {
        const w = GT.dw + 1, h = GT.dh, X = (v) => v * sd; CK.ow = 4;
        kP(c, [X(0), -h, X(w), -h, X(w), 0, X(0), 0], '#A8683A', { sd: 6 });
        for (let i = 0; i < 6; i++) { const y = -h + i * h / 6; if (i & 1) { c.fillStyle = '#935628'; c.fillRect(Math.min(X(3), X(w - 3)), y, w - 6, h / 6); } kLine(c, [X(3), y, X(w - 3), y], 2.4); }   // ship's planks, clinker laid
        for (const x of [34, 138]) kP(c, [X(x - 8), -h + 3, X(x + 8), -h + 3, X(x + 8), -3, X(x - 8), -3], '#7A4426', { sd: 2, ink: 3 });
        kC(c, X(88), -h * 0.55, 25, '#7FD8C8', { sd: 4 }); kC(c, X(88), -h * 0.55, 15, '#1F5F7A', { sd: 0, ink: 3 }); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); ell(c, X(88) - 5, -h * 0.55 - 6, 5, 3); c.fill();
      },
      front(c) {
        CK.ow = 4.4; const MA = '#EDE6DE';
        gateTowers(c, MA, '#FFC83D', '#C9C2CE', (X, d, m) => {   // water falls down an open channel in each tower
          kP(c, [m - 30, -300, m + 30, -300, m + 30, -20, m - 30, -20], '#1F5F9A', { sd: 0 }); c.fillStyle = '#58C8E8'; c.fillRect(m - 22, -297, 14, 275); c.fillRect(m + 4, -297, 9, 275); c.fillStyle = '#E8FFFB'; c.fillRect(m - 5, -297, 5, 275);
          for (const q of [-24, -8, 9, 25]) kC(c, m + q, -26, 11, '#FFFFFF', { sd: 0, ink: 2.6 });
          kC(c, m, -GT.top + 12, 22, '#FFB4A0', { sd: 4 }); kC(c, m, -GT.top + 10, 9, '#FFF6E4', { sd: 2 });
        });
        // a marble sea-horse against each inner corner, looking in
        for (const d of [-1, 1]) {
          const x = d * 172, y = -GT.lint + 70;
          kT(c, [x, y - 34, x + d * 9, y, x - d * 2, y + 36, x - d * 20, y + 44, x - d * 20, y + 28], [15, 17, 11, 7, 4], '#FFF8F0', { sd: 5 }); for (let i = 0; i < 4; i++) kP(c, [x + d * 12, y - 30 + i * 14, x + d * 28, y - 32 + i * 14, x + d * 15, y - 19 + i * 14], '#FF9E7A', { sd: 0, ink: 2.6 });
          kB(c, [x + d * 14, y - 50, x + d * 4, y - 68, x - d * 14, y - 60, x - d * 38, y - 46, x - d * 36, y - 36, x - d * 12, y - 36], '#FFF8F0', { sd: 4 }); c.fillStyle = ct().ink; c.beginPath(); circ(c, x - d * 9, y - 52, 3.6); c.fill();
        }
        // the shell arch: a scallop over the lintel
        const y0 = -GT.lint - 30; c.save(); c.translate(0, y0);
        cel(c, (q) => { q.moveTo(-GT.dw - 18, 0); for (let i = 0; i < 9; i++) { const a = Math.PI * (1 - (i + 1) / 9), am = Math.PI * (1 - (i + 0.5) / 9); q.quadraticCurveTo(Math.cos(am) * 226, -Math.sin(am) * 102, Math.cos(a) * 196, -Math.sin(a) * 78); } q.closePath(); }, '#FF9E7A', { sd: 8 });
        for (let i = 1; i < 9; i++) { const a = Math.PI * (1 - i / 9); kLine(c, [Math.cos(a) * 24, -4, Math.cos(a) * 178, -Math.sin(a) * 70], 3); } c.restore();
        kP(c, [-GT.dw - 22, y0 - 4, GT.dw + 22, y0 - 4, GT.dw + 22, -GT.lint, -GT.dw - 22, -GT.lint], '#FFF8F0', { sd: 7 }); for (let i = -4; i <= 4; i++) kC(c, i * 40, -GT.lint - 16, 7, '#FFC83D', { sd: 1.4, ink: 2.6 });
        kC(c, 0, y0 - 18, 21, '#FFFDF4', { sd: 5, hi: [-7, y0 - 25, 5, 3.4] });
      },
    },
    thunder_gate: {
      torch: ['#FF9A3A', '#FFF0A0', '#C98A3A', 206, -96], verge: ['gold_brazier', 'marble_column', 'eagle_perch', 'marble_column', 'gold_brazier'],
      vista(c) { gateGap(c, () => { skyFill(c, '#3A3A80', '#FFD98A'); c.fillStyle = 'rgba(255,246,200,0.6)'; for (let i = 0; i < 10; i++) { const a = i * TAU / 10; c.beginPath(); poly(c, [0, -196, Math.cos(a) * 340, -196 + Math.sin(a) * 340, Math.cos(a + 0.26) * 340, -196 + Math.sin(a + 0.26) * 340]); c.fill(); } kC(c, 0, -204, 30, '#FFE27A', { sd: 0 }); for (const d of [-1, 1]) kB(c, [d * 40, -150, d * 70, -196, d * 110, -184, d * 150, -214, d * 230, -170, d * 220, 10, d * 50, 0], '#FFFFFF', { sd: 6 }); for (let i = 0; i < 5; i++) kP(c, [-50 - i * 16, -170 + i * 22, 50 + i * 16, -170 + i * 22, 58 + i * 16, -148 + i * 22, -58 - i * 16, -148 + i * 22], '#F0E4C4', { sd: 3 }); }); },
      door(c, sd) { const X = gateLeaf(c, sd, '#FFC83D', '#E8A420', '#C98A3A', '#FFF6C8'); const x = GT.dw - 28, y = -GT.dh * 0.5; kP(c, [X(x + 5), y - 48, X(x - 17), y + 6, X(x - 2), y + 3, X(x - 9), y + 46, X(x + 17), y - 11, X(x + 2), y - 7], '#FFFFFF', { sd: 0 }); },
      front(c) {
        CK.ow = 4.4; const MA = '#FBF2E6';
        c.fillStyle = 'rgba(26,16,32,0.36)'; for (const d of [-1, 1]) { c.beginPath(); ell(c, d * 256, 2, 96, 13); c.fill(); }
        const T0 = -GT.lint - GT.lintH;
        for (const d of [-1, 1]) {
          kP(c, [d * GT.dw, T0 + 4, d * GT.half, T0 + 4, d * GT.half, 0, d * GT.dw, 0], '#6A5A9A', { sd: 0 });
          for (const x of [204, 298]) {   // two fluted columns a side
            kP(c, [d * (x - 24), -276, d * (x + 24), -276, d * (x + 27), -24, d * (x - 27), -24], MA, { sd: 8, shadow: '#D8C8D8' }); for (const q of [-10, 0, 10]) kLine(c, [d * x + q, -270, d * x + q, -30], 2.4);
            kP(c, [d * (x - 30), T0 + 26, d * (x + 30), T0 + 26, d * (x + 25), -274, d * (x - 25), -274], '#FFC83D', { sd: 4 });
          }
          kP(c, [d * (GT.dw - 8), -26, d * (GT.half + 6), -26, d * (GT.half + 14), 0, d * (GT.dw - 10), 0], '#E0D4E0', { sd: 4 });
        }
        kP(c, [-GT.half - 6, T0, GT.half + 6, T0, GT.half + 6, T0 + 28, -GT.half - 6, T0 + 28], MA, { sd: 6, shadow: '#D8C8D8' }); kP(c, [-GT.dw - 4, T0 + 26, GT.dw + 4, T0 + 26, GT.dw + 4, -GT.lint, -GT.dw - 4, -GT.lint], '#FFC83D', { sd: 5 });
        for (let i = -4; i <= 4; i++) kP(c, [i * 38 + 4, T0 + 28, i * 38 - 6, T0 + 38, i * 38 - 1, T0 + 38, i * 38 - 4, T0 + 46, i * 38 + 6, T0 + 35, i * 38 + 1, T0 + 35], '#FFFFFF', { sd: 0, ink: 1.8 });
        // the pediment and the gold eagle in it
        kP(c, [-GT.half - 18, T0, 0, T0 - 98, GT.half + 18, T0], MA, { sd: 0 }); kP(c, [-GT.half + 58, T0 - 9, 0, T0 - 82, GT.half - 58, T0 - 9], '#4A3A78', { sd: 0 });
        for (const d of [-1, 1]) kP(c, [d * 10, T0 - 50, d * 40, T0 - 46, d * 104, T0 - 26, d * 92, T0 - 14, d * 60, T0 - 16, d * 14, T0 - 18], '#FFC83D', { sd: 5 });
        kB(c, [-14, T0 - 10, -15, T0 - 34, 0, T0 - 52, 15, T0 - 34, 14, T0 - 10], '#FFC83D', { sd: 4 }); kC(c, 0, T0 - 57, 11, '#FFF3C0', { sd: 2 }); kP(c, [-4, T0 - 56, 4, T0 - 56, 0, T0 - 43], '#C98A3A', { sd: 0, ink: 2.4 });
      },
    },
  };
  const WARC = { vista: paintGateVista, door: paintGateDoor, front: paintGateFront, torch: ['#FF6A1E', '#FFE07A', '#4C4658', 206, -120] };
  const GATE = { t: -1e9, x: 0, k0: null };
  function drawFinalGate(ctx, id, o) {
    o = o || NO;
    camConsts();
    // the camp's verge props replace the biome's from here on (see drawProps)
    const D = Object.prototype.hasOwnProperty.call(GATES, id) ? GATES[id] : WARC, N = D === WARC ? '' : id + ':';   // unknown id = the war camp
    GATE.t = now(); GATE.dist = +o.dist || 0; GATE.verge = D.verge || CAMP;
    const sx = +o.sx || 0, sy = +o.sy || 0, k = +o.k > 0 ? +o.k : 1, t = +o.t || 0;
    const res = clamp(resBucket(pxScale(ctx) * k, 2), 0.5, 2), open = clamp(+o.open01 || 0, 0, 1), por = clamp(+o.portal01 || 0, 0, 1), fl = clamp(+o.flicker01 || 0, 0, 1), ga = ctx.globalAlpha;
    ctx.save(); ctx.translate(sx, sy); ctx.scale(k, k);
    // far off it comes out of the haze
    const far = GATE.dist > 1500 ? smooth01((2500 - GATE.dist) / 800) : 1; if (far <= 0.01) { ctx.restore(); return; }
    ctx.globalAlpha = ga * far;
    const put = (e) => { if (e && e.canvas) ctx.drawImage(e.canvas, -e.ax, -e.ay, e.w, e.h); };
    put(gateLayer(N + 'vista', 372, 292, 186, 284, res, D.vista));
    if (por > 0) {
      // the light behind the opening doors: dark sky first, so the spiral burns
      ctx.fillStyle = rgba('#1C1240', 0.75 * por * (1 - fl * 0.6)); ctx.fillRect(-GT.dw, -GT.lint, GT.dw * 2, GT.lint);
      const P = o.portal || NO;
      if (G.ART.drawPortal) { ctx.save(); ctx.beginPath(); ctx.rect(-GT.dw, -GT.lint, GT.dw * 2, GT.lint + 8); ctx.clip(); G.ART.drawPortal(ctx, 0, 0, 236, 252, t, { a: por, flicker: fl, color: P.color, color2: P.color2 }); ctx.restore(); ctx.globalAlpha = ga * far; }
    }
    // the leaves turn on their hinges away from the camera: narrower, and their free edge rises a little
    const cs = Math.max(0.13, Math.cos(open * 1.44)), rise = Math.sin(open * 1.44) * 0.1;
    for (const d of [-1, 1]) {
      const e = gateLayer(N + (d < 0 ? 'doorL' : 'doorR'), 200, 214, d < 0 ? 8 : 192, 205, res, (c) => D.door(c, -d));
      ctx.save(); ctx.beginPath(); ctx.rect(-GT.dw, -GT.lint, GT.dw * 2, GT.lint + 10); ctx.clip();
      ctx.transform(cs, d * rise, 0, 1, d * GT.dw, 0); put(e);
      if (open > 0.02) { ctx.fillStyle = rgba('#1A1020', 0.4 * open); ctx.fillRect(d < 0 ? 0 : -GT.dw, -GT.dh, GT.dw, GT.dh); }
      ctx.restore();
    }
    // the light falls out onto the road
    if (por > 0 && fl < 1) { const a = por * (1 - fl), g = ctx.createLinearGradient(0, 0, 0, 64), c1 = (o.portal && o.portal.color) || TEAL; g.addColorStop(0, rgba(c1, 0.55 * a)); g.addColorStop(1, rgba(c1, 0)); ctx.fillStyle = g; ctx.beginPath(); poly(ctx, [-150, 0, 150, 0, 205, 64, -205, 64]); ctx.fill(); }
    put(gateLayer(N + 'front', 720, 440, 360, 426, res, D.front));
    // two torches on the towers' inner corners
    if (D.torch) for (const d of [-1, 1]) {
      const x = d * D.torch[3], y = D.torch[4], f = Math.sin(t * 11 + d) * 3;
      ctx.lineJoin = 'round'; ctx.strokeStyle = ct().ink; ctx.lineWidth = 4;
      ctx.fillStyle = D.torch[2]; ctx.beginPath(); poly(ctx, [x - 9, y, x + 9, y, x + 4, y + 26, x - 4, y + 26]); ctx.stroke(); ctx.fill();
      if (ART.flame) ART.flame(ctx, x, y + 2, 38, d > 0 ? 0.4 : 1.7, t, D.torch[0] === '#5CF2A0' ? 'green' : 'fire', 2, 0.05 * Math.sin(t * 1.9 + d));   // B9: the same live flame as in the braziers
      else for (const q of [[1, D.torch[0], 1], [0.55, D.torch[1], 0]]) { ctx.beginPath(); ctx.moveTo(x - 10 * q[0], y); ctx.quadraticCurveTo(x - 13 * q[0], y - 15 * q[0], x + f * 0.8, y - (32 + f) * q[0]); ctx.quadraticCurveTo(x + 14 * q[0], y - 14 * q[0], x + 10 * q[0], y); ctx.closePath(); if (q[2]) ctx.stroke(); ctx.fillStyle = q[1]; ctx.fill(); }
    }
    ctx.restore();
  }
  // the camp's four verge props, each on its own ground (contact shadows come from drawProps)
  Object.assign(PROP, { palisade: [128, 84], spear_banner: [50, 168], camp_brazier: [48, 66], shield_stack: [78, 52] });
  const CAMP = ['palisade', 'spear_banner', 'palisade', 'camp_brazier', 'palisade', 'shield_stack', 'spear_banner'];
  function drawCampProp(c, kind) {
    CK.ow = 3.4;
    if (kind === 'palisade') {
      for (let i = 0; i < 6; i++) { const x = -52 + i * 21, h = 70 + hash(i * 3 + 2) * 13; kP(c, [x - 11, 0, x - 11, -h + 15, x, -h, x + 11, -h + 15, x + 11, 0], i & 1 ? '#8A5A34' : '#7A4C2A', { sd: 4 }); }
      for (const y of [-22, -50]) kP(c, [-64, y - 5, 64, y - 5, 64, y + 5, -64, y + 5], '#C9A063', { sd: 2 });
      kB(c, [-66, 2, -58, -9, -30, -6, 0, -10, 32, -6, 60, -9, 66, 2], '#4A3C40', { sd: 2 });
    } else if (kind === 'spear_banner') {
      kP(c, [-3.4, -140, 3.4, -140, 4, 0, -4, 0], '#8A5A34', { sd: 1.5 });
      kP(c, [0, -168, 9, -148, 0, -138, -9, -148], '#D8DCE8', { sd: 3 });
      kP(c, [-23, -132, 23, -132, 23, -126, -23, -126], '#C9862B', { sd: 1 });
      kP(c, [-20, -126, 20, -126, 20, -66, 8, -76, 0, -62, -8, -76, -20, -66], '#D4222E', { sd: 4 });
      c.fillStyle = '#FFD98A'; c.fillRect(-1.8, -110, 3.6, 30); c.beginPath(); poly(c, [0, -122, 6, -110, 0, -104, -6, -110]); c.fill();
      kB(c, [-15, 2, -11, -10, 0, -13, 12, -9, 16, 2], '#6C6070', { sd: 3 });
    } else if (kind === 'camp_brazier') {
      for (const q of [[-15, -26, -20, 0], [15, -26, 20, 0], [0, -26, 0, 1]]) kL(c, q[0] * 0.8, q[1], q[2], q[3], 3, 2.6, '#4C4658', { sd: 0 });
      kB(c, [-22, -38, 22, -38, 16, -23, -16, -23], '#4C4658', { sd: 4 });
      if (NOFIRE) coals(c, -38, 15); else { kB(c, [-16, -38, -12, -52, -4, -46, 2, -66, 9, -48, 14, -54, 16, -38], '#FF6A1E', { sd: 0 }); kB(c, [-8, -38, -3, -48, 2, -54, 7, -44, 8, -38], '#FFE07A', { sd: 0, ink: 0 }); }
    } else {
      kC(c, 20, -25, 24, '#8A2028', { sd: 5 }); kC(c, 20, -25, 8, '#C9862B', { sd: 2 });
      kC(c, -14, -22, 21, '#C9862B', { sd: 5, hi: [-22, -31, 4, 3] }); kC(c, -14, -22, 13, '#D4222E', { sd: 3 }); kC(c, -14, -22, 5, '#FFD98A', { sd: 1 });
      kB(c, [-34, 2, -20, -5, 10, -4, 40, -5, 44, 2], '#4A3C40', { sd: 1 });
    }
  }
  // C2: a closed gate with the next world's light behind it, for the results screen. (0, 0) to (w, h)
  function drawTeaser(ctx, worldId, w, h, t, o) {
    t = +t || 0;
    const W = (G.DATA && G.DATA.WORLDS) || NO, L = Array.isArray(W) ? W : Object.keys(W).map((q) => Object.assign({ id: q }, W[q])), D = L.find((q) => q && q.id === worldId) || NO, P = D.portal || NO;
    const id = String(worldId || ''), c1 = P.color || TEAL, c2 = P.color2 || '#7B3FF2';
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    const sky = /ocean|sea/.test(id) ? ['#0E4C8A', '#2FB4EE'] : /olymp/.test(id) ? ['#2FB4EE', '#FFF0B0'] : ['#20144A', '#5A3A9A'], g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const k = Math.min(w / 420, h / 330), cx = w / 2, gy = h * 0.9;
    ctx.translate(cx, gy); ctx.scale(k, k); ctx.lineJoin = 'round';
    const X = w / 2 / k + 4, ow = CK.ow;
    CK.ow = 4;
    if (/ocean|sea/.test(id)) { for (let i = 0; i < 3; i++) { ctx.fillStyle = ['#1C78BE', '#1660A0', '#104A82'][i]; ctx.beginPath(); ctx.moveTo(-X, 60); for (let x = -X; x <= X; x += 12) ctx.lineTo(x, -70 + i * 30 + Math.sin(x * 0.045 + i * 2 + t * (1 + i * 0.3)) * 9); ctx.lineTo(X, 60); ctx.closePath(); ctx.fill(); } } else if (/olymp/.test(id)) olympus(ctx, 0, 6, 330, { sky: false });
    else { for (let i = 0; i < 9; i++) { const x = -X + (i + 0.5) * X * 2 / 9, d = 50 + 60 * hash(i + 3); kP(ctx, [x - 22, -h / k, x + 22, -h / k, x, -h / k * 0.98 + d], '#33246A', { sd: 5 }); } }
    if (G.ART.drawPortal) G.ART.drawPortal(ctx, 0, 0, 150, 200, t, { a: 1, color: c1, color2: c2 });
    kB(ctx, [-X - 20, 70, -X - 20, -4, -90, -10, 0, -3, 90, -10, X + 20, -4, X + 20, 70], /ocean|sea/.test(id) ? '#E9C98A' : /olymp/.test(id) ? '#62B84E' : '#3C2C66', { sd: 5 });
    // the shut arch: two pillars, a lintel, a chain and a lock
    for (const d of [-1, 1]) { kP(ctx, [d * 84, -196, d * 122, -196, d * 126, 2, d * 80, 2], '#9A90B4', { sd: 6 }); kP(ctx, [d * 76, -210, d * 130, -210, d * 130, -194, d * 76, -194], '#B8AED0', { sd: 3 }); }
    kP(ctx, [-140, -244, 140, -244, 130, -209, -130, -209], '#B8AED0', { sd: 6 });
    if (!(o && o.open)) {
    for (const q of [[-86, -170, 86, -62], [86, -170, -86, -62]]) for (let i = 0; i <= 9; i++) { const x = lerp(q[0], q[2], i / 9), y = lerp(q[1], q[3], i / 9) + Math.sin(i / 9 * Math.PI) * 9; ctx.beginPath(); ctx.ellipse(x, y, 10, 6, Math.atan2(q[3] - q[1], q[2] - q[0]) * (i & 1 ? 1 : 0.7), 0, TAU); ctx.strokeStyle = ct().ink; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = '#C9862B'; ctx.lineWidth = 3.6; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, -124, 17, Math.PI, TAU); ctx.strokeStyle = ct().ink; ctx.lineWidth = 13; ctx.stroke(); ctx.strokeStyle = '#D8DCE8'; ctx.lineWidth = 6.4; ctx.stroke();
    kB(ctx, [-26, -124, 26, -124, 28, -84, 0, -78, -28, -84], '#FFC83D', { sd: 6, hi: [-13, -114, 5, 3] }); kC(ctx, 0, -106, 5.4, ct().ink, { sd: 0, ink: 0 }); kP(ctx, [-2.6, -104, 2.6, -104, 4, -91, -4, -91], ct().ink, { sd: 0, ink: 0 });
    }
    if (/olymp/.test(id)) kP(ctx, [5, -243, -14, -222, -2, -223, -8, -208, 14, -231, 2, -230], '#FFC83D', { sd: 0, ink: 3 }); else if (/ocean|sea/.test(id)) kC(ctx, 0, -227, 12, '#7FD8C8', { sd: 3 }); else skull(ctx, 0, -232, 14, '#E9DFC8');
    CK.ow = ow; ctx.restore();
  }
  // C7: the story pictures: drawStory(ctx, key, w, h, t) for 'gates_burst', 'stolen_shears', 'heroes_in_thrall', 'alkaios_runs'; false = unknown key
  const STORYK = { gates_burst: 1, stolen_shears: 2, heroes_in_thrall: 3, alkaios_runs: 4 };
  // o.runnerId: who won, for the ending's panels
  function drawStory(ctx, key, w, h, t, o) {
    if (WSTORY[key]) { drawWorldStory(ctx, WSTORY[key], w, h, +t || 0.35, o || NO); return true; }
    const n = STORYK[key]; if (!n) return false;
    t = +t || 0.35;
    const k = Math.max(w / 480, h / 300), W = w / k, H = h / k, cx = W / 2, hz = H * 0.5, ow = CK.ow, A = G.ART;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const camp = n === 4, g = ctx.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, camp ? '#FF6A3D' : '#2FB4EE'); g.addColorStop(1, camp ? '#FFC06B' : '#BDF0FF'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, hz + 4);
    CK.ow = 3;
    if (!camp) olympus(ctx, cx, hz + 6, 150, { sky: false });
    if (n === 1 && A.drawPortal) A.drawPortal(ctx, cx, hz - 78, 46, 60, t, { a: 1, color: '#FFF3B0', color2: '#FFC83D' });
    ctx.fillStyle = camp ? '#5A4A50' : '#62B84E'; ctx.fillRect(0, hz, W, H - hz); ctx.fillStyle = ct().ink; ctx.fillRect(0, hz - 1.5, W, 3);
    ctx.fillStyle = camp ? '#4E4046' : '#56A845'; for (let i = 0; i < 5; i++) ctx.fillRect(0, hz + 8 + i * i * 9, W, 4 + i * 5);
    const wide = n === 1 ? 210 : 290;
    kP(ctx, [cx - wide, H + 12, cx - 13, hz, cx + 13, hz, cx + wide, H + 12], camp ? '#A8988C' : '#E9B872', { sd: 0 });
    ctx.fillStyle = camp ? '#FFD2A0' : '#FFF4D6'; for (let i = 0; i < 4; i++) { const u0 = [0.1, 0.24, 0.46, 0.76][i], u1 = u0 + [0.06, 0.1, 0.15, 0.2][i], hh = H + 12 - hz; for (const d of [-0.34, 0.34]) { ctx.beginPath(); poly(ctx, [cx + d * wide * u0 - 5 * u0, hz + hh * u0, cx + d * wide * u0 + 5 * u0, hz + hh * u0, cx + d * wide * u1 + 5 * u1, hz + hh * u1, cx + d * wide * u1 - 5 * u1, hz + hh * u1]); ctx.fill(); } }
    if (camp) drawFinalGate(ctx, 'war_camp', { sx: cx, sy: hz + 22, k: 0.4, dist: 300, t });
    const run = (id, x, y, s, ph, o) => { if (!A.drawRunner) return; ctx.save(); ctx.fillStyle = 'rgba(26,16,32,0.28)'; ctx.beginPath(); ell(ctx, x, y, 17 * s, 4.4 * s); ctx.fill(); ctx.translate(x, y); ctx.scale(s, s); A.drawRunner(ctx, id, 0, 0, Object.assign({ view: 'back', anim: 'run', onFoot: true, t, runPhase: (ph + t * 1.6) % 1, speed: 220, facing: 1, depth: 1, alt: 0, alpha: 1, lean: 0 }, o || {})); ctx.restore(); };
    if (n === 1) { run('alkaios', cx, H - 26, 1.25, 0.2); }
    else if (n === 2) {   // shoulder to shoulder below Olympus
      const L = [['orpheus', -66, 28, 0.72], ['pandora', 0, 24, 0.72], ['circe', 66, 28, 0.72], ['atalanta', -138, 72, 1.12], ['penthesilea', -48, 78, 1.12], ['deianira', 48, 78, 1.12], ['medea', 138, 72, 1.12]];
      L.forEach((q, i) => run(q[0], cx + q[1], hz + q[2] + (H - hz) * (i < 3 ? 0.06 : 0.34), q[3], i * 0.17));
    } else if (n === 3) {   // Alkaios draws ahead of a rival, a beaten one running at his side as a Shade
      run('atalanta', cx + 98, H - 62, 1.24, 0.6, { lean: 0.3 });
      run('deianira', cx - 116, H - 40, 1.24, 0.35, { anim: 'shade', animT: null });
      run('alkaios', cx - 12, H - 28, 1.5, 0.1, { lean: -0.2 });
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.globalAlpha *= 0.85; ctx.beginPath(); for (const q of [[-62, -50], [-70, -78], [40, -36], [46, -70]]) { ctx.moveTo(cx + q[0], H + q[1]); ctx.lineTo(cx + q[0] * 1.12, H + q[1] + 28); } ctx.stroke();
    } else if (n === 4) {
      if (A.drawBoss) { ctx.save(); ctx.translate(cx + 26, hz + 76); ctx.scale(0.7, 0.7); A.drawBoss(ctx, 'ares', 0, 0, { view: 'front', t, scale: 1, hp: 1, phase: 0, facing: -1, vx: 0, depth: 1, alt: 0, alpha: 1, uid: 'story', final: true }); ctx.restore(); }
      run('alkaios', cx - 92, H - 24, 1.35, 0.2, { lean: 0.25 });
    }
    CK.ow = ow; ctx.restore();
    return true;
  }

  // WORLDS D.7: six more pictures and the ending, on one stage: sky, a landmark on the horizon, ground, the road, then the people.
  // o.steps: the ground is a marble stair, and everybody stands on a tread
  const WSTORY = { world_underworld: 1, world_ocean: 2, world_olympus: 3, thunder_falls: 4, heroes_rest: 5, road_run: 6 };
  function drawWorldStory(ctx, n, w, h, t, o) {
    const k = Math.max(Math.min(w / 480, h / 300), Math.min(w / 260, h / 260)), W = w / k, H = h / k, cx = W * (n === 7 && o.cx || 0.5), hero = o.runnerId || 'alkaios', hz = n === 5 || n === 7 ? H * 0.46 : H * 0.5, ow = CK.ow, A = G.ART;
    const SKY = [null, ['#1E1748', '#8A6AC0'], ['#1C86C8', '#C8F4FF'], ['#58B8F4', '#FFF1D0'], ['#3A3A72', '#FFC97A'], ['#58B8F4', '#FFF1D0'], ['#FF9A5A', '#FFF1B8'], ['#FFB84A', '#FFF6D0']][n];
    const GR = [null, ['#4A4070', '#3E3560'], ['#DCC48E', '#CDB47C'], ['#8CCB74', '#7CBA66'], ['#A89CC0', '#988CB4'], ['#8CCB74', '#7CBA66'], ['#8CCB74', '#7CBA66'], ['#FBF2E6', '#E9DCCB']][n];
    const RD = [null, ['#B8B2C8', '#F2EBC0'], ['#EBD3A0', '#FFFFFF'], ['#EFE6D2', '#FFC83D'], ['#F0E4C4', '#FFFFFF'], ['#EFE6D2', '#FFC83D'], ['#F0E0B8', '#FFFFFF'], null][n];
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; CK.ow = 3;
    const g = ctx.createLinearGradient(0, 0, 0, hz + 30); g.addColorStop(0, SKY[0]); g.addColorStop(1, SKY[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rays = (x, y, col) => { ctx.fillStyle = col; for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + t * 0.05; ctx.beginPath(); poly(ctx, [x, y, x + Math.cos(a) * 700, y + Math.sin(a) * 700, x + Math.cos(a + 0.2) * 700, y + Math.sin(a + 0.2) * 700]); ctx.fill(); } };
    const cloud = (x, y, s, col, sh) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); CK.ow = 3 / s; cel(ctx, (q) => { q.moveTo(-56, 0); q.bezierCurveTo(-64, -16, -48, -26, -38, -20); q.bezierCurveTo(-34, -42, -8, -46, -2, -30); q.bezierCurveTo(8, -44, 32, -38, 32, -20); q.bezierCurveTo(46, -26, 62, -14, 56, 0); q.closePath(); }, col || '#FFFFFF', { sd: 6, shadow: sh || '#CFDDF2' }); CK.ow = 3; ctx.restore(); };
    const prop = (kind, b, x, y, s) => { ctx.save(); ctx.fillStyle = 'rgba(26,16,32,0.26)'; ctx.beginPath(); ell(ctx, x, y, (PROP[kind] || [40])[0] * 0.55 * s, 5 * s); ctx.fill(); ctx.translate(x, y); ctx.scale(s, s); drawProp(ctx, kind, CB[b]); CK.ow = 3; ctx.restore(); };
    const run = (id, x, y, s, ph, e) => { if (!A.drawRunner) return; ctx.save(); ctx.fillStyle = 'rgba(26,16,32,0.28)'; ctx.beginPath(); ell(ctx, x, y, 17 * s, 4.4 * s); ctx.fill(); ctx.translate(x, y); ctx.scale(s, s); A.drawRunner(ctx, id, 0, 0, Object.assign({ view: 'back', anim: 'run', onFoot: true, t, runPhase: (ph + t * 1.6) % 1, speed: 220, facing: 1, depth: 1, alt: 0, alpha: 1, lean: 0 }, e || {})); ctx.restore(); };
    const foe = (id, x, y, s, v) => { ctx.save(); ctx.fillStyle = 'rgba(26,16,32,0.28)'; ctx.beginPath(); ell(ctx, x, y, 13 * s, 3.6 * s); ctx.fill(); ctx.translate(x, y); ctx.scale(s, s); drawEnemyViewed(ctx, id, 0, 0, { view: v || 'front', t, uid: x | 0, px: s }); CK.ow = 3; ctx.restore(); };
    if (n === 3 || n === 5) { rays(cx, hz - 70, 'rgba(255,246,200,0.35)'); }
    if (n === 6 || n === 7) { rays(cx, n === 7 ? H * 0.34 : hz - 6, 'rgba(255,255,255,0.4)'); kC(ctx, cx, n === 7 ? H * 0.3 : hz - 8, n === 7 ? 74 : 52, '#FFE27A', { sd: 0, ink: 3 }); }
    if (n === 1) { for (let i = 0; i < 11; i++) { const x = W * (i + 0.5) / 11, d = 26 + 40 * hash(i + 3); kP(ctx, [x - 24, -8, x + 24, -8, x + 4, d], '#33246A', { sd: 4 }); } kP(ctx, [-6, hz + 6, -6, hz - 60, W * 0.16, hz - 88, W * 0.3, hz - 44, W * 0.42, hz - 62, W * 0.58, hz - 58, W * 0.74, hz - 40, W * 0.86, hz - 92, W + 6, hz - 56, W + 6, hz + 6], '#5A4A94', { sd: 8 }); }
    if (n === 3) { olympus(ctx, cx, hz + 6, 128, { sky: false }); cloud(cx - 118, hz + 8, 1.1); cloud(cx + 120, hz + 10, 1.2); }
    if (n === 4) { for (const d of [-1, 1]) { cloud(cx + d * W * 0.4, hz + 8, 1.4, '#C8BEDC', '#A398C4'); cloud(cx + d * W * 0.27, 50, 1.1, '#6A66A0', '#55518C'); } landmark(ctx, 'greattemple', cx, hz + 8, 230, CB.thunder_throne, '#A89CC0', 3); }
    if (n === 5) { landmark(ctx, 'temple', cx, hz + 8, 170, CB.cloud_stairs, '#8CCB74', 3); for (const d of [-1, 1]) cloud(cx + d * W * 0.42, hz + 10, 1.3); }
    if (n === 6) for (const d of [-1, 1]) { kB(ctx, [cx + d * 30, hz + 10, cx + d * 80, hz - 26, cx + d * 170, hz - 34, cx + d * 270, hz - 60, cx + d * 330, hz + 14], '#7CBA66', { sd: 6 }); }
    if (n !== 7) {
      ctx.fillStyle = GR[0]; ctx.fillRect(0, hz, W, H - hz); ctx.fillStyle = ct().ink; ctx.fillRect(0, hz - 1.5, W, 3);
      ctx.fillStyle = GR[1]; for (let i = 0; i < 5; i++) ctx.fillRect(0, hz + 8 + i * i * 9, W, 4 + i * 5);
      const wide = 230, hh = H + 12 - hz; kP(ctx, [cx - wide, H + 12, cx - 13, hz, cx + 13, hz, cx + wide, H + 12], RD[0], { sd: 0 });
      ctx.fillStyle = RD[1]; for (let i = 0; i < 4; i++) { const u0 = [0.1, 0.24, 0.46, 0.76][i], u1 = u0 + [0.06, 0.1, 0.15, 0.2][i]; for (const d of [-0.34, 0.34]) { ctx.beginPath(); poly(ctx, [cx + d * wide * u0 - 5 * u0, hz + hh * u0, cx + d * wide * u0 + 5 * u0, hz + hh * u0, cx + d * wide * u1 + 5 * u1, hz + hh * u1, cx + d * wide * u1 - 5 * u1, hz + hh * u1]); ctx.fill(); } }
    }
    if (n === 1) {   // the dead keep their own road
      drawFinalGate(ctx, 'hades_gate', { sx: cx, sy: hz + 18, k: 0.36, dist: 300, t, open01: 0.75, portal01: 0.9, portal: { color: '#5CF2A0', color2: '#7B3FF2' } });
      for (const q of [[-0.42, 34, 0.62], [0.42, 38, 0.66], [-0.46, 84, 0.95], [0.47, 90, 1]]) prop('poplar', 'asphodel', cx + q[0] * W, hz + q[1], q[2]);
      foe('shade_hoplite', cx - 92, hz + 62, 1.15, 'front'); foe('shade_hoplite', cx + 96, hz + 66, 1.15, 'front'); prop('soul_brazier', 'asphodel', cx - 150, hz + 98, 1); run('alkaios', cx, H - 22, 1.35, 0.2);
    } else if (n === 2) {   // the split sea: a wall of water on each side, the dry road between
      drawFinalGate(ctx, 'sea_gate', { sx: cx, sy: hz + 14, k: 0.24, dist: 300, t });
      for (const d of [-1, 1]) {
        const X = (v) => cx + d * v, w2 = W / 2 + 14, FO = [];
        kP(ctx, [X(52), hz + 5, X(66), hz - 40, X(96), hz - 62, X(140), hz - 88, X(w2), hz - 132, X(w2), H + 14, X(w2 - 4), H * 0.86], '#1C78BE', { sd: 0 });
        ctx.save(); ctx.beginPath(); poly(ctx, [X(52), hz + 5, X(66), hz - 40, X(96), hz - 62, X(140), hz - 88, X(w2), hz - 132, X(w2), H * 0.86]); ctx.clip();
        ctx.fillStyle = '#1660A0'; ctx.beginPath(); poly(ctx, [X(50), hz + 5, X(100), hz - 24, X(w2), hz - 56, X(w2), H]); ctx.fill(); ctx.fillStyle = 'rgba(200,244,255,0.22)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); poly(ctx, [X(90 + i * 52), hz - 130, X(108 + i * 56), hz - 130, X(96 + i * 50), H, X(76 + i * 46), H]); ctx.fill(); }
        ctx.fillStyle = '#0E3E70'; for (const q of [[126, -22, 11], [172, -58, 15], [196, 4, 13]]) { const fx = X(q[0]), fy = hz + q[1]; ctx.beginPath(); ell(ctx, fx, fy, q[2], q[2] * 0.45); poly(ctx, [fx + d * q[2] * 0.7, fy, fx + d * q[2] * 1.6, fy - q[2] * 0.5, fx + d * q[2] * 1.6, fy + q[2] * 0.5]); ctx.fill(); } ctx.restore();
        for (const q of [[66, -40, 9], [82, -52, 11], [102, -66, 13], [126, -80, 15], [154, -94, 17], [186, -108, 20], [222, -124, 23], [w2, -134, 26]]) FO.push(X(q[0]), hz + q[1], q[2], X(q[0] + q[2] * 0.7), hz + q[1] + 2, q[2] * 0.8);
        for (let ps = 0; ps < 2; ps++) { ctx.fillStyle = ps ? '#FFFFFF' : ct().ink; ctx.beginPath(); for (let i = 0; i < FO.length; i += 3) circ(ctx, FO[i], FO[i + 1], FO[i + 2] * 0.8 + (ps ? 0 : 2.6)); ctx.fill(); }
      }
      foe('crab_guard', cx + 70, hz + 60, 1); prop('coral', 'coral_deep', cx - 168, H - 32, 1); run('alkaios', cx - 10, H - 22, 1.35, 0.2);
    } else if (n === 3) {
      for (const d of [-1, 1]) { prop('marble_column', 'cloud_stairs', cx + d * 74, hz + 36, 0.6); prop('marble_column', 'cloud_stairs', cx + d * 158, hz + 92, 1.05); } prop('laurel_tree', 'cloud_stairs', cx - 212, hz + 78, 1); prop('laurel_tree', 'cloud_stairs', cx + 216, hz + 70, 1);
      run('alkaios', cx, H - 22, 1.35, 0.2);
    } else if (n === 4) {   // Zeus is down, looking up at the runner who beat him
      if (A.drawBoss) { ctx.save(); ctx.translate(cx + 44, hz + 78); ctx.scale(0.92, 0.92); A.drawBoss(ctx, 'zeus', 0, 0, { view: 'front', t, scale: 1, hp: 0, phase: 0, facing: -1, vx: 0, depth: 1, alt: 0, alpha: 1, uid: 'story', final: true, duelPose: 'broken', broken01: 1, mountGone: 1 }); ctx.restore(); CK.ow = 3; }
      run(hero, cx - 82, H - 14, 1.75, 0.2, { anim: 'idle', speed: 0, t: 0 });
    } else if (n === 5) {   // everybody on the marble, nobody in front
      const L = ['pandora', 'orpheus', 'circe', 'atalanta', 'alkaios', 'penthesilea', 'deianira', 'medea'];
      if (hero !== 'alkaios') { const at = L.indexOf(hero); if (at >= 0) L[at] = 'alkaios'; L[4] = hero; }   // the winner sits in the middle
      const m = 3, st = (H - hz) * 0.62 / m; for (let i = 0; i < m; i++) kP(ctx, [cx - 190 - i * 14, hz + 14 + i * st, cx + 190 + i * 14, hz + 14 + i * st, cx + 197 + i * 14, hz + 14 + (i + 1) * st, cx - 197 - i * 14, hz + 14 + (i + 1) * st], i & 1 ? '#E9DCCB' : '#FBF4EA', { sd: 4 });
      L.forEach((id, i) => { const r = i < 3 ? 0 : 1, c0 = r ? (i - 5) * 72 : (i - 1) * 92; run(id, cx + c0, hz + 12 + st * (r ? 2 : 0.85), r ? 1.14 : 0.98, 0, { view: 'front', anim: i === 4 || i === 1 ? 'victory' : 'idle', t: 0.3 + i }); });
    } else if (n === 6) {
      prop('marble_column', 'cloud_stairs', cx - 96, hz + 44, 0.7); prop('marble_column', 'cloud_stairs', cx + 96, hz + 44, 0.7); prop('gold_brazier', 'cloud_stairs', cx - 190, hz + 92, 1.1); prop('gold_brazier', 'cloud_stairs', cx + 190, hz + 92, 1.1);
      run(hero, cx, H - 20, 1.45, 0.2); run(hero === 'atalanta' ? 'alkaios' : 'atalanta', cx + 58, hz + 70, 0.8, 0.6); run(hero === 'medea' ? 'alkaios' : 'medea', cx - 50, hz + 62, 0.72, 0.4);
    } else {   // the ending: the winner on the top step under the gold light
      for (const d of [-1, 1]) { cloud(cx + d * W * 0.46, H * 0.72, 1.6); cloud(cx + d * W * 0.3, H * 0.66, 1); }
      const y0 = H * 0.68, m = 4, st = (H - y0) / m; for (let i = 0; i < m; i++) { const ww = 74 + i * 34; kP(ctx, [cx - ww, y0 + i * st, cx + ww, y0 + i * st, cx + ww + 6, y0 + (i + 1) * st + 3, cx - ww - 6, y0 + (i + 1) * st + 3], i & 1 ? '#E9DCCB' : '#FBF4EA', { sd: 4 }); ctx.fillStyle = '#FFC83D'; ctx.fillRect(cx - ww + 4, y0 + i * st + 4, ww * 2 - 8, 3); }
      for (const d of [-1, 1]) prop('gold_brazier', 'thunder_throne', cx + d * 92, y0 + st * 1.6, 1);
      const q = ctx.createLinearGradient(0, 0, 0, y0); q.addColorStop(0, 'rgba(255,240,170,0.75)'); q.addColorStop(1, 'rgba(255,240,170,0.1)'); ctx.fillStyle = q; ctx.beginPath(); poly(ctx, [cx - 26, -4, cx + 26, -4, cx + 66, y0 + 6, cx - 66, y0 + 6]); ctx.fill();
      run(hero, cx, y0 + 7, Math.min(2.3, y0 / 112), 0, { view: 'front', anim: 'victory' });
      ctx.fillStyle = '#FFC83D'; ctx.beginPath(); for (let i = 0; i < 12; i++) { const x = W * hash(i * 3), y = (hash(i * 3 + 1) * H + t * 24) % H, r = 2.4 + hash(i) * 2; ctx.moveTo(x, y - r * 2); ctx.quadraticCurveTo(x, y, x + r * 2, y); ctx.quadraticCurveTo(x, y, x, y + r * 2); ctx.quadraticCurveTo(x, y, x - r * 2, y); ctx.quadraticCurveTo(x, y, x, y - r * 2); } ctx.fill();
    }
    CK.ow = ow; ctx.restore();
  }
  function drawEnding(ctx, w, h, t, o) { camConsts(); drawWorldStory(ctx, 7, w, h, +t || 0, o || NO); return true; }
  // ================================================================ TUTORIAL D.5: the fall from Olympus
  // CSS px, the whole screen. 'back' is opaque: the sky deepens to daylight, Olympus shrinks away above, clouds streak up past him and
  // the green land comes near below; 'front' = three near clouds. Two small cached sprites, freed with the biome's own by trimCaches.
  const FALLC = [[0.1, 0.02, 0.5], [0.86, 0.16, 0.62], [0.3, 0.33, 0.36], [0.7, 0.47, 0.42], [0.02, 0.6, 0.7], [0.95, 0.74, 0.5], [0.42, 0.88, 0.34]];
  function fallCloud(res) {
    return cache('cb:pro:cloud', 260, 130, (c) => {
      const ow = CK.ow; CK.ow = 5;
      cel(c, (q) => { q.moveTo(-112, 50); q.bezierCurveTo(-134, 16, -98, -10, -76, 4); q.bezierCurveTo(-70, -48, -16, -58, 0, -24); q.bezierCurveTo(22, -54, 74, -40, 70, 2); q.bezierCurveTo(100, -8, 130, 18, 112, 50); q.closePath(); }, '#FFFFFF', { sd: 12, shadow: '#CFE0F6' });
      CK.ow = ow;
    }, { res, ax: 130, ay: 68, rk: 'cb', bk: 'argos' });
  }
  function drawPrologueFall(ctx, layer, W, H, t01, s) {
    s = s || NO; camConsts(); ct();
    const t = s.reduced ? 1.2 : +s.t || 0, u = s.reduced ? 0.45 : clamp(+t01 || 0, 0, 1), mn = Math.min(W, H), ga = ctx.globalAlpha, res = resBucket(Math.min(2, +s.px || 1) * mn / 420, 2);
    const cl = fallCloud(res);
    if (layer === 'back') {
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2A62BE'); g.addColorStop(0.55, '#5EB8F2'); g.addColorStop(1, '#CDEFFF');
      ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
      // the mountain he was thrown from, going up and away
      const e = cache('cb:pro:olympus', 420, 380, (c) => { const ow = CK.ow; CK.ow = 4; olympus(c, 0, 0, 230, { sky: false, rays: false }); CK.ow = ow; }, { res, ax: 210, ay: 290, rk: 'cb', bk: 'argos' });
      const z = mn / 420 * lerp(1.7, 0.5, 1 - (1 - u) * (1 - u)), my = Math.max(lerp(H * 0.42, H * 0.2, u), 215 * z);
      ctx.save(); ctx.beginPath(); ctx.rect(-20, -20, W + 40, H + 40); ctx.clip();
      ctx.fillStyle = 'rgba(255,246,200,0.16)'; ctx.beginPath();
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.13, R = (W + H) * 0.75, sy = my - 156 * z; ctx.moveTo(W / 2, sy); ctx.lineTo(W / 2 + Math.cos(a) * R, sy + Math.sin(a) * R); ctx.lineTo(W / 2 + Math.cos(a + 0.22) * R, sy + Math.sin(a + 0.22) * R); ctx.closePath(); }
      ctx.fill();
      blit(ctx, e, W / 2, my, z);
      for (const d of [[-0.62, 0.02, 0.9], [0.6, 0.05, 1], [0, 0.12, 1.25]]) blit(ctx, cl, W / 2 + d[0] * 170 * z, my + d[1] * 200 * z + 6 * z, z * d[2], d[0] > 0);
      // the land below: hills and the Mortal Road, rising to meet him
      const ly = H * lerp(1.12, 0.8, u * u);
      if (ly < H + 30) {
        const ow = CK.ow; CK.ow = 3;
        kB(ctx, [-60, H + 90, -50, ly + 26, W * 0.18, ly + 2, W * 0.42, ly + 16, W * 0.7, ly - 4, W + 40, ly + 20, W + 60, H + 90], '#7CC95A', { sd: 0 });
        kP(ctx, [W * 0.5 - mn * 0.24, H + 40, W * 0.55 - 5, ly + 12, W * 0.55 + 5, ly + 12, W * 0.5 + mn * 0.24, H + 40], '#E9B872', { sd: 0 });
        CK.ow = ow;
      }
      // clouds and streaks of wind going up
      const far = H * 1.36;
      for (let i = 0; i < FALLC.length; i++) {
        const q = FALLC[i], y = H * 1.18 - ((q[1] * far + t * H * (0.85 + 0.7 * q[2])) % far);
        ctx.globalAlpha = ga * 0.92; blit(ctx, cl, q[0] * W, y, mn / 420 * q[2] * 1.15, i & 1);
      }
      if (!s.reduced) {
        ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = ga * 0.6; ctx.beginPath();
        for (let i = 0; i < 14; i++) { const x = hash(i * 7 + 2) * W, L = H * (0.1 + 0.12 * hash(i + 40)), y = H - ((hash(i + 9) * (H + L) + t * H * (1.9 + hash(i + 70))) % (H + L)), w = 1.6 + 2.4 * hash(i + 20); ctx.moveTo(x, y); ctx.lineTo(x + w, y + L * 0.5); ctx.lineTo(x, y + L); ctx.lineTo(x - w, y + L * 0.5); ctx.closePath(); }
        ctx.fill();
      }
      ctx.restore();
    } else {
      const far = H * 2.1;
      for (const q of [[-0.04, 0.2, 1.25], [1.04, 0.62, 1.4], [0.08, 0.95, 1.1]]) {
        const y = H * 1.5 - ((q[1] * far + t * H * 2) % far);
        ctx.globalAlpha = ga * 0.94; blit(ctx, cl, q[0] * W, y, mn / 420 * q[2], q[0] > 0.5);
      }
    }
    ctx.globalAlpha = ga;
    return true;
  }
  // the world chip's badge: (0, 0) to (size, size); readable at 28 px: one shape on a round field
  function drawWorldIcon(ctx, worldId, size) {
    const id = String(worldId || ''), k = (+size || 28) / 28, ow = CK.ow, n = /under/.test(id) ? 1 : /ocean|sea/.test(id) ? 2 : /olymp/.test(id) ? 3 : 0;
    ctx.save(); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; CK.ow = 1.7;
    ctx.beginPath(); circ(ctx, 14, 14, 12.6); ctx.save(); ctx.clip(); ctx.fillStyle = ['#7FD0F6', '#4A2E8A', '#7FDCEC', '#FFC83D'][n]; ctx.fillRect(0, 0, 28, 28);
    if (n === 0) { kC(ctx, 14, 11.4, 4.6, '#FFD23E', { sd: 0 }); ctx.fillStyle = '#62B84E'; ctx.fillRect(0, 14.6, 28, 14); kP(ctx, [5, 28, 12.4, 14.6, 15.6, 14.6, 23, 28], '#F0C987', { sd: 0 }); }
    else if (n === 1) { kB(ctx, [6.6, 21, 7, 13, 10.4, 15, 13.4, 4.6, 17.4, 13, 20.6, 10.6, 21.4, 21, 14, 25], '#5CF2A0', { sd: 0 }); kB(ctx, [11, 21, 12, 17, 14, 13.4, 16.6, 17.4, 17, 21, 14, 23], '#F4FFF4', { sd: 0, ink: 0 }); }
    else if (n === 2) { kP(ctx, [-2, 30, -2, 17, 3, 11, 9, 7, 16, 7, 21, 11, 21.6, 16, 18.4, 14.4, 15, 15.4, 14.6, 19, 19, 21.6, 30, 20, 30, 30], '#1C78BE', { sd: 0 }); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (const q of [[9, 8.6, 1.7], [14, 7.8, 1.9], [18.6, 9.8, 1.8], [20.6, 13.6, 1.5]]) circ(ctx, q[0], q[1], q[2]); ctx.fill(); }
    else { ctx.fillStyle = '#58B8F4'; ctx.fillRect(0, 0, 28, 28); kP(ctx, [16.4, 2.6, 7.4, 15.4, 13, 14.8, 10, 25.4, 21, 11.6, 15, 12.2], '#FFC83D', { sd: 0 }); }
    ctx.restore(); ctx.beginPath(); circ(ctx, 14, 14, 12.6); ctx.strokeStyle = ct().ink; ctx.lineWidth = 2.4; ctx.stroke(); CK.ow = ow; ctx.restore();
  }

  // build a biome's two hill tiles before its first frame (at the layout of the last frame drawn)
  function warmHills(key) {
    if (!SCP.W || !CB[key]) return;
    cFar(key, CB[key], SCP.W, SCP.rh, SCP.res); if (CB[key].wall) cSeawall(key, CB[key], SCP.W, SCP.rh, SCP.res, 1); cNear(key, CB[key], SCP.W, SCP.rh, SCP.res);
  }
  function drawBackgroundCam(ctx, scrollX, t, biomeId, weather) {
    const cam = weather.cam;
    camConsts();
    readWeather(weather, scrollX, t);
    const key = biomeKey(biomeId);
    const W = cam.W, H = cam.H, ov = cam.overscan || 16;
    PP.pn = 0; PP.t = t;
    let from = null, blend = 1;
    if (weather.fromBiome != null && weather.blend != null && +weather.blend < 1) { from = biomeKey(weather.fromBiome); blend = clamp(+weather.blend, 0, 1); }
    if (from && from !== key) {
      const k = smooth01(blend);   // SPEED: a place of which one would see less than a fiftieth is not painted
      if (k < 0.98) camScene(ctx, from, cam, scrollX, t);
      if (k > 0.98) camScene(ctx, key, cam, scrollX, t); else if (k > 0.02) { ctx.globalAlpha = k; camScene(ctx, key, cam, scrollX, t); ctx.globalAlpha = 1; }
    } else camScene(ctx, key, cam, scrollX, t);
    if (WX.storm > 0.01) { ctx.fillStyle = rgba('#3A2E4A', 0.32 * WX.storm); ctx.fillRect(-ov, -ov, W + 2 * ov, H + 2 * ov); }
    if (WX.night > 0.01) { ctx.fillStyle = rgba('#1A2060', 0.3 * WX.night); ctx.fillRect(-ov, -ov, W + 2 * ov, H + 2 * ov); }
    if (WX.eclipse > 0.01) { ctx.fillStyle = rgba('#7A1030', 0.22 * WX.eclipse); ctx.fillRect(-ov, -ov, W + 2 * ov, H + 2 * ov); }
    if (key !== BGV.lastKey) { BGV.lastKey = key; queueWarm(key); }
    // props: this biome's now (run start), the next one's once its boss is on the road (the previous leg's end)
    queuePropWarm(key);
    if (now() - BG.bossT < 3000 && BIOME_ORDER.indexOf(key) >= 0) queuePropWarm(BIOME_ORDER[(BIOME_ORDER.indexOf(key) + 1) % BIOME_ORDER.length]);
    runWarm();
    runPropWarm();
    runEnemyWarm();
  }

  function drawForegroundCam(ctx, scrollX, t, biomeId, weather) {
    const cam = weather.cam;
    readWeatherLite(weather);
    const key = biomeKey(biomeId);
    const B = CB[key] || CB.argos;
    const W = cam.W, H = cam.H, ov = cam.overscan || 16, hz = cam.horizonY, cx = cam.cx;
    // speed lines streaming out of the vanishing point near the screen edges
    const spd = clamp((WX.speed || 150) / 300, 0, 1.6);
    const n = Math.round(6 + 10 * spd);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 + 0.12 * spd).toFixed(3) + ')';
    ctx.lineWidth = Math.max(1.5, Math.min(W, H) * 0.004);
    ctx.beginPath();
    const Rr = Math.hypot(W, H);
    for (let i = 0; i < n; i++) {
      const a = hash(i * 7 + 3) * TAU;
      if (Math.sin(a) < -0.2) continue;   // not in the sky
      const ph = (t * (1.2 + hash(i) * 0.8) * (0.6 + spd) + hash(i * 3)) % 1;
      const r0 = Rr * (0.35 + ph * 0.55), r1 = r0 + Rr * (0.05 + 0.08 * spd);
      ctx.moveTo(cx + Math.cos(a) * r0, hz + Math.sin(a) * r0 * 0.8); ctx.lineTo(cx + Math.cos(a) * r1, hz + Math.sin(a) * r1 * 0.8);
    }
    ctx.stroke();
    // dust motes in the lower half
    ctx.fillStyle = rgba(key === 'thessaly' ? '#FFFFFF' : B.road, 0.5);
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const ph = (t * (0.5 + hash(i * 9) * 0.6) + hash(i * 9 + 1)) % 1;
      const a = (hash(i * 9 + 2) - 0.5) * 2.4 + Math.PI / 2;
      const r = Rr * (0.15 + ph * 0.6);
      const x = cx + Math.cos(a) * r * 1.2, y = hz + Math.sin(a) * r * 0.7;
      const rr = (1 + ph * 3) * Math.max(1, (cam.kR || 1) * 0.8);
      ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, TAU);
    }
    ctx.fill();
    // biome weather: snow, embers, teal wisps
    if (key === 'thessaly' || key === 'etna' || key === 'broken_gates') {
      for (let i = 0; i < 18; i++) {
        const ph = (t * (0.08 + hash(i * 5) * 0.08) + hash(i * 5 + 1)) % 1;
        let x = (hash(i * 5 + 2) * (W + 40) + Math.sin(t + i) * 20 - 20);
        const y = key === 'thessaly' ? -ov + ph * (H + 2 * ov) : H + ov - ph * (H + 2 * ov);
        if (key === 'thessaly') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); circ(ctx, x, y, 1.5 + hash(i) * 2); ctx.fill(); }
        else drawGlow(ctx, key === 'etna' ? '#FF7A2A' : TEAL, x, y, 4 + hash(i) * 4, Math.sin(ph * Math.PI) * 0.8);
      }
    }
    if (B.amb) drawAmbient(ctx, B, cam, t, W, H, ov);
    // storm: wind-driven streaks and a darker rim
    if (WX.storm > 0.01) {
      const ns = Math.round(30 * WX.storm);
      ctx.strokeStyle = rgba(key === 'argos' || key === 'obsidian' ? '#E8C890' : '#DDE6FF', 0.35 + 0.25 * WX.storm);
      ctx.lineWidth = Math.max(1.2, Math.min(W, H) * 0.003);
      ctx.beginPath();
      for (let i = 0; i < ns; i++) {
        const ph = (t * (1.6 + hash(i) * 0.8) + hash(i * 3 + 1)) % 1;
        const x = -ov + hash(i * 3 + 2) * (W + 2 * ov) + ph * W * 0.3 - W * 0.15, y = -ov + ph * (H + 2 * ov);
        const len = Math.min(W, H) * (0.05 + 0.04 * hash(i));
        ctx.moveTo(x, y); ctx.lineTo(x - len * 0.35, y + len);
      }
      ctx.stroke();
      const e = stormRim(W, H);
      if (e.canvas) { ctx.globalAlpha = 0.5 * WX.storm; ctx.drawImage(e.canvas, -ov, -ov, W + 2 * ov, H + 2 * ov); ctx.globalAlpha = 1; }
    }
    if (WX.night > 0.01) { ctx.fillStyle = rgba('#1A2060', 0.1 * WX.night); ctx.fillRect(-ov, -ov, W + 2 * ov, H + 2 * ov); }
  }
  // WORLDS B.2: what drifts through the air of the new biomes, at most 16 small shapes in one or two fills
  function drawAmbient(ctx, B, cam, t, W, H, ov) {
    const k = B.amb, hz = cam.horizonY, m = Math.max(1, Math.min(W, H) / 390);
    if (k === 'ember' || k === 'wisp') {
      for (let i = 0; i < 14; i++) { const ph = (t * (0.08 + hash(i * 5) * 0.08) + hash(i * 5 + 1)) % 1; drawGlow(ctx, k === 'ember' ? '#FF7A2A' : TEAL, hash(i * 5 + 2) * (W + 40) - 20 + Math.sin(t + i) * 20, H + ov - ph * (H - hz * 0.4), (4 + hash(i) * 4) * m, Math.sin(ph * Math.PI) * 0.75); }
      return;
    }
    if (k === 'bubble') {   // low over the sand: they rise a little way from the ground and burst
      ctx.beginPath();
      for (let i = 0; i < 12; i++) { const ph = (t * (0.35 + hash(i * 3) * 0.25) + hash(i * 3 + 1)) % 1, g = hz + (H - hz) * (0.2 + 0.75 * hash(i * 3 + 2)), r = (1.4 + 3.4 * (g - hz) / (H - hz)) * m, x = hash(i * 11 + Math.floor(t * 0.4 + hash(i * 3 + 1))) * W + Math.sin(t * 2 + i) * 4, y = g - ph * 60 * m * (g - hz) / (H - hz); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2 * m; ctx.stroke(); return;
    }
    ctx.fillStyle = k === 'petal' ? '#FF9EC4' : k === 'snow' ? 'rgba(255,255,255,0.85)' : k === 'spark' ? '#FFE36B' : 'rgba(255,246,200,0.8)';
    ctx.beginPath();
    for (let i = 0; i < 14; i++) {
      const ph = (t * (0.07 + hash(i * 5) * 0.07) + hash(i * 5 + 1)) % 1, x = ((hash(i * 5 + 2) + ph * 0.3) % 1) * (W + 40) - 20 + Math.sin(t * 1.3 + i) * 14, y = -ov + ph * (H + 2 * ov), r = (1.4 + hash(i) * 2) * m;
      if (k === 'petal') { const a = t * 2 + i; ctx.moveTo(x + Math.cos(a) * r * 2, y + Math.sin(a) * r * 2); ctx.ellipse(x, y, r * 2, r * 0.95, a, 0, TAU); }
      else if (k === 'spark') { if ((t * 3 + i * 0.37) % 1 < 0.5) { ctx.moveTo(x, y - r * 1.6); ctx.lineTo(x + r * 0.5, y); ctx.lineTo(x, y + r * 1.6); ctx.lineTo(x - r * 0.5, y); ctx.closePath(); } }
      else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
    }
    ctx.fill();
  }
  // a radial dark rim for the storm (cached at a small size, stretched to the screen)
  function stormRim() {
    return cache('cb:stormrim', 256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 60, 128, 128, 182);
      g.addColorStop(0, 'rgba(40,30,50,0)'); g.addColorStop(1, 'rgba(40,30,50,1)');
      c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    }, { res: 1, rk: 'cb' });
  }

  // ================================================================== init
  let initDepth = 0;
  ART.init = function () {
    if (initDepth) return;
    initDepth++;
    try {
      if (HAS_DOM) {
        glowSprite(TEAL); softSprite('#5E5452');
        // guess the scale bucket so the first biome and the common foes are warm before the first frame
        const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
        const ih = (typeof window !== 'undefined' && window.innerHeight) || 540;
        const guess = resBucket(Math.max(0.6, Math.min(2, ih / 540)) * dpr, 2);
        // (the side-view tiles are not needed by the third-person backdrop when G.CAM is loaded)
        if (!BG.res && !G.CAM) { BG.res = guess; prebuildBiome('argos', guess); }
      }
    } catch (err) { console.warn('[art_world] init failed', err); }
    for (const fn of ['initChars', 'initFx']) {
      if (typeof ART[fn] === 'function') { try { ART[fn](); } catch (err) { console.warn('[art_world] ' + fn + ' failed', err); } }
    }
    initDepth--;
  };
  // Frees canvas memory between runs (core calls it at run end and run start): every exact-size copy, the
  // background tiles and enemy frames of resolution steps no longer in use, and idle entries past the budget;
  // then the other art files' own trims. Anything needed again is rebuilt on its next draw.
  ART.trimCaches = function (o) {
    try {
      // WORLDS F.1: a run in another world begins: what only the old world shows goes now, not when it has been idle for long
      const w = o && o.world, D = (G.DATA && G.DATA.WORLDS) || NO, L = Array.isArray(D) ? D : Object.keys(D).map((k) => Object.assign({ id: k }, D[k])), here = w && L.find((q) => q && q.id === w);
      if (here && w !== CC.world) {
        CC.world = w;
        const mine = new Set(here.biomes || []), foes = Object.create(null); mine.add('');
        for (const id of Object.keys(here.roster || NO)) foes[id] = 1;
        for (const [k, e] of Array.from(CACHE)) if ((e.rk === 'cb' && !mine.has(e.bk)) || (e.rk === 'ev' && NEWFOE[k.split(':')[1]] && !foes[k.split(':')[1]])) { CACHE.delete(k); freeEntry(e); }
      }
    } catch (err) { console.warn('[art_world] trimCaches failed', err); }
    try {
      snapClear();
      for (const [k, e] of Array.from(CACHE)) if (staleRes(e)) { CACHE.delete(k); freeEntry(e); }
      evictCache(cacheBudget(), CC.keepMs);
    } catch (err) { console.warn('[art_world] trimCaches failed', err); }
    for (const fn of ['trimCharsCaches', 'trimFxCaches']) {
      if (typeof ART[fn] === 'function') { try { ART[fn](undefined, o && o.world); } catch (err) { console.warn('[art_world] ' + fn + ' failed', err); } }
    }
  };
  // for tests: what the world caches hold now
  ART.util.cacheStats = (log) => {
    if (log === true && !CC.log) CC.log = [];
    const out = { px: CC.px, entries: CACHE.size, budget: cacheBudget(), built: CC.built, evicted: CC.evicted, snapBytes: SNAP.bytes, snapEntries: SNAP.map.size, phone: isPhone() };
    if (log === false && CC.log) { out.log = CC.log; CC.log = null; }
    if (log === 'detail') {   // px by key family (first two key parts) and resolution
      const by = {};
      for (const e of CACHE.values()) { const k = e.key.split(':').slice(0, 2).join(':') + '@' + e.res; by[k] = (by[k] || 0) + e.px; }
      out.detail = by;
    }
    return out;
  };
  ART.util.isPhone = isPhone;
  // PLAYTEST1 §4.2 probes (core's __GAME_DEBUG.propProbe() reads this): the last frame's props, far to near
  ART.util.propProbe = () => {
    const out = [];
    for (let i = 0; i < PP.pn; i++) { const q = PP.probe[i]; out.push({ key: q.key + ':' + q.idx, alpha: +q.alpha.toFixed(4), h: +q.h.toFixed(3), b: q.b, sy: +q.sy.toFixed(2) }); }
    return out;
  };
  ART._propProbe = ART.util.propProbe;
  const safe3 = (n, fn) => function (ctx) { if (!ctx) return undefined; const ga = ctx.globalAlpha; ctx.save(); try { return fn.apply(null, arguments); } catch (e) { if (BGV.warned++ < 6) console.warn('[art_world] ' + n + ' failed', e); return undefined; } finally { ctx.restore(); ctx.globalAlpha = ga; } };
  ART.drawFinalGate = safe3('drawFinalGate', drawFinalGate);
  ART.drawTeaser = safe3('drawTeaser', drawTeaser);
  ART.drawStory = safe3('drawStory', drawStory);
  ART.drawEnding = safe3('drawEnding', drawEnding);
  ART.drawPrologueFall = safe3('drawPrologueFall', drawPrologueFall);
  ART.drawWorldIcon = safe3('drawWorldIcon', drawWorldIcon);
  // PLAYTEST2 §8.3: the last frame's scene, in screen px. Landmarks: base = the foundation line, crest0/1 = the hill's crest
  // at both ends of the footprint (base must be on or below both); props: foot = where the sprite stands, ground = the
  // projected ground there; haze = translucent full-width fills over the horizon (always 0: there is no strip any more).
  ART._sceneProbe = () => {
    const P = HILL.probe[SCP.key], out = { key: SCP.key, horizonY: SCP.hz, ridgeH: SCP.rh, roadEnd: SCP.roadEnd, haze: 0, landmarks: [], props: [] };
    if (P) for (const m of P.marks) out.landmarks.push({ kind: m.kind, x0: SCP.nearX + m.x - m.w / 2, x1: SCP.nearX + m.x + m.w / 2, base: SCP.nearY + m.base, crest0: SCP.nearY + m.crest0, crest1: SCP.nearY + m.crest1 });
    for (let i = 0; i < PP.pn; i++) { const q = PP.probe[i]; out.props.push({ key: q.key + ':' + q.idx, foot: q.sy, ground: q.gy, alpha: q.alpha, h: q.h }); }
    return out;
  };
  // PLAYTEST2 §7.2: page background colours per biome (the UI uses `road` behind the canvas)
  ART.biomeColors = (id) => { const B = CB[biomeKey(id)] || CB.argos; return { sky: B.sky[0], ground: B.ground[0], road: B.road }; };
  ART.roadTone = () => CB[SCP.key] || CB.argos;   // the colours of the road under the runner (road, roadDark): art_fx.js breaks the road open in them
  ART.util.pt1Stats = () => ({ propBucketChanges: PP.changes, enemyBucketChanges: EB.changes, enemyWarmQueued: EW.q.length, enemyWarmBuilt: EW.built, propWarmQueued: PW.q.length });
  // pre-warm a biome's prop sprites (core may call it at run start or at the previous leg's boss warning)
  ART.warmBiome = function (biomeId) { try { queuePropWarm(biomeKey(biomeId)); warmHills(biomeKey(biomeId)); } catch (e) { /* lazily later */ } };
  // art_chars calls this on every drawBoss: a boss on the road means the next biome is near (see drawBackground)
  ART.util.noteBoss = () => { BG.bossT = now(); };
  // PLAYTEST3 C4.3: true on a road so dark that ink outlines vanish (Etna's ash, night): the pickups then get a light edge
  ART.util.lowLight = () => SCP.key === 'etna' || WX.night > 0.35 || WX.eclipse > 0.35;
  ART.util.tube = tube;
  ART.util.softDot = softDot;
  // for test/w24_art_shot.js: one prop by kind and biome; the lowest drawn pixel row under its foot line, in world units; the gate layers built so far
  ART._drawProp = (c, kind, biome) => { c.save(); drawProp(c, kind, CB[biomeKey(biome)] || CB.argos); c.restore(); };
  ART._propBase = (kind, biome) => { const R = 4, d = PROP[kind], w = d[0] + 24, h = d[1] + 24, cv = makeCanvas(w * R, h * R), g = cv.getContext('2d'); g.setTransform(R, 0, 0, R, w * R / 2, (h - 12) * R); drawProp(g, kind, CB[biomeKey(biome)]); const q = g.getImageData(0, 0, cv.width, cv.height).data; for (let y = cv.height - 1; y >= 0; y--) for (let x = 0; x < cv.width; x++) if (q[(y * cv.width + x) * 4 + 3] > 128) return (y + 1) / R - (h - 12) - ct().owBoss / 2; return 1e3; };
  ART._gateKeys = () => Array.from(CACHE.keys()).filter((k) => k.indexOf('cb:gate:') === 0);
  ART.util.biomes = BIOMES;
  ART.util.biomeKey = biomeKey;
  ART.util.weather = WX;
  // RESTYLE §2.1 shared cartoon helpers (art_chars and art_fx may use them if present):
  //   ink(ctx, w): stroke the current path in cartoon ink (#1A1020), width w (default the 2.6 u outline), round joins;
  //   cel(ctx, path, base, o): one cel-shaded part: path(ctx) builds the path; base fill, one hard shadow (base darkened
  //     22%) away from the upper-left light, an optional highlight blob o.hi = [x, y, rx, ry] at 55% alpha, then the ink
  //     outline (o.ink width, 0 = none; o.sd shadow shift in units, 0 = none)
  ART.util.ink = (ctx, w) => { if (ctx) cink(ctx, w == null ? ct().ow : w); };
  ART.util.cel = (ctx, path, base, o) => { if (ctx && typeof path === 'function') { const k = CK.ow; CK.ow = (o && o.ink != null) ? CK.ow : ct().ow; try { cel(ctx, path, base, o); } finally { CK.ow = k; } } };
  ART.util.cartoon = ct;
  ART.util.pxBucket = pxBucket;
  ART.util.viewIds = () => Object.keys(VD).filter((k) => k.indexOf('__') !== 0);
  ART.util.enemyIds = () => Object.keys(EN).filter((k) => k.indexOf('__') !== 0);
  ART.util.enemyInfo = (id) => {
    const o = EN[ALIAS[id] || id];
    return o ? { id: o.id, states: Object.assign({}, o.states), base: o.base, flyer: !!o.flyer, prop: !!o.prop, radius: o.shR, top: o.top } : null;
  };
})();
