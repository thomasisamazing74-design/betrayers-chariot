/* Betrayer's Road: G.CAM, the third-person chase camera (RESTYLE.md §1, §6.1).
 * Owner: P1 (Foundation). Plain browser JS, no modules, no DOM access. Pure maths over G.DATA.CAMERA.
 *
 * The sim keeps its world space (x = travel direction, y = lane depth 300..510, fixed 960 x 540 view).
 * G.CAM projects world points to CSS px on a full-bleed canvas of W x H, seen from behind the chariot.
 * Core is the only per-frame caller (layout on resize, update every frame, snap on run start).
 * Art, the UI and tests may call the pure query functions (project, worldPoint, groundEllipse, tgShape, frame).
 */
window.G = window.G || {};
(() => {
  'use strict';

  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const PI = Math.PI, TAU = PI * 2;

  /* Defaults equal to RESTYLE §1.1, used when G.DATA.CAMERA (or a key of it) is missing. */
  const DEF = {
    back: 260, height: 140, latMul: 1.15, aheadStretch: 0.85, rearCompress: 0.55, zMinFrac: 0.45, fadeLen: 40, far: 2400,
    anchorFollow: 0.85, anchorRate: 4, latFollow: 0.35, latRate: 3, laneCentre: 405,
    runnerYFrac: { portrait: 0.60, landscape: 0.64 }, roadFillW: { portrait: 0.48, landscape: 0.30 },
    runnerMaxFracH: 0.0025, horizonClamp: [0.18, 0.50], bossBoost: 1.5, overscan: 16, simW: 960,
    tgSubdiv: 6, coneSteps: 12,
  };
  function D() { return (G.DATA) || {}; }
  function C() { return D().CAMERA || DEF; }
  function cv(key) { const c = C(); return c[key] !== undefined ? c[key] : DEF[key]; }
  function view() { return D().VIEW || {}; }
  function roadTop() { return num(view().roadTop, 300); }
  function roadBottom() { return num(view().roadBottom, 510); }
  function skyTop() { return num(view().skyTop, 70); }
  function skyBottom() { return num(view().skyBottom, 270); }
  function startX() {
    const ch = D().CHARIOT;
    return num(ch && ch.startX, 0.30) * num(cv('simW'), 960);
  }

  /* ---------------------------------------------------------------- state */
  // L: per-layout constants (layout()); S: per-frame camera state (update/snap/setStub)
  const L = { W: 960, H: 540, portrait: false, yR: 0, roadHalf: 0, f: 0, kR: 0, horizonY: 0, cx: 480, back: 260, height: 140, latMul: 1.15, zMin: 117 };
  const S = { anchorX: 288, camY: 405, ready: false };

  /** RESTYLE §1.2. W, H in CSS px. Sets the layout and returns a copy of it. */
  function layout(W, H) {
    W = Math.max(1, num(W, 960)); H = Math.max(1, num(H, 540));
    const portrait = H > W;
    const key = portrait ? 'portrait' : 'landscape';
    const back = num(cv('back'), 260), height = num(cv('height'), 140), latMul = num(cv('latMul'), 1.15);
    const ryf = cv('runnerYFrac') || DEF.runnerYFrac, rfw = cv('roadFillW') || DEF.roadFillW;
    const hc = cv('horizonClamp') || DEF.horizonClamp;
    const yR = H * num(ryf[key], DEF.runnerYFrac[key]);
    const roadHalf = (roadBottom() - roadTop()) / 2 * latMul;          // (510 - 300) / 2 x latMul
    const fH = num(rfw[key], DEF.roadFillW[key]) * W * back / roadHalf;
    const fCap = num(cv('runnerMaxFracH'), 0.0025) * H * back;
    const f = Math.max(1e-3, Math.min(fH, fCap));
    const kR = f / back;
    const horizonY = clamp(yR - height * kR, H * num(hc[0], 0.18), H * num(hc[1], 0.50));
    L.W = W; L.H = H; L.portrait = portrait; L.yR = yR; L.roadHalf = roadHalf; L.f = f; L.kR = kR;
    L.horizonY = horizonY; L.cx = W / 2; L.back = back; L.height = height; L.latMul = latMul;
    L.zMin = back * num(cv('zMinFrac'), 0.45);
    if (!S.ready) { S.anchorX = startX(); S.camY = num(cv('laneCentre'), 405); S.ready = true; }
    return Object.assign({}, L);
  }
  function ensure() { if (!L.f) layout(L.W, L.H); }

  function runnerOf(R) {
    if (!R) return null;
    if (R.runner && typeof R.runner === 'object') return R.runner;
    return typeof R.x === 'number' ? R : null;                       // a bare {x, y} stub runner is fine too
  }
  /** DUEL §3.3: with R.duelCam = {blend, bx, by} the anchor slides toward the runner-boss pair (anchorToBoss) and camY
   *  toward their lateral midpoint (duel.latFollow), blended by `blend`; without it, exactly the old maths. */
  function targets(r, dc) {
    const sx = startX();
    const rx = num(r && r.x, sx);
    let tx = lerp(sx, rx, num(cv('anchorFollow'), 0.85));
    const lc = num(cv('laneCentre'), 405);
    const ry = num(r && r.y, lc);
    let ty = lerp(lc, ry, num(cv('latFollow'), 0.35));
    const bl = dc ? clamp(num(dc.blend, 0), 0, 1) : 0;
    if (bl > 0 && typeof dc.bx === 'number' && typeof dc.by === 'number') {
      const du = cv('duel') || {};
      const dax = lerp(rx, dc.bx, num(du.anchorToBoss, 0.35));
      const day = lerp(lc, (ry + dc.by) / 2, num(du.latFollow, 0.5));
      tx = lerp(tx, dax, bl); ty = lerp(ty, day, bl);
    }
    return [tx, ty];
  }
  function duelCamOf(R) { return R && R.duelCam && typeof R.duelCam === 'object' ? R.duelCam : null; }
  /** RESTYLE §1.3: per-frame smoothing toward the runner. R is core's run (R.runner used) or a bare {x, y}. dt in s. */
  function update(R, dt) {
    ensure();
    const r = runnerOf(R);
    if (!r) return;
    dt = clamp(num(dt, 0), 0, 0.25);
    const t = targets(r, duelCamOf(R));
    S.anchorX += (t[0] - S.anchorX) * (1 - Math.exp(-num(cv('anchorRate'), 4) * dt));
    S.camY += (t[1] - S.camY) * (1 - Math.exp(-num(cv('latRate'), 3) * dt));
    S.ready = true;
  }
  /** Jump straight to the targets (run start, the idle screen). */
  function snap(R) {
    ensure();
    const r = runnerOf(R);
    const t = targets(r, duelCamOf(R));
    S.anchorX = t[0]; S.camY = t[1]; S.ready = true;
  }

  /* ---------------------------------------------------------------- projection */
  /** Raw depth of world x (may be below zMin or negative for points far behind). */
  function zOf(x) {
    let d = num(x, S.anchorX) - S.anchorX;
    d = d >= 0 ? d * num(cv('aheadStretch'), 0.85) : d * num(cv('rearCompress'), 0.55);
    return L.back + d;
  }
  /** Inverse of zOf for z >= zMin. */
  function xOfZ(z) {
    const d = z - L.back;
    return S.anchorX + (d >= 0 ? d / num(cv('aheadStretch'), 0.85) : d / num(cv('rearCompress'), 0.55));
  }
  /** RESTYLE §1.4. World (x, lateral y, altitude) -> {sx, sy, k, z, vis}. sx, sy in CSS px; k = CSS px per world unit. */
  function project(x, y, alt, out) {
    ensure();
    out = out || {};
    const zr = zOf(x);
    const zMin = L.zMin, fadeLen = Math.max(1e-6, num(cv('fadeLen'), 40));
    let vis = zr >= zMin ? 1 : clamp01(1 - (zMin - zr) / fadeLen);
    const z = zr > zMin ? zr : zMin;
    const k = L.f / z;
    out.sx = L.cx + (num(y, S.camY) - S.camY) * L.latMul * k;
    out.sy = L.horizonY + (L.height - num(alt, 0)) * k;
    out.k = k;
    out.z = z;
    out.zr = zr;
    if (z > num(cv('far'), 2400)) vis = 0;
    out.vis = vis;
    return out;
  }
  /** Screen point -> world {x, y} on the ground plane (alt 0). Core uses it for tap to move; debug and tests too. Above the horizon: x = far. */
  function unproject(sx, sy, out) {
    ensure();
    out = out || {};
    const far = num(cv('far'), 2400);
    let k = (num(sy, 0) - L.horizonY) / L.height;
    if (!(k > L.f / far)) k = L.f / far;
    let z = L.f / k;
    if (z < L.zMin) z = L.zMin;
    out.x = xOfZ(z);
    out.y = S.camY + (num(sx, L.cx) - L.cx) / (L.latMul * (L.f / z));
    return out;
  }
  /** RESTYLE §1.4 sky mapping: an old side-view y (sky band above roadTop) -> lateral + altitude.
   *  groundY (optional): the entity's own ground lane, which wins. Returns out = {x, lat, alt}. */
  function worldPoint(x, y, out, groundY) {
    out = out || {};
    out.x = num(x, 0);
    y = num(y, 405);
    const rt = roadTop(), rb = roadBottom();
    if (typeof groundY === 'number' && isFinite(groundY)) {
      out.lat = groundY; out.alt = groundY - y;
    } else if (y >= rt) {
      out.lat = y; out.alt = 0;
    } else {
      const k = clamp01((y - skyTop()) / Math.max(1, skyBottom() - skyTop()));
      out.lat = rt + 20 + k * (rb - rt - 40);
      out.alt = out.lat - y;
    }
    return out;
  }
  /** Vertical squash of a ground circle at depth z (0.40 at the runner). */
  function flat(z) {
    z = Math.max(L.zMin || 1, num(z, L.back));
    return (num(cv('aheadStretch'), 0.85) * L.height / z) / L.latMul;
  }
  /** A ground disc of world radius r at (x, y): {cx, cy, rx, ry, k, z, vis} in CSS px. */
  function groundEllipse(x, y, r, out) {
    const p = project(x, y, 0, TMP);
    out = out || {};
    const rx = Math.max(0, num(r, 0)) * L.latMul * p.k;
    out.cx = p.sx; out.cy = p.sy; out.rx = rx; out.ry = rx * flat(p.z); out.k = p.k; out.z = p.z; out.vis = p.vis;
    return out;
  }
  const TMP = {};

  /* ---------------------------------------------------------------- telegraph shapes */
  function angU(a) { a = num(a, 0); return (a > 13 || a < -13) ? a * PI / 180 : a; }       // degrees if |a| > 13 (art_fx rule)
  function sprU(a, d) { a = num(a, d); return a > TAU + 0.01 ? a * PI / 180 : a; }
  function dirOf(v, d) {                                                                 // -1 | 0 | 1 (art_fx tgDir rule)
    if (typeof v !== 'number' || v !== v) return d;
    if (v === 0) return 0;
    if (v === 1 || v === -1) return v;
    const c = Math.cos(v);
    return Math.abs(c) < 0.3 ? 0 : (c < 0 ? -1 : 1);
  }
  function lanes() { const v = view(); return Array.isArray(v.lanes) && v.lanes.length ? v.lanes : [335, 405, 475]; }
  function laneBounds() { const v = view(); return Array.isArray(v.laneBounds) && v.laneBounds.length ? v.laneBounds : [[300, 370], [370, 440], [440, 510]]; }
  function ptX(p) { return Array.isArray(p) ? p[0] : (p ? p.x : 0); }
  function ptY(p) { return Array.isArray(p) ? p[1] : (p ? p.y : 0); }

  const PP = {};
  function pushProj(pts, x, y) { project(x, y, 0, PP); pts.push([PP.sx, PP.sy]); }
  /** Project a closed world polygon [[x,y],...] corner by corner, every edge split into n segments. */
  function polyProj(corners, n) {
    const pts = [];
    n = Math.max(1, n | 0);
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i], b = corners[(i + 1) % corners.length];
      for (let j = 0; j < n; j++) { const t = j / n; pushProj(pts, lerp(a[0], b[0], t), lerp(a[1], b[1], t)); }
    }
    return pts;
  }
  /** Project an open world polyline, every segment split into n. */
  function lineProj(points, n) {
    const pts = [];
    n = Math.max(1, n | 0);
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      if (i === points.length - 1) { pushProj(pts, a[0], a[1]); break; }
      const b = points[i + 1];
      for (let j = 0; j < n; j++) { const t = j / n; pushProj(pts, lerp(a[0], b[0], t), lerp(a[1], b[1], t)); }
    }
    return pts;
  }
  /** x extent of a road-long telegraph (lane, stripe, bracket): the rule today's art uses (art_fx tgBand / tgBracket). */
  function roadExtent(tg, dDef) {
    const x = num(tg.x, 0), len = num(tg.len, NaN);
    const d = dirOf(tg.dir, dDef);
    if (len > 0) { const x0 = d < 0 ? x - len : x; return [x0, x0 + len]; }
    return [num(tg.x0, S.anchorX - 200), num(tg.x1, S.anchorX + 900)];
  }
  function finish(o, tg, cxw, cyw) {
    const p = project(cxw, cyw, 0, TMP);
    o.z = p.z; o.vis = p.vis; o.k = p.k;
    o.shape = typeof tg.shape === 'string' ? tg.shape : 'circle';
    o.t = clamp01(num(tg.t, 0));
    if (tg.safe === true || tg.color === 'safe' || o.shape === 'safe' || o.shape === 'chevron') o.style = 'safe';
    return o;
  }
  /**
   * RESTYLE §1.4: the screen shape of a telegraph (CSS px). Never throws; unknown shapes draw as a circle.
   * Returns one of:
   *   {type:'ellipse', cx, cy, rx, ry, r0Frac?, ...common}
   *   {type:'poly', pts:[[sx,sy],...], open?:true, lw?, dir?, ...common}
   *   {type:'point', cx, cy, ...common}           ('edge'/'chevron_edge'/'glow'/'spawn' markers)
   * common: {shape (tg.shape), t (0..1), z (depth of the tg centre, sort far first), vis, k (px per unit at the centre),
   *          style:'safe' (only for safe shapes)}
   */
  function tgShape(tg) {
    ensure();
    tg = tg || {};
    const shape = typeof tg.shape === 'string' ? tg.shape : 'circle';
    const n = num(cv('tgSubdiv'), 6);
    const x = num(tg.x, S.anchorX), y = num(tg.y, num(cv('laneCentre'), 405));
    const rt = roadTop(), rb = roadBottom();
    try {
      switch (shape) {
        case 'circle': case 'arc': case 'ring': {
          const r = Math.max(0, num(tg.r, shape === 'circle' ? 40 : 120));
          const e = groundEllipse(x, y, r, {});
          const o = { type: 'ellipse', cx: e.cx, cy: e.cy, rx: e.rx, ry: e.ry };
          if (shape !== 'circle') {
            const r0 = shape === 'ring' ? num(tg.r0, r - num(tg.width, 20)) : num(tg.r0, 0);
            o.r0Frac = r > 0 ? clamp01(r0 / r) : 0;
            if (shape === 'arc') { o.angle = angU(tg.angle); o.spread = sprU(tg.spread, 0); }
          }
          return finish(o, tg, x, y);
        }
        case 'cone': {
          const a = angU(tg.angle), sp = sprU(tg.spread, PI / 3), len = num(tg.len, num(tg.r, 240));
          const steps = Math.max(2, num(cv('coneSteps'), 12) | 0);
          const pts = [];
          const a0 = a - sp / 2, a1 = a + sp / 2;
          // apex -> first rim point (subdivided), the 12-step arc, rim -> apex (subdivided)
          const e0 = [x + Math.cos(a0) * len, y + Math.sin(a0) * len], e1 = [x + Math.cos(a1) * len, y + Math.sin(a1) * len];
          for (let j = 0; j < n; j++) { const t = j / n; pushProj(pts, lerp(x, e0[0], t), lerp(y, e0[1], t)); }
          for (let j = 0; j <= steps; j++) { const aa = lerp(a0, a1, j / steps); pushProj(pts, x + Math.cos(aa) * len, y + Math.sin(aa) * len); }
          for (let j = 1; j < n; j++) { const t = j / n; pushProj(pts, lerp(e1[0], x, t), lerp(e1[1], y, t)); }
          return finish({ type: 'poly', pts }, tg, x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5);
        }
        case 'line': {
          let x2 = tg.x2, y2 = tg.y2;
          if (typeof x2 !== 'number' || typeof y2 !== 'number') {
            const a = angU(tg.angle), len = num(tg.len, 600);
            x2 = x + Math.cos(a) * len; y2 = y + Math.sin(a) * len;
          }
          const w = Math.max(4, num(tg.width, 8)) / 2;
          const dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1;
          const nx = -dy / l * w, ny = dx / l * w;
          const pts = polyProj([[x + nx, y + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x - nx, y - ny]], n);
          return finish({ type: 'poly', pts }, tg, (x + x2) / 2, (y + y2) / 2);
        }
        case 'lane': case 'stripe': case 'safe': case 'chevron': {
          let y0, y1, cy = y;
          if (shape === 'lane') {
            const LB = laneBounds(), LN = lanes();
            let li = typeof tg.lane === 'number' && LB[tg.lane | 0] ? (tg.lane | 0) : -1;
            if (li >= 0) cy = num(LN[li], cy);
            else for (let i = 0; i < LB.length; i++) if (cy >= LB[i][0] && cy <= LB[i][1]) { li = i; break; }
            if (li >= 0) { y0 = LB[li][0]; y1 = LB[li][1]; }
            else { const h = num(tg.width, num(view().laneHeight, 70)) / 2; y0 = cy - h; y1 = cy + h; }
          } else {
            const h = num(tg.width, shape === 'stripe' ? num(view().stripeHeight, 50) : 50) / 2;
            y0 = cy - h; y1 = cy + h;
          }
          let x0, x1;
          if (shape === 'safe' || shape === 'chevron') { const len = num(tg.len, 160); x0 = x - len / 2; x1 = x + len / 2; }
          else { const e = roadExtent(tg, -1); x0 = e[0]; x1 = e[1]; }
          const pts = polyProj([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], n);
          return finish({ type: 'poly', pts, dir: dirOf(tg.dir, -1) }, tg, (x0 + x1) / 2, cy);
        }
        case 'band': {
          // foes sets band x as the CENTRE (foes.js: x: w/2, len: w+40), as today's art draws it: x +- len/2
          const len = num(tg.len, num(cv('simW'), 960)), h = num(tg.width, 120) / 2;
          const x0 = x - len / 2, x1 = x + len / 2;
          const pts = polyProj([[x0, y - h], [x1, y - h], [x1, y + h], [x0, y + h]], n);
          return finish({ type: 'poly', pts, dir: dirOf(tg.dir, 0) }, tg, x, y);
        }
        case 'column': {
          const w = num(tg.width, num(tg.r, 30) * 2) / 2;
          const pts = polyProj([[x - w, rt], [x + w, rt], [x + w, rb], [x - w, rb]], n);
          return finish({ type: 'poly', pts }, tg, x, (rt + rb) / 2);
        }
        case 'bracket': {
          if (Array.isArray(tg.points) && tg.points.length > 1) {
            const P = tg.points.map(p => [num(ptX(p), 0), num(ptY(p), 0)]);
            return finish({ type: 'poly', pts: lineProj(P, n), open: true, lw: Math.max(4, num(tg.width, 36)) * L.latMul * project(P[0][0], P[0][1], 0, TMP).k }, tg, P[0][0], P[0][1]);
          }
          // foes' bracket (the bone chariot's ram): x, len, width, dir -> the rectangle of its lane run
          const e = roadExtent(tg, -1), h = num(tg.width, 60) / 2;
          const dd = dirOf(tg.dir, -1);
          const pts = polyProj([[e[0], y - h], [e[1], y - h], [e[1], y + h], [e[0], y + h]], n);
          return finish({ type: 'poly', pts, dir: dd === 0 ? -1 : dd }, tg, (e[0] + e[1]) / 2, y);
        }
        case 'path': {
          const src = Array.isArray(tg.points) && tg.points.length ? tg.points : [[x, y]];
          const P = src.map(p => [num(ptX(p), 0), num(ptY(p), 0)]);
          if (P.length < 2) P.push([P[0][0] + 1, P[0][1]]);                                // always at least a segment
          const pts = lineProj(P, n);
          const mid = P[(P.length / 2) | 0];
          const k = project(mid[0], mid[1], 0, TMP).k;
          return finish({ type: 'poly', pts, open: true, lw: Math.max(4, num(tg.width, 36)) * L.latMul * k }, tg, mid[0], mid[1]);
        }
        case 'edge': case 'chevron_edge': case 'glow': case 'spawn': {
          const p = project(x, y, 0, {});
          return finish({ type: 'point', cx: p.sx, cy: p.sy, dir: dirOf(tg.dir, 0) }, tg, x, y);
        }
        default: {
          const e = groundEllipse(x, y, Math.max(0, num(tg.r, 40)), {});
          return finish({ type: 'ellipse', cx: e.cx, cy: e.cy, rx: e.rx, ry: e.ry }, tg, x, y);
        }
      }
    } catch (err) {
      const p = project(x, y, 0, {});
      return { type: 'ellipse', cx: p.sx, cy: p.sy, rx: 40 * L.latMul * p.k, ry: 40 * L.latMul * p.k * flat(p.z), z: p.z, vis: p.vis, k: p.k, shape, t: 0 };
    }
  }

  /** Read-only snapshot for art (wx.cam) and tests; also carries the pure query functions. */
  function frame() {
    ensure();
    return {
      W: L.W, H: L.H, portrait: L.portrait, f: L.f, kR: L.kR, yR: L.yR, horizonY: L.horizonY, cx: L.cx,
      camY: S.camY, anchorX: S.anchorX, back: L.back, height: L.height, latMul: L.latMul, zMin: L.zMin,
      overscan: num(cv('overscan'), 16), roadTop: roadTop(), roadBottom: roadBottom(),
      project, worldPoint, groundEllipse, flat, zOf,
    };
  }
  /** Tests and sheets: force any of {W, H, anchorX, camY}. W/H re-run layout. */
  function setStub(o) {
    o = o || {};
    if (o.W != null || o.H != null) layout(num(o.W, L.W), num(o.H, L.H));
    else ensure();
    if (o.anchorX != null) S.anchorX = num(o.anchorX, S.anchorX);
    if (o.camY != null) S.camY = num(o.camY, S.camY);
    S.ready = true;
    return frame();
  }

  G.CAM = {
    layout, update, snap,
    zOf, project, unproject,
    worldPoint, flat, groundEllipse, tgShape,
    frame, setStub,
  };
  layout(960, 540);
})();
