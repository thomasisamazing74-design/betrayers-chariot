window.G = window.G || {};
/* BETRAYER'S ROAD - core.js
 * The simulation: G.Game, the world object weapons.js and foes.js work through, and window.__GAME_DEBUG.
 * Plain browser JS, no modules. Every cross-module call is guarded so a missing or broken module degrades
 * the game instead of stopping it (CONTRACT).
 */
(function () {
  'use strict';
  const G = window.G;
  const HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const EMPTY = Object.freeze({});
  const STEP = 1 / 60;

  /* ================================================================== small helpers */
  function num(v, d) { return typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function dist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function angNorm(a) { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; }
  function angDiff(a, b) { return Math.abs(angNorm(a - b)); }
  /** An angle given in degrees (anything beyond a full turn) or radians, returned in radians. */
  function angU(a, d) { a = num(a, d); return Math.abs(a) > TAU + 0.01 ? a * DEG : a; }
  /** A cone or arc spread: degrees when > pi (no spread is wider than a half turn in radians), else radians. */
  function spreadU(s, d) { s = num(s, d); return s > Math.PI + 0.01 ? s * DEG : s; }
  function segDist2(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
    let t = l2 > 0 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
    t = clamp01(t);
    return dist2(px, py, x1 + vx * t, y1 + vy * t);
  }
  function compact(arr, keep) {
    let j = 0;
    for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (keep(o)) arr[j++] = o; }
    arr.length = j;
  }
  function nowMs() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function isPierceAll(p) { return p === Infinity || (typeof p === 'number' && p >= 999); }

  const WARNED = {};
  const BROKEN = {};
  function warn(key, err) {
    const n = (WARNED[key] = (WARNED[key] || 0) + 1);
    if (n <= 3 && typeof console !== 'undefined' && console.warn) {
      const at = err && err.stack ? String(err.stack).split('\n').slice(1, 3).map(l => l.trim()).join(' | ') : '';
      console.warn('[core] ' + key + ':', err && err.message ? err.message : err, at);
    }
    return n;
  }
  /** Calls fn guarded; after 30 failures under one key it is marked broken and skipped. */
  function safe(key, fn, self, a, b, c, d) {
    if (BROKEN[key] || typeof fn !== 'function') return undefined;
    try { return fn.call(self, a, b, c, d); } catch (err) {
      // the step and the render are never switched off: a bug there must not freeze the game
      if (warn(key, err) >= 30 && key !== 'step' && key !== 'render') { BROKEN[key] = true; warn(key + ' disabled after repeated errors', ''); }
      return undefined;
    }
  }

  /* ================================================================== data access */
  const DA = () => G.DATA || null;
  function V() { return (G.DATA && G.DATA.VIEW) || FALLBACK_VIEW; }
  const FALLBACK_VIEW = { w: 960, h: 540, top: 0, horizonY: 205, skyTop: 70, skyBottom: 270, roadTop: 300, roadBottom: 510, lanes: [335, 405, 475], laneHeight: 70, unitsPerMetre: 10 };
  const DPATH = new Map();   // PLAYTEST1 §4.3: split paths kept (dget runs per enemy per frame; split() was the top allocator)
  function dget(path, d) {
    let o = G.DATA;
    let parts = DPATH.get(path);
    if (!parts) { parts = path.split('.'); if (DPATH.size < 4096) DPATH.set(path, parts); }
    for (let i = 0; i < parts.length; i++) { if (o == null) return d; o = o[parts[i]]; }
    return o === undefined ? d : o;
  }
  function runnerDef(id) { const r = dget('RUNNERS', null); return (r && r[id]) || null; }
  function weaponDef(id) {
    const W = dget('WEAPONS', null), E = dget('EVOLUTIONS', null);
    if (W && W[id]) return W[id];
    if (E && E[id] && W) return W[E[id].base] || null;
    return null;
  }
  function abilityDef(id) { const A = dget('ABILITIES', null); return (A && A[id]) || null; }
  function enemyDef(id) { const E = dget('ENEMIES', null); return (E && E[id]) || null; }
  function bossDef(id) { const B = dget('BOSSES', null); return (B && B[id]) || null; }
  function H(dkm) { return G.DATA && G.DATA.H ? G.DATA.H(dkm) : 1 + 0.6 * dkm + 0.06 * dkm * dkm; }
  function Dm(dkm) { return G.DATA && G.DATA.Dm ? G.DATA.Dm(dkm) : Math.min(3.5, 1 + 0.1 * dkm); }
  function coinScale(dkm) { return G.DATA && G.DATA.coinScale ? G.DATA.coinScale(dkm) : 1 + 0.2 * dkm; }
  function fmt(tpl, vars) { return G.DATA && G.DATA.fmt ? G.DATA.fmt(tpl, vars) : String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m)); }
  function upper(s) { return String(s || '').toUpperCase(); }

  /* ================================================================== the camera (RESTYLE §1, §6.1) */
  /**
   * G.CAM (js/cam.js) projects the 960 x 540 sim onto the full-bleed canvas. If cam.js is missing (an old harness),
   * core uses this internal copy of the same maths (RESTYLE §6.1): layout, update/snap, project, worldPoint,
   * groundEllipse, flat, a coarse tgShape (corners only) and frame.
   */
  const FCAM = (function () {
    const L = { W: 960, H: 540, f: 1, kR: 1, yR: 345, horizonY: 200, cx: 480, back: 260, height: 140, latMul: 1.15, zMin: 117, portrait: false };
    const C = { anchorX: 288, camY: 405 };
    const cv = (k, d) => { const c = dget('CAMERA', null); return c && c[k] !== undefined ? c[k] : d; };
    const rt = () => num(V().roadTop, 300), rb = () => num(V().roadBottom, 510);
    const startX = () => num(dget('CHARIOT.startX', 0.3), 0.3) * 960;
    function layout(Wd, Hd) {
      Wd = Math.max(1, num(Wd, 960)); Hd = Math.max(1, num(Hd, 540));
      const portrait = Hd > Wd, key = portrait ? 'portrait' : 'landscape';
      const back = num(cv('back', 260), 260), height = num(cv('height', 140), 140), latMul = num(cv('latMul', 1.15), 1.15);
      const yR = Hd * num((cv('runnerYFrac', {}) || {})[key], portrait ? 0.6 : 0.64);
      const roadHalf = (rb() - rt()) / 2 * latMul;
      const f = Math.max(1e-3, Math.min(num((cv('roadFillW', {}) || {})[key], portrait ? 0.48 : 0.3) * Wd * back / roadHalf, num(cv('runnerMaxFracH', 0.0025), 0.0025) * Hd * back));
      const hc = cv('horizonClamp', [0.18, 0.5]) || [0.18, 0.5];
      Object.assign(L, { W: Wd, H: Hd, portrait, yR, f, kR: f / back, cx: Wd / 2, back, height, latMul, zMin: back * num(cv('zMinFrac', 0.45), 0.45) });
      L.horizonY = clamp(yR - height * L.kR, Hd * hc[0], Hd * hc[1]);
      return Object.assign({}, L);
    }
    function tgt(r) { return [lerp(startX(), num(r && r.x, startX()), num(cv('anchorFollow', 0.85), 0.85)), lerp(405, num(r && r.y, 405), num(cv('latFollow', 0.35), 0.35))]; }
    function rr(R0) { return R0 && R0.runner ? R0.runner : R0; }
    function update(R0, dt) { const r = rr(R0); if (!r) return; const t = tgt(r); C.anchorX += (t[0] - C.anchorX) * (1 - Math.exp(-4 * dt)); C.camY += (t[1] - C.camY) * (1 - Math.exp(-3 * dt)); }
    function snap(R0) { const t = tgt(rr(R0)); C.anchorX = t[0]; C.camY = t[1]; }
    function zOf(x) { let d = num(x, C.anchorX) - C.anchorX; d = d >= 0 ? d * num(cv('aheadStretch', 0.85), 0.85) : d * num(cv('rearCompress', 0.55), 0.55); return L.back + d; }
    function project(x, y, alt, out) {
      out = out || {};
      const zr = zOf(x), fl = num(cv('fadeLen', 40), 40);
      let vis = zr >= L.zMin ? 1 : clamp01(1 - (L.zMin - zr) / fl);
      const z = Math.max(zr, L.zMin), k = L.f / z;
      out.sx = L.cx + (num(y, C.camY) - C.camY) * L.latMul * k; out.sy = L.horizonY + (L.height - num(alt, 0)) * k;
      if (z > num(cv('far', 2400), 2400)) vis = 0;
      out.k = k; out.z = z; out.zr = zr; out.vis = vis;
      return out;
    }
    function worldPoint(x, y, out, gy) {
      out = out || {}; out.x = num(x, 0); y = num(y, 405);
      if (typeof gy === 'number' && gy === gy) { out.lat = gy; out.alt = gy - y; }
      else if (y >= rt()) { out.lat = y; out.alt = 0; }
      else { const k = clamp01((y - num(V().skyTop, 70)) / Math.max(1, num(V().skyBottom, 270) - num(V().skyTop, 70))); out.lat = rt() + 20 + k * (rb() - rt() - 40); out.alt = out.lat - y; }
      return out;
    }
    function flat(z) { z = Math.max(L.zMin, num(z, L.back)); return (num(cv('aheadStretch', 0.85), 0.85) * L.height / z) / L.latMul; }
    const T0 = {};
    function groundEllipse(x, y, r, out) { const p = project(x, y, 0, T0); out = out || {}; out.cx = p.sx; out.cy = p.sy; out.rx = Math.max(0, num(r, 0)) * L.latMul * p.k; out.ry = out.rx * flat(p.z); out.k = p.k; out.z = p.z; out.vis = p.vis; return out; }
    function tgShape(tg) {
      tg = tg || {};
      const x = num(tg.x, C.anchorX), y = num(tg.y, 405), sh = tg.shape || 'circle';
      const o = { shape: sh, t: clamp01(num(tg.t, 0)) };
      if (tg.safe === true || tg.color === 'safe' || sh === 'safe' || sh === 'chevron') o.style = 'safe';
      if (sh === 'circle' || sh === 'arc' || sh === 'ring' || sh === 'cone' || !(sh === 'lane' || sh === 'stripe' || sh === 'band' || sh === 'column' || sh === 'bracket' || sh === 'line' || sh === 'safe' || sh === 'chevron')) {
        const e = groundEllipse(x, y, num(tg.r, num(tg.len, 40)), {});
        return Object.assign(o, { type: 'ellipse', cx: e.cx, cy: e.cy, rx: e.rx, ry: e.ry, z: e.z, vis: e.vis, k: e.k });
      }
      let x0, x1, y0, y1;
      const len = num(tg.len, 0), hw = num(tg.width, sh === 'band' ? 120 : sh === 'lane' ? 70 : 50) / 2;
      if (sh === 'column') { const w = num(tg.width, num(tg.r, 30) * 2) / 2; x0 = x - w; x1 = x + w; y0 = rt(); y1 = rb(); }
      else if (sh === 'band' || sh === 'safe' || sh === 'chevron') { const l = len || 960; x0 = x - l / 2; x1 = x + l / 2; y0 = y - hw; y1 = y + hw; }
      else if (sh === 'line') { const a = angU(tg.angle, 0), l = num(tg.len, 600); x0 = Math.min(x, x + Math.cos(a) * l); x1 = Math.max(x, x + Math.cos(a) * l); y0 = Math.min(y, y + Math.sin(a) * l) - hw; y1 = Math.max(y, y + Math.sin(a) * l) + hw; }
      else { if (len > 0) { x0 = num(tg.dir, -1) < 0 ? x - len : x; x1 = x0 + len; } else { x0 = C.anchorX - 200; x1 = C.anchorX + 900; } y0 = y - hw; y1 = y + hw; }
      const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(q => { const p = project(q[0], q[1], 0, T0); return [p.sx, p.sy]; });
      const c = project((x0 + x1) / 2, (y0 + y1) / 2, 0, T0);
      return Object.assign(o, { type: 'poly', pts, z: c.z, vis: c.vis, k: c.k, dir: num(tg.dir, 0) });
    }
    function unproject(sx, sy, out) {
      out = out || {};
      let k = (num(sy, 0) - L.horizonY) / L.height; if (!(k > L.f / 2400)) k = L.f / 2400;
      const z = Math.max(L.zMin, L.f / k), d = z - L.back;
      out.x = C.anchorX + (d >= 0 ? d / num(cv('aheadStretch', 0.85), 0.85) : d / num(cv('rearCompress', 0.55), 0.55));
      out.y = C.camY + (num(sx, L.cx) - L.cx) / (L.latMul * (L.f / z));
      return out;
    }
    function frame() { return Object.assign({}, L, { camY: C.camY, anchorX: C.anchorX, overscan: num(cv('overscan', 16), 16), roadTop: rt(), roadBottom: rb(), project, worldPoint, groundEllipse, flat, zOf }); }
    function setStub(o) { o = o || {}; if (o.W != null || o.H != null) layout(num(o.W, L.W), num(o.H, L.H)); if (o.anchorX != null) C.anchorX = o.anchorX; if (o.camY != null) C.camY = o.camY; return frame(); }
    return { layout, update, snap, zOf, project, unproject, worldPoint, flat, groundEllipse, tgShape, frame, setStub, internal: true };
  })();
  function CAM() { const c = G.CAM; return c && typeof c.project === 'function' && typeof c.layout === 'function' ? c : FCAM; }
  function camCfg(k, d) { const v = dget('CAMERA.' + k, d); return v === undefined ? d : v; }

  /* ================================================================== core state (lives across runs) */
  const S = {
    canvas: null, ctx: null, hooks: {}, inited: false,
    cssW: 960, cssH: 540, dpr: 1, view: { w: 960, h: 540, scale: 1, originY: 0, offsetX: 0, offsetY: 0 },
    phone: false, coarse: false, lowDpr: false, phoneStep: 0, phoneSlowN: 0, reducedMotion: false,
    lastNow: 0, acc: 0, raf: 0, frameDt: 1 / 60,
    perf: { sum: 0, n: 0, t: 0, upT: 0, fpsT: 0, fpsN: 0, dprUpT: 0, sinceDprDown: 1e9 }, fps: 60, enemyCap: 80, enemyCapBase: 80, dprDyn: null, dprChanges: 0,
    debugSpeed: 1, god: false, nextSeed: null,
    settings: null, settingsFromCfg: false, settingsT: 0,
    keys: {}, drag: null, touches: {}, touchCount: 0, lastTouchDown: 0,
    idleT: 0, idleScroll: 0, idleBiome: 'argos',
    lastHud: null, vignette: null, vignetteKey: '',
    // RESTYLE
    lay: null, autoFire: false, occl: [], sfxLog: [], sfxLogI: 0, clock: 0, idleStub: { x: 288, y: 405 }, idleCamT: 0,
    bossRig: null,   // ANIM: {span01, roll, h01} of the live rig drawn last (drawBossItem), or null; for its shadow on the road
  };
  let R = null;            // the current run (null before the first run)
  const W = {};            // the world object, built once (CONTRACT)

  /* ================================================================== settings */
  function getSave() {
    try {
      if (G.UI && typeof G.UI.getSave === 'function') return G.UI.getSave();
      if (G.UI && G.UI.debug && typeof G.UI.debug.getSave === 'function') return G.UI.debug.getSave();
    } catch (err) { /* no save available */ }
    return null;
  }
  function uiSettings() {
    try { if (G.UI && typeof G.UI.getSettings === 'function') return G.UI.getSettings(); } catch (err) { /* ignore */ }
    const sv = getSave();
    return sv && sv.settings ? sv.settings : null;
  }
  function readSettings(cfg) {
    const base = Object.assign({ sfx: 0.8, music: 0.7, shake: 'on', flashes: 'on', shortTurnings: false, autopilot: false, touchSens: 1.25, damageNumbers: true }, dget('SETTINGS_DEFAULTS', {}));
    let s = null;
    if (cfg && cfg.settings && typeof cfg.settings === 'object') { s = cfg.settings; S.settingsFromCfg = true; }
    else {
      S.settingsFromCfg = false;
      s = uiSettings();
    }
    S.settings = Object.assign(base, S.settings && !s ? S.settings : {}, s || {});
  }
  function refreshSettings(dt) {
    S.settingsT -= dt;
    if (S.settingsT > 0 || S.settingsFromCfg) return;
    S.settingsT = 1.5;
    const st = uiSettings();
    if (st) S.settings = Object.assign(S.settings || {}, st);
  }
  function setting(k, d) { const s = S.settings; return s && s[k] !== undefined ? s[k] : d; }
  function shakeFactor() {
    const v = setting('shake', 'on');
    if (v === 'off' || v === false) return 0;
    if (v === 'reduced' || S.reducedMotion) return num(dget('JUICE.shake.reduced', 0.5), 0.5);
    return 1;
  }
  /** Full-screen flashes: off when the setting says so, and while the device asks for reduced motion (a save made earlier keeps 'on'). */
  function flashesOn() { if (S.reducedMotion) return false; const v = setting('flashes', 'on'); return v !== 'reduced' && v !== 'off' && v !== false; }

  /* ================================================================== view sizing (RESTYLE D2, D3: fixed 960 x 540 sim, full-bleed screen) */
  function resize() {
    const cv = S.canvas;
    if (!cv) return;
    let cssW = 0, cssH = 0;
    try { const r = cv.getBoundingClientRect(); cssW = r.width; cssH = r.height; } catch (err) { /* detached canvas */ }
    if (!(cssW > 2) || !(cssH > 2)) { cssW = cv.clientWidth || (HAS_DOM ? window.innerWidth : 960) || 960; cssH = cv.clientHeight || (HAS_DOM ? window.innerHeight : 540) || 540; }
    S.cssW = cssW; S.cssH = cssH;
    // the sim never changes shape (D2): computeView only reports the fixed view now; the camera adapts to the screen
    let v = null;
    try { v = G.DATA && G.DATA.computeView ? G.DATA.computeView(cssW, cssH) : null; } catch (err) { warn('computeView', err); }
    S.view = { w: 960, h: 540, scale: 1, originY: 0, offsetX: 0, offsetY: 0, aspect: cssW / cssH, cssW, cssH };
    void v;
    const VV = G.DATA && G.DATA.VIEW;
    if (VV) { VV.w = 960; VV.h = 540; VV.top = 0; }
    try { S.lay = CAM().layout(cssW, cssH); } catch (err) { warn('CAM.layout', err); }
    let coarse = false;
    try { coarse = HAS_DOM && window.matchMedia ? window.matchMedia('(pointer:coarse)').matches : false; } catch (err) { coarse = false; }
    S.coarse = coarse;
    const phoneW = num(dget('CAPS.phoneWidth', 600), 600);
    const wasPhone = S.phone;
    S.phone = cssW < phoneW || coarse;
    const base = S.phone ? num(dget('CAPS.enemies.phone', 50), 50) : num(dget('CAPS.enemies.desktop', 80), 80);
    if (base !== S.enemyCapBase || wasPhone !== S.phone) { S.enemyCapBase = base; S.enemyCap = base; }
    applyDpr();
    S.vignetteKey = '';
    if (R && R.runner) clampRunnerToBox(R.runner, true);
  }
  /** The phone's DPR ladder (PERF.phoneDprSteps, first step = PERF.phoneDpr): a slow low-end phone (software canvas
   *  raster scales with the pixel count) steps down one notch per two slow windows while a run plays. */
  function phoneDprSteps() {
    const st = dget('PERF.phoneDprSteps', null);
    return Array.isArray(st) && st.length ? st : [num(dget('PERF.phoneDpr', 1.5), 1.5), 1, 0.75];
  }
  function phoneDprCap() {
    const st = phoneDprSteps();
    return num(st[Math.max(0, Math.min(st.length - 1, S.phoneStep | 0))], 1.5);
  }
  function applyDpr() {
    const cv = S.canvas;
    if (!cv) return;
    let dpr = HAS_DOM ? num(window.devicePixelRatio, 1) : 1;
    dpr = Math.min(dpr, num(dget('PERF.dprCap', 2), 2));
    if (S.dprDyn != null) dpr = Math.min(dpr, S.dprDyn);   // desktop step-down under load (perfTrack)
    if (S.phone && phoneDprFixed()) {
      // fixer: a phone not yet probed starts at the top probe step (1.5), never the device maximum (a RUN tapped in the
      // first 2.5 s used to run the whole session at 2)
      const top0 = num((dget('PERF.dprProbeSteps', [1.5]) || [1.5])[0], 1.5);
      dpr = Math.min(dpr, S.phoneDprSel > 0 ? S.phoneDprSel : top0);
      if (S.duelDprCap > 0) dpr = Math.min(dpr, S.duelDprCap);
    }
    else if (S.phone && S.lowDpr) dpr = Math.min(dpr, phoneDprCap());
    dpr = Math.max(0.5, dpr);
    // fixer: a new render scale mid-duel lets every locked sprite family pick its bucket for it once (else the duel
    // keeps drawing, and caching, sprites sized for the old scale)
    if (S.dpr != null && dpr !== S.dpr && S.bucketLocked && G.ART && typeof G.ART.relockBucket === 'function') safe('ART.relockBucket', G.ART.relockBucket, G.ART);
    S.dpr = dpr;
    const bw = Math.max(1, Math.round(S.cssW * dpr)), bh = Math.max(1, Math.round(S.cssH * dpr));
    if (cv.width !== bw) cv.width = bw;
    if (cv.height !== bh) cv.height = bh;
  }
  /* ---- PLAYTEST1 §4.3: one phone DPR per session, from a probe on the title idle scene (no mid-road changes) */
  function phoneDprFixed() { return dget('PERF.phoneDprFixed', false) === true; }
  const PERF_KEY = 'myth_chase_perf_v1';
  /** The key a saved phone DPR is valid for: the data VERSION plus PERF.dprProbeRev (a new rev makes every phone probe again). */
  function perfVer() { return num(dget('VERSION', 1), 1) * 1000 + num(dget('PERF.dprProbeRev', 0), 0); }
  function savedPhoneDpr() {
    const ver = perfVer();
    try {
      const sv = getSave(), p = sv && sv.settings && sv.settings.perf;
      if (p && num(p.v, -1) === ver && num(p.dpr, 0) > 0) return num(p.dpr, 0);
    } catch (err) { /* no save */ }
    try {
      if (HAS_DOM && window.localStorage) { const j = JSON.parse(window.localStorage.getItem(PERF_KEY) || 'null'); if (j && num(j.v, -1) === ver && num(j.dpr, 0) > 0) return num(j.dpr, 0); }
    } catch (err) { /* private mode */ }
    return 0;
  }
  function storePhoneDpr(d) {
    const ver = perfVer();
    try { const sv = getSave(); if (sv && sv.settings) sv.settings.perf = { dpr: d, v: ver }; } catch (err) { /* ignore */ }
    try { if (HAS_DOM && window.localStorage) window.localStorage.setItem(PERF_KEY, JSON.stringify({ dpr: d, v: ver })); } catch (err) { /* ignore */ }
  }
  /** Called each idle frame on a phone: start the probe once (when nothing is saved for this VERSION). */
  function dprProbeMaybe() {
    if (!S.phone || !phoneDprFixed() || S.dprProbeDone || S.dprProbe) return;
    const sv = savedPhoneDpr();
    // integrator: a saved choice is kept under today's top step (PERF.dprProbeSteps[0])
    const top = num((dget('PERF.dprProbeSteps', [1.5]) || [1.5])[0], 1.5);
    if (sv > 0) { const d = Math.min(sv, top); S.dprProbeDone = true; if (S.phoneDprSel !== d) { S.phoneDprSel = d; applyDpr(); } return; }
    S.dprProbe = { t0: nowMs(), costs: [] };
  }
  function dprProbeTick(ms) {
    const P = S.dprProbe;
    if (!P) return;
    if (R && !R.ended) { S.dprProbe = null; return; }   // a run started: keep the current DPR, probe on a later title visit
    if (S.lastSteps === undefined) { /* idle */ }
    P.costs.push(ms);
    if (nowMs() - P.t0 < num(dget('PERF.dprProbeSec', 2.5), 2.5) * 1000 || P.costs.length < 20) return;
    const c = P.costs.slice().sort((a, b) => a - b), med = c[Math.floor(c.length / 2)];
    const th = dget('PERF.dprProbeMs', [9, 14]) || [9, 14], st = dget('PERF.dprProbeSteps', [2, 1.5, 1]) || [2, 1.5, 1];
    const d = med <= num(th[0], 9) ? num(st[0], 2) : med <= num(th[1], 14) ? num(st[1], 1.5) : num(st[2], 1);
    S.dprProbe = null; S.dprProbeDone = true; S.dprProbeMed = med;
    S.phoneDprSel = d; storePhoneDpr(d); applyDpr();
  }
  /** fixer: one phone DPR notch down now (the PERF.phoneDprSteps ladder, floor its last step); false when none is left. */
  function dprStepNow() {
    if (!S.phone || !phoneDprFixed()) return false;
    if (num(S.runStepDowns, 0) >= num(dget('PERF.maxRunStepDowns', 2), 2)) return false;
    const ladder = phoneDprSteps();
    let nd = 0;
    for (let i = 0; i < ladder.length; i++) if (num(ladder[i], 0) < S.dpr - 1e-6) { nd = num(ladder[i], 0); break; }
    if (!(nd > 0)) return false;
    S.phoneDprSel = nd; S.runStepDowns = num(S.runStepDowns, 0) + 1;
    const was = S.dpr; applyDpr(); if (S.dpr !== was) S.dprChanges++;
    return true;
  }
  /** In a run the phone DPR may step down one notch, only at a leg boundary while a modal covers the screen. */
  function dprStepAtModal() {
    duelDprAtModal();
    if (!S.dprStepWanted || !R || !R.modal || !S.phone || !phoneDprFixed()) return;
    const t = R.modal.type;
    if (t !== 'boss_intro' && t !== 'handoff' && t !== 'heart') return;
    if (num(S.runStepDowns, 0) >= num(dget('PERF.maxRunStepDowns', 1), 1)) { S.dprStepWanted = false; return; }
    const ladder = [2, 1.5, 1, 0.75];
    let nd = 0;
    for (let i = 0; i < ladder.length; i++) if (ladder[i] < S.dpr - 1e-6) { nd = ladder[i]; break; }
    S.dprStepWanted = false;
    if (!(nd > 0)) return;
    S.phoneDprSel = nd; S.runStepDowns = num(S.runStepDowns, 0) + 1; applyDpr(); S.dprChanges++;
  }
  /** Integrator (PLAYTEST1 §4.3): at DPR 2 a duel's sprite set (runner strike / dash / pose frames, the boss, the
   *  thrall) is larger than the phone sprite budget, so the cache thrashed and re-rendered sprites all fight long. A phone
   *  above PERF.duelPhoneDprCap draws the duel at that cap: set at the stare-down (boss_intro, a modal leg boundary),
   *  released at the next modal after the duel (the Turning, a lost heart). */
  function duelDprAtModal() {
    if (!R || !R.modal || !S.phone || !phoneDprFixed()) return;
    const cap = num(dget('PERF.duelPhoneDprCap', 0), 0);
    const bossUp = duelOnNow() || !!(R.boss && !R.boss.defeated);
    if (R.modal.type === 'boss_intro' && bossUp && cap > 0) {
      if (S.duelDprCap !== cap) { const was = S.dpr; S.duelDprCap = cap; applyDpr(); if (S.dpr !== was) S.dprChanges++; }
    } else if (S.duelDprCap > 0 && !bossUp) { const was = S.dpr; S.duelDprCap = 0; applyDpr(); if (S.dpr !== was) S.dprChanges++; }
  }
  /** The chariot box (DESIGN §3.4), shrunk to the bridge while one is crossed (§8.4). */
  function getBox() {
    const vw = V().w;
    const C = dget('CHARIOT', null) || { boxX0: 0.12, boxX1: 0.55, boxY0: 312, boxY1: 500 };
    let y0 = C.boxY0, y1 = C.boxY1;
    if (R && R.bridge > 0) {
      const ev = dget('EVENTS.bridge', null);
      const top = ev ? num(ev.roadTop, 342) : 342, bot = ev ? num(ev.roadBottom, 468) : 468;
      const k = smooth(R.bridge);
      y0 = lerp(y0, top + 12, k); y1 = lerp(y1, bot - 10, k);
    }
    // DUEL §3.2: in a duel the box starts further back (boxX0 0.08·w) so the runner can give ground
    const x0 = R && R.duel && R.duel.on ? num(dget('DUEL.boxX0', C.boxX0), C.boxX0) : C.boxX0;
    return { x0: x0 * vw, x1: C.boxX1 * vw, y0, y1 };
  }
  function clampRunnerToBox(r, hard) {
    const b = getBox();
    if (hard || !(r.freeMove > 0)) {
      r.x = clamp(r.x, b.x0, b.x1); r.y = clamp(r.y, b.y0, b.y1);
    }
  }

  /* ================================================================== audio and events */
  function sfx(name, opts) {
    if (!name) return;
    // S.sfxLog: a ring buffer of the last 64 {name, t} (RESTYLE §5.1, for tests)
    const L = S.sfxLog;
    const rec = { name: String(name), t: Math.round(S.clock * 1000) / 1000 };
    if (L.length < 64) L.push(rec); else { L[S.sfxLogI] = rec; S.sfxLogI = (S.sfxLogI + 1) % 64; }
    try { if (G.SFX && typeof G.SFX.play === 'function') G.SFX.play(name, opts); } catch (err) { warn('sfx', err); }
  }
  /** The last n sfx names, oldest first. */
  function sfxRecent(n) {
    const L = S.sfxLog, out = [];
    const len = L.length, start = len < 64 ? 0 : S.sfxLogI;
    for (let i = 0; i < len; i++) out.push(L[(start + i) % len].name);
    return out.slice(Math.max(0, out.length - Math.max(1, num(n, 20))));
  }
  const PANP = {};
  /** opts with the stereo pan x of world point (x, y): projected sx * 960 / W (RESTYLE §5.1). */
  function panOpts(x, y, extra) {
    const o = extra ? Object.assign({}, extra) : {};
    try { const wp = CAM().worldPoint(x, y, PANP); const p = CAM().project(wp.x, wp.lat, 0, PANP); o.x = p.sx * 960 / Math.max(1, S.cssW); } catch (err) { o.x = x; }
    return o;
  }
  function sfxStop(name) { try { if (G.SFX && typeof G.SFX.stop === 'function') G.SFX.stop(name); } catch (err) { warn('sfx.stop', err); } }
  function music(track) {
    if (R) R.musicTrack = track;
    try { if (G.SFX && typeof G.SFX.music === 'function') G.SFX.music(track); } catch (err) { warn('music', err); }
  }
  function musicState() {
    if (!R) return;
    try {
      if (G.SFX && typeof G.SFX.setMusicState === 'function') {
        G.SFX.setMusicState({ leg: R.leg, runnerId: R.runnerId, bossId: R.boss ? R.boss.id : null, final: !!(R.boss && R.boss.final), enemies: R.enemyCount, streak: R.streak && !bossOnly() ? R.streak.tier : 0, airborne: R.boss ? bossAirborne(R.boss) : false });
      }
    } catch (err) { warn('setMusicState', err); }
  }
  const EMPTY_LIST = [];
  function emit(evt) {
    // a short ring of recent event types for tests (__GAME_DEBUG.events)
    const L = S.evLog || (S.evLog = []);
    const rec = { type: evt && evt.type, button: evt && evt.button, t: Math.round(S.clock * 1000) / 1000 };
    if (evt && evt.phase != null) rec.phase = evt.phase;   // PLAYTEST1 §5.3a: ult_seq start / release / end
    if (evt && evt.duel != null) rec.duel = evt.duel;
    if (evt && evt.bossId != null) rec.bossId = evt.bossId;
    if (evt && evt.what != null) { rec.what = evt.what; rec.beat = evt.beat; }
    L.push(rec);
    if (L.length > 64) L.shift();
    if (R && R.prologue && (dget('PROLOGUE.events', EMPTY_LIST) || EMPTY_LIST).indexOf(evt && evt.type) < 0) return;   // TUTORIAL D.3
    const h = S.hooks && S.hooks.onEvent;
    if (typeof h === 'function') safe('hooks.onEvent', h, S.hooks, evt);
  }
  function banner(text, kind, life) {
    if (!R || !text || R.prologue) return;
    R.banners.push({ text: String(text), kind: kind || 'banner', t: 0, life: num(life, 2.6) });
    if (R.banners.length > 4) R.banners.shift();
    if (kind !== 'caption' && kind !== 'name') emit({ type: 'banner', text: String(text) });
  }

  /* ================================================================== runner stats (DESIGN §4.0 stacking) */
  function oathLevel(rid) {
    if (!R) return 0;
    const ru = R.runnerUpgrades && R.runnerUpgrades[rid];
    if (!ru) return 0;
    return Math.max(0, num(ru['oath_' + rid], num(ru.oath, 0)));
  }
  function oathFx(rid) {
    const d = { maxHpMult: 1, slotABonus: 0, alkaiosStartLevel: 1, damageBonus: 0, abilityChargeMult: 1, shadeDamageMult: 1 };
    const lvl = oathLevel(rid);
    if (!lvl || !G.DATA || !G.DATA.oathEffects) return d;
    return Object.assign(d, safe('oathEffects', G.DATA.oathEffects, G.DATA, rid, lvl) || {});
  }
  function blessingSum() {
    const out = {};
    if (!G.DATA || !G.DATA.blessingEffect) return out;
    for (const id in R.blessings) {
      const lv = R.blessings[id];
      if (!(lv > 0)) continue;
      const e = safe('blessingEffect', G.DATA.blessingEffect, G.DATA, id, lv) || {};
      for (const k in e) out[k] = (out[k] || 0) + num(e[k], 0);
    }
    return out;
  }
  function computeStats() {
    if (!R) return;
    const r = R.runner;
    const def = runnerDef(R.runnerId) || {};
    const bs = def.stats || {};
    const cs = R.cfgStats || {};
    const B = blessingSum();
    const oath = oathFx(R.runnerId);
    const s = r.stats;
    const momentum = G.DATA && G.DATA.momentum ? G.DATA.momentum(R.turnings) : 0;
    s.might = num(bs.might, 1);
    s.haste = num(bs.haste, 1);
    s.momentum = momentum;
    // DUEL §4.6: hero stars add to the one additive damage pool (never compounding with oath or upgrades)
    const stars = runnerStars(R.runnerId);
    s.stars = stars;
    s.damageSum = (num(cs.damageMult, 1) - 1) + num(B.damageMult, 0) + num(oath.damageBonus, 0) + momentum + num(dget('GACHA.dupes.starDmg', 0.03), 0.03) * stars;
    s.damageBase = s.might;
    s.damageMult = s.damageBase * (1 + s.damageSum);
    const red = (1 - num(cs.cooldownMult, 1)) - num(B.cooldownMult, 0);
    const capRed = num(dget('RUNNER_RULES.cooldownReductionCap', 0.5), 0.5);
    s.cooldownMult = s.haste * Math.max(1 - capRed, 1 - red);
    s.speedMult = num(cs.speedMult, 1) + num(B.speedMult, 0);
    s.move = num(bs.move, num(bs.speed, 200)) * s.speedMult;
    s.speed = s.move;
    s.areaMult = num(cs.areaMult, 1) + num(B.areaMult, 0);
    const cm = cs.magnetMult != null ? num(cs.magnetMult, 1) : (num(cs.magnet, 1) <= 5 ? num(cs.magnet, 1) : 1);
    s.magnetMult = cm + num(B.magnetMult, 0);
    s.magnet = num(bs.magnet, 80) * s.magnetMult;
    s.coinMult = num(cs.coinMult, 1) + num(B.coinMult, 0);
    s.xpMult = num(cs.xpMult, 1) + num(B.xpMult, 0);
    s.armor = num(bs.armor, num(bs.armour, 0)) + num(cs.armor, num(cs.armour, 0)) + num(B.armor, 0);
    s.armour = s.armor;
    s.regen = num(cs.regen, 0) + num(B.regen, 0);
    s.luck = num(bs.luck, 0) + num(cs.luck, 0) + num(B.luck, 0);
    s.critChance = num(bs.crit, num(dget('RUNNER_RULES.defaultCrit', 0.05), 0.05)) + num(B.critChance, 0);
    s.critMult = num(dget('RUNNER_RULES.critMult', 2), 2);
    // GODS §1.5: the generic trait keys that change a stat (the live runner only; a Shade's traitFx is empty)
    const tfx = r.traitFx || EMPTY;
    s.critChance += num(tfx.critAdd, 0);
    s.armor += num(tfx.armorAdd, 0); s.armour = s.armor;
    s.luck += num(tfx.luckAdd, 0);
    s.countAdd = num(B.countAdd, 0);
    s.pierceAdd = num(B.pierceAdd, 0);
    s.knockMult = 1 + num(B.knockMult, 0);
    s.projSpeedMult = 1 + num(B.projSpeedMult, 0);
    s.durationMult = 1 + num(B.durationMult, 0);
    s.eliteDamageMult = num(B.eliteDamageMult, 0);
    s.cheatDeath = num(B.cheatDeath, 0);
    s.bossDamageMult = num(def.bossDamageMult, 1);
    // DUEL §4.6: leg-1 fairness for any start runner: boss 1 plays like the measured Alkaios start
    if (R.leg === 1 && !R.turnings) s.bossDamageMult = Math.max(s.bossDamageMult, starterFloor());
    // ECONOMY §6.2: the live runner's ULTIMATE training (charge time × ultChargeMult, damage × ultDamageMult in dealDamage)
    const tfxT = trainFxOf(R.runnerId);
    s.abilityChargeMult = num(oath.abilityChargeMult, 1) * num(tfxT.ultChargeMult, 1);
    s.ultDamageMult = num(tfxT.ultDamageMult, 1);
    s.bossCoinMult = num(cs.bossCoinMult, 1);
    s.shadeMult = 1;
    s.fireRateMult = 1;
    // temporary buffs from abilities (world.addBuff)
    for (let i = 0; i < R.buffs.length; i++) {
      const b = R.buffs[i];
      if (!b.stat) continue;
      if (b.stat === 'fireRate' || b.stat === 'fireRateMult') { s.fireRateMult *= 1 + num(b.add, 0) + (num(b.mult, 1) - 1); continue; }
      if (typeof s[b.stat] !== 'number') s[b.stat] = 0;
      s[b.stat] = s[b.stat] * num(b.mult, 1) + num(b.add, 0);
      if (b.stat === 'damageSum') s.damageMult = s.damageBase * (1 + s.damageSum);
    }
    if (s.fireRateMult !== 1) s.cooldownMult /= Math.max(0.1, s.fireRateMult);
    const hpMult = num(cs.maxHpMult, 1) + num(B.maxHpMult, 0) + (num(oath.maxHpMult, 1) - 1);
    const newMax = Math.max(1, Math.round(num(bs.hp, 100) * hpMult * (1 + num(dget('GACHA.dupes.starHp', 0.03), 0.03) * stars)));
    if (r.maxHp && newMax > r.maxHp) r.hp += newMax - r.maxHp;
    r.maxHp = newMax;
    if (r.hp > r.maxHp) r.hp = r.maxHp;
    r.speed = s.move;
    R.statsDirty = false;
  }

  /** DUEL §4.6: hero stars of a runner from the RunConfig (0..5). */
  function runnerStars(rid) {
    const st = R && R.cfg && R.cfg.stars;
    return st && rid ? clamp(Math.floor(num(st[rid], 0)), 0, num(dget('GACHA.dupes.starCap', 5), 5)) : 0;
  }
  /** DUEL §4.6: boss HP × min(cap, 1 + fold × (gachaPower − 1)) for the runner who will fight (1 with nothing equipped). */
  function gachaHpFactor() {
    if (!R) return 1;
    const v = cfgVariant(R.runnerId, 'attack');
    const D = G.DATA;
    try {
      const pw = D.gachaPower ? D.gachaPower(runnerStars(R.runnerId), v && v.mods ? num(v.mods.damageMult, 1) : 1, v ? num(v.refine, 0) : 0) : 1;
      return D.gachaHpMult ? D.gachaHpMult(pw) : 1;
    } catch (err) { warn('gachaHp', err); return 1; }
  }
  /* ECONOMY §6.2: hero training (per runner; the live runner only, never a Shade) */
  const TRAIN0 = { atk: 0, spc: 0, ult: 0 };
  const TRAINFX0 = { atkDamageMult: 1, atkCooldownMult: 1, spcDamageMult: 1, spcCooldownMult: 1, ultDamageMult: 1, ultChargeMult: 1 };
  /** The training entry that applies to runner rid in this run. A runner you take over mid-run (a boss that beat you) fights at
   *  the training of the hero you started the run with, track by track, or at their own if that is higher. */
  function trainEntry(rid) {
    const all = R && R.runnerUpgrades;
    const own = (all && all[rid]) || null;
    const st = R && R.startRunner;
    if (!st || rid === st) return own;
    const lead = (all && all[st]) || null;
    if (!lead) return own;
    const out = Object.assign({}, own || {});
    for (const k of ['atk', 'spc', 'ult']) out[k] = Math.max(num(own && own[k], 0), num(lead[k], 0));
    return out;
  }
  /** {atk, spc, ult} training levels of runner rid from the RunConfig's runnerUpgrades (all 0 without data). */
  function trainOf(rid) {
    const D = G.DATA;
    if (!R || !rid || !D || typeof D.trainLevels !== 'function') return TRAIN0;
    const ru = trainEntry(rid);
    return safe('trainLevels', D.trainLevels, D, ru || null) || TRAIN0;
  }
  function trainFxOf(rid) {
    const D = G.DATA;
    if (!R || !rid || !D || typeof D.trainFx !== 'function') return TRAINFX0;
    const ru = trainEntry(rid);
    return safe('trainFx', D.trainFx, D, ru || null) || TRAINFX0;
  }
  /** Boss HP × trainHpMult(ATTACK level) of the runner who will fight (1 untrained). */
  function trainHpFactor() {
    if (!R || !G.DATA || typeof G.DATA.trainHpMult !== 'function') return 1;
    const t = trainOf(R.runnerId);
    if (!t.atk && !t.spc) return 1;
    return num(safe('trainHpMult', G.DATA.trainHpMult, G.DATA, t.atk, t.spc), 1);
  }
  /** Training on a button weapon's freshly built stats (w.trainTrack 'atk' | 'spc', w.trainLv 1..10). Called after applyVariant. */
  function applyTraining(w) {
    if (!w || !w.stats || !w.trainTrack || !(w.trainLv > 0) || !G.DATA || typeof G.DATA.trainEffect !== 'function') return w;
    const fx = safe('trainEffect', G.DATA.trainEffect, G.DATA, w.trainTrack, w.trainLv);
    if (!fx) return w;
    const st = w.stats, dm = num(fx.damageMult, 1), cm = num(fx.cooldownMult, 1);
    for (let i = 0; i < TRAIN_DMG_KEYS.length; i++) { const k = TRAIN_DMG_KEYS[i]; if (typeof st[k] === 'number') st[k] *= dm; }
    if (typeof st.cooldown === 'number') st.cooldown *= cm;
    st.trainLv = w.trainLv;
    st.trainDmgMult = dm;
    return w;
  }
  /** The SPECIAL floor's training factor: SPECIAL training's cooldownMult on a trained runner's own SPECIAL weapon, else 1. */
  function trainSpecialFloorMult(w, wrld) {
    if (!w || (wrld && wrld.isShade) || w.trainTrack !== 'spc' || !(w.trainLv > 0) || !G.DATA || typeof G.DATA.trainEffect !== 'function') return 1;
    const fx = safe('trainEffect', G.DATA.trainEffect, G.DATA, 'spc', w.trainLv);
    return clamp(num(fx && fx.cooldownMult, 1), 0.5, 1);
  }
  // the damage keys of w.stats that training multiplies (ECONOMY §6.2 + the §10 E3 probe: besides damage and dps, the
  // poison / burn / shock / chain / arc / spear / boss-hit amounts that some button weapons deal outside them)
  const TRAIN_DMG_KEYS = ['damage', 'dps', 'poisonDps', 'burnDps', 'shockDamage', 'chainDamage', 'arcDamage', 'spearDamage', 'bossDamage'];
  function starterFloor() {
    const c = R && R.cfg ? R.cfg.starterBossDmgFloor : null;
    return num(c != null ? c : dget('GACHA.starterBossDmgFloor', 1.4), 1.4);
  }
  /** DUEL §4.4: the RunConfig relic of a runner's button ({...variantDef, refine}) or null. */
  function cfgVariant(rid, button) {
    const v = R && R.cfg && R.cfg.variants && R.cfg.variants[rid];
    const d = v && v[button];
    if (!d) return null;
    const id = typeof d === 'string' ? d : d.id;
    const base = dget('VARIANTS.' + id, null);
    if (!base && typeof d === 'string') return null;
    return Object.assign({}, base || {}, typeof d === 'object' ? d : {}, { id });
  }
  /** DUEL §4.4: the relic's mods on top of the freshly built w.stats (a no-op without w.variant). Called after every rebuild. */
  function applyVariant(w) {
    if (!w || !w.variant || !w.stats) return w;
    const v = w.variantDef || dget('VARIANTS.' + w.variant, null);
    if (!v) return w;
    const m = v.mods || {};
    const st = w.stats;
    const rf = clamp(Math.floor(num(w.refine, 0)), 0, num(dget('GACHA.dupes.refineCap', 4), 4));
    const dm = num(m.damageMult, 1) * (1 + num(dget('GACHA.dupes.refineDmg', 0.04), 0.04) * rf);
    if (typeof st.damage === 'number') st.damage *= dm;
    if (typeof st.dps === 'number') st.dps *= dm;
    if (typeof st.cooldown === 'number') st.cooldown *= num(m.cooldownMult, 1);
    if (typeof st.speed === 'number') st.speed *= num(m.speedMult, 1);
    if (typeof st.area === 'number') st.area *= num(m.areaMult, 1);
    if (typeof st.radius === 'number' && typeof st.area !== 'number') st.radius *= num(m.areaMult, 1);
    if (num(m.countAdd, 0)) st.count = num(st.count, 1) + num(m.countAdd, 0);
    if (num(m.pierceAdd, 0)) st.pierce = num(st.pierce, 0) + num(m.pierceAdd, 0);
    if (num(m.critAdd, 0)) st.critAdd = num(st.critAdd, 0) + num(m.critAdd, 0);
    st.variant = w.variant;
    return w;
  }
  /** DUEL §4.6: puts the RunConfig relics on runner rid's two button weapons. */
  function equipVariants(rid) {
    const def = runnerDef(rid);
    const BT = def && def.buttons;
    if (!BT) return;
    const tl = trainOf(rid);
    ['attack', 'special'].forEach(b => {
      const vd = cfgVariant(rid, b);
      const w = BT[b] ? R.weapons.find(q => q.id === BT[b]) : null;
      if (!w) return;
      // ECONOMY §6.2: the runner's ATTACK / SPECIAL training rides on the weapon object (re-applied by every refreshWeaponStats)
      const tk = b === 'attack' ? 'atk' : 'spc';
      w.trainTrack = tk; w.trainLv = num(tl[tk], 0);
      if (!vd) { w.variant = null; w.variantDef = null; w.refine = 0; refreshWeaponStats(w); return; }
      w.variant = vd.id; w.variantDef = vd; w.refine = clamp(Math.floor(num(vd.refine, 0)), 0, 4);
      refreshWeaponStats(w);
    });
  }

  /* ================================================================== weapons owned by the runner */
  const SLOT_ORDER = { A: 0, B: 1, C: 2, D: 3 };
  function makeWeapon(id, level, evolved, opts) {
    const E = dget('EVOLUTIONS', {});
    if (E[id] && E[id].base) { id = E[id].base; evolved = true; }
    const def = weaponDef(id);
    const evoId = def && def.evolution ? def.evolution.id : null;
    // GODS §1.2: a weapon's slot is its slot in the holding runner's kit (a shared passive can fill C or D for a
    // gacha-only runner while its owner keeps it in B), so two weapons never share a slot letter
    const rid = opts && opts.rid ? opts.rid : (R ? R.runnerId : null);
    let slot = def ? def.slot : null;
    if (def && rid && G.DATA && typeof G.DATA.slotFor === 'function') { const sf = safe('slotFor', G.DATA.slotFor, G.DATA, rid, id); if (sf) slot = sf; }
    const w = { id, level: clamp(Math.floor(num(level, 1)), 1, def ? num(def.maxLevel, 5) : 5), evolved: !!(evolved && evoId), timer: 0.3, stats: null, mem: {}, slot, def, evoId, variant: null, refine: 0 };
    // DUEL §4.4: a Shade ({noVariant: true}) carries the plain weapon; the runner's relics are put on in takeReins
    if (opts && opts.variant && !opts.noVariant) { w.variant = opts.variant.id; w.variantDef = opts.variant; w.refine = num(opts.variant.refine, 0); }
    // ECONOMY §6.2: a button weapon of the live runner carries its training (a Shade's {noVariant} copy never does)
    if (!(opts && opts.noVariant) && R && rid && rid === R.runnerId) {
      const BT = (runnerDef(rid) || EMPTY).buttons;
      const tk = BT ? (BT.attack === id ? 'atk' : BT.special === id ? 'spc' : null) : null;
      if (tk) { w.trainTrack = tk; w.trainLv = num(trainOf(rid)[tk], 0); }
    }
    refreshWeaponStats(w);
    return w;
  }
  function refreshWeaponStats(w) {
    let st = null;
    if (G.DATA && G.DATA.weaponStats) st = safe('weaponStats', G.DATA.weaponStats, G.DATA, w.id, w.level, w.evolved);
    w.stats = st || { damage: 10, cooldown: 1, speed: 600, pierce: 0, radius: 6, count: 1, area: 60, range: 520, tick: 0.5, duration: 2 };
    w.kind = w.evolved && w.evoId ? w.evoId : w.id;
    applyVariant(w);
    applyTraining(w);   // ECONOMY §6.2: after the relic, on every rebuild (make, level-up, evolution, relic equip)
  }
  function weaponImpl(w) {
    const I = G.WEAPONS_IMPL;
    if (!I || typeof I !== 'object') return null;
    return (w.evolved && w.evoId && I[w.evoId] && !I[w.evoId].__shared ? I[w.evoId] : null) || I[w.id] || (w.evoId ? I[w.evoId] : null) || null;
  }
  function findWeapon(id) {
    if (!R) return null;
    for (let i = 0; i < R.weapons.length; i++) if (R.weapons[i].id === id) return R.weapons[i];
    return null;
  }
  function sortWeapons() { R.weapons.sort((a, b) => num(SLOT_ORDER[a.slot], 9) - num(SLOT_ORDER[b.slot], 9)); }
  function resetWeapon(w, wrld) {
    const impl = weaponImpl(w);
    if (impl && impl.reset) safe('weapon.reset:' + w.id, impl.reset, impl, w, wrld || W);
  }
  /** Sets a weapon of the current runner to a level (0 removes it); returns the weapon or null. */
  function setWeaponLevel(id, level, evolved) {
    const E = dget('EVOLUTIONS', {});
    if (E[id] && E[id].base) { id = E[id].base; evolved = true; }
    const def = weaponDef(id);
    if (!def) return null;
    let w = findWeapon(id);
    level = Math.floor(num(level, 1));
    if (level <= 0) {
      if (w) {
        R.weapons.splice(R.weapons.indexOf(w), 1);
        // weapons.js tags what it makes with weapon: <base id> (Shade and Borrowed Gift copies carry shade/borrowed)
        const mine = o => o._weapon === w || (o.weapon === w.id && !o.shade && !o.borrowed);
        compact(R.allies, a => !mine(a));
        compact(R.pshots, p => !mine(p));
        markButtons();
      }
      return null;
    }
    if (!w) {
      const OS = R.oathSlotA;
      if (OS && OS.id === id && OS.rid === R.runnerId) { level = Math.max(level, OS.level); R.oathSlotA = null; }
      w = makeWeapon(id, level, evolved); R.weapons.push(w); sortWeapons(); markButtons();
    }
    else {
      w.level = clamp(level, 1, num(def.maxLevel, 5));
      if (evolved != null) w.evolved = !!(evolved && w.evoId);
      refreshWeaponStats(w);
    }
    resetWeapon(w, W);
    return w;
  }
  function slotLevels() {
    const out = {};
    for (let i = 0; i < R.weapons.length; i++) { const w = R.weapons[i]; if (w.slot) out[w.slot] = { id: w.id, level: w.level, evolved: w.evolved }; }
    return out;
  }

  /* ================================================================== abilities */
  function makeAbility(rid, charged) {
    const def = runnerDef(rid);
    const ad = def && def.ability ? (abilityDef(def.ability.id) || def.ability) : null;
    if (!ad) return null;
    return { id: ad.id, runnerId: rid, name: ad.name || ad.id, charge: charged ? 1 : 0, active: false, timeLeft: 0, mem: {}, def: ad };
  }
  function abilityImpl(a) { const I = G.ABILITIES_IMPL; return a && I && typeof I === 'object' ? I[a.id] || null : null; }
  function useAbility() {
    if (!R || R.ended || R.modal || busySeq() || R.runnerDead || proLocked('ability')) return false;
    // PLAYTEST1 §5.1: a second press during the sequence skips the wind-up (no deny shake); it never casts twice
    if (R.ultSeq) { skipUltSeq(); return false; }
    const a = R.ability;
    if (!a || a.charge < 1) return false;
    const impl = abilityImpl(a);
    if (!impl || typeof impl.use !== 'function') return false;
    if (ultSeqAllowed()) return startUltSeq(a);
    const ok = safe('ability.use:' + a.id, impl.use, impl, a, W);
    if (ok) { ultSuccess(a); return true; }
    return false;
  }
  /** The ultimate's success effects (today's instant path, or the sequence's release). */
  function ultSuccess(a) {
    a.charge = 0;
    R.abilityUses++;
    // weapons.js plays ability_<runnerId> itself (its use() wrapper)
    R.runner.anim = 'ability'; R.runner.animT = 0;
    // RESTYLE §5 "ULTIMATE cast"
    const r = R.runner;
    const red = ultReduced();   // PLAYTEST1 §5.3a: reduced motion casts with no zoom and no slow
    juice('ultCast', { x: r.x, y: r.y, alt: 40, noZoom: red, noSlow: red });
    addEffect('shockwave', r.x, r.y, { life: 0.6, r: 160, ground: true, tag: String(UA('runners.' + R.runnerId + '.sound', '') || ''), who: R.runnerId, col: runnerColor(R.runnerId)[0], reduced: red });
    sfx('ult_cast', panOpts(r.x, r.y));
    R.tally.ults++;
    emit({ type: 'ultimate', runnerId: R.runnerId });
  }
  /* ---- PLAYTEST1 §5.1: the ULTIMATE sequence (wind-up, release at 0.28 s, follow-through to 0.70 s) */
  function UA(k, d) { return dget('ULT_ANIM.' + k, d); }
  function ultSeqAllowed() {
    if (S.ultAnim === false) return false;
    if (setting('ultAnim', true) === false || setting('ultAnim', true) === 'off') return false;
    const du = R.duel;
    if (du && du.phase && du.phase !== 'off' && du.phase !== 'fight') return false;
    return true;
  }
  function ultReduced() { return !!S.reducedMotion || setting('shake', 'on') === 'off'; }
  function startUltSeq(a) {
    const r = R.runner;
    const T = num(UA('sec', 0.7), 0.7), rel = num(UA('releaseAt', 0.28), 0.28);
    const reduced = ultReduced();
    R.ultSeq = { rid: R.runnerId, a, t: 0, T, releaseAt: rel, fired: false, k: 0, u: 0, reduced, skipT: null, fx: null };
    a.charge = 0;   // spent at the press (refunded if the release finds nothing valid)
    if (r.invuln !== true) {
      const was = num(r.invuln, 0), isec = num(UA('iframeSec', 0.85), 0.85);
      r.invuln = Math.max(was, isec);
      // the ultimate's own i-frames do not blink (the pose is the tell); a longer hit / Turning invulnerability still does
      if (isec >= was) R.ultInvulnUntil = R.t + isec;
    }
    R.ultSeq.fx = addEffect('ult_burst', r.x, r.y, { life: T, release: rel / T, r: 120, h: 40, color: runnerColor(R.runnerId)[0], reduced, follow: r });
    sfx('ult_windup', Object.assign({ runnerId: R.runnerId }, panOpts(r.x, r.y)));
    emit({ type: 'ult_seq', phase: 'start', runnerId: R.runnerId });
    warmRunnerSets(R.runnerId);
    return true;
  }
  /** The canvas tap / a second ULTIMATE press: in the wind-up, release now; in the hold, end the cut-in banner early. */
  function skipUltSeq() {
    const q = R && R.ultSeq;
    if (!q) return false;
    if (!q.fired) { q.t = Math.max(q.t, q.releaseAt); return true; }
    if (q.skipT == null) q.skipT = q.t;
    return true;
  }
  function ultRelease(q) {
    q.fired = true;
    const a = q.a, b0 = R.boss && !R.boss.defeated ? R.boss : null;
    R.ultLand = b0 ? { uid: b0.uid, hp: b0.hp, me: R.runner.hp, t: R.t } : null;
    const impl = abilityImpl(a);
    const ok = R.ability === a && impl && typeof impl.use === 'function' ? safe('ability.use:' + a.id, impl.use, impl, a, W) : false;
    if (!ok) {
      a.charge = 1;
      R.ultSeq = null;
      deny('ultimate');
      emit({ type: 'ult_seq', phase: 'end', runnerId: q.rid, denied: true });
      return;
    }
    ultSuccess(a);
    const r = R.runner;
    // the sequence's 'ult' keys replace the old 'ability' pose: back to the run cycle after the follow-through (no cold
    // 'ability' sprites after the sequence; PLAYTEST1 §5.1, §4.3)
    if (r.anim === 'ability') { r.anim = 'run'; r.animT = 0; r.animHold = null; }
    addEffect('ult_release', r.x, r.y, { life: num(UA('ring.sec', 0.25), 0.25), r: num(UA('ring.r', 140), 140), ground: true, color: runnerColor(q.rid)[0], reduced: q.reduced });
    emit({ type: 'ult_seq', phase: 'release', runnerId: q.rid });
  }
  function updateUltSeq(dt) {
    const q = R.ultSeq;
    if (!q) return;
    if (q.rid !== R.runnerId || R.ended) { R.ultSeq = null; return; }
    q.t += dt;
    if (!q.fired && q.t >= q.releaseAt - 1e-9) { if (R.modal) return; ultRelease(q); if (!R.ultSeq) return; }
    const keys = UA('keys', [0, 0.12, 0.28, 0.45]) || [0, 0.12, 0.28, 0.45];
    let k = 0;
    for (let i = 1; i < keys.length; i++) if (q.t >= keys[i]) k = i;
    const k0 = num(keys[k], 0), k1 = k + 1 < keys.length ? num(keys[k + 1], q.T) : q.T;
    q.k = k; q.u = clamp01((q.t - k0) / Math.max(0.01, k1 - k0));
    if (q.fx) { q.fx.x = R.runner.x; q.fx.y = R.runner.y; q.fx.age = Math.max(num(q.fx.age, 0), q.t); }   // ANIM REPAIR (effects): the light follows the sequence's own clock (the world runs slower in the wind-up, so it used to burst 0.18 s after the release)
    if (q.t >= q.T || (R.turning && q.fired)) {
      R.ultSeq = null;
      emit({ type: 'ult_seq', phase: 'end', runnerId: q.rid });
    }
  }
  /** The ultimate wind-up's sim-time multiplier (ULT_ANIM.slow, none under reduced motion). */
  function ultSlowMult() {
    const q = R && R.ultSeq;
    if (!q || q.fired || q.reduced) return 1;
    return q.t < num(UA('slow.sec', 0.28), 0.28) ? clamp(num(UA('slow.mult', 0.35), 0.35), 0.05, 1) : 1;
  }
  /** The ultimate's camera zoom: up to ULT_ANIM.zoom[0] over zoom[1] s, held to zoom[2] s, back to 1 by the end. */
  function ultZoom() {
    const q = R && R.ultSeq;
    if (!q || q.reduced) return 1;
    const Zc = UA('zoom', [1.15, 0.12, 0.42]) || [1.15, 0.12, 0.42];
    const pk = num(Zc[0], 1.15), up = num(Zc[1], 0.12), hold = num(Zc[2], 0.42), t = q.t;
    if (t < up) return 1 + (pk - 1) * smooth(clamp01(t / up));
    if (t < hold) return pk;
    return 1 + (pk - 1) * (1 - smooth(clamp01((t - hold) / Math.max(0.01, q.T - hold))));
  }
  function runnerColor(id) {
    const pal = dget('RUNNERS.' + id + '.palette', null) || EMPTY;
    const c1 = pal.banner || pal.cloth || pal.cloak || pal.cuirass || '#E8453C';
    const c2 = pal.cloak && pal.cloak !== c1 ? pal.cloak : (pal.cuirassDark || pal.skirt || '#7A1E28');
    return [c1, c2];
  }
  /** §4.1 / §5.3 pre-warm: the runner's 16 run frames and 4 ultimate keys at the road scale. */
  function warmRunnerSets(id) {
    if (!HAS_DOM || !G.ART || typeof G.ART.warmRunner !== 'function' || !id) return;
    const px = Math.round(num(S.lay && S.lay.kR, 1) * S.dpr * 4) / 4;
    const key = id + '@' + px;
    const W0 = S.warmedRunners || (S.warmedRunners = {});
    if (W0[key]) return;
    W0[key] = true;
    safe('ART.warmRunner', G.ART.warmRunner, G.ART, id, 'ult', px);
    // the ultimate's zoom punch (ULT_ANIM.zoom[0], 1.15) can push the runner into the next sprite bucket: warm the ult keys
    // and the run cycle there too, so the punch and the frames after it draw from the cache (PLAYTEST1 §4.3)
    const zk = Math.max(1, num((UA('zoom', null) || [1.15])[0], 1.15));
    if (zk > 1.001) {
      const pz = Math.round(px * zk * 4) / 4;
      safe('ART.warmRunner', G.ART.warmRunner, G.ART, id, 'ult', pz);
      safe('ART.warmRunner', G.ART.warmRunner, G.ART, id, 'run', pz);
    }
  }

  /* ================================================================== worlds and the boss plan (PLAYTEST2 item 12, PLAYTEST3 C2) */
  function canBeBoss(id) { return !!bossDef(id) && dget('BOSS_BAG.never', ['alkaios']).indexOf(id) < 0; }
  function worldRow(id) {
    const w = typeof G.DATA.worldOf === 'function' ? safe('worldOf', G.DATA.worldOf, G.DATA, id || (R && R.worldId)) : null;
    return w || { id: 'world', name: '', stages: 5, biomes: [], diff: { hp: 1, dmg: 1, budget: 1 }, clear: { coins: 0, threads: 0 } };
  }
  function stagesN() { return Math.max(1, num(worldRow().stages, 5)); }
  function finalStage(n) { return !!R && n >= stagesN(); }
  function worldDiff(k) { return Math.max(0.1, num((worldRow().diff || EMPTY)[k], 1)); }
  /** The whole run's bosses, one per stage, drawn once from the run's own stream (R.bossRng): the order depends on the seed alone. */
  function drawPlan() {
    const w = worldRow(), n = stagesN();
    let q = null;
    if (typeof G.DATA.worldPlan === 'function') q = safe('worldPlan', G.DATA.worldPlan, G.DATA, { worldId: w.id, startRunner: R.startRunner, firstRunEver: R.firstRunEver, lastOpener: R.lastOpener, rng: R.bossRng });
    q = Array.isArray(q) ? q.filter(id => !!bossDef(id)) : [];
    if (Array.isArray(R.cfg.bossOrder)) {   // tests only: the rivals in this order, then the final boss
      const own = R.cfg.bossOrder.filter(id => canBeBoss(id) && id !== R.startRunner && id !== w.final).slice(0, n - 1);
      const rest = q.filter(id => id !== w.final && own.indexOf(id) < 0);
      q = own.concat(rest).slice(0, n - 1).concat(bossDef(w.final) ? [w.final] : []);
    }
    // the rival who holds a stage changes places with the one drawn there (no random number is used)
    const H = R.cfg.holds || EMPTY;
    R.holds = {};
    for (let i = 0; i < q.length; i++) {
      const h = H[i + 1], last = i === n - 1;
      if (!h || (last ? h.id !== w.final : !canBeBoss(h.id) || G.DATA.rivalsOf(w.id, R.startRunner).indexOf(h.id) < 0 || h.id === R.startRunner || h.id === w.final)) continue;
      const j = q.indexOf(h.id);
      if (j >= 0) q[j] = q[i];
      q[i] = h.id;
      R.holds[i + 1] = { id: h.id, hp: clamp(num(h.hp, 1), 0.05, 1) };
    }
    R.plan = q; R.planState = [];
    R.opener = q[0] || null;
    emit({ type: 'boss_order', opener: R.opener, first: !!R.firstRunEver, stages: n });
  }
  function planBoss() {
    if (!R.plan) drawPlan();
    R.plannedBoss = R.plan[R.leg - 1] || null;
    emitBossPlanned();
  }
  /** Debug: the chosen boss comes on this stage; if the plan had it later, the two change places. */
  function forceNextBoss(id) {
    if (!R || !bossDef(id)) return false;
    const i = R.leg - 1, j = R.plan.indexOf(id);
    if (j > i) R.plan[j] = R.plan[i];
    R.plan[i] = id;
    R.plannedBoss = id;
    emitBossPlanned();
    return true;
  }
  /** HudState.plan: a later rival stays unknown to the player; the last one is always given. */
  function planHud() {
    const n = stagesN(), out = [];
    for (let i = 0; i < n; i++) {
      const st = (R.planState && R.planState[i]) || (i === R.leg - 1 ? 'now' : 'ahead');
      const hd = R.holds[i + 1] || null;   // known from the last run
      out.push({ state: st, bossId: st !== 'ahead' || i === n - 1 || hd ? (R.plan && R.plan[i]) || null : null, held: hd ? hd.hp : 0 });
    }
    return out;
  }
  /** DUEL §2.1: the UI pre-renders the stare-down faces for the coming boss. */
  function emitBossPlanned() {
    if (!R || !R.plannedBoss) return;
    const bd = bossDef(R.plannedBoss);
    const key = R.plannedBoss + '|' + R.runnerId + '|' + R.leg;
    if (R.plannedKey === key) return;
    R.plannedKey = key;
    emit({ type: 'boss_planned', bossId: R.plannedBoss, runnerId: R.runnerId, leg: R.leg, n: R.leg, bossRunnerId: bd && bd.runner ? bd.runner : R.plannedBoss });
  }

  /* ================================================================== legs, biomes and events (DESIGN §8) */
  function biomeFor(n) {
    const w = worldRow();
    if (typeof G.DATA.stageBiome === 'function') { const b = safe('stageBiome', G.DATA.stageBiome, G.DATA, w.id, n); if (b && b.id) return b; }
    const B = dget('BIOMES', [{ id: 'argos', name: 'Argos', events: [] }]);
    return B[(n - 1) % B.length];
  }
  /** A new stage: its road length, biome and events (PLAYTEST3: a stage is never retried; a lost heart plays on). */
  function setupLeg(n, fromTurning) {
    R.leg = n;
    R.legStart = R.distance;
    R.legRoad = 0;
    R.legLen = G.DATA.legLength ? G.DATA.legLength(n, R.firstRunEver) : Math.min(2600, 1400 + 200 * (n - 1));
    R.warned = false;
    R.warnT = 0;
    R.stage = 'road';
    R.mercyUsed = 0;
    R.boomRampT = 99;
    R.pickN = 0;   // PLAYTEST2 I11.3: the ambrosia cap is per stage (Hades' Helm, cheatDeathUsed, is once per run)
    const prev = R.biome;
    R.biome = biomeFor(n);
    if (fromTurning && prev && prev.id !== R.biome.id) { R.biomeFrom = prev.id; R.biomeBlendT = 0; }
    else { R.biomeFrom = null; R.biomeBlendT = 99; }
    marchSheet(n);   // ROAD
    R.events = rollEvents(n);
    foxRollLeg();   // GODS §4.3
    R.statsDirty = true;
    resetDuel();
    emit({ type: 'biome', biomeId: R.biome.id });
  }
  function eventType(id) { const e = dget('EVENTS.' + id, null); return e ? e.type : null; }
  function rollEvents(n) {
    if (marchOn()) { const L = marchEvents(n); if (L) return L; }   // ROAD
    const EV = dget('EVENTS', {}), ER = dget('EVENT_RULES', {}), order = dget('EVENT_ORDER', Object.keys(EV));
    const at = Array.isArray(ER.at) ? ER.at : [0.25, 0.5, 0.75];
    const hazards = ER.hazardTypes || ['hazard'], gifts = ER.giftTypes || ['gift'];
    const forced = (ER.forced || {})[R.biome && R.biome.id];
    const out = [];
    let last = R.lastEventType || null, giftN = 0;
    for (let i = 0; i < at.length; i++) {
      const dAt = R.distance + at[i] * R.legLen;
      let id = null;
      if (forced && Math.abs(num(forced.at, -1) - at[i]) < 1e-6 && EV[forced.id]) id = forced.id;
      else {
        const cands = [];
        let tot = 0;
        for (let k = 0; k < order.length; k++) {
          const eid = order[k];
          const ty = eventType(eid);
          if (ER.noHazardsInARow !== false && hazards.indexOf(last) >= 0 && hazards.indexOf(ty) >= 0) continue;
          if (i === at.length - 1 && giftN < num(ER.minGiftsPerLeg, 1) && gifts.indexOf(ty) < 0) continue;
          if (forced && forced.id === eid) continue;
          let wgt = 0;
          try { wgt = G.DATA.eventWeight ? G.DATA.eventWeight(eid, R.biome.id, dAt, R.worldId) : num(EV[eid].weight, 1); } catch (err) { wgt = 0; }
          if (wgt > 0) { cands.push([eid, wgt]); tot += wgt; }
        }
        if (cands.length) {
          let x = R.rng() * tot;
          id = cands[cands.length - 1][0];
          for (let k = 0; k < cands.length; k++) { x -= cands[k][1]; if (x < 0) { id = cands[k][0]; break; } }
        }
      }
      if (!id) continue;
      const ty = eventType(id);
      if (gifts.indexOf(ty) >= 0) giftN++;
      last = ty;
      out.push({ at: at[i], id, fired: false });
    }
    R.lastEventType = last;
    return out;
  }

  /* ================================================================== run start */
  function newRunner() {
    return { id: null, name: '', x: 0, y: 405, px: 0, py: 405, vx: 0, vy: 0, radius: num(dget('RUNNER_RULES.hitRadius', 16), 16), hp: 1, maxHp: 1, stats: {}, facing: 1, invuln: 0, blinkHz: 10, status: {}, shield: 0, shieldT: 0, freeMove: 0, pushX: 0, pushY: 0, anim: 'run', animT: 0, flashT: 0, zoneSlow: 0, isRunner: true };
  }
  /** Is this part of ROAD_MEMORY switched on? */
  function remembers(k) { return dget('ROAD_MEMORY.on.' + k, false) === true; }
  /** What this run did, for the deeds and the records: plain counts, never read by the simulation. */
  function newTally() { return { flying: 0, jumps: 0, dodges: 0, clashes: 0, breaks: 0, ults: 0, evos: 0, cleanM: 0, spent: 0, kinds: {} }; }
  /** The unhurt stretch under way counts up to this moment. */
  function tallyClean() { const m = R.distance - R.hurtDist; if (m > R.tally.cleanM) R.tally.cleanM = Math.floor(m); }
  function tallyOut() {
    if (R.prologue) return null;
    tallyClean();
    const o = Object.assign({}, R.tally, { cleared: num(R.jumpClears, 0), road: Math.floor(Math.min(roadPos(), R.distance)), streak: R.streak.best, surges: R.surge.felled });
    delete o.kinds;
    for (const k in R.tally.kinds) o['k_' + k] = R.tally.kinds[k];
    return o;
  }
  /** Who beat the runner in this run, at which stage, with the health each had left; a finisher under way counts already. */
  function lossOf(d, b) { return { id: d.bossId, stage: R.leg, hp: clamp01(b.hp / Math.max(1, b.maxHp)) }; }
  function lossesOut() {
    const L = R.losses.slice(), d = R.death;
    if (d && d.kind === 'boss' && d.phase === 'kill' && R.boss) L.push(lossOf(d, R.boss));
    return L;
  }
  function startRun(cfg) {
    if (!G.DATA) { warn('startRun', 'G.DATA is missing; cannot start a run'); return false; }
    cfg = cfg || {};
    // RESUME: a run picked up again keeps the config it started with; only the settings are today's
    const rz = cfg.resume && !cfg.prologue ? cfg.resume : null;
    if (rz) cfg = Object.assign({}, rz.cfg, { seed: rz.seed, startRunner: rz.startRunner, worldId: rz.worldId, settings: cfg.settings, autopilot: cfg.autopilot });
    if (!cfg.prologue) restoreProFlags();   // a run that starts over a prologue: its session flags go back first
    if (R && !R.ended) { cleanupLoops(); }
    // drop the art caches the last run built before this one builds its sprites (pairs with art's trimCaches)
    const DD = G.DATA;
    const sv = getSave();
    const worldId = worldRow(cfg.worldId || (typeof DD.startWorld === 'function' ? safe('startWorld', DD.startWorld, DD, sv) : null)).id;
    if (S.lastWorld !== worldId) { S.lastWorld = worldId; S.warmedEnemies = {}; }
    if (G.ART && typeof G.ART.trimCaches === 'function') safe('ART.trimCaches', G.ART.trimCaches, G.ART, { world: worldId });
    readSettings(cfg);
    const base = safe('runConfigStats', DD.runConfigStats, DD, {}) || {};
    const cs = Object.assign({}, base, cfg.stats || {});
    let seed = cfg.seed != null ? cfg.seed : S.nextSeed != null ? S.nextSeed : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
    seed = (num(Number(seed), 1) >>> 0) || 1;
    S.nextSeed = null;
    const runsPlayed = cfg.runsPlayed != null ? num(cfg.runsPlayed, 0) : sv ? num(sv.runsPlayed, num(sv.stats && sv.stats.runs, 0)) : 0;
    const firstRunEver = cfg.firstRunEver != null ? !!cfg.firstRunEver : runsPlayed === 0;
    const startRunner = runnerDef(cfg.startRunner) ? cfg.startRunner : DD.FIRST_RUNNER || 'alkaios';
    const met = Array.isArray(cfg.metRunners) ? cfg.metRunners.slice() : (sv && Array.isArray(sv.met) ? sv.met.slice() : [DD.FIRST_RUNNER || 'alkaios']);
    const seenB = Object.assign({}, (sv && sv.seenBetrayal) || {}, cfg.seenBetrayal || {});
    const rng = DD.makeRng ? DD.makeRng(seed) : Math.random;
    R = {
      cfg, seed, rng, cfgStats: cs, runnerUpgrades: cfg.runnerUpgrades || (sv && sv.runnerUpgrades) || {},
      met, metAtStart: met.slice(), seenBetrayal: seenB, firstRunEver, runsPlayed,
      t: 0, timeSec: 0, stepId: 0, distance: 0, leg: 1, legStart: 0, legRoad: 0, legLen: 1400, stage: 'road', warned: false, warnT: 0,
      runner: newRunner(), runnerId: null, level: 1, xp: 0, coins: 0, kills: 0, chain: [], chainSpans: [], shades: [], blessings: {}, weapons: [], ability: null,
      rerolls: Math.max(0, Math.floor(num(cs.rerolls, num(dget('LEVELUP.baseRerolls', 2), 2)))), revives: Math.max(0, Math.floor(num(cs.revives, 0))), turnings: 0,
      // PLAYTEST2 item 12: the run's boss order (its own random stream), the opener, and the last boss beaten (§4.2 floors)
      startRunner, bossRng: DD.makeRng ? DD.makeRng((seed ^ num(dget('BOSS_BAG.rngSalt', 0xB055), 0xB055)) >>> 0) : Math.random, opener: null,
      // PLAYTEST3 C2: the world, its plan (one boss per stage, the final boss last) and what became of each
      worldId: null, plan: null, planState: [], beaten: [], holds: {}, losses: [],
      // PLAYTEST3 C1: three hearts; the death and victory sequences
      hearts: Math.max(1, Math.floor(num(dget('HEARTS.max', 3), 3))), heartsMax: Math.max(1, Math.floor(num(dget('HEARTS.max', 3), 3))), heartsLost: 0, heartsGained: 0,
      death: null, victory: null, boom: null, boomRampT: 99, flung: [], finalHpLeft: null,
      lastOpener: cfg.lastOpener !== undefined ? cfg.lastOpener : (sv && sv.lastOpener) || null, lastBoss: null, bossSpawnsRefused: 0,
      plannedBoss: null, boss: null, biome: null, biomeFrom: null, biomeBlendT: 99, lastEventType: null, events: [],
      enemies: [], eshots: [], pshots: [], allies: [], pickups: [], tgs: [], zones: [], rings: [], fx: [], nums: [], incoming: [], banners: [],
      buffs: [], instances: {}, tgLog: [], tempo: {}, uid: 1, enemyCount: 0, delayed: [], props: {},
      // PLAYTEST1: spawn sides (§1.3), the aim (§6), the ultimate sequence (§5.1), interpolation (§4.2)
      spawnStats: { ahead: 0, behind: 0, inPlace: 0 }, aim: null, ultSeq: null, scrollXPrev: 0, tPrev: 0, chevrons: 0, scrollXDraw: 0, tDraw: 0, phaseDraw: 0,
      dir: { budget: 0, pending: null, pendingCost: 0, pendingT: 0, roadTime: 0, surgeLeft: 0, rampT: 99, pauseT: 0, ambushLead: 0 },
      offers: [], urns: [], offerDelay: 0, choices: null, choiceOffer: null, levelEase: -1,
      modal: null, turning: null, nameCard: null,
      cut: null, cutClock: 0, cutPrev: 0,   // BOSSES2 PA: the duel scene that is playing, and how long scenes have run so far (for drawing only)
      trauma: 0, killTrauma: 0, hitstop: 0, flash: 0, slow: 1, scroll: 0, scrollX: 0,
      runnerDead: false, killedBy: null, ended: false, result: null,
      autopilot: !cfg.prologue && !!cfg.autopilot, ap: { frame: 0, tx: null, ty: null, safeY: null, abilityT: 0, pickT: 0 }, manualT: 0,
      storm: 0, stormT: 0, bridge: 0, bridgeT: 0, amphoraT: 0, ambushT: 0, oasisRegenT: 0, sirens: null, giftBearer: false,
      mercyUsed: 0, mercyT: 0, cheatDeathUsed: false, mercyMinHp: firstRunEver, milestoneNext: num(dget('ROAD.milestoneEvery', 500), 500),
      coinsBy: { enemies: 0, bosses: 0, freeings: 0, milestones: 0, events: 0, chain: 0, surge: 0, other: 0 },
      // ONE MORE RUN: the surge's strength and the lines broken, the kill streak, the furthest place on this world's road
      surge: { rank: 0, felled: 0, line: null, bearer: null, tipT: 0 },
      streak: { n: 0, best: 0, left: 0, tier: 0, more: 0, word: 0, popT: -9 }, bestMark: { m: Math.max(0, num(cfg.bestRoad, 0)), passed: false, off: 0 },
      abilityUses: 0, statsDirty: true, musicTrack: null, bossIntroSeen: !!(cfg.seenBossIntro != null ? cfg.seenBossIntro : sv && sv.seenBossIntro),
      debugAuto: false, lastHurtT: -9, heartbeatT: 0, clewT: 0, prevPhase: null,
      // RESTYLE §5 juice, §3 buttons
      trBudget: num(dget('JUICE.regularTraumaMax', 0.25), 0.25), hsEnd: -9, hsActiveT: 0, zoom: 1, zoomVel: 0, zoomFx: null, zoomFy: null, zoomHold: null,
      flashCol: '#FFFFFF', flashRate: 3, hurtEdge: 0, slowT: 0, slowMult: 1, bossIntroT: 99, bossIntroB: null,
      // PLAYTEST2 item 11: HP really restored by source, the ambrosia drops (own random stream), the burst guard
      healed: { boss: 0, pickup: 0 }, pickN: 0, pickLastT: -99, pickDry: 0, pickSpawned: 0, pickTaken: 0, burst: null, safeT: -99, healT: 0, hurtT: 0, revivesUsed: 0,
      healthRng: DD.makeRng ? DD.makeRng((seed ^ num(dget('HEALTH.pickup.rngSalt', 0x4A11), 0x4A11)) >>> 0) : Math.random,
      // PLAYTEST2 item 13 (the jump) and item 5 (tap to move)
      jump: newJump(), tapMove: null,
      // GODS §4: the heart runner (scheduler state, the tracked fox, counters)
      fox: null, foxAt: null, foxEnd: null, foxCarry: false, foxPending: false, foxDryLegs: 0, foxDeferUntil: 0, foxWarnT: 0, foxLegN: 0, foxEventBusyT: -99, foxSpawns: 0, foxCatches: 0, foxEscapes: 0,
      btn: { attack: { held: false, queued: -1, fired: 0 }, special: { queued: -1, fired: 0 }, ultimate: { queued: -1 } }, special: null, fireLog: {}, shotLog: {},
      // DUEL §3.1 (the duel state machine) and §4.6 (the one-use offering of this run)
      duel: newDuel(), duelCam: null, offering: null,
      // ECONOMY §1: Fate Thread pickups. Their own random stream (the main R.rng() stream is untouched by thread code);
      fateRng: DD.makeRng ? DD.makeRng((seed ^ num(dget('GACHA.drops.rngSalt', 0x5F17), 0x5F17)) >>> 0) : Math.random,
      fate: 0, fateBy: { enemies: 0, bosses: 0 }, fateLeg: {}, fateDry: 0, fateSpawned: 0, fateFlushed: 0, fatePickT: [], trainHp: 1,
      tally: newTally(), hurtDist: 0, jumpClears: 0, forms: [],
      // TUTORIAL D.3: the prologue's own state (null in every normal run)
      prologue: cfg.prologue ? newPrologue(cfg.prologue) : null,
    };
    R.worldId = worldId;
    W.difficulty = null;   // the last run's world has its own numbers
    W.rng = R.rng;
    W.lastBoss = null;
    W.aim = null;
    S.runStepDowns = 0; S.phoneSlowN = 0; S.dprStepWanted = false;
    if (S.duelDprCap > 0) { S.duelDprCap = 0; applyDpr(); }
    W.runner = R.runner;
    W.enemies = R.enemies;
    W.projectiles = R.pshots;
    W.enemyShots = R.eshots; W.hostileShots = R.eshots; W.enemyProjectiles = R.eshots;
    W.allies = R.allies;
    W.pickups = R.pickups;
    W.telegraphs = R.tgs;
    W.zones = R.zones;
    W.rings = R.rings;
    W.boss = null;
    syncDuelWorld();
    if (rz) {
      let done = false;
      try { restoreRun(rz); done = true; } finally { if (!done) { R = null; W.boss = null; } }   // half a run is no run: the title's idle road again
      return true;
    }
    takeReins(startRunner, null);
    // DUEL §4.6: the one-use offering (used up as the run starts; the UI decrements the copy on charm_used)
    const charm = cfg.charm ? String(cfg.charm).replace(/^c:/, '') : null;
    if (charm && dget('BLESSINGS.' + charm, null)) { R.offering = charm; emit({ type: 'charm_used', blessingId: charm }); }
    R.chain.push(startRunner);
    R.chainSpans.push({ id: startRunner, from: 0, to: null });
    if (met.indexOf(startRunner) < 0) met.push(startRunner);
    if (R.prologue) { startPrologueRun(); return true; }
    setupLeg(1, false);
    planBoss();
    // Victor's Laurel: free level-ups at 0 m (DESIGN §11.3)
    const startLevel = Math.max(1, Math.floor(num(cs.startLevel, 1)));
    if (startLevel > 1) { R.level = startLevel; for (let i = 1; i < startLevel; i++) R.offers.push({ type: 'level' }); R.offerDelay = 0.6; }
    R.runner.hp = R.runner.maxHp;
    try { CAM().snap(R); } catch (err) { warn('CAM.snap', err); }
    if (G.SFX && typeof G.SFX.setWorld === 'function') safe('SFX.setWorld', G.SFX.setWorld, G.SFX, R.worldId);
    music('run');
    musicState();
    const row = worldRow();
    if (num(row.n, 1) > 1) banner(fmt(dget('UI_TEXT.worlds.banner', 'WORLD {n}: {NAME}'), { n: row.n, NAME: upper(row.name) }), 'whisper', 2.2);
    if (cfg.arrive) startArrival();
    warmWorld();
    S.acc = 0;
    return true;
  }
  /* ---- WORLDS D.3: a run that starts out of a portal */
  function AR(k, d) { return num(dget('ARRIVAL.' + k, d), d); }
  /** The first moment after a portal: the runner runs out of it by themselves, no input, nothing is spawned and nothing hurts. */
  function arriving() { return !!(R && R.arrive && R.arrive.t < AR('freeAt', 0.7)); }
  function startArrival() {
    const free = AR('freeAt', 0.7), WS = dget('WORLDS', []) || [], now = worldRow();
    let from = now;   // the world the portal comes from; its colour fills the screen
    for (let i = 0; i < WS.length; i++) { const nx = typeof G.DATA.nextWorld === 'function' ? G.DATA.nextWorld(WS[i].id) : null; if (nx && nx.id === now.id) from = WS[i]; }
    clearButtons();
    R.tapMove = null;
    R.arrive = { t: 0, x: R.runner.x - 10, y: R.runner.y, sx: R.scrollX, portal: from.portal || EMPTY };
    // the director's own pause only runs down once the runner is free
    R.dir.pauseT = Math.max(num(R.dir.pauseT, 0), Math.max(0, AR('noSpawn', 2.5) - free));
    sfx('portal_arrive');
    emit({ type: 'portal', phase: 'arrive', worldId: now.id });
  }
  function updateArrival(dt) {
    const a = R.arrive;
    a.t += dt;
    if (a.t >= Math.max(AR('sec', 1.6), AR('noSpawn', 2.5))) R.arrive = null;
  }
  /** A world with a roster of its own: its first two biomes, its foes and its final boss are built one per frame while the road is empty. */
  function warmWorld() {
    S.warmQ = null;
    const w = worldRow(), A = G.ART;
    if (!HAS_DOM || !A || !w.roster) return;
    const q = [];
    (w.biomes || []).slice(0, 2).forEach((id) => { if (typeof A.warmBiome === 'function') q.push(() => safe('ART.warmBiome', A.warmBiome, A, id)); });
    Object.keys(w.roster).sort((a, b) => num(w.roster[a].from, 0) - num(w.roster[b].from, 0)).forEach((id) => q.push(() => warmEnemyType(id)));
    if (w.final && typeof A.warmBoss === 'function') q.push(() => safe('ART.warmBoss', A.warmBoss, A, w.final));
    S.warmQ = q;
  }
  function warmTick() {
    const q = S.warmQ;
    if (!q || !R || R.ended || R.modal) return;
    const f = q.shift();
    if (f) f(); else S.warmQ = null;
  }
  /** Puts runner rid at the reins. carry: null at run start, else the hand-off carry {slots, evolvedA}. */
  function takeReins(rid, carry) {
    const def = runnerDef(rid);
    const r = R.runner;
    R.runnerId = rid;
    R.jump = newJump(); R.tapMove = null; R.burst = null;
    r.id = rid; r.name = def ? def.name : rid;
    r.status = {}; r.shield = 0; r.shieldT = 0; r.freeMove = 0; r.pushX = 0; r.pushY = 0; r.vx = 0; r.vy = 0; r.reflectT = 0;
    const vw = V().w;
    r.x = num(dget('CHARIOT.startX', 0.3), 0.3) * vw; r.y = num(dget('CHARIOT.startY', 405), 405);
    r.px = r.x; r.py = r.y;
    R.buffs.length = 0;
    R.weapons.length = 0;
    const slots = def && def.slots ? def.slots : {};
    const oath = oathFx(rid);
    const BT = def && def.buttons ? def.buttons : null;
    if (!carry) {
      const a = def && (def.startWeapon || slots.A);
      if (BT && (BT.attack || BT.special)) {
        // RESTYLE §3.1: a run starts with exactly the two mapped weapons (ATTACK and SPECIAL) at level 1; slot A only
        // when it is one of them (it keeps its oath start level then)
        [BT.attack, BT.special].forEach(wid => {
          if (!wid || !weaponDef(wid) || R.weapons.some(w => w.id === wid)) return;
          R.weapons.push(makeWeapon(wid, wid === a ? Math.max(1, num(oath.alkaiosStartLevel, 1)) : 1, false));
        });
      } else if (a) R.weapons.push(makeWeapon(a, Math.max(1, num(oath.alkaiosStartLevel, 1)), false));
      // DUEL §4.6: the oath start level is the start runner's slot-A level; a starter whose slot A is not a button
      // weapon (Penthesilea, ...) gets it when that weapon first joins her kit this leg
      const osl = Math.max(1, num(oath.alkaiosStartLevel, 1));
      R.oathSlotA = a && osl > 1 && !R.weapons.some(w => w.id === a) ? { rid, id: a, level: osl } : null;
    } else {
      const maxL = num(dget('HANDOFF.carry.slotMaxLevel', 5), 5);
      ['A', 'B', 'C', 'D'].forEach(sl => {
        const wid = slots[sl];
        if (!wid) return;
        const old = carry.slots[sl];
        let lvl = old ? old.level : 0;
        let evo = false;
        if (sl === 'A') {
          lvl = Math.max(num(dget('HANDOFF.carry.slotAMinLevel', 1), 1), lvl);
          if (old && old.evolved) { lvl = maxL; evo = true; }
          lvl = Math.min(maxL, lvl + num(oath.slotABonus, 0));
        }
        if (lvl > 0) R.weapons.push(makeWeapon(wid, lvl, evo));
      });
      // RESTYLE §3.1: after the carry, both button weapons are present at least at buttonMinLevel
      if (BT) {
        const minL = Math.max(1, num(dget('HANDOFF.carry.buttonMinLevel', 1), 1));
        [BT.attack, BT.special].forEach(wid => {
          if (!wid || !weaponDef(wid)) return;
          const w = R.weapons.find(q => q.id === wid);
          if (!w) R.weapons.push(makeWeapon(wid, minL, false));
          else if (w.level < minL) { w.level = minL; refreshWeaponStats(w); }
        });
      }
    }
    // DUEL §4.6: this runner's own relics (refine included) on its two button weapons, then its stars (computeStats)
    equipVariants(rid);
    sortWeapons();
    markButtons();
    R.statsDirty = true;
    computeStats();
    r.hp = r.maxHp;
    r.anim = 'run'; r.animT = 0;
    R.ability = makeAbility(rid, !!carry);
    R.trait = def && def.trait ? def.trait.id : null;
    R.traitDef = def && def.trait ? Object.assign({}, def.trait, dget('TRAITS.' + (def.trait.id || ''), {})) : null;
    R.giftBearer = R.trait === 'gift_bearer';
    R.tempo = {};
    for (let i = 0; i < R.weapons.length; i++) resetWeapon(R.weapons[i], W);
    r.traitFx = {};
    R.traitObj = R.trait ? { id: R.trait, runnerId: rid, charge: 0, active: false, timeLeft: 0, mem: {} } : null;
    const ti = traitImpl();
    if (ti && ti.passive) safe('trait.passive:' + R.trait, ti.passive, ti, R.traitObj, W);
    const ai = abilityImpl(R.ability);
    if (ai && ai.passive) safe('ability.passive:' + R.ability.id, ai.passive, ai, R.ability, W);
    // GODS §1.5: the trait's stat keys (critAdd, armorAdd, luckAdd) are read by computeStats
    R.statsDirty = true; computeStats();
    r.hp = r.maxHp;   // PLAYTEST3 C1.3: a new runner starts at full health
    R.firstLevelUpDone = false;
    // PLAYTEST1 §4.1 / §5.3: pre-warm this runner's run cycle and ultimate keys (one sprite per >= 8 ms in art)
    R.aim = null; W.aim = null; R.ultSeq = null;
    warmRunnerSets(rid);
  }
  /** The weapons.js implementation of the current runner's trait, or null (core then runs its own fallback). */
  function traitImpl() {
    const I = G.ABILITIES_IMPL;
    return R && R.trait && I && typeof I === 'object' && I[R.trait] && !BROKEN['trait.update:' + R.trait] ? I[R.trait] : null;
  }
  function traitFx() { return (R && R.runner.traitFx) || EMPTY; }
  function cleanupLoops() {
    sfxStop('storm'); sfxStop('siren_song'); sfxStop('atk_siren_song');
  }

  /* ================================================================== world queries (CONTRACT world API) */
  function targetable(e) {
    return e && !e.dead && !e.untargetable && !e.fleeing && !e.noTarget && !e.pig && !(e.invuln === true || e.invuln > 0) && !e.defeated;
  }
  function onScreen(e, m) {
    const vw = V().w;
    m = num(m, 30);
    return e.x > -m - e.radius && e.x < vw + m + e.radius;
  }
  /* BOSSES2 PB: ground and air are separate targets (B7.1), and nothing is aimed backwards (B2). data.js holds the rules. */
  function aimRule(k, d) { return dget('AIM_RULES.' + k, d); }
  function canHit(layer, e, follow) { const D = G.DATA; return D && D.canHit ? D.canHit(layer, e, follow) : true; }
  function layerOf(e) { const D = G.DATA; return e && D && D.layerOf ? D.layerOf(e) : 'ground'; }
  function isAhead(o, e) { const D = G.DATA; return D && D.isAhead ? D.isAhead(o, e) : true; }
  /** 'aim' | 'ground' for a weapon of the run (B7.3); an Apotheosis follows its base weapon. */
  function layerRule(w) { const T = dget('WEAPON_LAYERS', EMPTY) || EMPTY; return (w && T[w.id]) || 'aim'; }
  /** The layer a hit, status, push or pig names. A call without one is let through and counted by its source: layerLog() must stay empty.
   *  Poison and fire already on an enemy go on wherever it is, and a foe that is already beaten is only being finished off. */
  function hitLayer(o, e) {
    if (o && (o.layer === 'ground' || o.layer === 'air' || o.layer === 'both')) return o.layer;
    if (!(o && o.dot) && !(e && e.hp <= 0)) { const L = R.layerLog || (R.layerLog = {}), k = String((o && o.source) || 'unknown'); L[k] = (L[k] || 0) + 1; }
    return 'both';
  }
  /** by = {layer, follow, own}: only enemies that layer can hit, ahead of the runner or Shade who owns the attack. */
  function nearest(x, y, range, filter, by) {
    if (!R) return null;
    const rr = num(range, Infinity);
    let best = null, bd = Infinity;
    const es = R.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (!targetable(e) || !onScreen(e)) continue;
      if (by && (!canHit(by.layer, e, by.follow) || (by.own && !isAhead(by.own, e)))) continue;
      if (filter && !filter(e)) continue;
      const d = dist(x, y, e.x, e.y) - (e.isBoss ? e.radius * 0.5 : 0);
      if (d <= rr && d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function inRadius(x, y, r, filter) {
    const out = [];
    if (!R) return out;
    const es = R.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (!targetable(e)) continue;
      if (filter && !filter(e)) continue;
      const rr = num(r, 0) + e.radius;
      if (dist2(x, y, e.x, e.y) <= rr * rr || (e.hitCircles && hitCirclesTouch(e, x, y, num(r, 0)))) out.push(e);
    }
    return out;
  }
  function hitCirclesTouch(e, x, y, r) {
    const hc = e.hitCircles;
    for (let k = 0; k < hc.length; k++) { const c = hc[k]; if (c && dist2(x, y, c.x, c.y) <= (r + num(c.r, 0)) * (r + num(c.r, 0))) return c; }
    return null;
  }
  function inLine(x1, y1, x2, y2, width, filter) {
    const out = [];
    if (!R) return out;
    const hw = num(width, 10) / 2;
    const es = R.enemies;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (!targetable(e)) continue;
      if (filter && !filter(e)) continue;
      const rr = hw + e.radius;
      if (segDist2(e.x, e.y, x1, y1, x2, y2) <= rr * rr) out.push(e);
    }
    return out;
  }
  function strongest(range) {
    if (!R) return null;
    const r = R.runner, rr = num(range, Infinity);
    let best = null;
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (!targetable(e) || !onScreen(e, 0)) continue;
      if (dist(r.x, r.y, e.x, e.y) > rr) continue;
      if (!best || e.hp > best.hp) best = e;
    }
    return best;
  }
  function randomEnemy(range) {
    if (!R) return null;
    const r = R.runner, rr = num(range, Infinity);
    const list = [];
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (targetable(e) && onScreen(e, 0) && dist(r.x, r.y, e.x, e.y) <= rr) list.push(e);
    }
    return list.length ? list[Math.floor(R.rng() * list.length) % list.length] : null;
  }
  /** Centre of the 160 u grid cell with the most enemies within range (DESIGN §4.0 "densest"). */
  function densest(x, y, range, cell) {
    if (!R) return null;
    cell = num(cell, 160);
    const rr = num(range, 520);
    const counts = {};
    let best = null, bn = 0;
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (!targetable(e) || !onScreen(e, 0) || dist(x, y, e.x, e.y) > rr) continue;
      const k = Math.floor(e.x / cell) + ',' + Math.floor(e.y / cell);
      const c = counts[k] || (counts[k] = { n: 0, sx: 0, sy: 0 });
      c.n++; c.sx += e.x; c.sy += e.y;
      if (c.n > bn) { bn = c.n; best = c; }
    }
    return best ? { x: best.sx / best.n, y: best.sy / best.n, count: best.n } : null;
  }

  /* ================================================================== player projectiles */
  const KIND_SRC = {};
  /** The weapon id (or ability or other source id) a projectile kind belongs to. */
  function sourceOfKind(kind) {
    if (!kind) return null;
    if (KIND_SRC[kind] !== undefined) return KIND_SRC[kind];
    let src = null;
    const WD = dget('WEAPONS', {}), E = dget('EVOLUTIONS', {}), A = dget('ABILITIES', {});
    if (WD[kind] || A[kind]) src = kind;
    else if (E[kind]) src = E[kind].base;
    else {
      let i = kind.lastIndexOf('_');
      while (i > 0 && !src) {
        const b = kind.slice(0, i);
        if (WD[b] || A[b]) src = b; else if (E[b]) src = E[b].base;
        i = kind.lastIndexOf('_', i - 1);
      }
    }
    KIND_SRC[kind] = src || kind;
    return KIND_SRC[kind];
  }
  function addPlayerProjectile(p, wrld) {
    if (!p || !R) return p;
    if (p.hostile) return enemyShot(p);
    if (R.pshots.length >= num(dget('CAPS.playerShots', 200), 200)) { p.dead = true; return p; }
    p.x = num(p.x, R.runner.x); p.y = num(p.y, R.runner.y);
    p.px = p.x; p.py = p.y;
    p.vx = num(p.vx, 0); p.vy = num(p.vy, 0); p.ax = num(p.ax, 0); p.ay = num(p.ay, 0);
    p.radius = num(p.radius, 6);
    p.damage = num(p.damage, 0);
    p._pl = isPierceAll(p.pierce) ? Infinity : Math.max(0, Math.floor(num(p.pierce, 0)));
    p.life = p.life === Infinity ? Infinity : num(p.life, 2);
    p.hitCooldown = num(p.hitCooldown, 0.4);
    p.homing = num(p.homing, 0);
    p.bounce = Math.max(0, Math.floor(num(p.bounce, 0)));
    p.t = 0;
    p.hits = p.hits || {};
    p.kind = p.kind || 'shot';
    p.source = p.source || sourceOfKind(p.kind);
    p._w = wrld || W;
    p.dead = false;
    p.layer = hitLayer(p);   // BOSSES2 PB: its layer for good, also on the way home
    { const o = p._w.runner || R.runner; p._ox = o.x; p._oy = o.y; p._x0 = p.x; p._y0 = p.y; }
    if (p.returns) {
      const sp = Math.hypot(p.vx, p.vy) || 400;
      p._outT = num(p.outTime, p.range ? num(p.range, 300) / sp : (p.life === Infinity ? 1 : p.life * 0.5));
      p._ret = false;
      if (p.life === Infinity || p.life < p._outT * 2.6) p.life = Math.max(num(p.life, 0), p._outT * 3 + 0.5);
    }
    if (p.angle == null) p.angle = Math.atan2(p.vy, p.vx) || 0;
    // RESTYLE §1.4: lobs get a visual arc; core stamps their life and age
    p._life0 = p.life === Infinity ? 0 : p.life; p._age = 0;
    if (!p._shade) R.shotLog[p.source] = (R.shotLog[p.source] || 0) + 1;
    R.pshots.push(p);
    return p;
  }
  function updatePlayerProjectiles(dt) {
    const ps = R.pshots;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.dead) continue;
      p.px = p.x; p.py = p.y;
      p.t += dt;
      if (p._fade != null) {
        // the Turning: the player's side fades out and deals no damage, but its hook still runs (weapons.js liveRef)
        p.fading = true; p.noDamage = true;
        p._fade -= dt;
        if (typeof p.update === 'function') safe('proj.update:' + p.kind, p.update, p, p, dt, p._w);
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p._fade <= 0) p.dead = true;
        continue;
      }
      if (typeof p.update === 'function') safe('proj.update:' + p.kind, p.update, p, p, dt, p._w);
      if (p.dead) continue;
      if (p.homing > 0 && !p.selfSteer) {
        // BOSSES2 PB: only its own layer, only ahead; never turned past steerDeg, and a target it has passed is let go
        const tgt = nearest(p.x, p.y, num(p.homingRange, 600), e => e.isBoss || e.x > p.x, { layer: p.layer, follow: p.follow, own: p._w.runner || R.runner });
        if (tgt) {
          const sp = Math.hypot(p.vx, p.vy);
          if (sp > 1) {
            const cur = Math.atan2(p.vy, p.vx), want = Math.atan2(tgt.y - p.y, tgt.x - p.x), sd = num(aimRule('steerDeg', 60), 60) * Math.PI / 180;
            const d = angNorm(want - cur), mx = p.homing * dt;
            const na = clamp(cur + clamp(d, -mx, mx), -sd, sd);
            p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
          }
        }
      }
      if (p.returns && !p.selfSteer) {
        const o = p.returnTo || p._w.runner || R.runner;
        if (!p._ret && p.t >= p._outT) { p._ret = true; p.hits = {}; }
        if (p._ret) {
          const sp = Math.max(Math.hypot(p.vx, p.vy), 300);
          const dx = o.x - p.x, dy = (o.y - 10) - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx = dx / d * sp; p.vy = dy / d * sp;
          if (d < Math.max(18, sp * dt * 1.2)) {
            if (typeof p.onReturn === 'function') safe('proj.onReturn:' + p.kind, p.onReturn, p, p, p._w);
            p.dead = true;
            continue;
          }
        }
      }
      p.vx += p.ax * dt; p.vy += p.ay * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.spin) p.angle = num(p.angle, 0) + p.spin * dt;
      else if (!p.fixedAngle && (p.vx || p.vy)) p.angle = Math.atan2(p.vy, p.vx);
      if (p.scrollWithRoad) p.x -= R.scroll * dt;
      if (p.life !== Infinity) {
        p.life -= dt;
        if (p.life <= 0) { expire(p); continue; }
      }
      if (p.noHit || p.noCollide || p.noDamage || R.turning) {
        if (p.x < -400 || p.x > V().w + 400 || p.y < V().top - 400 || p.y > 1000) p.dead = true;
        continue;
      }
      collideProjectile(p);
      const vw = V().w;
      if (!p.returns && (p.x < -300 || p.x > vw + 300 || p.y < V().top - 300 || p.y > 900)) p.dead = true;
    }
    compact(ps, p => !p.dead);
  }
  function expire(p) {
    if (p.dead) return;
    p.dead = true;
    if (typeof p.onExpire === 'function') safe('proj.onExpire:' + p.kind, p.onExpire, p, p, p._w);
  }
  function collideProjectile(p) {
    const es = R.enemies;
    const t = R.t;
    for (let i = 0; i < es.length && !p.dead; i++) {
      const e = es[i];
      if (!targetable(e) || !canHit(p.layer, e, p.follow)) continue;   // BOSSES2 PB: a road shot passes under a flyer
      let hit = false, hx = p.x, hy = p.y, circle = null;
      if (p.len > 0) {
        const a = num(p.angle, 0), x2 = p.x + Math.cos(a) * p.len, y2 = p.y + Math.sin(a) * p.len;
        const rr = p.radius + e.radius;
        hit = segDist2(e.x, e.y, p.x, p.y, x2, y2) <= rr * rr;
      } else {
        const rr = p.radius + e.radius;
        hit = dist2(p.x, p.y, e.x, e.y) <= rr * rr;
        if (!hit && e.hitCircles && e.hitCircles.length) { circle = hitCirclesTouch(e, p.x, p.y, p.radius); hit = !!circle; }
      }
      if (!hit) continue;
      const last = p.hits[e.uid];
      if (last !== undefined && t - last < p.hitCooldown) continue;
      p.hits[e.uid] = t;
      let dmg = p.damage;
      if (circle && circle.mult) dmg *= num(circle.mult, 1);
      const opts = { crit: p.crit === undefined ? null : p.crit, knock: p.knock, status: p.status, source: p.source, type: p.type, bonusXp: p.bonusXp, dirX: p.vx > 20 ? 1 : p.vx < -20 ? -1 : 0, hitX: hx, hitY: hy, proj: p, noNumber: p.noNumber, layer: p.layer, follow: p.follow };
      if (dmg > 0 || p.status) p._w.damage(e, dmg, opts);
      if (typeof p.onHit === 'function') safe('proj.onHit:' + p.kind, p.onHit, p, p, e, p._w);
      if (p.dead) break;
      if (p.bounce > 0) {
        // BOSSES2 PB: a bounce stays in its layer and goes on up the road
        const sd = Math.tan(num(aimRule('steerDeg', 60), 60) * Math.PI / 180);
        const nx = nearest(p.x, p.y, num(p.bounceRange, 400), en => en !== e && p.hits[en.uid] === undefined && en.x > p.x && Math.abs(en.y - p.y) <= (en.x - p.x) * sd, { layer: p.layer, own: p._w.runner || R.runner });
        if (nx) {
          p.bounce--;
          const sp = Math.hypot(p.vx, p.vy) || 500;
          const dx = nx.x - p.x, dy = nx.y - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx = dx / d * sp; p.vy = dy / d * sp;
          continue;
        }
      }
      if (p._pl !== Infinity) {
        p._pl--;
        if (p._pl < 0) { expire(p); break; }
      }
    }
  }

  /* ================================================================== damage to enemies */
  function sourceInfo(src) {
    const out = { weapon: null, ability: null, bossMult: 1, summon: false };
    if (!src) return out;
    const wd = weaponDef(src) || weaponDef(sourceOfKind(src));
    if (wd) { out.weapon = wd; out.bossMult = num(wd.bossMult, 1); out.summon = wd.archetype === 'summon' || wd.behaviour === 'summon'; return out; }
    const ad = abilityDef(src) || abilityDef(sourceOfKind(src));
    if (ad) out.ability = ad;
    return out;
  }
  function vulnMult(e) {
    let m = 1;
    const st = e.status;
    const kinds = {};
    if (e.vulns) for (const k in e.vulns) { const v = e.vulns[k]; if (v && v.sec > 0) kinds[k] = Math.max(kinds[k] || 0, num(v.b, 0)); }
    if (st.mark && st.mark.sec > 0) { const mm = num(st.mark.mult, 0); kinds.mark = Math.max(kinds.mark || 0, mm > 1 ? mm - 1 : mm); }
    if (st.burn && st.burn.sec > 0 && st.burn.vuln) kinds.burn = Math.max(kinds.burn || 0, num(st.burn.vuln, 0));
    for (const k in kinds) m *= 1 + Math.max(0, kinds[k]);
    return Math.min(num(dget('RUNNER_RULES.vulnerabilityCap', 1.6), 1.6), m);
  }
  /** RESTYLE §3.2: a hit from the SPECIAL weapon inside its window. */
  function isSpecialHit(opts, src, wrld) {
    const spw = R.special;
    return !!(spw && R.t < spw.until && !(wrld && wrld.isShade) && src && (src === spw.weaponId || sourceOfKind(src) === spw.weaponId));
  }
  /** CONTRACT world.damage, with the stats of the world that deals it (the live runner or a Shade). */
  function dealDamage(e, amount, opts, rs, wrld) {
    if (!R || !e || e.dead || e.defeated) return 0;
    opts = opts || EMPTY;
    if (!canHit(hitLayer(opts, e), e, opts.follow)) return 0;   // BOSSES2 PB: the layer gate
    wrld = wrld || W;
    if (busySeq() && !opts.internal) return 0;
    if (!opts.internal && !targetable(e)) return 0;
    if (e.cloth) return clothHit(e, amount, opts);   // ROAD
    // GODS §1.5 / §4.5: an execute (Gates of Hades) never takes a boss, an elite or the heart runner
    if (opts.execute && (e.isBoss || e.elite || (e.def && e.def.noExecute))) return 0;
    amount = opts.statusOnly ? 0 : num(amount, 0);
    rs = rs || R.runner.stats;
    const src = opts.source || null;
    const info = sourceInfo(src);
    const dotKind = opts.dot || (opts.type === 'poison' || opts.type === 'burn' ? opts.type : null);
    let dmg = 0, crit = false;
    if (e.isBoss && amount > 0 && !dotKind && !wrld.isShade) {
      const w1 = info.weapon && btnWeapon('attack');
      if (opts.viaStrike || (w1 && w1.id === info.weapon.id) || isSpecialHit(opts, src, wrld) || (info.ability && !info.weapon)) e.ownHits = num(e.ownHits, 0) + 1;
    }
    if (e.isBoss && num(e.guard01, 0) > 0) { if (amount > 0 && !opts.noEffect) addEffect('guard_ring', e.x - num(e.radius, 40) * 0.6, e.y, { life: 0.15, r: 24, on: e }); return 0; }
    if (amount > 0) {
      let sum = num(rs.damageSum, 0);
      if ((e.elite || e.isBoss) && rs.eliteDamageMult) sum += rs.eliteDamageMult;
      if (!wrld.isShade) {
        const tfx = traitFx();
        if (tfx.damageBonus > 0) sum += num(tfx.damageBonus, 0);
        else if (R.battleQueen > 0 && !traitImpl()) sum += R.battleQueen;
      }
      let mult = num(rs.damageBase, 1) * (1 + sum) * num(rs.shadeMult, 1);
      // weapons.js already scales ability damage by character level (DESIGN §4.0); only an explicit request scales here
      if (opts.abilityScale) mult *= G.DATA && G.DATA.abilityDamageMult ? G.DATA.abilityDamageMult(R.level) : 1 + 0.05 * R.level;
      // ECONOMY §6.2: ULTIMATE training (the live runner's own ability, never a Shade's world)
      if (info.ability && !info.weapon && !wrld.isShade && R.ability && info.ability.id === R.ability.id) mult *= num(R.runner.stats.ultDamageMult, 1);
      if (e.isBoss) mult *= info.bossMult * num(rs.bossDamageMult, 1);
      mult *= vulnMult(e);
      const prm = e.def && e.def.params;
      if (prm && prm.frontResist && !dotKind && opts.dirX > 0) {
        const ank = num(prm.ankleR, 0);
        if (ank > 0 && opts.hitX != null && dist(opts.hitX, opts.hitY, e.x, e.y) <= ank) mult *= num(prm.ankleMult, 1);
        else mult *= 1 - num(prm.frontResist, 0);
      }
      if (opts.crit === true) crit = true;
      else if (opts.crit !== false && !dotKind) crit = R.rng() < num(rs.critChance, 0.05);
      // Tempo: core's fallback only when weapons.js's trait is missing (it counts hits itself)
      if (!dotKind && R.trait === 'tempo' && info.weapon && !wrld.isShade && !traitImpl()) {
        const k = info.weapon.id;
        R.tempo[k] = (R.tempo[k] || 0) + 1;
        if (R.tempo[k] % Math.max(1, num(R.traitDef && R.traitDef.everyNth, 4)) === 0) crit = true;
      }
      // RESTYLE §3.2 SPECIAL window: every hit from the SPECIAL weapon inside the window deals x specialDmgMult
      const isSpecial = isSpecialHit(opts, src, wrld);
      if (isSpecial) mult *= act('specialDmgMult', 1.6);
      dmg = amount * mult * (crit ? num(rs.critMult, 2) : 1);
      if (e.dmgTakenMult != null) dmg *= num(e.dmgTakenMult, 1);
      if (opts.mult) dmg *= num(opts.mult, 1);
      // DUEL §3.4: damage × openingDmgMult during the boss's opening
      if (e.isBoss && num(e.opening, 0) > 0 && duelOnNow()) dmg *= num(DU('openingDmgMult', 1.2), 1.2);
      // D4 tuning: the runner's duel.dmgMult also scales its non-strike damage on the duel boss (fire steps, SPECIAL, ULTIMATE,
      // other weapons), so one number evens out every starter's boss time; strikes already carry it (resolveStrike)
      if (e.isBoss && !opts.viaStrike && !wrld.isShade && duelOnNow()) dmg *= num(duelDef().dmgMult, 1);
      // GODS §4.5: a per-hit cap (the heart runner always takes many hits); each damage-over-time tick is capped too
      if (e.def && e.def.maxHitFrac > 0) dmg = Math.min(dmg, num(e.maxHp, dmg) * e.def.maxHitFrac);
      // FIX round (verifiers: 0-100 % catch rates by runner): the fox's toughness is about staying on it, not raw DPS. A direct
      // hit takes at least minHitFrac of its max HP (a weak single-target ATTACK still wears it down) and it loses at most
      // maxLossPerSec of its max HP per second (a refilling budget, burst one second's worth), so a crowd kit cannot shred it.
      if (e.def && e.def.heartRunner && dmg > 0) dmg = foxDamage(e, dmg, !!dotKind);
      if (dmg > 0) {
        e.hp -= dmg;
        if (R.prologue && e.isBoss) e.hp = Math.max(e.hp, num(e.maxHp, 1) * num(PRO('bossFloor', 0.8), 0.8));   // TUTORIAL D.3: he cannot be beaten
        else if (e.isBoss) e.hp = Math.max(e.hp, phaseFloor(e));   // BOSSES2 PA: a big hit stops at the next change, so no phase is skipped
        e.flashT = num(dget(e.isBoss ? 'JUICE.bossFlashSec' : 'JUICE.hitFlashSec', 0.06), 0.06);
        e.lastHit = { source: src, dot: dotKind, t: R.t, crit, summon: info.summon || !!opts.ally, btn: isSpecial ? 'special' : null };
        if (e.isBoss) (e.hitLog || (e.hitLog = [])).push(R.t);
        if (!opts.noNumber && setting('damageNumbers', true) !== false) damageNumber(e.x, e.y, dmg, crit ? 'crit' : dotKind || 'hit', null, num(e.radius, 16) * 1.2 + airAlt(e), e.isBoss ? e : null);
        hitFeedback(e, dmg, { dot: dotKind, crit, special: isSpecial, ult: !!info.ability && !info.weapon, knock: !!opts.knock, noSfx: !!opts.noSfx, noEffect: !!opts.noEffect });
      }
    }
    if (opts.knock && !e.isBoss) applyKnock(e, opts.knock, rs, opts);
    if (opts.status) applyStatus(e, opts.status, src, rs, wrld);
    // DUEL §4.4: a relic's on-hit extra, only from the runner's own weapon object (never a Shade or a borrowed copy)
    if (amount > 0 && !dotKind && !wrld.isShade && info.weapon && !(opts.proj && (opts.proj.shade || opts.proj.borrowed))) {
      const vw = findWeapon(info.weapon.id);
      const vd = vw && vw.variant ? (vw.variantDef || dget('VARIANTS.' + vw.variant, null)) : null;
      if (vd && vd.onHit && !e.dead) {
        let oh = vd.onHit;
        // GODS §2: a relic's petrify applies only to regular foes (never elites, bosses or the heart runner), at its chance
        if (oh.petrify) {
          const pv = oh.petrify;
          const ok = !e.elite && !e.isBoss && !(e.def && e.def.heartRunner) && R.rng() < num(pv && pv.chance, 1);
          oh = Object.assign({}, oh); delete oh.petrify;
          if (ok) oh.petrify = { sec: num(pv && pv.sec, 1) };
        }
        applyStatus(e, oh, src, rs, wrld);
      }
    }
    if (e.isBoss && amount > 0 && !e.defeated) duelOnBossHit(e, opts, info, isSpecialHit(opts, src, wrld), wrld);
    if (e.hp <= 0) {
      if (e.isBoss) { e.hp = 0; startTurning(e); }
      else killEnemy(e, { source: src, dot: dotKind, summon: info.summon || !!opts.ally, wrld, bonusXp: num(opts.bonusXp, 0), bonusCoins: num(opts.bonusCoins, 0), coinBonus: num(opts.coinBonus, 0), pig: !!opts.pig });
    }
    return dmg;
  }
  /** How high above the road a flyer's body is drawn (its own e.alt; 0 for anything on the ground). Hit effects, damage
   *  numbers and death pops add this so they appear on the enemy in the air, not on the road beneath it. */
  function airAlt(e) {
    return e && !e.isBoss && typeof e.alt === 'number' && e.alt > 0 && e.groundY == null && num(e.y, 0) >= num(V().roadTop, 300) ? e.alt : 0;
  }
  /** RESTYLE §5 rows and §5.1 sounds for a hit on an enemy or the boss. */
  function hitFeedback(e, dmg, o) {
    const pan = panOpts(e.x, e.y);
    const TH = dget('JUICE.thresholds', EMPTY) || EMPTY;
    const boss = !!e.isBoss;
    const h = num(e.radius, 16) * 0.8 + airAlt(e);
    const ex = e.x + (R.rng() - 0.5) * num(e.radius, 16) * 0.6;
    const fxr = Math.min(18, 6 + dmg * 0.3);
    const sp = R.special;
    // the first damage of a SPECIAL press inside its window (a lob's pool or poison included) gets the big hit
    if (o.special && sp && sp.first) {
      squashHit(e, dmg);
      sp.first = false;
      juice(boss ? 'bossBig' : 'specialFirst', { x: e.x, y: e.y, alt: h });
      if (!o.noEffect) addEffect('impact', ex, e.y, { life: 0.35, r: Math.max(26, fxr * 2), h, on: boss ? e : null });
      if (!o.noSfx) sfx(boss ? 'hit_boss_big' : 'hit_special', pan);
      if (boss) emit({ type: 'boss_hit_big', bossId: e.id });
      return;
    }
    if (o.dot) { if (!o.noSfx) sfx(o.dot === 'poison' ? 'hit_dot_poison' : 'hit_dot_burn', pan); return; }
    squashHit(e, dmg);
    if (boss && o.ult) {
      juice('bossBig', { x: e.x, y: e.y, alt: h });
      if (!o.noEffect) addEffect('impact', ex, e.y, { life: 0.35, r: Math.max(26, fxr * 2), h, on: e });
      if (!o.noSfx) sfx('hit_boss_big', pan);
      emit({ type: 'boss_hit_big', bossId: e.id });
      return;
    }
    if (o.crit) {
      const big = dmg >= num(dget('JUICE.critHitstopMinDmg', 40), 40) || dmg >= num(e.maxHp, 1e9) * num(dget('JUICE.critHitstopMinFrac', 0.1), 0.1);
      juice('crit', { skipHitstop: !big });
      if (!o.noEffect) addEffect('crit', ex, e.y, { life: 0.3, r: fxr * 1.4, h, on: boss ? e : null });
      if (!o.noSfx) sfx('hit_crit', pan);
      return;
    }
    if (boss) {
      juice('bossHit');
      if (!o.noEffect) addEffect('hit', ex, e.y, { life: 0.18, r: fxr, h, on: e });
      if (!o.noSfx) sfx('hit_boss', pan);
      return;
    }
    // a flying enemy hit in the air: the air-burst look (art_fx FX.hit with s.sky) and a higher, lighter sound
    const sky = !!e.flying && !e.diving;
    const skyPan = sky ? Object.assign({}, pan, { pitch: 1.5 }) : pan;
    if (dmg >= num(TH.heavyDmg, 25) || o.knock) {
      juice('heavyHit');
      if (!o.noEffect) addEffect('hit', ex, e.y, { life: sky ? 0.32 : 0.2, r: fxr * (sky ? 1.9 : 1.4), h, sky });
      if (!o.noSfx) sfx('hit_heavy', skyPan);
      return;
    }
    juice('normalHit', { trauma: dmg >= num(TH.normalTraumaMinDmg, 15) ? jv('trauma', 'normalHit', 0.03) : 0 });
    if (!o.noEffect) addEffect('hit', ex, e.y, { life: sky ? 0.3 : 0.18, r: fxr * (sky ? 1.5 : 1), h, sky });
    if (!o.noSfx) sfx('hit_light', skyPan);
  }
  function applyKnock(e, k, rs, opts) {
    const mass = clamp(num(e.mass, 0), 0, 1);
    if (mass >= 1) return;
    let kx = 0, ky = 0;
    if (typeof k === 'number') {
      let dx = e.x - R.runner.x, dy = e.y - R.runner.y;
      if (opts && opts.dirX) { dx = opts.dirX; dy = 0; }
      const d = Math.hypot(dx, dy) || 1;
      kx = dx / d * k; ky = dy / d * k;
    } else if (k && typeof k === 'object') { kx = num(k.x, 0); ky = num(k.y, 0); }
    const f = (1 - mass) * num(rs && rs.knockMult, 1) * 6;
    e.kx = num(e.kx, 0) + kx * f; e.ky = num(e.ky, 0) + ky * f;
    // RESTYLE §5 "Knockback applied": dust and the knock sound (its own gap thins a volley)
    if (R && R.t - num(e._knockT, -9) > 0.12) { e._knockT = R.t; addEffect('dust', e.x, e.y, { life: 0.35, r: 14 }); sfx('knock', panOpts(e.x, e.y)); }
  }
  function applyStatus(e, st, src, rs, wrld) {
    if (!st || typeof st !== 'object' || e.cloth) return;   // cloth: ROAD
    const boss = !!e.isBoss;
    const ed = e.def || EMPTY;
    // GODS §4.5: immunities and slow resistance (the heart runner)
    const imm = Array.isArray(ed.immune) ? ed.immune : null;
    const sres = clamp01(num(ed.slowResist, 0));
    const dm = num(rs && rs.durationMult, 1);
    const S2 = e.status;
    const secOf = v => (typeof v === 'number' ? v : num(v && (v.sec != null ? v.sec : v.duration), 1)) * dm;
    for (const k in st) {
      const v = st[k];
      if (v == null || v === false) continue;
      if (imm && imm.indexOf(k) >= 0) { immuneText(e); if (ed.heartRunner) foxImmuneChip(e, src); continue; }
      switch (k) {
        case 'burn': {
          const o = S2.burn || (S2.burn = { dps: 0, sec: 0, acc: 0 });
          o.dps = Math.max(o.dps, num(v.dps, 4)); o.sec = Math.max(o.sec, secOf(v)); o.src = src; o.rs = rs; o.wrld = wrld;
          if (v.vuln) o.vuln = Math.max(num(o.vuln, 0), num(v.vuln, 0));
          break;
        }
        case 'poison': {
          const o = S2.poison || (S2.poison = { dps: 0, sec: 0, n: 0, acc: 0 });
          const mx = Math.max(1, Math.floor(num(v.stacks, 1)));
          o.n = Math.min(mx, o.n + 1); o.max = mx;
          o.dps = Math.max(o.dps, num(v.dps, 3)); o.sec = Math.max(o.sec, secOf(v)); o.src = src; o.rs = rs; o.wrld = wrld;
          break;
        }
        case 'slow': {
          // the slow fraction: {frac|pct|slow} as given; else {mult} read as a speed multiplier (weapons.js: mult = 1 - frac)
          let m;
          if (typeof v === 'number') m = v < 1 ? v : 1 - 1 / v;
          else if (v.frac != null || v.pct != null || v.slow != null) m = num(v.frac, num(v.pct, num(v.slow, 0.3)));
          else m = 1 - num(v.mult, 0.7);
          if (boss) m *= num(dget('STATUS.bossSlowFactor', 0.5), 0.5);
          const o = S2.slow || (S2.slow = { mult: 0, sec: 0 });
          o.mult = Math.max(o.mult, clamp(m * (1 - sres), 0, 0.95)); o.sec = Math.max(o.sec, secOf(v) * (1 - sres));
          break;
        }
        case 'stun': case 'charm': case 'root': {
          if (boss) break;
          const o = S2[k] || (S2[k] = { sec: 0 });
          o.sec = Math.max(o.sec, secOf(v));
          if (v && typeof v === 'object') { if (v.stillness) o.stillness = true; if (v.kinMult != null) o.kinMult = v.kinMult; }
          if (k === 'charm') e.charmed = true;
          break;
        }
        case 'petrify': {
          if (boss) {
            const o = S2.slow || (S2.slow = { mult: 0, sec: 0 });
            o.mult = Math.max(o.mult, num(dget('STATUS.bossPetrifyAsSlow', 0.3), 0.3)); o.sec = Math.max(o.sec, secOf(v));
          } else { const o = S2.petrify || (S2.petrify = { sec: 0 }); o.sec = Math.max(o.sec, secOf(v)); }
          break;
        }
        case 'mark': {
          const o = S2.mark || (S2.mark = { mult: 0, sec: 0 });
          const mv = typeof v === 'number' ? v : v.vuln != null ? 1 + num(v.vuln, 0) : num(v.mult, 1.15);
          o.mult = Math.max(num(o.mult, 0), mv); o.sec = Math.max(o.sec, secOf(v));
          if (v && v.kind) o.kind = v.kind;
          break;
        }
        case 'vuln': {
          const kind = v.kind || src || 'vuln';
          const b = v.bonus != null ? num(v.bonus, 0) : (num(v.mult, 1) > 1 ? num(v.mult, 1) - 1 : num(v.mult, 0));
          const vv = e.vulns || (e.vulns = {});
          const o = vv[kind] || (vv[kind] = { b: 0, sec: 0 });
          o.b = Math.max(o.b, b); o.sec = Math.max(o.sec, secOf(v));
          break;
        }
        case 'pig': { if (!boss) pigify(e, src); break; }
        default: {
          const o = S2[k] || (S2[k] = {});
          if (typeof v === 'object') Object.assign(o, v); else o.value = v;
          o.sec = Math.max(num(o.sec, 0), secOf(v));
        }
      }
    }
  }
  function tickStatuses(e, dt) {
    const st = e.status;
    for (const k in st) {
      const o = st[k];
      if (!o || typeof o !== 'object') { delete st[k]; continue; }
      if (k === 'burn' || k === 'poison') {
        o.acc = num(o.acc, 0) + dt;
        if (o.acc >= 0.5) {
          o.acc -= 0.5;
          const amt = o.dps * 0.5 * (k === 'poison' ? Math.max(1, o.n) : 1);
          const wr = o.wrld || W;
          dealDamage(e, amt, { source: o.src, dot: k, crit: false, layer: 'both' }, o.rs || R.runner.stats, wr);
          if (e.dead) return;
        }
      }
      o.sec = num(o.sec, 0) - dt;
      if (o.sec <= 0) { delete st[k]; if (k === 'charm') e.charmed = false; }
    }
    if (e.vulns) for (const k in e.vulns) { const v = e.vulns[k]; v.sec -= dt; if (v.sec <= 0) delete e.vulns[k]; }
  }
  /** Circe's pigs (DESIGN §4.5): the enemy turns into a harmless pig that flees left; it counts as a kill now, with 100% coin drop. */
  function pigify(e, src, o) {
    if (!e || e.dead || e.isBoss || e.prop || e.pig) return false;
    if (e.def && Array.isArray(e.def.immune) && e.def.immune.indexOf('pig') >= 0) { immuneText(e); return false; }
    e.pigged = true;
    killEnemy(e, { source: src || 'swine_wand', pig: true, coinBonus: num(o && o.coinBonus, 0) });
    e.dead = false; e.pig = true; e.untargetable = true; e.noContact = true; e.status = {};
    e.vx = -num(dget('STATUS.pig.fleeSpeed', 200), 200); e.vy = 0;
    return true;
  }
  /* ================================================================== ONE MORE RUN: the kill streak, the best mark (no R.rng(), no R.uid in here) */
  /* The streak: +1 for a credited kill; a hit or a lost heart ends it, and windowSec without a kill while a foe is in reach. */
  function SK(k, d) { return dget('STREAK.' + k, d); }
  function skRow(k, t, d) { const L = SK(k, EMPTY_LIST) || EMPTY_LIST; return L[t] === undefined ? d : L[t]; }
  function streakTier(n) { const T = SK('tiers', EMPTY_LIST) || EMPTY_LIST; let t = 0; while (t < T.length && n >= T[t]) t++; return t; }
  /** Past the last rank: how many further ranks n is worth (OLYMPIAN II = 1). */
  function streakMore(n) { const T = SK('tiers', EMPTY_LIST) || EMPTY_LIST, ev = num(SK('more.every', 0), 0); return ev > 0 && T.length && n >= T[T.length - 1] ? Math.floor((n - T[T.length - 1]) / ev) : 0; }
  function streakKill(info) {
    const s = R.streak;
    if (R.prologue || info.source === 'debug') return;
    s.n++; s.left = num(SK('windowSec', 2.5), 2.5);
    if (s.n > s.best) s.best = s.n;
    const t = streakTier(s.n), x = streakMore(s.n);
    if (t > s.tier || x > s.more) {
      const add = num(x > s.more ? SK('more.ult', 0) : skRow('ult', t, 0), 0);
      s.tier = t; s.more = x; s.popT = R.t;
      if (add > 0 && R.ability) R.ability.charge = Math.min(1, R.ability.charge + add);
      if (t >= num(SK('wordFrom', 2), 2)) { if (R.surge.line) s.word = t; else rankWord(); }      // one word at a time: a line that is breaking says its own first
      sfx('streak_up', { pitch: num(skRow('pitch', t, 1), 1) });
      emit({ type: 'streak_tier', tier: t, n: s.n });
    }
  }
  function numeral(n) { const L = dget('SURGE.numerals', EMPTY_LIST) || EMPTY_LIST; return L[clamp(n - 1, 0, L.length - 1)] || String(n); }
  function rankName() { const s = R.streak; return String(skRow('names', s.tier, '')) + (s.more > 0 ? ' ' + numeral(s.more + 1) : ''); }
  function rankWord() { roadWord(rankName() + '!', R.runner.x, R.runner.y, skRow('colors', R.streak.tier, '#FFF4D6'), SK('wordSize', 1.8), SK('wordSec', 0.9), 92); }
  function streakEnd(why) {
    const s = R.streak, n = s.n;
    if (n <= 0) return;
    const drums = s.tier > 1;
    s.n = 0; s.tier = 0; s.left = 0; s.more = 0; s.word = 0;
    if (drums) musicState();                                                // now: a heart lost with it holds the road's own clock for seconds
    if (n >= num(SK('showFrom', 10), 10)) emit({ type: 'streak_end', n, why });
  }
  function streakHit() {
    const s = R.streak, rule = SK('onHit', 'break');
    if (s.n <= 0 || rule === 'none' || bossOnly()) return;                 // a rival's blows never cost the streak
    if (rule === 'halve') s.n = Math.floor(s.n / 2);
    else if (rule === 'tier' && s.tier > 1) s.n = num(skRow('tiers', s.tier - 2, 0), 0);
    else { streakEnd('hit'); return; }
    s.tier = streakTier(s.n); s.more = streakMore(s.n);
  }
  function streakFoe(e) { return !e.prop && !e.isBoss && !e.charmed && !(e.def && e.def.heartRunner); }      // nothing can hit a charmed foe
  function updateStreak(dt) {
    const s = R.streak;
    if (s.n <= 0) return;
    if (bossOnly()) { s.left = num(SK('windowSec', 2.5), 2.5); return; }    // a duel, a scene or an arrival: frozen, and full again after it
    if (!nearest(R.runner.x, R.runner.y, num(SK('foeRange', 400), 400), streakFoe, { layer: 'both', own: R.runner })) return;   // an empty road never ends it
    s.left -= dt;
    if (s.left <= 0) streakEnd('time');
  }
  /* The best mark: the furthest place reached on this world's road (cfg.bestRoad), drawn as an arch over a chequered line. */
  /** Where the run is on this world's road, in metres from its start. Duels stand at the end of their stage: their metres do not count. */
  function roadPos() {
    const len = num(G.DATA.legLength(R.leg, false), R.legLen);
    return num(G.DATA.roadStart(R.leg, false), 0) + (R.stage === 'road' ? Math.min(R.legRoad, len) : len);
  }
  function bestShown() { return R.bestMark.m >= num(dget('BEST_MARK.minMetres', 300), 300); }
  /** World x of the line, for this frame (interpolated like the road). */
  function bestX() { return V().w * 0.3 + R.bestMark.off + (R.bestMark.m - roadPos()) * 10 + (R.scrollX - num(R.scrollXDraw, R.scrollX)); }
  /** The best was made at a stage's gate: a rival stopped it. The gate itself is the mark then; no arch. */
  function bestAtGate() { for (let n = 1, N = stagesN() + 1; n <= N; n++) if (Math.abs(R.bestMark.m - num(G.DATA.roadStart(n, false), 0)) < 1) return true; return false; }
  function bestOnRoad() { return bestShown() && !R.prologue && !R.turning && !R.death && !R.victory && !bossOnly() && !bestAtGate(); }
  function checkBest(dt) {
    const b = R.bestMark;
    b.off += (R.runner.x - V().w * 0.3 - b.off) * (1 - Math.exp(-2 * num(dt, 0)));      // the line's place follows the hero's own, smoothly
    if (b.passed || R.prologue || R.stage !== 'road' || !bestShown() || roadPos() <= b.m) return;
    b.passed = true;
    sfx('new_best');
    fateEffect('fate_skein_burst', R.runner.x, R.runner.y, { life: 0.5, r: 60, h: 40 });
    emit({ type: 'new_best', m: Math.floor(roadPos()), duel: bossOnly() });
  }
  const MK = {};
  /** The painted line across the road (flat, under every shadow and warning). */
  function drawBestLine(ctx) {
    if (!bestOnRoad()) return;
    const x = bestX();
    if (x < -20 || x > 2700) return;
    const c = CAM(), L = num(dget('BEST_MARK.lineLen', 2.2), 2.2) * 10, top = num(V().roadTop, 300), bot = num(V().roadBottom, 510), N = 8;
    const F = dget('BEST_MARK.farFade', EMPTY_LIST) || EMPTY_LIST, dm = (x - R.runner.x) / 10;
    ctx.save();
    ctx.globalAlpha = dm > F[0] ? clamp01(1 - (dm - F[0]) / Math.max(1, F[1] - F[0])) : 1;
    for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) {
      const y0 = top + (bot - top) * i / N, y1 = top + (bot - top) * (i + 1) / N, x0 = x + (r - 1) * L / 2, x1 = x + r * L / 2;
      ctx.fillStyle = (i + r) & 1 ? '#FFF4D6' : INK;
      ctx.beginPath();
      let p = c.project(x0, y0, 0, MK); ctx.moveTo(p.sx, p.sy); p = c.project(x0, y1, 0, MK); ctx.lineTo(p.sx, p.sy);
      p = c.project(x1, y1, 0, MK); ctx.lineTo(p.sx, p.sy); p = c.project(x1, y0, 0, MK); ctx.lineTo(p.sx, p.sy);
      ctx.fill();
    }
    ctx.restore();
  }
  /** The arch over it: one DRAW item (K_MARK), drawn at (0, 0) = the road's centre at that depth, in world units. */
  function drawBestArch(ctx, it) {
    const M = dget('BEST_MARK', EMPTY), mul = num(S.lay && S.lay.latMul, 1.15), PL = M.postLat || [288, 522], H1 = num(M.postH, 236), H0 = num(M.clothBottom, 190);
    const xl = (PL[0] - 405) * mul, xr = (PL[1] - 405) * mul;
    ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5;
    for (const x of [xl, xr]) {
      ctx.fillStyle = '#E9DDC4'; ctx.fillRect(x - 9, -H1, 18, H1); ctx.strokeRect(x - 9, -H1, 18, H1);
      ctx.fillStyle = '#FFC83D'; ctx.fillRect(x - 14, -H1 - 8, 28, 12); ctx.strokeRect(x - 14, -H1 - 8, 28, 12);
      ctx.fillStyle = '#C9B48C'; ctx.fillRect(x - 13, -10, 26, 10); ctx.strokeRect(x - 13, -10, 26, 10);
    }
    ctx.beginPath(); ctx.moveTo(xl, -H1); ctx.lineTo(xr, -H1); ctx.lineTo(xr, -H0 - 6); ctx.quadraticCurveTo(0, -H0 + 10, xl, -H0 - 6); ctx.closePath();
    ctx.fillStyle = R.bestMark.passed ? '#FFC83D' : '#8A3FD6'; ctx.fill(); ctx.stroke();
    ctx.font = '26px "Lilita One", "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const t = String((R.bestMark.passed ? M.clothPast : M.cloth) || '');
    ctx.lineWidth = 6; ctx.strokeText(t, 0, -(H0 + H1) / 2 + 2); ctx.fillStyle = '#FFF4D6'; ctx.fillText(t, 0, -(H0 + H1) / 2 + 2);
  }
  /* ==== ROAD BEGIN ==== the road between the bosses (ROADPLAN.md; its numbers: data.js MARCH). Step 0: every hook is in its place (look for "ROAD" in this file), the bodies are empty
   * and give the neutral answer, so the road is step for step what it was. None of them may draw from R.rng(). Test of that: test/road_off.js. */
  /** Is the new road on in this run? The switch is MARCH.on (off for now); turned on by __GAME_DEBUG.march({ on: true }) or by G.DATA.MARCH.on = true before the run. */
  function marchOn() { const M = G.DATA.MARCH; return !!(M && M.on && R && R.march && !R.prologue); }
  /* ---- R1: timetable, waves, coins */
  /** The stage's timetable from the seed alone (ROADPLAN B1, B2): no R, no R.rng(). Metres are those of the stage at contact.
   * -> { key, v, len, fill, beats: [{ kind: 'row' | 'wall' | 'cloth', m, bit, grp, solo, two, far, u }], events, surge: [m], shut: [[from, to]] of the contact of what is bought } or null (no sheet). */
  function marchBeats(seed, n, worldId, first, lite) {   // lite: the hazard only (asked by the stage after)
    const D = G.DATA, M = D.MARCH || EMPTY, K = M.rows || EMPTY, f0 = !!first && n === 1, i0 = f0 ? 0 : clamp(n, 1, 5), rnd = D.makeRng((num(seed, 1) ^ 0x4D415243 ^ n) >>> 0);
    const ab = rnd() < 0.5 ? 'a' : 'b', key = f0 ? 'first' : n + ab, q = (M.sheet || EMPTY)[key];
    if (!q) return null;
    const v = num(D.roadSpeed(n), 12), len = num(D.legLength(n, !!first), 1400), T = len / v, gap = num((K.gap || EMPTY)[i0], 2.4), last = q.wall, bn = (M.rival || EMPTY).banner || EMPTY, ap = num(M.appr, 6.2);
    const beats = [], shut = [[0, num(M.firstBuy, 8.3) + ap]];
    let grp = 0;
    const add = (kind, s, o) => { const b = Object.assign({ kind, m: s * v, bit: 0, grp, solo: false, two: false, far: false, u: rnd() }, o); beats.push(b); return b; };
    // the course: rows, then a wall; once or twice. One step in it may be two lanes wide and gets farGap more
    const C = (K.course || EMPTY_LIST)[i0] || [3], rows = C.reduce((p, c) => p + c, 0), farK = 1 + Math.floor(rnd() * (rows - 1));
    let t = num(q.course[0], 20), k = 0;
    grp++;
    for (const cnt of C) {
      for (let i = 0; i < cnt; i++, k++) { const far = k === farK && i > 0; if (far) t += num(K.farGap, 0.5); add('row', t, { k, far }); t += gap; }
      t += num(K.wallGap, 3.2) - gap; add('wall', t, { k: -1 }); t += num(K.afterWall, 2.2);
    }
    shut.push([q.course[0] - 2, t - num(K.afterWall, 2.2) + 1]);
    // one or two rows before a wave
    const stones = (s, c) => { grp++; for (let j = c - 1; j >= 0; j--) add('row', s - j * gap, { k: c - 1 - j, solo: true }); shut.push([s - (c - 1) * gap - 2, s]); };
    for (const w of q.waves) if (w[1] > 0) stones(w[0] - 2, w[1]);
    // gifts and the hazard, in the form rollEvents gives them
    const biome = (D.stageBiome(worldId, n) || EMPTY).id, d0 = num(D.roadStart(n, !!first), 0), EV = D.EVENTS || EMPTY, order = D.EVENT_ORDER || Object.keys(EV), ev = [];
    const draw = (s, ok, u) => { let tot = 0; const L = []; for (const id of order) { const w = EV[id] && ok(id, EV[id]) ? num(D.eventWeight(id, biome, d0 + s * v, worldId), 0) : 0; if (w > 0) { L.push([id, w]); tot += w; } } u *= tot; for (const c of L) { u -= c[1]; if (u < 0) return c[0]; } return L.length ? L[L.length - 1][0] : null; };
    const got = [];
    q.gift.forEach((s, i) => { const id = draw(s, (id, e) => (e.type === 'gift' || (i > 0 && e.type === 'choice')) && got.indexOf(id) < 0, rnd()); if (id) { got.push(id); ev.push({ at: s * v / len, id, fired: false }); } });
    let hazard = null;
    if (q.hazard != null) {
      const u = rnd(), before = n > 1 ? marchBeats(seed, n - 1, worldId, first, true) : null, prev = before && before.hazard, ok = (id, e) => (e.type === 'hazard' || e.type === 'terrain') && id !== 'dust_storm' && id !== 'roadblock' && id !== 'bridge';
      if (ab === 'a' && n > 2 && num(D.eventWeight('bridge', biome, d0 + q.hazard * v, worldId), 0) > 0) hazard = 'bridge';   // the sheets a leave it the 22 s it needs
      else hazard = draw(q.hazard, (id, e) => ok(id, e) && id !== prev, u) || draw(q.hazard, ok, u);
      if (hazard) ev.push({ at: q.hazard * v / len, id: hazard, fired: false }); else stones(q.hazard + 5, 1);
    }
    if (lite) return { hazard };
    if (q.stone != null) stones(q.stone, 1);
    // the banners and the last wall
    const ends = n >= 5 ? q.b[1] + 4.1 : 1e6;
    add('cloth', num(bn.a, 6.5), { i: 0 }); add('cloth', q.b[0], { i: 1 });
    shut.push([num(bn.a, 6.5) - 1, num(bn.a, 6.5) + num(bn.winFirst, 4)], [q.b[0] - 1, ends]);
    if (last != null) { grp++; add('wall', last, { k: -1, last: true }); }
    beats.sort((p, c) => p.m - c.m || (p.kind < c.kind ? -1 : 1));
    let two = false;
    beats.forEach((b, i) => { b.bit = i; if (b.kind === 'row') { two = !two && !b.far && (b.solo || b.k > 0) && rnd() < num(K.twoOpen, 0.25); b.two = two; } });
    ev.sort((p, c) => p.at - c.at);
    // the waves: { m, sec: what it is worth, in seconds of the road's points, u: for its leader }. Where no hazard was to be had a wave stands in its place and takes a third of the one before and of the one after
    const W = (M.waveSec || EMPTY_LIST)[i0], sec = num(W && typeof W === 'object' ? W[ab] : W, 9), waves = q.waves.map((w) => ({ m: w[0] * v, sec, u: 0 }));
    const between = (s) => { const m = s * v, i = waves.findIndex((w) => w.m > m), near = [waves[i - 1], waves[i]].filter(Boolean); let give = 0; near.forEach((w) => { give += w.sec / 3; w.sec *= 2 / 3; }); waves.splice(i < 0 ? waves.length : i, 0, { m, sec: give, u: 0 }); };
    if (q.hazard != null && !hazard) between(q.hazard + 7);
    if (q.quiet != null && (hazard || Math.abs(q.hazard + 7 - q.quiet) > 4)) between(q.quiet);      // where 14 s and more lay between two waves, the road was empty for up to 7 s: the same foes, in three parts
    for (const w of waves) w.u = rnd();
    const trails = marchTrails(M, n, v, len, q, beats, ev, rnd, f0), pays = num((M.coins || EMPTY).pay, 1.15), every = num(dget('ROAD.milestoneEvery', 500), 500);
    let sum = 0; for (let k = Math.floor(d0 / every) + 1; k * every <= d0 + len; k++) sum += num(D.milestoneCoins(k * every / 1000), 0);      // what the 500 m marks of this stage pay on the old road
    return { key, v, len, first: f0, beats, waves, trails, coin: pays * sum / Math.max(1, trails.reduce((p, t) => p + t.n, 0)), events: ev, hazard, surge: q.surge.map((s) => (s - ap) * v), shut: shut.map((w) => [w[0] * v, w[1] * v]).sort((p, c) => p[0] - c[0]), appr: ap * v };
  }
  /** The trails of coins (step 6). They lead to something or ask for a move: 'to' from the side to the middle, where the banner's cart waits; 'gap' into the open lane of a row; 'arc' over a low wall; and, where the road
   *  would ask nothing for a while, 'step' (never begins in the lane he is in, and changes lanes once) and 'hop' (hangs so high that he has to jump). -> [{ kind, m: of its first coin at contact, n, gap: u between two, ref: the row's bit, u, w }] */
  function marchTrails(M, n, v, len, q, beats, ev, rnd, f0) {
    const K = M.coins || EMPTY, st = num(K.step, 60), N = num(K.n, 6), N2 = num(K.more, 5), T = len / v, out = [], busy = [], bn = (M.rival || EMPTY).banner || EMPTY, arc = K.arc || [80, 98, 80], hang = num(K.arcStep, 26);
    if (!(N > 0)) return out;
    const sec = (cnt) => (cnt - 1) * st / (v * 10), put = (kind, end, cnt, ref) => { const t = { kind, m: end * v - (kind === 'arc' ? 1 : cnt - 1) * (kind === 'arc' ? hang : st) / 10, n: cnt, gap: kind === 'arc' ? hang : st, ref: ref == null ? -1 : ref, u: rnd(), w: rnd() }; out.push(t); busy.push([t.m / v, end]); return t; };
    // what else asks him to move: banners, the course, single rows, gifts and the hazard
    for (const b of beats) { const s = b.m / v; if (b.kind === 'cloth') busy.push([s - 1, s + (b.i ? num(bn.win, 3.2) : num(bn.winFirst, 4)) + 1]); else busy.push([s - 1.6, s + 0.4]); }
    busy.push([q.course[0], q.course[1]]);
    for (const e of ev) { const s = e.at * T, ty = ((G.DATA.EVENTS || EMPTY)[e.id] || EMPTY).type; busy.push([s + 0.5, s + (e.id === 'bridge' ? 22 : ty === 'gift' || ty === 'choice' ? 12 : 14)]); }
    const cloths = beats.filter((b) => b.kind === 'cloth'), rows = beats.filter((b) => b.kind === 'row'), course = rows.filter((b) => !b.solo), walls = beats.filter((b) => b.kind === 'wall');
    for (const b of cloths) put('to', b.m / v - num(K.lead, 0.85), N);
    if (course.length) put('gap', course[0].m / v, N2, course[0].bit);
    if (n > 1) { const r = rows.find((b) => b.solo && b.m / v > num(q.surge[0], 51) + 3); if (r) put('gap', r.m / v, N2, r.bit); }
    if (q.stone != null) { const r = rows.find((b) => Math.abs(b.m / v - q.stone) < 0.1); if (r) put('gap', r.m / v, N2, r.bit); }
    for (const w of walls) put('arc', w.m / v, arc.length);
    if (n >= 5) put('step', T - 4, N2);                              // the last one lies on the free way to the gate
    put('step', num(bn.a, 6.5) + num(f0 ? bn.winFirst : bn.win, 3.2) + 0.85 + sec(N), N);      // between banner A and the first wave nothing else asks for him
    // the longest quiet stretches, one trail in the middle of each
    for (let i = 0, end = n >= 5 ? T - 6 : T - 13; i < num(K.quiet, 3); i++) {
      const b = busy.slice().sort((a, c) => a[0] - c[0]); let at = q.course[1], best = null;
      for (const w of b.concat([[end, end]])) { if (w[0] - at > (best ? best[1] - best[0] : 0)) best = [at, Math.min(w[0], end)]; at = Math.max(at, w[1]); }
      const hop = i % 3 === 1, cnt = hop ? 2 + arc.length : N2, len2 = hop ? (st * 2 + hang * 2) / (v * 10) : sec(cnt);
      if (!best || best[1] - best[0] < len2 + num(K.air, 1) * 2) break;
      const t = put(hop ? 'hop' : 'step', (best[0] + best[1]) / 2 + len2 / 2, cnt); if (hop) { t.m = ((best[0] + best[1]) / 2 - len2 / 2) * v; busy[busy.length - 1][0] = t.m / v; }
    }
    return out.sort((a, b) => a.m - b.m);
  }
  /** setupLeg, just before rollEvents (which asks marchEvents), and restoreRun: the stage's timetable, from R.seed and n. next: the first beat that has not come into view; live: the stones and walls on the road;
   * open: the open lanes of every row, once settled; gone: bits of what is over or left out; hit: bits of the rows run into; torn: of the banners broken on this stage; cloth: the banner under way; si: the next surge; wi: the next wave, wave: the one that is being bought ({ n, left, flow, lead, lane }), keep: the trickle's own purse meanwhile, drip: points that go into the trickle, leader: the kind that led the last wave; ti: the next trail, coins: those on the road, got: how many he has taken. */
  function marchSheet(n) {
    const on = G.DATA.MARCH && G.DATA.MARCH.on && !R.prologue, B = on ? safe('marchBeats', marchBeats, null, R.seed, n, R.worldId, !!R.firstRunEver) || null : null;
    R.march = { stage: n, key: B ? B.key : null, sheet: B, next: 0, live: [], open: {}, gone: 0, si: 0, wi: 0, wave: null, keep: null, drip: 0, leader: null, ti: 0, coins: [], row: 0, got: 0, hit: 0, torn: 0, cloth: null, rival: null };
    R.marchTorn = 0;
  }
  /** rollEvents, first line: the sheet's gifts and hazard in today's form [{ at, id, fired }], or null = roll them as today. */
  function marchEvents(n) { const B = R.march && R.march.stage === n ? R.march.sheet : null; return B ? B.events.map((e) => ({ at: e.at, id: e.id, fired: false })) : null; }
  /** Drachmae of a foe on the road: crowds are cheaper foes than the trickle was, so a stage would pay less than today for the same level (road_pace.js, M11). */
  function marchPurse() { return marchOn() && R.stage === 'road' ? num((G.DATA.MARCH.purse || EMPTY)[R.worldId], 1) : 1; }
  /** Where the point m of the stage is now (world x). A piece in view keeps q.ox - R.scrollX instead: it stays glued to the road also while he lies on it. */
  function marchX(m) { return V().w * 0.3 + (m - R.legRoad) * 10; }
  /** After an interruption (CONTINUE, a rise after a fall): everything nearer than sec seconds is over; what is further away comes. */
  function marchSync(sec) {
    const H = R.march, B = H && H.sheet;
    if (!B) return;
    const near = num(sec, 3) * B.v, rx = R.runner.x;
    for (const b of B.beats) if (b.m < R.legRoad + near) H.gone |= 1 << b.bit;
    H.live = H.live.filter((q) => { const x = q.ox - R.scrollX; if ((x - rx) / 10 >= near) { H.gone &= ~(1 << q.b.bit); return true; } H.gone |= 1 << q.b.bit; if (R.boom && x > rx - 60) for (let i = 0; i < 3; i++) if (!q.open || !q.open[i]) addEffect('dust', x, 335 + 70 * i, { life: 0.5, r: 30, h: 6 }); return false; });
    if (H.cloth) clothEnd(false);
    while (H.si < B.surge.length && B.surge[H.si] < R.legRoad) H.si++;
    while (H.wi < B.waves.length && B.waves[H.wi].m - B.appr < R.legRoad) H.wi++;      // a wave under way is over
    H.wave = H.keep = null;
    while (H.ti < B.trails.length && marchX(B.trails[H.ti].m) - rx < near * 10) H.ti++;      // so is a trail he has begun
    H.coins = H.coins.filter((c) => c.ox - R.scrollX - rx >= near * 10);
  }
  /** Once a step on the road (step, before the director): what comes into view. */
  function updateMarch(dt) {
    const H = R.march, B = H.sheet;
    if (!B || R.stage !== 'road') return;
    H.m = R.legRoad;
    marchWaves(dt);
    marchCoinStep();
    const seen = num(AP('spawnX', 1180), 1180);
    while (H.next < B.beats.length) {
      const b = B.beats[H.next], x = marchX(b.m) + (b.kind === 'cloth' ? num(dget('MARCH.rival.banner.near', 130), 130) : 0);
      if (x > seen) break;
      H.next++;
      if (H.gone & (1 << b.bit)) continue;
      if ((b.solo || b.kind === 'cloth') && (foxAlive() || R.foxWarnT > 0)) { H.gone |= 1 << b.bit; continue; }   // the fox has the road to herself
      if (b.kind === 'cloth') { clothSpawn(b.i); continue; }
      H.live.push({ b, kind: b.kind, ox: x + R.scrollX, x, px: x, t0: R.t, open: b.kind === 'row' ? marchOpen(b) : null, hit: null });
    }
  }
  /** The open lanes of row b ([bool x 3]); settled here for the rest of its group. Never the lane of the row before; the first of a group never the lane he stands in; a row with two open lanes shuts the one that was open. */
  function marchOpen(b) {
    const H = R.march;
    if (H.open[b.bit]) return H.open[b.bit];
    const y = R.runner.y;
    let prev = y < 370 ? 0 : y > 440 ? 2 : 1, back = false, first = true;
    for (const q of H.sheet.beats) {
      if (q.grp !== b.grp || q.kind !== 'row' || q.m < b.m) continue;
      let o;
      if (q.two) { o = [true, true, true]; o[prev] = false; back = true; } else {
        const lane = back ? prev : first ? [[1, 2], [0, 2], [0, 1]][prev][q.u < 0.5 ? 0 : 1] : prev === 1 ? (q.u < 0.5 ? 0 : 2) : q.far ? 2 - prev : 1;
        o = [false, false, false]; o[lane] = true; prev = lane; back = false;
      }
      first = false;
      H.open[q.bit] = o;
    }
    return H.open[b.bit];
  }
  /** The waves: a crowd is bought in one go, so that it arrives together. Its points do not depend on what was saved before: the trickle's purse is put aside meanwhile, and the director buys as always. */
  function marchWaves(dt) {
    const H = R.march, B = H.sheet, d = R.dir;
    let w = H.wave;
    while (H.wi < B.waves.length && R.legRoad >= B.waves[H.wi].m - B.appr) {
      const q = B.waves[H.wi], n = H.wi++;
      if (R.warned || R.legRoad - q.m + B.appr > B.v) continue;                    // long past: the road was skipped
      const mc = dget('SPAWN.mercy', EMPTY) || EMPTY, low = R.runner.hp < R.runner.maxHp * num(mc.hpFrac, 0.25) && R.mercyUsed < num(mc.maxSecPerLeg, 10), rg = AP('budgetMultRange', [0.5, 2]);
      const pts = q.sec * num((G.DATA.MARCH.waveK || EMPTY)[R.worldId], 1) * num(G.DATA.budgetRate(dkmNow(), R.leg), 1) * (low ? num(mc.mult, 0.8) : 1) * clamp(num(AP('budgetMult', 1), 1), rg[0], rg[1]) * worldDiff('budget');
      if (R.boomRampT < num(dget('BOOM.rampSec', 5), 5)) { H.drip += pts; continue; }      // he has just got up again: they come one by one
      if (w) marchWaveEnd();
      w = H.wave = { n, left: pts, flow: pts / num(dget('MARCH.letIn', 1.5), 1.5), lead: true, u: q.u, lane: Math.floor(q.u * 3), foes: 0 };
      H.keep = { budget: d.budget, pending: d.pending, cost: d.pendingCost, touched: d.touched };
      d.budget = 0; d.pending = null;
    }
    if (w) {
      if (w.left > 0 && (w.foes >= num(dget('MARCH.maxFoes', 20), 20) || countEnemies() + incomingCount() >= num(dget('MARCH.maxRoad', 36), 36))) { H.drip += w.left; w.left = 0; }
      const f = Math.min(w.left, w.flow * dt);
      w.left -= f; d.budget += f;
      if (w.left <= 1e-6 && !w.lead && (!d.pending || d.budget < d.pendingCost)) marchWaveEnd();
    } else if (H.drip > 0 && marchMult() > 0) {
      const f = Math.min(H.drip, num(dget('MARCH.drip', 0.6), 0.6) * num(G.DATA.budgetRate(dkmNow(), R.leg), 1) * dt);
      H.drip -= f; d.budget += f;
    }
  }
  function marchWaveEnd() {
    const H = R.march, d = R.dir, k = H.keep;
    H.wave = H.keep = null;
    if (!k) return;
    d.budget += k.budget;
    if (k.pending) { d.pending = k.pending; d.pendingCost = k.cost; d.touched = k.touched; } else d.pending = null;
  }
  /** rollType, first line: the first pack of a wave, its leader, or null. Drawn from the kinds allowed now, never the leader of the wave before; every third wave is led by a flyer if one may come. */
  function marchLeader() {
    const H = R.march, w = H.wave;
    if (!w || !w.lead) return null;
    w.lead = false;
    const ws = G.DATA.spawnWeights(dkmNow(), R.worldId), most = marchMaxCost(), L = [[], []];
    for (const id in ws) { const def = enemyDef(id); if (ws[id] > 0 && id !== H.leader && num(def.cost, 1) <= most && typeAllowed(id) && marchAllows(id)) L[def.flying ? 1 : 0].push([id, ws[id]]); }
    const c = w.n % 3 === 2 && L[1].length ? L[1] : L[0];
    if (!c.length) return null;
    let u = w.u * c.reduce((p, q) => p + q[1], 0);
    for (const q of c) { u -= q[1]; if (u < 0) return (H.leader = q[0]); }
    return (H.leader = c[c.length - 1][0]);
  }
  /** updateDirector: where a pack that is bought now enters. The walkers of a wave take the three lanes in turn, so that the crowd fills the road; else undefined, as always. */
  function marchPlace(id) {
    const w = R.march.wave, def = enemyDef(id);
    if (!w || !def) return undefined;
    w.foes += Math.max(1, num(def.pack, 1));
    if (def.flying) return undefined;
    const k = w.lane++;
    return { y: 335 + 70 * (k * 2 % 3) + (k * 7 % 5 - 2) * 5 };
  }
  /** The director's points are multiplied by this: 1 = as today; 0 = nothing is bought, not even from the bank. Counted by the moment a walker bought now would reach him. */
  function marchMult() {
    const B = R.march.sheet;
    if (!B || R.stage !== 'road') return 1;
    const x = R.legRoad + B.appr;
    for (const w of B.shut) if (x >= w[0] && x < w[1]) return 0;
    return R.dir.surgeLeft > 0 ? 1 : R.ambushT > 0 ? num(dget('MARCH.looseAmbush', 0.75), 0.75) : num(dget('MARCH.loose', 0.35), 0.35);
  }
  /** Is a surge due now? every: seconds between two of them on the old road; here the sheet says it. */
  function marchSurgeDue(d, every) {
    const H = R.march, B = H.sheet;
    if (!B) return d.roadTime >= every && !R.warned;
    let due = false;
    while (H.si < B.surge.length && R.legRoad >= B.surge[H.si]) { due = R.legRoad - B.surge[H.si] < B.v; H.si++; }
    return due && !R.warned;
  }
  /** The highest price a kind may have now (rollType); 0 = no limit, as today. In a wave: a share of what it has left, so that one dear foe does not swallow it. */
  function marchMaxCost() {
    const w = R.march.wave;
    if (!w) return 0;
    const left = w.left + R.dir.budget;
    return Math.max(0.01, num(dget('MARCH.dearest', 0.5), 0.5) * left, Math.min(left, 2.5));
  }
  /** May this kind be bought now? Not when it would run through stones on the way (or stones through it, if it is slower than the road); quick ones never behind stones; flyers pass over them.
   *  And nobody whose own pace brings him to the hero while a banner runs (the shut windows only know the pace of a common walker). */
  function marchAllows(id) {
    const H = R.march, B = H.sheet, def = enemyDef(id), most = num((G.DATA.MARCH.alone || EMPTY)[R.worldId], 0);
    if (!B || !def || R.stage !== 'road') return true;
    if (most > 0 && num(def.pack, 1) <= 1) { let n = 0; for (const e of R.enemies) if (e.id === id && !e.dead) n++; for (const q of R.incoming) if (q.id === id) n += q.n; if (n >= most) return false; }      // archers, riders and unicorns: only so many of a kind on the road at once
    { const s = 0.8 + 860 / Math.max(20, num(def.speed, 160)); for (const b of B.beats) if (b.kind === 'cloth' && !(H.gone & (1 << b.bit))) { const g = (b.m - R.legRoad) / B.v; if (s > g - 1 && s < g + BN('win', 3.2) + 0.5) return false; } }
    if (def.flying) return true;
    const v = Math.max(20, num(def.speed, 160)), lead = 0.8, way = 892, road = B.v * 10, at = lead + way / v, quick = v > num(dget('MARCH.fastMax', 200), 200), slow = v < road || !!def.laneBlock || id === 'khalkeos';
    for (const b of B.beats) {
      if (b.kind === 'cloth' || (H.gone & (1 << b.bit))) continue;
      const s = (b.m - R.legRoad) / B.v;                       // seconds until he meets the stones
      if (s < 0) continue;
      if (s > 16) break;
      const behind = (s - lead) * road < way;                  // they are on the road before the foe
      if (behind ? quick || s > at - 0.3 : slow) return false;
    }
    return true;
  }
  /** Must a card wait, because a row, a wall or a banner is close? Measured from where HE stands (at the front of his box stones come up to 2 s sooner), and until the stones are half a second behind him; never while he is in the air. */
  function marchCardWait() {
    const H = R.march, B = H.sheet;
    if (!B || R.stage !== 'road') return false;
    if ((H.cloth && !H.cloth.over && H.cloth.go) || R.t < num(H.clothT, -9) + 1 || (R.jump && R.jump.on)) return true;      // before go the banner rolls with the road and counts by its distance like a row: else the prize card after a boss lost a race of 0.3 s against the first banner coming into view and waited 10 s
    const w = num(dget('MARCH.cardWait', 3.3), 3.3), x = R.runner.x, v = B.v * 10, soon = (s) => s > -0.5 && s <= w;
    for (const q of H.live) if (soon((q.ox - R.scrollX - x) / v)) return true;      // what lies on the road; the banners come from the sheet
    for (const b of B.beats) if (b.kind === 'cloth' && !(H.gone & (1 << b.bit)) && soon((marchX(b.m) - x) / v)) return true;
    return false;
  }
  /** Do the coins on the road pay what the 500 m marks pay on the old one? Then milestones() pays nothing. */
  function marchCoins() { return !!(R.march.sheet && R.march.sheet.trails.length); }
  /** Lays the coins of a trail when its first one comes into view: from here on its lanes are settled. */
  function trailLay(q) {
    const H = R.march, y = R.runner.y, mine = y < 370 ? 0 : y > 440 ? 2 : 1, other = [[1, 2], [0, 2], [0, 1]][mine][q.u < 0.5 ? 0 : 1], side = (l) => (l === 1 ? (q.w < 0.5 ? 0 : 2) : 1), K = dget('MARCH.coins', EMPTY), A = K.arc || [80, 98, 80], hang = num(K.arcStep, 26), st = num(K.step, 60);
    if ((q.kind === 'to' || q.kind === 'arc') && foxAlive()) return;
    let a = other, b = other;
    if (q.kind === 'to') { a = q.u < 0.5 ? 0 : 2; b = 1; }
    else if (q.kind === 'gap') { const r = H.sheet.beats.find((o) => o.bit === q.ref); if (!r || (H.gone & (1 << r.bit)) || foxAlive()) return; const o = marchOpen(r); b = o[mine] ? mine : o[1] ? 1 : o[0] && o[2] ? (q.u < 0.5 ? 0 : 2) : o[0] ? 0 : 2; a = b; }
    else if (q.kind === 'step') b = side(a);
    else if (q.kind === 'arc') a = b = mine;
    const x0 = marchX(q.m) + R.scrollX;
    for (let i = 0; i < q.n; i++) {
      const up = q.kind === 'arc' ? i : q.kind === 'hop' ? i - (q.n - A.length) : -1, x = q.kind === 'hop' && up >= 0 ? (q.n - A.length) * st + up * hang : i * q.gap;
      H.coins.push({ coin: true, ox: x0 + x, x: 1e9, y: 335 + 70 * lerp(a, b, smooth(clamp01((i - 1) / Math.max(1, q.n - 3)))), z: up >= 0 ? A[up] : 0, k: i, t0: -1, got: -1, uid: (H.row = num(H.row, 0) + 1), run: q });
    }
  }
  /** The coins on the road: what comes into view, what he touches. One that hangs in the air he only gets with a jump. */
  function marchCoinStep() {
    const H = R.march, B = H.sheet, r = R.runner, K = dget('MARCH.coins', EMPTY), seen = num(AP('spawnX', 1180), 1180), z = R.jump && R.jump.on ? num(R.jump.z, 0) : 0;
    while (H.ti < B.trails.length && marchX(B.trails[H.ti].m) <= seen) trailLay(B.trails[H.ti++]);
    for (const c of H.coins) {
      c.x = c.ox - R.scrollX;
      if (c.t0 < 0) { if (c.x > seen) continue; c.t0 = R.t; }
      if (c.got >= 0 || Math.abs(c.x - r.x) > num(K.reachX, 22) || Math.abs(c.y - r.y) > num(K.reachY, 30) || (c.z > 0 && z + num(K.reachZ, 66) < c.z)) continue;
      c.got = R.t; H.got++; c.run.hits = num(c.run.hits, 0) + 1;
      addCoins(B.coin * num(r.stats.coinMult, 1) * chainMult(), 'milestones');
      sfx('coin', { pitch: 1 + 0.07 * (c.run.hits - 1) });
    }
    while (H.coins.length && (H.coins[0].x < r.x - 200 || (H.coins[0].got >= 0 && R.t - H.coins[0].got > 0.3))) H.coins.shift();
  }
  /* ---- R2: stones, walls, banners, the guard */
  /** Rows of stones and low walls, moved with the road; step calls updateRows (and updateRivalAhead) right after updateMarch. */
  function updateRows(dt) {
    const H = R.march, B = H.sheet, r = R.runner, K = dget('MARCH.rows', EMPTY);
    void dt;
    if (!B) return;
    const reach = num(K.half, 4) + num(r.radius, 16);
    for (const q of H.live) {
      q.px = q.x; q.x = q.ox - R.scrollX;
      const dx = q.x - r.x, s = dx / (B.v * 10);
      if (q.kind === 'wall') {
        if (!q.tip && s <= 3) { q.tip = true; duelTip('jumpRoad'); }
        if (!q.warn && s <= 1.5) { q.warn = true; sfx('wave_low', panOpts(q.x, 405, { vol: 0.6 })); }
      }
      if (H.gone & (1 << q.b.bit)) continue;
      if (dx < -reach) { H.gone |= 1 << q.b.bit; continue; }
      if (dx <= reach) rowContact(q);
    }
    if (H.live.length && H.live[0].x < r.x - 330) H.live.shift();
  }
  /** The middle of him at y stands in the way of row q: no open lane reaches so far (the edge of a stone forgives K.edge). */
  function rowBlocked(q, y, edge) {
    if (!q.open) return true;
    const L = V().laneBounds || [[300, 370], [370, 440], [440, 510]];
    for (let i = 0; i < 3; i++) if (q.open[i] && y >= L[i][0] - edge && y <= L[i][1] + edge) return false;
    return true;
  }
  /** He is beside, over or in the stones of q. One hit a row at most; a share of his full health; his armour is added first because hurtRunner takes it off flat. */
  function rowContact(q) {
    const H = R.march, r = R.runner, K = dget('MARCH.rows', EMPTY), i = H.sheet.first ? 0 : clamp(R.leg, 1, 5), wall = q.kind === 'wall';
    if (q.hit || !rowBlocked(q, r.y, num(K.edge, 4))) return;
    if (overLow('roadblock')) return;
    const got = hurtRunner(num((K.share || EMPTY)[i], 0.05) * r.maxHp + num(r.stats.armor, 0), 'roadblock', { contact: true, knock: { x: -num(wall ? K.wallPush : K.push, 90), y: 0 } });
    if (got == null) return;                                   // he cannot be hurt just now (a dash, a blow a moment ago)
    H.hit |= 1 << q.b.bit;
    q.hit = { t: R.t, y: r.y };                                // that part of it breaks (js/art_road.js)
    addEffect('dust', q.x, r.y, { life: 0.5, r: 34, h: 8 });
    if (!S.reducedMotion) addTrauma(0.12);
  }
  /** Is a row or a wall on the road ahead of him? Then the fox waits. */
  function rowOnRoad() { const H = R.march; return !!(marchOn() && H.live.length && H.live.some((q) => q.x > R.runner.x - 20)); }
  function BN(k, d) { return num(dget('MARCH.rival.banner.' + k, d), d); }
  /** Banner i (0 = A, 1 = B): a cart, a prop in R.enemies (e.cloth) whose tick is clothTick. R.march.cloth is its state; the drawing reads the same (roadItems). */
  function clothSpawn(i) {
    const H = R.march, b = H.sheet.beats.find((q) => q.kind === 'cloth' && q.i === i), sv = getSave();
    if (!b) return null;
    if (H.cloth && !H.cloth.over) clothEnd(false);
    if (H.cloth) H.cloth.e.dead = true;
    const easy = i === 0 && !S.clothLearnt && !(sv && sv.tips && sv.tips.cloth);      // the first he breaks in his life: it does not swing and gives more time
    const e = addProp('cloth', marchX(b.m) + BN('near', 130), 405, { cloth: true, radius: 30, fadeSec: Infinity, tick: clothTick });
    H.cloth = { e, i, bit: b.bit, easy, win: easy ? BN('winFirst', 4) : BN('win', 3.2), side: b.u < 0.5 ? -1 : 1, rival: R.plannedBoss, go: false, t: 0, line: false, lane: 1, toY: 405, swung: false, dodgeT: null, lost: false,
      need: clothNeed(easy), left: clothNeed(easy), due: 0, extra: 0, acc: 0, pause: 0, opened: false, store: BN('tapStore', 2), hit: false, hitOnce: false, armed: 0, f0: R.btn.attack.fired, s0: R.btn.special.fired, u0: num(R.abilityUses, 0), x0: R.runner.x, ropes: 3, over: null, overT: 0,
      t0: R.t, goT: -1, n: 0, paid: 0, log: [], hits: [], jerkT: -9, hitT: -9, twitchT: -9, lurchT: -9, snapT: [-1, -1, -1] };      // from t0 on: what the picture needs; log: what each paid hit took (tests)
    return H.cloth;
  }
  /** The health of a banner: seconds behind it, ATTACK held. Its own number for the first of his life and for every stage. */
  function clothNeed(easy) { const a = dget('MARCH.rival.banner.need', 2.2); return Array.isArray(a) ? num(a[easy ? 0 : clamp(num(R.leg, 1), 1, a.length - 1)], 2.2) : num(a, 2.2); }
  /** How far ahead of him it is, t s after go: it comes closer in lurches, one with each rope that snaps. */
  function clothGap(t, win) {
    const near = BN('near', 130), st = (near - BN('end', 36)) / 3;
    return near - st * (clamp01((t - win / 3) / 0.15) + clamp01((t - win * 2 / 3) / 0.15));
  }
  /** ATTACK is ready the moment he comes into its lane, and aims at it at once (otherwise a throw just spent on empty road would cost him the banner). */
  function clothArm() { const w = btnWeapon('attack'); if (w) w.timer = Math.min(num(w.timer, 0), BN('ready', 0.05)); refreshAim('attack'); refreshAim('special'); }
  /** The cart's step (from updateProp, after the weapons): where it is, what he owes, what the hit since the last step pays. */
  function clothTick(e, dt) {
    const H = R && R.march, c = H && H.cloth;
    if (!c || c.e !== e || !marchOn()) { e.dead = true; return; }
    if (c.over) { clothAfter(c, dt); return; }
    if (R.runnerDead || R.death) { clothEnd(false); return; }
    const r = R.runner, v = H.sheet.v * 10, need = c.need, half = BN('half', 34);
    if (!r.surging) c.x0 = r.x;                                // Penthesilea's ULTIMATE throws her far ahead and back: the place from before counts
    const gap = e.x - c.x0;
    if (!c.go) {
      c.f0 = R.btn.attack.fired; if (gap > BN('near', 130) + BN('early', 1) * v) { c.s0 = R.btn.special.fired; c.u0 = num(R.abilityUses, 0); }
      if (c.hit) { c.hit = false; clothMark(c); sfx('armor_clank', panOpts(e.x, e.y, { vol: 0.35, pitch: 1.5 })); }
      if (gap > BN('near', 130)) return;
      // go: the ropes jerk tight. From the middle it swings one lane over, away from him; else it stays there, and the cloth drops open
      c.go = true; c.goT = R.t; e.scroll = false;
      if (!c.easy && Math.abs(r.y - 405) <= half) { c.swung = true; c.side = r.y > 415 ? -1 : r.y < 395 ? 1 : c.side; c.lane = 1 + c.side; c.toY = 405 + 70 * c.side; }
      sfx('armor_clank', panOpts(e.x, e.y, { vol: 1.2, pitch: 0.7 }));
      for (const q of [-28, 28]) addEffect('dust', e.x - 8, e.y + q, { life: 0.45, r: 26, h: 6 });
    } else c.t += dt;
    const was = e.y, st = BN('swing', 0.3), D = dget('MARCH.rival.banner.dodge', EMPTY) || EMPTY;
    let y = c.swung ? 405 + 70 * c.side * clamp01(c.t / st) : 405;
    if (c.dodgeT == null && !c.easy && R.leg >= num(D.stage, 3) && c.t >= num(D.at, 1.3)) {      // from stage 3: once more, if he is behind it
      c.dodgeT = c.line ? c.t : -1;
      if (c.line) { c.y1 = y; c.y2 = c.swung ? 405 : 405 + 70 * c.side; c.lane = c.swung ? 1 : 1 + c.side; c.toY = c.y2; sfx('armor_clank', panOpts(e.x, e.y, { vol: 0.9, pitch: 0.8 })); }
    }
    if (c.dodgeT >= 0 && c.dodgeT != null) y = lerp(c.y1, c.y2, clamp01((c.t - c.dodgeT) / num(D.sec, 0.5)));
    e.x = c.x0 + clothGap(c.t, c.win); e.y = y; e.vx = 0; e.vy = dt > 0 ? (y - was) / dt : 0;
    const k = Math.min(2, Math.floor(c.t / (c.win / 3)));
    if (3 - k < c.ropes) { c.ropes = 3 - k; c.snapT[k - 1] = R.t; c.lurchT = R.t; sfx('rope_snap', panOpts(e.x, e.y)); }
    // it can be hit from its lane only, and not while it is being jerked aside
    const before = c.line, line = c.line = !(c.swung && c.t < st) && Math.abs(r.y - y) <= half;
    e.untargetable = !line;
    if (line && !(c.armed & 1)) { c.armed |= 1; clothArm(); }
    if (c.dodgeT >= 0 && c.dodgeT != null && !line) c.lost = true;
    if (line && c.lost && !(c.armed & 2)) { c.armed |= 2; clothArm(); }
    if (line && !(c.armed & 4) && c.t >= c.win - BN('lastReady', 0.42)) { c.armed |= 4; clothArm(); }      // and once more just before the last rope goes: a slow weapon that is only held would else stand by for the end of it
    c.store = Math.min(BN('tapStore', 2), c.store + BN('tapRate', 5) * dt);
    // first what he did since the last step runs up the debt ...
    const w = btnWeapon('attack'), I = w ? num(w.cd0, 0.7) : 0.7, f = R.btn.attack.fired - c.f0, s = R.btn.special.fired - c.s0, u = num(R.abilityUses, 0) - c.u0;
    c.f0 += f; c.s0 += s; c.u0 += u;
    c.pause = Math.max(c.pause, I); if (line) c.acc += dt;
    if (f > 0 && (before || line)) { c.due = Math.min(c.due + (c.opened ? Math.min(c.acc, 1.25 * c.pause) : BN('open', 0.35)), BN('keep', 2) * c.pause + BN('open', 0.35)); c.opened = true; c.acc = 0; }      // a throw owes the time since the one before, so slow and quick weapons need equally long
    c.extra += Math.max(0, s) * BN('special', 0.8) + Math.max(0, u) * BN('ult', 1.5);
    // ... then the hit pays it
    if (c.hit) {
      c.hit = false; c.hitOnce = true; clothMark(c);
      const owe = c.due + c.extra;
      if (owe > 1e-6) {
        const d = Math.min(owe, BN('maxHit', 0.5) * need);
        c.left -= d; c.extra = owe - d; c.due = 0; c.paid++; c.jerkT = R.t; c.log.push({ t: c.t, d });
        sfx('hit_light', panOpts(e.x, e.y, { vol: 1.5, pitch: 1 + 0.09 * Math.min(8, c.paid) }));
      } else sfx('hit_light', panOpts(e.x, e.y, { vol: 0.5, pitch: 1.6 }));
    }
    if (c.left <= 1e-6) clothEnd(true);
    else if (c.t >= c.win) clothEnd(false);
  }
  function clothMark(c) { c.hitT = R.t; c.n++; if (c.hits.length > 5) c.hits.shift(); c.hits.push({ t: R.t, k: c.n, go: c.go }); }
  /** Broken: the ropes tear the empty cart away up the road, the halves of the cloth fly past him. Missed: it rolls to the side with more room and he runs past it. */
  function clothAfter(c, dt) {
    const e = c.e, r = R.runner, at = c.overT += dt;
    e.untargetable = true;
    if (c.over === 'win') {
      e.x = c.x1 + 420 * at + 1500 * at * at; e.vy = 0;
      if (c.first && at >= 0.55) { c.first = false; duelTip('cloth'); }
      if (at >= 0.7) e.dead = true;
      return;
    }
    e.y = lerp(c.y1, c.y2, smooth(clamp01(at / BN('passSec', 0.5)))); e.vy = 0;
    if (e.x < r.x - 175) e.dead = true;
  }
  /** dealDamage on a banner, any weapon: returns the damage done (0: no number, no kill). It never reaches the rules for foes. */
  function clothHit(e, amount, opts) { void amount; void opts; const c = R.march && R.march.cloth; if (c && c.e === e && !c.over && targetable(e)) c.hit = true; return 0; }
  /** refreshAim and aimLock without an angle: the record of the banner that can be hit now, picked before every foe; null = none. a: the layer the player chose himself ({layer, side}), or null: his choice wins. */
  function clothAim(a) { const c = marchOn() ? R.march.cloth : null; return c && c.go && !c.over && c.line && !c.e.dead && !(a && (a.layer === 'air' || a.side)) ? c.e : null; }
  /** ATTACK pressed; a dash begun (ds = R.duel.dash; may change where it ends); the banner's end (win: he broke it). */
  function clothPress() {                                      // hammering: out of a store that refills, so that a tired thumb loses nothing; before the first hit it is owed, after it the bar drops at once
    const c = marchOn() ? R.march.cloth : null;
    if (!c || !c.go || c.over || !c.line) return;
    const tap = c.store >= 1 ? BN('tap', 0.05) : 0;            // more than tapRate a second add nothing of their own, but lose nothing either
    if (tap) c.store -= 1; c.twitchT = R.t;
    if (c.hitOnce) { c.left -= tap + Math.min(c.acc, 1.25 * c.pause); c.acc = 0; } else c.extra += tap;      // a press also takes what the next throw would have brought, so the bar runs down under his thumb
  }
  function clothDash(ds) {                                     // a swipe goes 150 u, a lane is 70: one that would cross the cart's lane ends in it
    const c = marchOn() ? R.march.cloth : null;
    if (!c || !c.go || c.over || Math.abs(ds.dy) <= Math.abs(ds.dx)) return;
    const d = c.toY - R.runner.y;
    if (d * ds.dy > 0 && Math.abs(d) > BN('half', 34) * 0.5 && Math.abs(ds.dy) > Math.abs(d)) ds.dy = d;
  }
  function clothEnd(win) {
    const H = R.march, c = H && H.cloth;
    if (!c || c.over) return;
    const e = c.e, r = R.runner;
    c.over = win ? 'win' : 'miss'; c.overT = 0; H.clothT = R.t; H.gone |= 1 << c.bit; e.untargetable = true; c.line = false; e.vx = e.vy = 0; c.x1 = e.x; c.y1 = e.y;
    if (win) {
      c.left = 0; R.marchTorn = num(R.marchTorn, 0) | (1 << c.i); H.torn = R.marchTorn; e.scroll = false;
      const sv = getSave(); c.first = !S.clothLearnt && !(sv && sv.tips && sv.tips.cloth); S.clothLearnt = true;
      H.scraps = { ox: e.x + R.scrollX, x: e.x, y: e.y, t0: R.t, seed: c.n };
      sfx('cloth_rip', panOpts(e.x, e.y)); juice('eliteKill', { x: e.x, y: e.y });
      const p = projW(e.x, e.y, 90, {}); emit({ type: 'cloth_torn', i: c.i, bossId: c.rival, color: clothColor(c.rival), sx: p.sx, sy: p.sy });
      return;
    }
    e.scroll = true; c.left = Math.max(0, c.left);
    if (c.go && c.ropes > 0) { c.ropes = 0; c.snapT[2] = R.t; sfx('rope_snap', panOpts(e.x, e.y)); }
    sfx('stare_whoosh', panOpts(e.x, e.y, { vol: 0.6 }));
    c.y2 = e.y; for (const y of [e.y - 62, e.y + 62]) { const q = clamp(y, 322, 488); if (Math.abs(q - r.y) > Math.abs(c.y2 - r.y)) c.y2 = q; }
  }
  function clothColor(id) { return dget('MARCH.rival.cloth.' + id, '#8E1B2C'); }
  /** The rival who carries the banner, far ahead. */
  function updateRivalAhead(dt) {
    const H = R.march, B = H.sheet, b = R.boss, K = dget('MARCH.rival', EMPTY);
    if (b && num(b.crackLeft, 0) > 0 && duelFight() && !R.cut) {      // one piece of his guard falls every 0.35 s, with the sound of the cloth
      const tear = () => { const p = projW(b.x, b.y, 130, {}); emit({ type: 'guard_tear', sec: b.crackT, part: b.crackQ / Math.max(1, b.poiseMax), color: clothColor(b.id), sx: p.sx, sy: p.sy }); };      // a scrap of the banner flies off him to his guard bar: it lands when the piece falls (the UI)
      if (b.crackLeft === b.crackN && !b.crackSaid) { b.crackSaid = true; b.crackT = num(b.crackT, 0.3); tear(); }
      b.crackT = num(b.crackT, 0.3) - dt;
      if (b.crackT <= 0) { b.crackT = 0.35; b.crackLeft--; if (b.crackLeft > 0) tear(); if (num(b.broken, 0) <= 0) { b.poise = Math.max(1, num(b.poise, 0) - b.crackQ); b.hitT = Math.max(num(b.hitT, 0), 0.12); } sfx('cloth_rip', panOpts(b.x, b.y, { vol: 0.8 })); }
    }
    if (H.cloth && H.cloth.e.dead) H.cloth = null;
    if (!B || R.stage !== 'road') return;
    const left = R.legLen - R.legRoad, id = R.plannedBoss, def = bossDef(id);
    if (R.warned && !H.short) {                                  // "RIVAL AHEAD" has to be gone when his banner opens: it hangs where the line stands
      H.short = true; const q = B.beats.find((o) => o.kind === 'cloth' && o.i === 1), s = q ? (q.m - R.legRoad) / B.v - 0.2 : 9;
      if (q && !(H.gone & (1 << q.bit)) && s < 2.4) emit({ type: 'banner_short', sec: Math.max(0.6, s) });
    }
    if (!H.prepped && left <= num(K.prep, 210)) { H.prepped = true; if (G.ART && typeof G.ART.prepareBoss === 'function') safe('ART.prepareBoss', G.ART.prepareBoss, G.ART, id); }
    if (!H.rival) {
      if (!R.warned || !def || def.final || finalStage(R.leg) || R.resumeBoss || (R.holds && R.holds[R.leg] && R.holds[R.leg].id === id)) return;
      const q = B.beats.find((o) => o.kind === 'cloth' && o.i === 1);
      if (q && !(H.gone & (1 << q.bit))) return;                // first his banner; then, where it hung, he himself
      H.rival = { kind: 'rival', id, runnerId: def.runner || id, size: num(def.size, 200), final: false, phase: 0, t0: R.t, x: R.runner.x + num(K.lead, 600), y: 405 };
      H.rival.px = H.rival.x; H.rival.py = 405;
    }
    const q = H.rival, s = left / B.v, away = num(K.awaySec, 3);
    q.px = q.x; q.py = q.y;
    q.x = R.runner.x + lerp(num(K.lead, 600), num(K.far, 1250), smooth(clamp01(1 - s / away)));
    q.y = 405 + 16 * Math.sin((R.t - q.t0) * 1.7) * clamp01((s - 0.4) / 1.5);      // he does not run like on rails
  }
  /** initPoise, last line: what the broken banners cost his first guard: sets b.crackN and b.poiseCap (the guard grows back only up to it; without it up to poiseMax, as today). */
  function marchGuard(b) {
    b.crackN = b.crackLeft = 0; if (b.poiseCap != null) b.poiseCap = null;
    const bits = num(R.marchTorn, 0) & 3, n = (bits & 1) + (bits >> 1);
    if (!n || num(b.breaks, 0) > 0 || num(b.fightT, 0) > 0.5) return;     // not after his first BREAK, not in a fight that was left and is picked up again (his clock runs for one step before the scene, so not > 0)
    b.crackQ = num(b.final ? dget('MARCH.rival.crackGod', 0.06) : dget('MARCH.rival.crack', 0.15), 0.15) * b.poiseMax;
    b.crackN = b.crackLeft = n; b.crackT = 0.3; b.poiseCap = b.poiseMax - n * b.crackQ;
  }
  /** For the test players: how dangerous the point (x, y) is because of rows (added to dangerScore); must he jump now (a wall)? */
  function marchDanger(x, y) {
    const H = R.march;
    if (!marchOn() || !H.live.length) return 0;
    let s = 0;
    for (const q of H.live) {
      const t = (q.x - x) / Math.max(60, num(R.scroll, 120));
      if (q.kind !== 'row' || t < -0.2 || t > 1.2 || !rowBlocked(q, y, 0)) continue;
      let d = 1e9; for (let i = 0; i < 3; i++) if (q.open[i]) d = Math.min(d, Math.abs(y - (335 + 70 * i)));
      s += 300 * (1 + d / 70);                                  // more the further from the open lane, so that every step towards it is better
    }
    return s;
  }
  function marchJumpDue() {
    if (!marchOn()) return false;
    const r = R.runner;
    return R.march.live.some((q) => { const t = (q.x - r.x - num(dget('MARCH.rows.half', 4), 4) - num(r.radius, 16)) / Math.max(60, num(R.scroll, 120)); return q.kind === 'wall' && !q.hit && t >= 0.02 && t <= 0.16; });
  }
  /* ---- R3: pictures (js/art_road.js; each must also work without it, as plain boxes) */
  /** buildDraw: pushes what stands on the road as items K_ROAD: const it = item(K_ROAD, piece); projW(x, y, alt, it); DRAW.push(it). */
  function roadItems(a) {
    const H = R.march, B = marchOn() ? H.sheet : null;
    if (B && H.rival && R.stage === 'boss' && R.cut && R.cut.kind === 'catchup' && !R.cut.reduced && R.boss && R.boss.id === H.rival.id && cutTime(R.cut, a) < 0.2) rivalItem(H.rival, a, true);   // the scene fades him in over 0.2 s: until then the road's own figure stands in the same place
    if (!B || R.turning || R.victory || R.stage !== 'road') return;
    const art = G.ART_ROAD, rx = R.runner.x, shift = num(R.scrollXDraw, R.scrollX);
    if (art && art.frame) { art.frame(R.worldId); if (!H.live.length) safe('road.warm', art.warm, art, num(S.lay && S.lay.kR, 1.5) * num(S.dpr, 2)); }
    for (const q of H.live) {
      const x = q.ox - shift, back = clamp01((x - (rx - 170)) / 110);        // once past him it goes out: nothing stands before the buttons
      if (back <= 0) continue;
      const it = item(K_ROAD, q);
      projW(x, 405, 0, it);
      it.vis *= back * clamp01((R.t - q.t0) / num(AP('fadeInSec', 0.6), 0.6));
      if (it.vis <= 0) POOL_N--; else DRAW.push(it);
    }
    for (const q of H.coins) {
      if (q.t0 < 0) continue;
      const x = q.got < 0 ? q.ox - shift : rx, it = item(K_ROAD, q);
      projW(x, q.y, 0, it);
      it.vis *= clamp01((x - (rx - 130)) / 70) * clamp01((R.t - q.t0) / 0.5);
      if (it.vis <= 0) POOL_N--; else { if (q.got >= 0) { it.z -= 3; it.zr -= 3; } DRAW.push(it); }
    }
    const c = H.cloth;
    if (c && !c.e.dead) {
      const e = c.e, x = ip(e, a, 'x'), y = ip(e, a, 'y'), it = item(K_ROAD, c), al = c.over === 'win' ? clamp01((0.6 - c.overT) / 0.35) : clamp01((x - (rx - 170)) / 110) * (c.over ? clamp01((0.85 - c.overT) / 0.3) : 1);      // one he has lost is out of the way before the wall behind it
      projW(x, y, 0, it);
      it.vis *= al * clamp01((R.t - c.t0) / 0.6);
      if (it.vis <= 0) POOL_N--; else {
        const far = projW(x + 420, y, 215, {});   // they lead up the road towards Olympus: lower down they would lie behind the crossbar for who runs behind the cart, and he has to see three, two, one
        c.rope = [(far.sx - it.sx) / Math.max(0.01, it.k), (far.sy - it.sy) / Math.max(0.01, it.k)]; c.css = it.k;
        DRAW.push(it);
      }
    }
    const h = H.scraps;
    if (h) {                                                     // the halves of a torn cloth come down the road past him; with less motion they stand still for a moment, torn apart, where it hung
      const calm = S.reducedMotion, u = (R.tDraw - h.t0) / (calm ? 0.35 : 0.62);
      if (u >= 1) H.scraps = null; else if (u >= 0) { const it = item(K_ROAD, h); projW(calm ? h.x : h.ox - shift - 95 * u, h.y, 0, it); it.z -= 2; it.zr -= 2; DRAW.push(it); }
    }
    if (H.rival) rivalItem(H.rival, a, false);
  }
  /** Drawing only: how high somebody on foot at (x, y) is while a stone or a low wall goes by under him. rel: how much faster than the stones he is, u/s: the quick leap over them,
   *  the slow (a crab gains 20 u a second on them) climb across the top. Where he is in the rules, and what hurts, stays. */
  function roadHop(x, y, rad, rel) {
    const H = R.march; if (R.stage !== 'road' || !H || !H.live.length || !marchOn()) return 0;
    const shift = num(R.scrollXDraw, R.scrollX), leap = clamp01((rel - 30) / 50), half = 25 + 0.6 * num(rad, 14) + 0.06 * Math.max(0, rel);
    for (const q of H.live) {
      const d = Math.abs(x - (q.ox - shift)); if (d >= half || !rowBlocked(q, y, 0)) continue;
      const u = d / half; return Math.max((q.kind === 'wall' ? 24 : 28) * smooth(clamp01((21 - d) / 11)), 38 * leap * (1 - u * u));
    }
    return 0;
  }
  /** The rival on his own feet, far ahead: the same figure and size as in the scene that follows (drawAheadItem, aheadMul). */
  function rivalItem(q, a, scene) {
    let x = ip(q, a, 'x'); const y = scene ? num(dget('CHARIOT.startY', 405), 405) : ip(q, a, 'y'), it = item(K_ROAD, q);
    // the scene's own way for him (CUTS.catchup), not where the boss stands: in its first two steps that is still the place he was made in, much nearer
    if (scene) { const K = R.cut.K, to = num(K.to, 230), u = clamp01(cutTime(R.cut, a) / Math.max(0.1, num(K.turnAt, 1.7))); x = R.runner.x + lerp(num(K.from, 620), to, 1 - (1 - u) * (1 - u)); }
    projW(R.runner.x + num(dget('SCENES.catchup.to', 230), 230), y, 0, AHP); const k = bossKMul(AHP, q);
    projW(x, y, 0, it); it.kMul = k; it.r = 27; it.shadow = 1;
    if (!scene) it.vis *= S.reducedMotion ? 1 : clamp01((R.tDraw - q.t0) / 0.3);
    if (it.vis <= 0) POOL_N--; else DRAW.push(it);
  }
  /** drawItem, case K_ROAD: ctx stands on the piece's foot, scaled to world units; px = device px per unit. */
  function drawRoadItem(ctx, it, px) {
    const q = it.ref, art = G.ART_ROAD, mul = num(S.lay && S.lay.latMul, 1.15);
    if (q.kind === 'rival') { drawAheadItem(ctx, q, px, { cssK: it.k * it.kMul, z: it.z }); return; }
    if (q.coin) { drawRoadCoin(ctx, it, q, px); return; }
    if (q.e || q.ox != null && !q.b) { drawClothItem(ctx, it, px); return; }
    const s = q.ds || (q.ds = { open: q.open, seed: q.b ? q.b.bit * 7 + R.leg : 0, hit: null });
    s.px = px; s.reduced = !!S.reducedMotion;
    if (q.hit) { const h = s.hit || (s.hit = { lane: q.hit.y < 370 ? 0 : q.hit.y > 440 ? 2 : 1, t: 0 }); if (q.open && q.open[h.lane]) h.lane = [1, q.hit.y < 405 ? 0 : 2, 1][h.lane]; h.t = R.tDraw - q.hit.t; }
    ctx.scale(mul / 1.15, 1);                                       // the pictures are painted for the camera's 1.15
    if (art && art.drawRow && (q.kind === 'wall' ? safe('road.drawWall', art.drawWall, art, ctx, s) : safe('road.drawRow', art.drawRow, art, ctx, s)) === true) return;
    ctx.fillStyle = q.kind === 'wall' ? '#2FD4FF' : '#EFDDBB'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) if (!q.open || !q.open[i]) { ctx.fillRect(-120 + 80.5 * i, q.kind === 'wall' ? -24 : -30, 80, q.kind === 'wall' ? 24 : 30); ctx.strokeRect(-120 + 80.5 * i, q.kind === 'wall' ? -24 : -30, 80, q.kind === 'wall' ? 24 : 30); }
  }
  /** A coin of a trail: the game's own coin, larger than one a foe drops; its shadow on the road says where it hangs. Taken: it jumps up out of his hand and is gone. */
  function drawRoadCoin(ctx, it, q, px) {
    const K = 1.55, u = q.got < 0 ? 0 : clamp01((R.tDraw - q.got) / 0.24), s = PK_S;
    if (!u) { ctx.fillStyle = 'rgba(50,26,22,0.34)'; ctx.beginPath(); ctx.ellipse(0, 1, q.z ? 9 : 11, q.z ? 3 : 3.6, 0, 0, TAU); ctx.fill(); }
    ctx.translate(0, -(q.z || 15) - 46 * u * (2 - u) - (q.got >= 0 && !q.z ? 20 : 0));
    ctx.scale(K * (1 - 0.5 * u), K * (1 - 0.5 * u));
    s.view = 'front'; s.depth = 1; s.alt = 0; s.px = px * K; s.alpha = 1; s.uid = q.k * 3 + 1; drawInfo(s, it.k * K, it.z);      // the coins of a trail turn one after the other, as a wave
    if (!drawCall('drawPickup', ctx, 'coin', 0, 0, R.tDraw - q.k * 0.11, s)) { ctx.fillStyle = '#FFC83D'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (u > 0 && u < 1 && !S.reducedMotion) { ctx.strokeStyle = '#FFF3C4'; ctx.lineWidth = 2.4 * (1 - u); ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.5, r0 = 9 + 12 * u, r1 = r0 + 7 * (1 - u); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } ctx.stroke(); }
  }
  function drawClothItem(ctx, it, px) {
    const c = it.ref, art = G.ART_ROAD, H = R.march, t = R.tDraw, s = c.ds || (c.ds = { seed: num(c.i, 0) + R.leg, rope: [0, -160], snap: [-1, -1, -1], hits: null, ghost: null });
    s.t = t; s.px = px; s.reduced = !!S.reducedMotion;
    if (!c.e) {                                                  // the halves
      s.color = H.scrapsC; s.sign = H.scrapsS; s.u = s.reduced ? 0.3 : clamp01((t - c.t0) / 0.62); if (s.reduced) s.t = 0;
      if (art && art.drawHalves) safe('road.drawHalves', art.drawHalves, art, ctx, s);
      return;
    }
    s.color = clothColor(c.rival); s.sign = c.rival; H.scrapsC = s.color; H.scrapsS = c.rival;
    s.css = it.k; s.go = c.go ? Math.max(0, t - c.goT) : -1; s.left = c.left / Math.max(0.01, c.need); s.vy = num(c.e.vy, 0); s.roll = num(R.scrollXDraw, R.scrollX) / 10 + (c.over === 'win' ? 60 * c.overT : 0);
    s.jerk = t - c.jerkT; s.hit = t - c.hitT; s.twitch = t - c.twitchT; s.lurch = t - c.lurchT; s.sway = c.go && c.ropes === 1 ? 1 : 0; s.rope = c.rope || s.rope; s.end = c.over; s.endT = c.overT; s.hits = c.hits;
    for (let i = 0; i < 3; i++) s.snap[i] = c.snapT[i] < 0 ? -1 : Math.max(0, t - c.snapT[i]);
    if (art && art.drawCart && safe('road.drawCart', () => { art.drawCart(ctx, s); return true; }) === true) return;
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.fillStyle = '#9A6236'; ctx.fillRect(-24, -45, 48, 45); ctx.fillRect(-3, -140, 6, 100);
    if (c.go) { ctx.fillStyle = s.color; ctx.fillRect(-34, -117, 68, 57); ctx.strokeRect(-34, -117, 68, 57); }
    ctx.fillStyle = '#241410'; ctx.fillRect(-39, -131, 78, 15); ctx.fillStyle = '#FFC83D'; if (c.go) ctx.fillRect(-36, -128, 72 * clamp01(s.left), 9);
  }
  /** drawRun, on the ground right after the best line, under everything that stands: what lies flat on the road (the blue strip before a low wall). */
  function drawRoadFlat(ctx, a) {
    void a;
    const H = R && R.march;
    if (!marchOn() || !H.sheet || R.turning || R.victory || R.stage !== 'road') return;
    const art = G.ART_ROAD, shift = num(R.scrollXDraw, R.scrollX), P = (x, y) => { const p = CAM().project(x, y, 0, ROADP); return [p.sx, p.sy]; };
    for (const q of H.live) {
      if (q.kind !== 'wall') continue;
      const x = q.ox - shift, z = num(CAM().project(x - 41, 405, 0, ROADP).z, 0);
      const al = clamp01((R.t - q.t0) / 0.6) * clamp01((z - 120) / 50);   // flat marks go out before they lie under the camera
      if (al <= 0 || x > 2400) continue;
      ctx.save(); ctx.globalAlpha = al;
      if (art && art.drawStrip) art.drawStrip(ctx, P, x, R.tDraw, !!S.reducedMotion);
      else { const p = [P(x - 41, 300), P(x - 41, 510), P(x - 9, 510), P(x - 9, 300)]; ctx.fillStyle = '#2FD4FF'; ctx.beginPath(); p.forEach((c, i) => (i ? ctx.lineTo(c[0], c[1]) : ctx.moveTo(c[0], c[1]))); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }
  const ROADP = {};
  /* ==== ROAD END ==== */
  /* ANIM P3, B3: only the picture of a killed foe stays, 0.5 s: it falls (art_world.js drawCorpse). It is no enemy any more: nothing in the rules reads R.corpses, loot and credit come at the moment they always did. At most 12, the oldest goes */
  const CORPSE_SEC = 0.5;
  function corpsePut(e) {
    const fox = !!(e.heartRunner || (e.def && e.def.heartRunner));   // B11: the caught fox is not dead: 0.6 s, then it is off the road
    if (e.prop || e.isBoss || !e._s || !(e._s.px > 0) || num(R.tDraw, 0) - num(e._s.t, -9) > 0.12) return;   // never seen: nothing to fall
    const L = R.corpses || (R.corpses = []); if (L.length >= 12) L.shift();
    const s = e._s, own = typeof e.alt === 'number' && e.alt > 0 ? e.alt : null; s.anim = 'slack'; s.status = null; s.hp = 1; s.flash = 0; s.stunned = s.slowed = s.poisoned = s.burning = s.charmed = false; s.bank = 0;
    if (fox) { s.anim = 'hurt'; s.hpFrac = 0.01; s.view = 'back'; }
    L.push({ fox, side: num(e.y, 405) < 405 ? -1 : 1, sec: fox ? 0.6 : CORPSE_SEC, id: e.pig ? 'pig' : e.id, s, x: e.x, y: e.y, groundY: e.groundY, own, a0: null, r: num(e.radius, 14), t0: R.t, tp: R.t, push: (e.x >= R.runner.x ? 1 : -1) * (e.flying ? 20 : 34) * (s.reduced ? 0.5 : 1), vx: clamp(num(e.vx, 0), -90, 90) });
  }
  /** buildDraw: the falling ones. They lie on the road, so they come along with it. */
  function corpseItems(W0) {
    const L = R.corpses; if (!L || !L.length) return;
    const t = num(R.tDraw, R.t);
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i], u = (t - c.t0) / c.sec; if (u >= 1 || u < -0.5) { L.splice(i, 1); continue; }
      const dt = clamp(t - c.tp, 0, 0.1), v = Math.max(0, 1 - Math.max(0, u) / 0.55); c.tp = t; c.u = Math.max(0, u);
      if (c.fox) { const go = clamp01((u - 0.4) / 0.12); c.x += (430 * go - 0.7 * num(R.scroll, 0) * (1 - go)) * dt; c.y += c.side * 330 * go * dt; c.s.lean = c.side * go; c.s.free = c.u; }
      else c.x += (c.push / 0.14 * v - num(R.scroll, 0) + c.vx * v * v) * dt;
      const it = item(K_CORPSE, c); projS(c.x, c.y, 0, it, c.groundY, c.own);
      if (c.a0 == null) c.a0 = it.alt; if (c.a0 > 4) { const q = clamp01(c.u / 0.6); projS(c.x, c.y, -c.a0 * q * q, it, c.groundY, c.own); }
      if (S.lay && S.lay.portrait && it.zr < num(S.lay.back, 260)) { const cap = num(ccfg('rearKCap.portrait', 1.2), 1.2) * num(S.lay.kR, it.k); if (cap > 0 && it.k > cap) it.k = cap; }
      it.r = c.r; it.shadow = c.u > 0.8 ? 0 : it.alt > 4 ? 2 : 1; if (CHAR_IT && it.z < CHAR_IT.z) it.alpha = 0.6;
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
  }
  function killEnemy(e, info) {
    if (!e || e.dead) return;
    info = info || EMPTY;
    e.dead = true;
    e.hp = Math.min(e.hp, 0);
    if (R.prologue && !e.prop) R.prologue.kills++;
    const def = e.def || {};
    if (!e.prop && !e.noCredit) {
      R.kills++;
      if (e.flying) R.tally.flying++;
      R.tally.kinds[e.id] = num(R.tally.kinds[e.id], 0) + 1;
      streakKill(info);
      if (R.ability) R.ability.charge = Math.min(1, R.ability.charge + num(dget('RUNNER_RULES.abilityKillCharge', 0.004), 0.004));
      if (e.elite) {
        juice('eliteKill', { x: e.x, y: e.y, alt: num(e.radius, 16) });
        addEffect('burst', e.x, e.y, { life: 0.45, r: num(e.radius, 16) * 2.2, h: num(e.radius, 16) * 0.6 });
        sfx('elite_die', panOpts(e.x, e.y));
      } else {
        const add = jv('trauma', 'kill', 0.02), mx = jv('trauma', 'killMax', 0.15);
        if (R.killTrauma < mx) { const a = Math.min(add, mx - R.killTrauma); R.killTrauma += a; regularTrauma(a); }
        sfx('enemy_die', panOpts(e.x, e.y));
      }
    }
    if (e.def && e.def.heartRunner) heartRunnerCaught(e);
    if (!info.pig) corpsePut(e);   /* ANIM: drawing only */
    if (e.bearer) bearerFell(e);
    if (!e.noDrops) drops(e, info);
    if (!e.prop && !e.noCredit && !e.noDrops && !e.isBoss) { fateRoll(e); healthRoll(e); }
    if (!info.pig) {
      addEffect(def.deathPop || (e.prop ? 'dust' : 'death'), e.x, e.y, { life: 0.5, r: e.radius * 1.4, h: e.radius * 0.5 + airAlt(e) });
      if (!e.prop) addEffect('soul_wisp', e.x, e.y, { life: 0.6, r: num(dget('JUICE.soulWisp.r', 32), 32), h: e.radius });
    }
    if (info.bonusXp > 0) spawnShard(e.x, e.y, info.bonusXp);
    if (R.trait === 'venom_bloom' && !traitImpl() && e.status && e.status.poison && !info.pig) {
      const td = R.traitDef || {};
      addPlayerProjectile({ layer: layerOf(e), kind: 'robe_of_nessus_cloud', x: e.x, y: e.y, vx: 0, vy: 0, radius: num(td.cloudR, 34), damage: num(td.dps, 6) * 0.5, pierce: Infinity, life: num(td.sec, 1), hitCooldown: 0.5, source: 'venom_bloom', noNumber: false, status: null }, W);
    }
    if (info.summon && (traitFx().summonKillXp > 0 || (R.trait === 'witchs_bargain' && !traitImpl()))) spawnShard(e.x, e.y, num(traitFx().summonKillXp, num(R.traitDef && R.traitDef.summonKillShards, 1)));
    const impl = foeImpl(e);
    if (impl && impl.onDeath) safe('foe.onDeath:' + e.behaviour, impl.onDeath, impl, e, W);
    else if (!impl && def.params && def.params.riseChance && !e.risen && !(info.dot && (def.params.noRiseDamageTypes || []).indexOf(info.dot) >= 0) && R.rng() < def.params.riseChance) {
      R.delayed.push({ t: num(def.params.riseDelay, 1), fn: () => { const n = spawnEnemyAt(e.id, e.x, e.y, { touched: e.touched, noBudget: true }); if (n) { n.hp = n.maxHp * num(def.params.riseHpFrac, 0.5); n.risen = true; n.riseT = 0; } } });
    }
    if (typeof e.onKilled === 'function') safe('prop.onKilled', e.onKilled, e, e, info);
  }
  /* ================================================================== the heart runner: the Teumessian Fox (GODS §4) */
  function HR(k, d) { const v = dget('HEART_RUNNER.' + k, d); return v === undefined ? d : v; }
  /** A small "IMMUNE" float over an immune foe, at most once per HEART_RUNNER.immuneTextEvery s per foe. */
  function immuneText(e) {
    if (!R || !e) return;
    if (R.t - num(e._immT, -9) < num(HR('immuneTextEvery', 1), 1)) return;
    e._immT = R.t;
    damageNumber(e.x, e.y, 0, 'text', String(HR('immuneText', 'IMMUNE')), num(e.radius, 16) * 2 + airAlt(e), e.isBoss ? e : null);
  }
  /** FIX round: the fox's damage rules (see dealDamage): the per-hit floor and the per-second budget. Returns the damage to take. */
  function foxDamage(e, dmg, dot) {
    const d = e.def || EMPTY, mx = Math.max(1, num(e.maxHp, 1));
    if (!dot && num(d.minHitFrac, 0) > 0) dmg = Math.max(dmg, mx * d.minHitFrac);
    if (num(d.maxHitFrac, 0) > 0) dmg = Math.min(dmg, mx * d.maxHitFrac);
    const rate = num(d.maxLossPerSec, 0);
    if (rate > 0 && R) {
      // the budget holds lossBurstSec seconds' worth: bursty hitters (melee, a runner who loses and regains the fox) lose less
      // to it than a steady stream of hits does
      const per = mx * rate, cap = per * Math.max(1, num(d.lossBurstSec, 1)), t = num(R.t, 0);
      if (e._foxBud == null) { e._foxBud = cap; e._foxBudT = t; }
      e._foxBud = Math.min(cap, e._foxBud + Math.max(0, t - num(e._foxBudT, t)) * per);
      e._foxBudT = t;
      dmg = Math.max(0, Math.min(dmg, e._foxBud));
      e._foxBud -= dmg;
    }
    return dmg;
  }
  /** FIX round: a control effect the fox is immune to (a petrify or stun ULTIMATE, a stone gaze) still nicks it: one floor hit
   *  (HEART_RUNNER.immuneChipFrac of its max HP, through the budget) at most every immuneChipEvery s, so no kit is useless on it. */
  function foxImmuneChip(e, src) {
    if (!R || !e || e.dead || !(e.def && e.def.heartRunner)) return;
    const every = num(HR('immuneChipEvery', 0.5), 0.5);
    if (R.t - num(e._chipT, -9) < every) return;
    e._chipT = R.t;
    const amt = Math.max(1, num(e.maxHp, 1) * num(HR('immuneChipFrac', 0.035), 0.035));
    try { W.damage(e, amt, { source: src || 'immune_chip', crit: false, noSfx: true, layer: 'both' }); } catch (err) { warn('fox chip', err); }
  }
  function foxAlive() { const f = R && R.fox; return !!(f && !f.dead && R.enemies.indexOf(f) >= 0); }
  /** §4.3: rolled in every setupLeg. A stage without a fox while a heart was missing counts as a dry one; a fox sent off by the
   *  boss comes back for certain. */
  function foxRollLeg() {
    if (!R) return;
    if (num(R.foxDryKey, 0) && !(num(R.foxLegN, 0) > 0)) R.foxDryLegs = num(R.foxDryLegs, 0) + 1;
    R.foxPending = false; R.foxAt = null; R.foxEnd = null; R.foxDeferUntil = 0; R.foxWarnT = 0; R.foxLegN = 0; R.foxDryKey = 0; R.foxLegKey = String(R.leg);
    if (!enemyDef(HR('enemyId', 'teumessian_fox'))) return;
    const sure = !!R.foxCarry || num(R.foxDryLegs, 0) >= num(HR('pityLegs', 2), 2);
    R.foxCarry = false;
    const lc = num(HR('legChance', 0.5), 0.5);
    if (sure || (lc > 0 && R.rng() < lc)) {   // legChance 0: no RNG draw, so a run's random stream is as without the fox
      const w = HR('window', [0.3, 0.7]) || [0.3, 0.7];
      const a = clamp01(num(w[0], 0.3)), b = Math.max(a, clamp01(num(w[1], 0.7)));
      R.foxAt = (a + R.rng() * (b - a)) * R.legLen;
      R.foxEnd = b * R.legLen;
      R.foxPending = true;
    }
  }
  function heartMissing() { return !!R && R.hearts < R.heartsMax; }
  /** §4.3 eligibility, all must hold (the warning and the spawn both check it). */
  function foxEligible() {
    if (!R || R.ended || R.stage !== 'road' || R.warned || busySeq() || R.modal || R.runnerDead) return false;
    if (duelOnNow() || R.boss || R.bridge > 0 || R.bridgeT > 0) return false;
    if (!heartMissing() || foxAlive()) return false;
    // PLAYTEST3 C1.7: nothing clutters the way to the final gate
    if (finalStage(R.leg) && R.legRoad > num(HR('finalStageMax', 0.7), 0.7) * R.legLen) return false;
    if (num(R.foxLegN, 0) >= num(HR('maxPerLeg', 1), 1)) return false;
    if (R.t - num(R.foxEventBusyT, -99) < num(HR('eventClearSec', 4), 4)) return false;
    if (rowOnRoad()) return false;   // ROAD
    return true;
  }
  /** Spawns the fox now (no checks). opts.hp overrides its HP; returns the enemy. */
  function spawnFox(opts) {
    opts = opts || EMPTY;
    const id = HR('enemyId', 'teumessian_fox');
    const lanes = HR('lanesY', null) || V().lanes || [335, 405, 475];
    const y = num(opts.y, lanes[Math.min(lanes.length - 1, Math.floor(R.rng() * lanes.length))]);
    // PLAYTEST1 §1.7 / §9.8: the fox enters from AHEAD (x 1080) and runs back toward the look1 band
    const e = spawnEnemyAt(id, num(opts.x, num(HR('spawnX', 1080), 1080)), y, { force: true, noBudget: true, heart: true });
    if (!e) return null;
    const m = clamp(num(HR('hpMult', 1), 1), 0.1, 10);
    const hp = opts.hp != null ? Math.max(1, num(opts.hp, e.maxHp)) : Math.max(1, Math.round(e.maxHp * m));
    e.hp = hp; e.maxHp = hp;
    e.heartRunner = true; e.noContact = true; e.mass = 1; e.keepOffscreen = false;
    R.fox = e;
    R.foxLegN = num(R.foxLegN, 0) + 1;
    R.foxPending = false; R.foxDryLegs = 0; R.foxSpawns = num(R.foxSpawns, 0) + 1;
    const sv = getSave();
    const fl = sv && sv.flags && typeof sv.flags === 'object' ? sv.flags : null;
    const first = !(fl ? fl.foxTipShown : S.foxTipShown);
    if (first) { S.foxTipShown = true; if (fl) fl.foxTipShown = true; banner(String(HR('firstTip', 'A heart! Catch the Teumessian Fox before it escapes!')), 'whisper', 3); }
    emit({ type: 'heart_runner_spawned', leg: R.leg, hp: Math.round(e.hp), hearts: R.hearts, heartsMax: R.heartsMax, firstTip: first });
    return e;
  }
  /** §4.3 scheduler and §4.6 escape, every step of the road (and after, so an escape is always seen). */
  function updateHeartRunner(dt) {
    // an event prop on the road, a held gift or a stampede keeps the road busy; the fox waits eventClearSec after it
    // (a prop counts while it is still ahead of or beside the runner: once it has been passed it only scrolls off behind, and
    // counting its whole life left almost no room for the fox on a leg)
    let busy = !!R.heldEvent || !!R.stampede;
    const rx = R.runner ? num(R.runner.x, 0) : 0;
    if (!busy) for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e.prop && !e.dead && num(e.x, 0) > rx - 60) { busy = true; break; } }
    if (busy) R.foxEventBusyT = R.t;
    if (R.stage === 'road' && heartMissing()) R.foxDryKey = 1;
    const f = R.fox;
    if (f && (f.dead || R.enemies.indexOf(f) < 0)) {
      R.fox = null;
      if (f.escaped || f.culled || (R.stage === 'road' && !f.caught && !(f.hp <= 0))) {
        R.foxEscapes = num(R.foxEscapes, 0) + 1;
        floatText(String(HR('escapedText', 'IT GOT AWAY...')), clamp(f.x, 60, V().w - 60), f.y - 40, 'text', 110);
        sfx(dget('HEART_RUNNER.sounds.escape', 'fox_escape') || 'fox_escape', panOpts(clamp(f.x, 0, V().w), f.y));
        emit({ type: 'heart_runner_escaped', leg: R.leg, hp: Math.max(0, Math.round(f.hp)), maxHp: Math.round(f.maxHp) });
      }
    }
    if (R.foxWarnT > 0) {
      R.foxWarnT -= dt;
      if (R.foxWarnT <= 0) {
        R.foxWarnT = 0;
        if (foxEligible()) spawnFox(null);
        else R.foxDeferUntil = R.t + num(HR('deferSec', 2), 2);
      }
      return;
    }
    if (!R.foxPending || R.foxAt == null || R.stage !== 'road' || R.legRoad < R.foxAt || R.t < num(R.foxDeferUntil, 0)) return;
    if (!foxEligible()) {
      // no heart missing: it waits for the end of its window, then this stage has none
      if (R.foxEnd != null && R.legRoad > R.foxEnd && !heartMissing()) { R.foxPending = false; return; }
      R.foxDeferUntil = R.t + num(HR('deferSec', 2), 2); return;
    }
    R.foxWarnT = Math.max(0.01, num(HR('warnSec', 0.7), 0.7));
    R.foxWarnY = null;
    sfx(dget('HEART_RUNNER.sounds.appear', 'fox_appear') || 'fox_appear');
  }
  /** §4.6: caught -> one heart back (never above heartsMax), the fly-up event for the UI. */
  function heartRunnerCaught(e) {
    e.caught = true;
    if (R.fox === e) R.fox = null;
    R.foxCatches = num(R.foxCatches, 0) + 1;
    if (!heartMissing()) {
      const c = num(HR('fullHeartsCoins', 50), 50);
      addCoins(c, 'other');
      floatText('+' + Math.round(c) + ' DRACHMAE', clamp(e.x, 90, V().w - 90), e.y - 40, 'text', 110);
      return;
    }
    R.hearts = Math.min(R.heartsMax, R.hearts + 1);
    R.heartsGained++;
    let sx = 0, sy = 0;
    try { const p = projW(e.x, e.y, 40, {}); sx = p.sx; sy = p.sy; } catch (err) { warn('fox project', err); }
    sfx(dget('HEART_RUNNER.sounds.yip', 'fox_yip') || 'fox_yip', Object.assign({ pitch: 0.8 }, panOpts(e.x, e.y)));
    hitstopAdd(0.12, 'finisher');
    floatText(String(HR('caughtText', 'HEART RESTORED!')), clamp(e.x, 90, V().w - 90), e.y - 40, 'text', 110);
    addEffect('heart_caught', e.x, e.y, { life: 0.6, r: 50, h: 30 });
    emit({ type: 'heart_gained', hearts: R.hearts, heartsMax: R.heartsMax, x: e.x, y: e.y, sx: Math.round(num(sx, 0) * 10) / 10, sy: Math.round(num(sy, 0) * 10) / 10, leg: R.leg, runnerId: R.runnerId });
  }
  function drawFoxWarning(ctx) {
    if (!R || !(R.foxWarnT > 0)) return;
    const W0 = S.cssW || 960, H0 = S.cssH || 540;
    // PLAYTEST1 §1.7: the gold flash stays at the spawn point, up the road ahead (a down-pointing marker above it)
    let x = W0 / 2, y = H0 * 0.4, flip = false;
    try {
      const p = CAM().project(num(HR('spawnX', 1080), 1080), num(R.foxWarnY, 405), 0, PJ2);
      x = clamp(zx(p.sx), 30, W0 - 30); y = clamp(zy(p.sy) - 34, 40, H0 * 0.8); flip = true;
    } catch (err) { flip = false; }
    void W0;
    const pulse = 0.6 + 0.4 * Math.sin(R.t * TAU * 4);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.translate(x, y);
    if (flip) ctx.rotate(Math.PI);
    ctx.fillStyle = String(HR('warnColor', '#FFC83D')); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(15, 9); ctx.lineTo(0, 2); ctx.lineTo(-15, 9); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  function eventCoinMult() {
    let m = 1;
    if (R.storm > 0) m *= num(dget('EVENTS.dust_storm.coinMult', 1.25), 1.25);
    if (R.amphoraT > 0) m *= 1 + num(dget('EVENTS.cursed_amphora.coinBonus', 0.5), 0.5);
    return m;
  }
  function chainMult() { return G.DATA && G.DATA.chainBounty ? G.DATA.chainBounty(R.turnings) : 1 + 0.1 * R.turnings; }
  function drops(e, info) {
    if (e.prop) return;
    const rs = R.runner.stats;
    const tfx = traitFx();
    let charmBonus = 1;
    if (info.pig || e.pigged) charmBonus += num(info.coinBonus, 0) > 0 ? num(info.coinBonus, 0) : num(tfx.pigCoinBonus, R.trait === 'enchantress' && !traitImpl() ? num(R.traitDef && R.traitDef.coinBonus, 0.25) : 0);
    else if (e.charmed) charmBonus += num(tfx.charmCoinBonus, R.trait === 'enchantress' && !traitImpl() ? num(R.traitDef && R.traitDef.coinBonus, 0.25) : 0);
    const ch = chainMult();
    if (info.pig || num(e.coinChance, 0) >= 1 || R.rng() < num(e.coinChance, 0)) {
      const base = num(e.coins, 0) * num(rs.coinMult, 1) * eventCoinMult() * charmBonus * marchPurse();
      const v = base * ch;
      if (v > 0) {
        R.coinsBy.chain += v - base;
        coinBurst(e.x, e.y, v, 'enemies');
      }
    }
    if (info.bonusCoins > 0) coinBurst(e.x, e.y, info.bonusCoins * num(rs.coinMult, 1), 'enemies');
    const xp = num(e.xp, 0) * Math.max(0, num(tfx.xpMult, 1));   // GODS §1.5 xpMult: the shard value
    if (xp > 0) spawnXp(e.x, e.y, xp);
    if (e.touched && !e.bearer && R.rng() < num(dget('GRAVE_TOUCHED.urnChance', 0.1), 0.1)) spawnPickup('urn', e.x, e.y, 0, { urn: true, pop: true });
  }

  /* ================================================================== pickups (DESIGN §10.1, §14.6) */
  function spawnPickup(kind, x, y, value, o) {
    if (!R) return null;
    if (R.prologue) return { kind, x, y, value: 0, t: 0, dead: true };   // nothing to earn in the prologue (never on the road)
    const cap = num(dget('CAPS.pickups', 150), 150);
    const isXp = kind.indexOf('xp') === 0, isCoin = !isXp && kind.indexOf('coin') >= 0;
    // ECONOMY §1.3: thread pickups never merge and never count toward the cap (so the coin/XP merging is as without them)
    if (R.pickups.length >= cap && (isXp || isCoin) && R.pickups.length - fateAlive() - healthAlive() >= cap) {
      let best = null, bd = Infinity;
      for (let i = 0; i < R.pickups.length; i++) {
        const q = R.pickups[i];
        if ((isXp && q.xp) || (isCoin && q.coin)) { const d = dist2(q.x, q.y, x, y); if (d < bd) { bd = d; best = q; } }
      }
      if (best) {
        best.value += value;
        if (isCoin && best.value >= num(dget('CAPS.pickupMergeValue', 5), 5)) best.kind = 'merged_coin';
        if (isXp) best.kind = best.value >= 20 ? 'xp_big' : best.value >= 5 ? 'xp_med' : best.kind;
        return best;
      }
    }
    const road = V();
    const p = Object.assign({ kind, x, y, px: x, py: y, vx: 0, vy: 0, value: num(value, 0), xp: isXp, coin: isCoin, t: 0, gy: clamp(y, road.roadTop + 14, road.roadBottom - 6), bounced: false, magnetAfter: 0.2, mag: false, vac: false }, o || {});
    if (p.pop && p.fate && !p.skein) {
      // a foe's thread pops up and ahead of the death point (it is seen on the road for a moment before it homes in)
      const a = R.fateRng(), f = num(fateCfg().popAhead, 75);
      p.popX = x + f * (0.8 + 0.4 * a); p.popY = clamp(y - 26 - 18 * a, road.roadTop + 14, road.roadBottom - 6);
      p.popT = 0.25;
    } else if (p.pop) {
      const a = (p.fate ? R.fateRng() : p.health ? R.healthRng() : R.rng()) * TAU, d = num(dget('XP.popOut', 40), 40);
      p.popX = x + Math.cos(a) * d; p.popY = clamp(y + Math.sin(a) * d * 0.5, road.roadTop + 14, road.roadBottom - 6);
      p.popT = 0.25;
    }
    R.pickups.push(p);
    return p;
  }
  function coinBurst(x, y, value, bucket) {
    const n = clamp(Math.ceil(value / 4), 1, 6);
    const each = value / n;
    const cb = dget('JUICE.coinBurst', {});
    const road = V();
    for (let i = 0; i < n; i++) {
      const a = (num(cb.angleMin, -150) + R.rng() * (num(cb.angleMax, -30) - num(cb.angleMin, -150))) * DEG;
      const sp = num(cb.speedMin, 120) + R.rng() * (num(cb.speedMax, 220) - num(cb.speedMin, 120));
      const gy = clamp((y > road.roadTop ? y : R.runner.y + (R.rng() - 0.5) * 80) + R.rng() * 18, road.roadTop + 14, road.roadBottom - 6);
      spawnPickup(each >= 5 ? 'coin_big' : 'coin', x, Math.min(y, gy), each, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, gy, phys: true, magnetAfter: num(cb.magnetAfter, 0.35), bucket: bucket || 'enemies' });
    }
  }
  function spawnShard(x, y, value) {
    const kind = value >= 20 ? 'xp_big' : value >= 5 ? 'xp_med' : 'xp';
    return spawnPickup(kind, x, y, value, { pop: true, magnetAfter: 0.25 });
  }
  function spawnXp(x, y, v) {
    let big = Math.min(4, Math.floor(v / 20));
    let rest = v - big * 20;
    for (let i = 0; i < big; i++) spawnShard(x, y, 20);
    if (big === 4 && rest > 0) { R.pickups.length && spawnShard(x, y, rest); return; }
    if (rest >= 0.5 || big === 0) spawnShard(x, y, Math.max(rest, 0.5));
  }
  function updatePickups(dt) {
    const r = R.runner;
    const mag = num(r.stats.magnet, 80);
    const mspeed = num(dget('XP.magnetSpeed', 560), 560);
    const drift = R.scroll * num(dget('XP.driftFrac', 0.5), 0.5);
    const g = num(dget('JUICE.coinBurst.gravity', 600), 600), rest = num(dget('JUICE.coinBurst.restitution', 0.4), 0.4);
    const ps = R.pickups;
    const tr = R.turning;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.px = p.x; p.py = p.y;
      p.t += dt;
      if (tr && tr.T < 1.2) {
        if (!p.vac) { p.vac = true; p.vx0 = p.x; p.vy0 = p.y; p.vacT0 = tr.T; }
        const k = smooth((tr.T - p.vacT0) / Math.max(0.05, 1 - p.vacT0));
        p.x = lerp(p.vx0, r.x, k); p.y = lerp(p.vy0, r.y - 10, k);
        if (k >= 0.999) { collect(p); if (p.health) p.dead = true; }
        continue;
      }
      const d = dist(p.x, p.y, r.x, r.y - 8);
      // ECONOMY §1.3: a thread pickup has a wider magnet, homes in at any distance once homeAfter old, and at once when it
      // drifts near the left edge (it is never lost to the drift)
      let near = d < mag + 12;
      if (p.fate) {
        const FD = fateCfg();
        near = d < Math.max(num(FD.magnetMin, 200), num(FD.magnetMult, 2) * mag) + 12 || p.t >= num(FD.homeAfter, 1.5);
        if (p.x < num(FD.driftHomeX, 60) && !R.runnerDead && p.t >= p.magnetAfter) p.mag = true;
      }
      // PLAYTEST2 I11.3: ambrosia has its own magnet, lies 12 s (blinking for the last 3) and waits while the runner is full
      if (p.health) {
        const HP = HPICK();
        const life = num(HP.lifeSec, 12);
        if (p.t >= life) { p.dead = true; continue; }
        p.blink = p.t >= life - num(HP.blinkSec, 3);
        if (r.maxHp - r.hp < 1) { p.mag = false; near = false; } else near = d < Math.max(num(HP.magnetMin, 160), mag) + 12;
      }
      if (!R.runnerDead && (p.mag || (p.t >= p.magnetAfter && near))) {
        p.mag = true;
        const sp = Math.max(mspeed, d * 6);
        const mv = Math.min(d, sp * dt);
        p.x += (r.x - p.x) / (d || 1) * mv; p.y += (r.y - 8 - p.y) / (d || 1) * mv;
        if (d < 18 + mv) collect(p);
        continue;
      }
      if (p.popT > 0) {
        p.popT -= dt;
        const k = 1 - Math.max(0, p.popT) / 0.25;
        p.x = lerp(p.x, p.popX, Math.min(1, k * 0.6 + 0.2)); p.y = lerp(p.y, p.popY, Math.min(1, k * 0.6 + 0.2));
      } else if (p.phys) {
        p.vy += g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y >= p.gy && p.vy > 0) {
          if (!p.bounced) { p.bounced = true; p.y = p.gy; p.vy = -p.vy * rest; p.vx *= 0.6; }
          else { p.y = p.gy; p.vy = 0; p.vx = 0; p.phys = false; }
        }
      }
      if (!p.phys || p.bounced) p.x -= drift * dt;
      if (p.x < -40) { if (p.fate) p.x = -40; else p.dead = true; }
    }
    compact(ps, p => !p.dead);
  }
  /* ================================================================== ambrosia (PLAYTEST2 item 11) */
  function HPICK() { return dget('HEALTH.pickup', EMPTY) || EMPTY; }
  /** A credited kill of a foe (never a boss, a prop or the fox) may drop ambrosia, on the run's own R.healthRng. */
  function healthRoll(e) {
    if (!R || !e || e.heartRunner || e.bearer || (e.def && e.def.heartRunner) || typeof R.healthRng !== 'function') return null;
    const P = HPICK(), r = R.runner, f = clamp01(num(r.hp, 1) / Math.max(1, num(r.maxHp, 1)));
    const py = P.pity || EMPTY;
    const low = f < num(py.hpBelow, 0.35);
    const pity = low && R.pickDry >= num(py.kills, 60);
    if (low) R.pickDry++;
    if (f >= num(P.noneAbove, 0.95) || R.pickN >= num(P.perLegCap, 3) || R.t - R.pickLastT < num(P.minGapSec, 12)) return null;
    let ch;
    if (typeof G.DATA.healthDropChance === 'function') ch = num(G.DATA.healthDropChance(f, !!e.elite), 0);
    else ch = num(e.elite ? P.eliteChance : P.enemyChance, e.elite ? 0.2 : 0.008) * (1 + num(P.lowBoost, 3) * (1 - f));
    if (!(pity || R.healthRng() < ch)) return null;
    R.pickN++; R.pickLastT = R.t; R.pickDry = 0; R.pickSpawned++;
    return dropAmbrosia(e.x, e.y);
  }
  function dropAmbrosia(x, y) {
    const P = HPICK(), u = R.uid;
    const p = spawnPickup(String(P.kind || 'ambrosia'), x, y, num(P.healFrac, 0.14), { health: true, pop: true, magnetAfter: 0.5 });
    R.uid = u;
    if (p) emit({ type: 'health_drop', x: p.x, y: p.y });
    return p;
  }
  /* ================================================================== Fate Threads (ECONOMY §1) */
  const FATE0 = { enemyChance: 0, eliteChance: 0, perLegCap: 0, dryKills: 300, enemyValue: 1, bossValue: 0, magnetMin: 200, magnetMult: 2, homeAfter: 1.5, driftHomeX: 60 };
  function fateCfg() { const d = dget('GACHA.drops', null); return d && typeof d === 'object' ? d : FATE0; }
  function fateAlive() { let n = 0; for (let i = 0; i < R.pickups.length; i++) if (R.pickups[i].fate && !R.pickups[i].dead) n++; return n; }
  function healthAlive() { let n = 0; for (let i = 0; i < R.pickups.length; i++) if (R.pickups[i].health && !R.pickups[i].dead) n++; return n; }
  /** A credited kill of a foe (never a boss): an uncommon thread drop on R.fateRng (§1.1: chance, per-leg cap, bad-luck floor). */
  function fateRoll(e) {
    if (!R || typeof R.fateRng !== 'function') return null;
    const FD = fateCfg();
    R.fateDry = num(R.fateDry, 0) + 1;
    const roll = R.fateRng();
    const leg = R.leg, n = num(R.fateLeg[leg], 0);
    if (n >= Math.floor(num(FD.perLegCap, 5))) return null;
    const elite = !!(e.elite || e.heartRunner || (e.def && e.def.heartRunner));
    const ch = num(elite ? FD.eliteChance : FD.enemyChance, 0);
    if (!(roll < ch || R.fateDry > num(FD.dryKills, 300))) return null;
    R.fateLeg[leg] = n + 1;
    R.fateDry = 0;
    const v = Math.max(1, Math.floor(num(FD.enemyValue, 1)));
    R.fateSpawned += v;
    return spawnPickup('fate_thread', e.x, e.y, v, { fate: true, pop: true, magnetAfter: num(FD.magnetAfter, 0.6) });
  }
  /** Every boss defeat: the skein of bossValue threads at the boss (collected by the Turning's vacuum at the latest). */
  function fateSkein(b) {
    if (!R || !b) return null;
    const v = Math.max(0, Math.floor(num(fateCfg().bossValue, 5)));
    if (!v) return null;
    R.fateSpawned += v;
    const p = spawnPickup('fate_skein', b.x, b.y, v, { fate: true, skein: true, magnetAfter: 0.6 });
    fateEffect('fate_skein_burst', b.x, b.y, { life: 0.5, r: 60, h: 40 });
    sfx('fate_skein', panOpts(b.x, b.y));
    return p;
  }
  /** addEffect without moving R.uid (enemy uids, and with them every seeded fight, stay as without threads). */
  function fateEffect(kind, x, y, s) { const u = R.uid; const e = addEffect(kind, x, y, s); R.uid = u; return e; }
  function fateCredit(p, quiet) {
    const v = Math.max(0, Math.floor(num(p.value, 0)));
    R.fate += v;
    R.fateBy[p.skein ? 'bosses' : 'enemies'] += v;
    if (quiet) { R.fateFlushed += v; return v; }
    // pitch rises with the pickups of the last 1.5 s
    const now = R.t;
    const pt = R.fatePickT;
    while (pt.length && now - pt[0] > 1.5) pt.shift();
    const k = pt.length;
    pt.push(now);
    fateEffect('fate_collect', p.x, p.y, { life: 0.35, r: 24, h: 10 });
    sfx('fate_pickup', { pitch: Math.min(1.5, 1 + 0.06 * k) });
    emit({ type: 'fate_pickup', n: v, total: R.fate, boss: !!p.skein });
    return v;
  }
  /** Kept when the run is lost: every thread still on the ground is credited and removed (endRun, any clear). */
  function flushFate(silent) {
    if (!R || !R.pickups) return 0;
    let got = 0;
    for (let i = 0; i < R.pickups.length; i++) {
      const p = R.pickups[i];
      if (!p.fate || p.dead) continue;
      p.dead = true;
      got += fateCredit(p, true);
    }
    if (got > 0) {
      compact(R.pickups, q => !q.dead);
      if (!silent) emit({ type: 'fate_pickup', n: got, total: R.fate, boss: false, flushed: true });
    }
    return got;
  }
  function collect(p) {
    if (p.dead) return;
    if (p.health) {   // PLAYTEST2 item 11: heals a share of max HP; a full runner leaves it on the road
      const r = R.runner;
      if (R.runnerDead || r.maxHp - r.hp < 1) return;
      p.dead = true; R.pickTaken++;
      healRunner(num(p.value, 0.14) * r.maxHp, { source: 'pickup' });
      return;
    }
    p.dead = true;
    // GODS §1.5 coinMult (Wealth Below): every coin picked up (kills, events, boss shots); milestones never come as pickups
    if (p.fate) { fateCredit(p, false); return; }   // ECONOMY §1.3: never multiplied by anything
    if (p.coin) { addCoins(p.value * Math.max(0, num(traitFx().coinMult, 1)), p.bucket || 'enemies'); sfx('coin'); }
    else if (p.xp) { addXp(p.value); sfx('xp'); }
    else if (p.urn) {
      if (p.bossUrn || R.rng() < num(dget('GRAVE_TOUCHED.urnLevelUpChance', 0.15), 0.15)) queueOffer({ type: 'urn' });
      else { addCoins(num(dget('GRAVE_TOUCHED.urnCoins', 20), 20) * num(R.runner.stats.coinMult, 1), 'events'); banner('+' + Math.round(num(dget('GRAVE_TOUCHED.urnCoins', 20), 20)) + ' DRACHMAE', 'whisper', 1.2); }
      sfx('coin');
    } else if (p.kind === 'heal') { healRunner(R.runner.maxHp * num(p.value, 0.2)); }
  }
  function addCoins(v, bucket) {
    if (!R || !(v > 0) || R.prologue) return;
    R.coins += v;
    const b = bucket && R.coinsBy[bucket] !== undefined ? bucket : 'other';
    R.coinsBy[b] += v;
  }

  /* ================================================================== XP and level-ups (DESIGN §10) */
  function xpToNext(L) { return G.DATA && G.DATA.xpToNext ? G.DATA.xpToNext(L) : Math.round(4 + 3.5 * L + 0.25 * L * L); }
  function addXp(v, raw) {
    if (!R || !(v > 0) || R.prologue) return;
    R.xp += raw ? v : v * num(R.runner.stats.xpMult, 1);
    let guard = 0;
    while (R.xp >= xpToNext(R.level) && guard++ < 200) {
      R.xp -= xpToNext(R.level);
      R.level++;
      queueOffer({ type: 'level' });
    }
  }
  function queueOffer(o) {
    if (!R || R.prologue) return;
    if (R.turning && o.type === 'urn') { R.urns.push(o); return; }
    R.offers.push(o);
  }

  /* ================================================================== enemies */
  function foeImpl(e) {
    const I = G.FOES_IMPL;
    if (!I || typeof I !== 'object' || !e || e.prop) return null;
    return I[e.behaviour] || I[e.id] || null;
  }
  /** PLAYTEST3: a win, a death or the victory is playing: no input, no damage either way, no spawns. */
  function busySeq() { return !!R && !!(R.cut || R.turning || R.death || R.victory || arriving() || (R.prologue && R.prologue.scene)); }
  /** PLAYTEST2 item 9: from the boss's arrival to the next stage's first step nothing but the boss may be on the road. */
  function bossOnly() { return !!R && (R.stage === 'boss' || busySeq() || !!(R.duel && R.duel.phase !== 'off')); }
  /** Creates an enemy of type id at (x, y) with spawn-time scaling (DESIGN §6, §15.2). */
  function spawnEnemyAt(id, x, y, opts) {
    if (!R) return null;
    // PLAYTEST2 item 9: only the boss in a boss fight. No option bypasses this (spawnBoss does not come through here)
    if (bossOnly()) { R.bossSpawnsRefused = num(R.bossSpawnsRefused, 0) + 1; return null; }
    opts = opts || EMPTY;
    const def = enemyDef(id);
    if (!def) { warn('spawnEnemy', 'unknown enemy id ' + id); return null; }
    if (!opts.force && countEnemies() >= S.enemyCap) return null;
    let sc = null;
    try { sc = G.DATA.enemyAt ? G.DATA.enemyAt(id, diffDist(), !!opts.touched, R.worldId) : null; } catch (err) { sc = null; }
    if (!sc) sc = { hp: def.hp, damage: def.damage, speed: def.speed, coins: def.coins, coinChance: def.coinChance, xp: def.xp, radius: def.radius, size: def.size, cost: def.cost };
    const e = {
      uid: R.uid++, id, x: num(x, V().w + 40), y: num(y, 405), px: 0, py: 0, vx: 0, vy: 0, kx: 0, ky: 0,
      radius: sc.radius, size: sc.size, hp: sc.hp, maxHp: sc.hp, flying: !!def.flying, elite: def.kind === 'elite' || !!opts.touched, touched: !!opts.touched,
      isBoss: false, status: {}, dead: false, mem: {}, phase: 0, attack: null, attackT: 0, telegraph: 0, scale: 1,
      def, behaviour: def.behaviour || id, damage: sc.damage, contactDamage: sc.damage, speed: sc.speed, coins: sc.coins, coinChance: sc.coinChance, xp: sc.xp,
      mass: num(def.mass, 0), kind: def.kind, side: opts.side || def.side, born: R.t, age: 0, contactT: 0, flashT: 0, facing: -1, anim: null, animT: 0,
      heavy: !!def.heavy, heavyElite: !!def.heavyElite, cost: sc.cost, noBudget: !!opts.noBudget, summonedBy: opts.summonedBy || null,
    };
    if (def.body) { e.w = def.body.w; e.h = def.body.h; }
    if (opts.targetY != null) e.targetY = opts.targetY;
    // a Stampede unicorn charges its own wave's stripe and brings no squad (DESIGN §8.4; FOES.monokeros reads both)
    if (opts.stampede) { e.stampede = true; e.mem.stripeY = num(opts.stripeY, e.y); }
    else if (opts.stripeY != null) e.mem.stripeY = opts.stripeY;
    e.px = e.x; e.py = e.y;
    // PLAYTEST1 §1.1.3 / §1.3: a split, a Rise Again corpse or a summon that appears behind the runner (at a passed foe's
    // body) inherits `passed` (nothing comes back from behind); other non-director spawns count by their x
    if (!opts.counted && !opts.debugX && R.runner) {
      if (num(e.x, 0) < R.runner.x - num(AP('passGap', 70), 70) && !opts.heart && !(def && def.heartRunner)) { e.passed = true; e.passT = R.t; countSpawn(e.x, true); }
      // a non-director spawn beside or just behind the runner (a split, a summoner's minion) is in place, not a director entry
      else countSpawn(e.x, !!opts.rise || num(e.x, 0) < R.runner.x + num(AP('behindCountFrom', -40), -40));
    }
    R.enemies.push(e);
    const impl = foeImpl(e);
    if (impl && impl.spawn) safe('foe.spawn:' + e.behaviour, impl.spawn, impl, e, W);
    if (opts.rise) e.riseT = 0;
    // RESTYLE §1.5 no pop-in: a small dust puff at a ground enemy's feet as it fades in
    if (!e.flying && R.fx) addEffect('dust', e.x, e.y, { life: 0.35, r: Math.max(10, num(e.radius, 16)) });
    return e;
  }
  function countEnemies() {
    let n = 0;
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (!e.dead && !e.prop && !e.isBoss && !e.pig && !e.fleeing) n++; }
    return n;
  }
  function defaultFoeUpdate(e, dt) {
    // CONTRACT fallback: an unknown behaviour walks toward the runner
    const r = R.runner;
    const tx = r.x, ty = e.flying ? clamp(r.y - 140, V().skyTop + 20, V().skyBottom) : (e.targetY != null ? e.targetY : r.y);
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    const sp = num(e.speed, 120);
    e.vx = dx / d * sp; e.vy = dy / d * sp;
  }
  function updateEnemies(dt) {
    const es = R.enemies;
    const vw = V().w;
    const r = R.runner;
    const passGap = num(AP('passGap', 70), 70), retreat = num(AP('retreatSpeed', 60), 60), passVy = num(AP('passVyMult', 0.5), 0.5), passNc = num(AP('noContactAfterPassSec', 0.3), 0.3);
    let count = 0;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.dead || e.isBoss) continue;
      e.px = e.x; e.py = e.y;
      if (e.heartRunner && R.death) { count++; continue; }   // the fox waits
      e.age += dt;
      if (e.flashT > 0) e.flashT -= dt;
      if (e.riseT != null) { e.riseT += dt * 1.6; if (e.riseT >= 1) e.riseT = null; }
      if (e.prop) { updateProp(e, dt); continue; }
      if (e.fleeing || e.pig) {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < -120 || e.x > vw + 160) e.dead = true;
        continue;
      }
      count++;
      const st = e.status;
      const frozen = (st.stun && st.stun.sec > 0) || (st.petrify && st.petrify.sec > 0);
      if (!frozen) {
        const impl = foeImpl(e);
        if (impl && impl.update) safe('foe.update:' + e.behaviour, impl.update, impl, e, dt, W);
        else defaultFoeUpdate(e, dt);
      }
      if (e.dead) continue;
      tickStatuses(e, dt);
      if (e.dead) continue;
      // PLAYTEST1 §1.1.3: one-way `passed`. A foe that got past the runner drifts out under the camera and never turns back
      if (!e.passed && e.x < r.x - passGap && !e.charmed && !e.heartRunner && !(e.def && e.def.heartRunner)) { e.passed = true; e.passT = R.t; }
      if (e.passed) {
        e.vx = -(num(R.scroll, 0) + retreat); e.vy = num(e.vy, 0) * passVy;
        if (!e.noContact && R.t - num(e.passT, R.t) >= passNc) e.noContact = true;
      }
      let vx = num(e.vx, 0), vy = num(e.vy, 0);
      if (frozen || (st.root && st.root.sec > 0)) { vx = 0; vy = 0; }
      if (e.charmed && st.charm) {
        const tgt = nearest(e.x, e.y, 400, o => o !== e && !o.charmed && !o.isBoss && !o.prop, { layer: layerOf(e) });
        if (tgt) { const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.hypot(dx, dy) || 1; vx = dx / d * num(e.speed, 120); vy = dy / d * num(e.speed, 120); }
        else { vx = -num(e.speed, 120) * 0.5; vy = 0; }
      }
      if (st.slow && st.slow.sec > 0) { vx *= 1 - st.slow.mult; vy *= 1 - st.slow.mult; }
      e.x += (vx + e.kx) * dt; e.y += (vy + e.ky) * dt;
      const kd = Math.max(0, 1 - 9 * dt);
      e.kx *= kd; e.ky *= kd;
      if (Math.abs(vx) > 4) e.facing = vx > 0 ? 1 : -1;
      if (!e.flying) e.y = clamp(e.y, V().roadTop - 30, V().roadBottom + 25);
      if (e.age > 2.5 && !e.keepOffscreen && (e.x < -320 || e.x > vw + 340 || e.y < V().top - 300 || e.y > 860)) { e.dead = true; e.culled = true; }
      // Sirens' Rock: the horde near the rock heals (DESIGN §8.4)
      if (R.sirens && R.sirens.rock && !R.sirens.rock.dead && dist2(e.x, e.y, R.sirens.rock.x, R.sirens.rock.y) < Math.pow(num(dget('EVENTS.sirens_rock.healRadius', 200), 200), 2)) {
        e.hp = Math.min(e.maxHp, e.hp + num(dget('EVENTS.sirens_rock.healPerSec', 5), 5) * dt);
      }
      // contact with the runner
      if (!e.noContact && !e.charmed && !R.turning) {
        e.contactT -= dt;
        const air = e.flying && !e.diving && num(e.alt, 0) > 30;
        if (!air && e.contactT <= 0) {
          const rr = e.radius + r.radius;
          // PLAYTEST2 item 13: a jump passes over small ground foes (not flyers, not elites)
          const low = !e.flying && !e.elite && num(e.size, 99) <= num(dget('JUMP.passMaxSize', 64), 64);
          if (dist2(e.x, e.y, r.x, r.y) <= rr * rr && !(low && airClears(LOW, e.id))) {
            e.contactT = num(dget('RUNNER_RULES.contactInterval', 0.5), 0.5);
            hurtRunner(num(e.contactDamage, e.damage), e.summonedBy || e.id, { contact: true, enemy: e, low });
            e.touchedRunnerT = R.t;
          }
        }
      }
      // charmed enemies fight the horde: contact ×2 (DESIGN §4.0 statuses), ×4 from the Kykeon Goblet at level 5 (kinMult)
      if (e.charmed) {
        e.charmHitT = num(e.charmHitT, 0) - dt;
        if (e.charmHitT <= 0) {
          const o = nearest(e.x, e.y, e.radius + 30, q => q !== e && !q.charmed && !q.isBoss && !q.prop, { layer: layerOf(e) });
          if (o && dist(o.x, o.y, e.x, e.y) <= e.radius + o.radius + 4) { e.charmHitT = 0.5; dealDamage(o, num(e.damage, 5) * num(st.charm && st.charm.kinMult, 2), { source: 'charm', crit: false, noNumber: false, layer: layerOf(e) }, R.runner.stats, W); }
        }
      }
    }
    compact(es, e => !e.dead || e === R.boss);
    R.enemyCount = count;
  }

  /* ================================================================== props (event set-pieces) */
  function addProp(id, x, y, o) {
    const e = Object.assign({
      uid: R.uid++, id, x, y, px: x, py: y, vx: 0, vy: 0, kx: 0, ky: 0, radius: 24, hp: 1, maxHp: 1, flying: false, elite: false, isBoss: false,
      status: {}, dead: false, mem: {}, prop: true, scroll: true, noContact: true, noTarget: false, def: { params: {} }, mass: 1, age: 0, flashT: 0, facing: -1, behaviour: id,
    }, o || {});
    e.maxHp = e.hp;
    R.enemies.push(e);
    return e;
  }
  function updateProp(e, dt) {
    if (e.scroll) e.x -= R.scroll * dt;
    e.x += num(e.vx, 0) * dt; e.y += num(e.vy, 0) * dt;
    if (typeof e.tick === 'function') safe('prop.tick:' + e.id, e.tick, e, e, dt);
    if (e.dead) return;
    tickStatuses(e, dt);
    if (e.dead) return;
    if (e.x < -220 || e.x > V().w + 400) { e.dead = true; e.culled = true; if (typeof e.onGone === 'function') safe('prop.onGone', e.onGone, e, e); }
  }

  /* ================================================================== hostile projectiles, telegraphs, zones, rings */
  function bossAttackId(src) {
    if (!src || !R || !R.boss) return null;
    const B = bossDef(R.boss.id);
    return B && B.attacks && B.attacks[src] ? src : null;
  }
  function enemyShot(p) {
    if (!p || !R) return p;
    if (busySeq() || R.eshots.length >= num(dget('CAPS.enemyShots', 120), 120)) { p.dead = true; return p; }
    p.hostile = true;
    p.x = num(p.x, V().w); p.y = num(p.y, 405); p.px = p.x; p.py = p.y;
    p.vx = num(p.vx, 0); p.vy = num(p.vy, 0); p.ax = num(p.ax, 0); p.ay = num(p.ay, 0);
    p.radius = num(p.radius, 6);
    p.damage = num(p.damage, 5);
    p.life = p.life === Infinity ? Infinity : num(p.life, 4);
    p.homing = num(p.homing, 0);
    p.t = 0; p.dead = false;
    p.kind = p.kind || 'enemy_shot';
    if (p.boss == null) p.boss = !!bossAttackId(p.kind) || !!(p.owner && p.owner.isBoss);
    if (p.boss && p.instance == null && R.boss) p.instance = 'b' + R.boss.uid + ':' + p.kind + ':' + num(R.boss.attackSerial, 0);
    if (p.angle == null) p.angle = Math.atan2(p.vy, p.vx) || 0;
    p._life0 = p.life === Infinity ? 0 : p.life; p._age = 0;
    R.eshots.push(p);
    return p;
  }
  function updateEnemyShots(dt) {
    const r = R.runner;
    const ps = R.eshots;
    const vw = V().w;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.dead) continue;
      p.px = p.x; p.py = p.y;
      p.t += dt;
      if (p.harmlessT > 0) p.harmlessT -= dt;
      if (typeof p.update === 'function') safe('eshot.update:' + p.kind, p.update, p, p, dt, W);
      if (p.dead) continue;
      if (p.homing > 0) {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 1) {
          const cur = Math.atan2(p.vy, p.vx), want = Math.atan2(r.y - 20 - p.y, r.x - p.x);
          const d = angNorm(want - cur), mx = p.homing * dt;
          const na = cur + clamp(d, -mx, mx);
          p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
        }
      }
      p.vx += p.ax * dt; p.vy += p.ay * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.spin) p.angle = num(p.angle, 0) + p.spin * dt; else if (!p.fixedAngle && (p.vx || p.vy)) p.angle = Math.atan2(p.vy, p.vx);
      if (p.scrollWithRoad) p.x -= R.scroll * dt;
      if (p.life !== Infinity) {
        p.life -= dt;
        if (p.life <= 0) {
          p.dead = true;
          if (typeof p.onExpire === 'function') safe('eshot.onExpire:' + p.kind, p.onExpire, p, p, W);
          // RESTYLE §5: a shot that ends on the road in view puffs
          else if (p.x > -20 && p.x < vw + 20 && !p.noPuff) { addEffect('dust', p.x, Math.max(p.y, V().roadTop), { life: 0.3, r: 10 }); sfx('puff', panOpts(p.x, p.y)); }
          continue;
        }
      }
      if (p.x < -200 || p.x > vw + 200 || p.y < V().top - 200 || p.y > 760) { p.dead = true; continue; }
      if (R.turning || p.harmlessT > 0 || p.noHit) continue;
      const rr = p.radius + r.radius;
      // shots travel in the ground plane at the runner's height band: compare to the runner's body centre too
      if (dist2(p.x, p.y, r.x, r.y) <= rr * rr || dist2(p.x, p.y, r.x, r.y - 24) <= (p.radius + 12) * (p.radius + 12)) {
        if (p.low && airClears(p, p.source || p.kind)) continue;   // PLAYTEST2 item 13: a rolling boulder passes under a jump
        if (num(r.reflectT, 0) > 0 && !p.persist && !(p.life === Infinity) && reflectShot(p)) continue;
        const hit = hurtRunner(p.damage, p.source || p.owner && p.owner.id || p.kind, { projectile: true, status: p.status, knock: p.knock, instance: p.instance, kind: p.kind, boss: !!p.boss, low: !!p.low, by: p.owner && typeof p.owner === 'object' ? p.owner : null });
        if (typeof p.onHit === 'function') safe('eshot.onHit:' + p.kind, p.onHit, p, p, r, W);
        if (hit !== null && !p.persist && !(p.pierce > 0)) p.dead = true;
      }
    }
    compact(ps, p => !p.dead);
  }
  /** GODS §1.4 Mirror Shield: while runner.reflectT > 0 an enemy shot that touches the runner turns back at reflectMult × its damage, owned by the runner. */
  function reflectShot(p) {
    const r = R.runner;
    let vx = -num(p.vx, 0), vy = -num(p.vy, 0);
    let sp = Math.hypot(vx, vy);
    if (sp < 200) { vx = 600; vy = 0; sp = 600; }   // a slow or still shot goes straight forward
    p.dead = true;
    const dmg = Math.max(1, num(p.damage, 5)) * clamp(num(r.reflectMult, 1.5), 0.5, 4);
    // BOSSES2 PB: back to the enemy that shot it, in that enemy's layer; shooter gone (or no longer ahead): straight up the road
    const who = p.owner && typeof p.owner === 'object' && targetable(p.owner) && isAhead(r, p.owner) ? p.owner : null;
    const lay = who ? layerOf(who) : 'ground', ld = num(aimRule('launchDeg', 55), 55) * Math.PI / 180;
    const an = who ? clamp(Math.atan2(who.y - p.y, Math.max(1, who.x - p.x)), -ld, ld) : 0;
    sp = Math.max(sp, 420); vx = Math.cos(an) * sp; vy = Math.sin(an) * sp;
    const q = addPlayerProjectile({ kind: p.kind, x: p.x, y: p.y, vx, vy, radius: Math.max(6, num(p.radius, 6)), damage: dmg, pierce: 0, life: 1.6, hitCooldown: 0.5, source: 'mirror_shield', reflected: true, layer: lay }, W);
    if (lay === 'air' && q && !q.dead) { const H = aimHelpers(); if (H && H.airFlight) H.airFlight(W, q, who, 'rise'); }
    addEffect('spark', p.x, p.y, { life: 0.25, r: 14 });
    if (R.t - num(R.reflectSfxT, -9) > 0.1) { R.reflectSfxT = R.t; sfx('block', panOpts(r.x, r.y)); }
    return true;
  }
  /** Removes hostile projectiles within r of (x, y) (abilities that destroy enemy shots). Returns the number removed. */
  function clearEnemyShots(x, y, r) {
    if (!R) return 0;
    let n = 0;
    const rr = num(r, Infinity);
    for (let i = 0; i < R.eshots.length; i++) {
      const p = R.eshots[i];
      if (!p.dead && (rr === Infinity || dist(p.x, p.y, num(x, 0), num(y, 0)) <= rr)) { p.dead = true; n++; addEffect('spark', p.x, p.y, { life: 0.2, r: 8 }); }
    }
    compact(R.eshots, p => !p.dead);
    return n;
  }
  function shotsToCoins(list) {
    const mx = num(dget('BOSS_RULES.shotsToCoinsMax', 10), 10);
    const v = coinScale(R.distance / 1000) * num(R.runner.stats.coinMult, 1);
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.dead) continue;
      p.dead = true;
      if (n < mx) { n++; spawnPickup('coin', p.x, p.y, v, { pop: true, magnetAfter: 0.1, bucket: 'bosses' }); }
    }
  }

  function isBossTg(tg) {
    if (tg.boss != null) return !!tg.boss;
    const o = tg.owner || tg.follow;
    if (o && o.isBoss) return true;
    return !!bossAttackId(tg.attack || tg.source || tg.kind || tg.id);
  }
  const STRIPE_SHAPES = { stripe: 1, lane: 1, line: 1, band: 1 };
  function telegraph(tg) {
    if (!tg || !R) return tg;
    tg.shape = tg.shape || 'circle';
    tg.delay = Math.max(0, num(tg.delay, num(tg.sec, 0.8)));
    tg.elapsed = 0; tg.t = 0; tg.wait = 0; tg.done = false;
    tg.x = num(tg.x, tg.follow ? tg.follow.x : 0); tg.y = num(tg.y, tg.follow ? tg.follow.y : 0);
    tg.isBoss = isBossTg(tg);
    tg.info = !!(tg.info || tg.safe || tg.shape === 'safe' || tg.shape === 'chevron' || tg.shape === 'glow' || tg.shape === 'spawn' || tg.shape === 'edge');
    if (tg.isBoss && R.boss && tg.instance == null) tg.instance = 'b' + R.boss.uid + ':' + (tg.attack || tg.source || tg.kind || 'tg') + ':' + num(R.boss.attackSerial, 0);
    tg.born = R.stepId;
    if (!tg.info) {
      if (!tg.isBoss && regularStripeBlocked(tg)) tg.wait = 0.3;
      else if (!tg.isBoss && telegraphWindowFull()) tg.wait = num(dget('SPAWN.rules.telegraphWait', 0.3), 0.3);
      if (tg.wait <= 0) R.tgLog.push(R.t);
    }
    R.tgs.push(tg);
    // PLAYTEST2 item 13: a boss's low attack hums apart from the red warnings, and teaches the jump
    if (tg.isBoss && !tg.info) duelTipOver(!!tg.low);
    if (tg.low && tg.isBoss && !tg.info) { sfx('wave_low', panOpts(tg.x, tg.y)); duelTip('jump'); }
    return tg;
  }
  function telegraphWindowFull() {
    const win = num(dget('SPAWN.rules.telegraphWindow', 0.5), 0.5), mx = num(dget('SPAWN.rules.maxTelegraphsPerWindow', 3), 3);
    let n = 0;
    for (let i = R.tgLog.length - 1; i >= 0; i--) { if (R.t - R.tgLog[i] < win) n++; else break; }
    return n >= mx;
  }
  /** No regular Unicorn or Cyclops stripe while a Sentinel or roadblock is on screen or a boss stripe-like telegraph shows (DESIGN §15.6). */
  function regularStripeBlocked(tg) {
    const o = tg.owner || tg.follow;
    const id = o && o.id ? o.behaviour || o.id : tg.enemy || null;   // WORLDS B.3: a borrowed behaviour counts as its source
    const list = dget('SPAWN.rules.noStripeWhileBlocker', ['monokeros', 'cyclops']);
    if (!id || list.indexOf(id) < 0 || !(tg.shape === 'stripe' || tg.shape === 'lane')) return false;
    for (let i = 0; i < R.tgs.length; i++) { const q = R.tgs[i]; if (q.isBoss && !q.done && STRIPE_SHAPES[q.shape] && q.wait <= 0) return true; }
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e.dead || !onScreen(e, 0)) continue;
      if (e.behaviour === 'khalkeos' || e.id === 'khalkeos' || e.id === 'roadblock') return true;
    }
    return false;
  }
  function updateTelegraphs(dt) {
    const ts = R.tgs;
    for (let i = 0; i < ts.length; i++) {
      const tg = ts[i];
      if (tg.done) continue;
      if (tg.cancelled) { tg.done = true; continue; }
      if (tg.wait > 0) {
        tg.wait -= dt;
        if (tg.wait <= 0) {
          if (!tg.isBoss && (regularStripeBlocked(tg) || telegraphWindowFull())) tg.wait = 0.3;
          else R.tgLog.push(R.t);
        }
        continue;
      }
      const o = tg.owner || tg.follow;
      if (o && o.dead && !o.isBoss && !tg.keepIfOwnerDies) { tg.done = true; continue; }
      if (tg.follow && !tg.follow.dead) { tg.x = tg.follow.x + num(tg.fx, 0); tg.y = tg.follow.y + num(tg.fy, 0); }
      if (typeof tg.update === 'function') safe('tg.update', tg.update, tg, tg, dt, W);
      tg.elapsed += dt;
      tg.t = tg.delay > 0 ? clamp01(tg.elapsed / tg.delay) : 1;
      if (tg.elapsed >= tg.delay) {
        if (tg.life != null && tg.info) { tg.life -= dt; if (tg.life > 0) continue; }
        tg.done = true;
        if (typeof tg.onFire === 'function') safe('tg.onFire', tg.onFire, tg, tg, W);
        if ((tg.isBoss || tg.boss || (tg.owner && tg.owner.isBoss)) && !tg.safe && !tg.info) {
          const sh = tg.shape;
          if ((sh === 'circle' && num(tg.r, 0) >= 60) || sh === 'column' || sh === 'lane' || sh === 'band' || sh === 'stripe') bossSlam(0.45, tg.x, tg.y);
        }
      }
    }
    compact(ts, tg => !tg.done);
    while (R.tgLog.length && R.t - R.tgLog[0] > 2) R.tgLog.shift();
  }
  function enemyZone(z) {
    if (!z || !R) return z;
    z.shape = z.shape || 'circle';
    z.tick = num(z.tick, 0.5);
    z.tickT = 0;
    z.life = z.life === Infinity ? Infinity : num(z.life, 3);
    z.t = 0; z.dead = false;
    z.x = num(z.x, 0); z.y = num(z.y, 0);
    if (z.boss == null) z.boss = !!bossAttackId(z.source || z.kind || z.attack) || !!(z.owner && z.owner.isBoss);
    if (z.boss && R.boss && z.instance == null) z.instance = 'b' + R.boss.uid + ':' + (z.source || z.kind || 'zone') + ':' + num(R.boss.attackSerial, 0);
    z.born = R.stepId;
    R.zones.push(z);
    return z;
  }
  function updateZones(dt) {
    const r = R.runner;
    let slow = 0;
    for (let i = 0; i < R.zones.length; i++) {
      const z = R.zones[i];
      if (z.dead) continue;
      z.t += dt;
      if (typeof z.update === 'function') safe('zone.update', z.update, z, z, dt, W);
      if (z.scrollWithRoad) z.x -= R.scroll * dt;
      if (z.life !== Infinity) { z.life -= dt; if (z.life <= 0) { z.dead = true; if (z.look === 'strip' && z.shape === 'rect') addEffect('burnout', z.x, z.y, { life: 0.5, w: z.w, h: z.h, rim: z.rim, ground: true, hostile: true }); continue; } }   // ANIM P2, F2: it goes out, drawing only
      if (R.turning) continue;
      // PLAYTEST2 item 13: every ground zone (puddle, fire strip, slow) is low: a jump skips its damage and its slow
      if (insideShape(z.shape, z, r.x, r.y, r.radius * 0.6) && !(z.low !== false && airClears(LOW, null))) {
        if (z.slow) slow = Math.max(slow, clamp(num(z.slow, 0) > 1 ? 1 - 1 / z.slow : num(z.slow, 0), 0, 0.9));
        z.tickT -= dt;
        if (z.tickT <= 0) {
          z.tickT = z.tick;
          if (num(z.tickDamage, 0) > 0) hurtRunner(z.tickDamage, z.source || z.kind || (z.owner && z.owner.id) || 'zone', { dot: true, instance: z.instance, status: z.status, low: z.low !== false });
        }
      } else z.tickT = Math.min(z.tickT, 0);
    }
    r.zoneSlow = slow;
    compact(R.zones, z => !z.dead);
  }
  function enemyRing(rg) {
    if (!rg || !R) return rg;
    rg.x = num(rg.x, 0); rg.y = num(rg.y, 0); rg.r = num(rg.r, 0); rg.speed = num(rg.speed, 200); rg.maxR = num(rg.maxR, 900);
    rg.gaps = Array.isArray(rg.gaps) ? rg.gaps.map(g => [angU(g[0], 0), angU(g[1], 0)]) : [];
    rg.hit = false; rg.dead = false;
    if (rg.boss == null) rg.boss = !!bossAttackId(rg.source || rg.kind) || !!(rg.owner && rg.owner.isBoss);
    if (rg.boss && R.boss && rg.instance == null) rg.instance = 'b' + R.boss.uid + ':' + (rg.source || rg.kind || 'ring') + ':' + num(R.boss.attackSerial, 0);
    rg.born = R.stepId;
    R.rings.push(rg);
    return rg;
  }
  function inGap(rg, ang) {
    for (let i = 0; i < rg.gaps.length; i++) {
      const g = rg.gaps[i];
      let a0 = g[0], a1 = g[1];
      const span = angNorm(a1 - a0) < 0 ? angNorm(a1 - a0) + TAU : angNorm(a1 - a0);
      const off = angNorm(ang - a0) < 0 ? angNorm(ang - a0) + TAU : angNorm(ang - a0);
      if (off <= span) return true;
    }
    return false;
  }
  function updateRings(dt) {
    const r = R.runner;
    for (let i = 0; i < R.rings.length; i++) {
      const rg = R.rings[i];
      if (rg.dead) continue;
      if (typeof rg.update === 'function') safe('ring.update', rg.update, rg, rg, dt, W);
      rg.r += rg.speed * dt;
      if (rg.r > rg.maxR) { rg.dead = true; continue; }
      if (R.turning || rg.hit) continue;
      const d = dist(r.x, r.y, rg.x, rg.y);
      if (Math.abs(d - rg.r) < 10 + r.radius * 0.4 && !inGap(rg, Math.atan2(r.y - rg.y, r.x - rg.x))) {
        const src = rg.source || rg.kind || (rg.owner && rg.owner.id) || 'ring', o = { instance: rg.instance, status: rg.status, low: rg.low !== false, boss: !!rg.boss };
        // PLAYTEST2 item 13: every ring and shockwave runs along the ground; it passes under a jump
        if (o.low && airClears(o, src)) continue;
        rg.hit = true;
        hurtRunner(num(rg.damage, 10), src, o);
      }
    }
    compact(R.rings, rg => !rg.dead);
  }

  /** Point-in-shape for telegraphs, zones and hitArea (shape conventions in the report). pad = extra radius. */
  function insideShape(shape, q, x, y, pad) {
    pad = num(pad, 0);
    const vw = V().w;
    switch (shape) {
      case 'circle': case 'glow': case 'spawn': return dist2(x, y, q.x, q.y) <= Math.pow(num(q.r, 40) + pad, 2);
      case 'ring': { const d = dist(x, y, q.x, q.y); return d <= num(q.r, 60) + pad && d >= num(q.r0, num(q.r, 60) - num(q.width, 20)) - pad; }
      case 'cone': {
        const L = num(q.len, num(q.r, 240));
        const d = dist(x, y, q.x, q.y);
        if (d > L + pad) return false;
        if (d < pad + 4) return true;
        return angDiff(Math.atan2(y - q.y, x - q.x), angU(q.angle, 0)) <= spreadU(q.spread, Math.PI / 3) / 2 + Math.atan2(pad, Math.max(1, d));
      }
      case 'arc': {
        const d = dist(x, y, q.x, q.y);
        if (d > num(q.r, 120) + pad || d < num(q.r0, 0) - pad) return false;
        const sp = spreadU(q.spread, 0);
        if (!(sp > 0)) return true;
        return angDiff(Math.atan2(y - q.y, x - q.x), angU(q.angle, 0)) <= sp / 2 + Math.atan2(pad, Math.max(1, d));
      }
      case 'stripe': case 'lane': case 'safe': case 'chevron': {
        let cy = q.y, h = num(q.width, shape === 'lane' ? num(V().laneHeight, 70) : 50);
        if (shape === 'lane' && typeof q.lane === 'number') { const L = V().lanes || [335, 405, 475]; if (L[q.lane | 0] !== undefined) cy = L[q.lane | 0]; }
        if (Math.abs(y - cy) > h / 2 + pad) return false;
        const L = num(q.len, 0);
        if (L > 0) { const dir = num(q.dir, -1) < 0 ? -1 : 1; const x0 = dir < 0 ? q.x - L : q.x, x1 = dir < 0 ? q.x : q.x + L; return x >= x0 - pad && x <= x1 + pad; }
        return x >= -pad - 20 && x <= vw + pad + 20;
      }
      case 'column': return Math.abs(x - q.x) <= num(q.width, num(q.r, 30) * 2) / 2 + pad;
      case 'line': {
        let x2 = q.x2, y2 = q.y2;
        if (typeof x2 !== 'number' || typeof y2 !== 'number') { const a = angU(q.angle, 0), L = num(q.len, 600); x2 = q.x + Math.cos(a) * L; y2 = q.y + Math.sin(a) * L; }
        const hw = Math.max(6, num(q.width, 20) / 2) + pad;
        return segDist2(x, y, q.x, q.y, x2, y2) <= hw * hw;
      }
      case 'band': {
        const L = num(q.len, vw), h = num(q.width, 120);
        return Math.abs(x - q.x) <= L / 2 + pad && Math.abs(y - q.y) <= h / 2 + pad;
      }
      case 'bracket': {
        const L = num(q.len, vw * 0.6), h = num(q.width, 60);
        const dir = num(q.dir, -1) === 0 ? -1 : (num(q.dir, -1) < 0 ? -1 : 1);
        const x0 = dir < 0 ? q.x - L : q.x, x1 = dir < 0 ? q.x : q.x + L;
        return x >= x0 - pad && x <= x1 + pad && Math.abs(y - q.y) <= h / 2 + pad;
      }
      case 'path': {
        const pts = q.points;
        if (!Array.isArray(pts) || pts.length < 2) return false;
        const hw = num(q.width, 36) / 2 + pad;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const ax = Array.isArray(a) ? a[0] : a.x, ay = Array.isArray(a) ? a[1] : a.y, bx = Array.isArray(b) ? b[0] : b.x, by = Array.isArray(b) ? b[1] : b.y;
          if (segDist2(x, y, ax, ay, bx, by) <= hw * hw) return true;
        }
        return false;
      }
      case 'rect': {
        if (q.x0 != null) return x >= q.x0 - pad && x <= q.x1 + pad && y >= q.y0 - pad && y <= q.y1 + pad;
        const w2 = num(q.w, num(q.width, 100)) / 2, h2 = num(q.h, num(q.height, 60)) / 2;
        return Math.abs(x - q.x) <= w2 + pad && Math.abs(y - q.y) <= h2 + pad;
      }
      default: return dist2(x, y, q.x, q.y) <= Math.pow(num(q.r, 40) + pad, 2);
    }
  }
  function hitArea(shape, params, damage, opts) {
    if (!R || !params) return false;
    const r = R.runner;
    if (!insideShape(shape, params, r.x, r.y, r.radius * 0.6)) return false;
    opts = opts || EMPTY;
    const src = opts.source || params.source || params.attack || params.kind || (params.owner && params.owner.id) || 'hazard';
    const o = Object.assign({}, opts);
    if (o.instance == null && params.instance != null) o.instance = params.instance;
    if (o.instance == null && bossAttackId(src) && R.boss) o.instance = 'b' + R.boss.uid + ':' + src + ':' + num(R.boss.attackSerial, 0);
    if (o.low == null && params.low) o.low = true;
    if (o.low && airClears(o, src)) return false;   // PLAYTEST2 item 13: jumped over
    hurtRunner(num(damage, 0), src, o);
    return true;
  }

  /* ================================================================== damage to the runner (DESIGN §4.0 Taking damage) */
  function killerOf(src) {
    if (!src) return R.killedBy;
    if (enemyDef(src) || bossDef(src) || dget('HAZARD_KILLERS.' + src, null)) return src;
    if (R.boss && bossAttackId(src)) return R.boss.id;
    const base = String(src).split('_');
    for (let i = base.length - 1; i > 0; i--) { const id = base.slice(0, i).join('_'); if (enemyDef(id) || bossDef(id)) return id; }
    return R.boss ? R.boss.id : src;
  }
  /** Returns the damage dealt, 0 when blocked, or null when the hit was ignored entirely (invulnerable). */
  function hurtRunner(amount, source, opts) {
    if (!R || R.ended || R.runnerDead) return null;
    opts = opts || EMPTY;
    const r = R.runner;
    if (busySeq() || (R.modal && R.modal.type === 'handoff')) return null;
    // PLAYTEST2 item 13: a low thing under a jump does nothing at all (no damage, status, knock or slow)
    if (opts.low && airClears(opts, source)) return null;
    const dot = !!opts.dot;
    // DUEL §3.1 / §3.5: no boss damage during the entrance; a boss hit refused by dash i-frames is a perfect dodge
    const bossHit = isBossHit(source, opts);
    const inDuel = !!(R.duel && R.duel.on);
    if (bossHit && R.duel && R.duel.phase === 'enter') return null;
    if (!dot && (r.invuln === true || r.invuln > 0)) { if (bossHit && inDuel) tryPerfect(source, opts); return null; }
    // fixer (verify6): a foe that has just appeared (a horde drop, a grave rise, a summon) cannot hurt the runner in its
    // first SPAWN.approach.contactGraceSec (0.5 s): no hit from something never seen
    { const by = opts.enemy || opts.by; if (by && !by.isBoss && !dot && R.t - num(by.born, -1e9) < num(AP('contactGraceSec', 0.5), 0.5)) return null; }
    // PLAYTEST1 §1.11: the enemy's first damage to the runner (contact or its own shot), for the visible-before-contact test
    { const by = opts.enemy || opts.by; if (by && by.firstHitT == null && !by.isBoss) { by.firstHitT = R.t; const L = R.hitLog || (R.hitLog = []); if (L.length < 4000) L.push([by.id, num(by.firstSeenT, -1), R.t, Math.round(num(by.born, 0) * 100) / 100]); } }
    amount = num(amount, 0);
    if (!(amount > 0)) { if (opts.status) runnerStatus(opts.status); if (opts.knock) runnerKnock(opts.knock); return 0; }
    const tfx = traitFx();
    const dodge = tfx.dodgeChance != null ? num(tfx.dodgeChance, 0) : (R.trait === 'fleetfoot' ? num(R.traitDef && R.traitDef.dodgeChance, 0.1) : 0);
    if (!dot && dodge > 0 && R.rng() < dodge) {
      damageNumber(r.x, r.y, 0, 'miss', tfx.missText || 'MISS', 40);
      r.invuln = Math.max(r.invuln, 0.15);
      sfx('dodge', panOpts(r.x, r.y));
      return 0;
    }
    let dmg = amount;
    if (R.amphoraT > 0) dmg *= 1 + num(dget('EVENTS.cursed_amphora.enemyDamageBonus', 0.3), 0.3);
    if (r.vulns) { let m = 1; for (const k in r.vulns) { const v = r.vulns[k]; if (v.sec > 0) m *= 1 + num(v.b, 0); } dmg *= Math.min(num(dget('RUNNER_RULES.vulnerabilityCap', 1.6), 1.6), m); }
    if (opts.projectile) dmg *= tfx.projDamageTakenMult != null ? num(tfx.projDamageTakenMult, 1) : (R.trait === 'lion_pelt' ? num(R.traitDef && R.traitDef.projectileDamageMult, 0.85) : 1);
    if (!dot) dmg = Math.max(num(dget('RUNNER_RULES.minHitDamage', 1), 1), dmg - num(r.stats.armor, 0));
    // GODS §1.5 damageTakenMult: after armour; trait and ability windows are multiplied together in traitFx by weapons.js
    if (tfx.damageTakenMult != null) dmg *= clamp(num(tfx.damageTakenMult, 1), 0, 4);
    // one attack instance deals at most a share of max HP; a boss's share grows with its position (PLAYTEST2 §4.2, I11.2)
    if (opts.instance != null) {
      const cap = (bossHit ? bossHitCap() : num(dget('RUNNER_RULES.attackInstanceCap', 0.35), 0.35)) * r.maxHp;
      const rec = R.instances[opts.instance] || (R.instances[opts.instance] = { sum: 0, t: R.t });
      rec.t = R.t;
      dmg = Math.min(dmg, Math.max(0, cap - rec.sum));
      rec.sum += dmg;
      if (dmg <= 0) return 0;
    }
    let blocked = false;
    if (r.shield > 0) { const a = Math.min(r.shield, dmg); r.shield -= a; dmg -= a; blocked = a > 0 && dmg <= 0; }
    if (opts.status) runnerStatus(opts.status);
    if (opts.knock) runnerKnock(opts.knock);
    if (!dot) {
      const big = dmg >= num(dget('HEALTH.burst.bigHitFrac', 0.18), 0.18) * r.maxHp;   // PLAYTEST2 I11.3: a big hit protects longer
      r.invuln = Math.max(r.invuln, num(dget('RUNNER_RULES.invulnAfterHit', 0.4), 0.4), big ? num(dget('HEALTH.burst.bigInvulnSec', 0.9), 0.9) : 0);
      r.blinkHz = num(dget('RUNNER_RULES.blinkHz', 10), 10);
      const pan = panOpts(r.x, r.y);
      if (blocked) {
        // RESTYLE §5 "Shield blocks a hit"
        juice('block', { x: r.x, y: r.y, alt: 40 });
        addEffect('block', r.x, r.y, { life: 0.35, r: 36, h: 36 });
        sfx('block', pan);
      } else if (inDuel && bossHit && opts.duel) {
        // DUEL §3.10 bossStrikeHit: a duel move lands; with knock the runner plays knock and cannot attack for a moment
        const kx = opts.knock ? Math.abs(typeof opts.knock === 'number' ? opts.knock : num(opts.knock.x, 0)) : 0;
        r.flashT = 0.12;
        if (kx > 0) {
          r.anim = 'knock'; r.animT = 0; r.animHold = num(DU('knockAnimSec', 0.35), 0.35);
          R.duel.knockLockUntil = R.t + num(DU('knockLockSec', 0.25), 0.25);
          R.duel.combo.pending = null; R.duel.lunge = null;
          jumpFall();   // PLAYTEST2 item 13: a heavy knock ends a jump
        } else { r.anim = 'hurt'; r.animT = 0; r.animHold = null; }
        juice('bossStrikeHit', { x: r.x, y: r.y, alt: 40 });
        if (flashesOn()) R.hurtEdge = jv('flashSec', 'bossStrikeHit', 0.3);
        r.sqv = Math.max(num(r.sqv, 0), num(dget('JUICE.squash.runner', 0.15), 0.15)); r.sqw = 0;
        addEffect('hurt', r.x, r.y, { life: 0.35, r: 30, h: 40 });
        if (kx >= num(dget('JUICE.duelRows.bossStrikeHit.slamKnock', 150), 150)) addEffect('slam', r.x, r.y, { life: 0.5, r: 60, ground: true });
        sfx('boss_strike_hit', pan);
        sfx('hurt_heavy', pan);
      } else {
        r.flashT = 0.12; r.anim = 'hurt'; r.animT = 0; r.animHold = null;
        juice('runnerHurt', { x: r.x, y: r.y, alt: 40 });
        if (flashesOn()) R.hurtEdge = jv('flashSec', 'runnerHurt', 0.3);
        r.sqv = Math.max(num(r.sqv, 0), num(dget('JUICE.squash.runner', 0.15), 0.15)); r.sqw = 0;
        addEffect('hurt', r.x, r.y, { life: 0.35, r: 30, h: 40 });
        sfx(bossHit ? 'hurt_heavy' : 'hurt', pan);
      }
    } else if (dmg > 0 && S.clock - num(R.dotSfxAt, -9) >= 0.45) {
      // damage over time (burn, poison, bleed): a quiet tick at most about twice a second (RESTYLE §5 item 7)
      R.dotSfxAt = S.clock;
      sfx('hit_light', panOpts(r.x, r.y, { vol: 0.35 }));
    }
    if (dmg <= 0) return 0;
    if (inDuel) {
      const ds = R.duel.stats;
      ds.dmgTaken += dmg;
      if (!bossHit) ds.dmgFromMinions += dmg;
      else if (!dot) ds.hitsTaken++;
    }
    if (R.prologue) { proHit(source, dot, bossHit); return dmg; }   // TUTORIAL B.1: knock, sound and flash, no health lost
    if (S.god) { damageNumber(r.x, r.y, dmg, 'taken', null, 70); return dmg; }
    // PLAYTEST2 I11.3: damage over time may kill, but not inside the protection after a big hit or a guarded one
    if (dot && dmg >= r.hp && R.t < num(R.safeT, -99)) dmg = Math.max(0, r.hp - 1);
    if (dmg <= 0) return 0;
    const hp0 = r.hp;
    r.hp -= dmg;
    if (R.stage === 'boss' && dmg > 0) R.hurtSave = true;
    if (!dot && dmg >= num(dget('HEALTH.burst.bigHitFrac', 0.18), 0.18) * r.maxHp) R.safeT = R.t + num(dget('HEALTH.burst.bigInvulnSec', 0.9), 0.9);
    R.lastHurtT = R.t;
    tallyClean(); R.hurtDist = R.distance;
    if (!dot) streakHit();
    if (!dot || dmg >= 5) R.hurtT = 1;
    R.killedBy = killerOf(source) || R.killedBy;
    damageNumber(r.x + (R.rng() - 0.5) * 16, r.y, dmg, 'taken', null, 70);
    if (r.hp <= 0) {
      if (burstGuard(hp0)) { /* no unfair burst: 1 HP left and a moment to breathe */ }
      else if (R.mercyMinHp) r.hp = num(dget('FIRST_RUN.minHp', 1), 1);
      else if (num(r.stats.cheatDeath, 0) > 0 && !R.cheatDeathUsed) {
        R.cheatDeathUsed = true; r.hp = 1;
        r.invuln = Math.max(r.invuln, num(dget('BLESSINGS.hades_helm.cheatDeath.invulnSec', 0.8), 0.8));
        addEffect('shield', r.x, r.y, { life: 0.8, r: 40, h: 30 });
        banner('HADES\u2019 HELM', 'whisper', 1.2);
      } else { r.hp = 0; R.runnerDead = true; }
    }
    return dmg;
  }
  /** PLAYTEST2 §4.2: the share of max HP one boss attack may take at this position. */
  function bossHitCap() {
    if (typeof G.DATA.bossHitCap === 'function') { const v = safe('bossHitCap', G.DATA.bossHitCap, G.DATA, R.leg); if (v > 0) return v; }
    const L = dget('BOSS_ESCALATION.hitCapByLeg', null);
    return Array.isArray(L) && L.length ? num(L[Math.min(R.leg, L.length) - 1], 0.35) : num(dget('RUNNER_RULES.attackInstanceCap', 0.35), 0.35);
  }
  /** PLAYTEST2 I11.3 "no unfair burst": the HP log of the last windowSec s. A lethal hit on a runner who had safeFrom of max HP
   *  or more that long ago leaves floorHp; the log then restarts, so the guard needs that health again. */
  function burstGuard(hp0) {
    const B = dget('HEALTH.burst', EMPTY) || EMPTY, r = R.runner, L = R.burst;
    const then = Array.isArray(L) && L.length ? L[0].hp : hp0;
    if (!(then >= num(B.safeFrom, 0.4) * r.maxHp)) return false;
    r.hp = num(B.floorHp, 1);
    const sec = num(B.bigInvulnSec, 0.9);
    if (r.invuln !== true) r.invuln = Math.max(num(r.invuln, 0), sec);
    R.safeT = R.t + sec;
    R.burst = [{ t: R.t, hp: r.hp }];
    R.burstSaves = num(R.burstSaves, 0) + 1; R.burstT = R.t;
    return true;
  }
  /** Every step: the rolling HP log (its first entry is the HP windowSec ago), and the bar's hit and heal timers. */
  function updateHealthLog(dt) {
    const L = R.burst || (R.burst = []), w = num(dget('HEALTH.burst.windowSec', 1.2), 1.2);
    L.push({ t: R.t, hp: R.runner.hp });
    while (L.length > 1 && L[1].t <= R.t - w) L.shift();
    if (R.healT > 0) R.healT = Math.max(0, R.healT - dt / 0.6);
    if (R.hurtT > 0) R.hurtT = Math.max(0, R.hurtT - dt / 0.6);
  }
  function runnerStatus(st) {
    const r = R.runner;
    for (const k in st) {
      const v = st[k];
      if (v == null) continue;
      if (k === 'vuln') {
        const kind = v.kind || 'vuln';
        const vv = r.vulns || (r.vulns = {});
        const o = vv[kind] || (vv[kind] = { b: 0, sec: 0 });
        o.b = Math.max(o.b, v.bonus != null ? num(v.bonus, 0) : num(v.mult, 1) - 1); o.sec = Math.max(o.sec, num(v.sec, 1));
        continue;
      }
      const o = r.status[k] || (r.status[k] = { sec: 0 });
      if (typeof v === 'object') { for (const kk in v) if (kk !== 'sec') o[kk] = v[kk]; o.sec = Math.max(num(o.sec, 0), num(v.sec, num(v.duration, 1))); }
      else o.sec = Math.max(num(o.sec, 0), num(v, 1));
    }
  }
  function runnerKnock(k) {
    const r = R.runner;
    if (typeof k === 'number') { r.pushX += -Math.abs(k) * 8; return; }
    r.pushX += num(k.x, 0) * 8; r.pushY += num(k.y, 0) * 8;
  }
  function pushRunner(dx, dy, sec) {
    if (!R) return;
    const s = Math.max(0.05, num(sec, 0.15));
    R.runner.pushX += num(dx, 0) / s * 0.5 * 2.2; R.runner.pushY += num(dy, 0) / s * 0.5 * 2.2;
  }
  /** Heals the runner, never above max HP. o.source 'boss' | 'pickup' (PLAYTEST2 item 11) is counted in R.healed, shows
   *  "+n HP" and emits runner_healed; any other heal shows a plain "+n". Returns the HP really restored. */
  function healRunner(amount, o) {
    if (!R || !(amount > 0)) return 0;
    const r = R.runner;
    const before = r.hp;
    r.hp = Math.min(r.maxHp, r.hp + amount);
    const got = r.hp - before;
    const src = o && typeof o === 'object' ? o.source : null;
    const named = src === 'boss' || src === 'pickup';
    if (named) R.healed[src] = num(R.healed[src], 0) + got;
    if (got >= 5) R.healT = 1;
    if (got >= 1 && !named) { damageNumber(r.x, r.y, got, 'heal', null, 78); if (got >= 5) sfx('heal'); }
    if (got >= 1 && named) {
      const big = src !== 'pickup';
      damageNumber(r.x, r.y, got, 'heal', '+' + Math.max(1, Math.round(got)) + ' HP', 78);
      const nm = R.nums[R.nums.length - 1];
      if (nm) { nm.life *= big ? 1.9 : 1.4; nm.k = src === 'boss' ? 1.3 : 1; }
      addEffect(big ? 'heal_big' : 'heal_small', r.x, r.y, { life: big ? 0.9 : 0.5, r: big ? 60 : 34, h: 20, follow: r });
      if (src === 'boss') sfx('heal_boss'); else sfx('heal_pickup');
      let sx = 0, sy = 0;
      try { const p = projW(r.x, r.y, 40, {}); sx = p.sx; sy = p.sy; } catch (err) { warn('heal project', err); }
      emit({ type: 'runner_healed', amount: got, source: src, hp: r.hp, maxHp: r.maxHp, x: r.x, y: r.y, sx: Math.round(num(sx, 0) * 10) / 10, sy: Math.round(num(sy, 0) * 10) / 10 });
    }
    return got;
  }
  function shieldRunner(amount, sec) {
    if (!R) return;
    const r = R.runner;
    r.shield = Math.max(r.shield, num(amount, 0));
    r.shieldT = Math.max(r.shieldT, num(sec, 3));
  }

  /* ================================================================== bosses (DESIGN §7.1) */
  function bossImpl(b) { const I = G.BOSSES_IMPL; return b && I && typeof I === 'object' ? I[b.id] || null : null; }
  /* ANIM REPAIR (effects), drawing only: a pool or a ring the hero has laid on the road sinks away while the boss is in the air (it cannot touch him there) and no foe on foot stands in it, and wells up again as soon as he comes down. The rule itself runs on. 0 there, 1 sunk. */
  function zoneSunk(p) {
    const b = R.boss, now = num(R.tDraw, 0), dt = clamp(now - num(p._skT, now), 0, 0.1); p._skT = now;
    let away = !!b && !b.defeated && bossAirborne(b);
    if (away) for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e === b || e.isBoss || e.dead || !(num(e.hp, 0) > 0) || e.flying) continue; if (Math.hypot(e.x - p.x, e.y - p.y) < num(p.radius, 40) + num(e.radius, 14) + 20) { away = false; break; } }
    return (p._sk = clamp01(num(p._sk, 0) + (away ? dt / 0.45 : -dt / 0.18)));
  }
  function bossAirborne(b) {
    if (!b) return false;
    if (b.airborne != null) return typeof b.airborne === 'number' ? b.airborne > 0.5 : !!b.airborne;
    const P = bossPhaseList(b);
    const ph = P ? P[clamp(num(b.phase, 0), 0, P.length - 1)] : null;
    return !!(ph && ph.airborne);
  }
  /** PLAYTEST2 I12.4: a boss's phases for its position (b.pos): the easy set as the first boss, the full set later. */
  function bossPhaseList(b) {
    let P = null;
    if (typeof G.DATA.bossPhases === 'function') P = safe('bossPhases', G.DATA.bossPhases, G.DATA, b.id, num(b.pos, R ? R.leg : 1));
    if (!Array.isArray(P) || !P.length) { const B = bossDef(b.id); P = B && B.phases; }
    return Array.isArray(P) && P.length ? P : null;
  }
  function isMountMoving(att) { return !!att && dget('BOSS_RULES.mountMoving', []).indexOf(att) >= 0; }
  /** PLAYTEST2 item 9: the boss arrives on an empty road. Everything but the player's own shots and allies goes (no drops, no
   *  credit); a live fox, or one a runner short of a heart was waiting for, is offered again on the next stage; pickups fly to the runner. */
  function clearRoad() {
    if (foxAlive() || (R.foxPending && heartMissing())) R.foxCarry = true;
    R.fox = null; R.foxPending = false; R.foxWarnT = 0;
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (!e.isBoss) { e.dead = true; e.noDrops = true; } }
    compact(R.enemies, e => !e.dead);
    R.incoming.length = 0; R.delayed.length = 0; R.eshots.length = 0; R.zones.length = 0; R.rings.length = 0; R.tgs.length = 0; R.tgLog.length = 0;
    const d = R.dir;
    d.pending = null; d.pendingCost = 0; d.budget = 0; d.surgeLeft = 0; d.ambushLead = 0;
    R.ambushT = 0; R.ambushLead = 0; R.stampede = null; R.heldEvent = null; R.bridgeT = 0;
    if (R.sirens) { R.sirens = null; sfxStop('siren_song'); sfxStop('atk_siren_song'); }
    for (const k in R.props) delete R.props[k];
    R.runner.zoneSlow = 0; R.enemyCount = 0;
    for (let i = 0; i < R.pickups.length; i++) { const p = R.pickups[i]; if (!p.dead) p.mag = true; }
  }
  function spawnBoss(id) {
    if (!R) return null;
    const B = bossDef(id);
    const vw = V().w;
    const dkm = R.resumeBoss && R.resumeBoss.id === id && R.resumeBoss.dkm > 0 ? R.resumeBoss.dkm : diffDist() / 1000;      // back in a fight that was left: as strong as he was
    clearRoad();   // PLAYTEST2 item 9
    let k = 1;
    try { k = G.DATA.bossDrawScale ? G.DATA.bossDrawScale(vw) : (vw < 700 ? 0.8 : 1); } catch (err) { k = 1; }
    let hp = 2000;
    try {
      const firstMercy = R.firstRunEver && R.leg === 1;
      hp = G.DATA.bossHp(R.leg, dkm, G.DATA.bossHpMult(id, firstMercy), 0) * worldDiff('hp');   // PLAYTEST3 C2.2: worlds carry the difficulty, no Stars
    } catch (err) { warn('bossHp', err); }
    // DUEL §3.13 / §4.6: the duel's HP multiplier, and the gacha power of the runner who will fight
    if (duelEnabled()) hp *= num(DU('bossHpMult', 1), 1);
    hp *= gachaHpFactor();
    // ECONOMY §6.2: half of the fighter's ATTACK training folded into the boss's HP (capped; 1 when untrained)
    const thp = trainHpFactor();
    hp *= thp;
    R.trainHp = thp;
    // PLAYTEST2 §4.2: never weaker than the last boss beaten this run
    if (R.lastBoss) hp = Math.max(hp, num(R.lastBoss.hp, 0) * num(dget('BOSS_ESCALATION.minHpStep', 1.15), 1.15));
    hp = Math.round(hp);
    const size = B ? num(B.size, 200) : 200;
    const radius = (B ? num(B.radius, 0.28 * size) : 56) * k;
    const b = {
      uid: R.uid++, id, runnerId: B ? B.runner || id : id, x: vw + 0.3 * size * k + 90, y: num(dget('CHARIOT.startY', 405), 405), px: 0, py: 0, vx: 0, vy: 0, kx: 0, ky: 0,
      radius, size, hp, maxHp: hp, flying: false, elite: true, isBoss: true, status: {}, dead: false, mem: {}, phase: 0, attack: null, attackT: 0, telegraph: 0, scale: k,
      def: B || { params: {} }, mountId: B ? B.mountId : null, name: bossTitleOf(id), damage: Dm(dkm) * worldDiff('dmg'), contactDamage: num(dget('RUNNER_RULES.bossTouchDamage', 10), 10) * Dm(dkm) * worldDiff('dmg'),
      mass: 1, thrall: 1, mountGone: 0, airborne: undefined, fightT: 0, enraged: false, cdMult: 1, recentHits: 0, hitLog: [], hitCircles: [], stars: 0, final: !!(B && B.final),
      contactT: 0, flashT: 0, facing: -1, attackSerial: 0, born: R.t, age: 0, dkm, entering: true, behaviour: id,
    };
    b.px = b.x; b.py = b.y;
    b.pos = R.leg;   // its place in this run: the difficulty tier, the phases
    b.escal = null;
    // the thrall reclaims the Shade of a runner who comes back as a boss (DESIGN §5.5)
    for (let i = R.shades.length - 1; i >= 0; i--) {
      const sh = R.shades[i];
      if (sh.runnerId === id) {
        addEffect('thread_yank', sh.runner.x, sh.runner.y, { life: 0.8, r: 30, x2: sh.runner.x, y2: V().top, color: '#5CF2D6', h: 40 });
        compact(R.allies, a => a._shade !== sh);
        R.shades.splice(i, 1);
      }
    }
    R.boss = b; W.boss = b;
    R.enemies.push(b);
    R.stage = 'boss';
    if (b.final) { R.gate = null; gateOf(); }
    R.bossMax = hp;
    b._lastPhase = 0;
    if (R.prologue) b.scripted = true;   // BOSSES2 PA: before start(), so the prologue's Zeus keeps the form he always had
    const hd = R.holds[R.leg];
    if (hd && hd.id === id && hd.hp < 1) b.hp = Math.max(1, Math.round(hp * hd.hp));      // old wounds: he starts with the health he had left
    const impl = bossImpl(b);
    // RESUME: he comes back as hurt as he was left and as far into his patience; his arrival does not heal the runner a second time
    const rb = R.resumeBoss && R.resumeBoss.id === id ? R.resumeBoss : null, hp0 = R.runner.hp;
    R.resumeBoss = null;
    if (rb) R.runner.hp = R.runner.maxHp;
    if (impl && impl.start) safe('boss.start:' + id, impl.start, impl, b, W);
    else { b.mem.fbEnter = num(dget('BOSS_RULES.entranceSec', 2), 2); b.mem.fbX0 = b.x; }
    if (!impl) b.entering = true;
    if (rb) { R.runner.hp = hp0; b.hp = clamp(Math.round(b.maxHp * num(rb.frac, 1)), 1, b.maxHp); b.fightT = num(rb.t, 0); }
    if (!R.prologue && b.hp < b.maxHp) {   // hurt before the fight: he starts in the phase his health belongs to, without its scene
      const P = bossPhaseList(b) || EMPTY_LIST, hp1 = b.hp; let n = 0;
      while (n < P.length - 1 && hp1 <= num(P[n].until, 0) * b.maxHp + 1) n++;      // + 1: health is a whole number, the change came at the nearest one
      if (n) { dbgPhase(b, n, false); b.hp = hp1; b._lastPhase = b.phase; }
    }
    {
      // PLAYTEST2 §4.3: how this boss compares with the last one beaten (rounded to BOSS_ESCALATION.roundTo %)
      const L = R.lastBoss, q = Math.max(1, num(dget('BOSS_ESCALATION.roundTo', 5), 5));
      const pc = (v, w) => (L && w > 0 ? Math.round((v / w - 1) * 100 / q) * q : 0);
      b.escal = { n: R.leg, hpPct: pc(b.maxHp, L && L.hp), dmgPct: pc(num(b.damage, 1) / num(b.fairK, 1), L && L.dmg) };
    }
    music('boss');
    const duel = duelEnabled();
    if (!duel) {
      // RESTYLE §5 "Boss intro": slam, the held zoom toward the boss, and the push-in from far down the road (visual)
      sfx('boss_intro_slam');
      addTrauma(jv('trauma', 'bossIntro', 0.3));
      zoomHold(jv('zoom', 'bossIntro', 1.15), jv('zoom', 'introSec', 1), b);
      addEffect('phase_change', b.x, b.y, { life: 0.6, r: 90, h: 60 });
    } else duelIntro(b);   // DUEL §2.1: the slam, trauma and held zoom move to the duel entrance's landing
    R.bossIntroT = 0; R.bossIntroB = b;
    // CONTRACT: boss_intro pauses core until UI resumes (auto-resumes after BOSS_RULES.introSec without a UI)
    const openIntro = () => {
      openModal('boss_intro', { bossId: id, runnerId: b.runnerId, mountId: b.mountId, escal: b.escal, final: b.final });
      emit({ type: 'boss_intro', bossId: id, runnerId: b.runnerId, mountId: b.mountId, escal: b.escal, duel: duel, final: b.final });
    };
    if (!S.silentBoss) {
      // BOSSES2 PA, A3: first he is seen running ahead, and you catch him up
      if (rb || !startCut('catchup', id, { onEnd: openIntro })) { sfx(bossVoice(b)); openIntro(); }
    } else { sfx(bossVoice(b)); if (duel) { R.duel.phase = 'intro'; duelEnter(); } }
    musicState();
    return b;
  }
  /** BOSSES2 PA, A5: his mount's (or companions') voice only when they are with him; alone, the sound of his own weapon. */
  function bossVoice(b) {
    const B = bossDef(b.id);
    if (!B) return 'boss_warn';
    const alone = b.final ? !b.mates && !b.mounted : b.mounted === false;
    if (!alone) return B.mountVoice || 'boss_warn';
    const def = runnerDef(b.runnerId || b.id), A = def && def.slots && def.slots.A;
    return A ? 'fire_' + A : 'boss_warn';
  }
  /** BOSSES2 PA, A4: the health a boss cannot fall below in this phase (0 in his last one). */
  function phaseFloor(b) {
    if (!duelOnNow() || b.noFloor) return 0;
    const P = bossPhaseList(b), i = Math.max(0, num(b.phase, 0));
    return P && i < P.length - 1 ? num(P[i].until, 0) * num(b.maxHp, 0) * 0.999999 : 0;   // a hair under it, so the change always starts
  }
  function bossTitleOf(id) {
    try { if (G.DATA.bossTitle) return G.DATA.bossTitle(id); } catch (err) { warn('bossTitle', err); }
    const B = bossDef(id);
    return B ? upper(B.name) + ' ON ' + upper(B.mountName) : upper(id);
  }
  function fallbackBossUpdate(b, dt) {
    // CONTRACT fallback: slow aimed shots and a sine walk; phases by HP, one at a time
    const r = R.runner, vw = V().w;
    const m = b.mem;
    let hx = vw * 0.78;
    try { hx = G.DATA.bossHoldX(r.x, vw, b.id); } catch (err) { hx = vw * 0.78; }
    if (m.fbEnter > 0) {
      m.fbEnter -= dt;
      const k = 1 - Math.max(0, m.fbEnter) / num(dget('BOSS_RULES.entranceSec', 2), 2);
      b.x = lerp(m.fbX0, hx, smooth(k)); b.vx = 0; b.vy = 0;
      if (m.fbEnter <= 0) b.entering = false;
      return;
    }
    b.entering = false;
    m.fbT = num(m.fbT, 0) + dt;
    const ty = 405 + Math.sin(m.fbT * 0.9) * 55;
    const fs = num(dget('BOSS_RULES.followSpeed', 60), 60);
    b.vx = clamp((hx - b.x) * 2, -fs, fs);
    b.vy = clamp((ty - b.y) * 2, -fs, fs);
    const want = G.DATA.bossPhaseAt ? G.DATA.bossPhaseAt(b.id, b.hp / b.maxHp, b.pos) : 0;
    m.phaseHold = num(m.phaseHold, 0) - dt;
    if (want > b.phase && m.phaseHold <= 0) { b.phase++; m.phaseHold = 1.2; b.attack = null; }
    const P = bossPhaseList(b);
    const ph = P ? P[b.phase] : null;
    b.airborne = ph && ph.airborne ? 1 : 0;
    m.shotT = num(m.shotT, 1.5) - dt * (b.enraged ? 1.5 : 1);
    if (m.shotT <= 0) {
      m.shotT = 1.6;
      const atk = ph && ph.attacks && ph.attacks.length ? ph.attacks[(m.atkI = (num(m.atkI, -1) + 1)) % ph.attacks.length] : 'boss_shot';
      b.attack = atk; b.attackT = 0;
      const n = 3 + b.phase;
      const a0 = Math.atan2(r.y - b.y, r.x - b.x);
      for (let i = 0; i < n; i++) {
        const a = a0 + (i - (n - 1) / 2) * 0.16;
        enemyShot({ kind: atk, x: b.x - b.radius * 0.6, y: b.y - 20, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, radius: 7, damage: 8 * b.damage, life: 4, owner: b, boss: true });
      }
    }
    b.attackT = Math.min(1, num(b.attackT, 0) + dt / 0.8);
  }
  function updateBoss(dt) {
    const b = R.boss;
    if (!b || b.defeated) return;
    b.px = b.x; b.py = b.y;
    b.age += dt;
    if (b.flashT > 0) b.flashT -= dt;
    b.fightT += dt;
    { const gap = b.fightT - num(b.savedT, 0); if ((gap >= 5 || (R.hurtSave && gap >= 1)) && !busySeq()) { b.savedT = b.fightT; R.hurtSave = false; checkpoint('fight'); } }
    if (!b.enraged && !R.prologue && b.fightT >= num(dget('BOSS_RULES.enrageAt', 75), 75)) { b.enraged = true; b.cdMult = num(dget('BOSS_RULES.enrageCdMult', 0.67), 0.67); b.enrageFlashT = 1; }
    if (b.enrageFlashT > 0) b.enrageFlashT -= dt;
    const n0 = { t: R.tgs.length, z: R.zones.length, r: R.rings.length, s: R.eshots.length };
    const prevPhase = b.phase;
    const impl = bossImpl(b);
    if (impl && impl.update && !BROKEN['boss.update:' + b.id]) safe('boss.update:' + b.id, impl.update, impl, b, dt, W);
    else fallbackBossUpdate(b, dt);
    tickStatuses(b, dt);
    let vx = num(b.vx, 0), vy = num(b.vy, 0);
    if (b.status.slow && b.status.slow.sec > 0) { vx *= 1 - b.status.slow.mult; vy *= 1 - b.status.slow.mult; }
    b.x += vx * dt; b.y += vy * dt;
    if (Math.abs(vx) > 8) b.facing = vx > 0 ? 1 : -1;
    if (b.attack && b.attack !== b._lastAttack) b.attackSerial++;
    b._lastAttack = b.attack;
    while (b.hitLog.length && R.t - b.hitLog[0] > 1.5) b.hitLog.shift();
    b.recentHits = b.hitLog.length;
    if (b.phase !== prevPhase && b.phase != null) onPhaseChange(b, n0);
    if (R.cut) { b.px = b.x; b.py = b.y; return; }   // BOSSES2 PA: the phase opens with a scene
    // touching the boss: 10 × Dm(D) and a knock 120 u left, never during a mount-moving attack (§4.0)
    const r = R.runner;
    b.contactT -= dt;
    if (!b.entering && b.contactT <= 0 && !isMountMoving(b.attack) && !bossAirborne(b) && !b.noContact) {
      const rr = b.radius + r.radius;
      if (dist2(b.x, b.y, r.x, r.y) <= rr * rr) {
        b.contactT = num(dget('RUNNER_RULES.contactInterval', 0.5), 0.5);
        hurtRunner(b.contactDamage, b.id, { contact: true, knock: { x: -num(dget('RUNNER_RULES.bossTouchKnock', 120), 120), y: 0 } });
      }
    }
  }
  /** Phase change: hitstop, flash, shake, mount voice; old boss shots turn to coins, old zones, rings and telegraphs clear (§7.1). */
  function onPhaseChange(b, n0) {
    if (b.broken > 0 || b._dmgSave !== undefined) endBreak(b);   // BOSSES2 PA: a new phase never starts on his knees
    if (R.cut) { b._wasAir = bossAirborne(b); musicState(); return; }   // BOSSES2 PA: the scene does all of this itself
    // RESTYLE §5 "Boss phase change"
    juice('phase', { x: b.x, y: b.y, alt: 60 });
    b.flashT = 0.25;
    addEffect('phase_change', b.x, b.y, { life: 0.6, r: 100, h: 60 });
    sfx(bossVoice(b));
    sfx('slam_land', panOpts(b.x, b.y));
    const oldShots = R.eshots.slice(0, n0.s).filter(p => p.boss || (p.owner && p.owner.isBoss));
    shotsToCoins(oldShots);
    compact(R.eshots, p => !p.dead);
    let i = 0;
    compact(R.tgs, tg => i++ >= n0.t || !tg.isBoss);
    i = 0; compact(R.zones, () => i++ >= n0.z);
    i = 0; compact(R.rings, () => i++ >= n0.r);
    if (bossAirborne(b) && !b._wasAir) addTrauma(0.2);
    if (!bossAirborne(b) && b._wasAir) addTrauma(num(dget('JUICE.shake.crashLanding', 0.6), 0.6) - 0.5);
    b._wasAir = bossAirborne(b);
    musicState();
  }

  /* ================================================================== BOSSES2 PA: the duel scenes (A2; data SCENES) */
  /* R.cut runs a short scene inside a duel: the rival caught up, his mount called at half health, a final boss's change. While it is set
   * step() does nothing but stepCut: no fight, no clock, no distance; the road and the runners keep running. A beat (cutAt) is something
   * that happens at a moment of the scene; those marked `show` are only seen or heard and a skip leaves them out, the others are done by
   * a skip too. Positions are set by c.move(t) and by c.place() at the end, so a skipped scene leaves the same game. */
  function SCN(k, d) { return dget('SCENES.' + k, d); }
  function scenesOn() { return SCN('enabled', true) !== false && S.scenes !== false; }
  function sceneName(id) { return upper((bossDef(id) || runnerDef(id) || {}).name || id); }
  function sceneText(kind, id) {
    const c = SCN('captions.' + kind, ''), B = bossDef(id) || EMPTY;
    const mount = upper(String(B.mountName || '').replace(/^the /i, 'the '));
    return fmt(typeof c === 'string' ? c : (c && c[id]) || '', { NAME: sceneName(id), MOUNT: mount });
  }
  /** low: it stands where the three buttons are in a fight, so it is gone when the scene ends (they come back then). */
  function sceneCaption(text, sec, low) {
    if (!text) return;
    if (low && R.cut) sec = Math.min(sec || 2, Math.max(0.3, R.cut.sec - R.cut.t - 0.02));
    compact(R.banners, q => q.kind !== 'caption'); banner(text, 'caption', sec || 2); const q = R.banners[R.banners.length - 1]; if (q && low) q.low = true;
  }
  function sceneEvent(on, o) { emit(Object.assign({ type: on ? 'scene_start' : 'scene_end' }, o)); }
  function startCut(kind, id, opts) {
    const b = R && R.boss, K = SCN(kind, null), d = R && R.duel;
    if (!b || b.defeated || !K || typeof K !== 'object' || R.prologue || R.cut || R.death || R.turning || R.ended || !scenesOn() || !duelEnabled() || !d || d.phase === 'off') return false;
    const r = R.runner, red = !!S.reducedMotion, full = num(K.sec, 2.6);
    const sec = red ? Math.min(full, num(K.reducedSec, num(SCN('reducedSec', 1.2), 1.2))) : full;
    const c = R.cut = { kind, id, bossId: b.id, runnerId: b.runnerId || b.id, t: 0, sec, full, skipAfter: Math.min(num(K.skipAfter, 0.4), 0.5 * sec), fired: {}, beats: [], data: {}, K,
      onEnd: (opts && opts.onEnd) || null, reduced: red, inv: r.invuln, anim: r.anim, animT: r.animT, animHold: r.animHold };
    // nothing hurts anyone: his shots turn to coins, warnings go, the player's own shots fade
    shotsToCoins(R.eshots.filter(p => p.boss || (p.owner && p.owner.isBoss)));
    R.eshots.length = 0; R.zones.length = 0; R.rings.length = 0; R.tgs.length = 0; R.delayed.length = 0;
    const fade = num(dget('HANDOFF.fadeOutSec', 0.3), 0.3);
    for (let i = 0; i < R.pshots.length; i++) R.pshots[i]._fade = fade;
    for (let i = 0; i < R.allies.length; i++) R.allies[i]._fade = fade;
    cleanupLoops();
    b.untargetable = true;
    if (r.invuln !== true) r.invuln = 99;
    r.vx = r.vy = 0; r.pushX = r.pushY = 0; r.dashing = r.surging = false; r.flashT = 0;
    if (R.jump.on) { const j = R.jump; j.on = false; j.z = 0; j.u = 0; j.fallT = 0; j.landT = R.t; }
    if (S.drag) S.rest = { id: S.drag.id, x: S.drag.x, y: S.drag.y, sens: S.drag.sens };   // the steering thumb goes on after the scene
    R.jump.buf = null; R.tapMove = null; R.aim = null; W.aim = null; S.drag = null; S.gest = null;
    d.dash.from = null; d.dash.until = Math.min(num(d.dash.until, 0), R.t); d.lunge = null; d.combo.pending = null; d.bossKnock = null; d.cueDm = null;
    // his half health often falls to the ultimate itself: its name band goes with the start of the scene (it would stand still through all of it)
    if (R.ultSeq) { const q = R.ultSeq; if (!q.fired && R.ability) R.ability.charge = 1; R.ultSeq = null; emit({ type: 'ult_seq', phase: 'end', runnerId: q.rid }); }
    clearButtons();
    r.anim = 'run'; r.animT = 0; r.animHold = null;
    if (b.broken > 0 || b._dmgSave !== undefined) endBreak(b);
    if (num(b.poiseMax, 0) > 0) b.poise = Math.max(num(b.poise, 0), 0.4 * b.poiseMax);
    b.opening = 0; b.grounded = 0; b.hitT = 0; b.duelMove = null; b.duelPose = 'idle'; b.attack = null; b.attackT = 0; b.telegraph = 0; b.vx = b.vy = 0; b.lowNow = null; b.veil01 = 0;
    b.form01 = kind === 'catchup' ? 1 : 0;
    (CUTS[kind] || CUTS.phase2)(c, b, r);
    sceneEvent(true, { kind, bossId: b.id, runnerId: c.runnerId, sec, skipAfter: c.skipAfter });
    if (c.move) c.move(0);
    fireBeats(c, 0, false);
    b.px = b.x; b.py = b.y;
    return true;
  }
  function cutAt(key, sec, fn, show) { const c = R.cut; if (c) c.beats.push({ key, sec, fn, show: !!show }); }
  function fireBeats(c, t, skipped) {
    for (let i = 0; i < c.beats.length; i++) {
      const q = c.beats[i];
      if (c.fired[q.key] || !(skipped || t >= q.sec - 1e-9)) continue;
      c.fired[q.key] = true;
      if (!(skipped && q.show)) safe('scene:' + c.kind + '.' + q.key, q.fn, null);
    }
  }
  function stepCut(dt) {
    const c = R.cut, b = R.boss, r = R.runner;
    if (!b || b.defeated) { endCut(true); return; }
    c.t += dt; R.cutClock += dt;
    const t = Math.min(c.full, c.t * c.full / c.sec);   // reduced motion: the same beats, closer together
    const sc = scrollSpeedNow();
    R.scroll = sc; R.scrollX += sc * dt;
    r.runPhase = (num(r.runPhase, 0) + strideHz(sc) * dt) % 1;
    r.px = r.x; r.py = r.y; r.animT += dt;
    syncWorld(0);
    sub('duelCam', updateDuelCam, dt);
    sub('footsteps', runnerFootsteps, dt);
    sub('banners', updateBanners, dt);
    b.px = b.x; b.py = b.y; b.vx = b.vy = 0;
    if (b.flashT > 0) b.flashT -= dt;
    fireBeats(c, t, false);
    if (c.move) safe('scene.move:' + c.kind, c.move, null, t);
    b.mvx = b.mvy = 0;
    sub('syncShades', syncShades, dt);
    sub('playerprojectiles', updatePlayerProjectiles, dt);
    sub('allies', updateAllies, dt);
    sub('pickups', updatePickups, dt);
    sub('effects', updateEffects, dt);
    sub('numbers', updateNumbers, dt);
    if (c.t >= c.sec - 1e-9) endCut(false);
  }
  /** The scene is over or was skipped: what it still had to do is done, everyone stands where it leaves them, and the fight goes on. */
  function endCut(skipped) {
    const c = R && R.cut, b = R && R.boss, r = R && R.runner, d = R && R.duel;
    if (!c) return;
    fireBeats(c, c.full, true);
    R.cut = null;
    if (skipped) compact(R.banners, q => q.kind !== 'caption');
    if (r.invuln === 99) r.invuln = Math.max(num(c.inv, 0), 0.8);
    if (R.ultSeq) { r.anim = c.anim; r.animT = c.animT; r.animHold = c.animHold; }
    clearButtons();
    if (d) { d.dash.cdUntil = 0; d.combo.recoverUntil = 0; }
    if (b && !b.defeated) {
      if (c.place) c.place();
      b.form01 = 1; b.untargetable = false; b.alt = 0; b.entryT = 0; b.attack = null; b.attackT = 0; b.telegraph = 0; b.duelPose = 'idle'; b.anim = null; b.flashT = 0;
      b.px = b.x; b.py = b.y; b.mvx = b.mvy = 0;
    }
    if (c.kind === 'mount' && G.ART && typeof G.ART.freeFoot === 'function') safe('ART.freeFoot', G.ART.freeFoot, G.ART, b && b.id);
    syncWorld(0);
    sceneEvent(false, { kind: c.kind, skipped: !!skipped });
    if (c.onEnd) safe('scene.end:' + c.kind, c.onEnd, null);
    if (R && !R.ended) musicState();
    takeUpAgain();
  }
  /** The scene the player sees now, for the HUD: a cut, the betrayal or a beaten rival joining. */
  function sceneHud() {
    const c = R.cut, d = R.death, tr = R.turning;
    if (c) return { kind: c.kind, runnerId: c.runnerId, t: c.t, sec: c.sec, pause: true };
    if (d && d.kind === 'boss' && d.phase === 'kill') return { kind: 'betray', runnerId: (bossDef(d.bossId) || EMPTY).runner || d.bossId, t: d.t, sec: d.K.dur };
    if (tr && !tr.final) return { kind: 'join', runnerId: tr.freed, t: tr.T, sec: winCfg('finishAt', 3.2) };
    return null;
  }
  function strideHz(sc) {
    const RA = dget('RUN_ANIM', EMPTY) || EMPTY, hz = Array.isArray(RA.strideHz) ? RA.strideHz : [2, 3.2];
    return clamp(num(RA.strideRef, 2.6) * Math.max(150, num(sc, 0)) / num(RA.speedRef, 200), num(hz[0], 2), num(hz[1], 3.2));
  }
  function endBreak(b) { breakEnd(b); if (num(b.poiseMax, 0) > 0) b.poise = Math.min(num(b.poise, 0), 0.4 * b.poiseMax); }
  function holdSpot(b) {
    let hx = R.runner.x + num(DU('range', 150), 150);
    try { if (G.DATA.duelHoldX) hx = G.DATA.duelHoldX(R.runner.x, V().w, b.id); } catch (err) { /* keep */ }
    return hx;
  }
  function sceneShake(v) { if (!S.reducedMotion) addTrauma(v); }
  function sceneDust(c, t, every, list) {
    const n = Math.floor(t / every);
    if (c.reduced || c.data.dustN === n) return;
    c.data.dustN = n;
    for (let i = 0; i < list.length; i++) addEffect('dust', list[i].x - 14, list[i].y + (n % 2 ? 7 : -7), { life: 0.4, r: 18, h: 4 });
  }
  /** What each kind of scene does. c.move(t) places him at a moment, c.place() at the end. */
  const CUTS = {
    /** A3: he runs ahead towards Olympus, back turned; you catch him up; he skids and turns to face you. */
    catchup(c, b, r) {
      const K = c.K, to = num(K.to, 230), turn = num(K.turnAt, 1.7), y = num(dget('CHARIOT.startY', 405), 405);
      const from = b.final ? Math.max(to, Math.min(num(K.from, 620), gateX() - r.x - 60)) : num(K.from, 620);   // a final boss stands before the shut gate, not behind it
      R.bossIntroB = null; R.bossIntroT = 99;   // he does not come riding in: he is already here
      c.data.turnAt = turn;
      c.move = t => {
        const u = clamp01(t / turn);
        b.x = r.x + (c.reduced ? to : lerp(from, to, 1 - (1 - u) * (1 - u)));
        b.y = y; b.facing = 1;
        if (t < turn) sceneDust(c, t, 0.24, [b, r]);
      };
      c.place = () => { b.x = r.x + to; b.y = y; b.facing = 1; const E0 = b.mem && b.mem.enter; if (E0) { E0.x0 = b.x; E0.y0 = b.y; E0.t = 0; } };
      cutAt('ahead', 0, () => { sceneCaption(sceneText(b.final ? 'guards' : 'catchup', b.id), 2.2, b.final); if (!c.reduced) zoomHold(1.08, turn + 0.4, b); }, true);
      cutAt('turn', turn, () => { sfx(bossVoice(b), panOpts(b.x, b.y)); addEffect('dust', b.x, b.y, { life: 0.5, r: 46, h: 6 }); sceneShake(0.15); }, true);
    },
    /** A6: the blow brings him to one knee, he calls his mount, it runs in under him and he leaps into the saddle. */
    mount(c, b, r) {
      const K = c.K, x0 = b.x, y0 = clamp(b.y, V().roadTop + 20, V().roadBottom - 20), back = Math.min(V().w - 60, x0 + 60);
      const callAt = num(K.callAt, 0.4), comeAt = num(K.comeAt, 0.8), sad = num(K.saddleAt, 1.6), roar = num(K.roarAt, 2);
      Object.assign(c.data, { comeAt, sad, from: 1500 });
      const voice = (bossDef(b.id) || EMPTY).mountVoice || 'boss_warn';
      cutBlow(c, b);
      c.move = t => {
        const hx = holdSpot(b);
        b.y = y0;
        b.x = c.reduced ? hx : t < roar ? lerp(x0, back, smooth(clamp01(t / 0.3))) : lerp(back, hx, smooth(clamp01((t - roar) / (c.full - roar))));
        b.form01 = clamp01((t - sad) / 0.3);
        b.duelPose = t < callAt - 0.05 ? 'broken' : t >= roar && t < roar + 0.45 ? 'windup' : 'idle';
        if (t >= comeAt && t < sad) sceneDust(c, t, 0.16, [{ x: b.x + mountGap(c, t) + 14, y: b.y }]);
      };
      c.place = () => { b.x = holdSpot(b); b.y = y0; };
      cutAt('text', c.reduced ? 0 : callAt, () => sceneCaption(sceneText('mount', b.id), 2.1, true), true);
      cutAt('call', callAt, () => sfx('mount_call', panOpts(b.x, b.y)), true);
      cutAt('come', comeAt, () => sfx(voice, panOpts(b.x + 200, b.y, { vol: 0.7 })), true);
      cutAt('near', sad, () => { if (G.ART && typeof G.ART.relockBucket === 'function') safe('ART.relockBucket', G.ART.relockBucket, G.ART, 'b:'); }, true);   // the mount has come close: draw it at the fight's size, not the size it had far up the road
      cutAt('saddle', sad + 0.28, () => { sfx('slam_land', panOpts(b.x, b.y)); sceneShake(0.4); addEffect('slam', b.x, b.y, { life: 0.5, r: 80, ground: true }); }, true);
      cutAt('roar', roar, () => { sfx(voice, panOpts(b.x, b.y)); addEffect('phase_change', b.x, b.y, { life: 0.6, r: 110, h: 70 }); if (!c.reduced) zoomHold(1.06, 0.6, b); }, true);
      void r;
    },
    /** A6: a rival with no mount to call: he strikes the ground with his weapon and roars. */
    enrage(c, b, r) {
      const K = c.K, x0 = b.x, y0 = b.y, hitAt = num(K.hitAt, 0.8), roar = num(K.roarAt, 1.2), back = Math.min(V().w - 60, x0 + 40);
      Object.assign(c.data, { hitAt, roar });
      cutBlow(c, b);
      c.move = t => {
        const hx = holdSpot(b);
        b.y = y0;
        b.x = c.reduced ? hx : t < roar + 0.4 ? lerp(x0, back, smooth(clamp01(t / 0.3))) : lerp(back, hx, smooth(clamp01((t - roar - 0.4) / Math.max(0.1, c.full - roar - 0.4))));
        b.form01 = clamp01((t - roar) / 0.3);
        b.duelPose = t < 0.45 ? 'broken' : t < hitAt ? 'windup' : t < hitAt + 0.2 ? 'active' : 'idle';
        b.attack = t >= 0.45 && t < hitAt + 0.2 ? killAttack(b) : null; b.telegraph = t < hitAt ? clamp01((t - 0.45) / (hitAt - 0.45)) : 0; b.attackT = t >= hitAt ? clamp01((t - hitAt) / 0.2) : 0;
      };
      c.place = () => { b.x = holdSpot(b); b.y = y0; };
      cutAt('strike', hitAt, () => { sfx('slam_land', panOpts(b.x, b.y)); sceneShake(0.35); addEffect('slam', b.x - 30, b.y, { life: 0.5, r: 70, ground: true }); }, true);
      cutAt('text', c.reduced ? 0 : 0.4, () => sceneCaption(sceneText('enrage', b.id), 1.8, true), true);   // from the moment he gathers himself: there is time to read it before the scene is over
      cutAt('roar', roar, () => { sfx((bossDef(b.id) || EMPTY).rageSound || 'atk_war_shout', panOpts(b.x, b.y)); addEffect('phase_change', b.x, b.y, { life: 0.6, r: 110, h: 70, color: '#FF8A3A' }); }, true);
      void r;
    },
    phase2(c, b, r) { finalScene(c, b); void r; },
    phase3(c, b, r) { finalScene(c, b); void r; },
  };
  /** How far up the road his mount still is while it runs in. */
  function mountGap(c, t) { const D0 = c.data; const u = clamp01((t - D0.comeAt) / Math.max(0.1, D0.sad - D0.comeAt)); return num(D0.from, 520) * Math.pow(1 - smooth(u), 2.1); }   // (ANIM: it comes out of the end of the road, solid, not out of the air)
  /** The blow that ends the phase: a freeze, a flash, the numbers of RESTYLE's phase change. */
  function cutBlow(c, b) {
    cutAt('blow', 0, () => {
      sfx('slam_land', panOpts(b.x, b.y));
      if (c.reduced) return;
      hitstopAdd(0.12, 'finisher');
      juice('phase', { x: b.x, y: b.y, alt: 60, skipHitstop: true });
      b.flashT = 0.25;
      addEffect('impact', b.x, b.y, { life: 0.4, r: 80, h: 60 });
    }, true);
  }
  const FINAL_SOUND = { ares: ['mount_war_hounds', 'shield_drop'], hades: ['mount_gate_hound', 'helm_vanish'], poseidon: ['mount_sea_steeds', 'sea_rise'], zeus: ['mount_sky_eagle', 'sky_black'] };
  /** A8: a final boss's change: the blow, his call, and at hitAt something new is on the road (art draws it from the kind and the time). */
  function finalScene(c, b) {
    const K = c.K, x0 = b.x, y0 = b.y, hit = num(K.hitAt, 1.4), three = c.kind === 'phase3', back = Math.min(V().w - 60, x0 + 40);
    const pose = SCN('poses.' + c.kind + '.' + b.id, null), snd = (FINAL_SOUND[b.id] || [])[three ? 1 : 0] || 'boss_warn';
    c.data.hitAt = hit;
    cutBlow(c, b);
    c.move = t => {
      const hx = holdSpot(b);
      b.y = y0;
      b.x = c.reduced ? hx : t < 1.9 ? lerp(x0, back, smooth(clamp01(t / 0.3))) : lerp(back, hx, smooth(clamp01((t - 1.9) / (c.full - 1.9))));
      b.form01 = clamp01((t - hit) / 0.3);
      b.duelPose = t < 0.4 ? 'broken' : 'idle';
      b.attack = pose && t >= 0.4 && t < 2.3 ? pose : null; b.entryT = clamp01((t - 0.4) / 1.6); b.attackT = b.entryT;
    };
    c.place = () => { b.x = holdSpot(b); b.y = y0; };
    cutAt('text', c.reduced ? 0 : 0.45, () => sceneCaption(sceneText(c.kind, b.id), 2.1, true), true);
    cutAt('call', 0.45, () => { sfx(three ? 'boss_warn' : 'mount_call', panOpts(b.x, b.y)); if (pose) addEffect(weaponDef(pose) ? 'phase_change' : pose, b.x, b.y, { life: weaponDef(pose) ? 0.6 : 1.6, r: 160, h: 200, hostile: true }); }, true);   // Ares's pose is called like a weapon (war_cry): its art is a horn's cone, not his roar
    cutAt('change', hit, () => { sfx(snd, panOpts(b.x, b.y)); sceneShake(0.4); if (!c.reduced) { flashSet(0.25, 0.3, '#FFFFFF'); zoomHold(1.06, 0.7, b); } addEffect('phase_change', b.x, b.y, { life: 0.6, r: 120, h: 80 }); }, true);
  }

  /* ================================================================== the duel (DUEL.md §3: R.duel, poise, dash, clash, combos) */
  function DU(path, d) { return dget('DUEL.' + path, d); }
  function duelEnabled() { return DU('enabled', false) === true; }
  function newDuel() {
    return {
      on: false, phase: 'off', t: 0, enterT: 0, camBlend: 0, landed: false, finT: -1,
      combo: { step: 0, nextAt: 0, chainUntil: 0, recoverUntil: 0, lastPressT: -9, freshPress: false, perfectCrit: false, pending: null, usedPressT: -9 },
      dash: { t: -9, until: 0, iUntil: 0, cdUntil: 0, dx: 0, dy: 0, from: null, perfectT: -1, trail: [] },
      lunge: null, knockLockUntil: 0, guardUntil: 0, lastPerfectDm: null, lastClashDm: null, cueDm: null, triedDm: null, swingDm: null, openSeen: 0,
      ultCast: -1, ultPoise: 0, specRef: null, specPoise: 0, otherT: 0, otherSum: 0,
      footPh: 0, bossFootPh: 0, bossFootAt: -9, bossKnock: null, autoClash: null, autoDash: null,
      stats: { dashes: 0, perfects: 0, clashes: 0, clashTries: 0, breaks: 0, comboFinals: 0, hitsTaken: 0, dmgTaken: 0, dmgFromMinions: 0 },
    };
  }
  /** Back to 'off' (endRun, setupLeg): everything reset; the camera eases back to the road framing. */
  function resetDuel() {
    if (!R) return;
    const keepBlend = R.duel ? num(R.duel.camBlend, 0) : 0;
    R.duel = newDuel();
    R.duel.camBlend = keepBlend;
    syncDuelWorld();
    lockBucket(false);
  }
  function syncDuelWorld() {
    if (!R) return;
    const d = R.duel || (R.duel = newDuel());
    const wd = W.duel || (W.duel = {});
    wd.on = !!d.on; wd.phase = d.phase; wd.range = num(DU('range', 150), 150);
    wd.runnerDashing = R.t < num(d.dash.until, 0);
    // fixer: the boss's idle lane offset (foes duelLaneY), wider on landscape screens where the boss is drawn small
    const lo = dget('DUEL.laneOffset', null);
    const por = !!(S.lay && S.lay.portrait);
    wd.laneOff = lo && typeof lo === 'object' ? num(por ? lo.portrait : lo.landscape, 0) : 0;
  }
  function lockBucket(on, Z) {
    const A = G.ART;
    if (!A || typeof A.lockBucket !== 'function') return;
    if (!!on === !!S.bucketLocked) return;
    S.bucketLocked = !!on;
    safe('ART.lockBucket', A.lockBucket, A, !!on, Z);
  }
  function duelOnNow() { return !!(R && R.duel && R.duel.on); }
  function duelFight() { return !!(R && R.duel && R.duel.on && R.duel.phase === 'fight'); }
  /** The boss of the duel (alive and fighting), or null. */
  function duelBoss() { const b = R && R.boss; return b && !b.defeated && duelOnNow() ? b : null; }
  /** The runner's combo table (RUNNERS[id].duel) with the ATTACK relic's finisherExtra merged into the last step. */
  function duelDef() {
    const def = runnerDef(R.runnerId);
    const dd = def && def.duel;
    if (!dd || !Array.isArray(dd.steps) || !dd.steps.length) return { style: 'melee', reach: 120, dmgMult: 1, poiseMult: 1, steps: [{ act: 'strike', weight: 1, poise: 8, gap: 0.3, anim: 'strike', step: 1 }, { act: 'strike', weight: 1.4, poise: 18, gap: 0.55, anim: 'strike', step: 4 }] };
    return dd;
  }
  function attackVariant() { const w = btnWeapon('attack'); return w && w.variant ? (w.variantDef || dget('VARIANTS.' + w.variant, null)) : null; }
  function stepExtra(dd, i) {
    const st = dd.steps[i] || EMPTY;
    let ex = st.extra || null;
    if (i === dd.steps.length - 1) { const v = attackVariant(); if (v && v.finisherExtra) ex = Object.assign({}, ex || {}, v.finisherExtra); }
    return ex;
  }
  /** wDps of the live ATTACK weapon from its w.stats (DUEL §3.6; weapons.js only read). */
  function weaponDps(w) {
    const st = (w && w.stats) || EMPTY;
    const C = DU('combo', EMPTY) || EMPTY;
    const n = Math.max(1, num(st.count, 1));
    if (!(num(st.damage, 0) > 0) && num(st.dps, 0) > 0) return num(st.dps, 0) * n;
    const cd = Math.max(num(C.wDpsMinCd, 0.25), num(st.cooldown, 0) || num(st.tick, 0) || num(C.wDpsDefaultCd, 0.5));
    return num(st.damage, 10) * n / cd;
  }
  /* ---- the stare-down hand-over and the entrance (§2.1, §3.1) */
  function duelIntro(b) {
    const d = R.duel || (R.duel = newDuel());
    R.duel = newDuel(); R.duel.camBlend = d.camBlend;
    R.duel.phase = 'intro';
    b.noContact = true;
    syncDuelWorld();
  }
  function duelEnter() {
    const d = R.duel, b = R.boss;
    if (!d || d.phase !== 'intro' || !b || b.defeated) return;
    d.phase = 'enter'; d.on = true; d.enterT = 0; d.t = 0; d.landed = false;
    b.noContact = true;
    R.dir.pending = null; R.incoming.length = 0;
    initPoise(b);
    hordeFlee(b, false);
    R.bossIntroT = 0;
    const r = R.runner;
    d.dash.cdUntil = 0;
    r.anim = 'run'; r.animT = 0;
    syncDuelWorld();
    musicState();
  }
  const FINAL_POISE = 2.4;
  function initPoise(b) {
    const leg = R.leg;
    let pm = 100;
    try { pm = G.DATA.poiseMax ? G.DATA.poiseMax(leg, num(b.breaks, 0)) : 100; } catch (err) { pm = 100; }
    // PLAYTEST3 C3: a final boss holds his guard longer (BOSSES[id].poiseMult when data.js gives one)
    if (b.final) pm *= num(dget('BOSSES.' + b.id + '.poiseMult', FINAL_POISE), FINAL_POISE);
    b.poiseMax = pm; b.poise = pm; b.poiseIdle = 0; b.broken = num(b.broken, 0); b.breaks = num(b.breaks, 0); b.hitT = 0;
    if (marchOn()) marchGuard(b);   // ROAD
  }
  /** The startTurning horde-flee: regular enemies leave (no drops); props too. */
  function hordeFlee(b, untarget) {
    const fs = num(dget('HANDOFF.fleeSpeed', 400), 400);
    const vw = V().w;
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e === b || e.dead || e.isBoss) continue;
      if (e.prop) { e.fleeing = true; e.noContact = true; continue; }
      e.fleeing = true; e.noContact = true; e.status = {}; e.noDrops = true;
      if (untarget !== false) e.untargetable = true;
      const left = e.x < R.runner.x || e.x < vw * 0.4;
      e.vx = left ? -fs : fs; e.vy = e.flying ? -fs * 0.3 : 0;
    }
  }

  /* ---- per step (after the boss): entrance, clamp, poise, break, knockback, clash window, cue, footsteps, tips */
  function updateDuel(dt) {
    const d = R.duel;
    if (!d) return;
    const b = R.boss, r = R.runner;
    if (!d.on || !b || b.defeated) { syncDuelWorld(); return; }
    d.t += dt;
    if (d.phase === 'enter') {
      d.enterT += dt;
      const E = DU('entrance', EMPTY) || EMPTY;
      if (!d.landed && d.enterT >= num(E.landAt, 0.6)) {
        d.landed = true;
        sfx('boss_intro_slam');
        addTrauma(num(E.trauma, 0.3));
        const z = E.zoom || [1.10, 0.8];
        zoomHold(num(z[0], 1.1), num(z[1], 0.8), b);
        addEffect('slam', b.x, b.y, { life: 0.5, r: 80, ground: true });
      }
      if (d.enterT >= num(DU('entranceSec', 0.8), 0.8)) {
        d.phase = 'fight';
        b.entering = false;
        // fixer: the boss is now at duel range; let every sprite family pick its fight bucket once (it was locked at
        // `enter`, while the boss was still far and small, and would otherwise stay blurry the whole fight)
        if (G.ART && typeof G.ART.relockBucket === 'function') safe('ART.relockBucket', G.ART.relockBucket, G.ART);
        duelTip('dash');
        // integrator: warm the duel frames again at the fight's own px bucket (the boss_warning warm used the road's)
        if (G.ART && typeof G.ART.warmRunner === 'function') safe('ART.warmRunner', G.ART.warmRunner, G.ART, R.runnerId, 'duel');
      }
    }
    // the boss never passes the runner (§3.2); the airborne Drakon is left alone
    const gap = num(DU('minGap', 70), 70);
    if (!bossAirborne(b) && b.x < r.x + gap) b.x = r.x + gap;
    // the combo-final knockback, eased over finalKnockSec (never while broken or airborne)
    const k = d.bossKnock;
    if (k) {
      // eased out from where the hit found the boss, then held a moment (the boss's own hold steering would
      // otherwise eat the push in the same frames), then the boss walks back in on its own
      if (k.x0 == null) k.x0 = b.x;
      k.t += dt;
      const u1 = clamp01(k.t / k.T), e1 = 1 - (1 - u1) * (1 - u1);
      if (!b.broken && !bossAirborne(b)) b.x = Math.max(b.x, Math.min(V().w - 20, k.x0 + k.dx * e1));
      if (k.t >= k.T + num(DU('combo.finalKnockHoldSec', 0.3), 0.3)) d.bossKnock = null;
    }
    if (b.hitT > 0) b.hitT = Math.max(0, b.hitT - dt);
    // poise regen and the break timer
    if (b.broken > 0) {
      b.broken = Math.max(0, b.broken - dt);
      if (b.broken <= 0) breakEnd(b);
    } else if (d.phase === 'fight') {
      b.poiseIdle = num(b.poiseIdle, 0) + dt;
      const P = DU('poise', EMPTY) || EMPTY;
      const cap = num(b.poiseCap, b.poiseMax);   // ROAD: a guard cracked by broken banners grows back only so far
      if (b.poiseIdle >= num(P.regenDelay, 2) && b.poise < cap) b.poise = Math.min(cap, b.poise + num(P.regen, 10) * dt);
    }
    duelMoveCues(b, dt);
    duelClashCheck(b);
    duelCombo(dt);
    duelFootsteps(dt);
    syncDuelWorld();
  }
  function breakEnd(b) {
    b.broken = 0;
    if (b._dmgSave !== undefined) { b.dmgTakenMult = b._dmgSave; b._dmgSave = undefined; }
    initPoise(b);
    b.duelPose = 'idle';
  }
  /** Sounds and cues from b.duelMove transitions: the swing, the opening "!", the clash ring and its tip. */
  function duelMoveCues(b, dt) {
    const d = R.duel, dm = b.duelMove;
    if (dm && dm !== d.swingDm && dm.state === 'active') {
      d.swingDm = dm;
      sfx('boss_swing', panOpts(b.x, b.y));
    }
    if (num(b.opening, 0) > 0 && !(d.openSeen > 0)) {
      addEffect('opening', b.x, b.y, { life: 0.5, follow: b, h: b.radius * 2.2 + 40 });
      sfx('opening', panOpts(b.x, b.y));
    }
    d.openSeen = num(b.opening, 0);
    const win = num(DU('clash.window', 0.25), 0.25);
    const r = R.runner;
    if (dm && dm.clashable && !R.prologue && dm.state === 'windup' && dm.T - dm.t <= win && d.cueDm !== dm && d.phase === 'fight') {
      d.cueDm = dm;
      d.cueUntil = R.t + Math.max(0.05, dm.T - dm.t);
      if (dist(r.x, r.y, b.x, b.y) - b.radius <= num(DU('clash.range', 230), 230) + 60) {
        addEffect('clash_cue', b.x - b.radius * 0.6, b.y, { life: 0.25, follow: b, r: 34, h: b.radius * 1.4 });
        sfx('clash_cue', panOpts(b.x, b.y));
        duelTip('clash');
      }
    }
  }
  function clashCueOn() {
    const d = R && R.duel, b = R && R.boss;
    if (!d || !d.on || !b || !b.duelMove || R.prologue) return false;
    const dm = b.duelMove;
    return !!(dm.clashable && dm.state === 'windup' && dm.T - dm.t <= num(DU('clash.window', 0.25), 0.25));
  }
  /** A fresh ATTACK press inside the last window s of a clashable windup (or earlyBuffer before it opens) clashes. */
  function duelClashCheck(b) {
    if (R.prologue) return;   // a clash would cancel the lesson's move
    const d = R.duel, dm = b.duelMove, r = R.runner, c = d.combo;
    if (d.phase !== 'fight' || !dm || !dm.clashable || dm.state !== 'windup' || b.broken > 0) return;
    const C = DU('clash', EMPTY) || EMPTY;
    const win = num(C.window, 0.25), left = dm.T - dm.t;
    const inRange = dist(r.x, r.y, b.x, b.y) - b.radius <= num(C.range, 230);
    // a try: any fresh press in the last window + 0.2 s of the windup, once per move
    if (inRange && d.triedDm !== dm && c.lastPressT > c.usedPressT && c.lastPressT >= R.t - Math.max(0, dm.t - Math.max(0, dm.T - win - 0.2))) { d.triedDm = dm; d.stats.clashTries++; }
    if (left > win || d.lastClashDm === dm || !inRange) return;
    const openAt = R.t - (dm.t - (dm.T - win));
    if (!(c.lastPressT > c.usedPressT) || c.lastPressT < openAt - num(C.earlyBuffer, 0.08)) return;
    if (R.t < d.knockLockUntil) return;
    c.usedPressT = c.lastPressT;
    doClash(b, dm);
  }
  function doClash(b, dm) {
    const d = R.duel, r = R.runner, C = DU('clash', EMPTY) || EMPTY;
    d.lastClashDm = dm;
    if (d.triedDm !== dm) { d.triedDm = dm; d.stats.clashTries++; }
    const impl = bossImpl(b);
    if (impl && impl.onClash) safe('boss.onClash:' + b.id, impl.onClash, impl, b, W);
    // drop the move's pending telegraphs and hits
    for (let i = 0; i < R.tgs.length; i++) { const tg = R.tgs[i]; if (tg.isBoss && !tg.done) tg.done = true; }
    runnerKnock({ x: -num(C.knockRunner, 90), y: 0 });
    d.bossKnock = { t: 0, T: 0.15, dx: num(C.knockBoss, 40) };
    d.guardUntil = R.t + num(C.guardSec, 0.2);
    r.anim = 'guard'; r.animT = 0; r.animHold = num(C.guardSec, 0.2);
    b.duelPose = 'clash';
    poiseHit(b, num(C.poise, 25), true);
    const mx = (r.x + b.x) / 2, my = (r.y + b.y) / 2;
    addEffect('clash_spark', mx, my, { life: 0.3, r: 46, h: 56 });
    juice('clash', { x: mx, y: my, alt: 50 });
    sfx('clash', panOpts(mx, my));
    duelBanner('clash');
    d.stats.clashes++; R.tally.clashes++;
    emit({ type: 'clash' });
    const c = d.combo;
    c.step = 0; c.nextAt = R.t + num(C.comboDelay, 0.12); c.chainUntil = R.t + 1; c.recoverUntil = 0;
    R.btn.attack.queued = R.t; R.btn.attack.expire = R.t + 0.3;
  }

  /* ---- poise, break, interrupt (§3.4, §3.5) */
  function armoredNow(b) { const dm = b && b.duelMove; return !!(dm && dm.armor && dm.state === 'active'); }
  /** Poise damage on the boss. raw: already the source's value; mods: opening × 1.5, armour × 0, airborne × airMult. */
  function poiseHit(b, raw, noMods) {
    if (!b || R.prologue || !(raw > 0) || !(b.poiseMax > 0) || b.broken > 0 || !duelFight()) return 0;
    const PH = DU('poiseHits', EMPTY) || EMPTY;
    let v = raw;
    if (!noMods) {
      if (num(b.opening, 0) > 0) v *= num(PH.openingMult, 1.5);
      if (armoredNow(b)) v *= num(PH.armorMult, 0);
    }
    if (bossAirborne(b)) v *= num(DU('poise.airMult', 0.8), 0.8);
    if (!(v > 0)) return 0;
    b.poise = b.steady ? Math.max(Math.min(1, b.poise), b.poise - v) : b.poise - v; b.poiseIdle = 0;   // RIVALS: steady (foes.js): the question of a world's own rival is asked to its end once in each half; his guard breaks at the first hit after it
    if (b.poise <= 0) duelBreak(b);
    return v;
  }
  function duelBreak(b) {
    const d = R.duel, Bk = DU('break', EMPTY) || EMPTY;
    const first = !(num(b.breaks, 0) > 0);
    b.poise = 0;
    b.broken = first ? num(Bk.firstSec, 3.5) : num(Bk.sec, 3);
    b.breaks = num(b.breaks, 0) + 1;
    if (b._dmgSave === undefined) b._dmgSave = b.dmgTakenMult;
    b.dmgTakenMult = (b._dmgSave != null ? num(b._dmgSave, 1) : 1) * num(Bk.dmgMult, 1.35);
    b.hitT = 0; d.bossKnock = null;
    const impl = bossImpl(b);
    if (impl && impl.onBreak) safe('boss.onBreak:' + b.id, impl.onBreak, impl, b, W);
    for (let i = 0; i < R.tgs.length; i++) { const tg = R.tgs[i]; if (tg.isBoss && !tg.done) tg.done = true; }
    b.duelPose = 'broken';
    juice('break', { x: b.x, y: b.y, alt: 60, noZoom: true });
    zoomHold(jv('zoom', 'break', 1.08), jv('zoom', 'breakSec', 0.5), b);
    addEffect('break_stars', b.x, b.y, { life: b.broken, follow: b, r: b.radius * 0.8, h: b.radius * 2 + 20 });
    addEffect('burst', b.x, b.y, { life: 0.5, r: 90, h: 60 });
    sfx('poise_break', panOpts(b.x, b.y));
    duelBanner('break');
    d.stats.breaks++; R.tally.breaks++;
    emit({ type: 'boss_break', bossId: b.id });
  }
  function duelInterrupt(b) {
    const dm = b.duelMove;
    if (!dm || R.prologue || !dm.interruptible || dm.state !== 'windup') return false;
    const impl = bossImpl(b);
    if (impl && impl.onInterrupt) safe('boss.onInterrupt:' + b.id, impl.onInterrupt, impl, b, W);
    for (let i = 0; i < R.tgs.length; i++) { const tg = R.tgs[i]; if (tg.isBoss && !tg.done) tg.done = true; }
    poiseHit(b, num(DU('interrupt.poise', 15), 15), true);
    juice('interrupt', { x: b.x, y: b.y, alt: 60 });
    addEffect('impact', b.x, b.y, { life: 0.3, r: 60, h: 60 });
    sfx('interrupt', panOpts(b.x, b.y));
    duelBanner('interrupt');
    return true;
  }
  /** dealDamage's duel part for a hit on the boss: poise by source kind, interrupts, the hit pose (§3.4, §3.10). */
  function duelOnBossHit(e, opts, info, isSpecial, wrld) {
    const d = R.duel;
    if (!duelFight() || e !== R.boss || e.broken > 0) return;
    const PH = DU('poiseHits', EMPTY) || EMPTY;
    const dot = !!(opts.dot || opts.type === 'poison' || opts.type === 'burn');
    const dd = duelDef();
    const p = opts.proj;
    if (opts.duelPoise != null) { poiseHit(e, num(opts.duelPoise, 0)); return; }
    if (p && p.combo != null && !wrld.isShade) {
      if (p.poiseDone) { otherPoise(e, PH); return; }
      p.poiseDone = true;
      const st = dd.steps[p.combo] || EMPTY;
      const v = attackVariant();
      poiseHit(e, num(st.poise, 0) * num(dd.poiseMult, 1) * (v ? num(v.poiseMult, 1) : 1));
      return;
    }
    if (isSpecial && !dot) {
      const sp = R.special;
      const S2 = PH.special || EMPTY;
      const spw = btnWeapon('special');
      const vm = spw && spw.variant ? num((spw.variantDef || dget('VARIANTS.' + spw.variant, EMPTY) || EMPTY).poiseMult, 1) : 1;
      if (d.specRef !== sp) { d.specRef = sp; d.specPoise = 0; poiseHit(e, num(S2.first, 25) * vm); duelInterrupt(e); return; }
      if (d.specPoise < num(S2.laterCap, 10)) { const v = Math.min(num(S2.later, 2), num(S2.laterCap, 10) - d.specPoise); d.specPoise += v; poiseHit(e, v * vm); }
      return;
    }
    if (info.ability && !info.weapon && !wrld.isShade && !dot) {
      const U = PH.ultimate || EMPTY;
      if (d.ultCast !== R.abilityUses) { d.ultCast = R.abilityUses; d.ultPoise = 0; poiseHit(e, num(U.first, 45)); duelInterrupt(e); return; }
      if (d.ultPoise < num(U.laterCap, 15)) { const v = Math.min(num(U.later, 3), num(U.laterCap, 15) - d.ultPoise); d.ultPoise += v; poiseHit(e, v); }
      return;
    }
    otherPoise(e, PH);
  }
  function otherPoise(e, PH) {
    const d = R.duel, O = PH.other || EMPTY;
    if (R.t - d.otherT >= 1) { d.otherT = R.t; d.otherSum = 0; }
    const v = Math.min(num(O.each, 0.4), num(O.perSec, 4) - d.otherSum);
    if (v > 0) { d.otherSum += v; poiseHit(e, v); }
  }

  /* ---- ATTACK combos (§3.6) */
  /** buttonDown('attack') in a duel: a fresh press (for the clash and the combo buffer). */
  function duelPress() {
    const c = R.duel && R.duel.combo;
    if (!c) return;
    c.lastPressT = R.t; c.freshPress = true;
    if (R.boss && R.duel.on) duelClashCheck(R.boss);
  }
  function knockLocked() { return R.t < num(R.duel && R.duel.knockLockUntil, 0); }
  /** The ATTACK weapon's step in a duel: weapons.js update only; the combo fires and strikes (no plain repeat). */
  function tickDuelAttack(w, dt, wrld, impl, key) {
    if (w.mem) w.mem.pending = false;
    if (impl && impl.update && !BROKEN[key + '.update']) safe(key + '.update', impl.update, impl, w, dt, wrld);
    if (w.mem) w.mem.pending = false;
    // the weapon's own timer is held while a strike step plays; it counts down otherwise (the fire steps ignore it)
    const c = R.duel.combo;
    if (!(c.pending && c.pending.act === 'strike') && w.timer > 0) w.timer = Math.max(0, w.timer - dt);
  }
  function comboWants() {
    const b = R.btn.attack;
    if (b.held || (b.queued >= 0 && R.t <= num(b.expire, -1))) return true;
    if (!autoFireOn()) return false;
    const dd = duelDef(), boss = R.boss, r = R.runner;
    if (dd.style !== 'melee') return true;
    return !!boss && dist(r.x, r.y, boss.x, boss.y) - boss.radius <= num(dd.reach, 120) + 60;
  }
  function duelCombo(dt) {
    const d = R.duel, c = d.combo, r = R.runner;
    // a lunge in progress (out-of-reach strike): move, then resolve
    if (d.lunge) {
      const L = d.lunge;
      L.t += dt;
      const u = clamp01(L.t / L.T);
      const nx = L.x0 + L.dx * u, ny = L.y0 + L.dy * u;
      r.x = nx; r.y = ny;
      clampRunnerToBox(r, false); duelSeparate();
      if (u >= 1) d.lunge = null;
    }
    if (c.pending && R.t >= c.pending.at) { const p = c.pending; c.pending = null; resolveStrike(p); }
    if (d.phase !== 'fight') return;
    if (R.t < c.recoverUntil || R.t < c.nextAt || knockLocked() || c.pending || R.runnerDead) return;
    if (!comboWants()) return;
    const dd = duelDef();
    const n = dd.steps.length;
    if (c.step >= n || R.t > c.chainUntil) c.step = 0;
    const i = c.step;
    const st = dd.steps[i];
    const w = btnWeapon('attack');
    if (!st || !w) return;
    const rs = r.stats;
    const cdc = DU('combo.cdClamp', [0.7, 1.2]) || [0.7, 1.2];
    const gap = num(st.gap, 0.3) * clamp(num(rs.cooldownMult, 1), num(cdc[0], 0.7), num(cdc[1], 1.2));
    c.nextAt = R.t + gap;
    c.chainUntil = R.t + gap + num(DU('combo.chainSec', 0.55), 0.55);
    c.step = i + 1;
    c.cur = i + 1;
    R.btn.attack.queued = -1;
    const last = i === n - 1;
    if (last) c.recoverUntil = R.t + gap + num(DU('combo.finalRecover', 0.45), 0.45);
    const crit = c.perfectCrit || (last && R.boss && R.boss.broken > 0) ? true : null;
    if (c.perfectCrit) c.perfectCrit = false;
    const swishPitch = (dget('JUICE.duelRows.combo.swishPitch', [1, 1.1, 1.2]) || [1])[Math.min(2, i)] || 1;
    if (st.act === 'fire') {
      const n0 = R.pshots.length;
      const ok = fireNow(w, 'attack', W);
      for (let k = n0; k < R.pshots.length; k++) { const p = R.pshots[k]; p.combo = i; p.poiseDone = false; }
      r.anim = st.anim || 'cast'; r.animT = 0; r.animHold = Math.min(0.4, gap); r.animStep = num(st.step, i + 1);
      if (!ok) sfx('combo_swish', { pitch: swishPitch, vol: 0.6 });
      R.fireLog.combo = (R.fireLog.combo || 0) + 1;
      return;
    }
    // strike: lunge first when out of reach
    const b = R.boss;
    const air = !!(b && bossAirborne(b));
    const L = DU('combo.leap', EMPTY) || EMPTY;
    const reach = air ? num(L.reach, 260) : num(st.reach, num(dd.reach, 120));
    const sw = { act: 'strike', i, last, gap, reach, crit, air, at: R.t, swishPitch, w };
    r.anim = air ? 'leap' : (st.anim || 'strike'); r.animT = 0; r.animHold = Math.max(0.2, Math.min(0.5, gap)); r.animStep = num(st.step, i + 1);
    if (air) r.leapT = { t0: R.t, T: Math.max(0.25, gap), alt: num(L.alt, 60) };
    sfx('combo_swish', Object.assign(panOpts(r.x, r.y), { pitch: swishPitch }));
    const lungeSec = num(DU('combo.lungeSec', 0.1), 0.1);
    if (b && !air) {
      const gapNow = dist(r.x, r.y, b.x, b.y) - b.radius;
      const want = Math.min(num(DU('combo.outOfReachLunge', 80), 80), Math.max(0, gapNow - reach + 5)) + num(st.lunge, 0);
      if (want > 1) {
        const dx = b.x - r.x, dy = b.y - r.y, dl = Math.hypot(dx, dy) || 1;
        d.lunge = { t: 0, T: lungeSec, x0: r.x, y0: r.y, dx: dx / dl * want, dy: dy / dl * want * 0.5 };
        c.pending = Object.assign(sw, { at: R.t + lungeSec });
        blowShow(sw, lungeSec);
        return;
      }
    }
    blowShow(sw, 0);
    resolveStrike(sw);
  }
  /** RIVALS (attacks): a hero whose file brings the picture of his own blow (FXKIT.BLOWS[runner] = {fx: a kind of UP_FX and WFX, w: the weapon his live arm moves like, last: the same for the last blow,
   *  h: how high on the boss it lands, skip: seconds of his arm's blow that are over when it lands, keep: false = what he throws leaves his hand, many: the blow before may still come home, ring: the colour of the ring on the road}) strikes with that; everybody else has the general arc (strikeFeedback). Picture only. */
  function ownBlow() { const B = R && RKIT('BLOWS')[R.runnerId]; return B && UP_FX[B.fx] ? B : null; }
  function blowShow(sw, lead) {
    const B = ownBlow(), r = R.runner, b = R.boss, was = r.blow; if (!B) return;
    if (was && !B.many && was.age > 0) was.life = Math.min(was.life, was.age);
    r.blow = sw.own = addEffect(B.fx, b ? b.x - b.radius * 0.5 : r.x + sw.reach, b ? b.y : r.y, { life: lead + (sw.last ? 0.46 : 0.34), h: num(B.h, 80), bI: sw.i, bLast: !!sw.last, bLead: lead, bReach: sw.reach, bW: sw.w && sw.w.id, bHit: 0 });
  }
  /** How high a leap at a flyer has carried him. */
  function leapUp() { const r = R.runner, L = r && r.anim === 'leap' && r.leapT; return L ? num(L.alt, 60) * Math.sin(Math.PI * clamp01((num(R.tSim, R.t) - L.t0) / L.T)) : 0; }
  /** A strike step lands: the boss if in reach, plus up to maxTargets regular enemies in reach and arc (§3.6). */
  function resolveStrike(sw) {
    const d = R.duel, r = R.runner, b = R.boss;
    const dd = duelDef();
    const st = dd.steps[sw.i] || EMPTY;
    const w = btnWeapon('attack') || sw.w;
    if (!w || R.turning) return;
    const L = DU('combo.leap', EMPTY) || EMPTY;
    let dmg = weaponDps(w) * num(st.gap, 0.3) * num(st.weight, 1) * num(DU('combo.strikeDpsMult', 1.25), 1.25) * num(dd.dmgMult, 1);
    let poise = num(st.poise, 0) * num(dd.poiseMult, 1);
    const v = attackVariant();
    if (v) poise *= num(v.poiseMult, 1);
    if (sw.air) { dmg *= num(L.dmgMult, 0.6); poise *= num(L.poiseMult, 0.5); }
    const ex = stepExtra(dd, sw.i) || EMPTY;
    let hitBoss = false;
    const arc = num(st.arc, 120) * Math.PI / 180;
    if (b && !b.defeated && targetable(b) && dist(r.x, r.y, b.x, b.y) - b.radius <= sw.reach) {
      hitBoss = true;
      const armored = armoredNow(b) || num(b.guard01, 0) > 0;   // his blow rings off the shield: no knock, no big flash
      const before = b.hp;
      dealDamage(b, dmg, { source: w.id, viaStrike: true, layer: 'both', crit: sw.crit, duelPoise: poise, hitX: b.x - b.radius * 0.5, hitY: b.y, dirX: 1, noSfx: true, noEffect: true });
      const dealt = before - b.hp;
      if (!b.defeated) strikeFeedback(b, sw, armored, dealt);
      if (!b.defeated && ex.knockBoss && !armored && !(b.broken > 0) && !bossAirborne(b)) d.bossKnock = { t: 0, T: num(DU('combo.finalKnockSec', 0.12), 0.12), dx: num(ex.knockBoss, 0) };
      if (!b.defeated && ex.slow && !(num(b.guard01, 0) > 0)) applyStatus(b, { slow: { mult: num(ex.slow.mult, 0.2), sec: num(ex.slow.sec, 1) } }, w.id, r.stats, W);
      if (!b.defeated && ex.burn && !(num(b.guard01, 0) > 0)) applyStatus(b, { burn: { dps: num(ex.burn.dps, 0.15) * dmg, sec: num(ex.burn.sec, 2) } }, w.id, r.stats, W);
    }
    // regular enemies in reach and arc toward +x
    let n = 0;
    const mx = num(DU('combo.maxTargets', 3), 3);
    for (let i = 0; i < R.enemies.length && n < mx; i++) {
      const e = R.enemies[i];
      if (e === b || e.isBoss || e.dead || !targetable(e) || e.fleeing) continue;
      const dx = e.x - r.x, dy = e.y - r.y, dl = Math.hypot(dx, dy);
      if (dl - num(e.radius, 16) > sw.reach) continue;
      if (arc < TAU - 1e-3 && Math.abs(Math.atan2(dy, dx)) > arc / 2) continue;
      n++;
      dealDamage(e, dmg, { source: w.id, viaStrike: true, layer: 'both', crit: sw.crit, knock: { x: 120, y: 0 }, hitX: e.x, hitY: e.y, dirX: 1 });
    }
    if (ex.shockR) {
      const cx = hitBoss ? b.x - b.radius * 0.4 : r.x + sw.reach * 0.6, cy = hitBoss ? b.y : r.y;
      addEffect('combo_ring', cx, cy, { life: 0.5, r: num(ex.shockR, 90), ground: true, color: (ownBlow() || EMPTY).ring });
      for (let i = 0; i < R.enemies.length; i++) {
        const e = R.enemies[i];
        if (e === b || e.isBoss || e.dead || !targetable(e)) continue;
        if (dist(e.x, e.y, cx, cy) <= num(ex.shockR, 90) + num(e.radius, 16)) dealDamage(e, dmg * num(ex.shockDmg, 0.4), { source: w.id, viaStrike: true, layer: 'both', noSfx: true });
      }
    }
    if (ex.backstep) { r.pushX -= num(ex.backstep, 80) * 8; }
    if (!hitBoss && !n) sfx('combo_swish', { pitch: sw.swishPitch * 0.9, vol: 0.5 });
    if (sw.last && hitBoss) d.stats.comboFinals++;
  }
  /** Juice per combo hit on the boss (JUICE combo / comboFinal rows; the hit pose and the 30 u knockback). */
  function strikeFeedback(b, sw, armored, dealt) {
    const d = R.duel, r = R.runner;
    const hx = b.x - b.radius * 0.5, hy = b.y;
    const ang = -0.3 + (sw.i % 2 ? 0.6 : 0);
    const hpSec = num(DU('hitPose.sec', 0.16), 0.16);
    const own = sw.own; if (own) own.s.bHit = armored ? 2 : 1;   // RIVALS: his own weapon and its own mark, not the general arc
    if (armored) {
      b.flashT = 0.08;
      sfx('armor_clank', panOpts(b.x, b.y));
    }
    if (sw.last) {
      hitstopAdd(jv('hitstop', 'comboFinal', 0.09), 'comboFinal');
      addTrauma(jv('trauma', 'comboFinal', 0.3));
      const f = focusOf(b.x, b.y, 60);
      zoomPunch(jv('zoom', 'comboFinal', 1.04) - 1, f[0], f[1]);
      if (!own) {
        addEffect('impact', hx, hy, { life: 0.3, r: 60, h: 50 });
        addEffect('slash_arc', hx, hy, { life: 0.18, angle: ang, r: 70, dir: 1, big: true, h: 50 });
        addEffect('hit_spark', hx, hy, { life: 0.15, angle: 0, h: 50 });
        addEffect('hit_spark', hx, hy, { life: 0.15, angle: 0.6, h: 40 });
      }
      sfx('combo_final', panOpts(b.x, b.y));
      if (!armored) {
        b.hitT = hpSec;
        if (!(b.broken > 0) && !bossAirborne(b)) d.bossKnock = { t: 0, T: num(DU('combo.finalKnockSec', 0.12), 0.12), dx: num(DU('combo.finalKnockBoss', 30), 30) };
      }
    } else {
      const steps = dget('JUICE.hitstop.comboSteps', [0.035, 0.045, 0.05]) || [];
      const st = duelDef().steps[sw.i] || EMPTY;
      hitstopAdd(num(st.hitstop, num(steps[Math.min(steps.length - 1, sw.i)], 0.035)), 'combo');
      regularTrauma(jv('trauma', 'combo', 0.05));
      b.flashT = Math.max(num(b.flashT, 0), num(dget('JUICE.duelRows.combo.bossFlash', 0.08), 0.08));
      if (!own) {
        addEffect('slash_arc', hx, hy, { life: 0.18, angle: ang, r: 50, dir: sw.i % 2 ? -1 : 1, h: 50 });
        addEffect('hit_spark', hx, hy, { life: 0.15, angle: 0, h: 50 });
      }
      sfx('hit_boss', panOpts(b.x, b.y));
      if (sw.i === 2 && !armored) b.hitT = hpSec;
    }
    void r; void dealt;
  }

  /* ---- dash (§3.5): G.Game.dash(dx, dy) in screen terms; 0, 0 = the safe direction */
  function dashReady() { return !!(R && R.duel && R.t >= R.duel.dash.cdUntil); }
  /** The one door for every directed dash input. PLAYTEST2 item 13: nothing dashes forward. Within JUMP.sector (35°) of straight
   *  up it jumps; any other upward flick loses its forward part and dashes straight to that side. */
  function screenDash(sx, sy) {
    sx = clamp(num(sx, 0), -1, 1); sy = clamp(num(sy, 0), -1, 1);
    if (!sx && !sy) { const s = duelSafeDir(); return doDash(s.dx, s.dy); }
    if (sy < 0) {
      const l = Math.hypot(sx, sy);
      if (Math.abs(sx) / l < Math.sin(num(dget('JUMP.sector', 35), 35) * DEG)) return jump();
      sy = 0;
    }
    // screen-right = +y lateral, screen-down = -x back
    return doDash(-sy, sx);
  }
  /* ---- the jump (PLAYTEST2 item 13). R.jump = {on, t0, z, cdUntil, buf, landT, ...}; hit tests ask airClears(), never the drawing */
  const LOW = Object.freeze({ low: true });
  function JC(k, d) { return num(dget('JUMP.' + k, d), d); }
  function newJump() { return { on: false, t0: -9, z: 0, u: 0, cdUntil: 0, fallT: 0, fallZ: 0, landT: -9, buf: null, n: 0, lands: 0, cleared: 0, keys: null }; }
  function groundedNow() { return !(R && R.jump && R.jump.on); }
  function jumpReady() { const j = R && R.jump; return !!(j && !j.on && R.t >= j.cdUntil - 1e-6 && R.t >= R.duel.dash.t + JC('afterDash', 0.6) - 1e-6); }
  /** G.Game.jump(): lifts off now. Refused in a modal, the Turning, death, or while held; too early after a jump or a dash it is
   *  kept for JUMP.bufferSec and then done. */
  function jump() {
    if (!R || R.ended || R.modal || busySeq() || R.runnerDead) return false;
    const r = R.runner, j = R.jump;
    if (r.status.stun || r.status.root || r.status.bind || r.status.petrify || R.ultSeq) return false;
    if (!proGate('jump', null)) return false;
    if (!jumpReady()) { j.buf = { kind: 'jump', t: R.t }; return false; }
    j.on = true; j.t0 = R.t; j.z = 0; j.u = 0; j.fallT = 0; j.cdUntil = R.t + JC('cd', 0.95); j.buf = null; j.n++; j.keys = null;
    if (S.gest || S.keys.KeyI || !R.autopilot) S.jumpLearnt = true;
    R.tapMove = null;
    if (r.anim === 'run' || r.anim === 'hurt' || r.anim === 'dash') { r.anim = 'jump'; r.animT = 0; r.animHold = JC('airSec', 0.5); }
    addEffect('jump_dust', r.x, r.y, { life: 0.3, r: 30, ground: true });
    sfx('jump', panOpts(r.x, r.y));
    markManualIfInput();
    R.tally.jumps++;
    emit({ type: 'jump', x: r.x, y: r.y });
    return true;
  }
  function markManualIfInput() { if (S.gest || S.drag) markManual(); }
  /** An ultimate, a heavy knock or the end of the fight brings the runner down in 0.12 s. */
  function jumpFall() {
    const j = R && R.jump;
    if (!j || !j.on || j.fallT > 0) return;
    j.fallT = 0.12; j.fallZ = j.z;
  }
  function jumpLand() {
    const j = R.jump, r = R.runner;
    j.on = false; j.z = 0; j.u = 0; j.fallT = 0; j.landT = R.t; j.lands++;
    if (r.anim === 'jump') { r.anim = 'land'; r.animT = 0; r.animHold = JC('landSec', 0.12); }
    addEffect('land_dust', r.x, r.y, { life: 0.35, r: 34, ground: true });
    sfx('land', panOpts(r.x, r.y));
    emit({ type: 'land', x: r.x, y: r.y });
  }
  function updateJump(dt) {
    const j = R.jump;
    if (!j) return;
    if (j.on) {
      if (j.fallT > 0) {
        j.fallT -= dt;
        j.z = j.fallZ * clamp01(j.fallT / 0.12);
        if (j.fallT <= 1e-6) jumpLand();
        return;
      }
      const u = (R.t - j.t0) / Math.max(0.05, JC('airSec', 0.5));
      if (u >= 1 - 1e-6) { jumpLand(); return; }
      j.u = u; j.z = 4 * JC('height', 58) * u * (1 - u);
      return;
    }
    const q = j.buf;
    if (!q) return;
    if (R.t - q.t > JC('bufferSec', 0.2) + 1e-6) { j.buf = null; return; }
    if (q.kind === 'jump') { if (jumpReady()) { j.buf = null; jump(); } } else if (dashReady() && dashGrounded()) { j.buf = null; doDash(q.wx, q.wy); }
  }
  function dashGrounded() { const j = R.jump; return !j || (!j.on && R.t - j.landT >= JC('dashAfterLand', 0.1) - 1e-6); }
  /** Does the jump clear this now? Only things marked low, only between clearFrom and clearTo after take-off. The one place that
   *  decides. Clearing a boss's low attack after a take-off at most perfectSec ago is a perfect dodge. */
  function airClears(o, source) {
    const j = R && R.jump;
    if (!j || !j.on || j.fallT > 0 || !o || !o.low || o.dot === 'burn') return false;
    const t = R.t - j.t0;
    if (t < JC('clearFrom', 0.04) - 1e-6 || t > JC('clearTo', 0.46) + 1e-6) return false;
    const key = o.instance != null ? String(o.instance) : source != null ? String(source) : null;
    if (key != null) {
      const K = j.keys || (j.keys = {});
      if (!K[key]) {
        K[key] = true; j.cleared++;
        const boss = isBossHit(source, o);
        if (boss) R.jumpClears = num(R.jumpClears, 0) + 1;
        addEffect('jump_clear', R.runner.x, R.runner.y, { life: 0.3, r: 30, ground: true });
        if (boss && t <= JC('perfectSec', 0.25) + 1e-6) tryPerfect(source, o, true);
      }
    }
    return true;
  }
  function doDash(wx, wy) {
    if (!R || R.ended || R.modal || busySeq() || R.runnerDead) return false;
    const d = R.duel, r = R.runner, D = DU('dash', EMPTY) || EMPTY;
    if (wx > 0) wx = 0;   // PLAYTEST2 item 13: no dash ever carries the runner forward
    if (!proGate('dash', { x: wx, y: wy })) return false;
    // no dash in the air or within dashAfterLand of landing: the swipe is kept for bufferSec
    if (!dashGrounded()) { R.jump.buf = { kind: 'dash', wx, wy, t: R.t }; return false; }
    if (R.t < d.dash.cdUntil) return false;
    if (r.status.stun || r.status.root || r.status.bind || r.status.petrify) return false;
    let l = Math.hypot(wx, wy);
    if (!(l > 1e-6)) { wx = -1; wy = 0; l = 1; }
    wx /= l; wy /= l;
    const ds = d.dash;
    ds.t = R.t; ds.until = R.t + num(D.dur, 0.2); ds.iUntil = R.t + num(D.iframes, 0.25); ds.cdUntil = R.t + num(D.cd, 0.7);
    ds.dx = wx * num(D.dist, 150); ds.dy = wy * num(D.dist, 150); ds.from = { x: r.x, y: r.y }; ds.trail = [];
    clothDash(ds);   // ROAD
    ds.want = Math.abs(ds.dy); ds.got = 0; ds.y0 = r.y;   // BOSSES2 PC, item 9: how far aside it should go, and how far it went
    if (r.invuln !== true) r.invuln = Math.max(num(r.invuln, 0), num(D.iframes, 0.25));
    d.combo.recoverUntil = 0;
    d.lunge = null;
    if (d.combo.pending) d.combo.pending = null;
    r.anim = 'dash'; r.animT = 0; r.animHold = num(D.dur, 0.2) + 0.05;
    r.dashDir = Math.abs(wy) >= Math.abs(wx) * 0.5 ? (wy >= 0 ? 1 : -1) : 0;
    addEffect('dash_trail', r.x, r.y, { life: 0.35, angle: Math.atan2(wy, wx), r: 40 });
    sfx('dash', panOpts(r.x, r.y));
    d.stats.dashes++;
    R.tapMove = null;
    if (S.drag) { S.drag.rx = r.x + ds.dx; S.drag.ry = r.y + ds.dy; S.drag.tx = S.drag.rx; S.drag.ty = S.drag.ry; }
    return true;
  }
  /** The dash's motion inside updateRunner: eased out over dur, clamped to the box. Returns true while it moves. */
  function dashMove() {
    const d = R.duel, ds = d && d.dash, r = R.runner;
    if (!ds || !ds.from || R.t > ds.until + 1e-6) return false;
    const T = Math.max(0.01, ds.until - ds.t);
    const u = clamp01((R.t - ds.t) / T);
    const e = 1 - (1 - u) * (1 - u);
    const ox = r.x, oy = r.y;
    r.x = ds.from.x + ds.dx * e; r.y = ds.from.y + ds.dy * e;
    clampRunnerToBox(r, false);
    // a clamped axis stops there (the next frames start from the clamped point)
    if (r.x !== ds.from.x + ds.dx * e) { ds.from.x = r.x - ds.dx * e; }
    if (r.y !== ds.from.y + ds.dy * e) { ds.from.y = r.y - ds.dy * e; }
    ds.got = Math.max(num(ds.got, 0), Math.abs(r.y - num(ds.y0, r.y)));   // BOSSES2 PC
    const tr = ds.trail;
    if (!tr.length || R.t - tr[tr.length - 1].t >= 0.05) { tr.push({ x: ox, y: oy, t: R.t }); if (tr.length > 3) tr.shift(); }
    if (u >= 1) ds.from = null;
    r.vx = 0; r.vy = 0;
    return true;
  }
  /** Runner–boss separation in a duel: lanes overlapping and too close, the runner stops at b.x − minGap (§3.2). */
  function duelSeparate() {
    const b = R.boss, r = R.runner;
    if (!b || b.defeated || !duelOnNow() || bossAirborne(b)) return;
    const gap = num(DU('minGap', 70), 70);
    if (Math.abs(r.y - b.y) < b.radius + r.radius && r.x > b.x - gap) r.x = b.x - gap;
  }

  /* ---- perfect dodge (§3.5) */
  function isBossHit(source, opts) {
    if (opts && (opts.duel || opts.boss)) return true;
    const b = R.boss;
    if (!b) return false;
    return !!(source === b.id || bossAttackId(source) || (opts && opts.instance != null && String(opts.instance).charAt(0) === 'b'));
  }
  function tryPerfect(source, opts, jumped) {
    const d = R.duel, b = R.boss, r = R.runner;
    if (R.prologue) return false;   // no slow motion or banner over the lesson
    if (!d || !d.on || d.phase !== 'fight' || !b || (!jumped && (R.t > d.dash.iUntil || d.dash.t < 0))) return false;
    if (!isBossHit(source, opts)) return false;
    const key = b.duelMove || (opts && opts.instance) || source;
    if (d.lastPerfectDm === key) return false;
    d.lastPerfectDm = key;
    d.dash.perfectT = R.t;
    d.combo.perfectCrit = true;
    d.stats.perfects++;
    poiseHit(b, num(DU('perfect.poise', 12), 12), true);
    slowSet(num(dget('JUICE.slow.perfectDodge.mult', 0.4), 0.4), num(dget('JUICE.slow.perfectDodge.sec', 0.35), 0.35));
    const f = focusOf(r.x, r.y, 40);
    zoomPunch(jv('zoom', 'perfectDodge', 1.05) - 1, f[0], f[1]);
    addEffect('perfect', r.x, r.y, { life: 0.4, r: 50, h: 40 });
    sfx('perfect_dodge', panOpts(r.x, r.y));
    duelBanner('perfect');
    R.tally.dodges++;
    emit({ type: 'perfect_dodge' });
    return true;
  }

  /* ---- footsteps (§3.10): the runner on run-cycle frames 1 and 5, the boss mount's foot-plants at pitch 0.6 */
  function duelFootsteps(dt) {
    const d = R.duel, b = R.boss;
    if (DU('footsteps', true) === false || !b || b.defeated || bossAirborne(b) || b.broken > 0) return;
    const F = DU('footstep', EMPTY) || EMPTY;
    const sp = Math.max(num(R.scroll, 0), Math.abs(num(b.mvx, 0)));
    if (sp < num(F.minSpeed, 150)) return;
    const hz = clamp(2.4 * sp / 200, 1.8, 3.2) * 0.8;
    const p0 = d.bossFootPh;
    d.bossFootPh = (p0 + dt * hz * 8) % 8;
    const crossed = f => (p0 < f && d.bossFootPh >= f) || (d.bossFootPh < p0 && (f > p0 || f <= d.bossFootPh));
    const frames = F.frames || [1, 5];
    for (let i = 0; i < frames.length; i++) {
      if (!crossed(frames[i])) continue;
      if (R.t - d.bossFootAt < num(F.bossGap, 0.25)) continue;
      d.bossFootAt = R.t;
      sfx('footstep', panOpts(b.x, b.y, { pitch: num(F.bossPitch, 0.6), vol: num(F.bossVol, 0.18) }));
    }
  }
  function runnerFootsteps(dt) {
    if (!R || R.turning || R.runnerDead || DU('footsteps', true) === false) return;
    const d = R.duel;
    const F = DU('footstep', EMPTY) || EMPTY;
    const sp = num(R.scroll, 0);
    if (sp < num(F.minSpeed, 150) || (R.runner.anim !== 'run' && R.runner.anim !== 'strike')) return;
    const hz = clamp(2.4 * sp / 200, 1.8, 3.2);
    const p0 = d.footPh;
    d.footPh = (p0 + dt * hz * 8) % 8;
    const frames = F.frames || [1, 5];
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if ((p0 < f && d.footPh >= f) || (d.footPh < p0 && (f > p0 || f <= d.footPh))) sfx('footstep', { pitch: num(F.runnerPitch, 1), vol: 0.5 });
    }
  }

  /** R.duelCam for cam.js (§3.3): the blend eases to 1 while the duel is on, back to 0 after; the finisher eases out
   *  over Turning time finisherCamEase [1.0, 1.8] s. */
  function updateDuelCam(dt) {
    const d = R.duel;
    if (!d) return;
    const tr = R.turning;
    const b = tr ? tr.b : R.boss;
    if (tr && d.phase === 'finisher') {
      const E = DU('finisherCamEase', [1.0, 1.8]) || [1.0, 1.8];
      const a = num(E[0], 1), z = Math.max(a + 0.05, num(E[1], 1.8));
      d.camBlend = Math.min(d.camBlend, 1 - smooth(clamp01((tr.T - a) / (z - a))));
    } else {
      const rate = num((camCfg('duel', EMPTY) || EMPTY).blendRate, 3);
      const dk = R.death && (R.death.phase === 'kill' || R.death.phase === 'defeat');   // the kill keeps the duel's framing
      const tgt = (d.on || dk || R.cut || (R.prologue && R.prologue.scene === 'strike')) && b && !b.defeated ? 1 : 0;
      d.camBlend += (tgt - d.camBlend) * (1 - Math.exp(-rate * dt));
      if (Math.abs(d.camBlend - tgt) < 1e-3) d.camBlend = tgt;
    }
    // BOSSES2 A3: far up the road in the catch-up he does not pull the camera off the runner
    R.duelCam = d.camBlend > 0 && b ? { blend: d.camBlend, bx: R.cut && R.cut.kind === 'catchup' ? Math.min(b.x, R.runner.x + num(R.cut.K.to, 230)) : b.x, by: tr && tr.rival && tr.rival.y1 != null ? tr.rival.y1 : b.y } : null;   // a beaten rival: the picture is of the two beside each other, not of the mount that leaves
  }

  /** HudState.duel (§8.3). */
  function duelHud() {
    const d = R && R.duel;
    if (!d) return { on: false, phase: 'off', comboStep: 0, dashReady: true, clashCue: false };
    return { on: !!d.on, phase: d.phase, comboStep: R.t <= d.combo.chainUntil ? num(d.combo.cur, 0) : 0, dashReady: R.t >= d.dash.cdUntil, clashCue: clashCueOn() };
  }

  /* ---- tips and banners (§3.11) */
  function finePointer() { try { return !!(HAS_DOM && window.matchMedia && window.matchMedia('(pointer: fine)').matches && !S.phone); } catch (err) { return false; } }
  /** A boss's next warning asks for the other answer: the JUMP line goes at a red one, the DASH line at a blue one. */
  function duelTipOver(low) {
    const d = R.duel, was = low ? 'dash' : 'jump';
    if (!d || d.tipUp !== was) return;
    d.tipUp = null;
    emit({ type: 'duel_tip_off', tip: was });
  }
  function duelTip(which) {
    if (R.prologue) return;   // the prologue has its own cards
    const d = R.duel;
    const sv = getSave();
    if (which === 'cloth') { emit({ type: 'duel_tip', tip: 'cloth', text: dget('MARCH.text.cracked', 'Rival\'s guard cracked') }); return; }   // ROAD: once ever, when he breaks his first banner (the UI writes save.tips.cloth)
    if (which === 'jump' || which === 'jumpRoad') {
      // PLAYTEST2 I13.7: from a boss's first low attack until the first jump, at most three times (save.tips.jump, the UI writes it)
      if (!d || R.jump.n > 0 || num(R.jumpsDone, 0) > 0 || num(S.jumpTips, 0) >= 3 || S.jumpLearnt || (sv && sv.tips && sv.tips.jump) || R.t - num(R.jumpTipT, -99) < 4) return;
      R.jumpTipT = R.t; S.jumpTips = num(S.jumpTips, 0) + 1;
      const J = DU('tips', EMPTY) || EMPTY;
      if (which === 'jumpRoad') { emit({ type: 'duel_tip', tip: 'jump', road: true, text: finePointer() ? 'Press I to JUMP' : 'Swipe up to JUMP' }); return; }
      d.tipUp = 'jump';
      emit({ type: 'duel_tip', tip: 'jump', text: finePointer() ? J.jumpKeys || 'Press I to JUMP the blue wave!' : J.jump || 'Swipe up to JUMP the blue wave!' });
      return;
    }
    if (!d || S.duelTipsDone) return;
    if (sv && sv.seenDuelTip) { S.duelTipsDone = true; return; }
    const T = DU('tips', EMPTY) || EMPTY;
    if (which === 'dash') {
      if (d.tipDash) return;
      d.tipDash = true; d.tipUp = 'dash';
      emit({ type: 'duel_tip', tip: 'dash', text: finePointer() ? T.dashKeys || 'Shift to DASH out of the red!' : T.dash || 'Swipe to DASH out of the red!' });
      return;
    }
    if (which === 'clash' && d.tipDash && !d.tipClash) {
      d.tipClash = true;
      S.duelTipsDone = true;
      emit({ type: 'duel_tip', tip: 'clash', text: T.clash || 'Tap ATTACK on the GOLD RING to CLASH!' });
    }
  }
  function duelBanner(key) {
    if (!R || R.prologue) return;
    const B = DU('banners.' + key, null) || { text: key.toUpperCase() + '!', sec: 0.7, color: '#FFD23F' };
    R.banners.push({ text: String(B.text), kind: 'duel', t: 0, life: num(B.sec, 0.7), color: B.color || '#FFD23F' });
    if (R.banners.length > 5) R.banners.shift();
  }

  /* ---- world queries for the autopilot and the balance bot (§3.12) */
  function bossTgsAt(x, y, pad, noLow) {
    let best = null;
    for (let i = 0; i < R.tgs.length; i++) {
      const tg = R.tgs[i];
      if (tg.done || tg.wait > 0 || tg.info || tg.safe || !tg.isBoss || (noLow && tg.low)) continue;
      if (!insideShape(tg.shape, tg, x, y, pad)) continue;
      const left = Math.max(0, num(tg.delay, 0) - num(tg.elapsed, 0));
      if (!best || left < best.left) best = { tg, left };
    }
    return best;
  }
  /** W.duelThreat(x, y) -> null | {id, inSec, inside, dodge}: the boss's current move as seen from (x, y). */
  function duelThreat(x, y) {
    if (!R) return null;
    const b = R.boss, r = R.runner;
    if (!b || b.defeated) return null;
    x = x == null ? r.x : num(x, r.x); y = y == null ? r.y : num(y, r.y);
    const pad = num(r.radius, 16) * 0.6;
    const dm = b.duelMove;
    const near = bossTgsAt(x, y, pad + 4);
    const lowTg = !!(near && near.tg.low);
    if (dm && (dm.state === 'windup' || dm.state === 'active')) {
      const inSec = dm.state === 'windup' ? Math.max(0, dm.T - dm.t) : 0;
      // PLAYTEST2 item 13: a low shape around the runner is jumped, whatever the move's own word is
      if (!near && dm.ring && dm.state === 'windup') {
        // standing outside the circle: its closed ring arrives a moment after the impact
        for (let i = 0; i < R.tgs.length; i++) {
          const tg = R.tgs[i];
          if (tg.done || !tg.isBoss || !tg.low || tg.info || tg.shape !== 'circle') continue;
          const dd = dist(x, y, tg.x, tg.y);
          if (dd <= dm.ring.maxR) return { id: dm.id, inSec: inSec + Math.max(0, dd - tg.r - 16) / Math.max(1, dm.ring.speed), inside: true, dodge: 'jump', clashable: false, state: 'windup' };
        }
      }
      if (near || dm.dodge !== 'jump') {
        const ring = near ? null : ringThreat(x, y);
        if (!ring) return near && near.tg.laneWave != null ? { id: dm.id, wave: near.tg.laneWave, inSec: near.left, inside: true, dodge: lowTg ? 'jump' : dm.dodge || 'any', clashable: false, state: dm.state }
          : { id: dm.id, inSec: near ? Math.min(inSec, near.left) : inSec, inside: !!near, dodge: lowTg ? 'jump' : dm.dodge || 'any', clashable: !!dm.clashable, state: dm.state };
        return ring;
      }
      // the low move's own hit lasts through its active time
      const a = dm.state === 'active' && dm.low ? b.lowNow : null;
      if (a && insideShape(a.shape, a, x, y, pad + 4)) return { id: dm.id, inSec: 0, inside: true, dodge: 'jump', clashable: false, state: 'active' };
      return ringThreat(x, y) || { id: dm.id, inSec, inside: false, dodge: 'jump', clashable: false, state: dm.state };
    }
    if (near) return { id: near.tg.attack || near.tg.kind || 'tg', inSec: near.left, inside: true, dodge: lowTg ? 'jump' : 'any', clashable: false, state: 'windup' };
    return ringThreat(x, y);
  }
  /** The next low ring that will run over (x, y): one without a gap there is jumped. */
  function ringThreat(x, y) {
    let best = null;
    for (let i = 0; i < R.rings.length; i++) {
      const rg = R.rings[i];
      if (rg.dead || rg.hit || !rg.boss || !(rg.speed > 0)) continue;
      const d = dist(x, y, rg.x, rg.y), left = (d - rg.r - 16) / rg.speed;
      if (d > rg.maxR || left < -0.11 || left > 0.6 || inGap(rg, Math.atan2(y - rg.y, x - rg.x))) continue;
      if (!best || left < best.inSec) best = { id: 'ring:' + (rg.source || rg.kind) + rg.born, inSec: Math.max(0, left), inside: true, dodge: 'jump', clashable: false, state: 'active' };
    }
    return best;
  }
  /** W.duelSafeDir() -> {dx, dy} world: away from the telegraph the runner is inside (lateral first); else back-diagonal. */
  function duelSafeDir() {
    const r = R.runner, b = R.boss, box = getBox();
    // PLAYTEST2 item 13: low shapes are for the jump, so the dash's direction looks past them
    const near = bossTgsAt(r.x, r.y, num(r.radius, 16) * 0.6 + 4, true) || (function () {
      for (let i = 0; i < R.tgs.length; i++) { const tg = R.tgs[i]; if (!tg.done && !tg.info && !tg.safe && !tg.low && tg.wait <= 0 && insideShape(tg.shape, tg, r.x, r.y, 10)) return { tg }; }
      return null;
    }());
    const D = num(DU('dash.dist', 150), 150);
    const score = (dx, dy) => {
      const x = clamp(r.x + dx * D, box.x0, box.x1), y = clamp(r.y + dy * D, box.y0, box.y1);
      let s = 0;
      if (near && insideShape(near.tg.shape, near.tg, x, y, num(r.radius, 16))) s -= 100;
      for (let i = 0; i < R.tgs.length; i++) { const tg = R.tgs[i]; if (!tg.done && !tg.info && !tg.safe && !tg.low && tg.wait <= 0 && tg !== (near && near.tg) && insideShape(tg.shape, tg, x, y, num(r.radius, 16))) s -= 40; }
      s += Math.hypot(x - r.x, y - r.y) / D * 10;
      if (b && !near) s += Math.abs(y - b.y) / 100;
      return s;
    };
    const cands = near ? [[0, 1], [0, -1], [-0.7071, 0.7071], [-0.7071, -0.7071], [-1, 0]]
      : [[-0.7071, (b && b.y > r.y) ? -0.7071 : 0.7071], [-0.7071, (b && b.y > r.y) ? 0.7071 : -0.7071], [0, 1], [0, -1], [-1, 0]];
    let best = cands[0], bs = -Infinity;
    for (let i = 0; i < cands.length; i++) { const s = score(cands[i][0], cands[i][1]) - i * 0.01; if (s > bs) { bs = s; best = cands[i]; } }
    return { dx: best[0], dy: best[1] };
  }
  /** PLAYTEST2 I13.6: on the road AUTO jumps a column, a boulder or a charging foe that is still in its lane at the last moment. */
  function autopilotRoadJump() {
    if (bossOnly() || !jumpReady()) return;
    const r = R.runner, rr = num(r.radius, 16);
    const soon = (gap, v) => v > 60 && gap / v >= 0.02 && gap / v <= 0.16;
    let go = false;
    for (let i = 0; i < R.enemies.length && !go; i++) {
      const e = R.enemies[i];
      if (e.dead || e.x < r.x) continue;
      const w = num(e.radius, 16) + rr;
      if (e.prop) { if (e.tick === propContact && Math.abs(e.y - r.y) <= w * 0.8) go = soon(e.x - r.x - w, num(R.scroll, 0) + num(r.vx, 0)); continue; }
      const v = r.vx - num(e.vx, 0);
      if (e.flying || e.elite || e.noContact || e.passed || num(e.size, 99) > JC('passMaxSize', 64) || v < 300) continue;
      if (Math.abs(e.y - r.y) <= w * 0.8) go = soon(e.x - r.x - w, v);
    }
    for (let i = 0; i < R.eshots.length && !go; i++) {
      const p = R.eshots[i];
      if (p.dead || !p.low || p.x < r.x || Math.abs(p.y - r.y) > p.radius + rr) continue;
      go = soon(p.x - r.x - p.radius - rr, num(r.vx, 0) - num(p.vx, 0));
    }
    if (go || marchJumpDue()) jump();   // marchJumpDue: ROAD
  }
  /** For the balance sim only (DUEL.auto.lapse, unset in the game): the share of a boss's warnings the autopilot does not see at
   *  all, so it neither walks nor dashes out of them. Without it AUTO's steering leaves every warning in time. */
  function autoLapse(tg) {
    const p = num(DU('auto.lapse', 0), 0);
    if (!(p > 0) || !tg || !tg.isBoss) return false;
    if (tg.mark) tg = tg.mark;   // the lanes of one wave are seen, or missed, together
    if (tg.lapse == null) tg.lapse = R.rng() < p;
    return tg.lapse;
  }
  /** The autopilot's duel reflexes: dash when a move is about to land on it, clash on some clashable windups (§3.12). */
  function autopilotDuel(dt) {
    const d = R.duel, b = R.boss;
    if (!d.on || d.phase !== 'fight' || !b) return;
    const A = DU('auto', EMPTY) || EMPTY;
    let th = duelThreat();
    if (th && th.inside && num(DU('auto.lapse', 0), 0) > 0) { const n = bossTgsAt(R.runner.x, R.runner.y, num(R.runner.radius, 16) * 0.6 + 4); if (n && autoLapse(n.tg)) th = null; }
    // PLAYTEST2 I13.6: a low attack is jumped when its impact is jumpWindow away; the dash stays the answer when the jump is not ready
    let jumped = false;
    if (th && th.inside && th.dodge === 'jump' && jumpReady()) {
      const W0 = Array.isArray(A.jumpWindow) ? A.jumpWindow : [0.08, 0.2];
      jumped = true;
      const k = th.id + ':' + b.attackSerial + (th.wave != null ? ':' + th.wave : '');
      if (th.inSec <= num(W0[1], 0.2)) {
        if (!d.autoJump || d.autoJump.key !== k || R.t - d.autoJump.t > 1.5) d.autoJump = { key: k, t: R.t, miss: R.rng() < num(A.missRate, 0.1), done: false };
        if (!d.autoJump.done && !d.autoJump.miss) { d.autoJump.done = true; jump(); }
      }
    }
    if (!jumped && groundedNow() && th && th.inside && th.inSec <= 0.25 && dashReady()) {
      const dk = th.id + ':' + (b.duelMove ? b.attackSerial : 0) + (th.wave != null ? ':' + th.wave : b.final && b.hitI ? ':h' + b.hitI : '');   // each wave, and each hit of a final boss's move, is answered
      if (!d.autoDash || d.autoDash.key !== dk) d.autoDash = { key: dk, at: R.t + num(A.reactSec, 0.12), miss: R.rng() < num(A.missRate, 0.1) };
      if (!d.autoDash.done && !d.autoDash.miss && R.t >= d.autoDash.at) { d.autoDash.done = true; screenDash(0, 0); }
    }
    const dm = b.duelMove;
    if (dm && dm.clashable && dm.state === 'windup' && d.autoClash !== dm) {
      const win = num(DU('clash.window', 0.25), 0.25);
      if (dm.T - dm.t <= win) {
        d.autoClash = dm;
        if (R.rng() < num(A.clashRate, 0.3)) { const held = R.btn.attack.held; buttonUp('attack'); buttonDown('attack'); R.btn.attack.held = held; }
      }
    }
  }

  /* ================================================================== beating a boss (PLAYTEST3 C1.6; R.turning keeps its name) */
  function startTurning(b) {
    if (!R || R.turning || R.ended) return;
    b.defeated = true; b.hp = 0; b.untargetable = true;
    const freed = b.runnerId || b.id;
    const fin = !!b.final;
    if (R.cut) endCut(true);   // BOSSES2 PA (debug only: nothing can hurt him during a scene)
    R.turning = { T: 0, b, bossId: b.id, freed, victim: R.runnerId, final: fin, joined: false, skip: false, bonusLeft: 0, fountainLeft: 0, fountainT: 0 };
    R.stage = 'turning';
    // the runner dying on the frame the boss breaks: the win counts (DESIGN §8.5)
    R.runnerDead = false; R.death = null;
    if (R.runner.hp <= 0) R.runner.hp = 1;
    R.jump = newJump(); R.tapMove = null;
    // PLAYTEST2 item 11: beating a boss restores health, whichever finisher plays
    healRunner(num(dget('HEALTH.bossHeal', 0.35), 0.35) * R.runner.maxHp, { source: 'boss' });
    const d = R.duel;
    const duelFin = !!(d && d.phase !== 'off' && d.phase !== 'finisher');
    if (duelFin) {
      // DUEL §3.7 the final blow: these numbers take the place of the finisher row
      d.phase = 'finisher'; d.on = false; d.lunge = null; d.combo.pending = null; d.bossKnock = null;
      syncDuelWorld();
      lockBucket(false);
      const r = R.runner;
      const mid = { x: (r.x + b.x) / 2, y: (r.y + b.y) / 2 };
      juice('finalBlow', { x: mid.x, y: mid.y, alt: 50, noZoom: true });
      R.zoomVel = 0;
      zoomHold(jv('zoom', 'finalBlow', 1.2), jv('zoom', 'finalBlowSec', 0.9), mid);
      b.flashT = 0.3; b.hitT = 0;
      addEffect('impact', b.x, b.y, { life: 0.4, r: 90, h: 60 });
      addEffect('combo_ring', b.x, b.y, { life: 0.5, r: 120, ground: true });
      addEffect('thrall_break', b.x, b.y, { life: 0.8, r: 90, h: 60 });
      r.anim = 'victory'; r.animT = 0; r.animHold = 1.0;
      emit({ type: 'boss_defeated', bossId: b.id, runnerId: freed });
      sfx('final_blow');
      sfx('finisher');
      sfx('boss_defeated');
    } else {
      // RESTYLE §5 "Boss defeated (finisher)": hit-stop, trauma, a held zoom on the boss, white flash, extra slow-mo
      juice('finisher', { x: b.x, y: b.y, alt: 60 });
      R.zoomVel = 0;
      zoomHold(jv('zoom', 'finisher', 1.12), jv('zoom', 'finisherSec', 0.6), b);
      b.flashT = 0.3;
      addEffect('thrall_break', b.x, b.y, { life: 0.8, r: 90, h: 60 });
      addEffect('confetti', b.x, b.y, { life: 1.2, r: 120, h: 80 });
      emit({ type: 'boss_defeated', bossId: b.id, runnerId: freed });
      sfx('finisher');
      sfx('boss_defeated');
    }
    for (let i = fin ? Math.max(1, num(dget('VICTORY.skeins', 2), 2)) : 1; i > 0; i--) fateSkein(b);   // ECONOMY §1.1: the boss skein, at both boss_defeated sites above
    const impl = bossImpl(b);
    if (impl && impl.onDefeat) safe('boss.onDefeat:' + b.id, impl.onDefeat, impl, b, W);
    // player side fades out, deals no damage
    const fade = num(dget('HANDOFF.fadeOutSec', 0.3), 0.3);
    for (let i = 0; i < R.pshots.length; i++) R.pshots[i]._fade = fade;
    for (let i = 0; i < R.allies.length; i++) R.allies[i]._fade = fade;
    // enemy side: shots to coins, hazards cleared, the horde flees
    shotsToCoins(R.eshots); R.eshots.length = 0;
    R.zones.length = 0; R.rings.length = 0; R.tgs.length = 0; R.incoming.length = 0;
    const fs = num(dget('HANDOFF.fleeSpeed', 400), 400);
    const vw = V().w;
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e === b || e.dead) continue;
      if (e.prop) { e.fleeing = true; e.noContact = true; continue; }
      e.fleeing = true; e.untargetable = true; e.noContact = true; e.status = {};
      const left = e.x < R.runner.x || e.x < vw * 0.4;
      e.vx = left ? -fs : fs; e.vy = e.flying ? -fs * 0.3 : 0;
    }
    if (R.sirens) R.sirens = null;
    cleanupLoops();
    // drops: coins fountain, XP in large shards, one urn; the freeing bonus counts up (§7.1, §11.2)
    const dkm = R.distance / 1000;
    const rs = R.runner.stats;
    let coins = 50;
    try { coins = G.DATA.bossCoins(R.leg, dkm, rs.bossCoinMult); } catch (err) { coins = 50; }
    R.turning.fountainLeft = coins * num(rs.coinMult, 1);
    R.turning.fountainT = num(dget('BOSS_RULES.fountainSec', 0.8), 0.8);
    const xp = G.DATA.bossXp ? G.DATA.bossXp(R.leg) : 40 * R.leg;
    const shards = Math.max(1, Math.round(xp / 20));
    for (let i = 0; i < shards; i++) spawnShard(b.x + (R.rng() - 0.5) * 60, b.y + (R.rng() - 0.5) * 40, xp / shards);
    R.urns.push({ type: 'urn' });
    const fb = (G.DATA.freeingBonus ? G.DATA.freeingBonus(R.leg) : 25 * R.leg) * chainMult() * num(rs.bossCoinMult, 1) * num(rs.coinMult, 1);
    R.turning.bonusLeft = fb;
    R.turning.bonusRate = fb / num(dget('HANDOFF.vacuumSec', 1), 1);
    R.runner.invuln = 99;
    R.runner.vx = 0; R.runner.vy = 0;
    if (S.drag) S.drag = null;
    if (fin) startVictory(b);
    else {
      // BOSSES2 PA, A9: he comes off his mount and kneels on the road; joinBeaten takes him into the team
      R.turning.rival = { id: freed, x0: b.x, y0: clamp(b.y, V().roadTop + 16, V().roadBottom - 16), alt0: b.mounted ? 70 * num(b.scale, 1) : 0, x: b.x, y: b.y, px: b.x, py: b.y, alt: 0, u: 0 };
      poseBeaten(R.turning, 0);
      sceneEvent(true, { kind: 'join', bossId: b.id, runnerId: freed, sec: winCfg('finishAt', 3.2), skipAfter: winCfg('skipAfter', 0.5) });
    }
    musicState();
  }
  /** BOSSES2 PA, A9: where the beaten rival is: down from the saddle by kneelAt, on one knee, then up again as a Shade. */
  function poseBeaten(tr, T) {
    const q = tr.rival, r = R.runner;
    if (!q) return;
    const kn = Math.max(0.05, winCfg('kneelAt', 0.3)), u = clamp01(T / kn), tx = clamp(q.x0, r.x + 90, r.x + 130);
    if (q.y1 == null) { const o = (dget('SHADES.offsets', null) || [])[Math.min(R.shades.length, 2)], sd = o && num(o.y, 46) < 0 ? -1 : 1, y1 = r.y + 68 * sd; q.y1 = clamp(y1 < V().roadTop + 8 || y1 > V().roadBottom - 8 ? r.y - 68 * sd : y1, V().roadTop + 8, V().roadBottom - 8); }   // beside the runner, on the side he will fight on
    q.px = q.x; q.py = q.y;
    { const w = smooth(clamp01(T / 0.7)); q.x = lerp(q.x0, tx, w); q.y = lerp(q.y0, q.y1, w); }
    q.alt = q.alt0 * (1 - u * u) + (q.alt0 > 0 ? 18 * Math.sin(Math.PI * u) : 0);
    q.rise = clamp01((T - winCfg('riseAt', 1)) / Math.max(0.1, winCfg('joinAt', 1.6) - winCfg('riseAt', 1)));
    if (!q.down && T >= kn) { q.down = true; addEffect('dust', q.x, q.y, { life: 0.45, r: 34, h: 4 }); }
    if (!q.up && T >= winCfg('riseAt', 1) && !tr.skip) { q.up = true; sfx('join_rise', panOpts(q.x, q.y)); }
  }
  function winCfg(k, d) { return num(dget('HANDOFF.win.' + k, d), d); }
  function updateTurning(dtReal) {
    const tr = R.turning;
    if (!tr) return;
    tr.T += dtReal;
    const b = tr.b;
    // updateBoss stops at b.defeated, so the 0.3 s white flash from startTurning counts down here (in colour after it)
    if (b && b.flashT > 0) b.flashT = Math.max(0, b.flashT - dtReal);
    const end = winCfg('finishAt', 1.8);
    // a tap after skipAfter, or "Short boss endings", jumps to the end (the first time too)
    if (!tr.final && tr.T >= winCfg('skipAfter', 1) && tr.T < end && (tr.skip || setting('shortTurnings', false) === true)) tr.T = end;
    // 0.0 - 1.0: slow motion, the freeing bonus counts up, the mount flees or crumbles
    if (tr.bonusLeft > 0) {
      const a = Math.min(tr.bonusLeft, tr.bonusRate * dtReal + (tr.T >= 1 ? tr.bonusLeft : 0));
      tr.bonusLeft -= a; addCoins(a, 'freeings');
    }
    if (tr.fountainLeft > 0) {
      tr.fountainT -= dtReal;
      const chunk = tr.fountainT <= 0 ? tr.fountainLeft : Math.min(tr.fountainLeft, tr.fountainLeft * dtReal / Math.max(0.05, tr.fountainT + dtReal));
      if (chunk > 0) { tr.fountainLeft -= chunk; if (tr.T < 1) coinBurst(b.x, b.y - 30, chunk, 'bosses'); else addCoins(chunk, 'bosses'); }
    }
    if (tr.final) { updateVictory(dtReal); return; }
    mountLeaves(b, tr.T, dtReal);
    poseBeaten(tr, tr.T);
    if (tr.T >= winCfg('joinAt', 1) && !tr.joined) joinBeaten(tr);
    // BOSSES2 PA, A9: his portrait flies from him to the team row (the UI draws it), and lands
    if (tr.T < end) {
      const fly = winCfg('flyAt', 2), sec = winCfg('flySec', 0.7);
      if (!tr.flew && tr.T >= fly) { tr.flew = true; joinFly(tr, sec); }
      if (!tr.flyEnd && tr.T >= fly + sec) { tr.flyEnd = true; sfx('join_land'); }
    }
    if (tr.T >= end) finishWin();
  }
  function joinFly(tr, sec) {   // until now the HUD's team row (shades) has left him out: he appears there when the portrait lands
    const i = R.shades.findIndex(q => q.runnerId === tr.freed);
    if (i < 0) return;
    const sr = R.shades[i].runner, p = projW(sr.x, sr.y, 50, {});
    emit({ type: 'join_fly', runnerId: tr.freed, x: Math.round(zx(p.sx)), y: Math.round(zy(p.sy)), slot: i, sec });
  }
  /** The mount runs off or crumbles once its rider has left it (a win, or a boss taking the runner's place). */
  function mountLeaves(b, T, dt) {
    b.thrall = 1 - clamp01(T / num(dget('HANDOFF.crossfadeSec', 0.5), 0.5));
    const B = bossDef(b.id);
    b.px = b.x; b.py = b.y;
    if (B && B.freed === 'flee') {
      const vx = num(dget('HANDOFF.fleeSpeed', 400), 400), vy = bossAirborne(b) || b.mountId === 'colchian_drakon' ? -160 : 0;
      b.x += vx * dt * (T < 1 ? 0.6 : 1); b.y += vy * dt * 0.6;
      b.mountGone = clamp01((b.x - V().w) / 200);
    } else b.mountGone = clamp01(T / num(dget('BOSS_RULES.crumbleSec', 0.6), 0.6));
  }
  function dropBoss(b) {
    b.dead = true;
    compact(R.enemies, e => e !== b);
    if (R.boss === b) { R.boss = null; W.boss = null; }
    musicState();
  }
  /** 1.0 s: the beaten boss becomes a Shade, with its own slot-A weapon at the live runner's slot-A level (PLAYTEST3 B §1). */
  function joinBeaten(tr) {
    tr.joined = true;
    const b = tr.b, q = tr.rival || { x: b.x, y: b.y }, at = { x: q.x, y: q.y, alt: 0 };   // BOSSES2 PA: from where he knelt
    if (b.mountGone >= 1 || b.mounted === false) dropBoss(b);   // his mount may still be running off
    const def = runnerDef(tr.freed), wid = def && def.slots ? def.slots.A : null;
    const a = slotLevels().A;
    if (wid && weaponDef(wid)) {
      const sh = addShade(tr.freed, wid, a ? a.level : 1, !!(a && a.evolved));
      sh.join = { t: 0, sec: 0.6, x: Math.min(at.x, V().w * 0.9), y: clamp(at.y, V().roadTop, V().roadBottom), alt: at.alt, run: true };
      sh.riseT = 1;
    }
    tr.first = R.met.indexOf(tr.freed) < 0;
    banner(fmt(dget('HANDOFF.win.caption', '{NAME} JOINS YOU'), { NAME: upper((def || {}).name || tr.freed) }), 'caption', 2.2);
    emit({ type: 'boss_joined', bossId: tr.bossId, runnerId: tr.freed, first: tr.first });
  }
  /** What one boss fight leaves behind goes before the next stage (§5.4). */
  function clearStage() {
    compact(R.enemies, e => !e.fleeing && !e.dead && !e.isBoss && !e.prop);
    R.pshots.length = 0; R.allies.length = 0; R.eshots.length = 0; R.zones.length = 0; R.rings.length = 0; R.tgs.length = 0;
    R.boss = null; W.boss = null;
    R.storm = 0; R.bridge = 0; R.bridgeT = 0; R.heldEvent = null; R.ambushT = 0; R.amphoraT = 0; R.oasisRegenT = 0; R.sirens = null;
  }
  function nextStage() {
    setupLeg(R.leg + 1, true);
    planBoss();
    R.dir.rampT = 0; R.dir.budget = 0; R.dir.pending = null; R.dir.roadTime = 0; R.dir.surgeLeft = 0;
    R.mercyMinHp = false;
    R.flash = 0;
    music('run');
    musicState();
  }
  /** PLAYTEST2 §4.2: the next boss is never weaker than this one, won or lost. */
  function noteBoss(b) { if (b) { R.lastBoss = { id: b.id, hp: num(b.maxHp, 0), dmg: num(b.damage, 0) / num(b.fairK, 1) }; W.lastBoss = R.lastBoss; } }
  function creditWin(tr) {
    if (tr.bonusLeft > 0) { addCoins(tr.bonusLeft, 'freeings'); tr.bonusLeft = 0; }
    if (tr.fountainLeft > 0) { addCoins(tr.fountainLeft, 'bosses'); tr.fountainLeft = 0; }
    R.turnings++;
    R.beaten.push(tr.bossId);
    if (R.planState) R.planState[R.leg - 1] = 'beaten';
    if (R.met.indexOf(tr.freed) < 0) R.met.push(tr.freed);
  }
  /** The end of a win: the runner keeps running as themselves into the next stage. */
  function finishWin() {
    const tr = R.turning;
    if (!tr || tr.final) return;
    if (!tr.joined) joinBeaten(tr);
    dropBoss(tr.b);
    sceneEvent(false, { kind: 'join', skipped: !!tr.skip });
    if (tr.skip) compact(R.banners, q => q.kind !== 'caption' || q.t < 0.05);
    noteBoss(tr.b);
    creditWin(tr);
    R.rerolls += winCfg('rerolls', 1);
    clearStage();
    const r = R.runner;
    r.invuln = winCfg('invulnSec', 3);
    r.blinkHz = num(dget('HANDOFF.blinkHz', 8), 8);
    if (r.anim === 'victory') { r.anim = 'run'; r.animT = 0; }
    if (R.ability && dget('HANDOFF.win.abilityCharged', true) !== false) R.ability.charge = 1;
    R.turning = null;
    nextStage();
    // the victor's prize first, then queued level-ups, then the boss's urn (§8.5)
    if (dget('HANDOFF.win.due', true) !== false) R.offers.unshift({ type: 'due' });
    for (let i = 0; i < R.urns.length; i++) R.offers.push(R.urns[i]);
    R.urns.length = 0;
    R.offerDelay = num(dget('HANDOFF.betrayersDueDelay', 0.5), 0.5);
    checkpoint('stage');
  }

  /* ================================================================== the final boss falls (PLAYTEST3 C3.7) */
  function VC(k, d) { return num(dget('VICTORY.' + k, d), d); }
  /** Where the war-camp gate stands (world x): it comes nearer over the last stretch, then stays put behind the boss. */
  function gateX() { if (R.prologue) return V().w * 0.3 + 620 + 6000 * (1 - R.prologue.gate01); return V().w * 0.3 + 620 + (R.stage === 'road' ? Math.max(0, R.legLen - R.legRoad) * 10 : 0); }
  function gateOf() { return R.gate || (R.gate = { open: 0, portal: 0, flicker: 0 }); }
  function startVictory(b) {
    if (R.victory) return;
    R.victory = { t: 0, bossId: b.id, x0: 0, y0: 0, by0: b.y, fired: {} };
    gateOf();
  }
  /** Called by updateTurning while the final boss's defeat plays: R.turning.T is the clock. */
  function updateVictory(dt) {
    const tr = R.turning, v = R.victory;
    if (!tr || !v) return;
    if (tr.skip && tr.T >= VC('skipAfter', 1) && tr.T < VC('skipTo', 4.7)) { tr.T = VC('skipTo', 4.7); v.skipped = true; }
    const T = v.t = tr.T, b = tr.b, r = R.runner, g = gateOf(), f = v.fired;
    const at = (k, d, fn) => { if (!f[k] && T >= VC(k, d)) { f[k] = true; fn(); } };
    at('kneelAt', 1, () => { v.by0 = b.y; b.duelPose = 'broken'; });
    if (T >= VC('kneelAt', 1)) {
      // he kneels at the side of the road; the hounds flee
      b.px = b.x; b.py = b.y;
      const u = smooth(clamp01((T - VC('kneelAt', 1)) / 0.9)), side = 405 - VC('aside', 170);   // on the left: his spear then leans off the road, clear of the runner
      b.y = lerp(v.by0, side, u);
      b.mountGone = u;
    }
    at('doorsAt', 1.9, () => { sfx('gate_open'); sfx('portal_open'); emit({ type: 'portal', phase: 'open' }); });
    g.open = smooth(clamp01((T - VC('doorsAt', 1.9)) / 0.7)); g.portal = clamp01((T - VC('doorsAt', 1.9) - 0.15) / 0.6);
    at('sprintAt', 2.6, () => { v.x0 = r.x; v.y0 = r.y; r.anim = 'run'; r.animT = 0; r.animHold = null; });
    if (f.sprintAt) {
      const u = clamp01((T - VC('sprintAt', 2.6)) / Math.max(0.1, VC('enterAt', 4.3) - VC('sprintAt', 2.6)));
      r.px = r.x; r.py = r.y;
      r.x = lerp(v.x0, gateX() - 6, u * u * (1.6 - 0.6 * u)); r.y = lerp(v.y0, 405, smooth(u));
      v.run01 = u;
    }
    at('enterAt', 4.3, () => { sfx('portal_enter'); emit({ type: 'portal', phase: 'enter' }); addEffect('burst', gateX() - 8, 405, { life: 0.5, r: 90, h: 70 }); });
    v.in01 = clamp01((T - VC('enterAt', 4.3)) / Math.max(0.05, VC('flashAt', 4.7) - VC('enterAt', 4.3)));
    at('flashAt', 4.7, () => sfx('world_clear'));
    v.flash01 = clamp01((T - VC('flashAt', 4.7)) / Math.max(0.05, VC('sec', 5.2) - VC('flashAt', 4.7)));
    if (T >= VC('sec', 5.2)) finishVictory();
    void dt;
  }
  function finishVictory() {
    const tr = R.turning, w = worldRow(), sv = getSave();
    creditWin(tr);
    { const g = onGround(); for (let i = 0; i < R.pickups.length; i++) R.pickups[i].dead = true; creditGround(g); }      // skipped: the loot still in the air is his all the same
    // cards that were never opened become coins (C3.7)
    const n = R.offers.length + R.urns.length;
    for (let i = 0; i < n; i++) addCoins(takeCoinsAmount(), 'other');
    R.offers.length = 0; R.urns.length = 0;
    addCoins(num((w.clear || EMPTY).coins, 0), 'other');
    const row = sv && sv.worlds && sv.worlds[w.id];
    const next = typeof G.DATA.nextWorld === 'function' ? safe('nextWorld', G.DATA.nextWorld, G.DATA, w.id) : null;
    R.firstClear = !(row && num(row.cleared, 0) > 0);
    emit({ type: 'world_cleared', worldId: w.id, nextId: next ? next.id : null, first: R.firstClear, clear: Object.assign({}, w.clear) });
    // the portal leads out of the run: the next world is a run of its own (RunConfig.worldId, RunConfig.arrive)
    endRun('world_clear');
  }

  /* ================================================================== losing a life (PLAYTEST3 C1.1-C1.5) */
  /** kind: 'road' (rise again), 'boss' (the boss finishes the runner and takes the lead), 'final' (the run is over). */
  function startDeath() {
    streakEnd('heart');
    const r = R.runner, b = R.stage === 'boss' && R.boss && !R.boss.defeated ? R.boss : null;
    clearButtons();
    if (S.drag) S.drag = null;
    S.gest = null;
    jumpFall(); R.jump = newJump(); R.tapMove = null; R.aim = null; W.aim = null; R.ultSeq = null; R.levelEase = -1;
    r.hp = 0; r.vx = r.vy = 0; r.pushX = r.pushY = 0; r.status = {}; r.vulns = {}; r.shield = 0;
    r.px = r.x; r.py = r.y;
    r.anim = 'run'; r.animT = 0; r.animHold = null;
    // enemy shots and warnings stop where they are; nothing on the road is lost
    [R.eshots, R.pickups].forEach(L => { for (let i = 0; i < L.length; i++) { L[i].px = L[i].x; L[i].py = L[i].y; } });
    if (b && b.final && !R.forceDeath) { startFinalDefeat(b); return; }
    if (b && !R.forceDeath) { startBossKill(b); return; }
    R.death = { kind: 'road', phase: 'fall', t: 0, bossId: null, fromId: R.runnerId, killId: null, final: false, skipped: false };
    r.anim = 'killed';
    sfx('runner_die');
    // RESTYLE §5 "Runner death"; PLAYTEST2 I11.6: slow motion while the runner falls
    juice('runnerDeath', { x: r.x, y: r.y, alt: 40 });
    R.slowMult = num(dget('HEALTH.death.slowMult', 0.35), 0.35); R.slowT = num(dget('HEALTH.death.slowSec', 0.6), 0.6);
    addEffect('hurt', r.x, r.y, { life: 0.6, r: 70, h: 40 });
    checkpoint('fall');
  }
  /** The boss stops fighting for the scene: no moves, no hazards; core poses it from here. */
  function stageBoss(b) {
    const impl = bossImpl(b);
    if (impl && impl.onDefeat) safe('boss.onDefeat:' + b.id, impl.onDefeat, impl, b, W);
    R.eshots.length = 0; R.zones.length = 0; R.rings.length = 0; R.tgs.length = 0;
    const fade = num(dget('HANDOFF.fadeOutSec', 0.3), 0.3);
    for (let i = 0; i < R.pshots.length; i++) R.pshots[i]._fade = fade;
    for (let i = 0; i < R.allies.length; i++) R.allies[i]._fade = fade;
    const d = R.duel;
    if (d && d.phase !== 'off') { d.phase = 'finisher'; d.on = false; d.lunge = null; d.combo.pending = null; d.bossKnock = null; syncDuelWorld(); }
    b.vx = b.vy = 0; b.hitT = 0; b.broken = 0; b.flashT = 0; b.enrageFlashT = 0; b.airborne = 0;
    cleanupLoops();
  }
  /** C1.5: the boss's own finisher (G.DATA.BOSS_KILLS). */
  function startBossKill(b) {
    const K = (typeof G.DATA.bossKill === 'function' && safe('bossKill', G.DATA.bossKill, G.DATA, b.id)) || { id: 'kill_labrys', dur: 1.8, hitAt: 0.75, skipAfter: 0.4, trauma: 0.6 };
    startBetrayal(b, K, (bossDef(b.id) || EMPTY).runner || b.id, false);
  }
  /** BOSSES2 PA, A7: he comes down to you, holds out a hand, pulls it away and finishes you with his own weapon, then runs for Olympus.
   *  st = the scene's own seconds (SCENES.betray); reduced motion plays them faster. test: any of the 20, over the present road. */
  function startBetrayal(b, K, who, test) {
    const B0 = SCN('betray', EMPTY) || EMPTY, r = R.runner, full = num(K.dur, 4.4);
    if (S.reducedMotion) { const q = num(B0.reducedSec, 2) / full; K = Object.assign({}, K, { dur: full * q, hitAt: num(K.hitAt, 2.9) * q, skipAfter: num(K.skipAfter, 0.4) * q, hitstop: 0.001, trauma: 0 }); }
    if (b) stageBoss(b);
    const side = r.y < 352 ? 1 : -1;   // on the runner's left, where the free hand is
    const x0 = b ? b.x : r.x + 230, y0 = clamp(b ? b.y : 405, V().roadTop + 16, V().roadBottom - 16);
    R.death = { kind: 'boss', phase: 'kill', t: 0, bossId: b ? b.id : who, fromId: R.runnerId, killId: K.id, final: false, skipped: false, K, hit: false, bx: x0, by: y0, bg: b ? b.groundY : null, test: !!test, hp0: num(r.hp, 1), fired: {},
      k: { id: who, x0, y0, side, alt0: b && b.mounted ? 70 * num(b.scale, 1) : 0, goes: !!(b && b.mounted && (bossDef(b.id) || EMPTY).world), x: x0, y: y0, px: x0, py: y0, alt: 0, st: 0, full, scale: num((bossDef(who) || EMPTY).footScale, 1.7), hitAt: num(B0.hitAt, 2.9) } };
    poseBetrayer(R.death);
    R.death.k.px = R.death.k.x; R.death.k.py = R.death.k.y;
    compact(R.banners, q => q.kind !== 'caption');
    if (/^kill_/.test(K.sound || 'kill_')) sfx(K.sound || 'betrayal', { at: num(K.hitAt, 2.9) });   // the longer finisher sounds follow the scene (at: when the blow lands, sooner with reduced motion); a weapon's own sound comes with the blow
    emit({ type: 'boss_kill', bossId: R.death.bossId, victimId: R.runnerId, killId: K.id, sec: K.dur });
    sceneEvent(true, { kind: 'betray', bossId: R.death.bossId, runnerId: who, sec: K.dur, skipAfter: num(K.skipAfter, 0.4) });
    if (!test) checkpoint('kill');
  }
  /** Where the betrayer stands at the scene's moment. */
  function poseBetrayer(d) {
    const k = d.k, r = R.runner, B0 = SCN('betray', EMPTY) || EMPTY;
    const st = k.st = Math.min(k.full, d.t * k.full / Math.max(0.1, num(d.K.dur, k.full)));
    const turn = num(B0.turnAt, 2), hit = k.hitAt, away = num(B0.awayAt, 3.4);
    const nx = r.x + 64, ny = clamp(r.y + 58 * k.side, V().roadTop + 4, V().roadBottom - 6), bx = nx + num(dget('BETRAYALS.' + k.id + '.back', 26), 26);
    k.px = k.x; k.py = k.y;
    const j = clamp01(st / 0.45);
    k.alt = k.alt0 > 0 ? k.alt0 * (1 - j * j) + 20 * Math.sin(Math.PI * j) : 0;
    const w = smooth(clamp01((st - 0.2) / 1.0));
    k.x = lerp(k.x0, nx, w); k.y = lerp(k.y0, ny, w);
    if (st > turn) { const u = smooth(clamp01((st - turn - 0.05) / 0.45)); k.x = lerp(nx, bx, u); }
    // the blow carries some of them past you
    const past = dget('BETRAYALS.' + k.id + '.past', null);
    if (past != null && st > hit - 0.08) k.x = lerp(bx, r.x + past, smooth(clamp01((st - hit + 0.08) / 0.12)));
    if (st > away) { const u = clamp01((st - away) / Math.max(0.1, k.full - away)), x1 = k.x; k.x = lerp(x1, r.x + 470, u * u * (1.5 - 0.5 * u));
      // his mount waits in the road: he runs past it on his own side, not through its legs (a mount as wide as the road has gone before: betrayMount)
      k.y = k.alt0 > 0 && !k.goes ? lerp(k.y, clamp(k.y0 + 118 * k.side, V().roadTop + 4, V().roadBottom - 6), smooth(clamp01(u * 2.2))) : lerp(k.y, 405, smooth(u)); }
    k.kMul = st < 1.2 ? lerp(k.scale, 1.18, smooth(clamp01(st / 1.2))) : st > away ? lerp(1.18, 1, clamp01((st - away) / 0.5)) : 1.18;
    if (S.reducedMotion && st < hit) { k.x = st < turn ? nx : bx; k.y = ny; k.alt = 0; k.kMul = 1.18; }
  }
  /** RIVALS: the mounts of the worlds' own rivals are as wide as the road (the Ferry, the Two-Headed Snake): nobody can run past them. So the mount goes first, right after
   *  the blow: it runs off up the road or sinks into it, as after a lost fight, and he runs after it with a free road. */
  function betrayMount(d, b) {
    const k = d.k, B = b && bossDef(b.id);
    if (!k.goes || !B) return;
    b.mountGone = clamp01((k.st - k.hitAt - 0.1) / (B.freed === 'flee' ? 1.1 : num(dget('BOSS_RULES.crumbleSec', 0.6), 0.6)));
  }
  function betrayBeats(d) {
    const k = d.k, B0 = SCN('betray', EMPTY) || EMPTY, f = d.fired, st = k.st;
    if (d.skipped) return;   // a skip: no late caption, no late sound
    if (!f.hand && st >= num(B0.handAt, 0.5)) { f.hand = true; sceneCaption(sceneText('hand', k.id), 1.45 * d.K.dur / k.full); }
    if (!f.take && st >= num(B0.takeAt, 1.5)) { f.take = true; try { if (G.SFX && typeof G.SFX.duck === 'function') G.SFX.duck(0.3, 0.12, 1.5 * d.K.dur / k.full, 0.6); } catch (err) { warn('sfx.duck', err); } }   // you take the hand: a beat of quiet
    if (!f.turn && st >= num(B0.turnAt, 2)) { f.turn = true; sceneCaption(sceneText('betray', k.id), 1.9 * d.K.dur / k.full); sfx('betray_turn'); }
  }
  /** C1.4: the final boss holds the road. No heart modal, no revive, no takeover. */
  function startFinalDefeat(b) {
    const K = (typeof G.DATA.bossKill === 'function' && safe('bossKill', G.DATA.bossKill, G.DATA, b.id)) || { id: 'kill_labrys', trauma: 0.7 };
    const F0 = dget('FINAL_DEFEAT', EMPTY) || EMPTY;
    stageBoss(b);
    R.finalHpLeft = clamp01(b.hp / Math.max(1, b.maxHp));
    R.death = { kind: 'final', phase: 'defeat', t: 0, bossId: b.id, fromId: R.runnerId, killId: K.id, final: true, skipped: false, hit: false, bx: b.x, by: b.y, n: R.hearts, lost: 0, fired: {},
      K: { dur: num(F0.sec, 3.6), hitAt: num(F0.hitAt, 1.1), skipAfter: num(F0.skipAfter, 1), sound: K.sound || 'defeat_strike', trauma: num(F0.trauma, 0.7), hitstop: num(F0.hitstopSec, 0.12) } };
    R.slowMult = num(F0.slowMult, 0.25); R.slowT = num(F0.slowSec, 0.5);
    if (R.planState) R.planState[R.leg - 1] = 'lost';
    bossVoice(b);   // BOSSES2 PA: the mount's own voice only once it is there
    emit({ type: 'final_defeat', bossId: b.id, sec: num(F0.sec, 3.6) });
    checkpoint('over');
  }
  /** The boss's part in a kill: it steps in (60 u from the runner), winds up until hitAt, strikes, then stands. */
  function poseKiller(b, d) {
    const r = R.runner, K = d.K, hit = Math.max(0.1, num(K.hitAt, 0.8));
    const u = smooth(clamp01(d.t / (hit * 0.75)));
    b.px = b.x; b.py = b.y;
    b.x = lerp(d.bx, r.x + 60 + 0.35 * num(b.radius, 56), u); b.y = lerp(d.by, clamp(r.y - 8, V().roadTop, V().roadBottom), u);
    b.groundY = d.bg == null ? undefined : lerp(d.bg, b.y, u);
    const strike = d.t >= hit && d.t < hit + 0.15;
    b.duelPose = d.t < hit ? 'windup' : strike ? 'active' : 'idle';
    b.attack = d.t < hit + 0.15 ? (d.final ? d.killId : killAttack(b)) : null;
    b.telegraph = d.t < hit ? clamp01(d.t / hit) : 0; b.attackT = strike ? clamp01((d.t - hit) / 0.15) : 0;
    b.facing = 1;
  }
  /** The attack whose pose the boss strikes in a kill: the first one its rider or mount leads with. */
  function killAttack(b) { const P = bossPhaseList(b), p = P && P[0], L = p && (p.duel && p.duel.length ? p.duel : p.attacks); return (L && L[0]) || null; }
  function updateDeath(dt) {
    const d = R.death, r = R.runner, b = R.boss;
    if (!d) return;
    d.t += dt;
    if (d.skipWant) requestSkip();
    if (d.phase === 'fall') {
      if (d.t < num(dget('HEARTS.deathHoldSec', 0.9), 0.9)) return;
      // debug killRunner (forceDeath) ends the run at once; a natural death costs a heart
      if (R.forceDeath) endRun('death'); else loseHeart();
    } else if (d.phase === 'kill' || d.phase === 'defeat') {
      const K = d.K;
      if (d.k) { poseBetrayer(d); betrayMount(d, b); betrayBeats(d); if (b) { b.px = b.x; b.py = b.y; } } else if (b) poseKiller(b, d);
      if (!d.hit && d.t >= K.hitAt) {
        d.hit = true;
        addTrauma(num(K.trauma, 0.5));
        hitstopAdd(num(K.hitstop, 0.08), 'finisher');
        flashSet(d.final ? 0.45 : 0.3, 0.25, d.final ? '#E23B3B' : '#FFFFFF');
        addEffect('impact', r.x, r.y, { life: 0.4, r: 70, h: 40 });
        sfx(d.final ? K.sound : 'runner_die');
        if (d.k && !d.skipped && !/^kill_/.test(K.sound || 'kill_')) sfx(K.sound);
        if (d.k && d.skipped) sfxStop(K.sound);
      }
      if (d.phase === 'defeat') updateDefeat(d, b);
      if (d.t >= K.dur) {
        if (d.k) {
          if (d.skipped) { sfxStop(K.sound); compact(R.banners, q => q.kind !== 'caption'); }
          sceneEvent(false, { kind: 'betray', skipped: !!d.skipped });
          if (d.test) { R.death = null; R.runnerDead = false; r.hp = Math.max(1, d.hp0); r.anim = 'run'; r.animT = 0; return; }   // __GAME_DEBUG.forceScene('betray', id)
        }
        if (d.final) { shatterRest(d); endRun('final_loss'); } else loseHeart();
      }
    } else if (d.phase === 'rise') {
      if (!d.boomed && d.t >= num(dget('BOOM.atSec', 0.8), 0.8)) { d.boomed = true; resurrectBoom(); }
      if (d.t >= num(dget('BOOM.controlAt', 1.1), 1.1)) {
        R.death = null; R.runnerDead = false;
        r.anim = 'run'; r.animT = 0; r.animHold = null;
      }
    } else if (d.phase === 'takeover') {
      const T = num(dget('TAKEOVER.sec', 1.2), 1.2);
      if (b) { if (!(d.k && d.k.goes)) mountLeaves(b, d.t, dt); if (d.t >= T) dropBoss(b); }   // (goes: it has left already)
      if (!d.named && d.t >= T * 0.5) { d.named = true; compact(R.banners, q => q.kind !== 'caption'); banner(d.info.captions.takes, 'caption', 2.2); }
      if (d.t >= T) openTakeoverCard(d);
    }
  }
  function shatterRest(d) { const n = R.hearts; R.hearts = 0; R.heartsLost += n; d.lost += n; }
  /** The beats of the final defeat after the strike: the hearts go one by one, the portal dies, he holds the road. */
  function updateDefeat(d, b) {
    const F0 = dget('FINAL_DEFEAT', EMPTY) || EMPTY, T = d.t, f = d.fired, g = gateOf();
    const at = (k, sec, fn) => { if (!f[k] && T >= sec) { f[k] = true; fn(); } };
    const h0 = num(F0.heartsAt, 1.3), ev = num(F0.heartsEvery, 0.35), P = F0.portal || [1.6, 2.6];
    at('hearts', h0 - 0.2, () => emit({ type: 'hearts_shatter_all', n: d.n, everyMs: Math.round(ev * 1000), atMs: 200 }));
    while (d.lost < d.n && T >= h0 + ev * d.lost) { d.lost++; R.hearts = Math.max(0, R.hearts - 1); R.heartsLost++; }
    const u = clamp01((T - P[0]) / Math.max(0.1, P[1] - P[0]));
    g.open = T < P[0] ? 0.5 * smooth(clamp01((T - 0.2) / 0.8)) : 0.5 * (1 - smooth(clamp01((u - 0.55) / 0.45)));
    g.portal = u >= 1 ? 0 : clamp01((T - 0.4) / 0.6);
    g.flicker = u > 0 && u < 1 ? 0.5 - 0.5 * Math.cos(u * 3 * TAU) : 0;
    // he steps aside so the light dying in the gateway is seen, then back before the doors
    if (b && T >= h0 - 0.1) { b.py = b.y; b.y -= num(F0.aside, 85) * smooth(clamp01((T - h0 + 0.1) / 0.4)) * (1 - smooth(clamp01((T - num(F0.turnAt, 2.6) + 0.1) / 0.4))); }
    at('die', P[0], () => sfx('portal_die'));
    at('shut', P[0] + 0.85 * (P[1] - P[0]), () => { sfx('gate_shut'); addTrauma(0.2); });
    at('turn', num(F0.turnAt, 2.6), () => {
      if (b) b.duelPose = 'victory';
      compact(R.banners, q => q.kind !== 'caption');
      banner((typeof G.DATA.defeatCaption === 'function' && G.DATA.defeatCaption(R.worldId, d.bossId)) || fmt(F0.caption || '{NAME} HOLDS THE ROAD', { NAME: upper((bossDef(d.bossId) || {}).name || d.bossId) }), 'caption', 2);
    });
    if (b && f.turn) { b.duelPose = 'victory'; b.attack = null; }
  }
  /** One heart is gone. Opens the 'heart' modal (the UI plays the shatter, then calls resume()). */
  function loseHeart() {
    const d = R.death || (R.death = { kind: 'road', phase: 'fall', t: 0, fromId: R.runnerId, final: false });
    R.hearts = Math.max(0, R.hearts - 1);
    R.heartsLost++;
    const fin = R.hearts <= 0, short = d.kind !== 'road';
    d.phase = 'heart'; d.t = 0;
    if (short && fin && R.planState) R.planState[R.leg - 1] = 'lost';
    if (d.kind === 'boss' && R.boss) R.losses.push(lossOf(d, R.boss));      // this rival holds this stage now (ROAD_MEMORY.hold)
    openModal('heart', { hearts: R.hearts, final: fin, kind: d.kind, short });
    const hook = S.hooks && S.hooks.onEvent;
    R.modal.autoT = typeof hook === 'function' ? num(dget('HEARTS.watchdogSec', 3.7), 3.7) : num(dget('HEARTS.autoResumeSec', 2.4), 2.4);
    const ev = { type: 'heart_lost', hearts: R.hearts, heartsMax: R.heartsMax, final: fin, kind: d.kind, killedBy: R.killedBy, leg: R.leg, runnerId: R.runnerId, short };
    if (d.bossId) ev.bossId = d.bossId;
    emit(ev);
    checkpoint('heart');
  }
  function afterHeart() {
    const d = R.death;
    if (R.hearts <= 0 || !d) { endRun('death'); return; }
    if (d.kind === 'boss') startTakeover(); else resurrect();
  }
  /** C1.2: the runner rises again on the spot, at full health. */
  function resurrect() {
    const r = R.runner;
    R.death = Object.assign(R.death || {}, { kind: 'road', phase: 'rise', t: 0, boomed: false });
    r.hp = r.maxHp; r.status = {}; r.vulns = {}; r.vx = r.vy = 0; r.pushX = r.pushY = 0;
    r.unclamped = r.surging = r.dashing = false;
    r.invuln = Math.max(num(r.invuln, 0), num(dget('BOOM.invulnSec', 2.5), 2.5)); r.blinkHz = 10;
    R.burst = null; R.safeT = -99; R.killedBy = null; R.slowT = 0; R.slowMult = 1;
    R.rise = { t: 0, x: r.x, y: r.y };
    sfx('resurrect_rise');
    emit({ type: 'resurrect', x: r.x, y: r.y });
  }
  /** The boom: a ring from the runner that takes every foe, shot, warning and roadblock it reaches. It pays nothing. */
  function resurrectBoom() {
    const r = R.runner, B = dget('BOOM', EMPTY) || EMPTY, R0 = num(B.r, 1100);
    const inR = o => dist(o.x, o.y, r.x, r.y) <= R0;
    let n = 0;
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (!e.dead && !e.prop && !e.isBoss && !e.heartRunner && inR(e)) n++; }
    R.boom = { t: 0, x: r.x, y: r.y, r: 0, n, done: false };
    r.invuln = Math.max(num(r.invuln, 0), num(B.invulnSec, 2.5)); r.blinkHz = 10;
    R.incoming.length = 0; R.delayed.length = 0;
    const d = R.dir;
    d.pending = null; d.pendingCost = 0; d.budget = 0; d.surgeLeft = 0; d.pauseT = Math.max(num(d.pauseT, 0), num(B.spawnPauseSec, 1.2));
    R.boomRampT = 0;
    // the event in progress ends
    if (R.stormT > 0) R.stormT = Math.min(R.stormT, 0.5);
    R.ambushT = 0; R.stampede = null;
    if (marchOn()) marchSync(3);   // ROAD
    if (R.sirens) { R.sirens = null; sfxStop('siren_song'); sfxStop('atk_siren_song'); }
    flashSet(num(B.flash, 0.35), 0.35, '#FFF3C4');
    addTrauma(num(B.trauma, 0.55));
    hitstopAdd(num(B.hitstopSec, 0.09), 'finisher');
    sfx('resurrect_boom');
    banner(String(B.text || 'RISE!'), 'rise', 1.1);
    emit({ type: 'boom', x: r.x, y: r.y, n });
    updateBoom(0);
  }
  const BOOM_PROPS = ['roadblock', 'sirens_rock', 'siren'];
  function updateBoom(dt) {
    if (R.rise) { R.rise.t += dt; if (R.rise.t >= num(dget('BOOM.riseSec', 1.4), 1.4)) R.rise = null; }
    for (let i = 0; i < R.flung.length; i++) { const e = R.flung[i]; e._ft += dt; e.px = e.x; e.py = e.y; e.x += e._fvx * dt; e.y += e._fvy * dt; e.alt = num(e._falt, 0) + 260 * e._ft - 420 * e._ft * e._ft; }
    compact(R.flung, e => e._ft < 0.55);
    const q = R.boom;
    if (!q) return;
    const R0 = num(dget('BOOM.r', 1100), 1100), sec = Math.max(0.05, num(dget('BOOM.sec', 0.5), 0.5));
    q.t += dt;
    if (q.t > sec + 0.25) { R.boom = null; return; }
    q.r = R0 * clamp01(q.t / sec);
    if (q.done) return;
    q.done = q.t >= sec;
    const hitBy = o => dist(o.x, o.y, q.x, q.y) <= q.r;
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e.dead || e.isBoss || e.heartRunner || (e.prop && BOOM_PROPS.indexOf(e.id) < 0) || !hitBy(e)) continue;
      e.dead = true; e.noDrops = true; e.boomed = true;   // no kill, no XP, no coins, no threads
      if (R.flung.length < 24 && !e.prop) {
        const a = Math.atan2(e.y - q.y, Math.max(20, e.x - q.x));
        e._ft = 0; e._falt = num(e.alt, 0); e._fvx = 420 * Math.cos(a); e._fvy = 260 * Math.sin(a); R.flung.push(e);
      } else addEffect('dust', e.x, e.y, { life: 0.4, r: num(e.radius, 16) * 1.4, h: 8 });
    }
    compact(R.enemies, e => !e.dead);
    compact(R.eshots, p => !hitBy(p)); compact(R.tgs, p => !hitBy(p)); compact(R.zones, p => !hitBy(p)); compact(R.rings, p => !hitBy(p));
  }
  /** C1.3: the boss's rider jumps down and takes the runner's place on the road. */
  function startTakeover() {
    const d = R.death, b = R.boss, id = d.bossId, to = (bossDef(id) || {}).runner || id;
    d.phase = 'takeover'; d.t = 0; d.toId = to; d.named = false; d.carry = { slots: slotLevels() };
    if (b) { b.defeated = true; b.untargetable = true; b.attack = null; b.telegraph = 0; d.leap = d.k ? { x: d.k.x, y: d.k.y, run: true, scale: 1 } : { x: b.x, y: b.y, groundY: b.groundY, scale: num(b.scale, 1), run: b.mounted === false }; noteBoss(b); }   // BOSSES2 PA: after the betrayal he is on the road already
    if (R.duel) R.duel.phase = R.duel.phase === 'off' ? 'off' : 'finisher';
    lockBucket(false);
    warmRunnerSets(to);
    d.info = handoffInfo(d.fromId, to, d.carry, id);
    banner(d.info.captions.falls, 'caption', 1.4);
    emit({ type: 'takeover', from: d.fromId, to, bossId: id });
  }
  function openTakeoverCard(d) {
    d.phase = 'card'; d.t = 0;
    openModal('handoff', d.info);
    const h = S.hooks && S.hooks.onHandoff;
    if (typeof h === 'function' && !R.debugAuto) safe('hooks.onHandoff', h, S.hooks, d.info);
    else R.modal.autoT = R.debugAuto ? 0.3 : num(dget('HANDOFF.autopilotConfirmSec', 2.5), 2.5);
    autoCard();
  }
  function handoffInfo(from, to, carry, bossId) {
    const fdef = runnerDef(from) || {}, tdef = runnerDef(to) || {};
    const kit = [];
    ['A', 'B', 'C', 'D'].forEach(sl => {
      const old = carry.slots[sl];
      const nid = tdef.slots ? tdef.slots[sl] : null;
      let lvl = old ? old.level : 0, evo = false;
      if (sl === 'A') { lvl = Math.max(1, lvl); if (old && old.evolved) { lvl = 5; evo = true; } lvl = Math.min(5, lvl + num(oathFx(to).slotABonus, 0)); }
      kit.push({ slot: sl, from: old ? { id: old.id, level: old.level, evolved: !!old.evolved } : null, to: nid ? { id: nid, level: lvl, evolved: evo } : null });
    });
    const nb = Object.keys(R.blessings).filter(k => R.blessings[k] > 0).length;
    const mom = n => Math.round(100 * (G.DATA.momentum ? G.DATA.momentum(n) : 0.05 * n));
    return {
      kind: 'takeover', from, to, bossId, leg: R.leg, nextLeg: R.leg + 1, hearts: R.hearts, heartsMax: R.heartsMax,
      lines: { freed: '', betray: '' },   // PLAYTEST2 item 2: no quotes at the hand-off (the field stays)
      captions: { falls: fmt(dget('HANDOFF.captionFalls', '{NAME} IS OUT.'), { NAME: upper(fdef.name || from) }), takes: fmt(dget('HANDOFF.captionTakes', '{NAME} RUNS FOR OLYMPUS!'), { NAME: upper(tdef.name || to) }) },
      kit, firstTurningEver: R.runsPlayed === 0 && R.chain.length <= 1,
      // no boss was beaten: the chain and the momentum stay as they are
      summary: { level: R.level, blessings: nb, coins: Math.floor(R.coins), chain: Math.round(chainMult() * 10) / 10, chainNext: Math.round(chainMult() * 10) / 10, momentum: mom(R.turnings) },
    };
  }
  /** C1.3 "What carries over": the runner is now the boss who beat them, at the start of the next stage. */
  function becomeBoss(id) {
    const d = R.death || EMPTY, B = bossDef(id), to = (B && B.runner) || id, r = R.runner;
    if (!runnerDef(to)) { endRun('death'); return; }
    if (R.boss) { noteBoss(R.boss); dropBoss(R.boss); }
    if (R.planState) R.planState[R.leg - 1] = 'lost';
    if (R.met.indexOf(to) < 0) R.met.push(to);
    if (R.chainSpans.length) R.chainSpans[R.chainSpans.length - 1].to = R.distance;
    R.chain.push(to);
    R.chainSpans.push({ id: to, from: R.distance, to: null });
    const carry = d.carry || { slots: slotLevels() }, x = r.x, y = r.y;
    clearStage();
    r.unclamped = r.surging = r.dashing = false;
    takeReins(to, carry);
    const x1 = r.x;
    r.x = r.px = x; r.y = r.py = y;   // the lane is kept; x eases back to the start position
    if (Math.abs(x - x1) > 8) R.tapMove = { x: x1, y, t0: R.t, qx: x, qy: y, qt: R.t, auto: true };
    r.invuln = num(dget('TAKEOVER.invulnSec', 3), 3);
    r.blinkHz = num(dget('HANDOFF.blinkHz', 8), 8);
    if (R.ability) R.ability.charge = 1;
    R.death = null; R.runnerDead = false; R.killedBy = null; R.slowT = 0; R.slowMult = 1;
    R.modal = null;
    nextStage();
    syncShades(0);
    checkpoint('stage');
  }
  function addShade(rid, wid, level, evolved) {
    const mx = num(dget('SHADES.max', 3), 3);
    const sh = { runnerId: rid, w: makeWeapon(wid, level, evolved, { rid, noVariant: true }), runner: newRunner(), world: null, bobPh: R.rng() * TAU, riseT: 0 };
    sh.runner.id = rid; sh.runner.isShade = true; sh.runner.stats = {}; sh.runner.traitFx = {};
    sh.w.timer = 0.6;
    sh.w.origin = sh.runner; sh.w.shade = true;
    sh.world = makeShadeWorld(sh);
    sh.atkT = 0; sh.atkStep = 0; sh.fireN = 0; sh.aoT = 0;
    R.shades.unshift(sh);
    warmGhost(rid);
    while (R.shades.length > mx) { const old = R.shades.pop(); compact(R.allies, a => a._shade !== old); }
    syncShades(0);
    resetWeapon(sh.w, sh.world);
    return sh;
  }
  function makeShadeWorld(sh) {
    const sw = Object.create(W);
    sw.runner = sh.runner;
    sw.isShade = true;
    sw.shade = sh;
    sw.addProjectile = function (p) {
      if (!p) return p;
      if (p.hostile) return enemyShot(p);
      p._shade = sh;
      if (sh.w.def && sh.w.def.alwaysOn) p.hitCooldown = num(p.hitCooldown, 0.4) * num(dget('SHADES.alwaysOnRehitMult', 1.5), 1.5);
      return addPlayerProjectile(p, sw);
    };
    sw.damage = function (e, amount, opts) { return dealDamage(e, amount, opts, sh.runner.stats, sw); };
    sw.addAlly = function (a) {
      if (!a) return a;
      let n = 0;
      for (let i = 0; i < R.allies.length; i++) if (R.allies[i]._shade === sh && !R.allies[i].dead) n++;
      if (n >= num(dget('SHADES.summonMax', 1), 1)) { a.life = 0; a.dead = true; return a; }
      a._shade = sh;
      return addAlly(a, sw);
    };
    sw.sfx = function (name, opts) { sfx(name, Object.assign({}, opts || {}, { vol: num(opts && opts.vol, 1) * 0.45 })); };
    sw.heal = function () { return 0; };
    sw.shield = function () { };
    return sw;
  }
  /** PLAYTEST2 §1.3: the few strike / cast frames a Shade shows, built when it joins. */
  function warmGhost(id) {
    if (!HAS_DOM || !G.ART || typeof G.ART.warmRunner !== 'function') return;
    const px = Math.round(num(S.lay && S.lay.kR, 1) * 0.9 * S.dpr * 4) / 4;
    safe('ART.warmRunner', G.ART.warmRunner, G.ART, id, 'ghost', px, 'back');
  }
  /** PLAYTEST2 §1.2: a Shade has one position, its sim runner's, in a slot beside and a little ahead of the live runner. Weapons fire
   *  from it, sounds pan from it and it is drawn at it. Lateral distance lost at the road's edge becomes extra forward distance. */
  function syncShades(dt) {
    const r = R.runner, road = V();
    const offs = dget('SHADES.offsets', null) || [{ x: 30, y: 46 }, { x: 30, y: -46 }, { x: 64, y: 72 }];
    const m0 = num(dget('SHADES.laneMargin', 4), 4), y0 = num(road.roadTop, 300) + m0, y1 = num(road.roadBottom, 510) - m0;
    const base = num(R.cfgStats.shadeMult, num(dget('SHADES.damageBase', 0.3), 0.3));
    for (let i = 0; i < R.shades.length; i++) {
      const sh = R.shades[i];
      if (sh.join) { sh.join.t += dt; if (sh.join.t >= sh.join.sec) { sh.riseT = sh.join.run ? 1 : 0; sh.join = null; } }
      sh.riseT = Math.min(1, sh.riseT + dt * 2);
      const sr = sh.runner;
      sr.px = sr.x; sr.py = sr.y;
      const o = offs[i], ox = typeof o === 'number' ? o : num(o && o.x, 30 + 34 * Math.floor(i / 2)), oy = typeof o === 'number' ? 0 : num(o && o.y, i % 2 ? -46 : 46);
      const wy = r.y + oy, ty = clamp(wy, y0, y1), tx = r.x + ox + num(dget('SHADES.edgeForward', 0.8), 0.8) * Math.abs(wy - ty);
      if (!(dt > 0) || dist(sr.x, sr.y, tx, ty) > 200) { sr.x = tx; sr.y = ty; sr.px = tx; sr.py = ty; }
      else { const k = 1 - Math.exp(-num(dget('SHADES.follow', 9), 9) * dt); sr.x += (tx - sr.x) * k; sr.y = clamp(sr.y + (ty - sr.y) * k, y0, y1); }
      if (sh.atkT > 0) sh.atkT = Math.max(0, sh.atkT - dt);
      sr.vx = r.vx; sr.vy = r.vy; sr.hp = r.hp; sr.maxHp = r.maxHp; sr.facing = 1; sr.invuln = 99; sr.radius = r.radius;
      Object.assign(sr.stats, r.stats);
      let m = Math.min(num(dget('SHADES.damageMax', 0.7), 0.7), base);
      if (oathLevel(sh.runnerId) >= 3) m *= num(dget('OATH_LEVELS.2.shadeDamageMult', 2), 2);
      sr.stats.shadeMult = m;
      sr.stats.damageMult = r.stats.damageMult * m;
      sr.stats.cooldownMult = r.stats.cooldownMult * num(dget('SHADES.cdMult', 1.5), 1.5);
    }
  }
  /* ================================================================== RESUME: a run that can be picked up again */
  function RSM(k, d) { return num(dget('RESUME.' + k, d), d); }
  /** A moment worth keeping: the UI stores a snapshot (stage start, every milestone, before a boss, a heart lost, the end). */
  function checkpoint(why) { if (R && !R.prologue && !R.ended) emit({ type: 'checkpoint', why }); }
  // plain numbers and flags of R that go over as they are
  const RS_NUM = ['hurtDist', 'jumpClears', 'timeSec', 'distance', 'level', 'xp', 'coins', 'kills', 'turnings', 'rerolls', 'revives', 'revivesUsed', 'heartsGained', 'milestoneNext', 'mercyUsed', 'abilityUses', 'amphoraT', 'oasisRegenT',
    'fate', 'fateDry', 'fateSpawned', 'fateFlushed', 'pickN', 'pickDry', 'pickSpawned', 'pickTaken', 'foxAt', 'foxEnd', 'foxDryLegs', 'foxDryKey', 'foxLegN', 'foxSpawns', 'foxCatches', 'foxEscapes', 'marchTorn'];   // marchTorn: ROAD
  const RS_FLAG = ['cheatDeathUsed', 'mercyMinHp', 'firstLevelUpDone', 'bossIntroSeen', 'foxPending', 'foxCarry', 'roadJumpTip'];
  const RS_OBJ = ['tally', 'blessings', 'coinsBy', 'fateBy', 'fateLeg', 'healed', 'holds'];
  const RS_LIST = ['forms', 'losses', 'chain', 'chainSpans', 'met', 'plan', 'planState', 'beaten'];
  const plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
  function packOffer(o, choices) {
    const q = plain(Object.assign({}, o, { ready: null }));
    if (choices) q.ready = { cards: plain(choices.slice()), x: { reason: choices.reason, due: !!choices.due, betrayersDue: !!choices.betrayersDue, blessingsOnly: !!choices.blessingsOnly, takeCoins: num(choices.takeCoins, 0) } };
    else if (o.ready) q.ready = plain(o.ready);
    return q;
  }
  /** The cards that were on the table when the run was cut short: the same ones, never new ones (new ones only if this build lost one). */
  function readyCards(offer) {
    const q = offer.ready;
    offer.ready = null;
    const known = (c) => c && (c.kind === 'heal' || c.kind === 'coins' || (c.kind === 'evolve' ? !!weaponDef(c.base) : c.kind === 'blessing' ? !!blessingDef(c.id) : !!weaponDef(c.id)));
    if (!Array.isArray(q.cards) || !q.cards.length || !q.cards.every(known)) return genChoices(offer);
    const out = Object.assign(q.cards.slice(), q.x);
    out.rerolls = R.rerolls;
    return out;
  }
  /** What is still lying on the road counts as picked up: it comes to the purse when the run goes on. */
  function onGround() {
    const g = { coins: {}, xp: 0, heal: 0, fate: 0, skeins: 0, urns: 0, bossUrns: 0 };
    for (let i = 0; i < R.pickups.length; i++) {
      const p = R.pickups[i], v = num(p.value, 0);
      if (p.dead) continue;
      if (p.fate) g[p.skein ? 'skeins' : 'fate'] += Math.max(0, Math.floor(v));
      else if (p.coin) { const b = p.bucket || 'enemies'; g.coins[b] = num(g.coins[b], 0) + v * Math.max(0, num(traitFx().coinMult, 1)); }
      else if (p.xp) g.xp += v;
      else if (p.health) g.heal += v;
      else if (p.urn) g[p.bossUrn ? 'bossUrns' : 'urns']++;
    }
    return g;
  }
  /** What the run has earned that is not in its purse yet, {coins, fate}: the loot on the road and what a win still counts up; with the last boss
   *  down also the coins for the cards nobody opens any more (as finishVictory pays them; the prize of the clear itself is the bank's). Reads only. */
  function owed() {
    const o = { coins: 0, fate: 0 };
    if (!R || R.prologue || R.ended) return o;
    o.coins = R.coins - Math.floor(R.coins);      // the HUD shows whole ones
    const g = onGround(), tr = R.turning;
    for (const k in g.coins) o.coins += num(g.coins[k], 0);
    o.fate = g.fate + g.skeins;
    if (tr) o.coins += Math.max(0, num(tr.bonusLeft, 0)) + Math.max(0, num(tr.fountainLeft, 0));
    if (tr && tr.final) {
      let n = R.offers.length + R.urns.length + g.urns + g.bossUrns, L = R.level, xp = R.xp + g.xp * num(R.runner.stats.xpMult, 1);
      for (let i = 0; i < 200 && xp >= xpToNext(L); i++) { xp -= xpToNext(L); L++; n++; }      // the levels in the loot are cards too
      o.coins += n * takeCoinsAmount();
    }
    return o;
  }
  /** Thrown at a boss and not landed yet: the page may close in between, and then the charge is still his. */
  function ultInAir() {
    const q = R.ultLand, b = R.boss;
    return !!(q && b && !b.defeated && b.uid === q.uid && R.t - q.t < 2 && b.hp >= q.hp && R.runner.hp <= q.me);
  }
  /**
   * The run as plain data, at any moment. It only reads: no draw from a random stream, no event.
   *   false: there is nothing to come back to (the run is over, or its last heart is going)
   *   null:  a win is playing; the last snapshot stands (settle() ends the scene first when the page is closing)
   * A boss fight is stored as the road just before him plus his health. A death under way has already cost its heart.
   */
  function snapshot() {
    if (!R || R.prologue) return null;
    if (R.ended || R.victory || R.forceDeath) return false;
    if (R.turning) return R.turning.final ? false : null;
    tallyClean();                                              // the unhurt stretch under way counts up to this moment
    const d = R.death, b = R.boss, r = R.runner, m = R.modal;
    let hearts = R.hearts, lost = R.heartsLost, hp = r.hp, after = null, boss = R.resumeBoss || null;
    if (d) {
      if (d.final) return false;
      if (d.phase === 'fall' || d.phase === 'kill') { hearts--; lost++; }   // the heart that is about to break
      if (hearts <= 0) return false;
      hp = null;   // he rises, or the boss takes over: at full health
      if (d.kind === 'boss') after = { boss: d.bossId, last: plain(b ? { id: b.id, hp: num(b.maxHp, 0), dmg: num(b.damage, 0) / num(b.fairK, 1) } : R.lastBoss) };
    } else if (R.stage === 'boss' && b) boss = { id: b.id, frac: clamp01(b.hp / Math.max(1, b.maxHp)), t: num(b.fightT, 0), dkm: num(b.dkm, 0) };
    const offers = R.offers.map((o) => packOffer(o)), open = m && m.type === 'levelup' && m.data ? m.data : null;
    if (open) offers.unshift(packOffer(open.offer, open.choices));
    const cfg = Object.assign({}, R.cfg);
    ['settings', 'autopilot', 'arrive', 'charm', 'resume', 'prologue', 'seed'].forEach((k) => { delete cfg[k]; });
    // relics as id and refinement only: cfgVariant() adds the rest from the data of the build the run goes on in
    const rel = {};
    for (const k in cfg.variants || EMPTY) { rel[k] = {}; ['attack', 'special'].forEach((q) => { const v = (cfg.variants[k] || EMPTY)[q]; if (v) rel[k][q] = typeof v === 'string' ? v : { id: v.id, refine: num(v.refine, 0) }; }); }
    cfg.variants = rel;
    const s = {
      cfg: plain(cfg), seed: R.seed, worldId: R.worldId, startRunner: R.startRunner, runnerId: R.runnerId, leg: R.leg, hearts, heartsLost: lost, hp,
      // never closer to the boss than bossLead: his warning, his face and the first dodge need the time
      legRoad: Math.round(Math.max(0, Math.min(R.stage === 'road' ? R.legRoad : R.legLen, R.legLen - RSM('bossLead', 60))) * 100) / 100,
      events: plain(R.events), lastEventType: R.lastEventType, offering: R.offering, oathSlotA: plain(R.oathSlotA), opener: R.opener, lastBoss: plain(R.lastBoss),
      weapons: R.weapons.map((w) => ({ id: w.id, level: w.level, evolved: !!w.evolved })), charge: (R.ultSeq && !R.ultSeq.fired) || ultInAir() ? 1 : num(R.ability && R.ability.charge, 0),
      shades: R.shades.map((q) => ({ runnerId: q.runnerId, id: q.w.id, level: q.w.level, evolved: !!q.w.evolved })),
      offers, urns: R.urns.map((o) => packOffer(o)), offerDelay: num(R.offerDelay, 0), roadTime: num(R.dir.roadTime, 0), scrollX: num(R.scrollX, 0),
      rng: [R.rng, R.healthRng, R.fateRng].map((f) => (typeof f.get === 'function' ? f.get() : 0)), ground: onGround(), boss: after ? null : boss, after, n: {}, f: {}, o: {}, l: {},
    };
    RS_NUM.forEach((k) => { s.n[k] = num(R[k], null); });
    if (!after) s.n.distance = num(R.distance, 0) - Math.max(0, (R.stage === 'road' ? num(R.legRoad, 0) : R.legLen) - s.legRoad);      // the last metres up to a boss are run again: they count once (those of his fight stay)
    RS_FLAG.forEach((k) => { s.f[k] = !!R[k]; });
    RS_OBJ.forEach((k) => { s.o[k] = plain(R[k]); });
    RS_LIST.forEach((k) => { s.l[k] = plain(R[k]); });
    s.l.losses = plain(lossesOut());
    // ONE MORE RUN: a streak goes on where it stood (as after a pause), a surge comes back under the same number, a best passed is not passed twice
    s.o.streak = { n: d ? 0 : R.streak.n, best: R.streak.best }; s.o.surge = { rank: R.surge.rank, felled: R.surge.felled }; s.f.bestPassed = R.bestMark.passed;
    if (foxAlive()) s.f.foxCarry = true;   // as when a boss sends it off: it comes again on the next stage
    // a gift still ahead on the road, or held back by the bridge, was not had yet: it comes once more (a used one never does)
    const again = (id) => { for (let i = s.events.length - 1; i >= 0; i--) if (s.events[i].id === id && s.events[i].fired) { s.events[i].fired = false; return; } };
    if (R.heldEvent) again(R.heldEvent);
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e.prop && HELD_EVENTS[e.id] && !e.dead && !e.used && !(e.life <= 0) && e.x > r.x) again(e.id); }
    return s;
  }
  /** Can this build go on from that data? Every id must still exist and every count be in range. */
  function snapOk(s) {
    const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), all = (L, f) => Array.isArray(L) && L.every(f), pos = (v) => num(v, -1) >= 0;
    if (!obj(s) || ![s.cfg, s.n, s.f, s.o, s.l, s.ground].every(obj) || !(num(s.seed, 0) > 0)) return false;
    const w = (dget('WORLDS', []) || []).find((x) => x.id === s.worldId);
    const n = w ? Math.max(1, num(w.stages, 5)) : 0;
    if (!n || !runnerDef(s.startRunner) || !runnerDef(s.runnerId)) return false;
    if (!(s.leg >= 1 && s.leg <= n && s.leg === Math.floor(s.leg)) || !pos(s.legRoad) || !pos(s.n.distance) || !pos(s.n.timeSec) || !pos(s.n.coins) || !pos(s.n.kills) || !pos(s.n.fate) || !(s.n.level >= 1) || !(s.n.milestoneNext > 0)) return false;
    if (!(s.hearts >= 1 && s.hearts <= num(dget('HEARTS.max', 3), 3)) || (s.hp !== null && !(num(s.hp, 0) > 0))) return false;
    if (!all(s.l.plan, (id) => !!bossDef(id)) || s.l.plan.length < s.leg || !all(s.l.planState, () => true) || !all(s.l.beaten, (id) => !!bossDef(id))) return false;
    if (!all(s.l.chain, (id) => !!runnerDef(id)) || !s.l.chain.length || !all(s.l.chainSpans, (q) => obj(q) && !!runnerDef(q.id)) || !all(s.l.met, (id) => typeof id === 'string')) return false;
    if (!Object.values(s.cfg.variants || {}).every((v) => obj(v) && Object.values(v).every((q) => !!dget('VARIANTS.' + (q && q.id ? q.id : q), null)))) return false;
    if (!all(s.weapons, (q) => obj(q) && !!weaponDef(q.id)) || !s.weapons.length || !all(s.shades, (q) => obj(q) && !!runnerDef(q.runnerId) && !!weaponDef(q.id))) return false;
    if (!obj(s.o.blessings) || !Object.keys(s.o.blessings).every((id) => !!blessingDef(id)) || !all(s.offers, obj) || !all(s.urns, obj) || !all(s.events, (e) => obj(e) && !!dget('EVENTS.' + e.id, null)) || !all(s.rng, pos)) return false;
    return !(s.boss && !bossDef(s.boss.id)) && !(s.after && (!bossDef(s.after.boss) || !runnerDef((bossDef(s.after.boss) || {}).runner || s.after.boss)));
  }
  /** The page is going away: a win that is playing ends now, so that what is stored starts at the next stage. */
  function settle() {
    if (!R || R.ended || R.prologue || !R.turning || R.turning.final) return false;
    for (let i = 0; i < R.pickups.length; i++) R.pickups[i].mag = true;   // the victor's spoils fly to the runner
    finishWin();
    return true;
  }
  /** startRun({resume}): R is fresh from the literal in startRun; everything the snapshot holds goes back, then the road goes on. */
  function restoreRun(s) {
    if (!snapOk(s)) throw new Error('the snapshot does not fit this build');
    const r = R.runner, copy = plain(s);
    // what was earned and used (before takeReins: its stats read the stage, the blessings and the momentum)
    RS_NUM.forEach((k) => { R[k] = num(copy.n[k], R[k]); });
    RS_OBJ.forEach((k) => { if (copy.o[k]) R[k] = Object.assign(R[k] && typeof R[k] === 'object' ? R[k] : {}, copy.o[k]); });
    RS_LIST.forEach((k) => { if (Array.isArray(copy.l[k])) R[k] = copy.l[k]; });
    { const k = R.streak, q = copy.o.streak || EMPTY, g = copy.o.surge || EMPTY; k.n = Math.max(0, num(q.n, 0)); k.best = Math.max(k.n, num(q.best, 0)); k.tier = streakTier(k.n); k.more = streakMore(k.n); k.left = num(SK('windowSec', 2.5), 2.5);
      R.surge.rank = Math.max(0, num(g.rank, 0)); R.surge.felled = Math.max(0, num(g.felled, 0)); R.bestMark.passed = !!copy.f.bestPassed; }
    R.hearts = Math.min(copy.hearts, R.heartsMax); R.heartsLost = num(copy.heartsLost, 0);
    R.leg = copy.leg; R.opener = copy.opener || null; R.lastBoss = copy.lastBoss || null; W.lastBoss = R.lastBoss;
    // the road: the same stage, the same events, the same fox
    R.biome = biomeFor(R.leg);
    R.legLen = G.DATA.legLength ? G.DATA.legLength(R.leg, R.firstRunEver) : R.legLen;
    R.legRoad = Math.min(num(copy.legRoad, 0), R.legLen); R.legStart = R.distance - R.legRoad;
    { const q = num(R.marchTorn, 0); marchSheet(R.leg); R.marchTorn = R.march.torn = q; if (marchOn()) marchSync(3); }   // ROAD: the same sheet, the banners he broke; what is still 3 s away comes
    R.events = copy.events; R.lastEventType = copy.lastEventType || null; R.foxLegKey = String(R.leg);
    R.scrollX = R.scrollXPrev = R.scrollXDraw = num(copy.scrollX, 0);
    // who runs, with what
    takeReins(copy.runnerId, null);
    R.allies.length = 0; R.pshots.length = 0; R.weapons.length = 0;
    copy.weapons.forEach((w) => { R.weapons.push(makeWeapon(w.id, w.level, !!w.evolved)); });
    equipVariants(copy.runnerId); sortWeapons(); markButtons();
    for (let i = 0; i < R.weapons.length; i++) resetWeapon(R.weapons[i], W);
    for (let i = copy.shades.length - 1; i >= 0; i--) { const q = copy.shades[i]; addShade(q.runnerId, q.id, q.level, !!q.evolved).riseT = 1; }
    RS_FLAG.forEach((k) => { R[k] = !!copy.f[k]; });   // after takeReins, which clears firstLevelUpDone
    R.oathSlotA = copy.oathSlotA; R.offering = copy.offering;
    R.statsDirty = true; computeStats();
    r.hp = copy.hp === null ? r.maxHp : clamp(copy.hp, 1, r.maxHp);
    r.invuln = RSM('invulnSec', 3); r.blinkHz = num(dget('HANDOFF.blinkHz', 8), 8);
    if (R.ability) R.ability.charge = clamp01(num(copy.charge, 0));
    R.offers = copy.offers; R.urns = copy.urns; R.offerDelay = Math.max(0.6, num(copy.offerDelay, 0));
    R.dir.rampT = 0; R.dir.roadTime = num(copy.roadTime, 0);
    [R.rng, R.healthRng, R.fateRng].forEach((f, i) => { if (typeof f.set === 'function') f.set(copy.rng[i]); });   // last: building the kit draws from them
    R.pickLastT = R.t;      // no ambrosia sooner than its usual gap, however often the run is cut
    R.resumeBoss = copy.boss || null;
    R.plannedBoss = R.plan[R.leg - 1] || null;
    creditGround(copy.ground);
    resetDuel();
    syncShades(0);
    syncWorld(0);
    try { CAM().snap(R); } catch (err) { warn('CAM.snap', err); }
    if (G.SFX && typeof G.SFX.setWorld === 'function') safe('SFX.setWorld', G.SFX.setWorld, G.SFX, R.worldId);
    music('run');
    musicState();
    warmWorld();
    if (HAS_DOM && G.ART && typeof G.ART.warmBiome === 'function') safe('ART.warmBiome', G.ART.warmBiome, G.ART, R.biome.id);
    S.acc = 0;
    emit({ type: 'biome', biomeId: R.biome.id });
    emitBossPlanned();
    // beaten by the boss as the page closed: the card that says who runs on comes first
    if (copy.after) {
      R.lastBoss = copy.after.last; W.lastBoss = R.lastBoss;
      if (R.planState) R.planState[R.leg - 1] = 'lost';
      const id = copy.after.boss, to = bossDef(id).runner || id, dd = R.death = { kind: 'boss', phase: 'card', t: 0, bossId: id, fromId: R.runnerId, toId: to, killId: null, final: false, skipped: false, carry: { slots: slotLevels() } };
      r.hp = 0;
      dd.info = handoffInfo(R.runnerId, to, dd.carry, id);
      openTakeoverCard(dd);
    }
  }
  function creditGround(g) {
    for (const k in g.coins) addCoins(num(g.coins[k], 0), k);
    if (g.xp > 0) addXp(g.xp);
    if (g.heal > 0) { R.pickTaken++; healRunner(g.heal * R.runner.maxHp, { source: 'pickup' }); }
    ['fate', 'skeins'].forEach((k) => { const v = Math.max(0, Math.floor(num(g[k], 0))); if (v) { R.fate += v; R.fateBy[k === 'skeins' ? 'bosses' : 'enemies'] += v; } });
    for (let i = 0; i < num(g.bossUrns, 0); i++) queueOffer({ type: 'urn' });
    for (let i = 0; i < num(g.urns, 0); i++) collect({ urn: true, value: 0 });
  }

  /* ================================================================== modals (pause, level-up, boss intro, hand-off) */
  function openModal(type, data) {
    R.modal = { type, t: 0, data: data || null, autoT: null, lockT: num(dget('CONTROLS.cardInputLockSec', 0.35), 0.35) };
    S.acc = 0;
    if (S.drag) S.drag = null;
    clearButtons();
    if (type === 'boss_intro') {
      const hook = S.hooks && S.hooks.onEvent;
      R.modal.autoT = typeof hook === 'function' ? null : num(dget(data && data.final ? 'BOSS_RULES.finalIntroSec' : 'BOSS_RULES.introSec', 1.5), 1.5);
    }
  }
  function closeModal() { if (R) { R.modal = null; S.acc = 0; } }
  function resume() {
    if (!R || !R.modal) return;
    const m = R.modal;
    if (m.type === 'pause') { closeModal(); refreshSettings(99); return; }
    if (m.type === 'boss_intro') { closeModal(); R.bossIntroSeen = true; duelEnter(); takeUpAgain(); return; }
    if (m.type === 'handoff') { const id = m.data && m.data.bossId; closeModal(); compact(R.banners, q => q.kind !== 'caption'); becomeBoss(id); return; }   // the card has said who runs on: the caption does not stay over the name and the region that come now
    if (m.type === 'heart') { closeModal(); afterHeart(); return; }   // rise, take over, or the run is over
    // a level-up is resolved by applyChoice, not by resume
  }
  function pause() {
    if (!R || R.ended || R.modal || (busySeq() && !R.cut)) return false;   // BOSSES2 PA: a duel scene can be paused
    openModal('pause');
    return true;
  }

  /* ================================================================== visual effects, damage numbers, shake (DESIGN §14.6) */
  function fxCap() { return S.phone ? num(dget('CAPS.particles.phone', 150), 150) : num(dget('CAPS.particles.desktop', 250), 250); }
  function addEffect(kind, x, y, s) {
    if (!R || !kind) return null;
    s = s || EMPTY;
    const cap = fxCap();
    if (R.fx.length >= cap) R.fx.splice(0, R.fx.length - cap + 1); // oldest recycled
    const e = { kind: String(kind), x: num(x, 0), y: num(y, 0), age: 0, life: Math.max(0.05, num(s.life, num(s.sec, 0.4))), s: {}, follow: s.follow || null, seed: (R.uid++ * 2654435761) >>> 0 };
    for (const k in s) if (k !== 'follow' && k !== 'on') e.s[k] = s[k];
    e.s.seed = e.seed;
    if (e.follow) { e.fx = num(s.fx, 0); e.fy = num(s.fy, 0); }
    if (R.boss && !s.ground && !s.hostile) e.on = stuckTo(e.x, e.y, num(s.h, 0), e.follow && e.follow.isBoss ? e.follow : s.on || null);   // ANIM D6
    R.fx.push(e);
    const FL = R.fxLog || (R.fxLog = []);
    FL.push({ kind: e.kind, t: R.t });
    if (FL.length > 96) FL.splice(0, FL.length - 96);
    return e;
  }
  function updateEffects(dt) {
    const L = R.fx;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      e.age += dt;
      if (e.follow && !e.follow.dead) { e.x = e.follow.x + e.fx; e.y = e.follow.y + e.fy; }
      if (e.s.vy) e.y += num(e.s.vy, 0) * dt;
      if (e.s.vx) e.x += num(e.s.vx, 0) * dt;
      if (e.s.scroll) e.x -= R.scroll * dt;
      if (e.age >= e.life) e.dead = true;
    }
    compact(L, e => !e.dead);
  }
  /** style: 'hit' | 'crit' | 'poison' | 'burn' | 'heal' | 'taken' | 'miss' | 'text'. */
  /** h: extra height (world units) above the point's own altitude; numbers draw at project(x, lat, alt + 46 + h + rise). */
  function damageNumber(x, y, v, style, text, h, on) {
    if (!R) return;
    const cap = num(dget('UI.damageNumbers.max', num(dget('CAPS.damageNumbers', 40), 40)), 40);
    if (R.nums.length >= cap) R.nums.shift();
    let txt = text;
    if (txt == null) {
      if (style === 'miss') txt = 'MISS';
      else {
        const n = Math.max(0, num(v, 0));
        txt = n >= 10000 ? (Math.round(n / 100) / 10) + 'k' : n >= 10 ? String(Math.round(n)) : String(Math.max(1, Math.round(n)));
        if (style === 'heal') txt = '+' + txt;
        if (style === 'taken') txt = '\u2212' + txt;
      }
    }
    R.nums.push({ x: num(x, 0) + (R.rng() - 0.5) * 10, y: num(y, 0), h: num(h, 0), rise: 0, t: 0, life: num(dget('UI.damageNumbers.sec', 0.6), 0.6) * (style === 'crit' ? 1.3 : 1), text: String(txt), style: style || 'hit', on: R.boss ? stuckTo(num(x, 0), num(y, 0), num(h, 0), on || null) : null });
  }
  function updateNumbers(dt) {
    const rise = num(dget('UI.damageNumbers.rise', 40), 40);
    for (let i = 0; i < R.nums.length; i++) {
      const n = R.nums[i];
      n.t += dt;
      n.rise += rise / Math.max(0.1, n.life) * dt;
      if (n.t >= n.life) n.dead = true;
    }
    compact(R.nums, n => !n.dead);
  }
  /** A word over the road (a rank reached, the line breaking): like floatText, but larger, in its own colour, and without a call to R.rng(). */
  function roadWord(text, x, y, color, size, sec, h) { if (R && text) R.nums.push({ x, y, h: num(h, 60), rise: 0, t: 0, life: num(sec, 1), text: String(text), style: 'text', k: num(size, 1.6), color, seed: 0 }); }
  function floatText(text, x, y, style, h) { damageNumber(x, y, 0, style || 'text', String(text), h); }
  function addTrauma(a) { if (R) R.trauma = Math.min(1, R.trauma + Math.max(0, num(a, 0))); }

  /* ================================================================== epic fight feel (RESTYLE §5) */
  const BUDGETED = { normalHit: 1, heavyHit: 1, crit: 1, kill: 1, bossHit: 1, combo: 1 };
  function budgeted(row) { const L = dget('JUICE.budgetedRows', null); return Array.isArray(L) ? L.indexOf(row) >= 0 : !!BUDGETED[row]; }
  function jv(tab, row, d) { return num(dget('JUICE.' + tab + '.' + row, d), d); }
  /** Trauma from the regular-hit rows comes out of a budget that refills at regularTraumaPerSec (flood limit). */
  function regularTrauma(a) {
    if (!R || !(a > 0)) return;
    const take = Math.min(a, Math.max(0, R.trBudget));
    R.trBudget -= take;
    addTrauma(take);
  }
  /** Hit-stop never adds up (max, capped) and waits hitstopCooldown after the last one unless the row is exempt. */
  function hitstopAdd(v, row) {
    if (!R || !(v > 0)) return;
    const exempt = (dget('JUICE.hitstopCooldownExempt', ['specialFirst', 'ultCast', 'phase', 'finisher']) || []).indexOf(row) >= 0;
    if (!exempt && R.hitstop <= 0 && S.clock < R.hsEnd + num(dget('JUICE.hitstopCooldown', 0.15), 0.15)) return;
    const cap = num(dget('JUICE.hitstopCap', 0.2), 0.2);
    const nv = Math.min(cap, Math.max(R.hitstop, v));
    if (nv > R.hitstop) { R.hitstop = nv; R.hsEnd = S.clock + nv; }
  }
  /** Zoom punch: a kick of the critically damped zoom spring toward 1, scaling about a screen focus (CSS px). */
  function zoomPunch(amount, fx, fy) {
    if (!R || !(amount > 0) || S.reducedMotion || setting('shake', 'on') === 'off') return;
    R.zoomVel += amount * num(dget('JUICE.zoom.punchVel', 14), 14);
    if (fx != null) { R.zoomFx = fx; R.zoomFy = fy; }
  }
  /** A held zoom shape: Z goes to peak and eases back to 1 over sec (boss intro, finisher), focus on a world thing. */
  function zoomHold(peak, sec, focus) {
    if (!R || !(peak > 1) || S.reducedMotion || setting('shake', 'on') === 'off') return;
    R.zoomHold = { peak, sec: Math.max(0.05, num(sec, 1)), t: 0, focus: focus || null };
  }
  function flashSet(alpha, sec, color) {
    if (!R || !(alpha > 0) || !flashesOn()) return;
    if (alpha >= R.flash) { R.flash = alpha; R.flashCol = color || '#FFFFFF'; R.flashRate = alpha / Math.max(0.05, num(sec, 0.3)); }
  }
  function slowSet(mult, sec) {
    if (!R || !(sec > 0)) return;
    if (R.slowT <= 0 || mult <= R.slowMult) { R.slowMult = clamp(num(mult, 1), 0.05, 1); }
    R.slowT = Math.max(R.slowT, sec);
  }
  /** Squash on hit: imp = clamp(dmg / maxHp x 3, 0.08, 0.25) -> sq.x = 1 + imp, sq.y = 1 - imp (a spring back to 1). */
  function squashHit(e, dmg) {
    if (!e) return;
    const Q = dget('JUICE.squash', EMPTY) || EMPTY;
    const imp = clamp(num(dmg, 0) / Math.max(1, num(e.maxHp, 1)) * num(Q.impPerHpFrac, 3), num(Q.impMin, 0.08), num(Q.impMax, 0.25));
    e.sqv = Math.max(num(e.sqv, 0), imp); e.sqw = 0;
  }
  const FOC = {};
  /** Screen point (CSS px) of a world thing for a zoom focus. */
  function focusOf(x, y, alt) {
    const c = CAM();
    const wp = c.worldPoint(x, y, FOC);
    const p = c.project(wp.x, wp.lat, wp.alt + num(alt, 0), FOC);
    return [p.sx, p.sy];
  }
  /**
   * Applies one RESTYLE §5 row: hit-stop, trauma (budgeted for the regular rows), zoom punch, flash and slow-mo.
   * o: {x, y (world focus for the zoom), alt, trauma (override), skipHitstop}
   */
  function juice(row, o) {
    if (!R) return;
    o = o || EMPTY;
    if (!o.skipHitstop) hitstopAdd(jv('hitstop', row, 0), row);
    const tr = o.trauma != null ? num(o.trauma, 0) : jv('trauma', row, 0);
    if (tr > 0) { if (budgeted(row)) regularTrauma(tr); else addTrauma(tr); }
    const z = o.noZoom ? 1 : jv('zoom', row, 1);
    if (z > 1) {
      let fx = null, fy = null;
      if (o.x != null) { const f = focusOf(o.x, o.y, o.alt); fx = f[0]; fy = f[1]; }
      zoomPunch(z - 1, fx, fy);
    }
    const fl = jv('flash', row, 0);
    if (fl > 0 && row !== 'runnerHurt') flashSet(fl, jv('flashSec', row, 0.3), dget('JUICE.flashColor.' + row, '#FFFFFF'));
    const sl = dget('JUICE.slow.' + row, null);
    if (sl && num(sl.sec, 0) > 0 && !o.noSlow) slowSet(num(sl.mult, 1), num(sl.sec, 0));
  }
  /** RESTYLE §5 "Boss attack lands": trauma (the shake value or 0.45), a small zoom, the slam effect and slam_land; deduped within 0.15 s. */
  function bossSlam(amount, x, y) {
    if (!R || R.ended || R.turning) return;
    if (S.clock - num(R.slamAt, -9) < 0.15) { addTrauma(0); return; }
    R.slamAt = S.clock;
    juice('bossSlam', { trauma: Math.max(0.3, num(amount, 0.45)), x: x != null ? x : R.runner.x + 200, y: y != null ? y : 405 });
    if (x != null) addEffect('slam', x, num(y, 405), { life: 0.5, r: 70, ground: true });
    sfx('slam_land', panOpts(x != null ? x : R.runner.x, y));
  }
  /** An enemy hit an ally, a summon or a Shade (RESTYLE §5 row): sprite flash, a small hit effect, hit_ally (throttled). */
  function allyHit(a, killing) {
    a._flashUntil = S.clock + 0.06;
    if (!killing && S.clock - num(a._hitAt, -9) < 0.1) return;
    a._hitAt = S.clock;
    addEffect('hit', a.x, a.y, { life: 0.2, r: 8, h: 14 });
    sfx('hit_ally', panOpts(a.x, a.y));
  }
  /** Real-time juice decay, every frame, modal or not (RESTYLE §4.2): trauma, budget, zoom spring, flash, squash springs. */
  function juiceFrame(rdt) {
    if (!R || !(rdt > 0)) return;
    const dec = num(dget('JUICE.shake.decay', 1.6), 1.6) * rdt;
    R.trauma = Math.max(0, R.trauma - dec);
    R.killTrauma = Math.max(0, R.killTrauma - dec);
    R.trBudget = Math.min(num(dget('JUICE.regularTraumaMax', 0.25), 0.25), R.trBudget + num(dget('JUICE.regularTraumaPerSec', 0.25), 0.25) * rdt);
    if (R.flash > 0) R.flash = Math.max(0, R.flash - rdt * num(R.flashRate, 3));
    if (R.hurtEdge > 0) R.hurtEdge = Math.max(0, R.hurtEdge - rdt);
    if (R.slowT > 0) { R.slowT -= rdt; if (R.slowT <= 0) { R.slowT = 0; R.slowMult = 1; } }
    // zoom spring (critically damped, k 180, d 27), integrated in small sub-steps for stability
    const ZS = camCfg('zoomSpring', { k: 180, d: 27 }) || { k: 180, d: 27 };
    const zk = num(ZS.k, 180), zd = num(ZS.d, 27);
    let left = Math.min(rdt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 240);
      const a = -zk * (R.zoom - 1) - zd * R.zoomVel;
      R.zoomVel += a * h; R.zoom += R.zoomVel * h;
      left -= h;
    }
    if (R.zoom < 1) { R.zoom = 1; if (R.zoomVel < 0) R.zoomVel = 0; }
    if (R.zoomHold) { R.zoomHold.t += rdt; if (R.zoomHold.t >= R.zoomHold.sec) R.zoomHold = null; }
    // squash springs (k 300, d 18) on the runner, enemies and the boss
    const Q = dget('JUICE.squash', EMPTY) || EMPTY;
    const qk = num(Q.k, 300), qd = num(Q.d, 18), h = Math.min(rdt, 0.05);
    const sq = (e) => { if (!e.sqv && !e.sqw) return; const a = -qk * e.sqv - qd * e.sqw; e.sqw += a * h; e.sqv += e.sqw * h; if (Math.abs(e.sqv) < 1e-3 && Math.abs(e.sqw) < 1e-2) { e.sqv = 0; e.sqw = 0; } };
    sq(R.runner);
    for (let i = 0; i < R.enemies.length; i++) sq(R.enemies[i]);
  }
  const ZQ = { Z: 1, fx: 0, fy: 0 };
  /** The zoom Z this frame (>= 1) and its focus in CSS px. */
  function zoomNow(out) {
    let Z = R ? Math.max(1, R.zoom) : 1;
    let fx = R && R.zoomFx != null ? R.zoomFx : S.cssW / 2, fy = R && R.zoomFy != null ? R.zoomFy : S.cssH / 2;
    const zh = R && R.zoomHold;
    if (zh) {
      const u = clamp01(zh.t / zh.sec);
      const hz = 1 + (zh.peak - 1) * (1 - u) * (1 - u);
      if (hz > Z) {
        Z = hz;
        const f = zh.focus;
        if (f && !f.dead) { const p = focusOf(f.x, f.y, 40); fx = p[0]; fy = p[1]; }
      }
    }
    // RESTYLE §2.5: the Turning zooms toward the boss, 1 -> 1.12 over 0 - 1 s, easing back by 1.5 s
    const tr = R && R.turning;
    if (tr && tr.T < 1.5 && tr.b && setting('shake', 'on') !== 'off') {
      const tz = tr.T < 1 ? 1 + 0.12 * smooth(clamp01(tr.T)) : 1 + 0.12 * (1 - smooth(clamp01((tr.T - 1) / 0.5)));
      if (tz > Z) { Z = tz; const p = focusOf(tr.b.x, tr.b.y, 50); fx = p[0]; fy = p[1]; }
    }
    // PLAYTEST1 §5.1: the ultimate's zoom about the runner
    if (R && R.ultSeq) { const uz = ultZoom(); if (uz > Z) { Z = uz; const p = focusOf(R.runner.x, R.runner.y, 50); fx = p[0]; fy = p[1]; } }
    if (S.reducedMotion) Z = 1;
    out.Z = Math.max(1, Math.min(Z, 1.5)); out.fx = clamp(num(fx, S.cssW / 2), 0, S.cssW); out.fy = clamp(num(fy, S.cssH / 2), 0, S.cssH);
    return out;
  }

  /* ================================================================== allies and summons */
  function addAlly(a, wrld) {
    if (!a || !R) return a;
    if (R.turning) { a.dead = true; a.life = 0; return a; }
    const cap = num(dget('CAPS.allies', 12), 12);
    if (R.allies.length >= cap) {
      // the oldest summon of the same owner makes room; otherwise the new one is refused
      let idx = -1;
      for (let i = 0; i < R.allies.length; i++) if (R.allies[i]._shade === a._shade) { idx = i; break; }
      if (idx < 0) { a.dead = true; a.life = 0; return a; }
      const old = R.allies[idx];
      old.dead = true; old.life = 0;
      R.allies.splice(idx, 1);
    }
    a.x = num(a.x, R.runner.x); a.y = num(a.y, R.runner.y); a.px = a.x; a.py = a.y;
    a.life = a.life === Infinity ? Infinity : num(a.life, 10);
    a.hp = num(a.hp, 1);
    a.kind = a.kind || 'ally';
    a.t = 0; a.dead = false;
    a.layer = hitLayer(a);   // BOSSES2 PB
    a._w = wrld || W;
    R.allies.push(a);
    return a;
  }
  function updateAllies(dt) {
    const L = R.allies;
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      if (a.dead) continue;
      a.px = a.x; a.py = a.y;
      a.t += dt;
      if (a._fade != null) {
        a.fading = true; a.noDamage = true;
        a._fade -= dt;
        if (typeof a.update === 'function') safe('ally.update:' + a.kind, a.update, a, a, dt, a._w);
        if (a._fade <= 0) a.dead = true;
        continue;
      }
      const hp0 = a.hp;
      if (typeof a.update === 'function') safe('ally.update:' + a.kind, a.update, a, a, dt, a._w);
      // a killing blow is heard too (the ally can die in the same update that hurt it)
      if (a.hp < hp0) allyHit(a, a.dead || a.hp <= 0);
      if (a.life !== Infinity) a.life -= dt;
      if (a.life <= 0 || a.hp <= 0 || a.dead) { a.dead = true; continue; }
      if (a.x < -300 || a.x > V().w + 300) a.dead = true;
    }
    compact(L, a => !a.dead);
  }

  /* ================================================================== weapons, Shades, ability and trait each step */
  function isAlwaysOn(w) { return !!((w.stats && w.stats.alwaysOn) || (w.def && w.def.alwaysOn)); }
  function weaponCooldown(w, rs) {
    const base = num(w.stats && w.stats.cooldown, 1);
    const cm = num(rs && rs.cooldownMult, 1);
    try { if (G.DATA && G.DATA.effectiveCooldown) return G.DATA.effectiveCooldown(base, cm); } catch (err) { /* fall through */ }
    return Math.max(num(dget('RUNNER_RULES.cooldownFloor', 0.1), 0.1), base * cm);
  }
  /** CONTRACT fallback for a weapon with no implementation: a plain straight shot at the nearest enemy. */
  function fallbackFire(w, wrld) {
    const o = w.origin || wrld.runner;
    const st = w.stats || EMPTY;
    const range = num(st.range, num(dget('TARGETING.nearest.range', 560), 560));
    const tgt = nearest(o.x, o.y, range, null, { layer: layerRule(w) === 'ground' ? 'ground' : 'both', own: o });   // BOSSES2 PB
    if (!tgt) return false;
    w.fireN = num(w.fireN, 0) + 1;
    const n = Math.max(1, Math.floor(num(st.count, 1)) + Math.floor(num(wrld.runner.stats.countAdd, 0)));
    const ld = num(aimRule('launchDeg', 55), 55) * Math.PI / 180, a0 = clamp(Math.atan2(tgt.y - 10 - (o.y - 20), tgt.x - o.x), -ld, ld);
    const sp = num(st.speed, 600) * num(wrld.runner.stats.projSpeedMult, 1);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i - (n - 1) / 2) * 0.12;
      wrld.addProjectile({ kind: w.kind, x: o.x + 10, y: o.y - 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, radius: num(st.radius, 6), damage: num(st.damage, 10), pierce: num(st.pierce, 0) + num(wrld.runner.stats.pierceAdd, 0), life: Math.max(0.4, range / Math.max(50, sp) + 0.2), level: w.level, evolved: w.evolved, source: w.id, scale: 1, layer: layerOf(tgt) });
    }
    sfx('fire_' + w.id, { vol: wrld.isShade ? 0.45 : 1 });
    return true;
  }
  /* ---------------------------------------------------------------- the three buttons (RESTYLE §3.1, §3.2) */
  function act(k, d) { return num(dget('CONTROLS.actions.' + k, d), d); }
  function buttonsDef() { const d = R ? runnerDef(R.runnerId) : null; return d && d.buttons ? d.buttons : null; }
  /** The runner's weapon driven by button name ('attack' | 'special'): the weapon in that slot, evolved or not. */
  function btnWeapon(name) {
    const B = buttonsDef();
    if (!B || !B[name]) return null;
    const wd = weaponDef(B[name]);
    return findWeapon(wd ? wd.id : B[name]);
  }
  /** Marks w.manual on the runner's two mapped weapons (after takeReins, a new weapon, an evolution). */
  function markButtons() {
    if (!R) return;
    const a = btnWeapon('attack'), sp = btnWeapon('special');
    for (let i = 0; i < R.weapons.length; i++) { const w = R.weapons[i]; w.manual = w === a ? 'attack' : w === sp ? 'special' : false; }
  }
  function autoFireOn() { return !!(!(R && R.prologue) && !(R && R.boss && R.boss.noAuto) && (S.autoFire || (R && (R.autopilot || R.debugAuto)))); }
  function clearButtons() {
    if (!R || !R.btn) return;
    R.btn.attack.held = false; R.btn.attack.queued = -1; R.btn.special.queued = -1; R.btn.ultimate.queued = -1; R.spAim = null;
  }
  function deny(button, why) { emit(why ? { type: 'deny', button, why } : { type: 'deny', button }); }
  /** A target for a SPECIAL under autoFire: the boss when it is within range, else the nearest enemy it can hit. */
  function specialTarget() {
    const r = R.runner, rng = act('specialAutoRange', 520), fixed = layerRule(btnWeapon('special')) === 'ground';
    const b = R.boss && !R.boss.defeated && targetable(R.boss) ? R.boss : null;
    if (b && !(fixed && layerOf(b) === 'air') && dist(r.x, r.y, b.x, b.y) - b.radius * 0.5 <= rng) return b;
    return nearest(r.x, r.y, rng, null, { layer: fixed ? 'ground' : 'both', own: r });
  }
  /* BOSSES2 PB: which target is next (B7.4). R.aimNext (ATTACK) and R.aimNextSp (SPECIAL) = {e, uid, layer, chosen, fixed, empty}: the mark,
   * the badges and the throw itself (weapons.js reads world.aimNext) all use this one pick, so what is shown is what is thrown. */
  function aimHelpers() { const I = G.WEAPONS_IMPL, H = I && I.helpers; return H && typeof H.pickTarget === 'function' ? H : null; }
  function refreshAim(kind) {
    const key = kind === 'attack' ? 'aimNext' : 'aimNextSp', H = aimHelpers(), w = btnWeapon(kind);
    const n = R[key] || (R[key] = { e: null, uid: null, layer: null, chosen: false, fixed: false, empty: false });
    const fixed = !!w && layerRule(w) === 'ground', b = duelBoss(), a = b ? null : aimChoice(kind);
    let e = null, layer = w ? 'ground' : null, empty = false;
    if (w && H) {
      if (b) { if (!fixed) layer = layerOf(b); e = targetable(b) && canHit(layer, b) ? b : null; }
      else if (a && !fixed) {
        layer = a.layer;
        const t = H.pickTarget(W, w, { layer, keep: n.uid });
        e = kind === 'attack' ? a.lock : t && t.e;
        empty = !t && !e;
      } else {
        const t = H.pickTarget(W, w, { layer: fixed ? 'ground' : null, keep: n.uid });
        if (t) { e = t.e; layer = t.layer; }
      }
    }
    { const q = w && !b ? clothAim(a) : null; if (q) { e = q; layer = 'ground'; empty = false; } }   // ROAD
    n.e = e; n.uid = e ? e.uid : null; n.layer = layer; n.fixed = fixed; n.chosen = !!a && !fixed; n.empty = empty;
    W[key] = n;
    return n;
  }
  /** The layer the player has chosen for a button, {layer}, or null: SPECIAL's own slide up first, then the slide on ATTACK. */
  function aimChoice(kind) {
    if (kind === 'special' && R.spAim) return R.spAim;
    return R.aim && R.aim.on && R.aim.layer ? R.aim : null;
  }
  /** Is the pick still good at the moment of the throw? If not, it is made again first. */
  function settleAim(kind) {
    const n = R[kind === 'attack' ? 'aimNext' : 'aimNextSp'], a = duelBoss() ? null : aimChoice(kind);
    if (!n || !n.e || !targetable(n.e) || !canHit(n.layer, n.e) || !isAhead(R.runner, n.e) || n.fixed || n.chosen !== !!a || (a && n.layer !== a.layer) || (a && kind === 'attack' && n.e !== a.lock)) refreshAim(kind);
  }
  /** A road-only SPECIAL whose only target is in the sky is refused and keeps its charge (B7.6). */
  function skyOnly() {
    const w = btnWeapon('special');
    if (!w || layerRule(w) !== 'ground') return false;
    const r = R.runner, b = duelBoss();
    if (b) return targetable(b) && layerOf(b) === 'air';
    const rng = act('specialAutoRange', 520);
    return !nearest(r.x, r.y, rng, null, { layer: 'ground', own: r }) && !!nearest(r.x, r.y, rng, e => !e.prop, { layer: 'air', own: r });
  }
  /** Fires a button weapon now. Returns true when it fired (then the button's cooldown and SPECIAL window start). */
  function fireNow(w, kind, wrld) {
    const impl = weaponImpl(w);
    const key = 'weapon:' + w.id;
    const n0 = R.pshots.length;
    if (!wrld.isShade) { settleAim(kind); if (kind === 'special' && (skyOnly() || (R.spAim && R.aimNextSp.empty))) return false; }   // BOSSES2 PB (slid up and nobody there any more: the charge is kept)
    w.trigger = true;
    let ok;
    if (impl && impl.fire && !BROKEN[key + '.fire']) ok = safe(key + '.fire', impl.fire, impl, w, wrld);
    else ok = fallbackFire(w, wrld);
    w.trigger = false;
    if (!wrld.isShade) tagVariant(w, n0);
    if (ok === false) return false;
    if (!wrld.isShade) { const q = R.runner.act || (R.runner.act = {}); if (kind === 'special' || !(q.special && R.t - num(q.t0, -9) < 0.31)) { q.special = kind === 'special'; q.w = w.id; q.t0 = R.t; } }   /* ANIM: drawing only (B2: the arm that throws) */
    const rs = wrld.runner.stats;
    const cd = weaponCooldown(w, rs);
    R.fireLog[w.id] = (R.fireLog[w.id] || 0) + 1;
    if (kind === 'special') {
      // ECONOMY §6.1: SPECIAL training's cooldown cut lowers the 3.5 s SPECIAL floor too (so every runner feels it)
      w.timer = Math.max(cd, act('specialMinCd', 3.5) * trainSpecialFloorMult(w, wrld));
      w.cd0 = w.timer;
      R.special = { weaponId: w.id, until: R.t + act('specialWindowSec', 1.5), first: true };
      for (let i = n0; i < R.pshots.length; i++) { const p = R.pshots[i]; p.scale = num(p.scale, 1) * 1.25; p.btn = 'special'; }
      R.btn.special.queued = -1; R.spAim = null;
      R.btn.special.fired++;
      emit({ type: 'special', runnerId: R.runnerId, weaponId: w.id });
    } else {
      w.timer = cd * act('attackCdMult', 0.7);
      w.cd0 = w.timer;
      if (R.aim && R.aim.on) R.aim.thrown = R.aim.layer;   // BOSSES2 PB: the chosen layer has had its throw
      R.btn.attack.queued = -1;
      R.btn.attack.fired++;
    }
    return true;
  }
  /** A button weapon's step: it never fires by itself (pending cleared before and after weapons.js's update). */
  function tickButtonWeapon(w, dt, wrld, impl, key, kind) {
    const b = R.btn[kind];
    const auto = autoFireOn();
    let want;
    if (auto) want = kind === 'attack' ? true : !!specialTarget();
    else want = kind === 'attack' ? (b.held || b.queued >= 0 || !!(R.aim && R.aim.owe != null)) : b.queued >= 0;
    if (want && kind === 'special' && b.queued < 0 && !auto) want = false;
    const ready = !(w.timer > 0);
    if (!want || !ready) {
      if (w.mem) w.mem.pending = false;
      if (w.timer > 0) w.timer = Math.max(0, w.timer - dt);
      if (impl && impl.update && !BROKEN[key + '.update']) safe(key + '.update', impl.update, impl, w, dt, wrld);
      if (w.mem) w.mem.pending = false;
      expireButton(kind);
      return;
    }
    if (w.mem) w.mem.pending = false;
    if (impl && impl.update && !BROKEN[key + '.update']) safe(key + '.update', impl.update, impl, w, dt, wrld);
    if (w.mem) w.mem.pending = false;
    const ok = fireNow(w, kind, wrld);
    if (!ok) { if (w.mem) w.mem.pending = false; w.timer = 0; expireButton(kind); }
  }
  /** A buffered press that could not fire within bufferSec (no target, or not ready) is dropped with a deny. */
  function expireButton(kind) {
    const b = R.btn[kind];
    if (!(b.queued >= 0) || R.t <= num(b.expire, -1)) return;
    b.queued = -1;
    if (kind === 'special') R.spAim = null;
    if (kind === 'attack' && b.held) return;   // a held ATTACK keeps trying without denying
    deny(kind, kind === 'special' && skyOnly() ? 'layer' : null);
  }
  /** layer 'air' (SPECIAL only): the thumb slid up on it, the throw is for the sky. */
  function buttonDown(name, layer) {
    if (!R || R.ended) return false;
    name = name === 'ability' ? 'ultimate' : name;
    if (R.prologue && proLocked(name)) return false;   // not taught yet, a hold or the scene: a press does nothing
    if (name === 'ultimate') {
      if (R.modal || busySeq() || R.runnerDead) return false;
      const ok = useAbility();
      if (!ok) deny('ultimate');
      return ok;
    }
    if (name !== 'attack' && name !== 'special') return false;
    if (R.modal || busySeq() || R.runnerDead) return false;
    const w = btnWeapon(name);
    const b = R.btn[name];
    if (name === 'attack') { b.held = true; if (R.aim) R.aim.fresh = true; duelPress(); clothPress(); }   // clothPress: ROAD
    if (!w) { if (name === 'special') deny(name); return false; }
    const buf = act('bufferSec', 0.15);
    const wait = Math.max(0, num(w.timer, 0));
    if (name === 'special' && wait > buf) { deny(name); return false; }
    b.queued = R.t;
    b.expire = R.t + wait + buf;
    if (name === 'special') R.spAim = layer === 'air' && layerRule(w) !== 'ground' && aimRule('slide', EMPTY).noSlide.indexOf(w.id) < 0 && !duelOnNow() && !R.prologue ? { layer: 'air' } : null;
    return true;
  }
  /* ---- PLAYTEST1 §6: hold ATTACK and drag to aim (ui.js sends the drag from the ATTACK button's captured pointer) */
  function AIMC(k, d) { return dget('CONTROLS.aim.' + k, d); }
  /** BOSSES2 PB, B7.5: one slide. Up chooses the sky (skyPx to go in, back under roadPx to leave), sideways or down the road; sideways alone
   *  sets the angle, in both layers. Under the dead zone sideways there is no angle: auto-aim picks the best target of the chosen layer. */
  function aimTarget(dxPx, dyPx, prev) {
    const SL = aimRule('slide', EMPTY) || EMPTY, dead = num(AIMC('deadPx', 14), 14), dx = num(dxPx, 0), up = -num(dyPx, 0), side = Math.abs(dx) >= dead;
    let layer = prev || null;
    if (up >= (prev === 'air' ? num(SL.roadPx, 24) : num(SL.skyPx, 40))) layer = 'air';
    else if (prev === 'air' || side || up <= -dead) layer = 'ground';
    return { layer, side, ang: side ? clamp(dx / num(SL.fullPx, 96), -1, 1) * num(aimRule('launchDeg', 55), 55) * Math.PI / 180 : 0 };
  }
  function aimRangeOf(w) {
    w = w || btnWeapon('attack');
    const r = w && w.stats ? num(w.stats.range, 0) : 0;
    return r > 0 ? r : num(AIMC('rangeDefault', 520), 520);
  }
  function aimMove(dxPx, dyPx) {
    if (!R || R.ended || R.modal || busySeq() || R.runnerDead || proLocked('attack')) return false;
    let a = R.aim;
    const live = a && a.on && !a.fresh ? a : null, q = aimTarget(dxPx, dyPx, live ? live.layer : null), tgt = q.ang;
    if (!q.layer) return true;   // BOSSES2 PB: nothing chosen yet, a thumb that drifts a little keeps the auto-aim
    if (!a || !a.on) {
      a = R.aim = { on: true, ang: tgt, target: tgt, lock: null, dirX: Math.cos(tgt), dirY: Math.sin(tgt), range: aimRangeOf(), endT: null, t0: R.t, drawAng: tgt, layer: q.layer, side: q.side, thrown: null, owe: null, fresh: false };
      R.aimedEver = true;
      sfx('aim_on');
      emit({ type: 'aim', on: true, layer: q.layer });
      aimLock(a);
    } else {
      if (a.fresh || a.layer !== q.layer) { a.thrown = null; a.lock = null; if (a.layer !== q.layer) emit({ type: 'aim', on: true, layer: q.layer }); }
      a.fresh = false; a.layer = q.layer; a.side = q.side; a.target = tgt; a.endT = null; a.owe = null;
    }
    return true;
  }
  function aimEnd() {
    const a = R && R.aim;
    if (!a || !a.on) return;
    if (a.endT != null || a.owe != null) return;
    // BOSSES2 PB, B7.5: lifted before a throw went out in the chosen layer: one is owed (a quick flick up always sends one at the sky)
    if (a.layer && a.thrown !== a.layer && R.btn && R.btn.attack.held && !duelOnNow() && !R.prologue) a.owe = R.t + num(aimRule('oweSec', 1.2), 1.2);
    else a.endT = R.t + num(AIMC('graceSec', 0.12), 0.12);
  }
  /** Magnetism: the nearest enemy within ±lockDeg of the aim and within range becomes the lock (bosses and the fox too). */
  function aimLock(a) {
    const b = duelBoss(), lay = b ? layerOf(b) : a.layer || 'ground', air = lay === 'air';   // BOSSES2 PB: only the chosen layer, only ahead
    const r = R.runner, ld = num(air ? aimRule('skyLockDeg', 20) : AIMC('lockDeg', 14), air ? 20 : 14) * Math.PI / 180, rng = air ? Math.max(a.range, num(aimRule('skyReach', 420), 420)) : a.range;
    let best = null, bd = 1e9;
    if (!a.side && !b) {
      // no angle: the best target of the chosen layer
      const H = aimHelpers(), w = btnWeapon('attack'), t = H && w ? H.pickTarget(W, w, { layer: lay, keep: a.lock && a.lock.uid }) : null;
      best = clothAim(a) || (t && t.e);   // clothAim: ROAD
    } else
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e.dead || e.prop || e.charmed || e.pig || e.fleeing || e.passed || !targetable(e)) continue;
      if (!canHit(lay, e) || !isAhead(r, e)) continue;
      const dx = e.x - r.x, dy = e.y - r.y, d = Math.hypot(dx, dy);
      if (d > rng + num(e.radius, 0) || d < 1) continue;
      if (Math.abs(angDiff(Math.atan2(dy, dx), a.ang)) > ld) continue;
      if (d < bd) { bd = d; best = e; }
    }
    const old = a.lock;
    a.lock = best;
    if (best && best !== old) { sfx('aim_lock'); a.lockT = R.t; }
  }
  function updateAim(dt) {
    if (S.held && S.held.length) keepHeld();
    if (R.runner.aimUp > 0) R.runner.aimUp = Math.max(0, R.runner.aimUp - dt / 0.35);
    updateAim0(dt);
    // BOSSES2 PB, B7.4: the next targets, ten times a second (and at once when the slide changes)
    const a = R.aim, tag = a && a.on ? a.layer : null;
    if (!(R.t < num(R.aimNextAt, -1)) || R.aimNextTag !== tag) { R.aimNextAt = R.t + 0.1; R.aimNextTag = tag; refreshAim('attack'); refreshAim('special'); }
  }
  function updateAim0(dt) {
    const a = R.aim;
    if (!a) { W.aim = null; return; }
    if (a.owe != null && (a.thrown === a.layer || R.t >= a.owe)) { a.owe = null; a.endT = R.t; }
    if (a.endT != null && R.t >= a.endT) { R.aim = null; W.aim = null; emit({ type: 'aim', on: false }); return; }
    a.ang += angNorm(a.target - a.ang) * (1 - Math.exp(-num(AIMC('smoothRate', 25), 25) * dt));
    a.range = aimRangeOf();
    if (a.lock && (a.lock.dead || a.lock.passed)) a.lock = null;
    aimLock(a);
    const r = R.runner;
    a.drawAng = a.lock ? Math.atan2(a.lock.y - r.y, a.lock.x - r.x) : a.ang;
    a.dirX = Math.cos(a.ang); a.dirY = Math.sin(a.ang);
    const w = W.aim || (W.aim = {});
    w.on = true; w.ang = a.ang; w.lock = a.lock; w.dirX = a.dirX; w.dirY = a.dirY; w.range = a.range; w.layer = a.layer; w.side = a.side;
    W.aim = w;
  }
  /** Test hook placeEnemy: enemies held still where they were put. */
  function keepHeld() {
    for (let i = 0; i < S.held.length; i++) {
      const h = S.held[i], e = h.e;
      e.x = e.px = h.x; e.y = e.py = h.y; e.vx = e.vy = e.kx = e.ky = 0; e.telegraph = 0; e.passed = false; e.fleeing = false;
      if (h.alt != null) { e.alt = h.alt; e.diving = false; }
    }
  }
  function buttonUp(name) {
    if (!R) return;
    name = name === 'ability' ? 'ultimate' : name;
    if (name === 'attack' && R.btn) R.btn.attack.held = false;
  }
  /** DUEL §4.4: tags projectiles a relic weapon made (weapons.js sets p.weapon = the base weapon id) with p.variant. */
  function tagVariant(w, n0) {
    if (!w || !w.variant) return;
    for (let i = n0; i < R.pshots.length; i++) {
      const p = R.pshots[i];
      if (p.variant || p.shade || p.borrowed) continue;
      if (p._weapon === w || p.weapon === w.id || p.source === w.id || p.source === w.kind) p.variant = w.variant;
    }
  }
  function tickWeapon(w, dt, wrld) {
    const n0 = R ? R.pshots.length : 0;
    tickWeapon0(w, dt, wrld);
    if (R && !wrld.isShade && w.variant) tagVariant(w, n0);
  }
  function tickWeapon0(w, dt, wrld) {
    const impl = weaponImpl(w);
    const key = 'weapon:' + w.id;
    if (w.manual === 'attack' && !wrld.isShade && R && R.btn && !R.turning && duelOnNow()) { tickDuelAttack(w, dt, wrld, impl, key); return; }
    if (w.manual && !wrld.isShade && R && R.btn && !R.turning) { tickButtonWeapon(w, dt, wrld, impl, key, w.manual); return; }
    if (impl && impl.update && !BROKEN[key + '.update']) safe(key + '.update', impl.update, impl, w, dt, wrld);
    if (isAlwaysOn(w) && impl) return;
    const rs = wrld.runner.stats;
    if (w.timer > 0) { w.timer -= dt; if (w.timer > 0) return; }
    if (w.mem && w.mem.pending && impl) {
      // weapons.js holds a targeted weapon at 0 and fires it from update() the moment a target appears (DESIGN §4.0)
      w.timer = 0;
      w._holdT = num(w._holdT, 0) + dt;
      if (w._holdT < 0.25) return;
    }
    w._holdT = 0;
    let ok;
    if (impl && impl.fire && !BROKEN[key + '.fire']) ok = safe(key + '.fire', impl.fire, impl, w, wrld);
    else ok = fallbackFire(w, wrld);
    if (ok === false) { w.timer = 0; if (!impl) w.timer = 0.15; return; }
    if (!(w.timer > 0)) w.timer = weaponCooldown(w, rs);
    w.cd0 = w.timer;
  }
  function updateWeapons(dt) {
    for (let i = 0; i < R.weapons.length; i++) tickWeapon(R.weapons[i], dt, W);
  }
  function updateShades(dt) {
    syncShades(dt);
    if (busySeq()) return;
    for (let i = 0; i < R.shades.length; i++) {
      const sh = R.shades[i];
      if (sh.riseT < 1 || sh.join) continue;
      tickWeapon(sh.w, dt, sh.world);
      // PLAYTEST2 §1.3: a shot fired -> the attack pose; an always-on weapon replays it while it has a foe in reach
      const n = num(sh.w.fireN, 0);
      let hit = n !== num(sh.fireN, 0);
      sh.fireN = n;
      if (isAlwaysOn(sh.w)) {
        sh.aoT = num(sh.aoT, 0) - dt;
        hit = sh.aoT <= 0 && !!nearest(sh.runner.x, sh.runner.y, 220, null, { layer: layerRule(sh.w) === 'ground' ? 'ground' : 'both' });
        if (hit) sh.aoT = num(dget('SHADES.alwaysOnReplaySec', 0.6), 0.6);
      }
      if (hit) shadeAttack(sh);
    }
  }
  function shadeAttack(sh) {
    sh.atkT = num(dget('SHADES.attackSec', 0.32), 0.32);
    sh.atkStep = num(sh.atkStep, 0) % 3 + 1;
    emit({ type: 'shade_attack', runnerId: sh.runnerId });
  }
  function chargeTime() {
    const a = R.ability;
    if (!a) return 20;
    const base = num(a.def && (a.def.charge != null ? a.def.charge : a.def.chargeSec), 20);
    return Math.max(1, base * num(R.runner.stats.haste, 1) * num(R.runner.stats.abilityChargeMult, 1) * Math.max(0.1, num(traitFx().abilityChargeMult, 1)));
  }
  function updateAbility(dt) {
    const a = R.ability;
    if (a) {
      if (a.charge < 1 && !a.active && !R.resumeBoss) a.charge = Math.min(1, a.charge + dt / chargeTime());      // on the way back into a fight that was left, nothing refills: leaving never pays
      const impl = abilityImpl(a);
      if (impl && impl.update && !BROKEN['ability.update:' + a.id]) safe('ability.update:' + a.id, impl.update, impl, a, dt, W);
      if (a.active && a.timeLeft > 0) { a.timeLeft -= dt; if (a.timeLeft <= 0 && !impl) { a.active = false; a.timeLeft = 0; } }
    }
    // GODS §1.5 Wrath of Olympus: the ultimate tints the sky (a.tint 'storm') and plays the storm loop; the loop stops
    // with it unless a Dust Storm is blowing
    const stormUlt = !!(a && a.active && a.tint === 'storm');
    if (R.ultStorm && !stormUlt && !(R.stormT > 0) && !(R.storm > 0)) sfxStop('storm');
    R.ultStorm = stormUlt;
    const ti = traitImpl();
    if (ti && ti.update) safe('trait.update:' + R.trait, ti.update, ti, R.traitObj, dt, W);
    else fallbackTrait(dt);
  }
  /** Core's own version of the traits weapons.js normally runs (CONTRACT fallbacks). */
  function fallbackTrait(dt) {
    const td = R.traitDef || EMPTY;
    if (R.trait === 'battle_queen') {
      const rr = num(td.range, 160);
      let n = 0;
      for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (targetable(e) && dist2(e.x, e.y, R.runner.x, R.runner.y) <= rr * rr) n++; }
      R.battleQueen = Math.min(num(td.max, 0.12), num(td.perEnemy, 0.015) * n);
    } else if (R.trait === 'clew') {
      R.clewT += dt;
      const every = num(td.every, 4);
      if (R.clewT >= every) { R.clewT -= every; reelPickups(R.runner.x, R.runner.y, num(td.range, 400)); }
    }
  }
  /** Pulls every pickup within r toward the chariot now (Ariadne's Clew, Swift Foot's vacuum). */
  function reelPickups(x, y, r) {
    if (!R) return 0;
    const rr = num(r, 400);
    let n = 0;
    for (let i = 0; i < R.pickups.length; i++) {
      const p = R.pickups[i];
      if (p.dead || p.mag || p.fate) continue;   // threads home in by themselves (ECONOMY §1.3)
      if (dist2(p.x, p.y, num(x, R.runner.x), num(y, R.runner.y)) <= rr * rr) {
        p.mag = true; p.popT = 0; p.phys = false;
        if (n++ < 10) addEffect('clew', p.x, p.y, { life: 0.4, x2: R.runner.x, y2: R.runner.y, color: '#D3242E' });
      }
    }
    return n;
  }
  /** Temporary stat buffs (an ability's Battle Cry etc.): {stat, mult, add, sec}. */
  function addBuff(b) {
    if (!R || !b || !b.stat) return null;
    const o = { stat: b.stat, mult: num(b.mult, 1), add: num(b.add, 0), sec: num(b.sec, num(b.duration, 5)), id: b.id || null };
    if (o.id) compact(R.buffs, q => q.id !== o.id);
    R.buffs.push(o);
    R.statsDirty = true;
    return o;
  }
  function updateBuffs(dt) {
    let changed = false;
    for (let i = 0; i < R.buffs.length; i++) { const b = R.buffs[i]; b.sec -= dt; if (b.sec <= 0) { b.dead = true; changed = true; } }
    if (changed) { compact(R.buffs, b => !b.dead); R.statsDirty = true; }
    if (R.statsDirty) computeStats();
  }
  /** Delayed callbacks (risen dead and similar), in simulation time. */
  function updateDelayed(dt) {
    if (!R.delayed.length) return;
    const due = [];
    for (let i = 0; i < R.delayed.length; i++) { const d = R.delayed[i]; d.t -= dt; if (d.t <= 0) { due.push(d); d.dead = true; } }
    compact(R.delayed, d => !d.dead);
    for (let i = 0; i < due.length; i++) safe('delayed', due[i].fn, null);
  }

  /* ================================================================== spawn director (DESIGN §15) */
  /** The distance difficulty is computed from. */
  function diffDist() { return R ? R.distance : 0; }
  function dkmNow() { return diffDist() / 1000; }
  function aliveOf(id) {
    let n = 0;
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e.id === id && !e.dead && !e.fleeing && !e.pig) n++; }
    for (let i = 0; i < R.incoming.length; i++) if (R.incoming[i].id === id) n += R.incoming[i].n;
    return n;
  }
  /** BOSSES2 PB, B7.9: the groups of flyers in play. A group is what one spawn brings, from the moment it is queued until every member is
   *  dead, fleeing, or left behind. The Sirens (props of an event) do not count. */
  function flyerGroups() {
    const seen = [], behind = R.runner.x - num(dget('SPAWN.flyers.behind', 20), 20);
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e.flyGroup && !e.dead && !e.fleeing && !e.pig && e.x >= behind && seen.indexOf(e.flyGroup) < 0) seen.push(e.flyGroup); }
    let n = seen.length;
    for (let i = 0; i < R.incoming.length; i++) if (R.incoming[i].flying && !R.incoming[i].done) n++;
    return n;
  }
  function heavyElitesAlive() {
    const list = dget('SPAWN.heavyElites', []);
    let n = 0;
    for (let i = 0; i < list.length; i++) n += aliveOf(list[i]);
    return n;
  }
  /** Can the director spawn type id now (heavy limits, boss rules, §15.4 and §15.6)? */
  function typeAllowed(id) {
    const def = enemyDef(id);
    if (!def) return false;
    if (def.flying) { const mx = dget('SPAWN.flyers.groups.' + R.worldId, null); if (mx != null && flyerGroups() >= mx) return false; }   // BOSSES2 PB, B7.9
    const heavyCost = num(dget('CAPS.heavyCost', 10), 10);
    if (num(def.cost, 1) >= heavyCost && aliveOf(id) >= num(dget('CAPS.heavyTypeAlive', 2), 2)) return false;
    if (dget('SPAWN.heavyElites', []).indexOf(id) >= 0) {
      const p = def.params || EMPTY;
      let mx = num(p.maxAlive, 1);
      if (p.maxAliveLate != null && R.distance >= num(p.lateFrom, 10000)) mx = num(p.maxAliveLate, mx);
      if (aliveOf(id) >= mx) return false;
      if (heavyElitesAlive() >= num(dget('CAPS.heavyElitesTotal', 2), 2)) return false;
    }
    return true;
  }
  function sideOf(id) { const d = enemyDef(id); return d ? d.side || 'ahead' : 'ahead'; }
  function rollType(maxCost) {   // maxCost > 0: only kinds up to that price (ROAD)
    if (marchOn()) { const id = marchLeader(); if (id) return id; }   // ROAD
    let ws = null;
    try { ws = G.DATA.spawnWeights ? G.DATA.spawnWeights(dkmNow(), R.worldId) : null; } catch (err) { ws = null; }
    if (!ws) {
      ws = {};
      const T = Object.keys(worldRow().roster || EMPTY);
      if (!T.length) T.push.apply(T, dget('SPAWN.table', Object.keys(dget('ENEMIES', {}))));
      for (let i = 0; i < T.length; i++) { const w = G.DATA.spawnWeight ? G.DATA.spawnWeight(T[i], dkmNow(), R.worldId) : 1; if (w > 0) ws[T[i]] = w; }
    }
    let tot = 0;
    const c = [];
    for (const id in ws) { if (ws[id] > 0 && typeAllowed(id) && !(maxCost > 0 && num((enemyDef(id) || EMPTY).cost, 1) > maxCost) && (!marchOn() || marchAllows(id))) { c.push([id, ws[id]]); tot += ws[id]; } }
    if (!c.length) return null;
    let x = R.rng() * tot;
    for (let i = 0; i < c.length; i++) { x -= c[i][1]; if (x < 0) return c[i][0]; }
    return c[c.length - 1][0];
  }
  function budgetMult(dt) {
    const SP = dget('SPAWN', {});
    let m = 1;
    if (R.stage === 'road' && R.warned) m *= lerp(1, num(SP.warnMult, 0.3), clamp01(R.warnT / num(SP.warnRampSec, 5)));
    const rampSec = num(SP.turningRampSec, 8);
    if (R.dir.rampT < rampSec) m *= lerp(num(SP.turningRampFrom, 0.3), 1, clamp01(R.dir.rampT / rampSec));
    const bmS = num(dget('BOOM.rampSec', 5), 5);
    if (R.boomRampT < bmS) { m *= lerp(num(dget('BOOM.rampFrom', 0.3), 0.3), 1, clamp01(R.boomRampT / bmS)); R.boomRampT += dt; }
    if (R.dir.surgeLeft > 0) m *= sgRow('mult', num(SP.surgeMult, 2));
    const EM = SP.eventMult || EMPTY;
    if (R.storm > 0) m *= num(EM.dust_storm, 1.3);
    if (R.ambushT > 0) m *= num(EM.grave_ambush, 2.5);
    if (R.bridge > 0.5) m *= num(EM.bridge, 0.8);
    const r = R.runner, mc = SP.mercy || EMPTY;
    if (r.hp < r.maxHp * num(mc.hpFrac, 0.25) && R.mercyUsed < num(mc.maxSecPerLeg, 10)) { m *= num(mc.mult, 0.8); R.mercyUsed += dt; }
    // PLAYTEST1 §1.3 / §1.10: the approach balance knob (the horde now walks in from ahead, in weapon range for longer)
    const AP = SP.approach || EMPTY, rg = Array.isArray(AP.budgetMultRange) ? AP.budgetMultRange : [0.5, 2];
    m *= clamp(num(AP.budgetMult, 1), num(rg[0], 0.5), num(rg[1], 2)) * worldDiff('budget');
    if (marchOn()) m *= marchMult();   // ROAD
    return m;
  }
  /** The foes that climb out of the ground in a Grave Ambush, or whose behaviour is borrowed from one of them. */
  function risesInAmbush(id) {
    const L = dget('EVENTS.grave_ambush.spawns', ['spartos', 'vrykolakas']), def = enemyDef(id);
    return L.indexOf(id) >= 0 || !!(def && L.indexOf(def.behaviour) >= 0);
  }
  /** WORLDS B.3: a foe called in by another foe (the Bone Cart's horde) comes from this world's roster: the one of the same kind,
   *  else the world's commonest. */
  function worldForm(id) {
    const ro = worldRow().roster;
    if (!ro || ro[id] || !enemyDef(id)) return id;
    const ids = Object.keys(ro);
    for (let i = 0; i < ids.length; i++) if ((enemyDef(ids[i]) || EMPTY).behaviour === id) return ids[i];
    return ids[0] || id;
  }
  /* ONE MORE RUN: the standard-bearer, one tough foe a surge. Fell him and every common foe on the road falls with him. */
  function SG(k, d) { return dget('SURGE.' + k, d); }
  function sgRow(k, d) { const L = SG(k, EMPTY_LIST) || EMPTY_LIST; return num(L[clamp(R.surge.rank, 0, L.length - 1)], d); }
  /** A surge begins: the horn, its name with its number (from the second on), and the man who carries the flag. */
  function startSurge() {
    const q = R.surge, name = (typeof G.DATA.surgeCaption === 'function' && G.DATA.surgeCaption(R.worldId)) || dget('SPAWN.surgeCaption', 'THE DEAD SURGE');
    banner(name + (q.felled > 0 ? ' ' + numeral(q.felled + 1) : ''), 'whisper', 2.2);
    if (!SG('bearer', true)) return;
    sfx('surge_horn');
    if (q.bearer && !q.bearer.dead && !q.bearer.passed && R.enemies.indexOf(q.bearer) >= 0) return;      // the last one still stands: he will do
    queueSideSpawn(worldForm(String(SG('foe', 'spartos'))), 1, true, { noBudget: true, y: clamp(R.runner.y, V().roadTop + 30, V().roadBottom - 30), lead: num(SG('lead', 1.2), 1.2), bearer: true });
    q.tipT = num(SG('tipAt', 2.2), 2.2);
  }
  function makeBearer(e) {
    e.bearer = R.surge.felled + 1;
    e.hp = e.maxHp = e.maxHp * sgRow('hpMult', 1); e.speed *= num(SG('speedMult', 0.6), 0.6); e.size *= num(SG('sizeMult', 1.15), 1.15); e.mass = 0.8;
    e.xp *= num(SG('xpMult', 1), 1);
    R.surge.bearer = e;
  }
  function bearerFell(e) {
    const q = R.surge;
    if (q.bearer === e) q.bearer = null;
    addCoins(sgRow('purse', 0) * (G.DATA.coinScale ? G.DATA.coinScale(dkmNow()) : 1) * worldDiff('pay'), 'surge');
    roadWord(worldRow().surgeBreak || SG('breakText', 'THE LINE BREAKS!'), e.x, e.y, SG('wordColor', '#FFC83D'), SG('wordSize', 1.7), SG('wordSec', 1.2), 60);
    sfx('surge_break');
    q.line = { x: e.x, y: e.y, r: 0 };
    q.felled++;
    q.rank = Math.min(q.rank + 1, (SG('mult', EMPTY_LIST) || EMPTY_LIST).length - 1);
    q.tipT = 0;
    R.dir.surgeLeft = 0;
    emit({ type: 'surge_broken', n: q.felled });
  }
  /** The wave from where he fell: every common foe it reaches falls (kills and gems, no drachmae). */
  function updateSurge(dt) {
    const q = R.surge, w = q.line;
    if (q.tipT > 0) { q.tipT -= dt; if (q.tipT <= 0 && !bossOnly()) emit({ type: 'surge_tip' }); }
    if (!w) return;
    w.r += num(SG('line.speed', 1400), 1400) * dt;
    const list = R.enemies.slice();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead || e.isBoss || e.prop || e.elite || e.heartRunner || e.pig || e.fleeing || e.charmed || e.passed || e.untargetable) continue;
      if (dist(e.x, e.y, w.x, w.y) > w.r) continue;
      e.coinChance = 0;
      killEnemy(e, { source: 'surge_line' });
    }
    if (w.r < num(SG('line.r', 900), 900)) return;
    q.line = null;
    if (R.streak.word && R.streak.tier >= R.streak.word) rankWord();      // the rank reached meanwhile, now that the ring has run out
    R.streak.word = 0;
  }
  function updateDirector(dt) {
    if (bossOnly()) return;   // PLAYTEST2 item 9
    const d = R.dir;
    d.rampT += dt;
    if (d.pauseT > 0) { d.pauseT -= dt; return; }
    if (R.stage === 'road') {
      d.roadTime += dt;
      const every = num(dget('SPAWN.surgeEvery', 45), 45);
      if (d.surgeLeft > 0) d.surgeLeft -= dt;
      else if (marchOn() ? marchSurgeDue(d, every) : d.roadTime >= every && !R.warned) {   // ROAD
        d.roadTime -= every;
        d.surgeLeft = num(dget('SPAWN.surgeSec', 8), 8);
        startSurge();
      }
    } else if (d.surgeLeft > 0) d.surgeLeft = 0;
    let rate = 1;
    try { rate = G.DATA.budgetRate ? G.DATA.budgetRate(dkmNow(), R.leg) : 1; } catch (err) { rate = 1; }
    d.budget += rate * budgetMult(dt) * dt;
    const bank = num(dget('CAPS.bankedBudgetMax', 40), 40);
    if (!d.pending) {
      d.pending = rollType(marchOn() ? marchMaxCost() : 0);   // ROAD
      d.touched = false;
      if (d.pending) {
        const def = enemyDef(d.pending);
        let cost = num(def.cost, 1);
        const pack = Math.max(1, num(def.pack, 1));
        const eligible = def.kind === 'regular' && (pack <= 1 || R.distance >= num(dget('GRAVE_TOUCHED.packMinDist', 3000), 3000));
        let ch = 0;
        try { ch = G.DATA.eliteChance ? G.DATA.eliteChance(dkmNow()) : 0.02; } catch (err) { ch = 0; }
        if (eligible && R.rng() < ch) { d.touched = true; cost *= pack > 1 ? 1 + (num(dget('GRAVE_TOUCHED.costMult', 3), 3) - 1) / pack : num(dget('GRAVE_TOUCHED.costMult', 3), 3); }
        d.pendingCost = cost;
      }
    }
    d.budget = Math.min(d.budget, Math.max(bank, num(d.pendingCost, 0)));
    if (marchOn() && marchMult() <= 0) return;   // ROAD: nothing is bought from the bank either
    if (!d.pending || d.budget < d.pendingCost) return;
    // spawns that would pass the enemy cap stay banked
    const def = enemyDef(d.pending);
    const pack = Math.max(1, num(def.pack, 1));
    if (countEnemies() + incomingCount() + pack > S.enemyCap) return;
    if (!typeAllowed(d.pending) || (marchOn() && !marchAllows(d.pending))) { d.pending = null; return; }   // marchAllows: ROAD
    d.budget -= d.pendingCost;
    if (R.ambushT > 0 && risesInAmbush(d.pending)) ambushSpawn(d.pending, pack, d.touched);
    else queueSideSpawn(d.pending, pack, d.touched, marchOn() ? marchPlace(d.pending) : undefined);   // marchPlace: ROAD
    d.pending = null;
  }
  function incomingCount() { let n = 0; for (let i = 0; i < R.incoming.length; i++) n += R.incoming[i].n; return n; }
  function AP(k, d) { return dget('SPAWN.approach.' + k, d); }
  /** PLAYTEST1 §1.3: R.spawnStats {ahead, behind, inPlace} by the spawn x relative to the runner. */
  function countSpawn(x, inPlace) {
    const st = R.spawnStats || (R.spawnStats = { ahead: 0, behind: 0, inPlace: 0 });
    const rx = R.runner.x;
    if (inPlace) st.inPlace++;
    else if (x >= rx + num(AP('aheadCountFrom', 200), 200)) st.ahead++;
    else if (x < rx + num(AP('behindCountFrom', -40), -40)) st.behind++;
    else st.inPlace++;
  }
  /**
   * PLAYTEST1 §1.1-§1.3: every director entry is AHEAD, up the road near the horizon (ground x = approach.spawnX,
   * flyers x = approach.skyX), and walks toward the runner. 'behind' / 'sky_behind' map to their ahead sides (a safety
   * net for old data and debug calls; opts.flank keeps a real rear entry, which no data uses). The 0.8 s lead stays as
   * a queue delay (determinism and cap accounting); ahead entries draw no chevron, they are visible long before contact.
   */
  function queueSideSpawn(id, n, touched, opts) {
    const def = enemyDef(id);
    if (!def) return null;
    opts = opts || EMPTY;
    let side = opts.side || def.side || 'ahead';
    if (!opts.flank) { if (side === 'behind') side = 'ahead'; else if (side === 'sky_behind') side = 'sky_ahead'; }
    if (def.flying && side === 'ahead') side = 'sky_ahead';
    const VV = V();
    const sd = dget('SPAWN.sides.' + side, EMPTY);
    const left = side === 'behind' || side === 'sky_behind';
    let y;
    if (opts.y != null) y = opts.y;
    else if (def.flying) {
      const hi = !!sd.high;
      y = hi ? VV.skyTop + 10 + R.rng() * 50 : VV.skyTop + 30 + R.rng() * (VV.skyBottom - VV.skyTop - 60);
    } else if (left && R.rng() < num(sd.nearChariotChance, 0.6)) {
      y = clamp(R.runner.y + (R.rng() * 2 - 1) * num(sd.nearChariotRange, 80), VV.roadTop + 14, VV.roadBottom - 10);
    } else {
      // §1.2: uniform over the road band, laneBias of the packs aimed at the runner's lane ± laneBiasRange
      const band = AP('laneBand', null);
      const y0 = Array.isArray(band) ? num(band[0], VV.roadTop + 14) : VV.roadTop + 14, y1 = Array.isArray(band) ? num(band[1], VV.roadBottom - 10) : VV.roadBottom - 10;
      if (R.rng() < num(AP('laneBias', 0.35), 0.35)) y = clamp(R.runner.y + (R.rng() * 2 - 1) * num(AP('laneBiasRange', 60), 60), y0, y1);
      else y = y0 + R.rng() * (y1 - y0);
    }
    if (R.bridge > 0.5 && !def.flying) y = clamp(y, num(dget('EVENTS.bridge.roadTop', 342), 342) + 10, num(dget('EVENTS.bridge.roadBottom', 468), 468) - 8);
    let x;
    if (left) x = num(sd.xOffset, -40);
    else {
      x = def.flying ? num(AP('skyX', VV.w + num(sd.xOffset, 160)), 1120) : num(AP('spawnX', VV.w + num(sd.xOffset, 220)), 1180);
      x = Math.max(x, R.runner.x + num(AP('minAhead', 420), 420));
    }
    const inc = { id, n, touched: !!touched, side, x, y, t: num(opts.lead, num(dget('SPAWN.rules.chevronSec', 0.8), 0.8)), life: 0, left, opts, flying: !!def.flying, director: !opts.noBudget };
    inc.life = inc.t;
    if (inc.director && R.dir.surgeLeft > 0) inc.xp = num(dget('SPAWN.surgeMult', 2), 2) / sgRow('mult', 2);      // a bigger horde is worth what a small one is
    R.incoming.push(inc);
    // §4.3: the type's front-view walk frames are built before the pack is near (art_world, one sprite per >= 8 ms)
    warmEnemyType(id);
    return inc;
  }
  function warmEnemyType(id) {
    if (!HAS_DOM || !G.ART || typeof G.ART.warmEnemy !== 'function') return;
    const wm = S.warmedEnemies || (S.warmedEnemies = {});
    const px = Math.round(num(S.lay && S.lay.kR, 1) * S.dpr * 4) / 4;
    const key = id + '@' + px;
    if (wm[key]) return;
    wm[key] = true;
    safe('ART.warmEnemy', G.ART.warmEnemy, G.ART, id, px);
  }
  function updateIncoming(dt) {
    for (let i = 0; i < R.incoming.length; i++) {
      const inc = R.incoming[i];
      inc.t -= dt;
      if (inc.t > 0) continue;
      inc.done = true;
      spawnGroup(inc);
    }
    compact(R.incoming, inc => !inc.done);
  }
  function spawnGroup(inc) {
    const def = enemyDef(inc.id);
    const sep = num(def.params && def.params.separation, 22);
    const out = [];
    // PLAYTEST1 §1.3: an ahead pack spreads toward +x (further up the road), so it reads as a column coming down the road
    const dirX = inc.left ? -1 : 1;
    const vSp = num(AP('packSpreadV', 26), 26), cSp = num(AP('packSpreadMult', 1.2), 1.2);
    for (let k = 0; k < inc.n; k++) {
      let x = inc.x, y = inc.y;
      if (inc.n > 1) {
        if (def.formation === 'V') { const row = Math.ceil(k / 2), sgn = k % 2 ? -1 : 1; x += dirX * row * vSp; y += sgn * row * 18; }
        else { x += dirX * (k % 3) * sep * cSp; y += ((k % 2 ? -1 : 1) * Math.ceil(k / 2)) * sep; }
        if (!def.flying) y = clamp(y, V().roadTop + 10, V().roadBottom - 6);
      }
      const o = Object.assign({ side: inc.side, force: true }, inc.opts || EMPTY);
      o.touched = inc.touched && (k === 0 || inc.n === 1);
      o.counted = true;
      const e = spawnEnemyAt(inc.id, x, y, o);
      if (e) {
        e.entrySide = inc.side; out.push(e);
        if (inc.flying) e.flyGroup = inc;   // BOSSES2 PB, B7.9
        if (!inc.left) e.fadeSec = num(AP('fadeInSec', 0.6), 0.6);
        if (o.bearer) makeBearer(e);
        if (inc.xp > 0 && inc.xp < 1) e.xp *= inc.xp;
        if (inc.director) countSpawn(x, false);
      }
    }
    return out;
  }
  /** Grave Ambush (PLAYTEST1 §1.3): the dead claw up AHEAD and beside the road, x over [runner.x + 200, runner.x + 620]
   *  on either verge, never within 160 u of the runner (DESIGN §8.4). */
  function ambushSpawn(id, n, touched) {
    const VV = V();
    const minD = num(dget('EVENTS.grave_ambush.minDistFromChariot', 160), 160);
    const am = AP('ambush', null) || EMPTY;
    const rx = R.runner.x, a0 = rx + num(am.from, 200), a1 = rx + num(am.to, 620);
    for (let k = 0; k < n; k++) {
      let x = 0, y = 0, tries = 0;
      do {
        x = a0 + R.rng() * (a1 - a0);
        y = R.rng() < 0.5 ? VV.roadTop + 8 : VV.roadBottom - 4;
        tries++;
      } while (dist(x, y, R.runner.x, R.runner.y) < minD && tries < 12);
      if (dist(x, y, R.runner.x, R.runner.y) < minD) x = R.runner.x + minD + 20;
      const e = spawnEnemyAt(id, x, y, { touched: touched && k === 0, force: true, rise: true, side: 'verge', counted: true });
      if (e) { e.riseT = 0; addEffect('dust', x, y, { life: 0.6, r: 26 }); countSpawn(x, false); }
    }
  }

  /* ================================================================== the leg: milestones, warning, boss arrival, events (DESIGN §2.2, §8) */
  function roadSpeedNow() { try { return G.DATA.roadSpeed ? G.DATA.roadSpeed(R.leg) : 12; } catch (err) { return 12; } }
  function scrollSpeedNow() { try { return G.DATA.scrollSpeed ? G.DATA.scrollSpeed(R.leg) : roadSpeedNow() * 10; } catch (err) { return roadSpeedNow() * 10; } }
  function advanceDistance(m) {
    R.distance += m;
    R.legRoad = R.stage === 'road' ? R.distance - R.legStart : R.legRoad;
    milestones();
  }
  function milestones() {
    if (R.prologue) return;
    const every = num(dget('ROAD.milestoneEvery', 500), 500);
    let guard = 0;
    while (R.distance >= R.milestoneNext && guard++ < 50) {
      if (marchOn() && marchCoins()) { R.milestoneNext += every; continue; }   // ROAD: the coins on the road pay it
      let c = 10;
      try { c = G.DATA.milestoneCoins(R.milestoneNext / 1000); } catch (err) { c = 10 * coinScale(R.milestoneNext / 1000); }
      c *= num(R.runner.stats.coinMult, 1) * chainMult();
      addCoins(c, 'milestones');
      floatText('+' + Math.round(c), R.runner.x + 40, R.runner.y, 'coin', 90);
      sfx('coin', { pitch: 1.3 });
      R.milestoneNext += every;
    }
    if (guard > 0) checkpoint('mile');
  }
  function updateLeg(dt) {
    if (R.stage === 'road') {
      R.legRoad = R.distance - R.legStart;
      if (R.warned) R.warnT += dt;
      const warnAt = R.legLen - num(dget('BOSS_RULES.warnBefore', num(dget('ROAD.warnBefore', 150), 150)), 150);
      if (!R.warned && R.legRoad >= warnAt) bossWarning();
      // events at 25%, 50% and 75% of the road; never during the warning (DESIGN §8.4)
      for (let i = 0; i < R.events.length; i++) {
        const ev = R.events[i];
        if (ev.fired) continue;
        if (R.legRoad >= ev.at * R.legLen) {
          ev.fired = true;
          if (!R.warned) startEvent(ev.id);
        }
      }
      if (R.legRoad >= R.legLen && R.plannedBoss) { checkpoint('boss'); spawnBoss(R.plannedBoss); }
      else if (R.legRoad >= R.legLen && !R.plannedBoss) { planBoss(); if (!R.plannedBoss) { setupLeg(R.leg + 1, true); planBoss(); } }
    }
  }
  function bossWarning() {
    R.warned = true;
    R.warnT = 0;
    const B = bossDef(R.plannedBoss);
    const name = B ? upper(B.name) : upper(R.plannedBoss || '');
    const fin = !!(B && B.final), w = worldRow();
    const held = !fin && R.holds && R.holds[R.leg] && R.holds[R.leg].id === R.plannedBoss;
    banner(fin && w.gateBanner ? w.gateBanner : held ? fmt(dget('ROAD_MEMORY.text.ahead', '{NAME} IS WAITING ON STAGE {n}'), { NAME: name, n: R.leg }) : fmt(dget('BOSS_RULES.warnBanner', 'RIVAL AHEAD: {NAME}'), { NAME: name }), fin ? 'warn' : 'thrall', 3);
    sfx('boss_warn');
    if (fin) { sfx(B.mountVoice || 'boss_warn'); for (let i = 0; i < R.events.length; i++) R.events[i].fired = true; }
    // PLAYTEST1 §4.2: the next leg's biome props are built now, before its crossfade shows them
    if (HAS_DOM && G.ART && typeof G.ART.warmBiome === 'function') { try { const nb = biomeFor(R.leg + 1); if (nb && nb.id) G.ART.warmBiome(nb.id); } catch (err) { warn('ART.warmBiome', err); } }
    // hazards in progress end at the warning (events never overlap it)
    if (R.stormT > 0) R.stormT = Math.min(R.stormT, 1);
    R.ambushT = 0;
    // a late bridge ends here so its railings ramp out before the boss rides in; a held-back gift is dropped
    if (R.bridgeT > 0) R.bridgeT = 0;
    R.heldEvent = null;
    // every pickup on screen flies to the chariot now, so the leg's XP is not left scrolling off the left edge
    const vw = V().w;
    for (let i = 0; i < R.pickups.length; i++) { const p = R.pickups[i]; if (!p.dead && p.x >= 0 && p.x <= vw) p.mag = true; }
    // let the art module build the mount's sprite cache now (DESIGN §7.1, §14.5)
    try { if (G.ART && typeof G.ART.prepareBoss === 'function') G.ART.prepareBoss(R.plannedBoss); } catch (err) { warn('ART.prepareBoss', err); }
    // DUEL §2.1 / §5: the UI renders a missing stare-down face now; art warms the runner's duel frames
    emit({ type: 'boss_warning', bossId: R.plannedBoss, runnerId: R.runnerId, final: fin });
    if (duelEnabled() && G.ART && typeof G.ART.warmRunner === 'function') safe('ART.warmRunner', G.ART.warmRunner, G.ART, R.runnerId, 'duel');
  }

  /* ================================================================== events and set-pieces (DESIGN §8.4) */
  function evd(id) { return dget('EVENTS.' + id, EMPTY); }
  function eventH() { return H(dkmNow()) * worldDiff('foeHp'); }
  /**
   * Unicorn Stampede layout (DESIGN §8.4), rolled once per stampede: a free gap of st.free u at a random
   * height, and st.per stripe centres (between roadTop + half a stripe and roadBottom - half a stripe) that
   * cover the rest of the road without touching the gap. The road above and below the gap each get a share of
   * the stripes by length; a side too short for a whole stripe stays clear (the gap is then wider).
   */
  function stampedeLayout(st) {
    const VV = V();
    let top = VV.roadTop, bot = VV.roadBottom;
    if (R.bridge > 0.5) { top = num(dget('EVENTS.bridge.roadTop', 342), 342); bot = num(dget('EVENTS.bridge.roadBottom', 468), 468); }
    const def = enemyDef(st.id);
    const hw = num(def && def.params && def.params.stripeWidth, 50) / 2;
    const n = Math.max(1, Math.round(num(st.per, 3)));
    const free = clamp(num(st.free, 60), 0, Math.max(0, bot - top - 2 * hw));
    let gapY = top + R.rng() * Math.max(0, bot - top - free);
    // centre ranges that keep a whole stripe off the gap
    const segsAt = (g) => [[top + hw, g - hw], [g + free + hw, bot - hw]].filter((q) => q[1] >= q[0] - 1e-6);
    let segs = segsAt(gapY);
    if (!segs.length) { gapY = R.rng() < 0.5 ? top : bot - free; segs = segsAt(gapY); }   // a narrow road (the bridge): gap at an edge
    st.gapY = gapY; st.gapH = free;
    const ys = [];
    const place = (q, k) => {
      if (k <= 0) return;
      if (k === 1) { ys.push((q[0] + q[1]) / 2); return; }
      for (let i = 0; i < k; i++) ys.push(q[0] + (q[1] - q[0]) * i / (k - 1));
    };
    if (segs.length === 2) {
      const ca = segs[0][1] - segs[0][0] + 2 * hw, cb = segs[1][1] - segs[1][0] + 2 * hw;
      const na = n === 1 ? (ca >= cb ? 1 : 0) : clamp(Math.round(n * ca / (ca + cb)), 1, n - 1);
      place(segs[0], na); place(segs[1], n - na);
    } else if (segs.length === 1) place(segs[0], n);
    else for (let i = 0; i < n; i++) ys.push(i % 2 ? top + hw : bot - hw);
    st.ys = ys.map((y) => Math.round(y * 10) / 10);
    return st;
  }
  /** Gifts and choices that put a prop on the road wait while the bridge is up (DESIGN §8.4), so none lands on its planks. */
  const HELD_EVENTS = { oasis: 1, oracle_shrine: 1, hermes_cart: 1, golden_ram: 1, tomb_hoard: 1, cursed_amphora: 1 };
  function startEvent(id) {
    if (HELD_EVENTS[id] && (R.bridge > 0 || R.bridgeT > 0)) { R.heldEvent = id; return; }
    const E = evd(id);
    const VV = V();
    const r = R.runner;
    const nLeg = R.leg;
    switch (id) {
      case 'dust_storm':
        R.stormT = num(E.durationSec, 12);
        banner('DUST STORM', 'whisper', 1.6);
        break;
      case 'grave_ambush':
        banner(E.banner || 'THE GRAVES OPEN!', 'warn', 2);
        R.ambushLead = num(E.bannerLead, 1);
        break;
      case 'roadblock': {
        if (R.distance < num(E.columnsUntil, 5300)) {
          const lanes = VV.lanes || [335, 405, 475];
          const open = Math.floor(R.rng() * lanes.length) % lanes.length;
          const x = VV.w + 70;
          const hp = num(E.segmentHp, 250) * eventH();
          const segs = [];
          for (let i = 0; i < lanes.length; i++) {
            if (i === open) continue;
            if (segs.length >= num(E.lanesBlocked, 2)) break;
            const seg = addProp('roadblock', x, lanes[i] + 14, { hp, radius: num(VV.laneHeight, 70) / 2, noTarget: false, killerId: 'roadblock', touch: num(E.damage, 15) * Dm(dkmNow()) * worldDiff('foeDmg'), push: num(E.push, 120), lane: i });
            seg.tick = propContact;
            segs.push(seg);
          }
          telegraph({ shape: 'lane', lane: open, x: VV.w, y: lanes[open], width: num(VV.laneHeight, 70), safe: true, info: true, delay: 0, life: num(E.chevronLead, 2) + VV.w / Math.max(60, R.scroll || 120), color: 'safe' });
          banner('ROADBLOCK', 'whisper', 1.4);
        } else {
          const sn = Array.isArray(E.sentinels) ? E.sentinels : [1, 2];
          const count = sn[0] + Math.floor(R.rng() * (sn[sn.length - 1] - sn[0] + 1));
          for (let i = 0; i < count; i++) queueSideSpawn(E.sentinelId || 'khalkeos', 1, false, { side: 'ahead', lead: num(E.chevronLead, 2), y: (VV.lanes || [335, 405, 475])[i % 3] + 10 });
          banner('BRONZE SENTINELS', 'warn', 1.6);
        }
        break;
      }
      case 'unicorn_stampede': {
        banner(E.banner || 'HOOVES!', 'warn', 2);
        R.stampede = { wave: 0, waves: num(E.waves, 3), per: num(E.perWave, 3), gap: num(E.waveGap, 1.5), t: 0, id: E.enemyId || 'monokeros', free: num(E.minFreeGap, 60) };
        stampedeLayout(R.stampede);
        break;
      }
      case 'sirens_rock': {
        const x = VV.w + 90, y = VV.roadTop - 22;
        const rock = addProp('sirens_rock', x, y, { radius: 40, noTarget: true, hp: 1 });
        const hp = num(E.sirenHp, 50) * eventH();
        const sir = [];
        // the Sirens sit on the rock's top contour (art_world's sirens_rock blob) and draw after it (sortY), so the
        // player sees what to shoot; hits still follow their own x and y
        const seat = [-37, -41];
        for (let i = 0; i < num(E.sirens, 2); i++) {
          const s2 = addProp('siren', x - 22 + i * 44, y + seat[i % 2], { hp, radius: num(E.sirenR, 16), noTarget: false, flying: true, sortY: y + 1 });
          s2.onKilled = (e) => { const c = num(E.sirenCoins, 10) * coinScale(dkmNow()) * num(R.runner.stats.coinMult, 1); coinBurst(e.x, e.y, c, 'events'); };
          sir.push(s2);
        }
        R.sirens = { rock, sirens: sir, songT: 0 };
        break;
      }
      case 'bridge':
        R.bridgeT = num(E.durationSec, 20);
        banner('THE NARROW BRIDGE', 'whisper', 1.6);
        break;
      case 'oasis': {
        const lane = (VV.lanes || [335, 405, 475])[clamp(num(E.strip && E.strip.lane, 2), 0, 2)];
        const p = addProp('oasis', VV.w + 120, lane, { noTarget: true, radius: 30, w: num(E.strip && E.strip.w, 200), h: num(E.strip && E.strip.h, 40), used: false });
        p.tick = (e) => {
          if (e.used || R.turning || !groundedNow()) return;   // PLAYTEST2 item 13: feet on the ground
          const rr = R.runner;
          if (Math.abs(rr.x - e.x) <= e.w / 2 && Math.abs(rr.y - e.y) <= e.h / 2 + rr.radius * 0.5) {
            e.used = true;
            healRunner(rr.maxHp * num(E.healFrac, 0.3));
            R.oasisRegenT = num(E.regenSec, 10);
            addEffect('heal', rr.x, rr.y, { life: 0.8, r: 40, h: 30 });
          }
        };
        break;
      }
      case 'oracle_shrine': {
        const p = addProp('oracle_shrine', VV.w + 80, Math.min(VV.roadBottom - 12, num(dget('CHARIOT.boxY1', 500), 500)), { noTarget: true, radius: 26, used: false });
        p.tick = (e) => {
          if (e.used || R.turning) return;
          if (dist(R.runner.x, R.runner.y, e.x, e.y) <= num(E.radius, 80)) { e.used = true; queueOffer({ type: 'oracle', n: num(E.choices, 2) }); addEffect('shield', e.x, e.y, { life: 0.6, r: 50, color: '#FFD54A', h: 30 }); }
        };
        break;
      }
      case 'hermes_cart': {
        const cost = num(E.costPerLeg, 30) * nLeg;
        const ly = (VV.lanes || [335, 405, 475])[Math.floor(R.rng() * 3) % 3];
        const p = addProp('hermes_cart', VV.w + 60, ly, { noTarget: true, radius: 30, scroll: false, used: false, life: num(E.durationSec, 10), cost });
        p.tick = (e, dt) => {
          e.life -= dt;
          const hold = V().w * num(E.stopAt, 0.5);
          e.vx = e.life > 0 ? clamp((hold - e.x) * 1.5, -160, 160) : 260;
          if (e.used || R.turning || R.death) return;      // only a living runner pays
          if (dist(R.runner.x, R.runner.y, e.x, e.y) <= e.radius + R.runner.radius) {
            if (R.coins >= e.cost) {
              e.used = true;
              R.coins -= e.cost;
              R.coinsBy.events -= e.cost;
              R.tally.spent = num(R.tally.spent, 0) + e.cost;      // spent, but earned all the same (the drachmae deeds)
              floatText('\u2212' + Math.round(e.cost), e.x, e.y, 'coin', 40);
              queueOffer({ type: 'level', floor: E.floor || 'rare', free: true });
              sfx('coin', { pitch: 0.8 });
            } else if (!e.toldPoor) { e.toldPoor = true; floatText('NOT ENOUGH DRACHMAE', e.x, e.y, 'text', 40); }
          }
        };
        banner(String(E.caption || 'HERMES\u2019 CART: {n} DRACHMAE').replace('{n}', Math.round(cost)), 'whisper', 2);
        break;
      }
      case 'golden_ram': {
        const p = addProp('golden_ram', VV.w * 0.72, VV.roadTop - 6, { hp: num(E.hp, 300) * eventH(), radius: num(E.r, 22), noTarget: false, scroll: false, life: num(E.windowSec, 8) });
        p.vy = (VV.roadBottom - VV.roadTop + 20) / Math.max(1, num(E.windowSec, 8));
        p.tick = (e, dt) => { e.life -= dt; e.vx = -R.scroll * 0.35 + Math.sin(e.age * 3) * 30; e.facing = 1; if (e.life <= 0) { e.vy = 0; e.vx = 320; } };
        p.onKilled = (e) => {
          const c = num(E.coinsPerLeg, 50) * nLeg * num(R.runner.stats.coinMult, 1);
          coinBurst(e.x, e.y, c, 'events');
          for (let i = 0; i < num(E.levelUps, 1); i++) queueOffer({ type: 'level', free: true });
        };
        banner('THE GOLDEN RAM', 'whisper', 1.6);
        break;
      }
      case 'tomb_hoard': {
        const y = VV.roadTop + 30 + R.rng() * (VV.roadBottom - VV.roadTop - 60);
        const p = addProp('tomb_hoard', VV.w + 70, y, { hp: num(E.hp, 150) * eventH(), radius: num(E.r, 28), noTarget: false });
        p.onKilled = (e) => {
          const n = num(E.coinsMin, 15) + Math.floor(R.rng() * (num(E.coinsMax, 25) - num(E.coinsMin, 15) + 1));
          coinBurst(e.x, e.y, n * coinScale(dkmNow()) * num(R.runner.stats.coinMult, 1), 'events');
          addEffect('dust', e.x, e.y, { life: 0.6, r: 40 });
        };
        break;
      }
      case 'cursed_amphora': {
        const y = clamp(r.y + (R.rng() - 0.5) * 120, VV.roadTop + 20, VV.roadBottom - 10);
        const p = addProp('cursed_amphora', VV.w + 60, y, { noTarget: true, radius: num(E.r, 18), used: false });
        p.tick = (e) => {
          if (e.used || R.turning || !groundedNow()) return;
          if (dist(R.runner.x, R.runner.y, e.x, e.y) <= e.radius + R.runner.radius) {
            e.used = true; e.dead = true;
            R.amphoraT = num(E.durationSec, 60);
            banner('CURSED AMPHORA: +50% DRACHMAE, +30% ENEMY DAMAGE', 'warn', 2.4);
            addEffect('smoke', e.x, e.y, { life: 0.8, r: 40, color: '#2A1E3A', h: 10 });
          }
        };
        break;
      }
      default: break;
    }
    R.lastEvent = id;
  }
  /** Is he over (or just down from) something low that lies on the road? From clearFrom after the take-off to the end of the landing grace, without a gap (ROADPLAN B3). */
  function overLow(source) {
    if (airClears(LOW, source)) return true;
    const j = R.jump;
    if (!j) return false;
    if (j.on) return !(j.fallT > 0) && R.t - j.t0 >= JC('clearFrom', 0.04) - 1e-6;
    return R.t - j.landT < JC('landGraceSec', 0.35);
  }
  /** Roadblock columns: touching one deals 15 × Dm(D) and pushes back (DESIGN §8.4). */
  function propContact(e, dt) {
    e.contactT = num(e.contactT, 0) - dt;
    if (!e.tipDone && e.x < V().w - 60) { e.tipDone = true; if (!R.roadJumpTip) { R.roadJumpTip = true; duelTip('jumpRoad'); } }
    if (e.contactT > 0 || R.turning) return;
    const r = R.runner;
    const rr = e.radius + r.radius, fix = !!dget('JUMP.graceFix', false);   // graceFix: 14 u deep instead of 35 (at 120 u/s a jump does not last as long as a deep one is touched), and no gap at the end of the jump
    if (Math.abs(e.x - r.x) <= (fix ? 14 + r.radius : rr) && Math.abs(e.y - r.y) <= rr * 0.8) {
      if (fix && overLow(e.killerId || e.id)) return;
      // PLAYTEST2 item 13: a column is low; coming down on one is free for landGraceSec
      if (airClears(LOW, e.killerId || e.id) || (R.jump && R.t - R.jump.landT < num(dget('JUMP.landGraceSec', 0.35), 0.35))) return;
      e.contactT = 0.5;
      hurtRunner(num(e.touch, 15), e.killerId || e.id, { contact: true, low: true, knock: { x: -num(e.push, 120), y: 0 } });
    }
  }
  function updateEvents(dt) {
    const VV = V();
    // dust storm
    if (R.stormT > 0) {
      R.stormT -= dt;
      R.storm = Math.min(1, R.storm + dt);
      R.stormSfxT = num(R.stormSfxT, 0) - dt;
      if (R.stormSfxT <= 0) { R.stormSfxT = 0.5; sfx(evd('dust_storm').sound || 'storm'); }
    } else if (R.storm > 0) { R.storm = Math.max(0, R.storm - dt); if (R.storm <= 0) sfxStop('storm'); }
    // grave ambush: the banner leads by 1 s
    if (R.ambushLead > 0) { R.ambushLead -= dt; if (R.ambushLead <= 0) { R.ambushLead = 0; R.ambushT = num(evd('grave_ambush').durationSec, 10); } }
    if (R.ambushT > 0) R.ambushT -= dt;
    // stampede waves
    const st = R.stampede;
    if (st) {
      st.t -= dt;
      if (st.t <= 0) {
        // every wave runs on the same stripes around the one free gap rolled at the start (DESIGN §8.4)
        if (!st.ys) stampedeLayout(st);
        const ys = st.ys;
        for (let i = 0; i < ys.length; i++) queueSideSpawn(st.id, 1, false, { side: 'ahead', y: ys[i], stripeY: ys[i], stampede: true });
        st.wave++;
        if (marchOn()) st.ys = null;   // ROAD: a new gap for every wave
        st.t = st.gap;
        if (st.wave >= st.waves) R.stampede = null;
      }
    }
    // Sirens' Rock: pull toward the rock while it is on screen, sing
    const sr = R.sirens;
    if (sr) {
      const rock = sr.rock;
      if (!rock || rock.dead) { R.sirens = null; sfxStop('atk_siren_song'); }
      else if (rock.x < VV.w + 20 && rock.x > -40 && !R.turning) {
        const alive = sr.sirens.some(s2 => !s2.dead);
        if (alive) {
          const r = R.runner, dx = rock.x - r.x, dy = rock.y - r.y, d = Math.hypot(dx, dy) || 1;
          const pull = num(evd('sirens_rock').pull, 60);
          r.x += dx / d * pull * dt; r.y += dy / d * pull * dt;
          sr.songT -= dt;
          if (sr.songT <= 0) { sr.songT = 0.5; sfx(evd('sirens_rock').sound || 'atk_siren_song'); }
        }
      }
    }
    // bridge
    if (R.bridgeT > 0) { R.bridgeT -= dt; R.bridge = Math.min(1, R.bridge + dt); }
    else if (R.bridge > 0) R.bridge = Math.max(0, R.bridge - dt);
    // a gift held back while the bridge was up comes once the railings are gone (dropped if the warning came first)
    if (R.heldEvent && !(R.bridgeT > 0) && !(R.bridge > 0)) { const id = R.heldEvent; R.heldEvent = null; if (!R.warned && R.stage === 'road' && !R.turning) startEvent(id); }
    // oasis regen, amphora
    if (R.oasisRegenT > 0) { R.oasisRegenT -= dt; healRunnerQuiet(num(evd('oasis').regen, 2) * dt); }
    if (R.amphoraT > 0) R.amphoraT -= dt;
  }
  function healRunnerQuiet(a) { const r = R.runner; r.hp = Math.min(r.maxHp, r.hp + Math.max(0, a)); }

  /* ================================================================== level-up cards (DESIGN §10.2, §10.3) */
  function blessingDef(id) { return dget('BLESSINGS.' + id, null); }
  function rarityDef(id) { return dget('RARITY.' + id, null) || { levels: 1, heal: 0, fullHeal: false, evolve: false }; }
  function slotAWeapon() { for (let i = 0; i < R.weapons.length; i++) if (R.weapons[i].slot === 'A') return R.weapons[i]; return null; }
  /** Slot A can evolve: at max level, not evolved, its paired blessing owned at any level (DESIGN §4.0). */
  function apotheosisReady() {
    const w = slotAWeapon();
    if (!w || w.evolved || !w.def || !w.def.evolution) return false;
    if (w.level < num(w.def.maxLevel, 5)) return false;
    const b = w.def.evolution.blessing;
    return !b || num(R.blessings[b], 0) > 0;
  }
  /** The blessing slot A's Apotheosis still waits for (null: none, held already, or evolved). */
  function pairWanted() {
    const w = slotAWeapon(), b = w && !w.evolved && w.def && w.def.evolution ? w.def.evolution.blessing : null;
    return b && num(w.level, 1) >= num(dget('ROAD_MEMORY.form.hintFrom', 3), 3) && !(num(R.blessings[b], 0) > 0) ? b : null;
  }
  function evolveSlotA() {
    const w = slotAWeapon();
    if (!w || w.evolved || !w.evoId) return false;
    w.level = num(w.def && w.def.maxLevel, 5);
    w.evolved = true;
    R.tally.evos++;
    if (R.forms.indexOf(w.evoId) < 0) R.forms.push(w.evoId);
    refreshWeaponStats(w);
    resetWeapon(w, W);
    banner('BEST FORM: ' + upper((w.def.evolution && w.def.evolution.name) || w.evoId), 'banner', 2.4);
    sfx('level_up', { pitch: 1.25 });
    if (flashesOn()) R.flash = Math.max(R.flash, 0.5);
    addEffect('betray_flash', R.runner.x, R.runner.y, { life: 0.5, r: 80, color: '#FFD54A', h: 30 });
    return true;
  }
  function weaponTitle(id) { const d = weaponDef(id); return d ? d.name || id : id; }
  function weaponDesc(id, lvl) {
    const d = weaponDef(id);
    if (!d) return '';
    const lt = d.levelText || (Array.isArray(d.levels) ? d.levels.map(l => l && l.text) : null);
    if (lvl > 1 && Array.isArray(lt) && lt[lvl - 1]) return String(lt[lvl - 1]);
    return d.desc || '';
  }
  /** BOSSES2 C1 rule 7: a card says what every level it gives does, also when it gives two or a new weapon starts above level 1. */
  function levelWords(id, from, to) { return typeof G.DATA.levelLines === 'function' ? G.DATA.levelLines(id, from, to).join(' ') : ''; }
  /** Builds one offer of cards. offer: {type:'level'|'urn'|'due'|'oracle', floor, n}. */
  function genChoices(offer) {
    const L = dget('LEVELUP', EMPTY);
    const WT = L.weights || { weapon_up: 1.4, weapon_new: 1, blessing_up: 1.2, blessing_new: 1 };
    const rs = R.runner.stats;
    const floor = offer.type === 'due' ? (dget('HANDOFF.betrayersDueFloor', 'rare')) : (offer.floor || null);
    let n = Math.max(1, num(L.cards, 3));
    const tfx = traitFx();
    const firstCards = tfx.firstLevelUpCards != null ? num(tfx.firstLevelUpCards, 0) : (R.trait === 'gift_bearer' ? num(R.traitDef && R.traitDef.firstLevelUpCards, 4) : 0);
    if (firstCards > n && !R.firstLevelUpDone && offer.type !== 'oracle') n = firstCards;
    if (offer.type === 'oracle') n = Math.max(1, num(offer.n, 2));
    if (offer.cards > 0) n = offer.cards;
    offer.cards = n;
    const pool = [];
    if (offer.type !== 'oracle') {
      const def = runnerDef(R.runnerId) || {};
      const slots = def.slots || {};
      ['A', 'B', 'C', 'D'].forEach(sl => {
        const id = slots[sl];
        const wd = weaponDef(id);
        if (!wd) return;
        const w = findWeapon(id);
        const mx = num(wd.maxLevel, 5);
        if (w && w.level >= mx) return;
        pool.push({ kind: w ? 'weapon_up' : 'weapon_new', id, cur: w ? w.level : 0, max: mx, w: num(w ? WT.weapon_up : WT.weapon_new, 1), slot: sl });
      });
    }
    const held = Object.keys(R.blessings).filter(k => R.blessings[k] > 0);
    const maxB = num(L.maxBlessings, 6);
    const order = dget('BLESSING_ORDER', Object.keys(dget('BLESSINGS', {})));
    for (let i = 0; i < order.length; i++) {
      const id = order[i];
      const bd = blessingDef(id);
      if (!bd) continue;
      const cur = num(R.blessings[id], 0);
      const mx = num(bd.maxLevel, 5);
      if (cur >= mx) continue;
      if (!cur && held.length >= maxB) continue;
      pool.push({ kind: cur ? 'blessing_up' : 'blessing_new', id, cur, max: mx, w: num(cur ? WT.blessing_up : WT.blessing_new, 1) });
    }
    const picks = [];
    if (offer.type !== 'oracle' && apotheosisReady()) {
      const w = slotAWeapon();
      picks.push({ kind: 'evolve', id: w.evoId, cur: w.level, max: w.level, base: w.id });
    }
    const avail = pool.slice();
    while (picks.length < n && avail.length) {
      let tot = 0;
      for (let i = 0; i < avail.length; i++) tot += avail[i].w;
      let x = R.rng() * tot, k = avail.length - 1;
      for (let i = 0; i < avail.length; i++) { x -= avail[i].w; if (x < 0) { k = i; break; } }
      picks.push(avail[k]);
      avail.splice(k, 1);
    }
    // DUEL §4.6: the run's roadside offering puts that god's card in the first level-up (replacing a random card)
    if (R.offering && offer.type !== 'oracle' && offer.type !== 'due') {
      const bid = String(R.offering).replace(/^c:/, '');
      R.offering = null;
      const have = picks.findIndex(p => (p.kind === 'blessing_new' || p.kind === 'blessing_up') && p.id === bid);
      const ent = pool.find(p => (p.kind === 'blessing_new' || p.kind === 'blessing_up') && p.id === bid);
      if (have < 0 && ent) {
        const slots = [];
        for (let i = 0; i < picks.length; i++) if (picks[i].kind !== 'evolve') slots.push(i);
        if (slots.length && picks.length >= n) picks[slots[Math.min(slots.length - 1, Math.floor(R.rng() * slots.length))]] = Object.assign({ offering: true }, ent);
        else picks.push(Object.assign({ offering: true }, ent));
      }
    }
    if (picks.length < n && offer.type !== 'oracle') {
      const F = L.fillers || {};
      const fl = [{ kind: 'heal', id: (F.heal && F.heal.id) || 'honey_cake' }, { kind: 'coins', id: (F.coins && F.coins.id) || 'drachma_pouch' }];
      for (let i = 0; picks.length < n && i < fl.length; i++) picks.push(fl[i]);
    }
    const out = [];
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i];
      let rar = 'common';
      try { rar = G.DATA.rollRarity ? G.DATA.rollRarity(R.rng(), num(rs.luck, 0), R.level, floor) : (floor || 'common'); } catch (err) { rar = floor || 'common'; }
      if (p.kind === 'evolve') rar = 'legendary';
      const rd = rarityDef(rar);
      const c = { kind: p.kind, id: p.id, level: 0, rarity: rar, title: '', desc: '' };
      if (p.kind === 'weapon_new' || p.kind === 'weapon_up') {
        c.level = Math.min(p.max, p.cur + num(rd.levels, 1));
        c.title = weaponTitle(p.id);
        c.desc = levelWords(p.id, p.cur, c.level) || weaponDesc(p.id, c.level);
        c.slot = p.slot;
      } else if (p.kind === 'blessing_new' || p.kind === 'blessing_up') {
        c.kind = 'blessing';
        c.isNew = p.kind === 'blessing_new';
        c.level = Math.min(p.max, p.cur + num(rd.levels, 1));
        const bd = blessingDef(p.id) || {};
        c.title = bd.name || p.id;
        c.desc = levelWords(p.id, p.cur, c.level) || bd.desc || '';
        if (p.offering) c.offering = true;
      } else if (p.kind === 'evolve') {
        const wd = weaponDef(p.base) || {};
        c.level = p.max; c.base = p.base;
        c.title = (wd.evolution && wd.evolution.name) || p.id;
        c.desc = (wd.evolution && wd.evolution.desc) || '';
      } else if (p.kind === 'heal') {
        const F = (L.fillers && L.fillers.heal) || {};
        c.title = F.name || 'Honey Cake'; c.desc = F.desc || 'Get back 30% of your health.';
        c.amount = num(F.amount, 0.3);
      } else if (p.kind === 'coins') {
        const F = (L.fillers && L.fillers.coins) || {};
        let amt = 25 * R.leg;
        try { amt = G.DATA.pouchCoins ? G.DATA.pouchCoins(R.leg) : amt; } catch (err) { /* default */ }
        c.amount = amt;
        c.title = F.name || 'Drachma Pouch'; c.desc = fmt(F.desc || '+{n} drachmae', { n: Math.round(amt) });
      }
      out.push(c);
    }
    out.rerolls = R.rerolls;
    out.reason = offer.type;
    if (offer.type === 'due') { out.due = true; out.betrayersDue = true; }
    if (offer.type === 'oracle') out.blessingsOnly = true;
    out.takeCoins = takeCoinsAmount();
    return out;
  }
  function takeCoinsAmount() { try { return G.DATA.takeCoins ? G.DATA.takeCoins(R.leg) : 20 * R.leg; } catch (err) { return 20 * R.leg; } }
  /** Opens the next queued offer once play allows it (0.15 s ease into the pause, §10.2). */
  function updateOffers(dtReal) {
    if (!R.offers.length || R.modal || busySeq() || R.ended || R.runnerDead) { R.levelEase = -1; return; }
    if (R.offerDelay > 0) { R.offerDelay -= dtReal; return; }
    if (R.levelEase < 0 && marchOn() && marchCardWait()) return;   // ROAD
    if (R.levelEase < 0) { R.levelEase = num(dget('LEVELUP.slowmoSec', 0.15), 0.15); return; }
    R.levelEase -= dtReal;
    if (R.levelEase > 0) return;
    R.levelEase = -1;
    openOffer(R.offers.shift());
  }
  function openOffer(offer) {
    const choices = offer.ready ? readyCards(offer) : genChoices(offer);
    R.choiceOffer = offer;
    R.choices = choices;
    if (offer.type !== 'oracle') R.firstLevelUpDone = true;
    openModal('levelup', { offer, choices });
    sfx('level_up');
    const h = S.hooks && S.hooks.onLevelUp;
    if (R.debugAuto) R.modal.autoT = 0.25;
    else if (typeof h === 'function') {
      safe('hooks.onLevelUp', h, S.hooks, choices);
      autoCard();
    } else R.modal.autoT = num(dget('LEVELUP.autopilotPickSec', 2.5), 2.5);
  }
  /** BOSSES2 PC, item 8: the test autopilot (no button, row or key turns it on) answers an open card itself after a moment. The UI only
   *  shows the card; `auto_card` tells it to close. */
  function autoCard() {
    const m = R && R.modal;
    if (!m || !R.autopilot || m.autoT != null) return;
    if (m.type === 'levelup') m.autoT = num(dget('LEVELUP.autopilotPickSec', 2.5), 2.5);
    else if (m.type === 'handoff') m.autoT = num(dget('HANDOFF.autopilotConfirmSec', 2.5), 2.5);
  }
  /** Autopilot card priority (DESIGN §3.7). */
  function autoPickIndex(choices) {
    const pr = dget('LEVELUP.autopilotPriority', ['evolve', 'weapon_up_slotA', 'weapon_up', 'weapon_new', 'blessing_up', 'blessing_new', 'filler']);
    const pair = remembers('forms') ? pairWanted() : null;      // half of the Apotheosis: right after the Apotheosis itself
    let best = 0, br = 99;
    for (let i = 0; i < choices.length; i++) {
      const c = choices[i];
      let key = c.kind;
      if (c.kind === 'weapon_up' && c.slot === 'A') key = 'weapon_up_slotA';
      else if (c.kind === 'blessing') key = c.isNew ? 'blessing_new' : 'blessing_up';
      else if (c.kind === 'heal' || c.kind === 'coins') key = 'filler';
      let rk = pr.indexOf(key);
      if (rk < 0) rk = pr.length;
      if (pair && c.kind === 'blessing' && c.id === pair) rk = 0.5;
      if (rk < br) { br = rk; best = i; }
    }
    return best;
  }
  function applyChoice(choice) {
    if (!R || R.ended) return false;
    const m = R.modal;
    // a card only counts against an open level-up (a stale card screen must not grant a free pick)
    if (!m || m.type !== 'levelup') return false;
    const offer = m && m.type === 'levelup' ? m.data && m.data.offer : null;
    const c = choice || null;
    if (c) {
      const rd = rarityDef(c.rarity || 'common');
      const r = R.runner;
      let overflow = 0;
      switch (c.kind) {
        case 'weapon_new': case 'weapon_up': case 'weapon': {
          const def = weaponDef(c.id);
          if (!def || !(runnerDef(R.runnerId) || {}).slots || Object.values(runnerDef(R.runnerId).slots).indexOf(def.id) < 0) break;
          const w = findWeapon(def.id);
          const cur = w ? w.level : 0;
          const mx = num(def.maxLevel, 5);
          const target = c.level > cur ? c.level : cur + num(rd.levels, 1);
          overflow = Math.max(0, target - mx);
          setWeaponLevel(def.id, Math.min(mx, target));
          sfx('level_up', { pitch: 1.1 });
          break;
        }
        case 'evolve': evolveSlotA(); break;
        case 'blessing': case 'blessing_new': case 'blessing_up': {
          const bd = blessingDef(c.id);
          if (!bd) break;
          const cur = num(R.blessings[c.id], 0);
          const mx = num(bd.maxLevel, 5);
          const target = c.level > cur ? c.level : cur + num(rd.levels, 1);
          overflow = Math.max(0, target - mx);
          R.blessings[c.id] = Math.min(mx, target);
          R.statsDirty = true;
          computeStats();
          break;
        }
        case 'heal': healRunner(r.maxHp * num(c.amount, num(dget('LEVELUP.fillers.heal.amount', 0.3), 0.3))); break;
        case 'coins': {
          let amt = num(c.amount, 0);
          if (!(amt > 0)) amt = c.skip || c.id === 'take_drachmae' ? takeCoinsAmount() : (G.DATA.pouchCoins ? G.DATA.pouchCoins(R.leg) : 25 * R.leg);
          addCoins(amt, 'other');
          floatText('+' + Math.round(amt), r.x, r.y, 'coin', 90);
          break;
        }
        default: break;
      }
      const isCard = c.kind !== 'coins' || !c.skip;
      if (isCard && c.kind !== 'heal' && c.kind !== 'coins') {
        if (rd.fullHeal) healRunner(r.maxHp);
        else if (num(rd.heal, 0) > 0) healRunner(r.maxHp * num(rd.heal, 0));
        if (overflow > 0) healRunner(r.maxHp * num(dget('RARITY.overflowHealFrac', 0.1), 0.1) * overflow);
        if (rd.evolve && c.kind !== 'evolve' && apotheosisReady()) evolveSlotA();
      }
    }
    if (m && m.type === 'levelup') closeModal();
    R.choices = null; R.choiceOffer = null;
    if (offer && offer.type === 'due') { R.offerDelay = Math.max(R.offerDelay, 0.25); R.debugAuto = false; }
    return true;
  }
  function reroll() {
    if (!R || !R.modal || R.modal.type !== 'levelup' || R.rerolls <= 0) return null;
    R.rerolls--;
    const offer = R.modal.data.offer;
    const ch = genChoices(offer);
    R.modal.data.choices = ch;
    R.choices = ch;
    sfx('ui_click');
    return ch;
  }

  /* ================================================================== regen, revives and run end */
  function updateRegen(dt) {
    const r = R.runner;
    const rg = num(r.stats.regen, 0) + Math.max(0, num(traitFx().regenAdd, 0));   // GODS §1.5 regenAdd (HP/s while alive)
    if (rg > 0 && r.hp > 0 && r.hp < r.maxHp && !R.runnerDead && !R.resumeBoss) r.hp = Math.min(r.maxHp, r.hp + rg * dt);
    if (r.shieldT > 0) { r.shieldT -= dt; if (r.shieldT <= 0) r.shield = 0; }
    for (const k in r.status) { const o = r.status[k]; o.sec = num(o.sec, 0) - dt; if (o.sec <= 0) delete r.status[k]; }
    if (r.vulns) for (const k in r.vulns) { const v = r.vulns[k]; v.sec -= dt; if (v.sec <= 0) delete r.vulns[k]; }
  }
  function tryRevive() {
    if (R.boss && R.boss.final && R.stage === 'boss') { R.skipRevive = false; return false; }   // PLAYTEST3: one chance; the revive stays unspent
    if (R.skipRevive) { R.skipRevive = false; return false; }
    if (R.revives <= 0 || R.forceDeath) return false;
    R.revives--; R.revivesUsed = num(R.revivesUsed, 0) + 1;
    const rv = dget('UPGRADES.breath_of_asclepius.revive', { hpFrac: 0.5, invulnSec: 2, push: 250 });
    const r = R.runner;
    R.runnerDead = false;
    r.hp = r.maxHp * num(rv.hpFrac, 0.5);
    r.invuln = Math.max(num(r.invuln, 0), num(rv.invulnSec, 2));
    r.blinkHz = 10;
    const push = num(rv.push, 250);
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e.dead || e.prop || e.isBoss) continue;
      const dx = e.x - r.x, dy = e.y - r.y, d = Math.hypot(dx, dy) || 1;
      if (d < push) { e.kx += dx / d * (push - d) * 6 * (1 - clamp01(num(e.mass, 0))); e.ky += dy / d * (push - d) * 3 * (1 - clamp01(num(e.mass, 0))); }
    }
    compact(R.eshots, p => dist(p.x, p.y, r.x, r.y) > push);
    addEffect('shield', r.x, r.y, { life: 1, r: 90, color: '#FFD54A', h: 30 });
    banner('BREATH OF ASCLEPIUS', 'whisper', 1.6);
    sfx('heal');
    return true;
  }
  function healedOut() { const h = R.healed || EMPTY; return { boss: Math.round(num(h.boss, 0)), pickup: Math.round(num(h.pickup, 0)) }; }
  function killerName(id) {
    try { if (G.DATA.killerText) return G.DATA.killerText(id); } catch (err) { /* fall through */ }
    return id;
  }
  function endRun(reason) {
    if (!R || R.ended) return null;
    if (R.prologue) { endPrologue('skip'); return null; }   // TUTORIAL D.3: a prologue never has a result
    R.ended = true;
    const dk = R.death ? R.death.kind : null;
    const end = reason === 'quit' || reason === 'world_clear' || reason === 'final_loss' ? reason : dk === 'boss' ? 'boss_out' : 'road_out';
    R.modal = null;
    R.cut = null; R.turning = null; R.death = null; R.victory = null; R.boom = null; R.rise = null; R.flung.length = 0; if (R.corpses) R.corpses.length = 0;
    resetDuel();
    R.duel.camBlend = 0; R.duelCam = null;
    R.jump = newJump(); R.tapMove = null; S.drag = null; S.gest = null; clearButtons();
    cleanupLoops();
    if (R.chainSpans.length) R.chainSpans[R.chainSpans.length - 1].to = R.distance;
    flushFate(true);   // ECONOMY §1.3: no thread that dropped is ever lost
    const sv = getSave();
    const st = sv && sv.stats ? sv.stats : {};
    const legs = R.leg;
    const killedBy = reason === 'quit' ? 'quit' : reason === 'world_clear' ? null : (R.killedBy || (R.boss ? R.boss.id : 'spartos'));
    const by = {};
    for (const k in R.coinsBy) by[k] = Math.max(0, Math.floor(R.coinsBy[k]));
    const result = {
      distance: Math.floor(R.distance), timeSec: Math.floor(R.timeSec), coins: Math.max(0, Math.floor(R.coins)), kills: R.kills, legs,
      chain: R.chain.slice(), killedBy, killedByText: killedBy ? killerName(killedBy) : '', level: R.level,
      best: { distance: R.distance > num(st.bestDistance, 0), legs: legs > num(st.bestLegs, 0) },
      breakdown: by, reason: reason || 'death', turnings: R.turnings, chainSpans: R.chainSpans.map(s => ({ id: s.id, from: Math.floor(s.from), to: Math.floor(s.to == null ? R.distance : s.to) })),
      seenBetrayal: Object.assign({}, R.seenBetrayal), met: R.met.slice(), seed: R.seed,
      // PLAYTEST3 D: how it ended, the world, the hearts, the bosses beaten (chain = who the player ran as)
      end, worldId: R.worldId, first: end === 'world_clear' && !!R.firstClear, stage: R.leg, hearts: R.hearts, heartsMax: R.heartsMax, heartsLost: R.heartsLost, heartsGained: R.heartsGained,
      forms: R.forms.slice(), losses: R.losses.slice(), beaten: R.beaten.slice(), finalHpLeft: end === 'final_loss' ? num(R.finalHpLeft, 1) : null,
      bossesBeaten: R.beaten.length, healed: healedOut(), foxCatches: num(R.foxCatches, 0), revivesUsed: num(R.revivesUsed, 0), tally: tallyOut(),
      // ECONOMY §1.5: Fate Threads picked up this run (after the flush), by source
      fate: Math.max(0, Math.floor(num(R.fate, 0))), fateBy: { enemies: Math.max(0, Math.floor(num(R.fateBy.enemies, 0))), bosses: Math.max(0, Math.floor(num(R.fateBy.bosses, 0))) },
    };
    R.result = result;
    music('results');
    if (reason !== 'quit' && reason !== 'world_clear') sfx('run_over');
    S.idleBiome = R.biome ? R.biome.id : S.idleBiome;
    S.idlePick = null;   // the results stand in front of the road just run; the title sets its own backdrop again
    S.warmQ = null;
    if (G.ART && typeof G.ART.trimCaches === 'function') safe('ART.trimCaches', G.ART.trimCaches, G.ART, { world: R.worldId });
    const h = S.hooks && S.hooks.onRunEnd;
    if (typeof h === 'function') safe('hooks.onRunEnd', h, S.hooks, result);
    return result;
  }
  function checkDeath() {
    if (!R.runnerDead || R.ended || R.death) return;
    if (R.prologue) { R.runnerDead = false; R.runner.hp = R.runner.maxHp; return; }
    if (R.turning) { R.runnerDead = false; if (R.runner.hp <= 0) R.runner.hp = 1; return; }
    if (!tryRevive()) startDeath();
  }

  /* ================================================================== input (DESIGN §3.5; core owns it on the canvas and window) */
  const KEYS = {
    up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    attack: ['KeyJ'], special: ['KeyK'], ability: ['KeyL', 'Space', 'KeyE'], pause: ['KeyP', 'Escape'],
    jump: ['KeyI'],   // PLAYTEST2 item 13
    sky: ['KeyU'], road: ['KeyH'],   // BOSSES2 PC, B7.5
    pick: ['Digit1', 'Digit2', 'Digit3', 'Digit4'], reroll: ['KeyR'], skip: ['KeyX'],
  };
  function keyList(name) { const k = dget('CONTROLS.keys.' + name, null); return Array.isArray(k) ? k : KEYS[name]; }
  function isKey(name, code) { return keyList(name).indexOf(code) >= 0; }
  function typingTarget(ev) {
    const t = ev && ev.target;
    if (!t || !t.tagName) return false;
    const tg = t.tagName.toUpperCase();
    return tg === 'INPUT' || tg === 'TEXTAREA' || tg === 'SELECT' || !!t.isContentEditable;
  }
  function hasHook(name) { return !!(S.hooks && typeof S.hooks[name] === 'function'); }
  function onKeyDown(ev) {
    if (typingTarget(ev)) return;
    const code = ev.code || '';
    if (R && R.prologue && !ev.repeat && !R.modal && !isKey('pause', code) && !(ev.target && ev.target.tagName === 'BUTTON')) proTap();
    const moveKey = isKey('up', code) || isKey('down', code) || isKey('left', code) || isKey('right', code);
    if (moveKey) {
      S.keys[code] = true;
      if (R && !R.ended) {
        markManual();
        R.tapMove = null;
        if (!(ev.target && ev.target.tagName === 'BUTTON')) ev.preventDefault();
        // DUEL §3.5: a second press of the same direction key within doubleKeyMs dashes that way
        if (!ev.repeat && !R.modal && !R.turning) {
          const KT = S.keyTaps || (S.keyTaps = {});
          const now = nowMs();
          if (KT[code] != null && now - KT[code] <= num(dget('CONTROLS.dash.doubleKeyMs', 250), 250)) { KT[code] = null; keyDash(code); }
          else KT[code] = now;
        }
      }
      return;
    }
    if (dashKey(code)) {
      if (R && !R.ended && !ev.repeat && !R.modal && !R.turning) {
        ev.preventDefault();
        const kd = keyDir();
        // screen terms: left/right keys -> screen x; up (forward) -> screen up (−y)
        screenDash(kd.y, -kd.x);
      }
      return;
    }
    if (!R || R.ended || ev.repeat) return;
    const m = R.modal;
    // RESTYLE §3.3: J = ATTACK (held: keyup releases it), K = SPECIAL (tap)
    if (isKey('attack', code)) { if (!m && !R.turning) { ev.preventDefault(); buttonDown('attack'); S.atkKey = true; layerKey(); } return; }
    if (isKey('sky', code) || isKey('road', code)) { S.layKey = isKey('sky', code) ? 'sky' : 'road'; layerKey(); return; }   // BOSSES2 PC, B7.5
    if (isKey('special', code)) { if (!m && !R.turning) { ev.preventDefault(); buttonDown('special', S.layKey === 'sky' ? 'air' : null); } return; }
    if (isKey('jump', code)) { if (!m && !R.turning) { ev.preventDefault(); markManual(); jump(); } return; }
    if (isKey('ability', code)) {
      if (ev.target && ev.target.tagName === 'BUTTON' && code === 'Space') return;
      ev.preventDefault();
      if (busySeq() && !m) { requestSkip(true); return; }
      if (m && m.type === 'handoff' && !hasHook('onHandoff')) { resume(); return; }
      if (m && m.type === 'boss_intro' && !hasHook('onEvent')) { resume(); return; }
      if (!m) buttonDown('ultimate');
      return;
    }
    if (isKey('pause', code)) {
      if (m && m.type === 'pause') { if (!hasHook('onEvent')) resume(); return; }
      // preventDefault tells the UI's own key listener that this press is used up: it must not resume at once
      if (!m && !R.turning && pause()) { ev.preventDefault(); emit({ type: 'pause' }); }
      return;
    }
    // card keys are the UI's; core answers them only when no UI is listening (headless harness)
    if (m && m.type === 'levelup' && !hasHook('onLevelUp') && m.t >= m.lockT) {
      const i = keyList('pick').indexOf(code);
      if (i >= 0 && R.choices && R.choices[i]) { applyChoice(R.choices[i]); return; }
      if (isKey('reroll', code)) { reroll(); return; }
      if (isKey('skip', code)) { applyChoice({ kind: 'coins', id: 'take_drachmae', skip: true, amount: takeCoinsAmount(), rarity: 'common', level: 0, title: '', desc: '' }); return; }
    }
  }
  function dashKey(code) { const k = dget('CONTROLS.dash.keys', ['ShiftLeft', 'ShiftRight']); return Array.isArray(k) && k.indexOf(code) >= 0; }
  function keyDash(code) {
    if (isKey('left', code)) return screenDash(-1, 0);
    if (isKey('right', code)) return screenDash(1, 0);
    if (isKey('up', code)) return screenDash(0, -1);
    if (isKey('down', code)) return screenDash(0, 1);
    return false;
  }
  function onKeyUp(ev) {
    if (ev.code) S.keys[ev.code] = false;
    if (ev.code && S.layKey && isKey(S.layKey, ev.code)) { S.layKey = null; if (S.atkKey) aimEnd(); }   // BOSSES2 PC, B7.5
    if (ev.code && isKey('attack', ev.code)) { if (S.atkKey && S.layKey) aimEnd(); S.atkKey = false; buttonUp('attack'); }
  }
  /** BOSSES2 PC, B7.5: J held with U = the slide up on ATTACK (the sky), with H = the slide down (the road). */
  function layerKey() { if (S.atkKey && S.layKey) aimMove(0, S.layKey === 'sky' ? -60 : 20); }
  function onBlur() { S.keys = {}; S.atkKey = false; S.layKey = null; S.drag = null; S.rest = null; S.touches = {}; S.touchCount = 0; clearButtons(); }
  function markManual() { if (R) R.manualT = num(dget('AUTOPILOT.manualHoldSec', 1.5), 1.5); }
  // a press that lands on the DOM over or around the canvas (the HUD strips) steers too, unless it is on a control
  // or an open screen; the canvas's own presses bubble here as well, so this is the one pointerdown listener
  const NO_DRAG_SEL = 'button, input, select, textarea, a, label, [data-action], .wep, .abil, .autobtn, .btn, #hud-btns, .screen.on';
  function pointerTargetOk(ev) {
    const t = ev && ev.target;
    if (!t || t === S.canvas) return true;
    try { if (t.closest && t.closest(NO_DRAG_SEL)) return false; } catch (err) { return false; }
    return true;
  }
  function dragSens(touch) { return touch ? clamp(num(setting('touchSens', num(dget('CONTROLS.touchSens.default', 1.25), 1.25)), 1.25), 0.5, 3) : num(dget('CONTROLS.dragMult', 1.25), 1.25); }
  /** After a scene: J still held goes on attacking (the ATTACK button's thumb: js/ui.js), a thumb still on the road goes on steering. */
  function takeUpAgain() {
    if (!R || R.ended || R.modal || busySeq()) return;
    if (S.atkKey && !R.btn.attack.held) buttonDown('attack');
    const q = S.rest, r = R.runner;
    S.rest = null;
    if (!q || S.drag) return;
    S.drag = { id: q.id, cx: q.x, cy: q.y, x: q.x, y: q.y, rx: r.x, ry: r.y, sens: q.sens, tx: r.x, ty: r.y };
    S.gest = { id: q.id, t0: nowMs(), x0: q.x, y0: q.y, pts: [{ t: nowMs(), x: q.x, y: q.y }], fired: true, moved: 0, skip: true };   // steering only: a dash or a jump takes a new swipe
  }
  function onPointerDown(ev) {
    if (!R || R.ended) return;
    if (!pointerTargetOk(ev)) return;
    const touch = ev.pointerType === 'touch' || ev.pointerType === 'pen';
    const m = R.modal;
    /* A scene ends early only by its SKIP pill (Game.skip) or the ability key, never by a tap, a hold or a swipe on the road: the thumbs of
     * the fight are still at work when it starts. A thumb put down now steers again when the scene is over (takeUpAgain). */
    if (busySeq() && !m) {
      if (R.prologue) proTap();
      else if (!ev.onAttack && (touch || ev.button === 0)) S.rest = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sens: dragSens(touch) };
      return;
    }
    if (R.prologue && !m) proTap();
    if (m) {
      if (m.type === 'handoff' && !hasHook('onHandoff') && m.t > 0.35) resume();
      else if (m.type === 'boss_intro' && !hasHook('onEvent')) resume();
      return;
    }
    // RESTYLE §3.3: no right-click or two-finger ability (the ULTIMATE button does it)
    if (!touch && ev.button === 2) { if (dget('CONTROLS.rightClickAbility', false) === true) buttonDown('ultimate'); ev.preventDefault(); return; }
    if (!touch && ev.button !== 0) return;
    // PLAYTEST1 §5.1: a canvas tap during the ultimate sequence skips its wind-up / cut-in (steering still starts)
    const skipped = !!R.ultSeq;
    if (skipped) skipUltSeq();
    if (touch) {
      S.touches[ev.pointerId] = { t: nowMs(), x: ev.clientX, y: ev.clientY };
      S.touchCount = Object.keys(S.touches).length;
      if (S.touchCount === 2 && dget('CONTROLS.twoFingerAbility', false) === true) { buttonDown('ultimate'); S.twoFinger = true; return; }
      if (S.touchCount > 1 && S.drag) return;
    }
    const r = R.runner;
    S.rest = null;
    S.drag = { id: ev.pointerId, cx: ev.clientX, cy: ev.clientY, x: ev.clientX, y: ev.clientY, rx: r.x, ry: r.y, sens: dragSens(touch), tx: r.x, ty: r.y };
    // DUEL §3.5: a new touch may flick (dash); the history is for the flick and double-tap rules
    S.gest = { id: ev.pointerId, t0: nowMs(), x0: ev.clientX, y0: ev.clientY, pts: [{ t: nowMs(), x: ev.clientX, y: ev.clientY }], fired: false, moved: 0, skip: skipped };
    try { if (S.canvas.setPointerCapture) S.canvas.setPointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
    markManual();
    if (ev.cancelable) ev.preventDefault();
  }
  function onPointerMove(ev) {
    const d = S.drag, q = S.rest;
    if (q && q.id === ev.pointerId) { q.x = ev.clientX; q.y = ev.clientY; }
    if (!d || d.id !== ev.pointerId || !R) return;
    d.x = ev.clientX; d.y = ev.clientY;
    if (gestureMove(ev)) return;
    const g0 = S.gest && S.gest.id === ev.pointerId ? S.gest : null;
    // PLAYTEST2 item 13: the rest of an upward flick does not also steer forward: the drag starts again from here
    if (g0 && g0.jumpAt != null && nowMs() - g0.jumpAt < 200) { d.cx = ev.clientX; d.cy = ev.clientY; d.rx = d.tx = R.runner.x; d.ry = d.ty = R.runner.y; markManual(); return; }
    // TUTORIAL B.3: at the blue hold the hero stands still; the drag starts again from here
    if (R.prologue && R.prologue.hold === 'blue') { d.cx = ev.clientX; d.cy = ev.clientY; d.rx = d.tx = R.runner.x; d.ry = d.ty = R.runner.y; return; }
    // PLAYTEST2 item 5: a real drag takes over from a tap move, from where the runner is now
    if (R.tapMove && g0 && g0.moved > num(dget('CONTROLS.tapMove.maxPx', 12), 12)) { R.tapMove = null; d.cx = ev.clientX; d.cy = ev.clientY; d.rx = R.runner.x; d.ry = R.runner.y; }
    // RESTYLE §3.3: horizontal finger movement -> world y (lanes), vertical -> world x (finger up = forward)
    const kR = Math.max(0.05, num(S.lay && S.lay.kR, 1));
    d.ty = d.ry + (ev.clientX - d.cx) / kR * d.sens;
    d.tx = d.rx - (ev.clientY - d.cy) / kR * d.sens * 1.6;
    // keep the target inside the bounds the runner uses this frame; past an edge, re-anchor that axis to the finger,
    // so the first movement back steers at once instead of first dragging the target back to the edge
    const r = R.runner;
    const b = r.unclamped || r.surging ? { x0: 12, x1: V().w - 12, y0: V().roadTop + 8, y1: V().roadBottom - 2 } : getBox();
    if (b) {
      const tx = clamp(d.tx, b.x0, b.x1), ty = clamp(d.ty, b.y0, b.y1);
      if (tx !== d.tx) { d.tx = d.rx = tx; d.cy = ev.clientY; }
      if (ty !== d.ty) { d.ty = d.ry = ty; d.cx = ev.clientX; }
    }
    markManual();
    if (ev.cancelable) ev.preventDefault();
  }
  /** DUEL §3.5 flick: from a new pointerdown, ≥ flickPx within flickMs, starting within flickFromDownMs of the down, and
   *  ≥ flickSpeedMult × the recent drag speed (a fresh touch passes). Returns true when it dashed. */
  function gestureMove(ev, up) {
    const g = S.gest;
    if (!g || g.id !== ev.pointerId) return false;
    const C = dget('CONTROLS.dash', EMPTY) || EMPTY;
    const now = nowMs();
    g.pts.push({ t: now, x: ev.clientX, y: ev.clientY });
    if (g.pts.length > 40) g.pts.shift();
    g.moved = Math.max(g.moved, Math.hypot(ev.clientX - g.x0, ev.clientY - g.y0));
    if (g.fired || (setting('swipeDash', true) === false && !R.prologue) || R.modal || R.turning) return false;
    const fromDown = num(C.flickFromDownMs, 150), win = num(C.flickMs, 120), px = num(C.flickPx, 90);
    const soft = R.prologue ? proSlowSwipe(g, ev, now, up) : null;
    if (now - g.t0 > fromDown + win && !soft) return false;
    let start = null;
    for (let i = 0; i < g.pts.length - 1; i++) {
      const p = g.pts[i];
      if (p.t - g.t0 > fromDown) break;
      if (now - p.t > win) continue;
      if (Math.hypot(ev.clientX - p.x, ev.clientY - p.y) >= px) { start = p; break; }
    }
    const slow = !start && !!soft;
    if (slow) start = soft;
    if (!start) return false;
    const dx = ev.clientX - start.x, dy = ev.clientY - start.y, dl = Math.hypot(dx, dy);
    const speed = dl / Math.max(1, now - start.t);
    const prev = S.lastDragSpeed && now - S.lastDragSpeed.t <= 300 ? S.lastDragSpeed.v : 0;
    if (!slow && prev > 0 && speed < num(C.flickSpeedMult, 3) * prev) return false;
    g.fired = true;
    if (slow) R.prologue.slowT = R.prologue.t;
    // PLAYTEST2 item 13: a flick with an upward part keeps its real angle (screenDash: a jump, or a pure side dash); left,
    // right and every downward flick snap to 8 directions as before
    const a8 = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const a = Math.sin(a8) < -0.5 ? Math.atan2(dy, dx) : a8;
    const n0 = R.jump ? R.jump.n : 0;
    let ok = screenDash(Math.round(Math.cos(a) * 1000) / 1000, Math.round(Math.sin(a) * 1000) / 1000);
    const d = S.drag;
    if (R.jump && (R.jump.n !== n0 || (!ok && R.jump.buf && R.jump.buf.kind === 'jump' && R.jump.buf.t === R.t))) {
      g.jumpAt = now; ok = true;
      if (d) { d.rx = d.tx = R.runner.x; d.ry = d.ty = R.runner.y; }
    }
    if (d) { d.cx = ev.clientX; d.cy = ev.clientY; if (!ok) { d.rx = R.runner.x; d.ry = R.runner.y; } }
    return ok;
  }
  /** A new player's swipe, too slow for the game's flick. At the JUMP beat (up only) and in a hold it counts: returns where
   *  it began. In practice it does not, but the card then says why. */
  function proSlowSwipe(g, ev, now, lifted) {
    const P = R.prologue, C = PRO('slowSwipe', EMPTY) || EMPTY;
    if (P.scene || now - g.t0 > num(C.ms, 700)) return null;
    const dx = ev.clientX - g.x0, dy = ev.clientY - g.y0, up = -dy > Math.abs(dx);
    if (Math.hypot(dx, dy) < num(C.px, 50)) return null;
    if (P.mv && P.beat === 'practice' && !P.hold) { if (P.mv.st === 'play' && !(P.mv.hit && g.t0 > P.mv.hitMs) && up === (P.mv.c === 'blue')) P.mv.slow = true; return null; }
    if (!lifted && now - g.t0 < num(C.waitMs, 180)) return null;   // the game's own flick goes first
    if (P.hold || (P.beat === 'jump' && up && !(P.passT > 0) && R.jump.n === P.m.n0)) return { t: g.t0, x: g.x0, y: g.y0 };
    return null;
  }
  /** The end of a press: its average drag speed over its last 300 ms (for the next flick) and the double-tap rule. */
  function gestureUp(ev) {
    const g = S.gest;
    if (!g || g.id !== ev.pointerId) return;
    if (R && !R.ended && R.prologue && !g.fired && ev.type !== 'pointercancel') gestureMove(ev, true);
    S.gest = null;
    const now = nowMs();
    const P = g.pts;
    let i0 = P.length - 1;
    while (i0 > 0 && now - P[i0 - 1].t <= 300) i0--;
    let len = 0;
    for (let i = i0 + 1; i < P.length; i++) len += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    const span = Math.max(1, (P.length ? P[P.length - 1].t : now) - P[i0].t);
    S.lastDragSpeed = { t: now, v: len > 0 ? len / span : 0 };
    const C = dget('CONTROLS.dash', EMPTY) || EMPTY;
    const tap = !g.fired && g.moved < num(C.doubleTapPx, 24) && now - g.t0 < 200;
    if (ev.type === 'pointercancel') { S.lastTap = null; return; }
    if (!tap) { S.lastTap = null; tapUp(g, now); return; }
    if (S.lastTap && g.t0 - S.lastTap.t <= num(C.doubleTapMs, 280) && R && !R.modal && !R.turning) { S.lastTap = null; R.tapMove = null; screenDash(0, 0); return; }
    S.lastTap = { t: now };
    tapUp(g, now);
  }
  /** PLAYTEST2 item 5: a short still press on the road sends the runner there (called at pointer up, after the double tap rule). */
  function tapUp(g, now) {
    const C = dget('CONTROLS.tapMove', EMPTY) || EMPTY;
    if (!g || g.fired || g.skip || g.moved > num(C.maxPx, 12) || now - g.t0 > num(C.maxMs, 220)) return false;
    if (S.touchCount > 1) return false;
    return setTapMove(g.x0, g.y0);
  }
  /** Client px -> a ground target inside the runner's box. False when it cannot be used now or lies above the horizon. */
  function setTapMove(clientX, clientY) {
    if (!R || R.ended || R.modal || busySeq() || R.runnerDead || (R.prologue && R.prologue.hold === 'blue')) return false;
    const C = dget('CONTROLS.tapMove', EMPTY) || EMPTY;
    let ox = 0, oy = 0;
    try { const rc = S.canvas && S.canvas.getBoundingClientRect(); if (rc) { ox = rc.left; oy = rc.top; } } catch (err) { /* headless */ }
    const sx = num(clientX, 0) - ox, sy = num(clientY, 0) - oy;
    if (sy <= num(S.lay && S.lay.horizonY, 0) + num(C.horizonPad, 14)) return false;
    let p = null;
    try { p = CAM().unproject(sx, sy, {}); } catch (err) { warn('CAM.unproject', err); }
    if (!p || !isFinite(p.x) || !isFinite(p.y)) return false;
    const r = R.runner;
    const b = r.unclamped || r.surging ? { x0: 12, x1: V().w - 12, y0: V().roadTop + 8, y1: V().roadBottom - 2 } : getBox();
    const x = clamp(p.x, b.x0, b.x1), y = clamp(p.y, b.y0, b.y1);
    R.tapMove = { x, y, t0: R.t, qx: r.x, qy: r.y, qt: R.t };
    for (let i = 0; i < R.fx.length; i++) if (R.fx[i].kind === 'tap_mark') R.fx[i].age = 99;
    addEffect('tap_mark', x, y, { life: num(C.markSec, 0.45), r: 26, ground: true });
    sfx('tap_move', panOpts(x, y));
    markTap();
    emit({ type: 'tap_move', x, y });
    return true;
  }
  /** AUTO yields while a tap move runs and manualHold s after it. */
  function markTap() { if (R) R.manualT = Math.max(num(R.manualT, 0), num(dget('CONTROLS.tapMove.manualHold', 0.25), 0.25)); }
  function onPointerUp(ev) {
    gestureUp(ev);
    if (S.rest && S.rest.id === ev.pointerId) S.rest = null;
    if (S.touches[ev.pointerId]) { delete S.touches[ev.pointerId]; S.touchCount = Object.keys(S.touches).length; if (!S.touchCount) S.twoFinger = false; }
    if (S.drag && S.drag.id === ev.pointerId) S.drag = null;
    try { if (S.canvas.releasePointerCapture) S.canvas.releasePointerCapture(ev.pointerId); } catch (err) { /* ignore */ }
  }
  /** Is there a scene the SKIP pill can end now? The HUD shows the pill for as long as this is true, from the scene's first moment. */
  function canSkipNow() {
    if (!R || R.ended || R.prologue || R.modal) return false;
    const d = R.death, tr = R.turning;
    if (R.cut) return true;
    if (d) return (d.phase === 'kill' || d.phase === 'defeat' || d.phase === 'takeover') && !d.skipped && !d.skipWant;
    if (tr) return !tr.skip && (tr.final ? tr.T < VC('skipTo', 4.7) : tr.T < winCfg('finishAt', 3.2) - 0.2 && setting('shortTurnings', false) !== true);
    return false;
  }
  /** Ends the scene that is playing: the SKIP pill (Game.skip) at once, or key = true, the ability key, which is also the ULTIMATE's and so
   *  does nothing before skipAfter. The final defeat, the takeover, a win and the victory keep their first moment: a press of the pill in it
   *  is remembered. */
  function requestSkip(key) {
    if (!R || R.ended || R.modal) return false;
    if (R.prologue) return proTap();
    const d = R.death, tr = R.turning;
    if (R.cut) { if (key && R.cut.t < R.cut.skipAfter) return false; endCut(true); return true; }   // BOSSES2 PA
    if (d) {
      const T = d.phase === 'takeover', min = T ? 0.25 : num(d.K && d.K.skipAfter, 0.4);
      if (!T && d.phase !== 'kill' && d.phase !== 'defeat') return false;
      if (d.t < min && (key || d.phase !== 'kill')) { if (key) return false; d.skipWant = true; return true; }
      d.skipWant = false; d.skipped = true; d.t = T ? 99 : Math.max(d.t, d.K.dur);
      return true;
    }
    if (!tr || (key && tr.T < (tr.final ? VC('skipAfter', 1) : winCfg('skipAfter', 1)))) return false;
    tr.skip = true;   // updateTurning and updateVictory act on it from skipAfter on
    return true;
  }
  let inputBound = false;
  function bindInput() {
    if (inputBound || !HAS_DOM || !S.canvas) return;
    inputBound = true;
    const cv = S.canvas;
    try { cv.style.touchAction = 'none'; } catch (err) { /* ignore */ }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    try { document.addEventListener('visibilitychange', () => { if (document.hidden) { clearButtons(); S.keys = {}; S.drag = null; S.rest = null; } }); } catch (err) { /* ignore */ }
    // listen on the canvas's container (#app), so a drag from the HUD's empty strip background steers as well
    const host = cv.parentElement || cv;
    host.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    cv.addEventListener('contextmenu', ev => { if (R && !R.ended) ev.preventDefault(); });
    window.addEventListener('resize', () => resize());
    // iOS reports the rotated size late: measure again a little after the turn (cheap when nothing changed)
    const late = () => { [150, 400, 900].forEach(ms => setTimeout(() => { try { resize(); } catch (err) { warn('resize', err); } }, ms)); };
    window.addEventListener('orientationchange', late);
    try { if (window.visualViewport) window.visualViewport.addEventListener('resize', () => resize()); } catch (err) { /* ignore */ }
    try {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      S.reducedMotion = !!mq.matches;
      if (mq.addEventListener) mq.addEventListener('change', e => { S.reducedMotion = !!e.matches; });
    } catch (err) { S.reducedMotion = false; }
  }

  /* ================================================================== runner movement */
  function keyDir() {
    const k = S.keys;
    let x = 0, y = 0;
    // RESTYLE §3.3: left/right move world y (lanes), up/down move world x (forward/back)
    if (keyList('left').some(c => k[c])) y -= 1;
    if (keyList('right').some(c => k[c])) y += 1;
    if (keyList('up').some(c => k[c])) x += 1;
    if (keyList('down').some(c => k[c])) x -= 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y, any: !!(x || y) };
  }
  function runnerSpeedNow() {
    const r = R.runner;
    let sp = num(r.stats.move, 200) * clamp(num(traitFx().moveMult, 1), 0.2, 3);   // GODS §1.5 moveMult (trait and ability windows)
    const sl = r.status.slow;
    if (sl) sp *= sl.frac != null || sl.pct != null ? 1 - clamp(num(sl.frac, num(sl.pct, 0)), 0, 0.9) : clamp(num(sl.mult, 1) > 1 ? 1 / sl.mult : num(sl.mult, 0.7), 0.1, 1);
    if (r.zoneSlow > 0) sp *= 1 - r.zoneSlow;
    if (r.status.stun || r.status.root || r.status.bind || r.status.petrify) sp = 0;
    return sp;
  }
  function updateRunner(dt) {
    const r = R.runner;
    r.px = r.x; r.py = r.y;
    if (r.invuln !== true && r.invuln > 0) r.invuln = Math.max(0, r.invuln - dt);
    if (r.reflectT > 0) r.reflectT = Math.max(0, r.reflectT - dt);   // GODS §1.4 Mirror Shield window
    if (r.flashT > 0) r.flashT -= dt;
    r.animT += dt;
    if (r.anim !== 'run' && r.anim !== 'killed' && r.animT > animHold(r)) { r.anim = 'run'; r.animT = 0; r.animHold = null; }
    if (R.manualT > 0) R.manualT -= dt;
    if (R.tapMove && (R.turning || R.runnerDead || R.ultSeq || r.status.stun || r.status.root || r.status.bind || r.status.petrify)) R.tapMove = null;
    if (R.turning || R.runnerDead || arriving()) { r.vx *= Math.max(0, 1 - 8 * dt); r.vy *= Math.max(0, 1 - 8 * dt); return; }
    const C = dget('CHARIOT', EMPTY);
    const accel = num(C.accel, 2200), drag = num(C.drag, 10);
    const sp = runnerSpeedNow() * (R.jump && R.jump.on ? JC('steerMult', 0.7) : 1);   // PLAYTEST2 item 13: steering in the air
    const kd = keyDir();
    // manual desire: keys (acceleration model) or a drag target
    let mvx = null, mvy = null, tap = false;
    if (R.tapMove && !kd.any) {
      // PLAYTEST2 item 5: keys, then a drag (it clears tapMove), then the tap move, then the autopilot; the drag's own formula
      const q = R.tapMove, T = dget('CONTROLS.tapMove', EMPTY) || EMPTY;
      const dx = q.x - r.x, dy = q.y - r.y, d = Math.hypot(dx, dy);
      if (R.t - q.qt >= 0.25) { if (dist(r.x, r.y, q.qx, q.qy) < 1) q.stop = true; q.qx = r.x; q.qy = r.y; q.qt = R.t; }
      if (d <= num(T.arriveU, 6) || R.t - q.t0 >= num(T.maxSec, 2.5) || q.stop) {
        R.tapMove = null;
        if (S.drag) { S.drag.rx = S.drag.tx = r.x; S.drag.ry = S.drag.ty = r.y; }
      } else {
        const want = Math.min(sp, d * 12);
        mvx = dx / d * want; mvy = dy / d * want; tap = true;
        markTap();
      }
    }
    if (S.drag && !tap) {
      const dx = S.drag.tx - r.x, dy = S.drag.ty - r.y, d = Math.hypot(dx, dy);
      const want = Math.min(sp, d * 12);
      mvx = d > 0.5 ? dx / d * want : 0; mvy = d > 0.5 ? dy / d * want : 0;
    }
    let avx = null, avy = null;
    if (R.autopilot) {
      autopilotThink();
      const ap = R.ap;
      if (ap.tx != null) {
        const dx = ap.tx - r.x, dy = ap.ty - r.y, d = Math.hypot(dx, dy);
        const want = Math.min(sp, d * 10);
        avx = d > 1 ? dx / d * want : 0; avy = d > 1 ? dy / d * want : 0;
      }
      autopilotAbility(dt);
      autopilotDuel(dt);
      autopilotRoadJump();
    }
    if (kd.any) {
      let vx = r.vx + kd.x * accel * dt, vy = r.vy + kd.y * accel * dt;
      const s = Math.hypot(vx, vy);
      if (s > sp) { vx = vx / s * sp; vy = vy / s * sp; }
      if (avx != null && R.manualT > 0) { const mx = num(dget('AUTOPILOT.manualMix', 0.7), 0.7); vx = vx * mx + avx * (1 - mx); vy = vy * mx + avy * (1 - mx); }
      r.vx = vx; r.vy = vy;
    } else if (mvx != null) {
      if (avx != null) { const mx = num(dget('AUTOPILOT.manualMix', 0.7), 0.7); mvx = mvx * mx + avx * (1 - mx); mvy = mvy * mx + avy * (1 - mx); }
      r.vx = approach(r.vx, mvx, accel * 1.6 * dt); r.vy = approach(r.vy, mvy, accel * 1.6 * dt);
    } else if (avx != null) {
      if (R.manualT > 0) { const mx = num(dget('AUTOPILOT.manualMix', 0.7), 0.7); avx *= 1 - mx; avy *= 1 - mx; }
      r.vx = approach(r.vx, avx, accel * dt); r.vy = approach(r.vy, avy, accel * dt);
    } else {
      const k = Math.max(0, 1 - drag * dt);
      r.vx *= k; r.vy *= k;
      if (Math.abs(r.vx) < 2) r.vx = 0;
      if (Math.abs(r.vy) < 2) r.vy = 0;
    }
    if (tap && !R.tapMove) tap = false;   // a dash or a jump this step ended it
    const dashing = dashMove();
    if (!r.dashing && !dashing) { r.x += r.vx * dt; r.y += r.vy * dt; }
    if (r.pushX || r.pushY) {
      r.x += r.pushX * dt; r.y += r.pushY * dt;
      const k = Math.max(0, 1 - 8 * dt);
      r.pushX *= k; r.pushY *= k;
      if (Math.abs(r.pushX) < 1) r.pushX = 0;
      if (Math.abs(r.pushY) < 1) r.pushY = 0;
    }
    if (r.freeMove > 0) r.freeMove -= dt;
    if (r.unclamped || r.surging) {
      r.x = clamp(r.x, 12, V().w - 12);
      r.y = clamp(r.y, V().roadTop + 8, V().roadBottom - 2);
    } else clampRunnerToBox(r, false);
    duelSeparate();
    r.facing = 1;
  }
  /** How long a one-shot runner anim plays before it goes back to 'run' (strike/dash/knock/guard set their own). */
  function animHold(r) { return num(r.animHold, 0.45); }
  function approach(v, target, maxStep) { const d = target - v; return Math.abs(d) <= maxStep ? target : v + Math.sign(d) * maxStep; }

  /* ================================================================== autopilot (DESIGN §3.7) */
  function autopilotThink() {
    const ap = R.ap;
    ap.frame++;
    if (ap.tx != null && ap.frame % Math.max(1, num(dget('AUTOPILOT.thinkEveryFrames', 6), 6)) !== 0) return;
    const A = dget('AUTOPILOT', EMPTY);
    const DG = A.danger || EMPTY;
    const r = R.runner;
    const box = r.unclamped || r.surging ? { x0: 12, x1: V().w - 12, y0: V().roadTop + 8, y1: V().roadBottom - 2 } : getBox();
    const step = num(A.step, 55), dirs = num(A.dirs, 8);
    const home = R.stage === 'boss' ? (A.bossHome || { xFrac: 0.5, y: 405 }) : (A.home || { xFrac: 0.3, y: 405 });
    let hx = clamp(num(home.xFrac, 0.3) * V().w, box.x0, box.x1), hy = clamp(num(home.y, 405), box.y0, box.y1);
    // DUEL §3.12: in a duel the home is b.x − range, in the runner's own lane (the threat avoidance picks the y)
    const db = duelBoss();
    if (db) { hx = clamp(db.x - num(DU('range', 150), 150), box.x0, box.x1); hy = clamp(r.y, box.y0, box.y1); }
    // FIX round: while the heart runner is on the road and a heart is missing, AUTO keeps close behind it (in its lane), so
    // the auto-aimed weapons stay on it; the pull is strong but danger still wins
    const fox = !db && R.stage === 'road' && heartMissing() && foxAlive() ? R.fox : null;
    const foxOn = !!(fox && fox.x > 0 && fox.x < V().w);
    if (foxOn) { hx = clamp(fox.x - num(A.foxGap, 60), box.x0, box.x1); hy = clamp(fox.y, box.y0, box.y1); }
    const magR = num(r.stats.magnet, 80) * num(A.pickupRangeMult, 3);
    // the safe lane under a green chevron, and any push band
    let safeY = null, band = false, goalY = null;
    for (let i = 0; i < R.tgs.length; i++) {
      const tg = R.tgs[i];
      if (tg.done || tg.wait > 0) continue;
      if (tg.goal) { if (goalY == null && !(tg.mark && autoLapse(tg.mark))) goalY = tg.y; continue; }   // WORLDS C.1: the lane a boss leaves open
      if (tg.safe) { safeY = tg.shape === 'lane' && typeof tg.lane === 'number' ? (V().lanes || [335, 405, 475])[tg.lane | 0] : tg.y; }
      else if (tg.shape === 'band') band = true;
    }
    // while home itself is in danger (a cloud on the boss home), the pull toward it is left out
    const homeDanger = dangerScore(hx, hy, DG, safeY);
    const cw = homeDanger > 0 ? 0 : db ? num(A.duelHomeWeight, 0.5) : foxOn ? num(A.foxWeight, 0.8) : num(A.centreWeight, 0.1);
    // the candidates: here, the point it is already heading for (so it can finish a move into a narrow safe band,
    // such as the 10-30 u between two Dart Fan lines, instead of re-centring 55 u away every think), then 8 directions
    const prev = ap.tx != null && dist(ap.tx, ap.ty, r.x, r.y) > 2 && dist(ap.tx, ap.ty, r.x, r.y) <= step * 1.5;
    let best = null, bs = -Infinity;
    for (let k = -2; k < dirs; k++) {
      let cx = r.x, cy = r.y;
      if (k === -1) { if (!prev) continue; cx = ap.tx; cy = ap.ty; }
      else if (k >= 0) { const a = (k / dirs) * TAU; cx += Math.cos(a) * step; cy += Math.sin(a) * step; }
      cx = clamp(cx, box.x0, box.x1); cy = clamp(cy, box.y0, box.y1);
      let danger = dangerScore(cx, cy, DG, safeY);
      let pull = 0;
      for (let i = 0; i < R.pickups.length; i++) {
        const p = R.pickups[i];
        if (p.fate) continue;   // ECONOMY §1.1: threads home in by themselves; the path is as without them
        const d = dist(p.x, p.y, cx, cy);
        if (d < magR) pull += 1 / Math.max(8, d);
      }
      let score = -danger + num(A.pickupWeight, 0.25) * pull * 100 - 0 + cw * (-dist(cx, cy, hx, hy) / 100);
      if (safeY != null) score += num(A.safeWeight, 0.5) * (-Math.abs(cy - safeY) / 100);
      if (goalY != null) score -= 6 * num(DG.lineTelegraph, 300) * Math.max(0, Math.abs(cy - goalY) - 8) / 100;
      if (band) score += 0.6 * (cx - r.x) / step;
      if (score > bs + 1e-6) { bs = score; best = { x: cx, y: cy }; }
    }
    ap.tx = best ? best.x : r.x; ap.ty = best ? best.y : r.y;
  }
  /** Danger at a candidate point: projectiles, bodies, telegraphs, zones and rings (DESIGN §3.7). */
  function dangerScore(x, y, DG, safeY) {
    let s = 0;
    const r = R.runner;
    const pr = num(DG.projectileRange, 120), pk = num(DG.projectileK, 40), mt = num(DG.minTti, 0.15);
    for (let i = 0; i < R.eshots.length; i++) {
      const p = R.eshots[i];
      if (p.dead || p.harmlessT > 0) continue;
      const dx = x - p.x, dy = y - p.y;
      if (dx * dx + dy * dy > pr * pr) continue;
      const v2 = p.vx * p.vx + p.vy * p.vy;
      let tti = 0;
      if (v2 > 1) {
        const tc = Math.max(0, (dx * p.vx + dy * p.vy) / v2);
        const mx = p.x + p.vx * tc - x, my = p.y + p.vy * tc - y;
        if (mx * mx + my * my > Math.pow(p.radius + r.radius + 10, 2)) continue;
        tti = tc;
      } else if (dx * dx + dy * dy > Math.pow(p.radius + r.radius + 10, 2)) continue;
      s += pk / Math.max(mt, tti);
    }
    const br = num(DG.bodyRange, 75), bw = num(DG.body, 25);
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e.dead || e.fleeing || e.pig || e.charmed || e.heartRunner || (e.prop && !e.touch)) continue;
      if (e.flying && !e.diving && !e.isBoss) continue;
      const rr = br + (e.isBoss ? e.radius : e.radius * 0.5);
      if (dist2(x, y, e.x, e.y) <= rr * rr) s += bw * (e.isBoss ? 2 : 1);
    }
    // zones and telegraphs count from the runner's radius + a pad out and score more the deeper the point sits
    // (1 + depth), so every step outward is better (a stripe's centre line too) and the edge is clear of the real
    // hit test. Round shapes and zones use zonePad (20); stripes, lanes and lines a smaller linePad (8), so the
    // 60-70 u gaps between parallel lines (Dart Fan, a Stampede's free gap) stay clear instead of overlapping pads.
    const pad = num(r.radius, 16) + num(DG.zonePad, 20), lpad = num(r.radius, 16) + num(DG.linePad, 8);
    for (let i = 0; i < R.tgs.length; i++) {
      const tg = R.tgs[i];
      if (tg.done || tg.wait > 0 || tg.info || tg.safe || autoLapse(tg)) continue;
      const sh = tg.shape;
      if (sh === 'band' || tg.wholeRoad) continue;   // the whole road is jumped, not left
      const round = sh === 'circle' || sh === 'cone' || sh === 'arc' || sh === 'ring';
      const pd = round ? pad : lpad;
      if (!insideShape(sh, tg, x, y, pd)) continue;
      if (round) s += num(DG.areaTelegraph, 400) * (1 + shapeDepth(sh, tg, x, y, pd));
      else if (safeY != null && Math.abs(y - safeY) < num(V().laneHeight, 70) / 2) s += 0;
      else s += num(DG.lineTelegraph, 300) * (1 + shapeDepth(sh, tg, x, y, pd));
    }
    for (let i = 0; i < R.zones.length; i++) { const z = R.zones[i]; if (!z.dead && insideShape(z.shape, z, x, y, pad)) s += num(DG.zone, 250) * (1 + shapeDepth(z.shape, z, x, y, pad)); }
    const win = num(DG.ringWindow, 0.5);
    for (let i = 0; i < R.rings.length; i++) {
      const rg = R.rings[i];
      if (rg.dead || rg.hit) continue;
      const d = dist(x, y, rg.x, rg.y);
      if (rg.r <= d + 12 && rg.r + rg.speed * win >= d - 12 && !inGap(rg, Math.atan2(y - rg.y, x - rg.x))) s += num(DG.ring, 150);
    }
    s += marchDanger(x, y);   // ROAD
    return s;
  }
  /**
   * 0..1, how deep (x, y) sits inside a shape padded by pad (the same shapes and pads as insideShape): 1 on its
   * centre (a circle's centre, a stripe's or line's centre line, a ring's middle), 0 at the padded edge. For a
   * cone or arc it is the smaller of the radial and the angular depth, for boxes the smaller of the two axes.
   */
  function shapeDepth(shape, q, x, y, pad) {
    const lin = (d, half) => (half > 0 ? clamp01((half - Math.abs(d)) / half) : 0);
    switch (shape) {
      case 'ring': {
        const r1 = num(q.r, 60), r0 = num(q.r0, r1 - num(q.width, 20));
        return lin(dist(x, y, q.x, q.y) - (r0 + r1) / 2, Math.abs(r1 - r0) / 2 + pad);
      }
      case 'cone': case 'arc': {
        const d = dist(x, y, q.x, q.y);
        const r1 = shape === 'cone' ? num(q.len, num(q.r, 240)) : num(q.r, 120), r0 = shape === 'cone' ? 0 : num(q.r0, 0);
        let dep = r0 > 0 ? lin(d - (r0 + r1) / 2, (r1 - r0) / 2 + pad) : clamp01((r1 + pad - d) / (r1 + pad));
        const sp = spreadU(q.spread, shape === 'cone' ? Math.PI / 3 : 0);
        if (sp > 0 && sp < TAU - 1e-3 && d > pad + 4) {
          const half = sp / 2 + Math.atan2(pad, Math.max(1, d));
          dep = Math.min(dep, clamp01((half - angDiff(Math.atan2(y - q.y, x - q.x), angU(q.angle, 0))) / half));
        }
        return dep;
      }
      case 'stripe': case 'lane': case 'safe': case 'chevron': {
        let cy = q.y;
        const h = num(q.width, shape === 'lane' ? num(V().laneHeight, 70) : 50);
        if (shape === 'lane' && typeof q.lane === 'number') { const L = V().lanes || [335, 405, 475]; if (L[q.lane | 0] !== undefined) cy = L[q.lane | 0]; }
        return lin(y - num(cy, y), h / 2 + pad);
      }
      case 'column': return lin(x - num(q.x, x), num(q.width, num(q.r, 30) * 2) / 2 + pad);
      case 'line': {
        let x2 = q.x2, y2 = q.y2;
        if (typeof x2 !== 'number' || typeof y2 !== 'number') { const a = angU(q.angle, 0), L = num(q.len, 600); x2 = q.x + Math.cos(a) * L; y2 = q.y + Math.sin(a) * L; }
        const hw = Math.max(6, num(q.width, 20) / 2) + pad;
        return clamp01((hw - Math.sqrt(segDist2(x, y, q.x, q.y, x2, y2))) / hw);
      }
      case 'path': {
        const pts = q.points;
        if (!Array.isArray(pts) || pts.length < 2) return 0;
        const hw = num(q.width, 36) / 2 + pad;
        let best = Infinity;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const ax = Array.isArray(a) ? a[0] : a.x, ay = Array.isArray(a) ? a[1] : a.y, bx = Array.isArray(b) ? b[0] : b.x, by = Array.isArray(b) ? b[1] : b.y;
          best = Math.min(best, segDist2(x, y, ax, ay, bx, by));
        }
        return clamp01((hw - Math.sqrt(best)) / hw);
      }
      case 'band': return 0;
      case 'bracket': {
        const L = num(q.len, V().w * 0.6), h = num(q.width, 60);
        const dir = num(q.dir, -1) === 0 ? -1 : (num(q.dir, -1) < 0 ? -1 : 1);
        const x0 = dir < 0 ? q.x - L : q.x, x1 = dir < 0 ? q.x : q.x + L;
        return Math.min(lin(y - q.y, h / 2 + pad), lin(x - (x0 + x1) / 2, (x1 - x0) / 2 + pad));
      }
      case 'rect': {
        if (q.x0 != null) return Math.min(lin(x - (q.x0 + q.x1) / 2, (q.x1 - q.x0) / 2 + pad), lin(y - (q.y0 + q.y1) / 2, (q.y1 - q.y0) / 2 + pad));
        const w2 = num(q.w, num(q.width, 100)) / 2, h2 = num(q.h, num(q.height, 60)) / 2;
        return Math.min(lin(x - q.x, w2 + pad), lin(y - q.y, h2 + pad));
      }
      default: {   // circle, glow, spawn and unknown shapes are circles in insideShape
        const Rp = num(q.r, 40) + pad;
        return Rp > 0 ? clamp01((Rp - dist(x, y, num(q.x, 0), num(q.y, 0))) / Rp) : 0;
      }
    }
  }
  function autopilotAbility(dt) {
    const ap = R.ap;
    ap.abilityT -= dt;
    if (ap.abilityT > 0) return;
    ap.abilityT = 0.25;
    const a = R.ability;
    if (!a || a.charge < 1 || R.modal || R.turning) return;
    const impl = abilityImpl(a);
    if (!impl || typeof impl.autoWanted !== 'function') return;
    if (safe('ability.autoWanted:' + a.id, impl.autoWanted, impl, a, W)) useAbility();
  }
  function setAutopilot(on) {
    if (!R) { S.autopilotPref = !!on; return; }
    if (R.prologue) return;   // off for the whole prologue; the stored preference stays as it is
    R.autopilot = !!on;
    R.ap.tx = null;
    // BOSSES2 PC: a card that is already open is answered too, or left to the player again
    if (on) autoCard();
    else if (R.modal && (R.modal.type === 'levelup' ? hasHook('onLevelUp') : R.modal.type === 'handoff' && hasHook('onHandoff'))) R.modal.autoT = null;
  }

  /* ================================================================== the prologue (TUTORIAL.md): its own run mode, R.prologue */
  function PRO(k, d) { return dget('PROLOGUE.' + k, d); }
  function newPrologue(o) {
    return {
      from: o && o.from === 'settings' ? 'settings' : 'ride', i: -1, beat: null, def: EMPTY, t: 0, sec: 0, slow: 1, gate01: 0,
      card: null, hint: null, passT: 0, idle: 0, idleN: 0, kills: 0, hits: 0,
      hold: null, holdT: 0, wrongT: 0, wrongs: 0, mv: null, k: 0, fails: 0, lost: 0, doneAt: -9,
      scene: null, fired: {}, run01: 0, endT: -1, switched: false, look: null, ring: null, m: {},
    };
  }
  /* ---- session flags: a new player's first real fight must still show its usual tips */
  const PRO_FLAGS = ['jumpTips', 'jumpLearnt', 'duelTipsDone', 'silentBoss', 'nextSeed', 'foxTipShown', 'lastDragSpeed'];
  function restoreProFlags() {
    const f = S.proFlags;
    if (!f) return;
    S.proFlags = null;
    for (let i = 0; i < PRO_FLAGS.length; i++) S[PRO_FLAGS[i]] = f[PRO_FLAGS[i]];
    S.lastTap = null; S.keyTaps = {};
  }
  /** G.Game.startPrologue({from: 'ride'|'settings', beat?, seed?}) -> boolean. Nothing is read from or written to the save. */
  function startPrologue(o) {
    o = o || EMPTY;
    const D = G.DATA;
    if (!D || !D.PROLOGUE || typeof D.prologueConfig !== 'function' || !Array.isArray(PRO('beats', null))) { warn('startPrologue', 'G.DATA.PROLOGUE is missing'); return false; }
    if (!runnerDef(PRO('runner', '')) || !bossDef(PRO('boss', '')) || worldRow(PRO('world', '')).id !== PRO('world', '') || worldRow(PRO('landWorld', '')).id !== PRO('landWorld', '')) { warn('startPrologue', 'its runner, boss or world is missing'); return false; }
    // a prologue over a prologue keeps the first one's flags
    if (!S.proFlags) { S.proFlags = {}; for (let i = 0; i < PRO_FLAGS.length; i++) S.proFlags[PRO_FLAGS[i]] = S[PRO_FLAGS[i]]; }
    const cfg = D.prologueConfig(o.from);
    cfg.seed = o.seed != null ? o.seed : (Math.floor(Math.random() * 0x7fffffff) + 1);   // never the seed a debug call kept for the next run
    let ok = false;
    try { ok = startRun(cfg) !== false; } catch (err) { warn('startPrologue', err); ok = false; }
    if (!ok || !R || !R.prologue) {
      if (R && R.prologue) { R.prologue = null; R.ended = true; }
      restoreProFlags();
      return false;
    }
    W.cfg = W.runConfig = W.config = cfg;
    syncWorld(0);
    S.acc = 0; S.lastNow = 0;
    if (!S.raf) loop();
    if (o.beat != null) prologueJump(o.beat);
    return true;
  }
  /** startRun's second half for a prologue: the last stage of Olympus, no plan, no events, no fox, the weapons at full level. */
  function startPrologueRun() {
    setupLeg(num(PRO('stage', 5), 5), false);
    proQuietRoad();
    const ws = PRO('gear.weapons', EMPTY_LIST) || EMPTY_LIST;
    for (let i = 0; i < ws.length; i++) { const w = weaponDef(ws[i]); if (w) setWeaponLevel(ws[i], num(w.maxLevel, 5), true); }
    markButtons();
    R.runner.hp = R.runner.maxHp;
    try { CAM().snap(R); } catch (err) { warn('CAM.snap', err); }
    if (G.SFX && typeof G.SFX.setWorld === 'function') safe('SFX.setWorld', G.SFX.setWorld, G.SFX, R.worldId);
    music('run');
    musicState();
    // only what the prologue shows, one piece per frame while the road is empty
    const A = G.ART, q = [];
    if (HAS_DOM && A) {
      if (typeof A.warmBiome === 'function' && R.biome) { const id = R.biome.id; q.push(() => safe('ART.warmBiome', A.warmBiome, A, id)); }
      q.push(() => warmEnemyType(PRO('foe.id', 'cloud_guard')));
      if (typeof A.warmBoss === 'function') q.push(() => safe('ART.warmBoss', A.warmBoss, A, PRO('boss', 'zeus')));
      if (typeof A.prepareBoss === 'function') q.push(() => safe('ART.prepareBoss', A.prepareBoss, A, PRO('boss', 'zeus')));
      if (typeof A.warmRunner === 'function') q.push(() => safe('ART.warmRunner', A.warmRunner, A, PRO('runner', 'alkaios'), 'duel'));
    }
    S.warmQ = q.length ? q : null;
    S.acc = 0;
    enterBeat(0);
  }
  function proQuietRoad() { R.events = []; R.foxPending = false; R.foxAt = null; R.foxEnd = null; R.foxCarry = false; R.incoming.length = 0; }
  /** G.Game.endPrologue('done' | 'skip'): no result, nothing banked, onPrologueEnd once (never onRunEnd). */
  function endPrologue(how) {
    if (!R || R.ended || !R.prologue) return false;
    const from = R.prologue.from;
    R.ended = true;
    R.modal = null;
    R.cut = null; R.turning = null; R.death = null; R.victory = null; R.boom = null; R.rise = null; R.flung.length = 0; if (R.corpses) R.corpses.length = 0;
    resetDuel();
    R.duel.camBlend = 0; R.duelCam = null;
    R.jump = newJump(); R.tapMove = null; R.aim = null; W.aim = null; R.ultSeq = null; S.drag = null; S.gest = null; clearButtons();
    cleanupLoops();
    sfxStop('pro_fall');
    R.prologue = null;
    R.result = null;
    S.warmQ = null;
    restoreProFlags();
    if (G.ART && typeof G.ART.trimCaches === 'function') safe('ART.trimCaches', G.ART.trimCaches, G.ART, { world: R.worldId });
    const h = S.hooks && S.hooks.onPrologueEnd;
    if (typeof h === 'function') safe('hooks.onPrologueEnd', h, S.hooks, { how: how === 'done' ? 'done' : 'skip', from });
    return true;
  }

  /* ---- cards, passes, hints */
  function proEmit(what, more) { const P = R.prologue; emit(Object.assign({ type: 'prologue', what, beat: P ? P.beat : null }, more || EMPTY)); }
  function proCard(key, more) {
    const P = R.prologue, T = key ? PRO('text.' + key, null) : null;
    if (!T) { P.card = null; return; }
    P.card = Object.assign({ key, kind: /^red/.test(key) ? 'red' : /^blue/.test(key) ? 'blue' : 'plain', title: T.title || '', line: T.line || '', keys: T.keys || T.line || '' }, more || EMPTY);
    proEmit('card', { key });
  }
  function proDots() {
    const P = R.prologue, L = PRO('beats', EMPTY_LIST);
    let n = 0, d = 0;
    for (let i = 0; i < L.length; i++) if (L[i].dot) { n++; if (i < P.i || (i === P.i && P.passT > 0)) d++; }
    return { n, d };
  }
  function proUseful() { const P = R.prologue; P.idle = 0; P.idleN = 0; }
  /** Seconds without a pass; every hintSec the card pulses (the UI), after skipSec the Skip pill too. Nothing ever times out. */
  function proIdle(dt) {
    const P = R.prologue;
    P.idle += dt;
    const every = Math.max(1, num(PRO('idle.hintSec', 6), 6)), n = Math.floor(P.idle / every + 1e-6);
    if (n <= P.idleN) return;
    P.idleN = n;
    sfx('tut_step', { vol: 0.5 });
    proEmit('idle', { n, idle: P.idle, skip: P.idle >= num(PRO('idle.skipSec', 20), 20) - 1e-6 });
  }
  function proPass(sec) {
    const P = R.prologue;
    if (P.passT > 0) return;
    P.passT = Math.max(num(PRO('passSec', 0.5), 0.5), num(sec, 0));
    P.hint = null; P.ring = null;
    proUseful();
    sfx('pro_ok');
    proEmit('pass');
  }
  function proNext() {
    const P = R.prologue, L = PRO('beats', EMPTY_LIST);
    if (P.i + 1 >= L.length) endPrologue('done'); else enterBeat(P.i + 1);
  }
  function proLocked(name) {
    const P = R && R.prologue;
    if (!P) return false;
    if (P.scene || P.hold) return true;
    const L = P.def.lock;
    return !!L && L.indexOf(name === 'ultimate' ? 'ability' : name) >= 0;
  }
  /** A tap or a key: ends the title after a moment, and the last line. */
  function proTap() {
    const P = R && R.prologue;
    if (!P || R.modal) return false;
    if (P.beat === 'intro') { if (P.t < num(P.def.tapSec, 0.6)) return false; proNext(); return true; }
    if (P.scene === 'line' && P.endT < 0 && P.t >= num(PRO('scene.line.minSec', 1), 1)) { P.endT = 0; return true; }
    return false;
  }

  /* ---- the beats */
  function enterBeat(i) {
    const P = R.prologue, d = PRO('beats', EMPTY_LIST)[i];
    if (!P || !d) return;
    P.i = i; P.beat = d.id; P.def = d; P.t = 0; P.sec = num(d.minSec, 0); P.passT = 0; P.slow = 1;
    P.hold = null; P.wrongT = 0; P.mv = null; P.k = 0; P.fails = 0; P.lost = 0; P.doneAt = -9; P.ring = null; P.m = {}; P.slowT = -1;
    P.scene = null;
    P.hint = d.hint ? Object.assign({}, d.hint) : null;
    proUseful();
    const r = R.runner, m = P.m;
    if (d.kind === 'scene') { proEnterScene(d.id); return; }
    proEmit('beat', { i, kind: d.kind });
    if (d.kind === 'lesson') { P.card = null; P.hint = null; }   // the lesson's card comes with the hold
    else proCard(d.card);
    if (d.id === 'move') {
      const L = V().lanes || [335, 405, 475];
      let y = L[0];
      for (let k = 1; k < L.length; k++) if (Math.abs(L[k] - r.y) > Math.abs(y - r.y)) y = L[k];
      P.ring = { x: r.x, y }; P.hint.dir = y < r.y ? 'left' : 'right';
      m.travel = 0; m.y = r.y;
    } else if (d.id === 'attack') m.n0 = P.kills;
    else if (d.id === 'special') { const w = btnWeapon('special'); if (w) w.timer = 0; m.n0 = R.btn.special.fired; }
    else if (d.id === 'ult') { if (R.ability) R.ability.charge = 1; m.n0 = R.abilityUses; }
    else if (d.id === 'jump') { hordeFlee(null, true); m.n0 = R.jump.n; m.land0 = R.jump.lands; }
    else if (d.id === 'zeus') {
      hordeFlee(null, true);
      const was = S.silentBoss;
      S.silentBoss = true;
      let b = null;
      try { b = spawnBoss(PRO('boss', 'zeus')); } finally { S.silentBoss = was; }
      if (b) { b.scripted = true; b.noContact = true; }
    } else if (d.kind === 'lesson') { const q = PRO('lesson.' + d.id, EMPTY); P.mvs = [{ id: q.move, c: d.id, holdAt: q.holdAt }]; proMove(0.3, true); }
    else if (d.kind === 'practice') { P.mvs = PRO('practice.moves', EMPTY_LIST); proMove(num(PRO('practice.first', 1.8), 1.8), false); }
    if (d.foes > 0) proGuards(d.foes);
  }
  function proAhead() {
    let n = 0;
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (!e.dead && !e.prop && !e.isBoss && !e.fleeing && !e.passed) n++; }
    return n;
  }
  function proGuards(n) {
    const F = PRO('foe', EMPTY) || EMPTY, L = V().lanes || [335, 405, 475], r = R.runner;
    n = Math.min(n, num(F.max, 6) - countEnemies());
    for (let k = 0; k < n; k++) {
      const e = spawnEnemyAt(F.id, r.x + 540 + (k % 3) * 45 + Math.floor(k / 3) * 150, L[k % L.length], { force: true, noBudget: true, side: 'ahead' });
      if (!e) continue;
      e.hp = e.maxHp = num(F.hp, 38);
      e.coins = 0; e.xp = 0; e.coinChance = 0; e.noDrops = true;
      e.risen = true;   // a slain guard stays down (three fallen means three)
      e.fadeSec = num(AP('fadeInSec', 0.6), 0.6);
    }
  }
  /** Every step of the normal list (the hold and the scene have their own). dt is real time. */
  function updatePrologue(dt) {
    const P = R.prologue;
    if (!P || P.scene) return;
    P.t += dt;
    const D = P.def, r = R.runner, m = P.m;
    const zi = Math.max(1, PRO('beats', EMPTY_LIST).findIndex((q) => q.id === 'zeus'));
    P.gate01 = approach(P.gate01, clamp01(P.i / zi), dt * 0.22);   // the gate comes nearer with every beat
    if (P.passT > 0) { P.passT -= dt; if (P.passT <= 0) { P.passT = 0; proNext(); } return; }
    if (D.kind === 'do') {
      proIdle(dt);
      if (D.foes > 0) {
        if (proAhead()) P.m.refill = 0;
        else { m.refill = num(m.refill, 0) + dt; if (m.refill >= num(PRO('foe.refillSec', 0.8), 0.8)) { m.refill = 0; proGuards(D.foes); } }
      }
    }
    switch (D.id) {
      case 'intro': if (P.t >= num(D.minSec, 2.2)) proNext(); break;
      case 'move': {
        const dy = Math.abs(r.y - m.y);
        m.y = r.y;
        if (!(Math.abs(r.pushY) > 0)) m.travel += dy;
        if (dy > 0.3) proUseful();
        if (P.ring) P.ring.x = r.x;
        if ((P.ring && Math.abs(r.y - P.ring.y) <= num(D.near, 30)) || m.travel >= num(D.travel, 90)) proPass();
        break;
      }
      case 'attack':
        if (R.btn.attack.held) proUseful();
        if (P.kills - m.n0 >= num(D.foes, 3)) proPass();
        break;
      case 'special':
        if (R.btn.special.fired > m.n0) { m.after = num(m.after, 0) + dt; proUseful(); if (m.after >= num(D.afterSec, 0.8)) proPass(); }
        break;
      case 'ult':
        if (R.abilityUses > m.n0) { proUseful(); if (!R.ultSeq) { m.after = num(m.after, 0) + dt; if (m.after >= num(D.afterSec, 0.6)) proPass(); } }
        else if (R.ability && !R.ultSeq) R.ability.charge = 1;
        break;
      case 'jump':
        if (R.jump.n > m.n0) {
          proUseful();
          if (P.slowT >= 0 && P.card && P.card.key !== 'jump_slow') proCard('jump_slow');
          if (!R.jump.on) proPass(P.slowT >= 0 ? num(PRO('slowSwipe.readSec', 1.6), 1.6) : 0);
        }
        break;
      case 'zeus': if (duelFight() && P.t >= num(D.minSec, 2.4)) proNext(); break;
      case 'red': case 'blue': case 'practice': proLesson(dt); break;
      case 'storm': {
        const b = R.boss, busy = !!(b && b.duelMove) || R.rings.length > 0;
        if (!m.on) { if (P.t >= 0.6) { m.on = true; m.tries = num(m.tries, 0) + 1; if (!proForce(PRO('storm.move', 'sky_wrath')) && m.tries < 30) m.on = false; m.t = 0; } break; }
        m.t += dt;
        if ((m.t > 0.5 && !busy) || P.t >= num(D.maxSec, 9)) proNext();
        break;
      }
      default: break;
    }
  }

  /* ---- Zeus's moves: one at a time, asked for by name */
  function proForce(id) {
    const b = R.boss, impl = b && bossImpl(b);
    if (!b || !impl || typeof impl.forceMove !== 'function') return false;
    return safe('boss.forceMove:' + b.id, impl.forceMove, impl, b, W, id) !== false;
  }
  function proMove(wait, hold) {
    const P = R.prologue, q = P.mvs[P.k];
    P.mv = { id: q.id, c: q.c, holdAt: num(q.holdAt, 0.2), wantHold: !!hold, st: 'wait', wait, t: 0, tries: 0, seen: false, held: false, hit: false, n0: 0, d0: 0, slow: false, early: false };
  }
  /** null while it runs, then 'ok' (answered), 'fail' or 'lost' (it never came: play it again). */
  function proMoveTick(dt) {
    const P = R.prologue, m = P.mv, b = R.boss, dm = b && b.duelMove;
    if (m.st === 'wait') {
      m.wait -= dt;
      if (m.wait > 0) return null;
      if (!duelFight() || !proForce(m.id)) { m.wait = 0.1; return ++m.tries > 50 ? 'ok' : null; }   // never a dead end
      m.st = 'play'; m.t = 0; m.hit = false; m.n0 = R.jump.n; m.d0 = R.duel.stats.dashes;
      P.slow = m.wantHold ? num(PRO('lesson.slow', 0.5), 0.5) : 1;
      if (P.beat === 'practice' && P.card && P.card.key !== 'practice') proCard('practice', { small: true });
      return null;
    }
    m.t += dt;
    if (dm && dm.id === m.id) m.seen = true;
    if (m.wantHold && !m.held && dm && dm.id === m.id && dm.state === 'windup' && dm.T - dm.t <= m.holdAt + 1e-6) { proHold(m.c); return null; }
    if (m.t > 5) return m.seen ? (m.hit || (m.c === 'blue' && R.jump.n <= m.n0) ? 'fail' : 'ok') : 'lost';
    if (!m.seen) return m.t > 1 ? 'lost' : null;
    if (dm && dm.id === m.id && dm.state !== 'recover') return null;
    if (R.rings.length) return null;
    P.slow = 1;
    if (m.wantHold && !m.held) return 'lost';
    if (m.hit) return 'fail';
    return m.c === 'blue' && R.jump.n <= m.n0 ? 'fail' : 'ok';
  }
  function proLesson(dt) {
    const P = R.prologue, q = PRO('practice', EMPTY) || EMPTY, prac = P.beat === 'practice';
    if (prac) proIdle(dt);
    const m = P.mv, res = m ? proMoveTick(dt) : null;
    if (!res) return;
    const c = m.c, held = m.held;
    if (res === 'lost' && ++P.lost < 4) { proMove(0.3, m.wantHold); return; }
    if (res === 'fail') {
      P.fails++;
      sfx('pro_retry');
      proEmit('fail', { move: m.id, c, n: P.fails });
      // a third failure (a hold was answered and it still failed) counts as done
      if (P.fails < num(q.giveUp, 3) && !(!prac && P.fails > 1)) {
        const key = proFailCard(m);
        proCard(key);
        proMove(key === c + '_fail' ? num(q.again, 1.4) : num(q.read, 2.2), !prac || P.fails >= num(q.holdAfter, 2));
        return;
      }
    }
    if (!prac) { proPass(num(PRO('lesson.afterSec', 1.4), 1.4) - (P.t - P.doneAt)); return; }
    proUseful();
    P.fails = 0; P.lost = 0;
    if (P.k + 1 >= P.mvs.length) { P.mv = null; proCard('practice', { small: true }); proPass(); return; }
    sfx('pro_ok');
    proEmit('pass', { move: m.id, c, k: P.k, held });
    P.k++;
    proMove(num(q.gap, 0.9), false);
  }
  /** Which mistake it was: the right answer at the wrong moment, a swipe too slow to count, or the wrong answer (or none). */
  function proFailCard(m) {
    if (m.c === 'blue' && R.jump.n > m.n0) return m.early ? 'blue_early' : 'blue_behind';
    // BOSSES2 PC, item 9: he dashed and was still hit. Only a sideways dash that the road's edge cut short says "no room there"
    if (m.c === 'red' && R.duel.stats.dashes > m.d0) {
      const ds = R.duel.dash, want = num(ds.want, 0), L = V().lanes || [335, 405, 475];
      // from the middle of the road every full dash ends at the edge after more than a lane: that was room enough
      return want >= 0.35 * num(DU('dash.dist', 150), 150) && num(ds.got, 0) < Math.min(0.6 * want, Math.abs(L[1] - L[0])) ? 'red_edge' : 'red_fail';
    }
    // a swipe still on its way when the blow fell
    const g = S.gest, q = g && !g.fired && g.t0 < num(m.hitMs, 0) && g.pts[g.pts.length - 1];
    if (q && Math.hypot(q.x - g.x0, q.y - g.y0) >= num(dget('CONTROLS.dash.doubleTapPx', 24), 24) && (g.y0 - q.y > Math.abs(q.x - g.x0)) === (m.c === 'blue')) m.slow = true;
    return m.slow ? m.c + '_late' : m.c + '_fail';
  }
  /** hurtRunner's last word in a prologue: only the current move's own hits count as a wrong answer. */
  function proHit(source, dot, bossHit) {
    const P = R.prologue;
    P.hits++;
    if (!dot && bossHit && P.mv && P.mv.st === 'play' && !P.mv.hit) {
      P.mv.hit = true; P.mv.hitMs = nowMs();
      P.mv.early = R.jump.n > P.mv.n0 && R.t - R.jump.t0 >= num(PRO('practice.early', 0.12), 0.12);
    }
  }

  /* ---- the hold: the world stands still at the last moment and waits */
  function proHold(c) {
    const P = R.prologue, r = R.runner, d = R.duel, j = R.jump;
    P.hold = c; P.holdT = 0; P.slow = 1; P.wrongT = 0; P.mv.held = true;
    proUseful();
    // whatever was going on ends here: both answers are ready, nothing carries over into the frozen moment
    if (R.ultSeq) { if (!R.ultSeq.fired && R.ability) R.ability.charge = 1; R.ultSeq = null; }
    d.dash.cdUntil = 0; d.dash.t = -9; d.dash.until = 0; d.dash.iUntil = 0; d.dash.from = null;
    d.lunge = null; d.combo.pending = null; d.bossKnock = null; d.knockLockUntil = 0;
    j.on = false; j.z = 0; j.u = 0; j.fallT = 0; j.cdUntil = 0; j.landT = -9; j.buf = null;
    r.status = {}; r.pushX = r.pushY = 0; r.vx = r.vy = 0; r.invuln = 0; r.zoneSlow = 0;
    if (r.anim !== 'run') { r.anim = 'run'; r.animT = 0; r.animHold = null; }
    R.tapMove = null; R.hitstop = 0; R.slowT = 0; R.slowMult = 1;
    if (S.drag) { S.drag.rx = S.drag.tx = r.x; S.drag.ry = S.drag.ty = r.y; }
    proFreeze();
    P.hint = { kind: 'swipe', dir: c === 'blue' ? 'up' : r.y > 405 ? 'left' : 'right' };
    proCard(c);
    proEmit('hold', { c, move: P.mv.id });
  }
  /** Everything drawn where it is: no interpolation, no scroll. */
  function proFreeze() {
    [R.enemies, R.eshots, R.pshots, R.allies].forEach((L) => { for (let i = 0; i < L.length; i++) { L[i].px = L[i].x; L[i].py = L[i].y; } });
    R.scrollXPrev = R.scrollX; R.tPrev = R.t; R.runner.px = R.runner.x; R.runner.py = R.runner.y; R.runner.phasePrev = num(R.runner.runPhase, 0);
  }
  /** Asked by every jump and dash (dir = the dash in sim terms, y across the road). Outside a hold: always yes. In a hold only its
   *  own answer passes, and it ends the hold. BOSSES2 PC, item 9: for red a dash must go aside; straight back is a wrong answer. */
  function proGate(kind, dir) {
    const P = R && R.prologue;
    if (!P || !P.hold) return true;
    const aside = kind !== 'dash' || !dir || Math.abs(num(dir.y, 0)) >= 0.35 * Math.hypot(num(dir.x, 0), num(dir.y, 0));
    if ((P.hold === 'red') === (kind === 'dash') && (kind === 'jump' || aside)) { proRelease(kind); return true; }
    P.wrongs++; P.wrongT = 1.8; P.slowT = -1;
    proUseful();
    sfx('pro_retry');
    proCard(P.hold + '_wrong');
    proEmit('wrong', { c: P.hold, kind, n: P.wrongs });
    return false;
  }
  function proRelease(how) {
    const P = R.prologue, c = P.hold;
    P.hold = null; P.hint = null; P.wrongT = 0; P.doneAt = P.t;
    proUseful();
    if (S.drag && c === 'blue') { S.drag.rx = S.drag.tx = R.runner.x; S.drag.ry = S.drag.ty = R.runner.y; }
    proCard(c + (P.slowT >= 0 ? '_slow' : '_done'));
    P.slowT = -1;
    proEmit('release', { c, how });
  }
  function stepHold(dt) {
    const P = R.prologue, r = R.runner;
    P.t += dt; P.holdT += dt; R.timeSec += dt;
    R.scroll = 0;
    if (P.hold === 'red') {
      const x0 = r.x, y0 = r.y;
      sub('runner', updateRunner, dt);
      const v = Math.hypot(r.x - x0, r.y - y0);
      if (v > 0.3) { proUseful(); r.runPhase = (num(r.runPhase, 0) + 2.4 * dt) % 1; }
    } else { r.px = r.x; r.py = r.y; r.vx = r.vy = 0; }
    sub('effects', updateEffects, dt);
    sub('numbers', updateNumbers, dt);
    if (!R || R.ended || !R.prologue || !P.hold) return;
    if (P.wrongT > 0) { P.wrongT -= dt; if (P.wrongT <= 0) proCard(P.hold); }
    // red, walking: clear of the stripe by the hero's own width and a little more
    if (P.hold === 'red' && !bossTgsAt(r.x, r.y, num(r.radius, 16) + num(PRO('asidePad', 4), 4), true)) {
      // a swipe too slow to dash that walked him out all the same: the card says so
      const g = S.gest, C = PRO('slowSwipe', EMPTY) || EMPTY;
      if (g && !g.fired && g.moved >= num(C.px, 50) && nowMs() - g.t0 <= num(C.ms, 700)) P.slowT = P.t;
      proRelease('aside'); return;
    }
    proIdle(dt);
  }

  /* ---- the scene: the strike, the fall, the landing, the last line (input off) */
  function proEnterScene(id) {
    const P = R.prologue, r = R.runner, C = PRO('scene.' + id, EMPTY) || EMPTY;
    P.scene = id; P.sec = num(C.sec, num(C.maxSec, 0)); P.endT = -1; P.fired = {};
    if (id === 'strike' || !P.still) {
      P.still = true;
      clearButtons();
      S.drag = null; S.gest = null;
      R.jump = newJump(); R.tapMove = null; R.aim = null; W.aim = null; R.ultSeq = null; R.hitstop = 0; R.slowT = 0; R.slowMult = 1; R.hurtEdge = 0;
      r.vx = r.vy = 0; r.pushX = r.pushY = 0; r.status = {}; r.vulns = {}; r.shield = 0; r.invuln = 0; r.flashT = 0;
      r.anim = 'run'; r.animT = 0; r.animHold = null;
      proFreeze();
      // the lost gear's colours, for the picture of the fall
      const va = btnWeapon('attack'), vs = btnWeapon('special'), T = (w) => (w && w.variant ? w.variantDef || dget('VARIANTS.' + w.variant, null) : null);
      const a = T(va), s = T(vs);
      P.look = { ta: a && a.tint ? a.tint.main : null, ts: s && s.tint ? s.tint.main : null, ra: a ? a.decal || null : null, rs: s ? s.decal || null : null };
    }
    const b = R.boss;
    if (id === 'strike' && b) { stageBoss(b); b.duelMove = null; P.bx = b.x; P.by = b.y; P.bg = b.groundY; }
    if (id === 'fall') sfx('pro_fall');
    if (id === 'land') { proToRoad(); r.hp = r.maxHp; music('run'); musicState(); }
    if (id === 'line') { proToRoad(); r.hp = r.maxHp; }
    proEmit('beat', { i: P.i, kind: 'scene' });
    proEmit('scene', { scene: id, sec: P.sec });
    if (P.def.card) proCard(P.def.card); else P.card = null;
  }
  /** While the fall's picture covers the screen: the run becomes the first metre of the Mortal Road with the starter gear. */
  function proToRoad() {
    const P = R.prologue, D = G.DATA;
    if (P.switched) return;
    P.switched = true;
    clearStage();
    R.enemies.length = 0; R.incoming.length = 0; R.pickups.length = 0; R.fx.length = 0; R.nums.length = 0; R.delayed.length = 0;
    R.gate = null; R.warned = false; R.bossIntroT = 99; R.bossIntroB = null; R.zoomHold = null; R.instances = {};
    R.worldId = PRO('landWorld', R.worldId);
    R.cfg = Object.assign({}, R.cfg, { worldId: R.worldId, stats: safe('runConfigStats', D.runConfigStats, D, {}) || {}, runnerUpgrades: {}, variants: {}, stars: {} });
    R.cfgStats = Object.assign({}, R.cfg.stats); R.runnerUpgrades = {};
    W.cfg = W.runConfig = W.config = R.cfg; W.difficulty = null;
    S.lastWorld = R.worldId; S.warmedEnemies = {};
    if (G.ART && typeof G.ART.trimCaches === 'function') safe('ART.trimCaches', G.ART.trimCaches, G.ART, { world: R.worldId });
    R.scrollX = 0;
    setupLeg(1, false);
    proQuietRoad();
    takeReins(R.startRunner, null);
    R.runner.hp = R.runner.maxHp;
    if (G.SFX && typeof G.SFX.setWorld === 'function') safe('SFX.setWorld', G.SFX.setWorld, G.SFX, R.worldId);
    R.duel.camBlend = 0; R.duelCam = null;
    proFreeze();
    try { CAM().snap(R); } catch (err) { warn('CAM.snap', err); }
    const A = G.ART, id = R.biome && R.biome.id;
    if (HAS_DOM && A && id && typeof A.warmBiome === 'function') S.warmQ = [() => safe('ART.warmBiome', A.warmBiome, A, id)];
    syncWorld(0);
  }
  function stepScene(dt) {
    const P = R.prologue, id = P.scene, r = R.runner, b = R.boss, C = PRO('scene.' + id, EMPTY) || EMPTY, f = P.fired;
    P.t += dt; R.t += dt; R.timeSec += dt;
    const t = P.t, at = (k, sec, fn) => { if (!f[k] && t >= sec) { f[k] = true; fn(); } };
    if ((id === 'land' && t >= num(C.upAt, 1.4)) || id === 'line') P.run01 = Math.min(1, P.run01 + dt / 0.5);
    R.scroll = scrollSpeedNow() * (id === 'strike' ? clamp01(1 - t / 0.6) : id === 'fall' ? 0 : P.run01);
    R.scrollX += R.scroll * dt;
    if (R.scroll > 0) r.runPhase = (num(r.runPhase, 0) + 2.4 * dt) % 1;
    r.px = r.x; r.py = r.y;
    syncWorld(dt);
    sub('duelCam', updateDuelCam, dt);
    if (id === 'strike') {
      const hit = num(C.hitAt, 1.3);
      sub('playerprojectiles', updatePlayerProjectiles, dt);
      sub('allies', updateAllies, dt);
      if (b) sub('pose', proPoseZeus, hit);
      at('rise', 0, () => { const B = bossDef(PRO('boss', 'zeus')); if (B && B.mountVoice) sfx(B.mountVoice); });
      at('hit', hit, () => {
        music(null);
        sfx('pro_strike');
        if (!S.reducedMotion) addTrauma(0.9);
        flashSet(1, 0.45, '#FFFFFF');
        addEffect('impact', r.x, r.y, { life: 0.4, r: 90, h: 40 });
      });
      if (t >= hit) r.hp = r.maxHp * clamp01(1 - (t - hit) / 0.3);
      r.runnerDead = false;
    } else if (id === 'fall') {
      if (t >= 0.5) proToRoad();
      const L = C.gearAt || EMPTY_LIST;
      for (let i = 0; i < L.length; i++) at('gear' + i, num(L[i], 0.6), () => sfx('pro_gear', { pitch: 1 + 0.08 * i }));
    } else if (id === 'land') {
      at('drop', num(C.dropAt, 0.3), () => {
        sfx('pro_land');
        if (!S.reducedMotion) addTrauma(0.35);
        addEffect('land_dust', r.x, r.y, { life: 0.5, r: 60, ground: true });
        addEffect('dust', r.x, r.y, { life: 0.6, r: 46 });
      });
    }
    sub('effects', updateEffects, dt);
    sub('numbers', updateNumbers, dt);
    if (id === 'line') {
      if (P.endT < 0 && t >= num(C.maxSec, 4.5)) P.endT = 0;
      if (P.endT >= 0) { P.endT += dt; if (P.endT >= num(PRO('scene.fadeSec', 0.25), 0.25)) proNext(); }   // may start the real run: nothing after this
      return;
    }
    if (t >= num(C.sec, 1)) proNext();
  }
  /** He steps in, lifts the bolt until the blow, strikes and stands (the pose of a boss's kill). */
  function proPoseZeus(hit) {
    const P = R.prologue;
    // his lifted bolt, not his throw: the throw's own art would put a second bolt on the road
    poseKiller(R.boss, { t: P.t, K: { hitAt: hit }, bx: P.bx, by: P.by, bg: P.bg, final: true, killId: 'defeat_zeus' });
  }

  /* ---- its drawing: core places things, art_fx and art_world draw them; a plain picture stands in for what is missing */
  function proCovered() { const P = R.prologue; return P.scene === 'fall' && P.t >= 0.3; }
  function proShadow() {
    const P = R.prologue;
    if (P.scene === 'strike') return P.t < num(PRO('scene.strike.hitAt', 1.3), 1.3) || S.reducedMotion ? 1 : 0;
    return P.scene === 'fall' || (P.scene === 'land' && P.t < num(PRO('scene.land.dropAt', 0.3), 0.3)) ? 0 : 1;
  }
  const PRO_S = {};
  /** On the road, under the figures: the lane ring of MOVE; the dark sky and the white-gold road of the strike. */
  function proDrawGround(ctx) {
    const P = R.prologue, c = CAM();
    if (P.ring) {
      const r = R.runner, pu = S.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(P.t * TAU * 1.1);
      ctx.save();
      for (let q = 0; q < 2; q++) {
        const ge = c.groundEllipse(r.x, P.ring.y, 26 + 9 * pu + q * 12, GE);
        ctx.globalAlpha = (q ? 0.45 : 0.95) - 0.25 * pu;
        for (let pass = 0; pass < 2; pass++) {
          ctx.strokeStyle = pass ? '#FFC83D' : INK; ctx.lineWidth = pass ? 5 : 9;
          ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, Math.max(0.1, ge.rx), Math.max(0.1, ge.ry), 0, 0, TAU); ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (P.scene !== 'strike') return;
    const C = PRO('scene.strike', EMPTY) || EMPTY, W0 = S.cssW || 960, H0 = S.cssH || 540, os = 2 * num(ccfg('overscan', 16), 16);
    const glow0 = num(C.glowAt, 0.9), hit = num(C.hitAt, 1.3), fr = c.frame(), hz = num(fr.horizonY, H0 * 0.4);
    ctx.save();
    ctx.globalAlpha = 0.5 * smooth(clamp01(P.t / 0.6));
    ctx.fillStyle = '#0E0B26'; ctx.fillRect(-os, -os, W0 + 2 * os, H0 + 2 * os);
    ctx.restore();
    const a = smooth(clamp01((P.t - glow0) / Math.max(0.05, hit - glow0))) * clamp01(1 - (P.t - hit - 0.5) / 0.6);
    if (!(a > 0)) return;
    const s = PRO_S;
    s.t = R.tDraw; s.horizonY = hz; s.reduced = !!S.reducedMotion; s.px = S.dpr * XF.Z;
    // the road's outline on the screen (near left, near right, far right, far left)
    const ax = num(fr.anchorX, 288), x0 = ax - 200, x1 = ax + 2400, rt = num(V().roadTop, 300), rb = num(V().roadBottom, 510);
    s.road = [[x0, rt], [x0, rb], [x1, rb], [x1, rt]].map((q) => { const p = c.project(q[0], q[1], 0, {}); return [p.sx, p.sy]; });
    // the near edge is carried on along the road's sides, past the bottom of the screen
    [[0, 3], [1, 2]].forEach((e) => {
      const n = s.road[e[0]], q = s.road[e[1]], y = H0 + os;
      if (n[1] < y && n[1] - q[1] > 1) { n[0] += (n[0] - q[0]) * (y - n[1]) / (n[1] - q[1]); n[1] = y; }
    });
    ctx.save();
    if (!drawCall('drawPrologueGlow', ctx, W0, H0, a, s)) {
      const g = ctx.createLinearGradient(0, hz, 0, H0);
      g.addColorStop(0, '#FFFDF0'); g.addColorStop(1, '#FFD978');
      ctx.globalAlpha = 0.85 * a; ctx.fillStyle = g;
      ctx.beginPath(); s.road.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  /** The hero in the strike and on landing; called with the origin at his feet, scaled to the road. */
  function proDrawHero(ctx, rs, px) {
    const P = R.prologue, t = P.t, red = !!S.reducedMotion, s = P.ss || (P.ss = {});
    rs.flash = 0; rs.lean = 0; rs.anim = 'run'; rs.animT = 0;
    const hero = () => { if (!drawCall('drawRunner', ctx, R.runnerId, 0, 0, rs)) { ctx.fillStyle = '#E0A040'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.fillRect(-6, -62, 12, 30); ctx.strokeRect(-6, -62, 12, 30); } };
    if (P.scene === 'strike') {
      const C = PRO('scene.strike', EMPTY) || EMPTY, hit = num(C.hitAt, 1.3), sec = num(C.sec, 2.6), u = clamp01((t - hit) / Math.max(0.1, sec - hit)), t01 = clamp01(t / sec);
      proTint(rs, true, true);
      s.px = px; s.t = R.tDraw; s.hit01 = hit / sec; s.reduced = red;
      const st = (layer) => {
        ctx.save();
        if (!drawCall('drawPrologueStrike', ctx, layer, 0, 0, t01, s) && layer === 'back' && t >= hit && t < hit + 0.6) {
          const g = ctx.createLinearGradient(-46, 0, 46, 0);
          g.addColorStop(0, 'rgba(255,214,102,0)'); g.addColorStop(0.5, '#FFFBE6'); g.addColorStop(1, 'rgba(255,214,102,0)');
          ctx.globalAlpha *= clamp01(1 - (t - hit) / 0.6); ctx.fillStyle = g; ctx.fillRect(-46, -900, 92, 906);
        }
        ctx.restore();
      };
      st('back');
      ctx.save();
      if (t < hit) { if (t > 0.35) { rs.anim = 'guard'; rs.animT = 0.5; rs.guard = true; } }
      else if (red) { rs.anim = 'killed'; rs.animT = 0.3; }
      else {
        // thrown back toward the camera and up, turning, off the left edge
        const e = 1 - (1 - u) * (1 - u), k = 1 + 1.3 * u;
        rs.anim = 'killed'; rs.animT = 0.3; rs.flash = clamp01(1 - (t - hit) / 0.25);
        ctx.translate(-330 * e, -235 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.62) - 60 * u);
        ctx.scale(k, k);
        ctx.translate(0, -31); ctx.rotate(-7.5 * u); ctx.translate(0, 31);
      }
      proGear(ctx, 'back', rs, px, true, true, true);
      hero();
      proGear(ctx, 'front', rs, px, true, true, true);
      ctx.restore();
      st('front');
      return;
    }
    if (P.scene === 'land') {
      const C = PRO('scene.land', EMPTY) || EMPTY, drop = num(C.dropAt, 0.3), up = num(C.upAt, 1.4);
      ctx.save();
      if (t < drop && !red) { const u = t / drop; rs.anim = 'killed'; rs.animT = 0.3; ctx.translate(0, -420 * (1 - u * u)); }
      else if (t < up - 0.42) { rs.anim = 'killed'; rs.animT = 0.72; }
      else if (t < up) { rs.anim = 'land'; rs.animT = red ? 0.5 : clamp01((t - up + 0.42) / 0.42); }
      hero();
      ctx.restore();
      return;
    }
    if (P.scene === 'line') hero();
  }
  /** The gear he will lose, on him while he runs, jumps and falls: the javelin across his back, then (over) the star on his cape. */
  function proGear(ctx, layer, rs, px, jav, star, club) {
    if (layer === 'back' ? !jav : !star && !club) return;
    if (layer === 'front' && rs.anim !== 'run' && rs.anim !== 'jump' && rs.anim !== 'land' && rs.anim !== 'guard' && rs.anim !== 'killed' && rs.anim !== 'knock' && rs.anim !== 'hurt') return;   // the other poses turn his back away
    const s = PRO_G; s.t = R.tDraw; s.px = px; s.reduced = true; s.worn = true;
    ctx.save();
    if (layer === 'back') { ctx.scale(-1, 1); drawCall('drawPrologueGear', ctx, 1, 0, -44, 94, 0.5, s); }
    else {
      if (club && rs.anim === 'killed') drawCall('drawPrologueGear', ctx, 0, 13, -46, 38, 0.5, s);   // that pose has no club of its own
      if (star) drawCall('drawPrologueGear', ctx, 2, 0, -37, 15, 0.5, s);
    }
    ctx.restore();
  }
  const PRO_G = {};
  function proTint(rs, a, s) {
    const L = R.prologue.look;
    rs.tint = null; rs.relic = null; rs.gear = !!a;
    if (L && (a || s)) { rs.tint = { attack: a ? L.ta : null, special: s ? L.ts : null }; rs.relic = { attack: a ? L.ra : null, special: s ? L.rs : null }; }
  }
  /** The picture of the fall, over the whole screen (CSS px). alpha < 1: a crossfade with the road under it. */
  function proDrawFall(ctx, alpha) {
    const P = R.prologue, W0 = S.cssW || 960, H0 = S.cssH || 540, C = PRO('scene.fall', EMPTY) || EMPTY, sec = num(C.sec, 2.6), red = !!S.reducedMotion;
    const t = P.scene === 'fall' ? P.t : sec, t01 = clamp01(t / sec), s = P.sf || (P.sf = {}), mn = Math.min(W0, H0);
    s.t = t; s.reduced = red; s.px = S.dpr; s.alpha = alpha;
    if (!(alpha > 0)) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (!drawCall('drawPrologueFall', ctx, 'back', W0, H0, t01, s)) {
      const g = ctx.createLinearGradient(0, 0, 0, H0);
      g.addColorStop(0, '#2E6FC4'); g.addColorStop(1, '#BFE6FF');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W0, H0);
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 16; i++) {
        const x = ((i * 0.618) % 1) * W0, L = H0 * (0.12 + 0.02 * (i % 5)), y = H0 - (((i * 0.37) + (red ? 0 : t * (0.9 + 0.1 * (i % 4)))) % 1) * (H0 + L);
        ctx.globalAlpha = alpha * 0.55; ctx.fillRect(x, y, 5 + (i % 3) * 3, L);
      }
    }
    ctx.restore();
    // the hero, tumbling about his middle
    const at = C.gearAt || [0.6, 1.1, 1.6], k = mn * 0.0052, rs = P.rf || (P.rf = {}), cx = W0 / 2, cy = H0 * 0.52;
    Object.assign(rs, { t: R.tDraw, flash: 0, facing: 1, onFoot: true, speed: 180, guard: false, step: 1, dashDir: 0, view: 'back', lean: 0, depth: 1, alt: 0, px: k * S.dpr, alpha: 1, rim: 0, runPhase: 0, anim: 'killed', animT: 0.3 });
    proTint(rs, t < num(at[0], 0.6), t < num(at[1], 1.1));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx + (red ? 0 : Math.sin(t * 2.1) * mn * 0.05), cy); ctx.scale(k, k);
    if (!red) ctx.rotate(-0.6 + t * 4.2);
    ctx.translate(0, 31);
    const jav = t < num(at[1], 1.1), star = t < num(at[2], 1.6);
    proGear(ctx, 'back', rs, k * S.dpr, jav, star);
    if (!drawCall('drawRunner', ctx, R.runnerId, 0, 0, rs)) { ctx.fillStyle = '#E0A040'; ctx.fillRect(-6, -62, 12, 56); }
    proGear(ctx, 'front', rs, k * S.dpr, jav, star, t < num(at[0], 0.6));
    ctx.restore();
    // three pieces of gear come loose and drift up out of the picture
    for (let i = 0; i < at.length; i++) {
      const u = (t - num(at[i], 0.6)) / 1.0;
      if (!(u > 0) || u >= 1) continue;
      const side = [-0.26, 0.26, 0.02][i] || 0, x = cx + side * mn * (0.4 + 0.9 * u), y = cy - (red ? 0.28 * H0 : (0.06 + 0.72 * u * u + 0.1 * u) * H0), size = mn * 0.2;
      ctx.save();
      ctx.globalAlpha = alpha;
      const gs = P.sg || (P.sg = {});
      gs.t = R.tDraw; gs.px = S.dpr; gs.reduced = red;
      if (!drawCall('drawPrologueGear', ctx, i, x, y, size, u, gs)) {
        ctx.fillStyle = '#FFC83D'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, size * 0.22, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    drawCall('drawPrologueFall', ctx, 'front', W0, H0, t01, s);
    ctx.restore();
  }
  /** Over everything on the canvas: the crossfades into and out of the fall, and the last fade. */
  function proDrawOver(ctx) {
    const P = R.prologue, X = 0.3, os = num(ccfg('overscan', 16), 16);
    if (P.scene === 'fall') proDrawFall(ctx, clamp01(P.t / X));
    else if (P.scene === 'land' && P.t < X) proDrawFall(ctx, 1 - P.t / X);
    else if (P.scene === 'line' && P.endT >= 0) {
      ctx.save(); ctx.globalAlpha = clamp01(P.endT / Math.max(0.05, num(PRO('scene.fadeSec', 0.25), 0.25))); ctx.fillStyle = '#FFF7E6';
      ctx.fillRect(-os, -os, (S.cssW || 960) + 2 * os, (S.cssH || 540) + 2 * os); ctx.restore();
    }
  }

  /* ---- what the UI and the tests read */
  /** HudState.prologue and getState().prologue: null when no prologue runs. */
  function prologueHud() {
    const P = R && !R.ended ? R.prologue : null;
    if (!P) return null;
    const d = proDots(), m = P.mv;
    return {
      from: P.from, beat: P.beat, i: P.i, dots: d.n, dot: d.d,
      card: P.card ? Object.assign({}, P.card, { tick: P.passT > 0 }) : null,
      hint: P.hint ? Object.assign({}, P.hint) : null,
      locks: { attack: proLocked('attack'), special: proLocked('special'), ability: proLocked('ability') },
      hold: P.hold, move: m ? { id: m.id, c: m.c, n: P.k } : null, fails: P.fails, idle: P.idle,
      scene: P.scene, t: P.t, sec: P.sec,
    };
  }
  /** __GAME_DEBUG.prologue(beat?): a jump back starts again from the first beat. */
  function prologueJump(beat) {
    const L = PRO('beats', EMPTY_LIST) || EMPTY_LIST, i = beat == null ? -1 : L.findIndex((q) => q.id === beat);
    if (beat != null && i < 0) { dbgWarn('prologue: unknown beat ' + beat); return prologueHud(); }
    if (!R || R.ended || !R.prologue) { if (!startPrologue({ from: 'settings' })) return null; }
    if (beat == null) return prologueHud();
    if (R.modal) dbgClearModal();
    if (i <= R.prologue.i && !(i === 0 && R.prologue.t === 0)) { if (!startPrologue({ from: R.prologue.from, seed: R.seed })) return null; }
    const zi = L.findIndex((q) => q.id === 'zeus');
    if (i > zi && !R.boss && !R.prologue.switched) {
      enterBeat(zi);
      for (let n = 0; n < 900 && R && R.prologue && !duelFight(); n++) step(STEP);
    }
    if (i !== R.prologue.i) enterBeat(i);
    syncWorld(0);
    return prologueHud();
  }
  function prologueAnswer(kind) {
    if (!R || R.ended || !R.prologue) return false;
    const r = R.runner, side = r.y > 405 ? -1 : 1;   // away from the nearer edge
    if (kind === 'dash') return !!screenDash(side, 0);
    if (kind === 'jump') return !!jump();
    if (kind === 'attack') { const ok = buttonDown('attack'); buttonUp('attack'); return !!ok; }
    if (kind === 'aside') {
      const n = bossTgsAt(r.x, r.y, num(r.radius, 16) + 8, true), y = n && n.tg.width ? n.tg.y + side * (n.tg.width / 2 + num(r.radius, 16) + 16) : r.y + side * 70;
      const p = CAM().project(r.x, y, 0, {});
      let ox = 0, oy = 0;
      try { const rc = S.canvas && S.canvas.getBoundingClientRect(); if (rc) { ox = rc.left; oy = rc.top; } } catch (err) { /* headless */ }
      return !!setTapMove(p.sx + ox, p.sy + oy);
    }
    dbgWarn('prologueAnswer: dash, jump, aside or attack');
    return false;
  }

  /* ================================================================== the simulation step */
  function syncWorld(sdt) {
    W.t = R.t; W.dt = sdt; W.time = R.t;
    W.distance = R.distance; W.leg = R.leg; W.level = R.level; W.charLevel = R.level;
    W.scrollSpeed = R.scroll; W.roadScroll = R.scroll; W.roadSpeed = roadSpeedNow();
    W.inHandoff = busySeq() || !!(R.modal && R.modal.type === 'handoff');
    W.handoff = W.inHandoff;
    W.frozen = !!R.modal;
    W.boss = R.boss && !R.boss.defeated ? R.boss : null;
    W.chain = R.chain; W.metRunners = R.met; W.met = R.met;
    W.coins = R.coins; W.kills = R.kills; W.stage = R.stage; W.turnings = R.turnings;
    W.view = V();
    if (!W.difficulty || R.stepId % 30 === 0) {
      try { W.difficulty = G.DATA.difficulty ? G.DATA.difficulty(diffDist(), R.leg, R.worldId) : { hp: H(dkmNow()), damage: Dm(dkmNow()), speed: 1, budget: 1 }; } catch (err) { W.difficulty = { hp: 1, damage: 1, speed: 1, budget: 1 }; }
    }
  }
  /** Runs one subsystem of the step; an error is logged and the rest of the step still runs (never switched off). */
  function sub(key, fn, a) {
    try { fn(a); } catch (err) { warn('step.' + key, err); }
  }
  function step(dt) {
    R.stepId++;
    // PLAYTEST1 §4.2: the render interpolates from the state at the start of this step (scroll, clock, run phase)
    R.scrollXPrev = R.scrollX; R.tPrev = R.t; R.cutPrev = R.cutClock;
    { const r0 = R.runner; r0.phasePrev = num(r0.runPhase, 0); }
    const m = R.modal;
    if (m) {
      m.t += dt;
      if (m.autoT != null) {
        m.autoT -= dt;
        if (m.autoT <= 0) {
          m.autoT = null;
          if (m.type === 'levelup') { const ch = R.choices || []; applyChoice(ch.length ? ch[autoPickIndex(ch)] : null); }
          else if (m.type === 'handoff' || m.type === 'boss_intro' || m.type === 'heart') resume();
          if (R && R.autopilot && (m.type === 'levelup' || m.type === 'handoff')) emit({ type: 'auto_card', card: m.type });   // BOSSES2 PC
        }
      }
      if (m.type === 'handoff' || m.type === 'boss_intro') { sub('effects', updateEffects, dt * 0.5); }
      return;
    }
    if (R.hitstop > 0) { R.hitstop -= dt; sub('effects', updateEffects, dt); return; }
    // TUTORIAL D.3: a hold (the world stands still and waits for the answer) and the scene (strike, fall, landing)
    if (R.prologue) {
      if (R.prologue.hold) { stepHold(dt); return; }
      if (R.prologue.scene) { stepScene(dt); return; }
    }
    if (R.cut) { stepCut(dt); return; }   // BOSSES2 PA: a duel scene: the fight and its clocks stand still
    // PLAYTEST1 §5.1: the ultimate sequence runs on unslowed step time (deterministic at any setSpeed)
    if (R.ultSeq) sub('ultSeq', updateUltSeq, dt);
    const tr = R.turning, dth = R.death;
    let slow = 1;
    if (tr && tr.T < 1) slow = num(dget('HANDOFF.slowmo', 0.3), 0.3);
    else if (R.levelEase >= 0) slow = 0.3;
    if (R.slowT > 0) slow *= clamp(num(R.slowMult, 1), 0.05, 1);   // RESTYLE §5 slow-mo rows (ULT cast, death, finisher)
    if (R.ultSeq) slow *= ultSlowMult();
    if (R.prologue) slow *= R.prologue.slow;
    const sdt = dt * slow;
    R.t += sdt;
    R.timeSec += dt;
    let sc = scrollSpeedNow();
    if (tr && tr.T < 1) sc *= num(dget('HANDOFF.slowmo', 0.3), 0.3);
    if (dth) sc *= deathScroll(dth);
    R.scroll = sc;
    R.scrollX += sc * sdt;
    // §4.1: the run cycle's continuous phase (art draws frame floor(runPhase x 16) plus continuous body offsets)
    { const r0 = R.runner; r0.runPhase = (num(r0.runPhase, 0) + strideHz(sc) * sdt) % 1; }
    if (!tr && !dth) advanceDistance(roadSpeedNow() * sdt);
    syncWorld(sdt);
    sub('duelCam', updateDuelCam, dt);
    sub('footsteps', runnerFootsteps, sdt);
    if (R.biomeBlendT < 99) R.biomeBlendT += dt;
    sub('banners', updateBanners, dt);
    if (dth) {
      // PLAYTEST3 C1.1: input off, nothing hurts anyone, shots and warnings stand still; on the road the horde keeps moving
      sub('death', updateDeath, dt);
      if (!R || R.ended) return;
      sub('runner', updateRunner, sdt);
      sub('syncShades', syncShades, sdt);
      sub('playerprojectiles', updatePlayerProjectiles, sdt);
      sub('allies', updateAllies, sdt);
      if (dth.kind === 'road') sub('enemies', updateEnemies, sdt);
      sub('boom', updateBoom, dt);
      sub('effects', updateEffects, dt);
      sub('numbers', updateNumbers, dt);
      return;
    }
    if (tr) {
      sub('turning', updateTurning, dt);
      if (!R || R.ended) return;
      sub('runner', updateRunner, sdt);
      sub('syncShades', syncShades, sdt);
      sub('playerprojectiles', updatePlayerProjectiles, sdt);
      sub('allies', updateAllies, sdt);
      sub('enemies', updateEnemies, sdt);
      sub('pickups', updatePickups, dt);
      sub('effects', updateEffects, dt);
      sub('numbers', updateNumbers, dt);
      return;
    }
    if (R.boom || R.rise || R.flung.length) sub('boom', updateBoom, dt);
    if (R.arrive) sub('arrival', updateArrival, dt);
    sub('buffs', updateBuffs, sdt);
    sub('jump', updateJump, sdt);
    sub('runner', updateRunner, sdt);
    sub('aim', updateAim, sdt);
    if (!R.prologue) {
      sub('leg', updateLeg, sdt);
      sub('streak', updateStreak, sdt);
      sub('surge', updateSurge, sdt);
      sub('best', checkBest, sdt);
      sub('heartRunner', updateHeartRunner, sdt);
      if (marchOn()) { sub('march', updateMarch, sdt); sub('rows', updateRows, sdt); sub('rivalAhead', updateRivalAhead, sdt); }   // ROAD
      if (R.stage === 'road' || R.stage === 'boss') sub('director', updateDirector, sdt);
    }
    sub('incoming', updateIncoming, sdt);
    if (!R.prologue) sub('events', updateEvents, sdt);
    sub('weapons', updateWeapons, sdt);
    sub('shades', updateShades, sdt);
    sub('ability', updateAbility, sdt);
    sub('playerprojectiles', updatePlayerProjectiles, sdt);
    sub('allies', updateAllies, sdt);
    sub('boss', updateBoss, sdt);
    if (R.turning || R.cut) return;
    sub('duel', updateDuel, sdt);
    sub('enemies', updateEnemies, sdt);
    sub('enemyshots', updateEnemyShots, sdt);
    sub('telegraphs', updateTelegraphs, sdt);
    sub('zones', updateZones, sdt);
    sub('rings', updateRings, sdt);
    sub('pickups', updatePickups, sdt);
    sub('regen', updateRegen, sdt);
    sub('delayed', updateDelayed, sdt);
    sub('effects', updateEffects, sdt);
    sub('numbers', updateNumbers, dt);
    if (R.nameCard) { R.nameCard.t += dt; if (R.nameCard.t >= R.nameCard.life) R.nameCard = null; }
    // instance records of boss attacks (35% cap) are forgotten after 3 s
    if (R.stepId % 60 === 0) for (const k in R.instances) if (R.t - R.instances[k].t > 3) delete R.instances[k];
    // low HP heartbeat (DESIGN §14.6)
    const r = R.runner;
    if (r.hp > 0 && r.hp < r.maxHp * num(dget('JUICE.lowHp.frac', 0.3), 0.3)) {
      R.heartbeatT -= dt;
      if (R.heartbeatT <= 0) { R.heartbeatT = num(dget('JUICE.lowHp.heartbeatSec', 0.8), 0.8); sfx('heartbeat'); }
    } else R.heartbeatT = 0;
    if (R.stepId % 60 === 0) musicState();
    sub('healthLog', updateHealthLog, sdt);
    sub('checkDeath', checkDeath);
    if (R && R.prologue && !R.ended) { sub('prologue', updatePrologue, dt); return; }
    if (R && !R.ended) sub('offers', updateOffers, dt);
  }
  /** How fast the road runs under a death: it stops with the fall and starts again with the boom or the new runner. */
  function deathScroll(d) {
    if (d.phase === 'rise') return clamp01((d.t - num(dget('BOOM.atSec', 0.8), 0.8)) / 0.3);
    if (d.phase === 'takeover') return clamp01(d.t / 0.8);
    return d.phase === 'fall' || d.phase === 'kill' ? clamp01(1 - d.t / 0.4) : 0;
  }
  function updateBanners(dt) {
    for (let i = 0; i < R.banners.length; i++) { const b = R.banners[i]; b.t += dt; if (b.t >= b.life) b.dead = true; }
    compact(R.banners, b => !b.dead);
  }

  /* ================================================================== HUD state (CONTRACT HudState, polled by the UI) */
  function deathSec(d) { return Math.max(0.1, d.phase === 'rise' ? num(dget('BOOM.riseSec', 1.4), 1.4) : d.phase === 'takeover' ? num(dget('TAKEOVER.sec', 1.2), 1.2) : d.K && (d.phase === 'kill' || d.phase === 'defeat') ? d.K.dur : num(dget('HEARTS.deathHoldSec', 0.9), 0.9)); }
  function getHud() {
    if (!R) return null;
    const r = R.runner;
    const a = R.ability;
    const b = R.boss && !R.boss.dead ? R.boss : null;
    const B = b ? bossDef(b.id) : null;
    const bn = R.biome ? R.biome.name || R.biome.id : '';
    let legProgress = R.stage === 'road' ? clamp01(R.legRoad / Math.max(1, R.legLen)) : 1;
    const pb = R.plannedBoss ? bossDef(R.plannedBoss) : null;
    return {
      runner: { id: R.runnerId, name: r.name }, hp: Math.max(0, r.hp), maxHp: r.maxHp, level: R.level, xp: R.xp, xpNext: xpToNext(R.level),
      // ONE MORE RUN: the streak and its clock, the way to the best mark (null: none on this road)
      streak: { n: R.streak.n, tier: R.streak.tier, more: R.streak.more, name: rankName(), t01: clamp01(R.streak.left / Math.max(0.1, num(SK('windowSec', 2.5), 2.5))), best: R.streak.best, frozen: bossOnly() },
      best: bestShown() && !R.prologue ? { m: R.bestMark.m, left: Math.max(0, R.bestMark.m - roadPos()), past: Math.max(0, roadPos() - R.bestMark.m), passed: R.bestMark.passed, duel: R.stage === 'boss' } : null,
      coins: Math.max(0, Math.floor(R.coins) - (R.boss && !R.boss.defeated ? num(R.boss.heldCoins, 0) : 0)), distance: R.distance, leg: R.leg, legProgress, biomeName: bn, biomeId: R.biome ? R.biome.id : null, timeSec: R.timeSec,
      weapons: R.weapons.map(w => ({ id: w.evolved && w.evoId ? w.evoId : w.id, base: w.id, level: w.level, evolved: !!w.evolved, slot: w.slot })),
      blessings: Object.keys(R.blessings).filter(k => R.blessings[k] > 0).map(k => ({ id: k, level: R.blessings[k] })),
      ability: a ? { id: a.id, name: a.name, charge: clamp01(a.charge), ready: a.charge >= 1 && !busySeq() && !R.modal, active: !!a.active } : null,
      scene: sceneHud(),   // BOSSES2 PA: null, or the scene that is playing (pause: it can be paused)
      skip: canSkipNow(),   // the SKIP pill is on
      boss: b ? { id: b.id, runnerId: b.runnerId, name: b.name, mount: B ? B.mountName : '', title: b.name,
        mounted: !!b.mounted && !b.defeated && !(R.cut && R.cut.kind === 'mount'), phases: (bossPhaseList(b) || EMPTY_LIST).length, form: b.final ? 'lord' : b.mounted ? 'mount' : 'foot', hp: Math.max(0, b.hp), maxHp: b.maxHp, phase: b.phase, airborne: bossAirborne(b), enraged: !!b.enraged,
        // DUEL §3.11 poise bar
        duel: !!(R.duel && R.duel.on), poise01: b.poiseMax > 0 ? clamp01(num(b.poise, 0) / b.poiseMax) : 0, broken: num(b.broken, 0) > 0, opening: num(b.opening, 0) > 0, pos: num(b.pos, R.leg), escal: b.escal || null, final: !!b.final } : null,
      duel: duelHud(),
      autopilot: !!R.autopilot, paused: !!R.modal || R.ended, rerolls: R.rerolls, revives: R.revives, kills: R.kills, turnings: R.turnings,
      chain: R.chain.slice(), chainMult: Math.round(chainMult() * 100) / 100, momentum: Math.round((G.DATA.momentum ? G.DATA.momentum(R.turnings) : 0) * 100),
      // PLAYTEST3 D: hearts, the world and its plan, the sequences
      hearts: R.hearts, heartsMax: R.heartsMax, heartsLost: R.heartsLost, worldId: R.worldId, worldName: worldRow().name || '', stages: stagesN(), plan: planHud(), finalBoss: R.plan ? R.plan[R.plan.length - 1] || null : null,
      death: R.death ? { kind: R.death.kind, phase: R.death.phase, t01: clamp01(R.death.t / deathSec(R.death)) } : null, victory: R.victory ? { t01: clamp01(R.victory.t / VC('sec', 5.2)) } : null,
      plannedBoss: R.plannedBoss, plannedBossName: pb ? pb.name : null, warned: !!R.warned, stage: R.stage, inHandoff: busySeq() || !!(R.modal && R.modal.type === 'handoff'),
      shades: (R.turning && R.turning.joined && !R.turning.flew && !R.turning.final ? R.shades.filter(s2 => s2.runnerId !== R.turning.freed) : R.shades).map(s2 => s2.runnerId), lowHp: !R.prologue && r.hp < r.maxHp * num(dget('HEALTH.lowFrac', 0.3), 0.3), surge: R.dir.surgeLeft > 0, ended: !!R.ended,
      // RESTYLE §6.6
      buttons: buttonsHud(), runLabel: 'STAGE ' + R.leg, autoFire: !!S.autoFire,
      // PLAYTEST2: the health bar's timers (1 to 0 in 0.6 s), the jump, the tap target
      healT: clamp01(num(R.healT, 0)), hurtT: clamp01(num(R.hurtT, 0)), healed: healedOut(),
      jump: R.jump ? { on: !!R.jump.on, z01: clamp01(R.jump.z / Math.max(1, JC('height', 58))), ready: jumpReady() && !R.modal && !busySeq() } : { on: false, z01: 0, ready: false },
      tapMove: R.tapMove ? { x: R.tapMove.x, y: R.tapMove.y } : null,
      // ECONOMY §1.4, §6.2: this run's Fate Threads and the live runner's training
      fate: Math.max(0, Math.floor(num(R.fate, 0))), train: Object.assign({}, trainOf(R.runnerId)), tally: tallyOut(), forms: R.forms.slice(), losses: lossesOut(), finalHpLeft: R.death && R.death.final ? num(R.finalHpLeft, 1) : null,
      // PLAYTEST1 §7.2
      ultSeq: R.ultSeq ? { t01: clamp01(R.ultSeq.t / R.ultSeq.T), k: R.ultSeq.k } : null, aiming: !!(R.aim && R.aim.on),
      // BOSSES2 PB, B7.7: the enemies in the sky that are in sight ahead
      flyers: flyersAhead(),
      stones: rowOnRoad() || !!(marchOn() && R.march.cloth && !R.march.cloth.over),   // ROAD: something to answer is in sight: no card about something else now
      // TUTORIAL D.3 (null in a normal run)
      prologue: prologueHud(),
    };
  }
  function flyersAhead() {
    let n = 0;
    for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e.flying && !e.prop && !e.isBoss && targetable(e) && !e.passed && e.x > R.runner.x && onScreen(e, 0)) n++; }
    return n;
  }
  /** BOSSES2 PB, B7.6: the ROAD or SKY badge of a button (layer null = no badge). */
  function badge(kind) {
    const n = R.prologue || R.modal || R.ended || R.runnerDead || busySeq() ? null : R[kind === 'attack' ? 'aimNext' : 'aimNextSp'];
    return n && n.layer ? { layer: n.layer, chosen: !!n.chosen, empty: !!n.empty, fixed: !!n.fixed } : { layer: null, chosen: false, empty: false, fixed: false };
  }
  /** Can SPECIAL be sent up now? It can choose, no fight is on, and a flyer is within its reach (js/ui.js then waits for the slide). */
  function specialSky() {
    const w = btnWeapon('special'), H = aimHelpers();
    return !!(w && H && !R.prologue && !duelBoss() && layerRule(w) !== 'ground' && aimRule('slide', EMPTY).noSlide.indexOf(w.id) < 0 && H.pickTarget(W, w, { layer: 'air', keep: null }));
  }
  /** HudState.buttons (RESTYLE §6.6): cd01 0 = ready, 1 = just fired. */
  function buttonsHud() {
    const B = buttonsDef() || EMPTY;
    const one = (name) => {
      const w = btnWeapon(name);
      const t = w ? Math.max(0, num(w.timer, 0)) : 0, c0 = w ? Math.max(0.001, num(w.cd0, t || 1)) : 1;
      const live = !!(R && !R.ended && !R.modal && !busySeq() && !R.runnerDead);
      return { id: w ? (w.evolved && w.evoId ? w.evoId : w.id) : (B[name] || null), ready: !!w && t <= 0 && live, cd01: w ? clamp01(t / c0) : 1, cdSec: Math.round(t * 100) / 100 };
    };
    const at = one('attack'), sp = one('special');
    const a = R.ability;
    const tl = trainOf(R.runnerId), ba = badge('attack'), bs = badge('special');
    return {
      attack: { id: at.id, ready: at.ready, cd01: at.cd01, held: !!(R.btn && R.btn.attack.held), trainLv: tl.atk, aiming: !!(R.aim && R.aim.on && R.aim.endT == null), layer: ba.layer, chosen: ba.chosen, empty: ba.empty },
      special: { id: sp.id, ready: sp.ready, cd01: sp.cd01, cdSec: sp.cdSec, trainLv: tl.spc, layer: bs.layer, chosen: bs.chosen, fixed: bs.fixed, sky: sp.ready && specialSky() },
      ultimate: { id: a ? a.id : null, charge: a ? clamp01(a.charge) : 0, ready: !!a && a.charge >= 1 && !busySeq() && !R.modal && !R.runnerDead, active: !!(a && a.active), trainLv: tl.ult },
    };
  }

  /* ================================================================== rendering (RESTYLE §1.5: third person through G.CAM) */
  function art(name) { const A = G.ART; return A && typeof A[name] === 'function' && !BROKEN['art.' + name] ? A[name] : null; }
  const IDLE_COUNT = { drawEnemy: 'enemy', drawBoss: 'boss', drawHeartRunner: 'heartRunner' };
  function drawCall(name, a, b, c, d, e, f, g) {
    // PLAYTEST1 §3: counters for enemy / boss / fox draws while no run plays (the pre-run screens must show none)
    if ((!R || R.ended) && IDLE_COUNT[name]) { const D0 = S.idleDraws || (S.idleDraws = { enemy: 0, boss: 0, heartRunner: 0 }); D0[IDLE_COUNT[name]]++; }
    const fn = art(name);
    if (!fn) return false;
    try { fn.call(G.ART, a, b, c, d, e, f, g); return true; } catch (err) {
      if (warn('art.' + name, err) >= 30) BROKEN['art.' + name] = true;
      return false;
    }
  }
  function artOf(name) { return art(name); }
  function ip(o, a, k) { const x = k === 'x'; const p = x ? o.px : k === 'y' ? o.py : o['p' + k]; const v = x ? o.x : o[k]; return p == null ? v : lerp(p, v, a); }
  function ccfg(k, d) { return dget('CAMERA.' + k, d); }
  const INK = '#1A1020';
  function skyCol() { const p = dget('CARTOON.palette.sky', null); return Array.isArray(p) && typeof p[0] === 'string' ? p[0] : '#5EC8FF'; }
  /**
   * The sky mapping (G.CAM.worldPoint) with a continuous blend over the 40 u just above roadTop: worldPoint jumps from
   * (lat roadTop, alt 0) at y = roadTop to (lat ~490, alt ~190) at y = roadTop - 1, which would teleport a shot that
   * crosses the road edge. Inside the band lat/alt are blended linearly between the two ends. groundY wins as in cam.js.
   */
  const WPT = {};
  function wpt(x, y, groundY) {
    const c = CAM();
    const rt = num(V().roadTop, 300), band = 40;
    if (groundY == null && y < rt && y > rt - band) {
      c.worldPoint(x, rt - band, WPT);
      const u = (rt - y) / band;
      WPT.x = x; WPT.lat = lerp(rt, WPT.lat, u); WPT.alt = lerp(0, WPT.alt, u);
      return WPT;
    }
    return c.worldPoint(x, y, WPT, groundY == null ? undefined : groundY);
  }
  /** The bottom of the top HUD band (progress, boss and XP bars) in CSS px, read from the DOM at most twice a second. */
  function hudBand() {
    if (S.clock - num(S.hudBandAt, -9) >= 0.5) {
      S.hudBandAt = S.clock;
      let b = 0;
      try { const el = HAS_DOM && document.getElementById('hud-prog'); if (el) { const r = el.getBoundingClientRect(); if (r.height > 0 && r.width > 0) b = r.bottom; } } catch (err) { b = 0; }
      S.hudBand = b > 0 ? b : 0;
    }
    return num(S.hudBand, 0);
  }
  /** The boss's extra draw scale: CAMERA.bossBoost, lowered (to bossBoostMin at most) so the boss's head stays under
   *  the top HUD band; on a short landscape screen the full boost would put the rider behind the progress bar. */
  function bossKMul(it, e) {
    // DUEL §3.3: the boost blends toward CAMERA.duel's (smaller: the duel camera is closer) with R.duel.camBlend
    const bl = R && R.duel ? clamp01(num(R.duel.camBlend, 0)) : 0;
    const CD = ccfg('duel', null) || EMPTY;
    // fixer: landscape draws the duel boss small (it stands near the horizon); CAMERA.duel.bossBoostLandscape lets it
    // grow there, still lowered below the HUD band just after
    const land = !!(S.lay && !S.lay.portrait);
    const dB = land ? num(CD.bossBoostLandscape, num(CD.bossBoost, 1.45)) : num(CD.bossBoost, 1.45);
    const boost = lerp(num(ccfg('bossBoost', 2.3), 2.3), dB, bl);
    const bmin = lerp(num(ccfg('bossBoostMin', 1.3), 1.3), num(CD.bossBoostMin, 1.0), bl);
    let k = boost;
    const hb = hudBand();
    const hpx = num(e.size, 200) * bossTopFrac(e, land) * it.k;
    if (hb > 0 && hpx > 0) {
      const maxK = (it.sy - hb - num(ccfg('bossHudGapPx', 10), 10)) / hpx;
      k = clamp(Math.min(boost, maxK), Math.min(boost, bmin), boost);
    }
    // RIVALS: the rivals of the other worlds stand tall (horse-hair crest, crown, raised staff, a king on a stone): on a short phone they are drawn a little smaller, so that
    // their faces stay under the name plate in every pose. From 800 px of height on nothing changes
    if (!land && !e.final && (bossDef(e.id) || EMPTY).world) k *= shortPhone(0.86);
    // DUEL §3.2: a charge never grows the boss past maxBossKRatio × its hold-point scale
    if (bl > 0 && R && R.duel && R.duel.phase !== 'off' && !e.defeated) {
      const hk = bossHoldScale(e);
      const cap = num(dget('DUEL.maxBossKRatio', 1.3), 1.3) * hk;
      if (hk > 0 && it.k > cap) k *= cap / it.k;
    }
    return k;
  }
  /** v on a short phone (680 px and less), 1 from 800 px on. */
  function shortPhone(v) { return lerp(v, 1, clamp01((num(S.cssH, 844) - 680) / 120)); }
  /** How high he stands, as a share of his size. On a phone held sideways a final boss's own number for his phase (crown, helm, flames, on the
   *  sea-horses' backs), so that his face never stands behind the boss card; in the scene of the change it grows with his new look. */
  function bossTopFrac(e, land) {
    const f0 = num(ccfg('bossTopFrac', 0.62), 0.62), L = land && e.final ? (bossDef(e.id) || EMPTY).topFrac : null;
    if (!L) return f0;
    const i = clamp(num(e.phase, 0), 0, L.length - 1), u = R.cut && R.cut.kind !== 'catchup' ? clamp01(num(e.form01, 1)) : 1;
    return lerp(num(L[Math.max(0, i - 1)], f0), num(L[i], f0), u);
  }
  /** BOSSES2 A3: while he is caught up he keeps the one boost he has at the end of the catch-up. The boost of the open road (bossKMul) grows a far
   *  boss to nearly his size close by: he popped up as a giant instead of being a small runner far ahead who comes nearer. */
  const AHP = {};
  function aheadMul(e, y) { projW(R.runner.x + num(R.cut.K.to, 230), y, 0, AHP, e.groundY); return bossKMul(AHP, e); }
  const HKP = {};
  /** The boss's projected scale k at its duel hold point (same lane). */
  function bossHoldScale(e) {
    const r = R.runner;
    let hx = r.x + num(dget('DUEL.range', 150), 150);
    try { if (G.DATA.duelHoldX) hx = G.DATA.duelHoldX(r.x, V().w, e.id); } catch (err) { /* keep */ }
    projW(hx, e.y, 0, HKP, e.groundY);
    return num(HKP.k, 0);
  }
  /** world point (sim x, y, optional groundY) + extra altitude -> out {sx, sy, k, z, zr, vis, lat, alt} */
  function projW(x, y, extraAlt, out, groundY, ownAlt) {
    const wp = wpt(x, y, groundY);
    let alt = wp.alt;
    if (ownAlt != null && alt === 0) alt = ownAlt;
    alt += num(extraAlt, 0);
    const lat = wp.lat;
    CAM().project(wp.x, lat, alt, out);
    out.lat = lat; out.alt = alt; out.wx = wp.x;
    return out;
  }
  /**
   * BOSSES2 PB: projW for what flies (flyers, the shots at them, their marks, numbers and effects). A bird 250 to 390 u up was drawn behind the
   * stage panel on a short or wide screen, so a throw at it seemed to go into an empty sky. Over half the free height between the road and the
   * panel the lift is squeezed, the same for all of them, so that a shot still meets its bird. Only the drawing: the run knows nothing of it.
   */
  const SKY_GAP = 44;   // px kept free under the panel, for the target mark over the bird
  function projS(x, y, extraAlt, out, groundY, ownAlt) {
    projW(x, y, extraAlt, out, groundY, ownAlt);
    const up = out.alt * out.k;
    if (S.bossAir) {
      // the flying boss (Medea's Drakon) and all that goes at it: his feet no higher than leaves his head under the panel (upright, under his mount's
      // name too). On a wide screen he flies low over the road; before, only his tail showed under the panel.
      const L = Math.max(14, out.sy + up - hudBand() - (S.lay && S.lay.portrait ? 26 : 6) - num(ccfg('bossAirHead', 135), 135) * num(S.bossAirK, 1) * out.k), kn = 0.7 * L;
      if (up > kn) out.sy += up - kn - 0.3 * L * (1 - Math.exp((kn - up) / (0.3 * L)));
    } else if (out.alt > 80) {
      const hb = hudBand(); if (hb > 0) S.skyBand = hb;   // the panel may be hidden for a moment: the birds do not jump then
      const half = (out.sy + up - num(S.skyBand, 0) - SKY_GAP) / 2;
      if (half > 8 && up > half) out.sy += up - half * (2 - Math.exp(1 - up / half));
    }
    return out;
  }
  /** The place of a boss and of what belongs to him: projW, or projS while he flies. */
  function projB(x, y, extraAlt, out, groundY, ownAlt) { return (S.bossAir ? projS : projW)(x, y, extraAlt, out, groundY, ownAlt); }
  /* the render transform: dpr x Z about the zoom focus, plus the shake offset for everything but the backdrop */
  const XF = { a: 1, e: 0, f: 0, shx: 0, shy: 0, Z: 1, fx: 0, fy: 0 };
  function setXf(ctx, shaken) {
    if (shaken) ctx.setTransform(XF.a, 0, 0, XF.a, XF.e + XF.shx * XF.a, XF.f + XF.shy * XF.a);
    else ctx.setTransform(XF.a, 0, 0, XF.a, XF.e, XF.f);
  }
  /** Plain screen space (CSS px x dpr), no zoom, no shake: HUD-like overlays. */
  function setScreenXf(ctx) { ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); }
  /** A CSS-px point of the zoomed scene -> plain screen space. */
  function zx(x) { return XF.fx + (x - XF.fx) * XF.Z; }
  function zy(y) { return XF.fy + (y - XF.fy) * XF.Z; }
  const ZN = { Z: 1, fx: 0, fy: 0 };
  function render(alpha) {
    const ctx = S.ctx, cv = S.canvas;
    if (!ctx || !cv) return;
    const dpr = S.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    // never black (RESTYLE §1.5): the sky top colour behind everything, no VIEW clip, no letterbox. When the last
    // frame's backdrop drew (it covers the whole canvas plus overscan) this full-screen fill is skipped: on a phone it
    // is 1.3 M pixels of overdraw every frame
    if (!S.bgOk) {
      ctx.fillStyle = skyCol();
      ctx.fillRect(0, 0, cv.width, cv.height);
    }
    const W0 = S.cssW || 960, H0 = S.cssH || 540;
    const lay = S.lay;
    if (!lay || Math.abs(num(lay.W, 0) - W0) > 0.5 || Math.abs(num(lay.H, 0) - H0) > 0.5) { try { S.lay = CAM().layout(W0, H0); } catch (err) { warn('CAM.layout', err); } }
    const running = R && !R.ended;
    S.bossAir = running && R.boss && !R.boss.defeated && num(R.boss.alt, 0) > 4 ? R.boss : null;
    if (running) zoomNow(ZN); else { ZN.Z = 1; ZN.fx = W0 / 2; ZN.fy = H0 / 2; }
    const Z = Math.max(1, ZN.Z);
    XF.Z = Z; XF.fx = ZN.fx; XF.fy = ZN.fy;
    XF.a = dpr * Z; XF.e = dpr * (ZN.fx - ZN.fx * Z); XF.f = dpr * (ZN.fy - ZN.fy * Z);
    XF.shx = 0; XF.shy = 0;
    if (running && R.trauma > 0 && !(R.prologue && S.reducedMotion)) {
      const tr2 = R.trauma * R.trauma * num(dget('JUICE.shake.perTrauma', num(dget('JUICE.perTrauma', 14), 14)), 14) * shakeFactor();
      if (tr2 > 0.05) { const an = Math.random() * TAU; XF.shx = Math.cos(an) * tr2; XF.shy = Math.sin(an) * tr2; }
    }
    // DUEL §5: the sprite bucket is locked for the duel (zoom punches up to 1.25 never re-bucket)
    if (running && R.duel) {
      if (R.duel.on && !S.bucketLocked) lockBucket(true, Z);
      else if (!R.duel.on && S.bucketLocked) lockBucket(false);
      // fixer: the zoom changes every frame (punches, holds); art divides the px need by it so a zoom ≤ 1.25 never
      // re-buckets (the lock's time-limited move up would otherwise follow a long zoom hold)
      else if (S.bucketLocked && G.ART && typeof G.ART.lockBucket === 'function' && S.lockZ !== Z) { S.lockZ = Z; safe('ART.lockBucket', G.ART.lockBucket, G.ART, true, Z); }
    }
    if (!running) drawIdle(ctx);
    else drawRun(ctx, alpha);
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function weatherFor(biomeId) {
    const r = R.runner;
    const w = { storm: R.ultStorm ? Math.max(R.storm, 0.6) : R.storm, bridge: R.bridge, focusX: r.x, focusY: r.y, distance: R.distance, speed: R.scroll, leg: R.leg };
    if (R.biomeFrom && R.biomeBlendT < num(dget('ROAD.biomeCrossfadeSec', 3), 3)) { w.fromBiome = R.biomeFrom; w.blend = clamp01(R.biomeBlendT / num(dget('ROAD.biomeCrossfadeSec', 3), 3)); }
    void biomeId;
    return w;
  }
  function idleRunnerId() {
    if (S.idleRunner) return S.idleRunner;
    const RU = dget('RUNNERS', null);
    const first = dget('FIRST_RUNNER', null) || (G.DATA && G.DATA.FIRST_RUNNER) || 'alkaios';
    if (RU) { if (RU[first]) return first; const ks = Object.keys(RU); if (ks.length) return ks[0]; }
    return first;
  }
  /** Title / results backdrop through the camera (RESTYLE §1.5 "Idle and title screens"): stub runner, snap, steps 0-4. */
  function drawIdle(ctx) {
    const c = CAM();
    const t = S.idleT;
    const st = S.idleStub || (S.idleStub = { x: 288, y: 405 });
    st.x = num(dget('CHARIOT.startX', 0.3), 0.3) * 960; st.y = 405;
    try { c.snap(st); } catch (err) { /* camera optional */ }
    const fr = c.frame();
    const w = { storm: 0, bridge: 0, distance: S.idleScroll / 10, speed: 120, focusX: st.x, focusY: st.y, cam: fr };
    setXf(ctx, false);
    S.bgOk = !!drawCall('drawBackground', ctx, S.idleScroll, t, S.idlePick || S.idleBiome, w);
    if (!S.bgOk) fallbackBackground(ctx, S.idleScroll, fr);
    // PLAYTEST1 §2.1 / §3: no boss and no enemies behind any menu (drawIdleBoss stays, uncalled). The SELECTED runner
    // from behind, running on foot (DUEL §1.4), with the 16-frame run cycle (§4.1)
    warmIdleRunner();
    const p = c.project(st.x, st.y, 0, PJ);
    if (p.vis > 0) {
      const ge = c.groundEllipse(st.x, st.y, 22, GE);
      ctx.globalAlpha = num(ccfg('shadowAlpha', 0.28), 0.28); ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, Math.max(0.1, ge.rx), Math.max(0.1, ge.ry), 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(p.sx, p.sy); ctx.scale(p.k, p.k);
      const rs = S._irs || (S._irs = {});
      rs.t = t; rs.flash = 0; rs.facing = 1; rs.onFoot = true; rs.anim = 'run'; rs.animT = 0; rs.speed = 180;
      rs.view = 'back'; rs.lean = 0.15 * Math.sin(t * 0.7); rs.depth = 1; rs.alt = 0; rs.px = p.k * S.dpr; rs.alpha = 1;
      { const RA = dget('RUN_ANIM', EMPTY) || EMPTY, hz = Array.isArray(RA.strideHz) ? RA.strideHz : [2, 3.2];
        rs.runPhase = (t * clamp(num(RA.strideRef, 2.6) * 180 / num(RA.speedRef, 200), num(hz[0], 2), num(hz[1], 3.2))) % 1; }
      if (!drawCall('drawRunner', ctx, idleRunnerId(), 0, 0, rs)) { ctx.fillStyle = '#E0A040'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.fillRect(-6, -62, 12, 30); ctx.strokeRect(-6, -62, 12, 30); }
      ctx.restore();
    }
    drawCall('drawForeground', ctx, S.idleScroll, t, S.idlePick || S.idleBiome, w);
  }
  /** §4.1 pre-warm: the selected runner's run frames are queued on the title (one sprite per >= 8 ms in art). */
  function warmIdleRunner() {
    const id = idleRunnerId();
    if (!HAS_DOM || !G.ART || typeof G.ART.warmRunner !== 'function') return;
    const px = Math.round(num(S.lay && S.lay.kR, 1) * S.dpr * 4) / 4;
    const key = id + '@' + px;
    if (S.idleWarmKey === key) return;
    S.idleWarmKey = key;
    safe('ART.warmRunner', G.ART.warmRunner, G.ART, id, 'run', px * num(XF.Z, 1));
  }
  function idleBossId() {
    if (S.idleBoss) return S.idleBoss;
    const order = dget('BOSS_ORDER', null) || Object.keys(dget('BOSSES', {}) || {});
    const me = idleRunnerId();
    for (let i = 0; i < order.length; i++) if (order[i] !== me) return order[i];
    return null;
  }
  function drawIdleBoss(ctx, c, st, t) {
    const id = idleBossId();
    if (!id) return;
    const bx = st.x + 380, by = 338 + 22 * Math.sin(t * 0.45);   // left of the chariot, so it is never hidden behind it
    const p = c.project(bx, by, 0, PJ2);
    if (!(p.vis > 0)) return;
    const k = p.k * num(ccfg('bossBoost', 1.5), 1.5);
    const ge = c.groundEllipse(bx, by, 46, GE);
    ctx.globalAlpha = num(ccfg('shadowAlpha', 0.28), 0.28); ctx.fillStyle = INK;
    ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, Math.max(0.1, ge.rx * 1.5), Math.max(0.1, ge.ry * 1.5), 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    const s = S._ibs || (S._ibs = { uid: -7, seed: 7 });
    s.t = t; s.flash = 0; s.hp = 1; s.anim = 'run'; s.facing = -1; s.telegraph = 0; s.scale = 1; s.phase = 0; s.attack = null; s.attackT = 0;
    s.thrall = 1; s.mountGone = 0; s.airborne = 0; s.enraged = false; s.vx = 0; s.state = null; s.status = null;
    s.view = 'front'; s.lean = 0.2 * Math.cos(t * 0.45); s.depth = 1; s.alt = 0; s.px = k * S.dpr; s.alpha = 1;
    ctx.save();
    ctx.translate(p.sx, p.sy); ctx.scale(k, k);
    drawCall('drawBoss', ctx, id, 0, 0, s);
    ctx.restore();
  }
  /** Sky colour fill of W x H (with overscan), ground, and a projected road trapezoid. */
  function fallbackBackground(ctx, scrollX, fr) {
    const c = CAM();
    fr = fr || c.frame();
    const os = num(fr.overscan, 16), W0 = num(fr.W, S.cssW || 960), H0 = num(fr.H, S.cssH || 540);
    const hz = num(fr.horizonY, H0 * 0.4);
    ctx.fillStyle = skyCol(); ctx.fillRect(-os, -os, W0 + 2 * os, hz + os);
    ctx.fillStyle = dget('CARTOON.palette.grass', '#7ED957'); ctx.fillRect(-os, hz, W0 + 2 * os, H0 - hz + os);
    const ax = num(fr.anchorX, 288), rt = num(fr.roadTop, 300), rb = num(fr.roadBottom, 510);
    const xn = ax - 300, xf = ax + 2400;
    const a = c.project(xn, rt, 0, {}), b = c.project(xn, rb, 0, {}), d = c.project(xf, rb, 0, {}), e = c.project(xf, rt, 0, {});
    ctx.fillStyle = dget('CARTOON.palette.road', '#E9B872');
    ctx.beginPath(); ctx.moveTo(a.sx, Math.max(a.sy, H0 + os)); ctx.lineTo(b.sx, Math.max(b.sy, H0 + os)); ctx.lineTo(d.sx, d.sy); ctx.lineTo(e.sx, e.sy); ctx.closePath(); ctx.fill();
    // scrolling cross bands (the speed cue)
    ctx.fillStyle = dget('CARTOON.palette.roadDark', '#C98F4E');
    const off = num(scrollX, 0) % 160;
    for (let x = ax - 300 - off; x < ax + 1600; x += 160) {
      const p0 = c.project(x, rt, 0, PJ2), s0 = p0.sx, y0 = p0.sy; const p1 = c.project(x, rb, 0, PJ2); const s1 = p1.sx;
      const q0 = c.project(x + 80, rb, 0, PJ2), t1 = q0.sx, y1 = q0.sy; const q1 = c.project(x + 80, rt, 0, PJ2);
      ctx.beginPath(); ctx.moveTo(s0, y0); ctx.lineTo(s1, y0); ctx.lineTo(t1, y1); ctx.lineTo(q1.sx, y1); ctx.closePath(); ctx.fill();
    }
  }
  /* ANIM P3: what the enemies' art needs to know beside their words, all of it for drawing only (fields _g* on the enemy).
   * B1: a warning counts only while it is live (e.tele01, foes.js), and a blow has a true progress; B5: the legs go by the ground covered;
   * B7: a foe that only bumps into him raises its weapon just before and strikes as it touches; a hit makes it flinch 0.12 s, every 0.25 s at most */
  const G_BLOW = { spartos: 1, vrykolakas: 1 }, G_ATK = { atk: 1, throw: 1, dive: 1, shoot: 1 };
  function enemyMoves(e, s) {
    const t = num(R.tDraw, 0), dt = clamp(t - num(e._gT, t), 0, 0.1), r = R.runner; e._gT = t;
    if (e.tele01 != null) s.telegraph = num(e.tele01, 0);
    if (e.riseT == null && e.animDur > 0) s.animT = clamp01(e.animT / e.animDur);
    { const q = e.status, on = q && Math.abs(num(e.x, 0) - r.x) <= num(S.dotReach, 0); s.dot = on && q.burn && q.burn.sec > 0 ? 'burn' : on && q.poison && q.poison.sec > 0 ? 'poison' : null; }   // B10
    s.rec = G_ATK[e.animWas] && !G_ATK[e.anim] && e.animT < 0.2 ? 1 - e.animT / 0.2 : 0;
    s.gv = e.passed || R.turning ? null : Math.hypot(num(e.vx, 0) + num(R.scroll, 0), num(e.vy, 0));
    const h = e.lastHit; if (h && !h.dot && h.t !== e._gHl) { e._gHl = h.t; if (!(t - e._gH < 0.25)) e._gH = t; }
    s.hitAge = e._gH != null ? Math.max(0, t - e._gH) : null;
    e._gB = num(e._gB, 0) + (clamp(num(e.vy, 0) / 220, -1, 1) - num(e._gB, 0)) * Math.min(1, dt * 7); s.bank = e.flying || e.behaviour === 'bone_chariot' ? e._gB : 0;
    s.blow = 0;
    if (!G_BLOW[e.behaviour] || e.passed || e.charmed || e.noContact || e.riseT != null || s.stunned) { e._gR = null; return; }
    if (e._gR == null) {
      const dx = e.x - r.x, dy = e.y - r.y, d = Math.hypot(dx, dy) || 1, gap = d - num(e.radius, 14) - num(r.radius, 16), v = -((num(e.vx, 0) - num(r.vx, 0)) * dx + (num(e.vy, 0) - num(r.vy, 0)) * dy) / d;
      if (num(e.contactT, 0) <= 0.16 && !(t < num(e._gN, 0)) && (gap < 3 || (v > 20 && gap / v < 0.16))) { e._gR = t; e._gS = null; }
      else return;
    }
    if (e._gS == null && ((e.touchedRunnerT != null && e.touchedRunnerT >= e._gR - 0.03) || t - e._gR > 0.32)) e._gS = t;   // it touched him, or swings at the air
    if (e._gS == null) s.blow = clamp((t - e._gR) / 0.15, 0.05, 0.98) * 0.6;
    else { const u = (t - e._gS) / 0.12; if (u < 1) s.blow = 0.6 + 0.4 * u; else if (u < 2.6) s.rec = 1 - (u - 1) / 1.6; else { e._gR = null; e._gN = t + 0.15; } }
  }
  function enemyS(e) {
    const s = e._s || (e._s = { uid: e.uid, seed: e.uid, live: true });   // live: the running game (ANIM P3: art_world.js standIn)
    s.t = R.tDraw; s.flash = e.flashT > 0 ? clamp01(e.flashT / num(dget('JUICE.hitFlashSec', 0.06), 0.06)) : 0; s.hp = e.maxHp > 0 ? clamp01(e.hp / e.maxHp) : 1;
    s.anim = e.anim || (e.riseT != null ? 'rise' : e.pig ? 'pig' : null); s.animT = e.riseT != null ? e.riseT : e.animT;
    s.facing = e.facing; s.vx = e.vx; s.telegraph = num(e.telegraph, 0); s.scale = num(e.scale, 1);
    s.touched = !!e.touched; s.elite = !!e.elite; s.pig = !!e.pig; s.status = e.status; s.heads = e.heads; s.frame = e.frame;
    s.dive = !!e.diving; s.state = e.state; s.charmed = !!e.charmed; s.stunned = !!(e.status.stun || e.status.petrify);
    s.petrified = !!e.status.petrify; s.slowed = !!e.status.slow; s.poisoned = !!e.status.poison; s.burning = !!e.status.burn;
    s.pitch = e.pitch; s.used = e.used;
    if (!e.prop && R.runner) enemyMoves(e, s);   // ANIM P3
    // D4: core has projected and scaled; the art draws at (0, 0) with no own depth scale or altitude lift
    s.depth = 1; s.alt = 0; s.bodyY = undefined;
    return s;
  }
  /**
   * PLAYTEST1 §1.9: the drawn view of a non-boss enemy, with CAMERA.enemyView.holdSec hysteresis per enemy. 'front' while it is
   * at or ahead of the runner (x >= runner.x + frontFromDx), unless it has been moving away (vx > awayVx) for holdSec; 'back'
   * once passed or while retreating up the road. Replaces the old facing/vx test that flickered around hold points.
   */
  /** PLAYTEST1 §1.11 probes (cheap, every drawn frame): first seen time, and the per-frame counts the tests read. */
  const PT1F = { below: 0, nearPlane: 0, enemies: 0, frames: 0, framesBelow: 0, nearMax: 0 };
  function pt1Probe(e, it, W0, zMin) {
    if (e.firstSeenT == null && it.vis >= 0.5 && it.sx >= 0 && it.sx <= W0) e.firstSeenT = R.t;
    if (e.passed || e.heartRunner || e.charmed || e.pig || e.fleeing) return;   // not a threat (leaving, friendly, a pig)
    PT1F.enemies++;
    if (CHAR_IT && it.sy > CHAR_IT.sy + 20) PT1F.below++;
    if (it.zr < zMin) PT1F.nearPlane++;
  }
  function enemyView(e) {
    const EV = ccfg('enemyView', null) || EMPTY;
    const awayVx = num(EV.awayVx, 60), hold = num(EV.holdSec, 0.25), fd = num(EV.frontFromDx, -10);
    const t = R.t;
    if (e.passed) { e._view = 'back'; return 'back'; }
    if (num(e.vx, 0) > awayVx) { if (e._awayT == null) e._awayT = t; } else e._awayT = null;
    let v;
    if (e._awayT != null && t - e._awayT >= hold) v = 'back';
    else if (e.x >= R.runner.x + fd) v = 'front';
    else v = e._view || (num(e.facing, 1) < 0 || num(e.vx, 0) < -20 ? 'front' : 'back');
    if (v !== e._view) {
      // a change must hold for holdSec before it shows (no flicker at hold points)
      if (e._viewPend !== v) { e._viewPend = v; e._viewT = t; }
      if (e._view == null || t - num(e._viewT, t) >= hold) { e._view = v; e._viewPend = null; }
    } else e._viewPend = null;
    return e._view || v;
  }
  /** ANIM REPAIR (effects), drawing only: a flyer that turns round banks into it. The old picture narrows and tips, the new one opens out of it; 0.26 s. Reduced motion: at once. */
  function bankTurn(ctx, e, s) {
    const v = s.view, t = R.tDraw; if (e._bv == null || S.reducedMotion || t < num(e._bt, -9)) { e._bv = v; e._bt = -9; return; }
    if (v !== e._bv) { if (t - num(e._bt, -9) > 0.26) { e._bt = t; e._bo = e._bv; } e._bv = v; }
    const u = (t - num(e._bt, -9)) / 0.26; if (u < 0 || u >= 1) return; if (u < 0.5 && e._bo) s.view = e._bo;
    const c = Math.max(0.32, Math.abs(Math.cos(u * Math.PI))), d = (e.uid & 1) ? 1 : -1; ctx.rotate(d * 0.75 * Math.sin(u * Math.PI)); ctx.scale(c, 1 + 0.12 * (1 - c));
  }
  function groundYOf(e) {
    const VV = V();
    if (e.groundY != null) return e.groundY;
    if (!e.flying || e.y >= VV.roadTop) return e.y;
    const k = clamp01((e.y - VV.skyTop) / Math.max(1, VV.skyBottom - VV.skyTop));
    return VV.roadTop + 20 + k * (VV.roadBottom - VV.roadTop - 40);
  }
  /* ---- the DRAW list (RESTYLE §1.5 step 3): reused items, sorted by z descending */
  const K_ROAD = 14, K_BREATH = 15, K_WFX = 21;               // ROAD: stones, walls, banners (roadItems, drawRoadItem); ANIM F1: the Drakon's stream of fire (drakonFire)
  const K_MOUNT = 11, K_RIVAL = 12, K_MARK = 13;   // BOSSES2 PA: a mount without its rider (running in, or left behind); a rival on his own feet in a scene
  const K_CORPSE = 16;                             // ANIM B3: a foe that has just been killed falls down
  const K_PICKUP = 1, K_ENEMY = 2, K_BOSS = 3, K_CHARIOT = 4, K_ALLY = 5, K_PSHOT = 6, K_ESHOT = 7, K_FX = 8, K_LEAP = 9, K_SHADE = 10;
  const POOL = [], DRAW = [];
  let POOL_N = 0;
  function item(kind, ref) {
    let it = POOL[POOL_N];
    if (!it) { it = { z: 0, zr: 0, sx: 0, sy: 0, k: 1, vis: 1, kind: 0, ref: null, lat: 0, alt: 0, wx: 0, kMul: 1, sqx: 1, sqy: 1, alpha: 1, ang: 0, r: 0, ground: false, shadow: 0 }; POOL[POOL_N] = it; }
    POOL_N++;
    it.kind = kind; it.ref = ref; it.kMul = 1; it.sqx = 1; it.sqy = 1; it.alpha = 1; it.ang = 0; it.r = 0; it.ground = false; it.shadow = 0; it.noK = false;
    return it;
  }
  function byZ(p, q) { return q.z - p.z; }
  const PJ = {}, PJ2 = {}, GE = {};
  const REAR = [];          // rear / side threats this frame: [sx, sy, angle] triples
  let REAR_N = 0;
  function rearPush(sx, sy, ang) { REAR[REAR_N * 3] = sx; REAR[REAR_N * 3 + 1] = sy; REAR[REAR_N * 3 + 2] = ang; REAR_N++; }
  let CHAR_IT = null;
  const LEAP_SEC = 0.6;
  /** A figure's jump from (x0, lat0, alt0) to a spot on the road at (x1, y1): fills the draw item. */
  function leapItem(it, x0, lat0, alt0, x1, y1, u, h) {
    const x = lerp(x0, x1, smooth(u)), lat = lerp(lat0, y1, u), alt = lerp(alt0, 0, u) + h * Math.sin(Math.PI * u);
    CAM().project(x, lat, alt, it); it.lat = lat; it.alt = alt; it.wx = x; it.r = 14; it.shadow = 2; it.ang = u;
  }
  function cullOut(it, W0) { const m = num(ccfg('cullMarginPx', 220), 220); return it.vis <= 0 || it.sx < -m || it.sx > W0 + m; }
  /* ==== ANIM DRAKON PLACE BEGIN ==== where his picture stands, what is stuck to him, his shadow, his fire (ANIMATION.md D5, D6, F1). Drawing only, no rule reads it. */
  /* ANIM D5, drawing only: the Drakon flies over us and out at the TOP of the screen, and comes back from there, seen from behind. The flight itself, and when he
   * can be hit, is foes.js's and unchanged. Returns true while he is behind us (not drawn). */
  function drakonOn(b) { return b.id === 'medea' && b.mounted !== false && !(num(b.mountGone, 0) > 0) && !b.defeated && num(b.form01, 1) >= 1; }
  function drakonPass(b, it, x) {
    const k0 = it.k * it.kMul, t = num(b.flyT, 0), P = b._pass || (b._pass = { u: 0, rear: false, k: k0 });
    P.u = 0; P.rear = false;
    if (!b.fly || S.bossAir !== b) { if (S.bossAir === b) P.k = k0; return false; }
    if (!(t > 0)) return false;
    const rx = num(R.runner.x, 200), back = t >= 0.6;
    P.u = back ? 1 - smooth(clamp01((x - (rx - 20)) / 170)) : smooth(clamp01((rx + 90 - x) / 190)); P.rear = back;
    const k = lerp(Math.min(k0, P.k * 1.35), P.k * (back ? 1.2 : 1.35), P.u);
    it.kMul = k / Math.max(1e-4, it.k); it.sy = lerp(it.sy, -40, P.u); it.vis = 1;
    return P.u >= 1;
  }
  /* ANIM D6, drawing only: ONE RULE for whatever is stuck to him. BODY is where the picture of the flying Drakon stands in this frame and how big it is; a cloud,
   * a flame, a spark, a damage number, a star, the target mark, a shot that has reached him: each asks onBody() for its place and takes nothing else. So all
   * of it leaves by the top edge with him, grows with him, is gone while he is gone and comes back with him. Out of the air (or for another boss) BODY.b is null and everything stands
   * where projB puts it. */
  const BODY = { b: null, hidden: false, u: 0, sx: 0, sy: 0, k: 1, z: 0, zr: 0, lat: 405, alt: 0, nx: 0, ny: 0, nk: 1 };
  /** buildDraw, as soon as his own place is known. n = his place before the fly-over moved it (what has not reached him yet comes from there). */
  function bodySet(b, it, nx, ny, km, hidden) {
    const B = BODY; B.b = b; B.hidden = hidden; B.u = b._pass ? b._pass.u : 0; B.sy = it.sy; const P = b._pass, q = 1 / Math.max(1e-4, km); if (P && (!b.fly || !(P.q > 0))) P.q = q; B.k = it.k * it.kMul * (P ? Math.min(q, P.q) : q);   // in the same measure to him as when he hovers
     B.z = it.z; B.zr = it.zr; B.lat = it.lat; B.alt = it.alt; B.nx = nx; B.ny = ny; B.nk = it.k;
    if (!hidden) B.sx = it.sx;
  }
  /** The body of e, if e is him and he is in the air; else null. */
  function bodyOf(e) { return e && BODY.b === e ? BODY : null; }
  /** The one place: lat = u to his side (plus = to the right), up = u above his feet. Writes the same fields as projW; vis 0 while he is out of the picture. */
  function onBody(B, lat, up, out) {
    out.sx = B.sx + lat * num(S.lay && S.lay.latMul, 1.15) * B.k; out.sy = B.sy - up * B.k; out.k = B.k; out.z = B.z - 0.5; out.zr = B.zr; out.lat = B.lat + lat; out.alt = B.alt + up; out.vis = B.hidden ? 0 : 1;
    return out;
  }
  /** On its way to him (0 at the hand, 1 at his body): what flies at him is led over to where he is drawn. */
  function toBody(B, u, out) { out.sx += (B.sx - B.nx) * u; out.sy += (B.sy - B.ny) * u; out.k *= lerp(1, B.k / Math.max(1e-4, B.nk), u); return out; }
  /** How far a point of the world is on the way from the runner to him, 0..1. */
  function wayTo(b, x, lat, alt) {
    const r = R.runner, dx = b.x - r.x, dy = b.y - r.y, dz = num(b.alt, 0) + 10, all = Math.max(60, Math.sqrt(dx * dx + dy * dy + dz * dz)), ex = b.x - x, ey = b.y - lat, ez = num(b.alt, 0) + 56 - alt;
    return smooth(clamp01(1.25 - Math.sqrt(ex * ex + ey * ey + ez * ez) / all * 1.25));
  }
  /** Something is put down at (x, y), h over that point: is it on his body? Then it remembers where: {b, lat, up}. on: the caller knows it is. */
  function stuckTo(x, y, h, on) {
    const b = R.boss; if (!b || !drakonOn(b) || (on && on !== b)) return null;
    const w = wpt(x, y), lat = w.lat - b.y, up = w.alt + num(h, 0) - num(b.alt, 0), r = num(b.radius, 70);
    if (!on) { const dx = x - b.x, rx = x - R.runner.x, ry = w.lat - R.runner.y; if (!(num(b.alt, 0) > 4) || !(num(h, 0) + w.alt > 8) || up > r * 3.5 || dx * dx + lat * lat > r * r * 1.2 || rx * rx + ry * ry < 1600) return null; }
    return { b, lat, up };
  }
  /** A cloud that lies on him, or a shot on its way to him: after shotItem has put it where the rules have it. */
  const BSH = {};
  function bodyShot(it, p, a) {
    const te = BODY.b && p.air ? p.fe || (p.af && p.af.e) : null, B = te ? bodyOf(te) : null; if (!B) return;
    if (p.phase === 'zone') { onBody(B, 0, num(te.radius, 70) * 0.8, it); it.ang = 0; it.shadow = 0; return; }
    const q = shotPlace(p, a, BSH), dt = 0.05, w = wayTo(te, q.x, q.gy, q.alt), vx = num(p.vx, 0), vy = num(p.vy, 0); toBody(B, w, it); if (B.hidden && w > 0.96) it.vis = 0;
    if (B.u > 0 && vx * vx + vy * vy > 1) { const g = q.gy + vy * dt, h = q.alt + num(p.valt, 0) * dt, x = q.x + vx * dt; projB(x, g, h, PJ2, g); toBody(B, wayTo(te, x, g, h), PJ2); it.ang = Math.atan2(PJ2.sy - it.sy, PJ2.sx - it.sx); }
  }
  /** His shadow: a flat dragon on the road, as wide as his wings are open now. */
  const DRK_SH = {};
  function drakonShadow(ctx, c, latMul, a) {
    const b = R.boss, s = DRK_SH;
    if (!b || !drakonOn(b) || b.entering || num(b._s && b._s.form01, 1) < 1) return;
    const g = b._s && b._s.rigOut;
    s.view = 'back'; s.ground = true; s.depth = 1; s.alt = 0; s.alpha = BODY.b === b ? 1 - BODY.u : 1; s.t = 0.5; if (s.alpha < 0.02) return; s.span01 = g ? g.span01 : 0.7; s.h01 = clamp01(num(b.alt, 0) / 230) * (b === S.bossAir ? 1 : 0); s.rear = !!(b._pass && b._pass.rear);
    groundCall(ctx, c, latMul, ip(b, a, 'x'), ip(b, a, 'y'), s, 'drawEffect', 'drakon_shadow');
  }
  /** The fire he breathes: from the mouth the art just drew to the road points foes.js names (b.breath). */
  const BRO = { a: [0, 0, 1], b: [0, 0, 1], L: null, R: null }, BRL = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
  function drakonFire(ctx, it) {
    const b = it.ref, B = b.breath, m = b._s && b._s.mouthOut, fn = art('drawBreath');
    if (!B || !B.on || !m || !fn || R.death || R.cut) return;
    const k = it.k * it.kMul, o = BRO, lm = num(S.lay && S.lay.latMul, 1.15);
    o.mx = it.sx + m.x * k * it.sqx; o.my = it.sy + m.y * k * it.sqy; o.kM = num(m.k, 1) * k;
    for (let i = 0; i < 2; i++) { const q = B.foot[i], e = i ? o.b : o.a; projW(Math.max(q[0], R.runner.x - 120), q[1], 0, PJ2); if (!(PJ2.vis > 0)) return; e[0] = PJ2.sx; e[1] = PJ2.sy; e[2] = PJ2.k * lm; }
    o.vx = B.vy * (o.a[2] + o.b[2]) / 2; o.age = B.t; o.lead = B.lead; o.cut = B.cut; o.L = o.R = null; o.loose = B.loose; o.wild = B.wild;
    for (let i = 0; i < 2; i++) { const l = B.lim[i], q = BRL[i]; if (!l) continue; const n = Math.max(l[2], R.runner.x - 120); projW(Math.max(l[0], n + 20), l[1], 0, PJ2); if (!(PJ2.vis > 0)) continue; q[0] = PJ2.sx; q[1] = PJ2.sy; projW(n, l[3], 0, PJ2); if (!(PJ2.vis > 0)) continue; q[2] = PJ2.sx; q[3] = PJ2.sy; const dy = q[1] - q[3]; q[4] = clamp((q[0] - q[2]) / (dy || -1), -3, 3); if (B.cone01) q[0] = q[2] + clamp(q[4], -0.3, 0.3) * dy; if (i) o.R = q; else o.L = q; }
    if (b.fly === 'dive' && o.cut < 0) { const d = R.runner.x + 60 - (b.x - 60); if (d > 0) o.cut = d / 750; }   // over our heads he shuts his jaw: the last of it runs out past us
    o.t = R.tDraw; o.reduced = !!S.reducedMotion; o.px = S.dpr * XF.Z;
    try { fn.call(G.ART, ctx, o); } catch (err) { warn('art.drawBreath', err); }
  }
  /** What only his picture needs to know: how far he is over our heads, seen from behind or not, where the runner is, the fire on him, and the move that flies him (the duel code says 'recover' long before it is over). */
  function drakonState(s, b) {
    const P = b._pass; s.passU = P ? P.u : 0; s.rear = !!(P && P.rear); s.lookY = num(R.runner.y, 405) - num(b.y, 405); s.onFire = !!(b.status && b.status.burn && b.status.burn.sec > 0);
    if (b.fly) { s.attack = 'strafing_run'; s.attackT = clamp01(num(b.flyT, 0)); if (s.duelPose === 'recover') s.duelPose = 'idle'; }
  }
  /* ==== ANIM DRAKON PLACE END ==== */
  /** Builds DRAW from the run's things. */
  /** ANIM P3, B10 (drawing only): how far the tenth nearest burning or poisoned foe stands; flames and bubbles are shown up to there. */
  const DOTD = [];
  function dotReach() {
    DOTD.length = 0; const r = R.runner; if (!r || !W.enemies) return 0;
    for (const e of W.enemies) { const q = e && !e.prop && e.status; if (q && ((q.burn && q.burn.sec > 0) || (q.poison && q.poison.sec > 0))) DOTD.push(Math.abs(num(e.x, 0) - r.x)); }
    if (DOTD.length <= 10) return 1e6;
    DOTD.sort((p, q) => p - q); return DOTD[9];
  }
  function buildDraw(a) {
    S.dotReach = dotReach();
    POOL_N = 0; DRAW.length = 0; REAR_N = 0; CHAR_IT = null; BODY.b = null;
    PT1F.frames++; if (PT1F.below > 0) PT1F.framesBelow++; if (PT1F.nearPlane > PT1F.nearMax) PT1F.nearMax = PT1F.nearPlane;
    PT1F.below = 0; PT1F.nearPlane = 0; PT1F.enemies = 0;
    const c = CAM();
    const W0 = S.cssW || 960, H0 = S.cssH || 540;
    const vw = V().w;
    const fadeSec = Math.max(0.01, num(ccfg('spawnFadeSec', 0.35), 0.35));
    const zMin = num(S.lay && S.lay.zMin, 117);
    const tr = R.turning;
    // the chariot (vehicle + runner + Shades in one item)
    {
      const r = R.runner;
      const it = item(K_CHARIOT, r);
      projW(ip(r, a, 'x'), ip(r, a, 'y'), 0, it);
      it.r = 26;
      it.sqx = 1 + num(r.sqv, 0); it.sqy = 1 - num(r.sqv, 0);
      it.shadow = R.prologue ? proShadow() : 1;
      CHAR_IT = it;
      DRAW.push(it);
    }
    // PLAYTEST2 §1.3: each Shade is its own item, drawn exactly where the sim has it
    const vin = R.victory ? num(R.victory.in01, 0) : 0;
    if (vin > 0 && CHAR_IT) { CHAR_IT.kMul = 1 - 0.92 * vin; CHAR_IT.shadow = 0; }
    if (!(vin > 0.5)) for (let i = 0; i < R.shades.length; i++) {
      const sh = R.shades[i], sr = sh.runner;
      if (sh.join) {
        // PLAYTEST3 C1.6: the beaten boss's own figure leaps from the mount and slides into its Shade slot
        const j = sh.join, u = clamp01(j.t / j.sec), it = item(K_LEAP, sh), w = wpt(j.x, j.y);
        leapItem(it, w.x, w.lat, w.alt + j.alt, ip(sr, a, 'x'), ip(sr, a, 'y'), u, j.run ? 0 : 45);
        it.kMul = lerp(1, num(dget('SHADES.scale', 0.9), 0.9), u); it.vis *= lerp(1, num(dget('SHADES.alpha', 0.55), 0.55), smooth(u));
        DRAW.push(it);
        continue;
      }
      const it = item(K_SHADE, sh);
      const bob = num(dget('SHADES.bob', 2), 2) * (0.5 + 0.5 * Math.sin(R.tDraw * 3 + i * 2.1));
      projW(ip(sr, a, 'x'), ip(sr, a, 'y'), bob + roadHop(ip(sr, a, 'x'), ip(sr, a, 'y'), 14, R.scroll), it);   // roadHop: ROAD
      it.r = 20; it.shadow = 1; it.ang = i;
      it.k *= num(dget('SHADES.scale', 0.9), 0.9);
      sh.drawn = { sx: it.sx, sy: it.sy };
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
    // the best-distance arch
    if (bestOnRoad()) {
      const bx = bestX(), F = dget('BEST_MARK.farFade', EMPTY_LIST) || EMPTY_LIST, dm = (bx - R.runner.x) / 10;
      if (bx > -20 && dm < num(F[1], 240)) {
        const it = item(K_MARK, R.bestMark);
        projW(bx, 405, 0, it);
        if (dm > F[0]) it.vis *= clamp01(1 - (dm - F[0]) / Math.max(1, F[1] - F[0]));
        else it.vis *= clamp01((dm - 6) / 14);
        if (it.vis <= 0) POOL_N--; else DRAW.push(it);
      }
    }
    roadItems(a);   // ROAD: stones, walls, banners
    // pickups
    for (let i = 0; i < R.pickups.length; i++) {
      const p = R.pickups[i];
      if (p.dead) continue;
      const it = item(K_PICKUP, p);
      projW(ip(p, a, 'x'), ip(p, a, 'y'), 0, it);
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
    // enemies and the boss
    for (let i = 0; i < R.enemies.length; i++) {
      const e = R.enemies[i];
      if (e.dead && e !== R.boss) continue;
      let x = ip(e, a, 'x');
      let y = ip(e, a, 'y');
      // a ground enemy is never given sky altitude: the old side-view sky band (worldPoint) is for flyers only. A knock or
      // a bounce off the road's top edge can push a ground enemy's sim y above roadTop; clamp it to the road so alt = 0.
      if (!e.flying && e.groundY == null) y = clamp(y, num(V().roadTop, 300), num(V().roadBottom, 510));
      if (e.isBoss) {
        const pushSec = R.duel && R.duel.phase !== 'off' ? num(dget('DUEL.entranceSec', 0.8), 0.8) : 1;
        if (R.bossIntroB === e && R.bossIntroT < pushSec) {
          const u = clamp01(R.bossIntroT / pushSec);
          x += num(ccfg('bossIntroPush', 600), 600) * (1 - (1 - (1 - u) * (1 - u)));
        }
        // BOSSES2 PA: in the betrayal and after a win the rival is an item of his own; what is left here is his mount
        if (riderOff() && (e.mounted === false || num(e.mountGone, 0) >= 1)) continue;   // (gone: not even its shadow stays)
        const run = !e.final && num(e.mountGone, 0) > 0 && e.id !== 'medea' && bossDef(e.id) && bossDef(e.id).freed === 'flee' ? clamp01(e.mountGone) : 0; e._gr = run; if (run > 0) { x += 1500 * run * run; y = lerp(y, 405, run); }   // ANIM: the freed mount runs up the road to where it ends, by the camera's own rule
        const it = item(K_BOSS, e);
        projB(x, y, 0, it, e.groundY, typeof e.alt === 'number' && e.alt > 0 ? e.alt : null);
        it.kMul = R.cut && R.cut.kind === 'catchup' && !R.cut.reduced ? aheadMul(e, y) : bossKMul(it, e); if (S.bossAir) S.bossAirK = it.kMul;
        { const h = e._hi || (e._hi = {}); h.lat = it.lat; h.alt = it.alt; h.kMul = it.kMul; }   // ANIM: where he is drawn now, for what leaves his hand (handAt)
        it.r = num(e.radius, 40);
        it.sqx = 1 + num(e.sqv, 0); it.sqy = 1 - num(e.sqv, 0);
        it.shadow = it.alt > 4 ? 2 : 1;
        if (drakonOn(e)) { const nx = it.sx, ny = it.sy, km = it.kMul, out = drakonPass(e, it, x); if (S.bossAir === e) { it.shadow = 0; bodySet(e, it, nx, ny, km, out); } if (out) { POOL_N--; continue; } }   // ANIM D5: over our heads and back
        if (it.vis <= 0) { POOL_N--; continue; }
        if (R.death && R.death.k) it.alpha = 0.72;   // the mount waits behind, dimmed
        if (R.cut && R.cut.kind === 'catchup') it.alpha = clamp01(cutTime(R.cut, a) / 0.2);   // he comes into view far up the road
        DRAW.push(it);
        if (e.breath && e.breath.on) { const f = Object.assign(item(K_BREATH, e), { sx: it.sx, sy: it.sy, k: it.k, kMul: it.kMul, sqx: it.sqx, sqy: it.sqy, z: it.z - 1, zr: it.zr, vis: 1, r: it.r, lat: it.lat, alt: it.alt }); DRAW.push(f); }   // ANIM F1: just in front of him
        // BOSSES2 PA, A6: his mount comes down the road to him
        const cm = R.cut && R.cut.kind === 'mount' && !R.cut.reduced ? R.cut : null, ct = cm ? cutTime(cm, a) : 0;
        if (cm && ct >= cm.data.comeAt && ct < cm.data.sad) {
          const come = dget('MOUNTS.' + (bossDef(e.id) || EMPTY).mountId, EMPTY).come, m = item(K_MOUNT, e), air = come === 'air', u = clamp01((ct - cm.data.comeAt) / Math.max(0.1, cm.data.sad - cm.data.comeAt));
          const jar = come === 'rise';
          const side = y > 400 ? -1 : 1;   // it comes past his shoulder, where it is seen, and slips in under him at the end
          projW(x + (jar ? 30 : air ? mountGap(cm, ct) * 0.55 : mountGap(cm, ct)) + 6, y + side * (jar ? 96 : 104) * (1 - u * u * u * u), air ? 760 * (1 - u) * (1 - u) : 0, m);   // (ANIM: the Drakon drops out of the sky, from over the top edge)
          m.kMul = it.kMul; m.r = it.r; m.ang = jar ? u : 1; m.shadow = m.alt > 4 ? 2 : 1; m.alpha = 1;
          DRAW.push(m);
        }
        continue;
      }
      const it = item(K_ENEMY, e);
      let own = typeof e.alt === 'number' && e.alt > 0 ? e.alt : null;
      if (!e.flying && !e.prop) { const h = roadHop(x, y, e.radius, num((enemyDef(e.id) || EMPTY).speed, 160) - R.scroll); if (h > num(own, 0)) own = h; }   // ROAD
      projS(x, y, 0, it, e.groundY, own);
      // portrait phones: a pursuer in the rear band is drawn no bigger than rearKCap (1.2) x the runner's scale, so the
      // nearest ones do not fill the lower third under the buttons (it stays anchored at its ground point)
      if (!e.prop && S.lay && S.lay.portrait && it.zr < num(S.lay.back, 260)) {
        const cap = num(ccfg('rearKCap.portrait', 1.2), 1.2) * num(S.lay.kR, it.k);
        if (cap > 0 && it.k > cap) it.k = cap;
      }
      it.r = num(e.radius, 14);
      // PLAYTEST1 §1.1.2: a director spawn fades in over approach.fadeInSec (0.6 s) far up the road
      it.vis *= clamp01(num(e.age, 1) / (e.fadeSec > 0 ? e.fadeSec : fadeSec));
      it.sqx = 1 + num(e.sqv, 0); it.sqy = 1 - num(e.sqv, 0);
      it.shadow = it.alt > 4 ? 2 : 1;
      // a rear threat: faded because it is behind the near plane (not because it is far or newly spawned). PLAYTEST1 §1.1.4:
      // a passed foe is leaving, never a threat, so it gets no chevron (rear chevrons should not fire in normal play)
      if (e.passed || e.heartRunner || e.charmed || e.pig || e.fleeing) { /* no chevron: leaving, friendly or harmless */ }
      else if (it.zr < zMin && !e.prop) rearPush(it.sx, it.sy, -Math.PI / 2);
      else if ((it.sx < 0 || it.sx > W0) && !e.prop && it.z < 1400 && it.zr < num(S.lay && S.lay.back, 260)) rearPush(it.sx, clamp(it.sy, H0 * 0.3, H0 * 0.85), it.sx < 0 ? Math.PI : 0);
      if (!e.prop) pt1Probe(e, it, W0, zMin);
      if (cullOut(it, W0)) { POOL_N--; continue; }
      // the button cluster hides it: a chevron on the cluster's top edge (counts toward the limit), and the enemy itself
      // fades under the buttons so a crowd there never turns into a dark mass behind them
      if (S.occl && S.occl.length && !e.prop) {
        const ex = zx(it.sx), cy = zy(it.sy - it.r * it.k);
        for (let j = 0; j < S.occl.length; j++) {
          const o = S.occl[j];
          if (ex >= o.x && ex <= o.x + o.w && cy >= o.y && cy <= o.y + o.h) {
            if (!e.passed) rearPush(clamp(ex, o.x + 12, o.x + o.w - 12), o.y, -Math.PI / 2 - 1000);
            it.alpha = Math.min(it.alpha, num(ccfg('underButtonsAlpha', 0.3), 0.3));
            it.noK = true;   // faded under the buttons without the extra outline pass (the chevron marks it)
            break;
          }
        }
      }
      DRAW.push(it);
    }
    // allies and summons
    for (let i = 0; i < R.allies.length; i++) {
      const al = R.allies[i];
      if (al.dead) continue;
      const it = item(K_ALLY, al);
      projS(ip(al, a, 'x'), ip(al, a, 'y'), 0, it, al.groundY, typeof al.alt === 'number' && al.alt > 0 ? al.alt : null);
      it.r = num(al.radius, 12);
      it.shadow = al.flying || it.alt > 4 ? 2 : 1;
      if (al._fade != null) it.vis *= clamp01(al._fade / 0.3);
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
    // the player's shots (landed area weapons lie in the ground layer)
    const shotAlt = num(ccfg('shotAlt', 22), 22), lobPeak = num(ccfg('lobPeak', 60), 60), band = Math.max(1, num(ccfg('shotFadeBand', 100), 100));
    for (let i = 0; i < R.pshots.length; i++) {
      const p = R.pshots[i];
      if (p.dead || p.hidden || p.noDraw || ((p.phase === 'zone' || p.ground) && !p.air)) continue;   // BOSSES2 PB: what lies on the road is drawn with the ground
      const it = item(K_PSHOT, p);
      shotItem(it, p, a, shotAlt, lobPeak); bodyShot(it, p, a);   // ANIM D6
      if (p.kind === 'helios_serpents') { it.kind = K_WFX; it.wk = p.kind; it.wm = 2; }   // ANIM P2, ULTIMATES: a serpent whose body lies along its way
      it.vis *= clamp01((vw + 300 - p.x) / band);
      if (p._fade != null) it.vis *= clamp01(p._fade / num(dget('HANDOFF.fadeOutSec', 0.3), 0.3));
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
    for (let i = 0; i < R.eshots.length; i++) {
      const p = R.eshots[i];
      if (p.dead || p.hidden || p.noDraw || FLAT_SHOT[p.kind]) continue;
      const it = item(K_ESHOT, p);
      shotItem(it, p, a, shotAlt, lobPeak);
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
    pushSky();   // ANIM P2, ULTIMATES
    // point effects
    for (let i = 0; i < R.fx.length; i++) {
      const e = R.fx[i];
      if (flatFx(e) && !UP_FX[e.kind]) continue;   // ANIM P2, ULTIMATES: these have a flat part and a part that stands
      const it = item(K_FX, e);
      const fw = e.follow;
      (e.s.hostile || (fw && fw.isBoss) ? projB : projS)(e.x, e.y, fw && fw.flying && !fw.isBoss && num(fw.alt, 0) > 0 ? fw.alt + 8 : num(e.s.h, 0), it);
      const bd = e.on ? bodyOf(e.on.b) : null; if (bd) { if (bd.hidden) { POOL_N--; continue; } onBody(bd, e.on.lat, e.on.up, it); }   // ANIM D6
        // BOSSES2 PB: a status on a flyer rides on its body, not on its shadow
      if (it.vis <= 0) it.vis = 0.0001;   // an effect behind the near plane still plays (clamped to zMin)
      // fixer (verify6): the ultimate's rays and release flash sit just behind the runner, so the release and
      // follow-through poses stay readable instead of washed out under the glow
      if (e.kind === 'ult_burst' || e.kind === 'ult_release') it.z += 2;
      if (UP_FX[e.kind]) { it.kind = K_WFX; it.wk = e.kind; wfxZ(it, UP_FX[e.kind]); }   // ANIM P2, ULTIMATES
      DRAW.push(it);
    }
    // BOSSES2 PA: the betrayer beside the runner (A7), the beaten rival on his knee (A9)
    {
      const dk = R.death && R.death.k && (R.death.phase === 'kill' || R.death.phase === 'heart') ? R.death.k : null, tq = R.turning && R.turning.rival && !R.turning.joined ? R.turning.rival : null, q = dk || tq;
      if (q) {
        const it = item(K_RIVAL, q);
        projW(ip(q, a, 'x'), ip(q, a, 'y'), num(q.alt, 0), it);
        it.kMul = dk ? num(q.kMul, 1.2) : lerp(1.45, 1.05, smooth(clamp01(R.turning.T / 1.4)));
        it.r = 18; it.shadow = it.alt > 4 ? 2 : 1;
        // a narrow phone: all of the kneeling rival stays on the screen (the last blow's zoom takes some of its width away)
        if (tq && !dk) { const Z = Math.max(1, num(XF.Z, 1)), l = num(XF.fx, 0) * (1 - 1 / Z), hw = 46 * it.k * it.kMul + 4; it.sx = clamp(it.sx, l + hw, Math.max(l + hw, l + (S.cssW || 960) / Z - hw)); }
        if (it.vis > 0) DRAW.push(it); else POOL_N--;
      }
    }
    // PLAYTEST3 C1.3: the boss's rider jumps from the mount into the runner's place
    const dl = R.death && R.death.phase === 'takeover' ? R.death : null;
    if (dl && dl.leap && dl.t < LEAP_SEC) {
      const r = R.runner, L = dl.leap, w = wpt(L.x, L.y, L.groundY), it = item(K_LEAP, dl);
      leapItem(it, w.x, w.lat, w.alt + (L.run ? 0 : 70 * L.scale), ip(r, a, 'x'), ip(r, a, 'y'), clamp01(dl.t / LEAP_SEC), L.run ? 0 : 55);
      DRAW.push(it);
    }
    corpseItems(W0);   // ANIM B3
    for (let i = 0; i < R.flung.length; i++) {
      // the boom's foes, flying off
      const e = R.flung[i], it = item(K_ENEMY, e);
      projS(ip(e, a, 'x'), clamp(ip(e, a, 'y'), 300, 510), 0, it, null, Math.max(0.1, num(e.alt, 0)));
      it.r = num(e.radius, 14); it.vis *= clamp01(1 - e._ft / 0.55); it.kMul = 1;
      if (cullOut(it, W0)) { POOL_N--; continue; }
      DRAW.push(it);
    }
    // rear translucency: the runner and chariot are the clearest thing on screen. Anything drawn over them (an enemy or
    // an ally nearer the camera, between it and the chariot) whose drawn box overlaps the chariot's box draws at
    // occluderAlpha with its ink outline at full alpha, and the hero is drawn again on top at heroXrayAlpha.
    R._heroOcc = false;
    if (CHAR_IT) {
      const ck = CHAR_IT.k, cz = CHAR_IT.z;
      // the on-foot runner's drawn box (DUEL §1.4: sprite box ≤ 80 × 120 u)
      const cx0 = CHAR_IT.sx - 34 * ck, cx1 = CHAR_IT.sx + 34 * ck, cy0 = CHAR_IT.sy - 115 * ck, cy1 = CHAR_IT.sy + 6 * ck;
      const ra = Math.min(num(ccfg('rearAlpha', 0.55), 0.55), num(ccfg('occluderAlpha', 0.4), 0.4));
      for (let i = 0; i < DRAW.length; i++) {
        const it = DRAW[i];
        if (it.kind !== K_ENEMY && it.kind !== K_ALLY) continue;
        if (!(it.z < cz)) continue;   // nearer the camera than the chariot: drawn over it
        if (it.kind === K_ENEMY && it.ref && it.ref.prop) continue;
        // a pursuer's drawn height is about 4.4 radii (spartoi with spear and helmet), its width about 2.6
        const ek = it.k, hw = it.r * 1.3 * ek, ex0 = it.sx - hw, ex1 = it.sx + hw, ey0 = it.sy - it.r * 4.4 * ek, ey1 = it.sy;
        if (ex1 > cx0 && ex0 < cx1 && ey1 > cy0 && ey0 < cy1) { it.alpha = Math.min(it.alpha, ra); it.noK = false; R._heroOcc = true; }
      }
    }
    DRAW.sort(byZ);
    // DUEL tests: the draw order of the boss and the runner (lower = drawn first, so behind)
    let bi = -1, ci = -1;
    for (let i = 0; i < DRAW.length; i++) { const it = DRAW[i]; if (it.kind === K_BOSS && bi < 0) bi = i; else if (it.kind === K_CHARIOT && !it.shade && ci < 0) ci = i; }
    S.drawOrder = { boss: bi, runner: ci };
  }
  /* BOSSES2 PB, B2 rule 6: a player's shot never reads its height out of y. On the road it keeps to the road (gy) at hand height, sinking to
   * shotAlt, or on its low lob arc; in the sky (p.air) its place across the road and its height are its own (weapons.js airFlight). */
  const SPL = { x: 0, gy: 0, alt: 0 }, ROAD_ALT_MAX = 78;
  function roadShotAlt(p, age) {
    if (typeof p.alt === 'number') return p.alt;
    const sa = num(ccfg('shotAlt', 22), 22), T = num(p.fl, 0) > 0 ? p.fl : num(p._life0, 0);
    let h = p.alt0 > 0 && age < 0.25 ? lerp(p.alt0, sa, smooth(age / 0.25)) : sa;
    if ((p.arc || num(p.ay, 0) > 0) && T > 0) { const u = clamp01(age / T); h += Math.min(ROAD_ALT_MAX - sa, num(ccfg('lobPeak', 60), 60) * num(p.scale, 1)) * 4 * u * (1 - u); }
    return h > ROAD_ALT_MAX && !(R.jump && R.jump.on) ? ROAD_ALT_MAX : h;
  }
  function shotPlace(p, a, o) {
    o.x = ip(p, a, 'x');
    if (p.air) { o.gy = lerp(num(p._pgy, p.groundY), num(p.groundY, p.y), a); o.alt = lerp(num(p._palt, p.alt), num(p.alt, 0), a); }
    else { o.gy = clamp(num(p.groundY, ip(p, a, 'y')), 306, 504); o.alt = roadShotAlt(p, num(p.t, 0)); }
    return o;
  }
  /** World points [x, y across the road, height] as an item's own local units (rule 11): art never reads raw sim points. */
  function localPts(it, w, out) {
    const k = Math.max(1e-4, it.k * it.kMul);
    out.length = w.length;
    for (let i = 0; i < w.length; i++) {
      projS(w[i][0], w[i][1], num(w[i][2], 0), PJ2, w[i][1]);
      if (BODY.b && num(w[i][2], 0) > 8) toBody(BODY, wayTo(BODY.b, w[i][0], w[i][1], num(w[i][2], 0)), PJ2);   // ANIM D6: the points of a bolt or a stab near the flying Drakon stand where he is drawn
      const q = out[i] || (out[i] = [0, 0]);
      q[0] = (PJ2.sx - it.sx) / k; q[1] = (PJ2.sy - it.sy) / k;
    }
    return out;
  }
  /* ANIM P2, S6: the last places a shot really was (world points, newest first, at least 0.02 s of the run's time apart), for the ribbon behind it.
   * Projected anew every frame, so the ribbon stays in the air where the shot flew while the camera moves on. Drawing only. */
  const TR_N = 6, BHP = {};
  /* ANIM P2, S5: what overtakes the hero. It is shown from his side on, out of the dust (1) or out of the road before him (2), never at the camera; the rules keep its own x, y */
  const SIDE_RUN = { amazon_riders: 1, ghost_bull: 1, stolen_cattle: 1, cattle: 1, hind_of_ceryneia: 1, hind: 1, tidal_wave: 2, wave_sweep: 2 };
  function shotTrail(p, x, y, alt, pr) {
    const t = num(p.t, num(p._age, 0)), T = p._tr || (p._tr = { n: 0, at: -9, q: [], pr: 0 }), L = T.q;
    T.pr = pr === projS ? 1 : pr === projB ? 2 : 0;
    if (t < T.at) T.n = 0;   // the clock went back: a new flight
    if (T.n && t - T.at < 0.02) return;
    if (T.n && Math.abs(x - L[0][0]) > 160) T.n = 0;   // it was put somewhere else: no streak across the road
    const v = L.length < TR_N ? [0, 0, 0] : L.pop(); v[0] = x; v[1] = y; v[2] = alt; L.unshift(v); T.n = Math.min(TR_N, T.n + 1); T.at = t;
  }
  /** ... in the item's own units, from the shot itself backwards: s.trail = [[0, 0], [x, y], ...], s.trailN of them count. */
  function trailPts(it, p, s) {
    const T = p._tr, k = Math.max(1e-4, it.k * it.kMul), out = p._trl || (p._trl = [[0, 0]]), pr = T && T.pr === 1 ? projS : T && T.pr === 2 ? projB : projW;
    let n = 1;
    if (T) for (let i = 0; i < T.n; i++) {
      pr(T.q[i][0], T.q[i][1], T.q[i][2], PJ2, p.hostile && !T.g ? undefined : T.q[i][1]);
      const q = out[n] || (out[n] = [0, 0]); q[0] = (PJ2.sx - it.sx) / k; q[1] = (PJ2.sy - it.sy) / k;
      if (n > 1 || q[0] * q[0] + q[1] * q[1] > 1) n++;   // the newest one can be this very place
    }
    s.trail = out; s.trailN = n;
  }
  /* ANIM repair: a boss's shot leaves the hand that throws it. The rules keep their start beside him (its height is folded into y); only the picture starts where the art last drew
   * that hand (b._s.handOut, in the units of his drawing) and runs over into the true way long before the runner: near him it is always exactly where it hurts. w = the weapon hand, o = the other, m = between them. */
  const RKIT = (k) => (G.ART && G.ART.FXKIT && G.ART.FXKIT[k]) || EMPTY;   // RIVALS (X1): what the picture files of the worlds' own rivals add to these tables
  const HAND_SHOT = { arrow_stream: 'w', quick_shot: 'w', wand_bolts: 'w', whirling_labrys: 'w', dart_fan: 'o', pelta_throw: 'o', hex_bolts: 'm', hecate_orbs: 'm', star_shards: 'm', chaos_spirits: 'm', jar_wisps: 'w', ills_burst: 'w', skipping_note: 'm', robe_toss: 'o', black_blood: 'o', sown_teeth: 'w', kykeon_spill: 'o' }, HPT = { lat: 0, alt: 0 }; Object.assign(HAND_SHOT, RKIT('HAND_SHOT'));
  function handAt(b, which) {
    const h = b._s && b._s.handOut, P = b._hi; if (!h || !P || Math.abs(num(R.tDraw, 0) - h.t) > 0.25) return null;
    const x = which === 'w' ? h.wx : which === 'o' ? h.ox : (h.wx + h.ox) / 2, y = which === 'w' ? h.wy : which === 'o' ? h.oy : Math.min(h.wy, h.oy);
    HPT.lat = P.lat + x * P.kMul / Math.max(0.5, num(S.lay && S.lay.latMul, 1.15)); HPT.alt = P.alt + Math.max(0, -y) * P.kMul; return HPT;
  }
  function handShare(q, p, x, y) {   // 1 in the hand, 0 from six tenths of its way on and within 50 u of the runner
    const r = R.runner, D = Math.hypot(q.x0 - r.x, q.y0 - r.y), w = clamp01(1 - Math.hypot(x - q.x0, y - q.y0) / Math.max(70, 0.6 * D)); return smooth(w) * clamp01((Math.hypot(x - r.x, y - r.y) - 50 - num(p.radius, 5)) / 60);
  }
  /** it is at the shot's true place: moves it towards the hand; true when it did (its angle and trail are done too). */
  function fromHand(it, p, x, y, extra, pr) {
    const b = p.owner, held = num(p.harmlessT, 0) > 0 && !p.armed; let q = p._hand;
    if (!q) { if (!held && num(p.t, 0) > 0.1) return false; q = p._hand = { lat: 0, alt: 0, x0: x, y0: y, got: false, on: false }; }
    if (!q.on) { const H = handAt(b, HAND_SHOT[p.kind]), f = p.fan; if (H) { const K = b._hi.kMul; q.lat = H.lat - it.lat + (f ? f[0] * K * 0.8 : 0); q.alt = H.alt - it.alt + (f ? f[1] * K * 0.8 : 0); q.got = true; } q.x0 = x; q.y0 = y; q.on = !held; }
    if (!q.got) return false; const w = held ? 1 : handShare(q, p, x, y); if (w <= 0) return false;
    const lat = it.lat + q.lat * w, alt = it.alt + q.alt * w, wx = it.wx, dt = 0.04, vx = num(p.vx, 0), vy = num(p.vy, 0); pr(wx, lat, alt, it, lat); it.z -= 34 * w; shotTrail(p, wx, lat, alt, pr); p._tr.g = true;
    if (vx * vx + vy * vy > 1) { const x2 = x + vx * dt, y2 = y + vy * dt; pr(x2, y2, extra, PJ2); const w2 = handShare(q, p, x2, y2), l2 = PJ2.lat + q.lat * w2, a2 = PJ2.alt + q.alt * w2; pr(PJ2.wx, l2, a2, PJ2, l2); const dx = PJ2.sx - it.sx, dy = PJ2.sy - it.sy; it.ang = dx * dx + dy * dy > 1e-6 ? Math.atan2(dy, dx) : num(p.angle, 0); } else it.ang = num(p.angle, 0);
    return true;
  }
  function shotItem(it, p, a, shotAlt, lobPeak) {
    if (!p.hostile) {
      const q = shotPlace(p, a, SPL), dt = 0.05, vx = num(p.vx, 0), vy = num(p.vy, 0), alt = q.alt, sr = p.air ? 0 : SIDE_RUN[p.kind]; let x = q.x, gy = q.gy;
      if (sr && R.runner) {
        const rx = ip(R.runner, a, 'x') + (sr === 2 ? 48 : 16), ry = ip(R.runner, a, 'y'), d = p._sd = x - rx; if (d < 0) x = rx;
        if (sr === 1 && Math.abs(gy - ry) < 44) gy = clamp(gy + (gy - ry > 0 || (gy - ry === 0 && ry < 405) ? 1 : -1) * 48 * (1 - smooth(clamp01((d - 30) / 150))), 306, 504);
      }
      const pr = p.air ? (p.af && p.af.e && p.af.e.isBoss ? projB : projS) : projW;
      pr(x, gy, alt, it, gy); shotTrail(p, x, gy, alt, pr);
      if (vx * vx + vy * vy > 1) {
        const g2 = p.air ? gy + vy * dt : clamp(gy + vy * dt, 306, 504);
        pr(x + vx * dt, g2, p.air ? alt + num(p.valt, 0) * dt : roadShotAlt(p, num(p.t, 0) + dt), PJ2, g2);
        const dx = PJ2.sx - it.sx, dy = PJ2.sy - it.sy;
        it.ang = dx * dx + dy * dy > 1e-6 ? Math.atan2(dy, dx) : num(p.angle, 0);
      } else it.ang = num(p.angle, 0);
      it.r = Math.max(2, num(p.radius, 4));
      it.shadow = it.alt > num(ccfg('shadowAltMin', 4), 4) ? 3 : 0;
      return;
    }
    const x = ip(p, a, 'x'), y = ip(p, a, 'y');
    let extra = shotAlt;
    const life0 = num(p._life0, 0), age = num(p.t, num(p._age, 0));
    let u = 0;
    if (num(p.ay, 0) > 0 && life0 > 0) { u = clamp01(age / life0); extra += 4 * lobPeak * num(p.scale, 1) * u * (1 - u); }
    const pr = p.owner && p.owner.isBoss ? projB : p.owner && p.owner.flying ? projS : projW;   // BOSSES2 PB: a feather leaves the bird where it is drawn
    /* ANIM P2, S1: a boss's lob is drawn along its own arc (foes.js lob: dy across, dalt up); its x, y stay what the rules know */
    if (p.flying === true && p.dy != null) {
      const dt = 0.05, b = p.sky ? null : p.owner, T = num(p.flyT, 1), hold = b && b.isBoss && HAND_SHOT[p.kind] && p.dH != null ? Math.min(0.15, 0.2 * T) / T : 0;
      let u1 = clamp01(num(p.u01, 0)), y1 = ip(p, a, 'dy'), h1 = ip(p, a, 'dalt') + 5, xx = x;
      if (hold > 0) { const u0 = u1; u1 = u0 < hold ? 0 : (u0 - hold) / (1 - hold); xx = x + num(p.dvx, 0) * T * (u1 - u0); y1 += num(p.dvy, 0) * T * (u1 - u0); h1 = 5 + num(p.dh0, 0) * (1 - u1) + p.dH * 4 * u1 * (1 - u1); }   // he draws his arm back first: until then it is in his hand
      let lx = 0;
      if (b && b.isBoss && u1 < 1) {   // it leaves the hand of the boss as he is drawn
        const q = p._hand || (p._hand = { lat: 0, alt: 0, got: false }); if (HAND_SHOT[p.kind] && (hold > 0 ? u1 <= 0 : u1 <= 0.02 && !q.got)) { const H = handAt(b, HAND_SHOT[p.kind]); if (H) { q.lat = H.lat - y1; q.alt = H.alt - h1; q.got = true; } }
        const e = (1 - u1) * (1 - u1); if (q.got) { lx = q.lat * e; h1 += q.alt * e; } else { projW(b.x, b.y, 0, BHP, b.groundY); h1 += (bossKMul(BHP, b) - 1) * num(p.dh0, 0) * e; }
      }
      pr(xx + num(p.dvx, 0) * dt, y1 + lx * 0.9 + num(p.dvy, 0) * dt, h1 + num(p.dvh, 0) * dt, PJ2);
      const ax = PJ2.sx, ay = PJ2.sy;
      pr(xx, y1 + lx, h1, it);
      it.ang = Math.atan2(ay - it.sy, ax - it.sx); it.r = Math.max(2, num(p.radius, 4)); it.shadow = 3;
      if (u1 < 0.4 && !p.sky) it.z -= 30 * (1 - u1 / 0.4);   // before his body, not behind it
      shotTrail(p, xx, y1 + lx, h1, pr);
      return;
    }
    pr(x, y, extra, it);
    if (p.owner && p.owner.isBoss && HAND_SHOT[p.kind]) { if (fromHand(it, p, x, y, extra, pr)) { it.r = Math.max(2, num(p.radius, 4)); it.shadow = it.alt > num(ccfg('shadowAltMin', 4), 4) ? 3 : 0; return; } if (p._tr && p._tr.g) { p._tr.g = false; p._tr.n = 0; } }
    shotTrail(p, x, y, extra, pr);
    // screen angle from two projections a moment apart
    const dtA = 0.05, vx = num(p.vx, 0), vy = num(p.vy, 0);
    if (vx * vx + vy * vy > 1) {
      let extra2 = shotAlt;
      if (num(p.ay, 0) > 0 && life0 > 0) { const u2 = clamp01((age + dtA) / life0); extra2 += 4 * lobPeak * num(p.scale, 1) * u2 * (1 - u2); }
      const sx = it.sx, sy = it.sy, k = it.k, z = it.z, zr = it.zr, vis = it.vis, lat = it.lat, alt = it.alt, wx = it.wx;
      pr(x + vx * dtA, y + vy * dtA, extra2, PJ2);
      it.sx = sx; it.sy = sy; it.k = k; it.z = z; it.zr = zr; it.vis = vis; it.lat = lat; it.alt = alt; it.wx = wx;
      const dx = PJ2.sx - sx, dy = PJ2.sy - sy;
      it.ang = dx * dx + dy * dy > 1e-6 ? Math.atan2(dy, dx) : num(p.angle, 0);
      if (PJ2.zr < PJ2.z - 0.01 && p._ang != null) it.ang = p._ang; else p._ang = it.ang;   // ANIM REPAIR (effects): the point ahead lies behind the near plane and is held there, so it would swing sideways; it flies out as it came
    } else it.ang = num(p.angle, 0);
    it.r = Math.max(2, num(p.radius, 4));
    it.shadow = it.alt > num(ccfg('shadowAltMin', 4), 4) ? 3 : 0;
  }
  /** An effect with ground: true lies on the road (these few were drawn for the upright pass and stay there). */
  const UPRIGHT_FX = { jump_dust: 1, land_dust: 1, jump_clear: 1, tap_mark: 1, ult_release: 1 };
  function flatFx(e) { return !!(e.s && e.s.ground) && !UPRIGHT_FX[e.kind]; }
  const FLAT_SHOT = Object.assign({ skipping_note_burst: 1 }, RKIT('FLAT_SHOT'));   // hostile shots that are places on the road (drawGround)
  /** Step 2: the ground layer (zones, landed player zones, rings, telegraphs) and the batched contact shadows. */
  function drawGround(ctx, a) {
    const c = CAM();
    const latMul = num(S.lay && S.lay.latMul, 1.15);
    for (let i = 0; i < R.zones.length; i++) {
      const z = R.zones[i];
      const look = z.look || (z.shape === 'rect' ? 'strip' : z.shape === 'cone' ? 'cone' : 'cloud');
      const s = z._s || (z._s = { seed: R.uid++ });
      const tot = z.life === Infinity ? 0 : z.t + z.life;
      s.t = tot > 0 ? clamp01(z.t / tot) : 0.5; s.r = num(z.r, 40); s.look = look; s.hostile = true; s.w = z.w; s.h = z.h; s.angle = z.angle; s.spread = z.spread; s.len = z.len || z.r;
      s.view = 'back'; s.ground = true; s.depth = 1; s.alt = 0;
      s.kind = z.kind; s.rim = z.rim; s.age = z.t + num(z.pre, 0); s.left = z.life === Infinity ? 9 : z.life; s.lit = z.lit; s.stage = num(z.stage, 0); s.winter = !!z.winter;   // ANIM P2, F2, V3
      const gx = z.shape === 'rect' && z.x0 != null ? (z.x0 + z.x1) / 2 : z.x, gy = z.shape === 'rect' && z.y0 != null ? (z.y0 + z.y1) / 2 : z.y;
      groundCall(ctx, c, latMul, gx, gy, s, 'drawEffect', z.effect || 'zone');
    }
    for (let i = 0; i < R.pshots.length; i++) {
      const p = R.pshots[i];
      if (!(p.phase === 'zone' || p.ground) || p.air || p.hidden || p.noDraw || p.dead) continue;
      const s = p._ds || (p._ds = Object.create(p));
      s.view = 'back'; s.ground = true; s.depth = 1; s.alt = 0; s.alpha = p._fade != null ? clamp01(p._fade / 0.3) : 1;
      if (p.phase === 'zone') { const k = zoneSunk(p); if (k >= 1) continue; s.fxLeft = k > 0 ? 0.4 * (1 - k) : null; s.fxAge = num(p.zAge, 1); if (k > 0.5) s.alpha *= 2 - 2 * k; }
      groundCall(ctx, c, latMul, ip(p, a, 'x'), clamp(ip(p, a, 'y'), 306, 504), s, 'drawProjectile', p.kind, num(p.angle, 0));
    }
    for (let i = 0; i < R.eshots.length; i++) {   // ANIM REPAIR (effects): the blast under a skipping note is a place on the road
      const p = R.eshots[i]; if (!FLAT_SHOT[p.kind] || p.dead || p.hidden || p.noDraw) continue; const s = p._ds || (p._ds = Object.create(p));
      s.view = 'back'; s.ground = true; s.hostile = true; s.depth = 1; s.alt = 0; s.alpha = 1; groundCall(ctx, c, latMul, ip(p, a, 'x'), ip(p, a, 'y'), s, 'drawProjectile', p.kind, 0);
    }
    // ANIM P2, F1: while the Drakon breathes along the lanes the road there burns (b.breath, foes.js drakonBreath); drawing only
    const br = R.boss && R.boss.breath; if (br) {
      const F = br.foot, hot = br.on && br.cut < 0 && br.t >= br.lead;
      for (let i = 0; i < br.lanes.length; i++) { const l = br.lanes[i]; l.view = 'back'; l.ground = true; l.hostile = true; l.t = l.out > 0 ? l.out : 0.5; l.seed = i; l.hx = hot ? F[0][0] : null; l.hy = (F[0][1] + F[1][1]) / 2; l.hw = (F[1][1] - F[0][1]) / 2; groundCall(ctx, c, latMul, l.x, l.y, l, 'drawEffect', l.out > 0 ? 'burnout' : 'burnlane'); }
    }
    // BOSSES2 PB, B2 rule 10: effects that lie on the road
    for (let i = 0; i < R.fx.length; i++) {
      const e = R.fx[i], s = e.s;
      if (!flatFx(e)) continue;
      s.t = clamp01(e.age / e.life); s.life = e.life; s.view = 'back'; s.depth = 1; s.alt = 0; s.alpha = 1;
      groundCall(ctx, c, latMul, e.x, e.y, s, 'drawEffect', e.kind);
    }
    for (let i = 0; i < R.rings.length; i++) {
      const rg = R.rings[i];
      const s = rg._s || (rg._s = { seed: R.uid++ });
      s.t = clamp01(rg.r / Math.max(1, rg.maxR)); s.r = rg.r; s.gaps = rg.gaps; s.hostile = true; s.low = rg.low !== false && !!rg.boss;
      s.view = 'back'; s.ground = true; s.depth = 1; s.alt = 0;
      if (!groundCall(ctx, c, latMul, rg.x, rg.y, s, 'drawEffect', 'enemy_ring')) {
        const ge = c.groundEllipse(rg.x, rg.y, rg.r, GE);
        ctx.strokeStyle = '#FF2E88'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, Math.max(0.1, ge.rx), Math.max(0.1, ge.ry), 0, 0, TAU); ctx.stroke();
      }
    }
    for (let i = 0; i < R.tgs.length; i++) {
      const tg = R.tgs[i];
      if (tg.wait > 0 || tg.hidden) continue;
      if (tg.shape === 'glow' && tg.follow && tg.follow._hand && tg.follow._hand.got && Math.hypot(num(tg.follow.x, 0) - R.runner.x, num(tg.follow.y, 0) - R.runner.y) > 80) continue;   // it glows in his hand; the place on the road is marked only for someone who stands there
      let scr = null;
      try { scr = typeof c.tgShape === 'function' ? c.tgShape(tg) : null; } catch (err) { warn('CAM.tgShape', err); scr = null; }
      if (!scr || !drawCall('drawTelegraph', ctx, tg, scr)) fallbackTelegraph(ctx, tg, scr);
    }
    if (br && br.cone) { const q = br.cone; q.view = 'back'; q.ground = true; q.hostile = true; q.t = 0.5; groundCall(ctx, c, latMul, q.x, q.y, q, 'drawEffect', 'burncone'); }   // ANIM P2, F1: the burning cone, over its red mark
    if (G.ART && G.ART.warmFx) { try { G.ART.warmFx(R.boss && R.boss.id, R.weapons, S.dpr, R.tDraw); } catch (err) { warn('ART.warmFx', err); } }   // ANIM P2, F3: the flames and puffs of this fight are ready before they are needed
    if (R.boss) { try { drakonShadow(ctx, c, latMul, a); } catch (err) { warn('draw.drakonShadow', err); } }   // ANIM P2, D5
    // contact shadows (ink ellipses at alpha 0.28), batched in one path
    const ra = num(ccfg('shadowRadiusMul', 1.1), 1.1);
    const jz = jumpZDraw();
    ctx.globalAlpha = num(ccfg('shadowAlpha', 0.28), 0.28);
    ctx.fillStyle = INK;
    ctx.beginPath();
    for (let i = 0; i < DRAW.length; i++) {
      const it = DRAW[i];
      if (!it.shadow || it.vis <= 0.02 || (it.kind === K_CHARIOT && jz > 0)) continue;
      if (it.kind === K_BOSS && it.ref && it.ref._rig && it.ref._rig.span01 === 0) continue;   // his mount is not drawn (Sisyphus takes his stone along when he betrays you): no shadow either
      let rr = it.shadow === 3 ? clamp(it.r * 0.8, 3, 18) * clamp01((it.z - 135) / 90) : it.r * ra * (it.kind === K_BOSS ? it.kMul : 1);   // ANIM REPAIR (effects): the shadow of a shot goes with it before the camera
      if (rr < 0.5) continue;
      let offL = 0, offW = 1; if (it.kind === K_CHARIOT && R.death) { const d = R.death; if (d.kind !== 'road') { rr *= num(d.shadowK, 1); if (rr < 1) continue; } offL = num(d.shadowX, 0) / 1.15; offW = 1 + 0.45 * num(d.lie01, 0); }   // ANIM REPAIR (effects): his shadow lies under his body, wherever he falls
      // (a shot's shadow is capped: a swing's or a slam's radius is its reach, not its size)
      // a beaten boss's mount runs off or crumbles: its shadow goes with it (what is left is the rider's own)
      if (it.kind === K_BOSS && R.boss && !R.boss.final && (R.boss.mounted === false || (R.cut && R.cut.kind !== 'catchup' && num(R.boss.form01, 1) <= 0))) rr = Math.min(rr, 30);   // BOSSES2 PA: on his own feet
      if (it.kind === K_BOSS && R.boss && num(R.boss.mountGone, 0) > 0) rr = lerp(rr, Math.min(rr, R.boss.final ? 60 : 24), clamp01(R.boss.mountGone));
      const ge = c.groundEllipse(it.wx, it.lat + offL, rr * (it.shadow === 2 ? 0.8 : 1), GE);
      if (ge.vis <= 0 || ge.rx < 0.3) continue;
      if (offW > 1) ge.rx *= offW;
      ctx.moveTo(ge.cx + ge.rx, ge.cy);
      ctx.ellipse(ge.cx, ge.cy, ge.rx, Math.max(0.2, ge.ry), 0, 0, TAU);
    }
    ctx.fill();
    S.shadowK = 1;
    if (jz > 0 && CHAR_IT) {
      // PLAYTEST2 item 13: in the air the runner's shadow stays on the ground and shrinks
      const h01 = clamp01(jz / Math.max(1, JC('height', 58))), sk = lerp(1, JC('shadowMin', 0.55), h01);
      const ge = c.groundEllipse(CHAR_IT.wx, CHAR_IT.lat, CHAR_IT.r * ra * sk, GE);
      S.shadowK = sk;
      ctx.globalAlpha = lerp(0.35, 0.18, h01);
      if (ge.vis > 0 && ge.rx >= 0.3) { ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx, Math.max(0.2, ge.ry), 0, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // the hero's soft ground ring: a cream ring with an ink edge round the chariot's shadow, so the player's spot on
    // the road reads at a glance even inside a crowd
    if (CHAR_IT && CHAR_IT.vis > 0.02 && !R.runnerDead && !(R.victory && R.victory.in01 > 0)) {
      const ge = c.groundEllipse(CHAR_IT.wx, CHAR_IT.lat, num(ccfg('heroRingR', 30), 30), GE);
      if (ge.rx > 2) {
        const ry = Math.max(1, ge.ry);
        ctx.lineWidth = Math.max(2, 0.09 * ge.rx);
        ctx.strokeStyle = 'rgba(26,16,32,0.35)';
        ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx + 1.5, ry + 1, 0, 0, TAU); ctx.stroke();
        const q = R.streak, on = !!q && q.n >= num(SK('showFrom', 10), 10) && !bossOnly();
        ctx.lineWidth = Math.max(1.4, 0.06 * ge.rx);
        ctx.strokeStyle = on ? 'rgba(26,16,32,0.55)' : 'rgba(255,244,200,0.85)';
        if (on) ctx.lineWidth = Math.max(3, 0.15 * ge.rx);
        ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx, ry, 0, 0, TAU); ctx.stroke();
        if (on) {
          // the streak's clock: the ring takes the rank's colour and closes toward the camera (its front stays in sight longest)
          const f = clamp01(q.left / Math.max(0.1, num(SK('windowSec', 2.5), 2.5))), col = (SK('colors', EMPTY_LIST) || EMPTY_LIST)[q.tier] || '#FFF4D6';
          ctx.lineWidth = Math.max(2.4, 0.11 * ge.rx); ctx.lineCap = 'round'; ctx.strokeStyle = col;
          ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx, ry, 0, Math.PI / 2 - Math.PI * f, Math.PI / 2 + Math.PI * f); ctx.stroke();
          const u = q.popT != null ? (R.t - q.popT) / 0.35 : 1;
          if (u >= 0 && u < 1 && !S.reducedMotion) { ctx.globalAlpha = 1 - u; ctx.lineWidth = Math.max(2, 0.14 * ge.rx * (1 - u)); ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx * (1 + 2.2 * u), ry * (1 + 2.2 * u), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
          ctx.lineCap = 'butt';
        }
      }
    }
  }
  /** Draws a flat ground thing: translate to the projected centre, flat-squash, and turn the art's x (along the road) to screen up. */
  /* BOSSES2 PB: the flat drawing above is one straight scale, true only near its middle. warp() gives the art the place inside that drawing where a
   * road point lx ahead, ly across really lies (out[2] = its size against the middle), so a wide ring or a long cone ends where it reaches. */
  const GW = { x: 0, y: 0, sx: 0, sy: 0, k: 1, sc: 1, sf: 1, c: null, q: {} };
  function groundWarp(lx, ly, out) {
    const q = GW.c.project(GW.x + lx, GW.y + ly, 0, GW.q);
    out[0] = (GW.sy - q.sy) / GW.sf; out[1] = (q.sx - GW.sx) / GW.sc; out[2] = q.k / GW.k;
    return out;
  }
  function groundCall(ctx, c, latMul, x, y, s, fn, kind, ang) {
    const p = c.project(x, y, 0, PJ);
    if (p.vis <= 0) return true;
    const sc = p.k * latMul;
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.scale(sc, sc * c.flat(p.z));
    ctx.rotate(-Math.PI / 2);
    s.px = p.k * S.dpr * XF.Z; drawInfo(s, p.k, p.z, true);
    s.roadX = R.scrollXDraw; s.wx = x; s.ry0 = 300 - y; s.ry1 = 510 - y;   // ANIM P2, F2, V3, drawing only: how far the road has run, where the middle of the drawing lies on it, its two edges
    s.flat = c.flat(p.z);   // BOSSES2 PB: lets the art stand a note or an eye upright inside a flat drawing
    GW.c = c; GW.x = x; GW.y = y; GW.sx = p.sx; GW.sy = p.sy; GW.k = p.k; GW.sc = sc; GW.sf = Math.max(1e-6, sc * s.flat); s.warp = groundWarp;
    let ok;
    if (fn === 'drawProjectile') ok = drawCall(fn, ctx, kind, 0, 0, ang, s);
    else ok = drawCall(fn, ctx, kind, 0, 0, s);
    ctx.restore();
    return ok;
  }
  function fallbackTelegraph(ctx, tg, scr) {
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.35 * num(tg.t, 0);
    const safeTg = tg.safe || (scr && scr.style === 'safe');
    const lowTg = !safeTg && tg.low;   // PLAYTEST2 item 13: low = blue, never red
    ctx.strokeStyle = safeTg ? '#6BE36B' : lowTg ? dget('TELEGRAPH.low.color', '#2FD4FF') : '#FF2E88'; ctx.fillStyle = safeTg ? 'rgba(107,227,107,0.25)' : lowTg ? 'rgba(47,212,255,0.25)' : 'rgba(255,46,136,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (scr && scr.type === 'ellipse') ctx.ellipse(scr.cx, scr.cy, Math.max(0.1, num(scr.rx, 1)), Math.max(0.1, num(scr.ry, 1)), 0, 0, TAU);
    else if (scr && Array.isArray(scr.pts) && scr.pts.length > 1) {
      ctx.moveTo(scr.pts[0][0], scr.pts[0][1]);
      for (let i = 1; i < scr.pts.length; i++) ctx.lineTo(scr.pts[i][0], scr.pts[i][1]);
      if (!scr.open) ctx.closePath();
    } else { const ge = CAM().groundEllipse(num(tg.x, 0), num(tg.y, 405), num(tg.r, 40), GE); ctx.ellipse(ge.cx, ge.cy, Math.max(0.1, ge.rx), Math.max(0.1, ge.ry), 0, 0, TAU); }
    if (!(scr && scr.open)) ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  /** PLAYTEST1 §4.2: the interpolated render clock, scroll and run phase (a = the fixed-step alpha). */
  function interpState(a) {
    a = clamp(num(a, 1), 0, 2);
    const sp = num(R.scrollXPrev, R.scrollX), tp = num(R.tPrev, R.t);
    R.scrollXDraw = sp + (R.scrollX - sp) * a;
    const cp = num(R.cutPrev, R.cutClock);
    R.tSim = tp + (R.t - tp) * a;   // the fight's own clock, for things timed with R.t
    R.tDraw = R.tSim + cp + (num(R.cutClock, 0) - cp) * a;   // BOSSES2 PA: pictures go on moving during a duel scene and never jump back after it
    const r = R.runner, p0 = num(r.phasePrev, num(r.runPhase, 0)), p1 = num(r.runPhase, 0);
    let d = p1 - p0; if (d < -0.5) d += 1; else if (d > 0.5) d -= 1;
    let ph = p0 + d * a; ph -= Math.floor(ph);
    R.phaseDraw = ph;
  }
  function drawRun(ctx, a) {
    const c = CAM();
    interpState(a);
    // TUTORIAL B.5: the fall's picture covers the whole screen, so the road below it is not drawn
    if (R.prologue && proCovered()) { S.bgOk = true; setScreenXf(ctx); proDrawFall(ctx, 1); return; }
    const biomeId = R.biome ? R.biome.id : 'argos';
    const wx = weatherFor(biomeId);
    const fr = c.frame();
    wx.cam = fr;
    // 0-1: the unshaken, overscanned backdrop (§4.2: at the interpolated scroll and clock, so the road never jumps)
    setXf(ctx, false);
    S.bgOk = !!drawCall('drawBackground', ctx, R.scrollXDraw, R.tDraw, biomeId, wx);
    if (!S.bgOk) fallbackBackground(ctx, R.scrollXDraw, fr);
    // 2-5 carry the shake
    setXf(ctx, true);
    buildDraw(a);
    try { drawGate(ctx); drawDrain(ctx); } catch (err) { warn('draw.gate', err); }
    try { drawBestLine(ctx); } catch (err) { warn('draw.bestLine', err); }
    try { drawRoadFlat(ctx, a); } catch (err) { warn('draw.roadFlat', err); }   // ROAD: the blue strip before a low wall
    drawGround(ctx, a);
    S.bossRig = null;                                                          // ANIM: filled again by drawBossItem
    try { drawSurgeLine(ctx); } catch (err) { warn('draw.surgeLine', err); }
    if (R.prologue) { try { proDrawGround(ctx); } catch (err) { warn('draw.prologue', err); } }
    if (R.boom) { try { drawBoomRing(ctx); } catch (err) { warn('draw.boom', err); } }
    drawAimLine(ctx, a);
    for (let i = 0; i < DRAW.length; i++) {
      const it = DRAW[i];
      try { drawItem(ctx, it, a); } catch (err) { warn('draw.item' + it.kind, err); }
    }
    ctx.globalAlpha = 1;
    if (R.arrive) { try { drawArrival(ctx); } catch (err) { warn('draw.arrival', err); } }
    // something nearer the camera overlaps the chariot: draw the hero again over it, part-transparent (an x-ray), so the
    // player always reads through a crowd of pursuers
    if (R._heroOcc && CHAR_IT) { try { drawHeroXray(ctx, CHAR_IT, a); } catch (err) { warn('draw.heroXray', err); } }
    drawAimOver(ctx, a);
    drawCall('drawForeground', ctx, R.scrollXDraw, R.tDraw, biomeId, wx);
    drawNumbers(ctx, a);
    // screen-space overlays: plain CSS px, no zoom, no shake
    setScreenXf(ctx);
    drawRearChevrons(ctx);
    drawFoxWarning(ctx);
    drawUltCut(ctx);
    if (R.modal && R.modal.type === 'handoff') drawCardShade(ctx);
    if (!R.prologue) drawVignette(ctx);
    drawBannersAndCaptions(ctx);
    const os = num(fr.overscan, 16), W0 = S.cssW || 960, H0 = S.cssH || 540;
    if (R.hurtEdge > 0 && flashesOn()) {
      const vc = vignetteCanvas();
      if (vc) { ctx.globalAlpha = clamp01(R.hurtEdge / 0.3) * 0.6; softFull(ctx, vc, -os, -os, W0 + 2 * os, H0 + 2 * os); ctx.globalAlpha = 1; }
    }
    if (R.flash > 0 && flashesOn()) { ctx.globalAlpha = clamp01(R.flash * 0.55); ctx.fillStyle = R.flashCol || '#FFFFFF'; ctx.fillRect(-os, -os, W0 + 2 * os, H0 + 2 * os); ctx.globalAlpha = 1; }
    if (R.victory && num(R.victory.flash01, 0) > 0) { ctx.globalAlpha = smooth(R.victory.flash01); ctx.fillStyle = paleOf((worldRow().portal || EMPTY).color, 0.85); ctx.fillRect(-os, -os, W0 + 2 * os, H0 + 2 * os); ctx.globalAlpha = 1; }
    if (R.arrive && R.arrive.t < AR('flash', 0.5)) { ctx.globalAlpha = 1 - smooth(R.arrive.t / Math.max(0.05, AR('flash', 0.5))); ctx.fillStyle = paleOf(R.arrive.portal.color, 0.35); ctx.fillRect(-os, -os, W0 + 2 * os, H0 + 2 * os); ctx.globalAlpha = 1; }
    if (R.prologue) { try { proDrawOver(ctx); } catch (err) { warn('draw.prologue', err); } }
    if (R.boss && R.boss.enrageFlashT > 0) { ctx.fillStyle = 'rgba(226,59,59,' + (R.boss.enrageFlashT * 0.25).toFixed(3) + ')'; ctx.fillRect(-os, -os, W0 + 2 * os, H0 + 2 * os); }
  }
  /** PLAYTEST1 §6.3: the aim ray projected on the ground (N points runner -> range or the lock) and its end ring. */
  const AIM_PTS = [], AIM_O = { pts: AIM_PTS, end: { cx: 0, cy: 0, rx: 0, ry: 0 }, lock: false, color: '#FF7A2E', t: 0, alpha: 1 };
  /* BOSSES2 PB, B7.6: the mark on the next target, and the aim line into the sky. Shape first, colour second; no blur, no shadow. */
  const MARK_COL = { ground: '#FFC83D', air: '#9FE3FF' };
  /** The enemy the mark stands on now, or null (duels, scenes, the prologue, the hand-off and open cards show none). */
  function markTarget() {
    const n = R.aimNext, e = n && n.e;
    return e && !R.modal && !R.prologue && !busySeq() && !R.runnerDead && !(R.duel && R.duel.phase !== 'off') && !e.isBoss && targetable(e) && canHit(n.layer, e) ? e : null;
  }
  function strokeMark(ctx, col, w) { ctx.strokeStyle = INK; ctx.lineWidth = w + 2.6; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
  /** over = false: the ring on the road (under the figures); true: the brackets round a flyer (over them). */
  function drawTargetMark(ctx, a, over) {
    const e = markTarget();
    if (!e) return;
    const n = R.aimNext, air = n.layer === 'air';
    if (air !== over) return;
    ctx.save();
    ctx.globalAlpha = n.chosen ? 0.95 : 0.55; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const rad = num(e.radius, 16), ex = ip(e, a, 'x'), ey = ip(e, a, 'y');
    if (!air) {
      const ge = CAM().groundEllipse(ex, clamp(groundYOf(e), 300, 510), Math.max(13, rad) * 1.3, GE), rx = Math.max(9, ge.rx), ry = Math.max(4, ge.ry);
      if (ge.vis > 0.05) {
        ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, rx, ry, 0, 0, TAU);
        ctx.moveTo(ge.cx - rx * 0.55, ge.cy + ry + 5); ctx.lineTo(ge.cx + rx * 0.55, ge.cy + ry + 5);
        strokeMark(ctx, MARK_COL.ground, 2.6);
      }
    } else {
      (e.isBoss ? projB : projS)(ex, ey, 0, PJ2, e.groundY, typeof e.alt === 'number' ? e.alt : null);
      const bd = bodyOf(e); if (bd) onBody(bd, 0, 0, PJ2);   // ANIM D6
      if (PJ2.vis > 0.05) {
        const k = PJ2.k, q = Math.max(13, rad * 1.35 * k), cx = PJ2.sx, cy = PJ2.sy - rad * 0.8 * k, c = q * 0.42;
        // down to its shadow: how high it is, and where it stands over the road
        const ge = CAM().groundEllipse(ex, PJ2.lat, rad, GE);
        if (!(bd && bd.u > 0)) { ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.moveTo(cx, cy + q + 4); ctx.lineTo(ge.cx, Math.max(cy + q + 5, ge.cy)); ctx.strokeStyle = MARK_COL.air; ctx.lineWidth = 2.6; ctx.stroke(); ctx.setLineDash([]); }
        ctx.beginPath();
        for (let i = 0; i < 4; i++) { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1; ctx.moveTo(cx + sx * q, cy + sy * (q - c)); ctx.lineTo(cx + sx * q, cy + sy * q); ctx.lineTo(cx + sx * (q - c), cy + sy * q); }
        const ty = cy - q - 15;
        ctx.moveTo(cx - 6, ty + 6); ctx.lineTo(cx, ty); ctx.lineTo(cx + 6, ty + 6); ctx.moveTo(cx, ty); ctx.lineTo(cx, ty + 11);
        strokeMark(ctx, MARK_COL.air, 2.6);
      }
    }
    S.markDraws = num(S.markDraws, 0) + 1;
    ctx.restore();
  }
  /** Sliding up: eight dots in an arc from the hand to the flyer, or to the point in the empty sky the throw will go to. */
  function drawSkyLine(ctx, a) {
    const am = R.aim, r = R.runner, H = aimHelpers(), rx = ip(r, a, 'x'), ry = ip(r, a, 'y'), lk = am.lock && !am.lock.dead ? am.lock : null;
    const HD = aimRule('hand', EMPTY) || EMPTY, x0 = rx + num(HD.x, 14), y0 = ry + num(HD.side, 10), h0 = num(HD.alt, 46);
    let x1, y1, h1;
    if (lk) { const q = W.airOf(lk); x1 = ip(lk, a, 'x'); y1 = q.lat; h1 = q.alt; }
    else { const q = H && H.emptySky ? H.emptySky(W, r, am.ang) : { x: rx + 300, lat: ry, alt: 110 }; x1 = q.x; y1 = q.lat; h1 = q.alt; }
    const pk = num(aimRule('lob.peak', 70), 70);
    ctx.save();
    ctx.globalAlpha = am.endT != null ? clamp01((am.endT - R.t) / 0.12) : 1;
    ctx.fillStyle = MARK_COL.air; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 1; i <= 8; i++) {
      const u = i / 8.6, gy = lerp(y0, y1, u);
      (lk && lk.isBoss ? projB : projS)(lerp(x0, x1, u), gy, lerp(h0, h1, u) + 4 * pk * u * (1 - u), PJ2, gy);
      const bd = lk ? bodyOf(lk) : null; if (bd) toBody(bd, u * u, PJ2);   // ANIM D6
      if (PJ2.vis <= 0) continue;
      const q = clamp(4.6 * PJ2.k, 2.6, 5);
      ctx.moveTo(PJ2.sx + q, PJ2.sy); ctx.arc(PJ2.sx, PJ2.sy, q, 0, TAU);
    }
    ctx.stroke(); ctx.fill();
    ctx.restore();
    S.aimDraws = num(S.aimDraws, 0) + 1;
  }
  function drawAimLine(ctx, a) {
    const am = R.aim;
    drawTargetMark(ctx, a, false);
    if (!am || R.modal) return;
    if (am.layer === 'air' && !duelOnNow()) return;   // BOSSES2 PB: the sky line is drawn over the figures
    const fn = art('drawAimReticle');
    const c = CAM(), r = R.runner;
    const rx = ip(r, a, 'x'), ry = ip(r, a, 'y');
    const RC = AIMC('reticle', EMPTY) || EMPTY;
    const N = Math.max(2, Math.floor(num(RC.points, 10)));
    const lk = am.lock && !am.lock.dead ? am.lock : null;
    let ex, ey;
    if (lk) { ex = ip(lk, a, 'x'); ey = ip(lk, a, 'y'); if (!lk.flying && lk.groundY == null) ey = clamp(ey, num(V().roadTop, 300), num(V().roadBottom, 510)); }
    else {
      ex = rx + Math.cos(am.ang) * am.range; ey = ry + Math.sin(am.ang) * am.range;
      // keep the end on the road band
      const yc = clamp(ey, num(V().roadTop, 300) + 6, num(V().roadBottom, 510) - 4);
      if (yc !== ey && Math.abs(Math.sin(am.ang)) > 1e-3) { const f = (yc - ry) / (ey - ry); ex = rx + (ex - rx) * f; ey = yc; }
    }
    if (lk && lk.flying) { const g = groundYOf(lk); ey = g; }
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const p = c.project(lerp(rx, ex, u), lerp(ry, ey, u), 0, PJ2);
      const q = AIM_PTS[i] || (AIM_PTS[i] = [0, 0]);
      q[0] = p.sx; q[1] = p.sy;
    }
    AIM_PTS.length = N;
    const ge = c.groundEllipse(ex, ey, lk ? num(lk.radius, 16) * num(RC.lockRMult, 1.3) : num(RC.endR, 26), GE);
    const E = AIM_O.end; E.cx = ge.cx; E.cy = ge.cy; E.rx = ge.rx; E.ry = Math.max(1, ge.ry);
    AIM_O.lock = !!lk; AIM_O.t = S.clock; AIM_O.color = String(RC.color || '#FF7A2E');
    AIM_O.alpha = am.endT != null ? clamp01((am.endT - R.t) / Math.max(0.01, num(AIMC('graceSec', 0.12), 0.12))) : 1;
    S.aimDraws = num(S.aimDraws, 0) + 1;
    if (fn) { AIM_O.ok = true; try { fn.call(G.ART, ctx, AIM_O); } catch (err) { warn('art.drawAimReticle', err); } return; }
    ctx.save(); ctx.globalAlpha = 0.8 * AIM_O.alpha; ctx.strokeStyle = AIM_O.lock ? '#FFC83D' : AIM_O.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(AIM_PTS[0][0], AIM_PTS[0][1]); for (let i = 1; i < N; i++) ctx.lineTo(AIM_PTS[i][0], AIM_PTS[i][1]); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(E.cx, E.cy, Math.max(0.1, E.rx), Math.max(0.1, E.ry), 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
  /** verify6: the far part of the aim line and its end ring again, part-transparent, over the runner and the foes, so the
   *  aim still reads when it points up the road into the crowd (the ground pass alone is hidden behind them). */
  const AIM_O2 = { pts: [], end: null, lock: false, color: '#FF7A2E', t: 0, alpha: 1, over: true };
  function drawAimOver(ctx, a) {
    drawTargetMark(ctx, a, true);
    if (R.aim && R.aim.layer === 'air' && !R.modal && !duelOnNow()) { drawSkyLine(ctx, a); return; }
    if (!AIM_O.ok) return;
    AIM_O.ok = false;
    const fn = art('drawAimReticle');
    if (!fn || !R.aim || R.modal) return;
    // the end sits on the runner's own sprite (a foe right beside them): the ground pass is enough, do not paint over them
    const E0 = AIM_O.end, ci = CHAR_IT;
    if (ci && E0 && Math.abs(E0.cx - ci.sx) < 48 && E0.cy > ci.sy - 110 && E0.cy < ci.sy + 20) return;
    const N = AIM_PTS.length, k0 = Math.min(N - 2, Math.floor(N * 0.4));
    AIM_O2.pts.length = 0;
    for (let i = Math.max(0, k0); i < N; i++) AIM_O2.pts.push(AIM_PTS[i]);
    AIM_O2.end = AIM_O.end; AIM_O2.lock = AIM_O.lock; AIM_O2.color = AIM_O.color; AIM_O2.t = AIM_O.t;
    AIM_O2.alpha = AIM_O.alpha * 0.7;
    try { fn.call(G.ART, ctx, AIM_O2); } catch (err) { warn('art.drawAimReticle', err); }
  }
  /** PLAYTEST1 §5.2: the ultimate's cut-in banner, screen space over the scene (under the DOM HUD). */
  function drawUltCut(ctx) {
    const q = R.ultSeq;
    if (!q) return;
    const fn = art('drawUltCutIn');
    if (!fn) return;
    let u = q.t / q.T;
    if (q.skipT != null) u = Math.max(u, num(UA('cutIn.out', 0.64), 0.64) + (q.t - q.skipT) / q.T * 2);
    const o = S._cutO || (S._cutO = { runnerId: '', name: '', color: '', color2: '', reduced: false, face: null });
    if (o.runnerId !== q.rid) {
      const c = runnerColor(q.rid);
      o.runnerId = q.rid; o.color = c[0]; o.color2 = c[1];
      o.name = String(UA('runners.' + q.rid + '.label', '') || (R.ability && R.ability.name ? upper(R.ability.name) : ''));
      o.face = function (g, w, h) { if (G.ART && typeof G.ART.drawFaceCloseup === 'function') G.ART.drawFaceCloseup(g, o.runnerId, w, h, { expr: 'shout' }); };
    }
    o.reduced = !!q.reduced;
    try { fn.call(G.ART, ctx, S.cssW || 960, S.cssH || 540, u, o); S.cutInDraws = num(S.cutInDraws, 0) + 1; } catch (err) { warn('art.drawUltCutIn', err); }
  }
  /** The surge's standard: a tall pole with a swallow-tailed cloth and the surge's number, over the foe who carries it (art units, feet at 0, 0). */
  function drawStandard(ctx, e) {
    const q = dget('SURGE.flag', EMPTY), H = num(q.h, 150), W1 = num(q.w, 62), CH = num(q.clothH, 48), t = R.tDraw, hx = num(q.x, 12);
    const wv = (u) => Math.sin(t * 7 - u * 3.2) * 4 * u;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(hx, -4); ctx.lineTo(hx, -H); ctx.stroke();
    ctx.strokeStyle = '#C98F4E'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(hx, -4); ctx.lineTo(hx, -H); ctx.stroke();
    const y0 = -H + 6, N = 6, col = (worldRow().portal || EMPTY).color2 || '#7B3FF2';
    ctx.beginPath(); ctx.moveTo(hx, y0);
    for (let i = 1; i <= N; i++) ctx.lineTo(hx + W1 * i / N, y0 + wv(i / N));
    ctx.lineTo(hx + W1 * 0.74, y0 + CH / 2 + wv(0.74));
    for (let i = N; i >= 1; i--) ctx.lineTo(hx + W1 * i / N, y0 + CH + wv(i / N));
    ctx.lineTo(hx, y0 + CH); ctx.closePath();
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.stroke();
    ctx.fillStyle = '#FFC83D'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(hx, -H - 4, 6.5, 0, TAU); ctx.fill(); ctx.stroke();
    const nm = numeral(e.bearer);
    ctx.font = '30px "Lilita One", "Arial Black", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeText(nm, hx + W1 * 0.38, y0 + CH / 2 + wv(0.38) + 1); ctx.fillStyle = '#FFF4D6'; ctx.fillText(nm, hx + W1 * 0.38, y0 + CH / 2 + wv(0.38) + 1);
    ctx.restore();
  }
  /** The line breaking: a gold ring runs out from where the bearer fell (ground layer). */
  function drawSurgeLine(ctx) {
    const w = R.surge.line;
    if (!w || w.r < 5 || S.reducedMotion) return;
    const ge = CAM().groundEllipse(w.x, clamp(w.y, V().roadTop, V().roadBottom), w.r, GE), a = clamp01(1 - w.r / num(SG('line.r', 900), 900));
    if (!(ge.rx > 2)) return;
    ctx.save(); ctx.globalAlpha = 0.9 * a; ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx, Math.max(1, ge.ry), 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#FFC83D'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(ge.cx, ge.cy, ge.rx, Math.max(1, ge.ry), 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
  /** One DRAW item: save, alpha, translate to the projected ground point, scale by k (x squash), art at (0, 0), restore. */
  /* ANIM shared points (ANIMATION.md E): what every drawn thing is told. s.cssK = css px of one unit of the art (without the camera's zoom), s.z = s.camZ = its depth in front
   * of the camera, s.now = the drawn clock, s.reduced = reduced motion (an effect that came with reduced: true keeps it: sticky). Drawing only. */
  function drawInfo(s, k, z, sticky) { s.reduced = !!S.reducedMotion || (!!sticky && !!s.reduced); s.cssK = k; s.z = s.camZ = z; s.now = R.tDraw; return s; }
  function drawItem(ctx, it, a) {
    const vis = clamp01(it.vis);
    if (vis <= 0) return;
    const k = it.k * it.kMul;
    const px = k * S.dpr * XF.Z;
    ctx.save();
    // the player's chariot is never faded (not by the near plane, not by a blink): it is the clearest thing on screen
    ctx.globalAlpha = it.kind === K_CHARIOT ? 1 : vis * (it.kind === K_ENEMY ? 1 : it.alpha);
    ctx.translate(it.sx, it.sy);
    ctx.scale(k * it.sqx, k * it.sqy);
    switch (it.kind) {
      case K_CHARIOT: drawChariotItem(ctx, it, a, px); if (jumpZDraw() <= 1) drawWade(ctx, 24, num(R.phaseDraw, 0)); break;
      case K_SHADE: drawShadeItem(ctx, it, px); drawWade(ctx, 20, num(R.phaseDraw, 0) + 0.5); break;
      case K_ENEMY: {
        const e = it.ref, s = enemyS(e);
        s.view = enemyView(e); if (e.flying) bankTurn(ctx, e, s); s.mir = e.id === 'khalkeos' && !!e.mem && e.mem.open === 0;   // ANIM REPAIR (effects): he strikes with the arm on the side of the open lane
        s.lean = clamp(num(e.vy, 0) / 300, -1, 1); s.px = px; s.alpha = it.alpha; s.noOutline = it.noK; drawInfo(s, k, it.z);
        // GODS §4.1: the heart runner has its own art (it draws its heart, glow and HP bar itself)
        const hr = !!(e.def && e.def.heartRunner);
        // FIX round: drawn larger (1.35x on a phone-width screen, 1.15x else) so it reads far up the road
        if (hr) { s.hpFrac = s.hp; s.anim = e.anim || 'run'; s.scale = (S.cssW || 960) < 700 ? 1.35 : 1.15; if (e.foxView) s.view = e.foxView; }
        if (!(hr && drawCall('drawHeartRunner', ctx, e.id, 0, 0, s)) && !drawCall('drawEnemy', ctx, e.id, 0, 0, s)) {
          ctx.globalAlpha *= it.alpha;
          ctx.fillStyle = e.touched ? '#5CF2D6' : e.prop ? '#9A8A70' : '#C0567A'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(0, -e.radius, e.radius, 0, TAU); ctx.fill(); ctx.stroke();
        }
        if (e.bearer) drawStandard(ctx, e);
        break;
      }
      case K_BOSS: {
        // how far the screen reaches on each side of him, in his own units: his companions stay inside it (js/art_chars.js)
        const Z = Math.max(1, XF.Z), l = XF.fx - XF.fx / Z, kx = Math.max(1e-3, k * it.sqx);
        it.ref._roomL = (it.sx - l) / kx; it.ref._roomR = (l + (S.cssW || 960) / Z - it.sx) / kx;
        drawBossItem(ctx, it.ref, px, a, it); break;
      }
      case K_MOUNT: drawMountItem(ctx, it, px); break;
      case K_RIVAL: drawRivalItem(ctx, it, px); break;
      case K_ALLY: {
        const al = it.ref;
        const s = al._ds || (al._ds = Object.create(al));
        s.view = 'back'; s.depth = 1; s.alt = 0; s.px = px; s.alpha = 1; s.lean = clamp(num(al.vy, 0) / 300, -1, 1); s.flash = S.clock < num(al._flashUntil, 0) ? 1 : num(al.flash, 0); drawInfo(s, k, it.z);
        if (!drawCall('drawAlly', ctx, al.kind, 0, 0, s)) { ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.arc(0, -10, 8, 0, TAU); ctx.fill(); }
        break;
      }
      case K_MARK: drawBestArch(ctx, it); break;
      case K_CORPSE: { const c = it.ref, s = c.s; s.t = R.tDraw; s.px = px; if (!c.fox) s.lean = 0; s.alpha = c.fox ? clamp01((1 - c.u) / 0.16) : 1; drawInfo(s, k, it.z); if (c.fox) drawCall('drawHeartRunner', ctx, c.id, 0, 0, s); else drawCall('drawCorpse', ctx, c.id, c.u, s); break; }   // ANIM B3
      case K_ROAD: drawRoadItem(ctx, it, px); break;
      case K_PSHOT: case K_ESHOT: {
        const p = it.ref;
        const s = p._ds || (p._ds = Object.create(p));
        s.view = it.kind === K_PSHOT ? 'back' : 'front'; s.depth = 1; s.alt = 0; s.px = px; s.alpha = 1; s.ground = false; drawInfo(s, k, it.z);
        if (p.wpts) { s.lp = localPts(it, p.wpts, p._lp || (p._lp = [])); s.u1 = 1 / Math.max(1e-4, it.k); }   // BOSSES2 PB, rule 11: the points in this item's units; u1 = one screen px
        trailPts(it, p, s);   // ANIM S6
        if (!drawCall('drawProjectile', ctx, p.kind, 0, 0, it.ang, s)) {
          ctx.fillStyle = it.kind === K_PSHOT ? '#FFE9A8' : '#FF2E88'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(0, 0, Math.max(2, num(p.radius, 3)), 0, TAU); ctx.fill(); ctx.stroke();
        }
        break;
      }
      case K_PICKUP: {
        const p = it.ref;
        let kd = p.kind;
        if (kd === 'merged_coin') kd = 'coin_big';
        else if (kd === 'urn') kd = 'chest';
        const s = PK_S;
        s.view = 'front'; s.depth = 1; s.alt = 0; s.px = px; s.alpha = 1; s.uid = p.uid; drawInfo(s, k, it.z);
        if (!drawCall('drawPickup', ctx, kd, 0, 0, R.tDraw + (p.t || 0), s)) { ctx.fillStyle = p.coin ? '#FFC83D' : '#4DA3FF'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -6, p.coin ? 5 : 4, 0, TAU); ctx.fill(); ctx.stroke(); }
        break;
      }
      case K_FX: drawFxItem(ctx, it, px); break;
      case K_LEAP: {
        const q = it.ref, id = q.join ? q.runnerId : q.toId;
        const fs = R._ls || (R._ls = {});
        fs.t = R.tDraw; fs.flash = 0; fs.anim = 'freed'; fs.animT = it.ang < 1 ? 0.25 : 1; fs.facing = 1; fs.onFoot = true; fs.speed = Math.max(150, num(R.scroll, 0));
        fs.view = it.ang < 0.5 ? 'front' : 'back'; if ((q.join || q.leap || EMPTY).run) { fs.view = 'back'; fs.anim = 'run'; fs.animT = 1; } fs.ghost = !!(q.join && q.join.run); fs.depth = 1; fs.alt = 0; fs.px = px; fs.alpha = 1; fs.lean = 0; drawInfo(fs, k, it.z);
        if (!drawCall('drawRunner', ctx, id, 0, 0, fs)) { ctx.fillStyle = '#E0A040'; ctx.fillRect(-6, -56, 12, 30); }
        break;
      }
      default: break;
    }
    ctx.restore();
    if (it.kind === K_WFX) worldFx(ctx, it);   // ANIM P2, S7, ULTIMATES: the same
    if (it.kind === K_BREATH) drakonFire(ctx, it);   // ANIM F1: in css px, outside his own scale
  }
  /** The flooded road of Poseidon's last third: water round the feet of whoever runs on it (js/art_world.js). */
  function drawWade(ctx, w, ph) {
    const A = G.ART, f = R.boss && R.boss.final && !R.death && A && typeof A.floodNow === 'function' ? A.floodNow() : 0;
    if (f <= 0) return;
    ctx.save(); ctx.globalAlpha *= f; safe('ART.drawWade', A.drawWade, A, ctx, R.tDraw, ph, w); ctx.restore();
  }
  function drawHeroXray(ctx, it, a) {
    const k = it.k * it.kMul;
    ctx.save();
    ctx.globalAlpha = clamp01(num(ccfg('heroXrayAlpha', 0.72), 0.72));
    ctx.translate(it.sx, it.sy);
    ctx.scale(k * it.sqx, k * it.sqy);
    drawChariotItem(ctx, it, a, k * S.dpr * XF.Z, true);
    ctx.restore();
  }
  const PK_S = {};
  /* ANIM P2, S7 and the ULTIMATES: what stands or flies over the road (a gust, a flood, a storm) is drawn in css px, outside any item's scale, and asks where a place of the world is on
   * the screen: s.P(x along the road, y across it, alt over it, out) = [sx, sy, css px a unit]. Drawing only, no rule reads it. UP_FX, by kind of effect: 1 just behind the hero, 2 at
   * its own depth, 3 behind everyone; UP_AB, by ultimate: [the same, or 4: one part behind the hero and one before him, or 5: one part behind everyone and one just behind the hero; seconds it goes on after the cast (longer while it is active)] */
  const UP_FX = { wing_gust: 1, quake_ring: 3, flood: 3, rift: 2, lightning_strike: 2, nessus_mark: 2 }, WFQ = {}; Object.assign(UP_FX, RKIT('UP_FX'));
  const UP_AB = { wrath_of_olympus: [3, 0], nemean_roar: [1, 1.45], swift_foot: [4, 1.5], poisoned_gift: [1, 2.5], swinefall: [1, 1.35], amazon_charge: [1, 1.1], open_the_lid: [1, 2.2], song_of_stillness: [5, 1], noonday_sun: [3, 1.9], moonfall: [3, 1],
    gorgons_gaze: [1, 1.65], gorgon_shriek: [1, 1.6], owl_strategy: [4, 0.5], bloodlust: [4, 0.7], wrath_of_achilles: [4, 0.7], winged_sprint: [4, 0.4] }; Object.assign(UP_AB, RKIT('UP_AB'));
  function wfxP(x, y, alt, out) { projW(x, y, num(alt, 0), WFQ, y); out[0] = WFQ.sx; out[1] = WFQ.sy; out[2] = WFQ.k; return out; }
  function wfxZ(it, m) { it.wm = m; if (m === 3) it.z = 9000; else if ((m === 1 || m === 4) && R.runner) { projW(num(R.runner.x, 200), num(R.runner.y, 405), 0, WFQ); it.z = WFQ.z + (m === 4 ? -3 : 3); } it.vis = 1; return it; }
  function worldFx(ctx, it) {
    const e = it.ref, s = e._w || (e._w = Object.create(e.s || e)), t = R.tDraw;
    if (s.t0 == null) { s.t0 = t; s.rx0 = R.scrollXDraw; s.x0 = num(e.x, 0); s.y0 = num(e.y, 405); if (s.seed == null) s.seed = num(e.uid, 1); }
    s.lifeS = num(e.life, 1); s.t = e.s ? clamp01(e.age / e.life) : num(e.t01, 0); s.age = e.s ? e.age : t - num(e.use, s.t0); s.left = e.s ? e.life - e.age : num(e.left, 9);
    if (e.follow && (e.follow.dead || e.follow.dying)) { if (s.offT == null) s.offT = t; s.left = Math.min(s.left, 0.45 - (t - s.offT)); }
    s.P = wfxP; s.ox = ip(e, 1, 'x'); s.oy = ip(e, 1, 'y'); s.sx = it.sx; s.sy = it.sy; s.sk = it.k * num(it.kMul, 1); s.hx = ip(R.runner, 1, 'x'); s.hy = ip(R.runner, 1, 'y'); s.hz = jumpZDraw() + leapUp();
    s.run = R.scrollXDraw - s.rx0; s.lat = num(S.lay && S.lay.latMul, 1.15); s.W = S.cssW || 390; s.H = S.cssH || 844; s.px = S.dpr * XF.Z; s.front = it.wm === 4; s.far = it.wm === 3; s.ab = R.ability; drawInfo(s, 1, 400, true); s.view = 'back'; s.ground = false;
    drawCall('drawWorldFx', ctx, it.wk, 0, 0, s);
  }
  /** What an ultimate does to the air round the hero and to the sky: from the cast on, for as long as it is active and a little longer (o.left below 0: how long it is over). */
  function pushSky() {
    const ab = R.ability, m = ab && UP_AB[ab.id]; if (!m || !R.runner) return;
    const t = R.tDraw, q = R.ultSeq, o = ab._w3 || (ab._w3 = { x: 0, y: 0, left: -9, uid: 7, off: -9, use: q && q.fired ? t - num(q.t - q.releaseAt, 0) : -99, n: R.abilityUses });
    if (o.n !== R.abilityUses) { o.n = R.abilityUses; o.use = t; o._w = null; }
    if (ab.active) { o.off = null; o.left = Math.max(0.001, num(ab.timeLeft, 1)); }
    else { if (o.off === null) o.off = t; o.left = o.off - t; if (!(o.left > -0.6) && !(t - o.use < m[1])) return; }
    o.x = R.runner.x; o.y = R.runner.y; o.px = R.runner.px; o.py = R.runner.py;
    for (let i = m[0] > 3 ? 0 : 1; i < 2; i++) { const it = item(K_WFX, o); it.wk = 'ab_' + ab.id; projW(o.x, o.y, 0, it); wfxZ(it, m[0] === 4 ? (i ? 4 : 1) : m[0] === 5 ? (i ? 1 : 3) : m[0]); DRAW.push(it); }
  }
  function drawFxItem(ctx, it, px) {
    const e = it.ref;
    const s = e.s;
    s.t = clamp01(e.age / e.life);
    s.life = e.life;
    if (e.kind === 'betray_flash' && !flashesOn()) s.reduced = true;
    s.view = 'back'; s.depth = 1; s.alt = 0; s.px = px; s.alpha = 1; drawInfo(s, it.k * it.kMul, it.z, true); s.tilt = CAM().flat(it.z);   // ANIM P2, V2 (tilt: how flat the road lies there)
    // two-point effects (lightning, clews, the thread): the far end as a local offset in this item's units
    if (e._x2 == null && s.x2 != null) { e._x2 = num(s.x2, e.x); e._y2 = num(s.y2, e.y); }
    if (e._x2 != null) {
      const k = Math.max(1e-4, it.k);
      if (e.kind === 'thread_yank') {
        // RESTYLE §1.5: the thread runs from the projected start point to the top of the screen
        s.x2 = 0; s.y2 = (-XF.shy - 12 - it.sy) / k;
      } else {
        projW(e._x2, e._y2, num(s.h, 0), PJ2);
        s.x2 = (PJ2.sx - it.sx) / k; s.y2 = (PJ2.sy - it.sy) / k;
      }
    }
    // FIX round: a road-plane rectangle (s.quad {x0, x1, y0, y1} in world units, e.g. Earthshaker's flood) is projected corner by
    // corner into s.q (8 local numbers: near-left, far-left, far-right, near-right), so it lies on the road in perspective
    if (s.quad && typeof s.quad === 'object') {
      const k = Math.max(1e-4, it.k), Q = s.quad, out = s.q || (s.q = new Array(8));
      const cs = [[Q.x0, Q.y0], [Q.x1, Q.y0], [Q.x1, Q.y1], [Q.x0, Q.y1]];
      for (let i = 0; i < 4; i++) { projW(num(cs[i][0], e.x), num(cs[i][1], e.y), 0, PJ2); out[i * 2] = (PJ2.sx - it.sx) / k; out[i * 2 + 1] = (PJ2.sy - it.sy) / k; }
    }
    if (Array.isArray(s.wpts)) { s.lp = localPts(it, s.wpts, e._lp || (e._lp = [])); s.u1 = 1 / Math.max(1e-4, it.k); }   // BOSSES2 PB, rule 11
    drawCall('drawEffect', ctx, e.kind, 0, 0, s);
  }
  /** BOSSES2 PA: the scene's own time at the drawn moment (as fireBeats and c.move see it). */
  function cutTime(c, a) { return Math.min(c.full, Math.max(0, c.t - STEP * (1 - clamp(num(a, 1), 0, 1))) * c.full / c.sec); }
  /** The rider is not in the saddle: he is drawn on his own (the betrayal, the takeover, a win). */
  function riderOff() { const d = R.death, tr = R.turning; return !!((d && d.kind === 'boss' && (d.k || d.phase === 'takeover')) || (tr && !tr.final && tr.rival)); }
  /** His mount alone (A6): the boss's own art without the rider; ang = how far the Jar has risen out of the road. */
  function drawMountItem(ctx, it, px) {
    const b = it.ref, s = b._ms || (b._ms = {});
    Object.assign(s, b._s || EMPTY, { uid: b.uid + 0.5, t: R.tDraw, rider: false, mounted: true, form01: 1, scene: null, mountGone: 0, flash: 0, telegraph: 0, attack: null, duelPose: 'run', anim: null, rise01: it.ang, px: px, alpha: it.alpha,
      airborne: b.id === 'medea' && it.alt > 12 ? 1 : 0, alt: 0, facing: 1, thrall: 1, mouthOut: null, rigOut: null, br: null });
    { const c = R.cut, D0 = c && c.data; s.come01 = D0 && D0.sad > 0 ? clamp01((c.t - D0.comeAt) / Math.max(0.1, D0.sad - D0.comeAt)) : 1; s.speed = Math.max(260, num(R.scroll, 0)); }   // ANIM M4: how far it has come (it brakes beside him)
    drawInfo(s, it.k * it.kMul, it.z);
    if (b.id === 'medea') s.bodyY = null;
    drawCall('drawBoss', ctx, b.id, 0, 0, s);
  }
  /** A rival on his own feet in a scene (A7, A9): art's drawRival poses him from the scene's time. */
  function drawRivalItem(ctx, it, px) {
    const q = it.ref, d = R.death, tr = R.turning, s = R._rv || (R._rv = {});
    s.t = R.tDraw; s.px = px; s.alt = num(q.alt, 0); drawInfo(s, it.k * it.kMul, it.z); s.facing = 1; s.speed = Math.max(150, num(R.scroll, 0)); s.flash = 0;
    if (d) { s.scene = 'betray'; s.sceneT = q.st; s.hitAt = q.hitAt; s.full = q.full; if (s._dq !== q || q.st < num(dget('SCENES.betray.awayAt', 3.4), 3.4)) { s._dq = q; s.dirX = projW(q.x, q.y, 0, PJ).sx - projW(R.runner.x, R.runner.y, 0, PJ2).sx; }   /* running off he crosses the road: he does not turn into his mirror picture */ s.killId = d.killId; s.rise = 0; }
    else { s.scene = 'join'; s.sceneT = tr ? tr.T : 0; s.kneelAt = winCfg('kneelAt', 0.3); s.riseAt = winCfg('riseAt', 1); s.joinAt = winCfg('joinAt', 1.6); s.rise = num(q.rise, 0); s.side = 1; s.killId = null; }
    if (!drawCall('drawRival', ctx, q.id, 0, 0, s)) { ctx.fillStyle = '#E0A040'; ctx.fillRect(-6, -56, 12, 56); }
  }
  function drawBossItem(ctx, b, px, a, it) {
    const s = b._s || (b._s = { uid: b.uid, seed: b.uid });
    drawInfo(s, it.k * it.kMul, it.z); s.br = b.breath || null;   // ANIM: the stream he breathes (foes.js drakonBreath)
    // a hit flashes the boss at 55% so a stream of hits never strobes; phase changes and the defeat flash fully
    s.art = b.art || null; s.t = R.tDraw; s.flash = b.flashT > 0.1 ? 1 : b.flashT > 0 ? 0.55 * clamp01(b.flashT / num(dget('JUICE.hitFlashSec', 0.06), 0.06)) : 0; s.hp = clamp01(b.hp / b.maxHp); s.anim = b.anim || null; s.facing = b.facing; s.telegraph = num(b.telegraph, 0);
    s.scale = num(b.scale, 1); s.phase = b.phase; s.attack = b.attack && b.duelMove && b.duelMove.id ? b.duelMove.id : b.attack; s.attackT = clamp01(num(b.attackT, 0)); s.thrall = clamp01(num(b.thrall, 1));
    s.goneRoad = num(b._gr, 0) > 0; s.mountGone = clamp01(num(b.mountGone, 0)); s.airborne = typeof b.airborne === 'number' ? clamp01(b.airborne) : (bossAirborne(b) ? 1 : 0);
    s.aimPt = null; if (b.aimXY && s.attack === 'swine_hex' && s.telegraph > 0) { projW(b.aimXY.x, b.aimXY.y, 8, PJ2); const k = Math.max(1e-4, it.k * it.kMul); s.aimPt = [(PJ2.sx - it.sx) / k, (PJ2.sy - it.sy) / k]; }
    s.enraged = !!b.enraged; s.vx = b.vx; s.escal = b.escal || null; s.pos = num(b.pos, R.leg); s.heads = b.heads; s.state = b.state; s.status = b.status;
    s.speed = num(R.scroll, 0); s.roadX = num(b.x, 438); s.roadY = num(b.y, 405); s.runX = num(R.runner.x, 288); s.runY = num(R.runner.y, 405);   // ANIM M1, M5: the steps follow the road; where he and the runner are, for what reaches out to him
    s.view = 'front'; s.lean = clamp(num(b.mvy, num(b.vy, 0)) / 300, -1, 1); s.depth = 1; s.alt = 0; s.px = px; s.alpha = 1; s.dim = !!(R.death && R.death.k);   // (dim: his mount waits behind the betrayal, in the shade)
    // the freed rider leaves the mount (drawn as its own leap item from then on)
    s.rider = riderOff() ? false : undefined;
    // BOSSES2 PA, A5: his form in this phase, and the scene that changes it (art draws the change from the kind and its time)
    s.mounted = b.mounted; s.mates = b.mates; s.shield = b.shield; s.helm = b.helm; s.fury = b.fury; s.liftK = S.lay && !S.lay.portrait ? 0.3 : 1; s.jumpK = s.liftK * shortPhone(0.4); s.form01 = num(b.form01, 1);   // (jumpK: how high his leaps may go: on a short phone they would end behind his name plate)
    { const c = R.cut; s.scene = c ? c.kind : null; s.sceneT = c ? cutTime(c, a) : 0; s.sceneCfg = c ? c.K : null; s.sceneCalm = !!(c && c.reduced); if (c && c.kind !== 'catchup' && s.sceneT > 0 && !c.reduced) s.form01 = clamp01((s.sceneT - num(c.data.sad, num(c.data.roar, num(c.data.hitAt, 0)))) / 0.3); }
    if (R.cut && R.cut.kind === 'catchup' && !R.cut.reduced && s.sceneT < num(R.cut.data.turnAt, 1.7)) { drawAheadItem(ctx, b, px, s); return; }
    s.roomL = num(b._roomL, 0); s.roomR = num(b._roomR, 0);
    s.final = !!b.final; { const P = bossPhaseList(b), p = P && P[clamp(num(b.phase, 0), 0, P.length - 1)]; s.look = (p && p.look) || null; s.entryT = num(b.entryT, 0); }
    // DUEL §1.2 / §3.10: the duel pose (core's 'hit' timer over foes's pose, never during armour) and the break
    const du = R.duel;
    if (du && du.phase !== 'off' && !b.defeated) {
      s.duelPose = num(b.hitT, 0) > 0 && !armoredNow(b) ? 'hit' : (num(b.broken, 0) > 0 ? 'broken' : (b.duelPose || 'idle'));
      s.hitT = num(b.hitT, 0) > 0 ? num(DU('hitPose.sec', 0.16), 0.16) - num(b.hitT, 0) : null;
      s.broken01 = num(b.broken, 0) > 0 ? clamp01(num(b.broken, 0) / num(DU('break.sec', 3), 3)) : 0;
      s.feint = num(b.feint01, 0);
    } else { s.duelPose = undefined; s.hitT = null; s.broken01 = 0; s.feint = 0; }
    if (R.victory && b.final && b.duelPose === 'broken') { s.duelPose = 'broken'; s.broken01 = 1; s.anim = null; }   // C3.7: down on one knee
    if (R.death && b.duelPose === 'victory') { s.duelPose = undefined; s.anim = 'victory'; }   // C1.4: he holds the road
    s.hound = b.linkN != null ? b.linkN % 2 : undefined;
    if (b.id === 'medea') drakonState(s, b);   // ANIM D1, D5
    s.hitI = num(b.hitI, 0); s.veil01 = b.defeated ? 0 : clamp01(num(b.veil01, 0));   // WORLDS C.1
    if (!drawCall('drawBoss', ctx, b.id, 0, 0, s)) {
      ctx.globalAlpha *= 1 - 0.9 * s.veil01;
      ctx.fillStyle = '#7B3FF2'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, -b.radius, b.radius, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5CF2D6'; ctx.beginPath(); ctx.arc(-b.radius * 0.35, -b.radius * 1.3, 5, 0, TAU); ctx.arc(b.radius * 0.35, -b.radius * 1.3, 5, 0, TAU); ctx.fill();
    }
    // ANIM: how far a live rig spans now, for its shadow on the road (drawGround runs first, so it reads the picture before this one). null = no live rig on the screen
    if (s.rigOut) { const q = S.bossRig = b._rig || (b._rig = { span01: 1, roll: 0, h01: 0 }); q.span01 = num(s.rigOut.span01, 1); q.roll = num(s.rigOut.roll, 0); q.h01 = clamp01(num(it.alt, 0) / 230); }
  }
  /** BOSSES2 PA, A3: the rival far ahead, seen from behind, running for Olympus. */
  function drawAheadItem(ctx, b, px, s0) {
    const s = b._as || (b._as = {}), k = num((bossDef(b.id) || EMPTY).footScale, 1.7);
    s.t = R.tDraw; s.flash = 0; s.facing = 1; s.onFoot = true; s.speed = Math.max(200, num(R.scroll, 0)); s.view = 'back'; s.lean = 0; s.depth = 1; s.alt = 0; s.alpha = 1; s.rim = 0; s.anim = 'run'; s.animT = 0; s.guard = false;
    s.runPhase = (num(R.phaseDraw, 0) + 0.4) % 1; s.px = px * k; drawInfo(s, num(s0 && s0.cssK, 1) * k, num(s0 && s0.z, 400));
    ctx.save(); ctx.scale(k, k);
    s.scene = 'ahead';
    if (!drawCall('drawRival', ctx, b.runnerId || b.id, 0, 0, s)) { ctx.fillStyle = '#5CF2D6'; ctx.fillRect(-8, -70, 16, 70); }
    ctx.restore();
  }
  /** The jump's height at the drawn moment. */
  function jumpZDraw() {
    const j = R && R.jump;
    if (!j || !j.on) return 0;
    if (j.fallT > 0) return j.z;
    const u = clamp01((num(R.tSim, R.t) - j.t0) / Math.max(0.05, JC('airSec', 0.5)));
    return 4 * JC('height', 58) * u * (1 - u);
  }
  /** One Shade: the ghost run, or its strike / cast while it attacks (PLAYTEST2 §1.3). */
  function drawShadeItem(ctx, it, px) {
    const sh = it.ref, i = num(it.ang, 0);
    const ss = sh._ds || (sh._ds = {});
    ss.t = R.tDraw; ss.flash = 0; ss.facing = 1; ss.onFoot = true; ss.speed = Math.max(150, num(R.scroll, 0)); ss.view = 'back'; ss.lean = clamp(num(R.runner.vy, 0) / 300, -1, 1) * 0.6;
    ss.depth = 1; ss.alt = 0; ss.px = px; ss.alpha = 1; ss.rim = 0; ss.runPhase = (num(R.phaseDraw, 0) + 0.5 + 0.17 * i) % 1; drawInfo(ss, it.k * it.kMul, it.z);
    // BOSSES2 A9: the one who has just joined is drawn nearly solid while the scene plays, then fades to a Shade's usual 0.55
    if (R.turning && !R.turning.final && R.turning.freed === sh.runnerId) sh.freshT = R.tDraw;
    if (sh.freshT != null) ss.alpha = 1 + 0.62 * clamp01(1 - (R.tDraw - sh.freshT) / 1.5);
    if (sh.atkT > 0) {
      ss.ghost = true; ss.anim = dget('REVEAL.runners.' + sh.runnerId + '.style', 'strike') === 'cast' ? 'cast' : 'strike';
      ss.animT = clamp01(1 - sh.atkT / Math.max(0.05, num(dget('SHADES.attackSec', 0.32), 0.32))); ss.step = num(sh.atkStep, 1);
    } else { ss.ghost = false; ss.anim = 'shade'; ss.animT = sh.riseT != null && sh.riseT < 1 ? clamp01(sh.riseT) : null; ss.step = 1; }
    sh.drawnAnim = ss.anim;
    if (!drawCall('drawRunner', ctx, sh.runnerId, 0, 0, ss)) { ctx.globalAlpha *= 0.55; ctx.fillStyle = '#5CF2D6'; ctx.fillRect(-6, -56, 12, 30); }
  }
  /** The runner on foot (DUEL §1.4): dash afterimages, the runner; the Turning's freed runner
   *  lands on foot at lateral +40 beside it. The item kind keeps the name K_CHARIOT. */
  /** ANIM P3, B2: the throw in his draw state: {special, w, tau: seconds since the shot left}. Before a shot that is sure to come (the button wants it, something is there to hit, its cooldown ends within the wind-up) tau is below 0. */
  const RACT = { special: false, w: null, tau: 0 };
  function runnerAct() {
    const r = R.runner, q = r.act, t = num(R.tDraw, R.t);
    if (q && q.t0 != null) { const u = t - q.t0; if (u > -0.05 && u < (q.special ? 0.31 : 0.2)) { RACT.special = q.special; RACT.w = q.w; RACT.tau = Math.max(0, u); if (r.actPre) { r.actPre.v = 0; r.actPre.t = t; } return RACT; } }
    const p = r.actPre || (r.actPre = { v: 0, t: t, special: false, w: null, hold: 0, lost: 0 }), dt = clamp(t - p.t, 0, 0.1); p.t = t;   /* ANIM: drawing only: how far the arm is drawn back; a target that goes lets it sink */
    let goal = 0;
    if (!(R.modal || R.cut || R.turning || !R.btn || S.reducedMotion || duelOnNow())) for (const kind of ['special', 'attack']) {
      const w = btnWeapon(kind), b = R.btn[kind], pre = kind === 'special' ? 0.12 : 0.07, left = w ? num(w.timer, 0) - Math.max(0, t - R.t) : 0;
      if (!w || !(left <= pre) || !(left > 0 || (p.v > 0 && p.w === w.id)) || !(num(w.cd0, 0) > 0.3)) continue;
      const n = kind === 'special' ? R.aimNextSp : R.aimNext, want = kind === 'attack' ? autoFireOn() || b.held || b.queued >= 0 : b.queued >= 0 || (autoFireOn() && !!(n && n.e));
      if (left > 0) p.hold = 0; else if ((p.hold += dt) > 0.25) continue;   // ready, but nothing goes out: the arm comes down
      if (want && n && !n.empty && (n.e ? !n.e.dead : (weaponDef(w.id) || EMPTY).archetype === 'pulse')) { goal = Math.max(p.w === w.id ? p.v : 0, 1 - Math.max(0, left) / pre); if (p.w !== w.id) { p.w = w.id; p.v = 0; } p.special = kind === 'special'; break; }
    }
    p.lost = goal > 0 ? 0 : p.lost + dt; if (goal > 0 || p.lost > 0.08) p.v += clamp(goal - p.v, -dt / 0.12, dt / (p.special ? 0.09 : 0.05));
    if (!(p.v > 0.02)) { p.v = 0; return null; }
    RACT.special = p.special; RACT.w = p.w; RACT.tau = -(1 - p.v) * (p.special ? 0.12 : 0.07) - 1e-4; return RACT;
  }
  function drawChariotItem(ctx, it, a, px, xray) {
    const r = R.runner;
    const tr = R.turning;
    const latMul = num(S.lay && S.lay.latMul, 1.15);
    // invulnerability blink (8 Hz after a Turning, 10 Hz after a hit): a pale tint pulse, never transparency, so the
    // hero stays solid and readable while it blinks (not during a dash's i-frames: the afterimages show those)
    let blinkFl = 0;
    const dashing = !!(R.duel && R.t < num(R.duel.dash.until, 0));
    if (r.invuln > 0 && r.invuln < 50 && !tr && !R.death && !dashing && !R.ultSeq && !(R.t < num(R.ultInvulnUntil, -1)) && !(R.duel && R.t < num(R.duel.dash.iUntil, 0))) { const hz = num(r.blinkHz, 10); if (Math.floor(R.t * hz * 2) % 2) blinkFl = flashesOn() ? 0.16 : 0.1; }
    const hitFl = Math.max(blinkFl, r.flashT > 0 ? 0.55 * clamp01(r.flashT / 0.12) : 0);
    const rim = xray ? 0 : num(ccfg('heroRimPx', 2.2), 2.2);
    const lean = clamp(num(r.vy, 0) / 300, -1, 1);
    const speed = Math.max(150, num(R.scroll, 0));
    const rs = R._rs || (R._rs = {});
    rs.t = R.tDraw; rs.flash = hitFl; rs.facing = 1; rs.onFoot = true; rs.speed = speed; rs.guard = false; rs.step = 1; rs.dashDir = 0;
    rs.view = 'back'; rs.lean = lean; rs.depth = 1; rs.alt = 0; rs.px = px; rs.alpha = 1; rs.rim = rim; drawInfo(rs, it.k * it.kMul, it.z);
    rs.tint = null; rs.relic = null; rs.gear = false;
    rs.aimUp = clamp01(num(r.aimUp, 0));   // BOSSES2 PB: 1 as a throw goes up at a flyer, back to 0 in 0.35 s
    // PLAYTEST1 §4.1: the interpolated run phase (16 frames + continuous body offsets in art)
    const ph = num(R.phaseDraw, 0);
    rs.runPhase = ph; rs.ultK = undefined; rs.ultU = undefined;
    if (R.prologue && R.prologue.scene) {
      if (!xray) proDrawHero(ctx, rs, px);
    } else if (R.death && R.death.phase !== 'card') {
      drawDeathRunner(ctx, it, rs, px, xray);
    } else if (R.modal && R.modal.type === 'handoff' && R.modal.data) {
      rs.anim = 'run'; rs.animT = 0;
      drawCall('drawRunner', ctx, R.modal.data.to, 0, 0, rs);
    } else {
      // relic look on the held weapons (DUEL §4.4)
      const wa = btnWeapon('attack'), wsp = btnWeapon('special');
      const va = wa && wa.variant ? (wa.variantDef || dget('VARIANTS.' + wa.variant, null)) : null;
      const vsp = wsp && wsp.variant ? (wsp.variantDef || dget('VARIANTS.' + wsp.variant, null)) : null;
      if (va || vsp) {
        const tn = R._tn || (R._tn = {}), rl = R._rl || (R._rl = {});
        tn.attack = va && va.tint ? va.tint.main : null; tn.special = vsp && vsp.tint ? vsp.tint.main : null;
        rl.attack = va ? va.decal || null : null; rl.special = vsp ? vsp.decal || null : null;
        rs.tint = tn; rs.relic = rl; rs.gear = !!R.prologue;
      }
      const anim = r.anim === 'ride' || r.anim === 'attack' ? 'run' : (r.anim || 'run');
      rs.act = xray || R.prologue ? null : runnerAct();   // ANIM B2
      rs.anim = anim; rs.animT = clamp01(r.animT / Math.max(0.05, animHold(r)));
      rs.step = num(r.animStep, 1);
      // ANIM P3, B12: a hit does not stop his legs (only a knock does), and between two blows of a duel he runs on; a shot is thrown on the run, by the live arm
      if (!R.prologue && !R.death && !R.ultSeq && !(jumpZDraw() > 0)) {
        const at = num(r.animT, 0), sw = anim === 'cast' ? 0 : Math.max(0.24, 0.4 * animHold(r) + 0.12), A = R._ra || (R._ra = { special: false, w: null, tau: 0, hurt: null });
        if (anim === 'hurt') { rs.anim = 'run'; A.hurt = clamp01(at / 0.4); A.special = false; A.w = null; A.tau = 0; rs.act = A; }
        else if ((anim === 'strike' || anim === 'leap') && wa && r.blow && at < r.blow.life && ownBlow()) { const B = ownBlow(), q = r.blow.s; rs.anim = 'run'; A.hurt = null; A.special = !!q.bLast; A.w = (q.bLast && B.last) || B.w || wa.id; A.tau = at - num(q.bLead, 0) + num(B.skip, 0); A.keep = B.keep !== false; rs.act = A; }   // RIVALS: his live arm strikes his own blow
        else if ((anim === 'cast' || anim === 'strike') && at >= sw && wa) { rs.anim = 'run'; A.hurt = null; A.special = false; A.w = wa.id; A.tau = at - sw + (anim === 'cast' ? 0 : 0.05); A.keep = anim !== 'cast'; rs.act = A; }
      }
      // PLAYTEST1 §5.1 / §5.3: the ultimate's 4 pose keys replace the run frames during the sequence
      const uq = R.ultSeq;
      if (uq) { rs.anim = 'ult'; rs.ultK = uq.k; rs.ultU = uq.u; }
      let mirror = false, lift = 0;
      if (anim === 'dash') { rs.dashDir = num(r.dashDir, 0); mirror = rs.dashDir < 0; }
      if (anim === 'guard') rs.guard = true;
      if (anim === 'leap' && r.leapT) lift = leapUp();
      // PLAYTEST2 item 13: the jump's height; hit tests never read it from here
      const jz = jumpZDraw();
      if (jz > 0) { lift = Math.max(lift, jz); if (rs.anim === 'jump') rs.animT = clamp01((num(R.tSim, R.t) - R.jump.t0) / Math.max(0.05, JC('airSec', 0.5))); }
      // dash afterimages: the runner's current frame at 60/40/20% at the last 3 positions, 50 ms apart (no new sprite)
      const ds = R.duel && R.duel.dash;
      if (dashing && ds && ds.trail && ds.trail.length && !xray) {
        const AL = dget('JUICE.duelRows.dash.afterimageAlpha', [0.6, 0.4, 0.2]) || [0.6, 0.4, 0.2];
        const as = R._as || (R._as = {});
        Object.assign(as, rs); as.rim = 0;
        for (let i = ds.trail.length - 1, n = 0; i >= 0 && n < 3; i--, n++) {
          const q = ds.trail[i];
          projW(q.x, q.y, 0, PJ2);
          as.alpha = num(AL[n], 0.2);
          ctx.save();
          ctx.translate((PJ2.sx - it.sx) / Math.max(0.01, it.k), (PJ2.sy - it.sy) / Math.max(0.01, it.k));
          if (mirror) ctx.scale(-1, 1);
          drawCall('drawRunner', ctx, R.runnerId, 0, 0, as);
          ctx.restore();
        }
      }
      ctx.save();
      if (lift) ctx.translate(0, -lift);
      if (mirror) ctx.scale(-1, 1);
      const worn = !!R.prologue && !xray;
      if (worn) proGear(ctx, 'back', rs, px, true, true);
      if (!drawCall('drawRunner', ctx, R.runnerId, 0, 0, rs)) { ctx.fillStyle = '#E0A040'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.fillRect(-6, -62, 12, 30); ctx.strokeRect(-6, -62, 12, 30); }
      if (worn) proGear(ctx, 'front', rs, px, true, true);
      ctx.restore();
      if (R.rise && !xray) drawRiseLight(ctx, px);
    }
  }
  /** C1.2: the column of light and its sparks (art's drawResurrect, else a plain gold column). */
  function drawRiseLight(ctx, px) {
    const q = R.rise, sec = num(dget('BOOM.riseSec', 1.4), 1.4), u = clamp01(q.t / sec);
    const s = R._rz || (R._rz = {});
    s.px = px; s.view = 'back'; s.t = R.tDraw; s.sec = sec; s.reduced = !!S.reducedMotion; s.depth = 1;
    if (drawCall('drawResurrect', ctx, 0, 0, u, s)) return;
    const al = clamp01(u / 0.12) * clamp01((0.75 - u) / 0.2);
    if (!(al > 0)) return;
    const g = ctx.createLinearGradient(0, -420, 0, 0);
    g.addColorStop(0, 'rgba(255,214,102,0)'); g.addColorStop(1, 'rgba(255,236,170,0.75)');
    ctx.save(); ctx.globalAlpha *= al; ctx.fillStyle = g; ctx.fillRect(-30, -420, 60, 424); ctx.restore();
  }
  const VICTIM = {};
  /** ANIM REPAIR (effects): beaten on the road. Thrown back by the blow, down on his knees, over on his side towards the middle of the road, where he lies in the dust. t: seconds since the blow; 9: he lies; -1..0: the light lifts him up again. */
  function roadFall(ctx, d, rs, t) {
    const sd = d.fallSide || (d.fallSide = R.runner.y > 405 ? -1 : 1), up = t < 0 ? smooth(clamp01(-t)) : 0, k = t < 0 ? 1 - up : clamp01((t - 0.46) / 0.24), red = !!S.reducedMotion;
    let rot = 0, dy = 0, sx = 1, sy = 1, dx = 0; rs.view = 'back';
    if (t >= 0 && t < 0.14) { rs.anim = 'hurt'; rs.animT = 0; dy = red ? 0 : -9 * Math.sin(t / 0.14 * Math.PI * 0.5); rot = -0.1 * sd * t / 0.14; }
    else if (t >= 0 && t < 0.46) { const u = clamp01((t - 0.14) / 0.12), v = Math.max(0, t - 0.26), q = red ? 0 : Math.exp(-v * 16) * Math.cos(v * 34) * (t > 0.26 ? 1 : 0); rs.anim = 'kneel'; rs.animT = 0; dy = red ? 0 : -9 * (1 - u * u); sy = 1 - 0.13 * q; sx = 1 + 0.08 * q; rot = sd * (-0.1 * (1 - u) + 0.16 * smooth(clamp01((t - 0.3) / 0.16))); }
    else {
      const v = t > 0 ? t - 0.7 : 0, b = red || v <= 0 ? 0 : Math.exp(-v * 9) * Math.sin(Math.min(Math.PI, v / 0.13 * Math.PI)); rs.anim = k < 0.62 ? 'kneel' : 'killed'; rs.animT = 0;
      rot = sd * (0.16 + 1.2 * k * (t < 0 ? 1 : k)) - sd * 0.1 * b; dy = -6 * k - 5 * b; dx = -sd * 14 * k;
    }
    d.lie01 = k; d.shadowX = dx + Math.sin(rot) * 40;
    ctx.save(); ctx.translate(dx, dy); if (rot) ctx.rotate(rot); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); drawCall('drawRunner', ctx, d.fromId, 0, 0, rs); ctx.restore();
    const pf = artOf('puff'); if (pf && t > 0 && t < 2) {   // dust where the knees land and all along him when he goes down
      const p1 = (t - 0.24) / 0.4, p2 = (t - 0.68) / 0.6;
      try {
        if (p1 > 0 && p1 < 1) for (let i = 0; i < 4; i++) { const a = i < 2 ? -1 : 1, q = i % 2; pf.call(G.ART, ctx, a * (15 + 9 * q + 20 * p1), 1 - 4 * p1 - q * 3, (6 + 2 * q) * Math.sin(Math.PI * Math.min(1, 0.25 + p1 * 0.75)), i, p1, 'dust'); }
        if (p2 > 0 && p2 < 1) for (let i = 0; i < 6; i++) { const f = i / 5, w = Math.max(0, p2 - 0.05 * (i % 3)); pf.call(G.ART, ctx, dx + sd * (4 + 92 * f + 10 * w * (f - 0.3)), 5 - 11 * w - (i % 2) * 2, (8 + 3 * (i % 3)) * Math.sin(Math.PI * Math.min(1, 0.22 + w * 0.78)), i + 5, w, 'dust'); }
      } catch (err) { warn('art.puff', err); }
    }
  }
  /** The fallen runner in every phase of a death: lying on the road, rising again, or at the boss's hands. */
  function drawDeathRunner(ctx, it, rs, px, xray) {
    const d = R.death, r = R.runner, p = d.phase;
    void it;
    if (d.kind === 'road') {
      if (p !== 'rise') { roadFall(ctx, d, rs, p === 'fall' ? d.t : 9); return; }
      const t = d.t, at = num(dget('BOOM.atSec', 0.8), 0.8), u = smooth(clamp01((t - 0.45) / Math.max(0.05, at - 0.45)));
      if (!xray) drawRiseLight(ctx, px);
      ctx.save();
      if (t < 0.45) { ctx.restore(); roadFall(ctx, d, rs, t < 0.28 ? 9 : -(t - 0.28) / 0.17); return; }
      else { d.lie01 = d.shadowX = 0; rs.anim = t < at ? 'victory' : 'run'; rs.animT = 0.5; rs.flash = t < at ? 1 - 0.7 * u : 0; ctx.translate(0, t < at ? -num(dget('BOOM.liftU', 26), 26) * u : 0); }
      drawCall('drawRunner', ctx, R.runnerId, 0, 0, rs);
      ctx.restore();
      return;
    }
    if (p === 'takeover') {
      if (d.t >= LEAP_SEC) { rs.anim = 'run'; rs.animT = 0; d.shadowK = 1; drawCall('drawRunner', ctx, d.toId, 0, 0, rs); }
      else if (d.t >= 0.3) d.shadowK = 0;
      if (d.t >= 0.3) return;
      rs.alpha = 1 - d.t / 0.3;
    }
    const K = d.K || EMPTY, live = p === 'kill' || p === 'defeat', t = live ? d.t : num(K.dur, 2), t01 = clamp01(t / Math.max(0.1, num(K.dur, 2)));
    const s = R._ks || (R._ks = {});
    s.px = px; s.view = 'back'; s.t = R.tDraw; s.victim = s.victimId = s.runnerId = d.fromId; s.bossId = d.bossId; s.hit01 = num(K.hitAt, 0.8) / Math.max(0.1, num(K.dur, 2)); s.reduced = !!S.reducedMotion; s.depth = 1; s.alpha = num(rs.alpha, 1);
    s.betray = false;
    if (d.k) {   // BOSSES2 PA, A7: where he stands beside the runner, in the runner's own units
      const q = d.k, a = projW(R.runner.x, R.runner.y, 0, PJ), ax = a.sx, ay = a.sy, ak = a.k || 1, p2 = projW(q.x, q.y, 0, PJ2);
      s.betray = true; s.side = q.side; s.full = q.full; s.hitSec = q.hitAt; q.rx = s.rx = (p2.sx - ax) / ak; s.ry = (p2.sy - ay) / ak; s.rk = num(q.kMul, 1.2) * (p2.k || 1) / ak;
      // the side he falls to is settled at the blow: the betrayer runs across the road after it. And how much picture there is on either side of him
      if (!q.away || (live && t < q.hitAt)) q.away = q.rx < 0 ? 1 : -1;
      const Z = Math.max(1, num(XF.Z, 1)), l = num(XF.fx, 0) * (1 - 1 / Z);
      s.away = q.away; s.roomL = (ax - l) / ak; s.roomR = (l + (S.cssW || 960) / Z - ax) / ak; s.roomB = (num(XF.fy, 0) * (1 - 1 / Z) + (S.cssH || 540) / Z - ay) / ak;
    } else { s.away = 0; s.roomL = s.roomR = s.roomB = 0; }
    if (!xray) drawCall('drawBossKill', ctx, d.killId, 'back', 0, 0, t01, s);
    const kv = artOf('killVictim');
    let v = null;
    if (kv) { try { v = kv.call(G.ART, d.killId, t01, s); } catch (err) { warn('art.killVictim', err); } }
    if (v && typeof v === 'object') Object.assign(VICTIM, { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, sil: null, silColor: null, anim: null, animT: 0, hide: false, view: null }, v);
    else {
      const w = Math.max(0, t - num(K.hitAt, 0.8));
      Object.assign(VICTIM, { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, sil: null, silColor: null, anim: null, animT: 0, hide: false, view: null });
      if (w > 0) { rs.anim = 'killed'; rs.animT = Math.min(d.final ? 0.72 : 1, w / 1.1); }
    }
    // his shadow goes with him: thrown off, sunk or faded away, he leaves no dark spot on the empty road
    d.shadowK = VICTIM.hide ? 0 : clamp01(num(VICTIM.alpha, 1)) * clamp01(1 - (Math.abs(num(VICTIM.dy, 0)) - 24) / 46) * (p === 'takeover' ? num(rs.alpha, 1) : 1);
    d.lie01 = clamp01((Math.abs(num(VICTIM.rot, 0)) - 0.3) / 0.9) * (Math.abs(num(VICTIM.rot, 0)) < 1.6 ? 1 : 0); d.shadowX = num(VICTIM.dx, 0) + (Math.abs(num(VICTIM.rot, 0)) < 1.6 ? Math.sin(num(VICTIM.rot, 0)) * 40 : 0);   // ANIM REPAIR (effects): it goes with him
    if (!VICTIM.hide && VICTIM.alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= clamp01(num(VICTIM.alpha, 1));
      ctx.translate(num(VICTIM.dx, 0), num(VICTIM.dy, 0));
      if (VICTIM.rot) ctx.rotate(VICTIM.rot);
      ctx.scale(num(VICTIM.sx, 1), num(VICTIM.sy, 1));
      if (VICTIM.sil) { rs.sil = VICTIM.sil; rs.silColor = VICTIM.silColor || null; rs.flash = Math.max(rs.flash, num(VICTIM.sil, 1) * (!VICTIM.silColor || /^#fff(fff)?$/i.test(VICTIM.silColor) ? 1 : 0.6)); }
      if (VICTIM.anim) { rs.anim = VICTIM.anim; rs.animT = num(VICTIM.animT, 0); } if (VICTIM.view) rs.view = VICTIM.view;
      drawCall('drawRunner', ctx, d.fromId, 0, 0, rs);
      rs.sil = null; rs.silColor = null; rs.view = 'back';
      ctx.restore();
    }
    if (!xray) drawCall('drawBossKill', ctx, d.killId, 'front', 0, 0, t01, s);
    void r;
  }
  /** The boom's ring on the road, in perspective (art's drawBoom gets the runner's screen point and scale). */
  function drawBoomRing(ctx) {
    const q = R.boom;
    if (!q) return;
    const c = CAM(), sec = num(dget('BOOM.sec', 0.5), 0.5), al = clamp01(1 - (q.t - sec * 0.6) / (sec * 0.4 + 0.25));
    const p = c.project(q.x, q.y, 0, PJ), s = R._bo || (R._bo = {});
    s.k = p.k; s.px = p.k * S.dpr * XF.Z; s.wx = q.x; s.wy = q.y; s.t = R.tDraw; s.reduced = !!S.reducedMotion; s.alpha = al;
    if (artOf('drawBoom')) {
      ctx.save(); ctx.translate(p.sx, p.sy); ctx.scale(p.k, p.k);
      const ok = drawCall('drawBoom', ctx, 0, 0, clamp01(q.t / (sec + 0.25)), q.r, s);
      ctx.restore();
      if (ok) return;
    }
    ctx.save();
    ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = al * (pass ? 0.95 : 0.4); ctx.strokeStyle = pass ? '#FFF6D0' : '#FFC83D'; ctx.lineWidth = pass ? 5 : 16;
      ctx.beginPath();
      let on = false;
      for (let i = 0; i <= 48; i++) {
        const a = i / 48 * TAU, x = q.x + Math.cos(a) * q.r, y = q.y + Math.sin(a) * q.r;
        const e = c.project(x, y, 0, PJ2);
        if (e.zr < num(S.lay && S.lay.zMin, 117) || e.vis <= 0) { on = false; continue; }
        if (on) ctx.lineTo(e.sx, e.sy); else { ctx.moveTo(e.sx, e.sy); on = true; }
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  /** A portal's colour mixed with white (k = the share of white): what fills the screen on the way in and out. */
  function paleOf(col, k) {
    const m = /^#([0-9a-f]{6})$/i.exec(col || '') || [0, '5CF2D6'], n = parseInt(m[1], 16);
    const f = (v) => Math.round(v + (255 - v) * k);
    return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
  }
  /** WORLDS D.3: the portal the runner has just left, on the road behind them; it slides off toward the camera. */
  function drawArrival(ctx) {
    const a = R.arrive, P = Array.isArray(dget('ARRIVAL.portal', null)) ? dget('ARRIVAL.portal') : [0, 1.3];
    if (S.reducedMotion || a.t < P[0] || a.t >= P[1]) return;
    const p = CAM().project(a.x - (num(R.scrollXDraw, R.scrollX) - a.sx), a.y, 0, PJ);
    if (p.vis <= 0) return;
    const u = clamp01((a.t - P[0]) / Math.max(0.1, P[1] - P[0]));
    ctx.save();
    // thin enough from the start that the runner in front of it is seen through it
    ctx.globalAlpha = 0.6 * (1 - u) * p.vis;
    const o = a.o || (a.o = { a: 1, color: a.portal.color, color2: a.portal.color2 });
    if (!drawCall('drawPortal', ctx, p.sx, p.sy, 120 * p.k, 190 * p.k, R.tDraw, o)) {
      ctx.fillStyle = a.portal.color || '#5CF2D6'; ctx.beginPath(); ctx.ellipse(p.sx, p.sy - 95 * p.k, 60 * p.k, 95 * p.k, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  /** C3.6: the gate at the end of the final stage, behind the boss. */
  function drawGate(ctx) {
    const w = worldRow();
    if (!w.finalGate || !finalStage(R.leg)) return;
    const x = gateX(), p = CAM().project(x, 405, 0, PJ);
    if (p.vis <= 0) return;
    const g = gateOf(), s = R._gt || (R._gt = {});
    s.x = x; s.dist = x - R.runner.x; s.sx = p.sx; s.sy = p.sy; s.k = p.k; s.px = p.k * S.dpr * XF.Z; s.t = R.tDraw;
    s.open01 = clamp01(num(g.open, 0)); s.portal01 = clamp01(num(g.portal, 0)); s.flicker01 = clamp01(num(g.flicker, 0)); s.night = 0; s.portal = w.portal || null; s.world = w.id;
    if (drawCall('drawFinalGate', ctx, w.finalGate, s)) return;
    // no art yet: two plain towers, a lintel, and the light behind
    ctx.save();
    ctx.translate(p.sx, p.sy); ctx.scale(p.k, p.k);
    ctx.fillStyle = '#3A3036'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
    [[-310, -340, 90, 340], [220, -340, 90, 340], [-220, -290, 440, 50]].forEach(q => { ctx.fillRect(q[0], q[1], q[2], q[3]); ctx.strokeRect(q[0], q[1], q[2], q[3]); });
    if (s.portal01 > 0) { ctx.globalAlpha = s.portal01 * (1 - s.flicker01); ctx.fillStyle = (w.portal && w.portal.color) || '#5CF2D6'; ctx.beginPath(); ctx.ellipse(0, -120, 130, 120, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (s.open01 < 1) { ctx.fillStyle = '#5A3A22'; const dw = 220 * (1 - s.open01 * 0.85); ctx.fillRect(-220, -240, dw, 240); ctx.fillRect(220 - dw, -240, dw, 240); }
    ctx.restore();
  }
  /** C1.4: the road loses its colour under the final defeat; the figures keep theirs (they are drawn after it). */
  function drawDrain(ctx) {
    const d = R.death;
    if (!d || !d.final) return;
    const u = clamp01(d.t / 0.5) * num(dget('FINAL_DEFEAT.drain', 0.45), 0.45), os = num(ccfg('overscan', 16), 16);
    ctx.save();
    ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = clamp01(u + 0.1); ctx.fillStyle = '#808080';
    ctx.fillRect(-os * 2, -os * 2, (S.cssW || 960) + 4 * os, (S.cssH || 540) + 4 * os);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = u * 0.5; ctx.fillStyle = '#140A10';
    ctx.fillRect(-os * 2, -os * 2, (S.cssW || 960) + 4 * os, (S.cssH || 540) + 4 * os);
    ctx.restore();
  }
  /** RESTYLE §1.6: at most 3 red chevrons (merged within 60 px) for rear, side and button-covered threats, plus incoming warnings. */
  const CHV = [];
  function drawRearChevrons(ctx) {
    const W0 = S.cssW || 960, H0 = S.cssH || 540;
    const CH = dget('CAMERA.chevron', EMPTY) || EMPTY;
    const max = num(CH.max, 3), merge = num(CH.mergePx, 60), edge = num(CH.edgePx, 40);
    const yf = CH.yFrac || EMPTY;
    const portrait = H0 > W0;
    const yRear = H0 * num(portrait ? yf.portrait : yf.landscape, portrait ? 0.62 : 0.66);
    // incoming spawn warnings from behind become rear chevrons too
    for (let i = 0; i < R.incoming.length; i++) {
      const inc = R.incoming[i];
      if (!inc.left) continue;
      const p = CAM().project(R.runner.x, num(inc.y, 405) >= num(V().roadTop, 300) ? inc.y : 405, 0, PJ);
      rearPush(p.sx, yRear, -Math.PI / 2);
    }
    CHV.length = 0;
    let nOccl = 0, nSide = 0;
    for (let i = 0; i < REAR_N && CHV.length < max * 3; i++) {
      let x = REAR[i * 3], y = REAR[i * 3 + 1], ang = REAR[i * 3 + 2];
      const occl = ang < -100;
      if (occl) ang += 1000;
      // the zoomed scene's point in plain screen space
      x = zx(x); y = zy(y);
      if (occl) { /* on the button cluster's top edge (already CSS px of the screen) */ x = REAR[i * 3]; y = REAR[i * 3 + 1]; }
      else if (Math.abs(ang + Math.PI / 2) < 0.01) { x = clamp(x, edge, W0 - edge); y = yRear; }
      else { x = ang > 1 ? edge : W0 - edge; y = clamp(y, H0 * 0.25, H0 * 0.85); }
      let merged = false;
      for (let j = 0; j < CHV.length; j += 3) if (Math.abs(CHV[j] - x) < merge && Math.abs(CHV[j + 1] - y) < merge) { merged = true; break; }
      if (merged) continue;
      if (CHV.length >= max * 3) break;
      CHV.push(x, y, ang);
      if (occl) nOccl++; else if (Math.abs(ang + Math.PI / 2) >= 0.01) nSide++;
    }
    // PLAYTEST1 §1.11: R.chevrons counts the rear ones (a threat behind the camera); the side ones (a foe beside the runner
    // off a narrow screen's edge) and the button-cluster markers (a foe under the buttons) are counted apart
    if (CHV.length) {
      R.chevrons = num(R.chevrons, 0) + CHV.length / 3 - nOccl - nSide;
      R.chevronsOccl = num(R.chevronsOccl, 0) + nOccl; R.chevronsSide = num(R.chevronsSide, 0) + nSide;
      S.chevronsDrawn = num(S.chevronsDrawn, 0) + CHV.length / 3;
    }
    for (let j = 0; j < CHV.length; j += 3) {
      const x = CHV[j], y = CHV[j + 1], ang = CHV[j + 2];
      if (drawCall('drawRearChevron', ctx, x, y, 26, R.t, ang)) continue;
      const pulse = 0.6 + 0.4 * Math.sin(R.t * TAU * num(CH.hz, 4));
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#FF2E88'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(13, 8); ctx.lineTo(0, 2); ctx.lineTo(-13, 8); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  const NUM_STYLE = {
    hit: ['#FFF4D6', 15], crit: ['#FFD23F', 21], poison: ['#7CFF6B', 13], burn: ['#FF9A3D', 13], heal: ['#6BE36B', 16],
    taken: ['#FF3B5C', 17], miss: ['#E8E4F0', 15], text: ['#FFF4D6', 14], coin: ['#FFC83D', 16],
  };
  /** Damage numbers at worldPoint -> project(x, lat, alt + 46 + h + rise), in screen px (zoomed and shaken with the scene). */
  function drawNumbers(ctx, a) {
    if (!R.nums.length) return;
    void a;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const W0 = S.cssW || 960;
    const big = W0 >= 700 ? 1.15 : 1;
    for (let i = 0; i < R.nums.length; i++) {
      const n = R.nums[i];
      const st = NUM_STYLE[n.style] || NUM_STYLE.hit;
      const k = n.t / n.life;
      const bd = n.on ? bodyOf(n.on.b) : null, p = bd ? onBody(bd, n.on.lat, n.on.up + 46 + num(n.rise, 0), PJ) : projS(n.x, n.y, 46 + num(n.h, 0) + num(n.rise, 0), PJ);   // ANIM D6
      if (p.vis <= 0) continue;
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      const pop = (n.style === 'crit' ? 1 + 0.35 * Math.max(0, 1 - k * 5) : 1) * num(n.k, 1);
      ctx.font = n.color ? Math.round(st[1] * pop * big) + 'px "Lilita One", "Arial Black", Arial, sans-serif' : '800 ' + Math.round(st[1] * pop * big) + 'px "Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = INK;
      // FIX round: a text label (HEART RESTORED!, IT GOT AWAY..., IMMUNE) is kept wholly on screen in screen space
      let tx = p.sx;
      if (n.style === 'text') {
        // clamp in device pixels (this layer may be under the camera zoom / overscan transform), then map back
        const hw = ctx.measureText(n.text).width / 2 + 8;
        try {
          const m = ctx.getTransform(), cv = ctx.canvas, cw = cv ? cv.width : W0;
          // the visible part of the canvas (a full-bleed canvas can run past the screen's edges), in device pixels
          let v0 = 0, v1 = cw;
          if (cv && HAS_DOM && typeof cv.getBoundingClientRect === 'function') {
            const rc = cv.getBoundingClientRect(), sc = rc.width > 0 ? cw / rc.width : 1, iw = window.innerWidth || rc.width;
            v0 = Math.max(0, -rc.left * sc); v1 = Math.min(cw, (iw - rc.left) * sc);
          }
          if (m && m.a > 0) {
            const dx = m.a * tx + m.c * p.sy + m.e, hwd = hw * m.a;
            const cdx = Math.max(v0 + hwd, Math.min(v1 - hwd, dx));
            tx += (cdx - dx) / m.a;
          } else tx = Math.max(hw, Math.min(W0 - hw, tx));
        } catch (err) { tx = Math.max(hw, Math.min(W0 - hw, tx)); }
      }
      ctx.strokeText(n.text, tx, p.sy);
      ctx.fillStyle = n.color || st[0];
      ctx.fillText(n.text, tx, p.sy);
    }
    ctx.restore();
  }
  function radialCanvas(key, inner, rgb) {
    const W0 = S.cssW || 960, H0 = S.cssH || 540;
    const ck = key + W0 + 'x' + H0;
    S.radials = S.radials || {};
    if (S.radials[key] && S.radials[key].k === ck) return S.radials[key].c;
    if (!HAS_DOM) return null;
    try {
      const c = document.createElement('canvas');
      // a square texture stretched to W x H: the vignette is an ellipse fitted to the screen, so on a tall phone it
      // stays at the edges instead of tinting the whole top and bottom (a circle sized by the short side did)
      c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      const cx = c.width / 2, cy = c.height / 2;
      const gr = g.createRadialGradient(cx, cy, Math.min(cx, cy) * inner, cx, cy, Math.hypot(cx, cy));
      gr.addColorStop(0, 'rgba(' + rgb + ',0)'); gr.addColorStop(1, 'rgba(' + rgb + ',1)');
      g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      S.radials[key] = { k: ck, c };
      return c;
    } catch (err) { return null; }
  }
  /** A soft gradient over the whole screen. Unsmoothed it looks the same (one step of it is under 1% of colour) and costs a third: a slow phone paid more for it than for the Drakon. */
  function softFull(ctx, c, x, y, w, h) { const q = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = !(S.phone && S.dpr < 1); ctx.drawImage(c, x, y, w, h); ctx.imageSmoothingEnabled = q; }
  function vignetteCanvas() { return radialCanvas('red', 0.55, '200,0,30'); }
  /** The low-HP vignette over the full W x H (RESTYLE §1.5 table). */
  function drawVignette(ctx) {
    const r = R.runner;
    const fr = num(dget('JUICE.lowHp.frac', 0.3), 0.3);
    if (!(r.hp < r.maxHp * fr) || r.hp <= 0 && R.ended) return;
    const k = 1 - r.hp / (r.maxHp * fr);
    const beat = 0.85 + 0.15 * Math.sin(R.t * TAU / num(dget('JUICE.lowHp.heartbeatSec', 0.8), 0.8));
    const c = vignetteCanvas();
    if (!c) return;
    const os = num(ccfg('overscan', 16), 16), W0 = S.cssW || 960, H0 = S.cssH || 540;
    ctx.globalAlpha = clamp01(k) * num(dget('JUICE.lowHp.vignetteMax', 0.5), 0.5) * beat;
    softFull(ctx, c, -os, -os, W0 + 2 * os, H0 + 2 * os);
    ctx.globalAlpha = 1;
  }
  /** The HUD's lettering (index.html --hud), so a caption on the canvas matches the banners in the page. */
  const CAPFONT = 'px "Lilita One", "Arial Black", Arial, sans-serif';
  function drawBannersAndCaptions(ctx) {
    // the UI's cards (level-up, boss intro, hand-off, pause) cover the middle of the screen: no in-world text under them
    if (R.modal) return;
    const W0 = S.cssW || 960, H0 = S.cssH || 540;
    const uiHasBanners = hasHook('onEvent');
    let row = 0;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const top = Math.max(96, H0 * 0.14);
    for (let i = 0; i < R.banners.length; i++) {
      const b = R.banners[i];
      const k = b.t / b.life;
      if (b.kind === 'duel') {
        // DUEL §3.11: BREAK! / CLASH! / PERFECT! / INTERRUPTED!, core canvas banners centred at 0.36·H, a quick pop
        const pop = k < 0.12 ? 0.6 + 0.55 * (k / 0.12) : k < 0.2 ? 1.15 - 0.15 * ((k - 0.12) / 0.08) : 1;
        ctx.globalAlpha = clamp01(k > 0.75 ? (1 - k) / 0.25 : 1);
        const sz = Math.round((W0 < 700 ? 30 : 40) * pop);
        ctx.font = sz + CAPFONT;
        const yb = H0 * num(dget('DUEL.banners.y', 0.36), 0.36);
        ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.strokeText(b.text, W0 / 2, yb);
        ctx.fillStyle = b.color || '#FFD23F'; ctx.fillText(b.text, W0 / 2, yb);
        continue;
      }
      const mine = b.kind === 'caption' || b.kind === 'name';
      if (uiHasBanners && !mine) continue;
      const al = k < 0.12 ? k / 0.12 : k > 0.8 ? (1 - k) / 0.2 : 1;
      ctx.globalAlpha = clamp01(al);
      const big = b.kind === 'caption' || b.kind === 'thrall' || b.kind === 'warn';
      let size = b.kind === 'whisper' ? 15 : big ? (W0 < 700 ? 22 : 30) : 20;
      ctx.font = (b.kind === 'whisper' ? 'italic ' : '') + size + CAPFONT;
      const tw = ctx.measureText(b.text).width;
      if (tw > W0 - 24) { size = Math.max(11, Math.floor(size * (W0 - 24) / tw)); ctx.font = (b.kind === 'whisper' ? 'italic ' : '') + size + CAPFONT; }
      // BOSSES2 PA: on a phone held sideways under the runner, so the words never cover a face; upright too for a final boss and for a rival who calls his mount or flies into a rage (b.low): he fills the upper half
      const y = b.kind === 'caption' ? (W0 > H0 && H0 < 500 ? H0 * 0.91 : b.low && H0 > W0 ? Math.min(H0 * 0.845, H0 - 128) : H0 * 0.27) : top + row * 34;
      if (b.kind !== 'caption') row++;
      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText(b.text, W0 / 2, y);
      ctx.fillStyle = b.kind === 'thrall' ? '#5CF2D6' : b.kind === 'warn' ? '#FF2E88' : b.kind === 'whisper' ? '#FFF4D6' : '#FFD23F';
      ctx.fillText(b.text, W0 / 2, y);
    }
    if (R.nameCard) {
      const n = R.nameCard;
      const k = n.t / n.life;
      ctx.globalAlpha = clamp01(k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1);
      let size = W0 < 700 ? 24 : 34;
      ctx.font = size + CAPFONT;
      const tw = ctx.measureText(n.text).width;
      if (tw > W0 - 24) { size = Math.max(12, Math.floor(size * (W0 - 24) / tw)); ctx.font = size + CAPFONT; }
      ctx.lineWidth = 6; ctx.strokeStyle = INK;
      const y = H0 * 0.28;
      ctx.strokeText(n.text, W0 / 2, y);
      ctx.fillStyle = '#FFD23F'; ctx.fillText(n.text, W0 / 2, y);
    }
    ctx.restore();
  }
  /** Behind the takeover card the road darkens a little (never a letterbox). */
  function drawCardShade(ctx) {
    const W0 = S.cssW || 960, H0 = S.cssH || 540, os = num(ccfg('overscan', 16), 16);
    ctx.fillStyle = 'rgba(8,6,14,' + num(dget('HANDOFF.skyDarken', 0.4), 0.4).toFixed(3) + ')';
    ctx.fillRect(-os, -os, W0 + 2 * os, H0 + 2 * os);
  }

  /* ================================================================== the frame loop (fixed step, interpolated render) */
  function frame(ts) {
    S.raf = HAS_DOM ? requestAnimationFrame(frame) : 0;
    const c0 = nowMs();
    frameBody(ts);
    frameCost(nowMs() - c0);
  }
  /** PLAYTEST1 §4.3: the in-page frame cost (the frame body), in a ring of PERF.frameCostRing (tests read it). */
  function frameCost(ms) {
    const n = Math.max(60, Math.floor(num(dget('PERF.frameCostRing', 1200), 1200)));
    const F = S.frameCostMs || (S.frameCostMs = new Float32Array(n));
    F[S.frameCostI % F.length] = ms;
    S.frameCostI = num(S.frameCostI, 0) + 1;
    if (ms >= 0 && ms < 1000) { S.perf.costSum = num(S.perf.costSum, 0) + ms; S.perf.costN = num(S.perf.costN, 0) + 1; }
    if (S.dprProbe) dprProbeTick(ms);
  }
  function frameBody(ts) {
    const now = num(ts, nowMs());
    let realDt = S.lastNow ? (now - S.lastNow) / 1000 : 1 / 60;
    S.lastNow = now;
    if (!(realDt > 0)) realDt = 0;
    const frameMs = realDt * 1000;
    realDt = Math.min(realDt, 0.1);
    // PLAYTEST1 §4.2 test hook: a uniform display clock with a forced alternating 0 / 2 sim-step pattern
    if (S.jitterN > 0) realDt = STEP / Math.max(0.1, S.debugSpeed);
    perfTrack(frameMs, realDt);
    refreshSettings(realDt);
    S.clock += realDt;
    let alpha = 1;
    if (R && !R.ended) {
      // RESTYLE §4.2: juice decays in real time every frame, modal or not; the camera follows in real time
      safe('juiceFrame', juiceFrame, null, realDt);
      if (R.bossIntroT < 99 && !(R.duel && R.duel.phase === 'intro')) R.bossIntroT += realDt;
      if (R.hitstop > 0 && !R.modal) R.hsActiveT += realDt;
      R.frameT = num(R.frameT, 0) + realDt;
      S.acc += S.simHold ? 0 : realDt * S.debugSpeed;
      const maxSteps = 5 * Math.max(1, Math.ceil(S.debugSpeed));
      let n = 0;
      if (S.jitterN > 0) {
        // even frames: no step; odd frames: two (the time is kept in acc, so the render extrapolates the held frame)
        const want = S.jitterN % 2 ? 2 : 0;
        S.jitterN--;
        while (n < want && S.acc >= STEP * 0.5) { safe('step', step, null, STEP); n++; if (!R || R.ended) break; S.acc -= STEP; }
        alpha = clamp(S.acc / STEP, 0, 2);
      } else {
        while (S.acc >= STEP && n < maxSteps) {
          safe('step', step, null, STEP);
          n++;
          if (!R || R.ended) break;
          S.acc -= STEP;
        }
        if (n >= maxSteps) S.acc = 0;
        alpha = clamp01(S.acc / STEP);
      }
      S.lastSteps = n;
      if (S.warmQ) warmTick();
      if (R && (R.modal || (R.prologue && R.prologue.hold))) alpha = 1;
      if (R && R.modal) dprStepAtModal();
    } else {
      S.idleT += realDt;
      S.idleScroll += realDt * 120;
      dprProbeMaybe();
    }
    // §4.2: the camera follows in real time, but toward the interpolated runner point (so it moves with the drawn runner)
    if (R && !R.ended) {
      const r = R.runner, cs = S._camStub || (S._camStub = { x: 0, y: 0 });
      cs.x = ip(r, Math.min(1, alpha), 'x'); cs.y = ip(r, Math.min(1, alpha), 'y'); cs.duelCam = R.duelCam;
      try { CAM().update(cs, realDt); } catch (err) { warn('CAM.update', err); }
    }
    S.lastAlpha = alpha;
    // a frozen world under a card or pause modal is drawn once, then not redrawn every frame (on a phone with a
    // software canvas the full-screen raster is the frame cost); any juice still settling, a resize or a new modal
    // draws again
    const m = R && !R.ended ? R.modal : null;
    const still = !!m && (m.type === 'levelup' || m.type === 'pause') && !(R.trauma > 0.001) && Math.abs(num(R.zoom, 1) - 1) < 1e-3 &&
      !(R.flash > 0) && !(R.hurtEdge > 0) && !R.zoomHold;
    const cv = S.canvas;
    const key = still && cv ? cv.width + 'x' + cv.height : '';
    if (still && S.stillModal === m && S.stillKey === key) return;
    safe('render', render, null, alpha);
    S.stillModal = still ? m : null; S.stillKey = key;
  }
  /** Adaptive caps and the phone DPR drop (DESIGN §6.4, CONTRACT perf rules). */
  function perfTrack(ms, dt) {
    const P = S.perf;
    if (ms > 0 && ms < 1000) { P.sum += ms; P.n++; }
    P.t += dt;
    P.fpsN++; P.fpsT += dt;
    if (P.fpsT >= 0.5) { S.fps = Math.round(P.fpsN / P.fpsT); P.fpsN = 0; P.fpsT = 0; }
    const C = dget('CAPS.enemies', EMPTY);
    const win = num(C.downWindowSec, 2);
    if (P.t >= win && P.n > 0) {
      const gap = P.sum / P.n;
      // A display that refreshes slowly (iOS Low Power Mode holds pages at 30 fps; so do some battery savers) gives long
      // gaps between frames on a phone that is not slow at all. Without this such a display stepped the picture down to
      // 0.75 and cut the enemy cap in every run. The display's own pace (S.dispMs) is read off the menus, where the
      // frame's work is a small share (PERF.dispCostShare) of the gap, so the gap there is the display's; in a run the
      // gap is then judged against that pace (a run that keeps up with a 30 fps display counts as 16.7 ms).
      const cost = num(P.costN, 0) > 0 ? num(P.costSum, 0) / P.costN : -1;
      P.costSum = 0; P.costN = 0;
      const hid = HAS_DOM && document.hidden;
      if (!hid && (!R || R.ended) && cost >= 0 && gap > 6 && gap < 70 && cost < num(dget('PERF.dispCostShare', 0.3), 0.3) * gap) S.dispMs = gap;
      const disp = num(S.dispMs, 0);
      const avg = disp > 20 ? gap * 16.7 / disp : gap;
      P.sum = 0; P.n = 0; P.t = 0;
      S.lastAvgMs = avg; S.lastGapMs = gap; S.lastCostMs = cost;
      const hidden = HAS_DOM && document.hidden;
      P.sinceDprDown += win;
      if (!hidden && R && !R.ended && !R.modal) {
        // desktop: a slow window first steps the canvas resolution down (2 -> 1.5 -> 1, at most once a window) and
        // cuts the enemy cap only once it is at 1; phones keep their own one-way rule below
        if (avg > num(C.downFrameMs, 20)) {
          if (!S.phone && S.dpr > 1) {
            S.dprDyn = S.dpr > 1.5 ? 1.5 : 1; applyDpr();
            S.dprChanges++; P.sinceDprDown = 0;
          } else S.enemyCap = Math.max(num(C.floor, 30), S.enemyCap - num(C.downStep, 10));
          P.upT = 0; P.dprUpT = 0;
        } else if (avg < num(C.upFrameMs, 15)) {
          P.upT += win;
          if (P.upT >= num(C.upEverySec, 5)) { P.upT = 0; S.enemyCap = Math.min(S.enemyCapBase, S.enemyCap + num(C.upStep, 5)); }
        } else P.upT = 0;
        // one notch back up after 15 s of windows under 12 ms, and never within 60 s of a step down (no oscillation:
        // at most 2 changes a minute)
        if (!S.phone && S.dprDyn != null && S.dprDyn < num(dget('PERF.dprCap', 2), 2)) {
          if (avg < num(dget('PERF.dprUpFrameMs', 12), 12)) P.dprUpT += win; else P.dprUpT = 0;
          if (P.dprUpT >= num(dget('PERF.dprUpSec', 15), 15) && P.sinceDprDown >= num(dget('PERF.dprHoldSec', 60), 60)) {
            P.dprUpT = 0;
            const cap = num(dget('PERF.dprCap', 2), 2);
            S.dprDyn = S.dprDyn < 1.5 ? Math.min(cap, 1.5) : cap;
            applyDpr(); S.dprChanges++;
          }
        }
      }
      const slowPhone = avg > num(dget('PERF.phoneFrameMs', 18), 18);
      if (S.phone && phoneDprFixed()) {
        // fixer (verify6 perf): the title probe measures only the cheap idle scene, so a slow phone settled at 1.5 and
        // then ran duels, the ultimate and crossfades at ~12-20 fps with no way down. In a run, two slow windows in a
        // row (or one very slow window, > 2x phoneFrameMs) now step the DPR down one notch at once (1.5 -> 1 -> 0.75,
        // at most PERF.maxRunStepDowns a run); the window after a step is a grace window (its sprite re-render);
        // never back up mid-run.
        const grace = P.sinceDprDown < 2 * win - 1e-6;
        if (slowPhone && !hidden && R && !R.ended && !grace) {
          S.phoneSlowN++;
          const verySlow = avg > 2 * num(dget('PERF.phoneFrameMs', 18), 18);
          if (S.phoneSlowN >= 2 || verySlow) { S.phoneSlowN = 0; if (dprStepNow()) P.sinceDprDown = 0; }
        } else if (!slowPhone) S.phoneSlowN = 0;
      } else if (S.phone && !S.lowDpr && slowPhone && !hidden) { S.lowDpr = true; S.phoneStep = 0; S.phoneSlowN = 0; applyDpr(); P.sinceDprDown = 0; }
      else if (S.phone && S.lowDpr && !hidden && R && !R.ended && !R.modal) {
        // further notches (1.5 -> 1 -> 0.75): two slow windows in a row per notch; one notch back up after 15 s of
        // windows under 12 ms and at least 60 s since the last step down (no oscillation)
        if (slowPhone) {
          S.phoneSlowN++; P.dprUpT = 0;
          // fixer: an optional floor for duels (PERF.duelDprFloor, off by default): each notch re-renders the sprite
          // set mid-fight, but on the 4x-throttled phone profile the 0.75 notch is what keeps the duel in budget
          const nextDpr = num(phoneDprSteps()[S.phoneStep + 1], 0);
          const duelFloor = duelOnNow() && nextDpr < num(dget('PERF.duelDprFloor', 0), 0);
          if (S.phoneSlowN >= 2 && S.phoneStep < phoneDprSteps().length - 1 && !duelFloor) { S.phoneStep++; S.phoneSlowN = 0; applyDpr(); S.dprChanges++; P.sinceDprDown = 0; }
        } else {
          S.phoneSlowN = 0;
          if (S.phoneStep > 0) {
            if (avg < num(dget('PERF.dprUpFrameMs', 12), 12)) P.dprUpT += win; else P.dprUpT = 0;
            if (P.dprUpT >= num(dget('PERF.dprUpSec', 15), 15) && P.sinceDprDown >= num(dget('PERF.dprHoldSec', 60), 60)) { P.dprUpT = 0; S.phoneStep--; applyDpr(); S.dprChanges++; }
          }
        }
      }
    }
  }

  /* ================================================================== the world object (CONTRACT world API, plus the extensions weapons.js and foes.js look for) */
  (function buildWorld() {
    const VV = V();
    Object.assign(W, {
      t: 0, dt: STEP, time: 0, distance: 0, leg: 1, level: 1, charLevel: 1, view: VV, lanes: VV.lanes || [335, 405, 475],
      rng: Math.random, runner: newRunner(), enemies: [], boss: null, projectiles: [], enemyShots: [], hostileShots: [], enemyProjectiles: [],
      allies: [], pickups: [], telegraphs: [], zones: [], rings: [], chain: [], metRunners: [], met: [],
      scrollSpeed: 0, roadScroll: 0, roadSpeed: 0, inHandoff: false, handoff: false, frozen: false, stage: 'road', coins: 0, kills: 0, turnings: 0,
      difficulty: { hp: 1, damage: 1, speed: 1, budget: 1 },
    });
    // queries
    W.nearest = function (x, y, range, filter) { return R ? nearest(x, y, range, filter) : null; };
    W.inRadius = function (x, y, r, filter) { return R ? inRadius(x, y, r, filter) : []; };
    W.inLine = function (x1, y1, x2, y2, width, filter) { return R ? inLine(x1, y1, x2, y2, width, filter) : []; };
    W.strongest = function (range) { return R ? strongest(range) : null; };
    W.random = function (range) { return R ? randomEnemy(range) : null; };
    W.randomEnemy = W.random;
    W.densest = function (x, y, range, cell) { return R ? densest(x, y, range, cell) : null; };
    W.duelThreat = function (x, y) { return R ? duelThreat(x, y) : null; };
    W.duelSafeDir = function () { return R ? duelSafeDir() : { dx: -1, dy: 0 }; };
    W.dangerAt = function (x, y) { return R ? dangerScore(num(x, R.runner.x), num(y, R.runner.y), dget('AUTOPILOT.danger', EMPTY) || EMPTY, null) : 0; };
    // actions
    W.addProjectile = function (p) { if (!p || !R) return p; if (p.hostile) return enemyShot(p); return addPlayerProjectile(p, W); };
    W.startCut = function (b, sc) { const impl = bossImpl(b); return !!(R && b && sc) && startCut(sc.kind, b.id, { onEnd: () => { if (impl && impl.afterCut) impl.afterCut(b, W); } }); };   // BOSSES2 PA, A2
    W.damage = function (e, amount, opts) { return R ? dealDamage(e, amount, opts, R.runner.stats, W) : 0; };
    W.heal = function (amount, src) {   // BOSSES2 PB: healLog() says where health came from
      const got = R ? healRunner(amount) : 0;
      if (got > 0) { const L = R.healBy || (R.healBy = {}), k = String(src || 'other'); L[k] = (L[k] || 0) + got; }
      return got;
    };
    W.shield = function (amount, sec) { if (R) shieldRunner(amount, sec); };
    W.addEffect = function (kind, x, y, s) { return R ? addEffect(kind, x, y, s) : null; };
    W.addAlly = function (a) { return R ? addAlly(a, W) : a; };
    W.sfx = function (name, opts) { sfx(name, opts); };
    // foes.js shakes the world when a boss attack lands (a.shake, default 0.6): >= 0.3 plays the bossSlam row
    W.shake = function (amount) {
      if (!R) return;
      const v = num(amount, 0.2);
      if (v >= 0.3 && R.boss && !R.boss.dead) bossSlam(v);
      else addTrauma(v);
    };
    // BOSSES2 PB, B7.1: the layer gate of dealDamage, for the three things that touch an enemy without damage
    W.applyStatus = function (e, st, o) { if (!R || !e || e.dead || !canHit(hitLayer(o, e), e, o && o.follow)) return 0; applyStatus(e, st, (o && o.source) || 'weapon', R.runner.stats, W); return 1; };
    W.push = function (e, kx, ky, o) { if (!R || !e || e.dead || e.isBoss || !canHit(hitLayer(o, e), e, o && o.follow)) return 0; applyKnock(e, { x: num(kx, 0), y: num(ky, 0) }, R.runner.stats); return 1; };
    W.pig = function (e, o) { return R && e && canHit(hitLayer(o, e), e, o && o.follow) ? pigify(e, (o && o.source) || 'swine_wand', o) : false; };
    /** Where a flyer's body is: its place across the road and its height over it. */
    W.airOf = function (e) {
      if (!e) return null;
      const w = wpt(num(e.x, 0), num(e.y, 405), e.groundY == null ? undefined : e.groundY);
      return { lat: w.lat, alt: (w.alt > 0 ? w.alt : num(e.alt, 0)) + num(e.radius, 16) * 0.8 };
    };
    W.aimNext = null; W.aimNextSp = null;
    W.jumpZ = function () { return R && R.jump && R.jump.on ? num(R.jump.z, 0) : 0; };
    W.dropCoins = function (x, y, n) { if (R && n > 0) coinBurst(num(x, R.runner.x), num(y, R.runner.y), n, 'other'); };
    W.spawnPickup = function (kind, x, y, value, o) { return R ? spawnPickup(kind, x, y, value, o) : null; };
    W.dropPickup = W.spawnPickup;
    W.addPickup = function (p) { return R && p ? spawnPickup(p.kind || 'coin', p.x, p.y, p.value, p) : null; };
    W.reelPickups = function (x, y, r) { return reelPickups(x, y, r); };
    W.vacuumPickups = W.reelPickups;
    W.addCoins = function (n) { if (R && n > 0) addCoins(n, 'other'); };
    W.holdCoins = function (n) { if (R && R.boss) R.boss.heldCoins = Math.max(0, Math.min(num(n, 0), Math.floor(R.coins))); };   // on the boss: gone with him, whoever wins
    /** A blow of the boss that hits himself (the smith's tripod): a share of his full health, never past the end of this half. */
    W.bossSelfHit = function (e, frac, poise) {
      if (!R || !e || e.dead || e.defeated || !(frac > 0)) return 0;
      const dmg = Math.min(num(e.maxHp, 0) * frac, Math.max(0, e.hp - Math.max(1, phaseFloor(e))));
      e.hp -= dmg; e.flashT = num(dget('JUICE.bossFlashSec', 0.06), 0.06); squashHit(e, dmg);
      damageNumber(e.x, e.y, dmg, 'crit', null, num(e.radius, 16) * 1.2, e);
      poiseHit(e, num(poise, 0), true);
      return dmg;
    };
    W.addXp = function (n) { if (R && n > 0) addXp(n); };
    W.setInvuln = function (sec) { if (R) R.runner.invuln = Math.max(num(R.runner.invuln, 0), num(sec, 0)); };
    W.removeShot = function (p) { if (p) { p.dead = true; p.life = 0; } };
    W.clearEnemyShots = function (x, y, r) { return clearEnemyShots(x, y, r); };
    W.floatText = function (text, x, y, style) { if (R) floatText(text, x, y, style); };
    W.addBuff = function (b) { return addBuff(b); };
    W.pauseSpawns = function (sec) { if (R) R.dir.pauseT = Math.max(R.dir.pauseT, num(sec, 0)); };
    W.cfg = W.runConfig = W.config = null;
    // hostile systems (foes.js)
    W.enemyShot = function (p) { return R ? enemyShot(p) : p; };
    W.telegraph = function (tg) { return R ? telegraph(tg) : tg; };
    W.enemyZone = function (z) { return R ? enemyZone(z) : z; };
    W.enemyRing = function (rg) { return R ? enemyRing(rg) : rg; };
    W.hitArea = function (shape, params, damage, opts) { return R ? hitArea(shape, params, damage, opts) : false; };
    W.hurtRunner = function (amount, source, opts) { return R ? hurtRunner(amount, source, opts) : null; };
    W.pushRunner = function (dx, dy, sec) { if (R) pushRunner(dx, dy, sec); };
    W.spawnEnemy = function (id, x, y, opts) { return R ? spawnEnemyAt(worldForm(id), x, y, Object.assign({ noBudget: true }, opts || {})) : null; };
    // PLAYTEST1 §6.2: the hold-to-aim state (null, or {on, ang, lock, dirX, dirY, range}) for the ATTACK weapon, its range, +x
    W.aim = null;
    W.aimRange = function (w) { return R ? aimRangeOf(w) : num(AIMC('rangeDefault', 520), 520); };
    W.fwd = 1;
  })();

  /* ================================================================== debug API (DESIGN §17) */
  function screenId() {
    try { if (G.UI && typeof G.UI.screen === 'function') { const s = G.UI.screen(); if (s) return s; } } catch (err) { /* fall through */ }
    if (!R) return 'title';
    if (R.ended) return 'results';
    if (R.modal) return R.modal.type;
    return 'run';
  }
  function getState() {
    const run = !!(R && !R.ended);
    const b = R && R.boss && !R.boss.dead ? R.boss : null;
    const st = {
      running: run, paused: !!(R && R.modal), screen: screenId(), fps: S.fps,
      distance: R ? Math.floor(R.distance) : 0, leg: R ? R.leg : 0, runnerId: R ? R.runnerId : null,
      hp: R ? Math.round(R.runner.hp * 10) / 10 : 0, maxHp: R ? Math.round(R.runner.maxHp) : 0, level: R ? R.level : 0, xp: R ? Math.floor(R.xp) : 0, coins: R ? Math.floor(R.coins) : 0,
      enemies: R ? countEnemies() : 0, bossId: b ? b.runnerId : null, bossHp: b ? Math.max(0, Math.round(b.hp)) : 0, bossMaxHp: b ? Math.round(b.maxHp) : 0,
      bossPhase: b ? b.phase : null, bossAirborne: b ? bossAirborne(b) : false, plannedBossId: R ? R.plannedBoss : null,
      inHandoff: !!(R && (busySeq() || (R.modal && R.modal.type === 'handoff'))),
      chain: R ? R.chain.slice() : [], weapons: {}, blessings: {}, shades: R ? R.shades.map(s2 => s2.runnerId) : [],
      // extras
      stage: R ? R.stage : null, modal: R && R.modal ? R.modal.type : null, turningT: R && R.turning ? Math.round(R.turning.T * 100) / 100 : null,
      kills: R ? R.kills : 0, turnings: R ? R.turnings : 0, timeSec: R ? Math.round(R.timeSec) : 0, legRoad: R ? Math.floor(R.legRoad) : 0, legLength: R ? R.legLen : 0,
      ability: R && R.ability ? { id: R.ability.id, charge: Math.round(R.ability.charge * 100) / 100, active: !!R.ability.active } : null,
      rerolls: R ? R.rerolls : 0, revives: R ? R.revives : 0, autopilot: R ? !!R.autopilot : !!S.autopilotPref, god: S.god, speed: S.debugSpeed,
      projectiles: R ? R.pshots.length : 0, enemyShots: R ? R.eshots.length : 0, pickups: R ? R.pickups.length : 0, allies: R ? R.allies.length : 0, effects: R ? R.fx.length : 0,
      enemyCap: S.enemyCap, ended: !!(R && R.ended), result: R && R.result ? R.result : null, seed: R ? R.seed : null,
      biome: R && R.biome ? R.biome.id : null, offersQueued: R ? R.offers.length : 0, broken: Object.keys(BROKEN),
      x: R ? Math.round(R.runner.x) : 0, y: R ? Math.round(R.runner.y) : 0, view: { w: V().w, h: V().h, top: V().top || 0, dpr: S.dpr, phoneStep: S.phoneStep, lowDpr: S.lowDpr, phone: S.phone, avgMs: Math.round(num(S.lastAvgMs, 0)) },
    };
    if (R) {
      for (let i = 0; i < R.weapons.length; i++) { const w = R.weapons[i]; st.weapons[w.evolved && w.evoId ? w.evoId : w.id] = w.level; }
      for (const k in R.blessings) if (R.blessings[k] > 0) st.blessings[k] = R.blessings[k];
    }
    // RESTYLE §6.7
    st.healed = R ? healedOut() : { boss: 0, pickup: 0 }; st.bossesBeaten = R ? R.beaten.length : 0; st.revivesUsed = R ? num(R.revivesUsed, 0) : 0;
    st.hearts = R ? R.hearts : 0; st.heartsMax = R ? R.heartsMax : num(dget('HEARTS.max', 3), 3);
    st.heartsLost = R ? R.heartsLost : 0; st.heartsGained = R ? R.heartsGained : 0;
    st.death = R && R.death ? { kind: R.death.kind, phase: R.death.phase, t: Math.round(R.death.t * 100) / 100 } : null; st.victoryT = R && R.victory ? Math.round(R.victory.t * 100) / 100 : null;
    st.worldId = R ? R.worldId : null; st.stages = R ? stagesN() : 0; st.plan = R && R.plan ? R.plan.slice() : []; st.planState = R ? (R.planState || []).slice() : []; st.beaten = R ? R.beaten.slice() : [];
    st.jump = R && R.jump ? { on: !!R.jump.on, z: Math.round(R.jump.z * 10) / 10, n: R.jump.n } : null;
    st.tapMove = R && R.tapMove ? { x: R.tapMove.x, y: R.tapMove.y } : null;
    st.bossEscal = b ? b.escal || null : null; st.bossPos = b ? num(b.pos, 0) : 0; st.opener = R ? R.opener : null;
    st.heartRunner = R ? { alive: foxAlive(), hp: foxAlive() ? Math.round(R.fox.hp) : 0, maxHp: foxAlive() ? Math.round(R.fox.maxHp) : 0, pending: !!R.foxPending, at: R.foxAt, warn: R.foxWarnT > 0, dryLegs: num(R.foxDryLegs, 0), spawns: num(R.foxSpawns, 0), catches: num(R.foxCatches, 0), escapes: num(R.foxEscapes, 0) } : null;
    st.autoFire = !!S.autoFire;
    // ECONOMY §9.1
    st.fate = R ? Math.max(0, Math.floor(num(R.fate, 0))) : 0;
    st.fateBy = R ? { enemies: R.fateBy.enemies, bosses: R.fateBy.bosses } : { enemies: 0, bosses: 0 };
    st.fateLeg = R ? Object.assign({}, R.fateLeg) : {};
    st.fateSpawned = R ? num(R.fateSpawned, 0) : 0; st.fateFlushed = R ? num(R.fateFlushed, 0) : 0;
    st.fateAlive = R ? fateAlive() : 0;
    st.train = R ? Object.assign({}, trainOf(R.runnerId)) : { atk: 0, spc: 0, ult: 0 };
    st.trainHp = R ? num(R.trainHp, 1) : 1;
    st.buttons = R && !R.ended ? buttonsHud() : null;
    let cam = null;
    try { const f = CAM().frame(); cam = {}; for (const k in f) if (typeof f[k] !== 'function') cam[k] = f[k]; } catch (err) { cam = null; }
    st.camera = cam;
    st.runnerScreen = null; st.bossScreen = null;
    if (R) {
      try {
        const p = projW(R.runner.x, R.runner.y, 0, {});
        st.runnerScreen = { sx: Math.round(p.sx * 10) / 10, sy: Math.round(p.sy * 10) / 10, k: Math.round(p.k * 1000) / 1000 };
        if (b) {
          const q = projW(b.x, b.y, 0, {}, b.groundY);
          const km = bossKMul(q, b);
          const head = q.sy - num(b.size, 200) * num(ccfg('bossTopFrac', 0.62), 0.62) * q.k * km;
          st.bossScreen = { sx: Math.round(q.sx * 10) / 10, sy: Math.round(q.sy * 10) / 10, k: Math.round(q.k * 1000) / 1000, kMul: Math.round(km * 1000) / 1000, headY: Math.round(head * 10) / 10, holdK: Math.round(bossHoldScale(b) * 1000) / 1000 };
        }
      } catch (err) { /* camera optional */ }
      st.juice = { hitstop: Math.round(Math.max(0, R.hitstop) * 1000) / 1000, trauma: Math.round(R.trauma * 1000) / 1000, zoom: Math.round(Math.max(1, R.zoom, zoomNow(ZQ).Z) * 1000) / 1000, slow: R.slowT > 0 ? R.slowMult : 1, hitstopActiveSec: Math.round(R.hsActiveT * 1000) / 1000, frameSec: Math.round(num(R.frameT, 0) * 1000) / 1000 };
      st.fireLog = Object.assign({}, R.fireLog); st.shotLog = Object.assign({}, R.shotLog);
      st.legPlannedBoss = R.plannedBoss;
      const d = R.duel, bb = R.boss;
      st.duel = d ? { on: !!d.on, phase: d.phase, poise01: bb && bb.poiseMax > 0 ? Math.round(clamp01(num(bb.poise, 0) / bb.poiseMax) * 1000) / 1000 : 0,
        broken: !!(bb && num(bb.broken, 0) > 0), opening: !!(bb && num(bb.opening, 0) > 0), comboStep: R.t <= d.combo.chainUntil ? num(d.combo.cur, 0) : 0, dashReady: R.t >= d.dash.cdUntil } : null;
    } else st.juice = { hitstop: 0, trauma: 0, zoom: 1, slow: 1 };
    st.cssW = S.cssW; st.cssH = S.cssH; st.canvasW = S.canvas ? S.canvas.width : 0; st.canvasH = S.canvas ? S.canvas.height : 0;
    // PLAYTEST1 §7.2
    st.spawnStats = R ? Object.assign({}, R.spawnStats) : null;
    st.aim = R && R.aim ? { on: !!R.aim.on, ang: R.aim.ang, lock: R.aim.lock ? R.aim.lock.uid : null, range: R.aim.range } : { on: false };
    st.ultSeq = R && R.ultSeq ? { t: R.ultSeq.t, k: R.ultSeq.k, fired: !!R.ultSeq.fired } : null;
    st.dprChanges = S.dprChanges;
    st.prologue = prologueHud();
    if (st.juice && R && R.ultSeq) { st.juice.slow = Math.min(st.juice.slow, ultSlowMult()); }
    return st;
  }
  function dbgWarn(msg) { try { console.warn('[__GAME_DEBUG] ' + msg); } catch (err) { /* ignore */ } }
  /** Parks an open level-up (its offer goes back to the front of the queue) or closes a pause/boss intro, so a debug jump never loses a card. */
  function dbgClearModal() {
    const m = R.modal;
    if (!m || m.type === 'handoff') return;
    if (m.type === 'levelup' && m.data && m.data.offer) R.offers.unshift(m.data.offer);
    if (m.type === 'boss_intro') R.bossIntroSeen = true;
    R.choices = null; R.choiceOffer = null;
    closeModal();
    // the UI is showing this modal: tell it to drop it, so its screens stay in step with the run
    emit({ type: 'modal_cleared', modal: m.type });
  }
  /** The boss a debug call brings (§17 refusals). */
  function dbgBossPick(id) {
    let pick = id || R.plannedBoss;
    if (pick && pick === R.plannedBoss && finalStage(R.leg)) return pick;   // the world's own final boss: never in the bag, and may be the runner's own god (WORLDS A.8)
    if (id && (!canBeBoss(id) || id === R.runnerId)) {
      dbgWarn((bossDef(id) ? id + ' cannot be the boss now' : 'unknown boss ' + id) + '; the planned boss comes instead');
      pick = R.plannedBoss;
    }
    if (!pick || pick === R.runnerId || !canBeBoss(pick)) { planBoss(); pick = R.plannedBoss; }
    if (!pick) return null;
    if (pick !== R.plannedBoss) forceNextBoss(pick);
    return pick;
  }
  function dbgRemoveBoss() {
    R.cut = null;   // BOSSES2 PA
    const b = R.boss;
    if (!b) return;
    b.dead = true;
    compact(R.enemies, e => e !== b);
    R.boss = null; W.boss = null;
    R.eshots.length = 0; R.tgs.length = 0; R.zones.length = 0; R.rings.length = 0;
  }
  /* BOSSES2 PA: helpers of the hooks below */
  function dbgCut() { if (R && R.cut) endCut(true); }
  function dbgFight(b) {
    const d = R.duel;
    if (!d || d.phase === 'off' || d.phase === 'fight') return;
    if (d.phase === 'intro') duelEnter();
    d.phase = 'fight'; d.landed = true; d.enterT = 99; b.entering = false; R.bossIntroT = 99; R.bossIntroB = null;
    b.x = b.px = holdSpot(b); b.y = b.py = clamp(R.runner.y, V().roadTop + 30, V().roadBottom - 30);
  }
  function dbgPhase(b, n, scene) {
    const P = bossPhaseList(b) || EMPTY_LIST, impl = bossImpl(b), keep = S.scenes;
    n = Math.min(n, P.length - 1);
    if (!impl || !impl.nextPhase) return;
    syncDuelWorld();
    safe('boss.update:' + b.id, impl.update, impl, b, 0, W);   // so foes knows the duel is on
    while (b.phase < n) {
      const was = b.phase;
      S.scenes = scene && b.phase === n - 1 ? keep : false;
      b.hp = Math.min(b.hp, num(P[b.phase].until, 0) * b.maxHp * 0.999999);
      safe('boss.nextPhase:' + b.id, impl.nextPhase, impl, b, W);
      S.scenes = keep;
      onPhaseChange(b, { t: R.tgs.length, z: R.zones.length, r: R.rings.length, s: R.eshots.length });
      if (b.phase === was) break;
    }
  }
  function dbgToBossPoint() {
    if (R.stage === 'road') {
      const need = R.legStart + R.legLen - R.distance;
      if (need > 0) advanceDistance(need);
      R.legRoad = R.legLen;
    }
    R.warned = true;
    R.incoming.length = 0;
  }
  function dbgSpawnBoss(id, silent) {
    const pick = dbgBossPick(id);
    if (!pick) { dbgWarn('no boss available'); return null; }
    dbgRemoveBoss();
    dbgToBossPoint();
    S.silentBoss = !!silent;
    let b = null;
    try { b = spawnBoss(pick); } finally { S.silentBoss = false; }
    return b;
  }
  function runOk(name) {
    if (!R || R.ended) { dbgWarn(name + ': no run in progress'); return false; }
    return true;
  }
  const DEBUG = {
    getState,
    /** Tests only: the live world object (read it, do not keep references across runs). */
    world(id, stage) {
      if (id == null) return W;
      // WORLDS E.6: the current run's config again in that world, unlocked or not, at that stage
      if (!R || !dget('WORLDS', []).some((w) => w.id === id)) { dbgWarn('world: no run, or unknown world ' + id); return getState(); }
      startRun(Object.assign({}, R.cfg, { worldId: id, arrive: false, prologue: null }));
      if (num(stage, 1) > 1) DEBUG.gotoStage(stage);
      return getState();
    },
    /** TUTORIAL D.7: starts a prologue if none runs and goes to that beat, set up (Zeus is there from 'red' on). */
    prologue(beat) { return prologueJump(beat); },
    /** RESUME: the snapshot of this moment (see snapshot()), and whether this build would take one. */
    snapshot() { return snapshot(); },
    canResume(s) { return snapOk(s); },
    /** ROAD: march({ on: true }) switches the new road on (MARCH.on), march({ on: false }) off; every other field is laid onto R.march as it is, so that a test can build
     *  any moment by hand, for example march({ on: true, cloth: {...} }). Returns R.march (live), or null without a run. */
    march(o) {
      o = o || EMPTY;
      if (o.on != null && G.DATA.MARCH) G.DATA.MARCH.on = !!o.on;
      if (!R) return null;
      if (o.learnt != null) S.clothLearnt = !!o.learnt;           // has he broken a banner before?
      if (!R.march || (o.on && !R.march.sheet && !R.prologue)) { marchSheet(R.leg); if (marchOn() && R.stage === 'road') { R.events = marchEvents(R.leg) || R.events; marchSync(0); } }   // switched on in the middle of a run: the stage's sheet from here on
      for (const k in o) if (k !== 'on' && k !== 'learnt' && k !== 'len') R.march[k] = o[k];
      if (num(o.len, 0) > 0) R.legLen = num(o.len, 0);            // a road without an end, for drills
      return R.march;
    },
    /** Every field of the live run as plain data ('[live]' where it holds the game's own objects): a test compares it before and after a resume,
     *  so that a field added to R later and forgotten in the snapshot shows up. */
    runFields() {
      const o = {};
      for (const k in R || EMPTY) { const v = R[k]; if (typeof v === 'function') continue; try { o[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; } catch (err) { o[k] = '[live]'; } }
      return o;
    },
    /** 'dash' | 'jump' | 'aside' | 'attack' through the real input functions. Returns whether it was taken. */
    prologueAnswer(kind) { return prologueAnswer(kind); },
    /** The same, then straight to that world's final boss. */
    finalOf(id) { if (!dget('WORLDS', []).some((w) => w.id === id)) { dbgWarn('finalOf: unknown world ' + id); return getState(); } DEBUG.world(id, 1); return DEBUG.final(); },
    /** Plays the arrival out of a portal now. */
    arrive() { if (runOk('arrive') && !busySeq() && R.stage === 'road') startArrival(); return getState(); },
    setDistance(m) {
      if (!runOk('setDistance')) return getState();
      m = Math.max(0, num(m, 0));
      const road = R.legRoad;
      R.distance = m;
      if (R.stage === 'road') R.legStart = m - road;
      const every = num(dget('ROAD.milestoneEvery', 500), 500);
      R.milestoneNext = (Math.floor(m / every) + 1) * every;
      syncWorld(0);
      return getState();
    },
    skipRoad(m) {
      if (!runOk('skipRoad')) return getState();
      m = Math.max(0, num(m, 0));
      dbgCut();
      if (busySeq() || (R.modal && R.modal.type === 'handoff')) { dbgWarn('skipRoad: a Turning is playing'); return getState(); }
      dbgClearModal();
      advanceDistance(m);
      if (R.stage === 'road') { R.incoming.length = 0; updateLeg(0); }
      syncWorld(0);
      return getState();
    },
    godMode(on) { S.god = on === undefined ? true : !!on; return getState(); },
    addXp(n) { if (runOk('addXp')) addXp(Math.max(0, num(n, 0)), true); return getState(); },
    addCoins(n) {
      n = num(n, 0);
      if (R && !R.ended) addCoins(n, 'other');
      else {
        try { if (G.UI && G.UI.debug && typeof G.UI.debug.addBank === 'function') G.UI.debug.addBank(n); else dbgWarn('addCoins: no run and no G.UI.debug.addBank'); } catch (err) { warn('debug.addBank', err); }
      }
      return getState();
    },
    spawnEnemy(id, n, touched) {
      if (!runOk('spawnEnemy')) return getState();
      if (!enemyDef(id)) { dbgWarn('spawnEnemy: unknown enemy ' + id); return getState(); }
      n = Math.max(1, Math.floor(num(n, 1)));
      const inc = queueSideSpawn(id, n, !!touched, { force: false, noBudget: true });
      if (inc) { compact(R.incoming, q => q !== inc); spawnGroup(inc); }
      return getState();
    },
    /** pos (optional): the stage it counts as, and with it the boss's difficulty tier. */
    spawnBoss(id, pos) {
      if (!runOk('spawnBoss')) return getState();
      if (pos > 0) R.leg = Math.floor(pos);
      dbgCut();
      if (busySeq() || (R.modal && R.modal.type === 'handoff')) { dbgWarn('spawnBoss: a Turning is playing'); return getState(); }
      dbgClearModal();
      dbgSpawnBoss(id, false);
      syncWorld(0);
      return getState();
    },
    setBossHp(f) {
      if (!runOk('setBossHp')) return getState();
      const b = R.boss;
      if (!b || b.defeated) { dbgWarn('setBossHp: no boss'); return getState(); }
      dbgCut();
      b.hp = clamp01(num(f, 1)) * b.maxHp;
      if (b.hp <= 0) { if (R.modal && R.modal.type === 'boss_intro') dbgClearModal(); startTurning(b); }
      return getState();
    },
    killBoss() {
      if (!runOk('killBoss')) return getState();
      const b = R.boss;
      if (!b || b.defeated) { dbgWarn('killBoss: no boss'); return getState(); }
      dbgCut();
      dbgClearModal();
      b.hp = 0;
      startTurning(b);
      return getState();
    },
    /** The losing path's card: the boss id (default: the live or planned one) takes over now; no heart is lost. */
    becomeBoss(id) {
      if (!runOk('becomeBoss')) return getState();
      dbgCut();
      if (busySeq() || (R.modal && R.modal.type === 'handoff')) { dbgWarn('becomeBoss: a sequence is playing'); return getState(); }
      dbgClearModal();
      let b = R.boss && !R.boss.defeated ? R.boss : null;
      if (!b || (id && id !== b.id)) { b = dbgSpawnBoss(id, true); if (!b) return getState(); b.x = b.px = R.runner.x + 160; b.entering = false; }
      R.debugAuto = true;
      stageBoss(b);
      R.runner.hp = 0; R.runnerDead = true;
      R.death = { kind: 'boss', phase: 'heart', t: 0, bossId: b.id, fromId: R.runnerId, killId: null, final: !!b.final, skipped: false, K: { dur: 1, hitAt: 0 } };
      startTakeover();
      return getState();
    },
    forceHandoff(id) { return DEBUG.becomeBoss(id); },
    killAll() {
      if (!runOk('killAll')) return getState();
      const list = R.enemies.slice();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (e.dead || e.isBoss || e.prop || e.pig || e.fleeing) continue;
        e.hp = 0;
        killEnemy(e, { source: 'debug' });
      }
      compact(R.enemies, e => !e.dead || e.pig);
      return getState();
    },
    killRunner() {
      if (!runOk('killRunner')) return getState();
      R.forceDeath = true;
      const r = R.runner;
      r.hp = 0;
      R.killedBy = R.killedBy || (R.boss ? R.boss.id : null);
      dbgCut();
      if (busySeq() || (R.modal && R.modal.type === 'handoff')) { endRun('death'); return getState(); }
      if (R.modal) { R.offers.length = 0; R.choices = null; R.choiceOffer = null; closeModal(); }
      R.runnerDead = true;
      return getState();
    },
    setSpeed(mult) { S.debugSpeed = clamp(num(mult, 1), 0.1, 10); S.acc = 0; return getState(); },
    // ECONOMY §9.1: Fate Threads and training
    /** ONE MORE RUN: the kill streak as if n more had fallen (killAll does not count for it). */
    streak(n) { if (runOk('streak')) for (let i = Math.max(1, Math.floor(num(n, 1))); i > 0; i--) streakKill({ source: 'hook' }); return getState(); },
    addFate(n) {
      if (!runOk('addFate')) return getState();
      const v = Math.max(0, Math.floor(num(n, 1)));
      if (v) { R.fate += v; R.fateBy.enemies += v; emit({ type: 'fate_pickup', n: v, total: R.fate, boss: false }); }
      return getState();
    },
    dropFate(kind) {
      if (!runOk('dropFate')) return getState();
      const sk = kind === 'fate_skein';
      const v = sk ? Math.max(1, Math.floor(num(fateCfg().bossValue, 5))) : Math.max(1, Math.floor(num(fateCfg().enemyValue, 1)));
      R.fateSpawned += v;
      spawnPickup(sk ? 'fate_skein' : 'fate_thread', R.runner.x + 120, R.runner.y, v, sk ? { fate: true, skein: true, magnetAfter: 0.6 } : { fate: true, pop: true, magnetAfter: num(fateCfg().magnetAfter, 0.6) });
      return getState();
    },
    buttonStats(name) {
      if (!R) return null;
      if (name === 'ultimate') {
        const a = R.ability;
        return { id: a ? a.id : null, charge: a ? Math.round(a.charge * 1000) / 1000 : 0, chargeSec: a ? Math.round(chargeTime() * 1000) / 1000 : 0, trainLv: trainOf(R.runnerId).ult,
          damageMult: num(R.runner.stats.ultDamageMult, 1) };
      }
      const w = btnWeapon(name === 'special' ? 'special' : 'attack');
      if (!w || !w.stats) return null;
      return { id: w.id, damage: typeof w.stats.damage === 'number' ? Math.round(w.stats.damage * 1000) / 1000 : null, dps: typeof w.stats.dps === 'number' ? Math.round(w.stats.dps * 1000) / 1000 : null,
        cooldown: typeof w.stats.cooldown === 'number' ? Math.round(w.stats.cooldown * 1000) / 1000 : null, trainLv: num(w.trainLv, 0), level: w.level,
        fired: R.btn ? num(R.btn[name === 'special' ? 'special' : 'attack'].fired, 0) : 0 };   // PLAYTEST1 §5.3a
    },
    // RESTYLE §6.7
    /** PLAYTEST2 I11.10: a fraction (0-1) of max HP, or an HP number above 1. */
    setHp(v) {
      if (!runOk('setHp')) return getState();
      const r = R.runner; v = Math.max(0, num(v, 1));
      r.hp = clamp(v <= 1 ? v * r.maxHp : v, 0.01, r.maxHp);
      R.burst = null; R.safeT = -99;
      return getState();
    },
    dropHealth(x, y) { if (!runOk('dropHealth')) return null; const p = dropAmbrosia(num(x, R.runner.x + 160), num(y, R.runner.y)); return p ? { x: p.x, y: p.y, value: p.value } : null; },
    healthProbe() { return R ? { hp: R.runner.hp, maxHp: R.runner.maxHp, healed: Object.assign({}, R.healed), pickN: num(R.pickN, 0), pickSpawned: num(R.pickSpawned, 0), pickTaken: num(R.pickTaken, 0), pickDry: num(R.pickDry, 0), burst: R.burst && R.burst.length ? Object.assign({}, R.burst[0]) : null, burstSaves: num(R.burstSaves, 0), invuln: R.runner.invuln } : null; },
    jump() { return R && !R.ended ? jump() : false; },
    jumpProbe() { const j = R && R.jump; return j ? { on: !!j.on, z: j.z, u: j.u, cd: Math.max(0, j.cdUntil - R.t), cleared: j.cleared, n: j.n, lands: j.lands, buf: j.buf ? j.buf.kind : null, ready: jumpReady(), shadowK: num(S.shadowK, 1), t: R.t } : null; },
    tapMove(x, y) { return R && !R.ended ? setTapMove(x, y) : false; },
    shadeProbe() {
      if (!R) return [];
      return R.shades.map(sh => { const p = projW(sh.runner.x, sh.runner.y, 0, {}); return { runnerId: sh.runnerId, weapon: sh.w && sh.w.id, x: sh.runner.x, y: sh.runner.y, px: sh.runner.px, py: sh.runner.py, sx: p.sx, sy: p.sy, drawn: sh.drawn ? Object.assign({}, sh.drawn) : null, anim: sh.drawnAnim || null, atkT: num(sh.atkT, 0), fireN: num(sh.w && sh.w.fireN, 0) }; });
    },
    addShade(id, wid) { const rd = runnerDef(id); if (!runOk('addShade') || !rd) return []; addShade(id, wid || (rd.slots && rd.slots.A), 3, false); return DEBUG.shadeProbe(); },
    bossSpawnsRefused() { return R ? num(R.bossSpawnsRefused, 0) : 0; },
    escal() { return R && R.boss ? Object.assign({}, R.boss.escal) : null; },
    order() { return R ? { opener: R.opener, planned: R.plannedBoss, queue: (R.plan || []).slice(R.leg) } : null; },
    worldPlan() { return R ? { worldId: R.worldId, stages: stagesN(), plan: (R.plan || []).slice(), state: planHud(), biomes: Array.from({ length: stagesN() }, (q, i) => biomeFor(i + 1).id) } : null; },
    setHearts(n) {
      if (!runOk('setHearts')) return getState();
      R.hearts = clamp(Math.floor(num(n, R.heartsMax)), 1, R.heartsMax);
      return getState();
    },
    loseHeart() { return DEBUG.die(); },
    /** A natural death (hp -> 0); revives are skipped unless o.revive. o.kind 'road' | 'boss' | 'final' first brings the runner there. */
    die(o) {
      if (!runOk('die')) return getState();
      dbgCut();
      if (busySeq() || (R.modal && R.modal.type === 'handoff')) { dbgWarn('die: a sequence is playing'); return getState(); }
      const kind = o && o.kind;
      if (kind === 'final' && !(R.boss && R.boss.final)) { DEBUG.final(); }
      else if (kind === 'boss' && !R.boss) DEBUG.spawnBoss(o.bossId);
      dbgCut();
      if (R.modal) { if (R.modal.type === 'boss_intro') R.bossIntroSeen = true; if (R.choiceOffer) R.offers.unshift(R.choiceOffer); R.choices = null; R.choiceOffer = null; const t = R.modal.type; closeModal(); emit({ type: 'modal_cleared', modal: t }); if (R.duel && R.duel.phase === 'intro') duelEnter(); }
      R.forceDeath = false;
      R.runner.hp = 0;
      R.skipRevive = !(o && o.revive);
      R.killedBy = R.killedBy || (R.boss ? R.boss.id : 'spartos');
      R.runnerDead = true;
      return getState();
    },
    /** The resurrection's boom from where the runner stands, now. */
    boom() { if (runOk('boom') && !busySeq()) resurrectBoom(); return getState(); },
    /** Stage n of the world, at its start. */
    gotoStage(n) {
      if (!runOk('gotoStage')) return getState();
      R.arrive = null;   // a jump ends the arrival
      dbgCut();
      if (busySeq()) { dbgWarn('gotoStage: a sequence is playing'); return getState(); }
      dbgClearModal(); dbgRemoveBoss(); clearStage();
      R.leg = clamp(Math.floor(num(n, 1)), 1, stagesN()) - 1;
      nextStage();
      return getState();
    },
    /** The final boss, now. */
    final() {
      if (!runOk('final')) return getState();
      if (!finalStage(R.leg)) DEBUG.gotoStage(stagesN());
      dbgSpawnBoss(R.plannedBoss, false);
      syncWorld(0);
      return getState();
    },
    deathProbe() {
      if (!R) return null;
      const d = R.death;
      return { death: d ? { kind: d.kind, phase: d.phase, t: d.t, bossId: d.bossId, fromId: d.fromId, toId: d.toId || null, killId: d.killId, skipped: !!d.skipped, lost: num(d.lost, 0) } : null,
        victory: R.victory ? { t: R.victory.t, in01: num(R.victory.in01, 0) } : null, turningT: R.turning ? R.turning.T : null, modal: R.modal ? { type: R.modal.type, autoT: R.modal.autoT, data: R.modal.data } : null,
        hearts: R.hearts, heartsLost: R.heartsLost, x: R.runner.x, y: R.runner.y, hp: R.runner.hp, maxHp: R.runner.maxHp, invuln: R.runner.invuln, runnerId: R.runnerId, runnerDead: R.runnerDead,
        distance: R.distance, legRoad: R.legRoad, leg: R.leg, stage: R.stage, gate: R.gate ? Object.assign({ x: gateX() }, R.gate) : null, boom: R.boom ? { r: R.boom.r, n: R.boom.n } : null, foes: countEnemies(), pauseT: R.dir.pauseT, killPose: R.boss ? R.boss.duelPose : null };
    },
    press(name, holdSec) {
      if (!runOk('press')) return getState();
      buttonDown(name);
      const h = Math.max(0, num(holdSec, 0));
      if (h <= 0) buttonUp(name);
      else if (typeof setTimeout === 'function') setTimeout(() => buttonUp(name), h * 1000 / Math.max(0.1, S.debugSpeed));
      return getState();
    },
    autoFire(on) { setAutoFire(on); return getState(); },
    project(x, y, alt) { const p = CAM().project(num(x, 0), num(y, 405), num(alt, 0), {}); return { sx: p.sx, sy: p.sy, k: p.k, z: p.z, vis: p.vis }; },
    sfxLog(n) { return sfxRecent(n == null ? 20 : n); },
    /** Tests only (DUEL §6 D4 check 12): the weapons with their relics, the Shades' weapons, the level-up cards, key stats. */
    inspect() {
      if (!R) return null;
      const base = (w) => { try { const st = G.DATA.weaponStats(w.id, w.level, w.evolved); return st ? num(st.damage, num(st.dps, 0)) : 0; } catch (err) { return 0; } };
      const wv = (w) => ({ id: w.id, slot: w.slot, level: w.level, evolved: !!w.evolved, variant: w.variant || null, refine: num(w.refine, 0),
        damage: num(w.stats && w.stats.damage, num(w.stats && w.stats.dps, 0)), baseDamage: base(w) });
      return {
        runnerId: R.runnerId, leg: R.leg, maxHp: R.runner.maxHp, baseMaxHp: num(R.runner.baseMaxHp, 0),
        bossDamageMult: R.runner.stats ? num(R.runner.stats.bossDamageMult, 1) : 1,
        weapons: R.weapons.map(wv), shades: R.shades.map(sh => ({ runnerId: sh.runnerId, w: sh.w ? wv(sh.w) : null })),
        choices: R.choices ? R.choices.map(c => ({ id: c.id, kind: c.kind || c.type || null, offering: !!c.offering })) : null,
        boss: R.boss ? { id: R.boss.id, maxHp: R.boss.maxHp } : null, gachaHp: gachaHpFactor(), plannedBoss: R.plannedBoss || null,
      };
    },
    fxLog(n) { const L = R && R.fxLog ? R.fxLog : []; return L.slice(-Math.max(1, Math.floor(num(n, 20)))); },
    chargeUltimate() { if (runOk('chargeUltimate') && R.ability) R.ability.charge = 1; return getState(); },
    /** GODS §4.6: spawns the Teumessian Fox now, ignoring eligibility. opts: {hp, x, y}. Returns its state. */
    spawnHeartRunner(opts) {
      if (!runOk('spawnHeartRunner')) return getState();
      if (R.fox && !R.fox.dead) { R.fox.dead = true; R.fox.noDrops = true; R.fox = null; }
      R.foxWarnT = 0;
      const e = spawnFox(opts || null);
      if (!e) dbgWarn('spawnHeartRunner: no fox (enemy data missing)');
      return getState();
    },
    events(n) { const L = S.evLog || []; return L.slice(-Math.max(1, Math.floor(num(n, 20)))); },
    giveWeapon(id, level) {
      if (!runOk('giveWeapon')) return getState();
      if (!weaponDef(id)) { dbgWarn('giveWeapon: unknown weapon ' + id); return getState(); }
      setWeaponLevel(id, num(level, 1));
      R.statsDirty = true; computeStats();
      return getState();
    },
    giveBlessing(id, level) {
      if (!runOk('giveBlessing')) return getState();
      const bd = blessingDef(id);
      if (!bd) { dbgWarn('giveBlessing: unknown blessing ' + id); return getState(); }
      const lv = clamp(Math.floor(num(level, 1)), 0, num(bd.maxLevel, 5));
      if (lv > 0) R.blessings[id] = lv; else delete R.blessings[id];
      R.statsDirty = true; computeStats();
      return getState();
    },
    setLevel(n) { if (runOk('setLevel')) { R.level = Math.max(1, Math.floor(num(n, 1))); R.xp = 0; W.level = R.level; } return getState(); },
    setSeed(n) { S.nextSeed = (num(Number(n), 1) >>> 0) || 1; return getState(); },
    autopilot(on) { setAutopilot(on === undefined ? true : !!on); return getState(); },
    startRun(runnerId) {
      if (runnerId && !runnerDef(runnerId)) { dbgWarn('startRun: unknown runner ' + runnerId); runnerId = null; }
      let ok = false;
      if (G.UI && typeof G.UI.startRun === 'function') {
        S.debugStartRunner = runnerId || null;
        try { ok = G.UI.startRun({}) !== false; } catch (err) { warn('UI.startRun', err); ok = false; }
        S.debugStartRunner = null;
      }
      if (!ok || !R || R.ended) Game.startRun({ startRunner: runnerId || dget('FIRST_RUNNER', 'alkaios'), autopilot: S.autopilotPref });
      return getState();
    },
    clearSave() {
      try { if (G.UI && G.UI.debug && typeof G.UI.debug.clearSave === 'function') G.UI.debug.clearSave(); else dbgWarn('clearSave: G.UI.debug.clearSave is missing'); } catch (err) { warn('debug.clearSave', err); }
      return getState();
    },
    simulateOffline(minutes) {
      try { if (G.UI && G.UI.debug && typeof G.UI.debug.simulateOffline === 'function') G.UI.debug.simulateOffline(minutes); else dbgWarn('simulateOffline: G.UI.debug.simulateOffline is missing'); } catch (err) { warn('debug.simulateOffline', err); }
      return getState();
    },
    errors() { return Object.keys(BROKEN); },
    // DUEL tests: hold() stops the frame loop stepping the sim (it still draws); advance(sec) steps it now, in fixed
    // steps, with the real-time juice and camera, and returns a sample per step when opts.sample is set
    hold(on) { S.simHold = on === undefined ? true : !!on; S.acc = 0; return !!S.simHold; },
    advance(sec, opts) {
      opts = opts || {};
      const n = Math.max(0, Math.round(num(sec, 0) / STEP));
      const out = [];
      for (let i = 0; i < n && R && !R.ended; i++) {
        safe('juiceFrame', juiceFrame, null, STEP);
        if (R.bossIntroT < 99 && !(R.duel && R.duel.phase === 'intro')) R.bossIntroT += STEP;
        if (R.hitstop > 0 && !R.modal) R.hsActiveT += STEP;
        safe('step', step, null, STEP);
        if (!R || R.ended) break;
        try { CAM().update(R, STEP); } catch (err) { warn('CAM.update', err); }
        if (opts.render) { try { render(1); } catch (err) { warn('render', err); } }
        if (opts.sample) {
          const b = R.boss && !R.boss.defeated ? R.boss : null, rs = projW(R.runner.x, R.runner.y, 0, {});
          const bs = b ? projW(b.x, b.y, 0, {}, b.groundY) : null;
          out.push({ t: R.t, rx: R.runner.x, ry: R.runner.y, bx: b ? b.x : null, by: b ? b.y : null, rk: rs.k, bk: bs ? bs.k * bossKMul(bs, b) : null, holdK: b ? (bossHoldScale(b), HKP.k * bossKMul({ k: HKP.k, sy: HKP.sy }, b)) : null,
            move: b && b.duelMove ? b.duelMove.id + ':' + b.duelMove.state : null, hp: R.runner.hp, order: S.drawOrder ? Object.assign({}, S.drawOrder) : null,
            phase: R.duel.phase, modal: R.modal ? R.modal.type : null, slow: R.slowT > 0 ? R.slowMult : 1, zoom: zoomNow(ZQ).Z, hitstop: num(R.hitstop, 0) });
        }
      }
      return opts.sample ? out : getState();
    },
    // DUEL §4.10
    dash(dx, dy) { return R && !R.ended ? screenDash(dx, dy) : false; },
    duel() {
      if (!R) return null;
      const d = R.duel, b = R.boss && !R.boss.defeated ? R.boss : null;
      return {
        on: !!d.on, phase: d.phase, poise: b ? Math.round(num(b.poise, 0) * 100) / 100 : 0, poiseMax: b ? Math.round(num(b.poiseMax, 0) * 100) / 100 : 0,
        broken: !!(b && num(b.broken, 0) > 0), brokenSec: b ? num(b.broken, 0) : 0, breaks: b ? num(b.breaks, 0) : 0, opening: !!(b && num(b.opening, 0) > 0),
        move: b && b.duelMove ? Object.assign({}, b.duelMove) : null, pose: b ? (num(b.hitT, 0) > 0 && !armoredNow(b) ? 'hit' : b.duelPose || null) : null, hitT: b ? num(b.hitT, 0) : 0,
        combo: { step: R.t <= d.combo.chainUntil ? num(d.combo.cur, 0) : 0, nextAt: d.combo.nextAt, chainUntil: d.combo.chainUntil, recoverUntil: d.combo.recoverUntil, perfectCrit: !!d.combo.perfectCrit },
        dash: { ready: R.t >= d.dash.cdUntil, active: R.t < d.dash.until, iframes: R.t < d.dash.iUntil, cdUntil: d.dash.cdUntil },
        clashCue: clashCueOn(), knockLocked: knockLocked(), camBlend: Math.round(d.camBlend * 1000) / 1000,
        stats: Object.assign({}, d.stats), t: R.t, bossX: b ? b.x : null, bossY: b ? b.y : null, runnerX: R.runner.x, runnerY: R.runner.y, runnerAnim: R.runner.anim,
      };
    },
    setPoise(frac) {
      if (!runOk('setPoise')) return null;
      const b = R.boss;
      if (!b || b.defeated) { dbgWarn('setPoise: no boss'); return DEBUG.duel(); }
      if (!(b.poiseMax > 0)) initPoise(b);
      b.poise = clamp01(num(frac, 1)) * b.poiseMax;
      if (b.poise <= 0 && duelFight()) duelBreak(b);
      return DEBUG.duel();
    },
    breakBoss() {
      if (!runOk('breakBoss')) return null;
      const b = R.boss;
      if (!b || b.defeated || !duelFight()) { dbgWarn('breakBoss: no duel fight'); return DEBUG.duel(); }
      if (!(b.broken > 0)) duelBreak(b);
      return DEBUG.duel();
    },
    forceMove(id) {
      if (!runOk('forceMove')) return null;
      const b = R.boss, impl = bossImpl(b);
      if (!b || b.defeated || !impl || typeof impl.forceMove !== 'function') { dbgWarn('forceMove: no boss or no forceMove'); return null; }
      if (b.broken > 0) breakEnd(b);
      syncDuelWorld();
      const ok = safe('boss.forceMove:' + b.id, impl.forceMove, impl, b, W, id);
      return ok ? DEBUG.duel() : null;
    },
    giveVariant(runnerId, button, variantId, refine) {
      if (!runOk('giveVariant')) return getState();
      const vd = variantId ? dget('VARIANTS.' + variantId, null) : null;
      if (variantId && !vd) { dbgWarn('giveVariant: unknown relic ' + variantId); return getState(); }
      const cfg = R.cfg || (R.cfg = {});
      const V2 = cfg.variants || (cfg.variants = {});
      const v = V2[runnerId] || (V2[runnerId] = { attack: null, special: null });
      v[button === 'special' ? 'special' : 'attack'] = vd ? Object.assign(JSON.parse(JSON.stringify(vd)), { refine: clamp(Math.floor(num(refine, 0)), 0, 4) }) : null;
      if (runnerId === R.runnerId) { equipVariants(runnerId); markButtons(); R.statsDirty = true; computeStats(); }
      return getState();
    },
    // PLAYTEST1 §7.2 test hooks
    ultSeq() { const q = R && R.ultSeq; return q ? { on: true, t: Math.round(q.t * 1000) / 1000, k: q.k, u: Math.round(q.u * 1000) / 1000, fired: !!q.fired, rid: q.rid, reduced: !!q.reduced } : { on: false, t: 0, k: -1, fired: false, rid: null }; },
    ultAnim(on) { S.ultAnim = on === undefined ? true : !!on; return S.ultAnim; },
    aim() { const a = R && R.aim; return a ? { on: !!a.on, ang: a.ang, target: a.target, lock: a.lock ? { uid: a.lock.uid, id: a.lock.id, x: a.lock.x, y: a.lock.y } : null, dirX: a.dirX, dirY: a.dirY, range: a.range, ending: a.endT != null, layer: a.layer || null } : { on: false }; },
    aimMove(dx, dy) { return aimMove(dx, dy); },
    aimEnd() { aimEnd(); return true; },
    aimDraw() { return num(S.aimDraws, 0); },
    frameProbe() {
      if (!R) return null;
      const c = CAM(), sxd = num(R.scrollXDraw, R.scrollX), rx = R.runner.x;
      const dash = [];
      for (let k = Math.floor((rx + sxd) / 80); dash.length < 3 && k < 1e6; k++) {
        const x = k * 80 + 20 - sxd;
        if (x < rx) continue;
        dash.push(Math.round(c.project(x, 370, 0, {}).sy * 1000) / 1000);
      }
      return { scrollXDraw: sxd, scrollX: R.scrollX, runnerSx: CHAR_IT ? CHAR_IT.sx : null, runnerSy: CHAR_IT ? CHAR_IT.sy : null, dashSy: dash, alpha: num(S.lastAlpha, 1), steps: num(S.lastSteps, 0), tDraw: num(R.tDraw, R.t), phase: num(R.phaseDraw, 0) };
    },
    propProbe() { try { const U = G.ART && G.ART.util; if (U && typeof U.propProbe === 'function') return U.propProbe(); if (G.ART && typeof G.ART._propProbe === 'function') return G.ART._propProbe(); } catch (err) { /* ignore */ } return []; },
    jitter(on) { S.jitterN = on === false ? 0 : Math.max(0, Math.floor(num(on === true || on === undefined ? 120 : on, 120))); return S.jitterN; },
    frameCosts() { const F = S.frameCostMs; if (!F) return []; const n = Math.min(F.length, num(S.frameCostI, 0)), out = []; for (let i = num(S.frameCostI, 0) - n; i < num(S.frameCostI, 0); i++) out.push(Math.round(F[i % F.length] * 100) / 100); return out; },
    spawnStats() { return R ? Object.assign({}, R.spawnStats) : null; },
    idleDraws() { return Object.assign({ enemy: 0, boss: 0, heartRunner: 0 }, S.idleDraws || {}); },
    resetIdleDraws() { S.idleDraws = { enemy: 0, boss: 0, heartRunner: 0 }; return true; },
    pt1() {
      if (!R) return null;
      let behindNear = 0;
      for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (!e.dead && !e.passed && !e.prop && !e.isBoss && e.x < R.runner.x) behindNear++; }
      return { below: PT1F.below, nearPlane: PT1F.nearPlane, onScreen: PT1F.enemies, frames: PT1F.frames, framesBelow: PT1F.framesBelow, nearMax: PT1F.nearMax, chevrons: num(R.chevrons, 0), chevronsOccl: num(R.chevronsOccl, 0), chevronsSide: num(R.chevronsSide, 0), chevronsAll: num(S.chevronsDrawn, 0),
        hitLog: (R.hitLog || []).slice(), behindRunner: behindNear, dpr: S.dpr, dprChanges: S.dprChanges, dprProbe: S.dprProbeMed || null, phoneDprSel: S.phoneDprSel || null, cutInDraws: num(S.cutInDraws, 0) };
    },
    /** PLAYTEST1 §4.2 test hook: starts the biome crossfade into biome id (default: the next leg's) on the open road. */
    forceBiome(id) {
      if (!R || !R.biome) return null;
      const B = dget('BIOMES', []) || [];
      const b = (id && B.find && B.find((x) => x && x.id === id)) || biomeFor(R.leg + 1);
      if (!b || b.id === R.biome.id) return null;
      try { if (G.ART && typeof G.ART.warmBiome === 'function') G.ART.warmBiome(b.id); } catch (err) { /* ignore */ }
      R.biomeFrom = R.biome.id; R.biome = b; R.biomeBlendT = 0;
      return b.id;
    },
    /** PLAYTEST1 §1.11: restarts the frame counters of pt1() (frames, framesBelow, nearMax) for a new window. */
    pt1Reset() { PT1F.frames = 0; PT1F.framesBelow = 0; PT1F.nearMax = 0; if (R) R.chevrons = 0; return true; },
    // extra (not in §17): starts a road event or set-piece now, for testing (DESIGN §8.4 ids)
    startEvent(id) {
      if (!runOk('startEvent')) return getState();
      if (!dget('EVENTS.' + id, null)) { dbgWarn('startEvent: unknown event ' + id); return getState(); }
      if (R.stage !== 'road' || R.modal || R.turning) { dbgWarn('startEvent: only on the open road'); return getState(); }
      startEvent(id);
      return getState();
    },
    /* BOSSES2 PA: debug hooks (BOSSES2.md D) */
    /** Straight into that boss's duel at that share of his health; the phases on the way are entered without scenes. */
    bossAt(id, frac, o) {
      if (!runOk('bossAt')) return getState();
      if (o && o.pos > 0) R.leg = Math.floor(o.pos);
      dbgCut();
      if (busySeq() || (R.modal && R.modal.type === 'handoff')) { dbgWarn('bossAt: a sequence is playing'); return getState(); }
      dbgClearModal();
      const w = dget('WORLDS', []).find(q => q.final === id);
      if (w && !(R.worldId === w.id && finalStage(R.leg) && R.plannedBoss === id)) { if (R.worldId !== w.id) DEBUG.world(w.id, 1); if (!finalStage(R.leg)) DEBUG.gotoStage(stagesN()); }   // a final boss: his own world's last stage
      const b = dbgSpawnBoss(id, true);
      if (!b) return getState();
      dbgFight(b);
      const f = clamp(num(frac, 1), 0.001, 1), P = bossPhaseList(b) || EMPTY_LIST;
      let n = 0;
      while (n < P.length - 1 && f <= num(P[n].until, 0)) n++;
      dbgPhase(b, n, false);
      b.hp = f * b.maxHp;
      syncWorld(0);
      return getState();
    },
    /** The boss goes to phase n now, with its scene unless {scene: false}. */
    forcePhase(n, o) {
      if (!runOk('forcePhase')) return getState();
      const b = R.boss;
      if (!b || b.defeated) { dbgWarn('forcePhase: no boss'); return getState(); }
      dbgCut(); dbgClearModal(); dbgFight(b);
      dbgPhase(b, Math.max(0, Math.floor(num(n, 1))), !(o && o.scene === false));
      return getState();
    },
    /** Plays a scene on the present boss (or on that rival, brought here first). 'betray' takes any of the 20 characters. */
    forceScene(kind, id) {
      if (!runOk('forceScene')) return getState();
      dbgCut();
      if (busySeq()) { dbgWarn('forceScene: a sequence is playing'); return getState(); }
      dbgClearModal();
      if (kind === 'betray') {
        const who = id || (R.boss && R.boss.runnerId) || 'circe';
        if (R.boss && R.boss.runnerId === who && !R.boss.final) return DEBUG.forceKill();
        const K = safe('bossKill', G.DATA.bossKill, G.DATA, who);
        if (!runnerDef(who) || !K) { dbgWarn('forceScene: unknown character ' + who); return getState(); }
        const F = SCN('betray', EMPTY);   // the finals' own finisher plays inside FINAL_DEFEAT; here every one is seen with the shared staging
        clearButtons(); if (S.drag) S.drag = null; R.tapMove = null; R.aim = null; W.aim = null; R.ultSeq = null; R.jump = newJump();
        if (R.boss) dbgRemoveBoss();
        R.stage = R.stage === 'boss' ? 'road' : R.stage;
        startBetrayal(null, Object.assign({}, K, { dur: num(F.sec, 4.4), hitAt: num(F.hitAt, 2.9), skipAfter: num(F.skipAfter, 0.4) }), who, true);
        return getState();
      }
      if (kind === 'join') return DEBUG.forceJoin();
      if (!R.boss || (id && R.boss.id !== id)) DEBUG.bossAt(id || R.plannedBoss, 1);
      const b = R.boss;
      if (!b) return getState();
      dbgFight(b);
      const want = kind === 'phase3' ? 2 : kind === 'catchup' ? 0 : 1;
      if ((kind === 'mount' || kind === 'phase2' || kind === 'phase3') && b.phase < want) { dbgPhase(b, want, true); if (R.cut) return getState(); }
      if (kind === 'enrage') { b.mounted = false; b.fury = true; }
      if (!startCut(kind, b.id, null)) dbgWarn('forceScene: ' + kind + ' cannot play now');
      return getState();
    },
    /** The current boss beats the runner now. */
    forceKill() {
      const b = R && R.boss;
      if (!runOk('forceKill') || !b || b.defeated) { dbgWarn('forceKill: no boss'); return getState(); }
      dbgCut(); dbgClearModal(); dbgFight(b);
      R.killedBy = b.id;
      return DEBUG.die();
    },
    /** The current rival is beaten now. */
    forceJoin() {
      const b = R && R.boss;
      if (!runOk('forceJoin') || !b || b.defeated || b.final) { dbgWarn('forceJoin: no rival'); return getState(); }
      dbgCut(); dbgClearModal(); dbgFight(b);
      return DEBUG.killBoss();
    },
    cut() { const c = R && R.cut; return c ? { kind: c.kind, t: Math.round(c.t * 1000) / 1000, sec: c.sec, fired: Object.keys(c.fired) } : null; },
    /** Turns the duel scenes off (or on again), for tests that count frames. */
    scenes(on) { S.scenes = on !== false; if (on === false) dbgCut(); return S.scenes; },
    /* end BOSSES2 PA */
    /* BOSSES2 PC: debug hooks */
    /** One dash through the normal gate (screen terms, as a swipe: x right, y down). In the prologue: what the card says now. */
    prologueDash(dx, dy) {
      const P0 = R && R.prologue, had = P0 ? P0.hold : null;
      const ok = R && !R.ended ? screenDash(dx, dy) : false;
      const P = R && R.prologue, ds = R && R.duel ? R.duel.dash : EMPTY;
      return { ok: !!ok, held: had, hold: P ? P.hold : null, card: P && P.card ? P.card.key : null, want: num(ds.want, 0), got: num(ds.got, 0) };
    },
    /** What the prologue's card would be if the current blow had landed now. */
    prologueFail() { const P = R && R.prologue; return P && P.mv ? proFailCard(P.mv) : null; },
    /* end BOSSES2 PC */
    /* BOSSES2 PB: debug hooks */
    /** The player's shots now. alt = the height it is drawn at; ox, oy = where its owner stood when it left; x0, y0 = where it started. */
    shots() {
      if (!R) return [];
      const V2 = [];
      for (let i = 0; i < R.pshots.length; i++) {
        const p = R.pshots[i];
        if (p.dead) continue;
        shotPlace(p, 1, SPL);
        const t = (p.af && p.af.e) || p.target || null;
        V2.push({ uid: p._suid || (p._suid = (S.suid = num(S.suid, 0) + 1)), kind: p.kind, source: p.source, phase: p.phase || null, x: p.x, y: p.y, vx: num(p.vx, 0), vy: num(p.vy, 0), alt: SPL.alt, groundY: SPL.gy, air: !!p.air, ground: !!(p.ground || p.phase === 'zone') && !p.air, layer: p.layer, follow: p.follow == null ? null : p.follow, ret: !!(p._ret || p.bPhase || p.airHome || (p.af && p.af.ph > 0)), noDraw: !!(p.noDraw || p.hidden), shade: !!p._shade, ox: p._ox, oy: p._oy, x0: p._x0, y0: p._y0, targetId: t ? t.uid : null, targetX: t ? t.x : null, targetFlying: t ? layerOf(t) === 'air' : false, wpts: Array.isArray(p.wpts) ? p.wpts.map(q => q.slice()) : null });
      }
      return V2;
    },
    /** Puts one enemy at (x, y) (o.alt: a flyer's height) and, with hold, keeps it there, still and unhurt by nothing but your own hits. */
    placeEnemy(id, x, y, o) {
      if (!R) return null;
      o = o || {};
      const e = spawnEnemyAt(id, num(x, 600), num(y, 405), { force: true, noBudget: true });
      if (!e) return null;
      e.x = e.px = num(x, 600); e.y = e.py = num(y, 405); e.fadeSec = 0; e.age = 9;
      if (o.hp > 0) e.hp = e.maxHp = o.hp;
      if (o.alt != null) e.alt = o.alt;
      if (o.hold) { S.held = (S.held || []).filter(h => !h.e.dead && R.enemies.indexOf(h.e) >= 0); S.held.push({ e, x: e.x, y: e.y, alt: e.flying ? num(o.alt, 120) : null }); keepHeld(); }
      return e.uid;
    },
    healLog() { return R ? Object.assign({}, R.healed, R.healBy) : {}; },
    aimNext() {
      const f = n => (n ? { uid: n.uid, id: n.e ? n.e.id : null, layer: n.layer, chosen: !!n.chosen, empty: !!n.empty, fixed: !!n.fixed } : { uid: null, id: null, layer: null, chosen: false, empty: false, fixed: false });
      return { attack: f(R && R.aimNext), special: f(R && R.aimNextSp), aim: R && R.aim ? { layer: R.aim.layer, ang: R.aim.target, side: !!R.aim.side, owed: R.aim.owe != null } : null };
    },
    layerLog() { return R ? Object.assign({}, R.layerLog) : {}; },
    flyers() {
      if (!R) return null;
      let alive = 0, incoming = 0;
      for (let i = 0; i < R.enemies.length; i++) { const e = R.enemies[i]; if (e.flying && !e.prop && !e.isBoss && !e.dead && !e.fleeing) alive++; }
      for (let i = 0; i < R.incoming.length; i++) if (R.incoming[i].flying) incoming += R.incoming[i].n;
      return { groups: flyerGroups(), alive, incoming, limit: num(dget('SPAWN.flyers.groups.' + R.worldId, 99), 99) };
    },
    /** Where an enemy's body is drawn on the screen (CSS px), and the bottom edge of the stage panel. */
    drawnAt(uid) {
      const e = R && R.enemies.find((q) => q.uid === uid);
      if (!e) return null;
      const p = projS(e.x, e.y, 0, {}, e.groundY, e.flying ? num(e.alt, 0) : null);
      return { sx: p.sx, sy: p.sy, k: p.k, r: num(e.radius, 14), panel: num(S.skyBand, 0) };
    },
    /* end BOSSES2 PB */
  };

  /* ================================================================== G.Game (CONTRACT) */
  function loop() {
    if (S.raf || !HAS_DOM || typeof requestAnimationFrame !== 'function') return;
    S.lastNow = 0;
    S.raf = requestAnimationFrame(frame);
  }
  const Game = {
    init(canvas, hooks) {
      if (canvas && canvas.getContext) {
        S.canvas = canvas;
        try { S.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d'); } catch (err) { S.ctx = null; warn('getContext', err); }
      }
      S.hooks = hooks && typeof hooks === 'object' ? hooks : {};
      readSettings(null);
      resize();
      bindInput();
      S.inited = true;
      loop();
      return true;
    },
    startRun(cfg) {
      cfg = Object.assign({}, cfg || {});
      if (S.debugStartRunner) { cfg.startRunner = S.debugStartRunner; S.debugStartRunner = null; }
      if (cfg.autopilot == null && S.autopilotPref != null) cfg.autopilot = S.autopilotPref;
      let ok = false;
      try { ok = startRun(cfg) !== false; } catch (err) { warn('startRun', err); ok = false; }
      if (ok && R) {
        W.cfg = W.runConfig = W.config = R.cfg;
        syncWorld(0);
        S.acc = 0;
        S.lastNow = 0;
        if (!S.raf) loop();
      }
      return ok;
    },
    // TUTORIAL D.3
    startPrologue(o) { return startPrologue(o); },
    endPrologue(how) { return endPrologue(how); },
    pause() { return pause(); },
    resume() { resume(); },
    isPaused() { return !!(R && !R.ended && R.modal); },
    isRunning() { return !!(R && !R.ended); },
    applyChoice(choice) { return applyChoice(choice); },
    reroll() { return reroll(); },
    useAbility() { return useAbility(); },
    setAutopilot(on) { setAutopilot(on); },
    getAutopilot() { return R ? !!R.autopilot : !!S.autopilotPref; },
    getHud() { return getHud(); },
    endRun(reason) { return endRun(reason || 'quit'); },
    // RESUME: snapshot() -> plain data | null (a scene plays: keep the last one) | false (nothing left to come back to);
    // startRun({resume: data, settings, autopilot}) goes on from it; settle() ends a win scene early when the page is going away
    snapshot() { return safe('snapshot', snapshot, null); },
    settle() { return safe('settle', settle, null); },
    owed() { return safe('owed', owed, null); },
    canResume(s) { return safe('canResume', snapOk, null, s) === true; },
    /** The run is put away, not ended: it goes on later from its snapshot. The idle road behind the menus takes its place. */
    leave() {
      if (!R || R.ended || R.prologue) return false;
      clearButtons(); S.drag = null; S.rest = null; S.gest = null; S.warmQ = null; S.idlePick = null;
      cleanupLoops();
      R = null; W.boss = null;
      return true;
    },
    resize() { resize(); },
    // optional extras the UI uses when present
    setSettings(s) { if (s && typeof s === 'object') { S.settings = Object.assign(S.settings || {}, s); S.settingsT = 1.5; } },
    skipTurning() { return requestSkip(); },
    skipHandoff() { return requestSkip(); },
    skip(key) { return requestSkip(key === true); },
    getState() { return getState(); },
    // RESTYLE §6.4
    buttonDown(name, layer) { return buttonDown(name, layer); },
    buttonUp(name) { buttonUp(name); },
    shake(amount) { if (R && !R.ended) addTrauma(num(amount, 0.3)); },
    setAutoFire(on) { setAutoFire(on); },
    getAutoFire() { return !!S.autoFire; },
    setOcclusion(rects) { setOcclusion(rects); },
    // DUEL §8.3
    dash(dx, dy) { return R && !R.ended ? screenDash(dx, dy) : false; },
    // PLAYTEST2 items 5 and 13
    jump() { return R && !R.ended ? jump() : false; },
    tapMove(clientX, clientY) { return setTapMove(clientX, clientY); },
    clearButtons() { clearButtons(); if (R && R.duel) { R.duel.combo.lastPressT = -9; R.duel.combo.usedPressT = -9; } },
    // PLAYTEST1 §7.2
    aimMove(dx, dy) { return aimMove(dx, dy); },
    aimEnd() { aimEnd(); },
    /** BOSSES2 PC, C5: how long the three buttons take in this run, in seconds (the pause panel says it); 0 = not owned. */
    reloadSec() {
      if (!R) return null;
      const rs = R.runner.stats, at = btnWeapon('attack'), sp = btnWeapon('special');
      return {
        attack: at ? weaponCooldown(at, rs) * act('attackCdMult', 0.7) : 0,
        special: sp ? Math.max(weaponCooldown(sp, rs), act('specialMinCd', 3.5) * trainSpecialFloorMult(sp, W)) : 0,
        ultimate: R.ability ? chargeTime() : 0,
      };
    },
    setIdleRunner(id) { if (id && runnerDef(id)) { S.idleRunner = id; } else if (!id) S.idleRunner = null; return S.idleRunner || idleRunnerId(); },
    skipUltSeq() { return skipUltSeq(); },
    /** WORLDS F.1: the title's backdrop (a biome id), null = the last road's. A run's end clears it. Returns the biome shown. */
    setIdleBiome(id) {
      const B = dget('BIOMES', []) || [];
      S.idlePick = id && B.some((x) => x && x.id === id) ? id : null;
      if (S.idlePick && G.ART && typeof G.ART.warmBiome === 'function') safe('ART.warmBiome', G.ART.warmBiome, G.ART, S.idlePick);
      return S.idlePick || S.idleBiome;
    },
  };
  function setAutoFire(on) { S.autoFire = !!on; }
  function setOcclusion(rects) {
    S.occl = [];
    if (!Array.isArray(rects)) return;
    for (let i = 0; i < rects.length && i < 8; i++) {
      const r = rects[i];
      if (!r) continue;
      const x = num(r.x, NaN), y = num(r.y, NaN), w = num(r.w, num(r.width, NaN)), h = num(r.h, num(r.height, NaN));
      if (isFinite(x) && isFinite(y) && w > 0 && h > 0) S.occl.push({ x, y, w, h });
    }
  }
  Game.debug = DEBUG;   // GODS §4.6: G.Game.debug.spawnHeartRunner (the same object as __GAME_DEBUG)
  G.Game = Game;
  if (HAS_DOM) {
    try { Object.defineProperty(window, '__GAME_DEBUG', { value: DEBUG, writable: true, configurable: true }); } catch (err) { window.__GAME_DEBUG = DEBUG; }
  }
})();
