/* Betrayer's Chariot: weapons.js
 * Owner: weapons builder. Plain browser JS, no modules.
 *
 * G.WEAPONS_IMPL : how every weapon (36) and every Apotheosis (9) fires and behaves (DESIGN §4, archetypes §4.0).
 *                  One entry per weapon id and per Apotheosis id; an Apotheosis id maps to the SAME object as its
 *                  base weapon (DESIGN §4.0: "reuses its base weapon's entry, driven by an extra parameter block").
 * G.ABILITIES_IMPL: every runner's active ability ({use, update, autoWanted}) and every trait ({passive, update}).
 *
 * Written against CONTRACT.md's world API and Projectile shape. Numbers come from w.stats (G.DATA.WEAPONS level
 * rows, Apotheosis merged) and G.DATA.ABILITIES / TRAITS; this file holds behaviour, not balance.
 *
 * How the work is split with core:
 * - Travelling shots (straight, homing, boomerang, ricochet, radial, sweeps, orbiting objects, notes, wisps, spears)
 *   are ordinary projectiles with a real `damage`: core collides them and applies damage, status and knock, then
 *   calls p.onHit. Extras (pig chance, ricochet, Tempo crits, ×2.5 versus elites) happen in onHit.
 * - Shapes the circle collider cannot express (zones with typed poison/burn ticks, pulses that hit each enemy once
 *   with outward knock, cones, strips, tethers, squares, bursts) do their own hits with world.damage() from the
 *   projectile's update hook. Their projectile is a visual carrier: damage 0, `noHit: true` (core.js skips its
 *   collision; `noCollide` is set too, for older drafts).
 *
 * Extension members used IF core provides them (each has a fallback, so nothing breaks without them):
 *   projectile fields : noHit / noCollide (core: skip enemy collision), selfSteer (core: skip built-in homing/returns
 *                       steering; p.update sets vx/vy), source (weapon id for bossMult), type ('poison'|'burn'),
 *                       bonusXp (extra small XP shards on a kill), fading/noDamage (core sets during fade-out)
 *   damage() opts     : type + dot ('burn'|'poison'), ally (a summon's hit), bonusXp, bonusCoins, pig, statusOnly;
 *                       status.pig (core turns the enemy into a pig),
 *                       status.slow.mult = slow fraction (0.4 = 40% slower), status.vuln {kind, bonus, sec} for every
 *                       vulnerability kind except Hunter's Mark (status.mark), status.charm.kinMult
 *   world members     : enemyShots[] (live hostile projectiles), pig(e, opts), applyStatus(e, status, opts),
 *                       push(e, kx, ky), dropCoins(x, y, n) | addPickup({kind, x, y, value}), reelPickups(x, y, r),
 *                       pickups[], metRunners[], level, scrollSpeed (u/s), dangerAt(x, y), inHandoff
 *   runner members    : traitFx {projDamageTakenMult, dodgeChance, pigCoinBonus, damageBonus, firstLevelUpCards,
 *                       summonKillXp, tempoEvery}, invuln (seconds), surging / unclamped (Charge of the Amazons)
 */
window.G = window.G || {};
(() => {
  'use strict';

  const IMPL = {};
  const AB = {};
  const ERRORS = [];
  const WARNED = Object.create(null);
  let STRICT = false;

  function report(tag, e) {
    if (ERRORS.length < 100) ERRORS.push(tag + ': ' + (e && e.message ? e.message : String(e)));
    if (!WARNED[tag]) {
      WARNED[tag] = 1;
      try { console.warn('[weapons.js] ' + tag, e); } catch (e2) { /* no console */ }
    }
  }
  function guard(tag, fn, dflt) {
    try { return fn(); } catch (e) { report(tag, e); if (STRICT) throw e; return dflt; }
  }

  try {

  /* ------------------------------------------------------------------ */
  /* Constants and ids                                                   */
  /* ------------------------------------------------------------------ */
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const BIG = 1e9;
  const LOB_G = 1100;
  const EMPTY = [];
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  const WEAPON_IDS = [
    'nemean_club', 'hoplite_javelin', 'olympic_discus', 'hoplon_bash',
    'robe_of_nessus', 'hydra_darts', 'centaur_blood', 'pyre_of_oeta',
    'calydonian_bow', 'boar_tusk_spear', 'golden_apples', 'hunters_mark',
    'dragon_teeth', 'hecates_bolt', 'cauldron_splash', 'fleece_ward',
    'swine_wand', 'kykeon_goblet', 'loom_threads', 'moly_bloom',
    'labrys_whirl', 'pelta_rush', 'amazon_riders', 'war_cry',
    'red_thread', 'corona_burst', 'ghost_bull', 'dionysus_vine',
    'jar_of_ills', 'swarm_of_woes', 'borrowed_gift', 'hopes_light',
    'lyre_pulse', 'skipping_song', 'lament', 'echo_choir',
  ];
  const EVO_BASE = {
    twelve_labours: 'nemean_club', shirt_of_fire: 'robe_of_nessus', bow_of_the_moon: 'calydonian_bow',
    army_of_colchis: 'dragon_teeth', aeaean_sorcery: 'swine_wand', queens_cyclone: 'labrys_whirl',
    labyrinth_unwound: 'red_thread', all_the_gifts: 'jar_of_ills', lyre_of_the_gods: 'lyre_pulse',
  };
  const BASE_EVO = {};
  for (const k in EVO_BASE) BASE_EVO[EVO_BASE[k]] = k;
  const SLOT_A = {
    alkaios: 'nemean_club', deianira: 'robe_of_nessus', atalanta: 'calydonian_bow', medea: 'dragon_teeth',
    circe: 'swine_wand', penthesilea: 'labrys_whirl', ariadne: 'red_thread', pandora: 'jar_of_ills', orpheus: 'lyre_pulse',
  };
  const ABILITY_RUNNER = {
    nemean_roar: 'alkaios', poisoned_gift: 'deianira', swift_foot: 'atalanta', helios_serpents: 'medea',
    swinefall: 'circe', amazon_charge: 'penthesilea', labyrinth_gate: 'ariadne', open_the_lid: 'pandora',
    song_of_stillness: 'orpheus',
  };
  const TRAIT_RUNNER = {
    lion_pelt: 'alkaios', venom_bloom: 'deianira', fleetfoot: 'atalanta', witchs_bargain: 'medea',
    enchantress: 'circe', battle_queen: 'penthesilea', clew: 'ariadne', gift_bearer: 'pandora', tempo: 'orpheus',
  };
  const RUNNER_TRAIT = {};
  for (const k in TRAIT_RUNNER) RUNNER_TRAIT[TRAIT_RUNNER[k]] = k;
  const RUNNER_ABILITY = {};
  for (const k in ABILITY_RUNNER) RUNNER_ABILITY[ABILITY_RUNNER[k]] = k;

  // DESIGN numbers used only if G.DATA is missing a field (data.js wins whenever it has the value).
  const AB_DEFAULTS = {
    nemean_roar: { charge: 18, ringSec: 0.35, radius: 350, damage: 60, stun: 1.2, knock: 240, shake: 0.4 },
    poisoned_gift: { charge: 20, markSec: 6, dps: 25, jumps: 2, jumpRange: 200 },
    swift_foot: { charge: 9, distance: 220, invuln: 0.5, fireRateBonus: 1.0, fireRateSec: 2 },
    helios_serpents: { charge: 22, count: 2, radius: 120, duration: 6, damage: 30, tick: 0.4, burnDps: 8, burnSec: 3, omega: 2.5 },
    swinefall: { charge: 24, eliteDamage: 80, eliteSlow: 0.5, eliteSlowSec: 3, bossDamage: 80 },
    amazon_charge: { charge: 14, distance: 270, damage: 80, knock: 300, returnSec: 0.6, surgeSec: 0.35 },
    labyrinth_gate: { charge: 20, duration: 4, size: 200, push: 160 },
    open_the_lid: { charge: 16 },
    song_of_stillness: { charge: 20, sec: 3, vuln: 0.30 },
  };
  const LID = {
    plague_storm: { name: 'Plague Storm', damage: 60 },
    frost: { name: 'Frost', freezeSec: 3, bossSlow: 0.5, bossSlowSec: 3 },
    golden_rain: { name: 'Golden Rain', sec: 8, coins: 2 },
    hope: { name: 'Hope', healFrac: 0.40 },
    chaos: { name: 'Chaos', count: 6, damage: 40, turn: 4, speed: 320, life: 4 },
  };
  const LID_ORDER = ['plague_storm', 'frost', 'golden_rain', 'hope', 'chaos'];

  /* ------------------------------------------------------------------ */
  /* Data, view and runner access (all guarded)                          */
  /* ------------------------------------------------------------------ */
  const FALLBACK_VIEW = { w: 960, h: 540, roadTop: 300, roadBottom: 510, lanes: [335, 405, 475], laneBounds: [[300, 370], [370, 440], [440, 510]] };
  const FALLBACK_RUNNER = { id: '', x: 288, y: 405, vx: 0, vy: 0, radius: 16, hp: 1, maxHp: 1, stats: {} };

  function DATA() { return G.DATA || {}; }
  function viewOf(world) { return (world && world.view) || DATA().VIEW || FALLBACK_VIEW; }
  function viewW(world) { return num(viewOf(world).w, 960); }
  function roadTop(world) { return num(viewOf(world).roadTop, 300); }
  function roadBottom(world) { return num(viewOf(world).roadBottom, 510); }
  function laneYs(world) {
    const v = viewOf(world);
    const L = v.lanes || (DATA().VIEW && DATA().VIEW.lanes);
    return Array.isArray(L) && L.length ? L : FALLBACK_VIEW.lanes;
  }
  function laneHalf(world) {
    const v = viewOf(world);
    return num(v.laneHeight, num(DATA().VIEW && DATA().VIEW.laneHeight, 70)) / 2;
  }
  function chariotBox(world) {
    const C = DATA().CHARIOT || {};
    const w = viewW(world);
    return { x0: num(C.boxX0, 0.12) * w, x1: num(C.boxX1, 0.55) * w, y0: num(C.boxY0, 312), y1: num(C.boxY1, 500) };
  }
  function runnerOf(world) { return (world && world.runner) || FALLBACK_RUNNER; }
  function rstats(world) { return runnerOf(world).stats || {}; }
  // Blessing multipliers are final multipliers (1.10); a value that looks like a bare bonus (0.10) is read as 1 + v.
  function multOf(v) {
    if (typeof v !== 'number' || !isFinite(v) || v <= 0) return 1;
    return v < 0.5 ? 1 + v : v;
  }
  function areaM(world) { return Math.max(0.1, num(rstats(world).areaMult, 1)); }
  function cdM(world) { return Math.max(0.05, num(rstats(world).cooldownMult, 1)); }
  function countA(world) { return Math.max(0, Math.floor(num(rstats(world).countAdd, 0))); }
  function pierceA(world) { return Math.max(0, Math.floor(num(rstats(world).pierceAdd, 0))); }
  function projM(world) { return multOf(rstats(world).projSpeedMult); }
  function knockM(world) { return multOf(rstats(world).knockMult); }
  function durM(world) { return multOf(rstats(world).durationMult); }
  function critC(world) { const s = rstats(world); return clamp(num(s.critChance, num(s.crit, 0.05)), 0, 1); }
  function rnd(world) {
    if (world && typeof world.rng === 'function') { const r = world.rng(); if (typeof r === 'number' && r >= 0 && r < 1) return r; }
    return Math.random();
  }
  function nowT(world) { return num(world && world.t, 0); }
  function charLevel(world) {
    const r = runnerOf(world);
    return Math.max(1, num(world && world.level, num(r.level, num(world && world.charLevel, 1))));
  }
  /** Ability damage × (1 + 0.05 × level) (DESIGN §4.10). Applied here; core.js scales only on opts.abilityScale. */
  function abilityMult(world) {
    const f = DATA().abilityDamageMult;
    const L = charLevel(world);
    return typeof f === 'function' ? num(f(L), 1 + 0.05 * L) : 1 + 0.05 * L;
  }
  function distKm(world) { return Math.max(0, num(world && world.distance, 0)) / 1000; }
  function coinScale(world) {
    const f = DATA().coinScale;
    const km = distKm(world);
    return typeof f === 'function' ? num(f(km), 1 + 0.1 * km) : 1 + 0.1 * km;
  }
  function scrollSpeed(world) {
    if (world) {
      if (typeof world.scrollSpeed === 'number' && isFinite(world.scrollSpeed)) return Math.max(0, world.scrollSpeed);
      if (typeof world.roadScroll === 'number' && isFinite(world.roadScroll)) return Math.max(0, world.roadScroll);
      if (typeof world.roadSpeed === 'number' && isFinite(world.roadSpeed)) return Math.max(0, world.roadSpeed * 10);
    }
    const leg = Math.max(1, num(world && world.leg, 1));
    const f = DATA().scrollSpeed;
    return typeof f === 'function' ? num(f(leg), 120) : 10 * Math.min(18, 12 + 0.5 * (leg - 1));
  }
  function runnerIdOf(world) { return runnerOf(world).id || ''; }
  function traitOn(world, traitId) { return TRAIT_RUNNER[traitId] === runnerIdOf(world); }
  function tempoEvery() { const t = DATA().TRAITS && DATA().TRAITS.tempo; return Math.max(1, Math.round(num(t && t.everyNth, 4))); }
  function abilityData(id) {
    const A = DATA().ABILITIES && DATA().ABILITIES[id];
    return A || AB_DEFAULTS[id] || {};
  }
  function abNum(id, key) { const a = abilityData(id); return num(a[key], num((AB_DEFAULTS[id] || {})[key], 0)); }
  function shadeRehit() { return num(DATA().SHADES && DATA().SHADES.alwaysOnRehitMult, 1.5); }
  function shadeSummonMax() { return Math.max(1, num(DATA().SHADES && DATA().SHADES.summonMax, 1)); }

  /* ------------------------------------------------------------------ */
  /* Per-run state (keyed by the core world; a Shade's world maps to it)  */
  /* ------------------------------------------------------------------ */
  const STATE = new WeakMap();
  function rootOf(world) {
    let w = world;
    for (let i = 0; i < 6 && w && typeof w === 'object'; i++) {
      if (Object.prototype.hasOwnProperty.call(w, 'enemies')) return w;
      const p = Object.getPrototypeOf(w);
      if (!p || p === Object.prototype || Object.prototype.hasOwnProperty.call(p, 'constructor')) return w;
      w = p;
    }
    return world;
  }
  const NOWORLD = {};
  function S(world) {
    const r = (world && typeof world === 'object') ? rootOf(world) : NOWORLD;
    let s = STATE.get(r);
    if (!s) {
      s = {
        lastT: -1, deferred: [], watch: [], poisoned: new Map(), marks: [],
        fireRateFrom: 0, fireRateUntil: -1, fireRateBonus: 0,
        abilities: {}, traitT: {}, pruneT: 0, invulnReset: null,
      };
      STATE.set(r, s);
    }
    return s;
  }
  /** Once per simulation step: deferred callbacks and kill watchers. */
  function tick(world) {
    if (!world) return;
    const s = S(world);
    const t = nowT(world);
    if (s.lastT === t) return;
    s.lastT = t;
    if (s.deferred.length) {
      const due = [];
      const keep = [];
      for (const d of s.deferred) (d.at <= t ? due : keep).push(d);
      s.deferred = keep;
      for (const d of due) guard('deferred', () => d.fn(d.W || world));
    }
    if (s.watch.length) {
      const keep = [];
      for (const k of s.watch) {
        if (isDead(k.e)) guard('watch', () => k.fn(k.e, k.W || world));
        else if (t <= k.until) keep.push(k);
      }
      s.watch = keep;
    }
    if (t - s.pruneT > 1) {
      s.pruneT = t;
      for (const [e, u] of s.poisoned) if (u < t - 1.5) s.poisoned.delete(e);
      if (s.marks.length) s.marks = s.marks.filter(m => m.until > t && !isDead(m.e));
    }
    if (s.invulnReset && t >= s.invulnReset.at) {
      const r = runnerOf(world);
      if (r.invuln === true) r.invuln = false;
      s.invulnReset = null;
    }
  }
  function defer(world, delay, fn) { S(world).deferred.push({ at: nowT(world) + Math.max(0, delay), fn, W: world }); }
  function watchKill(world, e, sec, fn) { if (e) S(world).watch.push({ e, until: nowT(world) + sec, fn, W: world }); }
  function trackPoison(world, e, sec) {
    if (!e) return;
    const m = S(world).poisoned;
    const u = nowT(world) + Math.max(0.3, num(sec, 1));
    if (!(m.get(e) >= u)) m.set(e, u);
  }

  /* ------------------------------------------------------------------ */
  /* Enemy helpers and targeting (DESIGN §4.0 targeting keywords)        */
  /* ------------------------------------------------------------------ */
  function isDead(e) { return !e || e.dead === true || !(e.hp > 0); }
  function alive(e) { return !isDead(e); }
  function hasStatus(e, k) {
    const s = e && e.status;
    if (!s) return false;
    const v = s[k];
    if (!v) return false;
    if (typeof v === 'number') return v > 0;
    if (typeof v === 'object') {
      const f = ['sec', 'left', 'timeLeft', 'remaining', 'time', 't'];
      for (let i = 0; i < f.length; i++) if (typeof v[f[i]] === 'number') return v[f[i]] > 0;
      return true;
    }
    return !!v;
  }
  function charmed(e) { return !!(e.charmed || hasStatus(e, 'charm')); }
  function hittable(e) {
    return alive(e) && !e.untargetable && !e.pig && !e.isPig && !e.fleeing && !e.friendly && !e.ally && !charmed(e);
  }
  function isElite(e) { return !!(e && (e.elite || e.isElite || e.kind === 'elite' || e.touched)); }
  function isRegular(e) { return !!e && !e.isBoss && !isElite(e); }
  function enemiesOf(world) { const L = world && world.enemies; return Array.isArray(L) ? L : EMPTY; }
  function eR(e) { return num(e.radius, 12); }
  function inCircle(world, x, y, r) {
    const out = [];
    const L = enemiesOf(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      const dx = e.x - x, dy = e.y - y, rr = r + eR(e);
      if (dx * dx + dy * dy <= rr * rr) out.push(e);
    }
    return out;
  }
  function inRect(world, cx, cy, hw, hh) {
    const out = [];
    const L = enemiesOf(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      const r = eR(e);
      const nx = clamp(e.x, cx - hw, cx + hw), ny = clamp(e.y, cy - hh, cy + hh);
      const dx = e.x - nx, dy = e.y - ny;
      if (dx * dx + dy * dy <= r * r) out.push(e);
    }
    return out;
  }
  function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function inCone(world, x, y, ang, half, len) {
    const out = [];
    const L = enemiesOf(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      const dx = e.x - x, dy = e.y - y;
      const d = Math.hypot(dx, dy);
      const r = eR(e);
      if (d - r > len) continue;
      if (d <= r) { out.push(e); continue; }
      const slack = Math.asin(Math.min(1, r / d));
      if (Math.abs(angDiff(Math.atan2(dy, dx), ang)) <= half + slack) out.push(e);
    }
    return out;
  }
  function nearestN(world, x, y, range, n, skip) {
    const L = enemiesOf(world);
    const arr = [];
    const r2 = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || (skip && skip.has(e))) continue;
      const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
      if (d2 <= r2) arr.push({ e, d2 });
    }
    arr.sort((a, b) => a.d2 - b.d2);
    const out = [];
    for (let i = 0; i < arr.length && out.length < n; i++) out.push(arr[i].e);
    return out;
  }
  function nearest(world, x, y, range, skip) {
    const L = enemiesOf(world);
    let best = null, bd = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || (skip && skip.has(e))) continue;
      const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
      if (d2 <= bd) { bd = d2; best = e; }
    }
    return best;
  }
  function sideNearest(world, x, y, range, dir) {
    const L = enemiesOf(world);
    let best = null, bd = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      if (dir > 0 ? !(e.x > x) : !(e.x < x)) continue;
      const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
      if (d2 <= bd) { bd = d2; best = e; }
    }
    return best;
  }
  function randomIn(world, x, y, range, skip) {
    const L = enemiesOf(world);
    const arr = [];
    const r2 = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || (skip && skip.has(e))) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy <= r2) arr.push(e);
    }
    return arr.length ? arr[Math.floor(rnd(world) * arr.length) % arr.length] : null;
  }
  function strongestN(world, x, y, range, n) {
    const L = enemiesOf(world);
    const arr = [];
    const r2 = range > 0 ? range * range : BIG;
    const w = viewW(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      if (range <= 0 && (e.x < -20 || e.x > w + 20)) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy <= r2) arr.push(e);
    }
    arr.sort((a, b) => b.hp - a.hp);
    return arr.slice(0, n);
  }
  /** DESIGN "densest": the 160 u grid cell with the most enemies within range; aimed at the centroid of that
   *  cell's enemies (inside the cell, and a better aim than its geometric centre). Returns up to k cells. */
  function densestCells(world, x, y, range, k, pred) {
    const L = enemiesOf(world);
    const cells = new Map();
    const r2 = range * range;
    const C = num(DATA().TARGETING && DATA().TARGETING.densest && DATA().TARGETING.densest.cell, 160);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || (pred && !pred(e))) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy > r2) continue;
      const key = Math.floor(e.x / C) + ',' + Math.floor(e.y / C);
      let c = cells.get(key);
      if (!c) { c = { n: 0, sx: 0, sy: 0 }; cells.set(key, c); }
      c.n++; c.sx += e.x; c.sy += e.y;
    }
    const arr = [];
    for (const c of cells.values()) {
      const cx = c.sx / c.n, cy = c.sy / c.n;
      arr.push({ x: cx, y: cy, n: c.n, d2: (cx - x) * (cx - x) + (cy - y) * (cy - y) });
    }
    arr.sort((a, b) => (b.n - a.n) || (a.d2 - b.d2));
    return arr.slice(0, Math.max(1, k));
  }
  function screenEnemies(world, pred) {
    const L = enemiesOf(world);
    const w = viewW(world);
    const out = [];
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      if (e.x < -10 || e.x > w + 10) continue;
      if (pred && !pred(e)) continue;
      out.push(e);
    }
    return out;
  }
  function countWithin(world, x, y, r, pred) {
    const L = enemiesOf(world);
    let n = 0;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || (pred && !pred(e))) continue;
      const dx = e.x - x, dy = e.y - y, rr = r + eR(e);
      if (dx * dx + dy * dy <= rr * rr) n++;
    }
    return n;
  }
  function laneOfY(world, y) {
    const L = laneYs(world);
    let best = 0, bd = BIG;
    for (let i = 0; i < L.length; i++) { const d = Math.abs(L[i] - y); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function adjacentLaneY(world, y, prefer) {
    const L = laneYs(world);
    const i = laneOfY(world, y);
    const up = i - 1 >= 0 ? L[i - 1] : null;
    const dn = i + 1 < L.length ? L[i + 1] : null;
    if (up === null) return dn;
    if (dn === null) return up;
    if (prefer) return prefer(up, dn);
    return y < L[Math.floor(L.length / 2)] ? dn : up;
  }

  /* ------------------------------------------------------------------ */
  /* Hostile shots (for blocking / erasing)                              */
  /* ------------------------------------------------------------------ */
  function hostileShots(world) {
    if (!world) return EMPTY;
    const cands = [world.enemyShots, world.enemyProjectiles, world.hostileShots, world.hostiles];
    for (let i = 0; i < cands.length; i++) if (Array.isArray(cands[i])) return cands[i];
    if (Array.isArray(world.projectiles)) return world.projectiles.filter(p => p && p.hostile);
    return EMPTY;
  }
  function shotLive(p) { return !!p && p.hostile !== false && !p.dead && !(p.life <= 0) && !p.erased; }
  function killShot(world, p, fx) {
    if (!shotLive(p)) return false;
    if (world && typeof world.removeShot === 'function') guard('removeShot', () => world.removeShot(p));
    p.life = 0; p.dead = true; p.erased = true;
    if (fx !== false) fxAdd(world, 'erase', p.x, p.y, { life: 0.25, r: 10 });
    return true;
  }
  function shotsNear(world, x, y, r) {
    const L = hostileShots(world);
    const out = [];
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (!shotLive(p)) continue;
      const rr = r + num(p.radius, 5);
      const dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy <= rr * rr) out.push(p);
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* World actions with fallbacks                                        */
  /* ------------------------------------------------------------------ */
  function fxAdd(world, kind, x, y, s) {
    if (world && typeof world.addEffect === 'function') guard('addEffect', () => world.addEffect(kind, x, y, s || {}));
  }
  function sfx(world, name, opts) {
    if (world && typeof world.sfx === 'function') guard('sfx', () => world.sfx(name, opts || {}));
  }
  function csfx(c, name, opts) {
    if (c.mute) return;
    const o = Object.assign({}, opts || {});
    if (c.shade && !c.coreShade) o.vol = num(o.vol, 1) * 0.5;
    if (c.ev) o.evolved = true;
    sfx(c.world, name, o);
  }
  function status() { return {}; }
  /** Slow status: `mult` is the slow FRACTION (0.4 = 40% slower), the reading core.js uses; core halves it on bosses. */
  function stSlow(frac, sec) { const f = clamp(frac, 0, 1); return { mult: f, frac: f, sec }; }
  /** A slow a boss should feel at full strength (DESIGN states it as the boss value): undo core's halving. */
  function stBossSlow(frac, sec) {
    const k = num(DATA().STATUS && DATA().STATUS.bossSlowFactor, 0.5);
    return stSlow(clamp(frac / Math.max(0.05, k), 0, 1), sec);
  }
  /** Adds a vulnerability to a status object (DESIGN §4.0: kinds multiply, the same kind takes the stronger, cap ×1.6).
   *  Hunter's Mark is the CONTRACT `mark` status; every other kind goes in core's per-kind `vuln` status. */
  function addVuln(st, bonus, sec, kind) {
    const b = Math.max(0, num(bonus, 0));
    if (!(b > 0)) return st;
    if (!kind || kind === 'hunters_mark' || kind === 'mark') st.mark = { mult: 1 + b, sec, kind: 'hunters_mark' };
    else st.vuln = { kind, bonus: b, mult: 1 + b, sec };
    return st;
  }
  function applyStatus(W, e, st, source) {
    if (!W || !alive(e)) return;
    if (typeof W.applyStatus === 'function') { W.applyStatus(e, st, { source }); return; }
    if (typeof W.damage === 'function') W.damage(e, 0, { status: st, source, noNumber: true, crit: false, statusOnly: true });
  }
  function pushEnemy(W, e, kx, ky, source) {
    if (!W || !alive(e)) return;
    if (typeof W.push === 'function') { W.push(e, kx, ky); return; }
    if (typeof W.damage === 'function') W.damage(e, 0, { knock: { x: kx, y: ky }, source, noNumber: true, crit: false, statusOnly: true });
  }
  function dropCoins(world, x, y, n) {
    if (!world || !(n > 0)) return;
    if (typeof world.dropCoins === 'function') { world.dropCoins(x, y, n); return; }
    if (typeof world.dropPickup === 'function') { world.dropPickup('coin', x, y, n); return; }
    if (typeof world.spawnPickup === 'function') { world.spawnPickup('coin', x, y, n); return; }
    if (typeof world.addPickup === 'function') { world.addPickup({ kind: 'coin', x, y, value: n }); return; }
    if (typeof world.addCoins === 'function') { world.addCoins(n); return; }
    const dbg = typeof window !== 'undefined' && window.__GAME_DEBUG;
    if (dbg && typeof dbg.addCoins === 'function') dbg.addCoins(n);
  }
  function pigEnemy(W, e, source, opts) {
    if (!W || !hittable(e) || !isRegular(e) || e.prop || e.isProp) return false;
    const o = Object.assign({ source }, opts || {});
    if (traitOn(W, 'enchantress')) o.coinBonus = num(DATA().TRAITS && DATA().TRAITS.enchantress && DATA().TRAITS.enchantress.coinBonus, 0.25);
    fxAdd(W, 'pig_pop', e.x, e.y - 10, { life: 0.5, r: 40 });
    sfx(W, 'pig_pop');
    if (typeof W.pig === 'function') { W.pig(e, o); return true; }
    if (typeof W.transform === 'function') { W.transform(e, 'pig', o); return true; }
    if (typeof W.damage === 'function') {
      // core.js turns an enemy into a pig through the `pig` status (kill credit, 100% coin drop, Enchantress bonus)
      W.damage(e, 0, { source, crit: false, noNumber: true, status: { pig: true } });
      if (e.pig || e.pigged || isDead(e)) return true;
      // Fallback for a core without it: a pig counts as a kill (DESIGN §4.5), so retire the enemy with kill credit.
      W.damage(e, Math.max(1, e.hp) * 4 + 50, { source, crit: false, noNumber: true, pig: true, coinChance: 1, coinBonus: o.coinBonus });
      return true;
    }
    return false;
  }
  function healRunner(world, amt) {
    if (world && typeof world.heal === 'function' && amt > 0) guard('heal', () => world.heal(amt));
  }
  function setInvuln(world, sec) {
    if (!world) return;
    if (typeof world.setInvuln === 'function') { world.setInvuln(sec); return; }
    const r = world.runner;
    if (!r) return;
    if (typeof r.invuln === 'boolean') {
      if (!r.invuln) { r.invuln = true; S(world).invulnReset = { at: nowT(world) + sec }; }
    } else {
      r.invuln = Math.max(num(r.invuln, 0), sec);
    }
  }
  function setTraitFx(world, fx) {
    const r = world && world.runner;
    if (!r) return;
    r.traitFx = Object.assign({}, fx);
  }
  function traitFxSet(world, k, v) {
    const r = world && world.runner;
    if (!r) return;
    if (!r.traitFx || typeof r.traitFx !== 'object') r.traitFx = {};
    r.traitFx[k] = v;
  }

  /* ------------------------------------------------------------------ */
  /* Weapon context                                                      */
  /* ------------------------------------------------------------------ */
  function baseIdOf(id) {
    const ev = DATA().EVOLUTIONS && DATA().EVOLUTIONS[id];
    return (ev && ev.base) || EVO_BASE[id] || id;
  }
  function evoIdOf(base) {
    const wd = DATA().WEAPONS && DATA().WEAPONS[base];
    return (wd && wd.evolution && wd.evolution.id) || BASE_EVO[base] || base;
  }
  function isEvolved(w) { return !!(w.evolved || EVO_BASE[w.id] || (DATA().EVOLUTIONS && DATA().EVOLUTIONS[w.id])); }
  function statsOf(w, base, ev) {
    const s = w.stats;
    const ok = !!s && typeof s === 'object' && typeof s.damage === 'number';
    if (ok && (!ev || s.evolved || s.params)) return s;
    const m = w.mem;
    const key = base + ':' + num(w.level, 1) + ':' + (ev ? 1 : 0);
    if (m._sk === key && m._s) return m._s;
    let f = null;
    const ws = DATA().weaponStats;
    if (typeof ws === 'function') f = guard('weaponStats', () => ws(base, num(w.level, 1), ev), null);
    if (!f && ok) f = s;
    if (!f) {
      const wd = DATA().WEAPONS && DATA().WEAPONS[base];
      f = wd && Array.isArray(wd.levels) && wd.levels.length ? Object.assign({}, wd.levels[clamp(num(w.level, 1) - 1, 0, wd.levels.length - 1)]) : { damage: 10, cooldown: 1 };
    }
    m._sk = key; m._s = f;
    return f;
  }
  function paramsOf(Sx, base, ev) {
    if (Sx && Sx.params && typeof Sx.params === 'object') return Sx.params;
    if (!ev) return {};
    const wd = DATA().WEAPONS && DATA().WEAPONS[base];
    return (wd && wd.evolution && wd.evolution.params) || {};
  }
  function l1Size(base, key) {
    const wd = DATA().WEAPONS && DATA().WEAPONS[base];
    const v = wd && wd.levels && wd.levels[0] && wd.levels[0][key];
    return v > 0 ? v : 0;
  }
  function ctx(w, world) {
    if (!w.mem || typeof w.mem !== 'object') w.mem = {};
    const base = baseIdOf(w.id);
    const ev = isEvolved(w);
    const Sx = statsOf(w, base, ev);
    const coreShade = !!(world && (world.isShade || (world.runner && world.runner.isShade)));
    const shade = !!(w.origin || w.shade || coreShade);
    const o = w.origin || runnerOf(world);
    return {
      w, world, S: Sx, P: paramsOf(Sx, base, ev), base, ev,
      kind: ev ? evoIdOf(base) : base,
      level: num(w.level, 1), o, shade, coreShade, borrowed: !!w.borrowed, mute: !!w.mute,
      am: areaM(world), cm: cdM(world), ca: countA(world), pa: pierceA(world), ps: projM(world), km: knockM(world), dm: durM(world),
      rehit: shade ? shadeRehit() : 1,
      tempo: traitOn(world, 'tempo') && !shade && !w.borrowed,
      src: base,
      hs: null,
    };
  }
  /** Hit source carried by projectiles that do their own hits. */
  function hsrc(c, extra) {
    if (!c.hs) c.hs = { W: c.world, w: c.w, id: c.src, tempo: !!c.tempo, bonusXp: 0 };
    if (extra) return Object.assign({}, c.hs, extra);
    return c.hs;
  }
  /** Ability / trait context (no weapon). */
  function actx(world, id, o) {
    return {
      w: null, world, S: {}, P: {}, base: id, ev: false, kind: id, level: 1, o: o || runnerOf(world), shade: false,
      borrowed: false, mute: false, am: 1, cm: cdM(world), ca: 0, pa: 0, ps: 1, km: knockM(world), dm: durM(world),
      rehit: 1, tempo: false, src: id, hs: null,
    };
  }
  /** Direct damage from a hit source. Returns true when the enemy was hit. */
  function hitE(hs, e, amount, o) {
    if (!hs || !hittable(e) || !(amount > 0)) return false;
    const W = hs.W;
    if (!W || typeof W.damage !== 'function') return false;
    const opts = { source: hs.id, crit: null };
    if (o) for (const k in o) if (o[k] !== undefined && k !== 'critAdd') opts[k] = o[k];
    // typed damage (poison clouds, flame auras) is damage over time to core.js: `dot` (no crit roll, no rise for
    // the Restless Dead killed by burn or poison, DOT-coloured numbers)
    if ((opts.type === 'burn' || opts.type === 'poison') && opts.dot === undefined) { opts.dot = opts.type; opts.crit = false; }
    if (hs.tempo && hs.w && !opts.dot) {
      const m = hs.w.mem || (hs.w.mem = {});
      m.tempoN = (m.tempoN | 0) + 1;
      if (m.tempoN % tempoEvery() === 0) opts.crit = true;
    } else if (o && o.critAdd > 0) {
      opts.crit = rnd(W) < critC(W) + o.critAdd;
    }
    if (hs.bonusXp && opts.bonusXp === undefined) opts.bonusXp = hs.bonusXp;
    // a summon's hit: core.js credits the kill to a summon (Witch's Bargain's shard comes from runner.traitFx)
    if (hs.ally && opts.ally === undefined) opts.ally = true;
    W.damage(e, amount, opts);
    if (opts.type === 'poison') trackPoison(W, e, 0.8);
    if (opts.status && opts.status.poison) trackPoison(W, e, num(opts.status.poison.sec, 3));
    return true;
  }
  function quiet(world, p) {
    return !!(p.fading || p.noDamage || p.dead || (world && (world.inHandoff === true || world.handoff === true || world.frozen === true)));
  }

  /* ------------------------------------------------------------------ */
  /* Projectile and ally factories                                       */
  /* ------------------------------------------------------------------ */
  function wrapHooks(p) {
    const u = p.update, h = p.onHit, x = p.onExpire;
    p.update = function (pp, dt, world) {
      pp.seenT = nowT(world);
      if (u) guard('proj.update:' + pp.kind, () => u(pp, num(dt, 1 / 60), world));
    };
    if (h) p.onHit = function (pp, e, world) { guard('proj.onHit:' + pp.kind, () => h(pp, e, world)); };
    if (x) p.onExpire = function (pp, world) { guard('proj.onExpire:' + pp.kind, () => x(pp, world)); };
    return p;
  }
  function addP(world, p) {
    if (!world || typeof world.addProjectile !== 'function') return null;
    const r = world.addProjectile(p);
    if (r === undefined || r === true) return p;
    return r || null;
  }
  function proj(c, o) {
    const p = {
      kind: c.kind, x: c.o.x, y: c.o.y, vx: 0, vy: 0, ax: 0, ay: 0,
      radius: 6, damage: 0, pierce: 0, life: 1, hostile: false, homing: 0, returns: false, bounce: 0,
      hitCooldown: BIG, status: null, knock: 0, level: c.level, evolved: c.ev, scale: 1, angle: 0, spin: 0,
      source: c.src, weapon: c.base, owner: 'player', shade: c.shade, borrowed: c.borrowed, seenT: nowT(c.world),
    };
    for (const k in o) p[k] = o[k];
    wrapHooks(p);
    return addP(c.world, p);
  }
  /** A visual carrier: drawn by core, never collided; its update does any hits. */
  function carrier(c, o) {
    return proj(c, Object.assign({ damage: 0, pierce: Infinity, hitCooldown: BIG, noHit: true, noCollide: true }, o));
  }
  function addAllyObj(world, a) {
    if (!world || typeof world.addAlly !== 'function') return null;
    const u = a.update;
    a.update = function (aa, dt, w2) {
      aa.seenT = nowT(w2);
      if (u) guard('ally.update:' + aa.kind, () => u(aa, num(dt, 1 / 60), w2));
    };
    a.seenT = nowT(world);
    const r = world.addAlly(a);
    if (r === undefined || r === true) return a;
    return r || null;
  }
  /** True while a projectile/ally we keep alive by refreshing is still being updated by core. */
  function liveRef(p, world) { return !!p && !p.dead && p.life > 0 && nowT(world) - num(p.seenT, -BIG) <= 0.12; }

  /* ------------------------------------------------------------------ */
  /* Generic archetype pieces                                            */
  /* ------------------------------------------------------------------ */

  // --- shots (straight / homing) -----------------------------------
  function markTarget(world) {
    const s = S(world);
    const t = nowT(world);
    for (let i = 0; i < s.marks.length; i++) {
      const m = s.marks[i];
      if (m.until > t && hittable(m.e)) return m.e;
    }
    return null;
  }
  function steer(p, tx, ty, turn, dt) {
    const sp = Math.hypot(p.vx, p.vy) || num(p.spd, 400);
    const cur = Math.atan2(p.vy, p.vx);
    const want = Math.atan2(ty - p.y, tx - p.x);
    const d = angDiff(want, cur);
    const step = turn * dt;
    const a = cur + clamp(d, -step, step);
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
  }
  /** Angle from a muzzle (o.x, o.y - my) to where target t will be when a shot of speed sp gets there (two-step
   *  intercept on the enemy's vx/vy); sp 0 aims at where it is now. */
  function aimAt(o, t, my, sp) {
    const mx = o.x, myy = o.y - (my || 0);
    let tx = t.x, ty = t.y;
    const vx = num(t.vx, 0), vy = num(t.vy, 0);
    if (sp > 0 && (vx || vy)) {
      for (let k = 0; k < 2; k++) {
        const tt = Math.min(1.2, Math.hypot(tx - mx, ty - myy) / sp);
        tx = t.x + vx * tt; ty = t.y + vy * tt;
      }
    }
    return Math.atan2(ty - myy, tx - mx);
  }
  function shotUpdate(p, dt, world) {
    if (p.markHome) {
      const m = markTarget(world);
      if (m) { steer(p, m.x, m.y, p.markTurn, dt); p.angle = Math.atan2(p.vy, p.vx); return; }
    }
    if (p.turn > 0) {
      let t = p.target;
      if (!hittable(t)) {
        t = p.retarget ? p.retarget(p, world) : nearest(world, p.x, p.y, 600);
        p.target = t;
      }
      if (t) steer(p, t.x, t.y, p.turn, dt);
    }
    p.angle = Math.atan2(p.vy, p.vx);
  }
  function topUp(p, e, world, frac, asCrit) {
    if (!alive(e)) return;
    const W = (p.hs && p.hs.W) || world;
    if (!W || typeof W.damage !== 'function') return;
    if (asCrit) W.damage(e, p.damage * frac * 0.5, { source: p.source, crit: true, bonusXp: p.bonusXp });
    else W.damage(e, p.damage * frac, { source: p.source, crit: null, noNumber: true, bonusXp: p.bonusXp });
  }
  function shotHitCommon(p, e, world) {
    if (p.status && p.status.poison) trackPoison(world, e, num(p.status.poison.sec, 3));
    const hs = p.hs;
    if (hs && hs.tempo && hs.w) {
      const m = hs.w.mem || (hs.w.mem = {});
      m.tempoN = (m.tempoN | 0) + 1;
      if (m.tempoN % tempoEvery() === 0) topUp(p, e, world, 1, true);
    } else if (p.wCritAdd > 0 && rnd(world) < p.wCritAdd) {
      topUp(p, e, world, 1, true);
    }
  }
  function shot(c, o) {
    const sp = o.speed;
    const p = proj(c, {
      kind: o.kind || c.kind, x: o.x, y: o.y, vx: Math.cos(o.ang) * sp, vy: Math.sin(o.ang) * sp, angle: o.ang,
      radius: o.radius, damage: o.damage, pierce: o.pierce, life: o.life, hitCooldown: o.hitCooldown || BIG,
      status: o.status || null, knock: o.knock || 0, selfSteer: !!(o.turn || o.markHome), scale: o.scale || 1,
      bonusXp: o.bonusXp || 0, homing: 0,
      update: o.update || shotUpdate,
      onHit: o.onHit ? function (pp, e, w2) { shotHitCommon(pp, e, w2); o.onHit(pp, e, w2); } : shotHitCommon,
      onExpire: o.onExpire,
    });
    if (p) {
      p.turn = o.turn || 0; p.target = o.target || null; p.spd = sp;
      p.markHome = !!o.markHome; p.markTurn = o.markTurn || 6;
      p.hs = hsrc(c); p.wCritAdd = o.critAdd || 0; p.retarget = o.retarget || null;
      if (o.extra) Object.assign(p, o.extra);
    }
    return p;
  }

  // --- boomerang -----------------------------------------------------
  function boomerang(c, o) {
    const sp = o.speed;
    const p = proj(c, {
      kind: o.kind || c.kind, x: o.x, y: o.y, vx: Math.cos(o.ang) * sp, vy: Math.sin(o.ang) * sp, angle: o.ang,
      radius: o.radius, damage: o.damage, pierce: Infinity, life: (2 * o.range) / sp + 1.6,
      returns: false, boomerang: true, selfSteer: true, hitCooldown: o.tick || 0.4, spin: o.spin || 14, status: o.status || null,
      knock: o.knock || 0, scale: o.scale || 1, update: boomerangUpdate, onHit: shotHitCommon,
    });
    if (p) {
      p.bx0 = o.x; p.by0 = o.y; p.bRange = o.range; p.bSpeed = sp; p.bPhase = 0;
      p.home = c.w && c.w.origin ? c.w.origin : null;
      p.onReturn = o.onReturn || null; p.hs = hsrc(c);
    }
    return p;
  }
  function boomerangUpdate(p, dt, world) {
    if (p.bPhase === 0) {
      const dx = p.x - p.bx0, dy = p.y - p.by0;
      const d = Math.hypot(dx, dy);
      if (d >= p.bRange) p.bPhase = 1;
      else {
        // ease out near the turn, never below 45% speed
        const f = Math.max(0.45, Math.min(1, (p.bRange - d) / (p.bRange * 0.35) + 0.25));
        const a = Math.atan2(p.vy, p.vx);
        p.vx = Math.cos(a) * p.bSpeed * f; p.vy = Math.sin(a) * p.bSpeed * f;
      }
    }
    if (p.bPhase === 1) {
      const h = p.home || runnerOf(world);
      const dx = h.x - p.x, dy = h.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 22) {
        p.bPhase = 2;
        p.life = 0;
        if (p.onReturn && !quiet(world, p)) p.onReturn(p, world, h);
        return;
      }
      const sp = p.bSpeed * 1.1;
      p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
    }
  }

  // --- lob arcs --------------------------------------------------------
  function lobVel(x0, y0, x1, y1, T) { return { vx: (x1 - x0) / T, vy: (y1 - y0) / T - 0.5 * LOB_G * T }; }
  function lob(c, o) {
    // o: tx, ty, flight, kind, onLand(p, world)
    const x0 = c.o.x, y0 = c.o.y - 14;
    const T = Math.max(0.05, o.flight);
    const v = lobVel(x0, y0, o.tx, o.ty, T);
    const p = carrier(c, {
      kind: o.kind || c.kind, x: x0, y: y0, vx: v.vx, vy: v.vy, ay: LOB_G, radius: 10, life: T + 0.5,
      angle: Math.atan2(v.vy, v.vx), spin: o.spin || 0, phase: 'flight', update: lobUpdate,
    });
    if (p) { p.age = 0; p.fl = T; p.tx = o.tx; p.ty = o.ty; p.onLand = o.onLand; p.landed = false; p.hs = hsrc(c); }
    return p;
  }
  function lobUpdate(p, dt, world) {
    p.age += dt;
    p.t01 = Math.min(1, p.age / p.fl);
    if (p.landed) return;
    if (p.age >= p.fl) {
      p.landed = true;
      p.x = p.tx; p.y = p.ty; p.vx = p.vy = p.ay = 0;
      p.life = 0;
      if (!quiet(world, p) && p.onLand) p.onLand(p, world);
    }
  }

  // --- zones (stationary areas with typed ticks) -----------------------
  function zone(c, o) {
    // o: x, y, r, dps, tick, life, type, slow, follow, followE, expireBurst {r, damage}, kind, fx
    const p = carrier(c, {
      kind: o.kind || c.kind, x: o.x, y: o.y, radius: o.r, r: o.r, life: o.life, maxLife: o.life, phase: 'zone',
      scale: o.scale || 1, update: zoneUpdate, onExpire: zoneEnd,
    });
    if (!p) return null;
    p.zDone = false;
    p.zAge = 0; p.zLife = o.life; p.zTick = Math.max(0.05, o.tick); p.zTk = p.zTick;
    p.zDmg = o.dps * o.tick; p.zType = o.type || null; p.zSlow = o.slow || 0;
    p.zFollow = !!o.follow; p.fe = o.followE || null; p.zBurst = o.expireBurst || null;
    p.zStatus = o.status || null; p.hs = o.hs || hsrc(c); p.t01 = 0; p.mute = !!c.mute;
    if (p.zFollow && !p.fe) p.fe = nearest(c.world, o.x, o.y, o.r);
    return p;
  }
  function zoneEnd(p, world) {
    if (p.zDone) return;
    p.zDone = true;
    p.life = 0;
    if (p.zBurst && !quiet(world, p)) {
      const b = p.zBurst;
      for (const e of inCircle(world, p.x, p.y, b.r)) hitE(p.hs, e, b.damage, { type: p.zType || undefined, knock: outward(p.x, p.y, e, 60) });
      fxAdd(world, b.fx || (p.kind + '_burst'), p.x, p.y, { r: b.r, life: 0.45, color: b.color });
      if (!p.mute) sfx(world, 'fire_' + p.kind, { pitch: 0.7 });
    }
  }
  function zoneUpdate(p, dt, world) {
    if (p.zDone) return;
    p.zAge += dt;
    p.t01 = Math.min(1, p.zAge / p.zLife);
    if (p.zAge >= p.zLife) { zoneEnd(p, world); return; }
    if (p.zFollow && p.fe) {
      if (alive(p.fe)) {
        const dx = p.fe.x - p.x, dy = p.fe.y - p.y, d = Math.hypot(dx, dy);
        const step = 300 * dt;
        if (d > step) { p.x += (dx / d) * step; p.y += (dy / d) * step; } else { p.x = p.fe.x; p.y = p.fe.y; }
      } else p.fe = null;
    }
    if (quiet(world, p)) return;
    p.zTk += dt;
    let guardN = 0;
    while (p.zTk >= p.zTick && guardN++ < 4) {
      p.zTk -= p.zTick;
      const st = p.zSlow > 0 ? { slow: stSlow(p.zSlow, p.zTick + 0.2) } : (p.zStatus || undefined);
      for (const e of inCircle(world, p.x, p.y, p.zr || p.r)) hitE(p.hs, e, p.zDmg, { type: p.zType || undefined, status: st });
    }
  }
  function outward(x, y, e, mag) {
    const dx = e.x - x, dy = e.y - y;
    const d = Math.hypot(dx, dy) || 1;
    return { x: (dx / d) * mag, y: (dy / d) * mag };
  }

  // --- pulses (rings from the runner, each enemy hit once) -----------
  function pulse(c, o) {
    // o: r, speed, damage, knock, stun, slow{frac,sec}, eraseShots, onEach(e), healPer, healMax, kind
    const p = carrier(c, {
      kind: o.kind || c.kind, x: c.o.x, y: c.o.y, radius: 1, r: 0, life: o.r / Math.max(50, o.speed) + 0.3,
      phase: 'ring', maxR: o.r, scale: o.scale || 1, update: pulseUpdate,
    });
    if (!p) return null;
    p.pr = o.r; p.psp = Math.max(50, o.speed); p.cur = 0; p.hitSet = new Set();
    p.pdmg = o.damage; p.pknock = o.knock || 0; p.pstun = o.stun || 0; p.pslow = o.slow || null;
    p.erase = !!o.eraseShots; p.onEach = o.onEach || null; p.healPer = o.healPer || 0; p.healMax = o.healMax || 0; p.healed = 0;
    p.home = c.w && c.w.origin ? c.w.origin : null; p.follow = o.follow !== false; p.hs = o.hs || hsrc(c);
    p.cx = c.o.x; p.cy = c.o.y;
    return p;
  }
  function pulseUpdate(p, dt, world) {
    if (p.follow) { const h = p.home || runnerOf(world); p.cx = h.x; p.cy = h.y; }
    p.x = p.cx; p.y = p.cy;
    if (p.cur >= p.pr) { p.t01 = 1; return; }
    p.cur = Math.min(p.pr, p.cur + p.psp * dt);
    p.r = p.cur; p.radius = Math.max(1, p.cur); p.t01 = p.cur / p.pr;
    if (quiet(world, p)) return;
    for (const e of inCircle(world, p.cx, p.cy, p.cur)) {
      if (p.hitSet.has(e)) continue;
      p.hitSet.add(e);
      const st = {};
      let any = false;
      if (p.pstun > 0) { st.stun = { sec: p.pstun }; any = true; }
      if (p.pslow) { st.slow = stSlow(p.pslow.frac, p.pslow.sec); any = true; }
      const ok = hitE(p.hs, e, p.pdmg, { knock: p.pknock > 0 ? outward(p.cx, p.cy, e, p.pknock) : undefined, status: any ? st : undefined });
      if (ok) {
        if (p.healPer > 0 && p.healed < p.healMax) { const h = Math.min(p.healPer, p.healMax - p.healed); p.healed += h; healRunner(p.hs.W || world, h); }
        if (p.onEach) p.onEach(e, p, world);
      }
    }
    if (p.erase) {
      const L = hostileShots(world);
      for (let i = 0; i < L.length; i++) {
        const s = L[i];
        if (!shotLive(s)) continue;
        const d = Math.hypot(s.x - p.cx, s.y - p.cy);
        if (Math.abs(d - p.cur) <= 16 + num(s.radius, 5) || d < p.cur) killShot(world, s);
      }
    }
  }

  // --- bursts (one-off circle of damage) -----------------------------
  function burstAt(hs, world, x, y, r, dmg, o) {
    o = o || {};
    let n = 0;
    for (const e of inCircle(world, x, y, r)) {
      if (o.exclude && o.exclude === e) continue;
      const ok = hitE(hs, e, dmg, {
        type: o.type, status: typeof o.status === 'function' ? o.status(e) : o.status,
        knock: o.knock ? outward(x, y, e, o.knock) : undefined, bonusCoins: o.bonusCoins,
      });
      if (ok) { n++; if (o.onEach) o.onEach(e); }
    }
    if (o.fx !== false) fxAdd(world, o.fx || 'explosion', x, y, { r, life: o.fxLife || 0.4, color: o.color });
    return n;
  }

  // --- strips (rectangles fixed to the road, scrolling left) ---------
  function strip(c, o) {
    // o: x0 (left edge), y, len, wid, life, dps, tick, slow, stuck, eruption, root, vuln, kind
    const cx = o.x0 + o.len / 2;
    const p = carrier(c, {
      kind: o.kind || c.kind, x: cx, y: o.y, radius: o.len / 2, len: o.len, width: o.wid, w: o.len, h: o.wid,
      life: o.life, maxLife: o.life, phase: 'strip', scale: o.scale || 1, update: stripUpdate,
    });
    if (!p) return null;
    p.sAge = 0; p.sLife = o.life; p.sTick = Math.max(0.05, o.tick || 0.5); p.sTk = p.sTick;
    p.sDmg = (o.dps || 0) * p.sTick; p.sSlow = o.slow || 0; p.sStuck = o.stuck || 0;
    p.sErupt = o.eruption || 0; p.sRoot = o.root || 0; p.sVuln = o.vuln || 0; p.erupted = false;
    p.seen = new Set(); p.hs = hsrc(c); p.vkind = o.vkind || 'vine';
    return p;
  }
  function stripUpdate(p, dt, world) {
    p.sAge += dt;
    p.t01 = Math.min(1, p.sAge / p.sLife);
    p.x -= scrollSpeed(world) * dt;
    p.vx = 0; p.vy = 0;
    if (p.sAge >= p.sLife) { p.life = 0; return; }
    if (quiet(world, p)) return;
    const list = inRect(world, p.x, p.y, p.len / 2, p.width / 2);
    if (!p.erupted) {
      p.erupted = true;
      if (p.sErupt > 0) for (const e of list) hitE(p.hs, e, p.sErupt, {});
    }
    for (const e of list) {
      if (p.seen.has(e)) continue;
      p.seen.add(e);
      if (p.sRoot > 0) {
        const st = { slow: stSlow(1, p.sRoot) };
        if (p.sVuln > 0) addVuln(st, p.sVuln, p.sRoot, p.vkind);
        applyStatus(p.hs.W || world, e, st, p.hs.id);
      }
      if (p.sStuck > 0) applyStatus(p.hs.W || world, e, { slow: stSlow(1, p.sStuck) }, p.hs.id);
    }
    if (p.sDmg > 0) {
      p.sTk += dt;
      if (p.sTk >= p.sTick) {
        p.sTk -= p.sTick;
        const st = p.sSlow > 0 ? { slow: stSlow(p.sSlow, p.sTick + 0.2) } : undefined;
        for (const e of list) hitE(p.hs, e, p.sDmg, { status: st });
      }
    }
  }

  // --- orbit set (objects circling a centre) -------------------------
  /** Keeps `n` orbiting projectiles alive in m[key]. spec: {kind, r, omega, radius, damage, tick, status, knockOut} */
  function orbitSync(c, key, n, spec, dt) {
    const m = c.w ? c.w.mem : spec.mem;
    let arr = m[key];
    if (!Array.isArray(arr)) arr = m[key] = [];
    m[key + 'Ph'] = num(m[key + 'Ph'], 0) + spec.omega * dt;
    const ph = m[key + 'Ph'];
    const ctr = spec.center || c.o;
    for (let i = 0; i < Math.max(n, arr.length); i++) {
      if (i >= n) { if (arr[i]) { arr[i].life = 0; } continue; }
      let p = arr[i];
      if (!liveRef(p, c.world)) {
        p = proj(c, {
          kind: spec.kind || c.kind, x: ctr.x, y: ctr.y, radius: spec.radius, damage: spec.damage, pierce: Infinity,
          hitCooldown: spec.tick, life: 0.25, status: spec.status || null, scale: spec.scale || 1, phase: 'orbit',
          update: null, onHit: spec.onHit || shotHitCommon,
        });
        if (p) p.hs = hsrc(c);
        arr[i] = p;
        if (!p) continue;
      }
      const a = ph + (i * TAU) / n;
      const R = typeof spec.r === 'function' ? spec.r(i) : spec.r;
      p.x = ctr.x + Math.cos(a) * R;
      p.y = ctr.y + Math.sin(a) * R;
      p.vx = 0; p.vy = 0;
      p.angle = a + Math.PI / 2;
      p.orbitA = a; p.orbitR = R; p.cx = ctr.x; p.cy = ctr.y; p.spin = spec.omega >= 0 ? 1 : -1;
      p.life = 0.25;
      p.damage = spec.damage;
      p.hitCooldown = spec.tick;
      p.radius = spec.radius;
      p.status = spec.status || null;
      p.knock = spec.knockOut > 0 ? { x: Math.cos(a) * spec.knockOut, y: Math.sin(a) * spec.knockOut } : 0;
      p.seenT = nowT(c.world);
    }
    arr.length = n;
    return arr;
  }
  function orbitClear(m, key) {
    const arr = m && m[key];
    if (Array.isArray(arr)) for (const p of arr) if (p) p.life = 0;
    if (m) m[key] = [];
  }

  /* ------------------------------------------------------------------ */
  /* The weapon factory                                                  */
  /* ------------------------------------------------------------------ */
  const SPEC = {};

  function effCd(c) {
    const floor = num(DATA().RUNNER_RULES && DATA().RUNNER_RULES.cooldownFloor, 0.10);
    return Math.max(floor, num(c.S.cooldown, 1) * c.cm);
  }
  function runQueue(w, world) {
    const q = w.mem.q;
    if (!q || !q.length) return;
    const t = nowT(world);
    const keep = [];
    const due = [];
    for (const it of q) (it.at <= t ? due : keep).push(it);
    w.mem.q = keep;
    for (const it of due) guard('queue:' + w.id, () => it.fn(world));
  }
  function enqueue(c, delay, fn) {
    const m = c.w.mem;
    if (!m.q) m.q = [];
    if (m.q.length > 40) return;
    m.q.push({ at: nowT(c.world) + delay, fn });
  }

  function makeWeapon(id) {
    const spec = SPEC[id];
    return {
      id,
      fire(w, world) {
        return guard(id + '.fire', () => {
          if (!w || !world) return false;
          tick(world);
          if (spec.alwaysOn) return true;
          const c = ctx(w, world);
          const ok = spec.fire(c);
          if (ok === false) { w.mem.pending = true; return false; }
          w.mem.pending = false;
          return true;
        }, false);
      },
      update(w, dt, world) {
        guard(id + '.update', () => {
          if (!w || !world) return;
          tick(world);
          if (!w.mem || typeof w.mem !== 'object') w.mem = {};
          dt = num(dt, num(world.dt, 1 / 60));
          const s = S(world);
          const t = nowT(world);
          // Swift Foot: +100% fire rate (the driver's weapons only)
          if (!spec.alwaysOn && !(w.origin || w.shade || world.isShade) && !w.borrowed && t >= s.fireRateFrom && t < s.fireRateUntil && num(w.timer, 0) > 0) {
            w.timer = Math.max(0, w.timer - dt * s.fireRateBonus);
          }
          // a targeted weapon with no target holds at 0 and fires the moment one appears (DESIGN §4.0)
          if (w.mem.pending && !spec.alwaysOn) {
            const c0 = ctx(w, world);
            if (spec.fire(c0) !== false) { w.mem.pending = false; w.timer = effCd(c0); }
          }
          runQueue(w, world);
          if (spec.update) spec.update(ctx(w, world), dt);
        });
      },
      reset(w, world) {
        guard(id + '.reset', () => {
          if (!w) return;
          if (!w.mem || typeof w.mem !== 'object') w.mem = {};
          w.mem.pending = false;
          w.mem._sk = null;
          if (spec.reset && world) spec.reset(ctx(w, world));
        });
      },
    };
  }

  /* ================================================================== */
  /* ALKAIOS                                                            */
  /* ================================================================== */
  SPEC.nemean_club = {
    fire(c) {
      const { S: Sx, P, o, world } = c;
      const t = nearest(world, o.x, o.y, 560);
      const ang = t ? aimAt(o, t, 8, num(Sx.speed, 490) * c.ps) : 0;
      const n = (c.ev ? Math.max(num(P.clubs, 3), num(Sx.count, 3)) : num(Sx.count, 1)) + c.ca;
      const spread = num(Sx.spread, 15) * DEG;
      const shock = c.ev && P.returnShock ? P.returnShock : null;
      const hs = hsrc(c);
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * spread;
        boomerang(c, {
          x: o.x, y: o.y - 8, ang: a, speed: num(Sx.speed, 490) * c.ps, range: num(Sx.range, 300),
          radius: num(Sx.radius, 24) * c.am, damage: num(Sx.damage, 18), tick: num(Sx.tick, 0.4),
          scale: num(Sx.radius, 24) / Math.max(1, l1Size(c.base, 'radius') || 24) * c.am,
          onReturn: shock ? (p, world2, h) => {
            const r = num(shock.r, 120) * c.am;
            burstAt(hs, world2, h.x, h.y, r, num(shock.damage, 40), { knock: 120 * c.km, fx: c.kind + '_burst' });
            csfx(c, 'fire_hoplon_bash', { pitch: 0.8 });
          } : null,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.hoplite_javelin = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const targets = nearestN(world, o.x, o.y, 560, n);
      if (!targets.length) return false;
      const used = new Set();
      const throwAt = (i, world2) => {
        let t = targets[i];
        if (!hittable(t) || used.has(t)) t = nearest(world2, o.x, o.y, 560, used) || nearest(world2, o.x, o.y, 560);
        if (!t) return;
        used.add(t);
        const a = aimAt(o, t, 10, num(Sx.speed, 840) * c.ps);
        shot(c, {
          x: o.x, y: o.y - 10, ang: a, speed: num(Sx.speed, 840) * c.ps, radius: num(Sx.radius, 6), damage: num(Sx.damage, 26),
          pierce: num(Sx.pierce, 3) + c.pa, life: 1.25,
        });
        csfx(c, 'fire_' + c.kind);
      };
      throwAt(0, world);
      const gap = num(Sx.delay, 0.15);
      for (let i = 1; i < n; i++) enqueue(c, gap * i, (w2) => throwAt(i, w2));
      return true;
    },
  };

  function discusHit(p, e, world) {
    p.hitSet.add(e);
    if (p.bLeft <= 0) { p.life = Math.min(p.life, 0.05); return; }
    const next = nearest(world, e.x, e.y, p.bRange, p.hitSet);
    if (!next) { p.life = Math.min(p.life, 0.05); return; }
    p.bLeft--;
    p.bounceN++;
    const a = Math.atan2(next.y - p.y, next.x - p.x);
    p.vx = Math.cos(a) * p.spd; p.vy = Math.sin(a) * p.spd; p.angle = a;
    p.target = next;
    p.life = Math.max(p.life, Math.hypot(next.x - p.x, next.y - p.y) / p.spd + 0.35);
    if (p.cRef) csfx(p.cRef, 'fire_olympic_discus', { pitch: Math.pow(2, Math.min(12, p.bounceN) / 12) });
  }
  SPEC.olympic_discus = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const t = nearest(world, o.x, o.y, 560);
      if (!t) return false;
      const n = num(Sx.count, 1) + c.ca;
      const base = aimAt(o, t, 8, num(Sx.speed, 650) * c.ps);
      const spread = num(Sx.spread, 20) * DEG;
      const bounces = Math.max(0, Math.floor(num(Sx.bounces, 4)));
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * spread;
        const p = shot(c, {
          x: o.x, y: o.y - 8, ang: a, speed: num(Sx.speed, 650) * c.ps, radius: num(Sx.radius, 14) * c.am,
          damage: num(Sx.damage, 14), pierce: bounces + c.pa, life: 560 / (num(Sx.speed, 650) * c.ps) + 0.3,
          onHit: discusHit, extra: { bounces, selfSteer: true, spin: 18 },
        });
        if (p) { p.bLeft = bounces + c.pa; p.bRange = num(Sx.bounceRange, 240); p.hitSet = new Set(); p.bounceN = 0; p.cRef = c; p.target = t; }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.hoplon_bash = {
    fire(c) {
      const { S: Sx } = c;
      const r = num(Sx.area, 95) * c.am;
      pulse(c, {
        r, speed: num(Sx.speed, 480), damage: num(Sx.damage, 10), knock: num(Sx.knock, 190) * c.km,
        stun: num(Sx.stun, 0) * c.dm, scale: r / (l1Size(c.base, 'area') || 95),
      });
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* ================================================================== */
  /* DEIANIRA                                                           */
  /* ================================================================== */
  function lobZone(c, tx, ty, zo) {
    const flight = num(zo.flight, 0.5);
    return lob(c, {
      tx, ty, flight, kind: zo.lobKind || (c.kind + '_lob'), spin: zo.spin || 0,
      onLand: (p, world) => {
        zone(c, Object.assign({ x: tx, y: ty }, zo));
        if (zo.landFx) fxAdd(world, zo.landFx, tx, ty, { r: zo.r * 0.6, life: 0.3, color: zo.color });
      },
    });
  }
  SPEC.robe_of_nessus = {
    fire(c) {
      const { S: Sx, P, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const cells = densestCells(world, o.x, o.y, 520, n);
      if (!cells.length || !cells[0].n) return false;
      const r = num(Sx.area, 100) * c.am;
      const burn = c.ev && (P.burn || c.ev);
      const eb = c.ev && P.expireBurst ? { r: num(P.expireBurst.r, 120) * c.am, damage: num(P.expireBurst.damage, 60), color: '#FF7A2A' } : null;
      for (let i = 0; i < n; i++) {
        const cell = cells[i % cells.length];
        const off = i >= cells.length ? 70 : 0;
        const ang = rnd(world) * TAU;
        lobZone(c, cell.x + Math.cos(ang) * off, cell.y + Math.sin(ang) * off * 0.5, {
          flight: num(Sx.flight, 0.5), r, dps: num(Sx.dps, 8), tick: num(Sx.tick, 0.5), life: num(Sx.duration, 3) * c.dm,
          type: burn ? 'burn' : 'poison', follow: num(Sx.follow, 0) > 0, expireBurst: eb, spin: 6,
          scale: r / (l1Size(c.base, 'area') || 100),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.hydra_darts = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const t = nearest(world, o.x, o.y, 560);
      if (!t) return false;
      const n = num(Sx.count, 1) + c.ca;
      const base = aimAt(o, t, 10, num(Sx.speed, 950) * c.ps);
      const spread = num(Sx.spread, 8) * DEG;
      const pst = { poison: { dps: num(Sx.poisonDps, 4), sec: num(Sx.poisonSec, 3) * c.dm, stacks: num(Sx.poisonStacks, 5) } };
      for (let i = 0; i < n; i++) {
        shot(c, {
          x: o.x, y: o.y - 10, ang: base + (i - (n - 1) / 2) * spread, speed: num(Sx.speed, 950) * c.ps,
          radius: num(Sx.radius, 5), damage: num(Sx.damage, 6), pierce: num(Sx.pierce, 0) + c.pa, life: 0.75, status: pst,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.centaur_blood = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const used = new Set();
      const targets = [];
      for (let i = 0; i < n; i++) {
        const t = randomIn(world, o.x, o.y, 520, used) || randomIn(world, o.x, o.y, 520);
        if (!t) break;
        used.add(t); targets.push(t);
      }
      if (!targets.length) return false;
      const r = num(Sx.area, 68) * c.am;
      for (let i = 0; i < n; i++) {
        const t = targets[i % targets.length];
        lobZone(c, t.x, t.y, {
          flight: num(Sx.flight, 0.6), r, dps: num(Sx.dps, 10), tick: num(Sx.tick, 0.5), life: num(Sx.duration, 4) * c.dm,
          type: 'poison', slow: num(Sx.slow, 0), spin: 10, landFx: c.kind + '_burst',
          scale: r / (l1Size(c.base, 'area') || 68),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.pyre_of_oeta = {
    alwaysOn: true,
    update(c, dt) {
      const { S: Sx, w, world, o } = c;
      const m = w.mem;
      const on = num(Sx.onSec, 4), off = num(Sx.offSec, 2);
      m.cyc = num(m.cyc, 0) + dt;
      const lit = off <= 0 || (m.cyc % (on + off)) < on;
      const r = num(Sx.area, 75) * c.am;
      if (!liveRef(m.fire, world)) {
        m.fire = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: r, r, life: 0.25, phase: 'aura' });
      }
      const p = m.fire;
      if (p) {
        p.x = o.x; p.y = o.y; p.radius = r; p.r = r; p.life = 0.25; p.scale = r / (l1Size(c.base, 'area') || 75); p.seenT = nowT(world);
        p.lit = lit; p.on = lit; p.active = lit;
      }
      if (!lit) { m.tk = num(Sx.tick, 0.5) * c.rehit; return; }
      const tk = num(Sx.tick, 0.5) * c.rehit;
      m.tk = num(m.tk, tk) + dt;
      m.snd = num(m.snd, 0) - dt;
      if (m.snd <= 0) { m.snd = 0.45; csfx(c, 'fire_pyre_of_oeta', { dur: 0.7 }); }
      if (world.inHandoff === true) return;
      if (m.tk >= tk) {
        m.tk -= tk;
        if (m.tk > tk) m.tk = 0;
        const dmg = num(Sx.dps, 12) * num(Sx.tick, 0.5);
        const vuln = num(Sx.vuln, 0);
        const hs = hsrc(c);
        for (const e of inCircle(world, o.x, o.y, r)) {
          hitE(hs, e, dmg, {
            type: 'burn',
            status: vuln > 0 ? addVuln({}, vuln, tk + 0.3, 'pyre') : undefined,
          });
        }
      }
    },
    fire() { return true; },
  };

  /* ================================================================== */
  /* ATALANTA                                                           */
  /* ================================================================== */
  function atalantaHome(c) { return c.world && runnerIdOf(c.world) === 'atalanta' && !c.shade && !c.borrowed; }
  function markTurnRate() {
    const h = DATA().WEAPONS && DATA().WEAPONS.hunters_mark;
    return num(h && h.levels && h.levels[0] && h.levels[0].homing, 6);
  }
  SPEC.calydonian_bow = {
    fire(c) {
      const { S: Sx, P, o, w, world } = c;
      const home = atalantaHome(c);
      const mk = home ? markTarget(world) : null;
      const t = (mk && Math.hypot(mk.x - o.x, mk.y - o.y) <= 560) ? mk : nearest(world, o.x, o.y, 560);
      if (!t) return false;
      const n = num(Sx.count, 1) + c.ca;
      const sp = num(Sx.speed, 1200) * c.ps;
      const base = aimAt(o, t, 12, sp);
      const spread = num(Sx.spread, 6) * DEG;
      const common = { speed: sp, radius: num(Sx.radius, 5), pierce: num(Sx.pierce, 1) + c.pa, life: 0.62, critAdd: num(Sx.critAdd, 0), markHome: home, markTurn: markTurnRate() };
      for (let i = 0; i < n; i++) {
        shot(c, Object.assign({ x: o.x, y: o.y - 12, ang: base + (i - (n - 1) / 2) * spread, damage: num(Sx.damage, 9) }, common));
      }
      if (c.ev) {
        w.mem.volley = (num(w.mem.volley, 0) + 1);
        const every = Math.max(1, num(P.moonEvery, 5));
        if (w.mem.volley % every === 0) {
          const k = Math.max(1, num(P.moonArrows, 7));
          const fan = num(P.moonSpread, 42) * DEG;
          for (let i = 0; i < k; i++) {
            const a = base + (k > 1 ? (i / (k - 1) - 0.5) * fan : 0);
            shot(c, Object.assign({}, common, {
              x: o.x, y: o.y - 12, ang: a, damage: num(Sx.damage, 9) * num(P.moonMult, 3), scale: 1.4, extra: { silver: true },
            }));
          }
          csfx(c, 'fire_' + c.kind, { pitch: 1.5 });
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.boar_tusk_spear = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const home = atalantaHome(c);
      const dirs = num(Sx.behind, 0) > 0 ? [1, -1] : [1];
      const sp = num(Sx.speed, 950) * c.ps;
      const range = num(Sx.range, 350);
      for (const dir of dirs) {
        const t = sideNearest(world, o.x, o.y, 560, dir);
        const a = t ? aimAt(o, t, 12, sp) : (dir > 0 ? 0 : Math.PI);
        const kn = num(Sx.knock, 0) * c.km;
        shot(c, {
          x: o.x, y: o.y - 12, ang: a, speed: sp, radius: num(Sx.radius, 8), damage: num(Sx.damage, 30),
          pierce: Infinity, life: range / sp, knock: kn > 0 ? { x: Math.cos(a) * kn, y: Math.sin(a) * kn } : 0,
          markHome: home && dir > 0, markTurn: markTurnRate(),
          onExpire: (p, w2) => fxAdd(w2, 'dust', p.x, p.y + 6, { r: 14, life: 0.35 }),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  function appleUpdate(p, dt, world) {
    p.traveled += Math.abs(p.vx) * dt;
    p.angle -= (Math.abs(p.vx) / 10) * dt;
    if (p.burst) return;
    let touch = null;
    if (!quiet(world, p)) {
      const L = enemiesOf(world);
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (!hittable(e)) continue;
        const rr = p.radius + eR(e);
        const dx = e.x - p.x, dy = e.y - p.y;
        if (dx * dx + dy * dy <= rr * rr) { touch = e; break; }
      }
    }
    if (touch || p.traveled >= p.range) appleBurst(p, world);
  }
  function appleBurst(p, world) {
    p.burst = true;
    p.life = 0;
    if (quiet(world, p)) return;
    const W = p.hs.W || world;
    burstAt(p.hs, world, p.x, p.y, p.br, p.dmg, {
      status: { slow: stSlow(p.slowF, p.slowS) }, fx: p.kind + '_burst', fxLife: 0.35,
      bonusCoins: p.coinBonus > 0 ? p.coinBonus : undefined,
      onEach: p.coinBonus > 0 ? (e) => dropCoins(W, e.x, e.y, p.coinBonus) : null,
    });
    if (p.cRef) csfx(p.cRef, 'fire_golden_apples_burst');
  }
  SPEC.golden_apples = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const off = num(Sx.offsetY, 45);
      const top = roadTop(world) + 12, bot = roadBottom(world) - 12;
      const firstDir = o.y < (top + bot) / 2 ? 1 : -1;
      const sp = num(Sx.speed, 350) * c.ps;
      const range = num(Sx.range, 700);
      const br = num(Sx.area, 55) * c.am;
      // with a boss ahead in reach, the first bossApples apples of the throw are bowled forward along its ground line
      // instead (it never comes up behind the chariot, so the apples would otherwise never touch it)
      const boss = world.boss;
      const fwd = boss && hittable(boss) && boss.x > o.x && boss.x - o.x <= range ? Math.min(n, Math.max(0, Math.round(num(Sx.bossApples, 0)))) : 0;
      const roll = (y, dir) => {
        const p = carrier(c, {
          kind: c.kind, x: o.x + 20 * dir, y, vx: sp * dir, radius: num(Sx.radius, 10), life: range / sp + 0.5, phase: 'roll', update: appleUpdate,
        });
        if (p) {
          p.traveled = 0; p.range = range; p.br = br; p.dmg = num(Sx.damage, 20);
          p.slowF = num(Sx.slow, 0.5); p.slowS = num(Sx.slowSec, num(Sx.duration, 2)) * c.dm;
          p.coinBonus = num(Sx.coinBonus, 0); p.hs = hsrc(c); p.cRef = c; p.burst = false;
        }
      };
      for (let i = 0; i < fwd; i++) {
        const k = Math.ceil(i / 2), sgn = i % 2 === 1 ? 1 : -1;
        roll(clamp(boss.y + (i === 0 ? 0 : sgn * k * Math.min(off, eR(boss) * 0.6)), top, bot), 1);
      }
      for (let i = 0; i < n - fwd; i++) {
        const k = Math.ceil(i / 2);
        const sgn = i % 2 === 1 ? firstDir : -firstDir;
        roll(clamp(o.y + (i === 0 ? 0 : sgn * k * off), top, bot), -1);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.hunters_mark = {
    fire(c) {
      const { S: Sx, o, world, w } = c;
      const n = Math.max(1, num(Sx.count, 1));
      const targets = strongestN(world, o.x, o.y, num(Sx.range, 560), n);
      if (!targets.length) return false;
      const s = S(world);
      const sec = num(Sx.duration, 4) * c.dm;
      const bonus = num(Sx.bonus, 0.35);
      const t = nowT(world);
      for (const e of targets) {
        applyStatus(world, e, addVuln({}, bonus, sec, 'hunters_mark'), c.src);
        s.marks = s.marks.filter(m => m.e !== e && m.until > t);
        const entry = { e, until: t + sec, refund: num(Sx.refundSec, 0), owner: w };
        s.marks.push(entry);
        const p = carrier(c, { kind: c.kind, x: e.x, y: e.y, radius: eR(e) + 8, r: clamp(eR(e) + 4, 12, 40), life: sec, maxLife: sec, phase: 'mark', update: markUpdate });
        if (p) { p.e = e; p.entry = entry; p.ws = world; }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };
  function markUpdate(p, dt, world) {
    const e = p.e;
    if (!e) { p.life = 0; return; }
    if (isDead(e)) {
      p.life = 0;
      const en = p.entry;
      if (en && !en.done && en.refund > 0 && nowT(world) <= en.until + 0.05) {
        en.done = true;
        refundAbility(p.ws || world, 'swift_foot', en.refund);
      }
      return;
    }
    p.x = e.x; p.y = e.y;
    p.radius = eR(e) + 8;
    p.angle += 2 * dt;
  }
  function refundAbility(world, abilityId, sec) {
    const a = S(world).abilities[abilityId];
    if (!a || typeof a.charge !== 'number') return;
    const haste = num(rstats(world).haste, 1);
    const full = num(a.chargeTime, abNum(abilityId, 'charge') * haste) || 9;
    a.charge = Math.min(1, a.charge + sec / full);
    fxAdd(world, 'shield', runnerOf(world).x, runnerOf(world).y - 30, { r: 18, life: 0.3, color: '#3E7A3A' });
  }

  /* ================================================================== */
  /* MEDEA                                                              */
  /* ================================================================== */
  function contactDamageOf(world, e) {
    if (typeof e.damage === 'number' && isFinite(e.damage)) return e.damage;
    const d = DATA().ENEMIES && DATA().ENEMIES[e.id];
    const base = num(d && d.damage, e.isBoss ? num(DATA().RUNNER_RULES && DATA().RUNNER_RULES.bossTouchDamage, 10) : 8);
    const dm = num(world && world.difficulty && world.difficulty.damage, 1);
    return base * dm;
  }
  function spawnWarrior(c, x, y, o) {
    const { S: Sx, P } = c;
    const hp = num(Sx.hp, 40) * (c.ev && !Sx.evolved && P.hpMult ? num(P.hpMult, 1) : 1);
    const rise = Math.max(0, num(o.rise, 0.4));
    const a = addAllyObj(c.world, {
      kind: c.kind, x, y, life: o.life + rise, hp, maxHp: hp, radius: num(Sx.radius, 12), team: 'ally', evolved: c.ev, level: c.level,
      handlesContact: true, facing: 1, anim: 'rise', animT: 0, draw: c.ev ? 'army_of_colchis' : 'sown_warrior', armoured: !!(c.ev && P.armoured),
      rising: rise > 0, riseSec: rise, update: warriorUpdate,
    });
    if (!a) return null;
    a.dmg = num(Sx.damage, 10); a.strikeCd = Math.max(0.15, num(Sx.strikeCd, 1) * c.cm); a.spd = num(Sx.speed, 230);
    a.spearDmg = num(Sx.spearDamage, 0); a.spearCd = Math.max(0.3, num(Sx.spearCd, 2) * c.cm);
    a.spearRange = num(Sx.spearRange, 270); a.spearSpeed = num(Sx.spearSpeed, 520) * c.ps;
    a.burst = c.ev && P.deathBurst ? { r: num(P.deathBurst.r, 95) * c.am, damage: num(P.deathBurst.damage, 50) } : null;
    a.cdT = 0.2; a.spT = 0.6; a.lastContact = -BIG; a.age = 0; a.exploded = false;
    a.hs = hsrc(c, { bonusXp: 0, tempo: false, ally: true });
    a.cRef = c; a.home = c.w && c.w.origin ? c.w.origin : null;
    return a;
  }
  function warriorEnd(a, world) {
    if (a.exploded) return;
    a.exploded = true;
    if (a.burst && !quiet(world, a)) {
      burstAt(a.hs, world, a.x, a.y, a.burst.r, a.burst.damage, { fx: a.kind + '_burst', knock: 80 });
      sfx(world, 'fire_hoplon_bash', { pitch: 0.7, vol: 0.7 });
    } else {
      fxAdd(world, 'dust', a.x, a.y, { r: 16, life: 0.4 });
    }
    a.life = 0;
  }
  function warriorUpdate(a, dt, world) {
    a.age += dt;
    a.animT += dt;
    if (a.rising) {
      if (a.age < a.riseSec) return;
      a.rising = false;
      a.anim = 'run';
      fxAdd(world, 'dust', a.x, a.y, { r: 18, life: 0.35 });
    }
    if (a.hp <= 0 || a.life <= dt * 1.5) { warriorEnd(a, world); return; }
    const t = nowT(world);
    // enemy contact hurts warriors (DESIGN §4.4: "one hit per 0.5 s", read as one hit in total per 0.5 s, the
    // hardest of the enemies touching it; enemies do not chase them)
    if (t - num(a.lastContact, -BIG) >= 0.5) {
      const L = enemiesOf(world);
      let worst = 0;
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (!hittable(e) || e.charmed || (e.status && e.status.charm)) continue;
        const rr = eR(e) + a.radius;
        const dx = e.x - a.x, dy = e.y - a.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        worst = Math.max(worst, contactDamageOf(world, e));
      }
      if (worst > 0) { a.lastContact = t; a.hp -= worst; a.flash = 0.1; }
    }
    if (a.flash > 0) a.flash -= dt;
    if (a.hp <= 0) { warriorEnd(a, world); return; }
    let tgt = a.target;
    if (!hittable(tgt) || (a.retarget = num(a.retarget, 0) - dt) <= 0) {
      tgt = nearest(world, a.x, a.y, 620);
      a.target = tgt; a.retarget = 0.4;
    }
    const top = roadTop(world) + 6, bot = roadBottom(world) - 4;
    if (tgt) {
      const dx = tgt.x - a.x, dy = tgt.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = eR(tgt) + a.radius + 4;
      if (d > reach) {
        const step = Math.min(d - reach, a.spd * dt);
        a.x += (dx / d) * step; a.y += (dy / d) * step;
        if (a.anim !== 'rise' && a.anim !== 'attack') a.anim = 'run';
      }
      a.facing = dx >= 0 ? 1 : -1;
      a.cdT -= dt;
      if (d <= reach + 2 && a.cdT <= 0) {
        a.cdT = a.strikeCd;
        a.anim = 'attack'; a.animT = 0;
        hitE(a.hs, tgt, a.dmg, { knock: outward(a.x, a.y, tgt, 30) });
      } else if (a.anim === 'attack' && a.animT > 0.25) a.anim = 'run';
      if (a.spearDmg > 0) {
        a.spT -= dt;
        if (a.spT <= 0 && d <= a.spearRange) {
          a.spT = a.spearCd;
          const ang = Math.atan2(dy, dx);
          const cc = Object.assign({}, a.cRef, { o: { x: a.x, y: a.y }, kind: a.cRef.base + '_spear' });
          shot(cc, {
            x: a.x, y: a.y - 14, ang, speed: a.spearSpeed, radius: 5, damage: a.spearDmg, pierce: 0, life: a.spearRange / a.spearSpeed + 0.2,
            bonusXp: a.hs.bonusXp,
          });
        }
      }
    } else {
      const h = a.home || runnerOf(world);
      const gx = h.x + 70, gy = clamp(h.y + (a.slotY || 0), top, bot);
      const dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy);
      if (d > 8) { const step = Math.min(d, a.spd * 0.6 * dt); a.x += (dx / d) * step; a.y += (dy / d) * step; a.facing = dx >= 0 ? 1 : -1; }
      else if (a.anim !== 'rise') a.anim = 'idle';
    }
    a.y = clamp(a.y, top, bot);
    a.x = clamp(a.x, -20, viewW(world) + 20);
  }
  function teethAlive(m, world) {
    const arr = Array.isArray(m.warriors) ? m.warriors : [];
    m.warriors = arr.filter(a => a && a.life > 0 && a.hp > 0 && !a.exploded && (nowT(world) - num(a.seenT, -BIG) <= 0.2 || a.age === 0));
    return m.warriors;
  }
  function sowTooth(c, life) {
    // DESIGN §4.4: a tooth is sown 60 u ahead and a warrior rises from it after the sprout time
    const { o, world, w } = c;
    const tx = clamp(o.x + num(c.S.sowAhead, 60), 20, viewW(world) - 20);
    const ty = clamp(o.y + (rnd(world) - 0.5) * 40, roadTop(world) + 10, roadBottom(world) - 6);
    const m = w.mem;
    if (!Array.isArray(m.warriors)) m.warriors = [];
    const a = spawnWarrior(c, tx, ty, { life, rise: num(c.S.sprout, 0.4) });
    if (!a) return null;
    a.slotY = ((m.warriors.length % 3) - 1) * 40;
    m.warriors.push(a);
    return a;
  }
  SPEC.dragon_teeth = {
    fire(c) {
      const { S: Sx, P, o, w, world } = c;
      if (!nearest(world, o.x, o.y, 640)) return false;
      const m = w.mem;
      const life = num(Sx.duration, 10) * c.dm;
      if (c.borrowed) {
        const lend = DATA().BORROWED_GIFT && DATA().BORROWED_GIFT.special && DATA().BORROWED_GIFT.special.dragon_teeth;
        sowTooth(c, num(lend && lend.life, 6));
        csfx(c, 'fire_' + c.kind);
        return true;
      }
      let max = (c.ev ? Math.max(num(P.maxAlive, 5), num(Sx.maxAlive, 5)) : num(Sx.maxAlive, 2)) + c.ca;
      if (c.shade) max = shadeSummonMax();
      const live = teethAlive(m, world).length;
      if (live >= max) return true;
      sowTooth(c, life);
      csfx(c, 'fire_' + c.kind);
      return true;
    },
    reset(c) { teethAlive(c.w.mem, c.world); },
  };

  SPEC.hecates_bolt = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const t = nearest(world, o.x, o.y, 560);
      if (!t) return false;
      const n = num(Sx.count, 2) + c.ca;
      const sp = num(Sx.speed, 460) * c.ps;
      const base = aimAt(o, t, 16, sp);
      const spread = num(Sx.spread, 30) * DEG;
      for (let i = 0; i < n; i++) {
        shot(c, {
          x: o.x, y: o.y - 16, ang: base + (n > 1 ? (i / (n - 1) - 0.5) * spread * 2 : 0), speed: sp,
          radius: num(Sx.radius, 7), damage: num(Sx.damage, 14), pierce: num(Sx.pierce, 0) + c.pa, life: 2.4,
          turn: num(Sx.homing, 4), target: t, hitCooldown: 0.5,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.cauldron_splash = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const cells = densestCells(world, o.x, o.y, 520, n);
      if (!cells.length || !cells[0].n) return false;
      const r = num(Sx.area, 80) * c.am;
      const hs = hsrc(c);
      for (let i = 0; i < n; i++) {
        const cell = cells[i % cells.length];
        const jitter = i >= cells.length ? 60 : 0;
        const tx = cell.x + (rnd(world) - 0.5) * jitter, ty = cell.y + (rnd(world) - 0.5) * jitter * 0.5;
        lob(c, {
          tx, ty, flight: num(Sx.flight, 0.6), kind: c.kind, spin: 8,
          onLand: (p, world2) => {
            let healed = 0;
            const healPer = num(Sx.healPerHit, 0), healMax = num(Sx.healMax, 0);
            burstAt(hs, world2, tx, ty, r, num(Sx.damage, 35), {
              status: { slow: stSlow(num(Sx.slow, 0.4), num(Sx.slowSec, 3) * c.dm) }, fx: c.kind + '_burst', fxLife: 0.45,
              onEach: () => { if (healPer > 0 && healed < healMax) { const h = Math.min(healPer, healMax - healed); healed += h; healRunner(world2, h); } },
            });
            csfx(c, 'fire_' + c.kind, { pitch: 0.9 });
          },
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.fleece_ward = {
    alwaysOn: true,
    update(c, dt) {
      const { S: Sx, w, world } = c;
      const m = w.mem;
      const n = num(Sx.count, 2) + c.ca;
      const R = num(Sx.area, 80) * c.am;
      if (!Array.isArray(m.charge)) m.charge = [];
      const arr = orbitSync(c, 'tufts', n, {
        r: R, omega: num(Sx.omega, 2.5), radius: num(Sx.radius, 12) * c.am, damage: num(Sx.damage, 10),
        tick: num(Sx.tick, 0.5) * c.rehit,
      }, dt);
      const rech = Math.max(0.3, num(Sx.recharge, 4) * c.cm);
      for (let i = 0; i < n; i++) {
        if (m.charge[i] === undefined) m.charge[i] = 0;
        if (m.charge[i] > 0) m.charge[i] = Math.max(0, m.charge[i] - dt);
        const p = arr[i];
        if (!p) continue;
        p.charged = m.charge[i] <= 0;
        p.ready = p.charged;
        p.scale = p.charged ? 1 : 0.75;
        if (!p.charged || world.inHandoff === true) continue;
        const near = shotsNear(world, p.x, p.y, p.radius + 4);
        if (near.length && killShot(world, near[0])) {
          m.charge[i] = rech;
          csfx(c, 'fire_fleece_ward');
        }
      }
      m.charge.length = n;
    },
    fire() { return true; },
    reset(c) { orbitClear(c.w.mem, 'tufts'); },
  };

  /* ================================================================== */
  /* CIRCE                                                              */
  /* ================================================================== */
  function wandHit(p, e, world) {
    p.pierceLeft = num(p.pierceLeft, 0) - 1;
    if (e.isBoss || isElite(e)) {
      if (p.ebMult > 1) topUp(p, e, world, p.ebMult - 1, false);
    }
  }
  // "each hit on a regular may turn it into a pig" (DESIGN §4.5): core applies a projectile's damage before onHit,
  // and a 10-damage bolt kills most leg-1 regulars outright, so the pig roll happens here, in the bolt's update,
  // just before the touch: a pigged enemy is retired as a pig (kill credit, every drop) instead of being hit.
  function segDist2(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy;
    const t = l2 > 0 ? clamp(((px - x1) * vx + (py - y1) * vy) / l2, 0, 1) : 0;
    const dx = px - (x1 + vx * t), dy = py - (y1 + vy * t);
    return dx * dx + dy * dy;
  }
  function wandUpdate(p, dt, world) {
    shotUpdate(p, dt, world);
    if (!(p.pigChance > 0) || quiet(world, p) || p.life <= 0) return;
    const W = (p.hs && p.hs.W) || world;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    const L = enemiesOf(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || !isRegular(e)) continue;
      const rr = p.radius + eR(e);
      if (segDist2(e.x, e.y, p.x, p.y, nx, ny) > rr * rr) continue;
      if (!p.rolled) p.rolled = new Set();
      if (p.rolled.has(e)) continue;
      p.rolled.add(e);
      if (rnd(world) >= p.pigChance) continue;
      const x = e.x, y = e.y;
      if (!pigEnemy(W, e, p.source, {})) continue;
      const evo = p.evoP;
      if (evo) {
        const pop = evo.pigPop || { r: 80, damage: 25 };
        burstAt(p.hs, world, x, y, num(pop.r, 80) * num(p.am, 1), num(pop.damage, 25), { fx: p.kind + '_burst', exclude: e });
        if (rnd(world) < num(evo.goldenPigChance, 0.1)) {
          dropCoins(W, x, y, Math.max(1, Math.round(num(evo.goldenPigCoins, 5) * coinScale(world))));
          fxAdd(world, 'pig_pop', x, y - 10, { r: 50, life: 0.6, golden: true });
        }
      }
      p.pierceLeft = num(p.pierceLeft, 0) - 1;
      if (p.pierceLeft < 0) { p.life = 0; p.vx = 0; p.vy = 0; return; }
    }
  }
  SPEC.swine_wand = {
    fire(c) {
      const { S: Sx, P, o, world } = c;
      const t = nearest(world, o.x, o.y, 560);
      if (!t) return false;
      const n = num(Sx.count, 1) + c.ca;
      const base = aimAt(o, t, 18, num(Sx.speed, 700) * c.ps);
      const spread = num(Sx.spread, 10) * DEG;
      for (let i = 0; i < n; i++) {
        const p = shot(c, {
          x: o.x, y: o.y - 18, ang: base + (i - (n - 1) / 2) * spread, speed: num(Sx.speed, 700) * c.ps,
          radius: num(Sx.radius, 6), damage: num(Sx.damage, 10), pierce: num(Sx.pierce, 0) + c.pa, life: 0.95,
          onHit: wandHit, update: wandUpdate,
        });
        if (p) {
          p.pierceLeft = num(Sx.pierce, 0) + c.pa;
          p.pigChance = num(Sx.pigChance, 0.12); p.ebMult = num(Sx.eliteBossMult, 2.5);
          p.evoP = c.ev ? P : null; p.am = c.am;
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.kykeon_goblet = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const cells = densestCells(world, o.x, o.y, 520, n);
      if (!cells.length || !cells[0].n) return false;
      const r = num(Sx.area, 75) * c.am;
      const hs = hsrc(c);
      for (let i = 0; i < n; i++) {
        const cell = cells[i % cells.length];
        const tx = cell.x, ty = cell.y;
        lob(c, {
          tx, ty, flight: num(Sx.flight, 0.6), kind: c.kind, spin: 9,
          onLand: (p, world2) => {
            for (const e of inCircle(world2, tx, ty, r)) {
              if (e.isBoss) {
                hitE(hs, e, num(Sx.bossDamage, 40), { status: addVuln({}, num(Sx.bossVuln, 0.15), num(Sx.bossVulnSec, 3) * c.dm, 'kykeon') });
              } else if (isElite(e)) {
                hitE(hs, e, num(Sx.damage, 6), { status: { slow: stSlow(num(Sx.eliteSlow, 0.4), num(Sx.eliteSlowSec, 2) * c.dm) } });
              } else {
                hitE(hs, e, num(Sx.damage, 6), { status: { charm: { sec: num(Sx.charm, 3) * c.dm, kinMult: num(Sx.kinMult, 2) } } });
              }
            }
            fxAdd(world2, c.kind + '_burst', tx, ty, { r, life: 0.45 });
            csfx(c, 'fire_' + c.kind, { pitch: 1.2 });
          },
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.loom_threads = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = Math.max(1, num(Sx.count, 1));
      const len = num(Sx.length, 190) * c.am;
      const wid = num(Sx.width, 40) * c.am;
      const top = roadTop(world), bot = roadBottom(world);
      let right = o.x - num(Sx.behindOffset, 60), y0 = o.y;
      // DESIGN §4.5: behind the chariot when a pursuer is in that stretch (one lane either side); most of the horde comes
      // from ahead, so otherwise each strip is laid across one of the densest packs on the road within aimRange (the
      // densest first; extra strips without a pack of their own take the adjacent lanes), and with no one in reach it
      // holds and is laid the moment someone comes (DESIGN §4.0)
      let cells = null;
      if (!inRect(world, right - len / 2, o.y, len / 2 + 30, wid / 2 + 70).length) {
        const onRoad = (e) => e.y >= top - 10 && (!e.flying || e.isBoss || e.diving);
        cells = densestCells(world, o.x, o.y, num(Sx.aimRange, 520), n, onRoad).filter((q) => q && q.n > 0);
        if (!cells.length) return false;
        right = cells[0].x + len / 2; y0 = cells[0].y;
      }
      const at = [{ r: right, y: clamp(y0, top + wid / 2, bot - wid / 2) }];
      for (let i = 1; i < n; i++) {
        if (cells && cells[i]) { at.push({ r: cells[i].x + len / 2, y: clamp(cells[i].y, top + wid / 2, bot - wid / 2) }); continue; }
        const ys = at.filter((q) => q.r === right).map((q) => q.y);
        const prev = ys[ys.length - 1];
        const adj = adjacentLaneY(world, prev, (up, dn) => (ys.indexOf(up) < 0 ? up : dn));
        at.push({ r: right, y: adj !== null && ys.indexOf(adj) < 0 ? adj : clamp(prev + 70 * (i % 2 ? 1 : -1), roadTop(world) + 20, roadBottom(world) - 20) });
      }
      for (const q of at) {
        strip(c, {
          x0: q.r - len, y: q.y, len, wid, life: num(Sx.duration, 4) * c.dm, dps: num(Sx.dps, 6), tick: num(Sx.tick, 0.5),
          slow: num(Sx.slow, 0.5), stuck: num(Sx.stuck, 0) * c.dm, scale: len / (l1Size(c.base, 'length') || 190),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.moly_bloom = {
    fire(c) {
      const { S: Sx } = c;
      const r = num(Sx.area, 120) * c.am;
      pulse(c, {
        r, speed: num(Sx.speed, 480), damage: num(Sx.damage, 15), healPer: num(Sx.healPerHit, 1), healMax: num(Sx.healMax, 3),
        scale: r / (l1Size(c.base, 'area') || 120),
      });
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* ================================================================== */
  /* PENTHESILEA                                                        */
  /* ================================================================== */
  SPEC.labrys_whirl = {
    alwaysOn: true,
    update(c, dt) {
      const { S: Sx, P, w, world } = c;
      const m = w.mem;
      const t = nowT(world);
      if (c.borrowed) {
        if (!(t < num(m.lendUntil, -1))) { if (m.axes && m.axes.length) orbitClear(m, 'axes'); return; }
      }
      const n = (c.borrowed ? num(m.countOverride, 2) : num(Sx.count, 2)) + (c.borrowed ? 0 : c.ca);
      const base = num(Sx.area, 100) * c.am;
      let R = base;
      let dmgMult = 1;
      if (c.ev) {
        const every = Math.max(0.5, num(P.flingEvery, 4) * c.cm);
        const fs = Math.max(0.2, num(P.flingSec, 1));
        m.fling = num(m.fling, 0) + dt;
        if (m.fling >= every + fs) m.fling -= every + fs;
        if (m.fling >= every) {
          const u = (m.fling - every) / fs;
          const far = Math.max(base, num(P.flingR, 230) * c.am);
          R = base + (far - base) * Math.sin(Math.PI * clamp(u, 0, 1));
          dmgMult = num(P.flingMult, 1.5);
        }
      }
      const arr = orbitSync(c, 'axes', n, {
        r: R, omega: num(Sx.omega, 3.5), radius: num(Sx.radius, 16) * c.am, damage: num(Sx.damage, 20) * dmgMult,
        tick: num(Sx.tick, 0.4) * c.rehit, knockOut: num(Sx.knock, 0) * c.km,
      }, dt);
      for (const p of arr) if (p) { p.flinging = dmgMult > 1; p.scale = dmgMult > 1 ? 1.25 : 1; }
      m.snd = num(m.snd, 0) - dt;
      if (m.snd <= 0 && n > 0) { m.snd = 0.4; csfx(c, 'fire_labrys_whirl', { dur: 0.6 }); }
    },
    fire() { return true; },
    reset(c) { orbitClear(c.w.mem, 'axes'); },
  };

  SPEC.pelta_rush = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const dirs = num(Sx.behind, 0) > 0 ? [1, -1] : [1];
      const n = num(Sx.count, 1) + c.ca;
      const sp = num(Sx.speed, 680) * c.ps;
      for (const dir of dirs) {
        const t = sideNearest(world, o.x, o.y, 560, dir);
        const base = t ? aimAt(o, t, 10, sp) : (dir > 0 ? 0 : Math.PI);
        for (let i = 0; i < n; i++) {
          boomerang(c, {
            x: o.x, y: o.y - 10, ang: base + (i - (n - 1) / 2) * 12 * DEG, speed: sp, range: num(Sx.range, 350),
            radius: num(Sx.radius, 20) * c.am, damage: num(Sx.damage, 22), tick: num(Sx.tick, 0.4), spin: 10,
            status: num(Sx.stun, 0) > 0 ? { stun: { sec: num(Sx.stun, 0.8) * c.dm } } : null,
          });
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  function riderExpire(p, world) {
    if (!p.both || p.back || quiet(world, p)) return;
    const c = p.cRef;
    if (!c) return;
    const w = viewW(world);
    const back = proj(c, {
      kind: p.kind, x: w + 30, y: p.y, vx: -p.spd, radius: p.radius, damage: p.damage, pierce: Infinity,
      hitCooldown: BIG, life: (w + 80) / p.spd, angle: Math.PI, phase: 'back', width: p.width, scale: 1, dir: -1, onHit: shotHitCommon,
      update: (pp) => { pp.angle = Math.PI; },
    });
    if (back) { back.back = true; back.hs = p.hs; }
  }
  SPEC.amazon_riders = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const lanes = laneYs(world);
      const n = num(Sx.count, 3) + c.ca;
      const ys = [];
      for (let i = 0; i < Math.min(3, lanes.length); i++) ys.push(lanes[i]);
      if (n > 3) ys.push(clamp(o.y, roadTop(world) + 20, roadBottom(world) - 20));
      for (let i = 4; i < n; i++) ys.push(clamp(o.y + (i % 2 ? -35 : 35) * Math.ceil((i - 3) / 2), roadTop(world) + 15, roadBottom(world) - 15));
      const sp = num(Sx.speed, 810) * c.ps;
      const gap = num(Sx.gap, 0.2);
      const r = (num(Sx.width, 50) / 2) * c.am;
      const both = num(Sx.bothWays, 0) > 0;
      const w = viewW(world);
      ys.slice(0, n).forEach((y, i) => {
        const go = () => {
          const p = proj(c, {
            kind: c.kind, x: -30, y, vx: sp, radius: r, damage: num(Sx.damage, 30), pierce: Infinity, hitCooldown: BIG,
            life: (w + 80) / sp, angle: 0, phase: 'ride', width: r * 2, scale: 1, onHit: shotHitCommon, onExpire: riderExpire,
            update: (pp) => { pp.angle = 0; },
          });
          if (p) { p.both = both; p.spd = sp; p.cRef = c; p.hs = hsrc(c); }
        };
        if (i === 0) go(); else enqueue(c, gap * i, go);
      });
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.war_cry = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const len = num(Sx.range, num(Sx.area, 240)) * c.am;
      const half = (num(Sx.spread, 120) / 2) * DEG;
      // DESIGN §4.6: toward the pursuers behind; with no one in that cone it turns on the densest pack in reach
      // (a boss included), and with no one in reach it holds and cries the moment someone comes (DESIGN §4.0)
      let ang = Math.PI;
      if (!inCone(world, o.x, o.y, ang, half, len).length) {
        const cell = densestCells(world, o.x, o.y, len + 80, 1)[0];
        if (!cell) return false;
        ang = Math.atan2(cell.y - o.y, cell.x - o.x);
        if (!inCone(world, o.x, o.y, ang, half, len).length) return false;
      }
      const hs = hsrc(c);
      const vuln = num(Sx.vuln, 0.2), vsec = num(Sx.vulnSec, num(Sx.duration, 3)) * c.dm;
      const stun = num(Sx.stun, 0) * c.dm;
      const kn = num(Sx.knock, 220) * c.km;
      for (const e of inCone(world, o.x, o.y, ang, half, len)) {
        const st = addVuln({}, vuln, vsec, 'war_cry');
        if (stun > 0) st.stun = { sec: stun };
        hitE(hs, e, num(Sx.damage, 15), { knock: outward(o.x, o.y, e, kn), status: st });
      }
      const p = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: len, len, angle: ang, spread: half * 2, life: 0.45, phase: 'cone', update: (pp, dt) => { pp.age = num(pp.age, 0) + dt; pp.t01 = Math.min(1, pp.age / 0.45); } });
      if (p) p.scale = len / (l1Size(c.base, 'range') || 240);
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* ================================================================== */
  /* ARIADNE                                                            */
  /* ================================================================== */
  function threadUpdate(p, dt, world) {
    p.age += dt;
    p.t01 = Math.min(1, p.age / p.dur);
    const h = p.home || runnerOf(world);
    const pts = [[h.x, h.y - 20]];
    let any = false;
    for (const e of p.chain) if (alive(e)) { pts.push([e.x, e.y]); any = true; }
    p.points = pts;
    p.x = h.x; p.y = h.y;
    if (p.age >= p.dur || !any) { p.life = 0; return; }
    if (quiet(world, p)) return;
    p.tk += dt;
    if (p.tk >= p.tick) {
      p.tk -= p.tick;
      let cx = 0, cy = 0, k = 0;
      for (const e of p.chain) if (alive(e)) { cx += e.x; cy += e.y; k++; }
      if (k) { cx /= k; cy /= k; }
      for (const e of p.chain) {
        if (!hittable(e)) continue;
        let knock;
        if (p.pull > 0 && !p.pulled && k > 1) {
          const dx = cx - e.x, dy = cy - e.y, d = Math.hypot(dx, dy);
          if (d > 1) knock = { x: (dx / d) * Math.min(p.pull, d), y: (dy / d) * Math.min(p.pull, d) };
        }
        hitE(p.hs, e, p.dmg, { knock });
      }
      p.pulled = true;
    }
  }
  function squareUpdate(p, dt, world) {
    p.age += dt;
    p.t01 = Math.min(1, p.age / p.dur);
    if (p.age >= p.dur) { p.life = 0; return; }
    if (quiet(world, p)) return;
    p.tk += dt;
    if (p.tk >= p.tick) {
      p.tk -= p.tick;
      const half = p.size / 2;
      for (const e of inRect(world, p.x, p.y, half, half)) {
        hitE(p.hs, e, p.dmg, { status: { slow: stSlow(1, p.tick + 0.15) } });
      }
    }
  }
  SPEC.red_thread = {
    fire(c) {
      const { S: Sx, P, o, w, world } = c;
      const first = nearest(world, o.x, o.y, num(Sx.range, 560));
      if (!first) return false;
      const n = Math.max(1, num(Sx.count, 3));
      const hop = num(Sx.area, 200) * c.am;
      const chain = [first];
      const used = new Set(chain);
      while (chain.length < n) {
        const last = chain[chain.length - 1];
        const nx = nearest(world, last.x, last.y, hop, used);
        if (!nx) break;
        chain.push(nx); used.add(nx);
      }
      const dur = num(Sx.duration, 1.5) * c.dm;
      const tick = num(Sx.tick, 0.5);
      const p = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: 4, life: dur, maxLife: dur, phase: 'tether', update: threadUpdate });
      if (p) {
        p.age = 0; p.dur = dur; p.tick = tick; p.tk = tick; p.dmg = num(Sx.dps, 14) * tick; p.chain = chain;
        p.pull = num(Sx.pull, 0) * c.km; p.pulled = false; p.hs = hsrc(c); p.home = w.origin || null;
        p.points = [[o.x, o.y]].concat(chain.map(e => [e.x, e.y]));
      }
      if (c.ev) {
        w.mem.casts = num(w.mem.casts, 0) + 1;
        if (w.mem.casts % Math.max(1, num(P.squareEvery, 3)) === 0) {
          const cell = densestCells(world, o.x, o.y, 520, 1)[0];
          if (cell && cell.n) {
            const size = num(P.squareSize, 160) * c.am;
            const sqSec = num(P.squareSec, 2) * c.dm;
            const sq = carrier(c, { kind: c.kind + '_square', x: cell.x, y: cell.y, radius: size / 2, size, square: true, life: sqSec, maxLife: sqSec, phase: 'square', update: squareUpdate });
            if (sq) { sq.age = 0; sq.dur = num(P.squareSec, 2) * c.dm; sq.tick = 0.5; sq.tk = 0.5; sq.dmg = num(P.squareDps, 30) * 0.5; sq.size = size; sq.hs = hsrc(c); }
          }
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.corona_burst = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = Math.max(1, num(Sx.count, 8) + c.ca);
      const a0 = rnd(world) * TAU;
      const sp = num(Sx.speed, 540) * c.ps;
      for (let i = 0; i < n; i++) {
        shot(c, {
          x: o.x, y: o.y - 20, ang: a0 + (i * TAU) / n, speed: sp, radius: num(Sx.radius, 6), damage: num(Sx.damage, 9),
          pierce: num(Sx.pierce, 1) + c.pa, life: 540 / sp + 0.1, extra: { spin: 10 },
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.ghost_bull = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const lanes = laneYs(world);
      const half = laneHalf(world);
      const counts = lanes.map(() => 0);
      const L = enemiesOf(world);
      const w = viewW(world);
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (!hittable(e) || e.x < -20 || e.x > w + 20) continue;
        for (let k = 0; k < lanes.length; k++) if (Math.abs(e.y - lanes[k]) <= half) { counts[k]++; break; }
      }
      const order = lanes.map((y, k) => ({ y, n: counts[k], d: Math.abs(y - o.y) })).sort((a, b) => (b.n - a.n) || (a.d - b.d));
      if (!order.length || order[0].n === 0) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const sp = num(Sx.speed, 880) * c.ps;
      const r = (num(Sx.width, 54) / 2) * c.am;
      const kn = num(Sx.knock, 270) * c.km;
      const stun = num(Sx.stun, 0) * c.dm;
      for (let i = 0; i < n; i++) {
        const y = i < order.length ? order[i].y : clamp(o.y + (i % 2 ? 35 : -35), roadTop(world) + 20, roadBottom(world) - 20);
        const p = proj(c, {
          kind: c.kind, x: -60, y, vx: sp, radius: r, damage: num(Sx.damage, 40), pierce: Infinity, hitCooldown: BIG,
          life: (w + 140) / sp, knock: { x: kn, y: 0 }, status: stun > 0 ? { stun: { sec: stun } } : null,
          angle: 0, phase: 'charge', width: r * 2 * (50 / 54), scale: 1, onHit: shotHitCommon, update: (pp) => { pp.angle = 0; },
        });
        if (p) p.hs = hsrc(c);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.dionysus_vine = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = Math.max(1, num(Sx.count, 1));
      const len = num(Sx.length, 270) * c.am;
      const wid = num(Sx.width, 40) * c.am;
      const ahead = sideNearest(world, o.x, o.y, 560, 1);
      const y0 = clamp(ahead && Math.abs(ahead.y - o.y) < 90 ? ahead.y : o.y, roadTop(world) + wid / 2, roadBottom(world) - wid / 2);
      const ys = [y0];
      for (let i = 1; i < n; i++) {
        const adj = adjacentLaneY(world, ys[ys.length - 1], (up, dn) => (ys.indexOf(up) < 0 ? up : dn));
        ys.push(adj !== null ? adj : clamp(y0 + 70, roadTop(world) + 20, roadBottom(world) - 20));
      }
      for (const y of ys) {
        strip(c, {
          x0: o.x + 30, y, len, wid, life: num(Sx.duration, 1.5) * c.dm, eruption: num(Sx.damage, 12), root: num(Sx.root, 1.5) * c.dm,
          vuln: num(Sx.vuln, 0), vkind: 'vine', scale: len / (l1Size(c.base, 'length') || 270),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* ================================================================== */
  /* PANDORA                                                            */
  /* ================================================================== */
  const ILLS = ['burn', 'frost', 'shock'];
  const GIFTS = ['burn', 'frost', 'shock', 'gold', 'woe'];
  function wispHit(p, e, world) {
    const W = (p.hs && p.hs.W) || world;
    if (p.ill === 'shock' && p.chainDmg > 0) {
      const nx = nearest(world, e.x, e.y, p.chainRange, new Set([e]));
      if (nx) {
        hitE(p.hs, nx, p.chainDmg, {});
        fxAdd(world, 'lightning', e.x, e.y - 10, { x2: nx.x, y2: nx.y - 10, life: 0.18, color: '#B06BFF' });
      }
    } else if (p.ill === 'gold' && p.goldCoins > 0) {
      dropCoins(W, e.x, e.y, p.goldCoins);
    }
    if (p.split && p.gen < 4) {
      const spawnFrom = (x, y) => {
        if (!p.cRef) return;
        const cc = p.cRef;
        if (num(cc.w.mem.liveWisps, 0) > 60) return;
        launchWisp(cc, x, y, rnd(W) * TAU, p.gen + 1);
      };
      if (isDead(e)) spawnFrom(e.x, e.y);
      else watchKill(W, e, 0.1, (ee) => spawnFrom(ee.x, ee.y));
    }
  }
  function launchWisp(c, x, y, ang, gen) {
    const { S: Sx, P, world } = c;
    const kinds = c.ev ? GIFTS : ILLS;
    const ill = kinds[Math.floor(rnd(world) * kinds.length) % kinds.length];
    let dmg = num(Sx.damage, 8);
    let st = null;
    if (ill === 'shock') dmg = num(Sx.shockDamage, 12);
    else if (ill === 'gold') dmg = num(P.goldDamage, 10);
    else if (ill === 'woe') dmg = num(P.woeDamage, 20);
    if (ill === 'burn') st = { burn: { dps: num(Sx.burnDps, 4), sec: num(Sx.burnSec, 3) * c.dm } };
    else if (ill === 'frost') st = { slow: stSlow(num(Sx.slow, 0.4), num(Sx.slowSec, 2) * c.dm) };
    const sp = num(Sx.speed, 380) * c.ps;
    const tgt = randomIn(world, x, y, num(Sx.range, 520)) || nearest(world, x, y, 700);
    const m = c.w.mem;
    m.liveWisps = num(m.liveWisps, 0) + 1;
    const p = shot(c, {
      kind: c.kind + '_' + ill, x, y, ang, speed: sp, radius: num(Sx.radius, 6), damage: dmg,
      pierce: num(Sx.pierce, 0) + c.pa, life: 3.2, status: st, turn: num(Sx.homing, 5), target: tgt,
      retarget: (pp, w2) => randomIn(w2, pp.x, pp.y, 520) || nearest(w2, pp.x, pp.y, 700),
      onHit: wispHit,
      onExpire: () => { m.liveWisps = Math.max(0, num(m.liveWisps, 1) - 1); },
    });
    if (!p) { m.liveWisps = Math.max(0, m.liveWisps - 1); return null; }
    p.ill = ill; p.chainDmg = ill === 'shock' ? num(Sx.chainDamage, 8) : 0; p.chainRange = num(Sx.chainRange, 200) * c.am;
    p.goldCoins = ill === 'gold' ? num(P.goldCoins, 1) : 0;
    p.split = !!(c.ev && num(P.splitOnKill, 0) > 0); p.gen = gen || 0; p.cRef = c;
    // wisps die on their hit (pierce 0): count them down on hit as well as on expiry
    const prevHit = p.onHit;
    let counted = false;
    p.onHit = function (pp, e, w2) {
      prevHit(pp, e, w2);
      if (!counted && !(pp.pierce > 0)) { counted = true; m.liveWisps = Math.max(0, num(m.liveWisps, 1) - 1); }
    };
    return p;
  }
  SPEC.jar_of_ills = {
    fire(c) {
      const { S: Sx, o, world } = c;
      if (!randomIn(world, o.x, o.y, num(Sx.range, 520))) return false;
      const n = num(Sx.count, 3) + c.ca;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) * 2.2 : 0);
        launchWisp(c, o.x, o.y - 22, a, 0);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
    reset(c) { c.w.mem.liveWisps = 0; },
  };

  function swarmStep(sw, world) {
    const t = nowT(world);
    if (sw.lastT === t) return;
    const dt = sw.lastT < 0 ? 0 : Math.min(0.1, t - sw.lastT);
    sw.lastT = t;
    sw.age += dt;
    sw.ph += sw.omega * dt;
    if (sw.follow) {
      sw.retarget -= dt;
      if (sw.retarget <= 0) {
        sw.retarget = 0.5;
        const cell = densestCells(world, sw.x, sw.y, 220, 1)[0];
        if (cell && cell.n) { sw.gx = cell.x; sw.gy = cell.y; }
      }
      const dx = sw.gx - sw.x, dy = sw.gy - sw.y, d = Math.hypot(dx, dy);
      const step = 160 * dt;
      if (d > step) { sw.x += (dx / d) * step; sw.y += (dy / d) * step; } else { sw.x = sw.gx; sw.y = sw.gy; }
    }
  }
  function woeUpdate(p, dt, world) {
    const sw = p.sw;
    swarmStep(sw, world);
    if (sw.age >= sw.dur) { p.life = 0; return; }
    p.life = Math.max(p.life, 0.2);
    const a = sw.ph + p.k * (TAU / sw.n) + Math.sin(sw.age * 7 + p.k) * 0.25;
    const R = sw.r * (0.75 + 0.25 * Math.sin(sw.age * 3 + p.k * 1.7));
    p.x = sw.x + Math.cos(a) * R;
    p.y = sw.y + Math.sin(a) * R * 0.8;
    p.vx = 0; p.vy = 0;
    p.angle = a + Math.PI / 2;
    p.t01 = sw.age / sw.dur;
  }
  SPEC.swarm_of_woes = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const cell = densestCells(world, o.x, o.y, num(Sx.range, 520), 1)[0];
      if (!cell || !cell.n) return false;
      const n = Math.max(1, num(Sx.count, 6) + c.ca);
      const sw = {
        x: cell.x, y: cell.y, gx: cell.x, gy: cell.y, r: num(Sx.area, 68) * c.am, n, ph: rnd(world) * TAU,
        omega: num(Sx.omega, 4), age: 0, dur: num(Sx.duration, 3) * c.dm, follow: num(Sx.follow, 0) > 0, retarget: 0.5, lastT: -1,
      };
      for (let k = 0; k < n; k++) {
        const p = proj(c, {
          kind: c.kind, x: sw.x, y: sw.y, radius: num(Sx.radius, 10), damage: num(Sx.damage, 4), pierce: Infinity,
          hitCooldown: num(Sx.tick, 0.3), life: sw.dur + 0.5, phase: 'swarm', update: woeUpdate, onHit: shotHitCommon,
        });
        if (p) { p.sw = sw; p.k = k; p.hs = hsrc(c); }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  function metRunnersOf(world) {
    const cands = [
      world && world.metRunners, world && world.met,
      world && world.cfg && world.cfg.metRunners, world && world.config && world.config.metRunners,
      world && world.runConfig && world.runConfig.metRunners,
    ];
    let met = null;
    for (const m of cands) if (Array.isArray(m) && m.length) { met = m.slice(); break; }
    if (!met) met = ['alkaios', 'deianira'];
    const chain = world && (world.chain || (world.run && world.run.chain));
    if (Array.isArray(chain)) for (const r of chain) if (met.indexOf(r) < 0) met.push(r);
    const excl = (DATA().BORROWED_GIFT && DATA().BORROWED_GIFT.exclude) || ['pandora'];
    if (met.indexOf('alkaios') < 0) met.push('alkaios');
    return met.filter(r => excl.indexOf(r) < 0 && SLOT_A[r]);
  }
  function slotAOf(rid) {
    const r = DATA().RUNNERS && DATA().RUNNERS[rid];
    return (r && r.slots && r.slots.A) || (r && r.startWeapon) || SLOT_A[rid] || null;
  }
  SPEC.borrowed_gift = {
    fire(c) {
      const { S: Sx, w, world } = c;
      const m = w.mem;
      if (!m.borrowed) m.borrowed = {};
      const pool = metRunnersOf(world).filter(r => slotAOf(r) && IMPL[slotAOf(r)]);
      if (!pool.length) return false;
      const want = Math.max(1, num(Sx.count, 1));
      const lvl = clamp(Math.round(num(Sx.borrowLevel, 3)), 1, 5);
      const picks = [];
      for (let i = 0; i < want; i++) {
        const choices = pool.filter(r => r !== m.last && picks.indexOf(r) < 0);
        const from = choices.length ? choices : pool.filter(r => picks.indexOf(r) < 0);
        if (!from.length) break;
        const r = from[Math.floor(rnd(world) * from.length) % from.length];
        picks.push(r);
        m.last = r;
      }
      let fired = 0;
      for (const rid of picks) {
        const wid = slotAOf(rid);
        let bw = m.borrowed[wid];
        const ws = DATA().weaponStats;
        const st = typeof ws === 'function' ? ws(wid, lvl, false) : null;
        if (!bw) {
          bw = { id: wid, level: lvl, evolved: false, timer: 0, stats: st, mem: {}, borrowed: true, mute: true, origin: w.origin || null, owner: w };
          m.borrowed[wid] = bw;
        }
        bw.level = lvl; bw.stats = st || bw.stats; bw.origin = w.origin || null;
        if (wid === 'labrys_whirl') {
          const lend = DATA().BORROWED_GIFT && DATA().BORROWED_GIFT.special && DATA().BORROWED_GIFT.special.labrys_whirl;
          bw.mem.lendUntil = nowT(world) + num(lend && lend.sec, 3);
          bw.mem.countOverride = num(lend && lend.axes, 2);
          fired++;
        } else {
          const impl = IMPL[wid];
          if (impl && impl.fire(bw, world) !== false) fired++;
        }
        csfx(c, 'fire_borrowed_gift', { weapon: wid });
      }
      return fired > 0 ? true : false;
    },
    update(c, dt) {
      const m = c.w.mem;
      if (!m.borrowed) return;
      for (const wid in m.borrowed) {
        const bw = m.borrowed[wid];
        const impl = IMPL[wid];
        if (impl && impl.update) impl.update(bw, dt, c.world);
      }
    },
  };

  SPEC.hopes_light = {
    alwaysOn: true,
    update(c, dt) {
      const { S: Sx, w, world } = c;
      const m = w.mem;
      const n = num(Sx.count, 1) + c.ca;
      const stun = num(Sx.stun, 0.5) * c.dm;
      const orbs = orbitSync(c, 'orbs', n, {
        r: num(Sx.area, 120) * c.am, omega: num(Sx.omega, 1.2), radius: num(Sx.radius, 18) * c.am, damage: num(Sx.damage, 10),
        tick: num(Sx.tick, 0.6) * c.rehit, status: stun > 0 ? { stun: { sec: stun } } : null,
      }, dt);
      // a boss never comes inside the orbit, so each orb lances a ray of light at a boss within rayRange every rayEvery s
      // (rayMult × the orb's damage; the orbit's bossMult applies as for any hit)
      const boss = world.boss;
      const rayEvery = num(Sx.rayEvery, 0);
      if (rayEvery > 0 && boss && hittable(boss)) {
        m.ray = num(m.ray, 0) + dt;
        if (m.ray >= rayEvery * c.rehit) {
          m.ray = 0;
          const hs = hsrc(c), rr = num(Sx.rayRange, 450);
          for (const p of orbs) {
            if (!p || Math.hypot(boss.x - p.x, boss.y - p.y) - eR(boss) > rr) continue;
            if (hitE(hs, boss, num(Sx.damage, 10) * num(Sx.rayMult, 1), {})) fxAdd(world, 'lightning', p.x, p.y, { x2: boss.x, y2: boss.y - eR(boss) * 0.5, life: 0.16, color: '#FFF2B0' });
          }
        }
      } else m.ray = 0;
      if (c.shade || c.borrowed) return;
      m.heal = num(m.heal, 0) + dt;
      const every = Math.max(0.5, num(Sx.healEvery, 5));
      if (m.heal >= every) {
        m.heal -= every;
        if (world.inHandoff !== true) {
          healRunner(world, num(Sx.heal, 2));
          csfx(c, 'fire_hopes_light');
          const r = runnerOf(world);
          fxAdd(world, 'shield', r.x, r.y - 30, { r: 20, life: 0.35, color: '#FFE9A8' });
        }
      }
    },
    fire() { return true; },
    reset(c) { orbitClear(c.w.mem, 'orbs'); },
  };

  /* ================================================================== */
  /* ORPHEUS                                                            */
  /* ================================================================== */
  SPEC.lyre_pulse = {
    fire(c) {
      const { S: Sx, P } = c;
      const r = num(Sx.area, 200) * c.am;
      const ring = () => pulse(c, {
        r, speed: num(Sx.speed, 400), damage: num(Sx.damage, 16), eraseShots: !!(c.ev && num(P.eraseShots, 1)),
        slow: c.ev ? { frac: num(P.slow, 0.3), sec: num(P.slowSec, 1) * c.dm } : null, follow: true,
        scale: r / (l1Size(c.base, 'area') || 200),
      });
      ring();
      const n = Math.max(1, num(Sx.count, 1));
      for (let i = 1; i < n; i++) enqueue(c, num(Sx.ringDelay, 0.3) * i, () => { ring(); csfx(c, 'fire_' + c.kind, { pitch: 1.12 }); });
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  function noteUpdate(p, dt, world) {
    p.trav += Math.hypot(p.vx, p.vy) * dt;
    p.hop = Math.abs(Math.sin((p.trav / p.gap) * Math.PI));
    p.angle = Math.atan2(p.vy, p.vx);
    if (p.trav >= p.gap * (p.done + 1)) {
      p.done++;
      if (!quiet(world, p)) {
        burstAt(p.hs, world, p.x, p.y, p.br, p.dmg, { fx: p.kind + '_burst', fxLife: 0.3 });
        if (p.cRef) csfx(p.cRef, 'fire_skipping_song', { pitch: Math.pow(2, (2 * Math.min(10, p.done - 1)) / 12) });
      }
      if (p.done >= p.bounces) p.life = 0;
    }
  }
  SPEC.skipping_song = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const dirs = num(Sx.backward, 0) > 0 ? [1, -1] : [1];
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const sp = num(Sx.speed, 650) * c.ps;
      const gap = num(Sx.bounceGap, 120);
      const bounces = Math.max(1, Math.round(num(Sx.bounces, 3)));
      for (const dir of dirs) {
        const t = sideNearest(world, o.x, o.y, 560, dir);
        let a = t ? aimAt(o, t, 0, sp) : (dir > 0 ? 0 : Math.PI);
        // "bounces along the road": keep the line mostly horizontal
        const lim = 35 * DEG;
        if (dir > 0) a = clamp(a, -lim, lim);
        else a = a > 0 ? clamp(a, Math.PI - lim, Math.PI) : clamp(a, -Math.PI, -Math.PI + lim);
        for (let i = 0; i < n; i++) {
          const aa = a + (i - (n - 1) / 2) * 10 * DEG;
          const p = carrier(c, {
            kind: c.kind, x: o.x, y: o.y, vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, radius: num(Sx.radius, 8),
            life: (gap * bounces) / sp + 0.4, angle: aa, phase: 'note', update: noteUpdate,
          });
          if (p) {
            p.trav = 0; p.gap = gap; p.done = 0; p.bounces = bounces; p.br = num(Sx.area, 54) * c.am; p.dmg = num(Sx.damage, 18);
            p.hs = hsrc(c); p.cRef = c; p.hop = 0;
          }
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.lament = {
    alwaysOn: true,
    update(c, dt) {
      const { S: Sx, w, world, o } = c;
      const m = w.mem;
      const len = num(Sx.length, num(Sx.area, 300)) * c.am;
      const half = (num(Sx.angle, 26) / 2) * DEG;
      const dirs = Math.max(1, Math.round(num(Sx.dirs, 1)));
      m.aimT = num(m.aimT, 0) - dt;
      if (m.aimT <= 0) {
        m.aimT = 0.25;
        const cell = densestCells(world, o.x, o.y, 520, 1)[0];
        m.want = cell && cell.n ? Math.atan2(cell.y - o.y, cell.x - o.x) : num(m.want, 0);
        m.hasT = !!(cell && cell.n);
      }
      m.ang = num(m.ang, num(m.want, 0));
      const d = angDiff(num(m.want, 0), m.ang);
      m.ang += clamp(d, -3.5 * dt, 3.5 * dt);
      if (!Array.isArray(m.cones)) m.cones = [];
      for (let k = 0; k < Math.max(dirs, m.cones.length); k++) {
        if (k >= dirs) { if (m.cones[k]) m.cones[k].life = 0; continue; }
        let p = m.cones[k];
        if (!liveRef(p, world)) {
          p = m.cones[k] = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: len, len, life: 0.25, phase: 'cone' });
        }
        if (!p) continue;
        p.x = o.x; p.y = o.y; p.len = len; p.radius = len; p.angle = m.ang + k * Math.PI; p.spread = half * 2;
        p.life = 0.25; p.active = !!m.hasT; p.seenT = nowT(world); p.scale = len / (l1Size(c.base, 'length') || 300);
      }
      m.cones.length = dirs;
      const tk = num(Sx.tick, 0.5) * c.rehit;
      m.tk = num(m.tk, 0) + dt;
      if (m.hasT) {
        m.snd = num(m.snd, 0) - dt;
        if (m.snd <= 0) { m.snd = 0.4; csfx(c, 'fire_lament', { dur: 0.6 }); }
      }
      if (m.tk >= tk) {
        m.tk -= tk;
        if (m.tk > tk) m.tk = 0;
        if (world.inHandoff === true) return;
        const dmg = num(Sx.dps, 10) * num(Sx.tick, 0.5);
        const st = { slow: stSlow(num(Sx.slow, 0.3), tk + 0.2) };
        const hs = hsrc(c);
        const hitSet = new Set();
        for (let k = 0; k < dirs; k++) {
          for (const e of inCone(world, o.x, o.y, m.ang + k * Math.PI, half, len)) {
            if (hitSet.has(e)) continue;
            hitSet.add(e);
            hitE(hs, e, dmg, { status: st });
          }
        }
      }
    },
    fire() { return true; },
    reset(c) { const m = c.w.mem; if (Array.isArray(m.cones)) for (const p of m.cones) if (p) p.life = 0; m.cones = []; },
  };

  const SPIRIT_SLOTS = [[-18, -62], [-24, 34], [-50, -30], [-52, 14], [6, -80], [-70, -6]];
  SPEC.echo_choir = {
    update(c, dt) {
      const { S: Sx, w, world, o } = c;
      const m = w.mem;
      const n = Math.max(0, num(Sx.count, 2) + c.ca);
      if (!Array.isArray(m.spirits)) m.spirits = [];
      m.bob = num(m.bob, 0) + dt;
      for (let i = 0; i < Math.max(n, m.spirits.length); i++) {
        if (i >= n) { if (m.spirits[i]) m.spirits[i].life = 0; continue; }
        let a = m.spirits[i];
        const slot = SPIRIT_SLOTS[i % SPIRIT_SLOTS.length];
        const ring = Math.floor(i / SPIRIT_SLOTS.length);
        const gx = o.x + slot[0] - ring * 20, gy = o.y + slot[1] + Math.sin(m.bob * 2.2 + i * 1.3) * 4;
        if (!liveRef(a, world)) {
          a = m.spirits[i] = addAllyObj(world, {
            kind: c.kind, x: gx, y: gy, life: 0.3, hp: Infinity, maxHp: Infinity, radius: 10, untargetable: true,
            team: 'ally', draw: 'spirit', facing: 1, anim: 'idle', animT: 0, update: null,
          });
        }
        if (!a) continue;
        a.x += (gx - a.x) * Math.min(1, dt * 10);
        a.y += (gy - a.y) * Math.min(1, dt * 10);
        a.life = 0.3; a.seenT = nowT(world); a.animT = num(a.animT, 0) + dt;
        if (a.anim === 'attack' && a.animT > 0.25) a.anim = 'idle';
      }
      m.spirits.length = n;
    },
    fire(c) {
      const { S: Sx, w, world, o } = c;
      const m = w.mem;
      if (!nearest(world, o.x, o.y, num(Sx.range, 520) + 60)) return false;
      const spirits = Array.isArray(m.spirits) ? m.spirits : [];
      const sp = num(Sx.speed, 700) * c.ps;
      const n = Math.max(0, num(Sx.count, 2) + c.ca);
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = spirits[i];
        const sx = a ? a.x : o.x - 20, sy = a ? a.y : o.y - 40;
        const t = nearest(world, sx, sy, num(Sx.range, 520) + 60);
        if (!t) continue;
        const ang = Math.atan2(t.y - sy, t.x - sx);
        shot(c, {
          kind: c.base + '_note', x: sx, y: sy, ang, speed: sp, radius: num(Sx.radius, 6), damage: num(Sx.damage, 12),
          pierce: num(Sx.pierce, 0) + c.pa, life: 1.1,
        });
        if (a) { a.anim = 'attack'; a.animT = 0; }
        any = true;
      }
      if (!any) return false;
      csfx(c, 'fire_' + c.kind);
      return true;
    },
    reset() { /* spirits re-sync on the next update */ },
  };

  /* ------------------------------------------------------------------ */
  /* Build G.WEAPONS_IMPL                                                */
  /* ------------------------------------------------------------------ */
  for (const id of WEAPON_IDS) {
    if (!SPEC[id]) { report('missing spec ' + id, new Error('no spec')); continue; }
    IMPL[id] = makeWeapon(id);
  }
  for (const evo in EVO_BASE) if (IMPL[EVO_BASE[evo]]) IMPL[evo] = IMPL[EVO_BASE[evo]];

  /* ================================================================== */
  /* ABILITIES (DESIGN §4, §3.6)                                        */
  /* ================================================================== */
  function hpFrac(world) { const r = runnerOf(world); return num(r.hp, 1) / Math.max(1, num(r.maxHp, 1)); }
  function shotsWithin(world, r) { return shotsNear(world, runnerOf(world).x, runnerOf(world).y, r).length; }
  function enemiesWithin(world, r, pred) { const R = runnerOf(world); return countWithin(world, R.x, R.y, r, pred); }
  /** DESIGN §3.7 danger at a point (core's dangerAt() is used when present). */
  function dangerAt(world, x, y) {
    if (world && typeof world.dangerAt === 'function') { const v = guard('dangerAt', () => world.dangerAt(x, y), null); if (typeof v === 'number') return v; }
    let d = 0;
    const L = hostileShots(world);
    for (let i = 0; i < L.length; i++) {
      const p = L[i];
      if (!shotLive(p)) continue;
      const dx = x - p.x, dy = y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 120) continue;
      const closing = ((p.vx || 0) * dx + (p.vy || 0) * dy) / (dist || 1);
      const tti = closing > 1 ? dist / closing : 9;
      d += 40 / Math.max(0.15, tti);
    }
    const E = enemiesOf(world);
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (!hittable(e)) continue;
      if (Math.hypot(e.x - x, e.y - y) <= 75) d += 25;
    }
    const zones = world && (world.enemyZones || world.zones);
    if (Array.isArray(zones)) for (const z of zones) if (z && typeof z.r === 'number' && Math.hypot(z.x - x, z.y - y) <= z.r) d += 150;
    const tgs = world && world.telegraphs;
    if (Array.isArray(tgs)) for (const tg of tgs) if (tg && tg.shape === 'circle' && typeof tg.r === 'number' && Math.hypot(tg.x - x, tg.y - y) <= tg.r) d += 200;
    return d;
  }

  function makeAbility(id, spec) {
    const rid = ABILITY_RUNNER[id];
    return {
      id,
      use(a, world) {
        return guard(id + '.use', () => {
          if (!a || !world) return false;
          tick(world);
          if (!a.mem || typeof a.mem !== 'object') a.mem = {};
          S(world).abilities[id] = a;
          const ok = spec.use(a, world);
          if (ok === false) return false;
          sfx(world, 'ability_' + rid);
          return true;
        }, false);
      },
      update(a, dt, world) {
        guard(id + '.update', () => {
          if (!a || !world) return;
          tick(world);
          if (!a.mem || typeof a.mem !== 'object') a.mem = {};
          S(world).abilities[id] = a;
          dt = num(dt, num(world.dt, 1 / 60));
          if (spec.update) spec.update(a, dt, world);
          traitTick(world, dt);
        });
      },
      autoWanted(a, world) {
        return guard(id + '.autoWanted', () => {
          if (!world) return false;
          if (a && a.active && spec.noAutoWhileActive) return false;
          return !!spec.auto(a || {}, world);
        }, false);
      },
      // core.js calls the ABILITY's passive when a runner takes the reins (CONTRACT: "a trait applied once"),
      // so this also applies that runner's trait.
      passive(a, world) {
        guard(id + '.passive', () => {
          if (spec.passive) spec.passive(a || {}, world);
          const tid = RUNNER_TRAIT[runnerIdOf(world) || rid] || RUNNER_TRAIT[rid];
          const tr = tid ? AB[tid] : null;
          if (tr && tr.isTrait && typeof tr.passive === 'function') tr.passive(a, world);
        });
      },
    };
  }
  function autoCfg(id) { const ad = abilityData(id); return ad.auto || {}; }

  // --- Alkaios: Nemean Roar ------------------------------------------
  function roarUpdate(p, dt, world) {
    p.age += dt;
    const h = runnerOf(world);
    p.x = h.x; p.y = h.y;
    const cur = p.maxR * Math.min(1, p.age / p.ringSec);
    p.r = cur; p.radius = Math.max(1, cur); p.t01 = Math.min(1, p.age / (p.ringSec + 0.25));
    if (p.age > p.ringSec + 0.25) { p.life = 0; return; }
    if (quiet(world, p)) return;
    for (const e of inCircle(world, h.x, h.y, cur)) {
      if (p.hitSet.has(e)) continue;
      p.hitSet.add(e);
      hitE(p.hs, e, p.dmg, { knock: outward(h.x, h.y, e, p.knk), status: { stun: { sec: p.stun } } });
    }
    for (const s of shotsNear(world, h.x, h.y, cur)) killShot(world, s);
  }
  AB.nemean_roar = makeAbility('nemean_roar', {
    use(a, world) {
      const c = actx(world, 'nemean_roar');
      const h = runnerOf(world);
      const p = carrier(c, { kind: 'nemean_roar', x: h.x, y: h.y, radius: 1, r: 0, life: 1, phase: 'ring', update: roarUpdate });
      if (!p) return false;
      p.age = 0; p.ringSec = Math.max(0.05, abNum('nemean_roar', 'ringSec')); p.maxR = abNum('nemean_roar', 'radius');
      p.dmg = abNum('nemean_roar', 'damage') * abilityMult(world); p.stun = abNum('nemean_roar', 'stun') * durM(world);
      p.knk = abNum('nemean_roar', 'knock') * knockM(world); p.hitSet = new Set(); p.hs = hsrc(c);
      if (typeof world.shake === 'function') world.shake(abNum('nemean_roar', 'shake') || 0.4, 0.35);
      a.active = true; a.timeLeft = p.ringSec; a.mem.until = nowT(world) + p.ringSec;
      return true;
    },
    update(a, dt, world) {
      if (a.active && nowT(world) >= num(a.mem.until, 0)) { a.active = false; a.timeLeft = 0; }
      else if (a.active) a.timeLeft = Math.max(0, num(a.mem.until, 0) - nowT(world));
    },
    auto(a, world) {
      const au = autoCfg('nemean_roar');
      const ew = au.enemiesWithin || { count: 6, range: 270 };
      const sw = au.shotsWithin || { count: 4, range: 160 };
      return enemiesWithin(world, ew.range) >= ew.count || shotsWithin(world, sw.range) >= sw.count || hpFrac(world) < num(au.hpBelow, 0.35);
    },
  });

  // --- Deianira: Poisoned Gift (the Nessus Mark) ---------------------
  AB.poisoned_gift = makeAbility('poisoned_gift', {
    use(a, world) {
      const sec = abNum('poisoned_gift', 'markSec') * durM(world);
      const t = nowT(world);
      if (!(a.mem.marks instanceof Map)) a.mem.marks = new Map();
      const list = screenEnemies(world);
      if (world.boss && hittable(world.boss) && list.indexOf(world.boss) < 0) list.push(world.boss);
      for (const e of list) a.mem.marks.set(e, t + sec);
      a.mem.dps = abNum('poisoned_gift', 'dps') * abilityMult(world);
      a.mem.tk = 0.5;
      a.active = a.mem.marks.size > 0;
      a.timeLeft = sec;
      for (const e of list) fxAdd(world, 'nessus_mark', e.x, e.y - 10, { r: eR(e) + 8, life: sec, follow: e });
      return true;
    },
    update(a, dt, world) {
      const marks = a.mem.marks;
      if (!(marks instanceof Map) || !marks.size) { a.active = false; a.timeLeft = 0; return; }
      const t = nowT(world);
      const hs = { W: world, w: null, id: 'poisoned_gift', tempo: false, bonusXp: 0 };
      // jumps: a marked enemy that dies passes the mark to its 2 nearest unmarked enemies within 200 u
      for (const [e, until] of Array.from(marks)) {
        if (until <= t) { marks.delete(e); continue; }
        if (isDead(e)) {
          marks.delete(e);
          const left = until - t;
          const skip = new Set(marks.keys());
          skip.add(e);
          const nx = nearestN(world, e.x, e.y, abNum('poisoned_gift', 'jumpRange'), Math.max(1, abNum('poisoned_gift', 'jumps')), skip);
          for (const n2 of nx) {
            marks.set(n2, t + left);
            fxAdd(world, 'lightning', e.x, e.y - 8, { x2: n2.x, y2: n2.y - 8, life: 0.25, color: '#7CFF6B' });
            fxAdd(world, 'nessus_mark', n2.x, n2.y - 10, { r: eR(n2) + 8, life: left, follow: n2 });
          }
        } else if (!hittable(e)) {
          // pigged or charmed: the mark falls away
          marks.delete(e);
        }
      }
      a.mem.tk = num(a.mem.tk, 0.5) + dt;
      if (a.mem.tk >= 0.5 && world.inHandoff !== true) {
        a.mem.tk -= 0.5;
        a.mem.fx = num(a.mem.fx, 0) + 1;
        for (const [e] of marks) {
          hitE(hs, e, num(a.mem.dps, 25) * 0.5, { type: 'poison' });
          if (a.mem.fx % 2 === 0) fxAdd(world, 'poison', e.x, e.y - 10, { r: eR(e) + 6, life: 0.9, follow: e, color: '#7CFF6B' });
        }
      }
      let maxLeft = 0;
      for (const [, u] of marks) maxLeft = Math.max(maxLeft, u - t);
      a.active = marks.size > 0;
      a.timeLeft = maxLeft;
    },
    auto(a, world) {
      const au = autoCfg('poisoned_gift');
      if (screenEnemies(world).length >= num(au.enemiesOnScreen, 12)) return true;
      const b = world.boss;
      return !!(b && alive(b) && num(b.hp, 0) / Math.max(1, num(b.maxHp, 1)) > num(au.bossHpAbove, 0.40));
    },
  });

  // --- Atalanta: Swift Foot -------------------------------------------
  AB.swift_foot = makeAbility('swift_foot', {
    use(a, world) {
      const r = runnerOf(world);
      const dist = abNum('swift_foot', 'distance');
      const box = chariotBox(world);
      let fx = num(r.vx, 0), fy = num(r.vy, 0);
      const sp = Math.hypot(fx, fy);
      if (sp > 25) { fx /= sp; fy /= sp; }
      else {
        // standing still: straight up or down toward the side with less danger
        const upY = Math.max(box.y0, r.y - dist), dnY = Math.min(box.y1, r.y + dist);
        const du = dangerAt(world, r.x, upY) + (r.y - upY < dist * 0.4 ? 60 : 0);
        const dd = dangerAt(world, r.x, dnY) + (dnY - r.y < dist * 0.4 ? 60 : 0);
        fx = 0; fy = du <= dd ? -1 : 1;
      }
      const x1 = clamp(r.x + fx * dist, box.x0, box.x1), y1 = clamp(r.y + fy * dist, box.y0, box.y1);
      a.mem.dash = { t: 0, dur: 0.15, x0: r.x, y0: r.y, x1, y1 };
      const inv = abNum('swift_foot', 'invuln');
      setInvuln(world, inv);
      const s = S(world);
      const t = nowT(world);
      s.fireRateFrom = t + inv;
      s.fireRateUntil = t + inv + abNum('swift_foot', 'fireRateSec');
      s.fireRateBonus = abNum('swift_foot', 'fireRateBonus') || 1;
      a.active = true; a.timeLeft = inv + abNum('swift_foot', 'fireRateSec'); a.mem.until = s.fireRateUntil;
      fxAdd(world, 'swift_foot', r.x, r.y, { angle: Math.atan2(-fy, -fx), r: Math.max(40, Math.hypot(x1 - r.x, y1 - r.y)), life: 0.35 });
      return true;
    },
    update(a, dt, world) {
      const d = a.mem.dash;
      if (d) {
        d.t += dt;
        const u = Math.min(1, d.t / d.dur);
        const e = 1 - (1 - u) * (1 - u);
        const r = world.runner;
        if (r) { r.x = d.x0 + (d.x1 - d.x0) * e; r.y = d.y0 + (d.y1 - d.y0) * e; r.dashing = u < 1; }
        if (u < 1 && Math.floor(d.t * 40) % 2 === 0) fxAdd(world, 'dust', r ? r.x : d.x0, r ? r.y : d.y0, { r: 14, life: 0.3 });
        if (u >= 1) { a.mem.dash = null; if (r) r.dashing = false; }
      }
      const left = num(a.mem.until, 0) - nowT(world);
      a.active = left > 0; a.timeLeft = Math.max(0, left);
    },
    auto(a, world) {
      const au = autoCfg('swift_foot');
      const r = runnerOf(world);
      if (dangerAt(world, r.x, r.y) > num(au.danger, 120)) return true;
      const bw = au.bodiesWithin || { count: 3, range: 80 };
      return enemiesWithin(world, bw.range) >= bw.count;
    },
  });

  // --- Medea: Helios' Serpents ----------------------------------------
  AB.helios_serpents = makeAbility('helios_serpents', {
    use(a, world) {
      a.mem.until = nowT(world) + abNum('helios_serpents', 'duration') * durM(world);
      a.mem.ser = a.mem.ser || [];
      a.mem.serPh = num(a.mem.serPh, 0);
      a.active = true;
      return true;
    },
    update(a, dt, world) {
      const t = nowT(world);
      const left = num(a.mem.until, 0) - t;
      if (!(left > 0)) {
        if (a.mem.ser && a.mem.ser.length) { for (const p of a.mem.ser) if (p) p.life = 0; a.mem.ser = []; }
        a.active = false; a.timeLeft = 0;
        return;
      }
      a.active = true; a.timeLeft = left;
      const c = actx(world, 'helios_serpents');
      const am = abilityMult(world);
      const spec = {
        mem: a.mem, kind: 'helios_serpents', r: abNum('helios_serpents', 'radius'), omega: abNum('helios_serpents', 'omega') || 2.5,
        radius: 18, damage: abNum('helios_serpents', 'damage') * am, tick: abNum('helios_serpents', 'tick') || 0.4,
        status: { burn: { dps: abNum('helios_serpents', 'burnDps') * am, sec: abNum('helios_serpents', 'burnSec') * durM(world) } },
      };
      const arr = orbitSync(c, 'ser', Math.max(1, abNum('helios_serpents', 'count') || 2), spec, dt);
      for (const p of arr) {
        if (!p) continue;
        p.t01 = 1 - left / Math.max(0.1, abNum('helios_serpents', 'duration'));
        for (const s of shotsNear(world, p.x, p.y, p.radius + 4)) killShot(world, s);
      }
    },
    auto(a, world) {
      const au = autoCfg('helios_serpents');
      const ew = au.enemiesWithin || { count: 8, range: 220 };
      return enemiesWithin(world, ew.range) >= ew.count || hpFrac(world) < num(au.hpBelow, 0.40);
    },
    noAutoWhileActive: true,
  });

  // --- Circe: Swinefall ------------------------------------------------
  AB.swinefall = makeAbility('swinefall', {
    use(a, world) {
      const am = abilityMult(world);
      const hs = { W: world, w: null, id: 'swinefall', tempo: false, bonusXp: 0 };
      const list = screenEnemies(world);
      if (world.boss && hittable(world.boss) && list.indexOf(world.boss) < 0) list.push(world.boss);
      let n = 0;
      for (const e of list) {
        if (e.isBoss) { hitE(hs, e, abNum('swinefall', 'bossDamage') * am, {}); fxAdd(world, 'charm', e.x, e.y - 20, { r: 40, life: 0.5, color: '#F4A6B8' }); }
        else if (isElite(e)) { hitE(hs, e, abNum('swinefall', 'eliteDamage') * am, { status: { slow: stSlow(abNum('swinefall', 'eliteSlow'), abNum('swinefall', 'eliteSlowSec') * durM(world)) } }); }
        else if (pigEnemy(world, e, 'swinefall', {})) n++;
      }
      a.mem.pigs = n;
      fxAdd(world, 'swinefall', viewW(world) / 2, num(viewOf(world).h, 540) / 2, { life: 1.2 });
      return true;
    },
    auto(a, world) {
      const au = autoCfg('swinefall');
      return screenEnemies(world, isRegular).length >= num(au.regularsOnScreen, 15) || hpFrac(world) < num(au.hpBelow, 0.30);
    },
  });

  // --- Penthesilea: Charge of the Amazons -------------------------------
  AB.amazon_charge = makeAbility('amazon_charge', {
    use(a, world) {
      const r = world.runner;
      if (!r) return false;
      const surge = Math.max(0.1, abNum('amazon_charge', 'surgeSec') || 0.35);
      a.mem.ch = { ph: 0, t: 0, x0: r.x, surge, back: abNum('amazon_charge', 'returnSec') || 0.6, dist: abNum('amazon_charge', 'distance'), hit: new Set(), xs: r.x };
      setInvuln(world, surge + 0.05);
      r.surging = true; r.unclamped = true;
      a.active = true; a.timeLeft = surge + a.mem.ch.back;
      fxAdd(world, 'amazon_charge', r.x, r.y, { life: surge + 0.3, follow: r });
      if (typeof world.shake === 'function') world.shake(0.3, 0.3);
      return true;
    },
    update(a, dt, world) {
      const ch = a.mem.ch;
      const r = world.runner;
      if (!ch || !r) { a.active = false; return; }
      ch.t += dt;
      if (ch.ph === 0) {
        const u = Math.min(1, ch.t / ch.surge);
        r.x = ch.x0 + ch.dist * (1 - (1 - u) * (1 - u));
        r.vx = 0;
        r.surging = true; r.unclamped = true;
        if (world.inHandoff !== true) {
          const am = abilityMult(world);
          const hs = { W: world, w: null, id: 'amazon_charge', tempo: false, bonusXp: 0 };
          const reach = num(r.radius, 16) + 34;
          for (const e of inCircle(world, r.x + 20, r.y, reach)) {
            if (ch.hit.has(e)) continue;
            ch.hit.add(e);
            hitE(hs, e, abNum('amazon_charge', 'damage') * am, { knock: outward(r.x, r.y, e, abNum('amazon_charge', 'knock') * knockM(world)) });
          }
          if (Math.floor(ch.t * 30) % 2 === 0) fxAdd(world, 'dust', r.x - 30, r.y + 4, { r: 18, life: 0.35 });
        }
        if (u >= 1) { ch.ph = 1; ch.t = 0; ch.xs = r.x; }
        a.timeLeft = ch.surge - ch.t + ch.back;
      } else {
        const box = chariotBox(world);
        const target = clamp(ch.x0, box.x0, box.x1);
        const u = Math.min(1, ch.t / ch.back);
        r.x = ch.xs + (target - ch.xs) * (u * u * (3 - 2 * u));
        r.vx = 0;
        a.timeLeft = Math.max(0, ch.back - ch.t);
        if (u >= 1) { a.mem.ch = null; r.surging = false; r.unclamped = false; a.active = false; a.timeLeft = 0; }
      }
    },
    auto(a, world) {
      const au = autoCfg('amazon_charge');
      const r = runnerOf(world);
      const ahead = num(au.eliteOrBossAhead, 300);
      const L = enemiesOf(world);
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (!hittable(e) || !(e.isBoss || isElite(e))) continue;
        const dx = e.x - r.x;
        if (dx > 0 && dx - eR(e) <= ahead && Math.abs(e.y - r.y) <= 110 + eR(e)) return true;
      }
      const ew = au.enemiesWithin || { count: 6, range: 200 };
      return enemiesWithin(world, ew.range) >= ew.count;
    },
    noAutoWhileActive: true,
  });

  // --- Ariadne: Labyrinth Gate -----------------------------------------
  function gateUpdate(p, dt, world) {
    p.age += dt;
    const h = runnerOf(world);
    p.x = h.x; p.y = h.y;
    p.t01 = Math.min(1, p.age / p.dur);
    if (p.age >= p.dur) { p.life = 0; return; }
    if (quiet(world, p)) return;
    const half = p.size / 2;
    const band = 12;
    const L = hostileShots(world);
    for (let i = 0; i < L.length; i++) {
      const s = L[i];
      if (!shotLive(s)) continue;
      const d = Math.max(Math.abs(s.x - h.x), Math.abs(s.y - h.y));
      if (Math.abs(d - half) <= band + num(s.radius, 5)) killShot(world, s);
    }
    const t = nowT(world);
    const E = enemiesOf(world);
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (!hittable(e)) continue;
      const d = Math.max(Math.abs(e.x - h.x), Math.abs(e.y - h.y));
      if (Math.abs(d - half) > band + eR(e)) continue;
      const last = p.pushed.get(e);
      if (last !== undefined && t - last < 0.4) continue;
      p.pushed.set(e, t);
      const k = outward(h.x, h.y, e, p.push);
      pushEnemy(world, e, k.x, k.y, 'labyrinth_gate');
    }
  }
  AB.labyrinth_gate = makeAbility('labyrinth_gate', {
    use(a, world) {
      const c = actx(world, 'labyrinth_gate');
      const h = runnerOf(world);
      const dur = abNum('labyrinth_gate', 'duration') * durM(world);
      const size = abNum('labyrinth_gate', 'size');
      const p = carrier(c, { kind: 'labyrinth_gate', x: h.x, y: h.y, radius: size / 2, size, life: dur, maxLife: dur, phase: 'walls', update: gateUpdate });
      if (!p) return false;
      p.age = 0; p.dur = dur; p.size = size; p.push = abNum('labyrinth_gate', 'push') * knockM(world); p.pushed = new Map();
      a.mem.until = nowT(world) + dur; a.active = true; a.timeLeft = dur;
      return true;
    },
    update(a, dt, world) {
      const left = num(a.mem.until, 0) - nowT(world);
      a.active = left > 0; a.timeLeft = Math.max(0, left);
    },
    auto(a, world) {
      const au = autoCfg('labyrinth_gate');
      const sw = au.shotsWithin || { count: 5, range: 200 };
      const ew = au.enemiesWithin || { count: 10, range: 220 };
      return shotsWithin(world, sw.range) >= sw.count || enemiesWithin(world, ew.range) >= ew.count;
    },
    noAutoWhileActive: true,
  });

  // --- Pandora: Open the Lid -------------------------------------------
  function lidData(k) {
    const ad = abilityData('open_the_lid');
    return (ad.effectData && ad.effectData[k]) || LID[k] || {};
  }
  AB.open_the_lid = makeAbility('open_the_lid', {
    use(a, world) {
      const ad = abilityData('open_the_lid');
      const effects = Array.isArray(ad.effects) && ad.effects.length ? ad.effects : LID_ORDER;
      const choices = effects.filter(k => k !== a.mem.last);
      const pick = choices[Math.floor(rnd(world) * choices.length) % choices.length] || effects[0];
      a.mem.last = pick;
      a.lastRoll = pick; a.lastRollName = lidData(pick).name || pick;
      const am = abilityMult(world);
      const r = runnerOf(world);
      const hs = { W: world, w: null, id: 'open_the_lid', tempo: false, bonusXp: 0 };
      const ed = lidData(pick);
      const dm = durM(world);
      if (pick === 'plague_storm') {
        const list = screenEnemies(world);
        if (world.boss && hittable(world.boss) && list.indexOf(world.boss) < 0) list.push(world.boss);
        for (const e of list) hitE(hs, e, num(ed.damage, 60) * am, { type: 'poison' });
        fxAdd(world, 'plague_storm', viewW(world) / 2, num(viewOf(world).h, 540) / 2, { life: 1.4 });
      } else if (pick === 'frost') {
        const list = screenEnemies(world);
        if (world.boss && hittable(world.boss) && list.indexOf(world.boss) < 0) list.push(world.boss);
        for (const e of list) {
          if (e.isBoss) applyStatus(world, e, { slow: stBossSlow(num(ed.bossSlow, 0.5), num(ed.bossSlowSec, 3) * dm) }, 'open_the_lid');
          else applyStatus(world, e, { stun: { sec: num(ed.freezeSec, 3) * dm }, petrify: { sec: num(ed.freezeSec, 3) * dm } }, 'open_the_lid');
          fxAdd(world, 'frost', e.x, e.y - 10, { r: eR(e) + 8, life: e.isBoss ? 0.6 : num(ed.freezeSec, 3) * dm, follow: e });
        }
      } else if (pick === 'golden_rain') {
        a.mem.rainUntil = nowT(world) + num(ed.sec, 8) * dm;
        a.mem.rainCoins = num(ed.coins, 2);
        a.mem.rainSet = new Set();
        fxAdd(world, 'golden_rain', viewW(world) / 2, 0, { life: num(ed.sec, 8) * dm });
      } else if (pick === 'hope') {
        healRunner(world, num(ed.healFrac, 0.4) * num(r.maxHp, 100));
        fxAdd(world, 'hope', r.x, r.y - 20, { r: 120, life: 0.8 });
        sfx(world, 'heal');
      } else if (pick === 'chaos') {
        const c = actx(world, 'open_the_lid');
        c.kind = 'open_the_lid_chaos';
        const n = Math.max(1, num(ed.count, 6));
        fxAdd(world, 'chaos', r.x, r.y - 24, { r: 90, life: 0.6 });
        for (let i = 0; i < n; i++) {
          const ang = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 2.6;
          shot(c, {
            kind: 'open_the_lid_chaos', x: r.x, y: r.y - 24, ang, speed: num(ed.speed, 320), radius: 8, damage: num(ed.damage, 40) * am,
            pierce: 0, life: num(ed.life, 4), turn: num(ed.turn, 4), target: randomIn(world, r.x, r.y, 600) || nearest(world, r.x, r.y, 800),
            retarget: (pp, w2) => nearest(w2, pp.x, pp.y, 800), hitCooldown: BIG,
          });
        }
      }
      if (typeof world.floatText === 'function') guard('floatText', () => world.floatText(a.lastRollName, r.x, r.y - 70));
      a.active = pick === 'golden_rain';
      a.timeLeft = pick === 'golden_rain' ? num(ed.sec, 8) * dm : 0;
      return true;
    },
    update(a, dt, world) {
      const t = nowT(world);
      if (num(a.mem.rainUntil, -1) > t) {
        a.active = true; a.timeLeft = a.mem.rainUntil - t;
        if (!(a.mem.rainSet instanceof Set)) a.mem.rainSet = new Set();
        const set = a.mem.rainSet;
        // every enemy that dies while the rain lasts drops +2 drachmae
        for (const e of Array.from(set)) {
          if (isDead(e)) { set.delete(e); dropCoins(world, e.x, e.y, num(a.mem.rainCoins, 2)); }
          else if (!hittable(e) || e.x < -60 || e.x > viewW(world) + 60) set.delete(e);
        }
        const L = enemiesOf(world);
        for (let i = 0; i < L.length; i++) if (hittable(L[i])) set.add(L[i]);
      } else if (a.mem.rainSet) {
        for (const e of a.mem.rainSet) if (isDead(e)) dropCoins(world, e.x, e.y, num(a.mem.rainCoins, 2));
        a.mem.rainSet = null;
        a.active = false; a.timeLeft = 0;
      }
    },
    auto(a, world) {
      const au = autoCfg('open_the_lid');
      return screenEnemies(world).length >= num(au.enemiesOnScreen, 10) || hpFrac(world) < num(au.hpBelow, 0.40);
    },
  });

  // --- Orpheus: Song of Stillness ---------------------------------------
  AB.song_of_stillness = makeAbility('song_of_stillness', {
    use(a, world) {
      const sec = abNum('song_of_stillness', 'sec') * durM(world);
      const vuln = abNum('song_of_stillness', 'vuln');
      const list = screenEnemies(world);
      if (world.boss && hittable(world.boss) && list.indexOf(world.boss) < 0) list.push(world.boss);
      for (const e of list) {
        const st = addVuln({}, vuln, sec, 'stillness');
        if (!e.isBoss) st.stun = { sec, stillness: true };
        applyStatus(world, e, st, 'song_of_stillness');
        fxAdd(world, 'stun', e.x, e.y - 18, { r: eR(e) + 6, life: sec, follow: e });
      }
      const R0 = runnerOf(world);
      fxAdd(world, 'song_of_stillness', R0.x, R0.y, { r: 330, life: 0.9 });
      a.mem.until = nowT(world) + sec; a.active = true; a.timeLeft = sec;
      return true;
    },
    update(a, dt, world) {
      const left = num(a.mem.until, 0) - nowT(world);
      a.active = left > 0; a.timeLeft = Math.max(0, left);
    },
    auto(a, world) {
      const au = autoCfg('song_of_stillness');
      const ew = au.enemiesWithin || { count: 10, range: 330 };
      if (enemiesWithin(world, ew.range) >= ew.count) return true;
      const b = world.boss;
      if (b && alive(b) && b.x > -20 && b.x < viewW(world) + 20) return true;
      return hpFrac(world) < num(au.hpBelow, 0.35);
    },
    noAutoWhileActive: true,
  });

  /* ================================================================== */
  /* TRAITS (passive, applied when the runner takes over)               */
  /* ================================================================== */
  function traitData(id) { return (DATA().TRAITS && DATA().TRAITS[id]) || {}; }
  const TRAIT_TICK = {
    venom_bloom(world) {
      const s = S(world);
      const t = nowT(world);
      const td = traitData('venom_bloom');
      for (const [e, until] of Array.from(s.poisoned)) {
        if (isDead(e)) {
          s.poisoned.delete(e);
          if (until >= t - 0.3 && e.dead !== 'pig' && !e.pig && !e.pigged) {
            // at most 10 clouds at once, and none on top of a live one (a crowd dying together makes one cloud,
            // and the clouds never crowd the weapons out of the projectile cap)
            const r0 = num(td.cloudR, 34);
            s.blooms = (s.blooms || []).filter(q => liveRef(q, world));
            if (s.blooms.length >= 10 || s.blooms.some(q => Math.hypot(q.x - e.x, q.y - e.y) < r0 * 0.8)) continue;
            const c = actx(world, 'venom_bloom', { x: e.x, y: e.y });
            // drawn as a small Robe of Nessus cloud (art_fx has no separate venom-bloom sprite); kill credit says venom_bloom
            const q = zone(c, {
              kind: 'robe_of_nessus_cloud', x: e.x, y: e.y, r: r0, dps: num(td.dps, 6), tick: 0.25,
              life: num(td.sec, 1) * durM(world), type: 'poison',
            });
            if (q) s.blooms.push(q);
          }
        }
      }
    },
    battle_queen(world) {
      const td = traitData('battle_queen');
      const r = runnerOf(world);
      const n = countWithin(world, r.x, r.y, num(td.range, 160));
      traitFxSet(world, 'damageBonus', Math.min(num(td.max, 0.12), num(td.perEnemy, 0.015) * n));
      traitFxSet(world, 'battleQueenEnemies', n);
    },
    clew(world, dt, s) {
      const td = traitData('clew');
      s.clewT = num(s.clewT, 0) + dt;
      const every = num(td.every, 4);
      if (s.clewT < every) return;
      s.clewT -= every;
      const r = runnerOf(world);
      const range = num(td.range, 400);
      if (typeof world.reelPickups === 'function') { world.reelPickups(r.x, r.y, range); return; }
      if (typeof world.vacuumPickups === 'function') { world.vacuumPickups(r.x, r.y, range); return; }
      const P = Array.isArray(world.pickups) ? world.pickups : null;
      if (!P) return;
      let shown = 0;
      for (const pk of P) {
        if (!pk || pk.dead || pk.collected) continue;
        if (Math.hypot(pk.x - r.x, pk.y - r.y) > range) continue;
        pk.mag = true; pk.magnet = true; pk.magnetized = true; pk.vacuum = true; pk.reel = true;
        if (shown++ < 12) fxAdd(world, 'clew', pk.x, pk.y, { x2: r.x, y2: r.y - 20, life: 0.4, color: td.threadColor || '#D3242E' });
      }
    },
  };
  function traitTick(world, dt) {
    if (world.isShade) return;
    const rid = runnerIdOf(world);
    const tid = RUNNER_TRAIT[rid];
    if (!tid || !TRAIT_TICK[tid]) return;
    const s = S(world);
    const t = nowT(world);
    if (s.traitT[tid] === t) return;
    s.traitT[tid] = t;
    guard('trait.' + tid, () => TRAIT_TICK[tid](world, num(dt, 1 / 60), s));
  }
  function makeTrait(id, fx) {
    return {
      id,
      isTrait: true,
      passive(a, world) {
        guard(id + '.passive', () => {
          if (!world) return;
          const s = S(world);
          s.traitT = {};
          if (id !== 'clew') s.clewT = 0;
          setTraitFx(world, Object.assign({ id }, fx(traitData(id))));
        });
      },
      update(a, dt, world) {
        guard(id + '.update', () => {
          if (!world) return;
          tick(world);
          if (TRAIT_RUNNER[id] === runnerIdOf(world)) traitTick(world, dt);
        });
      },
      use() { return false; },
      autoWanted() { return false; },
    };
  }
  AB.lion_pelt = makeTrait('lion_pelt', td => ({ projDamageTakenMult: num(td.projectileDamageMult, 0.85) }));
  AB.venom_bloom = makeTrait('venom_bloom', td => ({ venomBloom: { r: num(td.cloudR, 34), dps: num(td.dps, 6), sec: num(td.sec, 1) } }));
  AB.fleetfoot = makeTrait('fleetfoot', td => ({ dodgeChance: num(td.dodgeChance, 0.10), missText: td.missText || 'MISS' }));
  AB.witchs_bargain = makeTrait('witchs_bargain', td => ({ summonKillXp: num(td.summonKillShards, 1), summonsUseMultipliers: true }));
  AB.enchantress = makeTrait('enchantress', td => ({ pigCoinBonus: num(td.coinBonus, 0.25), charmCoinBonus: num(td.coinBonus, 0.25) }));
  AB.battle_queen = makeTrait('battle_queen', () => ({ damageBonus: 0 }));
  AB.clew = makeTrait('clew', td => ({ reelEvery: num(td.every, 4), reelRange: num(td.range, 400) }));
  AB.gift_bearer = makeTrait('gift_bearer', td => ({ firstLevelUpCards: num(td.firstLevelUpCards, 4) }));
  AB.tempo = makeTrait('tempo', td => ({ tempoEvery: num(td.everyNth, 4) }));

  /* ------------------------------------------------------------------ */
  /* Spawn helpers for foes.js (DESIGN §7.1: "where weapons.js exposes a  */
  /* spawn helper for that shape, foes.js may call it with hostile: true") */
  /* ------------------------------------------------------------------ */
  function hostileOrPlayer(world, p) {
    if (p.hostile) return world && typeof world.enemyShot === 'function' ? (world.enemyShot(p) || p) : null;
    return addP(world, p);
  }
  const HELPERS = {
    /** A straight or homing shot. o: {kind, x, y, angle, speed, radius, damage, pierce, life, homing, hostile, status} */
    straight(world, o) {
      return guard('helpers.straight', () => hostileOrPlayer(world, wrapHooks(Object.assign({
        kind: 'shot', x: 0, y: 0, vx: Math.cos(num(o.angle, 0)) * num(o.speed, 400), vy: Math.sin(num(o.angle, 0)) * num(o.speed, 400),
        ax: 0, ay: 0, radius: 5, damage: 8, pierce: 0, life: 2, hostile: false, homing: 0, returns: false, bounce: 0, hitCooldown: BIG,
        angle: num(o.angle, 0), spin: 0, scale: 1,
      }, o))), null);
    },
    /** A lobbed arc to a ground point that calls o.onLand(p, world) on landing. o: {kind, x, y, tx, ty, flight, hostile} */
    lob(world, o) {
      return guard('helpers.lob', () => {
        const T = Math.max(0.05, num(o.flight, 0.6));
        const v = lobVel(o.x, o.y, o.tx, o.ty, T);
        const p = wrapHooks(Object.assign({
          kind: 'lob', vx: v.vx, vy: v.vy, ax: 0, ay: LOB_G, radius: 8, damage: 0, pierce: 0, life: T + 0.5, hostile: false,
          homing: 0, returns: false, bounce: 0, hitCooldown: BIG, angle: 0, spin: 6, scale: 1, noHit: true, noCollide: true, update: lobUpdate,
        }, o, { update: lobUpdate }));
        p.age = 0; p.fl = T; p.landed = false;
        return hostileOrPlayer(world, p);
      }, null);
    },
    /** A boomerang that flies o.range out and returns to o.home (or the runner). */
    boomerang(world, o) {
      return guard('helpers.boomerang', () => {
        const sp = num(o.speed, 600);
        const a = num(o.angle, Math.PI);
        const p = wrapHooks(Object.assign({
          kind: 'boomerang', vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, ax: 0, ay: 0, radius: 16, damage: 10, pierce: Infinity,
          life: (2 * num(o.range, 350)) / sp + 1.6, hostile: false, homing: 0, returns: false, boomerang: true, bounce: 0, hitCooldown: 0.4,
          selfSteer: true, angle: a, spin: 12, scale: 1, update: boomerangUpdate,
        }, o, { update: boomerangUpdate }));
        p.bx0 = o.x; p.by0 = o.y; p.bRange = num(o.range, 350); p.bSpeed = sp; p.bPhase = 0; p.home = o.home || null;
        return hostileOrPlayer(world, p);
      }, null);
    },
    /** N shots in a ring. o: {kind, x, y, count, speed, radius, damage, life, hostile, angle0} */
    radial(world, o) {
      return guard('helpers.radial', () => {
        const n = Math.max(1, num(o.count, 8));
        const out = [];
        for (let i = 0; i < n; i++) {
          const a = num(o.angle0, 0) + (i * TAU) / n;
          out.push(HELPERS.straight(world, Object.assign({}, o, { angle: a })));
        }
        return out;
      }, []);
    },
    /** The projectile kinds this file creates, for art_fx (see the report). */
    kinds() { return KINDS.slice(); },
    dangerAt(world, x, y) { return guard('helpers.dangerAt', () => dangerAt(world, x, y), 0); },
  };
  const KINDS = [];
  for (const id of WEAPON_IDS) KINDS.push(id);
  for (const e in EVO_BASE) KINDS.push(e);
  KINDS.push(
    'robe_of_nessus_lob', 'shirt_of_fire_lob', 'centaur_blood_lob', 'red_thread_square', 'labyrinth_unwound_square',
    'dragon_teeth_spear', 'echo_choir_note',
    'jar_of_ills_burn', 'jar_of_ills_frost', 'jar_of_ills_shock',
    'all_the_gifts_burn', 'all_the_gifts_frost', 'all_the_gifts_shock', 'all_the_gifts_gold', 'all_the_gifts_woe',
    'robe_of_nessus_cloud', 'nemean_roar', 'helios_serpents', 'labyrinth_gate', 'open_the_lid_chaos',
  );

  const defineHidden = (obj, k, v) => { try { Object.defineProperty(obj, k, { value: v, enumerable: false, configurable: true, writable: true }); } catch (e) { /* ignore */ } };
  defineHidden(IMPL, 'helpers', HELPERS);
  defineHidden(IMPL, '__errors', ERRORS);
  defineHidden(IMPL, '__setStrict', (on) => { STRICT = !!on; });
  defineHidden(IMPL, '__state', S);
  defineHidden(AB, '__errors', ERRORS);
  defineHidden(AB, 'dangerAt', (world, x, y) => guard('dangerAt', () => dangerAt(world, x, y), 0));

  } catch (e) {
    report('load', e);
  }

  // Publish (merging into anything already there, never throwing at load).
  try {
    // Object.getOwnPropertyNames also carries the hidden members (helpers, __errors, ...) into an existing table.
    const merge = (dst, src) => {
      for (const k of Object.getOwnPropertyNames(src)) {
        const d = Object.getOwnPropertyDescriptor(src, k);
        try { Object.defineProperty(dst, k, d); } catch (e) { dst[k] = src[k]; }
      }
    };
    const W = G.WEAPONS_IMPL && typeof G.WEAPONS_IMPL === 'object' ? G.WEAPONS_IMPL : null;
    if (W) merge(W, IMPL); else G.WEAPONS_IMPL = IMPL;
    const A = G.ABILITIES_IMPL && typeof G.ABILITIES_IMPL === 'object' ? G.ABILITIES_IMPL : null;
    if (A) merge(A, AB); else G.ABILITIES_IMPL = AB;
  } catch (e) {
    report('publish', e);
  }
})();
