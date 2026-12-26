/* BETRAYER'S ROAD - foes.js
 * Enemy behaviours (G.FOES_IMPL) and the eight boss forms (G.BOSSES_IMPL), per DESIGN.md §6, §7 and §15.6,
 * plus the boss side of the duel (DUEL.md §3.2, §3.4-3.5, §3.8): while world.duel.on each boss fights from its
 * phase's `duel` list with `duelMods`, one telegraphed move at a time, and writes b.duelMove / b.duelPose /
 * b.opening / b.grounded for core and the art. With world.duel missing or off, behaviour is exactly as before.
 * Plain browser script: no modules, no libraries. Every number comes from G.DATA (js/data.js); the few local
 * fallbacks only keep the game alive when data is missing.
 *
 * Conventions used with core (CONTRACT "Enemies and bosses"):
 *  - Enemies steer through e.vx / e.vy (core integrates them, applies slows, roots and knockback).
 *  - Flyers: e.y is the ground point (shadow), e.alt the visual altitude (DESIGN §3.1 collision plane).
 *    e.diving marks the moments a flyer is low enough to touch the runner.
 *  - Bosses move themselves (b.x / b.y) and leave b.vx = b.vy = 0, so b.facing stays the mount's own;
 *    b.mvx / b.mvy carry the velocity for anyone who wants it.
 *  - Every boss telegraph, shot, zone and ring carries owner: b, boss: true and one instance id per attack use.
 *  - Shootable hostile projectiles (orbs, wisps, spirits, the thread knot, labyrinth walls) carry
 *    shootable: true, hp, maxHp; foes.js checks player projectiles against them itself unless core sets
 *    world.hitsHostileShots = true.
 *  - Runner damage over time (burn, poison, thread) is ticked here (dot: true hits every 0.5 s); the matching
 *    runner status passed to core is cosmetic only (no dps).
 */
window.G = window.G || {};
(function () {
  'use strict';
  const G = window.G;
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const FALLBACK_VIEW = { w: 960, h: 540, top: 0, skyTop: 70, skyBottom: 270, roadTop: 300, roadBottom: 510, lanes: [335, 405, 475], laneHeight: 70 };
  const EMPTY = Object.freeze({});

  /* ================================================================== small maths */
  function N(v, d) { return typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
  function angTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
  function angNorm(a) { a = a % TAU; if (a > Math.PI) a -= TAU; else if (a <= -Math.PI) a += TAU; return a; }
  function sgn(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function approach(cur, target, step) { return cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step); }
  function segDist2(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
    let t = l2 > 0 ? ((px - x1) * vx + (py - y1) * vy) / l2 : 0;
    t = clamp01(t);
    const dx = px - (x1 + vx * t), dy = py - (y1 + vy * t);
    return dx * dx + dy * dy;
  }

  /* ================================================================== data access */
  function D() { return G.DATA || null; }
  function dget(path, d) {
    const root = D();
    if (!root) return d;
    let o = root;
    const parts = path.split('.');
    for (let i = 0; i < parts.length; i++) { if (o == null || typeof o !== 'object') return d; o = o[parts[i]]; }
    return o === undefined || o === null ? d : o;
  }
  function enemyDef(id) { const E = dget('ENEMIES', null); return E && E[id] ? E[id] : null; }
  function prm(e) { return (e && e.def && e.def.params) || ((enemyDef(e && e.id) || EMPTY).params) || EMPTY; }
  function bossDef(id) { const B = dget('BOSSES', null); return B && B[id] ? B[id] : null; }
  function view(world) { return (world && world.view) || dget('VIEW', null) || FALLBACK_VIEW; }
  function VW(world) { return N(view(world).w, 960); }
  function roadTop(world) { return N(view(world).roadTop, 300); }
  function roadBot(world) { return N(view(world).roadBottom, 510); }
  function skyTop(world) { return N(view(world).skyTop, 70); }
  function skyBot(world) { return N(view(world).skyBottom, 270); }
  function lanes(world) { const L = view(world).lanes; return Array.isArray(L) && L.length >= 3 ? L : FALLBACK_VIEW.lanes; }
  function laneH(world) { return N(view(world).laneHeight, 70); }
  /** Lane membership by ground y (DESIGN §4.0): the lane whose 70 u band holds y. */
  function laneOf(world, y) {
    const L = lanes(world), h = laneH(world);
    for (let i = 0; i < L.length; i++) if (y < L[i] + h / 2) return i;
    return L.length - 1;
  }
  function holdScale(world) {
    const f = D() && D().holdOffsetScale;
    try { if (typeof f === 'function') return f(VW(world)); } catch (err) { /* fall through */ }
    return Math.max(0.6, VW(world) / 960);
  }
  /** Hold points and blink targets on narrow views: x in [r + 10, w - r - 10] (DESIGN §6). */
  function clampX(world, x, r) { const w = VW(world); return clamp(x, r + 10, Math.max(r + 10, w - r - 10)); }
  function clampRoadY(world, y, m) { m = N(m, 12); return clamp(y, roadTop(world) + m, roadBot(world) - m); }
  function minTele() { return N(dget('TELEGRAPH.minSec', 0.6), 0.6); }
  function rng(world) { try { if (world && typeof world.rng === 'function') { const v = world.rng(); if (typeof v === 'number') return v; } } catch (err) { /* ignore */ } return Math.random(); }
  function rnd(world, a, b) { return a + (b - a) * rng(world); }
  function runnerOf(world) {
    const r = world && world.runner;
    if (r && typeof r.x === 'number') return r;
    return { x: VW(world) * 0.3, y: 405, radius: 16, hp: 1, maxHp: 1, stats: {}, invuln: 0, vx: 0, vy: 0 };
  }
  function runnerMove(world) {
    const r = runnerOf(world), st = r.stats || EMPTY;
    let mv = N(st.move, N(st.speed, 200));
    const sl = r.status && r.status.slow;
    if (sl && N(sl.sec, 0) > 0) mv *= sl.frac != null ? 1 - clamp(N(sl.frac, 0), 0, 0.9) : clamp(N(sl.mult, 1), 0.1, 1);
    if (N(r.zoneSlow, 0) > 0) mv *= 1 - r.zoneSlow;
    return Math.max(1, mv);
  }
  function scrollSpeed(world) {
    if (world && typeof world.scrollSpeed === 'number') return world.scrollSpeed;
    if (world && typeof world.scroll === 'number') return world.scroll;
    const f = D() && D().scrollSpeed;
    try { if (typeof f === 'function') return N(f(N(world && world.leg, 1)), 120); } catch (err) { /* fall through */ }
    return 120;
  }
  function diffHp(world) {
    const d = world && world.difficulty;
    if (d && typeof d.hp === 'number') return d.hp;
    const H = D() && D().H;
    try { if (typeof H === 'function') return N(H(N(world && world.distance, 0) / 1000), 1); } catch (err) { /* fall through */ }
    return 1;
  }
  function diffDmg(world) {
    const d = world && world.difficulty;
    if (d && typeof d.damage === 'number') return d.damage;
    const f = D() && D().Dm;
    try { if (typeof f === 'function') return N(f(N(world && world.distance, 0) / 1000), 1); } catch (err) { /* fall through */ }
    return 1;
  }
  /** Damage scale of an enemy's own attacks: its spawn-time damage over the table damage (Dm(D), Grave-touched ×1.25). */
  function eK(e, world) {
    const def = (e && e.def) || enemyDef(e && e.id);
    const base = def ? N(def.damage, 0) : 0;
    if (base > 0 && typeof e.damage === 'number') return e.damage / base;
    return diffDmg(world);
  }
  /** Speed scale of an enemy: its spawn-time speed over the table speed (Sp(D)). */
  function sK(e) {
    const def = (e && e.def) || enemyDef(e && e.id);
    const base = def ? N(def.speed, 0) : 0;
    return base > 0 && typeof e.speed === 'number' ? e.speed / base : 1;
  }
  function bK(b, world) { return N(b && b.damage, diffDmg(world)); }

  /* ================================================================== world actions (guarded) */
  function sfx(world, name, opts) { try { if (name && world && typeof world.sfx === 'function') world.sfx(name, opts); } catch (err) { /* ignore */ } }
  function shake(world, a, s) { try { if (world && typeof world.shake === 'function') world.shake(a, s); } catch (err) { /* ignore */ } }
  function fx(world, kind, x, y, s) { try { if (world && typeof world.addEffect === 'function') world.addEffect(kind, x, y, s || {}); } catch (err) { /* ignore */ } }
  function hurt(world, amount, source, opts) {
    if (!world || typeof world.hurtRunner !== 'function') return null;
    return world.hurtRunner(amount, source, opts || {});
  }
  function shot(world, p) {
    p.hostile = true;
    if (world && typeof world.enemyShot === 'function') { const q = world.enemyShot(p); return q || p; }
    p.dead = true;
    return p;
  }
  function zone(world, z) {
    z.hostile = true;
    if (world && typeof world.enemyZone === 'function') { const q = world.enemyZone(z); return q || z; }
    z.dead = true;
    return z;
  }
  function ring(world, rg) {
    rg.hostile = true;
    if (world && typeof world.enemyRing === 'function') { const q = world.enemyRing(rg); return q || rg; }
    rg.dead = true;
    return rg;
  }
  /** Telegraph through core; without core's telegraph system foes.js runs the timer itself. */
  function tele(world, tg) {
    tg.delay = Math.max(0, N(tg.delay, 0.8));
    if (world && typeof world.telegraph === 'function') { const q = world.telegraph(tg); return q || tg; }
    tg.elapsed = 0; tg.t = 0; tg.done = false;
    ST.fbTgs.push(tg);
    return tg;
  }
  function tgLive(tg) { return !!tg && !tg.done && !tg.cancelled; }
  function tgProg(tg) { return tg ? clamp01(N(tg.t, 0)) : 0; }
  /* ANIM P3, B1: drawing only. e.telegraph stays 1 for good once a warning has fired, and the auto-aim's score reads it, so it is left as it is; e.tele01 is the
   * warning that runs now, 0 when none does: the picture's wind-up ends with the blow (core.js enemyS). */
  function tele01(e, a, b) { e.tele01 = Math.max(tgLive(a) && !a.holding ? Math.max(0.001, tgProg(a)) : 0, tgLive(b) && !b.holding ? Math.max(0.001, tgProg(b)) : 0); }   // (holding: a charge keeps its stripe on the lane, but he runs already)
  function cancelTg(tg) { if (tg && !tg.done) { tg.cancelled = true; tg.onFire = null; tg.update = null; } }

  /** Point-in-shape, mirroring core's conventions (stripe/lane 50/70 u bands, rect by centre or x0..x1, cone len|r). */
  function inShape(world, shape, q, x, y, pad) {
    pad = N(pad, 0);
    const w = VW(world);
    switch (shape) {
      case 'circle': return dist(x, y, q.x, q.y) <= N(q.r, 40) + pad;
      case 'ring': { const d = dist(x, y, q.x, q.y); return d <= N(q.r, 60) + pad && d >= N(q.r0, N(q.r, 60) - N(q.width, 20)) - pad; }
      case 'cone': {
        const L = N(q.len, N(q.r, 240)), d = dist(x, y, q.x, q.y);
        if (d > L + pad) return false;
        if (d < pad + 4) return true;
        return Math.abs(angNorm(angTo(q.x, q.y, x, y) - N(q.angle, 0))) <= N(q.spread, Math.PI / 3) / 2 + Math.atan2(pad, Math.max(1, d));
      }
      case 'arc': {
        const d = dist(x, y, q.x, q.y);
        if (d > N(q.r, 120) + pad || d < N(q.r0, 0) - pad) return false;
        const sp = N(q.spread, 0);
        if (!(sp > 0)) return true;
        return Math.abs(angNorm(angTo(q.x, q.y, x, y) - N(q.angle, 0))) <= sp / 2 + Math.atan2(pad, Math.max(1, d));
      }
      case 'stripe': case 'lane': {
        let cy = q.y;
        const h = N(q.width, shape === 'lane' ? laneH(world) : 50);
        if (shape === 'lane' && typeof q.lane === 'number') { const L = lanes(world); if (L[q.lane | 0] !== undefined) cy = L[q.lane | 0]; }
        if (Math.abs(y - cy) > h / 2 + pad) return false;
        const L = N(q.len, 0);
        if (L > 0) { const dr = N(q.dir, -1) < 0 ? -1 : 1; const x0 = dr < 0 ? q.x - L : q.x, x1 = dr < 0 ? q.x : q.x + L; return x >= x0 - pad && x <= x1 + pad; }
        return x >= -pad - 20 && x <= w + pad + 20;
      }
      case 'line': {
        let x2 = q.x2, y2 = q.y2;
        if (typeof x2 !== 'number' || typeof y2 !== 'number') { const a = N(q.angle, 0), L = N(q.len, 600); x2 = q.x + Math.cos(a) * L; y2 = q.y + Math.sin(a) * L; }
        const hw = Math.max(6, N(q.width, 20) / 2) + pad;
        return segDist2(x, y, q.x, q.y, x2, y2) <= hw * hw;
      }
      case 'band': return Math.abs(x - q.x) <= N(q.len, w) / 2 + pad && Math.abs(y - q.y) <= N(q.width, 120) / 2 + pad;
      case 'bracket': {
        const L = N(q.len, w * 0.6), h = N(q.width, 60), dr = N(q.dir, -1) < 0 ? -1 : 1;
        const x0 = dr < 0 ? q.x - L : q.x, x1 = dr < 0 ? q.x : q.x + L;
        return x >= x0 - pad && x <= x1 + pad && Math.abs(y - q.y) <= h / 2 + pad;
      }
      case 'path': {
        const pts = q.points;
        if (!Array.isArray(pts) || pts.length < 2) return false;
        const hw = N(q.width, 36) / 2 + pad;
        for (let i = 1; i < pts.length; i++) if (segDist2(x, y, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= hw * hw) return true;
        return false;
      }
      case 'rect': {
        if (q.x0 != null) return x >= q.x0 - pad && x <= q.x1 + pad && y >= q.y0 - pad && y <= q.y1 + pad;
        return Math.abs(x - q.x) <= N(q.w, N(q.width, 100)) / 2 + pad && Math.abs(y - q.y) <= N(q.h, N(q.height, 60)) / 2 + pad;
      }
      default: return dist(x, y, q.x, q.y) <= N(q.r, 40) + pad;
    }
  }
  function runnerIn(world, shape, q) { const r = runnerOf(world); return inShape(world, shape, q, r.x, r.y, N(r.radius, 16) * 0.6); }
  /** Damages the runner when inside the shape now; returns true when inside (core's world.hitArea, or the same rule here). */
  function hitA(world, shape, q, damage, opts) {
    if (world && typeof world.hitArea === 'function') return !!world.hitArea(shape, q, damage, opts || {});
    if (!runnerIn(world, shape, q)) return false;
    hurt(world, damage, (opts && opts.source) || q.source || 'hazard', opts);
    return true;
  }

  /* ================================================================== per-frame state: runner damage over time, fallback telegraphs */
  const ST = { lastT: null, runnerRef: null, runnerId: null, dots: [], fbTgs: [], frame: 0 };
  function resetState() { ST.dots.length = 0; ST.fbTgs.length = 0; }
  function frameTick(world, dt) {
    if (!world) return;
    const t = typeof world.t === 'number' ? world.t : null;
    if (t !== null) {
      if (ST.lastT !== null && Math.abs(t - ST.lastT) < 1e-9) return;
      if (ST.lastT !== null && t < ST.lastT - 1e-6) resetState();
      ST.lastT = t;
    }
    ST.frame++;
    const r = world.runner;
    if (r && (r !== ST.runnerRef || r.id !== ST.runnerId)) {
      if (ST.runnerRef) ST.dots.length = 0;
      ST.runnerRef = r; ST.runnerId = r.id;
    }
    dt = N(dt, 0);
    if (!(dt > 0)) return;
    // damage over time on the runner (DESIGN §4.0: ticks ignore invulnerability and grant none)
    const ds = ST.dots;
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i];
      if (d.dead) continue;
      if (d.stop && d.stop()) { d.dead = true; continue; }
      d.acc += dt;
      while (d.acc >= d.tick - 1e-6 && d.n > 0) {
        d.acc -= d.tick; d.n--;
        hurt(world, d.dps * d.tick, d.src, { dot: true, instance: d.inst, kind: d.kind });
      }
      if (d.n <= 0) d.dead = true;
    }
    if (ds.length > 24 || ds.some(d => d.dead)) ST.dots = ds.filter(d => !d.dead);
    // telegraphs when core has no telegraph system
    const ts = ST.fbTgs;
    for (let i = 0; i < ts.length; i++) {
      const tg = ts[i];
      if (tg.done) continue;
      if (tg.cancelled) { tg.done = true; continue; }
      const o = tg.owner || tg.follow;
      if (o && o.dead && !o.isBoss) { tg.done = true; continue; }
      if (tg.follow && !tg.follow.dead) { tg.x = tg.follow.x + N(tg.fx, 0); tg.y = tg.follow.y + N(tg.fy, 0); }
      if (typeof tg.update === 'function') tg.update(tg, dt, world);
      tg.elapsed += dt;
      tg.t = tg.delay > 0 ? clamp01(tg.elapsed / tg.delay) : 1;
      if (tg.elapsed >= tg.delay) {
        if (tg.life != null && tg.info) { tg.life -= dt; if (tg.life > 0) continue; }
        tg.done = true;
        if (typeof tg.onFire === 'function') tg.onFire(tg, world);
      }
    }
    if (ts.length && ts.some(q => q.done)) ST.fbTgs = ts.filter(q => !q.done);
  }
  /** A runner damage-over-time effect (burn, poison, thread): dps for sec, ticking every 0.5 s. */
  function addDot(world, src, dps, sec, inst, kind, stop) {
    if (!(dps > 0) || !(sec > 0)) return null;
    const tick = 0.5;
    const key = String(kind || src);
    for (let i = 0; i < ST.dots.length; i++) {
      const d = ST.dots[i];
      if (!d.dead && d.key === key) { d.dps = Math.max(d.dps, dps); d.n = Math.max(d.n, Math.round(sec / tick)); d.src = src; d.inst = inst; d.stop = stop || d.stop; return d; }
    }
    const d = { key, src, dps, tick, n: Math.max(1, Math.round(sec / tick)), acc: 0, inst, kind, stop: stop || null, dead: false };
    ST.dots.push(d);
    return d;
  }

  /* ================================================================== shootable hostile projectiles */
  function shotDamageMult(world) {
    const st = (world && world.runner && world.runner.stats) || EMPTY;
    return N(st.damageMult, N(st.damageBase, 1));
  }
  /** Player projectiles hit a shootable hostile projectile (DESIGN §7.5, §7.8, §7.9). */
  function shootCheck(p, world) {
    if (!world || world.hitsHostileShots || !p.shootable || p.dead || !(p.hp > 0)) return;
    const list = world.projectiles;
    if (!Array.isArray(list) || !list.length) return;
    const now = N(world.t, ST.frame / 60);
    const hb = p._hitBy || (p._hitBy = []);
    const rect = p.w > 0 && p.h > 0;
    for (let i = 0; i < list.length && !p.dead; i++) {
      const q = list[i];
      if (!q || q.dead || q.hostile || q === p || q._fade) continue;
      const qr = N(q.radius, 6);
      let hit;
      if (rect) hit = Math.abs(q.x - p.x) <= p.w / 2 + qr && Math.abs(q.y - p.y) <= p.h / 2 + qr;
      else hit = dist(q.x, q.y, p.x, p.y) <= qr + N(p.radius, 8);
      if (!hit) continue;
      let rec = null;
      for (let k = 0; k < hb.length; k++) if (hb[k].q === q) { rec = hb[k]; break; }
      if (rec && now - rec.t < N(q.hitCooldown, 0.4)) continue;
      if (rec) rec.t = now; else { hb.push({ q, t: now }); if (hb.length > 16) hb.shift(); }
      const dmg = Math.max(0, N(q.damage, 0)) * shotDamageMult(world);
      if (!(dmg > 0)) continue;
      p.hp -= dmg;
      p.flash = 0.08;
      fx(world, 'hit', p.x, p.y, { life: 0.15, r: 8 });
      if (q.pierce !== Infinity) {
        if (N(q.pierce, 0) > 0) q.pierce = N(q.pierce, 0) - 1;
        else if (N(q.vx, 0) !== 0 || N(q.vy, 0) !== 0) q.dead = true;
      }
      if (p.hp <= 0) {
        p.dead = true;
        fx(world, 'spark', p.x, p.y, { life: 0.3, r: 18 });
        if (typeof p.onBreak === 'function') p.onBreak(p, world);
      }
    }
  }

  /* ================================================================== enemy helpers */
  function pre(e, world, dt) {
    frameTick(world, dt);
    const m = e.mem || (e.mem = {});
    m.t = N(m.t, 0) + dt;
    e.animT = N(e.animT, 0) + dt;
    return m;
  }
  /* ANIM P3: `d` = how long the blow lasts, so that core can hand the art its progress 0..1; animWas = what it did before (the recover pose) */
  function setAnim(e, a, d) { if (e.anim !== a) { e.animWas = e.anim; e.anim = a; e.animT = 0; e.animDur = d || 0; } }   /* ANIM: animWas, animDur are drawing only */
  function eTele(e, world, tg) {
    tg.owner = e; tg.enemy = e.id; tg.boss = false; tg.source = tg.source || e.id;
    const q = tele(world, tg);
    return q;
  }
  function eShot(e, world, p) {
    p.owner = e; p.source = p.source || e.id; p.boss = false;
    return shot(world, p);
  }
  function onScreen(e, world, m) { const w = VW(world); m = N(m, 0); return e.x > -m && e.x < w + m; }
  function frozen(e) {
    const st = e.status || EMPTY;
    return !!((st.root && st.root.sec > 0) || (st.stun && st.stun.sec > 0) || (st.petrify && st.petrify.sec > 0));
  }
  /**
   * Steering that keeps a chosen facing: core turns an enemy toward its vx, so motion against the facing
   * goes through the knock channel (kx), with slows applied here; player knockback in kx is preserved.
   */
  function steer(e, vx, vy, face, dt) {
    const m = e.mem;
    const kd = Math.max(0, 1 - 9 * N(dt, 0.016));
    const residual = N(e.kx, 0) - N(m._myKx, 0) * kd;
    if (face && Math.abs(vx) > 4 && sgn(vx) !== face) {
      const st = e.status || EMPTY;
      const slow = st.slow && st.slow.sec > 0 ? 1 - clamp(N(st.slow.mult, 0), 0, 0.95) : 1;
      const mine = frozen(e) ? 0 : vx * slow;
      e.vx = 0; e.kx = residual + mine; m._myKx = mine;
    } else {
      e.vx = vx; e.kx = residual; m._myKx = 0;
    }
    e.vy = vy;
    if (face) e.facing = face;
  }
  /** Damage taken since the last call (HP drops), for dodges and hydra heads. */
  function hpDrop(e) {
    const m = e.mem;
    if (m._hp == null) { m._hp = e.hp; return 0; }
    const d = m._hp - e.hp;
    m._hp = e.hp;
    return d > 0 ? d : 0;
  }
  function skyBodyY(world, f) { return lerp(skyTop(world) + 10, skyBot(world) - 20, clamp01(f)); }

  /* ================================================================== G.FOES_IMPL */
  const FOES = {};
  let spawningSquad = false;

  /* ---------------------------------------------------------------- spartos: Spartoi Skeleton */
  FOES.spartos = {
    spawn(e, world) {
      const r = runnerOf(world), m = e.mem;
      m.heading = e.x <= r.x ? angTo(e.x, e.y, r.x, r.y) : Math.PI;
      m.bounceT = 0; m.bounceCd = 0;
      setAnim(e, 'run');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.heading == null) m.heading = angTo(e.x, e.y, r.x, r.y);
      m.bounceCd = N(m.bounceCd, 0) - dt;
      // after contact it bounces back 55 u (DESIGN §6.1)
      const touchedNow = e.touchedRunnerT != null && e.touchedRunnerT !== m.lastTouch;
      if (touchedNow) m.lastTouch = e.touchedRunnerT;
      const close = dist(e.x, e.y, r.x, r.y) <= N(e.radius, 12) + N(r.radius, 16) + 1;
      if ((touchedNow || close) && m.bounceCd <= 0) {
        let a = angTo(r.x, r.y, e.x, e.y);
        // PLAYTEST1 §1.4: it bounces back UP the road (at most 60 deg off +x), so its turn back toward the runner loops ahead of
        // the runner, never behind it
        if (Math.cos(a) < 0.5) a = (Math.sin(a) < 0 ? -1 : 1) * Math.PI / 3;
        m.bounceT = 0.25; m.bounceCd = 0.5;
        const sp = N(P.bounceBack, 55) / 0.25;
        m.bvx = Math.cos(a) * sp; m.bvy = Math.sin(a) * sp * 0.6;
        m.heading = a;
      }
      if (m.bounceT > 0) {
        m.bounceT -= dt;
        e.vx = m.bvx; e.vy = m.bvy;
        setAnim(e, 'hurt');
        return;
      }
      // lane steering: the heading turns toward the chariot at turnRate rad/s
      const want = angTo(e.x, e.y, r.x, r.y), turn = N(P.turnRate, 2) * dt;
      let dh = angNorm(want - m.heading);
      // PLAYTEST1 §1.4: near the runner a wide turn back (after a bounce) swings through +x (up the road), so the loop stays
      // ahead of the runner instead of curling round behind it
      // (the turn's direction is latched until it has come round, so it cannot dither either side of +x)
      if (!m.turnWay && Math.abs(dh) > 1.75 && e.x < r.x + 160) m.turnWay = Math.sin(m.heading) < 0 ? 1 : -1;
      if (m.turnWay) {
        if (Math.abs(dh) < 0.5) m.turnWay = 0;
        else if (sgn(dh) !== m.turnWay) dh -= sgn(dh) * TAU;
      }
      m.heading = angNorm(m.heading + clamp(dh, -turn, turn));
      const sp = N(e.speed, 160);
      e.vx = Math.cos(m.heading) * sp; e.vy = Math.sin(m.heading) * sp;
      setAnim(e, 'run');
    },
  };

  /* ---------------------------------------------------------------- harpy */
  FOES.harpy = {
    spawn(e, world) {
      const r = runnerOf(world), m = e.mem;
      const bodyY = clamp(N(e.y, 150), skyTop(world), skyBot(world));
      const gy = clampRoadY(world, r.y + rnd(world, -40, 40), 14);
      e.y = gy; e.alt = Math.max(40, gy - bodyY);
      m.hoverAlt = Math.max(60, gy - rnd(world, skyTop(world) + 50, skyTop(world) + 110));
      m.state = 'approach'; m.stateT = 0;
      e.diving = false;
      setAnim(e, 'fly');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.state == null) FOES.harpy.spawn(e, world);
      m.stateT += dt;
      const sp = N(e.speed, 215);
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      switch (m.state) {
        case 'approach': {
          const tx = r.x + 120, ty = r.y;   // BOSSES2 PB (B2 rule 7): it hovers ahead of the runner, where it can be thrown at, never overhead
          const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
          const v = Math.min(sp, d * 4);
          e.vx = dx / d * v; e.vy = dy / d * v;
          e.alt = approach(e.alt, m.hoverAlt, 150 * dt);
          setAnim(e, 'fly');
          if ((Math.abs(dx) < 24 && Math.abs(dy) < 30 && onScreen(e, world, -10)) || m.stateT > 4) {
            m.state = 'hover'; m.stateT = 0;
            const tx0 = clamp(r.x, 20, VW(world) - 20), ty0 = clampRoadY(world, r.y, 10);
            m.tg = eTele(e, world, {
              shape: 'circle', x: tx0, y: ty0, r: N(P.shadowR, 35), delay: N(P.shadowSec, 0.9),
              onFire: () => { if (!e.dead && m.state === 'hover') { m.state = 'dive'; m.stateT = 0; m.tx = tx0; m.ty = ty0; m.alt0 = e.alt; } },
            });
            sfx(world, 'atk_harpy');
          }
          break;
        }
        case 'hover': {
          // hovers over its shadow circle until the dive (the circle may wait for the fairness window)
          const tg = m.tg, tx = (tg ? tg.x : r.x) + 114, ty = tg ? tg.y : r.y;   // BOSSES2 PB: ahead of its shadow circle; the dive still lands on it
          e.vx = clamp((tx - e.x) * 4, -sp, sp); e.vy = clamp((ty - e.y) * 4, -sp, sp);
          e.alt = approach(e.alt, m.hoverAlt, 120 * dt);
          setAnim(e, 'tele');
          if (!tgLive(tg) && m.state === 'hover' && m.stateT > 0.2) { m.state = 'climb'; m.stateT = 0; }
          break;
        }
        case 'dive': {
          const T = 0.25;
          e.diving = true; e.noContact = true;
          const k = clamp01(m.stateT / T);
          e.vx = (m.tx - e.x) / Math.max(dt, T - m.stateT + dt); e.vy = (m.ty - e.y) / Math.max(dt, T - m.stateT + dt);
          e.alt = m.alt0 * (1 - k);
          setAnim(e, 'dive'); e.animT = k;
          if (k >= 1) {
            hitA(world, 'circle', { x: m.tx, y: m.ty, r: N(P.shadowR, 35) }, N(P.diveDamage, 10) * eK(e, world), { source: e.id });
            fx(world, 'dust', m.tx, m.ty, { life: 0.4, r: 26 });
            m.state = 'climb'; m.stateT = 0;
          }
          break;
        }
        default: { // climb away left
          e.diving = false; e.noContact = false;
          e.vx = P.exitSide === 'right' ? sp : -sp; e.vy = 0;
          e.alt = Math.min(e.alt + 260 * dt, 240);
          setAnim(e, 'climb');
        }
      }
    },
  };

  /* ---------------------------------------------------------------- vrykolakas: the Restless Dead */
  FOES.vrykolakas = {
    spawn(e, world) {
      const m = e.mem;
      m.gait = rng(world) < 0.5 ? 0 : 1;
      m.gaitT = rnd(world, 0, N(prm(e).gaitSec, 0.5));
      setAnim(e, 'walk');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      // Rise Again: lies still for riseDelay, then claws up (DESIGN §6.1)
      if (m.riseWait > 0) {
        m.riseWait -= dt;
        e.vx = 0; e.vy = 0;
        e.untargetable = true; e.noContact = true;
        e.anim = 'rise'; e.animT = 0;
        if (m.riseWait <= 0) { m.rising = 0; e.untargetable = false; }
        return;
      }
      if (m.rising != null) {
        m.rising += dt / 0.6;
        e.vx = 0; e.vy = 0;
        e.anim = 'rise'; e.animT = clamp01(m.rising);
        if (m.rising >= 1) { m.rising = null; e.noContact = false; setAnim(e, 'walk'); }
        return;
      }
      m.gaitT = N(m.gaitT, 0) + dt;
      const gs = N(P.gaitSec, 0.5);
      if (m.gaitT >= gs) { m.gaitT -= gs; m.gait = m.gait ? 0 : 1; }
      const sp = (m.gait ? N(P.fastSpeed, 200) : N(P.slowSpeed, 80)) * sK(e);
      let dx = r.x - e.x, dy = r.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      dx /= d; dy /= d;
      // loose cluster: separation from pack-mates
      const sep = N(P.separation, 18);
      let sx = 0, sy = 0, n = 0;
      const es = world.enemies;
      if (Array.isArray(es)) {
        for (let i = 0; i < es.length && n < 6; i++) {
          const o = es[i];
          if (o === e || o.dead || o.id !== e.id) continue;
          const ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy);
          if (od > 0.01 && od < sep) { sx += ox / od * (sep - od) / sep; sy += oy / od * (sep - od) / sep; n++; }
        }
      }
      e.vx = (dx + sx * 1.5) * sp; e.vy = (dy + sy * 1.5) * sp;
      setAnim(e, 'walk');
    },
    onDeath(e, world) {
      const P = prm(e);
      if (e.risen || e.pigged || e.pig || e.culled || e.fleeing) return;
      const lh = e.lastHit || EMPTY;
      const no = Array.isArray(P.noRiseDamageTypes) ? P.noRiseDamageTypes : ['burn', 'poison'];
      if (lh.dot && no.indexOf(lh.dot) >= 0) return;
      if (rng(world) >= N(P.riseChance, 0.2)) return;
      if (!world || typeof world.spawnEnemy !== 'function') return;
      const n = world.spawnEnemy(e.id, e.x, e.y, { touched: !!e.touched, noBudget: true, force: true, side: 'verge' });
      if (!n) return;
      n.risen = true;
      n.hp = N(n.maxHp, n.hp) * N(P.riseHpFrac, 0.5);
      n.mem = n.mem || {};
      n.mem.riseWait = N(P.riseDelay, 1);
      n.untargetable = true; n.noContact = true;
      n.anim = 'rise'; n.animT = 0;
    },
  };

  /* ---------------------------------------------------------------- monokeros: Unicorn Charger */
  function squadStripes(world, y0, n) {
    const out = [], top = roadTop(world) + 25, bot = roadBot(world) - 25;
    const offs = [70, -70, 140, -140, 210, -210];
    for (let i = 0; i < offs.length && out.length < n; i++) { const y = y0 + offs[i]; if (y >= top && y <= bot) out.push(y); }
    while (out.length < n) out.push(clamp(y0 + 70 * (out.length + 1), top, bot));
    return out;
  }
  FOES.monokeros = {
    spawn(e, world) {
      const P = prm(e), m = e.mem, w = VW(world);
      e.keepOffscreen = true;
      m.state = m.state || 'enter';
      m.edgeX = clampX(world, w - N(e.radius, 20) - 10, N(e.radius, 20));
      setAnim(e, 'run');
      // From 2.5 km, 30% of spawns are a cavalry line of 3 in 3 different stripes, 0.5 s apart (DESIGN §6.1).
      // A Stampede unicorn (core sets e.stampede and its stripe before spawn) never brings a squad: the event's
      // waves keep their count and their free gap (§8.4).
      if (!spawningSquad && !m.squadMember && !e.stampede && m.stripeY == null && N(world.distance, 0) >= N(P.cavalryFrom, 2500) && rng(world) < N(P.cavalryChance, 0.3) && typeof world.spawnEnemy === 'function') {
        spawningSquad = true;
        m.squad = [];
        try {
          for (let i = 1; i < Math.max(1, N(P.cavalryCount, 3)); i++) {
            const c = world.spawnEnemy(e.id, e.x + 30 * i, e.y, { noBudget: true, force: true, side: 'ahead' });
            if (!c) continue;
            c.mem = c.mem || {};
            c.mem.squadMember = true; c.mem.leader = e; c.mem.squadIndex = i; c.mem.state = 'squad'; c.mem.stateT = 0;
            m.squad.push(c);
          }
        } finally { spawningSquad = false; }
      }
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world), w = VW(world);
      if (m.state == null) m.state = 'enter';
      m.stateT = N(m.stateT, 0) + dt;
      m.edgeX = clampX(world, w - N(e.radius, 20) - 10, N(e.radius, 20));
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      switch (m.state) {
        case 'squad': {
          // a cavalry member waits for its leader to call its stripe
          const L = m.leader;
          e.vx = clamp((m.edgeX + 40 * m.squadIndex - e.x) * 3, -300, 300); e.vy = 0;
          setAnim(e, 'tele');
          if (m.startIn != null) { m.startIn -= dt; if (m.startIn <= 0) { m.state = 'enter'; m.stateT = 0; } }
          else if (!L || L.dead || m.stateT > 2.5) { m.state = 'enter'; m.stateT = 0; }
          break;
        }
        case 'enter': {
          e.vx = clamp((m.edgeX - e.x) * 6, -400, 400); e.vy = 0;
          setAnim(e, 'run');
          if (Math.abs(m.edgeX - e.x) < 6 || m.stateT > 1.2) {
            m.state = 'tele'; m.stateT = 0;
            const sy = clampRoadY(world, m.stripeY != null ? m.stripeY : r.y, 25);
            m.sy = sy;
            let fired = false;
            const fire = () => { if (!fired && !e.dead) { fired = true; m.state = 'charge'; m.stateT = 0; sfx(world, 'atk_monokeros'); } };
            // The stripe outlives its warning: when the 1.0 s is up the charge starts and the same telegraph stays on
            // the lane, faded and trimmed to the road ahead of the unicorn, until the unicorn has passed the chariot,
            // so the lane never reads as safe while the charge is still coming (players and autopilot, §3.7).
            const hold = (tg, dt, w) => {
              if (!tg.holding) {
                if (tg.elapsed + dt < tg.delay) return;
                fire();
                tg.holding = true; tg.held = 0; tg.onFire = null; tg.alpha = N(P.stripeHoldAlpha, 0.4);
              }
              tg.held += dt;
              const rr = runnerOf(w);
              if (e.dead || e.pig || e.pigged || e.charmed || e.fleeing || e.x < rr.x - N(rr.radius, 16) - 20 || tg.held > N(P.stripeHoldMaxSec, 6)) { cancelTg(tg); return; }
              tg.x = Math.min(m.edgeX, e.x + N(e.radius, 20)); tg.len = tg.x + 30;
              tg.delay = tg.elapsed + dt + 1e-3; // never fires again; its progress stays full
            };
            m.tg = eTele(e, world, { shape: 'stripe', x: m.edgeX, y: sy, width: N(P.stripeWidth, 50), len: m.edgeX + 30, dir: -1, delay: N(P.stripeSec, 1), onFire: fire, update: hold });
            if (m.squad && m.squad.length) {
              const ys = squadStripes(world, sy, m.squad.length);
              for (let i = 0; i < m.squad.length; i++) { const c = m.squad[i]; if (c && !c.dead && c.mem) { c.mem.stripeY = ys[i]; c.mem.startIn = N(P.cavalryGap, 0.5) * (i + 1); } }
            }
          }
          break;
        }
        case 'tele': {
          e.vx = clamp((m.edgeX - e.x) * 4, -200, 200);
          e.vy = clamp((m.sy - e.y) * 8, -420, 420);
          setAnim(e, 'tele');
          if (!tgLive(m.tg) && m.state === 'tele' && m.stateT > 0.1) { m.state = 'charge'; m.stateT = 0; }
          break;
        }
        default: { // charge left along the stripe and exit
          e.keepOffscreen = false;
          e.vx = -N(P.chargeSpeed, 570) * sK(e); e.vy = (m.sy - e.y) * 6;
          e.charging = true;
          setAnim(e, 'charge');
        }
      }
    },
  };

  /* ---------------------------------------------------------------- centaur: Centaur Raider */
  FOES.centaur = {
    spawn(e, world) { const m = e.mem; m.shotT = 1.2 + rnd(world, 0, 0.8); m.hits = []; m.ph = rnd(world, 0, TAU); setAnim(e, 'run'); },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (!m.hits) FOES.centaur.spawn(e, world);
      const sp = N(e.speed, 200);
      // dodge 70 u up or down when hit twice within 1 s
      const took = hpDrop(e);
      if (took > 0) {
        m.hits.push(m.t);
        while (m.hits.length && m.t - m.hits[0] > N(P.dodgeWindow, 1)) m.hits.shift();
        if (m.hits.length >= N(P.dodgeHits, 2) && !(m.dodgeT > 0)) {
          m.hits.length = 0;
          const up = e.y > (roadTop(world) + roadBot(world)) / 2 ? -1 : 1;
          const dir = rng(world) < 0.75 ? up : -up;
          m.dodgeY = clampRoadY(world, e.y + dir * N(P.dodge, 70), 14);
          m.dodgeT = 0.25;
        }
      }
      if (m.dodgeT > 0) {
        m.dodgeT -= dt;
        steer(e, 0, (m.dodgeY - e.y) / Math.max(dt, m.dodgeT + dt), -1, dt);
        setAnim(e, 'hurt');
      } else {
        // PLAYTEST1 §1.4: it holds AHEAD (holdAhead 300), strafing in front of the runner and shooting back down the road
        const hx = clampX(world, r.x + N(P.holdAhead, 300) * holdScale(world), N(e.radius, 18));
        const hy = clampRoadY(world, r.y + Math.sin(m.t * 1.3 + m.ph) * N(P.wobble, 20), 14);
        steer(e, clamp((hx - e.x) * 3, -sp, sp), clamp((hy - e.y) * 3, -sp, sp), -1, dt);
      }
      // every 2.2 s: a 0.4 s aim line, then an arrow
      m.shotT -= dt;
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      if (tgLive(m.tg)) { if (!(m.dodgeT > 0)) setAnim(e, 'tele'); }
      else if (m.atkT > 0) { m.atkT -= dt; if (!(m.dodgeT > 0)) setAnim(e, 'atk', m.atkT + dt); }
      else if (!(m.dodgeT > 0)) setAnim(e, 'run');
      if (m.shotT <= 0 && !tgLive(m.tg) && onScreen(e, world, -10)) {
        m.shotT = N(P.shotEvery, 2.2);
        const ox = N(e.radius, 18) * 0.8, oy = -26;
        const a = angTo(e.x + ox, e.y + oy, r.x, r.y - 14);
        const L = dist(e.x + ox, e.y + oy, r.x, r.y) + 140;
        m.tg = eTele(e, world, {
          shape: 'line', x: e.x + ox, y: e.y + oy, angle: a, len: L, width: 8, delay: N(P.aimSec, 0.4), follow: e, fx: ox, fy: oy,
          onFire: (tg) => {
            if (e.dead) return;
            const s = N(P.arrowSpeed, 510);
            eShot(e, world, { kind: 'centaur_arrow', x: tg.x, y: tg.y, vx: Math.cos(tg.angle) * s, vy: Math.sin(tg.angle) * s, radius: N(P.arrowR, 5), damage: N(P.arrowDamage, 9) * eK(e, world), life: 2.4 });
            sfx(world, 'atk_centaur');
            m.atkT = 0.25;
          },
        });
      }
    },
  };

  /* ---------------------------------------------------------------- hellhound */
  FOES.hellhound = {
    spawn(e, world) {
      const m = e.mem, P = prm(e);
      m.slot = (N(e.uid, 0) % 3) - 1;
      m.lungeT = N(P.lungeEvery, 2.5) * (0.45 + 0.25 * (m.slot + 1));
      m.state = 'run';
      setAnim(e, 'run');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.state == null) FOES.hellhound.spawn(e, world);
      const sp = N(e.speed, 270);
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      switch (m.state) {
        case 'crouch': {
          e.vx = 0; e.vy = 0;
          setAnim(e, 'tele');
          if (!tgLive(m.tg) && m.state === 'crouch' && N(m.crouchT, 0) > 0.1) { m.state = 'run'; m.lungeT = N(P.lungeEvery, 2.5); }
          m.crouchT = N(m.crouchT, 0) + dt;
          break;
        }
        case 'lunge': {
          m.lungeLeft -= dt;
          const dx = m.tx - e.x, dy = m.ty - e.y, d = Math.hypot(dx, dy);
          const s = N(P.lungeSpeed, 540) * sK(e);
          if (d < 4 || m.lungeLeft <= 0) { e.vx = 0; e.vy = 0; m.state = 'run'; m.lungeT = N(P.lungeEvery, 2.5); e.lunging = false; e.contactDamage = e.damage; }
          else { const v = Math.min(s, d / Math.max(dt, 1e-3)); e.vx = dx / d * v; e.vy = dy / d * v; e.lunging = true; e.contactDamage = N(P.lungeDamage, 12) * eK(e, world); }
          setAnim(e, 'atk', m.lungeLeft + dt);
          break;
        }
        default: {
          // PLAYTEST1 §1.4: the pack paces AHEAD of the runner (lead 210) and lunges back at it
          const hx = clampX(world, r.x + N(P.lead, 210) * holdScale(world) + m.slot * 28, N(e.radius, 14));
          const hy = clampRoadY(world, r.y + m.slot * 36, 12);
          e.vx = clamp((hx - e.x) * 3, -sp, sp); e.vy = clamp((hy - e.y) * 3, -sp, sp);
          setAnim(e, 'run');
          m.lungeT -= dt;
          if (m.lungeT <= 0 && onScreen(e, world, -10)) {
            m.state = 'crouch'; m.crouchT = 0;
            const tx = clamp(r.x, 20, VW(world) - 20), ty = clampRoadY(world, r.y, 10);
            m.tg = eTele(e, world, {
              shape: 'circle', x: tx, y: ty, r: N(P.landR, 22), delay: N(P.crouchSec, 0.45),
              onFire: () => { if (e.dead || m.state !== 'crouch') return; m.state = 'lunge'; m.tx = tx; m.ty = ty; m.lungeLeft = N(P.lungeSec, 0.5); sfx(world, 'atk_hellhound'); },
            });
          }
        }
      }
    },
  };

  /* ---------------------------------------------------------------- gorgon: Gorgon Sister */
  FOES.gorgon = {
    spawn(e, world) {
      const m = e.mem, P = prm(e), r = runnerOf(world);
      const bodyY = clamp(N(e.y, 130), skyTop(world), skyBot(world));
      e.y = clampRoadY(world, r.y, 14);
      e.alt = Math.max(60, e.y - bodyY);
      m.hold = rnd(world, N(P.holdMin, 300), N(P.holdMax, 380));
      m.bodyY = rnd(world, skyTop(world) + 30, skyTop(world) + 80);
      m.gazeT = 1.6 + rnd(world, 0, 0.8);
      setAnim(e, 'fly');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.hold == null) FOES.gorgon.spawn(e, world);
      const sp = N(e.speed, 120);
      const hx = clampX(world, r.x + m.hold * holdScale(world), N(e.radius, 16));
      const vx = clamp((hx - e.x) * 2, -sp * 1.6, sp * 1.6);
      const vy = clamp((r.y - e.y) * 2, -sp, sp);
      steer(e, vx, vy, -1, dt);
      e.alt = approach(N(e.alt, 200), Math.max(40, e.y - m.bodyY + Math.sin(m.t * 2) * 6), 120 * dt);
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      if (tgLive(m.tg)) setAnim(e, 'tele');
      else if (m.atkT > 0) { m.atkT -= dt; setAnim(e, 'atk', m.atkT + dt); }
      else setAnim(e, 'fly');
      m.gazeT -= dt;
      if (m.gazeT <= 0 && !tgLive(m.tg) && onScreen(e, world, -10)) {
        m.gazeT = N(P.gazeEvery, 4);
        const a = angTo(e.x, e.y, r.x, r.y);
        const spread = N(P.gazeAngle, 40) * DEG, L = N(P.gazeRange, 520);
        m.tg = eTele(e, world, {
          shape: 'cone', x: e.x, y: e.y, angle: a, spread, r: L, len: L, delay: N(P.gazeSec, 0.8), follow: e,
          onFire: (tg) => {
            if (e.dead) return;
            const sec = N(P.stoneSec, 1.5), frac = N(P.stoneSlow, 0.6);
            hitA(world, 'cone', { x: tg.x, y: tg.y, angle: tg.angle, spread, r: L, len: L }, 0, { source: 'gorgon', dot: true, status: { slow: { frac, mult: 1 - frac, sec }, stone: { sec, tint: P.stoneTint || '#9AA0A6' } } });
            sfx(world, 'atk_gorgon');
            m.atkT = 0.35;
          },
        });
      }
    },
  };

  /* ---------------------------------------------------------------- pegasos: Pegasus Rider */
  function quadPts(ax, ay, cx, cy, bx, by, n) {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push({ x: u * u * ax + 2 * u * t * cx + t * t * bx, y: u * u * ay + 2 * u * t * cy + t * t * by }); }
    return out;
  }
  function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y); return L; }
  function polyAt(pts, s) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = dist(a.x, a.y, b.x, b.y);
      if (s <= l || i === pts.length - 1) { const t = l > 0 ? clamp01(s / l) : 1; return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), i }; }
      s -= l;
    }
    const z = pts[pts.length - 1];
    return { x: z.x, y: z.y, i: pts.length - 1 };
  }
  FOES.pegasos = {
    spawn(e, world) {
      const m = e.mem, r = runnerOf(world);
      const bodyY = clamp(N(e.y, 100), skyTop(world), skyBot(world));
      e.y = clampRoadY(world, r.y, 14);
      e.alt = Math.max(80, e.y - bodyY);
      m.state = 'enter'; m.stateT = 0; m.pass = 0; m.lanced = false;
      e.keepOffscreen = true;
      setAnim(e, 'fly');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world), w = VW(world);
      if (m.state == null) FOES.pegasos.spawn(e, world);
      m.stateT += dt;
      const sp = N(e.speed, 240);
      const highAlt = Math.max(80, e.y - (skyTop(world) + 30));
      // PLAYTEST1 §1.4: passDir D = -1: it waits ahead, dives from ahead toward the camera and climbs out past it (every vx sign
      // of the pass is multiplied by D; D = +1 is the old behind-to-ahead loop)
      const D = N(P.passDir, -1) < 0 ? -1 : 1;
      e.telegraph = Math.max(tgProg(m.tg), tgProg(m.ltg)); tele01(e, m.tg, m.ltg);
      // the rider throws a lance down once per pass (0.5 s red line)
      if (!m.lanced && (m.state === 'enter' || m.state === 'aim') && m.stateT > 0.5 && onScreen(e, world, -20) && !tgLive(m.ltg)) {
        m.lanced = true;
        const sx = e.x, sy = e.y - e.alt;
        const tx = r.x, ty = r.y - 10;
        m.ltg = eTele(e, world, {
          shape: 'line', x: sx, y: sy, x2: tx, y2: ty, width: 8, delay: N(P.lanceSec, 0.5),
          onFire: (tg) => {
            if (e.dead) return;
            const s = N(P.lanceSpeed, 400), ox = e.x, oy = e.y - N(e.alt, 0);
            const a = angTo(ox, oy, tg.x2, tg.y2), L = dist(ox, oy, tg.x2, tg.y2);
            eShot(e, world, { kind: 'pegasos_lance', x: ox, y: oy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, radius: 6, damage: N(P.lanceDamage, 9) * eK(e, world), life: L / s + 0.35 });
          },
        });
      }
      switch (m.state) {
        case 'enter': case 'return': {
          const hx = clampX(world, r.x - D * 130 * holdScale(world), N(e.radius, 20));
          const dx = hx - e.x;
          e.vx = clamp(dx * 3, -sp * 1.3, sp * 1.3); e.vy = clamp((r.y - e.y) * 3, -150, 150);
          e.alt = approach(e.alt, highAlt, 160 * dt);
          setAnim(e, 'fly');
          if ((Math.abs(dx) < 24 && m.stateT > 0.4) || m.stateT > 3.5) {
            m.state = 'aim'; m.stateT = 0;
            // the dotted dive arc: from itself through a point 40 u past the runner
            const sx = e.x, sy = e.y - e.alt, tx = r.x, ty = r.y;
            const dirx = tx >= sx ? 1 : -1;
            const ex = tx + dirx * N(P.overshoot, 40);
            const pts = quadPts(sx, sy, sx + (tx - sx) * 0.2, ty - 6, tx, ty, 8);
            pts.push({ x: ex, y: ty });
            m.path = pts; m.gy0 = e.y; m.ty = ty; m.reachS = polyLen(pts.slice(0, 9));
            m.tg = eTele(e, world, {
              shape: 'path', points: pts, width: 36, x: sx, y: sy, delay: N(P.arcSec, 0.9),
              onFire: () => { if (!e.dead && m.state === 'aim') { m.state = 'dive'; m.stateT = 0; m.s = 0; sfx(world, 'atk_pegasos'); } },
            });
          }
          break;
        }
        case 'aim': {
          e.vx = 0; e.vy = 0;
          setAnim(e, 'tele');
          if (!tgLive(m.tg) && m.state === 'aim' && m.stateT > 0.2) { m.state = 'climb'; m.stateT = 0; }
          break;
        }
        case 'dive': {
          const pts = m.path, L = polyLen(pts);
          m.s += N(P.diveSpeed, 510) * dt;
          const p = polyAt(pts, m.s);
          const gy = m.s >= m.reachS ? m.ty : lerp(m.gy0, m.ty, clamp01(m.s / Math.max(1, m.reachS)));
          e.vx = (p.x - e.x) / Math.max(dt, 1e-3); e.vy = (gy - e.y) / Math.max(dt, 1e-3);
          e.alt = Math.max(0, gy - p.y);
          e.diving = e.alt < 40;
          e.contactDamage = N(P.diveDamage, 16) * eK(e, world);
          setAnim(e, 'dive'); e.animT = clamp01(m.s / L);
          if (m.s >= L) { m.state = 'climb'; m.stateT = 0; e.diving = false; }
          break;
        }
        case 'climb': { // climbs out past the dive's far side: toward the camera (left) when D = -1
          e.diving = false;
          e.vx = D * sp * 1.5; e.vy = 0;
          e.alt = Math.min(e.alt + 240 * dt, highAlt + 40);
          setAnim(e, 'climb');
          if (D > 0 ? e.x > w + 60 : e.x < -60) {
            m.pass++;
            // it never comes back from behind: a passed rider (core's one-way flag) just leaves; otherwise the next pass starts
            // again from up the road (re-entering off screen ahead, at sky spawn x)
            if (m.pass >= 3 || (D < 0 && e.passed)) { e.keepOffscreen = false; e.vx = D * sp; m.state = 'gone'; }
            else {
              m.state = 'return'; m.stateT = 0; m.lanced = false; e.alt = highAlt + 30;
              if (D < 0) { e.x = w + N(dget('SPAWN.sides.sky_ahead.xOffset', 160), 160); e.px = e.x; e.kx = 0; }
            }
          }
          break;
        }
        default: { e.vx = D * sp; e.vy = 0; setAnim(e, 'climb'); }
      }
    },
  };

  /* ---------------------------------------------------------------- stymphalian: Stymphalian Flock */
  FOES.stymphalian = {
    spawn(e, world) {
      const m = e.mem, P = prm(e), r = runnerOf(world);
      const bodyY = clamp(N(e.y, 120), skyTop(world), skyBot(world));
      e.y = clampRoadY(world, r.y + (bodyY - 150) * 0.25, 14);
      e.alt = Math.max(40, e.y - bodyY);
      m.left = Math.max(0, Math.round(N(P.feathers, 2)));
      m.cd = 0; m.ph = rnd(world, 0, TAU);
      setAnim(e, 'fly');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.left == null) FOES.stymphalian.spawn(e, world);
      const dir = P.crossDir === 'right' ? 1 : -1;
      e.vx = dir * N(e.speed, 270); e.vy = 0;
      e.alt = Math.max(30, N(e.alt, 120) + Math.sin(m.t * 6 + m.ph) * 8 * dt);
      m.cd -= dt;
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      if (m.atkT > 0) { m.atkT -= dt; setAnim(e, 'atk', m.atkT + dt); } else setAnim(e, 'fly');
      // drops its feathers straight down at the runner's x as it passes (0.5 s red line, falls 400 u/s)
      const ahead = (e.x - r.x) * -dir;
      if (m.left > 0 && m.cd <= 0 && ahead >= -20 && ahead <= 100 && onScreen(e, world, -10)) {
        m.left--; m.cd = 0.35;
        const x = r.x, y0 = e.y - e.alt, y1 = r.y + 24;
        m.tg = eTele(e, world, {
          shape: 'line', x, y: y0, x2: x, y2: y1, width: 10, delay: N(P.featherSec, 0.5), keepIfOwnerDies: false,
          onFire: () => {
            if (e.dead) return;
            const s = N(P.featherSpeed, 400);
            eShot(e, world, { kind: 'stymphalian_feather', x, y: y0, vx: 0, vy: s, radius: N(P.featherR, 5), damage: N(P.featherDamage, 7) * eK(e, world), life: (y1 - y0 + 20) / s, angle: Math.PI / 2 });
            m.atkT = 0.2;
            sfx(world, 'atk_stymphalian');
          },
        });
      }
    },
  };

  /* ---------------------------------------------------------------- cyclops: Cyclops Hurler */
  FOES.cyclops = {
    spawn(e, world) { const m = e.mem; m.state = 'walk'; m.throwT = 1; setAnim(e, 'walk'); },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world), w = VW(world);
      if (m.state == null) FOES.cyclops.spawn(e, world);
      const sp = N(e.speed, 80);
      const stopX = clampX(world, N(P.stopXFrac, 0.8) * w, N(e.radius, 30));
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      if (m.state === 'walk') {
        steer(e, clamp((stopX - e.x) * 3, -sp * 1.5, sp * 1.5), 0, -1, dt);
        setAnim(e, 'walk');
        if (Math.abs(stopX - e.x) < 8) { m.state = 'stand'; m.throwT = 1; }
        return;
      }
      const raising = tgLive(m.tg);
      const ty = raising ? m.sy : r.y;
      steer(e, clamp((stopX - e.x) * 3, -sp, sp), clamp((ty - e.y) * 2, raising ? -120 : -30, raising ? 120 : 30), -1, dt);
      if (raising) setAnim(e, 'tele');
      else if (m.atkT > 0) { m.atkT -= dt; setAnim(e, 'atk', m.atkT + dt); }
      else setAnim(e, Math.abs(e.vy) > 6 ? 'walk' : 'idle');
      m.throwT -= dt;
      if (m.throwT <= 0 && !raising && onScreen(e, world, -10)) {
        m.throwT = N(P.throwEvery, 4);
        const sy = clampRoadY(world, r.y, 25);
        m.sy = sy;
        m.tg = eTele(e, world, {
          shape: 'stripe', x: e.x - N(e.radius, 30), y: sy, width: N(P.stripeWidth, 50), len: e.x, dir: -1, delay: N(P.raiseSec, 1.2),
          onFire: (tg) => {
            if (e.dead) return;
            const s = N(P.boulderSpeed, 650), x0 = e.x - N(e.radius, 30);
            eShot(e, world, { kind: 'cyclops_boulder', x: x0, y: sy, vx: -s, vy: 0, radius: N(P.boulderR, 18), damage: N(P.boulderDamage, 22) * eK(e, world), life: (x0 + 220) / s, persist: true, spin: -10, low: N(P.boulderLow, 1) > 0 });   // PLAYTEST2 item 13: it rolls, a jump clears it
            sfx(world, 'atk_cyclops');
            m.atkT = 0.45;
          },
        });
      }
    },
  };

  /* ---------------------------------------------------------------- khalkeos: Bronze Sentinel */
  FOES.khalkeos = {
    spawn(e, world) {
      const m = e.mem, P = prm(e), L = lanes(world), w = VW(world);
      m.open = rng(world) < 0.5 ? 0 : L.length - 1;
      const blocked = m.open === 0 ? [1, 2] : [0, 1];
      e.y = (L[blocked[0]] + L[blocked[1]]) / 2;
      m.halfH = laneH(world) * N(P.laneBlock, 2) / 2;
      e.x = Math.max(N(e.x, w + 40), w + N(e.radius, 34));
      e.noContact = true;
      m.punchT = 1.2; m.touchCd = 0;
      e.hitCircles = [];
      setAnim(e, 'walk');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world), L = lanes(world);
      if (m.open == null) FOES.khalkeos.spawn(e, world);
      e.noContact = true;
      const rr = N(e.radius, 34);
      steer(e, -N(e.speed, 55), 0, -1, dt);
      // its body covers 2 lanes: shots anywhere on it hit (the ankle at the ground point takes ×2, core's rule)
      const hc = e.hitCircles || (e.hitCircles = []);
      hc.length = 0;
      hc.push({ x: e.x, y: e.y - m.halfH * 0.55, r: rr, mult: 1 }, { x: e.x, y: e.y + m.halfH * 0.55, r: rr, mult: 1 });
      // the green chevron on the open lane
      if (!tgLive(m.safe) && onScreen(e, world, 60)) {
        m.safe = eTele(e, world, { shape: 'lane', lane: m.open, x: e.x - rr, y: L[m.open], len: 240, dir: -1, safe: true, info: true, delay: 0, life: 1e6, follow: e, fx: -rr, fy: L[m.open] - e.y, color: 'safe' });
      }
      // contact: 15 + push 120 u against the whole 2-lane body
      m.touchCd -= dt;
      if (m.touchCd <= 0 && Math.abs(r.x - e.x) <= rr + N(r.radius, 16) && Math.abs(r.y - e.y) <= m.halfH + N(r.radius, 16) * 0.5) {
        const res = hurt(world, N(e.contactDamage, e.damage), e.id, { contact: true, knock: { x: -N(P.push, 120), y: 0 } });
        if (res !== null) m.touchCd = 0.5;
      }
      // punches into the open lane every 3 s (0.8 s red circle r 50)
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      if (tgLive(m.tg)) setAnim(e, 'tele');
      else if (m.atkT > 0) { m.atkT -= dt; setAnim(e, 'atk', m.atkT + dt); }
      else setAnim(e, 'walk');
      m.punchT -= dt;
      if (m.punchT <= 0 && !tgLive(m.tg) && onScreen(e, world, -10)) {
        m.punchT = N(P.punchEvery, 3);
        const pr = N(P.punchR, 50), fxo = -rr - pr * 0.6, fyo = L[m.open] - e.y;
        m.tg = eTele(e, world, {
          shape: 'circle', x: e.x + fxo, y: e.y + fyo, r: pr, delay: N(P.punchSec, 0.8), follow: e, fx: fxo, fy: fyo,
          onFire: (tg) => {
            if (e.dead) return;
            hitA(world, 'circle', { x: tg.x, y: tg.y, r: pr }, N(P.punchDamage, 20) * eK(e, world), { source: e.id });
            shake(world, 0.15, 0.2);
            fx(world, 'slam', tg.x, tg.y, { r: pr, life: 0.55, ground: true, hostile: true });   // ANIM REPAIR (effects), drawing only: the road breaks where the fist lands
            sfx(world, 'atk_khalkeos');
            m.atkT = 0.35;
          },
        });
      }
    },
  };

  /* ---------------------------------------------------------------- bone_chariot: Bone Chariot */
  FOES.bone_chariot = {
    spawn(e, world) {
      const m = e.mem, P = prm(e), r = runnerOf(world);
      m.ramT = N(P.ramEvery, 4) * 0.6; m.spearT = N(P.spearEvery, 3) * 0.5; m.side = e.y < r.y ? -1 : 1;
      setAnim(e, 'run');
      // its horde: a pack of Restless Dead runs with it, free of budget (DESIGN §6.2); PLAYTEST1 §1.4: they spawn further up the
      // road (ahead of it), so the column comes down the road toward the runner
      const H = P.horde || {};
      if (typeof world.spawnEnemy === 'function' && H.id && !m.hordeDone) {
        m.hordeDone = true;
        for (let i = 0; i < N(H.count, 5); i++) {
          const y = clampRoadY(world, e.y + ((i % 2) ? -1 : 1) * Math.ceil(i / 2) * 20, 10);
          world.spawnEnemy(H.id, Math.max(e.x + 40, r.x + 220) + (i % 3) * 22, y, { noBudget: true, force: true, side: 'ahead' });   // fixer: never on top of the runner
        }
      }
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.ramT == null) FOES.bone_chariot.spawn(e, world);
      const sp = N(e.speed, 200);
      // pulls alongside in an adjacent stripe 60 u above or below, at runner x + offsetX (PLAYTEST1 §1.4: +90, ahead-beside)
      const off = N(P.offsetY, 60);
      if (r.y - off < roadTop(world) + 20) m.side = 1;
      else if (r.y + off > roadBot(world) - 10) m.side = -1;
      let ty = r.y + m.side * off, tx = clampX(world, r.x + N(P.offsetX, 90), N(e.radius, 30));
      if (m.ram) {
        m.ram.t += dt;
        const u = m.ram.t < 0.2 ? m.ram.t / 0.2 : m.ram.t < 0.5 ? 1 - (m.ram.t - 0.2) / 0.3 : 0;
        ty = m.ram.y0 - m.side * N(P.ramSwerve, 70) * smooth(u);
        if (m.ram.t >= 0.5) m.ram = null;
      }
      steer(e, clamp((tx - e.x) * 3, -sp * 1.4, sp * 1.4), clamp((ty - e.y) * (m.ram ? 14 : 3), -500, 500), -1, dt);
      const ramming = !!m.ram;
      e.telegraph = Math.max(tgProg(m.rtg), tgProg(m.stg)); tele01(e, m.rtg, m.stg);
      if (ramming) setAnim(e, 'atk', 0.5);
      else if (tgLive(m.rtg)) setAnim(e, 'tele');
      else if (m.throwT > 0) { m.throwT -= dt; setAnim(e, 'throw', m.throwT + dt); }
      else if (tgLive(m.stg)) setAnim(e, 'aim');
      else setAnim(e, 'run');
      if (!onScreen(e, world, -20)) return;
      // Side Ram: a red bracket on its near side for 0.8 s, then it swerves 70 u toward the runner and back
      m.ramT -= dt;
      if (m.ramT <= 0 && !tgLive(m.rtg) && !ramming) {
        m.ramT = N(P.ramEvery, 4);
        const bw = N(e.w, 110), bh = N(e.h, 50), sw = N(P.ramSwerve, 70);
        const fy = -m.side * (bh / 2 + sw / 2);
        m.rtg = eTele(e, world, {
          shape: 'bracket', x: e.x + bw / 2, y: e.y + fy, len: bw, width: sw + 10, dir: -1, delay: N(P.ramSec, 0.8), follow: e, fx: bw / 2, fy,
          onFire: (tg) => {
            if (e.dead) return;
            m.ram = { t: 0, y0: e.y };
            hitA(world, 'bracket', { x: tg.x, y: tg.y, len: bw, width: sw + 10, dir: -1 }, N(P.ramDamage, 20) * eK(e, world), { source: 'bone_chariot' });
            sfx(world, 'atk_bone_chariot');
          },
        });
      }
      // the spearman throws a spear every 3 s after a 0.5 s aim line
      m.spearT -= dt;
      if (m.spearT <= 0 && !tgLive(m.stg)) {
        m.spearT = N(P.spearEvery, 3);
        const ox = 10, oy = -44;
        const a = angTo(e.x + ox, e.y + oy, r.x, r.y - 14), L = dist(e.x + ox, e.y + oy, r.x, r.y) + 120;
        m.stg = eTele(e, world, {
          shape: 'line', x: e.x + ox, y: e.y + oy, angle: a, len: L, width: 8, delay: N(P.spearAim, 0.5), follow: e, fx: ox, fy: oy,
          onFire: (tg) => {
            if (e.dead) return;
            const s = N(P.spearSpeed, 560);
            eShot(e, world, { kind: 'bone_chariot_spear', x: tg.x, y: tg.y, vx: Math.cos(tg.angle) * s, vy: Math.sin(tg.angle) * s, radius: 6, damage: N(P.spearDamage, 10) * eK(e, world), life: 2.2 });
            m.throwT = 0.3;
          },
        });
      }
    },
  };

  /* ---------------------------------------------------------------- hydra_spawn: Young Hydra */
  function hydraHeadPos(e, i, n) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    return { x: e.x + 28 + 26 * f, y: e.y - 70 - 30 * Math.sin(f * Math.PI) + 12 * (f - 0.5) };
  }
  function hydraLiving(m) { let n = 0; for (let i = 0; i < m.heads.length; i++) { const h = m.heads[i]; if (h.state === 'alive') n++; } return n; }
  function hydraCount(m) { let n = 0; for (let i = 0; i < m.heads.length; i++) { const h = m.heads[i]; if (h.state === 'alive' || h.state === 'stump' || h.state === 'regrow') n++; } return n; }
  function hydraSync(e, m) {
    let pool = m.bodyHp, mx = m.bodyMax;
    for (let i = 0; i < m.heads.length; i++) { const h = m.heads[i]; if (h.state === 'alive') { pool += h.hp; mx += h.max; } }
    m.pool = pool;
    e.hp = pool; e.maxHp = Math.max(mx, pool, 1);
    m._hp = e.hp;
    // the art reads e.heads: state alive|stump|sealed|regrow, small, aim 0..1, regrow 0..1, flash
    e.heads = m.heads;
  }
  FOES.hydra_spawn = {
    spawn(e, world) {
      const m = e.mem, P = prm(e), def = e.def || enemyDef(e.id) || {};
      const hk = N(def.hp, 0) > 0 ? N(e.maxHp, e.hp) / def.hp : diffHp(world);
      m.hk = hk;
      m.bodyMax = N(e.maxHp, e.hp); m.bodyHp = m.bodyMax;
      m.heads = [];
      const n = Math.max(1, Math.round(N(P.heads, 3)));
      for (let i = 0; i < n; i++) m.heads.push({ state: 'alive', hp: N(P.headHp, 80) * hk, max: N(P.headHp, 80) * hk, small: false, aim: 0, regrow: 0, flash: 0, burstT: N(P.burstEvery, 3) * 0.5 + 0.4 * i, seal: 0 });
      hydraSync(e, m);
      m.lastHitRef = null;
      setAnim(e, 'slither');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (!m.heads) FOES.hydra_spawn.spawn(e, world);
      // damage since the last step goes to the heads; the body only when no head is alive
      let took = Math.max(0, N(m.pool, e.hp) - e.hp);
      const lh = e.lastHit;
      const newHit = lh && lh !== m.lastHitRef;
      if (newHit) m.lastHitRef = lh;
      const fire = newHit && (lh.dot === 'burn' || lh.dot === 'poison');
      for (let i = 0; i < m.heads.length; i++) {
        const h = m.heads[i];
        h.flash = Math.max(0, h.flash - dt);
        if (h.state === 'stump') {
          h.deadT += dt;
          if (h.deadT <= N(P.sealWindow, 3)) {
            if (newHit) h.seal++;
            if (fire || h.seal >= N(P.sealHits, 3)) { h.state = 'sealed'; h.regrow = 0; fx(world, 'smoke', e.x + 30, e.y - 60, { life: 0.4, r: 14, color: '#7A7A7A' }); }
          }
          if (h.state === 'stump') {
            h.regrow = clamp01(h.deadT / N(P.regrowSec, 6));
            if (h.deadT >= N(P.regrowSec, 6)) h.state = 'regrow';
          }
        }
      }
      while (took > 0.0001) {
        let best = null;
        for (let i = 0; i < m.heads.length; i++) { const h = m.heads[i]; if (h.state === 'alive' && (!best || h.hp < best.hp)) best = h; }
        if (!best) { m.bodyHp -= took; took = 0; break; }
        const a = Math.min(best.hp, took);
        best.hp -= a; took -= a; best.flash = 0.1;
        if (best.hp <= 0.0001) { best.hp = 0; best.state = 'stump'; best.deadT = 0; best.seal = 0; best.aim = 0; best.regrow = 0; }
      }
      // a destroyed, unsealed head regrows as 2 small heads (max 5)
      for (let i = 0; i < m.heads.length; i++) {
        const h = m.heads[i];
        if (h.state !== 'regrow') continue;
        const room = N(P.maxHeads, 5) - (hydraCount(m) - 1);
        const k = Math.max(0, Math.min(Math.round(N(P.regrowAs, 2)), room));
        const hp = N(P.smallHeadHp, 30) * m.hk;
        m.heads.splice(i, 1);
        for (let j = 0; j < k; j++) m.heads.splice(i, 0, { state: 'alive', hp, max: hp, small: true, aim: 0, regrow: 1, flash: 0.2, burstT: N(P.burstEvery, 3) * 0.6 + 0.3 * j, seal: 0 });
        i += k - 1;
        fx(world, 'spark', e.x + 30, e.y - 70, { life: 0.4, r: 20, color: '#5CF2D6' });
      }
      if (m.bodyHp <= 0) { m.bodyHp = 0; hydraSync(e, m); e.hp = Math.min(e.hp, 0); if (typeof world.damage === 'function' && !e.dead) world.damage(e, 1, { source: (lh && lh.source) || null, crit: false, noNumber: true }); return; }
      hydraSync(e, m);
      // PLAYTEST1 §1.4: holds 340 u AHEAD (holdAhead), facing the runner
      const sp = N(e.speed, 190);
      const hx = clampX(world, r.x + N(P.holdAhead, 340) * holdScale(world), N(e.radius, 40));
      steer(e, clamp((hx - e.x) * 2.5, -sp, sp), clamp((r.y - e.y) * 2, -sp * 0.6, sp * 0.6), -1, dt);
      // each head: a 3-shot burst every 3 s after a 0.5 s aim line (450 u/s)
      let anyAim = 0, anyFire = false;
      const live = m.heads.filter(h => h.state === 'alive');
      for (let i = 0; i < live.length; i++) {
        const h = live[i];
        h.burstT -= dt;
        if (tgLive(h.tg)) { h.aim = tgProg(h.tg); anyAim = Math.max(anyAim, h.aim); continue; }
        h.aim = 0;
        if (h.fireT > 0) { h.fireT -= dt; anyFire = true; }
        if (h.burstT > 0 || !onScreen(e, world, -10)) continue;
        h.burstT = N(P.burstEvery, 3);
        const hp = hydraHeadPos(e, i, live.length);
        const fxo = hp.x - e.x, fyo = hp.y - e.y;
        const a = angTo(hp.x, hp.y, r.x, r.y - 14), L = dist(hp.x, hp.y, r.x, r.y) + 100;
        h.tg = eTele(e, world, {
          shape: 'line', x: hp.x, y: hp.y, angle: a, len: L, width: 8, delay: N(P.aimSec, 0.5), follow: e, fx: fxo, fy: fyo,
          onFire: (tg) => {
            if (e.dead || h.state !== 'alive') return;
            const s = N(P.shotSpeed, 450), n = Math.max(1, Math.round(N(P.burstShots, 3)));
            for (let k = 0; k < n; k++) {
              const aa = tg.angle + (k - (n - 1) / 2) * 8 * DEG;
              eShot(e, world, { kind: 'hydra_spawn_shot', x: tg.x, y: tg.y, vx: Math.cos(aa) * s, vy: Math.sin(aa) * s, radius: 6, damage: N(P.shotDamage, 8) * eK(e, world), life: 2.2 });
            }
            h.fireT = 0.3;
            sfx(world, 'atk_hydra_spawn');
          },
        });
      }
      e.telegraph = e.tele01 = anyAim;
      setAnim(e, anyAim > 0 ? 'tele' : anyFire ? 'atk' : 'slither', anyFire ? 0.3 : 0);   // ANIM: the length is drawing only
    },
  };

  /* ---------------------------------------------------------------- ker_reaper: Ker Reaper */
  FOES.ker_reaper = {
    spawn(e, world) { const m = e.mem; m.state = 'float'; m.blinkT = 1.5; setAnim(e, 'float'); },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world);
      if (m.state == null) FOES.ker_reaper.spawn(e, world);
      const low = N(r.hp, 1) < N(r.maxHp, 1) * N(P.lowHpFrac, 0.5);
      const sp = N(e.speed, 215) * (low ? N(P.lowHpSpeedMult, 1.3) : 1);
      const every = low ? N(P.lowHpBlinkEvery, 2) : N(P.blinkEvery, 3);
      const face = r.x >= e.x ? 1 : -1;
      e.telegraph = tgProg(m.tg); tele01(e, m.tg);
      switch (m.state) {
        case 'blink': {
          m.bt += dt;
          const T = N(P.blinkSec, 0.4), k = clamp01(m.bt / T);
          e.invuln = true; e.untargetable = true; e.noContact = true;
          steer(e, 0, 0, face, dt);
          e.anim = 'blink'; e.animT = k;
          if (k >= 0.5 && !m.moved) { m.moved = true; e.x = m.bx; e.y = m.by; e.px = e.x; e.py = e.y; }
          if (k >= 1) {
            e.invuln = false; e.untargetable = false; e.noContact = false;
            m.state = 'windup'; m.st = 0;
            const a = angTo(e.x, e.y, r.x, r.y), R0 = N(P.sweepR, 120);
            m.tg = eTele(e, world, {
              shape: 'arc', x: e.x, y: e.y, r: R0, r0: N(P.sweepR0, 20), angle: a, spread: N(P.sweepAngle, 120) * DEG, delay: N(P.sweepSec, 0.7), follow: e,
              update: (tg) => { tg.angle = angTo(tg.x, tg.y, r.x, r.y); },
              onFire: (tg) => {
                if (e.dead) return;
                hitA(world, 'arc', { x: tg.x, y: tg.y, r: R0, r0: N(P.sweepR0, 20), angle: tg.angle, spread: N(P.sweepAngle, 120) * DEG }, N(P.sweepDamage, 22) * eK(e, world), { source: 'ker_reaper' });
                sfx(world, 'atk_ker_reaper');
                m.state = 'sweep'; m.st = 0;
              },
            });
          }
          return;
        }
        case 'windup': {
          // glides in while the sickle arc shows (stops 70 u short)
          m.st += dt;
          const d = dist(e.x, e.y, r.x, r.y);
          const v = d > 70 ? Math.min(sp, (d - 70) * 4) : 0;
          steer(e, (r.x - e.x) / (d || 1) * v, (r.y - e.y) / (d || 1) * v, face, dt);
          setAnim(e, 'tele');
          if (!tgLive(m.tg) && m.state === 'windup' && m.st > 0.1) { m.state = 'float'; m.blinkT = every; }
          return;
        }
        case 'sweep': {
          m.st += dt;
          steer(e, 0, 0, face, dt);
          setAnim(e, 'atk', 0.3);
          if (m.st >= 0.3) { m.state = 'float'; m.blinkT = every; }
          return;
        }
        default: {
          const d = dist(e.x, e.y, r.x, r.y);
          const want = 150;
          const v = d > want ? sp : d < want - 40 ? -sp * 0.5 : 0;
          steer(e, (r.x - e.x) / (d || 1) * v, (r.y - e.y) / (d || 1) * v, face, dt);
          setAnim(e, 'float');
          m.blinkT -= dt;
          if (m.blinkT <= 0 && onScreen(e, world, -10)) {
            // blink to a point 150 u from the runner (clamped on screen and to the road)
            const rr = N(e.radius, 22), bd = N(P.blinkDist, 150);
            let best = null, bestS = -1e9;
            for (let k = 0; k < 8; k++) {
              // PLAYTEST1 §1.4: it blinks to a point up the road (the forward half circle), never behind the runner
              const a = rnd(world, -Math.PI / 2, Math.PI / 2);
              const bx = clampX(world, r.x + Math.cos(a) * bd, rr), by = clampRoadY(world, r.y + Math.sin(a) * bd * 0.7, 12);
              const s = -Math.abs(dist(bx, by, r.x, r.y) - bd) + (bx > r.x ? 10 : 0) + rng(world) * 5;
              if (s > bestS) { bestS = s; best = { x: bx, y: by }; }
            }
            m.bx = best.x; m.by = best.y; m.bt = 0; m.moved = false; m.state = 'blink';
            fx(world, 'shimmer', best.x, best.y - 30, { life: N(P.blinkSec, 0.4), r: 30, color: '#5CF2D6' });
          }
        }
      }
    },
    onDeath(e) { e.invuln = false; },
  };

  /* ---------------------------------------------------------------- teumessian_fox: the heart runner (GODS §4.4)
   * Spawned by core's heart-runner scheduler AHEAD, at HEART_RUNNER.spawnX (1080; PLAYTEST1 §1.7, was -60 behind). Five phases:
   *   enter  -> doubles back toward the runner on the lane farthest from it, weaving, at screen speed -enterApproach (260 u/s,
   *             easing in over the last enterDecel.within u), until x <= the look1 band's far edge (bandX[0][1] × w);
   *             a fox placed behind the band's near edge (old data, debug x) still sprints forward into the band as before;
   *   look1  -> keeps pace with the chariot (vx 0), looks back, yips, for lookSec[0];
   *   dash   -> switches lane once (away from the lane it was last hit from, else random) until x >= look2X × w;
   *   look2  -> keeps pace again for lookSec[1];
   *   escape -> bolts off the right edge; past w + escapeX it sets e.escaped and e.dead (no rewards, no pop).
   * Hard limit: at lifeSec it escapes whatever the phase. enterSpeed and dashSpeed are its speeds over the ground: on screen
   * vx = speed - road scroll (the scroll taken as at least FOX_REF_SCROLL, so a leg-1 fox stays on screen as long as a
   * mid-road one: ~5.1 s at w 960, ~3.3 s of it ahead of the runner, GODS §4.4). The escape is a screen-space burst of
   * escapeSpeed × its spawn speed scale, the fastest vx of any foe. It never touches the runner (noContact). */
  const FOX_PHASES = ['enter', 'look1', 'dash', 'look2', 'escape'];
  const FOX_REF_SCROLL = 150;
  const FOX_ENTER_REF = 0.5;   // s: the old from-behind enter sprint, the reach time the look budget was tuned with
  function foxScroll(world) { return clamp(Math.max(FOX_REF_SCROLL, N(scrollSpeed(world), FOX_REF_SCROLL)), 0, 400); }
  function foxGround(speed, world) { return Math.max(speed * 0.4, speed - foxScroll(world)); }
  function farLane(world, y) {
    const L = lanes(world);
    let best = L[0], bd = -1;
    for (let i = 0; i < L.length; i++) { const d = Math.abs(L[i] - y); if (d > bd + 0.5) { bd = d; best = L[i]; } }
    return best;
  }
  /** The look band [x0, x1] (screen u) of look phase i (0: look1, 1: look2), from params.bandX (fractions of w). */
  function foxBand(P, i, w) {
    const bands = Array.isArray(P.bandX) ? P.bandX : [[0.40, 0.56], [0.48, 0.64]];
    const bd = Array.isArray(bands[i]) ? bands[i] : (i ? [0.48, 0.64] : [0.40, 0.56]);
    return [N(bd[0], 0.45) * w, N(bd[1], 0.6) * w];
  }
  function foxPhase(e, world, phase) {
    const m = e.mem;
    m.phase = phase; m.phaseT = 0;
    if (!m.phases) m.phases = [];
    m.phases.push(phase);
    if (phase === 'look1') sfx(world, 'fox_yip');
    if (phase === 'dash') {
      // one lane switch: to the lane farthest from where it was last hit (the runner's y at that hit), else a random other lane
      const L = lanes(world), cur = laneOf(world, e.y);
      const others = L.filter((_, i) => i !== cur);
      if (m.hitY != null) {
        let best = others[0], bd = -1;
        for (let i = 0; i < others.length; i++) { const d = Math.abs(others[i] - m.hitY); if (d > bd + 0.5) { bd = d; best = others[i]; } }
        m.laneY = best;
      } else m.laneY = others[Math.floor(rng(world) * others.length) % others.length];
      // FIX round: a visible sprint, at least 0.08 w forward, ending inside the look2 band
      const P = prm(e), w = VW(world);
      const b2 = Array.isArray(P.bandX) && P.bandX[1] ? P.bandX[1] : [0.48, 0.64];
      m.dashTo = Math.min(N(b2[1], 0.64) * w, Math.max(N(P.look2X, 0.52) * w, e.x + 0.08 * w));
    }
  }
  FOES.teumessian_fox = {
    spawn(e, world) {
      const m = e.mem || (e.mem = {}), r = runnerOf(world);
      e.noContact = true; e.heartRunner = true; e.noDrops = false;
      e.escaped = false;
      m.ph = rnd(world, 0, TAU);
      m.laneY = farLane(world, r.y);
      // FIX round: "fated never to be caught": each fox's dodge time is scaled by lookScale (uniform), so even a flawless chase
      // misses some of them; a fox that is never hit still leaves on time
      const LS = Array.isArray(prm(e).lookScale) ? prm(e).lookScale : [1, 1];
      m.lookK = clamp(N(LS[0], 1) + rng(world) * Math.max(0, N(LS[1], 1) - N(LS[0], 1)), 0.3, 2);
      m.phases = [];
      foxPhase(e, world, 'enter');
      setAnim(e, 'run');
    },
    update(e, dt, world) {
      const m = pre(e, world, dt), P = prm(e), r = runnerOf(world), w = VW(world);
      if (!m.phase) FOES.teumessian_fox.spawn(e, world);
      e.noContact = true;
      m.phaseT = N(m.phaseT, 0) + dt;
      const look = Array.isArray(P.lookSec) ? P.lookSec : [0.5, 0.4];
      // hits: remember the runner's y at the latest one (the dash turns away from it) and flinch briefly
      const lh = e.lastHit;
      const drop = hpDrop(e);
      if (drop > 0 || (lh && lh !== m.lastHitRef)) { m.lastHitRef = lh || m.lastHitRef; m.hitY = r.y; m.hurtT = 0.12; m.stagT = N(P.staggerSec, 0.3); }
      m.stagT = N(m.stagT, 0) - dt;
      const stag = m.stagT > 0 ? N(P.staggerMult, 0.5) : 1;   // FIX round: a hit makes it stumble (its dodge slows briefly)
      m.hurtT = N(m.hurtT, 0) - dt;
      if (m.phase !== 'escape' && m.t >= N(P.lifeSec, 8)) foxPhase(e, world, 'escape');
      const laneSteer = (ty, k) => clamp((clampRoadY(world, ty, 14) - e.y) * k, -520, 520);
      let anim = 'run';
      switch (m.phase) {
        case 'enter': {
          const weave = N(P.weaveAmp, 60) * 0.5 * Math.sin(m.ph + TAU * N(P.weaveHz, 0.9) * m.t);
          const b1 = foxBand(P, 0, w);
          if (m.fromBehind == null) m.fromBehind = e.x < b1[0];
          if (m.fromBehind) {
            // legacy path (a fox placed behind the band): sprints forward past the runner as before
            if (e.x < r.x + 60) m.laneY = farLane(world, r.y);
            e.vx = foxGround(N(P.enterSpeed, 340), world);
            e.vy = laneSteer(m.laneY + weave, 6);
            if (e.x >= N(P.look1X, 0.5) * w) foxPhase(e, world, 'look1');
            break;
          }
          // PLAYTEST1 §1.7: from up the road it runs back toward the band, keeping to the lane farthest from the runner while it
          // is still far off, and eases in over the last enterDecel.within u (speed (x - (band edge - 30)) x rate, capped)
          if (e.x > b1[1] + 120) m.laneY = farLane(world, r.y);
          const HR = dget('HEART_RUNNER', null) || EMPTY, dec = HR.enterDecel || EMPTY;
          const vmax = Math.max(40, N(HR.enterApproach, 260)), within = Math.max(1, N(dec.within, 80)), rate = Math.max(0.5, N(dec.rate, 4));
          const v = e.x - b1[1] > within ? vmax : Math.max(vmax * 0.35, Math.min(vmax, (e.x - (b1[1] - 30)) * rate));
          e.vx = -v;
          e.vy = laneSteer(m.laneY + weave, 6);
          if (e.x <= b1[1]) { m.enterSec = m.phaseT; foxPhase(e, world, 'look1'); }
          break;
        }
        case 'look1':
        case 'look2': {
          // FIX round: a DODGE, never a park. Inside its band it darts to a new spot (and usually a new lane) every dartEvery s
          // at dartSpeed / laneSpeed, glancing back at the runner for glanceSec each time it lands, then darts again.
          const two = m.phase === 'look2';
          const bands = Array.isArray(P.bandX) ? P.bandX : [[0.40, 0.56], [0.48, 0.64]];
          const bd = bands[two ? 1 : 0] || [0.45, 0.6];
          const ev = Array.isArray(P.dartEvery) ? P.dartEvery : [0.38, 0.62];
          if (m.dartT == null || m.dartT <= 0) {
            m.dartT = N(ev[0], 0.4) + rng(world) * Math.max(0, N(ev[1], 0.6) - N(ev[0], 0.4));
            // a new x in the band, at least a fifth of the band away from where it is (so every dart is a visible move)
            const x0 = N(bd[0], 0.45) * w, x1 = N(bd[1], 0.6) * w, span = Math.max(1, x1 - x0);
            let tx = x0 + rng(world) * span;
            if (Math.abs(tx - e.x) < span * 0.2) tx = e.x < (x0 + x1) / 2 ? Math.min(x1, e.x + span * 0.35) : Math.max(x0, e.x - span * 0.35);
            m.tx = tx;
            // a lane change most darts: away from the lane of the last hit when it has one, else any other lane
            const L = lanes(world), cur = laneOf(world, m.laneY != null ? m.laneY : e.y);
            const others = L.filter((_, i) => i !== cur);
            if (others.length && rng(world) < 0.8) {
              if (m.hitY != null && rng(world) < 0.6) {
                let best = others[0], bd2 = -1;
                for (let i = 0; i < others.length; i++) { const d = Math.abs(others[i] - m.hitY); if (d > bd2 + 0.5) { bd2 = d; best = others[i]; } }
                m.laneY = best;
              } else m.laneY = others[Math.floor(rng(world) * others.length) % others.length];
            }
            m.glanceT = 0;
            m.darts = N(m.darts, 0) + 1;
          }
          m.dartT -= dt * stag;
          const ds = N(P.dartSpeed, 560) * stag, ls = N(P.laneSpeed, 820) * stag;
          const dx = N(m.tx, e.x) - e.x;
          e.vx = clamp(dx * 9, -ds, ds);
          e.vy = clamp((clampRoadY(world, m.laneY, 14) - e.y) * 10, -ls, ls);
          const landed = Math.abs(dx) < 14 && Math.abs(clampRoadY(world, m.laneY, 14) - e.y) < 10;
          if (landed) m.glanceT = N(m.glanceT, 0) + dt;
          anim = landed && m.glanceT > 0.04 && m.glanceT < 0.04 + N(P.glanceSec, 0.22) ? 'look' : 'run';
          // PLAYTEST1 §1.7: the walk back down the road is in reach too, so its time past the old sprint's (~0.5 s) comes off the
          // first dodge (catchability unchanged, §4.8 asserts), never below 30 % of it
          let lookDur = N(two ? look[1] : look[0], 0.45) * N(m.lookK, 1);
          if (!two) lookDur = Math.max(lookDur * 0.3, lookDur - Math.max(0, N(m.enterSec, 0) - FOX_ENTER_REF));
          if (m.phaseT >= lookDur) { m.dartT = 0; foxPhase(e, world, two ? 'escape' : 'dash'); }
          break;
        }
        case 'dash': {
          e.vx = foxGround(N(P.dashSpeed, 430), world);
          e.vy = laneSteer(m.laneY, 7);
          if (e.x >= N(m.dashTo, N(P.look2X, 0.78) * w)) foxPhase(e, world, 'look2');
          break;
        }
        default: { // escape: straight off the right edge, faster than anything on the road
          e.vx = N(P.escapeSpeed, 640) * Math.max(1, sK(e)); e.vy = laneSteer(m.laneY, 3);
          if (e.x > w + N(P.escapeX, 60)) {
            e.escaped = true; e.noDrops = true; e.dead = true;
            e.vx = 0; e.vy = 0;
            return;
          }
        }
      }
      e.kx = 0; e.ky = 0;                       // mass 1: never knocked about
      // PLAYTEST1 §1.7: it faces the camera while it comes back down the road (enter) and on its glance-backs, and shows its back
      // on the dash and the escape (art reads s.view from core; e.foxView is the hint, facing follows it for older readers)
      const front = (m.phase === 'enter' && !m.fromBehind) || anim === 'look';
      e.foxView = front ? 'front' : 'back';
      e.facing = front ? -1 : 1;
      setAnim(e, m.hurtT > 0 ? 'hurt' : anim);
    },
  };
  FOES.teumessian_fox.phases = FOX_PHASES;

  const BOSSES = {};

  /* ================================================================== G.BOSSES_IMPL: the shared engine (DESIGN §7.1, §7.11, §15.6) */
  const MOVING_FALLBACK = ['nessus_trample', 'boar_rush', 'thrall_dash', 'strafing_run', 'wing_gust', 'take_off', 'crash_landing',
    'tail_swipe', 'lion_pounce', 'warhorse_charge', 'horn_charge', 'double_charge', 'scuttle_stomp', 'triple_bite'];
  /** Rider seat offsets at k = 1 (the rider's hands), x toward the mount's facing. */
  const RIDER_AT = { deianira: [-10, -150], atalanta: [0, -105], medea: [12, -110], circe: [0, -120], penthesilea: [0, -125], ariadne: [0, -195], pandora: [0, -150], orpheus: [-10, -125], ares: [0, -110], hades: [0, -112], poseidon: [0, -115], zeus: [0, -120] };
  const RIDER_FOOT = [22, -78];   // BOSSES2 PA: his hand while he is still on foot
  const SPECS = {};

  function BR(key, d) { return dget('BOSS_RULES.' + key, d); }
  function isMoving(id) { const L = BR('mountMoving', null); return (Array.isArray(L) ? L : MOVING_FALLBACK).indexOf(id) >= 0; }
  function bk(b) { return N(b && b.scale, 1); }
  function bSize(b) { const B = bossDef(b.id); return N(b.size, B ? N(B.size, 200) : 200); }
  /** Half the mount's body length on the road (0.3 × size × k, the §7.1 clamp margin). */
  function bHalf(b) { return 0.3 * bSize(b) * bk(b); }
  function bDm(b, world) { return N(b && b.damage, diffDmg(world)) * pressOf(b, 'damage'); }
  /** The pace of the boss's present phase (data: phases[i].press): 'gap', the pause between two moves; 'damage', his hits. */
  function pressOf(b, key) { const m = b && b.mem, P = m && m.duel ? phasesOf(b)[N(b.phase, 0)] : null; return N(P && P.press && P.press[key], 1); }
  function isDrakon(b) { if (b.mounted === false) return false; const B = bossDef(b.id); return !!(B && (B.holdClamp === 'drakon' || B.mountId === 'colchian_drakon')) || b.mountId === 'colchian_drakon'; }
  /** The mount's road hold point (§7.1; the Drakon's own clamp §7.5). */
  function bHoldX(b, world) {
    if (b && b.mem && b.mem.duel) return duelHoldX(b, world);
    const r = runnerOf(world), w = VW(world), f = D() && D().bossHoldX;
    try { if (typeof f === 'function') { const v = f(r.x, w, b.id); if (typeof v === 'number' && v === v) return v; } } catch (err) { /* fall through */ }
    const k = bk(b), size = bSize(b);
    let lo, hi;
    if (isDrakon(b)) { lo = 0.55 * w + 20 + 130 * k; hi = w - 80 * k; } else { lo = 0.55 * w + 0.3 * size * k + 20; hi = w - 0.3 * size * k; }
    if (hi < lo) hi = lo;
    return clamp(r.x + N(BR('holdOffset', 290), 290), lo, hi);
  }
  /** The Drakon's airborne idle x: the hold point clamped to [0.70w, 0.85w]. */
  function airIdleX(b, world) {
    if (b && b.mem && b.mem.duel) return duelAirX(b, world);
    const r = runnerOf(world), w = VW(world), f = D() && D().drakonAirX;
    try { if (typeof f === 'function') { const v = f(r.x, w); if (typeof v === 'number' && v === v) return v; } } catch (err) { /* fall through */ }
    return clamp(r.x + N(BR('holdOffset', 290), 290), 0.70 * w, 0.85 * w);
  }
  function starsOf(b) { return Math.max(0, Math.floor(N(b && b.stars, 0))); }
  function volleyAdd(b) { return starsOf(b) >= 1 ? Math.round(N(dget('STARS.star1.volleyAdd', 1), 1)) : 0; }
  function homingAdd(b) { return starsOf(b) >= 1 ? Math.round(N(dget('STARS.star1.homingAdd', 1), 1)) : 0; }
  /** PLAYTEST2 I12.4: the boss's phases for its place in the run (b.pos, set by core): the easy set first, the full set later. */
  function phasesOf(b) {
    const f = D() && D().bossPhases;
    try { if (typeof f === 'function') { const P = f(b.id, posOf(b)); if (Array.isArray(P) && P.length) return P; } } catch (err) { /* fall through */ }
    const B = bossDef(b.id);
    return B && Array.isArray(B.phases) ? B.phases : [];
  }
  function posOf(b) { return Math.max(1, Math.floor(N(b && b.pos, 1))); }
  function zoneScale(b) { return starsOf(b) >= 1 ? N(dget('STARS.star1.zoneScale', 1.2), 1.2) : 1; }
  /** Star 3 and up: +10% attack rate per Star above 2, capped at +40% (timers run faster). */
  function starRate(b) {
    const s = starsOf(b);
    if (s < 3) return 1;
    return 1 + Math.min(N(dget('STARS.star3.rateCap', 0.4), 0.4), N(dget('STARS.star3.ratePerStar', 0.1), 0.1) * (s - 2));
  }
  /** An attack's numbers for a phase (G.DATA.bossAttack), plus the Star-2 phase-1 mods. */
  function bAtk(b, id, phase) {
    if (b && b.mem && b.mem.duel) return duelAtk(b, id, phase);
    let a = null;
    const f = D() && D().bossAttack;
    try { if (typeof f === 'function') a = f(b.id, id, phase, posOf(b)); } catch (err) { a = null; }
    if (!a) {
      const B = bossDef(b.id), src = B && B.attacks && B.attacks[id];
      if (!src) return null;
      a = JSON.parse(JSON.stringify(src));
      const P = phasesOf(b)[phase];
      if (P && P.mods && P.mods[id]) Object.assign(a, P.mods[id]);
    }
    const xm = b.mem && b.mem.extraMods && b.mem.extraMods[phase];
    if (xm && xm[id]) Object.assign(a, xm[id]);
    return a;
  }
  /** A phase's attack list: the data list, plus at Star 2 the phase-2 signature in phase 1 (the Drakon: its own Star-2 entry). */
  function phaseList(b, phase) {
    const B = bossDef(b.id);
    const PL = phasesOf(b), P = PL[phase];
    if (b.mem && b.mem.duel) return duelList(B, P);
    const list = P && Array.isArray(P.attacks) ? P.attacks.slice() : [];
    if (phase === 0 && starsOf(b) >= 2 && B) {
      const st2 = B.stars && B.stars.star2;
      let add = null, mods = null;
      if (st2 && st2.phase1Add) { add = st2.phase1Add; mods = st2.phase1Mods || null; }
      else if (PL[1] && PL[1].signature) add = PL[1].signature;
      if (add && list.indexOf(add) < 0) {
        list.push(add);
        if (mods) { const m = b.mem; m.extraMods = m.extraMods || {}; m.extraMods[0] = Object.assign({}, m.extraMods[0] || {}, mods); }
      }
    }
    return list;
  }
  function wantPhase(b) {
    const frac = b.maxHp > 0 ? clamp01(b.hp / b.maxHp) : 1;
    const f = D() && D().bossPhaseAt;
    try { if (typeof f === 'function') return Math.max(0, Math.floor(N(f(b.id, frac, posOf(b)), 0))); } catch (err) { /* fall through */ }
    const PL = phasesOf(b);
    for (let i = 0; i < PL.length; i++) if (frac > PL[i].until) return i;
    return Math.max(0, PL.length - 1);
  }
  function riderXY(b) {
    const o = b.mounted === false && !b.final ? RIDER_FOOT : RIDER_AT[b.id] || [0, -130], k = bk(b), f = b.facing < 0 ? -1 : 1;
    if (isDrakon(b) && N(b.airborne, 0) > 0.5 && typeof b.bodyY === 'number') return { x: b.x + o[0] * k * f, y: b.bodyY - 25 * k };
    return { x: b.x + o[0] * k * f, y: b.y + o[1] * k };
  }
  /** The mount's front on the road, toward the runner. */
  function frontX(b) { return b.x - bHalf(b) * 0.8; }
  function tsec(a, d) { return Math.max(minTele(), N(a && a.tele && a.tele.sec, N(d, 1))); }
  function volleySum(a) {
    if (!a) return 0;
    if (a.effects) { let mx = 0; for (const k in a.effects) mx = Math.max(mx, volleySum(a.effects[k])); return mx; }
    const n = Math.max(1, N(a.count, N(a.drops, N(a.stomps, N(a.walls, N(a.stripes, Array.isArray(a.offsets) ? a.offsets.length : 1))))));
    return N(a.damage, 0) * n;
  }

  /* ---- world wrappers for boss attacks: one instance id per attack use */
  function bTele(b, world, run, tg) {
    tg.owner = b; tg.boss = true; tg.isBoss = true; tg.attack = run.id; tg.source = tg.source || run.id; tg.instance = run.inst;
    if (tg.low == null && run.a && run.a.low) tg.low = true;   // PLAYTEST2 item 13: a low attack's warning is blue
    const q = tele(world, tg);
    run.own.push(q);
    return q;
  }
  function bInfo(b, world, run, tg) { tg.info = true; return bTele(b, world, run, tg); }
  function bShot(b, world, run, p) {
    p.owner = b; p.boss = true; p.attack = run.id; p.source = p.source || run.id; p.kind = p.kind || run.id; p.instance = p.instance || run.inst;
    if (p.maxLife == null && typeof p.life === 'number' && p.life !== Infinity) p.maxLife = p.life;
    const q = shot(world, p);
    run.shots.push(q);
    return q;
  }
  function bZone(b, world, run, z) {
    z.owner = b; z.boss = true; z.attack = run.id; z.source = z.source || run.id; z.instance = z.instance || run.inst;
    return zone(world, z);
  }
  function bRing(b, world, run, rg) {
    rg.owner = b; rg.boss = true; rg.attack = run.id; rg.source = rg.source || run.id; rg.instance = rg.instance || run.inst;
    return ring(world, rg);
  }
  /** Hits the runner when inside the shape: undefined when outside, null when the hit was ignored, else the damage dealt. */
  function strike(world, shape, q, dmg, src, opts) {
    if (!runnerIn(world, shape, q)) return undefined;
    return hurt(world, dmg, src, opts || {});
  }
  /* PLAYTEST2 I13.4, PLAYTEST3 C3.4: the shared cooldown of jump and dash can always answer: two low impacts at least 1.1 s apart,
     a low and a side impact at least 0.7 s apart, two side impacts at least 0.6 s apart. impactMark logs each impact; spaced() lengthens a warning that would come too soon. */
  function impactMark(b, low) { const m = b.mem; if (!m) return; if (low) m.lowAt = m.T; else m.sideAt = m.T; }
  /** A ring still on its way to the runner is a low impact too: how long the next move waits, so that even the shortest warning ends 0.7 s after it. */
  function ringRoom(b) { const m = b.mem; return m && m.ringAt > m.T ? m.ringAt + 0.7 - minTele() - m.T : 0; }
  /** A final boss keeps the pressure up (PLAYTEST3 C3, C5): shorter gaps between moves, tighter chains, a quicker return after a
   *  break. BOSSES[id].tempo overrides. The warnings and spaced()'s distances between two landings never get shorter. */
  const FINAL_TEMPO = { gap: 0.1, linkRecover: 0.05, recoverMult: 0.3, restart: 0.2 };
  function tempo(b, key, normal) {
    if (!b.final) return normal;
    return N(dget('BOSSES.' + b.id + '.tempo.' + key, FINAL_TEMPO[key]), FINAL_TEMPO[key]);
  }
  function spaced(b, a, sec) {
    const m = b.mem, low = !!(a && a.low);
    if (!m || !m.duel) return sec;
    const lo = N(m.lowAt, -99) + (low ? 1.1 : 0.7), si = N(m.sideAt, -99) + (low ? 0.7 : 0.6);
    return Math.max(sec, Math.max(lo, si) - m.T);
  }
  function landed(res) { return res !== undefined && res !== null; }
  /** A lobbed visual (no hit of its own): flies from (x0, y0) to (x1, y1) in sec along an arc. */
  function lob(b, world, run, kind, x0, y0, x1, y1, sec, arcH, extra) {
    const T = Math.max(0.05, sec);
    const p = Object.assign({ kind, x: x0, y: y0, vx: 0, vy: 0, radius: 8, damage: 0, life: T, noHit: true, spin: 9, fixedAngle: false }, extra || {});
    const H = N(arcH, 80);
    /* ANIM P2: drawing only. The numbers above fold height into y (the old side view); core draws the throw from these instead: across the road dy, height dalt,
     * their speeds dvx, dvy, dvh. flying: it is on its way, not a pool on the road, although vx = vy = 0. sky: it falls from above its landing point. */
    const by = p.sky ? y1 : N(b.y, y0), h0 = Math.max(0, p.sky ? y1 - y0 : by - y0);
    const see = (q, u) => { q.dy = lerp(by, y1, u); q.dalt = h0 * (1 - u) + H * 4 * u * (1 - u); q.dvh = (H * 4 * (1 - 2 * u) - h0) / T; q.u01 = u; };
    p.flying = true; p.dvx = (x1 - x0) / T; p.dvy = (y1 - by) / T; p.flyT = T; p.dh0 = h0; p.dH = H; see(p, 0);
    p.update = function (q, dt) {
      const u = clamp01(q.t / T);
      q.x = lerp(x0, x1, u); q.y = lerp(y0, y1, u) - H * 4 * u * (1 - u);
      q.vx = 0; q.vy = 0;
      q.pdy = q.dy; q.pdalt = q.dalt; see(q, u);
    };
    return bShot(b, world, run, p);
  }
  /** Homing magenta shots under a red spawn glow, harmless until it ends (§7.1). */
  function homingVolley(b, world, run, a, n, at) {
    const glow = Math.max(minTele(), N(a.glowSec, 0.6));
    const sp = N(a.speed, 280), turn = N(a.turn, 2), hp = N(a.hp, 8), r0 = N(a.r, 6);
    const dmg = N(a.damage, 9) * bDm(b, world);
    for (let i = 0; i < n; i++) {
      const ang = -Math.PI / 2 + (i - (n - 1) / 2) * (Math.PI * 0.9 / Math.max(1, n - 1 || 1));
      const ox = at.x + Math.cos(ang) * 34 * bk(b), oy = at.y + Math.sin(ang) * 22 * bk(b);
      const p = {
        kind: run.id, x: ox, y: oy, vx: 0, vy: 0, radius: r0, damage: dmg, life: glow + N(a.life, 4), homing: 0, fan: [Math.cos(ang) * 34, -Math.sin(ang) * 24],   /* ANIM: fan is drawing only: its place round his hand */
        harmlessT: glow, spawnGlow: glow, shootable: true, hp, maxHp: hp, projectile: true,
      };
      p.update = function (q, dt, w) {
        q.spawnGlow = Math.max(0, N(q.harmlessT, 0));
        if (q.armed) { shootCheck(q, w); return; }
        if (N(q.harmlessT, 0) > 0) { q.vx = 0; q.vy = 0; shootCheck(q, w); return; }
        q.armed = true; q.homing = turn;
        const rr = runnerOf(w), a0 = angTo(q.x, q.y, rr.x, rr.y - 20);
        q.vx = Math.cos(a0) * sp; q.vy = Math.sin(a0) * sp;
        shootCheck(q, w);
      };
      bShot(b, world, run, p);
      bInfo(b, world, run, { shape: 'glow', x: ox, y: oy, delay: glow, r: 14, follow: p });
    }
  }
  /** Points around a target on the road for lobbed volleys: the target itself, then points `spread` u away. */
  function lobTargets(world, x, y, n, spread) {
    const out = [{ x, y }];
    const a0 = rnd(world, 0, TAU);
    for (let i = 1; i < n; i++) {
      const a = a0 + (i - 1) * TAU / Math.max(1, n - 1);
      out.push({ x: clamp(x + Math.cos(a) * spread, 30, VW(world) - 30), y: clampRoadY(world, y + Math.sin(a) * spread * 0.6, 14) });
    }
    return out;
  }

  /* BOSSES2 PA: what a boss looks like in this phase (A5); the art draws these fields, core passes them on. Rivals: on foot, then mounted.
   * Finals: alone, then with their companions (Poseidon stands on his sea-horses). form01: how far a change has got during its scene.
   * A scripted boss (the prologue's Zeus) keeps his companions and nothing else changes for him. */
  function halfKind(b) { const P = phasesOf(b)[1], s = P && P.scene; return (s && s.kind) || 'mount'; }
  function applyForm(b) {
    const B = bossDef(b.id), ph = N(b.phase, 0), fin = !!(b.final || (B && B.final));
    b.form01 = 1;
    b.formScripted = !!b.scripted;
    if (b.scripted) { b.mounted = false; b.mates = true; b.shield = b.helm = undefined; b.fury = false; b.formCd = 1; return; }
    if (fin) {
      const L = dget('FINAL_FORMS.' + b.id, null) || [], f = L[Math.min(ph, L.length - 1)] || { mates: ph >= 1 };
      b.mounted = !!f.mounted; b.mates = !!f.mates; b.fury = !!f.fury;
      b.shield = f.shield; b.helm = f.helm;   // undefined: he has none
      b.formCd = 1;
      return;
    }
    const enr = halfKind(b) === 'enrage';
    b.mounted = ph >= 1 && !enr;
    b.fury = ph >= 1 && enr;
    b.formCd = b.fury ? N(dget('SCENES.enrage.cdMult', 0.85), 0.85) : 1;
    b.mates = b.shield = b.helm = undefined;
    const d = D();
    if (B && B.name) b.name = !b.mounted ? String(B.name).toUpperCase() : d && typeof d.bossTitle === 'function' ? d.bossTitle(b.id) : b.name;
  }

  /* ---- the engine */
  function bossInit(b, world) {
    const m = b.mem || (b.mem = {});
    m.init = true; m.T = 0; m.serial = 0;
    m.active = []; m.mountA = null; m.trans = null; m.linger = null;
    m.timers = {}; m.list = []; m.ready = false;
    m.ret = false; m.driftY = clampRoadY(world, b.y, 30); m.driftWait = 0.5;
    m.enter = { t: 0, sec: Math.max(0.1, duelExpected(world) ? N(DU('entranceSec', 0.8), 0.8) : N(BR('entranceSec', 2), 2)), x0: b.x, y0: b.y };
    m.duel = false; m.stun = null; m.brk = false; m.duelGap = 0; m.ry = []; m.feintT = 5; m.feint = 0; m.askedIn = null; m.lastId = null; b.steady = false;
    b.duelMove = null; b.duelPose = 'idle'; b.opening = 0; b.grounded = 0;
    m.lastHits = 0; m.lastDash = -99; m.lastHex = -99;
    b.facing = 1; b.vx = 0; b.vy = 0; b.mvx = 0; b.mvy = 0;
    b.phase = 0; b.attack = null; b.telegraph = 0; b.attackT = 0;
    b.entering = true;
    if (!Array.isArray(b.hitCircles)) b.hitCircles = [];
    bossFairness(b, world);
    applyForm(b);   // BOSSES2 PA
    const imp = BOSSES[b.id];
    if (imp && imp.init) imp.init(b, world);
  }
  /** Balance pass (DESIGN §7.1 "Fair fights"): scales the boss's damage by G.DATA.bossDamageMult(leg, bossId) (every
   *  attack reads b.damage through bDm, and the touch damage), and heals the runner on arrival by
   *  G.DATA.bossArrivalHeal(leg) of the HP the road took. Runs once per boss spawn. PLAYTEST2 §4.2: the damage never falls
   *  below BOSS_ESCALATION.minDmgStep x the last boss beaten in this run (world.lastBoss). */
  function bossFairness(b, world) {
    const d = D();
    if (!d || b._fair) return;
    b._fair = true;
    const leg = Math.max(1, Math.floor(N(world && world.leg, 1)));
    let k = 1;
    try { if (typeof d.bossDamageMult === 'function') k = N(d.bossDamageMult(leg, b.id), 1); } catch (err) { k = 1; }
    // DUEL §3.8: in a duel DUEL.damageByLeg takes the place of BOSS_FAIR.damageByLeg (per-boss factor kept)
    if (duelExpected(world)) {
      let v = 0;
      try { if (typeof d.duelDamageMult === 'function') v = N(d.duelDamageMult(leg, b.id), 0); } catch (err) { v = 0; }
      const t = DU('damageByLeg', null);
      if (v > 0) k = v;
      else if (Array.isArray(t) && t.length) k = N(t[Math.min(leg, t.length) - 1], 1) * N(dget('BOSS_FAIR.damageByBoss.' + b.id, 1), 1);
    }
    const base = N(b.damage, diffDmg(world));
    const lb = world && world.lastBoss;
    let dmg = base * (k > 0 ? k : 1);
    // the per-boss factor evens out how many hits a boss lands, so the floor compares the two bosses without it (lb.dmg has none)
    b.fairK = N(dget('BOSS_FAIR.damageByBoss.' + b.id, 1), 1) || 1;
    if (lb && N(lb.dmg, 0) > 0) dmg = Math.max(dmg, lb.dmg * N(dget('BOSS_ESCALATION.minDmgStep', 1.1), 1.1) * b.fairK);
    if (base > 0 && dmg !== base) {
      b.damage = dmg;
      if (typeof b.contactDamage === 'number') b.contactDamage *= dmg / base;
    }
    let f = 0;
    try { if (typeof d.bossArrivalHeal === 'function') f = N(d.bossArrivalHeal(leg), 0); } catch (err) { f = 0; }
    const r = runnerOf(world);
    if (f > 0 && r && N(r.hp, 0) > 0 && N(r.maxHp, 0) > r.hp && world && typeof world.heal === 'function') {
      try { world.heal((r.maxHp - r.hp) * Math.min(1, f)); } catch (err) { /* ignore */ }
    }
  }
  function specOf(b, id) {
    const S = SPECS[b.id];
    if (S && S[id]) return S[id];
    // DUEL §3.8: duel-only moves run on the shared duel shapes (meleeSpec, chainSpec, the Drakon's dive)
    const B = bossDef(b.id), a = B && B.attacks && B.attacks[id];
    if (a && a.duel) return a.chain ? CHAIN_SPEC : a.kind === 'lanes' ? LANES_SPEC : a.kind === 'veil' ? VEIL_SPEC : id === 'dive_strike' ? DIVE_SPEC : MELEE_SPEC;
    return null;
  }
  function setupPhase(b, world) {
    const m = b.mem;
    m.list = phaseList(b, b.phase);
    m.timers = {}; m.dueAt = {};
    const fa = m.duel ? N(DU('firstAttackDelay', 1.2), 1.2) : N(BR('firstAttackDelay', 1.5), 1.5), stg = N(BR('attackStagger', 1), 1);
    for (let i = 0; i < m.list.length; i++) {
      const id = m.list[i], a = bAtk(b, id, b.phase);
      if (!a || a.alwaysOn || a.reactive || a.transition || !(N(a.cooldown, 0) > 0)) continue;
      m.timers[id] = fa + stg * i;
    }
    m.ready = true;
    m.phaseT = m.T;
    m.airN = 0; m.dived = false;   // BOSSES2 PA: the Drakon's count between two dives (duelTick)
  }
  function startRun(b, world, id, a, spec) {
    const m = b.mem;
    m.serial++;
    const run = {
      id, a, spec, t: 0, tel: 0.01, at: 0, done: false, own: [], shots: [], b, fresh: true,
      inst: 'b' + N(b.uid, 0) + ':' + id + ':' + m.serial, mount: !!(spec.exclusive || isMoving(id)), state: 'start',
    };
    if (spec.transition) m.trans = run;
    else { m.active.push(run); if (run.mount) m.mountA = run; }
    if (!spec.silent) sfx(world, atkSound(id, a), spec.sound ? spec.sound(b, run, world) : undefined);
    if (m.duel) m.duelGap = 0;
    if (!spec.noBeep && volleySum(a) >= N(BR('telegraphDamageThreshold', 15), 15)) sfx(world, 'telegraph');
    spec.start(b, run, world);
    return run;
  }
  function cleanRun(b, world, run, abort) {
    for (let i = 0; i < run.own.length; i++) cancelTg(run.own[i]);
    if (abort) {
      for (let i = 0; i < run.shots.length; i++) { const p = run.shots[i]; if (p && p.attached) { p.dead = true; p.life = 0; } }
      if (run.spec.abort) run.spec.abort(b, run, world);
    }
  }
  function finishRun(b, world, run) {
    const m = b.mem;
    run.done = true;
    cleanRun(b, world, run, false);
    if (run.spec.finish) run.spec.finish(b, run, world);
    if (run.id === questionOf(b) && !run.spec.lasts) asked(b);
    const i = m.active.indexOf(run);
    if (i >= 0) m.active.splice(i, 1);
    if (m.mountA === run) m.mountA = null;
    if (m.trans === run) m.trans = null;
    if (!run.mount && !run.spec.transition) { run.tel = 0; run.at = 1; run.lt = 0.3; m.linger = run; }
  }
  function abortAll(b, world) {
    const m = b.mem;
    const list = m.active.slice();
    if (m.trans) list.push(m.trans);
    for (let i = 0; i < list.length; i++) { const run = list[i]; run.done = true; cleanRun(b, world, run, true); }
    m.active.length = 0; m.mountA = null; m.trans = null; m.linger = null;
    b.invuln = false;
    // a mount caught mid-charge goes straight back to its post
    m.ret = true;
  }
  function atPost(b, world) {
    const m = b.mem;
    if (m.ret) return false;
    const imp = BOSSES[b.id];
    const hx = imp && imp.postX ? imp.postX(b, world) : bHoldX(b, world);
    return Math.abs(b.x - hx) <= 60;
  }
  function riderVisible(b, world) { return b.x > 20 && b.x < VW(world) - 5; }
  function busyWith(b, id) { const m = b.mem; for (let i = 0; i < m.active.length; i++) if (m.active[i].id === id) return true; return false; }
  function tryStart(b, world, id) {
    const m = b.mem;
    const a = bAtk(b, id, b.phase), spec = specOf(b, id);
    if (!a || !spec) return true;
    if (m.trans || busyWith(b, id)) return false;
    const excl = !!(spec.exclusive || isMoving(id));
    if (excl && (m.mountA || !atPost(b, world))) return false;
    if (!excl && !riderVisible(b, world)) return false;
    if (spec.can && !spec.can(b, a, world)) return false;
    startRun(b, world, id, a, spec);
    return true;
  }
  function advancePhase(b, world) {
    const m = b.mem;
    abortAll(b, world);
    if (m.brk) { m.brk = false; m.brkDesc = null; m.air = 0; }   // BOSSES2 PA: a break ends with its phase; the Drakon is on the road then
    m.stun = null; m.feint = 0;
    b.phase = N(b.phase, 0) + 1;
    m.timers = {}; m.dueAt = {}; m.list = []; m.ready = false;
    const P = phasesOf(b)[b.phase] || null;
    const imp = BOSSES[b.id];
    if (imp && imp.onPhase) imp.onPhase(b, world, b.phase);
    applyForm(b);   // BOSSES2 PA: he has his mount, his companions, no shield; the scene shows it with form01
    const sc = P && P.scene;
    if (m.duel && sc && world && typeof world.startCut === 'function' && world.startCut(b, sc)) { m.ret = false; return; }   // core calls afterCut when the scene ends
    afterCut(b, world);
  }
  /** BOSSES2 PA: the phase itself starts: its opening move (the Drakon's take-off), else its first-attack timers. */
  function afterCut(b, world) {
    const m = b.mem;
    if (!m || b.defeated) return;
    if (m.trans || m.active.length) abortAll(b, world);
    const P = phasesOf(b)[b.phase] || null, tid = P && P.onEnter;
    const ts = tid ? specOf(b, tid) : null;
    if (m.duel && P && P.entry) { m.ret = false; startRun(b, world, P.entry.id, Object.assign({ duel: true }, P.entry), ENTRY_SPEC); }
    else if (tid === 'crash_landing' && !(N(m.air, 0) > 0.5)) { b.wounded = true; m.ret = false; setupPhase(b, world); }   // she is down already
    else if (ts) { m.ret = false; startRun(b, world, tid, bAtk(b, tid, b.phase) || { id: tid }, ts); }
    else setupPhase(b, world);
  }
  function display(b, dt) {
    const m = b.mem;
    let r = m.trans || m.mountA || null;
    if (!r) for (let i = m.active.length - 1; i >= 0; i--) { const q = m.active[i]; if (!q.done && !q.spec.quiet) { r = q; break; } }
    if (!r && m.linger) { m.linger.lt -= dt; if (m.linger.lt > 0) r = m.linger; else m.linger = null; }
    // a run past its last hit can stop showing its attack pose (the Drakon flying back after a Strafing Run)
    if (r && r.hidden) r = null;
    b.attack = r ? (r.showSub && r.sub ? r.sub.id : r.id) : null;
    b.telegraph = r ? clamp01(N(r.tel, 0)) : 0;
    b.attackT = r ? clamp01(N(r.at, 0)) : 0;
  }
  /** Follows the hold point at 60 u/s and drifts up and down the road band at 60 u/s (§7.1). */
  function groundMove(b, world, dt) {
    const m = b.mem;
    if (m.duel) { duelGround(b, world, dt); return; }
    const hx = bHoldX(b, world);
    const fs = N(BR('followSpeed', 60), 60), ds = N(BR('driftSpeed', 60), 60);
    const L = lanes(world);
    if (m.ret) {
      const sp = 420;
      b.x = approach(b.x, hx, sp * dt);
      b.y = approach(b.y, clamp(m.driftY, L[0] - 10, L[2] + 10), Math.max(ds, 160) * dt);
      if (Math.abs(b.x - hx) < 2) m.ret = false;
    } else {
      b.x = approach(b.x, hx, fs * dt);
      if (m.driftWait > 0) m.driftWait -= dt;
      else {
        b.y = approach(b.y, m.driftY, ds * dt);
        if (Math.abs(b.y - m.driftY) < 0.5) { m.driftY = rnd(world, L[0] - 10, L[2] + 10); m.driftWait = rnd(world, 0.4, 1.4); }
      }
    }
    turnTo(b, 1, dt);
  }
  function turnTo(b, f, dt) {
    const rate = 2 / Math.max(0.05, N(BR('wheelSec', 0.2), 0.2));
    b.facing = approach(N(b.facing, 1), f, rate * dt);
    if (Math.abs(b.facing) < 0.02) b.facing = f > 0 ? 0.02 : -0.02;
  }
  function enterStep(b, world, dt) {
    const m = b.mem, E = m.enter;
    E.t += dt;
    const u = smooth(E.t / E.sec);
    const imp = BOSSES[b.id];
    if (imp && imp.enter && b.mounted !== false) imp.enter(b, world, u, dt);
    else { b.x = lerp(E.x0, bHoldX(b, world), u); b.facing = 1; }
    b.telegraph = 0; b.attack = null; b.attackT = 0;
    if (E.t >= E.sec) { b.entering = false; setupPhase(b, world); }
  }
  function tickTimers(b, world, dt) {
    const m = b.mem;
    if (!m.ready) return;
    const rate = starRate(b);
    const due = m.dueList || (m.dueList = []);
    const dueAt = m.dueAt || (m.dueAt = {});
    due.length = 0;
    for (let i = 0; i < m.list.length; i++) {
      const id = m.list[i];
      if (m.timers[id] == null) continue;
      m.timers[id] -= dt * rate;
      if (m.timers[id] > 0) continue;
      m.timers[id] = 0;
      if (dueAt[id] == null) dueAt[id] = m.T;
      due.push(id);
    }
    // the attack that has waited longest goes first, so a mount kept busy by one attack cannot starve the others
    if (due.length > 1) due.sort((p, q) => dueAt[p] - dueAt[q] || m.list.indexOf(p) - m.list.indexOf(q));
    for (let i = 0; i < due.length; i++) {
      const id = due[i];
      if (tryStart(b, world, id)) {
        const a = bAtk(b, id, b.phase);
        m.timers[id] = Math.max(0.5, N(a && a.cooldown, 5) * N(b.cdMult, 1) * N(b.formCd, 1));
        dueAt[id] = null;
      }
    }
  }
  function hitsInLast(b, world, sec) {
    const log = b.hitLog, now = N(world && world.t, b.mem.T);
    if (!Array.isArray(log)) return N(b.recentHits, 0);
    let n = 0;
    for (let i = log.length - 1; i >= 0; i--) { const v = log[i], t = typeof v === 'number' ? v : N(v && v.t, -1e9); if (now - t <= sec + 1e-6) n++; }
    return n;
  }
  function reactives(b, world) {
    const m = b.mem;
    if (!m.ready || m.list.indexOf('thrall_dash') < 0) return;
    const a = bAtk(b, 'thrall_dash', b.phase), spec = specOf(b, 'thrall_dash');
    if (!a || !spec || m.mountA || m.trans || m.ret) return;
    if (m.T - m.lastDash < N(a.minGap, 4)) return;
    if (hitsInLast(b, world, N(a.window, 1)) < N(a.hits, 15)) return;
    m.lastDash = m.T;
    startRun(b, world, 'thrall_dash', a, spec);
  }
  function bossUpdate(b, dt, world) {
    frameTick(world, dt);
    if (!b.mem || !b.mem.init) bossInit(b, world);
    const m = b.mem;
    dt = Math.max(0, N(dt, 0));
    m.T += dt;
    b.vx = 0; b.vy = 0;
    if (b.defeated) return;
    if (!!b.scripted !== !!b.formScripted) applyForm(b);   // BOSSES2 PA: core made him scripted after he was spawned
    const imp = BOSSES[b.id];
    const x0 = b.x, y0 = b.y;
    const duel = duelOn(world);
    if (duel !== !!m.duel) duelSwitch(b, world, duel);
    if (m.duel) duelClock(b, world, dt);
    if (b.entering) {
      enterStep(b, world, dt);
    } else if (m.duel && N(b.broken, 0) > 0 && !b.scripted && !m.trans && wantPhase(b) > b.phase && b.phase < phasesOf(b).length - 1) {
      // BOSSES2 PA: his health stops at the phase's end, so the next phase starts at once, also from his knees (core ends the break)
      b.broken = 0;
      advancePhase(b, world);
    } else if (m.duel && duelBroken(b, world, dt)) {
      // DUEL §3.4: broken (core counts b.broken down): no timers, no moves, the boss kneels where it is
    } else {
      if (!m.ready && !m.trans) setupPhase(b, world);
      const nPh = Math.max(1, phasesOf(b).length);
      // TUTORIAL D.4: a scripted boss (the prologue's Zeus) only plays the moves core asks for with forceMove
      if (!b.scripted && !m.trans && wantPhase(b) > b.phase && b.phase < nPh - 1) advancePhase(b, world);
      if (!m.trans && !b.scripted) {
        if (!m.duel) { tickTimers(b, world, dt); reactives(b, world); }
        else if (!m.stun && duelMayAttack(world)) { duelTick(b, world, dt); reactives(b, world); }
      }
      const runs = m.trans ? [m.trans].concat(m.active) : m.active.slice();
      for (let i = 0; i < runs.length; i++) {
        const run = runs[i];
        if (run.done) continue;
        // the clock starts on the frame after the start, so a warning raised at the start shows for its full time
        if (run.fresh) run.fresh = false; else run.t += dt;
        let fin = false;
        try { fin = !!run.spec.update(b, run, dt, world); } catch (err) { fin = true; if (G.debugFoes) throw err; }
        if (m.duel && !run.spec.isDuel && !run.spec.transition && !run.done) duelTrack(b, run, dt);
        if (fin && !run.done) {
          finishRun(b, world, run);
          if (run.spec.transition) setupPhase(b, world);
          if (m.duel && !run.spec.transition) m.duelGap = Math.max(m.duelGap, tempo(b, 'gap', N(DU('moveGap', 0.35), 0.35)) * pressOf(b, 'gap'), ringRoom(b));
        }
      }
      const moving = (m.trans && m.trans.spec.moves !== false) || (m.mountA && m.mountA.spec.moves);
      if (!moving) {
        if (m.duel && m.stun) { /* clash / interrupt recovery: the boss holds where it is */ }
        else if (imp && imp.idle) imp.idle(b, world, dt); else groundMove(b, world, dt);
      }
    }
    if (imp && imp.post) imp.post(b, world, dt);
    if (m.duel) duelPost(b, world, dt);
    display(b, dt);
    b.mvx = dt > 0 ? (b.x - x0) / dt : 0; b.mvy = dt > 0 ? (b.y - y0) / dt : 0;
    b.vx = 0; b.vy = 0;
  }
  function bossDefeat(b, world) {
    const m = b.mem || (b.mem = {});
    if (m.active || m.trans) abortAll(b, world);
    m.ret = false;
    const imp = BOSSES[b.id];
    if (imp && imp.defeat) imp.defeat(b, world);
    b.attack = null; b.telegraph = 0; b.attackT = 0; b.invuln = false; b.pauseSpawns = false;
    b.hitCircles = [];
    m.stun = null; m.brk = false; b.duelMove = null; b.duelPose = 'idle'; b.opening = 0; b.steady = false; b.grounded = 0; b.feint01 = 0;
    b.facing = 1;
    ST.dots.length = 0;
  }
  function makeBoss(id, extra) {
    const o = Object.assign({
      start(b, world) { bossInit(b, world); },
      update(b, dt, world) { bossUpdate(b, dt, world); },
      onDefeat(b, world) { bossDefeat(b, world); },
      // DUEL §3.4-3.5 hooks (core calls them; each is safe to call at any time)
      onBreak(b, world) { duelOnBreak(b, world); },
      onClash(b, world) { duelStun(b, world, 'clash', N(DU('clash.bossRecover', 0.7), 0.7), N(DU('clash.bossRecover', 0.7), 0.7)); },
      onInterrupt(b, world) { duelStun(b, world, 'interrupt', N(DU('interrupt.recover', 0.8), 0.8), N(DU('interrupt.opening', 0.8), 0.8)); },
      // debug (core's __GAME_DEBUG.forceMove): start a move of the current phase now, cancelling whatever runs
      forceMove(b, world, id) { return duelForce(b, world, id); },
      // BOSSES2 PA: core calls afterCut when a phase's scene is over; formOf re-reads the form after a debug phase change
      afterCut(b, world) { afterCut(b, world); },
      formOf(b) { applyForm(b); },
      nextPhase(b, world) { if (b.mem && b.mem.init) { if (b.entering) b.entering = false; advancePhase(b, world); } },
    }, extra || {});
    o.spawn = o.start;
    BOSSES[id] = o;
    return o;
  }

  /* ================================================================== the duel (DUEL.md §3.2, §3.4, §3.5, §3.8) */
  // core owns the player side, poise, b.broken and the juice; foes owns the boss's choice of move, its timing and its
  // shapes, and writes b.duelMove / b.duelPose / b.opening / b.grounded every frame while world.duel.on.
  function DU(key, d) { return dget('DUEL.' + key, d); }
  function duelOn(world) { const d = world && world.duel; return !!(d && d.on); }
  /** A boss spawned while the duel is enabled and core provides world.duel (its stare-down comes first, duel.on is set after). */
  function duelExpected(world) { return !!(world && world.duel) && DU('enabled', false) === true; }
  /** No attacks during the entrance (world.duel.phase 'enter', DUEL §3.1). */
  function duelMayAttack(world) { const d = world && world.duel; return !(d && d.phase === 'enter'); }
  function atkSound(id, a) { return a && a.duel && typeof a.sound === 'string' ? a.sound : 'atk_' + id; }
  function duelHoldX(b, world) {
    const r = runnerOf(world), w = VW(world), f = D() && D().duelHoldX;
    try { if (typeof f === 'function') { const v = f(r.x, w, b.id); if (typeof v === 'number' && v === v) return v; } } catch (err) { /* fall through */ }
    return clamp(r.x + N(DU('range', 150), 150), 0.30 * w, Math.max(0.30 * w, w - 0.3 * bSize(b) * bk(b)));
  }
  function duelAirX(b, world) {
    const r = runnerOf(world), w = VW(world), f = D() && D().duelAirX;
    try { if (typeof f === 'function') { const v = f(r.x, w); if (typeof v === 'number' && v === v) return v; } } catch (err) { /* fall through */ }
    return clamp(r.x + N(DU('airRange', 260), 260), 0.30 * w, w - 150);
  }
  /** An attack's numbers in a duel: G.DATA.bossDuelAttack (mods, then duelMods). Existing moves that leave and come back
   *  (lion_pounce, triple_bite) take the duel `recover` as their way back. */
  function duelAtk(b, id, phase) {
    let a = null;
    const f = D() && D().bossDuelAttack;
    try { if (typeof f === 'function') a = f(b.id, id, phase, posOf(b)); } catch (err) { a = null; }
    if (!a) {
      const B = bossDef(b.id), src = B && B.attacks && B.attacks[id];
      if (!src) return null;
      a = JSON.parse(JSON.stringify(src));
      const P = phasesOf(b)[phase];
      if (P && P.mods && P.mods[id]) Object.assign(a, P.mods[id]);
      if (P && P.duelMods && P.duelMods[id]) Object.assign(a, JSON.parse(JSON.stringify(P.duelMods[id])));
    }
    if (!a.duel && a.recover != null && a.returnSec != null) a.returnSec = Math.max(0.5, N(a.recover, a.returnSec));
    return a;
  }
  /** The phase's duel list (ids that exist; no Star additions, no summons: DUEL §3.9). */
  function duelList(B, P) {
    const L = P && Array.isArray(P.duel) ? P.duel : [];
    const out = [];
    for (let i = 0; i < L.length; i++) if (B && B.attacks && B.attacks[L[i]] && out.indexOf(L[i]) < 0) out.push(L[i]);
    return out;
  }
  /* ---- RIVALS: the question of a world's own rival (RIVALS.md A14): always the second move of each half. A player who holds ATTACK breaks the guard every eight seconds,
   * so the list that began anew after each broken guard showed him the same plain blow three or four times and the question hardly ever. Now (a) after a broken guard the question
   * comes first until it was played to its end once in this half, then the list goes on behind the move that came last; (b) while it is played for the first time in this half his
   * guard holds on a last thread (b.steady, core poiseHit) and breaks at the first hit after it. The eight of World 1 and the final bosses have no such row and fight as before. */
  function questionOf(b) { const B = bossDef(b.id), P = B && B.world && !B.final ? phasesOf(b)[N(b.phase, 0)] : null; return P && Array.isArray(P.duel) && P.duel.length > 2 ? P.duel[1] : null; }
  /** It was asked to its end in this half. */
  function asked(b) { if (b.mem) b.mem.askedIn = N(b.phase, 0); }
  function isAsked(b) { return !!b.mem && b.mem.askedIn === N(b.phase, 0); }
  /** The order his moves come in after a broken guard. */
  function listAfterBreak(b, L) {
    const q = questionOf(b), i = L.indexOf(b.mem.lastId);
    if (!q || L.indexOf(q) < 0) return L;
    const on = i < 0 ? L.slice() : L.slice(i + 1).concat(L.slice(0, i + 1));
    return isAsked(b) ? on : [q].concat(on.filter((id) => id !== q));
  }
  /** Does his guard hold on a last thread now? A rival whose question goes on beside other moves says so himself (asking). */
  function steadyNow(b) {
    const q = questionOf(b), m = b.mem, imp = BOSSES[b.id];
    if (!q || isAsked(b) || b.defeated || N(b.broken, 0) > 0) return false;
    for (let i = 0; i < m.active.length; i++) if (m.active[i].id === q && !m.active[i].done) return true;
    return !!(imp && imp.asking && imp.asking(b));
  }
  function duelMinGap() { return N(DU('minGap', 70), 70); }
  function bRad(b) { return N(b.radius, bHalf(b) * 0.8); }
  function bAir(b) { return isDrakon(b) && N(b.mem && b.mem.air, 0) > 0.5; }
  /** The runner's lateral position DUEL.laneLag s ago (the boss mirrors the runner's lane late). */
  function laggedY(b, world) {
    const m = b.mem, h = m.ry, lag = N(DU('laneLag', 0.4), 0.4);
    if (!h || !h.length) return runnerOf(world).y;
    for (let i = 0; i < h.length; i++) if (h[i].t >= m.T - lag) return h[i].y;
    return h[h.length - 1].y;
  }
  /** fixer: the boss's idle lane in a duel. It mirrors the runner's lane late (laggedY) plus world.duel.laneOff (core
   *  sets it from DUEL.laneOffset: wider on landscape screens) toward the road centre, so the boss stands half a lane
   *  beside the runner and is not hidden behind it. Every move still re-aims at the runner (stripes line up on it). */
  function duelLaneY(b, world) {
    const m = b.mem, ly = laggedY(b, world), wd = world && world.duel;
    const off = Math.max(0, N(wd && wd.laneOff, 0));
    if (!(off > 0)) return ly;
    const L = lanes(world), c = L[1];
    const ry = runnerOf(world).y;
    if (ry < c - 20) m.laneSide = 1; else if (ry > c + 20) m.laneSide = -1; else if (m.laneSide !== 1 && m.laneSide !== -1) m.laneSide = 1;
    return ly + m.laneSide * off;
  }
  /** A ranged move (DUEL §3.8 scheduling): an existing move that does not move the mount. */
  function duelRanged(a, spec) { return !(a && a.duel) && !(spec && spec.exclusive); }
  function duelReach(a) {
    const t = (a && a.tele) || EMPTY;
    return N(a && a.reach, N(t.shape === 'stripe' || t.shape === 'line' ? t.len : t.r, N(t.len, 150)));
  }
  /** Is the runner in reach of a duel melee move (dist − radius ≤ reach + 40)? Existing moves and the air have no gate. */
  function duelInReach(b, world, a) {
    if (!a || !a.duel || a.chain || a.kind || bAir(b)) return true;   // lanes cover the whole road, a veil hits nothing
    // a final boss's circles that open under the runner reach wherever the runner stands (Geysers, Falling Bolts)
    if (b.final && a.tele && a.tele.shape === 'circle' && (a.tele.at || 'runner') === 'runner') return true;
    const r = runnerOf(world);
    return dist(r.x, r.y, b.x, b.y) - bRad(b) <= duelReach(a) + 40;
  }

  /** world.duel switched on or off: whatever runs is cancelled and the phase's list is rebuilt for the new mode. */
  function duelSwitch(b, world, on) {
    const m = b.mem;
    m.duel = on;
    m.stun = null; m.brk = false; m.duelGap = 0; m.feint = 0; m.feintT = rnd(world, 2, 4);
    b.duelMove = null; b.duelPose = 'idle'; b.opening = 0; b.feint01 = 0;
    if (b.entering) {
      if (on && m.enter) m.enter.sec = Math.min(m.enter.sec, Math.max(0.1, N(DU('entranceSec', 0.8), 0.8)));
      return;
    }
    abortAll(b, world);
    m.ret = false;
    if (!m.trans) setupPhase(b, world);
  }
  /** Per-frame clocks: the opening, the Drakon's grounded window, the gap between moves, feints, the runner's lane trail. */
  function duelClock(b, world, dt) {
    const m = b.mem, r = runnerOf(world);
    b.opening = Math.max(0, N(b.opening, 0) - dt);
    b.grounded = Math.max(0, N(b.grounded, 0) - dt);
    m.duelGap = Math.max(0, N(m.duelGap, 0) - dt);
    const h = m.ry || (m.ry = []);
    h.push({ t: m.T, y: r.y });
    const keep = N(DU('laneLag', 0.4), 0.4) + 0.3;
    while (h.length > 2 && h[0].t < m.T - keep) h.shift();
    if (m.stun) { m.stun.t += dt; if (m.stun.t >= m.stun.T) m.stun = null; }
    if (m.feint > 0) m.feint = Math.max(0, m.feint - dt);
  }
  /** Picks the next duel move: one at a time; melee first when in reach; ranged only beyond rangedOnlyBeyond or when
   *  no melee move is due (DUEL §3.8 scheduling). */
  function duelTick(b, world, dt) {
    const m = b.mem;
    if (!m.ready) return;
    const rate = starRate(b);
    const due = m.dueList || (m.dueList = []);
    const dueAt = m.dueAt || (m.dueAt = {});
    due.length = 0;
    for (let i = 0; i < m.list.length; i++) {
      const id = m.list[i];
      if (m.timers[id] == null) continue;
      m.timers[id] -= dt * rate;
      if (m.timers[id] > 0) continue;
      m.timers[id] = 0;
      if (dueAt[id] == null) dueAt[id] = m.T;
      due.push(id);
    }
    /* BOSSES2 PA, B7.8: road-only attacks wait until the flying Drakon lands, so she has to: the first move of every spell in the air is
     * her dive, and after two others the next one is the dive again. */
    const must = bAir(b) && m.timers.dive_strike != null && (!m.dived || N(m.airN, 0) >= 2);
    if (must && !m.active.length && !(m.duelGap > 0) && due.indexOf('dive_strike') < 0) { if (dueAt.dive_strike == null) dueAt.dive_strike = m.T; due.push('dive_strike'); }
    if (!due.length || m.active.length || m.duelGap > 0 || m.feint > 0) return;
    if (due.length > 1) due.sort((p, q) => dueAt[p] - dueAt[q] || m.list.indexOf(p) - m.list.indexOf(q));
    const r = runnerOf(world);
    const far = dist(r.x, r.y, b.x, b.y) - bRad(b) > N(DU('rangedOnlyBeyond', 230), 230);
    let meleeDue = false;
    for (let pass = -1; pass < 2; pass++) {
      for (let i = 0; i < due.length; i++) {
        const id = due[i], a = bAtk(b, id, b.phase), spec = specOf(b, id);
        if (!a || !spec) { m.timers[id] = 5; dueAt[id] = null; continue; }
        if (must && id !== 'dive_strike') continue;
        const ranged = duelRanged(a, spec);
        // a ranged move that has waited a whole extra cooldown goes first, so the interruptible casts still come up
        // (as tickTimers' longest-waiting rule keeps one attack from starving the others)
        const starved = ranged && m.T - N(dueAt[id], m.T) >= Math.max(1, N(a.cooldown, 5));
        if (pass === -1) {
          if (!starved) continue;
        } else if (pass === 0) {
          if (ranged) continue;
          meleeDue = true;
          if (!duelInReach(b, world, a)) continue;
        } else {
          // ranged moves close gaps (runner beyond rangedOnlyBeyond) or fill in when no melee move is due
          if (!ranged || !(far || !meleeDue)) continue;
        }
        if (tryStart(b, world, id)) {
          const P = phasesOf(b)[b.phase];
          if (id === 'dive_strike') { m.dived = true; m.airN = 0; } else if (bAir(b)) m.airN = N(m.airN, 0) + 1;
          m.timers[id] = Math.max(0.5, N(a.cooldown, 5) * N(b.cdMult, 1) * N(b.formCd, 1) * N(P && P.cdMult, 1));
          dueAt[id] = null; m.lastId = id;
          return;
        }
      }
    }
  }
  /** Idle in a duel: keep to the hold point (followSpeed), mirror the runner's lane late with a sway, and feint now and then. */
  function duelGround(b, world, dt) {
    const m = b.mem;
    const hx = bHoldX(b, world), fs = N(DU('followSpeed', 220), 220);
    b.x = approach(b.x, hx, (m.ret ? Math.max(420, fs) : fs) * dt);
    if (m.ret && Math.abs(b.x - hx) < 2) m.ret = false;
    const I = DU('bossIdle', EMPTY) || EMPTY;
    const sway = N(I.sway, 20) * Math.sin(m.T * TAU * N(I.swayHz, 0.7));
    const L = lanes(world);
    const ty = clamp(duelLaneY(b, world) + sway, L[0] - 10, L[2] + 10);
    b.y = approach(b.y, ty, N(DU('laneSpeed', 180), 180) * dt);
    turnTo(b, 1, dt);
    // a feint: a short half-crouch with no telegraph and no damage, never while a move is (nearly) due
    m.feintT = N(m.feintT, 5) - dt;
    if (m.feintT <= 0 && !b.scripted && !m.active.length && !m.trans) {
      const fe = Array.isArray(I.feintEvery) ? I.feintEvery : [4, 6];
      m.feintT = rnd(world, N(fe[0], 4), N(fe[1], 6));
      let soon = false;
      for (const id in m.timers) if (m.timers[id] != null && m.timers[id] < 0.6) soon = true;
      if (!soon) m.feint = N(I.feintSec, 0.3);
    }
  }
  /** The duel move record core, the sim and the art read (CONTRACT §8.4). */
  function mkDm(run, a) {
    return {
      id: run.id, state: 'windup', t: 0, T: 0.6, hit: 0,
      clashable: !!(a && a.clash), interruptible: !!(a && a.interruptible), armor: !!(a && a.armor), dodge: (a && a.dodge) || 'any', low: !!(a && a.low),
      ring: a && a.low && a.ring && !(N(a.ring.gaps, 2) > 0) ? { speed: N(a.ring.speed, 300), maxR: N(a.ring.maxR, 320) } : null,   // the closed ring that leaves a low circle
      chain: run.chain || null,
    };
  }
  /** State tracking for existing specs run in a duel (from their telegraph progress run.tel): windup → active → recover. */
  function duelTrack(b, run, dt) {
    const a = run.a || EMPTY;
    const dm = run.dm || (run.dm = mkDm(run, a));
    const tel = N(run.tel, 0);
    if (dm.state === 'windup') {
      if (tel > 0 && tel < 0.999) {
        run.dmSeen = true;
        dm.t = run.t;
        dm.T = tel > 0.05 ? Math.max(run.t, run.t / tel) : Math.max(minTele(), N(a.tele && a.tele.sec, 0.6));
        return;
      }
      if (!run.dmSeen && tel > 0) { run.dmSeen = true; return; }
      dm.state = 'active'; dm.t = 0; dm.T = Math.max(0.1, N(a.active, 0.3));
      return;
    }
    dm.t += dt;
    if (dm.state === 'active' && dm.t >= dm.T) {
      const melee = !!(run.spec && run.spec.exclusive);
      dm.state = 'recover'; dm.t = 0; dm.T = Math.max(0.1, N(a.recover, melee ? 0.8 : 0.4));
      if (melee && run.last !== false) b.opening = Math.max(N(b.opening, 0), dm.T);
    }
  }
  /** The current duel move of the boss (the newest run that has one). */
  function duelCurrent(b) {
    const m = b.mem;
    for (let i = m.active.length - 1; i >= 0; i--) { const q = m.active[i]; if (!q.done && q.dm) return q; }
    return null;
  }
  /** After the boss's update: the runner-gap clamp (DUEL §3.2) and b.duelMove / b.duelPose. */
  function duelPost(b, world) {
    const m = b.mem, r = runnerOf(world);
    if (!b.entering && !bAir(b) && !m.trans) b.x = Math.max(b.x, r.x + duelMinGap());
    b.feint01 = 0; b.steady = steadyNow(b);
    // WORLDS C.1: how far the boss has faded (helm_veil), and the index of the current hit or wave, both for the art
    b.veil01 = 0; b.hitI = 0;
    if (b.lowNow && !(m.active.length && m.T <= N(b.lowNow.until, 0))) b.lowNow = null;
    if (m.brk) { b.duelMove = null; b.duelPose = 'broken'; return; }
    if (m.stun) {
      const s = m.stun;
      b.duelMove = { id: s.id, state: 'recover', t: s.t, T: s.T, hit: 0, clashable: false, interruptible: false, armor: false, dodge: 'any', chain: null, stun: s.kind };
      b.duelPose = s.kind === 'clash' && s.t < 0.2 ? 'clash' : 'recover';
      return;
    }
    const run = duelCurrent(b);
    if (run) {
      const q = run.sub || run;
      b.duelMove = run.dm; b.duelPose = run.dm.state;
      b.hitI = run.dm.state === 'windup' ? N(q.i, 0) : N(run.dm.hit, 0);
      b.veil01 = clamp01(N(q.veil, 0));
      return;
    }
    b.duelMove = null;
    if (m.feint > 0) { const fs = N(DU('bossIdle.feintSec', 0.3), 0.3); b.feint01 = Math.sin(Math.PI * clamp01(1 - m.feint / fs)); b.duelPose = 'windup'; }
    else b.duelPose = 'idle';
  }

  /* ---- hooks: break, clash, interrupt (core calls them) */
  function duelOnBreak(b, world) {
    const m = b.mem;
    if (!m || !m.init || m.brk) return;
    m.brk = true;
    abortAll(b, world);
    m.ret = false; m.stun = null; m.feint = 0;
    b.opening = 0;
    // the Drakon in the air drops to the road first (a crash-lite, no damage), then kneels there
    m.brkDesc = bAir(b) ? { t: 0, T: 0.4, by0: N(m.bodyY, groundBodyY(b)), air0: N(m.air, 1) } : null;
  }
  /** While b.broken > 0: hold still (kneeling); when it reaches 0 the timers restart at firstAttackDelay. Returns true while broken. */
  function duelBroken(b, world, dt) {
    const m = b.mem;
    const brk = N(b.broken, 0) > 0;
    if (brk && !m.brk) duelOnBreak(b, world);
    if (!brk) {
      if (m.brk) duelBreakEnd(b, world);
      return false;
    }
    const d = m.brkDesc;
    if (d) {
      d.t += dt;
      const u = clamp01(d.t / d.T);
      m.air = d.air0 * (1 - u);
      m.bodyY = lerp(d.by0, groundBodyY(b), u * u);
      if (u >= 1) { m.brkDesc = null; m.air = 0; m.bodyY = groundBodyY(b); shake(world, 0.2); fx(world, 'dust', b.x, b.y, { life: 0.4, r: 60 }); }
    }
    b.attack = null;
    return true;
  }
  function duelBreakEnd(b, world) {
    const m = b.mem;
    m.brk = false; m.brkDesc = null;
    const P = phasesOf(b)[b.phase] || null;
    // still in an airborne phase: take off again (the existing take-off transition; its end restarts the timers)
    if (isDrakon(b) && P && P.airborne && N(m.air, 0) < 0.5) {
      const ts = specOf(b, 'take_off');
      if (ts) { startRun(b, world, 'take_off', bAtk(b, 'take_off', b.phase) || { id: 'take_off' }, ts); return; }
    }
    m.list = listAfterBreak(b, phaseList(b, b.phase));
    m.timers = {}; m.dueAt = {};
    const fa = tempo(b, 'restart', N(DU('break.restartDelay', N(DU('firstAttackDelay', 1.2), 1.2)), 1.2)), stg = N(BR('attackStagger', 1), 1);
    for (let i = 0; i < m.list.length; i++) {
      const id = m.list[i], a = bAtk(b, id, b.phase);
      if (!a || a.alwaysOn || a.reactive || a.transition || !(N(a.cooldown, 0) > 0)) continue;
      m.timers[id] = fa + stg * i;
    }
    m.ready = true;
  }
  /** Clash or interrupt: the move is cancelled and the boss recovers for `sec` with an opening (DUEL §3.5). */
  function duelStun(b, world, kind, sec, opening) {
    const m = b.mem;
    if (!m || !m.init || m.brk) return;
    const cur = duelCurrent(b);
    const id = cur ? cur.dm.id : (b.duelMove && b.duelMove.id) || null;
    if (cur && cur.id === questionOf(b)) asked(b);   // a clash or an interrupt is an answer too
    abortAll(b, world);
    m.ret = false; m.feint = 0;
    m.stun = { kind, t: 0, T: Math.max(0.05, sec), id };
    b.opening = Math.max(N(b.opening, 0), opening);
    b.invuln = false;
  }
  function duelForce(b, world, id) {
    if (!b.mem || !b.mem.init) bossInit(b, world);
    const m = b.mem;
    if (duelOn(world) !== !!m.duel) duelSwitch(b, world, duelOn(world));
    if (b.entering) { b.entering = false; setupPhase(b, world); }
    const a = bAtk(b, id, b.phase), spec = specOf(b, id);
    if (!a || !spec) return false;
    abortAll(b, world);
    m.ret = false; m.stun = null; m.feint = 0; m.duelGap = 0;
    startRun(b, world, id, a, spec);
    if (m.timers && m.timers[id] != null) m.timers[id] = Math.max(0.5, N(a.cooldown, 5));
    return true;
  }

  /* ---- the shapes: meleeSpec (every duel-only move but chains and the dive), chainSpec, the Drakon's dive */
  /** The shape params of hit i, aimed now (the runner's position is locked when the telegraph starts). */
  function duelAim(b, world, run) {
    const a = run.a, t = a.tele || EMPTY, r = runnerOf(world), sh = t.shape || 'circle';
    const fx0 = b.x - bRad(b);
    let q;
    if (sh === 'arc') {
      q = { x: fx0, y: b.y, r: N(t.r, 170), r0: N(t.r0, 30), spread: N(t.spread, 100) * DEG, angle: angTo(fx0, b.y, r.x, r.y) };
    } else if (sh === 'cone') {
      q = { x: fx0, y: b.y, len: N(t.r, N(t.len, 300)), r: N(t.r, N(t.len, 300)), r0: N(t.r0, 30), spread: N(t.spread, 40) * DEG, angle: angTo(fx0, b.y, r.x, r.y) };
    } else if (sh === 'stripe') {
      q = { x: fx0, y: clampRoadY(world, r.y, N(t.width, 60) / 2), len: N(t.len, 300), width: N(t.width, 60), dir: -1 };
    } else if (sh === 'line') {
      const o = riderXY(b), oy = clamp(o.y, skyTop(world), roadBot(world));
      q = { x: o.x, y: oy, angle: angTo(o.x, oy, r.x, r.y - 12), len: Math.max(400, N(t.len, 0) || dist(o.x, oy, r.x, r.y) + 120), width: N(t.width, 12) };
    } else {
      const at = t.at || 'runner';
      const cx = at === 'boss' ? b.x : at === 'front' ? fx0 : r.x;
      const cy = at === 'runner' ? r.y : b.y;
      q = { x: cx, y: clampRoadY(world, cy, 6), r: N(t.r, 100) };
    }
    if (sh === 'ring') q.r0 = N(t.r0, q.r - 20);
    q.shape = sh === 'line' ? 'line' : sh;
    return q;
  }
  /** The warning of hit i: one telegraph per hit, with the hit's own instance id (run.inst + ':' + i). */
  function duelTele(b, world, run, q, delay, i) {
    const tg = Object.assign({}, q, { delay: Math.max(minTele(), delay) });
    delete tg.shape;
    tg.shape = q.shape;
    const out = bTele(b, world, run, tg);
    if (out) out.instance = run.inst + ':' + N(i, 0);
    return out;
  }
  /** One damaging hit of a duel move through world.hitArea (core decides i-frames, perfect dodges and knock). */
  function duelHit(b, world, run, q, dmg, knock, extra) {
    const opts = Object.assign({
      instance: run.inst + ':' + run.i + (extra && extra.tickN != null ? ':t' + extra.tickN : ''), source: run.id, attack: run.id, duel: true, boss: b.id, low: !!run.a.low,
      knock: knock > 0 ? { x: -knock, y: 0 } : undefined,
    }, extra || EMPTY);
    delete opts.tickN;
    const p = Object.assign({}, q, { owner: b, attack: run.id, source: run.id, instance: opts.instance, low: !!run.a.low });
    delete p.shape;
    const r = runnerOf(world), inv0 = N(r.invuln, 0);
    let res = false;
    if (world && typeof world.hitArea === 'function') { try { res = !!world.hitArea(q.shape, p, dmg, opts); } catch (err) { res = false; } }
    else res = landed(strike(world, q.shape, p, dmg, run.id, opts));
    return res && !(inv0 > 0);
  }
  /* ANIM P2, H1, H2, drawing only: what kind of mark a duel blow leaves (art_fx FX.blow, FX.venom_wave). 'none': the boss's own picture shows it already (the burning cone,
   * Ares's strokes). The other gods' blows keep their own effects; an unknown blow of a rival is a blade. */
  const BLOW = {
    claw_rake: 'claw', paw_swipe: 'claw', low_swipe: 'claw', labrys_chop: 'blade', axe_sweep: 'blade', wand_strike: 'blade', jar_swing: 'blade', string_slash: 'blade', horn_hook: 'blade', robe_lash: 'cloth', thread_whip: 'thread', thread_trip: 'thread',
    spear_jab: 'thrust', tusk_gore: 'thrust', centaur_lunge: 'thrust', bull_rush: 'thrust', pelta_bash: 'thrust', hoof_flurry: 'stomp', rear_stomp: 'stomp', hoof_quake: 'stomp', head_slam: 'stomp', lid_slam: 'stomp', rear_kick: 'stomp', dive_strike: 'stomp',
    bristle_spin: 'spin', queen_whirl: 'spin', low_shaft: 'spin', low_chord: 'sound', swine_ripple: 'sound', ills_burst: 'sound', poison_ring: 'wave', venom_ring: 'wave', scorch: 'none', spear_reap: 'none', war_shout: 'none', war_stomp: 'none',
  };
  function blowFx(b, world, run, q) {
    const a = run.a, F = BLOW[run.id] || (/^(ares|hades|poseidon|zeus)$/.test(b.id) ? '' : 'blade'); if (F === 'none') return;
    if (!F) { fx(world, run.id, q.x, q.y, { life: 0.35, r: N(q.r, N(q.width, 60)), angle: q.angle, hostile: true }); return; }
    fx(world, F === 'wave' ? 'venom_wave' : 'blow', q.x, q.y, { life: F === 'wave' ? 0.55 : N(a.tick, 0) > 0 ? Math.max(0.35, run.act) : F === 'thrust' ? 0.55 : 0.35, r: N(q.r, N(q.width, 60)), angle: q.angle, hostile: true, ground: true, blow: F, move: run.id, shape: q.shape, spread: q.spread, len: q.len, r0: q.r0, width: q.width, dir: q.dir, low: !!a.low, n: run.i, pal: b.id });
  }
  function duelImpact(b, world, run) {
    const a = run.a, q = run.q;
    const last = run.i >= run.hits - 1;
    const knock = last && a.lastKnock != null ? N(a.lastKnock, 0) : N(a.knock, 0);
    const dmg = N(a.damage, 10) * bDm(b, world);
    run.dm.hit = run.i;
    impactMark(b, a.low);
    if (q.shape === 'line') {
      // quick_shot: one arrow along the locked line (a hostile shot at its own speed and radius)
      const sp = N(a.speed, 900);
      bShot(b, world, run, { kind: run.id, x: q.x, y: q.y, vx: Math.cos(q.angle) * sp, vy: Math.sin(q.angle) * sp, radius: N(a.r, 6), damage: dmg, life: 2, projectile: true, instance: run.inst + ':' + run.i });
      return;
    }
    const tick = N(a.tick, 0);
    if (tick > 0) { run.tickN = 0; duelTickHit(b, world, run); }
    else {
      const extra = {};
      if (a.vuln) extra.status = { vuln: { bonus: Math.max(0, N(a.vuln.mult, 1.15) - 1), sec: N(a.vuln.sec, 2), kind: run.id } };
      run.lowDone = duelHit(b, world, run, q, dmg, knock, extra);
      // PLAYTEST2 I13.4: a low wave stays live for its whole `active` time (MELEE_SPEC goes on hitting until it lands)
      if (a.low) { run.lowArgs = [dmg, knock, extra]; b.lowNow = Object.assign({ until: b.mem.T + N(run.act, 0.12) }, q); }
    }
    blowFx(b, world, run, q);   // ANIM P2, H1, H2
    if (N(a.knock, 0) >= 150 || a.armor) shake(world, 0.2);
    if (a.ring) {
      const R = a.ring, n = Math.max(0, Math.round(N(R.gaps, 2))), gw = N(R.gapDeg, 40) * DEG, r = runnerOf(world);
      // gaps 0 = a closed ring: jump it
      const g0 = n > 0 ? angTo(q.x, q.y, r.x, r.y) + (rng(world) < 0.5 ? -1 : 1) * rnd(world, gw * 0.6, Math.PI / n) : 0;
      const gaps = [];
      for (let i = 0; i < n; i++) { const c = g0 + i * TAU / n; gaps.push([c - gw / 2, c + gw / 2]); }
      const rg = { x: q.x, y: q.y, r: a.low ? N(q.r, 100) : 8, speed: N(R.speed, 300), maxR: N(R.maxR, 320), gaps, damage: N(R.damage, 10) * bDm(b, world), kind: run.id + '_ring', low: R.low !== false };
      // after a hit that is dodged to the side the ring leaves later and from the middle, so the jump is ready again (0.7 s rule)
      if (a.low) bRing(b, world, run, rg); else {
        run.ringLate = { at: run.t + 0.7, rg };
        bTele(b, world, run, { shape: 'circle', x: q.x, y: q.y, r: 70, delay: 0.7, low: true, ringWarn: true });   // blue: the ground is about to shake
      }
    }
    if (a.wisps) {
      const Wp = a.wisps;
      homingVolley(b, world, run, { glowSec: 0.6, speed: N(Wp.speed, 260), turn: 2, damage: N(Wp.damage, 8), hp: 8, r: 6, life: 4 }, Math.max(1, Math.round(N(Wp.count, 2))), riderXY(b));
    }
  }
  /** A ticking move's damage (queen_whirl, scorch): `damage` per tick, plus a burn on the first tick that lands. */
  function duelTickHit(b, world, run) {
    const a = run.a, q = run.q;
    const extra = { tickN: run.tickN };
    if (a.burn) extra.status = { burn: { sec: N(a.burn.sec, 2) } };
    const landedHit = duelHit(b, world, run, q, N(a.damage, 3) * bDm(b, world), N(a.knock, 0), extra);
    if (landedHit && a.burn && !run.burned) {
      run.burned = true;
      addDot(world, run.id, N(a.burn.dps, 6) * bDm(b, world), N(a.burn.sec, 2), run.inst + ':burn', 'burn');
    }
    run.tickN++;
  }
  const MELEE_SPEC = {
    exclusive: true, moves: true, isDuel: true,
    start(b, run, world) {
      const a = run.a, r = runnerOf(world);
      run.hits = Math.max(1, Math.round(N(a.hits, 1)));
      run.i = 0;
      run.sec1 = spaced(b, a, Math.max(minTele(), N(a.tele && a.tele.sec, 0.8)));
      run.follow = Math.max(N(DU('followTeleMin', 0.6), 0.6), minTele(), N(a.followTele, 0.6));
      run.act = Math.max(0.05, N(a.active, 0.15));
      run.rec = Math.max(0, N(a.recover, 0.8)) * (a.ring ? 1 : tempo(b, 'recoverMult', 1));   // a ring needs its time to pass
      if (run.last === false) run.rec = Math.min(run.rec, tempo(b, 'linkRecover', 0.35));
      run.lungeMax = Math.max(0, (b.x - r.x) - duelMinGap() - 10);
      run.dm = mkDm(run, a);
      run.q = duelAim(b, world, run);
      run.tg = duelTele(b, world, run, run.q, run.sec1, 0);
      run.ph = 'windup'; run.p0 = 0; run.pT = run.sec1; run.teleAt = 0;
      run.dm.T = run.sec1;
    },
    update(b, run, dt, world) {
      const a = run.a, dm = run.dm, r = runnerOf(world);
      const pt = run.t - run.p0;
      if (run.ph === 'windup') {
        dm.state = 'windup'; dm.t = run.t - run.teleAt; dm.T = run.i === 0 ? run.sec1 : run.follow;
        run.tel = clamp01(dm.t / dm.T) || 0.01; run.at = 0;
        if (run.q.shape === 'stripe') {
          // the mount lines up on the stripe while it winds up
          const left = Math.max(0.05, dm.T - dm.t - 0.1);
          b.y = approach(b.y, run.q.y, Math.max(60, Math.abs(run.q.y - b.y) / left) * dt);
        }
        if (dm.t < dm.T) return false;
        // impact: the hit lands at the start of active; the next hit's telegraph starts now (re-aimed)
        run.ph = 'active'; run.p0 = run.t; run.lx0 = b.x; run.tel = 0;
        duelImpact(b, world, run);
        if (run.i < run.hits - 1) {
          run.i++;
          run.q2 = duelAim(b, world, run);
          duelTele(b, world, run, run.q2, run.follow, run.i);
          run.teleAt = run.t;
        }
        dm.state = 'active'; dm.t = 0; dm.T = run.act;
        return false;
      }
      if (run.ph === 'active') {
        dm.t = pt; dm.T = run.act;
        run.at = 0.5 * clamp01(pt / run.act);
        const lunge = Math.min(N(a.lunge, 0), run.lungeMax);
        if (lunge > 0) b.x = Math.max(r.x + duelMinGap(), run.lx0 - lunge * smooth(pt / run.act));
        const tick = N(a.tick, 0);
        if (a.low && run.lowArgs && !run.lowDone && pt <= run.act + 1e-6) run.lowDone = duelHit(b, world, run, run.q, run.lowArgs[0], run.lowArgs[1], run.lowArgs[2]);
        if (tick > 0) {
          if (run.q.shape === 'cone' && N(a.tele && a.tele.sweep, 0) > 0) {
            const want = angTo(run.q.x, run.q.y, r.x, r.y), sw = N(a.tele.sweep, 30) * DEG * dt;
            run.q.angle += clamp(angNorm(want - run.q.angle), -sw, sw);
          }
          while (run.tickN * tick <= pt + 1e-6 && run.tickN * tick < run.act - 1e-6) duelTickHit(b, world, run);
          if (!run.vis) run.vis = bInfo(b, world, run, Object.assign({}, run.q, { shape: run.q.shape, delay: 0.01, life: Math.max(0.05, run.act - pt), update: (tg) => { tg.angle = run.q.angle; } }));
        }
        if (pt < run.act) return false;
        if (run.vis) { cancelTg(run.vis); run.vis = null; }
        if (run.q2) {
          // the follow-up's windup (its telegraph has been up since the impact)
          run.q = run.q2; run.q2 = null; run.ph = 'windup'; run.p0 = run.t; run.lungeMax = Math.max(0, (b.x - r.x) - duelMinGap() - 10);
          return false;
        }
        run.ph = 'recover'; run.p0 = run.t;
        dm.state = 'recover'; dm.t = 0; dm.T = run.rec;
        if (run.last !== false && run.rec > 0) b.opening = Math.max(N(b.opening, 0), run.rec);
        return run.rec <= 0;
      }
      // recover: slumped; steps back to the hold point at followSpeed
      dm.t = pt; dm.T = run.rec;
      run.at = 0.5 + 0.5 * clamp01(pt / Math.max(0.01, run.rec));
      b.x = approach(b.x, bHoldX(b, world), N(DU('followSpeed', 220), 220) * dt);
      return pt >= run.rec;
    },
    abort(b, run) { if (run.vis) cancelTg(run.vis); },
  };
  /** A signature chain: named moves back to back, each with its own telegraph and timing; links before the last keep a
   *  short recovery (≤ 0.35 s) and give no opening, so the chain reads as one combo. 'id(n)' overrides hits. */
  const CHAIN_SPEC = {
    exclusive: true, moves: true, isDuel: true,
    start(b, run, world) {
      const L = Array.isArray(run.a.chain) ? run.a.chain : [];
      const f = D() && D().chainLink;
      run.links = [];
      for (let i = 0; i < L.length; i++) {
        let c = null;
        try { c = typeof f === 'function' ? f(L[i]) : null; } catch (err) { c = null; }
        if (!c) { const mm = /^([a-z0-9_]+)(?:\((\d+)\))?$/.exec(String(L[i])); c = mm ? { id: mm[1], hits: mm[2] ? +mm[2] : null } : null; }
        if (c) run.links.push(c);
      }
      run.k = -1; run.sub = null;
      run.dm = mkDm(run, run.a);
      chainNext(b, run, world);
    },
    update(b, run, dt, world) {
      const sub = run.sub;
      if (!sub) return true;
      if (sub.fresh) sub.fresh = false; else sub.t += dt;
      let fin = false;
      try { fin = !!sub.spec.update(b, sub, dt, world); } catch (err) { fin = true; if (G.debugFoes) throw err; }
      if (!sub.spec.isDuel && !fin) duelTrack(b, sub, dt);
      if (sub.dm) { run.dm = sub.dm; sub.dm.chain = run.id; }
      run.tel = sub.tel; run.at = sub.at;
      if (!fin) return false;
      sub.done = true;
      if (sub.spec.finish) sub.spec.finish(b, sub, world);
      return !chainNext(b, run, world);
    },
    abort(b, run, world) { b.linkN = null; const s = run.sub; if (s && !s.done && s.spec.abort) s.spec.abort(b, s, world); },
  };
  /** An own move that plays another move of the same boss as a part of itself (Charon's oar). mods: numbers for this once. */
  function linkStart(b, run, world, id, mods, last) {
    const a = bAtk(b, id, b.phase), spec = specOf(b, id);
    if (!a || !spec || spec === CHAIN_SPEC) return false;
    Object.assign(a, mods);
    run.linkK = N(run.linkK, -1) + 1; run.showSub = true;
    const sub = { id, a, spec, t: 0, tel: 0.01, at: 0, done: false, own: run.own, shots: run.shots, b, fresh: true,
      inst: run.inst + ':L' + run.linkK, mount: true, state: 'start', chain: run.id, last: last !== false };
    run.sub = sub;
    if (!spec.silent) sfx(world, atkSound(id, a));
    spec.start(b, sub, world);
    if (sub.dm) { sub.dm.chain = run.id; run.dm = sub.dm; }
    return true;
  }
  /** One frame of that part; true when it is over. */
  function linkStep(b, run, dt, world) {
    const sub = run.sub;
    if (!sub) return true;
    if (sub.fresh) sub.fresh = false; else sub.t += dt;
    const fin = !!sub.spec.update(b, sub, dt, world);
    if (sub.dm) { run.dm = sub.dm; sub.dm.chain = run.id; }
    run.tel = sub.tel; run.at = sub.at;
    if (!fin) return false;
    sub.done = true;
    if (sub.spec.finish) sub.spec.finish(b, sub, world);
    run.sub = null;
    return true;
  }
  function chainNext(b, run, world) {
    while (++run.k < run.links.length) {
      const L = run.links[run.k];
      const a = bAtk(b, L.id, b.phase), spec = specOf(b, L.id);
      if (!a || !spec || spec === CHAIN_SPEC) continue;
      if (L.hits != null) a.hits = L.hits;
      const sub = {
        id: L.id, a, spec, t: 0, tel: 0.01, at: 0, done: false, own: run.own, shots: run.shots, b, fresh: true,
        inst: run.inst + ':' + run.k, mount: true, state: 'start', chain: run.id, last: run.k === run.links.length - 1,
      };
      run.sub = sub; b.linkN = run.k;
      if (!spec.silent) sfx(world, atkSound(L.id, a));
      spec.start(b, sub, world);
      if (sub.dm) sub.dm.chain = run.id;
      return true;
    }
    run.sub = null; b.linkN = null;
    return false;
  }
  /* ---- WORLDS C.1: whole lanes, and the helm of darkness */
  /** Whole lanes (Soul Tide, Breaker, Storm Lanes, Ground Current). Wave i lands as its warning ends: `strike` hits each marked lane
   *  at once, else something rolls down it from the boss and reaches the runner at that moment. Each later wave is warned when
   *  the one before it lands. lanes 1 marks the runner's lane, 2 leaves one safe (green chevron), 3 is low: jump it. */
  const LANES_SPEC = {
    exclusive: true, moves: true, isDuel: true,
    start(b, run, world) {
      const a = run.a;
      run.n = clamp(Math.round(N(a.lanes, 2)), 1, 3);
      run.hits = Math.max(1, Math.round(N(a.waves, 1)));
      run.i = 0;
      run.w = N(a.width, 66);
      run.sec1 = spaced(b, a, Math.max(minTele(), N(a.tele && a.tele.sec, 0.9)));
      run.gap = Math.max(N(a.gap, 0.8), a.low ? 1.1 : 0.7, minTele());
      run.act = Math.max(0.05, N(a.active, 0.15));
      run.rec = Math.max(0, N(a.recover, 0.9)) * tempo(b, 'recoverMult', 1);
      if (run.last === false) run.rec = Math.min(run.rec, tempo(b, 'linkRecover', 0.35));
      run.safe = null; run.waves = [];
      run.dm = mkDm(run, a);
      run.dm.T = run.sec1;
      run.ph = 'windup'; run.teleAt = 0; run.p0 = 0;
      run.cur = laneWarn(b, world, run, run.sec1);
    },
    update(b, run, dt, world) {
      const a = run.a, dm = run.dm;
      b.x = approach(b.x, bHoldX(b, world), N(DU('followSpeed', 220), 220) * dt);
      for (let i = 0; i < run.waves.length; i++) laneRoll(b, world, run, run.waves[i]);
      if (run.ph === 'windup') {
        const c = run.cur;
        dm.state = 'windup'; dm.t = run.t - run.teleAt; dm.T = c.T;
        run.tel = clamp01(dm.t / dm.T) || 0.01; run.at = 0;
        if (!a.strike && !c.shots) laneLaunch(b, world, run, c);
        if (dm.t < dm.T) return false;
        // the wave lands; the next one's warning starts now
        dm.hit = run.i;
        impactMark(b, a.low);
        run.waves.push(c);
        c.until = run.t + (a.strike ? run.act : 0.6);
        c.rects = c.lanes.map((k) => ({ shape: 'rect', x0: -40, x1: c.x0, y0: lanes(world)[k] - run.w / 2, y1: lanes(world)[k] + run.w / 2 }));
        if (a.strike) for (let i = 0; i < c.lanes.length; i++) laneShow(b, world, run, c, i, { x: c.x0 / 2, len: c.x0, vx: 0, life: 0.3, strike: true });
        if (a.low) b.lowNow = { shape: 'rect', x0: -40, x1: c.x0, y0: roadTop(world) - 20, y1: roadBot(world) + 20, until: b.mem.T + run.act };
        laneRoll(b, world, run, c);
        run.ph = 'active'; run.p0 = run.t; run.tel = 0;
        dm.state = 'active'; dm.t = 0; dm.T = run.act;
        if (run.i < run.hits - 1) { run.i++; run.teleAt = run.t; run.cur = laneWarn(b, world, run, run.gap); }
        else run.cur = null;
        return false;
      }
      const pt = run.t - run.p0;
      if (run.ph === 'active') {
        dm.t = pt; run.at = 0.5 * clamp01(pt / run.act);
        if (pt < run.act) return false;
        if (run.cur) { run.ph = 'windup'; return false; }
        if (run.waves.some((c) => !c.over)) return false;   // the last wave is still on its way past
        run.ph = 'recover'; run.p0 = run.t;
        dm.state = 'recover'; dm.t = 0; dm.T = run.rec;
        if (run.last !== false && run.rec > 0) b.opening = Math.max(N(b.opening, 0), run.rec);
        return run.rec <= 0;
      }
      dm.t = pt; dm.T = run.rec;
      run.at = 0.5 + 0.5 * clamp01(pt / Math.max(0.01, run.rec));
      return pt >= run.rec;
    },
  };
  /** Picks wave run.i's lanes and warns them for T seconds. Two safe lanes in a row lie at most one lane apart. */
  function laneWarn(b, world, run, T) {
    const L = lanes(world), a = run.a, r = runnerOf(world);
    const c = { i: run.i, T, t0: run.t, lanes: [0, 1, 2], x0: frontX(b), hit: false, over: false };
    if (run.n === 1) {
      let k = 0;
      for (let i = 1; i < 3; i++) if (Math.abs(L[i] - r.y) < Math.abs(L[k] - r.y)) k = i;
      c.lanes = [k];
    } else if (run.n === 2) {
      const near = run.safe == null ? [0, 1, 2] : [0, 1, 2].filter((k) => Math.abs(k - run.safe) <= 1);
      run.safe = run.pick ? run.pick() : near[Math.min(near.length - 1, Math.floor(rng(world) * near.length))];
      c.safe = run.safe;
      c.lanes = c.lanes.filter((k) => k !== run.safe);
    }
    const len = c.x0 + 20, inst = run.inst + ':' + run.i;
    let mark = null;
    for (let i = 0; i < c.lanes.length; i++) {
      const tg = bTele(b, world, run, { shape: 'lane', lane: c.lanes[i], x: c.x0, y: L[c.lanes[i]], width: run.w, len, dir: -1, delay: T, laneWave: run.i, wholeRoad: run.n === 3, mark });
      if (tg) { tg.instance = inst; if (!mark) mark = tg; }
    }
    if (c.safe != null) {
      const tg = bInfo(b, world, run, { shape: 'lane', lane: c.safe, safe: true, low: false, goal: true, x: c.x0, y: L[c.safe], width: run.w, len, dir: -1, delay: T, life: 0.1, laneWave: run.i, mark });
      if (tg) tg.instance = inst;
    }
    return c;
  }
  /** What the player sees in lane i of a wave: a shot without a hit of its own (art: drawLaneWave by its kind). */
  function laneShow(b, world, run, c, i, o) {
    const p = Object.assign({ kind: run.id, y: lanes(world)[c.lanes[i]], vy: 0, radius: run.w / 2, damage: 0, noHit: true, noPuff: true, attached: true, persist: true, fixedAngle: true, angle: Math.PI,
      laneWave: c.i, lane: c.lanes[i], width: run.w, low: !!run.a.low, instance: run.inst + ':' + c.i }, o);
    return bShot(b, world, run, p);
  }
  /** Sends the wave off so that its front edge meets the runner just as the warning ends. */
  function laneLaunch(b, world, run, c) {
    const r = runnerOf(world), left = c.T - (run.t - c.t0), way = Math.max(0, c.x0 - run.w / 2 - r.x - 10), sp = Math.max(60, N(run.a.speed, 520));
    if (left > Math.min(way / sp, 0.65 * c.T)) return;   // a runner far back: later, and faster
    const v = left > 0.02 ? Math.max(sp, way / left) : sp;
    c.shots = c.lanes.map((k, i) => laneShow(b, world, run, c, i, { x: c.x0, vx: -v, life: 4 }));
  }
  /** The hits of a wave that has landed: once per wave, until it has passed the runner. */
  function laneRoll(b, world, run, c) {
    if (c.over || run.b.mem.brk) return;
    const a = run.a, r = runnerOf(world);
    const sh = !a.strike && c.shots && c.shots[0];
    if (!a.strike && (!sh || sh.dead || sh.x < r.x - run.w / 2 - 14) || run.t > c.until + 1e-6) { c.over = true; return; }
    if (c.hit) return;
    const i0 = run.dm.hit;
    for (let i = 0; i < c.rects.length && !c.hit; i++) {
      const q = c.rects[i];
      if (sh) { q.x0 = sh.x - run.w / 2; q.x1 = sh.x + run.w / 2; }
      const keep = run.i; run.i = c.i;   // duelHit names the hit after run.i
      c.hit = duelHit(b, world, run, q, N(a.damage, 14) * bDm(b, world), N(a.knock, 0));
      run.i = keep;
    }
    run.dm.hit = i0;
  }
  /** Helm of Darkness: the boss fades in 0.3 s, steps into another lane unseen and is whole again `active` s before the next link's
   *  warning. No damage; he can be hit all the while and his shadow stays on the road. */
  const VEIL_SPEC = {
    exclusive: true, moves: true, isDuel: true, noBeep: true,
    start(b, run, world) {
      const a = run.a, L = lanes(world);
      run.sec = Math.max(0.6, N(a.tele && a.tele.sec, 0.7));
      run.act = Math.max(0.3, N(a.active, 0.3));
      run.fade = 0.3; run.i = 0; run.veil = 0;
      run.dm = mkDm(run, a); run.dm.T = run.sec;
      const to = L.filter((y) => Math.abs(y - b.y) >= 50);   // a lane he is clearly not in now
      run.y0 = b.y; run.y1 = to[Math.min(to.length - 1, Math.floor(rng(world) * to.length))];
      fx(world, run.id, b.x, b.y, { life: run.sec, r: 90, h: 120, hostile: true });
    },
    update(b, run, dt, world) {
      const t = run.t, dm = run.dm, F = run.fade;
      run.veil = t < F ? smooth(t / F) : t < run.sec - F ? 1 : 1 - smooth((t - run.sec + F) / F);
      b.x = approach(b.x, bHoldX(b, world), N(DU('followSpeed', 220), 220) * dt);
      b.y = lerp(run.y0, run.y1, smooth((t - 0.6 * F) / Math.max(0.1, run.sec - 1.2 * F)));
      if (t < run.sec) { dm.state = 'windup'; dm.t = t; dm.T = run.sec; run.tel = clamp01(t / run.sec) || 0.01; run.at = 0; return false; }
      run.veil = 0; run.tel = 0;
      dm.state = 'recover'; dm.t = t - run.sec; dm.T = run.act; run.at = clamp01(dm.t / run.act);
      return dm.t >= run.act;
    },
    abort(b, run) { run.veil = 0; b.veil01 = 0; },
    finish(b, run) { run.veil = 0; },
  };
  /** Medea's Dive (DUEL §3.8): telegraph at the runner, the descent (active) lands the hit, then grounded `recover` s
   *  (b.grounded, the head circle, an opening), then a 1.0 s take-off (invulnerable) back to the air. */
  const DIVE_SPEC = {
    exclusive: true, moves: true, isDuel: true,
    start(b, run, world) {
      const a = run.a, r = runnerOf(world), m = b.mem;
      run.i = 0; run.hits = 1;
      run.sec1 = Math.max(minTele(), N(a.tele && a.tele.sec, 1.0));
      run.act = Math.max(0.1, N(a.active, 0.25));
      run.rec = Math.max(0.2, N(a.recover, 1.6));
      run.q = { shape: 'circle', x: r.x, y: clampRoadY(world, r.y, 6), r: N(a.tele && a.tele.r, 120) };
      // the descent is part of the warning: the circle is up for the windup and the dive, and the hit lands as she touches down
      duelTele(b, world, run, run.q, run.sec1 + run.act, 0);
      run.dm = mkDm(run, a); run.dm.T = run.sec1;
      run.ph = 'windup'; run.p0 = 0;
      run.air0 = N(m.air, 1); run.by0 = N(m.bodyY, groundBodyY(b));
    },
    update(b, run, dt, world) {
      const a = run.a, dm = run.dm, m = b.mem, r = runnerOf(world);
      const pt = run.t - run.p0;
      if (run.ph === 'windup') {
        dm.state = 'windup'; dm.t = pt; dm.T = run.sec1;
        run.tel = clamp01(pt / run.sec1) || 0.01; run.at = 0;
        // hangs, rising a little, over the hover point
        b.x = approach(b.x, airIdleX(b, world), N(DU('followSpeed', 220), 220) * 0.5 * dt);
        m.bodyY = approach(N(m.bodyY, run.by0), run.by0 - 20, 40 * dt);
        turnTo(b, -1, dt);
        if (pt < run.sec1) return false;
        run.ph = 'active'; run.p0 = run.t; run.tel = 0;
        run.dx0 = b.x; run.dy0 = b.y; run.dby = N(m.bodyY, run.by0);
        run.tx = Math.max(run.q.x + duelMinGap() + 10, r.x + duelMinGap());
        dm.state = 'active'; dm.t = 0; dm.T = run.act;
        return false;
      }
      if (run.ph === 'active') {
        const u = clamp01(pt / run.act);
        dm.t = pt;
        b.x = lerp(run.dx0, Math.max(run.tx, r.x + duelMinGap()), smooth(u));
        b.y = lerp(run.dy0, run.q.y, smooth(u));
        m.air = run.air0 * (1 - u);
        m.bodyY = lerp(run.dby, groundBodyY(b), u * u);
        run.at = 0.4 * u;
        if (u < 1) return false;
        m.air = 0; m.bodyY = groundBodyY(b);
        duelImpact(b, world, run);
        shake(world, 0.4);
        run.ph = 'grounded'; run.p0 = run.t;
        b.grounded = run.rec;
        b.opening = Math.max(N(b.opening, 0), run.rec);
        dm.state = 'recover'; dm.t = 0; dm.T = run.rec + 1.0;
        m.driftY = b.y;
        return false;
      }
      if (run.ringLate && run.t >= run.ringLate.at) {
        // PLAYTEST2 I13.4: the landing's low ring, no gaps
        bRing(b, world, run, run.ringLate.rg); impactMark(b, true);
        run.ringLate = null;
      }
      if (run.ph === 'grounded') {
        dm.t = pt;
        m.air = 0; m.bodyY = groundBodyY(b);
        run.at = 0.4 + 0.2 * clamp01(pt / run.rec);
        turnTo(b, 1, dt);
        if (pt < run.rec) return false;
        run.ph = 'rise'; run.p0 = run.t; run.rx0 = b.x;
        b.invuln = true;
        fx(world, 'take_off', b.x, b.y, { life: 1.0, r: 160 });
        sfx(world, 'atk_take_off');
        return false;
      }
      // take off again (1.0 s, invulnerable)
      const u = clamp01(pt / 1.0), A = drkAir(b);
      dm.t = run.rec + pt;
      m.air = smooth(u);
      b.x = lerp(run.rx0, airIdleX(b, world), smooth(u));
      m.bodyY = lerp(groundBodyY(b), (N(A.yMin, 110) + N(A.yMax, 170)) / 2, smooth(u));
      run.at = 0.6 + 0.4 * u;
      if (u >= 1) { b.invuln = false; m.air = 1; return true; }
      return false;
    },
    abort(b) { b.invuln = false; },
    finish(b) { b.invuln = false; },
  };

  /** PLAYTEST3 C3.4: a phase that opens with a show (`entry: {id, sec, sound}` in its data row): the boss holds and does no damage;
   *  its rows for the art are b.attack = entry.id and b.entryT 0..1. */
  const ENTRY_SPEC = {
    transition: true, moves: true, exclusive: true, isDuel: true, noBeep: true,
    start(b, run, world) {
      run.sec = Math.max(0.1, N(run.a.sec, 0.9));
      b.entryT = 0;
      shake(world, 0.25);
      fx(world, run.id, b.x, b.y, { life: run.sec, r: 160, h: 200, hostile: true });
    },
    update(b, run) {
      const u = clamp01(run.t / run.sec);
      b.entryT = u; run.tel = 0; run.at = u;
      return u >= 1;
    },
    abort(b) { b.entryT = 0; },
    finish(b) { b.entryT = 0; },
  };

  /* ================================================================== generic boss attack shapes */
  /** Charges (Trample, Boar Rush, Warhorse Charge, Horn Charge, Double Charge): stripe, wheel, strike leftward, return (§7.1). */
  function chargeSpec(opt) {
    opt = opt || EMPTY;
    return {
      exclusive: true, moves: true,
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.w = N(a.tele && a.tele.width, 50);
        run.ts = tsec(a, 1);
        run.y1 = clampRoadY(world, r.y, run.w / 2);
        run.yFrom = b.y;
        run.state = 'tele';
        run.tg1 = bTele(b, world, run, { shape: 'stripe', x: 0, y: run.y1, width: run.w, dir: -1, delay: run.ts });
        run.stripes = Math.max(1, N(a.stripes, opt.stripes || 1));
        run.gap = N(a.gap, 0.4);
        run.hit1 = false; run.hit2 = false;
        run.speed = N(a.speed, 650);
        run.dmg = N(a.damage, 20) * bDm(b, world);
        run.knock = N(a.knock, 0);
      },
      update(b, run, dt, world) {
        const w = VW(world), half = bHalf(b), a = run.a;
        if (run.stripes > 1 && !run.tg2 && run.t >= run.gap) {
          const r = runnerOf(world);
          run.y2 = clampRoadY(world, r.y, run.w / 2);
          run.tg2 = bTele(b, world, run, { shape: 'stripe', x: 0, y: run.y2, width: run.w, dir: 1, delay: run.ts });
          run.tg2.onFire = () => { if (!run.done) run.warn2 = bInfo(b, world, run, { shape: 'stripe', x: 0, y: run.y2, width: run.w, dir: 1, delay: 0.01, life: 30 }); };
        }
        if (run.state === 'tele') {
          const left = run.ts - run.t;
          run.tel = clamp01(run.t / run.ts) || 0.01;
          // the mount lines up on the stripe, then wheels round in the last 0.2 s
          const need = Math.abs(run.y1 - b.y);
          b.y = approach(b.y, run.y1, Math.max(60, need / Math.max(0.05, left - 0.25)) * dt);
          if (left <= N(BR('wheelSec', 0.2), 0.2)) turnTo(b, -1, dt);
          if (run.t >= run.ts) {
            run.state = 'charge'; run.tel = 0; b.facing = -1; b.y = run.y1;
            run.cx0 = b.x; fx(world, run.id, b.x, b.y, { life: 0.5, dir: -1 });
          }
          return false;
        }
        if (run.state === 'charge') {
          const px = b.x;
          b.x -= run.speed * dt;
          run.at = 0.5 * clamp01((run.cx0 - b.x) / Math.max(1, run.cx0 + half + 60));
          if (!run.hit1) {
            const res = strike(world, 'rect', { x0: b.x - half, x1: px + half, y0: run.y1 - run.w / 2, y1: run.y1 + run.w / 2 }, run.dmg, run.id,
              { contact: true, instance: run.inst, knock: run.knock > 0 ? { x: -run.knock, y: 0 } : undefined });
            if (landed(res)) run.hit1 = true;
          }
          if (b.x < -half - 60) {
            if (run.stripes > 1) {
              run.state = 'turn2'; run.st = 0; b.y = run.y2 != null ? run.y2 : b.y;
            } else {
              run.state = 'return'; run.st = 0; run.rx0 = b.x; run.ry0 = b.y;
              const r = runnerOf(world), mid = (roadTop(world) + roadBot(world)) / 2;
              run.edgeY = r.y < mid ? roadBot(world) - 18 : roadTop(world) + 28;
            }
          }
          return false;
        }
        if (run.state === 'turn2') {
          // off-screen left: wheel round onto the second stripe, then charge back right along it
          run.st += dt;
          turnTo(b, 1, dt);
          if (run.y2 != null) b.y = run.y2;
          const ready = run.st >= N(BR('wheelSec', 0.2), 0.2) && (!run.tg2 || !tgLive(run.tg2));
          if (ready) { run.state = 'charge2'; b.facing = 1; run.cx0 = b.x; fx(world, run.id, b.x, b.y, { life: 0.5, dir: 1 }); }
          return false;
        }
        if (run.state === 'charge2') {
          const px = b.x, hx = bHoldX(b, world);
          b.x = Math.min(hx, b.x + run.speed * dt);
          run.at = 0.5 + 0.5 * clamp01((b.x - run.cx0) / Math.max(1, hx - run.cx0));
          if (!run.hit2) {
            const res = strike(world, 'rect', { x0: px - half, x1: b.x + half, y0: run.y2 - run.w / 2, y1: run.y2 + run.w / 2 }, run.dmg, run.id,
              { contact: true, instance: run.inst + ':2', knock: run.knock > 0 ? { x: run.knock, y: 0 } : undefined });
            if (landed(res)) run.hit2 = true;
          }
          if (b.x >= hx - 0.5) { if (run.warn2) cancelTg(run.warn2); b.mem.driftY = b.y; return true; }
          return false;
        }
        if (run.state === 'return') {
          // wheels back and overtakes the chariot along the road edge farthest from it, back to the hold point
          run.st += dt;
          const T = Math.max(0.3, N(a.returnSec, 2)), u = clamp01(run.st / T);
          turnTo(b, 1, dt);
          const hx = bHoldX(b, world);
          // ease-out: the mount comes back into view at once (70% of it within about 0.4 s), then settles at the hold point
          b.x = lerp(run.rx0, hx, 1 - Math.pow(1 - u, 2.2));
          const yIn = clamp01(u / 0.25), yOut = clamp01((u - 0.7) / 0.3);
          const yHold = clamp(b.mem.driftY, lanes(world)[0] - 10, lanes(world)[2] + 10);
          b.y = yOut > 0 ? lerp(run.edgeY, yHold, smooth(yOut)) : lerp(run.ry0, run.edgeY, smooth(yIn));
          run.at = 0.5 + 0.5 * u;
          if (u >= 1) { b.facing = 1; return true; }
          return false;
        }
        return true;
      },
      abort(b, run) { if (run.warn2) cancelTg(run.warn2); },
    };
  }
  /** Lobbed landing circles that leave a zone (Robe Toss, Black Blood, Kykeon Spill). */
  function lobZoneSpec(opt) {
    return {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), n = Math.max(1, Math.round(N(a.count, 1)));
        const T = tsec(a, 1);
        run.T = T;
        const tr = lobTargets(world, r.x, r.y, n, N(a.spread, 90));
        const tr0 = N(a.tele && a.tele.r, 60);
        const hand = riderXY(b);
        const dmg = N(a.damage, 10) * bDm(b, world);
        const Z = a.zone || {};
        const zs = zoneScale(b);
        for (let i = 0; i < tr.length; i++) {
          const p = tr[i];
          lob(b, world, run, run.id, hand.x, hand.y, p.x, p.y, T, 110, { spin: opt.spin != null ? opt.spin : 8 });
          bTele(b, world, run, {
            shape: 'circle', x: p.x, y: p.y, r: tr0, delay: T,
            onFire: (tg, w) => {
              strike(w, 'circle', { x: p.x, y: p.y, r: tr0 }, dmg, run.id, { instance: run.inst });
              if (opt.landFx) fx(w, opt.landFx, p.x, p.y, { life: 0.45, r: tr0, hostile: true });   // ANIM P2, V2: it breaks
              else fx(w, 'splash', p.x, p.y, { life: 0.35, r: tr0, hostile: true, mat: run.id === 'robe_toss' ? 'cloth' : 'liquid' });   /* ANIM: drawing only (mat) */
              const dps = N(Z.dps, 0), tick = N(Z.tick, 0.5);
              bZone(b, w, run, {
                shape: 'circle', x: p.x, y: p.y, r: N(Z.r, tr0) * zs, life: N(Z.life, 3), tick,
                tickDamage: dps > 0 ? dps * tick * bDm(b, w) : 0, slow: N(Z.slow, 0) || undefined,
                kind: opt.zoneKind || run.id + '_zone', look: opt.look || 'cloud', status: opt.status,
              });
            },
          });
        }
      },
      update(b, run) { run.tel = clamp01(run.t / run.T) || 0.01; if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); } return run.t >= run.T + 0.3; },
    };
  }
  /** A safe-lane pair of rollers (Rotten Apples, Spectral Riders): 2 lanes flash, the third gets the green chevron. */
  function laneRollSpec(opt) {
    return {
      start(b, run, world) {
        const a = run.a, w = VW(world);
        const T = tsec(a, 1);
        run.T = T;
        const safe = Math.floor(rnd(world, 0, 3)) % 3;
        run.lanes = [0, 1, 2].filter(i => i !== safe);
        const L = lanes(world);
        const x0 = opt.fromEdge ? w + 30 : frontX(b);
        run.x0 = x0;
        const travel = (x0 + 60) / Math.max(1, N(a.speed, 420));
        for (let i = 0; i < run.lanes.length; i++) {
          bTele(b, world, run, { shape: 'lane', lane: run.lanes[i], x: opt.fromEdge ? w + 10 : x0, y: L[run.lanes[i]], len: (opt.fromEdge ? w + 10 : x0) + 20, dir: -1, delay: T });
        }
        bInfo(b, world, run, { shape: 'lane', lane: safe, safe: true, x: opt.fromEdge ? w + 10 : x0, y: L[safe], len: (opt.fromEdge ? w + 10 : x0) + 20, dir: -1, delay: T, life: travel + 0.2 });
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          const L = lanes(world), dmg = N(a.damage, 14) * bDm(b, world);
          for (let i = 0; i < run.lanes.length; i++) {
            const rad = opt.radius != null ? opt.radius : N(a.r, N(a.width, 50) / 2);
            const p = { kind: run.id, x: run.x0, y: L[run.lanes[i]], vx: -N(a.speed, 420), vy: 0, radius: rad, damage: dmg, life: 6, persist: !!opt.persist };
            if (N(a.slow, 0) > 0) p.status = { slow: { frac: N(a.slow, 0.4), sec: N(a.slowSec, 1.5) } };
            if (opt.color || a.color) p.color = opt.color || a.color;
            bShot(b, world, run, p);
          }
        }
        run.at = clamp01((run.t - run.T) / 0.5);
        return run.t >= run.T + 0.5;
      },
    };
  }
  /** Dead Pack (PLAYTEST2 §9.2): three lines of spectral hoofs come down two lanes, one after the other; the third lane is safe.
   *  Low: a jump clears a line. No enemy is spawned. */
  const DEAD_PACK_SPEC = {
    start(b, run, world) {
      const a = run.a, w = VW(world), L = lanes(world);
      run.T = tsec(a, 1);
      const safe = Math.floor(rnd(world, 0, 3)) % 3;
      run.lanes = [0, 1, 2].filter(i => i !== safe);
      run.n = Math.max(1, Math.round(N(a.lines, 3)));
      run.gap = N(a.gap, 0.45); run.sent = 0; run.x0 = w + 30;
      const travel = (run.x0 + 60) / Math.max(1, N(a.speed, 650));
      for (let i = 0; i < run.lanes.length; i++) bTele(b, world, run, { shape: 'lane', lane: run.lanes[i], x: w + 10, y: L[run.lanes[i]], len: w + 30, dir: -1, delay: run.T + (i < run.n ? i * run.gap : 0) });
      if (a.safeChevron !== false) bInfo(b, world, run, { shape: 'lane', lane: safe, safe: true, low: false, x: w + 10, y: L[safe], len: w + 30, dir: -1, delay: run.T, life: travel + run.gap * (run.n - 1) + 0.2 });
    },
    update(b, run, dt, world) {
      const a = run.a, L = lanes(world);
      run.tel = run.t < run.T ? clamp01(run.t / run.T) || 0.01 : 0;
      while (run.sent < run.n && run.t >= run.T + run.sent * run.gap) {
        const y = L[run.lanes[run.sent % run.lanes.length]];
        bShot(b, world, run, { kind: 'spectral_riders', x: run.x0, y, vx: -N(a.speed, 650), vy: 0, radius: N(a.tele && a.tele.width, 50) / 2 * zoneScale(b), damage: N(a.damage, 16) * bDm(b, world), life: 6, persist: true, low: true, instance: run.inst + ':' + run.sent });
        run.sent++;
      }
      run.at = clamp01((run.t - run.T) / 0.5);
      return run.sent >= run.n && run.t >= run.T + (run.n - 1) * run.gap + 0.5;
    },
  };
  /** An expanding ring from the rider with n gaps, one of them near the runner (Note Ring, Gate Howl). */
  function gapRing(b, world, run, a, kind) {
    const r = runnerOf(world), cx = riderXY(b).x, cy = b.y;
    const n = Math.max(1, Math.round(N(a.gaps, 3))), gw = N(a.gapDeg, 40) * DEG / (a.star1 === 'zone' ? zoneScale(b) : 1);   // Star 1: the howl's gaps are narrower
    // one gap always lies within 30° of the runner's bearing: sometimes on it, sometimes a short step away
    const near = N(a.gapNearRunnerDeg, 30) * DEG, mag = rnd(world, Math.min(near, gw / 4), near);
    const g0 = angTo(cx, cy, r.x, r.y) + (rng(world) < 0.5 ? -mag : mag);
    const gaps = [];
    for (let i = 0; i < n; i++) { const c = g0 + i * TAU / n; gaps.push([c - gw / 2, c + gw / 2]); }
    if (b.mem) b.mem.ringAt = b.mem.T + Math.max(0, Math.hypot(r.x - cx, r.y - cy) - 24) / Math.max(1, N(a.speed, 260));      // when it gets to the runner: see ringRoom
    return bRing(b, world, run, { x: cx, y: cy, r: 8, speed: N(a.speed, 260), maxR: N(a.maxR, 600), gaps, damage: N(a.damage, 12) * bDm(b, world), kind, low: true, instance: run.inst + ':' + N(run.howl, 0) });
  }

  /* ================================================================== Deianira and Nessus (§7.3) */
  SPECS.deianira = {
    dart_fan: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 0.8);
        const offs = Array.isArray(a.offsets) ? a.offsets.slice(0, Math.max(1, N(a.count, 3))) : [0, -70, 70];
        const extra = volleyAdd(b);
        for (let i = 0; i < extra; i++) offs.push((r.y > (roadTop(world) + roadBot(world)) / 2 ? -1 : 1) * 140 * (1 + i));
        const x0 = frontX(b);
        run.lines = [];
        for (let i = 0; i < offs.length; i++) {
          const y = clamp(r.y + offs[i], roadTop(world) + 6, roadBot(world) - 6);
          if (run.lines.some(q => Math.abs(q - y) < 20)) continue;
          run.lines.push(y);
          bTele(b, world, run, { shape: 'line', x: x0, y, x2: -20, y2: y, width: 10, delay: run.T });
        }
        run.x0 = x0; run.fired = false;
        // fixer: in a duel the darts leave early enough to reach the runner as the line telegraphs end, so a dash timed
        // to the end of the windup (its i-frames) covers the volley as it does every melee hit
        run.fireAt = run.T;
        if (b.mem && b.mem.duel) run.fireAt = Math.max(0.35 * run.T, run.T - Math.max(0, x0 - r.x) / Math.max(1, N(a.speed, 600)));
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < N(run.fireAt, run.T)) return false;
          run.fired = true; run.tel = 0;
          const dmg = N(a.damage, 10) * bDm(b, world), pd = N(a.poisonDps, 2) * bDm(b, world), ps = N(a.poisonSec, 3);
          for (let i = 0; i < run.lines.length; i++) {
            const p = { kind: 'dart_fan', x: run.x0, y: run.lines[i], vx: -N(a.speed, 600), vy: 0, radius: N(a.r, 5), damage: dmg, life: 4, projectile: true, status: { poison: { sec: ps } } };
            p.update = function (q, dt2, w) { q._inv = N(runnerOf(w).invuln, 0); };
            p.onHit = function (q, rr, w) { if (!(q._inv > 0) && N(rr && rr.invuln, 0) >= 0.3) addDot(w, 'dart_fan', pd, ps, run.inst + ':poison', 'poison'); };
            bShot(b, world, run, p);
          }
        }
        run.at = clamp01((run.t - run.T) / 0.4);
        return run.t >= run.T + 0.4;
      },
    },
    robe_toss: lobZoneSpec({ zoneKind: 'robe_toss_cloud', look: 'cloud', spin: 3 }),
    black_blood: lobZoneSpec({ zoneKind: 'black_blood_puddle', look: 'puddle', landFx: 'black_blood_burst' }),
    nessus_trample: chargeSpec(),
    dead_pack: DEAD_PACK_SPEC,
  };
  makeBoss('deianira');

  /* ================================================================== Atalanta and the Calydonian Boar (§7.4) */
  /** Aimed volley along a line that stays up through it (Arrow Stream; Wand Bolts turn it toward the runner). */
  function aimVolleySpec(opt) {
    return {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 0.6);
        run.n = Math.max(1, Math.round(N(a.count, 3))) + volleyAdd(b);
        run.gap = N(a.gap, 0.45);
        const o = riderXY(b);
        run.ox = o.x; run.oy = clamp(o.y, skyTop(world), roadBot(world));
        run.ang = angTo(run.ox, run.oy, r.x, r.y - 12);
        run.turn = N(a.aimTurn, 0);
        run.len = Math.max(400, VW(world) * 1.2);
        const self = run;
        const upd = function (tg, dt2, w) {
          const rr = runnerOf(w), o2 = riderXY(b);
          self.ox = o2.x; self.oy = clamp(o2.y, skyTop(w), roadBot(w));
          if (self.turn > 0 || !self.locked) {
            const want = angTo(self.ox, self.oy, rr.x, rr.y - 12);
            if (self.turn > 0) self.ang += clamp(angNorm(want - self.ang), -self.turn * dt2, self.turn * dt2);
            else if (self.t < self.T - 0.25) self.ang = want; else self.locked = true;
          }
          tg.x = self.ox; tg.y = self.oy; tg.angle = self.ang; tg.len = self.len; tg.x2 = undefined; tg.y2 = undefined;
        };
        run.upd = upd;
        run.tg = bTele(b, world, run, { shape: 'line', x: run.ox, y: run.oy, angle: run.ang, len: run.len, width: 12, delay: run.T, update: upd });
        run.shot = 0; run.next = run.T;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (run.t < run.T) { run.tel = clamp01(run.t / run.T) || 0.01; return false; }
        run.tel = 0;
        if (!run.hold) run.hold = bInfo(b, world, run, { shape: 'line', x: run.ox, y: run.oy, angle: run.ang, len: run.len, width: 12, delay: 0.01, life: run.gap * run.n + 0.1, update: run.upd });
        while (run.shot < run.n && run.t >= run.next) {
          const sp = N(a.speed, 700);
          bShot(b, world, run, { kind: run.id, x: run.ox, y: run.oy, vx: Math.cos(run.ang) * sp, vy: Math.sin(run.ang) * sp, radius: N(a.r, 5), damage: N(a.damage, 10) * bDm(b, world), life: 3, projectile: true });
          run.shot++; run.next += run.gap;
        }
        run.at = clamp01((run.t - run.T) / (run.gap * run.n + 0.2));
        if (run.shot >= run.n && run.t >= run.next - run.gap + 0.2) { if (run.hold) cancelTg(run.hold); return true; }
        return false;
      },
    };
  }
  SPECS.atalanta = {
    arrow_stream: aimVolleySpec({}),
    boar_rush: chargeSpec(),
    thrall_dash: {
      exclusive: true, moves: true, noBeep: true,
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), L = lanes(world);
        const far = Math.abs(L[0] - r.y) >= Math.abs(L[2] - r.y) ? L[0] : L[2];
        const dy = far - b.y, d = Math.min(N(a.dist, 160), Math.abs(dy));
        run.y0 = b.y; run.y1 = b.y + sgn(dy) * d;
        if (d < 30) run.y1 = clamp(b.y + (b.y < (L[0] + L[2]) / 2 ? 1 : -1) * N(a.dist, 160), L[0] - 10, L[2] + 10);
        // DUEL §3.8: the duel override has invulnSec 0: a plain sidestep with no invulnerability
        const iv = N(a.invulnSec, 0.4);
        run.T = iv > 0 ? Math.max(0.1, iv) : 0.35;
        b.invuln = iv > 0;
        fx(world, 'thrall_dash', b.x, b.y, { life: 0.4, color: '#5CF2D6' });
        run.tel = 0;
      },
      update(b, run, dt) {
        const u = clamp01(run.t / run.T);
        b.y = lerp(run.y0, run.y1, smooth(u));
        run.at = u; run.tel = 0;
        if (u >= 1) { b.invuln = false; b.mem.driftY = b.y; b.mem.driftWait = 0.6; return true; }
        return false;
      },
      abort(b) { b.invuln = false; },
    },
    rotten_apples: laneRollSpec({ radius: null }),
    tusk_spear: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 0.7);
        const x0 = frontX(b);
        run.x0 = x0;
        run.ys = [clampRoadY(world, r.y, 8)];
        const extra = volleyAdd(b);
        for (let i = 0; i < extra; i++) run.ys.push(clampRoadY(world, r.y + (i % 2 ? 60 : -60) * (1 + Math.floor(i / 2)) * (r.y < (roadTop(world) + roadBot(world)) / 2 ? -1 : 1), 8));
        for (let i = 0; i < run.ys.length; i++) bTele(b, world, run, { shape: 'line', x: x0, y: run.ys[i], x2: -20, y2: run.ys[i], width: 16, delay: run.T });
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          for (let i = 0; i < run.ys.length; i++) {
            bShot(b, world, run, { kind: 'tusk_spear', x: run.x0, y: run.ys[i], vx: -N(a.speed, 900), vy: 0, radius: N(a.r, 8), damage: N(a.damage, 18) * bDm(b, world), life: 3, projectile: true });
          }
        }
        run.at = clamp01((run.t - run.T) / 0.4);
        return run.t >= run.T + 0.4;
      },
    },
  };
  makeBoss('atalanta');

  /* ================================================================== Medea and the Drakon of Colchis (§7.5): the dragon fight */
  function drk(b) { return (bossDef(b.id) || EMPTY); }
  function drkAir(b) { return drk(b).air || EMPTY; }
  /** The road point under the head: the neck cranes back over the shoulder, the head about 80 u ahead of the ground point. */
  function headX(b) { return b.x + 80 * bk(b) * (b.facing < 0 ? -1 : 1); }
  function tailBase(b) { return { x: b.x - N(drk(b).tailBase, 60) * bk(b) * (b.facing < 0 ? -1 : 1), y: b.y }; }
  function groundBodyY(b) { return b.y - 72 * bk(b); }
  function drkBurnLaneSec(b, a) {
    const st1 = drk(b).stars && drk(b).stars.star1;
    if (starsOf(b) >= 1 && st1 && st1.burnLaneSec != null) return N(st1.burnLaneSec, 2.5);
    return N(a.burnLanes && a.burnLanes.sec, 1.5);
  }
  /** Fire Sweep and Twin Sweep: two flashed lanes from the head's x to the left edge, the third lane safe (§7.5). */
  function sweepTele(b, world, run, safe, delay) {
    const L = lanes(world), hx = run.headX;
    run.flash = [0, 1, 2].filter(i => i !== safe);
    for (let i = 0; i < run.flash.length; i++) {
      bTele(b, world, run, { shape: 'lane', lane: run.flash[i], x: hx, y: L[run.flash[i]], len: hx + 10, dir: -1, delay });
    }
    bInfo(b, world, run, { shape: 'lane', lane: safe, safe: true, x: hx, y: L[safe], len: hx + 10, dir: -1, delay, life: run.S + 0.1 });
    const h = laneH(world);
    run.band = [L[run.flash[0]] - h / 2, L[run.flash[1]] + h / 2];
    run.hit = false;
  }
  function sweepCheck(b, world, run) {
    if (run.hit) return;
    const r = runnerOf(world);
    if (r.y >= run.band[0] && r.y <= run.band[1] && r.x < run.headX) {
      const a = run.a;
      const res = hurt(world, N(a.damage, 26) * bDm(b, world), run.id, { instance: run.inst, kind: 'dragon_fire', status: { burn: { sec: N(a.burnSec, 2) } } });
      if (landed(res)) {
        run.hit = true;
        addDot(world, run.id, N(a.burnDps, 6) * bDm(b, world), N(a.burnSec, 2), run.inst + ':burn', 'burn');
        fx(world, 'fire', r.x, r.y, { life: 0.45, r: 17, h: 3, follow: r, fx: -4 });   // ANIM P2, F3, drawing only: the flames are on him, not beside him
      }
    }
  }
  function sweepSpec(twin) {
    return {
      exclusive: true, moves: true,
      sound(b, run, world) {
        const a = run.a, s = { tele: tsec(a, 1.2), breath: N(a.sweepSec, 1) };
        if (twin) s.tele2 = twinSecond(world);
        return s;
      },
      start(b, run, world) {
        const a = run.a, m = b.mem;
        run.T = tsec(a, 1.2); run.S = Math.max(0.2, N(a.sweepSec, 1));
        let safe;
        if (twin) safe = rng(world) < 0.5 ? 0 : 2;
        else { m.fsAlt = !m.fsAlt; safe = m.fsAlt ? 0 : 2; }
        run.safe = safe;
        run.headX = clamp(headX(b), 40, VW(world) + 40);
        b.sweepDir = safe === 0 ? 1 : -1;
        sweepTele(b, world, run, safe, run.T);
        run.state = 'tele1';
        if (twin) {
          b.pauseSpawns = true;
          try { if (typeof world.pauseSpawns === 'function') world.pauseSpawns(run.T + run.S + 0.1); } catch (err) { /* ignore */ }
        }
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (run.state === 'tele1') {
          run.tel = clamp01(run.t / run.T) || 0.01; run.at = 0;
          if (run.t >= run.T) { run.state = 'sweep1'; run.s0 = run.t; run.tel = 0; }
          return false;
        }
        if (run.state === 'sweep1') {
          const u = clamp01((run.t - run.s0) / run.S);
          run.tel = 0; run.at = twin ? 0.5 * u : u;
          sweepCheck(b, world, run);
          if (u < 1) return false;
          if (!twin) {
            // the swept lanes burn afterwards (not after a Twin Sweep, so its crossing is clean)
            const B = a.burnLanes;
            if (B) {
              const L = lanes(world), hx = run.headX, zs = 1;
              const life = drkBurnLaneSec(b, a);
              for (let i = 0; i < run.flash.length; i++) {
                bZone(b, world, run, {
                  shape: 'rect', x: hx / 2, y: L[run.flash[i]], w: hx + 20, h: laneH(world) * zs, life, tick: N(B.tick, 0.5),
                  tickDamage: N(B.dps, 8) * N(B.tick, 0.5) * bDm(b, world), kind: 'fire_sweep_lane', look: 'strip', status: { burn: { sec: 0.6 } }, pre: run.S, rim: i ? 1 : -1,   /* ANIM: drawing only (pre: it has burned that long already; rim: which edge is the area's own) */
                });
              }
            }
            run.state = 'tail'; run.s1 = run.t;
            return false;
          }
          // Twin Sweep: the second telegraph starts as the first jet ends; the safe chevron moves to the opposite edge lane
          run.T2 = twinSecond(world);
          run.safe = 2 - run.safe;
          sweepTele(b, world, run, run.safe, run.T2);
          b.pauseSpawns = true;
          try { if (typeof world.pauseSpawns === 'function') world.pauseSpawns(run.T2 + run.S + 0.1); } catch (err) { /* ignore */ }
          run.state = 'tele2'; run.s1 = run.t;
          return false;
        }
        if (run.state === 'tele2') {
          run.tel = clamp01((run.t - run.s1) / run.T2) || 0.01; run.at = 0.5;
          if (run.t - run.s1 >= run.T2) { run.state = 'sweep2'; run.s2 = run.t; run.tel = 0; }
          return false;
        }
        if (run.state === 'sweep2') {
          const u = clamp01((run.t - run.s2) / run.S);
          run.tel = 0; run.at = Math.min(0.995, 0.5 + 0.5 * u);
          sweepCheck(b, world, run);
          if (u >= 1) { run.state = 'tail'; run.s1 = run.t; b.pauseSpawns = false; }
          return false;
        }
        run.tel = 0; run.at = twin ? 0.995 : 1;
        return run.t - run.s1 >= 0.25;
      },
      finish(b) { b.pauseSpawns = false; },
      abort(b) { b.pauseSpawns = false; },
    };
  }
  function twinSecond(world) {
    const f = D() && D().twinSweepSecondTelegraph;
    try { if (typeof f === 'function') return Math.max(minTele(), N(f(runnerMove(world)), 1)); } catch (err) { /* fall through */ }
    return Math.min(2, Math.max(1, 150 / runnerMove(world)));
  }
  function drakonWingGust() {
    return {
      exclusive: true, moves: true,
      start(b, run, world) {
        const a = run.a, w = VW(world), rt = roadTop(world), rb = roadBot(world);
        run.T = tsec(a, 0.9); run.G = Math.max(0.2, N(a.gustSec, 1.5));
        bTele(b, world, run, { shape: 'band', x: w / 2, y: (rt + rb) / 2, len: w + 40, width: rb - rt, dir: -1, delay: run.T });
        run.n = Math.max(0, Math.round(N(a.embers, 6))) + volleyAdd(b);
        run.sent = 0; run.state = 'tele';
      },
      update(b, run, dt, world) {
        const a = run.a, w = VW(world);
        if (run.state === 'tele') {
          run.tel = clamp01(run.t / run.T) || 0.01; run.at = 0;
          if (run.t >= run.T) { run.state = 'gust'; run.g0 = run.t; run.tel = 0; fx(world, 'wing_gust', b.x, b.y, { life: run.G, r: 200, dir: -1 }); }
          return false;
        }
        const g = run.t - run.g0, u = clamp01(g / run.G);
        run.at = u;
        if (g <= run.G) {
          // 160 u/s to the left; ticks of zero damage carry the push through invulnerability
          hurt(world, 0, run.id, { dot: true, instance: run.inst, knock: { x: -N(a.push, 160) * dt, y: 0 }, kind: 'gust' });
          while (run.sent < run.n && g >= (run.sent + 0.5) * run.G / Math.max(1, run.n)) {
            const y = rnd(world, roadTop(world) + 12, roadBot(world) - 12);
            bShot(b, world, run, { kind: 'wing_gust_ember', x: w + 12, y, vx: -N(a.emberSpeed, 300), vy: rnd(world, -15, 15), radius: N(a.emberR, 6), damage: N(a.emberDamage, 8) * bDm(b, world), life: 5, projectile: true, source: run.id });
            run.sent++;
          }
          return false;
        }
        return true;
      },
    };
  }
  SPECS.medea = {
    fire_sweep: sweepSpec(false),
    twin_sweep: sweepSpec(true),
    tail_swipe: {
      exclusive: true, moves: true,
      can(b, a, world) { const tb = tailBase(b), r = runnerOf(world); return dist(tb.x, tb.y, r.x, r.y) <= N(a.proximity, 300); },
      start(b, run, world) {
        const a = run.a, k = bk(b), tb = tailBase(b), r = runnerOf(world);
        run.T = spaced(b, a, tsec(a, 0.9));
        let ang = angTo(tb.x, tb.y, r.x, r.y);
        ang = Math.PI + clamp(angNorm(ang - Math.PI), -0.6, 0.6);
        run.q = { x: tb.x, y: tb.y, r: N(a.tele && a.tele.r, 230) * k, r0: N(a.tele && a.tele.r0, 40) * k, angle: ang, spread: N(a.tele && a.tele.spread, 150) * DEG };
        bTele(b, world, run, Object.assign({ shape: 'arc', delay: run.T }, run.q));
        run.hit = false; run.L = Math.max(0.05, N(a.lashSec, 0.25));
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (run.t < run.T) { run.tel = clamp01(run.t / run.T) || 0.01; run.at = 0; return false; }
        run.tel = 0;
        const s = run.t - run.T;
        run.at = clamp01(s / 1.0);
        if (!run.mark) { run.mark = true; impactMark(b, a.low); if (a.low) b.lowNow = Object.assign({ shape: 'arc', until: b.mem.T + run.L }, run.q); }
        if (s <= run.L + 1e-6 && !run.hit) {
          const res = strike(world, 'arc', run.q, N(a.damage, 24) * bDm(b, world), run.id, { instance: run.inst, knock: { x: -N(a.knock, 220), y: 0 }, low: !!a.low });
          if (landed(res)) run.hit = true;
        }
        if (s <= run.L && s + dt > run.L * 0.5 && !run.thud) { run.thud = true; shake(world, 0.2); }
        return s >= 1.0;
      },
    },
    sown_teeth: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), w = VW(world), L = lanes(world);
        run.T = tsec(a, 0.8);
        const n = Math.max(1, Math.round(N(a.count, 4)));
        const hand = riderXY(b);
        const dmg = N(a.damage, 14) * bDm(b, world), sr = N(a.tele && a.tele.r, 34) * zoneScale(b);
        run.dmg = dmg; run.spikes = []; run.spikeSec = Math.max(0.05, N(a.spikeSec, 0.35));   // PLAYTEST2 §9.2: spikes, no spartoi
        for (let i = 0; i < n; i++) {
          const lane = i < 3 ? i : Math.floor(rnd(world, 0, 3)) % 3;
          const x = clamp(r.x + rnd(world, N(a.aheadMin, -20), N(a.aheadMax, 160)) + (i >= 3 ? 40 : 0), 40, w - 30);
          const y = L[lane] + rnd(world, -12, 12);
          lob(b, world, run, 'sown_teeth', hand.x, hand.y, x, y, run.T, 90, { spin: 10 });
          bTele(b, world, run, {
            shape: 'circle', x, y, r: sr, delay: run.T,
            onFire: (tg, wd) => { run.spikes.push({ x, y, r: sr, until: run.t + run.spikeSec + 0.02 }); fx(wd, 'dust', x, y, { life: 0.4, r: sr }); fx(wd, 'sown_teeth', x, y, { life: run.spikeSec, r: sr, hostile: true }); },
          });
        }
      },
      update(b, run, dt, world) {
        run.tel = clamp01(run.t / run.T) || 0.01;
        if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); }
        for (let i = 0; i < run.spikes.length && !run.hit; i++) {
          const s = run.spikes[i];
          if (run.t <= s.until && landed(strike(world, 'circle', s, run.dmg, run.id, { instance: run.inst, low: true }))) run.hit = true;
        }
        return run.t >= run.T + run.spikeSec + 0.05;
      },
    },
    take_off: {
      transition: true, moves: true, noBeep: true,
      start(b, run, world) {
        const a = run.a, m = b.mem;
        run.T = Math.max(0.3, N(a.sec, 1));
        run.x0 = b.x; run.by0 = groundBodyY(b);
        b.invuln = !!(a.invuln !== false);
        fx(world, 'take_off', b.x, b.y, { life: run.T, r: 160 });
        m.air = 0;
      },
      update(b, run, dt, world) {
        const m = b.mem, A = drkAir(b), u = clamp01(run.t / run.T);
        m.air = smooth(u);
        b.x = lerp(run.x0, airIdleX(b, world), smooth(u));
        m.bodyY = lerp(run.by0, (N(A.yMin, 110) + N(A.yMax, 170)) / 2, smooth(u));
        b.y = approach(b.y, clampRoadY(world, runnerOf(world).y, 20), N(A.shadowFollow, 60) * dt);
        turnTo(b, 1, dt);
        run.tel = 0; run.at = u;
        if (u >= 1) { b.invuln = false; m.air = 1; return true; }
        return false;
      },
      abort(b) { b.invuln = false; },
      finish(b) { b.invuln = false; },
    },
    strafing_run: {
      exclusive: true, moves: true,
      sound(b, run) { return { tele: tsec(run.a, 1.2), breath: 1.3 }; },
      start(b, run, world) {
        const a = run.a, w = VW(world), k = bk(b), m = b.mem;
        run.C = Math.max(0.1, N(a.climbSec, 0.6));
        run.T = tsec(a, 1.2);
        run.x0 = b.x; run.by0 = N(m.bodyY, 140);
        run.hx = w - 60 * k;
        // the hang at the right edge sits at the low end of the flight band, so its head (craned up on the long
        // neck) stays in view (DESIGN: "head and one wing in view")
        run.hangY = N(drkAir(b).yMax, 170) - 15;
        run.state = 'climb';
        run.hit = false;
      },
      update(b, run, dt, world) {
        const a = run.a, w = VW(world), k = bk(b), m = b.mem, A = drkAir(b);
        const r = runnerOf(world);
        if (run.state === 'climb') {
          const u = clamp01(run.t / run.C);
          b.x = lerp(run.x0, run.hx, smooth(u));
          m.bodyY = lerp(run.by0, run.hangY, smooth(u));
          b.y = approach(b.y, clampRoadY(world, r.y, 20), N(A.shadowFollow, 60) * dt);
          turnTo(b, -1, dt);
          run.tel = 0.01; run.at = 0;
          if (u >= 1) {
            run.state = 'tele'; run.t0 = run.t;
            run.sy = clampRoadY(world, r.y, 30);
            run.syFrom = b.y;
            run.width = N(a.tele && a.tele.width, 60);
            bTele(b, world, run, { shape: 'stripe', x: 0, y: run.sy, width: run.width, dir: -1, delay: run.T });
          }
          return false;
        }
        if (run.state === 'tele') {
          const u = clamp01((run.t - run.t0) / run.T);
          run.tel = u || 0.01; run.at = 0;
          b.facing = -1;
          b.y = lerp(run.syFrom, run.sy, smooth(u));
          m.bodyY = run.hangY + Math.sin(run.t * 3) * 4;
          if (u >= 1) {
            run.state = 'dive'; run.d0 = run.t; run.dx0 = b.x; run.dby = m.bodyY; run.tel = 0;
            const endX = -130 * k - 10;
            const diveT = (run.dx0 - endX) / Math.max(1, N(a.diveSpeed, 750));
            const B = a.burnStripe || {};
            const self = run;
            run.burn = bZone(b, world, run, {
              shape: 'rect', x: run.dx0, y: run.sy, w: 1, h: run.width, life: diveT + N(B.sec, 2), tick: N(B.tick, 0.5),
              tickDamage: N(B.dps, 8) * N(B.tick, 0.5) * bDm(b, world), kind: 'strafing_run_burn', look: 'strip', status: { burn: { sec: 0.6 } }, lit: N(a.diveSpeed, 750),   /* ANIM: drawing only (lit: how fast the fire runs along it) */
              update(z) {
                if (self.state !== 'dive') return;
                const xa = clamp(b.x, -20, w + 20), xb = clamp(self.dx0, -20, w + 20);
                z.x = (xa + xb) / 2; z.w = Math.max(1, xb - xa);
              },
            });
            run.diveT = diveT;
          }
          return false;
        }
        if (run.state === 'dive') {
          const px = b.x;
          b.x -= N(a.diveSpeed, 750) * dt;
          b.y = run.sy;
          b.facing = -1;
          const dv = run.t - run.d0;
          m.bodyY = lerp(run.dby, run.sy - 150 * k, smooth(dv / 0.25));
          run.at = Math.min(0.59, 0.59 * clamp01(dv / Math.max(0.1, run.diveT)));
          if (!run.hit) {
            const res = strike(world, 'rect', { x0: b.x - 60 * k, x1: px + 60 * k, y0: run.sy - run.width / 2, y1: run.sy + run.width / 2 }, N(a.damage, 22) * bDm(b, world), run.id,
              { instance: run.inst, kind: 'dragon_fire', status: { burn: { sec: 1 } } });
            if (landed(res)) run.hit = true;
          }
          if (b.x < -130 * k) {
            const rY = A.returnY || [80, 110];
            run.state = 'bank'; run.b0 = run.t; run.ry = rnd(world, N(rY[0], 80), N(rY[1], 110));
            run.edge = bInfo(b, world, run, { shape: 'edge', x: 8, y: run.ry, dir: 1, delay: 0.01, life: N(a.offscreenMax, 0.6) });
          }
          return false;
        }
        if (run.state === 'bank') {
          // banks round off screen; with the last of the dive and the first of the way back it is out of view for at
          // most offscreenMax (0.6 s), and an edge chevron shows where it will come back
          const bt = run.t - run.b0, off = Math.max(0.1, N(a.offscreenMax, 0.6) - 0.2);
          turnTo(b, 1, dt);
          m.bodyY = approach(m.bodyY, run.ry, 600 * dt);
          b.y = approach(b.y, clampRoadY(world, r.y, 20), N(A.shadowFollow, 60) * dt);
          run.at = 0.6;
          if (bt >= off) { run.state = 'back'; b.facing = 1; m.bodyY = run.ry; run.bx0 = b.x; run.hidden = true; }
          return false;
        }
        if (run.state === 'back') {
          // flies back right along the top of the sky band at 450 u/s, in view and hittable through its shadow
          const ax = airIdleX(b, world);
          b.x = Math.min(ax, b.x + N(a.returnSpeed, 450) * dt);
          b.facing = 1;
          m.bodyY = run.ry;
          b.y = approach(b.y, clampRoadY(world, r.y, 20), N(A.shadowFollow, 60) * dt);
          run.at = 0.6 + 0.4 * clamp01((b.x - run.bx0) / Math.max(1, ax - run.bx0));
          return b.x >= ax - 0.5;
        }
        return true;
      },
      abort(b, run) { if (run.burn) { run.burn.life = Math.min(N(run.burn.life, 0), 0.5); } },
    },
    wing_gust: drakonWingGust(),
    crash_landing: {
      transition: true, moves: true,
      start(b, run, world) {
        const a = run.a, k = bk(b), m = b.mem, r = runnerOf(world);
        run.T = tsec(a, 1.0);
        run.tx = bHoldX(b, world); run.ty = clampRoadY(world, r.y, 20);
        run.x0 = b.x; run.y0 = b.y; run.by0 = N(m.bodyY, 140);
        run.R = N(a.tele && a.tele.r, 120) * k;
        bTele(b, world, run, { shape: 'circle', x: run.tx, y: run.ty, r: run.R, delay: run.T });
        run.landed = false;
      },
      update(b, run, dt, world) {
        const a = run.a, m = b.mem, k = bk(b);
        if (run.t < run.T) {
          const u = clamp01(run.t / run.T);
          b.x = lerp(run.x0, run.tx, smooth(u));
          b.y = lerp(run.y0, run.ty, smooth(u));
          m.air = 1 - u * u;
          m.bodyY = lerp(run.by0, run.ty - 72 * k, u * u);
          turnTo(b, 1, dt);
          run.tel = u || 0.01; run.at = 0.7 * u;
          return false;
        }
        if (!run.landed) {
          run.landed = true;
          b.x = run.tx; b.y = run.ty; m.air = 0; m.bodyY = groundBodyY(b);
          strike(world, 'circle', { x: run.tx, y: run.ty, r: run.R }, N(a.damage, 20) * bDm(b, world), run.id, { instance: run.inst });
          shake(world, N(a.shake, 0.6));
          fx(world, 'blow', run.tx, run.ty, { life: 0.6, r: run.R, shape: 'circle', blow: 'stomp', move: 'crash_landing', hostile: true, ground: true });   // ANIM P2, H1: cracks and slabs, no standing ring
          b.wounded = true;
          m.driftY = b.y; m.driftWait = 1;
        }
        run.tel = 0;
        run.at = 0.7 + 0.3 * clamp01((run.t - run.T) / 0.4);
        return run.t >= run.T + 0.4;
      },
    },
    hecate_orbs: {
      start(b, run, world) {
        const a = run.a;
        run.T = Math.max(minTele(), N(a.glowSec, 0.6));
        homingVolley(b, world, run, a, Math.max(1, Math.round(N(a.count, 3))) + homingAdd(b), riderXY(b));
      },
      update(b, run) { run.tel = clamp01(run.t / run.T) || 0.01; if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); } return run.t >= run.T + 0.3; },
    },
  };
  function drakonAirMove(b, world, dt) {
    const m = b.mem, A = drkAir(b), r = runnerOf(world);
    const ax = airIdleX(b, world);
    const sp = m.ret ? 450 : m.duel ? N(DU('followSpeed', 220), 220) : N(BR('followSpeed', 60), 60);
    b.x = approach(b.x, ax, sp * dt);
    if (m.ret && Math.abs(b.x - ax) < 2) m.ret = false;
    m.bob = N(m.bob, 0) + dt;
    const yMin = N(A.yMin, 110), yMax = N(A.yMax, 170);
    const target = lerp(yMin, yMax, 0.5 + 0.5 * Math.sin(m.bob * 0.9));
    m.bodyY = approach(N(m.bodyY, target), target, (m.ret ? 220 : 60) * dt);
    if (m.duel) b.y = approach(b.y, clampRoadY(world, duelLaneY(b, world), 20), N(DU('laneSpeed', 180), 180) * dt);
    else b.y = approach(b.y, clampRoadY(world, r.y, 20), N(A.shadowFollow, 60) * dt);
    turnTo(b, 1, dt);
  }
  /* ==== ANIM DRAKON BREATH BEGIN ==== */
  /** ANIM F1, drawing only: the one stream of fire he breathes now, and the road it has set alight. b.breath = {
   *  on, t (s since it left the mouth), lead (s it needs to reach the road), cut (s since he shut his jaw, or -1),
   *  foot [[x, y], [x, y]]: the line across which it strikes the road, from the runner's left to his right, vy: how fast that line moves across (u/s),
   *  mid (u from his own lane to the middle of what burns), sw (-1..1: where in it the foot is now, plus = right), lim [left, right]: the borders of what hurts, each
   *  [x, y, x2, y2] on the road from far to near, or null where it ends at the edge of the road: no fire leaves them, loose: they run up to him only near the road,
   *  wild (how much the stream winds), lanes [{x, y, w, h, age, out}], cone }, on the fight's own clock (m.T).
   *  It leaves the mouth DK_LEAD before the hurt begins and he shuts his jaw DK_CUT before it ends, so that it strikes and leaves the road with the hurt.
   *  Nothing here is read by the rules. */
  const DK_LEAD = 0.14, DK_CUT = 0.16;
  /** Where the stream stands on a burning band at time t (s since it hurts; before 0 it is on its way) of S: [middle -1..1, share of the band it covers 0..1]. */
  const SWP = [0, 1];
  function sweepAt(t, S) {
    // it strikes as one front over the whole band, draws together and swings across it from one side to the other and back
    const u = clamp01(t / S);
    SWP[1] = lerp(1, 0.56, smooth(clamp01((t - 0.04) / 0.2)));
    SWP[0] = Math.sin(u * TAU) * smooth(clamp01(t / 0.16));
    return SWP;
  }
  /** The borders of what hurts: the left one from (x0, y0) near us to (x1, y1) farther off, the right one likewise. One that lies on the edge of the road or beyond is none. */
  function limits(B, x0, y0, x1, y1, x2, y2, x3, y3, loose) {
    const S = B.limS || (B.limS = [[0, 0, 0, 0], [0, 0, 0, 0]]), l = S[0], r = S[1];
    l[0] = x1; l[1] = y1; l[2] = x0; l[3] = y0; r[0] = x3; r[1] = y3; r[2] = x2; r[3] = y2; B.lim[0] = y0 > 304 ? l : null; B.lim[1] = y2 < 506 ? r : null; B.loose = loose;
  }
  function drakonBreath(b, world) {
    const m = b.mem, B = b.breath || (b.breath = { id: null, on: false, T0: 0, t: 0, lead: DK_LEAD, cut: -1, cutAt: 0, foot: [[0, 0], [0, 0]], vy: 0, mid: 0, sw: 0, lim: [null, null], loose: false, wild: 0, cone01: false, lanes: [], cone: null, outAt: -1, coneOut: -1 }), w = world;
    let run = null, key = null, burn = 0;   // burn: 1 = the lanes hurt, 2 = the cone hurts
    if (b.mounted !== false && !b.entering) for (const q of m.active) { const u = q.sub || q; if (u.id === 'strafing_run' || u.id === 'fire_sweep' || u.id === 'twin_sweep' || u.id === 'scorch') run = u; }
    b.fly = run && run.id === 'strafing_run' && N(b.airborne, 1) > 0.2 ? run.state : null; b.flyT = b.fly ? N(run.at, 0) : 0;   // the duel code says 'recover' and no attack long before the run is over
    const F = B.foot;
    if (run && run.id === 'strafing_run') {
      if (run.state === 'dive') { // he weaves a little as he comes: the foot swings from one edge of his lane to the other, and never over it
        key = run.inst + ':d'; const x = b.x - 60 * bk(b), h = run.width / 2, wv = 0.07 * h, a = m.T * 8.5, c = run.sy + wv * Math.sin(a);
        F[0][0] = F[1][0] = x; F[0][1] = c - h + wv; F[1][1] = c + h - wv; B.vy = wv * 8.5 * Math.cos(a); B.mid = run.sy - b.y; B.sw = 0; B.lead = 0.07; limits(B, x, run.sy - h, x + 200, run.sy - h, x, run.sy + h, x + 200, run.sy + h, true); B.wild = 1; B.cone01 = false; }
    } else if (run && run.flash) {
      const S = run.S, two = run.state === 'tele2' || run.state === 'sweep2', t = run.state === 'tele1' ? run.t - run.T : run.state === 'sweep1' ? run.t - run.s0 : run.state === 'tele2' ? run.t - run.s1 - run.T2 : run.state === 'sweep2' ? run.t - run.s2 : 9;
      if (t >= -DK_LEAD && t < S - DK_CUT) {
        key = run.inst + (two ? ':2' : ':1');
        const H = (run.band[1] - run.band[0]) / 2, c = (run.band[0] + run.band[1]) / 2, dir = run.safe === 0 ? 1 : -1, x = clamp(runnerOf(w).x + 78, 120, run.headX - 40), q = sweepAt(t + 0.03, S), c1 = q[0] * (1 - q[1]), q0 = sweepAt(t, S), c0 = q0[0] * (1 - q0[1]);
        F[0][0] = F[1][0] = x; F[0][1] = c + (dir * c0 - q0[1]) * H; F[1][1] = c + (dir * c0 + q0[1]) * H; B.vy = dir * (c1 - c0) * H / 0.03; B.mid = c - b.y; B.sw = dir * q0[0]; B.lead = DK_LEAD;
        const rx = runnerOf(w).x; limits(B, rx, run.band[0], run.headX, run.band[0], rx, run.band[1], run.headX, run.band[1], false); B.wild = 0; B.cone01 = false;
      }
      if (run.state === 'sweep1' || run.state === 'sweep2' || (t > -0.02 && t < 0)) {   // (the red warning goes out one tick before it burns)
        burn = 1; const L = lanes(w), h = laneH(w);
        if (B.outAt >= 0 || B.lanes.length !== run.flash.length) { B.lanes.length = 0; B.outAt = -1; }
        for (let i = 0; i < run.flash.length; i++) { const l = B.lanes[i] || (B.lanes[i] = {}); l.x = run.headX / 2; l.y = L[run.flash[i]]; l.w = run.headX + 20; l.h = h; l.age = t + 0.08; l.out = 0; l.rim = i ? 1 : -1; l.lit = 3600; l.litX = clamp(runnerOf(w).x + 78, 120, run.headX - 40); }
      } else if (run.id === 'fire_sweep' && run.state === 'tail' && B.outAt < 0) B.lanes.length = 0;   // the burning lanes of the game (bZone) go on from here
    } else if (run && run.id === 'scorch' && run.q) {
      const q = run.q, len = N(q.len, 300), t = run.ph === 'windup' ? run.dm.t - run.dm.T : run.ph === 'active' ? run.t - run.p0 : 9, r = runnerOf(w);
      if (t >= -DK_LEAD && t < run.act - DK_CUT) {
        // the foot lies straight across the road, from one border of the cone to the other: laid across the cone it had no width on the screen when he breathed sideways
        key = run.inst + ':' + run.i; const d = clamp(Math.hypot(r.x - q.x, r.y - q.y) + 26, len * 0.3, len * 0.5), x = q.x + Math.cos(q.angle) * d, dx = Math.max(20, q.x - x), a = Math.atan2(-Math.sin(q.angle), -Math.cos(q.angle)), far = Math.sqrt(Math.max(0, len * len - dx * dx));
        const e0 = q.y - Math.min(far, dx * Math.tan(clamp(a + q.spread / 2, -1.35, 1.35))), e1 = q.y - Math.max(-far, dx * Math.tan(clamp(a - q.spread / 2, -1.35, 1.35)));
        F[0][0] = F[1][0] = x; F[0][1] = clamp(e0, 304, 490); F[1][1] = clamp(e1, 320, 506);
        limits(B, x, e0, (x + q.x) / 2, (e0 + q.y) / 2, x, e1, (x + q.x) / 2, (e1 + q.y) / 2, true); B.wild = 0.35; B.cone01 = true;   // (cone01: the borders of a cone run together at his feet; the stream comes from his mouth, so they count at the foot only)
        B.vy = 0; B.mid = (F[0][1] + F[1][1]) / 2 - b.y; B.sw = 0; B.lead = DK_LEAD;
      }
      if (run.ph === 'active') { burn = 2; const C = B.cone || (B.cone = {}); C.x = q.x; C.y = q.y; C.angle = q.angle; C.spread = q.spread; C.len = len; C.age = t; C.out = 0; B.coneOut = -1; }
    }
    if (key) { if (B.id !== key) { B.id = key; B.T0 = m.T; } B.cut = -1; }
    else if (B.id) { if (B.cut < 0) B.cutAt = m.T; B.cut = m.T - B.cutAt; if (B.cut > 0.22) B.id = null; }
    B.t = m.T - B.T0; B.on = !!B.id;
    // when it stops hurting it goes out, in half a second
    if (burn !== 1 && B.lanes.length) { if (B.outAt < 0) B.outAt = m.T; const o = (m.T - B.outAt) / 0.5; if (o >= 1) { B.lanes.length = 0; B.outAt = -1; } else for (const l of B.lanes) l.out = Math.max(0.001, o); }
    if (burn !== 2 && B.cone) { if (B.coneOut < 0) B.coneOut = m.T; const o = (m.T - B.coneOut) / 0.4; if (o >= 1) { B.cone = null; B.coneOut = -1; } else B.cone.out = Math.max(0.001, o); }
  }
  /* ==== ANIM DRAKON BREATH END ==== */
  makeBoss('medea', {
    init(b) {
      const m = b.mem;
      // BOSSES2 PA: she starts on foot; the Drakon comes with the half-health scene
      const up = b.mounted !== false;
      m.air = up ? 1 : 0; m.bodyY = up ? -160 : groundBodyY(b); m.fsAlt = false;
      b.airborne = m.air; b.wounded = false; b.sweepDir = 1; b.bodyY = m.bodyY;
    },
    enter(b, world, u) {
      // drops in from the sky onto its road hold point
      const m = b.mem, E = m.enter;
      b.x = lerp(E.x0, bHoldX(b, world), u);
      m.air = 1 - u;
      m.bodyY = lerp(-160, groundBodyY(b), u);
      b.facing = 1;
      if (u >= 1) { m.air = 0; sfx(world, 'dragon_roar'); }
    },
    postX(b, world) { return N(b.mem.air, 0) > 0.5 ? airIdleX(b, world) : bHoldX(b, world); },
    idle(b, world, dt) {
      const m = b.mem;
      if (N(m.air, 0) > 0.5) drakonAirMove(b, world, dt);
      else { groundMove(b, world, dt); m.bodyY = groundBodyY(b); }
    },
    post(b, world) {
      const m = b.mem, k = bk(b);
      b.airborne = clamp01(N(m.air, 0));
      b.bodyY = N(m.bodyY, groundBodyY(b));
      b.alt = Math.max(0, groundBodyY(b) - b.bodyY) * b.airborne;
      // hit circles: on the road the head circle (r 26, ×1.25) at the road point under the head; none in the air
      if (b.airborne < 0.5 && !b.entering && b.mounted !== false) {   // BOSSES2 PA: no head to hit while she is on foot
        const hc = m.headCircle || (m.headCircle = { x: 0, y: 0, r: 26, mult: 1.25, head: true });
        hc.x = headX(b); hc.y = b.y; hc.r = N(drk(b).headRadius, 26) * k; hc.mult = N(drk(b).headMult, 1.25);
        if (b.hitCircles.length !== 1 || b.hitCircles[0] !== hc) { b.hitCircles.length = 0; b.hitCircles.push(hc); }
      } else if (b.hitCircles.length) b.hitCircles.length = 0;
      // the art reads these from its draw state (core copies the common fields only)
      drakonBreath(b, world);
      const s = b._s;
      if (s && typeof s === 'object') { s.bodyY = b.bodyY; s.sweepDir = b.sweepDir; s.wounded = !!b.wounded; }
    },
    defeat(b, world) { if (b.mounted !== false) sfx(world, 'dragon_roar'); b.pauseSpawns = false; },
  });

  /* ================================================================== Circe and the Lion of Aiaia (§7.6) */
  /** Lion Pounce, Scuttle Stomp and Triple Bite: the mount leaves its post to strike at telegraphed circles, then goes back. */
  function backToPost(b, world, run, u) {
    const hx = bHoldX(b, world);
    b.x = lerp(run.bx0, hx, smooth(u));
    b.y = lerp(run.by0, clamp(b.mem.driftY, lanes(world)[0] - 10, lanes(world)[2] + 10), smooth(u));
  }
  SPECS.circe = {
    wand_bolts: aimVolleySpec({}),
    lion_pounce: {
      exclusive: true, moves: true,
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), w = VW(world);
        run.C = tsec(a, 0.9); run.L = Math.max(0.2, N(a.leapSec, 0.6)); run.R = Math.max(0.5, N(a.returnSec, 1.5));
        run.tx = clamp(r.x, 30, w - 30); run.ty = clampRoadY(world, r.y, 20);
        run.rad = N(a.tele && a.tele.r, 60);
        // the landing circle stays up through the crouch and the leap
        bTele(b, world, run, { shape: 'circle', x: run.tx, y: run.ty, r: run.rad, delay: run.C + run.L });
        run.state = 'crouch';
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (run.state === 'crouch') {
          run.tel = clamp01(run.t / run.C) || 0.01; run.at = 0;
          if (run.C - run.t <= N(BR('wheelSec', 0.2), 0.2)) turnTo(b, -1, dt);
          if (run.t >= run.C) { run.state = 'leap'; run.lx0 = b.x; run.ly0 = b.y; b.facing = -1; run.tel = 0; }
          return false;
        }
        if (run.state === 'leap') {
          const u = clamp01((run.t - run.C) / run.L);
          b.x = lerp(run.lx0, run.tx + 0.15 * bSize(b) * bk(b), u);
          b.y = lerp(run.ly0, run.ty, u);
          run.at = 0.3 * u;
          if (u >= 1) {
            strike(world, 'circle', { x: run.tx, y: run.ty, r: run.rad }, N(a.damage, 24) * bDm(b, world), run.id, { instance: run.inst, contact: true, knock: { x: -N(a.knock, 180), y: 0 } });
            fx(world, 'blow', run.tx, run.ty, { life: 0.4, r: run.rad, shape: 'circle', blow: 'claw', move: 'lion_pounce', hostile: true, ground: true });   // ANIM P2, H1
            shake(world, 0.25);
            run.state = 'back'; run.b0 = run.t; run.bx0 = b.x; run.by0 = b.y;
          }
          return false;
        }
        const u = clamp01((run.t - run.b0) / run.R);
        turnTo(b, 1, dt);
        backToPost(b, world, run, u);
        run.at = 0.3 + 0.7 * u;
        return u >= 1;
      },
    },
    kykeon_spill: lobZoneSpec({ zoneKind: 'kykeon_spill_zone', look: 'puddle', spin: 6 }),
    swine_hex: {
      noBeep: true,
      can(b, a) { return b.mem.T - N(b.mem.lastHex, -99) >= N(a.minGap, 6); },
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 1.0);
        b.mem.lastHex = b.mem.T;
        const q = { x: r.x, y: r.y, r: N(a.tele && a.tele.r, 70) };
        b.aimXY = q;   // ANIM: drawing only: where the star from her wand flies to
        bTele(b, world, run, {
          shape: 'circle', glyph: 'pig', x: q.x, y: q.y, r: q.r, delay: run.T,
          onFire: (tg, w) => {
            if (!runnerIn(w, 'circle', q)) return;
            // a pig wearing the head key for 2 s: weapons stop (Shades keep firing), Move +20% (§4.0)
            hurt(w, 0, run.id, { dot: true, instance: run.inst, status: { pig: { sec: N(a.pigSec, 2), moveBonus: N(a.moveBonus, 0.2), shadesKeepFiring: a.shadesKeepFiring !== false } } });
            const rr = runnerOf(w);
            fx(w, 'swine_hex', rr.x, rr.y - 20, { life: 0.5, r: 30 });
          },
        });
      },
      update(b, run) { run.tel = clamp01(run.t / run.T) || 0.01; if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); } return run.t >= run.T + 0.3; },
    },
    loom_snare: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), w = VW(world), L = lanes(world);
        run.T = tsec(a, 1.0);
        const Z = a.zone || {}, zs = zoneScale(b);
        const sw = N(Z.w, 190) * zs, sh = N(Z.h, 40) * zs;
        const mine = laneOf(world, r.y);
        const others = [0, 1, 2].filter(i => i !== mine);
        const pick = [mine, others[Math.floor(rnd(world, 0, others.length)) % others.length]];
        const n = Math.max(1, Math.round(N(a.strips, 2)));
        for (let i = 0; i < Math.min(n, pick.length); i++) {
          const lane = pick[i];
          const cx = clamp(r.x + rnd(world, 30, 200), sw / 2 + 10, w - sw / 2 - 10);
          const y = L[lane];
          bTele(b, world, run, {
            shape: 'stripe', x: cx + sw / 2, y, len: sw, width: sh, dir: -1, delay: run.T,
            update: (tg, dt2, wd) => { if (Z.scrollWithRoad !== false) tg.x -= scrollSpeed(wd) * dt2; },
            onFire: (tg, wd) => {
              const tick = N(Z.tick, 0.5);
              bZone(b, wd, run, {
                shape: 'rect', x: tg.x - sw / 2, y, w: sw, h: sh, life: N(Z.life, 4), tick, tickDamage: N(Z.dps, 6) * tick * bDm(b, wd),
                slow: N(Z.slow, 0.5), scrollWithRoad: Z.scrollWithRoad !== false, kind: 'loom_snare', look: 'loom',
              });
            },
          });
        }
      },
      update(b, run) { run.tel = clamp01(run.t / run.T) || 0.01; if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); } return run.t >= run.T + 0.3; },
    },
  };
  makeBoss('circe');

  /* ================================================================== Penthesilea and the Amazon Warhorse (§7.7) */
  function labrysCenter(b) { return { x: b.x, y: b.y - 40 * bk(b) }; }
  function labrysClear(L) {
    for (let i = 0; i < L.axes.length; i++) { const p = L.axes[i]; if (p) { p.dead = true; p.life = 0; } }
    L.axes.length = 0;
    if (L.ring) { cancelTg(L.ring); L.ring = null; }
  }
  /** Whirling Labrys: always on, axes circle her at r 110 (3 rad/s), 14 per touch at most every 0.5 s; a thin red ring shows the reach. */
  function labrysPost(b, world, dt) {
    const m = b.mem;
    const L = m.lab || (m.lab = { axes: [], ang: 0, cd: 0, ring: null, respawn: 0, phase: -1 });
    const on = !b.entering && !b.defeated && Array.isArray(m.list) && m.list.indexOf('whirling_labrys') >= 0;
    const a = on ? bAtk(b, 'whirling_labrys', b.phase) : null;
    if (!a) { if (L.axes.length || L.ring) labrysClear(L); return; }
    if (L.phase !== b.phase) { labrysClear(L); L.phase = b.phase; L.respawn = 0; }
    const n = Math.max(1, Math.round(N(a.axes, 2))), R = N(a.r, 110);
    L.ang += N(a.omega, 3) * dt;
    const c = labrysCenter(b);
    const tl = world && world.telegraphs;
    if (!L.ring || L.ring.done || L.ring.cancelled || (Array.isArray(tl) && typeof world.telegraph === 'function' && tl.indexOf(L.ring) < 0)) {
      L.ring = tele(world, {
        shape: 'ring', thin: true, x: c.x, y: c.y, r: R + 2, r0: R - 2, width: 4, info: true, delay: 0.01, life: 1e9,
        owner: b, boss: true, isBoss: true, attack: 'whirling_labrys', source: 'whirling_labrys', follow: b, fx: 0, fy: c.y - b.y, keepIfOwnerDies: false,
      });
    }
    L.ring.fy = c.y - b.y;
    for (let i = L.axes.length - 1; i >= 0; i--) if (!L.axes[i] || L.axes[i].dead) L.axes.splice(i, 1);
    if (L.axes.length < n) {
      L.respawn -= dt;
      if (L.respawn <= 0) {
        L.respawn = 0.5;
        while (L.axes.length < n) {
          const p = shot(world, {
            kind: 'whirling_labrys', x: c.x, y: c.y, vx: 0, vy: 0, radius: N(a.axeR, 16), damage: 0, life: Infinity, noHit: true, attached: true,
            spin: 12, owner: b, boss: true, attack: 'whirling_labrys', source: 'whirling_labrys',
          });
          L.axes.push(p);
        }
        sfx(world, 'atk_whirling_labrys');   // the axes (re)appear: their cue (an always-on attack never "starts")
      }
    }
    const r = runnerOf(world), pad = N(r.radius, 16) * 0.6;
    L.cd -= dt;
    for (let i = 0; i < L.axes.length; i++) {
      const p = L.axes[i], ang = L.ang + i * TAU / Math.max(1, L.axes.length);
      p.x = c.x + Math.cos(ang) * R; p.y = c.y + Math.sin(ang) * R;
      p.px = p.x; p.py = p.y;
      if (L.cd <= 0) {
        const ar = N(a.axeR, 16);
        if (dist(p.x, p.y, r.x, r.y) <= ar + pad || dist(p.x, p.y, r.x, r.y - 24) <= ar + 12) {
          const res = hurt(world, N(a.damage, 14) * bDm(b, world), 'whirling_labrys', { kind: 'whirling_labrys' });
          if (landed(res)) { L.cd = N(a.tick, 0.5); sfx(world, 'atk_whirling_labrys'); }
        }
      }
    }
  }
  SPECS.penthesilea = {
    pelta_throw: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 0.7);
        run.y = clampRoadY(world, r.y, 10);
        run.x0 = frontX(b);
        run.range = N(a.range, 380);
        run.wd = 2 * N(a.r, 18);
        bTele(b, world, run, { shape: 'line', x: run.x0, y: run.y, x2: run.x0 - run.range, y2: run.y, width: run.wd, delay: run.T });
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          const sp = N(a.speed, 650), x0 = run.x0, range = run.range;
          run.hold = bInfo(b, world, run, { shape: 'line', x: x0, y: run.y, x2: x0 - range, y2: run.y, width: run.wd, delay: 0.01, life: 2 * range / sp + 0.2 });
          run.sh = bShot(b, world, run, {
            kind: 'pelta_throw', x: x0, y: run.y, vx: -sp, vy: 0, radius: N(a.r, 18), damage: N(a.damage, 18) * bDm(b, world), life: 2 * range / sp + 1.5,
            persist: true, spin: 15, projectile: true,
            update(q) {
              if (!q.back && q.x <= x0 - range) { q.back = true; q.vx = sp; }
              if (q.back && q.x >= frontX(b)) { q.dead = true; }
            },
          });
        }
        run.at = clamp01((run.t - run.T) / 1.2);
        if (!run.sh || run.sh.dead || run.t > run.T + 4) { if (run.hold) cancelTg(run.hold); return true; }
        return false;
      },
    },
    warhorse_charge: chargeSpec(),
    spectral_riders: laneRollSpec({ fromEdge: true }),
    queens_cry: {
      noBeep: true,
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 1.0);
        const ox = frontX(b), oy = b.y;
        run.q = { x: ox, y: oy, angle: angTo(ox, oy, r.x, r.y), spread: N(a.tele && a.tele.spread, 120) * DEG, len: N(a.tele && a.tele.r, 420) };
        bTele(b, world, run, Object.assign({ shape: 'cone', delay: run.T }, run.q));
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          bShot(b, world, run, Object.assign({ kind: 'queens_cry', vx: 0, vy: 0, radius: 1, damage: 0, life: 0.5, noHit: true, fixedAngle: true }, run.q, { r: run.q.len }));
          shake(world, 0.25);
          if (runnerIn(world, 'cone', run.q)) {
            // pushed 160 u toward the pursuers and shaken (+20% damage taken) for 3 s; no damage
            hurt(world, 0, run.id, { dot: true, instance: run.inst, knock: { x: -N(a.push, 160), y: 0 }, status: { vuln: { bonus: N(a.vuln, 0.2), sec: N(a.vulnSec, 3), kind: 'queens_cry' } } });
          }
        }
        run.at = clamp01((run.t - run.T) / 0.6);
        return run.t >= run.T + 0.6;
      },
    },
  };
  makeBoss('penthesilea', {
    post(b, world, dt) { labrysPost(b, world, dt); },
    defeat(b) { if (b.mem && b.mem.lab) labrysClear(b.mem.lab); },
  });

  /* ================================================================== Ariadne and the Minotaur (§7.8) */
  SPECS.ariadne = {
    horn_charge: chargeSpec(),
    double_charge: chargeSpec({ stripes: 2 }),
    thread_snare: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 0.8);
        const o = riderXY(b);
        run.ox = o.x; run.oy = Math.max(skyTop(world), o.y);
        run.ex = r.x; run.ey = r.y - 12;
        const self = run;
        run.tg = bTele(b, world, run, {
          shape: 'line', x: run.ox, y: run.oy, x2: run.ex, y2: run.ey, width: 14, delay: run.T,
          update(tg) {
            const rr = runnerOf(world), o2 = riderXY(b);
            self.ox = o2.x; self.oy = Math.max(skyTop(world), o2.y);
            if (self.t < self.T - 0.3) { self.ex = rr.x; self.ey = rr.y - 12; }
            tg.x = self.ox; tg.y = self.oy; tg.x2 = self.ex; tg.y2 = self.ey;
          },
        });
        run.state = 'aim';
      },
      update(b, run, dt, world) {
        const a = run.a, r = runnerOf(world);
        if (run.state === 'aim') {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.tel = 0;
          const onLine = segDist2(r.x, r.y - 12, run.ox, run.oy, run.ex, run.ey) <= Math.pow(7 + N(r.radius, 16), 2);
          if (!onLine) { fx(world, 'miss', run.ex, run.ey, { life: 0.3 }); run.state = 'miss'; run.m0 = run.t; return false; }
          // bound: at most 90 u from where they stood for 1.5 s, 6 dps; shooting the knot cuts it
          run.state = 'bound'; run.b0 = run.t;
          run.ax = r.x; run.ay = r.y;
          run.B = Math.max(0.2, N(a.bindSec, 1.5));
          const hp = N(a.knotHp, 30) * diffHp(world);
          const self = run;
          const pR = { x: run.ox, y: run.oy }, pQ = { x: r.x, y: r.y - 14 };
          run.knot = bShot(b, world, run, {
            kind: 'thread_snare', x: (pR.x + pQ.x) / 2, y: (pR.y + pQ.y) / 2, vx: 0, vy: 0, radius: N(a.knotR, 10), damage: 0, life: run.B + 0.1,
            noHit: true, shootable: true, hp, maxHp: hp, attached: true, points: [pR, pQ],
            update(q, dt2, wd) {
              const o2 = riderXY(b), rr = runnerOf(wd);
              pR.x = o2.x; pR.y = Math.max(skyTop(wd), o2.y); pQ.x = rr.x; pQ.y = rr.y - 14;
              q.x = (pR.x + pQ.x) / 2; q.y = (pR.y + pQ.y) / 2; q.vx = 0; q.vy = 0;
              shootCheck(q, wd);
            },
            onBreak() { self.cut = true; },
          });
          hurt(world, 0, run.id, { dot: true, instance: run.inst, status: { leash: { sec: run.B, x: run.ax, y: run.ay, r: N(a.leash, 90) } } });
          addDot(world, run.id, N(a.dps, 6) * bDm(b, world), run.B, run.inst + ':thread', 'thread', () => self.cut || self.done);
          return false;
        }
        if (run.state === 'miss') { run.at = clamp01((run.t - run.m0) / 0.3); return run.t - run.m0 >= 0.3; }
        // bound
        const bt = run.t - run.b0;
        run.at = clamp01(bt / run.B);
        if (run.cut || bt >= run.B) {
          if (run.knot) { run.knot.dead = true; run.knot.life = 0; }
          if (run.cut) fx(world, 'spark', r.x, r.y - 30, { life: 0.3, r: 14 });
          return true;
        }
        const dx = r.x - run.ax, dy = r.y - run.ay, d = Math.sqrt(dx * dx + dy * dy), lim = N(a.leash, 90);
        if (d > lim && d > 0) {
          const over = d - lim, k = Math.min(900, over * 14);
          hurt(world, 0, run.id, { dot: true, instance: run.inst, knock: { x: -dx / d * k * dt, y: -dy / d * k * dt } });
        }
        return false;
      },
    },
    star_shards: {
      start(b, run, world) {
        const a = run.a, o = riderXY(b);
        run.T = Math.max(minTele(), N(a.tele && a.tele.sec, N(a.glowSec, 0.6)));
        run.cx = o.x; run.cy = o.y - 20 * bk(b);
        bTele(b, world, run, { shape: 'circle', x: run.cx, y: run.cy, r: N(a.tele && a.tele.r, 30), delay: run.T, follow: b, fx: run.cx - b.x, fy: run.cy - b.y });
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          const o = riderXY(b), cx = o.x, cy = o.y - 20 * bk(b);
          const n = Math.max(1, Math.round(N(a.count, 10))) + volleyAdd(b), sp = N(a.speed, 300), a0 = rnd(world, 0, TAU / n);
          for (let i = 0; i < n; i++) {
            const ang = a0 + i * TAU / n;
            bShot(b, world, run, { kind: 'star_shards', x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, radius: N(a.r, 6), damage: N(a.damage, 8) * bDm(b, world), life: 4, spin: 8, projectile: true });
          }
        }
        run.at = clamp01((run.t - run.T) / 0.4);
        return run.t >= run.T + 0.4;
      },
    },
    labyrinth_walls: {
      start(b, run, world) {
        const a = run.a, w = VW(world), L = lanes(world), lh = laneH(world);
        run.T = tsec(a, 1.2);
        const scroll = Math.max(40, scrollSpeed(world));
        const g0 = rng(world) < 0.5 ? 0 : 2;
        const nW = Math.max(1, Math.round(N(a.walls, 2)));
        run.walls = [];
        for (let i = 0; i < nW; i++) {
          const gap = i % 2 === 0 ? g0 : 2 - g0;
          const cov = [0, 1, 2].filter(q => q !== gap);
          const delay = run.T + i * N(a.wallGap, 260) / scroll;
          const wall = { i, cov, y: (L[cov[0]] + L[cov[1]]) / 2, h: Math.abs(L[cov[1]] - L[cov[0]]) + lh, delay, spawned: false };
          run.walls.push(wall);
          for (let j = 0; j < cov.length; j++) {
            const tg = bTele(b, world, run, { shape: 'lane', lane: cov[j], x: w + 10, y: L[cov[j]], len: 150, dir: -1, delay });
            if (j === 0) tg.onFire = (q, wd) => { spawnWall(b, wd, run, wall); };
          }
        }
      },
      update(b, run) {
        run.tel = clamp01(run.t / run.T) || 0.01;
        if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.4); }
        return run.walls.every(q => q.spawned) && run.t >= run.T + 0.4;
      },
    },
  };
  /** A stone wall segment over 2 lanes: scrolls with the road, 15 + push 120 on touch, breakable (120 HP × H(D)). */
  function spawnWall(b, world, run, wall) {
    if (wall.spawned) return;
    wall.spawned = true;
    const a = run.a, w = VW(world);
    const hp = N(a.wallHp, 120) * diffHp(world);
    const scroll = Math.max(40, scrollSpeed(world));
    const ww = 36;
    bShot(b, world, run, {
      kind: 'labyrinth_walls', x: w + ww / 2, y: wall.y, vx: 0, vy: 0, w: ww, h: wall.h, width: ww, height: wall.h, radius: ww / 2,
      damage: 0, life: (w + 260) / scroll + 3, noHit: true, scrollWithRoad: a.scrollWithRoad !== false, shootable: true, hp, maxHp: hp, fixedAngle: true, angle: 0,
      update(q, dt, wd) {
        q._cd = N(q._cd, 0) - dt;
        shootCheck(q, wd);
        if (q.dead || q._cd > 0) return;
        const r = runnerOf(wd), pad = N(r.radius, 16) * 0.6;
        if (Math.abs(r.x - q.x) <= q.w / 2 + pad && Math.abs(r.y - q.y) <= q.h / 2 + pad) {
          const res = hurt(wd, N(a.damage, 15) * bDm(b, wd), 'labyrinth_walls', { contact: true, knock: { x: -N(a.push, 120), y: 0 }, instance: run.inst + ':w' + wall.i, kind: 'labyrinth_walls' });
          if (res !== null) q._cd = 0.5;
        }
      },
      onBreak(q, wd) { fx(wd, 'explosion', q.x, q.y, { life: 0.5, r: 40, color: '#9A8A70' }); },
    });
  }
  makeBoss('ariadne');

  /* ================================================================== Pandora and the Jar of Ills (§7.9) */
  const LID_GLOW = { plague_rain: '#8FA67A', frost_breath: '#BFE3FF', chaos_spirits: '#9B6BD6' };
  SPECS.pandora = {
    jar_wisps: {
      start(b, run, world) {
        const a = run.a;
        run.T = Math.max(minTele(), N(a.glowSec, 0.6));
        homingVolley(b, world, run, a, Math.max(1, Math.round(N(a.count, 4))) + homingAdd(b), riderXY(b));
      },
      update(b, run) { run.tel = clamp01(run.t / run.T) || 0.01; if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); } return run.t >= run.T + 0.3; },
    },
    woe_swarm: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), Z = a.zone || {};
        run.T = tsec(a, 1.0);
        const x = r.x, y = r.y, R = N(a.tele && a.tele.r, 70);
        bTele(b, world, run, {
          shape: 'circle', x, y, r: R, delay: run.T,
          onFire: (tg, wd) => {
            bZone(b, wd, run, { shape: 'circle', x, y, r: N(Z.r, R) * zoneScale(b), life: N(Z.life, 3), tick: N(Z.tick, 0.5), tickDamage: N(Z.tickDamage, 6) * bDm(b, wd), kind: 'woe_swarm', look: 'woe' });
          },
        });
      },
      update(b, run) { run.tel = clamp01(run.t / run.T) || 0.01; if (run.t >= run.T) { run.tel = 0; run.at = clamp01((run.t - run.T) / 0.3); } return run.t >= run.T + 0.3; },
    },
    scuttle_stomp: {
      exclusive: true, moves: true,
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), L = lanes(world), w = VW(world);
        run.T = tsec(a, 0.9); run.R = Math.max(0.5, N(a.returnSec, 1.5));
        const ly = L[laneOf(world, r.y)], gap = N(a.gap, 100);
        run.rad = N(a.tele && a.tele.r, 50);
        const n = Math.max(1, Math.round(N(a.stomps, 2)));
        run.cs = [];
        for (let i = 0; i < n; i++) run.cs.push({ x: clamp(r.x + (i - (n - 1) / 2) * gap, 30, w - 30), y: ly });
        for (let i = 0; i < run.cs.length; i++) bTele(b, world, run, { shape: 'circle', x: run.cs[i].x, y: run.cs[i].y, r: run.rad, delay: run.T });
        const maxX = Math.max.apply(null, run.cs.map(q => q.x));
        run.tx = maxX + 0.36 * bSize(b) * bk(b); run.ty = ly;
        run.x0 = b.x; run.y0 = b.y;
        run.state = 'in';
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (run.state === 'in') {
          const u = clamp01(run.t / run.T);
          run.tel = u || 0.01; run.at = 0;
          b.x = lerp(run.x0, run.tx, smooth(u)); b.y = lerp(run.y0, run.ty, smooth(u));
          if (u >= 1) {
            for (let i = 0; i < run.cs.length; i++) {
              strike(world, 'circle', { x: run.cs[i].x, y: run.cs[i].y, r: run.rad }, N(a.damage, 20) * bDm(b, world), run.id, { instance: run.inst, contact: true });
              fx(world, 'dust', run.cs[i].x, run.cs[i].y, { life: 0.4, r: run.rad });
            }
            shake(world, 0.2);
            run.state = 'stomp'; run.s0 = run.t; run.tel = 0;
          }
          return false;
        }
        if (run.state === 'stomp') {
          const u = clamp01((run.t - run.s0) / 0.3);
          run.at = 0.35 * u;
          if (u >= 1) { run.state = 'back'; run.b0 = run.t; run.bx0 = b.x; run.by0 = b.y; }
          return false;
        }
        const u = clamp01((run.t - run.b0) / run.R);
        backToPost(b, world, run, u);
        run.at = 0.35 + 0.65 * u;
        return u >= 1;
      },
    },
    lift_the_lid: {
      start(b, run, world) {
        const a = run.a, m = b.mem;
        run.G = Math.max(minTele(), N(a.glowSec, 1.0));
        const effs = Object.keys(a.effects || { plague_rain: 1, frost_breath: 1, chaos_spirits: 1 });
        const pool = a.noRepeat === false ? effs : effs.filter(e => e !== m.lastLid);
        run.eff = pool.length ? pool[Math.floor(rnd(world, 0, pool.length)) % pool.length] : effs[0];
        m.lastLid = run.eff;
        run.E = (a.effects && a.effects[run.eff]) || {};
        const o = riderXY(b);
        bInfo(b, world, run, { shape: 'circle', x: o.x, y: o.y + 20 * bk(b), r: 26, color: run.E.glow || LID_GLOW[run.eff] || '#FF3D7F', delay: run.G, follow: b, fx: o.x - b.x, fy: o.y + 20 * bk(b) - b.y, glow: run.eff });
        run.started = false;
      },
      update(b, run, dt, world) {
        const E = run.E;
        if (!run.started) {
          run.tel = clamp01(run.t / run.G) || 0.01;
          if (run.t < run.G) return false;
          run.started = true;
          run.effT = lidEffect(b, world, run, run.eff, E);
        }
        const s = run.t - run.G;
        run.tel = s < run.effT - 0.3 ? 0.99 : 0;
        run.at = clamp01(s / Math.max(0.1, run.effT));
        return s >= run.effT;
      },
    },
  };
  /** One of the lid's three ills; returns how long it runs before the attack ends. */
  function lidEffect(b, world, run, eff, E) {
    const r = runnerOf(world), w = VW(world);
    if (eff === 'plague_rain') {
      const T = tsec(E, 1.0), n = Math.max(1, Math.round(N(E.drops, 10))), spread = N(E.spread, 160), R = N(E.tele && E.tele.r, 30);
      const dmg = N(E.damage, 12) * bDm(b, world);
      for (let i = 0; i < n; i++) {
        const d = i === 0 ? 0 : Math.sqrt(rng(world)) * spread, ang = rnd(world, 0, TAU);
        const x = clamp(r.x + Math.cos(ang) * d, 20, w - 20), y = clampRoadY(world, r.y + Math.sin(ang) * d * 0.6, 10);
        lob(b, world, run, 'plague_rain', x + rnd(world, -30, 30), y - 420, x, y, T, 0, { spin: 0, sky: true });
        bTele(b, world, run, {
          shape: 'circle', x, y, r: R, delay: T, attack: 'lift_the_lid', source: 'plague_rain',
          onFire: (tg, wd) => { strike(wd, 'circle', { x, y, r: R }, dmg, 'plague_rain', { instance: run.inst }); fx(wd, 'splash', x, y, { life: 0.3, r: R, hostile: true, mat: 'liquid' }); },
        });
      }
      return T + 0.2;
    }
    if (eff === 'frost_breath') {
      const T = tsec(E, 1.0), ox = frontX(b), oy = b.y;
      const q = { x: ox, y: oy, angle: angTo(ox, oy, r.x, r.y), spread: N(E.tele && E.tele.spread, 50) * DEG, len: N(E.tele && E.tele.r, 420) * zoneScale(b) };
      bTele(b, world, run, Object.assign({
        shape: 'cone', delay: T, source: 'frost_breath',
        onFire: (tg, wd) => {
          bShot(b, wd, run, Object.assign({ kind: 'frost_breath', vx: 0, vy: 0, radius: 1, damage: 0, life: 0.5, noHit: true, fixedAngle: true }, q, { r: q.len }));
          strike(wd, 'cone', q, N(E.damage, 10) * bDm(b, wd), 'frost_breath', { instance: run.inst, status: { slow: { frac: N(E.slow, 0.5), sec: N(E.slowSec, 2) }, frost: { sec: N(E.slowSec, 2) } } });
        },
      }, q));
      return T + 0.4;
    }
    const n = Math.max(1, Math.round(N(E.count, 4))) + homingAdd(b);
    const sub = { id: run.id, own: run.own, shots: run.shots, inst: run.inst };
    homingVolley(b, world, Object.assign(sub, { id: 'chaos_spirits' }), E, n, riderXY(b));
    return Math.max(minTele(), N(E.glowSec, 0.6)) + 0.2;
  }
  makeBoss('pandora');

  /* ================================================================== Orpheus and Cerberus (§7.10) */
  SPECS.orpheus = {
    note_ring: {
      start(b, run, world) {
        const a = run.a, o = riderXY(b);
        run.G = Math.max(minTele(), N(a.glowSec, 0.6));
        bInfo(b, world, run, { shape: 'glow', x: o.x, y: o.y, r: 18, delay: run.G, follow: b, fx: o.x - b.x, fy: o.y - b.y });
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.G) || 0.01;
          if (run.t < run.G) return false;
          run.fired = true; run.tel = 0;
          gapRing(b, world, run, a, 'note_ring');
        }
        run.at = clamp01((run.t - run.G) / 0.4);
        return run.t >= run.G + 0.4;
      },
    },
    triple_bite: {
      exclusive: true, moves: true,
      start(b, run, world) {
        const a = run.a, r = runnerOf(world), w = VW(world);
        run.C = tsec(a, 0.9); run.Lg = 0.3; run.gap = N(a.snapGap, 0.2); run.R = Math.max(0.5, N(a.returnSec, 1.5));
        run.tx = clamp(r.x, 80, w - 80); run.ty = clampRoadY(world, r.y, 20);
        run.rad = N(a.tele && a.tele.r, 45);
        const offs = (Array.isArray(a.offsets) ? a.offsets.slice() : [-70, 0, 70]).sort((p, q) => q - p);
        const dmg = N(a.damage, 20) * bDm(b, world);
        for (let i = 0; i < offs.length; i++) {
          const x = run.tx + offs[i], y = run.ty, rad = run.rad;
          bTele(b, world, run, {
            shape: 'circle', x, y, r: rad, delay: run.C + run.Lg + i * run.gap,
            onFire: (tg, wd) => { strike(wd, 'circle', { x, y, r: rad }, dmg, run.id, { instance: run.inst, contact: true }); fx(wd, 'bite', x, y - 10, { life: 0.25, r: rad }); },
          });
        }
        run.n = offs.length;
        run.jx = run.tx + Math.max(0, offs[0]) + 0.3 * bSize(b) * bk(b);
        run.state = 'crouch';
      },
      update(b, run, dt, world) {
        if (run.state === 'crouch') {
          run.tel = clamp01(run.t / run.C) || 0.01; run.at = 0;
          if (run.C - run.t <= N(BR('wheelSec', 0.2), 0.2)) turnTo(b, -1, dt);
          if (run.t >= run.C) { run.state = 'lunge'; run.lx0 = b.x; run.ly0 = b.y; b.facing = -1; run.tel = 0; }
          return false;
        }
        const s = run.t - run.C;
        const bites = run.gap * Math.max(1, run.n);
        if (run.state === 'lunge') {
          const u = clamp01(s / run.Lg);
          b.x = lerp(run.lx0, run.jx, smooth(u)); b.y = lerp(run.ly0, run.ty, smooth(u));
          run.at = 0.12 * u;
          if (u >= 1) run.state = 'bite';
          return false;
        }
        if (run.state === 'bite') {
          const u = clamp01((s - run.Lg) / bites);
          run.at = 0.12 + 0.24 * u;
          if (u >= 1) { run.state = 'back'; run.b0 = run.t; run.bx0 = b.x; run.by0 = b.y; }
          return false;
        }
        const u = clamp01((run.t - run.b0) / run.R);
        turnTo(b, 1, dt);
        backToPost(b, world, run, u);
        run.at = 0.36 + 0.64 * u;
        return u >= 1;
      },
    },
    skipping_note: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 0.8);
        run.y = clampRoadY(world, r.y, 25);
        run.x0 = frontX(b);
        bTele(b, world, run, { shape: 'stripe', x: run.x0, y: run.y, len: run.x0 + 20, width: N(a.tele && a.tele.width, 50), dir: -1, delay: run.T });
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          const sp = N(a.speed, 600), every = Math.max(20, N(a.every, 120)), R = N(a.blastR, 50), dmg = N(a.damage, 14) * bDm(b, world);
          run.note = bShot(b, world, run, {
            kind: 'skipping_note', x: run.x0, y: run.y, vx: -sp, vy: 0, radius: 10, damage: 0, life: (run.x0 + 80) / sp, noHit: true,
            update(q, dt2, wd) {
              q.trav = N(q.trav, 0) + sp * dt2;
              q.next = N(q.next, every);
              while (q.trav >= q.next) {
                q.next += every;
                const bx = q.x - sp * dt2 * 0.5, by = q.y;
                strike(wd, 'circle', { x: bx, y: by, r: R }, dmg, run.id, { instance: run.inst });
                bShot(b, wd, run, { kind: 'skipping_note_burst', x: bx, y: by, vx: 0, vy: 0, radius: R, r: R, damage: 0, life: 0.25, noHit: true });
              }
            },
          });
        }
        run.at = clamp01((run.t - run.T) / 1.0);
        return !run.note || run.note.dead || run.t > run.T + 4;
      },
    },
    dirge_cone: {
      start(b, run, world) {
        const a = run.a, r = runnerOf(world);
        run.T = tsec(a, 1.0);
        const ox = frontX(b), oy = b.y;
        run.q = { x: ox, y: oy, angle: angTo(ox, oy, r.x, r.y), spread: N(a.tele && a.tele.spread, 26) * DEG, len: N(a.tele && a.tele.r, 420) };
        bTele(b, world, run, Object.assign({ shape: 'cone', delay: run.T }, run.q));
        run.fired = false;
      },
      update(b, run, dt, world) {
        const a = run.a;
        if (!run.fired) {
          run.tel = clamp01(run.t / run.T) || 0.01;
          if (run.t < run.T) return false;
          run.fired = true; run.tel = 0;
          const Z = a.zone || {}, zs = zoneScale(b);
          const len = N(Z.r, run.q.len) * zs, spr = N(Z.spread, 26) * DEG;
          const rate = N(Z.sweepDegPerSec, 30) * DEG;
          const off0 = angNorm(run.q.angle - Math.PI);
          const st = { off: off0, dir: rng(world) < 0.5 ? -1 : 1 };
          bZone(b, world, run, {
            shape: 'cone', x: run.q.x, y: run.q.y, angle: run.q.angle, spread: spr, len, r: len, life: N(Z.life, 4), tick: N(Z.tick, 0.5),
            tickDamage: N(Z.tickDamage, 8) * bDm(b, world), slow: N(Z.slow, 0.3), kind: 'dirge_cone', look: 'dirge', low: false,   // a wall of song, not a ground puddle: no jump clears it
            update(z, dt2, wd) {
              // sweeps up and down the road band at 30°/s, following Orpheus
              if (!b.defeated && !b.dead) { z.x = frontX(b); z.y = b.y; }
              const reach = 300;
              const oT = angNorm(angTo(z.x, z.y, z.x - reach, roadTop(wd) + 8) - Math.PI);
              const oB = angNorm(angTo(z.x, z.y, z.x - reach, roadBot(wd) - 8) - Math.PI);
              const lo = Math.min(oT, oB), hi = Math.max(oT, oB);
              st.off += st.dir * rate * dt2;
              if (st.off > hi) { st.off = hi; st.dir = -1; } else if (st.off < lo) { st.off = lo; st.dir = 1; }
              z.angle = Math.PI + st.off;
            },
          });
        }
        run.at = clamp01((run.t - run.T) / 0.5);
        return run.t >= run.T + 0.5;
      },
    },
    // Gate Howl (PLAYTEST2 §9.2): three expanding howl rings with gaps; no hounds
    gate_howl: {
      start(b, run, world) {
        const a = run.a, o = riderXY(b);
        run.G = Math.max(minTele(), N(a.glowSec, 0.6)); run.n = Math.max(1, Math.round(N(a.howls, 3))); run.howl = 0;
        bInfo(b, world, run, { shape: 'glow', x: o.x, y: o.y, r: 24, delay: run.G, follow: b, fx: o.x - b.x, fy: o.y - b.y });
      },
      update(b, run, dt, world) {
        const a = run.a, gap = Math.max(0.3, N(a.howlGap, 0.7));
        run.tel = run.t < run.G ? clamp01(run.t / run.G) || 0.01 : 0;
        while (run.howl < run.n && run.t >= run.G + run.howl * gap) {
          const o = riderXY(b);
          fx(world, 'gate_howl', o.x - 30 * bk(b), o.y + 30 * bk(b), { life: 0.6, r: 90 });
          gapRing(b, world, run, a, 'note_ring');
          run.howl++;
        }
        run.at = clamp01((run.t - run.G) / (gap * run.n));
        return run.howl >= run.n && run.t >= run.G + (run.n - 1) * gap + 0.4;
      },
    },
  };
  makeBoss('orpheus');

  /* ================================================================== Ares, Lord of War: the final boss of the first world (PLAYTEST3 C3) */
  // his moves are all duel shapes (MELEE_SPEC, CHAIN_SPEC) and his phase entries come from the data (ENTRY_SPEC)
  makeBoss('ares');
  // the final bosses of the later worlds (WORLDS C), built the same way: LANES_SPEC and VEIL_SPEC are theirs
  makeBoss('hades');
  makeBoss('poseidon');
  makeBoss('zeus');

  /* ================================================================== exports */
  G.FOES_KIT = { SPECS, BOSSES, BLOW, RIDER_AT, makeBoss, MELEE_SPEC, CHAIN_SPEC, LANES_SPEC, linkStart, linkStep,
    laneWarn, laneShow, mkDm, duelAim, duelTele, duelHit, duelImpact, duelMinGap, blowFx,
    lob, bTele, bInfo, bShot, bZone, bRing, strike, impactMark, spaced, cancelTg, startRun, asked, isAsked, bAtk, bDm, bHoldX, bRad, bHalf, bossDef, riderXY, frontX, tsec, minTele,
    runnerOf, runnerIn, inShape, hurt, fx, sfx, shake, scrollSpeed, laneOf, lanes, laneH, roadTop, roadBot, VW, phasesOf,
    angTo, dist, approach, smooth, lerp, clamp, clamp01, rng, rnd, N, DEG, TAU };
  G.FOES_IMPL = FOES;
  G.BOSSES_IMPL = BOSSES;
})();
