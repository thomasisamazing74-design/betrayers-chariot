/* Betrayer's Road (was Betrayer's Chariot; DUEL.md): G.DATA, every number, id, name and line of text from DESIGN.md.
 * Owner: data builder. Plain browser JS, no modules. Pure data plus small pure helpers.
 *
 * Units and conventions (DESIGN "Conventions"):
 * - u = logical world unit; the road scrolls 10 u per metre.
 * - Formula helpers named after DESIGN's symbols take D in KILOMETRES and the leg number n
 *   counted from 1: H(Dkm), Dm(Dkm), Sp(Dkm), budgetRate(Dkm, n), eliteChance(Dkm), bossHp(n, Dkm, ...).
 * - The CONTRACT-named helpers take CONTRACT's units: difficulty(distanceMetres, leg) and
 *   legLength(leg), where leg is the 1-based leg number shown on the HUD ("RUN 2"; RESTYLE D8: the player-facing
 *   word is "run", internal names keep "leg").
 * - PIERCE_ALL (999) stands for DESIGN's "infinite pierce" so every level stat stays a finite number.
 * - Weapon levels[] hold the FINAL stats for L1..L5. Damage per level was set from DESIGN's
 *   L1 values and L2-L5 rows so each level lands near f(L) = 1.00/1.30/1.65/2.05/2.50 of L1 (DESIGN §4.0);
 *   rows that add projectiles or directions scale per-hit damage, as DESIGN's club example does.
 */
window.G = window.G || {};
(() => {
  'use strict';
  try {

  const PIERCE_ALL = 999;
  const PACKS = (window.G.RIVAL_PACKS || []).filter((p) => p.ready);
  /** Every pack's table `key`, merged into `target`. A function gets the row builders that exist only here. */
  function packIn(target, key, kit) {
    for (const p of PACKS) { const t = typeof p[key] === 'function' ? p[key](kit) : p[key]; if (!t) continue; if (Array.isArray(target)) target.push(...t); else Object.assign(target, t); }
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const round2 = v => Math.round(v * 100) / 100;

  /* ------------------------------------------------------------------ */
  /* Title, view and world layout (DESIGN §1, §3)                        */
  /* ------------------------------------------------------------------ */

  const TITLE = "Road to Olympus";            // DUEL.md: no chariot remains (file names, save keys and data-actions keep the old words)
  const SUBTITLE = 'Race to Olympus.';          // PLAYTEST3 C7
  const TAGLINE = 'Everyone wants your place. Run.';

  const VIEW = {
    w: 960, h: 540,                 // the sim view, fixed at 960 x 540 on every screen (RESTYLE D2); G.CAM maps it to the screen
    top: 0,                         // world y of the view's top (always 0 now: no sky added above on tall screens)
    minW: 540, maxW: 960, minH: 540, maxH: 840,
    horizonY: 205,
    skyTop: 70, skyBottom: 270,     // where flyers' bodies are drawn
    roadTop: 300, roadBottom: 510,  // road band, 210 u tall
    lanes: [335, 405, 475],         // lane centres
    laneBounds: [[300, 370], [370, 440], [440, 510]],
    laneHeight: 70,
    vergeTop: 510, vergeBottom: 540,
    stripeHeight: 50,               // a "stripe": a horizontal band 50 u tall centred on a target y
    depthScaleMin: 0.85, depthScaleRange: 0.30,
    unitsPerMetre: 10,
    letterboxColor: '#07050A',
  };

  /* The runner's box (DUEL E1: the name CHARIOT is kept in data and code; every runner now runs on foot, so nothing here is
   * drawn as a car or horses any more: horses 0, onFoot true. width/horseLength/wheelSpokes/steamEvery/colors only serve the
   * old art sheets and drawVehicle, which the game no longer calls). */
  const CHARIOT = {
    boxX0: 0.12, boxX1: 0.55,       // fractions of view w (a duel uses DUEL.boxX0 0.08 .. boxX1, DUEL §3.2)
    boxY0: 312, boxY1: 500,         // ground y
    startX: 0.30, startY: 405,      // start (fraction of w, ground y)
    accel: 2200, drag: 10,          // keyboard acceleration u/s², drag 1/s on release
    onFoot: true,                   // DUEL §1: the runner runs, seen from behind; no vehicle anywhere a player can see
    width: 44,                      // the old car (old sheets only)
    horseLength: 70, horses: 0,
    wheelSpokes: 8,
    steamEvery: 0.6,
    colors: { plate: '#C9862B', plateDark: '#8A5A1E', eyes: '#FFB347', bronze: '#E0A040' },
    edgeChevron: { sec: 0.8, size: 24, color: '#FF3D7F' },
  };

  /* RESTYLE §1.1: the third-person chase camera (js/cam.js, G.CAM, reads these). World units unless stated. */
  const CAMERA = {
    back: 260,            // world units from the camera's depth anchor to the runner (z of the runner when anchored)
    height: 165,          // camera height above the ground (world units). PLAYTEST1 §1.2: was 140; higher so the road ahead (where the horde now comes from) gets more screen
    latMul: 1.15,         // lateral widening (world y -> screen x)
    aheadStretch: 0.85,   // world x ahead of the anchor -> depth (1 = true depth)
    rearCompress: 0.55,   // world x behind the anchor -> depth (squashes the zone behind the runner; PLAYTEST1: only passed enemies go there)
    zMinFrac: 0.45,       // nearest drawable depth = back x 0.45 (117); anchor - 260 maps to zMin
    fadeLen: 40,          // raw z in [zMin - fadeLen, zMin] fades vis to 0; below that, culled -> rear chevron
    far: 2400,            // z beyond this: vis = 0
    anchorFollow: 0.85,   // anchorX = lerp(startX, runner.x, 0.85)
    anchorRate: 4,        // 1/s exponential smoothing of anchorX
    latFollow: 0.35,      // camY = lerp(405, runner.y, 0.35)
    latRate: 3,           // 1/s exponential smoothing of camY
    laneCentre: 405,
    runnerYFrac: { portrait: 0.68, landscape: 0.70 },   // screen y of the runner's feet (ground point) as a fraction of H (PLAYTEST1 §1.2: was 0.60 / 0.64)
    roadFillW: { portrait: 0.48, landscape: 0.30 },     // road half-width at the runner's depth as a fraction of W
    runnerMaxFracH: 0.0025,                             // f <= H x 0.0025 x back
    horizonClamp: [0.18, 0.50],                         // horizon y as a fraction of H
    bossBoost: 2.3,       // extra draw scale for the boss so it towers over the runner (integration: 1.5 left its lower half hidden behind the runner's old box; 2.3 makes it stand clear)
    bossTopFrac: 0.62,    // the boss's drawn height above its ground point, as a fraction of BOSSES[id].size (world units)
    bossHudGapPx: 10,     // core lowers the boost so the boss's head stays this far under the top HUD band...
    bossBoostMin: 1.3,    // ...but never below this (short landscape screens)
    zoomSpring: { k: 180, d: 27 },   // critically damped zoom punch spring; Z is also clamped >= 1
    spawnFadeSec: 0.35,   // a new enemy's vis ramps 0 -> 1 over its first 0.35 s (PLAYTEST1: director spawns use SPAWN.approach.fadeInSec instead)
    shotFadeBand: 100,    // player shots fade out over the last 100 world x before core culls them at vw + 300
    bossIntroPush: 600,   // boss intro: drawn this many world x farther out, lerped to 0 over 1 s (visual only)
    overscan: 16,         // CSS px: sky and ground are drawn this far past every edge and never shaken
    simW: 960,            // the fixed sim width (RESTYLE D2); CHARIOT.startX x simW is the start x
    lobPeak: 60,          // RESTYLE §1.4: a lob's visual alt = 4 x lobPeak x (p.scale || 1) x u(1 - u)
    shadowAltMin: 4,      // anything with alt > 4 gets a ground shadow at project(x, lat, 0)
    shadowAlpha: 0.28, shadowRadiusMul: 1.1,            // contact shadows: ink ellipse groundEllipse(x, y, radius x 1.1)
    cullMarginPx: 220,    // DRAW items with sx < -220 or sx > W + 220 are culled
    rearKCap: { portrait: 1.2 },    // portrait: a non-boss enemy behind the runner draws at most 1.2 x the runner's k (PLAYTEST1: only passed enemies)
    rearAlpha: 0.55,      // an enemy behind the runner overlapping it draws at this alpha (outline at full alpha; PLAYTEST1: only passed enemies)
    // PLAYTEST1 §1.9: core's drawn view for a non-boss enemy, with per-enemy hysteresis. 'front' when e.x >= runner.x - 10, unless
    // it has moved away (vx > +awayVx) for >= holdSec; 'back' when e.passed or moving away for >= holdSec.
    enemyView: { awayVx: 60, holdSec: 0.25, frontFromDx: -10 },
    chevron: { max: 3, mergePx: 60, hz: 4, yFrac: { portrait: 0.62, landscape: 0.66 }, edgePx: 40 },
    tgSubdiv: 6,          // G.CAM.tgShape: every world polygon edge is split into 6 segments
    coneSteps: 12,        // G.CAM.tgShape: cone arc steps
    // DUEL §3.3: the duel framing. G.CAM blends toward it by R.duelCam.blend (0..1, rate blendRate 1/s):
    // duelAnchor = lerp(r.x, b.x, anchorToBoss); camY = lerp(405, (r.y + b.y)/2, latFollow); core's bossKMul boost lerps
    // CAMERA.bossBoost -> bossBoost (lowered for the HUD band, never below bossBoostMin). Zooms are peak Z; breakZoom and
    // finalBlowZoom are [Z, hold s] for zoomHold. Reduced motion: none of the zooms.
    // fixer: bossBoostLandscape (1.55) replaces bossBoost on landscape screens, where the boss stands near the horizon
    duel: { anchorToBoss: 0.35, latFollow: 0.5, blendRate: 3, bossBoost: 1.45, bossBoostLandscape: 1.55, bossBoostMin: 1.0,
            breakZoom: [1.08, 0.5], comboFinalZoom: 1.04, clashZoom: 1.05, perfectZoom: 1.05, finalBlowZoom: [1.20, 0.9] },
  };

  /* RESTYLE §2.1: the cartoon look shared by every art file */
  const CARTOON = {
    ink: '#1A1020', outline: 2.6, outlineBoss: 3.2, outlineShot: 2.0, shadowDarken: 0.22, highlightAlpha: 0.55,
    palette: {
      sky: ['#5EC8FF', '#B8ECFF'], sun: '#FFE45E', road: '#E9B872', roadDark: '#C98F4E', lane: '#FFF4D6',
      grass: '#7ED957', stone: '#C7C1D9', hostile: '#FF2E88', warn: '#FFD23F', heart: '#FF3B5C', gold: '#FFC83D',
      thrallEye: '#5CF2D6', thrallAura: '#7B3FF2', safe: '#6BE36B',
    },
    farSpriteK: 0.5,      // below this k (CSS px per world unit) draw the simplified far sprite
    // the shared heart path (RESTYLE §4.4) in a unit box 0..1, for the SVG and the canvas
    heartPath: 'M0.5 0.92 C0.12 0.66 0 0.42 0.1 0.24 C0.2 0.06 0.42 0.04 0.5 0.22 C0.58 0.04 0.8 0.06 0.9 0.24 C1 0.42 0.88 0.66 0.5 0.92 Z',
    buttons: { attack: '#FF7A2E', special: '#2EA8FF', ultimate: '#B36BFF' },   // RESTYLE §4.3 button colours
  };

  /*
   * PLAYTEST3 C1: HEARTS AND DEATH. A run has HEARTS.max hearts. Dying on the road or to a boss costs one: on the road the runner
   * rises on the spot at full health with a BOOM; a normal boss finishes the runner (BOSS_KILLS) and the player runs on as that
   * boss (TAKEOVER). The world's final boss ends the run whatever is left (FINAL_DEFEAT). No stage is ever restarted.
   * deathHoldSec: the killed pose before the 'heart' modal; shatterSec: the UI's shatter; shortShatterSec: after a boss kill
   * animation (heart_lost.short); autoResumeSec: 'heart' modal with no onEvent hook; watchdogSec: with a hook that never resumes.
   */
  const HEARTS = { max: 3, deathHoldSec: 0.9, shatterSec: 2.2, shortShatterSec: 1.2, autoResumeSec: 2.4, watchdogSec: 3.7 };
  /* C1.2: the resurrection (riseSec long; the boom at atSec, control back at controlAt) and its shockwave: the ring grows from 0 to
   * r u in sec. Then no spawns for spawnPauseSec, and the budget ramps from rampFrom to 1 over rampSec. The boom pays nothing. */
  const BOOM = { r: 1100, sec: 0.5, atSec: 0.8, riseSec: 1.4, controlAt: 1.1, invulnSec: 2.5, spawnPauseSec: 1.2, rampFrom: 0.3, rampSec: 5,
    flash: 0.35, trauma: 0.55, hitstopSec: 0.09, liftU: 26, text: 'RISE!' };
  /* C1.3: after a normal boss's kill: its rider lands and runs on (sec), then the hand-off card (texts in HANDOFF) */
  const TAKEOVER = { sec: 1.2, invulnSec: 3 };
  /* PLAYTEST2 item 11 as kept by PLAYTEST3: a beaten boss heals bossHeal of max HP; fallen enemies sometimes drop ambrosia.
   * healthDropChance(hpFrac, elite) gives the drop chance. burst: a hit of bigHitFrac or more gives bigInvulnSec of protection; a hit
   * that would kill a runner who had safeFrom or more at the start of the rolling windowSec leaves floorHp instead.
   * death: the slow motion of the fall (the times are in HEARTS). */
  const HEALTH = {
    bossHeal: 0.25,                 // the sim may move it in 0.25..0.50
    lowFrac: 0.30, warnFrac: 0.50,  // bar colours; lowFrac = JUICE.lowHp.frac
    pickup: {
      kind: 'ambrosia', healFrac: 0.14,
      enemyChance: 0.008, eliteChance: 0.20,     // per credited kill, before the low-health factor
      lowBoost: 3,                               // chance x (1 + lowBoost x (1 - hp / maxHp))
      noneAbove: 0.95,                           // never at or near full health
      perLegCap: 3, minGapSec: 12,
      pity: { hpBelow: 0.35, kills: 60 },        // this many credited kills below 35% without one: the next kill drops it
      magnetMin: 160, lifeSec: 12, blinkSec: 3, rngSalt: 0x4A11,
    },
    burst: { bigHitFrac: 0.25, bigInvulnSec: 0.9, windowSec: 1.2, safeFrom: 0.40, floorHp: 1 },
    death: { slowMult: 0.35, slowSec: 0.6 },
  };

  /*
   * PLAYTEST2 item 13: a swipe up jumps. Height z = 4 x height x u x (1 - u), u = time since take-off / airSec. Things marked `low`
   * miss while the time since take-off is in [clearFrom, clearTo]; everything else still hits (a jump gives no invulnerability).
   * cd: from take-off to the next take-off; afterDash: from a dash's start to a take-off; dashAfterLand: from landing to a dash.
   * passMaxSize: non-elite ground enemies up to this size are passed over. sector: degrees either side of straight up that jump.
   */
  const JUMP = {
    airSec: 0.50, height: 58,
    clearFrom: 0.04, clearTo: 0.46,
    cd: 0.95, afterDash: 0.60, dashAfterLand: 0.10, bufferSec: 0.20,
    steerMult: 0.7, passMaxSize: 64, landGraceSec: 0.35, landSec: 0.12,
    perfectSec: 0.25, sector: 35, shadowMin: 0.55,
    graceFix: true,                 // ROADPLAN B3: the repair of the roadblock jump (propContact; false = before it: no take-off moment got him over unhurt)
  };

  /* Runner rig and the rules for the runner taking damage (DESIGN §4.0) */
  const RUNNER_RULES = {
    height: 60, headR: 6.5, shoulderW: 16, armThick: 3, armSwingSec: 0.12,
    outline: 2, outlineColor: '#120C10', rim: 1.5,
    hitRadius: 16,
    thrallScale: 1.2, thrallDarken: 0.35, thrallDarkenTo: '#2A2433', thrallEye: '#5CF2D6', thrallEyeR: 2.5,
    invulnAfterHit: 0.4, blinkHz: 10,
    contactInterval: 0.5,           // each enemy deals contact damage at most once per 0.5 s
    bossTouchDamage: 10,            // × Dm(D)
    bossTouchKnock: 120,
    attackInstanceCap: 0.35,        // one boss attack instance deals at most 35% of max HP: roads and the default; in a boss fight
                                    // bossHitCap(leg) (BOSS_ESCALATION.hitCapByLeg) takes its place (PLAYTEST2 §4.2)
    minHitDamage: 1,
    defaultCrit: 0.05, critMult: 2,
    cooldownFloor: 0.10,            // no weapon fires faster than once per 0.10 s
    cooldownReductionCap: 0.50,     // cooldownMult = Haste × max(0.50, 1 − Σ reductions)
    vulnerabilityCap: 1.6,
    abilityKillCharge: 0.004,       // each kill adds 0.4% of the ability bar
    abilityLevelBonus: 0.05,        // ability damage × (1 + 0.05 × character level)
    lowHpFrac: 0.30, heartbeatSec: 0.8,
    firstRunMinHp: 1,               // first run ever: Alkaios cannot drop below 1 HP until the first boss is beaten
  };

  /* Statuses (DESIGN §4.0) */
  const STATUS = {
    kinds: ['burn', 'poison', 'slow', 'stun', 'charm', 'petrify', 'mark'],
    fireOrPoison: ['burn', 'poison'],
    bossIgnores: ['stun', 'charm'],
    bossSlowFactor: 0.5,            // bosses take slows at half strength
    bossPetrifyAsSlow: 0.3,         // and treat petrify as a 30% slow
    stoneFeet: { slow: 0.6, sec: 1.5, tint: '#9AA0A6' },
    pig: { color: '#F4A6B8', fleeSpeed: 200 },
  };

  /* Targeting keywords (DESIGN §4.0) */
  const TARGETING = {
    nearest: { range: 560 },
    densest: { range: 520, cell: 160 },
    random: { range: 520 },
    strongest: { range: 0 },        // 0 = anywhere on screen
    ahead: { range: 560 },
    behind: { range: 560 },        // PLAYTEST1 §1.6: kept as a key; no weapon uses it any more (the horde comes from ahead)
    self: { range: 0 },
    holdWhenNoTarget: true,         // a targeted weapon's timer holds at 0 until a target appears
  };

  /* BOSSES2 PB: section B2. One rule set for how every attack flies. Which enemies it may hit at all is its layer (WEAPON_LAYERS, canHit). */
  const AIM_RULES = {
    minAhead: 4,            // a ground target must be at least this far ahead of the runner
    minAheadAir: 90,        // a flyer in the sky nearer than this is overhead: not a target (one that has swooped down uses minAhead)
    coneDeg: 60,            // targets outside +-60 deg of straight ahead are ignored, unless within nearRange
    nearRange: 120,         // close by, anything ahead counts
    launchDeg: 55,          // no shot leaves at more than +-55 deg
    steerDeg: 60,           // a homing shot never turns past +-60 deg
    hand: { x: 14, side: 10, alt: 46 }, lyre: { x: 12, side: -8, alt: 42 },   // where throws and shots leave from
    lob: { peak: 70, minSec: 0.35, maxSec: 0.75, spin: 12 },   // thrown weapons at flyers
    rise: { peak: 12, minSec: 0.20, maxSec: 0.60 },            // arrows, bolts, orbs at flyers
    splashAir: 50,          // other flyers this close to the hit flyer can be hit too, up to the weapon's pierce
    // section B7: ground and air
    skyReach: 420,          // every aimed weapon reaches at least this far in the sky
    scoreAir: 1.25, scoreWarn: 0.6, stick: 0.85,               // auto-aim (B7.4)
    // the slide on ATTACK and SPECIAL (B7.5). SPECIAL throws once: while it could go either way it waits this long for a still thumb, this long for one on its way up
    slide: { skyPx: 40, roadPx: 24, fullPx: 96, specialWaitSec: 0.2, specialSlideSec: 0.7, noSlide: ['mirror_shield'] },
    skyLockDeg: 20, oweSec: 1.2, emptySky: { ahead: 300, alt: 110 },
    robeSky: 0.6, lyreSky: 1.6,                                // size of the robe's cloud and of the lyre's wave at flyers (B7.3)
  };
  /* BOSSES2 PB: section B7.3. 'aim' = picks one target, road or sky, and hits only that layer; 'ground' = the road only, always.
   * All 20 ATTACKs are 'aim'. An Apotheosis follows its base weapon; every ultimate is 'both'. */
  const WEAPON_LAYERS = (function () {
    const o = {};
    for (const id of ['nemean_club', 'robe_of_nessus', 'calydonian_bow', 'hecates_bolt', 'swine_wand', 'pelta_rush', 'red_thread', 'jar_of_ills', 'lyre_pulse',
      'caduceus_bolt', 'silver_arrows', 'harpe_slash', 'serpent_spit', 'owl_spear', 'ares_sword', 'sun_arrows', 'pelian_spear', 'bident_strike', 'trident_throw', 'thunderbolt_cast',
      'hoplite_javelin', 'boar_tusk_spear', 'soul_reap', 'chain_lightning', 'stone_gaze', 'swarm_of_woes', 'mirror_shield',
      'olympic_discus', 'hydra_darts', 'hunters_mark', 'echo_choir', 'borrowed_gift']) o[id] = 'aim';
    for (const id of ['centaur_blood', 'cauldron_splash', 'kykeon_goblet', 'amazon_riders', 'ghost_bull', 'skipping_song', 'stolen_cattle', 'hind_of_ceryneia', 'aegis_bash',
      'phobos_deimos', 'plague_volley', 'myrmidons', 'tidal_wave',
      'hoplon_bash', 'pyre_of_oeta', 'golden_apples', 'dragon_teeth', 'fleece_ward', 'loom_threads', 'moly_bloom', 'labrys_whirl', 'war_cry', 'corona_burst', 'dionysus_vine', 'hopes_light', 'lament']) o[id] = 'ground';
    return o;
  })();
  packIn(WEAPON_LAYERS, 'layers');
  /** Which layer an enemy is in right now. Never decided from y: a live flyer keeps its shadow's y in the road band. */
  function layerOf(e) {
    if (e.isBoss) return e.airborne > 0.5 ? 'air' : 'ground';          // only Medea's Drakon; the same test as core's bossAirborne
    return e.flying && !e.diving ? 'air' : 'ground';
  }
  /** The one function that decides whether an attack can hit an enemy. follow: uid of the flyer a sky throw is flying to. */
  function canHit(layer, e, follow) {
    return layer === 'both' || layer === layerOf(e) || (follow != null && follow === e.uid);
  }
  /** Section B2: is enemy e in front of the runner (or Shade) o who owns the attack, so that it may be aimed at? The duel boss always is. */
  function isAhead(o, e) {
    if (e.isBoss || !o) return true;
    const dx = e.x - o.x, dy = e.y - o.y, A = AIM_RULES;
    if (dx < (layerOf(e) === 'air' ? A.minAheadAir : A.minAhead)) return false;
    return Math.abs(dy) <= dx * Math.tan(A.coneDeg * Math.PI / 180) || Math.hypot(dx, dy) <= A.nearRange;
  }

  /* Weapon archetypes and their boss multiplier (DESIGN §4.0) */
  const ARCHETYPES = ['straight', 'homing', 'boomerang', 'ricochet', 'lob', 'zone', 'burst', 'orbit', 'pulse',
    'aura', 'sweep', 'summon', 'tether', 'cone', 'strip', 'radial', 'mark', 'special'];
  const AREA_BOSS_MULT = 1.5;

  /* Slots (DESIGN §4.0). Slot colours are for icon discs (DESIGN §14.7 names a slot-coloured disc, no colours). */
  const SLOTS = {
    order: ['A', 'B', 'C', 'D'],
    A: { id: 'A', role: 'signature, main damage', budget: 28, color: '#E0A040' },
    B: { id: 'B', role: 'second damage, usually single target or line', budget: 22, color: '#49A3FF' },
    C: { id: 'C', role: 'area or rear cover', budget: 20, color: '#6BE36B' },
    D: { id: 'D', role: 'defence, sustain or utility', budget: 14, color: '#B36BFF' },
    levelTargets: [0, 1.00, 1.30, 1.65, 2.05, 2.50],   // f(L) for L0..L5; never applied in code
    apotheosisTarget: 1.6,
    balanceBand: 0.12,
  };

  /* ------------------------------------------------------------------ */
  /* Formula helpers                                                    */
  /* ------------------------------------------------------------------ */

  /** Depth scale of anything on the road by its ground y (DESIGN §3.2). */
  function depthScale(y) {
    return VIEW.depthScaleMin + VIEW.depthScaleRange * (num(y, 405) - VIEW.roadTop) / (VIEW.roadBottom - VIEW.roadTop);
  }

  /**
   * The sim view for a canvas CSS box. RESTYLE D2: the sim is fixed at 960 x 540 on every screen and never changes
   * shape; only the camera (G.CAM, js/cam.js) adapts to the screen. Returns
   * {w:960, h:540, scale:1, originY:0, offsetX:0, offsetY:0, letterbox:false, pillarbox:false, aspect, cssW, cssH}.
   * scale/offsets are kept for old readers only; nothing maps world units to CSS px with them any more.
   */
  function computeView(cssW, cssH) {
    cssW = Math.max(1, num(cssW, 960));
    cssH = Math.max(1, num(cssH, 540));
    return { w: 960, h: 540, scale: 1, originY: 0, offsetX: 0, offsetY: 0, letterbox: false, pillarbox: false, aspect: cssW / cssH, cssW, cssH };
  }

  /** Scale for "holds N u behind/ahead" offsets on narrow views (DESIGN §6). */
  function holdOffsetScale(viewW) { return Math.max(0.6, num(viewW, 960) / 960); }

  /** Road length before the boss, metres (DESIGN §2.2, §8.1). leg is 1-based. */
  function legLength(leg, firstRunEver) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    if (firstRunEver && n === 1) return ROAD.firstRunLeg1;
    return Math.min(2600, 1400 + 200 * (n - 1));
  }
  /** Road speed v(n), m/s (DESIGN §8.1). */
  function roadSpeed(leg) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    return Math.min(18, 12 + 0.5 * (n - 1));
  }
  /** Road layer scroll speed, u/s. */
  function scrollSpeed(leg) { return roadSpeed(leg) * VIEW.unitsPerMetre; }

  /** Enemy HP scale H(D), D in km (DESIGN §15.2). */
  //  Balance pass (DESIGN §15.2, §18): the square term was 0.06; at 0.03 the horde (and boss HP) grows slower than
  //  before, so a fresh-save runner can still clear the road at legs 3 to 5.
  function H(Dkm) { const d = Math.max(0, num(Dkm, 0)); return 1 + 0.6 * d + 0.03 * d * d; }
  /** Enemy damage scale Dm(D) = min(3.5, 1 + 0.02D). Balance pass: the slope was 0.10, but the runner's max HP does
   *  not grow with D, so road hits outgrew every runner by leg 3 (DESIGN §15.2, §18). Bosses get their own per-leg
   *  multiplier on top (bossDamageMult, BOSS_FAIR). */
  // Fixer (verify6): x 1.25, as enemies now come from ahead and more are killed before they touch the runner; this brings
  //  the road damage and the boss-2/3 win rates back toward the pre-PLAYTEST1 gate (polish_balance_sim, 24 seeds).
  const ENEMY_DMG_MULT = 1.25;
  function Dm(Dkm) { const d = Math.max(0, num(Dkm, 0)); return ENEMY_DMG_MULT * Math.min(3.5, 1 + 0.02 * d); }
  /** Enemy speed scale Sp(D). */
  function Sp(Dkm) { const d = Math.max(0, num(Dkm, 0)); return Math.min(1.4, 1 + 0.02 * d); }
  /** Drachma value scale, 1 + 0.1D (was 0.2D until the run-10 economy pass, DESIGN §11.7). */
  //  PLAYTEST1 §1.10 (integrator): x 0.82, as more of the drops ahead are now picked up.
  //  Fixer (verify6): x 0.80, as runs now last longer (econ assert 7: 3 x trainCostTotal / income >= 6).
  function coinScale(Dkm) { return 0.80 * (1 + 0.1 * Math.max(0, num(Dkm, 0))); }
  /** XP value scale, 1 + 0.1D. */
  //  Balance pass: 1 + 0.16D (was 0.1D), so the thinner horde of the lower budget slope still pays the same XP.
  function xpScale(Dkm) { return 1 + 0.16 * Math.max(0, num(Dkm, 0)); }
  /** Director budget points per second B(D, n) (DESIGN §15.3). */
  function budgetRate(Dkm, leg) {
    const d = Math.max(0, num(Dkm, 0));
    const n = Math.max(1, Math.floor(num(leg, 1)));
    // balance pass (DESIGN §15.3, §18): was 1 + 0.30 D^0.9 + 0.15 (n − 1)
    return 1.0 + 0.18 * Math.pow(d, 0.9) + 0.10 * (n - 1);
  }
  /** Grave-touched chance per eligible regular spawn E(D) (DESIGN §15.5). */
  function eliteChance(Dkm) { return Math.min(0.25, 0.02 + 0.015 * Math.max(0, num(Dkm, 0))); }

  /**
   * CONTRACT's difficulty(distance, leg): distance in METRES (as world.distance), leg 1-based.
   * Returns world.difficulty: {hp, damage, speed, budget} plus coin, xp, elite and Dkm.
   * WORLDS B.5: worldId scales hp, damage and speed (diff.foeHp, foeDmg, foeSpeed) for hazards and summons. budget stays unscaled:
   * core applies diff.budget itself. No worldId: the first world's numbers.
   */
  function difficulty(distanceM, leg, worldId) {
    const Dkm = Math.max(0, num(distanceM, 0)) / 1000;
    return {
      hp: H(Dkm) * worldDiff(worldId, 'foeHp'), damage: Dm(Dkm) * worldDiff(worldId, 'foeDmg'), speed: Sp(Dkm) * worldDiff(worldId, 'foeSpeed'), budget: budgetRate(Dkm, leg),
      coin: coinScale(Dkm), xp: xpScale(Dkm), elite: eliteChance(Dkm), Dkm,
    };
  }

  /** Spawn weight of an enemy type at D km (0 while locked) (DESIGN §15.4). WORLDS B.3: in a world with a roster only its enemies
   *  have a weight, with the roster's numbers ({from, weight, perKm, limit}); a worldOnly enemy has none anywhere else. */
  function spawnWeight(enemyId, Dkm, worldId) {
    const e = ENEMIES[enemyId];
    if (!e || !e.spawn) return 0;
    const roster = worldOf(worldId).roster;
    const s = roster ? (Object.prototype.hasOwnProperty.call(roster, enemyId) ? roster[enemyId] : null) : e.spawn;
    if (!s) return 0;
    const from = roster ? s.from : e.minDist;
    const dM = Math.max(0, num(Dkm, 0)) * 1000;
    if (dM < from) return 0;
    const km = (dM - from) / 1000;
    const w = s.weight + s.perKm * km;
    return s.perKm < 0 ? Math.max(s.limit, w) : Math.min(s.limit, w);
  }
  /** Spawn weights of every unlocked type at D km: {enemyId: weight}. With a worldId: that world's roster, if it has one. */
  function spawnWeights(Dkm, worldId) {
    const out = {}, roster = worldOf(worldId).roster;
    for (const id of roster ? Object.keys(roster) : SPAWN.table) { const w = spawnWeight(id, Dkm, worldId); if (w > 0) out[id] = w; }
    return out;
  }

  /** Stars for leg n: legs 6-10 Star 1, 11-15 Star 2 ... (DESIGN §7.11). */
  function bossStars(leg) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    return n >= STARS.firstLeg ? Math.floor((n - 1) / STARS.legsPerStar) : 0;
  }
  /** base(n) = min(cap, base + perLeg × (n − 1)) (DESIGN §7.1). */
  function bossBaseHp(leg) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    return Math.min(BOSS_HP.cap, BOSS_HP.base + BOSS_HP.perLeg * (n - 1));
  }
  /** Temple boss-HP factor from the save's Temple levels {upgradeId: level} (DESIGN §7.1). 1 with no upgrades.
   *  Up to templeKnee levels of the templeRows (Whetstone, Bronze Heart, Laurels of Olympus): 1 + 0.06 per level,
   *  so 1.6 at 10 levels as before; past the knee + 0.045 per level, to templeCap 2.6 (balance pass: a full Temple
   *  with Laurels melted early bosses in under 15 s at the old 1.6 cap). */
  function bossHpTempleMult(upgradeLevels) {
    const lv = upgradeLevels || {};
    let sum = 0;
    for (const id of BOSS_HP.templeRows) sum += Math.max(0, num(lv[id], 0));
    const k = BOSS_HP.templeKnee;
    const f = 1 + BOSS_HP.templePerLevel * Math.min(sum, k) + BOSS_HP.templePerLevelPastKnee * Math.max(0, sum - k);
    return Math.min(BOSS_HP.templeCap, f);
  }
  /** The Temple factor of the current save (G.UI.getSave), 1 when there is no UI or save (node self-tests). */
  function currentBossHpTempleMult() {
    try {
      const ui = window.G && window.G.UI;
      const get = ui && (typeof ui.getSave === 'function' ? ui.getSave : (ui.debug && typeof ui.debug.getSave === 'function' ? ui.debug.getSave : null));
      const sv = get ? get() : null;
      return sv && sv.upgrades ? bossHpTempleMult(sv.upgrades) : 1;
    } catch (err) { return 1; }
  }
  /** PLAYTEST2 I12.4: the HP share of the boss's position in the run (BOSS_HP.posMult; the last entry for later positions). */
  function bossPosMult(n) {
    const t = BOSS_HP.posMult, i = Math.max(1, Math.floor(num(n, 1)));
    return Array.isArray(t) && t.length ? num(t[Math.min(i, t.length) - 1], 1) : 1;
  }
  /** Boss HP = base(n) × posMult(n) × H(D) × hpMult × (1 + perStar × stars) × templeMult; D in km at arrival.
   *  templeMult: RunConfig.stats.bossHpTemple; left out, it is read from the current save (1 without one). */
  function bossHp(leg, Dkm, hpMult, stars, templeMult) {
    const st = stars === undefined || stars === null ? bossStars(leg) : Math.max(0, num(stars, 0));
    const tm = templeMult === undefined || templeMult === null ? currentBossHpTempleMult() : Math.max(1, num(templeMult, 1));
    return bossBaseHp(leg) * bossPosMult(leg) * H(Dkm) * num(hpMult, 1) * (1 + BOSS_HP.perStar * st) * tm;
  }
  /** hpMult of a boss, with the first-run mercy for Deianira (DESIGN §2.2). */
  function bossHpMult(bossId, firstRunEver) {
    const b = BOSSES[bossId];
    if (!b) return 1;
    return b.hpMult * (firstRunEver && bossId === BOSS_BAG.firstRunOpener ? FIRST_RUN.deianiraHpMult : 1);
  }
  /** Balance pass (DESIGN §7.1 "Fair fights"): the boss's damage multiplier on top of Dm(D), by leg (the last entry of
   *  BOSS_FAIR.damageByLeg holds for every later leg) and by boss. foes.js applies it once when the boss spawns. */
  function bossDamageMult(leg, bossId) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    const t = BOSS_FAIR.damageByLeg;
    const byLeg = t.length ? num(t[Math.min(n, t.length) - 1], 1) : 1;
    return byLeg * num(BOSS_FAIR.damageByBoss[bossId], 1);
  }
  /** PLAYTEST2 §4.2: the duel's boss damage multiplier on top of Dm(D): DUEL.damageByLeg[leg]; past the table the last entry
   *  × DUEL.damagePerLegAfter per extra leg (so every later boss still hits harder); × BOSS_FAIR.damageByBoss. */
  function duelDamageMult(leg, bossId) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    const t = DUEL.damageByLeg;
    let k = 1;
    if (Array.isArray(t) && t.length) {
      k = num(t[Math.min(n, t.length) - 1], 1);
      if (n > t.length) k *= Math.pow(num(DUEL.damagePerLegAfter, 1), n - t.length);
    }
    // PLAYTEST3 C3.2: a boss may carry its own dmgMult (the final bosses' tuning knob; 1 for the rest)
    return k * num(BOSS_FAIR.damageByBoss[bossId], 1) * num(BOSSES[bossId] && BOSSES[bossId].dmgMult, 1);
  }
  /** PLAYTEST2 §4.2: the largest share of max HP one boss attack instance may take on this leg (last entry for later legs). */
  function bossHitCap(leg) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    const t = BOSS_ESCALATION.hitCapByLeg;
    return Array.isArray(t) && t.length ? num(t[Math.min(n, t.length) - 1], RUNNER_RULES.attackInstanceCap) : RUNNER_RULES.attackInstanceCap;
  }
  /** Share of the HP the road took that comes back when a boss arrives (0 to 1), by leg (last entry for later legs). */
  function bossArrivalHeal(leg) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    const t = BOSS_FAIR.arrivalHealByLeg;
    return t.length ? Math.max(0, Math.min(1, num(t[Math.min(n, t.length) - 1], 0))) : 0;
  }
  /** Boss drachmae: min(80, 40 + 10(n−1)) × (1 + 0.1D) × Hero's Ransom (DESIGN §7.1, §11.2). */
  function bossCoins(leg, Dkm, bossCoinMult) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    return Math.min(80, 40 + 10 * (n - 1)) * (1 + 0.1 * Math.max(0, num(Dkm, 0))) * num(bossCoinMult, 1);
  }
  /** Boss XP, 40 × n, dropped in large shards. */
  function bossXp(leg) { return 40 * Math.max(1, Math.floor(num(leg, 1))); }
  /** Freeing bonus 25 × n (× Chain Bounty × Hero's Ransom, applied by the caller). */
  function freeingBonus(leg) { return 25 * Math.max(1, Math.floor(num(leg, 1))); }
  /** Boss draw and hit scale k. RESTYLE §6.2: always 1, because the camera (G.CAM, CAMERA.bossBoost) handles size;
   *  BOSS_RULES.narrowWidth/narrowScale are dead data (the sim is always 960 wide). */
  function bossDrawScale(viewW) { return 1; }
  /** Boss hit radius at scale k. */
  function bossRadius(bossId, k) {
    const b = BOSSES[bossId];
    return (b ? b.radius : 60) * num(k, 1);
  }
  /** The mount's road hold x (DESIGN §7.1; the Drakon's clamp §7.5). */
  function bossHoldX(runnerX, viewW, bossId) {
    const w = num(viewW, 960);
    const k = bossDrawScale(w);
    const b = BOSSES[bossId];
    const size = b ? b.size : 200;
    const x = num(runnerX, 0.5 * w) + BOSS_RULES.holdOffset;
    let lo, hi;
    const edge = num(BOSS_RULES.holdRightMargin, 8);
    if (b && b.holdClamp === 'drakon') {
      // the tail tip (130 × k behind) stays 20 u right of the runner's box; its chest and spread wings (frontReach × k ahead) stay in view
      lo = 0.55 * w + 20 + num(b.tailReach, 130) * k; hi = w - num(b.frontReach, 125) * k - edge;
    } else {
      // the drawn mount reaches up to about 0.66 × size × k right of its ground point (the boar's tusks, the jar's handles):
      // keep all of it inside the right edge
      lo = 0.55 * w + 0.3 * size * k + 20; hi = w - num(BOSS_RULES.holdRightFrac, 0.66) * size * k - edge;
    }
    if (hi < lo) hi = lo;
    return clamp(x, lo, hi);
  }
  /** The Drakon's airborne idle x range (DESIGN §7.5): [0.70w, min(0.85w, w − half its air-drawn wingspan − 10)],
   *  so the spread wings stay inside the right edge (the upper bound never drops below 0.70w). */
  function drakonAirX(runnerX, viewW) {
    const w = num(viewW, 960);
    const B = BOSSES.medea, A = (B && B.air) || {};
    const span = num(B && B.wingspan, 320) * bossDrawScale(w) * num(A.drawScale, 0.82);
    const lo = num(A.xMinFrac, 0.70) * w;
    let hi = Math.min(num(A.xMaxFrac, 0.85) * w, w - 0.5 * span - num(A.edgeMargin, 10));
    if (hi < lo) hi = lo;
    return clamp(num(runnerX, 0.5 * w) + BOSS_RULES.holdOffset, lo, hi);
  }
  /** DUEL §3.2: the boss's hold x while R.duel.on: clamp(r.x + DUEL.range, 0.30·w, w − 0.3·size). */
  function duelHoldX(runnerX, viewW, bossId) {
    const w = num(viewW, 960);
    const b = BOSSES[bossId];
    const size = b ? b.size : 200;
    const lo = 0.30 * w, hi = Math.max(lo, w - 0.3 * size * bossDrawScale(w));
    return clamp(num(runnerX, 0.3 * w) + DUEL.range, lo, hi);
  }
  /** DUEL §3.8: the Drakon's airborne duel x (she hovers DUEL.airRange ahead of the runner, inside the view). */
  function duelAirX(runnerX, viewW) {
    const w = num(viewW, 960);
    return clamp(num(runnerX, 0.3 * w) + DUEL.airRange, 0.30 * w, w - 0.5 * num(BOSSES.medea && BOSSES.medea.wingspan, 320) * 0.82 - 10);
  }
  /** DUEL §3.4: the boss's poise bar size at a leg after `breaks` breaks:
   *  base × byLeg[min(leg, 5) − 1] × min(breakGrowthCap, breakGrowth^breaks). */
  function poiseMax(leg, breaks) {
    const P = DUEL.poise;
    const li = clamp(Math.floor(num(leg, 1)), 1, P.byLeg.length) - 1;
    const g = Math.min(P.breakGrowthCap, Math.pow(P.breakGrowth, Math.max(0, Math.floor(num(breaks, 0)))));
    return P.base * P.byLeg[li] * g;
  }
  /** DUEL §4.6: gacha power of the runner who will fight: (1 + starDmg·stars) × attack relic damageMult × (1 + refineDmg·refine);
   *  1 with nothing equipped. */
  function gachaPower(stars, relicDamageMult, refine) {
    const d = GACHA.dupes;
    const st = clamp(Math.floor(num(stars, 0)), 0, d.starCap);
    const rf = clamp(Math.floor(num(refine, 0)), 0, d.refineCap);
    return (1 + d.starDmg * st) * Math.max(0, num(relicDamageMult, 1)) * (1 + d.refineDmg * rf);
  }
  /** DUEL §4.6: boss HP multiplier from gacha power: min(cap, 1 + fold × (power − 1)), never below 1. */
  function gachaHpMult(power) {
    const g = DUEL.gachaHp;
    return clamp(1 + g.fold * (num(power, 1) - 1), 1, g.cap);
  }
  /** DUEL §4.2: chance that pull n since the last Legendary is Legendary (base below softFrom; linear to exactly 1 at hard). */
  function legendaryChance(n) {
    const p = GACHA.pity, base = GACHA.rarities.legendary.chance;
    const k = Math.floor(num(n, 1));
    if (k < p.softFrom) return base;
    if (k >= p.hard) return 1;
    return base + (k - (p.softFrom - 1)) * (1 - base) / (p.hard - (p.softFrom - 1));
  }
  /** Twin Sweep: length of the second telegraph, s (DESIGN §7.5). */
  function twinSweepSecondTelegraph(runnerMove) {
    return Math.min(2.0, Math.max(1.0, 150 / Math.max(1, num(runnerMove, 200))));
  }
  /** Milestone stele drachmae, 10 × (1 + 0.1D) (DESIGN §8.2). */
  function milestoneCoins(Dkm) { return ROAD.milestoneCoins * coinScale(Dkm); }

  /** XP to the next level from level L (DESIGN §10.1). */
  function xpToNext(L) {
    const l = Math.max(1, Math.floor(num(L, 1)));
    return Math.round(XP.curve.a + XP.curve.b * l + XP.curve.c * l * l);
  }
  /** Cumulative XP needed to reach level L from level 1. */
  function xpForLevel(L) {
    let t = 0;
    const l = Math.max(1, Math.floor(num(L, 1)));
    for (let k = 1; k < l; k++) t += xpToNext(k);
    return t;
  }

  /** Rarity odds for a card with Luck and character level (DESIGN §10.3). Returns {common, rare, epic, legendary}. */
  function rarityOdds(luck, charLevel) {
    const L = Math.max(0, num(luck, 0));
    let rare = RARITY.rare.odds + RARITY.luckShift.rare * L;
    let epic = RARITY.epic.odds + RARITY.luckShift.epic * L;
    let legendary = RARITY.legendary.odds + RARITY.luckShift.legendary * L;
    if (num(charLevel, 1) < RARITY.legendary.minCharLevel) legendary = 0;
    let common = 1 - rare - epic - legendary;
    if (common < 0) {
      const s = rare + epic + legendary;
      rare /= s; epic /= s; legendary /= s; common = 0;
    }
    return { common, rare, epic, legendary };
  }
  /** Rolls a rarity id with a random number r in [0,1); floor is a minimum rarity id (e.g. 'rare'). */
  function rollRarity(r, luck, charLevel, floor) {
    const o = rarityOdds(luck, charLevel);
    const x = clamp(num(r, Math.random()), 0, 0.999999);
    let id = 'common', acc = 0;
    for (const k of RARITY.order) { acc += o[k]; if (x < acc) { id = k; break; } }
    if (floor && RARITY.order.indexOf(floor) > RARITY.order.indexOf(id)) id = floor;
    return id;
  }

  /** Temple and Oath cost of the next level: round(base × growth^level), level = current level (DESIGN §11.3). */
  function costOf(upgradeId, level) {
    const u = UPGRADES[upgradeId];
    if (!u) return Infinity;
    const l = Math.max(0, Math.floor(num(level, 0)));
    if (l >= u.maxLevel) return Infinity;
    return Math.round(u.baseCost * Math.pow(u.costGrowth, l));
  }
  /** Full-row cost of a finite row: base × (growth^max − 1) / (growth − 1). */
  function rowCost(upgradeId) {
    const u = UPGRADES[upgradeId];
    if (!u || u.endless) return Infinity;
    return u.baseCost * (Math.pow(u.costGrowth, u.maxLevel) - 1) / (u.costGrowth - 1);
  }
  /** Is Laurels of Olympus unlocked? (the first 10 rows all at L5 or more) */
  function laurelsUnlocked(upgradeLevels) {
    const lv = upgradeLevels || {};
    const u = UPGRADES.laurels_of_olympus;
    return u.unlock.rows.every(id => num(lv[id], 0) >= u.unlock.level);
  }
  /** Can this upgrade be bought now? (max level, Laurels unlock, Oaths need the runner met) */
  function canBuyUpgrade(upgradeId, upgradeLevels, metRunners) {
    const u = UPGRADES[upgradeId];
    if (!u) return false;
    const lv = num((upgradeLevels || {})[upgradeId], 0);
    if (lv >= u.maxLevel) return false;
    if (u.unlock && !laurelsUnlocked(upgradeLevels)) return false;
    if (u.runner && (metRunners || []).indexOf(u.runner) < 0) return false;
    return true;
  }
  /** Total effect value of a Temple row at a level (effectPerLevel × level). */
  function upgradeEffect(upgradeId, level) {
    const u = UPGRADES[upgradeId];
    if (!u) return 0;
    return u.effectPerLevel * Math.max(0, num(level, 0));
  }
  /** What a Temple row gives in all at a level, in plain words (PLAIN.templeNow), e.g. "12% more health" (DESIGN §12.11 "now → next").
   *  '' = nothing yet (level 0 of a row that starts from nothing): the screen then says only what the next level gives. */
  function upgradeEffectText(upgradeId, level) {
    const u = UPGRADES[upgradeId];
    if (!u) return '';
    const l = Math.max(0, num(level, 0));
    if (u.runner) return l <= 0 ? 'none' : OATH_LEVELS.slice(0, l).map(o => o.name).join(' + ');
    const v = u.effectPerLevel * l;
    const pct = x => Math.round(x * 1000) / 10;
    const say = n => fmt(PLAIN.templeNow[upgradeId] || '{n}', { n });
    switch (upgradeId) {   // the rows that start from something, so level 0 has a figure too
      case 'favour_of_tyche': { const o = rarityOdds(v, 99); return say(pct(1 - o.common)); }
      case 'oracle_reroll': return say(LEVELUP.baseRerolls + v);
      case 'victors_laurel': return say(1 + v);
      case 'shade_bond': return say(pct(Math.min(SHADES.damageMax, SHADES.damageBase + v)));
    }
    if (l <= 0) return '';
    switch (u.format) {
      case 'pct': case 'pctNeg': case 'laurels': return say(pct(v));
      case 'regen': return say(round2(v * 60));
      case 'treasury': return pct(v) + '% faster, ' + l + (l === 1 ? ' more hour' : ' more hours');
      default: return upgradeId === 'breath_of_asclepius' && l > 1 ? 'Twice each run' : say(round2(v));
    }
  }
  const IN_ALL = /\d+%|every|times as far|twice as far/;
  /** The lines to read for going from a level (0 = not held yet) to another, of a weapon or a blessing: every level on the way, because an Epic or
   *  a Mythic card gives two. A blessing's line with a figure like these in it counts everything so far, so the last one stands alone (PLAIN). */
  function levelLines(id, from, to) {
    const w = WEAPONS[id], all = ((w || BLESSINGS[id] || {}).levelText || []).slice(Math.max(0, num(from, 0)), num(to, 0)).filter((t, i, a) => t && a.indexOf(t) === i), last = all[all.length - 1];
    return !w && last && IN_ALL.test(last) ? [last] : all;
  }
  /** Oath cost for the next level (same formula as the Temple). */
  function oathCost(level) {
    const l = Math.max(0, Math.floor(num(level, 0)));
    if (l >= OATH.maxLevel) return Infinity;
    return Math.round(OATH.baseCost * Math.pow(OATH.costGrowth, l));
  }
  /** Cumulative Oath effects for a runner at an Oath level (DESIGN §11.4). */
  function oathEffects(runnerId, level) {
    const l = clamp(Math.floor(num(level, 0)), 0, OATH.maxLevel);
    void runnerId;
    const out = { maxHpMult: 1, slotABonus: 0, alkaiosStartLevel: 1, damageBonus: 0, abilityChargeMult: 1, shadeDamageMult: 1 };
    if (l >= 1) out.maxHpMult = 1 + OATH_LEVELS[0].maxHpBonus;
    // DUEL §4.6: alkaiosStartLevel (key kept) applies to the chosen START runner's slot A, whoever that is; core only reads it at
    // run start for the start runner (it passes that runner here), so the old runnerId === FIRST_RUNNER test is gone
    if (l >= 2) { out.slotABonus = OATH_LEVELS[1].slotABonus; out.alkaiosStartLevel = OATH_LEVELS[1].alkaiosStartLevel; }
    if (l >= 3) { out.damageBonus = OATH_LEVELS[2].damageBonus; out.abilityChargeMult = OATH_LEVELS[2].abilityChargeMult; out.shadeDamageMult = OATH_LEVELS[2].shadeDamageMult; }
    return out;
  }

  /**
   * RunConfig.stats from the save's Temple levels {upgradeId: level} (CONTRACT RunConfig, DESIGN §11.3).
   * Multipliers are 1-based; damageMult enters the damage-bonus sum as (damageMult − 1), cooldownMult
   * enters the reduction sum as (1 − cooldownMult) (DESIGN §4.0 Stacking).
   */
  function runConfigStats(upgradeLevels) {
    const lv = upgradeLevels || {};
    const L = id => Math.max(0, num(lv[id], 0));
    const laur = L('laurels_of_olympus');
    const magnet = 1 + 0.10 * L('lodestone');
    return {
      maxHpMult: 1 + 0.06 * L('bronze_heart') + 0.03 * laur,
      damageMult: 1 + 0.05 * L('whetstone') + 0.03 * laur,
      speedMult: 1 + 0.04 * L('sun_axle'),
      cooldownMult: 1 - 0.03 * L('sundial_of_delos'),
      areaMult: 1 + 0.04 * L('forge_bellows'),
      xpMult: 1 + 0.06 * L('owl_of_athena'),
      coinMult: 1 + 0.05 * L('purse_of_hermes'),
      magnet, magnetMult: magnet,
      armor: L('bronze_plating'),
      regen: 0.3 + 0.15 * L('spring_of_hebe'),                   // 0.3 HP/s base for everyone (balance pass, DESIGN §18)
      luck: 5 * L('favour_of_tyche'),
      rerolls: LEVELUP.baseRerolls + L('oracle_reroll'),          // rerolls at run start (2 + Oracle)
      startLevel: 1 + L('victors_laurel'),
      revives: L('breath_of_asclepius'),
      bossCoinMult: 1 + 0.10 * L('heros_ransom'),
      shadeMult: Math.min(SHADES.damageMax, SHADES.damageBase + SHADES.damagePerBond * L('shade_bond')),
      offline: L('treasury_of_delphi'),
      bossHpTemple: bossHpTempleMult(lv),                         // boss HP factor, passed to bossHp (DESIGN §7.1)
    };
  }

  /** Cumulative in-run effect of a blessing at a level (DESIGN §10.4). Keys are the RunConfig/world stat names. */
  function blessingEffect(blessingId, level) {
    const b = BLESSINGS[blessingId];
    const l = clamp(Math.floor(num(level, 0)), 0, b ? b.maxLevel : 5);
    const out = {};
    if (!b || l <= 0) return out;
    for (const k in b.effect) out[k] = round2(b.effect[k] * l * 1000) / 1000;
    if (b.atLevels) {
      for (const k in b.atLevels) out[k] = b.atLevels[k].filter(x => x <= l).length;
    }
    if (b.at5 && l >= 5) Object.assign(out, b.at5);
    return out;
  }

  /** Final stats of a weapon at a level, with the Apotheosis merged in when evolved. Returns a fresh object. */
  function weaponStats(weaponId, level, evolved) {
    let w = WEAPONS[weaponId];
    if (!w && EVOLUTIONS[weaponId]) { w = WEAPONS[EVOLUTIONS[weaponId].base]; evolved = true; }
    if (!w) return null;
    const l = clamp(Math.floor(num(level, 1)), 1, w.maxLevel);
    const s = Object.assign({}, w.levels[l - 1]);
    if (evolved && w.evolution) {
      Object.assign(s, w.levels[w.maxLevel - 1], w.evolution.stats);
      s.evolved = 1;
      s.params = JSON.parse(JSON.stringify(w.evolution.params || {}));
    }
    return s;
  }

  /** Fate's Momentum damage bonus after t Turnings (DESIGN §5.1). */
  function momentum(turnings) { return Math.min(HANDOFF.momentumMax, HANDOFF.momentumPerTurning * Math.max(0, num(turnings, 0))); }
  /** Chain Bounty drachma multiplier after t Turnings, uncapped. */
  function chainBounty(turnings) { return 1 + HANDOFF.chainBountyPerTurning * Math.max(0, num(turnings, 0)); }
  /** A Shade's damage multiplier (DESIGN §5.5, §11.4 Oath III doubles it). */
  function shadeMult(shadeBondLevel, oathLevelOfShade) {
    let m = Math.min(SHADES.damageMax, SHADES.damageBase + SHADES.damagePerBond * Math.max(0, num(shadeBondLevel, 0)));
    if (num(oathLevelOfShade, 0) >= 3) m *= OATH_LEVELS[2].shadeDamageMult;
    return m;
  }
  /** damageMult = Might × (1 + Σ percentage damage bonuses) (DESIGN §4.0). */
  function stackDamageMult(might, bonusSum) { return num(might, 1) * (1 + num(bonusSum, 0)); }
  /** cooldownMult = Haste × max(0.50, 1 − Σ percentage cooldown reductions) (DESIGN §4.0). */
  function stackCooldownMult(haste, reductionSum) {
    return num(haste, 1) * Math.max(1 - RUNNER_RULES.cooldownReductionCap, 1 - num(reductionSum, 0));
  }
  /** Vulnerability: multiply the largest of each kind, capped at ×1.6. kinds: {kindId: bonus fraction} */
  function vulnerabilityMult(kinds) {
    let m = 1;
    for (const k in kinds || {}) m *= 1 + Math.max(0, num(kinds[k], 0));
    return Math.min(RUNNER_RULES.vulnerabilityCap, m);
  }
  /** Ability damage scale by character level (DESIGN §3.6). */
  function abilityDamageMult(charLevel) { return 1 + RUNNER_RULES.abilityLevelBonus * Math.max(0, num(charLevel, 1)); }
  /** Effective weapon cooldown after every multiplier, never below 0.10 s. */
  function effectiveCooldown(baseCd, cooldownMult) { return Math.max(RUNNER_RULES.cooldownFloor, num(baseCd, 1) * num(cooldownMult, 1)); }

  /** recentOPM: median over the last 5 runs of drachmae ÷ max(3, minutes) (DESIGN §11.6). runs: [{drachmae, minutes}] */
  function recentOPM(runs) {
    const list = (runs || []).slice(-OFFLINE.recentRuns)
      .map(r => num(r && r.drachmae, 0) / Math.max(OFFLINE.minRunMinutes, num(r && r.minutes, 0)))
      .sort((a, b) => a - b);
    if (!list.length) return 0;
    const m = list.length >> 1;
    return list.length % 2 ? list[m] : (list[m - 1] + list[m]) / 2;
  }
  /** Offering Bowl rate per minute. */
  function offlineRate(runs, treasuryLevel, runnersMet) {
    return OFFLINE.opmFactor * recentOPM(runs) * (1 + OFFLINE.treasuryRate * Math.max(0, num(treasuryLevel, 0)))
      + OFFLINE.perRunnerMet * Math.max(0, num(runnersMet, 0));
  }
  /** Bowl cap in minutes: 240 + 60 × treasury. */
  function offlineCapMinutes(treasuryLevel) { return OFFLINE.capBaseMinutes + OFFLINE.capPerTreasuryMinutes * Math.max(0, num(treasuryLevel, 0)); }
  /** Bowl cap in drachmae. */
  function offlineCap(runs, treasuryLevel, runnersMet) { return offlineCapMinutes(treasuryLevel) * offlineRate(runs, treasuryLevel, runnersMet); }
  /**
   * Drachmae to add to the bowl for time away. minutesAway < 0 (clock went back) or under 2 min when
   * closed gives 0. live = true for live filling on menus (no 2-minute minimum).
   */
  function offlineCredit(minutesAway, pending, rate, cap, live) {
    const m = num(minutesAway, 0);
    if (m <= 0) return 0;
    if (!live && m < OFFLINE.minAwayMinutes) return 0;
    return Math.max(0, Math.min(num(cap, 0) - num(pending, 0), num(rate, 0) * m));
  }

  /** Run music tempo, 120 + 3(n − 1) bpm, cap 150 (DESIGN §13.6). */
  function runBpm(leg) { return Math.min(MUSIC.tracks.run.bpmCap, MUSIC.tracks.run.bpm + MUSIC.tracks.run.bpmPerLeg * (Math.max(1, num(leg, 1)) - 1)); }
  /** Biome of leg n: biome (n − 1) mod 6 (DESIGN §8.3). Returns the biome object. */
  function biomeForLeg(leg) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    return BIOMES[(n - 1) % CYCLE_BIOMES];
  }
  /** Biome cycle of leg n: 1 for legs 1-6, 2 (Night) for 7-12, 3+ (Eclipse) after. */
  function biomeCycle(leg) { return Math.floor((Math.max(1, Math.floor(num(leg, 1))) - 1) / CYCLE_BIOMES) + 1; }
  /** The overlay for a cycle: null, OVERLAYS.night or OVERLAYS.eclipse. */
  function overlayForLeg(leg) {
    const c = biomeCycle(leg);
    return c >= OVERLAYS.eclipse.fromCycle ? OVERLAYS.eclipse : c >= OVERLAYS.night.fromCycle ? OVERLAYS.night : null;
  }

  /** "Take drachmae instead of a card": 20 × n (DESIGN §10.2). */
  function takeCoins(leg) { return LEVELUP.takeCoinsPerLeg * Math.max(1, num(leg, 1)); }
  /** Drachma Pouch filler: 25 × n. */
  function pouchCoins(leg) { return LEVELUP.fillers.coins.perLeg * Math.max(1, num(leg, 1)); }

  /** Seeded mulberry32 RNG (DESIGN §5.6). Returns a function giving 0..1; .get() and .set(v) read and put back its one number of
   *  state (RESUME: a run picked up again goes on with the same stream). */
  function makeRng(seed) {
    let a = (num(seed, 1) >>> 0) || 1;
    function rng() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    rng.get = () => a;
    rng.set = (v) => { a = num(v, 1) >>> 0; };
    return rng;
  }

  /** PLAYTEST2 I12.2: one full shuffle of the bosses a run may meet, as a list of ids. The start runner and BOSS_BAG.never are left
   *  out. First shuffle of a run (no prevBoss): lastOpener may not open; on the first run ever firstRunOpener always opens. Later
   *  shuffles: pass prevBoss (the boss just beaten), which may not come first. Every allowed order is equally likely. */
  function bossSequence(o) {
    const q = o || {};
    const rng = typeof q.rng === 'function' ? q.rng : Math.random;
    const out = rivalsOf(q.worldId, q.startRunner).filter(id => id !== q.startRunner && BOSS_BAG.never.indexOf(id) < 0);
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rng() * (i + 1)));
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    const opener = BOSS_BAG.firstRunOpener;
    if (!q.prevBoss && q.firstRunEver && out.indexOf(opener) >= 0) {
      out.splice(out.indexOf(opener), 1);
      out.unshift(opener);
      return out;
    }
    const barred = q.prevBoss || q.lastOpener;
    if (barred && out[0] === barred && out.length > 1) {
      const j = Math.min(out.length - 1, 1 + Math.floor(rng() * (out.length - 1)));
      out[0] = out[j]; out[j] = barred;
    }
    return out;
  }
  /* PLAYTEST3 C2.1: the worlds. Every rule about which world, which stage and who waits at its end is asked here; no other file may
   * name a world or a final boss. */
  /** The WORLDS row (an unknown id: the first row). */
  function worldOf(worldId) { return WORLDS.find(w => w.id === worldId) || WORLDS[0]; }
  /** The world after this one, or null after the last. */
  function nextWorld(worldId) { return WORLDS[WORLDS.indexOf(worldOf(worldId)) + 1] || null; }
  function stageCount(worldId) { return worldOf(worldId).stages; }
  /** Is stage n (1-based) the world's last one, where its final boss waits? */
  function isFinalStage(worldId, n) { return Math.floor(num(n, 1)) >= stageCount(worldId); }
  /** The biome row of stage n: the world's list, repeated when it is shorter than the stages. */
  function stageBiome(worldId, n) {
    const t = worldOf(worldId).biomes || [], i = Math.max(1, Math.floor(num(n, 1))) - 1;
    return BIOMES.find(b => b.id === t[i % Math.max(1, t.length)]) || BIOMES[0];
  }
  /** The rivals of a world: its own five, or the eight of the first world while its own are not ready. */
  function rivalsOf(worldId, startRunner) {
    const own = BOSS_ORDER.filter(id => BOSSES[id].world === worldId);
    return own.filter(id => id !== startRunner).length >= 4 ? own : BOSS_BAG.pool;
  }
  /** C2.2: the whole boss order of a run, one id per stage: random rivals (bossSequence's rules), then the final boss.
   *  o = {worldId, startRunner, firstRunEver, lastOpener, rng}. */
  function worldPlan(o) {
    const q = o || {}, w = worldOf(q.worldId), out = [];
    while (out.length < w.stages - 1) {
      const more = bossSequence(Object.assign({}, q, { prevBoss: out[out.length - 1] })).filter(id => id !== w.final);
      if (!more.length) break;
      for (const id of more) if (out.length < w.stages - 1) out.push(id);
    }
    out.push(w.final);
    return out;
  }
  /** 'Ares, Lord of War': the title a final boss is announced with (any other boss: its name). */
  function finalBossName(bossId) {
    const b = BOSSES[bossId], r = RUNNERS[bossId];
    return (b && b.title) || (b && b.name) || (r && r.name) || String(bossId || '');
  }
  /** May this save start the world? It has to ship, and to be the first one or unlocked (save.worlds; missing in old saves). */
  function worldUnlocked(save, worldId) {
    const w = WORLDS.find(x => x.id === worldId);
    if (!w || !w.ships) return false;
    const row = save && save.worlds && save.worlds[w.id];
    return w === WORLDS[0] || !!(row && row.unlocked === true);
  }
  /** WORLDS B.5: one number of a world's diff row (1 when missing; an unknown or missing worldId: the first world, all 1). */
  function worldDiff(worldId, key) { const d = worldOf(worldId).diff; return num(d && d[key], 1); }
  /** WORLDS E.5: Fate Threads for the first clear of a world. */
  function worldClearThreads(worldId) { const c = worldOf(worldId).clear; return num(c && c.threads, GACHA.earn.worldClear); }
  /** The caption of a surge on this world's road. */
  function surgeCaption(worldId) { return worldOf(worldId).surge || SPAWN.surgeCaption; }
  /** The caption after a lost final fight, e.g. 'HADES KEEPS THE DEAD'. */
  function defeatCaption(worldId, bossId) {
    const w = worldOf(worldId), id = bossId || w.final, b = BOSSES[id] || RUNNERS[id];
    return fmt((w.text && w.text.defeatCaption) || FINAL_DEFEAT.caption, { NAME: String((b && b.name) || id).toUpperCase() });
  }
  /** WORLDS C.5: the colours of a final boss's stare-down, tag and loss screen: {panel, ray, embers, tag, eyes}. A boss without
   *  `stare`: Ares's. */
  function finalLook(bossId) {
    const b = BOSSES[bossId], has = !!(b && b.stare), src = has ? b : BOSSES.ares;
    return Object.assign({}, src.stare, { eyes: (src.look && src.look.eyes) || src.stare.tag });
  }
  /** WORLDS A.5: the rows of the world chip and sheet. needs: the boss to beat first (null when open). fresh: open, with its story
   *  panel not yet shown (never the first world). chosen: the world RUN starts. */
  function worldsView(save) {
    const at = startWorld(save);
    return WORLDS.map((w, i) => {
      const row = (save && save.worlds && save.worlds[w.id]) || {}, open = worldUnlocked(save, w.id);
      return { id: w.id, n: w.n, name: w.name, final: w.final, finalName: finalBossName(w.final), blurb: w.text.blurb, state: open ? 'open' : 'locked',
        chosen: w.id === at, fresh: open && !!w.story && row.seen !== true, cleared: Math.max(0, num(row.cleared, 0)), bestSec: Math.max(0, num(row.bestSec, 0)),
        needs: open || i === 0 ? null : WORLDS[i - 1].final };
    });
  }
  /** The world id the next run starts in: save.world when it may be started, else the first world. */
  function startWorld(save) { return save && worldUnlocked(save, save.world) ? save.world : WORLDS[0].id; }
  /** C1.5: how a boss finishes the runner. A boss without an entry uses the labrys swing (a final boss: with FINAL_DEFEAT's times). */
  function bossKill(bossId) {
    if (BOSS_KILLS[bossId]) return BOSS_KILLS[bossId];
    if (BETRAYALS[bossId]) return { id: BETRAYALS[bossId].move, dur: SCENES.betray.sec, hitAt: SCENES.betray.hitAt, skipAfter: SCENES.betray.skipAfter, trauma: 0.5, sound: BETRAYALS[bossId].sound };   // BOSSES2 A7: never in play
    const b = BOSSES[bossId], k = Object.assign({}, BOSS_KILLS.penthesilea);
    return b && b.final ? Object.assign(k, { dur: FINAL_DEFEAT.sec, hitAt: FINAL_DEFEAT.hitAt, skipAfter: FINAL_DEFEAT.skipAfter, sound: 'defeat_strike' }) : k;
  }
  /** PLAYTEST2 I11.2: the chance that a credited kill drops ambrosia at this health (hp / maxHp); 0 at noneAbove or more.
   *  The cap, the gap and the pity rule are the caller's (core). */
  function healthDropChance(hpFrac, elite) {
    const P = HEALTH.pickup, f = clamp(num(hpFrac, 1), 0, 1);
    if (f >= P.noneAbove) return 0;
    return clamp((elite ? P.eliteChance : P.enemyChance) * (1 + P.lowBoost * (1 - f)), 0, 1);
  }

  /** Simple "{key}" template fill. */
  function fmt(template, vars) {
    return String(template || '').replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m));
  }
  /** "DEIANIRA ON NESSUS" (DESIGN §7.2). */
  function bossTitle(bossId) {
    const b = BOSSES[bossId];
    if (!b) return String(bossId || '').toUpperCase();
    if (b.final) return b.title.toUpperCase();
    if (!b.mountName) return b.name.toUpperCase();
    return fmt(STORY.bossTitle, { NAME: b.name.toUpperCase(), MOUNTNAME: b.mountName.toUpperCase() });
  }
  /** Run-over killer text: an enemy's killerName, a boss as "{name} on {mountName}", a final boss by its title (DESIGN §9.4). */
  function killerText(killerId) {
    if (ENEMIES[killerId]) return ENEMIES[killerId].killerName;
    if (BOSSES[killerId] && BOSSES[killerId].final) return BOSSES[killerId].title;
    if (BOSSES[killerId]) return BOSSES[killerId].name + (BOSSES[killerId].mountName ? ' on ' + BOSSES[killerId].mountName : '');
    if (HAZARD_KILLERS[killerId]) return HAZARD_KILLERS[killerId];
    return 'the horde';
  }

  /* ------------------------------------------------------------------ */
  /* Runners, traits, abilities, betrayal moves (DESIGN §4)              */
  /* ------------------------------------------------------------------ */

  const FIRST_RUNNER = 'alkaios';
  const FIRST_BOSS_RUNNER = 'deianira';
  // GODS §1.1: the 9 road heroes, then the 11 gacha-only "Olympians and heroes" (rare, epic, legendary)
  const RUNNER_ORDER = ['alkaios', 'deianira', 'atalanta', 'medea', 'circe', 'penthesilea', 'ariadne', 'pandora', 'orpheus',
    'hermes', 'artemis', 'perseus', 'medusa', 'athena', 'ares', 'apollo', 'achilles', 'hades', 'poseidon', 'zeus'];
  packIn(RUNNER_ORDER, 'newHeroes');
  // GODS §1.1: the runners that can appear in the thrall / relay chain (the first 9). "Every playable runner" = RUNNER_ORDER.
  const RELAY_ORDER = RUNNER_ORDER.slice(0, 9);
  const GACHA_RUNNERS = RUNNER_ORDER.slice(9);

  const TRAITS = {
    lion_pelt: { id: 'lion_pelt', runner: 'alkaios', name: 'Lion Pelt', desc: 'Takes 15% less damage from enemy projectiles.', projectileDamageMult: 0.85 },
    venom_bloom: { id: 'venom_bloom', runner: 'deianira', name: 'Venom Bloom', desc: 'A poisoned enemy that dies bursts into a cloud of r 34 (6 dps poison for 1 s).', cloudR: 34, dps: 6, sec: 1 },
    fleetfoot: { id: 'fleetfoot', runner: 'atalanta', name: 'Fleetfoot', desc: '10% chance to dodge a hit completely.', dodgeChance: 0.10, missText: 'MISS', missColor: '#FFFFFF' },
    witchs_bargain: { id: 'witchs_bargain', runner: 'medea', name: "Witch's Bargain", desc: 'Enemies killed by her summons drop +1 small XP shard. Her summons use her damage, area and cooldown multipliers.', summonKillShards: 1, summonUsesMultipliers: true },
    enchantress: { id: 'enchantress', runner: 'circe', name: 'Enchantress', desc: 'Pigged or charmed enemies drop +25% drachmae.', coinBonus: 0.25 },
    battle_queen: { id: 'battle_queen', runner: 'penthesilea', name: 'Battle Queen', desc: '+1.5% damage for each enemy within 160 u (max +12%).', perEnemy: 0.015, range: 160, max: 0.12 },
    clew: { id: 'clew', runner: 'ariadne', name: 'Clew', desc: 'Every 4 s, all drachmae and XP within 400 u are reeled in along red threads.', every: 4, range: 400, threadColor: '#D3242E' },
    gift_bearer: { id: 'gift_bearer', runner: 'pandora', name: 'Gift-bearer', desc: 'The first level-up after you become her offers 4 cards instead of 3.', firstLevelUpCards: 4 },
    tempo: { id: 'tempo', runner: 'orpheus', name: 'Tempo', desc: 'Every 4th hit of each of his weapons is a critical hit.', everyNth: 4 },
    // GODS §1.5: the 11 gacha-only runners. fx = the generic traitFx keys weapons.js makeTrait returns (core consumes them)
    king_of_gods: { id: 'king_of_gods', runner: 'zeus', name: 'King of the Gods', desc: '+8% damage.', fx: { damageBonus: 0.08 } },
    tidebound: { id: 'tidebound', runner: 'poseidon', name: 'Tidebound', desc: 'Takes 8% less damage.', fx: { damageTakenMult: 0.92 } },
    wealth_below: { id: 'wealth_below', runner: 'hades', name: 'Wealth Below', desc: '+20% drachmae from kills and pickups.', fx: { coinMult: 1.2 } },
    owl_eyed: { id: 'owl_eyed', runner: 'athena', name: 'Owl-Eyed', desc: '+15% XP.', fx: { xpMult: 1.15 } },
    war_lust: { id: 'war_lust', runner: 'ares', name: 'War-Lust', desc: '+8% critical hit chance.', fx: { critAdd: 0.08 } },
    healer_god: { id: 'healer_god', runner: 'apollo', name: "Healer's Light", desc: 'Regenerates 1 HP per second.', fx: { regenAdd: 1 } },
    near_invulnerable: { id: 'near_invulnerable', runner: 'achilles', name: 'Dipped in the Styx', desc: 'Takes 12% less damage (all but the heel).', fx: { damageTakenMult: 0.88 } },
    fleet_herald: { id: 'fleet_herald', runner: 'hermes', name: 'Fleet Herald', desc: '+12% move speed.', fx: { moveMult: 1.12 } },
    huntress: { id: 'huntress', runner: 'artemis', name: 'Huntress', desc: '+6% critical hit chance.', fx: { critAdd: 0.06 } },
    gods_favour: { id: 'gods_favour', runner: 'perseus', name: 'Favoured of the Gods', desc: '+15 luck.', fx: { luckAdd: 15 } },
    stone_skin: { id: 'stone_skin', runner: 'medusa', name: 'Stone Skin', desc: '+3 armour.', fx: { armorAdd: 3 } },
  };
  packIn(TRAITS, 'traits');
  // GODS §1.5: every generic traitFx key core must honour (the existing 7 plus the 9 new ones; abilityChargeMult is reserved)
  const TRAIT_FX_KEYS = ['damageBonus', 'dodgeChance', 'projDamageTakenMult', 'summonKillXp', 'pigCoinBonus', 'charmCoinBonus', 'firstLevelUpCards',
    'critAdd', 'moveMult', 'damageTakenMult', 'coinMult', 'xpMult', 'regenAdd', 'armorAdd', 'luckAdd', 'abilityChargeMult'];
  for (const tid in TRAITS) if (TRAITS[tid].fx) for (const k in TRAITS[tid].fx) if (TRAITS[tid][k] === undefined) TRAITS[tid][k] = TRAITS[tid].fx[k];   // also flat, as the old traits

  const ABILITIES = {
    nemean_roar: {
      id: 'nemean_roar', runner: 'alkaios', name: 'Nemean Roar', charge: 18,
      desc: 'An expanding gold ring out to r 350: 60 damage, 1.2 s stun and knockback 240 to every enemy it reaches; destroys enemy projectiles inside.',
      ringSec: 0.35, radius: 350, damage: 60, stun: 1.2, knock: 240, clearsShots: true, shake: 0.4,
      auto: { enemiesWithin: { count: 6, range: 270 }, shotsWithin: { count: 4, range: 160 }, hpBelow: 0.35 },
      autoText: '6+ enemies within 270 u, 4+ enemy shots within 160 u, or HP below 35%',
    },
    poisoned_gift: {
      id: 'poisoned_gift', runner: 'deianira', name: 'Poisoned Gift', charge: 20,
      desc: 'Every enemy on screen gets the Nessus Mark for 6 s: 25 dps poison; when a marked enemy dies the mark jumps to its 2 nearest unmarked enemies within 200 u.',
      markSec: 6, dps: 25, jumps: 2, jumpRange: 200,
      auto: { enemiesOnScreen: 12, bossHpAbove: 0.40 },
      autoText: '12+ enemies on screen, or a boss above 40% HP',
    },
    swift_foot: {
      id: 'swift_foot', runner: 'atalanta', name: 'Swift Foot', charge: 9,
      desc: 'A 220 u dash in the move direction (up or down to the safer side when still); invulnerable 0.5 s, then +100% fire rate for 2 s.',
      distance: 220, invuln: 0.5, fireRateBonus: 1.0, fireRateSec: 2,
      auto: { danger: 120, bodiesWithin: { count: 3, range: 80 } },
      autoText: 'danger at the runner above 120, or 3+ enemy bodies within 80 u',
    },
    helios_serpents: {
      id: 'helios_serpents', runner: 'medea', name: "Helios' Serpents", charge: 22,
      desc: 'Two golden serpents circle the runner at r 120 for 6 s: 30 damage on contact (each enemy every 0.4 s), burn 8 dps for 3 s, and they block enemy shots.',
      count: 2, radius: 120, duration: 6, damage: 30, tick: 0.4, burnDps: 8, burnSec: 3, blocksShots: true, omega: 2.5,
      auto: { enemiesWithin: { count: 8, range: 220 }, hpBelow: 0.40 },
      autoText: '8+ enemies within 220 u, or HP below 40%',
    },
    swinefall: {
      id: 'swinefall', runner: 'circe', name: 'Swinefall', charge: 24,
      desc: 'Every regular enemy on screen turns into a pig. Elites take 80 damage and are slowed 50% for 3 s; bosses take 80.',
      eliteDamage: 80, eliteSlow: 0.5, eliteSlowSec: 3, bossDamage: 80,
      auto: { regularsOnScreen: 15, hpBelow: 0.30 },
      autoText: '15+ regulars on screen, or HP below 30%',
    },
    amazon_charge: {
      id: 'amazon_charge', runner: 'penthesilea', name: 'Charge of the Amazons', charge: 14,
      desc: 'The runner surges 270 u ahead, beyond the box, invulnerable; everything touched takes 80 damage and knockback 300. It glides back over 0.6 s.',
      distance: 270, damage: 80, knock: 300, returnSec: 0.6, surgeSec: 0.35,
      auto: { eliteOrBossAhead: 300, enemiesWithin: { count: 6, range: 200 } },
      autoText: 'an elite or boss within 300 u ahead, or 6+ enemies within 200 u',
    },
    labyrinth_gate: {
      id: 'labyrinth_gate', runner: 'ariadne', name: 'Labyrinth Gate', charge: 20,
      desc: 'For 4 s, maze walls form a 200 u square ring round the runner: enemy shots that touch a wall vanish; enemies are pushed 160 u away.',
      duration: 4, size: 200, push: 160, colors: ['#D3242E', '#D9A441'],
      auto: { shotsWithin: { count: 5, range: 200 }, enemiesWithin: { count: 10, range: 220 } },
      autoText: '5+ enemy shots within 200 u, or 10+ enemies within 220 u',
    },
    open_the_lid: {
      id: 'open_the_lid', runner: 'pandora', name: 'Open the Lid', charge: 16,
      desc: 'Rolls 1 of 5 effects with equal odds, never the same twice in a row: Plague Storm, Frost, Golden Rain, Hope or Chaos.',
      effects: ['plague_storm', 'frost', 'golden_rain', 'hope', 'chaos'],
      effectData: {
        plague_storm: { name: 'Plague Storm', desc: '60 damage to every enemy on screen.', damage: 60 },
        frost: { name: 'Frost', desc: 'Freezes every non-boss enemy for 3 s; bosses are slowed 50% for 3 s.', freezeSec: 3, bossSlow: 0.5, bossSlowSec: 3 },
        golden_rain: { name: 'Golden Rain', desc: 'Every enemy killed in the next 8 s drops +2 drachmae.', sec: 8, coins: 2 },
        hope: { name: 'Hope', desc: 'Heals 40% of max HP.', healFrac: 0.40 },
        chaos: { name: 'Chaos', desc: '6 seeking spirits, 40 damage each.', count: 6, damage: 40, turn: 4, speed: 320, life: 4 },
      },
      noRepeat: true,
      auto: { enemiesOnScreen: 10, hpBelow: 0.40 },
      autoText: '10+ enemies on screen, or HP below 40%',
    },
    song_of_stillness: {
      id: 'song_of_stillness', runner: 'orpheus', name: 'Song of Stillness', charge: 20,
      desc: 'Every non-boss enemy on screen stops attacking and pursuing for 3 s and takes +30% damage; bosses take +30% for 3 s but keep attacking.',
      sec: 3, vuln: 0.30, musicDuck: 0.30,
      auto: { enemiesWithin: { count: 10, range: 330 }, bossOnScreen: true, hpBelow: 0.35 },
      autoText: '10+ enemies within 330 u, a boss on screen, or HP below 35%',
    },

    /* GODS §1.5: the ultimates of the 11 gacha-only runners. Elites: half duration of any petrify/stun and no execute; bosses follow
     * applyStatus's boss handling; the heart runner (ENEMIES[].heartRunner) is immune to every control and pull, and never executed. */
    wrath_of_olympus: {
      id: 'wrath_of_olympus', runner: 'zeus', name: 'Wrath of Olympus', charge: 22,
      desc: 'A 5 s storm: 14 lightning strikes (one every 0.35 s) on the densest crowds, 70 damage in r 70 and a 0.5 s stun; every 3rd strike hits the boss if one is up.',
      duration: 5, strikes: 14, every: 0.35, damage: 70, radius: 70, stun: 0.5, bossEvery: 3, maxAlive: 3, tint: 'storm', loop: 'storm',
      auto: { enemiesOnScreen: 12, bossOnScreen: true, hpBelow: 0.35 },
      autoText: '12+ enemies on screen, a boss on screen, or HP below 35%',
    },
    earthshaker_flood: {
      id: 'earthshaker_flood', runner: 'poseidon', name: 'Earthshaker', charge: 22,
      desc: 'Three quake rings roll out from the runner to r 360 (45 damage and a 0.6 s stun each), then the sea floods the road for 4 s: enemies are slowed 50% and take 12 dps.',
      rings: 3, ringGap: 0.3, radius: 360, ringSpeed: 720, damage: 45, stun: 0.6, floodSec: 4, floodSlow: 0.5, floodDps: 12,
      auto: { enemiesWithin: { count: 8, range: 300 }, hpBelow: 0.35 },
      autoText: '8+ enemies within 300 u, or HP below 35%',
    },
    gates_of_hades: {
      id: 'gates_of_hades', runner: 'hades', name: 'Gates of Hades', charge: 20,
      desc: 'A rift opens ahead (r 140) for 4 s: it pulls enemies in at 140 u/s, deals 30 dps and takes regular enemies below 15% HP straight to the Underworld.',
      ahead: 220, radius: 140, duration: 4, pull: 140, dps: 30, tick: 0.5, executeBelow: 0.15,
      auto: { enemiesWithin: { count: 8, range: 360 }, hpBelow: 0.35 },
      autoText: '8+ enemies within 360 u, or HP below 35%',
    },
    owl_strategy: {
      id: 'owl_strategy', runner: 'athena', name: "Owl's Counsel", charge: 20,
      desc: 'For 5 s a ward (r 260) deletes enemy shots that enter it and the runner deals +25% damage; 6 owls dive at the 6 nearest enemies for 30 each.',
      duration: 5, radius: 260, damageBonus: 0.25, owls: 6, owlDamage: 30, clearsShots: true,
      auto: { shotsWithin: { count: 4, range: 260 }, enemiesWithin: { count: 8, range: 260 }, hpBelow: 0.35 },
      autoText: '4+ enemy shots within 260 u, 8+ enemies within 260 u, or HP below 35%',
    },
    bloodlust: {
      id: 'bloodlust', runner: 'ares', name: 'Bloodlust', charge: 18,
      desc: 'A war roar (40 damage in r 200, knockback 160), then 6 s of +50% damage, +30% attack speed and 2 HP healed per kill.',
      duration: 6, damageBonus: 0.5, fireRateBonus: 0.3, healPerKill: 2, roarDamage: 40, roarRadius: 200, knock: 160,
      auto: { enemiesWithin: { count: 6, range: 220 }, eliteOrBossAhead: 300 },
      autoText: '6+ enemies within 220 u, or an elite or boss within 300 u ahead',
    },
    noonday_sun: {
      id: 'noonday_sun', runner: 'apollo', name: 'High Noon', charge: 22,
      desc: 'A blinding sun flare: every enemy on screen is stunned for 2 s and burns for 12 dps over 4 s; a boss takes 60 and burns, but is not stunned.',
      stun: 2, burnDps: 12, burnSec: 4, bossDamage: 60,
      auto: { enemiesOnScreen: 12, bossOnScreen: true, hpBelow: 0.35 },
      autoText: '12+ enemies on screen, a boss on screen, or HP below 35%',
    },
    wrath_of_achilles: {
      id: 'wrath_of_achilles', runner: 'achilles', name: 'Wrath of Achilles', charge: 20,
      desc: 'For 5 s he takes only 20% damage and deals +40%; a shockwave (60 damage, r 220) starts and ends it.',
      duration: 5, damageTakenMult: 0.2, damageBonus: 0.4, shockDamage: 60, shockRadius: 220,
      auto: { enemiesWithin: { count: 6, range: 220 }, eliteOrBossAhead: 300, hpBelow: 0.40 },
      autoText: '6+ enemies within 220 u, an elite or boss within 300 u ahead, or HP below 40%',
    },
    winged_sprint: {
      id: 'winged_sprint', runner: 'hermes', name: 'Winged Sprint', charge: 12,
      desc: 'For 4 s he runs 80% faster, invulnerable for the first second; running into enemies deals 40 and knocks them back 200 (each enemy at most every 0.5 s).',
      duration: 4, moveMult: 1.8, invuln: 1, damage: 40, knock: 200, hitEvery: 0.5,
      auto: { danger: 120, bodiesWithin: { count: 3, range: 80 } },
      autoText: 'danger at the runner above 120, or 3+ enemy bodies within 80 u',
    },
    moonfall: {
      id: 'moonfall', runner: 'artemis', name: 'Moonfall', charge: 20,
      desc: '24 moon arrows rain on the nearest enemies over 2 s, 25 damage each (a boss takes every 3rd); every hit marks its target (+20% damage taken for 5 s).',
      arrows: 24, duration: 2, damage: 25, markBonus: 0.2, markSec: 5, bossEvery: 3,
      auto: { enemiesWithin: { count: 8, range: 400 }, bossOnScreen: true },
      autoText: '8+ enemies within 400 u, or a boss on screen',
    },
    gorgons_gaze: {
      id: 'gorgons_gaze', runner: 'perseus', name: "Gorgon's Gaze", charge: 22,
      desc: 'He lifts Medusa\u2019s head: in a 90\u00b0 cone 600 u ahead, regular enemies turn to stone for 3 s and take 50; a boss takes 120 and is slowed 40% for 3 s.',
      angle: 90, range: 600, petrify: 3, damage: 50, bossDamage: 120, bossSlow: 0.4, bossSlowSec: 3,
      auto: { enemiesWithin: { count: 8, range: 500 }, eliteOrBossAhead: 500 },
      autoText: '8+ enemies within 500 u, or an elite or boss within 500 u ahead',
    },
    gorgon_shriek: {
      id: 'gorgon_shriek', runner: 'medusa', name: "Gorgon's Shriek", charge: 22,
      desc: 'Every regular enemy on screen turns to stone for 2 s and takes +30% damage while stone; stone enemies that die shatter for 20 in r 60.',
      petrify: 2, vuln: 0.3, shatterDamage: 20, shatterRadius: 60,
      auto: { regularsOnScreen: 12, hpBelow: 0.35 },
      autoText: '12+ regulars on screen, or HP below 35%',
    },
  };

  packIn(ABILITIES, 'abilities');
  const BETRAY_MOVES = {
    poisoned_robe: { id: 'poisoned_robe', runner: 'deianira', name: 'The Poisoned Robe', desc: 'She drapes the glowing robe over the liberator\u2019s shoulders "as a gift". They twitch, glow green, wobble and pop into a puff of stars; the head key bounces once on the deck.', leaves: 'head_key' },
    golden_apple_trip: { id: 'golden_apple_trip', runner: 'atalanta', name: 'The Golden Apple', desc: 'She rolls a golden apple off the edge of the road; the liberator chases it and tumbles off the verge with a whistle and a twinkle.', leaves: 'none' },
    cauldron_trick: { id: 'cauldron_trick', runner: 'medea', name: 'The Cauldron Trick', desc: '"Let me make you young again." She tips the liberator into her cauldron; they pop out as a babbling baby in an oversized head key and crawl off the road.', leaves: 'baby' },
    swine_flick: { id: 'swine_flick', runner: 'circe', name: 'The Swine Flick', desc: 'A flick of the wand turns the liberator into a small pig wearing their head key; it squeals and trots off down the road.', leaves: 'pig' },
    labrys_bonk: { id: 'labrys_bonk', runner: 'penthesilea', name: 'A Fair Duel', desc: '"A fair duel!" She bonks the liberator with the flat of the labrys and they spin away into the sky like a pinwheel.', leaves: 'none' },
    thread_door: { id: 'thread_door', runner: 'ariadne', name: 'Follow the Thread', desc: 'She hands the liberator the end of the thread: "Follow it out." They follow it in loops into a labyrinth door on the verge, which shuts with a plink.', leaves: 'none' },
    jar_fwoop: { id: 'jar_fwoop', runner: 'pandora', name: 'What\u2019s Inside', desc: '"Want to see what\u2019s inside?" She opens the jar; the liberator is sucked in with a fwoop, the lid clamps shut, and the jar burps out a star.', leaves: 'none' },
    dont_look_back: { id: 'dont_look_back', runner: 'orpheus', name: "Don't Look Back", desc: 'He strums a soft chord and murmurs "Behind you." The liberator turns to look, fades to translucent grey and sinks gently into the sand.', leaves: 'none' },   // PLAYTEST1: "Behind you" kept on purpose (Orpheus' trick line, not an enemy side)
  };

  const RUNNERS = {
    alkaios: {
      id: 'alkaios', name: 'Alkaios', epithet: 'the Bronze', fullName: 'Alkaios the Bronze', order: 0,
      myth: 'Alkaios (Alcides) was Herakles\u2019 birth name. He strangled the Nemean lion and wore its pelt.',
      role: 'thrown arcs, bruiser', weakness: 'slow cycle; short club range',
      stats: { hp: 140, move: 200, speed: 200, might: 1.05, haste: 1.00, armour: 2, armor: 2, magnet: 75, crit: 0.05, luck: 0 },
      slots: { A: 'nemean_club', B: 'hoplite_javelin', C: 'olympic_discus', D: 'hoplon_bash' },
      startWeapon: 'nemean_club', weaponPool: ['nemean_club', 'hoplite_javelin', 'olympic_discus', 'hoplon_bash'],
      ability: ABILITIES.nemean_roar, trait: TRAITS.lion_pelt,
      lines: {
        opening: 'Run now. Weep later.', betrayed: 'Freed you. And for this?', death: 'Not... the thirteenth labour...',
        freed: '', betray: '', thrall: '', noThrall: 'Never a rival on this road',
      },
      betrayMove: null, boss: null, canBeBoss: false,
      headKey: 'lion_hood', silhouetteKey: 'lion-ear hood plus club',
      palette: { banner: '#C9862B', cuirass: '#E0A040', cuirassDark: '#8A5A1E', hood: '#D9A441', mane: '#8A5A1E', beard: '#1B120C', skin: '#C98B5B', cloak: '#B0302A', skirt: '#6B4423', club: '#7A4E2A' },
      motif: { notes: ['D4', 'A4', 'D5', 'C5'], midi: [62, 69, 74, 72], fast: false },
      bossDamageMult: 1.4,
      constellation: [[0.50, 0.05], [0.70, 0.12], [0.64, 0.36], [0.90, 0.56], [0.86, 0.95], [0.14, 0.95], [0.10, 0.56], [0.30, 0.12]],
    },
    deianira: {
      id: 'deianira', name: 'Deianira', epithet: 'of Calydon', fullName: 'Deianira of Calydon', order: 1,
      myth: 'Herakles\u2019 wife. The dying centaur Nessus tricked her into keeping his poisoned blood; the robe she soaked in it later killed Herakles.',
      role: 'poison clouds, area denial', weakness: 'weak on lone fast targets until she has darts',
      stats: { hp: 125, move: 220, speed: 220, might: 1.05, haste: 0.95, armour: 2, armor: 2, magnet: 95, crit: 0.05, luck: 0 },
      slots: { A: 'robe_of_nessus', B: 'hydra_darts', C: 'centaur_blood', D: 'pyre_of_oeta' },
      startWeapon: 'robe_of_nessus', weaponPool: ['robe_of_nessus', 'hydra_darts', 'centaur_blood', 'pyre_of_oeta'],
      ability: ABILITIES.poisoned_gift, trait: TRAITS.venom_bloom,
      lines: {
        opening: 'Stay close. My gifts are not for strangers.',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'Another hero at the river. I have a gift for you.',
        freed: 'My hero! Here, wear this. It\u2019s a gift.',
        betray: 'The centaur swore it would keep you faithful. He lied. I didn\u2019t.',
        death: 'Poisoned by my own luck.',
      },
      betrayMove: 'poisoned_robe', boss: 'deianira', mountId: 'nessus', canBeBoss: true,
      headKey: 'braid', silhouetteKey: 'braid plus glowing robe',
      palette: { banner: '#5B2A86', peplos: '#5B2A86', border: '#E0A040', skin: '#F0D6C0', eyes: '#FFB347', hair: '#1B120C', braidWrap: '#E0A040', robeGlow: '#7CFF6B', vial: '#7CFF6B' },
      motif: { notes: ['F#4', 'G4', 'Eb4', 'D4'], midi: [66, 67, 63, 62], fast: false },
      bossDamageMult: 1.1,
      constellation: [[0.48, 0.06], [0.63, 0.16], [0.62, 0.36], [0.82, 0.58], [0.80, 0.95], [0.20, 0.95], [0.22, 0.70], [0.34, 0.30]],
    },
    atalanta: {
      id: 'atalanta', name: 'Atalanta', epithet: 'the Swift', fullName: 'Atalanta the Swift', order: 2,
      myth: 'An Arcadian huntress raised by a she-bear. She drew first blood on the Calydonian boar and outran every suitor until golden apples slowed her.',
      role: 'fast archery, mobility', weakness: 'fragile; needs pierce for crowds',
      stats: { hp: 105, move: 285, speed: 285, might: 0.95, haste: 0.85, armour: 0, armor: 0, magnet: 110, crit: 0.10, luck: 0 },
      slots: { A: 'calydonian_bow', B: 'boar_tusk_spear', C: 'golden_apples', D: 'hunters_mark' },
      startWeapon: 'calydonian_bow', weaponPool: ['calydonian_bow', 'boar_tusk_spear', 'golden_apples', 'hunters_mark'],
      ability: ABILITIES.swift_foot, trait: TRAITS.fleetfoot,
      lines: {
        opening: 'Try to keep up. Nobody ever has.',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'No one has ever caught me. Try.',
        freed: 'Race you to the horizon. Loser pays the Fates.',
        betray: 'I always win the race.',
        death: 'Outrun. Finally.',
      },
      betrayMove: 'golden_apple_trip', boss: 'atalanta', mountId: 'calydonian_boar', canBeBoss: true,
      headKey: 'ponytail', silhouetteKey: 'ponytail plus bow',
      palette: { banner: '#3E7A3A', hair: '#A4532A', chiton: '#3E7A3A', belt: '#6B4423', bearskin: '#5A3A22', bow: '#6B4A2B', string: '#FFFFFF', fletch: '#FFFFFF', skin: '#D8A27A' },
      motif: { notes: ['D5', 'C5', 'A4', 'G4'], midi: [74, 72, 69, 67], fast: true },
      bossDamageMult: 0.8,
      constellation: [[0.50, 0.07], [0.64, 0.16], [0.62, 0.36], [0.82, 0.58], [0.80, 0.95], [0.20, 0.95], [0.16, 0.58], [0.22, 0.20]],
    },
    medea: {
      id: 'medea', name: 'Medea', epithet: 'of Colchis', fullName: 'Medea of Colchis', order: 3,
      myth: 'The sorceress who helped Jason take the Golden Fleece. She sang the sleepless dragon to sleep and fled on the Sun\u2019s dragons.',
      role: 'summons, homing', weakness: 'ramp-up time; summons die',
      stats: { hp: 115, move: 200, speed: 200, might: 1.05, haste: 1.00, armour: 1, armor: 1, magnet: 80, crit: 0.05, luck: 0 },
      slots: { A: 'dragon_teeth', B: 'hecates_bolt', C: 'cauldron_splash', D: 'fleece_ward' },
      startWeapon: 'dragon_teeth', weaponPool: ['dragon_teeth', 'hecates_bolt', 'cauldron_splash', 'fleece_ward'],
      ability: ABILITIES.helios_serpents, trait: TRAITS.witchs_bargain,
      lines: {
        opening: 'I have burned palaces for less. Come.',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'I sang this dragon to sleep once. Now it\u2019s awake, and so am I.',
        freed: 'You fought through all that for me? How touching.',
        betray: 'The cauldron takes years off. All of them.',
        death: 'No cauldron for this.',
      },
      betrayMove: 'cauldron_trick', boss: 'medea', mountId: 'colchian_drakon', canBeBoss: true,
      headKey: 'sun_diadem', silhouetteKey: 'sun-ray diadem plus staff',
      palette: { banner: '#8E1B2C', skin: '#6B4226', kohl: '#FFC24A', diadem: '#FFC24A', robe: '#8E1B2C', hem: '#1A1A1A', staff: '#7A4E2A', snake: '#7FAF3A', cauldron: '#B8862E', bubbles: '#7CFF6B', hair: '#1B120C' },
      motif: { notes: ['A4', 'Bb4', 'A4', 'F#4'], midi: [69, 70, 69, 66], fast: false },
      bossDamageMult: 0.8,
      summonColors: { body: '#B5562E', skin: '#C98B5B', rim: '#E0A040', eyes: '#FFB347' },
      constellation: [[0.50, 0.00], [0.70, 0.08], [0.63, 0.34], [0.84, 0.57], [0.82, 0.95], [0.18, 0.95], [0.16, 0.57], [0.30, 0.08]],
    },
    circe: {
      id: 'circe', name: 'Circe', epithet: 'of Aiaia', fullName: 'Circe of Aiaia', order: 4,
      myth: 'The island enchantress who turned Odysseus\u2019 men into swine with a potion and her wand.',
      role: 'transformation, charm, drachma farmer', weakness: 'bosses cannot be pigged',
      stats: { hp: 105, move: 210, speed: 210, might: 0.90, haste: 1.00, armour: 0, armor: 0, magnet: 120, crit: 0.05, luck: 15 },
      slots: { A: 'swine_wand', B: 'kykeon_goblet', C: 'loom_threads', D: 'moly_bloom' },
      startWeapon: 'swine_wand', weaponPool: ['swine_wand', 'kykeon_goblet', 'loom_threads', 'moly_bloom'],
      ability: ABILITIES.swinefall, trait: TRAITS.enchantress,
      lines: {
        opening: 'Every road ends at my table. Hungry?',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'Come closer, darling. He\u2019s ever so tame.',
        freed: 'Such a brave rescuer. Thirsty? Have a cup.',
        betray: 'Oink for me, darling. It suits you.',
        death: 'Oink... I mean, ow.',
      },
      betrayMove: 'swine_flick', boss: 'circe', mountId: 'aiaian_lion', canBeBoss: true,
      headKey: 'golden_hair', silhouetteKey: 'long hair plus raised wand',
      palette: { banner: '#1F7A74', hair: '#E8C35A', gown: '#1F7A74', loom: '#C8D0D8', wand: '#B89A6A', wandTip: '#E9F7EF', goblet: '#E0A040', pig: '#F4A6B8', skin: '#E8C4A0' },
      motif: { notes: ['G4', 'Bb4', 'A4', 'Eb4'], midi: [67, 70, 69, 63], fast: false },
      bossDamageMult: 1.5,
      constellation: [[0.50, 0.06], [0.66, 0.18], [0.72, 0.50], [0.84, 0.62], [0.82, 0.95], [0.18, 0.95], [0.16, 0.62], [0.28, 0.50]],
    },
    penthesilea: {
      id: 'penthesilea', name: 'Penthesilea', epithet: 'Queen of the Amazons', fullName: 'Penthesilea, Queen of the Amazons', order: 5,
      myth: 'The Amazon queen who rode to the defence of Troy and fought Achilles, on a swift horse given by the wife of the North Wind.',
      role: 'melee orbit tank', weakness: 'must stay close; no long range until Pelta',
      stats: { hp: 170, move: 190, speed: 190, might: 1.00, haste: 1.10, armour: 4, armor: 4, magnet: 68, crit: 0.05, luck: 0 },
      slots: { A: 'labrys_whirl', B: 'pelta_rush', C: 'amazon_riders', D: 'war_cry' },
      startWeapon: 'labrys_whirl', weaponPool: ['labrys_whirl', 'pelta_rush', 'amazon_riders', 'war_cry'],
      ability: ABILITIES.amazon_charge, trait: TRAITS.battle_queen,
      lines: {
        opening: 'A queen does not flee. She leads the charge.',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'Turn and face a queen, runner!',
        freed: 'Rescued? I was about to break free myself.',
        betray: 'Only one queen leads this road.',
        death: 'A queen falls forward.',
      },
      betrayMove: 'labrys_bonk', boss: 'penthesilea', mountId: 'amazon_warhorse', canBeBoss: true,
      headKey: 'crested_helmet', silhouetteKey: 'crest plus crescent shield',
      palette: { banner: '#2F6FB0', scale: '#B8862E', tunic: '#2F6FB0', crest: '#C8102E', shield: '#E6EEF5', skin: '#B98A5E', braid: '#1B120C', labrys: '#C8CCD4' },
      motif: { notes: ['D4', 'D4', 'A4', 'G4'], midi: [62, 62, 69, 67], fast: false },
      bossDamageMult: 1.5,
      constellation: [[0.46, 0.00], [0.68, 0.10], [0.65, 0.34], [0.92, 0.55], [0.88, 0.95], [0.12, 0.95], [0.08, 0.55], [0.30, 0.16]],
    },
    ariadne: {
      id: 'ariadne', name: 'Ariadne', epithet: 'of Knossos', fullName: 'Ariadne of Knossos', order: 6,
      myth: 'The Cretan princess whose thread led Theseus out of the Labyrinth. The Minotaur was her half-brother; her crown became the Corona Borealis.',
      role: 'tethers, control, vacuum', weakness: 'low burst',
      stats: { hp: 105, move: 220, speed: 220, might: 1.00, haste: 0.95, armour: 1, armor: 1, magnet: 100, crit: 0.05, luck: 0 },
      slots: { A: 'red_thread', B: 'corona_burst', C: 'ghost_bull', D: 'dionysus_vine' },
      startWeapon: 'red_thread', weaponPool: ['red_thread', 'corona_burst', 'ghost_bull', 'dionysus_vine'],
      ability: ABILITIES.labyrinth_gate, trait: TRAITS.clew,
      lines: {
        opening: 'Hold the thread. I know the way out.',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'My brother knows every way through. All of them end here.',
        freed: 'Hold this end. Don\u2019t let go.',
        betray: 'Funny. Theseus also thought it led home.',
        death: 'Lost the thread.',
      },
      betrayMove: 'thread_door', boss: 'ariadne', mountId: 'minotaur', canBeBoss: true,
      headKey: 'star_crown', silhouetteKey: 'tiered skirt plus red ball',
      palette: { banner: '#D9A441', skirtA: '#D9A441', skirtB: '#2E5C9A', bolero: '#2E5C9A', hair: '#1B120C', stars: '#FFFFFF', thread: '#D3242E', skin: '#E3B896' },
      motif: { notes: ['A4', 'G4', 'F#4', 'Eb4'], midi: [69, 67, 66, 63], fast: false },
      bossDamageMult: 1.8,
      constellation: [[0.50, 0.02], [0.66, 0.10], [0.64, 0.36], [0.84, 0.58], [0.90, 0.95], [0.10, 0.95], [0.16, 0.58], [0.34, 0.10]],
    },
    pandora: {
      id: 'pandora', name: 'Pandora', epithet: 'the All-Gifted', fullName: 'Pandora the All-Gifted', order: 7,
      myth: 'The first woman, given gifts by every god. She opened the jar that loosed every ill on the world; only Hope stayed inside.',
      role: 'random wildcard', weakness: 'unpredictable',
      stats: { hp: 120, move: 210, speed: 210, might: 1.00, haste: 1.00, armour: 1, armor: 1, magnet: 88, crit: 0.05, luck: 25 },
      slots: { A: 'jar_of_ills', B: 'swarm_of_woes', C: 'borrowed_gift', D: 'hopes_light' },
      startWeapon: 'jar_of_ills', weaponPool: ['jar_of_ills', 'swarm_of_woes', 'borrowed_gift', 'hopes_light'],
      ability: ABILITIES.open_the_lid, trait: TRAITS.gift_bearer,
      lines: {
        opening: 'One little look can\u2019t hurt. Can it?',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'Everything\u2019s out of the jar now. Want to see?',
        freed: 'Thank you! Don\u2019t worry about the jar. Nobody ever opens it.',
        betray: 'I just had to peek.',
        death: 'Well. Hope\u2019s still in there.',
      },
      betrayMove: 'jar_fwoop', boss: 'pandora', mountId: 'pithos_of_ills', canBeBoss: true,
      headKey: 'flowers', silhouetteKey: 'girl hugging a big jar',
      palette: { banner: '#E05A9B', chiton: '#F1E9D2', hem: ['#E23B3B', '#FF9A3D', '#FFD54A', '#6BE36B', '#49A3FF', '#B36BFF'], flowers: '#F48FB1', skin: '#E9C9A3', highlight: '#F7E3CC', pithos: '#C2622D', band: '#1A1A1A', motes: '#B06BFF', hair: '#5A3A22' },
      motif: { notes: ['Eb4', 'F#4', 'G4', 'Bb4'], midi: [63, 66, 67, 70], fast: false },
      bossDamageMult: 1.0,
      constellation: [[0.50, 0.05], [0.65, 0.14], [0.63, 0.36], [0.86, 0.52], [0.80, 0.95], [0.20, 0.95], [0.14, 0.52], [0.35, 0.14]],
    },
    orpheus: {
      id: 'orpheus', name: 'Orpheus', epithet: 'of Thrace', fullName: 'Orpheus of Thrace', order: 8,
      myth: 'The singer whose lyre charmed beasts and stones, even Cerberus. He walked out of the Underworld and lost Eurydice by looking back.',
      role: 'sound rings, crowd control', weakness: 'weak single target until Echo Choir',
      stats: { hp: 115, move: 215, speed: 215, might: 1.00, haste: 0.95, armour: 1, armor: 1, magnet: 100, crit: 0.05, luck: 0 },
      slots: { A: 'lyre_pulse', B: 'skipping_song', C: 'lament', D: 'echo_choir' },
      startWeapon: 'lyre_pulse', weaponPool: ['lyre_pulse', 'skipping_song', 'lament', 'echo_choir'],
      ability: ABILITIES.song_of_stillness, trait: TRAITS.tempo,
      lines: {
        opening: 'I will not look back. Not this time.',   // the summon reveal's quote (PLAYTEST2 §3.2)
        thrall: 'The dead love my new song. Stay. Listen.',
        freed: 'Thank you, friend. Now, whatever you do, don\u2019t look back.',
        betray: 'You looked. Everyone looks.',
        death: 'I should have kept playing.',
      },
      betrayMove: 'dont_look_back', boss: 'orpheus', mountId: 'cerberus', canBeBoss: true,
      headKey: 'laurel_wreath', silhouetteKey: 'lyre plus wreath',
      palette: { banner: '#5DA9E9', chlamys: '#5DA9E9', chiton: '#F1E9D2', wreath: '#6FAE3E', hair: '#2A1A10', lyre: '#FFD66B', notes: '#FFD66B', skin: '#D9A882' },
      motif: { notes: ['D4', 'F#4', 'A4', 'D5'], midi: [62, 66, 69, 74], fast: false, arpeggio: true },
      bossDamageMult: 0.9,
      constellation: [[0.50, 0.05], [0.67, 0.12], [0.63, 0.36], [0.84, 0.58], [0.82, 0.95], [0.18, 0.95], [0.16, 0.58], [0.33, 0.12]],
    },
  };
  for (const id in RUNNERS) RUNNERS[id].gachaOnly = false;

  /* GODS §1: the 11 gacha-only runners ("Olympians and heroes"). A start runner only: never a boss, never in the thrall, never
   * betrays (betrayMove null, no betray_<id> sound). Slots C and D borrow existing passives (WEAPONS[w].sharedWith). */
  const GOD_DEFS = [
    { id: 'zeus', rarity: 'legendary', name: 'Zeus', epithet: 'Father of the Sky', fullName: 'Zeus, Father of the Sky',
      myth: 'King of the gods, who split the world with his brothers and took the sky.',
      role: 'lightning, chain damage, storm', weakness: 'bolts are single-target until they arc',
      stats: { hp: 130, speed: 215, might: 1.05, haste: 1.0, armour: 2, magnet: 90, crit: 0.05, luck: 0 },
      slots: { A: 'thunderbolt_cast', B: 'chain_lightning', C: 'corona_burst', D: 'olympic_discus' },
      ability: 'wrath_of_olympus', trait: 'king_of_gods',
      lines: { opening: 'The sky is mine. The road is next.', betrayed: 'Betrayed? I invented betrayal.', death: 'Thunder... fades.' },
      headKey: 'storm_laurel', silhouetteKey: 'lightning laurel plus bolt',
      palette: { banner: '#6FB6F0', skin: '#E3B38A', hair: '#F4F1EA', cloth: '#6FB6F0', cloth2: '#FFFFFF', belt: '#E8B23A', eye: '#4FC3FF', bolt: '#FFE36B' },
      motif: { notes: ['C4', 'G4', 'C5', 'E5'], midi: [60, 67, 72, 76], fast: false },
      constellation: [[0.50, 0.02], [0.70, 0.14], [0.58, 0.34], [0.86, 0.50], [0.62, 0.62], [0.80, 0.96], [0.20, 0.96], [0.24, 0.40]] },
    { id: 'poseidon', rarity: 'legendary', name: 'Poseidon', epithet: 'Earth-Shaker', fullName: 'Poseidon, Earth-Shaker',
      myth: 'Lord of the sea and the earthquake, who struck the ground and a horse leapt out.',
      role: 'piercing trident, waves, crowd control', weakness: 'slow throws; close foes slip under the trident',
      stats: { hp: 150, speed: 200, might: 1.05, haste: 1.0, armour: 3, magnet: 85, crit: 0.05, luck: 0 },
      slots: { A: 'trident_throw', B: 'tidal_wave', C: 'fleece_ward', D: 'hoplon_bash' },
      ability: 'earthshaker_flood', trait: 'tidebound',
      lines: { opening: 'Every road ends at my shore.', betrayed: 'The tide always turns.', death: 'Back to the deep.' },
      headKey: 'coral_crown', silhouetteKey: 'coral crown plus trident',
      palette: { banner: '#1F4E8C', skin: '#C99572', hair: '#2E9C8F', cloth: '#1F4E8C', cloth2: '#EAF6FF', belt: '#E39A5B', eye: '#3FBF9F', trident: '#E8B23A' },
      motif: { notes: ['A3', 'E4', 'A4', 'C5'], midi: [57, 64, 69, 72], fast: false },
      constellation: [[0.50, 0.04], [0.30, 0.10], [0.70, 0.10], [0.50, 0.40], [0.80, 0.60], [0.70, 0.95], [0.30, 0.95], [0.20, 0.60]] },
    { id: 'hades', rarity: 'epic', name: 'Hades', epithet: 'Lord of the Dead', fullName: 'Hades, Lord of the Dead',
      myth: 'Ruler of the dead, wealthiest of the gods, unseen beneath his helm.',
      role: 'bident sweeps, homing souls, drachma farmer', weakness: 'short bident reach',
      stats: { hp: 135, speed: 205, might: 1.0, haste: 1.0, armour: 2, magnet: 100, crit: 0.05, luck: 10 },
      slots: { A: 'bident_strike', B: 'soul_reap', C: 'moly_bloom', D: 'echo_choir' },
      ability: 'gates_of_hades', trait: 'wealth_below',
      lines: { opening: 'Everyone walks to me eventually. I\u2019ll drive.', betrayed: 'You\u2019ll be seeing me.', death: 'Home at last.' },
      headKey: 'dark_helm', silhouetteKey: 'smoking helm plus bident',
      palette: { banner: '#2C2A33', skin: '#AFC0CF', hair: '#1C1A22', cloth: '#2C2A33', cloth2: '#FF8A3D', eye: '#FFB347', helm: '#5A4A3A' },
      motif: { notes: ['D4', 'F4', 'Eb4', 'A3'], midi: [62, 65, 63, 57], fast: false },
      constellation: [[0.50, 0.04], [0.66, 0.16], [0.60, 0.40], [0.84, 0.62], [0.76, 0.96], [0.24, 0.96], [0.16, 0.62], [0.34, 0.16]] },
    { id: 'athena', rarity: 'epic', name: 'Athena', epithet: 'Grey-Eyed', fullName: 'Athena, Grey-Eyed',
      myth: 'Goddess of wisdom and war, sprung armoured from her father\u2019s head.',
      role: 'piercing spears, stone shield, shot ward', weakness: 'modest area damage',
      stats: { hp: 130, speed: 215, might: 1.0, haste: 0.95, armour: 3, magnet: 95, crit: 0.05, luck: 0 },
      slots: { A: 'owl_spear', B: 'aegis_bash', C: 'hoplon_bash', D: 'hunters_mark' },
      ability: 'owl_strategy', trait: 'owl_eyed',
      lines: { opening: 'Plan first. Then win.', betrayed: 'I foresaw this. Annoying.', death: 'A lesson, then.' },
      headKey: 'owl_helm', silhouetteKey: 'crested helm plus spear and aegis',
      palette: { banner: '#7C8B4A', skin: '#D9A77F', hair: '#3A2A20', cloth: '#7C8B4A', cloth2: '#D8D2B8', cuirass: '#C9A24A', eye: '#9AA7B4' },
      motif: { notes: ['E4', 'G4', 'B4', 'E5'], midi: [64, 67, 71, 76], fast: false },
      constellation: [[0.50, 0.00], [0.64, 0.10], [0.62, 0.34], [0.88, 0.50], [0.82, 0.95], [0.18, 0.95], [0.12, 0.50], [0.38, 0.10]] },
    { id: 'ares', rarity: 'epic', name: 'Ares', epithet: 'Bane of Mortals', fullName: 'Ares, Bane of Mortals',
      myth: 'God of war, loved by none of the gods, but feared by all.',
      role: 'melee sword, war hounds, berserker', weakness: 'must fight up close',
      stats: { hp: 160, speed: 205, might: 1.05, haste: 1.0, armour: 3, magnet: 70, crit: 0.08, luck: 0 },
      slots: { A: 'ares_sword', B: 'phobos_deimos', C: 'war_cry', D: 'pyre_of_oeta' },
      ability: 'bloodlust', trait: 'war_lust',
      lines: { opening: 'Finally, a fight!', betrayed: 'Coward!', death: 'Not... like this.' },
      headKey: 'war_crest', silhouetteKey: 'red crest plus sword and shield',
      palette: { banner: '#9E2A2A', skin: '#C08A62', hair: '#4A2A1A', cloth: '#9E2A2A', cuirass: '#B98B3E', crest: '#C8102E', eye: '#A0402A' },
      motif: { notes: ['E4', 'E4', 'Bb4', 'A4'], midi: [64, 64, 70, 69], fast: true },
      constellation: [[0.46, 0.02], [0.66, 0.12], [0.64, 0.36], [0.90, 0.56], [0.86, 0.95], [0.14, 0.95], [0.10, 0.56], [0.32, 0.18]] },
    { id: 'apollo', rarity: 'epic', name: 'Apollo', epithet: 'the Far-Shooter', fullName: 'Apollo, the Far-Shooter',
      myth: 'God of the sun, music and healing, whose arrows also carried plague.',
      role: 'burning arrows, plague clouds, healing', weakness: 'fragile up close',
      stats: { hp: 115, speed: 230, might: 1.0, haste: 0.95, armour: 1, magnet: 105, crit: 0.05, luck: 0 },
      slots: { A: 'sun_arrows', B: 'plague_volley', C: 'hopes_light', D: 'dionysus_vine' },
      ability: 'noonday_sun', trait: 'healer_god',
      lines: { opening: 'Let\u2019s make this bright.', betrayed: 'That was out of tune.', death: 'The sun sets.' },
      headKey: 'sun_disc', silhouetteKey: 'sun-disc headband plus bow',
      palette: { banner: '#F2C14E', skin: '#E8BC92', hair: '#F2C14E', cloth: '#FFFFFF', cloth2: '#F2C14E', eye: '#E8A020' },
      motif: { notes: ['G4', 'B4', 'D5', 'G5'], midi: [67, 71, 74, 79], fast: false, arpeggio: true },
      constellation: [[0.50, 0.00], [0.72, 0.10], [0.80, 0.34], [0.62, 0.52], [0.80, 0.95], [0.20, 0.95], [0.38, 0.52], [0.20, 0.34]] },
    { id: 'achilles', rarity: 'epic', name: 'Achilles', epithet: 'Swift-Footed', fullName: 'Achilles, Swift-Footed',
      myth: 'The greatest of the Greeks, dipped in the Styx and safe everywhere but the heel.',
      role: 'spear thrusts, hoplite allies, tank', weakness: 'short thrust reach',
      stats: { hp: 150, speed: 235, might: 1.05, haste: 1.0, armour: 3, magnet: 75, crit: 0.08, luck: 0 },
      slots: { A: 'pelian_spear', B: 'myrmidons', C: 'olympic_discus', D: 'war_cry' },
      ability: 'wrath_of_achilles', trait: 'near_invulnerable',
      lines: { opening: 'No one can touch me.', betrayed: 'Not the heel again!', death: 'Remember my name.' },
      headKey: 'plumed_helm', silhouetteKey: 'plumed helm plus spear and shield',
      palette: { banner: '#2C5DA8', skin: '#D8A27A', hair: '#E7C86A', cloth: '#2C5DA8', cuirass: '#C79B3B', bandage: '#FFFFFF', eye: '#3F7FD0' },
      motif: { notes: ['A4', 'A4', 'E5', 'D5'], midi: [69, 69, 76, 74], fast: true },
      constellation: [[0.50, 0.02], [0.68, 0.12], [0.64, 0.36], [0.86, 0.56], [0.88, 0.95], [0.12, 0.95], [0.14, 0.56], [0.36, 0.12]] },
    { id: 'hermes', rarity: 'rare', name: 'Hermes', epithet: 'the Messenger', fullName: 'Hermes, the Messenger',
      myth: 'Messenger of the gods, thief of Apollo\u2019s cattle on the day he was born.',
      role: 'speed, homing bolts, stampedes', weakness: 'the most fragile runner',
      stats: { hp: 105, speed: 285, might: 0.95, haste: 0.9, armour: 0, magnet: 130, crit: 0.05, luck: 10 },
      slots: { A: 'caduceus_bolt', B: 'stolen_cattle', C: 'golden_apples', D: 'loom_threads' },
      ability: 'winged_sprint', trait: 'fleet_herald',
      lines: { opening: 'Already there. Keep up.', betrayed: 'Hey, that was MY trick.', death: 'Message... delivered.' },
      headKey: 'petasos', silhouetteKey: 'winged hat plus caduceus',
      palette: { banner: '#F08A2E', skin: '#D9A77F', hair: '#6A4428', cloth: '#F08A2E', cloth2: '#FFFFFF', wings: '#FFFFFF', eye: '#8A6A3A' },
      motif: { notes: ['E5', 'D5', 'B4', 'G4'], midi: [76, 74, 71, 67], fast: true },
      constellation: [[0.40, 0.04], [0.60, 0.04], [0.62, 0.34], [0.86, 0.52], [0.84, 0.95], [0.16, 0.95], [0.14, 0.52], [0.38, 0.34]] },
    { id: 'artemis', rarity: 'rare', name: 'Artemis', epithet: 'Lady of the Hunt', fullName: 'Artemis, Lady of the Hunt',
      myth: 'Goddess of the hunt and the moon, twin of Apollo.',
      role: 'silver arrow fans, marks', weakness: 'fragile; weak against tough single foes early',
      stats: { hp: 110, speed: 250, might: 1.0, haste: 0.9, armour: 1, magnet: 100, crit: 0.08, luck: 0 },
      slots: { A: 'silver_arrows', B: 'hind_of_ceryneia', C: 'hunters_mark', D: 'golden_apples' },
      ability: 'moonfall', trait: 'huntress',
      lines: { opening: 'I never miss.', betrayed: 'The hunter becomes the hunted.', death: 'The moon will remember.' },
      headKey: 'crescent_bun', silhouetteKey: 'high bun with crescent plus silver bow',
      palette: { banner: '#3B3F8C', skin: '#E3B38A', hair: '#E8EEF5', cloth: '#3B3F8C', cloth2: '#C9D6E8', bow: '#C9D6E8', eye: '#B8C4D6' },
      motif: { notes: ['B4', 'A4', 'F#4', 'E4'], midi: [71, 69, 66, 64], fast: true },
      constellation: [[0.50, 0.02], [0.30, 0.20], [0.50, 0.40], [0.70, 0.20], [0.82, 0.60], [0.80, 0.96], [0.20, 0.96], [0.18, 0.60]] },
    { id: 'perseus', rarity: 'rare', name: 'Perseus', epithet: 'Gorgon-Slayer', fullName: 'Perseus, Gorgon-Slayer',
      myth: 'The hero who took Medusa\u2019s head using a mirrored shield.',
      role: 'returning harpe, shot reflection', weakness: 'mid range only',
      stats: { hp: 125, speed: 225, might: 1.0, haste: 1.0, armour: 2, magnet: 95, crit: 0.05, luck: 10 },
      slots: { A: 'harpe_slash', B: 'mirror_shield', C: 'fleece_ward', D: 'hydra_darts' },
      ability: 'gorgons_gaze', trait: 'gods_favour',
      lines: { opening: 'Don\u2019t look. Just run.', betrayed: 'Should\u2019ve used the shield.', death: 'Tell my mother...' },
      headKey: 'winged_cap', silhouetteKey: 'winged cap plus round mirror shield',
      palette: { banner: '#B23A2E', skin: '#C99572', hair: '#2A1C14', cloth: '#B23A2E', cloth2: '#DDE6EE', shield: '#DDE6EE', eye: '#3A2A1A' },
      motif: { notes: ['D4', 'A4', 'F4', 'E4'], midi: [62, 69, 65, 64], fast: false },
      constellation: [[0.50, 0.04], [0.66, 0.14], [0.62, 0.38], [0.88, 0.40], [0.80, 0.95], [0.20, 0.95], [0.16, 0.60], [0.34, 0.14]] },
    { id: 'medusa', rarity: 'rare', name: 'Medusa', epithet: 'the Gorgon', fullName: 'Medusa, the Gorgon',
      myth: 'Once a priestess, cursed by Athena so her gaze turns all to stone.',
      role: 'poison spit, stone gaze, control', weakness: 'low burst on bosses',
      stats: { hp: 120, speed: 205, might: 1.0, haste: 1.0, armour: 1, magnet: 90, crit: 0.05, luck: 0 },
      slots: { A: 'serpent_spit', B: 'stone_gaze', C: 'dionysus_vine', D: 'moly_bloom' },
      ability: 'gorgon_shriek', trait: 'stone_skin',
      lines: { opening: 'Look at me. I dare you.', betrayed: 'You couldn\u2019t even look me in the eye.', death: 'Finally... rest.' },
      headKey: 'snake_crown', silhouetteKey: 'crown of snakes, hands raised',
      palette: { banner: '#6A3E8C', skin: '#8DBF7A', hair: '#3E8C4A', cloth: '#6A3E8C', belt: '#E8B23A', snakes: '#3E8C4A', eye: '#F2E25A' },
      motif: { notes: ['C#4', 'D4', 'A4', 'G#4'], midi: [61, 62, 69, 68], fast: false },
      constellation: [[0.50, 0.04], [0.28, 0.12], [0.72, 0.12], [0.62, 0.40], [0.84, 0.62], [0.78, 0.96], [0.22, 0.96], [0.16, 0.62]] },
  ];
  packIn(GOD_DEFS, 'heroes');
  for (const gid of GACHA_RUNNERS) {          // RUNNERS keys stay in RUNNER_ORDER order
    const g = GOD_DEFS.find(d => d.id === gid);
    const s = g.stats;
    RUNNERS[g.id] = {
      id: g.id, name: g.name, epithet: g.epithet, fullName: g.fullName, order: RUNNER_ORDER.indexOf(g.id),
      rarity: g.rarity, gachaOnly: true,
      myth: g.myth, role: g.role, weakness: g.weakness,
      stats: { hp: s.hp, move: s.speed, speed: s.speed, might: s.might, haste: s.haste, armour: s.armour, armor: s.armour, magnet: s.magnet, crit: s.crit, luck: s.luck },
      slots: Object.assign({}, g.slots),
      startWeapon: g.slots.A, weaponPool: [g.slots.A, g.slots.B, g.slots.C, g.slots.D],
      ability: ABILITIES[g.ability], trait: TRAITS[g.trait],
      // thrall and freed are fallbacks only (never shown in normal play); a gacha-only runner never betrays (no `betray`)
      lines: { opening: g.lines.opening, thrall: g.lines.opening, freed: g.lines.opening, betrayed: g.lines.betrayed, death: g.lines.death, noThrall: 'Woven at Summon' },
      betrayMove: null, boss: null, mountId: null, canBeBoss: false,
      headKey: g.headKey, silhouetteKey: g.silhouetteKey,
      palette: g.palette, motif: g.motif,
      bossDamageMult: 1,
      constellation: g.constellation,
    };
  }

  /* RESTYLE §3.1: the two mapped weapons of each runner's buttons (both are in the runner's slots). ULTIMATE is always
   * RUNNERS[id].ability.id. Every other weapon (and labrys_whirl, lament: always-on auras) stays a passive that auto-fires.
   * A slot holding an evolved form drives the evolved weapon: core resolves by slot, slotOf(buttons.attack). */
  const BUTTONS = {
    alkaios:     { attack: 'nemean_club',     special: 'hoplite_javelin' },
    deianira:    { attack: 'robe_of_nessus',  special: 'centaur_blood' },
    atalanta:    { attack: 'calydonian_bow',  special: 'boar_tusk_spear' },
    medea:       { attack: 'hecates_bolt',    special: 'cauldron_splash' },
    circe:       { attack: 'swine_wand',      special: 'kykeon_goblet' },
    penthesilea: { attack: 'pelta_rush',      special: 'amazon_riders' },
    ariadne:     { attack: 'red_thread',      special: 'ghost_bull' },
    pandora:     { attack: 'jar_of_ills',     special: 'swarm_of_woes' },
    orpheus:     { attack: 'lyre_pulse',      special: 'skipping_song' },
    // GODS §1.1: every gacha-only runner: ATTACK = slot A, SPECIAL = slot B
    hermes:      { attack: 'caduceus_bolt',   special: 'stolen_cattle' },
    artemis:     { attack: 'silver_arrows',   special: 'hind_of_ceryneia' },
    perseus:     { attack: 'harpe_slash',     special: 'mirror_shield' },
    medusa:      { attack: 'serpent_spit',    special: 'stone_gaze' },
    athena:      { attack: 'owl_spear',       special: 'aegis_bash' },
    ares:        { attack: 'ares_sword',      special: 'phobos_deimos' },
    apollo:      { attack: 'sun_arrows',      special: 'plague_volley' },
    achilles:    { attack: 'pelian_spear',    special: 'myrmidons' },
    hades:       { attack: 'bident_strike',   special: 'soul_reap' },
    poseidon:    { attack: 'trident_throw',   special: 'tidal_wave' },
    zeus:        { attack: 'thunderbolt_cast', special: 'chain_lightning' },
  };
  packIn(BUTTONS, 'buttons');
  for (const id in RUNNERS) RUNNERS[id].buttons = Object.assign({}, BUTTONS[id] || { attack: RUNNERS[id].slots.A, special: RUNNERS[id].slots.B });

  /* DUEL §3.6: ATTACK combos while R.duel.on (the road is unchanged). RUNNERS[id].duel =
   *   { style: 'melee'|'mid'|'ranged', reach (u), dmgMult (per-runner balance knob, §3.13), poiseMult, steps: [step] }
   * step = { act: 'strike'|'fire', weight (strike only: share of the live ATTACK weapon's DPS), poise, gap (s until the next step
   *   may start), arc (deg, strike), reach (u, strike; default duel.reach), lunge (u toward the boss over DUEL.combo.lungeSec),
   *   hitstop (s), anim: 'strike'|'cast', step (art pose 1..4), sfx (swing sound; null = the weapon's own fire sound),
   *   extra: null | {shockR, shockDmg} | {knockBoss} | {slow: {mult, sec}} | {burn: {dps, sec}} | {backstep} }
   * Strike damage (core) = wDps × gap × weight × DUEL.combo.strikeDpsMult × duel.dmgMult, wDps from the live ATTACK weapon's
   * w.stats. In `extra`, shockDmg and burn.dps are FRACTIONS of that step's damage (the step's damage only exists at run time):
   * Alkaios's slam shock = 0.4 × the step's damage, Deianira's firebrand burn = 0.15 × the step's damage per s for 2 s.
   * Every strike swings the runner's ATTACK weapon (RUNNERS[id].buttons.attack; Penthesilea: her pelta, not the labrys). */
  const HS = [0.035, 0.045, 0.05], HS_FINAL = 0.09;   // = JUICE.hitstop.comboSteps / comboFinal
  function cStrike(stepNo, weight, poise, gap, o) {
    return Object.assign({ act: 'strike', weight, poise, gap, arc: 120, reach: null, lunge: 0, hitstop: HS[Math.min(stepNo, 3) - 1], anim: 'strike', step: stepNo, sfx: 'combo_swish', extra: null }, o || {});
  }
  function cFire(stepNo, poise, gap) {
    return { act: 'fire', poise, gap, lunge: 0, hitstop: HS[Math.min(stepNo, 3) - 1], anim: 'cast', step: stepNo, sfx: null, extra: null };
  }
  function cFinal(weight, poise, gap, o) {
    return Object.assign(cStrike(4, weight, poise, gap, o), { hitstop: HS_FINAL });
  }
  const DUEL_COMBOS = {
    alkaios: { style: 'melee', reach: 120, steps: [
      cStrike(1, 0.9, 8, 0.30), cStrike(2, 0.9, 9, 0.30), cStrike(3, 1.0, 10, 0.32, { lunge: 20 }),
      cFinal(1.4, 22, 0.55, { extra: { shockR: 90, shockDmg: 0.4 } }) ] },                       // two-handed club slam
    penthesilea: { style: 'melee', reach: 125, steps: [
      cStrike(1, 0.9, 7, 0.28), cStrike(2, 0.9, 7, 0.28), cStrike(3, 1.0, 12, 0.34, { extra: { knockBoss: 20 } }),   // edge cut, backhand cut, pelta bash
      cFinal(1.4, 20, 0.55, { arc: 360 }) ] },                                                       // the pelta thrown point-blank and caught
    ariadne: { style: 'mid', reach: 200, steps: [
      cStrike(1, 0.9, 6, 0.32), cStrike(2, 0.9, 6, 0.32),                                            // thread whip
      cFinal(1.4, 18, 0.55, { reach: 220 }) ] },                                                     // thread snap
    orpheus: { style: 'mid', reach: 180, steps: [
      cFire(1, 6, 0.40), cFire(2, 6, 0.40),                                                          // lyre pulse
      cFinal(1.4, 20, 0.55, { arc: 360, reach: 160 }) ] },                                           // crescendo
    atalanta: { style: 'ranged', reach: 110, steps: [
      cFire(1, 4, 0.22), cFire(2, 4, 0.22), cFire(3, 4, 0.22),
      cFinal(1.4, 16, 0.50, { reach: 110, extra: { backstep: 80 } }) ] },                            // spinning kick, then a step back
    medea: { style: 'ranged', reach: 160, steps: [
      cFire(1, 5, 0.35), cFire(2, 5, 0.35),
      cFinal(1.4, 18, 0.55, { reach: 160, arc: 120 }) ] },                                           // hex burst
    circe: { style: 'ranged', reach: 150, steps: [
      cFire(1, 5, 0.32), cFire(2, 5, 0.32),
      cFinal(1.4, 18, 0.55, { extra: { slow: { mult: 0.2, sec: 1 } } }) ] },                         // wand flare
    deianira: { style: 'ranged', reach: 140, steps: [
      cFire(1, 5, 0.45), cFire(2, 5, 0.45),
      cFinal(1.4, 18, 0.55, { extra: { burn: { dps: 0.15, sec: 2 } } }) ] },                         // firebrand
    pandora: { style: 'ranged', reach: 130, steps: [
      cFire(1, 4, 0.35), cFire(2, 4, 0.35),
      cFinal(1.4, 18, 0.55) ] },                                                                     // the jar's lid swung
    // GODS §1.6: the 11 gacha-only runners (only keys the duel code already reads)
    zeus: { style: 'ranged', reach: 170, steps: [
      cFire(1, 5, 0.35), cFire(2, 5, 0.35),
      cFinal(1.4, 20, 0.55, { reach: 170, extra: { shockR: 80, shockDmg: 0.5 } }) ] },               // bolt from the sky
    poseidon: { style: 'mid', reach: 190, steps: [
      cStrike(1, 0.9, 7, 0.32), cStrike(2, 0.9, 7, 0.32),
      cFinal(1.4, 22, 0.55, { reach: 200, extra: { knockBoss: 25 } }) ] },                          // trident jab, jab, wave
    hades: { style: 'mid', reach: 160, steps: [
      cStrike(1, 0.9, 7, 0.32), cStrike(2, 1.0, 8, 0.32),
      cFinal(1.4, 20, 0.55, { arc: 120 }) ] },                                                       // bident sweeps, soul burst
    athena: { style: 'melee', reach: 140, steps: [
      cStrike(1, 0.9, 7, 0.30), cStrike(2, 0.9, 8, 0.30), cStrike(3, 1.0, 10, 0.32, { lunge: 20 }),
      cFinal(1.4, 22, 0.55, { extra: { knockBoss: 20 } }) ] },                                       // spear, spear, aegis bash
    ares: { style: 'melee', reach: 125, steps: [
      cStrike(1, 0.9, 8, 0.28), cStrike(2, 0.9, 8, 0.28), cStrike(3, 1.0, 10, 0.30),
      cFinal(1.4, 24, 0.55, { lunge: 30 }) ] },
    apollo: { style: 'ranged', reach: 150, steps: [
      cFire(1, 4, 0.30), cFire(2, 4, 0.30),
      cFinal(1.4, 18, 0.55, { extra: { burn: { dps: 0.15, sec: 2 } } }) ] },
    achilles: { style: 'melee', reach: 135, steps: [
      cStrike(1, 0.9, 8, 0.28), cStrike(2, 0.9, 8, 0.28), cStrike(3, 1.0, 11, 0.32, { lunge: 30 }),
      cFinal(1.4, 24, 0.55, { reach: 160 }) ] },
    hermes: { style: 'ranged', reach: 130, steps: [
      cFire(1, 4, 0.22), cFire(2, 4, 0.22), cFire(3, 4, 0.22),
      cFinal(1.4, 16, 0.50, { extra: { backstep: 80 } }) ] },
    artemis: { style: 'ranged', reach: 120, steps: [
      // fire gaps 0.30 (GODS §1.6 said 0.24): each fire step looses her whole 3-arrow volley, so at 0.24 she beat boss 1 in about
      // 9-14 s against the 20-runner median of ~18 s with dmgMult already at its 0.7 floor (integration, DUEL §3.13 assert 3)
      cFire(1, 4, 0.30), cFire(2, 4, 0.30), cFire(3, 4, 0.30),
      cFinal(1.4, 16, 0.50, { reach: 120, extra: { backstep: 60 } }) ] },
    perseus: { style: 'melee', reach: 120, steps: [
      cStrike(1, 0.9, 7, 0.28), cStrike(2, 0.9, 7, 0.28),
      cFinal(1.4, 20, 0.55, { extra: { slow: { mult: 0.2, sec: 1 } } }) ] },
    medusa: { style: 'ranged', reach: 150, steps: [
      cFire(1, 5, 0.32), cFire(2, 5, 0.32),
      cFinal(1.4, 18, 0.55, { arc: 120, extra: { slow: { mult: 0.3, sec: 1 } } }) ] },
  };
  // D1b (DESIGN §18 "Duel tuning"): per-runner duel balance from test/duel_tuning.json (start 1 / 1; dmgMult in 0.5..1.4, DUEL §3.13 assert 3)
  // PLAYTEST2 §4.4: floor 0.7 -> 0.5; atalanta and ariadne 1.0, medea, artemis and achilles 0.55, pandora 0.5 are its start values
  const DUEL_RUNNER_TUNE = {
    alkaios: { dmgMult: 1.4, poiseMult: 1.5 }, deianira: { dmgMult: 1.05, poiseMult: 1 }, atalanta: { dmgMult: 1, poiseMult: 1 },
    medea: { dmgMult: 0.55, poiseMult: 0.5 }, circe: { dmgMult: 0.9, poiseMult: 1 }, penthesilea: { dmgMult: 0.9, poiseMult: 1 },
    ariadne: { dmgMult: 1, poiseMult: 1 }, pandora: { dmgMult: 0.5, poiseMult: 0.3 }, orpheus: { dmgMult: 0.7, poiseMult: 1 },
    // GODS §1.6: tuned by the sim (G6, boss-1 median within ±25 % of the 20-runner median; 0.7..1.4 at 0.05 steps; test/duel_tuning.json)
    hermes: { dmgMult: 0.7, poiseMult: 1 }, artemis: { dmgMult: 0.55, poiseMult: 1 }, perseus: { dmgMult: 1, poiseMult: 1 },
    medusa: { dmgMult: 1.15, poiseMult: 1 }, athena: { dmgMult: 1, poiseMult: 1.3 }, ares: { dmgMult: 0.7, poiseMult: 1.4 },
    apollo: { dmgMult: 0.85, poiseMult: 1 }, achilles: { dmgMult: 0.55, poiseMult: 1.4 }, hades: { dmgMult: 0.7, poiseMult: 1 },
    poseidon: { dmgMult: 1, poiseMult: 1 }, zeus: { dmgMult: 0.8, poiseMult: 1 },
  };
  packIn(DUEL_COMBOS, 'combos', { cStrike, cFire, cFinal }); packIn(DUEL_RUNNER_TUNE, 'tune');
  for (const id in RUNNERS) {
    const c = DUEL_COMBOS[id];
    for (const st of c.steps) if (st.act === 'strike' && st.reach == null) st.reach = c.reach;   // default = duel.reach
    const t = DUEL_RUNNER_TUNE[id] || { dmgMult: 1, poiseMult: 1 };
    RUNNERS[id].duel = { style: c.style, reach: c.reach, dmgMult: t.dmgMult, poiseMult: t.poiseMult, steps: c.steps };
  }

  const HEAD_KEYS = {
    lion_hood: { id: 'lion_hood', runner: 'alkaios', desc: 'Alkaios\u2019 lion hood' },
    braid: { id: 'braid', runner: 'deianira', desc: 'Deianira\u2019s gold-wrapped braid' },
    ponytail: { id: 'ponytail', runner: 'atalanta', desc: 'Atalanta\u2019s ponytail' },
    sun_diadem: { id: 'sun_diadem', runner: 'medea', desc: 'Medea\u2019s sun-ray diadem' },
    golden_hair: { id: 'golden_hair', runner: 'circe', desc: 'Circe\u2019s long golden hair' },
    crested_helmet: { id: 'crested_helmet', runner: 'penthesilea', desc: 'Penthesilea\u2019s crested helmet' },
    star_crown: { id: 'star_crown', runner: 'ariadne', desc: 'Ariadne\u2019s star crown' },
    flowers: { id: 'flowers', runner: 'pandora', desc: 'Pandora\u2019s flowers' },
    laurel_wreath: { id: 'laurel_wreath', runner: 'orpheus', desc: 'Orpheus\u2019 laurel wreath' },
    // GODS §1.7
    storm_laurel: { id: 'storm_laurel', runner: 'zeus', desc: 'Zeus\u2019 gold laurel with three lightning spikes over white curls' },
    coral_crown: { id: 'coral_crown', runner: 'poseidon', desc: 'Poseidon\u2019s coral-gold three-point crown on wavy sea-green hair' },
    dark_helm: { id: 'dark_helm', runner: 'hades', desc: 'Hades\u2019 Helm of Darkness with a plume of black smoke' },
    owl_helm: { id: 'owl_helm', runner: 'athena', desc: 'Athena\u2019s crested helmet pushed up over a dark braid' },
    war_crest: { id: 'war_crest', runner: 'ares', desc: 'Ares\u2019 bronze helmet with a red horsehair crest' },
    sun_disc: { id: 'sun_disc', runner: 'apollo', desc: 'Apollo\u2019s sun-disc headband on golden curls' },
    plumed_helm: { id: 'plumed_helm', runner: 'achilles', desc: 'Achilles\u2019 plumed bronze helmet over blond hair' },
    petasos: { id: 'petasos', runner: 'hermes', desc: 'Hermes\u2019 winged petasos hat' },
    crescent_bun: { id: 'crescent_bun', runner: 'artemis', desc: 'Artemis\u2019 high silver bun with a crescent-moon circlet' },
    winged_cap: { id: 'winged_cap', runner: 'perseus', desc: 'Perseus\u2019 bronze winged cap' },
    snake_crown: { id: 'snake_crown', runner: 'medusa', desc: 'Medusa\u2019s crown of cartoon snakes' },
  };

  packIn(HEAD_KEYS, 'headKeys');
  /* ------------------------------------------------------------------ */
  /* Weapons (DESIGN §4.1-§4.9)                                          */
  /* ------------------------------------------------------------------ */
  /*
   * Every level row holds the FINAL stats at that level (weapons.js reads w.stats directly).
   * Shared level fields (always present, finite numbers; 0 = not used):
   *   damage    per hit, or per tick for tick weapons (zones, auras, tethers, strips, orbits)
   *   dps       tick weapons only: damage per second; damage = dps × tick
   *   tick      per-enemy re-hit interval / zone tick (the projectile's hitCooldown), s
   *   cooldown  s between fire() calls; 0 for always-on weapons (alwaysOn: true, driven by update())
   *   speed     projectile or ring speed, u/s (orbits use omega, rad/s)
   *   pierce    enemies a shot passes through; PIERCE_ALL (999) = every enemy
   *   area      radius of the effect area (zone, burst, pulse, aura, orbit path, cone range), u
   *   radius    hit radius of each projectile or orbiting object, u
   *   count     projectiles / objects / summons / lines per cast
   *   duration  how long the effect lasts (zone life, status, mark, summon life), s
   *   range     max travel or reach, u (0 = until it leaves the view / targeting range)
   *   knock     knockback, u
   * Weapon-specific fields are documented on each weapon. Flags are 0/1 numbers.
   */
  const CORE_LEVEL_FIELDS = ['damage', 'cooldown', 'speed', 'pierce', 'area', 'radius', 'count', 'duration', 'range', 'tick', 'knock'];
  const AREA_ARCHETYPES = ['pulse', 'aura', 'orbit', 'cone', 'strip', 'sweep', 'tether', 'zone'];

  function defWeapon(def) {
    const base = Object.assign({}, def.base);
    for (const k of CORE_LEVEL_FIELDS) if (base[k] === undefined) base[k] = 0;
    const derive = s => { if (s.dps !== undefined && s.tick > 0) s.damage = round2(s.dps * s.tick); return s; };
    const levels = [derive(base)];
    for (const up of def.ups) levels.push(derive(Object.assign({}, levels[levels.length - 1], up.set)));
    const isArea = AREA_ARCHETYPES.indexOf(def.archetype) >= 0 || def.lands === 'zone' || def.areaBoss === true;
    // GODS §1.4: projectile / effect / ally = art hints for the new weapons (art_fx kinds), only set when given
    return Object.assign({
      id: def.id, name: def.name, owner: def.owner, slot: def.slot,
      archetype: def.archetype, behaviour: def.archetype, lands: def.lands || null,
      targeting: def.targeting, desc: def.desc,
      damageType: def.damageType || 'normal',
      alwaysOn: !!def.alwaysOn,
      bossMult: isArea ? AREA_BOSS_MULT : 1.0,
      maxLevel: 5,
      levels,
      levelText: [def.desc].concat(def.ups.map(u => u.text)),
      notes: def.notes || '',
      sound: 'fire_' + def.id,
      evolution: def.evolution ? Object.assign({ base: def.id }, def.evolution) : null,
    }, def.projectile ? { projectile: def.projectile } : null, def.effect ? { effect: def.effect } : null, def.ally ? { ally: def.ally } : null);
  }

  const WEAPON_DEFS = [
    /* ---------------- Alkaios ---------------- */
    { id: 'nemean_club', name: 'Club of Nemea', owner: 'alkaios', slot: 'A', archetype: 'boomerang', targeting: 'nearest',
      desc: 'A spinning olivewood club flies out 300 u at the nearest enemy (else straight ahead) and returns, hitting on the way out and back.',
      notes: 'fallback target: ahead. spread = degrees between clubs.',
      base: { damage: 18, cooldown: 1.4, speed: 490, pierce: PIERCE_ALL, area: 24, radius: 24, count: 1, spread: 15, range: 300, tick: 0.4 },
      ups: [
        { text: '+6 damage', set: { damage: 24 } },
        { text: '+1 club (15\u00b0 spread), damage \u00d70.62', set: { count: 2, damage: 15 } },
        { text: 'Cooldown \u221215%', set: { cooldown: 1.19 } },
        { text: 'Club size +30%, +4 damage', set: { area: 31.2, radius: 31.2, damage: 19 } },
      ],
      evolution: { id: 'twelve_labours', name: 'Twelve Labours', blessing: 'ares_fury',
        desc: 'Three clubs; each club that returns to the runner releases a 120 u shockwave for 40.',
        stats: { count: 3 }, params: { clubs: 3, returnShock: { r: 120, damage: 40 } } } },
    { id: 'hoplite_javelin', name: 'Hoplite Javelin', owner: 'alkaios', slot: 'B', archetype: 'straight', targeting: 'nearest',
      desc: 'A bronze spear thrown at the nearest enemy, piercing 3.',
      notes: 'delay = seconds between javelins; each extra javelin goes to the next nearest enemy.',
      base: { damage: 26, cooldown: 1.8, speed: 840, pierce: 3, radius: 6, count: 1, delay: 0.15 },
      ups: [
        { text: '+1 javelin (0.15 s later, at the next nearest), damage \u00d70.65', set: { count: 2, damage: 17 } },
        { text: '+5 damage', set: { damage: 22 } },
        { text: 'Pierce +3', set: { pierce: 6 } },
        // a SPECIAL is never ready before specialMinCd (3.5 s), so a level of a fast one may not be a shorter wait
        { text: '+1 javelin', set: { count: 3, damage: 20 } },
      ] },
    { id: 'olympic_discus', name: 'Olympic Discus', owner: 'alkaios', slot: 'C', archetype: 'ricochet', targeting: 'nearest',
      desc: 'A discus that ricochets from the nearest enemy to the nearest unhit enemy within 240 u, 4 times.',
      notes: 'bounces = ricochets after the first hit; bounceRange = search radius for the next target.',
      base: { damage: 14, cooldown: 2.2, speed: 650, pierce: 0, area: 14, radius: 14, count: 1, spread: 20, bounces: 4, bounceRange: 240 },
      ups: [
        { text: '+2 bounces', set: { bounces: 6 } },
        { text: '+6 damage', set: { damage: 20 } },
        { text: '+1 discus, damage \u00d70.65', set: { count: 2, damage: 13 } },
        { text: '+3 bounces, cooldown \u221220%', set: { bounces: 9, cooldown: 1.76 } },
      ] },
    { id: 'hoplon_bash', name: 'Hoplon Bash', owner: 'alkaios', slot: 'D', archetype: 'pulse', targeting: 'self',
      desc: 'The shield pulses out a ring (r 95) that damages enemies and knocks them back 190 u.',
      notes: 'speed = ring growth u/s (not in DESIGN; 95 u in 0.2 s). stun in s.',
      base: { damage: 10, cooldown: 3.0, speed: 480, pierce: PIERCE_ALL, area: 95, count: 1, knock: 190, stun: 0 },
      ups: [
        { text: 'Radius +20%', set: { area: 114 } },
        { text: '+5 damage', set: { damage: 15 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 2.4 } },
        { text: 'Stuns for 0.6 s', set: { stun: 0.6 } },
      ] },

    /* ---------------- Deianira ---------------- */
    { id: 'robe_of_nessus', name: 'Robe of Nessus', owner: 'deianira', slot: 'A', archetype: 'lob', lands: 'zone', targeting: 'densest', damageType: 'poison',
      desc: 'A fluttering robe lands on the densest crowd (0.5 s flight) and becomes a green venom cloud: r 100, 8 dps poison for 3 s.',
      notes: 'flight = lob time, s. count > 1: the next robe lands on the next-densest cell. follow 1 = each cloud follows the enemy it landed on.',
      base: { dps: 8, tick: 0.5, cooldown: 2.4, speed: 0, pierce: PIERCE_ALL, area: 100, count: 1, duration: 3, flight: 0.5, follow: 0 },
      ups: [
        { text: 'Cloud radius +15%', set: { area: 115 } },
        { text: '+1 robe (on the second-densest cell), poison \u00d70.75', set: { count: 2, dps: 6 } },
        { text: 'Poison +25%', set: { dps: 7.5 } },
        { text: 'Clouds last +2 s and follow the enemy they landed on, poison \u00d70.8', set: { duration: 5, follow: 1, dps: 6 } },
      ],
      evolution: { id: 'shirt_of_fire', name: 'Shirt of Fire', blessing: 'hephaestus_forge',
        desc: 'Clouds burn orange (burn) at 14 dps and explode on expiry for 60 in 120 u.',
        stats: { dps: 14, damage: 7 }, damageType: 'burn', params: { burn: 1, expireBurst: { r: 120, damage: 60 } } } },
    { id: 'hydra_darts', name: 'Hydra Darts', owner: 'deianira', slot: 'B', archetype: 'straight', targeting: 'nearest', damageType: 'poison',
      desc: 'Fast darts at the nearest enemy; each applies poison (12 over 3 s), stacking 5 times.',
      notes: 'poison status: {dps: poisonDps, sec: poisonSec, stacks: poisonStacks}.',
      base: { damage: 6, cooldown: 0.5, speed: 950, pierce: 0, radius: 5, count: 1, spread: 8, duration: 3, poisonDps: 4, poisonSec: 3, poisonStacks: 5 },
      ups: [
        { text: '+1 dart', set: { count: 2 } },
        { text: 'Poison +6 (18 over 3 s)', set: { poisonDps: 6 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 0.4 } },
        { text: 'Pierce 2', set: { pierce: 2 } },
      ] },
    { id: 'centaur_blood', name: 'Centaur Blood', owner: 'deianira', slot: 'C', archetype: 'lob', lands: 'zone', targeting: 'random', damageType: 'poison',
      desc: 'A vial of centaur blood (0.6 s arc) shatters on a random enemy into a poison puddle: r 68, 10 dps for 4 s.',
      notes: 'slow = fraction while inside the puddle.',
      base: { dps: 10, tick: 0.5, cooldown: 1.6, speed: 0, pierce: PIERCE_ALL, area: 68, count: 1, duration: 4, flight: 0.6, slow: 0 },
      ups: [
        { text: '+1 vial, poison \u00d70.65', set: { count: 2, dps: 6.5 } },
        { text: 'Puddle radius +20%', set: { area: 81.6 } },
        { text: '+2 dps', set: { dps: 8.5 } },
        { text: 'Puddles slow enemies 30%', set: { slow: 0.3 } },
      ] },
    { id: 'pyre_of_oeta', name: 'Pyre of Oeta', owner: 'deianira', slot: 'D', archetype: 'aura', targeting: 'self', damageType: 'burn', alwaysOn: true,
      desc: 'A ring of flame round the runner (r 75): 12 dps burn, on for 4 s, off for 2 s.',
      notes: 'onSec/offSec cycle (offSec 0 = always lit). vuln = extra damage burning enemies take from every source.',
      base: { dps: 12, tick: 0.5, cooldown: 0, speed: 0, pierce: PIERCE_ALL, area: 75, count: 1, duration: 4, onSec: 4, offSec: 2, vuln: 0 },
      ups: [
        { text: 'Radius +20%', set: { area: 90 } },
        { text: '+6 dps', set: { dps: 18 } },
        { text: 'Always on, flame \u00d70.83', set: { offSec: 0, dps: 15 } },
        { text: 'Radius +25%; burning enemies take +15% damage from every source', set: { area: 112.5, vuln: 0.15 } },
      ] },

    /* ---------------- Atalanta ---------------- */
    { id: 'calydonian_bow', name: 'Calydonian Bow', owner: 'atalanta', slot: 'A', archetype: 'straight', targeting: 'nearest',
      desc: 'Rapid arrows at the nearest enemy, piercing 1.',
      notes: 'critAdd = extra crit chance on this weapon only. spread = fan angle, degrees.',
      base: { damage: 9, cooldown: 0.35, speed: 1200, pierce: 1, radius: 5, count: 1, spread: 6, critAdd: 0 },
      ups: [
        { text: '+1 arrow (6\u00b0 fan), damage \u00d70.67', set: { count: 2, damage: 6 } },
        { text: '+1.5 damage', set: { damage: 7.5 } },
        { text: 'Pierce +1', set: { pierce: 2 } },
        { text: 'Cooldown \u221220%, +10% crit on this weapon', set: { cooldown: 0.28, critAdd: 0.10 } },
      ],
      evolution: { id: 'bow_of_the_moon', name: 'Bow of the Moon', blessing: 'artemis_aim',
        desc: 'Every 5th volley adds a 7-arrow silver fan dealing \u00d73.',
        stats: {}, params: { moonEvery: 5, moonArrows: 7, moonMult: 3, moonSpread: 42 } } },
    { id: 'boar_tusk_spear', name: 'Boar-Tusk Spear', owner: 'atalanta', slot: 'B', archetype: 'straight', targeting: 'ahead',
      desc: 'A boar-tusk spear thrown ahead; it flies 350 u through everything, then drops.',
      notes: 'behind 1 = a second spear is thrown (PLAYTEST1 \u00a71.6: at the second-nearest enemy ahead, or +25\u00b0 from the first; the param name is kept for saves).',
      base: { damage: 30, cooldown: 2.6, speed: 950, pierce: PIERCE_ALL, radius: 8, count: 1, range: 350, behind: 0 },
      ups: [
        { text: '+10 damage', set: { damage: 40 } },
        { text: 'A second throw', set: { behind: 1 } },
        { text: '+10 damage', set: { damage: 50 } },      // a shorter wait would do nothing (specialMinCd)
        { text: '+6 damage, knockback 160', set: { damage: 56, knock: 160 } },
      ] },
    { id: 'golden_apples', name: 'Golden Apples', owner: 'atalanta', slot: 'C', archetype: 'special', targeting: 'ahead', areaBoss: true,
      desc: 'A golden apple rolls up the road from the runner\u2019s y and bursts on the first enemy it touches (or after 700 u): r 55, slow 50% for 2 s. With a boss ahead within 700 u, it is bowled at the boss first.',
      notes: 'PLAYTEST1 \u00a71.6: every apple rolls forward (+x). speed = roll speed. offsetY = the second apple\u2019s offset up or down. coinBonus = extra drachmae dropped by enemies hit. bossApples = how many apples of a throw are bowled forward along the boss\u2019s ground line while a boss is ahead within range (DESIGN \u00a74.3).',
      base: { damage: 20, cooldown: 3.0, speed: 350, pierce: 0, area: 55, radius: 10, count: 1, range: 700, duration: 2, slow: 0.5, slowSec: 2, offsetY: 45, coinBonus: 0, bossApples: 2 },
      ups: [
        { text: '+1 apple (45 u up or down), damage \u00d70.65', set: { count: 2, damage: 13 } },
        { text: 'Burst radius +25%', set: { area: 68.75 } },
        { text: '+3.5 damage', set: { damage: 16.5 } },
        { text: 'Enemies hit drop +1 drachma', set: { coinBonus: 1 } },
      ] },
    { id: 'hunters_mark', name: "Hunter's Mark", owner: 'atalanta', slot: 'D', archetype: 'mark', targeting: 'strongest',
      desc: 'Marks the strongest enemy within 560 u for 4 s: her straight shots home on it (6 rad/s) and deal +35% to it.',
      notes: 'bonus = extra damage to the marked enemy (a vulnerability of kind "mark"). refundSec = Swift Foot charge refunded per marked kill, s.',
      base: { damage: 0, cooldown: 6.0, count: 1, range: 560, duration: 4, homing: 6, bonus: 0.35, refundSec: 0 },
      ups: [
        { text: 'Mark bonus +15% (+50% in all)', set: { bonus: 0.5 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 4.8 } },
        { text: 'Marks 2 enemies', set: { count: 2 } },
        { text: 'A marked kill refunds 2 s of Swift Foot', set: { refundSec: 2 } },
      ] },

    /* ---------------- Medea ---------------- */
    { id: 'dragon_teeth', name: "Dragon's Teeth", owner: 'medea', slot: 'A', archetype: 'summon', targeting: 'nearest',
      desc: 'Sows a dragon\u2019s tooth 60 u ahead; in 0.4 s a Sown Warrior (72 HP, lives 10 s, up to 3) sprouts, runs at the nearest enemy and strikes for 16.',
      notes: 'damage = per strike, strikeCd = s between strikes; speed = warrior move u/s; hp = warrior HP; maxAlive; duration = warrior life; spear* = the L5 thrown spear. L1 was 2 warriors of 40 HP striking for 10 every 3 s until playtests measured 7 crowd DPS at L1: warriors in a crowd die to contact within about 3 s, so HP and the sowing rate, not the cap, set their damage (DESIGN \u00a74.4).',
      base: { damage: 16, strikeCd: 1, cooldown: 2.5, speed: 230, pierce: 0, radius: 12, count: 1, maxAlive: 3, hp: 72, duration: 10, sowAhead: 60, sprout: 0.4, spearDamage: 0, spearCd: 2, spearRange: 270, spearSpeed: 520 },
      ups: [
        { text: 'Warriors +30% HP', set: { hp: 94 } },
        { text: 'Warriors +10% damage', set: { damage: 17.6 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 2.0 } },
        { text: 'Warriors also throw a 14-damage spear every 2 s (range 270)', set: { spearDamage: 14 } },
      ],
      evolution: { id: 'army_of_colchis', name: 'Army of Colchis', blessing: 'athena_aegis',
        desc: 'Bronze-armoured warriors with double HP, up to 5; each explodes for 50 in 95 u when its life ends.',
        stats: { maxAlive: 5, hp: 188 }, params: { hpMult: 2, maxAlive: 5, armoured: 1, deathBurst: { r: 95, damage: 50 } } } },
    { id: 'hecates_bolt', name: "Hecate's Bolt", owner: 'medea', slot: 'B', archetype: 'homing', targeting: 'nearest',
      desc: 'Purple orbs that home on the nearest enemy (turn 4 rad/s).',
      notes: 'homing = turn rate rad/s.',
      base: { damage: 14, cooldown: 1.1, speed: 460, pierce: 0, radius: 7, count: 2, spread: 30, homing: 4 },
      ups: [
        { text: '+1 orb, damage \u00d70.86', set: { count: 3, damage: 12 } },
        { text: '+3.5 damage', set: { damage: 15.5 } },
        { text: 'Orb speed +30%, pierce 1', set: { speed: 598, pierce: 1 } },
        { text: '+2 orbs, damage \u00d70.9', set: { count: 5, damage: 14 } },
      ] },
    { id: 'cauldron_splash', name: 'Cauldron Splash', owner: 'medea', slot: 'C', archetype: 'lob', lands: 'burst', targeting: 'densest',
      desc: 'A bubbling cauldron (0.6 s arc) splashes the densest crowd (r 80); enemies hit turn frog-green and slow 40% for 3 s.',
      notes: 'BOSSES2 B4: no healing at any level. The splash (damage) leaves a pool (area, duration s): every tick it poisons (poisonDps for poisonSec s) and slows (slow) the road enemies in it.',
      base: { damage: 14, cooldown: 4.0, speed: 0, pierce: PIERCE_ALL, area: 80, count: 1, duration: 3, flight: 0.6, tick: 0.5, poisonDps: 6, poisonSec: 3, slow: 0.4, slowSec: 0.7 },
      ups: [
        { text: '+3.5 poison', set: { poisonDps: 9.5 } },
        { text: 'Splash radius +20%', set: { area: 96 } },
        { text: '+3.5 poison', set: { poisonDps: 13 } },      // 4 s to 3.5 s is all a shorter wait could give, and nothing with the Sundial
        { text: 'Heals you 2 HP per enemy hit (max 10 per splash)', set: { poisonSec: 5, duration: 4 } },
      ] },
    { id: 'fleece_ward', name: 'Fleece Ward', owner: 'medea', slot: 'D', archetype: 'orbit', targeting: 'self', alwaysOn: true,
      desc: 'Golden fleece tufts circle the runner at r 80; each blocks 1 enemy shot, then recharges in 4 s.',
      notes: 'omega = rad/s; recharge = s before a tuft that blocked a shot can block again.',
      base: { damage: 10, tick: 0.5, cooldown: 0, speed: 0, omega: 2.5, pierce: PIERCE_ALL, area: 80, radius: 12, count: 2, recharge: 4 },
      ups: [
        { text: '+1 tuft, damage \u00d70.85', set: { count: 3, damage: 8.5 } },
        { text: '+2.5 damage', set: { damage: 11 } },
        { text: 'Tufts recharge in 2.5 s', set: { recharge: 2.5 } },
        { text: '+1 tuft, orbit radius 100', set: { count: 4, area: 100 } },
      ] },

    /* ---------------- Circe ---------------- */
    { id: 'swine_wand', name: 'Swine Wand', owner: 'circe', slot: 'A', archetype: 'straight', targeting: 'nearest',
      desc: 'Wand bolts at the nearest enemy; each hit on a regular may turn it into a pig (12%). \u00d72.5 damage to elites and bosses.',
      notes: 'pigChance per hit on a regular; eliteBossMult applies to elites and bosses (which cannot be pigged).',
      base: { damage: 10, cooldown: 0.8, speed: 700, pierce: 0, radius: 6, count: 1, spread: 10, pigChance: 0.12, eliteBossMult: 2.5 },
      ups: [
        { text: '+1 bolt, damage \u00d70.65', set: { count: 2, damage: 6.5 } },
        { text: 'Pig chance 18%', set: { pigChance: 0.18 } },
        { text: '+5 damage', set: { damage: 11.5 } },
        { text: 'Pierce 2, pig chance 25%', set: { pierce: 2, pigChance: 0.25 } },
      ],
      evolution: { id: 'aeaean_sorcery', name: 'Aeaean Sorcery', blessing: 'tyche_coin',
        desc: 'Pigs pop in confetti for 25 in 80 u; 1 pig in 10 is golden and drops 5 \u00d7 (1 + 0.1D) drachmae.',
        stats: {}, params: { pigPop: { r: 80, damage: 25 }, goldenPigChance: 0.1, goldenPigCoins: 5 } } },
    { id: 'kykeon_goblet', name: 'Kykeon Goblet', owner: 'circe', slot: 'B', archetype: 'lob', lands: 'burst', targeting: 'densest',
      desc: 'A goblet of kykeon splashes the densest crowd (r 75): regulars are charmed for 3 s and fight the horde; elites are slowed 40% for 2 s.',
      notes: 'charm = s. A boss splashed takes bossDamage (40 base) and +15% damage (bossVuln) for 3 s. kinMult = multiplier on a charmed enemy\u2019s contact damage to its kin (\u00d72 base per DESIGN \u00a74.5; \u00d74 from L5).',
      base: { damage: 6, cooldown: 3.5, speed: 0, pierce: PIERCE_ALL, area: 75, count: 1, duration: 3, flight: 0.6, charm: 3, eliteSlow: 0.4, eliteSlowSec: 2, bossDamage: 40, bossVuln: 0.15, bossVulnSec: 3, kinMult: 2 },
      ups: [
        { text: 'Charm lasts 4 s', set: { charm: 4, duration: 4 } },
        { text: 'Splash radius +25%', set: { area: 93.75 } },
        { text: 'Charm lasts 5 s, +10 boss damage', set: { charm: 5, duration: 5, bossDamage: 50 } },      // a shorter wait would do nothing (specialMinCd)
        { text: 'Charmed enemies deal double damage to their kin', set: { kinMult: 4 } },
      ] },
    { id: 'loom_threads', name: 'Loom Threads', owner: 'circe', slot: 'C', archetype: 'strip', targeting: 'ahead',
      desc: 'A sticky woven strip (190 \u00d7 40 u) on the road 120 u ahead of the runner, or across the densest pack within 520 u when no one is in that stretch: 6 dps and slow 50% for 4 s.',
      notes: 'length \u00d7 width strip fixed to the road (scrolls left). PLAYTEST1 \u00a71.6: aheadOffset = gap ahead of the runner to the strip\u2019s near end (behindOffset removed). stuck = s an entering enemy is held. aimRange = reach of the densest-pack fallback when no enemy is in the stretch ahead (DESIGN \u00a74.5).',
      base: { dps: 6, tick: 0.5, cooldown: 4.0, speed: 0, pierce: PIERCE_ALL, count: 1, duration: 4, length: 190, width: 40, slow: 0.5, aheadOffset: 120, stuck: 0, aimRange: 520 },
      ups: [
        { text: '+1 strip (the next-densest pack, or the adjacent lane), dps \u00d70.67', set: { count: 2, dps: 4 } },
        { text: 'Strip damage +25%', set: { dps: 5 } },
        { text: 'Strips 20% sooner', set: { cooldown: 3.2 } },      // it was 'Strips last 6 s': a strip has left the screen within 4 s, so that gave nothing (25 Dec)
        { text: 'Enemies that enter are stuck for 1 s', set: { stuck: 1 } },
      ] },
    { id: 'moly_bloom', name: 'Moly Bloom', owner: 'circe', slot: 'D', archetype: 'pulse', targeting: 'self',
      desc: 'A ring of white moly flowers pulses out (r 120); heals 1 HP per enemy hit, max 3 per pulse.',
      notes: 'speed = ring growth u/s (not in DESIGN).',
      base: { damage: 15, cooldown: 2.0, speed: 480, pierce: PIERCE_ALL, area: 120, count: 1, healPerHit: 1, healMax: 3 },
      ups: [
        { text: '+6 damage', set: { damage: 21 } },
        { text: 'Radius +20%', set: { area: 144 } },
        { text: 'Pulses every 1.5 s', set: { cooldown: 1.5 } },
        { text: 'Heals up to 5 HP per pulse', set: { healMax: 5 } },
      ] },

    /* ---------------- Penthesilea ---------------- */
    { id: 'labrys_whirl', name: 'Labrys Whirl', owner: 'penthesilea', slot: 'A', archetype: 'orbit', targeting: 'self', alwaysOn: true,
      desc: 'Double axes whirl round the runner (r 100, 3.5 rad/s); each enemy is hit at most every 0.4 s.',
      notes: 'omega = rad/s.',
      base: { damage: 20, tick: 0.4, cooldown: 0, speed: 0, omega: 3.5, pierce: PIERCE_ALL, area: 100, radius: 16, count: 2 },
      ups: [
        { text: '+1 axe, damage \u00d70.875', set: { count: 3, damage: 17.5 } },
        { text: 'Orbit radius +20%', set: { area: 120 } },
        { text: '+8 damage', set: { damage: 25.5 } },
        { text: '+1 axe, knockback 120, damage \u00d70.9', set: { count: 4, knock: 120, damage: 23 } },
      ],
      evolution: { id: 'queens_cyclone', name: "Queen's Cyclone", blessing: 'poseidon_tide',
        desc: 'Every 4 s the axes fling out to r 230 and back over 1 s, with +50% damage.',
        stats: {}, params: { flingEvery: 4, flingR: 230, flingSec: 1, flingMult: 1.5 } } },
    { id: 'pelta_rush', name: 'Pelta Rush', owner: 'penthesilea', slot: 'B', archetype: 'boomerang', targeting: 'ahead',
      desc: 'The crescent pelta flies 350 u ahead and returns, stunning for 0.8 s.',
      notes: 'behind 1 = a second shield is thrown (PLAYTEST1 \u00a71.6: at the second-nearest enemy ahead, or +25\u00b0 from the first; the param name is kept for saves). stun in s.',
      base: { damage: 22, cooldown: 2.4, speed: 680, pierce: PIERCE_ALL, area: 20, radius: 20, count: 1, range: 350, tick: 0.4, stun: 0.8, behind: 0 },
      ups: [
        { text: '+10 damage', set: { damage: 32 } },
        { text: 'A second throw, damage \u00d70.8', set: { behind: 1, damage: 26 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 1.92 } },
        { text: 'Stun 1.4 s', set: { stun: 1.4 } },
      ] },
    { id: 'amazon_riders', name: 'Amazon Riders', owner: 'penthesilea', slot: 'C', archetype: 'sweep', targeting: 'lanes',
      desc: 'Three pale-gold spectral riders cross the road left to right, one per lane, 0.2 s apart.',
      notes: 'width = each rider\u2019s band, u; gap = s between riders; a 4th rider rides the runner\u2019s y; bothWays 1 = a second wave rides the same way 0.5 s later (BOSSES2 B3; the field name is kept).',
      base: { damage: 30, cooldown: 7.0, speed: 810, pierce: PIERCE_ALL, radius: 25, count: 3, width: 50, gap: 0.2, bothWays: 0 },
      ups: [
        { text: '+1 rider (on the runner\u2019s line)', set: { count: 4 } },
        { text: '+7 damage', set: { damage: 37 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 5.6 } },
        { text: 'Riders also sweep back right to left, damage \u00d70.62', set: { bothWays: 1, damage: 23 } },
      ] },
    { id: 'war_cry', name: 'War Cry', owner: 'penthesilea', slot: 'D', archetype: 'cone', targeting: 'ahead',
      desc: 'A 120\u00b0 cone up the road (or toward the densest pack in reach when no one is ahead) pushes the horde back 220 u; enemies hit take +20% damage for 3 s.',
      notes: 'range/area = cone length; spread = cone angle, degrees; vuln = vulnerability for vulnSec.',
      base: { damage: 15, cooldown: 5.0, speed: 0, pierce: PIERCE_ALL, area: 240, count: 1, duration: 3, range: 240, knock: 220, spread: 120, vuln: 0.2, vulnSec: 3, stun: 0 },
      ups: [
        { text: 'Range +20%', set: { range: 288, area: 288 } },
        { text: 'Vulnerability +10% (+30% in all)', set: { vuln: 0.3 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 4.0 } },
        { text: 'Also stuns for 0.5 s', set: { stun: 0.5 } },
      ] },

    /* ---------------- Ariadne ---------------- */
    { id: 'red_thread', name: 'Red Thread', owner: 'ariadne', slot: 'A', archetype: 'tether', targeting: 'nearest',
      desc: 'A red thread tethers the nearest enemy and chains to the next nearest within 200 u (3 in all): 14 dps to each for 1.5 s.',
      notes: 'count = enemies tethered; area = chain range; pull = u tethered enemies are pulled toward each other.',
      base: { dps: 14, tick: 0.5, cooldown: 2.0, speed: 0, pierce: PIERCE_ALL, area: 200, count: 3, duration: 1.5, range: 560, pull: 0 },
      ups: [
        { text: '+1 chain', set: { count: 4 } },
        { text: '+25% damage', set: { dps: 17.5 } },
        { text: 'Tethered enemies are pulled 55 u toward each other', set: { pull: 55 } },
        { text: '+1 chain, threads last 2.5 s', set: { count: 5, duration: 2.5 } },
      ],
      evolution: { id: 'labyrinth_unwound', name: 'Labyrinth Unwound', blessing: 'apollo_light',
        desc: 'Every 3rd cast also forms a thread square (160 u) round the densest cell, holding the enemies inside for 2 s while they take 30 dps.',
        stats: {}, params: { squareEvery: 3, squareSize: 160, squareSec: 2, squareDps: 30 } } },
    { id: 'corona_burst', name: 'Corona Burst', owner: 'ariadne', slot: 'B', archetype: 'radial', targeting: 'self',
      desc: 'A ring of 8 star shards bursts outward from the runner, piercing 1.',
      notes: 'BOSSES2 B3: a fanDeg fan up the road (was a full ring), damage x0.75 because more shards hit.',
      base: { damage: 6.75, cooldown: 3.0, speed: 540, pierce: 1, radius: 6, count: 8, fanDeg: 140 },
      ups: [
        { text: '+4 shards, damage \u00d70.9', set: { count: 12, damage: 6 } },
        { text: '+2 damage', set: { damage: 7.5 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 2.4 } },
        { text: 'Pierce 3', set: { pierce: 3 } },
      ] },
    { id: 'ghost_bull', name: 'Ghost of the Bull', owner: 'ariadne', slot: 'C', archetype: 'sweep', targeting: 'lane_most',
      desc: 'A pale-gold spectral bull charges left to right along the lane with the most enemies, knocking them back 270 u.',
      notes: 'width = band, u; count 2 = the two busiest lanes.',
      base: { damage: 40, cooldown: 8.0, speed: 880, pierce: PIERCE_ALL, radius: 27, count: 1, knock: 270, width: 54, stun: 0 },
      ups: [
        { text: '+15 damage', set: { damage: 55 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 6.4 } },
        { text: '2 bulls (two lanes), damage \u00d70.6', set: { count: 2, damage: 33 } },
        { text: 'Bulls stun for 1 s', set: { stun: 1 } },
      ] },
    { id: 'dionysus_vine', name: 'Vine of Dionysus', owner: 'ariadne', slot: 'D', archetype: 'strip', targeting: 'ahead',
      desc: 'Vines erupt in a 270 u line on the road ahead and root the enemies on it for 1.5 s.',
      notes: 'damage on eruption; length \u00d7 width strip fixed to the road for duration s, rooting what it touches for root s; vuln = extra damage rooted enemies take.',
      base: { damage: 12, cooldown: 3.0, speed: 0, pierce: PIERCE_ALL, count: 1, duration: 1.5, length: 270, width: 40, root: 1.5, vuln: 0 },
      ups: [
        { text: 'Root lasts 2 s', set: { root: 2, duration: 2 } },
        { text: '+8 damage', set: { damage: 20 } },
        { text: '2 lines, damage \u00d70.62', set: { count: 2, damage: 12.5 } },
        { text: 'Rooted enemies take +25% damage', set: { vuln: 0.25 } },
      ] },

    /* ---------------- Pandora ---------------- */
    { id: 'jar_of_ills', name: 'Jar of Ills', owner: 'pandora', slot: 'A', archetype: 'homing', targeting: 'random',
      desc: 'Wisps of ills seek random enemies (turn 5 rad/s), each one of: Burn (8 + burn 12 over 3 s), Frost (8 + slow 40% for 2 s) or Shock (12, then chains to 1 more for 8).',
      notes: 'damage = Burn and Frost hit; shockDamage = Shock hit; chainDamage/chainRange = the Shock\u2019s chain; burnDps/burnSec; slow/slowSec. Each wisp picks one of the 3 at random.',
      base: { damage: 8, shockDamage: 12, chainDamage: 8, chainRange: 200, burnDps: 4, burnSec: 3, slow: 0.4, slowSec: 2, cooldown: 2.0, speed: 380, pierce: 0, radius: 6, count: 3, homing: 5, range: 520 },
      ups: [
        { text: '+1 wisp', set: { count: 4 } },
        { text: '+4 damage', set: { damage: 12, shockDamage: 16 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 1.6 } },
        { text: '+2 wisps, damage \u00d70.67', set: { count: 6, damage: 8, shockDamage: 12 } },
      ],
      evolution: { id: 'all_the_gifts', name: 'All the Gifts', blessing: 'dionysus_cup',
        desc: 'Adds Gold wisps (10 damage; the victim drops 1 drachma) and Woe wisps (20 damage); each enemy a wisp kills releases one new wisp.',
        stats: {}, params: { goldDamage: 10, goldCoins: 1, woeDamage: 20, splitOnKill: 1 } } },
    { id: 'swarm_of_woes', name: 'Swarm of Woes', owner: 'pandora', slot: 'B', archetype: 'special', targeting: 'densest', areaBoss: true,
      desc: 'Moth-like woes circle the densest point (r 68) for 3 s; each bites an enemy it touches for 4 every 0.3 s.',
      notes: 'count = woes; area = circle radius; omega = woe circling speed rad/s (not in DESIGN); follow 1 = the swarm follows the cluster. bossMult 1.5 (DESIGN \u00a74.0).',
      base: { damage: 4, tick: 0.3, cooldown: 5.0, speed: 0, omega: 4, pierce: PIERCE_ALL, area: 68, radius: 10, count: 6, duration: 3, range: 520, follow: 0 },
      ups: [
        { text: '+3 woes, damage \u00d70.875', set: { count: 9, damage: 3.5 } },
        { text: 'The swarm lasts 4 s', set: { duration: 4 } },
        { text: 'Cooldown \u221220%', set: { cooldown: 4.0 } },
        { text: 'The woes follow the cluster', set: { follow: 1 } },
      ] },
    { id: 'borrowed_gift', name: 'Borrowed Gift', owner: 'pandora', slot: 'C', archetype: 'special', targeting: 'self',
      desc: 'Each cooldown fires one burst of another met runner\u2019s signature weapon at its L3 stats.',
      notes: 'borrowLevel = level of the borrowed stats; count = different bursts per cooldown. Picks uniformly from the save\u2019s met list without Pandora (Alkaios always in it), never the same twice in a row. Damage is the borrowed weapon\u2019s, with Pandora\u2019s multipliers. See BORROWED_GIFT for the update()-weapon special cases.',
      base: { damage: 0, cooldown: 8.0, count: 1, borrowLevel: 3 },
      ups: [
        { text: 'Cooldown 7 s', set: { cooldown: 7 } },
        { text: 'Bursts use L4 stats', set: { borrowLevel: 4 } },
        { text: 'Cooldown 5.5 s', set: { cooldown: 5.5 } },
        { text: 'Fires 2 different bursts', set: { count: 2 } },
      ] },
    { id: 'hopes_light', name: "Hope's Light", owner: 'pandora', slot: 'D', archetype: 'orbit', targeting: 'self', alwaysOn: true,
      desc: 'A bright, slow orb circles at r 120: it blinds (stun 0.5 s) and damages enemies it touches, and heals you 2 HP every 5 s. Each orb also lances a ray of light at a boss every 1.2 s.',
      notes: 'omega = rad/s (not in DESIGN: slow); heal HP every healEvery s. A boss never comes inside the orbit, so every rayEvery s each orb lances a ray at a boss within rayRange of it for rayMult \u00d7 its damage (the orbit\u2019s bossMult applies; DESIGN \u00a74.8).',
      base: { damage: 10, tick: 0.6, cooldown: 0, speed: 0, omega: 1.2, pierce: PIERCE_ALL, area: 120, radius: 18, count: 1, stun: 0.5, heal: 2, healEvery: 5, rayEvery: 1.2, rayRange: 450, rayMult: 0.3 },
      ups: [
        { text: '+3 damage', set: { damage: 13 } },
        { text: 'Heals every 4 s', set: { healEvery: 4 } },
        { text: '+1 orb, damage \u00d70.8', set: { count: 2, damage: 10.5 } },
        { text: 'Stun 1 s, heals 3 HP', set: { stun: 1, heal: 3 } },
      ] },

    /* ---------------- Orpheus ---------------- */
    { id: 'lyre_pulse', name: 'Lyre of Thrace', owner: 'orpheus', slot: 'A', archetype: 'pulse', targeting: 'self',
      desc: 'A ring of golden notes expands from the runner (400 u/s) out to r 200.',
      notes: 'BOSSES2 B6: a wave up the road from the lyre, arcDeg wide, growing at speed u/s to area (at flyers area x AIM_RULES.lyreSky, lifted to them). count 2 = a second wave ringDelay s later.',
      base: { damage: 16, cooldown: 1.6, speed: 400, pierce: PIERCE_ALL, area: 240, count: 1, ringDelay: 0.3, arcDeg: 100 },
      ups: [
        { text: 'Ring radius +20%', set: { area: 288 } },
        { text: '+6 damage', set: { damage: 22 } },
        { text: 'A second ring 0.3 s later, damage \u00d70.68', set: { count: 2, damage: 15 } },
        { text: 'Cooldown \u221225%', set: { cooldown: 1.2 } },
      ],
      evolution: { id: 'lyre_of_the_gods', name: 'Lyre of the Gods', blessing: 'hermes_sandals',
        desc: 'Rings also erase enemy projectiles they cross and slow enemies 30% for 1 s.',
        stats: {}, params: { eraseShots: 1, slow: 0.3, slowSec: 1 } } },
    { id: 'skipping_song', name: 'Skipping Song', owner: 'orpheus', slot: 'B', archetype: 'special', targeting: 'ahead',
      desc: 'A note bounces forward along the road; each of its 3 bounces is a small blast (r 54).',
      notes: 'bounces = blasts per note, bounceGap u apart (not in DESIGN; the boss version uses 120); backward 1 = a second note bounces backward.',
      base: { damage: 18, cooldown: 1.2, speed: 650, pierce: PIERCE_ALL, area: 54, radius: 8, count: 1, bounces: 3, bounceGap: 120, backward: 0 },
      ups: [
        { text: '+1 bounce', set: { bounces: 4 } },
        { text: 'A second note bounces backward', set: { backward: 1 } },
        { text: '+6 damage', set: { damage: 24 } },
        { text: '+2 bounces', set: { bounces: 6 } },
      ] },
    { id: 'lament', name: 'Lament', owner: 'orpheus', slot: 'C', archetype: 'cone', targeting: 'densest', alwaysOn: true,
      desc: 'A continuous sad melody cone (300 u long, 26\u00b0) toward the densest direction: 10 dps and slow 30%.',
      notes: 'length/area = cone length; angle = cone width, degrees; dirs 2 = two cones side by side, dirDeg either way of the aim (BOSSES2 B3).',
      base: { dps: 10, tick: 0.5, cooldown: 0, speed: 0, pierce: PIERCE_ALL, area: 300, count: 1, range: 300, length: 300, angle: 26, slow: 0.3, dirs: 1, dirDeg: 20 },
      ups: [
        { text: '+3 dps', set: { dps: 13 } },
        { text: 'Cone widens to 34\u00b0', set: { angle: 34 } },
        { text: 'Slow 45%', set: { slow: 0.45 } },
        { text: 'Plays front and back, dps \u00d70.85', set: { dirs: 2, dps: 11 } },
      ] },
    { id: 'echo_choir', name: 'Echo Choir', owner: 'orpheus', slot: 'D', archetype: 'summon', targeting: 'nearest',
      desc: 'Two pale-gold echo spirits hover beside the runner (untargetable, permanent); each throws a note at the nearest enemy every second.',
      notes: 'count = spirits; cooldown = s between each spirit\u2019s notes; speed = note speed.',
      base: { damage: 12, cooldown: 1.0, speed: 700, pierce: 0, radius: 6, count: 2, range: 520 },
      ups: [
        { text: '+1 spirit, damage \u00d70.875', set: { count: 3, damage: 10.5 } },
        { text: '+2.5 damage', set: { damage: 13 } },
        { text: '+1 spirit', set: { count: 4 } },
        { text: 'Notes pierce 2', set: { pierce: 2 } },
      ] },
  ];

  /* GODS §1.4: the 22 slot-A and slot-B weapons of the gacha-only runners. One level-up pattern for all 22:
   * L2 damage ×1.25; L3 the weapon's own count/pierce step; L4 cooldown ×0.85 (l4: another gain, for a SPECIAL whose wait is
   * already at or near specialMinCd, so that a shorter one would do nothing); L5 the weapon's own bonus.
   * Status fields are seconds or fractions (petrify s, stun s, slow fraction, burn/poison dps and s); 0 = not used.
   * Every one is implemented by weapons.js SPEC.<id> from the existing helpers only (G2). */
  function godWeapon(def, l3, l5, l4) {
    const b = def.base;
    def.ups = [
      { text: 'Damage +25%', set: { damage: round2(b.damage * 1.25) } },
      l3,
      l4 || { text: 'Cooldown \u221215%', set: { cooldown: round2(b.cooldown * 0.85) } },
      l5,
    ];
    return def;
  }
  const GOD_WEAPON_DEFS = [
    /* ---------------- Zeus ---------------- */
    godWeapon({ id: 'thunderbolt_cast', name: 'Thunderbolt', owner: 'zeus', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'bolt',
      desc: 'A lightning bolt at the nearest enemy, piercing 1; each hit arcs to 1 more enemy within 90 u for 8.',
      notes: 'arcCount = extra enemies each hit arcs to (an instant burstAt on nearestN, no new projectile); arcDamage per arc; arcRange u. critAdd = extra crit chance on this weapon.',
      base: { damage: 20, cooldown: 0.9, speed: 1400, pierce: 1, radius: 7, count: 1, range: 600, arcCount: 1, arcDamage: 8, arcRange: 90, critAdd: 0 },
      evolution: { id: 'king_of_the_sky', name: 'King of the Sky', blessing: 'apollo_light',
        desc: 'Every 4th bolt also calls a sky strike: r 70, \u00d73 damage.',
        stats: {}, params: { strikeEvery: 4, strikeR: 70, strikeMult: 3 } } },
      { text: 'Each hit arcs to +1 enemy', set: { arcCount: 2 } }, { text: '+10% crit on this weapon', set: { critAdd: 0.10 } }),
    godWeapon({ id: 'chain_lightning', name: 'Chain Lightning', owner: 'zeus', slot: 'B', archetype: 'ricochet', targeting: 'nearest', projectile: 'bolt',
      desc: 'Lightning strikes the nearest enemy and jumps to the nearest unhit enemy within 220 u, 4 times; each jump deals 90% of the last.',
      notes: 'jumps = jumps after the first hit (bounces = the same number, for the ricochet helper); jumpRange = bounceRange; falloff = damage kept per jump; stun = s on the first target.',
      base: { damage: 30, cooldown: 3.5, speed: 1600, pierce: 0, radius: 8, count: 1, jumps: 4, bounces: 4, jumpRange: 220, bounceRange: 220, falloff: 0.9, stun: 0 } },
      { text: '+2 jumps', set: { jumps: 6, bounces: 6 } }, { text: 'Stuns the first target for 0.3 s', set: { stun: 0.3 } }, { text: 'Damage +20%', set: { damage: 45 } }),
    /* ---------------- Poseidon ---------------- */
    godWeapon({ id: 'trident_throw', name: 'Trident of the Sea', owner: 'poseidon', slot: 'A', archetype: 'boomerang', targeting: 'nearest', projectile: 'trident',
      desc: 'The trident flies 340 u at the nearest enemy and returns, piercing everything on the way out and back.',
      notes: 'spread = degrees between tridents (count 2 = a 10\u00b0 fan); slow/slowSec = the L5 slow on hit.',
      base: { damage: 22, cooldown: 1.3, speed: 900, pierce: PIERCE_ALL, area: 10, radius: 10, count: 1, spread: 10, range: 340, tick: 0.4, slow: 0, slowSec: 0 },
      evolution: { id: 'lord_of_the_deep', name: 'Lord of the Deep', blessing: 'poseidon_tide',
        desc: 'The trident leaves a 1.5 s water trail: 6 dps and slow 30%.',
        stats: {}, params: { trailSec: 1.5, trailDps: 6, trailSlow: 0.3 } } },
      { text: '+1 trident (10\u00b0 fan)', set: { count: 2 } }, { text: 'Hits slow enemies 20% for 1 s', set: { slow: 0.2, slowSec: 1 } }),
    godWeapon({ id: 'tidal_wave', name: 'Tidal Wave', owner: 'poseidon', slot: 'B', archetype: 'sweep', targeting: 'lane_most', effect: 'wave_sweep',
      desc: 'A wave 140 u wide sweeps the busiest lane left to right: enemies are knocked back 160 u and slowed 30% for 1.5 s.',
      notes: 'width = band, u; slow/slowSec on hit.',
      base: { damage: 34, cooldown: 6, speed: 700, pierce: PIERCE_ALL, radius: 70, count: 1, width: 140, knock: 160, slow: 0.3, slowSec: 1.5 } },
      { text: 'Wave 40 u wider', set: { width: 180, radius: 90 } }, { text: 'Knockback +80', set: { knock: 240 } }),
    /* ---------------- Hades ---------------- */
    godWeapon({ id: 'bident_strike', name: 'Bident of Hades', owner: 'hades', slot: 'A', archetype: 'cone', targeting: 'nearest',
      desc: 'A 40\u00b0 bident sweep 150 u toward the nearest enemy.',
      notes: 'range/area = cone length; spread = cone angle, degrees. critAdd = extra crit chance on this weapon.',
      base: { damage: 24, cooldown: 1.1, speed: 0, pierce: PIERCE_ALL, area: 150, count: 1, range: 150, spread: 40, critAdd: 0 },
      evolution: { id: 'twin_forked_doom', name: 'Twin-Forked Doom', blessing: 'hades_helm',
        desc: 'Every enemy it kills rises as a shade that bites once for the sweep\u2019s damage.',
        stats: {}, params: { shadeBite: 1 } } },
      { text: 'Sweep 20\u00b0 wider', set: { spread: 60 } }, { text: '+10% crit on this weapon', set: { critAdd: 0.10 } }),
    godWeapon({ id: 'soul_reap', name: 'Soul Reap', owner: 'hades', slot: 'B', archetype: 'homing', targeting: 'nearest', projectile: 'soul',
      desc: 'Three souls seek the nearest enemies (turn 6 rad/s).',
      notes: 'homing = turn rate rad/s; healPerKill = HP healed per kill by a soul.',
      base: { damage: 18, cooldown: 4, speed: 520, pierce: 0, radius: 7, count: 3, spread: 30, homing: 6, healPerKill: 0 } },
      { text: '+2 souls', set: { count: 5 } }, { text: 'Heals 1 HP per soul kill', set: { healPerKill: 1 } }, { text: '+1 soul', set: { count: 6 } }),
    /* ---------------- Athena ---------------- */
    godWeapon({ id: 'owl_spear', name: 'Spear of Athena', owner: 'athena', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'owl_spear',
      desc: 'A spear thrown at the nearest enemy, piercing 2 (reach 420 u).',
      notes: 'spread = fan angle for count 2.',
      base: { damage: 16, cooldown: 0.85, speed: 1100, pierce: 2, radius: 6, count: 1, spread: 8, range: 420 },
      evolution: { id: 'spear_of_wisdom', name: 'Spear of Wisdom', blessing: 'athena_aegis',
        desc: 'Every 5th spear splits into 3 at its first hit.',
        stats: {}, params: { splitEvery: 5, splitCount: 3 } } },
      { text: 'Pierce +2', set: { pierce: 4 } }, { text: '+1 spear', set: { count: 2 } }),
    godWeapon({ id: 'aegis_bash', name: 'Aegis Bash', owner: 'athena', slot: 'B', archetype: 'pulse', targeting: 'self', effect: 'aegis',
      desc: 'The Aegis flashes a ring (r 120): knockback 220, and regular enemies turn to stone for 0.8 s.',
      notes: 'speed = ring growth u/s. petrify = s, regular enemies only (elites, bosses and the heart runner are not petrified).',
      base: { damage: 28, cooldown: 5, speed: 600, pierce: PIERCE_ALL, area: 120, count: 1, knock: 220, petrify: 0.8 } },
      { text: 'Radius +30', set: { area: 150 } }, { text: 'Stone lasts +0.4 s', set: { petrify: 1.2 } }),
    /* ---------------- Ares ---------------- */
    godWeapon({ id: 'ares_sword', name: 'Sword of Ares', owner: 'ares', slot: 'A', archetype: 'cone', targeting: 'nearest',
      desc: 'A wide 100\u00b0 sword slash 130 u toward the nearest enemy.',
      notes: 'range/area = cone length; spread = cone angle, degrees. critAdd = extra crit chance on this weapon.',
      base: { damage: 22, cooldown: 0.9, speed: 0, pierce: PIERCE_ALL, area: 130, count: 1, range: 130, spread: 100, critAdd: 0 },
      evolution: { id: 'sword_of_war', name: 'Sword of War', blessing: 'ares_fury',
        desc: 'Each kill within 2 s of the last stacks +5% damage, up to 6 stacks.',
        stats: {}, params: { stackPct: 0.05, stackMax: 6, stackSec: 2 } } },
      { text: 'Slash 30\u00b0 wider', set: { spread: 130 } }, { text: '+10% crit on this weapon', set: { critAdd: 0.10 } }),
    godWeapon({ id: 'phobos_deimos', name: 'Fear and Terror', owner: 'ares', slot: 'B', archetype: 'summon', targeting: 'nearest', ally: 'hound',
      desc: 'Phobos and Deimos, two spirit hounds, hunt for 4 s; each bite deals 26 and a hound\u2019s first bite stuns a regular enemy for 1 s.',
      notes: 'count = hounds; duration = hound life, s; strikeCd = s between a hound\u2019s bites; stun = s on its first bite (not bosses); speed = hound run u/s.',
      base: { damage: 26, cooldown: 6, speed: 320, pierce: 0, radius: 12, count: 2, duration: 4, strikeCd: 4, stun: 1 } },
      { text: '+1 hound', set: { count: 3 } }, { text: 'Hounds hunt +2 s', set: { duration: 6 } }),
    /* ---------------- Apollo ---------------- */
    godWeapon({ id: 'sun_arrows', name: 'Arrows of the Sun', owner: 'apollo', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'sun_arrow',
      desc: 'Golden arrows at the nearest enemy, piercing 1; each hit burns for 4 dps over 2 s.',
      notes: 'burnDps/burnSec = burn status on hit; spread = fan angle for count 2.',
      base: { damage: 12, cooldown: 0.6, speed: 1300, pierce: 1, radius: 5, count: 1, spread: 8, burnDps: 4, burnSec: 2 },
      evolution: { id: 'sunlord_volley', name: 'Sunlord\u2019s Volley', blessing: 'artemis_aim',
        desc: 'Burning enemies take +25% damage from his arrows.',
        stats: {}, params: { burnBonus: 0.25 } } },
      { text: '+1 arrow (8\u00b0 fan)', set: { count: 2 } }, { text: 'Burn +4 dps', set: { burnDps: 8 } }),
    godWeapon({ id: 'plague_volley', name: 'Plague Arrows', owner: 'apollo', slot: 'B', archetype: 'lob', lands: 'zone', targeting: 'densest', damageType: 'poison', effect: 'plague',
      desc: 'A volley arcs onto the densest crowd: 10 on landing and a plague cloud (r 80) that poisons for 10 dps over 3 s.',
      notes: 'flight = lob time, s; area = cloud radius; poisonDps/poisonSec = the poison status; duration = cloud life.',
      base: { damage: 10, cooldown: 4, speed: 0, pierce: PIERCE_ALL, area: 80, count: 1, duration: 3, flight: 0.6, poisonDps: 10, poisonSec: 3 } },
      { text: 'Cloud radius +20', set: { area: 100 } }, { text: '+1 volley (next-densest crowd)', set: { count: 2 } }, { text: '+2 poison', set: { poisonDps: 12 } }),
    /* ---------------- Achilles ---------------- */
    godWeapon({ id: 'pelian_spear', name: 'Pelian Spear', owner: 'achilles', slot: 'A', archetype: 'strip', targeting: 'nearest',
      desc: 'A lightning-fast spear thrust: everything in a 200 \u00d7 40 u line toward the nearest enemy is hit.',
      notes: 'length \u00d7 width line from the runner, hits once (duration = how long the thrust shows, s). critAdd = extra crit chance on this weapon.',
      base: { damage: 26, cooldown: 1.0, speed: 0, pierce: PIERCE_ALL, count: 1, duration: 0.15, length: 200, width: 40, critAdd: 0 },
      evolution: { id: 'wrath_of_peleus', name: 'Wrath of Peleus', blessing: 'hephaestus_forge',
        desc: 'Every thrust ends in a shock ring (r 80) for 60% of its damage.',
        stats: {}, params: { ringR: 80, ringMult: 0.6 } } },
      { text: 'Thrust 60 u longer', set: { length: 260 } }, { text: '+10% crit on this weapon', set: { critAdd: 0.10 } }),
    godWeapon({ id: 'myrmidons', name: 'Myrmidons', owner: 'achilles', slot: 'B', archetype: 'summon', targeting: 'nearest', ally: 'myrmidon',
      desc: 'Three Myrmidon hoplites join the fight for 5 s, each striking for 14 every 0.8 s.',
      notes: 'count = hoplites per cast (maxAlive alive at once); duration = life, s; strikeCd = s between strikes; speed = run u/s; hp = hoplite HP.',
      base: { damage: 14, cooldown: 10, speed: 260, pierce: 0, radius: 12, count: 3, maxAlive: 3, duration: 5, strikeCd: 0.8, hp: 60 } },
      { text: '+1 hoplite', set: { count: 4, maxAlive: 4 } }, { text: 'Hoplites stay +2 s', set: { duration: 7 } }),
    /* ---------------- Hermes ---------------- */
    godWeapon({ id: 'caduceus_bolt', name: 'Caduceus Bolts', owner: 'hermes', slot: 'A', archetype: 'homing', targeting: 'nearest', projectile: 'caduceus',
      desc: 'Two winged bolts seek the nearest enemy (turn 8 rad/s).',
      notes: 'homing = turn rate rad/s; spread = launch fan, degrees.',
      base: { damage: 7, cooldown: 0.6, speed: 700, pierce: 0, radius: 6, count: 2, spread: 20, homing: 8 },
      evolution: { id: 'herald_of_olympus', name: 'Herald of Olympus', blessing: 'hermes_sandals',
        desc: 'Bolts fly 50% faster and ricochet once.',
        stats: {}, params: { speedMult: 1.5, ricochet: 1 } } },
      { text: '+1 bolt', set: { count: 3 } }, { text: 'Cooldown \u221215% again', set: { cooldown: round2(0.6 * 0.85 * 0.85) } }),
    godWeapon({ id: 'stolen_cattle', name: 'Stolen Cattle', owner: 'hermes', slot: 'B', archetype: 'sweep', targeting: 'lanes', effect: 'cattle',
      desc: 'Four phantom cattle stampede left to right, staggered across the lanes, 20 damage each.',
      notes: 'count = cattle; width = each one\u2019s band, u; gap = s between cattle; knock = knockback, u.',
      base: { damage: 20, cooldown: 6, speed: 760, pierce: PIERCE_ALL, radius: 30, count: 4, width: 60, gap: 0.15, knock: 0 } },
      { text: '+2 cattle', set: { count: 6 } }, { text: 'Knockback 120', set: { knock: 120 } }),
    /* ---------------- Artemis ---------------- */
    godWeapon({ id: 'silver_arrows', name: 'Silver Arrows', owner: 'artemis', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'silver_arrow',
      desc: 'A fan of 3 silver arrows (14\u00b0) at the nearest enemy, piercing 1.',
      notes: 'spread = fan angle, degrees.',
      base: { damage: 7, cooldown: 0.9, speed: 1300, pierce: 1, radius: 5, count: 3, spread: 14 },
      evolution: { id: 'moonlit_hunt', name: 'Moonlit Hunt', blessing: 'demeter_harvest',
        desc: 'Marked enemies are also hit by 2 extra homing arrows.',
        stats: {}, params: { markArrows: 2 } } },
      { text: 'Pierce +1', set: { pierce: 2 } }, { text: '+2 arrows', set: { count: 5 } }),
    godWeapon({ id: 'hind_of_ceryneia', name: 'Hind of Ceryneia', owner: 'artemis', slot: 'B', archetype: 'sweep', targeting: 'lane_most', effect: 'hind',
      desc: 'The golden hind runs the busiest lane: 30 damage, and every enemy it touches is marked (+20% damage taken for 3 s).',
      notes: 'width = band, u; markBonus/markSec = the mark (a vulnerability of kind "mark").',
      base: { damage: 30, cooldown: 6, speed: 820, pierce: PIERCE_ALL, radius: 35, count: 1, width: 70, markBonus: 0.2, markSec: 3 } },
      { text: 'The hind\u2019s path is 30 u wider', set: { width: 100, radius: 50 } }, { text: 'Mark lasts +2 s', set: { markSec: 5 } }),
    /* ---------------- Perseus ---------------- */
    godWeapon({ id: 'harpe_slash', name: 'The Harpe', owner: 'perseus', slot: 'A', archetype: 'boomerang', targeting: 'nearest', projectile: 'harpe',
      desc: 'The sickle-sword flies 220 u at the nearest enemy and returns, cutting everything on the way out and back.',
      notes: 'spread = degrees between blades; critAdd = extra crit chance on this weapon.',
      base: { damage: 14, cooldown: 0.75, speed: 800, pierce: PIERCE_ALL, area: 16, radius: 16, count: 1, spread: 15, range: 220, tick: 0.3, critAdd: 0 },
      evolution: { id: 'sickle_of_kronos', name: 'Sickle of Kronos', blessing: 'tyche_coin',
        desc: 'The harpe returns twice through every enemy it hit.',
        stats: {}, params: { doubleReturn: 1 } } },
      { text: '+1 blade', set: { count: 2 } }, { text: '+10% crit on this weapon', set: { critAdd: 0.10 } }),
    godWeapon({ id: 'mirror_shield', name: 'Mirror Shield', owner: 'perseus', slot: 'B', archetype: 'special', targeting: 'self', areaBoss: true, effect: 'mirror',
      desc: 'For 2 s the polished shield turns enemy shots back at \u00d71.5 their damage; then it flashes for 20 in r 110.',
      notes: 'duration = reflect window, s (sets world.runner.reflectT; core reflects); reflectMult = reflected damage multiplier; damage/area = the closing flash.',
      base: { damage: 20, cooldown: 7, speed: 0, pierce: PIERCE_ALL, area: 110, count: 1, duration: 2, reflectMult: 1.5 } },
      { text: 'Reflects for +0.5 s', set: { duration: 2.5 } }, { text: 'Flash damage +20', set: { damage: 45 } }),
    /* ---------------- Medusa ---------------- */
    godWeapon({ id: 'serpent_spit', name: 'Serpent Spit', owner: 'medusa', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'spit', damageType: 'poison',
      desc: 'Her snakes spit a fan of 3 venom globs (18\u00b0) at the nearest enemy; each poisons for 2 dps over 3 s.',
      notes: 'spread = fan angle, degrees; poisonDps/poisonSec = the poison status on hit.',
      base: { damage: 5, cooldown: 0.7, speed: 900, pierce: 0, radius: 5, count: 3, spread: 18, poisonDps: 2, poisonSec: 3 },
      evolution: { id: 'gorgons_venom', name: 'Gorgon\u2019s Venom', blessing: 'dionysus_cup',
        desc: 'Poisoned enemies that die burst into a poison cloud: r 40, 6 dps for 1 s.',
        stats: {}, params: { cloudR: 40, cloudDps: 6, cloudSec: 1 } } },
      { text: '+1 glob', set: { count: 4 } }, { text: 'Poison +2 dps', set: { poisonDps: 4 } }),
    godWeapon({ id: 'stone_gaze', name: 'Stone Gaze', owner: 'medusa', slot: 'B', archetype: 'cone', targeting: 'nearest', effect: 'gaze_cone',
      desc: 'Her gaze sweeps a 60\u00b0 cone 300 u long: regular enemies turn to stone for 1.2 s; elites are slowed 50%; bosses only take the damage.',
      notes: 'range/area = cone length; spread = cone angle; petrify = s (regulars only); eliteSlow/eliteSlowSec for elites; the heart runner is immune.',
      base: { damage: 18, cooldown: 5, speed: 0, pierce: PIERCE_ALL, area: 300, count: 1, range: 300, spread: 60, petrify: 1.2, eliteSlow: 0.5, eliteSlowSec: 1.2 } },
      { text: 'Gaze 20\u00b0 wider', set: { spread: 80 } }, { text: 'Stone lasts +0.6 s', set: { petrify: 1.8 } }),
  ];
  packIn(GOD_WEAPON_DEFS, 'weapons', { godWeapon, PIERCE_ALL });
  for (const d of GOD_WEAPON_DEFS) WEAPON_DEFS.push(d);

  const WEAPONS = {};
  const EVOLUTIONS = {};
  for (const def of WEAPON_DEFS) {
    const w = defWeapon(def);
    WEAPONS[w.id] = w;
    if (w.evolution) {
      w.evolution.sound = 'fire_' + w.id;
      w.evolution.damageType = def.evolution.damageType || w.damageType;
      EVOLUTIONS[w.evolution.id] = w.evolution;
    }
  }
  const WEAPON_ORDER = WEAPON_DEFS.map(d => d.id);
  // GODS §1.2: slots C and D of a gacha-only runner borrow an existing passive. owner stays the original runner (relic, icon and
  // evolution ownership unchanged); sharedWith lists the other runners that may hold it (derived from their C/D slots).
  for (const rid of RUNNER_ORDER) {
    const r = RUNNERS[rid];
    for (const sl of ['C', 'D']) {
      const w = WEAPONS[r.slots[sl]];
      if (!w || w.owner === rid) continue;
      if (!w.sharedWith) w.sharedWith = [];
      if (w.sharedWith.indexOf(rid) < 0) w.sharedWith.push(rid);
    }
  }

  /* Pandora's Borrowed Gift: weapons that work in update() lend something special (DESIGN §4.8) */
  const BORROWED_GIFT = {
    exclude: ['pandora'],
    soundSemitones: 5,
    special: {
      labrys_whirl: { axes: 2, sec: 3 },
      dragon_teeth: { warriors: 1, life: 6 },
    },
  };

  /* ------------------------------------------------------------------ */
  /* Blessings of the gods (DESIGN §10.4)                                */
  /* ------------------------------------------------------------------ */
  /*
   * effect: {stat: value per level}. Values are ADDITIVE bonuses on the RunConfig/world stat named
   * (damageMult 0.10 = +10% into the damage-bonus sum; cooldownMult −0.06 = 6% into the reduction sum;
   * armor 1 = +1 armour). atLevels: {stat: [levels]} = +1 of that stat at each listed level.
   * at5: extra flags granted at level 5. Use blessingEffect(id, level) for the totals.
   */
  const BLESSING_DEFS = [
    { id: 'ares_fury', name: "Ares' Fury", god: 'Ares', color: '#C8102E', pairs: 'nemean_club',
      desc: '+10% damage', effect: { damageMult: 0.10 } },
    { id: 'athena_aegis', name: "Athena's Aegis", god: 'Athena', color: '#9AA7B4', pairs: 'dragon_teeth',
      desc: '+1 armour, +6% max HP', effect: { armor: 1, maxHpMult: 0.06 } },
    { id: 'apollo_light', name: "Apollo's Light", god: 'Apollo', color: '#FFD27A', pairs: 'red_thread',
      desc: '\u22126% cooldowns', effect: { cooldownMult: -0.06 } },
    { id: 'artemis_aim', name: "Artemis' Aim", god: 'Artemis', color: '#C9D6E8', pairs: 'calydonian_bow',
      desc: '+4% crit; at L2 and L4, +1 projectile, summon or orbiting object on every weapon that has a count',
      effect: { critChance: 0.04 }, atLevels: { countAdd: [2, 4] } },
    { id: 'hermes_sandals', name: "Hermes' Sandals", god: 'Hermes', color: '#7FD1E0', pairs: 'lyre_pulse',
      desc: '+8% move, +10% projectile speed, +15% magnet', effect: { speedMult: 0.08, projSpeedMult: 0.10, magnetMult: 0.15 } },
    { id: 'hephaestus_forge', name: "Hephaestus' Forge", god: 'Hephaestus', color: '#FF7A2A', pairs: 'robe_of_nessus',
      desc: '+10% area', effect: { areaMult: 0.10 } },
    { id: 'poseidon_tide', name: "Poseidon's Tide", god: 'Poseidon', color: '#2F8FB0', pairs: 'labrys_whirl',
      desc: '+20% knockback; +1 pierce at L3 and L5', effect: { knockMult: 0.20 }, atLevels: { pierceAdd: [3, 5] } },
    { id: 'demeter_harvest', name: "Demeter's Harvest", god: 'Demeter', color: '#E8C35A', pairs: null,
      desc: '+0.25 HP/s regen', effect: { regen: 0.25 } },
    { id: 'dionysus_cup', name: "Dionysus' Cup", god: 'Dionysus', color: '#8E3B8C', pairs: 'jar_of_ills',
      desc: '+8% XP, +5% effect duration', effect: { xpMult: 0.08, durationMult: 0.05 } },
    { id: 'tyche_coin', name: "Tyche's Coin", god: 'Tyche', color: '#FFD54A', pairs: 'swine_wand',
      desc: '+10 luck, +6% drachmae', effect: { luck: 10, coinMult: 0.06 } },
    { id: 'hades_helm', name: "Hades' Helm", god: 'Hades', color: '#4B3F5C', pairs: null,
      desc: '+10% damage to elites and bosses; at L5, once per run, survive a lethal hit at 1 HP with 0.8 s of invulnerability',
      effect: { eliteDamageMult: 0.10 }, at5: { cheatDeath: 1 }, cheatDeath: { perRun: 1, hp: 1, invulnSec: 0.8 } },
  ];
  const BLESSINGS = {};
  for (const b of BLESSING_DEFS) {
    BLESSINGS[b.id] = Object.assign({ maxLevel: 5, rarity: 'common', atLevels: null, at5: null, kind: 'blessing', icon: b.id }, b);
  }
  const BLESSING_ORDER = BLESSING_DEFS.map(b => b.id);
  // GODS §1.4: a blessing may unlock up to two Apotheoses. pairs = the first weapon it evolves (as before); pairsAlso = the others.
  for (const bid of BLESSING_ORDER) BLESSINGS[bid].pairsAlso = [];
  for (const wid of WEAPON_ORDER) {
    const ev = WEAPONS[wid].evolution, b = ev && BLESSINGS[ev.blessing];
    if (!b) continue;
    if (b.pairs === null) b.pairs = wid;
    else if (b.pairs !== wid && b.pairsAlso.indexOf(wid) < 0) b.pairsAlso.push(wid);
  }

  /* ------------------------------------------------------------------ */
  /* Rarity, level-ups and XP (DESIGN §10.1-§10.3)                       */
  /* ------------------------------------------------------------------ */
  const RARITY = {
    order: ['common', 'rare', 'epic', 'legendary'],
    common:    { id: 'common',    label: 'Common', odds: 0.72, levels: 1, heal: 0,    fullHeal: false, evolve: false, border: '#C8C2B4', sheen: false },
    rare:      { id: 'rare',      label: 'Rare',   odds: 0.21, levels: 1, heal: 0.15, fullHeal: false, evolve: false, border: '#49A3FF', sheen: false },
    epic:      { id: 'epic',      label: 'Epic',   odds: 0.06, levels: 2, heal: 0,    fullHeal: false, evolve: false, border: '#B36BFF', sheen: false },
    legendary: { id: 'legendary', label: 'Mythic', odds: 0.01, levels: 2, heal: 1,    fullHeal: true,  evolve: true,  border: '#FFD54A', sheen: true, minCharLevel: 10 },
    luckShift: { rare: 0.001, epic: 0.0005, legendary: 0.0002 },   // per Luck point, taken from Common
    overflowHealFrac: 0.10,                                         // each level beyond a card's max → 10% heal
  };

  const LEVELUP = {
    cards: 3,
    slowmoSec: 0.15,
    dim: 0.5,
    inputLockSec: 0.35,
    weights: { weapon_up: 1.4, weapon_new: 1.0, blessing_up: 1.2, blessing_new: 1.0 },
    maxBlessings: 6,
    evolveAlwaysOffered: true,
    fillers: {
      heal:  { id: 'honey_cake',    kind: 'heal',  name: 'Honey Cake',    desc: 'Heal 30% of max HP', amount: 0.30 },
      coins: { id: 'drachma_pouch', kind: 'coins', name: 'Drachma Pouch', desc: '+{n} drachmae', perLeg: 25 },
    },
    takeCoinsPerLeg: 20,
    takeCoinsText: 'Take +{n} drachmae',
    rerollText: 'Reroll ({n})',
    baseRerolls: 2,
    rerollPerTurning: 1,
    autopilotPickSec: 2.5,
    autopilotRerolls: false,
    betrayersDueFloor: 'rare',
    autopilotPriority: ['evolve', 'weapon_up_slotA', 'weapon_up', 'weapon_new', 'blessing_up', 'blessing_new', 'filler'],
    choiceKinds: ['weapon_up', 'weapon_new', 'blessing_up', 'blessing_new', 'evolve', 'heal', 'coins'],
    newText: 'NEW',
    levelText: 'Level {from} \u2192 {to}',
    evolveText: 'BEST FORM',
  };

  const XP = {
    // PLAYTEST1 §1.10 (integrator): drops now land ahead and drift into the runner, so about 1.7x the XP is picked up;
    // the curve is 1.67x (was a 4, b 3.5, c 0.25) so runners reach each boss near the old levels (8 / 12 / 18 / 25)
    curve: { a: 6.7, b: 5.8, c: 0.42 },    // xpToNext(L) = round(a + bL + cL²)
    shards: {
      small:  { id: 'small',  xp: 1,  color: '#4DA3FF', rim: '#4DA3FF', size: 8 },
      medium: { id: 'medium', xp: 5,  color: '#9CCBFF', rim: '#4DA3FF', size: 11 },
      large:  { id: 'large',  xp: 20, color: '#FFFFFF', rim: '#4DA3FF', size: 14 },
    },
    popOut: 40,
    driftFrac: 0.5,           // pickups drift left at 50% of the road scroll
    magnetSpeed: 560,
    killAbilityCharge: 0.004, // each kill adds 0.4% of the ability bar (DESIGN §3.6)
  };

  /* ------------------------------------------------------------------ */
  /* Enemies (DESIGN §6, §15.4)                                          */
  /* ------------------------------------------------------------------ */
  /*
   * Fields: hp, speed (u/s), damage (main contact/attack damage, base before Dm(D)), radius (hit),
   * size (drawn height/length, u), coins (drachmae per drop) with coinChance, xp, minDist (m), cost (budget),
   * weight (spawn weight at unlock) and spawn {weight, perKm, limit} (limit = floor if perKm < 0, else cap),
   * pack (members per spawn), side ('ahead' | 'sky_ahead'; PLAYTEST1 §1.1: the horde comes from up the road toward the runner. The
   * 'behind' / 'sky_behind' code paths stay for a possible telegraphed flanker, but no data uses them), flying, mass
   * (knockback × (1 − mass)), kind ('regular' | 'elite'), behaviour (FOES_IMPL tag = the id), killerName,
   * shots {sub: hostile projectile kind}, params (behaviour numbers), heavy (cost ≥ 10).
   */
  /* PLAYTEST1 §1.4 param changes (foes.js reads each with a default equal to these values):
   * centaur.holdAhead 300 (holdBehind removed: it strafes in front and shoots back down the road); hellhound.lead 210 (trail
   * removed: the pack paces ahead and lunges back); hydra_spawn.holdAhead 340 (holdBehind removed); bone_chariot.offsetX +90
   * (was -40: it drives ahead-beside the runner); pegasos passDir -1 (its passes run from ahead toward the camera) and exitSide
   * 'left' (out past the camera); harpy exitSide 'left' (unchanged). */
  const ENEMY_DEFS = [
    { id: 'spartos', name: 'Spartoi Skeleton', killerName: 'a Spartoi skeleton', kind: 'regular',
      hp: 20, speed: 160, damage: 8, radius: 12, size: 34, coins: 1, coinChance: 0.1, xp: 1,
      minDist: 0, cost: 1, pack: 4, side: 'ahead', flying: false, mass: 0, deathPop: 'bones',
      spawn: { weight: 10, perKm: -0.5, limit: 3 },
      params: { turnRate: 2, bounceBack: 55, aheadChance: 0.2, aheadFromRoadSpeed: 15 },
      colors: { bone: '#D9D2BC', helmet: '#6E5238', shield: '#8A5A2E', eyes: '#5CF2D6' } },
    { id: 'harpy', name: 'Harpy', killerName: 'a harpy', kind: 'regular',
      hp: 8, speed: 215, damage: 10, radius: 12, size: 30, coins: 1, coinChance: 0.2, xp: 1,
      minDist: 150, cost: 1.5, pack: 2, side: 'sky_ahead', flying: true, mass: 0, deathPop: 'feathers',
      spawn: { weight: 7, perKm: -0.2, limit: 4 },
      params: { hoverSec: 1, shadowR: 35, shadowSec: 0.9, diveDamage: 10, exitSide: 'left' },
      colors: { wings: '#4B3F5C', body: '#8C8794', talons: '#D9B44A', hair: '#1A1A1A', eyes: '#5CF2D6' } },
    { id: 'vrykolakas', name: 'Restless Dead', killerName: 'the Restless Dead', kind: 'regular',
      hp: 6, speed: 200, damage: 5, radius: 10, size: 30, coins: 1, coinChance: 0.4, xp: 1,
      minDist: 300, cost: 2.5, pack: 5, side: 'ahead', flying: false, mass: 0, deathPop: 'dust',
      spawn: { weight: 5, perKm: 0, limit: 5 },
      params: { slowSpeed: 80, fastSpeed: 200, gaitSec: 0.5, separation: 18, riseChance: 0.2, riseDelay: 1, riseHpFrac: 0.5, riseOnce: 1, noRiseDamageTypes: ['burn', 'poison'] },
      colors: { skin: '#7A8C6E', cloth: '#B9B29A', eyes: '#5CF2D6', coin: '#FFD54A' } },
    { id: 'monokeros', name: 'Unicorn Charger', killerName: 'a unicorn', kind: 'regular',
      hp: 60, speed: 570, damage: 18, radius: 20, size: 60, coins: 4, coinChance: 1, xp: 5,
      minDist: 800, cost: 5, pack: 1, side: 'ahead', flying: false, mass: 0.6, deathPop: 'tufts',
      spawn: { weight: 2, perKm: 0.15, limit: 3 },
      params: { stripeWidth: 50, stripeSec: 1.0, chargeSpeed: 570, frontResist: 0.5, cavalryFrom: 2500, cavalryChance: 0.3, cavalryCount: 3, cavalryGap: 0.5, cavalryCostMult: 2.5 },
      colors: { coat: '#C9C3D6', mane: '#6E6488', hooves: '#1A1A1A', horn: '#5CF2D6', eyes: '#5CF2D6' } },
    { id: 'centaur', name: 'Centaur Raider', killerName: 'a centaur raider', kind: 'regular',
      hp: 45, speed: 200, damage: 10, radius: 18, size: 56, coins: 3, coinChance: 1, xp: 5,
      minDist: 1100, cost: 5, pack: 1, side: 'ahead', flying: false, mass: 0.3, deathPop: 'tufts',
      spawn: { weight: 3, perKm: 0.2, limit: 5 },
      shots: { arrow: 'centaur_arrow' },
      params: { holdAhead: 300, wobble: 20, shotEvery: 2.2, aimSec: 0.4, arrowSpeed: 510, arrowDamage: 9, arrowR: 5, dodge: 70, dodgeHits: 2, dodgeWindow: 1 },
      colors: { horse: '#8C6A4A', ribs: '#D9D2BC', torso: '#7A8C6E', cuirass: '#6E5238', beard: '#1A1A1A', eyes: '#5CF2D6' } },
    { id: 'hellhound', name: 'Hellhound', killerName: 'a hellhound', kind: 'regular',
      hp: 22, speed: 270, damage: 12, radius: 13, size: 40, coins: 1, coinChance: 0.6, xp: 2,
      minDist: 1400, cost: 4.5, pack: 3, side: 'ahead', flying: false, mass: 0.1, deathPop: 'tufts',
      spawn: { weight: 3, perKm: 0.15, limit: 4.5 },
      params: { lead: 210, lungeEvery: 2.5, crouchSec: 0.45, landR: 22, lungeSpeed: 540, lungeSec: 0.5, lungeDamage: 12 },
      colors: { body: '#1E1A22', eyes: '#5CF2D6', collar: '#B8862E' } },
    { id: 'gorgon', name: 'Gorgon Sister', killerName: 'a gorgon sister', kind: 'regular',
      hp: 30, speed: 120, damage: 6, radius: 16, size: 44, coins: 2, coinChance: 1, xp: 3,
      minDist: 1800, cost: 4, pack: 1, side: 'sky_ahead', flying: true, mass: 0.2, deathPop: 'scales',
      spawn: { weight: 2, perKm: 0.15, limit: 3.5 },
      params: { holdMin: 300, holdMax: 380, gazeEvery: 4, gazeSec: 0.8, gazeAngle: 40, gazeRange: 520, stoneSlow: 0.6, stoneSec: 1.5, stoneTint: '#9AA0A6' },
      colors: { wings: '#B8862E', body: '#3E5A3A', snakes: '#2E4A2A', eyes: '#5CF2D6' } },
    { id: 'pegasos', name: 'Pegasus Rider', killerName: 'a pegasus rider', kind: 'regular',
      hp: 40, speed: 240, damage: 16, radius: 20, size: 64, coins: 3, coinChance: 1, xp: 4,
      minDist: 900, cost: 4, pack: 1, side: 'sky_ahead', flying: true, mass: 0.4, deathPop: 'feathers',
      spawn: { weight: 1.5, perKm: 0.15, limit: 3.5 },
      shots: { lance: 'pegasos_lance' },
      params: { arcSec: 0.9, overshoot: 40, diveSpeed: 510, diveDamage: 16, lanceDamage: 9, lanceSec: 0.5, lanceSpeed: 400, lancesPerPass: 1, exitSide: 'left', passDir: -1 },
      colors: { coat: '#2A2433', wings: '#3A3050', tips: '#D9D2BC', mane: '#D9D2BC', rider: '#D9D2BC', eyes: '#5CF2D6' } },
    { id: 'stymphalian', name: 'Stymphalian Bird', killerName: 'a Stymphalian bird', kind: 'regular',
      hp: 8, speed: 270, damage: 7, radius: 9, size: 22, coins: 1, coinChance: 0.3, xp: 1,
      minDist: 2600, cost: 3.2, pack: 4, side: 'sky_ahead', flying: true, mass: 0, deathPop: 'feathers', formation: 'V',
      spawn: { weight: 4, perKm: 0.1, limit: 5 },
      shots: { feather: 'stymphalian_feather' },
      params: { feathers: 2, featherSec: 0.5, featherSpeed: 400, featherDamage: 7, featherR: 5, crossDir: 'left', vSpacing: 26 },
      colors: { feathers: '#B8862E', beak: '#B8862E', eyes: '#5CF2D6' } },
    { id: 'cyclops', name: 'Cyclops Hurler', killerName: 'a cyclops', kind: 'regular',
      hp: 140, speed: 80, damage: 12, radius: 30, size: 95, coins: 8, coinChance: 1, xp: 20,
      minDist: 5000, cost: 10, pack: 1, side: 'ahead', flying: false, mass: 0.8, deathPop: 'tufts',
      spawn: { weight: 1, perKm: 0.1, limit: 2 },
      shots: { boulder: 'cyclops_boulder' },
      params: { stopXFrac: 0.80, throwEvery: 5.5, raiseSec: 1.2, stripeWidth: 50, boulderSpeed: 650, boulderDamage: 12, boulderR: 18, boulderLow: 1 },
      colors: { skin: '#6E7F8C', eye: '#FFFFFF', iris: '#5CF2D6', fur: '#5A3A22', boulder: '#7A7268' } },
    { id: 'khalkeos', name: 'Bronze Sentinel', killerName: 'a bronze sentinel', kind: 'regular',
      hp: 220, speed: 55, damage: 10, radius: 34, size: 120, coins: 10, coinChance: 1, xp: 20,
      minDist: 7000, cost: 14, pack: 1, side: 'ahead', flying: false, mass: 1, deathPop: 'scrap',
      spawn: { weight: 1, perKm: 0.05, limit: 2 },
      params: { laneBlock: 2, frontResist: 0.6, ankleR: 18, ankleMult: 2, punchEvery: 4, punchSec: 0.8, punchR: 50, punchDamage: 15, push: 120 },
      colors: { bronze: '#4F8A7A', highlight: '#B8862E', slit: '#5CF2D6', vein: '#5CF2D6' } },
    { id: 'bone_chariot', name: 'Bone Cart', killerName: 'a bone cart', kind: 'elite',   // DUEL E8: id kept, shown as the Bone Cart
      hp: 260, speed: 200, damage: 6, radius: 40, size: 110, coins: 15, coinChance: 1, xp: 25,
      minDist: 7500, cost: 20, pack: 1, side: 'ahead', flying: false, mass: 0.8, deathPop: 'bones', heavyElite: true,
      spawn: { weight: 0.8, perKm: 0.05, limit: 1.5 },
      shots: { spear: 'bone_chariot_spear' },
      body: { w: 110, h: 50 },
      params: { offsetY: 60, offsetX: 90, ramEvery: 4, ramSec: 0.8, ramSwerve: 70, ramDamage: 20, spearEvery: 3, spearAim: 0.5, spearSpeed: 560, spearDamage: 10, wheelDamage: 6, wheelTick: 0.5, horde: { id: 'vrykolakas', count: 5 }, maxAlive: 1, maxAliveLate: 2, lateFrom: 10000 },
      colors: { bone: '#D9D2BC', manes: '#5CF2D6', scythe: '#9AA0A6' } },
    { id: 'hydra_spawn', name: 'Young Hydra', killerName: 'a young hydra', kind: 'elite',
      hp: 240, speed: 190, damage: 20, radius: 40, size: 120, coins: 30, coinChance: 1, xp: 60,
      minDist: 9500, cost: 30, pack: 1, side: 'ahead', flying: false, mass: 0.9, deathPop: 'scales', heavyElite: true,
      spawn: { weight: 0.6, perKm: 0.05, limit: 1.5 },
      shots: { burst: 'hydra_spawn_shot' },
      params: { holdAhead: 340, heads: 3, headHp: 80, regrowSec: 6, regrowAs: 2, smallHeadHp: 30, maxHeads: 5, sealHits: 3, sealWindow: 3, burstEvery: 3, burstShots: 3, aimSec: 0.5, shotSpeed: 450, shotDamage: 8, bodyHittableWhenHeadless: 1 },
      colors: { body: '#2E4A2A', frills: '#5CF2D6', mouths: '#FF3D7F', cap: '#7A7A7A' } },
    { id: 'ker_reaper', name: 'Ker Reaper', killerName: 'a Ker reaper', kind: 'elite',
      hp: 300, speed: 215, damage: 22, radius: 22, size: 70, coins: 25, coinChance: 1, xp: 50,
      minDist: 11000, cost: 25, pack: 1, side: 'ahead', flying: false, floats: true, mass: 0.5, deathPop: 'dust', heavyElite: true,
      spawn: { weight: 0.6, perKm: 0.05, limit: 1.5 },
      params: { blinkEvery: 3, blinkSec: 0.4, blinkDist: 150, sweepAngle: 120, sweepSec: 0.7, sweepR: 120, sweepR0: 20, sweepDamage: 22, lowHpFrac: 0.5, lowHpSpeedMult: 1.3, lowHpBlinkEvery: 2 },
      colors: { robe: '#1A1420', skull: '#D9D2BC', eyes: '#5CF2D6', wings: '#1A1420', sickle: '#B8862E' } },
    // GODS §4: the heart runner. Never chosen by the director (spawn weight 0, not in SPAWN.table): core's heart-runner scheduler
    // spawns it (HEART_RUNNER). heartRunner: catch it -> +1 heart. noContact: never hurts the runner. maxHitFrac: per-hit cap as a
    // fraction of its max HP (also per DoT tick). immune: applyStatus kinds it ignores; slowResist scales slow strength and time.
    { id: 'teumessian_fox', name: 'Teumessian Fox', killerName: 'a fox', kind: 'elite',
      heartRunner: true, hp: 360, speed: 640, damage: 0, radius: 32, size: 64, coins: 20, coinChance: 1, xp: 20,
      minDist: 0, cost: 0, pack: 1, side: 'ahead', flying: false, mass: 1, deathPop: 'tufts',
      noContact: true, noExecute: true, immune: ['stun', 'charm', 'pig', 'petrify', 'root'], slowResist: 0.5,
      maxHitFrac: 0.08,
      // FIX round: per-runner fairness. minHitFrac: a direct (non-DoT) hit takes at least this share of its max HP, so a weak
      // single-target ATTACK still wears it down; maxLossPerSec: it loses at most this share per second (a budget that refills,
      // burst = one second's worth), so a crowd-clearing kit cannot shred it. Together: catching it is about staying on it.
      minHitFrac: 0.075, maxLossPerSec: 0.098, lossBurstSec: 2.5,
      spawn: { weight: 0, perKm: 0, limit: 0 },
      // FIX round (verifiers): it never parks. enter: PLAYTEST1 §1.7: from HEART_RUNNER.spawnX (1080, ahead) it runs back toward
      // the look1 band at HEART_RUNNER.enterApproach screen u/s (enterSpeed is the old from-behind sprint, kept for old readers); look1 / look2 are now DODGE phases (names kept for the tests and the sim): inside the mid-screen band
      // (bandX, fractions of w, look1 then look2) it darts to a new spot and a new lane every dartEvery s at dartSpeed / laneSpeed
      // (screen px/s), glancing back for glanceSec when it lands; dash: a sprint up to the look2 band; escape: the fastest |vx|
      // of any foe. Catchability comes from staying in reach (band 0.40-0.64 w, inside every runner's ATTACK reach) and the
      // damage rules in core (minHitFrac floor, maxLossPerSec budget), not from standing still.
      params: { enterSpeed: 900, dashSpeed: 860, escapeSpeed: 760, look1X: 0.34, look2X: 0.42, lookSec: [5.2, 4.2],
                bandX: [[0.30, 0.46], [0.36, 0.52]], dartEvery: [0.65, 1.05], dartSpeed: 420, laneSpeed: 620, glanceSec: 0.22,
                staggerSec: 0.3, staggerMult: 0.5, lookScale: [0.45, 1.2],
                weaveAmp: 60, weaveHz: 0.9, lifeSec: 13, escapeX: 60 },
      colors: { coat: '#E8772E', chest: '#FFF1DC', socks: '#1A1020', heart: '#FF3B5C', glow: '#FFB3C1', eyes: '#1A1020' } },
  ];
  /* WORLDS B.3: the enemies of worlds 2 to 4. Each borrows another enemy's movement (behaviour) and copies its row, params and shot
   * kinds included; only the listed fields differ. worldOnly: never in SPAWN.table, weight 0 without a world roster (WORLDS[..].roster).
   * A params number that repeats the source's `damage` follows the new damage (foes.js scales attacks by e.damage / def.damage). */
  function worldFoe(from, own) {
    const src = ENEMY_DEFS.find(e => e.id === from), e = Object.assign(JSON.parse(JSON.stringify(src)), own, { behaviour: from, worldOnly: true, minDist: 0, spawn: { weight: 0, perKm: 0, limit: 0 } });
    e.params = Object.assign(JSON.parse(JSON.stringify(src.params)), own.params);
    return e;
  }
  ENEMY_DEFS.push(
    // the Underworld
    worldFoe('spartos', { id: 'shade_hoplite', name: 'Shade Hoplite', killerName: 'a shade hoplite', hp: 26, speed: 165, damage: 9, coins: 1, xp: 1, cost: 1.2, pack: 4, deathPop: 'dust',
      colors: { body: '#7A7396', armour: '#4E4868', shield: '#6A5E8A', crack: '#2B2440', eyes: '#7CFFE0' } }),
    worldFoe('harpy', { id: 'fury', name: 'Fury', killerName: 'a Fury', hp: 14, speed: 225, damage: 12, coins: 2, xp: 2, cost: 2, pack: 2, deathPop: 'feathers', params: { diveDamage: 12 },
      colors: { wings: '#1E1A2A', body: '#A89AB0', snakes: '#3E6A4A', whip: '#B8862E', eyes: '#FF5A2E' } }),
    worldFoe('hellhound', { id: 'empousa', name: 'Empousa', killerName: 'an empousa', hp: 30, speed: 275, damage: 13, coins: 2, xp: 3, cost: 4.6, pack: 2, deathPop: 'dust', params: { lungeDamage: 13 },
      colors: { skin: '#C8A0B0', robe: '#4A1F3E', hair: '#FF7A2A', bronzeLeg: '#B8862E', eyes: '#FFD54A' } }),
    // the Ocean
    worldFoe('spartos', { id: 'crab_guard', name: 'Karkinos', killerName: 'a giant crab', hp: 34, speed: 135, damage: 10, radius: 14, size: 40, coins: 1, xp: 2, cost: 1.6, pack: 3, deathPop: 'scrap',
      colors: { shell: '#E8553A', shellDark: '#A8322A', belly: '#FFC9A0', claw: '#FF7A5A', eyes: '#1A1020' } }),
    worldFoe('centaur', { id: 'triton', name: 'Triton Hunter', killerName: 'a triton', hp: 48, speed: 200, damage: 11, coins: 3, xp: 5, cost: 5, pack: 1, deathPop: 'scales', params: { arrowDamage: 10 },
      colors: { skin: '#4FA88E', scales: '#2A7A78', fins: '#8CF5E4', beard: '#2E6A4A', dart: '#F2EBC0', eyes: '#FFD54A' } }),
    worldFoe('monokeros', { id: 'hippocamp', name: 'Wild Hippocamp', killerName: 'a hippocamp', hp: 66, speed: 570, damage: 19, coins: 4, xp: 5, cost: 5.2, pack: 1, deathPop: 'scales',
      colors: { coat: '#5AA8C8', mane: '#E8FFFB', tail: '#2A7A98', fins: '#FF9E7A', spray: '#FFFFFF', eyes: '#1A1020' } }),
    // Olympus
    worldFoe('spartos', { id: 'cloud_guard', name: 'Cloud-born Guard', killerName: 'a cloud-born guard', hp: 38, speed: 175, damage: 11, coins: 2, xp: 2, cost: 1.8, pack: 4, deathPop: 'dust',
      colors: { armour: '#F4EFE2', trim: '#FFC83D', crest: '#FFFFFF', shield: '#E0B84A', cloth: '#7FA6CC', eyes: '#BFEFFF' } }),
    worldFoe('hellhound', { id: 'gold_hound', name: 'Golden Hound', killerName: 'a golden hound', hp: 32, speed: 285, damage: 14, coins: 3, xp: 3, cost: 4.8, pack: 3, deathPop: 'scrap', params: { lungeDamage: 14 },
      colors: { body: '#E8B23A', dark: '#A8741E', joints: '#6E4A1A', highlight: '#FFF1B8', eyes: '#BFEFFF' } }),
    worldFoe('stymphalian', { id: 'storm_eagle', name: 'Storm Eagle', killerName: 'a storm eagle', hp: 13, speed: 280, damage: 9, radius: 12, size: 32, coins: 2, xp: 2, cost: 3.3, pack: 3, deathPop: 'feathers', params: { featherDamage: 9 },
      colors: { feathers: '#3E4468', head: '#F4EFE2', beak: '#FFC83D', sparks: '#FFE36B', eyes: '#BFEFFF' } }));
  const ENEMIES = {};
  for (const e of ENEMY_DEFS) {
    ENEMIES[e.id] = Object.assign({ behaviour: e.id, weight: e.spawn.weight, heavy: e.cost >= 10, heavyElite: false, floats: false, shots: {}, sound: 'atk_' + e.id }, e);
  }

  /* GODS §4.2: the heart runner (the Teumessian Fox). Core schedules it (§4.3): road stage only, only while hearts < heartsMax, at most maxPerLeg per
   * leg; rolled in every setupLeg with the run RNG; guaranteed after pityLegs dry legs. Caught: +1 heart (fullHeartsCoins drachmae if
   * none is missing by then). PLAYTEST3 C1.7: never past finalStageMax of the final stage's road, and never during a death sequence.
   * Its spawn point is uniform(window) × the leg's road length; it waits eventClearSec after an event and defers deferSec at a
   * time. hpMult is the sim's tuning knob (0.6..1.6, G6; also test/duel_tuning.json HEART_RUNNER.hpMult). */
  const HEART_RUNNER = {
    enemyId: 'teumessian_fox',
    legChance: 0.5,
    pityLegs: 2,
    window: [0.30, 0.70], finalStageMax: 0.70,
    // integration: 4 s / 2 s (the first values) left a rolled fox almost no free road between the 25/50/75 % events; with props
    // counted only until passed, 1.5 s / 1 s lets nearly all of them come
    eventClearSec: 1.5, deferSec: 1,
    maxPerLeg: 1,
    hpMult: 1,
    hpMultRange: [0.6, 1.6],
    warnSec: 0.7, warnColor: '#FFC83D',
    lanesY: [335, 405, 475],
    // PLAYTEST1 §1.7: it enters from AHEAD (absolute sim x 1080; was -60, behind the camera) and runs back toward the look1 band at
    // enterApproach screen u/s, easing in with (bandX - x) x enterDecel.rate over the last enterDecel.within u, on the far lane.
    // It faces the camera (view 'front') during enter and its glance-backs, and shows its back during dash and escape.
    spawnX: 1080, enterApproach: 260, enterDecel: { within: 80, rate: 4 },
    firstTip: 'A heart! Catch the Teumessian Fox before it escapes!',
    tipText: 'The Teumessian Fox was fated never to be caught. Prove the Fates wrong.',
    caughtText: 'HEART RESTORED!', escapedText: 'IT GOT AWAY...',
    fullHeartsCoins: 50,
    immuneText: 'IMMUNE', immuneTextEvery: 1,
    sounds: { appear: 'fox_appear', yip: 'fox_yip', escape: 'fox_escape', regain: 'heart_regain', fly: 'heart_fly' },
    // §4.6 UI fly-up (ui.js on 'heart_gained'): pop 0.6 -> 1.3 -> 1.0 over popMs, then a flyMs quadratic arc (control point
    // arcPx above the midpoint) to the heart slot; sparkles left on the way; the slot pulses and a gold ring grows on arrival.
    fly: { sizePx: 28, pop: [0.6, 1.3, 1.0], popMs: 150, flyMs: 700, ease: 'easeInOutCubic', arcPx: 120, sparkles: 6,
           landScale: [1, 1.35, 1], landMs: 220, ringMs: 300, ringScale: 2, ringColor: '#FFC83D', totalMs: 1000 },
    restoredLabel: 'Hearts restored: {n}',
  };

  /* Grave-touched elites (DESIGN §6.3, §15.5) */
  const GRAVE_TOUCHED = {
    hpMult: 4, sizeMult: 1.3, damageMult: 1.25,
    outline: 2.5, color: '#5CF2D6', crown: true,
    coinMult: 2, xpShard: 'large',
    urnChance: 0.10, urnCoins: 20, urnLevelUpChance: 0.15,
    packMinDist: 3000,      // packs and flocks cannot be touched before 3 km; one random member is touched
    costMult: 3,
  };

  /* Caps (DESIGN §6.4) */
  const CAPS = {
    enemies: { desktop: 80, phone: 50, floor: 30, downFrameMs: 20, downWindowSec: 2, downStep: 10, upFrameMs: 15, upEverySec: 5, upStep: 5 },
    enemyShots: 120,
    playerShots: 200,
    allies: 12,
    particles: { desktop: 250, phone: 150 },
    pickups: 150,
    pickupMergeValue: 5,
    mergedCoinRim: '#D8D8E0',
    damageNumbers: 40,
    bankedBudgetMax: 40,
    glowsPerFrame: 40,
    heavyCost: 10,           // a type costing this or more is held back while heavyTypeAlive of it are alive
    heavyTypeAlive: 2,
    heavyElitesTotal: 2,
    phoneWidth: 600,
  };

  /* Spawn director (DESIGN §15.3-§15.6) */
  const SPAWN = {
    table: ENEMY_DEFS.filter(e => !e.heartRunner && !e.worldOnly).map(e => e.id),   // GODS §4: never the heart runner; WORLDS B.3: nor a world's own enemies
    heavyElites: ['bone_chariot', 'hydra_spawn', 'ker_reaper'],
    flyers: { groups: { mortal_road: 1, underworld: 1, ocean: 2, olympus: 2 }, behind: 20 },   // BOSSES2 PB: B7.9, how many flyer groups may be in play at once; a member more than `behind` u behind the runner no longer counts
    // PLAYTEST1 §1.1: every director spawn enters AHEAD (x >= runner.x + approach.minAhead) and comes toward the runner.
    // xOffset is from the view's right edge (960): ahead 220 -> x 1180 (= approach.spawnX), sky_ahead 160 -> x 1120 (= skyX).
    // behind / sky_behind are kept as code paths (a telegraphed flanker later); no ENEMY_DEFS side uses them.
    sides: {
      behind: { xOffset: -40, nearChariotRange: 80, nearChariotChance: 0.6, unused: true },
      ahead: { xOffset: 220 },
      sky_ahead: { xOffset: 160 },
      sky_behind: { xOffset: -40, high: true, unused: true },
    },
    // PLAYTEST1 §1.1-§1.3: the approach. spawnX / skyX: absolute sim x of ground / flying entries. minAhead: no director spawn
    // closer than runner.x + 420. laneBias: share of packs aimed at the runner's lane ± laneBiasRange (the rest uniform over the
    // road band laneBand). fadeInSec: vis 0 -> 1 for director spawns. passGap: an enemy with x < runner.x - 70 is flagged
    // e.passed (one-way, core-owned) and then moves at vx = -(scroll + retreatSpeed), vy x passVyMult, noContact after
    // noContactAfterPassSec. aheadCountFrom / behindCountFrom: R.spawnStats thresholds. packSpreadV: +x spacing per V row.
    // budgetMult: P6's balance knob (0.85..1.40, budgetMultRange).
    approach: { spawnX: 1180, skyX: 1120, minAhead: 420, laneBias: 0.35, laneBiasRange: 60, laneBand: [314, 500], fadeInSec: 0.6,
                passGap: 70, retreatSpeed: 60, passVyMult: 0.5, noContactAfterPassSec: 0.3, cullX: -320,
                aheadCountFrom: 200, behindCountFrom: -40, packSpreadV: 26, packSpreadMult: 1.2,
                ambush: { from: 200, to: 620 }, contactGraceSec: 0.5,
                budgetMult: 1.05, budgetMultRange: [0.85, 1.40] },
    warnRampSec: 5, warnMult: 0.3,
    // PLAYTEST2 §9: nothing spawns from the stare-down until the boss is beaten or the run ends (core's bossOnly())
    turningRampFrom: 0.3, turningRampSec: 8,
    surgeEvery: 45, surgeSec: 8, surgeMult: 2.0, surgeCaption: 'THE DEAD SURGE',
    eventMult: { grave_ambush: 2.5, dust_storm: 1.3, bridge: 0.8 },
    mercy: { hpFrac: 0.35, mult: 0.4, maxSecPerLeg: 30 },   // balance pass: was 0.25 / 0.8 / 10 s (DESIGN §15.3)
    rules: {
      noSpawnWithin: 160,
      chevronSec: 0.8,
      telegraphWindow: 0.5, maxTelegraphsPerWindow: 3, telegraphWait: 0.3,
      bossLastFrac: 0.10,           // no new regulars from ahead during the boss's last 10% HP
      noStripeWhileBlocker: ['monokeros', 'cyclops'],
      twinSweepPausesSpawns: true,
    },
    avgHpPerBudget: 12,
  };

  const HAZARD_KILLERS = { roadblock: 'a wall of fallen columns' };

  /* ------------------------------------------------------------------ */
  /* Mounts and bosses (DESIGN §7)                                       */
  /* ------------------------------------------------------------------ */
  const MOUNTS = {
    nessus:          { id: 'nessus', name: 'Nessus', boss: 'deianira', size: 220, voice: 'mount_nessus', freed: 'crumble',
                       palette: { horse: '#8C6A4A', torso: '#7A8C6E', ribs: '#D9D2BC', beard: '#1A1A1A', reeds: '#6E7F4A', eyes: '#5CF2D6' } },
    calydonian_boar: { id: 'calydonian_boar', name: 'the Calydonian Boar', boss: 'atalanta', size: 190, height: 100, voice: 'mount_calydonian_boar', freed: 'flee',
                       palette: { hide: '#4A3A34', bristleTips: '#5CF2D6', tusks: '#D9D2BC', eyes: '#5CF2D6' } },
    colchian_drakon: { id: 'colchian_drakon', come: 'air', name: 'the Drakon of Colchis', boss: 'medea', size: 260, wingspan: 320, foldedWings: 140, height: 90, voice: 'dragon_roar', freed: 'flee',
                       palette: { scales: '#2F4A44', belly: '#6E7F6A', membranes: '#3A2F45', veins: '#5CF2D6', horns: '#D9D2BC', throat: '#5CF2D6', eyes: '#5CF2D6', freedEyes: '#FFD54A' } },
    aiaian_lion:     { id: 'aiaian_lion', name: 'the Lion of Aiaia', boss: 'circe', size: 200, voice: 'mount_aiaian_lion', freed: 'flee',
                       palette: { coat: '#8C8070', mane: '#4A4238', maneEdge: '#5CF2D6', freedMane: '#E0A040', collar: '#C8D0D8', eyes: '#5CF2D6' } },
    amazon_warhorse: { id: 'amazon_warhorse', name: 'the Amazon Warhorse', boss: 'penthesilea', size: 170, height: 120, voice: 'mount_amazon_warhorse', freed: 'flee',
                       palette: { coat: '#5A5A66', chamfron: '#8A6A3A', crest: '#C8102E', mane: '#E8F0F5', maneEdge: '#5CF2D6', eyes: '#5CF2D6' } },
    minotaur:        { id: 'minotaur', name: 'the Minotaur', boss: 'ariadne', size: 200, upright: true, voice: 'mount_minotaur', freed: 'flee',
                       palette: { hide: '#2E2420', horns: '#8A6A3A', ring: '#5CF2D6', loincloth: '#2E5C9A', eyes: '#5CF2D6' } },
    pithos_of_ills:  { id: 'pithos_of_ills', come: 'rise', name: 'the Jar of Ills', boss: 'pandora', size: 150, upright: true, legs: 8, voice: 'mount_pithos_of_ills', freed: 'crumble',
                       palette: { terracotta: '#7A3A22', band: '#1A1A1A', cracks: '#5CF2D6', legs: '#2A2433', hope: '#FFD54A' } },
    cerberus:        { id: 'cerberus', name: 'Cerberus', boss: 'orpheus', size: 220, heads: 3, voice: 'mount_cerberus', freed: 'flee',
                       palette: { body: '#1E1A22', hackles: '#5CF2D6', collar: '#B8862E', tail: '#2E4A2A', eyes: '#5CF2D6' } },
    // PLAYTEST3 C3.1: not ridden. Phobos (black, left) and Deimos (rust, right) run at the war god's knees; the rider stands on the road
    war_hounds:      { id: 'war_hounds', name: 'Phobos and Deimos', boss: 'ares', size: 230, onFoot: true, riderScale: 1.9, seat: [0, 0], voice: 'mount_war_hounds', freed: 'flee',
                       palette: { phobos: '#1E1A22', deimos: '#8A4A2A', collar: '#B8862E', eyes: '#FF5A2E' } },
    // WORLDS C.5: the companions of the other final bosses; none is ridden (size: the boss's, as for the war hounds)
    gate_hound:      { id: 'gate_hound', name: 'Cerberus', boss: 'hades', size: 235, onFoot: true, riderScale: 1.9, seat: [0, 0], heads: 3, voice: 'mount_gate_hound', freed: 'flee',
                       palette: { body: '#241E30', hackles: '#7B3FF2', collar: '#C9A24A', tail: '#3E5A3A', eyes: '#7CFFE0' } },
    sea_steeds:      { id: 'sea_steeds', name: 'The Sea Steeds', boss: 'poseidon', size: 240, onFoot: true, riderScale: 1.95, seat: [0, 0], voice: 'mount_sea_steeds', freed: 'flee',
                       palette: { coat: '#4FA8C0', mane: '#E8FFFB', tail: '#1F5F7A', fins: '#FF9E7A', surf: '#FFFFFF', eyes: '#8CF5E4' } },
    sky_eagle:       { id: 'sky_eagle', name: 'The Eagle of Zeus', boss: 'zeus', size: 250, onFoot: true, riderScale: 2.05, seat: [0, 0], voice: 'mount_sky_eagle', freed: 'flee',
                       palette: { feathers: '#6A4A2E', wings: '#4A3322', head: '#F4EFE2', beak: '#FFC83D', talons: '#FFC83D', eyes: '#BFEFFF' } },
  };

  /*
   * Boss attacks. Every attack: {id, name, source (weapon id, ability id or mountId), from ('rider' | 'mount'),
   * cooldown (s; 0 = always on or reactive), moving (mount-moving, §7.1), tele {shape, sec, ...} (null = none),
   * damage (base, before Dm(D)), star1 ('volley' | 'homing' | 'zone' | 'none' | 'drakon'),
   * sound (cue name), plus attack numbers}. phases: [{until (HP fraction where it ends), attacks: [ids in
   * scheduling order], signature (★ id), mods: {attackId: {field: value}}, onEnter (transition attack id),
   * airborne}]. A phase's list is complete: attacks not listed do not run in that phase.
   * phases is the FULL set (position 2 and later); easy is the set for the first boss of a run (EASY_SETS). Read both only through
   * bossPhases(bossId, n). low: true = a ground-level attack a jump clears (PLAYTEST2 I13.4: blue telegraph, wide, active 0.12 s);
   * dodge 'jump' = jumping is the best answer. A ring may carry its own low; gaps 0 = a closed ring.
   * PLAYTEST2 §9.2: no attack summons a regular enemy. dead_pack, sown_teeth and gate_howl are the boss's own hazards.
   */
  const RIDER_SOUND_SHIFT = -5;
  function atk(id, name, source, from, cooldown, extra) {
    return Object.assign({ id, name, source, from, cooldown, moving: false, tele: null, damage: 0, star1: 'none', sound: 'atk_' + id }, extra);
  }

  const BOSS_DEFS = [
    { runner: 'deianira', mountId: 'nessus', hpMult: 1.00, size: 220, freed: 'crumble', saddle: '#5B2A86',
      freedText: 'Nessus crumbles into dust and river reeds under her as she leaps down and lands running beside him.',
      attacks: [
        atk('dart_fan', 'Dart Fan', 'hydra_darts', 'rider', 3, { tele: { shape: 'line', sec: 0.8 }, count: 3, offsets: [0, -70, 70], speed: 600, damage: 10, r: 5, poisonDps: 2, poisonSec: 3, star1: 'volley' }),
        atk('robe_toss', 'Robe Toss', 'robe_of_nessus', 'rider', 5, { tele: { shape: 'circle', r: 60, sec: 1.0 }, count: 2, spread: 90, damage: 12, zone: { shape: 'circle', r: 60, life: 3, dps: 8, tick: 0.5 }, star1: 'zone' }),
        atk('nessus_trample', 'Trample', 'nessus', 'mount', 8, { moving: true, tele: { shape: 'stripe', width: 50, sec: 1.0 }, speed: 650, damage: 20, returnSec: 2 }),
        atk('black_blood', 'Black Blood', 'centaur_blood', 'rider', 6, { tele: { shape: 'circle', r: 40, sec: 1.0 }, count: 3, spread: 90, damage: 10, zone: { shape: 'circle', r: 40, life: 4, dps: 10, tick: 0.5 }, star1: 'zone' }),
        // PLAYTEST2 §9.2: spectral hooves thunder down the lanes: `lines` stripes (width u, full road length), one every `gap` s, each
        // in one lane; `safeLanes` lanes are never hit and carry the safe chevron. star1 'zone': width × STARS.star1.zoneScale
        atk('dead_pack', 'Dead Pack', 'nessus', 'mount', 8, { tele: { shape: 'stripe', width: 50, sec: 1.0 }, lines: 3, gap: 0.45, safeLanes: 1, safeChevron: true, speed: 650, damage: 16, low: true, star1: 'zone', sound: 'atk_dead_pack' }),
        // DUEL §3.8 duel-only moves
        atk('hoof_flurry', 'Hoof Flurry', 'nessus', 'mount', 3, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 170, r0: 30, spread: 100 }, damage: 9, active: 0.15, recover: 0.9, knock: 0, lastKnock: 60, hits: 3, followTele: 0.6, clash: true, dodge: 'side', sound: 'atk_nessus_trample' }),
        atk('rear_stomp', 'Rearing Stomp', 'nessus', 'mount', 5, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 190, at: 'boss' }, damage: 20, active: 0.12, recover: 1.1, knock: 160, armor: true, low: true, dodge: 'jump', sound: 'atk_nessus_trample' }),
        atk('centaur_lunge', 'Centaur Lunge', 'nessus', 'mount', 6, { duel: true, tele: { shape: 'stripe', sec: 0.8, len: 320, width: 70 }, damage: 22, active: 0.25, recover: 1.2, knock: 200, lunge: 200, clash: true, dodge: 'side', sound: 'atk_nessus_trample' }),
        /* BOSSES2 PA: on foot, before she has her mount */
        atk('robe_lash', 'Robe Lash', 'robe_of_nessus', 'rider', 3, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 180, r0: 30, spread: 100 }, damage: 9, active: 0.15, recover: 0.9, knock: 0, lastKnock: 60, hits: 3, followTele: 0.6, clash: true, dodge: 'side', sound: 'atk_robe_toss' }),
        atk('venom_ring', 'Venom Ring', 'centaur_blood', 'rider', 5, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 190, at: 'boss' }, damage: 20, active: 0.12, recover: 1.1, knock: 160, armor: true, low: true, dodge: 'jump', sound: 'atk_black_blood' }),
      ],
      phases: [
        { until: 0.50, attacks: ['dart_fan', 'robe_toss'], signature: null, mods: {},
          duel: ['robe_lash', 'venom_ring', 'dart_fan'], duelMods: { dart_fan: { interruptible: true, dodge: 'side' } } },
        { until: 0, attacks: ['black_blood', 'robe_toss', 'dead_pack', 'nessus_trample'], signature: 'black_blood', mods: { robe_toss: { count: 3 } },
          duel: ['hoof_flurry', 'centaur_lunge', 'robe_toss', 'rear_stomp'], duelMods: { hoof_flurry: { hits: 4, damage: 12 }, robe_toss: { interruptible: true, dodge: 'any' } } },
      ] },

    { runner: 'atalanta', mountId: 'calydonian_boar', hpMult: 1.00, size: 190, freed: 'flee', saddle: '#3E7A3A',
      freedText: 'The boar squeals, shakes the teal off its bristles and bolts off the right edge into the dust.',
      attacks: [
        atk('arrow_stream', 'Arrow Stream', 'calydonian_bow', 'rider', 3, { tele: { shape: 'line', sec: 0.6 }, count: 5, gap: 0.45, speed: 750, damage: 12, r: 5, star1: 'volley' }),
        atk('boar_rush', 'Boar Rush', 'calydonian_boar', 'mount', 7, { moving: true, tele: { shape: 'stripe', width: 60, sec: 1.0 }, speed: 650, damage: 24, knock: 200, returnSec: 2 }),
        atk('thrall_dash', 'Swift Dash', 'swift_foot', 'rider', 0, { moving: true, reactive: true, hits: 15, window: 1, minGap: 4, dist: 160, invulnSec: 0.4, toLane: 'farthest' }),
        atk('rotten_apples', 'Rotten Apples', 'golden_apples', 'rider', 5, { tele: { shape: 'lane', sec: 0.9 }, lanes: 2, safeChevron: true, r: 14, speed: 420, damage: 14, slow: 0.4, slowSec: 1.5 }),
        atk('tusk_spear', 'Tusk Spear', 'boar_tusk_spear', 'rider', 4, { tele: { shape: 'line', sec: 0.7 }, speed: 900, damage: 18, r: 8, count: 1, star1: 'volley' }),
        // DUEL §3.8 duel-only moves (quick_shot's arrow is a hostile shot: speed and r are the existing atk shot fields)
        atk('tusk_gore', 'Tusk Gore', 'calydonian_boar', 'mount', 4, { duel: true, tele: { shape: 'stripe', sec: 0.7, len: 300, width: 60 }, damage: 20, active: 0.2, recover: 1.0, knock: 200, lunge: 180, clash: true, dodge: 'side', sound: 'atk_boar_rush' }),
        atk('quick_shot', 'Point-blank Arrows', 'calydonian_bow', 'rider', 3, { duel: true, tele: { shape: 'line', sec: 0.6, width: 12 }, damage: 8, active: 0.1, recover: 0.6, knock: 0, hits: 3, followTele: 0.6, speed: 900, r: 6, interruptible: true, dodge: 'side', sound: 'atk_arrow_stream' }),
        atk('bristle_spin', 'Bristle Spin', 'calydonian_boar', 'mount', 5, { duel: true, tele: { shape: 'circle', sec: 0.8, r: 200, at: 'boss' }, damage: 16, active: 0.12, recover: 1.0, knock: 140, armor: true, low: true, dodge: 'jump', sound: 'atk_boar_rush' }),
        atk('the_hunt', 'The Hunt', 'calydonian_boar', 'mount', 8, { duel: true, chain: ['tusk_gore', 'quick_shot(2)', 'tusk_gore'], sound: 'atk_boar_rush' }),
        /* BOSSES2 PA: on foot */
        atk('spear_jab', 'Spear Jab', 'boar_tusk_spear', 'rider', 4, { duel: true, tele: { shape: 'stripe', sec: 0.7, len: 300, width: 60 }, damage: 20, active: 0.2, recover: 1.0, knock: 160, lunge: 160, clash: true, dodge: 'side', sound: 'atk_tusk_spear' }),
        atk('low_shaft', 'Low Shaft', 'boar_tusk_spear', 'rider', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 205, r0: 30, spread: 190 }, damage: 18, active: 0.12, recover: 1.0, knock: 100, low: true, dodge: 'jump', sound: 'atk_tusk_spear' }),
      ],
      phases: [
        { until: 0.50, attacks: ['arrow_stream', 'tusk_spear', 'thrall_dash'], signature: null, mods: {},
          duel: ['spear_jab', 'low_shaft', 'quick_shot', 'thrall_dash'], duelMods: { thrall_dash: { hits: 40, window: 1, minGap: 6, invulnSec: 0 } } },
        { until: 0, attacks: ['rotten_apples', 'tusk_spear', 'boar_rush'], signature: 'rotten_apples', mods: { boar_rush: { cooldown: 6 } },
          duel: ['the_hunt', 'bristle_spin', 'rotten_apples', 'thrall_dash'], duelMods: { thrall_dash: { hits: 40, window: 1, minGap: 6, invulnSec: 0 }, rotten_apples: { interruptible: true, dodge: 'side' } } },
      ] },

    { runner: 'medea', mountId: 'colchian_drakon', hpMult: 1.00, size: 260, wingspan: 320, freed: 'flee', saddle: '#8E1B2C', radius: 70, holdClamp: 'drakon',
      headRadius: 26, headMult: 1.25, tailReach: 130, frontReach: 125, tailBase: 60,
      air: { xMinFrac: 0.70, xMaxFrac: 0.85, drawScale: 0.82, edgeMargin: 10, yMin: 238, yMax: 254, shadowR: 70, shadowFollow: 60, returnY: [234, 242] },
      freedText: 'The teal light fades and the Drakon\u2019s eyes turn from teal to gold. It shrugs Medea down onto the road, gives one last roar and beats away into the sky until it is a speck.',
      attacks: [
        atk('fire_sweep', 'Fire Sweep', 'colchian_drakon', 'mount', 6, { tele: { shape: 'lane', sec: 1.2 }, lanes: 2, safeChevron: true, safeAlternate: ['far', 'near'], jetDeg: 16, sweepSec: 1.0, damage: 26, burnDps: 6, burnSec: 2, burnLanes: { sec: 1.5, dps: 8, tick: 0.5 }, airWaitsForMoving: true, star1: 'drakon', sound: 'dragon_fire' }),
        atk('tail_swipe', 'Tail Swipe', 'colchian_drakon', 'mount', 7, { moving: true, proximity: 300, tele: { shape: 'arc', spread: 150, r: 230, r0: 40, sec: 0.9 }, lashSec: 0.12, damage: 24, knock: 220, low: true, sound: 'dragon_tail' }),
        // PLAYTEST2 §9.2: the teeth burst as bronze spikes in their circles (up for spikeSec); no spartoi rise
        atk('sown_teeth', 'Sown Teeth', 'dragon_teeth', 'rider', 10, { tele: { shape: 'circle', r: 34, sec: 0.8 }, count: 4, aheadMin: -20, aheadMax: 160, perLane: true, damage: 14, spikeSec: 0.35, low: true, star1: 'zone' }),
        atk('take_off', 'Take-off', 'colchian_drakon', 'mount', 0, { moving: true, transition: true, sec: 1.0, wingBeats: 3, invuln: true, sound: 'dragon_wings' }),
        atk('strafing_run', 'Strafing Run', 'colchian_drakon', 'mount', 7, { moving: true, climbSec: 0.6, tele: { shape: 'stripe', width: 60, sec: 1.2 }, diveSpeed: 750, damage: 22, burnStripe: { sec: 2, dps: 8, tick: 0.5 }, offscreenMax: 0.6, returnSpeed: 450, star1: 'drakon', sound: 'dragon_fire' }),
        atk('wing_gust', 'Wing Gust', 'colchian_drakon', 'mount', 9, { moving: true, tele: { shape: 'band', dir: Math.PI, sec: 0.9 }, gustSec: 1.5, push: 160, embers: 6, emberR: 6, emberSpeed: 300, emberDamage: 8, star1: 'volley', sound: 'dragon_wings' }),
        atk('crash_landing', 'Crash Landing', 'colchian_drakon', 'mount', 0, { moving: true, transition: true, tele: { shape: 'circle', r: 120, sec: 1.0 }, damage: 20, shake: 0.6, tornWings: true, sound: 'dragon_land' }),
        atk('twin_sweep', 'Twin Sweep', 'colchian_drakon', 'mount', 12, { tele: { shape: 'lane', sec: 1.2 }, lanes: 2, safeChevron: true, jetDeg: 16, sweepSec: 1.0, damage: 26, burnDps: 6, burnSec: 2, secondTeleMin: 1.0, secondTeleMax: 2.0, secondTeleMoveRef: 150, burnLanes: null, pausesSpawns: true, star1: 'drakon', sound: 'dragon_fire' }),
        atk('hecate_orbs', "Hecate's Bolts", 'hecates_bolt', 'rider', 5, { glowSec: 0.6, count: 3, turn: 2, speed: 300, life: 4, hp: 10, damage: 10, r: 7, star1: 'homing' }),
        // DUEL §3.8 duel-only moves (scorch: damage is per tick; 3 per 0.25 s = 12 dps over the 0.8 s active, plus the burn)
        atk('claw_rake', 'Claw Rake', 'colchian_drakon', 'mount', 4.5, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 190, r0: 30, spread: 120 }, damage: 14, active: 0.15, recover: 0.9, knock: 80, hits: 2, followTele: 0.6, clash: true, dodge: 'side', sound: 'dragon_tail' }),
        atk('scorch', 'Scorch', 'colchian_drakon', 'mount', 5, { duel: true, tele: { shape: 'cone', sec: 0.9, r: 300, r0: 30, spread: 40, sweep: 30 }, damage: 3, tick: 0.25, active: 0.8, recover: 1.0, knock: 0, burn: { dps: 6, sec: 2 }, dodge: 'side', sound: 'dragon_fire' }),
        atk('dive_strike', 'Dive', 'colchian_drakon', 'mount', 6.5, { duel: true, tele: { shape: 'circle', sec: 1.0, r: 120, at: 'runner' }, damage: 22, active: 0.25, recover: 1.6, knock: 180, armor: true, dodge: 'any', ring: { speed: 300, maxR: 320, gaps: 0, gapDeg: 0, damage: 10, low: true }, sound: 'dragon_land' }),
        /* BOSSES2 PA: on foot */
        atk('hex_bolts', 'Hex Bolts', 'hecates_bolt', 'rider', 3.5, { duel: true, tele: { shape: 'line', sec: 0.7, width: 14 }, damage: 9, active: 0.1, recover: 0.8, knock: 0, hits: 2, followTele: 0.6, speed: 700, r: 7, interruptible: true, dodge: 'side', sound: 'atk_hecate_orbs' }),
        atk('poison_ring', 'Poison Ring', 'cauldron_splash', 'rider', 5, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 190, at: 'boss' }, damage: 16, active: 0.12, recover: 1.1, knock: 120, armor: true, low: true, dodge: 'jump', sound: 'atk_sown_teeth' }),
      ],
      phases: [
        // BOSSES2 A4: on foot, then on the flying Drakon, then on the ground Drakon
        { until: 0.50, attacks: ['hecate_orbs', 'sown_teeth'], signature: null, mods: {}, airborne: false,
          duel: ['hex_bolts', 'poison_ring', 'hecate_orbs'], duelMods: { hecate_orbs: { interruptible: true, dodge: 'any' } } },
        { until: 0.25, onEnter: 'take_off', attacks: ['strafing_run', 'wing_gust', 'fire_sweep'], signature: 'strafing_run', mods: { fire_sweep: { cooldown: 8, fromAir: true } }, airborne: true,
          duel: ['dive_strike', 'strafing_run', 'wing_gust', 'hecate_orbs'], press: { recover: 0.65, gap: 0.2, damage: 1.9 }, cdMult: 0.5,
          duelMods: { wing_gust: { push: 90, dodge: 'back', cooldown: 14, gustSec: 1.0, embers: 9 }, strafing_run: { dodge: 'side', climbSec: 0.35, diveSpeed: 900, returnSpeed: 900, burnStripe: { sec: 2, dps: 14, tick: 0.5 } }, hecate_orbs: { interruptible: true, dodge: 'any', cooldown: 3, count: 6 } } },
        { until: 0, onEnter: 'crash_landing', attacks: ['twin_sweep', 'tail_swipe', 'hecate_orbs', 'wing_gust'], signature: 'twin_sweep', mods: { tail_swipe: { cooldown: 5 }, wing_gust: { cooldown: 12, fromGround: true } }, airborne: false,
          duel: ['twin_sweep', 'claw_rake', 'tail_swipe', 'hecate_orbs'], duelMods: { claw_rake: { hits: 3 }, tail_swipe: { armor: true, dodge: 'jump' }, hecate_orbs: { interruptible: true } } },
      ],
      stars: { star1: { burnLaneSec: 2.5, hecateExtra: 1 }, star2: { phase1Add: 'wing_gust', phase1Mods: { wing_gust: { fromGround: true } } } } },

    { runner: 'circe', mountId: 'aiaian_lion', hpMult: 1.00, size: 200, freed: 'flee', saddle: '#1F7A74',
      freedText: 'The teal drains from the lion\u2019s mane, which turns gold; it yawns, rolls over once and pads off the near verge.',
      attacks: [
        atk('wand_bolts', 'Wand Bolts', 'swine_wand', 'rider', 2.5, { tele: { shape: 'line', sec: 0.6 }, aimTurn: 1.5, count: 3, gap: 0.45, speed: 650, damage: 9, r: 6, star1: 'volley' }),
        atk('lion_pounce', 'Lion Pounce', 'aiaian_lion', 'mount', 7, { moving: true, tele: { shape: 'circle', r: 60, sec: 0.9 }, leapSec: 0.6, damage: 24, knock: 180, returnSec: 1.5 }),
        atk('kykeon_spill', 'Kykeon Spill', 'kykeon_goblet', 'rider', 8, { tele: { shape: 'circle', r: 75, sec: 1.0 }, damage: 12, zone: { shape: 'circle', r: 75, life: 3, dps: 0, tick: 0.5, slow: 0.4 }, star1: 'zone' }),
        atk('swine_hex', 'Swine Hex', 'swinefall', 'rider', 10, { tele: { shape: 'circle', r: 70, sec: 1.0, glyph: 'pig' }, pigSec: 2, moveBonus: 0.2, minGap: 6, shadesKeepFiring: true }),
        atk('loom_snare', 'Loom Snare', 'loom_threads', 'rider', 6, { tele: { shape: 'lane', sec: 1.0 }, strips: 2, zone: { shape: 'rect', w: 190, h: 40, life: 4, dps: 6, tick: 0.5, slow: 0.5, scrollWithRoad: true }, star1: 'zone' }),
        // DUEL §3.8 duel-only moves
        atk('paw_swipe', 'Paw Swipe', 'aiaian_lion', 'mount', 3, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 170, r0: 30, spread: 110 }, damage: 12, active: 0.15, recover: 0.9, knock: 60, hits: 2, followTele: 0.6, clash: true, dodge: 'side', sound: 'atk_lion_pounce' }),
        atk('low_swipe', 'Low Swipe', 'aiaian_lion', 'mount', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 210, r0: 30, spread: 170 }, damage: 14, active: 0.12, recover: 1.0, knock: 100, low: true, dodge: 'jump', sound: 'atk_lion_pounce' }),
        atk('lions_maul', "Lion's Maul", 'aiaian_lion', 'mount', 8, { duel: true, chain: ['paw_swipe(2)', 'lion_pounce'], sound: 'atk_lion_pounce' }),
        /* BOSSES2 PA: on foot */
        atk('wand_strike', 'Wand Strike', 'swine_wand', 'rider', 3, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 175, r0: 30, spread: 100 }, damage: 9, active: 0.15, recover: 0.9, knock: 0, lastKnock: 60, hits: 2, followTele: 0.6, clash: true, dodge: 'side', sound: 'atk_wand_bolts' }),
        atk('swine_ripple', 'Swine Ripple', 'kykeon_goblet', 'rider', 5, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 190, at: 'boss' }, damage: 16, active: 0.12, recover: 1.0, knock: 120, low: true, dodge: 'jump', sound: 'atk_kykeon_spill' }),
      ],
      phases: [
        { until: 0.50, attacks: ['wand_bolts', 'kykeon_spill'], signature: null, mods: {},
          duel: ['wand_strike', 'swine_ripple', 'kykeon_spill'], duelMods: { kykeon_spill: { interruptible: true, dodge: 'any' } } },
        { until: 0, attacks: ['swine_hex', 'loom_snare', 'wand_bolts', 'lion_pounce'], signature: 'swine_hex', mods: { wand_bolts: { count: 5 } },
          duel: ['lions_maul', 'swine_hex', 'kykeon_spill', 'low_swipe'], duelMods: { lion_pounce: { tele: { shape: 'circle', r: 70, at: 'runner', sec: 0.9 }, damage: 22, active: 0.6, recover: 1.0, knock: 180, armor: true, dodge: 'any' }, swine_hex: { interruptible: true }, kykeon_spill: { interruptible: true } } },
      ] },

    { runner: 'penthesilea', mountId: 'amazon_warhorse', hpMult: 1.00, size: 170, freed: 'flee', saddle: '#2F6FB0',
      freedText: 'The warhorse rears, the teal bleeds out of its mane as frost, and it gallops off over the horizon on the wind.',
      attacks: [
        atk('whirling_labrys', 'Whirling Labrys', 'labrys_whirl', 'rider', 0, { alwaysOn: true, axes: 2, r: 110, omega: 3, damage: 14, tick: 0.5, axeR: 16, ringTele: { shape: 'circle', r: 110, thin: true } }),
        atk('pelta_throw', 'Pelta Throw', 'pelta_rush', 'rider', 4, { tele: { shape: 'line', sec: 0.7 }, range: 380, speed: 650, damage: 18, r: 18, returns: true }),
        atk('warhorse_charge', 'Warhorse Charge', 'amazon_charge', 'mount', 8, { moving: true, tele: { shape: 'stripe', width: 60, sec: 1.0 }, speed: 700, damage: 28, knock: 260, returnSec: 2 }),
        atk('spectral_riders', 'Spectral Riders', 'amazon_riders', 'rider', 9, { tele: { shape: 'lane', sec: 1.0 }, lanes: 2, safeChevron: true, speed: 800, damage: 20, width: 50, color: '#7FA8A0' }),
        atk('queens_cry', "Queen's Cry", 'war_cry', 'rider', 10, { tele: { shape: 'cone', spread: 120, r: 420, sec: 1.0 }, push: 160, vuln: 0.2, vulnSec: 3 }),
        // DUEL §3.8 duel-only moves (queen_whirl is the telegraphed form of the always-on whirling_labrys, which no duel list has)
        atk('labrys_chop', 'Labrys Chop', 'labrys_whirl', 'rider', 3, { duel: true, tele: { shape: 'arc', sec: 0.6, r: 180, r0: 30, spread: 90 }, damage: 11, active: 0.12, recover: 0.8, knock: 0, lastKnock: 80, hits: 3, followTele: 0.6, clash: true, dodge: 'side', sound: 'atk_whirling_labrys' }),
        atk('rear_kick', 'Rear Kick', 'amazon_warhorse', 'mount', 5, { duel: true, tele: { shape: 'circle', sec: 0.8, r: 100, at: 'front' }, damage: 22, active: 0.15, recover: 1.0, knock: 220, armor: true, dodge: 'side', sound: 'atk_warhorse_charge' }),
        atk('pelta_bash', 'Shield Bash', 'pelta_rush', 'rider', 4, { duel: true, tele: { shape: 'stripe', sec: 0.7, len: 240, width: 70 }, damage: 14, active: 0.2, recover: 0.9, knock: 120, lunge: 120, vuln: { mult: 1.15, sec: 2 }, clash: true, dodge: 'side', sound: 'atk_pelta_throw' }),
        atk('queen_whirl', "Queen's Whirl", 'labrys_whirl', 'rider', 7, { duel: true, tele: { shape: 'circle', sec: 0.8, r: 160, at: 'boss' }, damage: 10, tick: 0.5, active: 1.5, recover: 1.0, knock: 0, armor: true, dodge: 'back', sound: 'atk_whirling_labrys' }),
        atk('axe_sweep', 'Reaping Sweep', 'labrys_whirl', 'rider', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 210, r0: 30, spread: 200 }, damage: 15, active: 0.12, recover: 1.0, knock: 100, low: true, dodge: 'jump', sound: 'atk_whirling_labrys' }),
        atk('amazon_onslaught', 'Amazon Onslaught', 'labrys_whirl', 'rider', 9, { duel: true, chain: ['labrys_chop(4)', 'pelta_bash', 'rear_kick'], sound: 'atk_whirling_labrys' }),
      ],
      phases: [
        { until: 0.50, attacks: ['whirling_labrys', 'pelta_throw'], signature: null, mods: {},
          duel: ['labrys_chop', 'axe_sweep', 'pelta_bash'], duelMods: {} },   // BOSSES2 A4: on foot
        { until: 0, attacks: ['spectral_riders', 'queens_cry', 'whirling_labrys', 'warhorse_charge'], signature: 'spectral_riders', mods: { whirling_labrys: { axes: 3 } },
          duel: ['amazon_onslaught', 'queen_whirl', 'queens_cry', 'axe_sweep'], duelMods: { queens_cry: { interruptible: true } } },
      ] },

    { runner: 'ariadne', mountId: 'minotaur', hpMult: 1.00, size: 200, freed: 'flee', saddle: '#D9A441',
      freedText: 'The thread slips off his horns; the Minotaur blinks, lows softly and lumbers off the near verge through a labyrinth door that shuts behind him.',   // PLAYTEST1: 'behind him' kept on purpose (a door, not an enemy side)
      attacks: [
        atk('horn_charge', 'Horn Charge', 'minotaur', 'mount', 6, { moving: true, tele: { shape: 'stripe', width: 50, sec: 1.0 }, speed: 680, damage: 28, knock: 240, returnSec: 1.5 }),
        atk('thread_snare', 'Thread Snare', 'red_thread', 'rider', 5, { tele: { shape: 'line', sec: 0.8 }, bindSec: 1.5, leash: 90, dps: 6, tick: 0.5, knotR: 10, knotHp: 30 }),
        atk('star_shards', 'Star Shards', 'corona_burst', 'rider', 6, { glowSec: 0.6, tele: { shape: 'circle', r: 30, sec: 0.6, at: 'crown' }, count: 10, speed: 300, damage: 8, r: 6, star1: 'volley' }),
        atk('labyrinth_walls', 'Labyrinth Walls', 'labyrinth_gate', 'rider', 10, { tele: { shape: 'lane', sec: 1.2, at: 'right_edge' }, walls: 2, lanesPerWall: 2, wallGap: 260, damage: 15, push: 120, wallHp: 120, scrollWithRoad: true }),
        atk('double_charge', 'Double Charge', 'minotaur', 'mount', 6, { moving: true, tele: { shape: 'stripe', width: 50, sec: 1.0 }, stripes: 2, gap: 0.4, speed: 680, damage: 28, knock: 240, returnSec: 1.5 }),
        // DUEL §3.8 duel-only moves
        atk('horn_hook', 'Horn Hook', 'minotaur', 'mount', 3, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 180, r0: 30, spread: 100 }, damage: 18, active: 0.15, recover: 0.9, knock: 160, clash: true, dodge: 'side', sound: 'atk_horn_charge' }),
        atk('hoof_quake', 'Hoof Quake', 'minotaur', 'mount', 6, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 140, at: 'front' }, damage: 16, active: 0.12, recover: 1.2, knock: 120, ring: { speed: 300, maxR: 320, gaps: 0, gapDeg: 0, damage: 10, low: true }, armor: true, low: true, dodge: 'jump', sound: 'atk_horn_charge' }),
        atk('bull_rush', 'Bull Rush', 'minotaur', 'mount', 5, { duel: true, tele: { shape: 'stripe', sec: 0.8, len: 340, width: 60 }, damage: 24, active: 0.25, recover: 1.3, knock: 240, lunge: 220, clash: true, dodge: 'side', sound: 'atk_horn_charge' }),
        atk('minotaurs_fury', "Minotaur's Fury", 'minotaur', 'mount', 9, { duel: true, chain: ['horn_hook', 'horn_hook', 'bull_rush'], sound: 'atk_horn_charge' }),
        /* BOSSES2 PA: on foot */
        atk('thread_whip', 'Thread Whip', 'red_thread', 'rider', 3, { duel: true, tele: { shape: 'stripe', sec: 0.7, len: 320, width: 60 }, damage: 18, active: 0.15, recover: 0.9, knock: 100, clash: true, dodge: 'side', sound: 'atk_thread_snare' }),
        atk('thread_trip', 'Trip Line', 'red_thread', 'rider', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 210, r0: 30, spread: 200 }, damage: 16, active: 0.12, recover: 1.0, knock: 80, low: true, dodge: 'jump', sound: 'atk_thread_snare' }),
      ],
      phases: [
        { until: 0.50, attacks: ['thread_snare', 'star_shards'], signature: null, mods: {},
          duel: ['thread_whip', 'thread_trip', 'star_shards'], duelMods: { star_shards: { interruptible: true, dodge: 'any' } } },
        { until: 0, attacks: ['labyrinth_walls', 'double_charge', 'horn_charge'], signature: 'labyrinth_walls', mods: {},
          duel: ['minotaurs_fury', 'hoof_quake', 'star_shards'], duelMods: { star_shards: { interruptible: true } } },
      ] },

    { runner: 'pandora', mountId: 'pithos_of_ills', hpMult: 1.00, footScale: 1.6, size: 150, freed: 'crumble', saddle: '#E05A9B',
      freedText: 'The lid slams shut on the Ills, the legs crumble to dust, and the jar shrinks back into the one she hugs.',
      attacks: [
        atk('jar_wisps', 'Jar Wisps', 'jar_of_ills', 'rider', 3, { glowSec: 0.6, count: 4, turn: 3, speed: 280, life: 4, hp: 8, damage: 9, r: 6, star1: 'homing' }),
        atk('woe_swarm', 'Woe Swarm', 'swarm_of_woes', 'rider', 7, { tele: { shape: 'circle', r: 70, sec: 1.0 }, zone: { shape: 'circle', r: 70, life: 3, tickDamage: 6, tick: 0.5 }, star1: 'zone' }),
        atk('scuttle_stomp', 'Scuttle Stomp', 'pithos_of_ills', 'mount', 8, { moving: true, tele: { shape: 'circle', r: 50, sec: 0.9 }, stomps: 2, gap: 100, damage: 20, returnSec: 1.5 }),
        atk('lift_the_lid', 'Lift the Lid', 'open_the_lid', 'rider', 9, { glowSec: 1.0, noRepeat: true,
          effects: {
            plague_rain: { glow: '#8FA67A', drops: 10, spread: 160, tele: { shape: 'circle', r: 30, sec: 1.0 }, damage: 12, star1: 'none' },
            frost_breath: { glow: '#BFE3FF', tele: { shape: 'cone', spread: 50, r: 420, sec: 1.0 }, damage: 10, slow: 0.5, slowSec: 2, star1: 'zone' },
            chaos_spirits: { glow: '#9B6BD6', count: 4, glowSec: 0.6, turn: 2.5, speed: 220, life: 5, hp: 12, damage: 12, r: 8, star1: 'homing' },
          } }),
        // DUEL §3.8 duel-only moves
        atk('lid_slam', 'Lid Slam', 'pithos_of_ills', 'mount', 3, { duel: true, tele: { shape: 'circle', sec: 0.8, r: 100, at: 'runner' }, damage: 18, active: 0.15, recover: 1.0, knock: 120, clash: true, dodge: 'side', sound: 'atk_scuttle_stomp' }),
        atk('ills_burst', 'Burst of Ills', 'jar_of_ills', 'rider', 6, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 200, at: 'boss' }, damage: 14, active: 0.12, recover: 1.0, knock: 100, wisps: { count: 2, damage: 8, speed: 260 }, interruptible: true, low: true, dodge: 'jump', sound: 'atk_woe_swarm' }),
        /* BOSSES2 PA: on foot */
        atk('jar_swing', 'Jar Swing', 'jar_of_ills', 'rider', 3, { duel: true, tele: { shape: 'arc', sec: 0.75, r: 175, r0: 30, spread: 110 }, damage: 11, active: 0.15, recover: 0.95, knock: 140, clash: true, dodge: 'side', sound: 'atk_jar_wisps' }),
      ],
      phases: [
        { until: 0.50, attacks: ['jar_wisps', 'woe_swarm'], signature: null, mods: {},
          duel: ['jar_swing', 'ills_burst', 'jar_wisps'], duelMods: { jar_wisps: { interruptible: true, dodge: 'any' }, ills_burst: { wisps: null, damage: 12 } } },   // on foot it comes far more often than from the Jar: no wisps with it, as in her first half before
        { until: 0, attacks: ['lift_the_lid', 'jar_wisps', 'scuttle_stomp'], signature: 'lift_the_lid', mods: { jar_wisps: { count: 6 } },
          duel: ['lift_the_lid', 'lid_slam', 'ills_burst'], duelMods: { lid_slam: { hits: 2, followTele: 0.6 }, lift_the_lid: { interruptible: true } } },
      ] },

    { runner: 'orpheus', mountId: 'cerberus', hpMult: 1.00, size: 220, freed: 'flee', saddle: '#5DA9E9',
      freedText: 'The three heads yawn one by one; the hound licks the runner\u2019s dusty heel, then slinks back toward the burst gate with its serpent tail between its legs.',
      attacks: [
        atk('note_ring', 'Note Ring', 'lyre_pulse', 'rider', 4, { glowSec: 0.6, speed: 260, maxR: 600, gaps: 3, gapDeg: 40, gapNearRunnerDeg: 30, damage: 12, low: true }),
        atk('triple_bite', 'Triple Bite', 'cerberus', 'mount', 6, { moving: true, tele: { shape: 'circle', r: 45, sec: 0.9 }, offsets: [-70, 0, 70], snapGap: 0.2, damage: 20, returnSec: 1.5 }),
        atk('skipping_note', 'Skipping Note', 'skipping_song', 'rider', 5, { tele: { shape: 'stripe', width: 50, sec: 0.8 }, blastR: 50, every: 120, speed: 600, damage: 14 }),
        atk('dirge_cone', 'Dirge', 'lament', 'rider', 10, { tele: { shape: 'cone', spread: 26, r: 420, sec: 1.0 }, zone: { shape: 'cone', r: 420, spread: 26, life: 4, tickDamage: 8, tick: 0.5, slow: 0.3, sweepDegPerSec: 30 }, star1: 'zone' }),
        // PLAYTEST2 §9.2: `howls` rings, one every howlGap s, each with `gaps` openings (fields as note_ring's); band = the ring's
        // half-thickness for hits (star1 'zone' scales it)
        atk('gate_howl', 'Gate Howl', 'cerberus', 'mount', 12, { glowSec: 0.6, howls: 3, howlGap: 0.7, speed: 280, maxR: 600, gaps: 3, gapDeg: 44, gapNearRunnerDeg: 30, band: 14, damage: 12, low: true, star1: 'zone' }),
        // DUEL §3.8 duel-only moves
        atk('head_slam', 'Three-Head Slam', 'cerberus', 'mount', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 210, r0: 30, spread: 140 }, damage: 20, active: 0.12, recover: 1.1, knock: 180, armor: true, low: true, dodge: 'jump', sound: 'atk_triple_bite' }),
        atk('hounds_frenzy', "Hounds' Frenzy", 'cerberus', 'mount', 9, { duel: true, chain: ['triple_bite', 'triple_bite', 'head_slam'], sound: 'atk_triple_bite' }),
        /* BOSSES2 PA: on foot */
        atk('string_slash', 'String Slash', 'lyre_pulse', 'rider', 3, { duel: true, tele: { shape: 'stripe', sec: 0.7, len: 320, width: 56 }, damage: 15, active: 0.15, recover: 0.9, knock: 80, clash: true, dodge: 'side', sound: 'atk_skipping_note' }),
        atk('low_chord', 'Low Chord', 'lyre_pulse', 'rider', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 210, r0: 30, spread: 200 }, damage: 14, active: 0.12, recover: 1.0, knock: 80, low: true, dodge: 'jump', sound: 'atk_note_ring' }),
      ],
      phases: [
        { until: 0.50, attacks: ['note_ring', 'skipping_note'], signature: null, mods: {},
          duel: ['string_slash', 'low_chord', 'skipping_note'], duelMods: { skipping_note: { dodge: 'side' } } },
        { until: 0, attacks: ['dirge_cone', 'gate_howl', 'note_ring', 'triple_bite'], signature: 'dirge_cone', mods: { note_ring: { cooldown: 3 } },
          duel: ['hounds_frenzy', 'dirge_cone', 'note_ring'], duelMods: { triple_bite: { recover: 0.9, clash: true, dodge: 'side' }, dirge_cone: { interruptible: true, dodge: 'side' }, note_ring: { dodge: 'any' } } },
      ] },
  ];

  /* PLAYTEST3 C3: ARES, LORD OF WAR, the final boss of the first world. On foot, bigger than any runner, with his two hounds. He has
   * no easy set (a final boss ignores position 1's) and no road-style `attacks` lists: every move is a duel move. phases[i].scene =
   * the cutscene when the phase starts (no damage); cdMult = his cooldowns in that phase; look = art's tag. hpMult, dmgMult and
   * the last phase's cdMult are the sim's knobs (C5.3). hound_rush: one hound runs down the stripe and returns. */
  /* BOSSES2: the finals' `press` makes each phase harder than the one before (test/b2_harder.js), hpMult sets the clear rate (trained,
     test/polish_balance_sim.js): Ares 1.42 before the round, now 1.18: 0.56 of 32 trained runs clear World 1. */
  BOSS_DEFS.push({
    runner: 'ares', mountId: 'war_hounds', final: true, title: 'Ares, Lord of War', hpMult: 1.18, dmgMult: 1.0, size: 230, topFrac: [0.70, 0.70, 0.70], freed: 'flee',
    freedText: 'Ares drops to one knee on his shield. Phobos and Deimos whimper and flee past the towers.',
    look: { iron: '#2A2227', crimson: '#9E1B2A', eyes: '#FF5A2E' },
    stare: { panel: '#6E1420', ray: '#C8182E', embers: '#FF5A2E', tag: '#FF5A2E' },   // read through finalLook(id)
    attacks: [
      atk('spear_thrust', 'Spear Thrust', 'war_hounds', 'rider', 3, { duel: true, tele: { shape: 'stripe', sec: 0.65, len: 300, width: 56 }, damage: 16, active: 0.15, recover: 0.8, knock: 120, lunge: 120, followTele: 0.6, clash: true, dodge: 'side' }),
      atk('shield_wall', 'Shield Wall', 'war_hounds', 'rider', 5, { duel: true, tele: { shape: 'arc', sec: 0.7, r: 180, r0: 30, spread: 110 }, damage: 14, active: 0.2, recover: 0.9, knock: 200, armor: true, clash: true, dodge: 'back' }),
      atk('spear_reap', 'Reaping Spear', 'war_hounds', 'rider', 5, { duel: true, tele: { shape: 'arc', sec: 0.8, r: 220, r0: 30, spread: 200 }, damage: 16, active: 0.12, recover: 1.0, knock: 100, low: true, dodge: 'jump' }),
      atk('hound_rush', 'Phobos and Deimos', 'war_hounds', 'mount', 4, { duel: true, tele: { shape: 'stripe', sec: 0.75, len: 420, width: 64 }, damage: 13, active: 0.25, recover: 0.6, knock: 100, dodge: 'side' }),
      atk('war_stomp', 'War Stomp', 'war_hounds', 'rider', 6, { duel: true, tele: { shape: 'circle', sec: 0.9, r: 140, at: 'front' }, damage: 15, active: 0.12, recover: 1.2, knock: 120, armor: true, low: true, dodge: 'jump', ring: { speed: 300, maxR: 340, gaps: 0, gapDeg: 0, damage: 10, low: true } }),
      atk('war_shout', 'War Cry', 'war_hounds', 'rider', 8, { duel: true, tele: { shape: 'circle', sec: 0.95, r: 200, at: 'boss' }, damage: 12, active: 0.12, recover: 1.0, knock: 140, interruptible: true, dodge: 'back' }),
      atk('hounds_of_war', 'Hounds of War', 'war_hounds', 'mount', 7, { duel: true, chain: ['hound_rush', 'hound_rush'], sound: 'atk_hound_rush' }),
      atk('lords_onslaught', 'Onslaught', 'war_hounds', 'rider', 9, { duel: true, chain: ['spear_thrust', 'spear_reap', 'war_stomp'], sound: 'atk_spear_thrust' }),   // BOSSES2 A8: by then he has thrown his shield away
    ],
    phases: [
      { until: 0.66, attacks: [], signature: null, mods: {}, look: 'spear', press: { damage: 0.92 },
        duel: ['spear_thrust', 'shield_wall', 'spear_reap'], duelMods: {} },
      { until: 0.33, attacks: [], signature: null, mods: {}, look: 'hounds', press: { tele: 0.95, damage: 1.12 }, scene: { kind: 'phase2', id: 'ares' },
        duel: ['hounds_of_war', 'war_stomp', 'spear_thrust', 'war_shout'], duelMods: {} },
      { until: 0, attacks: [], signature: null, mods: {}, look: 'burning', press: { tele: 0.92, gap: 0.5, damage: 1.35 }, cdMult: 0.6, scene: { kind: 'phase3', id: 'ares' },
        duel: ['lords_onslaught', 'hounds_of_war', 'war_stomp', 'spear_reap'],   // damage: his own x 1.10, rounded up
        duelMods: { spear_thrust: { damage: 18 }, spear_reap: { damage: 18 }, hound_rush: { damage: 15 }, war_stomp: { damage: 17 } } },
    ] });

  /*
   * WORLDS C: the final bosses of worlds 2 to 4, built like Ares: on foot, duel moves only, no minions, a jump move and a dash move in
   * every phase. Two new kinds of move (foes.js):
   * kind 'lanes': warns `lanes` whole lanes, then hits them; speed: something rolls down each lane; strike: the lane is hit at once.
   *   lanes 2 leaves one lane safe, lanes 3 is always low. waves: a new pick each, `gap` s apart, each with its own warning; one hit per wave.
   * kind 'veil': no damage and no tele.shape; the boss fades, changes lane and is back before the next chain link's warning.
   * hpMult, dmgMult and the last phase's cdMult are the sim's knobs (WORLDS B.6); cooldown, recover, knock and lane widths are start values.
   */
  const duelMove = (mount, id, name, from, cooldown, o) => atk(id, name, mount, from, cooldown, Object.assign({ duel: true }, o));
  /* BOSSES2: hpMult for the clear rate, as at Ares. Before the round Hades 1.30, Poseidon 1.24, Zeus 1.45; now 1.20, 1.12, 1.25: 0.41,
     0.35 and 0.13 of the trained runs clear Worlds 2, 3 and 4 (32 to 40 runs each, so give or take 0.09). */
  BOSS_DEFS.push({
    runner: 'hades', mountId: 'gate_hound', final: true, title: 'Hades, Lord of the Dead', hpMult: 1.20, dmgMult: 1.0, size: 235, topFrac: [0.72, 0.76, 0.84], freed: 'flee',
    freedText: 'The helm rolls away. Hades kneels, and Cerberus slinks back through the gate.',
    look: { iron: '#2B2440', cloth: '#4A1F6E', trim: '#C9A24A', eyes: '#7CFFE0' },
    stare: { panel: '#1E1636', ray: '#5A2EA6', embers: '#5CF2D6', tag: '#7CFFE0' },
    attacks: [
      duelMove('gate_hound', 'fork_lunge', 'Bident Lunge', 'rider', 3, { tele: { shape: 'stripe', sec: 0.70, len: 310, width: 56 }, damage: 16, active: 0.15, recover: 0.8, knock: 120, lunge: 120, hits: 1, followTele: 0.62, clash: true, dodge: 'side' }),
      duelMove('gate_hound', 'fork_reap', 'Reaping Bident', 'rider', 5, { tele: { shape: 'arc', sec: 0.80, r: 220, r0: 30, spread: 200 }, damage: 16, active: 0.12, recover: 1.0, knock: 100, low: true, dodge: 'jump' }),
      duelMove('gate_hound', 'cerberus_bites', 'Three Bites', 'mount', 4, { tele: { shape: 'circle', sec: 0.75, r: 62, at: 'runner' }, damage: 9, active: 0.12, recover: 0.9, knock: 0, lastKnock: 60, hits: 3, followTele: 0.62, dodge: 'side' }),
      duelMove('gate_hound', 'soul_tide', 'Soul Tide', 'rider', 7, { kind: 'lanes', lanes: 2, waves: 1, gap: 0.8, speed: 620, width: 66, tele: { shape: 'lane', sec: 0.90 }, damage: 14, active: 0.15, recover: 0.9, knock: 80, dodge: 'side' }),
      duelMove('gate_hound', 'grave_quake', 'Grave Quake', 'rider', 6, { tele: { shape: 'circle', sec: 0.90, r: 140, at: 'front' }, damage: 15, active: 0.12, recover: 1.2, knock: 120, armor: true, low: true, dodge: 'jump', ring: { speed: 300, maxR: 340, gaps: 0, gapDeg: 0, damage: 10, low: true } }),
      duelMove('gate_hound', 'dead_wail', 'Wail of the Dead', 'rider', 8, { tele: { shape: 'circle', sec: 0.95, r: 200, at: 'boss' }, damage: 12, active: 0.12, recover: 1.0, knock: 140, interruptible: true, wisps: { count: 2, damage: 8, speed: 240 }, dodge: 'back' }),
      duelMove('gate_hound', 'helm_veil', 'Helm of Darkness', 'rider', 6, { kind: 'veil', tele: { sec: 0.70 }, damage: 0, active: 0.3, recover: 0, knock: 0, dodge: 'any' }),
      duelMove('gate_hound', 'from_the_dark', 'From the Dark', 'rider', 8, { chain: ['helm_veil', 'fork_lunge', 'fork_reap'], sound: 'atk_helm_veil' }),
      duelMove('gate_hound', 'gate_of_teeth', 'Gate of Teeth', 'mount', 9, { chain: ['cerberus_bites', 'grave_quake'], sound: 'atk_cerberus_bites' }),
    ],
    phases: [
      { until: 0.66, attacks: [], signature: null, mods: {}, look: 'bident', press: { damage: 0.84 }, cdMult: 1,
        duel: ['fork_lunge', 'fork_reap', 'grave_quake'], duelMods: {} },
      { until: 0.33, attacks: [], signature: null, mods: {}, look: 'hounds', press: { tele: 0.95, damage: 0.92 }, cdMult: 0.95, scene: { kind: 'phase2', id: 'hades' },
        duel: ['gate_of_teeth', 'soul_tide', 'fork_lunge', 'cerberus_bites'], duelMods: { cerberus_bites: { damage: 8 } } },
      { until: 0, attacks: [], signature: null, mods: {}, look: 'helm', press: { tele: 0.85, recover: 0.8, gap: 0.5, damage: 1.25 }, cdMult: 0.70, scene: { kind: 'phase3', id: 'hades' },
        duel: ['from_the_dark', 'soul_tide', 'dead_wail', 'grave_quake'], duelMods: { fork_lunge: { hits: 2 }, soul_tide: { waves: 3 } } },
    ] });
  BOSS_DEFS.push({
    runner: 'poseidon', mountId: 'sea_steeds', final: true, title: 'Poseidon, Lord of the Sea', hpMult: 1.12, dmgMult: 1.0, size: 240, topFrac: [0.74, 0.82, 0.82], freed: 'flee',
    freedText: 'The tide goes out. Poseidon kneels, and his horses leap back into the sea.',
    look: { iron: '#1F5F7A', cloth: '#0F4C6E', trim: '#FF9E7A', eyes: '#8CF5E4' },
    stare: { panel: '#0B3A5E', ray: '#1C86C8', embers: '#8CF5E4', tag: '#8CF5E4' },
    attacks: [
      duelMove('sea_steeds', 'tide_lunge', 'Trident Lunge', 'rider', 3, { tele: { shape: 'stripe', sec: 0.65, len: 320, width: 66 }, damage: 17, active: 0.15, recover: 0.8, knock: 130, lunge: 130, clash: true, dodge: 'side' }),
      duelMove('sea_steeds', 'tide_reap', 'Low Tide', 'rider', 5, { tele: { shape: 'arc', sec: 0.75, r: 225, r0: 30, spread: 200 }, damage: 16, active: 0.12, recover: 0.95, knock: 100, low: true, dodge: 'jump' }),
      duelMove('sea_steeds', 'breaker', 'Breaker', 'rider', 7, { kind: 'lanes', lanes: 3, waves: 1, gap: 1.15, speed: 520, width: 66, low: true, tele: { shape: 'lane', sec: 0.90 }, damage: 14, active: 0.15, recover: 0.9, knock: 80, dodge: 'jump' }),
      duelMove('sea_steeds', 'steed_charge', 'Sea Steed', 'mount', 4, { tele: { shape: 'stripe', sec: 0.75, len: 440, width: 66 }, damage: 14, active: 0.25, recover: 0.6, knock: 120, dodge: 'side' }),
      duelMove('sea_steeds', 'geysers', 'Geysers', 'rider', 6, { tele: { shape: 'circle', sec: 0.80, r: 78, at: 'runner' }, damage: 10, active: 0.12, recover: 0.9, knock: 0, lastKnock: 60, hits: 3, followTele: 0.65, dodge: 'side' }),
      duelMove('sea_steeds', 'earth_shaker', 'Earth-Shaker', 'rider', 7, { tele: { shape: 'circle', sec: 0.90, r: 150, at: 'front' }, damage: 16, active: 0.12, recover: 1.2, knock: 120, armor: true, low: true, dodge: 'jump', ring: { speed: 310, maxR: 360, gaps: 0, gapDeg: 0, damage: 11, low: true } }),
      duelMove('sea_steeds', 'deep_call', 'Call of the Deep', 'rider', 8, { tele: { shape: 'circle', sec: 0.95, r: 200, at: 'boss' }, damage: 13, active: 0.12, recover: 1.0, knock: 160, interruptible: true, dodge: 'back' }),
      duelMove('sea_steeds', 'matched_pair', 'Matched Pair', 'mount', 7, { chain: ['steed_charge', 'steed_charge'], sound: 'atk_steed_charge' }),
      duelMove('sea_steeds', 'flood_and_fork', 'Flood and Fork', 'rider', 9, { chain: ['breaker', 'tide_lunge', 'tide_reap'], sound: 'atk_breaker' }),
    ],
    phases: [
      { until: 0.66, attacks: [], signature: null, mods: {}, look: 'trident', press: { damage: 0.82 }, cdMult: 1,
        duel: ['tide_lunge', 'tide_reap', 'geysers'], duelMods: { geysers: { hits: 2 } } },
      { until: 0.33, attacks: [], signature: null, mods: {}, look: 'tide', press: { tele: 0.95, damage: 0.88 }, cdMult: 0.95, scene: { kind: 'phase2', id: 'poseidon' },
        duel: ['matched_pair', 'breaker', 'deep_call', 'tide_lunge'], duelMods: { breaker: { waves: 2 } } },
      { until: 0, attacks: [], signature: null, mods: {}, look: 'flood', press: { tele: 0.85, recover: 0.8, gap: 0.5, damage: 1.15 }, cdMult: 0.75, scene: { kind: 'phase3', id: 'poseidon' },
        duel: ['flood_and_fork', 'matched_pair', 'earth_shaker', 'breaker', 'geysers'], duelMods: { breaker: { waves: 2 } } },
    ] });
  BOSS_DEFS.push({
    runner: 'zeus', mountId: 'sky_eagle', final: true, title: 'Zeus, King of the Gods', hpMult: 1.25, dmgMult: 1.0, size: 250, topFrac: [0.74, 0.74, 0.78], freed: 'flee',
    freedText: 'The bolt goes dark. Zeus bows his head, and the eagle flies.',
    look: { iron: '#E9E2D0', cloth: '#4A4F86', trim: '#FFC83D', eyes: '#BFEFFF' },
    stare: { panel: '#4A3A0E', ray: '#FFC83D', embers: '#FFFFFF', tag: '#FFE36B' },
    attacks: [
      duelMove('sky_eagle', 'bolt_lance', 'Bolt Lance', 'rider', 3, { tele: { shape: 'stripe', sec: 0.65, len: 340, width: 56 }, damage: 17, active: 0.15, recover: 0.8, knock: 120, hits: 1, followTele: 0.62, clash: true, dodge: 'side' }),
      duelMove('sky_eagle', 'sky_sweep', 'Sky Sweep', 'rider', 5, { tele: { shape: 'arc', sec: 0.75, r: 230, r0: 30, spread: 210 }, damage: 17, active: 0.12, recover: 0.9, knock: 100, low: true, dodge: 'jump' }),
      duelMove('sky_eagle', 'eagle_dive', 'Eagle Dive', 'mount', 4, { tele: { shape: 'stripe', sec: 0.70, len: 440, width: 62 }, damage: 14, active: 0.25, recover: 0.6, knock: 110, dodge: 'side' }),
      duelMove('sky_eagle', 'falling_bolts', 'Falling Bolts', 'rider', 6, { tele: { shape: 'circle', sec: 0.75, r: 74, at: 'runner' }, damage: 10, active: 0.12, recover: 0.9, knock: 0, lastKnock: 60, hits: 4, followTele: 0.62, dodge: 'side' }),
      duelMove('sky_eagle', 'storm_lanes', 'Storm Lanes', 'rider', 7, { kind: 'lanes', lanes: 2, waves: 2, gap: 0.85, strike: true, width: 70, tele: { shape: 'lane', sec: 0.85 }, damage: 15, active: 0.15, recover: 0.9, knock: 80, dodge: 'side' }),
      duelMove('sky_eagle', 'thunderclap', 'Thunderclap', 'rider', 7, { tele: { shape: 'circle', sec: 0.90, r: 150, at: 'front' }, damage: 16, active: 0.12, recover: 1.2, knock: 120, armor: true, low: true, dodge: 'jump', ring: { speed: 320, maxR: 360, gaps: 0, gapDeg: 0, damage: 11, low: true } }),
      duelMove('sky_eagle', 'ground_current', 'Ground Current', 'rider', 7, { kind: 'lanes', lanes: 3, waves: 1, gap: 1.15, strike: true, width: 70, low: true, tele: { shape: 'lane', sec: 0.90 }, damage: 14, active: 0.12, recover: 0.9, knock: 80, dodge: 'jump' }),
      duelMove('sky_eagle', 'gather_storm', 'Gather the Storm', 'rider', 8, { tele: { shape: 'circle', sec: 1.00, r: 210, at: 'boss' }, damage: 14, active: 0.12, recover: 1.0, knock: 160, interruptible: true, dodge: 'back' }),
      duelMove('sky_eagle', 'wings_and_bolt', 'Wings and Bolt', 'mount', 7, { chain: ['eagle_dive', 'bolt_lance'], sound: 'atk_eagle_dive' }),
      duelMove('sky_eagle', 'sky_wrath', 'Wrath of the Sky', 'rider', 9, { chain: ['bolt_lance', 'sky_sweep', 'thunderclap'], sound: 'atk_bolt_lance' }),
      duelMove('sky_eagle', 'last_judgement', 'Last Judgement', 'rider', 9, { chain: ['storm_lanes', 'ground_current', 'bolt_lance'], sound: 'atk_storm_lanes' }),
    ],
    phases: [
      { until: 0.66, attacks: [], signature: null, mods: {}, look: 'throne', press: { damage: 0.86 }, cdMult: 1,
        duel: ['bolt_lance', 'sky_sweep', 'falling_bolts'], duelMods: { falling_bolts: { hits: 2 } } },
      { until: 0.33, attacks: [], signature: null, mods: {}, look: 'eagle', press: { tele: 0.95, damage: 0.93 }, cdMult: 0.9, scene: { kind: 'phase2', id: 'zeus' },
        duel: ['wings_and_bolt', 'eagle_dive', 'thunderclap', 'gather_storm', 'falling_bolts'], duelMods: {} },
      { until: 0, attacks: [], signature: null, mods: {}, look: 'storm', press: { tele: 0.85, recover: 0.8, gap: 0.5, damage: 1.10 }, cdMult: 0.70, scene: { kind: 'phase3', id: 'zeus' },
        duel: ['falling_bolts', 'sky_wrath', 'storm_lanes', 'last_judgement', 'ground_current'], duelMods: { bolt_lance: { hits: 2 }, storm_lanes: { waves: 3 }, ground_current: { waves: 2 } } },
    ] });

  /*
   * PLAYTEST2 I12.4: the easy set, used when a boss is the FIRST of its run: short readable attacks, no chain, no signature, no
   * transformation (Medea stays on the ground), always one attack to jump and one to side-dash. Two phases, changing at 50%
   * (BOSSES2 A4: the first on foot with rider moves only, the second on the mount).
   * [phase 1, phase 2] = {duel, duelMods, attacks (DUEL.enabled = false)}; numbers not listed come from the attack itself.
   */
  const POUNCE = { tele: { shape: 'circle', r: 70, at: 'runner', sec: 0.9 }, damage: 22, active: 0.6, recover: 1.0, knock: 180, armor: true, dodge: 'any' };
  const EASY_SETS = {
    deianira: [
      { duel: ['robe_lash', 'venom_ring'], attacks: ['dart_fan', 'robe_toss'] },
      { duel: ['hoof_flurry', 'rear_stomp', 'centaur_lunge'], duelMods: { hoof_flurry: { hits: 3, damage: 13 } }, attacks: ['dart_fan', 'robe_toss', 'dead_pack', 'nessus_trample'] }],
    atalanta: [
      { duel: ['spear_jab', 'low_shaft'], attacks: ['arrow_stream', 'tusk_spear'] },
      { duel: ['tusk_gore', 'bristle_spin', 'quick_shot'], duelMods: { quick_shot: { hits: 4, damage: 15 } }, attacks: ['tusk_spear', 'arrow_stream', 'boar_rush'] }],
    medea: [
      { duel: ['hex_bolts', 'poison_ring'], attacks: ['hecate_orbs', 'sown_teeth'], airborne: false },
      { duel: ['scorch', 'tail_swipe', 'claw_rake'], duelMods: { tail_swipe: { armor: true, dodge: 'jump' } }, attacks: ['fire_sweep', 'tail_swipe', 'sown_teeth'], airborne: false }],
    circe: [
      { duel: ['wand_strike', 'swine_ripple'], attacks: ['wand_bolts', 'kykeon_spill'] },
      { duel: ['lion_pounce', 'low_swipe', 'paw_swipe'], duelMods: { lion_pounce: POUNCE }, attacks: ['wand_bolts', 'lion_pounce', 'kykeon_spill'] }],
    penthesilea: [
      { duel: ['labrys_chop', 'axe_sweep'], attacks: ['whirling_labrys', 'pelta_throw'] },
      { duel: ['labrys_chop', 'axe_sweep', 'rear_kick'], duelMods: { labrys_chop: { hits: 5, damage: 11 } }, attacks: ['whirling_labrys', 'pelta_throw', 'warhorse_charge'] }],
    ariadne: [
      { duel: ['thread_whip', 'thread_trip'], attacks: ['thread_snare', 'star_shards'] },
      { duel: ['bull_rush', 'hoof_quake', 'horn_hook'], attacks: ['horn_charge', 'thread_snare', 'star_shards'] }],
    pandora: [
      { duel: ['jar_swing', 'ills_burst'], duelMods: { ills_burst: { wisps: null, damage: 12 } }, attacks: ['jar_wisps', 'woe_swarm'] },
      { duel: ['lid_slam', 'ills_burst', 'scuttle_stomp'], duelMods: { lid_slam: { hits: 3, followTele: 0.65, damage: 15 }, ills_burst: { wisps: null }, scuttle_stomp: { gap: 80, dodge: 'any' } }, attacks: ['jar_wisps', 'woe_swarm', 'scuttle_stomp'] }],
    orpheus: [
      { duel: ['string_slash', 'low_chord'], attacks: ['note_ring', 'skipping_note'] },
      { duel: ['triple_bite', 'head_slam', 'note_ring'], duelMods: { triple_bite: { recover: 0.9, clash: true, dodge: 'side' }, note_ring: { dodge: 'any' } }, attacks: ['note_ring', 'triple_bite', 'skipping_note'] }],
  };

  /* BOSSES2 PA: the duel scenes (js/core.js, the "cut" engine). Times in s. from / to: how far ahead of the runner the boss runs when
   * he is first seen, and where he turns. half: runnerId -> 'mount' | 'enrage'; without a row, 'mount' for a boss with a mount. */
  const SCENES = {
    enabled: true, reducedSec: 1.2,
    catchup: { sec: 2.4, skipAfter: 0.3, from: 1250, to: 230, turnAt: 1.7, reducedSec: 1.0 },   // from: far enough to be a small runner up the road
    mount:   { sec: 2.6, skipAfter: 0.4, callAt: 0.4, comeAt: 0.8, saddleAt: 1.6, roarAt: 2.0 },
    enrage:  { sec: 2.2, skipAfter: 0.4, hitAt: 0.8, roarAt: 1.2, cdMult: 0.85 },
    phase2:  { sec: 2.6, skipAfter: 0.4, hitAt: 1.4 },
    phase3:  { sec: 2.6, skipAfter: 0.4, hitAt: 1.4 },
    betray:  { sec: 4.4, hitAt: 2.9, skipAfter: 0.4, handAt: 0.5, takeAt: 1.5, turnAt: 2.0, awayAt: 3.4, reducedSec: 2.0 },
    half: {},
    // the poses the finals strike in their scenes (js/art_chars.js draws them by these ids)
    poses: { phase2: { ares: 'plant_spear', hades: 'open_graves', poseidon: 'raise_tide', zeus: 'call_eagle' }, phase3: { ares: 'war_cry', hades: 'don_helm', poseidon: 'flood_road', zeus: 'call_storm' } },
    captions: {
      catchup: '{NAME} IS AHEAD', guards: '{NAME} GUARDS THE ROAD', mount: '{NAME} CALLS {MOUNT}!', enrage: '{NAME} IS FURIOUS!',
      hand: '{NAME} OFFERS A HAND', betray: '{NAME} BETRAYS YOU!',
      phase2: { ares: 'ARES CALLS HIS HOUNDS', hades: 'CERBERUS IS LOOSE', poseidon: 'THE SEA-HORSES RISE', zeus: 'THE EAGLE COMES' },
      phase3: { ares: 'ARES THROWS HIS SHIELD AWAY', hades: 'HADES VANISHES', poseidon: 'THE SEA TAKES THE ROAD: JUMP THE WAVES', zeus: 'ZEUS IS FURIOUS' },
    },
  };
  /* After the change at half health every rival is faster than on foot (measured for a player who stands still and for one who dodges):
   * press = {tele: his warnings (x, never under 0.6 s), recover: his pause after a move, gap: between two moves, damage}, cdMult: how soon
   * a move is ready again. A phase's own `press` or `cdMult` wins. */
  packIn(MOUNTS, 'mounts'); packIn(EASY_SETS, 'easy');
  for (const p of PACKS) {
    const rows = p.bosses ? p.bosses({ atk }) : [];
    if (rows.length < 5) continue;   // half a world is never live
    for (const d of rows) BOSS_DEFS.push(Object.assign(d, { world: p.world }));
  }
  const RIVAL_PRESS = { tele: 0.92, recover: 0.6, gap: 0.3, cdMult: 0.7 };
  const BOSSES = {};
  for (const d of BOSS_DEFS) {
    // BOSSES2 A4: every rival changes at half health, with a scene (he calls his mount, or he is enraged)
    if (!d.final) { const half = SCENES.half[d.runner] || (d.mountId ? 'mount' : 'enrage'); d.phases[1].scene = { kind: half, id: d.runner }; if (EASY_SETS[d.runner]) EASY_SETS[d.runner][1].scene = { kind: half, id: d.runner }; }
    if (EASY_SETS[d.runner]) d.easy = EASY_SETS[d.runner].map((p, i) => Object.assign({ until: i === 0 ? 0.5 : 0, signature: null, mods: {}, duelMods: {} }, p));
    if (!d.final) for (const L of [d.phases, d.easy || []]) L.forEach((p, i) => { if (i) { p.press = Object.assign({}, RIVAL_PRESS, p.press); if (p.cdMult == null) p.cdMult = RIVAL_PRESS.cdMult; } });
    const r = RUNNERS[d.runner];
    const m = MOUNTS[d.mountId] || null;
    const attacks = {};
    for (const a of d.attacks) {
      if (a.from === 'rider' && a.sound === 'atk_' + a.id) a.riderSound = { base: WEAPONS[a.source] ? 'fire_' + a.source : 'ability_' + d.runner, semitones: RIDER_SOUND_SHIFT, lowpass: 1500 };
      attacks[a.id] = a;
    }
    const phaseTicks = d.phases.slice(0, -1).map(p => p.until);
    BOSSES[d.runner] = Object.assign({
      id: d.runner,
      runner: d.runner,
      name: r ? r.name : d.runner,
      mountName: m ? m.name : null,
      radius: round2(0.28 * d.size),
      holdClamp: 'default',
      footScale: 1.7,          // BOSSES2 A5: how large a rival is drawn on foot (x the runner's figure)
      thrallLine: r && r.lines ? r.lines.thrall : '',
      freedLine: r && r.lines ? r.lines.freed : '',
      phaseTicks,
      mountVoice: m ? m.voice : null,
      stars: null,
      mass: 1,
      final: false,
    }, d, { attacks });
  }
  for (const p of PACKS) for (const id in BOSSES) if (BOSSES[id].world === p.world) {
    const r = RUNNERS[id], q = (p.talk && p.talk[id]) || null;
    r.canBeBoss = true; r.boss = id; r.mountId = BOSSES[id].mountId || null;
    if (q) { r.lines.thrall = BOSSES[id].thrallLine = q[0]; r.lines.freed = BOSSES[id].freedLine = q[1]; }
  }
  // the rivals a run draws from, and the bosses that only ever hold the last stage of a world (never in the bag)
  const BOSS_ORDER = BOSS_DEFS.filter(d => !d.final).map(d => d.runner);
  const FINAL_BOSSES = BOSS_DEFS.filter(d => d.final).map(d => d.runner);

  /*
   * PLAYTEST3 C2.1, WORLDS B: the worlds, one row each, easiest first. Only `ships: true` rows can be started. stages: the rivals plus
   * the final boss. biomes: by stage (stageBiome). final: the last stage's boss, finalGate: art's gate behind him, gateBanner: shown
   * 150 m before him. teaser: shown on the previous world's "World cleared" screen.
   * diff: hp, dmg: every boss of the world (core.spawnBoss); budget: the road's spawn budget (core.budgetMult); foeHp, foeDmg, foeSpeed:
   * road enemies (enemyAt) and hazards (difficulty); pay: enemy coins, xp: enemy experience (enemyAt; BOSSES2 B7.9). Each is applied once, there and nowhere else. The first
   * row is all 1. Tuned with test/polish_balance_sim.js against WORLDS B.6.
   * roster: {enemyId: {from (m of this run), weight, perKm, limit}} as ENEMIES[..].spawn, null = SPAWN.table. events: the road events
   * that may happen, null = all. surge: the surge caption. clear: coins every time, threads only the first time (worldClearThreads).
   * portal: the way OUT of this world, in the colours of the next. story: the UI_TEXT.worlds.panels key shown once before the first run.
   */
  const foeRow = (from, weight, perKm, limit) => ({ from, weight, perKm, limit });
  const WORLDS = [
    { id: 'mortal_road', n: 1, name: 'The Mortal Road', ships: true, stages: 5, biomes: ['argos', 'thessaly', 'obsidian', 'groves', 'etna'],
      pool: 'BOSS_BAG', final: 'ares', finalGate: 'war_camp', gateBanner: 'THE WAR CAMP',
      diff: { hp: 1, dmg: 1, budget: 1, foeHp: 1, foeDmg: 1, foeSpeed: 1, pay: 1, xp: 1 },
      roster: null, events: null, surge: 'THE DEAD SURGE', clear: { coins: 300, threads: 100 },
      portal: { color: '#5CF2D6', color2: '#7B3FF2' }, teaser: null, story: null,
      text: { loss: 'He holds the Mortal Road. The Underworld stays shut.', lossOpen: 'He holds the Mortal Road.', clear: 'The Mortal Road is yours.', clearTitle: 'WORLD CLEARED',
        defeatCaption: '{NAME} HOLDS THE ROAD', enter: 'ENTER THE MORTAL ROAD', blurb: 'Sun, sand and Ares.' } },
    { id: 'underworld', n: 2, name: 'The Underworld', ships: true, stages: 5, biomes: ['broken_gates', 'asphodel', 'styx', 'phlegethon', 'house_of_hades'],
      pool: 'BOSS_BAG', final: 'hades', finalGate: 'hades_gate', gateBanner: 'THE HOUSE OF HADES',
      diff: { hp: 1.18, dmg: 1.55, budget: 1.12, foeHp: 1.70, foeDmg: 1.70, foeSpeed: 1.03, pay: 1.22, xp: 1.18 },
      roster: { shade_hoplite: foeRow(0, 10, -0.3, 5), vrykolakas: foeRow(0, 5, 0, 5), fury: foeRow(150, 6, 0.1, 7), hellhound: foeRow(700, 3, 0.15, 4.5),
        empousa: foeRow(1200, 2.5, 0.2, 4), monokeros: foeRow(1500, 1.5, 0.1, 2.5), gorgon: foeRow(1800, 2, 0.15, 3.5), cyclops: foeRow(4500, 1, 0.1, 1.6),
        bone_chariot: foeRow(6500, 0.5, 0.05, 0.8), ker_reaper: foeRow(8000, 0.4, 0.05, 0.7) },
      events: ['grave_ambush', 'bridge', 'oracle_shrine', 'hermes_cart', 'tomb_hoard', 'cursed_amphora', 'dust_storm'],
      surge: 'THE DEAD SURGE', clear: { coins: 450, threads: 150 },
      portal: { color: '#2FB4EE', color2: '#5CF2D6' }, teaser: 'The Underworld awaits', story: 'world_underworld',
      text: { loss: 'He holds the Underworld. The Ocean stays shut.', lossOpen: 'He holds the Underworld.', clear: 'The Underworld is yours.', clearTitle: 'WORLD CLEARED',
        defeatCaption: '{NAME} KEEPS THE DEAD', enter: 'ENTER THE UNDERWORLD', blurb: 'The dead run faster here.' } },
    { id: 'ocean', n: 3, name: 'The Ocean', ships: true, stages: 5, biomes: ['foam_shore', 'drowned_city', 'coral_deep', 'black_trench', 'sea_throne'],
      pool: 'BOSS_BAG', final: 'poseidon', finalGate: 'sea_gate', gateBanner: 'THE SEA THRONE',
      diff: { hp: 1.28, dmg: 1.95, budget: 1.16, foeHp: 1.72, foeDmg: 1.72, foeSpeed: 1.06, pay: 1.45, xp: 1.30 },
      roster: { crab_guard: foeRow(0, 10, -0.3, 5), harpy: foeRow(100, 2.8, 0.1, 6), triton: foeRow(600, 3, 0.25, 5), hippocamp: foeRow(900, 2, 0.2, 3.5),
        stymphalian: foeRow(1600, 4.5, 0.1, 6), gorgon: foeRow(2200, 2, 0.15, 3.5), khalkeos: foeRow(5000, 1, 0.1, 1.6), hydra_spawn: foeRow(6500, 0.6, 0.05, 0.9),
        cyclops: foeRow(7000, 0.8, 0.05, 1.2) },
      events: ['roadblock', 'sirens_rock', 'oasis', 'hermes_cart', 'tomb_hoard', 'golden_ram'],
      surge: 'THE TIDE RISES', surgeBreak: 'THE TIDE BREAKS!', clear: { coins: 650, threads: 200 },
      portal: { color: '#FFC83D', color2: '#FFFFFF' }, teaser: 'The Ocean awaits', story: 'world_ocean',
      text: { loss: 'He holds the Ocean. Olympus stays shut.', lossOpen: 'He holds the Ocean.', clear: 'The Ocean is yours.', clearTitle: 'WORLD CLEARED',
        defeatCaption: '{NAME} HOLDS THE SEA', enter: 'ENTER THE OCEAN', blurb: 'A dry road between two walls of water.' } },
    { id: 'olympus', n: 4, name: 'Olympus', ships: true, stages: 5, biomes: ['cloud_stairs', 'muse_meadow', 'eagle_crags', 'storm_terrace', 'thunder_throne'],
      pool: 'BOSS_BAG', final: 'zeus', finalGate: 'thunder_gate', gateBanner: 'THE HALL OF THUNDER',
      diff: { hp: 1.40, dmg: 2.35, budget: 1.22, foeHp: 1.80, foeDmg: 1.76, foeSpeed: 1.09, pay: 1.60, xp: 1.15 },
      roster: { cloud_guard: foeRow(0, 10, -0.2, 6), storm_eagle: foeRow(100, 2.3, 0.15, 6), pegasos: foeRow(500, 2.5, 0.2, 4), gold_hound: foeRow(700, 3, 0.2, 5),
        centaur: foeRow(1000, 3, 0.2, 4.5), monokeros: foeRow(1500, 2, 0.15, 3), gorgon: foeRow(2000, 1.5, 0.1, 2.5), khalkeos: foeRow(4000, 1.2, 0.1, 1.8),
        bone_chariot: foeRow(5500, 0.6, 0.05, 0.9), hydra_spawn: foeRow(7000, 0.5, 0.05, 0.8) },
      events: ['roadblock', 'oracle_shrine', 'oasis', 'hermes_cart', 'golden_ram', 'cursed_amphora', 'unicorn_stampede'],
      surge: 'THE SKY FALLS', surgeBreak: 'THE SKY HOLDS!', clear: { coins: 1000, threads: 300 },
      portal: { color: '#FFF3B0', color2: '#FFC83D' }, teaser: 'Olympus awaits', story: 'world_olympus',
      text: { loss: 'He holds Olympus.', clear: 'The gods kneel. The road is run.', clearTitle: 'THE ROAD IS RUN',
        defeatCaption: '{NAME} HOLDS OLYMPUS', enter: 'ENTER OLYMPUS', blurb: 'The last climb. Zeus waits.' } },
  ];
  /* WORLDS D.3: a run that starts out of a portal (RunConfig.arrive), in s: the screen clears of the last world's portal colour over
   * flash, the portal stands behind the runner over portal, control returns at freeAt, nothing spawns before noSpawn. */
  const ARRIVAL = { sec: 1.6, flash: 0.5, portal: [0, 1.3], freeAt: 0.7, noSpawn: 2.5 };

  /* PLAYTEST3 C1.5: how each boss finishes the runner. dur s in all, the blow lands at hitAt, a tap after skipAfter jumps to the end.
   * Core stages the boss (windup, active 0.15 s, idle); art draws drawBossKill and killVictim by `id`. Read through bossKill(id).
   * BOSSES2 A7: a rival's is the betrayal (SCENES.betray: the hand held out, pulled away, then his own weapon at hitAt). */
  const BOSS_KILLS = {
    deianira:    { id: 'kill_robe',   dur: 4.4, hitAt: 2.9,  trauma: 0.35 },
    atalanta:    { id: 'kill_boar',   dur: 4.4, hitAt: 2.9,  trauma: 0.55 },
    medea:       { id: 'kill_drakon', dur: 4.4, hitAt: 2.9,  trauma: 0.50 },
    circe:       { id: 'kill_swine',  dur: 4.4, hitAt: 2.9,  trauma: 0.30 },
    penthesilea: { id: 'kill_labrys', dur: 4.4, hitAt: 2.9, trauma: 0.60 },
    ariadne:     { id: 'kill_thread', dur: 4.4, hitAt: 2.9,  trauma: 0.50 },
    pandora:     { id: 'kill_jar',    dur: 4.4, hitAt: 2.9,  trauma: 0.45 },
    orpheus:     { id: 'kill_lyre',   dur: 4.4, hitAt: 2.9,  trauma: 0.35 },
    ares:        { id: 'defeat_ares', dur: 3.6, hitAt: 1.1,  trauma: 0.70, skipAfter: 1.0, sound: 'defeat_strike' },
    hades:       { id: 'defeat_hades',    dur: 3.6, hitAt: 1.1, trauma: 0.70, skipAfter: 1.0, sound: 'defeat_hades' },
    poseidon:    { id: 'defeat_poseidon', dur: 3.6, hitAt: 1.1, trauma: 0.70, skipAfter: 1.0, sound: 'defeat_poseidon' },
    zeus:        { id: 'defeat_zeus',     dur: 3.6, hitAt: 1.1, trauma: 0.70, skipAfter: 1.0, sound: 'defeat_zeus' },
  };
  packIn(BOSS_KILLS, 'kills');
  for (const id in BOSS_KILLS) BOSS_KILLS[id] = Object.assign({ skipAfter: 0.4, sound: 'kill_' + id }, BOSS_KILLS[id]);
  /* BOSSES2 PA: the weapon each of the 20 characters finishes the runner with (A7): {weapon, move (art's kill id), sound}. The rivals'
   * and the final bosses' are played in a run (BOSS_KILLS); the other eight only through __GAME_DEBUG.forceScene('betray', id). */
  const BETRAYALS = {
    deianira:    { weapon: 'robe_of_nessus',   move: 'kill_robe' },
    atalanta:    { weapon: 'calydonian_bow',   move: 'kill_boar' },
    medea:       { weapon: 'cauldron_splash',  move: 'kill_drakon' },
    circe:       { weapon: 'swine_wand',       move: 'kill_swine' },
    penthesilea: { weapon: 'labrys_whirl',     move: 'kill_labrys' },
    ariadne:     { weapon: 'red_thread',       move: 'kill_thread' },
    pandora:     { weapon: 'jar_of_ills',      move: 'kill_jar' },
    orpheus:     { weapon: 'lyre_pulse',       move: 'kill_lyre' },
    ares:        { weapon: 'ares_sword',       move: 'defeat_ares' },
    hades:       { weapon: 'bident_strike',    move: 'defeat_hades' },
    poseidon:    { weapon: 'trident_throw',    move: 'defeat_poseidon' },
    zeus:        { weapon: 'thunderbolt_cast', move: 'defeat_zeus' },
    alkaios:     { weapon: 'nemean_club',      move: 'kill_club' },
    athena:      { weapon: 'owl_spear',        move: 'kill_owl_spear' },
    apollo:      { weapon: 'sun_arrows',       move: 'kill_sun_arrow' },
    achilles:    { weapon: 'pelian_spear',     move: 'kill_ash_spear' },
    hermes:      { weapon: 'caduceus_bolt',    move: 'kill_caduceus' },
    artemis:     { weapon: 'silver_arrows',    move: 'kill_moon_arrow' },
    perseus:     { weapon: 'harpe_slash',      move: 'kill_harpe' },
    medusa:      { weapon: 'stone_gaze',       move: 'kill_gaze' },
  };
  packIn(BETRAYALS, 'betrayals');
  // where the blow stands: back = his step away from the runner before it (26 by default), past = he ends up that far beside the runner
  const BETRAYAL_STEPS = { atalanta: { back: 78 }, artemis: { back: 84 }, apollo: { back: 74 }, hermes: { back: -6 }, circe: { back: 2 },
    achilles: { past: -54 }, penthesilea: { past: 34 }, ares: { past: 34 }, perseus: { past: 34 } };
  packIn(BETRAYAL_STEPS, 'betrayalSteps');
  for (const id in BETRAYAL_STEPS) Object.assign(BETRAYALS[id], BETRAYAL_STEPS[id]);
  /* BOSSES2 A8: what a final boss looks like in each of his three phases: alone, then with his companions. shield / helm: only for the
   * one who has it (on or off); mounted: he stands on his team; fury: the last phase's glow. */
  const FINAL_FORMS = {
    ares:     [{ shield: true }, { mates: true, shield: true }, { mates: true, shield: false, fury: true }],
    hades:    [{ helm: false }, { mates: true, helm: false }, { mates: true, helm: true }],
    poseidon: [{}, { mates: true, mounted: true }, { mates: true, mounted: true }],
    zeus:     [{}, { mates: true }, { mates: true, fury: true }],
  };
  for (const id in BETRAYALS) BETRAYALS[id].sound = BOSS_KILLS[id] ? BOSS_KILLS[id].sound : 'fire_' + BETRAYALS[id].weapon;

  /* PLAYTEST3 C1.4: a world's final boss wins: sec long, skippable after skipAfter, then the run ends ('final_loss'). The remaining
   * hearts break from heartsAt on, one every heartsEvery; the portal dies over portal; he turns to the camera at turnAt. */
  const FINAL_DEFEAT = { sec: 3.6, skipAfter: 1.0, raiseAt: 0.5, hitAt: 1.1, slowMult: 0.25, slowSec: 0.5, drain: 0.45, hitstopSec: 0.12, trauma: 0.7,
    heartsAt: 1.3, heartsEvery: 0.35, portal: [1.6, 2.6], turnAt: 2.6, aside: 85, caption: '{NAME} HOLDS THE ROAD' };
  /* PLAYTEST3 C3.7: a world's final boss falls: s from the final blow. A skip (after skipAfter) goes to skipTo. */
  const VICTORY = { sec: 5.2, skipAfter: 1.0, skipTo: 4.7, kneelAt: 1.0, doorsAt: 1.9, sprintAt: 2.6, enterAt: 4.3, flashAt: 4.7, aside: 170, skeins: 2 };
  const MOUNT_MOVING = ['nessus_trample', 'boar_rush', 'thrall_dash', 'strafing_run', 'wing_gust', 'take_off', 'crash_landing',
    'tail_swipe', 'lion_pounce', 'warhorse_charge', 'horn_charge', 'double_charge', 'scuttle_stomp', 'triple_bite'];

  packIn(MOUNT_MOVING, 'mountMoving');
  // temple: boss HP × min(templeCap, 1 + templePerLevel × (sum of the templeRows' Temple levels)), so a run-10 Temple
  // (Whetstone 7 + Bronze Heart 7) meets bosses at × 1.6 and late-leg fights do not melt (DESIGN §7.1, §11.7)
  const BOSS_HP = { base: 1620, perLeg: 250,   // PLAYTEST2 §4.2: 1540 -> 1620 (boss 1's median was 19.8 s against a floor of 20)
    posMult: [1.05, 1.10, 1.05, 1.00, 1.00, 1.00],         // PLAYTEST2 I12.4: by position in the run, whichever boss it is; bossPosMult(n)
    cap: 2400, perStar: 0.10, templeRows: ['whetstone', 'bronze_heart', 'laurels_of_olympus'], templePerLevel: 0.06, templeKnee: 10, templePerLevelPastKnee: 0.045, templeCap: 2.6 };

  // Balance pass (DESIGN §7.1 "Fair fights", §18): boss damage = attack damage × Dm(D) × damageByLeg[leg] ×
  // damageByBoss[id] (leg 1 × 1.5 makes up for the flatter Dm; later legs ramp 0.7 → 0.95, tuned by test/polish_balance_sim.js
  // to win rates of about 90/70/55/45% for bosses 1-4), and a boss heals arrivalHeal of the HP the road took.
  const BOSS_FAIR = {
    damageByLeg: [1.5, 0.7, 0.8, 0.9, 0.95],
    damageByBoss: { medea: 0.75, penthesilea: 0.75, pandora: 0.75, ariadne: 1.05, atalanta: 1.15, orpheus: 1.25, hades: 0.74, poseidon: 0.50, zeus: 0.41 },
    arrivalHealByLeg: [0.5],
  };

  packIn(BOSS_FAIR.damageByBoss, 'fair');
  const BOSS_RULES = {
    warnBefore: 150,
    warnBanner: 'RIVAL AHEAD: {NAME}',
    entranceSec: 2,
    finalIntroSec: 2.3,      // PLAYTEST3 C3.5: the final boss's longer stare-down (STAREDOWN.finalTotalMs 2200)
    introSec: 1.5,           // DUEL §2.1: the stare-down (was 1.8; no first-intro extension any more)
    holdOffset: 290,
    holdMinFrac: 0.55,       // hold x ≥ 0.55w + 0.3 × size × k + 20
    holdSizeFrac: 0.3,
    holdMargin: 20,
    holdRightFrac: 0.66, holdRightMargin: 8, // hold x ≤ w − 0.66 × size × k − 8, so the whole mount stays in view (the Drakon: ≤ w − 125k − 8)
    followSpeed: 60,
    driftSpeed: 60,
    wheelSec: 0.2,
    narrowWidth: 700, narrowScale: 0.8,
    radiusFrac: 0.28,
    mass: 1,
    slowStrength: 0.5,       // slows work at half strength on bosses; no stun or charm
    firstAttackDelay: 1.5, attackStagger: 1.0,
    enrageAt: 75, enrageCdMult: 0.67,
    phaseHitstop: 0.12, phaseShake: 0.5, phaseFlash: true,
    shotsToCoinsMax: 10,
    minTelegraphSec: 0.6, telegraphDamageThreshold: 15,
    defeatHitstop: 0.12, fountainSec: 0.8, fleeSpeed: 400, crumbleSec: 0.6,
    urnLevelUps: 1,
    timeoutLoss: false,
    phaseListsComplete: true,
    mountMoving: MOUNT_MOVING,
    firstIntroHint: 'Beat a rival and they join you. Lose, and you run on as them.',
    bossBarColor: '#5CF2D6', bossBarBack: '#12302C',
  };

  /*
   * PLAYTEST2 §4: each boss of a run is harder than the last. The main lever is DUEL.damageByLeg with a hit cap that rises by leg
   * (under a flat 35% cap no damage number could be felt); boss HP grows through bossHp(). On top, core keeps two floors against the
   * last boss FOUGHT this run, won or lost (R.lastBoss = {hp, dmg}): hp >= last.hp × minHpStep, damage >= last.dmg × minDmgStep.
   * PLAYTEST3 C1.7: with three hearts the caps rise again; the last entry (the final boss's) stays at 0.50, so nothing kills from
   * above half health.
   * roundTo: the percentages on the tag are rounded to 5; maxPips: skull pips = min(n, 5).
   * Tuned only by the owner of test/polish_balance_sim.js (PLAYTEST2 §4.4): damageByLeg, then hitCapByLeg, then BOSS_HP.base.
   */
  const BOSS_ESCALATION = { hitCapByLeg: [0.35, 0.44, 0.48, 0.49, 0.50], minHpStep: 1.15, minDmgStep: 1.10, roundTo: 5, maxPips: 5 };

  const STARS = {
    firstLeg: 6, legsPerStar: 5, hpPerStar: 0.10,
    star1: { volleyAdd: 1, homingAdd: 1, zoneScale: 1.2 },
    star2: { signatureToPhase1: true },
    star3: { ratePerStar: 0.10, rateCap: 0.40 },
  };

  /* PLAYTEST2 item 12: every run draws its own boss order (bossSequence, through worldPlan). firstRunOpener opens only the first run on a fresh save. */
  const BOSS_BAG = {
    pool: BOSS_ORDER.filter(id => !BOSSES[id].world),
    firstRunOpener: FIRST_BOSS_RUNNER,
    never: ['alkaios'].concat(GACHA_RUNNERS.filter(id => !BOSSES[id] || BOSSES[id].final)),            // GODS §1.1: gacha-only runners are never bosses (belt and braces)
    rngSalt: 0xB055,
  };

  /*
   * PLAYTEST2 I12.4: a boss's difficulty by its POSITION n in the run (1 = first), the same for every boss. bossTier(n) = the last
   * row with from <= n. teleMult: warnings (never under TELEGRAPH.minSec, follow-ups never under DUEL.followTeleMin); recoverMult:
   * the pause after an attack; hitsAdd: only for attacks with 2 or more hits, at least 1 left; set: 'easy' | 'full' (bossPhases).
   */
  const BOSS_TIERS = [
    { from: 1, teleMult: 1.15, recoverMult: 1.20, hitsAdd: -1, set: 'easy' },
    { from: 2, teleMult: 1.00, recoverMult: 1.00, hitsAdd: 0,  set: 'full' },
    { from: 4, teleMult: 0.95, recoverMult: 0.90, hitsAdd: 0,  set: 'full' },
    { from: 6, teleMult: 0.90, recoverMult: 0.85, hitsAdd: 1,  set: 'full' },
  ];

  const FIRST_RUN = { leg1Length: 1000, deianiraHpMult: 0.75, minHp: 1, mercyUntilFirstTurning: true };

  /* ------------------------------------------------------------------ */
  /* DUEL.md: duel mode (§3), the stare-down (§2) and the Loom (§4)      */
  /* ------------------------------------------------------------------ */
  /*
   * DUEL §3.13: every duel tuning knob. With enabled = false the game plays exactly as before the duel update.
   * D4 writes test/duel_tuning.json as a FULL copy of this object (tuned), and step D1b replaces this block with it, so
   * data.js's DUEL deep-equals the JSON. Keys below the §3.13 start values are the spec's other fixed duel numbers.
   */
  const DUEL = {
    enabled: true, range: 150, minGap: 70, followSpeed: 220, laneLag: 0.4, laneSpeed: 180,
    // fixer: between moves the boss stands this far (world u) beside the runner's lagged lane, toward the road centre,
    // so it is not hidden behind the on-foot runner (landscape draws it small); moves still aim at the runner
    laneOffset: { portrait: 30, landscape: 75 }, entranceSec: 0.8, airRange: 260,
    rangedOnlyBeyond: 230, followTeleMin: 0.6, knockLockSec: 0.25, openingDmgMult: 1.2, maxBossKRatio: 1.3,
    // D1b (DESIGN §18 "Duel tuning"): bossHpMult, gachaHp, damageByLeg, poise.base/byLeg are the
    // measured values of test/duel_tuning.json (start values 1.30, {0.6, 1.30}, [1.2, 0.75, 0.85, 0.95, 1.0], 100 / [1.0 .. 1.4])
    bossHpMult: 1.5,                                    // × the boss's max HP while DUEL.enabled (break states and combos deal more)
    gachaHp: { fold: 1.0, cap: 1.55 },                  // PLAYTEST2 §4.4: cap 1.4 -> 1.55. §4.6: boss HP × min(cap, 1 + fold × (gachaPower − 1)); gachaHpMult()
    // PLAYTEST2 §4.2: strictly rising, and read through duelDamageMult(leg, bossId) (replaces BOSS_FAIR.damageByLeg for duel moves
    // and all boss damage in a duel); legs past the table: last × damagePerLegAfter^(leg − 6). The cap per hit is bossHitCap(leg).
    damageByLeg: [2.2, 2.6, 3.0, 3.4, 3.8, 4.6], damagePerLegAfter: 1.15,
    poise: { base: 160, byLeg: [1.0, 1.1, 1.1, 1.0, 1.0], regen: 10, regenDelay: 2.0, breakGrowth: 1.15, breakGrowthCap: 1.6, airMult: 0.8 },
    break: { sec: 3.0, firstSec: 3.5, dmgMult: 1.35, restartDelay: 1.2 },   // restartDelay: the boss's attack timers restart after a break
    clash: { window: 0.25, earlyBuffer: 0.08, range: 230, bossRecover: 0.7, poise: 25,
             knockRunner: 90, knockBoss: 40, guardSec: 0.2, comboDelay: 0.12 },   // §3.5: knockbacks (u), runner guard pose, step 1 starts 0.12 s after
    dash: { dist: 150, dur: 0.20, iframes: 0.25, cd: 0.70 },
    combo: { chainSec: 0.55, finalRecover: 0.45, strikeDpsMult: 1.25, finalKnockBoss: 30,
             finalKnockSec: 0.12,                       // §3.10: the 30 u knockback eases over 0.12 s
             outOfReachLunge: 80, lungeSec: 0.1,        // §3.6: an out-of-reach strike lunges up to 80 u over 0.1 s first
             maxTargets: 3,                             // plus up to 3 other targets within reach and arc
             cdClamp: [0.7, 1.2],                       // gap × cooldownMult(runner stats) clamped to this
             wDpsMinCd: 0.25, wDpsDefaultCd: 0.5,       // wDps = damage × max(1, count) / max(0.25, cooldown || tick || 0.5)
             leap: { reach: 260, dmgMult: 0.6, poiseMult: 0.5, alt: 60 } },   // §3.6: strikes at an airborne target
    poiseHits: {                                        // §3.4: poise damage per hit (only while R.duel.on, target = the boss)
      special: { first: 25, later: 2, laterCap: 10 },   // first hit of a press 25; later hits of the same press 2 each, at most 10 more
      ultimate: { first: 45, later: 3, laterCap: 15 },
      other: { each: 0.4, perSec: 4 },                  // passives, Shades, allies, DoTs: 0.4 each, at most 4 per second
      openingMult: 1.5,                                 // during b.opening
      armorMult: 0,                                     // during the active frames of a move with armor: true
    },
    perfect: { poise: 12 },                             // §3.5: perfect dodge (juice: JUICE perfectDodge row)
    interrupt: { poise: 15, recover: 0.8, opening: 0.8 },
    knockAnimSec: 0.35,                                 // §3.5: the runner's knock anim after a boss strike with knock
    hitPose: { sec: 0.16 },                             // §3.10: boss duelPose 'hit' on combo step 3 and finisher hits
    finisherCamEase: [1.0, 1.8],                        // §3.7: the camera blend eases back over Turning time 1.0-1.8 s
    entrance: { landAt: 0.6, trauma: 0.30, zoom: [1.10, 0.8] },   // §3.1: the landing at enterT 0.6: boss_intro_slam, slam fx
    bossIdle: { sway: 20, swayHz: 0.7, feintEvery: [4, 6], feintSec: 0.3 },   // §3.8: lateral sway ±20 u; a feint every 4-6 s
    firstAttackDelay: 1.2,                              // §3.4: the boss's timers at the fight start and after a break
    boxX0: 0.08,                                        // §3.2: the runner's box in a duel: x0 0.08·w (x1 unchanged, CHARIOT.boxX1)
    auto: { reactSec: 0.12, missRate: 0.10, clashRate: 0.30,
            jumpWindow: [0.08, 0.20] },                 // PLAYTEST2 I13.6: jumps a low attack when its impact is this far away, s
    bot:  { reactSec: 0.18, missRate: 0.25, clashRate: 0.25, clashReactSec: 0.15, clashJitter: 0.05,
            jumpErr: 0.05, jumpWrongDodge: 0.15 },      // I13.6: timing spread, s; share of its misses that side-dash instead
    footsteps: true,
    footstep: { minSpeed: 150, runnerPitch: 1.0, bossPitch: 0.6, bossVol: 0.18, bossGap: 0.25, frames: [1, 5] },
    // §3.11: first-duel tips (once per save, save.seenDuelTip) and the canvas banners (centred at 0.36·H)
    tips: { dash: 'Swipe to DASH out of the red!', dashKeys: 'Shift to DASH out of the red!', clash: 'Tap ATTACK on the GOLD RING to CLASH!',
            jump: 'Swipe up to JUMP the blue wave!', jumpKeys: 'Press I to JUMP the blue wave!', y: 0.30, sec: 1.6 },
    banners: { y: 0.36, break: { text: 'BREAK!', sec: 0.8, color: '#FFC83D' }, clash: { text: 'CLASH!', sec: 0.7, color: '#FFC83D' },
               perfect: { text: 'PERFECT!', sec: 0.6, color: '#2EA8FF' }, interrupt: { text: 'INTERRUPTED!', sec: 0.7, color: '#FFFFFF' } },
    poiseBar: { h: 6, color: '#FFC83D', back: '#2A1A10', breakFlash: '#FFFFFF' },
  };

  /*
   * DUEL §2: the stare-down cut-in (ui.js plays it on #cutin inside #scr-boss_intro). Times are ms of REAL time from boss_intro.
   * Geometry is CSS px of the #cutin canvas (W × H = the window). GODS §5 (full bleed, fill: true): the two panels fill the screen,
   * half = round(H/2 − gap/2), ph = half + bleed (each panel runs off its screen edge by bleed), top panel y −bleed .. half,
   * bottom panel y round(H/2 + gap/2) .. H + bleed; panels W + 2·bleed wide; only the seam edges are outlined.
   * Faces (G.ART.drawFaceCloseup) at dpr ≤ faceDpr, face scale max(ph, 0.40·W).
   */
  const STAREDOWN = {
    totalMs: 1400, skipToMs: 1080,
    // PLAYTEST3 C3.5: the final boss (boss_intro.final): longer, crimson, with the warning tags; line: the first time ever (tips.final)
    finalTotalMs: 2200, finalSkipAfterMs: 800,
    final: { panel: '#6E1420', embers: '#FF5A2E', tag: 'FINAL BOSS', tagColor: '#FF5A2E', tag2: 'ONE CHANCE', tag2Color: '#FFC83D', atMs: 600,
             line: 'If he beats you, the run ends.' },
    dim: { color: '#1A1020', alpha: 0.45, inMs: 120, outEndMs: 1400 },
    top: { from: 'right', inMs: [0, 240], look: 'down', thrall: true, embers: '#5CF2D6' },
    bottom: { from: 'left', inMs: [200, 440], look: 'up', thrall: false, embers: '#FF9A3D' },
    ease: { name: 'easeOutBack', overshoot: 1.6, exit: 'easeInCubic' },
    slamMs: [240, 440], slamPitch: [1.0, 0.9], slamShakePx: 8, slamShakeMs: 120, slamSparks: 6,
    holdMs: [440, 1080], pushIn: [1.00, 1.06], embersPerPanel: 24, emberPx: [2, 4],
    glint: { atMs: 520, ms: 160 },
    tags: { atMs: 600, popMs: 120, pop: [0, 1.15, 1], sizes: [22, 26], stroke: 5, thrallTag: 'RIVAL', thrallColor: '#5CF2D6' },
    exitMs: [1080, 1320], speedLines: 10,
    sounds: { sting: 'stare_sting', slam: 'stare_slam', glint: 'stare_glint', whoosh: 'stare_whoosh' },
    reduced: { topInMs: [0, 150], bottomInMs: [200, 150], tagsAtMs: 350, outAtMs: 1000, outMs: 200, totalMs: 1200 },
    geometry: { fill: true, bleed: 16, slantFrac: 0.02, gap: 8, seamInk: 2, outline: 4, ink: '#1A1020', seam: '#FFFFFF', canvasDpr: 2, faceDpr: 1.5, faceMinWFrac: 0.40 },
    eyeLine: { down: 0.62, up: 0.40 },                 // §1.3 framing (fraction of ph from the panel's top)
    autoResumeSec: 1.5,                                // = BOSS_RULES.introSec (core's auto-resume with no UI hook)
  };

  /*
   * DUEL §4: the Loom of the Fates. In-game currency only: Fate Threads (earned by playing), Golden Fleece (duplicates),
   * Fates' Favour (every 50 weaves) and the existing drachmae bank. No real money and no purchase UI.
   * Item ids: 'r:<runnerId>', 'w:<variantId>' (a forged relic), 'c:<blessingId>' (a roadside offering), 'p:pouch', 'p:fleece'.
   */
  // DUEL §4.4: forged relics (data name: variants). mods are generic w.stats mods core's applyVariant(w) applies;
  // onHit is a status core adds in dealDamage when the source is that weapon OBJECT (w.variant set); poiseMult multiplies
  // combo/SPECIAL poise from that button; finisherExtra merges into the last combo step's extra. ULTIMATE is never changed.
  // tint.main recolours the held weapon and its projectiles; decal is a small mark drawn on them (GACHA.decals).
  const VARIANT_DEFS = [
    { id: 'dodona_club', name: "Club of Dodona's Oak", runner: 'alkaios', button: 'attack', rarity: 'legendary',
      mods: { damageMult: 1.15 }, poiseMult: 1.3, finisherExtra: { shockR: 130, shockDmg: 0.6 }, tint: { main: '#8B5A2B', glow: '#FFD27A' }, decal: 'oak_leaf' },
    { id: 'marathon_javelin', name: 'Marathon Javelin', runner: 'alkaios', button: 'special', rarity: 'rare',
      mods: { speedMult: 1.25, damageMult: 1.08 }, tint: { main: '#C8CCD4', glow: '#FFF4D6' }, decal: 'wing' },
    { id: 'evenus_robe', name: 'Robe of the Evenus', runner: 'deianira', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.08 }, onHit: { burn: { dps: 4, sec: 2 } }, tint: { main: '#C8462E', glow: '#FFB347' }, decal: 'flame' },
    { id: 'hydra_gall', name: 'Hydra-Gall Vial', runner: 'deianira', button: 'special', rarity: 'rare',
      mods: { areaMult: 1.15 }, onHit: { poison: { dps: 3, sec: 3 } }, tint: { main: '#3E8A3A', glow: '#7CFF6B' }, decal: 'serpent_coil' },
    { id: 'artemis_bow', name: 'Bow of Artemis', runner: 'atalanta', button: 'attack', rarity: 'legendary',
      mods: { countAdd: 1, damageMult: 1.05, critAdd: 0.05 }, tint: { main: '#C9D6E8', glow: '#FFFFFF' }, decal: 'moon' },
    { id: 'meleager_spear', name: "Meleager's Spear", runner: 'atalanta', button: 'special', rarity: 'rare',
      mods: { pierceAdd: 2, damageMult: 1.10 }, tint: { main: '#A4532A', glow: '#FFD27A' }, decal: 'star' },
    { id: 'triformis_torch', name: 'Torch of Hekate Triformis', runner: 'medea', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.10, cooldownMult: 0.92 }, tint: { main: '#4B2A6E', glow: '#B36BFF' }, decal: 'flame' },
    { id: 'aeson_cauldron', name: 'Cauldron of Aeson', runner: 'medea', button: 'special', rarity: 'rare',
      mods: { areaMult: 1.20 }, tint: { main: '#B8862E', glow: '#7CFF6B' }, decal: 'serpent_coil' },
    { id: 'aiaia_wand', name: 'Laurel Wand of Aiaia', runner: 'circe', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.08 }, onHit: { slow: { mult: 0.2, sec: 1 } }, tint: { main: '#6FAE3E', glow: '#E9F7EF' }, decal: 'oak_leaf' },
    { id: 'moly_goblet', name: 'Moly Goblet', runner: 'circe', button: 'special', rarity: 'rare',   // not a shorter wait: her SPECIAL is at specialMinCd already
      mods: { areaMult: 1.20 }, tint: { main: '#F1E9D2', glow: '#FFFFFF' }, decal: 'star' },
    { id: 'themiscyra_pelta', name: 'Pelta of Themiscyra', runner: 'penthesilea', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.08 }, poiseMult: 1.3, tint: { main: '#C8102E', glow: '#FFD27A' }, decal: 'moon' },
    { id: 'ares_riders', name: 'Riders of Ares', runner: 'penthesilea', button: 'special', rarity: 'rare',
      mods: { countAdd: 1 }, tint: { main: '#8A1B1B', glow: '#FF7A2E' }, decal: 'wing' },
    { id: 'naxos_thread', name: 'Thread of Naxos', runner: 'ariadne', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.12, areaMult: 1.15 }, tint: { main: '#FFD27A', glow: '#FFFFFF' }, decal: 'star' },
    { id: 'cretan_bull', name: 'Bull of Crete', runner: 'ariadne', button: 'special', rarity: 'rare',
      mods: { damageMult: 1.12 }, tint: { main: '#E8F0F5', glow: '#5DA9E9' }, decal: 'bull_head' },
    { id: 'hope_jar', name: 'The Jar with Hope Inside', runner: 'pandora', button: 'attack', rarity: 'epic',
      mods: { countAdd: 1, damageMult: 1.05 }, tint: { main: '#FFD54A', glow: '#FFF4D6' }, decal: 'jar_spout' },
    { id: 'epimetheus_swarm', name: 'Swarm of Epimetheus', runner: 'pandora', button: 'special', rarity: 'rare',
      mods: { areaMult: 1.15, damageMult: 1.05 }, tint: { main: '#6E4A8E', glow: '#B06BFF' }, decal: 'jar_spout' },
    { id: 'apollo_lyre', name: 'Lyre of Apollo', runner: 'orpheus', button: 'attack', rarity: 'legendary',
      mods: { areaMult: 1.20, damageMult: 1.12 }, poiseMult: 1.2, tint: { main: '#FFD66B', glow: '#FFFFFF' }, decal: 'lyre_string' },
    { id: 'calliope_song', name: 'Song of Calliope', runner: 'orpheus', button: 'special', rarity: 'rare',
      mods: { damageMult: 1.10, cooldownMult: 0.92 }, tint: { main: '#5DA9E9', glow: '#E9F7EF' }, decal: 'lyre_string' },
    // GODS §2: one relic per gacha-only runner. onHit may also be {petrify: {sec, chance}} (regular foes only; never elites,
    // bosses or the heart runner). Names never repeat a charm name (the Offerings to Hermes, Hades, Athena, Poseidon exist).
    { id: 'cyclopes_thunderbolt', name: 'Thunderbolt of the Cyclopes', runner: 'zeus', button: 'attack', rarity: 'legendary',
      mods: { damageMult: 1.15, critAdd: 0.05 }, tint: { main: '#4FC3FF', glow: '#FFFFFF' }, decal: 'bolt' },
    { id: 'trident_of_the_deep', name: 'Trident of the Deep', runner: 'poseidon', button: 'attack', rarity: 'legendary',
      mods: { damageMult: 1.12, pierceAdd: 2 }, onHit: { slow: { mult: 0.25, sec: 1 } }, poiseMult: 1.2, tint: { main: '#2E9C8F', glow: '#BFF6EE' }, decal: 'wave' },
    { id: 'chthonic_bident', name: 'Bident of the Underworld', runner: 'hades', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.10, areaMult: 1.15 }, poiseMult: 1.1, tint: { main: '#2C2A33', glow: '#FF8A3D' }, decal: 'helm' },
    { id: 'glaukopis_spear', name: 'Spear of the Grey-Eyed', runner: 'athena', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.08, pierceAdd: 1 }, poiseMult: 1.3, tint: { main: '#C9A24A', glow: '#FFFFFF' }, decal: 'owl' },
    { id: 'enyalios_blade', name: 'Blade of Enyalios', runner: 'ares', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.10 }, poiseMult: 1.3, finisherExtra: { shockR: 70, shockDmg: 0.4 }, tint: { main: '#9E2A2A', glow: '#FFB08A' }, decal: 'bull_head' },
    { id: 'pythian_bow', name: 'Pythian Bow', runner: 'apollo', button: 'attack', rarity: 'epic',
      mods: { damageMult: 1.08, countAdd: 1 }, onHit: { burn: { dps: 4, sec: 2 } }, tint: { main: '#F2C14E', glow: '#FFF4D6' }, decal: 'star' },
    { id: 'kerykeion', name: 'Kerykeion, the Herald\u2019s Staff', runner: 'hermes', button: 'attack', rarity: 'epic',
      mods: { cooldownMult: 0.88, speedMult: 1.3 }, tint: { main: '#F08A2E', glow: '#FFF4D6' }, decal: 'wing' },
    { id: 'head_of_medusa', name: 'Head of Medusa', runner: 'perseus', button: 'special', rarity: 'epic',
      mods: { areaMult: 1.2, damageMult: 1.10 }, onHit: { petrify: { sec: 1, chance: 0.25 } }, poiseMult: 1.2, tint: { main: '#8DBF7A', glow: '#F2E25A' }, decal: 'gorgon' },
    { id: 'ortygia_quiver', name: 'Quiver of Ortygia', runner: 'artemis', button: 'attack', rarity: 'rare',
      mods: { pierceAdd: 1, critAdd: 0.05 }, tint: { main: '#C9D6E8', glow: '#FFFFFF' }, decal: 'moon' },
    { id: 'spear_of_peleus', name: 'Spear of Peleus', runner: 'achilles', button: 'attack', rarity: 'rare',
      mods: { damageMult: 1.12, critAdd: 0.05 }, poiseMult: 1.1, tint: { main: '#C79B3B', glow: '#FFF4D6' }, decal: 'star' },
    { id: 'gorgon_blood', name: 'Gorgon\u2019s Blood', runner: 'medusa', button: 'attack', rarity: 'rare',
      mods: { damageMult: 1.05 }, onHit: { poison: { dps: 3, sec: 3 } }, tint: { main: '#3E8C4A', glow: '#C9F27A' }, decal: 'serpent_coil' },
  ];
  // GODS §2: the allowed onHit kinds of a relic
  const VARIANT_ON_HIT_KINDS = ['burn', 'poison', 'slow', 'petrify'];
  const VARIANT_MOD_KEYS = ['damageMult', 'cooldownMult', 'speedMult', 'areaMult', 'countAdd', 'pierceAdd', 'critAdd'];
  const VARIANTS = {};
  for (const v of VARIANT_DEFS) {
    const mods = {};
    for (const k of VARIANT_MOD_KEYS) mods[k] = /Add$/.test(k) ? 0 : 1;
    Object.assign(mods, v.mods);
    VARIANTS[v.id] = Object.assign({ onHit: null, poiseMult: 1, finisherExtra: null }, v, {
      mods, item: 'w:' + v.id, weapon: RUNNERS[v.runner].buttons[v.button], kind: 'variant',
    });
  }
  const VARIANT_ORDER = VARIANT_DEFS.map(v => v.id);
  // Roadside offerings (charms): one per blessing. Used up when a run starts; the first level-up of that run shows the god's card.
  const CHARMS = {};
  for (const bid of BLESSING_ORDER) {
    const b = BLESSINGS[bid];
    CHARMS[bid] = { id: bid, item: 'c:' + bid, kind: 'charm', blessing: bid, god: b.god, color: b.color,
      name: 'Offering to ' + b.god, desc: 'Leave it at a roadside shrine: the first level-up of your next run shows ' + b.name + '.' };
  }
  const GACHA = {
    title: 'The Loom of the Fates',
    currency: {
      threads: { id: 'threads', name: 'Fate Threads', short: 'threads', icon: 'thread' },
      fleece: { id: 'fleece', name: 'Golden Fleece', short: 'Fleece', icon: 'fleece' },
      favour: { id: 'favour', name: "Fates' Favour", short: 'Favour', icon: 'favour' },
      drachmae: { id: 'drachmae', name: 'drachmae', short: 'D', icon: 'coin' },
    },
    // ECONOMY §2: a weave takes 50 Fate Threads, Weave ×5 takes 200 (at least one Rare or better); the ×10 is gone
    weaveCost: 50, fiveCost: 200, fiveSize: 5,
    // ECONOMY §3: one-off firsts at 10 threads each (no pay per boss any more: the boss skein replaces it). PLAYTEST3 C2.4: a run has
    // five stages now, so new milestones stop at 5 (old saves keep 6 to 10 in gacha.firsts.legs); worldClear: the first clear of each
    // world, once, guarded by gacha.firsts.worlds
    earn: { firstFree: 10, legMilestones: [2, 3, 4, 5], legMilestone: 10, welcomeCap: 150, worldClear: 100 },
    // ECONOMY §1.1: in-run thread pickups (E3 tunes enemyChance 0.004-0.016, eliteChance 0.04-0.15, perLegCap 3-8,
    // dryKills 200-400, bossValue 3-8). Thread rolls use R.fateRng = makeRng((seed ^ rngSalt) >>> 0), never R.rng().
    // magnetAfter / popAhead: a foe's thread pops popAhead u ahead of (and above) the death point and waits magnetAfter s
    // before it homes in, so it is seen on the road for a moment.
    drops: { enemyChance: 0.004, eliteChance: 0.04, perLegCap: 3, dryKills: 400, enemyValue: 1, bossValue: 5,
      magnetMin: 200, magnetMult: 2, homeAfter: 1.5, driftHomeX: 60, magnetAfter: 0.6, popAhead: 75, rngSalt: 0x5F17 },
    // ECONOMY §3: Fleece 25 -> 50 threads (one weave); the drachmae offer is removed (drachmae train heroes now)
    exchange: { fleeceCost: 25, fleeceThreads: 50, epicPick: 120, legendaryPick: 300 },
    // ECONOMY §4: save units. A copy with econ >= 1 holds its balance in gacha.fate; a legacy gacha.threads count is worth
    // legacyThreadValue each, folded once; the marker gacha.copies._unknown[mark] = 1 survives old builds.
    econ: { version: 1, legacyThreadValue: 50, mark: 'x:econ' },
    // ECONOMY §8.2: the measured mean of threads picked up per run by an average player (fixer pass: the sim's sets A and B
    // cut at 10 and 15 minutes, 17.79 and 22.98; uncapped 22-minute bot runs pick up 33.5). One weave per 2.45 runs.
    pace: { perRunThreads: 20.38 },
    favour: { every: 50, rareEpicPick: 1, legendaryPick: 2 },
    rarities: {
      order: ['common', 'rare', 'epic', 'legendary'],
      common:    { id: 'common',    label: 'Common',    chance: 0.580, color: '#FFF4D6', stars: 1 },
      rare:      { id: 'rare',      label: 'Rare',      chance: 0.320, color: '#2EA8FF', stars: 2 },
      epic:      { id: 'epic',      label: 'Epic',      chance: 0.085, color: '#B36BFF', stars: 3 },
      legendary: { id: 'legendary', label: 'Legendary', chance: 0.015, color: '#FFC83D', stars: 4 },
    },
    // sub-pools per rarity: {share of the rarity, items (equal weight within the sub-pool)}; shares sum to 1 per rarity
    pools: {
      common: [{ kind: 'mixed', share: 1, items: BLESSING_ORDER.map(b => 'c:' + b).concat(['p:pouch', 'p:fleece']) }],
      rare: [
        { kind: 'runner', share: 0.4, items: ['r:alkaios', 'r:deianira', 'r:atalanta', 'r:circe', 'r:orpheus', 'r:hermes', 'r:artemis', 'r:perseus', 'r:medusa'] },
        { kind: 'variant', share: 0.6, items: VARIANT_DEFS.filter(v => v.rarity === 'rare').map(v => 'w:' + v.id) },
      ],
      epic: [
        { kind: 'runner', share: 0.4, items: ['r:pandora', 'r:ariadne', 'r:penthesilea', 'r:hades', 'r:athena', 'r:ares', 'r:apollo', 'r:achilles'] },
        { kind: 'variant', share: 0.6, items: VARIANT_DEFS.filter(v => v.rarity === 'epic').map(v => 'w:' + v.id) },
      ],
      legendary: [
        { kind: 'runner', share: 0.5, items: ['r:medea', 'r:zeus', 'r:poseidon'] },
        { kind: 'variant', share: 0.5, items: VARIANT_DEFS.filter(v => v.rarity === 'legendary').map(v => 'w:' + v.id) },
      ],
    },
    // pity: an Epic-or-better at the latest on every `epic`-th pull (pityEpic reaches epic − 1 = 9), Legendary share epicLegShare;
    // the Legendary chance is the base until softFrom, then rises linearly to exactly 1 at `hard` (legendaryChance(n); the step
    // is derived, never stored). A Weave ×5 always holds a Rare-or-better. The free first weave does not count toward pity.
    pity: { epic: 10, epicLegShare: 0.15, softFrom: 41, hard: 50 },
    firstPull: { rarity: 'rare', kind: 'runner', items: ['r:deianira', 'r:atalanta', 'r:circe', 'r:orpheus', 'r:hermes', 'r:artemis', 'r:perseus', 'r:medusa'] },
    // duplicates (§4.3): runners → hero stars (copies − 1, cap 5), relics → refine (copies − 1, cap R4), charms → charges (cap 3);
    // a copy beyond the cap becomes Fleece (by the item's rarity; charms chargeFleece each) and the count stays at the cap
    dupes: { starCap: 5, refineCap: 4, chargeCap: 3, chargeFleece: 2, fleece: { rare: 5, epic: 15, legendary: 50 }, starHp: 0.03, starDmg: 0.03, refineDmg: 0.04 },
    pouch: 500, fleeceItem: 5,                           // ECONOMY §3: the drachmae pouch is worth about one early run
    starterBossDmgFloor: 1.4,                             // = Alkaios's bossDamageMult: leg 1 floor for every start runner (§4.6)
    titleDotThreads: 200,                                 // the title's gold dot: free weave unused, or ≥ 200 threads (a ×5 ready)
    historyMax: 30, pityEpicMax: 9, pityLegMax: 49,
    backupKey: 'myth_chase_gacha_backup',                 // §4.9: the local backup (a new key; the save keys are untouched)
    decals: ['oak_leaf', 'wing', 'serpent_coil', 'star', 'flame', 'moon', 'bull_head', 'lyre_string', 'jar_spout', 'bolt', 'wave', 'helm', 'owl', 'gorgon'],
    variants: VARIANTS, variantOrder: VARIANT_ORDER, charms: CHARMS,
    collection: { runners: RUNNER_ORDER.slice(), relics: VARIANT_ORDER.slice(), offerings: BLESSING_ORDER.slice(), total: RUNNER_ORDER.length + VARIANT_ORDER.length + BLESSING_ORDER.length,
      // GODS §6: the collection's two runner sections (road heroes, then the Olympians and heroes, legendary first)
      sections: [
        { id: 'road', title: 'Heroes of the Road', runners: RELAY_ORDER.slice() },
        { id: 'olympians', title: 'Olympians and Heroes', runners: ['zeus', 'poseidon', 'hades', 'athena', 'ares', 'apollo', 'achilles', 'hermes', 'artemis', 'perseus', 'medusa'] },
      ] },
    // §4.5 wording. Never: buy, purchase, price, cost, store, shop, pay, sale, deal, spin, gems, diamonds, premium, cash,
    // dollars, usd, eur or a money symbol (ECONOMY §7.1 regex; D2/D7/E1/E2/E5 grep every Loom string).
    text: {
      loom: 'Loom', collection: 'Collection', weave: 'Weave', weaveFive: 'Weave \u00d75', free: 'FREE', threadsN: '{n} threads',
      odds: 'Odds', offerings: 'Offerings', spendFleece: 'Spend Fleece', favour: "Call on the Fates' Favour",
      // ECONOMY §2 / §1.5 / §5: prices, sources, results lines ({w} = weaveCost, {f} = fiveCost; {foes} = 1 / enemyChance,
      // {elites} = 1 / eliteChance, rounded; {cap} = perLegCap; {boss} = bossValue)
      oddsPrices: 'A weave takes {w} Fate Threads. Weave \u00d75 takes {f} and holds at least one Rare or better.',
      oddsSources: 'About 1 in {foes} foes and 1 in {elites} tough enemies drop a thread (at most {cap} on each stretch of road between bosses, and one is certain after {dryKills} foes without one), and every boss leaves {boss}. Firsts: +{firstFree} for each rival you beat for the first time, +{legMilestone} the first time you reach each stage from 2 to 5, and many more for the first clear of a world.',
      fleeceToThreads: 'Spend {c} Fleece: +{t} Fate Threads',
      threadsPicked: '{n} picked up on the road', threadsFirsts: '+{n} for firsts',
      nextWeave: '{n} / {w} to the next weave', weavesReady: '{n} weaves ready at Summon',
      fiveSummary: 'Weave \u00d75 \u00b7 best: {rarity}',
      tapToContinue: 'Tap to continue', isNew: 'NEW!', locked: 'Weave at Summon to unlock', startWith: 'Start with', equipped: 'Equipped',
      standard: 'Standard', none: 'None', run: 'RUN!', back: 'Back', threadsEarned: '+{n} Fate Threads', collected: 'Collected {n} / {total}',
      styles: { melee: 'Melee', mid: 'Mid', ranged: 'Ranged' }, tabs: { runners: 'Heroes', relics: 'Relics', offerings: 'Offerings' },
      pity: 'Epic or better within {n} weaves \u00b7 Legendary within {m}',
      // GODS §3.1 / §6: shown once on the Loom after this update (gacha.seenPoolNews); section headings; sky gallery / oath texts
      poolNews: 'New at Summon: Zeus, Poseidon and nine more heroes, and eleven new relics. Each item\u2019s odds are on the odds page.',
      sectionRoad: 'Heroes of the Road ({n})', sectionOlympians: 'Olympians and Heroes ({n})',
      relicGroupEmpty: '{name} \u00b7 0 / {n} relics', collectedOf: '{n} / {total}',
      weaveThem: 'Weave them at Summon', lockedHead: 'Weave at Summon',
      oathHint: 'Weave a hero at Summon to swear their Oaths.',
      // PLAYTEST3 C8.2: the Offerings cards (GACHA.offers) and their buttons; {CUR} = the offer's currency (`short`) in capitals
      offeringsTitle: 'OFFERINGS', offerSpend: 'SPEND {n} {CUR}', offerNeed: 'NEED {n} {CUR}', offerNeedMore: 'NEED {n} MORE {CUR}', offerAll: 'YOU OWN THEM ALL', youHold: 'You hold',
    },
  };
  for (const p of PACKS) {
    for (const rar in p.summon || {}) for (const id of p.summon[rar]) GACHA.pools[rar].find(q => q.kind === 'runner').items.push('r:' + id);
    GACHA.collection.sections.find(s => s.id === 'olympians').runners.push(...(p.newHeroes || []));
    if (p.news) (GACHA.text.news || (GACHA.text.news = {}))[p.world] = p.news;
  }
  /* PLAYTEST3 C8.2: the Offerings cards, in order: title (what you get), line (what it takes), text. cur: a GACHA.currency id;
   * n: how many; rarities: what the pick may be (null: threads). */
  {
    const X = GACHA.exchange, F = GACHA.favour, fl = GACHA.currency.fleece.name, fv = GACHA.currency.favour.name;
    const pick = 'You choose which one.';
    GACHA.offers = [
      { id: 'fleece-thread', cur: 'fleece', n: X.fleeceCost, rarities: null, title: X.fleeceThreads + ' Fate Threads', line: X.fleeceCost + ' ' + fl, text: 'Enough for one summon.' },
      { id: 'fleece-epic', cur: 'fleece', n: X.epicPick, rarities: ['epic'], title: 'An Epic you don\u2019t own', line: X.epicPick + ' ' + fl, text: pick },
      { id: 'fleece-legendary', cur: 'fleece', n: X.legendaryPick, rarities: ['legendary'], title: 'A Legendary you don\u2019t own', line: X.legendaryPick + ' ' + fl, text: pick },
      { id: 'favour-rare', cur: 'favour', n: F.rareEpicPick, rarities: ['rare', 'epic'], title: 'A Rare or Epic you don\u2019t own', line: F.rareEpicPick + ' ' + fv, text: pick },
      { id: 'favour-legendary', cur: 'favour', n: F.legendaryPick, rarities: ['legendary'], title: 'A Legendary you don\u2019t own', line: F.legendaryPick + ' ' + fv, text: pick },
    ];
  }
  // the item catalogue: every pool item id -> {id, kind, ref, rarity, name}
  GACHA.items = {};
  for (const rar of GACHA.rarities.order) for (const sub of GACHA.pools[rar]) for (const it of sub.items) {
    const kind = it.slice(0, 2), ref = it.slice(2);
    let name = ref;
    if (kind === 'r:') name = RUNNERS[ref] ? RUNNERS[ref].name : ref;
    else if (kind === 'w:') name = VARIANTS[ref] ? VARIANTS[ref].name : ref;
    else if (kind === 'c:') name = CHARMS[ref] ? CHARMS[ref].name : ref;
    else if (it === 'p:pouch') name = GACHA.pouch + ' drachmae';
    else if (it === 'p:fleece') name = GACHA.fleeceItem + ' Golden Fleece';
    GACHA.items[it] = { id: it, kind: { 'r:': 'runner', 'w:': 'variant', 'c:': 'charm', 'p:': 'pack' }[kind], ref, rarity: rar, name };
  }

  /* ------------------------------------------------------------------ */
  /* The endless road (DESIGN §8)                                        */
  /* ------------------------------------------------------------------ */
  const ROAD = {
    lengthBase: 1400, lengthPerLeg: 200, lengthCap: 2600,       // L(n) = min(2600, 1400 + 200(n − 1)) m
    speedBase: 12, speedPerLeg: 0.5, speedCap: 18,               // v(n) = min(18, 12 + 0.5(n − 1)) m/s
    firstRunLeg1: 1000,
    warnBefore: 150,
    milestoneEvery: 500, milestoneCoins: 10,
    eventAt: [0.25, 0.5, 0.75],
    surgeEvery: 45, surgeSec: 8, surgeMult: 2.0,
    biomeCrossfadeSec: 3,
    graceSec: 3,
  };

  const BIOMES = [
    { id: 'argos', name: 'Scorched Plains of Argos', index: 0, length: 1,
      scene: 'Orange sand, broken temple columns, toppled bronze statues, smoking grave mounds with teal wisps.',
      palette: { skyTop: '#2B1B3D', skyBottom: '#F08A4B', sun: '#FFD27A', road: '#D9A066', ruts: '#B97A45', verge: '#8C5A32', ground: '#8C5A32', dust: '#F2C98A', accent: '#CFC2A8', accent2: '#5CF2D6', far: '#6B3A3A', mid: '#B07A4A' },
      events: ['dust_storm', 'unicorn_stampede'], props: ['columns', 'statues', 'grave_mounds'] },
    { id: 'thessaly', name: 'Salt Flats of Thessaly', index: 1, length: 1,
      scene: 'White salt crust, mirage shimmer, centaur skeletons, warriors turned to stone mid-stride.',
      palette: { skyTop: '#9CC8E8', skyBottom: '#EAF2F5', sun: '#FFF6D8', road: '#E8E2D4', ruts: '#CFC6B8', verge: '#D6CFC0', ground: '#DAD3C4', dust: '#F5F1E8', accent: '#9AA0A6', accent2: '#D9D2BC', far: '#AFC3D2', mid: '#C9C2B4' },
      events: ['roadblock', 'unicorn_stampede'], props: ['stone_warriors', 'centaur_bones', 'mirage'] },
    { id: 'obsidian', name: 'Obsidian Canyon', index: 2, length: 1,
      scene: 'Dark red cliffs, rope-and-bronze bridges.',
      palette: { skyTop: '#3A1C2E', skyBottom: '#8C2F1E', sun: '#FF9A5A', road: '#6B4B3A', ruts: '#553A2D', verge: '#5A1E1E', ground: '#5A1E1E', dust: '#A0705A', accent: '#8C6A3A', accent2: '#B8862E', far: '#3A1418', mid: '#5A1E1E' },
      events: ['bridge', 'sirens_rock'], forced: { bridge: 0.5 }, props: ['cliffs', 'rope_bridges'] },
    { id: 'groves', name: 'Dusk Olive Groves', index: 3, length: 1,
      scene: 'Purple sky, burning olive trees, ruined farmsteads, open graves.',
      palette: { skyTop: '#4A2A5E', skyBottom: '#E07A6A', sun: '#FFC08A', road: '#7A6A55', ruts: '#64563F', verge: '#4F4535', ground: '#4F4535', dust: '#B49A80', accent: '#3A4A2A', accent2: '#FFB347', graves: '#3B2F2F', far: '#3A2448', mid: '#4A3A40' },
      events: ['grave_ambush', 'oasis'], props: ['olive_trees', 'farmsteads', 'graves'] },
    { id: 'etna', name: 'Ash Fields of Etna', index: 4, length: 1,
      scene: 'Black ground, ember particles, lava cracks on the verge, the cyclopes\u2019 forge chimneys smoking.',
      palette: { skyTop: '#1E1416', skyBottom: '#6E2A1A', sun: '#FF7A2A', road: '#3B3030', ruts: '#2E2424', verge: '#2A2626', ground: '#2A2626', dust: '#5A4A48', accent: '#FF7A2A', accent2: '#FF5A1A', far: '#2A1A1A', mid: '#3A2A28' },
      events: ['dust_storm', 'roadblock'], props: ['lava_cracks', 'chimneys', 'embers'] },
    { id: 'broken_gates', name: 'The Broken Gates', index: 5, length: 1,
      scene: 'Pale grey-green meadows of asphodel under a starless sky; on the horizon the vast burst gate of the Underworld spills teal mist.',
      palette: { skyTop: '#0B0A18', skyBottom: '#2A1E3A', sun: null, road: '#4A5248', ruts: '#3C443A', verge: '#3A4038', ground: '#3A4038', dust: '#6A7468', accent: '#F2EBC0', accent2: '#1A1420', mist: '#5CF2D6', mistAlpha: 0.25, far: '#1A1420', mid: '#2E3430' },
      events: ['grave_ambush', 'bridge'], props: ['asphodel', 'burst_gate', 'mist'] },
    // WORLDS B.2: the Underworld (2 to 5), the Ocean (1 to 5) and Olympus (1 to 5). kerb, kerbDark: the road's edge. Everything stands on the ground
    { id: 'asphodel', name: 'Fields of Asphodel', index: 6, length: 1,
      scene: 'Pale meadows of asphodel under a violet sky, with groves of white, leafless poplars.',
      palette: { skyTop: '#3B3F7A', skyBottom: '#B9A6D8', sun: null, road: '#B8B2C8', ruts: '#A39DB6', kerb: '#E9E2C0', kerbDark: '#3A3560', verge: '#5E6C7E', ground: '#6A7A8A', dust: '#D8D2E4', accent: '#F2EBC0', accent2: '#7CFFE0', far: '#5A5690', mid: '#7E86A0' },
      events: ['grave_ambush', 'oracle_shrine'], props: ['poplar', 'bone_heap', 'urn_grave', 'soul_brazier', 'rock', 'spike', 'deadtree'] },
    { id: 'styx', name: 'Banks of the Styx', index: 7, length: 1,
      scene: 'A grey bank beside the black river; the ferry waits at its jetty under a green lantern.',
      palette: { skyTop: '#16304A', skyBottom: '#4FA08E', sun: null, road: '#8E9AA2', ruts: '#7C8890', kerb: '#5CF2D6', kerbDark: '#1C2A3A', verge: '#2C444E', ground: '#35505A', dust: '#B4C0C4', accent: '#5CF2D6', accent2: '#C9A24A', far: '#1E3E50', mid: '#2E5A62' },
      events: ['bridge', 'tomb_hoard'], props: ['ferry_post', 'soul_brazier', 'urn_grave', 'black_column', 'rock', 'spike', 'deadtree'] },
    { id: 'phlegethon', name: 'River of Fire', index: 8, length: 1,
      scene: 'Dark rock and a river of fire that runs along the verge; a volcano burns on the horizon.',
      palette: { skyTop: '#3A0F2A', skyBottom: '#E0562E', sun: '#FFB14A', road: '#97868E', ruts: '#85747C', kerb: '#FF7A2A', kerbDark: '#2A1622', verge: '#3E2230', ground: '#4A2A3A', dust: '#C8A89A', accent: '#FF7A2A', accent2: '#FFD54A', far: '#5A1A2E', mid: '#7A2E34' },
      events: ['bridge', 'dust_storm'], props: ['soul_brazier', 'bone_heap', 'black_column', 'rock', 'spike', 'deadtree'] },
    { id: 'house_of_hades', name: 'The House of Hades', index: 9, length: 1,
      scene: 'Violet dusk before a palace of black stone, its bronze doors lit by green torches.',
      palette: { skyTop: '#1A1238', skyBottom: '#6A3FA8', sun: null, road: '#A9A0C4', ruts: '#968DB2', kerb: '#C9A24A', kerbDark: '#1E1636', verge: '#302852', ground: '#3A3060', dust: '#C4BCDC', accent: '#C9A24A', accent2: '#7CFFE0', far: '#2A1E54', mid: '#3E3070' },
      events: ['grave_ambush', 'cursed_amphora'], props: ['black_column', 'soul_brazier', 'poplar', 'urn_grave', 'rock', 'spike', 'deadtree'] },
    { id: 'foam_shore', name: 'The Foaming Shore', index: 10, length: 1,
      scene: 'The sea stands back in low walls of water; a beached ship leans on wet sand.',
      palette: { skyTop: '#39B8F0', skyBottom: '#D8F6FF', sun: '#FFF6D8', road: '#EBD3A0', ruts: '#D8BE8A', kerb: '#FFFFFF', kerbDark: '#2F86C8', verge: '#CDB47C', ground: '#DCC48E', dust: '#FFF3D6', accent: '#FF8FA0', accent2: '#7FD8C8', far: '#2FA0D8', mid: '#7CCDE8' },
      events: ['oasis', 'golden_ram'], props: ['anchor', 'amphora_wreck', 'kelp', 'shell_lamp', 'rock', 'statue'] },
    { id: 'drowned_city', name: 'The Drowned City', index: 11, length: 1,
      scene: 'The streets of a sunken city, with a temple front that leans out of the sand.',
      palette: { skyTop: '#1E86C4', skyBottom: '#9CE6EE', sun: '#E8FFFB', road: '#D9CDB0', ruts: '#C6B99A', kerb: '#7FD8C8', kerbDark: '#2C5A78', verge: '#8FA48C', ground: '#9FB49A', dust: '#EFE6CC', accent: '#7FD8C8', accent2: '#E9DDC2', far: '#1C6EA4', mid: '#5CB0C4' },
      events: ['roadblock', 'tomb_hoard'], props: ['drowned_column', 'amphora_wreck', 'kelp', 'coral', 'rock', 'statue'] },
    { id: 'coral_deep', name: 'The Coral Gardens', index: 12, length: 1,
      scene: 'Pink and orange coral on both sides, joined by one great arch over the road.',
      palette: { skyTop: '#1A6FB4', skyBottom: '#7FE0DC', sun: '#D8FFF6', road: '#EAD0B0', ruts: '#D8BC9A', kerb: '#FF8FA0', kerbDark: '#23507E', verge: '#BC9880', ground: '#C9A892', dust: '#FFE8D0', accent: '#FF8FA0', accent2: '#FFC24A', far: '#17609C', mid: '#4AA8BE' },
      events: ['oasis', 'sirens_rock'], props: ['coral', 'kelp', 'shell_lamp', 'rock', 'statue'] },
    { id: 'black_trench', name: 'The Black Trench', index: 13, length: 1,
      scene: 'High black walls of water and the bones of a whale lying along the ground.',
      palette: { skyTop: '#0A2348', skyBottom: '#2A6A98', sun: null, road: '#A6B2B8', ruts: '#94A0A6', kerb: '#5CF2D6', kerbDark: '#0E1E38', verge: '#3E5262', ground: '#4A6070', dust: '#C8D4D8', accent: '#5CF2D6', accent2: '#D9D2BC', far: '#0E2E58', mid: '#1E4E78' },
      events: ['sirens_rock', 'tomb_hoard'], props: ['anchor', 'drowned_column', 'shell_lamp', 'kelp', 'rock', 'statue'] },
    { id: 'sea_throne', name: 'Halls of Poseidon', index: 14, length: 1,
      scene: 'A palace of shell and marble between two calm walls of deep blue water.',
      palette: { skyTop: '#0E4C8A', skyBottom: '#58C8D8', sun: '#E8FFFB', road: '#E8DCC0', ruts: '#D6C8A8', kerb: '#FFC83D', kerbDark: '#1F4E8C', verge: '#7EA09C', ground: '#8FB0AC', dust: '#FFF6DE', accent: '#FFC83D', accent2: '#FF9E7A', far: '#125A9A', mid: '#3E9CB8' },
      events: ['hermes_cart', 'golden_ram'], props: ['shell_lamp', 'drowned_column', 'coral', 'anchor', 'rock', 'statue'] },
    { id: 'cloud_stairs', name: 'The Cloud Stairs', index: 15, length: 1,
      scene: 'A wide marble stair between gate pillars, with the clouds lying below its edge.',
      palette: { skyTop: '#58B8F4', skyBottom: '#FFF1D0', sun: '#FFE27A', road: '#EFE6D2', ruts: '#DDD3BC', kerb: '#FFFFFF', kerbDark: '#7FA6CC', verge: '#7CBA66', ground: '#8CCB74', dust: '#FFFBEE', accent: '#FFC83D', accent2: '#FFFFFF', far: '#9CCBEA', mid: '#C4E0EE' },
      events: ['oasis', 'hermes_cart'], props: ['marble_column', 'laurel_tree', 'cloud_bank', 'olive', 'shrine'] },
    { id: 'muse_meadow', name: 'Meadow of the Muses', index: 16, length: 1,
      scene: 'Flowering meadows round a small circular temple, where petals drift over the road.',
      palette: { skyTop: '#6FC4F6', skyBottom: '#FFE3EC', sun: '#FFF1B8', road: '#E9DDC2', ruts: '#D8CAAC', kerb: '#FFC83D', kerbDark: '#6E9A58', verge: '#62B25C', ground: '#72C46A', dust: '#FFF6E0', accent: '#FF9EC4', accent2: '#FFC83D', far: '#A8CFEA', mid: '#A6D89A' },
      events: ['oracle_shrine', 'golden_ram'], props: ['laurel_tree', 'marble_column', 'gold_brazier', 'olive', 'shrine'] },
    { id: 'eagle_crags', name: 'Eagle Crags', index: 17, length: 1,
      scene: 'Bare grey crags and snow peaks, watched by a great stone eagle.',
      palette: { skyTop: '#4A9BE0', skyBottom: '#FFD9A8', sun: '#FFD27A', road: '#D9D2C6', ruts: '#C8C0B2', kerb: '#C98A3A', kerbDark: '#56606E', verge: '#8A8C90', ground: '#9A9C9E', dust: '#F2ECE0', accent: '#C98A3A', accent2: '#FFFFFF', far: '#8AA4C0', mid: '#A8AEB8' },
      events: ['roadblock', 'unicorn_stampede'], props: ['eagle_perch', 'cloud_bank', 'lightning_mast', 'olive', 'shrine'] },
    { id: 'storm_terrace', name: 'Storm Terrace', index: 18, length: 1,
      scene: 'A terrace under dark violet clouds, lined with tall bronze lightning masts.',
      palette: { skyTop: '#3A4270', skyBottom: '#B9A8C8', sun: null, road: '#CFCBD6', ruts: '#BCB8C6', kerb: '#FFE36B', kerbDark: '#3E4468', verge: '#70789A', ground: '#7E86A0', dust: '#E8E4EE', accent: '#FFE36B', accent2: '#C98A3A', far: '#4E5684', mid: '#7A7CA0' },
      events: ['roadblock', 'cursed_amphora'], props: ['lightning_mast', 'marble_column', 'cloud_bank', 'gold_brazier', 'olive', 'shrine'] },
    { id: 'thunder_throne', name: 'The Hall of Thunder', index: 19, length: 1,
      scene: 'The last terrace: gold braziers and white columns before the great temple of Zeus.',
      palette: { skyTop: '#2A2F66', skyBottom: '#FFC97A', sun: '#FFE9A8', road: '#F0E4C4', ruts: '#DED0AC', kerb: '#FFC83D', kerbDark: '#4A3A78', verge: '#988CB4', ground: '#A89CC0', dust: '#FFF8E2', accent: '#FFC83D', accent2: '#BFEFFF', far: '#5A5494', mid: '#9A86B4' },
      events: ['oracle_shrine', 'unicorn_stampede'], props: ['gold_brazier', 'marble_column', 'eagle_perch', 'cloud_bank', 'olive', 'shrine'] },
  ];
  const BIOME_IDS = BIOMES.map(b => b.id);
  for (const p of PACKS) {   // Hermes cannot be a rival and keep a stall on the same road
    const w = WORLDS.find(q => q.id === p.world), places = [w].concat(BIOMES.filter(q => w.biomes.indexOf(q.id) >= 0));
    for (const id of p.dropEvents || []) for (const q of places) if (q.events) q.events = q.events.filter(e => e !== id);
  }
  const CYCLE_BIOMES = 6;   // WORLDS F.1: biomeForLeg, biomeCycle and overlayForLeg cycle over the first six only

  const OVERLAYS = {
    night:   { id: 'night',   fromCycle: 2, color: '#0B1030', alpha: 0.35, stars: 60 },
    eclipse: { id: 'eclipse', fromCycle: 3, color: '#5A0A0A', alpha: 0.25, blackSun: true, sunRim: '#E0A040' },
  };

  const EVENTS = {
    dust_storm: { id: 'dust_storm', name: 'Dust Storm', type: 'hazard', weight: 3, from: 0,
      desc: 'A brown storm hides everything beyond 280 u of the runner.',
      durationSec: 12, overlayColor: '#5A3E22', overlayAlpha: 0.45, clearR: 280, budgetMult: 1.3, coinMult: 1.25, sound: 'storm' },
    grave_ambush: { id: 'grave_ambush', name: 'Grave Ambush', type: 'hazard', weight: 3, from: 600,
      desc: 'Spartoi and Restless Dead claw up from both verges.',
      banner: 'THE GRAVES OPEN!', bannerLead: 1, durationSec: 10, budgetMult: 2.5, spawns: ['spartos', 'vrykolakas'], fromVerges: true, minDistFromChariot: 160 },
    roadblock: { id: 'roadblock', name: 'Roadblock', type: 'hazard', weight: 2, from: 0,
      desc: 'Toppled columns block 2 lanes; from 5,300 m, Bronze Sentinels.',
      columnsUntil: 5300, lanesBlocked: 2, chevronLead: 2, segmentHp: 250, damage: 15, push: 120, sentinels: [1, 2], sentinelId: 'khalkeos', killerName: 'a wall of fallen columns' },
    unicorn_stampede: { id: 'unicorn_stampede', name: 'Unicorn Stampede', type: 'hazard', weight: 2, from: 1500,
      desc: 'Three waves of three Unicorn Chargers.',
      banner: 'HOOVES!', waves: 3, perWave: 3, waveGap: 1.5, stripeSec: 1.0, minFreeGap: 60, enemyId: 'monokeros' },
    sirens_rock: { id: 'sirens_rock', name: "Sirens' Rock", type: 'hazard', weight: 2, from: 2500,
      desc: 'Two Sirens pull the runner toward their rock and heal the horde nearby.',
      sirens: 2, sirenHp: 50, sirenR: 16, pull: 60, healRadius: 200, healPerSec: 5, sirenCoins: 10, verge: 'far', sound: 'atk_siren_song', killerName: 'a siren' },
    bridge: { id: 'bridge', name: 'Narrow Bridge', type: 'terrain', weight: 2, from: 0,
      desc: 'The road narrows between railings.',
      durationSec: 20, roadFrac: 0.6, roadTop: 342, roadBottom: 468, spawnMult: 0.8, biomes: ['obsidian', 'broken_gates', 'styx', 'phlegethon'] },
    oasis: { id: 'oasis', name: 'Oasis', type: 'gift', weight: 3, from: 0,
      desc: 'Drive through the pool to heal 30% at once, then 2 HP/s for 10 s.',
      durationSec: 6, strip: { w: 200, h: 40, lane: 2 }, healFrac: 0.30, regen: 2, regenSec: 10 },
    oracle_shrine: { id: 'oracle_shrine', name: 'Oracle Shrine', type: 'gift', weight: 2, from: 0,
      desc: 'Drive close for a free choice of 1 of 2 blessings.',
      radius: 80, choices: 2, blessingsOnly: true },
    hermes_cart: { id: 'hermes_cart', name: "Hermes' Cart", type: 'gift', weight: 2, from: 0,
      desc: 'Touch the cart and pay {cost} drachmae for a free level-up, Rare or better.',
      durationSec: 10, costPerLeg: 30, floor: 'rare', oncePerCart: true,
      stopAt: 0.5,          // where he waits, in view widths: inside the runner's reach (CHARIOT.boxX1 0.55). At 0.66 nobody ever got to him
      caption: 'HERMES\u2019 CART: RUN INTO IT FOR A RARE CARD, {n} DRACHMAE' },
    golden_ram: { id: 'golden_ram', name: 'Golden Ram', type: 'gift', weight: 1, from: 0,
      desc: 'Catch the golden ram for drachmae and a free level-up.',
      hp: 300, windowSec: 8, coinsPerLeg: 50, levelUps: 1, r: 22 },
    tomb_hoard: { id: 'tomb_hoard', name: 'Tomb Hoard', type: 'gift', weight: 2, from: 0,
      desc: 'Break the toppled tomb for a burst of drachmae.',
      hp: 150, coinsMin: 15, coinsMax: 25, r: 28 },
    cursed_amphora: { id: 'cursed_amphora', name: 'Cursed Amphora', type: 'choice', weight: 1, from: 0,
      desc: 'Drive over it: +50% drachmae, but enemies deal +30% damage, for 60 s.',
      durationSec: 60, coinBonus: 0.5, enemyDamageBonus: 0.3, r: 18 },
  };
  const EVENT_ORDER = Object.keys(EVENTS);
  const EVENT_RULES = {
    at: [0.25, 0.5, 0.75],
    biomeBias: 2,
    noHazardsInARow: true,
    minGiftsPerLeg: 1,
    hazardTypes: ['hazard'],
    giftTypes: ['gift'],
    forced: { obsidian: { at: 0.5, id: 'bridge' } },
    avoidWarning: true,
    scaleWithH: ['roadblock.segmentHp', 'sirens_rock.sirenHp', 'golden_ram.hp', 'tomb_hoard.hp'],
  };

  /* ------------------------------------------------------------------ */
  /* Becoming a boss, and beating one (PLAYTEST3 C1.3, C1.6)            */
  /* ------------------------------------------------------------------ */
  /* PLAYTEST3: a runner beaten by a normal boss loses a heart and the player runs on AS THAT BOSS: carry, resets, granted, the captions
   * and the card are about that. win: beating a boss (s from the final blow): the boss joins as a Shade (from joinAt) and at finishAt
   * the run goes on, with no card; a tap after skipAfter goes to finishAt. Momentum and chain bounty count bosses beaten (R.turnings). */
  const HANDOFF = {
    // BOSSES2 A9: he kneels at kneelAt, rises as a pale-gold Shade from riseAt to joinAt, his portrait flies to the team row at flyAt
    win: { joinAt: 1.6, finishAt: 3.2, skipAfter: 0.5, kneelAt: 0.3, riseAt: 1.0, flyAt: 2.0, flySec: 0.7, rerolls: 1, invulnSec: 3, abilityCharged: true, due: true, caption: '{NAME} JOINS YOU',
           dueTitle: 'VICTOR\u2019S PRIZE', dueLine: 'A free card, rare or better' },
    carry: {
      coins: 1, level: 'exact', xp: 'exact', blessings: 'all', weapons: 'mirror_slots', apotheosis: 'slotA_L5',
      rerolls: 'keep', revives: 'keep', distance: true, leg: true, kills: true, timer: true, shades: true,
      hp: 'full',                   // PLAYTEST3 C1.3: full health, of the new runner's own maximum
      slotAMinLevel: 1, oathSlotABonus: 1, slotMaxLevel: 5,
      buttonMinLevel: 1,            // RESTYLE §3.1: takeReins grants both RUNNERS[id].buttons weapons at least at this level
    },
    resets: ['buffs', 'debuffs', 'summons', 'zones', 'strips', 'pigs', 'charms', 'stats', 'trait', 'ability', 'position'],
    granted: { fullHp: true, abilityCharged: true, rerolls: 0, betrayersDue: false },
    invulnSec: 3, blinkHz: 8,
    spawnRampFrom: 0.3, spawnRampSec: 8,
    momentumPerTurning: 0.05, momentumMax: 0.5,
    chainBountyPerTurning: 0.10,
    betrayersDueDelay: 0.5, betrayersDueFloor: 'rare',
    autopilotConfirmSec: 2.5,
    slowmo: 0.3, slowmoSec: 1.0,
    vacuumSec: 1.0,
    fadeOutSec: 0.3,
    fleeSpeed: 400,
    crossfadeSec: 0.5,
    skyDarken: 0.40,
    fatesAlpha: 0.30,
    threadColor: '#FFD66B',
    letterboxFrac: 0,               // RESTYLE §2.5: never letterbox (a 0.5-alpha vignette instead)
    nameCardSec: 0.8,
    startPos: { xFrac: 0.30, y: 405 },
    captionFalls: '{NAME} IS OUT.',
    captionTakes: '{NAME} RUNS FOR OLYMPUS!',
    title: 'YOU ARE NOW {NAME}',
    button: 'RUN ON',
    kitRow: '{name} \u00b7 Level {level}',
    summary: 'Level {level} \u00b7 {blessings} blessings \u00b7 {coins} drachmae',
    kept: 'You keep: hits {momentum}% harder, {chain}% more drachmae',
    notYet: 'Not found yet',
  };

  const SHADES = {
    max: 3,
    // PLAYTEST2 §1.2: the ONE position of each Shade, used by the sim (attacks start there) and by the drawing: runner + {x, y} in
    // world u (x ahead, y across the road). y is clamped to [roadTop + laneMargin, roadBottom - laneMargin]; the lateral distance
    // lost to the clamp becomes extra forward x (x edgeForward). The Shade eases to its slot at `follow` per second.
    offsets: [{ x: 30, y: 46 }, { x: 30, y: -46 }, { x: 64, y: 72 }],
    follow: 9, laneMargin: 4, edgeForward: 0.8,
    attackSec: 0.32,                 // the strike / cast pose after each shot; style from REVEAL.runners[id].style
    alwaysOnReplaySec: 0.6,          // always-on weapons (Penthesilea's whirl) replay the strike this often while active
    alpha: 0.55, scale: 0.9,         // drawing: alpha x 0.55, the projected scale x 0.9
    bob: 2, color: '#FFE9A8',        // bob: drawing only, as altitude
    damageBase: 0.30, damagePerBond: 0.08, damageMax: 0.70,
    cdMult: 1.5,
    alwaysOnRehitMult: 1.5,
    summonMax: 1,
    reclaimedByThrall: true,
  };

  /* ------------------------------------------------------------------ */
  /* Temple of the Road and Oaths (DESIGN §11.3, §11.4)                  */
  /* ------------------------------------------------------------------ */
  const TEMPLE_DEFS = [
    { id: 'bronze_heart', name: 'Bronze Heart', desc: '+6% max HP', stat: 'maxHpMult', effectPerLevel: 0.06, maxLevel: 10, baseCost: 60, costGrowth: 1.45, format: 'pct' },
    { id: 'whetstone', name: 'Whetstone', desc: '+5% damage', stat: 'damageMult', effectPerLevel: 0.05, maxLevel: 10, baseCost: 80, costGrowth: 1.50, format: 'pct' },
    { id: 'sun_axle', name: 'Sun-Wheel Axle', desc: '+4% move', stat: 'speedMult', effectPerLevel: 0.04, maxLevel: 5, baseCost: 100, costGrowth: 1.60, format: 'pct' },
    { id: 'sundial_of_delos', name: 'Sundial of Delos', desc: '\u22123% cooldowns', stat: 'cooldownMult', effectPerLevel: 0.03, maxLevel: 8, baseCost: 120, costGrowth: 1.55, format: 'pctNeg' },
    { id: 'forge_bellows', name: 'Forge Bellows', desc: '+4% area', stat: 'areaMult', effectPerLevel: 0.04, maxLevel: 5, baseCost: 110, costGrowth: 1.60, format: 'pct' },
    { id: 'owl_of_athena', name: 'Owl of Athena', desc: '+6% XP', stat: 'xpMult', effectPerLevel: 0.06, maxLevel: 5, baseCost: 90, costGrowth: 1.60, format: 'pct' },
    { id: 'purse_of_hermes', name: 'Purse of Hermes', desc: '+5% drachmae', stat: 'coinMult', effectPerLevel: 0.05, maxLevel: 10, baseCost: 75, costGrowth: 1.50, format: 'pct' },
    { id: 'lodestone', name: 'Lodestone', desc: '+10% magnet radius', stat: 'magnetMult', effectPerLevel: 0.10, maxLevel: 5, baseCost: 50, costGrowth: 1.50, format: 'pct' },
    { id: 'bronze_plating', name: 'Bronze Plating', desc: '+1 armour', stat: 'armor', effectPerLevel: 1, maxLevel: 5, baseCost: 200, costGrowth: 1.80, format: 'flat' },
    { id: 'spring_of_hebe', name: 'Spring of Hebe', desc: '+0.15 HP/s regen', stat: 'regen', effectPerLevel: 0.15, maxLevel: 5, baseCost: 120, costGrowth: 1.60, format: 'regen' },
    { id: 'favour_of_tyche', name: 'Favour of Tyche', desc: '+5 luck', stat: 'luck', effectPerLevel: 5, maxLevel: 5, baseCost: 150, costGrowth: 1.60, format: 'flat' },
    { id: 'oracle_reroll', name: "Oracle's Reroll", desc: '+1 reroll per run', stat: 'rerolls', effectPerLevel: 1, maxLevel: 3, baseCost: 250, costGrowth: 2.50, format: 'flat' },
    { id: 'victors_laurel', name: "Victor's Laurel", desc: 'Start each run 1 character level higher (free level-ups at 0 m)', stat: 'startLevel', effectPerLevel: 1, maxLevel: 5, baseCost: 200, costGrowth: 1.80, format: 'flat' },
    { id: 'breath_of_asclepius', name: 'Breath of Asclepius', desc: '+1 revive per run: back at 50% HP, 2 s invulnerable, nearby enemies pushed away 250 u', stat: 'revives', effectPerLevel: 1, maxLevel: 2, baseCost: 1500, costGrowth: 4.00, format: 'flat', revive: { hpFrac: 0.5, invulnSec: 2, push: 250 } },
    { id: 'heros_ransom', name: "Hero's Ransom", desc: '+10% boss and freeing drachmae', stat: 'bossCoinMult', effectPerLevel: 0.10, maxLevel: 5, baseCost: 150, costGrowth: 1.60, format: 'pct' },
    { id: 'shade_bond', name: 'Team Bond', desc: '+0.08 Shade damage (base 0.30)', stat: 'shadeMult', effectPerLevel: 0.08, maxLevel: 5, baseCost: 300, costGrowth: 1.70, format: 'shade' },
    { id: 'treasury_of_delphi', name: 'Treasury of Delphi', desc: 'Offering Bowl rate +15%, cap +1 h', stat: 'offline', effectPerLevel: 0.15, maxLevel: 8, baseCost: 150, costGrowth: 1.70, format: 'treasury' },
    { id: 'laurels_of_olympus', name: 'Laurels of Olympus', desc: '+3% damage and +3% max HP. Unlocks when the first 10 rows are all at L5 or more', stat: 'damageMult', stats: ['damageMult', 'maxHpMult'], effectPerLevel: 0.03, maxLevel: 999, baseCost: 4000, costGrowth: 1.22, format: 'laurels', endless: true,
      unlock: { rows: ['bronze_heart', 'whetstone', 'sun_axle', 'sundial_of_delos', 'forge_bellows', 'owl_of_athena', 'purse_of_hermes', 'lodestone', 'bronze_plating', 'spring_of_hebe'], level: 5 } },
  ];

  const OATH = { maxLevel: 3, baseCost: 300, costGrowth: 3 };
  const OATH_LEVELS = [
    { level: 1, numeral: 'I', name: 'Oath of Blood', desc: '+15% max HP', maxHpBonus: 0.15 },
    { level: 2, numeral: 'II', name: 'Oath of the Road', desc: 'Slot A gains +1 level when you run on as them (cap 5). As your starting hero: slot A starts each run at L2', slotABonus: 1, alkaiosStartLevel: 2 },
    { level: 3, numeral: 'III', name: 'Oath of the Stars', desc: '+12% damage and \u221215% ability charge time; their Shade deals \u00d72 damage', damageBonus: 0.12, abilityChargeMult: 0.85, shadeDamageMult: 2 },
  ];

  const UPGRADES = {};
  TEMPLE_DEFS.forEach((u, i) => {
    UPGRADES[u.id] = Object.assign({ runner: null, endless: false, unlock: null, unit: '', stats: [u.stat], kind: 'temple', order: i, icon: u.id }, u);
  });
  RUNNER_ORDER.forEach((rid, i) => {
    const r = RUNNERS[rid];
    const id = 'oath_' + rid;
    UPGRADES[id] = {
      id, name: 'Oath of ' + (r ? r.name : rid), desc: 'While ' + (r ? r.name : rid) + ' drives: ' + OATH_LEVELS.map(o => o.name).join(', then ') + '.',
      maxLevel: OATH.maxLevel, baseCost: OATH.baseCost, costGrowth: OATH.costGrowth, effectPerLevel: 1, stat: 'oath', stats: ['oath'],
      runner: rid, endless: false, unlock: null, unit: '', format: 'oath', kind: 'oath', order: TEMPLE_DEFS.length + i, icon: 'oath',
      levelNames: OATH_LEVELS.map(o => o.name),
    };
  });
  const TEMPLE_ORDER = TEMPLE_DEFS.map(u => u.id);
  const OATH_ORDER = RUNNER_ORDER.map(rid => 'oath_' + rid);

  /* ------------------------------------------------------------------ */
  /* ECONOMY §6: hero training (per runner: ATTACK, SPECIAL, ULTIMATE)   */
  /* ------------------------------------------------------------------ */
  // Saved in save.runnerUpgrades[rid].atk|spc|ult (0..maxLevel, max on merge). Applies only while that runner is the one you
  // control (never to their Shade). The Temple stays as it is; training multiplies the weapon's own numbers on top of it.
  const HERO_TRAINING = {
    maxLevel: 10,
    order: ['atk', 'spc', 'ult'],
    // next level from L: round(base × growth^L / 5) × 5. Growth 1.55 (fixer pass, was 1.40): 21,555 a track, 64,665 a
    // runner, so a maxed runner takes >= 6 strong runs (ECONOMY §8.3 assert 7) and about 20 average 15-minute runs.
    cost: { base: 150, growth: 1.55, roundTo: 5 },
    tracks: {
      atk: { id: 'atk', button: 'attack',   label: 'ATTACK',   color: '#FF7A2E', dmgPerLevel: 0.03, cdPerLevel: 0.01 },
      spc: { id: 'spc', button: 'special',  label: 'SPECIAL',  color: '#2EA8FF', dmgPerLevel: 0.04, cdPerLevel: 0.02 },
      ult: { id: 'ult', button: 'ultimate', label: 'ULTIMATE', color: '#B36BFF', dmgPerLevel: 0.04, chargePerLevel: 0.025 },
    },
    // boss HP × min(cap, 1 + fold × (ATTACK power − 1) + spcFold × (SPECIAL power − 1)) for the runner who fights. Fixer
    // pass: SPECIAL's cooldown cut now lowers the 3.5 s SPECIAL floor too, so part of SPECIAL is folded in as well (sim
    // --train=10 --seeds=1-24 --bosses=4: boss-1 median 20.3 s = 0.898x untrained; maxed boss 1 at L10: × 1.343).
    bossHp: { fold: 0.4, spcFold: 0.22, cap: 1.40 },
    text: { title: 'Training Grounds', short: 'Train', train: 'Train', mastered: 'Mastered', locked: 'Locked',
      lockedNote: 'Weave them at Summon to train them.',
      total: 'Training {n} / {max}', untrained: 'Untrained', now: 'Now', next: 'Next',
      dmg: 'hits {n}% harder', cd: 'ready {n}% sooner', charge: 'fills {n}% sooner',
      aria: 'Train {runner}\u2019s {track} to level {level} for {n} drachmae', pauseTag: 'Trained {n}',
      oathRow: 'Oath', oathNote: 'Each hero\u2019s Oaths can also be sworn on the Training tab.' },
  };

  /* ECONOMY §5: distance drachmae, paid for every banked run on top of the coins picked up (never multiplied) */
  const DISTANCE_PAY = { perKm: 30, perKm2: 1.5, cap: 1500, text: { line: 'Distance bonus', detail: '{km} km run' } };

  /* ------------------------------------------------------------------ */
  /* Story text (DESIGN §9)                                              */
  /* ------------------------------------------------------------------ */
  const STORY = {
    intro: [
      { who: 'narrator', line: 'Zeus has opened the road to Olympus. The first mortal to reach the top becomes a god.',
        image: 'gates_burst', sec: 3 },
      { who: 'narrator', line: 'Every hero in Greece is on that road. Only one can win.',
        image: 'stolen_shears', sec: 3 },
      { who: 'narrator', line: 'Beat a rival and they run at your side. Lose, and they take your place.',
        image: 'heroes_in_thrall', sec: 3 },
      { who: 'narrator', line: 'Ares holds the end of the Mortal Road. Alkaios runs.',
        image: 'alkaios_runs', sec: 3 },
    ],
    introStyle: { terracotta: '#D2652D', black: '#1A1A1A', border: 'meander' },
    opening: { who: 'alkaios', line: 'Run now. Weep later.' },
    curse: 'Beat a rival and they join you. Lose, and you run on as them.',
    curseBy: 'Atropos',
    firstBossHint: 'Beat a rival and they join you. Lose, and you run on as them.',
    runOverTitle: 'THE RACE GOES ON',
    runOverLine: '{runner} fell to {killer} at {distance} m.',
    runOver: [
      'The road remembers every hero.',
      'Someone is always running ahead.',
      'Clotho spins. Lachesis measures. Atropos yawns.',
      'Another thread. We have plenty.',
      'Brave. Doomed. Next.',
      'The Fates keep spinning.',
    ],
    newBest: 'THE FATES TAKE NOTE.',
    newBestRibbon: 'New best!',
    newInSky: 'NEW IN THE SKY',
    chainArrow: ' \u2192 ',
    chainFallen: ' \u271D',
    tagline: TAGLINE,
    // PLAYTEST1 §2.1: the title shows only SUBTITLE; TAGLINE becomes the last story panel's caption (panel 4 shows Alkaios alone,
    // no horde: §3). introCaptions[i] is shown under panel i when set.
    introCaptions: [null, null, null, TAGLINE],
    title: TITLE,
    subtitle: SUBTITLE,
    bossTitle: '{NAME} ON {MOUNTNAME}',
    nextRunner: 'NEXT RUNNER', nextRival: 'Next rival',
    banners: {
      thrallAhead: 'RIVAL AHEAD: {NAME}',
      graves: 'THE GRAVES OPEN!',
      hooves: 'HOOVES!',
      surge: 'THE DEAD SURGE',
    },
    handoffFalls: '{NAME} IS OUT.',
    handoffTakes: '{NAME} RUNS FOR OLYMPUS!',
    bowl: 'While you were away, the pilgrims left {n} drachmae at the stars of your fallen.',
    unmetName: '???',
    unmetLine: 'Still ahead of you, somewhere on the road.',
    neverInThrall: 'Never a rival on this road.', finalBossOf: 'Final boss of {world}',   // finalBossOf: for a runner in FINAL_BOSSES
    abandonConfirm: 'Tap again to abandon',
    resetConfirm: 'Tap again to erase everything',
    villain: { id: 'eurynomos', name: 'Eurynomos the Bone-Eater', hand: '#1A2433' },
    fates: ['Clotho', 'Lachesis', 'Atropos'],
  };

  /* ------------------------------------------------------------------ */
  /* Offering Bowl (DESIGN §11.6)                                        */
  /* ------------------------------------------------------------------ */
  const OFFLINE = {
    recentRuns: 5,
    minRunMinutes: 3,
    opmFactor: 0.06,
    treasuryRate: 0.15,
    perRunnerMet: 0.5,
    capBaseMinutes: 240,
    capPerTreasuryMinutes: 60,
    minAwayMinutes: 2,
    cardMinutes: 30,      // away for less: the bowl fills all the same, but no screen comes up about it
    lastSeenEverySec: 10,
    liveTickSec: 1,
    text: STORY.bowl,
    button: 'Collect',
  };

  /* ------------------------------------------------------------------ */
  /* Autopilot and controls (DESIGN §3.5, §3.7)                          */
  /* ------------------------------------------------------------------ */
  const AUTOPILOT = {
    thinkEveryFrames: 6,
    step: 55, dirs: 8,
    pickupWeight: 0.25, centreWeight: 0.10, safeWeight: 0.5,
    pickupRangeMult: 3,
    danger: {
      projectileRange: 120, projectileK: 40, minTti: 0.15,
      bodyRange: 75, body: 25,
      areaTelegraph: 400,          // circle, cone, arc: × (1 + depth), depth 1 at a circle's centre, 0 at its padded edge
      lineTelegraph: 300,          // stripe, column, lane, line, bracket, path
      bandTelegraph: 0,
      zone: 250,                   // hostile zone: × (1 + depth) for circles
      zonePad: 20,                 // round shapes (circle, cone, arc) and hostile zones are tested out to runner radius + zonePad
      linePad: 8,                  // stripes, columns, lanes, lines, brackets and paths only to radius + linePad, so 60-70 u gaps stay usable
      ring: 150, ringWindow: 0.5,
    },
    areaShapes: ['circle', 'cone', 'arc'],
    lineShapes: ['stripe', 'column', 'lane', 'line', 'bracket', 'path'],
    home: { xFrac: 0.26, y: 405 },   // PLAYTEST1 §1.2: was 0.30 (a little more reaction distance to the horde ahead)
    bossHome: { xFrac: 0.50, y: 405 },
    manualMix: 0.7, manualHoldSec: 1.5,
    pickSec: 2.5, confirmSec: 2.5, rerolls: false,
    cardPriority: LEVELUP.autopilotPriority,
  };

  const CONTROLS = {
    keys: {
      up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
      // RESTYLE §3.3: up/down move world x (forward/back), left/right move world y (lanes)
      attack: ['KeyJ'],                       // ATTACK, held (keydown -> buttonDown('attack'), keyup -> buttonUp('attack'))
      special: ['KeyK'],                      // SPECIAL, tap
      ability: ['KeyL', 'Space', 'KeyE'],     // ULTIMATE (the key list keeps the name 'ability'); Shift removed
      jump: ['KeyI'],                         // PLAYTEST2 item 13; also double-press or Shift + up
      pause: ['KeyP', 'Escape'],
      sky: ['KeyU'], road: ['KeyH'],          // BOSSES2 PC, B7.5: held with ATTACK, the next throws go to the sky / to the road
      pick: ['Digit1', 'Digit2', 'Digit3', 'Digit4'], reroll: ['KeyR'], skip: ['KeyX'],
    },
    dragMult: 1.25,
    touchSens: { min: 1.0, max: 1.6, def: 1.25 },
    twoFingerAbility: false,                  // RESTYLE §3.3: removed (the ULTIMATE button does it)
    rightClickAbility: false,
    // RESTYLE §4.3: the one source of button sizes, CSS px, [portrait, landscape]; ui.js writes them to --btn-* variables
    buttons: { attack: [96, 112], special: [74, 86], ultimate: [82, 98], gap: 14, pause: 44, auto: 44, minTarget: 44 },
    // RESTYLE §3.2: manual ATTACK / SPECIAL / ULTIMATE rules
    actions: {
      attackCdMult: 0.7,          // manual ATTACK repeats at weaponCooldown x 0.7 while held
      specialMinCd: 3.5,          // SPECIAL cooldown = max(weaponCooldown, 3.5) s
      specialDmgMult: 1.6,        // every hit inside a SPECIAL window deals x1.6
      specialWindowSec: 1.5,      // a successful SPECIAL opens R.special = {weaponId, until: t + 1.5, first: true}
      specialFirstHitStop: 0.05,  // hit-stop of the first hit in the window (RESTYLE §5)
      noTarget: 'deny',           // a press with no target in range does not fire; it buffers, then emits {type:'deny'}
      bufferSec: 0.15,            // a press up to 0.15 s before ready (or before a target appears) fires when possible
      specialAutoRange: 520,      // autopilot / autoFire: SPECIAL fires when ready and a target is within this range
    },
    cardInputLockSec: 0.35,
    // DUEL §3.5: the dash input (core owns the canvas and keys). A flick counts only on a NEW touch: from pointerdown the pointer
    // moves >= flickPx within flickMs, the gesture starts within flickFromDownMs of pointerdown, and its speed is >= flickSpeedMult x
    // the average drag speed over the previous 300 ms (dragHistoryMs) of this or the last touch (no history passes); never mid-drag.
    // Two taps (each < doubleTapPx of movement and < tapMaxMs long) within doubleTapMs = a double-tap dash (safe direction).
    // Keys: Shift + the held direction (or the safe direction), or a second press of the same direction key within doubleKeyMs.
    // settings.swipeDash = false turns the flicks off (double-tap and keys still work). PLAYTEST2 item 13: an upward flick (within
    // JUMP.sector degrees of straight up) jumps, and no dash has a forward part; other flicks snap to `dirs` directions.
    dash: { flickPx: 100, flickMs: 100, flickFromDownMs: 150, flickSpeedMult: 3, doubleTapMs: 280, doubleTapPx: 24,
            keys: ['ShiftLeft', 'ShiftRight'], doubleKeyMs: 250, tapMaxMs: 200, dragHistoryMs: 300, dirs: 8 },
    // PLAYTEST2 §5: tap the road to move there at steering speed. A tap = pointer up within maxMs with <= maxPx CSS px of movement,
    // at least horizonPad px below the horizon, and not a flick or the second tap of a double tap. Ends within arriveU of the
    // target, after maxSec, or when blocked; AUTO yields until manualHold s after it. markSec: the ground marker's life.
    tapMove: { maxMs: 220, maxPx: 12, arriveU: 6, maxSec: 2.5, markSec: 0.45, horizonPad: 14, manualHold: 0.25 },
    // PLAYTEST1 §6.1: hold ATTACK and drag to aim. ui.js calls G.Game.aimMove(dx, dy) once the captured ATTACK pointer has moved
    // >= deadPx CSS px from its down point (a tap or a hold inside the dead zone keeps auto-aim). Core: fwd = -dy x fwdMult,
    // lat = dx, ang = atan2(lat, fwd) clamped to ±coneDeg about +x (a drag straight back with |dx| < backDeadPx -> 0), smoothed
    // at smoothRate (1 - e^(-rate·dt)); an enemy within ±lockDeg of the ray and inside the weapon's range becomes the lock.
    // aimEnd keeps the aim graceSec, then clears it. rangeDefault: the reticle length when the weapon has no range stat.
    // duelBossDeg: with no lock, an aim within ±20° of the boss sends duel combo shots to the boss. tipKey: save.tips flag.
    aim: { deadPx: 14, fwdMult: 1.6, coneDeg: 80, lockDeg: 14, smoothRate: 25, graceSec: 0.12, rangeDefault: 520, tipKey: 'aim',
           backDeadPx: 6, duelBossDeg: 20, reticle: { points: 10, endR: 26, lockRMult: 1.3, color: '#FF7A2E', lockColor: '#FFC83D',
           dashPx: [8, 6], flowPxPerSec: 120, alpha: [0.9, 0.5], lockTickSec: 0.1 },
           tip: { afterSec: 20, minEnemies: 5, hideSec: 4, maxShows: 2 } },
  };

  /* ------------------------------------------------------------------ */
  /* PLAYTEST1 (the first iPhone playtest): run cycle, ultimate sequence, */
  /* tutorials and menu text. PLAYTEST1.md §4, §5, §2.4-§2.5, §7.1.      */
  /* ------------------------------------------------------------------ */
  /* §4.1: the 16-frame run cycle. Core advances r.runPhase by strideHz x sdt with strideHz = clamp(strideRef x speed / speedRef,
   * strideHz[0], strideHz[1]); art draws frame floor(runPhase x frames) (Shades: shadeFrames, k & ~1). hipAmp: the hip amplitude
   * scale x(hipAmpBase + hipAmpPerSpeed x speed / speedRef), capped hipAmpMax. legTable: the right leg's phases (the left is
   * offset by 0.5): [phi, hip deg (+ forward), knee flex deg, foot height u]. bob: [phi, body y u] (+ = down). armSwingDeg about
   * armBackDeg; elbowDeg ± elbowVarDeg; heavyArmAmp: two-handed / hold-1 props. dashPhase: the flight frame the dash shows.
   * secondary: cape/hair/hem spring (lag in cycles, overshoot, amplitude u, hem flare u at flight). warmGapMs: one sprite per
   * >= 8 ms when pre-warming. */
  const RUN_ANIM = {
    frames: 16, strideRef: 2.6, speedRef: 200, strideHz: [2.0, 3.2], shadeFrames: 8,
    hipAmpBase: 0.9, hipAmpPerSpeed: 0.1, hipAmpMax: 1.1,
    legTable: [
      [0.00, 26, 18, 0], [0.0625, 18, 38, 0], [0.125, 4, 30, 0], [0.25, -12, 18, 0], [0.3125, -22, 14, 2],
      [0.375, -18, 55, 9], [0.50, -6, 95, 18], [0.625, 12, 110, 16], [0.75, 24, 70, 8], [0.875, 30, 30, 2],
    ],
    bob: [[0.0625, 2.5], [0.4375, -3.5], [0.5625, 2.5], [0.9375, -3.5]],
    swayU: 1.5, leanDeg: 8, leanSy: 0.97, headDropU: 2, twistRad: 0.035, shoulderOffU: 1, headStab: 0.5,
    armSwingDeg: 40, armBackDeg: -5, elbowDeg: 90, elbowVarDeg: 10, heavyArmAmp: 0.6, heavyPropMaxDeg: 15,
    depthYPerU: -0.12, depthScalePerU: -0.002, latSwayU: 1,
    squash: { contactSy: 0.97, contactSec: 0.06, flightSy: 1.02 },
    secondary: { lag: 0.12, overshoot: 0.2, ampU: 3, hemFlareU: 2 },
    drawRot: 0.5,               // draw-time rotation = twist(runPhase) x 0.5
    dashPhase: 0.375,
    warmGapMs: 8, trimAfterSec: 10,
  };

  /* §5.1-§5.4: the ULTIMATE sequence. Real step seconds (dt not slowed): press -> keys[0] wind-up, keys[1] peak, release at
   * releaseAt (impl.use runs then), keys[3] follow-through, end at sec (blendSec back into the run). slow: sim x mult for sec at the
   * press. zoom: [peak Z, rise s, hold until s]. iframeSec: invulnerability at the press (whole sequence + 0.15 s). cutIn: the
   * banner's timeline as fractions u of sec (in = slide-in end, out = slide-out start, gone = off screen), band from bandY[0] to
   * bandY[1] x H, tilted tiltDeg; facePop scale keys over facePopU; reducedFadeSec. burst / ring: the scene effects 'ult_burst'
   * (rays) and 'ult_release' (ring r 0 -> ringR u over ringSec). runners: the cut-in label and the ult_windup sound tag.
   * soundTags: tag -> runners (the same table, by tag). */
  const ULT_ANIM = {
    sec: 0.70, releaseAt: 0.28, keys: [0, 0.12, 0.28, 0.45], blendSec: 0.1, settleU: 2,
    slow: { mult: 0.35, sec: 0.28 },
    zoom: [1.15, 0.12, 0.42],
    iframeSec: 0.85,
    cutIn: { in: 0.14, out: 0.64, gone: 0.86, bandY: [0.20, 0.36], tiltDeg: -8, overshoot: 0.06, speedLines: 12, inkPx: 4,
             facePop: [0.85, 1.05, 1.0], facePopU: [0.05, 0.25], faceMult: 1.25, nameFontPx: [26, 34], letterSpacingEm: 0.06,
             reducedFadeSec: 0.12 },
    burst: { rays: 14, growSec: 0.28 },
    ring: { r: 140, sec: 0.25 },
    soundDb: -6,
    runners: {
      alkaios: { label: 'NEMEAN ROAR', sound: 'roar' },
      deianira: { label: 'POISONED GIFT', sound: 'metal' },
      atalanta: { label: 'SWIFT FOOT', sound: 'wind' },
      medea: { label: 'HELIOS\u2019 SERPENTS', sound: 'magic' },
      circe: { label: 'SWINEFALL', sound: 'magic' },
      penthesilea: { label: 'CHARGE OF THE AMAZONS', sound: 'wind' },
      ariadne: { label: 'LABYRINTH GATE', sound: 'magic' },
      pandora: { label: 'OPEN THE LID', sound: 'magic' },
      orpheus: { label: 'SONG OF STILLNESS', sound: 'string' },
      hermes: { label: 'WINGED SPRINT', sound: 'wind' },
      artemis: { label: 'MOONFALL', sound: 'string' },
      perseus: { label: 'GORGON\u2019S GAZE', sound: 'metal' },
      medusa: { label: 'GORGON\u2019S SHRIEK', sound: 'roar' },
      athena: { label: 'OWL\u2019S COUNSEL', sound: 'metal' },
      ares: { label: 'BLOODLUST', sound: 'roar' },
      apollo: { label: 'HIGH NOON', sound: 'magic' },
      achilles: { label: 'WRATH OF ACHILLES', sound: 'metal' },
      hades: { label: 'GATES OF HADES', sound: 'magic' },
      poseidon: { label: 'EARTHSHAKER', sound: 'storm' },
      zeus: { label: 'WRATH OF OLYMPUS', sound: 'storm' },
    },
    soundTags: ['roar', 'magic', 'wind', 'string', 'metal', 'storm'],
  };

  /* ------------------------------------------------------------------ */
  /* PLAYTEST2 §3: the summon reveal and the signature attack per runner  */
  /* ------------------------------------------------------------------ */
  /* seqMs: ms after the pot bursts (rise = [from, to]; stars pop starGapMs apart; the quote is runners only and fades over
   * quoteFadeMs). loopSec: one loop of the animation. A 'strike' plays the combo art poses in `steps`, a 'cast' its two frames twice,
   * stepSec each with gapSec between; both then hold the victory pose for victorySec and run until the loop ends. fx: the effect tags
   * art draws, the first with every step, the second on the last one. Shades use the same `style` when they attack (§1.3).
   * tapGuardMs: taps this soon after the burst are ignored. dprMax, budgetPx (sprite px, single / the five minis), gridFps: cost.
   * item: the motion of a woven relic (turn, glint) and of a charm or pack (bob, glow, sparks). */
  packIn(ULT_ANIM.runners, 'ult');
  const REVEAL = {
    view: 'front', loopSec: 2.2,
    seqMs: { flash: 180, rise: [80, 420], anim: 420, name: 520, rarity: 700, quote: 1050, hint: 1400 },
    starGapMs: 90, quoteFadeMs: 200, riseFrom: 0.55,
    stepSec: 0.32, gapSec: 0.12, victorySec: 0.5,
    tapGuardMs: 250, dprMax: 2, gridFps: 30, budgetPx: { single: 3e6, five: 2e6 },
    item: { relicPx: 150, turnDeg: 12, glintSec: 1.6, bobPx: 6, sparks: 6 },
    runners: {
      alkaios: { style: 'strike', steps: [1, 2, 4], fx: ['club_arc', 'ground_crack'] },
      deianira: { style: 'cast', steps: [1, 2, 1, 2], fx: ['robe_unfurl', 'poison_motes'] },
      atalanta: { style: 'cast', steps: [1, 2, 1, 2], fx: ['bow_draw', 'arrow_fan'] },
      medea: { style: 'cast', steps: [1, 2, 1, 2], fx: ['purple_flame', 'tooth_sparks'] },
      circe: { style: 'cast', steps: [1, 2, 1, 2], fx: ['wand_spiral', 'pig_puff'] },
      penthesilea: { style: 'strike', steps: [1, 2, 4], fx: ['axe_arcs', 'spin_ring'] },
      ariadne: { style: 'strike', steps: [1, 4], fx: ['thread_whip', 'thread_snap'] },
      pandora: { style: 'cast', steps: [1, 2, 1, 2], fx: ['lid_lift', 'wisps'] },
      orpheus: { style: 'cast', steps: [1, 2, 1, 2], fx: ['lyre_rings', 'notes'] },
      hermes: { style: 'cast', steps: [1, 2, 1, 2], fx: ['caduceus_bolt', 'wing_feathers'] },
      artemis: { style: 'cast', steps: [1, 2, 1, 2], fx: ['silver_fan', 'moon_glint'] },
      perseus: { style: 'strike', steps: [1, 2, 4], fx: ['harpe_crescent', 'shield_flash'] },
      medusa: { style: 'cast', steps: [1, 2, 1, 2], fx: ['venom_spit', 'hiss_lines'] },
      athena: { style: 'strike', steps: [1, 3, 4], fx: ['spear_lines', 'owl_flash'] },
      ares: { style: 'strike', steps: [1, 2, 4], fx: ['sword_arcs', 'embers'] },
      apollo: { style: 'cast', steps: [1, 2, 1, 2], fx: ['sun_arrows', 'gold_rays'] },
      achilles: { style: 'strike', steps: [1, 3, 4], fx: ['spear_lines', 'long_thrust'] },
      hades: { style: 'strike', steps: [1, 4], fx: ['bident_sweep', 'soul_wisps'] },
      poseidon: { style: 'strike', steps: [1, 4], fx: ['trident_jab', 'water_arc'] },
      zeus: { style: 'cast', steps: [1, 2, 1, 2], fx: ['bolt_down', 'hand_glow'] },
    },
  };

  /* §2.4-§2.5: the first-open pointer tutorials (G.UI.tutorial renders them). Each step: {target: CSS selector inside the screen,
   * text (<= 2 short sentences, <= 160 characters), alt?: {target, text} used when target matches nothing}. A step whose target
   * (and alt) matches nothing is skipped. Flags: save.tut[id] (true wins on merge). */
  const TUTORIALS = {
    sky: [
      { target: '.sky-intro', text: 'This is the Sky of the Fallen. Every hero you meet on the road is remembered here.' },
      { target: '.const:not(.unmet):not(.loom)', text: 'Each star picture is a hero you have met. Tap it to see their weapons, their ULTIMATE and their best runs.' },
      { target: '.const.unmet:not(.loom)', text: 'Faint stars are rivals you have not met. Beat them on the road and their stars light up.',
        alt: { target: '.const.loom', text: 'You get these at Summon, with Fate Threads.' } },
      { target: '.records', text: 'Your highest stage and farthest run live here. Your fallen also fill the Offering Bowl while you are away.' },
    ],
    loom: [
      { target: '[data-action="pull1"]', text: 'Weave to summon a new hero or a relic. Your first weave is free.' },
      { target: '.g-pill[data-cur="thread"]', text: 'Fate Threads drop on the road and from every boss. 50 is one weave, 200 buys five.' },
      { target: '[data-action="odds"]', text: 'Every item\u2019s chance is listed here.' },
    ],
    upgrade: [
      { target: '[data-action="train-atk"]', text: 'Spend drachmae to train this hero\u2019s ATTACK, SPECIAL and ULTIMATE.', place: 'below' },
      { target: '.tr-strip', text: 'Every hero trains separately. Pick one here.' },
      { target: '[data-action="hub-tab"][data-tab="temple"]', text: 'The Temple holds upgrades for every hero.' },
    ],
  };
  // §2.5: which screen opens each tutorial the first time it is shown (the hub's (i) replays it with force: true)
  const TUTORIAL_SCREENS = { sky: 'sky', loom: 'loom', upgrade: 'train' };
  /* §2.5 overlay look (ui.js): dim, hole padding/radius, hand size, bob, slide, ring pulse, bubble. */
  const TUTORIAL_STYLE = {
    dim: 'rgba(16,10,24,0.62)', holePad: 8, holeR: 14,
    handPx: 44, bobPx: 6, bobHz: 1.4, slideMs: 280, rings: 2, ringSec: 1.2, ringColor: '#FFC83D', tipNearPx: 24,
    bubble: { bg: '#FFF7E6', borderPx: 3, radius: 16, maxW: 320, sideGap: 16, safeInset: 12, fontPx: 16, lineH: 1.3, counterPx: 13 },
    sound: 'tut_step',
  };

  /* §2.1-§2.4, §6.4: interface text for the cleaner title, the hubs, the Sky and the aim tip. */
  const UI_TEXT = {
    run: 'RUN', runAgain: 'Run Again',
    character: 'CHARACTER', summon: 'SUMMON', upgrade: 'UPGRADE', settings: 'Settings', back: 'Back', info: 'How this works',
    hubs: { character: ['Heroes', 'Collection', 'Sky'], upgrade: ['Training', 'Temple'] },
    hubTabs: { character: ['loadout', 'collection', 'sky'], upgrade: ['train', 'temple'] },
    hubTitles: { character: 'CHARACTER', upgrade: 'UPGRADE', loom: 'SUMMON' },
    skyIntro: 'Every rival you meet rises here as stars. Tap one to see who they are.',
    aimTip: 'Hold ATTACK and slide sideways to aim.', aimTipKeys: 'Hold J and press U for the sky, H for the road.',
    /* BOSSES2 PC: the two kinds of target (B7.6, B7.7) */
    layers: {
      ground: 'ROAD', air: 'SKY', roadOnly: 'Hits the road only!',
      flyer: { title: 'Enemy in the sky!', lines: ['A throw hits the road or the sky, never both.', 'Hold ATTACK and slide up to throw at the sky.'],
               linesBoth: ['A throw hits the road or the sky, never both.', 'Slide up on ATTACK or SPECIAL to throw at the sky.'],      // for a hero whose SPECIAL can fly
               keys: ['A throw hits the road or the sky, never both.', 'Hold J and press U to throw at the sky.'], showSec: 6, seenSec: 3 },
    },
    /* BOSSES2 PC: the pause screen's cards and their panel (C5) */
    pause: {
      title: 'Paused', groups: { attack: 'ATTACK', special: 'SPECIAL', ultimate: 'ULTIMATE', passive: 'Passives', blessing: 'Blessings', team: 'Team' },
      noBlessings: 'No blessings yet. Level up to be offered some.', noTeam: 'Nobody runs with you yet. Beat a rival and they join you.',
      close: 'Close', what: 'What it does', have: 'Your level adds', level: 'Level {n} of {max}', topLevel: 'Top level.', nextLevel: 'Next level: {text}',
      evolveAt: 'At top level with {blessing}: becomes {name}.', evolveNow: 'With {blessing} it becomes {name}.', evolved: 'Best form',
      use: { attack: 'Tap or hold ATTACK. Ready every {n} seconds.', attackFast: 'Tap or hold ATTACK. Very fast.', special: 'Tap SPECIAL. Ready again after {n} seconds.',
             ultimate: 'Tap ULTIMATE when it glows. Fills in about {n} seconds. Every kill fills it a little.', passive: 'Works by itself.', blessing: 'Always on.', team: 'No button needed. Each hit is {n}% as strong as yours.',
             attackOne: 'Tap or hold ATTACK. Ready every second.' },
      teamDoes: 'Fights beside you with {weapon}.',
      hits: { aim: 'Hits the road or the sky, one at a time.', aimAttack: 'Slide up on ATTACK for the sky.', aimSpecial: 'Slide up on SPECIAL for the sky.', ground: 'Hits the road only.', both: 'Hits both the road and the sky.' },
      trained: 'Trained {n} of {max}: {text}.', untrained: 'Not trained yet.', special: 'SPECIAL', passive: 'Passive', blessingOf: 'Blessing', team: 'On your team',
    },
    tut: { next: 'Next', done: 'Got it', skip: 'Skip', step: '{n} / {of}' },
    // PLAYTEST2 §2, §3.3, §4.3, §5.3, §6
    home: 'HOME',
    firstJoin: '{NAME} fights beside you now.',
    revealSkip: 'Skip all', revealTap: 'Tap to continue',
    bossN: 'BOSS {n}', bossNamed: 'BOSS {n} \u00b7 {NAME}', bossStep: '{hp}% more health, hits {dmg}% harder',
    ctlHint: { touch: 'Drag or tap to move. Swipe sideways to dash. Swipe up to JUMP.', keys: 'Arrows / WASD, drag or click to move. Shift to dash. I to jump.' },
    // PLAYTEST3 C2.5: the progress card
    stageLine: 'STAGE {n} \u00b7 {biome}', bossFight: 'BOSS {n} - {NAME}', finalFight: 'FINAL BOSS - {NAME}',
    // PLAYTEST3 C7: the results screens, by RunResult.end (quit keeps its own texts). {NAME} = the final boss's name in capitals;
    // the lines under final_loss and world_clear are WORLDS[..].text.loss / .clear
    results: {
      road_out: { title: 'THE RACE GOES ON', line: '{runner} fell to {killer} at {distance} m.' },
      boss_out: { title: 'THE RACE GOES ON', line: '{runner} fell to {killer} at {distance} m.' },
      final_loss: { title: 'DEFEATED BY {NAME}', hpLeft: '{n}% health left' },
      world_clear: { title: 'WORLD CLEARED', soon: 'Coming soon' },
      ranAs: 'You ran as', heartsLost: 'Hearts lost', heartsLeft: 'Hearts left', time: 'Time',
    },
    // WORLDS D.7: the world chip and sheet, the start banner, the story panels (WORLDS[..].story) and the ending. {NAME} in locked: the
    // boss's name as written; in banner: the world's name in capitals
    worlds: { chip: 'WORLD {n}', sheetTitle: 'Choose your road', locked: 'Beat {NAME} to open', cleared: 'Cleared {n} times', clearedOnce: 'Cleared once', best: 'Best {time}', fresh: 'NEW', chosen: 'Chosen',
      banner: 'WORLD {n}: {NAME}', chooseRoad: 'CHOOSE A ROAD', endingTitle: 'THE ROAD IS RUN', continue: 'CONTINUE',
      panels: {
        world_underworld: 'Ares has fallen. Below his gate the dead keep their own road, and Hades keeps the dead.',
        world_ocean: 'The dead let you pass. Poseidon has split the sea and laid a dry road down the middle.',
        world_olympus: 'The sea closes behind you. Only the mountain is left, and Zeus is waiting on the top step.',
        thunder_falls: 'The thunder stops. For the first time, Zeus looks up at someone.',
        heroes_rest: 'Every hero who ran this road sits down on the marble. Nobody argues about who was first.',
        road_run: 'The first mortal to reach the top becomes a god. The road stays open, for anyone quick enough.',
      } },
    // RESUME: the title while a run waits
    resume: { go: 'CONTINUE', line: '{name}, stage {n} of {of}', lineW: '{name}, world {w}, stage {n}', title: 'Your run is waiting', carry: 'CARRY ON', fresh: 'START A NEW RUN', keeps: 'You keep: {n} drachmae and {t} Fate Threads.', keeps0: 'You keep: {n} drachmae.', loses: 'You lose: your place on the road, your level, your cards and your team.',
      endTitle: 'Stop here?', said: 'Continue your run. {line}, {hearts}', state: '{hearts}, level {l}', heart: '1 heart', hearts: '{n} hearts', leave: 'LEAVE, KEEP THIS RUN', leaveSub: 'Carry on later from the first screen.', end: 'END THIS RUN', endSub: 'You keep what you earned. The run is over.', back: 'BACK', lost: 'That run could not be opened again. You keep its {n} drachmae.' },
    // PLAYTEST2 items 11 and 13
    stageN: 'STAGE {n}', bossesBeaten: 'Bosses beaten', healedLine: 'Health restored: {n}', healthLabel: 'Health',
    finalTip: 'If he beats you, the run ends.',
    healthTip: 'Beating a boss restores health. Fallen enemies sometimes drop ambrosia.',
    roadJump: { touch: 'Swipe up to JUMP', keys: 'Press I to JUMP' },
    loomNews: 'New: {names} + {n} more',
    loomFooter: 'Fate Threads drop on the road: 50 a weave',
    collectionLink: 'Collection \u203A',
    more: 'More',
    a2hsToast: 'Tip: Share \u2192 Add to Home Screen to play full screen.',
    a2hsHelp: 'Add to Home Screen: in Safari tap Share, then \u201CAdd to Home Screen\u201D. The game opens full screen, like an app.',
    a2hsAfterVisits: 3, a2hsDelaySec: 2,
    settingsRows: { shortTurnings: 'Short boss endings', shortTurningsHint: 'Skip ahead as soon as a boss falls', swipeDash: 'Swipe to dash and jump', ultAnim: 'Ultimate animations', replayTips: 'Replay tips', replayTipsDone: 'Tips will show again', version: 'Version {v}' },
    titleLayout: { h1TopPx: 72, runH: 64, runMaxW: 366, rowH: 64, rowGap: 10, iconPx: 26, labelPx: 14, bottomGap: 16, minGapPx: 6 },
    setCircle: { sizePx: 44, insetPx: 12, bg: 'rgba(26,16,32,0.45)', bgPressed: 'rgba(26,16,32,0.65)', border: 'rgba(255,255,255,0.35)',
                 gearPx: 22, gearOpacity: 0.9, pressScale: 0.92, backLeftPx: 64,
                 screens: ['title', 'loadout', 'collection', 'sky', 'loom', 'train', 'temple'] },
    menu: { columnMax: 420, sidePad: 16, cardR: 18, cardBorder: 3, btnH: 52, primaryH: 60, minTextPx: 13, tabH: 40 },
  };

  /* ------------------------------------------------------------------ */
  /* Audio (DESIGN §13)                                                  */
  /* ------------------------------------------------------------------ */
  const AUDIO = {
    buses: { master: 0.8, music: 0.35, sfx: 0.6 },
    compressor: { threshold: -18, ratio: 4 },
    maxVoices: 24,
    mergeMs: 40,
    pitchJitter: 0.05,
    coinStep: { windowMs: 400, maxSemitones: 12 },
    hurtDuckMs: 60,
    evolvedSemitones: 3,
    borrowedSemitones: 5,
    bossRiderSemitones: RIDER_SOUND_SHIFT, bossRiderLowpass: 1500,
    telegraphMinDamage: 15,
    rateLimitMs: { atk_vrykolakas: 1500, atk_khalkeos: 300, default: 250 },
    bowMinGapSec: 0.06,
    lowHpHeartbeatSec: 0.8,
  };

  const MUSIC = {
    lookaheadSec: 0.1, timerMs: 25,
    rootMidi: 50,   // D3
    modes: {
      phrygianDominant: [0, 1, 4, 5, 7, 8, 10],   // D E♭ F♯ G A B♭ C
      dorian: [0, 2, 3, 5, 7, 9, 10],
    },
    layers: { drum: { hz: 60, steps: 16 }, drone: { midi: 38, detuneCents: 7, lowpass: 400 }, lead: { bandpass: 1200, vibratoHz: 5 }, pulse: { hz: 45 } },
    tracks: {
      title:    { id: 'title',    mode: 'dorian', bpm: 84, layers: ['drone', 'lyre'] },
      run:      { id: 'run',      mode: 'phrygianDominant', bpm: 120, bpmPerLeg: 3, bpmCap: 150, layers: ['drum', 'drone', 'lyre', 'pulse'], leadWhenEnemiesOver: 25 },
      boss:     { id: 'boss',     mode: 'phrygianDominant', bpmMult: 1, drums: 'double', hornEveryBar: true, leadOctave: 1, airborneDrums: 'half', airborneDroneSemitones: 7 },
      betrayal: { id: 'betrayal', mode: 'phrygianDominant', layers: ['drone'], falling: true },
      results:  { id: 'results',  mode: 'dorian', bpm: 72, layers: ['lyre'] },
    },
    // 6 pre-written 4-bar lead motifs: scale degrees (0-based, may exceed 6 for the next octave), null = rest, 8 steps per bar
    leadMotifs: [
      [0, null, 2, 1, 0, null, 4, null, 3, 2, 1, null, 0, null, null, null, 4, null, 5, 4, 3, null, 2, null, 1, 2, 1, 0, null, null, null, null],
      [4, 4, 5, null, 4, 2, null, null, 1, 2, 4, null, 2, 1, 0, null, 0, null, 1, 2, 4, null, 5, 7, 6, null, 5, 4, 2, null, null, null],
      [7, null, 6, 5, 4, null, 2, 1, 2, null, 4, null, 1, null, 0, null, 0, 1, 2, 4, 5, null, 4, 2, 4, null, 2, 1, 0, null, null, null],
      [0, 1, 0, null, 2, 1, 2, null, 4, 2, 4, null, 5, null, 4, null, 2, null, 1, null, 0, null, 1, 2, 0, null, null, null, null, null, null, null],
      [2, null, 2, 4, 5, null, 4, 2, 1, null, 0, null, 1, 2, null, null, 4, null, 4, 5, 7, null, 5, 4, 2, 1, 0, null, null, null, null, null],
      [4, null, null, 2, 4, null, 5, null, 4, 2, 1, 0, 1, null, null, null, 0, null, 2, null, 4, null, 2, null, 1, null, 0, null, null, null, null, null],
    ],
  };

  /* Every sound name the game may ask G.SFX.play() for (DESIGN §13.2-§13.5) */
  const GENERAL_SOUNDS = ['hit', 'enemy_die', 'elite_die', 'coin', 'xp', 'level_up', 'hurt', 'heal', 'boss_warn', 'boss_defeated',
    'betrayal', 'runner_die', 'run_over', 'ui_click', 'ui_buy', 'ui_deny', 'storm', 'telegraph', 'phase_change', 'surge',
    'shade_rise', 'card_slam', 'pig_pop', 'boss_intro', 'pickup'];
  const DRAGON_SOUNDS = ['dragon_roar', 'dragon_fire', 'dragon_wings', 'dragon_tail', 'dragon_land'];
  /* RESTYLE §5.1: hit, impact and heart sounds (all synthesised by audio.js) */
  const RESTYLE_SOUNDS = ['hit_light', 'hit_heavy', 'hit_crit', 'hit_boss', 'hit_boss_big', 'hit_special', 'hit_dot_burn', 'hit_dot_poison',
    'hit_ally', 'hurt_heavy', 'block', 'dodge', 'knock', 'slam_land', 'puff', 'ult_cast', 'boss_intro_slam', 'finisher',
    'heart_lose', 'heart_fly', 'heart_thump', 'heart_crack', 'heart_shatter', 'game_over_toll'];
  /* DUEL §3.10 and §2.2: duel and stare-down sounds; §4.7: the Loom's sounds (all synthesised by audio.js) */
  const DUEL_SOUNDS = ['stare_sting', 'stare_slam', 'stare_glint', 'stare_whoosh', 'combo_swish', 'combo_final', 'clash', 'dash',
    'perfect_dodge', 'poise_break', 'opening', 'boss_swing', 'boss_strike_hit', 'interrupt', 'final_blow', 'footstep', 'armor_clank', 'clash_cue'];
  const GACHA_SOUNDS = ['loom_spin', 'thread_drop', 'urn_shake', 'urn_burst', 'reveal_common', 'reveal_rare', 'reveal_epic', 'reveal_legendary',
    'dupe_convert', 'ui_pull'];
  /* GODS §4.7: the heart runner's sounds (heart_fly already exists and is reused) */
  const HEART_RUNNER_SOUNDS = ['fox_appear', 'fox_yip', 'fox_escape', 'heart_regain'];
  /* ECONOMY §1.3, §7.1: thread pickups (fate_pickup takes a `pitch` option), the boss skein, a training level, a mastered track */
  const ECON_SOUNDS = ['fate_pickup', 'fate_skein', 'hero_train', 'hero_max'];
  /* PLAYTEST1 §7.4: the ultimate wind-up (G.SFX.play('ult_windup', {runnerId}) picks ULT_ANIM.runners[id].sound as its tag), the
   * aim lock tick, the aim-on click and the tutorial step (an alias of ui_click; PLAYTEST1's "ui_tick" means ui_click). */
  const PT1_SOUNDS = ['ult_windup', 'aim_lock', 'aim_on', 'tut_step'];
  /* PLAYTEST2 §11: the tap marker (very soft, -14 dB), the summoned model rising, a rarity star popping, the boss tag (n >= 2);
   * items 11 and 13: the boss heal, the ambrosia sip, take-off, landing, and the warning hum of a low (blue) attack */
  const PT2_SOUNDS = ['tap_move', 'reveal_rise', 'reveal_star', 'boss_escalate', 'heal_boss', 'heal_pickup', 'jump', 'land', 'wave_low'];
  /* PLAYTEST3 C6: the resurrection and its boom, the bosses' kill animations, the final boss's victory, the gate and the portal
   * (mount_war_hounds and the atk_ names come from MOUNTS and BOSSES below) */
  const PT3_SOUNDS = ['resurrect_rise', 'resurrect_boom'].concat(BOSS_ORDER.map(id => 'kill_' + id),
    ['defeat_strike', 'portal_open', 'portal_enter', 'portal_die', 'gate_open', 'gate_shut', 'world_clear', 'glass_shatter']);
  /* WORLDS C.5: the three new defeats and the arrival (the atk_ and mount_ names come from BOSSES and MOUNTS) */
  const W24_SOUNDS = ['defeat_hades', 'defeat_poseidon', 'defeat_zeus', 'portal_arrive'];
  /* TUTORIAL C.5: the prologue: a passed step, a wrong answer, Zeus's last bolt, the fall's wind, a piece of gear lost, the landing */
  const PRO_SOUNDS = ['pro_ok', 'pro_retry', 'pro_strike', 'pro_fall', 'pro_gear', 'pro_land'];
  // ONE MORE RUN: a rank of the kill streak, the surge's horn and its end, a new best on the road
  const ROAD_SOUNDS = ['streak_up', 'surge_horn', 'surge_break', 'new_best'];
  /* BOSSES2 PA: the duel scenes: the hand pulled away, a beaten rival rising and landing in the team, a mount called, Ares's shield
   * on the road, Hades gone, the sea over the road, the sky gone black */
  const B2_SOUNDS = ['betray_turn', 'join_rise', 'join_land', 'mount_call', 'shield_drop', 'helm_vanish', 'sea_rise', 'sky_black'];
  const SOUNDS = (function buildSounds() {
    const s = GENERAL_SOUNDS.slice().concat(DRAGON_SOUNDS, RESTYLE_SOUNDS, DUEL_SOUNDS, GACHA_SOUNDS, HEART_RUNNER_SOUNDS, ECON_SOUNDS, PT1_SOUNDS, PT2_SOUNDS, PT3_SOUNDS, W24_SOUNDS, PRO_SOUNDS, B2_SOUNDS, ROAD_SOUNDS);
    for (const id of WEAPON_ORDER) s.push('fire_' + id);
    for (const id of RUNNER_ORDER) s.push('ability_' + id);
    for (const id of RUNNER_ORDER) if (id !== FIRST_RUNNER && RUNNERS[id].betrayMove) s.push('betray_' + id);   // GODS §1.1: none for gacha-only
    for (const e of ENEMY_DEFS) s.push('atk_' + e.id);
    s.push('atk_siren_song');
    for (const bid of BOSS_ORDER.concat(FINAL_BOSSES)) for (const aid in BOSSES[bid].attacks) {
      const snd = BOSSES[bid].attacks[aid].sound;
      if (s.indexOf(snd) < 0) s.push(snd);
    }
    for (const mid in MOUNTS) if (s.indexOf(MOUNTS[mid].voice) < 0) s.push(MOUNTS[mid].voice);
    return s;
  })();

  /* ------------------------------------------------------------------ */
  /* Look and feel (DESIGN §12, §14)                                     */
  /* ------------------------------------------------------------------ */
  const FONTS = {
    title: 'Cinzel', body: 'Alegreya Sans',
    titleStack: "'Cinzel', serif", bodyStack: "'Alegreya Sans', sans-serif",
    hud: 'Lilita One', hudStack: "'Lilita One', 'Arial Black', sans-serif",   // RESTYLE §4.3: HUD and buttons
    href: 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;700;800&family=Cinzel:wght@500;700;900&family=Lilita+One&display=swap',
  };

  const PALETTE = {
    bronze: '#E0A040', bronzeMid: '#C9862B', bronzeShadow: '#8A5A1E', heroHighlight: '#F2C46D',
    bone: '#D9D2BC', boneShadow: '#9E957C', graveFlesh: '#7A8C6E', nightHorse: '#2A2433', hound: '#1E1A22',
    unicornCoat: '#C9C3D6', unicornMane: '#6E6488', monsterScale: '#3E5A3A', serpent: '#2E4A2A', verdigris: '#4F8A7A',
    harpyFeather: '#4B3F5C',
    thrallTint: '#2A2433', thrallDarken: 0.35, aura: '#1A1420', auraAlphaMin: 0.35, auraAlphaMax: 0.55,
    soulfire: '#5CF2D6',
    enemyShot: '#FF3D7F', enemyShotCore: '#FFFFFF',
    hazardFill: '#7A1F4A', hazardAlpha: 0.5, hazardEdge: '#FF3D7F',
    telegraph: '#FF3B3B', telegraphFill: 0.30, telegraphStroke: 0.9,
    safeChevron: '#6BE36B',
    edgeChevron: '#FF3D7F', edgeChevronSize: 24, edgeChevronLead: 0.8,
    coin: '#FFD54A', coinRim: '#B8860B', mergedCoinRim: '#D8D8E0',
    xpSmall: '#4DA3FF', xpMedium: '#9CCBFF', xpLarge: '#FFFFFF',
    fateThread: '#FFD66B',
    spirit: '#FFE9A8', spiritAlphaMin: 0.45, spiritAlphaMax: 0.6,
    pig: '#F4A6B8',
    ink: '#120C10', outline: 2, shadow: 'rgba(0,0,0,0.25)', rim: 1.5,
    blackFigure: '#1A1A1A', terracotta: '#D2652D',
    dragonFire: '#FF3D7F', dragonFireCore: '#FFFFFF', dragonSparks: '#5CF2D6',
    damageNormal: '#FFFFFF', damageCrit: '#FFD54A', damageTaken: '#FF3D7F',
    lowHpVignette: '#E23B3B',
  };

  const UI = {
    panel: '#1A1220', panelAlpha: 0.92, text: '#F5ECD9', accent: '#E0A040', good: '#6BE36B', bad: '#E23B3B',
    border: 2,
    hpBar: '#E23B3B', hpBack: '#3A1E1E', xpBar: '#4DA3FF', legBar: '#C9862B',
    bossBar: '#5CF2D6', bossBack: '#12302C',
    stripTop: 56, stripBottom: 120, overlayTop: 48,
    stripsBelowWidth: 600,          // DEPRECATED (RESTYLE §4.3): unused, the HUD is always overlaid (full bleed, no strips)
    chainMax: 6,
    cardPhone: { w: 340, h: 96, gap: 12 }, cardDesktop: { w: 220, h: 300 },
    handoffCardW: 400,
    damageNumbers: { max: 40, rise: 40, sec: 0.6 },
    hudPollHz: 10,
  };

  // DUEL §4.5: + the Loom, the collection and the pre-run loadout picker (js/gacha.js builds them; boss_intro is now the stare-down)
  const SCREENS = ['title', 'story', 'run', 'levelup', 'boss_intro', 'handoff', 'pause', 'results', 'temple', 'sky', 'settings', 'offline',
    'loom', 'collection', 'loadout', 'train'];   // ECONOMY §7.1: + the Training Grounds

  /* ================================================================== ONE MORE RUN: on the road (core.js, ui.js) */
  /* STREAK: +1 for every credited kill. A hit that takes health or a lost heart ends it, and so do windowSec without a kill while a foe that
   * can be killed is in reach. Duels, scenes, cards and pause freeze it. A rank fills the ULTIMATE a little; it never pays drachmae. */
  const STREAK = {
    windowSec: 2.5,
    foeRange: 400,                            // units: 40 m
    onHit: 'break',                           // 'break' | 'tier' (one rank down) | 'halve' | 'none'
    showFrom: 10,                             // the counter appears at this many kills
    tiers: [25, 50, 100, 200, 300],
    names: ['KILL STREAK', 'BRAVE', 'MIGHTY', 'HEROIC', 'GODLIKE', 'OLYMPIAN'],
    ult: [0, 0.04, 0.06, 0.08, 0.12, 0.16],   // share of the ULTIMATE bar when a rank is reached
    more: { every: 100, ult: 0.08 },          // past the last rank every further hundred kills is a rank again: OLYMPIAN II, III, ...
    colors: ['#FFF4D6', '#FFE45E', '#FFB02E', '#FF7A2E', '#FF4FA3', '#D9A6FF'],
    pitch: [1, 1, 1.335, 1.498, 2, 2.67],     // of the two lyre notes: D, D, G, A, D, G
    wordFrom: 2, wordSec: 0.9, wordSize: 1.8, // from this rank on the name stands over the hero
    broken: { from: 25, sec: 1.2, text: 'BROKEN', color: '#B9B2C4' },
    tip: 'A hit ends a streak.',
  };
  /* BEST_MARK: the furthest place reached on this world's road, until the world is cleared. Metres are road metres: a duel adds none. */
  const BEST_MARK = {
    minMetres: 300, showWithin: 1000,
    farFade: [200, 240], lineLen: 2.2, postLat: [288, 522], postH: 236, clothBottom: 190,
    cloth: 'YOUR BEST', clothPast: 'NEW BEST!', banner: 'NEW BEST!',
    left: '{n} m to your best', duel: 'Win this: new best', past: 'NEW BEST +{n} m',
  };
  /* SURGE: the standard-bearer in every surge. Fell him and every common foe on the road falls with him; the next surge carries the next number. */
  const SURGE = {
    bearer: true,
    foe: 'spartos',                           // worldForm() turns it into this world's own foe
    mult: [2.0, 2.6, 3.2, 3.8, 4.4],          // spawn budget during a surge of strength 1 to 5 (strength 1 = SPAWN.surgeMult). A bigger horde brings no more experience than one of strength 1
    hpMult: [1.0, 1.15, 1.3, 1.45, 1.6],      // on top of a grave-touched foe's x4
    speedMult: 0.6, sizeMult: 1.15, lead: 1.2,
    xpMult: 0.3,                              // of a grave-touched foe's gem. He comes at every surge: with the whole gem, an urn and ambrosia a strong player lost a third fewer hearts than before
    line: { r: 900, speed: 1400 },            // the wave: every common foe within r falls, at this many units a second
    purse: [6, 8, 10, 12, 14],                // drachmae x coinScale x the world's pay
    numerals: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'],
    flag: { x: 12, h: 150, w: 62, clothH: 48 },
    breakText: 'THE LINE BREAKS!', wordSec: 1.2, wordSize: 1.7, wordColor: '#FFC83D',
    tip: 'Beat the one with the flag: the others fall too.', tipAt: 2.2,
  };
  /* MARCH: the road between the bosses (ROADPLAN.md; core.js, the block "ROAD"). on: false = the road without it, step for step. */
  const MARCH = {
    on: true,                       // (tests: __GAME_DEBUG.march({ on: false }), or G.DATA.MARCH.on = false before the run)
    loose: 0.35,                    // share of the points that still trickles in between waves (surges: 1; ambush: looseAmbush)
    looseAmbush: 0.75,
    waveSec: [9.0, 8.4, { a: 6.8, b: 6.0 }, 7.9, 7.2, 8.6],   // a wave is worth this many seconds of the road's points. Index 0 = first run ever, else the stage
    appr: 6.2, firstBuy: 8.3,       // s from buying a walker to its contact; s into a stage before the first foe is bought
    letIn: 1.5, maxFoes: 20, maxRoad: 36, drip: 0.6,        // a wave comes in over letIn s; with maxFoes of its own, or maxRoad on the road in all, the rest goes into the trickle, at drip x the road's points a second
    fastMax: 200, dearest: 0.9,     // behind stones only kinds up to fastMax u/s; a kind may cost at most this share of what the wave has left
    waveK: { olympus: 0.85 },       // x waveSec in that world. With the next line: what the capped archers and riders leave over buys guards, and those pay more, so the crowds are worth a little less
    alone: { olympus: 1 },          // how many of each kind that comes without a pack (centaur, pegasos, monokeros, khalkeos) may be on the road at once in that world: beside a whole crowd, two or three archers left no lane to go to (they stood there together twice as long as on the old road)
    cardWait: 3.3,                  // cards wait while a row, wall or banner is due within this many s, and until 1 s after a banner's end
    /* Contact in seconds at the stage's speed. waves: [s, rows of stones 2 s before it]. surge: contact (begins appr before). course: [first row, end].
     * gift, hazard: the moment startEvent is called. b: banner B, [go, over]. quiet: a small wave more in the longest stretch without one; it takes a third of the wave before and of the wave after (so nothing else changes). stone: one row of stones with coins in its open lane, where a strong hero has cleared the road early. wall: the last low wall (null = none). len, warn: the stage and its warning. */
    sheet: {
      first: { len: 83, warn: 71, waves: [[14.5, 0], [19.9, 0], [37, 0], [42.4, 0], [48.5, 1], [63.2, 0]], surge: [51.2], course: [23.4, 31.8], gift: [31.5, 54], hazard: null, b: [72.9, 76.1], wall: 78.2 },
      '1a': { len: 117, warn: 104, waves: [[14.5, 0], [19.9, 0], [38, 0], [47.7, 1], [63.2, 1], [69, 0], [76, 0], [84, 1], [91.5, 1]], surge: [51.2, 96.2], course: [23.4, 33.8], gift: [33.3, 69], hazard: null, b: [106.2, 109.4], wall: 111.5 },
      '1b': { len: 117, warn: 104, waves: [[14.5, 0], [32, 0], [38, 0], [45, 1], [63.2, 1], [69, 0], [79, 1], [85, 0], [91.5, 1]], surge: [51.2, 96.2], course: [18, 28.4], gift: [28, 63], hazard: null, b: [106.2, 109.4], wall: 111.5 },
      '2a': { len: 128, warn: 116, waves: [[14.5, 0], [19.9, 0], [41, 0], [48.9, 1], [63.2, 1], [79.3, 0], [87, 2], [92.5, 1], [109, 0]], surge: [51.2, 96.2], course: [23.4, 35.4], gift: [34.8, 99], hazard: 64, b: [117.7, 120.9], wall: 123.0 },
      '2b': { len: 128, warn: 116, waves: [[14.5, 0], [33.5, 0], [39.5, 0], [46.4, 1], [62, 0], [70, 1], [87, 0], [92.5, 1], [108.2, 1], [113.6, 0]], surge: [51.2, 96.2], course: [18, 30], gift: [29.5, 53.4], hazard: 71, b: [117.7, 120.9], wall: 123.0 },
      '3a': { len: 138, warn: 127, waves: [[14.5, 0], [19.9, 0], [43.5, 0], [63.2, 1], [78, 0], [88.5, 2], [108, 0], [115.5, 2], [121.5, 0]], surge: [51.2, 96.2], course: [23.4, 39.6], gift: [39, 99], hazard: 62, quiet: 72, b: [128.4, 131.6], wall: 133.7 },
      '3b': { len: 138, warn: 127, waves: [[14.5, 0], [38, 0], [47.7, 1], [63.2, 1], [69, 0], [78, 2], [84, 0], [92.9, 2], [122, 1]], surge: [51.2, 96.2], course: [18, 34.2], gift: [33.6, 62], hazard: 104.5, quiet: 113, stone: 100.5, b: [128.4, 131.6], wall: 133.7 },
      '4a': { len: 148, warn: 137, waves: [[14.5, 0], [19.9, 0], [43.5, 0], [63.2, 1], [78, 0], [88.5, 2], [108, 0], [115.5, 2], [125.4, 2]], surge: [51.2, 96.2, 128.2], course: [23.4, 39.2], gift: [38.7, 99], hazard: 62, quiet: 72, b: [138.3, 141.5], wall: 143.6 },
      '4b': { len: 148, warn: 137, waves: [[14.5, 0], [38, 0], [47.7, 1], [63.2, 1], [69, 0], [78, 2], [84, 0], [92.9, 2], [122, 1]], surge: [51.2, 96.2, 128.2], course: [18, 33.8], gift: [33.3, 62], hazard: 104.5, quiet: 113, stone: 100.5, b: [138.3, 141.5], wall: 143.6 },
      '5a': { len: 157, warn: 146, waves: [[14.5, 0], [19.9, 0], [45.5, 0], [63.2, 1], [78, 0], [88.5, 2], [108, 0], [115.5, 2], [121, 0], [133.5, 2]], surge: [51.2, 96.2, 138.2], course: [23.4, 41], gift: [40.5, 99], hazard: 62, quiet: 72, b: [124.5, 127.7], wall: null },
      '5b': { len: 157, warn: 146, waves: [[14.5, 0], [40, 0], [49, 1], [63.2, 1], [69, 0], [78, 2], [84, 0], [92.9, 2], [121, 1], [133.5, 2]], surge: [51.2, 96.2, 138.2], course: [18, 35.6], gift: [35, 62], hazard: 104.5, quiet: 113, stone: 100.5, b: [124.5, 127.7], wall: null },
    },
    rows: { share: [0.03, 0.04, 0.06, 0.07, 0.08, 0.08],   // of his full health, per hit. Index 0 = first run ever
      course: [[3], [4], [5], [4, 2], [4, 2], [5, 2]],     // rows, then a low wall; two numbers = twice
      gap: [2.6, 2.4, 2.2, 1.9, 1.8, 1.8], wallGap: 3.2, afterWall: 2.2, farGap: 0.5,
      half: 4, edge: 4, push: 90, wallPush: 40, h: 30, wallH: 24, twoOpen: 0.25 },   // twoOpen: share of the rows with two lanes open
    /* Trails of coins; together they pay what the 500 m marks pay on the old road, times pay (he does not take them all).
     * n: coins of a trail that leads to a banner, more: of the others; step: u between two; lead: s before the banner's go that the last one lies; quiet: trails in the longest quiet stretches of a stage (every third of them hangs in the air), air: s of peace round them;
     * arc: how high the coins over a wall hang (he runs under them, he is 60 high; a jump goes up 58), arcStep: u between those; reachX, reachY, reachZ: how close is touched. */
    coins: { n: 6, more: 4, step: 60, lead: 0.85, quiet: 9, air: 1, arc: [80, 98, 80], arcStep: 26, reachX: 22, reachY: 30, reachZ: 66, pay: 1.2 },
    purse: { mortal_road: 1.03, underworld: 1.09, ocean: 1.16, olympus: 1.08 },      // x what a foe on the road drops, so that a run pays what it paid before (crowds are cheaper foes); road_pace.js M11
    text: { cracked: 'Rival\'s guard cracked' },   // once ever: after the first banner he breaks (save.tips.cloth)
    rival: { crack: 0.15, crackGod: 0.06,            // share of the first guard per banner: two = 30%, gods 12%
      prep: 210, wall: 62,                            // m before the end: ART.prepareBoss, so that his pictures are ready; the last wall
      lead: 600, far: 1250, awaySec: 3,
      banner: { a: 6.5, bWall: 5.3, b5: 124.5,        // go, s: A; B so long before the last wall; B in stage 5
        near: 130, end: 36, win: 3.2, winFirst: 4.0,  // u ahead of him at go and at the end; s from go to the end
        swing: 0.3, half: 34, ready: 0.05, lastReady: 0.42,            // s the swing takes; u beside its lane's middle in which it can be hit; s until ATTACK is ready then
        need: [2.2, 2.05, 2.45, 2.17, 2.21, 2.16], open: 0.35,   // health, in s behind it with ATTACK held: the first of his life, then stages 1 to 5 (from 3 on it swings twice, so there is less time); what the first throw is worth
        special: 0.8, ult: 1.5, early: 1,             // SPECIAL and ULTIMATE count from 1 s before go
        tap: 0.05, tapRate: 5, tapStore: 2, keep: 2, maxHit: 0.5,
        dodge: { stage: 3, at: 1.3, sec: 0.5 }, passSec: 0.5 },
      cloth: { deianira: '#4B3B9A', atalanta: '#C96A1E', medea: '#8E1B2C', circe: '#EFE3C8', penthesilea: '#1E3F7A', ariadne: '#D9A441',
        pandora: '#6B2348', orpheus: '#C9CED6', ares: '#9E2A2A', hades: '#2C2A33', poseidon: '#1F4E8C', zeus: '#F4D35E' } },
  };
  packIn(REVEAL.runners, 'reveal'); packIn(MARCH.rival.cloth, 'cloth');
  const SETTINGS_DEFAULTS = {
    sfx: 0.8, music: 0.7, shake: 'on', flashes: 'on', shortTurnings: false, autopilot: false, touchSens: 1.25, damageNumbers: true,
    autoFire: false,                // RESTYLE §3.2: "Auto-attack" (manual ATTACK/SPECIAL fire by themselves when a target is in range)
    swipeDash: true,                // DUEL §3.5, PLAYTEST2 item 13: "Swipe to dash and jump" (off: no flick dashes or jumps; double-tap and keys still work)
    ultAnim: true,                  // PLAYTEST1 §5.1: "Ultimate animations" (off: the instant ULTIMATE, as before)
  };
  const SETTINGS_OPTIONS = { shake: ['on', 'reduced', 'off'], flashes: ['on', 'reduced'] };

  const JUICE = {
    hitFlashSec: 0.06,              // sprite flash on a normal hit (RESTYLE §5 "Normal hit", "An enemy hits an ally")
    bossFlashSec: 0.08,             // boss flash on a hit
    // RESTYLE §5: shake offset (CSS px) = trauma^2 x perTrauma x shakeFactor(); trauma is clamped to 1 and decays at shake.decay/s
    perTrauma: 14,
    shake: { perTrauma: 14, decay: 1.6, hitTaken: 0.35, eliteKill: 0.2, bossSlam: 0.5, phaseChange: 0.5, crashLanding: 0.6, nemeanRoar: 0.4, regularKill: 0.02, killMax: 0.15, reduced: 0.5 },
    // Flood limits (RESTYLE §5). Trauma from the rows normalHit, heavyHit, crit, kill and bossHit comes out of a budget that
    // refills at regularTraumaPerSec (at most regularTraumaMax stored); when it is empty those hits add none.
    regularTraumaPerSec: 0.25, regularTraumaMax: 0.25,
    // No new hit-stop within hitstopCooldown s of the end of the last one, except the rows in hitstopCooldownExempt.
    hitstopCooldown: 0.15, hitstopCooldownExempt: ['specialFirst', 'ultCast', 'phase', 'finisher', 'comboFinal', 'clash', 'break', 'finalBlow'],
    hitstopCap: 0.2,                // R.hitstop = min(hitstopCap, max(R.hitstop, v)): hit-stops never add up
    critHitstopMinDmg: 40, critHitstopMinFrac: 0.10,   // crit hit-stop only if dmg >= 40 or >= 10% of the target's max HP
    thresholds: {
      normalTraumaMinDmg: 15,       // a normal hit adds trauma only when dmg >= 15
      heavyDmg: 25,                 // dmg >= 25 (or any knock) is a heavy hit
      slamShake: 0.3,               // a foes world.shake(v) with v >= 0.3 counts as a boss attack landing
      slamCircleR: 60,              // ... as does a telegraph onFire with a circle r >= 60, or any column/lane/band
    },
    // Hit-stop in SECONDS per RESTYLE §5 row (0 = none). thrallBreak and elite are kept for old readers.
    hitstop: {
      normalHit: 0, heavyHit: 0, crit: 0.025, kill: 0, eliteKill: 0.04, specialFirst: 0.05, bossHit: 0, bossBig: 0.07,
      ultCast: 0.08, runnerHurt: 0.04, block: 0.03, allyHit: 0, dodge: 0, knock: 0, bossSlam: 0, bossIntro: 0,
      phase: 0.12, finisher: 0.18, runnerDeath: 0, heart: 0,
      elite: 0.04, thrallBreak: 0.12,
      // DUEL §3.10 rows (combo = steps 1-3: the step's own hitstop, comboSteps; never adds up, cap hitstopCap)
      combo: 0.035, comboSteps: [0.035, 0.045, 0.05], comboFinal: 0.09, clash: 0.10, perfectDodge: 0, dash: 0, break: 0.12, opening: 0,
      bossStrikeHit: 0.06, bossWhoosh: 0, interrupt: 0.06, finalBlow: 0.18,
    },
    // Trauma added per row (clamped to 1). bossSlam is the default when foes' world.shake gave no value ("that value, or 0.45").
    trauma: {
      normalHit: 0.03, heavyHit: 0.08, crit: 0.08, kill: 0.02, killMax: 0.15, eliteKill: 0.20, specialFirst: 0.25,
      bossHit: 0.04, bossBig: 0.30, ultCast: 0.40, runnerHurt: 0.35, block: 0.15, allyHit: 0, dodge: 0, knock: 0,
      bossSlam: 0.45, bossIntro: 0.30, phase: 0.50, finisher: 0.70, runnerDeath: 0.60, heart: 0.50,
      // DUEL §3.10 (combo comes out of the regular trauma budget, like normalHit)
      combo: 0.05, comboFinal: 0.30, clash: 0.35, perfectDodge: 0, dash: 0, break: 0.45, opening: 0, bossStrikeHit: 0.45, bossWhoosh: 0,
      interrupt: 0.2, finalBlow: 0.70,
    },
    budgetedRows: ['normalHit', 'heavyHit', 'crit', 'kill', 'bossHit', 'combo'],
    // Zoom punch: the PEAK zoom Z per row (1 = none). Core calls zoomPunch(Z - 1, focusSx, focusSy), which does
    // R.zoomVel += (Z - 1) x punchVel against the CAMERA.zoomSpring (critically damped, Z clamped >= 1).
    // bossIntro and finisher are held shapes: Z goes to the value and eases back to 1 over introSec / finisherSec.
    zoom: {
      punchVel: 14,
      eliteKill: 1.03, specialFirst: 1.04, bossBig: 1.05, ultCast: 1.08, bossSlam: 1.02, bossIntro: 1.15, phase: 1.06,
      finisher: 1.12, runnerDeath: 1.06, turning: 1.12,
      introSec: 1.0, finisherSec: 0.6, turningSec: 1.0,   // turning: RESTYLE §2.5, Z 1 -> 1.12 over 0-1.0 s toward the boss
      // DUEL §3.10 (= CAMERA.duel): punches comboFinal (at the boss), clash (midpoint), perfectDodge (runner); held: break, finalBlow
      comboFinal: 1.04, clash: 1.05, perfectDodge: 1.05, break: 1.08, breakSec: 0.5, finalBlow: 1.20, finalBlowSec: 0.9,
    },
    // Full-screen flash alpha per row (0 = none). runnerHurt is a red edge vignette of that alpha for flashSec.runnerHurt s.
    flash: { ultCast: 0.35, runnerHurt: 0.3, phase: 0.3, finisher: 1.0, runnerDeath: 0.6, clash: 0.25, break: 0.3, bossStrikeHit: 0.3, finalBlow: 1.0 },
    flashSec: { ultCast: 0.25, runnerHurt: 0.3, phase: 0.25, finisher: 0.4, runnerDeath: 0.4, clash: 0.12, break: 0.2, bossStrikeHit: 0.3, finalBlow: 0.4 },
    flashColor: { ultCast: '#FFFFFF', runnerHurt: '#FF2E88', phase: '#FFFFFF', finisher: '#FFFFFF', runnerDeath: '#FFFFFF', clash: '#FFFFFF', break: '#FFFFFF', bossStrikeHit: '#FF2E88', finalBlow: '#FFFFFF' },
    // Slow-mo: sim time x mult for sec (real time). finisher stacks on top of the turning's own HANDOFF.slowmo 0.3.
    slow: { ultCast: { mult: 0.45, sec: 0.5 }, finisher: { mult: 0.25, sec: 0.4 }, runnerDeath: { mult: 0.4, sec: 0.8 },
            perfectDodge: { mult: 0.4, sec: 0.35 }, finalBlow: { mult: 0.2, sec: 0.6 } },
    // DUEL §3.10: what each duel row spawns and plays (the numbers are in the column tables above). bossFlashSec 0.08 on combo hits;
    // bossStrikeHit's flash is a red edge (like runnerHurt); 'slam' fx only when knock >= slamKnock.
    duelRows: {
      combo:         { fx: ['slash_arc', 'hit_spark'], sfx: ['combo_swish', 'hit_boss'], swishPitch: [1.0, 1.1, 1.2], bossFlash: 0.08, hitPoseOnStep: 3 },
      comboFinal:    { fx: ['impact', 'slash_arc', 'hit_spark', 'hit_spark'], sfx: ['combo_final'], zoomAt: 'boss', hitPose: true, knockBoss: 30, knockSec: 0.12 },
      clash:         { fx: ['clash_spark'], sfx: ['clash'], zoomAt: 'midpoint', runnerPose: 'guard', runnerPoseSec: 0.2, bossPose: 'clash' },
      perfectDodge:  { fx: ['perfect'], sfx: ['perfect_dodge'], zoomAt: 'runner', text: 'PERFECT!' },
      dash:          { fx: ['dash_trail'], sfx: ['dash'], afterimages: 3, afterimageAlpha: [0.6, 0.4, 0.2], afterimageGapMs: 50 },
      break:         { fx: ['break_stars', 'burst'], sfx: ['poise_break'], zoomAt: 'boss', text: 'BREAK!' },
      opening:       { fx: ['opening'], sfx: ['opening'] },
      bossStrikeHit: { fx: ['hurt'], fxIfKnock: 'slam', slamKnock: 150, sfx: ['boss_strike_hit', 'hurt_heavy'] },
      bossWhoosh:    { fx: [], sfx: ['boss_swing'] },
      interrupt:     { fx: ['impact'], sfx: ['interrupt'], text: 'INTERRUPTED!' },
      finalBlow:     { fx: ['impact', 'combo_ring'], sfx: ['final_blow', 'finisher', 'boss_defeated'], zoomAt: 'midpoint', runnerPose: 'victory' },
      armorHit:      { fx: [], sfx: ['armor_clank'], bossFlash: 0.08 },
      clashCue:      { fx: ['clash_cue'], sfx: ['clash_cue'] },
    },
    // Squash on hit (RESTYLE §5): e.sq spring toward {1,1}; on a hit imp = clamp(dmg / maxHp x impPerHpFrac, impMin, impMax),
    // sq.x = 1 + imp, sq.y = 1 - imp. The runner gets `runner` when hurt.
    squash: { k: 300, d: 18, impPerHpFrac: 3, impMin: 0.08, impMax: 0.25, runner: 0.15 },
    coinBurst: { speedMin: 120, speedMax: 220, angleMin: -150, angleMax: -30, gravity: 600, restitution: 0.4, bounces: 1, magnetAfter: 0.35 },
    soulWisp: { r: 32, sec: 0.2 },
    lowHp: { frac: 0.30, vignetteMax: 0.5, heartbeatSec: 0.8 },
    dustPuffsPerSec: [3, 5],
  };

  const TELEGRAPH = {
    color: '#FF3B3B', fill: 0.30, stroke: 0.9,
    low: { color: '#2FD4FF', chevron: '#FFFFFF' },   // PLAYTEST2 I13.4: attacks to JUMP (ripples and white up-chevrons, never red)
    shapes: ['circle', 'cone', 'stripe', 'lane', 'column', 'line', 'arc', 'band', 'bracket', 'path'],
    stripeWidth: 50,
    minSec: 0.6,
  };

  const PERF = {
    // PLAYTEST1 §4.3: on phones the DPR is picked once per session from a dprProbeSec probe on the title idle scene (median frame
    // cost <= dprProbeMs[0] -> dprProbeSteps[0], <= [1] -> [1], else [2]), saved in settings.perf.dpr (re-probed when VERSION
    // changes). In a run it may step down at most one notch, only at a leg boundary under a modal; never up mid-run.
    // The top phone step stays 1.5, not 2. PLAYTEST3 C4.2 asked for [2, 1.5, 1] and a duel cap of 2 unless a throttled test got worse;
    // it did (test/duel_core.js phoneperf and cache, repeated): median frame 33 ms instead of 16.7, p95 50 instead of 33, and 21
    // sprites re-rendered in a duel instead of 0. Crisp pickups come from their own size buckets (art_fx).
    // Fixer (verify6): in a run a slow phone steps down at once (two slow windows, or one > 2x phoneFrameMs), up to
    // maxRunStepDowns notches of phoneDprSteps.
    phoneDprFixed: true, duelPhoneDprCap: 1.5, dprProbeSec: 2.5, dprProbeMs: [9, 14], dprProbeSteps: [1.5, 1.5, 1], dprProbeRev: 2, dispCostShare: 0.3, maxRunStepDowns: 2,
    frameCostRing: 1200,
    dprCap: 2, phoneDpr: 1.5, phoneFrameMs: 18, phoneFrameWindowSec: 2,
    phoneDprSteps: [1.5, 1, 0.75],   // a slow phone steps down this ladder in a run (core perfTrack); [0] = phoneDpr
    fixedStep: 1 / 60, maxSteps: 5,
    glowMax: 40, dustMotes: 20,
    phoneWidth: 600,
    bossCacheMB: 24,
    tileWidth: 1024,
    parallax: [0, 0.05, 0.2, 0.5, 1.0, 1.3],
  };

  /* Save shape (CONTRACT §G.UI plus DESIGN §11.8) */
  const SAVE = {
    key: 'myth_chase_save_v1',
    version: 1,
    hostedPath: 'data/users/{id}/save',
    hostedEverySec: 20,
    localEveryChange: true,
  };
  /* ================================================================== ONE MORE RUN: between two runs (js/road.js, js/deeds.js, ui.js) */
  /* ROAD_MEMORY: what the road remembers. `on` switches each part off on its own. */
  const ROAD_MEMORY = {
    on: { deeds: true, forms: true, holds: true, guest: true, gift: true },
    /* DEEDS: three lanes, one open deed in each; a deed pays once ever, when a run is banked. NEVER change id, key, scope, n or coins of a row that
     * shipped: every device settles what was paid by this table. Add a row with a new id instead.
     * scope 'run': the best of one run. 'total': added up over runs; a total that opens takes over what the run that opened it did, up to headStart of n. */
    deeds: {
      lanes: 3, headStart: 0.5,
      list: [
        { id: 'slay_300', lane: 0, key: 'kills', scope: 'total', n: 300, coins: 60, text: 'Beat 300 enemies' },
        { id: 'wing_130', lane: 0, key: 'flying', scope: 'total', n: 130, coins: 120, text: 'Beat 130 flying enemies', short: '130 flying enemies' },
        { id: 'run_10k', lane: 0, key: 'metres', scope: 'total', n: 10000, coins: 150, text: 'Run 10,000 m' },
        { id: 'slay_3000', lane: 0, key: 'kills', scope: 'total', n: 3000, coins: 250, text: 'Beat 3,000 enemies', short: '3,000 enemies' },
        { id: 'gorgon_16', lane: 0, key: 'k_gorgon', scope: 'total', n: 16, coins: 300, text: 'Beat 16 gorgons', short: '16 gorgons' },
        { id: 'run_30k', lane: 0, key: 'metres', scope: 'total', n: 30000, coins: 350, text: 'Run 30,000 m' },
        { id: 'stage_2', lane: 1, key: 'stage', scope: 'run', n: 2, coins: 60, text: 'Reach stage 2' },
        { id: 'rival_1', lane: 1, key: 'bosses', scope: 'run', n: 1, coins: 100, text: 'Beat a rival' },
        { id: 'coins_700r', lane: 1, key: 'coins', scope: 'run', n: 700, coins: 120, text: 'Earn 700 drachmae in one run', short: ['700 drachmae in one run', 'Earn 700 in one run'] },
        { id: 'stage_4', lane: 1, key: 'stage', scope: 'run', n: 4, coins: 200, text: 'Reach stage 4' },
        { id: 'rival_2r', lane: 1, key: 'bosses', scope: 'run', n: 2, coins: 250, text: 'Beat 2 rivals in one run', short: '2 rivals, one run' },
        { id: 'fate_15r', lane: 1, key: 'threads', scope: 'run', n: 15, coins: 300, text: 'Pick up 15 Fate Threads in one run', short: ['Pick up 15 threads, one run', 'Get 15 threads, one run'] },
        { id: 'stage_5', lane: 1, key: 'stage', scope: 'run', n: 5, coins: 350, text: 'Reach stage 5' },
        { id: 'rival_3r', lane: 1, key: 'bosses', scope: 'run', n: 3, coins: 400, text: 'Beat 3 rivals in one run', short: '3 rivals, one run' },
        { id: 'jump_5', lane: 2, key: 'jumps', scope: 'total', n: 5, coins: 60, text: 'Jump 5 times' },
        { id: 'break_12', lane: 2, key: 'breaks', scope: 'total', n: 12, coins: 100, text: 'Get BREAK! on a rival 12 times', short: ['BREAK! a rival 12 times', '12 BREAK!s'] },
        { id: 'ult_20', lane: 2, key: 'ults', scope: 'total', n: 20, coins: 150, text: 'Use your ULTIMATE 20 times', short: ['Use ULTIMATE 20 times', '20 ULTIMATEs'] },
        { id: 'evo_1', lane: 2, key: 'evos', scope: 'total', n: 1, coins: 150, text: 'Get a best form', short: 'A best form' },
        { id: 'clean_900', lane: 2, key: 'cleanM', scope: 'run', n: 900, coins: 200, text: 'Run 900 m without being hit', short: '900 m without a hit' },
        { id: 'clash_5', lane: 2, key: 'clashes', scope: 'total', n: 5, coins: 200, text: 'Win 5 clashes', short: '5 clashes' },
        { id: 'wave_3', lane: 2, key: 'cleared', scope: 'total', n: 3, coins: 250, text: 'Jump over 3 blue waves', short: '3 blue waves' },
        { id: 'dodge_3', lane: 2, key: 'dodges', scope: 'total', n: 3, coins: 300, text: 'Make 3 PERFECT dodges', short: '3 PERFECT dodges' },
        { id: 'evo_4', lane: 2, key: 'evos', scope: 'total', n: 4, coins: 400, text: 'Get 4 best forms', short: '4 best forms' },
      ],
      // a lane that is done goes on with these for ever ('e:<k>'): row i belongs to lane i % 3, and every lap adds `add` to n, up to `laps` times
      endless: [
        { key: 'kills', scope: 'total', n: 4000, add: 250, coins: 500, laps: 12, text: 'Beat {n} enemies', short: '{n} enemies' },
        { key: 'bosses', scope: 'total', n: 7, add: 1, coins: 500, laps: 12, text: 'Beat {n} rivals' },
        { key: 'breaks', scope: 'total', n: 40, add: 4, coins: 500, laps: 12, text: 'Get BREAK! on a rival {n} times', short: ['BREAK! a rival {n} times', '{n} BREAK!s'] },
        { key: 'flying', scope: 'total', n: 300, add: 20, coins: 500, laps: 12, text: 'Beat {n} flying enemies', short: '{n} flying enemies' },
        { key: 'coins', scope: 'total', n: 7000, add: 700, coins: 500, laps: 12, text: 'Earn {n} drachmae', short: 'Earn {n}' },
        { key: 'ults', scope: 'total', n: 45, add: 4, coins: 500, laps: 12, text: 'Use your ULTIMATE {n} times', short: ['Use ULTIMATE {n} times', '{n} ULTIMATEs'] },
        { key: 'metres', scope: 'total', n: 35000, add: 2500, coins: 500, laps: 12, text: 'Run {n} m' },
        { key: 'threads', scope: 'total', n: 80, add: 8, coins: 500, laps: 12, text: 'Pick up {n} Fate Threads', short: ['Pick up {n} threads', 'Get {n} Fate Threads'] },
        { key: 'clashes', scope: 'total', n: 14, add: 2, coins: 500, laps: 12, text: 'Win {n} clashes', short: '{n} clashes' },
      ],
    },
    wreath: { leaves: 12, coins: 0, threads: 50 },      // every twelve deeds
    form: { coins: 0, threads: 5, hintFrom: 3 },       // an Apotheosis reached for the first time; the cards say what it needs from this level of the main weapon on
    /* HOLDS (old wounds): a rival who beats the runner holds that stage of that world with the health he had left, never under `floor`, until he is beaten.
     * The world's last boss keeps his wounds until that world's first clear, never under `last` (one number for each world in turn). */
    hold: { floor: 0.75, last: [0.9, 0.9, 0.9, 0.9] },
    /* TODAY: one Loom hero lent on every calendar date (day number mod 11 into `order`), free, at `stars` stars and with the best training owned. The gift: the first
     * run of a date that passes minDistance; up to `keep` missed dates wait too. `since`: no gift for an earlier date (never move it back). */
    guest: { from: 1, stars: 5, order: ['zeus', 'artemis', 'achilles', 'medusa', 'poseidon', 'hermes', 'ares', 'perseus', 'athena', 'hades', 'apollo'] },
    gift: { since: 20261224, threads: 10, minDistance: 1000, keep: 4 },
    text: {
      // deeds, GOALS to the player: the list on pause and on the results; the note on the road
      deeds: 'GOALS', done: 'Done', fresh: 'New', deedDone: 'GOAL DONE', doneSum: '{k} done  +{n}', why: 'Every 12 goals: +{n} Fate Threads', wreath: '12 goals done: +{n} Fate Threads',
      deedSaid: '{text}: {n} of {of}, +{coins} drachmae', deedSaidDone: '{text}: done, +{coins} drachmae',
      // the Apotheosis: weapon at its last level + blessing
      form: 'Best form', formLine: 'BEST FORM', lv: 'Level {n}', held: 'blessings {n} of {max}', ready: 'BEST FORM READY', readyAt: 'Comes at your next level-up', readyCard: 'Best form at your next level-up',
      needBlessing: 'Needed for the best form of {weapon}', needWeapon: 'Best form at level {max} with {blessing}', needLevel: 'Best form at level {max}', recipe: '{weapon} at level {max} with {blessing}', recipeShort: 'Level {max} with {blessing}', take: 'Take {blessing}', reached: '{weapon}: level {n} of {of}', forged: 'You have it in this run',
      oneShort: 'So close to your best form', wasReady: 'One more level-up would have done it', shortBlessing: 'Only {blessing} was missing', shortWeapon: '{weapon} was at level {n}', full: 'No room for {blessing}', fullWhy: 'You already had {n} blessings', newForm: 'A new best form, {n} of {of}. +{t} Fate Threads',
      // old wounds
      holds: '{name} is waiting on stage {n}', holdsRoad: '{name} is waiting at the end of {world}', ahead: '{NAME} IS WAITING ON STAGE {n}', lets: '{NAME} NO LONGER WAITS FOR YOU', wounded: 'Still hurt: starts at {p}% health', whole: 'Starts at full health', wounds: 'Still hurt: {p}% health',
      stay: 'Next time he starts at {p}% health.', waits: '{name} is waiting',
      // today
      today: 'TODAY', guest: 'Today\u2019s guest', free: 'Free to play today, with five stars.', runAs: 'RUN AS {NAME}', close: 'Close',
      attack: 'ATTACK', special: 'SPECIAL', ultimate: 'ULTIMATE', giftGot: '+{n} daily gift', giftsGot: '+{n} daily gifts',
      // the results' own measure
      ranOn: 'You ran on as {runner} and fell to {killer} at {distance} m.',
      firstMark: 'Your best so far', newBest: 'New best! +{n} m', level: 'Same as your best', short: '{n} m short of your best', best: 'Best {n} m',
      firstTime: 'Your best time so far', newTime: 'New best! {t} faster', bestTime: 'Best {t}',
      firstLow: 'Your best try so far', newLow: 'Your best try yet. Before: {n}% left', bestLow: 'Your best try: {n}% left',
      details: 'Details', hide: 'Hide details', bosses: 'Bosses', drachmae: 'drachmae', surges: 'Flag carriers beaten', streak: 'Longest kill streak', surgesRun: 'Flag carriers beaten in one run',
    },
  };
  /* RESUME: a run cut short by a call, the lock screen or the phone waits on the title and goes on from where it was left. The build is a
   * snapshot under its own key (this device only); its money stays in save.pendingRun until the run ends or is let go. */
  const RESUME = {
    v: 1,                 // the snapshot's own format. Raise it when a stored field changes its meaning: older ones are then banked, not continued
    key: 'myth_chase_resume_v1',
    minSec: 20,           // a run younger than this is banked as before: there is nothing to come back to yet
    bossLead: 60,         // cut short in a boss fight: back on the road this many metres before the boss, who keeps his wounds
    invulnSec: 3,
    maxTries: 3,          // picked up this often without reaching one new checkpoint (a crash loop): the run is banked instead
  };
  /** A fresh save object (CONTRACT shape plus DESIGN §11.8 fields). */
  function newSave() {
    return {
      v: 1,
      bank: 0,
      upgrades: {},
      runnerUpgrades: {},
      met: [FIRST_RUNNER],
      stats: { runs: 0, bestDistance: 0, bestLegs: 0, kills: 0, longestChain: 0, mostTurnings: 0 },
      settings: Object.assign({}, SETTINGS_DEFAULTS),
      story: { introSeen: false },
      prologueSeen: false,                                      // TUTORIAL D.1: the prologue was played or skipped (true wins on merge)
      lastSeen: 0,
      savedAt: 0,
      runnerStats: {},
      bestRun: null,
      runsPlayed: 0,
      recentRuns: [],
      seenBetrayal: {},
      seenBossIntro: false,
      bowl: { pending: 0 },
      // DUEL §4.9: the Loom (all optional in old saves; G.GACHA.normalize migrates a save without gacha)
      gacha: {
        fate: 0,                                                // ECONOMY §4: Fate Threads (50 a weave); additive
        econ: 1,                                                // ECONOMY §4: 1 = balance in ECONOMY units; max on merge
        threads: 0,                                             // LEGACY old-unit threads (1 = a weave); always 0 here
        fleece: 0, favour: 0, pulls: 0, exch: 0,                // additive counters (exch is legacy: never grows)
        rev: 0,                                                 // +1 on every gacha change; max on merge
        pityEpic: 0, pityLeg: 0,                                // max on merge
        freeUsed: false,                                        // OR
        copies: { _unknown: { 'x:econ': 1 } },                  // {itemId: n}, additive per key; _unknown['x:econ'] = the ECONOMY marker
        firsts: { freed: [], legs: [], worlds: [] },            // one-off thread grants already paid: union (worlds: PLAYTEST3 C2.4)
        history: [],                                            // last 30 {id, at, item, rarity}, joined by id
        migratedAt: 0,                                          // max on merge
        seenPoolNews: false,                                    // GODS §3.4: the Loom's pool-news line shown once (OR)
      },
      loadout: { runner: FIRST_RUNNER, variants: {}, charm: null, at: 0 },
      seenDuelTip: false,                                       // OR
      tut: {},                                                  // PLAYTEST1 §2.5: {sky, loom, upgrade: true} once seen (true wins on merge)
      tips: {},                                                 // PLAYTEST1 §6.4: {aim: true}, aimShows: n (true wins / max on merge); then health, jump, final
      lastOpener: null,                                         // PLAYTEST2 I12.3: the boss that opened the last run (newer savedAt wins)
      // PLAYTEST3 C2.3 (both optional in old saves; SAVE.version unchanged). Merge: cleared, bestStage max; bestSec the lowest above 0;
      // firstAt the earliest above 0; unlocked true wins; world follows the newer savedAt. Clearing a world unlocks the next row at
      // once, shipped or not. Read them through worldUnlocked(save, id) and startWorld(save). WORLDS E.1: a row may also carry
      // seen: true (its story panel was shown; true wins on merge); worldsView(save) reads it.
      worlds: { [WORLDS[0].id]: { cleared: 0, bestSec: 0, bestStage: 0, firstAt: 0 }, [WORLDS[1].id]: { unlocked: false } },
      world: WORLDS[0].id,                                      // the world the next run starts in
    };
  }

  /* ------------------------------------------------------------------ */
  /* Extra pure helpers that need the tables above                       */
  /* ------------------------------------------------------------------ */
  /** PLAYTEST2 I12.4: the BOSS_TIERS row for a boss's position n in the run. */
  function bossTier(n) {
    const k = Math.max(1, Math.floor(num(n, 1)));
    let row = BOSS_TIERS[0];
    for (const t of BOSS_TIERS) if (k >= t.from) row = t;
    return row;
  }
  /** The phase list of a boss at position n: the easy set for the first boss of a run, else the full one (also when n is left out). */
  function bossPhases(bossId, n) {
    const b = BOSSES[bossId];
    if (!b) return [];
    return n !== undefined && n !== null && bossTier(n).set === 'easy' && b.easy ? b.easy : b.phases;
  }
  /** Boss-bar ticks: the HP fractions at which the phases of bossPhases(bossId, n) change. */
  function bossPhaseTicks(bossId, n) { return bossPhases(bossId, n).slice(0, -1).map(p => p.until); }
  /** Index of the boss phase for an HP fraction (0..1): the first phase whose `until` is below it. n: the boss's position. */
  function bossPhaseAt(bossId, hpFrac, n) {
    const P = bossPhases(bossId, n);
    if (!P.length) return 0;
    const f = clamp(num(hpFrac, 1), 0, 1);
    for (let i = 0; i < P.length; i++) if (f > P[i].until) return i;
    return P.length - 1;
  }
  function phaseRow(bossId, phaseIndex, n) {
    const P = bossPhases(bossId, n);
    return P[clamp(Math.floor(num(phaseIndex, 0)), 0, P.length - 1)];
  }
  /** Changes an attack's numbers in place to the tier of position n (nothing when n is left out, for chains, reactive moves and
   *  transitions). */
  function applyTier(a, n) {
    if (n === undefined || n === null || a.chain || a.reactive || a.transition) return a;
    const T = bossTier(n), tele = (v, min) => round2(Math.max(Math.min(v, min), v * T.teleMult));
    if (a.tele && typeof a.tele.sec === 'number') a.tele.sec = tele(a.tele.sec, TELEGRAPH.minSec);
    if (typeof a.glowSec === 'number') a.glowSec = tele(a.glowSec, TELEGRAPH.minSec);
    if (typeof a.followTele === 'number') a.followTele = tele(a.followTele, DUEL.followTeleMin);
    if (typeof a.recover === 'number') a.recover = round2(a.recover * T.recoverMult);
    if (a.duel === true && a.hits >= 2) a.hits = Math.max(1, a.hits + T.hitsAdd);
    return a;
  }
  function attackWithMods(bossId, attackId, phaseIndex, n) {
    const b = BOSSES[bossId];
    if (!b || !b.attacks[attackId]) return null;
    const a = JSON.parse(JSON.stringify(b.attacks[attackId]));
    const p = phaseRow(bossId, phaseIndex, n);
    if (p && p.mods && p.mods[attackId]) Object.assign(a, p.mods[attackId]);
    return a;
  }
  /** An attack's numbers with a phase's mods applied (a fresh object). With n (the boss's position) the phase comes from
   *  bossPhases(bossId, n) and the tier of BOSS_TIERS is already applied: do not apply it again. */
  function bossAttack(bossId, attackId, phaseIndex, n) {
    const a = attackWithMods(bossId, attackId, phaseIndex, n);
    return a && applyTier(a, n);
  }
  /** DUEL §3.8: a chain link 'moveId' or 'moveId(n)' -> {id, hits: n | null}. */
  function chainLink(link) {
    const m = /^([a-z0-9_]+)(?:\((\d+)\))?$/.exec(String(link || ''));
    return m ? { id: m[1], hits: m[2] ? +m[2] : null } : null;
  }
  /** DUEL §3.8: an attack's numbers in a duel: bossAttack (with the phase's mods) plus the phase's duelMods on top (a fresh object).
   *  tele in duelMods replaces the whole tele object. n (the boss's position): as in bossAttack, tier included. A chain link's own
   *  hit count, as in 'paw_swipe(2)', is the caller's and is not changed by the tier. */
  function bossDuelAttack(bossId, attackId, phaseIndex, n) {
    const a = attackWithMods(bossId, attackId, phaseIndex, n);
    if (!a) return null;
    const p = phaseRow(bossId, phaseIndex, n);
    if (p && p.duelMods && p.duelMods[attackId]) Object.assign(a, JSON.parse(JSON.stringify(p.duelMods[attackId])));
    return applyPress(applyTier(a, n), p && p.press);
  }
  /** A phase's `press` (its pace, see BOSS_DEFS): shorter warnings, never under the floors every warning has, and shorter pauses after a
   *  move. press.gap (the pause between two moves) and press.damage are read by js/foes.js. */
  function applyPress(a, q) {
    if (!q || a.chain || a.reactive || a.transition) return a;
    const tele = (v, min) => round2(Math.max(Math.min(v, min), v * num(q.tele, 1)));
    if (a.tele && typeof a.tele.sec === 'number') a.tele.sec = tele(a.tele.sec, TELEGRAPH.minSec);
    if (typeof a.glowSec === 'number') a.glowSec = tele(a.glowSec, TELEGRAPH.minSec);
    if (typeof a.followTele === 'number') a.followTele = tele(a.followTele, DUEL.followTeleMin);
    if (typeof a.recover === 'number') a.recover = round2(a.recover * num(q.recover, 1));
    return a;
  }
  /** Spawn-time numbers of an enemy at a distance in metres (grave-touched optional) (DESIGN §6, §15.2). WORLDS B.5: worldId applies
   *  that world's foeHp, foeDmg, foeSpeed and pay (coins); without it, the first world's numbers. */
  function enemyAt(enemyId, distanceM, touched, worldId) {
    const e = ENEMIES[enemyId];
    if (!e) return null;
    const Dkm = Math.max(0, num(distanceM, 0)) / 1000;
    const g = touched ? GRAVE_TOUCHED : null;
    return {
      hp: e.hp * H(Dkm) * (g ? g.hpMult : 1) * worldDiff(worldId, 'foeHp'),
      damage: e.damage * Dm(Dkm) * (g ? g.damageMult : 1) * worldDiff(worldId, 'foeDmg'),
      speed: e.speed * Sp(Dkm) * worldDiff(worldId, 'foeSpeed'),
      coins: e.coins * coinScale(Dkm) * (g ? g.coinMult : 1) * worldDiff(worldId, 'pay'),
      coinChance: g ? 1 : e.coinChance,
      xp: (g ? XP.shards.large.xp : e.xp) * xpScale(Dkm) * worldDiff(worldId, 'xp'),   // BOSSES2 PB: B7.9, fewer foes, the same levels
      radius: e.radius * (g ? g.sizeMult : 1),
      size: e.size * (g ? g.sizeMult : 1),
      cost: e.cost * (g ? g.costMult : 1),
    };
  }
  /** Event weight for a leg's roll: base × biome bias, 0 when not eligible (DESIGN §8.4) or not in the world's own event list. */
  function eventWeight(eventId, biomeId, distanceM, worldId) {
    const ev = EVENTS[eventId], only = worldOf(worldId).events;
    if (!ev || (only && only.indexOf(eventId) < 0)) return 0;
    if (num(distanceM, 0) < ev.from) return 0;
    if (ev.biomes && ev.biomes.indexOf(biomeId) < 0) return 0;
    const biome = BIOMES.find(b => b.id === biomeId);
    return ev.weight * (biome && biome.events.indexOf(eventId) >= 0 ? EVENT_RULES.biomeBias : 1);
  }
  /** Slot letter of a weapon in its owner's kit ('A'..'D'), or null. */
  function slotOf(weaponId) {
    const w = WEAPONS[weaponId] || (EVOLUTIONS[weaponId] && WEAPONS[EVOLUTIONS[weaponId].base]);
    return w ? w.slot : null;
  }
  /** The weapon a runner holds in a slot. */
  function weaponInSlot(runnerId, slot) {
    const r = RUNNERS[runnerId];
    return r && r.slots ? r.slots[slot] || null : null;
  }
  /** GODS §1.2: the slot letter a weapon occupies in a given runner's kit (a shared passive sits in that runner's C or D, which can
   *  differ from its owner's slot); falls back to slotOf(weaponId). Core should key a runner's weapons by this, not by def.slot. */
  function slotFor(runnerId, weaponId) {
    const r = RUNNERS[runnerId];
    let id = weaponId;
    if (EVOLUTIONS[id]) id = EVOLUTIONS[id].base;
    if (r && r.slots) for (const sl of SLOTS.order) if (r.slots[sl] === id) return sl;
    return slotOf(weaponId);
  }
  /** GODS §1.1: true for the 11 runners only the Loom gives (start runners only; never bosses, never in the thrall). */
  function isGachaOnly(runnerId) { return !!(RUNNERS[runnerId] && RUNNERS[runnerId].gachaOnly); }
  /** GODS §1.2: may this runner hold this weapon (its own, or a passive shared with it)? */
  function canHoldWeapon(runnerId, weaponId) {
    const w = WEAPONS[weaponId] || (EVOLUTIONS[weaponId] && WEAPONS[EVOLUTIONS[weaponId].base]);
    return !!w && (w.owner === runnerId || (w.sharedWith || []).indexOf(runnerId) >= 0);
  }

  /** Distance in metres at which a leg's road starts (boss fights excluded; for UI estimates only). */
  function roadStart(leg, firstRunEver) {
    const n = Math.max(1, Math.floor(num(leg, 1)));
    let d = 0;
    for (let k = 1; k < n; k++) d += legLength(k, firstRunEver);
    return d;
  }

  /* ------------------------------------------------------------------ */
  /* ECONOMY §5, §6 helpers (pure)                                       */
  /* ------------------------------------------------------------------ */
  /** ECONOMY §5: drachmae for a run's distance in metres: min(cap, round(perKm × km + perKm2 × km²)); 0 for 0 or less. */
  function distanceDrachmae(distanceM) {
    const km = Math.max(0, num(distanceM, 0)) / 1000;
    return Math.min(DISTANCE_PAY.cap, Math.round(DISTANCE_PAY.perKm * km + DISTANCE_PAY.perKm2 * km * km));
  }
  function trainLv(v) { return clamp(Math.floor(num(v, 0)), 0, HERO_TRAINING.maxLevel); }
  /** ECONOMY §6.1: drachmae for the next training level from `level` (the same for every track and runner); Infinity at max. */
  function trainCost(level) {
    const L = Math.max(0, Math.floor(num(level, 0)));
    if (L >= HERO_TRAINING.maxLevel) return Infinity;
    const c = HERO_TRAINING.cost;
    return Math.round(c.base * Math.pow(c.growth, L) / c.roundTo) * c.roundTo;
  }
  /** Drachmae from `fromLevel` to the max for one track (21,555 from 0). */
  function trainCostTotal(fromLevel) {
    let t = 0;
    for (let L = trainLv(fromLevel); L < HERO_TRAINING.maxLevel; L++) t += trainCost(L);
    return t;
  }
  /** {atk, spc, ult} integers clamped 0..maxLevel from a runnerUpgrades[rid] entry (missing or junk = 0). */
  function trainLevels(entry) {
    const e = entry && typeof entry === 'object' ? entry : {};
    return { atk: trainLv(e.atk), spc: trainLv(e.spc), ult: trainLv(e.ult) };
  }
  /** One track's multipliers at a level: {damageMult, cooldownMult} for atk/spc, {damageMult, chargeMult} for ult. */
  function trainEffect(track, level) {
    const t = HERO_TRAINING.tracks[track];
    const L = trainLv(level);
    if (!t) return { damageMult: 1, cooldownMult: 1 };
    if (track === 'ult') return { damageMult: 1 + t.dmgPerLevel * L, chargeMult: 1 - t.chargePerLevel * L };
    return { damageMult: 1 + t.dmgPerLevel * L, cooldownMult: 1 - t.cdPerLevel * L };
  }
  /** All of a runner's training multipliers (all 1 when untrained). */
  function trainFx(entry) {
    const lv = trainLevels(entry);
    const a = trainEffect('atk', lv.atk), s = trainEffect('spc', lv.spc), u = trainEffect('ult', lv.ult);
    return { atkDamageMult: a.damageMult, atkCooldownMult: a.cooldownMult, spcDamageMult: s.damageMult, spcCooldownMult: s.cooldownMult,
      ultDamageMult: u.damageMult, ultChargeMult: u.chargeMult };
  }
  /** ECONOMY §6.2: boss HP factor for the ATTACK and SPECIAL levels of the runner who will fight:
   *  clamp(1 + fold × (pA − 1) + spcFold × (pS − 1), 1, cap), p = (1 + dmg × L) / (1 − cd × L) per track
   *  (ATTACK 10: pA 1.444; SPECIAL 10: pS 1.75, its cooldown cut lowers the 3.5 s SPECIAL floor too). */
  function trainHpMult(atkLevel, spcLevel) {
    const a = trainEffect('atk', atkLevel), sp = trainEffect('spc', spcLevel);
    const pA = a.damageMult / a.cooldownMult, pS = sp.damageMult / sp.cooldownMult;
    const b = HERO_TRAINING.bossHp;
    return clamp(1 + b.fold * (pA - 1) + num(b.spcFold, 0) * (pS - 1), 1, b.cap);
  }
  function pctText(v) { return String(Math.round(+(v * 100).toFixed(6))); }   // whole numbers, a half goes up (BOSSES2 C1)
  /** "Hits 9% harder, ready 3% sooner" (atk/spc), "Hits 12% harder, fills 8% sooner" (ult); level 0 → text.untrained. */
  function trainEffectText(track, level) {
    const t = HERO_TRAINING.tracks[track], T = HERO_TRAINING.text;
    const L = trainLv(level);
    if (!t || L === 0) return T.untrained;
    const dmg = fmt(T.dmg, { n: pctText(t.dmgPerLevel * L) });
    const second = track === 'ult' ? fmt(T.charge, { n: pctText(t.chargePerLevel * L) }) : fmt(T.cd, { n: pctText(t.cdPerLevel * L) });
    return dmg.charAt(0).toUpperCase() + dmg.slice(1) + ', ' + second;
  }

  /*
   * TUTORIAL.md: the prologue. Alkaios at full strength at the gates of Olympus learns the buttons, then the red and the blue
   * warnings, and Zeus throws him down to the start of the Mortal Road. The gear lives here only: it is never read from the save
   * and never written to it. Core plays it (G.Game.startPrologue), the UI draws the cards from getHud().prologue.
   */
  const PROLOGUE = {
    world: 'olympus', stage: 5, landWorld: 'mortal_road', runner: 'alkaios', boss: 'zeus',
    gear: {
      train: { atk: 10, spc: 10, ult: 10 },
      variants: { attack: 'dodona_club', special: 'marathon_javelin' }, refine: 4, stars: 5,
      tint: { attack: { main: '#FFC83D', glow: '#FFE9A0' } },   // his club is gold here (and plain brown after the fall): the loss must show
      temple: { bronze_heart: 10, whetstone: 10, sun_axle: 5, sundial_of_delos: 8, forge_bellows: 5 },
      weapons: ['nemean_club', 'hoplite_javelin'],            // set to maxLevel and evolved by core
    },
    foe: { id: 'cloud_guard', hp: 38, max: 6, refillSec: 0.8 },
    idle: { hintSec: 6, skipSec: 20 }, passSec: 0.5,
    bossFloor: 0.8,                                           // Zeus never falls below this share of his HP, so his phase never changes
    events: ['prologue', 'jump', 'special', 'ult_seq', 'ultimate', 'tap_move', 'pause'],   // the only events that reach the UI
    // dot: one of the seven dots under the card. lock: the buttons that do nothing yet. minSec: the shortest the beat takes.
    beats: [
      { id: 'intro', kind: 'timed', dot: false, card: 'intro', hint: null, lock: ['attack', 'special', 'ability'], foes: 0, minSec: 2.2, tapSec: 0.6 },
      { id: 'move', kind: 'do', dot: true, card: 'move', hint: { kind: 'drag' }, lock: ['attack', 'special', 'ability'], foes: 0, near: 30, travel: 90 },
      { id: 'attack', kind: 'do', dot: true, card: 'attack', hint: { kind: 'button', target: 'attack' }, lock: ['special', 'ability'], foes: 3 },
      { id: 'special', kind: 'do', dot: true, card: 'special', hint: { kind: 'button', target: 'special' }, lock: ['ability'], foes: 3, afterSec: 0.8 },
      { id: 'ult', kind: 'do', dot: true, card: 'ult', hint: { kind: 'button', target: 'ability' }, lock: [], foes: 6, afterSec: 0.6 },
      { id: 'jump', kind: 'do', dot: true, card: 'jump', hint: { kind: 'swipe', dir: 'up' }, lock: [], foes: 0 },
      { id: 'zeus', kind: 'timed', dot: false, card: 'zeus', hint: null, lock: [], foes: 0, minSec: 3.2 },
      { id: 'red', kind: 'lesson', dot: true, card: 'red', hint: { kind: 'swipe' }, lock: [], foes: 0 },   // the side is chosen by core
      { id: 'blue', kind: 'lesson', dot: true, card: 'blue', hint: { kind: 'swipe', dir: 'up' }, lock: [], foes: 0 },
      { id: 'practice', kind: 'practice', dot: false, card: 'practice', hint: null, lock: [], foes: 0 },
      { id: 'storm', kind: 'timed', dot: false, card: 'storm', hint: null, lock: [], foes: 0, maxSec: 9 },
      { id: 'strike', kind: 'scene', dot: false, card: 'strike', hint: null, lock: ['attack', 'special', 'ability'], foes: 0 },
      { id: 'fall', kind: 'scene', dot: false, card: null, hint: null, lock: ['attack', 'special', 'ability'], foes: 0 },
      { id: 'land', kind: 'scene', dot: false, card: null, hint: null, lock: ['attack', 'special', 'ability'], foes: 0 },
      { id: 'line', kind: 'scene', dot: false, card: 'line', hint: null, lock: ['attack', 'special', 'ability'], foes: 0 },
    ],
    // holdAt: the world stops when this much of the warning is left; slow: the speed of time until then
    lesson: { slow: 0.5, afterSec: 1.4, red: { move: 'bolt_lance', holdAt: 0.20 }, blue: { move: 'ground_current', holdAt: 0.22 } },
    // a new player's first swipes are slow: at the JUMP beat and in a hold this counts as a swipe too, once the finger lifts or waitMs is over (the game's own flick goes first), and the card says how to do it
    slowSwipe: { px: 50, waitMs: 180, ms: 700, readSec: 1.8 },
    asidePad: 4,                                              // red, walking: this far outside the stripe (plus the hero's radius) is safe
    practice: {
      first: 1.8, gap: 0.9, again: 1.4, read: 2.2,             // first: time to read the card before the first full-speed warning; read: again, for a card that says how
      early: 0.12,                                             // a blow this long after take-off, or longer, means the jump was too early
      holdAfter: 2, giveUp: 3,
      moves: [
        { id: 'bolt_lance', c: 'red', holdAt: 0.20 },
        { id: 'sky_sweep', c: 'blue', holdAt: 0.22 },
        { id: 'ground_current', c: 'blue', holdAt: 0.22 },     // blue twice: the colour is the answer, not the rhythm
        { id: 'eagle_dive', c: 'red', holdAt: 0.20 },
      ],
    },
    storm: { move: 'sky_wrath' },
    scene: {
      strike: { sec: 2.6, glowAt: 0.9, hitAt: 1.3 }, fall: { sec: 2.6, gearAt: [0.6, 1.1, 1.6] }, land: { sec: 1.6, dropAt: 0.3, upAt: 1.4 },
      line: { minSec: 1.0, maxSec: 4.5 }, fadeSec: 0.25,
    },
    // line: shown to a touch player, keys: to a keyboard player (null = the same line)
    text: {
      intro: { title: 'THE GATES OF OLYMPUS', line: 'You are Alkaios, at full strength.', keys: null },
      move: { title: 'MOVE', line: 'Drag or tap to move.', keys: 'Arrows, WASD or drag to move.' },
      attack: { title: 'ATTACK', line: 'Hold ATTACK. Beat 3 guards.', keys: 'Hold J. Beat 3 guards.' },
      special: { title: 'SPECIAL', line: 'Tap SPECIAL to throw.', keys: 'Press K to throw.' },
      ult: { title: 'ULTIMATE', line: 'It is charged. Tap ULTIMATE.', keys: 'It is charged. Press Space.' },
      jump: { title: 'JUMP', line: 'Swipe UP to jump.', keys: 'Press I to jump.' },
      jump_slow: { title: 'JUMP', line: 'Good. Next time, a long, quick swipe.', keys: null },
      zeus: { title: 'ZEUS', line: 'Watch the ground. Its colour tells you what to do.', keys: null },
      red: { title: 'RED: MOVE ASIDE', line: 'Swipe sideways to dash.', keys: 'Shift to dash.' },
      red_done: { title: 'RED: MOVE ASIDE', line: 'Red means move aside.', keys: null },
      red_slow: { title: 'RED: MOVE ASIDE', line: 'Good. Next time, a long, quick swipe.', keys: null },
      red_late: { title: 'ONCE MORE', line: 'That was RED. Swipe aside, long and quick.', keys: null },
      red_edge: { title: 'ONCE MORE', line: 'No room there. Swipe the other way.', keys: 'No room there. Dash the other way.' },
      red_wrong: { title: 'RED: MOVE ASIDE', line: 'Not this one. Red means MOVE ASIDE.', keys: null },
      red_fail: { title: 'ONCE MORE', line: 'That was RED. Move aside.', keys: null },
      blue: { title: 'BLUE: JUMP', line: 'Swipe UP to jump over it.', keys: 'Press I to jump over it.' },
      blue_done: { title: 'BLUE: JUMP', line: 'Blue means jump, just before it hits.', keys: null },
      blue_slow: { title: 'BLUE: JUMP', line: 'Good. Next time, a long, quick swipe.', keys: null },
      blue_late: { title: 'ONCE MORE', line: 'That was BLUE. Swipe UP, long and quick.', keys: null },
      blue_early: { title: 'TOO EARLY', line: 'Blue: jump just before it hits.', keys: null },
      blue_behind: { title: 'TOO LATE', line: 'Blue: jump just before it hits.', keys: null },
      blue_wrong: { title: 'BLUE: JUMP', line: 'Not this one. Blue means JUMP.', keys: null },
      blue_fail: { title: 'ONCE MORE', line: 'That was BLUE. Jump.', keys: null },
      practice: { title: 'NOW FASTER', line: 'Red: move aside. Blue: jump.', keys: null },
      storm: { title: 'ZEUS', line: 'Enough.', keys: null },
      strike: { title: 'NO ONE STANDS ABOVE ZEUS', line: '', keys: null },
      line: { title: 'THE MORTAL ROAD', line: 'Start again. Get stronger. Climb back.', keys: null },
    },
    // plain labels for the UI
    labels: { skip: 'Skip', pauseTitle: 'PAUSED', skipFromPause: 'Skip prologue', replay: 'Replay prologue' },
  };
  /** The prologue's RunConfig (TUTORIAL D.2). Pure: a fresh object every time, nothing in it comes from the save. from: 'ride' | 'settings'. */
  function prologueConfig(from) {
    const P = PROLOGUE, g = P.gear, rid = P.runner, variants = {};
    for (const button in g.variants) {
      const def = VARIANT_DEFS.find((v) => v.id === g.variants[button]);
      if (def) variants[button] = Object.assign(JSON.parse(JSON.stringify(def)), { refine: g.refine }, g.tint && g.tint[button] ? { tint: Object.assign({}, g.tint[button]) } : null);
    }
    return {
      prologue: { from: from === 'settings' ? 'settings' : 'ride' },
      worldId: P.world, startRunner: rid,
      stats: runConfigStats(g.temple),
      runnerUpgrades: { [rid]: Object.assign({}, g.train) },
      variants: { [rid]: variants }, stars: { [rid]: g.stars }, charm: null,
      metRunners: [rid], autopilot: false, firstRunEver: false, runsPlayed: 1, seenBetrayal: {}, seenBossIntro: true, lastOpener: null, arrive: false,
    };
  }

  /* BOSSES2 PC: plain words (BOSSES2 C). Every player-facing description lives here and is written over the built tables at load,
     so the numbers in the weapon rows and the words can change apart from each other. Weapons: the description, then levels 2 to 5.
     Blessings: the description, then levels 1 to 5. Limits: 60 characters, ultimates and the jar 110.
     Every level names the thing and says how much it changes against the level before ("Club hits 33% harder."). Whoever changes a number
     in a table changes the words here too: test/b2_numbers.js compares them and fails (rules: BOSSES2 C1). */
  const PLAIN = {
    weapons: {
      nemean_club: ['Throws a club that hits on the way out and back.', 'Club hits 33% harder.', 'Throws 2 clubs. Each hits 38% softer.', 'Clubs are ready 15% sooner.', 'Clubs are 30% bigger and hit 27% harder.'],
      hoplite_javelin: ['Throws a spear that goes through 3 enemies.', 'Throws 2 spears. Each hits 35% softer.', 'Spears hit 29% harder.', 'Each spear goes through 3 more enemies.', 'Throws 3 spears. Each hits 9% softer.'],
      olympic_discus: ['Throws a discus that bounces between 5 enemies.', 'Bounces 2 more times.', 'Discus hits 43% harder.', 'Throws 2 discs. Each hits 35% softer.', 'Bounces 3 more times. Discs are ready 20% sooner.'],
      hoplon_bash: ['Your shield sends out a ring that shoves enemies away.', 'Ring reaches 20% farther.', 'Ring hits 50% harder.', 'Ring is ready 20% sooner.', 'Ring also stuns enemies for 0.6 seconds.'],
      robe_of_nessus: ['Throws a robe that becomes a poison cloud for 3 seconds.', 'Cloud is 15% wider.', 'Throws 2 robes. Each poisons 25% less.', 'Poison is 25% stronger.', 'Clouds follow enemies for 5 seconds, 20% less poison.'],
      hydra_darts: ['Throws fast darts that poison. More darts, more poison.', 'Throws 1 more dart.', 'Poison is 50% stronger.', 'Darts are ready 20% sooner.', 'Darts go through 2 enemies.'],
      centaur_blood: ['Throws a vial that leaves a poison puddle for 4 seconds.', 'Throws 2 vials. Each poisons 35% less.', 'Puddles are 20% wider.', 'Poison is 31% stronger.', 'Puddles also slow enemies by 30%.'],
      pyre_of_oeta: ['A ring of fire burns around you: 4 seconds on, 2 off.', 'Ring is 20% wider.', 'Fire burns 50% harder.', 'Fire never goes out, but burns 17% softer.', 'Ring is 25% wider. Enemies in it take 15% more damage.'],
      calydonian_bow: ['Fires fast arrows that go through 1 enemy.', 'Fires 2 arrows. Each hits 33% softer.', 'Arrows hit 25% harder.', 'Arrows go through 1 more enemy.', 'Ready 20% sooner. 1 more hit in 10 is a lucky double hit.'],
      boar_tusk_spear: ['Throws a heavy spear through a whole line of enemies.', 'Spear hits 33% harder.', 'Throws a second spear.', 'Spears hit 25% harder.', 'Spears hit 12% harder and shove enemies away.'],
      golden_apples: ['Rolls an apple that bursts and slows enemies by half.', 'Rolls 2 apples. Each hits 35% softer.', 'Burst is 25% wider.', 'Apples hit 27% harder.', 'Enemies it hits drop 1 more drachma.'],
      hunters_mark: ['Marks the toughest enemy. You hit it 35% harder.', 'You hit marked enemies 50% harder, not 35%.', 'Next mark is ready 20% sooner.', 'Marks 2 enemies.', 'Beat a marked enemy: ULTIMATE is ready 2 seconds sooner.'],
      dragon_teeth: ['Grows a warrior who fights for you. Up to 3.', 'Warriors have 31% more health.', 'Warriors hit 10% harder.', 'Next warrior is ready 20% sooner.', 'Warriors also throw a spear every 2 seconds.'],
      hecates_bolt: ['Fires purple orbs that chase enemies.', 'Fires 1 more orb. Each hits 14% softer.', 'Orbs hit 29% harder.', 'Orbs fly 30% faster and go through 1 enemy.', 'Fires 2 more orbs. Each hits 10% softer.'],
      cauldron_splash: ['Spills a pool that poisons enemies and slows them by 40%.', 'Poison is 58% stronger.', 'Pool is 20% wider.', 'Poison is 37% stronger.', 'Pool lasts 4 seconds, not 3. Its poison lasts 5, not 3.'],
      fleece_ward: ['2 pieces of golden fleece circle you and block shots.', '1 more piece of fleece. Each hits 15% softer.', 'Fleece hits 29% harder.', 'Fleece is ready to block again 38% sooner.', '1 more piece. The circle reaches 25% farther ahead.'],
      swine_wand: ['Fires magic. 12 hits in 100 turn a small enemy into a pig.', 'Fires 2 bolts. Each hits 35% softer.', '18 hits in 100 make a pig, not 12.', 'Bolts hit 77% harder.', 'Bolts go through 2 enemies. 25 hits in 100 make a pig.'],
      kykeon_goblet: ['Throws a drink. Enemies fight each other for 3 seconds.', 'Enemies stay on your side for 4 seconds, not 3.', 'Splash is 25% wider.', 'Drink lasts 5 seconds, not 4. Hits bosses 25% harder.', 'Enemies on your side hit twice as hard.'],
      loom_threads: ['Lays a sticky web that hurts enemies and slows them by half.', 'Lays 2 webs. Each hurts 33% less.', 'Webs hurt 25% more.', 'Webs are ready 20% sooner.', 'Enemies stay stuck as long as they are in a web.'],
      moly_bloom: ['A ring of flowers. Heals you 1 for each enemy hit, up to 3.', 'Ring hits 40% harder.', 'Ring is 20% wider.', 'Ring is ready 25% sooner.', 'Heals you up to 5 each time, not 3.'],
      labrys_whirl: ['2 axes spin around you and cut enemies on the road.', '1 more axe. Each hits 13% softer.', 'Axes reach 20% farther ahead.', 'Axes hit 46% harder.', '1 more axe. Each hits 10% softer and shoves enemies away.'],
      pelta_rush: ['Throws a shield that stuns for 0.8 seconds and comes back.', 'Shield hits 45% harder.', 'Throws a second shield. Each hits 19% softer.', 'Shields are ready 20% sooner.', 'Shields stun for 1.4 seconds, not 0.8.'],
      amazon_riders: ['3 ghost riders charge up the road.', '1 more rider, in your lane.', 'Riders hit 23% harder.', 'Riders are ready 20% sooner.', 'A second wave follows. Each rider hits 38% softer.'],
      war_cry: ['A shout pushes enemies back. They take 20% more damage.', 'Shout reaches 20% farther.', 'Enemies it hits take 30% more damage, not 20%.', 'Shout is ready 20% sooner.', 'Shout also stuns enemies for 0.5 seconds.'],
      red_thread: ['Ties 3 enemies together with a thread that hurts them.', 'Ties 1 more enemy.', 'Thread hurts 25% more.', 'Pulls tied enemies together.', 'Ties 1 more enemy and lasts 1 second longer.'],
      corona_burst: ['Throws a fan of 8 star shards up the road.', '4 more shards. Each hits 11% softer.', 'Shards hit 25% harder.', 'Shards are ready 20% sooner.', 'Shards go through 3 enemies, not 1.'],
      ghost_bull: ['A ghost bull charges down the busiest lane.', 'Bull hits 38% harder.', 'Bull is ready 20% sooner.', '2 bulls in 2 lanes. Each hits 40% softer.', 'Bulls stun enemies for 1 second.'],
      dionysus_vine: ['Vines grab enemies on the road and hold them 1.5 seconds.', 'Vines hold enemies for 2 seconds, not 1.5.', 'Vines hit 67% harder.', '2 rows of vines. Each hits 38% softer.', 'Held enemies take 25% more damage.'],
      jar_of_ills: ['Lets out spirits that burn, freeze or shock enemies.', '1 more spirit.', 'Fire and frost hit 50% harder, shocks 33% harder.', 'Spirits are ready 20% sooner.', '2 more spirits. Each hits up to 33% softer.'],
      swarm_of_woes: ['A swarm of moths bites enemies for 3 seconds.', '3 more moths. Each bites 13% softer.', 'The swarm lasts 4 seconds, not 3.', 'Next swarm is ready 20% sooner.', 'The swarm follows enemies.'],
      borrowed_gift: ['Uses another hero\u2019s attack every 8 seconds.', 'Next attack is ready 13% sooner.', 'The borrowed attack is at level 4, not 3.', 'Next attack is ready 21% sooner.', 'Uses 2 different attacks.'],
      hopes_light: ['A light stuns for 0.5 seconds. Heals you 2 every 5 seconds.', 'Light hits 30% harder.', 'Heals you every 4 seconds, not 5.', '1 more light. Each hits 19% softer.', 'Stuns for 1 second, not 0.5. Heals you 3, not 2.'],
      lyre_pulse: ['Sends a wave of music up the road.', 'Wave goes 20% farther.', 'Wave hits 38% harder.', 'Sends a second wave. Each hits 32% softer.', 'Waves are ready 25% sooner.'],
      skipping_song: ['A note bounces up the road and bursts 3 times.', 'Bounces 1 more time.', 'A second note bounces with it.', 'Notes hit 33% harder.', 'Bounces 2 more times.'],
      lament: ['A sad song hurts enemies ahead and slows them by 30%.', 'Song hurts 30% more.', 'Song is 31% wider.', 'Song slows enemies by 45%, not 30%.', 'Plays 2 songs side by side. Each hurts 15% less.'],
      echo_choir: ['2 spirits float beside you and throw notes.', '1 more spirit. Each hits 13% softer.', 'Notes hit 24% harder.', '1 more spirit.', 'Notes go through 2 enemies.'],
      thunderbolt_cast: ['Throws lightning that jumps to 1 more enemy.', 'Lightning hits 25% harder, but its jumps do not.', 'Jumps to 1 more enemy.', 'Lightning is ready 14% sooner.', '1 more hit in 10 is a lucky double hit.'],
      chain_lightning: ['Lightning jumps between 5 enemies.', 'Lightning hits 25% harder.', 'Jumps 2 more times.', 'Lightning hits 20% harder.', 'Stuns the first enemy for 0.3 seconds.'],
      trident_throw: ['Throws a trident that hits on the way out and back.', 'Trident hits 25% harder.', 'Throws 1 more trident.', 'Tridents are ready 15% sooner.', 'Tridents slow enemies by 20% for 1 second.'],
      tidal_wave: ['A wave pushes the busiest lane back and slows it by 30%.', 'Wave hits 25% harder.', 'Wave is 29% wider.', 'Wave is ready 15% sooner.', 'Wave pushes enemies 50% farther.'],
      bident_strike: ['Swings a two-pronged spear at enemies close ahead.', 'Spear hits 25% harder.', 'Swing is 50% wider.', 'Spear is ready 15% sooner.', '1 more hit in 10 is a lucky double hit.'],
      soul_reap: ['Sends 3 souls that chase enemies.', 'Souls hit 25% harder.', '2 more souls.', '1 more soul.', 'Heals you 1 for each enemy a soul beats.'],
      owl_spear: ['Throws a spear that goes through 2 enemies.', 'Spear hits 25% harder.', 'Goes through 2 more enemies.', 'Spear is ready 15% sooner.', 'Throws 1 more spear.'],
      aegis_bash: ['A flash pushes enemies back. Small ones turn to stone.', 'Flash hits 25% harder.', 'Flash reaches 25% farther.', 'Flash is ready 15% sooner.', 'Small enemies stay stone for 1.2 seconds, not 0.8.'],
      ares_sword: ['Swings a sword in a wide arc close ahead.', 'Sword hits 25% harder.', 'Swing is 30% wider.', 'Sword is ready 14% sooner.', '1 more hit in 10 is a lucky double hit.'],
      phobos_deimos: ['2 ghost hounds hunt enemies. Their bite stuns for 1 second.', 'Hounds bite 25% harder.', '1 more hound.', 'Hounds are ready 15% sooner.', 'Hounds hunt for 6 seconds, not 4.'],
      sun_arrows: ['Fires golden arrows that burn enemies for 2 seconds.', 'Arrows hit 25% harder. Fire stays the same.', 'Fires 1 more arrow.', 'Arrows are ready 15% sooner.', 'Fire burns twice as hard.'],
      plague_volley: ['Arrows rain and leave a poison cloud for 3 seconds.', 'Arrows hit 25% harder. Poison stays the same.', 'Cloud is 25% wider.', 'Poison is 20% stronger.', 'Hits a second group as well.'],
      pelian_spear: ['A very fast stab through everything close ahead.', 'Stab hits 25% harder.', 'Stab is 30% longer.', 'Stab is ready 15% sooner.', '1 more hit in 10 is a lucky double hit.'],
      myrmidons: ['3 soldiers fight beside you for 5 seconds.', 'Soldiers hit 25% harder.', '1 more soldier.', 'Soldiers are ready 15% sooner.', 'Soldiers stay for 7 seconds, not 5.'],
      caduceus_bolt: ['Fires 2 winged bolts that chase enemies.', 'Bolts hit 25% harder.', 'Fires 1 more bolt.', 'Bolts are ready 15% sooner.', 'Bolts are ready 16% sooner.'],
      stolen_cattle: ['4 ghost cows stampede up the road.', 'Cows hit 25% harder.', '2 more cows.', 'Cows are ready 15% sooner.', 'Cows also shove enemies away.'],
      silver_arrows: ['Fires 3 silver arrows that go through 1 enemy.', 'Arrows hit 25% harder.', 'Arrows go through 1 more enemy.', 'Arrows are ready 14% sooner.', 'Fires 2 more arrows.'],
      hind_of_ceryneia: ['A golden deer runs a lane. Enemies take 20% more damage.', 'Deer hits 25% harder.', 'Its path is 43% wider.', 'Deer is ready 15% sooner.', 'Enemies take more damage for 5 seconds, not 3.'],
      harpe_slash: ['Throws a curved sword that cuts out and back.', 'Sword hits 25% harder.', 'Throws 1 more sword.', 'Swords are ready 15% sooner.', '1 more hit in 10 is a lucky double hit.'],
      mirror_shield: ['For 2 seconds your shield sends enemy shots back.', 'The flash at the end hits 25% harder.', 'Sends shots back for 2.5 seconds, not 2.', 'Shield is ready 15% sooner.', 'The flash at the end hits 80% harder.'],
      serpent_spit: ['Your snakes spit 3 drops of poison.', 'Drops hit 25% harder. Poison stays the same.', 'Spits 1 more drop.', 'Drops are ready 14% sooner.', 'Poison is twice as strong.'],
      stone_gaze: ['Your gaze turns small enemies to stone for 1.2 seconds.', 'Your gaze hits 25% harder.', 'Your gaze is 33% wider.', 'Your gaze is ready 15% sooner.', 'Small enemies stay stone for 1.8 seconds, not 1.2.'],
    },
    evolutions: {
      twelve_labours: '3 clubs. Each one bursts when you catch it.',
      shirt_of_fire: 'Clouds of fire hurt more than twice as much, then blow up.',
      bow_of_the_moon: 'Every 5th shot: 7 silver arrows that hit 3 times as hard.',
      army_of_colchis: 'Up to 5 warriors with twice the health. They end in a blast.',
      aeaean_sorcery: 'Pigs pop and hurt others. 1 in 10 drops 5 drachmae or more.',
      queens_cyclone: 'Every 5 seconds the axes swing out wide and hit 50% harder.',
      labyrinth_unwound: 'Every 3rd throw drops a net that holds enemies 2 seconds.',
      all_the_gifts: 'New spirits, and every kill lets out one more.',
      lyre_of_the_gods: 'Waves wipe out enemy shots and slow enemies by 30%.',
      king_of_the_sky: 'Every 4th throw calls a sky bolt that hits 3 times as hard.',
      lord_of_the_deep: 'Trident leaves water that hurts and slows enemies by 30%.',
      twin_forked_doom: 'Enemies it beats rise and bite for you once.',
      spear_of_wisdom: 'Every 5th spear splits into 3.',
      sword_of_war: 'Each quick kill makes the sword hit 5% harder, up to 30%.',
      sunlord_volley: 'Your arrows hit burning enemies 25% harder.',
      wrath_of_peleus: 'Every stab ends in a burst, 60% as strong as the stab.',
      herald_of_olympus: 'Bolts fly 50% faster and bounce to 1 more enemy.',
      moonlit_hunt: '2 more arrows chase enemies your deer has touched.',
      sickle_of_kronos: 'The sword goes out and back twice.',
      gorgons_venom: 'Poisoned enemies burst into poison when beaten.',
    },
    blessings: {   // desc, then the five levels. From level 2 a line says what the blessing gives in total, so it is also true alone: on a card
                   // that gives two levels, and on the pause screen (levelLines). Only the lines of Artemis add up; they are all shown.
      ares_fury: ['Each level: all your attacks hit 10% harder.', 'All your attacks hit 10% harder.', 'All your attacks hit 20% harder in total.', 'All your attacks hit 30% harder in total.', 'All your attacks hit 40% harder in total.', 'All your attacks hit 50% harder in total.'],
      athena_aegis: ['Each level: hits take 1 less health. 6% more health.', 'Hits take 1 less health. You have 6% more health.', 'Total: hits take 2 less health, you have 12% more health.', 'Total: hits take 3 less health, you have 18% more health.', 'Total: hits take 4 less health, you have 24% more health.', 'Total: hits take 5 less health, you have 30% more health.'],
      apollo_light: ['Each level: ATTACK and passives are ready 6% sooner.', 'ATTACK and passives are ready 6% sooner.', 'ATTACK and passives are ready 12% sooner in total.', 'ATTACK and passives are ready 18% sooner in total.', 'ATTACK and passives are ready 24% sooner in total.', 'ATTACK and passives are ready 30% sooner in total.'],
      artemis_aim: ['More lucky double hits. Later, 1 more shot or helper.', '4 more hits in 100 are lucky double hits.', 'Most weapons: 1 more shot. 4 more lucky hits in 100.', '4 more lucky double hits in 100, 12 in total.', 'Most weapons: 1 more shot again. 4 more lucky hits in 100.', '4 more lucky double hits in 100, 20 in total.'],
      hermes_sandals: ['You move faster, shots fly faster, drachmae come to you.', 'You move 8% faster and shots fly 10% faster.', 'Total: you move 16% faster and shots fly 20% faster.', 'Total: you move 24% faster and shots fly 30% faster.', 'Total: you move 32% faster and shots fly 40% faster.', 'Total: you move 40% faster and shots fly 50% faster.'],
      hephaestus_forge: ['Each level: your clouds, rings and bursts are 10% wider.', 'Clouds, rings and bursts are 10% wider.', 'Clouds, rings and bursts are 20% wider in total.', 'Clouds, rings and bursts are 30% wider in total.', 'Clouds, rings and bursts are 40% wider in total.', 'Clouds, rings and bursts are 50% wider in total.'],
      poseidon_tide: ['You push enemies farther. Later, shots go through more.', 'You push enemies 44% farther.', 'You push enemies almost twice as far in total.', 'Total: push 2.6 times as far. Shots go through 1 more enemy.', 'Total: push 3.2 times as far. Shots go through 1 more enemy.', 'Total: push 4 times as far. Shots go through 2 more enemies.'],
      demeter_harvest: ['Each level: get 1 health back every 4 seconds.', 'Get 1 health back every 4 seconds.', 'Get 2 health back every 4 seconds in total.', 'Get 3 health back every 4 seconds in total.', 'Get 4 health back every 4 seconds in total.', 'Get 5 health back every 4 seconds in total.'],
      dionysus_cup: ['You level up faster. Poison, fire and stuns last longer.', 'Level up 8% faster. Stuns and poison last 10% longer.', 'Total: level up 16% faster, stun and poison 21% longer.', 'Total: level up 24% faster, stun and poison 32% longer.', 'Total: level up 32% faster, stun and poison 44% longer.', 'Total: level up 40% faster, stun and poison 56% longer.'],
      tyche_coin: ['Each level: 6% more drachmae, and better cards.', '6% more drachmae. 2 more cards in 100 are rare or better.', 'Total: 12% more drachmae, 3 more rare cards in 100.', 'Total: 18% more drachmae, 5 more rare cards in 100.', 'Total: 24% more drachmae, 7 more rare cards in 100.', 'Total: 30% more drachmae, 9 more rare cards in 100.'],
      hades_helm: ['Each level: hit bosses and tough enemies 10% harder.', 'Hit bosses and tough enemies 10% harder.', 'Hit bosses and tough enemies 20% harder in total.', 'Hit bosses and tough enemies 30% harder in total.', 'Hit bosses and tough enemies 40% harder in total.', 'Total: hit bosses 50% harder. Survive 1 deadly hit each run.'],
    },
    abilities: {
      nemean_roar: 'A roar hurts enemies near you, stuns them for 1.2 seconds, throws them back and wipes out their shots.',
      poisoned_gift: 'Poisons every enemy you can see for 6 seconds. When one falls, its poison jumps to 2 more.',
      swift_foot: 'Dash out of danger. Nothing can hurt you for 0.5 seconds, then you attack twice as fast for 2 seconds.',
      helios_serpents: '2 golden snakes circle you for 6 seconds. They burn enemies and block shots.',
      swinefall: 'Turns every small enemy into a pig. Hurts tough enemies and bosses. Slows tough ones by half for 3 seconds.',
      amazon_charge: 'Charge ahead. Nothing can hurt you, and everything in your way is thrown aside.',
      labyrinth_gate: 'Walls rise around you for 4 seconds. They stop shots and push enemies away.',
      open_the_lid: 'Open the jar for 1 of 5 surprises: a storm, frost, gold, health or wild spirits.',
      song_of_stillness: 'Enemies stop for 3 seconds. They and bosses take 30% more damage, but bosses keep fighting.',
      wrath_of_olympus: '14 bolts of lightning strike enemies in 5 seconds. Each one stuns for 0.5 seconds.',
      earthshaker_flood: '3 quakes hurt enemies and stun them for 0.6 seconds, then the sea slows them by half for 4 seconds.',
      gates_of_hades: 'A gate opens ahead for 4 seconds. It pulls enemies in, hurts them and swallows small ones below 15% health.',
      owl_strategy: 'For 5 seconds no shot can reach you and you hit 25% harder. 6 owls dive at enemies.',
      bloodlust: 'For 6 seconds you hit 50% harder, attack 30% faster and get 2 health back for every kill.',
      noonday_sun: 'A flash of sun stuns enemies for 2 seconds and burns them for 4. Bosses burn but are not stunned.',
      wrath_of_achilles: 'For 5 seconds you take 80% less damage and hit 40% harder. Starts and ends with a blast.',
      winged_sprint: 'Move 80% faster for 4 seconds and knock over all you touch. Nothing can hurt you in the first second.',
      moonfall: '24 moon arrows rain on enemies. Every enemy hit takes 20% more damage for 5 seconds.',
      gorgons_gaze: 'Hold up the Gorgon\u2019s head. Enemies ahead are stone for 3 seconds. Bosses are hurt and 40% slower.',
      gorgon_shriek: 'A scream turns small enemies to stone for 2 seconds. They take 30% more damage and shatter.',
    },
    jar: {   // ABILITIES.open_the_lid.effectData
      plague_storm: 'A storm hurts every enemy you can see.', frost: 'Freezes enemies for 3 seconds. Bosses are slowed by half.',
      golden_rain: 'For 8 seconds every kill drops 2 more drachmae.', hope: 'Gives back 40% of your full health.', chaos: '6 wild spirits chase enemies.',
    },
    traits: {
      lion_pelt: 'Enemy shots hurt you 15% less.', venom_bloom: 'Poisoned enemies leave a poison cloud when beaten.', fleetfoot: '1 hit in 10 misses you.',
      witchs_bargain: 'Enemies your helpers beat give 1 more experience.', enchantress: 'Pigs and charmed enemies drop 25% more drachmae.',
      battle_queen: 'Each enemy close by makes you hit 1.5% harder, up to 12%.', clew: 'Every 4 seconds, drachmae nearby fly to your hand.',
      gift_bearer: 'Your first level up offers 4 cards, not 3.', tempo: 'Every 4th hit is a double hit.',
      king_of_gods: 'You hit 8% harder.', tidebound: 'You take 8% less damage.', wealth_below: 'You get 20% more drachmae.', owl_eyed: 'You level up 15% faster.',
      war_lust: '8 more hits in 100 are lucky double hits.', healer_god: 'You get 1 health back every second.', near_invulnerable: 'You take 12% less damage.',
      fleet_herald: 'You move 12% faster.', huntress: '6 more hits in 100 are lucky double hits.', gods_favour: '3 more cards in 100 are rare or better.', stone_skin: 'Every hit takes 3 less health from you.',
    },
    temple: {
      bronze_heart: '6% more health.', whetstone: 'Hit 5% harder.', sun_axle: 'Move 4% faster.', sundial_of_delos: 'ATTACK and passives are ready 3% sooner.',
      forge_bellows: 'Clouds, rings and bursts are 4% wider.', owl_of_athena: 'Level up 6% faster.', purse_of_hermes: '5% more drachmae.',
      lodestone: 'Drachmae fly to you from 10% farther away.', bronze_plating: 'Every hit takes 1 less health from you.', spring_of_hebe: 'Get 9 health back every minute.',
      favour_of_tyche: '1 more card in 100 is rare or better.', oracle_reroll: '1 more card reroll each run.', victors_laurel: 'Start each run 1 level higher.',
      breath_of_asclepius: 'Get back up once more each run, at half health.', heros_ransom: '10% more drachmae from bosses.', shade_bond: 'Your team hits with 8% more of your strength.',
      treasury_of_delphi: 'The Offering Bowl fills 15% faster and holds 1 more hour.', laurels_of_olympus: 'Hit 3% harder. 3% more health.',
    },
    // what an upgrade gives in all, now and at the next level ({n} = the figure); a missing 'now' at level 0 means nothing yet
    templeNow: {
      bronze_heart: '{n}% more health', whetstone: '{n}% harder', sun_axle: '{n}% faster', sundial_of_delos: '{n}% sooner', forge_bellows: '{n}% wider',
      owl_of_athena: '{n}% faster', purse_of_hermes: '{n}% more', lodestone: '{n}% farther', bronze_plating: 'Each hit takes {n} less health',
      spring_of_hebe: '{n} health a minute', favour_of_tyche: '{n}% are rare or better', oracle_reroll: '{n} rerolls', victors_laurel: 'Level {n}',
      breath_of_asclepius: 'Once each run', heros_ransom: '{n}% more', shade_bond: '{n}% of your strength', laurels_of_olympus: '{n}% harder, {n}% more health',
    },
    templeLocked: 'Opens when the first 10 upgrades are at level 5.',
    oaths: ['15% more health.', '{weapon}: starts 1 level higher.', 'Hit 12% harder. ULTIMATE 15% sooner. Double as a teammate.'],
    fillers: { heal: 'Get back 30% of your health.', coins: '+{n} drachmae' },
  };
  packIn(PLAIN.weapons, 'plainWeapons'); packIn(PLAIN.evolutions, 'plainEvolutions');
  (function applyPlain() {
    for (const id in PLAIN.weapons) {
      const w = WEAPONS[id], t = PLAIN.weapons[id];
      if (w) { w.desc = t[0]; w.levelText = t.slice(); }
    }
    for (const id in PLAIN.evolutions) {
      if (EVOLUTIONS[id]) EVOLUTIONS[id].desc = PLAIN.evolutions[id];
      for (const w in WEAPONS) { const e = WEAPONS[w].evolution; if (e && e.id === id) e.desc = PLAIN.evolutions[id]; }
    }
    for (const id in PLAIN.blessings) {
      const b = BLESSINGS[id], t = PLAIN.blessings[id];
      if (b) { b.desc = t[0]; b.levelText = t.slice(1); }
    }
    for (const id in PLAIN.abilities) if (ABILITIES[id]) ABILITIES[id].desc = PLAIN.abilities[id];
    const lid = ABILITIES.open_the_lid && ABILITIES.open_the_lid.effectData;
    for (const k in PLAIN.jar) if (lid && lid[k]) lid[k].desc = PLAIN.jar[k];
    for (const id in PLAIN.traits) if (TRAITS[id]) TRAITS[id].desc = PLAIN.traits[id];
    for (const rid in RUNNERS) {
      const r = RUNNERS[rid];
      if (r.trait && PLAIN.traits[r.trait.id]) r.trait.desc = PLAIN.traits[r.trait.id];
      if (r.ability && PLAIN.abilities[r.ability.id]) r.ability.desc = PLAIN.abilities[r.ability.id];
    }
    for (const id in PLAIN.temple) if (UPGRADES[id]) UPGRADES[id].desc = PLAIN.temple[id];
    PLAIN.oaths.forEach((t, i) => { if (OATH_LEVELS[i]) OATH_LEVELS[i].desc = t; });
    for (const k in PLAIN.fillers) if (LEVELUP.fillers[k]) LEVELUP.fillers[k].desc = PLAIN.fillers[k];
  })();

  /* ------------------------------------------------------------------ */
  /* G.DATA                                                              */
  /* ------------------------------------------------------------------ */
  G.DATA = {
    VERSION: 1,
    TITLE, SUBTITLE, TAGLINE,
    PIERCE_ALL,
    VIEW, CHARIOT, CAMERA, CARTOON, HEARTS, BOOM, TAKEOVER, HEALTH, JUMP, SLOTS, ARCHETYPES, AREA_BOSS_MULT, TARGETING, STATUS, RUNNER_RULES,
    RUNNERS, RUNNER_ORDER, RELAY_ORDER, GACHA_RUNNERS, FIRST_RUNNER, FIRST_BOSS_RUNNER, TRAITS, TRAIT_FX_KEYS, ABILITIES, BETRAY_MOVES, HEAD_KEYS,
    WEAPONS, WEAPON_ORDER, EVOLUTIONS, BORROWED_GIFT,
    BLESSINGS, BLESSING_ORDER, RARITY, LEVELUP, XP,
    ENEMIES, GRAVE_TOUCHED, CAPS, SPAWN, HAZARD_KILLERS, HEART_RUNNER,
    MOUNTS, BOSSES, BOSS_ORDER, FINAL_BOSSES, WORLDS, BOSS_KILLS, FINAL_DEFEAT, VICTORY, ARRIVAL, BOSS_HP, BOSS_RULES, STARS, BOSS_BAG, BOSS_TIERS, FIRST_RUN,
    ROAD, BIOMES, BIOME_IDS, OVERLAYS, EVENTS, EVENT_ORDER, EVENT_RULES,
    HANDOFF, SHADES,
    UPGRADES, TEMPLE_ORDER, OATH_ORDER, OATH, OATH_LEVELS,
    STORY, OFFLINE, AUTOPILOT, CONTROLS,
    RUN_ANIM, ULT_ANIM, TUTORIALS, TUTORIAL_SCREENS, TUTORIAL_STYLE, UI_TEXT, PT1_SOUNDS,   // PLAYTEST1 §7.1
    REVEAL, BOSS_ESCALATION, PT2_SOUNDS, PT3_SOUNDS, W24_SOUNDS,   // PLAYTEST2 §11, PLAYTEST3 C6, WORLDS C.5
    PROLOGUE, PRO_SOUNDS, prologueConfig,   // TUTORIAL D.2
    HERO_TRAINING, DISTANCE_PAY, ECON_SOUNDS,
    DUEL, STAREDOWN, GACHA, VARIANTS: GACHA.variants, CHARMS: GACHA.charms, VARIANT_ON_HIT_KINDS,
    AUDIO, MUSIC, SOUNDS,
    FONTS, PALETTE, UI, TELEGRAPH, SCREENS, SETTINGS_DEFAULTS, SETTINGS_OPTIONS, JUICE, PERF, SAVE,
    STREAK, BEST_MARK, SURGE, MARCH, ROAD_MEMORY, RESUME, ROAD_SOUNDS,   // ONE MORE RUN, ROADPLAN
    // helpers (pure)
    clamp, depthScale, computeView, holdOffsetScale,
    legLength, roadSpeed, scrollSpeed, roadStart,
    H, Dm, Sp, coinScale, xpScale, budgetRate, eliteChance, difficulty,
    spawnWeight, spawnWeights, enemyAt, eventWeight,
    bossStars, bossBaseHp, bossHp, bossHpMult, bossHpTempleMult, bossDamageMult, duelDamageMult, bossHitCap, bossArrivalHeal, BOSS_FAIR, bossCoins, bossXp, freeingBonus,
    bossDrawScale, bossRadius, bossHoldX, drakonAirX, twinSweepSecondTelegraph, bossPhaseAt, bossPhaseTicks, bossPhases, bossTier, bossPosMult, bossAttack, bossSequence, bossTitle, healthDropChance,
    worldOf, nextWorld, stageCount, isFinalStage, stageBiome, worldPlan, finalBossName, worldUnlocked, startWorld, bossKill,   // PLAYTEST3 D
    worldClearThreads, surgeCaption, defeatCaption, finalLook, worldsView,   // WORLDS F.1
    milestoneCoins, xpToNext, xpForLevel, rarityOdds, rollRarity,
    costOf, rowCost, laurelsUnlocked, canBuyUpgrade, upgradeEffect, upgradeEffectText, levelLines, oathCost, oathEffects, runConfigStats,
    blessingEffect, weaponStats, slotOf, weaponInSlot, slotFor, isGachaOnly, canHoldWeapon,
    momentum, chainBounty, shadeMult, stackDamageMult, stackCooldownMult, vulnerabilityMult, abilityDamageMult, effectiveCooldown,
    recentOPM, offlineRate, offlineCapMinutes, offlineCap, offlineCredit,
    runBpm, biomeForLeg, biomeCycle, overlayForLeg, takeCoins, pouchCoins,
    makeRng, fmt, killerText, newSave,
    // DUEL.md helpers (pure)
    duelHoldX, duelAirX, poiseMax, gachaPower, gachaHpMult, legendaryChance, chainLink, bossDuelAttack,
    // ECONOMY.md helpers (pure)
    distanceDrachmae, trainCost, trainCostTotal, trainLevels, trainEffect, trainFx, trainHpMult, trainEffectText,
    SCENES, BETRAYALS, FINAL_FORMS, B2_SOUNDS,   // BOSSES2 PA
    AIM_RULES, WEAPON_LAYERS, layerOf, canHit, isAhead, rivalsOf,   // BOSSES2 PB
    PLAIN,   // BOSSES2 C (PC)
  };
  } catch (err) {
    if (typeof console !== 'undefined' && console.error) console.error('[data.js] failed to build G.DATA:', err);
  }
})();
