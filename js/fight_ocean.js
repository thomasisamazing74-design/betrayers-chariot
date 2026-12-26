/* ROAD TO OLYMPUS: the fights of the Ocean's rivals, the weapons and ultimates of its four new heroes and their sounds (RIVALS.md E3 to E5). Loads after foes.js. */

/* ======================================================================== fight ======================================================================== */
/* The fights of the Ocean rivals (RIVALS.md E1, E3): Perseus, Scylla, Andromeda, Jason, Odysseus. Loads after foes.js.
 * Everything not named here (jabs, sweeps, stamps, lashes) runs on the shared shapes of foes.js with the numbers of js/rivals_ocean.js.
 *
 * What the pictures may read (all of it is 0 or away when a move ends, in whatever way):
 *   b.art, in the figure s.art:
 *     all five    paid     0.01..1 over the time he stands open after a RIGHT answer (0 = not paid: the short rest after every blow). The pose and the sign of it stay until 1; in its last 0.3 s he looks up again
 *     perseus     shield   0..1 how far the light has climbed on the shield (it falls back in 0.25 s afterwards);  white  1 = it burns white and throws blows back, 0 = it does not;  splint  1..0 in 0.2 s after a blow of yours rang off it
 *     scylla      necks    0 rest;  0..-1 drawn back, the whole warning long;  1 = straight out over the runner;  1..0 (0.35 s) coming back after they bit;  2 = they lie tangled on the road (as long as paid; 2..0 in its last 0.35 s)
 *     andromeda   turn, turn01   turn + turn01 = how many rounds the chain has made, without a jump: a whole number = it scrapes over the road under the runner (the hit).  turning  1 while it goes round;  caught 0..1 it hit him and falls slack
 *                 rock     0..1 she swings the rock over her head;  2 = it is away on its chain (the shot chain_rock is the rock), until it is back in her hand;  0 = not used
 *     jason       anchor   0..1 he swings it over his head;  2 = it is away (the shot anchor_stone is the anchor), also during his next moves, until it is back in his hand
 *     odysseus    axes     0..1 the axes fall, he draws the bow;  1 = he lets go (0.15 s), then 0
 *   shots (s = the shot itself, s.owner = the boss; in the hand means: fly 0 or back 1):
 *     chain_rock    fly 0..1 through the air to its mark, 1 = it lies there, back 0..1 (home true) pulled home on its chain, also when the move ended early; roll = angle
 *     white_dove    lane, wave 1.. (which clash it leads through), bank -1..1 (it leans into its turn), dart 1..0 (it shoots through the gap), feather 1 = it has lost a tail feather, off > 0 = seconds since it flies away
 *     clash_rock    one rock over each red lane, a pair for each clash: side -1 it comes from the left, 1 from the right; up 1 = it breaks out of the road in the middle lane instead of standing at the kerb; rise 0..1 (up only: how far it is out);
 *                   come 0..1 = how far it has closed (1 = the clash); hit > 0 = seconds since the clash; back 0..1 = grinding back to its kerb (the one in the middle sinks again: rise back to 0); gone > 0 = the move ended early. It stands on the road: the road carries it past the runner
 *     anchor_stone  fly 0..1 from his hand to its place in front of the runner, 1 = it drags along the lane, back 0..1 (home true) pulled home on its rope, also when the move ended early
 *     men_inside    a spear out of the hatch of the horse (K.rigMouth in the art says where that is), at the runner when the red line ends; at the kerb it drops: gone as below
 *     axe_arrow     flies down the lane through the rings, s.t = seconds since he let go; gone > 0 = the move ended early: it falls and lies on the road
 *                   (X.HAND_SHOT.axe_arrow in the art says from which hand; without it both start between his hands as he is drawn)
 *                   (clash_rock and anchor_stone are extra: without X.PJ.clash_rock / X.PJ.anchor_stone they are not drawn, then LANE.clashing_rocks and LOOK.anchor_rope show rocks and stone; with them, only the cracks, the gravel and the rope)
 *   lanes: clashing_rocks = the 0.3 s of the clash along the whole lane, bank_of_oars, bag_of_winds
 *   ground pictures (zones over the whole lane): anchor_rope, axe_row: s.stage 0..1 falling into place, 1 and more = standing (1 + seconds), 9 = breaking up while s.left runs from 0.5 to 0 (from 0.4 when the move ended early); s.len = how far the road has run since it began (u): what stands on the road moves by it
 *   effect: shield_splinter: starts at the rim of the shield, left and right in turn (the runner would hide the middle), (s.x2, s.y2) = the runner; it flies for its first 0.14 s of 0.3 s, then breaks on him */
(function (G) {
  'use strict';
  const K = G.FOES_KIT;
  if (!K) return;
  const { SPECS, BLOW, RIDER_AT, makeBoss, MELEE_SPEC, CHAIN_SPEC, LANES_SPEC, mkDm, duelHit, duelMinGap, bTele, bInfo, bShot, bZone, impactMark, spaced, cancelTg,
    bDm, bRad, bHoldX, frontX, runnerOf, lanes, laneOf, approach, smooth, clamp01, N, rng, fx, sfx, shake, hurt, scrollSpeed } = K;
  const art = (b) => b.art || (b.art = {});
  const PULL = 0.42;                                                               // s in which a rock or an anchor is pulled home
  const OFF = 230;                                                                 // u behind the runner where a thing on the road is out of the picture

  /* ---- the pay of a right answer: he stands open, and every hit counts `openTake` times on top of the 1.2 of every opening (as in fight_underworld.js) */
  function pay(b, run, sec, a) {
    if (run.last === false || !(sec > 0)) return;
    run.rec = sec; run.dm.T = sec; run.dm.pay = true; b.opening = Math.max(N(b.opening, 0), sec); soft(b, sec, N((a || run.a).openTake, 1.3));
  }
  function soft(b, sec, take) { const m = b.mem; if (!(m.heelOn && m.heel > m.T)) m.heelAt = m.T; m.heel = m.T + sec; m.heelK = take; }
  function softShut(b) { if (!b.mem) return; b.mem.heel = 0; softStep(b); }
  /** A broken guard (1.35) counts by itself, never both. */
  function softStep(b) {
    const m = b.mem, left = N(m.heel, 0) - m.T, on = left > 0 && !(b.broken > 0) && !b.defeated;
    art(b).paid = on ? Math.max(0.01, clamp01((m.T - N(m.heelAt, m.T)) / Math.max(0.1, m.heel - N(m.heelAt, m.T)))) : 0;
    if (on === !!m.heelOn) return;
    m.heelOn = on;
    if (on) { m.heel0 = b.dmgTakenMult; b.dmgTakenMult = N(m.heel0, 1) * N(m.heelK, 1); }   // kept as it was, also when there was none: core reads "none" in its own way after a broken guard
    else if (b.broken > 0) { const Q = G.DATA && G.DATA.DUEL; b.dmgTakenMult = N(m.heel0, 1) * N(Q && Q.break && Q.break.dmgMult, 1.35); b._dmgSave = m.heel0; }   // core took the open state for his normal one
    else b.dmgTakenMult = m.heel0;
  }

  /* ---- things on the road */
  const hold = (b, world, dt) => { b.x = approach(b.x, bHoldX(b, world), 220 * dt); };
  /** To the end of a lane, there after `left` seconds. */
  const lineUp = (b, y, left, dt) => { b.y = approach(b.y, y, Math.max(70, Math.min(340, Math.abs(y - b.y) / Math.max(0.05, left))) * dt); };
  /** A thing with a height of its own (h u above the road, u = how much of its flight is over: at 0 it is in his hand). Core draws a shot's own height only
   *  while it "flies"; every other shot is 22 above the road: the 17 makes the two meet when it lands. */
  function aloft(p, h, u) { p.pdy = p.dy == null ? p.y : p.dy; p.pdalt = N(p.dalt, 17); p.dy = p.y; p.dalt = h + 17; if (u != null) p.u01 = u; p.flying = true; }
  const still = (kind, o) => Object.assign({ kind, vx: 0, vy: 0, radius: 20, damage: 0, life: 20, noHit: true, noPuff: true, persist: true, fixedAngle: true, angle: 0, gone: 0 }, o);
  function away(p) { if (p) { p.dead = true; p.life = 0; } }
  /** The move is over early: what lies on the road hurts nobody any more and passes with the road; nothing is gone from one picture to the next. */
  function drop(p) {
    if (!p || p.dead || p.gone > 0) return;
    if (p.hidden) { away(p); return; }
    let h = Math.max(0, N(p.dalt, 17) - 17), fall = 0;
    p.gone = 0.001; p.harmlessT = 9; p.armed = true; p.scrollWithRoad = true; p.vx = p.vy = 0;
    p.update = function (q, dt, world) {
      q.gone += dt;
      if (q.flying) { fall += 1400 * dt; h = Math.max(0, h - fall * dt); aloft(q, h, Math.max(0.5, N(q.u01, 1))); }
      if (q.x < runnerOf(world).x - OFF - 40 || q.gone > 2.6) away(q);
    };
  }
  /** Is there a picture of this shot? clash_rock and anchor_stone are extra: without one (then LANE.clashing_rocks and LOOK.anchor_rope show the rocks and the stone) they are not drawn at all. */
  const drawn = (kind) => !!(G.ART && G.ART.FXKIT && G.ART.FXKIT.PJ && G.ART.FXKIT.PJ[kind]);
  /** What hangs on his chain or rope comes back to his hand, however the move ended. p.back 0..1; when it is there the hand is full again (rival(), post): b.art[name] 0. */
  function reel(b, p, name) {
    const w = b.mem.road, on = b.mem.duel && !b.defeated && !(w && w.runner && w.runner.hp <= 0), A = art(b); if (!on || !(A[name] >= 2)) A[name] = 0;   // the fight itself is over: at once
    if (!p || p.dead || p.home) return;
    if (p.hidden && !p.off || !on) { away(p); return; }                           // it never left his hand
    const X = p.x - b.x + 20, Y = p.y - b.y, h0 = Math.max(0, N(p.dalt, 17) - 17), u1 = N(p.u01, 1);
    p.home = true; p.harmlessT = 9; p.back = 0; p.scrollWithRoad = false;
    p.update = function (q, dt) {
      q.back = clamp01(q.back + dt / PULL); const u = 1 - smooth(q.back); q.roll = N(q.roll, 0) + dt * 5;
      q.x = b.x - 20 + X * u; q.y = b.y + Y * u; aloft(q, h0 * u + 80 * 4 * u * (1 - u) * (h0 > 20 ? 0 : 1), u * u1); if (q.back >= 1) away(q);
    };
  }
  /** Stops a ringing sound of a move that ended early. */
  function hush() { for (let i = 0; i < arguments.length; i++) { try { if (G.SFX && typeof G.SFX.stop === 'function') G.SFX.stop(arguments[i]); } catch (err) { /* no sound */ } } }
  /** The free lane is never the one he stands in, and always the next one: first beside the runner, then beside the last free lane. */
  const nextLane = (run, world) => () => { const k = run.safe == null ? laneOf(world, runnerOf(world).y) : run.safe; return k === 1 ? (rng(world) < 0.5 ? 0 : 2) : 1; };
  const whole = (b, world, k, w) => ({ shape: 'rect', x0: -40, x1: frontX(b), y0: lanes(world)[k] - w / 2, y1: lanes(world)[k] + w / 2 });
  const inside = (b, world, q, r) => { const h = runnerOf(world); return Math.hypot(h.x - q.x, h.y - q.y) <= r; };

  /** What the riders throw starts on the road before the mount, not at the height of the saddle folded across the road. */
  Object.assign(RIDER_AT, { andromeda: [6, -128], jason: [-40, -120], odysseus: [-70, 0] });
  Object.assign(BLOW, {
    harpe_cut: 'blade', low_hook: 'spin', over_shoulder: 'blade', air_stamp: 'stomp', lap_snap: 'claw', tail_slap: 'spin', long_necks: 'claw', three_bites_down: 'claw',
    chain_lash: 'thrust', round_chain: 'spin', rock_throw: 'stomp', big_snap: 'claw', tide_and_chain: 'spin', one_sandal: 'thrust', rope_sweep: 'spin', bronze_ram: 'thrust',
    hot_stake: 'thrust', inland_oar: 'spin', men_inside: 'none', ramp_drop: 'stomp',
  });
  if (G.ART && G.ART.FXKIT && G.ART.FXKIT.HAND_SHOT) { const H = G.ART.FXKIT.HAND_SHOT, W = { chain_rock: 'w', white_dove: 'o', anchor_stone: 'w', clash_rock: 'm', men_inside: 'm', axe_arrow: 'm' }; for (const k in W) if (!H[k]) H[k] = W[k]; }   // they leave his hand: which one, the picture may say

  /* ---- a lane that stays closed for a while (Jason's anchor, Odysseus' axes): one at a time */
  const FALL = 0.5;                                                                // s it takes to break up
  function shutLane(b, world, run, k, look, life, wait) {
    const L = lanes(world), a = run.a, x1 = frontX(b), w = N(a.width, 66);
    const z = bZone(b, world, run, { shape: 'rect', x0: -40, x1, y0: L[k] - w / 2, y1: L[k] + w / 2, x: x1 / 2 - 20, y: L[k], w: x1 + 40, h: w, life: wait + life + FALL + 0.1, tick: N(a.tick, 0.5), tickDamage: 0, kind: run.id, look, stage: 0, len: 0 });
    b.mem.shut = { z, k, at: b.mem.T, wait, on: b.mem.T + wait, bite: b.mem.T + wait + 0.25, end: b.mem.T + wait + life, dmg: N(a.dps, 8) * N(a.tick, 0.5) * bDm(b, world), p: null };
    return b.mem.shut;
  }
  function shutTick(b, world, dt) {
    const s = b.mem.shut; if (!s) return;
    const T = b.mem.T, z = s.z, x1 = frontX(b);
    z.x1 = x1; z.w = x1 + 40; z.x = x1 / 2 - 20; z.len += N(scrollSpeed(world), 0) * dt;   // from his feet to the lower edge
    z.stage = T < s.on ? clamp01((T - s.at) / s.wait) * 0.999 : T < s.end ? 1 + (T - s.on) : 9;
    z.tickDamage = T >= s.bite && T < s.end ? s.dmg : 0;                            // the blow itself is a hit of its own
    if (T >= s.end) { if (s.p) reel(b, s.p, 'anchor'); z.life = Math.min(z.life, FALL); z.stage = 9; b.mem.shut = null; }
  }
  /** It just hit him: a wrong answer costs one hit, so he has `sec` to get out of the lane before it hurts again. */
  function spare(b, sec) { const s = b.mem.shut; if (s) s.bite = Math.max(s.bite, b.mem.T + sec); }
  function shutClear(b) {                                                          // it breaks up and hurts nobody any more
    const s = b.mem && b.mem.shut; if (!s) return;
    s.z.tickDamage = 0; s.z.stage = 9; s.z.life = Math.min(s.z.life, 0.4); if (s.p) reel(b, s.p, 'anchor'); b.mem.shut = null;
  }
  const OPEN_ROAD = (spec) => Object.assign({}, spec, { can(b) { return !b.mem.shut; } });
  /** A closed middle lane cuts the road in two: moves that turn the runner's own lane red wait until it is open again. */
  const TWO_SIDES = Object.assign({}, MELEE_SPEC, { can(b) { return !(b.mem.shut && b.mem.shut.k === 1); } });
  /** b.art[name] is 2 while the thing is away on its chain or rope, 0..1 while he swings it, else 0: whatever happened to the move. */
  function handFull(b, world, name, kind, id) {
    const A = art(b), v = N(A[name], 0); if (!(v > 0)) return;
    if (v >= 2 ? !(world.enemyShots || []).some((p) => p.kind === kind && p.boss && !p.dead && (!p.hidden || p.off)) : !b.mem.active.some((q) => q.id === id)) A[name] = 0;
  }
  /** Every rival of this world: what a boss keeps between his moves ends with a broken guard, a new half and his fall. */
  const rival = (id, o) => { const x = o || {}, rest = x.rest || (() => {}); makeBoss(id, {
    post(b, world, dt) { b.mem.road = world; if (b.broken > 0 || !b.mem.duel) shutClear(b); shutTick(b, world, dt); if (x.post) x.post(b, world, dt); softStep(b); },
    onPhase(b) { shutClear(b); rest(b); softShut(b); }, defeat(b) { shutClear(b); rest(b); softShut(b); } }); };

  /* ---- Perseus: while the shield is white the first blow of yours comes back as a splinter (`maxSplinters` a shield), the others ring off. Core counts them (b.ownHits), stops the damage (b.guard01) and the automatic fire (b.noAuto). */
  const SPLINTER = 0.14;                                                           // s from the shield to the runner
  /** Is an ultimate of the player running? One he cast before the shield was white goes on by itself: he cannot stop it, so it brings no splinter. */
  function ultOn() { try { const h = G.Game.getHud(); return !!(h && (h.ultSeq || h.ability && h.ability.active)); } catch (err) { return false; } }
  /** Seconds of a part of the shield in this round: the second one may have its own, shorter (climbSec2, whiteSec2). */
  const roundSec = (run, key, dflt) => N(run.k > 0 ? run.a[key + '2'] : undefined, N(run.a[key], dflt));
  function shieldDown(b) { b.guard01 = 0; b.noAuto = false; const A = art(b); A.shield = 0; A.white = 0; A.splint = 0; }
  SPECS.perseus = {
    bright_shield: {
      exclusive: true, moves: true, isDuel: true, noBeep: true,
      start(b, run) {
        const a = run.a;
        run.n = Math.max(1, Math.round(N(a.times, 1))); run.k = 0; run.p0 = 0; run.ph = 'climb'; run.got = 0; run.hitAny = false; run.fly = [];
        run.dm = mkDm(run, a); run.dm.T = roundSec(run, 'climbSec', 0.8);
      },
      /** The splinters on their way to the runner. */
      rain(b, run, world) {
        const r = runnerOf(world);
        run.fly = run.fly.filter((s) => {
          if (run.t < s.at) return true;
          const dmg = Math.min(N(run.a.splinter, 0.03) * N(r.maxHp, 100), N(r.hp, 1) - 1);   // never the last blow
          if (dmg > 0) hurt(world, dmg, 'bright_shield', { dot: true, duel: true, boss: b.id, instance: run.inst + ':s' + s.n });
          r.flashT = Math.max(N(r.flashT, 0), 0.12); fx(world, 'hurt', r.x - 4, r.y, { life: 0.3, r: 22, h: 44 });   // one feels it, but it neither pushes nor stops him
          return false;
        });
      },
      update(b, run, dt, world) {
        const a = run.a, dm = run.dm, pt = run.t - run.p0, A = art(b), climb = roundSec(run, 'climbSec', 0.8);
        if (run.ph !== 'white') hold(b, world, dt);                                // white: he has planted his feet, no blow moves him
        this.rain(b, run, world); A.splint = Math.max(0, N(A.splint, 0) - dt / 0.2);
        const next = (ph) => { run.ph = ph; run.p0 = run.t; };
        if (run.ph === 'climb') {
          dm.state = 'windup'; dm.t = pt; dm.T = climb; run.tel = clamp01(pt / climb) || 0.01; run.at = 0; A.shield = Math.max(run.tel, N(A.shield, 0) - dt / 0.25);
          b.noAuto = true;                                                         // the automatic fire stops by itself, as soon as the shield comes up: what is in the air lands before it is white. A held thumb does not stop
          if (pt >= climb) { next('white'); b.guard01 = 1; run.got = 0; run.seen = null; run.ult = ultOn() ? 0.4 : 0; run.old = (world.projectiles || []).filter((p) => !p.dead && !p.zType);   // not the fire or the poison that lies on him (Deianira's robe): it is no blow and excuses none
          run.had = {}; for (const k in b.status) run.had[k] = N(b.status[k] && b.status[k].sec, 0); run.tel = 0; A.shield = 1; A.white = 1; dm.state = 'active'; dm.t = 0; dm.T = roundSec(run, 'whiteSec', 1.6); sfx(world, 'shield_white'); }
          return false;
        }
        if (run.ph === 'white') {
          const T = roundSec(run, 'whiteSec', 1.6);
          dm.state = 'active'; dm.t = pt; dm.T = T; run.tel = 0; run.at = 0.3; A.shield = 1; A.white = 1;
          for (const k in b.status) { const q = b.status[k]; if (!(k in run.had)) delete b.status[k]; else if (q) { q.sec = Math.min(N(q.sec, 0), run.had[k]); run.had[k] = q.sec; } }   // nothing new sticks to him: no slow, no fire, no poison
          if (run.seen == null && pt >= N(a.freeSec, 0.3)) run.seen = N(b.ownHits, 0);
          if (run.ult > 0) { if (run.seen != null) run.seen = N(b.ownHits, 0); run.ult = ultOn() ? 0.4 : run.ult - dt; }   // and 0.4 s for its last arrow
          while (run.seen != null && b.ownHits > run.seen && run.got < N(a.maxSplinters, 3)) {
            const r = runnerOf(world);
            run.seen++;
            if (run.old.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < N(p.radius, 10) + bRad(b) + 40)) continue;   // it was in the air before the shield was white (an anchor on its way back)
            run.got++; run.hitAny = true; A.splint = 1;
            fx(world, 'shield_splinter', b.x - 30, b.y + ((run.got + run.k) % 2 ? -26 : 26), { life: 0.3, r: 30, h: 66, x2: r.x, y2: r.y, hostile: true });
            run.fly.push({ at: run.t + SPLINTER, n: run.k + '_' + run.got });
          }
          run.old = run.old.filter((p) => !p.dead);
          if (pt < T) return false;
          b.guard01 = 0; b.noAuto = false; A.white = 0; hush('shield_white'); run.k++;
          dm.state = 'recover'; dm.t = 0;
          if (run.k < run.n) { next('gap'); dm.T = N(a.gapSec, 0.7); return false; }
          next('recover'); run.rec = N(a.recover, 0.6); dm.T = run.rec;
          if (run.hitAny) b.opening = Math.max(N(b.opening, 0), run.rec); else pay(b, run, N(a.openSec, 1.5));   // he looks round the rim: why does nothing come?
          return false;
        }
        A.shield = Math.max(0, N(A.shield, 0) - dt / 0.25);
        if (run.ph === 'gap') { dm.t = pt; run.at = 0.5; if (pt >= N(a.gapSec, 0.7)) next('climb'); return false; }
        dm.t = pt; run.at = 0.5 + 0.5 * clamp01(pt / run.rec);
        return pt >= run.rec;
      },
      finish(b) { shieldDown(b); softShut(b); },
      abort(b) { shieldDown(b); softShut(b); hush('shield_white', 'atk_bright_shield'); },
    },
  };
  rival('perseus', { rest: shieldDown });

  /* ---- Scylla: the necks bite far out, the quiet place is at her feet. */
  const BACK = 0.35;                                                               // s the necks need to come back
  /** Her necks lie tangled on the road; she runs on where she is, beside the runner, until they are free. */
  function knotted(b, run, x0, world, dt) {
    const pt = run.t - run.p0, left = run.rec - pt;
    art(b).necks = 2 * clamp01(left / BACK);
    b.x = left > 0.4 ? Math.max(x0, runnerOf(world).x + duelMinGap()) : approach(x0, bHoldX(b, world), 420 * dt);
  }
  function neckless(b) { const A = art(b); A.necks = 0; A.right = 0; }
  const LONG_NECKS = Object.assign({}, MELEE_SPEC, {
    start(b, run, world) {
      MELEE_SPEC.start(b, run, world);
      const r0 = N(run.a.tele && run.a.tele.r0, 130);
      run.q.r0 = r0 + 0.6 * N(runnerOf(world).radius, 16);                          // whose feet touch the rim stands inside: the blow (hitArea counts 0.6 of his radius) begins exactly where `right` ends
      art(b).right = 0; run.patch = bInfo(b, world, run, { shape: 'circle', safe: true, goal: true, x: run.q.x, y: run.q.y, r: r0 - 10, delay: run.sec1, life: 0.15 });
    },
    update(b, run, dt, world) {
      const was = run.ph, x0 = b.x, r0 = N(run.a.tele && run.a.tele.r0, 130), fin = MELEE_SPEC.update(b, run, dt, world);
      if (was === 'windup' && run.ph === 'active') { run.right = run.lowDone !== true && inside(b, world, run.q, r0); art(b).right = run.right ? 1 : 2; }   // at her feet, not far away; the drawing bites past him (1) or at him (2)
      if (was !== 'recover' && run.ph === 'recover' && run.right) { pay(b, run, N(run.a.openSec, 1.6)); run.knot = run.last !== false; }
      if (run.ph === 'windup') art(b).necks = -run.tel;
      else if (run.ph === 'active') art(b).necks = 1;
      else if (run.knot) knotted(b, run, x0, world, dt);
      else art(b).necks = 1 - clamp01((run.t - run.p0) / Math.min(BACK, Math.max(0.05, run.rec)));
      return fin;
    },
    finish(b) { neckless(b); softShut(b); },
    abort(b, run) { neckless(b); softShut(b); hush('atk_long_necks'); MELEE_SPEC.abort(b, run); },
  });
  SPECS.scylla = {
    long_necks: LONG_NECKS,
    /** In to her feet, then out again: she has bitten past the runner twice, and the necks that came back are in a knot. */
    in_and_out: Object.assign({}, CHAIN_SPEC, {
      update(b, run, dt, world) {
        const s0 = run.sub, was = s0 && s0.ph, x0 = b.x, fin = CHAIN_SPEC.update(b, run, dt, world), s = run.sub;
        if (s0 && s0.id === 'long_necks' && s !== s0) { run.right = s0.right; run.pays = s0.a; }
        if (!s || s !== s0 || s.id === 'long_necks') return fin;
        if (was !== 'recover' && s.ph === 'recover' && run.right && s.lowDone !== true) { pay(b, s, N(run.pays.openSec, 1.6), run.pays); run.knot = true; }
        if (run.knot && s.ph === 'recover') knotted(b, s, x0, world, dt);
        return fin;
      },
      finish(b) { neckless(b); softShut(b); },
      abort(b, run, world) { CHAIN_SPEC.abort(b, run, world); neckless(b); softShut(b); },
    }),
  };
  rival('scylla', { rest: neckless });

  /* ---- Andromeda: a skipping rope; it stops at the first turn that hits. The circle goes with her and she stays with the runner: only a jump helps. */
  const SLACK = 0.35;
  function ropeDown(b) { const A = art(b); A.turn = 0; A.turn01 = 0; A.turning = 0; A.caught = 0; }
  const ROPE = Object.assign({}, MELEE_SPEC, {
    start(b, run, world) {
      MELEE_SPEC.start(b, run, world); run.follow = Math.max(run.follow, 1.12);     // two jumps need 1.1 s
      run.turns = 0; art(b).turning = 1;
    },
    update(b, run, dt, world) {
      const a = run.a, A = art(b), was = run.ph, r = runnerOf(world);
      if (run.ph !== 'recover') { hold(b, world, dt); b.y = approach(b.y, r.y, 120 * dt); }
      // the shared shape counts the last moments of one turn as the next one (its number goes up at the impact): here each turn keeps its own number
      const k = run.ph === 'active' && run.q2 ? 1 : 0; run.i -= k; const fin = MELEE_SPEC.update(b, run, dt, world); run.i += k;
      if (was === 'windup' && run.ph === 'active') {
        run.turns++; run.hitAt = run.t; sfx(world, 'chain_turn');
        if (run.q2 && run.i === run.hits - 1 && a.lastR) run.q2.r = a.lastR;        // the third turn is the tail: a little wider
      }
      if (run.ph === 'active' && run.lowDone && !run.stop) {                       // caught: no second hit in one warning
        run.stop = true; run.q2 = null; run.hits = run.turns; run.i = run.turns - 1;
        for (const tg of run.own) cancelTg(tg);
      }
      for (const q of [run.q, run.q2]) if (q) { q.x = b.x; q.y = b.y; }
      for (const tg of run.own) if (tg && !tg.done && !tg.cancelled) { tg.x = b.x; tg.y = b.y; if (run.q2 && run.q2.r > tg.r) tg.r = run.q2.r; if (tg.laneWave == null) tg.laneWave = run.turns; }   // each turn is a warning of its own, also for AUTO (duelThreat)
      if (run.stop) { A.caught = clamp01((run.t - run.hitAt) / SLACK); A.turning = 0; }
      else if (run.ph === 'recover' || run.ph === 'active' && !run.q2) { A.turn = run.turns; A.turn01 = 0; A.turning = run.ph === 'recover' ? 0 : 1; }
      else { A.turn = run.turns; A.turn01 = clamp01((run.t - run.teleAt) / (run.turns ? run.follow : run.sec1)) * 0.999; }
      if (was !== 'recover' && run.ph === 'recover') { if (run.stop) A.turn = 0; else pay(b, run, N(a.openSec, 1.6)); }   // the chain wraps round her own arm
      return fin;
    },
    finish(b) { ropeDown(b); softShut(b); },
    abort(b, run) { MELEE_SPEC.abort(b, run); ropeDown(b); softShut(b); hush('chain_turn', 'atk_round_chain', 'atk_tide_and_chain'); },
  });
  const THROW = 0.42, LIES = 0.22;                                                 // s: the rock flies, lies on the road
  SPECS.andromeda = {
    round_chain: ROPE, tide_and_chain: ROPE,
    rock_throw: Object.assign({}, MELEE_SPEC, {
      start(b, run, world) {
        MELEE_SPEC.start(b, run, world);
        run.p = bShot(b, world, run, still('chain_rock', { x: b.x - 20, y: b.y, radius: 22, hidden: true, fly: 0, back: 0, roll: 0 }));
        aloft(run.p, 0, 0);
      },
      update(b, run, dt, world) {
        const fin = MELEE_SPEC.update(b, run, dt, world), p = run.p, A = art(b), T = run.sec1, t = run.t, out = T - Math.min(THROW, T * 0.6);
        if (t < out) { A.rock = Math.max(0.01, clamp01(t / out)); return fin; }
        if (p.home || p.dead) return fin;                                          // on its way back, or back in her hand
        if (p.hidden) { p.hidden = false; p.x0 = b.x - 20; p.y0 = b.y; p.x = p.px = p.x0; p.y = p.py = p.y0; A.rock = 2; }
        p.roll += dt * (p.fly < 1 ? 14 : 0);
        const u = p.fly = clamp01((t - out) / (T - out));
        p.x = p.x0 + (run.q.x - p.x0) * u; p.y = p.y0 + (run.q.y - p.y0) * u; aloft(p, 110 * 4 * u * (1 - u), u);
        if (u >= 1 && !run.down) { run.down = true; shake(world, 0.2); }
        if (t >= T + LIES) reel(b, p, 'rock');
        return fin;
      },
      finish(b, run) { reel(b, run.p, 'rock'); },
      abort(b, run) { MELEE_SPEC.abort(b, run); reel(b, run.p, 'rock'); hush('atk_rock_throw'); },
    }),
  };
  rival('andromeda', { post(b, world) { handFull(b, world, 'rock', 'chain_rock', 'rock_throw'); }, rest(b) { ropeDown(b); art(b).rock = 0; } });

  /* ---- Jason: the dove flies the free lane; the anchor closes a lane. */
  const SLAM = 0.4, AT = 22;                                                       // s in which two rocks close; u before the runner where they meet
  const EDGE = 302;                                                                // the road's far kerb: the core draws what is beyond it up in the sky
  /** Where a rock stands across the road. Beyond the left kerb its true place stays at the kerb and only the picture goes on, along the ground (core.js fromHand: _hand.lat, u). */
  function stand(p, y) { p.y = Math.max(EDGE, y); const q = p._hand || (p._hand = { lat: 0, alt: 0, x0: 0, y0: 0, got: false, on: true }); q.lat = y - p.y; q.got = q.lat < 0; p.at = y; }
  /** The one in the middle goes back down where it came out: that lane may be the free one of the next clash. */
  function sink(p, dt) { p.rise = clamp01(p.rise - dt / 0.3); if (p.rise <= 0) away(p); }
  /** The two rocks of the clash that is announced now. They stand on the road, so the road brings them; the clash is where the runner is. */
  function cliffs(b, world, run) {
    const pic = drawn('clash_rock'), c = run.cur, L = lanes(world), v = Math.max(120, N(scrollSpeed(world), 200)), r = runnerOf(world), out = [];
    c.lanes.forEach((k, i) => {
      const side = i ? 1 : -1, up = k === 1 ? 1 : 0, y0 = up ? L[1] - side * 10 : k === 0 ? L[0] - 78 : L[2] + 78, y1 = L[k] + side * (Math.abs(c.lanes[0] - c.lanes[1]) === 1 ? -4 : 12);
      out.push(bShot(b, world, run, still('clash_rock', { x: r.x + AT + v * c.T, y: y0, radius: 33, lane: k, side, up, wave: c.i + 1, rise: up ? 0 : 1, come: 0, back: 0, hit: 0, left: c.T, y0, harmlessT: 99, hidden: !!up || !pic, pic,
        update(p, dt, wd) {
          const h = runnerOf(wd), near = b.x - 46 - h.x;                           // the one in the middle breaks out of the road between him and the runner
          if (p.hit > 0) { p.hit += dt; p.x -= v * dt; if (up) { if (p.hit > 0.2) sink(p, dt); return; } p.back = smooth((p.hit - 0.14) / 0.4); stand(p, y1 + (y0 - y1) * p.back); if (p.x < h.x - OFF || p.hit > 2.2) away(p); return; }
          p.left = Math.max(0, p.left - dt); p.x = h.x + AT + v * p.left;
          if (up && !p.out && p.x < h.x + near) { p.out = true; p.hidden = !pic; p.px = p.x; fx(wd, 'dust', p.x, p.y, { life: 0.4, r: 26, ground: true }); }
          if (p.out) p.rise = clamp01(p.rise + dt / 0.16);
          const u = clamp01(1 - p.left / SLAM); p.come = u * u; stand(p, y0 + (y1 - y0) * p.come);
        } })));
      stand(out[out.length - 1], y0);
    });
    run.rocks = run.rocks.concat(out); c.rocks = out;
  }
  /** The move is over early: they do not close any more and pass with the road. */
  function letPass(p) {
    if (!p || p.dead) return; if (p.hidden) { away(p); return; }
    if (p.hit > 0) return;
    p.gone = 0.001; p.scrollWithRoad = true; const c0 = p.come, y = p.at;
    p.update = function (q, dt, wd) { q.gone += dt; q.come = c0 * (1 - clamp01(q.gone / 0.4)); stand(q, q.y0 + (y - q.y0) * (1 - clamp01(q.gone / 0.4))); if (q.up) sink(q, dt); if (q.x < runnerOf(wd).x - OFF || q.gone > 2.6) away(q); };
  }
  function dove(b, world, run) {
    const p = bShot(b, world, run, still('white_dove', { x: b.x - 14, y: b.y, radius: 14, lane: run.safe, wave: 1, bank: 0, dart: 0, feather: 0, off: 0, u: 0, x0: b.x - 14, y0: b.y,
      update(q, dt, wd) {
        const h = runnerOf(wd), Y = lanes(wd)[q.lane], y0 = q.y;
        if (q.off > 0) { q.off += dt; q.x += (160 + 300 * q.off) * dt; aloft(q, 52 + 60 * q.off + 330 * q.off * q.off, 1); q.bank *= 1 - Math.min(1, 6 * dt); if (q.off > 1.3) away(q); return; }
        q.dart = Math.max(0, q.dart - dt / 0.45);
        const X = h.x + 84 + 60 * Math.sin(Math.PI * q.dart), beat = 5 * Math.sin(q.t * 7);
        if (q.u < 1) { q.u = clamp01(q.u + dt / 0.5); const s = smooth(q.u); q.x = q.x0 + (X - q.x0) * s; q.y = q.y0 + (Y - q.y0) * s; aloft(q, (52 + beat) * s + 34 * Math.sin(Math.PI * s), s); }
        else { q.x = approach(q.x, X, 380 * dt); q.y = approach(q.y, Y, 280 * dt); aloft(q, 52 + beat, 1); }
        q.bank = approach(q.bank, dt > 0 ? Math.max(-1, Math.min(1, (q.y - y0) / dt / 200)) : 0, 7 * dt);
      } }));
    aloft(p, 0, 0);
    return p;
  }
  function doveOff(p) { if (p && !p.dead && !(p.off > 0)) { p.off = 0.001; p.home = true; } }
  const LAND = 72, beside = (k) => (k === 2 ? -30 : 30);                           // u before the runner where the anchor drags along, and to the side (of the outer lanes the inner one): on the edge of its lane, or the runner would stand before it and hide it
  SPECS.jason = {
    one_sandal: TWO_SIDES, bronze_ram: TWO_SIDES,
    /** He sweeps with the anchor he threw: it comes home first (0.42 s of the 0.85 s warning), and its lane is open again. */
    rope_sweep: Object.assign({}, MELEE_SPEC, { start(b, run, world) { shutClear(b); MELEE_SPEC.start(b, run, world); } }),
    /** The oars need the whole road: the anchor comes home first. Else its lane went on biting under the blue marks that say "jump". */
    bank_of_oars: Object.assign({}, LANES_SPEC, { start(b, run, world) { shutClear(b); LANES_SPEC.start(b, run, world); } }),
    clashing_rocks: OPEN_ROAD(Object.assign({}, LANES_SPEC, {
      start(b, run, world) {
        run.pick = nextLane(run, world); run.rocks = [];
        LANES_SPEC.start(b, run, world);
        cliffs(b, world, run); run.dove = dove(b, world, run);
      },
      update(b, run, dt, world) {
        const was = run.ph, n = run.waves.length, fin = LANES_SPEC.update(b, run, dt, world), d = run.dove;
        if (run.waves.length > n) {
          const c = run.waves[n], L = lanes(world);
          for (const p of c.rocks) { p.hidden = !p.pic; p.rise = 1; p.left = 0; p.come = 1; p.hit = 0.001; p.home = true; }
          sfx(world, 'rocks_clash'); shake(world, 0.35); d.dart = 1; if (n === 2) d.feather = 1;
          fx(world, 'dust', runnerOf(world).x + AT, (L[c.lanes[0]] + L[c.lanes[1]]) / 2, { life: 0.5, r: 34 });
          if (run.cur) { cliffs(b, world, run); d.lane = run.cur.safe; d.wave = run.waves.length + 1; }
        }
        if (was !== 'recover' && run.ph === 'recover') { doveOff(d); if (!run.waves.some((c) => c.hit)) pay(b, run, N(run.a.openSec, 1.5)); }
        return fin;
      },
      finish(b, run) { doveOff(run.dove); softShut(b); },
      abort(b, run) { doveOff(run.dove); for (const p of run.rocks) letPass(p); softShut(b); hush('rocks_clash', 'atk_clashing_rocks'); },
    })),
    anchor_drop: {
      exclusive: true, moves: true, isDuel: true,
      can(b) { return !b.mem.shut; },
      start(b, run, world) {
        const a = run.a, k = laneOf(world, runnerOf(world).y), w = N(a.width, 66);
        run.k = k; run.T = spaced(b, a, N(a.tele.sec, 0.95)); run.i = 0;
        bTele(b, world, run, { shape: 'lane', lane: k, x: frontX(b), y: lanes(world)[k], width: w, len: frontX(b) + 20, dir: -1, delay: run.T });
        const s = shutLane(b, world, run, k, 'anchor_rope', N(a.stay, 3), run.T), out = run.T - 0.45;
        s.p = bShot(b, world, run, still('anchor_stone', { x: b.x - 20, y: b.y, radius: 22, hidden: true, fly: 0, back: 0, lane: k, puff: 0,
          update(p, dt, wd) {                                                      // it goes on beside his next moves
            const h = runnerOf(wd), X = h.x + LAND, Y = lanes(wd)[k] + beside(k);
            if (p.t < out) { p.x = b.x - 20; p.y = b.y; return; }
            if (!p.off) { p.off = true; p.hidden = !drawn('anchor_stone'); p.x0 = p.x = p.px = b.x - 20; p.y0 = p.y = p.py = b.y; }
            if (p.fly < 1) { p.fly = clamp01((p.t - out) / 0.45); const u = p.fly; p.x = p.x0 + (X - p.x0) * u; p.y = p.y0 + (Y - p.y0) * u; aloft(p, 130 * 4 * u * (1 - u), u); return; }
            p.x = approach(p.x, X, 300 * dt); p.y = Y; aloft(p, 0, 1);
            p.puff -= dt; if (p.puff <= 0) { p.puff = 0.16; fx(wd, 'dust', p.x, p.y, { life: 0.35, r: 13, ground: true }); }   // it ploughs through the road
          } }));
        aloft(s.p, 0, 0);
        run.dm = mkDm(run, a); run.dm.T = run.T; run.rec = N(a.recover, 0.9); run.out = out;
      },
      update(b, run, dt, world) {
        const a = run.a, dm = run.dm, A = art(b); hold(b, world, dt);
        if (run.t < run.T) { dm.t = run.t; run.tel = clamp01(run.t / run.T) || 0.01; run.at = 0; A.anchor = run.t < run.out ? Math.max(0.01, clamp01(run.t / run.out)) : 2; return false; }
        if (run.fell == null) {
          run.fell = run.t; run.tel = 0; impactMark(b, false); shake(world, 0.3); dm.state = 'active'; dm.T = 0.12;
          fx(world, 'dust', runnerOf(world).x + LAND, lanes(world)[run.k] + beside(run.k), { life: 0.45, r: 32 });
          duelHit(b, world, run, whole(b, world, run.k, N(a.width, 66)), N(a.damage, 14) * bDm(b, world), N(a.knock, 60)) && spare(b, 1.2); b.opening = Math.max(N(b.opening, 0), run.rec);
        }
        const pt = run.t - run.fell; dm.t = pt; run.at = 0.5 + 0.5 * clamp01(pt / run.rec);
        if (pt >= 0.12) { dm.state = 'recover'; dm.t = pt - 0.12; dm.T = Math.max(0.1, run.rec - 0.12); }
        return pt >= run.rec;
      },
      abort(b) { shutClear(b); hush('atk_anchor_drop'); },
    },
  };
  rival('jason', {
    post(b, world) { handFull(b, world, 'anchor', 'anchor_stone', 'anchor_drop'); },
  });

  /* ---- Odysseus: twelve axes fall into your lane, then one arrow goes through all of them. */
  const ARROW = 1600, LOOSE = 0.15;
  /** A spear that reaches the kerb goes no further: it drops there and passes with the road (what is beyond the kerb the core draws up in the sky). */
  function stick(p) { const y = Math.max(EDGE + 6, Math.min(502, p.y)); if (y !== p.y) { const k = p.vy ? (p.y - y) / p.vy : 0; p.x -= p.vx * k; p.y = y; p.home = false; drop(p); } }
  /** A spear comes out of the hatch the picture shows (its mouth, s.mouthOut), not out of his hands: the core takes it from there to its true way (core.js fromHand). Only the picture. */
  function fromHatch(b, p) {
    const s = b._s, m = s && s.mouthOut, H = b._hi, f = G.CAM && G.CAM.frame ? G.CAM.frame() : null; if (!m || !H || Math.abs(N(s.t, 0) - N(m.t, -9)) > 0.25) return p;
    p._hand = { lat: H.lat + m.x * H.kMul / Math.max(0.5, N(f && f.latMul, 1.15)) - p.y, alt: H.alt + Math.max(0, -m.y) * H.kMul - 22, x0: p.x, y0: p.y, got: true, on: true }; return p;
  }
  SPECS.odysseus = {
    /** The men in the horse throw one spear after the other. Each is AT the runner when its warning ends (as everywhere: red gone = it is over), not a quarter of a second later, when he runs for the next one. */
    men_inside: Object.assign({}, MELEE_SPEC, {
      update(b, run, dt, world) {
        const a = run.a, was = run.ph, i = run.i, q = run.q, S = run.spears || (run.spears = []), v = N(a.speed, 900), L = world.enemyShots;
        if (was === 'windup' && run.sent !== i) {
          const r = runnerOf(world), left = (i === 0 ? run.sec1 : run.follow) - (run.t - run.teleAt);
          if (left <= Math.hypot(r.x - q.x, r.y - q.y) / v) {
            run.sent = i; const p = bShot(b, world, run, still(run.id, { update: stick, x: q.x, y: q.y, vx: Math.cos(q.angle) * v, vy: Math.sin(q.angle) * v, radius: 6, life: 0.8, angle: q.angle, fixedAngle: false, home: true })); S.push(fromHatch(b, p));
          }
        }
        const n = L ? L.length : 0, fin = MELEE_SPEC.update(b, run, dt, world);
        if (was === 'windup' && run.ph === 'active') {
          if (L) for (let k = n; k < L.length; k++) if (L[k].kind === run.id && !L[k].noHit) away(L[k]);   // the shared shape would send it only now
          const j = run.i; run.i = i; if (duelHit(b, world, run, q, N(a.damage, 7) * bDm(b, world), N(a.knock, 0))) away(S[S.length - 1]); run.i = j;   // the one that hit him does not fly on
        }
        return fin;
      },
      abort(b, run) { MELEE_SPEC.abort(b, run); const r = b.mem.road && b.mem.road.runner; for (const p of run.spears || []) if (r && p.x > r.x + 10) { p.home = false; drop(p); } },
    }),
    ramp_drop: Object.assign({}, MELEE_SPEC, { abort(b, run, world) { MELEE_SPEC.abort(b, run); for (const q of world.rings || []) if (q.boss && q.instance === run.inst) q.dead = true; } }),   // its ring ends with it
    bag_of_winds: OPEN_ROAD(LANES_SPEC),
    twelve_axes: {
      exclusive: true, moves: true, isDuel: true,
      can(b) { return !b.mem.shut; },
      row(b, run, world) {
        const a = run.a, k = laneOf(world, runnerOf(world).y), T = run.k === 0 ? spaced(b, a, N(a.tele.sec, 1.1)) : N(a.tele.sec, 1.1);
        shutClear(b); run.lane = k; run.p0 = run.t; run.T = T; run.ph = 'windup'; run.arrow = null; run.shot = false;
        const tg = bTele(b, world, run, { shape: 'lane', lane: k, x: frontX(b), y: lanes(world)[k], width: N(a.width, 66), len: frontX(b) + 20, dir: -1, delay: T, laneWave: run.k });
        if (tg) tg.instance = run.inst + ':' + run.k;
        shutLane(b, world, run, k, 'axe_row', N(a.stay, 1.4), T);
        if (run.k > 0) sfx(world, 'atk_twelve_axes');
      },
      start(b, run, world) { run.k = 0; run.n = Math.max(1, Math.round(N(run.a.rounds, 1))); run.hitAny = false; run.dm = mkDm(run, run.a); this.row(b, run, world); run.dm.T = run.T; },
      update(b, run, dt, world) {
        const a = run.a, dm = run.dm, pt = run.t - run.p0, A = art(b); hold(b, world, dt);
        if (run.ph === 'windup') {
          dm.state = 'windup'; dm.t = pt; dm.T = run.T; run.tel = clamp01(pt / run.T) || 0.01; run.at = 0; A.axes = run.tel;
          lineUp(b, lanes(world)[run.lane], run.T * 0.75 - pt, dt);                 // he stands at the end of the row
          const way = Math.max(0, frontX(b) - runnerOf(world).x);
          if (!run.shot && run.T - pt <= way / ARROW) {                            // the arrow is at the runner when the warning ends
            run.shot = true; sfx(world, 'axes_arrow');
            run.arrow = bShot(b, world, run, still('axe_arrow', { x: frontX(b), y: lanes(world)[run.lane], vx: -ARROW, radius: 10, life: 0.6, angle: Math.PI, lane: run.lane }));
          }
          if (pt < run.T) return false;
          run.i = run.k; run.ph = 'shot'; run.p0 = run.t; run.tel = 0; dm.state = 'active'; dm.t = 0; dm.T = LOOSE; impactMark(b, false);
          if (duelHit(b, world, run, whole(b, world, run.lane, N(a.width, 66)), N(a.damage, 22) * bDm(b, world), N(a.knock, 60))) { run.hitAny = true; spare(b, 9); }
          return false;
        }
        if (run.ph === 'shot') {
          run.at = 0.4; dm.t = pt; A.axes = 1;
          if (pt < LOOSE) return false;
          run.k++; A.axes = 0; dm.state = 'recover'; dm.t = 0;
          if (run.k < run.n) { run.ph = 'wait'; dm.T = Math.max(0.1, N(a.gap, 1.4) - N(a.tele.sec, 1.1) - LOOSE); return false; }
          run.ph = 'recover'; run.p0 = run.t; run.rec = N(a.recover, 0.8); dm.T = run.rec;
          if (run.hitAny) b.opening = Math.max(N(b.opening, 0), run.rec); else pay(b, run, N(a.openSec, 1.4));
          return false;
        }
        if (run.ph === 'wait') { dm.t = pt - LOOSE; if (pt >= Math.max(LOOSE + 0.1, N(a.gap, 1.4) - N(a.tele.sec, 1.1))) this.row(b, run, world); return false; }
        dm.t = pt; run.at = 0.5 + 0.5 * clamp01(pt / run.rec);
        return pt >= run.rec;
      },
      finish(b) { art(b).axes = 0; softShut(b); },
      abort(b, run) { shutClear(b); drop(run.arrow); art(b).axes = 0; softShut(b); hush('atk_twelve_axes', 'axes_arrow'); },
    },
  };
  rival('odysseus', { rest(b) { art(b).axes = 0; } });
})(window.G = window.G || {});

/* ======================================================================== kit ======================================================================== */
/* KIT AND SOUND of the Ocean's own rivals (RIVALS.md E4, E5; goes into js/fight_ocean.js after fight.js).
 * 1. The eight weapons, four ultimates and four traits of Scylla, Andromeda, Jason and Odysseus (needs G.WEAPONS_KIT).
 * 2. The sounds of the five fights and of the four new heroes (needs G.SFX.KIT).
 *
 * FOR THE PICTURES. What the hits do and what is drawn read the same numbers: G.WEAPONS_KIT.OW below. Everything here is a shot (X.PJ.<kind>), nothing hits before its picture is there.
 *   quick_heads, nine_heads   a thrust like the Pelian Spear's (s.phase 'thrust', s.lp, s.t01, 0.24 s): one neck. s.head 0 = the left one, 1 = the right one, 2 = the middle one, 3.. = more;
 *                             s.all = all of them bite at once (each 4th volley of More Heads). light_head: one head that flies up at a flyer (s.head too).
 *   far_bite                  s.phase 'neck': the neck runs from her back to the jaw. s.wpts / s.lp: [0] = where it leaves her back, [1] = the jaw, on the road and in the sky. s.reach01 0..1 how far it is out,
 *                             s.bite01 0 = jaw open, 1 = shut (it shuts in the picture of the hit), s.n = 0 first neck, 1 second neck.
 *   free_chain, tide_chain    s.phase 'swing': the chain on its way round. s.a = the angle at which it is now (radians, 0 = up the road), s.a0 where it began, s.dir +1 or -1, s.len, s.t01 0..1 the swing,
 *                             s.left01 1..0 while it falls together afterwards, s.full = all the way round. light_chain: the end of the chain that flies up at a flyer.
 *   rock_and_chain            s.phase 'turn': the same fields; the rock is s.len away from her at the angle s.a; s.turn = 0 first turn, 1 second.
 *   stone_anchor, iron_anchor s.stage 0 = flies out (s.angle), 1 = lies on the road (s.lie01 0..1, s.hold = the radius in which it holds), 2 = is pulled home by its rope. s.hand = [x, y, alt] of the hand that has the rope.
 *   symplegades               s.phase 'clash', x = the middle of the strip, s.width = its depth along the road, s.k01 0 = both rocks at the kerbs, 1 = together, s.n = how many times they have met, s.gone01 0..1 while they grind home.
 *   four_winds, open_bag      s.wind 0 north, 1 south, 2 east, 3 west.
 *   through_the_axes          s.phase 'charge', one arrow on the road, s.met = how many it has gone through (0 to 11), s.fxT = seconds since it began.
 * Effects: anchor_dust, wind_puff (s.wind), axe_ping (s.n), jaw_snap: small ones where a blow lands; without a picture of their own one of the game's is used.
 * Ultimates (X.WFX.ab_...): s.age is the time since the cast, s.ab.mem holds what they do now, every step up to date:
 *   all_six          mem.heads.list = six of {i, x, y, alt (the jaw), open 0..1, out 0..1, bites}. The necks leave her back at the hero's place.
 *   call_ketos       mem.ketos.list = two of {x, y (where he comes down), t (seconds since the bulge), u (0..1 of the leap, below 0 = only the bulge, above 1 = he has landed)}. OW.ketos.body(u) = {x, alt, nose} of the arc.
 *   aboard_the_argo  mem.argo = {t0, on (he stands on her), end (when the ride was over, or null), touch (the last time she ran somebody down)}. She is where the hero is. The ride can end early (the boss falls).
 *   gift_horse       mem.horse = {t0, x, y, come 0..1, open (the second at which the hatch opens), knocks, men: eight of {i, x, y, out 0..1, hits, hitT, gone}}. */
if (typeof G !== 'undefined' && G.WEAPONS_KIT) (() => {
  const K = G.WEAPONS_KIT, { DEG, BIG, TAU } = K, D = () => G.DATA || {};
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), c01 = (v) => clamp(v, 0, 1), smooth = (u) => { u = c01(u); return u * u * (3 - 2 * u); };
  /** A picture that may not be there yet: its own name when the art has it, else one of the game's. */
  const has = (T, own, old) => { const X = G.ART && G.ART.FXKIT; return X && X[T] && !X[T][own] ? old : own; };
  const fxName = (own, old) => has('FX', own, old), shotName = (own, old) => has('PJ', own, old);

  /* ============================================================ the numbers the hits and the pictures share */
  const OW = K.OW = {
    neck: { out: 0.1, hold: 0.08, back: 0.2, second: 0.14 },          // Far Bite: seconds
    chain: { sec: 0.16, full: 0.3, fall: 0.12 },                      // Free Chain: a swing, a full turn, and how long it takes to come to rest
    turn: { fall: 0.16 },
    anchor: { hold: 60 },
    rocks: { meet: 0.35, stand: 0.12, apart: 0.2, again: 0.17, gone: 0.45, half: 0.42 },   // the second clash: they go apart to `half` of the way and meet again
    winds: { twice: 0.6 },
    heads: { out: 0.3, bites: [0.4, 0.8, 1.2], step: 0.02, back: 1.28, end: 1.6 },
    ketos: { leaps: [[0, 0.4, 0.9], [1.0, 1.3, 1.9]], end: 2.4, high: 210, from: 150,     // each: the road bulges, he leaps, he lands
      /** Where he is on his arc, u 0..1: x along the road from the landing place, alt over it, nose = which way he points (radians, up is positive). */
      body(u) { const k = OW.ketos; u = c01(u); return { x: (u - 1) * k.from, alt: k.high * 4 * u * (1 - u), nose: Math.atan2(k.high * 4 * (1 - 2 * u), k.from) }; } },
    argo: { come: 0.4, out: 0.6, back: 70, bow: 120, half: 46, high: 130, grace: 0.5 },   // what she touches: this far behind him, before him and to each side
    horse: { come: 0.4, ahead: 200, lure: 300, bossOpen: 1.5, men: 8, fan: 0.3, run: 430, gap: 0.45, reach: 34, stay: 2.4 },
  };

  /* ============================================================ the heroes: attack weapon, ultimate, trait */
  K.addHero('scylla', { attack: 'quick_heads', ability: 'all_six', trait: 'six_mouths' });
  K.addHero('andromeda', { attack: 'free_chain', ability: 'call_ketos', trait: 'unchained' });
  K.addHero('jason', { attack: 'stone_anchor', ability: 'aboard_the_argo', trait: 'good_crew' });
  K.addHero('odysseus', { attack: 'four_winds', ability: 'gift_horse', trait: 'no_name' });

  /* ============================================================ small helpers */
  /** Where an enemy's body is: {x, y across the road, alt}. */
  const bodyAt = (world, e) => { if (K.layerOf(e) === 'air') { const q = K.airOf(world, e); return { x: q.x, y: q.lat, alt: q.alt }; } return { x: num(e.x, 0), y: num(e.y, 405), alt: e.isBoss ? 60 : 30 }; };
  const latOf = (world, e) => (K.layerOf(e) === 'air' ? K.airOf(world, e).lat : num(e.y, 405));
  /** The dust of an ultimate, as long as its picture does not bring its own (that one goes see-through over a red or blue mark, a cloud of the core does not). */
  const plainDust = (world, id, kind, x, y, o) => { const X = G.ART && G.ART.FXKIT; if (!(X && X.WFX && X.WFX['ab_' + id])) K.fxAdd(world, kind, x, y, o); };
  const shake = (world, k, sec) => { if (typeof world.shake === 'function') world.shake(k, sec); };
  const small = (world, own, old, x, y, o) => K.fxAdd(world, fxName(own, old), x, y, o);

  /** How high a throw flies on the road (the picture only; what it hits is decided on the road): from the hand in a bow over his own head, so that he does not hide it, and down to `low` where it is meant for. 78 is the most the game allows a shot on the road. */
  const bowAlt = (d, D, from, low, peak) => { const u = c01(d / Math.max(1, D)); return Math.min(78, from + (low - from) * smooth(u) + peak * 4 * u * (1 - u)); };

  /* ============================================================ Scylla */
  /** One head bites: everything in the cone in front of the jaw. Returns how many it hurt. */
  function headBite(c, i, t0, all) {
    const { S: Sx, o, world } = c, len = num(Sx.range, 180) * c.am, dmg = num(Sx.damage, 8), ap = K.aimPick(c, len + 12, 0, 0);
    let t = t0 && K.hittable(t0) && Math.hypot(t0.x - o.x, t0.y - o.y) - K.eR(t0) <= len + 12 ? t0 : ap ? ap.t : K.nearest(world, o.x, o.y, len + 12);   // aimed by hand they bite where the arrow points, met or not
    if (!t && !ap && !(c.layer === 'air' && t0)) return 0;   // into the sky they fly farther than the necks reach on the road
    if (c.layer === 'air') {
      const h = K.handOf(c);
      const p = K.airShot(c, { kind: shotName('light_head', 'light_stab'), x: h.x, y: h.y, ang: ap ? ap.ang : 0, speed: 900, radius: 16, damage: dmg, pierce: 2 }, false); if (p) p.head = i;
      return 1;
    }
    const ang = t ? K.launch(Math.atan2(t.y - o.y, t.x - o.x)) : ap.ang, half = num(Sx.spread, 50) / 2 * DEG, hs = K.hsrc(c), hw = clamp(len * Math.tan(half) * 0.36, 12, 16);
    const list = K.inCone(world, o.x, o.y, ang, half, len); for (const e of list) K.hitE(hs, e, dmg, {});
    const p = K.stab(c, { len, ang, t, hw });
    if (p) { p.head = i; p.all = !!all; if (i < 2) { const side = i ? 1 : -1; p.stab = Object.assign({ side }, K.stabReach(c, t, ang, len, hw, side)); K.stabPts(p); } }   // the left head comes round her left side, the right one round her right side
    return list.length;
  }
  K.addWeapon('quick_heads', {
    reach(c) { return num(c.S.range, 180) * c.am + 12; },
    fire(c) {
      const { S: Sx, P, w, world } = c, ap = K.aimPick(c, num(Sx.range, 180) * c.am + 12, 0, 0), t = ap ? ap.t : c.tgt; if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 3) + c.ca), gap = num(Sx.gap, 0.12), nth = c.ev ? Math.max(2, Math.round(num(P.every, 4))) : 0; w.mem.volleys = num(w.mem.volleys, 0) + 1;
      if (nth && w.mem.volleys % nth === 0) {   // More Heads: all of them at once, and she is fed
        let met = 0; for (let i = 0; i < n; i++) met += headBite(c, i, t, true);
        if (met > 0) K.healRunner(world, num(P.heal, 1), 'more_heads');
        K.csfx(c, 'fire_' + c.kind); K.csfx(c, 'heads_all'); return true;
      }
      for (let i = 0; i < n; i++) { const go = () => { headBite(c, i, t, false); K.csfx(c, 'fire_' + c.kind); }; if (i === 0) go(); else K.enqueue(c, gap * i, go); }
      return true;
    },
  }, { aim: 'melee', evo: 'nine_heads' });

  /* The neck runs out to him, the jaw shuts, and it comes home with what it has. It bites the strongest one it can reach (and who stands in its mouth with him), on the road or in the sky. */
  K.addWeapon('far_bite', {
    reach(c) { return num(c.S.range, 420) + 12; },
    skyReach(c) { return num(c.S.range, 420) + 12; },
    fire(c) {
      const { S: Sx, o, world } = c, range = num(Sx.range, 420), n = Math.max(1, num(Sx.count, 1) + c.ca), L = K.strongestN(world, o.x, o.y, range, Math.max(4, n)).filter((e) => !e.prop || e === c.tgt);
      if (c.chosen && c.tgt) { const i = L.indexOf(c.tgt); if (i >= 0) L.splice(i, 1); L.unshift(c.tgt); }
      if (!L.length) return false;
      const N = OW.neck, hs = K.hsrc(c), dmg = num(Sx.damage, 40), jaw = num(Sx.width, 28) * 0.5 * c.am + 6, pull = num(Sx.pull, 30) * c.km;
      for (let i = 0; i < n; i++) {
        const go = () => {
          let e = L[i % L.length]; if (!K.hittable(e)) e = K.strongestN(world, o.x, o.y, range, 1)[0]; if (!e) return;
          const side = i % 2 ? 1 : -1, p = K.carrier(c, { kind: c.base, phase: 'neck', x: o.x, y: K.roadY(o.y), alt: 62, radius: jaw, width: num(Sx.width, 28) * c.am, life: N.out + N.hold + N.back, maxLife: N.out + N.hold + N.back, fixedAngle: true, smear: false,
            update(pp, dt, w2) {
              pp.age += dt; const t = pp.age, out = t < N.out ? smooth(t / N.out) : t < N.out + N.hold ? 1 : 1 - smooth((t - N.out - N.hold) / N.back);
              if (pp.prey && K.hittable(pp.prey) && !pp.let) { const q = bodyAt(w2, pp.prey); pp.goal[0] = q.x; pp.goal[1] = q.y; pp.goal[2] = q.alt; }
              if (!pp.bit && t >= N.out) {
                pp.bit = true; pp.let = true; pp.bite01 = 1;
                if (!K.quiet(w2, pp)) {
                  const X = pp.goal, sky = K.layerOf(pp.prey) === 'air', L2 = K.hittable(pp.prey) ? [pp.prey] : []; for (const q of K.enemiesOf(w2)) if (q !== pp.prey && K.hittable(q) && (K.layerOf(q) === 'air') === sky && Math.hypot(q.x - X[0], latOf(w2, q) - X[1]) <= jaw + K.eR(q) * 0.5) L2.push(q);
                  for (const q of L2) { K.hitE(hs, q, dmg, {}); if (!q.isBoss && pull > 0) { const dx = o.x + 60 - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1; if (dx < 0) K.pushEnemy(w2, q, dx / d * pull, dy / d * pull, c.src); } }
                  small(w2, 'jaw_snap', 'hit_spark', X[0], X[1], { r: 24, life: 0.25, h: X[2] }); K.csfx(c, 'far_snap');
                }
              }
              const B = pp.wpts[0], J = pp.wpts[1], X = pp.goal; B[0] = o.x - 6; B[1] = o.y + pp.side * 9; B[2] = 62;
              for (let k = 0; k < 3; k++) J[k] = B[k] + (X[k] - B[k]) * out;
              pp.x = B[0]; pp.y = K.roadY(B[1]); pp.alt = B[2]; pp.reach01 = out; pp.t01 = c01(t / pp.maxLife); if (!pp.bit) pp.bite01 = 0;
            } });
          if (!p) return; const q = bodyAt(world, e); p.age = 0; p.n = i; p.side = side; p.prey = e; p.goal = [q.x, q.y, q.alt]; p.wpts = [[o.x - 6, o.y + side * 9, 62], [o.x, o.y, 62]]; p.reach01 = p.bite01 = 0; K.csfx(c, 'fire_' + c.kind);
          if (K.layerOf(e) === 'air' && !c.shade && world.runner) world.runner.aimUp = 1;
        };
        if (i === 0) go(); else K.enqueue(c, N.second * i, go);
      }
      return true;
    },
  }, {});

  /* ============================================================ Andromeda */
  /** The chain (or the rock on it) goes round her: it hits each enemy in the picture in which it passes him, once a turn. a0 where it begins, way = how far it goes (radians, with its sign). */
  function swing(c, o) {
    const hs = K.hsrc(c), own = c.o, dir = o.way < 0 ? -1 : 1, all = Math.abs(o.way), life = o.sec + o.fall;
    const p = K.carrier(c, { kind: o.kind, phase: o.phase, x: own.x, y: K.roadY(own.y), alt: 40, radius: o.len, width: o.width || 14, life, maxLife: life, fixedAngle: true, angle: 0, smear: false, ground: false,
      update(pp, dt, w2) {
        pp.age += dt; pp.ox = own.x; pp.x = own.x + 3; pp.y = K.roadY(own.y); pp.t01 = c01(pp.age / o.sec); pp.left01 = 1 - c01((pp.age - o.sec) / o.fall);
        const u = o.ease ? 1 - Math.pow(1 - pp.t01, 1.5) : pp.t01, gone = all * u; pp.a = o.a0 + dir * gone; pp.turn = Math.min(o.turns - 1, Math.floor(gone / TAU + 1e-6));
        if (pp.age - dt >= o.sec || K.quiet(w2, pp)) return;
        for (const e of K.enemiesOf(w2)) {
          if (!K.hittable(e)) continue; const dx = e.x - own.x, dy = e.y - own.y, d = Math.hypot(dx, dy), r = K.eR(e); if (d - r > o.len) continue;
          const slack = d <= r ? Math.PI : Math.asin(Math.min(1, r / d)), at = (((dir * (Math.atan2(dy, dx) - o.a0)) % TAU) + TAU) % TAU;
          for (let k = 0; k < o.turns; k++) {   // it lies on his way in the k-th turn
            let q = at + k * TAU; if (at > TAU - slack) q -= TAU; if (q - slack > Math.min(gone, all)) break; if (q > all + slack) break;
            const key = k * 1e6 + e.uid; if (pp.met.has(key)) continue; pp.met.add(key);
            K.hitE(hs, e, o.damage, { knock: o.knock > 0 && !e.isBoss ? K.outward(own.x - 20, own.y, e, o.knock) : undefined }); if (o.onHit) o.onHit(e, w2, pp);
          }
        }
      } });
    if (!p) return null;
    Object.assign(p, { ox: own.x, sec: o.sec, age: 0, met: new Set(), a: o.a0, a0: o.a0, dir, len: o.len, full: all >= TAU - 0.01, left01: 1, turn: 0, t01: 0 }); return p;
  }
  K.addWeapon('free_chain', {
    reach(c) { return num(c.S.range, 170) * c.am + 12; },
    fire(c) {
      const { S: Sx, P, o, w } = c, len = num(Sx.range, 170) * c.am, dmg = num(Sx.damage, 18), ap = K.aimPick(c, len + 12, 0, 0), t = ap ? ap.t : c.tgt; if (!t && !ap) return false;
      if (c.layer === 'air') { const h = K.handOf(c); K.airShot(c, { kind: shotName('light_chain', 'light_slash'), x: h.x, y: h.y, ang: ap ? ap.ang : 0, speed: 900, radius: 16, damage: dmg, pierce: 2 }, false); K.csfx(c, 'fire_' + c.kind); return true; }
      const m = w.mem, nth = c.ev ? Math.max(2, Math.round(num(P.every, 3))) : 0; m.swings = num(m.swings, 0) + 1; const dir = m.swings % 2 ? 1 : -1;
      const ang = ap ? ap.ang : K.launch(Math.atan2(t.y - o.y, t.x - o.x)), full = nth > 0 && m.swings % nth === 0, half = num(Sx.spread, 90) / 2 * DEG;
      const p = swing(c, { kind: K.hintOf(c, 'effect', c.kind), phase: 'swing', len, a0: full ? ang - dir * half : ang - dir * half, way: dir * (full ? TAU : half * 2), sec: full ? OW.chain.full : OW.chain.sec, fall: OW.chain.fall, turns: 1, damage: dmg, knock: num(full ? P.knock : Sx.knock, 20) * c.km,
        onHit: (e, w2, pp) => { if ((pp.wraps = num(pp.wraps, 0) + 1) > 3) return; const b = bodyAt(w2, e); small(w2, 'chain_wrap', 'hit_spark', b.x, b.y, { r: clamp(K.eR(e) * 0.9, 16, 34), life: 0.3, h: b.alt, tide: c.ev ? 1 : 0 }); } }); if (p) { p.aimAng = ang; p.half = half; }
      K.csfx(c, 'fire_' + c.kind); if (full) K.csfx(c, 'chain_full');
      return true;
    },
  }, { aim: 'melee', evo: 'tide_chain' });

  K.addWeapon('rock_and_chain', {
    reach(c) { return num(c.S.area, 150) * c.am + 10; },
    fire(c) {
      const { S: Sx, o, world } = c, len = num(Sx.area, 150) * c.am, n = Math.max(1, num(Sx.count, 1) + c.ca); if (!K.inCircle(world, o.x, o.y, len).length) return false;
      swing(c, { kind: c.base, phase: 'turn', len, a0: -Math.PI / 2, way: TAU * n, sec: num(Sx.duration, 0.5) * n, fall: OW.turn.fall, turns: n, width: 40, damage: num(Sx.damage, 30), knock: num(Sx.knock, 90) * c.km,
        onHit: (e, w2, pp) => { if (!pp.thudT || pp.age - pp.thudT > 0.08) { pp.thudT = pp.age; small(w2, 'dust', 'dust', e.x, e.y, { r: 20, life: 0.3 }); K.csfx(c, 'rock_hit'); } } });
      K.csfx(c, 'fire_' + c.kind); if (n > 1) K.enqueue(c, num(Sx.duration, 0.5), () => K.csfx(c, 'fire_' + c.kind));
      return true;
    },
  }, {});

  /* ============================================================ Jason */
  /* It flies out, lies down and holds who is near it, and comes home along its rope: one blow on the way out, one on the way home. A flyer gets both, but nothing lies down in the sky. */
  K.addWeapon('stone_anchor', {
    fire(c) {
      const { S: Sx, P } = c, h = K.handOf(c), sp = num(Sx.speed, 700) * c.ps, ap = K.aimPick(c, K.NR(), 12, sp), t = ap ? ap.t : c.tgt; if (!t && !ap) return false;
      const ang = ap ? ap.ang : K.aimAt(h, t, 0, sp), n = Math.max(1, num(Sx.count, 1) + c.ca), gap = K.aimBoomGap(ap, num(Sx.spread, 14) * DEG, n), r = num(Sx.radius, 14) * c.am, back = c.ev ? num(P.backMult, 2) : 1;
      const lie = num(Sx.lie, 1) * c.dm, hold = OW.anchor.hold * c.am, st = () => ({ slow: K.stSlow(num(Sx.holdSlow, 0.6), 0.3) });
      for (let k = 0; k < n; k++) {
        const i = K.aimOrder(ap, k, n), p = K.boomerang(c, { kind: K.hintOf(c, 'projectile', 'stone_anchor'), how: 'lob', spin: 0, x: h.x, y: h.y, ang: ang + K.onMark(c, t, n, gap, r) + K.fanA(i, n, gap), speed: sp, range: num(Sx.range, 280), radius: r, damage: num(Sx.damage, 14),
          tick: BIG, scale: r / (K.l1Size(c.base, 'radius') || 14), onReturn: (pp, w2) => { if (!c.mute) K.sfx(w2, 'anchor_catch'); } });
        if (!p) continue;
        const upd = p.update, own = c.o; p.spin = 0; p.fixedAngle = true; p.stage = 0; p.lieT = 0; p.lie01 = 0; p.hold = hold; p.hand = [own.x + 14, own.y + 12, 46]; if (!p.air) p.life += lie;
        const home = (pp) => { pp.stage = 2; pp.damage *= back; pp.hits = {}; pp.far = Math.hypot(pp.x - own.x, pp.y - own.y); };
        const goal = clamp(t ? Math.hypot(t.x - h.x, t.y - h.y) : 200, 150, num(Sx.range, 280)); if (!p.air) p.alt = num(h.alt, 46);
        p.update = function (pp, dt, w2) {
          const H = pp.hand; H[0] = own.x + 14; H[1] = own.y + 12; H[2] = 46;
          if (pp.air) { if (!pp.stage && pp.af && pp.af.ph >= 1) home(pp); upd(pp, dt, w2); return; }
          if (pp.stage === 1) {
            pp.vx = pp.vy = 0; pp.lieT += dt; pp.lie01 = c01(pp.lieT / Math.max(0.05, lie));
            pp.holdT = num(pp.holdT, 0) - dt; if (pp.holdT <= 0 && !K.quiet(w2, pp)) { pp.holdT = 0.12; K.withLay('ground', null, own, () => { for (const e of K.inCircle(w2, pp.x, pp.y, hold)) if (!e.isBoss && K.layerOf(e) !== 'air') K.applyStatus(w2, e, st(), c.src); }); }
            if (pp.lieT >= lie) { pp.noHit = false; home(pp); K.csfx(c, 'anchor_pull'); }
            return;
          }
          upd(pp, dt, w2);
          if (pp.stage === 0 && pp.bPhase === 1) { pp.stage = 1; pp.vx = pp.vy = 0; pp.noHit = true; pp.alt0 = 0; small(w2, 'anchor_dust', 'dust', pp.x, pp.y, { r: hold * 0.6, life: 0.4 }); K.csfx(c, 'anchor_down'); }
          else if (pp.stage === 0) pp.angle = Math.atan2(pp.vy, pp.vx);
          pp.alt = pp.stage === 1 ? 22 : pp.stage === 0 ? bowAlt(Math.hypot(pp.x - h.x, pp.y - h.y), goal, num(h.alt, 46), 22, 46) : bowAlt(Math.hypot(pp.x - own.x, pp.y - own.y), pp.far, 46, 22, 40);
        };
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, { aim: 'boomerang', evo: 'iron_anchor' });

  /* Two rocks come in from the kerbs and meet over the crowd: the blow is the picture in which they meet. They go with the crowd until then. */
  K.addWeapon('symplegades', {
    fire(c) {
      const { S: Sx, o, world } = c, cell = K.densestCells(world, o.x, o.y, 700, 1, (e) => e.x >= o.x - 10)[0]; if (!cell) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca), wid = num(Sx.width, 90) * c.am, hs = K.hsrc(c), dmg = num(Sx.damage, 45), Q = OW.rocks, cyc = Q.stand + Q.apart + Q.again, last = Q.meet + (n - 1) * cyc, life = last + Q.stand + Q.gone;
      const crowd = (w2, x) => { let s = 0, m = 0; for (const e of K.enemiesOf(w2)) if (K.hittable(e) && Math.abs(e.x - x) < 95) { s += e.x; m++; } return m ? s / m : x; };
      const p = K.carrier(c, { kind: K.hintOf(c, 'effect', 'symplegades'), phase: 'clash', x: cell.x, y: 405, alt: 0, radius: wid / 2, width: wid, scale: wid / (K.l1Size(c.base, 'width') || 90), life, maxLife: life, fixedAngle: true, smear: false,
        update(pp, dt, w2) {
          pp.age += dt; const t = pp.age;
          if (pp.n < n) { const want = Math.max(o.x + 30, crowd(w2, pp.x)); pp.x += clamp(want - pp.x, -420 * dt, 420 * dt); } else if (t > last + Q.stand) pp.x -= K.scrollSpeed(w2) * dt;   // afterwards they stay behind on the road
          if (t < Q.meet) pp.k01 = Math.pow(t / Q.meet, 1.8);
          else { const q = t - Q.meet, j = Math.min(n - 1, Math.floor(q / cyc)), v = q - j * cyc; pp.k01 = j >= n - 1 || v < Q.stand ? 1 : v < Q.stand + Q.apart ? 1 - (1 - Q.half) * smooth((v - Q.stand) / Q.apart) : Q.half + (1 - Q.half) * Math.pow((v - Q.stand - Q.apart) / Q.again, 1.8); }
          pp.gone01 = c01((t - last - Q.stand) / Q.gone); if (pp.gone01 > 0) pp.k01 = 1 - smooth(pp.gone01); pp.t01 = c01(t / life);
          while (pp.n < n && t >= Q.meet + pp.n * cyc) {
            pp.n++; pp.k01 = 1; if (K.quiet(w2, pp)) continue;
            for (const e of K.inRect(w2, pp.x, 405, wid / 2, 130)) K.hitE(hs, e, dmg, {});
            for (const y of K.laneYs(w2)) K.fxAdd(w2, 'dust', pp.x, y, { r: 30, life: 0.45 }); shake(w2, 0.3, 0.25); K.csfx(c, 'rocks_meet');
          }
        } });
      if (p) { p.age = 0; p.n = 0; p.k01 = 0; p.gone01 = 0; }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, {});

  /* ============================================================ Odysseus */
  /** One wind: 0 north slows, 1 south hits harder, 2 east pushes, 3 west hits twice, each time with 60% of the damage (so all four are worth throwing). */
  function wind(c, h, t, k, ang, r, sp) {
    const { S: Sx, world } = c, base = num(Sx.damage, 13), dmg = k === 1 ? base + num(Sx.extra, 6) : k === 3 ? base * OW.winds.twice : base, hs = K.hsrc(c);
    const p = K.shot(c, { kind: K.hintOf(c, 'projectile', 'four_winds'), x: h.x, y: h.y, ang, speed: sp, radius: r, damage: dmg, pierce: num(Sx.pierce, 1) + c.pa, life: num(Sx.range, 520) / sp, scale: r / (K.l1Size(c.base, 'radius') || 12),
      status: k === 0 ? { slow: K.stSlow(num(Sx.slow, 0.3), num(Sx.slowSec, 1) * c.dm) } : null, knock: k === 2 ? { x: num(Sx.knock, 60) * c.km, y: 0 } : 0,
      onHit: (pp, e, w2) => {
        const q = bodyAt(w2, e); small(w2, 'wind_puff', 'hit_spark', q.x, q.y, { r: 18, life: 0.3, h: q.alt, wind: k });
        if (k === 3) K.defer(w2, 0.1, () => { if (w2.inHandoff !== true && K.hittable(e)) K.hitE(hs, e, dmg, {}); });
      } });
    if (!p) return p; p.wind = k; void world;
    if (!p.air) { const D = clamp(t ? Math.hypot(t.x - h.x, t.y - h.y) : 220, 120, 340), from = num(h.alt, 46), upd = p.update; p.alt = from; p.update = function (pp, dt, w2) { if (upd) upd.call(this, pp, dt, w2); pp.alt = bowAlt(Math.hypot(pp.x - h.x, pp.y - h.y), D, from, 26, 44); }; }   // a gust climbs over his cap and comes down on them
    return p;
  }
  K.addWeapon('four_winds', {
    fire(c) {
      const { S: Sx, P, w } = c, h = K.handOf(c), sp = num(Sx.speed, 760) * c.ps, ap = K.aimPick(c, K.NR(), 14, sp), t = ap ? ap.t : c.tgt; if (!t && !ap) return false;
      const m = w.mem, r = num(Sx.radius, 12) * c.am, nth = c.ev ? Math.max(2, Math.round(num(P.every, 4))) : 0; m.throws = num(m.throws, 0) + 1; m.next = num(m.next, 0);
      const all = nth > 0 && m.throws % nth === 0, n = Math.max(1, num(Sx.count, 1) + c.ca), L = []; if (all) for (let i = 0; i < Math.max(4, n); i++) L.push(i % 4); else for (let i = 0; i < n; i++) { L.push(m.next); m.next = (m.next + 1) % 4; }
      const g = K.aimGap(ap, num(Sx.spread, 12) * DEG, L.length), base = ap ? ap.ang : K.aimAt(h, t, 0, sp);
      for (let k = 0; k < L.length; k++) { const i = K.aimOrder(ap, k, L.length); wind(c, h, t, L[k], base + K.onMark(c, t, L.length, g, r) + K.fanA(i, L.length, g), r, sp); }
      K.csfx(c, 'fire_' + c.kind, { pitch: all ? 1 : [1.25, 0.8, 1, 1.12][L[0]] }); if (all) K.csfx(c, 'bag_open');
      return true;
    },
  }, { aim: 'shot', evo: 'open_bag' });

  const STEP_AHEAD = 34;
  K.addWeapon('through_the_axes', {
    fire(c) {
      const { S: Sx, o, world } = c, order = K.laneOrder(world, o); if (!order.length || order[0].n === 0) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca), r = num(Sx.width, 40) / 2 * c.am, sp = num(Sx.speed, 1000) * c.ps, dmg = num(Sx.damage, 14), grow = num(Sx.grow, 0.2), most = num(Sx.growMax, 11), half = K.laneHalf(world);
      for (let i = 0; i < n; i++) {
        const lane = i < order.length ? order[i].y : o.y; let s = 0, m = 0; for (const e of K.enemiesOf(world)) if (K.hittable(e) && e.x > o.x && Math.abs(e.y - lane) <= half) { s += e.y - lane; m++; }
        const p = K.sweepShot(c, { kind: K.hintOf(c, 'effect', 'through_the_axes'), y: lane + clamp(m ? s / m : 0, -14, 14), speed: sp, r, damage: dmg, knock: 0, scale: c.am,
          onHit: (pp, e, w2) => { pp.met = Math.min(most, pp.met + 1); pp.damage = dmg * (1 + grow * pp.met); small(w2, 'axe_ping', 'hit_spark', e.x, e.y, { r: 16 + pp.met, life: 0.25, h: 34, n: pp.met }); if (!c.mute) K.sfx(w2, 'axe_ping', { pitch: 1 + 0.06 * pp.met }); } });
        if (!p) continue;
        p.x = p.px = Math.max(-60, o.x + STEP_AHEAD); p.fxT = 0; p.met = 0;   // it starts just before him: the camera stands behind him
        const upd = p.update; p.update = function (pp, dt, w2) { pp.fxT += dt; upd(pp, dt, w2); };
        // a SPECIAL hits harder in the core for its first 1.5 s: the arrow is through long before
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, {});

  /* ============================================================ the ultimates */
  const cast = (a, world, sec) => { a.mem.until = K.nowT(world) + sec; a.active = true; a.timeLeft = sec; };
  /** What one hit of an ultimate does to e: all of these land every hit on a boss who stands alone, so he takes only the share `bossMult` of the row (else one Gift Horse took twice as much from him as Zeus' whole storm). */
  const abDmg = (world, id) => { const d = K.abNum(id, 'damage') * K.abilityMult(world), b = d * (K.abNum(id, 'bossMult') || 1); return (e) => (e.isBoss ? b : d); };
  /** The enemies on the road and in the sky within r of (x, y); a boss first, then the strongest. */
  const around = (world, x, y, r) => K.enemiesOf(world).filter((e) => K.hittable(e) && !e.prop && e.x > x - 60 && Math.hypot(e.x - x, latOf(world, e) - y) - K.eR(e) <= r).sort((p, q) => (q.isBoss ? 1 : 0) - (p.isBoss ? 1 : 0) || q.hp - p.hp);
  /** The one that fewest are after already (and the nearest of those). */
  function pick(list, taken, x, y) { let best = null, bs = BIG; for (const e of list) { const s = num(taken.get(e), 0) * 1e5 + Math.hypot(e.x - x, e.y - y); if (s < bs) { bs = s; best = e; } } if (best) taken.set(best, num(taken.get(best), 0) + 1); return best; }

  /* --- Scylla: six necks, each to its own enemy; three bites; back */
  K.addAbility('all_six', {
    use(a, world) {
      const id = 'all_six', r = K.runnerOf(world), n = Math.max(1, Math.round(K.abNum(id, 'count') || 6)), L = around(world, r.x, r.y, K.abNum(id, 'range') || 520), taken = new Map(), list = [];
      for (let i = 0; i < n; i++) { const e = L.length ? pick(i < L.length ? L.slice(0, n) : L, taken, r.x, r.y) : null; list.push({ i, e, x: r.x, y: r.y, alt: 60, open: 0, out: 0, bites: 0, gx: r.x + 260, gy: r.y + (i - (n - 1) / 2) * 46, ga: 60 }); }
      a.mem.heads = { t0: K.nowT(world), list };
      cast(a, world, K.abNum(id, 'duration') || 1.6); shake(world, 0.25, 0.25);
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.heads, id = 'all_six';
      if (q) {
        const H = OW.heads, r = K.runnerOf(world), t = K.nowT(world) - q.t0, hs = K.abHs(world, id), dmg = abDmg(world, id), range = K.abNum(id, 'range') || 520;
        for (const h of q.list) {
          if (!(h.e && K.hittable(h.e)) && h.bites < H.bites.length && t < H.back) { const T = new Map(); for (const g of q.list) if (g.e && K.hittable(g.e)) T.set(g.e, num(T.get(g.e), 0) + 1); h.e = pick(around(world, r.x, r.y, range), T, h.x, h.y); }   // his is gone: the next one
          if (h.e && K.hittable(h.e)) { const b = bodyAt(world, h.e); h.gx = b.x; h.gy = b.y; h.ga = b.alt; }
          const next = H.bites[h.bites] === undefined ? BIG : H.bites[h.bites] + h.i * H.step, was = h.bites ? H.bites[h.bites - 1] + h.i * H.step : -1;
          if (t >= next) {
            h.bites++; h.open = 0;
            if (h.e && K.hittable(h.e) && world.inHandoff !== true) { K.hitE(hs, h.e, dmg(h.e), {}); small(world, 'jaw_snap', 'hit_spark', h.gx, h.gy, { r: 24, life: 0.25, h: h.ga }); }
            if (h.i % 2 === 0) K.sfx(world, 'head_bite', { pitch: 0.9 + 0.05 * h.i });
          } else h.open = was >= 0 && t - was < 0.1 ? 0 : c01((t - Math.max(was + 0.1, 0.05)) / 0.18);
          // out in 0.3 s; between two bites it draws back a little and strikes again; home from 1.28 s on
          const back = t > H.back ? smooth((t - H.back) / (H.end - H.back)) : 0, wait = next < BIG && was >= 0 ? Math.sin(Math.PI * c01((t - was) / (next - was))) : 0; h.out = smooth(t / H.out) * (1 - 0.22 * wait) * (1 - back);
          const bx = r.x - 6, by = r.y + (h.i - (q.list.length - 1) / 2) * 5; h.x = bx + (h.gx - bx) * h.out; h.y = by + (h.gy - by) * h.out; h.alt = 62 + (h.ga - 62) * h.out + 26 * Math.sin(Math.PI * c01(h.out)) * (h.i % 2 ? 1 : 0.5);
        }
        if (t > H.end) a.mem.heads = null;
      }
      K.windowLeft(a, world);
    },
    auto(a, world) { return K.autoGeneric('all_six', world); },
    noAutoWhileActive: true,
  });

  /* --- Andromeda: the road bulges, Cetus leaps out of it and comes down on the thickest crowd, twice */
  const thick = (world, r) => { const c = K.densestCells(world, r.x, r.y, 900, 1, (e) => e.x >= r.x - 20 && !e.prop)[0], b = world.boss; return c ? { x: c.x, y: c.y } : b && K.hittable(b) ? { x: b.x, y: latOf(world, b) } : { x: r.x + 260, y: r.y }; };
  K.addAbility('call_ketos', {
    use(a, world) {
      a.mem.ketos = { t0: K.nowT(world), done: 0, list: [] };
      cast(a, world, OW.ketos.end); shake(world, 0.2, 0.4);
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.ketos, id = 'call_ketos';
      if (q) {
        const Q = OW.ketos, r = K.runnerOf(world), t = K.nowT(world) - q.t0, n = Math.min(Q.leaps.length, Math.max(1, Math.round(K.abNum(id, 'count') || 2))), rad = K.abNum(id, 'radius') || 150, top = K.roadTop(world) + 40, bot = K.roadBottom(world) - 40;
        for (let i = 0; i < n; i++) {
          const [bulge, leap, land] = Q.leaps[i]; if (t < bulge) break;
          let k = q.list[i]; if (!k) { const g = thick(world, r); k = q.list[i] = { x: g.x, y: clamp(g.y, top, bot), t: 0, u: -1, landed: false }; K.sfx(world, 'ketos_bulge'); }
          k.t = t - bulge; k.u = t < leap ? -1 + (t - bulge) / (leap - bulge) : (t - leap) / (land - leap);
          if (t < land - 0.2) { const g = thick(world, r), s = 500 * dt; k.x += clamp(g.x - k.x, -s, s); k.y += clamp(clamp(g.y, top, bot) - k.y, -s, s); }   // he goes with the crowd until just before he comes down
          if (!k.up && t >= leap) { k.up = true; plainDust(world, id, 'dust', k.x - Q.from, k.y, { r: 60, life: 0.5 }); K.sfx(world, 'ketos_leap'); }
          if (!k.landed && t >= land) {
            k.landed = true; if (world.inHandoff === true) continue;
            const hs = K.abHs(world, id), dmg = abDmg(world, id);
            for (const e of K.enemiesOf(world)) if (K.hittable(e) && Math.hypot(e.x - k.x, latOf(world, e) - k.y) - K.eR(e) <= rad) K.hitE(hs, e, dmg(e), { knock: K.outward(k.x - 30, k.y, e, 60 * K.knockM(world)) });
            plainDust(world, id, 'shockwave', k.x, k.y, { r: rad, life: 0.4, ground: true }); plainDust(world, id, 'dust', k.x, k.y, { r: 90, life: 0.6 }); K.sfx(world, 'ketos_land'); shake(world, 0.6, 0.4);
          }
        }
        if (t > Q.end) a.mem.ketos = null;
      }
      K.windowLeft(a, world);
    },
    auto(a, world) { return K.autoGeneric('call_ketos', world); },
    noAutoWhileActive: true,
  });

  /* --- Jason: aboard the Argo. She is where he is, so she follows the finger; nothing reaches him; whom she runs into is hit, each at most twice a second. */
  function ashore(a, world, sudden) {
    const q = a.mem.argo; if (!q || q.end != null) return;
    q.end = K.nowT(world); q.sudden = !!sudden; a.mem.until = q.end; a.active = false; a.timeLeft = 0; K.buffFx(world, 'aboard_the_argo', null);
    const r = K.runnerOf(world); if (r && r.blinkHz === 0) r.blinkHz = 10; if (!sudden) { K.setInvuln(world, OW.argo.grace); K.sfx(world, 'argo_leaves'); }
  }
  K.addAbility('aboard_the_argo', {
    use(a, world) {
      a.mem.argo = { t0: K.nowT(world), on: false, end: null, touch: -9, met: new Map() };
      cast(a, world, OW.argo.come + (K.abNum('aboard_the_argo', 'duration') || 6)); shake(world, 0.3, 0.3);
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.argo, id = 'aboard_the_argo', A = OW.argo, now = K.nowT(world);
      if (q && q.end == null) {
        const r = K.runnerOf(world), t = now - q.t0;
        if (now >= a.mem.until || world.inHandoff === true) ashore(a, world, world.inHandoff === true);
        else {
          K.setInvuln(world, 0.15); r.blinkHz = 0; K.buffFx(world, id, { damageTakenMult: 0 }, now + 0.1);   // the second one is for what burns or poisons him: no blow, so invulnerability alone does not stop it
          // the core steps no ultimate while a boss falls or a scene plays: this little thing (never drawn, touches nobody) goes on then and puts him ashore. In the half-health scene the boss is still there: the ride waits and goes on
          if (!q.watch || q.watch.dead) q.watch = K.addP(world, K.wrapHooks({ kind: id, noDraw: true, noHit: true, noCollide: true, noDamage: true, x: r.x, y: r.y, vx: 0, vy: 0, ax: 0, ay: 0, radius: 1, damage: 0, pierce: 0, life: 99, homing: 0, bounce: 0, hitCooldown: BIG, source: id, weapon: id, owner: 'player', layer: 'both',
            update(p, d2, w2) { const R1 = K.runnerOf(w2); p.x = R1.x; p.y = R1.y; if (q.end != null) p.dead = true; else if (w2.inHandoff === true && (!w2.boss || w2.boss.defeated)) ashore(a, w2, true); } }));
          if (t >= A.come) {
            if (!q.on) { q.on = true; shake(world, 0.35, 0.25); K.sfx(world, 'argo_aboard'); }
            const hs = K.abHs(world, id), dmg = abDmg(world, id), tick = K.abNum(id, 'tick') || 0.5;
            for (const e of K.enemiesOf(world)) {
              if (!K.hittable(e)) continue; const er = K.eR(e), b = bodyAt(world, e); if (e.x < r.x - A.back - er || e.x > r.x + A.bow + er || Math.abs(b.y - r.y) > A.half + er * 0.8 || (K.layerOf(e) === 'air' && b.alt > A.high + er)) continue;
              const at = q.met.get(e.uid); if (at !== undefined && now - at < tick - 1e-6) continue; q.met.set(e.uid, now); q.touch = now;
              K.hitE(hs, e, dmg(e), { knock: e.isBoss ? undefined : { x: 70 * K.knockM(world), y: (b.y >= r.y ? 1 : -1) * 90 * K.knockM(world) } }); K.sfx(world, 'argo_ram'); shake(world, 0.15, 0.12);
            }
          }
        }
      } else if (q && now - q.end > A.out) a.mem.argo = null;
      if (!q || q.end != null) { a.active = false; a.timeLeft = 0; } else K.windowLeft(a, world);
    },
    auto(a, world) { return K.autoGeneric('aboard_the_argo', world); },
    noAutoWhileActive: true,
  });

  /* --- Odysseus: the Gift Horse. The enemies run to it and hit it, not him; then the hatch opens. */
  /** Every kind of foe looks here first: one that is lured runs to the horse and hits it, and does nothing else. The boss is never lured. */
  function lured(e, dt, world) {
    const L = e.lured; if (!L) return false; if (K.nowT(world) >= L.until || !(L.q && L.q.lure)) { e.lured = null; return false; }
    e.contactT = 0.4; e.animT = num(e.animT, 0) + dt; const q = L.q, r = 52 + K.eR(e), dx = q.x + Math.cos(L.ang) * r - e.x, dy = clamp(q.y + Math.sin(L.ang) * r * 0.7, K.roadTop(world) + 8, K.roadBottom(world) - 8) - e.y, d = Math.hypot(dx, dy), sp = Math.max(190, num(e.speed, 140) * 1.25);
    if (d > 7) { const v = Math.min(sp, d / Math.max(dt, 1e-3)); e.vx = dx / d * v; e.vy = dy / d * v; if (e.anim !== 'run' && !e.flying) { e.anim = 'run'; e.animT = 0; } } else {
      e.vx = e.vy = 0; e.facing = q.x >= e.x ? 1 : -1; L.hitT -= dt;
      if (L.hitT <= 0) { L.hitT = 0.7; e.anim = 'atk'; e.animT = 0; e.animDur = 0.3; q.knocks++; q.knockT = K.nowT(world); small(world, 'hit_spark', 'hit_spark', q.x + Math.cos(L.ang) * 34, q.y + Math.sin(L.ang) * 20, { r: 14, life: 0.2, h: 40 }); K.sfx(world, 'horse_knock'); }
    }
    return true;
  }
  if (G.FOES_IMPL) for (const k in G.FOES_IMPL) { const I = G.FOES_IMPL[k]; if (!I || typeof I.update !== 'function' || I._lure) continue; const u = I.update; I._lure = true; I.update = function (e, dt, world) { if (e.lured && lured(e, dt, world)) return undefined; return u.call(this, e, dt, world); }; }
  const canLure = (e) => K.hittable(e) && !e.isBoss && !e.prop && !e.passed && !K.isHeartRunner(e);

  K.addAbility('gift_horse', {
    use(a, world) {
      const id = 'gift_horse', Q = OW.horse, r = K.runnerOf(world), b = world.boss && K.hittable(world.boss) ? world.boss : null, x = clamp(r.x + Q.ahead, 120, b ? Math.max(r.x + 90, b.x - 70) : K.viewW(world) - 140);
      const crowd = K.enemiesOf(world).some(canLure), open = crowd || !b ? K.abNum(id, 'lureSec') || 4 : Q.bossOpen;   // a boss does not fall for it: alone with him nobody waits, the hatch opens at once
      const n = Math.max(1, Math.round(K.abNum(id, 'count') || Q.men)), men = []; for (let i = 0; i < n; i++) men.push({ i, x, y: r.y, ang: i * TAU / n, out: 0, hits: 0, hitT: -9, e: null, gone: 0, vx: 0, vy: 0 });
      a.mem.horse = { t0: K.nowT(world), x, y: K.clampRoad(world, r.y, 34), come: 0, open, lure: false, knocks: 0, knockT: -9, men };
      cast(a, world, open + Q.stay); shake(world, 0.2, 0.3); K.sfx(world, 'horse_rolls');
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.horse, id = 'gift_horse';
      if (q) {
        const Q = OW.horse, t = K.nowT(world) - q.t0, hs = K.abHs(world, id); q.come = c01(t / Q.come); q.lure = t >= Q.come * 0.6 && t < q.open;
        if (q.lure) for (const e of K.enemiesOf(world)) if (!e.lured && canLure(e) && Math.hypot(e.x - q.x, e.y - q.y) <= Q.lure) { const g = q.n = num(q.n, 0) + 1; e.lured = { q, until: q.t0 + q.open, ang: g * 2.4, hitT: 0.1 + 0.07 * (g % 6) }; }
        const T = t - q.open;
        if (T >= 0 && !q.opened) { q.opened = true; shake(world, 0.4, 0.3); K.sfx(world, 'horse_opens'); plainDust(world, id, 'dust', q.x, q.y, { r: 50, life: 0.5 }); }
        if (T >= 0) {
          const hits = Math.max(1, Math.round(K.abNum(id, 'hits') || 3)), dmg = abDmg(world, id), all = K.enemiesOf(world).filter((e) => K.hittable(e) && !e.prop), taken = new Map(); for (const m of q.men) if (m.e && K.hittable(m.e) && m.hits < hits) taken.set(m.e, num(taken.get(m.e), 0) + 1);
          for (const m of q.men) {
            if (T < m.i * 0.03) continue; m.out = c01((T - m.i * 0.03) / 0.2);
            if (T < Q.fan + m.i * 0.03) { m.x = q.x + Math.cos(m.ang) * 80 * smooth((T - m.i * 0.03) / Q.fan); m.y = K.clampRoad(world, q.y + Math.sin(m.ang) * 80 * smooth((T - m.i * 0.03) / Q.fan), 6); continue; }   // first each his own way
            if (m.hits < hits && !(m.e && K.hittable(m.e))) m.e = all.length ? pick(all, taken, m.x, m.y) : null;
            if (m.hits >= hits || !m.e) { m.gone = c01(m.gone + dt / 0.35); m.x += 420 * dt; continue; }   // done, or nobody left: on up the road and away
            const e = m.e, er = K.eR(e), side = m.i % 2 ? 1 : -1, gx = e.x - (er + 14) * (m.i % 4 < 2 ? 1 : 0.4), gy = K.clampRoad(world, latOf(world, e) + side * (er * 0.7 + 6 + 5 * (m.i >> 1)), 4), dx = gx - m.x, dy = gy - m.y, d = Math.hypot(dx, dy), s = Q.run * dt;
            if (d > 2) { m.x += dx / d * Math.min(s, d); m.y += dy / d * Math.min(s, d); }
            if (t - m.hitT >= Q.gap && Math.hypot(e.x - m.x, latOf(world, e) - m.y) <= er + Q.reach && world.inHandoff !== true) { m.hitT = t; m.hits++; K.hitE(hs, e, dmg(e), {}); const b = bodyAt(world, e); K.fxAdd(world, 'hit_spark', b.x, b.y, { r: 16, life: 0.2, h: b.alt }); K.sfx(world, 'men_stab', { pitch: 0.92 + 0.03 * m.i }); }
          }
        }
        if (t >= q.open + Q.stay) a.mem.horse = null;
      }
      K.windowLeft(a, world);
    },
    auto(a, world) { return K.autoGeneric('gift_horse', world); },
    noAutoWhileActive: true,
  });
})();

/* ==================================================================================================================== THE SOUNDS (E5) */
if (typeof G !== 'undefined' && G.SFX && G.SFX.KIT) (() => {
  const A = G.SFX.KIT, { def, LP, HP, BP, mhz, hitAt, stone, W } = A;

  /* ---------------------------------------------------------------- what they are built from. (b, start, loudness, ...) */
  const swish = (b, t, d, g, f, f1) => b.noise({ t, d, g, a: d * 0.45, sh: 'lin', filt: BP(f, 1.4, f1) });
  const thud = (b, t, g, f) => { f = f || 78; b.tone({ t, f, f1: f * 0.52, d: 0.32, g, a: 0.002 }); b.tone({ t, type: 'triangle', f: f * 1.9, f1: f * 0.9, d: 0.11, g: 0.45 * g, a: 0.001 }); b.noise({ t, d: 0.15, g: 0.6 * g, a: 0.002, filt: LP(520) }); };
  const blow = (b, t, g) => { b.tone({ t, f: 120, f1: 42, d: 0.26, g: 0.9 * g, a: 0.002 }); b.noise({ t, d: 0.09, g: 0.7 * g, a: 0.001, filt: LP(2200) }); };
  const wood = (b, t, g, f) => { b.tone({ t, type: 'triangle', f, f1: f * 0.82, d: 0.06, g: 0.8 * g, a: 0.001 }); b.tone({ t, f: f * 2.7, d: 0.025, g: 0.22 * g, a: 0.001 }); b.noise({ t, d: 0.02, g: 0.5 * g, a: 0.0008, filt: BP(f * 3, 1.5) }); };
  const creak = (b, t, d, g, f, f1) => { f = f || 95; f1 = f1 || 120; b.tone({ t, type: 'sawtooth', f, f1, d, g: 0.5 * g, a: 0.04, sh: 'lin', filt: BP(520, 3), am: [21, 0.75] }); b.tone({ t: t + d * 0.2, type: 'sawtooth', f: f * 2.1, f1: f1 * 2, d: d * 0.6, g: 0.18 * g, a: 0.05, sh: 'lin', filt: BP(900, 4), am: [17, 0.8] }); };
  const water = (b, t, g, d) => {   // it swells, breaks and runs out
    b.noise({ t, d: d * 0.52, g, a: d * 0.4, sh: 'lin', filt: BP(300, 0.9, 900) }); b.noise({ t: t + d * 0.42, d: d * 0.58, g: 0.85 * g, a: 0.03, sh: 'lin', filt: BP(900, 0.9, 250) }); b.noise({ t: t + d * 0.36, d: d * 0.4, g: 0.22 * g, a: 0.05, sh: 'lin', filt: HP(2600) });
  };
  const splash = (b, t, g) => { b.tone({ t, f: 160, f1: 60, d: 0.18, g: 0.7 * g, a: 0.002 }); b.noise({ t, d: 0.4, g: 0.9 * g, a: 0.01, sh: 'lin', filt: BP(1400, 0.7, 380) }); b.noise({ t: t + 0.06, d: 0.3, g: 0.3 * g, a: 0.03, sh: 'lin', filt: HP(2800) }); for (let i = 0; i < 6; i++) b.tone({ t: t + 0.18 + i * 0.07, f: 420 + ((i * 313) % 420), f1: 900 + ((i * 211) % 400), d: 0.04, g: 0.12 * g, a: 0.003, sh: 'lin' }); };
  const jaw = (b, t, g, k) => {   // teeth: two clicks 0.03 s apart, and the bite between them. k 1 = a head, 0.5 = an octave lower
    k = k || 1; for (let i = 0; i < 2; i++) { b.noise({ t: t + i * 0.03, d: 0.022 / Math.sqrt(k), g: (i ? 1 : 0.6) * g, a: 0.0008, filt: BP(1800 * k, 1.6) }); b.tone({ t: t + i * 0.03, type: 'triangle', f: 620 * k, f1: 300 * k, d: 0.035, g: (i ? 0.5 : 0.3) * g, a: 0.0008 }); }
    b.noise({ t: t + 0.03, d: 0.07 / k, g: 0.5 * g, a: 0.002, filt: BP(900 * k, 1.1, 360 * k) });
  };
  const chain = (b, t, g, d, n) => { d = d || 0.25; n = n || 8; for (let i = 0; i < n; i++) { const f = 1400 + ((i * 331) % 800), u = t + d * i / n; b.tone({ t: u, type: 'triangle', f, d: 0.05, g: (0.34 - 0.016 * i) * g, a: 0.0008 }); b.tone({ t: u, type: 'square', f: f * 1.53, d: 0.018, g: 0.08 * g, a: 0.0008, filt: LP(5200) }); b.noise({ t: u, d: 0.012, g: 0.28 * g, a: 0.0006, filt: HP(3200) }); } };
  const drum = (b, t, g) => { b.tone({ t, f: 110, f1: 82, d: 0.2, g, a: 0.002 }); b.noise({ t, d: 0.03, g: 0.4 * g, a: 0.001, filt: LP(700) }); };   // the beat to run with: always the same
  const rock = (b, t, d, g) => b.noise({ t, c: 'b', d, g: 1.5 * g, a: Math.min(0.12, d * 0.3), sh: 'lin', filt: LP(220), am: [11, 0.55] });
  const gravel = (b, t, g, d) => { d = d || 0.6; b.noise({ t, d, g: 0.45 * g, a: 0.01, sh: 'lin', filt: BP(900, 1, 380) }); for (let i = 0; i < 8; i++) b.noise({ t: t + 0.03 + d * i / 9, d: 0.02, g: (0.5 - i * 0.05) * g, a: 0.001, filt: BP(1200 + ((i * 733) % 1500), 2.5) }); };
  const clash = (b, t, g) => { b.noise({ t, d: 0.08, g: 1.15 * g, a: 0.0008, filt: LP(1600) }); b.tone({ t, f: 96, f1: 40, d: 0.3, g, a: 0.001 }); b.tone({ t, type: 'square', f: 210, f1: 90, d: 0.06, g: 0.28 * g, a: 0.0008, filt: LP(900) }); gravel(b, t + 0.05, 0.8 * g, 0.6); };
  const whale = (b, t, g, d) => {   // a long call that sinks and climbs again, never quite still
    d = d || 0.9; const h = d * 0.5; b.tone({ t, f: 140, f1: 90, d: h * 1.25, g: 0.8 * g, a: 0.08, sh: 'lin', vib: [4.5, 0.03] }); b.tone({ t: t + h, f: 90, f1: 180, d: h * 1.1, g: 0.8 * g, a: 0.1, sh: 'lin', vib: [4.5, 0.03] });
    b.tone({ t, type: 'triangle', f: 280, f1: 180, d: h * 1.25, g: 0.2 * g, a: 0.1, sh: 'lin', vib: [4.5, 0.03] }); b.tone({ t: t + h, type: 'triangle', f: 180, f1: 362, d: h * 1.1, g: 0.22 * g, a: 0.1, sh: 'lin', vib: [4.5, 0.03] }); b.noise({ t, d, g: 0.12 * g, a: 0.2, sh: 'lin', filt: BP(500, 1.2, 900) });
  };
  const bronze = (b, t, g, f) => { f = f || 330; [[1, 0.5, 0.34], [1.51, 0.4, 0.22], [2.74, 0.22, 0.14], [4.1, 0.1, 0.07]].forEach(([k, d, q]) => b.tone({ t, type: 'triangle', f: f * k, d, g: q * g, a: 0.001 })); b.noise({ t, d: 0.025, g: 0.4 * g, a: 0.0008, filt: HP(2600) }); };
  const wind = (b, t, d, g, k) => { k = k || 1; b.noise({ t, d: d * 0.5, g: 0.95 * g, a: d * 0.22, sh: 'lin', filt: BP(400 * k, 1.5, 1400 * k) }); b.noise({ t: t + d * 0.42, d: d * 0.58, g: 0.8 * g, a: d * 0.1, sh: 'lin', filt: BP(1400 * k, 1.5, 500 * k) }); };
  const steps = (b, t, n, gap, g) => { for (let i = 0; i < n; i++) { b.noise({ t: t + i * gap, d: 0.035, g: (i % 2 ? 0.42 : 0.5) * g, a: 0.001, filt: LP(i % 2 ? 700 : 950) }); b.tone({ t: t + i * gap, f: i % 2 ? 140 : 165, f1: 90, d: 0.045, g: 0.3 * g, a: 0.001 }); } };
  const rope = (b, t, d, g) => { b.tone({ t, type: 'sawtooth', f: 70, f1: 140, d, g: 0.55 * g, a: 0.06, sh: 'lin', filt: LP(480, 900, 1.2, d) }); b.tone({ t, type: 'sawtooth', f: 106, f1: 211, d, g: 0.16 * g, a: 0.08, sh: 'lin', filt: BP(700, 3), am: [23, 0.7] }); };   // a rope that takes more and more weight
  const clicks = (b, t, n, gap, g, f, f1) => { for (let i = 0; i < n; i++) b.noise({ t: t + i * gap, d: 0.016, g: g * (0.55 + 0.45 * i / Math.max(1, n - 1)), a: 0.0006, filt: BP(f + (f1 - f) * i / Math.max(1, n - 1), 2.2) }); };
  const flap = (b, t, g) => { wood(b, t, 0.9 * g, 210); wood(b, t + 0.05, 0.55 * g, 160); b.noise({ t, d: 0.05, g: 0.35 * g, a: 0.002, filt: BP(700, 1.1) }); };
  const squeak = (b, t, g) => { b.tone({ t, type: 'triangle', f: 700, f1: 940, d: 0.13, g: 0.34 * g, a: 0.03, sh: 'lin', vib: [28, 0.03] }); b.tone({ t: t + 0.13, type: 'triangle', f: 900, f1: 640, d: 0.12, g: 0.24 * g, a: 0.02, sh: 'lin', vib: [28, 0.03] }); b.tone({ t, type: 'sawtooth', f: 700, f1: 940, d: 0.13, g: 0.06 * g, a: 0.03, sh: 'lin', filt: BP(2400, 3) }); };
  const arrowTone = (b, t, g) => { b.tone({ t, f: 1200, f1: 2400, d: 0.2, g: 0.5 * g, a: 0.004, sh: 'lin' }); b.noise({ t, d: 0.16, g: 0.35 * g, a: 0.02, sh: 'lin', filt: HP(2600) }); };
  const snap = (b, t, g) => { b.tone({ t, type: 'sawtooth', f: 240, f1: 120, d: 0.06, g: 0.45 * g, a: 0.001, filt: LP(1800) }); b.noise({ t, d: 0.012, g: 0.5 * g, a: 0.0006, filt: HP(2600) }); };   // the string of the bow
  const growl = (b, t, d, g, f, f1) => { b.tone({ t, type: 'sawtooth', f, f1, d, g: 0.4 * g, a: 0.04, sh: 'lin', filt: BP(f * 4, 1.4, f1 * 4), am: [27, 0.6] }); b.tone({ t, type: 'sawtooth', f: f * 1.02, f1: f1 * 1.02, d, g: 0.25 * g, a: 0.05, sh: 'lin', filt: LP(f * 5) }); };
  const glass = (b, t, d, g, f) => { b.tone({ t, f, d, g: 0.3 * g, a: 0.02, sh: 'hold', r: 0.12 }); b.tone({ t, f: f * 2.01, d, g: 0.09 * g, a: 0.03, sh: 'hold', r: 0.12, vib: [6, 0.003] }); };

  /* ---------------------------------------------------------------- the eight weapons and their evolved forms */
  const FW = {
    quick_heads: [(b) => { swish(b, 0, 0.06, 0.4, 700, 1500); jaw(b, 0.035, 0.9); }, 0.42], far_bite: [(b) => { rope(b, 0, 0.12, 0.7); swish(b, 0, 0.12, 0.8, 500, 1600); }, 0.55],
    free_chain: [(b) => { swish(b, 0, 0.14, 0.55, 700, 1500); chain(b, 0, 0.85, 0.2, 8); }, 0.42], rock_and_chain: [(b) => { chain(b, 0, 0.7, 0.3, 8); swish(b, 0, 0.5, 0.95, 260, 620); rock(b, 0.02, 0.45, 0.5); }, 0.55],
    stone_anchor: [(b) => { swish(b, 0, 0.16, 0.7, 420, 900); creak(b, 0, 0.2, 0.7, 240, 200); b.tone({ f: 96, f1: 66, d: 0.12, g: 0.55, a: 0.003 }); }, 0.5], symplegades: [(b) => { rock(b, 0, 0.36, 1.05); rock(b, 0.05, 0.3, 0.6); }, 0.6],
    four_winds: [(b) => wind(b, 0, 0.3, 0.9), 0.42], through_the_axes: [(b) => { snap(b, 0, 0.9); arrowTone(b, 0.01, 0.7); }, 0.5],
  };
  for (const id in FW) { const [fn, vol] = FW[id]; W[id] = fn; def('fire_' + id, fn, { vol, prio: 1, dens: 'w', bus: 'w', jitter: 0.05, gap: 0.045, weapon: id }); }
  for (const [evo, base] of [['nine_heads', 'quick_heads'], ['tide_chain', 'free_chain'], ['iron_anchor', 'stone_anchor'], ['open_bag', 'four_winds']]) { A.APO[evo] = base; A.R['fire_' + evo] = Object.assign({}, A.R['fire_' + base], { name: 'fire_' + evo, evolved: true }); }
  const small = (n, fn, vol, gap) => def(n, fn, { vol, prio: 1, dens: 'w', bus: 'w', jitter: 0.05, gap: gap || 0.08 });
  small('heads_all', (b) => { for (let i = 0; i < 4; i++) jaw(b, 0.03 + i * 0.022, 0.6 - i * 0.06); growl(b, 0, 0.22, 0.5, 120, 170); }, 0.5, 0.2);
  small('far_snap', (b) => { jaw(b, 0, 1, 0.8); thud(b, 0.03, 0.5, 90); }, 0.6, 0.1);
  small('chain_full', (b) => { water(b, 0, 0.6, 0.4); chain(b, 0.06, 0.6, 0.22, 7); }, 0.5, 0.2);
  small('rock_hit', (b) => { thud(b, 0, 0.8, 92); b.noise({ d: 0.05, g: 0.6, a: 0.001, filt: BP(900, 1.2, 420) }); }, 0.5, 0.08);
  small('anchor_down', (b) => { thud(b, 0, 0.9, 70); bronze(b, 0.01, 0.3, 210); }, 0.5, 0.08);
  small('anchor_pull', (b) => { creak(b, 0, 0.18, 0.8, 200, 260); stone(b, 0, 0.16, 0.5, 420, 13); }, 0.4, 0.08);
  small('anchor_catch', (b) => { b.tone({ f: 190, f1: 120, d: 0.06, g: 0.5, a: 0.001 }); b.noise({ d: 0.03, g: 0.4, a: 0.001, filt: LP(1300) }); }, 0.42);
  small('rocks_meet', (b) => clash(b, 0, 0.95), 0.7, 0.12);
  small('bag_open', (b) => { [0.72, 0.9, 1.1, 1.35].forEach((k, i) => wind(b, i * 0.03, 0.42, 0.5, k)); }, 0.5, 0.2);
  small('axe_ping', (b) => { b.tone({ type: 'triangle', f: 1500, d: 0.09, g: 0.4, a: 0.0008 }); b.tone({ f: 3020, d: 0.04, g: 0.12, a: 0.0008 }); }, 0.5, 0.03);

  /* ---------------------------------------------------------------- the four ultimates, and what is heard in the middle of them */
  const AB = {
    scylla: (b) => {   // six voices, one after the other, each a little higher; the necks go out under load
      if (!b.rider) b.duck(0.5, 0.02, 1.2, 0.8);
      for (let i = 0; i < 6; i++) growl(b, i * 0.045, 0.5, 0.62, 78 * Math.pow(1.13, i), 118 * Math.pow(1.13, i)); rope(b, 0.02, 0.32, 0.9); splash(b, 0.02, 0.45); swish(b, 0.12, 0.2, 0.9, 420, 1700); b.tone({ t: 0, f: 58, f1: 40, d: 0.5, g: 0.6, a: 0.02 });
    },
    andromeda: (b) => {   // she pulls the chain, and he answers from under the road
      if (!b.rider) b.duck(0.5, 0.02, 1.6, 0.8);
      chain(b, 0, 0.7, 0.2, 7); whale(b, 0.1, 1.15, 0.9); b.noise({ t: 0.05, c: 'b', d: 0.5, g: 1.2, a: 0.2, sh: 'lin', filt: LP(200), am: [9, 0.6] });
    },
    jason: (b) => {   // wood under load, eight feet that run up from behind, one long note of bronze
      if (!b.rider) b.duck(0.5, 0.02, 1.2, 0.8);
      creak(b, 0, 0.55, 1.2); steps(b, 0.02, 8, 0.055, 1.1); water(b, 0.05, 0.6, 0.6); bronze(b, 0.42, 0.9); A.hornPair(b, 0.42, 0.7, 0.3, 98, 147, 800);
    },
    odysseus: (b) => {   // wheels that want oil, planks, and something inside that keeps quiet
      if (!b.rider) b.duck(0.5, 0.02, 0.9, 0.8);
      squeak(b, 0, 1); creak(b, 0.05, 0.4, 1, 80, 95); squeak(b, 0.26, 0.8); wood(b, 0.36, 1, 110); thud(b, 0.4, 0.8, 80); clicks(b, 0.62, 3, 0.09, 0.28, 900, 1200);
    },
  };
  for (const id in AB) { A.A[id] = AB[id]; def('ability_' + id, AB[id], { vol: 0.85, prio: 4, gap: 0.3 }); }
  Object.assign(A.ULT_TAG_OF, { scylla: 'roar', andromeda: 'roar', jason: 'wind', odysseus: 'metal' });   // the same as in the pack's `ult` (they also choose the light on the road while the hero winds up)
  const mid = (n, fn, vol, gap) => def(n, fn, { vol, prio: 2, bus: 'w', jitter: 0.03, gap: gap || 0.1 });
  mid('head_bite', (b) => { jaw(b, 0, 1, 0.75); b.tone({ f: 130, f1: 70, d: 0.09, g: 0.45, a: 0.001 }); }, 0.6, 0.03);
  mid('ketos_bulge', (b) => { b.noise({ c: 'b', d: 0.42, g: 1.5, a: 0.25, sh: 'lin', filt: LP(180, 340, 1, 0.42), am: [12, 0.6] }); gravel(b, 0.08, 0.4, 0.35); }, 0.7, 0.3);
  mid('ketos_leap', (b) => { splash(b, 0, 0.9); whale(b, 0.02, 0.5, 0.45); }, 0.65, 0.3);
  mid('ketos_land', (b) => { jaw(b, 0, 0.9, 0.5); thud(b, 0.02, 1.2, 66); splash(b, 0.03, 1); gravel(b, 0.08, 0.5, 0.4); }, 0.85, 0.3);
  mid('argo_aboard', (b) => { wood(b, 0, 1, 150); bronze(b, 0.02, 0.4); }, 0.6, 0.3);
  mid('argo_ram', (b) => { bronze(b, 0, 0.8); wood(b, 0, 0.7, 130); b.tone({ f: 110, f1: 52, d: 0.14, g: 0.6, a: 0.001 }); }, 0.6, 0.07);
  mid('argo_leaves', (b) => { steps(b, 0, 8, 0.055, 0.8); creak(b, 0.05, 0.4, 0.7); water(b, 0.1, 0.4, 0.5); }, 0.6, 0.5);
  mid('horse_rolls', (b) => { squeak(b, 0.02, 0.7); rock(b, 0, 0.4, 0.5); }, 0.5, 0.4);
  mid('horse_knock', (b) => wood(b, 0, 0.9, 190), 0.45, 0.06);
  mid('horse_opens', (b) => { flap(b, 0, 1.1); swish(b, 0.04, 0.14, 0.8, 700, 1500); steps(b, 0.06, 8, 0.03, 0.9); }, 0.75, 0.4);
  mid('men_stab', (b) => { swish(b, 0, 0.05, 0.6, 1200, 600); b.tone({ type: 'triangle', f: 720, d: 0.07, g: 0.3, a: 0.001 }); b.noise({ d: 0.04, g: 0.45, a: 0.001, filt: LP(1600) }); }, 0.52, 0.035);

  /* ---------------------------------------------------------------- the fights: each move's own sound, at its start like all the others */
  const MV = {
    // Perseus
    harpe_cut: (b) => { swish(b, 0, 0.1, 1.1, 1500, 700); b.tone({ t: 0.05, type: 'triangle', f: 2100, d: 0.12, g: 0.1, a: 0.002 }); }, low_hook: (b) => { swish(b, 0, 0.16, 1.1, 900, 380); b.tone({ t: 0.08, type: 'triangle', f: 1300, d: 0.12, g: 0.1, a: 0.002 }); }, over_shoulder: (b) => { swish(b, 0, 0.1, 1, 1500, 700); swish(b, 0.16, 0.12, 0.8, 1300, 600); },
    bright_shield: (b) => { b.tone({ f: 440, f1: 1320, gt: 0.8, d: 0.85, g: 0.3, a: 0.05, sh: 'hold', r: 0.06 }); b.tone({ type: 'triangle', f: 660, f1: 1980, gt: 0.8, d: 0.85, g: 0.08, a: 0.1, sh: 'hold', r: 0.06 }); bronze(b, 0, 0.3, 520); },
    air_stamp: (b) => { swish(b, 0, 0.09, 0.9, 300, 800); swish(b, 0.13, 0.09, 0.9, 300, 800); thud(b, 0.3, 1.1, 90); },
    // Scylla
    lap_snap: (b) => { swish(b, 0, 0.08, 0.5, 600, 1400); jaw(b, 0.05, 1.1); }, tail_slap: (b) => { b.noise({ d: 0.15, g: 1.2, a: 0.002, sh: 'lin', filt: BP(1100, 0.8, 420) }); b.tone({ f: 120, f1: 60, d: 0.13, g: 0.7, a: 0.001 }); splash(b, 0.02, 0.3); },
    long_necks: (b) => { rope(b, 0, 0.5, 1.15); clicks(b, 0.5, 6, 0.05, 0.8, 1500, 2100); }, three_bites_down: (b) => { for (let i = 0; i < 3; i++) { swish(b, i * 0.16, 0.06, 0.5, 600, 1500); jaw(b, i * 0.16 + 0.04, 1); } },
    // Andromeda
    chain_lash: (b) => { swish(b, 0, 0.12, 0.8, 700, 1700); chain(b, 0.02, 1, 0.25, 8); }, round_chain: (b) => { chain(b, 0, 1, 0.25, 8); swish(b, 0, 0.3, 0.7, 380, 900); }, tide_and_chain: (b) => { chain(b, 0, 1, 0.25, 8); water(b, 0.05, 0.6, 0.6); },
    rock_throw: (b) => { chain(b, 0, 0.6, 0.18, 6); rock(b, 0, 0.35, 1); swish(b, 0.05, 0.25, 0.9, 260, 700); }, big_snap: (b) => { water(b, 0, 0.7, 0.35); jaw(b, 0.24, 1.3, 0.5); thud(b, 0.26, 0.8, 70); splash(b, 0.26, 0.5); },
    // Jason
    one_sandal: (b) => { b.noise({ d: 0.03, g: 0.8, a: 0.001, filt: BP(1300, 1.2) }); b.tone({ f: 170, f1: 100, d: 0.05, g: 0.5, a: 0.001 }); b.noise({ t: 0.12, d: 0.045, g: 0.6, a: 0.002, filt: LP(620) }); swish(b, 0.2, 0.14, 1, 1200, 500); },
    anchor_drop: (b) => { creak(b, 0, 0.22, 0.9, 240, 210); swish(b, 0.02, 0.18, 0.6, 400, 800); thud(b, 0.2, 1.1, 70); }, rope_sweep: (b) => { creak(b, 0, 0.26, 1, 240, 280); swish(b, 0.06, 0.26, 0.9, 420, 1200); thud(b, 0.3, 0.6, 70); },
    clashing_rocks: (b) => { rock(b, 0, 0.8, 1.15); gravel(b, 0.1, 0.35, 0.6); }, bronze_ram: (b) => { creak(b, 0, 0.35, 1.1); steps(b, 0, 6, 0.06, 0.8); bronze(b, 0.32, 1.1); }, bank_of_oars: (b) => { creak(b, 0, 0.3, 0.7); for (let i = 0; i < 5; i++) wood(b, 0.06 + i * 0.075, 0.95, 230 - i * 14); swish(b, 0.1, 0.36, 0.6, 400, 1000); },
    // Odysseus
    hot_stake: (b) => { b.noise({ d: 0.42, g: 0.7, a: 0.01, sh: 'lin', filt: HP(5000), am: [37, 0.4] }); swish(b, 0.04, 0.14, 1, 1100, 460); }, bag_of_winds: (b) => { wind(b, 0, 0.75, 1.1, 0.85); wind(b, 0.12, 0.7, 0.7, 1.3); }, inland_oar: (b) => { swish(b, 0, 0.3, 1.1, 300, 1000); wood(b, 0.26, 0.6, 170); },
    twelve_axes: (b, o) => { const n = clampN(o && o.n, 12); for (let i = 0; i < n; i++) { wood(b, i * 0.08, 0.42 + 0.05 * i, 150 + (i % 3) * 14); b.tone({ t: i * 0.08, f: 96, f1: 58, d: 0.09, g: 0.24 + 0.045 * i, a: 0.001 }); b.tone({ t: i * 0.08, type: 'triangle', f: 1800 + (i % 4) * 90, d: 0.05, g: 0.05 + 0.008 * i, a: 0.001 }); } },
    men_inside: (b) => { flap(b, 0, 1.1); swish(b, 0.12, 0.12, 1, 1300, 560); swish(b, 0.18, 0.12, 0.7, 1200, 520); }, ramp_drop: (b) => { creak(b, 0, 0.24, 0.9, 120, 80); wood(b, 0.22, 1.1, 80); thud(b, 0.22, 1.2, 80); gravel(b, 0.26, 0.35, 0.3); },
  };
  function clampN(v, d) { return typeof v === 'number' && v > 0 && v <= d ? Math.round(v) : d; }
  const OWN = { perseus: 'harpe_cut low_hook bright_shield over_shoulder air_stamp', scylla: 'lap_snap tail_slap long_necks three_bites_down', andromeda: 'chain_lash round_chain rock_throw big_snap tide_and_chain', jason: 'one_sandal anchor_drop rope_sweep clashing_rocks bronze_ram bank_of_oars', odysseus: 'hot_stake bag_of_winds inland_oar twelve_axes men_inside ramp_drop' };
  for (const id in MV) { A.MA[id] = MV[id]; def('atk_' + id, MV[id], { vol: 0.75, prio: 3, gap: 0.25 }); }
  for (const who in OWN) A.owner(OWN[who], who);
  // what the fight file plays in the middle of a move
  def('shield_white', (b, o) => { const d = o && o.sec > 0 ? o.sec : 1.6; glass(b, 0, d, 1, 1760); b.noise({ d: 0.05, g: 0.3, a: 0.001, filt: HP(5000) }); }, { vol: 0.6, prio: 3, gap: 0.4 });   // it rings as long as he must not be hit
  def('chain_turn', (b) => { drum(b, 0, 1.1); chain(b, 0, 0.55, 0.2, 6); swish(b, 0, 0.18, 0.4, 500, 1100); }, { vol: 0.75, prio: 3, gap: 0.12, jitter: 0 });   // one beat a turn, and every beat the same: this is what one jumps to
  def('rocks_clash', (b) => clash(b, 0, 1.15), { vol: 0.85, prio: 3, gap: 0.12 });
  def('axes_arrow', (b) => { snap(b, 0, 1); arrowTone(b, 0.01, 1.1); for (let i = 0; i < 12; i++) b.tone({ t: 0.03 + i * 0.016, type: 'triangle', f: 1500 * Math.pow(1.045, i), d: 0.05, g: 0.13, a: 0.0008 }); }, { vol: 0.8, prio: 3, gap: 0.2 });

  /* ---------------------------------------------------------------- the mounts, the two rages */
  const MOUNT = {
    cetus: ['andromeda', (b) => { b.noise({ c: 'b', d: 0.5, g: 1.3, a: 0.2, sh: 'lin', filt: LP(200), am: [9, 0.6] }); whale(b, 0.05, 1.25, 0.9); splash(b, 0.4, 0.6); }],
    the_argo: ['jason', (b) => { creak(b, 0, 0.5, 1.1); steps(b, 0.02, 8, 0.07, 1.2); water(b, 0.1, 0.5, 0.5); bronze(b, 0.58, 0.7); }],
    wooden_horse: ['odysseus', (b) => { squeak(b, 0, 1.1); creak(b, 0.05, 0.5, 1, 80, 100); squeak(b, 0.42, 0.9); wood(b, 0.6, 1, 90); thud(b, 0.62, 0.8, 80); }],
  };
  for (const m in MOUNT) { A.MOUNT_RUNNER[m] = MOUNT[m][0]; def('mount_' + m, MOUNT[m][1], { vol: 0.85, prio: 4, gap: 0.8 }); }
  def('rage_perseus', (b) => {   // a buckle, the bag pulled open, and a glass tone that does not stop at once
    if (!b.rider) b.duck(0.4, 0.02, 0.8, 0.6); b.tone({ type: 'triangle', f: 1900, d: 0.05, g: 0.4, a: 0.001 }); b.noise({ d: 0.03, g: 0.5, a: 0.001, filt: BP(2400, 1.6) }); b.noise({ t: 0.16, d: 0.32, g: 0.85, a: 0.12, sh: 'lin', filt: BP(500, 1.2, 1500), am: [30, 0.5] });
    glass(b, 0.5, 0.95, 1.2, 988); glass(b, 0.56, 0.85, 0.7, 1397); b.tone({ t: 0.5, f: 74, f1: 52, d: 0.6, g: 0.5, a: 0.05, sh: 'lin' }); }, { vol: 0.9, prio: 4, gap: 0.8 });
  def('rage_scylla', (b) => {   // three more, each with its own cry
    if (!b.rider) b.duck(0.4, 0.02, 1.0, 0.6); for (let i = 0; i < 3; i++) { const t = i * 0.3, f = 150 * Math.pow(1.22, i); growl(b, t, 0.34, 1.05, f, f * 1.5); b.tone({ t, type: 'triangle', f: f * 3, f1: f * 4.4, d: 0.26, g: 0.2, a: 0.03, sh: 'lin', vib: [11, 0.03] }); splash(b, t, 0.3); } jaw(b, 0.98, 1.1, 0.8); }, { vol: 0.9, prio: 4, gap: 0.8 });

  /* ---------------------------------------------------------------- the last blows (o.at = core's own moment of the blow) */
  const KV = { vol: 0.85, prio: 5, gap: 1.0 };
  def('kill_perseus', (b, o) => { const h = hitAt('perseus', 2.9, o);   // two wing beats, one quick cut, and the shield rings after it
    swish(b, h - 0.62, 0.1, 0.5, 300, 800); swish(b, h - 0.44, 0.1, 0.5, 300, 800); swish(b, h - 0.09, 0.1, 1.3, 1700, 700); blow(b, h, 1.05); b.tone({ t: h, type: 'triangle', f: 2300, d: 0.3, g: 0.16, a: 0.001 }); bronze(b, h + 0.28, 0.5, 520); }, KV);
  def('kill_scylla', (b, o) => { const h = hitAt('scylla', 2.9, o);   // six clicks, they lift you, and a splash
    rope(b, h - 0.55, 0.5, 0.8); clicks(b, h - 0.3, 6, 0.05, 0.9, 1500, 2200); jaw(b, h - 0.02, 1.2, 0.7); blow(b, h, 1); splash(b, h + 0.32, 1.2); water(b, h + 0.5, 0.4, 0.7); }, KV);
  def('kill_andromeda', (b, o) => { const h = hitAt('andromeda', 2.9, o);   // the lock clicks shut on your wrist, and somebody answers
    b.tone({ t: h - 1.1, type: 'triangle', f: 1700, d: 0.06, g: 0.5, a: 0.001 }); b.noise({ t: h - 1.1, d: 0.02, g: 0.6, a: 0.0008, filt: HP(2600) }); chain(b, h - 1.02, 0.6, 0.22, 7); whale(b, h - 0.8, 0.9, 0.75); jaw(b, h, 1.3, 0.5); blow(b, h, 1.1); water(b, h + 0.05, 0.6, 0.5); b.tone({ t: h + 0.75, f: 130, f1: 82, d: 0.16, g: 0.45, a: 0.02, sh: 'lin', vib: [16, 0.06] }); }, KV);
  def('kill_jason', (b, o) => { const h = hitAt('jason', 2.9, o);   // the rocks come together
    rock(b, h - 0.85, 0.85, 1); swish(b, h - 0.7, 0.1, 0.3, 900, 1800); clash(b, h, 1.35); blow(b, h, 0.9); [0.6, 0.95].forEach((t, i) => b.noise({ t: h + t, d: 0.18, g: 0.18 - i * 0.05, a: 0.08, sh: 'lin', filt: BP(1400, 1, 800) })); }, KV);
  def('kill_odysseus', (b, o) => { const h = hitAt('odysseus', 2.9, o);   // a small wheel, a small wooden flap, an arrow
    squeak(b, h - 0.95, 0.5); flap(b, h - 0.4, 0.7); snap(b, h - 0.12, 0.9); arrowTone(b, h - 0.12, 0.8); blow(b, h, 1); wood(b, h, 0.7, 260); wood(b, h + 0.5, 0.35, 420); wood(b, h + 0.6, 0.22, 380); }, KV);

  /* ---------------------------------------------------------------- the tunes. The fight's lead line, the join card and motif_<id> all come from these */
  A.addRunner('scylla', [64, 65, 64, 59]);              // two mouths snap, and something sinks
  A.addRunner('andromeda', [67, 71, 64, 67], true);     // a chain that swings
  A.addRunner('jason', [60, 67, 69, 67], true);         // all hands to the oars
  A.addRunner('odysseus', [57, 64, 62, 69]);            // four winds
})();
