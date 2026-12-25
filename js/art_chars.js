window.G = window.G || {};
/*
 * art_chars.js: BETRAYER'S CHARIOT character art.
 * The runners (9), the shared bronze chariot with Hephaestus's automaton horses and the Shades,
 * the eight thrall bosses on their mounts (the Drakon of Colchis included), portraits, head keys,
 * the betrayal moves and the title poster. Procedural canvas art only; static parts are cached
 * to offscreen canvases per scale bucket (DESIGN 4.0, 14.5, 14.7). No filters, no shadowBlur.
 */
(() => {
  'use strict';
  const G = window.G;
  const ART = (G.ART = G.ART || {});

  // =====================================================================================
  // 0. Constants and small helpers
  // =====================================================================================
  const TAU = Math.PI * 2;
  const INK = '#120C10';
  const TEAL = '#5CF2D6';
  const LX = -0.38, LY = -0.925; // unit vector toward the light: upper left, mostly from above
  const BIG = 5000;
  // GODS §8 G4: every playable runner, from the data at init (the 9 road heroes, then the 11 gacha-only Olympians)
  const RUNNER_IDS = (G.DATA && Array.isArray(G.DATA.RUNNER_ORDER) && G.DATA.RUNNER_ORDER.length) ? G.DATA.RUNNER_ORDER.slice() :
    ['alkaios', 'deianira', 'atalanta', 'medea', 'circe', 'penthesilea', 'ariadne', 'pandora', 'orpheus',
      'hermes', 'artemis', 'perseus', 'medusa', 'athena', 'ares', 'apollo', 'achilles', 'hades', 'poseidon', 'zeus'];
  const BANNER = {
    alkaios: '#C9862B', deianira: '#5B2A86', atalanta: '#3E7A3A', medea: '#8E1B2C', circe: '#1F7A74',
    penthesilea: '#2F6FB0', ariadne: '#D9A441', pandora: '#E05A9B', orpheus: '#5DA9E9',
    zeus: '#3F8ED8', poseidon: '#1F4E8C', hades: '#3A3442', athena: '#7C8B4A', ares: '#9E2A2A', apollo: '#E8A830',
    achilles: '#2C5DA8', hermes: '#E07A24', artemis: '#3B3F8C', perseus: '#B23A2E', medusa: '#6A3E8C'
  };
  const MOUNT_OF = {
    deianira: 'nessus', atalanta: 'calydonian_boar', medea: 'colchian_drakon', circe: 'aiaian_lion',
    penthesilea: 'amazon_warhorse', ariadne: 'minotaur', pandora: 'pithos_of_ills', orpheus: 'cerberus',
    ares: 'war_hounds',   // PLAYTEST3 C3: the final boss, on foot between his two hounds
    hades: 'gate_hound', poseidon: 'sea_steeds', zeus: 'sky_eagle'   // WORLDS C: the final bosses of the other worlds
  };
  const MOVE_OF = {
    deianira: 'poisoned_robe', atalanta: 'golden_apple_trip', medea: 'cauldron_trick', circe: 'swine_flick',
    penthesilea: 'labrys_bonk', ariadne: 'thread_door', pandora: 'jar_fwoop', orpheus: 'dont_look_back'
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const fract = (v) => v - Math.floor(v);
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

  function dataRunner(id) {
    const R = G.DATA && G.DATA.RUNNERS;
    return (R && R[id]) || null;
  }
  function dataBoss(id) {
    const B = G.DATA && G.DATA.BOSSES;
    return (B && B[id]) || null;
  }
  function bannerOf(id) {
    if (BANNER[id]) return BANNER[id];
    const r = dataRunner(id);
    const p = r && r.palette;
    const c = p && (p.banner || p.main || p.primary || p.cloth);
    return typeof c === 'string' && c.charAt(0) === '#' ? c : '#B8A07A';
  }
  function viewOf() { return (G.DATA && G.DATA.VIEW) || {}; }
  function depthOf(y) {
    const v = viewOf();
    const top = num(v.roadTop, 300), bot = num(v.roadBottom, 510);
    const yy = clamp(y, top, bot);
    return 0.85 + 0.30 * (yy - top) / ((bot - top) || 210);
  }

  // =====================================================================================
  // 1. Colour
  // =====================================================================================
  const RGB = new Map();
  function rgbOf(h) {
    let v = RGB.get(h);
    if (v) return v;
    let s = (h && h.charAt(0) === '#') ? h.slice(1) : String(h || '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s.slice(0, 6), 16);
    v = isNaN(n) ? [255, 0, 255] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    RGB.set(h, v);
    return v;
  }
  function hex3(r, g, b) {
    const f = (x) => clamp(Math.round(x), 0, 255);
    return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
  }
  const MIXM = new Map();
  function mix(a, b, t) {
    const k = a + b + t;
    let v = MIXM.get(k);
    if (v === undefined) {
      const A = rgbOf(a), B = rgbOf(b);
      v = hex3(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
      if (MIXM.size > 6000) MIXM.clear();
      MIXM.set(k, v);
    }
    return v;
  }
  function lum(h) { const A = rgbOf(h); return (0.299 * A[0] + 0.587 * A[1] + 0.114 * A[2]) / 255; }
  function rgba(h, a) { const A = rgbOf(h); return 'rgba(' + A[0] + ',' + A[1] + ',' + A[2] + ',' + a + ')'; }
  const dk = (h, t) => mix(h, '#24101C', t == null ? 0.4 : t);
  const lt = (h, t) => mix(h, '#FFF2D2', t == null ? 0.42 : t);

  // Paint modes: every colour goes through C(), so one drawing routine paints the normal
  // sprite, the white hit-flash silhouette, the thrall variant, the pale-gold Shade and the
  // betrayal tints.
  function mkMode(id, o) { o.id = id; o.memo = new Map(); return o; }
  const MODES = {
    normal: mkMode('normal', { rim: true }),
    flash: mkMode('flash', { flat: '#FFFFFF' }),
    thrall: mkMode('thrall', { rim: false, map: (h) => mix(h, '#2A2433', 0.35), glow: TEAL, soul: TEAL, thrall: true }),
    shade: mkMode('shade', {
      rim: true, map: (h) => mix('#7A5C2A', '#FFF5D6', clamp(Math.pow(lum(h), 0.7) * 1.1, 0, 1)),
      glow: '#FFF6DA', soul: '#FFF6DA', ink: '#4A3716'
    }),
    ghost: mkMode('ghost', {
      rim: true, map: (h) => mix('#3C3F48', '#E9ECF2', clamp(lum(h) * 1.1, 0, 1)),
      glow: '#E9ECF2', soul: '#E9ECF2', ink: '#2C2E34'
    }),
    venom: mkMode('venom', {
      rim: true, map: (h) => mix('#10381A', '#C6FFA0', clamp(lum(h) * 1.25, 0, 1)),
      glow: '#E6FFD0', soul: '#C6FFA0', ink: '#0B2410'
    }),
    freed: mkMode('freed', { rim: true, soul: '#F2C46D' })
  };
  let M = MODES.normal;
  function C(h) {
    if (M.flat) return M.flat;
    if (!M.map) return h;
    let v = M.memo.get(h);
    if (v === undefined) { v = M.map(h); M.memo.set(h, v); }
    return v;
  }
  function GLW(h) { return M.flat || M.glow || h; } // things that glow (robe, wand tip)
  function SOUL(h) { return M.flat || M.soul || h || TEAL; } // teal soulfire on mounts
  function INKC() { return M.flat || M.ink || C(INK); }
  function withMode(mode, fn) {
    const prev = M;
    M = mode || MODES.normal;
    try { return fn(); } finally { M = prev; }
  }

  // =====================================================================================
  // 2. Path and shading primitives
  // =====================================================================================
  let LW = 2; // ink outline width (local units) for the sprite being rendered

  function poly(c, p, close) {
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    if (close !== false) c.closePath();
  }
  // Catmull-Rom through flat [x,y,...] points
  function smooth(c, p, close, k) {
    const n = p.length >> 1;
    if (n < 2) return;
    const kk = (k == null ? 1 : k) / 6;
    const cl = close !== false;
    c.moveTo(p[0], p[1]);
    const last = cl ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const i0 = cl ? (i - 1 + n) % n : Math.max(0, i - 1);
      const i2 = cl ? (i + 1) % n : i + 1;
      const i3 = cl ? (i + 2) % n : Math.min(n - 1, i + 2);
      const x0 = p[2 * i0], y0 = p[2 * i0 + 1], x1 = p[2 * i], y1 = p[2 * i + 1];
      const x2 = p[2 * i2], y2 = p[2 * i2 + 1], x3 = p[2 * i3], y3 = p[2 * i3 + 1];
      c.bezierCurveTo(x1 + (x2 - x0) * kk, y1 + (y2 - y0) * kk, x2 - (x3 - x1) * kk, y2 - (y3 - y1) * kk, x2, y2);
    }
    if (cl) c.closePath();
  }
  function ell(c, x, y, rx, ry, rot) {
    const r = rot || 0;
    c.moveTo(x + Math.cos(r) * rx, y + Math.sin(r) * rx);
    c.ellipse(x, y, Math.abs(rx), Math.abs(ry), r, 0, TAU);
  }
  function circ(c, x, y, r) { c.moveTo(x + r, y); c.arc(x, y, Math.abs(r), 0, TAU); }
  function capsule(c, x1, y1, x2, y2, r1, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    c.moveTo(x1 + Math.cos(a + Math.PI / 2) * r1, y1 + Math.sin(a + Math.PI / 2) * r1);
    c.arc(x1, y1, r1, a + Math.PI / 2, a - Math.PI / 2 + TAU);
    c.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
  }
  function star(c, x, y, r1, r2, n, rot) {
    const r0 = rot == null ? -Math.PI / 2 : rot;
    for (let i = 0; i < n * 2; i++) {
      const a = r0 + i * Math.PI / n, r = i % 2 ? r2 : r1;
      if (i === 0) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      else c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath();
  }

  // A shaded form: base fill, a shadow plane on the side away from the light, a light edge on
  // the side toward it, and the ink outline. `path` must only add sub-paths (no beginPath).
  const DEF_FORM = {};
  function form(c, path, base, o) {
    o = o || DEF_FORM;
    c.beginPath();
    path(c);
    const inkW = o.ink === 0 ? 0 : (o.ink || LW);
    if (M.flat) {
      c.fillStyle = M.flat;
      c.fill();
      if (inkW) { c.lineWidth = inkW; c.strokeStyle = M.flat; c.stroke(); }
      return;
    }
    if (o.grad) {
      const g = o.grad;
      const gr = c.createLinearGradient(g[2], g[3], g[4], g[5]);
      gr.addColorStop(0, C(g[0]));
      gr.addColorStop(1, C(g[1]));
      c.fillStyle = gr;
    } else c.fillStyle = C(base);
    c.fill();
    const sh = o.sh == null ? 3 : o.sh;
    const rim = M.rim === false ? 0 : (o.rim == null ? 2.5 : o.rim);
    if (sh > 0 || rim > 0) {
      c.save();
      c.clip();
      if (sh > 0) {
        c.beginPath();
        c.rect(-BIG, -BIG, 2 * BIG, 2 * BIG);
        c.translate(LX * sh, LY * sh);
        path(c);
        c.translate(-LX * sh, -LY * sh);
        c.fillStyle = C(o.lo || dk(base));
        c.fill('evenodd');
      }
      if (rim > 0) {
        c.beginPath();
        c.rect(-BIG, -BIG, 2 * BIG, 2 * BIG);
        c.translate(-LX * rim, -LY * rim);
        path(c);
        c.translate(LX * rim, LY * rim);
        c.fillStyle = C(o.hi || lt(base));
        c.fill('evenodd');
      }
      c.restore();
    }
    if (inkW) {
      c.beginPath();
      path(c);
      c.lineWidth = inkW;
      c.strokeStyle = INKC();
      c.stroke();
    }
  }
  // Flat fill with an outline (small details, live parts).
  function flat(c, path, col, inkW) {
    c.beginPath();
    path(c);
    c.fillStyle = C(col);
    c.fill();
    if (inkW !== 0) { c.lineWidth = inkW || LW; c.strokeStyle = INKC(); c.stroke(); }
  }
  function fillP(c, path, col) { c.beginPath(); path(c); c.fillStyle = typeof col === 'string' ? C(col) : col; c.fill(); }
  function strokeP(c, path, col, w) {
    c.beginPath();
    path(c);
    c.lineWidth = w;
    c.strokeStyle = C(col);
    c.stroke();
  }
  // A limb: one round-jointed tube with ink, base, shadow side and light side.
  function limb(c, pts, w, col, o) {
    o = o || DEF_FORM;
    const inkW = o.ink === 0 ? 0 : (o.ink || LW);
    const path = (dx, dy) => { c.beginPath(); c.moveTo(pts[0] + dx, pts[1] + dy); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i] + dx, pts[i + 1] + dy); };
    if (inkW) { path(0, 0); c.lineWidth = w + inkW * 2; c.strokeStyle = INKC(); c.stroke(); }
    path(0, 0);
    c.lineWidth = w;
    c.strokeStyle = C(col);
    c.stroke();
    if (M.flat) return;
    path(-LX * w * 0.26, -LY * w * 0.26);
    c.lineWidth = w * 0.42;
    c.strokeStyle = C(o.lo || dk(col, 0.32));
    c.stroke();
    if (M.rim !== false && o.rim !== 0) {
      path(LX * w * 0.3, LY * w * 0.3);
      c.lineWidth = Math.max(0.6, w * 0.2);
      c.strokeStyle = C(o.hi || lt(col, 0.45));
      c.stroke();
    }
  }
  function inFrame(c, x, y, a, fn) {
    c.save();
    c.translate(x, y);
    if (a) c.rotate(a);
    fn();
    c.restore();
  }
  // A Greek key (meander) border along x0..x1 at baseline y.
  function meander(c, x0, x1, y, h) {
    const w = h * 1.25;
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    for (let x = x0; x + w * 0.8 <= x1 + 0.01; x += w) {
      c.moveTo(x, y);
      c.lineTo(x, y - h);
      c.lineTo(x + w * 0.78, y - h);
      c.lineTo(x + w * 0.78, y - h * 0.34);
      c.lineTo(x + w * 0.38, y - h * 0.34);
      c.lineTo(x + w * 0.38, y - h * 0.66);
    }
  }

  // =====================================================================================
  // 3. Sprite caches (LRU by pixel budget) and glow sprites
  // =====================================================================================
  const CACHE = new Map();
  let cachePx = 0;
  const MISS = { n: 0, keys: [] };   // sprites rendered (cache misses), for _cacheStats
  // PLAYTEST1 §4.3: the time of the last sprite render (one sprite per display frame for live run draws and pre-warm)
  const RB = { t: -1e9, near: 0 };
  const RB_GAP_MS = 10;
  // RESTYLE: recomputed for the third-person views (the working set is about 10.7 M px, see §15)
  const CACHE_BUDGET = 16e6; // pixels (~64 MB)
  const CACHE_BUDGET_PHONE = 11e6; // phones: iOS caps total canvas memory (a coarse pointer or a page under 600 px)
  const CACHE_BUDGET_PHONE_1X = 5.5e6; // a 1x phone draws its sprites at about a quarter of the pixels
  const PHONE = { v: false, t: -1e9, lo: false };
  function nowMs() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function cacheBudget() {
    const tn = nowMs();
    if (tn - PHONE.t > 1000) {
      PHONE.t = tn;
      try {
        PHONE.v = typeof window !== 'undefined' && ((window.innerWidth > 0 && window.innerWidth < 600) ||
          !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
        PHONE.lo = typeof window !== 'undefined' && (+window.devicePixelRatio || 1) < 1.5;
      } catch (err) { PHONE.v = false; }
    }
    return PHONE.v ? (PHONE.lo ? CACHE_BUDGET_PHONE_1X : CACHE_BUDGET_PHONE) : CACHE_BUDGET;
  }
  // A boss keeps its own share within the budget (DESIGN 14.5: one boss's cache within 24 MB);
  // past it, that boss's least recently used sprites go first.
  const POOL_BUDGET = 6e6;
  const POOLS = ['drakon|'];
  const poolPx = { 'drakon|': 0 };
  const poolOf = (k) => { for (const p of POOLS) if (k.indexOf(p) === 0) return p; return null; };
  function pxAdd(k, d) { cachePx += d; const p = poolOf(k); if (p) poolPx[p] += d; }
  let useT = 0; // refreshed by the public draw calls; stamps the sprites a frame uses
  function cacheGet(key) {
    const e = CACHE.get(key);
    if (e) { CACHE.delete(key); CACHE.set(key, e); e.used = useT; }
    return e;
  }
  function cachePut(key, e) {
    e.key = key;
    e.used = useT;
    CACHE.set(key, e);
    pxAdd(key, e.px);
    const pool = poolOf(key);
    if (pool && poolPx[pool] > POOL_BUDGET) {
      for (const [k, v] of CACHE) {
        if (poolPx[pool] <= POOL_BUDGET) break;
        if (k !== key && k.indexOf(pool) === 0) { CACHE.delete(k); pxAdd(k, -v.px); }
      }
    }
    evictToBudget();
  }
  function evictToBudget() {
    const budget = cacheBudget();
    while (cachePx > budget && CACHE.size > 8) {
      const k = CACHE.keys().next().value;
      const v = CACHE.get(k);
      CACHE.delete(k);
      pxAdd(k, -v.px);
    }
  }
  function cacheDrop(prefix) {
    for (const [k, v] of CACHE) {
      if (k.indexOf(prefix) === 0) { CACHE.delete(k); pxAdd(k, -v.px); }
    }
  }
  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w));
    cv.height = Math.max(1, Math.ceil(h));
    return cv;
  }
  // Render once into an offscreen canvas: box in local units, b = pixels per unit.
  function sprite(key, box, b, render) {
    let e = cacheGet(key);
    if (e) return e;
    const W = Math.ceil(box.w * b) + 2, H = Math.ceil(box.h * b) + 2;
    const cv = makeCanvas(W, H);
    const c = cv.getContext('2d');
    c.setTransform(b, 0, 0, b, -box.x0 * b + 1, -box.y0 * b + 1);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    let extra = null;
    MISS.n++;
    RB.t = nowMs();
    MISS.keys.push(key); if (MISS.keys.length > 40) MISS.keys.shift();
    try { extra = render(c) || null; } catch (err) { report(err); }
    e = { cv, x0: box.x0 - 1 / b, y0: box.y0 - 1 / b, w: W / b, h: H / b, px: W * H, extra, sil: null };
    cachePut(key, e);
    return e;
  }
  function blit(c, e, x, y, s) {
    if (!e.cv.width) return;   // released by trimCharsCaches while a stale reference still held it
    c.drawImage(e.cv, x + e.x0 * s, y + e.y0 * s, e.w * s, e.h * s);
  }
  function silOf(e) {
    if (!e.sil) {
      const cv = makeCanvas(e.cv.width, e.cv.height);
      const c = cv.getContext('2d');
      c.drawImage(e.cv, 0, 0);
      c.globalCompositeOperation = 'source-in';
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, cv.width, cv.height);
      e.sil = cv;
      const sp = cv.width * cv.height;   // fixer: the silhouette's own px (e.px may already hold rims)
      if (e.key) pxAdd(e.key, sp); else cachePx += sp;
      e.px += sp;
    }
    return e.sil;
  }
  // fixer: a duel hit flash with no extra canvas: the sprite drawn again over itself additively ('lighter'), twice,
  // which washes its colours toward white while the ink stays dark (no white twin, no silhouette, no px)
  function blitFlash(c, e, x, y, s, a) {
    if (a <= 0.01 || !e.cv.width) return;
    const ga = c.globalAlpha, op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = ga * clamp(a, 0, 1);
    c.drawImage(e.cv, x + e.x0 * s, y + e.y0 * s, e.w * s, e.h * s);
    c.globalAlpha = ga * clamp(a * 0.7, 0, 1);
    c.drawImage(e.cv, x + e.x0 * s, y + e.y0 * s, e.w * s, e.h * s);
    c.globalAlpha = ga; c.globalCompositeOperation = op;
  }
  function blitSil(c, e, x, y, s, a) {
    if (a <= 0.01) return;
    const ga = c.globalAlpha;
    c.globalAlpha = ga * clamp(a, 0, 1);
    c.drawImage(silOf(e), x + e.x0 * s, y + e.y0 * s, e.w * s, e.h * s);
    c.globalAlpha = ga;
  }
  // the hero's sticker rim: the sprite's white silhouette dilated by `css` CSS px, under the sprite itself, so the
  // player's chariot and runner stand out from the road and from any crowd. The dilated rim is built once per sprite
  // (8 offset stamps on its own canvas) and cached beside it, so a frame costs one extra drawImage per sprite.
  const RIM_D = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];
  function rimOf(e, rp) {
    // kept per rim width (at most 3 widths a sprite: the hero's scale moves a little as it steers)
    const R0 = e.rims || (e.rims = []);
    for (let i = 0; i < R0.length; i++) if (R0[i].rp === rp && R0[i].cv.width) return R0[i].cv;
    const sil = silOf(e);
    const cv = makeCanvas(sil.width + 2 * rp, sil.height + 2 * rp);
    const c = cv.getContext('2d');
    c.globalAlpha = 0.92;
    for (let i = 0; i < 8; i++) c.drawImage(sil, rp + RIM_D[i][0] * rp, rp + RIM_D[i][1] * rp);
    c.drawImage(sil, rp, rp);
    // the sprite itself baked on top: a rimmed sprite is one drawImage a frame, not two
    c.globalAlpha = 1;
    c.drawImage(e.cv, rp, rp);
    const px = cv.width * cv.height;
    if (R0.length >= 3) { const old = R0.shift(); if (e.key) pxAdd(e.key, -old.px); else cachePx -= old.px; e.px -= old.px; old.cv.width = 0; }
    R0.push({ rp, cv, px });
    if (e.key) pxAdd(e.key, px); else cachePx += px;
    e.px += px;
    // fixer: the silhouette was only needed to build the rim: free it (a third of a rimmed sprite's px)
    if (e.sil) { const sp = e.sil.width * e.sil.height; if (e.key) pxAdd(e.key, -sp); else cachePx -= sp; e.px -= sp; e.sil.width = 0; e.sil.height = 0; e.sil = null; }
    // integrator: a rim grows a cached sprite after its put; keep the LRU inside the budget (the sprite itself is the most
    // recently used, so it is not the one dropped)
    if (e.key && CACHE.get(e.key) === e) evictToBudget();
    return cv;
  }
  /** Draws the sprite with its rim (baked together); false when there is no rim to draw (the caller blits as usual). */
  function blitRim(c, e, x, y, s, css) {
    if (!(css > 0) || !e || !e.cv || !e.cv.width) return false;
    // the width is fixed in the sprite's own units (about css x 0.8 units: the hero is drawn near 1.2-1.6 CSS px a
    // unit), so each sprite needs one rim canvas, never rebuilt as the chariot's scale wobbles
    const sp = e.cv.width / e.w;                       // sprite px per unit
    const rp = clamp(Math.round(css * 0.8 * sp), 1, 12);
    const rc = rimOf(e, rp);
    const ru = rp / sp;                                // the rim in units
    c.drawImage(rc, x + (e.x0 - ru) * s, y + (e.y0 - ru) * s, (e.w + 2 * ru) * s, (e.h + 2 * ru) * s);
    return true;
  }
  function pxScale(ctx) {
    if (ctx && ctx.getTransform) {
      const m = ctx.getTransform();
      const d = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      if (d > 0 && isFinite(d)) return d;
    }
    return (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  }
  function bucketOf(need) {
    if (need <= 0.55) return 0.5;
    if (need <= 0.78) return 0.75;
    if (need <= 1.02) return 1;
    return Math.min(4, Math.ceil(need * 2 - 0.12) / 2);
  }

  const GLOWS = new Map();
  function glowSprite(col) {
    let g = GLOWS.get(col);
    if (g) return g;
    g = makeCanvas(64, 64);
    const c = g.getContext('2d');
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(col, 1));
    gr.addColorStop(0.3, rgba(col, 0.5));
    gr.addColorStop(0.65, rgba(col, 0.14));
    gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    GLOWS.set(col, g);
    return g;
  }
  let glowCount = 0; // per-frame budget (DESIGN 14.7: at most 40 glows a frame)
  let glowFrameT = -1;
  function glow(c, x, y, r, col, a) {
    if (a <= 0.01 || r <= 0) return;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (now - glowFrameT > 8) { glowFrameT = now; glowCount = 0; }
    if (glowCount >= 40) return;
    glowCount++;
    const op = c.globalCompositeOperation, ga = c.globalAlpha;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = ga * clamp(a, 0, 1);
    c.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2);
    c.globalCompositeOperation = op;
    c.globalAlpha = ga;
  }
  // a big glow (a boss's thrall aura covers a third of a phone screen): only the texture's inner 82% is drawn, the
  // outer ring being under 2.5% of the colour, so the blended area is a third smaller and the look the same
  const GLOW_CROP = 0.82;
  function glowCore(c, x, y, r, col, a) {
    if (a <= 0.01 || r <= 0) return;
    const op = c.globalCompositeOperation, ga = c.globalAlpha;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = ga * clamp(a, 0, 1);
    const g = glowSprite(col), h = 32 * GLOW_CROP, rr = r * GLOW_CROP;
    c.drawImage(g, 32 - h, 32 - h, 2 * h, 2 * h, x - rr, y - rr, rr * 2, rr * 2);
    c.globalCompositeOperation = op;
    c.globalAlpha = ga;
  }
  let AURA = null;
  function auraSprite() {
    if (AURA) return AURA;
    AURA = makeCanvas(128, 128);
    const c = AURA.getContext('2d');
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(26,20,32,1)');
    gr.addColorStop(0.45, 'rgba(26,20,32,0.75)');
    gr.addColorStop(0.75, 'rgba(26,20,32,0.3)');
    gr.addColorStop(1, 'rgba(26,20,32,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
    return AURA;
  }

  let reported = 0;
  function report(err) {
    if (reported < 4 && typeof console !== 'undefined') {
      reported++;
      console.warn('[art_chars]', err && err.message ? err.message : err);
    }
  }

  // =====================================================================================
  // 4. The runner rig (DESIGN 4.0: 60 u tall, head r 6.5, 2 u ink, 1.5 u light rim)
  // =====================================================================================
  const V = (x, y) => ({ x, y });
  function rotP(px, py, a) {
    const s = Math.sin(a), co = Math.cos(a);
    return V(px * co - py * s, px * s + py * co);
  }
  function addP(a, b) { return V(a.x + b.x, a.y + b.y); }
  function ik(ax, ay, tx, ty, l1, l2, sgn) {
    let dx = tx - ax, dy = ty - ay;
    let d = Math.hypot(dx, dy) || 0.001;
    const max = (l1 + l2) * 0.999;
    if (d > max) { tx = ax + dx / d * max; ty = ay + dy / d * max; dx = tx - ax; dy = ty - ay; d = max; }
    const dd = Math.max(d, Math.abs(l1 - l2) + 0.05);
    const phi = Math.atan2(dy, dx);
    const ca = clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1);
    const al = Math.acos(ca) * (sgn || 1);
    return { e: V(ax + Math.cos(phi + al) * l1, ay + Math.sin(phi + al) * l1), h: V(tx, ty) };
  }

  const FACE = [0, -6.6, 3.8, -5.6, 6.0, -3.2, 6.5, -1.4, 7.7, 0.8, 6.4, 1.9, 6.7, 3.3, 5.6, 4.8, 3.5, 6.4, 0.5, 6.3, -2.6, 4.8, -5.2, 2.6, -6.5, -0.8, -5.6, -4.4, -3.1, -6.3];

  // Stances: where the hip sits and where the feet go (relative to the hip).
  function stanceOf(st, h, P) {
    switch (st) {
      case 'crouch': return { hip: V(-1, -17.5 * h), fF: [7, 17.5 * h], fB: [-5.5, 17.5 * h] };
      case 'tuck': return { hip: V(0, -27 * h), fF: [9, 9], fB: [4, 12] };
      case 'stride': return { hip: V(0, -26 * h), fF: [10, 22 * h], fB: [-11, 21 * h] };
      case 'buckle': return { hip: V(-2, -21 * h), fF: [9, 21 * h], fB: [-8, 19 * h] };
      case 'sprawl': return { hip: V(0, -27 * h), fF: [12, 18], fB: [-12, 17] };
      case 'sit': return { hip: V(0, 0), fF: [12, 13], fB: [10, 14.5] };
      case 'side': return { hip: V(0, 0), fF: [12.5, 14], fB: [9.5, 16] };
      case 'astride': return { hip: V(0, 0), fF: [3.5, 21], fB: null };
      case 'low': return { hip: V(0, 0), fF: [-1, 15], fB: null };
      case 'perch': {
        const k = P.kick || 0;
        return { hip: V(0, 0), fF: [10 + k * 4, 14 - k * 3], fB: [9 - k * 3, 15 + k * 2] };
      }
      case 'stand':
      default: return { hip: V(0, -27 * h), fF: [3.5, 27.3 * h], fB: [-4.5, 27.1 * h] };
    }
  }
  function rig(D, P) {
    const h = D.h || 1;
    const lean = P.lean || 0;
    const S = stanceOf(P.st || 'stand', h, P);
    const hip = S.hip;
    const fF = P.fF || S.fF, fB = P.fB === undefined ? S.fB : P.fB;
    const TL = 13.8 * h;
    const J = { h, lean, hip, st: P.st || 'stand' };
    if (fF) { const r = ik(hip.x + 1, hip.y, hip.x + 1 + fF[0], hip.y + fF[1], TL, TL, -1); J.kF = r.e; J.ftF = r.h; }
    if (fB) { const r = ik(hip.x - 1.5, hip.y, hip.x - 1.5 + fB[0], hip.y + fB[1], TL, TL, -1); J.kB = r.e; J.ftB = r.h; }
    J.sh = addP(hip, rotP(0, -18 * h, lean));
    J.neck = addP(hip, rotP(1, -21 * h, lean));
    const tilt = P.tilt || 0;
    J.head = addP(J.neck, rotP(1.2, -6.2, lean + tilt));
    J.headA = lean + tilt;
    const sf = D.shF || [-1, -16.3], sb = D.shB || [2.5, -17.2];
    J.shF = addP(hip, rotP(sf[0], sf[1] * h, lean));
    J.shB = addP(hip, rotP(sb[0], sb[1] * h, lean));
    const UA = 10.5 * h, FA = 10 * h;
    const hF = P.hF || [6, 14], hB = P.hB || [5, 14];
    let r = ik(J.shF.x, J.shF.y, J.shF.x + hF[0], J.shF.y + hF[1], UA, FA, P.eF || 1);
    J.elF = r.e; J.hdF = r.h;
    r = ik(J.shB.x, J.shB.y, J.shB.x + hB[0], J.shB.y + hB[1], UA, FA, P.eB || 1);
    J.elB = r.e; J.hdB = r.h;
    return J;
  }
  // map a point from the head frame into figure space
  function headPt(J, x, y) { return addP(J.head, rotP(x, y, J.headA)); }
  function torsoPt(J, x, y) { return addP(J.hip, rotP(x, y, J.lean)); }
  function inTorso(c, J, fn) { inFrame(c, J.hip.x, J.hip.y, J.lean, fn); }
  function inHead(c, J, fn) { inFrame(c, J.head.x, J.head.y, J.headA, fn); }

  function farCol(col) { return mix(col, '#2A1A26', 0.2); }

  // A muscled limb: spindles from joint to joint (each with its belly at `peak` along the
  // bone), inked once as one silhouette so the joints read as one arm or leg, not as beads.
  function spindle(a, b, wMax, wEnd, peak) {
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const hs = wEnd * 0.55, hb = wMax * 0.62, he = wEnd * 0.48;
    const P = [-hs * 0.7, 0, 0, -hs, L * peak, -hb, L, -he, L + he * 0.7, 0, L, he, L * (peak + 0.08), hb * 0.88, 0, hs];
    const co = Math.cos(ang), si = Math.sin(ang);
    const Q = [];
    for (let i = 0; i < P.length; i += 2) Q.push(a.x + P[i] * co - P[i + 1] * si, a.y + P[i] * si + P[i + 1] * co);
    return (cc) => smooth(cc, Q);
  }
  function brawnyLimb(c, parts, col, cap) {
    const all = (cc) => { for (const p of parts) p(cc); if (cap) circ(cc, cap[0], cap[1], cap[2]); };
    if (LW) { c.beginPath(); all(c); c.lineWidth = LW * 2; c.strokeStyle = INKC(); c.stroke(); }
    for (const p of parts) form(c, p, col, { sh: 1.5, rim: 1.2, ink: 0 });
    if (cap) form(c, (cc) => circ(cc, cap[0], cap[1], cap[2]), col, { sh: 1.3, rim: 1.2, ink: 0 });
    // one soft crease where the muscle meets the joint
    if (!M.flat && parts.length > 1) strokeP(c, parts[parts.length - 1], dk(col, 0.25), 0.6);
  }
  function drawLeg(c, D, J, side) {
    const k = side === 'F' ? J.kF : J.kB, f = side === 'F' ? J.ftF : J.ftB;
    if (!k || !f) return;
    const far = side === 'B';
    const hip = far ? V(J.hip.x - 1.5, J.hip.y) : V(J.hip.x + 1, J.hip.y);
    const skin = far ? farCol(D.legSkin || D.skin) : (D.legSkin || D.skin);
    const w = (D.legW || 4) * (far ? 0.95 : 1);
    if (D.brawny) {
      brawnyLimb(c, [spindle(k, f, w * 1.18, w * 0.72, 0.28), spindle(hip, k, w * 1.38, w * 0.95, 0.4)], skin);
    } else limb(c, [hip.x, hip.y, k.x, k.y, f.x, f.y], w, skin);
    if (D.greave) {
      const g = far ? farCol(D.greave) : D.greave;
      limb(c, [lerp(k.x, f.x, 0.12), lerp(k.y, f.y, 0.12), lerp(k.x, f.x, 0.86), lerp(k.y, f.y, 0.86)], w + 1.2, g, { hi: '#F7DCA0' });
    }
    // sandal / foot
    const sand = far ? farCol(D.sandal || '#6B4423') : (D.sandal || '#6B4423');
    const a = Math.atan2(f.y - k.y, f.x - k.x) - Math.PI / 2;
    inFrame(c, f.x, f.y, a * 0.35, () => {
      form(c, (cc) => smooth(cc, [-2.2, -1.6, 1.2, -2.2, 4.6, -0.8, 5.0, 0.9, -2.4, 1.1]), sand, { sh: 1, rim: 0.9, ink: 1.4 });
    });
    if (!D.greave && D.straps !== false) {
      strokeP(c, (cc) => {
        for (let i = 1; i <= 3; i++) {
          const t = 0.62 + i * 0.1;
          const px = lerp(k.x, f.x, t), py = lerp(k.y, f.y, t);
          cc.moveTo(px - w * 0.55, py - 0.6); cc.lineTo(px + w * 0.55, py + 0.6);
        }
      }, sand, 0.9);
    }
  }
  function drawArm(c, D, J, side) {
    const sh = side === 'F' ? J.shF : J.shB, el = side === 'F' ? J.elF : J.elB, hd = side === 'F' ? J.hdF : J.hdB;
    const far = side === 'B';
    const skin = far ? farCol(D.skin) : D.skin;
    const w = (D.armW || 3.4) * (far ? 0.94 : 1);
    if (D.sleeveFull) {
      const sl = far ? farCol(D.sleeveFull) : D.sleeveFull;
      limb(c, [sh.x, sh.y, el.x, el.y, lerp(el.x, hd.x, 0.82), lerp(el.y, hd.y, 0.82)], w + 1.4, sl);
    } else if (D.brawny) {
      // forearm thick at the elbow, a bulging biceps over it, a round deltoid cap on top
      brawnyLimb(c, [spindle(el, hd, w * 1.12, w * 0.74, 0.26), spindle(sh, el, w * 1.3, w * 0.86, 0.46)], skin, [sh.x + (el.x - sh.x) * 0.08, sh.y + (el.y - sh.y) * 0.08, w * 0.74]);
    } else {
      limb(c, [sh.x, sh.y, el.x, el.y, hd.x, hd.y], w, skin);
      if (D.sleeve) {
        const sl = far ? farCol(D.sleeve) : D.sleeve;
        limb(c, [sh.x, sh.y, lerp(sh.x, el.x, 0.5), lerp(sh.y, el.y, 0.5)], w + 1.8, sl);
      }
    }
    if (D.armband) {
      const bx = lerp(sh.x, el.x, 0.55), by = lerp(sh.y, el.y, 0.55);
      const a = Math.atan2(el.y - sh.y, el.x - sh.x);
      inFrame(c, bx, by, a, () => form(c, (cc) => cc.rect(-1.2, -w * 0.62, 2.4, w * 1.24), far ? farCol(D.armband) : D.armband, { sh: 0.6, rim: 0.6, ink: 1 }));
    }
    if (D.bracelet) {
      const bx = lerp(el.x, hd.x, 0.78), by = lerp(el.y, hd.y, 0.78);
      const a = Math.atan2(hd.y - el.y, hd.x - el.x);
      inFrame(c, bx, by, a, () => form(c, (cc) => cc.rect(-0.8, -w * 0.58, 1.6, w * 1.16), D.bracelet, { sh: 0, rim: 0.5, ink: 0.9 }));
    }
    form(c, (cc) => circ(cc, hd.x, hd.y, w * 0.56), skin, { sh: 0.8, rim: 0.7, ink: 1.4 });
  }

  function eyeDots(c, D, P) {
    if (M.flat) return;
    if (M.thrall) {
      c.fillStyle = TEAL;
      c.beginPath(); circ(c, 1.9, -0.6, 2.0); circ(c, 5.3, -0.8, 1.55); c.fill();
      c.fillStyle = '#EFFFFC';
      c.beginPath(); circ(c, 1.9, -0.6, 0.8); circ(c, 5.3, -0.8, 0.6); c.fill();
      return;
    }
    const ey = P.eyes || 'open';
    const ink = C(D.lash || '#1A1012');
    if (ey === 'shut' || ey === 'happy') {
      strokeP(c, (cc) => {
        if (ey === 'shut') { cc.moveTo(2.2, -0.9); cc.lineTo(3.8, -0.3); cc.moveTo(5.0, -1.0); cc.lineTo(6.2, -0.4); }
        else { cc.moveTo(2.0, -0.2); cc.quadraticCurveTo(3.0, -1.6, 4.0, -0.2); cc.moveTo(5.0, -0.3); cc.quadraticCurveTo(5.7, -1.4, 6.4, -0.3); }
      }, D.lash || '#1A1012', 0.75);
    } else if (ey === 'x') {
      strokeP(c, (cc) => { cc.moveTo(2.2, -1.6); cc.lineTo(3.8, 0.2); cc.moveTo(3.8, -1.6); cc.lineTo(2.2, 0.2); }, '#1A1012', 0.7);
    } else {
      c.fillStyle = '#F6F0E6';
      c.beginPath(); ell(c, 3.0, -0.7, 1.05, 1.2, 0); ell(c, 5.75, -0.8, 0.7, 1.1, 0); c.fill();
      c.fillStyle = C(D.iris || '#2A1A14');
      c.beginPath(); ell(c, 3.35, -0.6, 0.78, 1.0, 0); ell(c, 5.95, -0.7, 0.55, 0.92, 0); c.fill();
      c.fillStyle = ink;
      c.beginPath(); circ(c, 3.45, -0.6, 0.42); circ(c, 6.0, -0.7, 0.32); c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath(); circ(c, 3.1, -1.05, 0.3); c.fill();
      strokeP(c, (cc) => { cc.moveTo(1.8, -1.5); cc.quadraticCurveTo(3.1, -2.3, 4.3, -1.6); cc.moveTo(5.1, -1.7); cc.quadraticCurveTo(5.9, -2.2, 6.6, -1.5); }, D.lash || '#1A1012', 0.55);
    }
    // brows
    const browCol = D.brow || D.hair || '#2A1A10';
    const bu = P.brow === 'angry' ? 0.6 : P.brow === 'up' ? -0.6 : 0;
    strokeP(c, (cc) => {
      cc.moveTo(1.7, -2.7 - bu * 0.2); cc.quadraticCurveTo(3.0, -3.4 - bu * 0.5, 4.3, -2.8 + bu);
      cc.moveTo(5.2, -2.9 + bu); cc.quadraticCurveTo(5.9, -3.3 - bu * 0.3, 6.5, -2.8);
    }, browCol, D.browW || 0.8);
    if (D.kohl) {
      strokeP(c, (cc) => { cc.moveTo(2.0, -0.4); cc.lineTo(0.8, -0.1); cc.moveTo(6.6, -1.0); cc.lineTo(7.3, -1.5); cc.moveTo(2.1, 0.4); cc.quadraticCurveTo(3.4, 1.0, 4.3, 0.3); }, '#FFC24A', 0.5);
    }
  }
  function mouthOf(c, D, P) {
    if (M.flat) return;
    const m = M.thrall ? 'grim' : (P.mouth || D.mouth || 'line');
    const lip = D.lip || mix(D.skin, '#7A2A2A', 0.45);
    const dark = '#3A1418';
    switch (m) {
      case 'smile': strokeP(c, (cc) => { cc.moveTo(4.4, 3.1); cc.quadraticCurveTo(5.4, 4.2, 6.4, 3.2); }, lip, 0.8); break;
      case 'grin':
        fillP(c, (cc) => { cc.moveTo(3.8, 2.9); cc.quadraticCurveTo(5.2, 5.3, 6.6, 3.0); cc.quadraticCurveTo(5.2, 3.6, 3.8, 2.9); }, dark);
        fillP(c, (cc) => { cc.moveTo(4.1, 3.1); cc.quadraticCurveTo(5.2, 3.9, 6.3, 3.2); cc.lineTo(6.2, 3.55); cc.quadraticCurveTo(5.2, 4.0, 4.2, 3.4); }, '#FFF8EE');
        break;
      case 'open': fillP(c, (cc) => ell(cc, 5.4, 3.7, 1.0, 1.25, 0), dark); break;
      case 'o': fillP(c, (cc) => ell(cc, 5.5, 3.6, 0.75, 0.9, 0), dark); break;
      case 'roar':
        fillP(c, (cc) => { cc.moveTo(3.6, 2.6); cc.quadraticCurveTo(5.4, 2.0, 7.0, 2.6); cc.quadraticCurveTo(6.4, 6.4, 4.6, 6.0); cc.closePath(); }, dark);
        fillP(c, (cc) => { cc.moveTo(4.0, 2.7); cc.lineTo(6.7, 2.6); cc.lineTo(6.6, 3.2); cc.lineTo(4.1, 3.3); cc.closePath(); }, '#FFF8EE');
        break;
      case 'smirk': strokeP(c, (cc) => { cc.moveTo(4.4, 3.5); cc.quadraticCurveTo(5.6, 3.6, 6.5, 2.7); }, lip, 0.8); break;
      case 'grim': strokeP(c, (cc) => { cc.moveTo(4.5, 3.6); cc.lineTo(6.3, 3.4); }, '#120C10', 0.7); break;
      case 'sad': strokeP(c, (cc) => { cc.moveTo(4.5, 3.8); cc.quadraticCurveTo(5.4, 3.1, 6.3, 3.7); }, lip, 0.75); break;
      default: strokeP(c, (cc) => { cc.moveTo(4.6, 3.45); cc.quadraticCurveTo(5.5, 3.75, 6.35, 3.3); }, lip, 0.75);
    }
  }
  function drawHead(c, D, J, P) {
    // neck
    const nb = torsoPt(J, 0.8, -17 * J.h), nt = headPt(J, -0.8, 4.2);
    limb(c, [nb.x, nb.y, nt.x, nt.y], D.neckW || 4.6, D.skin, { rim: 0 });
    inHead(c, J, () => {
      if (D.hairBack) D.hairBack(c, P, D, J);
      form(c, (cc) => smooth(cc, D.face || FACE), D.skin, { sh: 2.0, rim: 1.9, ink: 1.5 });
      form(c, (cc) => ell(cc, -1.3, 0.7, 1.4, 2.0, 0.1), D.skin, { sh: 0.7, rim: 0, ink: 1 });
      if (D.blush && !M.flat && !M.thrall) fillP(c, (cc) => ell(cc, 3.6, 2.0, 1.5, 0.9, 0), rgba('#E8707A', 0.32));
      eyeDots(c, D, P);
      if (D.beard) D.beard(c, P, D);
      else mouthOf(c, D, P);
      if (D.hairFront) D.hairFront(c, P, D, J);
    });
  }

  // =====================================================================================
  // 5. The nine runners (DESIGN 4.1 to 4.9): looks and props
  // =====================================================================================
  const DEFS = {};

  // ---- props shared by several runners -------------------------------------------------
  function clubShape(c, x, y, ang, len, r1, r2) {
    const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    const ex = x + ca * len, ey = y + sa * len;
    c.moveTo(x + nx * r1, y + ny * r1);
    c.quadraticCurveTo(x + ca * len * 0.6 + nx * r2 * 0.9, y + sa * len * 0.6 + ny * r2 * 0.9, ex + nx * r2, ey + ny * r2);
    c.arc(ex, ey, r2, ang + Math.PI / 2, ang - Math.PI / 2, true);
    c.quadraticCurveTo(x + ca * len * 0.6 - nx * r2 * 0.75, y + sa * len * 0.6 - ny * r2 * 0.75, x - nx * r1, y - ny * r1);
    c.arc(x, y, r1, ang - Math.PI / 2, ang + Math.PI / 2, true);
    c.closePath();
  }
  function drawClub(c, x, y, ang, s) {
    s = s || 1;
    const len = 31 * s, r1 = 1.9 * s, r2 = 4.6 * s;
    const bx = x - Math.cos(ang) * 4 * s, by = y - Math.sin(ang) * 4 * s;
    form(c, (cc) => clubShape(cc, bx, by, ang, len, r1, r2), '#7A4E2A', { sh: 2.2 * s, rim: 1.6 * s, hi: '#B07A48' });
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const knots = [[0.42, 0.7], [0.63, -0.8], [0.82, 0.5]];
    for (const [t, o] of knots) {
      const r = (1.1 + t * 0.9) * s;
      const px = bx + ca * len * t - sa * o * r * 1.6, py = by + sa * len * t + ca * o * r * 1.6;
      form(c, (cc) => circ(cc, px, py, r), '#5A3820', { sh: 0.6, rim: 0.5, ink: 0.9, hi: '#8A6036' });
    }
  }
  function drawBow(c, x, y, len, pull, D) {
    // Recurve bow held at (x,y), vertical; pull 0..1 draws the string back toward the shooter.
    const hl = len / 2;
    const bow = (cc) => {
      cc.moveTo(x - 1.2, y);
      cc.bezierCurveTo(x + 3.6, y - hl * 0.35, x + 2.2, y - hl * 0.85, x - 1.2, y - hl);
      cc.quadraticCurveTo(x - 2.6, y - hl * 1.02, x - 3.0, y - hl * 0.9);
      cc.moveTo(x - 1.2, y);
      cc.bezierCurveTo(x + 3.6, y + hl * 0.35, x + 2.2, y + hl * 0.85, x - 1.2, y + hl);
      cc.quadraticCurveTo(x - 2.6, y + hl * 1.02, x - 3.0, y + hl * 0.9);
    };
    c.lineCap = 'round';
    strokeP(c, bow, INK, 3.6);
    strokeP(c, bow, '#6B4A2B', 2.0);
    if (!M.flat) strokeP(c, (cc) => { cc.moveTo(x + 1.3, y - hl * 0.3); cc.quadraticCurveTo(x + 2.0, y - hl * 0.6, x + 0.6, y - hl * 0.85); }, '#A57A4C', 0.7);
    const nx = x - 3.0 - pull * 12, ny = y;
    strokeP(c, (cc) => { cc.moveTo(x - 3.0, y - hl * 0.9); cc.lineTo(nx, ny); cc.lineTo(x - 3.0, y + hl * 0.9); }, '#F4F1EA', 0.6);
    form(c, (cc) => cc.rect(x - 1.8, y - 2.2, 3.2, 4.4), '#3A2A1C', { sh: 0, rim: 0.5, ink: 0.9 });
    return V(nx, ny);
  }
  function drawArrow(c, x1, y1, x2, y2) {
    strokeP(c, (cc) => { cc.moveTo(x1, y1); cc.lineTo(x2, y2); }, INK, 2.0);
    strokeP(c, (cc) => { cc.moveTo(x1, y1); cc.lineTo(x2, y2); }, '#C9A46A', 0.9);
    const a = Math.atan2(y2 - y1, x2 - x1);
    inFrame(c, x2, y2, a, () => flat(c, (cc) => poly(cc, [2.4, 0, -0.6, -1.3, -0.6, 1.3]), '#D9D2BC', 0.7));
    inFrame(c, x1, y1, a, () => flat(c, (cc) => poly(cc, [1.4, 0, -2.4, -1.6, -1.2, 0, -2.4, 1.6]), '#FFFFFF', 0.6));
  }
  function drawLyre(c, x, y, s, ang) {
    // Golden U-shaped lyre with 5 strings, sound box at the bottom. (x,y) = the box.
    inFrame(c, x, y, ang || 0, () => {
      c.scale(s, s);
      const gold = '#FFD66B';
      // arms
      const armL = (cc) => { cc.moveTo(-3.6, -1.5); cc.bezierCurveTo(-7.5, -6, -6.5, -12, -4.2, -15.5); cc.quadraticCurveTo(-3.0, -17, -4.6, -18.2); };
      const armR = (cc) => { cc.moveTo(3.6, -1.5); cc.bezierCurveTo(7.5, -6, 6.5, -12, 4.2, -15.5); cc.quadraticCurveTo(3.0, -17, 4.6, -18.2); };
      for (const a of [armL, armR]) { strokeP(c, a, INK, 3.8); strokeP(c, a, gold, 2.1); }
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-5.9, -6); cc.quadraticCurveTo(-6.0, -10.5, -4.6, -14.2); }, '#FFF3C4', 0.6);
      // crossbar
      form(c, (cc) => cc.rect(-5.6, -15.6, 11.2, 1.9), '#C9962E', { sh: 0.5, rim: 0.5, ink: 1 });
      // strings
      if (!M.flat) {
        strokeP(c, (cc) => { for (let i = 0; i < 5; i++) { const sx = -2.4 + i * 1.2; cc.moveTo(sx, -14.2); cc.lineTo(sx * 1.15, -1.8); } }, '#FFF6D8', 0.35);
      }
      // sound box (tortoise shell)
      form(c, (cc) => ell(cc, 0, 0, 5.2, 3.2, 0), '#7A5230', { sh: 1.2, rim: 1, ink: 1.3 });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-3, -1); cc.lineTo(-1, 1.5); cc.moveTo(1, -2); cc.lineTo(2.6, 1); }, '#4A3018', 0.5);
    });
  }
  function drawJar(c, x, y, s, o) {
    // Pandora's black-figure pithos, base at (x,y). o: {lid:0..1 open, col, glow}
    o = o || {};
    inFrame(c, x, y, 0, () => {
      c.scale(s, s);
      const terra = o.col || '#C2622D';
      const body = (cc) => smooth(cc, [0, 0, 4.8, -0.6, 8.6, -6, 10.4, -13, 9.6, -20, 6.4, -25.2, 4.6, -26.6, 4.8, -28.6, -4.8, -28.6, -4.6, -26.6, -6.4, -25.2, -9.6, -20, -10.4, -13, -8.6, -6, -4.8, -0.6]);
      form(c, body, terra, { sh: 3, rim: 2, hi: '#E89A6A' });
      // black-figure band
      c.save();
      c.beginPath(); body(c); c.clip();
      fillP(c, (cc) => cc.rect(-12, -19.5, 24, 8), o.band || '#1A1A1A');
      if (!M.flat) {
        // tiny running figures in terracotta
        c.fillStyle = C(terra);
        for (let i = -1; i <= 1; i++) {
          const fx = i * 6.2;
          c.beginPath();
          circ(c, fx + 0.6, -17.6, 0.9);
          poly(c, [fx - 0.4, -16.8, fx + 1.2, -16.8, fx + 2.6, -12.6, fx + 1.6, -12.6, fx + 0.5, -14.6, fx - 1.2, -12.6, fx - 2.2, -12.6]);
          c.fill();
        }
        strokeP(c, (cc) => { cc.moveTo(-12, -20); cc.lineTo(12, -20); cc.moveTo(-12, -11); cc.lineTo(12, -11); }, '#E3A06A', 0.55);
      }
      if (o.cracks && !M.flat) {
        strokeP(c, (cc) => { cc.moveTo(-6, -4); cc.lineTo(-4, -8); cc.lineTo(-5, -11); cc.moveTo(5, -22); cc.lineTo(3, -24); }, SOUL(TEAL), 0.8);
      }
      c.restore();
      // handles
      strokeP(c, (cc) => { cc.moveTo(-6.4, -25); cc.quadraticCurveTo(-11, -26, -9.4, -21); cc.moveTo(6.4, -25); cc.quadraticCurveTo(11, -26, 9.4, -21); }, INK, 2.6);
      strokeP(c, (cc) => { cc.moveTo(-6.4, -25); cc.quadraticCurveTo(-11, -26, -9.4, -21); cc.moveTo(6.4, -25); cc.quadraticCurveTo(11, -26, 9.4, -21); }, terra, 1.2);
      // lid
      const lo = o.lid || 0;
      inFrame(c, 5.4, -28.6, -lo * 1.0, () => {
        form(c, (cc) => smooth(cc, [-10.8, 0, -10.2, -1.8, -5.4, -2.6, 0, -1.8, 0.4, 0]), terra, { sh: 0.8, rim: 0.8, ink: 1.3 });
        form(c, (cc) => circ(cc, -5.4, -3.2, 1.3), dk(terra, 0.2), { sh: 0.4, rim: 0.4, ink: 1.1 });
      });
    });
  }

  // ---- Alkaios the Bronze ---------------------------------------------------------------
  DEFS.alkaios = {
    // the big one: broad V torso, heavy limbs, thick neck (DESIGN 4.1)
    h: 1.1, skin: '#C98B5B', hair: '#1B120C', iris: '#2A1A10', armW: 6.6, legW: 6.4, neckW: 8.6, brawny: true,
    shF: [-3.4, -17.2], shB: [5.2, -18.4], armband: '#C9862B', sandal: '#6B4423', browW: 1.2,
    ride: { hF: [10, 11], hB: [4, -3], eB: 1, tool: -2.2 },
    back(c, J, P) {
      const f = (P.ph || 0) * TAU, sp = P.wind == null ? 1 : P.wind;
      const a = Math.sin(f) * 3.0, b = Math.sin(f + 2.1) * 3.4, d = Math.sin(f + 4.2) * 2.6;
      inTorso(c, J, () => {
        // the red cloak: three fluttering points off the shoulders
        const cloak = (cc) => {
          cc.moveTo(-5, -23);
          cc.bezierCurveTo(-14, -24, -23, -20 + a * 0.5, -31 * sp, -14 + a);
          cc.quadraticCurveTo(-27 * sp, -8.5 + b * 0.5, -34 * sp, -3 + b);
          cc.quadraticCurveTo(-27 * sp, 2 + d * 0.5, -30 * sp, 8 + d);
          cc.bezierCurveTo(-21, 6.5 + d * 0.4, -13, 3.5, -7, 0.5);
          cc.closePath();
        };
        form(c, cloak, '#B0302A', { sh: 4, rim: 2.4, hi: '#E0624E', lo: '#6E1A1C' });
        if (!M.flat) {
          strokeP(c, (cc) => {
            cc.moveTo(-11, -19); cc.quadraticCurveTo(-20, -15 + a * 0.4, -27 * sp, -9 + b * 0.5);
            cc.moveTo(-10, -9); cc.quadraticCurveTo(-18, -5 + d * 0.3, -26 * sp, 2 + d * 0.6);
          }, '#7A1E20', 1.1);
        }
      });
    },
    behind(c, J, P) { drawClub(c, J.hdB.x, J.hdB.y, P.tool == null ? -2.2 : P.tool, 1.08); },
    lower(c, J) {
      inTorso(c, J, () => {
        // five leather pteruges and the belt
        const xs = [-7.4, -3.8, -0.2, 3.4, 7.0];
        xs.forEach((x, i) => {
          inFrame(c, x, -1.5, x * 0.025, () => form(c, (cc) => { cc.moveTo(-1.9, 0); cc.lineTo(1.9, 0); cc.lineTo(1.9, 9.4); cc.quadraticCurveTo(0, 11.2, -1.9, 9.4); cc.closePath(); }, i % 2 ? '#5E3A1E' : '#6B4423', { sh: 1.1, rim: 1.2, ink: 1.4, hi: '#9A6A40' }));
        });
        form(c, (cc) => cc.rect(-8.6, -3.4, 17.6, 3.6), '#8A5A1E', { sh: 0.8, rim: 0.9, ink: 1.4 });
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        // bronze muscle cuirass: broad shoulders tapering to the waist
        const cu = (cc) => smooth(cc, [-7.4, 0.4, -10.2, -6.6, -14.0, -13.6, -14.0, -19.8, -9.0, -23.8, 3.8, -24.0, 11.8, -21.8, 15.2, -15.8, 13.0, -9.0, 9.6, -3.6, 8.0, 0.4]);
        form(c, cu, '#E0A040', { sh: 4.8, rim: 2.6, grad: ['#F0BC62', '#8A5A1E', -6, -23, 8, 1], lo: '#7A4C18', hi: '#FFE3A0' });
        if (!M.flat) {
          // two curved highlight strokes over the chest, then pecs and abs in relief
          strokeP(c, (cc) => { cc.moveTo(0.2, -18.6); cc.quadraticCurveTo(6, -20.6, 12.6, -17.0); cc.moveTo(1.2, -12.6); cc.quadraticCurveTo(6.4, -11.0, 12.0, -13.2); }, '#FFE6A8', 1.2);
          strokeP(c, (cc) => {
            cc.moveTo(1.0, -12.3); cc.quadraticCurveTo(6.4, -10.6, 12.2, -12.9);
            cc.moveTo(4.0, -8.6); cc.quadraticCurveTo(6.6, -7.6, 9.4, -8.6);
            cc.moveTo(3.8, -5.0); cc.quadraticCurveTo(6.2, -4.2, 8.6, -5.0);
            cc.moveTo(6.4, -12.0); cc.lineTo(6.5, -2.4);
          }, '#7A4C18', 0.85);
        }
      });
    },
    chest(c, J) {
      inTorso(c, J, () => {
        const pelt = '#D9A441', pd = '#9A6A22';
        // the pelt's forelegs come over both shoulders and knot at the breastbone
        form(c, (cc) => smooth(cc, [-7.0, -23.8, -1.6, -23.0, 5.2, -18.2, 7.0, -15.0, 4.0, -15.4, -3.4, -19.8], true, 0.8), pelt, { sh: 1.3, rim: 1.1, ink: 1.3, hi: '#F7D589', lo: pd });
        form(c, (cc) => smooth(cc, [10.6, -23.4, 12.6, -20.6, 9.6, -15.6, 6.6, -14.2, 6.4, -16.8, 9.0, -20.6], true, 0.8), dk(pelt, 0.12), { sh: 1, rim: 0.8, ink: 1.3, lo: pd });
        form(c, (cc) => circ(cc, 6.6, -15.4, 2.4), pelt, { sh: 0.9, rim: 0.8, ink: 1.3, lo: pd });
        // two paws hang from the knot, claws out
        for (const [px, py, a] of [[4.8, -10.6, 0.22], [8.6, -10.4, -0.18]]) {
          inFrame(c, px, py, a, () => {
            form(c, (cc) => smooth(cc, [-1.5, -3.8, 1.5, -3.8, 2.5, -0.2, 1.3, 1.9, -1.3, 1.9, -2.5, -0.2]), pelt, { sh: 0.9, rim: 0.7, ink: 1.2, lo: pd });
            if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-0.6, 0.2); cc.lineTo(-0.7, 1.7); cc.moveTo(0.6, 0.2); cc.lineTo(0.7, 1.7); }, '#8A5A1E', 0.6);
            flat(c, (cc) => { for (const x of [-1.2, 0, 1.2]) poly(cc, [x - 0.5, 1.7, x + 0.5, 1.7, x + 0.1, 3.3]); }, '#F3EBDD', 0.5);
          });
        }
      });
    },
    hairBack(c) {
      // the lion's zigzag mane (7 points) framing the hood and falling to the shoulders
      form(c, (cc) => poly(cc, [-1.0, -10.6, -6.0, -14.0, -6.0, -10.4, -12.0, -10.6, -9.6, -6.4, -14.6, -4.2, -10.8, -0.6, -14.8, 3.4, -10.4, 5.4, -13.4, 10.2, -8.0, 9.6, -8.6, 14.4, -3.6, 11.0, -2.4, 4.4, -3.2, -2.4]), '#8A5A1E', { sh: 1.6, rim: 1.4, lo: '#5A3610', hi: '#B07A30' });
    },
    beard(c, P, D) {
      const b = '#1B120C';
      // short curly black beard, six curls
      form(c, (cc) => smooth(cc, [-2.4, 2.2, 0.4, 4.2, 3.0, 5.0, 5.4, 4.4, 7.1, 3.6, 6.9, 6.1, 5.0, 8.3, 1.8, 9.2, -1.4, 7.9, -3.2, 5.0]), b, { sh: 0.8, rim: 0.8, ink: 1.2, hi: '#4A3626' });
      if (!M.flat) {
        strokeP(c, (cc) => {
          const pts = [[-1.0, 5.4], [1.6, 6.4], [4.2, 6.0], [5.8, 5.4], [0.4, 8.0], [3.4, 8.0]];
          for (const [x, y] of pts) { cc.moveTo(x - 0.9, y); cc.arc(x, y, 0.9, Math.PI, TAU); }
        }, '#4A3626', 0.55);
        fillP(c, (cc) => { cc.moveTo(4.6, 2.6); cc.quadraticCurveTo(5.8, 2.2, 7.1, 2.9); cc.quadraticCurveTo(5.8, 3.4, 4.6, 3.2); cc.closePath(); }, b);
      }
      if (P.mouth === 'roar' || P.mouth === 'open' || P.mouth === 'o') mouthOf(c, D, P);
    },
    hairFront(c) {
      const pelt = '#D9A441', pd = '#9A6A22', pl = '#F7D589';
      // ears: rounded triangles set back on the crown
      for (const [ex, ey, a] of [[-5.0, -10.6, -0.55], [-0.8, -12.4, -0.2]]) {
        inFrame(c, ex, ey, a, () => {
          form(c, (cc) => smooth(cc, [-2.5, 1.2, -1.7, -2.3, 0.4, -3.3, 2.3, -1.4, 2.5, 1.4]), pelt, { sh: 1, rim: 0.9, ink: 1.3, hi: pl, lo: pd });
          fillP(c, (cc) => smooth(cc, [-1.2, 0.8, -0.8, -1.6, 0.6, -2.1, 1.4, -0.6, 1.2, 1.0]), '#6B3E14');
        });
      }
      // the lion's head worn as a helmet: crown, brow, long nose bridge, muzzle over the forehead
      const hood = (cc) => smooth(cc, [-9.0, 1.0, -8.8, -5.0, -6.4, -9.8, -2.0, -11.8, 3.0, -11.4, 6.8, -9.8, 9.6, -8.8, 12.6, -8.0, 14.0, -6.2, 13.4, -4.0, 11.6, -3.0, 8.6, -2.6, 5.6, -3.0, 2.6, -3.8, -0.4, -4.4, -3.0, -2.4, -4.0, 2.4, -4.8, 7.4, -7.6, 6.6]);
      form(c, hood, pelt, { sh: 2.2, rim: 1.8, hi: pl, lo: pd });
      if (!M.flat) {
        // muzzle in shadow under the nose, brow ridge, mouth line
        fillP(c, (cc) => smooth(cc, [8.0, -2.8, 9.4, -5.0, 12.8, -5.0, 13.4, -4.0, 11.6, -3.0], true, 0.6), '#C08A30');
        strokeP(c, (cc) => { cc.moveTo(4.2, -9.2); cc.quadraticCurveTo(6.4, -10.6, 8.8, -9.2); }, '#7A4C18', 0.95);
        strokeP(c, (cc) => { cc.moveTo(13.0, -4.6); cc.quadraticCurveTo(11.6, -3.6, 9.0, -3.6); }, '#6B3E14', 0.7);
        fillP(c, (cc) => { circ(cc, 10.2, -5.6, 0.35); circ(cc, 11.2, -5.0, 0.35); circ(cc, 9.4, -4.8, 0.35); }, '#7A4C18');
      }
      // dark nose pad at the tip of the muzzle and a narrow lion eye
      fillP(c, (cc) => smooth(cc, [11.8, -8.0, 14.2, -7.4, 13.8, -5.6, 12.4, -6.2], true, 0.7), '#3A2410');
      fillP(c, (cc) => ell(cc, 6.4, -7.8, 1.5, 0.75, -0.25), '#2A1A10');
      // fangs hanging over his brow
      flat(c, (cc) => { poly(cc, [10.6, -3.4, 11.9, -3.4, 11.2, -1.0]); poly(cc, [7.6, -2.9, 8.8, -2.9, 8.2, -0.8]); }, '#F3EBDD', 0.6);
    }
  };

  // ---- Deianira of Calydon --------------------------------------------------------------
  DEFS.deianira = {
    h: 1.06, skin: '#F0D6C0', hair: '#17121A', iris: '#C8892A', armW: 3.3, legW: 3.6, blush: true, bracelet: '#E0B050',
    shF: [-1.2, -16.4], shB: [2.2, -17.2],
    ride: { hF: [3.5, 15], hB: [9, 9] },
    hairBack(c) {
      form(c, (cc) => smooth(cc, [1.0, -7.4, -4.6, -6.6, -7.6, -2.4, -7.2, 2.6, -4.4, 5.6, -2.0, 4.0, -3.0, -1.0]), '#17121A', { sh: 1.4, rim: 1.4, hi: '#4A4258' });
    },
    hairFront(c) {
      form(c, (cc) => smooth(cc, [6.0, -3.6, 4.4, -6.6, 0.0, -7.6, -4.6, -6.6, -6.8, -2.8, -5.6, 1.2, -3.4, 2.4, -2.6, -1.2, -0.6, -3.6, 2.8, -4.4]), '#17121A', { sh: 1.4, rim: 1.4, hi: '#4E465E' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-4.2, -6.2); cc.quadraticCurveTo(0.6, -7.8, 4.6, -5.2); }, '#E0B050', 0.8);
    },
    lower(c, J) {
      inTorso(c, J, () => {
        const sk = (cc) => smooth(cc, [-6.2, -2, 6.6, -2, 9.0, 9, 10.6, 23, 9.6, 28.4, -0.4, 29.0, -9.6, 28.4, -10.6, 22, -8.4, 8]);
        form(c, sk, '#5B2A86', { sh: 4, rim: 2.2, hi: '#8A5AB8', lo: '#38184F' });
        if (!M.flat) {
          strokeP(c, (cc) => { cc.moveTo(1, 2); cc.quadraticCurveTo(2.5, 15, 1.6, 27.5); cc.moveTo(-5, 4); cc.quadraticCurveTo(-6.5, 16, -6.4, 27.6); cc.moveTo(6, 6); cc.quadraticCurveTo(8, 17, 7.4, 27.6); }, '#3F1C5E', 0.8);
          c.save(); c.beginPath(); sk(c); c.clip();
          strokeP(c, (cc) => meander(cc, -11, 11, 27.2, 2.4), '#E0B050', 0.6);
          c.restore();
        }
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-6.2, -0.6, -7.4, -9.4, -6.8, -17.4, -3.0, -20.2, 3.6, -20.2, 7.2, -16.4, 7.6, -9.2, 6.4, -0.6]), '#5B2A86', { sh: 3.2, rim: 2.2, hi: '#8A5AB8', lo: '#38184F' });
        // overfold (apoptygma) with the gold meander border
        form(c, (cc) => smooth(cc, [-7.2, -12.6, 7.4, -12.6, 8.4, -6.4, -7.8, -6.4], true, 0.3), '#6C3598', { sh: 1.4, rim: 1.2, hi: '#9A6CC6', ink: 1.3 });
        if (!M.flat) strokeP(c, (cc) => meander(cc, -7.4, 8.2, -6.9, 1.6), '#E0B050', 0.5);
        form(c, (cc) => cc.rect(-6.6, -4.4, 13.6, 2.0), '#E0B050', { sh: 0.6, rim: 0.6, ink: 1.1 });
        // the green vial at the belt
        form(c, (cc) => smooth(cc, [5.6, -2.8, 7.2, -2.8, 7.8, 0.6, 6.4, 1.8, 5.0, 0.6]), GLW('#4CD24C'), { sh: 0.6, rim: 0.6, ink: 1.1 });
        flat(c, (cc) => cc.rect(5.8, -3.8, 1.2, 1.2), '#8A5A1E', 0.7);
      });
    },
    shoulder(c, J) {
      // gold-wrapped braid over the near shoulder, down the chest (silhouette key); drawn
      // over the near arm so it reads in every pose, on the mount too
      const st = headPt(J, -3.4, 4.6);
      const pts = [];
      const end = torsoPt(J, 1.6, -4.6);
      const mid = torsoPt(J, -1.8, -17.2);
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        const x = (1 - t) * (1 - t) * st.x + 2 * (1 - t) * t * mid.x + t * t * end.x;
        const y = (1 - t) * (1 - t) * st.y + 2 * (1 - t) * t * mid.y + t * t * end.y;
        pts.push([x, y]);
      }
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i];
        const nx = pts[Math.min(i + 1, pts.length - 1)], px = pts[Math.max(i - 1, 0)];
        const a = Math.atan2(nx[1] - px[1], nx[0] - px[0]);
        const r = 2.7 - i * 0.13;
        form(c, (cc) => ell(cc, x, y, r * 1.05, r * 0.82, a + (i % 2 ? 0.5 : -0.5)), '#17121A', { sh: 0.7, rim: 0.9, ink: 1.2, hi: '#5A5270' });
        if (i === 2 || i === 4 || i === 6) form(c, (cc) => ell(cc, x, y, 1.1, r * 1.0, a), '#F2C46D', { sh: 0.3, rim: 0.3, ink: 0.8 });
      }
      const tip = pts[pts.length - 1];
      strokeP(c, (cc) => { cc.moveTo(tip[0], tip[1]); cc.lineTo(tip[0] + 0.6, tip[1] + 3.2); cc.moveTo(tip[0] - 0.6, tip[1]); cc.lineTo(tip[0] - 0.8, tip[1] + 2.8); }, '#17121A', 1.1);
    },
    front(c, J, P) {
      // the folded robe of Nessus, glowing venom green
      const hx = J.hdB.x, hy = J.hdB.y;
      const R = P.robeUp ? -1 : 1;
      const g = GLW('#7CFF6B');
      form(c, (cc) => smooth(cc, [hx - 5.6, hy - 2.2 * R, hx + 4.8, hy - 3.2 * R, hx + 6.6, hy + 0.6 * R, hx + 5.4, hy + 4.6 * R, hx - 4.4, hy + 5.0 * R, hx - 6.4, hy + 1.6 * R]), mix(g, '#FFFFFF', 0.22), { sh: 1.8, rim: 1.4, lo: mix(g, '#1A6A1A', 0.5), hi: '#F2FFE8' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(hx - 4.8, hy + 1.2 * R); cc.quadraticCurveTo(hx, hy + 2.4 * R, hx + 5.2, hy + 0.8 * R); cc.moveTo(hx - 3.4, hy - 0.8 * R); cc.lineTo(hx + 3.0, hy - 1.4 * R); }, mix(g, '#1A6A1A', 0.55), 0.7);
      return { glow: [hx, hy + 1, 16, g] };
    }
  };

  // ---- Atalanta the Swift --------------------------------------------------------------
  DEFS.atalanta = {
    h: 1.0, skin: '#D39A6A', hair: '#A4532A', armW: 3.5, legW: 4.1, sandal: '#5A3A22',
    shF: [-1.0, -16.2], shB: [2.4, -17.0],
    ride: { hF: [14, 1], hB: [19, 1.5], bow: 0 },
    back(c, J) {
      // quiver with white-fletched arrows
      inTorso(c, J, () => {
        inFrame(c, -6.4, -14, -0.45, () => {
          for (let i = 0; i < 3; i++) {
            const x = -1.6 + i * 1.6;
            strokeP(c, (cc) => { cc.moveTo(x, -6); cc.lineTo(x, -12); }, '#8A6A3A', 0.8);
            flat(c, (cc) => poly(cc, [x - 1.1, -15.6, x + 1.1, -15.6, x + 0.9, -11.6, x - 0.9, -11.6]), '#FFFFFF', 0.7);
          }
          form(c, (cc) => { cc.moveTo(-3.2, -7); cc.lineTo(3.2, -7); cc.lineTo(2.6, 8); cc.quadraticCurveTo(0, 9.6, -2.6, 8); cc.closePath(); }, '#6B4423', { sh: 1.2, rim: 1, hi: '#9A6A40' });
          strokeP(c, (cc) => { cc.moveTo(-3, -4.6); cc.lineTo(3, -4.6); cc.moveTo(-2.8, 4); cc.lineTo(2.8, 4); }, '#C9A46A', 0.7);
        });
      });
    },
    hairBack(c, P) {
      // the ponytail: a 3-segment flag streaming behind
      const f = (P.ph || 0) * TAU, sp = P.wind == null ? 1 : P.wind;
      const w1 = Math.sin(f) * 1.6, w2 = Math.sin(f + 1.8) * 2.6, w3 = Math.sin(f + 3.4) * 3.4;
      form(c, (cc) => {
        cc.moveTo(-5.0, -4.8);
        cc.quadraticCurveTo(-10 * sp, -6.4 + w1, -14.5 * sp, -5.0 + w1);
        cc.quadraticCurveTo(-19 * sp, -3.6 + w2, -24 * sp, -3.2 + w3);
        cc.quadraticCurveTo(-25.6 * sp, -1.2 + w3, -22 * sp, 0.2 + w3 * 0.8);
        cc.quadraticCurveTo(-18 * sp, -0.6 + w2, -14 * sp, 0.4 + w1);
        cc.quadraticCurveTo(-9.6 * sp, 0.6 + w1 * 0.5, -5.6, -1.4);
        cc.closePath();
      }, '#A4532A', { sh: 1.4, rim: 1.2, hi: '#D98A55', lo: '#6A2E14' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-8, -3); cc.quadraticCurveTo(-14 * sp, -3 + w1, -20 * sp, -2 + w2); }, '#6A2E14', 0.6);
      form(c, (cc) => smooth(cc, [1.4, -7.2, -4.4, -6.4, -7.0, -2.6, -6.4, 1.8, -3.6, 3.2, -3.0, -1.6]), '#A4532A', { sh: 1.2, rim: 1.2, hi: '#D98A55' });
    },
    hairFront(c) {
      form(c, (cc) => smooth(cc, [6.2, -3.8, 4.6, -6.8, 0, -7.8, -4.4, -6.8, -6.6, -3.4, -5.2, -1.0, -2.6, -2.8, 1.6, -4.6, 4.2, -4.0]), '#A4532A', { sh: 1.2, rim: 1.4, hi: '#D98A55' });
      flat(c, (cc) => ell(cc, -5.4, -3.6, 1.0, 1.6, 0.3), '#3E7A3A', 1);
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(5.2, -5.6); cc.lineTo(6.6, -3.4); cc.moveTo(3.6, -6.4); cc.lineTo(5.0, -4.4); }, '#6A2E14', 0.5);
    },
    lower(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-6.2, -2, 6.6, -2, 8.0, 5, 8.8, 10.4, 5.4, 9.6, 2.4, 11.2, -1.0, 9.8, -4.2, 11.0, -7.4, 9.6, -7.6, 4]), '#3E7A3A', { sh: 2.6, rim: 1.8, hi: '#6BA85E', lo: '#244A22' });
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-6.0, -0.6, -7.0, -9.4, -6.4, -17.2, -2.6, -19.8, 3.4, -19.8, 6.4, -16.0, 6.8, -9.0, 6.0, -0.6]), '#3E7A3A', { sh: 2.8, rim: 2.0, hi: '#6BA85E', lo: '#244A22' });
        strokeP(c, (cc) => { cc.moveTo(-5.8, -18.4); cc.lineTo(6.2, -4.6); }, '#5A3A22', 1.4);
        form(c, (cc) => cc.rect(-6.4, -3.8, 13.2, 2.4), '#6B4423', { sh: 0.6, rim: 0.6, ink: 1.1 });
        flat(c, (cc) => cc.rect(1.2, -4.0, 2.2, 2.8), '#C9A46A', 0.9);
      });
    },
    front(c, J, P) {
      // bow in the far hand, string to the near hand, arrow when drawn
      const pull = P.bow || 0;
      const nock = drawBow(c, J.hdB.x, J.hdB.y, 34, pull, this);
      if (pull > 0.15) drawArrow(c, nock.x - 1, nock.y, J.hdB.x + 6, J.hdB.y);
      return null;
    },
    shoulder(c, J) {
      // bearskin over the near shoulder, three claw strokes
      const s = J.shF;
      inFrame(c, s.x, s.y, J.lean, () => {
        form(c, (cc) => smooth(cc, [-5.4, -3.2, -1.6, -5.4, 3.6, -4.0, 5.6, 0.6, 4.2, 5.4, 0.8, 7.4, -2.6, 5.6, -5.0, 2.2]), '#5A3A22', { sh: 1.6, rim: 1.4, hi: '#8A6040', lo: '#38220F' });
        if (!M.flat) strokeP(c, (cc) => { cc.moveTo(0.6, 6.8); cc.lineTo(0.2, 9.0); cc.moveTo(2.2, 6.2); cc.lineTo(2.4, 8.6); cc.moveTo(3.6, 5.0); cc.lineTo(4.4, 7.2); }, '#F0E6D2', 0.8);
      });
    }
  };

  // ---- Medea of Colchis ------------------------------------------------------------------
  DEFS.medea = {
    h: 1.06, skin: '#6B4226', hair: '#140C0A', iris: '#2A140A', armW: 3.5, legW: 3.8, kohl: true, sleeve: '#8E1B2C', bracelet: '#FFC24A',
    shF: [-1.0, -16.4], shB: [2.4, -17.2],
    ride: { hF: [8, 5], hB: [7, 12], tool: -Math.PI / 2 },
    hairBack(c) {
      // a high crown of braids
      form(c, (cc) => smooth(cc, [2.4, -6.6, 1.6, -10.4, -1.8, -12.6, -5.6, -11.4, -7.4, -7.4, -7.0, -2.0, -4.8, 2.4, -2.4, 1.0, -1.6, -5.0]), '#140C0A', { sh: 1.4, rim: 1.4, hi: '#4A3830' });
      if (!M.flat) strokeP(c, (cc) => { for (let i = 0; i < 4; i++) { const y = -11 + i * 2.6; cc.moveTo(-6.4 + i * 0.3, y); cc.quadraticCurveTo(-3.4, y - 1.2, -0.4 - i * 0.4, y + 0.4); } }, '#4A3830', 0.6);
    },
    hairFront(c) {
      form(c, (cc) => smooth(cc, [5.8, -3.8, 4.0, -6.6, -0.4, -7.6, -4.6, -6.6, -6.8, -2.6, -5.2, 0.4, -3.2, -2.2, 1.4, -4.4]), '#140C0A', { sh: 1, rim: 1.2, hi: '#4A3830' });
      // gold sun-disc diadem with 7 triangular rays (silhouette key)
      const gold = '#FFC24A';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + 0.32 + i * ((Math.PI - 0.64) / 6);
        const ca = Math.cos(a), sa = Math.sin(a);
        const bx = 1.6 + ca * 2.6, by = -6.8 + sa * 2.6;
        form(c, (cc) => poly(cc, [bx - sa * 1.2, by + ca * 1.2, 1.6 + ca * 9.4, -6.8 + sa * 9.4, bx + sa * 1.2, by - ca * 1.2]), gold, { sh: 0.6, rim: 0.6, ink: 1.1, hi: '#FFF0B8' });
      }
      form(c, (cc) => cc.rect(-4.6, -6.0, 10.4, 1.6), gold, { sh: 0.5, rim: 0.5, ink: 1.0 });
      form(c, (cc) => circ(cc, 1.6, -6.8, 2.7), gold, { sh: 0.9, rim: 0.8, ink: 1.2, hi: '#FFF6D0', lo: '#C88A1E' });
      fillP(c, (cc) => circ(cc, 1.6, -6.8, 1.0), '#FF8A2A');
    },
    lower(c, J) {
      inTorso(c, J, () => {
        const sk = (cc) => smooth(cc, [-6.4, -2, 6.8, -2, 8.6, 9, 10.0, 23, 9.2, 28.6, -0.4, 29.2, -9.4, 28.6, -10.2, 22, -8.4, 8]);
        form(c, sk, '#8E1B2C', { sh: 4, rim: 2, hi: '#C24A52', lo: '#5A0E1A' });
        c.save(); c.beginPath(); sk(c); c.clip();
        fillP(c, (cc) => { cc.moveTo(-12, 30); for (let x = -12, i = 0; x <= 12; x += 2.2, i++) cc.lineTo(x, i % 2 ? 24.4 : 26.8); cc.lineTo(12, 30); cc.closePath(); }, '#160A0E');
        fillP(c, (cc) => { cc.moveTo(0.8, -2); cc.lineTo(3.6, -2); cc.lineTo(4.6, 26); cc.lineTo(1.6, 26); cc.closePath(); }, '#2A0E14');
        c.restore();
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-6.2, -0.6, -7.2, -9.4, -6.8, -17.4, -3.0, -20.2, 3.6, -20.2, 7.0, -16.4, 7.4, -9.2, 6.4, -0.6]), '#8E1B2C', { sh: 3, rim: 2, hi: '#C24A52', lo: '#5A0E1A' });
        fillP(c, (cc) => { cc.moveTo(-3.2, -20); cc.lineTo(0.4, -20); cc.lineTo(5.8, -3.2); cc.lineTo(3.0, -3.0); cc.closePath(); }, '#1E0A10');
        strokeP(c, (cc) => { cc.moveTo(-2.6, -19.6); cc.quadraticCurveTo(1.6, -16.6, 5.6, -19.4); }, '#FFC24A', 0.9);
        form(c, (cc) => cc.rect(-6.4, -4.2, 13.2, 2.2), '#1E0A10', { sh: 0.4, rim: 0.5, ink: 1.1 });
      });
    },
    beforeF(c, J, P) {
      // serpent-coiled staff, held in the near hand
      const a = P.tool == null ? -Math.PI / 2 : P.tool;
      const ca = Math.cos(a), sa = Math.sin(a);
      const hx = J.hdF.x, hy = J.hdF.y;
      const x0 = hx - ca * 30, y0 = hy - sa * 30, x1 = hx + ca * 48, y1 = hy + sa * 48;
      strokeP(c, (cc) => { cc.moveTo(x0, y0); cc.lineTo(x1, y1); }, INK, 3.8);
      strokeP(c, (cc) => { cc.moveTo(x0, y0); cc.lineTo(x1, y1); }, '#4A2E1A', 2.0);
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(x0 + LX * 0.5, y0 + LY * 0.5); cc.lineTo(x1 + LX * 0.5, y1 + LY * 0.5); }, '#7A5232', 0.6);
      // the snake, a sine wave coiled round the staff
      const nx = -sa, ny = ca;
      const snake = (cc) => {
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          const along = lerp(-10, 44, t), off = Math.sin(t * TAU * 3.2) * 2.6 * (0.5 + t * 0.6);
          const x = hx + ca * along + nx * off, y = hy + sa * along + ny * off;
          if (i === 0) cc.moveTo(x, y); else cc.lineTo(x, y);
        }
      };
      strokeP(c, snake, INK, 3.0);
      strokeP(c, snake, '#7FAF3A', 1.6);
      const htx = hx + ca * 46.5 + nx * 1.2, hty = hy + sa * 46.5 + ny * 1.2;
      form(c, (cc) => ell(cc, htx, hty, 2.4, 1.5, a), '#7FAF3A', { sh: 0.6, rim: 0.6, ink: 1.1, hi: '#C8E890' });
      if (!M.flat) {
        fillP(c, (cc) => circ(cc, htx + ca * 0.6 - nx * 0.6, hty + sa * 0.6 - ny * 0.6, 0.45), '#FFC24A');
        strokeP(c, (cc) => { cc.moveTo(htx + ca * 2.2, hty + sa * 2.2); cc.lineTo(htx + ca * 4, hty + sa * 4); }, '#E0304A', 0.45);
      }
      return { tip: [htx, hty] };
    },
    front(c, J, P) {
      // small bronze cauldron at her hip with three green bubbles
      if (P.noCauldron) return null;
      const p = torsoPt(J, 7.6, 1.6);
      form(c, (cc) => smooth(cc, [p.x - 4.4, p.y - 2.6, p.x + 4.4, p.y - 2.6, p.x + 4.0, p.y + 1.6, p.x, p.y + 4.0, p.x - 4.0, p.y + 1.6]), '#B8862E', { sh: 1.2, rim: 1, hi: '#F2C46D', ink: 1.3 });
      form(c, (cc) => ell(cc, p.x, p.y - 2.7, 4.6, 1.2, 0), '#3A2410', { sh: 0, rim: 0, ink: 1.1 });
      const g = GLW('#7CFF6B');
      const b = (P.ph || 0) * 3;
      for (let i = 0; i < 3; i++) {
        const k = fract(b + i / 3);
        fillP(c, (cc) => circ(cc, p.x - 2 + i * 2, p.y - 3.4 - k * 3.4, 0.8 + (1 - k) * 0.5), g);
      }
      return null;
    }
  };

  // ---- Circe of Aiaia -------------------------------------------------------------------
  DEFS.circe = {
    h: 1.0, skin: '#F3D5BC', hair: '#E8C35A', iris: '#3E7A6A', armW: 3.2, legW: 3.5, blush: true, bracelet: '#D8E2E0',
    brow: '#B8902E', shF: [-1.0, -16.2], shB: [2.2, -17.0],
    ride: { hF: [6, -16], hB: [9, 6], tool: -1.25 },
    hairBack(c, P, D, J) {
      // wavy golden hair down to the waist
      const f = (P.ph || 0) * TAU;
      const w = (i) => Math.sin(f + i * 1.3) * 1.1;
      form(c, (cc) => {
        cc.moveTo(2.0, -7.2);
        cc.bezierCurveTo(-5, -8.4, -9.4, -4, -8.6, 2);
        cc.quadraticCurveTo(-10.4 + w(0), 7, -9.0, 11);
        cc.quadraticCurveTo(-11.2 + w(1), 16, -9.6, 21);
        cc.quadraticCurveTo(-11.6 + w(2), 26, -9.2, 31);
        cc.quadraticCurveTo(-8.4, 34, -6.0 + w(3), 33.4);
        cc.quadraticCurveTo(-4.8, 29, -5.6, 25);
        cc.quadraticCurveTo(-3.6, 20, -4.8, 15);
        cc.quadraticCurveTo(-2.4, 9, -3.6, 4);
        cc.lineTo(-2.4, -1);
        cc.closePath();
      }, '#E8C35A', { sh: 2.0, rim: 1.6, hi: '#FFF0B0', lo: '#A8822A' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-6.5, 3); cc.quadraticCurveTo(-8.4, 10, -7.2, 17); cc.quadraticCurveTo(-9, 24, -7.6, 30); }, '#A8822A', 0.7);
    },
    hairFront(c) {
      form(c, (cc) => smooth(cc, [6.4, -3.4, 4.8, -6.8, 0, -8.0, -4.8, -6.8, -7.2, -2.6, -6.0, 2.2, -4.0, 5.8, -2.4, 2.0, -2.8, -1.6, 0.4, -4.4, 3.4, -4.6]), '#E8C35A', { sh: 1.4, rim: 1.6, hi: '#FFF0B0', lo: '#A8822A' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(4.8, -5.6); cc.quadraticCurveTo(2.6, -4.6, 1.4, -6.4); cc.moveTo(-2.6, -6.4); cc.quadraticCurveTo(-4.4, -3.6, -3.8, 0.6); }, '#A8822A', 0.6);
    },
    lower(c, J) {
      inTorso(c, J, () => {
        const sk = (cc) => smooth(cc, [-6.0, -2, 6.4, -2, 9.0, 9, 11.4, 23, 10.4, 28.6, -0.4, 29.2, -10.6, 28.6, -11.4, 22, -8.6, 8]);
        form(c, sk, '#1F7A74', { sh: 4, rim: 2, hi: '#4FAAA0', lo: '#0F4844' });
        if (!M.flat) {
          c.save(); c.beginPath(); sk(c); c.clip();
          strokeP(c, (cc) => {
            for (let x = -12; x <= 12; x += 3.2) { cc.moveTo(x, 0); cc.lineTo(x * 1.25, 30); }
            for (let y = 6; y <= 28; y += 3.6) { cc.moveTo(-13, y); cc.lineTo(13, y); }
          }, '#B8D0CC', 0.35);
          c.restore();
        }
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-6.0, -0.6, -7.0, -9.4, -6.4, -17.2, -2.6, -19.8, 3.4, -19.8, 6.6, -16.0, 7.0, -9.0, 6.2, -0.6]), '#1F7A74', { sh: 3, rim: 2, hi: '#4FAAA0', lo: '#0F4844' });
        strokeP(c, (cc) => { cc.moveTo(-2.8, -19.6); cc.quadraticCurveTo(1.4, -15.0, 5.8, -18.8); }, '#D8E2E0', 0.9);
        form(c, (cc) => cc.rect(-6.2, -4.0, 12.8, 1.8), '#D8E2E0', { sh: 0.4, rim: 0.4, ink: 1.0 });
      });
    },
    front(c, J) {
      // gold goblet in the far hand
      const x = J.hdB.x + 0.6, y = J.hdB.y - 1.4;
      form(c, (cc) => { cc.moveTo(x - 3.6, y - 5.4); cc.lineTo(x + 3.6, y - 5.4); cc.quadraticCurveTo(x + 3.4, y - 1.2, x + 0.7, y - 0.6); cc.lineTo(x + 0.6, y + 2.6); cc.lineTo(x + 2.4, y + 3.6); cc.lineTo(x - 2.4, y + 3.6); cc.lineTo(x - 0.6, y + 2.6); cc.lineTo(x - 0.7, y - 0.6); cc.quadraticCurveTo(x - 3.4, y - 1.2, x - 3.6, y - 5.4); cc.closePath(); }, '#E0B050', { sh: 1, rim: 0.9, hi: '#FFF0B0', ink: 1.2 });
      fillP(c, (cc) => ell(cc, x, y - 5.3, 3.4, 0.7, 0), '#5A2A6A');
      return null;
    },
    beforeF(c, J, P) {
      // ash wand with a glowing white tip
      const a = P.tool == null ? -1.25 : P.tool;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x0 = J.hdF.x - ca * 2.4, y0 = J.hdF.y - sa * 2.4, x1 = J.hdF.x + ca * 13, y1 = J.hdF.y + sa * 13;
      strokeP(c, (cc) => { cc.moveTo(x0, y0); cc.lineTo(x1, y1); }, INK, 2.8);
      strokeP(c, (cc) => { cc.moveTo(x0, y0); cc.lineTo(x1, y1); }, '#CDBB9A', 1.2);
      const g = GLW('#E9F7EF');
      form(c, (cc) => circ(cc, x1, y1, 1.6), g, { sh: 0, rim: 0, ink: 1 });
      return { glow: [x1, y1, 9, g], tip: [x1, y1] };
    }
  };

  // ---- Penthesilea, Queen of the Amazons ------------------------------------------------
  DEFS.penthesilea = {
    h: 1.06, skin: '#B98A5E', hair: '#16100E', iris: '#2A1A10', armW: 4.2, legW: 4.6, sleeve: '#2F6FB0', greave: '#C9A050',
    shF: [-1.8, -16.4], shB: [3.0, -17.4], neckW: 5,
    ride: { hF: [3, -14], hB: [10, 3], tool: -1.95 },
    hairBack(c, P) {
      // the black braid hanging behind
      const f = (P.ph || 0) * TAU;
      for (let i = 0; i < 5; i++) {
        const x = -5.4 - i * 1.6 + Math.sin(f + i) * 0.3 * i, y = 1.6 + i * 2.6;
        form(c, (cc) => ell(cc, x, y, 1.9 - i * 0.15, 1.5, -0.6 + (i % 2) * 1.2), '#16100E', { sh: 0.5, rim: 0.6, ink: 1.0, hi: '#4A3E3A' });
      }
      form(c, (cc) => smooth(cc, [1.0, -7.2, -4.6, -6.4, -7.2, -2.4, -6.4, 2.4, -3.8, 3.4, -3.0, -1.4]), '#16100E', { sh: 1, rim: 1, hi: '#4A3E3A' });
    },
    hairFront(c, P) {
      form(c, (cc) => smooth(cc, [6.0, -3.6, 4.4, -6.4, 0, -7.4, -4.4, -6.4, -6.4, -3.0, -5.0, -0.4, -2.6, -2.6, 1.8, -4.4]), '#16100E', { sh: 1, rim: 1.2, hi: '#4A3E3A' });
      // helmet pushed back on the head, red horsehair crest (silhouette key)
      const f = (P.ph || 0) * TAU;
      const w1 = Math.sin(f) * 1.0, w2 = Math.sin(f + 1.6) * 1.6;
      form(c, (cc) => {
        cc.moveTo(5.6, -9.4);
        cc.quadraticCurveTo(3.6, -17.6, -3.8, -16.4);
        cc.quadraticCurveTo(-11.4, -14.6 + w1, -15.2, -8.4 + w2);
        cc.quadraticCurveTo(-16.6, -4.0 + w2, -14.4, -1.4 + w2);
        cc.quadraticCurveTo(-11.0, -6.0, -6.6, -8.8);
        cc.quadraticCurveTo(-1.6, -11.2, 2.4, -9.0);
        cc.closePath();
      }, '#C8102E', { sh: 1.8, rim: 1.6, hi: '#F05A6A', lo: '#7A0818' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(2.4, -13.6); cc.quadraticCurveTo(-5, -14.2, -12.6, -7.6); cc.moveTo(0.6, -11.4); cc.quadraticCurveTo(-6, -11.6, -11.4, -5.4); }, '#7A0818', 0.6);
      form(c, (cc) => smooth(cc, [6.6, -6.8, 6.2, -10.0, 2.4, -11.6, -3.0, -11.0, -6.4, -8.6, -7.0, -5.4, -3.8, -6.6, 1.4, -7.0, 4.6, -5.6]), '#B8862E', { sh: 1.4, rim: 1.2, hi: '#F2C46D', lo: '#6E4A16' });
      // cheek-piece tipped up
      form(c, (cc) => smooth(cc, [5.4, -7.2, 8.6, -8.6, 9.0, -6.0, 6.4, -5.2]), '#B8862E', { sh: 0.6, rim: 0.6, ink: 1.1 });
      fillP(c, (cc) => ell(cc, 1.8, -9.2, 1.2, 0.6, 0.1), '#2A1A10');
    },
    lower(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-7, -2, 7.4, -2, 8.8, 5, 9.4, 10.6, 0.2, 11.4, -9.2, 10.6, -8.6, 4]), '#2F6FB0', { sh: 2.6, rim: 1.8, hi: '#6AA0D8', lo: '#1A4270' });
        strokeP(c, (cc) => { cc.moveTo(-9.2, 9.8); cc.quadraticCurveTo(0, 11.6, 9.4, 9.8); }, '#C9A050', 1.0);
        for (const x of [-5, -1.5, 2, 5.5]) form(c, (cc) => { cc.moveTo(x - 1.4, -2); cc.lineTo(x + 1.4, -2); cc.lineTo(x + 1.4, 5.6); cc.quadraticCurveTo(x, 6.6, x - 1.4, 5.6); cc.closePath(); }, '#6B4423', { sh: 0.6, rim: 0.7, ink: 1.1 });
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        const vest = (cc) => smooth(cc, [-6.8, -0.6, -8.4, -9.4, -8.6, -17.4, -4.0, -20.6, 4.0, -20.6, 8.6, -16.8, 9.0, -9.2, 7.4, -0.6]);
        form(c, vest, '#B8862E', { sh: 3.4, rim: 2.2, hi: '#F2C46D', lo: '#6E4A16' });
        if (!M.flat) {
          c.save(); c.beginPath(); vest(c); c.clip();
          strokeP(c, (cc) => { for (let r = 0; r < 7; r++) { const y = -18.4 + r * 2.7; for (let x = -10 + (r % 2) * 1.4; x < 10; x += 2.8) { cc.moveTo(x - 1.4, y); cc.arc(x, y, 1.4, Math.PI, 0, true); } } }, '#6E4A16', 0.55);
          c.restore();
        }
        form(c, (cc) => cc.rect(-7.2, -3.8, 15.0, 2.6), '#6B4423', { sh: 0.6, rim: 0.6, ink: 1.2 });
      });
    },
    front(c, J, P) {
      // crescent pelta shield on the far arm, in front of the body (silhouette key)
      if (P.noShield) return null;
      const x = J.hdB.x + 1.4, y = J.hdB.y - 1;
      const sh = (cc) => {
        cc.moveTo(x - 9.6, y - 6.2);
        cc.quadraticCurveTo(x - 11.6, y + 8.4, x, y + 9.8);
        cc.quadraticCurveTo(x + 11.6, y + 8.4, x + 9.6, y - 6.2);
        cc.quadraticCurveTo(x + 5.4, y + 0.4, x, y - 1.0);
        cc.quadraticCurveTo(x - 5.4, y + 0.4, x - 9.6, y - 6.2);
        cc.closePath();
      };
      form(c, sh, '#E6EEF5', { sh: 2.4, rim: 1.6, hi: '#FFFFFF', lo: '#8A9AAE' });
      if (!M.flat) {
        strokeP(c, (cc) => { cc.moveTo(x - 8.6, y - 4.6); cc.quadraticCurveTo(x - 10, y + 7.4, x, y + 8.6); cc.quadraticCurveTo(x + 10, y + 7.4, x + 8.6, y - 4.6); }, '#B8862E', 0.9);
        form(c, (cc) => circ(cc, x, y + 4.4, 1.6), '#B8862E', { sh: 0.5, rim: 0.5, ink: 1 });
      }
      return null;
    },
    afterF(c, J, P) {
      // the labrys, double-headed axe, in the near hand
      const a = P.tool == null ? -1.95 : P.tool;
      const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      const hx = J.hdF.x, hy = J.hdF.y;
      const x0 = hx - ca * 6, y0 = hy - sa * 6, x1 = hx + ca * 17, y1 = hy + sa * 17;
      strokeP(c, (cc) => { cc.moveTo(x0, y0); cc.lineTo(x1, y1); }, INK, 3.6);
      strokeP(c, (cc) => { cc.moveTo(x0, y0); cc.lineTo(x1, y1); }, '#6B4423', 1.8);
      const bx = hx + ca * 14, by = hy + sa * 14;
      for (const sd of [1, -1]) {
        form(c, (cc) => {
          cc.moveTo(bx + ca * 2.2 + nx * sd * 1.2, by + sa * 2.2 + ny * sd * 1.2);
          cc.quadraticCurveTo(bx + ca * 6.6 + nx * sd * 5.4, by + sa * 6.6 + ny * sd * 5.4, bx + ca * 5.4 + nx * sd * 8.4, by + sa * 5.4 + ny * sd * 8.4);
          cc.quadraticCurveTo(bx + nx * sd * 6.4, by + ny * sd * 6.4, bx - ca * 5.4 + nx * sd * 8.4, by - sa * 5.4 + ny * sd * 8.4);
          cc.quadraticCurveTo(bx - ca * 6.6 + nx * sd * 5.4, by - sa * 6.6 + ny * sd * 5.4, bx - ca * 2.2 + nx * sd * 1.2, by - sa * 2.2 + ny * sd * 1.2);
          cc.closePath();
        }, '#C9B07A', { sh: 1.2, rim: 1.0, hi: '#F4ECD8', lo: '#7A6236' });
      }
      return null;
    }
  };

  // ---- Ariadne of Knossos ---------------------------------------------------------------
  DEFS.ariadne = {
    h: 0.98, skin: '#E8BC90', hair: '#141016', iris: '#2A1A14', armW: 3.2, legW: 3.4, blush: true, sleeve: '#2E5C9A', bracelet: '#D9A441',
    shF: [-1.0, -16.0], shB: [2.2, -16.8],
    ride: { hF: [11, 3], hB: [-1, 12] },
    hairBack(c) {
      // long black ringlets drawn as 6 spirals
      form(c, (cc) => smooth(cc, [1.4, -7.4, -4.6, -6.8, -7.6, -2.6, -7.2, 2.6, -4.6, 4.2, -3.0, -0.8]), '#141016', { sh: 1, rim: 1.2, hi: '#4A4258' });
      const sp = [[-7.0, 4.2], [-4.6, 6.6], [-8.4, 8.6], [-5.6, 10.8], [-8.0, 13.2], [-5.0, 14.8]];
      for (const [x, y] of sp) {
        form(c, (cc) => circ(cc, x, y, 2.1), '#141016', { sh: 0.6, rim: 0.7, ink: 1.0, hi: '#4A4258' });
        if (!M.flat) strokeP(c, (cc) => { cc.moveTo(x + 1.3, y); for (let i = 0; i <= 12; i++) { const a = i * 0.55, r = 1.3 - i * 0.09; cc.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }, '#5A5070', 0.45);
      }
    },
    hairFront(c, P) {
      form(c, (cc) => smooth(cc, [6.2, -3.6, 4.6, -6.8, 0, -7.8, -4.6, -6.8, -6.8, -2.8, -5.4, -0.2, -3.0, -2.8, 0.8, -4.4, 3.6, -3.8]), '#141016', { sh: 1, rim: 1.4, hi: '#4A4258' });
      form(c, (cc) => circ(cc, 5.6, -4.4, 1.3), '#141016', { sh: 0.4, rim: 0.5, ink: 0.9 });
      // floating crown of 7 small white stars
      const dim = P.dimCrown ? 0.55 : 1;
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI + 0.35 + i * ((Math.PI - 0.7) / 6);
        const x = 0.6 + Math.cos(a) * 9.2, y = -4.6 + Math.sin(a) * 7.4;
        flat(c, (cc) => star(cc, x, y, 1.9, 0.8, 5), M.thrall ? '#8AA8A4' : mix('#FFFFFF', '#8C8C9A', 1 - dim), 0.8);
      }
    },
    lower(c, J) {
      // Minoan flounced skirt in tiers, ochre and blue (silhouette key)
      inTorso(c, J, () => {
        const tiers = 4;
        for (let i = tiers - 1; i >= 0; i--) {
          const y0 = -2 + i * 7.2, y1 = y0 + 8.6;
          const w0 = 6.6 + i * 2.6, w1 = 8.6 + i * 2.8;
          const col = i % 2 ? '#2E5C9A' : '#D9A441';
          form(c, (cc) => {
            cc.moveTo(-w0, y0); cc.lineTo(w0 + 0.6, y0); cc.lineTo(w1 + 0.8, y1 - 1);
            for (let k = 0; k <= 6; k++) { const x = lerp(w1 + 0.8, -w1, k / 6); cc.quadraticCurveTo(x + (w1 * 2 / 12), y1 + 1.6, x, y1 - 1 + (k === 6 ? 0 : 0)); }
            cc.closePath();
          }, col, { sh: 2.2, rim: 1.4, hi: lt(col, 0.4), lo: dk(col, 0.4) });
          if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-w0 - 0.4, y0 + 3); cc.lineTo(w0 + 1.0, y0 + 3); }, i % 2 ? '#D9A441' : '#2E5C9A', 0.7);
        }
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-4.6, -0.6, -5.6, -9.4, -6.2, -16.8, -2.4, -19.4, 3.0, -19.4, 6.2, -15.8, 6.0, -9.0, 4.8, -0.6]), '#F4E8D0', { sh: 2.6, rim: 1.8 });
        // open bolero jacket
        form(c, (cc) => smooth(cc, [-6.4, -9.6, -6.6, -17.4, -2.6, -19.8, 1.0, -19.6, 0.4, -15, -1.4, -9.8]), '#2E5C9A', { sh: 1.6, rim: 1.4, hi: '#5E8CCA' });
        strokeP(c, (cc) => { cc.moveTo(1.0, -19.6); cc.lineTo(0.4, -15); cc.lineTo(-1.4, -9.8); }, '#D9A441', 0.9);
        form(c, (cc) => cc.rect(-5.6, -5.4, 11.6, 3.4), '#D9A441', { sh: 0.6, rim: 0.6, ink: 1.1 });
        strokeP(c, (cc) => { cc.moveTo(-5.2, -3.7); cc.lineTo(5.8, -3.7); }, '#D3242E', 0.7);
      });
    },
    afterF(c, J, P) {
      // large red ball of thread with a loose strand
      const x = J.hdF.x + 1.8, y = J.hdF.y - 1.2;
      if (!P.noBall) {
        const st = (cc) => { cc.moveTo(x - 1.2, y + 4.6); cc.bezierCurveTo(x - 3, y + 10, x - 9, y + 9, x - 10, y + 14); };
        strokeP(c, st, INK, 1.8);
        strokeP(c, st, '#D3242E', 0.8);
        form(c, (cc) => circ(cc, x, y, 5.2), '#D3242E', { sh: 1.8, rim: 1.4, hi: '#F2707A', lo: '#7A0E16' });
        if (!M.flat) strokeP(c, (cc) => { cc.moveTo(x - 4, y - 2.4); cc.quadraticCurveTo(x, y - 5.4, x + 4.4, y - 1.6); cc.moveTo(x - 4.6, y + 1.0); cc.quadraticCurveTo(x, y - 2.6, x + 4.8, y + 1.8); cc.moveTo(x - 3.2, y + 3.4); cc.quadraticCurveTo(x + 0.6, y + 0.6, x + 3.6, y + 3.8); }, '#8A1018', 0.6);
      }
      return { ball: [x, y] };
    }
  };

  // ---- Pandora the All-Gifted -----------------------------------------------------------
  DEFS.pandora = {
    h: 0.95, skin: '#E9C9A3', hair: '#5C2E1A', iris: '#3A2A1A', armW: 3.0, legW: 3.4, blush: true, mouth: 'grin', bracelet: '#E05A9B',
    shF: [-1.0, -15.8], shB: [2.0, -16.6],
    ride: { hF: [10, 10], hB: [13, 6] },
    hairBack(c) {
      // ornate updo: a bun of braided loops on top-back
      form(c, (cc) => smooth(cc, [1.6, -7.2, -1.8, -11.4, -6.4, -11.2, -8.4, -7.4, -7.4, -3.2, -4.6, -2.2, -2.6, -5.2]), '#5C2E1A', { sh: 1.4, rim: 1.4, hi: '#9A5A38' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-7.4, -6.6); cc.quadraticCurveTo(-4.2, -10.4, -1.4, -8.8); cc.moveTo(-6.4, -4.4); cc.quadraticCurveTo(-3.6, -7.6, -0.8, -6.6); }, '#3A1A0C', 0.6);
    },
    hairFront(c) {
      form(c, (cc) => smooth(cc, [6.2, -3.6, 4.6, -6.8, 0, -7.8, -4.6, -6.8, -6.6, -3.0, -5.6, 0.4, -3.6, -2.0, 0.6, -4.4, 3.6, -4.0]), '#5C2E1A', { sh: 1, rim: 1.2, hi: '#9A5A38' });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-4.6, 0); cc.quadraticCurveTo(-5.4, 3, -4.2, 5.6); }, '#5C2E1A', 0.7);
      // three pink flowers in the updo
      for (const [x, y, r] of [[-3.0, -11.4, 1.9], [-7.4, -9.0, 1.7], [0.4, -9.0, 1.5]]) {
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5 - 0.3;
          flat(c, (cc) => circ(cc, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.55), '#F08DB8', 0.6);
        }
        fillP(c, (cc) => circ(cc, x, y, r * 0.42), '#FFE070');
      }
    },
    lower(c, J) {
      inTorso(c, J, () => {
        const sk = (cc) => smooth(cc, [-5.8, -2, 6.2, -2, 8.0, 9, 9.4, 23, 8.6, 28.4, -0.4, 29.0, -9.0, 28.4, -9.8, 22, -7.8, 8]);
        form(c, sk, '#F1E9D2', { sh: 4, rim: 2, lo: '#B8AE96' });
        if (!M.flat) {
          c.save(); c.beginPath(); sk(c); c.clip();
          const rb = ['#E23B3B', '#F59A2A', '#F5D33A', '#5CC05C', '#4A8AE8', '#9A5AD8'];
          rb.forEach((col, i) => fillP(c, (cc) => cc.rect(-12, 23.6 + i * 0.9, 24, 0.9), col));
          strokeP(c, (cc) => { cc.moveTo(1, 2); cc.quadraticCurveTo(2, 12, 1.4, 23); cc.moveTo(-4.6, 4); cc.quadraticCurveTo(-6, 13, -6.2, 23); }, '#C9BFA6', 0.7);
          c.restore();
        }
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-5.6, -0.6, -6.6, -9.4, -6.0, -16.6, -2.4, -19.0, 3.0, -19.0, 6.0, -15.6, 6.4, -9.0, 5.6, -0.6]), '#F1E9D2', { sh: 2.8, rim: 1.8, lo: '#B8AE96' });
        strokeP(c, (cc) => { cc.moveTo(-5.8, -4.4); cc.quadraticCurveTo(0, -3.2, 6.0, -4.4); }, '#E0B050', 0.9);
      });
    },
    front(c, J, P) {
      // hugging the big black-figure pithos
      if (P.noJar) return null;
      const x = J.hdB.x - 2.4, y = J.hdB.y + 12.6;
      drawJar(c, x, y, 1, { lid: P.lid || 0 });
      return { lid: [x - 0.0, y - 29.6] };
    }
  };

  // ---- Orpheus of Thrace ----------------------------------------------------------------
  DEFS.orpheus = {
    h: 0.98, skin: '#D7A27A', hair: '#2A1A10', iris: '#2A1A10', armW: 3.1, legW: 3.5, bracelet: '#FFD66B',
    shF: [-1.0, -16.0], shB: [2.2, -16.8],
    ride: { hF: [11, 4], hB: [13, 2] },
    back(c, J, P) {
      // sky-blue chlamys pinned at the shoulder, flowing back
      const f = (P.ph || 0) * TAU, sp = P.wind == null ? 1 : P.wind;
      const a = Math.sin(f) * 2.4, b = Math.sin(f + 2.0) * 2.8;
      inTorso(c, J, () => {
        form(c, (cc) => {
          cc.moveTo(-2, -20.4);
          cc.bezierCurveTo(-12, -21.6, -22 * sp, -15 + a, -30 * sp, -11 + a);
          cc.quadraticCurveTo(-27 * sp, -5 + b * 0.5, -31 * sp, 0 + b);
          cc.bezierCurveTo(-20, -1 + b * 0.4, -10, -3, -4, -6);
          cc.closePath();
        }, '#5DA9E9', { sh: 3.4, rim: 2.2, hi: '#A8D6FA', lo: '#2E6EA8' });
        strokeP(c, (cc) => { cc.moveTo(-8, -16); cc.quadraticCurveTo(-18, -12 + a * 0.4, -26 * sp, -7 + b * 0.5); }, '#2E6EA8', 0.9);
      });
    },
    hairBack(c) {
      form(c, (cc) => smooth(cc, [1.4, -7.4, -4.6, -7.0, -7.6, -2.8, -7.0, 2.6, -4.4, 3.8, -3.0, -1.0]), '#2A1A10', { sh: 1, rim: 1.2, hi: '#6A4A30' });
      for (const [x, y] of [[-6.6, -4.6], [-7.4, -0.6], [-6.0, 2.8], [-3.4, -7.0], [-6.0, -7.4]]) form(c, (cc) => circ(cc, x, y, 2.0), '#2A1A10', { sh: 0.5, rim: 0.6, ink: 0.9, hi: '#6A4A30' });
    },
    hairFront(c, P) {
      form(c, (cc) => smooth(cc, [6.4, -3.4, 4.8, -6.8, 0, -8.0, -4.6, -6.8, -6.6, -3.0, -4.8, -1.0, -2.0, -3.4, 1.6, -4.6, 4.2, -4.0]), '#2A1A10', { sh: 1, rim: 1.2, hi: '#6A4A30' });
      for (const [x, y] of [[5.2, -5.6], [2.2, -7.6], [-1.6, -8.4], [-4.8, -7.0]]) form(c, (cc) => circ(cc, x, y, 1.7), '#2A1A10', { sh: 0.4, rim: 0.6, ink: 0.9, hi: '#6A4A30' });
      // laurel wreath of 6 green leaves
      const leaf = P.dimWreath ? '#4A6A3A' : '#6FAE3E';
      strokeP(c, (cc) => { cc.moveTo(6.4, -5.6); cc.quadraticCurveTo(0, -9.4, -7.0, -4.8); }, '#3E6A22', 0.8);
      const L = [[5.6, -6.2, -0.4], [3.2, -7.8, -0.2], [0.4, -8.6, 0.1], [-2.6, -8.2, 0.4], [-5.0, -6.8, 0.7], [-6.8, -4.6, 1.1]];
      for (const [x, y, a] of L) form(c, (cc) => ell(cc, x, y - 0.8, 2.3, 1.1, a - 0.5), leaf, { sh: 0.5, rim: 0.6, ink: 0.9, hi: '#B8E07A' });
    },
    lower(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-6.0, -2, 6.4, -2, 8.2, 6, 9.2, 13.2, 0.2, 14.0, -8.8, 13.2, -8.2, 5]), '#F1E9D2', { sh: 2.8, rim: 1.8, lo: '#B8AE96' });
        strokeP(c, (cc) => { cc.moveTo(-8.8, 12.6); cc.quadraticCurveTo(0, 14.2, 9.2, 12.6); }, '#5DA9E9', 1.0);
      });
    },
    torso(c, J) {
      inTorso(c, J, () => {
        form(c, (cc) => smooth(cc, [-5.8, -0.6, -6.8, -9.4, -6.2, -17.0, -2.4, -19.4, 3.2, -19.4, 6.0, -15.8, 6.4, -9.0, 5.8, -0.6]), '#F1E9D2', { sh: 2.8, rim: 1.8, lo: '#B8AE96' });
        // the chlamys drape across the chest, pinned with a gold brooch
        form(c, (cc) => smooth(cc, [-4.0, -19.8, 1.6, -19.6, 5.4, -13.0, 3.8, -11.2, -1.4, -15.4, -5.2, -16.2]), '#5DA9E9', { sh: 1.4, rim: 1.2, hi: '#A8D6FA', lo: '#2E6EA8' });
        form(c, (cc) => circ(cc, -2.6, -18.4, 1.5), '#FFD66B', { sh: 0.4, rim: 0.4, ink: 1.0 });
        strokeP(c, (cc) => { cc.moveTo(-5.4, -3.8); cc.lineTo(6.0, -3.8); }, '#C9A46A', 1.0);
      });
    },
    front(c, J, P) {
      const x = J.hdB.x + 1.0, y = J.hdB.y + 3.6;
      drawLyre(c, x, y, 1, -0.12 + (P.lyreTilt || 0));
      return { lyre: [x, y - 8] };
    }
  };

  // ---- Fallback for an unknown runner id: a figure in its banner colour ------------------
  function fallbackDef(id) {
    const b = bannerOf(id);
    return {
      h: 1, skin: '#D8A880', hair: '#2A1A10', armW: 3.4, legW: 3.8, ride: { hF: [9, 10], hB: [8, 11] },
      hairFront(c) { form(c, (cc) => smooth(cc, [6.2, -3.6, 4.6, -6.8, 0, -7.8, -4.6, -6.8, -6.8, -2.8, -5.4, 0.8, -3.0, -2.8, 1.0, -4.4]), '#2A1A10', { sh: 1, rim: 1.2 }); },
      lower(c, J) { inTorso(c, J, () => form(c, (cc) => smooth(cc, [-6, -2, 6.4, -2, 8.6, 12, -8.4, 12]), b, { sh: 2.6, rim: 1.6 })); },
      torso(c, J) { inTorso(c, J, () => form(c, (cc) => smooth(cc, [-5.8, -0.6, -6.8, -9.4, -6.2, -17.0, -2.4, -19.4, 3.2, -19.4, 6.0, -15.8, 6.4, -9.0, 5.8, -0.6]), b, { sh: 2.8, rim: 1.8 })); }
    };
  }
  function defOf(id) {
    let d = DEFS[id];
    if (!d) { d = fallbackDef(id); DEFS[id] = d; d.fallback = true; }
    return d;
  }

  // =====================================================================================
  // 6. Figure renderer and the pose tables
  // =====================================================================================
  function renderFigure(c, id, P) {
    const D = defOf(id);
    const J = rig(D, P);
    const A = {};
    const take = (r) => { if (r) for (const k in r) A[k] = r[k]; };
    if (D.back) D.back(c, J, P, D);
    drawArm(c, D, J, 'B');
    if (D.behind) D.behind(c, J, P, D);
    drawLeg(c, D, J, 'B');
    drawLeg(c, D, J, 'F');
    if (D.lower) D.lower(c, J, P, D);
    if (D.torso) D.torso(c, J, P, D);
    if (D.chest) D.chest(c, J, P, D);
    drawHead(c, D, J, P);
    if (D.mid) D.mid(c, J, P, D);
    if (D.front) take(D.front(c, J, P, D));
    if (D.beforeF) take(D.beforeF(c, J, P, D));
    drawArm(c, D, J, 'F');
    if (D.shoulder) D.shoulder(c, J, P, D);
    if (D.afterF) take(D.afterF(c, J, P, D));
    const e1 = headPt(J, 1.9, -0.6), e2 = headPt(J, 5.3, -0.8);
    A.eyes = [e1.x, e1.y, e2.x, e2.y];
    const cr = headPt(J, 0, -7.6);
    A.crown = [cr.x, cr.y];
    A.head = [J.head.x, J.head.y];
    A.hdF = [J.hdF.x, J.hdF.y];
    A.hdB = [J.hdB.x, J.hdB.y];
    return A;
  }

  // DUEL §1.2: the on-foot set. `ride` is an alias of `run` whenever the runner is on foot; `strike` has 2 frames per
  // combo step (s.step 1..4); `pose` frame 0 = leap (and guard with s.guard), frame 1 = victory.
  const ANIM_FRAMES = { run: 8, ride: 8, attack: 4, strike: 2, cast: 2, dash: 2, knock: 2, pose: 2, jump: 4,
    ability: 4, hurt: 2, freed: 5, betray: 4, killed: 3, shade: 8, ult: 4,
    kneel: 2, offer: 3 };   // BOSSES2 PA: down on one knee / half up with a hand out; the hand held out (0, 1) and pulled away (2)
  const POSE_ALIAS = { leap: ['pose', 0, false], victory: ['pose', 1, false], guard: ['pose', 0, true] };
  // DUEL §1.2 cadence: frame = floor(t · strideHz · 8) % 8, strideHz = 2.4 · speed/200 clamped 1.8–3.2
  function strideHz(speed) { return clamp(2.4 * num(speed, 200) / 200, 1.8, 3.2); }
  function runFrame(t, speed) { const f = Math.floor(num(t, 0) * strideHz(speed) * 8) % 8; return f < 0 ? f + 8 : f; }
  // Generic poses (hand targets are relative to the shoulder, in figure units).
  const PO = {
    _: {
      attack: [{ hF: [-6, -12], lean: -0.02, brow: 'angry' }, { hF: [4, -17], brow: 'angry' }, { hF: [16, -6], lean: 0.1, brow: 'angry' }, { hF: [12, 9], lean: 0.08 }],
      ability: [{ hF: [8, -16], tilt: -0.15, mouth: 'open' }, { hF: [7, -19], tilt: -0.25, mouth: 'open' }, { hF: [7, -19], tilt: -0.25, mouth: 'open' }, { hF: [8, -17], tilt: -0.2, mouth: 'smile' }],
      hurt: [{ lean: -0.22, tilt: -0.32, hF: [-5, -12], mouth: 'o', eyes: 'shut' }, { lean: -0.12, tilt: -0.16, hF: [-1, -9], mouth: 'o', eyes: 'shut' }],
      freed: [
        { st: 'crouch', lean: 0.3, hF: [7, 9], mouth: 'line' },
        { st: 'tuck', lean: 0.12, hF: [8, -15], mouth: 'smile', eyes: 'happy' },
        { st: 'crouch', lean: 0.22, hF: [12, 3], mouth: 'smile' },
        { mouth: 'smile' },
        { hF: [5, -19], tilt: -0.1, mouth: 'smile', eyes: 'happy' }
      ],
      killed: [
        { lean: -0.3, tilt: -0.35, hF: [-8, -12], mouth: 'o', eyes: 'shut', brow: 'up' },
        { st: 'buckle', lean: -0.55, tilt: -0.4, hF: [-12, -6], mouth: 'o', eyes: 'shut', brow: 'up' },
        { st: 'sprawl', lean: -0.2, tilt: -0.2, hF: [14, -6], mouth: 'o', eyes: 'x' }
      ],
      betray: [{ hF: [14, -2], lean: 0.1, mouth: 'smirk' }, { hF: [17, -6], lean: 0.15, mouth: 'smirk' }, { hF: [12, 2], lean: 0.05, mouth: 'grin' }, { hF: [4, 12], mouth: 'smirk', eyes: 'happy' }],
      portrait: {}
    },
    alkaios: {
      attack: [{ hF: [-7, -13], lean: -0.06, brow: 'angry' }, { hF: [3, -18], brow: 'angry' }, { hF: [17, -5], lean: 0.12, brow: 'angry', mouth: 'open' }, { hF: [13, 9], lean: 0.1, brow: 'angry' }],
      ability: [
        { hF: [10, -14], tilt: -0.25, mouth: 'roar', tool: -1.9, hB: [6, -6], lean: -0.05, brow: 'angry' },
        { hF: [12, -12], tilt: -0.35, mouth: 'roar', tool: -1.75, hB: [7, -8], brow: 'angry' },
        { hF: [12, -12], tilt: -0.35, mouth: 'roar', tool: -1.75, hB: [7, -8], brow: 'angry' },
        { hF: [11, -13], tilt: -0.3, mouth: 'roar', tool: -1.85, hB: [6, -7], brow: 'angry' }
      ],
      portrait: { brow: 'angry' }
    },
    deianira: {
      attack: [{ hF: [-4, -10] }, { hF: [6, -14] }, { hF: [16, -4], lean: 0.1 }, { hF: [13, 7] }],
      ability: [
        { hB: [6, -12], robeUp: true, hF: [9, -14], tilt: -0.15, mouth: 'smirk' },
        { hB: [5, -15], robeUp: true, hF: [8, -17], tilt: -0.22, mouth: 'smile' },
        { hB: [5, -15], robeUp: true, hF: [8, -17], tilt: -0.22, mouth: 'smile' },
        { hB: [6, -13], robeUp: true, hF: [9, -15], tilt: -0.18, mouth: 'smirk' }
      ],
      betray: [
        { hB: [14, 0], hF: [14, -2], lean: 0.1, mouth: 'smile' },
        { hB: [16, -6], hF: [17, -8], lean: 0.18, mouth: 'smile', robeGone: true },
        { hB: [12, 8], hF: [6, 12], lean: 0.02, mouth: 'smirk', robeGone: true },
        { hB: [8, 10], hF: [8, -8], mouth: 'smirk', eyes: 'happy', robeGone: true }
      ],
      portrait: { hB: [9, 3], hF: [3.5, 15] }
    },
    atalanta: {
      attack: [{ hF: [13, 0], bow: 0 }, { hF: [5, -2], eF: -1, bow: 0.55 }, { hF: [0.5, -3.5], eF: -1, bow: 1 }, { hF: [-4, -1], eF: -1, bow: 0, mouth: 'smile' }],
      ability: [
        { st: 'stride', lean: 0.45, hF: [-6, 6], wind: 1.3, tilt: 0.05 },
        { st: 'stride', lean: 0.5, hF: [-8, 4], wind: 1.4, tilt: 0.05 },
        { st: 'crouch', lean: 0.42, hF: [-6, 8], wind: 1.3 },
        { st: 'stride', lean: 0.4, hF: [-4, 8], wind: 1.2 }
      ],
      betray: [
        { st: 'crouch', lean: 0.45, hF: [10, 15], mouth: 'smirk' },
        { st: 'crouch', lean: 0.4, hF: [17, 13], mouth: 'smirk' },
        { lean: 0.05, hF: [8, 6], mouth: 'grin' },
        { hF: [-3, 10], mouth: 'smirk', eyes: 'happy' }
      ],
      portrait: { hB: [15, -2], hF: [11, -2] }
    },
    medea: {
      attack: [{ hF: [6, 0], tool: -1.75 }, { hF: [12, -4], tool: -1.1 }, { hF: [16, -2], tool: -0.6, lean: 0.1 }, { hF: [11, 2], tool: -1.2 }],
      ability: [
        { hF: [6, -12], tool: -1.6, hB: [8, -10], tilt: -0.15, mouth: 'open' },
        { hF: [5, -16], tool: -1.57, hB: [10, -12], tilt: -0.25, mouth: 'open' },
        { hF: [5, -16], tool: -1.57, hB: [10, -12], tilt: -0.25, mouth: 'open' },
        { hF: [6, -14], tool: -1.57, hB: [9, -10], tilt: -0.2, mouth: 'smile' }
      ],
      betray: [
        { hF: [8, 3], hB: [14, -6], mouth: 'smile' },
        { hB: [16, -2], hF: [10, 0], lean: 0.12, mouth: 'smirk' },
        { hB: [17, 4], lean: 0.18, mouth: 'grin' },
        { hB: [8, 10], mouth: 'smirk', eyes: 'happy' }
      ],
      portrait: { hF: [8, 5], tool: -1.57 }
    },
    circe: {
      attack: [{ hF: [2, -18], tool: -1.6 }, { hF: [11, -13], tool: -0.9 }, { hF: [16, -6], tool: -0.35, lean: 0.08 }, { hF: [12, -10], tool: -0.8 }],
      ability: [
        { hF: [3, -20], tool: -1.5, hB: [10, -6], tilt: -0.15, mouth: 'smile' },
        { hF: [2, -21], tool: -1.6, hB: [11, -9], tilt: -0.25, mouth: 'open' },
        { hF: [2, -21], tool: -1.6, hB: [11, -9], tilt: -0.25, mouth: 'open' },
        { hF: [4, -20], tool: -1.4, hB: [10, -6], mouth: 'smile' }
      ],
      betray: [
        { hF: [6, -16], tool: -1.2, mouth: 'smirk' },
        { hF: [14, -10], tool: -0.6, mouth: 'smirk' },
        { hF: [17, -4], tool: -0.2, lean: 0.1, mouth: 'grin' },
        { hF: [8, -14], tool: -1.1, mouth: 'smirk', eyes: 'happy' }
      ],
      portrait: { hF: [6, -15], tool: -1.25, hB: [9, 4] }
    },
    penthesilea: {
      attack: [{ hF: [-4, -14], tool: -2.6, brow: 'angry' }, { hF: [8, -16], tool: -1.5, brow: 'angry' }, { hF: [17, -3], tool: -0.2, lean: 0.12, brow: 'angry' }, { hF: [12, 9], tool: 0.6, lean: 0.1 }],
      ability: [
        { lean: 0.32, hB: [15, 0], hF: [6, -16], tool: -1.4, mouth: 'roar', brow: 'angry' },
        { lean: 0.38, hB: [16, 1], hF: [7, -16], tool: -1.3, mouth: 'roar', brow: 'angry' },
        { lean: 0.38, hB: [16, 1], hF: [7, -16], tool: -1.3, mouth: 'roar', brow: 'angry' },
        { lean: 0.3, hB: [14, 1], hF: [6, -15], tool: -1.5, mouth: 'roar', brow: 'angry' }
      ],
      betray: [
        { hF: [-6, -10], tool: -2.8, mouth: 'smirk' },
        { hF: [6, -14], tool: -1.3, mouth: 'grin' },
        { hF: [17, -6], tool: -0.1, lean: 0.14, mouth: 'grin' },
        { hF: [3, -14], tool: -1.95, mouth: 'smirk', eyes: 'happy' }
      ],
      portrait: { hB: [9, 2] }
    },
    ariadne: {
      attack: [{ hF: [-5, -8] }, { hF: [8, -13] }, { hF: [17, -3], lean: 0.1 }, { hF: [13, 7] }],
      ability: [
        { hF: [14, -8], hB: [-12, -4], mouth: 'open', tilt: -0.1 },
        { hF: [15, -11], hB: [-13, -7], mouth: 'open', tilt: -0.15 },
        { hF: [15, -11], hB: [-13, -7], mouth: 'open', tilt: -0.15 },
        { hF: [14, -9], hB: [-12, -5], mouth: 'smile', tilt: -0.1 }
      ],
      betray: [{ hF: [12, 0], mouth: 'smile' }, { hF: [17, -2], lean: 0.1, mouth: 'smile', noBall: true }, { hF: [12, 4], mouth: 'smirk', noBall: true }, { hF: [6, -16], mouth: 'smirk', eyes: 'happy', noBall: true }],
      portrait: { hF: [9, -4], hB: [-1, 12] }
    },
    pandora: {
      attack: [{ lid: 0.25 }, { lid: 0.6, hB: [13, 3], hF: [10, 7] }, { lid: 0.9, tilt: -0.08, hB: [13, 3], hF: [10, 7] }, { lid: 0.3 }],
      ability: [
        { lid: 0.6, hB: [12, -4], hF: [10, -1], tilt: -0.15, mouth: 'grin' },
        { lid: 1, hB: [11, -8], hF: [9, -5], tilt: -0.25, mouth: 'open' },
        { lid: 1, hB: [11, -8], hF: [9, -5], tilt: -0.25, mouth: 'open' },
        { lid: 0.8, hB: [12, -6], hF: [10, -3], mouth: 'grin' }
      ],
      betray: [
        { lid: 0.5, hB: [16, 4], hF: [13, 8], lean: 0.08, mouth: 'grin' },
        { lid: 1, hB: [17, 3], hF: [14, 7], lean: 0.12, mouth: 'grin' },
        { lid: 0, hB: [15, 5], hF: [12, 9], lean: 0.06, mouth: 'o' },
        { lid: 0, hB: [13, 6], hF: [10, 10], mouth: 'grin', eyes: 'happy' }
      ],
      hurt: [{ lean: -0.2, tilt: -0.3, mouth: 'o', eyes: 'shut' }, { lean: -0.1, tilt: -0.15, mouth: 'o', eyes: 'shut' }],
      portrait: { hB: [12, 4], hF: [9, 8] }
    },
    orpheus: {
      attack: [{ hF: [9, -1] }, { hF: [11, 3] }, { hF: [12, 8] }, { hF: [10, 4] }],
      ability: [
        { hB: [9, -12], hF: [8, -8], tilt: -0.25, mouth: 'open', lyreTilt: -0.15 },
        { hB: [8, -15], hF: [7, -11], tilt: -0.32, mouth: 'open', lyreTilt: -0.2 },
        { hB: [8, -15], hF: [7, -11], tilt: -0.32, mouth: 'open', lyreTilt: -0.2 },
        { hB: [9, -13], hF: [8, -9], tilt: -0.28, mouth: 'open', lyreTilt: -0.15 }
      ],
      betray: [{ hF: [9, 0], mouth: 'smile', tilt: 0.1 }, { hF: [11, 4], mouth: 'smile', eyes: 'happy', tilt: 0.15 }, { hF: [12, 7], mouth: 'smirk', tilt: 0.1 }, { hF: [10, 4], mouth: 'sad', tilt: 0.05 }],
      portrait: { hB: [10, -4], hF: [9, -2] }
    }
  };
  function poseOf(id, anim, k) {
    const D = defOf(id);
    const P = Object.assign({ st: 'stand', lean: 0.04, tilt: 0, ph: 0 }, D.ride || {});
    const own = PO[id] && PO[id][anim];
    const gen = PO._[anim];
    const pick = (v) => (Array.isArray(v) ? v[Math.min(k, v.length - 1)] : v);
    if (own) Object.assign(P, pick(own));
    else if (gen) Object.assign(P, pick(gen));
    return P;
  }
  function animFrame(anim, at, t) {
    switch (anim) {
      case 'ride': case 'shade': return Math.floor(fract(t * 2) * 8) % 8;
      case 'run': return runFrame(t, 200);
      case 'attack': case 'ability': case 'betray': case 'ult': return Math.min(3, Math.floor(at * 4));
      case 'strike': return at < 0.4 ? 0 : 1;
      case 'jump': return at < 0.10 ? 0 : at < 0.32 ? 1 : at < 0.68 ? 2 : 3;   // PLAYTEST2 I13.5
      case 'hurt': case 'cast': case 'dash': case 'knock': case 'pose': return at < 0.5 ? 0 : 1;
      case 'kneel': return at < 0.5 ? 0 : 1;
      case 'offer': return Math.min(2, Math.floor(at * 3));
      case 'freed': return at < 0.12 ? 0 : at < 0.42 ? 1 : at < 0.55 ? 2 : at < 0.78 ? 3 : 4;
      case 'killed': return at < 0.18 ? 0 : at < 0.45 ? 1 : 2;
      default: return 0;
    }
  }
  function figurePose(id, anim, k) {
    const P = poseOf(id, anim, k);
    if (anim === 'ride' || anim === 'shade') P.ph = k / 8;
    else if (!P.ph) P.ph = (k % 4) / 4;
    return P;
  }
  const FIG_BOX = { x0: -56, y0: -108, w: 112, h: 120 };
  const SEAT_BOX = { x0: -58, y0: -88, w: 116, h: 128 };
  function figEntry(key, id, P, b, modeId, box) {
    return sprite(key, box || FIG_BOX, b, (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2; return renderFigure(c, id, P); }));
  }

  // Live touches over a cached figure: glows, Pandora's motes, Orpheus's notes, thrall eyes.
  function figureExtras(ctx, id, A, sc, t, modeId, alpha) {
    if (!A || modeId === 'flash') return;
    const thr = modeId === 'thrall';
    if (A.glow) {
      const g = A.glow;
      const pulse = id === 'deianira' ? 0.45 + 0.2 * Math.sin(t * TAU * 1.2) : 0.55 + 0.15 * Math.sin(t * 7);
      glow(ctx, g[0] * sc, g[1] * sc, g[2] * sc * (thr ? 1.2 : 1), thr ? TEAL : (modeId === 'shade' ? '#FFF6DA' : g[3]), pulse * alpha);
    }
    if (thr && A.eyes) {
      const e = A.eyes;
      glow(ctx, e[0] * sc, e[1] * sc, 5 * sc, TEAL, 0.8 * alpha);
      glow(ctx, e[2] * sc, e[3] * sc, 4 * sc, TEAL, 0.7 * alpha);
    }
    if (modeId !== 'normal') return;
    if (id === 'pandora' && A.lid) {
      ctx.fillStyle = '#B06BFF';
      for (let i = 0; i < 6; i++) {
        const k = fract(t * 0.45 + i / 6);
        const x = (A.lid[0] + Math.sin(t * 2 + i * 2.1) * (2 + k * 5)) * sc, y = (A.lid[1] - k * 22) * sc;
        ctx.globalAlpha = alpha * (1 - k) * 0.95;
        ctx.beginPath(); circ(ctx, x, y, (0.9 + (1 - k) * 0.8) * sc); ctx.fill();
      }
      ctx.globalAlpha = alpha;
      glow(ctx, A.lid[0] * sc, (A.lid[1] - 2) * sc, 7 * sc, '#B06BFF', 0.35 * alpha);
    }
    if (id === 'orpheus' && A.lyre) {
      for (let i = 0; i < 6; i++) {
        const k = fract(t * 0.35 + i / 6);
        const x = (A.lyre[0] - 6 - k * 44) * sc, y = (A.lyre[1] - 8 - k * 12 + Math.sin(t * 3 + i) * 3) * sc;
        ctx.globalAlpha = alpha * Math.sin(k * Math.PI) * 0.9;
        noteGlyph(ctx, x, y, 2.2 * sc, '#FFD66B', i % 2);
      }
      ctx.globalAlpha = alpha;
    }
  }
  function noteGlyph(ctx, x, y, s, col, kind) {
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(0.6, s * 0.35);
    ctx.beginPath();
    ell(ctx, x, y, s * 0.75, s * 0.55, -0.4);
    if (kind) ell(ctx, x + s * 1.5, y - s * 0.4, s * 0.75, s * 0.55, -0.4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + s * 0.65, y - s * 0.1); ctx.lineTo(x + s * 0.65, y - s * 2.6);
    if (kind) { ctx.lineTo(x + s * 2.15, y - s * 3.0); ctx.lineTo(x + s * 2.15, y - s * 0.5); }
    else ctx.quadraticCurveTo(x + s * 1.6, y - s * 2.2, x + s * 1.5, y - s * 1.3);
    ctx.stroke();
  }

  // =====================================================================================
  // 7. The chariot (DESIGN 4.0): bronze car, sun-disc wheel, two automaton horses
  // =====================================================================================
  const DECK = 20, DRIVER_DX = 2, WHEEL_R = 14;
  let lastVehicle = null;
  const CAR_BOX = { x0: -26, y0: -56, w: 56, h: 44 };
  const WHEEL_BOX = { x0: -17, y0: -17, w: 34, h: 34 };
  const HORSE_BOX = { x0: -40, y0: -80, w: 90, h: 86 };

  function carPanelPath(c) {
    c.moveTo(-21, -17);
    c.lineTo(-21.5, -39);
    c.quadraticCurveTo(-21, -42, -18, -42);
    c.bezierCurveTo(-4, -42, 8, -44, 16, -50.5);
    c.quadraticCurveTo(20, -53, 22.5, -50);
    c.bezierCurveTo(26.5, -44, 27, -32, 23, -19);
    c.quadraticCurveTo(22, -17, 19, -17);
    c.closePath();
  }
  function renderCar(c) {
    form(c, carPanelPath, '#C9862B', { sh: 4, rim: 2.6, grad: ['#E8AA4E', '#8A5A1E', -10, -48, 10, -16], hi: '#FFE2A0', lo: '#6E4414' });
    if (M.flat) return;
    // embossed inner rim
    c.save(); c.beginPath(); carPanelPath(c); c.clip();
    strokeP(c, (cc) => { cc.moveTo(-18.5, -20); cc.lineTo(-18.8, -37.5); cc.bezierCurveTo(-4, -38.6, 8, -40.4, 16.2, -46.4); cc.bezierCurveTo(23.4, -42, 23.6, -30, 20.5, -20); cc.closePath(); }, '#7A4C18', 0.9);
    strokeP(c, (cc) => { cc.moveTo(-18.2, -21); cc.lineTo(-18.5, -36.6); cc.bezierCurveTo(-4, -37.6, 8, -39.4, 15.8, -45.2); }, '#FFE2A0', 0.5);
    // a meander band along the top
    strokeP(c, (cc) => meander(cc, -17, 13, -34.2, 2.6), '#7A4C18', 0.6);
    // the sun rosette in the middle
    const sx = 1, sy = -25.5;
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      fillP(c, (cc) => poly(cc, [sx + Math.cos(a - 0.12) * 4.2, sy + Math.sin(a - 0.12) * 4.2, sx + Math.cos(a) * 7.4, sy + Math.sin(a) * 7.4, sx + Math.cos(a + 0.12) * 4.2, sy + Math.sin(a + 0.12) * 4.2]), i % 2 ? '#F2C46D' : '#E0A040');
    }
    form(c, (cc) => circ(cc, sx, sy, 4.4), '#FFD27A', { sh: 1.2, rim: 1, ink: 1.1, hi: '#FFF4CC', lo: '#C88A2A' });
    // rivets along the bottom
    for (let x = -17; x <= 18; x += 5) fillP(c, (cc) => circ(cc, x, -19.6, 0.7), '#7A4C18');
    c.restore();
    // the rail tube along the top edge
    strokeP(c, (cc) => { cc.moveTo(-21.5, -41.2); cc.bezierCurveTo(-4, -41.4, 8, -43.4, 16, -49.6); cc.quadraticCurveTo(19.6, -52, 22, -49.4); }, INK, 3.6);
    strokeP(c, (cc) => { cc.moveTo(-21.5, -41.2); cc.bezierCurveTo(-4, -41.4, 8, -43.4, 16, -49.6); cc.quadraticCurveTo(19.6, -52, 22, -49.4); }, '#F2C46D', 1.6);
  }
  function renderWheel(c) {
    const R = WHEEL_R;
    form(c, (cc) => { circ(cc, 0, 0, R); }, '#8A5A1E', { sh: 2, rim: 1.6, ink: 2, hi: '#C9862B' });
    fillP(c, (cc) => circ(cc, 0, 0, R - 3.2), M.flat || C('#3A2410'));
    // 8 spokes
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      const sp = (cc) => { cc.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); cc.lineTo(Math.cos(a) * (R - 2.6), Math.sin(a) * (R - 2.6)); };
      strokeP(c, sp, INK, 3.2);
      strokeP(c, sp, i % 2 ? '#C9862B' : '#E0A040', 1.6);
    }
    // the sun-disc hub
    if (!M.flat) for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + TAU / 16;
      fillP(c, (cc) => poly(cc, [Math.cos(a - 0.3) * 3.6, Math.sin(a - 0.3) * 3.6, Math.cos(a) * 6.0, Math.sin(a) * 6.0, Math.cos(a + 0.3) * 3.6, Math.sin(a + 0.3) * 3.6]), '#FFD27A');
    }
    form(c, (cc) => circ(cc, 0, 0, 4), '#FFD27A', { sh: 1, rim: 0.8, ink: 1.4, hi: '#FFF4CC', lo: '#C88A2A' });
    fillP(c, (cc) => circ(cc, 0, 0, 1.4), '#8A5A1E');
    if (!M.flat) strokeP(c, (cc) => { cc.arc(0, 0, R - 1.4, Math.PI * 1.05, Math.PI * 1.55); }, '#F2C46D', 0.9);
  }
  // One automaton horse at gallop phase p (0..1). far = the horse on the far side.
  function horseLegs(p) {
    const legs = [
      { x: -17, ph: 0.0, front: false, far: true }, { x: 13, ph: 0.4, front: true, far: true },
      { x: -19, ph: 0.12, front: false, far: false }, { x: 11, ph: 0.53, front: true, far: false }
    ];
    return legs.map((L) => {
      const q = fract(p + L.ph);
      let a1, a2;
      if (q < 0.45) {
        const u = q / 0.45;
        a1 = lerp(0.6, -0.62, u);
        a2 = a1 + (L.front ? 0.06 : -0.12);
      } else {
        const u = (q - 0.45) / 0.55;
        a1 = lerp(-0.62, 0.6, ease(u));
        const fold = Math.sin(Math.PI * u);
        a2 = L.front ? a1 - 1.7 * fold : a1 - 1.25 * fold + 0.1;
      }
      return { x: L.x, a1, a2, far: L.far, front: L.front };
    });
  }
  function renderHorse(c, p, far) {
    const bob = -Math.abs(Math.sin(p * TAU)) * 1.6;
    const pitch = Math.sin(p * TAU) * 0.035;
    const B = far ? (h) => mix(h, '#3A2418', 0.28) : (h) => h;
    const plate = B('#C9862B'), deep = B('#8A5A1E'), hi = B('#F2C46D');
    const legs = horseLegs(p);
    const hipY = -33;
    const drawLeg = (L) => {
      const k = V(L.x + Math.sin(L.a1) * 15, hipY + bob + Math.cos(L.a1) * 15);
      const f = V(k.x + Math.sin(L.a2) * 17, k.y + Math.cos(L.a2) * 17);
      const dim = L.far ? (h) => mix(h, '#2A1A12', 0.3) : (h) => h;
      limb(c, [L.x, hipY + bob, k.x, k.y], 5.6, dim(plate), { hi: dim(hi), lo: dim(deep) });
      limb(c, [L.x + (k.x - L.x) * 0.3, hipY + bob + (k.y - hipY - bob) * 0.3, k.x, k.y], 2.2, dim('#E8D3A0'), { ink: 0, rim: 0 });
      limb(c, [k.x, k.y, f.x, f.y], 3.0, dim(deep), { hi: dim(plate) });
      form(c, (cc) => circ(cc, k.x, k.y, 2.1), dim(hi), { sh: 0.6, rim: 0.5, ink: 1.2 });
      inFrame(c, f.x, f.y, -L.a2 * 0.5, () => form(c, (cc) => poly(cc, [-2.6, -2.4, 2.4, -2.4, 3.4, 1.2, -3.0, 1.2]), dim('#3A2614'), { sh: 0.5, rim: 0.6, ink: 1.2 }));
    };
    legs.filter((L) => L.far).forEach(drawLeg);
    c.save();
    c.translate(0, bob);
    c.rotate(pitch);
    // tail: a bundle of bronze rods
    for (let i = 0; i < 3; i++) {
      const w = Math.sin(p * TAU * 2 + i) * 1.5;
      const tl = (cc) => { cc.moveTo(-25, -45 + i * 1.4); cc.quadraticCurveTo(-34, -44 + i * 2 + w, -38, -34 + i * 3 + w); };
      strokeP(c, tl, INK, 3.2);
      strokeP(c, tl, i === 1 ? hi : plate, 1.5);
    }
    // neck
    const neck = (cc) => smooth(cc, [10, -49, 16, -56, 22, -64, 27, -66.5, 31, -62, 27, -54, 21, -42, 14, -36]);
    form(c, neck, plate, { sh: 3, rim: 2.2, hi, lo: deep });
    // body barrel
    const body = (cc) => smooth(cc, [-26, -44, -18, -51.5, 0, -51, 13, -50, 20, -45, 20.5, -36, 13, -30, -4, -29, -20, -30.5, -27, -36]);
    form(c, body, plate, { sh: 4.2, rim: 2.6, hi, lo: deep, grad: [hi, deep, -8, -52, 4, -28] });
    if (!M.flat) {
      c.save(); c.beginPath(); body(c); c.clip();
      strokeP(c, (cc) => { for (const x of [-16, -6, 4, 13]) { cc.moveTo(x, -53); cc.quadraticCurveTo(x + 2.4, -40, x, -28); } }, deep, 1.0);
      c.fillStyle = C(hi);
      c.beginPath();
      for (const x of [-16, -6, 4, 13]) for (let y = -48; y <= -32; y += 4) circ(c, x + 1.6 + (y + 40) * 0.02, y, 0.55);
      c.fill();
      strokeP(c, (cc) => { cc.moveTo(-22, -42); cc.quadraticCurveTo(0, -46, 18, -42); }, hi, 0.6);
      c.restore();
      c.save(); c.beginPath(); neck(c); c.clip();
      strokeP(c, (cc) => { cc.moveTo(15, -57); cc.lineTo(26, -50); cc.moveTo(19, -62); cc.lineTo(29, -56); }, deep, 0.9);
      c.restore();
    }
    // mane: bronze fin plates
    for (let i = 0; i < 4; i++) {
      const bx = 12 + i * 4.4, by = -52 - i * 3.6;
      form(c, (cc) => poly(cc, [bx - 2.2, by + 1.6, bx - 4.8 - i * 0.3, by - 4.6, bx + 1.8, by - 0.8]), hi, { sh: 0.8, rim: 0.6, ink: 1.2, lo: deep });
    }
    // head: angular wedge with an amber eye slit
    const head = (cc) => poly(cc, [24.4, -68, 30, -70.5, 35, -66.6, 41.5, -58.4, 41.4, -55.4, 37.4, -54.2, 30.4, -57, 25.4, -61.4]);
    form(c, head, plate, { sh: 2, rim: 1.8, hi, lo: deep });
    form(c, (cc) => poly(cc, [26.2, -70, 27.4, -75.4, 29.6, -70.2]), deep, { sh: 0.5, rim: 0.5, ink: 1.1 });
    form(c, (cc) => poly(cc, [29.2, -70.4, 31.4, -75.2, 32.4, -69.4]), plate, { sh: 0.5, rim: 0.5, ink: 1.1 });
    if (!M.flat) {
      strokeP(c, (cc) => { cc.moveTo(29.2, -60.8); cc.lineTo(38.4, -56.4); }, deep, 0.8);
      fillP(c, (cc) => poly(cc, [28.4, -65.2, 33.2, -64.0, 32.4, -62.6, 28.0, -63.6]), '#FFB347');
      fillP(c, (cc) => ell(cc, 40.2, -56.4, 0.9, 0.6, 0.4), '#2A1A10');
      // collar strap and yoke saddle
      strokeP(c, (cc) => { cc.moveTo(14, -53); cc.quadraticCurveTo(19, -45, 21, -37); }, '#6B4423', 2.4);
      form(c, (cc) => smooth(cc, [3, -50.6, 9, -55, 15, -54, 12.5, -49.5]), '#6B4423', { sh: 0.8, rim: 0.8, ink: 1.2 });
    }
    c.restore();
    legs.filter((L) => !L.far).forEach(drawLeg);
    return { eye: [30.8 + 0, -64 + bob], nose: [41, -55.5 + bob], withers: [9, -53 + bob] };
  }

  function vehicleSprites(b) {
    return {
      car: sprite('car|n|' + b, CAR_BOX, b, (c) => withMode(MODES.normal, () => { LW = 2; renderCar(c); })),
      wheel: sprite('wheel|n|' + b, WHEEL_BOX, b, (c) => withMode(MODES.normal, () => { LW = 2; renderWheel(c); }))
    };
  }
  function horseSprite(f, far, b) {
    return sprite('horse|' + (far ? 'f' : 'n') + '|' + f + '|' + b, HORSE_BOX, b, (c) => withMode(MODES.normal, () => { LW = 2; return renderHorse(c, f / 8, far); }));
  }
  // Car body + wheel in the vehicle's frame. Also used by drawRunner over the driver's legs.
  function drawCarFront(ctx, V0) {
    ctx.save();
    ctx.translate(V0.x, V0.y);
    if (V0.tilt) ctx.rotate(V0.tilt);
    ctx.scale(V0.sc, V0.sc);
    blit(ctx, V0.spr.car, 0, 0, 1);
    if (V0.flash > 0) blitSil(ctx, V0.spr.car, 0, 0, 1, V0.flash);
    ctx.save();
    ctx.translate(0, -WHEEL_R);
    ctx.rotate(V0.wheelA);
    blit(ctx, V0.spr.wheel, 0, 0, 1);
    if (V0.flash > 0) blitSil(ctx, V0.spr.wheel, 0, 0, 1, V0.flash);
    ctx.restore();
    if (V0.damage > 0.05) drawDamage(ctx, V0);
    ctx.restore();
  }
  function drawDamage(ctx, V0) {
    const d = V0.damage;
    ctx.globalAlpha = clamp(d * 1.4, 0, 0.85);
    ctx.fillStyle = '#2A1A14';
    ctx.beginPath();
    ell(ctx, -9, -28, 4.5, 3, 0.4);
    if (d > 0.35) ell(ctx, 12, -36, 3.5, 2.4, -0.3);
    if (d > 0.6) ell(ctx, -15, -35, 3, 2, 0);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (d > 0.5) {
      ctx.strokeStyle = '#4A2E14';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(4, -40); ctx.lineTo(7, -33); ctx.lineTo(5, -29);
      ctx.moveTo(-14, -24); ctx.lineTo(-10, -21);
      ctx.stroke();
    }
  }

  function drawVehicle(ctx, x, y, s) {
    if (!ctx) return;
    s = s || {};
    const t = num(s.t, 0);
    let speed = num(s.speed, 150);
    if (speed > 0 && speed < 40) speed *= 10;
    const sc = (s.depth != null ? s.depth : depthOf(y)) * num(s.scale, 1);
    const ps = pxScale(ctx);
    const b = bucketOf(ps * sc);
    const spr = vehicleSprites(b);
    const tilt = clamp(num(s.tilt, 0), -0.3, 0.3);
    const wheelA = (t * Math.max(30, speed)) / WHEEL_R;
    const flash = clamp(num(s.flash, 0), 0, 1);
    const damage = clamp(num(s.damage, 0), 0, 1);
    const rate = clamp(2.3 * Math.max(30, speed) / 150, 1.4, 3.3);
    const gp = t * rate;
    const shades = Array.isArray(s.shades) && !s.xray ? s.shades.slice(-3) : [];
    const banner = s.banner || bannerOf(s.runnerId || s.runner || s.id || 'alkaios');
    ctx.save();
    ctx.translate(x, y);
    // shadows on the road
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ell(ctx, 0, 1, 24 * sc, 5 * sc, 0);
    ell(ctx, 74 * sc, 1, 30 * sc, 5 * sc, 0);
    ell(ctx, 83 * sc, -6 * sc, 28 * sc, 4.5 * sc, 0);
    if (shades.length) ell(ctx, -44 * sc, 1, 18 * sc, 3.5 * sc, 0);
    ctx.fill();
    if (tilt) ctx.rotate(tilt);
    ctx.scale(sc, sc);
    // rear rail for the Shades, then the Shades themselves
    if (shades.length) {
      const L = 22 + shades.length * 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(-20, -19.5); ctx.lineTo(-20 - L, -19.5); ctx.moveTo(-20, -36); ctx.lineTo(-18 - L, -33); ctx.stroke();
      ctx.strokeStyle = '#A8722A'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-20, -19.5); ctx.lineTo(-20 - L, -19.5); ctx.stroke();
      ctx.strokeStyle = '#C9862B'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-20, -36); ctx.lineTo(-18 - L, -33); ctx.moveTo(-17 - L, -33.5); ctx.lineTo(-19 - L, -19.5); ctx.moveTo(-6 - L * 0.5, -34.4); ctx.lineTo(-8 - L * 0.5, -19.5); ctx.stroke();
      const offs = [-26, -40, -54];
      for (let i = 0; i < shades.length; i++) {
        drawShadeFigure(ctx, shades[shades.length - 1 - i], DRIVER_DX + offs[i], -19.5, t + i * 0.37, ps * sc);
      }
    }
    // pennant pole and pennant in the runner's banner colour
    drawPennant(ctx, t, banner, speed);
    // far horse, pole and reins, near horse
    const ff = Math.floor(fract(gp + 0.27) * 8) % 8, nf = Math.floor(fract(gp) * 8) % 8;
    const hf = horseSprite(ff, true, b), hn = horseSprite(nf, false, b);
    ctx.save(); ctx.translate(82, -7); ctx.scale(0.97, 0.97); blit(ctx, hf, 0, 0, 1); if (flash > 0) blitSil(ctx, hf, 0, 0, 1, flash); ctx.restore();
    ctx.lineCap = 'round';
    const pole = (cc) => { cc.moveTo(22, -22); cc.quadraticCurveTo(48, -26, 80, -48); };
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.beginPath(); pole(ctx); ctx.stroke();
    ctx.strokeStyle = '#8A5A1E'; ctx.lineWidth = 2.6; ctx.beginPath(); pole(ctx); ctx.stroke();
    ctx.strokeStyle = '#E0A040'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(23, -23.4); ctx.quadraticCurveTo(48, -27.4, 79, -49.4); ctx.stroke();
    ctx.strokeStyle = '#4A2E18'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(19, -50); ctx.quadraticCurveTo(70, -62, 122, -65); ctx.stroke();
    ctx.save(); ctx.translate(72, 0); blit(ctx, hn, 0, 0, 1); if (flash > 0) blitSil(ctx, hn, 0, 0, 1, flash); ctx.restore();
    ctx.strokeStyle = '#4A2E18'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(20, -50); ctx.quadraticCurveTo(64, -58, 110, -57); ctx.stroke();
    // yoke across the withers
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(78, -48); ctx.lineTo(93, -59); ctx.stroke();
    ctx.strokeStyle = '#C9862B'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(78, -48); ctx.lineTo(93, -59); ctx.stroke();
    // amber eye glows and steam puffs every 0.6 s
    const bobN = -Math.abs(Math.sin((nf / 8) * TAU)) * 1.6, bobF = -Math.abs(Math.sin((ff / 8) * TAU)) * 1.6;
    glow(ctx, 72 + 31, -64 + bobN, 4.5, '#FFB347', 0.55);
    glow(ctx, 82 + 31 * 0.97, -7 + (-64 + bobF) * 0.97, 4, '#FFB347', 0.45);
    steamPuffs(ctx, t, 72 + 41, -55.5 + bobN, 0);
    steamPuffs(ctx, t, 82 + 41 * 0.97, -7 - 55.5 * 0.97 + bobF, 0.3);
    ctx.restore();
    // car body and wheel (drawRunner repeats these over the driver's legs)
    const V0 = { x, y, sc, tilt, wheelA, flash, damage, spr };
    lastVehicle = V0;
    drawCarFront(ctx, V0);
    // dust kicked up behind the wheel; smoke when badly damaged
    ctx.save();
    ctx.translate(x, y);
    if (tilt) ctx.rotate(tilt);
    ctx.scale(sc, sc);
    for (let i = 0; i < 3; i++) {
      const k = fract(t * 2.2 + i / 3);
      ctx.globalAlpha = (1 - k) * 0.35;
      ctx.fillStyle = '#E8C08A';
      ctx.beginPath(); circ(ctx, -14 - k * 26, -2 - k * 8 - hash(i + Math.floor(t * 2.2 + i / 3)) * 4, 2.5 + k * 5); ctx.fill();
    }
    if (damage > 0.5) {
      for (let i = 0; i < 3; i++) {
        const k = fract(t * 1.1 + i / 3);
        ctx.globalAlpha = (1 - k) * 0.5 * (damage - 0.4);
        ctx.fillStyle = '#4A4448';
        ctx.beginPath(); circ(ctx, 2 - k * 30, -40 - k * 22, 3 + k * 6); ctx.fill();
      }
    }
    ctx.restore();
  }
  function steamPuffs(ctx, t, x, y, off) {
    const k = fract(t / 0.6 + off);
    for (let i = 0; i < 2; i++) {
      const kk = fract(k + i * 0.5);
      ctx.globalAlpha = (1 - kk) * 0.55;
      ctx.fillStyle = '#EDEAE4';
      ctx.beginPath(); circ(ctx, x - kk * 22, y - kk * 7, 1.8 + kk * 4.2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawPennant(ctx, t, banner, speed) {
    const px = -20, top = -100;
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-19, -20); ctx.lineTo(px, top); ctx.stroke();
    ctx.strokeStyle = '#8A5A1E'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-19, -20); ctx.lineTo(px, top); ctx.stroke();
    const wv = (i) => Math.sin(t * 9 - i * 1.3) * (1.6 + i * 0.9);
    const L = 30 * clamp(speed / 150, 0.7, 1.2);
    const path = (cc) => {
      cc.moveTo(px, top + 1);
      cc.quadraticCurveTo(px - L * 0.35, top - 0.5 + wv(1), px - L * 0.68, top + 1 + wv(2));
      cc.lineTo(px - L, top + 0.5 + wv(3));
      cc.lineTo(px - L * 0.78, top + 6.5 + wv(2.6));
      cc.lineTo(px - L * 0.98, top + 12 + wv(3));
      cc.quadraticCurveTo(px - L * 0.5, top + 12.5 + wv(1.6), px, top + 13);
      cc.closePath();
    };
    form(ctx, path, banner, { sh: 2, rim: 1.4, ink: 1.6 });
    ctx.fillStyle = rgba('#FFF2D2', 0.5);
    ctx.beginPath(); circ(ctx, px - L * 0.3, top + 6.5 + wv(1) * 0.6, 2.2); ctx.fill();
    ctx.fillStyle = '#FFD27A';
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
    ctx.beginPath(); circ(ctx, px, top - 1.5, 2.4); ctx.fill(); ctx.stroke();
  }
  function drawShadeFigure(ctx, id, x, y, t, need) {
    const b = bucketOf(need * 0.85);
    const k = Math.floor(fract(t * 2) * 8) % 8;
    const P = figurePose(id, 'ride', k);
    const e = figEntry('fig|' + id + '|shade|ride|' + k + '|' + b, id, P, b, 'shade', FIG_BOX);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.45;
    const bob = Math.sin(t * 2.4 + id.length) * 2;
    blit(ctx, e, x, y + bob, 0.8);
    ctx.globalAlpha = ga;
    glow(ctx, x + 2, y + bob - 30, 16, '#FFE9A8', 0.18);
  }

  // =====================================================================================
  // 8. drawRunner
  // =====================================================================================
  function vehicleAt(x, y) {
    const v = lastVehicle;
    if (v && Math.abs(v.x - x) < 20 && Math.abs(v.y - y) < 4) return v;
    return null;
  }
  function drawRunner(ctx, id, x, y, s) {
    if (!ctx) return;
    s = s || {};
    id = String(id || 'alkaios');
    const t = num(s.t, 0);
    const at = clamp(num(s.animT, 0), 0, 1);
    const onDeck = !s.onFoot;
    // DUEL §1.2: on foot, `ride` is the run cycle; the duel anims map onto the side view's existing poses
    let anim = ANIM_FRAMES[s.anim] ? s.anim : POSE_ALIAS[s.anim] ? 'pose' : 'ride';
    let k = animFrame(anim, at, t);
    if (POSE_ALIAS[s.anim]) k = POSE_ALIAS[s.anim][1];
    if (anim === 'ride' && !onDeck) anim = 'run';
    if (anim === 'run') k = runFrame(t, s.speed);
    else if (anim === 'strike' || anim === 'cast') { k = anim === 'strike' ? (k ? 2 : 0) : (k ? 3 : 2); anim = 'attack'; }
    else if (anim === 'knock') anim = 'hurt';
    else if (anim === 'dash') { anim = 'run'; k = 2; }
    else if (anim === 'pose') { anim = 'freed'; k = k ? 4 : 1; }
    const facing = s.facing === -1 ? -1 : 1;
    const dsc = (s.depth != null ? s.depth : depthOf(y)) * num(s.scale, 1);
    const ps = pxScale(ctx);
    const modeId = anim === 'shade' ? 'shade' : 'normal';
    let alpha = num(s.alpha, 1), sc = dsc, dx = 0, dy = 0, rot = 0;
    if (anim === 'shade') {
      sc *= 0.8;
      alpha *= 0.45 * (s.animT == null ? 1 : clamp(at * 1.6, 0, 1));
      dy = Math.sin(t * 2.4 + id.length) * 2;
      if (s.animT != null && at < 1) dy += (1 - ease(at)) * 22;
    } else if (anim === 'ride' || anim === 'attack' || anim === 'ability') {
      dy = -Math.abs(Math.sin(t * 8.2)) * 0.7;
    } else if (anim === 'run') {
      dy = -Math.abs(Math.sin(k / 8 * TAU)) * 3;
    } else if (anim === 'freed' && s.anim !== 'pose' && !POSE_ALIAS[s.anim]) {
      if (at >= 0.12 && at < 0.42) dy = -Math.sin(Math.PI * (at - 0.12) / 0.3) * 34;
    } else if (anim === 'killed') {
      const u = seg(at, 0.15, 1);
      rot = -ease(u) * 1.9;
      dx = -u * u * 46;
      dy = u * u * 40 - Math.sin(u * Math.PI) * 16;
      alpha *= 1 - seg(at, 0.78, 1);
    }
    if (alpha <= 0.005) return;
    const P = anim === 'run' ? sideRunPose(id, k) : figurePose(id, anim, k);
    const b = bucketOf(ps * sc);
    const e = figEntry('fig|' + id + '|' + modeId + '|' + anim + '|' + k + '|' + b, id, P, b, modeId, FIG_BOX);
    const vh = onDeck && anim !== 'shade' ? vehicleAt(x, y) : null;
    ctx.save();
    if (!onDeck) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ell(ctx, x, y + 0.5, 13 * dsc, 3.6 * dsc, 0); ctx.fill();
    }
    ctx.translate(x, y);
    if (vh && vh.tilt) ctx.rotate(vh.tilt);
    const feet = onDeck ? -DECK * (vh ? vh.sc : dsc) : 0;
    ctx.translate((onDeck ? DRIVER_DX * dsc : 0) + dx * sc * facing, feet + dy * sc);
    if (rot) ctx.rotate(rot * facing);
    ctx.scale(facing, 1);
    ctx.globalAlpha *= alpha;
    blit(ctx, e, 0, 0, sc);
    const thr = clamp(num(s.thrall, 0), 0, 1);
    if (thr > 0.01 && anim !== 'shade') {
      const bt = bucketOf(ps * sc);
      const et = figEntry('fig|' + id + '|thrall|' + anim + '|' + k + '|' + bt, id, P, bt, 'thrall', FIG_BOX);
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * thr;
      blit(ctx, et, 0, 0, sc);
      figureExtras(ctx, id, et.extra, sc, t, 'thrall', 1);
      ctx.globalAlpha = ga;
    }
    figureExtras(ctx, id, e.extra, sc, t, modeId, 1 - thr);
    const fl = clamp(num(s.flash, 0), 0, 1);
    if (fl > 0) blitSil(ctx, e, 0, 0, sc, fl);
    ctx.restore();
    if (vh && (anim !== 'killed' || at < 0.4)) {
      drawCarFront(ctx, vh);
      if (id === 'circe' && anim !== 'killed') drawPigFamiliar(ctx, vh, t);
    }
  }
  function drawPigFamiliar(ctx, V0, t) {
    ctx.save();
    ctx.translate(V0.x, V0.y);
    if (V0.tilt) ctx.rotate(V0.tilt);
    ctx.scale(V0.sc, V0.sc);
    const bob = Math.abs(Math.sin(t * 8.2)) * -0.8;
    const b = bucketOf(pxScale(ctx));
    const e = sprite('pigfam|' + b, { x0: -8, y0: -12, w: 16, h: 14 }, b, (c) => withMode(MODES.normal, () => { LW = 1.4; drawPig(c, 0, 0, 0.62, null, 0); }));
    blit(ctx, e, 14, -45 + bob, 1);
    ctx.restore();
  }
  // A small pink pig (Circe's familiar, the swine flick and the pigged runner), feet at (x,y).
  function drawPig(c, x, y, s, keyId, trot) {
    inFrame(c, x, y, 0, () => {
      c.scale(s, s);
      const pink = '#F4A6B8', deep = '#D07890';
      const lg = (lx, ph) => { const a = Math.sin(trot * TAU + ph) * 0.5; limb(c, [lx, -6, lx + Math.sin(a) * 5, -6 + Math.cos(a) * 5.6], 2.6, deep, { rim: 0 }); };
      lg(-4.4, 0); lg(4.6, Math.PI);
      form(c, (cc) => smooth(cc, [-9, -10, -2, -14.4, 6, -13.6, 10.6, -10, 10.2, -5.6, 4, -4, -5, -4.2, -9.6, -6.6]), pink, { sh: 2, rim: 1.6, hi: '#FFE0E8', lo: deep });
      lg(-6.4, Math.PI * 0.5); lg(6.6, Math.PI * 1.5);
      form(c, (cc) => smooth(cc, [8, -14.6, 12.4, -15.4, 15.4, -11.6, 14.6, -8, 10, -7.6, 8.2, -10]), pink, { sh: 1.4, rim: 1.2, hi: '#FFE0E8', lo: deep });
      form(c, (cc) => ell(cc, 15.2, -10.2, 1.6, 2.2, 0), '#F7B8C8', { sh: 0.5, rim: 0.5, ink: 1 });
      fillP(c, (cc) => { circ(cc, 15.4, -10.9, 0.45); circ(cc, 15.4, -9.5, 0.45); }, '#8A3A50');
      fillP(c, (cc) => circ(cc, 12.6, -12.4, 0.8), '#1A1012');
      form(c, (cc) => poly(cc, [9.6, -14.2, 10.4, -18.4, 12.6, -15.0]), deep, { sh: 0.4, rim: 0.4, ink: 1 });
      strokeP(c, (cc) => { cc.moveTo(-9.2, -9); cc.bezierCurveTo(-12, -11, -10, -13.6, -12.4, -13.2); }, deep, 1.1);
      if (keyId) inFrame(c, 12.2, -15.2, -0.15, () => { c.scale(0.62, 0.62); drawHeadKeyWorn(c, keyId); });
    });
  }

  // =====================================================================================
  // 9. Mounts (DESIGN 7.3 to 7.10, 14.5): cold colours, teal soulfire, one warm cloth
  // =====================================================================================
  const farM = (h) => mix(h, '#242030', 0.32);
  function footStep(p, ph, stride, lift, sf) {
    const q = fract(p + ph);
    sf = sf || 0.55;
    if (q < sf) return [lerp(stride, -stride, q / sf), 0];
    const u = (q - sf) / (1 - sf);
    return [lerp(-stride, stride, ease(u)), -Math.sin(Math.PI * u) * lift];
  }
  function drawFoot(c, x, y, a, w, o) {
    const ang = (a - Math.PI / 2) * 0.6;
    const col = o.footCol || '#2A2024';
    inFrame(c, x, y, ang, () => {
      if (o.foot === 'hoof') {
        form(c, (cc) => poly(cc, [-w * 0.85, -w * 0.5, w * 0.85, -w * 0.5, w * 1.2, w * 0.75, -w * 0.95, w * 0.75]), col, { sh: 1.4, rim: 1, hi: '#5A4C50' });
      } else if (o.foot === 'trotter') {
        form(c, (cc) => { poly(cc, [-w * 0.8, -w * 0.4, 0, -w * 0.4, w * 0.2, w * 0.7, -w * 0.95, w * 0.7]); poly(cc, [w * 0.1, -w * 0.4, w * 0.85, -w * 0.4, w * 1.15, w * 0.7, w * 0.3, w * 0.7]); }, col, { sh: 1, rim: 0.8 });
      } else {
        form(c, (cc) => smooth(cc, [-w * 0.9, -w * 0.3, -w * 0.2, -w * 0.8, w * 1.0, -w * 0.5, w * 1.6, w * 0.2, w * 1.3, w * 0.7, -w * 0.9, w * 0.7]), o.pawCol || col, { sh: 1.4, rim: 1.1, lo: o.lo, hi: o.hi });
        if (!M.flat) strokeP(c, (cc) => { cc.moveTo(w * 0.35, w * 0.1); cc.lineTo(w * 0.45, w * 0.7); cc.moveTo(w * 0.95, 0); cc.lineTo(w * 1.05, w * 0.65); }, o.lo || INK, 0.9);
        if (o.claws) {
          for (let i = 0; i < 3; i++) {
            const cx = w * (0.9 + i * 0.36), cy = w * (0.55 - i * 0.12);
            flat(c, (cc) => poly(cc, [cx - 1.4, cy - 1.2, cx + 4.6 + i, cy + 1.6, cx + 0.2, cy + 1.6]), o.claws, 1);
          }
        }
      }
    });
  }
  // A two-segment leg from hip to a foot target, knee by IK (sgn +1: joint points back).
  function qLeg(c, hx, hy, fx, fy, L1, L2, sgn, w1, w2, col, o) {
    o = o || DEF_FORM;
    const r = ik(hx, hy, fx, fy, L1, L2, sgn);
    const k = r.e, f = r.h;
    form(c, (cc) => capsule(cc, k.x, k.y, f.x, f.y, w2, w2 * 0.72), col, { sh: w2 * 0.7, rim: w2 * 0.35, lo: o.lo, hi: o.hi });
    form(c, (cc) => capsule(cc, hx, hy, k.x, k.y, w1, w2 * 1.04), col, { sh: w1 * 0.6, rim: w1 * 0.3, lo: o.lo, hi: o.hi });
    if (o.foot) drawFoot(c, f.x, f.y, Math.atan2(f.y - k.y, f.x - k.x), w2 * 0.9, o);
    return { k, f };
  }
  function legSet(c, p, list, far, base) {
    for (const L of list) {
      if (!!L.far !== far) continue;
      const st = L.foot || footStep(p, L.ph, base.stride, base.lift, base.sf);
      const col = far ? farM(base.col) : base.col;
      const o = Object.assign({}, base.o, far ? { lo: farM(base.o.lo || dk(base.col)), hi: farM(base.o.hi || lt(base.col)), footCol: farM(base.o.footCol || '#2A2024') } : {});
      qLeg(c, L.x, base.hipY + (L.dy || 0), L.x + (L.fx || 0) + st[0], st[1] - (base.footH || 0), L.L1 || base.L1, L.L2 || base.L2, L.sgn, base.w1, base.w2, col, o);
    }
  }
  function saddleCloth(c, pts, col, trim) {
    form(c, (cc) => smooth(cc, pts, true, 0.5), col, { sh: 3, rim: 1.8, hi: lt(col, 0.35), lo: dk(col, 0.45) });
    if (M.flat) return;
    strokeP(c, (cc) => { cc.moveTo(pts[pts.length - 2], pts[pts.length - 1]); cc.lineTo(pts[pts.length - 4], pts[pts.length - 3]); }, trim || '#E0B050', 1.6);
  }
  function eyeDot(c, x, y, r) {
    fillP(c, (cc) => ell(cc, x, y, r * 1.3, r, 0), '#0E0A12');
    fillP(c, (cc) => circ(cc, x, y, r * 0.8), SOUL());
    if (!M.flat) fillP(c, (cc) => circ(cc, x - r * 0.2, y - r * 0.25, r * 0.32), '#F2FFFC');
  }

  // ---- Nessus: the undead centaur (7.3) --------------------------------------------------
  function rNessus(c, f, pose) {
    const p = f / 4;
    const bob = -Math.abs(Math.sin(p * TAU + 0.6)) * 3.2;
    const H = '#8C6A4A', HL = '#B08C68', HD = '#5A4230';
    const MN = '#7A8C6E', ML = '#A6B796', MDk = '#4C5A44';
    const legs = [
      { x: -50, ph: 0.0, sgn: 1, far: true }, { x: 32, ph: 0.42, sgn: -1, far: true },
      { x: -56, ph: 0.12, sgn: 1 }, { x: 26, ph: 0.55, sgn: -1 }
    ];
    const base = { col: H, hipY: -84 + bob, L1: 44, L2: 50, w1: 9, w2: 6, stride: 22, lift: 16, footH: 4, o: { foot: 'hoof', lo: HD, hi: HL } };
    legSet(c, p, legs, true, base);
    // ragged black tail
    const tw = Math.sin(p * TAU) * 5;
    form(c, (cc) => { cc.moveTo(-84, -104 + bob); cc.bezierCurveTo(-104, -108 + bob, -120, -92 + tw, -130, -60 + tw); cc.lineTo(-124, -64 + tw); cc.lineTo(-126, -50 + tw); cc.lineTo(-118, -62 + tw); cc.bezierCurveTo(-110, -78 + bob, -100, -90 + bob, -86, -92 + bob); cc.closePath(); }, '#2A2226', { sh: 2, rim: 1.4, hi: '#5A5058' });
    // the great bow slung across his back
    const bowP = (cc) => { cc.moveTo(36, -186 + bob); cc.bezierCurveTo(10, -176 + bob, 4, -128 + bob, 20, -100 + bob); };
    strokeP(c, bowP, INK, 6.6); strokeP(c, bowP, '#5A3A22', 4.2);
    strokeP(c, (cc) => { cc.moveTo(36, -186 + bob); cc.lineTo(20, -100 + bob); }, '#D8D0C0', 0.9);
    // far arm
    const shout = pose === 'shout';
    limb(c, [44, -158 + bob, 34, -136 + bob, 24, -120 + bob], 8.4, farM(MN), { lo: farM(MDk) });
    form(c, (cc) => circ(cc, 24, -119 + bob, 5.6), farM(MN), { sh: 1.4, rim: 1 });
    // horse barrel
    const body = (cc) => smooth(cc, [-90, -98, -78, -112, -40, -117, 0, -114, 32, -112, 54, -104, 62, -90, 54, -72, 30, -64, 0, -62, -40, -64, -70, -68, -90, -82].map((v, i) => (i % 2 ? v + bob : v)));
    form(c, body, H, { sh: 7, rim: 3.2, hi: HL, lo: HD });
    if (!M.flat) {
      c.save(); c.beginPath(); body(c); c.clip();
      // the rotted flank: dark hollow, teal soulfire, four white rib arcs
      fillP(c, (cc) => ell(cc, -12, -84 + bob, 36, 17, -0.05), '#2E2420');
      fillP(c, (cc) => ell(cc, -12, -83 + bob, 27, 11, 0), rgba(SOUL(), 0.4));
      for (let i = 0; i < 4; i++) {
        const x = -40 + i * 15;
        const rib = (cc) => { cc.moveTo(x - 2, -101 + bob); cc.quadraticCurveTo(x + 13, -88 + bob, x + 5, -68 + bob); };
        strokeP(c, rib, INK, 5.6);
        strokeP(c, rib, '#E8E0CC', 3.2);
      }
      strokeP(c, (cc) => { cc.moveTo(-80, -86 + bob); cc.quadraticCurveTo(-70, -100 + bob, -56, -106 + bob); cc.moveTo(40, -100 + bob); cc.quadraticCurveTo(50, -90 + bob, 48, -74 + bob); }, HD, 1.4);
      c.restore();
    }
    legSet(c, p, legs, false, base);
    // haunch and shoulder muscles over the near leg tops
    // (no ink of their own: they melt into the barrel; a crease marks each)
    form(c, (cc) => smooth(cc, [-84, -98, -62, -110, -42, -100, -42, -80, -58, -70, -80, -76].map((v, i) => (i % 2 ? v + bob : v))), H, { sh: 4, rim: 2.2, hi: HL, lo: HD, ink: 0 });
    form(c, (cc) => smooth(cc, [22, -106, 40, -108, 50, -92, 42, -72, 26, -74, 18, -92].map((v, i) => (i % 2 ? v + bob : v))), H, { sh: 3, rim: 2, hi: HL, lo: HD, ink: 0 });
    if (!M.flat) {
      strokeP(c, (cc) => {
        cc.moveTo(-44, -98 + bob); cc.quadraticCurveTo(-38, -84 + bob, -50, -72 + bob);
        cc.moveTo(20, -98 + bob); cc.quadraticCurveTo(16, -84 + bob, 26, -74 + bob);
      }, HD, 1.6);
    }
    // the violet saddle cloth behind the man-torso (the one warm block)
    saddleCloth(c, [-40, -118 + bob, -6, -120 + bob, 14, -116 + bob, 12, -101 + bob, -36, -101 + bob], '#5B2A86', '#E0B050');
    // the man-torso rising at the front
    const torso = (cc) => smooth(cc, [34, -100, 36, -124, 32, -146, 32, -160, 42, -168, 58, -169, 70, -160, 68, -142, 62, -124, 62, -100].map((v, i) => (i % 2 ? v + bob : v)));
    form(c, torso, MN, { sh: 5, rim: 2.6, hi: ML, lo: MDk });
    if (!M.flat) {
      strokeP(c, (cc) => { cc.moveTo(46, -150 + bob); cc.quadraticCurveTo(56, -146 + bob, 64, -150 + bob); cc.moveTo(52, -138 + bob); cc.lineTo(52, -112 + bob); cc.moveTo(46, -128 + bob); cc.lineTo(58, -128 + bob); cc.moveTo(46, -118 + bob); cc.lineTo(58, -118 + bob); }, MDk, 1.3);
      strokeP(c, (cc) => { cc.moveTo(36, -112 + bob); cc.quadraticCurveTo(48, -106 + bob, 60, -110 + bob); }, '#2E2420', 1.8);
    }
    // head: wild black hair, beard, reed crown, teal eyes
    const hx = 60, hy = -182 + bob;
    form(c, (cc) => smooth(cc, [hx - 16, hy - 6, hx - 8, hy - 16, hx + 4, hy - 16, hx + 10, hy - 8, hx - 4, hy + 4, hx - 18, hy + 10, hx - 22, hy + 2]), '#16100E', { sh: 2, rim: 1.4, hi: '#3E3430' });
    form(c, (cc) => smooth(cc, [hx - 9, hy - 10, hx + 3, hy - 13, hx + 11, hy - 8, hx + 14, hy - 1, hx + 17, hy + 3, hx + 12, hy + 6, hx + 10, hy + 12, hx - 2, hy + 12, hx - 10, hy + 4]), MN, { sh: 2.6, rim: 1.8, hi: ML, lo: MDk });
    form(c, (cc) => smooth(cc, [hx - 8, hy + 4, hx + 4, hy + 6, hx + 13, hy + 7, hx + 12, hy + 18, hx + 6, hy + 28, hx + 2, hy + 22, hx - 3, hy + 30, hx - 6, hy + 18, hx - 12, hy + 22, hx - 10, hy + 10]), '#16100E', { sh: 2, rim: 1.4, hi: '#3E3430' });
    if (shout) fillP(c, (cc) => ell(cc, hx + 8, hy + 9, 3.6, 3.2, 0), '#3A0E10');
    eyeDot(c, hx + 7, hy - 3, 2.2);
    strokeP(c, (cc) => { cc.moveTo(hx + 2, hy - 7); cc.lineTo(hx + 12, hy - 5); }, INK, 2.2);
    for (let i = 0; i < 7; i++) {
      const rx = hx - 12 + i * 4.2, rl = 14 + (i % 3) * 5;
      const ra = -0.35 + i * 0.1;
      const tip = [rx + Math.sin(ra) * rl, hy - 12 - Math.cos(ra) * rl];
      strokeP(c, (cc) => { cc.moveTo(rx, hy - 10); cc.lineTo(tip[0], tip[1]); }, INK, 3.4);
      strokeP(c, (cc) => { cc.moveTo(rx, hy - 10); cc.lineTo(tip[0], tip[1]); }, i % 2 ? '#6E7E3A' : '#8A9A4A', 1.8);
      if (i === 1 || i === 5) form(c, (cc) => ell(cc, tip[0], tip[1] + 3, 1.8, 4, ra), '#5A3A22', { sh: 0.6, rim: 0.6, ink: 1.2 });
    }
    // near arm: hanging fist, or raised in a shout
    const na = shout ? [62, -160, 76, -176, 80, -196] : [62, -158, 74, -138, 86, -126];
    limb(c, na.map((v, i) => (i % 2 ? v + bob : v)), 9, MN, { lo: MDk, hi: ML });
    form(c, (cc) => circ(cc, na[4], na[5] + bob, 6.2), MN, { sh: 1.6, rim: 1.2, hi: ML, lo: MDk });
    return { seat: [-14, -118 + bob], stance: 'side', eyes: [[hx + 7, hy - 3, 7]], glows: [[-14, -88 + bob, 26]], top: hy - 30 };
  }

  // ---- The Calydonian Boar (7.4) --------------------------------------------------------
  function rBoar(c, f, pose) {
    const p = f / 4;
    const bob = -Math.abs(Math.sin(p * TAU)) * 2.6;
    const B = '#4A3A34', BL = '#6E5A50', BD = '#2A201C';
    const legs = [
      { x: -60, ph: 0.5, sgn: 1, far: true }, { x: 28, ph: 0.0, sgn: -1, far: true },
      { x: -66, ph: 0.0, sgn: 1 }, { x: 22, ph: 0.5, sgn: -1 }
    ];
    const base = { col: B, hipY: -44 + bob, L1: 25, L2: 25, w1: 11, w2: 7.5, stride: 14, lift: 10, footH: 3, sf: 0.5, o: { foot: 'trotter', lo: BD, hi: BL } };
    legSet(c, p, legs, true, base);
    const ys = (a) => a.map((v, i) => (i % 2 ? v + bob : v));
    // far tusk behind the snout
    form(c, (cc) => { cc.moveTo(104, -40 + bob); cc.quadraticCurveTo(108, -62 + bob, 96, -74 + bob); cc.quadraticCurveTo(100, -60 + bob, 96, -40 + bob); cc.closePath(); }, '#B8B09A', { sh: 1.2, rim: 0.8 });
    const body = (cc) => smooth(cc, ys([-94, -56, -88, -78, -62, -92, -24, -100, 10, -108, 36, -104, 56, -92, 74, -78, 94, -62, 106, -52, 112, -44, 108, -34, 90, -32, 70, -28, 48, -24, 18, -24, -22, -24, -62, -28, -86, -38]));
    form(c, body, B, { sh: 7, rim: 3, hi: BL, lo: BD });
    if (!M.flat) {
      c.save(); c.beginPath(); body(c); c.clip();
      fillP(c, (cc) => ell(cc, -10, -22 + bob, 80, 14, 0), '#3A2C28');
      strokeP(c, (cc) => { for (let i = 0; i < 9; i++) { const x = -70 + i * 15; cc.moveTo(x, -70 + bob); cc.lineTo(x - 5, -54 + bob); } }, BD, 1.2);
      // scarred snout
      strokeP(c, (cc) => { cc.moveTo(80, -66 + bob); cc.lineTo(96, -52 + bob); cc.moveTo(86, -70 + bob); cc.lineTo(92, -60 + bob); cc.moveTo(76, -50 + bob); cc.lineTo(88, -44 + bob); }, '#A89488', 1.4);
      c.restore();
    }
    // ridge of 12 bristle triangles tipped teal
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      const x = (1 - u) * (1 - u) * -80 + 2 * (1 - u) * u * 0 + u * u * 58;
      const y = (1 - u) * (1 - u) * -84 + 2 * (1 - u) * u * -124 + u * u * -92 + bob;
      const hgt = 13 + Math.sin(u * Math.PI) * 7, a = -0.55 + u * 0.2;
      const tx = x + Math.sin(a) * hgt, ty = y - Math.cos(a) * hgt;
      form(c, (cc) => poly(cc, [x - 5, y + 3, tx, ty, x + 5, y + 3]), BD, { sh: 1.2, rim: 0.8, ink: 1.6, hi: BL });
      fillP(c, (cc) => poly(cc, [lerp(x - 5, tx, 0.6), lerp(y + 3, ty, 0.6), tx, ty, lerp(x + 5, tx, 0.6), lerp(y + 3, ty, 0.6)]), SOUL());
    }
    legSet(c, p, legs, false, base);
    form(c, (cc) => smooth(cc, ys([-88, -60, -76, -76, -54, -72, -50, -50, -70, -40, -86, -44])), B, { sh: 3, rim: 2, hi: BL, lo: BD });
    form(c, (cc) => smooth(cc, ys([10, -74, 32, -80, 40, -58, 30, -40, 14, -44])), B, { sh: 3, rim: 2, hi: BL, lo: BD });
    // ear, eye, snout disc, mouth
    form(c, (cc) => poly(cc, ys([50, -92, 44, -112, 62, -98])), BD, { sh: 1, rim: 1, hi: BL });
    eyeDot(c, 76, -68 + bob, 2.6);
    strokeP(c, (cc) => { cc.moveTo(70, -74 + bob); cc.lineTo(82, -72 + bob); }, INK, 2.4);
    form(c, (cc) => ell(cc, 109, -44 + bob, 5, 9, 0.1), '#6A5450', { sh: 1.4, rim: 1.2, hi: '#8E7670' });
    fillP(c, (cc) => { ell(cc, 110, -48 + bob, 1.2, 2, 0.1); ell(cc, 110, -40 + bob, 1.2, 2, 0.1); }, '#1A1012');
    strokeP(c, (cc) => { cc.moveTo(104, -34 + bob); cc.quadraticCurveTo(94, -30 + bob, 84, -36 + bob); }, INK, 1.8);
    // the green cloth on the hump
    saddleCloth(c, ys([-34, -100, -4, -108, 14, -106, 14, -88, -32, -84]), '#3E7A3A', '#E0B050');
    // near tusk
    form(c, (cc) => { cc.moveTo(100, -38 + bob); cc.bezierCurveTo(104, -58 + bob, 96, -74 + bob, 82, -80 + bob); cc.bezierCurveTo(90, -70 + bob, 94, -56 + bob, 90, -38 + bob); cc.closePath(); }, '#D9D2BC', { sh: 1.8, rim: 1.2, hi: '#FFFFFF', lo: '#9A927A' });
    return { seat: [-8, -106 + bob], stance: 'low', eyes: [[76, -68 + bob, 7]], top: -124 + bob };
  }

  // ---- The Lion of Aiaia (7.6) ----------------------------------------------------------
  function rLion(c, f, pose, o) {
    const p = f / 4;
    const crouch = pose === 'crouch', leap = pose === 'leap', roll = pose === 'yawn';
    const bob = crouch ? 14 : leap ? -10 : -Math.abs(Math.sin(p * TAU)) * 3;
    const L = '#8C8070', LL = '#B4A894', LD = '#5A5046';
    const MN = '#4A4238';
    const ys = (a, dy) => a.map((v, i) => (i % 2 ? v + bob + (dy || 0) : v));
    const legs = [
      { x: -58, ph: 0.0, sgn: 1, far: true }, { x: 34, ph: 0.25, sgn: -1, far: true },
      { x: -64, ph: 0.1, sgn: 1 }, { x: 28, ph: 0.38, sgn: -1 }
    ];
    if (crouch) for (const l of legs) l.foot = [l.x > 0 ? 8 : -6, 0];
    if (leap) for (const l of legs) l.foot = l.x > 0 ? [52, -34] : [-48, -18];
    const base = { col: L, hipY: -62 + bob, L1: 34, L2: 36, w1: 12, w2: 8, stride: 24, lift: 18, footH: 3, sf: 0.45, o: { foot: 'paw', lo: LD, hi: LL } };
    legSet(c, p, legs, true, base);
    // tufted tail
    const tw = Math.sin(p * TAU) * 6;
    const tail = (cc) => { cc.moveTo(-82, -78 + bob); cc.bezierCurveTo(-104, -86 + bob, -104, -112 + tw, -118, -118 + tw); };
    strokeP(c, tail, INK, 8.4); strokeP(c, tail, L, 4.6);
    form(c, (cc) => ell(cc, -120, -120 + tw, 6, 8.4, 0.5), MN, { sh: 1.4, rim: 1.2 });
    const body = (cc) => smooth(cc, ys([-86, -66, -80, -84, -50, -94, -10, -92, 24, -94, 48, -92, 62, -80, 60, -58, 46, -46, 20, -46, -20, -46, -60, -48, -82, -54]));
    form(c, body, L, { sh: 6, rim: 3, hi: LL, lo: LD });
    if (!M.flat) {
      c.save(); c.beginPath(); body(c); c.clip();
      fillP(c, (cc) => ell(cc, -10, -42 + bob, 80, 10, 0), '#6E6458');
      c.restore();
    }
    legSet(c, p, legs, false, base);
    form(c, (cc) => smooth(cc, ys([-82, -72, -66, -88, -44, -78, -42, -58, -64, -50, -82, -58])), L, { sh: 3, rim: 2, hi: LL, lo: LD });
    // collar of woven loom-thread under the mane
    form(c, (cc) => smooth(cc, ys([46, -100, 58, -104, 66, -60, 54, -56]), true, 0.4), '#6A3A7A', { sh: 1.4, rim: 1, ink: 1.8 });
    if (!M.flat) strokeP(c, (cc) => { for (let i = 0; i < 5; i++) { const t = i / 4; cc.moveTo(lerp(48, 56, t), lerp(-98, -58, t) + bob); cc.lineTo(lerp(56, 64, t), lerp(-102, -62, t) + bob); } }, '#D9A441', 1.4);
    // the mane: 9 wavy points edged in teal
    const mx = 76, my = -100 + bob;
    const mane = (cc) => {
      for (let i = 0; i <= 18; i++) {
        const a = -Math.PI / 2 - 1.6 + i * (TAU - 0.9) / 18;
        const r = i % 2 ? 30 : 42;
        const x = mx + Math.cos(a) * r * 0.95, y = my + Math.sin(a) * r;
        if (i === 0) cc.moveTo(x, y);
        else cc.quadraticCurveTo(mx + Math.cos(a - 0.1) * (r + 6), my + Math.sin(a - 0.1) * (r + 6), x, y);
      }
      cc.closePath();
    };
    form(c, mane, MN, { sh: 5, rim: 2.6, hi: '#6E6454', lo: '#2A2420' });
    if (!M.flat) {
      c.save(); c.beginPath(); mane(c); c.clip();
      c.translate(mx, my); c.scale(0.86, 0.86); c.translate(-mx, -my);
      c.beginPath(); c.rect(-BIG, -BIG, 2 * BIG, 2 * BIG); mane(c);
      c.fillStyle = C(SOUL()); c.globalAlpha = 0.75; c.fill('evenodd'); c.globalAlpha = 1;
      c.restore();
      strokeP(c, (cc) => { for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.6; cc.moveTo(mx + Math.cos(a) * 14, my + Math.sin(a) * 14); cc.quadraticCurveTo(mx + Math.cos(a + 0.2) * 24, my + Math.sin(a + 0.2) * 24, mx + Math.cos(a) * 32, my + Math.sin(a) * 32); } }, '#2A2420', 1.4);
    }
    // the face
    const fy = roll ? 4 : 0;
    form(c, (cc) => circ(cc, 74, -126 + bob, 5.4), L, { sh: 1.4, rim: 1.2, hi: LL, lo: LD });
    form(c, (cc) => smooth(cc, ys([66, -112, 80, -116, 94, -104, 104, -96, 106, -88, 100, -80, 88, -74, 74, -78, 64, -92], fy)), L, { sh: 3, rim: 2.2, hi: LL, lo: LD });
    form(c, (cc) => poly(cc, ys([100, -98, 107, -95, 104, -90, 98, -92], fy)), '#2A2024', { sh: 0.6, rim: 0.6, ink: 1.4 });
    strokeP(c, (cc) => { cc.moveTo(103, -89 + bob + fy); cc.lineTo(102, -84 + bob + fy); cc.quadraticCurveTo(96, -80 + bob + fy, 88, -82 + bob + fy); }, '#120C10', 2.2);
    if (roll) fillP(c, (cc) => ell(cc, 96, -80 + bob + fy, 6, 5, 0.2), '#5A1A20');
    eyeDot(c, 86, -102 + bob + fy, 2.4);
    strokeP(c, (cc) => { cc.moveTo(80, -107 + bob + fy); cc.lineTo(92, -106 + bob + fy); }, INK, 2.2);
    // the sea-green cloth and the pink pig familiar clinging to the mane
    saddleCloth(c, ys([-36, -96, 0, -98, 16, -94, 14, -74, -34, -76]), '#1F7A74', '#D8E2E0');
    withMode(M.flat ? M : MODES.normal, () => drawPig(c, 60, -136 + bob, 0.72, null, 0.2));
    return { seat: [-12, -98 + bob], stance: 'side', eyes: [[86, -102 + bob + fy, 7]], top: -142 + bob };
  }

  // ---- The Amazon Warhorse (7.7) --------------------------------------------------------
  function rWarhorse(c, f, pose) {
    const p = f / 4;
    const rear = pose === 'rear';
    const bob = -Math.abs(Math.sin(p * TAU + 0.5)) * 3;
    const W = '#5A5A66', WL = '#86869A', WD = '#383844';
    const FROST = '#E8F0F4';
    const ys = (a) => a.map((v, i) => (i % 2 ? v + bob : v));
    const legs = [
      { x: -52, ph: 0.0, sgn: 1, far: true }, { x: 32, ph: 0.42, sgn: -1, far: true },
      { x: -58, ph: 0.12, sgn: 1 }, { x: 26, ph: 0.55, sgn: -1 }
    ];
    if (rear) { legs[1].foot = [14, -40]; legs[3].foot = [20, -30]; legs[0].foot = [6, 0]; legs[2].foot = [2, 0]; }
    const base = { col: W, hipY: -74 + bob, L1: 38, L2: 44, w1: 9, w2: 6, stride: 22, lift: 16, footH: 4, o: { foot: 'hoof', lo: WD, hi: WL } };
    c.save();
    if (rear) { c.translate(-56, 0); c.rotate(-0.5); c.translate(56, 0); }
    legSet(c, p, legs, true, base);
    // frost-white tail edged in teal
    const tw = Math.sin(p * TAU) * 5;
    const tail = (cc) => { cc.moveTo(-72, -90 + bob); cc.bezierCurveTo(-96, -96 + bob, -110, -76 + tw, -118, -50 + tw); cc.lineTo(-108, -56 + tw); cc.lineTo(-110, -44 + tw); cc.bezierCurveTo(-98, -64 + bob, -86, -78 + bob, -74, -80 + bob); cc.closePath(); };
    form(c, tail, FROST, { sh: 2.4, rim: 1.2, lo: '#9AB0BC', hi: '#FFFFFF' });
    if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-96, -86 + bob); cc.quadraticCurveTo(-108, -70 + tw, -112, -52 + tw); }, SOUL(), 1.4);
    const body = (cc) => smooth(cc, ys([-76, -84, -62, -96, -20, -98, 16, -96, 38, -100, 52, -92, 54, -74, 42, -62, 10, -58, -30, -60, -62, -64, -78, -72]));
    form(c, body, W, { sh: 6, rim: 3, hi: WL, lo: WD });
    if (!M.flat) {
      c.save(); c.beginPath(); body(c); c.clip();
      c.fillStyle = C('#474752');
      c.beginPath();
      for (const [dx, dy, r] of [[-60, -84, 5], [-48, -76, 4], [-66, -72, 3.4], [-36, -86, 3.6], [-20, -78, 4.4], [-4, -88, 3], [30, -84, 3.6], [16, -72, 3]]) circ(c, dx, dy + bob, r);
      c.fill();
      c.restore();
    }
    // neck and head with the bronze chamfron and red crest
    const neck = (cc) => smooth(cc, ys([26, -96, 38, -120, 52, -136, 64, -134, 68, -120, 58, -100, 50, -84]));
    form(c, neck, W, { sh: 4, rim: 2.6, hi: WL, lo: WD });
    // frost-white mane along the neck, edged teal
    const mane = (cc) => smooth(cc, ys([30, -98, 24, -108, 34, -112, 32, -122, 44, -126, 44, -136, 56, -140, 60, -134, 48, -128, 40, -114, 34, -102]));
    form(c, mane, FROST, { sh: 2, rim: 1.2, lo: '#9AB0BC', hi: '#FFFFFF' });
    if (!M.flat) strokeP(c, (cc) => { cc.moveTo(26, -106 + bob); cc.quadraticCurveTo(36, -120 + bob, 54, -138 + bob); }, SOUL(), 1.3);
    form(c, (cc) => poly(cc, ys([54, -138, 50, -152, 62, -142])), W, { sh: 1, rim: 1, hi: WL });
    const head = (cc) => smooth(cc, ys([52, -136, 62, -142, 72, -134, 92, -106, 96, -96, 88, -90, 76, -96, 60, -118]));
    form(c, head, W, { sh: 3, rim: 2.2, hi: WL, lo: WD });
    form(c, (cc) => smooth(cc, ys([60, -138, 70, -134, 88, -108, 84, -100, 72, -112, 62, -128]), true, 0.6), '#8A6A3A', { sh: 2, rim: 1.4, hi: '#C9A060', lo: '#5A421E' });
    form(c, (cc) => { cc.moveTo(60, -140 + bob); cc.bezierCurveTo(56, -158 + bob, 36, -162 + bob, 26, -146 + bob); cc.bezierCurveTo(34, -150 + bob, 46, -150 + bob, 54, -138 + bob); cc.closePath(); }, '#C8102E', { sh: 2, rim: 1.4, hi: '#F05A6A', lo: '#7A0818' });
    eyeDot(c, 70, -124 + bob, 2.2);
    fillP(c, (cc) => ell(cc, 92, -98 + bob, 1.6, 1.1, 0.4), '#1A1012');
    // the blue saddle cloth with fringe
    saddleCloth(c, ys([-32, -100, 0, -100, 12, -98, 10, -76, -30, -78]), '#2F6FB0', '#E6EEF5');
    legSet(c, p, legs, false, base);
    form(c, (cc) => smooth(cc, ys([-74, -86, -56, -96, -36, -84, -38, -64, -60, -60, -76, -70])), W, { sh: 3, rim: 2, hi: WL, lo: WD });
    form(c, (cc) => smooth(cc, ys([16, -96, 36, -96, 44, -80, 36, -62, 20, -66])), W, { sh: 3, rim: 2, hi: WL, lo: WD });
    c.restore();
    const R = (x, y) => (rear ? (() => { const q = rotP(x + 56, y, -0.5); return [q.x - 56, q.y]; })() : [x, y]);
    const seat = R(-10, -100 + bob), eye = R(70, -124 + bob), nose = R(94, -96 + bob);
    return { seat, stance: 'astride', eyes: [[eye[0], eye[1], 6]], nose, top: R(40, -160)[1] };
  }

  // ---- The Minotaur (7.8): the one upright boss -----------------------------------------
  function rMinotaur(c, f, pose) {
    const p = f / 4;
    const charge = pose === 'charge';
    const bob = -Math.abs(Math.sin(p * TAU)) * 4;
    const HIDE = '#2E2420', HL = '#5A4A40', HD = '#1A1210';
    const sw = Math.sin(p * TAU);
    const hip = V(0, -92 + bob);
    const lean = charge ? 0.32 : 0.08;
    const sh = addP(hip, rotP(4, -66, lean));
    const T = (x, y) => addP(hip, rotP(x, y, lean));
    // legs: a 4-frame run
    const legO = { foot: 'hoof', lo: HD, hi: HL, footCol: '#1A1414' };
    const fF = footStep(p, 0, 26, 20, 0.5), fB = footStep(p, 0.5, 26, 20, 0.5);
    // far arm
    const shB = T(-14, -62), shF = T(20, -62);
    const handB = V(shB.x + sw * 22 - 4, shB.y + 52 - Math.abs(sw) * 6);
    const rB = ik(shB.x, shB.y, handB.x, handB.y, 34, 32, 1);
    limb(c, [shB.x, shB.y, rB.e.x, rB.e.y, rB.h.x, rB.h.y], 12, farM(HIDE), { lo: farM(HD), hi: farM(HL) });
    form(c, (cc) => circ(cc, rB.h.x, rB.h.y, 10), farM(HIDE), { sh: 2.4, rim: 1.6, hi: farM(HL) });
    qLeg(c, hip.x - 6, hip.y, -6 + fB[0], fB[1] - 6, 48, 50, -1, 14, 10.5, farM(HIDE), Object.assign({}, legO, { lo: farM(HD), hi: farM(HL), footCol: farM('#1A1414') }));
    qLeg(c, hip.x + 6, hip.y, 6 + fF[0], fF[1] - 6, 48, 50, -1, 15, 11, HIDE, legO);
    // torso
    const torso = (cc) => {
      const pts = [[-20, 4], [-26, -20], [-30, -48], [-24, -66], [0, -74], [26, -70], [36, -54], [32, -30], [22, 2]];
      const q = pts.map(([x, y]) => T(x, y));
      smooth(cc, [].concat(...q.map((v) => [v.x, v.y])));
    };
    form(c, torso, HIDE, { sh: 8, rim: 3.4, hi: HL, lo: HD });
    if (!M.flat) {
      const a = T(6, -54), b = T(28, -52), d = T(10, -40), e = T(10, -14);
      strokeP(c, (cc) => { cc.moveTo(a.x, a.y); cc.quadraticCurveTo((a.x + b.x) / 2, a.y + 8, b.x, b.y); cc.moveTo(d.x, d.y); cc.lineTo(e.x, e.y); }, '#4A3A32', 1.6);
    }
    // Minoan-blue loincloth and the ochre sash
    const lc = [T(-22, -4), T(24, -4), T(22, 8), T(16, 24), T(2, 26), T(-6, 12), T(-20, 10)];
    form(c, (cc) => poly(cc, [].concat(...lc.map((v) => [v.x, v.y]))), '#2E5C9A', { sh: 3, rim: 1.8, hi: '#5A86C0', lo: '#1A3A66' });
    const bl = [T(-23, -8), T(25, -8), T(25, -1), T(-23, -1)];
    form(c, (cc) => poly(cc, [].concat(...bl.map((v) => [v.x, v.y]))), '#8A6A3A', { sh: 1, rim: 1, hi: '#C9A060' });
    const s0 = T(-14, -2), s1 = T(-20, 26 + sw * 3), s2 = T(-10, 30 + sw * 3);
    form(c, (cc) => { cc.moveTo(s0.x - 3, s0.y); cc.quadraticCurveTo(s1.x - 6, (s0.y + s1.y) / 2, s1.x, s1.y); cc.lineTo(s2.x, s2.y); cc.quadraticCurveTo(s0.x + 4, s0.y + 12, s0.x + 5, s0.y); cc.closePath(); }, '#D9A441', { sh: 1.6, rim: 1.2, hi: '#F2C46D' });
    // bull head: a broad, deep skull under a heavy brow, a short square muzzle with flared nostrils and the
    // teal nose ring, both bronze-capped horns rising and curving forward (the far one behind the head)
    const hp = T(22, -86);
    const HP = (x, y) => addP(hp, rotP(x, y, lean * 0.6 + (charge ? 0.25 : 0)));
    const hpath = (pts) => (cc) => { const q = []; for (let i = 0; i < pts.length; i += 2) { const v = HP(pts[i], pts[i + 1]); q.push(v.x, v.y); } smooth(cc, q); };
    const horn = (pts, cap, far) => {
      const q = []; for (let i = 0; i < pts.length; i += 2) { const v = HP(pts[i], pts[i + 1]); q.push(v.x, v.y); }
      form(c, (cc) => { cc.moveTo(q[0], q[1]); cc.bezierCurveTo(q[2], q[3], q[4], q[5], q[6], q[7]); cc.bezierCurveTo(q[8], q[9], q[10], q[11], q[12], q[13]); cc.closePath(); }, far ? '#B8AE96' : '#D9D2BC', { sh: 1.6, rim: 1.2, hi: '#FFFFFF', lo: '#8A826C' });
      const tip = V(q[6], q[7]);
      form(c, (cc) => circ(cc, tip.x, tip.y, 4.2), far ? '#6E5A36' : '#8A6A3A', { sh: 1, rim: 0.8, hi: '#C9A060' });
    };
    horn([-8, -12, -20, -28, -14, -50, 4, -58, -6, -48, -6, -30, 4, -16], 0, true);
    // the ear, out sideways under the horns
    const ear = [HP(-6, -8), HP(-24, -10), HP(-28, -2), HP(-8, 0)];
    form(c, (cc) => poly(cc, [ear[0].x, ear[0].y, ear[1].x, ear[1].y, ear[2].x, ear[2].y, ear[3].x, ear[3].y]), HIDE, { sh: 1, rim: 1, hi: HL });
    form(c, hpath([-12, -8, -6, -20, 8, -25, 22, -20, 30, -8, 32, 6, 28, 20, 14, 26, -2, 22, -12, 10]), HIDE, { sh: 3.4, rim: 2.4, hi: HL, lo: HD });
    // the broad muzzle
    form(c, hpath([16, 2, 28, -4, 40, 2, 44, 14, 38, 26, 24, 28, 14, 20]), '#56463C', { sh: 2, rim: 1.4, hi: '#857464', lo: '#2A1E1A' });
    const n1 = HP(33, 10), n2 = HP(40, 12);
    fillP(c, (cc) => { ell(cc, n1.x, n1.y, 2.8, 1.9, 0.4); ell(cc, n2.x, n2.y, 2, 1.6, 0.2); }, '#0A0606');
    const m0 = HP(24, 23), m1 = HP(40, 22);
    strokeP(c, (cc) => { cc.moveTo(m0.x, m0.y); cc.lineTo(m1.x, m1.y); }, '#140C0A', 1.6);
    const ring = HP(37, 19);
    strokeP(c, (cc) => circ(cc, ring.x, ring.y, 5), INK, 3.4);
    strokeP(c, (cc) => circ(cc, ring.x, ring.y, 5), SOUL(), 1.8);
    // heavy brow ridge over a deep-set glowing eye, and the curly poll between the horns
    const eye = HP(17, -6);
    eyeDot(c, eye.x, eye.y, 2.6);
    const bw = [HP(4, -16), HP(26, -16), HP(30, -9), HP(20, -10), HP(6, -11)];
    form(c, (cc) => smooth(cc, [].concat(...bw.map((v) => [v.x, v.y])), true, 0.4), HD, { sh: 0.8, rim: 1, hi: HL });
    if (!M.flat) {
      const cu = [HP(0, -20), HP(6, -22), HP(12, -20)];
      strokeP(c, (cc) => { for (const v of cu) { cc.moveTo(v.x - 3, v.y + 1); cc.arc(v.x, v.y + 1, 3, Math.PI, TAU); } }, HL, 1.4);
    }
    horn([4, -16, -4, -32, 10, -50, 34, -52, 18, -44, 14, -30, 14, -18], 0, false);
    // near arm with the huge fist
    const handF = V(shF.x - sw * 24 + 6, shF.y + 50 - Math.abs(sw) * 6);
    const rF = ik(shF.x, shF.y, handF.x, handF.y, 34, 32, 1);
    limb(c, [shF.x, shF.y, rF.e.x, rF.e.y, rF.h.x, rF.h.y], 13, HIDE, { lo: HD, hi: HL });
    form(c, (cc) => circ(cc, rF.h.x, rF.h.y, 11), HIDE, { sh: 2.6, rim: 1.8, hi: HL, lo: HD });
    if (!M.flat) strokeP(c, (cc) => { cc.moveTo(rF.h.x + 3, rF.h.y - 7); cc.lineTo(rF.h.x + 5, rF.h.y + 2); cc.moveTo(rF.h.x + 8, rF.h.y - 4); cc.lineTo(rF.h.x + 9, rF.h.y + 4); }, HD, 1.4);
    // Ariadne sits back on his shoulders, behind the horns
    const seat = T(-10, -72);
    const hornA = HP(16, -38), hornB = HP(-8, -36);
    return { seat: [seat.x, seat.y - 2], stance: 'astride', eyes: [[eye.x, eye.y, 7]], horns: [hornA.x, hornA.y, hornB.x, hornB.y], ring: [ring.x, ring.y], top: hornA.y - 10 };
  }

  // ---- The Jar of Ills (7.9) ------------------------------------------------------------
  const JB = -34;
  function pithosBody(cc) {
    smooth(cc, [0, 0, 18.7, -2.3, 33.5, -23.4, 40.6, -50.7, 37.4, -78, 25, -98.3, 18, -103.7, 18.7, -111.5, -18.7, -111.5, -18, -103.7, -25, -98.3, -37.4, -78, -40.6, -50.7, -33.5, -23.4, -18.7, -2.3].map((v, i) => (i % 2 ? v + JB : v)));
  }
  function illLeg(c, hx, hy, fx, fy, side, flap, far) {
    const col = far ? farM('#2A2433') : '#2A2433';
    const r = ik(hx, hy, fx, fy, 34, 40, side > 0 ? -1 : 1);
    const k = r.e;
    limb(c, [hx, hy, k.x, k.y, fx, fy], far ? 4.4 : 5, col, { lo: '#141018', hi: '#4A4258' });
    // a moth-winged Ill at the knee
    const wa = 0.5 + flap * 0.7;
    for (const s of [1, -1]) {
      inFrame(c, k.x, k.y, -side * 0.3 + s * wa * 0.5 - Math.PI / 2, () => {
        form(c, (cc) => smooth(cc, [0, 0, 6 * s, -4, 13 * s, -2, 12 * s, 4, 4 * s, 4]), far ? farM('#3A3448') : '#3A3448', { sh: 1, rim: 0.8, ink: 1.4, hi: '#6A6080' });
      });
    }
    form(c, (cc) => circ(cc, k.x, k.y, 3.6), col, { sh: 0.8, rim: 0.6, ink: 1.4 });
    if (!M.flat) fillP(c, (cc) => { circ(cc, k.x + side * 1.2, k.y - 1, 0.9); }, SOUL());
  }
  function rPithos(c, f, pose) {
    const p = f / 4;
    const stomp = pose === 'stomp';
    const bob = -Math.abs(Math.sin(p * TAU * 2)) * 2.4;
    const legsAt = [[-24, -38, -1], [-34, -60, -1], [24, -38, 1], [34, -60, 1]];
    // far legs (offset behind)
    legsAt.forEach(([x, y, sd], i) => {
      const st = footStep(p, (i % 2) * 0.5 + 0.25, 10, 10, 0.5);
      illLeg(c, x * 0.8 + 4, y + bob - 4, x + sd * 46 + st[0] + 4, st[1] - 2, sd, Math.sin(p * TAU * 2 + i), true);
    });
    c.save();
    c.translate(0, bob);
    form(c, pithosBody, '#7A3A22', { sh: 7, rim: 3, hi: '#A85A38', lo: '#4A2014' });
    if (!M.flat) {
      c.save(); c.beginPath(); pithosBody(c); c.clip();
      fillP(c, (cc) => cc.rect(-50, JB - 78, 100, 32), '#1A1A1A');
      c.fillStyle = C('#7A3A22');
      for (let i = -2; i <= 2; i++) {
        const fx = i * 16 + 2;
        c.beginPath();
        circ(c, fx + 2, JB - 70, 2.8);
        poly(c, [fx - 1.4, JB - 67, fx + 4, JB - 67, fx + 8, JB - 52, fx + 5, JB - 52, fx + 1.6, JB - 59, fx - 4, JB - 52, fx - 7, JB - 52]);
        poly(c, [fx + 4, JB - 66, fx + 9, JB - 62, fx + 8, JB - 60, fx + 3, JB - 63]);
        c.fill();
      }
      strokeP(c, (cc) => { cc.moveTo(-50, JB - 79); cc.lineTo(50, JB - 79); cc.moveTo(-50, JB - 45); cc.lineTo(50, JB - 45); }, '#C8784A', 1.4);
      strokeP(c, (cc) => meander(cc, -44, 44, JB - 20, 5), '#1A1A1A', 1.4);
      // cracks leaking teal light; one shows the gold of Hope
      const cracks = [[-30, -30, -24, -38, -27, -46, -20, -54], [22, -86, 16, -92, 19, -98], [30, -26, 26, -34, 30, -40], [-12, -92, -8, -100, -12, -104]];
      for (const k of cracks) {
        const pth = (cc) => { cc.moveTo(k[0], k[1] + JB); for (let i = 2; i < k.length; i += 2) cc.lineTo(k[i], k[i + 1] + JB); };
        strokeP(c, pth, '#140A08', 4);
        strokeP(c, pth, SOUL(), 1.8);
      }
      strokeP(c, (cc) => { cc.moveTo(8, JB - 30); cc.lineTo(12, JB - 36); }, '#140A08', 3.4);
      strokeP(c, (cc) => { cc.moveTo(8, JB - 30); cc.lineTo(12, JB - 36); }, '#FFD66B', 1.6);
      c.restore();
    }
    // handles
    for (const sd of [1, -1]) {
      const hp = (cc) => { cc.moveTo(sd * 25, JB - 98); cc.bezierCurveTo(sd * 50, JB - 104, sd * 50, JB - 80, sd * 37, JB - 76); };
      strokeP(c, hp, INK, 8.4);
      strokeP(c, hp, '#7A3A22', 4.6);
    }
    // the pink ribbon round the neck with a bow
    form(c, (cc) => cc.rect(-19.5, JB - 106, 39, 7), '#E05A9B', { sh: 1.6, rim: 1.2, hi: '#F49AC4', lo: '#9A2A60' });
    form(c, (cc) => { smooth(cc, [2, JB - 102, 14, JB - 112, 18, JB - 102, 14, JB - 94]); smooth(cc, [-2, JB - 102, -14, JB - 112, -18, JB - 102, -14, JB - 94]); }, '#E05A9B', { sh: 1.2, rim: 1, hi: '#F49AC4', lo: '#9A2A60' });
    form(c, (cc) => { poly(cc, [-2, JB - 100, -8, JB - 84, -3, JB - 86]); poly(cc, [2, JB - 100, 8, JB - 84, 3, JB - 86]); }, '#E05A9B', { sh: 0.8, rim: 0.6, lo: '#9A2A60' });
    form(c, (cc) => circ(cc, 0, JB - 102, 3), '#C83A80', { sh: 0.6, rim: 0.6 });
    // the lid, clamped on
    form(c, (cc) => smooth(cc, [-23, JB - 110, -20, JB - 118, -8, JB - 122, 8, JB - 122, 20, JB - 118, 23, JB - 110], true, 0.6), '#7A3A22', { sh: 2.4, rim: 1.8, hi: '#A85A38', lo: '#4A2014' });
    form(c, (cc) => smooth(cc, [-6, JB - 121, -5, JB - 128, 5, JB - 128, 6, JB - 121]), '#5A2814', { sh: 1, rim: 1, hi: '#A85A38' });
    c.restore();
    legsAt.forEach(([x, y, sd], i) => {
      let st = footStep(p, (i % 2) * 0.5, 10, 10, 0.5);
      if (stomp && i % 2 === 0) st = [sd * -10, -38];
      illLeg(c, x, y + bob, x + sd * 46 + st[0], st[1], sd, Math.sin(p * TAU * 2 + i * 1.3), false);
    });
    return {
      seat: [2, JB - 128 + bob], stance: 'perch', lid: [0, JB - 124 + bob], hope: [10, JB - 33 + bob],
      cracks: [[-24, JB - 42 + bob], [19, JB - 92 + bob], [28, JB - 33 + bob]], top: JB - 130 + bob
    };
  }

  // ---- Cerberus (7.10) ------------------------------------------------------------------
  function hound(c, x, y, a, s, o) {
    // one of the three heads: neck root at (x,y) in the body frame, aimed by angle a
    const col = o.far ? farM('#1E1A22') : '#1E1A22';
    const L = o.lunge ? 36 : 22;
    const hx = x + Math.cos(a) * L, hy = y + Math.sin(a) * L;
    limb(c, [x, y, hx, hy], 22 * s, col, { lo: '#0E0C12', hi: '#3E3848' });
    // broken bronze collar
    const cx = lerp(x, hx, 0.55), cy = lerp(y, hy, 0.55);
    inFrame(c, cx, cy, a + Math.PI / 2, () => {
      form(c, (cc) => { cc.moveTo(-12 * s, -3); cc.lineTo(9 * s, -3); cc.lineTo(9 * s, 3); cc.lineTo(-12 * s, 3); cc.closePath(); }, o.far ? '#6E5A2A' : '#8A6A3A', { sh: 1, rim: 0.8, hi: '#C9A060', ink: 1.8 });
      if (!M.flat) fillP(c, (cc) => poly(cc, [2 * s, -3.6, 5 * s, -3.6, 3 * s, 3.6, 0, 3.6]), col);
      form(c, (cc) => circ(cc, -12 * s, 6, 2.6), o.far ? '#6E5A2A' : '#8A6A3A', { sh: 0.6, rim: 0.5, ink: 1.4 });
    });
    inFrame(c, hx, hy, (o.tilt || 0), () => {
      c.scale(s, s);
      const jaw = o.bite ? 0.55 : o.howl ? 0.5 : 0.08;
      // lower jaw
      inFrame(c, 2, 4, jaw, () => form(c, (cc) => smooth(cc, [0, -2, 22, 0, 26, 3, 20, 6, 4, 6]), col, { sh: 1.2, rim: 0.8, hi: '#3E3848' }));
      if (jaw > 0.3 && !M.flat) {
        fillP(c, (cc) => { poly(cc, [6, 2, 9, 2, 7.5, 6]); poly(cc, [14, 3, 17, 3, 15.5, 7]); }, '#F2EEE6');
      }
      form(c, (cc) => smooth(cc, [-12, -4, -6, -12, 6, -12, 16, -8, 28, -4, 30, 1, 22, 3, 6, 4, -8, 6]), col, { sh: 2.2, rim: 1.6, hi: '#3E3848', lo: '#0E0C12' });
      form(c, (cc) => poly(cc, [-6, -10, -12, -24, 2, -12]), col, { sh: 1, rim: 1, hi: '#3E3848' });
      fillP(c, (cc) => ell(cc, 28.6, -2.6, 2.2, 1.6, 0), '#0A080C');
      if (jaw > 0.3 && !M.flat) fillP(c, (cc) => { poly(cc, [10, 3, 13, 3, 11.5, 7]); poly(cc, [20, 2.5, 23, 2, 21.5, 6]); }, '#F2EEE6');
      eyeDot(c, 10, -6, 2.1);
      strokeP(c, (cc) => { cc.moveTo(5, -10); cc.lineTo(15, -8.4); }, INK, 1.8);
    });
    return [hx + Math.cos(o.tilt || 0) * 10 * s, hy - 6 * s];
  }
  function rCerberus(c, f, pose) {
    const p = f / 4;
    const lunge = pose === 'lunge' || pose.indexOf('bite') === 0;
    const howl = pose === 'howl', crouch = pose === 'crouch';
    const biteK = pose.indexOf('bite') === 0 ? +pose.slice(4) : -1;
    const bob = crouch ? 8 : lunge ? 4 : -Math.abs(Math.sin(p * TAU)) * 3;
    const K = '#1E1A22', KL = '#3E3848', KD = '#0E0C12';
    const ys = (a) => a.map((v, i) => (i % 2 ? v + bob : v));
    const legs = [
      { x: -62, ph: 0.0, sgn: 1, far: true }, { x: 36, ph: 0.25, sgn: -1, far: true },
      { x: -68, ph: 0.1, sgn: 1 }, { x: 30, ph: 0.38, sgn: -1 }
    ];
    if (lunge) { legs[1].foot = [26, 0]; legs[3].foot = [30, 0]; legs[0].foot = [-18, 0]; legs[2].foot = [-22, 0]; }
    if (crouch) for (const l of legs) l.foot = [l.x > 0 ? 10 : -10, 0];
    const base = { col: K, hipY: -64 + bob, L1: 34, L2: 36, w1: 12, w2: 8, stride: 24, lift: 16, footH: 3, sf: 0.45, o: { foot: 'paw', lo: KD, hi: KL, pawCol: K, claws: '#D9D2BC' } };
    legSet(c, p, legs, true, base);
    // serpent tail
    const tw = Math.sin(p * TAU) * 6;
    const snake = (cc) => { cc.moveTo(-88, -84 + bob); cc.bezierCurveTo(-112, -88 + bob, -104, -124 + tw, -124, -126 + tw); cc.quadraticCurveTo(-134, -126 + tw, -138, -118 + tw); };
    strokeP(c, snake, INK, 12); strokeP(c, snake, '#2E4A2A', 8);
    if (!M.flat) strokeP(c, snake, '#5A7A4A', 2);
    inFrame(c, -138, -118 + tw, 2.2, () => {
      form(c, (cc) => smooth(cc, [-4, -5, 6, -5, 13, -1, 12, 3, 2, 5, -4, 4]), '#2E4A2A', { sh: 1.4, rim: 1, hi: '#5A7A4A' });
      eyeDot(c, 4, -1.5, 1.4);
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(13, 1); cc.lineTo(18, 1); cc.lineTo(20, -1); cc.moveTo(18, 1); cc.lineTo(20, 3); }, '#E0304A', 0.9);
    });
    const tilt = lunge ? 0.18 : howl ? -0.9 : 0;
    const fl = [hound(c, 48, -100 + bob, -0.55 + (lunge ? 0.35 : 0) + (howl ? -0.6 : 0), 1.0, { far: true, tilt: howl ? -1 : tilt, lunge, bite: biteK === 0, howl })];
    const body = (cc) => smooth(cc, ys([-92, -72, -86, -92, -56, -104, -10, -102, 30, -104, 56, -96, 66, -78, 58, -56, 36, -46, 0, -48, -40, -48, -74, -52, -90, -60]));
    form(c, body, K, { sh: 7, rim: 3, hi: KL, lo: KD });
    // ridge of teal-flame hackles
    for (let i = 0; i < 10; i++) {
      const u = i / 9;
      const x = lerp(-80, 42, u), y = -96 - Math.sin(u * Math.PI) * 10 + bob;
      const hgt = 12 + Math.sin(u * Math.PI + f) * 4;
      fillP(c, (cc) => { cc.moveTo(x - 5, y + 4); cc.quadraticCurveTo(x - 4, y - hgt * 0.6, x - 6, y - hgt); cc.quadraticCurveTo(x + 4, y - hgt * 0.5, x + 5, y + 4); cc.closePath(); }, SOUL());
      if (!M.flat) fillP(c, (cc) => { cc.moveTo(x - 2, y + 3); cc.quadraticCurveTo(x - 2, y - hgt * 0.4, x - 3, y - hgt * 0.6); cc.quadraticCurveTo(x + 2, y - hgt * 0.3, x + 2.4, y + 3); cc.closePath(); }, '#E8FFF8');
    }
    legSet(c, p, legs, false, base);
    form(c, (cc) => smooth(cc, ys([-86, -78, -70, -92, -48, -80, -48, -58, -70, -52, -86, -60])), K, { sh: 3, rim: 2, hi: KL, lo: KD });
    saddleCloth(c, ys([-44, -104, -10, -104, 4, -100, 2, -80, -40, -82]), '#5DA9E9', '#FFD66B');
    fl.push(hound(c, 56, -88 + bob, -0.2 + (lunge ? 0.2 : 0) + (howl ? -0.7 : 0), 1.04, { tilt: howl ? -0.95 : tilt, lunge, bite: biteK === 1, howl }));
    fl.push(hound(c, 52, -70 + bob, 0.15 + (lunge ? 0.05 : 0) + (howl ? -0.6 : 0), 1.08, { tilt: howl ? -0.85 : tilt * 0.5, lunge, bite: biteK === 2, howl }));
    return { seat: [-22, -104 + bob], stance: 'astride', eyes: fl.map((q) => [q[0] - 12, q[1], 6]), top: -130 + bob };
  }

  // ---- Fallback mount: a hulking shadow hound ---------------------------------------------
  function rGeneric(c, f, pose) {
    const p = f / 4;
    const bob = -Math.abs(Math.sin(p * TAU)) * 3;
    const K = '#2A2433';
    const legs = [{ x: -50, ph: 0, sgn: 1, far: true }, { x: 30, ph: 0.3, sgn: -1, far: true }, { x: -56, ph: 0.1, sgn: 1 }, { x: 24, ph: 0.42, sgn: -1 }];
    const base = { col: K, hipY: -56 + bob, L1: 30, L2: 32, w1: 10, w2: 7, stride: 20, lift: 14, footH: 3, o: { foot: 'paw', lo: '#141018', hi: '#4A4258' } };
    legSet(c, p, legs, true, base);
    form(c, (cc) => smooth(cc, [-74, -60, -64, -84, -20, -90, 24, -88, 52, -84, 62, -70, 52, -50, 0, -42, -50, -44, -72, -50].map((v, i) => (i % 2 ? v + bob : v))), K, { sh: 6, rim: 3, hi: '#4A4258', lo: '#141018' });
    form(c, (cc) => smooth(cc, [48, -92, 70, -104, 92, -92, 96, -80, 78, -72, 58, -74].map((v, i) => (i % 2 ? v + bob : v))), K, { sh: 3, rim: 2, hi: '#4A4258', lo: '#141018' });
    eyeDot(c, 80, -92 + bob, 2.4);
    legSet(c, p, legs, false, base);
    return { seat: [-12, -90 + bob], stance: 'astride', eyes: [[80, -92 + bob, 6]], top: -104 + bob };
  }

  const MOUNTS = {
    nessus: { r: rNessus, box: { x0: -140, y0: -222, w: 262, h: 230 }, rate: 2.1, size: 220, fate: 'crumble', body: [-10, -90, 120, 70] },
    calydonian_boar: { r: rBoar, box: { x0: -118, y0: -132, w: 236, h: 140 }, rate: 2.6, size: 190, fate: 'flee', body: [0, -60, 110, 55] },
    aiaian_lion: { r: rLion, box: { x0: -132, y0: -152, w: 262, h: 160 }, rate: 2.2, size: 200, fate: 'flee', body: [0, -80, 115, 65] },
    amazon_warhorse: { r: rWarhorse, box: { x0: -124, y0: -212, w: 226, h: 220 }, rate: 2.3, size: 170, fate: 'flee', body: [-6, -90, 100, 70] },
    minotaur: { r: rMinotaur, box: { x0: -78, y0: -250, w: 192, h: 258 }, rate: 1.9, size: 200, fate: 'flee', body: [6, -110, 70, 110] },
    pithos_of_ills: { r: rPithos, box: { x0: -100, y0: -172, w: 200, h: 180 }, rate: 2.8, size: 150, fate: 'crumble', body: [0, -90, 80, 80] },
    cerberus: { r: rCerberus, box: { x0: -150, y0: -168, w: 272, h: 176 }, rate: 2.4, size: 220, fate: 'flee', body: [-6, -84, 120, 64] },
    war_hounds: { r: rCerberus, box: { x0: -150, y0: -168, w: 272, h: 176 }, rate: 2.4, size: 230, fate: 'flee', body: [-6, -84, 120, 64] },
    gate_hound: { r: rCerberus, box: { x0: -150, y0: -168, w: 272, h: 176 }, rate: 2.4, size: 230, fate: 'flee', body: [-6, -84, 120, 64] },
    sea_steeds: { r: rCerberus, box: { x0: -150, y0: -168, w: 272, h: 176 }, rate: 2.4, size: 230, fate: 'flee', body: [-6, -84, 120, 64] },
    sky_eagle: { r: rCerberus, box: { x0: -150, y0: -168, w: 272, h: 176 }, rate: 2.4, size: 230, fate: 'flee', body: [-6, -84, 120, 64] },
    generic: { r: rGeneric, box: { x0: -96, y0: -118, w: 200, h: 126 }, rate: 2.2, size: 180, fate: 'flee', body: [0, -60, 90, 50] }
  };
  function mountIdOf(id) {
    const d = dataBoss(id);
    const m = (d && d.mountId) || MOUNT_OF[id];
    return m && (MOUNTS[m] || m === 'colchian_drakon') ? m : 'generic';
  }
  function mountEntry(mid, pose, f, b, modeId) {
    const MD = MOUNTS[mid];
    const key = 'mount|' + mid + '|' + modeId + '|' + pose + '|' + f + '|' + b;
    return sprite(key, MD.box, b, (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2.4; return MD.r(c, f, pose); }));
  }

  // ---- The thrall rider (DESIGN 4.0 thrall variant, 72 u, on top of the mount) ----------
  const RIDER = {
    deianira: { hB: [9, 9], hF: [8, 12], lean: 0.02 },
    atalanta: { lean: 0.4, hB: [17, 1], hF: [3, -1.5], eF: -1, bow: 0.85 },
    medea: { hF: [11, 1], tool: -0.95, hB: [7, 11], noCauldron: true },
    circe: { hF: [4, -20], tool: -1.5, hB: [9, 8] },
    penthesilea: { hF: [6, -18], tool: -1.7, hB: [11, 2] },
    ariadne: { hF: [12, 5], hB: [12, 7], dimCrown: true },
    pandora: { hF: [9, 6], hB: [11, 6], noJar: true, mouth: 'grin' },
    orpheus: { hB: [8, -16], hF: [8, -11], lyreTilt: -0.15, dimWreath: true }
  };
  const ACT = {
    throw: [{ hF: [-8, -14], lean: -0.1 }, { hF: [16, -4], lean: 0.12 }],
    lob: [{ hF: [-4, -6], hB: [-2, -4] }, { hF: [12, -16], hB: [12, -14], tilt: -0.15 }],
    cast: [{ hF: [2, -18], tilt: -0.1 }, { hF: [16, -8], lean: 0.08 }],
    raise: [{ hF: [6, -20], hB: [10, -16], tilt: -0.2, mouth: 'open' }, { hF: [5, -21], hB: [10, -18], tilt: -0.25, mouth: 'roar' }],
    shout: [{ lean: -0.06, tilt: -0.2, mouth: 'roar' }, { lean: 0.1, tilt: 0, mouth: 'roar' }],
    draw: [{ hB: [17, 0], hF: [5, -2], eF: -1, bow: 0.6 }, { hB: [17, 0], hF: [-1, -3], eF: -1, bow: 1 }],
    strum: [{ hF: [9, -12] }, { hF: [10, -8], mouth: 'open' }],
    brace: [{ lean: 0.26 }, { lean: 0.3 }]
  };
  const RACT = {
    deianira: { lob: [{ hB: [-4, -6], hF: [6, 10] }, { hB: [12, -16], hF: [10, -12], robeUp: true }], throw: [{ hF: [-6, -12] }, { hF: [16, -6], lean: 0.1 }] },
    atalanta: { lob: [{ hF: [-6, 4], bow: 0 }, { hF: [14, 6], bow: 0 }], throw: [{ hF: [-8, -12], bow: 0 }, { hF: [17, -4], bow: 0 }] },
    medea: {
      throw: [{ hF: [4, -12], tool: -1.6, hB: [-6, -6] }, { hB: [16, -4], hF: [11, 2], tool: -0.95 }],
      cast: [{ hF: [6, -14], tool: -1.6 }, { hF: [15, -9], tool: -0.6 }],
      raise: [{ hF: [6, -16], tool: -1.45, hB: [10, -12] }, { hF: [6, -18], tool: -1.5, hB: [12, -14], mouth: 'open' }]
    },
    circe: {
      cast: [{ hF: [2, -21], tool: -1.6 }, { hF: [16, -6], tool: -0.3 }],
      lob: [{ hB: [-4, -6] }, { hB: [12, -14] }],
      raise: [{ hF: [3, -21], tool: -1.6, hB: [11, -10] }, { hF: [2, -22], tool: -1.6, hB: [12, -12], mouth: 'open' }]
    },
    penthesilea: {
      throw: [{ hB: [-8, -4] }, { hB: [16, -4], noShield: true }],
      shout: [{ hF: [6, -18], tool: -1.6, tilt: -0.2, mouth: 'roar' }, { hF: [10, -16], tool: -1.2, lean: 0.12, mouth: 'roar' }],
      raise: [{ hF: [5, -20], tool: -1.6, mouth: 'roar' }, { hF: [5, -21], tool: -1.6, mouth: 'roar', tilt: -0.2 }],
      brace: [{ lean: 0.26, hF: [12, -10], tool: -0.9 }, { lean: 0.3, hF: [14, -8], tool: -0.7 }]
    },
    ariadne: { cast: [{ hF: [-4, -8] }, { hF: [17, -3] }], raise: [{ hF: [6, -19], hB: [-6, -16] }, { hF: [8, -20], hB: [-8, -18], mouth: 'open' }] },
    pandora: {
      cast: [{ hF: [6, -14], hB: [8, -12] }, { hF: [14, -8], hB: [14, -6], mouth: 'open' }],
      raise: [{ hF: [5, -20], hB: [9, -18], mouth: 'grin' }, { hF: [5, -21], hB: [9, -20], mouth: 'open' }],
      brace: [{ hF: [8, 10], hB: [10, 10], lean: 0.2 }, { hF: [8, 10], hB: [10, 10], lean: 0.24 }]
    },
    orpheus: {
      strum: [{ hB: [8, -16], hF: [9, -10] }, { hB: [8, -17], hF: [10, -7], mouth: 'open', tilt: -0.2 }],
      shout: [{ hB: [8, -16], hF: [9, -12], mouth: 'open', tilt: -0.3 }, { hB: [8, -16], hF: [9, -12], mouth: 'open', tilt: -0.35 }],
      raise: [{ hB: [8, -17], hF: [9, -12], mouth: 'open', tilt: -0.2 }, { hB: [8, -18], hF: [9, -13], mouth: 'open', tilt: -0.25 }]
    }
  };
  const ATTACK_ACT = {
    dart_fan: 'throw', robe_toss: 'lob', black_blood: 'lob', dead_pack: 'shout',
    arrow_stream: 'draw', rotten_apples: 'lob', tusk_spear: 'throw', boar_rush: 'brace', thrall_dash: 'brace',
    fire_sweep: 'raise', twin_sweep: 'raise', sown_teeth: 'throw', hecate_orbs: 'cast', strafing_run: 'brace', crash_landing: 'brace', take_off: 'raise', wing_gust: 'raise', tail_swipe: 'brace',
    wand_bolts: 'cast', kykeon_spill: 'lob', swine_hex: 'raise', loom_snare: 'cast', lion_pounce: 'brace',
    pelta_throw: 'throw', warhorse_charge: 'brace', spectral_riders: 'raise', queens_cry: 'shout',
    horn_charge: 'brace', double_charge: 'brace', thread_snare: 'cast', star_shards: 'raise', labyrinth_walls: 'raise',
    jar_wisps: 'cast', woe_swarm: 'cast', scuttle_stomp: 'brace', lift_the_lid: 'raise',
    note_ring: 'strum', skipping_note: 'strum', dirge_cone: 'strum', triple_bite: 'brace', gate_howl: 'shout'
  };
  function riderPose(id, stance, act, k, kick) {
    const D = defOf(id);
    const P = Object.assign({ st: stance, lean: 0.04, tilt: 0, ph: 0.25, wind: 0.35 }, D.ride || {}, RIDER[id] || {});
    if (act && act !== 'idle') {
      const r = (RACT[id] && RACT[id][act]) || ACT[act];
      if (r) Object.assign(P, r[Math.min(k, r.length - 1)]);
    }
    if (stance === 'perch') P.kick = kick ? 1 : -0.6;
    return P;
  }
  function riderEntry(id, stance, act, k, kick, b, modeId) {
    const key = 'rider|' + id + '|' + stance + '|' + modeId + '|' + act + '|' + k + '|' + kick + '|' + b;
    const P = riderPose(id, stance, act, k, kick);
    return sprite(key, stance === 'stand' ? FIG_BOX : SEAT_BOX, b, (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2; return renderFigure(c, id, P); }));
  }
  // The thread of the Underworld's hold: from the crown up out of the top of the screen.
  function drawThread(ctx, x, y, t, thrall, broken) {
    if (thrall <= 0.01) return;
    // off the top edge of the view: tall portrait views add sky above y = 0 (G.DATA.VIEW.top, DESIGN 3.3)
    const top = num(G.DATA && G.DATA.VIEW && G.DATA.VIEW.top, 0) - 40;
    ctx.save();
    ctx.lineCap = 'round';
    if (!broken) {
      const sway = Math.sin(t * 1.7) * 6;
      ctx.globalAlpha *= 0.35;
      ctx.strokeStyle = TEAL; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway, (y + top) / 2, x + sway * 0.4, top); ctx.stroke();
      ctx.globalAlpha /= 0.35;
      ctx.strokeStyle = '#C8FFF4'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + sway, (y + top) / 2, x + sway * 0.4, top); ctx.stroke();
      glow(ctx, x, y, 7, TEAL, 0.6);
    } else {
      // snapped: the upper end whips up and away, the lower end curls down onto the crown
      const u = 1 - thrall;
      ctx.globalAlpha *= thrall;
      ctx.strokeStyle = TEAL; ctx.lineWidth = 1.6;
      const gy = y - 30 - u * 160;
      ctx.beginPath(); ctx.moveTo(x + u * 20, gy); ctx.quadraticCurveTo(x + 14 + u * 30, (gy + top) / 2, x + 6, top - u * 200); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 10, y - 22 + u * 14, x - 6 + u * 6, y - 30 + u * 26); ctx.stroke();
      glow(ctx, x + u * 20, gy, 10, TEAL, thrall);
    }
    ctx.restore();
  }
  function bossAura(ctx, cx, cy, rx, ry, t, a) {
    if (a <= 0.01) return;
    // pre-scaled to its size (sizes snap to 1/8-octave steps) so the blit is near 1:1
    const q = (v) => Math.pow(2, Math.round(Math.log2(Math.max(8, v)) * 8) / 8);
    const qx = q(rx), qy = q(ry);
    const b = bucketOf(pxScale(ctx));
    const e = sprite('aura|' + qx.toFixed(1) + '|' + qy.toFixed(1) + '|' + b, { x0: -qx, y0: -qy, w: qx * 2, h: qy * 2 }, b,
      (c) => { c.drawImage(auraSprite(), -qx, -qy, qx * 2, qy * 2); });
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a * (0.35 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2.6)));
    blit(ctx, e, cx, cy, 1);
    ctx.globalAlpha = ga;
  }
  function burstSparks(ctx, cx, cy, r, u, a) {
    if (u <= 0 || u >= 1 || a <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = TEAL;
    for (let i = 0; i < 14; i++) {
      const ang = hash(i * 3.1) * TAU, sp = 0.6 + hash(i * 7.7) * 0.6;
      const d = r * (0.3 + u * 1.6 * sp);
      ctx.globalAlpha = a * (1 - u);
      ctx.beginPath(); circ(ctx, cx + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.7 - u * 20, 3 - u * 2); ctx.fill();
    }
    ctx.restore();
  }
  // Matrix helper: where a local point lands in the frame the caller handed us.
  function toEntry(ctx, E, x, y) {
    try {
      if (E && ctx.getTransform && typeof DOMPoint !== 'undefined') {
        const m = E.inverse().multiply(ctx.getTransform());
        const q = m.transformPoint(new DOMPoint(x, y));
        return [q.x, q.y];
      }
    } catch (err) { /* fall through */ }
    return null;
  }
  function drawRiderAt(ctx, E, id, A, opt) {
    // A: mount anchors (seat in mount-local units); opt: {act,k,kick,t,thrall,flash,alpha,b,mirror,ps}
    const stance = A.stance || 'astride';
    const R = 1.2;
    const thr = opt.thrall;
    ctx.save();
    ctx.translate(A.seat[0], A.seat[1]);
    ctx.scale(opt.mirror * R, R);
    const b = bucketOf(opt.ps * R);
    ctx.globalAlpha *= opt.alpha;
    let eT = null, eN = null;
    if (thr > 0.01) {
      eT = riderEntry(id, stance, opt.act, opt.k, opt.kick, b, 'thrall');
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * (thr < 1 ? thr : 1);
      blit(ctx, eT, 0, 0, 1);
      ctx.globalAlpha = ga;
    }
    if (thr < 0.99) {
      eN = riderEntry(id, stance, opt.act, opt.k, opt.kick, b, 'normal');
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * (1 - thr);
      blit(ctx, eN, 0, 0, 1);
      figureExtras(ctx, id, eN.extra, 1, opt.t, 'normal', 1 - thr);
      ctx.globalAlpha = ga;
    }
    const e = eT || eN;
    if (eT) figureExtras(ctx, id, eT.extra, 1, opt.t, 'thrall', Math.min(1, thr));
    if (opt.flash > 0) blitSil(ctx, e, 0, 0, 1, opt.flash);
    let crown = null, hand = null;
    if (e && e.extra) {
      const cr = e.extra.crown, hd = e.extra.hdF;
      if (cr) crown = toEntry(ctx, E, cr[0], cr[1] - 2);
      if (hd) hand = { local: [A.seat[0] + opt.mirror * R * hd[0], A.seat[1] + R * hd[1]], entry: toEntry(ctx, E, hd[0], hd[1]) };
      if (opt.tel > 0.01 && opt.telAt) {
        const q = e.extra[opt.telAt] || e.extra.tip || e.extra.hdF;
        if (q) glow(ctx, q[0], q[1], 12, '#FF3D3D', opt.tel * (0.5 + 0.3 * Math.sin(opt.t * 20)));
      }
    }
    ctx.restore();
    return { crown, hand };
  }

  // ---- drawBoss: the shared frame for every mount except the Drakon ----------------------
  const MOUNT_FLEE = {
    calydonian_boar: (u) => ({ dx: ease(u) * 760, dy: 0, s: 1, rot: 0, face: 1 }),
    aiaian_lion: (u) => ({ dx: u * 90, dy: seg(u, 0.4, 1) * 280, s: 1, rot: seg(u, 0.12, 0.38) * TAU, face: 1, pose: u < 0.12 ? 'yawn' : null }),
    amazon_warhorse: (u) => ({ dx: seg(u, 0.25, 1) * 620, dy: -seg(u, 0.25, 1) * 150, s: 1 - seg(u, 0.25, 1) * 0.6, rot: 0, face: 1, pose: u < 0.25 ? 'rear' : null }),
    minotaur: (u) => ({ dx: u * 50, dy: seg(u, 0.1, 0.8) * 150, s: 1, rot: 0, face: 1, door: true }),
    cerberus: (u) => ({ dx: -ease(u) * 760, dy: 0, s: 1, rot: 0, face: -1 }),
    generic: (u) => ({ dx: ease(u) * 700, dy: 0, s: 1, rot: 0, face: 1 })
  };
  function mountPoseFor(mid, att, at, tel) {
    if (!att) return null;
    switch (att) {
      case 'nessus_trample': case 'boar_rush': case 'warhorse_charge': case 'horn_charge': case 'double_charge': return tel > 0 ? 'run' : 'charge';
      case 'dead_pack': return 'shout';
      case 'lion_pounce': return tel > 0 ? 'crouch' : at < 0.3 ? 'leap' : 'run';
      case 'queens_cry': return tel > 0 || at < 0.5 ? 'rear' : 'run';
      case 'scuttle_stomp': return tel > 0 ? 'run' : at < 0.35 ? 'stomp' : 'run';
      case 'triple_bite':
        if (tel > 0) return 'crouch';
        if (at < 0.12) return 'lunge';
        if (at < 0.36) return 'bite' + Math.min(2, Math.floor((at - 0.12) / 0.08));
        return 'run';
      case 'gate_howl': return at < 0.7 ? 'howl' : 'run';
      case 'thrall_dash': return 'charge';
      default: return null;
    }
  }
  const STILL = { crouch: 1, leap: 1, rear: 1, lunge: 1, bite0: 1, bite1: 1, bite2: 1, howl: 1, yawn: 1 };
  function drawBoss(ctx, bossId, x, y, s) {
    if (!ctx) return;
    s = s || {};
    const id = String(bossId || 'unknown');
    const mid = mountIdOf(id);
    if (mid === 'colchian_drakon') { drawDrakonBoss(ctx, id, x, y, s); return; }
    const MD = MOUNTS[mid];
    const t = num(s.t, 0);
    const k = num(s.scale, 1) * (s.depth != null ? s.depth : 1);
    const fsRaw = typeof s.facing === 'number' ? clamp(s.facing, -1, 1) : 1;
    const fs = Math.abs(fsRaw) < 0.12 ? (fsRaw < 0 ? -0.12 : 0.12) : fsRaw;
    const thrall = clamp(num(s.thrall, 1), 0, 1);
    const gone = clamp(num(s.mountGone, 0), 0, 1);
    const flash = clamp(num(s.flash, 0), 0, 1);
    const att = s.attack || null, at = clamp(num(s.attackT, 0), 0, 1), tel = clamp(num(s.telegraph, 0), 0, 1);
    const ps = pxScale(ctx);
    const E = ctx.getTransform ? ctx.getTransform() : null;
    if (gone >= 1) { cacheDrop('mount|' + mid + '|'); }
    let pose = mountPoseFor(mid, att, at, tel) || 'run';
    let fl = null;
    if (gone > 0 && gone < 1 && MD.fate === 'flee') { fl = (MOUNT_FLEE[mid] || MOUNT_FLEE.generic)(gone); if (fl.pose) pose = fl.pose; }
    const charge = pose === 'charge';
    const rate = MD.rate * (charge ? 1.6 : 1);
    const f = STILL[pose] || pose === 'shout' ? (pose === 'shout' ? Math.floor(fract(t * rate) * 4) % 4 : 0) : Math.floor(fract(t * rate) * 4) % 4;
    const b = bucketOf(ps * k * (fl ? fl.s : 1));
    const MB = MD.body;
    ctx.save();
    ctx.translate(x, y);
    // ground shadow and the dark aura behind the pair
    const shA = gone > 0 && fl ? clamp(1 - gone * 1.4, 0, 1) : 1;
    if (shA > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.25 * shA) + ')';
      ctx.beginPath(); ell(ctx, (fl ? fl.dx : 0) + MB[0] * k * fs, 2, MB[2] * 0.9 * k, 10 * k, 0); ctx.fill();
    }
    bossAura(ctx, MB[0] * k * fs, (MB[1] - 20) * k, MB[2] * 1.35 * k, (MB[3] + 70) * k, t, thrall * (1 - gone));
    burstSparks(ctx, MB[0] * k * fs, (MB[1] - 30) * k, MB[2] * k, 1 - thrall, thrall < 1 ? 1 : 0);
    // the mount
    let A = null;
    const mAlpha = fl && fl.door ? 1 - seg(gone, 0.72, 0.95) : 1;
    if (gone < 1) {
      ctx.save();
      if (fl) ctx.translate(fl.dx, fl.dy);
      const face = fl && fl.face ? fl.face * Math.sign(fs) : fs;
      ctx.scale(k * face * (fl ? fl.s : 1), k * (fl ? fl.s : 1));
      if (charge) ctx.rotate(0.06);
      if (fl && fl.rot) { ctx.translate(0, -40); ctx.rotate(fl.rot); ctx.translate(0, 40); }
      if (att === 'thrall_dash' && tel <= 0 && at < 0.5) {
        const ga = ctx.globalAlpha;
        const eG = mountEntry(mid, 'run', f, b, 'normal');
        for (let i = 1; i <= 3; i++) { ctx.globalAlpha = ga * 0.22 / i; blit(ctx, eG, -i * 26, 0, 1); }
        ctx.globalAlpha = ga;
        glow(ctx, -20, -60, 70, TEAL, 0.25);
      }
      const crumble = MD.fate === 'crumble' && gone > 0;
      ctx.globalAlpha *= mAlpha;
      const drawM = (modeId, a) => {
        const e = mountEntry(mid, pose, f, b, modeId);
        if (!A) A = e.extra;
        if (a <= 0.01) return e;
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * a;
        if (crumble) {
          // crumbling top-down to ash: what is left fades with u, and the edge dissolves in thin
          // jittered strips above the line (no clean-cut body stays), under crumbleDust's ash band
          const bx = MD.box;
          const u = gone;
          const cut = bx.y0 + (bx.h) * ease(u);
          const dy = ease(u) * 12;
          ctx.globalAlpha = ga * a * (1 - 0.9 * ease(u));
          ctx.save();
          ctx.beginPath(); ctx.rect(bx.x0 - 10, cut, bx.w + 20, bx.h + 20); ctx.clip();
          ctx.translate(0, dy);
          blit(ctx, e, 0, 0, 1);
          ctx.restore();
          const ba = ctx.globalAlpha;
          for (let j = 0; j < 4; j++) {
            ctx.globalAlpha = ba * (0.62 - j * 0.15);
            ctx.save();
            ctx.beginPath(); ctx.rect(bx.x0 - 10, cut - (j + 1) * 6, bx.w + 20, 6); ctx.clip();
            ctx.translate((hash(j * 7.3 + Math.floor(u * 40)) - 0.5) * (2 + j * 2), dy + j * 1.5);
            blit(ctx, e, 0, 0, 1);
            ctx.restore();
          }
        } else blit(ctx, e, 0, 0, 1);
        ctx.globalAlpha = ga;
        return e;
      };
      const eMain = drawM('normal', thrall);
      if (thrall < 0.99) drawM('freed', 1 - thrall);
      if (flash > 0 && !crumble) blitSil(ctx, eMain, 0, 0, 1, flash);
      A = A || eMain.extra || { seat: [0, -90], stance: 'astride' };
      // live soulfire glows: eyes, rib cage, cracks, lid
      const soul = thrall > 0.5 ? TEAL : '#FFD27A';
      if (A.eyes) for (const q of A.eyes) glow(ctx, q[0], q[1], q[2], soul, 0.55 * mAlpha);
      if (A.glows) for (const q of A.glows) glow(ctx, q[0], q[1], q[2], soul, (0.35 + 0.15 * Math.sin(t * 3)) * thrall);
      if (A.cracks) for (const q of A.cracks) glow(ctx, q[0], q[1], 14, soul, (0.35 + 0.15 * Math.sin(t * 4 + q[0])) * thrall);
      if (A.hope) glow(ctx, A.hope[0], A.hope[1], 8, '#FFD66B', 0.7);
      if (A.lid && att === 'lift_the_lid' && (tel > 0 || at < 0.5)) {
        const LC = { plague_rain: '#9AB07A', frost_breath: '#BFE6FF', chaos_spirits: '#B06BFF' };
        glow(ctx, A.lid[0], A.lid[1], 46, LC[s.effect || s.lidEffect] || '#FF3D7F', 0.6 + 0.3 * Math.sin(t * 14));
      }
      if (A.nose && thrall > 0.2) {
        for (let i = 0; i < 4; i++) {
          const u = fract(t * 1.1 + i / 4);
          ctx.globalAlpha = (1 - u) * 0.5 * mAlpha;
          ctx.fillStyle = '#EAF6FF';
          ctx.beginPath(); circ(ctx, A.nose[0] + 4 + u * 18, A.nose[1] + 4 + u * 4 - u * u * 10, 2 + u * 5); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (crumble) crumbleDust(ctx, MD.box, gone, mid, eMain, t);
      // the rider, always on top of the mount's silhouette
      const riderA = s.rider === false ? 0 : s.rider === true ? 1 : clamp(1 - gone / 0.12, 0, 1);
      if (riderA > 0.01) {
        const act = ATTACK_ACT[att] || 'idle';
        const kk = tel > 0 ? 0 : 1;
        const kick = Math.floor(t * 2.4) % 2;
        const mirror = -Math.sign(face || 1);
        const telAt = att === 'star_shards' ? 'crown' : att === 'note_ring' || att === 'dirge_cone' ? 'lyre' : att === 'lift_the_lid' ? null : 'tip';
        const r = drawRiderAt(ctx, E, id, A, { act, k: act === 'idle' ? 0 : kk, kick, t, thrall, flash, alpha: riderA, b, mirror, ps: ps * k, tel, telAt });
        if (mid === 'minotaur' && A.horns && r.hand) {
          ctx.strokeStyle = thrall > 0.5 ? TEAL : '#D3242E';
          ctx.lineWidth = 1.4;
          ctx.globalAlpha = riderA;
          ctx.beginPath(); ctx.moveTo(r.hand.local[0], r.hand.local[1]); ctx.quadraticCurveTo((r.hand.local[0] + A.horns[0]) / 2, Math.max(r.hand.local[1], A.horns[1]) + 8, A.horns[0], A.horns[1]); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(r.hand.local[0], r.hand.local[1]); ctx.quadraticCurveTo((r.hand.local[0] + A.horns[2]) / 2, Math.max(r.hand.local[1], A.horns[3]) + 10, A.horns[2], A.horns[3]); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (mid === 'cerberus' && thrall > 0.3 && r.hand) sourNotes(ctx, r.hand.local[0], r.hand.local[1], t, thrall * riderA);
        ctx.restore();
        ctx.restore();
        if (r.crown) {
          ctx.save();
          ctx.globalAlpha *= riderA;
          drawThread(ctx, r.crown[0], r.crown[1], t, thrall, thrall < 0.999);
          ctx.restore();
        }
        if (fl && fl.door) labyrinthDoor(ctx, x + 60 * k, y + 160 * k, k, gone);
        return;
      }
      ctx.restore();
    }
    ctx.restore();
    if (fl && fl.door) labyrinthDoor(ctx, x + 60 * k, y + 160 * k, k, gone);
  }
  function sourNotes(ctx, x, y, t, a) {
    for (let i = 0; i < 4; i++) {
      const u = fract(t * 0.4 + i / 4);
      ctx.globalAlpha = a * Math.sin(u * Math.PI) * 0.8;
      noteGlyph(ctx, x + 10 + u * 60, y - 10 - u * 26 + Math.sin(t * 3 + i) * 4, 3, '#5CF2D6', i % 2);
    }
    ctx.globalAlpha = 1;
  }
  // The sprite's solid extent per pixel row (local units), read once per cached frame, so the crumble's
  // ash comes off the body's actual silhouette at the cut line. out = [xmin, xmax]; false when the row is empty.
  function rowSpan(e, ly, out) {
    if (!e || !e.cv) return false;
    if (e.prof === undefined) {
      e.prof = null;
      try {
        const W = e.cv.width, H = e.cv.height, d = e.cv.getContext('2d').getImageData(0, 0, W, H).data;
        const n = Math.ceil(H / 2), p = new Int16Array(n * 2);
        for (let r = 0; r < n; r++) {
          let a = -1, b = -1;
          const o = r * 2 * W;
          for (let x = 0; x < W; x += 2) if (d[(o + x) * 4 + 3] > 60) { if (a < 0) a = x; b = x; }
          p[r * 2] = a; p[r * 2 + 1] = b;
        }
        e.prof = { p, n, kx: e.w / W, ky: e.h / H };
      } catch (err) { e.prof = null; }
    }
    const P = e.prof;
    if (!P) return false;
    const r0 = Math.floor((ly - e.y0) / P.ky / 2);
    for (let d = 0; d < 6; d++) {
      for (const r of [r0 + d, r0 - d]) {
        if (r < 0 || r >= P.n || P.p[r * 2] < 0) continue;
        out[0] = e.x0 + P.p[r * 2] * P.kx; out[1] = e.x0 + P.p[r * 2 + 1] * P.kx;
        return true;
      }
    }
    return false;
  }
  const SPAN = [0, 0];
  const ASH = ['#8A7A66', '#B5A68E', '#6A5C4C'];
  function crumbleDust(ctx, bx, u, mid, e, t) {
    const ga = ctx.globalAlpha;
    const cut = bx.y0 + bx.h * ease(u), dy = ease(u) * 12;
    const fadeEnd = 1 - seg(u, 0.8, 1);
    // falling ash: each grain leaves the line where the cut was when it broke off, then drops and fades
    for (let i = 0; i < 64; i++) {
      const fall = fract(u * 3 + hash(i * 3.3));
      const ue = Math.max(0, u - fall / 3);
      const ce = bx.y0 + bx.h * ease(ue);
      let x0 = bx.x0 + 20, x1 = bx.x0 + bx.w - 20;
      if (rowSpan(e, ce - ease(ue) * 12, SPAN)) { x0 = SPAN[0]; x1 = SPAN[1]; }
      const hx = x0 + hash(i * 1.7) * (x1 - x0) + (hash(i) - 0.5) * 26 * fall - fall * 8;
      const hy = ce + (-ce) * fall * fall;
      const r = (2.5 + hash(i * 9) * 4.5) * (1 - fall * 0.4);
      ctx.globalAlpha = ga * 0.9 * (1 - fall) * fadeEnd;
      if (mid === 'nessus' && i % 5 === 0) {   // river reeds among the ash
        ctx.strokeStyle = '#6E7E3A'; ctx.lineWidth = 1.8;
        const a = hash(i * 5.1) * 3 + fall * 4;
        ctx.beginPath(); ctx.moveTo(hx - Math.cos(a) * 6, hy - Math.sin(a) * 6); ctx.lineTo(hx + Math.cos(a) * 6, hy + Math.sin(a) * 6); ctx.stroke();
        continue;
      }
      ctx.fillStyle = ASH[i % 3];
      ctx.beginPath(); circ(ctx, hx, hy, r); ctx.fill();
    }
    // a dense band of ash puffs along the line itself, so the edge never reads as a clean cut
    if (u < 0.98 && rowSpan(e, cut - dy, SPAN)) {
      const w = SPAN[1] - SPAN[0], n = Math.max(6, Math.min(26, Math.round(w / 9)));
      for (let i = 0; i < n; i++) {
        const hx = SPAN[0] + (i + 0.5) / n * w + (hash(i * 4.7 + 1) - 0.5) * 8;
        const hy = cut + (hash(i * 2.9) - 0.5) * 8 + Math.sin(t * 6 + i * 1.3) * 2;
        ctx.globalAlpha = ga * (0.5 + 0.3 * hash(i * 6.1)) * fadeEnd;
        ctx.fillStyle = ASH[(i + 1) % 3];
        ctx.beginPath(); circ(ctx, hx, hy, 5 + hash(i * 8.3) * 6); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // a settling dust heap (and river reeds for Nessus)
    ctx.fillStyle = rgba('#8A7A66', 0.7 * ease(u) * (1 - seg(u, 0.85, 1) * 0.5));
    ctx.beginPath(); ell(ctx, 0, -2, (bx.w * 0.35) * (0.4 + u * 0.6), 9 * u, 0); ctx.fill();
    if (mid === 'nessus' && u > 0.3) {
      ctx.strokeStyle = '#6E7E3A'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const rx = -60 + i * 22; ctx.moveTo(rx, -2); ctx.lineTo(rx + 14 * (hash(i) - 0.3), -6 - 8 * hash(i * 2)); }
      ctx.stroke();
    }
  }
  function labyrinthDoor(ctx, x, y, k, u) {
    if (u < 0.05 || u >= 1) return;
    const a = seg(u, 0.05, 0.2) * (1 - seg(u, 0.92, 1));
    const shut = seg(u, 0.72, 0.86);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.globalAlpha *= a;
    ctx.fillStyle = '#B8A888'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.rect(-34, -96, 68, 96); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1A1210';
    ctx.beginPath(); ctx.rect(-22, -80, 44, 80); ctx.fill();
    ctx.fillStyle = '#6E5A3A';
    ctx.beginPath(); ctx.rect(-22, -80, 44 * shut, 80); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8A7A5A'; ctx.lineWidth = 1.4;
    ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-34, -96 + i * 32 + 16); ctx.lineTo(-22, -96 + i * 32 + 16); ctx.moveTo(22, -96 + i * 32 + 16); ctx.lineTo(34, -96 + i * 32 + 16); } ctx.stroke();
    ctx.restore();
  }

  // ---- The Drakon of Colchis (7.5) ---------------------------------------------------------
  // A long, low serpent-dragon running right with its S-neck craned back over its shoulder so
  // the horned head faces the runner. Every part is a cached sprite: body run frames, wings per
  // quantised spread and beat, the neck per pose (it sways by rotating about its root), the tail
  // per curl, length and undulation phase (its angle is a rotation about its root), and the head
  // per jaw angle. Per frame the Drakon is a handful of blits plus the glows and the fire jet.
  const DRK = {
    S: '#2F4A44', SL: '#4E6E66', SD: '#18282A', BELLY: '#6E7F6A', BELLYL: '#9AAA92', BELLYD: '#4A5A48',
    BONE: '#D9D2BC', BONED: '#9A927A', MEM: '#3A2F45', MEML: '#5A4A6A', MEMD: '#241C2C', WB: '#5A4E68', WBL: '#8A7E98'
  };
  const DRK_BOX = { x0: -104, y0: -132, w: 196, h: 142 };
  const NECK_BASE = [50, -80];
  const TAIL_BASE = [-58, -66];
  const WROOT_FAR = [30, -94], WROOT_NEAR = [20, -90];
  const DRK_SEAT = [12, -97];
  const drkC = (far, col) => (far ? farM(col) : col);

  // One dragon leg. Hind: a heavy drumstick thigh from the hip to a forward knee, a long shin
  // back to the hock and a long clawed foot. Fore: a muscled upper arm back to the elbow, the
  // forearm forward to the wrist and a clawed hand. `toe` is where the claws touch the road.
  function drkLeg(c, hip, toe, hind, far, tuck) {
    const S = drkC(far, DRK.S), SD = drkC(far, DRK.SD), SL = drkC(far, DRK.SL);
    const ank = hind ? [toe[0] - 15, toe[1] - 12] : [toe[0] - 8, toe[1] - 9];
    if (tuck) { ank[0] = toe[0] + (hind ? 14 : -2); ank[1] = toe[1] - (hind ? 3 : 9); }
    const r = ik(hip[0], hip[1], ank[0], ank[1], hind ? 30 : 26, hind ? 21 : 20, hind ? -1 : 1);
    const kn = r.e, an = r.h;
    // foot: a tapering wedge from the ankle to the toes, three bone claws
    const fa = Math.atan2(toe[1] - an.y, toe[0] - an.x);
    const fl = Math.hypot(toe[0] - an.x, toe[1] - an.y);
    inFrame(c, an.x, an.y, fa, () => {
      for (let i = 0; i < 3; i++) {
        const cy = -3 + i * 3.1, cx = fl + 1 - Math.abs(i - 1) * 2.6;
        flat(c, (cc) => { cc.moveTo(cx - 2, cy - 1.5); cc.quadraticCurveTo(cx + 5.5, cy - 1.8, cx + 8.5, cy + 2.2); cc.quadraticCurveTo(cx + 3, cy + 0.8, cx - 2, cy + 1.5); cc.closePath(); }, drkC(far, DRK.BONE), 1.2);
      }
      form(c, (cc) => smooth(cc, [-5, -5.6, fl * 0.5, -4.6, fl + 2, -4, fl + 4.5, 0.2, fl + 1, 4.4, fl * 0.45, 5.6, -5, 5.4]), S, { sh: 2, rim: 1.2, lo: SD, hi: SL, ink: 2 });
    });
    // shin (or forearm): one tapered tube, knee to ankle
    const shin = tube([[kn.x, kn.y], [lerp(kn.x, an.x, 0.5), lerp(kn.y, an.y, 0.5)], [an.x, an.y]], hind ? 9 : 8.4, 5.8, 1);
    form(c, shin.path, S, { sh: 2.6, rim: 1.4, lo: SD, hi: SL });
    if (!M.flat) {
      strokeP(c, (cc) => {
        for (let i = 1; i < 4; i++) {
          const u = i / 4, px = lerp(kn.x, an.x, u), py = lerp(kn.y, an.y, u);
          cc.moveTo(px - 3.6, py - 1); cc.quadraticCurveTo(px, py + 1.8, px + 3.6, py - 1);
        }
      }, SD, 1);
    }
    // the thigh (or upper arm): one muscle mass from the hip down to the knee
    const hx = hip[0], hy = hip[1], kx = kn.x, ky = kn.y;
    const thigh = hind
      ? [hx - 22, hy - 4, hx - 12, hy - 22, hx + 8, hy - 22, hx + 19, hy - 7, hx + 16, hy + 9, kx + 9, ky - 3, kx + 4, ky + 8, kx - 7, ky + 5, hx - 15, hy + 14]
      : [hx - 15, hy - 16, hx + 4, hy - 22, hx + 17, hy - 9, hx + 13, hy + 8, kx + 8, ky + 1, kx, ky + 8, kx - 9, ky - 1, hx - 17, hy + 4];
    form(c, (cc) => smooth(cc, thigh), S, { sh: 4, rim: 2, lo: SD, hi: SL });
    if (!M.flat) {
      strokeP(c, (cc) => { cc.moveTo(hx - 13, hy - 8); cc.quadraticCurveTo(hx + 1, hy - 17, hx + 13, hy - 8); cc.moveTo(lerp(hx, kx, 0.55) - 6, lerp(hy, ky, 0.55)); cc.quadraticCurveTo(lerp(hx, kx, 0.55), lerp(hy, ky, 0.55) + 4, lerp(hx, kx, 0.55) + 6, lerp(hy, ky, 0.55)); }, SD, 1.1);
    }
  }
  function drkBodyPath(bob) {
    const P = [-70, -60, -62, -80, -42, -90, -12, -90, 18, -96, 44, -101, 64, -92, 76, -76, 74, -54, 58, -40, 26, -34, -10, -33, -42, -38, -62, -46];
    return (cc) => smooth(cc, P.map((v, i) => (i % 2 ? v + bob : v)));
  }
  function rDrakonBody(c, f, pose) {
    const fly = pose === 'fly';
    const p = f / 4;
    const bob = fly ? 0 : -Math.abs(Math.sin(p * TAU)) * 2.6;
    const ys = (a) => a.map((v, i) => (i % 2 ? v + bob : v));
    const st = 18, lift = 12;
    const toeOf = (bx, ph) => { const q = footStep(p, ph, st, lift, 0.5); return [bx + q[0], q[1]]; };
    const legs = fly
      ? { hF: [[-42, -58 + bob], [-94, -40], true], fF: [[46, -64 + bob], [64, -46], false], hN: [[-38, -56 + bob], [-86, -30], true], fN: [[40, -62 + bob], [58, -38], false] }
      : { hF: [[-42, -58 + bob], toeOf(-34, 0.5), true], fF: [[46, -64 + bob], toeOf(52, 0.04), false], hN: [[-38, -56 + bob], toeOf(-40, 0), true], fN: [[40, -62 + bob], toeOf(46, 0.54), false] };
    drkLeg(c, legs.hF[0], legs.hF[1], true, true, fly);
    drkLeg(c, legs.fF[0], legs.fF[1], false, true, fly);
    const body = drkBodyPath(bob);
    form(c, body, DRK.S, { sh: 8, rim: 3, hi: DRK.SL, lo: DRK.SD });
    if (!M.flat) {
      c.save(); c.beginPath(); body(c); c.clip();
      // pale belly plates in bands, the keel of the chest deepest
      const belly = (cc) => smooth(cc, ys([-72, -48, -40, -48, -6, -46, 30, -48, 58, -56, 76, -74, 84, -26, -74, -26]), true, 0.6);
      fillP(c, belly, DRK.BELLY);
      strokeP(c, (cc) => { cc.moveTo(-70, -51 + bob); cc.bezierCurveTo(-30, -51 + bob, 20, -50 + bob, 60, -58 + bob); cc.quadraticCurveTo(72, -66 + bob, 78, -80 + bob); }, DRK.BELLYL, 1.6);
      strokeP(c, (cc) => {
        for (let i = 0; i < 13; i++) { const x = -66 + i * 11; cc.moveTo(x, -50 + bob + (x > 40 ? (x - 40) * -0.3 : 0)); cc.quadraticCurveTo(x + 3, -42 + bob, x - 1, -32 + bob); }
      }, DRK.BELLYD, 1.3);
      // rows of small scale arcs over the back and flank
      c.strokeStyle = C(DRK.SD); c.lineWidth = 1.1;
      c.beginPath();
      for (let r = 0; r < 4; r++) {
        for (let i = 0; i < 13; i++) {
          const x = -62 + i * 10.5 + (r % 2) * 5.2, y = -86 + r * 8.5 + Math.abs(x - 14) * 0.07 + bob - (x > 20 ? (x - 20) * 0.12 : 0);
          c.moveTo(x - 4.4, y); c.arc(x, y, 4.4, Math.PI, 0, true);
        }
      }
      c.stroke();
      c.strokeStyle = C(DRK.SL); c.lineWidth = 0.8;
      c.beginPath();
      for (let i = 0; i < 13; i++) { const x = -62 + i * 10.5, y = -88 + Math.abs(x - 14) * 0.07 + bob - (x > 20 ? (x - 20) * 0.12 : 0); c.moveTo(x - 3, y - 1.2); c.arc(x, y + 0.4, 3.2, Math.PI * 1.15, Math.PI * 1.6); }
      c.stroke();
      // the flank's shadow under the ribs
      fillP(c, (cc) => smooth(cc, ys([-64, -42, -20, -48, 20, -48, 56, -44, 40, -32, -44, -32]), true, 0.6), rgba(C(DRK.SD), 0.35));
      c.restore();
    }
    // ridge of bone spines from the withers to the rump
    const ridge = [[-62, -78], [-48, -87], [-33, -91], [-18, -91], [-3, -91], [12, -94], [27, -99], [42, -101]];
    flat(c, (cc) => {
      ridge.forEach(([sx, sy], i) => {
        const h = 7 + Math.sin((i / (ridge.length - 1)) * Math.PI) * 6;
        poly(cc, [sx - 4.2, sy + 2.5 + bob, sx - 3.2, sy - h + bob, sx + 4.2, sy + 2.5 + bob]);
      });
    }, DRK.BONE, 1.6);
    // the crimson harness strip over the shoulders (the one warm block) with a gold boss
    form(c, (cc) => smooth(cc, ys([26, -101, 38, -102, 56, -70, 66, -48, 54, -42, 40, -70]), true, 0.4), '#8E1B2C', { sh: 2, rim: 1.4, hi: '#C8404A', lo: '#5A0E18' });
    if (!M.flat) strokeP(c, (cc) => { cc.moveTo(29, -98 + bob); cc.lineTo(46, -68 + bob); cc.lineTo(57, -46 + bob); }, '#E0B050', 1);
    form(c, (cc) => circ(cc, 45, -73 + bob, 3.8), '#C9862B', { sh: 0.8, rim: 0.7, hi: '#F2C46D' });
    // near legs over the flank
    drkLeg(c, legs.hN[0], legs.hN[1], true, false, fly);
    drkLeg(c, legs.fN[0], legs.fN[1], false, false, fly);
    return { seat: [DRK_SEAT[0], DRK_SEAT[1] + bob], stance: 'stand', bob };
  }

  // Catmull-Rom sampling and a tapered tube around a polyline
  function crPts(P, n) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let j = 0; j < n; j++) {
        const u = j / n, u2 = u * u, u3 = u2 * u;
        const f = (q) => 0.5 * (2 * p1[q] + (-p0[q] + p2[q]) * u + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * u2 + (-p0[q] + 3 * p1[q] - 3 * p2[q] + p3[q]) * u3);
        out.push([f(0), f(1)]);
      }
    }
    out.push(P[P.length - 1].slice());
    return out;
  }
  function tube(pts, w0, w1, pw) {
    const L = [], R = [], N = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b2 = pts[Math.min(n - 1, i + 1)];
      let tx = b2[0] - a[0], ty = b2[1] - a[1];
      const d = Math.hypot(tx, ty) || 1; tx /= d; ty /= d;
      const w = lerp(w0, w1, Math.pow(i / (n - 1), pw || 0.9));
      L.push([pts[i][0] - ty * w, pts[i][1] + tx * w]);
      R.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
      N.push([-ty, tx, w]);
    }
    const path = (cc) => {
      cc.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i < n; i++) cc.lineTo(L[i][0], L[i][1]);
      cc.arc(pts[n - 1][0], pts[n - 1][1], N[n - 1][2], Math.atan2(L[n - 1][1] - pts[n - 1][1], L[n - 1][0] - pts[n - 1][0]), Math.atan2(R[n - 1][1] - pts[n - 1][1], R[n - 1][0] - pts[n - 1][0]), true);
      for (let i = n - 1; i >= 0; i--) cc.lineTo(R[i][0], R[i][1]);
      cc.closePath();
    };
    return { path, L, R, N, pts };
  }
  function ptsBox(pts, pad) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    return { x0: Math.floor(x0 - pad), y0: Math.floor(y0 - pad), w: Math.ceil(x1 - x0 + pad * 2), h: Math.ceil(y1 - y0 + pad * 2) };
  }

  // The tail, built pointing left from its root at (0,0); drawn rotated to its angle.
  function tailPts(len, curl, wig, phase) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const off = Math.sin(u * 4.4 - phase) * wig * u + curl * u * u * len * 0.5 + Math.sin(u * Math.PI) * 6;
      pts.push([-u * len, -off]);
    }
    return pts;
  }
  function drakonTailDraw(c, pts) {
    const T = tube(pts, 17, 2.4, 1.05);
    form(c, T.path, DRK.S, { sh: 4, rim: 2, hi: DRK.SL, lo: DRK.SD });
    if (!M.flat) {
      c.save(); c.beginPath(); T.path(c); c.clip();
      // belly plates on the underside, scale arcs on top
      c.beginPath();
      c.moveTo(T.L[0][0], T.L[0][1]);
      for (let i = 1; i < 14; i++) c.lineTo(T.L[i][0], T.L[i][1]);
      for (let i = 13; i >= 0; i--) c.lineTo(lerp(T.L[i][0], pts[i][0], 0.55), lerp(T.L[i][1], pts[i][1], 0.55));
      c.closePath();
      c.fillStyle = C(DRK.BELLY); c.fill();
      strokeP(c, (cc) => { for (let i = 1; i < 13; i++) { cc.moveTo(T.L[i][0], T.L[i][1]); cc.lineTo(lerp(T.L[i][0], pts[i][0], 0.6), lerp(T.L[i][1], pts[i][1], 0.6)); } }, DRK.BELLYD, 1);
      c.strokeStyle = C(DRK.SD); c.lineWidth = 1;
      c.beginPath();
      for (let i = 1; i < 14; i += 1) {
        const q = pts[i], N = T.N[i], w = N[2] * 0.3;
        const x = q[0] - N[0] * w, y = q[1] - N[1] * w, r = Math.max(1.6, N[2] * 0.32), a = Math.atan2(-N[1], -N[0]);
        c.moveTo(x + Math.cos(a - 1.4) * r, y + Math.sin(a - 1.4) * r); c.arc(x, y, r, a - 1.4, a + 1.4);
      }
      c.stroke();
      c.restore();
    }
    // bone spines along the top edge
    flat(c, (cc) => {
      for (let i = 1; i < 14; i += 2) {
        const q = T.R[i], N = T.N[i], h = 8.5 - i * 0.45;
        poly(cc, [q[0] + N[1] * 3, q[1] - N[0] * 3, q[0] - N[0] * h + N[1] * 1.5, q[1] - N[1] * h - N[0] * 1.5, q[0] - N[1] * 3, q[1] + N[0] * 3]);
      }
    }, DRK.BONE, 1.4);
    // the spade-shaped blade at the tip
    const e = pts[pts.length - 1], d = pts[pts.length - 3];
    const a = Math.atan2(e[1] - d[1], e[0] - d[0]);
    inFrame(c, e[0], e[1], a, () => {
      form(c, (cc) => { cc.moveTo(-3, 0); cc.quadraticCurveTo(3, -10, 8, -9); cc.quadraticCurveTo(14, -4, 20, 0); cc.quadraticCurveTo(14, 4, 8, 9); cc.quadraticCurveTo(3, 10, -3, 0); cc.closePath(); }, '#3E5A54', { sh: 1.6, rim: 1.2, hi: DRK.BONE, lo: DRK.SD });
      if (!M.flat) strokeP(c, (cc) => { cc.moveTo(0, 0); cc.lineTo(17, 0); }, DRK.SD, 1);
    });
  }
  // Wings and tail are soft, big shapes: on dense screens they are cached at no more than
  // 1.5 px per unit, which keeps a boss's cache small at DPR 2.
  const softB = (b) => Math.min(b, 1.5);
  function tailSprite(modeId, len, curl, wig, phase, b) {
    b = softB(b);
    const pts = tailPts(len, curl, wig, phase);
    return sprite('drakon|tail|' + modeId + '|' + len + '|' + curl + '|' + wig + '|' + phase.toFixed(2) + '|' + b, ptsBox(pts, 26), b,
      (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2.4; drakonTailDraw(c, pts); }));
  }

  // The neck: an S of 5 control points from its root on the chest to the head, throat plates on
  // the outer curve, bone spines on the inner (dorsal) side.
  const NECK = {
    idle: [[50, -80], [82, -108], [102, -148], [98, -186], [80, -202]],
    // fire: the neck rears high, then arcs over Medea so the jet starts ahead of her
    rear: [[50, -80], [90, -120], [106, -180], [88, -226], [54, -244]],
    jet: [[50, -80], [92, -122], [102, -186], [68, -228], [20, -236]],
    fly: [[50, -80], [88, -96], [116, -122], [118, -156], [100, -174]],
    // from the sky the neck hangs forward and down so the jet clears the body and wings
    airJet: [[50, -80], [88, -86], [112, -70], [112, -42], [96, -26]],
    dive: [[50, -80], [80, -80], [104, -70], [120, -54], [126, -36]],
    droop: [[50, -80], [80, -96], [100, -120], [106, -144], [96, -156]],
    flail: [[50, -80], [86, -108], [108, -146], [106, -180], [92, -194]]
  };
  function neckPts(from, to, u) {
    const A = NECK[from] || NECK.idle, B = NECK[to] || A;
    return u <= 0 ? A : u >= 1 ? B : A.map((p, i) => [lerp(p[0], B[i][0], u), lerp(p[1], B[i][1], u)]);
  }
  function drakonNeckDraw(c, P) {
    const pts = crPts(P, 7);
    const T = tube(pts, 21, 10.5, 0.85);
    form(c, T.path, DRK.S, { sh: 5.5, rim: 2.6, hi: DRK.SL, lo: DRK.SD });
    const n = pts.length;
    if (!M.flat) {
      c.save(); c.beginPath(); T.path(c); c.clip();
      // throat plates: one pale band on the outer curve, then the seams
      c.beginPath();
      c.moveTo(T.L[0][0], T.L[0][1]);
      for (let i = 1; i < n; i++) c.lineTo(T.L[i][0], T.L[i][1]);
      for (let i = n - 1; i >= 0; i--) c.lineTo(lerp(T.L[i][0], pts[i][0], 0.95), lerp(T.L[i][1], pts[i][1], 0.95));
      c.closePath();
      c.fillStyle = C(DRK.BELLY); c.fill();
      strokeP(c, (cc) => { for (let i = 1; i < n - 1; i++) { cc.moveTo(T.L[i][0], T.L[i][1]); cc.lineTo(lerp(T.L[i][0], pts[i][0], 1.0), lerp(T.L[i][1], pts[i][1], 1.0)); } }, DRK.BELLYD, 1.1);
      strokeP(c, (cc) => { cc.moveTo(T.L[1][0], T.L[1][1]); for (let i = 2; i < n; i++) cc.lineTo(lerp(T.L[i][0], pts[i][0], 0.2), lerp(T.L[i][1], pts[i][1], 0.2)); }, DRK.BELLYL, 1.2);
      // scale arcs on the dorsal side
      c.strokeStyle = C(DRK.SD); c.lineWidth = 1;
      c.beginPath();
      for (let i = 1; i < n - 1; i++) {
        const q = pts[i], N = T.N[i];
        for (const f of [0.35, 0.72]) {
          const x = q[0] - N[0] * N[2] * f, y = q[1] - N[1] * N[2] * f, r = 3.4, a = Math.atan2(N[1], N[0]) + Math.PI;
          c.moveTo(x + Math.cos(a - 1.3) * r, y + Math.sin(a - 1.3) * r); c.arc(x, y, r, a - 1.3, a + 1.3);
        }
      }
      c.stroke();
      c.restore();
    }
    flat(c, (cc) => {
      for (let i = 2; i < n - 3; i += 2) {
        const q = T.R[i], N = T.N[i], h = 10 - i * 0.2;
        poly(cc, [q[0] + N[1] * 3.2, q[1] - N[0] * 3.2, q[0] - N[0] * h + N[1] * 2, q[1] - N[1] * h - N[0] * 2, q[0] - N[1] * 3.2, q[1] + N[0] * 3.2]);
      }
    }, DRK.BONE, 1.5);
  }
  function neckSprite(modeId, from, to, u, b) {
    const P = neckPts(from, to, u);
    return sprite('drakon|neck|' + modeId + '|' + from + '|' + to + '|' + u + '|' + b, ptsBox(P, 32), b,
      (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2.4; drakonNeckDraw(c, P); }));
  }

  // The horned head, drawn in its own frame pointing left (-x); cached per mode, jaw and wound.
  const DHEAD_BOX = { x0: -68, y0: -58, w: 104, h: 96 };
  function drakonHeadLocal(c, jaw, wounded) {
    const hornF = (pts, col) => form(c, (cc) => { cc.moveTo(pts[0], pts[1]); cc.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); cc.quadraticCurveTo(pts[6], pts[7], pts[8], pts[9]); cc.closePath(); }, col, { sh: 1.4, rim: 1, hi: '#FFFFFF', lo: '#8A826C', ink: 1.8 });
    // far horns
    hornF([-16, -12, -4, -30, 12, -44, -2, -28, -8, -12], '#A89E86');
    hornF([-4, 4, 8, 4, 20, 0, 8, 8, -4, 10], '#A89E86');
    // lower jaw (opens up to 30 degrees)
    inFrame(c, -4, 6, -jaw, () => {
      form(c, (cc) => smooth(cc, [6, -2, -10, 0, -30, 1, -48, 0, -53, 3, -44, 8, -26, 10, -8, 10, 6, 6]), DRK.S, { sh: 2, rim: 1.2, hi: DRK.SL, lo: DRK.SD });
      if (!M.flat) {
        fillP(c, (cc) => smooth(cc, [-6, 6.4, -26, 7.4, -44, 5.4, -40, 8.8, -24, 9.6, -8, 9.6], true, 0.5), DRK.BELLY);
        if (jaw > 0.12) fillP(c, (cc) => { for (let i = 0; i < 6; i++) { const x = -12 - i * 6.8; poly(cc, [x, 0, x - 3, 0, x - 1.5, -4.4]); } }, '#F2EEE6');
      }
      // chin spike
      flat(c, (cc) => poly(cc, [-8, 9, -2, 16, 0, 8]), DRK.BONE, 1.3);
    });
    if (jaw > 0.12 && !M.flat) fillP(c, (cc) => smooth(cc, [-4, 4, -32, 4, -52, 3, -44, 11, -20, 13], true, 0.6), '#3A0A18');
    // skull: a long wedge snout with a heavy brow ridge
    const skull = (cc) => smooth(cc, [10, -2, 6, -14, -6, -19, -18, -17, -30, -12, -44, -9, -56, -7, -60, -1, -54, 3, -38, 3, -22, 5, -8, 10, 6, 9]);
    form(c, skull, DRK.S, { sh: 3.2, rim: 2.2, hi: DRK.SL, lo: DRK.SD });
    if (!M.flat) {
      if (jaw > 0.12) fillP(c, (cc) => { for (let i = 0; i < 7; i++) { const x = -14 - i * 6.4; poly(cc, [x, 2.4, x - 3, 2.6, x - 1.6, 7.4]); } }, '#F2EEE6');
      fillP(c, (cc) => smooth(cc, [-38, 2, -22, 3.6, -10, 7, -22, 1.4], true, 0.5), DRK.BELLY);
      strokeP(c, (cc) => { cc.moveTo(-14, -13); cc.quadraticCurveTo(-32, -9, -50, -7); }, DRK.SL, 1.1);
      strokeP(c, (cc) => { for (let i = 0; i < 4; i++) { const x = 0 - i * 7; cc.moveTo(x - 3, -14.6 + i * 0.8); cc.arc(x, -14.6 + i * 0.8, 3, Math.PI, 0); } }, DRK.SD, 0.9);
      // cheek frill spines
      flat(c, (cc) => { poly(cc, [2, 2, 14, 10, 4, 7]); poly(cc, [0, 6, 9, 15, 0, 10]); }, '#3E5A54', 1.2);
    }
    // nostril with a curl of teal smoke-light
    fillP(c, (cc) => ell(cc, -55, -4, 2, 1.2, -0.2), '#0A0808');
    // brow, teal eye under a hard ridge
    fillP(c, (cc) => ell(cc, -25, -8, 5, 3.4, -0.15), '#0E0A12');
    fillP(c, (cc) => ell(cc, -25, -8, 3.5, 2.4, -0.15), SOUL());
    if (!M.flat) {
      fillP(c, (cc) => ell(cc, -25, -8, 0.9, 2.2, 0), '#0E0A12');
      fillP(c, (cc) => circ(cc, -26.4, -9, 0.8), '#F2FFFC');
    }
    form(c, (cc) => poly(cc, [-35, -12.6, -20, -17, -14, -12.4, -28, -10.6]), DRK.SD, { sh: 0.6, rim: 0.6, ink: 1.4 });
    // near horns: four bone-white horns swept back in all
    hornF([-12, -15, 0, -38, 24, -48, 4, -31, -2, -12], DRK.BONE);
    hornF([-2, 0, 12, -4, 30, -10, 12, 2, -2, 6], DRK.BONE);
    if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-4, -22); cc.lineTo(2, -26); cc.moveTo(4, -30); cc.lineTo(10, -33); cc.moveTo(13, -37); cc.lineTo(18, -39); }, '#9A927A', 0.9);
    if (wounded && !M.flat) strokeP(c, (cc) => { cc.moveTo(-31, -15); cc.lineTo(-37, -5); cc.lineTo(-35, 2); }, '#E8E0CC', 1.2);
  }
  // The head frame: at (hx, hy) pointing along angle ha (mirrored when it points right).
  function headFrame(c, hx, hy, ha) {
    c.translate(hx, hy);
    if (Math.cos(ha) <= 0) c.rotate(ha - Math.PI); else { c.rotate(ha); c.scale(-1, 1); }
  }
  function headPoints(hx, hy, ha, jaw) {
    const left = Math.cos(ha) <= 0;
    const mapP = (x, y) => {
      if (left) { const q = rotP(x, y, ha - Math.PI); return [hx + q.x, hy + q.y]; }
      const q = rotP(-x, y, ha); return [hx + q.x, hy + q.y];
    };
    return { mouth: mapP(-56, 3 + jaw * 10), throat: mapP(-6, 14), eye: mapP(-25, -8) };
  }
  function headSprite(modeId, jaw, wounded, b) {
    return sprite('drakon|head|' + modeId + '|' + jaw + '|' + (wounded ? 1 : 0) + '|' + b, DHEAD_BOX, b,
      (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2.4; drakonHeadLocal(c, jaw, wounded); }));
  }

  // Bat wings: shoulder root, elbow, wrist with a thumb claw, four finger bones and the membrane
  // between them (#3A2F45, teal veins), two torn notches once it has crashed. Keyframes give the
  // angle and length of the upper arm (e), the forearm (w) and each finger (f).
  // The wing is drawn in the picture plane (the heraldic cheat): a beat swings the whole fan
  // about the shoulder, so the fan never collapses edge-on. Angles are raw radians, lerped
  // without wrapping.
  const WK = {
    fold: { e: [-2.6, 30], w: [-1.45, 36], f: [[-3.83, 92], [-3.98, 86], [-4.13, 74], [-4.33, 58]] },
    up: { e: [-2.0, 38], w: [-2.3, 42], f: [[-1.95, 78], [-2.35, 82], [-2.7, 76], [-3.05, 60]] },
    mid: { e: [-2.45, 42], w: [-2.75, 46], f: [[-2.4, 84], [-2.8, 88], [-3.15, 80], [-3.5, 60]] },
    down: { e: [-3.6, 38], w: [-3.95, 44], f: [[-3.55, 80], [-3.95, 84], [-4.3, 76], [-4.65, 58]] },
    droop: { e: [-2.7, 40], w: [-3.73, 46], f: [[-4.56, 92], [-4.28, 94], [-3.98, 88], [-3.66, 74]] }
  };
  function wkMix(A, B, u) {
    return {
      e: [lerp(A.e[0], B.e[0], u), lerp(A.e[1], B.e[1], u)],
      w: [lerp(A.w[0], B.w[0], u), lerp(A.w[1], B.w[1], u)],
      f: A.f.map((q, i) => [lerp(q[0], B.f[i][0], u), lerp(q[1], B.f[i][1], u)])
    };
  }
  function wingGeom(root, sp, beat, droop, far) {
    let K;
    if (droop) K = WK.droop;
    else {
      const spread = beat >= 0 ? wkMix(WK.mid, WK.up, beat) : wkMix(WK.mid, WK.down, -beat);
      K = wkMix(WK.fold, spread, sp);
    }
    // the far wing is seen a little from above: swung up so it shows behind the near one
    const dA = far && !droop ? 0.32 * sp : 0;
    const E = [root[0] + Math.cos(K.e[0] + dA) * K.e[1], root[1] + Math.sin(K.e[0] + dA) * K.e[1]];
    const W = [E[0] + Math.cos(K.w[0] + dA) * K.w[1], E[1] + Math.sin(K.w[0] + dA) * K.w[1]];
    const tips = K.f.map((q) => [W[0] + Math.cos(q[0] + dA) * q[1], W[1] + Math.sin(q[0] + dA) * q[1]]);
    const B = [root[0] - 40, root[1] + 10];
    return { E, W, tips, B, wa: K.w[0] + dA, sp: droop ? 0.6 : sp };
  }
  function drakonWingDraw(c, root, G, far, torn) {
    const E = G.E, W = G.W, tips = G.tips, B = G.B;
    const mem = drkC(far, DRK.MEM);
    const bone = drkC(far, DRK.WB);
    // a scalloped trailing edge between two finger tips, bowing in toward the wrist
    const edge = (cc, p0, p1, notch) => {
      const cx = lerp((p0[0] + p1[0]) / 2, W[0], 0.3), cy = lerp((p0[1] + p1[1]) / 2, W[1], 0.3);
      if (!notch) { cc.quadraticCurveTo(cx, cy, p1[0], p1[1]); return; }
      const m1 = [lerp(p0[0], cx, 0.55), lerp(p0[1], cy, 0.55)];
      const nt = [lerp(cx, W[0], 0.35), lerp(cy, W[1], 0.35)];
      const m2 = [lerp(cx, p1[0], 0.4), lerp(cy, p1[1], 0.4)];
      cc.lineTo(m1[0], m1[1]); cc.lineTo(nt[0], nt[1]); cc.lineTo(m2[0], m2[1]); cc.lineTo(p1[0], p1[1]);
    };
    const memPath = (cc) => {
      cc.moveTo(root[0], root[1]);
      cc.lineTo(E[0], E[1]);
      cc.lineTo(W[0], W[1]);
      cc.lineTo(tips[0][0], tips[0][1]);
      edge(cc, tips[0], tips[1], torn);
      edge(cc, tips[1], tips[2], false);
      edge(cc, tips[2], tips[3], torn);
      edge(cc, tips[3], B, false);
      cc.quadraticCurveTo((B[0] + root[0]) / 2, (B[1] + root[1]) / 2 + 4, root[0], root[1]);
      cc.closePath();
    };
    form(c, memPath, mem, { sh: 6, rim: 2.4, hi: drkC(far, DRK.MEML), lo: drkC(far, DRK.MEMD) });
    if (!M.flat) {
      c.save(); c.beginPath(); memPath(c); c.clip();
      c.strokeStyle = SOUL(); c.lineWidth = 1.1; c.globalAlpha = (far ? 0.4 : 0.7) * lerp(0.45, 1, G.sp);
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const p1 = i < 3 ? tips[i + 1] : B;
        const mx = (tips[i][0] + p1[0]) / 2, my = (tips[i][1] + p1[1]) / 2;
        c.moveTo(W[0], W[1]); c.quadraticCurveTo(lerp(W[0], mx, 0.5) + 3, lerp(W[1], my, 0.5) - 3, lerp(W[0], mx, 0.82), lerp(W[1], my, 0.82));
      }
      c.stroke();
      c.globalAlpha = 1;
      c.restore();
    }
    limb(c, [root[0], root[1], E[0], E[1], W[0], W[1]], 6.4, bone, { hi: drkC(far, DRK.WBL) });
    const fw = lerp(1.6, 3.4, G.sp), fInk = G.sp < 0.25 ? 0 : lerp(1.1, 2, G.sp);
    for (let i = 3; i >= 0; i--) limb(c, [W[0], W[1], tips[i][0], tips[i][1]], fw - i * 0.3, bone, { hi: drkC(far, DRK.WBL), rim: 0, ink: fInk });
    // finger-tip hooks and the thumb claw at the wrist
    flat(c, (cc) => {
      if (G.sp >= 0.25) for (const q of tips) circ(cc, q[0], q[1], 1.6);
      const a = G.wa;
      poly(cc, [W[0] - Math.sin(a) * 3, W[1] + Math.cos(a) * 3, W[0] + Math.cos(a - 0.5) * 11, W[1] + Math.sin(a - 0.5) * 11, W[0] + Math.sin(a) * 3, W[1] - Math.cos(a) * 3]);
    }, drkC(far, DRK.BONE), 1.4);
    form(c, (cc) => circ(cc, W[0], W[1], 3.6), bone, { sh: 1, rim: 0.8, hi: drkC(far, DRK.WBL), ink: 1.6 });
  }
  function wingSprite(modeId, root, sp, beat, far, torn, droop, b) {
    b = softB(b);
    const spQ = Math.round(clamp(sp, 0, 1) * 5) / 5, beatQ = Math.round(clamp(beat, -1, 1) * 4) / 4;
    const G = wingGeom(root, spQ, beatQ, droop, far);
    const box = ptsBox([root, G.E, G.W, G.B].concat(G.tips), 14);
    return sprite('drakon|wing|' + modeId + '|' + (far ? 1 : 0) + (torn ? 1 : 0) + (droop ? 1 : 0) + '|' + spQ + '|' + beatQ + '|' + b, box, b,
      (c) => withMode(MODES[modeId] || MODES.normal, () => { LW = 2.4; drakonWingDraw(c, root, G, far, torn); }));
  }
  function fireJet(ctx, x0, y0, ang, len, w, t, a) {
    if (a <= 0.01) return;
    const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
    ctx.save();
    ctx.globalAlpha *= a;
    const fl = (i) => 1 + Math.sin(t * 40 + i * 2.3) * 0.12;
    ctx.fillStyle = 'rgba(255,61,127,0.85)';
    ctx.beginPath();
    ctx.moveTo(x0 + nx * w * 0.2, y0 + ny * w * 0.2);
    for (let i = 1; i <= 6; i++) {
      const u = i / 6, d = len * u, hw = w * (0.2 + u * 0.8) * fl(i);
      ctx.lineTo(x0 + ca * d + nx * hw, y0 + sa * d + ny * hw);
    }
    for (let i = 6; i >= 1; i--) {
      const u = i / 6, d = len * u * (i === 6 ? 1.04 : 1), hw = w * (0.2 + u * 0.8) * fl(i + 7);
      ctx.lineTo(x0 + ca * d - nx * hw, y0 + sa * d - ny * hw);
    }
    ctx.lineTo(x0 - nx * w * 0.2, y0 - ny * w * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + ca * len * 0.7 + nx * w * 0.28, y0 + sa * len * 0.7 + ny * w * 0.28);
    ctx.lineTo(x0 + ca * len * 0.78, y0 + sa * len * 0.78);
    ctx.lineTo(x0 + ca * len * 0.7 - nx * w * 0.28, y0 + sa * len * 0.7 - ny * w * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = TEAL;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const u = fract(t * 2.6 + i / 6), side = hash(i * 5.3) - 0.5;
      circ(ctx, x0 + ca * len * u + nx * w * side * 1.6 * u, y0 + sa * len * u + ny * w * side * 1.6 * u, 2.2 * (1 - u) + 0.8);
    }
    ctx.fill();
    ctx.restore();
    glow(ctx, x0, y0, w * 1.4, '#FF3D7F', 0.6 * a);
  }
  // blit a cached part rotated by `ang` about the local point (px, py)
  function blitRot(ctx, e, px, py, ang) {
    if (!ang) { blit(ctx, e, 0, 0, 1); return; }
    ctx.save();
    ctx.translate(px, py); ctx.rotate(ang); ctx.translate(-px, -py);
    blit(ctx, e, 0, 0, 1);
    ctx.restore();
  }
  function blitRotSil(ctx, e, px, py, ang, a) {
    ctx.save();
    if (ang) { ctx.translate(px, py); ctx.rotate(ang); ctx.translate(-px, -py); }
    blitSil(ctx, e, 0, 0, 1, a);
    ctx.restore();
  }
  function drawDrakonBoss(ctx, id, x, y, s) {
    const t = num(s.t, 0);
    const k = num(s.scale, 1) * (s.depth != null ? s.depth : 1);
    // Facing: core's s.facing wins; without it the Drakon faces right, and left for the
    // Strafing Run's hang at the right edge and its right-to-left dive (attackT < 0.6).
    const strafeL = s.attack === 'strafing_run' && (num(s.telegraph, 0) > 0 || num(s.attackT, 0) < 0.6);
    const fsRaw = typeof s.facing === 'number' ? clamp(s.facing, -1, 1) : (strafeL ? -1 : 1);
    const fs = Math.abs(fsRaw) < 0.12 ? (fsRaw < 0 ? -0.12 : 0.12) : fsRaw;
    const thrall = clamp(num(s.thrall, 1), 0, 1);
    const gone = clamp(num(s.mountGone, 0), 0, 1);
    const flash = clamp(num(s.flash, 0), 0, 1);
    const att = s.attack || null, at = clamp(num(s.attackT, 0), 0, 1), tel = clamp(num(s.telegraph, 0), 0, 1);
    let air = clamp(num(s.airborne, 0), 0, 1);
    const hp = typeof s.hp === 'number' ? clamp(s.hp, 0, 1) : null;
    const ph = num(s.phase, 0);
    let wounded = s.wounded === true || (hp != null && hp <= 0.35) || att === 'twin_sweep' || att === 'hecate_orbs' ||
      (hp == null && (ph >= 3 || (ph === 2 && air < 0.05 && att !== 'take_off')));
    if (att === 'crash_landing' && at < 0.7) wounded = false;
    if (air > 0.5 && att !== 'crash_landing') wounded = false;
    const torn = wounded || att === 'crash_landing';
    const ps = pxScale(ctx);
    const E = ctx.getTransform ? ctx.getTransform() : null;
    if (gone >= 1) { cacheDrop('drakon|'); return; }
    // flee: shrug the rider off, roar, beat away into the sky until it is a speck
    let flee = null;
    if (gone > 0) { const u = seg(gone, 0.1, 1); flee = { dx: u * 320, dy: -u * u * 520, s: 1 - u * 0.85 }; air = Math.max(air, seg(gone, 0.05, 0.4)); }
    // ---- state ----
    let nFrom = 'idle', nTo = 'idle', nU = 0;
    let ha = Math.PI - 0.12, jaw = 0.06 + 0.04 * Math.sin(t * 2), throatW = 0, jetA = 0;
    let wingSp = 0, beat = 0, droop = false, pitch = 0, lift = 0;
    let tailAng = Math.PI - 0.6 + Math.sin(t * 2.6) * 0.06, tailLen = 86, tailCurl = 0.15, tailWig = 6;
    const beatOf = (rate) => { const q = Math.floor(fract(t * rate) * 4); return q === 0 ? 1 : q === 2 ? -1 : 0; };
    if (air > 0.02) {
      nFrom = 'idle'; nTo = 'fly'; nU = air;
      ha = Math.PI - 0.12 - air * 0.25;
      wingSp = Math.max(air, 0.55);
      beat = beatOf(att === 'take_off' ? 3.2 : 2.2);
      tailAng = Math.PI - 0.22 + Math.sin(t * 2) * 0.06; tailWig = 9; tailCurl = 0.1;
      pitch = -0.06 * air;
    } else if (wounded) {
      nFrom = nTo = 'droop'; ha = Math.PI - 0.24; droop = true; tailAng = Math.PI - 0.75; tailWig = 4; jaw = 0.12 + 0.05 * Math.sin(t * 1.4);
    } else {
      wingSp = 0; beat = 0;
    }
    const fire = att === 'fire_sweep' || att === 'twin_sweep';
    if (fire) {
      if (tel > 0) {
        const u = ease(tel);
        if (air > 0.5) { nFrom = 'fly'; nTo = 'airJet'; nU = u; ha = Math.PI - 0.12 - 0.7 * u; }
        else { nFrom = wounded ? 'droop' : 'idle'; nTo = 'rear'; nU = u; ha = Math.PI - 0.12 + 0.4 * u; }
        jaw = 0.1 + 0.18 * u;
        throatW = u;
      } else {
        const twin2 = att === 'twin_sweep' && at >= 0.5;
        const u = att === 'twin_sweep' ? fract(at * 2) : at;
        nFrom = nTo = air > 0.5 ? 'airJet' : 'jet'; nU = 0;
        // the jet sweeps from the near lanes to the far ones (or back): about 41 to 21 degrees
        // below level from the ground, 60 to 38 degrees from the sky
        const a0 = air > 0.5 ? Math.PI - 1.05 : Math.PI - 0.72, a1 = air > 0.5 ? Math.PI - 0.66 : Math.PI - 0.36;
        const dir = (s.sweepDir || 1) * (twin2 ? -1 : 1);
        ha = dir > 0 ? lerp(a0, a1, u) : lerp(a1, a0, u);
        jaw = 0.55;
        throatW = 1;
        jetA = Math.sin(Math.min(1, u * 8) * Math.PI / 2) * (1 - seg(u, 0.92, 1));
      }
    }
    if (att === 'strafing_run' && tel <= 0) {
      nFrom = nTo = 'dive'; ha = Math.PI / 2 - 0.25; jaw = 0.55; throatW = 1; jetA = 1; pitch = 0.26; wingSp = 1; beat = 0.7; tailAng = Math.PI - 0.1;
    } else if (att === 'strafing_run') {
      wingSp = 1; beat = beatOf(2.6);
    }
    if (att === 'wing_gust') {
      if (tel > 0) { wingSp = 1; beat = 1; nFrom = air > 0.5 ? 'fly' : 'idle'; nTo = 'rear'; nU = 0.375; }
      else { wingSp = 1; beat = beatOf(5); }
    }
    if (att === 'take_off') { wingSp = Math.max(0.7, air); beat = beatOf(3.2); }
    if (att === 'crash_landing') {
      if (at < 0.7) { nFrom = nTo = 'flail'; ha = Math.PI + 0.3 + Math.sin(t * 9) * 0.2; wingSp = 0.85; beat = Math.sin(t * 17) > 0 ? 1 : -0.5; pitch = -0.16; jaw = 0.45; tailAng = Math.PI + 0.25; tailWig = 12; }
      else { nFrom = nTo = 'droop'; droop = true; wingSp = 0.4; const u = seg(at, 0.7, 0.82); pitch = (1 - u) * 0.08; lift = (1 - u) * -6; jaw = 0.4; }
    }
    if (att === 'tail_swipe') {
      if (tel > 0) { const u = ease(tel); tailAng = lerp(tailAng, Math.PI + 0.55, u); tailCurl = lerp(0.15, 0.95, u); tailLen = 86 * (1 - 0.12 * u); tailWig = 3; ha = Math.PI - 0.05; }
      else {
        const u = seg(at, 0, 0.25), back = seg(at, 0.25, 1);
        tailAng = back > 0 ? lerp(Math.PI - 1.15, Math.PI - 0.6, ease(back)) : lerp(Math.PI + 0.55, Math.PI - 1.15, ease(u));
        tailLen = 86 * (1 + 0.45 * Math.sin(Math.min(1, u + back) * Math.PI) * (1 - back));
        tailCurl = 0.95 * (1 - u) * (1 - back) + 0.15 * back; tailWig = 2;
      }
    }
    if (att === 'hecate_orbs' || att === 'sown_teeth') jaw = Math.max(jaw, 0.22);
    // on (or near) the road a down-stroke would drive the wing tips into it
    if (air < 0.3 && !droop) beat = Math.max(beat, -0.35);
    // quantise for the caches
    nU = Math.round(clamp(nU, 0, 1) * 8) / 8;
    if (nU >= 1) { nFrom = nTo; nU = 0; } else if (nU <= 0) nTo = nFrom;
    // a swiping tail changes fast, so it steps more coarsely
    const swipe = tailWig <= 3;
    const qLen = Math.round(tailLen / (swipe ? 10 : 6)) * (swipe ? 10 : 6), qCurl = Math.round(clamp(tailCurl, 0, 1) * (swipe ? 4 : 8)) / (swipe ? 4 : 8), qWig = Math.round(tailWig);
    // 8 undulation phases; a tail held taut for a swipe does not undulate at all
    const qPh = qWig <= 3 ? 0 : Math.floor(fract(t * 0.52) * 8) / 8 * TAU;
    const neckRot = Math.sin(t * 1.8) * 0.03 + (att === 'crash_landing' && at < 0.7 ? Math.sin(t * 11) * 0.05 : 0);
    // ---- draw ----
    // high in the sky the Drakon is drawn a little smaller, so its head and wings stay in view
    const fk = 1 - 0.18 * air;
    const sizeK = k * fk * (flee ? flee.s : 1);
    const b = bucketOf(ps * sizeK);
    const bodyCY = -72;
    const airY = (s.bodyY != null ? num(s.bodyY, 140) : 140) - bodyCY * k * fk;
    const oy = lerp(y, airY, air) + (flee ? flee.dy : 0) + (air > 0.02 && !att ? Math.sin(t * 1.3) * 8 * air : 0) + lift * k;
    const ox = x + (flee ? flee.dx : 0);
    ctx.save();
    // shadow on the road (r 70), fainter with height
    ctx.fillStyle = 'rgba(0,0,0,' + (0.25 * (1 - air * 0.35) * (1 - gone)) + ')';
    ctx.beginPath(); ell(ctx, x, y + 2, 70 * k * (1 - air * 0.15), 15 * k, 0); ctx.fill();
    bossAura(ctx, ox, oy + (bodyCY - 30) * sizeK, 190 * sizeK, 150 * sizeK, t, thrall * (1 - gone));
    burstSparks(ctx, ox, oy + (bodyCY - 40) * sizeK, 120 * sizeK, 1 - thrall, thrall < 1 ? 1 : 0);
    ctx.translate(ox, oy);
    ctx.scale(sizeK * fs, sizeK);
    if (pitch) { ctx.translate(0, bodyCY); ctx.rotate(pitch); ctx.translate(0, -bodyCY); }
    const modes = thrall > 0.99 ? [['normal', 1]] : thrall < 0.01 ? [['freed', 1]] : [['normal', thrall], ['freed', 1 - thrall]];
    let A = null;
    const fly = air > 0.5;
    const f = fly ? 0 : Math.floor(fract(t * (wounded ? 1.6 : 2.2)) * 4) % 4;
    const tailRot = tailAng - Math.PI;
    const parts = (modeId, alpha) => {
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * alpha;
      // a folded far wing hides behind the near one and the body: skip it
      const wf = wingSp < 0.15 && !droop ? null : wingSprite(modeId, WROOT_FAR, wingSp, beat, true, torn, droop, b);
      if (wf) blit(ctx, wf, 0, 0, 1);
      ctx.save(); ctx.translate(TAIL_BASE[0], TAIL_BASE[1]);
      const tl = tailSprite(modeId, qLen, qCurl, qWig, qPh, b);
      blitRot(ctx, tl, 0, 0, tailRot);
      ctx.restore();
      const nk = neckSprite(modeId, nFrom, nTo, nU, b);
      blitRot(ctx, nk, NECK_BASE[0], NECK_BASE[1], neckRot);
      const e = sprite('drakon|body|' + modeId + '|' + (fly ? 'fly' : 'run') + '|' + f + '|' + b, DRK_BOX, b, (c) => withMode(MODES[modeId], () => { LW = 2.4; return rDrakonBody(c, f, fly ? 'fly' : 'run'); }));
      blit(ctx, e, 0, 0, 1);
      const wn = wingSprite(modeId, WROOT_NEAR, wingSp, beat, false, torn, droop, b);
      blit(ctx, wn, 0, 0, 1);
      ctx.globalAlpha = ga;
      if (!A) A = e.extra;
      return { e, wf, wn, tl, nk };
    };
    const first = parts(modes[0][0], modes[0][1]);
    if (modes[1]) parts(modes[1][0], modes[1][1]);
    if (flash > 0) {
      if (first.wf) blitSil(ctx, first.wf, 0, 0, 1, flash);
      ctx.save(); ctx.translate(TAIL_BASE[0], TAIL_BASE[1]); blitRotSil(ctx, first.tl, 0, 0, tailRot, flash); ctx.restore();
      blitRotSil(ctx, first.nk, NECK_BASE[0], NECK_BASE[1], neckRot, flash);
      blitSil(ctx, first.e, 0, 0, 1, flash);
      blitSil(ctx, first.wn, 0, 0, 1, flash);
    }
    A = A || { seat: DRK_SEAT.slice(), stance: 'stand' };
    // Medea at the base of the neck, staff held like a rein
    const riderA = s.rider === false ? 0 : s.rider === true ? 1 : clamp(1 - gone / 0.12, 0, 1);
    let r = { crown: null, hand: null };
    if (riderA > 0.01) {
      const act = ATTACK_ACT[att] || 'idle';
      r = drawRiderAt(ctx, E, id, A, { act, k: tel > 0 ? 0 : 1, kick: 0, t, thrall, flash, alpha: riderA, b, mirror: -Math.sign(fs), ps: ps * sizeK, tel: att === 'hecate_orbs' ? tel : 0, telAt: 'tip' });
    }
    // the head, drawn last so it is never hidden: the neck's tip, turned with the neck's sway
    const tipL = neckPts(nFrom, nTo, nU)[4];
    const tq = rotP(tipL[0] - NECK_BASE[0], tipL[1] - NECK_BASE[1], neckRot);
    const head = [NECK_BASE[0] + tq.x, NECK_BASE[1] + tq.y];
    const hA = ha + neckRot;
    const jq = Math.round(clamp(jaw, 0, 0.6) * 20) / 20;
    let hs = null;
    for (const [modeId, a] of modes) {
      const he = headSprite(modeId, jq, wounded, b);
      if (!hs) hs = he;
      ctx.save();
      headFrame(ctx, head[0], head[1], hA);
      ctx.globalAlpha *= a;
      blit(ctx, he, 0, 0, 1);
      ctx.restore();
    }
    if (flash > 0 && hs) { ctx.save(); headFrame(ctx, head[0], head[1], hA); blitSil(ctx, hs, 0, 0, 1, flash); ctx.restore(); }
    const H = headPoints(head[0], head[1], hA, jq);
    // the throat glows teal, brightening to white for a fire telegraph (cached radial sprite)
    const tw = Math.round(clamp(throatW, 0, 1) * 6) / 6;
    const tcol = thrall > 0.5 ? mix(TEAL, '#FFFFFF', tw) : '#FFD27A';
    glow(ctx, H.throat[0], H.throat[1], 14 + throatW * 16, tcol, 0.45 + throatW * 0.5 + Math.sin(t * 5) * 0.08);
    glow(ctx, H.eye[0], H.eye[1], 9, thrall > 0.5 ? TEAL : '#FFD27A', 0.6);
    // Underworld fire: magenta jet from the mouth
    const mouthE = toEntry(ctx, E, H.mouth[0], H.mouth[1]);
    const mouthDir = (() => { const q = toEntry(ctx, E, H.mouth[0] + Math.cos(hA) * 10, H.mouth[1] + Math.sin(hA) * 10); return q && mouthE ? Math.atan2(q[1] - mouthE[1], q[0] - mouthE[0]) : null; })();
    if (riderA > 0.01 && r.crown) {
      ctx.restore();
      ctx.save();
      ctx.globalAlpha *= riderA;
      drawThread(ctx, r.crown[0], r.crown[1], t, thrall, thrall < 0.999);
      ctx.restore();
    } else ctx.restore();
    if (jetA > 0.01 && mouthE && mouthDir != null && thrall > 0.5) {
      if (att === 'strafing_run') fireJet(ctx, mouthE[0], mouthE[1], Math.PI / 2, Math.max(40, y - mouthE[1]), 18 * k, t, jetA);
      else {
        // long enough to lick the road just below the Drakon's own ground line
        const sd = Math.sin(mouthDir);
        const len = sd > 0.08 ? clamp((y + 30 * k - mouthE[1]) / sd, 160 * k, 560 * k) : 300 * k;
        fireJet(ctx, mouthE[0], mouthE[1], mouthDir, len, 22 * k, t, jetA);
      }
    }
    // crash-landing dust ring
    if (att === 'crash_landing' && at > 0.68) {
      const u = seg(at, 0.68, 1);
      ctx.save();
      ctx.fillStyle = '#B89A78';
      ctx.globalAlpha = (1 - u) * 0.6;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU;
        circ(ctx, x + Math.cos(a) * (40 + u * 110) * k, y + Math.sin(a) * (10 + u * 26) * k - u * 10 * k, (8 + u * 14) * k);
      }
      ctx.fill();
      ctx.restore();
    }
  }

  // =====================================================================================
  // 10. Head keys (DESIGN 4.0, 8.5): the silhouette-key headgear alone
  // =====================================================================================
  // Drawn in the head frame of a runner (head centre at 0,0, facing right, head r 6.5).
  function drawHeadKeyWorn(c, id) {
    switch (id) {
      case 'alkaios': DEFS.alkaios.hairFront(c); return;
      case 'deianira': {
        DEFS.deianira.hairFront(c);
        for (let i = 0; i < 7; i++) {
          const x = -4.6 + Math.sin(i * 0.5) * 1.2, y = 2.6 + i * 2.6, r = 2.3 - i * 0.12;
          form(c, (cc) => ell(cc, x, y, r * 1.05, r * 0.82, i % 2 ? 0.5 : -0.5), '#17121A', { sh: 0.7, rim: 0.8, ink: 1.1, hi: '#4E465E' });
          if (i === 2 || i === 4) form(c, (cc) => ell(cc, x, y, r * 0.95, 0.9, 0), '#E0B050', { sh: 0.3, rim: 0.3, ink: 0.8 });
        }
        strokeP(c, (cc) => { cc.moveTo(-3.6, 19.6); cc.lineTo(-3, 22.6); cc.moveTo(-4.6, 19.6); cc.lineTo(-5, 22.4); }, '#17121A', 1.1);
        return;
      }
      case 'atalanta': DEFS.atalanta.hairBack(c, { ph: 0.3, wind: 0.75 }); DEFS.atalanta.hairFront(c); return;
      case 'medea': {
        const gold = '#FFC24A';
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI + 0.32 + i * ((Math.PI - 0.64) / 6);
          const ca = Math.cos(a), sa = Math.sin(a);
          const bx = 1.6 + ca * 2.6, by = -6.8 + sa * 2.6;
          form(c, (cc) => poly(cc, [bx - sa * 1.2, by + ca * 1.2, 1.6 + ca * 9.4, -6.8 + sa * 9.4, bx + sa * 1.2, by - ca * 1.2]), gold, { sh: 0.6, rim: 0.6, ink: 1.1, hi: '#FFF0B8' });
        }
        form(c, (cc) => smooth(cc, [-5.4, -5.2, 1.6, -6.6, 6.6, -5.4, 6.4, -3.8, 1.6, -5.0, -5.2, -3.6], true, 0.5), gold, { sh: 0.5, rim: 0.5, ink: 1.0 });
        form(c, (cc) => circ(cc, 1.6, -6.8, 2.7), gold, { sh: 0.9, rim: 0.8, ink: 1.2, hi: '#FFF6D0', lo: '#C88A1E' });
        fillP(c, (cc) => circ(cc, 1.6, -6.8, 1.0), '#FF8A2A');
        return;
      }
      case 'circe': {
        const hair = (cc) => smooth(cc, [2, -7.8, 5.6, -6.4, 6.6, -3.4, 4.4, -4.8, 0.8, -4.2, -2.4, -1.0, -3.6, 4.0, -2.6, 9.0, -4.2, 14.0, -7.4, 17.4, -9.6, 12.6, -8.6, 6.0, -9.0, 0.0, -7.6, -4.6, -3.6, -7.4]);
        form(c, hair, '#E8C35A', { sh: 1.6, rim: 1.4, hi: '#FFF0B0', lo: '#B8902E' });
        if (!M.flat) strokeP(c, (cc) => { cc.moveTo(-6.4, -3); cc.quadraticCurveTo(-8.2, 2, -6.4, 6); cc.quadraticCurveTo(-5, 10, -7.4, 15); cc.moveTo(-4.4, 0); cc.quadraticCurveTo(-5.6, 5, -4.2, 9); }, '#B8902E', 0.6);
        return;
      }
      case 'penthesilea': {
        form(c, (cc) => {
          cc.moveTo(5.6, -9.4);
          cc.quadraticCurveTo(3.6, -17.6, -3.8, -16.4);
          cc.quadraticCurveTo(-11.4, -14.6, -15.2, -8.4);
          cc.quadraticCurveTo(-16.6, -4.0, -14.4, -1.4);
          cc.quadraticCurveTo(-11.0, -6.0, -6.6, -8.8);
          cc.quadraticCurveTo(-1.6, -11.2, 2.4, -9.0);
          cc.closePath();
        }, '#C8102E', { sh: 1.8, rim: 1.6, hi: '#F05A6A', lo: '#7A0818' });
        form(c, (cc) => smooth(cc, [6.6, -6.8, 6.2, -10.0, 2.4, -11.6, -3.0, -11.0, -6.4, -8.6, -7.0, -5.4, -3.8, -6.6, 1.4, -7.0, 4.6, -5.6]), '#B8862E', { sh: 1.4, rim: 1.2, hi: '#F2C46D', lo: '#6E4A16' });
        form(c, (cc) => smooth(cc, [5.4, -7.2, 8.6, -8.6, 9.0, -6.0, 6.4, -5.2]), '#B8862E', { sh: 0.6, rim: 0.6, ink: 1.1 });
        fillP(c, (cc) => ell(cc, 1.8, -9.2, 1.2, 0.6, 0.1), '#2A1A10');
        return;
      }
      case 'ariadne':
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI + 0.35 + i * ((Math.PI - 0.7) / 6);
          flat(c, (cc) => star(cc, 0.6 + Math.cos(a) * 9.2, -4.6 + Math.sin(a) * 7.4, 1.9, 0.8, 5), M.thrall ? '#8AA8A4' : '#FFFFFF', 0.8);
        }
        return;
      case 'pandora':
        form(c, (cc) => { ell(cc, -5.2, -8.6, 2.6, 1.2, -0.5); ell(cc, -1.2, -9.8, 2.4, 1.1, 0.4); }, '#5A9A3A', { sh: 0.4, rim: 0.4, ink: 0.9 });
        for (const [x, y, r] of [[-3.0, -11.4, 1.9], [-7.4, -9.0, 1.7], [0.4, -9.0, 1.5]]) {
          for (let i = 0; i < 5; i++) {
            const a = i * TAU / 5 - 0.3;
            flat(c, (cc) => circ(cc, x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.55), '#F08DB8', 0.6);
          }
          fillP(c, (cc) => circ(cc, x, y, r * 0.42), '#FFE070');
        }
        return;
      case 'orpheus': {
        strokeP(c, (cc) => { cc.moveTo(6.4, -5.6); cc.quadraticCurveTo(0, -9.4, -7.0, -4.8); }, '#3E6A22', 0.8);
        const L = [[5.6, -6.2, -0.4], [3.2, -7.8, -0.2], [0.4, -8.6, 0.1], [-2.6, -8.2, 0.4], [-5.0, -6.8, 0.7], [-6.8, -4.6, 1.1]];
        for (const [x, y, a] of L) form(c, (cc) => ell(cc, x, y - 0.8, 2.3, 1.1, a - 0.5), '#6FAE3E', { sh: 0.5, rim: 0.6, ink: 0.9, hi: '#B8E07A' });
        fillP(c, (cc) => { circ(cc, 6.4, -5.2, 0.8); circ(cc, -7.2, -4.4, 0.8); }, '#FFD66B');
        return;
      }
      default: {
        const b = bannerOf(id);
        form(c, (cc) => smooth(cc, [-6.6, -3.4, 0, -6.0, 6.4, -3.6, 6.4, -2.0, 0, -4.4, -6.6, -1.8], true, 0.5), b, { sh: 0.8, rim: 0.8, ink: 1.2 });
      }
    }
  }
  const KEY_BOX = {
    alkaios: [-9.5, -14, 13, 8], deianira: [-9, -8, 7, 23], atalanta: [-19.5, -8.5, 7, 4], medea: [-8.5, -17, 11.5, -3],
    circe: [-10.5, -8.5, 7.5, 18.5], penthesilea: [-17, -18, 10, -4], ariadne: [-9.5, -13.5, 11, -3], pandora: [-10, -14, 3, -6.5],
    orpheus: [-9.5, -10.5, 8.5, -3.5]
  };
  function keyBox(id) { return KEY_BOX[id] || (TOON[id] && TOON[id].key && !KEY_BOX[id] ? TOON_KEY_BOX : null) || [-8, -8, 8, -1]; }
  // GODS §1.7: a head key may be asked for by runner id or by its HEAD_KEYS id (storm_laurel, lion_hood, ...)
  function headKeyRunner(id) {
    if (KEY_BOX[id] || TOON[id]) return id;
    const H = G.DATA && G.DATA.HEAD_KEYS, h = H && H[id];
    return h && typeof h.runner === 'string' ? h.runner : id;
  }
  // the Olympians' head keys: the cartoon head itself (hair, headgear, face), front on, at half the figure's scale,
  // its chin on the baseline
  const TOON_KEY_BOX = [-13, -30, 13, 1];
  function renderToonKeyIcon(c, id) {
    const D = TOON[id];
    c.save(); c.scale(0.5, 0.5); c.translate(0, 42);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const P = { by: 0, sx: 1, sy: 1, tilt: 0, ph: 0.25, eyes: 'open', mouth: 'smile', legs: 0, look: 0, slung: false, aura: 0, ghost: false, arms: [] };
    withToon('n', TOL, () => { toonKey(c, D, id, 'back', true, P); toonHead(c, D, id, P, true); });
    c.restore();
  }
  function drawHeadKey(ctx, id, x, y, scale) {
    if (!ctx) return;
    id = headKeyRunner(String(id || ''));
    const s = num(scale, 1) * 1.15;
    const B = keyBox(id);
    const b = bucketOf(pxScale(ctx) * s);
    const toonIcon = !KEY_BOX[id] && !!TOON[id];
    const e = sprite('hk|' + id + '|' + b, { x0: B[0] - 2, y0: B[1] - 2, w: B[2] - B[0] + 4, h: B[3] - B[1] + 4 }, b, (c) => toonIcon ? renderToonKeyIcon(c, id) : withMode(MODES.normal, () => { LW = 1.4; drawHeadKeyWorn(c, id); }));
    ctx.save();
    ctx.translate(x - (B[0] + B[2]) / 2 * s, y - B[3] * s);
    blit(ctx, e, 0, 0, s);
    ctx.restore();
  }

  // =====================================================================================
  // 11. Portraits: a bust for dialogue, cards and the gallery (thrall variant for bosses)
  // =====================================================================================
  function renderPortrait(c, id, w, h, thr) {
    const D = defOf(id);
    const ban = bannerOf(id);
    c.save();
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    const R = Math.max(w, h);
    const g = c.createRadialGradient(w * 0.5, h * 0.4, R * 0.05, w * 0.5, h * 0.45, R * 0.75);
    if (thr) { g.addColorStop(0, '#3A3048'); g.addColorStop(0.6, '#1A1420'); g.addColorStop(1, '#0A080E'); }
    else { g.addColorStop(0, lt(ban, 0.45)); g.addColorStop(0.55, ban); g.addColorStop(1, dk(ban, 0.6)); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // sun rays (or the dark aura of the thrall)
    c.save();
    c.translate(w * 0.5, h * 0.42);
    c.fillStyle = thr ? 'rgba(92,242,214,0.06)' : 'rgba(255,242,210,0.1)';
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(R, -R * 0.09); c.lineTo(R, R * 0.09); c.closePath(); c.fill();
    }
    c.restore();
    const S = h / 42;
    const P = Object.assign({ st: 'stand', lean: 0.02, tilt: -0.04, ph: 0.25, wind: 0.5 }, D.ride || {}, (PO[id] && PO[id].portrait) || {});
    if (thr) Object.assign(P, { noCauldron: true, dimCrown: true, dimWreath: true });
    const hd = D.h || 1;
    const cy = -54 * hd + 4;
    c.save();
    c.translate(w * 0.47 - 2 * S, h * 0.42 - cy * S);
    c.scale(S, S);
    c.lineJoin = 'round'; c.lineCap = 'round';
    let A = null;
    withMode(thr ? MODES.thrall : MODES.normal, () => { LW = 1.7; A = renderFigure(c, id, P); });
    if (thr && A) {
      c.strokeStyle = TEAL; c.lineWidth = 1.2 / Math.max(0.5, S / 3);
      c.beginPath(); c.moveTo(A.crown[0], A.crown[1] - 2); c.lineTo(A.crown[0] + 1, -400); c.stroke();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 2; i++) {
        const gs = glowSprite(TEAL), r = i ? 4 : 5;
        c.globalAlpha = 0.8;
        c.drawImage(gs, A.eyes[i * 2] - r, A.eyes[i * 2 + 1] - r, r * 2, r * 2);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    const fg = c.createLinearGradient(0, h * 0.7, 0, h);
    fg.addColorStop(0, 'rgba(18,12,16,0)'); fg.addColorStop(1, 'rgba(18,12,16,0.45)');
    c.fillStyle = fg; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(18,12,16,0.7)'; c.lineWidth = Math.max(1, Math.min(w, h) * 0.02);
    c.strokeRect(0, 0, w, h);
    c.restore();
  }
  function drawPortrait(ctx, id, w, h, opts) {
    if (!ctx) return;
    id = String(id || '');
    w = Math.max(1, num(w, 96)); h = Math.max(1, num(h, 96));
    // the final boss's own look (black iron, burning eyes) wherever his face stands for the boss, not for the runner
    if (opts && opts.final && TOON[id + '_lord']) id += '_lord';
    const thr = !!(opts && opts.thrall);
    const ps = Math.min(4, pxScale(ctx));
    const pw = Math.max(1, Math.round(w * ps)), ph = Math.max(1, Math.round(h * ps));
    const key = 'por|' + id + '|' + (thr ? 1 : 0) + (opts && opts.painted ? 'p' : 't') + '|' + pw + 'x' + ph;
    let e = cacheGet(key);
    if (!e) {
      const cv = makeCanvas(pw, ph);
      const c = cv.getContext('2d');
      c.setTransform(pw / w, 0, 0, ph / h, 0, 0);
      // RESTYLE §2.2: cartoon busts (big eyes, thick outline); the painted bust stays for opts.painted
      try { if (opts && opts.painted) renderPortrait(c, id, w, h, thr); else renderToonPortrait(c, id, w, h, thr); } catch (err) { report(err); }
      e = { cv, px: pw * ph, extra: null, sil: null };
      cachePut(key, e);
    }
    ctx.drawImage(e.cv, 0, 0, w, h);
  }

  // =====================================================================================
  // 12. Betrayal moves (DESIGN 4.x betrayMove, 8.5): the victim and the props
  // =====================================================================================
  // The betrayer is drawn by core with drawRunner(betrayer, x + BETRAYER_DX, y, {anim:'betray'}).
  const BETRAYER_DX = -16;
  function figureAt(ctx, id, P, pkey, px, py, o) {
    const d = o.d;
    const sc = d * (o.sc == null ? 1 : o.sc);
    if (sc <= 0.01) return;
    const ps = pxScale(ctx);
    const b = bucketOf(ps * sc * Math.max(o.sx || 1, o.sy || 1));
    const draw = (modeId, a) => {
      if (a <= 0.01) return;
      const e = figEntry('fig|' + id + '|' + modeId + '|' + pkey + '|' + b, id, P, b, modeId, FIG_BOX);
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * a;
      blit(ctx, e, 0, 0, sc);
      ctx.globalAlpha = ga;
    };
    ctx.save();
    ctx.translate(px, py);
    if (o.rot) { ctx.translate(0, -30 * sc); ctx.rotate(o.rot); ctx.translate(0, 30 * sc); }
    ctx.scale((o.facing || 1) * (o.sx || 1), o.sy || 1);
    ctx.globalAlpha *= o.alpha == null ? 1 : clamp(o.alpha, 0, 1);
    const mx = clamp(o.mix || 0, 0, 1);
    draw('normal', 1 - mx);
    if (mx > 0 && o.mode) draw(o.mode, mx);
    ctx.restore();
  }
  function poseKey(id, anim, k) { return { P: figurePose(id, anim, k), key: anim + '|' + k }; }
  function strideKey(id, k) {
    const P = Object.assign({}, figurePose(id, 'ride', 2), { st: 'stride', lean: 0.22, hF: k ? [9, 4] : [-6, 8], hB: k ? [-6, 8] : [9, 4] });
    if (k) { P.fF = [-11, 21 * (defOf(id).h || 1)]; P.fB = [10, 22 * (defOf(id).h || 1)]; }
    return { P, key: 'stride|' + k };
  }
  // DUEL §1.2: the side-view run cycle (title art, old sheets with s.onFoot): 8 frames of a sprint stride
  function sideRunPose(id, k) {
    const h = defOf(id).h || 1, a = (k % 8) / 8 * TAU;
    const P = Object.assign({}, figurePose(id, 'ride', 2), { st: 'stride', lean: 0.2, ph: k / 8 });
    const foot = (ph) => [10.5 * Math.cos(ph), 22 * h - Math.max(0, -Math.sin(ph)) * 9];
    const hand = (ph) => [7 * Math.cos(ph) + 2, 6 - Math.max(0, Math.cos(ph)) * 9];
    P.fF = foot(a); P.fB = foot(a + Math.PI);
    P.hF = hand(a + Math.PI); P.hB = hand(a);
    P.eF = -1; P.eB = -1;
    // Pandora's jar hangs from her back hand: both hands stay hugging it on the run, so it never swings over her face
    if (id === 'pandora') { const r = figurePose(id, 'ride', 2); P.hF = r.hF; P.hB = [r.hB[0] + 3, r.hB[1] + Math.sin(a) * 1.2]; P.eF = 1; P.eB = 1; P.lean = 0.1; }
    return P;
  }
  function twinkle(ctx, x, y, r, a) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = '#FFF6D0';
    ctx.beginPath(); star(ctx, x, y, r, r * 0.18, 4, -Math.PI / 2); ctx.fill();
    ctx.restore();
    glow(ctx, x, y, r * 1.4, '#FFD66B', a * 0.8);
  }
  function starPuff(ctx, x, y, u, d, tint) {
    if (u <= 0 || u >= 1) return;
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + 0.4, r = (6 + u * 22) * d;
      ctx.globalAlpha = (1 - u) * 0.8;
      ctx.fillStyle = i % 2 ? '#F4F1EA' : (tint || '#D8D2C8');
      ctx.beginPath(); circ(ctx, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.6, (7 + u * 6) * d * (1 - u * 0.4)); ctx.fill();
    }
    ctx.fillStyle = '#FFD66B';
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * d;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.7, r = (10 + u * 40) * d;
      ctx.globalAlpha = 1 - u;
      ctx.beginPath(); star(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r - u * 8 * d, 4.2 * d, 1.8 * d, 5); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function bonkStar(ctx, x, y, s, a) {
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = '#FFF3B0'; ctx.strokeStyle = INK; ctx.lineWidth = 2 * s;
    ctx.beginPath(); star(ctx, x, y, 16 * s, 7 * s, 8, -0.2); ctx.fill(); ctx.stroke();
    ctx.restore();
    glow(ctx, x, y, 26 * s, '#FFFFFF', a * 0.7);
  }
  function drawCauldron(ctx, x, y, s, t, shake) {
    ctx.save();
    ctx.translate(x + Math.sin(t * 60) * shake * 2 * s, y);
    ctx.scale(s, s);
    withMode(MODES.normal, () => {
      LW = 2;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      for (const lx of [-12, 12]) limb(ctx, [lx * 0.8, -6, lx, 0], 2.6, '#5A3A1A', { rim: 0 });
      form(ctx, (cc) => smooth(cc, [-22, -30, 22, -30, 21, -16, 14, -6, 0, -3, -14, -6, -21, -16]), '#8A5A1E', { sh: 4, rim: 2, hi: '#C9862B', lo: '#4A2E10' });
      form(ctx, (cc) => ell(cc, 0, -30, 22, 5, 0), '#2A1A10', { sh: 0, rim: 0, ink: 2 });
      fillP(ctx, (cc) => ell(cc, 0, -29.4, 19, 3.6, 0), '#5ACF4A');
      for (let i = 0; i < 4; i++) {
        const k = fract(t * 1.6 + i / 4);
        fillP(ctx, (cc) => circ(cc, -12 + i * 8, -31 - k * 12, 1.6 + (1 - k) * 2), '#8CFF7A');
      }
      strokeP(ctx, (cc) => meander(cc, -18, 18, -18, 3), '#4A2E10', 0.8);
    });
    ctx.restore();
    glow(ctx, x, y - 32 * s, 26 * s, '#7CFF6B', 0.35);
  }
  function drawBaby(c, x, y, s, id, ph) {
    const D = defOf(id);
    inFrame(c, x, y, 0, () => {
      c.scale(s, s);
      withMode(MODES.normal, () => {
        LW = 1.4;
        c.lineJoin = 'round'; c.lineCap = 'round';
        const a = Math.sin(ph * TAU) * 0.5;
        limb(c, [-4, -6, -8 - a * 3, -1, -6 - a * 2, 0], 2.6, farCol(D.skin));
        limb(c, [5, -7, 7 + a * 3, -2, 8 + a * 3, 0], 2.4, farCol(D.skin));
        form(c, (cc) => ell(cc, 0, -7, 8, 5, -0.1), D.skin, { sh: 1.4, rim: 1, ink: 1.4 });
        form(c, (cc) => smooth(cc, [-8, -6, -2, -9, 2, -6, 0, -2, -7, -2], true, 0.6), '#F4F1EA', { sh: 1, rim: 0.8, ink: 1.2 });
        limb(c, [-4, -6, -6 + a * 3, -1, -4 + a * 2, 0], 2.8, D.skin);
        limb(c, [5, -7, 6 - a * 3, -2, 7 - a * 3, 0], 2.6, D.skin);
        inFrame(c, 9, -12, 0.1, () => {
          form(c, (cc) => circ(cc, 0, 0, 6.2), D.skin, { sh: 1.4, rim: 1.2, ink: 1.4 });
          fillP(c, (cc) => { circ(cc, 2.6, -0.6, 0.8); circ(cc, 5, -0.8, 0.65); }, '#1A1012');
          fillP(c, (cc) => ell(cc, 4.4, 2.8, 1, 1.1, 0), '#7A2A2A');
          fillP(c, (cc) => ell(cc, 2.6, 1.6, 1.3, 0.8, 0), rgba('#E8707A', 0.35));
          c.save(); c.translate(0, -1.6); c.scale(1.35, 1.35); LW = 1.1; drawHeadKeyWorn(c, id); c.restore();
        });
      });
    });
  }
  function babble(ctx, x, y, s, u) {
    for (let i = 0; i < 2; i++) {
      const k = fract(u * 3 + i * 0.5);
      ctx.save();
      ctx.globalAlpha *= Math.sin(k * Math.PI);
      ctx.strokeStyle = '#FFF6E6'; ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      const bx = x + i * 8 * s, by = y - k * 14 * s;
      ctx.moveTo(bx - 4 * s, by); ctx.quadraticCurveTo(bx - 2 * s, by - 5 * s, bx, by); ctx.quadraticCurveTo(bx + 2 * s, by - 5 * s, bx + 4 * s, by);
      ctx.stroke();
      ctx.restore();
    }
  }
  function drawBetrayal(ctx, moveId, victimId, x, y, t01) {
    if (!ctx) return;
    const t = clamp(num(t01, 0), 0, 1);
    const id = String(victimId || 'alkaios');
    const d = depthOf(y);
    const vx = x + DRIVER_DX * d, deck = y - DECK * d, rail = y - 41 * d;
    const bx = x + (BETRAYER_DX + DRIVER_DX) * d;
    const vh = vehicleAt(x, y);
    const road = num(viewOf().roadBottom, 510);
    const ride = poseKey(id, 'ride', 0), hurt0 = poseKey(id, 'hurt', 0), hurt1 = poseKey(id, 'hurt', 1);
    const car = () => { if (vh) drawCarFront(ctx, vh); };
    const T = t * 1.2; // seconds into the 1.2 s move
    ctx.save();
    switch (moveId) {
      case 'poisoned_robe': {
        const pop = 0.62;
        if (t < pop) {
          const venom = seg(t, 0.2, 0.5);
          const tw = t > 0.2 ? Math.sin(T * 70) * 1.4 * d : 0;
          const wob = t > 0.48 ? 1 + Math.sin((t - 0.48) * 70) * 0.09 : 1;
          const pk = t < 0.2 ? ride : (Math.floor(T * 14) % 2 ? hurt0 : hurt1);
          figureAt(ctx, id, pk.P, pk.key, vx + tw, deck, { d, sx: wob, sy: 2 - wob, mode: 'venom', mix: venom });
          // the robe: from her hands, settling over the shoulders
          const u = ease(seg(t, 0, 0.22));
          const rx = lerp(bx + 10 * d, vx, u), ry = lerp(deck - 32 * d, deck - 44 * d, u);
          withMode(MODES.normal, () => {
            ctx.save(); ctx.translate(rx, ry); ctx.scale(d, d); LW = 1.6;
            const g = '#7CFF6B';
            const drape = u;
            form(ctx, (cc) => smooth(cc, [-9, -2, 0, -5 + drape, 9, -2, 10 + drape * 2, 8 + drape * 10, 2, 6 + drape * 8, -8, 9 + drape * 10, -10 - drape * 2, 6]), mix(g, '#FFFFFF', 0.22), { sh: 1.8, rim: 1.4, lo: '#2A8A2A', hi: '#F2FFE8' });
            ctx.restore();
          });
          glow(ctx, vx, deck - 36 * d, 30 * d, '#7CFF6B', 0.3 + venom * 0.5);
          car();
        } else car();
        starPuff(ctx, vx, deck - 32 * d, seg(t, pop - 0.02, pop + 0.3), d, '#B6FF9A');
        if (t >= pop) {
          const u = seg(t, pop, 1);
          let ky;
          if (u < 0.3) ky = lerp(-30, 0, Math.pow(u / 0.3, 2));
          else if (u < 0.62) ky = -14 * Math.sin(Math.PI * (u - 0.3) / 0.32);
          else ky = 0;
          drawHeadKey(ctx, id, vx + u * 8 * d, rail + ky * d, d * 1.2);
        }
        break;
      }
      case 'golden_apple_trip': {
        // the apple: off her hand, along the rail, off the car and down off the verge
        const au = seg(t, 0, 0.5);
        let ax, ay;
        if (au < 0.25) { ax = lerp(bx + 8 * d, vx + 22 * d, au / 0.25); ay = rail - 3 * d; }
        else { const k = (au - 0.25) / 0.75; ax = vx + 22 * d + k * 150 * d; ay = lerp(rail, road + 30, k) - Math.abs(Math.sin(k * 9)) * 10 * d * (1 - k); }
        if (au < 1) {
          withMode(MODES.normal, () => {
            ctx.save(); ctx.translate(ax, ay); ctx.rotate(T * 12); ctx.scale(d, d); LW = 1.4;
            form(ctx, (cc) => circ(cc, 0, 0, 3.8), '#FFC93A', { sh: 1.2, rim: 1, hi: '#FFF3B0', lo: '#B8861A' });
            strokeP(ctx, (cc) => { cc.moveTo(0, -3.6); cc.lineTo(0.6, -5.6); }, '#5A3A1A', 1);
            ctx.restore();
          });
          glow(ctx, ax, ay, 9 * d, '#FFD66B', 0.5);
        }
        // the liberator: stare, crouch, leap after it, run, tumble off the verge with a whistle
        if (t < 0.2) { figureAt(ctx, id, ride.P, ride.key, vx, deck, { d }); car(); }
        else if (t < 0.28) { const q = poseKey(id, 'freed', 0); figureAt(ctx, id, q.P, q.key, vx, deck, { d }); car(); }
        else if (t < 0.45) {
          const u = seg(t, 0.28, 0.45);
          const q = poseKey(id, 'freed', 1);
          car();
          figureAt(ctx, id, q.P, q.key, vx + u * 40 * d, lerp(deck, y + 16 * d, u) - Math.sin(u * Math.PI) * 40 * d, { d });
        } else {
          car();
          const u = seg(t, 0.45, 0.72);
          const sk = strideKey(id, Math.floor(T * 10) % 2);
          const px = vx + 40 * d + u * 100 * d, py = lerp(y + 16 * d, road + 4, u);
          if (t < 0.72) figureAt(ctx, id, sk.P, sk.key, px, py, { d });
          else {
            const v = seg(t, 0.72, 0.9);
            const fx = px + v * 30 * d, fy = road + 4 + v * v * 120 * d;
            const q = poseKey(id, 'killed', 2);
            figureAt(ctx, id, q.P, q.key, fx, fy, { d, rot: v * 5, alpha: 1 - seg(t, 0.84, 0.92) });
            ctx.strokeStyle = 'rgba(255,246,230,0.8)'; ctx.lineWidth = 1.6 * d; ctx.setLineDash([4 * d, 4 * d]);
            ctx.beginPath(); ctx.moveTo(px - 10 * d, road - 30 * d); ctx.quadraticCurveTo(px + 10 * d, road - 20 * d, fx, fy - 40 * d); ctx.stroke();
            ctx.setLineDash([]);
            twinkle(ctx, px + 40 * d, road + 60 * d, 12 * d, seg(t, 0.88, 0.94) * (1 - seg(t, 0.97, 1)));
          }
        }
        break;
      }
      case 'cauldron_trick': {
        const cx = x - 50 * d, cy = y;
        const cs = d * ease(seg(t, 0, 0.1)) * (1 - seg(t, 0.9, 1));
        const shake = t > 0.36 && t < 0.56 ? 1 : 0;
        const mouthY = cy - 30 * cs;
        if (t < 0.36) {
          const u = ease(seg(t, 0.08, 0.36));
          const px = lerp(vx, cx, u), py = lerp(deck, mouthY + 24 * d * seg(t, 0.28, 0.36), u) - Math.sin(u * Math.PI) * 46 * d;
          if (t < 0.08) { figureAt(ctx, id, hurt0.P, hurt0.key, vx, deck, { d }); car(); }
          else {
            car();
            ctx.save();
            if (t > 0.26) { ctx.beginPath(); ctx.rect(-5000, -5000, 10000, mouthY + 5000); ctx.clip(); }
            figureAt(ctx, id, hurt0.P, hurt0.key, px, py, { d, rot: u * Math.PI * 1.05, sc: 1 - u * 0.15 });
            ctx.restore();
          }
          if (cs > 0.01) drawCauldron(ctx, cx, cy, cs, T, 0);
        } else {
          car();
          if (cs > 0.01) drawCauldron(ctx, cx, cy, cs, T, shake);
          if (t > 0.4 && t < 0.58) starPuff(ctx, cx, mouthY - 6 * d, seg(t, 0.4, 0.58), d, '#A8FF9A');
          if (t >= 0.55) {
            const u = seg(t, 0.55, 0.68);
            const crawl = seg(t, 0.68, 1);
            const px = u < 1 ? lerp(cx, cx + 40 * d, u) : cx + 40 * d + crawl * 70 * d;
            const py = u < 1 ? lerp(mouthY, y + 10 * d, u) - Math.sin(u * Math.PI) * 40 * d : lerp(y + 10 * d, road + 26, crawl);
            ctx.save();
            ctx.globalAlpha *= 1 - seg(t, 0.92, 1);
            drawBaby(ctx, px, py, d * 1.15, id, T * 3);
            ctx.restore();
            if (crawl > 0) babble(ctx, px + 12 * d, py - 30 * d, d, crawl);
          }
        }
        break;
      }
      case 'swine_flick': {
        const wand = [bx + 16 * d, deck - 50 * d];
        if (t < 0.24) {
          figureAt(ctx, id, (t < 0.12 ? ride : hurt0).P, (t < 0.12 ? ride : hurt0).key, vx, deck, { d });
          car();
          const u = seg(t, 0.02, 0.16);
          if (u > 0 && u < 1) {
            const ex = lerp(wand[0], vx, u), ey = lerp(wand[1], deck - 46 * d, u);
            ctx.strokeStyle = 'rgba(255,200,230,0.9)'; ctx.lineWidth = 2 * d;
            ctx.beginPath(); ctx.moveTo(wand[0], wand[1]);
            for (let i = 1; i <= 6; i++) { const k = i / 6; ctx.lineTo(lerp(wand[0], ex, k), lerp(wand[1], ey, k) + Math.sin(k * 12 + T * 30) * 3 * d); }
            ctx.stroke();
            twinkle(ctx, ex, ey, 9 * d, 1);
          }
        } else car();
        starPuff(ctx, vx, deck - 30 * d, seg(t, 0.18, 0.44), d, '#F7B8C8');
        if (t >= 0.26) {
          const hop = t < 0.45 ? Math.abs(Math.sin(seg(t, 0.3, 0.45) * Math.PI * 2)) * 14 * d : 0;
          const u = seg(t, 0.45, 1);
          let px = vx, py = rail - hop, face = 1;
          if (u > 0) {
            face = -1;
            const jd = seg(u, 0, 0.18);
            if (jd < 1) { px = lerp(vx, x - 34 * d, jd); py = lerp(rail, y + 6 * d, jd) - Math.sin(jd * Math.PI) * 18 * d; }
            else { px = x - 34 * d - (u - 0.18) / 0.82 * 280 * d; py = y + 6 * d - Math.abs(Math.sin(T * 14)) * 2 * d; }
          }
          ctx.save();
          ctx.translate(px, py);
          ctx.scale(face, 1);
          withMode(MODES.normal, () => { LW = 1.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; drawPig(ctx, 0, 0, d * 1.1, id, T * 4); });
          ctx.restore();
          if (t > 0.3 && t < 0.46) {
            ctx.strokeStyle = '#FFF6E6'; ctx.lineWidth = 2 * d;
            ctx.beginPath(); ctx.moveTo(px + 6 * d, py - 26 * d); ctx.lineTo(px + 8 * d, py - 36 * d); ctx.moveTo(px + 14 * d, py - 24 * d); ctx.lineTo(px + 20 * d, py - 32 * d); ctx.stroke();
          }
        }
        break;
      }
      case 'labrys_bonk': {
        const hit = 0.18;
        if (t < hit) { figureAt(ctx, id, ride.P, ride.key, vx, deck, { d }); car(); }
        else {
          car();
          const u = seg(t, hit, 1);
          const px = vx + u * 230 * d, py = deck - u * 330 * d - Math.sin(u * Math.PI) * 30 * d;
          figureAt(ctx, id, hurt0.P, hurt0.key, px, py, { d, rot: ease(u) * TAU * 4, sc: 1 - u * 0.75, alpha: 1 - seg(t, 0.86, 0.94) });
          twinkle(ctx, vx + 230 * d, deck - 330 * d, 14 * d, seg(t, 0.88, 0.94) * (1 - seg(t, 0.97, 1)));
        }
        bonkStar(ctx, vx - 4 * d, deck - 56 * d, d, t > hit - 0.03 ? 1 - seg(t, hit, hit + 0.16) : 0);
        break;
      }
      case 'thread_door': {
        const doorX = x + 86 * d, doorY = Math.min(y + 74 * d, road + 4);
        const rise = ease(seg(t, 0, 0.15)) * (1 - seg(t, 0.94, 1));
        const shut = seg(t, 0.8, 0.88);
        const start = [vx + 12 * d, y + 12 * d];
        const pathAt = (u) => {
          const R = 20 * d * (1 - u);
          const a = u * 3 * TAU;
          return [lerp(start[0], doorX, u) + Math.cos(a) * R - R, lerp(start[1], doorY - 2 * d, u) + Math.sin(a) * R * 0.5];
        };
        // the door, behind the walker
        if (rise > 0.01) {
          ctx.save();
          ctx.translate(doorX, doorY);
          ctx.scale(d, d * rise);
          ctx.fillStyle = '#B8A888'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.rect(-22, -60, 44, 60); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#1A1210'; ctx.beginPath(); ctx.rect(-14, -48, 28, 48); ctx.fill();
          ctx.strokeStyle = '#8A7A5A'; ctx.lineWidth = 1.2;
          ctx.beginPath(); meander(ctx, -20, 20, -52, 5); ctx.stroke();
          ctx.restore();
        }
        let hand = [vx + 8 * d, deck - 30 * d];
        if (t < 0.18) { figureAt(ctx, id, ride.P, ride.key, vx, deck, { d }); car(); }
        else if (t < 0.32) {
          car();
          const u = seg(t, 0.18, 0.32);
          const q = poseKey(id, 'freed', 1);
          const px = lerp(vx, start[0], u), py = lerp(deck, start[1], u) - Math.sin(u * Math.PI) * 34 * d;
          figureAt(ctx, id, q.P, q.key, px, py, { d });
          hand = [px + 6 * d, py - 30 * d];
        } else if (t < 0.84) {
          car();
          const u = seg(t, 0.32, 0.8);
          const p = pathAt(u), p2 = pathAt(Math.min(1, u + 0.01));
          const face = p2[0] >= p[0] ? 1 : -1;
          const sk = strideKey(id, Math.floor(T * 9) % 2);
          ctx.save();
          if (t > 0.76) { ctx.beginPath(); ctx.rect(-5000, -5000, doorX - 14 * d + 5000, 10000); ctx.clip(); }
          figureAt(ctx, id, sk.P, sk.key, p[0], p[1], { d, facing: face, sc: 0.95 });
          ctx.restore();
          hand = [p[0] + face * 6 * d, p[1] - 28 * d];
          // the thread trails back along the loops to her hand
          ctx.strokeStyle = '#D3242E'; ctx.lineWidth = 1.4 * d;
          ctx.beginPath(); ctx.moveTo(bx + 14 * d, deck - 30 * d); ctx.lineTo(start[0], start[1] - 6 * d);
          for (let i = 0; i <= 24; i++) { const q = pathAt(u * i / 24); ctx.lineTo(q[0], q[1] - 6 * d); }
          ctx.lineTo(hand[0], hand[1]);
          ctx.stroke();
        } else car();
        if (t < 0.32) { ctx.strokeStyle = '#D3242E'; ctx.lineWidth = 1.4 * d; ctx.beginPath(); ctx.moveTo(bx + 14 * d, deck - 30 * d); ctx.quadraticCurveTo((bx + hand[0]) / 2, deck - 20 * d, hand[0], hand[1]); ctx.stroke(); }
        if (rise > 0.01 && shut > 0) {
          ctx.save();
          ctx.translate(doorX, doorY);
          ctx.scale(d, d * rise);
          ctx.fillStyle = '#6E5A3A'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.rect(-14, -48, 28 * shut, 48); ctx.fill(); ctx.stroke();
          ctx.restore();
          twinkle(ctx, doorX + 10 * d, doorY - 50 * d, 10 * d, seg(t, 0.86, 0.9) * (1 - seg(t, 0.92, 0.97)));
        }
        break;
      }
      case 'jar_fwoop': {
        const PJ = figurePose('pandora', 'betray', 1);
        const J = rig(defOf('pandora'), PJ);
        const mouth = [bx + (J.hdB.x - 2.4 + 2) * d, deck + (J.hdB.y + 12.6 - 30) * d];
        if (t < 0.18) {
          figureAt(ctx, id, hurt0.P, hurt0.key, vx - seg(t, 0.05, 0.18) * 4 * d, deck, { d, rot: -seg(t, 0.05, 0.18) * 0.25 });
          car();
        } else if (t < 0.46) {
          car();
          const u = ease(seg(t, 0.18, 0.46));
          const px = lerp(vx, mouth[0], u), py = lerp(deck, mouth[1] + 30 * d * (1 - u) * 0.2, u);
          figureAt(ctx, id, hurt0.P, hurt0.key, px, py, { d, rot: -0.3 - u * 0.9, sx: 1 + Math.sin(u * Math.PI) * 0.9, sy: 1 - u * 0.5, sc: 1 - u * 0.92 });
        } else car();
        if (t < 0.46) {
          ctx.strokeStyle = 'rgba(255,246,230,0.75)'; ctx.lineWidth = 1.5 * d;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const k = fract(T * 3 + i / 5);
            const sx = mouth[0] + (60 - k * 50) * d, sy = mouth[1] + (i - 2) * 9 * d * (1 - k);
            ctx.moveTo(sx, sy); ctx.lineTo(sx + 12 * d * (1 - k), sy + (i - 2) * 2 * d);
          }
          ctx.stroke();
        }
        if (t > 0.44 && t < 0.6) {
          const u = seg(t, 0.44, 0.6);
          ctx.strokeStyle = 'rgba(255,246,230,' + (1 - u) + ')'; ctx.lineWidth = 2.4 * d;
          ctx.beginPath(); ell(ctx, mouth[0], mouth[1], (6 + u * 26) * d, (3 + u * 10) * d, 0); ctx.stroke();
        }
        if (t > 0.5 && t < 0.72) {
          ctx.strokeStyle = '#FFF6E6'; ctx.lineWidth = 1.6 * d;
          ctx.beginPath();
          for (const sd of [-1, 1]) { ctx.moveTo(mouth[0] + sd * 12 * d, mouth[1] + 6 * d); ctx.lineTo(mouth[0] + sd * 17 * d, mouth[1] + 2 * d); }
          ctx.stroke();
        }
        if (t > 0.72) {
          const u = seg(t, 0.72, 1);
          const sx = mouth[0] + u * 26 * d, sy = mouth[1] - Math.sin(u * Math.PI * 0.8) * 46 * d - u * 10 * d;
          ctx.save(); ctx.globalAlpha *= 1 - seg(u, 0.75, 1);
          ctx.fillStyle = '#FFD66B'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4 * d;
          ctx.beginPath(); star(ctx, sx, sy, 7 * d, 3 * d, 5, -Math.PI / 2 + u * 3); ctx.fill(); ctx.stroke();
          ctx.restore();
          glow(ctx, sx, sy, 16 * d, '#FFD66B', 0.6 * (1 - u));
          if (u < 0.4) { ctx.fillStyle = 'rgba(240,235,225,' + (0.6 * (1 - u / 0.4)) + ')'; ctx.beginPath(); circ(ctx, mouth[0] + 4 * d, mouth[1] - 6 * d, (5 + u * 14) * d); ctx.fill(); }
        }
        break;
      }
      case 'dont_look_back': {
        const ghost = seg(t, 0.35, 0.7);
        const sink = seg(t, 0.6, 1);
        const face = t < 0.28 ? 1 : -1;
        for (let i = 0; i < 4; i++) {
          const u = seg(t, i * 0.06, 0.3 + i * 0.06);
          if (u > 0 && u < 1) {
            ctx.save(); ctx.globalAlpha *= Math.sin(u * Math.PI);
            noteGlyph(ctx, lerp(bx + 10 * d, vx, u), deck - (40 + Math.sin(u * 6 + i) * 8) * d, 2.6 * d, '#FFD66B', i % 2);
            ctx.restore();
          }
        }
        ctx.save();
        if (sink > 0) { ctx.beginPath(); ctx.rect(-5000, -5000, 10000, y + 5000); ctx.clip(); }
        figureAt(ctx, id, ride.P, ride.key, vx, deck + sink * sink * 80 * d, { d, facing: face, mode: 'ghost', mix: ghost, alpha: (1 - ghost * 0.4) * (1 - seg(t, 0.9, 1)) });
        ctx.restore();
        car();
        if (sink > 0 && sink < 1) {
          ctx.fillStyle = rgba('#E8C08A', 0.5 * (1 - sink));
          ctx.beginPath(); ell(ctx, vx, y, (14 + sink * 16) * d, 4 * d, 0); ctx.fill();
        }
        break;
      }
      default: {
        figureAt(ctx, id, hurt0.P, hurt0.key, vx, deck, { d, alpha: 1 - seg(t, 0.25, 0.4) });
        car();
        starPuff(ctx, vx, deck - 30 * d, seg(t, 0.2, 0.6), d);
      }
    }
    ctx.restore();
  }

  // =====================================================================================
  // 13. The title poster (DESIGN 12.2): dusk, the chariot, the horde, Deianira ahead
  // =====================================================================================
  let metMemo = { at: -1e9, list: ['alkaios'] };
  function metList() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - metMemo.at < 2000) return metMemo.list;
    metMemo.at = now;
    let met = null;
    try {
      const U = G.UI;
      const sv = U && (U.save || (typeof U.getSave === 'function' ? U.getSave() : null));
      if (sv && Array.isArray(sv.met)) met = sv.met;
      if (!met && typeof localStorage !== 'undefined') {
        const raw = localStorage.getItem('myth_chase_save_v1');
        const o = raw ? JSON.parse(raw) : null;
        if (o && Array.isArray(o.met)) met = o.met;
      }
    } catch (err) { met = null; }
    met = (met || []).filter((v) => typeof v === 'string').slice(0, 12);
    if (met.indexOf('alkaios') < 0) met.unshift('alkaios');
    metMemo.list = met;
    return met;
  }
  const BUST_STARS = [[0.5, 0.08], [0.7, 0.2], [0.72, 0.42], [0.62, 0.58], [0.92, 0.8], [0.5, 0.94], [0.08, 0.8], [0.36, 0.56]];
  function constellationOf(id) {
    const r = dataRunner(id);
    const c = r && r.constellation;
    if (Array.isArray(c) && c.length >= 3 && Array.isArray(c[0])) return c;
    const h = hash(id.length * 7.3 + id.charCodeAt(0));
    return BUST_STARS.map((q, i) => [q[0] + (hash(i + h * 10) - 0.5) * 0.08, q[1] + (hash(i * 3 + h * 10) - 0.5) * 0.06]);
  }
  function titleBackdrop(c, w, h, met) {
    const hz = h * 0.64;
    const g = c.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, '#140E26'); g.addColorStop(0.38, '#3E1A44'); g.addColorStop(0.66, '#A43A3C'); g.addColorStop(0.86, '#EA7A36'); g.addColorStop(1, '#FFC064');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const m = Math.min(w, h);
    // scattered stars
    for (let i = 0; i < 70; i++) {
      const sx = hash(i * 1.3) * w, sy = hash(i * 2.7) * hz * 0.55;
      c.fillStyle = 'rgba(255,246,220,' + (0.25 + hash(i * 5.1) * 0.5) * (1 - sy / (hz * 0.6)) + ')';
      c.beginPath(); circ(c, sx, sy, 0.6 + hash(i * 9.9) * 0.9); c.fill();
    }
    // constellations of the runners met: 8 stars joined by thin gold lines
    const cs = m * 0.16;
    const n = met.length;
    met.forEach((id, i) => {
      const cols = Math.max(1, Math.min(n, Math.floor(w / (cs * 1.35))));
      const row = Math.floor(i / cols), col = i % cols;
      const inRow = Math.min(cols, n - row * cols);
      const ox = w / 2 + (col - (inRow - 1) / 2) * cs * 1.3 - cs / 2, oy = m * 0.04 + row * cs * 1.05;
      const pts = constellationOf(id).map((q) => [ox + q[0] * cs, oy + q[1] * cs]);
      c.strokeStyle = 'rgba(255,214,107,0.45)'; c.lineWidth = Math.max(0.8, m * 0.0018);
      c.beginPath(); pts.forEach((q, j) => (j ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.stroke();
      for (const q of pts) {
        const gr = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], m * 0.012);
        gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.35, 'rgba(255,230,160,0.6)'); gr.addColorStop(1, 'rgba(255,214,107,0)');
        c.fillStyle = gr; c.beginPath(); circ(c, q[0], q[1], m * 0.012); c.fill();
      }
    });
    // the low sun with its glow, cut by violet cloud bands
    const sx = w * 0.72, sy = hz - m * 0.04, sr = m * 0.15;
    const sg = c.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 3.2);
    sg.addColorStop(0, 'rgba(255,214,120,0.7)'); sg.addColorStop(1, 'rgba(255,140,60,0)');
    c.fillStyle = sg; c.fillRect(0, 0, w, hz + 2);
    const disc = c.createLinearGradient(0, sy - sr, 0, sy + sr);
    disc.addColorStop(0, '#FFF0B0'); disc.addColorStop(1, '#FF9A3A');
    c.fillStyle = disc; c.beginPath(); circ(c, sx, sy, sr); c.fill();
    c.fillStyle = 'rgba(70,24,60,0.78)';
    for (let i = 0; i < 5; i++) {
      const by = hz - m * (0.03 + i * 0.045), bw = w * (0.3 + hash(i * 3.3) * 0.4), bx = hash(i * 7.7) * w * 0.8;
      c.beginPath(); ell(c, bx + bw / 2, by, bw / 2, m * 0.007 + i * m * 0.002, 0); c.fill();
    }
    // far hills with ruined temples, then nearer hills
    c.fillStyle = '#5A2448';
    c.beginPath(); c.moveTo(0, hz);
    for (let i = 0; i <= 12; i++) { const px = i / 12 * w; c.lineTo(px, hz - m * (0.05 + 0.05 * Math.sin(i * 1.7) + 0.03 * hash(i))); }
    c.lineTo(w, hz); c.closePath(); c.fill();
    c.fillStyle = '#3A1634';
    for (let k = 0; k < 2; k++) {
      const tx = w * (0.18 + k * 0.42), ty = hz - m * 0.07, tw2 = m * 0.12;
      c.fillRect(tx, ty - m * 0.05, tw2, m * 0.01);
      c.beginPath(); c.moveTo(tx - m * 0.005, ty - m * 0.05); c.lineTo(tx + tw2 / 2, ty - m * 0.075); c.lineTo(tx + tw2 + m * 0.005, ty - m * 0.05); c.closePath(); c.fill();
      for (let j = 0; j < 5; j++) if (j !== 3 || k) c.fillRect(tx + j * tw2 / 4.4, ty - m * 0.04, m * 0.008, m * 0.045);
    }
    c.fillStyle = '#2A1028';
    c.beginPath(); c.moveTo(0, hz + 2);
    for (let i = 0; i <= 10; i++) c.lineTo(i / 10 * w, hz - m * (0.015 + 0.02 * hash(i * 4.1)));
    c.lineTo(w, hz + 2); c.closePath(); c.fill();
    // the road, lit by the sunset
    const rg = c.createLinearGradient(0, hz, 0, h);
    rg.addColorStop(0, '#C8743A'); rg.addColorStop(0.35, '#9A5230'); rg.addColorStop(1, '#4A2418');
    c.fillStyle = rg; c.fillRect(0, hz, w, h - hz);
    c.fillStyle = 'rgba(30,10,20,0.35)'; c.fillRect(0, hz, w, m * 0.012);
    c.strokeStyle = 'rgba(60,24,16,0.5)'; c.lineWidth = m * 0.004;
    for (const fy of [0.3, 0.62]) { c.beginPath(); c.moveTo(0, hz + (h - hz) * fy); c.lineTo(w, hz + (h - hz) * fy); c.stroke(); }
    for (let i = 0; i < 40; i++) {
      c.fillStyle = 'rgba(60,26,18,' + (0.3 + hash(i) * 0.3) + ')';
      c.beginPath(); ell(c, hash(i * 3.7) * w, hz + (0.08 + hash(i * 5.3) * 0.9) * (h - hz), m * 0.006 * (1 + hash(i)), m * 0.003 * (1 + hash(i)), 0); c.fill();
    }
    // asphodel and stelae on the far verge
    c.fillStyle = '#3A1A26';
    for (let i = 0; i < 9; i++) { const px = hash(i * 8.1) * w; c.fillRect(px, hz - m * 0.025, m * 0.012, m * 0.03); c.beginPath(); c.arc(px + m * 0.006, hz - m * 0.025, m * 0.006, Math.PI, 0); c.fill(); }
  }
  // The horde silhouettes, backlit by the sunset: cached per kind and frame.
  function hordeSprite(kind, f, b) {
    return sprite('horde|' + kind + '|' + f + '|' + b, { x0: -30, y0: -64, w: 62, h: 70 }, b, (c) => withMode(MODES.normal, () => {
      LW = 1.6;
      const D = '#1E1226', RIM = '#F08A3A';
      const o = { sh: 0, rim: 1.6, hi: RIM };
      const s = f ? 1 : -1;
      if (kind === 0) { // skeleton hoplite: crested helm, round shield, spear
        limb(c, [0, -24, 6 * s, -12, 4 * s + 2, 0], 3, D, o); limb(c, [0, -24, -6 * s, -12, -4 * s - 2, 0], 3, D, o);
        form(c, (cc) => smooth(cc, [-5, -26, 5, -26, 6, -40, 0, -44, -6, -40]), D, o);
        limb(c, [2, -40, 16, -46, 30, -52], 2, D, o);
        form(c, (cc) => circ(cc, 0, -48, 5.6), D, o);
        form(c, (cc) => { cc.moveTo(-6, -52); cc.quadraticCurveTo(0, -62, 8, -54); cc.quadraticCurveTo(0, -57, -6, -52); }, D, o);
        form(c, (cc) => circ(cc, 6, -34, 8.6), D, { sh: 0, rim: 1.8, hi: '#FFB060' });
        fillP(c, (cc) => circ(cc, 3, -48.5, 1.2), TEAL);
      } else if (kind === 1) { // hag with bat wings
        const wa = f ? -0.5 : 0.3;
        form(c, (cc) => { cc.moveTo(-2, -38); cc.quadraticCurveTo(-24, -50 + wa * 20, -28, -30 + wa * 16); cc.lineTo(-18, -34); cc.lineTo(-14, -28); cc.lineTo(-6, -32); cc.closePath(); }, D, o);
        form(c, (cc) => smooth(cc, [-6, -22, 6, -22, 8, -36, 2, -42, -6, -38]), D, o);
        form(c, (cc) => smooth(cc, [-4, -42, 0, -50, 8, -48, 10, -42, 4, -40]), D, o);
        form(c, (cc) => { cc.moveTo(2, -38); cc.quadraticCurveTo(22, -52 + wa * 18, 28, -32 + wa * 14); cc.lineTo(18, -34); cc.lineTo(12, -28); cc.lineTo(6, -32); cc.closePath(); }, D, o);
        limb(c, [-2, -22, -4, -14], 2, D, o); limb(c, [3, -22, 6, -14], 2, D, o);
        fillP(c, (cc) => circ(cc, 6, -46, 1.2), TEAL);
      } else if (kind === 2) { // shambling dead
        limb(c, [0, -22, 4 * s, -10, 6 * s, 0], 3.2, D, o); limb(c, [0, -22, -5 * s, -11, -6 * s, 0], 3.2, D, o);
        form(c, (cc) => smooth(cc, [-6, -22, 6, -22, 8, -36, 2, -42, -8, -38]), D, o);
        limb(c, [4, -36, 14, -32, 22, -32], 2.6, D, o);
        form(c, (cc) => circ(cc, 4, -45, 5), D, o);
        fillP(c, (cc) => circ(cc, 7, -45.5, 1.2), TEAL);
      } else { // hound
        const a = f ? 0.5 : -0.4;
        limb(c, [-14, -14, -18 + a * 8, -6, -20 + a * 10, 0], 2.8, D, o); limb(c, [10, -14, 12 - a * 8, -6, 14 - a * 10, 0], 2.8, D, o);
        form(c, (cc) => smooth(cc, [-20, -14, -12, -24, 6, -24, 14, -20, 12, -10, -10, -10]), D, o);
        form(c, (cc) => smooth(cc, [10, -22, 18, -30, 28, -26, 30, -20, 22, -16, 12, -16]), D, o);
        form(c, (cc) => poly(cc, [14, -26, 14, -34, 19, -28]), D, o);
        limb(c, [-18, -18, -28, -24], 2, D, o);
        fillP(c, (cc) => circ(cc, 22, -24, 1.2), TEAL);
      }
    }));
  }
  function drawTitleArt(ctx, w, h, t) {
    if (!ctx) return;
    w = Math.max(1, num(w, 960)); h = Math.max(1, num(h, 540)); t = num(t, 0);
    const ps = Math.min(3, pxScale(ctx));
    const met = metList();
    const pw = Math.round(w * ps), ph = Math.round(h * ps);
    const key = 'title|' + pw + 'x' + ph + '|' + met.join(',');
    let e = cacheGet(key);
    if (!e) {
      cacheDrop('title|');
      const cv = makeCanvas(pw, ph);
      const c = cv.getContext('2d');
      c.setTransform(pw / w, 0, 0, ph / h, 0, 0);
      try { titleBackdrop(c, w, h, met); } catch (err) { report(err); }
      e = { cv, px: pw * ph, extra: null, sil: null };
      cachePut(key, e);
    }
    ctx.save();
    ctx.drawImage(e.cv, 0, 0, w, h);
    const m = Math.min(w, h), hz = h * 0.64;
    const U = Math.min(w / 430, h / 250);
    // portrait: the menu buttons cover the bottom of the road, so the action rides higher
    const port = w < h;
    // far ahead: Deianira in thrall riding Nessus
    const nx = w * 0.86, ny = hz + (h - hz) * 0.22;
    drawBoss(ctx, 'deianira', nx, ny, { t, scale: U * 0.34, thrall: 1, facing: 1 });
    // dust plumes and speed streaks on the road
    for (let i = 0; i < 10; i++) {
      const k = fract(t * 0.9 + i / 10);
      ctx.fillStyle = 'rgba(255,214,160,' + (0.35 * (1 - k)) + ')';
      ctx.fillRect(w - k * w * 1.3, hz + (0.15 + hash(i) * 0.8) * (h - hz), m * 0.06 * (1 - k * 0.5), Math.max(1, m * 0.003));
    }
    // PLAYTEST1 §3: no enemies on any pre-run screen, this fallback title art included (the horde is no longer drawn)
    const b = bucketOf(ps * U * 0.9);
    for (let i = 0; i < 0; i++) {
      const kind = i % 4;
      const depthK = 0.75 + hash(i * 2.2) * 0.45;
      const hx = w * 0.02 + hash(i * 4.4) * w * 0.2 - (1 - depthK) * w * 0.05;
      const fl = kind === 1 ? -m * (0.12 + hash(i) * 0.1) : 0;
      const hy = hz + (h - hz) * (port ? 0.18 + hash(i * 6.6) * 0.4 : 0.3 + hash(i * 6.6) * 0.62) + fl;
      const f = Math.floor(t * 6 + i) % 2;
      const bob = -Math.abs(Math.sin(t * 7 + i)) * 3 * U;
      ctx.save();
      ctx.translate(hx, hy + bob);
      const sc = U * 0.9 * depthK;
      blit(ctx, hordeSprite(kind, f, b), 0, 0, sc);
      ctx.restore();
    }
    for (let i = 0; i < 8; i++) {
      const k = fract(t * 0.7 + i / 8);
      ctx.fillStyle = 'rgba(232,170,110,' + (0.28 * (1 - k)) + ')';
      ctx.beginPath(); circ(ctx, w * 0.24 - k * w * 0.2, hz + (h - hz) * (port ? 0.3 + hash(i) * 0.25 : 0.5 + hash(i) * 0.4) - k * m * 0.06, m * (0.02 + k * 0.05)); ctx.fill();
    }
    // the champion, running
    const cx = w * (port ? 0.42 : 0.4), cy = hz + (h - hz) * (port ? 0.4 : 0.72);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(U, U);
    for (let i = 0; i < 6; i++) {
      const k = fract(t * 2.2 + i / 6);
      ctx.fillStyle = 'rgba(232,170,110,' + (0.4 * (1 - k)) + ')';
      ctx.beginPath(); circ(ctx, -20 - k * 70, -4 - k * 14 - hash(i) * 6, 4 + k * 12); ctx.fill();
    }
    // DUEL §1.4: Alkaios on foot (side view run cycle), no chariot
    ctx.fillStyle = 'rgba(40,16,20,0.28)';
    ctx.beginPath(); ell(ctx, 4, 1, 26, 5, 0); ctx.fill();
    const roar = fract(t / 5);
    drawRunner(ctx, 'alkaios', 0, 0, roar < 0.22 ? { t, anim: 'ability', animT: clamp(roar / 0.22, 0, 0.99), depth: 1.25, onFoot: true } : { t, anim: 'run', speed: 200, depth: 1.25, onFoot: true });
    ctx.restore();
    // warm vignette
    const vg = ctx.createRadialGradient(w / 2, h * 0.55, m * 0.3, w / 2, h * 0.55, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(20,8,20,0)'); vg.addColorStop(1, 'rgba(20,8,20,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // =====================================================================================
  // 15. RESTYLE: third-person cartoon views (s.view 'back' | 'front'), RESTYLE §2
  // =====================================================================================
  // Core draws every entity at (0, 0) under translate(sx, sy) and scale(k) (RESTYLE D4): all of
  // this section is in world units with (0, 0) the ground point (feet, wheel contact). With
  // s.view set, no y-derived depth scale, altitude lift or VIEW edge logic is applied here (the
  // camera already did it). The side view above stays for s.view undefined or 'side' (the art
  // sheets, the old shot tests and the title poster).
  //
  // Style (§2.1): ink #1A1020 at 2.6 u (3.2 for bosses), a flat base, ONE hard cel shadow (base
  // darkened 22%) on the lower right, away from the upper-left light, one white highlight blob at
  // 55%, no gradients on bodies, no filter, no shadowBlur.
  //
  // Cache (§2.1): every figure frame is a sprite keyed toon:<kind>:<id>:<view>:<anim>:<frame>:<pxBucket>
  // (+ paint mode), pxBucket = 2^(round(2·log2(px·4))/2)/4 (half-octave), px = device px per unit
  // read from the live transform (= k·dpr·Z·sq). Below CARTOON.farSpriteK CSS px per unit the
  // simplified far sprite is drawn (silhouette, outline and eyes; no cel, no highlight) under its
  // own key. Budget (DUEL §1.2; the CACHE_BUDGET constants in §3 stay 16 M / 11 M / 5.5 M px because this working
  // set fits). The runner is on foot: its sprite box is RUN_BOX, 80 × 120 u (the chariot box was 128 × 132 u), and
  // nothing in the game draws the chariot any more (its 1.4 M px are gone). In a duel G.ART.lockBucket(true) keeps
  // every sprite family in its px bucket through zoom punches and holds up to Z 1.25 (the px is divided by Z), so each
  // family costs one bucket. Worked at 400 × 800, dpr 2, duel runner k 1.79: px/u 3.58 → bucket 4 → 320 × 480 =
  // 154 k px a runner sprite.
  //   group                       sprites in a duel (1 bucket)                         400 × 800 dpr 2   1× phone
  //   runner                      26 frames + 1 guard = 27 (run 8, strike 2 × 4,        4.2 M             1.1 M
  //                               cast 2, dash 2, knock 2, pose 2, hurt 2)
  //   boss: mount + rider         2 layers × (idle 2 + windup, active, recover,          3.4 M             0.9 M
  //                               broken, clash, hit 2 = 9) = 18 at bucket 1.4-2
  //   Shades                      3 × 8 run frames, small bucket                         0.6 M             0.15 M
  //   minions (≤ 3) and FX        existing                                               0.8 M             0.2 M
  //   face close-ups (§2.4)       dropped before the duel starts                         0                 0
  //   total                                                                              9.0 M ≤ 11 M      2.35 M ≤ 5.5 M
  // Measured by test/duel_chars_shot.js (30 s scripted duel, zoom punches, bucket locked): ≈ 8.3 M px at dpr 2 and
  // ≈ 2.1 M px at dpr 1, no sprite re-rendered after the first pass. G.ART._cacheStats() reports {px, sprites, misses}.
  const TINK = '#1A1020';
  const TOL = 2.6, TOL_BOSS = 3.2;
  const TDECK = 22;              // the deck of the chariot, seen from behind (runner's feet)
  const TV = { thrall: false, shade: false, venom: false, ghost: false, white: false, far: false, cu: false };
  // in a face close-up (TV.cu) only shapes with a cel offset ≥ CU_CEL_MIN keep the clipped cel tone: each clip costs a
  // full mask at close-up scale, and the small parts (ears, hands, shoulder pads) read as flat colour there
  const CU_CEL_MIN = 3;
  let TLW = TOL;
  let TLWK = 1;   // ink width multiplier (the face close-ups draw a figure at ~12 px a unit, where 2.6 u of ink is far too thick)
  const TMEMO = new Map();
  function tc(h) {
    if (!TV.thrall && !TV.shade && !TV.venom && !TV.ghost && !TV.white) return h;
    const key = (TV.white ? 'w' : TV.shade ? 's' : TV.venom ? 'v' : TV.ghost ? 'g' : 't') + h;
    let v = TMEMO.get(key);
    if (v === undefined) {
      if (TV.white) v = mix(h, '#FFFFFF', 0.86);
      else if (TV.shade) v = mix('#B8924A', '#FFF6DA', clamp(Math.pow(lum(h), 0.6) * 1.15, 0, 1));   // DUEL §1.1: pale gold (#FFE9A8 family)
      else if (TV.venom) v = mix('#2E8A2A', '#D8FFB0', clamp(lum(h) * 1.2, 0, 1));
      else if (TV.ghost) v = mix('#6A6E7A', '#E9ECF2', clamp(lum(h) * 1.1, 0, 1));
      else v = mix(h, '#3B2E57', 0.36);
      if (TMEMO.size > 4000) TMEMO.clear();
      TMEMO.set(key, v);
    }
    return v;
  }
  function tink() { return TINK; }   // one ink for every paint mode (Shades included), §2.1
  const CELM = new Map();
  function celOf(h) {
    let v = CELM.get(h);
    if (v === undefined) { const A = rgbOf(h); v = hex3(A[0] * 0.78, A[1] * 0.78, A[2] * 0.78); CELM.set(h, v); }
    return v;
  }
  const MODE_FLAGS = {
    n: {}, t: { thrall: true }, s: { shade: true }, v: { venom: true }, g: { ghost: true },
    f: { far: true }, tf: { thrall: true, far: true }, sf: { shade: true, far: true },
    w: { white: true }, wf: { white: true, far: true }   // the hit flash: white bodies, the ink kept
  };
  function withToon(mode, lw, fn) {
    const fl = MODE_FLAGS[mode] || MODE_FLAGS.n;
    const prev = [TV.thrall, TV.shade, TV.venom, TV.ghost, TV.far, TV.white], plw = TLW;
    TV.thrall = !!fl.thrall; TV.shade = !!fl.shade; TV.venom = !!fl.venom; TV.ghost = !!fl.ghost; TV.far = !!fl.far; TV.white = !!fl.white; TLW = lw;
    try { return fn(); } finally { TV.thrall = prev[0]; TV.shade = prev[1]; TV.venom = prev[2]; TV.ghost = prev[3]; TV.far = prev[4]; TV.white = prev[5]; TLW = plw; }
  }
  // The toon fill: flat base, a hard cel shadow on the lower right (the base, shifted toward the
  // upper-left light and clipped to the shape, leaves a darker crescent), a highlight blob, ink.
  // o: {sh: shadow shift (u), hl: [x, y, rx, ry, rot], lw: outline (0 = none), raw: skip paint modes}
  const T0 = {};
  function toon(c, path, base, o) {
    o = o || T0;
    const col = o.raw ? base : tc(base);
    c.beginPath(); path(c);
    const sh = o.sh == null ? 3 : o.sh;
    if (!TV.far && sh > 0 && !(TV.cu && sh < CU_CEL_MIN)) {
      c.fillStyle = celOf(col); c.fill();
      c.save(); c.clip();
      c.translate(-sh * 0.6, -sh);
      c.beginPath(); path(c); c.fillStyle = col; c.fill();
      c.restore();
    } else { c.fillStyle = col; c.fill(); }
    if (o.hl && !TV.far) {
      c.fillStyle = TV.shade || TV.ghost ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.55)';
      c.beginPath(); ell(c, o.hl[0], o.hl[1], o.hl[2], o.hl[3], o.hl[4] || 0); c.fill();
    }
    if (o.lw !== 0) {
      c.beginPath(); path(c); c.strokeStyle = tink(); c.lineWidth = (o.lw || TLW) * TLWK;
      if (TV.cu) { const j = c.lineJoin; c.lineJoin = 'bevel'; c.stroke(); c.lineJoin = j; }   // close-up: bevel joins stroke faster
      else c.stroke();
    }
  }
  // Local stand-ins for art_world's ART.util.ink / cel (RESTYLE P4: never rely on P3's new util;
  // these are always used here so a different util signature can never break this file).
  function ink(c, w) { c.strokeStyle = tink(); c.lineWidth = w || TLW; c.lineJoin = 'round'; c.lineCap = 'round'; }
  function cel(c, path, base, o) { toon(c, path, base, o); }
  // A thick round limb: ink, then the cel tone, then the base shifted toward the light.
  function tLimb(c, pts, w, col) {
    const k = tc(col);
    const path = () => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); };
    c.lineJoin = 'round'; c.lineCap = 'round';
    path(); c.strokeStyle = tink(); c.lineWidth = w + TLW * 2 * TLWK; c.stroke();
    if (TV.far) { c.strokeStyle = k; c.lineWidth = w; c.stroke(); return; }
    c.strokeStyle = celOf(k); c.lineWidth = w; c.stroke();
    c.save(); c.translate(-w * 0.13, -w * 0.15); path(); c.strokeStyle = k; c.lineWidth = w * 0.66; c.stroke(); c.restore();
  }
  function tLine(c, draw, col, w, raw) {
    c.beginPath(); draw(c);
    c.strokeStyle = raw ? col : tc(col); c.lineWidth = col === TINK || col === INK ? w * Math.sqrt(TLWK) : w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function tInkLine(c, draw, col, w) {
    c.beginPath(); draw(c); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = tink(); c.lineWidth = w + TLW * 1.4 * TLWK; c.stroke();
    c.strokeStyle = tc(col); c.lineWidth = w; c.stroke();
  }
  function hob(px) {
    const v = clamp(num(px, 1), 0.25, 8);
    return Math.pow(2, Math.round(2 * Math.log2(v * 4)) / 2) / 4;
  }
  // DUEL §1.2 bucket lock: while on (core: duel `enter` to the finisher), a camera zoom 1 < Z ≤ 1.25 never moves a
  // sprite family into a new px bucket (the sprite is drawn slightly upscaled instead). With Z known (lockBucket(on, Z)
  // each frame) the px is divided by Z; on top of that each family keeps its bucket while the need stays within
  // 1.25× above that bucket's range, so a zoom punch never re-renders a sprite even when Z is not passed.
  const LOCK = { on: false, Z: 1, fam: new Map(), relockT: -1e12 };
  const FLASH_SIL_A = 1;   // fixer: a duel hit flash is the sprite drawn additively over itself at this alpha × the flash
  function lockedHob(fam, ps) {
    if (!LOCK.on) return hob(ps);
    let v = clamp(num(ps, 1), 0.25, 8);
    if (LOCK.Z > 1 && LOCK.Z <= 1.25) v /= LOCK.Z;
    const L = LOCK.fam.get(fam);
    // while locked a family does not move UP a bucket for a brief size spike (a dash toward the camera or a knock-back
    // draws the sprite upscaled for a moment instead of rendering a second, larger set); it still moves down at once.
    // fixer: a need that stays above the locked bucket for LOCK_UP_MS (the boss closing in from far away at the duel
    // start, a family locked while small) moves up once, so the boss is not drawn blurry for the whole fight.
    if (L && L.stale) {
      // relocked at the fight's start: take the fight's own bucket now, freeing the approach's sprites
      const b = hob(v);
      if (b !== L.b) dropFamBucket(fam, L.b);
      LOCK.fam.set(fam, { b: b, upT: 0, dir: 0 });
      return b;
    }
    if (L) {
      // fixer: a move either way needs the new need to hold for LOCK_UP_MS (a charge, a dash, a knock-back or a step
      // back is a brief spike); a wide band (up past 1.36×, down below 0.74× the bucket) so a need near a bucket edge
      // never flips between two sets
      const hb = hob(v);
      const up = hb > L.b && v >= L.b * 1.36, down = hb < L.b && v < L.b * 0.74;
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      // only while the duel camera settles (LOCK_SETTLE_MS after the fight starts); after that a family keeps its bucket
      if (!up && !down || now - LOCK.relockT > LOCK_SETTLE_MS) { L.upT = 0; return L.b; }
      if (L.dir !== (up ? 1 : -1)) { L.dir = up ? 1 : -1; L.upT = now; }
      if (!L.upT) L.upT = now;
      if (now - L.upT < LOCK_UP_MS) return L.b;
      const b = hob(v);
      dropFamBucket(fam, L.b);
      LOCK.fam.set(fam, { b: b, upT: 0, dir: 0 });
      return b;
    }
    const b = hob(v);
    LOCK.fam.set(fam, { b: b, upT: 0, dir: 0 });
    return b;
  }
  // fixer: when a locked family moves to a new bucket its old sprites are never drawn again in this duel: free them at
  // once (the duel's px budget holds one bucket per family, DUEL §1.2), canvases released as trimCharsCaches does
  function dropFamBucket(fam, oldB) {
    let pre = null, at = 0;
    if (fam.indexOf('r:') === 0) { const q = fam.slice(2).split(':'); pre = 'toon:' + q[0] + ':' + q[1] + ':'; at = 5; }
    else if (fam.indexOf('rider:') === 0) { pre = 'toon:runner:' + fam.slice(6) + ':front:'; at = 6; }
    else if (fam.indexOf('foot:') === 0) { pre = 'toon:' + fam.slice(5) + ':front:'; at = 5; }   // BOSSES2 PA: a rival on foot
    else if (fam.indexOf('b:') === 0) { pre = 'toon:boss:' + fam.slice(2) + ':front:'; at = -2; }
    if (!pre) return;
    const ob = String(oldB);
    for (const [k, e] of Array.from(CACHE)) {
      if (k.indexOf(pre) !== 0) continue;
      const seg = k.split(':');
      if (seg[at < 0 ? seg.length + at : at] !== ob) continue;
      CACHE.delete(k);
      pxAdd(k, -e.px);
      if (e.cv) { e.cv.width = 0; e.cv.height = 0; }
      if (e.sil) { e.sil.width = 0; e.sil.height = 0; e.sil = null; }
      if (e.rims) { e.rims.forEach((r) => { r.cv.width = 0; r.cv.height = 0; }); e.rims = null; }
    }
  }
  const LOCK_UP_MS = 1200;
  /** fixer: forget every family's locked bucket (core calls it when the duel reaches 'fight', the boss at duel range). */
  const LOCK_SETTLE_MS = 4000;
  function relockBucket(only) {   // only (BOSSES2 PA): just the families that start with this, e.g. 'b:' for a mount
    if (typeof only === 'string') { LOCK.fam.forEach((L, k) => { if (k.indexOf(only) === 0) L.stale = true; }); return; }
    LOCK.fam.forEach((L) => { L.stale = true; }); LOCK.relockT = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function lockBucket(on, Z) {
    if (on && !LOCK.on) LOCK.relockT = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    LOCK.on = !!on;
    if (typeof Z === 'number' && isFinite(Z)) LOCK.Z = Math.max(1, Z);
    else if (!on) LOCK.Z = 1;
    if (!on) LOCK.fam.clear();
    return LOCK.on;
  }
  // DUEL §5: pre-warm. The run cycle's 8 frames for a runner the first time it is drawn on foot at a bucket, and the duel
  // set (strike, cast, dash, knock, pose, guard, hurt) on warmRunner(id, 'duel') or the first duel boss draw; one sprite
  // per frame (at most one every 8 ms), so a frame never pays for more than one new sprite.
  const WARM = { q: [], seen: new Set(), last: null, stepT: -1e9 };
  const DUEL_SET = [['strike', 0, 8], ['cast', 0, 2], ['dash', 0, 2], ['knock', 0, 2], ['pose', 0, 2], ['pose', 0, 1, true], ['hurt', 0, 2]];
  function warmEnqueue(id, view, b, mode, fo, set) {
    const tag = id + '|' + view + '|' + b + '|' + mode + '|' + (fo && (fo.tint || '') + (fo.decal || '')) + '|' + set;
    if (WARM.seen.has(tag)) return;
    WARM.seen.add(tag);
    if (WARM.seen.size > 400) WARM.seen.clear();
    const base = { onFoot: true, tint: fo && fo.tint, decal: fo && fo.decal };
    const add = (anim, k, guard) => WARM.q.push(() => toonFig(id, view, anim, k, b, mode, false, PROP_ANIMS[anim] ? Object.assign({}, base, { guard: !!guard }) : { onFoot: true }));
    if (set === 'run') for (let k = 0; k < RUN_N; k++) add('run', k);
    else if (set === 'ult') for (let k = 0; k < 4; k++) add('ult', k);
    else if (set === 'shade') for (let k = 0; k < RUN_N; k += 2) add('shade', k);
    else if (set === 'jump') for (let k = 0; k < 4; k++) add('jump', k);
    else if (set === 'ghost') { const R = rvRunner(id); if (R.style === 'cast') { add('cast', 0); add('cast', 1); } else for (let k = 0; k < 6; k++) add('strike', k); }
    else if (set === 'reveal') for (const q of rvFrames(id)) add(q[0], q[1]);
    else for (const [an, k0, n, g] of DUEL_SET) for (let k = k0; k < k0 + n; k++) add(an, k, g);
    if (WARM.q.length > 120) WARM.q.splice(0, WARM.q.length - 120);
  }
  function warmStep() {
    if (!WARM.q.length) return;
    const tn = nowMs();
    if (tn - WARM.stepT < 8 || tn - RB.t < 8) return;
    WARM.stepT = tn;
    const f = WARM.q.shift();
    try { f(); } catch (err) { report(err); }
  }
  function warmNote(id, view, b, mode, fo) {
    WARM.last = { id, view, b, mode, fo };
    warmEnqueue(id, view, b, mode, fo, 'run');
    if (view === 'back') warmEnqueue(id, view, b, mode, null, 'jump');   // PLAYTEST2 I13.5: no frame is built during the first jump
    // fixer: in a duel, a runner drawn at a new bucket (the lock's one move up once the duel camera has settled) warms
    // its whole duel set there at once, one sprite a frame, instead of rendering each strike frame on first use
    if (LOCK.on) warmEnqueue(id, view, b, mode, fo, 'duel');
    warmStep();
  }
  function warmRunner(id, set, px, view) {
    const L = WARM.last;
    const v = view === 'front' ? 'front' : 'back';
    const b = px > 0 ? hob(px) : L && L.id === id ? L.b : hob((typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const mode = L && L.id === id ? L.mode : 'n';
    const sid = String(id || 'alkaios'), fo = L && L.id === id ? L.fo : null;
    if (set === 'ghost') {   // PLAYTEST2 §1.3: a Shade: its run cycle, then the strike steps 1-3 (or the 2 cast frames), in the ghost paint
      const m = isFar(b) ? 'sf' : 's';
      warmEnqueue(sid, v, b, m, null, 'shade');
      warmEnqueue(sid, v, b, m, null, 'ghost');
      return WARM.q.length;
    }
    if (set === 'reveal') {   // §3.5: the summon model's frames; the menus have no run loop, so the queue steps itself here
      warmEnqueue(sid, 'front', rvBucket(px > 0 ? px : 4), 'n', null, 'reveal');
      const pump = () => { if (!WARM.q.length) return; warmStep(); if (WARM.q.length && typeof setTimeout === 'function') setTimeout(pump, 12); };
      if (typeof setTimeout === 'function') setTimeout(pump, 0);
      return WARM.q.length;
    }
    if (set === 'jump') { warmEnqueue(sid, v, b, mode, fo, 'jump'); return WARM.q.length; }
    if (set === 'ult') {
      // PLAYTEST1 §5.3: the 4 ultimate keys, plus the run set they blend back into
      warmEnqueue(sid, v, b, mode, fo, 'run');
      warmEnqueue(sid, v, b, mode, fo, 'ult');
    } else {
      const F = set === 'duel' && WARM.far && WARM.far.id === sid ? WARM.far : null;   // the duel's camera brings him near: his run and jump in the full style
      if (F) { warmEnqueue(sid, 'back', F.b, 'n', F.fo, 'run'); warmEnqueue(sid, 'back', F.b, 'n', null, 'jump'); }
      warmEnqueue(sid, v, b, mode, fo, set === 'duel' ? 'duel' : 'run');
    }
    return WARM.q.length;
  }
  function farK() { const C0 = G.DATA && G.DATA.CARTOON; return num(C0 && C0.farSpriteK, 0.5); }
  function isFar(ps) {
    const dpr = clamp((typeof window !== 'undefined' && +window.devicePixelRatio) || 1, 1, 3);
    return ps / dpr < farK();
  }

  // ---- the nine runners: colours, build, head key and prop (RESTYLE §2.2) --------------------
  const TOON = {
    alkaios: { skin: '#E3A472', hair: '#3A2414', cloth: '#F0B044', cloth2: '#C8392C', belt: '#7A4A22', boot: '#7A4A22', eye: '#3A2414', build: 1.24, h: 1.04, dress: 0, key: 'lion', prop: 'club', cuirass: 1 },
    deianira: { skin: '#F6D9C2', hair: '#2E1E34', cloth: '#9A5AE0', cloth2: '#6A34A6', belt: '#FFD23F', boot: '#6A34A6', eye: '#8A5A1A', build: 0.95, h: 1.0, dress: 1, key: 'braid', prop: 'robe', blush: 1 },
    atalanta: { skin: '#E2A878', hair: '#C8642E', cloth: '#62C24C', cloth2: '#2F7A2E', belt: '#7A4A22', boot: '#7A4A22', eye: '#2F6A2A', build: 0.98, h: 1.0, dress: 0, key: 'ponytail', prop: 'bow' },
    medea: { skin: '#A86A44', hair: '#1E1218', cloth: '#E0384E', cloth2: '#8E1B2C', belt: '#FFC83D', boot: '#8E1B2C', eye: '#2A140A', build: 0.98, h: 1.03, dress: 1, key: 'diadem', prop: 'flame' },
    circe: { skin: '#F8DCC4', hair: '#FFD45A', cloth: '#2EC4B0', cloth2: '#1F7A74', belt: '#E8F0F5', boot: '#1F7A74', eye: '#2E8A70', build: 0.95, h: 1.0, dress: 1, key: 'golden', prop: 'wand', blush: 1 },
    penthesilea: { skin: '#C8946A', hair: '#241814', cloth: '#3E8EE0', cloth2: '#245A9A', belt: '#E0B050', boot: '#E0B050', eye: '#2A1A10', build: 1.08, h: 1.04, dress: 0, key: 'helmet', prop: 'labrys', duelProp: 'pelta' },
    ariadne: { skin: '#F0C49A', hair: '#2A1A20', cloth: '#FFC94A', cloth2: '#3E6FC0', belt: '#E0303A', boot: '#B0702A', eye: '#2A1A14', build: 0.94, h: 0.98, dress: 1, key: 'stars', prop: 'spool', blush: 1 },
    pandora: { skin: '#F2D2AE', hair: '#8A4A24', cloth: '#FF7AB8', cloth2: '#E05A9B', belt: '#FFE07A', boot: '#E05A9B', eye: '#4A2A1A', build: 0.92, h: 0.95, dress: 1, key: 'flowers', prop: 'jar', blush: 1 },
    orpheus: { skin: '#E2AE84', hair: '#3A2414', cloth: '#7CC4F4', cloth2: '#3A86C8', belt: '#FFD66B', boot: '#7A4A22', eye: '#2A1A10', build: 1.0, h: 0.99, dress: 0, key: 'laurel', prop: 'lyre' },
    // GODS §1.7: the eleven gacha-only Olympians and heroes. Extra keys: cuirass '#hex' (the torso is that armour and the
    // skirt is `cloth`), cape (the chlamys colour, default cloth2), offProp (the off hand's shield while the weapon hand
    // holds the prop; slung on the back otherwise), hold (the prop stays in the hand on the run), heel (Achilles'
    // bandage), wings (winged sandals), bands (gold armbands), beard
    zeus: { skin: '#E3B38A', hair: '#F4F1EA', cloth: '#6FB6F0', cloth2: '#FFFFFF', cape: '#4F96DA', belt: '#E8B23A', boot: '#9A6A3A', eye: '#4FC3FF', build: 1.2, h: 1.05, dress: 0, key: 'storm_laurel', prop: 'bolt', hold: 1, beard: '#F4F1EA' },
    poseidon: { skin: '#C99572', hair: '#2E9C8F', cloth: '#1F4E8C', cloth2: '#EAF6FF', cape: '#2A6AB0', belt: '#E39A5B', boot: '#8A5A3A', eye: '#3FBF9F', build: 1.22, h: 1.04, dress: 0, key: 'coral_crown', prop: 'trident', beard: '#2E9C8F', hem: '#2A6AB0' },
    hades: { skin: '#AFC0CF', hair: '#1C1A22', cloth: '#2C2A33', cloth2: '#3E3A48', cape: '#24222B', belt: '#FF8A3D', boot: '#2C2A33', eye: '#FFB347', build: 0.98, h: 1.08, dress: 1, key: 'dark_helm', prop: 'bident', hem: '#FF8A3D' },
    athena: { skin: '#D9A77F', hair: '#3A2A20', cloth: '#7C8B4A', cloth2: '#D8D2B8', cape: '#5E6E34', cuirass: '#C9A24A', belt: '#8A6A2A', boot: '#8A6A2A', eye: '#9AA7B4', build: 1.0, h: 1.02, dress: 0, key: 'owl_helm', prop: 'spear', offProp: 'aegis' },
    ares: { skin: '#C08A62', hair: '#4A2A1A', cloth: '#9E2A2A', cloth2: '#9E2A2A', cape: '#C0392B', cuirass: '#B98B3E', belt: '#5A3418', boot: '#5A3418', eye: '#A0402A', build: 1.24, h: 1.05, dress: 0, key: 'war_crest', prop: 'sword', offProp: 'shield_ares' },
    // PLAYTEST3 C3.1: Ares as the final boss (his own figure and poses: lordPose)
    ares_lord: { skin: '#B07A56', hair: '#2A1A16', cloth: '#9E1B2A', cloth2: '#9E1B2A', cape: '#A8182C', cuirass: '#3A3238', belt: '#D8A83C', boot: '#3A3238', eye: '#FF5A2E', build: 1.32, h: 1.0, dress: 0, key: 'war_lord', prop: 'great_spear', offProp: 'shield_lord' },
    // WORLDS C: the final bosses of the Underworld, the Ocean and Olympus. ownFace: the head key draws the whole face
    hades_lord: { skin: '#B4AECB', hair: '#1C1626', cloth: '#4A1F6E', cloth2: '#4A1F6E', cape: '#2B2440', cuirass: '#3E3560', belt: '#C9A24A', boot: '#2B2440', eye: '#7CFFE0', build: 1.24, h: 1.06, dress: 1, key: 'under_lord', prop: 'lord_weapon', beard: '#2A2238', hem: '#C9A24A', ownFace: 1 },
    poseidon_lord: { skin: '#C98F6C', hair: '#2E9C7A', cloth: '#1F5F7A', cloth2: '#1F5F7A', cape: '#0F4C6E', cuirass: '#C98F6C', belt: '#C98A3A', boot: '#C98A3A', eye: '#1FA890', build: 1.42, h: 1.04, dress: 0, key: 'sea_lord', prop: 'lord_weapon', beard: '#2E9C7A', hem: '#8CF5E4', ownFace: 1 },
    zeus_lord: { skin: '#E0AC82', hair: '#F6F2E8', cloth: '#E9E2D0', cloth2: '#E9E2D0', cape: '#4A4F86', cuirass: '#FFF1CC', belt: '#FFC83D', boot: '#FFC83D', eye: '#BFEFFF', build: 1.5, h: 1.06, dress: 0, key: 'sky_lord', prop: 'lord_weapon', beard: '#F6F2E8', hem: '#FFC83D', ownFace: 1 },
    apollo: { skin: '#E8BC92', hair: '#F2C14E', cloth: '#FFFFFF', cloth2: '#F2C14E', cape: '#FFF8EA', belt: '#E8A020', boot: '#B07A3A', eye: '#E8A020', build: 1.0, h: 1.02, dress: 0, key: 'sun_disc', prop: 'sun_bow' },
    achilles: { skin: '#D8A27A', hair: '#E7C86A', cloth: '#2C5DA8', cloth2: '#2C5DA8', cape: '#3F78C8', cuirass: '#C79B3B', belt: '#6A4420', boot: '#7A4A22', eye: '#3F7FD0', build: 1.14, h: 1.04, dress: 0, key: 'plumed_helm', prop: 'spear', offProp: 'shield_achilles', heel: 1 },
    hermes: { skin: '#D9A77F', hair: '#6A4428', cloth: '#F08A2E', cloth2: '#FFFFFF', cape: '#E0742A', belt: '#A86A2A', boot: '#A86A2A', eye: '#8A6A3A', build: 0.94, h: 0.99, dress: 0, key: 'petasos', prop: 'caduceus', hold: 1, wings: 1 },
    artemis: { skin: '#E3B38A', hair: '#E8EEF5', cloth: '#3B3F8C', cloth2: '#C9D6E8', cape: '#2E3270', belt: '#C9D6E8', boot: '#5A4A6A', eye: '#B8C4D6', build: 0.95, h: 1.01, dress: 0, key: 'crescent_bun', prop: 'silver_bow' },
    perseus: { skin: '#C99572', hair: '#2A1C14', cloth: '#B23A2E', cloth2: '#DDE6EE', cape: '#B23A2E', belt: '#7A4A22', boot: '#7A4A22', eye: '#3A2A1A', build: 1.04, h: 1.02, dress: 0, key: 'winged_cap', prop: 'harpe', offProp: 'mirror' },
    medusa: { skin: '#8DBF7A', hair: '#3E8C4A', cloth: '#6A3E8C', cloth2: '#4E2A6A', cape: '#4E2A6A', belt: '#E8B23A', boot: '#4E2A6A', eye: '#F2E25A', build: 0.96, h: 1.0, dress: 1, key: 'snake_crown', prop: 'gaze', bands: '#E8B23A' }
  };
  const TFIG_BOX = { x0: -66, y0: -126, w: 132, h: 136 };

  // a pose: body offsets and the two arms {side (screen −1/+1), a (from straight down, + outward),
  // e (elbow bend), len (foreshortening), fwd (reaching the way the figure faces), prop (held)}; an arm may instead
  // carry pts [ex, ey, hx, hy] (elbow and hand in body units) and under (drawn before the body)
  // ---- PLAYTEST1 §4.1: the 16-frame cartoon sprint -----------------------------------------------------------
  // Per right leg (the left is half a cycle later): [phi, hip deg from vertical (+ forward), knee flex deg, foot height u].
  // The leg is a 2-segment chain (thigh RUN_L1, shin RUN_L2): the foot's reach comes from the angles, its height from
  // the table, the knee from IK (bending forward). Seen from behind, forward reach is depth: a foot or hand further
  // away is drawn higher (RUN_KZ u per u) and smaller; from the front the same table is mirrored (toward the camera).
  // The body bob, sway, twist and squash are baked into each cached frame at phi = k/16 (feet stay planted) and the
  // residual to the continuous phase is applied at draw time (runResidual), so the figure moves every display frame.
  const RUN_N = 16;
  const RUN_L1 = 12.4, RUN_L2 = 12.0;
  // §4.1's from-behind cue (the contact foot ~3 u higher at 0.94 scale) needs about 0.36 u of screen rise per u of
  // reach; the data's depthYPerU (−0.12) is too small to show it, so art keeps its own projection constants
  const RUN_KZ = 0.36, RUN_KZ_ARM = 0.3, RUN_KS = 0.008;
  const RUN_TAB_DEF = [[0, 26, 18, 0], [0.0625, 18, 38, 0], [0.125, 4, 30, 0], [0.25, -12, 18, 0], [0.3125, -22, 14, 2],
    [0.375, -18, 55, 9], [0.5, -6, 95, 18], [0.625, 12, 110, 16], [0.75, 24, 70, 8], [0.875, 30, 30, 2]];
  const RUN_SOLE = [[0, 0], [0.25, 0], [0.3125, 0.4], [0.375, 0.65], [0.5, 1], [0.625, 0.9], [0.75, 0.35], [0.875, 0]];
  const RUN_BOB_DEF = [[0.0625, 2.5], [0.4375, -3.5], [0.5625, 2.5], [0.9375, -3.5]];
  const RUN_TWO_HAND = { alkaios: 1, poseidon: 1, hades: 1 };
  let RUNC = null;
  function runC() {
    if (RUNC) return RUNC;
    const R = (G.DATA && G.DATA.RUN_ANIM) || {};
    const okTab = (t, n) => Array.isArray(t) && t.length >= 3 && t.every((r) => Array.isArray(r) && r.length >= n && r.every((v) => typeof v === 'number' && isFinite(v)));
    const hz = Array.isArray(R.strideHz) && R.strideHz.length === 2 ? R.strideHz : [2.0, 3.2];
    RUNC = {
      tab: okTab(R.legTable, 4) ? R.legTable : RUN_TAB_DEF,
      bob: okTab(R.bob, 2) ? R.bob : RUN_BOB_DEF,
      strideRef: num(R.strideRef, 2.6), speedRef: num(R.speedRef, 200), hz0: num(hz[0], 2.0), hz1: num(hz[1], 3.2),
      sway: num(R.swayU, 1.5), leanSy: num(R.leanSy, 0.97), headDrop: num(R.headDropU, 2), twist: num(R.twistRad, 0.035),
      armSwing: num(R.armSwingDeg, 40), armBack: num(R.armBackDeg, -5), elbow: num(R.elbowDeg, 90), elbowVar: num(R.elbowVarDeg, 10),
      heavy: num(R.heavyArmAmp, 0.6), contactSy: num(R.squash && R.squash.contactSy, 0.97), contactW: num(R.squash && R.squash.contactSec, 0.06),
      flightSy: num(R.squash && R.squash.flightSy, 1.02), lag: num(R.secondary && R.secondary.lag, 0.12),
      hemFlare: num(R.secondary && R.secondary.hemFlareU, 2), drawRot: num(R.drawRot, 0.5), dashPhase: num(R.dashPhase, 0.375)
    };
    return RUNC;
  }
  // periodic Catmull-Rom through a [phi, v...] table (rows sorted by phi in [0, 1)), column `col`
  function tabAt(tab, phi, col) {
    const n = tab.length;
    phi = fract(phi);
    let i = n - 1;
    for (let j = 0; j < n; j++) if (tab[j][0] <= phi) i = j;
    if (phi < tab[0][0]) i = n - 1;
    const r1 = tab[i], r2 = tab[(i + 1) % n], r0 = tab[(i + n - 1) % n], r3 = tab[(i + 2) % n];
    let a = r1[0], b = r2[0];
    if (b <= a) b += 1;
    let p = phi; if (p < a) p += 1;
    const t = clamp((p - a) / (b - a), 0, 1);
    const p0 = r0[col], p1 = r1[col], p2 = r2[col], p3 = r3[col];
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  }
  function legAt(phi) {
    const T = runC().tab;
    return { h: tabAt(T, phi, 1), k: tabAt(T, phi, 2), fh: Math.max(0, tabAt(T, phi, 3)), sole: clamp(tabAt(RUN_SOLE, phi, 1), 0, 1) };
  }
  function runBob(phi) { return tabAt(runC().bob, phi, 1); }
  function runSway(phi) { return runC().sway * Math.cos((phi - 0.09) * TAU); }     // + toward the right leg (stance at phi ~0.09)
  function runTwist(phi) { return runC().twist * Math.sin(phi * TAU); }
  function runFlight(phi) { const m = fract(phi * 2); return Math.max(0, Math.sin(clamp((m - 0.55) / 0.33, 0, 1) * Math.PI)); }   // airborne bell, twice a stride
  // squash: a smooth dip centred just after each contact (lowest at contactSec / 2), the stretch over the flight
  function runSquash(phi) {
    const C = runC(), w = Math.max(0.02, C.contactW);
    let m = fract(phi * 2) / 2 - w / 2; if (m > 0.25) m -= 0.5;
    const dip = Math.abs(m) < w * 1.4 ? 0.5 + 0.5 * Math.cos(m / (w * 1.4) * Math.PI) : 0;
    return lerp(1, C.contactSy, dip) * lerp(1, C.flightSy, runFlight(phi));
  }
  function strideHzRun(speed) { const C = runC(); return clamp(C.strideRef * num(speed, C.speedRef) / C.speedRef, C.hz0, C.hz1); }
  function runPhaseOf(s) {
    if (typeof s.runPhase === 'number' && isFinite(s.runPhase)) return fract(s.runPhase);
    return fract(num(s.t, 0) * strideHzRun(s.speed));
  }
  // the draw-time residual between the continuous phase and the cached frame's phase (body units)
  function runResidual(phi, k) {
    const pk = k / RUN_N;
    return { dx: runSway(phi) - runSway(pk), dy: runBob(phi) - runBob(pk), rot: runTwist(phi) * runC().drawRot, sy: runSquash(phi) / runSquash(pk) };
  }
  // one run leg: [hx, hy, kx, ky, fx, fy, sole, over, footScale] in body units (gY: the ground)
  function runLegGeo(P, side, bw, gY, back) {
    const phi = fract(P.runPhi + (side > 0 ? 0 : 0.5));
    const L = legAt(phi);
    const hx = side * 4.6 * bw, hy = -25;
    const hr = L.h * Math.PI / 180, sr = (L.h - L.k) * Math.PI / 180;
    let fz = RUN_L1 * Math.sin(hr) + RUN_L2 * Math.sin(sr);
    let fy = gY - 2.6 - L.fh;
    const dyv = fy - hy, Lt = RUN_L1 + RUN_L2 - 0.05;
    if (Math.hypot(fz, dyv) > Lt) {
      if (Math.abs(dyv) >= Lt) { fz = 0; fy = hy + Lt; }
      else fz = Math.sign(fz || 1) * Math.sqrt(Lt * Lt - dyv * dyv);
    }
    const d = Math.max(1e-3, Math.hypot(fz, fy - hy));
    const a = Math.atan2(fz, fy - hy);   // from straight down, + forward
    const cb = clamp((RUN_L1 * RUN_L1 + d * d - RUN_L2 * RUN_L2) / (2 * RUN_L1 * d), -1, 1);
    const ka = a + Math.acos(cb);         // the knee bends forward
    const kz = RUN_L1 * Math.sin(ka), ky = hy + RUN_L1 * Math.cos(ka);
    const sgn = back ? -1 : 1;            // behind: forward is away (up); front: toward the camera (down)
    // the stance foot stays planted while the body sways over it; a swinging foot follows the hip
    const plant = 1 - clamp(L.fh / 4, 0, 1);
    const bx = (P.bx || 0) * plant;
    const kxS = side * 5.4 * bw - bx * 0.5, fxS = side * (5.6 - 0.9 * plant) * bw - bx;
    const kyS = ky + sgn * kz * RUN_KZ, fyS = Math.min(gY - 2.2, fy + sgn * fz * RUN_KZ);   // never below the ground line (the 120 u box)
    const over = back ? L.sole > 0.5 : (kz > 3 && L.fh > 5);
    return [hx, hy, kxS, kyS, fxS, fyS, back ? L.sole : L.sole * 0.4, over, back ? 1 - fz * RUN_KS : 1 + fz * RUN_KS, fz, gY - 2.6 - fy];
  }
  // one run arm from a sagittal swing (+1 = fully forward): shoulder, elbow and hand in 3D, then projected
  function runArm(side, swing, back, amp) {
    const C = runC();
    const th = (C.armBack + C.armSwing * swing * amp) * Math.PI / 180;
    const el = (C.elbow + C.elbowVar * swing) * Math.PI / 180;
    const ab = 0.14 + (swing < 0 ? -swing * 0.22 : 0);      // the back elbow kicks out beside the hip
    const l1 = 12, l2 = 11;
    const ex = side * Math.sin(ab) * l1, ey = Math.cos(ab) * Math.cos(th) * l1, ez = Math.cos(ab) * Math.sin(th) * l1;
    const t2 = th + el;
    const hx = ex - side * (swing > 0 ? 3.2 * swing : -0.6), hy = ey + Math.cos(t2) * l2, hz = ez + Math.sin(t2) * l2;
    const sg = back ? -1 : 1;
    return { side, rel: true, ex: ex, ey: ey + sg * ez * RUN_KZ_ARM, hx: hx, hy: hy + sg * hz * RUN_KZ_ARM, hz, swing,
      under: back ? hz > 2.5 : hz < -2.5 };
  }
  function runPose(P, k, ws, os, back, id, phiOverride) {
    const C = runC();
    const j = ((k % RUN_N) + RUN_N) % RUN_N;
    const phi = phiOverride != null ? fract(phiOverride) : j / RUN_N;
    P.run = j; P.runPhi = phi;
    P.ph = fract(phi - C.lag);                // cape, braid and hair lag the body
    P.by = runBob(phi); P.bx = runSway(phi) * ws; P.lean = 1; P.headDrop = back ? C.headDrop : 0;
    P.tilt = 0;   // the shoulder twist is drawn at draw time (runResidual), not baked: a long prop would swing frame to frame
    P.sy = C.leanSy * runSquash(phi); P.sx = 1;
    P.flare = runFlight(phi) * C.hemFlare / 7;
    P.mouth = 'grit'; P.slung = true;
    // the arms swing opposite the legs: the arm on the side of the rear leg comes forward
    const hR = legAt(phi).h, hL = legAt(phi + 0.5).h;
    const sR = clamp(-(hR - hL) / 2 / 26, -1, 1);
    const D = TOON[id] || {};
    const heavy = D.hold || RUN_TWO_HAND[id] ? C.heavy : 1;
    // the weapon hand is the character's right: screen right from behind (ws = +1), screen left from the front
    P.arms = [runArm(ws, sR, back, heavy), runArm(os, -sR, back, 1)];
    P.armSwing = [sR, -sR];
  }
  // combo strikes, 2 frames a step (frame 0 anticipation −8% height, frame 1 follow-through +12% stretch):
  // w = the weapon arm, o = the off arm (a: from straight down, + outward; e: elbow bend; len: foreshortening)
  const STRIKE = {
    1: [{ sy: 0.92, tilt: 0.06, w: { a: 2.2, e: 0.5 } }, { sy: 1.12, tilt: -0.08, w: { a: -1.3, e: -0.5, len: 0.95 }, legs: 'lunge' }],
    2: [{ sy: 0.92, tilt: -0.06, w: { a: -2.2, e: -0.4 } }, { sy: 1.12, tilt: 0.08, w: { a: 1.2, e: 0.6 }, legs: 'lunge' }],
    3: [{ sy: 0.9, w: { a: 3.0, e: 0.1 }, o: { a: 2.7, e: 0.3 } }, { sy: 1.12, by: 1, w: { a: 0.7, e: 0.15, len: 0.9 }, o: { a: 0.6, e: 0.2 } }],
    4: [{ sy: 0.9, w: { a: 3.05, e: 0 }, o: { a: 2.85, e: 0.2 } }, { sy: 1.12, by: 1, w: { a: -0.15, e: 0.05 }, o: { a: 0.4, e: -0.6 }, legs: 'crouch' }]
  };
  // step 4: each runner's own finisher (DUEL §3.6 table)
  const FINISH = {
    alkaios: STRIKE[4],   // the two-handed club slam
    atalanta: [{ sy: 0.9, tilt: -0.18, w: { a: 1.6, e: 0.3 }, o: { a: 1.6, e: 0.3 }, legs: 'crouch' },
      { sy: 1.04, tilt: -0.26, w: { a: 1.9, e: 0.2 }, o: { a: 2.1, e: 0.4 }, legs: 'kick' }],
    penthesilea: [{ sy: 0.92, tilt: 0.08, w: { a: 2.0, e: 0.8 } }, { sy: 1.12, w: { a: 0.25, e: -0.2, len: 0.85 }, legs: 'lunge' }],
    ariadne: [{ sy: 0.94, w: { a: 2.4, e: 0.2 }, o: { a: 2.4, e: 0.2 } }, { sy: 1.1, w: { a: 1.05, e: 0.2 }, o: { a: 1.05, e: 0.2 }, legs: 'crouch' }],
    orpheus: [{ sy: 0.92, w: { a: 2.9, e: 0.1 }, o: { a: 2.75, e: 0.2 } }, { sy: 1.1, w: { a: 1.7, e: 0.2 }, o: { a: 1.95, e: 0.2 }, legs: 'lunge' }],
    medea: [{ sy: 0.9, w: { a: 2.0, e: -1.4 }, o: { a: 2.0, e: -1.4 }, legs: 'crouch' }, { sy: 1.12, w: { a: 2.0, e: 0.3 }, o: { a: 2.0, e: 0.3 } }],
    circe: [{ sy: 0.92, w: { a: 2.8, e: 0.2 } }, { sy: 1.12, w: { a: 1.1, e: -0.1 }, legs: 'lunge' }],
    deianira: [{ sy: 0.9, w: { a: 2.9, e: 0.1 } }, { sy: 1.12, w: { a: -1.0, e: -0.4 }, legs: 'lunge' }],
    pandora: [{ sy: 0.92, w: { a: 1.6, e: 1.2 } }, { sy: 1.12, w: { a: -1.4, e: -0.3 }, legs: 'lunge' }]
  };
  // ---- PLAYTEST1 §5.3: the ULTIMATE keyframes, K0 wind-up, K1 peak, K2 release (held), K3 follow-through ---------
  // w / o: the weapon / off arm {a from straight down (+ outward), e elbow, len, fwd}; legs: crouch | lunge | kick | wide |
  // run (the flight frame); sy squash; by body y (− up); tilt; lean (forward, 0..0.6); mouth roar|open|grit|smirk|smile|o|line;
  // eyes open|shut|happy|glow; wind; wings (flare); aura (a glow behind, live). 'same' copies the previous key.
  const ULT_POSE = {
    alkaios: [
      { legs: 'crouch', sy: 0.88, w: { a: 1.0, e: 0.9 }, o: { a: 0.5, e: 1.6 }, mouth: 'grit' },
      { legs: 'wide', sy: 1.06, tilt: -0.15, w: { a: 2.3, e: 0.3 }, o: { a: 2.3, e: 0.3 }, mouth: 'grit' },
      { legs: 'wide', sy: 1.12, mouth: 'roar', w: { a: 1.95, e: 0.1 }, o: { a: 1.95, e: 0.1 }, aura: 1 },
      { legs: 'wide', w: { a: 1.6, e: 0.5 }, o: { a: 1.5, e: 0.4 }, mouth: 'grit' }],
    deianira: [
      { sy: 0.92, w: { a: 0.45, e: 2.4 }, o: { a: 0.45, e: 2.4 }, mouth: 'smile' },
      { w: { a: 2.9, e: 0.2 }, o: { a: 2.9, e: 0.2 }, mouth: 'smirk' },
      { legs: 'lunge', lean: 0.15, w: { a: 2.0, e: 0, fwd: true, len: 0.8 }, o: { a: 1.2, e: 0.3 }, mouth: 'open', aura: 1 },
      { w: { a: 1.3, e: 0.3 }, o: { a: 1.1, e: 0.4 }, mouth: 'smirk' }],
    atalanta: [
      { legs: 'crouch', lean: 0.5, w: { a: -0.5, e: -0.3 }, o: { a: 0.4, e: 0.3, fwd: true, len: 0.8 }, mouth: 'grit' },
      { legs: 'crouch', by: 2, sy: 0.9, lean: 0.55, w: { a: -0.6, e: -0.3 }, o: { a: 0.5, e: 0.4, fwd: true, len: 0.8 }, mouth: 'grit' },
      { legs: 'lunge', lean: 0.6, by: -6, w: { a: 0.3, e: 0.2, fwd: true, len: 0.8 }, o: { a: -0.7, e: -0.4 }, wind: 1.4, mouth: 'open', aura: 1 },
      { legs: 'run', lean: 0.3, wind: 1.2, mouth: 'grit' }],
    medea: [
      { w: { a: 0.3, e: 1.8 }, o: { a: 0.3, e: 1.8 }, mouth: 'grit' },
      { sy: 1.04, w: { a: 2.6, e: 0.4 }, o: { a: 2.6, e: 0.4 }, mouth: 'open' },
      { legs: 'wide', sy: 1.1, w: { a: 2.0, e: 0.2 }, o: { a: 2.0, e: 0.2 }, mouth: 'open', aura: 1 },
      { w: { a: 1.6, e: 0.6 }, o: { a: 1.6, e: 0.6 }, mouth: 'smile' }],
    circe: [
      { w: { a: 0.6, e: 2.2 }, o: { a: 0.3, e: 0.2 }, mouth: 'smile' },
      { tilt: -0.1, w: { a: 3.0, e: 0.2 }, o: { a: 0.4, e: 0.3 }, mouth: 'open' },
      { legs: 'lunge', sy: 1.08, w: { a: 1.45, e: 0, fwd: true, len: 0.85 }, o: { a: 0.5, e: -0.3 }, mouth: 'smirk', aura: 1 },
      { w: { a: 1.0, e: 0.3 }, o: { a: -0.3, e: 2.0 }, mouth: 'smirk' }],
    penthesilea: [
      { legs: 'crouch', w: { a: 2.6, e: 1.2 }, o: { a: 0.6, e: 0.6 }, mouth: 'grit' },
      { sy: 1.06, w: { a: 2.4, e: 1.1 }, o: { a: 3.0, e: 0.1 }, mouth: 'roar' },
      { legs: 'lunge', lean: 0.5, w: { a: 1.2, e: 0.1, fwd: true, len: 0.85 }, o: { a: -0.4, e: -0.3 }, mouth: 'roar', aura: 1 },
      { legs: 'run', lean: 0.35, w: { a: 0.9, e: 0.6 }, o: { a: 0.4, e: -0.6 }, mouth: 'grit' }],
    ariadne: [
      { w: { a: 0.5, e: 2.2 }, o: { a: 0.5, e: 2.2 }, mouth: 'smile' },
      { w: { a: 1.6, e: 0.4 }, o: { a: 1.6, e: 0.4 }, mouth: 'o' },
      { legs: 'wide', sy: 1.08, w: { a: 2.8, e: 0.2 }, o: { a: 2.8, e: 0.2 }, mouth: 'open', aura: 1 },
      { w: { a: 1.2, e: 0.4 }, o: { a: 1.2, e: 0.4 }, eyes: 'happy', mouth: 'smile' }],
    pandora: [
      { sy: 0.9, w: { a: 0.5, e: 2.3 }, o: { a: 0.5, e: 2.3 }, mouth: 'o' },
      { w: { a: 2.9, e: 0.4 }, o: { a: 2.9, e: 0.4 }, mouth: 'smile' },
      { sy: 1.1, w: { a: 2.6, e: 0.2 }, o: { a: 2.2, e: 0 }, mouth: 'o', aura: 1 },
      { tilt: 0.1, w: { a: 2.0, e: 0.3 }, o: { a: 1.2, e: 0.5 }, eyes: 'happy', mouth: 'smile' }],
    orpheus: [
      { tilt: 0.12, w: { a: 0.6, e: 2.0 }, o: { a: 0.5, e: 1.2 }, eyes: 'shut', mouth: 'line' },
      { tilt: 0.06, w: { a: 0.7, e: 1.9 }, o: { a: 1.0, e: 1.2 }, eyes: 'shut', mouth: 'o' },
      { legs: 'wide', tilt: -0.15, w: { a: 2.6, e: 0.3 }, o: { a: 1.6, e: 0.6 }, eyes: 'shut', mouth: 'open', aura: 1 },
      { w: { a: 1.8, e: 0.4 }, o: { a: 0.8, e: 0.8 }, eyes: 'shut', mouth: 'smile' }],
    hermes: [
      { legs: 'crouch', lean: 0.4, w: { a: -0.4, e: -0.4 }, o: { a: 0.5, e: 0.4 }, mouth: 'grit' },
      { by: -6, sy: 1.04, w: { a: 2.2, e: 0.4 }, o: { a: 1.4, e: 0.5 }, wings: 1, mouth: 'open' },
      { legs: 'lunge', lean: 0.55, w: { a: 1.5, e: 0, fwd: true, len: 0.85 }, o: { a: -0.5, e: -0.4 }, wind: 1.4, mouth: 'smirk', aura: 1 },
      { legs: 'run', wings: 1, wind: 1.2, mouth: 'smirk' }],
    artemis: [
      { w: { a: 2.7, e: 0.1 }, o: { a: 2.4, e: 1.5 }, mouth: 'line' },
      { sy: 1.04, w: { a: 2.7, e: 0.1 }, o: { a: 2.2, e: 2.0 }, mouth: 'grit' },
      { legs: 'wide', tilt: -0.2, w: { a: 2.75, e: 0.1 }, o: { a: 1.8, e: 0.2 }, mouth: 'open', aura: 1 },
      { tilt: -0.2, w: { a: 2.2, e: 0.2 }, o: { a: 0.9, e: 0.6 }, mouth: 'smile' }],
    perseus: [
      { tilt: 0.25, w: { a: 0.6, e: 0.4 }, o: { a: -0.2, e: 1.4 }, mouth: 'grit' },
      { tilt: 0.15, w: { a: 0.7, e: 0.4 }, o: { a: 1.8, e: 0.6 }, eyes: 'shut', mouth: 'grit' },
      { legs: 'lunge', w: { a: 0.6, e: 0.5 }, o: { a: 1.5, e: 0, fwd: true, len: 0.7 }, eyes: 'shut', mouth: 'grit', aura: 1 },
      'same'],
    medusa: [
      { sy: 0.86, w: { a: 0.5, e: 2.0 }, o: { a: 0.5, e: 2.0 }, mouth: 'grit' },
      { w: { a: 1.9, e: 0.4 }, o: { a: 1.9, e: 0.4 }, mouth: 'open' },
      { legs: 'wide', sy: 1.14, tilt: -0.18, w: { a: 2.1, e: 0.3 }, o: { a: 2.1, e: 0.3 }, mouth: 'roar', aura: 1 },
      { w: { a: 1.3, e: 0.4 }, o: { a: 1.3, e: 0.4 }, eyes: 'glow', mouth: 'smirk' }],
    athena: [
      { w: { a: 0.2, e: 0 }, o: { a: 0.6, e: 0.8 }, mouth: 'line' },
      { w: { a: 0.25, e: 0 }, o: { a: 2.0, e: 0.6 }, mouth: 'grit' },
      { legs: 'lunge', w: { a: 1.4, e: 0, fwd: true, len: 0.85 }, o: { a: 1.6, e: 0.6 }, mouth: 'open', aura: 1 },
      { w: { a: 0.9, e: 0.4 }, o: { a: 1.2, e: 1.0 }, mouth: 'line' }],
    ares: [
      { w: { a: 0.8, e: 2.2 }, o: { a: 0.8, e: 2.2 }, mouth: 'grit' },
      { w: { a: 2.8, e: 0.3 }, o: { a: 2.8, e: 0.3 }, mouth: 'roar' },
      { legs: 'crouch', sy: 1.12, w: { a: 1.0, e: 0.2 }, o: { a: 1.0, e: 0.2 }, mouth: 'roar', aura: 1 },
      { legs: 'wide', w: { a: 1.3, e: 1.8 }, o: { a: 1.3, e: 1.8 }, mouth: 'grin' }],
    apollo: [
      { w: { a: 0.4, e: 0.3 }, o: { a: 0.9, e: 1.4 }, mouth: 'smile' },
      { w: { a: 3.0, e: 0.2 }, o: { a: 3.0, e: 0.2 }, mouth: 'open' },
      { legs: 'wide', sy: 1.1, w: { a: 2.2, e: 0 }, o: { a: 2.2, e: 0 }, mouth: 'open', aura: 1 },
      { w: { a: 1.7, e: 0.3 }, o: { a: 1.7, e: 0.3 }, eyes: 'happy', mouth: 'smile' }],
    achilles: [
      { legs: 'crouch', w: { a: 0.6, e: 0.6 }, o: { a: 0.9, e: 1.6 }, mouth: 'grit' },
      { sy: 1.06, w: { a: 2.9, e: 0.2 }, o: { a: 1.0, e: 1.4 }, mouth: 'grit' },
      { legs: 'crouch', by: 2, w: { a: 0.9, e: 0.1 }, o: { a: 1.2, e: 1.2 }, mouth: 'roar', aura: 1 },
      { w: { a: 0.7, e: 0.6 }, o: { a: 1.1, e: 1.4 }, mouth: 'grit' }],
    hades: [
      { w: { a: 2.4, e: 1.0 }, o: { a: 0.6, e: 0.5 }, mouth: 'line' },
      { w: { a: 3.0, e: 0.1 }, o: { a: 1.2, e: 0.6 }, mouth: 'grit' },
      { legs: 'crouch', sy: 0.94, w: { a: 0.8, e: 0, fwd: true, len: 0.85 }, o: { a: 1.0, e: 0.5 }, eyes: 'glow', mouth: 'grit', aura: 1 },
      'same'],
    poseidon: [
      { w: { a: 2.8, e: 0.2 }, o: { a: 0.6, e: 0.6 }, mouth: 'grit' },
      { sy: 1.06, by: -3, w: { a: 2.9, e: 0.15 }, o: { a: 1.4, e: 0.5 }, mouth: 'open' },
      { legs: 'crouch', sy: 0.9, w: { a: 0.5, e: 0.1 }, o: { a: 1.1, e: 0.6 }, mouth: 'roar', aura: 1 },
      { w: { a: 1.0, e: 0.3 }, o: { a: 0.8, e: 0.6 }, mouth: 'grit' }],
    zeus: [
      { w: { a: 1.2, e: 1.4 }, o: { a: 0.8, e: 0.6 }, mouth: 'grit' },
      { by: -4, w: { a: 3.05, e: 0.1 }, o: { a: 1.2, e: 0.5 }, mouth: 'open' },
      { legs: 'wide', sy: 1.12, tilt: -0.12, w: { a: 2.9, e: 0 }, o: { a: 1.8, e: 0.3 }, mouth: 'roar', aura: 1 },
      { w: { a: 1.8, e: 0.3 }, o: { a: 1.8, e: 0.3 }, mouth: 'smile' }]
  };
  const ULT_MOUTH = { roar: 'open', smirk: 'grin', line: 'smile' };
  function ultKey(id, k) {
    const L = ULT_POSE[id] || ULT_POSE.alkaios;
    let i = clamp(k | 0, 0, 3);
    while (i > 0 && L[i] === 'same') i--;
    return L[i];
  }
  function ultPose(P, id, k, ws, os, back) {
    const K = ultKey(id, k);
    if (K.legs === 'run') {
      // the flight frame of the run cycle, with this key's arms when it has any
      runPose(P, 0, ws, os, back, id, runC().dashPhase);
      P.run = null; P.runPhi = runC().dashPhase; P.legRun = true;
    } else P.legPose = K.legs || 'plant';
    const sy = K.sy || 1;
    P.sy = sy * (1 - 0.1 * (K.lean || 0)); P.sx = 1 + (1 - sy) * 0.55;
    P.by = K.by || 0; P.tilt = (K.tilt || 0) * (back ? 1 : -1);
    P.headDrop = (back ? 1 : 0.5) * 6 * (K.lean || 0);
    P.mouth = ULT_MOUTH[K.mouth] || K.mouth || 'grit';
    P.eyes = K.eyes === 'glow' ? 'shut' : K.eyes || 'open';
    P.glowEyes = K.eyes === 'glow';
    if (K.wind) P.wind = K.wind;
    P.flare = K.wings ? 1 : K.legs === 'lunge' ? 0.6 : 0.2;
    P.ph = 0.3 + k * 0.17;
    P.ultAura = !!K.aura;
    const arm = (side, A, prop) => A ? Object.assign({ side, prop }, A, { fwd: !!A.fwd && back }) : null;
    const wa = arm(ws, K.w, true), oa = arm(os, K.o, false);
    if (wa || oa || !P.arms) P.arms = [wa || { side: ws, a: 0.5, e: 0.6, prop: true }, oa || { side: os, a: 0.5, e: -0.9 }];
    else P.arms = [Object.assign({}, P.arms[0], { prop: true }), P.arms[1]];
    P.duelProp = false;
  }
  function toonPose(id, anim, k, view, opt) {
    const back = view !== 'front';
    const onFootPose = !!(opt && opt.onFoot), guardPose = !!(opt && opt.guard);
    const ws = back ? 1 : -1, os = -ws;   // the weapon hand is the character's right hand
    const P = { by: 0, sx: 1, sy: 1, tilt: 0, ph: 0, eyes: 'open', mouth: 'smile', legs: 0, look: 0, slung: false, aura: 0, ghost: false };
    const rein = (side, j) => ({ side, a: 0.34, e: -0.25 + j, len: back ? 1 : 0.78, fwd: true });
    const vol = (sy) => { P.sy = sy; P.sx = 1 + (1 - sy) * 0.55; };
    switch (anim) {
      case 'ride': default: {
        const ph = k / 8, s = Math.sin(ph * TAU);
        P.ph = ph; P.by = -Math.abs(s) * 1.4; vol(1 + s * 0.03); P.slung = true;
        P.arms = [rein(ws, 0.06 * s), rein(os, -0.06 * s)];
        break;
      }
      case 'attack': {
        const A = [
          { a: 2.45, e: 0.75, len: 1, sy: 0.92 },                 // wind-up behind the head (anticipation −8%)
          { a: 2.95, e: 0.35, len: 1, sy: 0.95 },
          { a: 2.8, e: 0.05, len: 0.6, sy: 1.10 },                // release, thrown away from the camera (+10%)
          { a: 0.75, e: 0.3, len: 0.72, sy: 1.03, fwd: true }      // follow-through
        ][k] || { a: 0.75, e: 0.3, len: 0.72, sy: 1, fwd: true };
        P.ph = k / 4; vol(A.sy); P.mouth = k >= 2 ? 'open' : 'grit';
        P.arms = [{ side: ws, a: A.a, e: A.e, len: A.len, fwd: !!A.fwd, prop: true }, rein(os, 0)];
        if (k === 2) P.by = -2;
        break;
      }
      case 'ability': {
        const sw = Math.sin(k * 1.7) * 0.12;
        P.ph = k / 4; vol(k === 0 ? 0.92 : 1.06); P.by = k === 0 ? 0 : -2; P.aura = 1; P.mouth = 'open';
        P.arms = [{ side: ws, a: 2.62 + sw, e: 0.25, len: 1, prop: true }, { side: os, a: 2.62 - sw, e: 0.25, len: 1 }];
        break;
      }
      case 'hurt': {
        vol(k === 0 ? 0.85 : 0.94); P.tilt = k === 0 ? -0.14 : -0.06; P.eyes = 'shut'; P.mouth = 'o'; P.slung = true;
        P.arms = [{ side: ws, a: k === 0 ? 1.35 : 0.85, e: 0.6, len: 1 }, { side: os, a: k === 0 ? 1.2 : 0.8, e: 0.5, len: 1 }];
        break;
      }
      case 'killed': {
        P.tilt = [0.16, 0.5, 0.95][k] || 0.95; P.eyes = 'x'; P.mouth = 'o'; vol(k === 2 ? 0.94 : 1);
        P.arms = [{ side: ws, a: 2.3, e: 0.4, len: 1 }, { side: os, a: 2.0, e: 0.5, len: 1 }];
        break;
      }
      case 'freed': {
        const F = [
          { sy: 0.88, by: 0, aw: 0.55, ao: 0.55 }, { sy: 1.08, by: -7, aw: 2.75, ao: 2.75 }, { sy: 1.05, by: -10, aw: 2.95, ao: 2.95 },
          { sy: 0.9, by: 0, aw: 2.4, ao: 2.4 }, { sy: 1, by: 0, aw: 2.85, ao: 0.9 }
        ][k] || { sy: 1, by: 0, aw: 2.85, ao: 0.9 };
        vol(F.sy); P.by = F.by; P.eyes = 'happy'; P.mouth = 'open';
        P.arms = [{ side: ws, a: F.aw, e: 0.2, len: 1 }, k === 4 ? { side: os, a: 0.95, e: -1.9, len: 1 } : { side: os, a: F.ao, e: 0.2, len: 1 }];
        break;
      }
      case 'betray': {
        P.eyes = k === 0 ? 'open' : 'sly'; P.mouth = k === 0 ? 'smile' : 'grin';
        const reach = { side: -1, a: 1.5, e: 0.05, len: 1 };
        const wSide = 1;
        if (k === 0) P.arms = [{ side: -1, a: 0.28, e: 0.1 }, { side: 1, a: 0.28, e: 0.1 }];
        else if (k === 1) P.arms = [reach, { side: wSide, a: 0.3, e: 0.2 }];
        else if (k === 2) P.arms = [reach, { side: wSide, a: 2.3, e: 0.3, prop: true }];
        else P.arms = [{ side: -1, a: 0.95, e: -1.9 }, { side: 1, a: 0.95, e: -1.9 }];
        break;
      }
      case 'shade': {
        if (onFootPose) { runPose(P, k & ~1, ws, os, back, id); P.shade = true; break; }   // DUEL §1.1: the run cycle, feet faded
        const ph = k / 8, s = Math.sin(ph * TAU);
        P.ph = ph; P.by = s * 1.5 - 4; P.ghost = true; P.eyes = 'open';
        P.arms = [{ side: ws, a: 0.5 + s * 0.12, e: 0.25 }, { side: os, a: 0.5 - s * 0.12, e: 0.25 }];
        break;
      }
      // ---- DUEL §1.2: on foot ----
      case 'run':
        runPose(P, k, ws, os, back, id);
        // BOSSES2 PA: up = a throw at a flyer (the throwing arm 35 degrees higher, the head back); armed = a boss on foot keeps his weapon out
        if (opt && opt.up) { P.slung = false; P.headDrop = -2.4; P.lean = 0; P.sy *= 1.03; P.mouth = 'open'; P.arms = [{ side: ws, a: 2.36, e: 0.3, prop: true }, P.arms[1]]; }
        else if (opt && opt.armed) { P.slung = false; const j = Math.sin(k / RUN_N * TAU) * 0.12; P.arms = [{ side: ws, a: 0.95 + j, e: 1.15, prop: true }, P.arms[1]]; }
        break;
      case 'ult': ultPose(P, id, k, ws, os, back); break;
      case 'strike': {
        const step = clamp(Math.floor(k / 2) + 1, 1, 4), f = k % 2;
        const S = (step === 4 && FINISH[id] ? FINISH[id] : STRIKE[step])[f];
        vol(S.sy || 1); P.tilt = S.tilt || 0; P.by = S.by || 0; P.legPose = S.legs || (f ? 'plant' : 'crouch');
        P.mouth = f ? 'open' : 'grit'; P.ph = 0.15 + f * 0.4; P.flare = f ? 0.6 : 0;
        P.arms = [Object.assign({ side: ws, prop: true }, S.w), Object.assign({ side: os }, S.o || { a: 0.5, e: -1.3 })];
        P.duelProp = true;
        break;
      }
      case 'cast': {
        if (k === 0) { vol(1.04); P.arms = [{ side: ws, a: 1.75, e: 0.1, len: 0.66, fwd: true, prop: true }, { side: os, a: 0.55, e: -0.7 }]; P.legPose = 'plant'; }
        else { vol(0.96); P.by = 0.5; P.arms = [{ side: ws, a: 1.5, e: 0.75, len: 0.82, prop: true }, { side: os, a: 0.6, e: -0.9 }]; P.legPose = 'crouch'; }
        P.mouth = 'grit'; P.ph = 0.2 + k * 0.3; P.duelProp = true;
        break;
      }
      case 'dash': {
        if (k === 0) { vol(0.88); P.tilt = 0.26; P.by = 1; P.legPose = 'lunge'; P.arms = [{ side: ws, a: -0.35, e: -0.7, prop: true }, { side: os, a: 0.95, e: 0.45 }]; P.flare = 1; }   // a sidestep lean that fits the 80 u box without shrinking
        else { vol(0.84); P.by = 3; P.legPose = 'crouch'; P.arms = [{ side: ws, a: 1.3, e: 0.6, prop: true }, { side: os, a: 1.3, e: 0.6 }]; P.flare = 0.5; }
        P.mouth = 'grit'; P.ph = 0.5;
        break;
      }
      case 'jump': {   // PLAYTEST2 I13.5: crouch push, take-off stretch, tuck, legs reaching down. Core adds the height.
        P.legPose = ['crouch', 'stretch', 'airtuck', 'reach'][k] || 'reach'; P.jump = true; P.slung = true; P.ph = [0.1, 0.35, 0.6, 0.85][k] || 0.85;
        if (k === 0) { vol(0.86); P.by = 4; P.headDrop = back ? 3 : 1; P.mouth = 'grit'; P.arms = [{ side: ws, a: -0.25, e: -0.6 }, { side: os, a: -0.25, e: -0.6 }]; }
        else if (k === 1) { vol(1.08); P.by = -2; P.mouth = 'open'; P.flare = -0.35; P.arms = [{ side: ws, a: 2.75, e: 0.15 }, { side: os, a: 2.6, e: 0.25 }]; }
        else if (k === 2) { vol(0.94); P.by = -3; P.headDrop = back ? 2 : 0; P.mouth = 'smile'; P.flare = 0.5; P.arms = [{ side: ws, a: 1.75, e: 0.75 }, { side: os, a: 1.65, e: 0.8 }]; }
        else { vol(1.03); P.mouth = 'grit'; P.flare = 1; P.arms = [{ side: ws, a: 1.95, e: 0.35 }, { side: os, a: 1.85, e: 0.4 }]; }
        break;
      }
      // BOSSES2 PA, A7 / A9: on one knee, the weapon's tip on the road; half up, the free hand reaching
      case 'kneel': {
        P.legPose = 'kneel'; P.by = k ? 6 : 13; vol(k ? 1.02 : 0.96); P.headDrop = k ? 0 : back ? 4 : 2; P.mouth = k ? 'smile' : 'line'; P.eyes = k ? 'open' : 'shut'; P.ph = 0.2;
        P.arms = [{ side: ws, a: 0.5, e: -0.35, prop: true }, k ? { side: os, a: 1.9, e: 0.35 } : { side: os, a: 0.35, e: -1.1 }];
        break;
      }
      case 'offer': {
        P.legPose = 'plant'; P.ph = 0.25;
        if (k < 2) { vol(1); P.tilt = k ? 0.05 : 0; P.mouth = 'smile'; P.arms = [{ side: ws, a: 0.22, e: 0.12 }, { side: os, a: k ? 1.02 : 1.2, e: k ? 0.05 : 0.15, len: 1.06 }]; }
        else { vol(1.04); P.tilt = -0.07; P.legPose = 'wide'; P.eyes = 'sly'; P.mouth = 'grin'; P.arms = [{ side: ws, a: 2.1, e: 0.55, prop: true }, { side: os, a: 0.5, e: -1.7 }]; P.flare = 0.5; }
        break;
      }
      case 'knock': {
        vol(k === 0 ? 1.04 : 0.98); P.tilt = k === 0 ? -0.12 : -0.05; P.by = k === 0 ? -2 : -1; P.legPose = 'lift';
        P.arms = [{ side: ws, a: k === 0 ? 2.5 : 1.9, e: 0.4 }, { side: os, a: k === 0 ? 2.4 : 1.8, e: 0.5 }];
        P.eyes = 'shut'; P.mouth = 'o'; P.slung = true; P.ph = 0.7;
        break;
      }
      case 'pose': {
        if (guardPose) {
          vol(0.92); P.by = 3; P.legPose = 'crouch'; P.mouth = 'grit';
          P.arms = [{ side: ws, a: -0.25, e: -1.3, prop: true, across: true }, { side: os, a: 0.35, e: -1.4 }];
        } else if (k === 0) {
          vol(0.96); P.by = -2; P.legPose = 'tuck'; P.mouth = 'grit';
          P.arms = [{ side: ws, a: 2.75, e: 0.15, prop: true }, { side: os, a: 2.0, e: 0.45 }];
        } else {
          vol(1.06); P.legPose = 'plant'; P.mouth = 'open'; P.eyes = 'happy'; P.flare = 1;
          P.arms = [{ side: ws, a: 3.0, e: 0.02, prop: true }, { side: os, a: 2.35, e: 0.7 }];
        }
        P.ph = 0.35; P.duelProp = true;
        break;
      }
    }
    if (onFootPose && !P.legPose && !P.run && anim !== 'killed') P.legPose = 'plant';
    // the kit stays slung on the back unless the hand holds it
    if (!P.slung && !(P.arms || []).some((A) => A.prop) && anim !== 'shade') P.slung = true;
    if (id === 'alkaios' && P.slung) P.slungClub = true;
    return P;
  }
  // a point through the figure's own transform (for the eye glows)
  function tPt(D, P, x, y) {
    const h = D ? D.h : 1;
    const x1 = x * h * (P.sx || 1), y1 = y * h * (P.sy || 1), a = P.tilt || 0;
    const ca = Math.cos(a), sa = Math.sin(a);
    const F = P.fit || { s: 1, dx: 0 };
    return [(x1 * ca - y1 * sa + (P.bx || 0)) * F.s + F.dx, (x1 * sa + y1 * ca + (P.by || 0)) * F.s + (F.dy || 0)];
  }

  // ---- figure parts ----------------------------------------------------------------------------
  function armGeo(A, bw) {
    const side = A.side, sx = side * 11.2 * bw, sy = -46.5;
    if (A.rel) {
      // PLAYTEST1 §4.1: a run arm given as projected elbow and hand points relative to the shoulder
      const ex = sx + A.ex, ey = sy + A.ey, hx = sx + A.hx, hy = sy + A.hy;
      return { sx, sy, ex, ey, hx, hy, ang: Math.atan2(hy - ey, hx - ex) };
    }
    const L = A.len == null ? 1 : A.len;
    const l1 = 12 * L, l2 = 11 * L, a1 = A.a, a2 = A.a + (A.e || 0);
    const ex = sx + side * Math.sin(a1) * l1, ey = sy + Math.cos(a1) * l1;
    const hx = ex + side * Math.sin(a2) * l2, hy = ey + Math.cos(a2) * l2;
    return { sx, sy, ex, ey, hx, hy, ang: Math.atan2(hy - ey, hx - ex) };
  }
  function toonArm(c, D, A, bw, front, P) {
    const g = armGeo(A, bw);
    const w = 5.8 * Math.sqrt(bw);
    if (A.prop) {
      const pk = P && P.propK ? P.propK : 1;
      if (pk !== 1) { c.save(); c.translate(g.hx, g.hy); c.scale(pk, pk); c.translate(-g.hx, -g.hy); }
      toonProp(c, D, g, front, P);
      if (pk !== 1) c.restore();
    }
    tLimb(c, [g.sx, g.sy, g.ex, g.ey, g.hx, g.hy], w, D.skin);
    if (A.prop && P && P.propTint && !TV.far && GOD_PROPS.indexOf(P && P.duelProp && D.duelProp ? D.duelProp : D.prop) >= 0) {
      // GODS §2: a god's relic also binds a cuff in its tint round the weapon wrist, with the relic's charm on it (the
      // slim new weapons are often half hidden behind the body, so the relic must read on the arm as well)
      const cx = lerp(g.ex, g.hx, 0.62), cy = lerp(g.ey, g.hy, 0.62), ca = Math.atan2(g.hy - g.ey, g.hx - g.ex);
      c.save(); c.translate(cx, cy); c.rotate(ca);
      toon(c, (cc) => cc.rect(-2.6, -w * 0.62, 5.2, w * 1.24), P.propTint, { sh: 0, lw: 1.2 });
      c.restore();
      if (P.decal) drawDecal(c, P.decal, cx, cy, 3);
    }
    if (D.bands && !TV.far) {
      // Medusa's gold armbands, on the upper arm
      const bx = lerp(g.sx, g.ex, 0.62), by = lerp(g.sy, g.ey, 0.62), ba = Math.atan2(g.ey - g.sy, g.ex - g.sx);
      toon(c, (cc) => ell(cc, bx, by, 1.5, w * 0.58, ba), D.bands, { sh: 0, lw: 1 });
    }
    toon(c, (cc) => circ(cc, g.sx, g.sy + 0.6, w * 0.8), typeof D.cuirass === 'string' ? D.cuirass : D.cuirass ? D.cloth2 : D.cloth, { sh: 1.4 });
    toon(c, (cc) => circ(cc, g.hx, g.hy, w * 0.64), D.skin, { sh: 1 });
  }
  // DUEL §1.2: on-foot legs. Returns [hx, hy, kx, ky, fx, fy, sole, over] per leg; `over` legs (a heel kicked up
  // toward the camera, a kick) are drawn after the torso so they show over the skirt. gY is the ground in body units.
  function legGeo(P, side, bw, gY, back) {
    const hx = side * 4.6 * bw, hy = -25;
    const by = (P.by || 0);
    const plant = () => [hx, hy, side * 5.2 * bw, -12.6 + gY * 0.5, side * 5.6 * bw, gY - 2.6, 0, false];
    if (P.run != null || P.legRun) return runLegGeo(P, side, bw, gY, back);
    if (P.legPose === 'wide') return [hx, hy, side * 8.2 * bw, -13 + gY * 0.5, side * 9.4 * bw, gY - 2.6, 0, false];
    switch (P.legPose) {
      case 'crouch': return [hx, hy, side * 10.5 * bw, -12 + gY * 0.6, side * 11.5 * bw, gY - 2.6, 0, false];
      case 'lunge': return side > 0 ? [hx, hy, 12 * bw, -13 + gY * 0.5, 16.5 * bw, gY - 2.6, 0, false] : [hx, hy, -8.5 * bw, -14 + gY * 0.5, -9.5 * bw, gY - 2.6, 0, false];
      // PLAYTEST2 I13.5, in the air (no planted foot): legs trailing straight down with pointed toes, both knees up and out
      // with the soles toward the camera, and the legs reaching for the ground
      case 'stretch': return [hx, hy, side * 4.6 * bw, -13, side * (side > 0 ? 4.2 : 5.4) * bw, side > 0 ? -1.4 : -4.6, 0.45, false];
      case 'airtuck': return [hx, hy, side * 12.6 * bw, -25.5, side * 9.4 * bw, -15.5, back ? 0.8 : 0.3, true];
      case 'reach': return [hx, hy, side * 8.6 * bw, -15.5, side * 11 * bw, side > 0 ? -3 : -5.2, 0, false];
      // PLAYTEST3: Ares: one knee down on the road, a knee raised for the stomp
      case 'kneel': return side > 0 ? [hx, hy, 11 * bw, -24 + gY, 10.5 * bw, gY - 2.6, 0, false] : [hx, hy, -9 * bw, gY - 4, -3 * bw, gY - 3.4, 0.3, false];
      case 'lift2': return side > 0 ? [hx, hy, 11 * bw, -28, 9.5 * bw, -15, 0.3, true] : plant();
      case 'tuck': return [hx, hy, side * 9 * bw, -17, side * 6.5 * bw, -9.5, 0.7, back];
      case 'kick': return side > 0 ? [hx, hy, 15 * bw, -25, 27 * bw, -28, 1, true] : plant();
      case 'lift': return side > 0 ? [hx, hy, 7.4 * bw, -15.5 + gY * 0.4, 8 * bw, gY - 9, 0, false] : plant();
      case 'plant': return plant();
      default: { void by; return null; }
    }
  }
  function drawToonLeg(c, D, L, side, w, back, P, shinOnly) {
    if (D.wings) {
      // Hermes' winged sandals: a little wing at each heel, flapping with the stride
      const beat = 0.5 + (P && P.run != null ? 0.25 : 0.5) * Math.sin(((P && P.ph) || 0) * TAU * (P && P.run != null ? 1 : 2) + side);   // PLAYTEST1: once a stride on the 16-frame run
      toon(c, (cc) => wingPath(cc, L[4] + side * 2.4, L[5] - 1.8, side, 0.7, beat), '#FFFFFF', { sh: 0, lw: 1 });
    }
    if (shinOnly) tLimb(c, [L[2], L[3], L[4], L[5]], w, D.skin);
    else tLimb(c, [L[0], L[1], L[2], L[3], L[4], L[5]], w, D.skin);
    if (D.heel && side === (back ? -1 : 1) && !TV.far) {
      // Achilles' left heel: a white bandage round the ankle (the one place the Styx did not touch)
      const ax = lerp(L[2], L[4], 0.72), ay = lerp(L[3], L[5], 0.72), a = Math.atan2(L[5] - L[3], L[4] - L[2]);
      toon(c, (cc) => ell(cc, ax, ay, 2.4, w * 0.62, a), '#FFFFFF', { sh: 0, lw: 1.1 });
    }
    const fsc = L[8] || 1;
    if (L[6] > 0.5) {
      // the sole toward the camera: a taller boot ellipse with a darker tread
      toon(c, (cc) => ell(cc, L[4] + side * 0.4, L[5] + 0.4, w * 0.66 * fsc, w * 0.62 * fsc, 0), D.boot, { sh: 1 });
      if (!TV.far) toon(c, (cc) => ell(cc, L[4] + side * 0.4, L[5] + 1.2, w * 0.42 * fsc, w * 0.34 * fsc, 0), celOf(tc(D.boot)), { sh: 0, lw: 0, raw: true });
    } else if (L[6] > 0.2) {
      // the heel lifting: the boot tips up, a sliver of sole showing
      toon(c, (cc) => ell(cc, L[4] + side * 0.6, L[5] + 0.5, w * 0.7 * fsc, w * (0.46 + L[6] * 0.3) * fsc, 0), D.boot, { sh: 0 });
    } else toon(c, (cc) => ell(cc, L[4] + side * 0.8, L[5] + 0.6, w * 0.74 * fsc, w * 0.46 * fsc, 0), D.boot, { sh: 1 });
  }
  function toonLegs(c, D, P, bw, layer, back) {
    const w = 6.2 * Math.sqrt(bw);
    const onFoot = P.run != null || !!P.legPose || !!P.legRun;
    if (onFoot) {
      const gY = -(P.by || 0) / ((D.h || 1) * (P.sy || 1));
      for (const side of [-1, 1]) {
        const L = legGeo(P, side, bw, gY, back);
        if (!L) continue;
        if (L.length > 9 && L[7]) {
          // PLAYTEST1 §4.1: a run leg whose heel kicks toward the camera: the thigh stays under the skirt, the shin and
          // the sole are drawn over it
          if (layer === 'over') drawToonLeg(c, D, L, side, w, back, P, true);
          else tLimb(c, [L[0], L[1], L[2], L[3]], w, D.skin);
          continue;
        }
        if ((layer === 'over') !== !!L[7]) continue;
        drawToonLeg(c, D, L, side, w, back, P);
      }
      return;
    }
    if (layer === 'over') return;
    for (const side of [-1, 1]) {
      const hx = side * 4.6 * bw;
      let pts, fx, fy;
      if (P.seated) { fx = side * 15 * bw; fy = -8; pts = [hx, -25, side * 13.5 * bw, -21, fx, fy]; }
      else { fx = side * (5.6 + P.legs * 6) * bw; fy = -2.6; pts = [hx, -25, side * (5.2 + P.legs * 3) * bw, -13, fx, fy]; }
      tLimb(c, pts, w, D.skin);
      toon(c, (cc) => ell(cc, fx + side * 0.8, fy + 0.6, w * 0.74, w * 0.46, 0), D.boot, { sh: 1 });
    }
  }
  function torsoPath(bw, hem, hw) {
    const s = 11.4 * bw, w = 8.4 * bw;
    return (cc) => {
      cc.moveTo(-s + 4, -50.6);
      cc.quadraticCurveTo(-s - 1.6, -50.2, -s - 0.4, -44);
      cc.lineTo(-w, -33.5);
      cc.quadraticCurveTo(-w - 1, -30, -hw, hem);
      cc.quadraticCurveTo(0, hem + 3.6, hw, hem);
      cc.quadraticCurveTo(w + 1, -30, w, -33.5);
      cc.lineTo(s + 0.4, -44);
      cc.quadraticCurveTo(s + 1.6, -50.2, s - 4, -50.6);
      cc.closePath();
    };
  }
  function toonTorso(c, D, P, bw, front) {
    const dress = D.dress && !P.seated;
    const hem = P.ghost ? -24 : dress ? -4 : -15, hw = (dress ? 15.5 : 13) * bw;
    // GODS §1.7: a coloured cuirass (`cuirass: '#hex'`) is the torso itself, and the skirt is then `cloth`
    const armour = typeof D.cuirass === 'string';
    const top = armour ? D.cuirass : D.cloth, skirt = armour ? D.cloth : D.cloth2;
    toon(c, torsoPath(bw, hem, hw), top, { sh: 3, hl: [-5 * bw, -44, 3.2, 2] });
    // the skirt below the belt in the second colour
    const w = 8.4 * bw;
    toon(c, (cc) => {
      cc.moveTo(-w - 0.3, -32); cc.quadraticCurveTo(-w - 1, -29.5, -hw, hem);
      cc.quadraticCurveTo(0, hem + 3.6, hw, hem); cc.quadraticCurveTo(w + 1, -29.5, w + 0.3, -32); cc.closePath();
    }, skirt, { sh: 2.4 });
    if (D.hem && !P.ghost) {
      // a trimmed hem: Poseidon's wave line, Hades' ember border
      if (TV.far) tInkLine(c, (cc) => { cc.moveTo(-hw * 0.96, hem - 2); cc.quadraticCurveTo(0, hem + 1.6, hw * 0.96, hem - 2); }, D.hem, 2);
      else tLine(c, (cc) => {
        const n = 5, x0 = -hw * 0.9, st = hw * 1.8 / n, yAt = (x) => hem - 2.4 + 1.8 * (1 - (x / hw) * (x / hw));
        cc.moveTo(x0, yAt(x0));
        for (let i = 0; i < n; i++) { const xa = x0 + i * st; cc.quadraticCurveTo(xa + st / 2, yAt(xa + st / 2) - 3, xa + st, yAt(xa + st)); }
      }, D.hem, 1.8);
    }
    if (!TV.far) {
      // skirt pleats
      tLine(c, (cc) => { for (const x of [-0.45, 0, 0.45]) { cc.moveTo(x * w, -30); cc.lineTo(x * hw * 1.05, hem + 1.5); } }, celOf(tc(skirt)), 1.2, true);
      if (D.cuirass) {
        // bronze muscle cuirass: pecs in front, the spine groove behind
        if (front) tLine(c, (cc) => { cc.moveTo(-8 * bw, -43); cc.quadraticCurveTo(-4, -39.5, 0, -42.5); cc.quadraticCurveTo(4, -39.5, 8 * bw, -43); cc.moveTo(0, -42); cc.lineTo(0, -35); }, TINK, 1.3, true);
        else tLine(c, (cc) => { cc.moveTo(0, -49); cc.lineTo(0, -35); cc.moveTo(-6 * bw, -46); cc.quadraticCurveTo(-3, -42, -2, -38); cc.moveTo(6 * bw, -46); cc.quadraticCurveTo(3, -42, 2, -38); }, TINK, 1.2, true);
      }
    }
    toon(c, (cc) => { if (cc.roundRect) cc.roundRect(-w - 0.8, -35, 2 * w + 1.6, 4.2, 1.6); else cc.rect(-w - 0.8, -35, 2 * w + 1.6, 4.2); }, D.belt, { sh: 1, lw: 1.6 });
    if (front && !D.cuirass) toon(c, (cc) => { cc.moveTo(-3.6, -50.4); cc.lineTo(3.6, -50.4); cc.lineTo(0, -45.6); cc.closePath(); }, D.skin, { sh: 0, lw: 1.3 });
    if (P.ghost) {
      // a wisp instead of legs
      const s = Math.sin((P.ph || 0) * TAU) * 4;
      toon(c, (cc) => { cc.moveTo(-hw + 1, hem); cc.quadraticCurveTo(-8, -10, s - 2, -2); cc.quadraticCurveTo(s + 1, 2, s + 3, -3); cc.quadraticCurveTo(9, -12, hw - 1, hem); cc.closePath(); }, D.cloth2, { sh: 1.6 });
    }
  }
  function toonFace(c, D, P) {
    const ey = -60.4, ex = 4.3;
    const em = P.eyes;
    const thr = TV.thrall;
    if (thr) {
      for (const sd of [-1, 1]) toon(c, (cc) => ell(cc, sd * ex, ey, 3.1, 3.4, 0), '#5CF2D6', { sh: 0, lw: 1.3, raw: true });
    } else if (em === 'shut' || em === 'x' || em === 'happy') {
      tLine(c, (cc) => {
        for (const sd of [-1, 1]) {
          const x = sd * ex;
          if (em === 'shut') { cc.moveTo(x - sd * 2.6, ey - 2.2); cc.lineTo(x + sd * 1.6, ey); cc.lineTo(x - sd * 2.6, ey + 2.2); }
          else if (em === 'x') { cc.moveTo(x - 2.2, ey - 2.2); cc.lineTo(x + 2.2, ey + 2.2); cc.moveTo(x + 2.2, ey - 2.2); cc.lineTo(x - 2.2, ey + 2.2); }
          else { cc.moveTo(x - 2.8, ey + 1); cc.quadraticCurveTo(x, ey - 3.4, x + 2.8, ey + 1); }
        }
      }, TINK, 1.6, true);
    } else {
      for (const sd of [-1, 1]) {
        const x = sd * ex;
        toon(c, (cc) => ell(cc, x, ey, 3.1, 3.9, 0), '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
        c.fillStyle = tc(D.eye || '#2A1A10');
        c.beginPath(); ell(c, x + 0.5 + (P.look || 0), ey + 0.7, 1.95, 2.3, 0); c.fill();
        c.fillStyle = TINK; c.beginPath(); circ(c, x + 0.6 + (P.look || 0), ey + 0.9, 1.05); c.fill();
        if (!TV.far) { c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x - 0.2 + (P.look || 0), ey - 0.4, 0.62); c.fill(); }
        if (em === 'sly') toon(c, (cc) => { cc.moveTo(x - 3.4, ey - 4.2); cc.lineTo(x + 3.4, ey - 4.2); cc.lineTo(x + 3.4, ey - 0.3); cc.lineTo(x - 3.4, ey - 0.3); cc.closePath(); }, D.skin, { sh: 0, lw: 0 });
        if (em === 'sly') tLine(c, (cc) => { cc.moveTo(x - 3.2, ey - 0.3); cc.lineTo(x + 3.2, ey - 0.3); }, TINK, 1.3, true);
      }
    }
    // brows, nose
    tLine(c, (cc) => {
      const ang = P.mouth === 'grit' || em === 'sly' ? 0.9 : 0;
      for (const sd of [-1, 1]) { cc.moveTo(sd * 6.6, -65.4 - ang * 0.6); cc.lineTo(sd * 2.4, -65.6 + ang); }
      cc.moveTo(0.2, -58.6); cc.quadraticCurveTo(1.6, -57, 0.2, -56.4);
    }, TINK, 1.15, true);
    if (D.blush && !TV.far && !thr) { c.fillStyle = 'rgba(255,110,130,0.35)'; c.beginPath(); ell(c, -6.8, -56.4, 2, 1.2, 0); ell(c, 6.8, -56.4, 2, 1.2, 0); c.fill(); }
    const m = P.mouth;
    if (m === 'open' || m === 'o') {
      toon(c, (cc) => ell(cc, 0, -53.4, m === 'o' ? 1.7 : 2.8, m === 'o' ? 1.9 : 2.2, 0), '#8A1E2E', { sh: 0, lw: 1.2 });
    } else if (m === 'grin' || m === 'grit') {
      toon(c, (cc) => { cc.moveTo(-3.4, -54.6); cc.quadraticCurveTo(0, -53.6, 3.4, -54.6); cc.quadraticCurveTo(0, -50.8, -3.4, -54.6); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.2, raw: true });
    } else {
      tLine(c, (cc) => { cc.moveTo(-2.8, -54.4); cc.quadraticCurveTo(0, -52.2, 2.8, -54.4); }, TINK, 1.3, true);
    }
  }
  // hair masses shared by several keys
  function hairCapFront(c, D, part) {
    toon(c, (cc) => {
      cc.moveTo(-11.4, -58.5);
      cc.quadraticCurveTo(-12.8, -73.8, 0, -73.4);
      cc.quadraticCurveTo(12.8, -73.8, 11.4, -58.5);
      if (part) {
        cc.quadraticCurveTo(9, -66.5, 0.6, -67.8); cc.lineTo(-0.6, -67.8); cc.quadraticCurveTo(-9, -66.5, -11.4, -58.5);
      } else {
        cc.quadraticCurveTo(9.4, -65.6, 6, -64.8); cc.quadraticCurveTo(3, -68, -0.4, -65.4);
        cc.quadraticCurveTo(-4, -68.4, -7, -64.6); cc.quadraticCurveTo(-10, -64.8, -11.4, -58.5);
      }
      cc.closePath();
    }, D.hair, { sh: 1.8, hl: [-4.5, -70, 3, 1.3, -0.3] });
  }
  function hairBack(c, D) {
    toon(c, (cc) => { cc.moveTo(-11.8, -57); cc.quadraticCurveTo(-13.4, -74.4, 0, -74); cc.quadraticCurveTo(13.4, -74.4, 11.8, -57); cc.quadraticCurveTo(10, -51.4, 0, -51); cc.quadraticCurveTo(-10, -51.4, -11.8, -57); cc.closePath(); }, D.hair, { sh: 2.4, hl: [-5, -69, 3.4, 1.8, -0.4] });
  }
  function toonStar(c, x, y, r, col) { toon(c, (cc) => star(cc, x, y, r, r * 0.45, 5), col, { sh: 0, lw: 1.1 }); }
  function flowerPetals(cc, x, y, r) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - Math.PI / 2; circ(cc, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.95); } }
  function flower(c, x, y, r, col) {
    toon(c, (cc) => flowerPetals(cc, x, y, r), col, { sh: 0, lw: 1 });
    toon(c, (cc) => circ(cc, x, y, r * 0.65), '#FFD23F', { sh: 0, lw: 0.9 });
  }
  // a face close-up's flower crown: the same flowers, filled one by one and inked in one stroke (each stroke has a
  // fixed raster cost at close-up scale)
  function flowersInkOnce(c, FL, r) {
    for (const [x, y, col] of FL) { c.beginPath(); flowerPetals(c, x, y, r); c.fillStyle = tc(col); c.fill(); }
    c.beginPath(); for (const [x, y] of FL) circ(c, x, y, r * 0.65); c.fillStyle = tc('#FFD23F'); c.fill();
    c.beginPath(); for (const [x, y] of FL) { flowerPetals(c, x, y, r); circ(c, x, y, r * 0.65); }
    c.strokeStyle = tink(); c.lineWidth = TLW * 0.95 * TLWK; c.stroke();
  }
  // the head key, in three layers: 'back' (front view: behind the body; back view: over the back),
  // 'over' (on the head) and 'hair' (the hair mass before the head gear)
  // ---- GODS §1.7: the Olympians' head keys, held props and slung kit ----------------------------------------------
  const OGOLD = '#E8B23A', OBRONZE = '#C79B3B';
  // a lightning bolt as a zig-zag ribbon that tapers to a point: from (x, y) along angle a, length L, half width w
  const BOLT_Q = [[0, 0, 1], [0.38, 0.5, 0.8], [0.6, -0.5, 0.62], [1, 0, 0]];
  function boltPath(cc, x, y, a, L, w) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const T = (u, v) => [x + ca * u - sa * v, y + sa * u + ca * v];
    const pts = [];
    for (const q of BOLT_Q) pts.push(T(q[0] * L, q[1] * w * 1.4 - q[2] * w));
    for (let i = BOLT_Q.length - 2; i >= 0; i--) { const q = BOLT_Q[i]; pts.push(T(q[0] * L, q[1] * w * 1.4 + q[2] * w)); }
    cc.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) cc.lineTo(pts[i][0], pts[i][1]);
    cc.closePath();
  }
  function drawBolt(c, x, y, a, L, w, tint) {
    toon(c, (cc) => boltPath(cc, x, y, a, L, w), tint || '#FFD23F', { sh: 0, lw: 1.4 });
    if (!TV.far && !TV.cu) tLine(c, (cc) => { const ca = Math.cos(a), sa = Math.sin(a); cc.moveTo(x + ca * L * 0.12, y + sa * L * 0.12); cc.lineTo(x + ca * L * 0.38 - sa * w * 0.7, y + sa * L * 0.38 + ca * w * 0.7); cc.lineTo(x + ca * L * 0.6 + sa * w * 0.7, y + sa * L * 0.6 - ca * w * 0.7); cc.lineTo(x + ca * L * 0.86, y + sa * L * 0.86); }, '#FFF6C0', w * 0.3, true);
  }
  // a long polearm from (x, y) along angle a: shaft length L, then its head ('trident' | 'bident' | 'spear')
  function drawPole(c, x, y, a, L, head, tint) {
    c.save(); c.translate(x, y); c.rotate(a);
    const shaft = head === 'bident' ? '#4A3E36' : '#8A5A2A';
    tInkLine(c, (cc) => { cc.moveTo(0, 0); cc.lineTo(L, 0); }, tint || shaft, 2.2);   // a relic recolours the whole weapon
    const M = tint || (head === 'trident' ? OGOLD : head === 'bident' ? '#6A5A4E' : '#D8C9A0');
    if (head === 'trident') {
      toon(c, (cc) => { cc.moveTo(L - 1, -1.4); cc.lineTo(L + 2.4, -5.6); cc.lineTo(L + 2.4, 5.6); cc.lineTo(L - 1, 1.4); cc.closePath(); }, M, { sh: 0, lw: 1.2 });
      toon(c, (cc) => {
        for (const v of [-5.2, 0, 5.2]) { cc.moveTo(L + 2, v - 1.1); cc.lineTo(L + 9.5, v - 0.3); cc.lineTo(L + 12.5, v + (v ? 0 : 0)); cc.lineTo(L + 9.5, v + 0.9); cc.lineTo(L + 2, v + 1.1); cc.closePath(); }
      }, M, { sh: 0, lw: 1.2 });
    } else if (head === 'bident') {
      toon(c, (cc) => { cc.moveTo(L - 1, -1.4); cc.quadraticCurveTo(L + 3, -5, L + 3, -4.4); cc.lineTo(L + 3, 4.4); cc.quadraticCurveTo(L + 3, 5, L - 1, 1.4); cc.closePath(); }, M, { sh: 0, lw: 1.2 });
      toon(c, (cc) => { for (const v of [-3.6, 3.6]) { cc.moveTo(L + 2.4, v - 1.2); cc.lineTo(L + 11, v); cc.lineTo(L + 2.4, v + 1.2); cc.closePath(); } }, M, { sh: 0, lw: 1.2 });
      if (!TV.far) toon(c, (cc) => { circ(cc, L + 9.6, -3.6, 0.9); circ(cc, L + 9.6, 3.6, 0.9); }, '#FF8A3D', { sh: 0, lw: 0 });
    } else {
      toon(c, (cc) => { cc.moveTo(L - 0.5, -1.6); cc.quadraticCurveTo(L + 4, -3.4, L + 10, 0); cc.quadraticCurveTo(L + 4, 3.4, L - 0.5, 1.6); cc.closePath(); }, M, { sh: 0, lw: 1.2 });
    }
    c.restore();
  }
  // a round shield: kind 'aegis' | 'shield_ares' | 'shield_achilles' | 'mirror'
  function drawRoundShield(c, x, y, r, kind, tint) {
    const base = tint || (kind === 'aegis' ? '#C9A24A' : kind === 'mirror' ? '#C4D2E0' : kind === 'shield_ares' ? '#B98B3E' : OBRONZE);
    toon(c, (cc) => circ(cc, x, y, r), base, { sh: 1.8, hl: [x - r * 0.4, y - r * 0.42, r * 0.28, r * 0.16, -0.6] });
    if (TV.far) return;
    if (kind === 'shield_ares') {
      tLine(c, (cc) => circ(cc, x, y, r * 0.78), '#9E2A2A', r * 0.2);
      toon(c, (cc) => circ(cc, x, y, r * 0.24), '#8A6A2A', { sh: 0, lw: 1 });
    } else if (kind === 'shield_achilles') {
      tLine(c, (cc) => circ(cc, x, y, r * 0.74), '#2C5DA8', r * 0.18);
      toon(c, (cc) => star(cc, x, y, r * 0.42, r * 0.18, 5), '#FFE45E', { sh: 0, lw: 0.9 });
    } else if (kind === 'aegis') {
      // the gorgon on the aegis: a round face, two eyes and four little snake squiggles (cartoon, not horror)
      tLine(c, (cc) => { for (let i = 0; i < 4; i++) { const a = -Math.PI * 0.85 + i * Math.PI * 0.233; cc.moveTo(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36); cc.quadraticCurveTo(x + Math.cos(a + 0.3) * r * 0.55, y + Math.sin(a + 0.3) * r * 0.55, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); } }, '#3E8C4A', r * 0.11);
      toon(c, (cc) => circ(cc, x, y + r * 0.05, r * 0.36), '#8DBF7A', { sh: 0, lw: 0.9 });
      c.fillStyle = TINK; c.beginPath(); circ(c, x - r * 0.13, y, r * 0.07); circ(c, x + r * 0.13, y, r * 0.07); c.fill();
    } else if (kind === 'mirror') {
      tLine(c, (cc) => circ(cc, x, y, r * 0.82), '#7A8A9C', r * 0.16);
      tLine(c, (cc) => { cc.moveTo(x - r * 0.45, y + r * 0.1); cc.lineTo(x + r * 0.1, y - r * 0.45); cc.moveTo(x - r * 0.2, y + r * 0.4); cc.lineTo(x + r * 0.4, y - r * 0.2); }, '#FFFFFF', r * 0.12, true);
    }
  }
  function drawToonBowAt(c, x, y, a, col, silver) {
    c.save(); c.translate(x, y); c.rotate(a);
    if (silver) tInkLine(c, (cc) => { cc.moveTo(-1, -16); cc.quadraticCurveTo(3, -14, 6, -8); cc.quadraticCurveTo(9, 0, 6, 8); cc.quadraticCurveTo(3, 14, -1, 16); }, col, 2.2);
    else tInkLine(c, (cc) => { cc.moveTo(-2, -16); cc.quadraticCurveTo(9, 0, -2, 16); }, col, 2.4);
    tLine(c, (cc) => { cc.moveTo(silver ? -1 : -2, -16); cc.lineTo(silver ? -1 : -2, 16); }, '#F4F1EA', 0.8, true);
    c.restore();
  }
  function drawCaduceus(c, x, y, a, s, tint) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    tInkLine(c, (cc) => { cc.moveTo(-3, 0); cc.lineTo(17, 0); }, tint || '#F2C14E', 2.2);
    if (!TV.far) tLine(c, (cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(3, -4, 6, 4, 9, 0); cc.bezierCurveTo(11, -3, 13, 3, 15, 0); cc.moveTo(0, 0); cc.bezierCurveTo(3, 4, 6, -4, 9, 0); cc.bezierCurveTo(11, 3, 13, -3, 15, 0); }, '#3E8C4A', 1.1);
    toon(c, (cc) => { cc.moveTo(16, 0); cc.quadraticCurveTo(15, -6, 20, -7.5); cc.quadraticCurveTo(18.5, -3, 16, 0); cc.moveTo(16, 0); cc.quadraticCurveTo(15, 6, 20, 7.5); cc.quadraticCurveTo(18.5, 3, 16, 0); }, '#FFFFFF', { sh: 0, lw: 1 });
    toon(c, (cc) => circ(cc, 18, 0, 1.8), tint || '#F2C14E', { sh: 0, lw: 1 });
    c.restore();
  }
  function drawHarpe(c, x, y, a, tint) {
    c.save(); c.translate(x, y); c.rotate(a);
    tInkLine(c, (cc) => { cc.moveTo(-3, 0); cc.lineTo(4, 0); }, '#6A4428', 2.2);
    toon(c, (cc) => { cc.moveTo(3.5, -1.4); cc.lineTo(13, -1.6); cc.quadraticCurveTo(20, -2, 19, 5.5); cc.quadraticCurveTo(16.5, 1.6, 13, 1.6); cc.lineTo(3.5, 1.4); cc.closePath(); }, tint || '#DDE6EE', { sh: 0, lw: 1.2, hl: TV.far ? null : [10, -0.6, 3, 0.5] });
    c.restore();
  }
  function drawSword(c, x, y, a, tint) {
    c.save(); c.translate(x, y); c.rotate(a);
    tInkLine(c, (cc) => { cc.moveTo(-3, 0); cc.lineTo(3, 0); }, '#5A3418', 2.4);
    toon(c, (cc) => cc.rect(2.6, -3.6, 2.2, 7.2), tint || OGOLD, { sh: 0, lw: 1 });
    toon(c, (cc) => { cc.moveTo(4.4, -1.6); cc.quadraticCurveTo(11, -2.8, 18.5, 0); cc.quadraticCurveTo(11, 2.8, 4.4, 1.6); cc.closePath(); }, tint || '#D8DEE8', { sh: 0, lw: 1.2, hl: TV.far ? null : [11, -0.8, 3.4, 0.5] });
    c.restore();
  }
  // the Olympians' gear carried on the back while the hands are free (back view: over the cape; front: behind the body)
  function slungKit(c, D, P, front) {
    if (!(P.slung || P.ghost) || P.closeup) return;
    c.save();
    if (front) c.scale(-1, 1);
    const diag = (head, flip) => { if (flip) drawPole(c, 7, -21, Math.atan2(-60, -22), 64, head); else drawPole(c, -7, -21, Math.atan2(-60, 22), 64, head); };
    switch (D.key) {
      case 'coral_crown': diag('trident', false); break;
      case 'dark_helm': diag('bident', true); break;
      case 'owl_helm': diag('spear', false); drawRoundShield(c, 0, -37, 9.6, 'aegis'); break;
      case 'war_crest':
        toon(c, (cc) => { cc.save(); cc.translate(-11, -27); cc.rotate(0.5); cc.rect(-1.8, -2, 3.6, 15); cc.restore(); }, '#5A3418', { sh: 0, lw: 1.3 });
        drawRoundShield(c, 0, -37, 10.4, 'shield_ares'); break;
      case 'plumed_helm': diag('spear', false); drawRoundShield(c, 0, -37, 10.2, 'shield_achilles'); break;
      case 'sun_disc':
        tInkLine(c, (cc) => { cc.moveTo(-13, -53); cc.quadraticCurveTo(-1, -46, 12, -21); }, '#F2C14E', 2.4);
        tLine(c, (cc) => { cc.moveTo(-13, -53); cc.lineTo(12, -21); }, '#F4F1EA', 0.8, true);
        drawToonLyre(c, 11.5, -22, 0.55, '#F2C14E');
        break;
      case 'crescent_bun':
        toon(c, (cc) => { cc.save(); cc.translate(1, -38); cc.rotate(-0.45); cc.rect(-3.4, -14, 6.8, 23); cc.restore(); }, '#5A6AA8', { sh: 1.4, lw: 1.6 });
        for (const [x, y] of [[-4.4, -55.4], [-7, -53.8], [-2.4, -56.8]]) toon(c, (cc) => { cc.moveTo(x, y + 3); cc.lineTo(x - 1.8, y - 1.4); cc.lineTo(x + 1.6, y - 1.6); cc.closePath(); }, '#F4F8FF', { sh: 0, lw: 1 });
        tInkLine(c, (cc) => { cc.moveTo(13, -54); cc.quadraticCurveTo(5, -48, 3, -40); cc.quadraticCurveTo(-1, -30, -12, -22); }, '#C9D6E8', 2.2);
        tLine(c, (cc) => { cc.moveTo(13, -54); cc.lineTo(-12, -22); }, '#F4F1EA', 0.8, true);
        break;
      case 'winged_cap':
        toon(c, (cc) => { cc.moveTo(-14, -30); cc.quadraticCurveTo(-17, -22, -12, -18); cc.quadraticCurveTo(-7, -17, -7.5, -24); cc.quadraticCurveTo(-8, -30, -11, -31); cc.closePath(); }, '#6A4A2A', { sh: 1, lw: 1.4 });
        drawHarpe(c, 10, -30, 1.25);
        drawRoundShield(c, 0, -38, 9.6, 'mirror');
        break;
      default: break;
    }
    c.restore();
  }
  // a Zeus/Poseidon beard round the jaw, open under the mouth (front view only)
  function godBeard(c, D, long) {
    toon(c, (cc) => {
      cc.moveTo(-10.6, -61);
      if (long) {
        cc.quadraticCurveTo(-13.4, -50, -9.2, -42.4);
        cc.quadraticCurveTo(-7.2, -36.2, -4.6, -40); cc.quadraticCurveTo(-2.3, -34.4, 0, -38.8);
        cc.quadraticCurveTo(2.3, -34.4, 4.6, -40); cc.quadraticCurveTo(7.2, -36.2, 9.2, -42.4);
        cc.quadraticCurveTo(13.4, -50, 10.6, -61);
      } else {
        cc.quadraticCurveTo(-13, -51, -8.4, -46.2);
        cc.quadraticCurveTo(-6.4, -42.6, -4, -44.2); cc.quadraticCurveTo(-2, -41.2, 0, -42.6);
        cc.quadraticCurveTo(2, -41.2, 4, -44.2); cc.quadraticCurveTo(6.4, -42.6, 8.4, -46.2);
        cc.quadraticCurveTo(13, -51, 10.6, -61);
      }
      cc.lineTo(8.8, -59.2); cc.quadraticCurveTo(8.4, -53, 5, -51.2); cc.quadraticCurveTo(0, -49.2, -5, -51.2); cc.quadraticCurveTo(-8.4, -53, -8.8, -59.2); cc.closePath();
    }, D.beard || D.hair, { sh: 1.6, hl: TV.far ? null : [-6.4, -50, 1.3, 2.6, 0.35] });
    // the moustache
    toon(c, (cc) => { ell(cc, -2.7, -55.5, 2.9, 1.25, 0.22); ell(cc, 2.7, -55.5, 2.9, 1.25, -0.22); }, D.beard || D.hair, { sh: 0, lw: 1.1 });
  }
  // curls round the head (full: from behind, all the way round)
  function curlsPath(cc, full, r, cr) {
    // the close-up redraws the face every frame at a large scale: fewer, fatter curls there
    const n = TV.cu ? (full ? 8 : 6) : (full ? 12 : 9), crr = TV.cu ? cr * 1.22 : cr;
    for (let i = 0; i < n; i++) {
      const a = full ? Math.PI * 0.78 + i / (n - 1) * Math.PI * 1.44 : Math.PI + 0.1 + i / (n - 1) * (Math.PI - 0.2);
      circ(cc, Math.cos(a) * r, -61.5 + Math.sin(a) * r, crr);
    }
  }
  // curl marks over the back of a curly head (a few cel-tone arcs)
  function curlMarks(c, D) {
    if (TV.far) return;
    tLine(c, (cc) => {
      for (const [x, y] of [[-6, -68], [0, -70], [6, -68], [-8.4, -61.5], [-2.8, -63.5], [2.8, -63.5], [8.4, -61.5], [-5.6, -56], [0, -57.5], [5.6, -56]]) { cc.moveTo(x - 2.2, y + 0.6); cc.quadraticCurveTo(x, y - 2.4, x + 2.2, y + 0.6); }
    }, celOf(tc(D.hair)), 1.2, true);
  }
  // the bronze war helmet (front: open face with cheek guards; back: the full bowl)
  function warHelm(c, col, front) {
    if (front) {
      toon(c, (cc) => {
        cc.moveTo(-12.2, -53.6); cc.lineTo(-12.8, -64); cc.quadraticCurveTo(-12.4, -76.4, 0, -76.6); cc.quadraticCurveTo(12.4, -76.4, 12.8, -64);
        cc.lineTo(12.2, -53.6); cc.lineTo(8.6, -54.6); cc.lineTo(8.2, -63.4); cc.quadraticCurveTo(0, -66.4, -8.2, -63.4); cc.lineTo(-8.6, -54.6); cc.closePath();
      }, col, { sh: 2.2, hl: [-5, -72, 3.4, 1.6, -0.3] });
    } else {
      toon(c, (cc) => {
        cc.moveTo(-13.6, -51.4); cc.lineTo(-13, -64); cc.quadraticCurveTo(-12.6, -76.8, 0, -77); cc.quadraticCurveTo(12.6, -76.8, 13, -64);
        cc.lineTo(13.6, -51.4); cc.quadraticCurveTo(0, -49, -13.6, -51.4); cc.closePath();
      }, col, { sh: 2.6, hl: [-5, -71, 3.6, 2, -0.3] });
      if (!TV.far) tLine(c, (cc) => { cc.moveTo(-12.4, -57); cc.quadraticCurveTo(0, -54.4, 12.4, -57); }, dk(col, 0.3), 1.2);
    }
  }
  // a white wing (petasos, winged cap, sandals): root at (x, y), pointing out to side sd, size s, beat 0..1
  function wingPath(cc, x, y, sd, s, beat) {
    // a cartoon wing: a curved leading edge up and out to the tip, three feather scallops back down to the root
    const b = (beat || 0) * 2.2;
    const P = (u, v) => [x + sd * u * s, y + v * s];
    const m = (u, v) => { const p = P(u, v); cc.moveTo(p[0], p[1]); };
    const q = (u1, v1, u2, v2) => { const a = P(u1, v1), e = P(u2, v2); cc.quadraticCurveTo(a[0], a[1], e[0], e[1]); };
    const l = (u, v) => { const p = P(u, v); cc.lineTo(p[0], p[1]); };
    m(0, 0.6);
    q(2.6, -8 - b, 10.4, -8.6 - b);
    q(11.2, -5.4 - b * 0.6, 9, -3.6 - b * 0.4); l(8, -4);
    q(8.6, -1.4 - b * 0.2, 6.4, -1); l(5, -1.6);
    q(4.8, 0.8, 0.6, 1.4);
    cc.closePath();
  }
  function toonKey(c, D, id, layer, front, P) {
    const fl = Math.sin((P.ph || 0) * TAU), sw = fl * 2.2;
    switch (D.key) {
      case 'under_lord': case 'sea_lord': case 'sky_lord': if (front) LORD_KEY[D.key](c, D, layer, P, D.build); return;
      case 'war_lord': if (layer === 'back') lordCape(c, P); else if (layer === 'over') { lordDress(c, D.build); lordHelm(c, P); } return;
      case 'lion': {
        const TAW = '#E2A84A', MANE = '#A8642A';
        const pelt = (cc) => {
          cc.moveTo(-12, -52); cc.quadraticCurveTo(-17, -36, -17 + sw * 0.4, -14);
          cc.lineTo(-11, -18); cc.lineTo(-6 + sw * 0.3, -11); cc.lineTo(0, -17); cc.lineTo(6 + sw * 0.3, -11); cc.lineTo(11, -18); cc.lineTo(17 + sw * 0.4, -14);
          cc.quadraticCurveTo(17, -36, 12, -52); cc.closePath();
        };
        if (layer === 'back') {
          toon(c, pelt, TAW, { sh: 3, hl: front ? null : [-6, -40, 3, 5, 0.2] });
          if (!front && !TV.far) {
            tLine(c, (cc) => { cc.moveTo(-8, -44); cc.lineTo(-9, -30); cc.moveTo(8, -44); cc.lineTo(9, -30); cc.moveTo(0, -48); cc.lineTo(0, -24); }, '#8A4E22', 1.3);   // darker than MANE: its 1 px blend with the pelt must not read as the old chariot orange (DUEL D5 check 3)
            for (const sd of [-1, 1]) toon(c, (cc) => ell(cc, sd * 14 + sw * 0.4, -12.5, 3.4, 2.6, 0), TAW, { sh: 0.8, lw: 1.6 });
          }
          if (P.slungClub && !front) drawToonClub(c, 9, -40, -1.15, 1, P.gear ? P.propTint : null);
        } else if (layer === 'over') {
          if (front) {
            toon(c, (cc) => {
              cc.moveTo(-14, -51); cc.quadraticCurveTo(-16.6, -67, -11.2, -75.2); cc.quadraticCurveTo(0, -83.4, 11.2, -75.2);
              cc.quadraticCurveTo(16.6, -67, 14, -51); cc.lineTo(10.6, -54); cc.quadraticCurveTo(11, -63.6, 8.6, -66.2);
              cc.quadraticCurveTo(0, -64.4, -8.6, -66.2); cc.quadraticCurveTo(-11, -63.6, -10.6, -54); cc.closePath();
            }, TAW, { sh: 2.4, hl: [-5, -76, 4, 1.8, -0.2] });
            for (const sd of [-1, 1]) {
              toon(c, (cc) => circ(cc, sd * 10.4, -77, 4.2), TAW, { sh: 1 });
              toon(c, (cc) => circ(cc, sd * 10.4, -77, 2), MANE, { sh: 0, lw: 0 });
              toon(c, (cc) => { cc.moveTo(sd * 3, -66.1); cc.lineTo(sd * 4.6, -63.4); cc.lineTo(sd * 6.2, -66.1); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1, raw: true });
            }
            tLine(c, (cc) => { cc.moveTo(-7, -72.4); cc.quadraticCurveTo(-5, -73.6, -2.8, -72.2); cc.moveTo(7, -72.4); cc.quadraticCurveTo(5, -73.6, 2.8, -72.2); }, TINK, 1.4, true);
            toon(c, (cc) => { cc.moveTo(-2.4, -70.6); cc.lineTo(2.4, -70.6); cc.lineTo(0, -68); cc.closePath(); }, '#5A2E1A', { sh: 0, lw: 1 });
            // paws knotted at the chest
            for (const sd of [-1, 1]) toon(c, (cc) => ell(cc, sd * 3.2, -49.4, 3.4, 2.4, sd * 0.4), TAW, { sh: 0.8, lw: 1.5 });
          } else {
            toon(c, (cc) => {
              for (let i = 0; i < 11; i++) { const a = Math.PI * 0.9 + i / 10 * Math.PI * 1.2; circ(cc, Math.cos(a) * 12.6, -62 + Math.sin(a) * 12.6, 3.6); }
            }, MANE, { sh: 1 });
            toon(c, (cc) => { cc.moveTo(-12.6, -52); cc.quadraticCurveTo(-15, -76, 0, -76.6); cc.quadraticCurveTo(15, -76, 12.6, -52); cc.quadraticCurveTo(0, -48.6, -12.6, -52); cc.closePath(); }, TAW, { sh: 2.4, hl: [-5, -70, 4, 2, -0.3] });
            for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 10, -76, 4), TAW, { sh: 1 });
          }
        }
        return;
      }
      case 'braid': {
        const GOLD = '#FFD23F';
        if (layer === 'back') {
          if (front) toon(c, (cc) => { cc.moveTo(-11.6, -66); cc.quadraticCurveTo(-14.6, -54, -13, -45); cc.lineTo(13, -45); cc.quadraticCurveTo(14.6, -54, 11.6, -66); cc.closePath(); }, D.hair, { sh: 1.4 });
          else {
            for (let i = 0; i < 7; i++) {
              const y = -53 + i * 4.4, x = Math.sin(i * 0.8 + (P.ph || 0) * TAU) * 1.2, r = 3.6 - i * 0.22;
              toon(c, (cc) => ell(cc, x, y, r * 1.15, r * 0.95, 0), D.hair, { sh: 1, lw: 1.5, hl: [x - 1, y - 1, 1, 0.6] });
              if (i === 2 || i === 5) toon(c, (cc) => ell(cc, x, y + 2.2, r * 0.9, 1, 0), GOLD, { sh: 0, lw: 1.1 });
            }
            toon(c, (cc) => { cc.moveTo(-2, -22); cc.lineTo(0, -17); cc.lineTo(2, -22); cc.closePath(); }, D.hair, { sh: 0, lw: 1.3 });
          }
        } else if (layer === 'over') {
          if (front) {
            hairCapFront(c, D, true);
            for (let i = 0; i < 5; i++) {
              const y = -55 + i * 4.2, x = 10.4 + i * 0.5;
              toon(c, (cc) => ell(cc, x, y, 3.2 - i * 0.2, 2.6, 0.3), D.hair, { sh: 0.8, lw: 1.4 });
              if (i === 2) toon(c, (cc) => ell(cc, x, y + 2, 2.6, 0.9, 0.3), GOLD, { sh: 0, lw: 1 });
            }
          } else hairBack(c, D);
        }
        return;
      }
      case 'ponytail': {
        const BAND = '#3FAF3A';
        if (layer === 'back') {
          if (front) toon(c, (cc) => { cc.moveTo(4, -72); cc.quadraticCurveTo(16 + sw, -76, 17 + sw * 1.5, -60); cc.quadraticCurveTo(15 + sw, -66, 8, -66); cc.closePath(); }, D.hair, { sh: 1.4 });
          else {
            // quiver and bow across the back, then the high ponytail
            if (P.slung || P.ghost) {
              toon(c, (cc) => { cc.save(); cc.translate(-1, -38); cc.rotate(0.45); cc.rect(-3.6, -14, 7.2, 24); cc.restore(); }, '#9A5A2A', { sh: 1.4, lw: 1.8 });
              for (const [x, y, col] of [[4.6, -55, '#E0303A'], [7.4, -53.6, '#FFFFFF'], [2.8, -56.6, '#E0303A']]) toon(c, (cc) => { cc.moveTo(x, y + 3); cc.lineTo(x - 1.6, y - 1.6); cc.lineTo(x + 1.8, y - 1.2); cc.closePath(); }, col, { sh: 0, lw: 1 });
              tInkLine(c, (cc) => { cc.moveTo(-13, -54); cc.quadraticCurveTo(-2, -48, 12, -22); }, '#B87A3A', 2.4);
              tLine(c, (cc) => { cc.moveTo(-13, -54); cc.lineTo(12, -22); }, '#F4F1EA', 0.8, true);
            }
            toon(c, (cc) => { cc.moveTo(-3.2, -71); cc.quadraticCurveTo(-6 + sw, -60, -1 + sw * 1.4, -45); cc.quadraticCurveTo(3 + sw, -52, 3.2, -71); cc.closePath(); }, D.hair, { sh: 1.6, hl: [-2, -64, 1, 3] });
          }
        } else if (layer === 'over') {
          if (front) { hairCapFront(c, D, false); tInkLine(c, (cc) => { cc.moveTo(-10.6, -64.6); cc.quadraticCurveTo(0, -70.2, 10.6, -64.6); }, BAND, 2.2); }
          else {
            hairBack(c, D);
            tInkLine(c, (cc) => { cc.moveTo(-11.6, -63.6); cc.quadraticCurveTo(0, -68.6, 11.6, -63.6); }, BAND, 2.2);
            toon(c, (cc) => circ(cc, 0, -71, 2.4), BAND, { sh: 0, lw: 1.3 });
          }
        }
        return;
      }
      case 'diadem': {
        const GOLD = '#FFC83D';
        const rays = () => {
          for (let i = 0; i < 7; i++) {
            const a = -Math.PI + 0.42 + i * ((Math.PI - 0.84) / 6), L = i % 2 ? 17 : 21;
            const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
            toon(c, (cc) => { cc.moveTo(ca * 11 + nx * 2.2, -61 + sa * 11 + ny * 2.2); cc.lineTo(ca * L, -61 + sa * L); cc.lineTo(ca * 11 - nx * 2.2, -61 + sa * 11 - ny * 2.2); cc.closePath(); }, GOLD, { sh: 0, lw: 1.4 });
          }
        };
        if (layer === 'back') {
          const hp = (cc) => { cc.moveTo(-12.6, -68); cc.quadraticCurveTo(-15.6, -50, -14 + sw * 0.4, -38); cc.quadraticCurveTo(0, -35, 14 + sw * 0.4, -38); cc.quadraticCurveTo(15.6, -50, 12.6, -68); cc.closePath(); };
          toon(c, hp, D.hair, { sh: 2, hl: front ? null : [-5, -54, 1.5, 5] });
        } else if (layer === 'over') {
          rays();
          if (front) hairCapFront(c, D, true); else hairBack(c, D);
          tInkLine(c, (cc) => { cc.moveTo(-11, -65.4); cc.quadraticCurveTo(0, front ? -70.8 : -69.4, 11, -65.4); }, GOLD, 2.6);
          if (front) toon(c, (cc) => circ(cc, 0, -68.6, 1.8), '#E0303A', { sh: 0, lw: 1.1 });
        }
        return;
      }
      case 'golden': {
        if (layer === 'back') {
          const L = front ? -30 : -27;
          toon(c, (cc) => {
            cc.moveTo(-12.6, -70); cc.quadraticCurveTo(-17, -50, -16 + sw * 0.5, L);
            cc.quadraticCurveTo(-11, L + 3, -8, L - 1); cc.quadraticCurveTo(-4, L + 3, 0 + sw * 0.3, L - 1);
            cc.quadraticCurveTo(4, L + 3, 8, L - 1); cc.quadraticCurveTo(11, L + 3, 16 + sw * 0.5, L);
            cc.quadraticCurveTo(17, -50, 12.6, -70); cc.closePath();
          }, D.hair, { sh: 2.6, hl: front ? null : [-6, -50, 1.6, 7] });
          if (!front && !TV.far) tLine(c, (cc) => { cc.moveTo(-5, -54); cc.quadraticCurveTo(-6, -42, -4, -31); cc.moveTo(5, -54); cc.quadraticCurveTo(6, -42, 4, -31); }, '#D8A830', 1.2);
        } else if (layer === 'over') {
          if (front) {
            toon(c, (cc) => {
              cc.moveTo(-11.6, -57); cc.quadraticCurveTo(-13.4, -74, 0, -73.8); cc.quadraticCurveTo(13.4, -74, 11.6, -57);
              cc.quadraticCurveTo(9, -64, 2, -66.4); cc.quadraticCurveTo(-6, -64, -11.6, -57); cc.closePath();
            }, D.hair, { sh: 1.8, hl: [-4, -70, 3.4, 1.3, -0.3] });
          } else hairBack(c, D);
          tInkLine(c, (cc) => { cc.moveTo(-10.8, -66.6); cc.quadraticCurveTo(0, -71.8, 10.8, -66.6); }, '#E8F0F5', 1.6);
        }
        return;
      }
      case 'helmet': {
        const BR = '#E0A84A', CREST = '#E0303A';
        const crest = () => {
          toon(c, (cc) => { cc.moveTo(-13.6, -78); cc.quadraticCurveTo(-15.4, -94, 0, -95.6); cc.quadraticCurveTo(15.4, -94, 13.6, -78); cc.quadraticCurveTo(0, -81, -13.6, -78); cc.closePath(); }, CREST, { sh: 2, hl: [-5, -90, 3.4, 1.4, -0.2] });
          if (!TV.far) tLine(c, (cc) => { for (const x of [-8, -4, 0, 4, 8]) { cc.moveTo(x * 1.0, -80); cc.lineTo(x * 1.25, -92); } }, '#A81E28', 1.1);
          toon(c, (cc) => cc.rect(-3, -80, 6, 5), BR, { sh: 0, lw: 1.4 });
        };
        if (layer === 'back') {
          if (!front && (P.slung || P.ghost)) {
            c.save(); c.translate(0, -36); c.scale(0.78, 0.78); c.translate(0, 36);
            toon(c, (cc) => {
              cc.moveTo(-15, -47); cc.quadraticCurveTo(-17.6, -25, 0, -23.6); cc.quadraticCurveTo(17.6, -25, 15, -47);
              cc.quadraticCurveTo(8, -40, 4, -45); cc.quadraticCurveTo(0, -37.6, -4, -45); cc.quadraticCurveTo(-8, -40, -15, -47); cc.closePath();
            }, '#3E8EE0', { sh: 2.4, hl: [-8, -34, 2.6, 4, 0.3] });
            toon(c, (cc) => circ(cc, 0, -32, 3), BR, { sh: 0.6, lw: 1.4 });
            c.restore();
          }
        } else if (layer === 'over') {
          crest();
          if (front) {
            toon(c, (cc) => {
              cc.moveTo(-12.2, -53.6); cc.lineTo(-12.8, -64); cc.quadraticCurveTo(-12.4, -76.4, 0, -76.6); cc.quadraticCurveTo(12.4, -76.4, 12.8, -64);
              cc.lineTo(12.2, -53.6); cc.lineTo(8.6, -54.6); cc.lineTo(8.2, -63.4); cc.quadraticCurveTo(0, -66.4, -8.2, -63.4); cc.lineTo(-8.6, -54.6); cc.closePath();
            }, BR, { sh: 2.2, hl: [-5, -72, 3.4, 1.6, -0.3] });
          } else {
            toon(c, (cc) => {
              cc.moveTo(-13.6, -51.4); cc.lineTo(-13, -64); cc.quadraticCurveTo(-12.6, -76.8, 0, -77); cc.quadraticCurveTo(12.6, -76.8, 13, -64);
              cc.lineTo(13.6, -51.4); cc.quadraticCurveTo(0, -49, -13.6, -51.4); cc.closePath();
            }, BR, { sh: 2.6, hl: [-5, -71, 3.6, 2, -0.3] });
            if (!TV.far) tLine(c, (cc) => { cc.moveTo(-12.4, -57); cc.quadraticCurveTo(0, -54.4, 12.4, -57); }, '#8A5A22', 1.2);   // darker: its half-pixel blend with the brass must not read as the old chariot gold (DUEL D5 check 3)
          }
        }
        return;
      }
      case 'stars': {
        const crown = () => {
          tInkLine(c, (cc) => { cc.moveTo(-10.6, -66.4); cc.quadraticCurveTo(0, front ? -71.4 : -70, 10.6, -66.4); }, '#FFC83D', 1.8);
          for (let i = 0; i < 5; i++) { const a = -Math.PI + 0.55 + i * ((Math.PI - 1.1) / 4); toonStar(c, Math.cos(a) * 13.2, -61.5 + Math.sin(a) * 13.2, 3.4, '#FFE45E'); }
        };
        if (layer === 'over') {
          if (front) hairCapFront(c, D, true);
          else { hairBack(c, D); toon(c, (cc) => circ(cc, 0, -63, 5.6), D.hair, { sh: 1.4, hl: [-2, -65, 1.6, 1] }); }
          crown();
        }
        return;
      }
      case 'flowers': {
        const COL = ['#FF8AC8', '#FFFFFF', '#FFD23F', '#FF8AC8', '#FFFFFF'];
        if (layer === 'back') {
          for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 12.8, -57 + (front ? 0 : 0.6), 6.4), D.hair, { sh: 1.6 });
          if (!front && (P.slung || P.ghost)) drawToonJar(c, -13, -24, 0.62);
        } else if (layer === 'over') {
          if (front) hairCapFront(c, D, false); else hairBack(c, D);
          const FL = [];
          for (let i = 0; i < 5; i++) { const a = -Math.PI + 0.42 + i * ((Math.PI - 0.84) / 4); FL.push([Math.cos(a) * 11.6, -61.5 + Math.sin(a) * 11.6, COL[i]]); }
          if (TV.cu) flowersInkOnce(c, FL, 1.9);   // close-up: one ink stroke for the whole crown
          else for (const f of FL) flower(c, f[0], f[1], 1.9, f[2]);
        }
        return;
      }
      case 'laurel': {
        const LEAF = '#62C24C';
        const curls = (cc, full) => {
          const n = full ? 12 : 8;
          for (let i = 0; i < n; i++) {
            const a = full ? Math.PI * 0.8 + i / (n - 1) * Math.PI * 1.4 : Math.PI + 0.15 + i / (n - 1) * (Math.PI - 0.3);
            circ(cc, Math.cos(a) * 10.6, -61.5 + Math.sin(a) * 10.6, 3.6);
          }
        };
        if (layer === 'back') {
          if (!front && (P.slung || P.ghost)) drawToonLyre(c, 0, -27, 1.05);
        } else if (layer === 'over') {
          if (front) { toon(c, (cc) => curls(cc, false), D.hair, { sh: 1.2 }); toon(c, (cc) => { cc.moveTo(-11, -60); cc.quadraticCurveTo(-12, -72, 0, -72); cc.quadraticCurveTo(12, -72, 11, -60); cc.quadraticCurveTo(0, -66, -11, -60); cc.closePath(); }, D.hair, { sh: 1.2, lw: 0 }); }
          else { toon(c, (cc) => curls(cc, true), D.hair, { sh: 1.2 }); hairBack(c, D); }
          tInkLine(c, (cc) => { cc.moveTo(-11, -66); cc.quadraticCurveTo(0, front ? -71.6 : -70, 11, -66); }, '#3E8A2E', 1.3);
          for (let i = 0; i < 8; i++) {
            const u = i / 7, x = -11 + u * 22, y = -66 - Math.sin(u * Math.PI) * (front ? 5.2 : 4), a = (u - 0.5) * 1.6 + (i % 2 ? 0.7 : -0.7);
            toon(c, (cc) => ell(cc, x, y, 2.6, 1.25, a), LEAF, { sh: 0, lw: 1 });
          }
          if (!front) tLine(c, (cc) => { cc.moveTo(-1, -66); cc.quadraticCurveTo(-3 + sw, -58, -2 + sw, -52); cc.moveTo(1, -66); cc.quadraticCurveTo(3 + sw, -58, 3 + sw, -53); }, '#FFD66B', 1.3);
        }
        return;
      }
      // ---- GODS §1.7: the Olympians and heroes ----
      case 'storm_laurel': {
        const spikes = () => {
          // the three bolts in one inked path (one fill and stroke; the close-up redraws this every frame)
          const B = [-0.62, 0, 0.62].map((da) => { const a = -Math.PI / 2 + da; return [Math.cos(a) * 9.6, -61.5 + Math.sin(a) * 9.6, a, da ? 11.5 : 15]; });
          toon(c, (cc) => { for (const b of B) boltPath(cc, b[0], b[1], b[2], b[3], 2.5); }, '#FFD23F', { sh: 0, lw: 1.4 });
          if (!TV.far && !TV.cu) for (const b of B) tLine(c, (cc) => { const ca = Math.cos(b[2]), sa = Math.sin(b[2]), L = b[3], w = 2.5; cc.moveTo(b[0] + ca * L * 0.12, b[1] + sa * L * 0.12); cc.lineTo(b[0] + ca * L * 0.38 - sa * w * 0.7, b[1] + sa * L * 0.38 + ca * w * 0.7); cc.lineTo(b[0] + ca * L * 0.6 + sa * w * 0.7, b[1] + sa * L * 0.6 - ca * w * 0.7); cc.lineTo(b[0] + ca * L * 0.86, b[1] + sa * L * 0.86); }, '#FFF6C0', 0.75, true);
        };
        const laurel = () => {
          tInkLine(c, (cc) => { cc.moveTo(-11.2, -65.4); cc.quadraticCurveTo(0, front ? -71.4 : -70, 11.2, -65.4); }, OGOLD, 1.6);
          if (!TV.far) toon(c, (cc) => { const nl = TV.cu ? 5 : 8; for (let i = 0; i < nl; i++) { const u = i / (nl - 1), x = -11 + u * 22, y = -65.8 - Math.sin(u * Math.PI) * (front ? 4.6 : 3.6), a = (u - 0.5) * 1.6 + (i % 2 ? 0.7 : -0.7); ell(cc, x, y, 2.4, 1.15, a); } }, OGOLD, { sh: 0, lw: 0.9 });
        };
        if (layer === 'over') {
          if (front) {
            toon(c, (cc) => curlsPath(cc, false, 10.8, 3.8), D.hair, { sh: 1.2 });
            toon(c, (cc) => { cc.moveTo(-11, -60); cc.quadraticCurveTo(-12, -72.5, 0, -72.5); cc.quadraticCurveTo(12, -72.5, 11, -60); cc.quadraticCurveTo(0, -66, -11, -60); cc.closePath(); }, D.hair, { sh: 1.2, lw: 0 });
            godBeard(c, D, false);
          } else {
            toon(c, (cc) => curlsPath(cc, true, 10.8, 3.8), D.hair, { sh: 1.2 });
            hairBack(c, D);
            curlMarks(c, D);
            toon(c, (cc) => { circ(cc, -10.6, -53.6, 3.2); circ(cc, 10.6, -53.6, 3.2); }, D.beard || D.hair, { sh: 0.8, lw: 1.3 });
          }
          spikes(); laurel();
        }
        return;
      }
      case 'coral_crown': {
        const CORAL = '#E8845A';
        const longHair = (cc, L) => {
          cc.moveTo(-12.4, -68); cc.quadraticCurveTo(-16.6, -55, -14.6 + sw * 0.4, L);
          cc.quadraticCurveTo(-11.6, L + 3.4, -7.4, L - 0.4); cc.quadraticCurveTo(-3.8, L + 3.4, 0 + sw * 0.2, L - 0.4);
          cc.quadraticCurveTo(3.8, L + 3.4, 7.4, L - 0.4); cc.quadraticCurveTo(11.6, L + 3.4, 14.6 + sw * 0.4, L);
          cc.quadraticCurveTo(16.6, -55, 12.4, -68); cc.closePath();
        };
        const crown = (yb) => {
          toon(c, (cc) => { for (const [x, h, r] of [[-6.6, 8, 2.2], [0, 12.5, 2.7], [6.6, 8, 2.2]]) { cc.moveTo(x - r * 1.3, yb); cc.lineTo(x - r * 0.3, yb - h * 0.55); cc.lineTo(x - r * 0.9, yb - h * 0.62); cc.lineTo(x, yb - h); cc.lineTo(x + r * 0.9, yb - h * 0.62); cc.lineTo(x + r * 0.3, yb - h * 0.55); cc.lineTo(x + r * 1.3, yb); cc.closePath(); } }, CORAL, { sh: 0, lw: 1.3 });
          tInkLine(c, (cc) => { cc.moveTo(-11.2, yb + 1); cc.quadraticCurveTo(0, yb - 3.2, 11.2, yb + 1); }, OGOLD, 2.4);
          if (!TV.far) toon(c, (cc) => { for (const x of [-6.6, 0, 6.6]) circ(cc, x, yb - 1, 1.1); }, '#7CE6E0', { sh: 0, lw: 0.8 });
        };
        if (layer === 'back') { if (front) toon(c, (cc) => longHair(cc, -45), D.hair, { sh: 2 }); }
        else if (layer === 'over') {
          if (front) { hairCapFront(c, D, false); godBeard(c, D, true); }
          else {
            toon(c, (cc) => longHair(cc, -43), D.hair, { sh: 2, hl: [-5, -56, 1.5, 4] });
            hairBack(c, D);
            if (!TV.far) tLine(c, (cc) => { cc.moveTo(-6, -58); cc.quadraticCurveTo(-8, -52, -5, -46); cc.moveTo(6, -58); cc.quadraticCurveTo(8, -52, 5, -46); }, '#1F7A70', 1.2);
          }
          crown(front ? -68.4 : -67.4);
        }
        return;
      }
      case 'dark_helm': {
        const HELM = '#5A4A3A';
        const smoke = () => {
          const ph = (P.ph || 0) * TAU, dir = front ? 1 : -1;
          toon(c, (cc) => { for (let i = 0; i < 5; i++) { const u = i / 4; circ(cc, Math.sin(ph + i * 1.3) * (0.8 + u * 2.4) + dir * u * 3.4, -77 - u * 17, 4.6 - u * 1.7); } }, '#2A2630', { sh: 0, lw: 1.1 });
          if (!TV.far) toon(c, (cc) => { for (let i = 1; i < 5; i += 2) { const u = i / 4; circ(cc, Math.sin(ph + i * 1.3) * (0.8 + u * 2.4) + dir * u * 3.4 - 1, -78 - u * 17, 1.6 - u * 0.5); } }, '#4A4452', { sh: 0, lw: 0 });
        };
        const hair = (cc, L) => { cc.moveTo(-12.4, -64); cc.quadraticCurveTo(-15, -54, -13.6 + sw * 0.3, L); cc.quadraticCurveTo(0, L + 2.6, 13.6 + sw * 0.3, L); cc.quadraticCurveTo(15, -54, 12.4, -64); cc.closePath(); };
        if (layer === 'back') { if (front) toon(c, (cc) => hair(cc, -47), D.hair, { sh: 1.6 }); }
        else if (layer === 'over') {
          if (!front) toon(c, (cc) => hair(cc, -46), D.hair, { sh: 1.6 });
          smoke();
          warHelm(c, HELM, front);
          if (!TV.far) tLine(c, (cc) => { cc.moveTo(0, -76.4); cc.lineTo(0, front ? -66.6 : -52); }, '#3A2E24', 1.4);
          if (front && !TV.far) toon(c, (cc) => { circ(cc, -10.6, -57, 1.3); circ(cc, 10.6, -57, 1.3); }, '#FF8A3D', { sh: 0, lw: 0.8 });
        }
        return;
      }
      case 'owl_helm': {
        const HELM = '#C9A24A', CREST = '#2E4A8A';
        const helm = () => {
          toon(c, (cc) => { cc.moveTo(-11.8, -67.6); cc.quadraticCurveTo(-12.6, -80.6, 0, -81); cc.quadraticCurveTo(12.6, -80.6, 11.8, -67.6); cc.quadraticCurveTo(0, -70.2, -11.8, -67.6); cc.closePath(); }, HELM, { sh: 2, hl: [-5, -77, 3, 1.3, -0.3] });
          if (front && !TV.far) {
            // the face plate pushed up: two eye slots and the nose guard pointing at the sky
            c.fillStyle = TINK; c.beginPath(); ell(c, -4.2, -74.4, 2.7, 1.3, 0.15); ell(c, 4.2, -74.4, 2.7, 1.3, -0.15); c.fill();
            toon(c, (cc) => cc.rect(-1, -77.4, 2, 7.2), HELM, { sh: 0, lw: 1 });
          }
        };
        const crest = () => {
          toon(c, (cc) => { cc.moveTo(-3.6, -79.4); cc.quadraticCurveTo(-5.2, -93, 0, -94); cc.quadraticCurveTo(5.2, -93, 3.6, -79.4); cc.closePath(); }, CREST, { sh: 1.2, hl: [-1.4, -90, 0.8, 2.4] });
          if (!TV.far) tLine(c, (cc) => { cc.moveTo(-1.6, -81); cc.lineTo(-2, -91); cc.moveTo(1.6, -81); cc.lineTo(2, -91); }, '#1E3266', 0.9);
        };
        if (layer === 'over') {
          if (front) hairCapFront(c, D, true);
          else {
            hairBack(c, D);
            for (let i = 0; i < 4; i++) {
              const y = -51 + i * 4, x = Math.sin(i * 0.8 + (P.ph || 0) * TAU) * 1.1, r = 3.2 - i * 0.25;
              toon(c, (cc) => ell(cc, x, y, r * 1.12, r * 0.92, 0), D.hair, { sh: 1, lw: 1.4 });
            }
            toon(c, (cc) => ell(cc, 0, -52.4, 3, 0.9, 0), OGOLD, { sh: 0, lw: 1 });
          }
          crest(); helm();
        }
        return;
      }
      case 'war_crest': {
        const HELM = '#B98B3E', CREST = '#C8102E';
        const crest = () => {
          toon(c, (cc) => {
            cc.moveTo(-3.4, -76.2);
            for (let i = 0; i <= 5; i++) { const y = -78 - i * 4; cc.lineTo(-4.4 + i * 0.25, y); cc.lineTo(-2.4 + i * 0.2, y - 2); }
            cc.quadraticCurveTo(0, -101, 2.6, -99); for (let i = 5; i >= 0; i--) { const y = -78 - i * 4; cc.lineTo(4.4 - i * 0.25, y - 2); cc.lineTo(2.6 - i * 0.2, y); }
            cc.lineTo(3.4, -76.2); cc.closePath();
          }, CREST, { sh: 1.2, hl: [-1.4, -92, 0.8, 3] });
        };
        if (layer === 'over') {
          warHelm(c, HELM, front);
          crest();
          // the horsehair falls from the crest down the back of the helmet
          if (!front) toon(c, (cc) => { cc.moveTo(-3, -78); cc.quadraticCurveTo(-4.8 + sw * 0.6, -63, -3.6 + sw, -47.6); cc.lineTo(-1.2 + sw, -45.4); cc.lineTo(1.2 + sw, -47.6); cc.lineTo(3.6 + sw, -45.6); cc.quadraticCurveTo(4.8 + sw * 0.6, -63, 3, -78); cc.closePath(); }, CREST, { sh: 1, lw: 1.3 });
        }
        return;
      }
      case 'sun_disc': {
        const DISC = '#FFD23F';
        const disc = () => {
          toon(c, (cc) => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, a1 = a - 0.2, a2 = a + 0.2; cc.moveTo(Math.cos(a1) * 4.6, -72.6 + Math.sin(a1) * 4.6); cc.lineTo(Math.cos(a) * 8.4, -72.6 + Math.sin(a) * 8.4); cc.lineTo(Math.cos(a2) * 4.6, -72.6 + Math.sin(a2) * 4.6); cc.closePath(); } }, '#FFB020', { sh: 0, lw: 1 });
          toon(c, (cc) => circ(cc, 0, -72.6, 5), DISC, { sh: 0, lw: 1.3, hl: TV.far ? null : [-1.6, -74.4, 1.5, 1] });
        };
        if (layer === 'over') {
          if (front) {
            toon(c, (cc) => curlsPath(cc, false, 10.6, 3.6), D.hair, { sh: 1.2 });
            toon(c, (cc) => { cc.moveTo(-11, -60); cc.quadraticCurveTo(-12, -72, 0, -72); cc.quadraticCurveTo(12, -72, 11, -60); cc.quadraticCurveTo(0, -66, -11, -60); cc.closePath(); }, D.hair, { sh: 1.2, lw: 0 });
            tInkLine(c, (cc) => { cc.moveTo(-11, -66); cc.quadraticCurveTo(0, -71.4, 11, -66); }, '#E8A020', 1.6);
            disc();
          } else {
            c.save(); c.translate(0, -4.6); disc(); c.restore();
            toon(c, (cc) => curlsPath(cc, true, 10.6, 3.6), D.hair, { sh: 1.2 });
            hairBack(c, D);
            curlMarks(c, D);
            tInkLine(c, (cc) => { cc.moveTo(-11, -66); cc.quadraticCurveTo(0, -70, 11, -66); }, '#E8A020', 1.6);
          }
        }
        return;
      }
      case 'plumed_helm': {
        const HELM = OBRONZE;
        const plume = () => {
          const b = Math.sin((P.ph || 0) * TAU) * 0.06;
          toon(c, (cc) => { for (const [x, y, a, ry] of [[-5.4, -85, -0.42 + b, 8.4], [5.4, -85, 0.42 + b, 8.4], [0, -88, b, 10.4]]) ell(cc, x, y, 3.4, ry, a); }, '#F4F1EA', { sh: 0, lw: 1.3 });
          if (!TV.far) tLine(c, (cc) => { for (const [x, y, a, ry] of [[-5.4, -85, -0.42 + b, 8.4], [5.4, -85, 0.42 + b, 8.4], [0, -88, b, 10.4]]) { const ca = Math.cos(a), sa = Math.sin(a); cc.moveTo(x + sa * ry * 0.9, y - ca * ry * 0.9); cc.lineTo(x + sa * ry * 0.45, y - ca * ry * 0.45); } }, '#2C5DA8', 2.2, false);
          toon(c, (cc) => cc.rect(-2.6, -79.6, 5.2, 4), HELM, { sh: 0, lw: 1.2 });
        };
        if (layer === 'over') {
          if (front) toon(c, (cc) => { circ(cc, -11.4, -56.4, 2.4); circ(cc, 11.4, -56.4, 2.4); }, D.hair, { sh: 0.6, lw: 1.2 });
          else toon(c, (cc) => { for (let i = -2; i <= 2; i++) circ(cc, i * 4.4, -50.6 + Math.abs(i) * 0.4, 2.6); }, D.hair, { sh: 0.6, lw: 1.2 });
          plume();
          warHelm(c, HELM, front);
          if (!TV.far) tLine(c, (cc) => { cc.moveTo(-12.6, -66); cc.quadraticCurveTo(0, -69.6, 12.6, -66); }, '#2C5DA8', 1.4);
        }
        return;
      }
      case 'petasos': {
        const HAT = '#D4A960', BAND = '#8A5A2A';
        const hat = () => {
          const beat = 0.5 + (P.run != null ? 0.22 : 0.5) * Math.sin((P.ph || 0) * TAU * (P.run != null ? 1 : 2));   // a gentler flutter on the 16-frame run
          toon(c, (cc) => { wingPath(cc, -8.2, -72.4, -1, 1.15, beat); wingPath(cc, 8.2, -72.4, 1, 1.15, beat); }, '#FFFFFF', { sh: 0, lw: 1.1 });
          toon(c, (cc) => ell(cc, 0, -68.6, 16.4, 4.2, 0), HAT, { sh: 1.2, hl: TV.far ? null : [-7, -69.6, 4, 1, 0] });
          toon(c, (cc) => { cc.moveTo(-9, -69.4); cc.quadraticCurveTo(-9.6, -79, 0, -79.2); cc.quadraticCurveTo(9.6, -79, 9, -69.4); cc.quadraticCurveTo(0, -67.2, -9, -69.4); cc.closePath(); }, HAT, { sh: 1.6, hl: TV.far ? null : [-4, -76, 2.4, 1.2, -0.3] });
          tLine(c, (cc) => { cc.moveTo(-8.8, -71.4); cc.quadraticCurveTo(0, -69.4, 8.8, -71.4); }, BAND, 1.8);
        };
        if (layer === 'over') {
          if (front) hairCapFront(c, D, false); else hairBack(c, D);
          hat();
        }
        return;
      }
      case 'crescent_bun': {
        const BAND = '#C9D6E8', MOON = '#F4F8FF';
        if (layer === 'over') {
          if (front) hairCapFront(c, D, true); else hairBack(c, D);
          toon(c, (cc) => circ(cc, 0, -74.6, 5.2), D.hair, { sh: 1.4, hl: TV.far ? null : [-1.8, -76.6, 1.6, 1] });
          tInkLine(c, (cc) => { cc.moveTo(-10.8, -65.6); cc.quadraticCurveTo(0, front ? -70.8 : -69.6, 10.8, -65.6); }, BAND, 1.5);
          if (front) toon(c, (cc) => { cc.moveTo(-5, -72.4); cc.quadraticCurveTo(-4.6, -66, 0, -66.2); cc.quadraticCurveTo(4.6, -66, 5, -72.4); cc.quadraticCurveTo(3.2, -68.8, 0, -68.6); cc.quadraticCurveTo(-3.2, -68.8, -5, -72.4); cc.closePath(); }, MOON, { sh: 0, lw: 1.2 });
          else toon(c, (cc) => { cc.moveTo(-1.2, -79.8); cc.lineTo(3.8, -70.6); cc.lineTo(2.4, -70); cc.closePath(); }, MOON, { sh: 0, lw: 1 });
        }
        return;
      }
      case 'winged_cap': {
        const CAP = '#B98B3E';
        if (layer === 'over') {
          if (front) {
            hairCapFront(c, D, false);
            toon(c, (cc) => { cc.moveTo(-11.8, -63); cc.quadraticCurveTo(-13, -77, 0, -77.2); cc.quadraticCurveTo(13, -77, 11.8, -63); cc.quadraticCurveTo(0, -67.4, -11.8, -63); cc.closePath(); }, CAP, { sh: 1.8, hl: [-5, -73, 3, 1.4, -0.3] });
          } else {
            toon(c, (cc) => { for (let i = -2; i <= 2; i++) circ(cc, i * 4.2, -52 + Math.abs(i) * 0.5, 2.6); }, D.hair, { sh: 0.6, lw: 1.2 });
            toon(c, (cc) => { cc.moveTo(-12.8, -55.6); cc.quadraticCurveTo(-13.6, -77.4, 0, -77.6); cc.quadraticCurveTo(13.6, -77.4, 12.8, -55.6); cc.quadraticCurveTo(0, -53, -12.8, -55.6); cc.closePath(); }, CAP, { sh: 2.2, hl: [-5, -71, 3.4, 2, -0.3] });
          }
          tLine(c, (cc) => { cc.moveTo(-12, front ? -64.6 : -58); cc.quadraticCurveTo(0, front ? -68.6 : -55.6, 12, front ? -64.6 : -58); }, '#8A6420', 1.3);
          toon(c, (cc) => { wingPath(cc, -11, -67, -1, 1.1, 0.3); wingPath(cc, 11, -67, 1, 1.1, 0.3); }, '#FFFFFF', { sh: 0, lw: 1.1 });
        }
        return;
      }
      case 'snake_crown': {
        const SN = '#5DAF5A';
        const angs = front ? [-2.95, -2.55, -2.1, -1.57, -1.04, -0.59, -0.19, 2.75, 0.39] : [-3.0, -2.6, -2.15, -1.57, -0.99, -0.54, -0.14, 2.6, 0.54];
        const ph = (P.ph || 0) * TAU;
        const heads = [];
        if (layer === 'over') {
          if (front) hairCapFront(c, D, false); else hairBack(c, D);
          tInkLine(c, (cc) => {
            angs.forEach((a, i) => {
              const wig = Math.sin(ph + i * 1.7) * 0.22, r0 = 9.4, r1 = i >= 7 ? 15 : 16.4;
              const bx = Math.cos(a) * r0, by = -61.5 + Math.sin(a) * r0;
              const mx = Math.cos(a + 0.3 + wig) * (r0 + r1) / 2, my = -61.5 + Math.sin(a + 0.3 + wig) * (r0 + r1) / 2;
              const hx = Math.cos(a - 0.08 + wig) * r1, hy = -61.5 + Math.sin(a - 0.08 + wig) * r1;
              cc.moveTo(bx, by); cc.quadraticCurveTo(mx, my, hx, hy);
              heads.push([hx, hy, a + wig]);
            });
          }, SN, 2.8);
          toon(c, (cc) => { for (const h of heads) ell(cc, h[0], h[1], 2.6, 2.1, h[2]); }, SN, { sh: 0, lw: 1.2 });
          if (!TV.far) { c.fillStyle = '#F2E25A'; c.beginPath(); for (const h of heads) { const nx = -Math.sin(h[2]), ny = Math.cos(h[2]); circ(c, h[0] + nx * 0.9 + Math.cos(h[2]) * 0.6, h[1] + ny * 0.9 + Math.sin(h[2]) * 0.6, 0.55); circ(c, h[0] - nx * 0.9 + Math.cos(h[2]) * 0.6, h[1] - ny * 0.9 + Math.sin(h[2]) * 0.6, 0.55); } c.fill(); }
        }
        return;
      }
      default: return;
    }
  }
  function toonHead(c, D, id, P, front) {
    toon(c, (cc) => cc.rect(-3.6, -55, 7.2, 7), D.skin, { sh: 1.2, lw: 1.6 });
    for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 10.4, -60, 2.8), D.skin, { sh: 0.8, lw: 1.6 });
    if (P.closeup) {
      // the close-up head: the cel tone without a clip, the lit part drawn as the lens of the head and its offset copy
      const r = 10.6, dx = -0.6 * 2.4, dy = -2.4, dl = Math.hypot(dx, dy), ad = Math.atan2(dy, dx), s1 = Math.acos(dl / (2 * r));
      const col = tc(D.skin);
      c.beginPath(); circ(c, 0, -61, r); c.fillStyle = celOf(col); c.fill();
      c.beginPath(); c.arc(0, -61, r, ad - s1, ad + s1); c.arc(dx, -61 + dy, r, Math.PI + ad - s1, Math.PI + ad + s1); c.closePath();
      c.fillStyle = col; c.fill();
      c.beginPath(); circ(c, 0, -61, r); c.strokeStyle = tink(); c.lineWidth = TLW * TLWK; c.stroke();
    } else toon(c, (cc) => circ(cc, 0, -61, 10.6), D.skin, { sh: 2.4, hl: front ? [-4.4, -66, 3, 2, -0.4] : null });
    if (front && D.ownFace) { /* drawn by the head key */ }
    else if (front && P.closeup && D.key !== 'war_lord') closeupFace(c, D, P.closeup);
    else if (front) toonFace(c, D, P);
    toonKey(c, D, id, 'over', front, P);
  }
  function renderToon(c, id, view, P) {
    const D = TOON[id];
    if (!D) return renderToonFallback(c, view, P);
    const front = view === 'front';
    const bw = D.build;
    c.save();
    if (P.fit) { c.translate(P.fit.dx, P.fit.dy || 0); c.scale(P.fit.s, P.fit.s); }   // DUEL §1.2: fitted into the 80 × 120 u box
    c.translate(P.bx || 0, P.by || 0);
    if (P.tilt) c.rotate(P.tilt);
    c.scale(D.h * (P.sx || 1), D.h * (P.sy || 1));
    c.lineJoin = 'round'; c.lineCap = 'round';
    let arms = P.arms || [];
    const before = (A) => A.under != null ? !!A.under : !front && A.fwd;
    // GODS §1.7: Zeus keeps his bolt and Hermes his caduceus in hand on the run; a shield rides the off arm while the
    // weapon hand holds the prop (and is slung on the back otherwise)
    if (D.hold && (P.run != null || P.jump) && arms.length && !arms.some((A) => A.prop)) arms = [Object.assign({}, arms[0], { prop: true })].concat(arms.slice(1));
    const shieldArm = D.offProp && arms.length > 1 && arms[0].prop && !P.closeup ? arms[1] : null;
    const armDraw = (A) => {
      toonArm(c, D, A, bw, front, P);
      if (A === shieldArm || (P.lord && A === arms[1])) { const g = armGeo(A, bw); if (P.lord) { if (P.shield > 0) lordShield(c, g.hx, g.hy - 1, 11.4 * P.shield); } else drawRoundShield(c, g.hx, g.hy - 1, 9.2, D.offProp); }
    };
    if (front) toonKey(c, D, id, 'back', true, P);
    if (front) slungKit(c, D, P, true);
    for (const A of arms) if (before(A)) armDraw(A);
    if (!P.ghost && !P.closeup) toonLegs(c, D, P, bw, 'under', !front);
    toonTorso(c, D, P, bw, front);
    if (P.slungClub && front) { /* the club is on the far side of the body */ }
    if (!front && !P.ghost && D.key !== 'lion') {
      // a short chlamys over the back in the second colour, pinned at the shoulders (P.flare: streaming out)
      const fl = Math.sin((P.ph || 0) * TAU) * 1.6 + (P.run != null ? 1.2 : 0), fx = (P.flare || 0) * 7;
      toon(c, (cc) => {
        cc.moveTo(-12.4 * bw, -49); cc.quadraticCurveTo(0, -52.4, 12.4 * bw, -49); cc.lineTo(13 * bw + fl * 0.3 + fx, -29 + fl - fx * 0.6);
        cc.quadraticCurveTo(6, -25 - fl * 0.5 - fx, 0, -28 + fl * 0.3 - fx * 0.4); cc.quadraticCurveTo(-6, -25 + fl * 0.5 - fx, -13 * bw - fl * 0.3 - fx, -29 - fl - fx * 0.6); cc.closePath();
      }, D.cape || D.cloth2, { sh: 2.6, hl: [-6, -44, 3, 1.6] });
      for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 9.6 * bw, -48, 2), D.belt, { sh: 0, lw: 1.2 });
    }
    // the lion pelt hangs to the knees: a heel kicked toward the camera is drawn over it (PLAYTEST1 §4.1)
    const lateOver = !front && D.key === 'lion';
    if (!P.ghost && !P.closeup && !lateOver) toonLegs(c, D, P, bw, 'over', !front);
    if (P.headDrop) c.translate(0, P.headDrop);
    toonHead(c, D, id, P, front);
    if (!front) toonKey(c, D, id, 'back', false, P);
    if (P.headDrop) c.translate(0, -P.headDrop);
    if (!P.ghost && !P.closeup && lateOver) toonLegs(c, D, P, bw, 'over', !front);
    if (!front) slungKit(c, D, P, false);
    for (const A of arms) if (!before(A)) armDraw(A);
    c.restore();
    if (P.shade) {
      // DUEL §1.1: a Shade's feet fade out (baked once into the sprite)
      c.save();
      c.globalCompositeOperation = 'destination-out';
      const g = c.createLinearGradient(0, -30, 0, 4);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.96)');
      c.fillStyle = g; c.fillRect(-70, -30, 140, 40);
      c.restore();
    }
    const e1 = tPt(D, P, -4.3, -60.4), e2 = tPt(D, P, 4.3, -60.4);
    // hand: the weapon hand (x, y), the weapon's screen angle and the off hand, for the reveal's effects
    let hand = null;
    if (arms.length > 1) {
      const A = arms.find((q) => q.prop) || arms[0], B = arms.find((q) => q !== A) || A, g = armGeo(A, bw), g2 = armGeo(B, bw), a = tPt(D, P, g.hx, g.hy), f2 = tPt(D, P, g2.hx, g2.hy);
      hand = [a[0], a[1], g.ang + (P.tilt || 0), f2[0], f2[1]];
    }
    let tip = null;
    if (P.spear && arms[0]) { const g = armGeo(arms[0], bw), S = P.spear, d = 78 * S.k - S.g * S.k + 9 * (S.big || 1); tip = tPt(D, P, g.hx + Math.cos(S.a) * d, g.hy + Math.sin(S.a) * d); }
    return { eyes: front ? [e1[0], e1[1], e2[0], e2[1]] : null, head: tPt(D, P, 0, -61), hand, tip };
  }
  // §2.4: an unknown id with a view draws a palette-coloured outlined capsule, 60 u tall, with eyes in front
  function renderToonFallback(c, view, P) {
    c.save();
    c.translate(0, P.by || 0);
    const col = ((G.DATA && G.DATA.CARTOON && G.DATA.CARTOON.palette) || {}).stone || '#C7C1D9';
    toon(c, (cc) => { cc.moveTo(-12, -12); cc.lineTo(-12, -48); cc.arc(0, -48, 12, Math.PI, 0); cc.lineTo(12, -12); cc.arc(0, -12, 12, 0, Math.PI); cc.closePath(); }, col, { sh: 3, hl: [-5, -50, 3, 4] });
    if (view === 'front') for (const sd of [-1, 1]) { toon(c, (cc) => ell(cc, sd * 4.4, -46, 2.8, 3.4, 0), '#FFFFFF', { sh: 0, lw: 1.3, raw: true }); c.fillStyle = TINK; c.beginPath(); circ(c, sd * 4.4 + 0.5, -45.4, 1.3); c.fill(); }
    c.restore();
    return { eyes: view === 'front' ? [-4.4, -46, 4.4, -46] : null, head: [0, -46] };
  }

  // ---- props ------------------------------------------------------------------------------------
  function drawToonClub(c, x, y, ang, s, tint) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
    toon(c, (cc) => { cc.moveTo(-3, -2.4); cc.quadraticCurveTo(12, -4.6, 24, -6.2); cc.arc(24.6, 0, 6.2, -Math.PI / 2, Math.PI / 2); cc.quadraticCurveTo(12, 4.6, -3, 2.4); cc.closePath(); }, tint || '#A8642E', { sh: 1.8, hl: [13, -2.4, 5, 1.1] });
    if (!TV.far) toon(c, (cc) => { circ(cc, 18, -4, 1.3); circ(cc, 25, 3.6, 1.3); circ(cc, 11, 2.6, 1.1); }, tint ? dk(tint, 0.45) : '#6E3A18', { sh: 0, lw: 0.9 });
    c.restore();
  }
  function drawToonJar(c, x, y, s, tint) {
    c.save(); c.translate(x, y); c.scale(s, s);
    toon(c, (cc) => { cc.moveTo(-5, -20); cc.quadraticCurveTo(-12, -17, -11, -9); cc.quadraticCurveTo(-10, 0, 0, 0); cc.quadraticCurveTo(10, 0, 11, -9); cc.quadraticCurveTo(12, -17, 5, -20); cc.closePath(); }, tint || '#D2693A', { sh: 2, hl: [-5, -12, 2, 3] });
    toon(c, (cc) => ell(cc, 0, -20.4, 6.6, 2.2, 0), '#B0502A', { sh: 0, lw: 1.4 });
    tLine(c, (cc) => { cc.moveTo(-10.4, -11); cc.quadraticCurveTo(0, -8.4, 10.4, -11); }, '#2A1A20', 1.6);
    c.restore();
  }
  function drawToonLyre(c, x, y, s, tint) {
    c.save(); c.translate(x, y); c.scale(s, s);
    const G1 = tint || '#FFD66B';
    tInkLine(c, (cc) => { cc.moveTo(-4, 0); cc.quadraticCurveTo(-11, -8, -9, -20); cc.quadraticCurveTo(-8, -25, -11, -27); }, G1, 2.6);
    tInkLine(c, (cc) => { cc.moveTo(4, 0); cc.quadraticCurveTo(11, -8, 9, -20); cc.quadraticCurveTo(8, -25, 11, -27); }, G1, 2.6);
    tInkLine(c, (cc) => { cc.moveTo(-9.4, -21); cc.lineTo(9.4, -21); }, G1, 1.8);
    if (!TV.far) tLine(c, (cc) => { for (const sx of [-3, -1, 1, 3]) { cc.moveTo(sx, -1); cc.lineTo(sx * 1.4, -21); } }, '#FFF6D0', 0.6, true);
    toon(c, (cc) => ell(cc, 0, 0, 6.6, 3.4, 0), '#B87A3A', { sh: 1, lw: 1.6 });
    c.restore();
  }
  // DUEL §4.4: a relic's decal, a small inked mark stamped on the held weapon (art_fx draws it on projectiles)
  function drawDecal(c, id, x, y, r) {
    c.save(); c.translate(x, y);
    const o = { sh: 0, lw: 0.9 };
    switch (id) {
      case 'oak_leaf':
        toon(c, (cc) => { cc.moveTo(0, -r); for (let i = 0; i < 3; i++) { const yy = -r + (i + 0.5) * r * 0.62; cc.quadraticCurveTo(r * 0.9, yy - r * 0.2, r * 0.45, yy + r * 0.12); } cc.lineTo(0, r); for (let i = 2; i >= 0; i--) { const yy = -r + (i + 0.5) * r * 0.62; cc.lineTo(-r * 0.45, yy + r * 0.12); cc.quadraticCurveTo(-r * 0.9, yy - r * 0.2, 0, yy - r * 0.3); } cc.closePath(); }, '#7CC24C', o);
        break;
      case 'wing':
        toon(c, (cc) => { cc.moveTo(-r, r * 0.4); cc.quadraticCurveTo(-r * 0.6, -r, r, -r * 0.8); cc.quadraticCurveTo(r * 0.5, -r * 0.2, r * 0.7, r * 0.1); cc.quadraticCurveTo(r * 0.1, 0, r * 0.3, r * 0.5); cc.quadraticCurveTo(-r * 0.3, r * 0.3, -r, r * 0.4); cc.closePath(); }, '#F4FCFF', o);
        break;
      case 'serpent_coil':
        tInkLine(c, (cc) => { cc.moveTo(-r, r * 0.8); cc.quadraticCurveTo(-r, -r * 0.2, 0, -r * 0.2); cc.quadraticCurveTo(r * 0.9, -r * 0.2, r * 0.6, r * 0.5); cc.quadraticCurveTo(r * 0.2, r, -r * 0.1, r * 0.3); cc.lineTo(r * 0.4, -r * 0.9); }, '#62C24C', r * 0.36);
        break;
      case 'star': toon(c, (cc) => star(cc, 0, 0, r, r * 0.45, 5), '#FFE45E', o); break;
      case 'flame':
        toon(c, (cc) => { cc.moveTo(0, -r * 1.1); cc.quadraticCurveTo(r * 0.3, -r * 0.3, r * 0.8, -r * 0.2); cc.quadraticCurveTo(r, r * 0.8, 0, r); cc.quadraticCurveTo(-r, r * 0.8, -r * 0.7, 0); cc.quadraticCurveTo(-r * 0.4, -r * 0.4, 0, -r * 1.1); cc.closePath(); }, '#FF8A2E', o);
        break;
      case 'moon':
        toon(c, (cc) => { cc.arc(0, 0, r, Math.PI * 0.3, Math.PI * 1.7); cc.arc(r * 0.45, 0, r * 0.78, Math.PI * 1.55, Math.PI * 0.45, true); cc.closePath(); }, '#E8F0F5', o);
        break;
      case 'bull_head':
        toon(c, (cc) => { cc.moveTo(-r, -r * 0.7); cc.quadraticCurveTo(-r * 0.9, -r * 0.1, -r * 0.4, -r * 0.1); cc.lineTo(-r * 0.35, r * 0.6); cc.quadraticCurveTo(0, r * 1.05, r * 0.35, r * 0.6); cc.lineTo(r * 0.4, -r * 0.1); cc.quadraticCurveTo(r * 0.9, -r * 0.1, r, -r * 0.7); cc.quadraticCurveTo(r * 0.5, -r * 0.35, 0, -r * 0.35); cc.quadraticCurveTo(-r * 0.5, -r * 0.35, -r, -r * 0.7); cc.closePath(); }, '#F4F1EA', o);
        break;
      case 'lyre_string':
        tInkLine(c, (cc) => { cc.moveTo(-r * 0.7, -r); cc.quadraticCurveTo(-r * 0.9, r * 0.7, 0, r * 0.8); cc.quadraticCurveTo(r * 0.9, r * 0.7, r * 0.7, -r); }, '#FFD66B', r * 0.3);
        tLine(c, (cc) => { cc.moveTo(0, -r * 0.8); cc.lineTo(0, r * 0.7); }, '#FFF6D0', r * 0.16, true);
        break;
      case 'jar_spout':
        toon(c, (cc) => { cc.moveTo(-r * 0.4, -r); cc.lineTo(r * 0.4, -r); cc.quadraticCurveTo(r, -r * 0.3, r * 0.7, r * 0.6); cc.quadraticCurveTo(0, r * 1.1, -r * 0.7, r * 0.6); cc.quadraticCurveTo(-r, -r * 0.3, -r * 0.4, -r); cc.closePath(); }, '#E8A848', o);
        break;
      // GODS §8: the five new relic decals
      case 'bolt':
        toon(c, (cc) => { cc.moveTo(r * 0.3, -r); cc.lineTo(-r * 0.55, r * 0.1); cc.lineTo(-r * 0.02, r * 0.1); cc.lineTo(-r * 0.35, r); cc.lineTo(r * 0.6, -r * 0.2); cc.lineTo(r * 0.06, -r * 0.2); cc.lineTo(r * 0.45, -r); cc.closePath(); }, '#FFD23F', o);
        break;
      case 'wave':
        tInkLine(c, (cc) => { for (const yy of [-r * 0.35, r * 0.45]) { cc.moveTo(-r, yy + r * 0.2); cc.quadraticCurveTo(-r * 0.5, yy - r * 0.45, 0, yy); cc.arc(-r * 0.05, yy + r * 0.2, r * 0.2, -Math.PI * 0.4, Math.PI * 0.9); cc.moveTo(0, yy); cc.quadraticCurveTo(r * 0.5, yy + r * 0.35, r, yy - r * 0.1); } }, '#5EC8F0', r * 0.26);
        break;
      case 'helm':
        toon(c, (cc) => { cc.moveTo(-r * 0.75, r * 0.85); cc.lineTo(-r * 0.85, -r * 0.1); cc.quadraticCurveTo(-r * 0.8, -r * 0.95, r * 0.1, -r * 0.95); cc.quadraticCurveTo(r * 0.85, -r * 0.9, r * 0.85, -r * 0.05); cc.lineTo(r * 0.2, r * 0.05); cc.lineTo(r * 0.2, r * 0.45); cc.lineTo(r * 0.6, r * 0.85); cc.closePath(); }, '#D4A24A', o);
        tLine(c, (cc) => { cc.moveTo(-r * 0.7, -r * 0.75); cc.quadraticCurveTo(-r * 0.2, -r * 1.35, r * 0.6, -r * 0.8); }, '#C0392B', r * 0.24, true);
        break;
      case 'owl':
        toon(c, (cc) => ell(cc, 0, 0, r * 0.95, r * 0.8, 0), '#A88A5C', o);
        c.beginPath(); circ(c, -r * 0.4, -r * 0.08, r * 0.34); circ(c, r * 0.4, -r * 0.08, r * 0.34); c.fillStyle = '#FFF4D6'; c.fill(); c.strokeStyle = TINK; c.lineWidth = Math.max(0.6, r * 0.12); c.stroke();
        c.beginPath(); circ(c, -r * 0.4, -r * 0.08, r * 0.13); circ(c, r * 0.4, -r * 0.08, r * 0.13); c.fillStyle = TINK; c.fill();
        c.beginPath(); c.moveTo(-r * 0.12, r * 0.22); c.lineTo(r * 0.12, r * 0.22); c.lineTo(0, r * 0.55); c.closePath(); c.fillStyle = '#F0A030'; c.fill();
        break;
      case 'gorgon':
        tInkLine(c, (cc) => { for (let i = 0; i < 4; i++) { const a = -Math.PI * 0.85 + i * Math.PI * 0.57, ca = Math.cos(a), sa = Math.sin(a); cc.moveTo(ca * r * 0.5, sa * r * 0.5); cc.quadraticCurveTo(ca * r * 0.8 - sa * r * 0.3, sa * r * 0.8 + ca * r * 0.3, ca * r * 1.05, sa * r * 1.05); } }, '#62C24C', r * 0.2);
        toon(c, (cc) => circ(cc, 0, 0, r * 0.55), '#C8E6A0', o);
        c.beginPath(); circ(c, -r * 0.2, -r * 0.05, r * 0.08); circ(c, r * 0.2, -r * 0.05, r * 0.08); c.fillStyle = TINK; c.fill();
        break;
      default: if (id) toon(c, (cc) => circ(cc, 0, 0, r * 0.8), '#FFF4D6', o);
    }
    c.restore();
  }
  function drawToonPelta(c, x, y, ang, col) {
    // the Amazon pelta: a crescent shield with two lobes and a bronze boss
    c.save(); c.translate(x, y); c.rotate(ang + Math.PI / 2);
    toon(c, (cc) => {
      cc.moveTo(-12, -6); cc.quadraticCurveTo(-14, 9, 0, 11); cc.quadraticCurveTo(14, 9, 12, -6);
      cc.quadraticCurveTo(8, -2, 5, -7); cc.quadraticCurveTo(0, -1.5, -5, -7); cc.quadraticCurveTo(-8, -2, -12, -6); cc.closePath();
    }, col || '#3E8EE0', { sh: 2, hl: [-6, 2, 2.4, 3, 0.3] });
    toon(c, (cc) => circ(cc, 0, 3, 2.6), '#E0A84A', { sh: 0.6, lw: 1.2 });
    c.restore();
  }
  const GOD_PROPS = ['bolt', 'trident', 'bident', 'spear', 'sword', 'sun_bow', 'silver_bow', 'caduceus', 'harpe', 'gaze'];
  function toonProp(c, D, g, front, P) {
    const x = g.hx, y = g.hy;
    // a held god prop (Zeus' bolt, Hermes' staff) is carried raised while running, so the stride swing never throws
    // it outside the 80 × 120 u run box
    const pa = D.hold && P && (P.run != null || P.jump) ? -Math.PI / 2 + (x < 0 ? -0.35 : 0.35) : g.ang;
    const tint = P && P.propTint ? P.propTint : null;
    const prop = P && P.duelProp && D.duelProp ? D.duelProp : D.prop;
    let dx = x, dy = y;   // where the relic decal goes
    switch (prop) {
      case 'club': drawToonClub(c, x, y, pa, 1, tint); dx = x + Math.cos(pa) * 22; dy = y + Math.sin(pa) * 22; break;
      case 'bow': {
        c.save(); c.translate(x, y); c.rotate(pa);
        tInkLine(c, (cc) => { cc.moveTo(-2, -16); cc.quadraticCurveTo(9, 0, -2, 16); }, tint || '#B87A3A', 2.4);
        tLine(c, (cc) => { cc.moveTo(-2, -16); cc.lineTo(-2, 16); }, '#F4F1EA', 0.8, true);
        c.restore(); dx = x + Math.cos(pa) * 4; dy = y + Math.sin(pa) * 4; break;
      }
      case 'flame': {
        toon(c, (cc) => { cc.moveTo(x - 5, y - 2); cc.quadraticCurveTo(x - 6, y - 10, x, y - 17); cc.quadraticCurveTo(x + 1, y - 10, x + 4, y - 12); cc.quadraticCurveTo(x + 7, y - 5, x + 5, y - 2); cc.quadraticCurveTo(x, y + 2, x - 5, y - 2); cc.closePath(); }, tint || '#C86BFF', { sh: 0, lw: 1.6, raw: TV.thrall });
        toon(c, (cc) => ell(cc, x, y - 5, 2.4, 3.6, 0), '#F4D8FF', { sh: 0, lw: 0, raw: true });
        dx = x + 6; dy = y + 1; break;
      }
      case 'wand': {
        c.save(); c.translate(x, y); c.rotate(pa);
        tInkLine(c, (cc) => { cc.moveTo(-3, 0); cc.lineTo(17, 0); }, tint || '#E8F0F5', 1.8);
        toonStar(c, 19, 0, 4.2, '#7CFFE6');
        c.restore(); dx = x + Math.cos(pa) * 9; dy = y + Math.sin(pa) * 9 - 3; break;
      }
      case 'labrys': {
        c.save(); c.translate(x, y); c.rotate(pa);
        tInkLine(c, (cc) => { cc.moveTo(-4, 0); cc.lineTo(22, 0); }, '#8A5A2A', 2.4);
        toon(c, (cc) => { cc.moveTo(18, -1); cc.quadraticCurveTo(13, -9, 19, -14); cc.quadraticCurveTo(22, -8, 24, -1); cc.quadraticCurveTo(22, 8, 19, 14); cc.quadraticCurveTo(13, 9, 18, 1); cc.closePath(); }, tint || '#D8DEE8', { sh: 1.4, hl: [17, -7, 1.4, 2] });
        c.restore(); dx = x + Math.cos(pa) * 19; dy = y + Math.sin(pa) * 19; break;
      }
      case 'pelta': drawToonPelta(c, x, y, pa, tint); dx = x; dy = y + 2; break;
      case 'spool': {
        toon(c, (cc) => circ(cc, x, y - 1, 5), tint || '#E0303A', { sh: 1.4, hl: [x - 1.8, y - 3, 1.4, 1] });
        if (!TV.far) tLine(c, (cc) => { cc.moveTo(x - 4, y - 3); cc.lineTo(x + 3, y + 2); cc.moveTo(x - 3, y + 2); cc.lineTo(x + 4, y - 3); }, '#A81E28', 0.9);
        tLine(c, (cc) => { cc.moveTo(x + 4, y); cc.quadraticCurveTo(x + 12, y + 8, x + 6, y + 18); }, tint || '#E0303A', 1.2);
        dx = x - 5; dy = y - 6; break;
      }
      case 'jar': drawToonJar(c, x, y + 8, 0.72, tint); dx = x; dy = y + 2; break;
      case 'lyre': drawToonLyre(c, x, y + 6, 0.8, tint); dx = x; dy = y - 4; break;
      case 'robe': {
        toon(c, (cc) => { cc.moveTo(x - 6, y - 3); cc.quadraticCurveTo(x, y - 7, x + 7, y - 3); cc.lineTo(x + 8, y + 12); cc.quadraticCurveTo(x + 2, y + 9, x - 1, y + 14); cc.quadraticCurveTo(x - 4, y + 8, x - 7, y + 11); cc.closePath(); }, tint || '#B86BFF', { sh: 1.6 });
        tLine(c, (cc) => { cc.moveTo(x - 6.6, y + 9); cc.quadraticCurveTo(x - 3, y + 6, x - 1, y + 12); }, '#FFD23F', 1.2);
        dx = x + 1; dy = y + 5; break;
      }
      // ---- GODS §1.7 ----
      case 'bolt': drawBolt(c, x - Math.cos(pa) * 6, y - Math.sin(pa) * 6, pa, 24, 3.3, tint); dx = x + Math.cos(pa) * 7; dy = y + Math.sin(pa) * 7; break;
      case 'trident': drawPole(c, x - Math.cos(pa) * 10, y - Math.sin(pa) * 10, pa, 26, 'trident', tint); dx = x + Math.cos(pa) * 18; dy = y + Math.sin(pa) * 18; break;
      case 'bident': drawPole(c, x - Math.cos(pa) * 10, y - Math.sin(pa) * 10, pa, 24, 'bident', tint); dx = x + Math.cos(pa) * 16; dy = y + Math.sin(pa) * 16; break;
      case 'spear': drawPole(c, x - Math.cos(pa) * 10, y - Math.sin(pa) * 10, pa, 26, 'spear', tint); dx = x + Math.cos(pa) * 18; dy = y + Math.sin(pa) * 18; break;
      case 'lord_weapon': if (P.spear) drawLordWeapon(c, x, y, P.spear, D.key); return;
      case 'great_spear': if (P.spear) drawGreatSpear(c, x, y, P.spear); return;
      case 'sword': drawSword(c, x, y, pa, tint); dx = x + Math.cos(pa) * 11; dy = y + Math.sin(pa) * 11; break;
      case 'sun_bow': {
        drawToonBowAt(c, x, y, pa, tint || '#F2C14E', false);
        if (!TV.far) toon(c, (cc) => circ(cc, x + Math.cos(pa) * 6.5, y + Math.sin(pa) * 6.5, 2.2), '#FFD23F', { sh: 0, lw: 1 });
        dx = x + Math.cos(pa) * 4; dy = y + Math.sin(pa) * 4; break;
      }
      case 'silver_bow': drawToonBowAt(c, x, y, pa, tint || '#C9D6E8', true); dx = x + Math.cos(pa) * 5; dy = y + Math.sin(pa) * 5; break;
      case 'caduceus': drawCaduceus(c, x, y, pa, 1.15, tint); dx = x + Math.cos(pa) * 9; dy = y + Math.sin(pa) * 9; break;
      case 'harpe': drawHarpe(c, x, y, pa, tint); dx = x + Math.cos(pa) * 12; dy = y + Math.sin(pa) * 12; break;
      case 'gaze': {
        // Medusa's raised hand: a gold-green glint of the stone gaze
        toon(c, (cc) => ell(cc, x + Math.cos(pa) * 3, y + Math.sin(pa) * 3 - 1, 4.4, 2.6, 0), tint || '#C9F27A', { sh: 0, lw: 1.2 });
        c.fillStyle = TINK; c.beginPath(); ell(c, x + Math.cos(pa) * 3, y + Math.sin(pa) * 3 - 1, 0.7, 2.2, 0); c.fill();
        dx = x; dy = y + 4; break;
      }
      default: return;
    }
    // GODS §2: a god's relic also ties an inked pennant in its tint to the weapon (the new props are slim, so the
    // decal alone would barely show) and stamps a larger decal
    const godProp = GOD_PROPS.indexOf(prop) >= 0;
    if (godProp && P && P.decal && tint && !TV.far) {
      // tied just above the hand and hanging down, so it never widens the pose's box
      const bx = x + (dx - x) * 0.62, by = y + (dy - y) * 0.62, sx = bx < 0 ? 1 : -1;
      toon(c, (cc) => { cc.moveTo(bx - 1.8, by); cc.lineTo(bx + 1.8, by); cc.quadraticCurveTo(bx + sx * 2.6 + 2, by + 5, bx + sx * 2.4 + 2.2, by + 10); cc.lineTo(bx + sx * 1.4, by + 7.6); cc.lineTo(bx + sx * 0.4 - 2, by + 10.4); cc.quadraticCurveTo(bx - 2.4, by + 5, bx - 1.8, by); cc.closePath(); }, tint, { sh: 0, lw: 1.2 });
    }
    if (P && P.decal && !TV.far) drawDecal(c, P.decal, dx, dy, godProp ? 4.2 : 3.6);
  }

  // ---- figure sprites and drawRunner with a view --------------------------------------------------
  // DUEL §1.2: the on-foot sprite box (≤ 80 × 120 u; the seated/rider box stays TFIG_BOX)
  const RUN_BOX = { x0: -40, y0: -114, w: 80, h: 120 };
  // o: {onFoot, guard, tint: '#hex' (the held weapon recoloured), decal: decalId}
  // DUEL §1.2: every on-foot pose fits the 80 × 120 u sprite box. The pose is measured once (an unclipped probe
  // render at 2 px/u); a pose that overruns first swings its arms toward the vertical, shrinks the held prop and eases
  // its lean, then any rest is taken by a small sideways shift and a uniform scale about the feet. Cached per pose.
  const FIT = new Map();
  const FIT_LIM = { x: 38.5, y0: -112.5, y1: 5 };
  let fitCv = null;
  function probeBox(id, view, P) {
    const K = 2, W = 220, H = 230, OX = 110, OY = 170;   // x −110..110 u, y −170..60 u
    if (!fitCv) fitCv = makeCanvas(W * K, H * K);
    const c = fitCv.getContext('2d', { willReadFrequently: true });   // read back once per new pose
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W * K, H * K);
    c.setTransform(K, 0, 0, K, OX * K, OY * K);
    withToon('n', TOL, () => renderToon(c, id, view, P));
    c.setTransform(1, 0, 0, 1, 0, 0);
    const d = c.getImageData(0, 0, W * K, H * K).data;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let y = 0; y < H * K; y++) {
      const row = y * W * K * 4;
      for (let x = 0; x < W * K; x++) {
        if (d[row + x * 4 + 3] <= 8) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return null;
    return [x0 / K - OX, y0 / K - OY, (x1 + 1) / K - OX, (y1 + 1) / K - OY];
  }
  function footPose(id, anim, k, view, o) {
    const guardOn = !!(o && o.guard);
    const P = toonPose(id, anim, k, view, { onFoot: true, guard: guardOn, up: !!(o && o.up), armed: !!(o && o.armed) });
    if (o && o.armed) { if (anim === 'strike' && k < 6) P.duelProp = false; return P; }   // BOSSES2 PA: a boss's figure has the larger box and needs no fitting; Penthesilea swings the axe, and only bashes with the shield
    if (anim === 'run' || anim === 'shade' || !TOON[id]) return P;   // the run cycle is drawn to fit
    const fk = id + '|' + view + '|' + anim + '|' + k + '|' + (guardOn ? 1 : 0);
    let F = FIT.get(fk);
    if (!F) {
      F = { rot: 0, pk: 1, tk: 1, by: 0, fit: null };
      const fits = (b) => b[0] >= -FIT_LIM.x && b[2] <= FIT_LIM.x && b[1] >= FIT_LIM.y0 && b[3] <= FIT_LIM.y1;
      let bb = probeBox(id, view, P);
      for (let it = 0; bb && !fits(bb) && it < 4; it++) {
        // the feet stay planted whatever P.by is, so a foot below the box comes from the lean: ease it
        if (bb[3] > FIT_LIM.y1 && anim !== 'killed') F.tk = Math.max(0.4, F.tk * 0.75);
        else if (bb[3] > FIT_LIM.y1) F.by -= bb[3] - FIT_LIM.y1 + 0.5;
        if (bb[0] < -FIT_LIM.x || bb[2] > FIT_LIM.x || bb[1] < FIT_LIM.y0) {
          F.rot = Math.min(1, F.rot + 0.3); F.pk = Math.max(0.7, F.pk * 0.9);
          if (anim !== 'killed') F.tk = Math.max(0.5, F.tk * 0.8);
        }
        applyFit(P, F, id, anim, k, view, guardOn);
        bb = probeBox(id, view, P);
      }
      if (bb && !fits(bb)) {
        const cx = (bb[0] + bb[2]) / 2, lim = anim === 'killed' ? 24 : 8;
        const dx = clamp(-cx, -lim, lim);
        const dy = Math.min(0, FIT_LIM.y1 - bb[3]);   // a foot still below the box: lift the whole figure
        const s = Math.min(1, FIT_LIM.x / Math.max(1e-3, -(bb[0] + dx)), FIT_LIM.x / Math.max(1e-3, bb[2] + dx), (FIT_LIM.y0 - dy) / Math.min(-1e-3, bb[1]));
        F.fit = { s: Math.max(0.5, s * 0.99), dx: dx * s, dy };
      }
      FIT.set(fk, F);
    }
    return applyFit(P, F, id, anim, k, view, guardOn);
  }
  function applyFit(P, F, id, anim, k, view, guardOn) {
    const base = toonPose(id, anim, k, view, { onFoot: true, guard: guardOn });
    P.by = (base.by || 0) + F.by;
    P.tilt = (base.tilt || 0) * F.tk;
    P.propK = F.pk;
    if (base.arms) P.arms = base.arms.map((A) => {
      if (!F.rot) return Object.assign({}, A);
      const t = Math.abs(A.a) > Math.PI / 2 ? Math.sign(A.a) * Math.PI : 0;
      return Object.assign({}, A, { a: lerp(A.a, t, F.rot * 0.6), e: (A.e || 0) * (1 - F.rot * 0.5) });
    });
    P.fit = F.fit;
    return P;
  }
  function figKey(id, view, anim, k, b, mode, seated, o) {
    const onFoot = !!(o && o.onFoot), guardOn = !!(o && o.guard), tint = o && o.tint, decal = o && o.decal;
    return (onFoot ? 'toon:' : 'toon:runner:') + id + ':' + view + ':' + anim + ':' + k + ':' + b + ':' + mode +
      (seated ? ':S' : '') + (onFoot ? ':F' : '') + (guardOn ? ':g' : '') + (o && o.up ? ':U' : '') + (o && o.armed ? ':A' : '') + (o && o.gear ? ':G' : '') + (tint || decal ? ':' + (tint || '') + '/' + (decal || '') : '');
  }
  // PLAYTEST1 §4.1: a live run draw (core passes s.runPhase) never renders more than one sprite per display frame: a
  // missing frame within RB_GAP_MS of another render draws the nearest cached frame (k ± 1, then further) and is
  // queued for the pre-warm instead
  function runFigNear(id, view, anim, k, b, mode, fo) {
    const key = figKey(id, view, anim, k, b, mode, false, fo);
    if (CACHE.has(key) || nowMs() - RB.t >= RB_GAP_MS) return toonFig(id, view, anim, k, b, mode, false, fo);
    const st = anim === 'shade' ? 2 : 1;
    for (let d = st; d <= RUN_N / 2; d += st) {
      for (const kk of [k - d, k + d]) {
        const k2 = ((kk % RUN_N) + RUN_N) % RUN_N;
        const e = cacheGet(figKey(id, view, anim, k2, b, mode, false, fo));
        if (e) { RB.near++; warmEnqueue(id, view, b, mode, fo, anim === 'shade' ? 'shade' : 'run'); warmStep(); return e; }
      }
    }
    return toonFig(id, view, anim, k, b, mode, false, fo);
  }
  function toonFig(id, view, anim, k, b, mode, seated, o) {
    const key = figKey(id, view, anim, k, b, mode, seated, o);
    const onFoot = !!(o && o.onFoot), tint = o && o.tint, decal = o && o.decal;
    return sprite(key, onFoot && !(o.up || o.armed) ? RUN_BOX : TFIG_BOX, b, (c) => {
      const P = onFoot ? footPose(id, anim, k, view, o) : toonPose(id, anim, k, view, o);
      if (seated) P.seated = true;
      if (tint) P.propTint = tint;
      if (decal) P.decal = decal;
      if (o && o.gear) P.gear = true;   // the club on his back in its relic's colour too
      if (onFoot && (mode === 's' || mode === 'sf')) P.shade = true;   // a Shade's feet fade out in every pose
      return withToon(mode, TOL, () => renderToon(c, id, view, P));
    });
  }
  // the chariot drawn last under this transform (core draws vehicle + runner in one item)
  let toonVeh = null;
  function toonVehAt(ctx, x, y) {
    const v = toonVeh;
    if (!v || !ctx.getTransform) return null;
    const m = ctx.getTransform();
    if (Math.abs(m.e - v.e) > 1.5 || Math.abs(m.f - v.f) > 1.5 || Math.abs(m.a - v.a) > 0.02 * Math.abs(v.a) + 1e-3) return null;
    if (Math.abs(x - v.x) > 30 || Math.abs(y - v.y) > 4) return null;
    return v;
  }
  // DUEL §1.2: the anim/frame a draw call asks for, on foot or on the old deck
  const SEATED_OF = { run: 'ride', strike: 'attack', cast: 'attack', dash: 'ride', knock: 'hurt', pose: 'freed', ult: 'ability', jump: 'ride' };
  const PROP_ANIMS = { attack: 1, ability: 1, strike: 1, cast: 1, dash: 1, pose: 1, ult: 1 };
  function runnerFrame(s, onFoot) {
    const t = num(s.t, 0);
    let anim = s.anim, guardOn = !!s.guard, k0 = null;
    if (POSE_ALIAS[anim]) { const A = POSE_ALIAS[anim]; guardOn = guardOn || A[2]; k0 = A[1]; anim = 'pose'; }
    // PLAYTEST2 I13.5: 'land' is the jump's crouch frame with a draw-time squash
    let land = false;
    if (anim === 'land') { land = true; anim = onFoot ? 'jump' : 'ride'; k0 = 0; }
    if (!ANIM_FRAMES[anim]) anim = onFoot ? 'run' : 'ride';
    if (s.ghost && anim === 'run') anim = 'shade';
    if (onFoot && anim === 'ride') anim = 'run';
    if (!onFoot && SEATED_OF[anim]) anim = SEATED_OF[anim];
    const at = clamp(num(s.animT, 0), 0, 1);
    let k = animFrame(anim, at, t);
    let phi = null;
    if (onFoot && (anim === 'run' || anim === 'shade')) {
      // PLAYTEST1 §4.1: 16 frames from the continuous phase (core's s.runPhase, else t × strideHz); Shades use 8
      phi = runPhaseOf(s);
      k = Math.floor(phi * RUN_N) % RUN_N;
      if (anim === 'shade') k &= ~1;
    } else if (anim === 'ult') {
      k = s.ultK != null ? clamp(Math.floor(num(s.ultK, 0)), 0, 3) : k;
    }
    else if (anim === 'strike') k = (clamp(Math.round(num(s.step, 1)), 1, 4) - 1) * 2 + k;
    else if (anim === 'dash') k = num(s.dashDir, 0) === 0 ? 1 : 0;   // frame 0 lateral (core mirrors it for left), 1 back
    else if (anim === 'pose') { if (k0 != null) k = k0; if (guardOn) k = 0; }
    if (land && anim === 'jump') k = 0;
    if (!onFoot && anim === 'freed' && k0 != null) k = k0 ? 4 : 1;
    return { anim, k, at, t, phi, land, guard: guardOn && anim === 'pose' && k === 0 };
  }
  function drawToonRunner(ctx, id, x, y, s) {
    const view = s.view === 'front' ? 'front' : 'back';
    const onFoot = s.onFoot !== false;           // DUEL: on foot whenever a view is set, unless told otherwise
    const F = runnerFrame(s, onFoot);
    const anim = F.anim, k = F.k, at = F.at, t = F.t;
    const sc = num(s.scale, 1);
    const onDeck = !onFoot;
    // PLAYTEST2 §1.3: a Shade in any pose (s.ghost with 'strike' / 'cast' while its weapon fires): the pale-gold tint, 0.55 alpha,
    // no rim, no thrall, no relic tint, no pre-warm of the full-colour run cycle
    const ghost = anim === 'shade' || !!s.ghost;
    let alpha = num(s.alpha, 1), dx = 0, dy = 0, rot = 0, gs = 1;
    if (ghost && anim !== 'shade') alpha *= 0.55;
    if (anim === 'shade') {
      alpha *= 0.55 * (s.animT == null ? 1 : clamp(at * 1.6, 0, 1));
      dy = onFoot ? 0 : Math.sin(t * 2.4 + id.length) * 2;
      if (s.animT != null && at < 1) dy += (1 - ease(at)) * 22;
    } else if (anim === 'killed') {
      // topples backward toward the camera: down the screen, growing, then gone
      const u = seg(at, 0.15, 1);
      if (view === 'back') { dy = u * u * 70; gs = 1 + 0.8 * ease(u); rot = -ease(u) * 0.9; }
      else { dy = u * u * 26 - Math.sin(u * Math.PI) * 10; rot = ease(u) * 1.1; }
      alpha *= 1 - seg(at, 0.8, 1);
    } else if (anim === 'freed') {
      if (s.animT != null && at >= 0.12 && at < 0.42) dy = -Math.sin(Math.PI * (at - 0.12) / 0.3) * 20;
    }
    if (alpha <= 0.005) return;
    const ps = pxScale(ctx) * sc * gs;
    const far = isFar(ps);
    const fam = 'r:' + id + ':' + view;
    const b = lockedHob(fam, ps);
    // a relic: the held weapon tinted and stamped (ATTACK's relic, SPECIAL's while casting the ability)
    let fo = null;
    if (onFoot) {
      fo = { onFoot: true, guard: F.guard };
      if ((PROP_ANIMS[anim] || s.gear) && !ghost) {   // s.gear: the prologue's hero shows his relic in every pose
        const btn = anim === 'ability' && !s.gear ? 'special' : 'attack';
        const tn = s.tint && typeof s.tint[btn] === 'string' ? s.tint[btn] : null, dc = s.relic && typeof s.relic[btn] === 'string' ? s.relic[btn] : null;
        if (tn) fo.tint = tn;
        if (dc) fo.decal = dc;
        if (s.gear) fo.gear = true;
      }
    }
    const mode = ghost ? (far ? 'sf' : 's') : (far ? 'f' : 'n');
    const seated = !!s.seated && !onFoot;
    // BOSSES2 PA: a throw that goes up at a flyer (s.aimUp 1 -> 0): the arm raised, the upper body leaning back
    const aimUp = onFoot && !ghost && (anim === 'run' || anim === 'cast' || anim === 'strike') ? clamp(num(s.aimUp, 0), 0, 1) : 0;
    if (aimUp > 0.12 && anim === 'run') { fo.up = true; if (s.tint && typeof s.tint.attack === 'string') fo.tint = s.tint.attack; if (s.relic && typeof s.relic.attack === 'string') fo.decal = s.relic.attack; }
    const liveRun = onFoot && (anim === 'run' || anim === 'shade') && typeof s.runPhase === 'number' && !s.exact;
    const e = fo && fo.up ? toonFig(id, view, anim, k & ~3, b, mode, false, fo) : liveRun ? runFigNear(id, view, anim, k, b, mode, fo) : toonFig(id, view, anim, k, b, mode, seated, fo);
    const vh = onDeck && anim !== 'shade' ? toonVehAt(ctx, x, y) : null;
    // PLAYTEST1 §4.1 / §5.3: continuous draw-time motion on top of the cached frame (body units, about the feet)
    let rdx = 0, rdy = 0, rrot = 0, rsy = 1, ultBlend = 0, ultAura = 0;
    const wsg = view === 'back' ? 1 : -1;
    // (only for a continuous phase from core, s.runPhase: a sheet or a t-driven draw shows the cached frame as it is)
    if (onFoot && F.phi != null && s.smooth !== false && typeof s.runPhase === 'number') {
      const Rz = runResidual(F.phi, k);
      rdx = Rz.dx * wsg; rdy = Rz.dy; rrot = Rz.rot * wsg; rsy = Rz.sy;
    } else if (onFoot && anim === 'ult') {
      const u = clamp(num(s.ultU, 0), 0, 1);
      const syOf = (kk) => { const K = ultKey(id, kk); return (K.sy || 1) * (1 - 0.1 * (K.lean || 0)); };
      if (k === 0) rsy = lerp(1, syOf(1) / syOf(0), ease(u));
      else rdy = -num(G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.settleU, 2) * Math.sin(u * Math.PI * 2.4) * Math.exp(-4 * u);
      if (k === 3) ultBlend = seg(u, 0.6, 1);
      const K = ultKey(id, k);
      ultAura = (K.aura ? 1 : k === 1 ? 0.5 : 0) * (k === 3 ? 1 - u : 1);
    }
    let rsx = 1;
    if (aimUp > 0) { rrot -= 0.09 * aimUp * wsg; rsy *= 1 + 0.03 * aimUp; }
    if (anim === 'jump' && onFoot) {   // continuous stretch over the 4 cached frames; the landing squash 1.15 x 0.85 springs back
      if (F.land) { const q = 1 - ease(at); rsx = 1 + 0.15 * q; rsy = 1 - 0.15 * q; }
      else rsy = k === 0 ? 1 - 0.08 * at * 10 : k === 1 ? 1.07 - 0.07 * seg(at, 0.1, 0.32) : k === 3 ? 1 + 0.05 * seg(at, 0.68, 1) : 1;
    }
    const lean = clamp(num(s.lean, 0), -1, 1);
    ctx.save();
    ctx.translate(x, y);
    if (vh && vh.sk) ctx.transform(1, 0, -vh.sk, 1, 0, 0);
    ctx.translate(dx, (onDeck ? -TDECK * sc : 0) + dy * sc);
    if (rot) ctx.rotate(rot);
    if (lean && !vh) ctx.rotate(lean * 0.12);
    ctx.scale(sc * gs, sc * gs);
    if (rdx || rdy) ctx.translate(rdx, rdy);
    if (rrot) ctx.rotate(rrot);
    if (rsy !== 1 || rsx !== 1) ctx.scale(rsx, rsy);
    ctx.globalAlpha *= alpha;
    if (ultAura > 0.01) {
      const p = 0.5 + 0.5 * Math.sin(t * 14);
      glow(ctx, 0, -50, 54 + p * 8, bannerOf(id), 0.6 * ultAura);
      glow(ctx, 0, -50, 28, '#FFF6D0', (0.3 + p * 0.2) * ultAura);
    }
    if (ultBlend > 0) {
      // the follow-through blends back into the run cycle over the sequence's last 0.1 s
      const phi = runPhaseOf(s), kr = Math.floor(phi * RUN_N) % RUN_N;
      const er = toonFig(id, view, 'run', kr, b, mode, false, { onFoot: true });
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * ultBlend; blit(ctx, er, 0, 0, 1);
      ctx.globalAlpha = ga * (1 - ultBlend); blit(ctx, e, 0, 0, 1);
      ctx.globalAlpha = ga;
    } else if (anim === 'ability') {
      const p = 0.5 + 0.5 * Math.sin(t * 9);
      glow(ctx, 0, -48, 52 + p * 8, bannerOf(id), 0.55);
      glow(ctx, 0, -48, 30, '#FFF6D0', 0.35 + p * 0.2);
    }
    if (!ultBlend && !(s.rim > 0 && !ghost && blitRim(ctx, e, 0, 0, 1, num(s.rim, 0)))) blit(ctx, e, 0, 0, 1);
    const thr = clamp(num(s.thrall, 0), 0, 1);
    if (thr > 0.01 && !ghost) {
      const et = toonFig(id, view, anim, k, b, far ? 'tf' : 't', seated, fo);
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * thr;
      blit(ctx, et, 0, 0, 1);
      ctx.globalAlpha = ga;
      const E = et.extra && et.extra.eyes;
      if (E) for (let i = 0; i < E.length; i += 2) glow(ctx, E[i], E[i + 1], 6, TEAL, thr);
    }
    const fl = clamp(num(s.flash, 0), 0, 1);
    if (fl > 0.01) {
      // fixer: in a duel (bucket lock on) the hit flash is the sprite's own white silhouette (one drawImage, built
      // from the cached sprite) instead of a white-flash twin rendered mid-fight for every frame that gets hit
      if (LOCK.on) blitFlash(ctx, e, 0, 0, 1, fl * FLASH_SIL_A);
      else {
        const ew = toonFig(id, view, anim, k, b, far ? 'wf' : 'w', seated, fo);
        const ga = ctx.globalAlpha; ctx.globalAlpha = ga * fl; blit(ctx, ew, 0, 0, 1); ctx.globalAlpha = ga;
      }
    }
    ctx.restore();
    if (vh && (anim !== 'killed' || at < 0.3)) drawToonCarRail(ctx, vh);
    if (onFoot && !ghost) { if (!far) { WARM.far = null; warmNote(id, view, b, mode, fo); } else { if (view === 'back') WARM.far = { id, b, fo }; warmStep(); } }   // on a phone held sideways he is always 'far' on the road: the queue goes on there too, or the boss scene pays for it
  }

  // ---- the chariot from behind: bronze car, two automaton horses ahead ------------------------------
  const TCAR_BOX = { x0: -42, y0: -56, w: 84, h: 60 };
  const TRAIL_BOX = { x0: -30, y0: -44, w: 60, h: 30 };
  const THORSE_BOX = { x0: -26, y0: -90, w: 52, h: 96 };
  const HB = '#E8A848', HBD = '#8A4A1E';
  function renderToonCar(c, f, banner) {
    // wheels edge-on (thin ellipses) with spinning spoke ticks; ticks repeat every quarter turn
    for (const sd of [-1, 1]) {
      const wx = sd * 32;
      toon(c, (cc) => ell(cc, wx, -15, 5.6, 15, 0), '#9A5A22', { sh: 1.6 });
      toon(c, (cc) => ell(cc, wx - sd * 0.6, -15, 3.2, 12.4, 0), '#F0B850', { sh: 0, lw: 1.4 });
      if (!TV.far) {
        tLine(c, (cc) => {
          for (let i = 0; i < 4; i++) {
            const th = (f / 8) * (Math.PI / 2) + i * Math.PI / 2;
            if (Math.cos(th) < 0) continue;
            const yy = -15 + Math.sin(th) * 13.4;
            cc.moveTo(wx - 5, yy); cc.lineTo(wx + 5, yy);
          }
        }, TINK, 1.6, true);
      }
      toon(c, (cc) => circ(cc, wx + sd * 5.6, -15, 2.8), '#F0B850', { sh: 0, lw: 1.4 });
    }
    // axle, deck and the curved breastwork ahead of the driver
    tInkLine(c, (cc) => { cc.moveTo(-31, -15); cc.lineTo(31, -15); }, '#7A4A1E', 3);
    toon(c, (cc) => { cc.moveTo(-21.4, -27); cc.lineTo(-21.4, -45); cc.quadraticCurveTo(0, -54, 21.4, -45); cc.lineTo(21.4, -27); cc.closePath(); }, HB, { sh: 2.4, hl: [-9, -46, 5, 1.4, -0.1] });
    tLine(c, (cc) => { cc.moveTo(-19, -42); cc.quadraticCurveTo(0, -50, 19, -42); }, banner, 2.6);
    toon(c, (cc) => { cc.moveTo(-27, -19); cc.lineTo(27, -19); cc.lineTo(23.6, -27.6); cc.lineTo(-23.6, -27.6); cc.closePath(); }, '#B5773A', { sh: 0 });
    // side panels
    for (const sd of [-1, 1]) {
      toon(c, (cc) => { cc.moveTo(sd * 27, -18.6); cc.lineTo(sd * 29.4, -40); cc.quadraticCurveTo(sd * 29, -47.6, sd * 22.4, -47); cc.lineTo(sd * 21.4, -27); cc.closePath(); }, HB, { sh: 2.2, hl: sd < 0 ? [-26, -40, 1.2, 3.4] : null });
      tLine(c, (cc) => { cc.moveTo(sd * 27.6, -24); cc.lineTo(sd * 28.6, -40); }, banner, 2.4);
    }
    return null;
  }
  // the rear panel, nearest the camera: drawn again over the runner's legs
  function renderToonRail(c, banner) {
    toon(c, (cc) => {
      cc.moveTo(-25.6, -19); cc.lineTo(-25.6, -36); cc.quadraticCurveTo(-25.6, -39.4, -22, -39.4);
      cc.lineTo(22, -39.4); cc.quadraticCurveTo(25.6, -39.4, 25.6, -36); cc.lineTo(25.6, -19); cc.closePath();
    }, HB, { sh: 2.6, hl: [-15, -36, 5, 1.2] });
    toon(c, (cc) => { if (cc.roundRect) cc.roundRect(-19, -34, 38, 9.4, 2.4); else cc.rect(-19, -34, 38, 9.4); }, banner, { sh: 1.6, lw: 1.8 });
    if (!TV.far) {
      // a meander band and the sun medallion
      tLine(c, (cc) => { for (let i = 0; i < 6; i++) { const x = -16 + i * 6.4; cc.moveTo(x, -27); cc.lineTo(x, -31.4); cc.lineTo(x + 3.6, -31.4); cc.lineTo(x + 3.6, -29); } }, '#FFF2D2', 1, true);
    }
    toon(c, (cc) => circ(cc, 0, -29.4, 4.2), '#FFD23F', { sh: 1, lw: 1.6 });
    toon(c, (cc) => { if (cc.roundRect) cc.roundRect(-11, -21.6, 22, 4.4, 1.4); else cc.rect(-11, -21.6, 22, 4.4); }, '#7A4A1E', { sh: 0, lw: 1.6 });
    return null;
  }
  // an automaton horse from behind: rump, tail, kicking hind legs, the head and ears beyond
  function renderToonHorse(c, f) {
    const ph = f / 8 * TAU;
    const bob = -Math.abs(Math.sin(ph)) * 2;
    c.translate(0, bob);
    // far front legs between the hind legs
    for (const sd of [-1, 1]) {
      const lift = Math.max(0, Math.sin(ph + (sd > 0 ? 0 : Math.PI) + 1.3));
      tLimb(c, [sd * 3.2, -24, sd * 3.4, -12 - lift * 4, sd * 3, -4 - lift * 7], 3.2, celOf(HB));
    }
    // neck and the back of the head with ears; the mane down the middle
    toon(c, (cc) => { cc.moveTo(-7.4, -42); cc.lineTo(-6, -62); cc.lineTo(6, -62); cc.lineTo(7.4, -42); cc.closePath(); }, HB, { sh: 1.6 });
    toon(c, (cc) => ell(cc, 0, -66, 7.6, 8.4, 0), HB, { sh: 1.6, hl: [-2.8, -70, 1.8, 1.4] });
    for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 2, -72); cc.lineTo(sd * 6.4, -82); cc.lineTo(sd * 7.2, -70); cc.closePath(); }, HB, { sh: 0.6, lw: 1.8 });
    toon(c, (cc) => { cc.moveTo(-3, -74); cc.quadraticCurveTo(0, -79, 3, -74); cc.lineTo(2.6, -46); cc.lineTo(-2.6, -46); cc.closePath(); }, HBD, { sh: 0.8, lw: 1.6 });
    // hind legs kicking: when a hoof is up its shoe shows
    for (const sd of [-1, 1]) {
      const lift = Math.max(0, Math.sin(ph + (sd > 0 ? Math.PI : 0)));
      const hy = -3 - lift * 11;
      tLimb(c, [sd * 8.6, -30, sd * 9.6, -16 - lift * 5, sd * 8.8, hy], 6.2, HB);
      toon(c, (cc) => ell(cc, sd * 8.8, hy + 1, 4.2, 2.6 + lift * 0.9, 0), '#4A3020', { sh: 0, lw: 1.6 });
      if (lift > 0.35) tLine(c, (cc) => { cc.moveTo(sd * 8.8 - 2.8, hy + 1.6); cc.quadraticCurveTo(sd * 8.8, hy - 1 - lift, sd * 8.8 + 2.8, hy + 1.6); }, '#DCD6E6', 1.3, true);
    }
    // rump: two lobes; rivets; the tail swishing over it
    toon(c, (cc) => { cc.moveTo(-16.6, -27); cc.quadraticCurveTo(-19.6, -47, -8, -50); cc.quadraticCurveTo(0, -52, 8, -50); cc.quadraticCurveTo(19.6, -47, 16.6, -27); cc.quadraticCurveTo(0, -19.6, -16.6, -27); cc.closePath(); }, HB, { sh: 3.4, hl: [-9, -43, 3.6, 2.6, -0.3] });
    if (!TV.far) {
      tLine(c, (cc) => { cc.moveTo(0, -48); cc.lineTo(0, -33); }, celOf(tc(HB)), 1.4, true);
      c.fillStyle = TINK; c.beginPath(); circ(c, -11, -39, 1); circ(c, 11, -39, 1); circ(c, -12, -31, 1); circ(c, 12, -31, 1); c.fill();
    }
    const tw = Math.sin(ph * 2) * 5;
    toon(c, (cc) => { cc.moveTo(-3, -44); cc.quadraticCurveTo(-4 + tw * 0.5, -32, -2 + tw, -18); cc.quadraticCurveTo(tw + 1, -16, 3 + tw, -18); cc.quadraticCurveTo(3 + tw * 0.4, -32, 3, -44); cc.closePath(); }, HBD, { sh: 1.2, lw: 2 });
    return null;
  }
  function drawToonVehicle(ctx, x, y, s) {
    const t = num(s.t, 0);
    let speed = num(s.speed, 150);
    if (speed > 0 && speed < 40) speed *= 10;
    const sc = num(s.scale, 1);
    const lean = clamp(s.lean != null ? num(s.lean, 0) : num(s.tilt, 0) / 0.2, -1, 1);
    const ps = pxScale(ctx) * sc;
    const far = isFar(ps);
    const b = hob(ps), mode = far ? 'f' : 'n';
    const banner = s.banner || bannerOf(s.runnerId || s.runner || s.id || 'alkaios');
    const flash = clamp(num(s.flash, 0), 0, 1), damage = clamp(num(s.damage, 0), 0, 1);
    const rate = clamp(2.3 * Math.max(30, speed) / 150, 1.4, 3.3);
    const gp = t * rate;
    const turn = t * Math.max(30, speed) / 15;            // wheel angle (radius 15)
    const wf = Math.floor(fract(turn / (Math.PI / 2)) * 8) % 8;
    const sk = Math.tan(lean * 10 * Math.PI / 180);
    const hx = lean * 8;
    const HX = 27, HY = -50;   // the team runs ahead, either side of the driver: higher up the screen and smaller
    const xray = !!s.xray, rim = xray ? 0 : num(s.rim, 0);
    const GA = ctx.globalAlpha;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    // contact shadows of the horses (core draws the car's own)
    if (!xray) {
      ctx.fillStyle = 'rgba(26,16,32,0.24)';
      ctx.beginPath(); ell(ctx, -HX + hx, HY + 1, 10, 3, 0); ell(ctx, HX + hx, HY + 1, 10, 3, 0); ctx.fill();
    }
    ctx.transform(1, 0, -sk, 1, 0, 0);
    // horses ahead (farther: higher up and smaller), the near-side one a quarter-beat behind
    // the x-ray pass (core redraws the hero over pursuers that hide it) draws only the car: the horses run ahead,
    // above the crowd behind, and half the cost goes
    const hs = [];
    for (const sd of (xray ? [] : [-1, 1])) {
      const f = Math.floor(fract(gp + (sd > 0 ? 0.27 : 0)) * 8) % 8;
      const e = sprite('toon:horse:chariot:back:gallop:' + f + ':' + b + ':' + mode, THORSE_BOX, b, (c) => withToon(mode, TOL, () => renderToonHorse(c, f)));
      hs.push([sd, f, e]);
    }
    // the pole and the reins to the driver's hands
    if (!xray) tInkLineCtx(ctx, (cc) => { cc.moveTo(0, -40); cc.quadraticCurveTo(hx * 0.5, -50, hx, -58); }, '#8A5A2A', 2.6);
    if (!xray) tInkLineCtx(ctx, (cc) => { cc.moveTo(-HX + hx + 6, -84); cc.quadraticCurveTo(hx, -80, HX + hx - 6, -84); }, '#C9862B', 2.2);
    for (const [sd, f, e] of hs) {
      ctx.save(); ctx.translate(sd * HX + hx, HY); ctx.scale(0.8, 0.8);
      if (!(rim && blitRim(ctx, e, 0, 0, 1, rim))) blit(ctx, e, 0, 0, 1);
      if (flash > 0) blitSil(ctx, e, 0, 0, 1, flash);
      const bob = -Math.abs(Math.sin(f / 8 * TAU)) * 2;
      glow(ctx, -6.6, -66 + bob, 4, '#FFB347', 0.45); glow(ctx, 6.6, -66 + bob, 4, '#FFB347', 0.45);
      ctx.restore();
    }
    ctx.strokeStyle = '#4A2E18'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath();
    for (const sd of (xray ? [] : [-1, 1])) { ctx.moveTo(sd * HX + hx - sd * 4, HY - 64 * 0.8); ctx.quadraticCurveTo(sd * 12 + hx * 0.5, -70, sd * 6, -TDECK - 34); }
    ctx.stroke();
    // the car
    const car = sprite('toon:car:chariot:back:wheel:' + wf + ':' + b + ':' + mode + ':' + banner, TCAR_BOX, b, (c) => withToon(mode, TOL, () => renderToonCar(c, wf, banner)));
    if (!(rim && blitRim(ctx, car, 0, 0, 1, rim))) blit(ctx, car, 0, 0, 1);
    if (flash > 0) blitSil(ctx, car, 0, 0, 1, flash);
    // the pennant on a pole at the right rear corner
    if (!xray) drawToonPennant(ctx, t, banner, speed);
    const rail = sprite('toon:car:chariot:back:rail:0:' + b + ':' + mode + ':' + banner, TRAIL_BOX, b, (c) => withToon(mode, TOL, () => renderToonRail(c, banner)));
    blit(ctx, rail, 0, 0, 1);
    if (flash > 0) blitSil(ctx, rail, 0, 0, 1, flash);
    // damage: cracks, then smoke
    if (damage > 0.25) {
      ctx.strokeStyle = TINK; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, -37); ctx.lineTo(-20, -32); ctx.lineTo(-22, -28); ctx.lineTo(-17, -24);
      if (damage > 0.5) { ctx.moveTo(26, -41); ctx.lineTo(22, -36); ctx.lineTo(25, -31); ctx.moveTo(8, -38); ctx.lineTo(11, -33); ctx.lineTo(9, -29); }
      ctx.stroke();
    }
    if (damage > 0.5 && !xray) {
      for (let i = 0; i < 3; i++) {
        const k = fract(t * 1.1 + i / 3);
        ctx.globalAlpha = GA * (1 - k) * 0.55 * (damage - 0.4);
        ctx.fillStyle = '#5A5260';
        ctx.beginPath(); circ(ctx, -14 + i * 14 + Math.sin(t * 3 + i) * 3, -40 - k * 34, 3 + k * 7); ctx.fill();
      }
      ctx.globalAlpha = GA;
    }
    // Shades: small ghosts floating beside the car
    const shades = Array.isArray(s.shades) ? s.shades.slice(-3) : [];
    const SP = [[-46, -2], [46, -2], [-60, 8]];
    for (let i = 0; i < shades.length; i++) {
      const sid = String(shades[shades.length - 1 - i]);
      const kk = Math.floor(fract(t * 2 + i * 0.37) * 8) % 8;
      const bs = hob(ps * 0.72);
      const e = toonFig(sid, 'back', 'shade', kk, bs, isFar(ps * 0.72) ? 'sf' : 's');
      ctx.save();
      ctx.translate(SP[i][0], SP[i][1] + Math.sin(t * 2.4 + i) * 2);
      ctx.scale(0.72, 0.72);
      ctx.globalAlpha *= 0.55;
      blit(ctx, e, 0, 0, 1);
      ctx.restore();
      glow(ctx, SP[i][0], SP[i][1] - 36, 18, '#CFEFFF', 0.18);
    }
    ctx.restore();
    // dust kicked up behind the wheels (screen space of this item, unskewed)
    ctx.save();
    ctx.translate(x, y); ctx.scale(sc, sc);
    for (let i = 0; i < (xray ? 0 : 4); i++) {
      const k = fract(t * 2.4 + i / 4), sd = i % 2 ? 1 : -1;
      ctx.globalAlpha = GA * (1 - k) * 0.26;
      ctx.fillStyle = '#F4E2C0';
      ctx.beginPath(); circ(ctx, sd * (32 + k * 10), -2 + k * 6 - hash(i + Math.floor(t * 2.4 + i / 4)) * 3, 2.5 + k * 6); ctx.fill();
    }
    ctx.restore();
    const m = ctx.getTransform ? ctx.getTransform() : null;
    toonVeh = m ? { a: m.a, e: m.e, f: m.f, x, y, sk, sc, b, mode, banner } : null;
  }
  function tInkLineCtx(ctx, draw, col, w) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); draw(ctx); ctx.strokeStyle = TINK; ctx.lineWidth = w + TOL * 1.4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.restore();
  }
  function drawToonPennant(ctx, t, banner, speed) {
    const px = 24, top = -106;
    tInkLineCtx(ctx, (cc) => { cc.moveTo(px, -36); cc.lineTo(px, top); }, '#8A5A2A', 1.8);
    const L = 26 * clamp(speed / 150, 0.7, 1.2);
    const wv = (i) => Math.sin(t * 9 - i * 1.3) * (1.4 + i * 0.8);
    ctx.save(); ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(px, top + 1);
    ctx.quadraticCurveTo(px + L * 0.4, top - 1 + wv(1), px + L * 0.7, top + 1 + wv(2));
    ctx.lineTo(px + L, top + 1 + wv(3));
    ctx.lineTo(px + L * 0.8, top + 6.5 + wv(2.6));
    ctx.lineTo(px + L * 0.98, top + 12 + wv(3));
    ctx.quadraticCurveTo(px + L * 0.5, top + 12.5 + wv(1.6), px, top + 13);
    ctx.closePath();
    ctx.fillStyle = banner; ctx.fill();
    ctx.strokeStyle = TINK; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ell(ctx, px + L * 0.3, top + 4.5 + wv(1) * 0.6, 3.2, 1.4, 0); ctx.fill();
    ctx.fillStyle = '#FFD23F'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.2;
    ctx.beginPath(); circ(ctx, px, top - 1.5, 2.6); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function drawToonCarRail(ctx, v) {
    const e = cacheGet('toon:car:chariot:back:rail:0:' + v.b + ':' + v.mode + ':' + v.banner);
    if (!e) return;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.scale(v.sc, v.sc);
    if (v.sk) ctx.transform(1, 0, -v.sk, 1, 0, 0);
    blit(ctx, e, 0, 0, 1);
    ctx.restore();
  }

  // ---- the eight bosses from the front: mount (back layer), thrall rider, mount (front layer) -------
  // Every mount renderer takes (c, layer, P) with P = {f (0..5 run frame), pose: 'run'|'atk'|'roar'|'air',
  // open (jaw 0..1), bite (cerberus head −1..2), rear (warhorse)} and returns {eyes: [x, y, ...]}.
  function tLeg(c, pts, w, col, hoof, hw) {
    tLimb(c, pts, w, col);
    const n = pts.length;
    if (hoof) toon(c, (cc) => ell(cc, pts[n - 2], pts[n - 1] + 0.8, (hw || w * 0.72), w * 0.42, 0), hoof, { sh: 0, lw: 2 });
  }
  function runLift(P, side, off) { return P.pose === 'run' ? Math.max(0, Math.sin(P.f / 6 * TAU + (side > 0 ? 0 : Math.PI) + (off || 0))) : 0; }
  function mouthOpen(c, x, y, w, h, teeth) {
    toon(c, (cc) => ell(cc, x, y, w, h, 0), '#5A1424', { sh: 0, lw: 2 });
    if (teeth && h > 2) toon(c, (cc) => {
      for (const sd of [-1, 1]) { cc.moveTo(x + sd * w * 0.62, y - h * 0.7); cc.lineTo(x + sd * w * 0.42, y - h * 0.05); cc.lineTo(x + sd * w * 0.22, y - h * 0.82); cc.closePath(); }
    }, '#FFF6E6', { sh: 0, lw: 1, raw: true });
  }
  function angryEye(c, x, y, r, sd) {
    toon(c, (cc) => { cc.moveTo(x - r, y - r * 0.2 * sd); cc.quadraticCurveTo(x, y - r * 0.9, x + r, y + r * 0.2 * sd); cc.quadraticCurveTo(x, y + r * 0.9, x - r, y - r * 0.2 * sd); cc.closePath(); }, '#1C3A3A', { sh: 0, lw: 1.6, raw: true });
    c.fillStyle = '#5CF2D6'; c.beginPath(); circ(c, x, y, r * 0.38); c.fill();
  }
  const TMOUNT = {};
  TMOUNT.nessus = {
    box: { x0: -64, y0: -132, w: 128, h: 140 }, seat: [21, -62], h: 116,
    draw(c, L, P) {
      const HORSE = '#B07E52', TORSO = '#9DB48A', BEARD = '#2A2228', REED = '#6E9F4A', RIB = '#E8E2CC';
      if (L === 'back') {
        for (const sd of [-1, 1]) { const l = runLift(P, sd, 1.4); tLeg(c, [sd * 19, -46, sd * 22, -24 - l * 5, sd * 21, -3 - l * 8], 7, celOf(HORSE), '#3A2A20'); }
        toon(c, (cc) => ell(cc, 0, -52, 27, 17, 0), HORSE, { sh: 3.4, hl: [-12, -60, 5, 2] });
        const tw = Math.sin(P.f / 6 * TAU) * 4;
        toon(c, (cc) => { cc.moveTo(24, -58); cc.quadraticCurveTo(38, -50 + tw, 34 + tw, -28); cc.quadraticCurveTo(30, -40, 22, -52); cc.closePath(); }, '#3A2A2A', { sh: 1 });
        return null;
      }
      for (const sd of [-1, 1]) { const l = runLift(P, sd); tLeg(c, [sd * 9, -44, sd * 10.4, -24 - l * 8, sd * 10, -3 - l * 13], 7.4, HORSE, '#3A2A20'); }
      toon(c, (cc) => ell(cc, 0, -50, 17.6, 14, 0), HORSE, { sh: 3, hl: [-7, -56, 4, 2] });
      // the man's torso, gaunt, ribs showing
      toon(c, (cc) => { cc.moveTo(-15, -91); cc.quadraticCurveTo(-17.6, -76, -10, -60); cc.quadraticCurveTo(0, -55, 10, -60); cc.quadraticCurveTo(17.6, -76, 15, -91); cc.quadraticCurveTo(0, -95.6, -15, -91); cc.closePath(); }, TORSO, { sh: 3, hl: [-7, -84, 3, 2] });
      if (!TV.far) tLine(c, (cc) => { for (let i = 0; i < 3; i++) { const y = -80 + i * 6; cc.moveTo(-9, y); cc.quadraticCurveTo(-4, y - 2, -1, y + 1); cc.moveTo(9, y); cc.quadraticCurveTo(4, y - 2, 1, y + 1); } }, RIB, 1.3);
      // arms: one holds a black-tipped arrow
      const up = P.pose === 'atk' ? 1 : 0;
      tLimb(c, [-15, -88, -23, -74 + up * -16, -20, -62 + up * -26], 6, TORSO);
      tLimb(c, [15, -88, 23, -74, 19, -63], 6, TORSO);
      tInkLine(c, (cc) => { cc.moveTo(-20, -62 + up * -26); cc.lineTo(-26, -92 + up * -18); }, '#C8B48A', 1.6);
      toon(c, (cc) => { const x = -26, y = -92 + up * -18; cc.moveTo(x, y - 5); cc.lineTo(x - 2.2, y + 1); cc.lineTo(x + 2.2, y + 1); cc.closePath(); }, '#2A1A2A', { sh: 0, lw: 1.2 });
      // head, wild hair with reeds, beard
      toon(c, (cc) => ell(cc, 0, -116, 12, 11, 0), '#2A2228', { sh: 1.6 });
      toon(c, (cc) => circ(cc, 0, -104, 10), TORSO, { sh: 2, hl: [-4, -109, 2.4, 1.6] });
      if (!TV.far) tLine(c, (cc) => { cc.moveTo(-8, -118); cc.lineTo(-13, -128); cc.moveTo(6, -119); cc.lineTo(11, -130); cc.moveTo(0, -122); cc.lineTo(1, -131); }, REED, 1.6);
      toon(c, (cc) => { cc.moveTo(-9.4, -101); cc.quadraticCurveTo(-8, -88, 0, -84); cc.quadraticCurveTo(8, -88, 9.4, -101); cc.quadraticCurveTo(0, -96, -9.4, -101); cc.closePath(); }, BEARD, { sh: 1 });
      if (P.open > 0) mouthOpen(c, 0, -96, 3.4, 2.6 * P.open, false);
      angryEye(c, -4.2, -106, 2.6, 1); angryEye(c, 4.2, -106, 2.6, -1);
      return { eyes: [-4.2, -106, 4.2, -106] };
    }
  };
  TMOUNT.calydonian_boar = {
    box: { x0: -56, y0: -96, w: 112, h: 102 }, seat: [0, -66], h: 84,
    draw(c, L, P) {
      const HIDE = '#86604E', BR = '#4A3430', SN = '#E0A090', TUSK = '#FFF4D6';
      if (L === 'back') {
        for (const sd of [-1, 1]) { const l = runLift(P, sd, 1.2); tLeg(c, [sd * 30, -36, sd * 33, -18 - l * 4, sd * 32, -3 - l * 6], 8, celOf(HIDE), '#2A1A1A'); }
        toon(c, (cc) => ell(cc, 0, -50, 37, 25, 0), HIDE, { sh: 3.6, hl: [-16, -60, 6, 2.4, -0.2] });
        toon(c, (cc) => { cc.moveTo(-28, -64); for (let i = 0; i <= 8; i++) { const x = -28 + i * 7; cc.lineTo(x - 3.5, -66 - (i % 2 ? 6 : 13)); cc.lineTo(x, -66); } cc.lineTo(28, -64); cc.closePath(); }, BR, { sh: 1.2 });
        c.fillStyle = '#5CF2D6';
        for (let i = 0; i <= 8; i++) { c.beginPath(); circ(c, -31.5 + i * 7, -66 - (i % 2 ? 6 : 13), 1.1); c.fill(); }
        return null;
      }
      for (const sd of [-1, 1]) { const l = runLift(P, sd); tLeg(c, [sd * 14, -24, sd * 15.5, -12 - l * 4, sd * 15, -2.6 - l * 7], 9, HIDE, '#2A1A1A', 5); }
      toon(c, (cc) => { cc.moveTo(-26, -58); cc.quadraticCurveTo(-35, -40, -20, -21); cc.quadraticCurveTo(0, -12, 20, -21); cc.quadraticCurveTo(35, -40, 26, -58); cc.quadraticCurveTo(0, -70, -26, -58); cc.closePath(); }, HIDE, { sh: 3.4, hl: [-12, -56, 5, 2, -0.2] });
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 18, -58); cc.lineTo(sd * 34, -72); cc.lineTo(sd * 28, -52); cc.closePath(); }, HIDE, { sh: 1.2 });
      if (P.open > 0) mouthOpen(c, 0, -16, 9, 5 * P.open, true);
      toon(c, (cc) => ell(cc, 0, -28, 12.6, 9.4, 0), SN, { sh: 1.8, hl: [-5, -32, 3, 1.4] });
      c.fillStyle = '#4A2020'; c.beginPath(); ell(c, -4.4, -27.6, 2, 3, 0); ell(c, 4.4, -27.6, 2, 3, 0); c.fill();
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 8, -22); cc.quadraticCurveTo(sd * 24, -24, sd * 25, -46); cc.quadraticCurveTo(sd * 18, -32, sd * 10, -28); cc.closePath(); }, TUSK, { sh: 1, lw: 2 });
      tLine(c, (cc) => { cc.moveTo(-19, -52); cc.lineTo(-7, -47); cc.moveTo(19, -52); cc.lineTo(7, -47); }, TINK, 2.4, true);
      angryEye(c, -12.4, -44, 3.4, 1); angryEye(c, 12.4, -44, 3.4, -1);
      return { eyes: [-12.4, -44, 12.4, -44] };
    }
  };
  TMOUNT.aiaian_lion = {
    box: { x0: -50, y0: -96, w: 100, h: 102 }, seat: [0, -72], h: 80,
    draw(c, L, P) {
      const COAT = '#C8A06A', MANE = '#7A4E3A', MUZ = '#F4DDB4';
      if (L === 'back') {
        toon(c, (cc) => ell(cc, 0, -50, 29, 21, 0), COAT, { sh: 3, hl: [-12, -58, 5, 2] });
        const tw = Math.sin(P.f / 6 * TAU) * 6;
        tInkLine(c, (cc) => { cc.moveTo(24, -50); cc.quadraticCurveTo(40, -58, 36 + tw, -78); }, COAT, 3);
        toon(c, (cc) => circ(cc, 36 + tw, -80, 4.4), MANE, { sh: 1 });
        for (const sd of [-1, 1]) { const l = runLift(P, sd, 1.3); tLeg(c, [sd * 24, -38, sd * 26, -18 - l * 4, sd * 25, -3 - l * 7], 8.4, celOf(COAT), celOf(COAT)); }
        return null;
      }
      for (const sd of [-1, 1]) {
        const l = runLift(P, sd);
        tLeg(c, [sd * 13, -26, sd * 14, -12 - l * 4, sd * 14, -3.5 - l * 8], 10, COAT);
        toon(c, (cc) => ell(cc, sd * 14.4, -2.6 - l * 8, 7.4, 4.6, 0), COAT, { sh: 1 });
        if (!TV.far) tLine(c, (cc) => { cc.moveTo(sd * 14.4 - 2.4, -4 - l * 8); cc.lineTo(sd * 14.4 - 2.4, -0.8 - l * 8); cc.moveTo(sd * 14.4 + 2.4, -4 - l * 8); cc.lineTo(sd * 14.4 + 2.4, -0.8 - l * 8); }, TINK, 1.1, true);
      }
      toon(c, (cc) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; circ(cc, Math.cos(a) * 25, -46 + Math.sin(a) * 25, 8.6); } }, MANE, { sh: 2.4 });
      if (!TV.far) { c.strokeStyle = '#5CF2D6'; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; c.moveTo(Math.cos(a) * 30, -46 + Math.sin(a) * 30); c.lineTo(Math.cos(a) * 33.4, -46 + Math.sin(a) * 33.4); } c.stroke(); }
      for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 16, -64, 5), COAT, { sh: 1 });
      toon(c, (cc) => ell(cc, 0, -42, 17.6, 17, 0), COAT, { sh: 2.6, hl: [-7, -50, 3.6, 2] });
      if (P.open > 0) mouthOpen(c, 0, -28.6, 7.4, 6.4 * P.open, true);
      for (const sd of [-1, 1]) toon(c, (cc) => ell(cc, sd * 5.2, -34, 6.6, 5.2, 0), MUZ, { sh: 1 });
      toon(c, (cc) => { cc.moveTo(-4, -41); cc.lineTo(4, -41); cc.lineTo(0, -36.4); cc.closePath(); }, '#3A2020', { sh: 0, lw: 1.4 });
      tLine(c, (cc) => { cc.moveTo(-13, -51); cc.lineTo(-3.4, -48); cc.moveTo(13, -51); cc.lineTo(3.4, -48); }, TINK, 2, true);
      angryEye(c, -8, -46, 3, 1); angryEye(c, 8, -46, 3, -1);
      return { eyes: [-8, -46, 8, -46] };
    }
  };
  TMOUNT.amazon_warhorse = {
    box: { x0: -50, y0: -112, w: 100, h: 118 }, seat: [0, -76], h: 96,
    draw(c, L, P) {
      const COAT = '#8E8EA8', MANE = '#F2F6FC', CH = '#E0B050', CREST = '#E0303A';
      const rr = P.rear ? 1 : 0;
      if (L === 'back') {
        toon(c, (cc) => ell(cc, 0, -58 - rr * 6, 22, 20, 0), COAT, { sh: 3, hl: [-9, -66, 4, 2] });
        for (const sd of [-1, 1]) tLeg(c, [sd * 17, -44, sd * 19, -22, sd * 18, -3], 6.4, celOf(COAT), '#2A2A3A');
        return null;
      }
      c.save(); c.translate(0, -rr * 8);
      for (const sd of [-1, 1]) {
        const l = rr ? 1 : runLift(P, sd);
        const kneeY = rr ? -40 : -24 - l * 8, hoofY = rr ? -44 : -3 - l * 13, kx = rr ? sd * 15 : sd * 10.4;
        tLeg(c, [sd * 9, -46, kx, kneeY, sd * (rr ? 12 : 10), hoofY + (rr ? 8 : 0)], 6.8, COAT, '#2A2A3A');
        toon(c, (cc) => ell(cc, sd * (rr ? 12 : 10), hoofY + (rr ? 8 : 0) - 3, 4.4, 2.6, 0), MANE, { sh: 0, lw: 1.4 });
      }
      toon(c, (cc) => ell(cc, 0, -50, 17, 14, 0), COAT, { sh: 3, hl: [-7, -56, 3.6, 2] });
      c.save(); c.translate(0, -44); c.scale(1.32, 1.32); c.translate(0, 44);
      toon(c, (cc) => { cc.moveTo(-8, -70); cc.quadraticCurveTo(-11, -60, -8, -44); cc.quadraticCurveTo(-7, -30, 0, -29); cc.quadraticCurveTo(7, -30, 8, -44); cc.quadraticCurveTo(11, -60, 8, -70); cc.quadraticCurveTo(0, -74, -8, -70); cc.closePath(); }, COAT, { sh: 2.4, hl: [-4, -62, 1.6, 4] });
      toon(c, (cc) => ell(cc, 0, -33.4, 6.6, 4.6, 0), '#5A5A70', { sh: 1 });
      c.fillStyle = '#1A1020'; c.beginPath(); ell(c, -2.6, -32.6, 1.2, 1.8, 0); ell(c, 2.6, -32.6, 1.2, 1.8, 0); c.fill();
      if (P.open > 0) mouthOpen(c, 0, -28.6, 4.2, 2.6 * P.open, true);
      toon(c, (cc) => { cc.moveTo(-6.4, -68); cc.lineTo(6.4, -68); cc.lineTo(4, -50); cc.lineTo(0, -44); cc.lineTo(-4, -50); cc.closePath(); }, CH, { sh: 1.4, hl: [-2.4, -62, 1, 3] });
      toon(c, (cc) => circ(cc, 0, -60, 1.8), '#5CF2D6', { sh: 0, lw: 1, raw: true });
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 3, -70); cc.lineTo(sd * 7.6, -80); cc.lineTo(sd * 8.6, -67); cc.closePath(); }, COAT, { sh: 0.6, lw: 2 });
      toon(c, (cc) => { cc.moveTo(-3, -72); cc.quadraticCurveTo(-8, -90, 0, -92); cc.quadraticCurveTo(8, -90, 3, -72); cc.closePath(); }, CREST, { sh: 1.4 });
      toon(c, (cc) => { cc.moveTo(-8, -66); cc.lineTo(-11, -56); cc.lineTo(-7, -58); cc.lineTo(-10, -48); cc.lineTo(-6, -54); cc.closePath(); }, MANE, { sh: 0.6, lw: 1.6 });
      angryEye(c, -8.8, -58, 2.6, 1); angryEye(c, 8.8, -58, 2.6, -1);
      c.restore();
      c.restore();
      const ey = -44 + (-58 + 44) * 1.32 - rr * 8;
      return { eyes: [-8.8 * 1.32, ey, 8.8 * 1.32, ey] };
    }
  };
  TMOUNT.minotaur = {
    box: { x0: -56, y0: -156, w: 112, h: 162 }, seat: [-27, -101], h: 150, riderOver: true,
    draw(c, L, P) {
      const HIDE = '#8A5A44', MUZ = '#D8A888', HORN = '#F4E8CC', CL = '#3E6FC0';
      if (L === 'back') return null;
      const ch = P.pose === 'atk' ? 1 : 0;
      for (const sd of [-1, 1]) {
        const l = runLift(P, sd);
        tLeg(c, [sd * 12, -52, sd * 14, -28 - l * 8, sd * 13, -4 - l * 10], 13, HIDE, '#2A1A1A', 7.6);
      }
      toon(c, (cc) => { cc.moveTo(-17, -58); cc.lineTo(17, -58); cc.lineTo(12, -34); cc.lineTo(-12, -34); cc.closePath(); }, CL, { sh: 2 });
      toon(c, (cc) => { cc.moveTo(-30, -100); cc.quadraticCurveTo(-34, -80, -16, -58); cc.lineTo(16, -58); cc.quadraticCurveTo(34, -80, 30, -100); cc.quadraticCurveTo(0, -108, -30, -100); cc.closePath(); }, HIDE, { sh: 3.6, hl: [-14, -92, 5, 2.4, -0.3] });
      if (!TV.far) tLine(c, (cc) => { cc.moveTo(-18, -88); cc.quadraticCurveTo(-8, -82, 0, -88); cc.quadraticCurveTo(8, -82, 18, -88); cc.moveTo(0, -86); cc.lineTo(0, -64); cc.moveTo(-7, -76); cc.lineTo(7, -76); cc.moveTo(-6, -68); cc.lineTo(6, -68); }, celOf(HIDE), 1.6, true);
      toon(c, (cc) => { if (cc.roundRect) cc.roundRect(-17, -61, 34, 5, 2); else cc.rect(-17, -61, 34, 5); }, '#E0B050', { sh: 0, lw: 1.8 });
      for (const sd of [-1, 1]) {
        const up = ch ? -22 : 0;
        tLimb(c, [sd * 28, -96, sd * 37, -74 + up * 0.5, sd * 33, -56 + up], 12, HIDE);
        toon(c, (cc) => circ(cc, sd * 33, -54 + up, 7.4), HIDE, { sh: 1.4 });
      }
      c.save(); c.translate(0, ch * 8);
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 13, -122); cc.quadraticCurveTo(sd * 36, -124, sd * 38, -146); cc.quadraticCurveTo(sd * 30, -132, sd * 14, -130); cc.closePath(); }, HORN, { sh: 1.4 });
      for (const sd of [-1, 1]) toon(c, (cc) => ell(cc, sd * 20, -114, 7, 3.2, sd * 0.3), HIDE, { sh: 0.8 });
      toon(c, (cc) => { cc.moveTo(-17, -118); cc.quadraticCurveTo(-18, -131, 0, -131); cc.quadraticCurveTo(18, -131, 17, -118); cc.quadraticCurveTo(14, -100, 8, -94); cc.lineTo(-8, -94); cc.quadraticCurveTo(-14, -100, -17, -118); cc.closePath(); }, HIDE, { sh: 2.6, hl: [-7, -124, 3.4, 1.6] });
      toon(c, (cc) => ell(cc, 0, -97, 11.4, 8, 0), MUZ, { sh: 1.4 });
      c.fillStyle = '#3A1A1A'; c.beginPath(); ell(c, -4, -98, 1.8, 2.6, 0); ell(c, 4, -98, 1.8, 2.6, 0); c.fill();
      if (P.open > 0) mouthOpen(c, 0, -92, 5, 2.4 * P.open, false);
      tInkLine(c, (cc) => { cc.arc(0, -92.6, 4.4, 0.2, Math.PI - 0.2); }, '#5CF2D6', 1.6);
      tLine(c, (cc) => { cc.moveTo(-13, -119); cc.lineTo(-4, -114); cc.moveTo(13, -119); cc.lineTo(4, -114); }, TINK, 2.4, true);
      angryEye(c, -8, -112, 3, 1); angryEye(c, 8, -112, 3, -1);
      c.restore();
      return { eyes: [-8, -112 + ch * 8, 8, -112 + ch * 8] };
    }
  };
  TMOUNT.pithos_of_ills = {
    box: { x0: -56, y0: -116, w: 112, h: 122 }, seat: [0, -104], h: 108, riderOver: true,
    draw(c, L, P) {
      const TERRA = '#D2693A', BAND = '#2A1A20', LEGS = '#5A4A70';
      const ph = P.f / 6 * TAU;
      if (L === 'back') {
        for (const sd of [-1, 1]) { const l = Math.max(0, Math.sin(ph + (sd > 0 ? 1.6 : 4.7))); tLimb(c, [sd * 18, -44, sd * 44, -62 - l * 4, sd * 48, -3 - l * 6], 4, celOf(LEGS)); }
        return null;
      }
      for (const sd of [-1, 1]) {
        const l = Math.max(0, Math.sin(ph + (sd > 0 ? 0 : Math.PI)));
        tLimb(c, [sd * 24, -34, sd * 40, -46 - l * 4, sd * 41, -3 - l * 8], 4.6, LEGS);
        const l2 = Math.max(0, Math.sin(ph + (sd > 0 ? Math.PI : 0)));
        tLimb(c, [sd * 10, -26, sd * 19, -18 - l2 * 3, sd * 21, -3 - l2 * 6], 4.6, LEGS);
      }
      toon(c, (cc) => { cc.moveTo(-16, -98); cc.quadraticCurveTo(-35, -92, -35, -64); cc.quadraticCurveTo(-35, -32, -16, -22); cc.quadraticCurveTo(0, -16, 16, -22); cc.quadraticCurveTo(35, -32, 35, -64); cc.quadraticCurveTo(35, -92, 16, -98); cc.closePath(); }, TERRA, { sh: 4, hl: [-16, -78, 4, 9, 0.2] });
      for (const sd of [-1, 1]) tInkLine(c, (cc) => { cc.moveTo(sd * 30, -86); cc.quadraticCurveTo(sd * 44, -86, sd * 33, -70); }, TERRA, 3);
      tInkLine(c, (cc) => { cc.moveTo(-31, -80); cc.quadraticCurveTo(0, -75, 31, -80); }, BAND, 3.4);
      tInkLine(c, (cc) => { cc.moveTo(-32, -38); cc.quadraticCurveTo(0, -33, 32, -38); }, BAND, 3.4);
      if (!TV.far) tLine(c, (cc) => { for (let i = 0; i < 8; i++) { const x = -26 + i * 7; cc.moveTo(x, -37); cc.lineTo(x, -40); cc.lineTo(x + 3.4, -40); } }, '#FFC89A', 1, true);
      // the cracks the Ills glow through, and a jagged grin
      tLine(c, (cc) => { cc.moveTo(-26, -62); cc.lineTo(-20, -58); cc.lineTo(-23, -52); cc.lineTo(-17, -48); cc.moveTo(22, -70); cc.lineTo(17, -64); cc.lineTo(23, -58); }, '#5CF2D6', 1.8, true);
      toon(c, (cc) => { cc.moveTo(-10, -52); cc.lineTo(-6, -48 - P.open * 4); cc.lineTo(-2, -52); cc.lineTo(2, -48 - P.open * 4); cc.lineTo(6, -52); cc.lineTo(10, -48 - P.open * 4); cc.lineTo(10, -46 + P.open * 3); cc.lineTo(-10, -46 + P.open * 3); cc.closePath(); }, '#1C3A3A', { sh: 0, lw: 1.6, raw: true });
      angryEye(c, -10, -64, 3.4, 1); angryEye(c, 10, -64, 3.4, -1);
      toon(c, (cc) => ell(cc, 0, -100, 18, 5, 0), TERRA, { sh: 1 });
      toon(c, (cc) => ell(cc, 0, -103, 15, 5.4, 0), '#B0502A', { sh: 1.4, hl: [-6, -105, 3, 1] });
      toon(c, (cc) => circ(cc, 0, -108, 2.6), BAND, { sh: 0, lw: 1.4 });
      return { eyes: [-10, -64, 10, -64] };
    }
  };
  function dogHead(c, x, y, s, open, BODY, MUZ) {
    for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(x + sd * 4 * s, y - 9 * s); cc.lineTo(x + sd * 11 * s, y - 22 * s); cc.lineTo(x + sd * 12 * s, y - 6 * s); cc.closePath(); }, BODY, { sh: 1 });
    toon(c, (cc) => ell(cc, x, y, 12.6 * s, 11.6 * s, 0), BODY, { sh: 2.4, hl: [x - 5 * s, y - 5 * s, 2.6 * s, 1.6 * s] });
    if (open > 0) mouthOpen(c, x, y + 12 * s, 6.6 * s, 6 * s * open, true);
    toon(c, (cc) => ell(cc, x, y + 6 * s, 8 * s, 6.2 * s, 0), MUZ, { sh: 1.2 });
    toon(c, (cc) => ell(cc, x, y + 3 * s, 3.4 * s, 2.4 * s, 0), '#1A1020', { sh: 0, lw: 1 });
    tLine(c, (cc) => { cc.moveTo(x - 8 * s, y - 7 * s); cc.lineTo(x - 2 * s, y - 4 * s); cc.moveTo(x + 8 * s, y - 7 * s); cc.lineTo(x + 2 * s, y - 4 * s); }, TINK, 1.8 * s, true);
    angryEye(c, x - 5 * s, y - 2 * s, 2.4 * s, 1); angryEye(c, x + 5 * s, y - 2 * s, 2.4 * s, -1);
    toon(c, (cc) => {
      if (cc.roundRect) cc.roundRect(x - 11 * s, y + 13 * s, 22 * s, 4 * s, 2 * s); else cc.rect(x - 11 * s, y + 13 * s, 22 * s, 4 * s);
      for (let i = 0; i < 4; i++) { const xx = x - 8 * s + i * 5.4 * s; cc.moveTo(xx - 1.4 * s, y + 17 * s); cc.lineTo(xx, y + 20.6 * s); cc.lineTo(xx + 1.4 * s, y + 17 * s); }
    }, '#E0B050', { sh: 0, lw: 1.4 });
  }
  TMOUNT.cerberus = {
    box: { x0: -64, y0: -104, w: 128, h: 110 }, seat: [0, -80], h: 92,
    draw(c, L, P) {
      const BODY = P.pal ? P.pal[0] : '#5E4E78', MUZ = P.pal ? P.pal[1] : '#9A8AB4', HACK = P.pal ? P.pal[2] : '#3E7A6A', TAIL = P.pal ? P.pal[3] : '#3E8A4A';
      if (L === 'back') {
        for (const sd of [-1, 1]) { const l = runLift(P, sd, 1.4); tLeg(c, [sd * 34, -40, sd * 37, -20 - l * 4, sd * 36, -3 - l * 7], 8.6, celOf(BODY), '#2A2238'); }
        toon(c, (cc) => ell(cc, 0, -58, 41, 24, 0), BODY, { sh: 3.6, hl: [-16, -68, 6, 2.4, -0.2] });
        toon(c, (cc) => { cc.moveTo(-30, -72); for (let i = 0; i <= 10; i++) { const x = -30 + i * 6; cc.lineTo(x - 3, -78 - (i % 2 ? 5 : 10)); cc.lineTo(x, -76); } cc.lineTo(30, -72); cc.closePath(); }, HACK, { sh: 1 });
        const tw = Math.sin(P.f / 6 * TAU) * 5;
        tInkLine(c, (cc) => { cc.moveTo(34, -60); cc.quadraticCurveTo(54, -62, 48 + tw, -84); }, TAIL, 3.4);
        toon(c, (cc) => ell(cc, 48 + tw, -87, 4.4, 3.4, -0.3), TAIL, { sh: 0.8 });
        return null;
      }
      for (const sd of [-1, 1]) {
        const l = runLift(P, sd);
        tLeg(c, [sd * 12, -40, sd * 13, -20 - l * 4, sd * 13, -3.4 - l * 8], 10, BODY);
        toon(c, (cc) => ell(cc, sd * 13.4, -2.6 - l * 8, 7, 4.2, 0), BODY, { sh: 1 });
      }
      toon(c, (cc) => ell(cc, 0, -46, 20, 16, 0), BODY, { sh: 3 });
      const HP = [[-31, -55], [31, -55], [0, -60]];
      const E = [];
      for (let i = 0; i < 3; i++) {
        const bi = i === 2 ? 1 : i === 0 ? 0 : 2;
        const lunge = P.bite === bi ? 1 : 0;
        const s = 0.95 + lunge * 0.22, x = HP[i][0] * (1 - lunge * 0.15), y = HP[i][1] + lunge * 6;
        dogHead(c, x, y, s, Math.max(P.open, lunge), BODY, MUZ);
        E.push(x - 5 * s, y - 2 * s, x + 5 * s, y - 2 * s);
      }
      return { eyes: E };
    }
  };
  TMOUNT.generic = {
    box: { x0: -40, y0: -88, w: 80, h: 94 }, seat: [0, -60], h: 64,
    draw(c, L, P) {
      if (L === 'back') return null;
      const col = '#7A6A9A';
      toon(c, (cc) => { cc.moveTo(-22, -10); cc.lineTo(-22, -50); cc.arc(0, -50, 22, Math.PI, 0); cc.lineTo(22, -10); cc.arc(0, -10, 22, 0, Math.PI); cc.closePath(); }, col, { sh: 3.4, hl: [-9, -58, 4, 3] });
      angryEye(c, -8, -48, 3.4, 1); angryEye(c, 8, -48, 3.4, -1);
      return { eyes: [-8, -48, 8, -48] };
    }
  };
  // the Drakon of Colchis: wings folded on the ground, spread wide in the air (the most epic silhouette)
  TMOUNT.colchian_drakon = {
    box: { x0: -170, y0: -176, w: 340, h: 196 }, seat: [25, -80], h: 160,
    draw(c, L, P) {
      const SC = '#3F8A72', BELLY = '#C8D89A', MEM = '#8A5AC8', HORN = '#F4E8CC';
      const air = P.pose === 'air';
      const ph = P.f / 6 * TAU, flap = air ? Math.sin(ph) * 26 : Math.sin(ph) * 3;
      if (L === 'back') {
        for (const sd of [-1, 1]) {
          const sx = sd * 22, sy = -72;
          const el = air ? [sd * 74, -118 + flap] : [sd * 46, -116 + flap];
          const tip = air ? [sd * 158, -94 + flap * 1.6] : [sd * 60, -84 + flap];
          const sc = air ? [[sd * 132, -58 + flap * 0.8], [sd * 100, -66 + flap * 0.5], [sd * 66, -58 + flap * 0.3], [sd * 34, -54]] : [[sd * 50, -60], [sd * 40, -54], [sd * 30, -52]];
          toon(c, (cc) => {
            cc.moveTo(sx, sy); cc.lineTo(el[0], el[1]); cc.lineTo(tip[0], tip[1]);
            let px = tip[0], py = tip[1];
            for (const q of sc) { cc.quadraticCurveTo((px + q[0]) / 2, (py + q[1]) / 2 - 7, q[0], q[1]); px = q[0]; py = q[1]; }
            cc.closePath();
          }, MEM, { sh: 3, hl: [sd * (air ? 70 : 38), -96 + flap * 0.7, 6, 2, sd * 0.3] });
          if (!TV.far) tLine(c, (cc) => { for (const q of sc) { cc.moveTo(el[0], el[1]); cc.lineTo(q[0], q[1]); } }, '#5CF2D6', 1.2, true);
          tInkLine(c, (cc) => { cc.moveTo(sx, sy); cc.lineTo(el[0], el[1]); cc.lineTo(tip[0], tip[1]); }, SC, 4.4);
          toon(c, (cc) => { cc.moveTo(el[0], el[1]); cc.lineTo(el[0] + sd * 3, el[1] - 9); cc.lineTo(el[0] + sd * 6, el[1] + 1); cc.closePath(); }, HORN, { sh: 0, lw: 1.6 });
        }
        const tw = Math.sin(ph) * 6;
        tInkLine(c, (cc) => { cc.moveTo(-20, -34); cc.quadraticCurveTo(-56, -30 + (air ? 30 : 0), -70 + tw, air ? 8 : -8); }, SC, 9);
        toon(c, (cc) => { const x = -72 + tw, y = air ? 10 : -8; cc.moveTo(x + 4, y - 4); cc.lineTo(x - 9, y - 9); cc.lineTo(x - 5, y + 2); cc.lineTo(x - 10, y + 9); cc.closePath(); }, SC, { sh: 0.8 });
        for (const sd of [-1, 1]) {
          if (air) tLeg(c, [sd * 26, -40, sd * 32, -28, sd * 26, -18], 10, celOf(SC), HORN, 4);
          else { const l = runLift(P, sd, 1.4); tLeg(c, [sd * 28, -40, sd * 34, -20 - l * 4, sd * 32, -3 - l * 6], 11, celOf(SC), HORN, 5); }
        }
        toon(c, (cc) => ell(cc, 0, -52, 34, 28, 0), SC, { sh: 4, hl: [-14, -66, 6, 3, -0.2] });
        return null;
      }
      for (const sd of [-1, 1]) {
        if (air) tLeg(c, [sd * 15, -46, sd * 20, -36, sd * 15, -26], 8, SC, HORN, 3.4);
        else { const l = runLift(P, sd); tLeg(c, [sd * 16, -46, sd * 20, -24 - l * 6, sd * 18, -3 - l * 9], 9, SC, HORN, 4.4); }
      }
      toon(c, (cc) => ell(cc, 0, -46, 20, 19, 0), BELLY, { sh: 2.4 });
      if (!TV.far) tLine(c, (cc) => { for (let i = 0; i < 4; i++) { cc.moveTo(-14 + i, -56 + i * 6); cc.quadraticCurveTo(0, -53 + i * 6, 14 - i, -56 + i * 6); } }, celOf(BELLY), 1.3, true);
      // the neck rising to a head that faces the runner
      const nx = Math.sin(ph) * 2.4;
      tLimb(c, [0, -62, nx * 0.5, -86, nx, -110], 17, SC);
      tLine(c, (cc) => { cc.moveTo(0, -64); cc.lineTo(nx * 0.5, -86); cc.lineTo(nx, -106); }, BELLY, 7);
      c.save(); c.translate(nx, 0);
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 9, -136); cc.quadraticCurveTo(sd * 26, -142, sd * 28, -164); cc.quadraticCurveTo(sd * 20, -150, sd * 6, -142); cc.closePath(); }, HORN, { sh: 1.2 });
      toon(c, (cc) => ell(cc, 0, -128, 16, 13.4, 0), SC, { sh: 2.6, hl: [-6, -134, 3.4, 1.8] });
      if (P.open > 0) { mouthOpen(c, 0, -110, 9, 6.4 * P.open, true); }
      toon(c, (cc) => { if (cc.roundRect) cc.roundRect(-10, -124, 20, 14, 5); else cc.rect(-10, -124, 20, 14); }, SC, { sh: 1.4 });
      c.fillStyle = '#1A1020'; c.beginPath(); ell(c, -4, -114.6, 1.6, 1.2, 0); ell(c, 4, -114.6, 1.6, 1.2, 0); c.fill();
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 13, -132); cc.lineTo(sd * 20, -128); cc.lineTo(sd * 15, -124); cc.closePath(); }, HORN, { sh: 0, lw: 1.4 });
      tLine(c, (cc) => { cc.moveTo(-14, -138); cc.lineTo(-4, -133); cc.moveTo(14, -138); cc.lineTo(4, -133); }, TINK, 2.4, true);
      angryEye(c, -8.6, -131, 3, 1); angryEye(c, 8.6, -131, 3, -1);
      c.restore();
      return { eyes: [nx - 8.6, -131, nx + 8.6, -131], throat: [nx, -110] };
    }
  };
  const BOSS_PH = new WeakMap();
  function mountSprite(mid, MT, layer, pose, f, extraKey, b, mode, P) {
    const key = 'toon:boss:' + mid + ':front:' + layer + ':' + pose + extraKey + ':' + f + ':' + b + ':' + mode;
    // integrator (DUEL §5): a duel boss is hit almost all the time, so a new mount pose queues its white-flash twin on
    // the warm queue (one sprite per frame) instead of rendering it mid-fight on the first hit
    if (false && LOCK.on && (mode === 'n' || mode === 'f') && !cacheGet(key)) {   // fixer: duel flashes use silhouettes now
      const wm = mode === 'n' ? 'w' : 'wf', Pc = Object.assign({}, P);
      WARM.q.push(() => mountSprite(mid, MT, layer, pose, f, extraKey, b, wm, Pc));
    }
    return sprite(key, MT.box, b, (c) => withToon(mode, TOL_BOSS, () => MT.draw(c, layer, P)));
  }
  // PLAYTEST2 §4.3: from the third boss of a run on, a red ember rim behind the pair: flat flame tongues licking up round the
  // silhouette, and rising embers (4, 6, 8). lv 1..3 = boss 3, 4, 5 and later.
  function emberRim(ctx, t, MT, lv) {
    const W = MT.h * (0.5 + 0.04 * lv), by = MT.h * 0.2, ga = ctx.globalAlpha, n = 11;
    for (const q of [['#D81430', 0.4 + 0.12 * lv, 1.04 + 0.08 * lv, 1, 0], ['#FF7A2A', 0.36 + 0.12 * lv, 0.94 + 0.05 * lv, 0.88, 1.9]]) {
      ctx.globalAlpha = ga * q[1]; ctx.fillStyle = q[0]; ctx.beginPath(); ctx.moveTo(-W * q[3], -by);
      // n tongues from left to right; the envelope is a dome, each tongue leans and flickers
      for (let i = 0; i < n; i++) {
        const u0 = i / n * 2 - 1, u1 = (i + 1) / n * 2 - 1, um = (u0 + u1) / 2, env = (u) => MT.h * q[2] * Math.pow(Math.max(0, 1 - u * u * 0.82), 0.6);
        const tip = env(um) * (1 + 0.1 * Math.sin(t * 6.5 + i * 2.1 + q[4])) + MT.h * 0.1, x0 = u0 * W * q[3], x1 = u1 * W * q[3], xt = (um * 1.08 + 0.05 * Math.sin(t * 5 + i * 1.7 + q[4])) * W * q[3], base = i === n - 1 ? env(0.98) * 0.7 : env(u1) * 0.8;
        if (i === 0) ctx.lineTo(x0 * 1.03, -env(0.98) * 0.7);
        ctx.quadraticCurveTo(lerp(x0, xt, 0.1), -tip * 0.86, xt, -tip);
        ctx.quadraticCurveTo(lerp(x1, xt, 0.1), -tip * 0.86, x1, -base);
      }
      ctx.lineTo(W * q[3], -by); ctx.bezierCurveTo(W * 0.8 * q[3], 2, -W * 0.8 * q[3], 2, -W * q[3], -by); ctx.closePath(); ctx.fill();
    }
    const m = 2 + lv * 2;
    for (let i = 0; i < m; i++) {
      const p = fract(t * 0.55 + i / m + hash(i) * 0.4), x = (i / (m - 1) * 2 - 1) * W * 1.08 + Math.sin(t * 3 + i) * 4, y = -MT.h * (0.2 + 1.25 * p), r = (2.6 + lv * 0.5) * (1.15 - p);
      ctx.globalAlpha = ga * Math.sin(p * Math.PI); ctx.fillStyle = TINK; ctx.beginPath(); circ(ctx, x, y, r + 1.1); ctx.fill(); ctx.fillStyle = i % 2 ? '#FFC04A' : '#FF5A2E'; ctx.beginPath(); circ(ctx, x, y, r); ctx.fill();
    }
    ctx.globalAlpha = ga;
  }
  /* ================================================================== BOSSES2 PA: a rival on foot (A5), his mount's coming (A6) */
  // which two frames of the figure an on-foot attack shows: [anim, wind-up frame, active frame]
  const FOOT_ATK = {
    robe_lash: ['strike', 0, 1], venom_ring: ['strike', 4, 5], dart_fan: ['cast', 1, 0],
    spear_jab: ['strike', 2, 3], low_shaft: ['cast', 1, 0], quick_shot: ['cast', 1, 0], thrall_dash: ['dash', 1, 0],
    hex_bolts: ['cast', 1, 0], poison_ring: ['strike', 4, 5], hecate_orbs: ['strike', 6, 7],
    wand_strike: ['strike', 0, 1], swine_ripple: ['strike', 4, 5], kykeon_spill: ['strike', 6, 7],
    labrys_chop: ['strike', 4, 5], axe_sweep: ['strike', 0, 1], pelta_bash: ['strike', 6, 7],
    thread_whip: ['strike', 0, 1], thread_trip: ['strike', 2, 3], star_shards: ['cast', 1, 0],
    jar_swing: ['strike', 0, 1], ills_burst: ['strike', 6, 7], jar_wisps: ['cast', 1, 0],
    string_slash: ['strike', 2, 3], low_chord: ['strike', 6, 7], skipping_note: ['cast', 1, 0]
  };
  const FOOT_O = { onFoot: true, armed: true }, FOOT_BARE = { onFoot: true };   // bare: the runner's own smaller sprites, weapon as he runs
  // a rival on foot is drawn 1.7 times as large as a runner: his sprites stay a bucket smaller, or two halves of a fight would not fit the cache
  function footB(id, ps) { return Math.min(2 * Math.SQRT2, lockedHob('foot:' + id, ps * 0.84)); }
  function footKOf(id) { const B = G.DATA && G.DATA.BOSSES && G.DATA.BOSSES[id]; return num(B && B.footScale, 1.7); }
  // one frame of a rival's own figure from the front, with his weapon: o = {a, dy, rot, thrall, flash, sx, sy, ghost}
  function footFig(ctx, id, anim, k, sc, o) {
    o = o || T0;
    const a = clamp(num(o.a, 1), 0, 1); if (a <= 0.01) return null;
    ctx.save();
    ctx.translate(num(o.dx, 0), num(o.dy, 0)); ctx.scale(sc, sc);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(num(o.sx, 1), num(o.sy, 1));
    ctx.globalAlpha *= a;
    const view = o.view || 'front', ps = pxScale(ctx), far = isFar(ps), b = footB(id, ps), FO = o.bare ? FOOT_BARE : FOOT_O, thr = clamp(num(o.thrall, 1), 0, 1), gh = clamp(num(o.ghost, 0), 0, 1), ga = ctx.globalAlpha;
    let e = null;
    if (gh < 0.99) {
      e = toonFig(id, view, anim, k, b, thr > 0.5 ? (far ? 'tf' : 't') : (far ? 'f' : 'n'), false, FO);
      ctx.globalAlpha = ga * (1 - gh); blit(ctx, e, 0, 0, 1);
      if (o.flash > 0.01) blitFlash(ctx, e, 0, 0, 1, o.flash * FLASH_SIL_A);
      const E = e.extra && e.extra.eyes;
      if (thr > 0.5 && E) for (let i = 0; i < E.length; i += 2) glow(ctx, E[i], E[i + 1], 6 + 4 * num(o.tel, 0), TEAL, thr * (1 - gh));
    }
    if (gh > 0.01) { e = toonFig(id, view, anim, k, b, far ? 'sf' : 's', false, FO); ctx.globalAlpha = ga * gh * 0.8; blit(ctx, e, 0, 0, 1); }
    ctx.restore();
    return e;
  }
  function footShadow(ctx, sc, a) { ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = 'rgba(26,16,32,0.32)'; ctx.beginPath(); ell(ctx, 0, 0, 17 * sc, 4.6 * sc, 0); ctx.fill(); ctx.restore(); }
  // the frame a rival's state asks for: [anim, k]
  function footFrame(id, s, dp, att, at, tel, t) {
    const FA = FOOT_ATK[att] || (att ? ['strike', 6, 7] : null);
    if (dp === 'broken') return ['kneel', 0];
    if (dp === 'clash') return ['knock', 0];
    if (dp === 'hit') return ['hurt', s.hitT != null && num(s.hitT, 0) > 0.08 ? 0 : 1];
    if (dp === 'recover') return ['hurt', 1];
    if (tel > 0 || dp === 'windup') return FA ? [FA[0], FA[1]] : ['strike', 6];
    if (dp === 'active' || (att && at < 0.9)) return FA ? [FA[0], FA[2]] : ['strike', 7];
    return ['run', Math.floor(fract(t * 1.7) * 8) * 2 % RUN_N];
  }
  function drawFootBoss(ctx, id, s, alpha) {
    const t = num(s.t, 0), dp = typeof s.duelPose === 'string' && s.duelPose !== 'idle' ? s.duelPose : null, thr = clamp(num(s.thrall, 1), 0, 1), sc = footKOf(id);
    const att = s.attack || null, at = clamp(num(s.attackT, 0), 0, 1), flash = clamp(num(s.flash, 0), 0, 1), st = num(s.sceneT, 0);
    let tel = clamp(num(s.telegraph, 0), 0, 1); if (dp === 'windup' && tel <= 0) tel = 1; if (dp && dp !== 'windup') tel = 0;
    let F = footFrame(id, s, dp, att, at, tel, t), dy = 0, rot = 0, sx = 1, sy = 1;
    if (s.scene === 'mount' && dp !== 'broken') F = ['pose', 1];                      // the weapon up: he calls
    else if (s.scene === 'enrage' && st >= num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) && !dp) { F = ['pose', 1]; rot = Math.sin(t * 70) * 0.012; }
    else if (s.scene === 'catchup') { const u = clamp((st - num(s.sceneCfg && s.sceneCfg.turnAt, 1.7)) / 0.22, 0, 1); F = u < 1 ? ['dash', 1] : ['strike', 6]; sx = 0.35 + 0.65 * ease(u); }   // he spins round to face you
    ctx.save(); ctx.globalAlpha *= alpha;
    const p = 0.5 + 0.5 * Math.sin(t * 3), fury = !!s.fury && (s.scene !== 'enrage' || num(s.form01, 1) > 0), H = 72 * sc;
    if (thr > 0.01) { glowCore(ctx, 0, -H * 0.5, H * (0.8 + 0.05 * p), '#7B3FF2', 0.3 * thr); glowCore(ctx, 0, -H * 0.46, H * 0.58, TEAL, (0.2 + 0.08 * p) * thr); }
    if (fury) { glowCore(ctx, 0, -H * 0.5, H * 0.9, '#FF8A2A', 0.3 + 0.12 * Math.sin(t * 10)); emberRim(ctx, t, { h: H }, 2); }
    else { const esc = s.escal ? clamp(num(typeof s.escal === 'object' ? s.escal.n : s.escal, 0), 0, 5) : 0; 
      // (his fire dies down as he calls: it would hide the mount that runs in behind him; it is back when he sits in the saddle)
      const ca = num(s.sceneCfg && s.sceneCfg.callAt, 0.4), fire = s.scene === 'mount' ? 1 - seg(st, ca, ca + 0.35) : 1;
      if (esc >= 3 && fire > 0.01) { ctx.save(); ctx.globalAlpha *= fire; emberRim(ctx, t, { h: H * 0.94 }, esc - 2); ctx.restore(); } }
    if (tel > 0) { ctx.translate(Math.sin(t * 60) * 0.6, 0); sx *= 1 + 0.04 * tel; sy *= 1 - 0.06 * tel; }
    else if (dp === 'active') { sx *= 1.05; sy *= 1.06; }
    else if (F[0] === 'run') dy = -Math.abs(Math.sin(t * 1.7 * TAU)) * 1.5;
    const lean = clamp(s.lean != null ? num(s.lean, 0) : num(s.vx, 0) / 300, -1, 1);
    if (lean && !dp) rot += lean * 0.08;
    footFig(ctx, id, F[0], F[1], sc, { thrall: thr, flash, tel, dy, rot, sx, sy });
    if (!isFar(pxScale(ctx)) && thr > 0.01) { ctx.strokeStyle = 'rgba(92,242,214,' + (0.3 * thr) + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -H * 1.12); ctx.lineTo(0, -H * 1.12 - 300); ctx.stroke(); }
    if (s.scene === 'mount' && st >= num(s.sceneCfg && s.sceneCfg.callAt, 0.4)) {   // his call goes out up the road
      const q = fract((st - num(s.sceneCfg && s.sceneCfg.callAt, 0.4)) * 1.8); ctx.strokeStyle = 'rgba(92,242,214,' + (0.75 * (1 - q)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, -H * 1.02, 18 + 60 * q, 8 + 26 * q, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  function drawToonBoss(ctx, bossId, x, y, s) {
    const id = String(bossId || 'unknown');
    const mid = mountIdOf(id);
    const MT = TMOUNT[mid] || TMOUNT.generic;
    if (MT.lord) { drawLordBoss(ctx, id, MT, x, y, s); return; }
    // BOSSES2 PA, A5: s.mounted false = on foot; undefined (old sheets) = in the saddle. In the mount scene form01 is the leap up.
    const F1 = s.scene === 'mount' ? clamp(num(s.form01, 1), 0, 1) : 1, foot = TOON[id] !== undefined && (s.mounted === false || (s.scene === 'mount' && F1 <= 0));
    if (foot) { if (s.rider !== false && num(s.mountGone, 0) < 1) { ctx.save(); ctx.translate(x, y); ctx.scale(num(s.scale, 1), num(s.scale, 1)); drawFootBoss(ctx, id, s, 1); ctx.restore(); } return; }
    const leapU = F1 < 1 ? F1 : null, calm = leapU != null && !!s.sceneCalm;
    const t = num(s.t, 0);
    const thrall = clamp(num(s.thrall, 1), 0, 1);
    const gone = clamp(num(s.mountGone, 0), 0, 1);
    const flash = clamp(num(s.flash, 0), 0, 1);
    let att = s.attack || null, at = clamp(num(s.attackT, 0), 0, 1), tel = clamp(num(s.telegraph, 0), 0, 1);
    const sc = num(s.scale, 1);
    // DUEL §1.2: duel poses over the same mount sprites (transforms and rider anims; no extra mount sprites)
    const duel = typeof s.duelPose === 'string';
    const dp = duel && s.duelPose !== 'idle' ? s.duelPose : null;
    const hitF = dp === 'hit' || dp === 'clash' ? (s.hitT != null ? (num(s.hitT, 0) > 0.08 ? 0 : 1) : Math.floor(fract(t * 6) * 2)) : 0;
    if (dp === 'windup' && tel <= 0) tel = 1;
    if (dp === 'active' && !att) { att = 'duel'; at = 0.3; tel = 0; }
    if (dp && dp !== 'windup') tel = Math.min(tel, dp === 'active' ? 0 : tel);
    if (dp === 'broken' || dp === 'recover' || dp === 'hit' || dp === 'clash') { att = null; tel = 0; }
    if (dp && WARM.last) warmRunner(WARM.last.id, 'duel', 0, WARM.last.view);
    // a phase change plays the roar pose for 0.9 s
    let roar = false;
    if (s && typeof s === 'object') {
      let r = BOSS_PH.get(s);
      if (!r) { r = { ph: s.phase, t: -9 }; BOSS_PH.set(s, r); }
      if (s.phase !== r.ph) { r.ph = s.phase; r.t = t; }
      roar = t >= r.t && t - r.t < 0.9;
    }
    const air = mid === 'colchian_drakon' && num(s.airborne, 0) > 0.5 && dp !== 'broken';
    const mp = mountPoseFor(mid, att, at, tel);
    const P = { f: 0, pose: 'run', open: 0, bite: -1, rear: 0 };
    let rate = 1.4, lunge = 0;
    if (air) { P.pose = 'air'; rate = 1.6; }
    if (mp === 'charge') rate = 2.3;
    if (mp === 'rear') { P.rear = 1; P.pose = 'atk'; P.open = 1; }
    else if (mp && /^bite/.test(mp)) { P.bite = +mp.slice(4) || 0; P.pose = air ? 'air' : 'atk'; }
    else if (mp === 'lunge' || mp === 'leap' || mp === 'stomp' || mp === 'shout' || mp === 'howl') { P.pose = air ? 'air' : 'atk'; P.open = 1; lunge = 1; }
    else if (att && tel <= 0 && at < 0.55) { P.open = mid === 'minotaur' ? 0.6 : 1; if (!air) P.pose = 'atk'; }
    if (roar) { P.open = 1; if (!air) P.pose = 'atk'; }
    if (dp === 'active' && !air) { P.pose = 'atk'; P.open = 1; lunge = 1; }
    if (P.pose === 'run' || P.pose === 'air') P.f = duel ? (Math.floor(fract(t * rate) * 2) % 2) * 3 : Math.floor(fract(t * rate) * 6) % 6;   // DUEL §1.2 px budget: idle 2 frames
    else P.f = Math.floor(fract(t * 8) * 2) % 2;
    if (dp === 'broken') { P.pose = 'run'; P.f = 0; P.open = 0; }
    if (P.pose === 'atk' && mid === 'minotaur' && (mp === 'charge' || att === 'horn_charge')) P.open = 0.4;
    const ps = pxScale(ctx) * sc;
    const far = isFar(ps);
    const b = lockedHob('b:' + mid, ps);
    const mmode = far ? 'f' : 'n';
    const xk = (P.open ? ':o' + P.open : '') + (P.bite >= 0 ? ':b' + P.bite : '') + (P.rear ? ':r' : '') + (P.pose === 'atk' && mid === 'minotaur' ? ':c' : '');
    // the rider: thrall pose from the boss state
    let ranim = 'ride', rk = duel ? (Math.floor(fract(t * 2) * 2) % 2) * 4 : Math.floor(fract(t * 2) * 8) % 8;
    if (tel > 0) { ranim = 'ability'; rk = 1 + (Math.floor(t * 6) % 2); }
    else if (att && at < 0.9) { ranim = 'attack'; rk = Math.min(3, Math.floor(at * 4)); }
    else if (roar) { ranim = 'ability'; rk = 2; }
    if (dp === 'broken') { ranim = 'hurt'; rk = 0; }
    else if (dp === 'recover') { ranim = 'hurt'; rk = 1; }
    else if (dp === 'hit' || dp === 'clash') { ranim = 'hurt'; rk = hitF; }
    else if (dp === 'active') { ranim = 'attack'; rk = 2; }
    if (s.scene === 'mount' && num(s.sceneT, 0) >= num(s.sceneCfg && s.sceneCfg.roarAt, 2)) { roar = true; P.open = 1; if (!air) { P.pose = 'atk'; P.f = Math.floor(fract(t * 8) * 2) % 2; } }
    const showRider = s.rider !== false && TOON[id] !== undefined && (leapU == null || calm);
    // the defeat: flee down the road (away, shrinking) or crumble into the ground
    let fx = 0, fy = 0, fs = 1, fa = 1, sink = 0;
    const crumble = mid === 'nessus' || mid === 'pithos_of_ills';
    if (gone > 0) {
      if (crumble) { sink = ease(gone) * MT.h * 1.05; fa = 1 - seg(gone, 0.85, 1); }
      else { const u = ease(gone); fy = -u * 110; fs = 1 - 0.74 * u; fa = 1 - seg(gone, 0.75, 1); }
    }
    // broken: the mount kneels (front legs folded under, −18% height), easing back up over the break's last 20%
    if (dp === 'broken' && gone <= 0) sink = MT.h * 0.18 * (s.broken01 != null ? clamp(num(s.broken01, 1) * 5, 0, 1) : 1);
    const lean = clamp(s.lean != null ? num(s.lean, 0) : num(s.vx, 0) / 300, -1, 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    if (gone >= 1) { ctx.restore(); return; }
    if (calm) { drawFootBoss(ctx, id, s, 1 - leapU); ctx.globalAlpha *= leapU; }   // reduced motion: the two cross-fade
    // BOSSES2 PA: the Jar comes up out of the road
    if (s.rise01 != null && num(s.rise01, 1) < 1) {
      const u = clamp(num(s.rise01, 1), 0, 1); ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, 0, 0, MT.h * 0.5 * Math.min(1, u * 3), MT.h * 0.1 * Math.min(1, u * 3), 0); ctx.fill();
      dustPuffs(ctx, t, 0.2 + u * 0.6, MT.h * 0.7, true); ctx.beginPath(); ctx.rect(-400, -600, 800, 600); ctx.clip(); ctx.translate(0, MT.h * 1.05 * (1 - ease(u)));
    }
    if (gone > 0) { dustPuffs(ctx, t, gone, MT.h, crumble); }
    ctx.translate(fx, fy);
    ctx.scale(fs, fs);
    // the dark thrall aura behind the pair
    if (thrall > 0.01) {
      const p = 0.5 + 0.5 * Math.sin(t * 3);
      glowCore(ctx, 0, -MT.h * 0.55, MT.h * (0.85 + p * 0.06), '#7B3FF2', 0.32 * thrall * fa);
    }
    // PLAYTEST2 §4.3
    const esc = s.escal ? clamp(num(typeof s.escal === 'object' ? s.escal.n : s.escal, 0), 0, 5) : 0;
    if (esc >= 3 && gone <= 0) { ctx.save(); if (s.scene === 'mount') ctx.globalAlpha *= clamp(num(s.form01, 1), 0, 1); emberRim(ctx, t, MT, esc - 2); ctx.restore(); }
    ctx.globalAlpha *= fa;
    if (sink > 0) { ctx.beginPath(); ctx.rect(-400, -400, 800, 400); ctx.clip(); ctx.translate(0, sink); }
    if (lean) ctx.transform(1, 0, -lean * 0.12, 1, 0, 0);
    // wind-up: a crouch (−10% height) and the eyes flare; an attack lunges forward a little
    const tremble = tel > 0 ? Math.sin(t * 60) * 0.6 : 0;
    ctx.translate(tremble, 0);
    if (tel > 0) ctx.scale(1 + 0.05 * tel, 1 - 0.1 * tel);
    else if (dp === 'active') ctx.scale(1.08, 1.12);                                   // lunging at the camera, +12% stretch
    else if (dp === 'recover') { ctx.translate(0, MT.h * 0.04); ctx.scale(1.01, 0.96); } // slumped 4% lower
    else if (dp === 'hit') { const k6 = hitF ? 0.97 : 0.94; ctx.translate(0, -MT.h * (1 - k6) * 0.5); ctx.scale(k6, k6); }   // pushed 6% away
    else if (dp === 'clash') { ctx.rotate(hitF ? -0.03 : -0.07); ctx.scale(0.96, hitF ? 1.02 : 1.05); }               // recoil, head thrown back
    else if (lunge || (P.pose === 'atk' && !P.rear)) ctx.scale(1.05, 1.03);
    const back = mountSprite(mid, MT, 'back', P.pose, P.f, xk, b, mmode, P);
    const front = mountSprite(mid, MT, 'front', P.pose, P.f, xk, b, mmode, P);
    const flashOver = (e, layer) => {
      if (flash <= 0.01) return;
      if (LOCK.on) { blitFlash(ctx, layer ? (layer === 'back' ? back : front) : e, 0, 0, 1, flash * FLASH_SIL_A); return; }   // fixer: see drawToonRunner
      const ew = layer ? mountSprite(mid, MT, layer, P.pose, P.f, xk, b, far ? 'wf' : 'w', P) : e;
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * flash; blit(ctx, ew, 0, 0, 1); ctx.globalAlpha = ga;
    };
    blit(ctx, back, 0, 0, 1);
    flashOver(back, 'back');
    const drawRider = () => {
      if (!showRider) return;
      const D = TOON[id];
      ctx.save();
      ctx.translate(MT.seat[0], MT.seat[1] + 25 * D.h);
      const rb = lockedHob('rider:' + id, ps * fs);
      if (dp === 'broken') { ctx.translate(0, 4 * D.h); ctx.rotate(0.12); }                     // the rider slumps forward
      else if (dp === 'hit' || dp === 'clash') { ctx.translate(0, -3 * (1 - hitF)); ctx.rotate(-0.1 * (1 - hitF * 0.6)); }  // head snapped back
      // in a duel a rider fully in thrall draws only its thrall sprite (half the sprites, DUEL §1.2 budget)
      const thrOnly = duel && thrall >= 0.99;
      if (!thrOnly) blit(ctx, toonFig(id, 'front', ranim, rk, rb, far ? 'f' : 'n', true), 0, 0, 1);
      if (thrall > 0.01) {
        const et = toonFig(id, 'front', ranim, rk, rb, far ? 'tf' : 't', true);
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * thrall;
        blit(ctx, et, 0, 0, 1);
        ctx.globalAlpha = ga;
        const E = et.extra && et.extra.eyes;
        if (E) for (let i = 0; i < E.length; i += 2) glow(ctx, E[i], E[i + 1], 6 + tel * 4, TEAL, thrall);
        // the thread to the Underworld, faint
        if (!far) { ctx.strokeStyle = 'rgba(92,242,214,' + (0.35 * thrall) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -400); ctx.stroke(); }
      }
      if (flash > 0.01) flashOver(LOCK.on ? toonFig(id, 'front', ranim, rk, rb, thrOnly ? (far ? 'tf' : 't') : (far ? 'f' : 'n'), true) : toonFig(id, 'front', ranim, rk, rb, far ? 'wf' : 'w', true), null);
      ctx.restore();
    };
    if (!MT.riderOver) drawRider();
    blit(ctx, front, 0, 0, 1);
    flashOver(front, 'front');
    if (MT.riderOver) drawRider();
    if (leapU != null && !calm && s.rider !== false) {   // the leap into the saddle: from the road beside it, over the top, down
      const D = TOON[id], k = lerp(footKOf(id), 1, ease(leapU)), x0 = MT.seat[0] + 54, sit = leapU > 0.86;
      footFig(ctx, id, sit ? 'hurt' : 'jump', sit ? 1 : leapU < 0.3 ? 1 : 2, k, { dx: lerp(x0, MT.seat[0], leapU), dy: lerp(0, MT.seat[1] + 25 * D.h, leapU) - Math.sin(leapU * Math.PI) * MT.h * 0.75, rot: -0.3 * Math.sin(leapU * Math.PI) });
    }
    // mount eyes: teal soulfire while in thrall, flaring on the wind-up; the drakon's throat glows when it opens
    const E = front.extra && front.extra.eyes;
    if (E) {
      const ea = Math.max(thrall, 0.25), er = (5 + tel * 6) * (mid === 'colchian_drakon' ? 1.3 : 1);
      const col = thrall > 0.5 ? TEAL : '#FFD54A';
      for (let i = 0; i < E.length; i += 2) glow(ctx, E[i], E[i + 1], er, col, ea * (0.7 + 0.3 * tel));
    }
    const th = front.extra && front.extra.throat;
    if (th && P.open > 0) glow(ctx, th[0], th[1], 16, '#5CF2D6', 0.6);
    if (s.enraged) glowCore(ctx, 0, -MT.h * 0.5, MT.h * 0.7, '#FF2E88', 0.12 + 0.08 * Math.sin(t * 10));
    ctx.restore();
  }
  function dustPuffs(ctx, t, u, h, crumble) {
    for (let i = 0; i < 7; i++) {
      const k = fract(u * 3 + i / 7);
      ctx.globalAlpha = (1 - k) * 0.6 * (1 - u * 0.6);
      ctx.fillStyle = crumble ? (i % 2 ? '#C8643A' : '#E8D8B8') : '#F4D8A8';
      const x = (i - 3) * h * 0.18 + Math.sin(i * 7.1) * 6;
      ctx.beginPath(); circ(ctx, x, -k * h * 0.4, 5 + k * h * 0.12); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- PLAYTEST3 C3.1: Ares, Lord of War, on foot with his two hounds -------------------------------------------
  // A figure of his own ('ares_lord'): black iron, crimson cape and crest, burning eyes, a great spear in the right hand and
  // the round shield on the left arm, always seen from the front and drawn 1.9 times a runner's height. The poses are given as
  // elbow and hand points from the shoulder; P.spear = {a: angle, k: length (foreshortening), g: how far behind the hand}.
  const LORD_BOX = { x0: -86, y0: -128, w: 172, h: 138 };
  const LORD_EYE = '#FF5A2E';
  const LORD_RUN = [0, 4, 8, 12];
  function lordPose(pose, k, fig) {
    const P = { by: 0, sx: 1, sy: 1, tilt: 0, ph: 0.2 + k * 0.25, eyes: 'open', mouth: 'grit', legs: 0, look: 0, slung: false, aura: 0, ghost: false, legPose: 'plant', lord: true, shield: 1 };
    const W = (ex, ey, hx, hy) => ({ side: -1, rel: true, ex, ey, hx, hy, prop: true }), O = (ex, ey, hx, hy) => ({ side: 1, rel: true, ex, ey, hx, hy });
    const UP = -Math.PI / 2;
    const guardArm = () => O(8, 9, 3, 17);
    switch (pose) {
      case 'run': default: {
        runPose(P, LORD_RUN[k % 4], -1, 1, false, fig || 'ares_lord'); P.slung = false;
        const s = Math.sin(k * Math.PI / 2) * 1.6;
        P.arms = [W(-8, 9 + s, -12, 1 + s), O(8, 10 - s, 5, 18 - s)]; P.spear = { a: UP - 0.16, k: 1, g: 26 }; break;
      }
      case 'thrust0': P.legPose = 'crouch'; P.by = 3; P.sy = 0.96; P.arms = [W(-11, -3, -15, -13), O(9, 6, 15, 10)]; P.spear = { a: 0.62, k: 0.86, g: 34 }; break;
      case 'thrust1': P.legPose = 'lunge'; P.by = 3; P.sy = 1.02; P.mouth = 'open'; P.arms = [W(-3, 10, 3, 18), O(12, 2, 19, -4)]; P.spear = { a: Math.PI / 2 + 0.12, k: 0.62, g: 8, big: 1.75 }; break;
      case 'shield0': P.legPose = 'crouch'; P.by = 4; P.sy = 0.94; P.arms = [W(-9, 8, -14, 2), O(10, 7, 3, 9)]; P.spear = { a: UP - 0.3, k: 0.95, g: 26 }; P.shield = 1.2; break;
      case 'shield1': P.legPose = 'lunge'; P.by = 2; P.mouth = 'open'; P.arms = [W(-12, 4, -20, 2), O(1, 9, -9, 9)]; P.spear = { a: UP - 0.62, k: 0.95, g: 24 }; P.shield = 2; break;
      case 'reap0': P.legPose = 'crouch'; P.by = 5; P.sy = 0.93; P.tilt = -0.1; P.arms = [W(-10, 8, -20, 14), O(9, 7, 16, 4)]; P.spear = { a: Math.PI - 0.12, k: 0.86, g: 16 }; break;
      case 'reap1': P.legPose = 'wide'; P.by = 5; P.sy = 0.95; P.tilt = 0.08; P.mouth = 'open'; P.arms = [W(4, 12, 12, 22), O(11, 1, 18, -6)]; P.spear = { a: 0.2, k: 1.05, g: 22, big: 1.2 }; break;
      case 'stomp0': P.legPose = 'lift2'; P.by = -3; P.sy = 1.05; P.arms = [W(-10, -6, -13, -17), O(11, -3, 15, -13)]; P.spear = { a: UP - 0.12, k: 0.9, g: 34 }; break;
      case 'stomp1': P.legPose = 'wide'; P.by = 6; P.sy = 0.9; P.mouth = 'open'; P.arms = [W(-12, 5, -19, 12), O(12, 5, 19, 11)]; P.spear = { a: UP - 0.42, k: 0.95, g: 26 }; break;
      case 'shout0': P.legPose = 'crouch'; P.by = 4; P.sy = 0.93; P.arms = [W(-9, 7, -10, -2), O(9, 7, 6, 14)]; P.spear = { a: UP - 0.1, k: 0.95, g: 26 }; break;
      case 'shout1': P.legPose = 'wide'; P.sy = 1.06; P.roar = 1; P.arms = [W(-12, -2, -22, -10), O(12, -2, 22, -9)]; P.spear = { a: UP - 0.36, k: 0.95, g: 26 }; break;
      case 'point': P.legPose = 'plant'; P.mouth = 'open'; P.arms = [W(-4, 8, -1, 13), O(9, 9, 6, 17)]; P.spear = { a: Math.PI / 2 - 0.5, k: 0.72, g: 14, big: 1.35 }; break;
      case 'plant': P.legPose = 'plant'; P.arms = [W(-11, 5, -17, 0), O(8, 10, 5, 18)]; P.spear = { a: UP, k: 1, g: 48 }; break;
      case 'raise': P.legPose = 'plant'; P.sy = 1.05; P.arms = [W(-7, -11, -7, -23), O(10, 6, 16, 6)]; P.spear = { a: Math.PI / 2 - 0.14, k: 0.95, g: 40, big: 1.25 }; break;
      case 'strike': P.legPose = 'lunge'; P.by = 6; P.sy = 0.93; P.mouth = 'open'; P.arms = [W(1, 12, 6, 20), O(11, 3, 17, -3)]; P.spear = { a: Math.PI / 2 - 0.05, k: 0.7, g: 16, big: 1.7 }; break;
      // the phase scenes: the fork driven into the road beside him, prongs at his own feet (straight ahead they came out round the runner's)
      case 'planted': P.legPose = 'wide'; P.by = 4; P.sy = 0.97; P.mouth = 'open'; P.arms = [W(-13, 2, -24, 8), O(12, -3, 22, -11)]; P.spear = { a: Math.PI / 2 + 0.05, k: 0.62, g: 50, big: 1.05 }; break;
      // WORLDS C: the new lords' own poses. lift: the weapon held up to the sky; hurl: cocked back, then thrown; clap: arms wide,
      // then together; cast: the free hand raised, then pushed at the runner; helm: the helmet lifted, then pulled down
      case 'lift': P.legPose = 'wide'; P.sy = 1.05; P.mouth = 'open'; P.arms = [W(-7, -11, -5, -24), O(11, 3, 18, 8)]; P.spear = { a: UP + 0.12, k: 0.9, g: 36, big: 1.15 }; break;
      case 'hurl0': P.legPose = 'crouch'; P.by = 2; P.tilt = -0.07; P.arms = [W(-13, -5, -12, -20), O(10, 0, 18, -5)]; P.spear = { a: 0.35, k: 0.86, g: 34, big: 1.1 }; break;
      case 'hurl1': P.legPose = 'lunge'; P.by = 4; P.mouth = 'open'; P.arms = [W(-2, 10, 4, 19), O(12, 2, 19, -3)]; P.spear = fig === 'zeus_lord' ? null : { a: Math.PI / 2, k: 0.62, g: 8, big: 1.75 }; break;
      case 'clap0': P.legPose = 'wide'; P.sy = 1.03; P.arms = [W(-13, -4, -25, -9), O(13, -4, 25, -9)]; P.spear = { a: UP - 0.5, k: 0.85, g: 26 }; break;
      case 'clap1': P.legPose = 'wide'; P.by = 5; P.sy = 0.93; P.mouth = 'open'; P.arms = [W(-9, 9, 3, 11), O(9, 9, -3, 11)]; P.spear = null; break;
      case 'cast0': P.legPose = 'crouch'; P.by = 3; P.sy = 0.96; P.arms = [W(-11, 5, -17, 0), O(12, -4, 15, -18)]; P.spear = { a: UP, k: 0.95, g: 45 }; break;
      case 'cast1': P.legPose = 'lunge'; P.by = 3; P.mouth = 'open'; P.arms = [W(-12, 4, -18, 1), O(9, 6, 9, 15)]; P.spear = { a: UP - 0.2, k: 0.95, g: 40 }; break;
      case 'helm0': P.legPose = 'plant'; P.helmUp = 13; P.arms = [W(-11, 5, -17, 0), O(12, -8, 9, -25)]; P.spear = { a: UP, k: 0.95, g: 45 }; break;
      case 'helm1': P.legPose = 'crouch'; P.by = 3; P.sy = 0.95; P.arms = [W(-11, 6, -17, 1), O(12, -3, 11, -15)]; P.spear = { a: UP - 0.1, k: 0.95, g: 43 }; break;
      case 'hurt': P.legPose = 'lift'; P.by = -1; P.sy = k ? 0.98 : 1.03; P.tilt = k ? -0.05 : -0.13; P.eyes = 'shut'; P.arms = [W(-12, -1, -19, -6), O(12, 1, 18, -4)]; P.spear = { a: UP - 0.5, k: 0.9, g: 26 }; break;
      case 'broken': P.legPose = 'kneel'; P.by = 13; P.sy = 0.95; P.tilt = 0.1; P.eyes = 'shut'; P.headDrop = 3; P.arms = [W(-9, 9, -14, 15), O(7, 11, 4, 24)]; P.spear = { a: UP - 0.62, k: 0.86, g: 20 }; P.shield = 1.25; break;
      case 'knee': P.legPose = 'kneel'; P.by = 13; P.headDrop = 2; P.mouth = 'line'; P.arms = [W(-10, 4, -17, 0), O(7, 11, 4, 24)]; P.spear = { a: UP, k: 0.95, g: 35 }; P.shield = 1.25; break;
      case 'salute': P.legPose = 'kneel'; P.by = 13; P.mouth = 'line'; P.bare = 1; P.arms = [Object.assign(W(-10, -8, -13, -21), { prop: false }), O(7, 11, 4, 24)]; P.spear = null; P.shield = 1.25; break;
    }
    if (fig) { P.lord = false; P.mood = pose; if (pose === 'broken') { P.bare = 1; if (P.spear) P.spear.dull = 1; } if (pose === 'salute') P.bare = 0; }
    return P;
  }
  // the great spear: a long ash-black shaft with bronze rings, a leaf blade with a crimson tassel. big: the head's scale (nearer)
  function drawGreatSpear(c, x, y, S) {
    c.save(); c.translate(x, y); c.rotate(S.a);
    const L = 78 * S.k, g = S.g * S.k, b = S.big || 1;
    tInkLine(c, (cc) => { cc.moveTo(-g, 0); cc.lineTo(L - g, 0); }, '#4A3A34', 2.8);
    toon(c, (cc) => { cc.moveTo(-g - 5, 0); cc.lineTo(-g + 1, -1.8); cc.lineTo(-g + 1, 1.8); cc.closePath(); }, '#B8862E', { sh: 0, lw: 1.2 });
    c.translate(L - g, 0); c.scale(b, b);
    toon(c, (cc) => { cc.moveTo(-3, 1); cc.quadraticCurveTo(-5, 7, -10, 8.6); cc.quadraticCurveTo(-7.6, 4.6, -7, 1); cc.moveTo(-3, -1); cc.quadraticCurveTo(-6, -5, -10.6, -5.4); cc.quadraticCurveTo(-8, -3, -7, -1); }, '#C8142C', { sh: 0, lw: 1.1 });
    toon(c, (cc) => cc.rect(-3.4, -2.2, 3.8, 4.4), '#D8A83C', { sh: 0, lw: 1.1 });
    toon(c, (cc) => { cc.moveTo(0, -2); cc.quadraticCurveTo(5, -6.4, 17, 0); cc.quadraticCurveTo(5, 6.4, 0, 2); cc.closePath(); }, '#C9CED8', { sh: 1.2, lw: 1.4 });
    if (!TV.far) tLine(c, (cc) => { cc.moveTo(1.4, 0); cc.lineTo(13, 0); }, '#FFFFFF', 0.9, true);
    c.restore();
  }
  function lordShield(c, x, y, r) {
    toon(c, (cc) => circ(cc, x, y, r), '#3A3036', { sh: 2.2, lw: 2.4 });
    tLine(c, (cc) => circ(cc, x, y, r * 0.86), '#D8A83C', r * 0.13);
    toon(c, (cc) => circ(cc, x, y, r * 0.66), '#A81E2E', { sh: 1.4, lw: 1.2, hl: TV.far ? null : [x - r * 0.26, y - r * 0.3, r * 0.2, r * 0.1, -0.6] });
    // a boar's mask in bronze: snout, two tusks, burning eyes
    toon(c, (cc) => { cc.moveTo(x - r * 0.34, y - r * 0.4); cc.lineTo(x + r * 0.34, y - r * 0.4); cc.lineTo(x + r * 0.2, y + r * 0.34); cc.lineTo(x - r * 0.2, y + r * 0.34); cc.closePath(); }, '#D8A83C', { sh: 0, lw: 1.1 });
    if (TV.far) return;
    toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(x + sd * r * 0.18, y + r * 0.26); cc.quadraticCurveTo(x + sd * r * 0.5, y + r * 0.24, x + sd * r * 0.44, y - r * 0.1); cc.quadraticCurveTo(x + sd * r * 0.32, y + r * 0.08, x + sd * r * 0.18, y + r * 0.04); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 0.8 });
    c.fillStyle = TINK; c.beginPath(); circ(c, x - r * 0.15, y - r * 0.12, r * 0.07); circ(c, x + r * 0.15, y - r * 0.12, r * 0.07); circ(c, x - r * 0.07, y + r * 0.2, r * 0.045); circ(c, x + r * 0.07, y + r * 0.2, r * 0.045); c.fill();
  }
  // the head gear: a closed iron war helm with bronze edging, eyes burning in the T slot, and a tall crimson crest
  function lordHelm(c, P) {
    const IRON = '#3A3238', sw = Math.sin((P.ph || 0) * TAU) * 1.6;
    const crest = (cc) => {
      cc.moveTo(-5, -75); cc.quadraticCurveTo(-10, -84, -13.4 + sw, -95); cc.lineTo(-8.6 + sw, -94); cc.lineTo(-7.6 + sw, -103); cc.lineTo(-2.6 + sw, -98.6); cc.lineTo(0.6 + sw, -107); cc.lineTo(4 + sw, -99); cc.lineTo(9 + sw, -102.6); cc.lineTo(9.6 + sw, -94); cc.lineTo(14 + sw, -94.4); cc.quadraticCurveTo(10, -84, 5, -75); cc.closePath();
    };
    if (P.bare) {
      // the helmet lifted off in the salute: short dark hair, an old scar, the helmet held up in the right hand
      if (P.bare !== 2) {
        hairCapFront(c, { hair: '#2A1A16' }, false);
        tLine(c, (cc) => { cc.moveTo(-6.4, -66); cc.lineTo(-3.4, -55.6); }, '#7A2A22', 1.2, true);
        const g = armGeo(P.arms[0], 1.32);
        c.save(); c.translate(g.hx - 1, g.hy + 38); c.scale(0.78, 0.78); lordHelm(c, { bare: 0, ph: 0.2, eyes: 'none', mouth: 'grit' }); c.restore();
      }
      return;
    }
    toon(c, crest, '#D8182E', { sh: 2, lw: 1.8, hl: TV.far ? null : [-4 + sw * 0.6, -90, 1.2, 5, 0.1] });
    const path = (cc) => {
      cc.moveTo(-13, -51.4); cc.lineTo(-13.6, -64); cc.quadraticCurveTo(-13, -77.4, 0, -77.6); cc.quadraticCurveTo(13, -77.4, 13.6, -64); cc.lineTo(13, -51.4);
      cc.lineTo(7.6, -48); cc.lineTo(2.2, -50.6); cc.lineTo(2.2, -56.6); cc.lineTo(-2.2, -56.6); cc.lineTo(-2.2, -50.6); cc.lineTo(-7.6, -48); cc.closePath();
    };
    toon(c, (cc) => circ(cc, 0, -60, 9), '#120A0E', { sh: 0, lw: 0 });
    toon(c, path, IRON, { sh: 2.6, lw: 2, hl: TV.far ? null : [-6, -72, 3.4, 1.6, -0.4] });
    // the eye slot and the burning eyes
    const shut = P.eyes === 'shut';
    toon(c, (cc) => { cc.moveTo(-10.4, -64.6); cc.lineTo(-1.8, -60.8); cc.lineTo(1.8, -60.8); cc.lineTo(10.4, -64.6); cc.lineTo(9.4, -57.6); cc.lineTo(2.2, -56.4); cc.lineTo(-2.2, -56.4); cc.lineTo(-9.4, -57.6); cc.closePath(); }, '#120A0E', { sh: 0, lw: 1.2 });
    if (P.eyes === 'none') { /* an empty helmet */ } else if (shut) tLine(c, (cc) => { cc.moveTo(-8.4, -60); cc.lineTo(-3, -59); cc.moveTo(8.4, -60); cc.lineTo(3, -59); }, LORD_EYE, 1.4, true);
    else {
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 9, -62.6); cc.lineTo(sd * 2.8, -59.8); cc.quadraticCurveTo(sd * 5, -56.8, sd * 8.6, -58.6); cc.closePath(); } }, LORD_EYE, { sh: 0, lw: 0, raw: true });
      if (P.closeup) {
        // the stare-down: slit pupils in burning eyes, under a heavy iron brow
        c.fillStyle = '#FFC24A'; c.beginPath(); for (const sd of [-1, 1]) { c.moveTo(sd * 8, -61.6); c.lineTo(sd * 3.6, -59.6); c.quadraticCurveTo(sd * 5.2, -57.6, sd * 7.9, -59); c.closePath(); } c.fill();
        c.fillStyle = '#FFF4C8'; c.beginPath(); circ(c, -5.9, -59.7, 0.95); circ(c, 5.9, -59.7, 0.95); c.fill();
        c.fillStyle = TINK; c.beginPath(); ell(c, -5.9, -59.6, 0.34, 1.1, 0); ell(c, 5.9, -59.6, 0.34, 1.1, 0); c.fill();
        c.strokeStyle = '#5A4E58'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-10, -70); c.lineTo(-7.4, -73); c.moveTo(7, -53); c.lineTo(9.8, -55.4); c.moveTo(8.6, -71.6); c.lineTo(10.6, -69); c.stroke();
      } else { c.fillStyle = '#FFE28A'; c.beginPath(); ell(c, -5.8, -59.8, 1.4, 1.1, 0.3); ell(c, 5.8, -59.8, 1.4, 1.1, -0.3); c.fill(); }
    }
    if (!TV.far) {
      tLine(c, (cc) => { cc.moveTo(-12, -66.8); cc.quadraticCurveTo(-7, -68, 0, -63.6); cc.quadraticCurveTo(7, -68, 12, -66.8); }, '#D8A83C', 1.7);
      // two boar tusks on the cheek plates
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 8, -50.6); cc.quadraticCurveTo(sd * 14.6, -50.4, sd * 14.4, -57.4); cc.quadraticCurveTo(sd * 11.6, -53.8, sd * 8, -54); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 1 });
    }
    if (P.mouth === 'open' || P.roar) toon(c, (cc) => ell(cc, 0, -51.4, 2.6, P.roar ? 3.6 : 2.4, 0), '#7A1420', { sh: 0, lw: 1.1 });
  }
  function lordCape(c, P) {
    const s = Math.sin((P.ph || 0) * TAU) * 3, f = P.roar ? 8 : P.run != null ? 4 : 0, h = P.legPose === 'kneel' ? 13 : 0;
    toon(c, (cc) => {
      cc.moveTo(-15, -50); cc.quadraticCurveTo(-26 - f, -34, -25 - f + s, -7 - h); cc.lineTo(-19 + s, -10 - h); cc.lineTo(-13 + s, -4 - h); cc.lineTo(-5, -9 - h); cc.lineTo(3, -4 - h); cc.lineTo(11 + s, -9 - h); cc.lineTo(18 + s, -4 - h); cc.lineTo(26 + f + s, -8 - h); cc.quadraticCurveTo(26 + f, -34, 15, -50); cc.closePath();
    }, '#A8182C', { sh: 3, lw: 2 });
  }
  function lordDress(c, bw) {
    // spiked iron shoulder guards and the bronze boss on the cuirass
    for (const sd of [-1, 1]) {
      toon(c, (cc) => { cc.moveTo(sd * 6.4 * bw, -51); cc.quadraticCurveTo(sd * 12 * bw, -56, sd * 16 * bw, -47.4); cc.lineTo(sd * 14.8 * bw, -42); cc.quadraticCurveTo(sd * 11 * bw, -46.4, sd * 7.4 * bw, -45.4); cc.closePath(); }, '#4A4048', { sh: 1.4, lw: 1.6 });
      if (!TV.far) toon(c, (cc) => { cc.moveTo(sd * 11 * bw, -52.6); cc.lineTo(sd * 14.6 * bw, -58); cc.lineTo(sd * 14.4 * bw, -50); cc.closePath(); }, '#D8A83C', { sh: 0, lw: 1.1 });
    }
    if (!TV.far) toon(c, (cc) => { cc.moveTo(0, -46); cc.lineTo(3.6, -42); cc.lineTo(0, -37); cc.lineTo(-3.6, -42); cc.closePath(); }, '#D8182E', { sh: 0, lw: 1.1 });
  }
  // ---- WORLDS C.1-C.3: Hades, Poseidon and Zeus as final bosses: weapon, cape, dress and head, front view only ----
  const LSH = { sh: 0, lw: 1.2 };
  function drawLordWeapon(c, x, y, S, key) {
    c.save(); c.translate(x, y); c.rotate(S.a);
    const b = S.big || 1;
    if (key === 'sky_lord') {   // the thunderbolt: a jagged bar held in its middle, pointed at both ends
      const L = 25 * S.k * (0.75 + 0.25 * b), w = 1 + (b - 1) * 0.5, col = S.dull ? '#7E7A96' : '#FFC83D';
      const B = (cc, q) => { const P = [[-L * 1.05, 1.4], [-L * 0.36, -5.6], [-L * 0.3, -1.4], [L * 0.32, -6.4], [L * 0.36, -1.8], [L * 1.35, -0.6], [L * 0.34, 6], [L * 0.28, 1.8], [-L * 0.32, 6.4], [-L * 0.36, 2.2]]; P.forEach((v, i) => (i ? cc.lineTo(v[0] * q, v[1] * w * q) : cc.moveTo(v[0] * q, v[1] * w * q))); cc.closePath(); };
      toon(c, (cc) => B(cc, 1.12), col, { sh: S.dull ? 1 : 0, lw: 1.8 });
      if (!S.dull) toon(c, (cc) => B(cc, 0.62), '#FFFFFF', { sh: 0, lw: 0, raw: true });
      c.restore(); return;
    }
    const L = 78 * S.k, g = S.g * S.k, sea = key === 'sea_lord', M = sea ? '#FFC83D' : '#C9A24A';
    tInkLine(c, (cc) => { cc.moveTo(-g, 0); cc.lineTo(L - g, 0); }, sea ? '#2F8A9A' : '#3A3052', 3);
    if (!TV.far) toon(c, (cc) => { for (const u of [0.12, 0.62, 0.84]) cc.rect(-g + L * u - 1.4, -2.4, 2.8, 4.8); }, M, { sh: 0, lw: 1 });
    toon(c, (cc) => { cc.moveTo(-g - 6, 0); cc.lineTo(-g + 1, -2.2); cc.lineTo(-g + 1, 2.2); cc.closePath(); }, M, LSH);
    c.translate(L - g, 0); c.scale(b, b);
    if (sea) {
      toon(c, (cc) => { cc.moveTo(-3, -2.4); cc.quadraticCurveTo(-3, -11.6, 4, -12); cc.lineTo(20, -9.4); cc.lineTo(6, -5); cc.lineTo(6, -3.6); cc.lineTo(24, 0); cc.lineTo(6, 3.6); cc.lineTo(6, 5); cc.lineTo(20, 9.4); cc.lineTo(4, 12); cc.quadraticCurveTo(-3, 11.6, -3, 2.4); cc.closePath(); }, M, { sh: 1, lw: 1.3 });
      if (!TV.far) toon(c, (cc) => circ(cc, 0.6, 0, 2.2), '#FF9E7A', { sh: 0, lw: 1 });
    } else {
      toon(c, (cc) => { cc.moveTo(-3, -2); cc.quadraticCurveTo(0, -8.4, 7, -7.4); cc.lineTo(19, -5); cc.quadraticCurveTo(8, -4, 6, -1.6); cc.lineTo(6, 1.6); cc.quadraticCurveTo(8, 4, 19, 5); cc.lineTo(7, 7.4); cc.quadraticCurveTo(0, 8.4, -3, 2); cc.closePath(); }, M, { sh: 1, lw: 1.5 });
      toon(c, (cc) => circ(cc, 1, 0, 2.6), S.dull ? '#6A6488' : '#5CF2D6', { sh: 0, lw: 1, raw: true });
    }
    c.restore();
  }
  function lordCloak(c, P, col, collar) {
    const s = Math.sin((P.ph || 0) * TAU) * 3, f = P.roar ? 8 : P.run != null ? 4 : 0, h = P.legPose === 'kneel' ? 13 : 0;
    toon(c, (cc) => { cc.moveTo(-15, -50); cc.quadraticCurveTo(-28 - f, -34, -27 - f + s, -6 - h); cc.lineTo(-19 + s, -10 - h); cc.lineTo(-12 + s, -3 - h); cc.lineTo(-4, -9 - h); cc.lineTo(4, -3 - h); cc.lineTo(12 + s, -9 - h); cc.lineTo(19 + s, -3 - h); cc.lineTo(28 + f + s, -8 - h); cc.quadraticCurveTo(28 + f, -34, 15, -50); cc.closePath(); }, col, { sh: 3, lw: 2 });
    if (collar) toon(c, (cc) => { cc.moveTo(-15, -46); cc.lineTo(-22, -73); cc.quadraticCurveTo(-12, -66, 0, -66); cc.quadraticCurveTo(12, -66, 22, -73); cc.lineTo(15, -46); cc.closePath(); }, collar, { sh: 2, lw: 2 });
  }
  function lordShoulders(c, bw, plate, spike) {
    for (const sd of [-1, 1]) {
      if (spike) toon(c, (cc) => { for (const q of [[10, -53, 13, -61, 13.4, -52], [13, -51, 18.4, -57, 16, -48.6]]) { cc.moveTo(sd * q[0] * bw, q[1]); cc.lineTo(sd * q[2] * bw, q[3]); cc.lineTo(sd * q[4] * bw, q[5]); cc.closePath(); } }, spike, LSH);
      toon(c, (cc) => { cc.moveTo(sd * 6 * bw, -51); cc.quadraticCurveTo(sd * 12 * bw, -56.4, sd * 16.4 * bw, -47.4); cc.lineTo(sd * 15 * bw, -41.6); cc.quadraticCurveTo(sd * 11 * bw, -46, sd * 7.2 * bw, -45); cc.closePath(); }, plate, { sh: 1.4, lw: 1.6 });
      if (!TV.far) tLine(c, (cc) => { cc.moveTo(sd * 8.6 * bw, -49.6); cc.quadraticCurveTo(sd * 12.4 * bw, -51.6, sd * 14.6 * bw, -45.6); }, '#FFC83D', 1.2, true);
    }
  }
  // two slanted lit eyes without pupils (Hades: green, Zeus: white-blue)
  function litEyes(c, P, col, core) {
    if (P.eyes === 'shut') { tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 7.4, -59.6); cc.quadraticCurveTo(sd * 4.6, -57.8, sd * 2, -59.2); } }, col, 1.5, true); return; }
    toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 8.6, -62.6); cc.lineTo(sd * 1.9, -59.8); cc.quadraticCurveTo(sd * 4.6, -56.4, sd * 8, -58.6); cc.closePath(); } }, col, { sh: 0, lw: 1.2, raw: true });
    c.fillStyle = core; c.beginPath(); for (const sd of [-1, 1]) ell(c, sd * 5.5, -59.7, P.closeup ? 1.5 : 1.7, P.closeup ? 0.8 : 1.1, -sd * 0.3); c.fill();
  }
  const lordMouth = (P) => P.mouth === 'open' || P.roar;
  function hadesHelm(c, P) {
    const IRON = '#453A66', GD = '#C9A24A';
    // two horns, swept back and up
    toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 8.6, -72); cc.quadraticCurveTo(sd * 21, -73, sd * 25, -84); cc.quadraticCurveTo(sd * 26, -93, sd * 20, -101); cc.quadraticCurveTo(sd * 20.6, -90, sd * 16, -84.4); cc.quadraticCurveTo(sd * 12, -80.6, sd * 5, -80); cc.closePath(); } }, '#D8CDB8', { sh: 1.6, lw: 1.8 });
    toon(c, (cc) => { cc.moveTo(-12.6, -50); cc.lineTo(-13.6, -64); cc.quadraticCurveTo(-13, -79, 0, -80); cc.quadraticCurveTo(13, -79, 13.6, -64); cc.lineTo(12.6, -50); cc.lineTo(8.8, -53.4); cc.lineTo(9.6, -63.4); cc.quadraticCurveTo(4, -67.6, 0, -62.6); cc.quadraticCurveTo(-4, -67.6, -9.6, -63.4); cc.lineTo(-8.8, -53.4); cc.closePath(); }, IRON, { sh: 2.6, lw: 2, hl: TV.far ? null : [-6, -74, 3.2, 1.6, -0.4] });
    if (!TV.far) { tLine(c, (cc) => { cc.moveTo(-11.6, -65.6); cc.quadraticCurveTo(-5, -70.4, 0, -65.6); cc.quadraticCurveTo(5, -70.4, 11.6, -65.6); }, GD, 1.6); toon(c, (cc) => { cc.moveTo(0, -80.6); cc.lineTo(3, -74.6); cc.lineTo(0, -69); cc.lineTo(-3, -74.6); cc.closePath(); }, '#5CF2D6', { sh: 0, lw: 1.1, raw: true }); }
  }
  function stache(c, y, w) { c.moveTo(0, y - 0.9); c.quadraticCurveTo(w * 0.55, y - 2.2, w, y + 1.6); c.quadraticCurveTo(w * 0.45, y + 1.9, 0, y + 0.8); c.quadraticCurveTo(-w * 0.45, y + 1.9, -w, y + 1.6); c.quadraticCurveTo(-w * 0.55, y - 2.2, 0, y - 0.9); c.closePath(); }
  function seaCrown(c) {
    const yb = -69; toon(c, (cc) => { for (const q of [[-10, 13, -0.34, 2.2], [-5.2, 21, -0.14, 2.6], [0, 28, 0, 3], [5.2, 21, 0.14, 2.6], [10, 13, 0.34, 2.2]]) { const T = (u, v) => { const ca = Math.cos(q[2]), sa = Math.sin(q[2]); return [q[0] + v * ca + u * sa, yb + v * sa - u * ca]; }, h = q[1], r = q[3]; [[0, -r], [h * 0.42, -r * 0.7], [h * 0.6, -r * 2.1], [h * 0.62, -r * 0.6], [h, 0], [h * 0.8, r * 1.6], [h * 0.56, r * 0.7], [0, r]].forEach((p2, i) => { const z = T(p2[0], p2[1]); if (i) cc.lineTo(z[0], z[1]); else cc.moveTo(z[0], z[1]); }); cc.closePath(); } }, '#FF8A6E', { sh: 0, lw: 1.5 });
    toon(c, (cc) => { cc.moveTo(-12.6, -64); cc.quadraticCurveTo(0, -70.6, 12.6, -64); cc.lineTo(12.2, -70); cc.quadraticCurveTo(0, -76, -12.2, -70); cc.closePath(); }, '#FFC83D', { sh: 1, lw: 1.5 });
    if (!TV.far) toon(c, (cc) => { circ(cc, 0, -70.4, 2); circ(cc, -7.4, -68.8, 1.5); circ(cc, 7.4, -68.8, 1.5); }, '#7CE6E0', { sh: 0, lw: 0.9 });
  }
  function skyLaurel(c) {
    tInkLine(c, (cc) => { cc.moveTo(-12, -65); cc.quadraticCurveTo(0, -72.6, 12, -65); }, '#FFC83D', 2);
    const n = 5; for (let i = n - 1; i >= 0; i--) toon(c, (cc) => { for (const sd of [-1, 1]) { const u = i / (n - 1), x = sd * (12.6 - u * 10.4), y = -65.6 - Math.sin(u * 1.4) * 5.4, a = sd * (1.25 - u * 0.75); ell(cc, x + sd * 1.4, y - 2.6, 1.9, 4.4, a); } }, '#FFC83D', { sh: 0, lw: 1.1 });
  }
  const LORD_KEY = {
    under_lord(c, D, layer, P, bw) {
      if (layer === 'back') { lordCloak(c, P, D.cape, '#5E3A8E'); return; }
      if (layer !== 'over') return;
      if (!TV.far) tLine(c, (cc) => { for (const y of [-41.6, -37.4]) for (let i = -2; i <= 2; i++) { const x = i * 4.6 * (bw * 0.86); cc.moveTo(x - 2.2, y); cc.quadraticCurveTo(x, y + 2.8, x + 2.2, y); } }, '#6E629C', 1, true);   // iron scale
      lordShoulders(c, bw, '#453A66', '#C9A24A');
      const cu = !!P.closeup;
      // the short beard, then a face kept in the helmet's shadow
      toon(c, (cc) => { cc.moveTo(-9.6, -57); cc.quadraticCurveTo(-8.6, -47.6, 0, -44.4); cc.quadraticCurveTo(8.6, -47.6, 9.6, -57); cc.quadraticCurveTo(5.6, -51.2, 0, -51.4); cc.quadraticCurveTo(-5.6, -51.2, -9.6, -57); cc.closePath(); }, D.beard, { sh: 1, lw: 1.4 });
      c.fillStyle = 'rgba(30,20,56,' + (cu ? 0.62 : 0.5) + ')'; c.beginPath(); c.moveTo(-10, -59); c.arc(0, -61, 10.2, Math.PI - 0.2, TAU + 0.2); c.quadraticCurveTo(5, -54.6, 0, -57); c.quadraticCurveTo(-5, -54.6, -10, -59); c.fill();
      litEyes(c, P, D.eye, '#FFFFFF');
      tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 9, -65); cc.lineTo(sd * 1.6, -61.6); } }, D.hair, cu ? 2.2 : 1.9, true);
      tLine(c, (cc) => { cc.moveTo(0.2, -58); cc.quadraticCurveTo(1.8, -55.8, 0, -55.4); }, TINK, 1, true);
      if (lordMouth(P)) toon(c, (cc) => ell(cc, 0.4, -52.4, 2.8, 2.2, 0), '#3A0E2E', LSH);
      else tLine(c, (cc) => { cc.moveTo(-2.6, -53); if (P.eyes === 'shut') cc.lineTo(2.6, -53); else cc.quadraticCurveTo(2, -51.8, 4.4, -54.6); }, TINK, 1.3, true);   // half a smile
      if (P.bare) {
        hairCapFront(c, { hair: D.hair }, true);
        c.save(); c.translate(38, -27); c.rotate(1.9); c.scale(0.8, 0.8); c.translate(0, 64); hadesHelm(c, P); c.restore();   // it has rolled off to his left
      } else if (P.helmUp) { hairCapFront(c, { hair: D.hair }, true); c.save(); c.translate(0, -P.helmUp); hadesHelm(c, P); c.restore(); } else hadesHelm(c, P);
    },
    sea_lord(c, D, layer, P, bw) {
      const sw = Math.sin((P.ph || 0) * TAU) * 1.4;
      if (layer === 'back') {
        lordCloak(c, P, D.cape, null);
        toon(c, (cc) => { cc.moveTo(-12, -70); cc.quadraticCurveTo(-21, -58, -18 + sw, -40); cc.quadraticCurveTo(-13, -44, -9, -38); cc.lineTo(9, -38); cc.quadraticCurveTo(13, -44, 18 + sw, -40); cc.quadraticCurveTo(21, -58, 12, -70); cc.closePath(); }, D.hair, { sh: 2, lw: 1.8 }); return;
      }
      if (layer !== 'over') return;
      if (!TV.far) tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 1.6, -38); cc.lineTo(sd * 5, -37.4); cc.moveTo(sd * 1.6, -35.8); cc.lineTo(sd * 4.6, -35.4); } }, celOf(tc(D.skin)), 1.2, true);
      lordShoulders(c, bw, '#C98A3A', '#FF8A6E');
      hairCapFront(c, D, false);
      // the beard, down to the chest, in three locks
      toon(c, (cc) => { cc.moveTo(-10.6, -61); cc.quadraticCurveTo(-14.4, -48, -9.4, -38 + sw * 0.4); cc.quadraticCurveTo(-6.4, -32, -4.4, -36); cc.quadraticCurveTo(-2.4, -28.6 + sw, 0, -34); cc.quadraticCurveTo(2.4, -28.6 + sw, 4.4, -36); cc.quadraticCurveTo(6.4, -32, 9.4, -38 + sw * 0.4); cc.quadraticCurveTo(14.4, -48, 10.6, -61); cc.lineTo(8.8, -58.4); cc.quadraticCurveTo(8, -53.6, 4.6, -52.4); cc.quadraticCurveTo(0, -50.4, -4.6, -52.4); cc.quadraticCurveTo(-8, -53.6, -8.8, -58.4); cc.closePath(); }, D.beard, { sh: 1.8, lw: 1.7, hl: TV.far ? null : [-6.4, -48, 1.3, 3.4, 0.3] });
      if (!TV.far) tLine(c, (cc) => { cc.moveTo(-4.4, -46); cc.quadraticCurveTo(-5.4, -41, -3.4, -37.6); cc.moveTo(4.4, -46); cc.quadraticCurveTo(5.4, -41, 3.4, -37.6); cc.moveTo(0, -47); cc.lineTo(0, -37.4); }, '#1F7A5E', 1.1, true);
      if (lordMouth(P)) toon(c, (cc) => ell(cc, 0, -52.4, 3, 2.4, 0), '#5A1424', LSH);
      toon(c, (cc) => stache(cc, -55.2, 6.4), D.beard, { sh: 0, lw: 1.1 });
      // he looks down his nose: heavy lids half shut, the pupils low
      if (P.eyes === 'shut') tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 7.6, -60.4); cc.quadraticCurveTo(sd * 4.8, -58.4, sd * 2, -60); } }, TINK, 1.5, true);
      else {
        toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 8.2, -61.6); cc.lineTo(sd * 1.6, -60.8); cc.quadraticCurveTo(sd * 4.6, -55.8, sd * 8.2, -61.6); cc.closePath(); } }, '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
        c.fillStyle = D.eye; c.beginPath(); for (const sd of [-1, 1]) circ(c, sd * 4.6, -59.4, 1.5); c.fill(); c.fillStyle = TINK; c.beginPath(); for (const sd of [-1, 1]) circ(c, sd * 4.6, -59.2, 0.75); c.fill();
        tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 9, -62); cc.lineTo(sd * 1.2, -61); } }, TINK, 1.4, true);
      }
      tLine(c, (cc) => { cc.moveTo(0.2, -60); cc.quadraticCurveTo(2.2, -57.4, 0, -56.8); }, TINK, 1.1, true);
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 9.4, -65.2); cc.lineTo(sd * 1.6, -63.8); cc.lineTo(sd * 1.8, -62); cc.lineTo(sd * 9, -63); cc.closePath(); } }, '#1F7A5E', { sh: 0, lw: 1 });
      if (P.bare) { c.save(); c.translate(4, -66); c.rotate(0.42); c.translate(0, 65); seaCrown(c); c.restore(); } else seaCrown(c);
    },
    sky_lord(c, D, layer, P, bw) {
      const sw = Math.sin((P.ph || 0) * TAU) * 1.4;
      if (layer === 'back') {
        if (P.bare) { toon(c, (cc) => cc.rect(-34, -31, 68, 18), '#FBF2E6', { sh: 3, lw: 2 }); toon(c, (cc) => cc.rect(-38, -35, 76, 6), '#FFC83D', { sh: 1.4, lw: 1.8 }); }   // he sits on the temple's lowest step
        lordCloak(c, P, D.cape, null);
        toon(c, (cc) => { cc.moveTo(-11, -74); cc.quadraticCurveTo(-23, -66, -19 + sw, -46); cc.quadraticCurveTo(-15.4, -49, -12, -43); cc.lineTo(12, -43); cc.quadraticCurveTo(15.4, -49, 19 + sw, -46); cc.quadraticCurveTo(23, -66, 11, -74); cc.closePath(); }, D.hair, { sh: 2, lw: 1.8 }); return;
      }
      if (layer !== 'over') return;
      // the storm-grey toga thrown over the left shoulder, then the shoulder guards
      toon(c, (cc) => { cc.moveTo(13 * bw * 0.86, -50); cc.lineTo(2, -50.6); cc.quadraticCurveTo(-4, -40, -9 * bw, -34.6); cc.lineTo(-9.6 * bw, -27); cc.quadraticCurveTo(4, -32, 12.6 * bw * 0.9, -41); cc.closePath(); }, '#5A60A0', { sh: 1.8, lw: 1.6 });
      lordShoulders(c, bw, '#FFC83D', null);
      if (P.closeup) { c.fillStyle = 'rgba(42,30,84,0.2)'; c.beginPath(); c.arc(0, -61, 9.8, Math.PI, TAU); c.quadraticCurveTo(5, -55.4, 0, -57.6); c.quadraticCurveTo(-5, -55.4, -9.8, -61); c.fill(); }
      litEyes(c, P, D.eye, '#FFFFFF');
      tLine(c, (cc) => { cc.moveTo(0.2, -59); cc.quadraticCurveTo(2.2, -56.4, 0, -55.8); }, TINK, 1.1, true);
      hairCapFront(c, D, true);
      // a broad beard, squared off, with curls at the end
      toon(c, (cc) => { cc.moveTo(-10.8, -62); cc.quadraticCurveTo(-16, -50, -12.4, -41); cc.quadraticCurveTo(-10.6, -35.4, -7.4, -38.6); cc.quadraticCurveTo(-5, -33, -2.4, -37); cc.quadraticCurveTo(0, -31.6, 2.4, -37); cc.quadraticCurveTo(5, -33, 7.4, -38.6); cc.quadraticCurveTo(10.6, -35.4, 12.4, -41); cc.quadraticCurveTo(16, -50, 10.8, -62); cc.lineTo(9, -58); cc.quadraticCurveTo(8, -53.6, 4.6, -52.6); cc.quadraticCurveTo(0, -50.6, -4.6, -52.6); cc.quadraticCurveTo(-8, -53.6, -9, -58); cc.closePath(); }, D.beard, { sh: 2, lw: 1.8 });
      if (!TV.far) tLine(c, (cc) => { for (const x of [-7, -2.4, 2.4, 7]) { cc.moveTo(x, -48); cc.quadraticCurveTo(x + (x > 0 ? 1.4 : -1.4), -44, x * 0.92, -40.4); } }, '#BDB6C8', 1.1, true);
      if (lordMouth(P)) toon(c, (cc) => ell(cc, 0, -51.8, 3, 2.4, 0), '#5A1424', LSH);
      toon(c, (cc) => stache(cc, -54.8, 7), D.beard, { sh: 0, lw: 1.1 });
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 9.8, -67); cc.lineTo(sd * 1.4, -63.6); cc.lineTo(sd * 1.6, -61.2); cc.lineTo(sd * 9.4, -63.8); cc.closePath(); } }, D.hair, { sh: 0, lw: 1.2 });
      if (P.bare) { c.save(); c.translate(3, -67); c.rotate(0.36); c.translate(-1, 69); skyLaurel(c); c.restore(); } else skyLaurel(c);
    }
  };
  const LORD_MID = { x0: -86, y0: -134, w: 172, h: 150 }, LORD_UP = { lift: 1, raise: 1, shout1: 1, clap0: 1, hurl0: 1, cast1: 1 };
  const LORD_WIDE = { x0: -120, y0: -128, w: 202, h: 152 };   // the weapon drawn right back, the stagger, the fall
  const lordBox = (pose) => pose === 'thrust1' || pose === 'strike' || pose === 'point' || pose === 'hurl1' ? LORD_LOW2 : pose === 'reap0' || pose === 'hurt' || pose === 'broken' ? LORD_WIDE : LORD_UP[pose] ? LORD_HIGH : LORD_MID;
  const LORD_LOW2 = { x0: -74, y0: -122, w: 148, h: 192 };
  const LORD_HIGH = { x0: -86, y0: -168, w: 172, h: 180 };
  const LORD_LOW = { x0: -60, y0: -122, w: 120, h: 180 };   // the blade reaches past his feet toward the camera
  function lordSprite(pose, k, b, mode, fig, bare) {   // bare (BOSSES2 PA): Ares without his shield
    if (bare && !fig) return sprite('toon:boss:ares_lord:front:' + pose + '/ns:' + k + ':' + b + ':' + mode, pose === 'thrust1' || pose === 'strike' || pose === 'point' ? LORD_LOW : LORD_BOX, b, (c) => withToon(mode, 1.7, () => { const P = lordPose(pose, k); P.shield = 0; return renderToon(c, 'ares_lord', 'front', P); }));
    if (fig) {
      return sprite('toon:boss:' + fig + ':front:' + pose + ':' + k + ':' + b + ':' + mode, lordBox(pose), b, (c) => withToon(mode, 1.7, () => renderToon(c, fig, 'front', lordPose(pose, k, fig))));
    }
    return sprite('toon:boss:ares_lord:front:' + pose + ':' + k + ':' + b + ':' + mode, pose === 'thrust1' || pose === 'strike' || pose === 'point' ? LORD_LOW : LORD_BOX, b, (c) => withToon(mode, 1.7, () => renderToon(c, 'ares_lord', 'front', lordPose(pose, k))));
  }
  // a war-hound seen from the front, feet at (0, 0), about 62 u tall: lean and deep-chested, a spiked bronze collar
  TMOUNT.war_hounds = {
    lord: true, riderScale: 1.9, box: { x0: -30, y0: -76, w: 60, h: 82 }, seat: [0, 0], h: 150,
    draw(c, L, P) {
      if (L === 'back') return null;
      const rust = P.hound === 1, BODY = rust ? '#A8562E' : '#37313E', MUZ = rust ? '#E0A06A' : '#6A6072', CLAW = '#1A1020';
      const run = P.pose === 'run', l = (sd, o) => run ? Math.max(0, Math.sin(P.f / 4 * TAU + (sd > 0 ? 0 : 2.2) + (o || 0))) : 0, dn = P.pose === 'leap' ? 6 : 0;
      const tw = Math.sin(P.f / 4 * TAU) * 4;
      tInkLine(c, (cc) => { cc.moveTo(8, -34); cc.quadraticCurveTo(20, -40, 18 + tw, -56); }, BODY, 3);
      for (const sd of [-1, 1]) tLeg(c, [sd * 9, -28, sd * 13, -15 - l(sd, 2) * 4, sd * 11.5, -2 - l(sd, 2) * 7], 5, celOf(BODY), CLAW, 3.2);
      toon(c, (cc) => ell(cc, 0, -32 + dn, 14, 15, 0), BODY, { sh: 2.6, hl: [-5, -40 + dn, 3, 1.6] });
      for (const sd of [-1, 1]) {
        if (P.pose === 'leap') tLeg(c, [sd * 8, -28, sd * 16, -20, sd * 18, -6], 6, BODY, CLAW, 4);
        else tLeg(c, [sd * 7.4, -28, sd * 8.6, -14 - l(sd) * 5, sd * 8, -2.4 - l(sd) * 9], 6, BODY, CLAW, 4);
      }
      if (P.pose === 'howl') {
        // muzzle to the sky
        toon(c, (cc) => { cc.moveTo(-9, -42); cc.lineTo(-7, -56); cc.lineTo(-3, -74); cc.lineTo(4, -74); cc.lineTo(7, -56); cc.lineTo(9, -42); cc.closePath(); }, BODY, { sh: 2 });
        toon(c, (cc) => { cc.moveTo(-3, -74); cc.lineTo(0.4, -64); cc.lineTo(4, -74); cc.closePath(); }, '#8A1E2E', { sh: 0, lw: 1.2 });
        for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 6, -58); cc.lineTo(sd * 16, -54); cc.lineTo(sd * 8, -49); cc.closePath(); }, BODY, { sh: 0.6 });
        tLine(c, (cc) => { cc.moveTo(-6, -58); cc.lineTo(-2.4, -61); cc.moveTo(6, -58); cc.lineTo(2.4, -61); }, LORD_EYE, 1.6, true);
      } else {
        for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 3, -60 + dn); cc.lineTo(sd * 10.4, -75 + dn); cc.lineTo(sd * 11.4, -56 + dn); cc.closePath(); }, BODY, { sh: 0.8, lw: 1.9 });
        toon(c, (cc) => { cc.moveTo(-10.6, -58 + dn); cc.quadraticCurveTo(-9, -64 + dn, 0, -64 + dn); cc.quadraticCurveTo(9, -64 + dn, 10.6, -58 + dn); cc.quadraticCurveTo(10, -48 + dn, 5.4, -43 + dn); cc.lineTo(-5.4, -43 + dn); cc.quadraticCurveTo(-10, -48 + dn, -10.6, -58 + dn); cc.closePath(); }, BODY, { sh: 2, hl: [-4.6, -60 + dn, 2.2, 1.1] });
        if (P.open > 0) mouthOpen(c, 0, -40 + dn, 5, 5 * P.open, true);
        toon(c, (cc) => ell(cc, 0, -47 + dn, 5.8, 5, 0), MUZ, { sh: 1 });
        toon(c, (cc) => ell(cc, 0, -50 + dn, 2.6, 1.8, 0), CLAW, { sh: 0, lw: 0.8 });
        if (!(P.open > 0)) toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 3.8, -44 + dn); cc.lineTo(sd * 2.8, -40.4 + dn); cc.lineTo(sd * 1.6, -43.6 + dn); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 0.8, raw: true });
        toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 8.4, -57.6 + dn); cc.lineTo(sd * 2.4, -54 + dn); cc.quadraticCurveTo(sd * 5.4, -51.6 + dn, sd * 8.2, -54.4 + dn); cc.closePath(); } }, LORD_EYE, { sh: 0, lw: 1.3, raw: true });
        tLine(c, (cc) => { cc.moveTo(-9.4, -60 + dn); cc.lineTo(-2, -55.8 + dn); cc.moveTo(9.4, -60 + dn); cc.lineTo(2, -55.8 + dn); }, TINK, 1.8, true);
      }
      const cy = P.pose === 'howl' ? -43 : -37 + dn;
      toon(c, (cc) => { if (cc.roundRect) cc.roundRect(-10, cy, 20, 4, 2); else cc.rect(-10, cy, 20, 4); for (let i = 0; i < 4; i++) { const x = -7.2 + i * 4.8; cc.moveTo(x - 1.4, cy + 4); cc.lineTo(x, cy + 8); cc.lineTo(x + 1.4, cy + 4); } }, '#D8A83C', { sh: 0, lw: 1.3 });
      return { eyes: P.pose === 'howl' ? null : [-5.6, -55 + dn, 5.6, -55 + dn] };
    }
  };
  // WORLDS C.1: Cerberus at his master's knee: the Orpheus fight's three-headed dog in the dark palette
  TMOUNT.gate_hound = {
    lord: true, riderScale: 1.9, box: { x0: -64, y0: -104, w: 128, h: 110 }, seat: [0, 0], h: 160,
    draw(c, L, P) {
      if (L === 'back') return null;
      const Q = Object.assign({}, P, { pal: ['#3B304E', '#6E5E8C', '#7B3FF2', '#3E5A3A'] });
      TMOUNT.cerberus.draw(c, 'back', Q); return TMOUNT.cerberus.draw(c, 'front', Q);
    }
  };
  // C.2: a hippocamp, front view: horse to the ribs, the rest of it a fish in the surf it runs in
  TMOUNT.sea_steeds = {
    lord: true, riderScale: 1.95, box: { x0: -46, y0: -112, w: 92, h: 120 }, seat: [0, 0], h: 160,
    draw(c, L, P) {
      if (L === 'back') return null;
      const COAT = P.hound ? '#4498B4' : '#4FA8C0', MANE = '#E8FFFB', TAIL = '#1F5F7A', FIN = '#FF9E7A', a = P.f / 4 * TAU, run = P.pose === 'run', b = run ? Math.abs(Math.sin(a)) * 3 : 0, leap = P.pose === 'leap' ? 8 : 0, sw = Math.sin(a) * 3, y = -b - leap;
      toon(c, (cc) => { cc.moveTo(12, -24 + y); cc.quadraticCurveTo(34, -26 + y, 32 + sw, -50 + y); cc.lineTo(26 + sw, -50 + y); cc.quadraticCurveTo(26, -34 + y, 8, -34 + y); cc.closePath(); }, TAIL, { sh: 1.6 });
      toon(c, (cc) => { cc.moveTo(29 + sw, -48 + y); cc.lineTo(16 + sw, -63 + y); cc.lineTo(28 + sw, -58 + y); cc.lineTo(34 + sw, -70 + y); cc.lineTo(36 + sw, -57 + y); cc.lineTo(43 + sw, -58 + y); cc.closePath(); }, FIN, { sh: 1 });
      toon(c, (cc) => ell(cc, 0, -30 + y, 17, 20, 0), COAT, { sh: 3.4, hl: [-7, -40 + y, 3.6, 2.4] });
      if (!TV.far) tLine(c, (cc) => { for (const q of [-26, -19]) { cc.moveTo(-8, q + y); cc.quadraticCurveTo(0, q + 4 + y, 8, q + y); } }, TAIL, 1.4, true);
      for (const sd of [-1, 1]) { const l = run ? Math.max(0, Math.sin(a + (sd > 0 ? 0 : Math.PI))) : leap ? 0.9 : 0; tLeg(c, [sd * 9, -24 + y, sd * 12, -13 - l * 9 + y * 0.5, sd * 10, -3 - l * 11], 7, COAT, TAIL, 5); }
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 8, -76 + y); cc.lineTo(sd * 25, -90 + y); cc.lineTo(sd * 22, -76 + y); cc.lineTo(sd * 25, -64 + y); cc.lineTo(sd * 9, -62 + y); cc.closePath(); }, FIN, { sh: 1.2 });
      toon(c, (cc) => { cc.moveTo(-9, -66 + y); cc.lineTo(-12, -42 + y); cc.lineTo(12, -42 + y); cc.lineTo(9, -66 + y); cc.closePath(); }, COAT, { sh: 2 });
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 3, -84 + y); cc.lineTo(sd * 8.6, -100 + y); cc.lineTo(sd * 11, -82 + y); cc.closePath(); }, COAT, { sh: 0.8 });
      toon(c, (cc) => { cc.moveTo(-10.6, -84 + y); cc.quadraticCurveTo(0, -92 + y, 10.6, -84 + y); cc.lineTo(8.6, -62 + y); cc.quadraticCurveTo(7, -50 + y, 0, -49 + y); cc.quadraticCurveTo(-7, -50 + y, -8.6, -62 + y); cc.closePath(); }, COAT, { sh: 2.4, hl: [-5, -80 + y, 2, 3.4] });
      if (P.open) mouthOpen(c, 0, -49 + y, 5, 4.4, false);
      toon(c, (cc) => ell(cc, 0, -57 + y, 8, 6, 0), '#A8E4EC', { sh: 1.2 }); c.fillStyle = TINK; c.beginPath(); ell(c, -3, -56.6 + y, 1.3, 1.7, 0.3); ell(c, 3, -56.6 + y, 1.3, 1.7, -0.3); c.fill();
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 9.4, -76.6 + y); cc.lineTo(sd * 2.6, -72.4 + y); cc.quadraticCurveTo(sd * 5.8, -68.6 + y, sd * 9, -72 + y); cc.closePath(); } }, '#8CF5E4', { sh: 0, lw: 1.4, raw: true });
      toon(c, (cc) => { cc.moveTo(-5, -80 + y); cc.lineTo(-8 + sw, -96 + y); cc.lineTo(-2, -91 + y); cc.lineTo(1 + sw, -107 + y); cc.lineTo(4, -91 + y); cc.lineTo(9 + sw, -96 + y); cc.lineTo(5, -80 + y); cc.lineTo(0, -73 + y); cc.closePath(); }, MANE, { sh: 1.4 });
      if (!leap) { const ph = P.f * 1.6; toon(c, (cc) => { for (let i = 0; i < 6; i++) { const x = -29 + i * 11.6, r = 6.6 + 2 * Math.sin(ph + i * 2); cc.moveTo(x + r, -3); circ(cc, x, -3, r); } }, '#FFFFFF', { sh: 0, lw: 2 }); c.fillStyle = '#FFFFFF'; c.fillRect(-28, -6, 57, 6); }
      return { eyes: [-6, -73 + y, 6, -73 + y] };
    }
  };
  // C.3: the eagle, chest-high: 'run' = perched on the kerb with folded wings (it shuffles), 'fly' and 'leap' = on the wing
  TMOUNT.sky_eagle = {
    lord: true, riderScale: 2.05, box: { x0: -84, y0: -112, w: 168, h: 118 }, seat: [0, 0], h: 172,
    draw(c, L, P) {
      if (L === 'back') return null;
      const FE = '#6A4A2E', WG = '#4A3322', HD = '#F4EFE2', AU = '#FFC83D', fly = P.pose === 'fly' || P.pose === 'leap', a = P.f / 4 * TAU, fl = fly ? Math.sin(a) : 0, y = fly ? 0 : Math.sin(a) * 1.2;
      if (fly) for (const sd of [-1, 1]) {
        const tip = -62 - fl * 30, X = (v) => sd * v;
        toon(c, (cc) => { cc.moveTo(X(8), -58); cc.quadraticCurveTo(X(34), -82 - fl * 14, X(80), tip); cc.lineTo(X(70), tip + 14); cc.lineTo(X(72), tip + 24); cc.lineTo(X(56), tip + 24 + fl * 4); cc.lineTo(X(55), tip + 34 + fl * 8); cc.lineTo(X(38), -34 + fl * 2); cc.lineTo(X(34), -24); cc.lineTo(X(8), -28); cc.closePath(); }, WG, { sh: 3 });
        toon(c, (cc) => { cc.moveTo(X(8), -56); cc.quadraticCurveTo(X(32), -76 - fl * 12, X(60), tip + 4); cc.quadraticCurveTo(X(38), -54, X(8), -40); cc.closePath(); }, FE, { sh: 0, lw: 1.6 });
      }
      toon(c, (cc) => { cc.moveTo(-9, -16 + y); cc.lineTo(-12, -1 - (fly ? 0 : 0)); cc.lineTo(0, -5); cc.lineTo(12, -1); cc.lineTo(9, -16 + y); cc.closePath(); }, HD, { sh: 1.4 });
      for (const sd of [-1, 1]) { const ty = P.pose === 'leap' ? -2 : -4; tInkLine(c, (cc) => { cc.moveTo(sd * 7, -18 + y); cc.lineTo(sd * 8, ty); }, AU, 4); toon(c, (cc) => { for (const d of [-1, 0, 1]) { cc.moveTo(sd * 8 + d * 4 - 1.8, ty - 1); cc.lineTo(sd * 8 + d * 5.4, ty + 5); cc.lineTo(sd * 8 + d * 4 + 1.8, ty - 1); cc.closePath(); } }, AU, { sh: 0, lw: 1.2 }); }
      toon(c, (cc) => ell(cc, 0, -40 + y, 18, 27, 0), FE, { sh: 3.6, hl: [-7, -54 + y, 3.4, 5] });
      if (!TV.far) tLine(c, (cc) => { for (const q of [[-6, -44], [6, -44], [0, -37], [-6, -30], [6, -30]]) { cc.moveTo(q[0] - 3, q[1] + y); cc.quadraticCurveTo(q[0], q[1] + 4 + y, q[0] + 3, q[1] + y); } }, WG, 1.5, true);
      if (!fly) for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 9, -62 + y); cc.quadraticCurveTo(sd * 27, -58 + y, sd * 25, -34 + y); cc.lineTo(sd * 20, -7); cc.lineTo(sd * 17, -16); cc.lineTo(sd * 13, -10); cc.quadraticCurveTo(sd * 12, -40, sd * 9, -62 + y); cc.closePath(); }, WG, { sh: 2.4 });
      toon(c, (cc) => { cc.moveTo(-8, -92 + y); cc.lineTo(-13, -103 + y); cc.lineTo(-3, -96 + y); cc.lineTo(0, -106 + y); cc.lineTo(3, -96 + y); cc.lineTo(13, -103 + y); cc.lineTo(8, -92 + y); cc.closePath(); }, HD, { sh: 0, lw: 1.6 });
      toon(c, (cc) => { cc.moveTo(-14, -84 + y); cc.quadraticCurveTo(-12, -98 + y, 0, -98 + y); cc.quadraticCurveTo(12, -98 + y, 14, -84 + y); cc.lineTo(12, -66 + y); cc.lineTo(7, -61 + y); cc.lineTo(3, -65 + y); cc.lineTo(0, -58 + y); cc.lineTo(-3, -65 + y); cc.lineTo(-7, -61 + y); cc.lineTo(-12, -66 + y); cc.closePath(); }, HD, { sh: 2.6, hl: [-5, -92 + y, 3, 1.6] });
      if (P.open) toon(c, (cc) => { cc.moveTo(-5, -76 + y); cc.lineTo(5, -76 + y); cc.lineTo(0, -62 + y); cc.closePath(); }, '#8A1E2E', { sh: 0, lw: 1.4 });
      toon(c, (cc) => { cc.moveTo(-6, -83 + y); cc.quadraticCurveTo(0, -87 + y, 6, -83 + y); cc.quadraticCurveTo(5, -75 + y, 0, (P.open ? -72 : -66) + y); cc.quadraticCurveTo(-5, -75 + y, -6, -83 + y); cc.closePath(); }, AU, { sh: 1.4, lw: 1.8 });
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 12, -89 + y); cc.lineTo(sd * 4.4, -85.4 + y); cc.quadraticCurveTo(sd * 8, -80.4 + y, sd * 11.6, -84.6 + y); cc.closePath(); } }, '#BFEFFF', { sh: 0, lw: 1.5, raw: true });
      tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 13, -91.4 + y); cc.lineTo(sd * 3.6, -87 + y); } }, WG, 2.4, true);
      return { eyes: [-8.4, -85 + y, 8.4, -85 + y] };
    }
  };
  function drawMate(ctx, F, which, pose, f, open, x, y, s, a, flash, bite, alt) {
    if (a <= 0.01) return;
    const ps = pxScale(ctx) * s, far = isFar(ps), b = Math.min(4, lockedHob('b:' + F.mate, ps * LORD_FINE)), MT = TMOUNT[F.mate], n = pose === 'run' ? F.steps : pose === 'fly' ? 4 : 0, bi = bite != null ? bite : -1;
    const fr = n ? f % n : 0, e = mountSprite(F.mate, MT, 'front', pose, fr, ':h' + (F.pair ? which : 0) + (open ? ':o' : '') + (bi >= 0 ? ':b' + bi : ''), b, far ? 'f' : 'n', { f: fr, pose, open: open ? 1 : 0, hound: which, bite: bi, rear: 0 });
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= a; const up = alt || 0;
    ctx.fillStyle = 'rgba(26,16,32,' + (up > 4 ? 0.22 : 0.32) + ')'; ctx.beginPath(); ell(ctx, 0, 0, F.mateW * (up > 4 ? 0.8 : 1), 6, 0); ctx.fill();
    if (up) ctx.translate(0, -up);
    blit(ctx, e, 0, 0, 1);
    if (flash > 0.01) blitFlash(ctx, e, 0, 0, 1, flash);
    const E = e.extra && e.extra.eyes; if (E) for (let i = 0; i < E.length; i += 2) glow(ctx, E[i], E[i + 1], 7, F.eye, 0.5);
    ctx.restore();
  }
  // WORLDS C: what tells the four lords apart, for drawLordBoss. atk: [windup pose, active pose]; rush: attacks their animals run or
  // fly themselves; lit: from this phase the head and the weapon burn (cols), at: where on the head; long: how many seconds a blow's
  // effect lasts when it is not 0.42; mates: [side, x, y, scale] of each animal beside him
  const FINAL_FIGS = { ares: ['ares_lord', 'war_hounds'], hades: ['hades_lord', 'gate_hound'], poseidon: ['poseidon_lord', 'sea_steeds'], zeus: ['zeus_lord', 'sky_eagle'] };
  const LORD_FINE = 0.84;   // a sprite of these is drawn up to 1/0.84 larger than its pixels (Ares's are too): one bucket, a third fewer pixels
  const LORDS = {
    hades: { fig: 'hades_lord', mate: 'gate_hound', steps: 6, pair: 0, mateW: 40, eye: '#7CFFE0', eyes: 0.6, lit: 1, cols: ['#4A2E8A', '#8A5AE0', '#C9B4FF'], at: [0, 28, 8, 34], rim: '#7B3FF2', first: 'fork_lunge', rush: {}, mates: [[-1, -84, 8, 0.95]], long: { don_helm: 0.9, open_graves: 0.9, helm_veil: 0.6, dead_wail: 0.5, cerberus_bites: 0.5 },
      atk: { fork_lunge: ['thrust0', 'thrust1'], fork_reap: ['reap0', 'reap1'], cerberus_bites: ['point', 'point'], soul_tide: ['cast0', 'cast1'], grave_quake: ['raise', 'strike'], dead_wail: ['shout0', 'shout1'], helm_veil: ['helm0', 'helm1'], from_the_dark: ['helm0', 'thrust1'], gate_of_teeth: ['point', 'point'], don_helm: ['helm0', 'helm1'], open_graves: ['raise', 'planted'], defeat_hades: ['raise', 'strike'] } },
    poseidon: { fig: 'poseidon_lord', mate: 'sea_steeds', steps: 4, pair: 1, mateW: 34, eye: '#8CF5E4', eyes: 0, lit: 2, cols: ['#1F8FB0', '#8CF5E4', '#FFFFFF'], at: null, rim: '#2FB4EE', first: 'tide_lunge', rush: { steed_charge: 1, matched_pair: 1 }, mates: [[-1, -88, 9, 1], [1, 88, 9, 1]], long: { raise_tide: 0.9, flood_road: 0.9, breaker: 0.5, deep_call: 0.5, geysers: 0.5 },
      atk: { tide_lunge: ['thrust0', 'thrust1'], tide_reap: ['reap0', 'reap1'], breaker: ['lift', 'cast1'], steed_charge: ['point', 'point'], geysers: ['plant', 'raise'], earth_shaker: ['raise', 'strike'], deep_call: ['shout0', 'shout1'], matched_pair: ['point', 'point'], flood_and_fork: ['lift', 'cast1'], raise_tide: ['lift', 'lift'], flood_road: ['raise', 'planted'], defeat_poseidon: ['raise', 'strike'] } },
    zeus: { fig: 'zeus_lord', mate: 'sky_eagle', steps: 4, pair: 0, mateW: 26, eye: '#BFEFFF', eyes: 0.6, lit: 3, cols: ['#FFC83D', '#FFF3B0', '#FFFFFF'], at: [0, 17, 11, 26], rim: '#FFE36B', first: 'bolt_lance', rush: { eagle_dive: 1, wings_and_bolt: 1 }, mates: [[1, 98, 7, 0.86]], long: { call_eagle: 0.9, call_storm: 0.9, kings_wrath: 0.9, gather_storm: 0.5, falling_bolts: 0.5 },
      atk: { bolt_lance: ['hurl0', 'hurl1'], sky_sweep: ['reap0', 'reap1'], eagle_dive: ['point', 'point'], falling_bolts: ['lift', 'strike'], storm_lanes: ['lift', 'cast1'], thunderclap: ['clap0', 'clap1'], ground_current: ['raise', 'strike'], gather_storm: ['shout0', 'lift'], wings_and_bolt: ['point', 'point'], sky_wrath: ['hurl0', 'hurl1'], last_judgement: ['lift', 'cast1'], call_eagle: ['point', 'lift'], call_storm: ['lift', 'lift'], kings_wrath: ['shout0', 'shout1'], defeat_zeus: ['lift', 'strike'] } }
  };
  // a new boss's sprites, one per frame before the fight (core calls it while the final boss is still coming)
  function warmBoss(id) {   // 2.2 x the road camera's scale at his place: the size the duel camera settles at, upright and on its side
    const F = LORDS[id]; if (!F) return 0;
    let k = 1.55; try { if (G.CAM && G.CAM.project) k = 2.2 * num(G.CAM.project(520, 405, 0, {}).k, 1); } catch (e) { /* no camera yet */ }
    const gc = typeof document !== 'undefined' && document.getElementById('game'), dpr = gc && gc.clientWidth > 0 ? clamp(gc.width / gc.clientWidth, 0.5, 3) : 1, RS = num((G.DATA && G.DATA.BOSSES && G.DATA.BOSSES[id] || T0).riderScale, TMOUNT[F.mate].riderScale), ps = Math.max(0.5, k * RS * dpr), b = Math.min(4, hob(ps * LORD_FINE)), mode = isFar(ps) ? 'f' : 'n', seen = {};
    const add = (p, n) => { for (let i = 0; i < n; i++) if (!seen[p + i]) { seen[p + i] = 1; WARM.q.push(() => lordSprite(p, i, b, mode, F.fig)); } };
    add('run', 4); add('plant', 1); const P0 = (((G.DATA && G.DATA.BOSSES && G.DATA.BOSSES[id] || T0).phases || [])[0] || T0).duel; for (const a of P0 && P0.length ? P0 : Object.keys(F.atk)) if (F.atk[a]) { add(F.atk[a][0], 1); add(F.atk[a][1], 1); }
    const pm = Math.max(0.5, ps / RS * F.mates[0][3]), mb = Math.min(4, hob(pm * LORD_FINE)), mm = isFar(pm) ? 'f' : 'n', MT = TMOUNT[F.mate];
    for (let h = 0; h < (F.pair ? 2 : 1); h++) for (let f = 0; f < F.steps; f++) WARM.q.push(() => mountSprite(F.mate, MT, 'front', 'run', f, ':h' + h, mb, mm, { f, pose: 'run', open: 0, hound: h, bite: -1, rear: 0 }));
    if (F.mate === 'gate_hound') for (let q = 0; q < 3; q++) for (let f = 0; f < 4; f++) WARM.q.push(() => mountSprite(F.mate, MT, 'front', 'run', f, ':h0:o:b' + q, mb, mm, { f, pose: 'run', open: 1, hound: 0, bite: q, rear: 0 }));   // his bites, one head at a time
    return WARM.q.length;
  }
  function drawHound(ctx, which, pose, f, open, x, y, s, a, flash) {
    if (a <= 0.01) return;
    const ps = pxScale(ctx) * s, far = isFar(ps), b = Math.min(4, lockedHob('b:hound', ps)), MT = TMOUNT.war_hounds;
    const e = mountSprite('war_hounds', MT, 'front', pose, pose === 'run' ? f % 4 : 0, ':h' + which + (open ? ':o' : ''), b, far ? 'f' : 'n', { f, pose, open: open ? 1 : 0, hound: which });
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha *= a;
    ctx.fillStyle = 'rgba(26,16,32,0.32)'; ctx.beginPath(); ell(ctx, 0, 0, 19, 4.4, 0); ctx.fill();
    blit(ctx, e, 0, 0, 1);
    if (flash > 0.01) blitFlash(ctx, e, 0, 0, 1, flash);
    const E = e.extra && e.extra.eyes;
    if (E) for (let i = 0; i < E.length; i += 2) glow(ctx, E[i], E[i + 1], 6, LORD_EYE, 0.55);
    ctx.restore();
  }
  // which figure and hound pose a boss state shows: [figure pose, frame, hound pose, hounds' mouths open, stretch]
  const LORD_ATK = {
    spear_thrust: ['thrust0', 'thrust1'], shield_wall: ['shield0', 'shield1'], spear_reap: ['reap0', 'reap1'], hound_rush: ['point', 'point'], hounds_of_war: ['point', 'point'],
    war_stomp: ['stomp0', 'stomp1'], war_shout: ['shout0', 'shout1'], plant_spear: ['plant', 'plant'], war_cry: ['shout0', 'shout1'], lords_onslaught: ['thrust0', 'thrust1'], defeat_ares: ['raise', 'strike']
  };
  const LORD_ANIM = { stand: 'plant', victory: 'plant', plant: 'plant', kneel: 'knee', knee: 'knee', salute: 'salute', helmet: 'salute', raise: 'raise', strike: 'strike', shout: 'shout1', howl: 'plant' };
  function lordFlames(ctx, x, y, w, h, t, sd, cols) {
    const FC = cols || ['#E8301E', '#FF8A2A', '#FFE07A'];
    // three flat tongues, inked once: crest and spear burning in his last phase
    const tongue = (k, col, ww, hh) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - ww, y);
      for (let i = 0; i < 3; i++) { const x0 = x - ww + i * ww * 2 / 3, x1 = x0 + ww * 2 / 3, tip = hh * (i === 1 ? 1 : 0.66) * (1 + 0.16 * Math.sin(t * 13 + i * 2.3 + sd + k)), xm = (x0 + x1) / 2 + Math.sin(t * 9 + i + sd) * ww * 0.18; ctx.quadraticCurveTo(x0, y - tip * 0.6, xm, y - tip); ctx.quadraticCurveTo(x1, y - tip * 0.55, x1, y - hh * (i < 2 ? 0.2 : 0)); }
      ctx.quadraticCurveTo(x, y + ww * 0.7, x - ww, y); ctx.closePath(); ctx.fill();
    };
    tongue(0, FC[0], w, h); tongue(1, FC[1], w * 0.72, h * 0.72); tongue(2, FC[2], w * 0.4, h * 0.42);
  }
  // one hound down the stripe towards the runner and past him, off to the verge, as it lands (a second one follows its own blow)
  function lordHoundRun(ctx, which, u, f, s, sc, F) {
    let zb = 455, h = 140, lm = 1.15; const C = G.CAM;
    if (C && C.frame) { const F = C.frame(); h = num(F.height, 140) / 1.45 / sc; lm = num(F.latMul, 1.15) / 1.45 / sc; if (s.bx != null) zb = C.project(num(s.bx, 0), 405, 0, {}).z; }
    const sd = which ? 1 : -1, v = Math.min(1, u * 1.5), d = Math.min(zb - 150, 360 * v), k = zb / (zb - d), hx = (sd * 67 * (1 - v) + sd * Math.max(0, u - 0.55) * 420) * lm * k, hy = h * (k - 1) + 4, hs = 1.12 * Math.min(k, 2.4), a = 1 - seg(u, 0.82, 1);
    ctx.fillStyle = 'rgba(26,16,32,' + (0.3 * a) + ')'; ctx.beginPath(); ell(ctx, hx, hy, 26 * hs, 6 * hs, 0); ctx.fill();
    if (!F || F.mate !== 'sky_eagle') for (let i = 1; i < 4; i++) { const q = 360 * Math.max(0, v - i * 0.12), kk = zb / (zb - Math.min(zb - 150, q)); if (q > 8) killDust(ctx, hx * 0.92, h * (kk - 1) + 2, clamp(u * 0.8 + i * 0.16, 0, 0.95), 2, 9 * kk, i); }
    if (F) { const air = F.mate === 'sky_eagle'; drawMate(ctx, F, which, air ? 'fly' : v < 0.85 ? 'run' : 'leap', Math.floor(u * 14), 1, hx, hy, hs * (air ? 0.8 : 0.9), a, 0, null, air ? 10 + 46 * Math.abs(1 - 1.6 * v) : 0); return; }
    drawHound(ctx, which, v < 0.85 ? 'run' : 'leap', f, 1, hx, hy, hs, a, 0);
  }
  /* BOSSES2 PA, A5 / A8: how far a final boss's companions have come (0 not here, 1 in place). undefined = an old sheet: here. */
  function mateIn(s) {
    if (s.mates === false) return 0;
    if (s.scene === 'phase2' && s.mates) { const h = num(s.sceneCfg && s.sceneCfg.hitAt, 1.4); return s.sceneCalm ? clamp(num(s.form01, 1), 0, 1) : clamp((num(s.sceneT, 0) - h + 0.55) / 0.9, 0, 1); }
    return 1;
  }
  // a look that a phase adds (shield gone, helm on, fire, flood): undefined = the old phase rule; in its scene it grows with form01
  function lookIn(s, v, old, kind) { const on = v === undefined ? !!old : !!v; return !on ? 0 : s.scene === kind ? clamp(num(s.form01, 1), 0, 1) : 1; }
  // what a phase scene shows round him: the shield rolling off the road, the ground splitting under the hound, hands of the dead
  function lordScene(ctx, id, s, t, RS) {
    const h = num(s.sceneCfg && s.sceneCfg.hitAt, 1.4), v = num(s.sceneT, 0) - h;
    if (s.sceneCalm) return;
    if (s.scene === 'phase3' && id === 'ares' && v > 0 && v < 1.15) {
      const u = v / 1.15, x = 34 + 250 * u, y = -Math.abs(Math.sin(Math.min(1, u * 2.2) * Math.PI)) * 74 * (1 - u) - 18;
      ctx.save(); ctx.globalAlpha *= 1 - seg(u, 0.8, 1); ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, x, 6, 20, 5, 0); ctx.fill(); ctx.translate(x, y); ctx.rotate(u * 13); withToon('n', 1.7, () => lordShield(ctx, 0, 0, 21)); ctx.restore();
      for (let i = 0; i < 3; i++) killDust(ctx, x - 24 - i * 20, 4, fract(u * 3 + i / 3), 3, 12, i);
    }
    if (s.scene === 'phase3' && id === 'hades' && v > -0.5) {
      const up = ease(clamp((v + 0.5) / 0.6, 0, 1)) * (1 - seg(v, 0.75, 1.15));
      for (let i = 0; i < 5; i++) { const x = (i - 2) * 48 + (hash(i * 3) - 0.5) * 16, y = 6 + (i % 2) * 9, H = 46 * up * (0.8 + 0.3 * hash(i)); if (H < 2) continue;
        ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, x, y, 15, 5, 0); ctx.fill();
        for (const q of [[TINK, 9], ['#8A5AE0', 5.4]]) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.lineCap = 'round'; const sw = Math.sin(t * 7 + i * 2) * 5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 5, y - H * 0.5, x + sw, y - H); for (const f of [-1, 0, 1]) { ctx.moveTo(x + sw, y - H); ctx.lineTo(x + sw + f * 7, y - H - 11 + Math.abs(f) * 3); } ctx.stroke(); } }
    }
    if (s.scene === 'phase3' && id === 'zeus' && v > -0.1 && v < 0.9) for (let i = 0; i < 3; i++) {   // three bolts strike round him
      const u = (v + 0.1 - i * 0.16) / 0.3; if (u <= 0 || u >= 1) continue; const x = [-104, 96, -46][i], j = (n) => (hash(i * 9 + n + Math.floor(u * 3)) - 0.5) * 34;
      ctx.save(); ctx.globalAlpha *= 1 - u * u; ctx.beginPath(); ctx.moveTo(x + 40, -460); for (let n = 1; n < 6; n++) ctx.lineTo(x + 40 - n * 8 + j(n), -460 + n * 92); ctx.lineJoin = 'miter'; ctx.strokeStyle = '#FFC83D'; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); killBurst(ctx, x, 0, 26 + 30 * u, 1 - u, '#FFE36B', i);
    }
    void RS;
  }
  function drawAresBoss(ctx, id, MT, x, y, s) {
    const mi = mateIn(s), solo = mi <= 0, noShield = s.shield === false && !(s.scene === 'phase3' && num(s.form01, 1) <= 0);
    const t = num(s.t, 0), sc = num(s.scale, 1), RS = num(s.riderScale, 0) > 0 ? num(s.riderScale, 1.9) : MT.riderScale;
    const flash = clamp(num(s.flash, 0), 0, 1), gone = clamp(num(s.mountGone, 0), 0, 1), dp = typeof s.duelPose === 'string' ? s.duelPose : null;
    let tel = clamp(num(s.telegraph, 0), 0, 1); const att = s.attack || null, at = clamp(num(s.attackT, 0), 0, 1), phase = num(s.phase, 0);
    if (dp === 'windup' && tel <= 0) tel = 1;
    let r = BOSS_PH.get(s);
    if (!r) { r = { ph: s.phase, t: -9 }; BOSS_PH.set(s, r); }
    if (s.phase !== r.ph) { r.ph = s.phase; r.t = t; }
    const entry = s.mates === undefined && t >= r.t && t - r.t < 0.9, burning = s.burning != null ? !!s.burning : lookIn(s, s.fury, phase >= 2, 'phase3') > 0.4;
    // the figure
    let pose = 'run', k = Math.floor(fract(t * 1.9) * 4), hp = 'run', open = 0;
    const AT = LORD_ATK[att] || (att ? LORD_ATK.spear_thrust : null);
    const held = s.pose && LORD_ANIM[s.pose] ? LORD_ANIM[s.pose] : s.anim && LORD_ANIM[s.anim] && !dp ? LORD_ANIM[s.anim] : null;
    if (held) { pose = held; k = held === 'plant' ? Math.floor(fract(t * 1.2) * 2) : 0; hp = pose === 'plant' || pose === 'raise' || pose === 'strike' ? 'howl' : 'run'; }
    else if (dp === 'broken') { pose = 'broken'; k = 0; hp = 'stand'; }
    else if (dp === 'hit' || dp === 'clash') { pose = 'hurt'; k = s.hitT != null && num(s.hitT, 0) > 0.08 ? 0 : 1; }
    else if (dp === 'recover') { pose = AT && AT[1] !== 'point' ? AT[1] : noShield ? 'plant' : 'shield0'; k = 0; }
    else if (tel > 0 || dp === 'windup') { pose = (AT || LORD_ATK.spear_thrust)[0]; k = 0; open = tel > 0.5 ? 1 : 0; if (att === 'war_shout' || att === 'plant_spear' || att === 'war_cry' || att === 'defeat_ares') hp = 'howl'; }
    else if (dp === 'active' || (att && at < 0.9)) { pose = (AT || LORD_ATK.spear_thrust)[1]; k = 0; open = 1; if (att === 'war_shout' || att === 'plant_spear' || att === 'war_cry' || att === 'defeat_ares') hp = 'howl'; }
    else if (entry) { pose = phase >= 2 ? 'shout1' : 'plant'; k = 0; hp = 'howl'; }
    const f = Math.floor(fract(t * 2.3) * 4), rush = att === 'hound_rush' || att === 'hounds_of_war';
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    const lean = clamp(s.lean != null ? num(s.lean, 0) : num(s.vx, 0) / 300, -1, 1);
    // contact shadow, then the ember rim: always in the last phase, else from the stage's escalation
    ctx.fillStyle = 'rgba(26,16,32,0.34)'; ctx.beginPath(); ell(ctx, 0, 0, 44, 9, 0); ctx.fill();
    // (he is always the last boss of his world, so the stage alone does not light him: the fire is his last phase's sign)
    if (s.rider !== false && gone <= 0 && burning && !held && dp !== 'broken') emberRim(ctx, t, { h: MT.h * 0.86 }, 2);
    // the hounds at his knees: they flee past him up the road when the fight is lost (mountGone)
    const rushing = rush && (dp === 'active' || (!dp && att && tel <= 0 && at < 0.6)) ? 1 : 0;
    const which = s.hound != null ? (num(s.hound, 0) ? 1 : 0) : Math.floor(t / 1.5) % 2;
    const hounds = () => {
      if (solo) return;
      for (const h of [0, 1]) {
        const sd = h ? 1 : -1; let hx = sd * 67, hy = 9, hs = 1.12, ha = 1, po = hp;
        if (mi < 1) { hx += sd * 300 * (1 - ease(mi)); hy -= 10 * (1 - mi); po = 'run'; ha = clamp(mi * 6, 0, 1); }   // they run in from both sides
        else if (gone > 0) { const u = ease(gone); hx += sd * u * 40; hy -= u * 120; hs *= 1 - 0.72 * u; ha = 1 - seg(gone, 0.75, 1); po = 'run'; }
        else if (rushing && s.houndHide !== false && which === h) continue;
        else if (rush && tel > 0) { po = 'stand'; hy += 4; }
        drawHound(ctx, h, po === 'stand' ? 'sit' : po, f + h * 2, open || po === 'sit' ? 1 : 0, hx, hy, hs, ha, flash * 0.6);
      }
    };
    if (gone > 0) hounds();   // fleeing: behind him
    if (s.rider !== false) {
      ctx.save();
      if (lean) ctx.transform(1, 0, -lean * 0.1, 1, 0, 0);
      if (tel > 0 && !held) ctx.translate(Math.sin(t * 60) * 0.7, 0);
      if (dp === 'active') ctx.scale(1.05, 1.05);
      ctx.scale(RS, RS);
      const ps = pxScale(ctx), far = isFar(ps), b = Math.min(4, lockedHob('b:ares_lord', ps));
      const e = lordSprite(pose, k, b, far ? 'f' : 'n', undefined, noShield);
      blit(ctx, e, 0, 0, 1);
      if (flash > 0.01) blitFlash(ctx, e, 0, 0, 1, flash * 0.8);
      const X = e.extra;
      if (X && X.eyes && pose !== 'broken' && pose !== 'salute') for (let i = 0; i < 4; i += 2) glow(ctx, X.eyes[i], X.eyes[i + 1], 6 + tel * 4, LORD_EYE, 0.55 + 0.35 * tel);
      if (X && burning && !held && pose !== 'broken') {
        lordFlames(ctx, X.head[0] + 1, X.head[1] - 24, 7, 28, t, 0);
        if (X.tip) lordFlames(ctx, X.tip[0], X.tip[1] + 4, 5, 19, t, 2);
      }
      ctx.restore();
    }
    if (gone <= 0) hounds();
    // the blow as it lands (C3.3): 0.42 s from the first active frame, whatever the pose does after it
    const act = !held && (dp === 'active' || (!dp && att && tel <= 0 && at < 0.6));
    if (act && !r.act) { r.st = t; r.sa = att; r.sh = which; }
    r.act = act;
    const su = r.st != null && t >= r.st ? (t - r.st) / (r.sa === 'hound_rush' || r.sa === 'hounds_of_war' ? 0.62 : 0.42) : 1;
    if (su < 1 && !s.icon) {
      if (r.sa === 'hound_rush' || r.sa === 'hounds_of_war') lordHoundRun(ctx, r.sh, su, f, s, sc);
      else if (G.ART.drawLordStrike) G.ART.drawLordStrike(ctx, r.sa, su, s);
    }
    lordScene(ctx, id, s, t, RS);
    const eu = (t - r.t) / 0.5;
    if (entry && eu < 1 && r.t > 0 && G.ART.drawLordStrike) G.ART.drawLordStrike(ctx, 'war_cry', eu, s);
    if (s.enraged) glowCore(ctx, 0, -MT.h * 0.55, MT.h * 0.6, '#FF3A1E', 0.12 + 0.06 * Math.sin(t * 10));
    ctx.restore();
  }

  function drawLordBoss(ctx, id, MT, x, y, s) {
    const F = LORDS[id]; if (!F) { drawAresBoss(ctx, id, MT, x, y, s); return; }
    const mi = mateIn(s), solo = mi <= 0, look = id === 'hades' ? lookIn(s, s.helm, num(s.phase, 0) >= F.lit, 'phase3') : id === 'zeus' ? lookIn(s, s.fury, num(s.phase, 0) >= F.lit, 'phase3') : num(s.phase, 0) >= F.lit ? lookIn(s, undefined, true, 'phase3') : 0;
    const t = num(s.t, 0), sc = num(s.scale, 1), RS = num(s.riderScale, 0) > 0 ? num(s.riderScale, 1.9) : MT.riderScale;
    const flash = clamp(num(s.flash, 0), 0, 1), gone = clamp(num(s.mountGone, 0), 0, 1), dp = typeof s.duelPose === 'string' ? s.duelPose : null;
    let tel = clamp(num(s.telegraph, 0), 0, 1); const att = s.attack || null, at = clamp(num(s.attackT, 0), 0, 1), phase = num(s.phase, 0);
    if (dp === 'windup' && tel <= 0) tel = 1;
    let r = BOSS_PH.get(s);
    if (!r) { r = { ph: s.phase, t: -9 }; BOSS_PH.set(s, r); }
    if (s.phase !== r.ph) { r.ph = s.phase; r.t = t; }
    const helmScene = id === 'hades' && s.scene === 'phase3' && !s.sceneCalm ? num(s.sceneT, 0) - num(s.sceneCfg && s.sceneCfg.hitAt, 1.4) : -9;
    const entry = s.mates === undefined && t >= r.t && t - r.t < 0.9, burning = s.burning != null ? !!s.burning : look > 0.4, veil = helmScene > 0 ? Math.max(clamp(num(s.veil01, 0), 0, 1), Math.sin(clamp(helmScene / 1.1, 0, 1) * Math.PI)) : clamp(num(s.veil01, 0), 0, 1), still = !!s.reduced;
    // the figure
    let pose = 'run', k = Math.floor(fract(t * 1.9) * 4), hp = 'run', open = 0;
    const AT = F.atk[att] || (att ? F.atk[F.first] : null);
    const held = s.pose && LORD_ANIM[s.pose] ? LORD_ANIM[s.pose] : s.anim && LORD_ANIM[s.anim] && !dp ? LORD_ANIM[s.anim] : null;
    if (held) { pose = held; k = held === 'plant' ? Math.floor(fract(t * 1.2) * 2) : 0; hp = pose === 'plant' || pose === 'raise' || pose === 'strike' ? 'howl' : 'run'; }
    else if (dp === 'broken') { pose = 'broken'; k = 0; hp = 'stand'; }
    else if (dp === 'hit' || dp === 'clash') { pose = 'hurt'; k = s.hitT != null && num(s.hitT, 0) > 0.08 ? 0 : 1; }
    else if (dp === 'recover') { pose = AT && AT[1] !== 'point' ? AT[1] : 'plant'; k = 0; }
    else if (tel > 0 || dp === 'windup') { pose = (AT || F.atk[F.first])[0]; k = 0; open = tel > 0.5 ? 1 : 0; }
    else if (dp === 'active' || (att && at < 0.9)) { pose = (AT || F.atk[F.first])[1]; k = 0; open = 1; }
    else if (entry) { pose = phase >= 2 ? 'shout1' : 'plant'; k = 0; hp = 'howl'; }
    const f = Math.floor(fract(t * 2.3) * 4), rush = !!F.rush[att];
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    const lean = clamp(s.lean != null ? num(s.lean, 0) : num(s.vx, 0) / 300, -1, 1);
    // contact shadow, then the ember rim: always in the last phase, else from the stage's escalation
    ctx.fillStyle = 'rgba(26,16,32,0.34)'; ctx.beginPath(); ell(ctx, 0, 0, 44, 9, 0); ctx.fill();
    // (he is always the last boss of his world, so the stage alone does not light him: the fire is his last phase's sign)
    if (s.rider !== false && gone <= 0 && (s.mates === undefined ? phase >= Math.max(2, F.lit) : look > 0) && !held && dp !== 'broken') glowCore(ctx, 0, -MT.h * 0.5, MT.h * 0.78, F.rim, still ? 0.3 : 0.3 + 0.06 * Math.sin(t * 7));
    // the hounds at his knees: they flee past him up the road when the fight is lost (mountGone)
    const rushing = rush && (dp === 'active' || (!dp && att && tel <= 0 && at < 0.6)) ? 1 : 0;
    const which = s.hound != null ? (num(s.hound, 0) ? 1 : 0) : Math.floor(t / 1.5) % 2;
    if (gone <= 0 && !held && (s.duelPose !== 'broken' || s.mates !== undefined || s.mounted !== undefined)) {   // (the sea and the dark stay while he is only stunned) what the scenery shows with him: Poseidon's sheet of water over the road, the light of Hades's and Zeus's shows
      const M = ART._mood || (ART._mood = { sea: 0, dark: 0, storm: 0, at: 0 }); M.at = typeof performance !== 'undefined' ? performance.now() : 0;
      // BOSSES2 PA, A8: the place follows his look: the sea creeps up the road with the sea-horses and takes it at the last third; under
      // the helm and in the storm the light stays low
      if (s.mates === undefined && s.mounted === undefined) { M.sea = id === 'poseidon' && phase >= 2 ? (att === 'flood_road' ? clamp(num(s.entryT, 1), 0, 1) : 1) : 0; M.dark = att === 'don_helm' || att === 'call_storm' ? Math.sin(clamp(num(s.entryT, 0), 0, 1) * Math.PI) : 0; M.storm = 0; }
      else { M.sea = id === 'poseidon' ? (phase >= 2 ? lerp(0.45, 1, s.scene === 'phase3' ? look : 1) : s.mounted ? 0.45 * mi : 0) : 0; M.dark = id === 'hades' ? 0.6 * look : id === 'zeus' ? 0.9 * look : 0; M.storm = id === 'zeus' ? look : 0; }
    }
    // Poseidon stands on both of his sea-horses (BOSSES2 A8) while they run beside each other
    const ride = id === 'poseidon' && s.mounted && gone <= 0 && dp !== 'broken' ? ease(mi) * (rushing ? 0.35 : 1) : 0, up = 40 * ride * num(s.liftK, 1);   // lower on a wide, short screen, where the bar would hide his face
    const hounds = () => {
      if (solo) return;
      for (let h = 0; h < F.mates.length; h++) {
        const M = F.mates[h], sd = M[0]; let hx = M[1], hy = M[2], hs = M[3], ha = 1, po = 'run', alt = 0, bite = null;
        const bird = F.mate === 'sky_eagle', steeds = F.mate === 'sea_steeds';
        if (gone <= 0 && ride <= 0 && !steeds) { const room = num(sd < 0 ? s.roomL : s.roomR, 0) / sc; if (room > 0) hx = sd * Math.min(Math.abs(hx), Math.max(52, room - F.mateW * hs - 8)); }   // on a narrow phone he moves in, so that all of him is on the screen
        if (ride > 0) { hx = lerp(hx, sd * 43, ride); hy = lerp(hy, 4, ride); }
        if (mi < 1) {   // they come: up out of the split road, leaping from the surf, down out of the sky
          const u = ease(mi);
          if (bird) { po = 'fly'; alt = 330 * (1 - u) + 30 * Math.sin(u * Math.PI); hx += 170 * (1 - u); ha = clamp(mi * 5, 0, 1); }
          else if (steeds) { hx = sd * (43 + 190 * (1 - u)); alt = Math.sin(clamp(mi * 1.1, 0, 1) * Math.PI) * 90; po = mi < 0.9 ? 'leap' : 'run'; ha = clamp(mi * 5, 0, 1); if (mi < 0.5) killDust(ctx, sd * 230, 4, mi * 1.8, 6, 34, h); }
          else {
            ctx.save(); const w = 58 * Math.min(1, mi * 2.4) * (1 - seg(mi, 0.86, 1)); ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, hx, hy, w + 5, w * 0.3 + 3, 0); ctx.fill(); ctx.fillStyle = '#3A1E70'; ctx.beginPath(); ell(ctx, hx, hy + 1, w, w * 0.28, 0); ctx.fill();
            if (mi < 0.97) { ctx.beginPath(); ctx.rect(hx - 120, hy - 400, 240, 402); ctx.clip(); }
            drawMate(ctx, F, h, 'run', f, 1, hx, hy + 150 * (1 - u), hs, 1, flash * 0.6, null, 0); ctx.restore(); killDust(ctx, hx, hy, seg(mi, 0.1, 0.9), 8, 62, 3); continue;
          }
        } else if (gone > 0) {   // the hound trots up the road to its gate; the steeds dive back into the sea wall; the eagle flies off up the road
          const u = ease(gone);
          if (steeds) { hx += sd * u * 190; hy -= u * 40; alt = Math.sin(u * Math.PI) * 34; hs *= 1 - 0.5 * u; po = u > 0.1 && u < 0.9 ? 'leap' : 'run'; }
          else { hx += (bird ? sd * 30 : -hx * 0.7) * u; hy -= u * 130; hs *= 1 - 0.7 * u; if (bird) { po = 'fly'; alt = 70 * u; } }
          ha = 1 - seg(gone, 0.75, 1);
        } else if (rushing && s.houndHide !== false && (!F.pair || which === h)) continue;
        else if (rush && tel > 0 && (!F.pair || which === h)) { if (bird) { po = 'fly'; alt = 14 + 26 * tel; } else hy += 6; }
        else if (att === 'cerberus_bites' && dp === 'active') { bite = num(s.hitI, 0) % 3; hy += 12; hx += 14; }
        else if (att === 'call_eagle') { po = 'fly'; alt = 40 * Math.sin(at * Math.PI); }
        drawMate(ctx, F, h, po, f + h * 2, open && att !== 'call_storm' ? 1 : 0, hx, hy, hs, ha, flash * 0.6, bite, alt);
      }
    };
    if (gone > 0 || ride) hounds();   // fleeing: behind him; ridden: under him
    if (s.rider !== false) {
      ctx.save();
      if (lean) ctx.transform(1, 0, -lean * 0.1, 1, 0, 0);
      if (tel > 0 && !held) ctx.translate(Math.sin(t * 60) * 0.7, 0);
      if (dp === 'active') ctx.scale(1.05, 1.05);
      if (up > 0) ctx.translate(0, -up + Math.sin(t * 9) * 1.6 * ride);
      ctx.scale(RS, RS);
      if (veil > 0) ctx.globalAlpha *= 1 - 0.93 * veil;   // the Helm of Darkness: his shadow stays on the road
      const ps = pxScale(ctx), far = isFar(ps), b = Math.min(4, lockedHob('b:' + F.fig, ps * LORD_FINE));
      const e = lordSprite(pose, k, b, far ? 'f' : 'n', F.fig);
      blit(ctx, e, 0, 0, 1);
      if (flash > 0.01) blitFlash(ctx, e, 0, 0, 1, flash * 0.8);
      const X = e.extra;
      if (X && X.eyes && F.eyes && pose !== 'broken') for (let i = 0; i < 4; i += 2) glow(ctx, X.eyes[i], X.eyes[i + 1] + 1, 6 + tel * 4, F.eye, (F.eyes - 0.05 + 0.35 * tel) * (1 - veil));
      if (X && burning && !held && pose !== 'broken') {
        if (F.at) lordFlames(ctx, X.head[0] + F.at[0], X.head[1] - F.at[1] + 8, F.at[2], F.at[3], t, 0, F.cols);
        if (X.tip && phase >= 2 && F.fig !== 'zeus_lord') lordFlames(ctx, X.tip[0], X.tip[1] + 4, 5, 19, t, 2, F.fig === 'hades_lord' ? ['#1FA878', '#5CF2A0', '#EFFFF0'] : F.cols);
      }
      ctx.restore();
    }
    if (gone <= 0 && !ride) hounds();
    lordScene(ctx, id, s, t, RS);
    if (veil > 0.02 && veil < 0.98) for (let i = 0; i < 9; i++) {   // smoke where he was
      const p = fract(i * 0.37 + veil * 0.6), r = (9 + 13 * hash(i)) * (1 - 0.5 * Math.abs(veil - 0.5)); ctx.globalAlpha = Math.sin(veil * Math.PI) * 0.75; ctx.fillStyle = i % 3 ? '#3A2A62' : '#7B5AC8'; ctx.beginPath(); circ(ctx, (hash(i * 5.1) - 0.5) * 96, -14 - p * MT.h * 0.95, r); ctx.fill();
    }
    if (veil > 0) ctx.globalAlpha = num(s.alpha, 1);
    // the blow as it lands (C3.3): 0.42 s from the first active frame, whatever the pose does after it
    const act = !held && (dp === 'active' || (!dp && att && tel <= 0 && at < 0.6));
    if (act && !r.act) { r.st = t; r.sa = att; r.sh = which; }
    r.act = act;
    const su = r.st != null && t >= r.st ? (t - r.st) / (F.rush[r.sa] ? 0.62 : F.long[r.sa] || 0.42) : 1;
    if (su < 1 && !s.icon) {
      if (F.rush[r.sa]) lordHoundRun(ctx, F.pair ? r.sh : F.mates[0][0] > 0 ? 1 : 0, su, f, s, sc, F);
      else if (G.ART.drawLordStrike) G.ART.drawLordStrike(ctx, r.sa, su, s);
    }
    if (s.enraged) glowCore(ctx, 0, -MT.h * 0.55, MT.h * 0.6, '#FF3A1E', 0.12 + 0.06 * Math.sin(t * 10));
    ctx.restore();
  }

  // ---- the betrayal, staged from behind (RESTYLE §2.5) ---------------------------------------------
  // drawBetrayal(ctx, moveId, victimId, 0, 0, t01, {view:'back', k}) at the chariot's projected point.
  // Core draws the betrayer (drawRunner anim 'betray') at +18 u lateral; here: the victim on the deck,
  // the props, and the car's rear panel. A victim leaving the car falls TOWARD the camera: down the
  // screen and scaled up 1 → 1.8 while rotating, then gone off the bottom.
  const TBETRAY_DX = 18;
  const TBETRAY_DX_FOOT = 40;   // DUEL §1.2: on foot the betrayer runs at lateral +40
  function toonFigAt0(ctx, id, view, anim, k, x, y, o) {
    o = o || T0;
    const ps = pxScale(ctx) * num(o.s, 1);
    const far = isFar(ps);
    const mode = o.mode ? o.mode + (far && (o.mode === 't' || o.mode === 's') ? 'f' : '') : (far ? 'f' : 'n');
    const e = toonFig(id, view, anim, k, hob(ps), MODE_FLAGS[mode] ? mode : (far ? 'f' : 'n'), false, o.onFoot ? { onFoot: true } : null);
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale(num(o.s, 1) * num(o.sx, 1), num(o.s, 1) * num(o.sy, 1));
    ctx.globalAlpha *= clamp(num(o.a, 1), 0, 1);
    blit(ctx, e, 0, 0, 1);
    if (o.flash > 0) blitSil(ctx, e, 0, 0, 1, o.flash);
    ctx.restore();
    return e;
  }
  function towardCamera(u) {
    return { dy: u * u * 150, s: 1 + 0.8 * ease(u), rot: u * 2.2, a: 1 - seg(u, 0.75, 1) };
  }
  function goldApple(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    withToon('n', 1.6, () => {
      toon(ctx, (cc) => circ(cc, 0, 0, 5.2), '#FFC83D', { sh: 1.4, hl: [-1.8, -1.8, 1.4, 1] });
      toon(ctx, (cc) => ell(cc, 2.6, -5.6, 2.6, 1.2, -0.5), '#62C24C', { sh: 0, lw: 1 });
    });
    ctx.restore();
  }
  function drawToonBetrayal(ctx, moveId, victimId, x, y, t01, s) {
    const t = clamp(num(t01, 0), 0, 1);
    const id = String(victimId || 'alkaios');
    const sc = num(s && s.scale, 1);
    // DUEL §1.2: on foot (core always passes s.onFoot) the victim runs on the ground and the betrayer runs at +40
    const onFoot = !(s && s.onFoot === false);
    const vx = x, deck = onFoot ? y : y - TDECK * sc, bx = x + (onFoot ? TBETRAY_DX_FOOT : TBETRAY_DX) * sc;
    const vh = onFoot ? null : toonVehAt(ctx, x, y);
    const rail = () => { if (vh) drawToonCarRail(ctx, vh); };
    const RIDE = onFoot ? 'run' : RIDE;
    const rideK = Math.floor(fract(t * 8) * 8) % 8;
    const toonFigAt = (c2, id2, view, anim, k, px, py, o) => toonFigAt0(c2, id2, view, anim, k, px, py, Object.assign({ onFoot }, o || {}));
    const fall = (u0, anim, k, extra) => {
      const u = seg(t, u0, 1), F = towardCamera(u);
      toonFigAt(ctx, id, 'back', anim, k, vx + (extra || 0) * u * sc, deck + F.dy * sc, { s: sc * F.s, rot: F.rot, a: F.a });
    };
    switch (moveId) {
      case 'poisoned_robe': {
        const u1 = seg(t, 0, 0.3), pop = 0.55;
        if (t < pop) {
          const wob = t > 0.3 ? Math.sin(t * 90) * 2 * seg(t, 0.3, 0.5) : 0;
          toonFigAt(ctx, id, 'back', t > 0.3 ? 'hurt' : RIDE, t > 0.3 ? 0 : rideK, vx + wob * sc, deck, { s: sc, mode: t > 0.33 ? 'v' : 'n' });
          // the robe settles over the shoulders from above
          ctx.save(); ctx.translate(vx + wob * sc, deck - (1 - ease(u1)) * 60 * sc); ctx.scale(sc, sc);
          withToon('n', TOL, () => {
            toon(ctx, (cc) => { cc.moveTo(-14, -54); cc.quadraticCurveTo(0, -60, 14, -54); cc.lineTo(17, -24); cc.quadraticCurveTo(8, -20, 4, -26); cc.quadraticCurveTo(0, -19, -4, -26); cc.quadraticCurveTo(-8, -20, -17, -24); cc.closePath(); }, '#B86BFF', { sh: 2.4, hl: [-6, -46, 2, 4] });
            tLine(ctx, (cc) => { cc.moveTo(-16, -27); cc.quadraticCurveTo(-8, -22, -4, -27); cc.quadraticCurveTo(0, -21, 4, -27); cc.quadraticCurveTo(8, -22, 16, -27); }, '#FFD23F', 1.6);
          });
          ctx.restore();
          if (t > 0.3) glow(ctx, vx, deck - 40 * sc, 34 * sc, '#7CFF6B', 0.45 * seg(t, 0.3, 0.5));
          rail();
        } else {
          rail();
          starPuff(ctx, vx, deck - 40 * sc, seg(t, pop, 0.8), 1.3 * sc, '#C6FFA0');
          // the head key bounces once on the deck, then tumbles toward the camera
          const u = seg(t, 0.6, 1);
          const bounce = u < 0.3 ? -Math.sin(u / 0.3 * Math.PI) * 18 : 0;
          const F = towardCamera(seg(u, 0.3, 1));
          ctx.save(); ctx.translate(vx, deck - 10 * sc + bounce * sc + F.dy * sc); ctx.rotate(F.rot * 0.5); ctx.globalAlpha *= F.a;
          drawHeadKey(ctx, id, 0, 0, sc * 1.3 * F.s);
          ctx.restore();
        }
        return;
      }
      case 'golden_apple_trip': {
        const ua = seg(t, 0, 0.4);
        const leave = 0.22;
        if (t < leave) { toonFigAt(ctx, id, 'back', RIDE, rideK, vx, deck, { s: sc }); rail(); }
        else { rail(); fall(leave, 'freed', 1, -14); }
        if (ua < 1) {
          const ax = lerp(bx - 8 * sc, vx - 16 * sc, ua), ay = deck - 34 * sc + (ua * ua * 150 - Math.sin(ua * Math.PI * 3) * 6) * sc;
          goldApple(ctx, ax, ay, sc * (1 + ua * 1.4));
          twinkle(ctx, ax + 4 * sc, ay - 6 * sc, 5 * sc, 0.8 * (1 - ua));
        }
        if (t > 0.85) twinkle(ctx, vx - 10 * sc, deck - 60 * sc, 9 * sc, 1 - seg(t, 0.85, 1));
        return;
      }
      case 'cauldron_trick': {
        const app = ease(seg(t, 0, 0.18)) * (1 - seg(t, 0.85, 1));
        if (t < 0.42) {
          const u = seg(t, 0.2, 0.42);
          toonFigAt(ctx, id, 'back', u > 0 ? 'hurt' : RIDE, u > 0 ? 0 : rideK, vx, deck + u * 34 * sc, { s: sc * (1 - u * 0.35), rot: u * 0.5 });
        }
        if (app > 0.01) drawCauldron(ctx, vx, deck + 6 * sc, 0.95 * sc * app, t * 3, seg(t, 0.4, 0.5) * (1 - seg(t, 0.5, 0.6)));
        rail();
        if (t >= 0.45) starPuff(ctx, vx, deck - 30 * sc, seg(t, 0.45, 0.65), 1.1 * sc, '#8CFF7A');
        if (t >= 0.5) {
          const u = seg(t, 0.5, 1), F = towardCamera(seg(u, 0.25, 1));
          const rise = Math.sin(seg(u, 0, 0.25) * Math.PI * 0.5) * 30;
          const bx2 = vx, by2 = deck - rise * sc + F.dy * sc;
          ctx.save(); ctx.globalAlpha *= F.a;
          drawBaby(ctx, bx2 - 10 * sc * F.s, by2, 1.5 * sc * F.s, id, t * 4);
          babble(ctx, bx2 + 6 * sc, by2 - 26 * sc * F.s, sc * F.s, t * 2);
          ctx.restore();
        }
        return;
      }
      case 'swine_flick': {
        const pop = 0.32;
        if (t < pop) {
          toonFigAt(ctx, id, 'back', RIDE, rideK, vx, deck, { s: sc });
          rail();
          const u = seg(t, 0.05, pop);
          twinkle(ctx, lerp(bx - 10 * sc, vx, u), lerp(deck - 74 * sc, deck - 62 * sc, u) - Math.sin(u * Math.PI) * 14 * sc, 6 * sc, 0.9);
        } else {
          rail();
          starPuff(ctx, vx, deck - 36 * sc, seg(t, pop, 0.55), 1.2 * sc, '#FFC0D0');
          const u = seg(t, pop, 1), F = towardCamera(seg(u, 0.3, 1));
          const hop = -Math.abs(Math.sin(u * 14)) * 6 * (1 - seg(u, 0.3, 0.5));
          ctx.save(); ctx.globalAlpha *= F.a;
          drawPig(ctx, vx - 8 * sc * F.s, deck + (hop + F.dy) * sc, 1.7 * sc * F.s, id, t * 6);
          ctx.restore();
        }
        return;
      }
      case 'labrys_bonk': {
        const hit = 0.3;
        if (t < hit) { toonFigAt(ctx, id, 'back', RIDE, rideK, vx, deck, { s: sc }); rail(); }
        else { rail(); const u = seg(t, hit, 1), F = towardCamera(u); toonFigAt(ctx, id, 'back', 'killed', 1, vx - u * 20 * sc, deck + F.dy * sc - Math.sin(u * Math.PI) * 30 * sc, { s: sc * F.s, rot: u * 14, a: F.a }); }
        // the flat of the labrys swings in from the betrayer
        const sw = seg(t, 0, hit) * (1 - seg(t, hit + 0.1, hit + 0.3));
        if (sw > 0) {
          ctx.save(); ctx.translate(bx, deck - 50 * sc); ctx.scale(sc, sc); ctx.rotate(lerp(-2.6, -3.5, ease(seg(t, 0, hit))));
          withToon('n', TOL, () => {
            tInkLine(ctx, (cc) => { cc.moveTo(0, 0); cc.lineTo(26, 0); }, '#8A5A2A', 2.6);
            toon(ctx, (cc) => { cc.moveTo(22, -1); cc.quadraticCurveTo(16, -10, 23, -16); cc.quadraticCurveTo(26, -9, 28, -1); cc.quadraticCurveTo(26, 9, 23, 16); cc.quadraticCurveTo(16, 10, 22, 1); cc.closePath(); }, '#D8DEE8', { sh: 1.4 });
          });
          ctx.restore();
        }
        bonkStar(ctx, vx - 4 * sc, deck - 68 * sc, sc, 1 - seg(t, hit, hit + 0.18) + (t < hit ? -1 : 0));
        return;
      }
      case 'thread_door': {
        const dX = vx - 86 * sc;
        labyrinthDoor(ctx, dX, y + 6 * sc, 0.72 * sc, t);
        const hop = seg(t, 0.18, 0.34), walk = seg(t, 0.34, 0.74);
        const px = t < 0.34 ? lerp(vx, vx - 40 * sc, hop) : lerp(vx - 40 * sc, dX, walk);
        const py = t < 0.34 ? lerp(deck, y, hop) - Math.sin(hop * Math.PI) * 26 * sc : y;
        // the red thread from the betrayer, through the victim's hand, into the door
        ctx.save(); ctx.strokeStyle = '#E0303A'; ctx.lineWidth = 1.6 * sc; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx - 8 * sc, deck - 40 * sc); ctx.quadraticCurveTo((bx + px) / 2, deck - 10 * sc, px + 6 * sc, py - 36 * sc);
        if (t > 0.3) ctx.quadraticCurveTo((px + dX) / 2, py - 12 * sc + Math.sin(t * 20) * 4 * sc, dX, y - 30 * sc);
        ctx.stroke(); ctx.restore();
        const a = 1 - seg(t, 0.68, 0.76);
        if (t < 0.18) { toonFigAt(ctx, id, 'back', RIDE, rideK, vx, deck, { s: sc }); rail(); }
        else { rail(); if (a > 0) toonFigAt(ctx, id, 'back', RIDE, rideK, px, py, { s: sc * (1 - walk * 0.15), a }); }
        if (t > 0.85) twinkle(ctx, dX, y - 50 * sc, 6 * sc, 1 - seg(t, 0.85, 1));
        return;
      }
      case 'jar_fwoop': {
        const jx = bx - 12 * sc, jy = deck - 24 * sc;
        const suck = seg(t, 0.15, 0.5);
        const jarS = ease(seg(t, 0, 0.12)) * (1 - seg(t, 0.9, 1)) * (1 + (t > 0.5 && t < 0.7 ? Math.sin(t * 80) * 0.06 : 0));
        if (suck < 1) {
          const px = lerp(vx, jx, suck * suck), py = lerp(deck, jy - 18 * sc, suck * suck);
          toonFigAt(ctx, id, 'back', suck > 0 ? 'hurt' : RIDE, suck > 0 ? 0 : rideK, px, py, { s: sc * (1 - suck * 0.95), sx: 1 - suck * 0.4, sy: 1 + suck * 0.6, rot: suck * 3 });
        }
        rail();
        if (jarS > 0.01) {
          ctx.save(); ctx.translate(jx, jy); ctx.scale(sc * jarS * 1.5, sc * jarS * 1.5);
          withToon('n', 1.8, () => {
            drawToonJar(ctx, 0, 0, 1);
            if (t > 0.5) toon(ctx, (cc) => ell(cc, 0, -22 - (t < 0.55 ? (0.55 - t) * 80 : 0), 7.4, 3, 0), '#B0502A', { sh: 0, lw: 1.4 });
          });
          ctx.restore();
          if (suck > 0 && suck < 1) glow(ctx, jx, jy - 30 * sc, 22 * sc, '#B86BFF', 0.5);
        }
        if (t > 0.72) {
          const u = seg(t, 0.72, 0.95);
          ctx.save(); ctx.globalAlpha *= 1 - u;
          withToon('n', 1.4, () => toonStar(ctx, jx, jy - (34 + u * 30) * sc, 6 * sc, '#FFE45E'));
          ctx.restore();
        }
        return;
      }
      case 'dont_look_back': {
        // a soft chord, "behind you": the victim turns to look (front view), greys out and sinks
        for (let i = 0; i < 2; i++) {
          const u = fract(t * 1.6 + i * 0.5);
          ctx.save(); ctx.globalAlpha *= Math.sin(u * Math.PI) * (1 - seg(t, 0.7, 0.9));
          noteGlyph(ctx, bx + (6 + i * 8) * sc, deck - (60 + u * 30) * sc, 3 * sc, '#FFF6D0', i);
          ctx.restore();
        }
        const turned = t > 0.25;
        const sink = seg(t, 0.45, 1);
        const a = 1 - seg(t, 0.75, 1);
        ctx.save();
        if (sink > 0) { ctx.beginPath(); ctx.rect(x - 200 * sc, deck - 300 * sc, 400 * sc, 300 * sc); ctx.clip(); }
        toonFigAt(ctx, id, turned ? 'front' : 'back', turned ? 'hurt' : RIDE, turned ? 1 : rideK, vx, deck + sink * 70 * sc, { s: sc, mode: t > 0.4 ? 'g' : 'n', a: t > 0.4 ? a * 0.8 : 1 });
        ctx.restore();
        rail();
        return;
      }
      default: {
        // an unknown move: the victim simply topples out toward the camera
        if (t < 0.2) { toonFigAt(ctx, id, 'back', RIDE, rideK, vx, deck, { s: sc }); rail(); }
        else { rail(); fall(0.2, 'killed', 1, 0); }
      }
    }
  }

  // ---- PLAYTEST3 C1.5: how a boss finishes the runner ---------------------------------------------------------
  // drawBossKill(ctx, killId, 'back' | 'front', x, y, t01, s): the props and effects round the victim, whose feet stand at (x, y);
  // the boss is about 60 u up the road (above on the screen). s: {scale, victimId, bossId, t, reduced}.
  // killVictim(killId, t01, o) -> {dx, dy, rot, sx, sy, alpha, sil, silColor, hide, anim, animT}: what core applies to the victim's
  // drawRunner (offsets in body units, feet as the origin). hide: this file draws the victim itself (a pig, a statue, a shade).
  // An unknown id plays the labrys swing in the boss's own colour. No blood anywhere; reduced motion holds the hit pose and fades.
  const KILL_IDS = ['kill_robe', 'kill_boar', 'kill_drakon', 'kill_swine', 'kill_labrys', 'kill_thread', 'kill_jar', 'kill_lyre', 'defeat_ares', 'defeat_hades', 'defeat_poseidon', 'defeat_zeus',
    'kill_club', 'kill_owl_spear', 'kill_sun_arrow', 'kill_ash_spear', 'kill_caduceus', 'kill_moon_arrow', 'kill_harpe', 'kill_gaze'];   // BOSSES2 PA, A7
  const KILL_HIT = { kill_robe: 0.4, kill_boar: 0.368, kill_drakon: 0.409, kill_swine: 0.35, kill_labrys: 0.417, kill_thread: 0.364, kill_jar: 0.333, kill_lyre: 0.435, defeat_ares: 0.306, defeat_hades: 0.306, defeat_poseidon: 0.306, defeat_zeus: 0.306 };
  /* BOSSES2 PA, A7: every finisher is staged from the seconds before and after its blow, so its pace is the same however long the scene
   * round it is (the betrayal: 4.4 s, the blow at 2.9). KILL_LEN: the seconds one full run of the older stagings lasts. */
  const KILL_LEN = { kill_robe: 2, kill_swine: 2, kill_jar: 2.1, defeat_ares: 3.6, defeat_hades: 3.6, defeat_poseidon: 3.6, defeat_zeus: 3.6 };
  const KILL_NEW = { kill_boar: 1, kill_drakon: 1, kill_labrys: 1, kill_thread: 1, kill_lyre: 1, kill_club: 1, kill_owl_spear: 1, kill_sun_arrow: 1, kill_ash_spear: 1, kill_caduceus: 1, kill_moon_arrow: 1, kill_harpe: 1, kill_gaze: 1 };
  function killHit(kid) { return KILL_HIT[kid] || KILL_HIT.kill_labrys; }
  // seconds since the blow (negative before it), as if played at full speed
  function killSec(kid, t01, o) {
    let dur = 0, hit = 0; const K = G.DATA && G.DATA.BOSS_KILLS, SB = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || T0;
    if (K) for (const b in K) if (K[b].id === kid && K[b].dur > 0) { dur = K[b].dur; hit = num(K[b].hitAt, 0.7); break; }
    if (!dur) { dur = num(SB.sec, 4.4); hit = num(SB.hitAt, 2.9); }
    if (o && o.betray) { dur = num(o.full, num(SB.sec, 4.4)); hit = num(o.hitSec, num(SB.hitAt, 2.9)); }
    return clamp(num(t01, 0), 0, 1) * dur - hit;
  }
  function killT(kid, t01, o) { return clamp(killHit(kid) + killSec(kid, t01, o) / (KILL_LEN[kid] || 2), 0, 1); }
  function killVictim(killId, t01, o) {
    const kid0 = KILL_IDS.indexOf(killId) >= 0 ? killId : 'kill_labrys';
    if (KILL_NEW[kid0] || (o && o.betray)) return betrayVictim(kid0, killSec(kid0, t01, o), o || T0);
    return killVictim0(kid0, killT(kid0, t01, o), o);
  }
  // the runner in the betrayal: on one knee, half up with the offered hand, and then what the blow does. v: seconds since the blow.
  /** The side he falls to: away from the betrayer. Core keeps the side of the blow (o.away), for the betrayer then runs across the road. */
  function awayOf(o, rx) { return o.away ? (o.away > 0 ? 1 : -1) : num(rx, 0) < 0 ? 1 : -1; }
  const LIES = { kill_boar: 1, kill_moon_arrow: 1, kill_lyre: 1, kill_owl_spear: 1, kill_ash_spear: 1, kill_caduceus: 1, kill_harpe: 1 };   // he ends lying on the road
  function betrayVictim(kid, v, o) {
    const V = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, sil: 0, silColor: '#FFFFFF', hide: false, anim: 'kneel', animT: v < -1.4 ? 0 : 0.6 };
    if (o.side > 0) V.sx = -1;   // he stands on the right: the free hand is the mirrored one
    if (v < 0) { if (v < -2.6) { const u = clamp((v + 2.9) / 0.3, 0, 1); V.sy = lerp(1.12, 1, ease(u)); } else if (v > -0.9 && v < -0.82) V.dy = -2; return V; }
    if (o.reduced) { V.anim = 'hurt'; V.animT = 0; V.sil = clamp(1 - v * 4, 0, 1) * 0.5; V.alpha = 1 - seg(v, 0.7, 1.1); V.hide = V.alpha <= 0.01; return V; }
    if (!KILL_NEW[kid]) return killVictim0(kid, clamp(killHit(kid) + v / (KILL_LEN[kid] || 2), 0, 1), null);
    const away = awayOf(o, o.rx), fall = (t0, len) => ease(clamp((v - t0) / len, 0, 1)), lie = (k, dir) => { V.anim = 'hurt'; V.animT = 0.6; V.rot = 1.36 * k * dir; V.dy = -5 * k; if (k >= 1) { V.anim = 'killed'; V.animT = 0; } };
    if (v < 0.05) V.sil = 1;
    V.anim = 'hurt'; V.animT = v < 0.12 ? 0 : 0.6;
    const spinRound = (len) => { const u = clamp(v / len, 0, 1); V.sx = Math.cos(u * TAU * 1.5); if (Math.abs(V.sx) < 0.16) V.sx = 0.16 * (V.sx < 0 ? -1 : 1); };
    switch (kid) {
      case 'kill_boar': case 'kill_moon_arrow': spinRound(0.42); V.dx = away * 26 * fall(0, 0.5); if (v > 0.42) { V.sx = -1; lie(fall(0.42, 0.24), away); } break;   // the arrow spins you round and you fall
      case 'kill_drakon': { const w = clamp(v / 0.6, 0, 1); V.dx = Math.sin(v * 60) * 1.6 * (1 - w); V.sy = 1 - 0.3 * ease(w); V.silColor = '#7CFF6B'; V.sil = Math.max(V.sil, 0.5 * w); V.alpha = 1 - seg(v, 0.55, 0.85); V.hide = V.alpha <= 0.01; break; }
      case 'kill_labrys': { const e = 1 - Math.pow(1 - clamp(v / 0.62, 0, 1), 1.7); V.dx = away * 118 * e; V.dy = -Math.sin(clamp(v / 0.62, 0, 1) * Math.PI) * 66; V.rot = away * 7.64 * e; const m = 34; V.dx += -Math.sin(V.rot) * m * (e < 1 ? 1 : 0); V.dy += (-m + Math.cos(V.rot) * m) * (e < 1 ? 1 : 0); if (v > 0.62) { V.rot = away * 1.36; V.dy = -5; V.anim = 'killed'; V.animT = 0; } break; }
      case 'kill_thread': { const u = fall(0.02, 0.2), g = clamp((v - 0.26) / 0.62, 0, 1), rd = -away; V.anim = 'hurt'; V.rot = -1.4 * u * rd; V.dy = -26 * Math.sin(u * Math.PI) - 5 * u; V.dx = rd * (18 * u + 520 * g * g); V.hide = g >= 1; V.alpha = V.hide ? 0 : 1; break; }
      case 'kill_lyre': { const u = clamp(v / 0.7, 0, 1), e = 1 - Math.pow(1 - u, 1.8); const down = num(o.roomB, 0) > 0 ? clamp(o.roomB - 36, 0, 74) : 74; V.dx = away * 70 * e; V.dy = down * e - Math.sin(u * Math.PI) * 46; V.rot = away * 1.36 * ease(clamp(u * 1.5, 0, 1)); V.sx = V.sy = 1 + 0.16 * e; if (u >= 1) { V.anim = 'killed'; V.animT = 0; } break; }   // thrown back towards us
      case 'kill_club': { const e = 1 - Math.pow(1 - clamp(v / 1.05, 0, 1), 1.5), sc = 1 - 0.9 * e, m = 36 * sc; V.anim = 'killed'; V.animT = 0.3; V.rot = v * 17 * away; V.sx = V.sy = sc; V.dx = away * 64 * e - Math.sin(V.rot) * m; V.dy = -300 * e - m + Math.cos(V.rot) * m; V.hide = v >= 1.05; V.alpha = V.hide ? 0 : 1; break; }
      case 'kill_owl_spear': { const u = fall(0, 0.22); V.dy = -20 * Math.sin(u * Math.PI); lie(u, away); V.dy -= 16 * Math.sin(u * Math.PI); break; }
      case 'kill_sun_arrow': V.dx = away * 16 * fall(0, 0.4); V.rot = away * 0.2 * fall(0, 0.4); V.silColor = '#FFF3B0'; V.sil = clamp(v / 0.35, 0, 1); V.alpha = 1 - seg(v, 0.35, 0.95); V.hide = V.alpha <= 0.01; break;
      case 'kill_ash_spear': if (v < 0.34) { V.anim = 'kneel'; V.animT = 0.6; V.dx = Math.sin(v * 90) * 1.4; } else { V.dx = away * 14 * fall(0.34, 0.3); lie(fall(0.34, 0.3), away); } break;   // a moment before you know it
      case 'kill_caduceus': V.anim = 'kneel'; V.animT = 0; V.sil = 0; V.rot = 1.36 * away * fall(0.25, 0.75); V.dy = -5 * fall(0.25, 0.75); if (v > 1) { V.anim = 'killed'; V.animT = 0; } break;
      case 'kill_harpe': if (v < 0.42) { V.anim = 'kneel'; V.animT = 0; } else { V.dx = away * 8 * fall(0.42, 0.3); lie(fall(0.42, 0.3), away); } break;   // the crest first, then you
      case 'kill_gaze': V.anim = 'kneel'; V.animT = 0.6; V.sil = 0; V.hide = v > 0.02; V.alpha = V.hide ? 0 : 1; break;
    }
    if (LIES[kid]) {   // whole in the picture: his head goes no nearer to its edge than this (o.roomL, o.roomR, o.roomB: units from his place to the left, right and lower edge)
      const room = num(away > 0 ? o.roomR : o.roomL, 0), over = away * V.dx + Math.abs(Math.sin(V.rot)) * 96 * V.sy - room;
      if (room > 0 && over > 0) V.dx -= away * over;
    }
    return V;
  }
  function killVictim0(kid, t01, o) {
    const t = clamp(num(t01, 0), 0, 1), h = killHit(kid);
    const V = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, sil: 0, silColor: '#FFFFFF', hide: false, anim: t < h ? 'run' : 'hurt', animT: t < h ? 0 : seg(t, h, h + 0.2) };
    if (o && o.reduced) { V.anim = t < h ? 'run' : 'hurt'; V.animT = 0; V.sil = seg(t, h, h + 0.1) * 0.5; V.alpha = 1 - seg(t, 0.72, 0.95); V.hide = V.alpha <= 0.01; return V; }
    const u = seg(t, h, 1);
    // rotate about the body's middle, not the feet
    const spin = (rot, sc, my) => { const m = (my || 36) * sc; V.rot = rot; V.sx = V.sy = sc; V.dx += -Math.sin(rot) * m; V.dy += -m + Math.cos(rot) * m - (36 - 36 * sc) * 0; };
    if (t >= h && t < h + 0.03) V.sil = 1;
    switch (kid) {
      case 'kill_robe': {
        if (t >= h) { const w = seg(u, 0, 0.5); V.dx = Math.sin(t * 120) * (1 + 3 * w); V.sx = 1 + 0.16 * w * Math.sin(t * 70); V.sy = 1 - 0.1 * w * Math.sin(t * 70); V.sil = Math.max(V.sil, 0.55 * w); V.silColor = '#8CFF6B'; V.hide = u >= 0.5; V.alpha = V.hide ? 0 : 1; }
        break;
      }
      case 'kill_boar': {
        if (t >= h) { const e = 1 - Math.pow(1 - u, 1.6); V.dx = e * 132; V.dy = -Math.sin(Math.min(1, u * 1.1) * Math.PI) * 170 - u * 26; spin(u * 13, 1 - 0.5 * u); V.anim = 'killed'; V.animT = 0.3; V.hide = u > 0.9; V.alpha = V.hide ? 0 : 1; }
        break;
      }
      case 'kill_drakon': case 'kill_swine': {
        if (t >= h) { V.hide = true; V.alpha = 0; }
        break;
      }
      case 'kill_lyre': {
        if (t >= h - 0.1) { V.hide = true; V.alpha = 0; }
        break;
      }
      case 'kill_thread': {
        if (t < h) { const w = seg(t, h * 0.35, h); V.sx = 1 - 0.14 * w; V.dx = Math.sin(t * 80) * 1.6 * w; V.anim = w > 0 ? 'hurt' : 'run'; V.animT = 0.5; }
        else { const f = seg(u, 0.04, 0.42); V.anim = 'hurt'; V.animT = 0.5; V.dx = -94 * f; V.dy = -Math.sin(f * Math.PI) * 78 - 10 * f; spin(-f * 9.42, 0.86 - 0.44 * f); V.hide = f >= 1; V.alpha = V.hide ? 0 : 1; }
        break;
      }
      case 'kill_jar': {
        const f = seg(u, 0.06, 0.4);
        if (t >= h) { V.anim = 'hurt'; V.animT = 0.4; const q = f * f; V.dx = 58 * q; V.dy = -96 * Math.sin(Math.min(1, f * 1.02) * Math.PI * 0.62) * 0.98; V.rot = q * 5; V.sx = 1 - 0.82 * q; V.sy = (1 - 0.86 * q) * (1 + 0.5 * Math.sin(f * Math.PI)); V.hide = f >= 1; V.alpha = V.hide ? 0 : 1; }
        break;
      }
      case 'defeat_ares': {
        if (t >= h) {
          // down on one knee, held there a moment, then flat on the road
          const kn = ease(seg(u, 0, 0.08)), fl = ease(seg(u, 0.26, 0.42));
          V.anim = 'hurt'; V.animT = 0.6; V.sy = 1 - 0.24 * kn + 0.1 * fl; V.sx = 1 + 0.08 * kn; V.dy = 4 * kn; V.rot = 0.12 * kn + 1.4 * fl; V.dx = 20 * kn + 6 * fl;   // beside the blade, which lands in the road
          V.dy += -5 * fl; if (fl >= 1) { V.anim = 'killed'; V.animT = 0; V.rot = 1.36; }
        }
        break;
      }
      case 'defeat_hades': {   // the hands have him: he shakes, then drawBossKill draws him going under
        const w = seg(t, h * 0.5, h); if (t < h) { if (w > 0) { V.anim = 'hurt'; V.animT = 0.5; V.dx = Math.sin(t * 90) * 1.6 * w; } } else { V.hide = true; V.alpha = 0; }
        break;
      }
      case 'defeat_poseidon': {   // the wave takes him and carries him off the road to the right
        if (t >= h) { const e = ease(seg(u, 0, 0.42)); V.anim = 'hurt'; V.animT = 0.5; V.dx = 330 * e; V.dy = -26 * Math.sin(e * 9) * (1 - e) - 18 * e; spin(1.5 * e + 0.3 * Math.sin(e * 14), 1); V.hide = e >= 0.98; V.alpha = V.hide ? 0 : 1; }
        break;
      }
      case 'defeat_zeus': {
        if (t >= h - 0.012) { V.hide = true; V.alpha = 0; }
        break;
      }
      default: {   // kill_labrys
        if (t >= h) { const e = 1 - Math.pow(1 - seg(u, 0, 0.72), 1.5); V.anim = 'killed'; V.animT = 0.3; V.dx = 56 * e; V.dy = -300 * e; spin(u * 24, 1 - 0.9 * e); V.hide = u >= 0.72; V.alpha = V.hide ? 0 : 1; }
      }
    }
    return V;
  }
  function killRobeShape(ctx, open) {
    withToon('n', TOL, () => {
      const w = 1 + open * 0.5;
      toon(ctx, (cc) => { cc.moveTo(-15 * w, -56); cc.quadraticCurveTo(0, -63, 15 * w, -56); cc.lineTo(20 * w, -20); cc.quadraticCurveTo(11, -14, 6, -22); cc.quadraticCurveTo(0, -13, -6, -22); cc.quadraticCurveTo(-11, -14, -20 * w, -20); cc.closePath(); }, '#B86BFF', { sh: 2.8, hl: [-7, -47, 2.4, 5] });
      tLine(ctx, (cc) => { cc.moveTo(-18 * w, -24); cc.quadraticCurveTo(-10, -18, -6, -25); cc.quadraticCurveTo(0, -16, 6, -25); cc.quadraticCurveTo(10, -18, 18 * w, -24); }, '#FFD23F', 2);
      toon(ctx, (cc) => { circ(cc, -7, -36, 2.4); circ(cc, 8, -42, 1.9); circ(cc, 2, -29, 1.7); }, '#8CFF6B', { sh: 0, lw: 1 });
    });
  }
  // a drop of ink-outlined flame, tip along angle a
  function killFlame(ctx, x, y, a, L, w, cols) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    for (let i = 0; i < 3; i++) {
      const k = 1 - i * 0.3; ctx.beginPath(); ctx.moveTo(-w * 0.5 * k, 0); ctx.quadraticCurveTo(-w * 0.2, -w * k, L * 0.3 * k, -w * 0.62 * k); ctx.quadraticCurveTo(L * 0.66 * k, -w * 0.5 * k, L * k, 0); ctx.quadraticCurveTo(L * 0.66 * k, w * 0.5 * k, L * 0.3 * k, w * 0.62 * k); ctx.quadraticCurveTo(-w * 0.2, w * k, -w * 0.5 * k, 0); ctx.closePath();
      ctx.fillStyle = cols[i]; ctx.fill(); if (i === 0) { ctx.strokeStyle = TINK; ctx.lineWidth = 1.8; ctx.stroke(); }
    }
    ctx.restore();
  }
  function killDust(ctx, x, y, u, n, r, seed) {
    if (u <= 0 || u >= 1) return;
    // one cloud: every puff inked first, then filled, so the ink only shows round the outside
    ctx.save(); ctx.globalAlpha *= 1 - u * u; const Q = [];
    for (let i = 0; i < n; i++) { const a = Math.PI + (i + 0.5) / n * Math.PI, d = r * (0.62 + 0.55 * ease(u)) * (0.86 + 0.3 * hash(i * 3.3 + (seed || 0))); Q.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.36 - r * 0.06 - hash(i * 1.9) * r * 0.14, r * (0.15 + 0.1 * hash(i * 5.1 + 1)) * (1.15 - u * 0.8)]); }
    ctx.fillStyle = TINK; ctx.beginPath(); for (const q of Q) circ(ctx, q[0], q[1], q[2] + 1.6); ctx.fill();
    for (const c of [0, 1]) { ctx.fillStyle = c ? '#FFF2D6' : '#E2C696'; ctx.beginPath(); for (const q of Q) { if (c) circ(ctx, q[0] - q[2] * 0.2, q[1] - q[2] * 0.24, q[2] * 0.66); else circ(ctx, q[0], q[1], q[2]); } ctx.fill(); }
    ctx.restore();
  }
  function killBurst(ctx, x, y, r, a, col, rot) {
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= clamp(a, 0, 1); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath(); star(ctx, 0, 0, r, r * 0.5, 9, 0.1); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = Math.max(1.6, r * 0.05); ctx.stroke();
    ctx.beginPath(); star(ctx, 0, 0, r * 0.62, r * 0.3, 9, 0.3); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore();
  }
  // the runner as a charcoal statue, and the same sprite split into falling blocks
  function killStatue(ctx, id, sc, crumble) {
    const ps = pxScale(ctx) * sc, b = Math.min(4, hob(ps));
    const e = sprite('toon:' + id + ':statue:' + b, RUN_BOX, b, (c) => {
      const P = footPose(id, 'hurt', 0, 'back', null);
      withToon('g', TOL, () => renderToon(c, id, 'back', P));
      c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(38,32,42,0.72)'; c.fillRect(-60, -130, 120, 150);
      c.strokeStyle = '#FF9A3D'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-9, -70); c.lineTo(-3, -60); c.lineTo(-8, -52); c.lineTo(1, -42); c.moveTo(9, -56); c.lineTo(4, -44); c.lineTo(10, -34); c.lineTo(3, -22); c.moveTo(-6, -34); c.lineTo(-10, -24); c.stroke(); c.restore();
      return null;
    });
    if (crumble <= 0) { blit(ctx, e, 0, 0, sc); return; }
    const N = 6, M = 3, cw = e.cv.width / M, ch = e.cv.height / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) {
      const del = (N - 1 - j) * 0.04 + hash(i * 2.7 + j) * 0.12, v = seg(crumble, 0.55 - (N - 1 - j) * 0.09 - del * 0.4, 1), y0 = (e.y0 + (j + 0.5) * e.h / N) * sc, x0 = (e.x0 + (i + 0.5) * e.w / M) * sc;
      const yy = Math.min(-3 * sc * hash(i + j * 3), y0 + v * v * (-y0 + 8) * 1.4), xx = x0 * (1 + v * 0.5) + (hash(i * 5 + j) - 0.5) * 14 * v * sc;
      ctx.save(); ctx.globalAlpha *= 1 - seg(crumble, 0.86, 1); ctx.translate(xx, yy); ctx.rotate(v * (hash(i * 9 + j * 4) - 0.5) * 2.4); const q = 1 - 0.35 * v;
      ctx.drawImage(e.cv, i * cw, j * ch, cw, ch, -e.w / M / 2 * sc * q, -e.h / N / 2 * sc * q, e.w / M * sc * q, e.h / N * sc * q); ctx.restore();
    }
  }
  /* BOSSES2 PA, A7: the props and effects of the newer finishers, round the victim at (x, y). v: seconds since the blow. s.rx, s.ry, s.rk:
   * where the betrayer's feet are and how large he is, in the victim's units (default: a step up the road). */
  function killArrow(ctx, x0, y0, x1, y1, u, col, glowCol) {
    const x = lerp(x0, x1, u), y = lerp(y0, y1, u), a = Math.atan2(y1 - y0, x1 - x0), tail = Math.min(1, u * 1.6) * 60;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = glowCol; ctx.globalAlpha *= 0.55; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * tail, y - Math.sin(a) * tail); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha /= 0.55;
    ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = TINK; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(0, 0); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = col; ctx.strokeStyle = TINK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function killCracks(ctx, a, k, hot) {
    if (a <= 0.01) return;
    ctx.save(); ctx.globalAlpha *= a; for (const L of [[TINK, 1], [hot, 0.5]]) { ctx.fillStyle = L[0]; ctx.beginPath(); for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + 0.3 + hash(i * 2.2) * 0.3, r1 = (18 + 10 * hash(i)) * k, r2 = (44 + 34 * hash(i * 3.7)) * k * (L[1] < 1 ? 0.84 : 1), w = 5 * L[1], pt = (r, b, o) => [Math.cos(an + b) * r - Math.sin(an) * o, (Math.sin(an + b) * r + Math.cos(an) * o) * 0.36], P = [pt(4, 0, -w), pt(r1, 0.16, -w * 0.6), pt(r2, 0.05, 0), pt(r1, 0.16, w * 0.6), pt(4, 0, w)]; P.forEach((q, m) => (m ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); } ctx.fill(); } ctx.restore();
  }
  function killCrescent(ctx, u, dir, col, r) {
    if (u <= 0 || u >= 1) return;
    ctx.save(); ctx.globalAlpha *= 1 - u * u * u; ctx.translate(0, -42); ctx.scale(dir, 1); ctx.rotate(lerp(-0.9, 0.5, ease(u)));
    ctx.beginPath(); ctx.arc(0, 0, r, -2.6 + u, 0.5); ctx.arc(r * 0.18, r * 0.13, r * 0.74, 0.42, -2.5 + u, true); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.08, r * 0.06, r * 0.85, -2.2 + u, 0.4); ctx.strokeStyle = col; ctx.lineWidth = r * 0.1; ctx.stroke(); ctx.restore();
  }
  function killThrust(ctx, u, x0, y0, col) {   // one straight white streak from his hand through the runner
    if (u <= 0 || u >= 1) return;
    const a = Math.atan2(-36 - y0, -x0), L = Math.hypot(x0, y0 + 36);
    ctx.save(); ctx.globalAlpha *= 1 - u * u; ctx.translate(x0, y0); ctx.rotate(a); const w = 13 * (1 - u) + 2; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(L * 0.5, -w, L * 1.5, 0); ctx.quadraticCurveTo(L * 0.5, w, -10, 0); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 3.4; ctx.stroke(); ctx.restore();
  }
  function killSmoke(ctx, u, cols, n, w, h2, T) {
    if (u <= 0 || u >= 1) return;
    ctx.save(); const Q = []; for (let i = 0; i < n; i++) { const p = fract(T * 0.7 + i / n), x = (hash(i * 3.3) - 0.5) * w * (0.6 + 0.6 * p) + Math.sin(T * 3 + i) * 4, y = -p * h2, r = (11 + 9 * hash(i * 5.1)) * (0.55 + 0.6 * Math.sin(p * Math.PI)); Q.push([x, y, r]); }
    ctx.globalAlpha *= Math.sin(clamp(u, 0, 1) * Math.PI) > 0.5 ? 1 : Math.sin(clamp(u, 0, 1) * Math.PI) * 2;
    ctx.fillStyle = TINK; ctx.beginPath(); for (const q of Q) circ(ctx, q[0], q[1], q[2] + 2); ctx.fill(); ctx.fillStyle = cols[0]; ctx.beginPath(); for (const q of Q) circ(ctx, q[0], q[1], q[2]); ctx.fill(); ctx.fillStyle = cols[1]; ctx.beginPath(); for (const q of Q) circ(ctx, q[0] - q[2] * 0.22, q[1] - q[2] * 0.26, q[2] * 0.6); ctx.fill(); ctx.restore();
  }
  function drawKillNew(ctx, kid, layer, x, y, v, s) {
    const front = layer !== 'back', sc = num(s.scale, 1), id = String(s.victimId || s.victim || 'alkaios'), T = num(s.t, v + 3);
    const rk = num(s.rk, 1.1), rx = s.rx != null ? num(s.rx, 30) : 30, ry = s.ry != null ? num(s.ry, -34) : -34, away = awayOf(s, rx);
    const hx = rx + (rx < 0 ? 14 : -14) * rk, hy = ry - 44 * rk;   // his weapon hand
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (s.reduced) { if (front) glow(ctx, 0, -40, 70, '#FFFFFF', clamp(v * 8, 0, 1) * (1 - seg(v, 0.5, 1)) * 0.8); ctx.restore(); return; }
    const burst = (col, r, y0) => { const q = clamp(v / 0.2, 0, 1); if (v >= 0) killBurst(ctx, 0, y0 == null ? -36 : y0, r * (1 + 0.6 * q), 1 - q, col, q * 0.6); };
    const V = killVictimAt(kid, v, s);
    switch (kid) {
      case 'kill_boar': case 'kill_moon_arrow': {   // one arrow from arm's length
        const moon = kid === 'kill_moon_arrow';
        if (!front) { if (moon && v > 0) { const a = (1 - seg(v, 0.9, 1.45)) * clamp(v * 4, 0, 1); ctx.save(); ctx.globalAlpha *= 0.34 * a; ctx.fillStyle = '#DCE8FF'; ctx.beginPath(); ctx.moveTo(-20, -330); ctx.lineTo(20, -330); ctx.lineTo(62, 4); ctx.lineTo(-62, 4); ctx.closePath(); ctx.fill(); ctx.restore(); } break; }
        if (v > -0.7 && v < -0.05) glow(ctx, hx, hy, 10 + 12 * clamp((v + 0.7) / 0.6, 0, 1), moon ? '#BFD8FF' : '#FFD77A', 0.7);
        if (v >= -0.09 && v < 0) killArrow(ctx, hx, hy, 0, -36, (v + 0.09) / 0.09, moon ? '#E6F0FF' : '#FFE07A', moon ? '#A9C6FF' : '#8CFF6B');
        burst(moon ? '#CFE0FF' : '#FFD23F', 34); killDust(ctx, away * 34, 2, seg(v, 0.6, 1.05), 7, 40, 2);
        if (v > 0.1 && v < 1.3) for (let i = 0; i < 5; i++) { const p = seg(v, 0.1 + i * 0.09, 0.9 + i * 0.09); if (p <= 0 || p >= 1) continue; ctx.globalAlpha = 1 - p; ctx.fillStyle = moon ? '#E6F0FF' : '#62C24C'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.2; ctx.beginPath(); ell(ctx, (hash(i * 3) - 0.5) * 90 + Math.sin(p * 9 + i) * 8, -80 + p * 78, 5, 2.4, p * 6 + i); ctx.fill(); ctx.stroke(); } ctx.globalAlpha = 1;   // leaves, or moonlight
        break;
      }
      case 'kill_drakon': {   // the flask bursts at your feet and the green smoke closes over you
        if (!front) { if (v > 0) { ctx.save(); ctx.globalAlpha *= 1 - seg(v, 1, 1.45); ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, 0, 2, 56 * clamp(v * 5, 0, 1) + 3, 16 * clamp(v * 5, 0, 1) + 2, 0); ctx.fill(); ctx.fillStyle = '#4FBF3A'; ctx.beginPath(); ell(ctx, 0, 2, 56 * clamp(v * 5, 0, 1), 16 * clamp(v * 5, 0, 1), 0); ctx.fill(); ctx.restore(); } break; }
        if (v > -0.8 && v < 0) {
          const f = clamp((v + 0.22) / 0.22, 0, 1), px = lerp(hx, 0, f), py = lerp(hy - 10, -4, f) - Math.sin(f * Math.PI) * 26; ctx.save(); ctx.translate(px, py); ctx.rotate(f * 5); withToon('n', 1.4, () => { toon(ctx, (cc) => circ(cc, 0, 2, 8), '#6BE04E', { sh: 2, hl: [-3, -1, 2, 1.4] }); toon(ctx, (cc) => cc.rect(-3, -11, 6, 7), '#E9F7E2', { sh: 0, lw: 1.4 }); toon(ctx, (cc) => cc.rect(-3.6, -14, 7.2, 4), '#8A5A2A', { sh: 0, lw: 1.2 }); }); ctx.restore();
        }
        burst('#9CFF6B', 40, -12); killSmoke(ctx, seg(v, 0.02, 1.5), ['#3FA83A', '#A6F07A'], 13, 96, 104, T);
        if (v > 0.95) { const bo = Math.abs(Math.sin(seg(v, 0.95, 1.4) * Math.PI * 1.5)) * 18 * (1 - seg(v, 0.95, 1.4)); drawHeadKey(ctx, id, 4, -10 - bo, 1.6); }
        break;
      }
      case 'kill_labrys': case 'kill_club': {
        const club = kid === 'kill_club';
        if (!front) { if (!club) killCracks(ctx, (v >= 0 ? 1 : 0) * (1 - seg(v, 1, 1.5)), ease(clamp(v / 0.1, 0, 1)), '#8FC4FF'); break; }
        if (club) killCrescent(ctx, clamp((v + 0.08) / 0.3, 0, 1), away, '#F0B044', 82);
        else { const u = clamp((v + 0.07) / 0.24, 0, 1); if (u > 0 && u < 1) { ctx.save(); ctx.globalAlpha *= 1 - u * u; ctx.beginPath(); ctx.moveTo(rx * 0.4 - 12, -176); ctx.quadraticCurveTo(away * 34, -90, 6, 2); ctx.quadraticCurveTo(away * 6, -80, rx * 0.4 + 6, -176); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#6FA8E8'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); } killDust(ctx, 0, 2, seg(v, 0, 0.6), 10, 58, 1); killDust(ctx, away * 118, 4, seg(v, 0.58, 1.05), 7, 36, 5); }
        burst('#FFD23F', 44);
        if (club && v > 0) { for (let i = 0; i < 6; i++) { const tt = i * 0.13, W2 = killVictimAt(kid, Math.min(1.04, tt + 0.02), s), a = seg(v, tt, tt + 0.36); if (a > 0 && a < 1) { ctx.globalAlpha = 1 - a; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.4; ctx.beginPath(); circ(ctx, W2.dx, W2.dy - 18 * W2.sy, 8 * W2.sy + 2); ctx.fill(); ctx.stroke(); } } ctx.globalAlpha = 1; const w = seg(v, 1, 1.4); if (w > 0 && w < 1) { const a = Math.sin(w * Math.PI); ctx.save(); ctx.translate(away * 64, -322); ctx.rotate(w * 1.6); ctx.beginPath(); star(ctx, 0, 0, 26 * a, 5 * a, 4, 0); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore(); } }
        break;
      }
      case 'kill_thread': {   // it was round your ankle all the time: one yank
        const line = (bx, by, slack) => { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + bx) / 2, (hy + by) / 2 + slack, bx, by); ctx.strokeStyle = TINK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#F0303E'; ctx.lineWidth = 2.8; ctx.stroke(); };
        if (!front) break;
        if (v > -0.9 && v < 0.88 && !V.hide) {
          const rd = -away, ax = v < 0 ? -away * 6 : V.dx, ay = v < 0 ? -5 : -8;
          line(ax, ay, v < -0.25 ? 26 + Math.sin(T * 6) * 5 : v < 0 ? lerp(26, 0, (v + 0.25) / 0.25) : 0); void rd;
          ctx.beginPath(); ell(ctx, ax, ay, 9, 4, 0); ctx.strokeStyle = TINK; ctx.lineWidth = 5.4; ctx.stroke(); ctx.strokeStyle = '#F0303E'; ctx.lineWidth = 3; ctx.stroke();
          if (v < 0) glow(ctx, ax, ay, 24, '#FF4A58', 0.5 * clamp((v + 0.9) * 4, 0, 1));
        }
        burst('#FF6A72', 34, -8); for (let i = 0; i < 4; i++) killDust(ctx, -away * (30 + i * 60), 4, seg(v, 0.2 + i * 0.12, 0.75 + i * 0.12), 4, 24, i);
        break;
      }
      case 'kill_lyre': {   // one terrible chord
        if (!front) { for (let i = 0; i < 4; i++) { const q = seg(v, -0.16 + i * 0.09, 0.42 + i * 0.09); if (q > 0 && q < 1) { ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.ellipse(lerp(hx, 0, q), lerp(hy, -10, q), 24 + 130 * q, 14 + 62 * q, 0, 0, TAU); ctx.strokeStyle = TINK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = i % 2 ? '#7CC4F4' : '#FFE07A'; ctx.lineWidth = 5; ctx.stroke(); } } ctx.globalAlpha = 1; break; }
        for (let i = 0; i < 6; i++) { const q = seg(v, -0.12 + i * 0.04, 0.6 + i * 0.05); if (q > 0 && q < 1) { ctx.globalAlpha = Math.sin(q * Math.PI); noteGlyph(ctx, lerp(hx, (i - 2.5) * 44, q), lerp(hy, -30 + (i % 3) * 26, q) - Math.sin(q * Math.PI) * 30, 6, i % 2 ? '#7CC4F4' : '#FFE07A', i); } } ctx.globalAlpha = 1;
        burst('#FFE07A', 40); killDust(ctx, V.dx, V.dy + 4, seg(v, 0.6, 1.1), 8, 44, 3);
        break;
      }
      case 'kill_owl_spear': {   // the butt sweeps your legs, the point stops at your chest
        if (!front) break;
        killCrescent(ctx, clamp((v + 0.08) / 0.26, 0, 1), away, '#C9A24A', 62); burst('#FFE9A8', 32, -10); killDust(ctx, away * 20, 3, seg(v, 0.16, 0.7), 8, 46, 2);
        if (v > 0.2 && v < 0.6) { const u = ease(clamp((v - 0.2) / 0.12, 0, 1)), a = 1 - seg(v, 0.48, 0.58), tx = away * 26, ty = -18, x1 = lerp(hx, tx, u), y1 = lerp(hy, ty, u), an = Math.atan2(ty - hy, tx - hx); ctx.save(); ctx.globalAlpha *= a; ctx.translate(x1, y1); ctx.rotate(an); ctx.strokeStyle = TINK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-96, 0); ctx.lineTo(-8, 0); ctx.stroke(); ctx.strokeStyle = '#8A6A2A'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.fillStyle = '#F2F5FA'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-10, -6); ctx.lineTo(-14, 0); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); if (u >= 1) { const q = (v - 0.32) / 0.19; if (q > 0 && q < 1) { ctx.save(); ctx.globalAlpha = 1 - q; ctx.translate(tx, ty); ctx.beginPath(); star(ctx, 0, 0, 16 * q + 4, 3, 4, 0.4); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore(); } } }
        break;
      }
      case 'kill_sun_arrow': {   // an arrow of light; you fade in the glare
        if (!front) { if (v > -0.8) { const a = clamp((v + 0.8) / 0.8, 0, 1) * (1 - seg(v, 0.9, 1.4)); glowCore(ctx, 0, -40, 60 + 120 * clamp(v + 0.3, 0, 1), '#FFD23F', 0.6 * a); } break; }
        if (v > -0.7 && v < 0) glow(ctx, hx, hy, 14 + 26 * clamp((v + 0.7) / 0.7, 0, 1), '#FFE07A', 0.9);
        if (v >= -0.09 && v < 0) killArrow(ctx, hx, hy, 0, -36, (v + 0.09) / 0.09, '#FFF6C8', '#FFD23F');
        burst('#FFE07A', 46);
        if (v > 0 && v < 1.2) { ctx.save(); ctx.translate(0, -38); ctx.globalAlpha *= (1 - seg(v, 0.5, 1.2)) * 0.9; ctx.fillStyle = '#FFF3B0'; ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + T * 0.7, L = (58 + 40 * (i % 2)) * clamp(v * 5, 0, 1); ctx.moveTo(Math.cos(a - 0.05) * 14, Math.sin(a - 0.05) * 14); ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L); ctx.lineTo(Math.cos(a + 0.05) * 14, Math.sin(a + 0.05) * 14); } ctx.fill(); ctx.restore(); }
        break;
      }
      case 'kill_ash_spear': {   // too fast to see: he is already past you
        if (!front) break;
        killThrust(ctx, clamp((v + 0.05) / 0.3, 0, 1), hx, hy, '#3F7FD0');
        if (v > -0.03 && v < 0.4) { const q = clamp((v + 0.03) / 0.43, 0, 1); ctx.save(); ctx.globalAlpha *= 1 - q; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; for (let i = 0; i < 6; i++) { const yy = -76 + i * 13; ctx.beginPath(); ctx.moveTo(rx * 1.4, ry + yy); ctx.lineTo(-rx * 1.2 * (0.6 + 0.5 * hash(i)), yy + 24); ctx.stroke(); } ctx.restore(); }
        if (v > 0.26) { const q = seg(v, 0.26, 0.48); killBurst(ctx, 0, -38, 30 + 20 * q, 1 - q, '#FFFFFF', q); } killDust(ctx, away * 20, 3, seg(v, 0.58, 1.1), 7, 42, 4);
        break;
      }
      case 'kill_caduceus': {   // a touch on the forehead, and sleep
        if (!front) break;
        if (v > -0.35 && v < 0.6) glow(ctx, 0, -58, 26 + 20 * clamp(v + 0.35, 0, 1), '#FFE7A0', 0.8 * (1 - seg(v, 0.2, 0.6)));
        if (v >= 0) { const q = clamp(v / 0.5, 0, 1); ctx.globalAlpha = 1 - q; ctx.beginPath(); circ(ctx, 0, -58, 10 + 34 * q); ctx.strokeStyle = '#FFE7A0'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1; }
        for (let i = 0; i < 3; i++) { const p = fract((v - 0.7) * 0.8 + i / 3); if (v < 0.75) break; const zx2 = away * 34 + p * 26, zy = -26 - p * 62, z = 6 + 6 * p; ctx.globalAlpha = Math.sin(p * Math.PI); for (const q of [[TINK, 6], ['#FFFFFF', 3]]) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.beginPath(); ctx.moveTo(zx2 - z, zy - z); ctx.lineTo(zx2 + z, zy - z); ctx.lineTo(zx2 - z, zy + z); ctx.lineTo(zx2 + z, zy + z); ctx.stroke(); } } ctx.globalAlpha = 1;
        break;
      }
      case 'kill_harpe': {   // one quick cut: the crest falls first
        if (!front) break;
        const u = clamp((v + 0.04) / 0.2, 0, 1); if (u > 0 && u < 1) { ctx.save(); ctx.globalAlpha *= 1 - u * u; ctx.translate(0, -58); ctx.rotate(away * -0.32); ctx.beginPath(); ctx.moveTo(-96, 0); ctx.quadraticCurveTo(0, -12 * (1 - u), 96, 0); ctx.quadraticCurveTo(0, 8 * (1 - u), -96, 0); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = '#B23A2E'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore(); }
        if (v > 0.06) { const p = clamp((v - 0.06) / 0.62, 0, 1), bo = p < 0.6 ? Math.sin(p / 0.6 * Math.PI) * 26 : Math.abs(Math.sin((p - 0.6) / 0.4 * Math.PI)) * 9; ctx.save(); ctx.translate(-away * 46 * p, lerp(-58, -6, p) - bo); ctx.rotate(-away * p * 5); drawHeadKey(ctx, id, 0, 0, 1.35); ctx.restore(); }
        killDust(ctx, away * 16, 3, seg(v, 0.66, 1.15), 7, 42, 4);
        break;
      }
      case 'kill_gaze': {   // stone from the feet up
        if (!front) break;
        if (v > -0.5 && v < 0.75) { const a = clamp((v + 0.5) * 3, 0, 1) * (1 - seg(v, 0.5, 0.75)); for (const sd of [-1, 1]) { ctx.save(); ctx.globalAlpha *= 0.6 * a; ctx.beginPath(); ctx.moveTo(rx + sd * 5 * rk, ry - 60 * rk); ctx.lineTo(-24, -4); ctx.lineTo(24, -64); ctx.closePath(); ctx.fillStyle = '#E6F27A'; ctx.fill(); ctx.restore(); } glow(ctx, rx, ry - 60 * rk, 34, '#F2E25A', a); }
        if (v > 0.02) {
          const up = ease(clamp(v / 0.62, 0, 1)), yc = lerp(8, -118, up);
          ctx.save(); ctx.beginPath(); ctx.rect(-60, -130, 120, yc + 130); ctx.clip(); toonFigAt0(ctx, id, 'back', 'kneel', 1, 0, 0, { onFoot: true }); ctx.restore();
          ctx.save(); ctx.beginPath(); ctx.rect(-60, yc, 120, 140); ctx.clip(); toonFigAt0(ctx, id, 'back', 'kneel', 1, 0, 0, { onFoot: true, mode: 'g' }); ctx.restore();
          if (up < 1) { ctx.strokeStyle = '#E6F27A'; ctx.lineWidth = 3; ctx.globalAlpha = 0.9; ctx.beginPath(); ell(ctx, 0, yc, 20, 4, 0); ctx.stroke(); ctx.globalAlpha = 1; }
          else { const q = clamp((v - 0.62) / 0.4, 0, 1); ctx.globalAlpha = 1 - q; killBurst(ctx, 0, -40, 40 + 20 * q, 0.8 * (1 - q), '#D8D2C4', 0.2); ctx.globalAlpha = 1; }
          killDust(ctx, 0, 3, seg(v, 0.5, 1.1), 7, 40, 7);
        }
        break;
      }
    }
    ctx.restore();
  }
  function killVictimAt(kid, v, o) { return betrayVictim(kid, v, o || T0); }
  /* BOSSES2 PA, A7 / A9: a rival on his own feet in a scene. s.scene 'betray' | 'join', s.sceneT seconds of it at full speed. */
  const BETRAY_POSE = {   // [wind-up, blow]: which frames of his figure hold the weapon up and bring it down
    deianira: ['strike', 4, 'strike', 5], atalanta: ['cast', 0, 'cast', 1], medea: ['strike', 6, 'strike', 7], circe: ['strike', 6, 'strike', 7], penthesilea: ['strike', 4, 'strike', 5], ariadne: ['strike', 6, 'strike', 7],
    pandora: ['strike', 6, 'strike', 7], orpheus: ['strike', 6, 'strike', 7], alkaios: ['strike', 0, 'strike', 1], athena: ['strike', 0, 'strike', 1], ares: ['strike', 2, 'strike', 3], apollo: ['cast', 0, 'cast', 1], achilles: ['strike', 0, 'strike', 3],
    hermes: ['cast', 1, 'cast', 0], artemis: ['cast', 0, 'cast', 1], perseus: ['strike', 2, 'strike', 3], medusa: ['cast', 1, 'pose', 1], hades: ['strike', 4, 'strike', 5], poseidon: ['strike', 4, 'strike', 5], zeus: ['strike', 4, 'strike', 5]
  };
  function drawRival(ctx, id, x, y, s) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), alt = num(s.alt, 0), run = Math.floor(fract(t * 1.9) * 8) * 2 % RUN_N;
    ctx.save(); ctx.translate(x, y);
    if (s.scene === 'ahead') {   // A3: far ahead, seen from behind, running for Olympus
      const k = Math.floor(fract(num(s.runPhase, t * 1.7)) * 8) * 2 % RUN_N;
      footFig(ctx, id, 'run', k, 1, { thrall: 0, view: 'back', bare: 1, dy: -Math.abs(Math.sin(num(s.runPhase, t * 1.7) * TAU)) * 1.5 });
      ctx.restore(); return;
    }
    if (s.scene === 'join') {
      const kn = num(s.kneelAt, 0.3), ri = num(s.riseAt, 1), jo = num(s.joinAt, 1.6), up = clamp(num(s.rise, 0), 0, 1);
      if (up > 0) {   // light from below as he rises
        const a = Math.sin(up * Math.PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore();
        glowCore(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); for (let i = 0; i < 8; i++) { const p = fract(t * 0.9 + i / 8); ctx.globalAlpha = a * Math.sin(p * Math.PI); ctx.fillStyle = i % 2 ? '#FFF6D0' : '#FFD77A'; ctx.beginPath(); circ(ctx, (hash(i * 3.7) - 0.5) * 58, -p * 120, 2.8 * (1.2 - p)); ctx.fill(); } ctx.globalAlpha = 1;
      }
      const F = st < kn ? ['hurt', 0] : st < ri + 0.18 ? ['kneel', 0] : st < jo - 0.18 ? ['kneel', 1] : ['pose', 1], wob = st < 0.6 ? Math.sin(st * 40) * 0.03 * (1 - st / 0.6) : 0;
      footFig(ctx, id, F[0], F[1], 1, { thrall: st < ri ? 1 - seg(st, 0.4, ri) : 0, ghost: up, rot: wob, dy: -2 * up });
      ctx.restore(); return;
    }
    const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || T0, hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9);
    // the light: warm while the hand is out, cold red once it is pulled away
    const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7));
    if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
    const mir = num(s.dirX, 1) > 0 ? -1 : 1;   // the free hand is held out towards the runner
    let anim = 'run', k = run, view = 'front', thr = 1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), rot = 0, dy = 0, sy = 1;
    const BP = BETRAY_POSE[id] || BETRAY_POSE.alkaios, W0 = turn + 0.3;
    if (alt > 2) { anim = 'jump'; k = 2; }
    else if (st < hand + 0.35) { anim = 'run'; }
    else if (st < take) { anim = 'offer'; k = 0; dy = Math.sin(t * 5) * 0.7; }
    else if (st < turn) { anim = 'offer'; k = 1; }
    else if (st < W0) { anim = 'offer'; k = 2; }
    else if (st < hit - 0.04) { anim = BP[0]; k = BP[1]; const u = seg(st, W0, hit); rot = Math.sin(t * 60) * 0.006 * u; sy = 1 + 0.04 * u; if (cold > 0) glow(ctx, 0, -60, 60 + 14 * u, '#FF3A4E', 0.4 * u); }
    else if (st < away) { anim = BP[2]; k = BP[3]; sy = 1 + 0.06 * Math.exp(-6 * (st - hit)) * Math.cos((st - hit) * 20); }
    else { view = 'back'; dy = -Math.abs(Math.sin(t * 1.9 * TAU)) * 1.5; }
    if (id === 'medusa' && st >= W0 && st < away) glow(ctx, 0, -64, 30, '#F2E25A', 0.7);
    ctx.save(); ctx.scale(mir, 1);
    footFig(ctx, id, anim, k, 1, { thrall: clamp(thr, 0, 1) * (view === 'back' ? 0 : 1), rot: rot * mir, dy, sy, view });
    ctx.restore(); ctx.restore();
  }
  function drawBossKill(ctx, killId, layer, x, y, t01, s) {
    s = s || {};
    const known = KILL_IDS.indexOf(killId) >= 0, kid = known ? killId : 'kill_labrys';
    if (KILL_NEW[kid]) { drawKillNew(ctx, kid, layer, x, y, killSec(kid, t01, s), s); return; }
    const t = killT(kid, t01, s), h = killHit(kid), u = seg(t, h, 1), front = layer !== 'back';
    const sc = num(s.scale, 1), id = String(s.victimId || s.victim || 'alkaios'), T = s.t != null ? num(s.t, 0) : t * 2, tint = known ? null : bannerOf(String(s.bossId || ''));
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (s.reduced) {
      if (front) { const a = seg(t, h, h + 0.12) * (1 - seg(t, 0.75, 1)); glow(ctx, 0, -40, 70, '#FFFFFF', a * 0.8); }
      ctx.restore(); return;
    }
    const V = killVictim0(kid, t);
    switch (kid) {
      case 'kill_robe': {
        if (!front) break;
        const pop = h + (1 - h) * 0.5;
        if (t < pop) {
          // the robe sails down from Deianira, opens over the runner and settles on the shoulders
          const f = ease(seg(t, 0.12, h)), sway = Math.sin(t * 24) * 10 * (1 - f);
          if (t > 0.1) { ctx.save(); ctx.translate(V.dx + sway, lerp(-120, 0, f) - Math.sin(f * Math.PI) * 40); ctx.rotate(sway * 0.02); const k = lerp(0.45, 1.06, f); ctx.scale(k, k); killRobeShape(ctx, 1 - f); ctx.restore(); }
          if (t >= h) { glow(ctx, 0, -40, 46, '#7CFF6B', 0.7 * seg(u, 0, 0.4)); for (let i = 0; i < 6; i++) { const q = fract(T * 1.7 + i / 6), a = i * 1.05; ctx.globalAlpha = (1 - q) * seg(u, 0, 0.2); ctx.fillStyle = '#8CFF6B'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.3; ctx.beginPath(); circ(ctx, Math.cos(a) * 20 + V.dx, -28 - q * 52, 3.4 * (1.1 - q * 0.5)); ctx.fill(); ctx.stroke(); } ctx.globalAlpha = 1; }
        } else {
          const q = seg(t, pop, pop + 0.26); starPuff(ctx, 0, -38, q, 1.9, '#C6FFA0'); killBurst(ctx, 0, -40, 44 * (0.6 + q), 1 - q * 1.8, '#C6FF9A', q);
          const v = seg(t, pop + 0.02, 1), bo = v < 0.45 ? Math.sin(v / 0.45 * Math.PI) * 56 : Math.abs(Math.sin((v - 0.45) / 0.3 * Math.PI)) * 16 * (1 - seg(v, 0.45, 0.95));
          ctx.save(); ctx.translate(8 * v, -12 - bo); ctx.rotate(v < 0.45 ? v * 14 : 6.28); drawHeadKey(ctx, id, 0, 0, 1.7); ctx.restore();   // only the headgear is left, spinning to rest
        }
        break;
      }
      case 'kill_boar': {
        if (!front) { for (let i = 0; i < 5; i++) killDust(ctx, (i - 2) * 9, -46 + i * 12, seg(t, h - 0.3 + i * 0.05, h + i * 0.05), 4, 16, i); break; }
        const q = seg(t, h - 0.02, h + 0.16);
        // two ivory tusk sweeps scooping up from below
        if (t > h - 0.06 && q < 1) { ctx.save(); ctx.globalAlpha = 1 - q * q; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 4, -34, 44, sd > 0 ? 0.2 : Math.PI - 0.2, sd > 0 ? 0.2 + 1.3 - q * 2.2 : Math.PI - 1.5 + q * 2.2, true); ctx.strokeStyle = TINK; ctx.lineWidth = 12 * (1 - q * 0.6); ctx.stroke(); ctx.strokeStyle = '#FFF6E0'; ctx.lineWidth = 8 * (1 - q * 0.6); ctx.stroke(); } ctx.restore(); }
        killBurst(ctx, 2, -30, 36 + 20 * q, t >= h ? 1 - q : 0, '#FFD23F', q * 0.6);
        killDust(ctx, 0, 0, seg(t, h, h + 0.3), 8, 52, 2);
        // speed puffs along the arc, then the bump beyond the verge
        for (let i = 1; i < 6; i++) { const tt = h + (1 - h) * (i * 0.14), W2 = killVictim0(kid, Math.min(0.99, tt)), a = seg(t, tt, tt + 0.2); if (a > 0 && a < 1) { ctx.globalAlpha = (1 - a) * 0.85; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.4; ctx.beginPath(); circ(ctx, W2.dx, W2.dy - 24, 6.5 * (1 - a * 0.5)); ctx.fill(); ctx.stroke(); } } ctx.globalAlpha = 1;
        killDust(ctx, 132, -24, seg(u, 0.86, 1.1), 7, 34, 8);
        break;
      }
      case 'kill_drakon': {
        const F = [['#1FA58E', '#5CF2D6', '#E9FFFB']][0];
        if (!front) { if (t > h - 0.16) { const a = seg(t, h - 0.16, h) * (1 - seg(u, 0.55, 0.9)); ctx.globalAlpha = a; ctx.fillStyle = '#2A1A20'; ctx.beginPath(); ell(ctx, 0, 0, 46, 13, 0); ctx.fill(); ctx.globalAlpha = 1; } break; }
        if (t >= h) { killStatue(ctx, id, 1, seg(u, 0.42, 0.98)); killDust(ctx, 0, 0, seg(u, 0.55, 1), 9, 48, 5); }
        const fa = seg(t, h - 0.17, h - 0.05) * (1 - seg(u, 0.18, 0.34));
        if (fa > 0) {
          // the jet pours down the road from the Drakon's jaws and breaks round the runner
          ctx.save(); const reach = seg(t, h - 0.17, h - 0.02), n = 9;
          for (let i = 0; i < n; i++) { const p = fract(T * 2.6 + i / n) * reach, px = Math.sin(i * 2.4 + T * 9) * (4 + 14 * p), py = -168 + 150 * p; killFlame(ctx, px, py, Math.PI / 2, (26 + 30 * p) * fa, (10 + 20 * p) * fa, F); }
          if (reach >= 1) for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) / 7 * Math.PI; killFlame(ctx, Math.cos(a) * 14, -6 + Math.sin(a) * 5, a, (40 + 9 * Math.sin(T * 22 + i * 2)) * fa, 13 * fa, F); }
          ctx.restore(); glow(ctx, 0, -40, 90, '#5CF2D6', 0.5 * fa);
        }
        for (let i = 0; i < 5; i++) { const q = fract(T * 0.9 + i / 5); if (t >= h && u < 0.6) { ctx.globalAlpha = (1 - q) * 0.75; ctx.fillStyle = '#5E5662'; ctx.beginPath(); circ(ctx, (hash(i * 7) - 0.5) * 24, -60 - q * 46, 5 + q * 7); ctx.fill(); } } ctx.globalAlpha = 1;
        break;
      }
      case 'kill_swine': {
        if (!front) break;
        if (t < h) {
          const f = seg(t, h * 0.4, h);
          if (f > 0) { const px = lerp(20, 0, f) + Math.sin(f * 9) * 18 * (1 - f), py = lerp(-150, -46, f); for (let i = 5; i >= 0; i--) { const g2 = Math.max(0, f - i * 0.05), qx = lerp(20, 0, g2) + Math.sin(g2 * 9) * 18 * (1 - g2), qy = lerp(-150, -46, g2); ctx.save(); ctx.globalAlpha = 1 - i * 0.16; ctx.fillStyle = i % 2 ? '#7CFFE6' : '#FF9AC8'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.4; ctx.beginPath(); star(ctx, qx, qy, 10 - i * 1.2, 4 - i * 0.5, 5, T * 8 + i); ctx.fill(); ctx.stroke(); ctx.restore(); } glow(ctx, px, py, 26, '#7CFFE6', 0.8); }
        } else {
          const bolt = seg(u, 0.5, 1), hop = u < 0.5 ? Math.abs(Math.sin(u * 14)) * 16 * (1 - u) : Math.abs(Math.sin(u * 40)) * 9, px = bolt * bolt * 260, py = -bolt * 26;
          ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, px, py, 24 * (1 - hop / 60), 6, 0); ctx.fill();
          ctx.save(); ctx.translate(px, py - hop); const tw = u < 0.12 ? 0.6 + u / 0.12 * 0.6 : 1.1, sq = 1 + 0.08 * Math.sin(u * 40); drawPig(ctx, -4, 0, 2.5 * tw * sq, id, bolt > 0 ? T * 7 : 0); ctx.restore();
          for (let i = 0; i < 3; i++) killDust(ctx, px - 26 - i * 24, py + 1, bolt > 0.05 && bolt < 0.95 ? fract(T * 3 + i / 3) : 0, 3, 12, i);
          const q = seg(t, h, h + 0.22); starPuff(ctx, 0, -34, q, 1.9, '#FFC0D8'); killBurst(ctx, 0, -36, 40 + q * 20, 1 - q * 1.6, '#FF9AC8', q);
          // a startled mark over the pig
          if (u > 0.16 && u < 0.5) { ctx.save(); ctx.translate(30, -62 - hop); ctx.rotate(0.2); ctx.fillStyle = '#FFE45E'; ctx.strokeStyle = TINK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3.4, -22); ctx.lineTo(3.4, -22); ctx.lineTo(1.8, -6); ctx.lineTo(-1.8, -6); ctx.closePath(); ctx.moveTo(2.6, 0); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
        }
        break;
      }
      case 'kill_thread': {
        const wrapN = clamp(seg(t, h * 0.3, h) * 3, 0, 3), dx = -98, slam = seg(u, 0.44, 0.52), da = seg(t, h * 0.5, h) * (1 - seg(u, 0.88, 1));
        const wraps = (half) => {
          if (wrapN <= 0 || V.hide) return;
          ctx.save(); ctx.translate(V.dx, V.dy); ctx.rotate(V.rot); ctx.scale(V.sx, V.sy);
          for (let i = 0; i < 3; i++) { const p = clamp(wrapN - i, 0, 1); if (p <= 0) continue; const yy = -54 + i * 13, rx = 17 + i; ctx.beginPath(); if (half) ctx.ellipse(0, yy, rx, 5, 0.12, Math.PI, Math.PI + Math.PI * Math.min(1, p * 2)); else ctx.ellipse(0, yy, rx, 5, 0.12, 0, Math.PI * clamp(p * 2 - 1, 0, 1)); ctx.strokeStyle = TINK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#F0303E'; ctx.lineWidth = 3.4; ctx.stroke(); }
          ctx.restore();
        };
        if (!front) {
          // the labyrinth door standing at the verge, dark inside until it slams
          if (da > 0) { ctx.save(); ctx.globalAlpha = da; ctx.translate(dx, 4); const k = 0.95; ctx.scale(k, k); const shake = slam > 0 && slam < 1 ? Math.sin(t * 200) * 3 : 0; ctx.translate(shake, 0); withToon('n', 2, () => {
            toon(ctx, (cc) => cc.rect(-40, -112, 80, 114), '#CDBB94', { sh: 3 }); toon(ctx, (cc) => cc.rect(-48, -124, 96, 15), '#E2D2AA', { sh: 2 }); toon(ctx, (cc) => cc.rect(-26, -96, 52, 98), '#1A1020', { sh: 0 });
            tLine(ctx, (cc) => { cc.moveTo(-12, -40); cc.lineTo(-12, -72); cc.lineTo(14, -72); cc.lineTo(14, -34); cc.lineTo(-2, -34); cc.lineTo(-2, -58); cc.lineTo(5, -58); }, '#5A3E72', 3, true);
            if (slam > 0) toon(ctx, (cc) => cc.rect(-26, -96 - 0 + 0, 52, 98 * slam), '#8A5A2E', { sh: 2 });
            if (slam >= 1) { tLine(ctx, (cc) => { cc.moveTo(-9, -94); cc.lineTo(-9, 0); cc.moveTo(9, -94); cc.lineTo(9, 0); }, '#5A3418', 2, true); toon(ctx, (cc) => circ(cc, 16, -46, 4), '#FFC83D', { sh: 0, lw: 1.4 }); }
          }); ctx.restore(); }
          wraps(true); break;
        }
        if (t < h && t > h * 0.12) {   // the line from Ariadne's hand
          const f = seg(t, h * 0.12, h * 0.34); ctx.beginPath(); ctx.moveTo(12, -132); ctx.quadraticCurveTo(46 * (1 - f) + 8 * Math.sin(T * 14), -96, lerp(12, 16, f), lerp(-132, -52, f)); ctx.strokeStyle = TINK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#F0303E'; ctx.lineWidth = 2.8; ctx.stroke();
        }
        wraps(false);
        killBurst(ctx, 14, -32, 34 + 24 * seg(t, h, h + 0.1), t >= h ? 1 - seg(t, h, h + 0.12) : 0, '#FFD23F', 0.3);
        if (slam > 0) { killDust(ctx, dx, 6, seg(u, 0.48, 0.8), 9, 58, 4); killBurst(ctx, dx, -54, 40, 1 - seg(u, 0.5, 0.62), '#FFE9B0', 0); }
        break;
      }
      case 'kill_jar': {
        const app = ease(seg(t, 0.02, h * 0.7)), clampT = seg(u, 0.4, 0.46), out = seg(u, 0.9, 1), jx = 58, jy = 6 - Math.sin(app * Math.PI) * 60 * (t < h ? 1 : 0), wob = clampT >= 1 && u < 0.75 ? Math.sin(t * 95) * 0.07 : 0, sq = 1 + (clampT > 0 && clampT < 1 ? 0.16 : 0);
        if (!front) { ctx.fillStyle = 'rgba(26,16,32,0.32)'; ctx.globalAlpha = app * (1 - out); ctx.beginPath(); ell(ctx, jx, 5, 38, 8, 0); ctx.fill(); ctx.globalAlpha = 1; break; }
        if (app > 0.01) {
          ctx.save(); ctx.translate(jx, jy); ctx.rotate(wob + (t >= h && clampT < 1 ? -0.16 : 0)); ctx.scale(3.4 * app * sq * (1 - out * 0.3), 3.4 * app / sq * (1 - out * 0.3)); ctx.globalAlpha = 1 - out;
          withToon('n', 0.8, () => {
            drawToonJar(ctx, 0, 0, 1);
            // a grinning face on the jar, and the lid: up while it sucks, clamped after
            angryEye(ctx, -4, -13, 1.7, 1); angryEye(ctx, 4, -13, 1.7, -1);
            toon(ctx, (cc) => { cc.moveTo(-5, -7); for (let i = 0; i < 5; i++) { cc.lineTo(-4 + i * 2, i % 2 ? -7 : -4.6); } cc.lineTo(5, -7); cc.quadraticCurveTo(0, -1.4, -5, -7); cc.closePath(); }, '#1C1020', { sh: 0, lw: 0.6 });
            const lift = t < h - 0.04 ? 0 : (1 - clampT) * seg(t, h - 0.04, h);
            ctx.save(); ctx.translate(lift * 8, -20.4 - lift * 9); ctx.rotate(lift * 0.7); toon(ctx, (cc) => ell(cc, 0, -1, 7.6, 2.4, 0), '#B0502A', { sh: 0.6, lw: 0.8 }); toon(ctx, (cc) => circ(cc, 0, -4, 1.5), '#2A1A20', { sh: 0, lw: 0.6 }); ctx.restore();
          });
          ctx.restore();
        }
        if (t >= h && clampT < 1) { // the wind being drawn in
          ctx.save(); ctx.lineWidth = 2.6; for (let i = 0; i < 6; i++) { const q = fract(T * 2.4 + i / 6), r0 = 70 * (1 - q) + 6, a = i * 1.05 + q * 4; ctx.globalAlpha = Math.sin(q * Math.PI) * 0.9; ctx.strokeStyle = i % 2 ? '#E9D4FF' : '#B86BFF'; ctx.beginPath(); ctx.ellipse(jx - 6, -76, r0, r0 * 0.42, 0, a, a + 1.1); ctx.stroke(); } ctx.restore(); glow(ctx, jx, -72, 40, '#B86BFF', 0.7);
        }
        if (u > 0.76) { const q = seg(u, 0.76, 0.98); ctx.save(); ctx.globalAlpha = 1 - q * q; ctx.fillStyle = '#FFE45E'; ctx.strokeStyle = TINK; ctx.lineWidth = 2; ctx.beginPath(); star(ctx, jx + q * 12, -78 - q * 44, 13, 5.6, 5, q * 2); ctx.fill(); ctx.stroke(); ctx.restore(); killDust(ctx, jx, -66, seg(u, 0.76, 0.92), 4, 18, 3); }
        break;
      }
      case 'kill_lyre': {
        const sink = ease(seg(u, 0.2, 0.86)), pool = seg(t, h - 0.06, h + 0.1) * (1 - seg(u, 0.88, 1));
        if (!front) {
          if (pool > 0) { ctx.save(); ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, 0, 1, 48 * pool, 14 * pool, 0); ctx.fill(); ctx.fillStyle = '#2A1640'; ctx.beginPath(); ell(ctx, 0, 1, 45 * pool, 12 * pool, 0); ctx.fill(); ctx.strokeStyle = '#5CF2D6'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { const r = (14 + i * 11) * pool, a = T * 3 + i * 2; ctx.beginPath(); ctx.ellipse(0, 1, r, r * 0.27, 0, a, a + 2.4); ctx.stroke(); } ctx.restore(); }
          break;
        }
        // one chord: gold rings roll down the road over the runner
        for (let i = 0; i < 3; i++) { const q = seg(t, 0.12 + i * 0.07, h + i * 0.06); if (q > 0 && q < 1) { ctx.globalAlpha = 1 - q * q; ctx.beginPath(); ctx.ellipse(0, lerp(-130, -20, q), 14 + 60 * q, 6 + 18 * q, 0, 0, TAU); ctx.strokeStyle = TINK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#FFE07A'; ctx.lineWidth = 3.4; ctx.stroke(); } }
        for (let i = 0; i < 4; i++) { const q = seg(t, 0.1 + i * 0.05, h + 0.12 + i * 0.05); if (q > 0 && q < 1) { ctx.globalAlpha = Math.sin(q * Math.PI); noteGlyph(ctx, (i - 1.5) * 26 + Math.sin(q * 8 + i) * 8, lerp(-140, -50, q), 5.4, i % 2 ? '#7CC4F4' : '#FFE07A', i); } } ctx.globalAlpha = 1;
        if (t >= h - 0.1) {
          // the look back: front view, colour draining, then down into the shade
          const a = 1 - seg(u, 0.72, 0.9), g = seg(t, h - 0.04, h + 0.12);
          ctx.save(); if (sink > 0) { ctx.beginPath(); ctx.rect(-90, -200, 180, 202); ctx.ellipse(0, 1, 44, 12, 0, 0, Math.PI); ctx.clip(); }
          toonFigAt0(ctx, id, 'front', 'hurt', g > 0 ? 1 : 0, 0, sink * 92, { onFoot: true, mode: 'n', a });
          if (g > 0) toonFigAt0(ctx, id, 'front', 'hurt', 1, 0, sink * 92, { onFoot: true, mode: 'g', a: a * g });
          ctx.restore();
          for (let i = 0; i < 6; i++) { const q = fract(T * 0.8 + i / 6); if (u > 0.1) { ctx.globalAlpha = Math.sin(q * Math.PI) * (1 - seg(u, 0.86, 1)) * 0.9; ctx.fillStyle = '#5CF2D6'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.2; ctx.beginPath(); circ(ctx, (hash(i * 3.1) - 0.5) * 76, -q * 58, 3.4 * (1 - q * 0.5)); ctx.fill(); ctx.stroke(); } }
        }
        break;
      }
      case 'defeat_ares': {
        const q = seg(t, h, h + 0.09);
        if (!front) {
          // the road cracks under the blow, glowing red, and cools
          if (t >= h) { const a = 1 - seg(u, 0.7, 1), k = ease(seg(u, 0, 0.06)); ctx.save(); ctx.globalAlpha = a; const hot = 1 - seg(u, 0.25, 0.7); for (const L of [[TINK, 1], ['#FF5A2E', 0.55 * hot]]) { if (L[1] <= 0.02) continue; ctx.fillStyle = L[0]; ctx.beginPath(); for (let i = 0; i < 8; i++) {
              // each crack a jagged wedge, wide at the blow and running out to a point
              const an = i / 8 * TAU + 0.25 + hash(i * 2.2) * 0.3, r1 = (20 + 12 * hash(i)) * k, r2 = (46 + 40 * hash(i * 3.7)) * k, w = 5.4 * L[1], pt = (r, b, o) => [Math.cos(an + b) * r - Math.sin(an) * o, (Math.sin(an + b) * r + Math.cos(an) * o) * 0.36];
              const P = [pt(4, 0, -w), pt(r1, 0.16, -w * 0.6), pt(r1 * 1.4, -0.04, -w * 0.4), pt(r2 * (L[1] < 1 ? 0.86 : 1), 0.06, 0), pt(r1 * 1.4, -0.04, w * 0.4), pt(r1, 0.16, w * 0.6), pt(4, 0, w)];
              P.forEach((q2, m) => (m ? ctx.lineTo(q2[0], q2[1]) : ctx.moveTo(q2[0], q2[1]))); ctx.closePath(); }
            ctx.fill(); } ctx.restore(); }
          break;
        }
        // the raised spear's red glint, then the blow
        if (t < h) { const f = seg(t, h * 0.45, h); if (f > 0) { ctx.save(); ctx.globalAlpha = f; ctx.strokeStyle = '#FF3A2E'; ctx.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = 96 * (1 - f) + 30; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, -36 + Math.sin(a) * r * 0.7); ctx.lineTo(Math.cos(a) * (r + 18), -36 + Math.sin(a) * (r + 18) * 0.7); ctx.stroke(); } ctx.restore(); } }
        else {
          if (q < 1) { ctx.save(); ctx.globalAlpha = 1 - q * q; ctx.fillStyle = '#FFF0C8'; ctx.strokeStyle = '#D8182E'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-4, -190); ctx.lineTo(11 * (1 - q) + 2, -30); ctx.lineTo(0, -4); ctx.lineTo(-11 * (1 - q) - 2, -30); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore(); }
          killBurst(ctx, 0, -26, 48 + 34 * q, 1 - q * q, '#FF4A2E', q * 0.4);
          const rr = seg(t, h, h + 0.17); if (rr < 1) { ctx.globalAlpha = 1 - rr; ctx.beginPath(); ctx.ellipse(0, 0, 150 * ease(rr), 46 * ease(rr), 0, 0, TAU); ctx.strokeStyle = TINK; ctx.lineWidth = 9 * (1 - rr) + 2; ctx.stroke(); ctx.strokeStyle = '#FF8A3D'; ctx.lineWidth = 5 * (1 - rr) + 1; ctx.stroke(); ctx.globalAlpha = 1; }
          killDust(ctx, 0, 2, seg(t, h, h + 0.16), 10, 66, 1); killDust(ctx, -22, 4, seg(u, 0.38, 0.56), 7, 40, 6);
          for (let i = 0; i < 9; i++) { const p = fract(T * 0.5 + i / 9); ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9 * (1 - seg(u, 0.85, 1)); ctx.fillStyle = i % 2 ? '#FFC04A' : '#FF5A2E'; ctx.beginPath(); circ(ctx, (hash(i * 4.4) - 0.5) * 150 + Math.sin(T * 2 + i) * 5, -p * 120, 2.8 * (1.2 - p)); ctx.fill(); } ctx.globalAlpha = 1;
        }
        break;
      }
      case 'defeat_hades': {
        const op = ease(seg(t, h * 0.45, h * 0.95)) * (1 - ease(seg(u, 0.6, 0.76))), R = 58 * op, r2 = R * 0.36;
        if (!front) {   // the road opens: a black pit with a violet glow
          if (R > 1) { ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, 0, 2, R + 4, r2 + 3, 0); ctx.fill(); ctx.fillStyle = '#4A2E8A'; ctx.beginPath(); ell(ctx, 0, 2, R, r2, 0); ctx.fill(); ctx.fillStyle = '#1E1040'; ctx.beginPath(); ell(ctx, 0, 5, R * 0.86, r2 * 0.74, 0); ctx.fill(); glow(ctx, 0, -8, 80 * op, '#7B3FF2', 0.5 * op); }
          break;
        }
        const down = ease(seg(u, 0.05, 0.56)), clipPit = () => { ctx.beginPath(); ctx.rect(-140, -240, 280, 240); ctx.ellipse(0, 2, Math.max(1, R - 2), Math.max(1, r2 - 1), 0, 0, Math.PI); ctx.clip(); };
        const hand = (x, y, a, L) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); for (const q of [[TINK, 5], ['#8A5AE0', 0], ['#D8C8FF', -5]]) { ctx.strokeStyle = ctx.fillStyle = q[0]; ctx.lineWidth = Math.max(2, 10 + q[1]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-7, -L * 0.5, 0, -L); ctx.stroke(); ctx.lineWidth = Math.max(1.4, 5 + q[1] * 0.8); ctx.beginPath(); for (const f2 of [-0.8, -0.3, 0.2, 0.75]) { ctx.moveTo(0, -L); ctx.lineTo(Math.sin(f2) * 13, -L - Math.cos(f2) * 13); } ctx.stroke(); } ctx.restore(); };
        const up = seg(t, h * 0.6, h), HD = [[-30, 5, 0.34, 60], [30, 5, -0.34, 64], [-14, 9, 0.12, 40], [15, 9, -0.12, 44]];
        ctx.save(); if (t >= h && down < 1 && R > 2) { clipPit(); toonFigAt0(ctx, id, 'back', 'hurt', 1, Math.sin(T * 40) * 1.6 * (1 - down), 104 * down, { onFoot: true }); } ctx.restore();
        ctx.save(); if (up > 0 && R > 2) { clipPit(); for (const q of HD) hand(q[0], q[1] + 100 * down, q[2], q[3] * ease(up)); } ctx.restore();
        killDust(ctx, 0, 2, seg(u, 0.68, 0.9), 9, 60, 3);
        for (let i = 0; i < 8; i++) { const p = fract(T * 0.45 + i / 8); ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85 * op; ctx.fillStyle = i % 2 ? '#C9B4FF' : '#8A5AE0'; ctx.beginPath(); circ(ctx, (hash(i * 4.4) - 0.5) * 120, -p * 130, 3 * (1.2 - p)); ctx.fill(); } ctx.globalAlpha = 1;
        break;
      }
      case 'defeat_poseidon': {
        const e = seg(t, h * 0.55, h) * 0.5 + seg(u, 0, 0.4) * 0.5, x0 = lerp(-330, 420, e), rise = Math.sin(clamp(e * 1.05, 0, 1) * Math.PI);
        if (!front) { if (t >= h) { const a = 1 - seg(u, 0.6, 1); ctx.globalAlpha = 0.5 * a; ctx.fillStyle = '#2F9AC8'; ctx.beginPath(); ell(ctx, 10, 3, 150 * ease(seg(u, 0, 0.2)), 26, 0); ctx.fill(); ctx.globalAlpha = 1; } break; }
        if (e > 0 && e < 1) {   // one breaker from the left verge: dark body, a curling lip, foam
          ctx.save(); ctx.translate(x0, 0); const hh = 60 + 86 * rise;
          const bodyP = () => { ctx.beginPath(); ctx.moveTo(-230, 8); ctx.quadraticCurveTo(-120, -hh * 0.5, -40, -hh); ctx.quadraticCurveTo(26, -hh * 1.2, 62, -hh * 0.72); ctx.quadraticCurveTo(16, -hh * 0.84, 14, -hh * 0.42); ctx.quadraticCurveTo(16, -6, 74, 8); ctx.closePath(); };
          bodyP(); ctx.fillStyle = '#1F6F9A'; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 3.4; ctx.stroke();
          ctx.fillStyle = '#58C8E8'; ctx.beginPath(); ctx.moveTo(-190, 4); ctx.quadraticCurveTo(-90, -hh * 0.5, -20, -hh * 0.92); ctx.quadraticCurveTo(-60, -hh * 0.4, -90, 4); ctx.closePath(); ctx.fill();
          const F0 = [[-44, -hh, 13], [-20, -hh * 1.06, 15], [8, -hh * 1.08, 16], [34, -hh * 0.98, 14], [56, -hh * 0.78, 11], [70, 2, 14], [48, 4, 12], [90, 4, 9]];
          for (let p = 0; p < 2; p++) { ctx.fillStyle = p ? '#FFFFFF' : TINK; ctx.beginPath(); for (const q of F0) circ(ctx, q[0], q[1] + Math.sin(T * 9 + q[0]) * 2, q[2] + (p ? 0 : 2.6)); ctx.fill(); }
          ctx.restore();
        }
        for (let i = 0; i < 12; i++) { const p = seg(u, 0.02 + 0.02 * i, 0.4 + 0.02 * i); if (p <= 0 || p >= 1 || t < h) continue; const x = lerp(-60, 200, hash(i * 2.3)) + p * 60, y = -Math.sin(p * Math.PI) * (60 + 70 * hash(i)); ctx.fillStyle = i % 2 ? '#FFFFFF' : '#8CF5E4'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.6; ctx.beginPath(); circ(ctx, x, y, 4.4 * (1 - p * 0.5)); ctx.stroke(); ctx.fill(); }
        break;
      }
      case 'defeat_zeus': {
        const q = seg(t, h, h + 0.045), dark = ease(seg(t, h * 0.3, h * 0.95)) * (1 - ease(seg(u, 0.5, 0.9))), ash = seg(u, 0.38, 0.72);
        if (!front) {   // the light goes out of the scene, then a scorched star on the road
          if (dark > 0.01) { ctx.globalAlpha = 0.58 * dark; ctx.fillStyle = '#141238'; ctx.fillRect(-1400, -1600, 2800, 2600); ctx.globalAlpha = 1; }
          if (t >= h) { ctx.globalAlpha = 0.8 * (1 - seg(u, 0.8, 1)); ctx.fillStyle = '#2A1E34'; ctx.save(); ctx.scale(1, 0.36); ctx.beginPath(); star(ctx, 0, 0, 62, 26, 9, 0.2); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1; }
          break;
        }
        if (t < h) { const f = seg(t, h * 0.55, h); if (f > 0) glow(ctx, 0, -40, 60 * f, '#FFE36B', 0.6 * f); break; }
        // the smoking outline of a runner, which falls in as ash
        if (ash < 1) { ctx.save(); ctx.globalAlpha = 1 - seg(ash, 0.7, 1); if (q < 1) { glow(ctx, 0, -36, 90, '#FFFFFF', 1 - q); } killStatue(ctx, id, 1, ash); ctx.restore(); }
        if (q < 1) {
          ctx.save(); ctx.globalAlpha = 1 - seg(q, 0.7, 1); const Z = [[-14, -420], [22, -300], [2, -292], [30, -170], [8, -164], [0, -6], [-18, -190], [2, -198], [-22, -300], [-4, -308], [-36, -420]];
          ctx.beginPath(); Z.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.lineJoin = 'miter'; ctx.strokeStyle = '#FFC83D'; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = TINK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore();
          killBurst(ctx, 0, -10, 40 + 36 * q, 1 - q, '#FFE36B', q);
        }
        for (let i = 0; i < 6; i++) { const p = fract(T * 0.4 + i / 6); ctx.globalAlpha = Math.sin(p * Math.PI) * 0.55 * (1 - seg(u, 0.75, 1)); ctx.fillStyle = i % 2 ? '#5A5268' : '#8A8298'; ctx.beginPath(); circ(ctx, Math.sin(T + i * 2) * 9 + (hash(i) - 0.5) * 24, -34 * (1 - ash) - p * 74, 5 + 8 * p); ctx.fill(); } ctx.globalAlpha = 1;
        break;
      }
      default: {   // kill_labrys
        const col = tint || '#D8F0FF', q = seg(t, h - 0.05, h + 0.12);
        if (!front) { for (let i = 0; i < 4; i++) killDust(ctx, (i - 1.5) * 12, -50 + i * 14, seg(t, h - 0.34 + i * 0.06, h - 0.02 + i * 0.05), 4, 15, i); break; }
        if (q > 0 && q < 1) {   // the flat of the axe: one huge crescent from the lower left to the upper right
          ctx.save(); ctx.globalAlpha = 1 - q * q * q; ctx.translate(0, -44); ctx.rotate(lerp(-0.9, 0.5, ease(q)));
          ctx.beginPath(); ctx.arc(0, 0, 78, -2.6 + q, 0.5); ctx.arc(14, 10, 58, 0.42, -2.5 + q, true); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 3; ctx.stroke();
          ctx.beginPath(); ctx.arc(6, 5, 66, -2.2 + q, 0.4); ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.stroke(); ctx.restore();
        }
        killBurst(ctx, 0, -40, 40 + 26 * seg(t, h, h + 0.12), t >= h ? 1 - seg(t, h, h + 0.13) : 0, '#FFD23F', t * 2);
        if (t >= h) {
          for (let i = 0; i < 6; i++) { const tt = h + (1 - h) * i * 0.075, W2 = killVictim0('kill_labrys', tt), a = seg(t, tt, tt + 0.2); if (a > 0 && a < 1) { ctx.globalAlpha = 1 - a; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.4; ctx.beginPath(); circ(ctx, W2.dx * 0.92, W2.dy - 20 * W2.sy, 8 * W2.sy + 2); ctx.fill(); ctx.stroke(); } } ctx.globalAlpha = 1;
          const w = seg(u, 0.7, 0.96); if (w > 0 && w < 1) { const a = Math.sin(w * Math.PI); ctx.save(); ctx.translate(56, -322); ctx.rotate(w * 1.6); ctx.beginPath(); star(ctx, 0, 0, 26 * a, 5 * a, 4, 0); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 1.8; ctx.stroke(); ctx.restore(); glow(ctx, 56, -322, 40, '#FFF6C0', a); }
        }
      }
    }
    ctx.restore();
  }

  // ---- cartoon portrait busts (HUD circle, cards, results) -------------------------------------------
  function renderToonPortrait(c, id, w, h, thr) {
    const LK = /_lord$/.test(id) && LORDS[id.slice(0, -5)] && G.DATA && G.DATA.finalLook ? G.DATA.finalLook(id.slice(0, -5)) : null;
    const ban = LK ? mix(LK.panel, LK.ray, 0.45) : /_lord$/.test(id) ? '#7A1420' : bannerOf(id);
    c.save();
    c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.fillStyle = thr ? '#2A2040' : ban; c.fillRect(0, 0, w, h);
    // sunburst rays (a flat cartoon backdrop, no gradient on the figure)
    c.save();
    c.translate(w * 0.5, h * 0.5);
    c.fillStyle = thr ? 'rgba(123,63,242,0.35)' : 'rgba(255,246,214,0.28)';
    const R = Math.max(w, h);
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(R, -R * 0.13); c.lineTo(R, R * 0.13); c.closePath(); c.fill();
    }
    c.restore();
    const S = h / 44;
    c.save();
    c.translate(w * 0.5, h * 0.5 + 61 * S * 0.98 - 0.02 * h);
    c.scale(S, S);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const P = { by: 0, sx: 1, sy: 1, tilt: 0, ph: 0.25, eyes: 'open', mouth: thr ? 'grit' : 'smile', legs: 0, look: 0, slung: false, aura: 0, ghost: false,
      arms: [{ side: -1, a: 0.3, e: 0.1 }, { side: 1, a: 0.3, e: 0.1 }] };
    let A = null;
    withToon(thr ? 't' : 'n', 2.6, () => { A = renderToon(c, id, 'front', P); });
    if (thr && A && A.eyes) for (let i = 0; i < A.eyes.length; i += 2) glow(c, A.eyes[i], A.eyes[i + 1], 6, TEAL, 0.9);
    c.restore();
    c.restore();
  }

  // ---- DUEL §1.3: the stare-down face close-ups ------------------------------------------------------
  // One static picture per call (the caller caches it). The figure is the RESTYLE toon figure at close range with its
  // own head key; the face is redrawn as a glare: the boss in thrall looking down (top panel), the runner looking up
  // (bottom panel). Framing: eye line at 0.62·h (down) or 0.40·h (up), pupils 0.30·h apart, face centre at 0.56·w or
  // 0.44·w, so the two faces sit offset and look across at each other.
  const CU_VIOLET = '#7B3FF2', CU_DEEP = '#2A1640', CU_ORANGE = '#FFB347';
  // fixer: each boss face has its own eye shape and mouth (the hair, skin and key already differ): ery = eye height,
  // tilt = outer corners up (almond), mouth one of grim | frown | snarl | smirk | teeth | pout, lash = an outer flick
  const CU_FACE = {
    alkaios: { ery: 3.0, tilt: 0.0, mouth: 'grim' },
    deianira: { ery: 2.9, tilt: 0.14, mouth: 'frown', lash: true },
    atalanta: { ery: 2.5, tilt: 0.2, mouth: 'snarl' },
    medea: { ery: 2.7, tilt: 0.3, mouth: 'smirk', lash: true },
    circe: { ery: 3.0, tilt: 0.22, mouth: 'smirk', lash: true },
    penthesilea: { ery: 2.6, tilt: 0.08, mouth: 'teeth' },
    ariadne: { ery: 3.3, tilt: 0.04, mouth: 'frown', lash: true },
    pandora: { ery: 3.4, tilt: -0.04, mouth: 'pout' },
    orpheus: { ery: 2.8, tilt: -0.1, mouth: 'grim' },
    // GODS §1.7: the gacha-only runners only ever glare up from the bottom panel, so `own` keeps their own mouth, tilt
    // and lashes there (instead of the shared gritted teeth); spark: a crackle in one eye, slit: gorgon pupils,
    // scar: a scar over one eye, stubble
    zeus: { ery: 2.8, tilt: 0.04, mouth: 'grim', own: 1, spark: 1 },
    poseidon: { ery: 2.8, tilt: 0.0, mouth: 'frown', own: 1 },
    hades: { ery: 2.6, tilt: 0.24, mouth: 'smirk', own: 1 },
    athena: { ery: 2.9, tilt: 0.12, mouth: 'grim', own: 1, lash: true },
    ares: { ery: 2.5, tilt: 0.1, mouth: 'snarl', own: 1, scar: 1, stubble: 1 },
    apollo: { ery: 3.0, tilt: 0.06, mouth: 'smirk', own: 1, glint: 1 },
    achilles: { ery: 2.8, tilt: 0.06, mouth: 'teeth', own: 1 },
    hermes: { ery: 2.9, tilt: 0.18, mouth: 'smirk', own: 1 },
    artemis: { ery: 2.7, tilt: 0.24, mouth: 'grim', own: 1, lash: true },
    perseus: { ery: 2.8, tilt: 0.0, mouth: 'grim', own: 1 },
    medusa: { ery: 3.1, tilt: 0.26, mouth: 'pout', own: 1, slit: 1, lash: true },
  };
  function closeupFace(c, D, o) {
    const down = o.look !== 'up', thr = !!o.thrall, glare = o.glare;
    const FV = CU_FACE[o.id] || CU_FACE.alkaios;
    const ey = -60.4, ex = 4.3;
    const skinCel = celOf(tc(D.skin));
    // the face shading inside the head disc, cut to the disc by sampling (no clip: a clip costs a mask at this scale).
    // fixer: a translucent dark-violet shade (it darkens the lit and the cel skin alike), so it reads as a shadow and
    // not as a hard grey band across the face
    const HR = 10.2, band = (top, bot, fill) => {
      const N = 24, up = [], dn = [];
      for (let i = 0; i <= N; i++) {
        const x = -HR + 2 * HR * i / N, hw = Math.sqrt(Math.max(0, HR * HR - x * x));
        const y0 = Math.max(top(x), -61 - hw), y1 = Math.min(bot(x), -61 + hw);
        if (y1 > y0) { up.push([x, y0]); dn.push([x, y1]); }
      }
      if (!up.length) return;
      c.beginPath(); c.moveTo(up[0][0], up[0][1]);
      for (const q of up) c.lineTo(q[0], q[1]);
      for (let i = dn.length - 1; i >= 0; i--) c.lineTo(dn[i][0], dn[i][1]);
      c.closePath(); c.fillStyle = fill; c.fill();
    };
    const qy = (a, b, x) => { const u = (x + 11) / 22; return (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * a; };
    if (down) {
      // a cel-shadow band from the brow over the eye sockets: dips under each eye, rises over the nose bridge
      band((x) => qy(-67.4, -65.6, x), (x) => { const ax = Math.abs(x); return ax < 1.6 ? -59.4 + ax * 0.3 : -56.8 - Math.max(0, ax - 6.8) * 0.9; }, 'rgba(42,22,64,0.26)');
    } else {
      // chin raised: the underside of the jaw catches the warm light from below
      band((x) => qy(-55.2, -50.6, x), () => -48, skinCel);
    }
    // the eyes, both at once (one path per colour: each fill or stroke has a fixed raster cost on a phone)
    const SD = [-1, 1], lw = 0.34;
    const each = (fn) => { c.beginPath(); for (const sd of SD) fn(sd, sd * ex); };
    // up (the runner glaring up at the boss): narrowed eyes, the pupils high under half-lowered lids
    const own = !down && !!FV.own;
    const ery = down ? FV.ery : own ? Math.min(2.8, FV.ery * 0.94) : 2.7, erx = 3.2;
    const tiltOf = (sd) => down ? -sd * FV.tilt : own ? -sd * (0.06 + FV.tilt * 0.6) : -sd * 0.06;
    const eyeP = (sd, x) => { c.moveTo(x + erx * Math.cos(tiltOf(sd)), ey + erx * Math.sin(tiltOf(sd))); c.ellipse(x, ey, erx, ery, tiltOf(sd), 0, TAU); };
    const ixOf = (x) => x + (down ? -0.48 : 0.48), iy = down ? ey + Math.min(1.15, ery - 1.9) : ey + 0.1;
    // lid line: down = lowered over 45% of the eye (glare, DUEL §1.3 says 40%); up = half lowered; the inner end lower in both
    const lid = down ? ey - 3.4 + 6.4 * 0.45 * glare : ey - ery + 1.9 * glare;
    if (thr) {
      // two glow rings round each teal eye, baked into the picture once (three cel steps, under the eyes so the iris
      // itself stays pure teal)
      const gx = (x) => x - 0.48, gy = iy;
      // (fixer: tighter and more saturated, so they read as a teal glow and not as grey goggles over the skin)
      each((sd, x) => { c.moveTo(gx(x) + 4.1, gy); c.arc(gx(x), gy, 4.1, 0, TAU); c.moveTo(gx(x) + 3.4, gy); c.arc(gx(x), gy, 3.4, 0, TAU, true); });
      c.fillStyle = 'rgba(92,242,214,0.16)'; c.fill();
      each((sd, x) => { c.moveTo(gx(x) + 3.4, gy); c.arc(gx(x), gy, 3.4, 0, TAU); });
      c.fillStyle = 'rgba(92,242,214,0.30)'; c.fill();
    }
    // sclera
    each(eyeP);
    c.fillStyle = thr ? CU_DEEP : '#FFFFFF'; c.fill();
    // iris and pupil: inside the eye (no clip: a clip costs a mask at close-up scale)
    each((sd, x) => { c.moveTo(ixOf(x) + 1.98, iy); c.arc(ixOf(x), iy, 1.98, 0, TAU); });
    c.fillStyle = thr ? TEAL : tc(D.eye || '#2A1A10'); c.fill();
    const pr = thr ? 0.75 : 1.05;
    if (FV.slit && !thr) each((sd, x) => { c.moveTo(ixOf(x) + pr * 0.42, iy); c.ellipse(ixOf(x), iy, pr * 0.42, pr * 1.55, 0, 0, TAU); });
    else each((sd, x) => { c.moveTo(ixOf(x) + pr, iy); c.arc(ixOf(x), iy, pr, 0, TAU); });
    c.fillStyle = thr ? '#E9FFFB' : TINK; c.fill();
    if (!thr) { each((sd, x) => { c.moveTo(ixOf(x) - 0.15, iy + 0.35); c.arc(ixOf(x) - 0.7, iy + 0.35, 0.5, 0, TAU); }); c.fillStyle = '#FFFFFF'; c.fill(); }
    // the upper lid: the part of the (tilted) eye above the slanted lid line (outer end high, inner end low), built
    // as a polygon in the eye's own frame so it never spills past the outline (no clip)
    each((sd, x) => {
      const a = tiltOf(sd), ca = Math.cos(a), sa = Math.sin(a), sl = -sd / 4, NS = 10, top = [], bot = [];
      for (let i = 0; i <= NS; i++) {
        const u = -erx + 2 * erx * i / NS, hv = ery * Math.sqrt(Math.max(0, 1 - (u * u) / (erx * erx)));
        const vl = (lid - ey + u * (sl * ca - sa)) / (ca + sl * sa);
        const v1 = Math.min(hv, vl);
        if (v1 <= -hv) continue;
        top.push([x + u * ca + hv * sa, ey + u * sa - hv * ca]);
        bot.push([x + u * ca - v1 * sa, ey + u * sa + v1 * ca]);
      }
      if (top.length < 2) return;
      c.moveTo(top[0][0], top[0][1]);
      for (let i = 1; i < top.length; i++) c.lineTo(top[i][0], top[i][1]);
      for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
      c.closePath();
    });
    c.fillStyle = skinCel; c.fill();
    c.strokeStyle = TINK; c.lineCap = 'round'; c.lineJoin = 'round';
    each(eyeP);
    c.lineWidth = lw; c.stroke();
    each((sd, x) => { c.moveTo(x + sd * 3.4, lid - 0.85); c.lineTo(x - sd * 3.4, lid + 0.85); });
    c.lineWidth = 0.75; c.stroke();
    if ((down || own) && FV.lash) { each((sd, x) => { c.moveTo(x + sd * 3.0, lid - 0.75); c.lineTo(x + sd * 4.4, lid - 1.7); }); c.lineWidth = 0.55; c.stroke(); }
    if (!down) { each((sd, x) => { c.moveTo(x - 2.4, ey + ery + 0.5); c.quadraticCurveTo(x, ey + ery + 1.1, x + 2.4, ey + ery + 0.5); }); c.lineWidth = 0.3; c.stroke(); }
    // heavy brows in a V, inner ends low (down: grit angle ×1.6; up: a hard scowl up at the boss)
    const th = 1.45;
    each((sd) => {
      const o1 = down ? [sd * 8.4, -67.6] : [sd * 8.4, -67.4], i1 = down ? [sd * 1.5, -63.2] : [sd * 1.6, -64.0];
      c.moveTo(o1[0], o1[1] - th * 0.5); c.lineTo(i1[0], i1[1] - th * 0.6); c.lineTo(i1[0], i1[1] + th * 0.6); c.lineTo(o1[0], o1[1] + th * 0.5); c.closePath();
    });
    c.fillStyle = tc(D.hair); c.fill(); c.lineWidth = lw; c.stroke();
    if (thr) {
      // two thin teal vein marks under each eye, spreading out and down from the outer corner (veins, not tears)
      each((sd, x) => {
        c.moveTo(x + sd * 1.8, ey + ery + 0.4); c.lineTo(x + sd * 3.2, ey + ery + 1.5); c.lineTo(x + sd * 3.0, ey + ery + 2.6);
        c.moveTo(x + sd * 3.2, ey + ery + 1.5); c.lineTo(x + sd * 4.6, ey + ery + 1.9);
      });
      c.strokeStyle = TEAL; c.lineWidth = 0.32; c.stroke();
    }
    // nose
    c.beginPath(); c.moveTo(0.3, -58.2); c.quadraticCurveTo(1.8, -56.6, 0.2, -55.9);
    c.strokeStyle = TINK; c.lineWidth = 0.32; c.stroke();
    if (FV.spark && !thr) {
      // Zeus: a faint crackle of lightning at the corner of one eye
      c.beginPath(); c.moveTo(ex + 2.2, ey + 2.4); c.lineTo(ex + 4.4, ey + 3.6); c.lineTo(ex + 3.5, ey + 4.0); c.lineTo(ex + 5.4, ey + 6.0); c.lineTo(ex + 2.9, ey + 4.4); c.lineTo(ex + 3.7, ey + 4.0); c.closePath();
      c.fillStyle = '#FFE36B'; c.fill(); c.lineWidth = 0.2; c.stroke();
    }
    if (FV.scar && !thr) {
      // Ares: an old scar down through the brow and cheek of his left eye
      c.beginPath(); c.moveTo(-ex - 1.4, ey - 6.4); c.lineTo(-ex + 0.8, ey + 4.6);
      for (let i = 0; i < 4; i++) { const u = 0.15 + i * 0.24, px = -ex - 1.4 + 2.2 * u, py = ey - 6.4 + 11 * u; c.moveTo(px - 0.9, py + 0.2); c.lineTo(px + 0.9, py - 0.2); }
      c.strokeStyle = '#8A3A2A'; c.lineWidth = 0.32; c.stroke(); c.strokeStyle = TINK;
    }
    if (FV.stubble && !thr) {
      c.beginPath();
      for (let i = 0; i < 26; i++) { const a = 0.18 * Math.PI + (i / 25) * 0.64 * Math.PI, rr = 7.4 + hash(i * 3.7) * 2.2; circ(c, Math.cos(a) * rr, -61 + Math.sin(a) * rr, 0.16); }
      c.fillStyle = 'rgba(42,22,24,0.55)'; c.fill();
    }
    if (FV.glint && !thr) {
      // Apollo: a sun glint in each eye
      each((sd, x) => { c.moveTo(ixOf(x) + 0.9, iy - 0.75); c.arc(ixOf(x) + 0.55, iy - 0.75, 0.35, 0, TAU); });
      c.fillStyle = '#FFF4C0'; c.fill();
    }
    if (o.shout) {
      // the shout: a wide open mouth, the top teeth showing, the tongue at the back
      c.beginPath(); c.moveTo(-4.8, -55.2); c.quadraticCurveTo(0, -56.6, 4.8, -55.2); c.quadraticCurveTo(4.4, -48.6, 0, -47.6); c.quadraticCurveTo(-4.4, -48.6, -4.8, -55.2); c.closePath();
      c.fillStyle = '#6A1424'; c.fill();
      c.beginPath(); c.ellipse(0, -49.4, 2.8, 1.4, 0, 0, TAU); c.fillStyle = '#E0586A'; c.fill();
      c.beginPath(); c.moveTo(-4.2, -55.0); c.quadraticCurveTo(0, -56.3, 4.2, -55.0); c.lineTo(3.8, -53.6); c.quadraticCurveTo(0, -54.6, -3.8, -53.6); c.closePath();
      c.fillStyle = '#FFFFFF'; c.fill();
      c.beginPath(); c.moveTo(-4.8, -55.2); c.quadraticCurveTo(0, -56.6, 4.8, -55.2); c.quadraticCurveTo(4.4, -48.6, 0, -47.6); c.quadraticCurveTo(-4.4, -48.6, -4.8, -55.2); c.closePath();
      c.strokeStyle = TINK; c.lineWidth = 0.5; c.stroke();
    } else if (down || own) {
      const m = FV.mouth;
      c.beginPath();
      if (m === 'frown') { c.moveTo(-3.4, -52.4); c.quadraticCurveTo(0, -54.6, 3.4, -52.4); }
      else if (m === 'smirk') { c.moveTo(-3.4, -53.0); c.quadraticCurveTo(0.6, -53.0, 3.6, -54.6); }
      else if (m === 'pout') { c.moveTo(-2.2, -53.4); c.quadraticCurveTo(0, -53.9, 2.2, -53.4); c.moveTo(-1.6, -52.2); c.quadraticCurveTo(0, -51.5, 1.6, -52.2); }
      else if (m === 'grim' || m === 'snarl') { c.moveTo(-3.6, -53.2); c.quadraticCurveTo(0, -53.8, 3.6, -52.9); if (m === 'grim') { c.moveTo(-1.8, -51.6); c.quadraticCurveTo(0, -51.1, 1.8, -51.6); } }
      if (m !== 'teeth') { c.lineWidth = 0.55; c.stroke(); }
      if (m === 'snarl' || m === 'teeth') {
        // bared teeth: one side (snarl) or a clenched row (teeth)
        const x0 = m === 'snarl' ? 0.4 : -3.2, x1 = 3.4;
        c.beginPath(); c.moveTo(x0, -54.3); c.quadraticCurveTo((x0 + x1) / 2, m === 'snarl' ? -55.3 : -54.7, x1, m === 'snarl' ? -54.9 : -54.3); c.lineTo(x1 - 0.3, -52.3); c.quadraticCurveTo((x0 + x1) / 2, -51.9, x0 + 0.2, -52.4); c.closePath();
        c.fillStyle = '#F4F0E6'; c.fill(); c.strokeStyle = TINK; c.lineWidth = 0.4; c.stroke();
        c.beginPath(); c.moveTo(x0 + 0.2, -53.3); c.lineTo(x1 - 0.2, -53.4);
        for (let tx = x0 + 1.1; tx < x1 - 0.4; tx += 1.2) { c.moveTo(tx, -54.4); c.lineTo(tx, -52.3); }
        c.lineWidth = 0.2; c.stroke();
      }
    } else {
      // gritted teeth, the mouth widened
      c.beginPath(); c.moveTo(-4.4, -54.6); c.quadraticCurveTo(0, -55.4, 4.4, -54.6); c.lineTo(4.0, -51.8); c.quadraticCurveTo(0, -51.2, -4.0, -51.8); c.closePath();
      c.fillStyle = '#FFFFFF'; c.fill(); c.strokeStyle = TINK; c.lineWidth = 0.42; c.stroke();
      c.beginPath(); c.moveTo(-4.2, -53.2); c.lineTo(4.2, -53.2);
      for (const tx of [-2.6, -0.9, 0.9, 2.6]) { c.moveTo(tx, -54.9); c.lineTo(tx, -51.6); }
      c.lineWidth = 0.22; c.stroke();
      // a scuff on one cheek
      c.beginPath(); c.moveTo(5.4, -57.6); c.lineTo(8.2, -56.8); c.moveTo(5.8, -56.6); c.lineTo(8.0, -55.8); c.moveTo(6.4, -55.6); c.lineTo(7.8, -55.1);
      c.strokeStyle = '#B0503A'; c.lineWidth = 0.3; c.stroke();
    }
    // rim light: violet down the right edge (thrall) or warm orange along the jaw from below, as a crescent inside the
    // head's edge (no clip)
    const rim = (a0, a1, wid, col) => {
      c.beginPath(); c.arc(0, -61, 10.45, a0, a1); c.arc(0, -61, 10.45 - wid, a1 - 0.08, a0 + 0.08, true); c.closePath();
      c.fillStyle = col; c.fill();
    };
    if (thr) rim(-1.0, 0.95, 1.1, CU_VIOLET);
    if (!down) rim(0.45 * Math.PI, 0.92 * Math.PI, 1.0, CU_ORANGE);
  }
  function closeupBg(c, w, h, cx, cy, down, thr, id, lord) {
    // PLAYTEST3 C3.5: the final boss glares out of crimson with red embers, not violet and teal
    const LK = lord && LORDS[id] ? (G.DATA && G.DATA.finalLook && G.DATA.finalLook(id)) || { panel: '#241C3E', ray: '#5A2EA6', embers: LORDS[id].eye } : null;   // WORLDS C: each world's own colours
    const base = LK ? LK.panel : lord ? '#4A0E18' : down || thr ? CU_DEEP : bannerOf(id);
    const ray = LK ? LK.ray : lord ? '#C8182E' : down || thr ? CU_VIOLET : lt(bannerOf(id), 0.3);
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    const R = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + 4;
    c.save(); c.translate(cx, cy);
    c.fillStyle = mix(base, ray, 0.6);   // opaque (pre-mixed at 60%): no blending over the panel
    c.beginPath();
    // each ray starts at r0: the centre, where all 14 converge (the costliest part to raster), is under the head
    const rr0 = h * 0.2;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU, d = TAU / 14 * 0.27, ca = Math.cos(a - d), sa = Math.sin(a - d), cb = Math.cos(a + d), sb = Math.sin(a + d);
      c.moveTo(ca * rr0, sa * rr0); c.lineTo(ca * R, sa * R); c.lineTo(cb * R, sb * R); c.lineTo(cb * rr0, sb * rr0); c.closePath();
    }
    c.fill();
    c.restore();
    // specks: teal (thrall) or orange
    if (id === 'zeus' && LK) { c.fillStyle = '#FFFFFF'; c.beginPath(); for (const sd of [-1, 1]) { const x = cx + sd * w * 0.36, q = h * 0.1; c.moveTo(x, -2); c.lineTo(x - sd * q * 1.1, h * 0.34); c.lineTo(x - sd * q * 0.2, h * 0.31); c.lineTo(x - sd * q * 1.5, h * 0.74); c.lineTo(x + sd * q * 0.5, h * 0.24); c.lineTo(x - sd * q * 0.3, h * 0.27); c.lineTo(x + sd * q * 0.8, -2); c.closePath(); } c.fill(); }   // lightning splits the panel behind him
    c.fillStyle = LK ? LK.embers : lord ? LORD_EYE : down || thr ? TEAL : '#FF9A3D';
    c.globalAlpha = lord ? 0.95 : 0.7;
    c.beginPath();
    const r0 = Math.max(1, h * 0.007);
    for (let i = 0; i < 28; i++) circ(c, hash(i * 3.1 + 1) * w, hash(i * 5.3 + 2) * h, r0 * (0.6 + hash(i * 7.7) * 0.9));
    c.fill();
    c.globalAlpha = 1;
  }
  function isFinalBoss(id) { const F = G.DATA && G.DATA.FINAL_BOSSES; return Array.isArray(F) ? F.indexOf(id) >= 0 : false; }
  function faceScaleOf(w, h) { return 0.30 * h < 0.12 * w ? Math.max(h, 0.40 * w) : h; }
  function drawFaceCloseup(ctx, id, w, h, o) {
    w = Math.max(1, num(w, 422)); h = Math.max(1, num(h, 363));
    // PLAYTEST1 §5.2: expr 'shout' (the ULTIMATE cut-in): the runner faces the camera head-on, shouting, on its banner rays
    const shout = o.expr === 'shout';
    const down = !shout && o.look !== 'up';
    // the final boss of a world is nobody's slave: his own figure and crimson panel, whatever o.thrall says
    const lord = down && (o.final || isFinalBoss(id)) && !!TOON[id + '_lord'];
    const thr = !!o.thrall && !lord;
    const glare = clamp(num(o.glare, 1), 0, 1);
    const cx = shout ? w * 0.5 : w * (down ? 0.56 : 0.44), cy = shout ? h * 0.55 : h * (down ? 0.62 : 0.40);
    // the panel clip, snapped to whole device px when the transform is a plain scale (a fractional clip edge costs an
    // anti-aliased mask under every later fill: ~5 ms on the phone profile)
    const m = ctx.getTransform ? ctx.getTransform() : null;
    if (o.clip === false) { /* o.clip false (the app icon): the figure may run past the panel */ }
    else if (m && Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6) {
      const x0 = Math.round(m.e), y0 = Math.round(m.f), x1 = Math.round(m.e + w * m.a), y1 = Math.round(m.f + h * m.d);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath(); ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); ctx.clip();
      ctx.setTransform(m);
    } else { ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); }
    if (o.bg !== false) closeupBg(ctx, w, h, cx, cy, down, thr, id, lord);
    if (lord) id = id + '_lord';
    const D = TOON[id];
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!D) {
      // unknown id: a palette-coloured face disc with the two glaring eyes
      const col = ((G.DATA && G.DATA.CARTOON && G.DATA.CARTOON.palette) || {}).stone || '#C7C1D9';
      const fh = faceScaleOf(w, h), r = 0.34 * fh;
      h = fh;
      ctx.beginPath(); circ(ctx, cx, cy + 0.06 * h, r); ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = TINK; ctx.lineWidth = Math.max(2, 0.014 * h); ctx.stroke();
      for (const sd of [-1, 1]) {
        const x = cx + sd * 0.15 * h;
        ctx.beginPath(); ell(ctx, x, cy, 0.06 * h, 0.05 * h, 0); ctx.fillStyle = thr ? CU_DEEP : '#FFFFFF'; ctx.fill(); ctx.stroke();
        ctx.beginPath(); circ(ctx, x - sd * 0.01 * h, cy + (down ? 0.015 : -0.015) * h, 0.025 * h); ctx.fillStyle = thr ? TEAL : TINK; ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - sd * 0.08 * h, cy - 0.09 * h); ctx.lineTo(x + sd * 0.04 * h, cy - (down ? 0.05 : 0.11) * h); ctx.lineWidth = Math.max(3, 0.03 * h); ctx.stroke();
      }
      return;
    }
    // pupils 0.30·h apart: the figure's pupils are 8.6 figure units apart, and renderToon scales by D.h. GODS §5: on a
    // wide, short panel (landscape full bleed) the face takes its size from the width instead, so both eyes stay big
    const S = 0.30 * faceScaleOf(w, h) / (8.6 * D.h);
    ctx.translate(cx, cy);
    ctx.scale(S, S);
    ctx.translate(0, 60.4 * D.h);
    const P = { by: 0, sx: 1, sy: 1, tilt: 0, ph: 0.25, eyes: 'open', mouth: 'grit', legs: 0, look: 0, slung: true, aura: 0, ghost: false,
      legPose: 'plant', arms: [{ side: -1, a: 0.22, e: 0.1 }, { side: 1, a: 0.22, e: 0.1 }], closeup: { look: down ? 'down' : 'up', thrall: thr, glare: shout ? 0.15 : glare, id, shout } };
    if (lord && id === 'hades_lord') { ctx.translate(0, 1.6); P.tilt = 0; }   // head lowered
    if (lord && id === 'poseidon_lord') ctx.translate(0, -1.4);
    const plk = TLWK;
    TLWK = 0.16; TV.cu = true;
    try { withToon(thr ? 't' : 'n', TOL, () => renderToon(ctx, id, 'front', P)); } finally { TLWK = plk; TV.cu = false; }
  }

  // =====================================================================================
  // GODS §4: the heart runner, the Teumessian Fox (G.ART.drawHeartRunner)
  // =====================================================================================
  // Seen from behind as it races up the road (the road camera sits behind the runner): haunches, black socks, a huge
  // bushy tail with a white tip, ears up, the glowing heart in its jaws showing either side of its head. `look` turns
  // the head back over the shoulder (the mischievous squint, the heart held in front), `hurt` flinches. A thin gold
  // outline marks it as special. Below 30 % HP the tail droops and it pants (tongue out).
  // Cache: 9 frames (run 6, look 2, hurt 1) in one bucket and one variant (fresh | tired) at a time, under the family
  // `fox` (GODS §7: ≤ 0.25 M px at phone scale, ≤ 0.08 M px at 1×). The heart, its glow and the sparkles are live.
  const FOX_C = { coat: '#E8772E', chest: '#FFF1DC', socks: '#1A1020', heart: '#FF3B5C', glow: '#FFB3C1', eyes: '#1A1020', gold: '#FFC83D', tip: '#FFF8EE' };
  const FOX_BOX = { x0: -24, y0: -66, w: 58, h: 70 };
  const FOX = { b: 0, v: '', need: 0 };
  // per run frame: body bob, squash, hind feet [x, y, sole], front paws y
  const FOX_RUN = [
    { by: 0, sy: 1, hind: [[-7.6, 2.2, 1], [7.8, 1.4, 1]], fore: -9 },     // push-off: hind legs thrown back at the camera
    { by: -1.4, sy: 1.02, hind: [[-7.4, -2, 0.6], [7.6, -3, 0.5]], fore: -7 },
    { by: -3.2, sy: 1.04, hind: [[-6.6, -8.4, 0], [6.8, -9.4, 0]], fore: -3.5 },   // airborne, legs tucked
    { by: -2.6, sy: 1.02, hind: [[-6.2, -7, 0], [6.4, -6, 0]], fore: -2 },          // front paws reaching
    { by: -1, sy: 0.98, hind: [[-6.6, -2.4, 0], [6.8, -1.2, 0]], fore: -6 },
    { by: 0.4, sy: 0.95, hind: [[-7, 0, 0], [7.2, 0, 0]], fore: -9.5 }              // landing, compressed
  ];
  function foxCols() {
    const E = G.DATA && G.DATA.ENEMIES && G.DATA.ENEMIES.teumessian_fox;
    return E && E.colors ? Object.assign({}, FOX_C, E.colors) : FOX_C;
  }
  function foxPose(anim, k, tired) {
    if (anim === 'frun') {
      // running at the camera: a bounding gallop, 6 frames
      const u = k / 6, sw = Math.sin(u * TAU);
      const P = { front: true, u, by: -Math.abs(Math.sin(u * Math.PI * 2)) * 2.6, sy: 1 + 0.03 * Math.cos(u * TAU * 2), face: true, hx: 0, tired };
      P.tail = tired ? [0, -24, 8, -22, 13, -18] : [0, -26, 7 + sw * 1.5, -38, 12 + sw * 2.5, -50];
      return P;
    }
    const R = anim === 'run' ? FOX_RUN[k] : FOX_RUN[5];
    const u = anim === 'run' ? k / 6 : 0.3;
    const sw = Math.sin(u * TAU) * 3;
    const P = { by: R.by, sy: R.sy, hind: R.hind, fore: R.fore, face: anim !== 'run', hx: anim === 'look' && k === 0 ? 3.2 : 0, hurt: anim === 'hurt', tired };
    if (anim === 'hurt') { P.sy = 0.88; P.by = 1; }
    // the tail: base, bend, tip (up and out to the right, swaying with the stride; drooping when tired)
    P.tail = tired ? [6, -22, 14 + sw * 0.3, -14, 19 + sw * 0.5, -1] : anim === 'hurt' ? [6, -23, 16, -34, 20, -50] : [6, -23, 16 + sw * 0.6, -32 + Math.cos(u * TAU) * 1.5, 20 + sw * 0.8, -48 - Math.sin(u * TAU + 1) * 2];
    return P;
  }
  // the fox as a list of parts: ['p', path, colour, toonOpts] or ['l', [x0, y0, x1, y1, ...], width, colour]
  function foxParts(P, C) {
    const L = [], by = P.by;
    const sy = (y) => y * P.sy + by;
    // front legs (furthest), then the head from behind, shoulders, haunches, hind legs, tail
    for (const sd of [-1, 1]) L.push(['l', [sd * 3.6, sy(-24), sd * 3.4, sy(-14), sd * 3.6, P.fore + by * 0.5], 3.2, C.socks]);
    const hy = sy(-42);
    const ear = (sd, hx, y0, back) => (cc) => { cc.moveTo(hx + sd * 2.2, y0 - 3); cc.quadraticCurveTo(hx + sd * (back ? 9.5 : 6.6), y0 - (back ? 9 : 13), hx + sd * (back ? 10.6 : 7.6), y0 - (back ? 10 : 15.6)); cc.quadraticCurveTo(hx + sd * 8.6, y0 - 6, hx + sd * 7.4, y0 - 1.6); cc.closePath(); };
    const earTip = (sd, hx, y0, back) => (cc) => { const tx = hx + sd * (back ? 10.6 : 7.6), ty = y0 - (back ? 10 : 15.6); cc.moveTo(tx, ty); cc.lineTo(hx + sd * (back ? 8.4 : 5.6), y0 - (back ? 8.4 : 10.6)); cc.quadraticCurveTo(hx + sd * (back ? 9.6 : 7.4), y0 - (back ? 7.6 : 9.8), hx + sd * (back ? 10 : 8.2), y0 - (back ? 7.8 : 10.4)); cc.closePath(); };
    if (!P.face) {
      for (const sd of [-1, 1]) { L.push(['p', ear(sd, 0, hy, false), C.coat, { sh: 0.8 }]); L.push(['p', earTip(sd, 0, hy, false), C.socks, { sh: 0, lw: 0 }]); }
      for (const sd of [-1, 1]) L.push(['p', (cc) => ell(cc, sd * 6.8, hy + 2.4, 3, 2.4, sd * 0.4), C.chest, { sh: 0, lw: 1.2 }]);
      L.push(['p', (cc) => ell(cc, 0, hy, 7.4, 6.6, 0), C.coat, { sh: 1.4, hl: [-2.6, hy - 3, 2.2, 1.2, -0.3] }]);
    }
    L.push(['p', (cc) => ell(cc, 0, sy(-31), 11, 8.6, 0), C.coat, { sh: 2, hl: [-4, sy(-35), 3, 1.6, -0.2] }]);
    L.push(['p', (cc) => { cc.moveTo(-12.6, sy(-20)); cc.quadraticCurveTo(-13.6, sy(-31), 0, sy(-31.6)); cc.quadraticCurveTo(13.6, sy(-31), 12.6, sy(-20)); cc.quadraticCurveTo(12, sy(-11.6), 0, sy(-11)); cc.quadraticCurveTo(-12, sy(-11.6), -12.6, sy(-20)); cc.closePath(); }, C.coat, { sh: 3, hl: [-6, sy(-25), 3, 2, 0.3] }]);
    for (const [fx, fy, sole] of P.hind) {
      const sd = fx < 0 ? -1 : 1, kx = sd * 9.6, ky = sy(-11) + (fy < -4 ? -3 : 0);
      L.push(['l', [sd * 7.4, sy(-18), kx, ky], 5.4, C.coat]);
      const mx = kx + (fx - kx) * 0.45, my = ky + (fy - 1.4 - ky) * 0.45;
      L.push(['l', [kx, ky, mx, my], 4.4, C.coat]);
      L.push(['l', [mx, my, fx, fy - 1.4], 3.4, C.socks]);
      L.push(['p', (cc) => ell(cc, fx, fy - 0.6, sole ? 2.6 : 2.4, sole ? 2.2 : 1.5, 0), C.socks, { sh: 0, lw: 1.2 }]);
      if (sole > 0.5) L.push(['p', (cc) => ell(cc, fx, fy - 0.2, 1.3, 1, 0), '#4A3A44', { sh: 0, lw: 0 }]);
    }
    // the tail: a fat brush along a curve, white at the tip
    const T = P.tail;
    const tailPath = (u0, u1) => (cc) => {
      const N = 10, Wd = [3.2, 6.6, 8.8, 10, 10.2, 9.8, 8.8, 7.2, 5.2, 2.8, 0];
      const pt = (u) => { const a = (1 - u) * (1 - u), b2 = 2 * u * (1 - u), c2 = u * u; return [a * T[0] + b2 * T[2] + c2 * T[4], a * T[1] + b2 * T[3] + c2 * T[5]]; };
      const left = [], right = [];
      for (let i = 0; i <= N; i++) {
        const u = u0 + (u1 - u0) * i / N, p = pt(u), q = pt(Math.min(1, u + 0.02)), r0 = pt(Math.max(0, u - 0.02));
        const dx = q[0] - r0[0], dy = q[1] - r0[1], dl = Math.hypot(dx, dy) || 1, nx = -dy / dl, ny = dx / dl;
        const w = Wd[Math.round(u * N)] + (u > 0.25 && u < 0.85 ? Math.sin(u * 40) * 0.5 : 0);
        left.push([p[0] + nx * w, p[1] + ny * w]); right.push([p[0] - nx * w, p[1] - ny * w]);
      }
      cc.moveTo(left[0][0], left[0][1]);
      for (let i = 1; i < left.length; i++) cc.lineTo(left[i][0], left[i][1]);
      for (let i = right.length - 1; i >= 0; i--) cc.lineTo(right[i][0], right[i][1]);
      cc.closePath();
    };
    L.push(['p', tailPath(0, 1), C.coat, { sh: 2, hl: [T[2] - 2, T[3] - 2, 1.8, 3, 0.6] }]);
    L.push(['p', tailPath(0.7, 1), C.tip, { sh: 0, lw: 1.1 }]);
    if (P.face) {
      // the head turned back over the shoulder at the camera
      const hx = P.hx, fy = sy(-43);
      for (const sd of [-1, 1]) { L.push(['p', ear(sd, hx, fy, !!P.hurt), C.coat, { sh: 0.8 }]); L.push(['p', earTip(sd, hx, fy, !!P.hurt), C.socks, { sh: 0, lw: 0 }]); }
      for (const sd of [-1, 1]) L.push(['p', (cc) => { cc.moveTo(hx + sd * 3.4, fy - 4.4); cc.lineTo(hx + sd * 6.2, fy - 11); cc.lineTo(hx + sd * 6.8, fy - 3.6); cc.closePath(); }, C.chest, { sh: 0, lw: 0 }]);
      L.push(['p', (cc) => { cc.moveTo(hx - 8.6, fy + 0.4); cc.quadraticCurveTo(hx - 9, fy - 7.6, hx, fy - 7.8); cc.quadraticCurveTo(hx + 9, fy - 7.6, hx + 8.6, fy + 0.4); cc.lineTo(hx + 10, fy + 3.4); cc.lineTo(hx + 5.6, fy + 3); cc.quadraticCurveTo(hx, fy + 8, hx - 5.6, fy + 3); cc.lineTo(hx - 10, fy + 3.4); cc.closePath(); }, C.coat, { sh: 0, hl: [hx - 3.4, fy - 5, 2.2, 1.1, -0.3] }]);
      L.push(['p', (cc) => { cc.moveTo(hx - 5.4, fy + 1.4); cc.quadraticCurveTo(hx - 3, fy - 2.4, hx, fy - 1.6); cc.quadraticCurveTo(hx + 3, fy - 2.4, hx + 5.4, fy + 1.4); cc.quadraticCurveTo(hx, fy + 7.4, hx - 5.4, fy + 1.4); cc.closePath(); }, C.chest, { sh: 0, lw: 1.1 }]);
      L.push(['p', (cc) => ell(cc, hx, fy + 0.6, 1.6, 1.2, 0), C.socks, { sh: 0, lw: 0 }]);
      L.push(['eyes', hx, fy - 3.4, !!P.hurt]);
    }
    return L;
  }
  // PLAYTEST1 §1.7: the fox running TOWARD the camera (s.view 'front' while it enters from up the road): the face and
  // white bib in front, the front legs reaching at the camera in turn, the hind legs and the brush tail behind
  function foxPartsFront(P, C) {
    const L = [], by = P.by, u = P.u;
    const sy = (y) => y * P.sy + by;
    const T = P.tail;
    // the tail behind the body, rising over the back
    L.push(['p', (cc) => { cc.moveTo(-3, sy(-26)); cc.quadraticCurveTo(T[2] - 8, T[3] - 2, T[4] - 6, T[5] - 6); cc.quadraticCurveTo(T[4] + 4, T[5] - 10, T[4] + 8, T[5] - 2); cc.quadraticCurveTo(T[2] + 8, T[3] + 6, 5, sy(-24)); cc.closePath(); }, C.coat, { sh: 2, hl: [T[4] - 2, T[5] - 4, 2, 2.4, 0.5] }]);
    L.push(['p', (cc) => { cc.moveTo(T[4] - 6, T[5] - 6); cc.quadraticCurveTo(T[4] + 4, T[5] - 10, T[4] + 8, T[5] - 2); cc.quadraticCurveTo(T[4] + 2, T[5] - 1, T[4] - 6, T[5] - 6); cc.closePath(); }, C.tip, { sh: 0, lw: 1.1 }]);
    // hind legs, far behind (short, at the haunches' sides)
    for (const sd of [-1, 1]) {
      const ph = Math.sin((u + (sd > 0 ? 0.5 : 0)) * TAU);
      L.push(['l', [sd * 8.2, sy(-20), sd * 8.8, sy(-12) - ph * 1.5, sd * 8.4, -3 - Math.max(0, ph) * 3 + by * 0.3], 3.6, C.coat]);
      L.push(['p', (cc) => ell(cc, sd * 8.4, -2.6 - Math.max(0, ph) * 3 + by * 0.3, 2.2, 1.4, 0), C.socks, { sh: 0, lw: 1.1 }]);
    }
    // the body seen from the front: round shoulders, white bib
    L.push(['p', (cc) => { cc.moveTo(-11.6, sy(-16)); cc.quadraticCurveTo(-13, sy(-32), 0, sy(-33)); cc.quadraticCurveTo(13, sy(-32), 11.6, sy(-16)); cc.quadraticCurveTo(9, sy(-9), 0, sy(-8.6)); cc.quadraticCurveTo(-9, sy(-9), -11.6, sy(-16)); cc.closePath(); }, C.coat, { sh: 2.6, hl: [-6, sy(-27), 3, 2, 0.3] }]);
    L.push(['p', (cc) => { cc.moveTo(-6, sy(-28)); cc.quadraticCurveTo(0, sy(-31), 6, sy(-28)); cc.quadraticCurveTo(7, sy(-15), 0, sy(-11)); cc.quadraticCurveTo(-7, sy(-15), -6, sy(-28)); cc.closePath(); }, C.chest, { sh: 0.8, lw: 1.1 }]);
    // front legs: the reaching paw comes at the camera (lower on the screen, bigger), the other tucks back
    for (const sd of [-1, 1]) {
      const ph = Math.sin((u + (sd > 0 ? 0 : 0.5)) * TAU), reach = Math.max(0, ph), tuck = Math.max(0, -ph);
      const fy = -0.6 + reach * 1.6 - tuck * 7 + by * 0.3, fx = sd * (4.8 + reach * 0.8);
      L.push(['l', [sd * 5.4, sy(-17), sd * 5.6, sy(-9) - tuck * 3, fx, fy - 1.6], 3.4 + reach * 0.6, C.coat]);
      L.push(['l', [sd * 5.6, sy(-9) - tuck * 3, fx, fy - 1.6], 3.2 + reach * 0.6, C.socks]);
      L.push(['p', (cc) => ell(cc, fx, fy - 0.8, 2.6 + reach * 0.6, 1.6 + reach * 0.4, 0), C.socks, { sh: 0, lw: 1.2 }]);
    }
    // the head, facing the camera
    const hx = 0, fy = sy(-41);
    for (const sd of [-1, 1]) {
      L.push(['p', (cc) => { cc.moveTo(hx + sd * 3, fy - 5); cc.quadraticCurveTo(hx + sd * 7, fy - 13, hx + sd * 8.6, fy - 16.4); cc.quadraticCurveTo(hx + sd * 9.6, fy - 8, hx + sd * 8.4, fy - 3); cc.closePath(); }, C.coat, { sh: 0.8 }]);
      L.push(['p', (cc) => { cc.moveTo(hx + sd * 8.6, fy - 16.4); cc.lineTo(hx + sd * 6.8, fy - 12); cc.quadraticCurveTo(hx + sd * 8.4, fy - 11.4, hx + sd * 9.2, fy - 12.2); cc.closePath(); }, C.socks, { sh: 0, lw: 0 }]);
      L.push(['p', (cc) => { cc.moveTo(hx + sd * 4, fy - 5.4); cc.lineTo(hx + sd * 7, fy - 11.6); cc.lineTo(hx + sd * 7.6, fy - 4.4); cc.closePath(); }, C.chest, { sh: 0, lw: 0 }]);
    }
    L.push(['p', (cc) => { cc.moveTo(hx - 8.8, fy + 0.4); cc.quadraticCurveTo(hx - 9.2, fy - 8, hx, fy - 8.2); cc.quadraticCurveTo(hx + 9.2, fy - 8, hx + 8.8, fy + 0.4); cc.lineTo(hx + 10.4, fy + 3.6); cc.lineTo(hx + 5.8, fy + 3.2); cc.quadraticCurveTo(hx, fy + 8.4, hx - 5.8, fy + 3.2); cc.lineTo(hx - 10.4, fy + 3.6); cc.closePath(); }, C.coat, { sh: 0, hl: [hx - 3.4, fy - 5, 2.2, 1.1, -0.3] }]);
    L.push(['p', (cc) => { cc.moveTo(hx - 5.6, fy + 1.4); cc.quadraticCurveTo(hx - 3, fy - 2.6, hx, fy - 1.8); cc.quadraticCurveTo(hx + 3, fy - 2.6, hx + 5.6, fy + 1.4); cc.quadraticCurveTo(hx, fy + 7.8, hx - 5.6, fy + 1.4); cc.closePath(); }, C.chest, { sh: 0, lw: 1.1 }]);
    L.push(['p', (cc) => ell(cc, hx, fy + 0.4, 1.7, 1.25, 0), C.socks, { sh: 0, lw: 0 }]);
    L.push(['eyes', hx, fy - 3.6, !!P.hurt]);
    return L;
  }
  function renderFox(c, P, C) {
    const L = P.front ? foxPartsFront(P, C) : foxParts(P, C);
    // pass 1: the gold rim (every part filled and stroked wide in gold, under the ink)
    const gw = TLW * 2 + 2.4;
    c.fillStyle = C.gold; c.strokeStyle = C.gold; c.lineJoin = 'round'; c.lineCap = 'round';
    for (const p of L) {
      if (p[0] === 'p') { c.beginPath(); p[1](c); c.lineWidth = gw; c.stroke(); }
      else if (p[0] === 'l') { const q = p[1]; c.beginPath(); c.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.lineWidth = p[2] + gw; c.stroke(); }
    }
    // pass 2: the cartoon fox
    for (const p of L) {
      if (p[0] === 'p') toon(c, p[1], p[2], p[3]);
      else if (p[0] === 'l') tLimb(c, p[1], p[2], p[3]);
      else if (p[0] === 'eyes') {
        const hx = p[1], ey = p[2], hurt = p[3];
        if (hurt) tLine(c, (cc) => { for (const sd of [-1, 1]) { const x = hx + sd * 3.4; cc.moveTo(x - sd * 1.8, ey - 1.8); cc.lineTo(x + sd * 1.2, ey); cc.lineTo(x - sd * 1.8, ey + 1.8); } }, TINK, 1.4, true);
        else {
          // the mischievous squint: narrow eyes, pupils slid to the side, heavy slanted lids
          c.beginPath(); for (const sd of [-1, 1]) ell(c, hx + sd * 3.4, ey, 2.3, 1.35, sd * 0.25); c.fillStyle = '#FFFFFF'; c.fill();
          c.beginPath(); for (const sd of [-1, 1]) circ(c, hx + sd * 3.4 + 0.8, ey + 0.2, 0.95); c.fillStyle = C.eyes; c.fill();
          tLine(c, (cc) => { for (const sd of [-1, 1]) { const x = hx + sd * 3.4; cc.moveTo(x - sd * 2.6, ey - 0.4); cc.quadraticCurveTo(x, ey - 1.9, x + sd * 2.8, ey - 1.6); } }, TINK, 1.3, true);
          tLine(c, (cc) => { for (const sd of [-1, 1]) { const x = hx + sd * 3.4; cc.moveTo(x - sd * 2.2, ey - 3.4); cc.lineTo(x + sd * 1.8, ey - 2.4); } }, TINK, 0.9, true);
        }
      }
    }
  }
  function foxSprite(anim, k, tired, b, mode) {
    const key = 'fox|' + (tired ? 't' : 'f') + '|' + anim + '|' + k + '|' + b + '|' + mode;
    return sprite(key, FOX_BOX, b, (c) => {
      const P = foxPose(anim, k, tired), C = foxCols();
      withToon(mode, TOL, () => renderFox(c, P, C));
      return { by: P.by, hx: P.hx, face: P.face };
    });
  }
  // the one live heart: art_fx's drawHeart when it is there, else a plain inked heart
  function foxHeart(ctx, x, y, size, C) {
    if (typeof ART.drawHeart === 'function') { try { ART.drawHeart(ctx, x, y, size); return; } catch (err) { /* fall back */ } }
    const s = size / 2;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 0.95, y - s * 0.95, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.95, y - s * 0.95, x + s * 1.2, y + s * 0.1, x, y + s * 0.9);
    ctx.closePath(); ctx.fillStyle = C.heart; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = Math.max(1, size * 0.07); ctx.stroke();
  }
  function foxSparkles(ctx, hx, hy, t) {
    const n0 = Math.floor(t / 0.15);
    for (let i = 0; i < 4; i++) {
      const n = n0 - i, age = t - n * 0.15;
      if (age < 0 || age > 0.6) continue;
      const a = 1 - age / 0.6, r = 2.4 * (0.4 + 0.6 * a);
      const x = hx + (hash(n * 1.7) - 0.5) * 16 - age * 10, y = hy + (hash(n * 2.9 + 3) - 0.5) * 6 + age * 26;
      ctx.globalAlpha *= a;
      ctx.beginPath(); star(ctx, x, y, r, r * 0.38, 4, 0); ctx.fillStyle = i % 2 ? '#FFFFFF' : '#FFE3EA'; ctx.fill();
      ctx.globalAlpha /= a;
    }
  }
  function drawHeartRunner(ctx, id, x, y, s) {
    s = s || {};
    const C = foxCols();
    const t = num(s.t, 0);
    let anim = s.anim === 'look' || s.anim === 'hurt' ? s.anim : 'run';
    // PLAYTEST1 §1.7: s.view 'front' = the fox coming down the road at the runner (its face and chest); 'back' (or none)
    // = from behind as it flees up the road; 'look' is the glance back over its shoulder
    if (s.view === 'front' && anim === 'run') anim = 'frun';
    const hpf = clamp(num(s.hpFrac, num(s.hp, 1)), 0, 1);
    const tired = hpf < 0.3;
    let k = 0;
    if (anim === 'run' || anim === 'frun') { k = Math.floor(t * 16) % 6; if (k < 0) k += 6; }
    else if (anim === 'look') k = num(s.animT, 1) < 0.3 ? 0 : 1;
    const sc = num(s.scale, 1);
    const ps = pxScale(ctx) * sc;
    const far = isFar(ps);
    // one bucket at a time, capped by the device class (GODS §7), kept while the need stays near it (no thrash as the
    // fox races from the camera to the far road)
    const dpr = typeof window !== 'undefined' ? (+window.devicePixelRatio || 1) : 1, cap = dpr < 1.5 ? 1.41 : 2.5;   // 9 frames: ≈ 0.23 M px | ≈ 0.07 M px
    let b = Math.min(lockedHob('fox', ps), cap);
    if (FOX.b && ps > FOX.b * 0.62 && ps < FOX.b * 1.6 && FOX.b <= cap) b = FOX.b;
    const v = (tired ? 't' : 'f') + (far ? 'F' : 'N') + (anim === 'frun' ? 'v' : '');
    if (FOX.b !== b || FOX.v !== v) {
      if (FOX.b) cacheDrop('fox|');
      FOX.b = b; FOX.v = v;
    }
    const e = foxSprite(anim, k, tired, b, far ? 'f' : 'n');
    const X = e.extra || { by: 0, hx: 0, face: false };
    const alpha = clamp(num(s.alpha, 1), 0, 1);
    if (alpha <= 0.005) return;
    const lean = clamp(num(s.lean, 0), -1, 1);
    ctx.save();
    ctx.translate(x, y);
    if (lean) ctx.rotate(lean * 0.12);
    ctx.scale(sc, sc);
    ctx.globalAlpha *= alpha;
    const pulse = 1 + 0.12 * (0.5 - 0.5 * Math.cos(t * 2 * TAU));
    const hx = X.hx || 0, hy = X.face ? -33 + X.by : -34 + X.by;
    const hs = (X.face ? 13.5 : 14) * pulse;
    // FIX round: it reads as fast and special at a distance: kicked-up dust while it runs, a gold halo ring on the ground and a
    // bigger heart glow (flat shapes, no gradients beyond the cached glow sprite)
    if (anim === 'run' || anim === 'frun') {
      for (let i = 0; i < 4; i++) {
        const ph = ((t * 3.2 + i * 0.25) % 1 + 1) % 1, sd = i % 2 ? 1 : -1;
        ctx.globalAlpha = alpha * 0.55 * (1 - ph);
        ctx.fillStyle = '#E9DCC0';
        ctx.beginPath(); ctx.arc(sd * (5 + ph * 10), 1 - ph * 7, 3 + ph * 7, 0, TAU); ctx.fill();
      }
      ctx.globalAlpha = alpha;
    }
    ctx.beginPath(); ell(ctx, 0, 0, 30 * pulse, 9 * pulse, 0);
    ctx.lineWidth = 3; ctx.strokeStyle = C.gold || '#FFC83D'; ctx.globalAlpha = alpha * 0.85; ctx.stroke(); ctx.globalAlpha = alpha;
    if (!X.face) glow(ctx, hx, hy, 26 * pulse, C.glow, 0.9);
    blit(ctx, e, 0, 0, 1);
    const fl = clamp(num(s.flash, 0), 0, 1);
    if (fl > 0.01) blitFlash(ctx, e, 0, 0, 1, fl);
    if (!X.face) foxHeart(ctx, hx, hy, hs, C);
    if (X.face) {
      glow(ctx, hx, hy, 15 * pulse, C.glow, 0.5);
      foxHeart(ctx, hx, hy, hs, C);
      if (tired) {
        // panting: the tongue lolls out beside the heart
        const tw = Math.sin(t * 18) * 0.6;
        ctx.beginPath(); ell(ctx, hx + 7, hy + 2.6 + tw, 1.8, 3, -0.4); ctx.fillStyle = '#FF7A8A'; ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 1; ctx.stroke();
      }
    }
    if (!far) foxSparkles(ctx, hx, hy, t);
    // its health: a slim bar over the ears once it has been hit
    if (hpf < 0.995 && hpf > 0) {
      const bw = 34, bx = -bw / 2 + 2, byy = -66 + X.by;
      ctx.fillStyle = 'rgba(26,16,32,0.7)'; ctx.fillRect(bx - 1, byy - 1, bw + 2, 5);
      ctx.fillStyle = C.heart; ctx.fillRect(bx, byy, bw * hpf, 3);
    }
    ctx.restore();
  }
  // ---- dispatch -----------------------------------------------------------------------------------
  const hasView = (s) => !!(s && (s.view === 'back' || s.view === 'front'));

  // =====================================================================================
  // 13b. PLAYTEST2 §3.4-3.5: the summon reveal model, a front-view figure playing its signature attack in a loop
  // =====================================================================================
  // The loop (G.DATA.REVEAL): the steps (stepSec each, gapSec between), then the victory pose, breathing, until loopSec, then a
  // short ease into the first wind-up. (The spec's run at the loop's end is left out on purpose: 16 run frames at this size
  // are 5 M px, over the 3 M px budget, for 0.4 s of picture.) Every effect is flat, inked shapes in body units around the
  // pose's own weapon hand, so it always starts at the weapon.
  const RV_DEF = { loopSec: 2.2, stepSec: 0.32, gapSec: 0.12, victorySec: 0.5, runners: {} };
  const RVK = { b: 5.66 };   // the largest px bucket of a reveal sprite
  function rvData() { return (G.DATA && G.DATA.REVEAL) || RV_DEF; }
  function rvRunner(id) { const R = rvData().runners; return (R && R[id]) || { style: 'strike', steps: [1, 2, 4], fx: ['club_arc', 'embers'] }; }
  function rvBucket(px) { return Math.min(RVK.b, hob(px)); }
  // the frames a runner's reveal uses: [anim, k] (at most 8, plus victory)
  function rvFrames(id) {
    const R = rvRunner(id), out = [];
    if (R.style === 'cast') out.push(['cast', 0], ['cast', 1]);
    else for (const st of R.steps) { const k = (clamp(st, 1, 4) - 1) * 2; if (!out.some((q) => q[1] === k)) out.push(['strike', k], ['strike', k + 1]); }
    out.push(['pose', 1]);
    return out;
  }
  // the moment of the loop: {anim, k, step (index), n, last, u: 0..1 since the release (−1 in a wind-up), w: wind-up 0..1}
  const RVT = { anim: '', k: 0, i: 0, n: 1, last: false, u: -1, w: 0, vic: -1 };
  function rvAt(id, t, still) {
    const C = rvData(), R = rvRunner(id), cast = R.style === 'cast', S = R.steps, o = RVT;
    const st = num(C.stepSec, 0.32), cyc = st + num(C.gapSec, 0.12), loop = Math.max(num(C.loopSec, 2.2), S.length * cyc + 0.45);
    // a cast lists its two frames twice: 1, 2, 1, 2 = two casts of two steps each
    const n = cast ? Math.max(1, Math.floor(S.length / 2)) : S.length, dur = cast ? cyc * 2 : cyc;
    o.n = n; o.vic = -1; o.w = 0; o.u = -1;
    if (still) { o.i = n - 1; o.last = true; o.anim = cast ? 'cast' : 'strike'; o.k = cast ? 1 : (S[n - 1] - 1) * 2 + 1; o.u = 0.35; return o; }
    t = Math.max(0, t) % loop;
    const i = Math.floor(t / dur);
    if (i >= n) { o.i = n; o.last = false; o.anim = 'pose'; o.k = 1; o.vic = t - n * dur; o.loopLeft = loop - t; return o; }
    const x = (t - i * dur) / dur, rel = cast ? 0.42 : 0.3;
    o.i = i; o.last = i === n - 1; o.anim = cast ? 'cast' : 'strike';
    const f = x < rel ? 0 : 1;
    o.k = cast ? f : (S[i] - 1) * 2 + f;
    if (f) o.u = (x - rel) / (1 - rel); else o.w = x / rel;
    return o;
  }
  // ---- effect pieces (body units; ctx is at the feet) ----
  function rvFill(c, col, a, ink0) { const ga = c.globalAlpha; c.globalAlpha = ga * clamp(a, 0, 1); c.fillStyle = col; c.fill(); if (ink0) { c.strokeStyle = TINK; c.lineWidth = ink0; c.lineJoin = 'round'; c.stroke(); } c.globalAlpha = ga; }
  function rvLine(c, col, w, a) { const ga = c.globalAlpha; c.globalAlpha = ga * clamp(a, 0, 1); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = TINK; c.lineWidth = w + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.globalAlpha = ga; }
  function rvStar(c, x, y, r, col, a, rot) { c.beginPath(); star(c, x, y, r, r * 0.38, 4, rot || 0); rvFill(c, col, a, 1.4); }
  // a tapering crescent swept from a0 to a1 round (x, y); u 0..1 sweeps, then fades
  function rvSweep(c, x, y, r, a0, a1, wd, u, col, core, sq) {
    const head = ease(clamp(u / 0.45, 0, 1)), tail = ease(clamp((u - 0.35) / 0.65, 0, 1)), A0 = lerp(a0, a1, tail), A1 = lerp(a0, a1, head);
    if (Math.abs(A1 - A0) < 0.05) return;
    const N = 14, al = 1 - seg(u, 0.7, 1);
    for (let pass = 0; pass < 2; pass++) {
      const W = wd * (pass ? 0.45 : 1), rr = r + (pass ? wd * 0.12 : 0);
      c.beginPath();
      for (let i = 0; i <= N; i++) { const q = i / N, a = lerp(A0, A1, q), w = W * Math.sin(Math.min(1, q * 1.12) * Math.PI * 0.55) * 0.5; const X = x + Math.cos(a) * (rr + w), Y = y + Math.sin(a) * (rr + w) * sq; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
      for (let i = N; i >= 0; i--) { const q = i / N, a = lerp(A0, A1, q), w = W * Math.sin(Math.min(1, q * 1.12) * Math.PI * 0.55) * 0.5; c.lineTo(x + Math.cos(a) * (rr - w), y + Math.sin(a) * (rr - w) * sq); }
      c.closePath(); rvFill(c, pass ? core : col, al, pass ? 0 : 1.8);
    }
  }
  function rvSweepStep(c, e, r, wd, col, core) {   // the arc follows the strike: 1 down across, 2 back across, 4 overhead
    const u = e.u; if (u < 0) return;
    if (e.step === 4) rvSweep(c, e.sd * 4, -44, r, -Math.PI * 0.5 - e.sd * 1.0, -Math.PI * 0.5 - e.sd * (Math.PI + 0.55), wd * 1.15, u, col, core, 0.95);
    else if (e.step === 2) rvSweep(c, 0, -40, r, e.sd > 0 ? Math.PI - 0.2 : 0.2, e.sd > 0 ? -0.35 : Math.PI + 0.35, wd, u, col, core, 0.62);
    else rvSweep(c, 0, -42, r, e.sd > 0 ? -0.9 : Math.PI + 0.9, e.sd > 0 ? Math.PI - 0.5 : 0.5, wd, u, col, core, 0.72);
  }
  function rvThrust(c, e, len, col, core) {   // speed lines along the weapon and a flash at the tip
    const u = e.u; if (u < 0) return;
    const p = ease(clamp(u / 0.4, 0, 1)), al = 1 - seg(u, 0.5, 1), ca = Math.cos(e.ang), sa = Math.sin(e.ang);
    for (const o of [-7, 0, 7]) { const L = len * (o ? 0.7 : 1); c.beginPath(); c.moveTo(e.hx - sa * o + ca * L * p * 0.35, e.hy + ca * o + sa * L * p * 0.35); c.lineTo(e.hx - sa * o + ca * L * p, e.hy + ca * o + sa * L * p); rvLine(c, o ? col : core, o ? 1.6 : 2.6, al); }
    rvStar(c, e.hx + ca * (len * p + 5), e.hy + sa * (len * p + 5), 11 * (1 - u * 0.5), core, al, u);
  }
  function rvDots(c, e, n, col, r, rise, sprd, x0, y0) {
    for (let i = 0; i < n; i++) { const p = fract(e.t * 0.9 + i / n + hash(i) * 0.3), a = hash(i * 3 + 1) * TAU; c.beginPath(); circ(c, x0 + Math.cos(a) * sprd * (0.3 + p), y0 + Math.sin(a) * sprd * 0.4 - rise * p, r * (1.1 - p * 0.7)); rvFill(c, col, Math.sin(p * Math.PI), r > 1.7 ? 1 : 0); }
  }
  function rvShot(c, kind, x, y, a, k, al) {   // one of the runner's real projectiles
    if (al <= 0.01 || typeof ART.drawProjectile !== 'function') return;
    c.save(); c.translate(x, y); c.scale(k, k); c.globalAlpha *= al;
    ART.drawProjectile(c, kind, 0, 0, a, { t: 0.3, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 8, scale: 1, still: true });
    c.restore();
  }
  function rvFan(c, e, kind, k) {   // three shots out to the weapon side, high to low
    if (e.u < 0) return;
    const p = e.u, base = e.sd > 0 ? 0 : Math.PI;
    for (let i = -1; i <= 1; i++) { const a = base + e.sd * i * 0.42 - e.sd * 0.16, d = 14 + 62 * ease(clamp(p * 1.25, 0, 1)); rvShot(c, kind, e.hx + Math.cos(a) * d, e.hy + Math.sin(a) * d, a, k, 1 - seg(p, 0.65, 1)); }
  }
  // layer 0 = behind the figure, 1 = in front
  const RVFX = {
    club_arc: (c, e, L) => { if (L) rvSweepStep(c, e, 42, 17, '#F0B044', '#FFF2C0'); },
    ground_crack: (c, e, L) => {
      if (L || e.step !== 4 || e.u < 0.12) return;
      const u = (e.u - 0.12) / 0.88, al = 1 - seg(u, 0.6, 1), p = ease(clamp(u * 3, 0, 1));
      c.beginPath(); ell(c, 0, 2, 22 + 40 * p, 5 + 7 * p, 0); rvLine(c, '#F6DDA0', 2.4, al);
      c.beginPath();
      for (const q of [[-1, 0.1], [-0.6, 0.9], [0.55, 1], [1, 0.15]]) { let x = q[0] * 10, y = 2 + q[1] * 3; c.moveTo(x, y); for (let i = 1; i <= 3; i++) { x += q[0] * 13 * p; y += (q[1] * 5 + (i % 2 ? -2.4 : 2.4)) * p; c.lineTo(x, y); } }
      c.strokeStyle = TINK; c.lineWidth = 2.4; const ga = c.globalAlpha; c.globalAlpha = ga * al; c.stroke(); c.globalAlpha = ga;
      for (let i = 0; i < 6; i++) { const a = -0.3 - i * 0.5, d = 20 + 34 * p; c.beginPath(); circ(c, Math.cos(a) * d, 2 + Math.sin(a) * d * 0.55, 3.4 * (1 - u * 0.7)); rvFill(c, '#CFA871', al, 1.2); }
    },
    robe_unfurl: (c, e, L) => {
      if (!L || e.u < 0) return;
      const p = ease(clamp(e.u * 2, 0, 1)), al = 1 - seg(e.u, 0.72, 1), s = e.sd, w = 46 * p, f = Math.sin(e.t * 9) * 3;
      c.beginPath(); c.moveTo(e.hx - s * 3, e.hy - 5); c.bezierCurveTo(e.hx + s * w * 0.4, e.hy - 16 - f, e.hx + s * w * 0.7, e.hy - 2 + f, e.hx + s * w, e.hy - 12);
      c.lineTo(e.hx + s * (w + 3), e.hy + 24 * p + f); c.bezierCurveTo(e.hx + s * w * 0.7, e.hy + 33 * p, e.hx + s * w * 0.4, e.hy + 17 * p - f, e.hx - s * 2, e.hy + 28 * p); c.closePath(); rvFill(c, '#A45CF0', al, 2.2);
      c.beginPath(); c.moveTo(e.hx + s * (w + 1), e.hy + 19 * p + f); c.bezierCurveTo(e.hx + s * w * 0.7, e.hy + 28 * p, e.hx + s * w * 0.4, e.hy + 12 * p - f, e.hx - s, e.hy + 23 * p); const ga = c.globalAlpha; c.globalAlpha = ga * al; c.strokeStyle = '#FFD23F'; c.lineWidth = 2.6; c.stroke(); c.globalAlpha = ga;
    },
    poison_motes: (c, e, L) => { if (L && e.u >= 0) rvDots(c, e, 7, '#8CE63C', 2.6, 26, 24, e.hx + e.sd * 20, e.hy + 14); },
    bow_draw: (c, e, L) => { if (!L || e.w <= 0) return; const p = e.w; c.beginPath(); ell(c, e.hx, e.hy, 20 - 12 * p, 20 - 12 * p, 0); rvLine(c, '#FFE08A', 1.6, p); },
    arrow_fan: (c, e, L) => { if (L) rvFan(c, e, 'calydonian_bow', 1.1); },
    purple_flame: (c, e, L) => {
      if (!L) return;
      const s = e.u < 0 ? 0.5 + 0.6 * e.w : 1.4 * (1 - seg(e.u, 0.5, 1)), f = Math.sin(e.t * 22) * 1.6; if (s < 0.05) return;
      for (const q of [['#A63CF0', 1, 1.8], ['#E7B0FF', 0.52, 0]]) { const k = s * q[1], x = e.hx, y = e.hy - 2; c.beginPath(); c.moveTo(x - 8 * k, y); c.quadraticCurveTo(x - 9 * k, y - 12 * k, x + f * k, y - 25 * k); c.quadraticCurveTo(x + 2 * k, y - 14 * k, x + 6 * k, y - 17 * k); c.quadraticCurveTo(x + 11 * k, y - 6 * k, x + 7 * k, y); c.quadraticCurveTo(x, y + 5 * k, x - 8 * k, y); c.closePath(); rvFill(c, q[0], 1, q[2]); }
    },
    tooth_sparks: (c, e, L) => { if (!L || e.u < 0) return; const p = ease(clamp(e.u * 1.3, 0, 1)); for (let i = 0; i < 5; i++) { const a = (e.sd > 0 ? 0 : Math.PI) + (i - 2) * 0.4, d = 12 + 46 * p, x = e.hx + Math.cos(a) * d, y = e.hy + Math.sin(a) * d + 20 * p * p; c.beginPath(); c.moveTo(x - 3, y - 3); c.quadraticCurveTo(x, y - 5, x + 3, y - 3); c.lineTo(x, y + 6); c.closePath(); rvFill(c, i % 2 ? '#FFF2D8' : '#FFB05A', 1 - seg(e.u, 0.6, 1), 1.2); } },
    wand_spiral: (c, e, L) => {
      if (!L || e.u < 0) return;
      const p = ease(clamp(e.u * 1.6, 0, 1)); c.beginPath();
      for (let i = 0; i <= 30; i++) { const q = i / 30 * p, a = q * 11 + e.t * 3, r = 2 + q * 17, X = e.hx + e.sd * (6 + q * 34) + Math.cos(a) * r * 0.8, Y = e.hy - 8 + Math.sin(a) * r; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); }
      rvLine(c, '#5CF2D6', 2.4, 1 - seg(e.u, 0.6, 1));
      rvStar(c, e.hx + e.sd * 8, e.hy - 12, 6, '#E8FFFA', 1 - e.u, e.t * 4);
    },
    pig_puff: (c, e, L) => {
      if (!L || !e.last || e.u < 0.3) return;
      const u = (e.u - 0.3) / 0.7, x = e.hx + e.sd * 40, y = -20 - Math.sin(Math.min(1, u * 1.4) * Math.PI) * 12, k = ease(clamp(u * 4, 0, 1));
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6, d = 8 + 13 * u; c.beginPath(); circ(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 6 * (1 - u)); rvFill(c, '#FFFFFF', 1 - u, 1); }
      const P = (X, Y, rx, ry, col, lw) => { c.beginPath(); ell(c, x + X * k, y + Y * k, rx * k, ry * k, 0); rvFill(c, col, 1, lw); };
      P(-6, -8, 3.4, 4.4, '#F08AA8', 1.4); P(6, -8, 3.4, 4.4, '#F08AA8', 1.4); P(0, 0, 10.5, 9.5, '#FFB0C4', 1.8); P(0, 2.4, 4.8, 3.4, '#F08AA8', 1.2); P(-1.7, 2.4, 0.8, 1.2, TINK, 0); P(1.7, 2.4, 0.8, 1.2, TINK, 0); P(-4.6, -2.6, 1.3, 1.7, TINK, 0); P(4.6, -2.6, 1.3, 1.7, TINK, 0);
    },
    axe_arcs: (c, e, L) => { if (L) { rvSweepStep(c, e, 40, 13, '#7FC0FF', '#FFFFFF'); if (e.step !== 4 && e.u >= 0) rvSweep(c, 0, -34, 28, e.sd > 0 ? Math.PI + 0.7 : -0.7, e.sd > 0 ? 0.6 : Math.PI - 0.6, 9, clamp(e.u * 1.1 - 0.1, 0, 1), '#3E8EE0', '#CDE8FF', 0.72); } },
    spin_ring: (c, e, L) => {
      if (e.step !== 4 || e.u < 0) return;
      const p = ease(clamp(e.u * 2.4, 0, 1)), al = 1 - seg(e.u, 0.6, 1), r = 30 + 22 * p;
      c.beginPath(); c.ellipse(0, -34, r, r * 0.28, 0, L ? 0 : Math.PI, L ? Math.PI : TAU); rvLine(c, '#CDE8FF', 4.6, al);
      c.beginPath(); c.ellipse(0, -28, r * 0.8, r * 0.22, 0, L ? 0.3 : Math.PI + 0.3, L ? Math.PI - 0.5 : TAU - 0.4); rvLine(c, '#7FC0FF', 2.6, al);
    },
    thread_whip: (c, e, L) => {
      if (!L || e.u < 0) return;
      const p = ease(clamp(e.u * 2, 0, 1)), s = e.step === 4 ? -e.sd : e.sd, al = 1 - seg(e.u, 0.7, 1); c.beginPath(); c.moveTo(e.hx, e.hy);
      for (let i = 1; i <= 20; i++) { const q = i / 20; c.lineTo(e.hx + s * q * 64 * p, e.hy - Math.sin(q * 8 - e.u * 9) * 11 * q * (1.2 - e.u) - q * 10); }
      rvLine(c, '#F0303E', 2.4, al);
    },
    thread_snap: (c, e, L) => { if (!L || e.u < 0.25) return; const s = e.step === 4 ? -e.sd : e.sd, u = (e.u - 0.25) / 0.75; rvStar(c, e.hx + s * 64, e.hy - 12, 13 * (1 - u * 0.6), '#FFE07A', 1 - u, u * 2); rvStar(c, e.hx + s * 64, e.hy - 12, 6 * (1 - u), '#FFFFFF', 1 - u, u * 2 + 0.7); },
    lid_lift: (c, e, L) => {
      if (!L || e.u < 0) return;
      const u = e.u, y = e.hy - 8 - Math.sin(Math.min(1, u * 1.15) * Math.PI) * 24;
      c.beginPath(); c.moveTo(e.hx - 5, e.hy - 6); c.lineTo(e.hx - 13, e.hy - 34); c.lineTo(e.hx + 13, e.hy - 34); c.lineTo(e.hx + 5, e.hy - 6); c.closePath(); rvFill(c, '#FFF0A8', 0.75 * (1 - seg(u, 0.5, 1)), 0);
      c.save(); c.translate(e.hx + e.sd * 6 * u, y); c.rotate(e.sd * u * 2.4); c.beginPath(); c.rect(-7, -2, 14, 4); rvFill(c, '#E0A060', 1, 1.6); c.beginPath(); circ(c, 0, -3.6, 2.2); rvFill(c, '#FFD23F', 1, 1.2); c.restore();
    },
    wisps: (c, e, L) => {
      if (!L || e.u < 0) return;
      ['#B06BFF', '#FF7AB8', '#7CE8FF'].forEach((col, i) => { const p = clamp(e.u * 1.25 - i * 0.12, 0, 1); if (p <= 0) return; const a = -Math.PI / 2 + (i - 1) * 0.85 + Math.sin(e.t * 6 + i) * 0.15, d = 14 + 44 * ease(p), x = e.hx + Math.cos(a) * d, y = e.hy - 6 + Math.sin(a) * d, al = 1 - seg(e.u, 0.75, 1);
        c.beginPath(); c.moveTo(x - 6, y); c.quadraticCurveTo(x - 6, y - 8, x, y - 8); c.quadraticCurveTo(x + 6, y - 8, x + 6, y); c.quadraticCurveTo(x + 4, y + 9, x - Math.cos(a) * 9, y + 12); c.quadraticCurveTo(x - 5, y + 8, x - 6, y); c.closePath(); rvFill(c, col, al, 1.6);
        c.beginPath(); circ(c, x - 2.2, y - 2, 1.2); circ(c, x + 2.2, y - 2, 1.2); rvFill(c, TINK, al, 0); });
    },
    lyre_rings: (c, e, L) => { if (L || e.u < 0) return; for (let i = 0; i < 3; i++) { const p = clamp(e.u * 1.4 - i * 0.16, 0, 1); if (p > 0) { c.beginPath(); circ(c, e.hx, e.hy - 6, 10 + 44 * ease(p)); rvLine(c, i % 2 ? '#7CC4F4' : '#FFD66B', 2.4, 1 - p); } } },
    notes: (c, e, L) => { if (!L || e.u < 0) return; for (let i = 0; i < 4; i++) { const p = clamp(e.u * 1.2 - i * 0.08, 0, 1), s = i % 2 ? -1 : 1, ga = c.globalAlpha; c.globalAlpha = ga * Math.sin(p * Math.PI); noteGlyph(c, e.hx + s * (10 + 34 * p), e.hy - 14 - (14 + i * 7) * p, 4.6, TINK, i % 2); noteGlyph(c, e.hx + s * (10 + 34 * p), e.hy - 14.6 - (14 + i * 7) * p, 3.7, i % 2 ? '#FFFFFF' : '#FFD66B', i % 2); c.globalAlpha = ga; } },
    caduceus_bolt: (c, e, L) => { if (!L || e.u < 0) return; const p = ease(clamp(e.u * 1.4, 0, 1)), a = e.sd > 0 ? -0.25 : Math.PI + 0.25; rvShot(c, 'caduceus_bolt', e.hx + Math.cos(a) * (14 + 54 * p), e.hy + Math.sin(a) * (14 + 54 * p), a, 1.35, 1 - seg(e.u, 0.65, 1)); rvStar(c, e.hx, e.hy - 10, 11 * (1 - e.u), '#FFE07A', 1 - e.u, e.u * 3); },
    wing_feathers: (c, e, L) => { if (L || e.u < 0) return; for (let i = 0; i < 6; i++) { const p = clamp(e.u * 1.1 - (i % 3) * 0.07, 0, 1), s = i % 2 ? 1 : -1; c.save(); c.translate(s * (14 + 30 * p + i * 2), -6 - 26 * p * (1 + i * 0.12)); c.rotate(s * (0.7 + p * 2.4)); c.beginPath(); ell(c, 0, 0, 2.7, 7.4, 0); rvFill(c, '#FFFFFF', 1 - seg(p, 0.7, 1), 1.3); c.restore(); } },
    silver_fan: (c, e, L) => { if (L) rvFan(c, e, 'silver_arrows', 1.15); },
    moon_glint: (c, e, L) => { if (L) return; const a = e.u < 0 ? e.w * 0.8 : 1 - seg(e.u, 0.6, 1); c.beginPath(); c.arc(0, -70, 34, -2.2, 2.2, true); c.arc(-11, -70, 29, 1.75, -1.75, false); c.closePath(); rvFill(c, '#E4EDFF', a * 0.95, 2); if (e.u >= 0) rvStar(c, 22, -96, 9 * (1 - e.u * 0.5), '#FFFFFF', a, e.t * 2); },
    harpe_crescent: (c, e, L) => { if (L) rvSweepStep(c, e, 41, 14, '#DDE6EE', '#FFFFFF'); },
    shield_flash: (c, e, L) => { if (!L || e.step !== 4 || e.u < 0.1) return; const u = (e.u - 0.1) / 0.9, x = e.ox, y = e.oy; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; c.beginPath(); c.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); c.lineTo(x + Math.cos(a) * (18 + 16 * u), y + Math.sin(a) * (18 + 16 * u)); rvLine(c, '#FFF6C8', 2, 1 - u); } rvStar(c, x, y, 15 * (1 - u * 0.4), '#FFFFFF', 1 - u, 0.4 + u); },
    venom_spit: (c, e, L) => { if (!L || e.u < 0) return; const p = ease(clamp(e.u * 1.3, 0, 1)); for (let i = -1; i <= 1; i++) { const a = (e.sd > 0 ? 0 : Math.PI) + i * 0.36, d = 10 + 58 * p; rvShot(c, 'serpent_spit', e.hx + Math.cos(a) * d, e.hy + Math.sin(a) * d + 12 * p * p, a, 1.4, 1 - seg(e.u, 0.65, 1)); } },
    hiss_lines: (c, e, L) => { if (L || e.u < 0) return; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5, p = clamp(e.u * 1.5, 0, 1); c.beginPath(); for (let j = 0; j <= 8; j++) { const d = 26 + (6 + 20 * p) * j / 8, w = Math.sin(j * 1.6 + e.t * 20) * 2.4, X = Math.cos(a) * d - Math.sin(a) * w, Y = -66 + Math.sin(a) * d + Math.cos(a) * w; if (j) c.lineTo(X, Y); else c.moveTo(X, Y); } rvLine(c, '#B8F05A', 1.9, 1 - seg(e.u, 0.6, 1)); } },
    spear_lines: (c, e, L) => { if (L) rvThrust(c, e, 40, '#FFE6A0', '#FFFFFF'); },
    owl_flash: (c, e, L) => {
      if (L || e.step !== 4 || e.u < 0) return;
      const u = e.u, al = 1 - seg(u, 0.65, 1), k = 0.9 + 0.35 * ease(clamp(u * 3, 0, 1)), y = -92;
      c.save(); c.translate(0, y); c.scale(k, k);
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { c.save(); c.rotate(s * (0.62 + i * 0.27)); c.translate(0, -(40 - i * 3.4)); c.beginPath(); ell(c, 0, 0, 6.2, 17 - i * 1.4, 0); rvFill(c, i % 2 ? '#E3C98A' : '#F3E3B0', al, 1.8); c.restore(); }
      c.beginPath(); c.moveTo(-14, -20); c.lineTo(-8, -14); c.quadraticCurveTo(0, -17, 8, -14); c.lineTo(14, -20); c.quadraticCurveTo(18, 6, 0, 12); c.quadraticCurveTo(-18, 6, -14, -20); c.closePath(); rvFill(c, '#FFF4D0', al, 2);
      for (const s of [-1, 1]) { c.beginPath(); circ(c, s * 6, -6, 4.6); rvFill(c, '#FFC83D', al, 1.4); c.beginPath(); circ(c, s * 6, -6, 2); rvFill(c, TINK, al, 0); }
      c.beginPath(); c.moveTo(-2, -2); c.lineTo(2, -2); c.lineTo(0, 3); c.closePath(); rvFill(c, '#E8903A', al, 1); c.restore();
    },
    sword_arcs: (c, e, L) => { if (L) rvSweepStep(c, e, 42, 16, '#FF5A3A', '#FFE0B0'); },
    embers: (c, e, L) => { if (L && e.u >= 0) rvDots(c, e, 8, '#FF9A3A', 2.2, 44, 36, 0, -20); },
    sun_arrows: (c, e, L) => { if (L) rvFan(c, e, 'sun_arrows', 1.15); },
    gold_rays: (c, e, L) => { if (L) return; const a = e.u < 0 ? e.w * 0.7 : 1 - seg(e.u, 0.6, 1); c.beginPath(); for (let i = 0; i < 12; i++) { const q = i * TAU / 12 + e.t * 0.6, r1 = 30, r2 = i % 2 ? 46 : 56; c.moveTo(Math.cos(q - 0.1) * r1, -58 + Math.sin(q - 0.1) * r1); c.lineTo(Math.cos(q) * r2, -58 + Math.sin(q) * r2); c.lineTo(Math.cos(q + 0.1) * r1, -58 + Math.sin(q + 0.1) * r1); c.closePath(); } rvFill(c, '#FFD23F', a, 1.4); },
    long_thrust: (c, e, L) => { if (L && e.step === 4) rvThrust(c, e, 58, '#8CC4FF', '#FFFFFF'); },
    bident_sweep: (c, e, L) => { if (L) rvSweepStep(c, e, 44, 15, '#4A7CFF', '#CFE4FF'); },
    soul_wisps: (c, e, L) => { if (e.u < 0) return; for (let i = 0; i < 4; i++) { if ((i % 2) !== L) continue; const a = e.t * 3 + i * TAU / 4, x = Math.cos(a) * 42, y = -34 - i * 9 + Math.sin(a) * 9; c.beginPath(); c.moveTo(x - 4.6, y + 1); c.quadraticCurveTo(x - 4, y - 7, x + Math.sin(e.t * 9 + i) * 2.4, y - 13); c.quadraticCurveTo(x + 5, y - 6, x + 4.6, y + 1); c.quadraticCurveTo(x, y + 6, x - 4.6, y + 1); c.closePath(); rvFill(c, '#6FB4FF', 1 - seg(e.u, 0.7, 1), 1.5); } },
    trident_jab: (c, e, L) => { if (L && e.step !== 4) rvThrust(c, e, 44, '#7CE0F0', '#FFFFFF'); },
    water_arc: (c, e, L) => {
      if (!L || e.u < 0) return;
      rvSweep(c, 0, -38, 46, e.sd > 0 ? -1.2 : Math.PI + 1.2, e.sd > 0 ? Math.PI - 0.3 : 0.3, e.step === 4 ? 21 : 13, e.u, '#2E9CE8', '#BFF0FF', 0.7);
      for (let i = 0; i < 6; i++) { const p = clamp(e.u * 1.2, 0, 1), a = -Math.PI * (0.1 + i * 0.16), d = 34 + 26 * p; c.beginPath(); circ(c, Math.cos(a) * d, -38 + Math.sin(a) * d * 0.8 + 22 * p * p, 3.2 * (1 - p * 0.6)); rvFill(c, '#E8FBFF', 1 - p, 1.2); }
    },
    bolt_down: (c, e, L) => {
      if (!L || e.u < 0) return;
      const al = 1 - seg(e.u, 0.45, 0.95), top = -128, x1 = e.hx, y1 = e.hy - 4, flick = Math.floor(e.t * 24) % 2 ? 3 : -3;
      const p = [[x1 + 18, top], [x1 - 6 + flick, lerp(top, y1, 0.36)], [x1 + 9 + flick, lerp(top, y1, 0.42)], [x1 - 5, lerp(top, y1, 0.72)], [x1 + 5, lerp(top, y1, 0.76)], [x1, y1]];
      for (const q of [[TINK, 10], ['#FFD23F', 6.6], ['#FFFFFF', 2.8]]) { const ga = c.globalAlpha; c.globalAlpha = ga * al; c.beginPath(); p.forEach((v, i) => i ? c.lineTo(v[0], v[1]) : c.moveTo(v[0], v[1])); c.lineJoin = 'miter'; c.lineCap = 'butt'; c.strokeStyle = q[0]; c.lineWidth = q[1]; c.stroke(); c.globalAlpha = ga; }
    },
    hand_glow: (c, e, L) => { if (!L) return; const a = e.u < 0 ? e.w * 0.6 : 1 - seg(e.u, 0.6, 1); if (e.u >= 0) for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + e.u; c.beginPath(); c.moveTo(e.hx + Math.cos(q) * 9, e.hy + Math.sin(q) * 9); c.lineTo(e.hx + Math.cos(q) * (13 + 11 * e.u), e.hy + Math.sin(q) * (13 + 11 * e.u)); rvLine(c, '#FFE97A', 1.7, a); } rvStar(c, e.hx, e.hy, 12 * a, '#FFFBE0', a, e.t * 5); },
  };
  const RVE = {};
  /** feet at (w/2, 0.9 h), body height 0.72 h, the shadow, the pose of the loop at tSec and its effect. o = {still, mini}. */
  function drawRevealModel(ctx, id, w, h, t, o) {
    id = String(id || 'alkaios'); o = o || {};
    const D = TOON[id] || { h: 1, build: 1 }, R = rvRunner(id), still = !!o.still;
    const M = rvAt(id, t, still), anim = M.anim, k = M.k;
    const K = 0.72 * h / 86, wk = Math.min(1, w / (K * 88));   // the body keeps inside a narrow box
    const U = K * wk, cx = w / 2, cy = h * 0.9;
    ctx.translate(cx, cy); ctx.scale(U, U);
    // the ground shadow
    ctx.fillStyle = 'rgba(26,16,32,0.28)'; ctx.beginPath(); ell(ctx, 0, 1, 27 * D.build, 6.5, 0); ctx.fill();
    const b = rvBucket(pxScale(ctx)), e = toonFig(id, 'front', anim, k, b, 'n', false, { onFoot: true });
    const H = (e.extra && e.extra.hand) || [-20, -40, -Math.PI / 2, 20, -40];
    const E = RVE;
    E.t = still ? 0.4 : Math.max(0, t); E.u = M.u; E.w = M.w; E.step = R.style === 'strike' && M.vic < 0 ? R.steps[Math.min(M.i, R.steps.length - 1)] : 0; E.last = M.last;
    E.hx = H[0]; E.hy = H[1]; E.ang = H[2]; E.ox = H[3]; E.oy = H[4]; E.sd = H[0] >= 0 ? 1 : -1;
    const fx = (L) => { if (M.vic >= 0) return; for (const q of R.fx || []) if (RVFX[q]) { ctx.save(); try { RVFX[q](ctx, E, L); } catch (err) { report(err); } ctx.restore(); } };
    fx(0);
    // draw-time life on top of the cached frame: a stretch at the release, a settle, breathing in the victory pose
    let sy = 1, dy = 0, rot = 0;
    if (!still) {
      if (M.vic >= 0) { sy = 1 + 0.018 * Math.sin(M.vic * 7) + 0.07 * Math.exp(-7 * M.vic) * Math.cos(M.vic * 22); dy = -5 * Math.exp(-6 * M.vic) * Math.abs(Math.sin(M.vic * 13)); if (M.loopLeft < 0.1) sy *= 0.96; }
      else if (M.u >= 0) { sy = 1 + 0.07 * Math.exp(-6 * M.u) * Math.cos(M.u * 11); rot = 0.035 * E.sd * Math.exp(-4 * M.u) * Math.sin(M.u * 14); }
      else sy = 1 - 0.05 * ease(M.w);
    }
    ctx.save(); ctx.translate(0, dy); if (rot) ctx.rotate(rot); ctx.scale(1 + (1 - sy) * 0.5, sy);
    blit(ctx, e, 0, 0, 1);
    ctx.restore();
    fx(1);
  }

  // =====================================================================================
  // 14. Public API
  // =====================================================================================
  function initChars() {
    try {
      // DUEL: no chariot or horse sprites any more; the first runner's on-foot run cycle is queued (one per frame)
      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      warmEnqueue('alkaios', 'back', hob(dpr * 1.6), 'n', { onFoot: true }, 'run');
      glowSprite(TEAL); glowSprite('#FFB347'); auraSprite();
    } catch (err) { report(err); }
  }
  function guard(fn) {
    return function (ctx) {
      if (!ctx || typeof ctx.save !== 'function') return;
      useT = nowMs();
      ctx.save();
      try { fn.apply(null, arguments); } catch (err) { report(err); } finally { ctx.restore(); }
    };
  }
  // Frees canvas memory between runs (art_world's G.ART.trimCaches calls it at run end and run start): drops
  // every sprite no draw call has used in the last `keepMs` (default 1 s), releasing its canvas and silhouette
  // at once (width = height = 0). Anything needed again is rebuilt on its next draw.
  // WORLDS F.1: with a world id, the final bosses of the other worlds (and their animals) go at once.
  function trimCharsCaches(keepMs, world) {
    const keep = Math.max(0, num(keepMs, 1000)), tn = nowMs(), WL = G.DATA && G.DATA.WORLDS, here = world && Array.isArray(WL) ? WL.find((w) => w && w.id === world) : null, gone = [];
    if (here) for (const id in FINAL_FIGS) if (id !== here.final) for (const f of FINAL_FIGS[id]) gone.push('toon:boss:' + f + ':');
    for (const [k, e] of Array.from(CACHE)) {
      if (tn - num(e.used, -1e9) < keep && !(gone.length && gone.some((g) => k.indexOf(g) === 0))) continue;
      CACHE.delete(k);
      pxAdd(k, -e.px);
      if (e.cv) { e.cv.width = 0; e.cv.height = 0; }
      if (e.sil) { e.sil.width = 0; e.sil.height = 0; e.sil = null; }
      if (e.rims) { e.rims.forEach((r) => { r.cv.width = 0; r.cv.height = 0; }); e.rims = null; }
    }
    if (cachePx < 0) cachePx = 0;
    lastVehicle = null;
    // a full trim (the face close-ups, a scene change) also drops pending pre-warm work, so it never re-fills what was freed
    if (keep === 0) WARM.q.length = 0;
    WARM.seen.clear();   // what was dropped may be pre-warmed again (a frame still cached costs nothing)
  }
  ART.initChars = initChars;
  // core calls this when a world begins, minutes before its boss: held till then, his sprites would only fill the cache. They are
  // built one a frame during his stare-down (below), when nothing else moves.
  ART.warmBoss = function (id) { WARM.boss = LORDS[id] ? id : null; WARM.bossT = -1e9; return WARM.boss; };
  /* BOSSES2 PA, E: core calls this at the 150 m warning. A rival's back-view run, his on-foot figure and the poses of the betrayal are
   * built one a frame while he is still ahead, at the sizes the scenes draw them. */
  function prepareBoss(id) {
    if (LORDS[id] || !TOON[id]) return 0;
    // the size he has at the end of the catch-up, from the road's camera (measured at four sizes: the closer camera of a duel and core's
    // boost for a boss together draw him 0.87 times as large as this camera says); he starts at about half of that
    let k1 = 1.2;
    try { if (G.CAM && G.CAM.project) k1 = num(G.CAM.project(160 + num((G.DATA && G.DATA.SCENES && G.DATA.SCENES.catchup || T0).to, 230), 405, 0, {}).k, 1.2); } catch (e) { /* no camera yet */ }
    const gc = typeof document !== 'undefined' && document.getElementById('game'), dpr = gc && gc.clientWidth > 0 ? clamp(gc.width / gc.clientWidth, 0.5, 3) : 1, f1 = 0.87 * k1 * footKOf(id) * dpr, seen = {};
    const add = (view, anim, k, ps, mode, o) => { const b = Math.min(2 * Math.SQRT2, hob(ps * 0.84)), md = isFar(ps) ? (mode === 't' ? 'tf' : 'f') : mode, key = [view, anim, k, b, md].join(); if (seen[key]) return; seen[key] = 1; WARM.q.push(() => toonFig(id, view, anim, k, b, md, false, o)); };
    for (const q of [1, 0.72, 0.5, 0.42]) for (let k = 0; k < RUN_N; k += 2) add('back', 'run', k, q * f1, 'n', { onFoot: true });
    add('front', 'dash', 1, f1, 't', FOOT_O); add('front', 'strike', 6, f1, 't', FOOT_O); add('front', 'pose', 1, f1, 't', FOOT_O);
    for (let k = 0; k < RUN_N; k += 2) add('front', 'run', k, f1, 't', FOOT_O);
    return WARM.q.length;
  }
  ART.prepareBoss = function (id) { try { return prepareBoss(String(id || '')); } catch (err) { report(err); return 0; } };
  function warmInStare(id) {
    if (!LORDS[id]) return;
    const tn = nowMs();
    if (WARM.boss !== id || tn - WARM.bossT > 20000) { WARM.boss = id; WARM.bossT = tn; try { warmBoss(id); } catch (err) { report(err); } }
    warmStep();
  }
  // test hook: one pose of a new final boss, straight into c, so a test can hold its extent against its sprite's box
  ART._lordPose = (c, fig, pose, k) => { withToon('n', 1.7, () => renderToon(c, fig, 'front', lordPose(pose, k || 0, fig))); const B = lordBox(pose); return [B.x0, B.y0, B.w, B.h]; };
  ART.trimCharsCaches = trimCharsCaches;
  // RESTYLE: s.view 'back' | 'front' selects the third-person cartoon views; no view (or 'side') the old side view
  ART.drawVehicle = guard(function (ctx, x, y, s) { if (hasView(s)) drawToonVehicle(ctx, num(x, 0), num(y, 0), s); else drawVehicle(ctx, x, y, s); });
  ART.drawRunner = guard(function (ctx, id, x, y, s) { if (hasView(s)) drawToonRunner(ctx, String(id || 'alkaios'), num(x, 0), num(y, 0), s); else drawRunner(ctx, id, x, y, s); });
  // a boss drawn by the game (not the title art) tells art_world a Turning is near, so it warms the next biome
  ART.drawBoss = guard(function (ctx, bossId, x, y, s) {
    const U = G.ART && G.ART.util;
    if (U && typeof U.noteBoss === 'function') U.noteBoss();
    if (hasView(s)) drawToonBoss(ctx, bossId, num(x, 0), num(y, 0), s); else drawBoss(ctx, bossId, x, y, s);
  });
  ART.drawPortrait = guard(drawPortrait);
  ART.drawHeadKey = guard(drawHeadKey);
  ART.drawBetrayal = guard(function (ctx, moveId, victimId, x, y, t01, s) { if (hasView(s)) drawToonBetrayal(ctx, moveId, victimId, num(x, 0), num(y, 0), t01, s); else drawBetrayal(ctx, moveId, victimId, x, y, t01); });
  // PLAYTEST3 C1.5 / part D
  ART.drawBossKill = guard(function (ctx, killId, layer, x, y, t01, s) { drawBossKill(ctx, String(killId || ''), layer, num(x, 0), num(y, 0), t01, s); });
  ART.killVictim = function (killId, t01, o) { try { return killVictim(String(killId || ''), t01, o); } catch (err) { report(err); return { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, sil: 0, silColor: '#FFFFFF', hide: false }; } };
  ART.KILL_IDS = KILL_IDS.slice();
  ART.drawRival = guard(function (ctx, id, x, y, s) { drawRival(ctx, String(id || 'alkaios'), num(x, 0), num(y, 0), s || T0); });   // BOSSES2 PA
  ART.BETRAYER_DX = BETRAYER_DX;            // side view: the betrayer's deck offset
  ART.BETRAYER_DX_BACK = TBETRAY_DX_FOOT;   // back view: the betrayer's lateral offset, on foot (DUEL §1.2, +40 u)
  ART.BETRAYER_DX_DECK = TBETRAY_DX;        // the old deck offset (RESTYLE §2.5, +18 u), for s.onFoot === false
  ART.drawTitleArt = guard(drawTitleArt);
  // DUEL §1.2, §1.3, §5
  ART.drawFaceCloseup = guard(function (ctx, id, w, h, o) { drawFaceCloseup(ctx, String(id || ''), w, h, o || {}); warmInStare(id); });
  // GODS §4.1: the Teumessian Fox; the same signature as drawEnemy (core: drawCall('drawHeartRunner', ctx, e.id, 0, 0, s)
  // with s.anim 'run' | 'look' | 'hurt', s.animT, s.hpFrac, s.t, s.flash, s.lean, s.alpha, s.scale)
  ART.drawHeartRunner = guard(function (ctx, id, x, y, s) { drawHeartRunner(ctx, String(id || 'teumessian_fox'), num(x, 0), num(y, 0), s || {}); });
  ART.lockBucket = function (on, Z) { return lockBucket(on, Z); };
  ART.freeFoot = function (id) { const L = LOCK.fam.get('foot:' + id); if (L) { dropFamBucket('foot:' + id, L.b); LOCK.fam.delete('foot:' + id); } };   // BOSSES2 PA: he is in the saddle now
  ART.relockBucket = function (only) { relockBucket(only); };
  ART._cacheStats = function (detail) {
    const st = { px: Math.round(cachePx), sprites: CACHE.size, misses: MISS.n, locked: LOCK.on, warmQueue: WARM.q.length, nearFrames: RB.near };
    if (detail) {
      const groups = {};
      for (const [k, e] of CACHE) { const g = k.split(':').slice(0, k.indexOf('toon:boss') === 0 ? 4 : 3).join(':'); groups[g] = (groups[g] || 0) + e.px; }
      st.groups = groups; st.lastMisses = MISS.keys.slice();
      // px by family and bucket (a family holding two buckets at once shows here)
      const byB = {};
      for (const [k, e] of CACHE) { const m = /:(\d+(?:\.\d+)?):(?:n|t|w|f|tf|wf|s|sf|v|g)(?::|$)/.exec(k); const g = k.split(':').slice(0, k.indexOf('toon:boss') === 0 ? 4 : 3).join(':') + '@' + (m ? (+m[1]).toFixed(2) : '?'); byB[g] = (byB[g] || 0) + e.px; }
      st.byBucket = byB;
      if (detail === 'keys') st.keys = Array.from(CACHE.keys()).map((k) => k + ' ' + CACHE.get(k).px);
    }
    return st;
  };
  ART.warmRunner = function (id, set, px, view) { try { return warmRunner(id, set, num(px, 0), view); } catch (err) { report(err); return 0; } };
  // PLAYTEST2 §3.5
  ART.drawRevealModel = guard(function (ctx, id, w, h, t, o) { drawRevealModel(ctx, id, num(w, 200), num(h, 300), num(t, 0), o); });
  ART.revealFrames = function (id) { return rvFrames(String(id)); };
  ART.RUN_BOX = RUN_BOX;
  // test hook: one on-foot figure rendered straight into ctx (no cache, no clip) so a test can measure its real extent
  // test hook: the box fit of an on-foot pose; for the run cycle (PLAYTEST1 §4.1) also the feet {footR, footL: [x, height
  // above the ground]}, the hip height above the ground, each arm's sagittal swing (+ forward) and each hip angle (deg)
  ART._fitOf = function (id, view, anim, k, guardOn) {
    const v = view === 'front' ? 'front' : 'back', P = footPose(String(id), anim, k | 0, v, { guard: !!guardOn });
    const out = P.fit ? { s: +P.fit.s.toFixed(3), dx: +P.fit.dx.toFixed(1) } : { s: 1, dx: 0 };
    if (P.run != null || P.legRun) {
      const D = TOON[id] || { h: 1, build: 1 };
      const gY = -(P.by || 0) / ((D.h || 1) * (P.sy || 1));
      const LR = runLegGeo(P, 1, D.build || 1, gY, v === 'back'), LL = runLegGeo(P, -1, D.build || 1, gY, v === 'back');
      out.footR = [+LR[4].toFixed(2), +LR[10].toFixed(2)]; out.footL = [+LL[4].toFixed(2), +LL[10].toFixed(2)];
      out.hip = +(25 + gY).toFixed(2);
      out.phi = P.runPhi;
      out.hipR = +legAt(P.runPhi).h.toFixed(1); out.hipL = +legAt(P.runPhi + 0.5).h.toFixed(1);
      if (P.armSwing) { out.armR = +P.armSwing[0].toFixed(3); out.armL = +P.armSwing[1].toFixed(3); }
    }
    return out;
  };
  ART.RUN_FRAMES = RUN_N;
  ART._runPhaseOf = function (s) { return runPhaseOf(s || {}); };
  ART._renderToonFigure = guard(function (ctx, id, view, anim, k, o) {
    o = o || {};
    const v = view === 'front' ? 'front' : 'back';
    const P = o.onFoot !== false ? footPose(id, anim, k, v, { guard: !!o.guard }) : toonPose(id, anim, k, v, { guard: !!o.guard });
    if (o.tint) P.propTint = o.tint;
    if (o.decal) P.decal = o.decal;
    withToon(o.mode || 'n', TOL, () => renderToon(ctx, id, view === 'front' ? 'front' : 'back', P));
  });
  // art_world.js owns init(); this stand-in only exists if that file failed to load.
  if (typeof ART.init !== 'function') {
    ART.init = function () {
      initChars();
      if (typeof ART.initFx === 'function') { try { ART.initFx(); } catch (err) { report(err); } }
    };
  }
})();
