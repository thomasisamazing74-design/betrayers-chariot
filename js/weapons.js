/* Betrayer's Chariot: weapons.js
 * Owner: weapons builder. Plain browser JS, no modules.
 *
 * G.WEAPONS_IMPL : how every weapon (58) and every Apotheosis (20) fires and behaves (DESIGN §4, archetypes §4.0; the 22
 *                  weapons and 11 Apotheoses of the gacha-only runners per GODS §1.4).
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
    // GODS §1.4: slots A and B of the 11 gacha-only runners
    'thunderbolt_cast', 'chain_lightning', 'trident_throw', 'tidal_wave', 'bident_strike', 'soul_reap',
    'owl_spear', 'aegis_bash', 'ares_sword', 'phobos_deimos', 'sun_arrows', 'plague_volley',
    'pelian_spear', 'myrmidons', 'caduceus_bolt', 'stolen_cattle', 'silver_arrows', 'hind_of_ceryneia',
    'harpe_slash', 'mirror_shield', 'serpent_spit', 'stone_gaze',
  ];
  const EVO_BASE = {
    twelve_labours: 'nemean_club', shirt_of_fire: 'robe_of_nessus', bow_of_the_moon: 'calydonian_bow',
    army_of_colchis: 'dragon_teeth', aeaean_sorcery: 'swine_wand', queens_cyclone: 'labrys_whirl',
    labyrinth_unwound: 'red_thread', all_the_gifts: 'jar_of_ills', lyre_of_the_gods: 'lyre_pulse',
    king_of_the_sky: 'thunderbolt_cast', lord_of_the_deep: 'trident_throw', twin_forked_doom: 'bident_strike',
    spear_of_wisdom: 'owl_spear', sword_of_war: 'ares_sword', sunlord_volley: 'sun_arrows', wrath_of_peleus: 'pelian_spear',
    herald_of_olympus: 'caduceus_bolt', moonlit_hunt: 'silver_arrows', sickle_of_kronos: 'harpe_slash', gorgons_venom: 'serpent_spit',
  };
  const BASE_EVO = {};
  for (const k in EVO_BASE) BASE_EVO[EVO_BASE[k]] = k;
  const SLOT_A = {
    alkaios: 'nemean_club', deianira: 'robe_of_nessus', atalanta: 'calydonian_bow', medea: 'dragon_teeth',
    circe: 'swine_wand', penthesilea: 'labrys_whirl', ariadne: 'red_thread', pandora: 'jar_of_ills', orpheus: 'lyre_pulse',
    zeus: 'thunderbolt_cast', poseidon: 'trident_throw', hades: 'bident_strike', athena: 'owl_spear', ares: 'ares_sword',
    apollo: 'sun_arrows', achilles: 'pelian_spear', hermes: 'caduceus_bolt', artemis: 'silver_arrows', perseus: 'harpe_slash',
    medusa: 'serpent_spit',
  };
  const ABILITY_RUNNER = {
    nemean_roar: 'alkaios', poisoned_gift: 'deianira', swift_foot: 'atalanta', helios_serpents: 'medea',
    swinefall: 'circe', amazon_charge: 'penthesilea', labyrinth_gate: 'ariadne', open_the_lid: 'pandora',
    song_of_stillness: 'orpheus',
    wrath_of_olympus: 'zeus', earthshaker_flood: 'poseidon', gates_of_hades: 'hades', owl_strategy: 'athena',
    bloodlust: 'ares', noonday_sun: 'apollo', wrath_of_achilles: 'achilles', winged_sprint: 'hermes',
    moonfall: 'artemis', gorgons_gaze: 'perseus', gorgon_shriek: 'medusa',
  };
  const TRAIT_RUNNER = {
    lion_pelt: 'alkaios', venom_bloom: 'deianira', fleetfoot: 'atalanta', witchs_bargain: 'medea',
    enchantress: 'circe', battle_queen: 'penthesilea', clew: 'ariadne', gift_bearer: 'pandora', tempo: 'orpheus',
    king_of_gods: 'zeus', tidebound: 'poseidon', wealth_below: 'hades', owl_eyed: 'athena', war_lust: 'ares',
    healer_god: 'apollo', near_invulnerable: 'achilles', fleet_herald: 'hermes', huntress: 'artemis',
    gods_favour: 'perseus', stone_skin: 'medusa',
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
    // GODS §1.5
    wrath_of_olympus: { charge: 22, duration: 5, strikes: 14, every: 0.35, damage: 70, radius: 70, stun: 0.5, bossEvery: 3, maxAlive: 3 },
    earthshaker_flood: { charge: 22, rings: 3, ringGap: 0.3, radius: 360, ringSpeed: 720, damage: 45, stun: 0.6, floodSec: 4, floodSlow: 0.5, floodDps: 12 },
    gates_of_hades: { charge: 20, ahead: 220, radius: 140, duration: 4, pull: 140, dps: 30, tick: 0.5, executeBelow: 0.15 },
    owl_strategy: { charge: 20, duration: 5, radius: 260, damageBonus: 0.25, owls: 6, owlDamage: 30 },
    bloodlust: { charge: 18, duration: 6, damageBonus: 0.5, fireRateBonus: 0.3, healPerKill: 2, roarDamage: 40, roarRadius: 200, knock: 160 },
    noonday_sun: { charge: 22, stun: 2, burnDps: 12, burnSec: 4, bossDamage: 60 },
    wrath_of_achilles: { charge: 20, duration: 5, damageTakenMult: 0.2, damageBonus: 0.4, shockDamage: 60, shockRadius: 220 },
    winged_sprint: { charge: 12, duration: 4, moveMult: 1.8, invuln: 1, damage: 40, knock: 200, hitEvery: 0.5 },
    moonfall: { charge: 20, arrows: 24, duration: 2, damage: 25, markBonus: 0.2, markSec: 5 },
    gorgons_gaze: { charge: 22, angle: 90, range: 600, petrify: 3, damage: 50, bossDamage: 120, bossSlow: 0.4, bossSlowSec: 3 },
    gorgon_shriek: { charge: 22, petrify: 2, vuln: 0.3, shatterDamage: 20, shatterRadius: 60 },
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
      for (const d of due) guard('deferred', () => withLay(d.lay.layer, d.lay.follow, d.lay.own, () => d.fn(d.W || world)));
    }
    if (s.watch.length) {
      const keep = [];
      for (const k of s.watch) {
        // what a beaten enemy leaves belongs to the layer it was beaten in
        if (isDead(k.e)) guard('watch', () => withLay(k.lay.layer && k.lay.layer !== 'both' ? k.lay.layer : layerOf(k.e), null, k.lay.own, () => k.fn(k.e, k.W || world)));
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
  function defer(world, delay, fn) { S(world).deferred.push({ at: nowT(world) + Math.max(0, delay), fn, W: world, lay: layNow() }); }
  function watchKill(world, e, sec, fn) { if (e) S(world).watch.push({ e, until: nowT(world) + sec, fn, W: world, lay: layNow() }); }
  /* BOSSES2 PB, section B7.1: ground and air are separate targets. Everything an attack does (its search, its hits, whatever it leaves or
   * splits into) runs inside withLay(layer, follow, own, fn): layer 'ground' | 'air' | 'both'; follow = the uid of the flyer a sky throw is
   * flying to; own = the runner or Shade who owns the attack (nothing behind him is aimed at, B2 rule 1). A hit outside any of these names no
   * layer, and core's layerLog() counts it. The rules themselves (layerOf, canHit, isAhead, AIM_RULES) are data.js's. */
  const LAY = { layer: null, follow: null, own: null };
  function withLay(layer, follow, own, fn) {
    const a = LAY.layer, b = LAY.follow, c = LAY.own;
    LAY.layer = layer || null; LAY.follow = follow == null ? null : follow; LAY.own = own || null;
    try { return fn(); } finally { LAY.layer = a; LAY.follow = b; LAY.own = c; }
  }
  /** What a later part of the same attack (a queued shot, a delayed bite) must run with. */
  function layNow() { return { layer: LAY.layer, follow: LAY.follow, own: LAY.own }; }
  function layerOf(e) { const D = DATA(); return D.layerOf ? D.layerOf(e) : 'ground'; }
  function canHit(layer, e, follow) { const D = DATA(); return D.canHit ? D.canHit(layer, e, follow) : true; }
  function aheadOk(e) { const D = DATA(); return !LAY.own || !D.isAhead || D.isAhead(LAY.own, e); }
  /** The hit, status, push and pig options every gate in core.js reads. */
  function layOpts(o) { if (o.layer === undefined && LAY.layer) o.layer = LAY.layer; if (o.follow === undefined && LAY.follow != null) o.follow = LAY.follow; return o; }
  const AR0 = { launchDeg: 55, steerDeg: 60, skyReach: 420, scoreAir: 1.25, scoreWarn: 0.6, stick: 0.85, splashAir: 50, skyLockDeg: 20, robeSky: 0.6, lyreSky: 1.6 };
  const HAND0 = { x: 14, side: 10, alt: 46 }, LYRE0 = { x: 12, side: -8, alt: 42 }, FLY0 = { lob: { peak: 70, minSec: 0.35, maxSec: 0.75, spin: 12 }, rise: { peak: 12, minSec: 0.2, maxSec: 0.6 } }, SKY0 = { ahead: 300, alt: 110 };
  function AR(k) { const A = DATA().AIM_RULES; return A && A[k] !== undefined ? A[k] : AR0[k]; }
  /** The reach of a weapon that aims at the nearest foe (data TARGETING.nearest.range). */
  function NR() { const T = DATA().TARGETING; return num(T && T.nearest && T.nearest.range, 560); }
  const ROAD_Y0 = 306, ROAD_Y1 = 504;
  function roadY(y) { return clamp(y, ROAD_Y0, ROAD_Y1); }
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
  function hittable(e) {   // noTarget: gifts one runs into (oasis, shrine, Hermes' cart, amphora, the sirens' rock); core.js lets no blow land on them, so nobody may aim at them
    return alive(e) && !e.untargetable && !e.noTarget && !e.pig && !e.isPig && !e.fleeing && !e.friendly && !e.ally && !charmed(e) && (!LAY.layer || canHit(LAY.layer, e, LAY.follow));
  }
  /** An enemy the running attack may be aimed at: one it can hit, ahead of the runner who owns it. */
  function aimable(e) { return hittable(e) && aheadOk(e); }
  function isElite(e) { return !!(e && (e.elite || e.isElite || e.kind === 'elite' || e.touched)); }
  function isRegular(e) { return !!e && !e.isBoss && !isElite(e); }
  /** GODS §4.5: the heart runner (the Teumessian Fox) is never charmed, pigged, petrified, stunned, rooted, pulled or executed. */
  function isHeartRunner(e) {
    if (!e) return false;
    if (e.heartRunner || (e.def && e.def.heartRunner)) return true;
    const d = e.id && DATA().ENEMIES && DATA().ENEMIES[e.id];
    return !!(d && d.heartRunner);
  }
  const CONTROL_KINDS = ['charm', 'pig', 'petrify', 'stun', 'root'];
  /** A status object without the control kinds when the target is the heart runner (null if nothing is left). */
  function safeStatus(e, st) {
    if (!st || typeof st !== 'object' || !isHeartRunner(e)) return st;
    let out = null;
    for (const k in st) if (CONTROL_KINDS.indexOf(k) < 0) { if (!out) out = {}; out[k] = st[k]; }
    return out;
  }
  /** GODS §1.5 elite rule: elites get half of any petrify / stun (bosses: core's applyStatus boss handling). */
  function ctlSec(e, sec) { return isElite(e) && !e.isBoss ? sec * 0.5 : sec; }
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
      if (!aimable(e)) continue;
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
      if (!aimable(e) || (skip && skip.has(e))) continue;
      const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
      if (d2 <= r2) arr.push({ e, d2 });
    }
    arr.sort((a, b) => a.d2 - b.d2);
    const out = [];
    for (let i = 0; i < arr.length && out.length < n; i++) out.push(arr[i].e);
    return out;
  }
  // FIX round: 'nearest' aims count the heart runner (in reach) as FOX_AIM_BIAS of its squared distance, so a runner's auto-aimed
  // shots go for the fox over a nearer crowd (single-target kits such as Medusa's and Athena's could not reach it before)
  const FOX_AIM_BIAS = 0.3;
  const MARK_AIM = { calydonian_bow: 1, boar_tusk_spear: 1 };   // Atalanta's own weapons go for her hunter's mark first
  function nearest(world, x, y, range, skip) {
    const L = enemiesOf(world);
    const r2 = range * range;
    let best = null, bd = r2;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!aimable(e) || (skip && skip.has(e))) continue;
      const dx = e.x - x, dy = e.y - y;
      let d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      if (e.heartRunner) d2 *= FOX_AIM_BIAS;
      if (d2 <= bd) { bd = d2; best = e; }
    }
    return best;
  }
  /** FIX round: a control-only ULTIMATE (stone, stun) still nicks the fox once: one capped hit per fox on screen. */
  function foxUltHit(hs, world) {
    const L = enemiesOf(world), w = viewW(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!isHeartRunner(e) || !hittable(e) || e.x < -10 || e.x > w + 10) continue;
      hitE(hs, e, Math.max(1, num(e.maxHp, 100)), { crit: false });
    }
  }
  function sideNearest(world, x, y, range, dir, skip) {
    const L = enemiesOf(world);
    let best = null, bd = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!aimable(e) || (skip && (skip === e || (skip instanceof Set && skip.has(e))))) continue;
      if (dir > 0 ? !(e.x > x) : !(e.x < x)) continue;
      const dx = e.x - x, dy = e.y - y, d2 = dx * dx + dy * dy;
      if (d2 <= bd) { bd = d2; best = e; }
    }
    return best;
  }
  /** PLAYTEST1 §1.6: the second throw of a weapon whose param behind/backward > 0 (it used to go backward, at the
   *  pursuers). Now it goes forward: at the second-nearest foe ahead (skipping the first throw's target), or 25 deg
   *  off the first throw's angle when there is none. */
  function secondThrowAngle(world, o, first, firstAng, my, sp) {
    const t2 = sideNearest(world, o.x, o.y, NR(), 1, first);
    return t2 ? { t: t2, ang: aimAt(o, t2, my, sp) } : { t: null, ang: firstAng + (firstAng > 25 * DEG ? -25 : 25) * DEG };
  }
  function randomIn(world, x, y, range, skip) {
    const L = enemiesOf(world);
    const arr = [];
    const r2 = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!aimable(e) || (skip && skip.has(e))) continue;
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
      if (!aimable(e)) continue;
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
      if (!aimable(e) || (pred && !pred(e))) continue;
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
  /* BOSSES2 PB: places. airOf(world, e) = where e's body is: {x, lat (its place across the road), alt (its height)}. */
  function airOf(world, e) {
    const q = world && typeof world.airOf === 'function' ? world.airOf(e) : null;
    return q ? { x: e.x, lat: roadY(q.lat), alt: num(q.alt, 0) } : { x: e.x, lat: roadY(num(e.groundY, e.y)), alt: num(e.alt, 0) + eR(e) * 0.8 };
  }
  /** An effect on an enemy's body, wherever it is; up = how far over its feet when it stands on the road. */
  function fxOn(world, kind, e, up, s) {
    if (layerOf(e) !== 'air') { fxAdd(world, kind, e.x, e.y - num(up, 0), s); return; }
    const q = airOf(world, e);
    fxAdd(world, kind, q.x, q.lat, Object.assign({ h: q.alt }, s || {}));
  }
  /** A bolt or a thread between two points: a, b = an enemy or {x, y, alt}. Core turns the points into the art's own units (rule 11). */
  function boltFx(world, a, b, s) {
    const pt = (q) => { if (q.alt !== undefined && q.hp === undefined) return [q.x, roadY(q.y), q.alt]; const w = airOf(world, q); return [w.x, w.lat, w.alt]; };
    const p = pt(a), q = pt(b);
    fxAdd(world, 'lightning', p[0], p[1], Object.assign({ h: p[2], x2: q[0], y2: q[1], wpts: [p, q], life: 0.18 }, s || {}));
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
    st = safeStatus(e, st);
    if (!st) return;
    if (typeof W.applyStatus === 'function') { W.applyStatus(e, st, layOpts({ source })); return; }
    if (typeof W.damage === 'function') W.damage(e, 0, layOpts({ status: st, source, noNumber: true, crit: false, statusOnly: true }));
  }
  function pushEnemy(W, e, kx, ky, source) {
    if (!W || !alive(e)) return;
    if (typeof W.push === 'function') { W.push(e, kx, ky, layOpts({ source })); return; }
    if (typeof W.damage === 'function') W.damage(e, 0, layOpts({ knock: { x: kx, y: ky }, source, noNumber: true, crit: false, statusOnly: true }));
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
    if (!W || !hittable(e) || !isRegular(e) || e.prop || e.isProp || isHeartRunner(e)) return false;
    const o = layOpts(Object.assign({ source }, opts || {}));
    if (traitOn(W, 'enchantress')) o.coinBonus = num(DATA().TRAITS && DATA().TRAITS.enchantress && DATA().TRAITS.enchantress.coinBonus, 0.25);
    fxOn(W, 'pig_pop', e, 10, { life: 0.5, r: 40 });
    sfx(W, 'pig_pop');
    if (typeof W.pig === 'function') { W.pig(e, o); return true; }
    if (typeof W.transform === 'function') { W.transform(e, 'pig', o); return true; }
    if (typeof W.damage === 'function') {
      // core.js turns an enemy into a pig through the `pig` status (kill credit, 100% coin drop, Enchantress bonus)
      W.damage(e, 0, layOpts({ source, crit: false, noNumber: true, status: { pig: true } }));
      if (e.pig || e.pigged || isDead(e)) return true;
      // Fallback for a core without it: a pig counts as a kill (DESIGN §4.5), so retire the enemy with kill credit.
      W.damage(e, Math.max(1, e.hp) * 4 + 50, layOpts({ source, crit: false, noNumber: true, pig: true, coinChance: 1, coinBonus: o.coinBonus }));
      return true;
    }
    return false;
  }
  function healRunner(world, amt, src) {
    if (world && typeof world.heal === 'function' && amt > 0) guard('heal', () => world.heal(amt, src || 'weapon'));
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
      aim: aimFor(w, world, shade),
      layer: ruleOf(base) === 'ground' ? 'ground' : (w.mem.layer || 'ground'), tgt: null, chosen: false, sky: null, skyN: 0, hand: null,
    };
  }
  /** BOSSES2 PB, B7.3: 'aim' (picks a target, road or sky) or 'ground' (the road only). */
  function ruleOf(base) { const T = DATA().WEAPON_LAYERS; return (T && T[base]) || 'aim'; }
  /** Where a throw or a shot leaves from (B2 rule 8): the hand, Orpheus's lyre, raised by a jump. */
  function handOf(c) {
    const A = DATA().AIM_RULES || {}, ly = c.base === 'lyre_pulse' || c.base === 'skipping_song', H = (ly ? A.lyre : A.hand) || (ly ? LYRE0 : HAND0), o = c.o;
    const jz = !c.shade && c.world && typeof c.world.jumpZ === 'function' ? num(c.world.jumpZ(), 0) : 0;
    return (c.hand = { x: o.x + num(H.x, 14), y: roadY(o.y + num(H.side, 10)), alt: num(H.alt, 46) + jz });
  }
  /** How far a weapon looks for its target: SPEC[id].reach(c) (default the nearest-foe range); in the sky at least skyReach. */
  function reachOf(c, lay) {
    const sp = SPEC[c.base], own = sp && sp.reach ? sp.reach(c) : NR();
    return lay === 'air' ? (sp && sp.skyReach ? sp.skyReach(c) : Math.max(own, AR('skyReach'))) : own;
  }
  /** BOSSES2 PB, B7.4: the next target of a weapon and its layer, {e, layer}, or null. o: {layer: only this one, keep: uid of the target shown
   *  now, from: {x, y} (default the runner or Shade who owns it)}. The lowest score wins; the Sirens' rock only when no real enemy is there. */
  function pickIn(c, o) {
    const rule = ruleOf(c.base), only = rule === 'ground' ? 'ground' : (o && o.layer) || null, from = (o && o.from) || c.o, world = c.world;
    return withLay(null, null, c.o, () => {
      const L = enemiesOf(world), rr = reachOf(c, 'ground'), ra = reachOf(c, 'air'), mk = MARK_AIM[c.base] && atalantaHome(c) ? markTarget(world) : null;
      let best = null, bs = BIG;
      for (let i = 0; i < L.length; i++) {
        const e = L[i], lay = e ? layerOf(e) : null;
        if (!e || (only && lay !== only) || !aimable(e)) continue;
        const air = lay === 'air', d = Math.hypot(e.x - from.x, e.y - from.y);
        if (d > (air ? ra : rr)) continue;
        let s = d * (air ? (num(e.telegraph, 0) > 0 && !e.isBoss ? AR('scoreWarn') : AR('scoreAir')) : 1);
        if (e.heartRunner) s *= Math.sqrt(FOX_AIM_BIAS);
        if (mk === e) s *= 0.1;   // Atalanta's marked prey first, as her arrows always did
        if (o && o.keep != null && o.keep === e.uid) s *= AR('stick');
        if (air && e.prop) s += 1e5;
        if (s <= bs) { bs = s; best = e; }
      }
      return best ? { e: best, layer: layerOf(best) } : null;
    });
  }
  /** Sets c.layer, c.tgt and c.chosen for one throw. The runner's own two buttons take the pick that core shows (world.aimNext / aimNextSp). */
  function aimLayer(c) {
    const w = c.w, world = c.world;
    c.tgt = null; c.sky = null; c.skyN = 0; c.chosen = false;
    if (ruleOf(c.base) === 'ground') { c.layer = 'ground'; return c; }
    const n = c.shade || c.borrowed ? null : w.manual === 'attack' ? world.aimNext : w.manual === 'special' ? world.aimNextSp : null;
    let q = null;
    if (n && n.layer) {
      c.layer = n.layer; c.chosen = !!n.chosen;
      const e = n.e;
      if (e && withLay(n.layer, null, c.o, () => aimable(e)) && Math.hypot(e.x - c.o.x, e.y - c.o.y) <= reachOf(c, n.layer) + 1) q = { e, layer: n.layer };
      else q = pickIn(c, n.chosen ? { layer: n.layer } : null);
    } else { c.layer = 'ground'; q = pickIn(c, null); }
    if (q) { c.tgt = q.e; c.layer = q.layer; }
    w.mem.layer = c.layer;
    return c;
  }
  /** The first target of a volley and its nearest companions in the same layer, n in all. */
  function volley(c, range, n) {
    if (!c.tgt) return [];
    const out = [c.tgt];
    if (n > 1) for (const e of nearestN(c.world, c.o.x, c.o.y, range, n, new Set(out))) if (out.length < n) out.push(e);
    return out;
  }
  /** PLAYTEST1 §6.2: core's world.aim, for the runner's own ATTACK button weapon only (not a Shade's, not a borrowed one). */
  function aimFor(w, world, shade) {
    const a = world && world.aim;
    if (!a || typeof a !== 'object' || a.on === false || shade || w.borrowed || w.manual !== 'attack') return null;
    if (!(typeof a.ang === 'number' && isFinite(a.ang)) && !(isFinite(a.dirX) && isFinite(a.dirY) && (a.dirX || a.dirY))) return null;
    return a;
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
    if (isHeartRunner(e)) {
      // GODS §4.5: no control, pull or execute on the heart runner (core also refuses them; belt and braces)
      if (opts.status) { opts.status = safeStatus(e, opts.status); if (!opts.status) delete opts.status; }
      if (opts.pull) { delete opts.pull; delete opts.knock; }
      if (opts.execute) return false;
    }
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
    W.damage(e, amount, layOpts(opts));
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
    // BOSSES2 PB: its own hooks search and hit in the layer it was thrown in, for the runner who threw it
    const u = p.update, h = p.onHit, x = p.onExpire;
    p.update = function (pp, dt, world) {
      pp.seenT = nowT(world);
      if (u) guard('proj.update:' + pp.kind, () => withLay(pp.layer, pp.follow, pp.own, () => u(pp, num(dt, 1 / 60), world)));
    };
    if (h) p.onHit = function (pp, e, world) { guard('proj.onHit:' + pp.kind, () => withLay(pp.layer, pp.follow, pp.own, () => h(pp, e, world))); };
    if (x) p.onExpire = function (pp, world) { guard('proj.onExpire:' + pp.kind, () => withLay(pp.layer, pp.follow, pp.own, () => x(pp, world))); };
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
      layer: LAY.layer || undefined, own: LAY.own || c.o,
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
    if (a.layer === undefined && LAY.layer) a.layer = LAY.layer;
    a.own = a.own || LAY.own;
    a.update = function (aa, dt, w2) {
      aa.seenT = nowT(w2);
      if (u) guard('ally.update:' + aa.kind, () => withLay(aa.layer, null, aa.own, () => u(aa, num(dt, 1 / 60), w2)));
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
      if (m.until > t && aimable(m.e)) return m.e;
    }
    return null;
  }
  function steer(p, tx, ty, turn, dt) {
    const sp = Math.hypot(p.vx, p.vy) || num(p.spd, 400);
    const cur = Math.atan2(p.vy, p.vx);
    const want = Math.atan2(ty - p.y, tx - p.x);
    const d = angDiff(want, cur);
    const step = turn * dt, mx = AR('steerDeg') * DEG;
    const a = clamp(cur + clamp(d, -step, step), -mx, mx);   // BOSSES2 PB, B2 rule 3: never past steerDeg
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
  }
  /** B2 rule 3: no shot leaves at more than launchDeg off straight ahead. */
  function launch(a) { const m = AR('launchDeg') * DEG; a = angDiff(num(a, 0), 0); return clamp(a, -m, m); }
  /** Still in front of the shot, inside the cone it may turn in? */
  function stillAhead(p, e) { const dx = e.x - p.x; return dx > 2 && Math.abs(e.y - p.y) <= dx * Math.tan(AR('steerDeg') * DEG) + eR(e); }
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

  /* --- PLAYTEST1 §6.2: hold ATTACK to aim -------------------------------------------------------------------------
   * aimPick(c, range, my, sp) is what every ATTACK-mapped weapon's fire() uses in place of its first nearest()/angle
   * pick. Without c.aim it returns null and the weapon targets exactly as before (bit-identical; test/pt1_weapons.js).
   * With c.aim: t = c.aim.lock (if still hittable) || the nearest foe inside +-CONTROLS.aim.lockDeg of the aim within
   * range || (no lock, the aim within DUEL_BOSS_DEG of the boss) the boss; ang = t ? aimAt(o, t, my, sp) : the aim angle;
   * (x, y) = t ? where t stands : the point min(range, c.aim.range) along the aim. An aimed press always fires (a miss
   * along the line), so weapons that hold fire with no target do not hold while aimed (lock-only ones excepted).
   *
   * How each of the 20 ATTACK weapons (and its Apotheosis) uses it (AIM_CLASS):
   *   shot      calydonian_bow, hecates_bolt, swine_wand, caduceus_bolt, silver_arrows, serpent_spit, sun_arrows,
   *             thunderbolt_cast, owl_spear: fired along ang; the fan centred on it (tightened to +-AIM_FAN_HALF and
   *             emitted centre first); homing turns toward the pick only (none: no homing, the shot flies straight);
   *             Atalanta's hunter's-mark homing is off for an aimed shot
   *   boomerang nemean_club, pelta_rush, trident_throw, harpe_slash: thrown along ang, the multi-throw spread centred
   *             on it (spread kept, centre first)
   *   melee     ares_sword, bident_strike (the cleave cone centred on ang), pelian_spear (the thrust along ang)
   *   placed    robe_of_nessus (the first robe lands at (x, y), clamped to the road; the rest on the densest packs
   *             as before), jar_of_ills (the wisps leave in a tight fan along ang and home on the pick only),
   *             red_thread (the tether starts at the pick, else the foe nearest (x, y) within the hop; none: holds)
   *   radial    lyre_pulse: since BOSSES2 B6 a wave up the road from the lyre, 100 deg wide, turned at most 20 deg to
   *             the aim (the name of the class stayed); it carries p.aimAng
   * (There is no lunge in weapons.js: duel lunges are core's, PLAYTEST1 §6.2 "Duels".)
   */
  const AIM_CLASS = {
    calydonian_bow: 'shot', hecates_bolt: 'shot', swine_wand: 'shot', caduceus_bolt: 'shot', silver_arrows: 'shot',
    serpent_spit: 'shot', sun_arrows: 'shot', thunderbolt_cast: 'shot', owl_spear: 'shot',
    nemean_club: 'boomerang', pelta_rush: 'boomerang', trident_throw: 'boomerang', harpe_slash: 'boomerang',
    ares_sword: 'melee', bident_strike: 'melee', pelian_spear: 'melee',
    robe_of_nessus: 'placed', jar_of_ills: 'placed', red_thread: 'placed',
    lyre_pulse: 'radial',
  };
  const AIM_FAN_HALF = 7 * DEG;     // an aimed volley keeps inside +-7 deg of the line (inside the 8 deg acceptance)
  const DUEL_BOSS_DEG = 20;          // PLAYTEST1 §6.2: no lock and the aim within 20 deg of the boss -> the boss
  function aimCfg() { const C = DATA().CONTROLS; return (C && C.aim) || {}; }
  function aimAngOf(a) { return typeof a.ang === 'number' && isFinite(a.ang) ? a.ang : Math.atan2(num(a.dirY, 0), num(a.dirX, 1)); }
  function aimPick(c, range, my, sp) {
    const a = c && c.aim;
    if (!a) return null;
    // BOSSES2 PB, B7.5: sideways sets the angle; with none, the pick of the chosen layer (c.tgt). Up chose the sky: everything here runs in c.layer.
    const { o, world } = c, sky = LAY.layer === 'air', h = handOf(c);
    const ang0 = launch(aimAngOf(a));
    const half = num(sky ? AR('skyLockDeg') : aimCfg().lockDeg, 14) * DEG;
    if (sky) range = Math.max(range, AR('skyReach'));
    let t = a.lock && aimable(a.lock) ? a.lock : null;
    if (a.side === false) { if (!t) t = c.tgt; }
    else if (!t) {
      const L = enemiesOf(world);
      let bd = BIG;
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (!aimable(e)) continue;
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy);
        if (d - eR(e) > range || d >= bd) continue;
        if (d > 1 && Math.abs(angDiff(Math.atan2(dy, dx), ang0)) > half) continue;
        bd = d; t = e;
      }
    }
    if (!t) {
      const b = world && world.boss;
      if (b && hittable(b) && Math.abs(angDiff(Math.atan2(b.y - o.y, b.x - o.x), ang0)) <= DUEL_BOSS_DEG * DEG) t = b;
    }
    const ang = t ? launch(aimAt(h, t, 0, sp || 0)) : ang0;
    c.tgt = t; c.sky = null;
    // the aim point: along the line, at most range (and core's reticle range) out, and kept on the road band
    let dist = Math.max(0, Math.min(range, num(a.range, range)));
    const sy = Math.sin(ang0);
    if (sy > 1e-6) dist = Math.min(dist, Math.max(0, roadBottom(world) - o.y) / sy);
    else if (sy < -1e-6) dist = Math.min(dist, Math.max(0, o.y - roadTop(world)) / -sy);
    return {
      t, ang, aimAng: ang0,
      x: t ? t.x : o.x + Math.cos(ang0) * dist,
      y: t ? t.y : o.y + Math.sin(ang0) * dist,
    };
  }
  /** An aimed homing shot whose pick died does not go looking for another foe: it flies on straight. */
  function aimRetarget() { return null; }
  /** Emission order of a fan of n while aimed: the most central first (so the first shot is on the line). */
  function aimOrder(ap, k, n) {
    if (!ap || n <= 1) return k;
    const mid = (n - 1) / 2;
    const lo = Math.floor(mid), hi = Math.ceil(mid);
    if (lo === hi) return k === 0 ? mid : (k % 2 ? mid - (k + 1) / 2 : mid + k / 2);
    return k % 2 ? hi + (k - 1) / 2 : lo - k / 2;
  }
  /** A straight-shot fan's gap while aimed: tightened so the whole volley stays within +-AIM_FAN_HALF. */
  function aimGap(ap, gap, n) { return ap && n > 1 ? Math.min(gap, (2 * AIM_FAN_HALF) / (n - 1)) : gap; }
  /** A boomerang fan's gap while aimed: the spread is kept, except that an even count (no throw on the line) keeps its
   *  inner pair within +-AIM_FAN_HALF of the line. */
  function aimBoomGap(ap, gap, n) { return ap && n > 1 && n % 2 === 0 ? Math.min(gap, 2 * AIM_FAN_HALF) : gap; }
  /** BOSSES2 PB: a fan of 2 or 4 has no shot in its middle, so far away both fly past a lone target. This turns it half a gap, towards the wider side of
   *  the road, so that one shot (r wide) goes to the marked target. Never when both hit it as they are: the turn would cost it one of the two hits. Bosses
   *  are wide enough as they are; at the sky every shot already has its own flyer. */
  function onMark(c, t, n, gap, r) {
    if (!t || t.isBoss || !(n > 1) || n % 2 !== 0 || LAY.layer === 'air') return 0;
    const h = c.hand || handOf(c);
    if (Math.hypot(t.x - h.x, t.y - h.y) * Math.sin(gap / 2) < (num(r, 5) + num(t.radius, 14)) * 0.92) return 0;
    return (num(t.y, 405) > 405 ? -0.5 : 0.5) * gap;
  }
  /** The road band for placed things. */
  function clampRoad(world, y, pad) { return clamp(y, roadTop(world) + (pad || 0), roadBottom(world) - (pad || 0)); }

  /* A homing orb that goes through an enemy never turns back for it (rule 3). With nobody else in front of it, it sinks into the enemy it has just hit
   * instead, rides along with it for sinkSec and bursts there for `again` x its damage: the second hit it used to come round for. */
  const SINK_SEC = 0.3;
  function sinkIn(p, e, world) {
    if (p.sunk || p.air || !(p.again > 0) || !(num(p._pl, p.pierce) >= 1) || !alive(e) || quiet(world, p)) return;
    for (const q of enemiesOf(world)) if (q !== e && !(p.hits && p.hits[q.uid] !== undefined) && aimable(q) && stillAhead(p, q) && Math.hypot(q.x - p.x, q.y - p.y) <= 600) return;
    p.sunk = { e, t: 0, dx: p.x - e.x, dy: p.y - e.y };
    p.noCollide = true; p.vx = p.vy = 0; p.angle = -Math.PI / 2; p.life = Math.max(num(p.life, 0), SINK_SEC + 0.2);
  }
  function sunkUpdate(p, dt, world) {
    const q = p.sunk, e = q.e;
    if (!alive(e)) { p.life = 0; return; }
    q.t += dt;
    const u = 1 - 0.7 * clamp(q.t / SINK_SEC, 0, 1);
    p.x = e.x + q.dx * u; p.y = roadY(e.y + q.dy * u);
    if (q.t < SINK_SEC) return;
    p.life = 0;
    if (quiet(world, p) || !hittable(e)) return;
    const W = (p.hs && p.hs.W) || p._w || world;
    W.damage(e, p.damage * p.again, layOpts({ crit: null, source: p.source, bonusXp: p.bonusXp, dirX: 1, hitX: p.x, hitY: p.y, proj: p }));
    shotHitCommon(p, e, world);
    fxOn(world, 'spark', e, 18, { r: 14, life: 0.22 });
  }
  function shotUpdate(p, dt, world) {
    if (p.sunk) { sunkUpdate(p, dt, world); return; }
    if (p.markHome) {
      const m = markTarget(world);
      if (m && stillAhead(p, m)) { steer(p, m.x, m.y, p.markTurn, dt); p.angle = Math.atan2(p.vy, p.vx); return; }
    }
    if (p.turn > 0) {
      let t = p.target;
      if (!hittable(t) || !stillAhead(p, t)) {
        // gone or passed: another one further on, else straight on
        t = p.retarget ? p.retarget(p, world) : nearest(world, p.x, p.y, 600);
        if (t && !stillAhead(p, t)) t = null;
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
    if (asCrit) W.damage(e, p.damage * frac * 0.5, layOpts({ source: p.source, crit: true, bonusXp: p.bonusXp }));
    else W.damage(e, p.damage * frac, layOpts({ source: p.source, crit: null, noNumber: true, bonusXp: p.bonusXp }));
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
    if (skyShot(o)) return airShot(c, o, false);
    const sp = o.speed;
    const lim = o.wide > 0 ? o.wide * DEG : 0, ang = lim ? clamp(angDiff(o.ang, 0), -lim, lim) : launch(o.ang);
    const p = proj(c, {
      kind: o.kind || c.kind, x: o.x, y: roadY(o.y), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, angle: ang, alt0: o.alt0 !== undefined ? o.alt0 : c.hand ? c.hand.alt : 0,
      radius: o.radius, damage: o.damage, pierce: o.pierce, life: o.life, hitCooldown: o.hitCooldown || BIG,
      status: o.status || null, knock: o.knock || 0, selfSteer: !!(o.turn || o.markHome), scale: o.scale || 1,
      bonusXp: o.bonusXp || 0, homing: 0,
      update: o.update || shotUpdate,
      onHit: o.onHit || o.again ? function (pp, e, w2) { shotHitCommon(pp, e, w2); if (o.onHit) o.onHit(pp, e, w2); if (pp.again > 0) sinkIn(pp, e, w2); } : shotHitCommon,
      onExpire: o.onExpire,
    });
    if (p) {
      p.again = o.again || 0;
      p.turn = o.turn || 0; p.target = o.target || null; p.spd = sp;
      p.markHome = !!o.markHome; p.markTurn = o.markTurn || 6;
      p.hs = hsrc(c); p.wCritAdd = o.critAdd || 0; p.retarget = o.retarget || null;
      if (o.extra) Object.assign(p, o.extra);
    }
    return p;
  }

  /* --- BOSSES2 PB, B2 rule 5: throws and shots at a flyer ------------------------------------------------------------
   * airFlight(world, p, e, how): 'lob' (thrown weapons, a high arc) or 'rise' (arrows, bolts, orbs, a flat one). From the hand to the flyer's
   * place at every moment, over the heads of whoever is on the road: p.air, p.noCollide, p.layer 'air', p.follow the flyer's uid. It hits when
   * it arrives (the flyer and up to `pierce` others within splashAir); a thrown weapon that comes back hits once more 0.15 s later, then comes
   * home through the sky and touches nothing. Flyer gone: it ends at its last place. No flyer at all: emptySky. */
  /** Does this shot go up? Every shot of a sky throw, and a shot of an ultimate ('both') whose target is a flyer. */
  function skyShot(o) { return LAY.layer === 'air' || (LAY.layer === 'both' && !!o.target && !o.target.isBoss && layerOf(o.target) === 'air'); }
  function emptySky(world, o, ang) {
    const E = AR('emptySky') || SKY0, d = num(E.ahead, 300);
    return { x: o.x + d * Math.cos(ang), lat: roadY(o.y + d * Math.sin(ang)), alt: num(E.alt, 110) };
  }
  /** The flyers of one throw: its target first, then the ones nearest to it. Shot k goes to the k-th, and round again. */
  function skyTarget(c) {
    if (!c.sky) {
      c.sky = [];
      const t = c.tgt;
      if (t && layerOf(t) === 'air') {
        const L = [];
        for (const e of enemiesOf(c.world)) if (e !== t && !e.prop && layerOf(e) === 'air' && aimable(e)) { const d = Math.hypot(e.x - t.x, e.y - t.y); if (d <= 200) L.push({ e, d }); }
        L.sort((a, b) => a.d - b.d);
        c.sky.push(t); for (const q of L) c.sky.push(q.e);
      }
    }
    const S0 = c.sky;
    for (let i = 0; i < S0.length; i++) { const e = S0[(c.skyN + i) % S0.length]; if (hittable(e)) { c.skyN += i + 1; return e; } }
    return null;
  }
  const AIR_HOW = { nemean_club: 'lob', pelta_rush: 'lob', trident_throw: 'lob', harpe_slash: 'lob', owl_spear: 'lob', robe_of_nessus: 'lob', hoplite_javelin: 'lob', boar_tusk_spear: 'lob', olympic_discus: 'lob' };
  /** One shot of a sky throw. o as shot() / boomerang(); o.skyT = its flyer (default the next of the throw), o.from = {x, lat, alt} when it does
   *  not leave the hand, o.pierce other flyers may be hit too, o.airStrike(p, e, world) returns true when it has dealt with e itself. */
  function airShot(c, o, back) {
    const h = o.from ? { x: o.from.x, y: o.from.lat, alt: o.from.alt } : { x: o.x, y: roadY(o.y), alt: c.hand ? c.hand.alt : num((AR('hand') || HAND0).alt, 46) };
    const e = o.skyT !== undefined ? (o.skyT && hittable(o.skyT) ? o.skyT : null) : LAY.layer === 'both' ? o.target : skyTarget(c), lay = o.keepLayer ? LAY.layer || 'both' : LAY.layer === 'both' ? 'both' : 'air';
    const sp = o.speed, how = o.how || AIR_HOW[c.base] || 'rise';
    const p = proj(c, {
      kind: o.kind || c.kind, x: h.x, y: h.y, vx: Math.max(1, sp), vy: 0, angle: 0, radius: o.radius, damage: num(o.damage, 0), pierce: back ? Infinity : num(o.pierce, 0),
      life: 9, hitCooldown: BIG, noCollide: true, selfSteer: true, status: o.status || null, knock: o.knock || 0, scale: o.scale || 1, bonusXp: o.bonusXp || 0,
      spin: how === 'lob' && (o.spin || back) ? num((AR('lob') || FLY0.lob).spin, 12) : 0, update: airUpdate,
      onHit: o.onHit ? function (pp, q, w2) { shotHitCommon(pp, q, w2); o.onHit(pp, q, w2); } : shotHitCommon, onExpire: o.onExpire,
    });
    if (!p) return null;
    p.hs = hsrc(c); p.wCritAdd = num(o.critAdd, 0); p.spd = sp; p.alt = h.alt; p.airStrike = o.airStrike || null; p.onArrive = o.onArrive || null; p.onReturn = o.onReturn || null;
    p.home = c.w && c.w.origin ? c.w.origin : null;
    if (o.extra) Object.assign(p, o.extra);
    const k = c.airN = num(c.airN, 0) + 1;
    airFlight(c.world, p, e, how, { back: !!back, ang: launch(o.ang), layer: lay, bow: o.from ? 0 : (k % 2 ? 1 : -1) * Math.floor(k / 2) * 16, late: Math.min(0.12, 0.03 * (k - 1)), from: !!o.from, sky: o.sky });
    if (!o.from && !c.shade && c.world.runner) c.world.runner.aimUp = 1;   // rule 9: the throw goes up
    return p;
  }
  function airFlight(world, p, e, how, o) {
    o = o || {};
    const R0 = AR(how) || FLY0[how] || FLY0.rise, own = p.own || runnerOf(world);
    const f = p.af = { x0: p.x, y0: num(p.groundY, roadY(p.y)), h0: num(p.alt, 46), t: 0, T: 0.3, peak: num(o.peak, num(R0.peak, 12)), e: e || null, ph: 0, back: !!o.back, bow: num(o.bow, 0), how, dx: 0, dy: 0, dh: 0 };
    const q = e ? airOf(world, e) : o.sky || emptySky(world, own, num(o.ang, 0));
    f.dx = q.x; f.dy = q.lat; f.dh = q.alt;
    f.T = clamp(Math.hypot(q.x - f.x0, q.lat - f.y0, q.alt - f.h0) / Math.max(60, num(p.spd, Math.hypot(p.vx, p.vy))), num(R0.minSec, 0.2), num(R0.maxSec, 0.6)) + num(o.late, 0);
    p.air = true; p.noCollide = true; p.ground = false; p.layer = o.layer || 'air'; p.follow = e ? e.uid : null;
    p.y = p.groundY = f.y0; p.alt = f.h0; p._pgy = p.groundY; p._palt = p.alt; p.ay = 0; p.ax = 0; p.life = Math.max(num(p.life, 0), 9);
    if (p.update !== airUpdate && !p.airWrapped) { p.airWrapped = true; p.update = airUpdate; if (!p.own) p.own = runnerOf(world); wrapHooks(p); }
    return p;
  }
  function airMove(p, dt, nx, ny, nh) {
    p._pgy = num(p.groundY, p.y); p._palt = num(p.alt, 0);
    p.vx = (nx - p.x) / dt; p.vy = (ny - p.y) / dt; p.valt = (nh - p._palt) / dt;
    p.groundY = ny; p.alt = nh;
  }
  function airHitOne(p, e, world) {
    if (p.airStrike && p.airStrike(p, e, world)) return;
    const W = (p.hs && p.hs.W) || p._w || world;
    if (p.damage > 0 || p.status) W.damage(e, p.damage, layOpts({ crit: p.crit === undefined ? null : p.crit, knock: p.knock, status: safeStatus(e, p.status) || undefined, source: p.source, type: p.type, bonusXp: p.bonusXp, dirX: 1, hitX: e.x, hitY: e.y, proj: p }));
    if (typeof p.onHit === 'function') p.onHit(p, e, world);
  }
  function airStrikeAll(p, world) {
    const f = p.af, e = f.e;
    if (quiet(world, p) || !e || !hittable(e)) return false;
    const n = p.pierce === Infinity ? 99 : Math.max(0, Math.floor(num(p.pierce, 0))), more = [];
    if (n > 0) for (const q of enemiesOf(world)) if (q !== e && layerOf(q) === 'air' && hittable(q)) { const d = Math.hypot(q.x - e.x, q.y - e.y); if (d <= AR('splashAir')) more.push({ q, d }); }
    more.sort((a, b) => a.d - b.d);
    airHitOne(p, e, world);
    for (let i = 0; i < more.length && i < n; i++) airHitOne(p, more[i].q, world);
    return true;
  }
  function airPuff(p, world) { fxAdd(world, 'spark', p.af.dx, p.af.dy, { h: p.af.dh, r: 10, life: 0.22 }); }
  function airUpdate(p, dt, world) {
    const f = p.af;
    f.t += dt;
    if (f.e && (alive(f.e) || f.t < f.T)) { const q = alive(f.e) ? airOf(world, f.e) : null; if (q) { f.dx = q.x; f.dy = q.lat; f.dh = q.alt; } }
    if (f.ph === 0) {
      let u = clamp(f.t / f.T, 0, 1);
      const arc = 4 * u * (1 - u), nh = f.h0 + (f.dh - f.h0) * u + f.peak * arc;
      // it only ever goes ahead: at least a fifth as far as it goes up, and never more than launchDeg to a side. A flyer that swoops towards the runner
      // meets it on the way, and that is the hit
      const ny = roadY(f.y0 + (f.dy - f.y0) * u + f.bow * arc), nx = Math.max(f.x0 + (f.dx - f.x0) * u, p.x + Math.max(0.5, (nh - num(p.alt, 0)) / 5, Math.abs(ny - num(p.groundY, p.y)) * 0.71));
      if (f.dx <= p.x && f.dh <= num(p.alt, 0) + 60) u = 1;
      else airMove(p, dt, nx, ny, nh);
      if (u < 1) return;
      p.hopTo = null;
      const hit = airStrikeAll(p, world);
      if (p.onArrive) p.onArrive(p, world, hit ? f.e : null);
      if (p.hopTo && hittableAny(p.hopTo)) { const e = p.hopTo; p.x = Math.max(p.x, f.dx); p.y = p.groundY = f.dy; p.alt = f.dh; p.vx = p.vy = 0; p.hopTo = null; airFlight(world, p, e, f.how, { peak: 18, back: f.back }); return; }
      if (f.back) { f.ph = 1; f.t = 0; return; }
      if (!p.onArrive) airPuff(p, world);
      p.life = 0;
    } else if (f.ph === 1) {
      // it turns at the flyer, and cuts it once more on the way out
      const a = f.t / 0.15 * Math.PI;
      airMove(p, dt, f.dx + Math.sin(a) * 14, roadY(f.dy + (1 - Math.cos(a)) * 8), f.dh + Math.sin(a) * 6);
      if (f.t < 0.15) return;
      airStrikeAll(p, world);
      f.ph = 2; f.t = 0; f.x0 = p.x; f.y0 = p.groundY; f.h0 = p.alt; p.follow = null; p.airHome = true;
    } else {
      const h = p.home || runnerOf(world), H = AR('hand') || HAND0, tx = h.x + num(H.x, 14), ty = roadY(h.y + num(H.side, 10)), th = num(H.alt, 46);
      if (!f.TB) f.TB = clamp(Math.hypot(tx - f.x0, ty - f.y0, th - f.h0) / Math.max(60, p.spd * 1.1), 0.25, 0.7);
      const u = clamp(f.t / f.TB, 0, 1);
      airMove(p, dt, f.x0 + (tx - f.x0) * u, roadY(f.y0 + (ty - f.y0) * u), f.h0 + (th - f.h0) * u + 24 * 4 * u * (1 - u));
      if (u < 1) return;
      p.life = 0;
      if (p.onReturn && !quiet(world, p)) p.onReturn(p, world, { x: tx, y: ty });
    }
  }
  /** Hittable by the attack of the flyer it is about to hop to (its follow is not set yet). */
  function hittableAny(e) { return !!e && alive(e) && !charmed(e) && !e.pig && !e.fleeing; }
  /** An arrow out of the sky onto one enemy (Moonfall, Moonlit Hunt): it falls to e wherever e is. */
  function skyFall(c, e, o) {
    const q = airOf(c.world, e);
    return airShot(c, Object.assign({ ang: 0, how: 'rise', skyT: e, keepLayer: true, from: { x: q.x - num(o.back, 40), lat: q.lat, alt: q.alt + 260 } }, o), false);
  }

  // --- boomerang -----------------------------------------------------
  function boomerang(c, o) {
    if (skyShot(o)) return airShot(c, o, true);
    const sp = o.speed;
    o.ang = launch(o.ang); o.y = roadY(o.y);
    const p = proj(c, {
      kind: o.kind || c.kind, x: o.x, y: o.y, vx: Math.cos(o.ang) * sp, vy: Math.sin(o.ang) * sp, angle: o.ang, alt0: c.hand ? c.hand.alt : 0,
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
      const h0 = p.home || runnerOf(world), H = AR('hand') || HAND0, h = { x: h0.x + num(H.x, 14), y: roadY(h0.y + num(H.side, 10)) };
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
  /** BOSSES2 PB: where a lob for (tx, ty) comes down. Like every throw it never leaves steeper than launchDeg off straight ahead, so beside a close foe it
   *  lands a little further up the road (the pool still reaches the foe). */
  function lobX(c, tx, ty) { const h = handOf(c); return Math.max(tx, h.x + 4, h.x + Math.abs(ty - h.y) / Math.tan(AR('launchDeg') * DEG)); }
  function lob(c, o) {
    // o: tx, ty, flight, kind, onLand(p, world)
    const h = handOf(c), x0 = h.x, y0 = h.y;
    const T = Math.max(0.05, o.flight);
    const p = carrier(c, {
      kind: o.kind || c.kind, x: x0, y: y0, vx: (o.tx - x0) / T, vy: (o.ty - y0) / T, arc: true, alt0: h.alt, fl: T, radius: 10, life: T + 0.5,
      angle: Math.atan2(o.ty - y0, o.tx - x0), spin: o.spin || 0, phase: 'flight', update: lobUpdate,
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
      kind: o.kind || c.kind, x: o.x, y: roadY(o.y), radius: o.r, r: o.r, life: o.life, maxLife: o.life, phase: 'zone',
      scale: o.scale || 1, update: zoneUpdate, onExpire: zoneEnd,
    });
    if (!p) return null;
    if (LAY.layer === 'air') { p.air = true; p.groundY = p.y; p.alt = num(o.alt, 110); if (o.followE) p.follow = o.followE.uid; }
    p.zDone = false;
    p.zAge = 0; p.zLife = o.life; p.zTick = Math.max(0.05, o.tick); p.zTk = p.zTick;
    p.zDmg = o.dps * o.tick; p.zType = o.type || null; p.zSlow = o.slow || 0;
    p.zFollow = !!o.follow; p.fe = o.followE || null; p.zBurst = o.expireBurst || null;
    p.zStatus = o.status || null; p.hs = o.hs || hsrc(c); p.t01 = 0; p.mute = !!c.mute;
    if (p.zFollow && !p.fe && !p.air) p.fe = nearest(c.world, o.x, o.y, o.r);
    return p;
  }
  function zoneEnd(p, world) {
    if (p.zDone) return;
    p.zDone = true;
    p.life = 0;
    if (p.zBurst && !quiet(world, p)) {
      const b = p.zBurst;
      for (const e of inCircle(world, p.x, p.y, b.r)) hitE(p.hs, e, b.damage, { type: p.zType || undefined, knock: outward(p.x, p.y, e, 60) });
      fxAdd(world, b.fx || (p.kind + '_burst'), p.x, p.y, { r: b.r, life: 0.45, color: b.color, h: p.air ? p.alt : undefined });
      if (!p.mute) sfx(world, 'fire_' + p.kind, { pitch: 0.7 });
    }
  }
  function zoneUpdate(p, dt, world) {
    if (p.zDone) return;
    p.zAge += dt;
    p.t01 = Math.min(1, p.zAge / p.zLife);
    if (p.zAge >= p.zLife) { zoneEnd(p, world); return; }
    if (p.air) {
      // it wraps its flyer and moves with it, also when the flyer swoops
      p._pgy = p.groundY; p._palt = p.alt;
      if (p.fe && alive(p.fe)) { const q = airOf(world, p.fe); p.x = q.x; p.y = p.groundY = q.lat; p.alt = q.alt; } else p.fe = null;
    } else if (p.zFollow && p.fe) {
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
    // BOSSES2 PB: it lies on the road (rule 10). forward: true + arcDeg = a wave up the road from (o.x, o.y), not a ring; o.alt = in the sky
    const x0 = o.x !== undefined ? o.x : c.o.x, y0 = o.y !== undefined ? o.y : c.o.y;
    const p = carrier(c, {
      kind: o.kind || c.kind, x: x0, y: roadY(y0), radius: 1, r: 0, life: o.r / Math.max(50, o.speed) + 0.3, ground: LAY.layer !== 'air',
      phase: 'ring', maxR: o.r, scale: o.scale || 1, update: pulseUpdate,
    });
    if (!p) return null;
    p.pr = o.r; p.psp = Math.max(50, o.speed); p.cur = 0; p.hitSet = new Set();
    p.pdmg = o.damage; p.pknock = o.knock || 0; p.pstun = o.stun || 0; p.pslow = o.slow || null;
    p.erase = !!o.eraseShots; p.onEach = o.onEach || null; p.healPer = o.healPer || 0; p.healMax = o.healMax || 0; p.healed = 0;
    p.home = c.w && c.w.origin ? c.w.origin : null; p.pFollow = o.follow !== false && !o.forward; p.hs = o.hs || hsrc(c);
    p.cx = x0; p.cy = y0; p.half = o.arcDeg > 0 ? o.arcDeg / 2 * DEG : 0; p.arcDeg = o.arcDeg || 0; p.forward = !!o.forward; p.aimA = num(o.ang, 0); p.angle = p.aimA; p.fixedAngle = true;
    if (LAY.layer === 'air') { p.air = true; p.groundY = roadY(y0); p.alt = num(o.alt, 110); }
    return p;
  }
  function pulseUpdate(p, dt, world) {
    if (p.pFollow) { const h = p.home || runnerOf(world); p.cx = h.x; p.cy = h.y; }
    p.x = p.cx; p.y = roadY(p.cy); p.angle = p.aimA;
    if (p.onWave) p.onWave(p, world);
    if (p.cur >= p.pr) { p.t01 = 1; return; }
    p.cur = Math.min(p.pr, p.cur + p.psp * dt);
    p.r = p.cur; p.radius = Math.max(1, p.cur); p.t01 = p.cur / p.pr;
    if (quiet(world, p)) return;
    for (const e of p.half ? inCone(world, p.cx, p.cy, p.aimA, p.half, p.cur) : inCircle(world, p.cx, p.cy, p.cur)) {
      if (p.hitSet.has(e)) continue;
      p.hitSet.add(e);
      const st = {};
      let any = false;
      if (p.pstun > 0) { st.stun = { sec: p.pstun }; any = true; }
      if (p.pslow) { st.slow = stSlow(p.pslow.frac, p.pslow.sec); any = true; }
      const ok = hitE(p.hs, e, p.pdmg, { knock: p.pknock > 0 ? outward(p.cx, p.cy, e, p.pknock) : undefined, status: any ? st : undefined });
      if (ok) {
        if (p.healPer > 0 && p.healed < p.healMax) { const h = Math.min(p.healPer, p.healMax - p.healed); p.healed += h; healRunner(p.hs.W || world, h, p.source); }
        if (p.onEach) p.onEach(e, p, world);
      }
    }
    if (p.erase) {
      const L = hostileShots(world);
      for (let i = 0; i < L.length; i++) {
        const s = L[i];
        if (!shotLive(s)) continue;
        const d = Math.hypot(s.x - p.cx, s.y - p.cy);
        if (p.half && d > 24 && Math.abs(angDiff(Math.atan2(s.y - p.cy, s.x - p.cx), p.aimA)) > p.half) continue;
        if (Math.abs(d - p.cur) <= 16 + num(s.radius, 5) || d < p.cur) killShot(world, s);
      }
    }
  }

  /** Effects of ours that lie on the road (rule 10) wherever they are used on it. */
  const FLAT_FX = { shockwave: 1 };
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
    if (o.fx !== false) fxAdd(world, o.fx || 'explosion', x, roadY(num(o.fxY, y)), { r, life: o.fxLife || 0.4, color: o.color, h: o.alt, ground: o.alt === undefined && FLAT_FX[o.fx] ? true : undefined });
    return n;
  }

  // --- strips (rectangles fixed to the road, scrolling left) ---------
  function strip(c, o) {
    // o: x0 (left edge), y, len, wid, life, dps, tick, slow, stuck, eruption, root, vuln, kind
    const cx = o.x0 + o.len / 2;
    const p = carrier(c, {
      kind: o.kind || c.kind, x: cx, y: o.y, radius: o.len / 2, len: o.len, width: o.wid, w: o.len, h: o.wid, ground: true,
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
      const RY = spec.ry > 0 ? spec.ry : Math.min(R, 95);
      p.x = ctr.x + Math.cos(a) * R;
      p.y = roadY(ctr.y + Math.sin(a) * RY);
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
    for (const it of due) guard('queue:' + w.id, () => withLay(it.lay.layer, it.lay.follow, it.lay.own, () => it.fn(world)));
  }
  function enqueue(c, delay, fn) {
    const m = c.w.mem;
    if (!m.q) m.q = [];
    if (m.q.length > 40) return;
    m.q.push({ at: nowT(c.world) + delay, fn, lay: layNow() });
  }

  /** One throw of a weapon: its target and layer first, then its own code inside that layer. */
  function fireIn(spec, c) { aimLayer(c); return withLay(c.layer, null, c.o, () => spec.fire(c)); }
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
          const ok = fireIn(spec, c);
          if (ok === false) { w.mem.pending = true; return false; }
          w.mem.pending = false;
          w.fireN = num(w.fireN, 0) + 1;   // PLAYTEST2 §1.3: core plays a Shade's attack pose when this moves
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
            if (fireIn(spec, c0) !== false) { w.mem.pending = false; w.timer = effCd(c0); w.fireN = num(w.fireN, 0) + 1; }
          }
          runQueue(w, world);
          if (spec.update) { const c = ctx(w, world); withLay(c.layer, null, c.o, () => spec.update(c, dt)); }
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
      const { S: Sx, P } = c, h = handOf(c);
      const ap = aimPick(c, NR(), 8, num(Sx.speed, 490) * c.ps);
      const t = ap ? ap.t : c.tgt;
      const ang = ap ? ap.ang : t ? aimAt(h, t, 0, num(Sx.speed, 490) * c.ps) : 0;
      const n = (c.ev ? Math.max(num(P.clubs, 3), num(Sx.count, 3)) : num(Sx.count, 1)) + c.ca;
      const spread = aimBoomGap(ap, num(Sx.spread, 15) * DEG, n);
      const shock = c.ev && P.returnShock && c.layer !== 'air' ? P.returnShock : null;   // the catch burst lies on the road: road throws only (B7.3)
      const hs = hsrc(c);
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        const a = ang + onMark(c, t, n, spread, num(Sx.radius, 24) * c.am) + (i - (n - 1) / 2) * spread;
        boomerang(c, {
          x: h.x, y: h.y, ang: a, speed: num(Sx.speed, 490) * c.ps, range: num(Sx.range, 300),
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
      const n = num(Sx.count, 1) + c.ca, rng = reachOf(c, c.layer);
      const targets = volley(c, rng, n);
      if (!targets.length) return false;
      const used = new Set();
      const throwAt = (i, world2) => {
        let t = targets[i];
        if (!aimable(t) || used.has(t)) t = nearest(world2, o.x, o.y, rng, used) || nearest(world2, o.x, o.y, rng);
        if (!t) return;
        used.add(t);
        const h = handOf(c), a = aimAt(h, t, 0, num(Sx.speed, 840) * c.ps);
        shot(c, {
          skyT: t, x: h.x, y: h.y, ang: a, speed: num(Sx.speed, 840) * c.ps, radius: num(Sx.radius, 6), damage: num(Sx.damage, 26),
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
    // BOSSES2 PB: it bounces on in its own layer, never back towards the thrower
    let next = null, bd = p.bRange * p.bRange;
    for (const q of enemiesOf(world)) {
      if (p.hitSet.has(q) || !aimable(q) || !(q.isBoss || (p.air ? q.x > e.x - 10 : stillAhead(p, q)))) continue;
      const d2 = (q.x - e.x) * (q.x - e.x) + (q.y - e.y) * (q.y - e.y);
      if (d2 <= bd) { bd = d2; next = q; }
    }
    if (!next) { p.life = Math.min(p.life, 0.05); return; }
    p.bLeft--;
    p.bounceN++;
    if (p.air) {
      p.hopTo = next;
      if (p.cRef) csfx(p.cRef, 'fire_olympic_discus', { pitch: Math.pow(2, Math.min(12, p.bounceN) / 12) });
      return;
    }
    const mxA = AR('steerDeg') * DEG, a = clamp(Math.atan2(next.y - p.y, next.x - p.x), -mxA, mxA);
    p.vx = Math.cos(a) * p.spd; p.vy = Math.sin(a) * p.spd; p.angle = a;
    p.target = next;
    p.life = Math.max(p.life, Math.hypot(next.x - p.x, next.y - p.y) / p.spd + 0.35);
    if (p.cRef) csfx(p.cRef, 'fire_olympic_discus', { pitch: Math.pow(2, Math.min(12, p.bounceN) / 12) });
  }
  SPEC.olympic_discus = {
    fire(c) {
      const { S: Sx } = c, h = handOf(c), t = c.tgt;
      if (!t) return false;
      const n = num(Sx.count, 1) + c.ca;
      const base = aimAt(h, t, 0, num(Sx.speed, 650) * c.ps);
      const spread = num(Sx.spread, 20) * DEG;
      const bounces = Math.max(0, Math.floor(num(Sx.bounces, 4)));
      for (let i = 0; i < n; i++) {
        const a = base + onMark(c, t, n, spread, num(Sx.radius, 14) * c.am) + (i - (n - 1) / 2) * spread;
        const p = shot(c, {
          x: h.x, y: h.y, ang: a, speed: num(Sx.speed, 650) * c.ps, radius: num(Sx.radius, 14) * c.am,
          damage: num(Sx.damage, 14), pierce: c.layer === 'air' ? 0 : bounces + c.pa, spin: 18, life: 560 / (num(Sx.speed, 650) * c.ps) + 0.3,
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
    ty = roadY(ty); tx = lobX(c, tx, ty);
    return lob(c, {
      tx, ty, flight, kind: zo.lobKind || (c.kind + '_lob'), spin: zo.spin || 0,
      onLand: (p, world) => {
        zone(c, Object.assign({ x: tx, y: roadY(ty) }, zo));
        if (zo.shatter) csfx(c, 'glass_shatter');
        if (zo.landFx) fxAdd(world, zo.landFx, tx, ty, { r: zo.r * 0.6, life: zo.landFx === 'centaur_blood_burst' ? 0.45 : 0.3, color: zo.color });   /* ANIM: drawing only: the shatter needs 0.45 s (V2) */
      },
    });
  }
  /** BOSSES2 PB: the middle of the group round target t (within r of it): what the player sees marked is what the throw lands on. */
  function groupAt(world, t, r) {
    let sx = 0, sy = 0, n = 0;
    for (const e of inCircle(world, t.x, t.y, r)) if (aheadOk(e)) { sx += e.x; sy += e.y; n++; }
    return n ? { x: sx / n, y: sy / n, n } : { x: t.x, y: t.y, n: 1 };
  }
  SPEC.robe_of_nessus = {
    reach() { return 520; },
    fire(c) {
      const { S: Sx, P, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const ap = aimPick(c, 520, 0, 0);
      if (c.layer === 'air') return robeSky(c, ap, n);
      let cells = densestCells(world, o.x, o.y, 520, n);
      if (!ap && c.tgt) {
        // the first robe lands on the group round the marked target, the rest on the densest packs
        const first = groupAt(world, c.tgt, num(Sx.area, 100) * 0.55);
        cells = [first].concat(cells.filter((q) => q && q.n > 0 && Math.hypot(q.x - first.x, q.y - first.y) > 60)).slice(0, Math.max(1, n));
      }
      if (ap) {
        // aimed: the first robe lands on the aim point (the pick, else the point along the line), the rest as before
        const first = { x: ap.x, y: clampRoad(world, ap.y, 8), n: 1 };
        cells = [first].concat(cells.filter((q) => q && q.n > 0)).slice(0, Math.max(1, n));
      } else if (!cells.length || !cells[0].n) return false;
      const r = num(Sx.area, 100) * c.am;
      const burn = c.ev && (P.burn || c.ev);
      const eb = c.ev && P.expireBurst ? { r: num(P.expireBurst.r, 120) * c.am, damage: num(P.expireBurst.damage, 60), color: '#FF7A2A' } : null;
      for (let i = 0; i < n; i++) {
        const cell = cells[i % cells.length];
        const off = i >= cells.length ? 70 : 0;
        const ang = rnd(world) * TAU;
        lobZone(c, cell.x + Math.cos(ang) * off, cell.y + Math.sin(ang) * off * 0.5, {
          flight: num(Sx.flight, 0.5), r, dps: num(Sx.dps, 8), tick: num(Sx.tick, 0.5), life: num(Sx.duration, 3) * c.dm,
          type: burn ? 'burn' : 'poison', follow: num(Sx.follow, 0) > 0, expireBurst: eb, spin: 6, shatter: true,
          scale: r / (l1Size(c.base, 'area') || 100),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /** The robe at a flyer (B7.3): the pot goes up to it, and a cloud 0.6 x the size wraps it and moves with it. Nothing falls on the road. */
  function robeSky(c, ap, n) {
    const { S: Sx, P, world } = c, h = handOf(c), r0 = num(Sx.area, 100) * c.am * AR('robeSky');
    if (!ap && !c.tgt) return false;
    const eb = c.ev && P.expireBurst ? { r: num(P.expireBurst.r, 120) * c.am, damage: num(P.expireBurst.damage, 60), color: '#FF7A2A' } : null;
    for (let i = 0; i < n; i++) {
      airShot(c, {
        kind: c.kind + '_lob', x: h.x, y: h.y, ang: ap ? ap.ang : 0, speed: 560, radius: 10, damage: 0, spin: 6,
        onArrive: (p, w2, e) => {
          csfx(c, 'glass_shatter');
          if (!e) { airPuff(p, w2); return; }
          const q = airOf(w2, e);
          zone(c, { x: q.x, y: q.lat, alt: q.alt, followE: e, r: r0, dps: num(Sx.dps, 8), tick: num(Sx.tick, 0.5), life: num(Sx.duration, 3) * c.dm,
            type: c.ev ? 'burn' : 'poison', expireBurst: eb, scale: r0 / (l1Size(c.base, 'area') || 100) });
        },
      }, false);
    }
    csfx(c, 'fire_' + c.kind);
    return true;
  }

  SPEC.hydra_darts = {
    fire(c) {
      const { S: Sx } = c, h = handOf(c), t = c.tgt;
      if (!t) return false;
      const n = num(Sx.count, 1) + c.ca;
      const base = aimAt(h, t, 0, num(Sx.speed, 950) * c.ps);
      const spread = num(Sx.spread, 8) * DEG;
      const pst = { poison: { dps: num(Sx.poisonDps, 4), sec: num(Sx.poisonSec, 3) * c.dm, stacks: num(Sx.poisonStacks, 5) } };
      for (let i = 0; i < n; i++) {
        shot(c, {
          x: h.x, y: h.y, ang: base + (i - (n - 1) / 2) * spread, speed: num(Sx.speed, 950) * c.ps,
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
          type: 'poison', slow: num(Sx.slow, 0), spin: 10, landFx: c.kind + '_burst', shatter: true,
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
        m.fire = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: r, r, life: 0.25, phase: 'aura', ground: true, fixedAngle: true });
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
      const { S: Sx, P, w, world } = c, h = handOf(c);
      const sp = num(Sx.speed, 1200) * c.ps;
      const ap = aimPick(c, NR(), 12, sp);
      // an aimed arrow flies the aim line: the hunter's-mark homing is off for it
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const home = atalantaHome(c) && !ap && t === markTarget(world);
      const n = num(Sx.count, 1) + c.ca;
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      const spread = aimGap(ap, num(Sx.spread, 6) * DEG, n);
      const common = { speed: sp, radius: num(Sx.radius, 5), pierce: num(Sx.pierce, 1) + c.pa, life: 0.62, critAdd: num(Sx.critAdd, 0), markHome: home, markTurn: markTurnRate() };
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        shot(c, Object.assign({ x: h.x, y: h.y, ang: base + onMark(c, t, n, spread, num(Sx.radius, 5)) + (i - (n - 1) / 2) * spread, damage: num(Sx.damage, 9) }, common));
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
              x: h.x, y: h.y, ang: a, damage: num(Sx.damage, 9) * num(P.moonMult, 3), scale: 1.4, extra: { silver: true },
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
      const { S: Sx, o, world } = c, h = handOf(c);
      const home = atalantaHome(c);
      // param `behind` (name kept for saves and data): a second throw, now forward too (PLAYTEST1 §1.6)
      const throws = num(Sx.behind, 0) > 0 ? 2 : 1;
      const sp = num(Sx.speed, 950) * c.ps;
      const range = num(Sx.range, 350);
      let first = null, firstAng = 0;
      for (let k = 0; k < throws; k++) {
        const dir = 1;
        let a;
        if (k === 0) { first = c.tgt; a = firstAng = launch(first ? aimAt(h, first, 0, sp) : 0); }
        else a = launch(secondThrowAngle(world, h, first, firstAng, 0, sp).ang);
        const kn = num(Sx.knock, 0) * c.km;
        shot(c, {
          x: h.x, y: h.y, ang: a, speed: sp, radius: num(Sx.radius, 8), damage: num(Sx.damage, 30),
          pierce: Infinity, life: range / sp, knock: kn > 0 ? { x: Math.cos(a) * kn, y: Math.sin(a) * kn } : 0,
          markHome: home && dir > 0 && k === 0 && !!first && first === markTarget(world), markTurn: markTurnRate(),
          onExpire: c.layer === 'air' ? undefined : (p, w2) => fxAdd(w2, 'dust', p.x, p.y + 6, { r: 14, life: 0.35 }),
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
      // with a boss ahead in reach, the first bossApples apples of the throw are bowled along its ground line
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
      // PLAYTEST1 §1.6: the horde comes from ahead, so every apple rolls forward up the road (it rolled back at the
      // pursuers before); the boss apples above still go first
      for (let i = 0; i < n - fwd; i++) {
        const k = Math.ceil(i / 2);
        const sgn = i % 2 === 1 ? firstDir : -firstDir;
        roll(clamp(o.y + (i === 0 ? 0 : sgn * k * off), top, bot), 1);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.hunters_mark = {
    reach(c) { return num(c.S.range, 560); },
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
        if (p) { p.e = e; p.entry = entry; p.ws = world; pinTo(p, e, world); }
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
        const W0 = p.ws || world, hero = (DATA().RUNNERS || {})[runnerIdOf(W0)];   // the ULTIMATE of whoever holds the mark (Atalanta, Artemis, Athena)
        refundAbility(W0, (hero && hero.ability && hero.ability.id) || 'swift_foot', en.refund);
      }
      return;
    }
    pinTo(p, e, world);
    p.radius = eR(e) + 8;
    p.angle += 2 * dt;
  }
  /** Keeps a mark on an enemy's body: over the road when it flies. */
  function pinTo(p, e, world) {
    const q = airOf(world, e);
    p.x = e.x; p.y = q.lat; p.follow = e.uid;
    if (layerOf(e) === 'air' || q.alt > 40) { p.air = true; p.noCollide = true; p._pgy = num(p.groundY, q.lat); p._palt = num(p.alt, q.alt); p.groundY = q.lat; p.alt = q.alt; }
    else { p.air = false; p.groundY = undefined; p.alt = undefined; }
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
  /** BOSSES2 PB, rules 1 and 12: a helper hunts what is ahead of the runner and not behind itself; it never turns round. */
  function allyTarget(world, a, range) {
    const L = enemiesOf(world);
    let best = null, bd = range * range;
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!aimable(e) || (!e.isBoss && e.x < a.x - 30)) continue;
      let d2 = (e.x - a.x) * (e.x - a.x) + (e.y - a.y) * (e.y - a.y);
      if (d2 > range * range) continue;
      if (e.heartRunner) d2 *= FOX_AIM_BIAS;
      if (d2 <= bd) { bd = d2; best = e; }
    }
    return best;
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
      tgt = allyTarget(world, a, 620);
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
      a.facing = 1;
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
            x: a.x + 8, y: a.y, alt0: 30, ang, speed: a.spearSpeed, radius: 5, damage: a.spearDmg, pierce: 0, life: a.spearRange / a.spearSpeed + 0.2,
            bonusXp: a.hs.bonusXp,
          });
        }
      }
    } else {
      const h = a.home || runnerOf(world);
      const gx = h.x + 70, gy = clamp(h.y + (a.slotY || 0), top, bot);
      const dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy);
      if (d > 8) { const step = Math.min(d, a.spd * 0.6 * dt); a.x += (dx / d) * step; a.y += (dy / d) * step; a.facing = 1; }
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
      if (!nearest(world, o.x, o.y, NR() + 80)) return false;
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
      const { S: Sx } = c, h = handOf(c);
      const n = num(Sx.count, 2) + c.ca;
      const sp = num(Sx.speed, 460) * c.ps;
      const ap = aimPick(c, NR(), 16, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      // the fan's full width is 2 x spread; aimed, it tightens to +-AIM_FAN_HALF
      const spread = ap ? Math.min(num(Sx.spread, 30) * DEG, AIM_FAN_HALF) : num(Sx.spread, 30) * DEG;
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        shot(c, {
          x: h.x, y: h.y, ang: base + (n > 1 ? (i / (n - 1) - 0.5) * spread * 2 : 0), speed: sp,
          radius: num(Sx.radius, 7), damage: num(Sx.damage, 14), pierce: num(Sx.pierce, 0) + c.pa, life: 2.4,
          // aimed: it homes on the pick only, and with none it flies straight along the aim
          turn: ap && !t ? 0 : num(Sx.homing, 4), target: t, hitCooldown: 0.5, retarget: ap ? aimRetarget : undefined, again: 1,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* BOSSES2 PB, section B4: Medea throws her cauldron at the thickest group on the road ahead. It bursts and leaves a bubbling green pool:
   * whoever stands in it is poisoned, and stays poisoned for a while after leaving. It heals nobody. */
  function cauldronPoolUpdate(p, dt, world) {
    p.age += dt;
    p.t01 = Math.min(1, p.age / p.dur);
    if (p.age >= p.dur) { p.life = 0; return; }
    if (quiet(world, p)) return;
    p.tk += dt;
    if (p.tk < p.tick) return;
    p.tk -= p.tick;
    // poison is refreshed, never stacked: standing in two pools does not double it
    for (const e of inCircle(world, p.x, p.y, p.r)) {
      applyStatus(p.hs.W || world, e, p.pst, p.hs.id);
      trackPoison(p.hs.W || world, e, num(p.pst.poison.sec, 3));
    }
  }
  SPEC.cauldron_splash = {
    reach() { return 520; },
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = num(Sx.count, 1) + c.ca;
      const cells = densestCells(world, o.x, o.y, 520, n);
      if (!cells.length || !cells[0].n) return false;
      const r = num(Sx.area, 80) * c.am;
      const hs = hsrc(c);
      const pst = { poison: { dps: num(Sx.poisonDps, 6), sec: num(Sx.poisonSec, 3) * c.dm }, slow: stSlow(num(Sx.slow, 0.4), num(Sx.slowSec, 0.7)) };
      const dur = num(Sx.duration, 3) * c.dm;
      for (let i = 0; i < n; i++) {
        const cell = cells[i % cells.length];
        const jitter = i >= cells.length ? 60 : 0;
        const x1 = cell.x + (rnd(world) - 0.5) * jitter, ty = roadY(cell.y + (rnd(world) - 0.5) * jitter * 0.5), tx = lobX(c, x1, ty);
        lob(c, {
          tx, ty, flight: num(Sx.flight, 0.6), kind: c.kind, spin: 8,
          onLand: (p, world2) => {
            burstAt(hs, world2, tx, ty, r, num(Sx.damage, 14), { status: pst, fx: c.kind + '_burst', fxLife: 0.45 });
            const z = carrier(c, { kind: c.base + '_pool', x: tx, y: ty, radius: r, r, life: dur + 0.5, maxLife: dur, phase: 'zone', update: cauldronPoolUpdate });
            if (z) { z.age = 0; z.dur = dur; z.tick = Math.max(0.1, num(Sx.tick, 0.5)); z.tk = 0; z.pst = pst; z.hs = hs; z.scale = r / (l1Size(c.base, 'area') || 80); }
            csfx(c, 'fire_' + c.kind, { pitch: 0.8 });
            csfx(c, 'hit_dot_poison');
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
  /** One bolt meets a regular enemy: true when it became a pig (and what an Apotheosis adds to that). */
  function pigRoll(p, e, world) {
    if (!p.rolled) p.rolled = new Set();
    if (!(p.pigChance > 0) || !isRegular(e) || p.rolled.has(e)) return false;
    p.rolled.add(e);
    if (rnd(world) >= p.pigChance) return false;
    const W = (p.hs && p.hs.W) || world, x = e.x, y = e.y, air = layerOf(e) === 'air' ? airOf(world, e) : null;
    if (!pigEnemy(W, e, p.source, {})) return false;
    const evo = p.evoP;
    if (evo) {
      const pop = evo.pigPop || { r: 80, damage: 25 };
      burstAt(p.hs, world, x, y, num(pop.r, 80) * num(p.am, 1), num(pop.damage, 25), { fx: p.kind + '_burst', exclude: e, alt: air ? air.alt : undefined });
      if (rnd(world) < num(evo.goldenPigChance, 0.1)) {
        dropCoins(W, x, y, Math.max(1, Math.round(num(evo.goldenPigCoins, 5) * coinScale(world))));
        fxAdd(world, 'pig_pop', x, y - 10, { r: 50, life: 0.6, golden: true, h: air ? air.alt : undefined });
      }
    }
    return true;
  }
  function wandUpdate(p, dt, world) {
    shotUpdate(p, dt, world);
    if (!(p.pigChance > 0) || quiet(world, p) || p.life <= 0) return;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    const L = enemiesOf(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || !isRegular(e)) continue;
      const rr = p.radius + eR(e);
      if (segDist2(e.x, e.y, p.x, p.y, nx, ny) > rr * rr) continue;
      if (!pigRoll(p, e, world)) continue;
      p.pierceLeft = num(p.pierceLeft, 0) - 1;
      if (p.pierceLeft < 0) { p.life = 0; p.vx = 0; p.vy = 0; return; }
    }
  }
  SPEC.swine_wand = {
    fire(c) {
      const { S: Sx, P } = c, h = handOf(c);
      const ap = aimPick(c, NR(), 18, num(Sx.speed, 700) * c.ps);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = num(Sx.count, 1) + c.ca;
      const base = ap ? ap.ang : aimAt(h, t, 0, num(Sx.speed, 700) * c.ps);
      const spread = aimGap(ap, num(Sx.spread, 10) * DEG, n);
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        const p = shot(c, {
          x: h.x, y: h.y, ang: base + onMark(c, t, n, spread, num(Sx.radius, 6)) + (i - (n - 1) / 2) * spread, speed: num(Sx.speed, 700) * c.ps, airStrike: pigRoll,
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
        const ty = roadY(cell.y), tx = lobX(c, cell.x, ty);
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
      // PLAYTEST1 §1.6: the first strip is laid ahead, starting aheadOffset in front of the runner, when a foe is in that
      // stretch (one lane either side); otherwise each strip is laid across one of the densest packs on the road within
      // aimRange (the densest first; extra strips without a pack of their own take the adjacent lanes), and with no one
      // in reach it holds and is laid the moment someone comes (DESIGN §4.0)
      let right = o.x + num(Sx.aheadOffset, 120) + len, y0 = o.y;
      let cells = null;
      if (!inRect(world, right - len / 2, o.y, len / 2 + 30, wid / 2 + 70).length) {
        cells = densestCells(world, o.x, o.y, num(Sx.aimRange, 520), n).filter((q) => q && q.n > 0);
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
      const { S: Sx, world } = c, h = handOf(c);
      // param `behind` (name kept for saves and data): a second throw, now forward too (PLAYTEST1 §1.6)
      const throws = num(Sx.behind, 0) > 0 ? 2 : 1;
      const n = num(Sx.count, 1) + c.ca;
      const sp = num(Sx.speed, 680) * c.ps;
      const ap = aimPick(c, NR(), 10, sp);
      let first = null, firstAng = 0;
      for (let k = 0; k < throws; k++) {
        let base;
        if (k === 0) {
          first = ap ? ap.t : c.tgt;
          base = firstAng = ap ? ap.ang : launch(first ? aimAt(h, first, 0, sp) : 0);
        } else base = launch(secondThrowAngle(world, h, first, firstAng, 0, sp).ang);
        for (let j = 0; j < n; j++) {
          const i = k === 0 ? aimOrder(ap, j, n) : j;
          boomerang(c, {
            x: h.x, y: h.y, ang: base + onMark(c, k === 0 && first, n, aimBoomGap(ap, 12 * DEG, n), num(Sx.radius, 20) * c.am) + (i - (n - 1) / 2) * aimBoomGap(k === 0 && ap, 12 * DEG, n), speed: sp, range: num(Sx.range, 350),
            radius: num(Sx.radius, 20) * c.am, damage: num(Sx.damage, 22), tick: num(Sx.tick, 0.4), spin: 10,
            status: num(Sx.stun, 0) > 0 ? { stun: { sec: num(Sx.stun, 0.8) * c.dm } } : null,
          });
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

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
      const gap = num(Sx.gap, 0.2), h0 = o;
      const r = (num(Sx.width, 50) / 2) * c.am;
      const both = num(Sx.bothWays, 0) > 0;
      const w = viewW(world);
      ys.slice(0, n).forEach((y, i) => {
        const go = () => {
          const p = proj(c, {
            kind: c.kind, x: Math.min(-30, h0.x - 200), y: roadY(y), vx: sp, radius: r, damage: num(Sx.damage, 30), pierce: Infinity, hitCooldown: BIG,
            life: (w + 80) / sp, angle: 0, alt: 0, smear: false, phase: 'ride', width: r * 2, scale: 1, onHit: shotHitCommon,
            update: (pp) => { pp.angle = 0; },
          });
          if (p) { p.spd = sp; p.hs = hsrc(c); }
        };
        if (i === 0) go(); else enqueue(c, gap * i, go);
        // BOSSES2 PB: level 5 (bothWays, the field's old name) is a second wave up the road, never a ride back
        if (both) enqueue(c, 0.5 + gap * i, go);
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
      // BOSSES2 PB: always straight up the road, at the horde coming down it; with no one in that cone it holds and cries the
      // moment someone comes (DESIGN §4.0)
      const ang = 0;
      if (!inCone(world, o.x, o.y, ang, half, len).length) return false;
      const hs = hsrc(c);
      const vuln = num(Sx.vuln, 0.2), vsec = num(Sx.vulnSec, num(Sx.duration, 3)) * c.dm;
      const stun = num(Sx.stun, 0) * c.dm;
      const kn = num(Sx.knock, 220) * c.km;
      for (const e of inCone(world, o.x, o.y, ang, half, len)) {
        const st = addVuln({}, vuln, vsec, 'war_cry');
        if (stun > 0) st.stun = { sec: stun };
        hitE(hs, e, num(Sx.damage, 15), { knock: outward(o.x, o.y, e, kn), status: st });
      }
      const p = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: len, len, angle: ang, spread: half * 2, life: 0.45, phase: 'cone', ground: true, fixedAngle: true, update: (pp, dt) => { pp.age = num(pp.age, 0) + dt; pp.t01 = Math.min(1, pp.age / 0.45); } });
      if (p) p.scale = len / (l1Size(c.base, 'range') || 240);
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* ================================================================== */
  /* ARIADNE                                                            */
  /* ================================================================== */
  /** BOSSES2 PB, section B5: the thread's points in the world: her hand, then the body of every tied foe that is still ahead of her. */
  function threadPts(p, world) {
    const h = p.home || runnerOf(world), H = AR('hand') || HAND0, jz = !p.home && typeof world.jumpZ === 'function' ? num(world.jumpZ(), 0) : 0;
    // the outside of her hand, so that the thread shows beside her: low on a road throw, raised on a throw at the sky
    const w = [[h.x + num(H.x, 14), roadY(h.y + num(H.side, 10) + 8), (p.air ? num(H.alt, 46) + 22 : num(H.alt, 46) - 10) + jz]], q = [[w[0][0], w[0][1]]];
    for (const e of p.chain) if (alive(e) && e.x > h.x + 4) { const a = airOf(world, e); w.push([a.x, a.lat, p.air ? a.alt : a.alt + Math.min(26, eR(e) * 0.9)]); q.push([e.x, e.y]); }
    p.wpts = w; p.pts = w; p.points = q;
    p.x = h.x + 3; p.y = roadY(h.y);
    return w.length > 1;
  }
  function threadUpdate(p, dt, world) {
    p.age += dt; p.pulseT += dt;
    p.t01 = Math.min(1, p.age / p.dur);
    const h = p.home || runnerOf(world), any = threadPts(p, world);
    if (p.age >= p.dur || !any) { p.life = 0; return; }
    if (quiet(world, p)) return;
    p.tk += dt;
    if (p.tk >= p.tick) {
      p.tk -= p.tick;
      p.pulseT = 0;   // a bright bead runs down the thread, and the knots swell
      let cx = 0, cy = 0, k = 0;
      const tied = p.chain.filter((e) => alive(e) && e.x > h.x + 4);
      for (const e of tied) { cx += e.x; cy += e.y; k++; }
      if (k) { cx /= k; cy /= k; }
      for (const e of tied) {
        if (!hittable(e)) continue;
        let knock;
        if (p.pull > 0 && !p.pulled && k > 1 && !isHeartRunner(e)) {
          const dx = cx - e.x, dy = cy - e.y, d = Math.hypot(dx, dy);
          if (d > 1) knock = { x: (dx / d) * Math.min(p.pull, d), y: (dy / d) * Math.min(p.pull, d) };
        }
        hitE(p.hs, e, p.dmg, { knock });
      }
      p.pulled = true;
    }
  }
  function squareUpdate(p, dt, world) {
    p.age += dt; p.pulseT = num(p.pulseT, 9) + dt;
    p.t01 = Math.min(1, p.age / p.dur);
    if (p.age >= p.dur) { p.life = 0; return; }
    if (quiet(world, p)) return;
    p.tk += dt;
    if (p.tk >= p.tick) {
      p.tk -= p.tick;
      p.pulseT = 0;
      const half = p.size / 2;
      for (const e of inRect(world, p.x, p.y, half, half)) {
        hitE(p.hs, e, p.dmg, { status: { slow: stSlow(1, p.tick + 0.15) } });
      }
    }
  }
  SPEC.red_thread = {
    reach(c) { return num(c.S.range, 560); },
    fire(c) {
      const { S: Sx, P, o, w, world } = c;
      const hop = num(Sx.area, 200) * c.am;
      const ap = aimPick(c, num(Sx.range, 560), 0, 0);
      // aimed: the tether starts at the pick, else at the foe nearest the aim point within one hop (none: it holds)
      const first = ap ? (ap.t || (c.layer === 'air' ? null : nearest(world, ap.x, ap.y, hop))) : c.tgt;
      if (!first) return false;
      const n = Math.max(1, num(Sx.count, 3));
      const chain = [first];
      const used = new Set(chain);
      while (chain.length < n) {
        const last = chain[chain.length - 1];
        // each hop goes on up the road (or the sky): at most 40 u back towards her
        let nx = null, bd = hop * hop;
        for (const e of enemiesOf(world)) {
          if (used.has(e) || !aimable(e) || e.x < last.x - 40) continue;
          let d2 = (e.x - last.x) * (e.x - last.x) + (e.y - last.y) * (e.y - last.y);
          if (d2 > hop * hop) continue;
          if (e.heartRunner) d2 *= FOX_AIM_BIAS;
          if (d2 <= bd) { bd = d2; nx = e; }
        }
        if (!nx) break;
        chain.push(nx); used.add(nx);
      }
      const dur = num(Sx.duration, 1.5) * c.dm;
      const tick = num(Sx.tick, 0.5);
      const p = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: 4, life: dur, maxLife: dur, phase: 'tether', update: threadUpdate });
      if (p) {
        p.age = 0; p.dur = dur; p.tick = tick; p.tk = tick; p.dmg = num(Sx.dps, 14) * tick; p.chain = chain; p.pulseT = 0; p.alt = 22;
        p.pull = num(Sx.pull, 0) * c.km; p.pulled = false; p.hs = hsrc(c); p.home = w.origin || null;
        threadPts(p, world);
        if (c.layer === 'air' && !c.shade && world.runner) world.runner.aimUp = 1;
      }
      if (c.ev) {
        w.mem.casts = num(w.mem.casts, 0) + 1;
        if (w.mem.casts % Math.max(1, num(P.squareEvery, 3)) === 0) w.mem.netDue = true;
        // the net lies on the road: one that falls due on a throw at the sky waits for the next road throw (B7.3)
        if (w.mem.netDue && c.layer !== 'air') {
          w.mem.netDue = false;
          const cell = densestCells(world, o.x, o.y, 520, 1)[0];
          if (cell && cell.n) {
            const size = num(P.squareSize, 160) * c.am;
            const sqSec = num(P.squareSec, 2) * c.dm;
            const sq = carrier(c, { kind: c.kind + '_square', x: cell.x, y: clampRoad(world, cell.y, Math.min(size / 2, 100)), ground: true, fixedAngle: true, radius: size / 2, size, square: true, life: sqSec, maxLife: sqSec, phase: 'square', update: squareUpdate });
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
      // BOSSES2 PB: a fan up the road (fanDeg wide), the same number of shards; half of them used to fly behind her
      const h = handOf(c), n = Math.max(1, num(Sx.count, 8) + c.ca), fan = num(Sx.fanDeg, 140);
      const j0 = (rnd(world) - 0.5) * (fan * DEG) / n;
      const sp = num(Sx.speed, 540) * c.ps;
      for (let i = 0; i < n; i++) {
        shot(c, {
          x: h.x, y: h.y, wide: fan / 2, ang: j0 + (n > 1 ? (i / (n - 1) - 0.5) * fan * DEG : 0), speed: sp, radius: num(Sx.radius, 6), damage: num(Sx.damage, 9),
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
        if (!hittable(e) || e.x < o.x || e.x > w + 20) continue;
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
          kind: c.kind, x: -60, y: roadY(y), alt: 0, smear: false, vx: sp, radius: r, damage: num(Sx.damage, 40), pierce: Infinity, hitCooldown: BIG,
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
      const ahead = sideNearest(world, o.x, o.y, NR(), 1);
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
        boltFx(world, e, nx, { life: 0.18, color: '#B06BFF' });
      }
    } else if (p.ill === 'gold' && p.goldCoins > 0) {
      dropCoins(W, e.x, e.y, p.goldCoins);
    }
    if (p.split && p.gen < 4) {
      const spawnFrom = (x, y) => {
        if (!p.cRef) return;
        const cc = p.cRef;
        if (num(cc.w.mem.liveWisps, 0) > 60) return;
        // forward again, and in the layer its victim was beaten in
        launchWisp(cc, x, y, (rnd(W) - 0.5) * 1.6, p.gen + 1, null, at);
      };
      const at = LAY.layer === 'air' ? airOf(world, e) : null;
      if (isDead(e)) spawnFrom(e.x, e.y);
      else watchKill(W, e, 0.1, (ee) => spawnFrom(ee.x, ee.y));
    }
  }
  function launchWisp(c, x, y, ang, gen, ap, from, first) {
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
    // aimed (ap): the wisp homes on the pick only; with none it flies straight along its launch angle
    const tgt = ap ? ap.t : first && aimable(first) ? first : randomIn(world, x, y, num(Sx.range, 520)) || nearest(world, x, y, 700);
    const m = c.w.mem;
    m.liveWisps = num(m.liveWisps, 0) + 1;
    const p = shot(c, {
      kind: c.kind + '_' + ill, x, y, ang, from: from || undefined, skyT: ap || gen ? undefined : tgt, speed: sp, radius: num(Sx.radius, 6), damage: dmg,
      pierce: num(Sx.pierce, 0) + c.pa, life: 3.2, status: st, turn: ap && !tgt ? 0 : num(Sx.homing, 5), target: tgt,
      retarget: ap ? aimRetarget : (pp, w2) => randomIn(w2, pp.x, pp.y, 520) || nearest(w2, pp.x, pp.y, 700),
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
      if (prevHit) prevHit(pp, e, w2);
      if (!counted && !(pp.pierce > 0)) { counted = true; m.liveWisps = Math.max(0, num(m.liveWisps, 1) - 1); }
    };
    return p;
  }
  SPEC.jar_of_ills = {
    reach(c) { return num(c.S.range, 520); },
    fire(c) {
      const { S: Sx } = c, h = handOf(c);
      const ap = aimPick(c, num(Sx.range, 520), 22, num(Sx.speed, 380) * c.ps);
      if (!ap && !c.tgt) return false;
      const n = num(Sx.count, 3) + c.ca;
      if (ap) {
        // aimed: the lid tips toward the aim and the wisps leave in a tight fan along it, centre first
        for (let k = 0; k < n; k++) {
          const i = aimOrder(ap, k, n);
          launchWisp(c, h.x, h.y, ap.ang + fanA(i, n, aimGap(ap, 12 * DEG, n)), 0, ap);
        }
      } else {
        for (let i = 0; i < n; i++) {
          // BOSSES2 PB: out of the jar's mouth in a fan up the road; the first goes to the marked target
          const a = n > 1 ? (i / (n - 1) - 0.5) * 2 * 48 * DEG : 0;
          launchWisp(c, h.x, h.y, a, 0, null, null, i === 0 ? c.tgt : null);
        }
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
    if (sw.air) {
      // round a flyer: it goes where the flyer goes, and never comes down
      if (sw.e && alive(sw.e) && layerOf(sw.e) === 'air') { const q = airOf(world, sw.e); sw.x = q.x; sw.y = q.lat; sw.alt = q.alt; }
      else { const e = nearest(world, sw.x, sw.y, 220); if (e) { sw.e = e; } }
      return;
    }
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
    const R = sw.r * (0.55 + 0.45 * Math.sin(sw.age * 3 + p.k * 1.7));   // BOSSES2 PB: the ring breathes in to its middle, so a lone enemy there is stung too
    p.x = sw.x + Math.cos(a) * R;
    p.y = roadY(sw.y + Math.sin(a) * R * 0.8);
    if (sw.air) { p._pgy = num(p.groundY, p.y); p._palt = num(p.alt, sw.alt); p.groundY = p.y; p.alt = sw.alt + Math.sin(a * 2 + p.k) * 14; }
    p.vx = 0; p.vy = 0;
    p.angle = a + Math.PI / 2;
    p.t01 = sw.age / sw.dur;
  }
  SPEC.swarm_of_woes = {
    reach(c) { return num(c.S.range, 520); },
    fire(c) {
      const { S: Sx, o, world } = c;
      const air = c.layer === 'air', q = air && c.tgt ? airOf(world, c.tgt) : null;
      const cell = air ? (q ? { x: q.x, y: q.lat, n: 1 } : null) : densestCells(world, o.x, o.y, num(Sx.range, 520), 1)[0];
      if (!cell || !cell.n) return false;
      const n = Math.max(1, num(Sx.count, 6) + c.ca);
      const sw = {
        x: cell.x, y: cell.y, gx: cell.x, gy: cell.y, r: num(Sx.area, 68) * c.am, n, ph: rnd(world) * TAU,
        omega: num(Sx.omega, 4), age: 0, dur: num(Sx.duration, 3) * c.dm, follow: num(Sx.follow, 0) > 0, retarget: 0.5, lastT: -1,
        air, e: air ? c.tgt : null, alt: q ? q.alt : 0,
      };
      for (let k = 0; k < n; k++) {
        const p = proj(c, {
          kind: c.kind, x: sw.x, y: sw.y, radius: num(Sx.radius, 10), damage: num(Sx.damage, 4), pierce: Infinity,
          hitCooldown: num(Sx.tick, 0.3), life: sw.dur + 0.5, phase: 'swarm', update: woeUpdate, onHit: shotHitCommon,
        });
        if (p) { p.sw = sw; p.k = k; p.hs = hsrc(c); if (air) { p.air = true; p.groundY = p.y; p.alt = sw.alt; } }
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
  /** The copy of a weapon that Borrowed Gift lends, at its level. */
  function lentOf(w, wid, lvl) {
    const L = w.mem.lent || (w.mem.lent = {}), ws = DATA().weaponStats, st = typeof ws === 'function' ? ws(wid, lvl, false) : null;
    let bw = L[wid];
    if (!bw) bw = L[wid] = { id: wid, level: lvl, evolved: false, timer: 0, stats: st, mem: {}, borrowed: true, mute: true, origin: w.origin || null, owner: w };
    bw.level = lvl; bw.stats = st || bw.stats; bw.origin = w.origin || null;
    return bw;
  }
  /** Is there anybody it can reach now? The axes only cut what comes into their ring. */
  function lentReaches(bw, world) {
    const c = ctx(bw, world);
    return !!(bw.id === 'labrys_whirl' ? nearest(world, c.o.x, c.o.y, (num(c.S.area, 90) + num(c.S.radius, 20)) * c.am + 20) : pickIn(c, null));
  }
  const GIFT_RETRY = 0.4;   // nobody in reach of any lent weapon: look again after this time, the cooldown does not start

  SPEC.borrowed_gift = {
    fire(c) {
      const { S: Sx, w, world } = c;
      const m = w.mem;
      if (!m.borrowed) m.borrowed = {};
      if (nowT(world) < num(m.lookAt, 0)) return false;
      const lvl = clamp(Math.round(num(Sx.borrowLevel, 3)), 1, 5);
      const pool = metRunnersOf(world).filter(r => slotAOf(r) && IMPL[slotAOf(r)]);
      if (!pool.length) return false;
      const want = Math.max(1, num(Sx.count, 1));
      const picks = [], pick = (L) => L[Math.floor(rnd(world) * L.length) % L.length], can = (r) => lentReaches(lentOf(w, slotAOf(r), lvl), world);
      for (let i = 0; i < want; i++) {
        const choices = pool.filter(r => r !== m.last && picks.indexOf(r) < 0);
        const from = choices.length ? choices : pool.filter(r => picks.indexOf(r) < 0);
        if (!from.length) break;
        // a swing or a throw at nothing would cost the whole cooldown: then one is lent that does reach somebody (if need be the same as last time)
        let r = pick(from);
        if (!can(r)) { let near = from.filter(can); if (!near.length) near = pool.filter(q => picks.indexOf(q) < 0 && can(q)); if (!near.length) break; r = pick(near); }
        picks.push(r);
        m.last = r;
      }
      let fired = 0;
      for (const rid of picks) {
        const wid = slotAOf(rid), bw = m.borrowed[wid] = lentOf(w, wid, lvl);
        if (wid === 'labrys_whirl') {
          const lend = DATA().BORROWED_GIFT && DATA().BORROWED_GIFT.special && DATA().BORROWED_GIFT.special.labrys_whirl;
          bw.mem.lendUntil = nowT(world) + num(lend && lend.sec, 3);
          bw.mem.countOverride = num(lend && lend.axes, 2);
          fired++;
        } else {
          const impl = IMPL[wid];
          if (!impl || impl.fire(bw, world) === false) { bw.mem.pending = false; continue; }   // (it does not wait on its own for somebody: the gift looks again)
          fired++;
        }
        csfx(c, 'fire_borrowed_gift', { weapon: wid });
      }
      if (!fired) m.lookAt = nowT(world) + GIFT_RETRY;
      return fired > 0;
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
            if (hitE(hs, boss, num(Sx.damage, 10) * num(Sx.rayMult, 1), {})) boltFx(world, { x: p.x, y: p.y, alt: 26 }, boss, { life: 0.16, color: '#FFF2B0' });
          }
        }
      } else m.ray = 0;
      if (c.shade || c.borrowed) return;
      m.heal = num(m.heal, 0) + dt;
      const every = Math.max(0.5, num(Sx.healEvery, 5));
      if (m.heal >= every) {
        m.heal -= every;
        if (world.inHandoff !== true) {
          healRunner(world, num(Sx.heal, 2), 'hopes_light');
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
  /* BOSSES2 PB, section B6: a wave leaves the lyre and goes up the road: an arc arcDeg wide that grows to `area`. At flyers the same wave is lifted
   * to their height, with lyreSky x the reach, and touches only them. */
  function waveLines(p, world) {
    // the three staff lines in the sky, as points in the world (on the road the art lies in the ground plane and needs none)
    const N = 9, w = [], o = p.own || runnerOf(world);
    for (let j = 0; j < 3; j++) {
      const rr = Math.max(4, p.cur - j * 13);
      for (let i = 0; i < N; i++) { const a = p.aimA + (i / (N - 1) - 0.5) * 2 * p.half; w.push([p.cx + Math.cos(a) * rr, clamp(p.cy + Math.sin(a) * rr, 270, 540), num(p.h0, 46) + (p.alt - num(p.h0, 46)) * Math.min(1, rr / Math.max(60, p.pr * 0.45)) + (1 - j) * 5]); }
    }
    p.wpts = w; p.waveN = N;
  }
  SPEC.lyre_pulse = {
    reach(c) { return num(c.S.area, 240) * c.am + 40; },
    skyReach(c) { return num(c.S.area, 240) * c.am * AR('lyreSky') + 20; },
    fire(c) {
      const { S: Sx, P, world } = c, air = c.layer === 'air';
      const r = num(Sx.area, 240) * c.am * (air ? AR('lyreSky') : 1);
      const ap = aimPick(c, r, 0, 0), t = ap ? ap.t : c.tgt;
      // aimed waves carry aimAng (test and highlight). The wave is 100 degrees wide and goes up the road: it turns only as far as a target (or the
      // player's slide) lies outside its middle 60 degrees, at most 20, so its edge never points to the side (the owner's "music sticking out")
      const aimAng = ap ? ap.ang : undefined, side = ap ? ap.ang : t ? Math.atan2(t.y - c.o.y, t.x - c.o.x) : 0;
      const ang = Math.sign(side) * clamp(Math.abs(side) - 30 * DEG, 0, 20 * DEG);
      const ring = () => {
        const h = handOf(c);
        const p = pulse(c, {
          r, x: h.x, y: h.y, ang, arcDeg: num(Sx.arcDeg, 100), forward: true, alt: air ? (t && alive(t) ? airOf(world, t).alt : 110) : undefined,
          speed: num(Sx.speed, 400), damage: num(Sx.damage, 16), eraseShots: !!(c.ev && num(P.eraseShots, 1)),
          slow: c.ev ? { frac: num(P.slow, 0.3), sec: num(P.slowSec, 1) * c.dm } : null,
          scale: r / (l1Size(c.base, 'area') || 240), onEach: (e, pp, w2) => fxOn(w2, 'note_pop', e, 34, { r: 12, life: 0.4 }),
        });
        if (p) { p.h0 = h.alt; if (air) p.onWave = waveLines; if (aimAng !== undefined) p.aimAng = aimAng; }
        if (p && air) { waveLines(p, world); if (!c.shade && world.runner) world.runner.aimUp = 1; }
        return p;
      };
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
      // param `backward` (name kept for saves and data): a second song, now forward too (PLAYTEST1 §1.6)
      const songs = num(Sx.backward, 0) > 0 ? 2 : 1;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const sp = num(Sx.speed, 650) * c.ps;
      const gap = num(Sx.bounceGap, 120);
      const bounces = Math.max(1, Math.round(num(Sx.bounces, 3))), h = handOf(c);
      let first = null, firstAng = 0;
      for (let k = 0; k < songs; k++) {
        let a;
        if (k === 0) { first = sideNearest(world, o.x, o.y, NR(), 1); a = firstAng = launch(first ? aimAt(h, first, 0, sp) : 0); }
        else a = secondThrowAngle(world, h, first, firstAng, 0, sp).ang;
        // "bounces along the road": keep the line mostly horizontal
        const lim = 35 * DEG;
        a = clamp(a, -lim, lim);
        for (let i = 0; i < n; i++) {
          const aa = a + (i - (n - 1) / 2) * 10 * DEG;
          const p = carrier(c, {
            kind: c.kind, x: h.x, y: h.y, alt0: h.alt, vx: Math.cos(aa) * sp, vy: Math.sin(aa) * sp, radius: num(Sx.radius, 8),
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
        m.want = cell && cell.n ? launch(Math.atan2(cell.y - o.y, cell.x - o.x)) : 0;
        m.hasT = !!(cell && cell.n);
      }
      m.ang = num(m.ang, num(m.want, 0));
      const d = angDiff(num(m.want, 0), m.ang);
      m.ang += clamp(d, -3.5 * dt, 3.5 * dt);
      const coneA = (k) => m.ang + (dirs > 1 ? (k * 2 - 1) * num(Sx.dirDeg, 20) * DEG : 0);
      if (!Array.isArray(m.cones)) m.cones = [];
      for (let k = 0; k < Math.max(dirs, m.cones.length); k++) {
        if (k >= dirs) { if (m.cones[k]) m.cones[k].life = 0; continue; }
        let p = m.cones[k];
        if (!liveRef(p, world)) {
          p = m.cones[k] = carrier(c, { kind: c.kind, x: o.x, y: o.y, radius: len, len, life: 0.25, phase: 'cone', ground: true, fixedAngle: true });
        }
        if (!p) continue;
        // BOSSES2 PB: level 5 is two cones side by side up the road (dirDeg either way of the aim); one used to play behind him
        p.x = o.x; p.y = o.y; p.len = len; p.radius = len; p.angle = coneA(k); p.spread = half * 2;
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
          for (const e of inCone(world, o.x, o.y, coneA(k), half, len)) {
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
    reach(c) { return num(c.S.range, 520) + 60; },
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
        const gx = o.x + slot[0] - ring * 20, gy = roadY(o.y + slot[1]);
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
        a.groundY = a.y; a.alt = 24 + Math.sin(m.bob * 2.2 + i * 1.3) * 4;   // they float beside him, over the road
        if (a.anim === 'attack' && a.animT > 0.25) a.anim = 'idle';
      }
      m.spirits.length = n;
    },
    fire(c) {
      const { S: Sx, w, o } = c;
      const m = w.mem;
      if (!c.tgt) return false;
      const spirits = Array.isArray(m.spirits) ? m.spirits : [];
      const sp = num(Sx.speed, 700) * c.ps;
      const n = Math.max(0, num(Sx.count, 2) + c.ca);
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = spirits[i];
        const sx = a ? a.x : o.x - 20, sy = roadY(a ? a.y : o.y - 40), alt = a ? num(a.alt, 24) + 16 : 40;
        // each spirit picks for itself, road or sky (B7.3)
        const q = pickIn(c, { from: { x: sx, y: sy } }), t = q && q.e;
        if (!t) continue;
        const ang = Math.atan2(t.y - sy, t.x - sx);
        withLay(q.layer, null, c.o, () => shot(c, {
          kind: c.base + '_note', x: sx, y: sy, alt0: alt, ang, speed: sp, radius: num(Sx.radius, 6), damage: num(Sx.damage, 12),
          pierce: num(Sx.pierce, 0) + c.pa, life: 1.1, skyT: t, from: q.layer === 'air' ? { x: sx, lat: sy, alt } : undefined,
        }));
        if (a) { a.anim = 'attack'; a.animT = 0; }
        any = true;
      }
      if (!any) return false;
      csfx(c, 'fire_' + c.kind);
      return true;
    },
    reset() { /* spirits re-sync on the next update */ },
  };

  /* ================================================================== */
  /* OLYMPIANS AND HEROES (GODS §1.4): slots A and B of the 11 gacha-only */
  /* runners, built from the helpers above. Projectile / ally kinds come  */
  /* from the data's art hints (`projectile`, `effect`, `ally`).          */
  /* ================================================================== */
  function hintOf(c, key, dflt) {
    const wd = DATA().WEAPONS && DATA().WEAPONS[c.base];
    return (wd && typeof wd[key] === 'string' && wd[key]) || dflt;
  }
  function fanA(i, n, gap) { return n > 1 ? (i - (n - 1) / 2) * gap : 0; }
  /** The gap between neighbouring shots of a fan whose `spread` is the whole fan at L1's count (GODS "a fan of 3 (14°)"). */
  function fanGap(c, dflt) {
    const n1 = Math.max(2, l1Size(c.base, 'count') || 2);
    return (num(c.S.spread, dflt) / (n1 - 1)) * DEG;
  }
  /** Lanes, busiest first (ties: nearest the runner). Enemies count, not what lies on the road: a cart or an awning only when no enemy is ahead. */
  function laneOrder(world, o) {
    const lanes = laneYs(world);
    const half = laneHalf(world);
    const foes = lanes.map(() => 0), things = lanes.map(() => 0);
    const L = enemiesOf(world);
    const w = viewW(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e) || e.x < o.x || e.x > w + 20) continue;
      for (let k = 0; k < lanes.length; k++) if (Math.abs(e.y - lanes[k]) <= half) { (e.prop ? things : foes)[k]++; break; }
    }
    const counts = foes.some((n) => n > 0) ? foes : things;
    return lanes.map((y, k) => ({ y, n: counts[k], d: Math.abs(y - o.y) })).sort((a, b) => (b.n - a.n) || (a.d - b.d));
  }
  /** Enemies touching the segment (x1,y1)-(x2,y2) of half-width `half`. */
  function inSeg(world, x1, y1, x2, y2, half) {
    const out = [];
    const L = enemiesOf(world);
    for (let i = 0; i < L.length; i++) {
      const e = L[i];
      if (!hittable(e)) continue;
      const rr = half + eR(e);
      if (segDist2(e.x, e.y, x1, y1, x2, y2) <= rr * rr) out.push(e);
    }
    return out;
  }
  /** Petrify for a regular or elite (elites half); never a boss or the heart runner. */
  function petrifySt(e, sec) {
    if (!e || e.isBoss || isHeartRunner(e) || !(sec > 0)) return null;
    return { petrify: { sec: ctlSec(e, sec) } };
  }
  function stunSt(e, sec) {
    if (!e || isHeartRunner(e) || !(sec > 0)) return null;
    return { stun: { sec: ctlSec(e, sec) } };
  }
  function mergeSt(a, b) {
    if (!a) return b || undefined;
    if (!b) return a;
    return Object.assign({}, a, b);
  }
  /** A body that runs the road left to right from behind the chariot (the Ghost Bull's shape). */
  function sweepShot(c, o) {
    const w = viewW(c.world);
    const p = proj(c, {
      kind: o.kind, x: -60, y: roadY(o.y), alt: 0, smear: false, vx: o.speed, radius: o.r, damage: o.damage, pierce: Infinity, hitCooldown: BIG,
      life: (w + 140) / o.speed, knock: o.knock > 0 ? { x: o.knock, y: 0 } : 0, status: o.status || null,
      angle: 0, phase: 'charge', width: o.r * 2, scale: o.scale || 1,
      onHit: o.onHit ? function (pp, e, w2) { shotHitCommon(pp, e, w2); o.onHit(pp, e, w2); } : shotHitCommon,
      update: (pp) => { pp.angle = 0; },
    });
    if (p) p.hs = hsrc(c);
    return p;
  }
  /* A stab that is seen (Pelian Spear, Bident): the weapon runs from the hand on the enemy's side (or the free one, at a kerb), over the road, to the reach of the hit. Only the picture is
   * made here, the hits are the caller's. Its points are real places (x, across the road, height), so core puts them on the screen in the road's own
   * perspective. stabReach() picks the point it ends at: the one that shows the longest weapon without its tip hanging over the grass. */
  const STAB = { sec: 0.24, hand: { x: 10, side: 24, alt: 42 }, shoulder: { x: 2, side: 13, alt: 58 }, butt: 0.16, altMax: 68, altMin: 12, pad: 10, a: {}, b: {} };
  function stabTip(o, ang, d, alt, off) { return [o.x + Math.cos(ang) * d, o.y + Math.sin(ang) * d + off, alt]; }
  /** The place across the road (at that x and height) nearest to y whose picture, hw to either side, still has road behind it. */
  function overRoad(world, x, y, alt, hw) {
    const cam = typeof G !== 'undefined' && G.CAM;
    if (!cam || typeof cam.project !== 'function' || typeof cam.unproject !== 'function' || alt > 118) return y;
    const lo = roadTop(world) + STAB.pad, hi = roadBottom(world) - STAB.pad, A = STAB.a, B = STAB.b;
    let w = cam.project(x, lo, alt, A); const a = cam.unproject(w.sx, w.sy, B).y;
    w = cam.project(x, hi, alt, A); const b = cam.unproject(w.sx, w.sy, B).y;
    if (!(b - a > 1)) return y;
    const u = (hi - lo) / (b - a), y0 = lo + (lo - a) * u + hw, y1 = lo + (hi - a) * u - hw;
    return y0 < y1 ? clamp(y, y0, y1) : (y0 + y1) / 2;
  }
  function stabReach(c, t, ang, len, hw, side) {
    const cam = typeof G !== 'undefined' && G.CAM, o = c.o, A = STAB.a, B = STAB.b;
    const dT = t ? Math.min(len, Math.hypot(t.x - o.x, t.y - o.y)) : Math.min(len, 90);
    const off = side * 27 * Math.max(0, 1 - Math.abs(ang) / 0.5), jz = stabJump(c);
    let best = { ang, d: len, alt: 40, off }, bs = -BIG;
    if (!cam || typeof cam.project !== 'function') return best;
    const h0 = cam.project(o.x + STAB.hand.x, o.y + side * STAB.hand.side, STAB.hand.alt + jz, A), hx = h0.sx, hy = h0.sy;
    const h1 = cam.project(o.x + STAB.hand.x, o.y + side * STAB.hand.side + 10, STAB.hand.alt + jz, B), px = Math.max(0.05, Math.abs(h1.sx - hx) / 10);
    const e = stabTip(o, ang, Math.max(dT, 50), 34, off), g = cam.project(e[0], e[1], e[2], B), ea = Math.atan2(g.sy - hy, g.sx - hx);
    // the longest picture wins (up to 100 u of it; under 58 u it hardly reads), less what the kerb pushes the point aside, less how far it points past the
    // enemy, less what of the shaft would lie behind his own back; a line straighter up the road is tried too, for an enemy between him and the kerb
    for (let f = 0; f <= 2; f++) {
      const an = ang * (1 - f / 2), of = side * 27 * Math.max(0, 1 - Math.abs(an) / 0.5);
      if (f && Math.abs(ang) < 0.12) break;
      for (let i = 0; i <= 6; i++) {
        const d = len + (dT - len) * i / 6;
        for (let alt = STAB.altMax; alt >= STAB.altMin; alt -= 8) {
          const q = stabTip(o, an, d, alt + jz * 0.3, of), y = overRoad(c.world, q[0], q[1], q[2], hw), w = cam.project(q[0], y, q[2], A);
          const l = Math.hypot(w.sx - hx, w.sy - hy) / px, back = Math.max(0, side * (hx - w.sx) / px - 4);
          const sc = Math.min(100, l) - Math.max(0, 58 - l) * 2 - Math.abs(y - q[1]) * 0.7 - Math.abs(angDiff(Math.atan2(w.sy - hy, w.sx - hx), ea)) * 70 - back * 4;
          if (sc > bs) { bs = sc; best = { ang: an, d, alt, off: of, score: sc }; }
        }
      }
    }
    return best;
  }
  function stabJump(c) { return Math.max(0, handOf(c).alt - num((AR('hand') || HAND0).alt, 46)); }
  function stabPts(p) {
    const c = p.cRef, o = c.o, q = p.stab, jz = stabJump(c), sd = q.side;
    // out of a jump the hand is up with him and the point goes down to the road
    const H = [o.x + STAB.hand.x, o.y + sd * STAB.hand.side, STAB.hand.alt + jz], T = stabTip(o, q.ang, q.d, q.alt + jz * 0.3, q.off), L = p.wpts;
    T[1] = overRoad(c.world, T[0], T[1], T[2], p.hw);
    p.x = o.x + 14; p.y = roadY(o.y); p.alt = STAB.hand.alt + jz;
    L[0] = H; L[1] = T; L[2] = [T[0], T[1] - p.hw, T[2]]; L[3] = [T[0], T[1] + p.hw, T[2]];
    const b = STAB.butt; L[4] = [H[0] - (T[0] - H[0]) * b, H[1] - (T[1] - H[1]) * b, H[2] - (T[2] - H[2]) * b];
    L[5] = [o.x + STAB.shoulder.x, o.y + sd * STAB.shoulder.side, STAB.shoulder.alt + jz];
  }
  function stabUpdate(p, dt) {
    p.age += dt; p.t01 = Math.min(1, p.age / STAB.sec); p.vx = p.vy = 0;
    stabPts(p);
  }
  /** o: {len, ang, t: the enemy it goes for (or null), hw: half the width of its light, u} */
  function stab(c, o) {
    const y = c.o.y, side = y > roadBottom(c.world) - 42 ? -1 : y < roadTop(c.world) + 42 ? 1 : o.ang < -0.05 ? -1 : 1;   // at a kerb: the hand that is over the road
    const p = carrier(c, {
      kind: c.kind, x: c.o.x + 14, y: c.o.y, alt: STAB.hand.alt, radius: o.len, len: o.len, width: o.hw * 2, angle: o.ang, life: STAB.sec, maxLife: STAB.sec, phase: 'thrust', fixedAngle: true,
      smear: false, ground: false, update: stabUpdate,
    });
    if (!p) return null;
    p.cRef = c; p.ang0 = o.ang; p.hw = o.hw; p.age = 0; p.t01 = 0; p.wpts = [];
    // the other hand, when it shows clearly more of the weapon (an enemy between him and the kerb)
    const m = stabReach(c, o.t, o.ang, o.len, o.hw, side), n = stabReach(c, o.t, o.ang, o.len, o.hw, -side);
    p.stab = n.score > m.score + 12 ? Object.assign({ side: -side }, n) : Object.assign({ side }, m);
    stabPts(p);
    return p;
  }
  /** An instant cone of hits toward the nearest enemy in reach (Bident, Sword of Ares). Returns the enemies hit or null. */
  function coneStrike(c, def) {
    const { S: Sx, o, world } = c;
    const len = num(Sx.range, num(Sx.area, def.len)) * c.am;
    // aimed: the cleave is centred on the aim (on the pick when there is one) and swings even at nothing
    const ap = aimPick(c, len + 12, 0, 0);
    const t = ap ? ap.t : c.tgt;
    if (!t && !ap) return null;
    const ca = num(Sx.critAdd, 0), dmg = num(Sx.damage, def.damage) * (def.mult || 1);
    if (c.layer === 'air') return lightBlade(c, { kind: def.light, ang: ap ? ap.ang : 0, damage: dmg, critAdd: ca, onHit: def.onHit });
    const ang = ap ? ap.ang : launch(Math.atan2(t.y - o.y, t.x - o.x));
    const half = (num(Sx.spread, def.spread) / 2) * DEG;
    const hs = hsrc(c), h = handOf(c);
    const list = inCone(world, o.x, o.y, ang, half, len);
    for (const e of list) { hitE(hs, e, dmg, { critAdd: ca > 0 ? ca : undefined }); if (def.onHit) def.onHit(e, world); }
    if (def.stab) stab(c, { len, ang, t, hw: clamp(len * Math.tan(half) * 0.36, 12, 16) });
    else fxAdd(world, def.fx, h.x, h.y, { angle: ang, spread: half * 2, r: len, life: 0.22, color: def.color, ground: true });
    csfx(c, 'fire_' + c.kind);
    return list;
  }
  /** BOSSES2 PB, B7.3: a blade at a flyer: one slash (or stab) of light flies up from it. Up to 3 flyers within splashAir. */
  function lightBlade(c, o) {
    const h = handOf(c);
    airShot(c, { kind: o.kind, x: h.x, y: h.y, ang: o.ang, speed: 900, radius: 16, damage: o.damage, critAdd: o.critAdd, pierce: 2, onHit: o.onHit ? (pp, e, w2) => o.onHit(e, w2) : null }, false);
    csfx(c, 'fire_' + c.kind);
    return [];
  }
  const L1_LEN = (c, d) => num(c.S.range, num(c.S.area, d)) * c.am + 12;

  /* --- Zeus ------------------------------------------------------------ */
  SPEC.thunderbolt_cast = {
    reach(c) { return num(c.S.range, 600); },
    fire(c) {
      const { S: Sx, P, w, world } = c, h = handOf(c);
      const range = num(Sx.range, 600);
      const sp = num(Sx.speed, 1400) * c.ps;
      const ap = aimPick(c, range, 16, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      const boltGap = aimGap(ap, 8 * DEG, n);
      const hs = hsrc(c);
      const arcN = Math.max(0, Math.round(num(Sx.arcCount, 1)));
      const arcD = num(Sx.arcDamage, 8), arcR = num(Sx.arcRange, 90) * c.am;
      const onHit = arcN > 0 ? (pp, e, w2) => {
        if (quiet(w2, pp)) return;
        // each hit arcs to arcCount more enemies within arcRange: instant hits, no new projectile (GODS §1.4)
        const skip = pp.arced || (pp.arced = new Set());
        skip.add(e);
        for (const nx of nearestN(w2, e.x, e.y, arcR, arcN, skip)) {
          skip.add(nx);
          if (hitE(hs, nx, arcD, {})) boltFx(w2, e, nx, { life: 0.16, color: '#9FE3FF' });
        }
      } : null;
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        shot(c, {
          kind: hintOf(c, 'projectile', 'bolt'), x: h.x, y: h.y, ang: base + onMark(c, t, n, boltGap, num(Sx.radius, 7)) + fanA(i, n, boltGap), speed: sp,
          radius: num(Sx.radius, 7), damage: num(Sx.damage, 20), pierce: num(Sx.pierce, 1) + c.pa, life: range / sp + 0.05,
          critAdd: num(Sx.critAdd, 0), onHit,
        });
      }
      if (c.ev) {
        // King of the Sky: every strikeEvery-th bolt also calls a sky strike on its target
        w.mem.bolts = num(w.mem.bolts, 0) + 1;
        if (w.mem.bolts % Math.max(1, Math.round(num(P.strikeEvery, 4))) === 0) {
          const r = num(P.strikeR, 70) * c.am;
          const dmg = num(Sx.damage, 20) * num(P.strikeMult, 3);
          // aimed with no pick: the sky strike falls on the aim point
          const air = c.layer === 'air', es = air && !t ? emptySky(world, c.o, ap.ang) : null, at0 = t && air ? airOf(world, t) : es;
          let lx = t ? t.x : es ? es.x : ap.x, ly = t ? t.y : es ? es.lat : ap.y, la = air ? num(at0 && at0.alt, 110) : undefined;
          enqueue(c, 0.12, (w2) => {
            if (t && alive(t)) { lx = t.x; ly = t.y; if (air) la = airOf(w2, t).alt; }
            burstAt(hs, w2, lx, ly, r, dmg, { fx: 'lightning_strike', fxLife: 0.35, alt: la });
            csfx(c, 'fire_' + c.kind, { pitch: 0.6 });
          });
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.chain_lightning = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const first = c.tgt;
      if (!first) return false;
      const jumps = Math.max(0, Math.round(num(Sx.jumps, num(Sx.bounces, 4)))) + c.pa;
      const hop = num(Sx.jumpRange, num(Sx.bounceRange, 220)) * c.am;
      const fall = clamp(num(Sx.falloff, 0.9), 0, 1);
      const stun = num(Sx.stun, 0) * c.dm;
      const hs = hsrc(c);
      const used = new Set();
      const h0 = handOf(c);
      let prev = { x: h0.x, y: h0.y, alt: h0.alt }, cur = first, dmg = num(Sx.damage, 30), k = 0;
      if (c.layer === 'air' && !c.shade && world.runner) world.runner.aimUp = 1;
      const step = (w2) => {
        if (!cur || !hittable(cur)) return;
        used.add(cur);
        const st = k === 0 && stun > 0 ? stunSt(cur, stun) : null;
        hitE(hs, cur, dmg, { status: st || undefined });
        const at = airOf(w2, cur);
        boltFx(w2, prev, cur, { life: 0.34, color: '#9FE3FF', thick: 1.8 });
        k++;
        if (k > jumps) return;
        prev = { x: at.x, y: at.lat, alt: at.alt };
        cur = nearest(w2, cur.x, cur.y, hop, used);
        dmg *= fall;
        if (cur) enqueue(c, 0.06, step);
      };
      step(world);
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Poseidon -------------------------------------------------------- */
  SPEC.trident_throw = {
    fire(c) {
      const { S: Sx, P } = c, h = handOf(c);
      const range = num(Sx.range, 340);
      const sp = num(Sx.speed, 900) * c.ps;
      const ap = aimPick(c, NR(), 12, sp);
      const t = ap ? ap.t : c.tgt;
      const ang = ap ? ap.ang : t ? aimAt(h, t, 0, sp) : 0;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const gap = aimBoomGap(ap, num(Sx.spread, 10) * DEG, n);
      const slow = num(Sx.slow, 0);
      const st = slow > 0 ? { slow: stSlow(slow, num(Sx.slowSec, 1) * c.dm) } : null;
      const r = num(Sx.radius, 10) * c.am;
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        const p = boomerang(c, {
          kind: hintOf(c, 'projectile', 'trident'), x: h.x, y: h.y, ang: ang + onMark(c, t, n, gap, r) + fanA(i, n, gap), speed: sp, range,
          radius: r, damage: num(Sx.damage, 22), tick: num(Sx.tick, 0.4), status: st, scale: r / (l1Size(c.base, 'radius') || 10),
        });
        if (!p) continue;
        p.spin = 0; p.fixedAngle = false;   // the trident points where it flies
        if (p.air) continue;   // the water trail lies on the road: road throws only (B7.3)
        if (c.ev) {
          // Lord of the Deep: a water trail (small slowing, damaging pools every 70 u of flight)
          const u0 = p.update;
          const tr = { r: 26 * c.am, dps: num(P.trailDps, 6), life: num(P.trailSec, 1.5) * c.dm, slow: num(P.trailSlow, 0.3) };
          p.trD = 0;
          p.update = function (pp, dt, w2) {
            u0(pp, dt, w2);
            pp.angle = Math.atan2(pp.vy, pp.vx);
            pp.trD += Math.hypot(pp.vx, pp.vy) * dt;
            if (pp.trD >= 70 && pp.life > 0 && !quiet(w2, pp)) {
              pp.trD = 0;
              withLay(pp.layer, null, pp.own, () => zone(c, { kind: pp.kind + '_trail', x: pp.x, y: pp.y, r: tr.r, dps: tr.dps, tick: 0.5, life: tr.life, slow: tr.slow, type: undefined }));   // BOSSES2 PB: this update is set after the throw, so it names the throw's layer itself
            }
          };
        } else {
          const u0 = p.update;
          p.update = function (pp, dt, w2) { u0(pp, dt, w2); pp.angle = Math.atan2(pp.vy, pp.vx); };
        }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.tidal_wave = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const order = laneOrder(world, o);
      if (!order.length || order[0].n === 0) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const wid = num(Sx.width, 140) * c.am;
      const sp = num(Sx.speed, 700) * c.ps;
      const st = { slow: stSlow(num(Sx.slow, 0.3), num(Sx.slowSec, 1.5) * c.dm) };
      for (let i = 0; i < n; i++) {
        const y = i < order.length ? order[i].y : clamp(o.y + (i % 2 ? 35 : -35), roadTop(world) + 20, roadBottom(world) - 20);
        sweepShot(c, {
          kind: hintOf(c, 'effect', 'wave_sweep'), y, speed: sp, r: wid / 2, damage: num(Sx.damage, 34),
          knock: num(Sx.knock, 160) * c.km, status: st, scale: wid / (l1Size(c.base, 'width') || 140),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Hades ----------------------------------------------------------- */
  SPEC.bident_strike = {
    reach(c) { return L1_LEN(c, 150); },
    fire(c) {
      const { S: Sx, P } = c;
      let onHit = null;
      if (c.ev) {
        // Twin-Forked Doom: every enemy it kills rises as a shade that bites the nearest enemy once
        const hs = hsrc(c);
        const bite = num(Sx.damage, 24) * num(P.shadeBite, 1);
        let rose = 0;
        onHit = (e, world) => {
          const up = LAY.layer === 'air' ? airOf(world, e).alt : undefined;
          watchKill(world, e, 0.15, (ee, w2) => {
            if (rose >= 6 || ee.escaped || ee.pig) return;
            rose++;
            const x = ee.x, y = ee.y;
            fxAdd(w2, 'shade_rise', x, y, { r: 18, life: 0.4, h: up });
            defer(w2, 0.25, (w3) => {
              const t = nearest(w3, x, y, 180);
              if (t && hitE(hs, t, bite, {})) fxOn(w3, 'bite', t, 8, { r: 14, life: 0.2, color: '#9AA7B8' });
            });
          });
        };
      }
      return !!coneStrike(c, { len: 150, spread: 40, damage: 24, stab: true, color: '#FF8A3D', light: 'light_stab', onHit });
    },
  };

  SPEC.soul_reap = {
    reach() { return 600; },
    fire(c) {
      const { S: Sx } = c, h = handOf(c);
      const n = Math.max(1, num(Sx.count, 3) + c.ca);
      const targets = volley(c, reachOf(c, c.layer), n);
      if (!targets.length) return false;
      const sp = num(Sx.speed, 520) * c.ps;
      const heal = c.shade || c.borrowed ? 0 : num(Sx.healPerKill, 0);
      const gap = fanGap(c, 30);
      const onHit = heal > 0 ? (pp, e, w2) => { if (isDead(e) && !e.escaped) healRunner(w2, heal, 'soul_reap'); } : null;
      for (let i = 0; i < n; i++) {
        const t = targets[i % targets.length];
        shot(c, {
          kind: hintOf(c, 'projectile', 'soul'), skyT: t, x: h.x, y: h.y, ang: aimAt(h, t, 0, sp) + fanA(i, n, gap), speed: sp,
          radius: num(Sx.radius, 7), damage: num(Sx.damage, 18), pierce: num(Sx.pierce, 0) + c.pa, life: 2.4,
          turn: num(Sx.homing, 6), target: t, hitCooldown: 0.5, onHit,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Athena ---------------------------------------------------------- */
  function owlSplit(pp, e, w2) {
    if (pp.didSplit || !pp.cRef || quiet(w2, pp)) return;
    pp.didSplit = true;
    const c = pp.cRef;
    const a = Math.atan2(pp.vy, pp.vx);
    const k = Math.max(1, pp.splitN);
    const sp = Math.hypot(pp.vx, pp.vy) || 900;
    if (pp.air) {
      // in the sky each splinter goes on to another flyer, or straight on up the road at that height
      const at = airOf(w2, e), L = nearestN(w2, e.x, e.y, 260, k, new Set([e])).filter((q) => layerOf(q) === 'air' && q.x > e.x - 60);
      for (let j = 0; j < k; j++) {
        const q = L.length ? L[j % L.length] : null, aa = fanA(j, k, 20 * DEG);
        airShot(c, { kind: pp.kind + '_split', ang: 0, speed: 900, radius: pp.radius, damage: pp.damage, pierce: 0, how: 'rise', skyT: q, from: { x: at.x + 6, lat: at.lat, alt: at.alt },
          sky: { x: at.x + 160 * Math.cos(aa), lat: roadY(at.lat + 160 * Math.sin(aa)), alt: at.alt } }, false);
      }
      return;
    }
    for (let j = 0; j < k; j++) {
      const aa = a + fanA(j, k, 20 * DEG);
      const off = eR(e) + 10;
      shot(c, {
        kind: pp.kind + '_split', x: e.x + Math.cos(aa) * off, y: e.y + Math.sin(aa) * off, alt0: 22, ang: aa, speed: sp,
        radius: pp.radius, damage: pp.damage, pierce: 0, life: 0.35,
      });
    }
  }
  SPEC.owl_spear = {
    reach(c) { return num(c.S.range, 420) + 40; },
    fire(c) {
      const { S: Sx, P, w } = c, h = handOf(c);
      const range = num(Sx.range, 420);
      const sp = num(Sx.speed, 1100) * c.ps;
      const ap = aimPick(c, range + 40, 14, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      let split = false;
      if (c.ev) {
        w.mem.spears = num(w.mem.spears, 0) + 1;
        split = w.mem.spears % Math.max(1, Math.round(num(P.splitEvery, 5))) === 0;
      }
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        const p = shot(c, {
          kind: hintOf(c, 'projectile', 'owl_spear'), x: h.x, y: h.y, ang: base + onMark(c, t, n, aimGap(ap, num(Sx.spread, 8) * DEG, n), num(Sx.radius, 6)) + fanA(i, n, aimGap(ap, num(Sx.spread, 8) * DEG, n)), speed: sp,
          radius: num(Sx.radius, 6), damage: num(Sx.damage, 16), pierce: num(Sx.pierce, 2) + c.pa, life: range / sp + 0.05,
          onHit: split ? owlSplit : null,
        });
        if (p && split) { p.splitN = Math.max(1, Math.round(num(P.splitCount, 3))); p.cRef = c; p.scale = 1.25; }
      }
      csfx(c, 'fire_' + c.kind, split ? { pitch: 1.3 } : undefined);
      return true;
    },
  };

  SPEC.aegis_bash = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const r = num(Sx.area, 120) * c.am;
      if (!nearest(world, o.x, o.y, r + 60)) return false;
      const sec = num(Sx.petrify, 0.8) * c.dm;
      const hs = hsrc(c);
      pulse(c, {
        r, speed: num(Sx.speed, 600), damage: num(Sx.damage, 28), knock: num(Sx.knock, 220) * c.km,
        scale: r / (l1Size(c.base, 'area') || 120),
        // regular enemies only turn to stone (elites, bosses and the heart runner do not)
        onEach: (e, p, w2) => { if (isRegular(e) && !isHeartRunner(e)) applyStatus(hs.W || w2, e, petrifySt(e, sec), hs.id); },
      });
      fxAdd(world, hintOf(c, 'effect', 'aegis'), o.x, o.y - 20, { r: 26, life: 0.3, color: '#C9A24A' });
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Ares ------------------------------------------------------------ */
  SPEC.ares_sword = {
    reach(c) { return L1_LEN(c, 130); },
    fire(c) {
      const { P, w, world } = c;
      let mult = 1, onHit = null;
      if (c.ev) {
        // Sword of War: kills within stackSec of each other stack +stackPct damage (max stackMax)
        const m = w.mem;
        if (nowT(world) - num(m.lastKill, -BIG) > num(P.stackSec, 2)) m.stacks = 0;
        mult = 1 + num(P.stackPct, 0.05) * clamp(num(m.stacks, 0), 0, num(P.stackMax, 6));
      }
      if (c.ev) {
        const m = w.mem;
        onHit = (e, w1) => watchKill(w1, e, 0.15, (ee, w2) => {
          if (ee.escaped) return;
          const t = nowT(w2);
          m.stacks = t - num(m.lastKill, -BIG) <= num(P.stackSec, 2) ? Math.min(num(P.stackMax, 6), num(m.stacks, 0) + 1) : 1;
          m.lastKill = t;
        });
      }
      return !!coneStrike(c, { len: 130, spread: 100, damage: 22, fx: 'cleave', color: '#FFB08A', light: 'light_slash', mult, onHit });
    },
  };

  function houndUpdate(a, dt, world) {
    a.age += dt;
    a.animT += dt;
    if (a.life <= dt * 1.5) { fxAdd(world, 'smoke', a.x, a.y, { r: 16, life: 0.35 }); a.life = 0; return; }
    let t = a.target;
    if (!hittable(t) || (a.rt = num(a.rt, 0) - dt) <= 0) { t = a.target = allyTarget(world, a, 720); a.rt = 0.3; }
    const top = roadTop(world) + 6, bot = roadBottom(world) - 4;
    if (!t) {
      const h = a.home || runnerOf(world);
      const dx = h.x + 60 - a.x, dy = h.y + (a.slotY || 0) - a.y, d = Math.hypot(dx, dy);
      if (d > 8) { const st = Math.min(d, a.spd * 0.6 * dt); a.x += (dx / d) * st; a.y += (dy / d) * st; a.facing = 1; }
      return;
    }
    const dx = t.x - a.x, dy = t.y - a.y, d = Math.hypot(dx, dy) || 1;
    const reach = eR(t) + a.radius + 4;
    if (d > reach) {
      const st = Math.min(d - reach, a.spd * dt);
      a.x += (dx / d) * st; a.y += (dy / d) * st;
      if (a.anim !== 'attack' || a.animT > 0.25) a.anim = 'run';
    }
    a.facing = 1;   // BOSSES2 PB, rule 12: seen from behind, never turning round
    a.cdT -= dt;
    if (d <= reach + 2 && a.cdT <= 0 && !quiet(world, a)) {
      a.cdT = a.strikeCd;
      a.anim = 'attack'; a.animT = 0;
      // a hound's first bite stuns (not bosses; elites half; never the heart runner)
      const st = !a.bit && !t.isBoss ? stunSt(t, a.stun) : null;
      a.bit = true;
      hitE(a.hs, t, a.dmg, { status: st || undefined });
      fxAdd(world, 'bite', t.x, t.y - 8, { r: 14, life: 0.2, color: '#C23B3B' });
    }
    a.y = clamp(a.y, top, bot);
    a.x = clamp(a.x, -20, viewW(world) + 20);
  }
  SPEC.phobos_deimos = {
    fire(c) {
      const { S: Sx, o, w, world } = c;
      if (!nearest(world, o.x, o.y, NR() + 80)) return false;
      const m = w.mem;
      m.hounds = (Array.isArray(m.hounds) ? m.hounds : []).filter(a => a && a.life > 0 && (nowT(world) - num(a.seenT, -BIG) <= 0.2 || a.age === 0));
      let n = Math.max(1, num(Sx.count, 2) + c.ca);
      if (c.shade) n = Math.max(0, shadeSummonMax() - m.hounds.length);
      const life = num(Sx.duration, 4) * c.dm;
      for (let i = 0; i < n; i++) {
        const a = addAllyObj(world, {
          kind: hintOf(c, 'ally', 'hound'), x: o.x + 10, y: clamp(o.y + (i % 2 ? 30 : -30), roadTop(world) + 8, roadBottom(world) - 6),
          life, hp: Infinity, maxHp: Infinity, radius: num(Sx.radius, 12), untargetable: true, team: 'ally', evolved: c.ev, level: c.level,
          handlesContact: true, facing: 1, anim: 'run', animT: 0, draw: 'hound', name: i % 2 ? 'Deimos' : 'Phobos', update: houndUpdate,
        });
        if (!a) continue;
        a.dmg = num(Sx.damage, 26); a.strikeCd = Math.max(0.2, num(Sx.strikeCd, 4) * c.cm); a.spd = num(Sx.speed, 320);
        a.stun = num(Sx.stun, 1) * c.dm; a.bit = false; a.cdT = 0; a.age = 0; a.slotY = i % 2 ? 30 : -30;
        a.hs = hsrc(c, { tempo: false, ally: true }); a.home = w.origin || null;
        m.hounds.push(a);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Apollo ---------------------------------------------------------- */
  SPEC.sun_arrows = {
    fire(c) {
      const { S: Sx, P, w } = c, h = handOf(c);
      const sp = num(Sx.speed, 1300) * c.ps;
      const ap = aimPick(c, NR(), 14, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      const burnSec = num(Sx.burnSec, 2) * c.dm;
      const st = { burn: { dps: num(Sx.burnDps, 4), sec: burnSec } };
      let onHit = null;
      if (c.ev) {
        // Sunlord's Volley: an enemy his arrows set burning takes +burnBonus from his next arrows while it burns
        const m = w.mem;
        if (!(m.burnT instanceof WeakMap)) m.burnT = new WeakMap();
        const bonus = num(P.burnBonus, 0.25);
        onHit = (pp, e, w2) => {
          const t0 = m.burnT.get(e);
          if (t0 !== undefined && nowT(w2) - t0 <= burnSec) topUp(pp, e, w2, bonus, false);
          m.burnT.set(e, nowT(w2));
        };
      }
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        shot(c, {
          kind: hintOf(c, 'projectile', 'sun_arrow'), x: h.x, y: h.y, ang: base + onMark(c, t, n, aimGap(ap, num(Sx.spread, 8) * DEG, n), num(Sx.radius, 5)) + fanA(i, n, aimGap(ap, num(Sx.spread, 8) * DEG, n)), speed: sp,
          radius: num(Sx.radius, 5), damage: num(Sx.damage, 12), pierce: num(Sx.pierce, 1) + c.pa, life: 0.62, status: st, onHit,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  function plagueZoneUpdate(p, dt, world) {
    p.age += dt;
    p.t01 = Math.min(1, p.age / p.dur);
    if (p.age >= p.dur) { p.life = 0; return; }
    if (quiet(world, p)) return;
    p.tk += dt;
    if (p.tk < 0.25) return;
    p.tk = 0;
    // the cloud poisons each enemy that wanders in once (its landing already poisoned the ones under it)
    for (const e of inCircle(world, p.x, p.y, p.r)) {
      if (p.seen.has(e)) continue;
      p.seen.add(e);
      applyStatus(p.hs.W || world, e, p.pst, p.hs.id);
      trackPoison(p.hs.W || world, e, num(p.pst.poison.sec, 3));
    }
  }
  SPEC.plague_volley = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const cells = densestCells(world, o.x, o.y, 520, n);
      if (!cells.length || !cells[0].n) return false;
      const r = num(Sx.area, 80) * c.am;
      const pst = { poison: { dps: num(Sx.poisonDps, 10), sec: num(Sx.poisonSec, 3) * c.dm } };
      const dur = num(Sx.duration, 3) * c.dm;
      const hs = hsrc(c);
      for (let i = 0; i < n; i++) {
        const cell = cells[i % cells.length];
        const ty = roadY(cell.y), tx = lobX(c, cell.x + (i >= cells.length ? (rnd(world) - 0.5) * 80 : 0), ty);
        lob(c, {
          tx, ty, flight: num(Sx.flight, 0.6), kind: c.base + '_lob', spin: 6,
          onLand: (p, w2) => {
            const seen = new Set();
            burstAt(hs, w2, tx, ty, r, num(Sx.damage, 10), { status: pst, fx: 'venom_cloud', fxLife: 0.4, color: '#B6E36B', onEach: (e) => seen.add(e) });
            const z = carrier(c, { kind: c.base, x: tx, y: ty, radius: r, r, life: dur, maxLife: dur, phase: 'zone', update: plagueZoneUpdate });
            if (z) { z.age = 0; z.dur = dur; z.seen = seen; z.pst = pst; z.hs = hs; z.tk = 0; z.scale = r / (l1Size(c.base, 'area') || 80); }
            csfx(c, 'fire_' + c.kind, { pitch: 0.8 });
          },
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Achilles -------------------------------------------------------- */
  SPEC.pelian_spear = {
    reach(c) { return num(c.S.length, 200) * c.am + 20; },
    fire(c) {
      const { S: Sx, P, o, world } = c;
      const len = num(Sx.length, 200) * c.am;
      const wid = num(Sx.width, 40) * c.am;
      // aimed: the thrust goes along the aim (at the pick when there is one), even at nothing
      const ap = aimPick(c, len + 20, 0, 0);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const hs = hsrc(c);
      const ca = num(Sx.critAdd, 0);
      const dmg = num(Sx.damage, 26);
      if (c.layer === 'air') {
        // a stab of light; Wrath of Peleus's ring bursts round the flyer it hits
        let rung = false;
        lightBlade(c, { kind: 'light_stab', ang: ap ? ap.ang : 0, damage: dmg, critAdd: ca, onHit: c.ev ? (e, w2) => {
          if (rung) return;
          rung = true;
          burstAt(hs, w2, e.x, e.y, num(P.ringR, 80) * c.am, dmg * num(P.ringMult, 0.6), { fx: 'shockwave', fxLife: 0.3, knock: 60 * c.km, alt: airOf(w2, e).alt });
        } : null });
        return true;
      }
      const ang = ap ? ap.ang : launch(Math.atan2(t.y - o.y, t.x - o.x));
      const x2 = o.x + Math.cos(ang) * len, y2 = o.y + Math.sin(ang) * len;
      for (const e of inSeg(world, o.x, o.y, x2, y2, wid / 2)) hitE(hs, e, dmg, { critAdd: ca > 0 ? ca : undefined });
      stab(c, { len, ang, t, hw: clamp(wid * 0.36, 10, 16) });
      if (c.ev) {
        // Wrath of Peleus: the thrust ends in a shock ring
        // (drawn a little nearer the middle than it hits when that end is at the kerb, so the ring is seen on the road)
        const rr = num(P.ringR, 80) * c.am, in2 = Math.min(rr * 0.8, 85);
        burstAt(hs, world, x2, y2, rr, dmg * num(P.ringMult, 0.6), { fx: 'shockwave', fxLife: 0.3, knock: 60 * c.km, fxY: clamp(y2, roadTop(world) + in2, roadBottom(world) - in2) });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.myrmidons = {
    fire(c) {
      const { S: Sx, o, w, world } = c;
      if (!nearest(world, o.x, o.y, NR() + 80)) return false;
      const m = w.mem;
      const live = teethAlive(m, world).length;
      let max = Math.max(1, num(Sx.maxAlive, 3) + c.ca);
      if (c.shade) max = shadeSummonMax();
      const want = Math.min(Math.max(1, num(Sx.count, 3) + c.ca), max - live);
      if (want <= 0) return true;
      const cc = Object.assign({}, c, { kind: hintOf(c, 'ally', 'myrmidon'), ev: false, P: {}, hs: null });
      const life = num(Sx.duration, 5) * c.dm;
      const top = roadTop(world) + 10, bot = roadBottom(world) - 6;
      for (let i = 0; i < want; i++) {
        const x = clamp(o.x + 50 + i * 14, 20, viewW(world) - 20);
        const y = clamp(o.y + fanA(i, want, 40), top, bot);
        const a = spawnWarrior(cc, x, y, { life, rise: 0.25 });
        if (!a) continue;
        a.draw = 'myrmidon';
        a.slotY = fanA(i, want, 40);
        m.warriors.push(a);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
    reset(c) { teethAlive(c.w.mem, c.world); },
  };

  /* --- Hermes ---------------------------------------------------------- */
  function cadRicochet(pp, e, w2) {
    pp.hitSet.add(e);
    if (!(pp.ricLeft > 0)) return;
    let nx = null, bd = 260 * 260;
    for (const q of enemiesOf(w2)) {
      if (pp.hitSet.has(q) || !aimable(q) || !(q.isBoss || (pp.air ? q.x > e.x - 10 : stillAhead(pp, q)))) continue;
      const d2 = (q.x - e.x) * (q.x - e.x) + (q.y - e.y) * (q.y - e.y);
      if (d2 <= bd) { bd = d2; nx = q; }
    }
    if (!nx) return;
    pp.ricLeft--;
    if (pp.air) { pp.hopTo = nx; return; }
    pp.target = nx;
    const mxA = AR('steerDeg') * DEG, a = clamp(Math.atan2(nx.y - pp.y, nx.x - pp.x), -mxA, mxA);
    const sp = Math.hypot(pp.vx, pp.vy) || pp.spd;
    pp.vx = Math.cos(a) * sp; pp.vy = Math.sin(a) * sp; pp.angle = a;
    pp.life = Math.max(pp.life, 0.8);
  }
  SPEC.caduceus_bolt = {
    reach() { return 600; },
    fire(c) {
      const { S: Sx, P } = c, h = handOf(c);
      const sp = num(Sx.speed, 700) * c.ps * (c.ev ? num(P.speedMult, 1.5) : 1);
      const ap = aimPick(c, 600, 18, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 2) + c.ca);
      const ric = c.ev ? Math.max(0, Math.round(num(P.ricochet, 1))) : 0;
      const gap = aimGap(ap, fanGap(c, 20), n);
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        const p = shot(c, {
          kind: hintOf(c, 'projectile', 'caduceus'), x: h.x, y: h.y, ang: base + onMark(c, t, n, gap, num(Sx.radius, 6)) + fanA(i, n, gap), speed: sp,
          radius: num(Sx.radius, 6), damage: num(Sx.damage, 7), pierce: num(Sx.pierce, 0) + c.pa + (c.layer === 'air' ? 0 : ric), life: 1.6,
          turn: ap && !t ? 0 : num(Sx.homing, 8), target: t, hitCooldown: 0.5, onHit: ric > 0 ? cadRicochet : null,
          retarget: ap ? aimRetarget : undefined, again: ric > 0 ? 1 : 0,   // no second enemy to bounce to: it bursts in the one it hit
        });
        if (p) { p.ricLeft = ric; p.hitSet = new Set(); }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.stolen_cattle = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const order = laneOrder(world, o);
      if (!order.length || order[0].n === 0) return false;
      const n = Math.max(1, num(Sx.count, 4) + c.ca);
      const r = (num(Sx.width, 60) / 2) * c.am;
      const sp = num(Sx.speed, 760) * c.ps;
      const kn = num(Sx.knock, 0) * c.km;
      const gap = num(Sx.gap, 0.15);
      const top = roadTop(world) + r * 0.6, bot = roadBottom(world) - r * 0.6;
      for (let i = 0; i < n; i++) {
        // staggered: the busiest lane first, then the others; a second round runs between the lanes
        const lap = Math.floor(i / order.length);
        const y = clamp(order[i % order.length].y + (lap ? (lap % 2 ? 1 : -1) * 22 : 0), top, bot);
        const go = () => sweepShot(c, { kind: hintOf(c, 'effect', 'cattle'), y, speed: sp, r, damage: num(Sx.damage, 20), knock: kn });
        if (i === 0) go(); else enqueue(c, gap * i, go);
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Artemis --------------------------------------------------------- */
  function moonArrows(pp, e, w2) {
    // Moonlit Hunt: a marked enemy is also hit by markArrows homing arrows from the sky (at most 6 per volley)
    if (!pp.cRef || pp.moon || pp.air || !hasStatus(e, 'mark') || quiet(w2, pp)) return;   // the deer's mark is a road thing (B7.3)
    const v = pp.volley;
    if (!v || v.n >= 6) return;
    const c = pp.cRef;
    for (let j = 0; j < pp.markArrows && v.n < 6; j++) {
      v.n++;
      skyFall(c, e, { kind: pp.kind + '_moon', back: 50 - j * 30, speed: 1000, radius: pp.radius, damage: pp.damage, pierce: 0, extra: { moon: true } });
    }
  }
  SPEC.silver_arrows = {
    fire(c) {
      const { S: Sx, P } = c, h = handOf(c);
      const sp = num(Sx.speed, 1300) * c.ps;
      const ap = aimPick(c, NR(), 14, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 3) + c.ca);
      const gap = aimGap(ap, fanGap(c, 14), n);
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      const volley = { n: 0 };
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        const p = shot(c, {
          kind: hintOf(c, 'projectile', 'silver_arrow'), x: h.x, y: h.y, ang: base + onMark(c, t, n, gap, num(Sx.radius, 5)) + fanA(i, n, gap), speed: sp,
          radius: num(Sx.radius, 5), damage: num(Sx.damage, 7), pierce: num(Sx.pierce, 1) + c.pa, life: 0.62,
          onHit: c.ev ? moonArrows : null,
        });
        if (p && c.ev) { p.cRef = c; p.volley = volley; p.markArrows = Math.max(1, Math.round(num(P.markArrows, 2))); }
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.hind_of_ceryneia = {
    fire(c) {
      const { S: Sx, o, world } = c;
      const order = laneOrder(world, o);
      if (!order.length || order[0].n === 0) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const wid = num(Sx.width, 70) * c.am;
      const st = addVuln({}, num(Sx.markBonus, 0.2), num(Sx.markSec, 3) * c.dm, 'mark');
      for (let i = 0; i < n; i++) {
        const y = i < order.length ? order[i].y : clamp(o.y + (i % 2 ? 35 : -35), roadTop(world) + 20, roadBottom(world) - 20);
        sweepShot(c, {
          kind: hintOf(c, 'effect', 'hind'), y, speed: num(Sx.speed, 820) * c.ps, r: wid / 2, damage: num(Sx.damage, 30), status: st,
          scale: wid / (l1Size(c.base, 'width') || 70),
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  /* --- Perseus --------------------------------------------------------- */
  SPEC.harpe_slash = {
    fire(c) {
      const { S: Sx, P } = c, h0 = handOf(c);
      const range = num(Sx.range, 220);
      const sp = num(Sx.speed, 800) * c.ps;
      const ap = aimPick(c, NR(), 10, sp);
      const t = ap ? ap.t : c.tgt;
      const ang = ap ? ap.ang : t ? aimAt(h0, t, 0, sp) : 0;
      const n = Math.max(1, num(Sx.count, 1) + c.ca);
      const gap = aimBoomGap(ap, num(Sx.spread, 15) * DEG, n);
      const r = num(Sx.radius, 16) * c.am;
      const ca = num(Sx.critAdd, 0);
      const twice = !!(c.ev && P.doubleReturn);
      const throwOne = (x, y, a, second) => {
        if (second && LAY.layer === 'air' && !skyTarget(c)) return null;   // nobody left up there for the second trip
        const p = boomerang(c, {
          kind: hintOf(c, 'projectile', 'harpe'), x, y, ang: a, speed: sp, range, radius: r, damage: num(Sx.damage, 14),
          tick: num(Sx.tick, 0.3), spin: 16, scale: r / (l1Size(c.base, 'radius') || 16),
          // Sickle of Kronos: once back, the harpe flies the same line again (every enemy it hit is cut twice more)
          onReturn: twice && !second ? (pp, w2, h) => throwOne(h.x, h.y, a, true) : null,
        });
        if (p) p.wCritAdd = ca;
        return p;
      };
      for (let k = 0; k < n; k++) throwOne(h0.x, h0.y, ang + onMark(c, t, n, gap, r) + fanA(aimOrder(ap, k, n), n, gap), false);
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  const MIRROR = { r: 45, alt: 56 };
  function mirrorAt(q, x, y, jump) { q[0][0] = q[1][0] = x + 16; q[0][1] = y; q[1][1] = y + MIRROR.r; q[0][2] = q[1][2] = MIRROR.alt + jump; }
  SPEC.mirror_shield = {
    fire(c) {
      const { S: Sx, o, w, world } = c;
      // held until there is something to turn back or to hit
      if (!c.tgt && !shotsNear(world, o.x, o.y, 420).length) return false;
      const sec = num(Sx.duration, 2) * c.dm;
      // core turns enemy shots that touch the runner back while reflectT > 0 (GODS §8 G6); a Shade only flashes
      const r0 = world.runner;
      if (r0 && !c.shade && !c.borrowed) {
        r0.reflectT = Math.max(num(r0.reflectT, 0), sec);
        r0.reflectMult = num(Sx.reflectMult, 1.5);
        w.mem.reflSeen = r0.reflectT;
      }
      // the big polished shield in front of him: its middle and its rim are real places, moved with him in update() (a Shade's stays where it was cast)
      const mp = [[0, 0, 0], [0, 0, 0]];
      mirrorAt(mp, o.x, o.y, 0);
      if (!c.shade) w.mem.mirPts = mp;
      fxAdd(world, 'mirror_shield', o.x + 16, o.y, { r: MIRROR.r, life: sec, fx: 16, follow: c.shade ? undefined : runnerOf(world), color: '#DDE6EE', wpts: mp });
      const r = num(Sx.area, 110) * c.am;
      const hs = hsrc(c);
      // the closing flash is on the road only; the shots it turns back go to whoever shot them (core.js reflectShot)
      withLay('ground', null, c.o, () => enqueue(c, sec, (w2) => {
        const h = w.origin || runnerOf(w2);
        burstAt(hs, w2, h.x, h.y, r, num(Sx.damage, 20), { fx: 'shockwave', fxLife: 0.35, knock: 80 * c.km, color: '#DDE6EE' });
        csfx(c, 'fire_' + c.kind, { pitch: 1.3 });
      }));
      csfx(c, 'fire_' + c.kind);
      return true;
    },
    update(c, dt) {
      // core counts reflectT down; when nothing else does (a stub world), it runs down here, never twice
      const r0 = c.world.runner;
      const m = c.w.mem;
      if (!r0 || c.shade) return;
      if (m.mirPts) mirrorAt(m.mirPts, r0.x, r0.y, stabJump(c));
      if (r0.reflectT > 0 && r0.reflectT === m.reflSeen) r0.reflectT = Math.max(0, r0.reflectT - dt);
      m.reflSeen = r0.reflectT;
    },
  };

  /* --- Medusa ---------------------------------------------------------- */
  SPEC.serpent_spit = {
    fire(c) {
      const { S: Sx, P, w } = c, h = handOf(c);
      const sp = num(Sx.speed, 900) * c.ps;
      const ap = aimPick(c, NR(), 18, sp);
      const t = ap ? ap.t : c.tgt;
      if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 3) + c.ca);
      const gap = aimGap(ap, fanGap(c, 18), n);
      const base = ap ? ap.ang : aimAt(h, t, 0, sp);
      const psec = num(Sx.poisonSec, 3) * c.dm;
      const st = { poison: { dps: num(Sx.poisonDps, 2), sec: psec } };
      let onHit = null;
      if (c.ev) {
        // Gorgon's Venom: a poisoned enemy that dies bursts into a small poison cloud (at most 8 at once, never stacked)
        const m = w.mem;
        const cr = num(P.cloudR, 40) * c.am;
        onHit = (pp, e, w2) => {
          const up = LAY.layer === 'air' ? airOf(w2, e).alt : undefined;   // the cloud stays in the layer it was beaten in
          const go = (ee, w3) => {
            if (ee.escaped || ee.pig || ee.dead === 'pig') return;
            m.clouds = (Array.isArray(m.clouds) ? m.clouds : []).filter(q => liveRef(q, w3));
            if (m.clouds.length >= 8 || m.clouds.some(q => Math.hypot(q.x - ee.x, q.y - ee.y) < cr * 0.8)) return;
            const q = zone(c, { kind: pp.kind + '_cloud', x: ee.x, y: ee.y, alt: up, r: cr, dps: num(P.cloudDps, 6), tick: 0.25, life: num(P.cloudSec, 1) * c.dm, type: 'poison' });
            if (q) m.clouds.push(q);
          };
          if (isDead(e)) go(e, w2); else watchKill(w2, e, psec, go);
        };
      }
      for (let k = 0; k < n; k++) {
        const i = aimOrder(ap, k, n);
        shot(c, {
          kind: hintOf(c, 'projectile', 'spit'), x: h.x, y: h.y, ang: base + onMark(c, t, n, gap, num(Sx.radius, 5)) + fanA(i, n, gap), speed: sp,
          radius: num(Sx.radius, 5), damage: num(Sx.damage, 5), pierce: num(Sx.pierce, 0) + c.pa, life: 0.7, status: st, onHit,
        });
      }
      csfx(c, 'fire_' + c.kind);
      return true;
    },
  };

  SPEC.stone_gaze = {
    reach(c) { return L1_LEN(c, 300); },
    fire(c) {
      const { S: Sx, o, world } = c;
      // BOSSES2 PB: at flyers the same cone is lifted to them (B7.3), and reaches as far as the sky pick does
      const air = c.layer === 'air', len = Math.max(num(Sx.range, num(Sx.area, 300)) * c.am, air ? AR('skyReach') : 0);
      const t = c.tgt;
      if (!t) return false;
      const ang = launch(Math.atan2(t.y - o.y, t.x - o.x));
      const half = (num(Sx.spread, 60) / 2) * DEG;
      const hs = hsrc(c);
      const dmg = num(Sx.damage, 18);
      const pet = num(Sx.petrify, 1.2) * c.dm;
      const eSlow = stSlow(num(Sx.eliteSlow, 0.5), num(Sx.eliteSlowSec, 1.2) * c.dm);
      for (const e of inCone(world, o.x, o.y, ang, half, len)) {
        // regulars turn to stone; elites are slowed; bosses (and the heart runner) only take the damage
        let st;
        if (e.isBoss || isHeartRunner(e)) st = undefined;
        else if (isElite(e)) st = { slow: eSlow };
        else st = petrifySt(e, pet) || undefined;
        hitE(hs, e, dmg, { status: st });
      }
      const jz = !c.shade && typeof world.jumpZ === 'function' ? num(world.jumpZ(), 0) : 0;
      if (air) {
        const q = airOf(world, t), eye = [o.x + 10, roadY(o.y), 74 + jz], w = [eye];
        for (let i = 0; i <= 8; i++) { const a = ang + (i / 8 - 0.5) * 2 * half; w.push([o.x + Math.cos(a) * len, clamp(o.y + Math.sin(a) * len, 240, 570), q.alt]); }
        fxAdd(world, hintOf(c, 'effect', 'gaze_cone'), eye[0], eye[1], { h: eye[2], wpts: w, angle: ang, spread: half * 2, r: len, life: 0.45, color: '#F2E25A' });
        if (!c.shade && world.runner) world.runner.aimUp = 1;
      } else fxAdd(world, hintOf(c, 'effect', 'gaze_cone'), o.x + 10, roadY(o.y), { angle: ang, spread: half * 2, r: len, life: 0.45, color: '#F2E25A', ground: true });
      csfx(c, 'fire_' + c.kind);
      return true;
    },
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
          const ok = withLay('both', null, runnerOf(world), () => spec.use(a, world));   // BOSSES2 PB: every ultimate reaches road and sky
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
          if (spec.update) withLay('both', null, runnerOf(world), () => spec.update(a, dt, world));
          traitTick(world, dt);
        });
      },
      autoWanted(a, world) {
        return guard(id + '.autoWanted', () => {
          if (!world) return false;
          if (a && a.active && spec.noAutoWhileActive) return false;
          return !!withLay('both', null, null, () => spec.auto(a || {}, world));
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
      const p = carrier(c, { kind: 'nemean_roar', x: h.x, y: h.y, radius: 1, r: 0, life: 1, phase: 'ring', ground: true, fixedAngle: true, update: roarUpdate });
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
            boltFx(world, e, n2, { life: 0.25, color: '#7CFF6B' });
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
        mem: a.mem, kind: 'helios_serpents', r: abNum('helios_serpents', 'radius'), ry: 80, omega: abNum('helios_serpents', 'omega') || 2.5,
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
  /** BOSSES2 PB, rule 10: the four corners on the road (kept to the road's band), then the same four at the top of the low walls. */
  function gateWalls(p, h) {
    const q = p.size / 2, x0 = h.x - q, x1 = h.x + q, y0 = Math.max(ROAD_Y0 - 4, h.y - q), y1 = Math.min(ROAD_Y1 + 4, h.y + q), w = [];
    if (p.near) { w.push([x0, y0, 0], [x0, y1, 0], [x0, y0, 30], [x0, y1, 30]); p.x = x0; }
    else { w.push([x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [x0, y0, 30], [x1, y0, 30], [x1, y1, 30], [x0, y1, 30]); p.x = x1; }
    p.alt = 0; p.wpts = w;
  }
  function gateNear(p, dt, world) {
    const h = runnerOf(world), m = p.main;
    p.y = roadY(h.y); gateWalls(p, h);
    if (!m || m.dead || !(m.life > 0)) p.life = 0; else { p.life = m.life; p.age = m.age; p.t01 = m.t01; }
  }
  function gateUpdate(p, dt, world) {
    p.age += dt;
    const h = runnerOf(world);
    p.x = h.x; p.y = roadY(h.y);
    gateWalls(p, h);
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
      p.age = 0; p.dur = dur; p.size = size; p.push = abNum('labyrinth_gate', 'push') * knockM(world); p.pushed = new Map(); gateWalls(p, h);
      {
        // the wall nearest the camera is its own piece, so that it stands in front of her and the others behind
        const q = carrier(c, { kind: 'labyrinth_gate', x: h.x, y: h.y, radius: size / 2, size, near: true, life: dur, maxLife: dur, phase: 'walls', update: gateNear });
        if (q) { q.main = p; q.age = 0; q.dur = dur; q.size = size; gateWalls(q, h); }
      }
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
          fxOn(world, 'frost', e, 10, { r: eR(e) + 8, life: e.isBoss ? 0.6 : num(ed.freezeSec, 3) * dm, follow: e });
        }
      } else if (pick === 'golden_rain') {
        a.mem.rainUntil = nowT(world) + num(ed.sec, 8) * dm;
        a.mem.rainCoins = num(ed.coins, 2);
        a.mem.rainSet = new Set();
        fxAdd(world, 'golden_rain', viewW(world) / 2, 0, { life: num(ed.sec, 8) * dm });
      } else if (pick === 'hope') {
        healRunner(world, num(ed.healFrac, 0.4) * num(r.maxHp, 100), 'open_the_lid');
        fxAdd(world, 'hope', r.x, r.y - 20, { r: 120, life: 0.8 });
        sfx(world, 'heal');
      } else if (pick === 'chaos') {
        const c = actx(world, 'open_the_lid');
        c.kind = 'open_the_lid_chaos';
        const n = Math.max(1, num(ed.count, 6));
        fxAdd(world, 'chaos', r.x, r.y - 24, { r: 90, life: 0.6 });
        for (let i = 0; i < n; i++) {
          // BOSSES2 PB: out of the jar's mouth up the road; the spirits never turn round
          const ang = (i / Math.max(1, n - 1) - 0.5) * 2 * 50 * DEG, h = handOf(c);
          shot(c, {
            kind: 'open_the_lid_chaos', x: h.x, y: h.y, ang, speed: num(ed.speed, 320), radius: 8, damage: num(ed.damage, 40) * am,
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
        fxOn(world, 'still_note', e, 18, { r: eR(e) + 6, life: sec, follow: e });
      }
      const R0 = runnerOf(world), L0 = AR('lyre') || LYRE0;
      fxAdd(world, 'song_of_stillness', R0.x + num(L0.x, 12), roadY(R0.y + num(L0.side, -8)), { r: 330, life: 0.9, ground: true });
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
  /* ULTIMATES OF THE OLYMPIANS AND HEROES (GODS §1.5)                   */
  /* ================================================================== */
  /** The generic auto-use test over the existing condition keys (data `auto`). */
  function autoGeneric(id, world) {
    const ad = abilityData(id);
    const au = ad.auto || { enemiesWithin: { count: 8, range: 300 }, hpBelow: 0.35 };
    const R0 = runnerOf(world);
    if (au.enemiesWithin && enemiesWithin(world, num(au.enemiesWithin.range, 250)) >= num(au.enemiesWithin.count, 8)) return true;
    if (au.shotsWithin && shotsWithin(world, num(au.shotsWithin.range, 200)) >= num(au.shotsWithin.count, 4)) return true;
    if (au.enemiesOnScreen && screenEnemies(world).length >= num(au.enemiesOnScreen, 12)) return true;
    if (au.regularsOnScreen && screenEnemies(world, isRegular).length >= num(au.regularsOnScreen, 12)) return true;
    if (au.bossOnScreen) { const b = world.boss; if (b && alive(b) && b.x > -20 && b.x < viewW(world) + 20) return true; }
    if (au.hpBelow && hpFrac(world) < num(au.hpBelow, 0.35)) return true;
    if (au.danger && dangerAt(world, R0.x, R0.y) > num(au.danger, 120)) return true;
    if (au.bodiesWithin && enemiesWithin(world, num(au.bodiesWithin.range, 80)) >= num(au.bodiesWithin.count, 3)) return true;
    if (au.eliteOrBossAhead) {
      const ahead = num(au.eliteOrBossAhead, 300);
      const L = enemiesOf(world);
      for (let i = 0; i < L.length; i++) {
        const e = L[i];
        if (!hittable(e) || !(e.isBoss || isElite(e)) || isHeartRunner(e)) continue;
        const dx = e.x - R0.x;
        if (dx > 0 && dx - eR(e) <= ahead && Math.abs(e.y - R0.y) <= 110 + eR(e)) return true;
      }
    }
    return false;
  }
  function abHs(world, id) { return { W: world, w: null, id, tempo: false, bonusXp: 0 }; }
  function screenH(world) { return num(viewOf(world).h, 540); }
  function screenAndBoss(world, pred) {
    const list = screenEnemies(world, pred);
    const b = world.boss;
    if (b && hittable(b) && list.indexOf(b) < 0 && (!pred || pred(b))) list.push(b);
    return list;
  }
  /* Ability windows (+damage, damage taken, move speed) are written into runner.traitFx on top of the runner's trait, through
   * the generic traitFx keys core reads (damageBonus, damageTakenMult, moveMult; GODS §1.5), and taken off when they end. */
  const BUFF_MUL = { damageTakenMult: 1, moveMult: 1, abilityChargeMult: 1, coinMult: 1, xpMult: 1 };
  function buffFx(world, id, fx, until) {
    const s = S(world);
    if (!s.buffs) s.buffs = {};
    if (fx) s.buffs[id] = { fx, until }; else delete s.buffs[id];
    applyBuffs(world);
  }
  function applyBuffs(world) {
    const r = world && world.runner;
    if (!r || world.isShade) return;
    const s = S(world);
    const t = nowT(world);
    const tid = RUNNER_TRAIT[r.id];
    const base = tid ? traitFxOf(tid) : {};
    if (!r.traitFx || typeof r.traitFx !== 'object') r.traitFx = {};
    const tf = r.traitFx;
    const keys = s.buffKeys || (s.buffKeys = {});
    const acc = {};
    for (const id in (s.buffs || {})) {
      const b = s.buffs[id];
      if (!(b.until > t)) { delete s.buffs[id]; continue; }
      for (const k in b.fx) {
        keys[k] = 1;
        acc[k] = k in BUFF_MUL ? num(acc[k], 1) * b.fx[k] : num(acc[k], 0) + b.fx[k];
      }
    }
    for (const k in keys) {
      const has = acc[k] !== undefined;
      const bv = base[k];
      if (bv === undefined && !has) { delete tf[k]; continue; }
      tf[k] = k in BUFF_MUL ? num(bv, 1) * (has ? acc[k] : 1) : num(bv, 0) + (has ? acc[k] : 0);
    }
  }
  function windowLeft(a, world) {
    const left = num(a.mem.until, 0) - nowT(world);
    a.active = left > 0; a.timeLeft = Math.max(0, left);
    return left;
  }

  // --- Zeus: Wrath of Olympus ------------------------------------------
  AB.wrath_of_olympus = makeAbility('wrath_of_olympus', {
    use(a, world) {
      const id = 'wrath_of_olympus';
      const t = nowT(world);
      const dur = abNum(id, 'duration') || 5;
      a.mem.st = { n: 0, total: Math.max(1, Math.round(abNum(id, 'strikes') || 14)), every: Math.max(0.05, abNum(id, 'every') || 0.35), next: t };
      a.mem.until = t + dur;
      a.active = true; a.timeLeft = dur; a.tint = 'storm';
      sfx(world, 'storm', { dur });
      return true;
    },
    update(a, dt, world) {
      const id = 'wrath_of_olympus';
      const st = a.mem.st;
      const t = nowT(world);
      if (st && world.inHandoff !== true) {
        const hs = abHs(world, id);
        const am = abilityMult(world);
        const R0 = runnerOf(world);
        const w = viewW(world);
        let guardN = 0;
        while (st.n < st.total && t >= st.next && guardN++ < 3) {
          st.next += st.every;
          const k = st.n++;
          let x = null, y = null;
          const b = world.boss;
          const be = Math.max(1, Math.round(abNum(id, 'bossEvery') || 3));
          const onBoss = k % be === be - 1 && b && hittable(b) && b.x > -20 && b.x < w + 20;
          if (onBoss) { x = b.x; y = b.y; }
          else {
            // the crowd strikes look for the densest cell of non-boss foes and never hit the boss: only every bossEvery-th
            // strike is the boss's (GODS §1.5), also in a 1:1 duel where the boss would otherwise be the densest cell
            const cell = densestCells(world, R0.x, R0.y, 1400, 1, (e) => !e.isBoss && e.x >= -10 && e.x <= w + 10)[0];
            if (cell && cell.n) { x = cell.x; y = cell.y; }
          }
          if (x === null) continue;
          const r = abNum(id, 'radius') || 70;
          const stun = (abNum(id, 'stun') || 0.5) * durM(world);
          burstAt(hs, world, x, y, r, abNum(id, 'damage') * am, { exclude: onBoss ? null : (b || null), status: (e) => (e.isBoss ? undefined : stunSt(e, stun) || undefined), fx: 'lightning_strike', fxLife: 0.35 });
          sfx(world, 'fire_chain_lightning', { pitch: 0.6 + 0.1 * (k % 3), vol: 0.7 });
        }
      }
      if (st && st.n >= st.total) a.mem.st = null;
      const left = windowLeft(a, world);
      if (!(left > 0)) a.tint = null;
    },
    auto(a, world) { return autoGeneric('wrath_of_olympus', world); },
    noAutoWhileActive: true,
  });

  // --- Poseidon: Earthshaker --------------------------------------------
  AB.earthshaker_flood = makeAbility('earthshaker_flood', {
    use(a, world) {
      const id = 'earthshaker_flood';
      const t = nowT(world);
      const n = Math.max(1, Math.round(abNum(id, 'rings') || 3));
      const gap = abNum(id, 'ringGap') || 0.3;
      const R = abNum(id, 'radius') || 360;
      const sp = Math.max(60, abNum(id, 'ringSpeed') || 720);
      const flood = (abNum(id, 'floodSec') || 4) * durM(world);
      a.mem.eq = { t0: t, n, gap, R, sp, made: 0, rings: [], floodAt: t + (n - 1) * gap + R / sp, floodUntil: 0, tk: 0, flood };
      a.mem.until = a.mem.eq.floodAt + flood;
      a.active = true; a.timeLeft = a.mem.until - t;
      if (typeof world.shake === 'function') world.shake(0.5, 0.4);
      return true;
    },
    update(a, dt, world) {
      const id = 'earthshaker_flood';
      const q = a.mem.eq;
      if (q) {
        const t = nowT(world);
        const R0 = runnerOf(world);
        const hs = abHs(world, id);
        const am = abilityMult(world);
        while (q.made < q.n && t >= q.t0 + q.made * q.gap) {
          q.rings.push({ x: R0.x, y: R0.y, r: 0, hit: new Set() });
          fxAdd(world, 'quake_ring', R0.x, roadY(R0.y), { r: q.R, /* ANIM: drawing only */ sp: q.sp, life: q.R / q.sp + 0.45, ground: true });
          q.made++;
        }
        for (const ring of q.rings) {
          if (ring.r >= q.R) continue;
          ring.r = Math.min(q.R, ring.r + q.sp * dt);
          if (world.inHandoff === true) continue;
          const stun = (abNum(id, 'stun') || 0.6) * durM(world);
          for (const e of inCircle(world, ring.x, ring.y, ring.r)) {
            if (ring.hit.has(e)) continue;
            ring.hit.add(e);
            hitE(hs, e, abNum(id, 'damage') * am, { status: e.isBoss ? undefined : stunSt(e, stun) || undefined });
          }
        }
        if (!q.floodUntil && t >= q.floodAt) {
          q.floodUntil = t + q.flood;
          const top = roadTop(world), bot = roadBottom(world);
          // FIX round: the flood lies on the road plane (core projects s.quad), from just behind the runner to far up the road
          const fx0 = Math.max(-40, R0.x - 260), fx1 = viewW(world) * 0.85;
          fxAdd(world, 'flood', (fx0 + fx1) / 2, (top + bot) / 2, { life: q.flood, w: viewW(world), h: bot - top, y0: top, quad: { x0: fx0, x1: fx1, y0: top - 6, y1: bot + 6 } });
          if (typeof world.shake === 'function') world.shake(0.25, 0.3);
        }
        if (q.floodUntil && t < q.floodUntil) {
          q.tk += dt;
          if (q.tk >= 0.5 && world.inHandoff !== true) {
            q.tk -= 0.5;
            const st = { slow: stSlow(abNum(id, 'floodSlow') || 0.5, 0.7) };
            // BOSSES2 PB: like every ultimate the flood reaches flyers too (its spray)
            for (const e of screenAndBoss(world)) hitE(hs, e, (abNum(id, 'floodDps') || 12) * 0.5 * am, { status: st });
          }
        }
        if (q.floodUntil && t >= q.floodUntil) a.mem.eq = null;
      }
      windowLeft(a, world);
    },
    auto(a, world) { return autoGeneric('earthshaker_flood', world); },
    noAutoWhileActive: true,
  });

  // --- Hades: Gates of Hades --------------------------------------------
  AB.gates_of_hades = makeAbility('gates_of_hades', {
    use(a, world) {
      const id = 'gates_of_hades';
      const R0 = runnerOf(world);
      const dur = (abNum(id, 'duration') || 4) * durM(world);
      const x = clamp(R0.x + (abNum(id, 'ahead') || 220), 40, viewW(world) - 40);
      const y = clamp(R0.y, roadTop(world) + 20, roadBottom(world) - 20);
      a.mem.rift = { x, y, r: abNum(id, 'radius') || 140, tk: 0 };
      a.mem.until = nowT(world) + dur;
      a.active = true; a.timeLeft = dur;
      fxAdd(world, 'rift', x, y, { r: a.mem.rift.r, life: dur, ground: true });
      return true;
    },
    update(a, dt, world) {
      const id = 'gates_of_hades';
      const g = a.mem.rift;
      const left = windowLeft(a, world);
      if (!g) return;
      if (!(left > 0)) { a.mem.rift = null; return; }
      if (world.inHandoff === true) return;
      // the pull: regulars and elites drift into the rift (never a boss or the heart runner)
      const pull = abNum(id, 'pull') || 140;
      for (const e of inCircle(world, g.x, g.y, g.r * 1.6)) {
        if (e.isBoss || isHeartRunner(e)) continue;
        const dx = g.x - e.x, dy = g.y - e.y, d = Math.hypot(dx, dy);
        if (d < 4) continue;
        const st = Math.min(d - 2, pull * dt);
        e.x += (dx / d) * st; e.y += (dy / d) * st;
      }
      const tick = Math.max(0.1, abNum(id, 'tick') || 0.5);
      g.tk += dt;
      if (g.tk < tick) return;
      g.tk -= tick;
      const hs = abHs(world, id);
      const am = abilityMult(world);
      const below = abNum(id, 'executeBelow') || 0.15;
      for (const e of inCircle(world, g.x, g.y, g.r)) {
        // execute: regular (non-elite, non-boss) foes under executeBelow HP go straight to the Underworld; never the heart runner
        const ed = e.def || (DATA().ENEMIES && DATA().ENEMIES[e.id]) || {};
        if (isRegular(e) && !isHeartRunner(e) && !ed.noExecute && num(e.hp, 0) / Math.max(1, num(e.maxHp, 1)) < below) {
          hitE(hs, e, Math.max(1, e.hp) * 4 + 10, { execute: true, crit: false });
          fxOn(world, 'soul', e, 10, { r: 16, life: 0.5 });
          continue;
        }
        hitE(hs, e, (abNum(id, 'dps') || 30) * tick * am, {});
      }
    },
    auto(a, world) { return autoGeneric('gates_of_hades', world); },
    noAutoWhileActive: true,
  });

  // --- Athena: Owl's Counsel ---------------------------------------------
  AB.owl_strategy = makeAbility('owl_strategy', {
    use(a, world) {
      const id = 'owl_strategy';
      const R0 = runnerOf(world);
      const t = nowT(world);
      const dur = (abNum(id, 'duration') || 5) * durM(world);
      a.mem.until = t + dur;
      a.active = true; a.timeLeft = dur;
      buffFx(world, id, { damageBonus: abNum(id, 'damageBonus') || 0.25 }, a.mem.until);
      fxAdd(world, 'owl_ward', R0.x, R0.y, { r: abNum(id, 'radius') || 260, life: dur, follow: R0, ground: true });
      const hs = abHs(world, id);
      const dmg = (abNum(id, 'owlDamage') || 30) * abilityMult(world);
      const targets = nearestN(world, R0.x, R0.y, 900, Math.max(1, Math.round(abNum(id, 'owls') || 6)));
      targets.forEach((e, i) => {
        defer(world, 0.1 + 0.08 * i, (w2) => {
          if (!hittable(e)) return;
          const q = airOf(w2, e);
          fxAdd(w2, 'owl_ward_dive', q.x, q.lat, { h: q.alt, wpts: [[R0.x + 6, roadY(R0.y), 150], [q.x, q.lat, q.alt]], life: 0.3 });
          hitE(hs, e, dmg, {});
        });
      });
      return true;
    },
    update(a, dt, world) {
      const id = 'owl_strategy';
      const left = windowLeft(a, world);
      if (!(left > 0)) { if (S(world).buffs && S(world).buffs[id]) buffFx(world, id, null); return; }
      if (world.inHandoff === true) return;
      const R0 = runnerOf(world);
      for (const s of shotsNear(world, R0.x, R0.y, abNum(id, 'radius') || 260)) killShot(world, s);
    },
    auto(a, world) { return autoGeneric('owl_strategy', world); },
    noAutoWhileActive: true,
  });

  // --- Ares: Bloodlust ----------------------------------------------------
  AB.bloodlust = makeAbility('bloodlust', {
    use(a, world) {
      const id = 'bloodlust';
      const R0 = runnerOf(world);
      const t = nowT(world);
      const dur = (abNum(id, 'duration') || 6) * durM(world);
      burstAt(abHs(world, id), world, R0.x, R0.y, abNum(id, 'roarRadius') || 200, (abNum(id, 'roarDamage') || 40) * abilityMult(world), {
        knock: (abNum(id, 'knock') || 160) * knockM(world), fx: 'shockwave', fxLife: 0.4, color: '#C23B3B',
      });
      if (typeof world.shake === 'function') world.shake(0.3, 0.3);
      a.mem.until = t + dur;
      a.mem.seen = new Set();
      a.active = true; a.timeLeft = dur;
      buffFx(world, id, { damageBonus: abNum(id, 'damageBonus') || 0.5 }, a.mem.until);
      // +30% attack speed: the driver's weapon timers run faster (Swift Foot's mechanism)
      const s = S(world);
      s.fireRateFrom = t; s.fireRateUntil = a.mem.until; s.fireRateBonus = abNum(id, 'fireRateBonus') || 0.3;
      return true;
    },
    update(a, dt, world) {
      const id = 'bloodlust';
      const left = windowLeft(a, world);
      const seen = a.mem.seen;
      if (!(left > 0)) {
        if (S(world).buffs && S(world).buffs[id]) buffFx(world, id, null);
        a.mem.seen = null;
        return;
      }
      if (!(seen instanceof Set)) return;
      // heal per kill while it lasts
      const per = abNum(id, 'healPerKill') || 2;
      let healed = 0;
      for (const e of Array.from(seen)) {
        if (isDead(e)) { seen.delete(e); if (!e.escaped && !e.pig && healed < 10) { healed++; healRunner(world, per, 'bloodlust'); } }
        else if (!hittable(e)) seen.delete(e);
      }
      for (const e of screenEnemies(world)) seen.add(e);
    },
    auto(a, world) { return autoGeneric('bloodlust', world); },
    noAutoWhileActive: true,
  });

  // --- Apollo: High Noon --------------------------------------------------
  AB.noonday_sun = makeAbility('noonday_sun', {
    use(a, world) {
      const id = 'noonday_sun';
      const am = abilityMult(world);
      const dm = durM(world);
      const hs = abHs(world, id);
      const burn = { burn: { dps: (abNum(id, 'burnDps') || 12) * am, sec: (abNum(id, 'burnSec') || 4) * dm } };
      const stun = (abNum(id, 'stun') || 2) * dm;
      for (const e of screenAndBoss(world)) {
        if (e.isBoss) hitE(hs, e, (abNum(id, 'bossDamage') || 60) * am, { status: burn });
        else applyStatus(world, e, mergeSt(burn, stunSt(e, stun)), id);
      }
      foxUltHit(hs, world);
      fxAdd(world, 'sun_flare', viewW(world) / 2, screenH(world) / 2, { life: 0.9 });
      a.active = false; a.timeLeft = 0;
      return true;
    },
    auto(a, world) { return autoGeneric('noonday_sun', world); },
  });

  // --- Achilles: Wrath of Achilles ----------------------------------------
  function achillesShock(world) {
    const id = 'wrath_of_achilles';
    const R0 = runnerOf(world);
    burstAt(abHs(world, id), world, R0.x, R0.y, abNum(id, 'shockRadius') || 220, (abNum(id, 'shockDamage') || 60) * abilityMult(world), {
      knock: 140 * knockM(world), fx: 'shockwave', fxLife: 0.4, color: '#E7C86A',
    });
    if (typeof world.shake === 'function') world.shake(0.3, 0.25);
  }
  AB.wrath_of_achilles = makeAbility('wrath_of_achilles', {
    use(a, world) {
      const id = 'wrath_of_achilles';
      const dur = (abNum(id, 'duration') || 5) * durM(world);
      a.mem.until = nowT(world) + dur;
      a.mem.endShock = true;
      a.active = true; a.timeLeft = dur;
      buffFx(world, id, { damageTakenMult: abNum(id, 'damageTakenMult') || 0.2, damageBonus: abNum(id, 'damageBonus') || 0.4 }, a.mem.until);
      achillesShock(world);
      return true;
    },
    update(a, dt, world) {
      const id = 'wrath_of_achilles';
      const left = windowLeft(a, world);
      if (!(left > 0) && a.mem.endShock) {
        a.mem.endShock = false;
        buffFx(world, id, null);
        if (world.inHandoff !== true) achillesShock(world);
      }
    },
    auto(a, world) { return autoGeneric('wrath_of_achilles', world); },
    noAutoWhileActive: true,
  });

  // --- Hermes: Winged Sprint ----------------------------------------------
  AB.winged_sprint = makeAbility('winged_sprint', {
    use(a, world) {
      const id = 'winged_sprint';
      const R0 = runnerOf(world);
      const dur = (abNum(id, 'duration') || 4) * durM(world);
      a.mem.until = nowT(world) + dur;
      a.mem.hitT = new Map();
      a.active = true; a.timeLeft = dur;
      buffFx(world, id, { moveMult: abNum(id, 'moveMult') || 1.8 }, a.mem.until);
      setInvuln(world, abNum(id, 'invuln') || 1);
      fxAdd(world, 'dash', R0.x, R0.y, { life: dur, follow: R0, color: '#F08A2E' });
      return true;
    },
    update(a, dt, world) {
      const id = 'winged_sprint';
      const left = windowLeft(a, world);
      if (!(left > 0)) { if (S(world).buffs && S(world).buffs[id]) buffFx(world, id, null); a.mem.hitT = null; return; }
      const hitT = a.mem.hitT;
      if (!(hitT instanceof Map) || world.inHandoff === true) return;
      const R0 = runnerOf(world);
      const t = nowT(world);
      const every = abNum(id, 'hitEvery') || 0.5;
      const hs = abHs(world, id);
      const dmg = (abNum(id, 'damage') || 40) * abilityMult(world);
      const kn = (abNum(id, 'knock') || 200) * knockM(world);
      // running into enemies: each one at most every hitEvery s
      for (const e of inCircle(world, R0.x, R0.y, num(R0.radius, 16) + 6)) {
        const last = hitT.get(e);
        if (last !== undefined && t - last < every) continue;
        hitT.set(e, t);
        hitE(hs, e, dmg, { knock: outward(R0.x, R0.y, e, kn) });
      }
      if (Math.floor(t * 20) % 3 === 0) fxAdd(world, 'dust', R0.x - 20, R0.y + 6, { r: 14, life: 0.3 });
    },
    auto(a, world) { return autoGeneric('winged_sprint', world); },
    noAutoWhileActive: true,
  });

  // --- Artemis: Moonfall ----------------------------------------------------
  AB.moonfall = makeAbility('moonfall', {
    use(a, world) {
      const id = 'moonfall';
      const t = nowT(world);
      const n = Math.max(1, Math.round(abNum(id, 'arrows') || 24));
      const dur = Math.max(0.1, abNum(id, 'duration') || 2);
      a.mem.mf = { n: 0, total: n, every: dur / n, next: t };
      a.mem.until = t + dur;
      a.active = true; a.timeLeft = dur;
      return true;
    },
    update(a, dt, world) {
      const id = 'moonfall';
      const mf = a.mem.mf;
      if (mf) {
        const t = nowT(world);
        const R0 = runnerOf(world);
        const c = actx(world, id);
        const dmg = (abNum(id, 'damage') || 25) * abilityMult(world);
        const st = addVuln({}, abNum(id, 'markBonus') || 0.2, (abNum(id, 'markSec') || 5) * durM(world), 'mark');
        let guardN = 0;
        while (mf.n < mf.total && t >= mf.next && guardN++ < 4) {
          mf.next += mf.every;
          const k = mf.n++;
          if (world.inHandoff === true) continue;
          // the rain spreads over the nearest six; a boss takes at most every bossEvery-th arrow (as Wrath of Olympus), so in a
          // 1:1 duel the whole rain does not land on the boss
          const be = Math.max(1, Math.round(abNum(id, 'bossEvery') || 3));
          let list = nearestN(world, R0.x, R0.y, 900, 6);
          if (k % be !== be - 1) list = list.filter((q) => !q.isBoss);
          if (!list.length) continue;
          const e = list[k % list.length];
          skyFall(c, e, { kind: 'silver_arrow_moon', back: 60 - (k % 3) * 20, speed: 1100, radius: 7, damage: dmg, pierce: 0, status: st });
        }
        if (mf.n >= mf.total) a.mem.mf = null;
      }
      windowLeft(a, world);
    },
    auto(a, world) { return autoGeneric('moonfall', world); },
    noAutoWhileActive: true,
  });

  // --- Perseus: Gorgon's Gaze -------------------------------------------------
  AB.gorgons_gaze = makeAbility('gorgons_gaze', {
    use(a, world) {
      const id = 'gorgons_gaze';
      const R0 = runnerOf(world);
      const am = abilityMult(world);
      const dm = durM(world);
      const hs = abHs(world, id);
      const half = ((abNum(id, 'angle') || 90) / 2) * DEG;
      const len = abNum(id, 'range') || 600;
      for (const e of inCone(world, R0.x, R0.y, 0, half, len)) {
        if (e.isBoss) hitE(hs, e, (abNum(id, 'bossDamage') || 120) * am, { status: { slow: stBossSlow(abNum(id, 'bossSlow') || 0.4, (abNum(id, 'bossSlowSec') || 3) * dm) } });
        else hitE(hs, e, (abNum(id, 'damage') || 50) * am, { status: petrifySt(e, (abNum(id, 'petrify') || 3) * dm) || undefined });
      }
      fxAdd(world, 'gaze_cone', R0.x + 10, roadY(R0.y), { angle: 0, spread: half * 2, r: len, life: 0.7, color: '#8DBF7A', ground: true });
      a.active = false; a.timeLeft = 0;
      return true;
    },
    auto(a, world) { return autoGeneric('gorgons_gaze', world); },
  });

  // --- Medusa: Gorgon's Shriek ------------------------------------------------
  AB.gorgon_shriek = makeAbility('gorgon_shriek', {
    use(a, world) {
      const id = 'gorgon_shriek';
      const R0 = runnerOf(world);
      const t = nowT(world);
      const sec = (abNum(id, 'petrify') || 2) * durM(world);
      const vuln = abNum(id, 'vuln') || 0.3;
      if (!(a.mem.stone instanceof Map)) a.mem.stone = new Map();
      let longest = 0;
      for (const e of screenEnemies(world, (e) => !e.isBoss && !isHeartRunner(e))) {
        const pst = petrifySt(e, sec);
        if (!pst) continue;
        const s2 = pst.petrify.sec;
        applyStatus(world, e, addVuln(pst, vuln, s2, 'stone'), id);
        a.mem.stone.set(e, t + s2);
        longest = Math.max(longest, s2);
      }
      foxUltHit(abHs(world, id), world);
      fxAdd(world, 'shriek', R0.x, roadY(R0.y), { r: 420, life: 0.8, ground: true });
      a.mem.until = t + longest;
      a.active = longest > 0; a.timeLeft = longest;
      return true;
    },
    update(a, dt, world) {
      const id = 'gorgon_shriek';
      const stone = a.mem.stone;
      if (stone instanceof Map && stone.size) {
        const t = nowT(world);
        const hs = abHs(world, id);
        let n = 0;
        for (const [e, until] of Array.from(stone)) {
          if (isDead(e)) {
            stone.delete(e);
            // a stone enemy that dies shatters
            if (!e.escaped && !e.pig && t <= until + 0.05 && n++ < 6 && world.inHandoff !== true) {
              burstAt(hs, world, e.x, e.y, abNum(id, 'shatterRadius') || 60, (abNum(id, 'shatterDamage') || 20) * abilityMult(world), { fx: 'shriek_shatter', fxLife: 0.35, color: '#B9B4A8' });
            }
          } else if (t > until) stone.delete(e);
        }
      }
      windowLeft(a, world);
    },
    auto(a, world) { return autoGeneric('gorgon_shriek', world); },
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
            const lay = layerOf(e), c = actx(world, 'venom_bloom', { x: e.x, y: e.y });   // BOSSES2 PB: the cloud hangs in the layer she beat it in
            // drawn as a small Robe of Nessus cloud (art_fx has no separate venom-bloom sprite); kill credit says venom_bloom
            const q = withLay(lay, null, runnerOf(world), () => zone(c, {
              kind: 'robe_of_nessus_cloud', x: e.x, y: e.y, alt: lay === 'air' ? airOf(world, e).alt : undefined, r: r0, dps: num(td.dps, 6), tick: 0.25,
              life: num(td.sec, 1) * durM(world), type: 'poison',
            }));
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
  // GODS §1.5: the 11 gacha-only runners' traits are generic traitFx keys that core consumes (data `fx` wins over these)
  const TRAIT_FX_DEFAULTS = {
    king_of_gods: { damageBonus: 0.08 }, tidebound: { damageTakenMult: 0.92 }, wealth_below: { coinMult: 1.2 },
    owl_eyed: { xpMult: 1.15 }, war_lust: { critAdd: 0.08 }, healer_god: { regenAdd: 1 }, near_invulnerable: { damageTakenMult: 0.88 },
    fleet_herald: { moveMult: 1.12 }, huntress: { critAdd: 0.06 }, gods_favour: { luckAdd: 15 }, stone_skin: { armorAdd: 3 },
  };
  /** A trait's own traitFx values (the base the ability windows build on). */
  function traitFxOf(tid) {
    const td = traitData(tid);
    const out = Object.assign({}, TRAIT_FX_DEFAULTS[tid] || {});
    if (td.fx && typeof td.fx === 'object') for (const k in td.fx) if (typeof td.fx[k] === 'number') out[k] = td.fx[k];
    return out;
  }
  for (const tid in TRAIT_FX_DEFAULTS) AB[tid] = makeTrait(tid, () => traitFxOf(tid));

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
        const a = num(o.angle, 0);   // PLAYTEST1 §1.6: no angle -> forward (+x); callers pass their own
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
    /* BOSSES2 PB: which target weapon w goes for next (B7.4), {e, layer} or null; o: {layer, keep: uid}. */
    pickTarget(world, w, o) {
      return guard('helpers.pickTarget', () => {
        if (!world || !w) return null;
        if (!w.mem || typeof w.mem !== 'object') w.mem = {};
        const c = ctx(w, world);
        return SPEC[c.base] ? pickIn(c, o || {}) : null;
      }, null);
    },
    /** Sends projectile p up to flyer e ('lob' | 'rise'), B2 rule 5. */
    airFlight(world, p, e, how, o) { return guard('helpers.airFlight', () => airFlight(world, p, e, how, o), p); },
    /** Where a throw at the empty sky ends. */
    emptySky(world, o, ang) { return emptySky(world, o || runnerOf(world), num(ang, 0)); },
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
    // GODS §1.4 / §1.5 (projectiles and carriers; allies `hound`, `myrmidon`)
    'bolt', 'trident', 'trident_trail', 'wave_sweep', 'soul', 'owl_spear', 'owl_spear_split', 'sun_arrow', 'plague_volley_lob',
    'caduceus', 'cattle', 'silver_arrow', 'silver_arrow_moon', 'hind', 'harpe', 'spit', 'spit_cloud', 'hound', 'myrmidon',
    'light_slash', 'light_stab', 'cauldron_splash_pool',   // BOSSES2 PB
  );
  /** The effect kinds the GODS weapons and ultimates add through world.addEffect (for art_fx). */
  const GOD_EFFECTS = ['lightning_strike', 'quake_ring', 'flood', 'rift', 'owl_ward', 'owl_ward_dive', 'sun_flare', 'gaze_cone',
    'shriek', 'shriek_shatter', 'shade_rise', 'bite', 'sweep', 'cleave', 'aegis', 'venom_cloud', 'shockwave', 'lightning', 'shield', 'soul', 'dash', 'smoke'];
  HELPERS.godEffects = () => GOD_EFFECTS.slice();
  HELPERS.isHeartRunner = (e) => isHeartRunner(e);
  // PLAYTEST1 §6.2: the aim helper and how each ATTACK weapon uses the aim ('shot' | 'boomerang' | 'melee' | 'placed' |
  // 'radial'), for core (reticle, tests) and tests. aimPick(world, w, range) answers for weapon w in that world.
  HELPERS.AIM_CLASS = Object.assign({}, AIM_CLASS);
  for (const e in EVO_BASE) if (AIM_CLASS[EVO_BASE[e]]) HELPERS.AIM_CLASS[e] = AIM_CLASS[EVO_BASE[e]];
  HELPERS.aimPick = (world, w, range) => guard('helpers.aimPick', () => {
    if (!world || !w) return null;
    if (!w.mem || typeof w.mem !== 'object') w.mem = {};
    const c = aimLayer(ctx(w, world));
    return withLay(c.layer, null, c.o, () => aimPick(c, num(range, num(c.S.range, num(aimCfg().rangeDefault, 520))), 0, 0));
  }, null);

  const defineHidden = (obj, k, v) => { try { Object.defineProperty(obj, k, { value: v, enumerable: false, configurable: true, writable: true }); } catch (e) { /* ignore */ } };
  defineHidden(IMPL, 'helpers', HELPERS);
  defineHidden(IMPL, '__errors', ERRORS);
  defineHidden(IMPL, '__setStrict', (on) => { STRICT = !!on; });
  defineHidden(IMPL, '__state', S);
  defineHidden(AB, '__errors', ERRORS);
  defineHidden(AB, 'dangerAt', (world, x, y) => guard('dangerAt', () => dangerAt(world, x, y), 0));

  /* RIVALS (RIVALS.md C5, W1): the kit for the heroes of the worlds' own rivals (js/fight_*.js). Nothing here is used unless such a file registers something.
   *   K.addHero(id, { attack, ability, trait })      his slot A, whose ultimate and whose trait it is (the trait's numbers come from its data row, fx)
   *   K.addWeapon(id, spec, { aim, evo })            spec as SPEC.<id>; aim: 'shot' | 'boomerang' | 'melee' | 'placed' | 'radial' (ATTACK weapons); evo: the id of its evolved form
   *   K.addAbility(id, spec)                         spec as for makeAbility; call addHero first */
  G.WEAPONS_KIT = { SPEC, AB, IMPL, HELPERS, AIM_CLASS, SLOT_A, ABILITY_RUNNER, RUNNER_ABILITY, TRAIT_RUNNER, RUNNER_TRAIT, EVO_BASE, BASE_EVO, KINDS, GOD_EFFECTS, FLAT_FX, LAY, BUFF_MUL, STAB, MIRROR, TAU, DEG, BIG,
    addHero(id, o) {
      if (o.attack) SLOT_A[id] = o.attack;
      if (o.ability) { ABILITY_RUNNER[o.ability] = id; RUNNER_ABILITY[id] = o.ability; }
      if (o.trait) { TRAIT_RUNNER[o.trait] = id; RUNNER_TRAIT[id] = o.trait; pub('ABILITIES_IMPL', AB, o.trait, makeTrait(o.trait, () => traitFxOf(o.trait))); }
    },
    addWeapon(id, spec, o) {
      o = o || {}; SPEC[id] = spec; KINDS.push(id); pub('WEAPONS_IMPL', IMPL, id, makeWeapon(id));
      if (o.aim) AIM_CLASS[id] = HELPERS.AIM_CLASS[id] = o.aim;
      if (o.evo) { EVO_BASE[o.evo] = id; BASE_EVO[id] = o.evo; KINDS.push(o.evo); pub('WEAPONS_IMPL', IMPL, o.evo, IMPL[id]); if (o.aim) HELPERS.AIM_CLASS[o.evo] = o.aim; }
      return IMPL[id];
    },
    addAbility(id, spec) { return pub('ABILITIES_IMPL', AB, id, makeAbility(id, spec)); },
      guard, DATA, viewOf, viewW, roadTop, roadBottom, laneYs, laneHalf, chariotBox, runnerOf, rstats, multOf, areaM, cdM, countA, pierceA, projM, knockM, durM, critC,
      rnd, nowT, charLevel, abilityMult, distKm, coinScale, scrollSpeed, runnerIdOf, traitOn, tempoEvery, abilityData, abNum, shadeRehit, shadeSummonMax, rootOf, S,
      tick, defer, watchKill, withLay, layNow, layerOf, canHit, aheadOk, layOpts, AR, NR, roadY, trackPoison, isDead, alive, hasStatus, charmed, hittable, aimable,
      isElite, isRegular, isHeartRunner, safeStatus, ctlSec, enemiesOf, eR, inCircle, inRect, angDiff, inCone, nearestN, nearest, foxUltHit, sideNearest,
      secondThrowAngle, randomIn, strongestN, densestCells, screenEnemies, countWithin, laneOfY, adjacentLaneY, hostileShots, shotLive, killShot, shotsNear, fxAdd,
      airOf, fxOn, boltFx, sfx, csfx, status, stSlow, stBossSlow, addVuln, applyStatus, pushEnemy, dropCoins, pigEnemy, healRunner, setInvuln, setTraitFx, traitFxSet,
      baseIdOf, evoIdOf, isEvolved, statsOf, paramsOf, l1Size, ctx, ruleOf, handOf, reachOf, pickIn, aimLayer, volley, aimFor, hsrc, actx, hitE, quiet, wrapHooks, addP,
      proj, carrier, addAllyObj, liveRef, markTarget, steer, launch, stillAhead, aimAt, aimCfg, aimAngOf, aimPick, aimRetarget, aimOrder, aimGap, aimBoomGap, onMark,
      clampRoad, sinkIn, sunkUpdate, shotUpdate, topUp, shotHitCommon, shot, skyShot, emptySky, skyTarget, airShot, airFlight, airMove, airHitOne, airStrikeAll,
      airPuff, airUpdate, hittableAny, skyFall, boomerang, boomerangUpdate, lobVel, lobX, lob, lobUpdate, zone, zoneEnd, zoneUpdate, outward, pulse, pulseUpdate,
      burstAt, strip, stripUpdate, orbitSync, orbitClear, effCd, runQueue, enqueue, fireIn, makeWeapon, discusHit, lobZone, groupAt, robeSky, atalantaHome,
      markTurnRate, appleUpdate, appleBurst, markUpdate, pinTo, refundAbility, contactDamageOf, spawnWarrior, allyTarget, warriorEnd, warriorUpdate, teethAlive,
      sowTooth, cauldronPoolUpdate, wandHit, segDist2, pigRoll, wandUpdate, threadPts, threadUpdate, squareUpdate, wispHit, launchWisp, swarmStep, woeUpdate,
      metRunnersOf, slotAOf, waveLines, noteUpdate, hintOf, fanA, fanGap, laneOrder, inSeg, petrifySt, stunSt, mergeSt, sweepShot, stabTip, overRoad, stabReach,
      stabJump, stabPts, stabUpdate, stab, coneStrike, lightBlade, owlSplit, houndUpdate, plagueZoneUpdate, cadRicochet, moonArrows, mirrorAt, hpFrac, shotsWithin,
      enemiesWithin, dangerAt, makeAbility, autoCfg, roarUpdate, gateWalls, gateNear, gateUpdate, lidData, autoGeneric, abHs, screenH, screenAndBoss, buffFx,
      applyBuffs, windowLeft, achillesShock, traitData, makeTrait, traitFxOf, hostileOrPlayer,
  };
  function pub(table, own, id, v) { own[id] = v; if (G[table] && G[table] !== own) G[table][id] = v; return v; }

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
