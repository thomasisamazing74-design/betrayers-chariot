/* ROAD TO OLYMPUS: the fights of the Underworld's rivals, the weapons and ultimates of its three new heroes and their sounds (RIVALS.md D3 to D5). Loads after foes.js. */

/* ======================================================================== fight ======================================================================== */
/* The fights of the Underworld rivals (RIVALS.md D3): Medusa, Achilles, Sisyphus, Charon, Persephone. Loads after foes.js.
 * Everything not named here (jabs, sweeps, waves) runs on the shared shapes of foes.js with the numbers of js/rivals_underworld.js.
 *
 * What the pictures may read (all of it is 0 or away when a move ends, in whatever way):
 *   b.art, in the figure s.art:
 *     medusa      -
 *     achilles    heel01   how brightly the open heel shines, 0..1 (up in 0.15 s, out in the last 0.3 s); over 0 = the heel can be hit
 *                 stuck01  0..1 over the time he pulls at the spear; the last 0.3 s are the jerk and the way back
 *     sisyphus    empty    1 = his hands are empty (after a broken guard as well, until the stone is back); stones = how many are away; push 0..1..0 = the caught stone shoves him back a step
 *     charon      hand     1 = his open hand waits for the coin; count = 1 he counts; countT = seconds since he was paid
 *     persephone  tug01    0..1 over the time she pulls at her staff, caught in the thorns that caught nobody (move her_garden, part r); 0 = the normal end of the cast
 *   shots (s = the shot itself):
 *     stone_man   rise 0..1 (climbs out in 0.35 s), cracks 0..of (one per flash), gone > 0 = seconds since he fell to pieces (they lie on the road and pass)
 *     stone_ball  roll = angle rolled so far, back = 1 on its way home, gone > 0 = the move ended early: it hurts nobody and rolls out, or along the edge of the road back to him
 *     fare_coin   roll = angle, fly 0..1 (off his thumb), back 0..1 (home into his hand), gone > 0 = tipped over, lies on the road and passes
 *   ground picture garden: s.stage 0..4, s.winter, s.len = how far the road has run since the bed began (u): the plants stand on the road, so they move by it */
(function (G) {
  'use strict';
  const K = G.FOES_KIT;
  if (!K) return;
  const { SPECS, BLOW, RIDER_AT, makeBoss, MELEE_SPEC, LANES_SPEC, mkDm, duelHit, duelMinGap, bTele, bInfo, bShot, bZone, impactMark, spaced, cancelTg,
    bDm, bHoldX, frontX, runnerOf, lanes, laneOf, approach, clamp01, N, rng, fx, sfx, linkStart, linkStep, startRun, asked } = K;
  const art = (b) => b.art || (b.art = {});
  const OFF = 230;                                                                 // u behind the runner where a thing on the road is out of the picture
  /** The pause a question pays. Set after `recover` began, so the pace of the second half (x 0.6) does not shorten it. */
  function pay(b, run, sec) {
    if (run.last === false || !(sec > 0)) return;
    run.rec = sec; run.dm.T = sec; b.opening = Math.max(N(b.opening, 0), sec); soft(b, run, sec);
  }
  /** The other half of the pay: while he stands open every hit counts `openTake` times, on top of the 1.2 of every opening. Achilles shows it as his open heel. */
  function soft(b, run, sec) { const m = b.mem; if (!(m.heelOn && m.heel > m.T)) m.heelAt = m.T; m.heel = m.T + sec; m.heelK = N(run.a.openTake, 1); }
  const JERK = 0.3;                                                                // s: the spear comes loose, he springs back to his place
  function heelShut(b) { if (!b.mem) return; b.mem.heel = 0; heelStep(b); }
  /** A broken guard (1.35) counts by itself, never both. */
  function heelStep(b) {
    const m = b.mem, A = art(b), left = N(m.heel, 0) - m.T, on = left > 0 && !(b.broken > 0) && !b.defeated;
    if (b.id === 'achilles') { A.heel01 = on ? Math.max(0.05, clamp01((m.T - N(m.heelAt, m.T)) / 0.15) * clamp01(left / JERK)) : 0; if (!on) A.stuck01 = 0; }
    if (on === !!m.heelOn) return;
    m.heelOn = on;
    if (on) { m.heel0 = b.dmgTakenMult; b.dmgTakenMult = N(m.heel0, 1) * N(m.heelK, 1); }   // kept as it was, also when there was none: core reads "none" in its own way after a broken guard
    else if (b.broken > 0) { const Q = G.DATA && G.DATA.DUEL; b.dmgTakenMult = N(m.heel0, 1) * N(Q && Q.break && Q.break.dmgMult, 1.35); b._dmgSave = m.heel0; }   // core took the open heel for his normal state
    else b.dmgTakenMult = m.heel0;
  }
  const PAID = { post(b) { heelStep(b); }, onPhase(b) { heelShut(b); }, defeat(b) { heelShut(b); } };
  const hold = (b, world, dt) => { b.x = approach(b.x, bHoldX(b, world), 220 * dt); };
  /** A thing with a height of its own (h u above the road, u = how much of its flight is over: at 0 it is in his hand). Core draws a shot's own height only
   *  while it "flies"; every other shot is 22 above the road: the 17 makes the two meet when it lands. */
  function aloft(p, h, u) { p.pdy = p.dy == null ? p.y : p.dy; p.pdalt = N(p.dalt, 17); p.dy = p.y; p.dalt = h + 17; if (u != null) p.u01 = u; p.flying = true; }
  /** The move is over early: what lies on the road hurts nobody any more and passes with the road; nothing is gone from one picture to the next. */
  function drop(p) {
    if (!p || p.dead || p.gone > 0) return;
    if (p.hidden) { p.dead = true; p.life = 0; return; }
    let v = 0, fall = 0;
    p.gone = 0.001; p.noHit = true; p.damage = 0; p.harmlessT = 9; p.armed = true; p.scrollWithRoad = true; p.vy = 0;
    p.update = function (q, dt, world) {
      q.gone += dt;
      if (q.roll != null && q.kind === 'stone_ball') { q.roll += (q.vx * dt) / STONE_R; if (q.vx > 0) q.vx = Math.max(0, q.vx - 700 * dt); }   // on its way home it loses its push; on its way out it simply rolls on
      else q.vx = 0;
      if (q.flying) { v = Math.max(0, N(q.dalt, 17) - 17); fall += 1400 * dt; aloft(q, Math.max(0, v - fall * dt)); }
      if (q.x < runnerOf(world).x - OFF - 40 || q.gone > 2.6) { q.dead = true; q.life = 0; }
    };
  }
  /** Stops a rolling or ringing sound of a move that ended early. */
  function hush() { for (let i = 0; i < arguments.length; i++) { try { if (G.SFX && typeof G.SFX.stop === 'function') G.SFX.stop(arguments[i]); } catch (err) { /* no sound */ } } }
  const STONE_R = 28;
  /** The free lane is never the one he stands in, and always the next one: first beside the runner, then beside the last free lane. */
  const nextLane = (run, world) => () => { const k = run.safe == null ? laneOf(world, runnerOf(world).y) : run.safe; return k === 1 ? (rng(world) < 0.5 ? 0 : 2) : 1; };

  Object.assign(RIDER_AT, { medusa: [10, -96], sisyphus: [0, -150], charon: [24, -100] });
  Object.assign(BLOW, {
    viper_reach: 'thrust', robe_coil: 'spin', two_heads: 'thrust', belly_wave: 'stomp',
    ash_lunge: 'thrust', shield_rim: 'blade', greave_sweep: 'spin', great_shout: 'wave', swift_feet: 'thrust',
    stone_shove: 'stomp', grit_kick: 'wave', hill_drop: 'stomp', barrel_run: 'stomp',
    pole_jab: 'thrust', bilge_sweep: 'wave', ferry_ram: 'thrust', bow_wave: 'wave',
    stem_lash: 'thread', root_ripple: 'wave', queens_decree: 'thrust', last_frost: 'wave',
  });

  /* ---- Medusa: hide behind the stone man. The hits are the shared lanes; the man only shows the lane that stays free. */
  SPECS.medusa = {
    stone_look: Object.assign({}, LANES_SPEC, {
      start(b, run, world) {
        run.pick = nextLane(run, world);
        LANES_SPEC.start(b, run, world);
        const r = runnerOf(world);
        run.man = bShot(b, world, run, {
          kind: 'stone_man', x: r.x + 66, y: lanes(world)[run.safe], vx: 0, vy: 0, radius: 24, damage: 0, life: 14,
          noHit: true, noPuff: true, persist: true, fixedAngle: true, angle: 0, lane: run.safe, rise: 0, cracks: 0, of: run.hits, gone: 0,
          update(p, dt, wd) {
            const q = runnerOf(wd);
            p.rise = clamp01(p.rise + dt / 0.35);                                  // he climbs out of the road
            p.x = approach(p.x, q.x + 66, 260 * dt); p.y = approach(p.y, lanes(wd)[p.lane], 260 * dt);
          },
        });
      },
      update(b, run, dt, world) {
        const was = run.ph, n = run.waves.length, fin = LANES_SPEC.update(b, run, dt, world), man = run.man;
        if (run.waves.length > n) { man.cracks = run.waves.length; sfx(world, 'atk_stone_look'); }
        if (run.ph !== 'active') man.lane = run.safe;                              // he changes lane when the flash is over
        if (was !== 'recover' && run.ph === 'recover') {
          drop(man);
          if (!run.waves.some((c) => c.hit)) pay(b, run, N(run.a.openSec, 1.6));
        }
        return fin;
      },
      finish(b, run) { drop(run.man); heelShut(b); },
      abort(b, run) { drop(run.man); hush('atk_stone_look'); heelShut(b); },
    }),
  };
  makeBoss('medusa', PAID);

  /* ---- Achilles: a lunge that misses leaves the spear in the road; while he pulls it out his heel is open. */
  const LUNGE = Object.assign({}, MELEE_SPEC, {
    update(b, run, dt, world) {
      const was = run.ph, x0 = b.x;
      if (run.ph === 'windup' && run.i > 0) {                                      // between two lunges he springs back to his place first
        b.x = approach(b.x, bHoldX(b, world), 320 * dt);
        run.lungeMax = Math.max(0, b.x - runnerOf(world).x - duelMinGap() - 10);
      }
      const fin = MELEE_SPEC.update(b, run, dt, world);
      if (run.ph !== 'recover') return fin;
      if (was !== 'recover' && run.lowDone !== true && run.last !== false) {       // it missed: the spear stands in the road
        pay(b, run, N(run.a.stuckSec, 1.7));
        run.stuck = true; run.stuckX = b.x;
        sfx(world, 'atk_pole_jab'); fx(world, 'dust', b.x - 46, b.y, { life: 0.4, r: 30 });   // wood in stone: the knock of a pole
      }
      if (!run.stuck) return fin;
      const pt = run.t - run.p0, left = run.rec - pt;
      art(b).stuck01 = clamp01(pt / run.rec);
      if (left > JERK) {                                                           // he does not walk away from the spear
        b.x = Math.max(run.stuckX, runnerOf(world).x + duelMinGap());
        if (pt >= N(run.dustAt, 0.2)) { run.dustAt = pt + 0.22; fx(world, 'dust', b.x - 46, b.y, { life: 0.3, r: 14, ground: true }); }   // the point ploughs through the stones: both of them are running
      } else b.x = approach(x0, bHoldX(b, world), 420 * dt);
      return fin;
    },
    finish(b) { heelShut(b); },
    abort(b, run) { MELEE_SPEC.abort(b, run); heelShut(b); },
  });
  SPECS.achilles = { ash_lunge: LUNGE, swift_feet: LUNGE };
  makeBoss('achilles', PAID);

  /* ---- Sisyphus: the stone goes by and comes back down the same lane. */
  const EDGE = 36;                                                                 // u between the middles when its edge touches the runner: that is the moment a warning ends
  const SECOND = 0.35;                                                             // s between his two stones: he has only two hands
  function stoneLane(b, world, run, k, T, way) {
    const x0 = frontX(b);   // its arrows run the way the stone runs
    return bTele(b, world, run, { shape: 'lane', lane: k, x: way ? -20 : x0, y: lanes(world)[k], width: run.w, len: x0 + 20, dir: way ? 1 : -1, delay: T });
  }
  /** The move is over early: his stone hurts nobody any more; it rolls back to him along the edge of the road, on the side away from the runner. */
  function rollHome(b, p, world) {
    const r = runnerOf(world), L = lanes(world), mid = p.lane === 1, side = (mid ? r.y > L[1] : p.lane === 0) ? L[0] - 32 : L[2] + 32;
    p.gone = 0.001; p.home = false; p.noHit = true; p.damage = 0; p.harmlessT = 9; p.armed = true; p.vy = 0; p.life = 9;
    p.update = function (q, dt, wd) {
      const h = runnerOf(wd), near = q.back && q.x > h.x + 50;
      q.gone += dt; q.roll += (q.vx * dt) / STONE_R;
      if (!q.back && (q.x < h.x - OFF || q.hidden)) { q.back = 1; q.hidden = false; q.x = q.px = h.x - OFF; q.y = q.py = side; }
      if (q.back) q.vx = Math.min(560, Math.max(q.vx, 280) + 900 * dt);
      q.y = approach(q.y, q.back ? (near ? b.y + 36 : side) : q.y, 420 * dt);
      if (q.x >= b.x - 40 || q.gone > 4) { q.dead = true; q.life = 0; fx(wd, 'dust', q.x, q.y, { life: 0.4, r: 22 }); }
    };
  }
  const THERE_AND_BACK = {
    exclusive: true, moves: true, isDuel: true,
    start(b, run, world) {
      const a = run.a, L = lanes(world), r = runnerOf(world), n = N(a.stones, 1) > 1 ? 2 : 1, mine = laneOf(world, r.y);
      run.w = N(a.width, 66); run.T = spaced(b, a, N(a.tele.sec, 0.95));
      const other = mine === 1 ? (rng(world) < 0.5 ? 0 : 2) : 2 - mine;            // the free lane is always next to the runner's
      run.balls = (n > 1 ? [mine, other] : [mine]).map((k, j) => ({ j, k, st: 'hold', T: run.T + j * SECOND, hit: [false, false], p: null }));
      for (const c of run.balls) {
        c.due = c.T + N(a.backSec, 1.6) + c.j * (N(a.backGap, 0.9) - SECOND);      // when it is back beside the runner
        c.tg = stoneLane(b, world, run, c.k, c.T, 0); if (c.tg) c.tg.instance = run.inst + ':' + c.j * 2;
      }
      run.end = run.balls[n - 1].due;
      if (n > 1) bInfo(b, world, run, { shape: 'lane', lane: 3 - mine - other, safe: true, goal: true, x: frontX(b), y: L[3 - mine - other], width: run.w, len: frontX(b) + 20, dir: -1, delay: run.end, life: 0.1 });
      run.dm = mkDm(run, a); run.dm.T = run.T; run.ph = 'windup'; run.away = 0; run.next = 0; run.nT = 0;
    },
    update(b, run, dt, world) {
      const a = run.a, r = runnerOf(world), dm = run.dm, L = lanes(world), V1 = N(a.speed, 520), V2 = N(a.backSpeed, 280), A = art(b);
      hold(b, world, dt);
      // he stands in the lane of the stone he throws, or of the one he waits for
      const w = run.balls.find((c) => c.st === 'hold') || run.balls.find((c) => c.st !== 'done') || run.balls[run.balls.length - 1];
      const by = w.st === 'hold' ? Math.max(0.05, w.T - run.t - 0.2) : 0.35;
      b.y = approach(b.y, L[w.k], Math.max(70, Math.min(340, Math.abs(L[w.k] - b.y) / by)) * dt);
      run.at = 0;
      for (const c of run.balls) {
        if (c.st === 'hold' && run.t >= c.T - Math.max(0.05, (frontX(b) - r.x - EDGE) / V1)) {   // it leaves so that it is at the runner when the warning ends
          c.st = 'out'; run.away++; A.stones = run.away; A.empty = 1;
          c.p = bShot(b, world, run, { kind: 'stone_ball', x: frontX(b), y: b.y, vx: -Math.max(V1, (frontX(b) - r.x - EDGE) / Math.max(0.05, c.T - run.t)), vy: 0, radius: STONE_R, damage: 0, life: 20, noHit: true, noPuff: true, persist: true, fixedAngle: true, angle: Math.PI, lane: c.k, roll: 0, back: 0, gone: 0,
            update(p, dt2, wd) { p.roll += (p.vx * dt2) / STONE_R; p.y = approach(p.y, lanes(wd)[p.lane], 300 * dt2); p.puff = N(p.puff, 0) - Math.abs(p.vx) * dt2; if (p.puff <= 0 && !p.hidden) { p.puff = 70; fx(wd, 'dust', p.x, p.y, { life: 0.35, r: 14, ground: true }); } } });
          dm.state = 'active'; dm.t = 0; dm.T = 0.2; dm.hit = c.j; run.nT = run.t;
          fx(world, 'dust', frontX(b), L[c.k], { life: 0.4, r: 30 });
        }
        const p = c.p; if (!p || c.st === 'done') continue;
        const touch = (way, dmg, knock) => {
          if (c.hit[way] || run.t < (way ? c.due : c.T) - 1e-6) return;            // never before its warning is over
          run.i = c.j * 2 + way;                                                   // names the hit: out and back are two hits
          if (duelHit(b, world, run, { shape: 'rect', x0: p.x - 26, x1: p.x + 26, y0: L[c.k] - run.w / 2, y1: L[c.k] + run.w / 2 }, dmg * bDm(b, world), knock)) c.hit[way] = true;
        };
        if (!c.warned && run.t >= c.T) {                                           // it is by: from this moment the same lane is marked again until it is back
          c.warned = true; impactMark(b, false);
          const tg = stoneLane(b, world, run, c.k, c.due - run.t, 1); if (tg) tg.instance = run.inst + ':' + (c.j * 2 + 1);
        }
        if (c.st === 'out') {
          touch(0, N(a.damage, 17), N(a.knock, 120));
          if (p.x < r.x - OFF) { c.st = 'away'; p.hidden = true; p.vx = 0; }
        } else if (c.st === 'away') {
          p.x = r.x - OFF;
          if (!c.rumble && c.due - run.t < 1.0) { c.rumble = true; sfx(world, 'stone_rumble'); }
          if (c.due - run.t <= (OFF - EDGE) / V2) { c.st = 'home'; p.hidden = false; p.back = 1; p.y = L[c.k]; p.x = p.px = r.x - EDGE - V2 * Math.max(0, c.due - run.t); p.vx = V2; }
          else if (c.rumble && run.t >= N(c.puffAt, 0)) { c.puffAt = run.t + 0.13; fx(world, 'dust', r.x - 90 - 60 * rng(world), L[c.k] + (rng(world) - 0.5) * 40, { life: 0.4, r: 18, ground: true }); }   // the road shakes behind you before it is there
        } else if (c.st === 'home') {
          touch(1, N(a.backDamage, 13), 0);
          if (!c.landed && run.t >= c.due) { c.landed = true; impactMark(b, false); }
          if (p.x >= b.x - 40) {                                                   // caught: the weight pushes him back a step
            c.st = 'done'; p.dead = true; p.life = 0; run.away--; A.stones = run.away; A.empty = run.balls.every((q) => q.st === 'done') ? 0 : 1;
            sfx(world, 'atk_stone_shove'); fx(world, 'dust', b.x - 30, b.y, { life: 0.4, r: 26 }); run.pushAt = run.t; run.homeAt = run.t;
          }
        }
      }
      const held = run.balls.find((c) => c.st === 'hold');
      if (run.ph === 'windup') {
        if (dm.state === 'active') { dm.t = run.t - run.nT; run.tel = 0; run.at = 0.5; if (dm.t >= dm.T) { if (held) { dm.state = 'windup'; run.nT = run.t; } else { run.ph = 'empty'; run.e0 = run.t; dm.state = 'recover'; } } }
        if (dm.state === 'windup') { dm.t = run.t - run.nT; dm.T = Math.max(0.05, (held ? held.T : run.T) - run.nT); run.tel = clamp01(dm.t / dm.T) || 0.01; }
      }
      if (run.pushAt != null) { const u = clamp01((run.t - run.pushAt) / 0.4); A.push = Math.sin(Math.PI * u); b.x = bHoldX(b, world) + 18 * A.push; if (u >= 1) { run.pushAt = null; A.push = 0; } }
      if (run.ph === 'empty') {                                                    // his hands are empty: the time to hit him
        const over = run.balls.every((c) => c.st === 'done'), rest = N(a.recover, 0.6);
        dm.t = run.t - run.e0; dm.T = Math.max(0.1, run.end + 0.5 + rest - run.e0); run.tel = 0; run.at = 0.5 + 0.5 * clamp01(dm.t / dm.T);
        if (run.balls.some((c) => c.hit[1])) { b.opening = 0; heelShut(b); } else { b.opening = Math.max(N(b.opening, 0), 0.1); soft(b, run, 0.1); }   // the stone that comes back and hits you ends it
        if (over) return run.t >= run.homeAt + rest;
        if (run.t > run.end + 4) return true;                                      // never hangs
      }
      return false;
    },
    finish(b, run) { for (const c of run.balls) if (c.p && c.st !== 'done') { c.p.dead = true; c.p.life = 0; } this.hands(b); },
    abort(b, run, world) {
      const up = N(b.phase, 0) > 0; let out = 0;                                   // on his great stone he has plenty; on foot this is his only one, so it finds its way back to him
      for (const c of run.balls) { if (!c.p || c.st === 'done') continue; if (c.st === 'home' || !up) { rollHome(b, c.p, world); out++; } else drop(c.p); }
      hush('stone_rumble', 'atk_there_and_back'); this.hands(b); if (out && !up) art(b).empty = 1;
    },
    hands(b) { const A = art(b); A.stones = 0; A.empty = 0; A.push = 0; heelShut(b); },
  };
  SPECS.sisyphus = { there_and_back: THERE_AND_BACK };
  makeBoss('sisyphus', {
    post(b, world) {
      heelStep(b);                                                               // his stone is back, or everything was cleared away: his hands are full again
      if (N(b.art && b.art.empty, 0) > 0 && !b.mem.active.some((q) => q.id === 'there_and_back') && !(world.enemyShots || []).some((p) => p.kind === 'stone_ball' && p.boss && !p.dead)) b.art.empty = 0;
    },
    onPhase(b) { THERE_AND_BACK.hands(b); },
    defeat(b) { THERE_AND_BACK.hands(b); },
  });

  /* ---- Charon: a coin rolls beside you; take it and he counts, miss it and the heavy oar comes. */
  if (G.ART && G.ART.FXKIT && G.ART.FXKIT.HAND_SHOT) G.ART.FXKIT.HAND_SHOT.fare_coin = 'o';   // it leaves the open hand, off the thumb
  const AHEAD = 56;                                                                // u in front of the runner: beside him it would lie under the ULTIMATE button on a short phone
  function coin(b, world, run, k, i) {
    const r = runnerOf(world), L = lanes(world), T = Math.max(0.2, N(run.a.flipSec, 0.6) - 0.1);
    const p = bShot(b, world, run, { kind: 'fare_coin', x: b.x - 30, y: b.y, vx: 0, vy: 0, radius: 20, damage: 0, life: 20, noHit: true, noPuff: true, persist: true, fixedAngle: true, angle: 0, lane: k, fly: 0, roll: 0, back: 0, gone: 0, x0: b.x - 30, y0: b.y,
      update(q, dt, wd) {
        const h = runnerOf(wd);
        q.roll += dt * (q.fly < 1 ? 16 : 8);
        if (q.home) {                                                              // back into his hand, in a bow
          q.back = clamp01(q.back + dt / 0.35);
          const u = q.back; q.x = q.x0 + (b.x - 30 - q.x0) * u; q.y = q.y0 + (b.y - q.y0) * u; aloft(q, 60 * u + 70 * 4 * u * (1 - u), 1);
          if (u >= 1) { q.dead = true; q.life = 0; }
          return;
        }
        if (q.fly < 1) { q.fly = clamp01(q.fly + dt / T); q.x = q.x0 + (h.x + AHEAD - q.x0) * q.fly; q.y = q.y0 + (L[k] - q.y0) * q.fly; aloft(q, 90 * 4 * q.fly * (1 - q.fly), q.fly); return; }
        q.x = approach(q.x, h.x + AHEAD, 420 * dt); q.y = L[k]; aloft(q, 0, 1);
      } });
    aloft(p, 0, 0);
    // the place to go to is green like every free place in the game (a glow would be red)
    const tg = bInfo(b, world, run, { shape: 'circle', safe: true, goal: i === 0, x: r.x + AHEAD, y: L[k], r: 34, delay: run.end, update: (t) => { t.x = runnerOf(world).x + AHEAD; } });
    return { k, p, tg, taken: false };
  }
  function goHome(c) { cancelTg(c.tg); const p = c.p; if (!p || p.dead || p.home || p.gone > 0) return; p.home = true; p.x0 = p.x; p.y0 = p.y; }
  const SHUT = 0.1;
  const THE_FARE = {
    exclusive: true, moves: true, isDuel: true, noBeep: true,
    start(b, run, world) {
      const a = run.a, mine = laneOf(world, runnerOf(world).y), rest = [0, 1, 2].filter((k) => k !== mine);
      const near = rest.filter((k) => Math.abs(k - mine) === 1);
      const ks = N(a.coins, 1) > 1 ? near.concat(rest.filter((k) => near.indexOf(k) < 0)) : [near[Math.min(near.length - 1, Math.floor(rng(world) * near.length))]];
      run.end = N(a.flipSec, 0.6) + N(a.rollSec, 4.5); run.ph = 'roll'; run.free = N(a.flipSec, 0.6) + 0.4;
      run.coins = ks.map((k, i) => coin(b, world, run, k, i));
      run.dm = mkDm(run, a); run.dm.T = run.end; run.own0 = run.dm;
      art(b).hand = 1;                                                             // the open, glowing hand
    },
    take(b, run, world) {
      const r = runnerOf(world);
      for (const c of run.coins) {
        if (c.taken || c.p.fly < 1 || c.p.home) continue;
        if (Math.abs(r.y - c.p.y) > N(run.a.take, 40) || Math.abs(r.x - c.p.x) > 86) continue;
        c.taken = true; sfx(world, 'coin'); fx(world, 'coin_glint', c.p.x, c.p.y, { life: 0.4, r: 26 }); goHome(c);
        run.got = N(run.got, 0) + 1;
        return true;
      }
      return false;
    },
    /** The move played inside this one stops where it is: its marks go, he takes his pole back. */
    dropSub(b, run, world) {
      const s = run.sub; if (!s) return;
      run.sub = null; run.showSub = false; s.done = true;
      if (s.spec.abort) s.spec.abort(b, s, world);
      for (const t of run.own) if (t && !run.coins.some((c) => c.tg === t)) cancelTg(t);
    },
    update(b, run, dt, world) {
      const a = run.a, r = runnerOf(world), dm = run.own0, A = art(b);
      if (!run.sub) hold(b, world, dt);
      if (run.ph === 'roll') {
        dm.state = 'windup'; dm.t = run.t;
        if (!run.sub) { run.tel = 0.5; run.at = 0; }
        if (this.take(b, run, world)) {
          this.dropSub(b, run, world);
          run.dm = dm; run.ph = 'count'; run.p0 = run.t; run.openT = N(a.openSec, 2.4); A.hand = 0; A.count = 1; A.countT = 0;
          for (const c of run.coins) if (!c.taken && c.tg) c.tg.goal = true;
          dm.state = 'active'; dm.t = 0; dm.T = SHUT; b.opening = Math.max(N(b.opening, 0), run.openT); soft(b, run, run.openT);   // his hand snaps shut, then he counts
          return false;
        }
        if (run.sub) { if (linkStep(b, run, dt, world)) { run.showSub = false; run.dm = dm; run.free = run.t + N(a.jabGap, 0.5); } }
        else if (run.t >= run.free && run.end - run.t > 1.7 && !run.coins.some((c) => c.k === laneOf(world, r.y))) linkStart(b, run, world, 'pole_jab', { recover: 0.5 }, false);   // never into the coin's lane
        if (run.t < run.end || run.sub) return false;
        for (const c of run.coins) goHome(c);                                      // nobody paid: the coin goes home, the oar comes
        run.ph = 'oar'; A.hand = 0;
        return !linkStart(b, run, world, 'heavy_oar', {}, true);
      }
      if (run.ph === 'oar') return linkStep(b, run, dt, world);
      const pt = run.t - run.p0;                                                   // he bites the coin, holds it to his eye, nods
      if (run.coins.length > 1 && run.got < 2 && pt < 1.6 && this.take(b, run, world)) { run.openT = N(a.openBoth, 3.2); b.opening = Math.max(N(b.opening, 0), run.openT - pt); soft(b, run, run.openT - pt); }
      if (pt >= 1.6) for (const c of run.coins) if (!c.taken) goHome(c);
      A.countT = pt;
      run.tel = 0; run.at = 0.5 + 0.5 * clamp01(pt / run.openT);
      if (pt < SHUT) dm.t = pt; else { dm.state = 'recover'; dm.t = pt - SHUT; dm.T = run.openT - SHUT; }
      return pt >= run.openT;
    },
    finish(b, run) { for (const c of run.coins) { c.p.dead = true; c.p.life = 0; } this.hands(b); },
    abort(b, run, world) { this.dropSub(b, run, world); for (const c of run.coins) { cancelTg(c.tg); drop(c.p); } hush('atk_the_fare'); this.hands(b); },
    hands(b) { const A = art(b); A.hand = 0; A.count = 0; A.countT = 0; heelShut(b); },
  };
  SPECS.charon = {
    the_fare: THE_FARE,
    /** The oar comes down on the runner's lane and one more; the free lane is next to his. */
    heavy_oar: Object.assign({}, LANES_SPEC, { start(b, run, world) {
      run.pick = nextLane(run, world);
      LANES_SPEC.start(b, run, world);
    } }),
    /** Two waves over the whole road. The shared shape counts the last moments of the first one as the second (its number goes up at the impact), so
     *  a runner who lands in them would pay for a wave whose warning has just begun: here each wave keeps its own number. */
    bow_wave: Object.assign({}, MELEE_SPEC, {
      start(b, run, world) { MELEE_SPEC.start(b, run, world); run.follow = Math.max(run.follow, 1.12); },   // two jumps need 1.1 s, in the fast second half too
      update(b, run, dt, world) {
        const k = run.ph === 'active' && run.q2 ? 1 : 0; run.i -= k; const fin = MELEE_SPEC.update(b, run, dt, world); run.i += k; return fin;
      },
    }),
  };
  makeBoss('charon', PAID);

  /* ---- Persephone: flowers grow in the lane you stay in, turn red, and are thorns. */
  const WITHER = 0.5;
  const rolled = (z, world, dt) => { z.len = N(z.len, 0) + N(K.scrollSpeed(world), 0) * dt; };
  function gardenClear(b) {                                                        // the beds wither and hurt nobody any more
    const g = b.mem && b.mem.garden;
    if (!g) return;
    for (const p of g.beds) {
      if (p.tg) cancelTg(p.tg);
      const z = p.zone; z.tickDamage = 0;
      z.stage = Math.max(3, N(z.stage, 0)); z.life = Math.min(z.life, WITHER * (4 - z.stage) + 0.02);
      z.update = (q, dt, world) => { q.stage = Math.min(4, q.stage + dt / WITHER); rolled(q, world, dt); };
    }
    b.mem.garden = null;
  }
  /** The beds that are red or thorns at some moment of the next `sec` seconds. */
  const closedFor = (b, sec) => { const g = b.mem.garden; return g ? g.beds.filter((p) => p.t + sec > N(g.a.redSec, 2.0) && p.t < p.end) : []; };
  /** Is she in the middle of a move with red marks? */
  const redNow = (b) => { const q = b.mem.mountA; return !!(q && q.id !== 'her_garden' && !(q.a && q.a.low) && !(q.dm && q.dm.state === 'recover')); };
  function gardenTick(b, world, dt) {
    const g = b.mem.garden;
    if (!g) return;
    const a = g.a, r = runnerOf(world), L = lanes(world), k = laneOf(world, r.y), W = N(a.width, 66), bud = N(a.budSec, 0.8), red = N(a.redSec, 2.0), th = N(a.thornSec, 2.8);
    g.t += dt;
    if (k !== g.lane) { g.lane = k; g.stay = 0; } else g.stay += dt;
    const live = g.beds.filter((p) => p.t < p.end);
    // a second bed never cuts the runner off: with the middle lane closed his own lane stays open (the third lane would lie behind thorns)
    const cut = live.some((p) => p.k === 1 && p.end - p.t > red - bud);
    if (g.t < N(a.runSec, 9) && g.stay >= bud && live.length < Math.min(2, N(a.beds, 1)) && !cut && !redNow(b) && !live.some((p) => p.k === k)) {
      const x1 = frontX(b), bed = { k, t: bud, end: th + N(a.stay, 3.5) };
      bed.zone = bZone(b, world, g.run, { shape: 'rect', x0: -40, x1, y0: L[k] - W / 2, y1: L[k] + W / 2, x: x1 / 2 - 20, y: L[k], w: x1 + 40, h: W, life: bed.end - bed.t + WITHER, tick: N(a.tick, 0.5), tickDamage: 0,
        look: 'garden', winter: N(b.phase, 0) > 0, stage: 0, len: 0 });
      g.beds.push(bed); sfx(world, 'garden_bud');
    }
    for (const p of g.beds) {
      p.t += dt;
      const z = p.zone;
      z.x1 = frontX(b); z.w = z.x1 + 40; z.x = z.x1 / 2 - 20; rolled(z, world, dt);   // from her feet to the lower edge
      if ((!p.tg || p.tg.done) && p.t >= red && p.t < th) p.tg = bTele(b, world, g.run, { shape: 'lane', lane: p.k, x: z.x1, y: L[p.k], width: W, len: z.x1 + 20, dir: -1, delay: th - p.t });   // (a clash wipes every mark; this one must stand)
      if (!p.up && p.t >= th) { p.up = true; if (p.k !== k) { g.owed = OWED; g.owedK = p.k; } else asked(b); z.tickDamage = N(a.dps, 8) * N(a.tick, 0.5) * bDm(b, world); z.tickT = 0; if (p.k === k) impactMark(b, false); sfx(world, 'garden_thorn'); }
      if (p.t >= p.end) z.tickDamage = 0;
      z.stage = p.t < red ? clamp01((p.t - bud) / (red - bud)) : p.t < th ? 1 + (p.t - red) / (th - red) : p.t < p.end ? 2 + clamp01((p.t - th) / 0.25) : 3 + clamp01((p.t - p.end) / WITHER);   // 0-1 bud opens, 1-2 turns red, 2-3 thorns, 3-4 withers
    }
    g.beds = g.beds.filter((p) => p.t < p.end + WITHER);
    if (g.owed > 0) {                                                              // the thorns came up and you were gone: she is caught in them herself, as soon as the blow she is at is over
      g.owed -= dt;
      if (!b.mem.active.length && !b.mem.stun && !b.mem.trans && !b.scripted) { const q = startRun(b, world, 'her_garden', a, TUG); q.y = L[g.owedK]; g.owed = 0; }
      else if (!(g.owed > 0)) asked(b);
    }
    if (g.t > N(a.runSec, 9) && !g.beds.length && !(g.owed > 0)) { b.mem.garden = null; asked(b); }
  }
  /** The pay of a right answer: the thorns that caught nobody have closed round the foot of her staff. She pulls at it, three times, and is open until it comes free. */
  const OWED = 2, PULLS = [0.16, 0.4, 0.64, 0.84];
  const TUG = {
    exclusive: true, moves: true, isDuel: true, noBeep: true, silent: true,
    start(b, run) { const T = N(run.a.openSec, 1.1); run.k = 0; run.dm = mkDm(run, run.a); run.dm.state = 'recover'; run.dm.pay = true; run.dm.T = T; b.opening = Math.max(N(b.opening, 0), T); soft(b, run, T); art(b).tug01 = 0.01; },
    update(b, run, dt, world) {
      const u = clamp01(run.t / run.dm.T);
      hold(b, world, dt); if (run.y != null) b.y = approach(b.y, run.y, 320 * dt);   // to the end of the lane where the thorns are
      run.tel = 0; run.at = 0.5 + 0.5 * u; run.dm.t = run.t; art(b).tug01 = Math.max(0.01, u);
      if (run.k < PULLS.length && u >= PULLS[run.k]) { run.k++; fx(world, 'dust', b.x - 40, b.y, { life: 0.35, r: run.k === PULLS.length ? 26 : 16, ground: true }); if (run.k === 1 || run.k === PULLS.length) sfx(world, 'atk_pole_jab'); }
      return u >= 1;
    },
    finish(b) { art(b).tug01 = 0; heelShut(b); },
    abort(b) { art(b).tug01 = 0; heelShut(b); },
  };
  const HER_GARDEN = {
    exclusive: true, moves: true, isDuel: true, noBeep: true, lasts: true,         // (lasts: the question is not over with this run, the garden says when)
    can(b) { return !b.mem.garden; },
    start(b, run) { gardenClear(b); run.dm = mkDm(run, run.a); run.dm.T = 0.5; },
    update(b, run, dt, world) {                                                    // the cast is short; the garden then lives beside her other moves
      hold(b, world, dt);
      if (!run.sown) {
        run.dm.t = run.t; run.tel = clamp01(run.t / 0.5) || 0.01; run.at = 0;
        if (run.t < 0.5) return false;
        run.sown = true; run.dm.state = 'active'; run.dm.T = 0.12; run.tel = 0;    // the stem stands in the road
        b.mem.garden = { a: run.a, t: 0, lane: -1, stay: 0, beds: [], run: { id: 'her_garden', a: run.a, inst: run.inst, own: [], shots: [] } };
      }
      const pt = run.t - 0.5; run.at = 0.5 + 0.5 * clamp01(pt / 0.3); run.dm.t = pt;
      if (pt >= 0.12) { run.dm.state = 'recover'; run.dm.t = pt - 0.12; run.dm.T = 0.18; }
      return run.t >= 0.8;
    },
  };
  /** There must always be a free place beside a red mark. Two beds: red moves wait. The middle bed alone cuts the road in two, so a red lane
   *  waits as well. The lash covers all lanes: beside a closed bed it only comes while one step back leaves its reach
   *  and while the runner does not stand in that bed himself (two red marks on top of each other tell him nothing). */
  const room = (arc) => Object.assign({}, MELEE_SPEC, { can(b, a, world) {
    const n = Math.max(1, N(a.hits, 1)), sec = N(a.tele && a.tele.sec, 0.8) + (n - 1) * (N(a.active, 0.15) + N(a.followTele, 0.6)) + 0.3, c = closedFor(b, sec);
    if (!c.length) return true;
    if (c.length >= 2) return false;
    const r = runnerOf(world);
    return arc ? r.x > 140 && c[0].k !== laneOf(world, r.y) : c[0].k !== 1;
  } });
  /** A wave to jump over never comes in the moment thorns shoot up: 0.7 s lie between a step aside and a jump, as everywhere in the game. */
  const APART = Object.assign({}, MELEE_SPEC, { can(b, a) {
    const g = b.mem.garden, T = N(a.tele && a.tele.sec, 0.8);
    return !g || !g.beds.some((p) => { const left = N(g.a.thornSec, 2.8) - p.t; return left > -0.1 && Math.abs(left - T) < 0.8; });
  } });
  SPECS.persephone = { her_garden: HER_GARDEN, queens_decree: room(false), stem_lash: room(true), root_ripple: APART, last_frost: APART };
  makeBoss('persephone', {
    post(b, world, dt) { if (b.broken > 0 || !b.mem.duel) gardenClear(b); gardenTick(b, world, dt); heelStep(b); },   // a broken guard ends the garden too
    asking(b) { return !!b.mem.garden; },                                          // until the first thorns are up, or the garden is over
    onPhase(b) { gardenClear(b); heelShut(b); },
    defeat(b) { gardenClear(b); heelShut(b); },
  });
})(window.G = window.G || {});

/* ======================================================================== kit ======================================================================== */
/* KIT AND SOUND of the Underworld's own rivals (RIVALS.md D4, D5; goes into js/fight_underworld.js after fight.js).
 * 1. The six weapons, three ultimates and three traits of Sisyphus, Charon and Persephone (needs G.WEAPONS_KIT).
 * 2. The sounds of the five fights and of the three new heroes (needs G.SFX.KIT).
 *
 * FOR THE PICTURES. Shots (X.PJ): loyal_stone (s.evolved, s.scale grows with every hit up to 2x its size; it turns by itself, s.angle), bloom_seed, thorn_bed (a zone on the
 * road: s.phase 'zone', s.radius, s.t01 0..1, s.fxAge seconds since it began, s.fxLeft seconds while it sinks away), ferry_pole (s.phase 'thrust', s.lp as the Pelian Spear has it), the_boulder and styx_swell (s.phase 'charge', on the road, s.width across; they begin a step before the hero, s.fxT = seconds since they began: first 0.15 s = they rise).
 * the_boulder has s.stage 0 rolling away, 1 waiting at the far end, 2 rolling home, and s.roll = how far it has turned in radians (it runs back when the boulder does).
 * Effects: bloom_flower (radius s.r, 0.4 s: a flower that opens and shuts; s.h over the road when it met a flyer).
 * Ultimates (X.WFX.ab_…): the times and places are G.WEAPONS_KIT.UW below, the same numbers the hits use; s.age is the time since the cast. s.ab.mem.hill.list = the boulders that roll now. */
if (typeof G !== 'undefined' && G.WEAPONS_KIT) (() => {
  const K = G.WEAPONS_KIT, { DEG, BIG } = K, D = () => G.DATA || {};
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  /** A picture that may not be there yet: its own name when the art has it, else one of the game's. */
  const fxName = (own, old) => { const X = G.ART && G.ART.FXKIT; return X && X.FX && !X.FX[own] ? old : own; };

  /* ============================================================ the numbers the hits and the pictures share */
  const wide = (w) => num(w, num(D().VIEW && D().VIEW.w, 960));
  const UW = K.UW = {
    hill: { from: 0.3, every: 0.25, lanes: [1, 0, 2, 1, 2, 0, 1, 0, 2], speed: 620, x0: -60, end: 80, bounces: 2, high: 74, aside: 60, bossMax: 5 },   // lanes: 0 = the far left one of the three
    ferry: { from: 0.4, to: 1.5, dry: 1.6, x0: -150, x1: 150, bow: 80 },
    winter: { white: 1.2, frost: 1.5 },
    /** Where the i-th boulder is t seconds after the cast: {x, y, alt} or null (not yet, or gone). Two bounces on its way: it touches the road at a third and two thirds of it. */
    boulder(i, t, w, lanes) {
      w = wide(w); lanes = lanes || (D().VIEW && D().VIEW.lanes) || [335, 405, 475];
      const H = UW.hill, dt = t - H.from - i * H.every; if (dt < 0) return null;
      const x = H.x0 + H.speed * dt, x1 = w + H.end; if (x > x1) return null;
      const u = (x - H.x0) / (x1 - H.x0);
      return { x, y: lanes[H.lanes[i % H.lanes.length]], alt: H.high * Math.abs(Math.sin(Math.PI * u * (H.bounces + 1))), u };
    },
    /** The bow of the ferry t seconds after the cast, or null. w = the width of the view in world units (left out, or not a number: today's 960). */
    bow(t, w) { const F = UW.ferry; w = wide(w); if (t < F.from || t > F.to) return null; return F.x0 + (w + F.x1 - F.x0) * (t - F.from) / (F.to - F.from) + F.bow; },
  };

  /* ============================================================ the heroes: attack weapon, ultimate, trait */
  K.addHero('sisyphus', { attack: 'loyal_stone', ability: 'the_whole_hill', trait: 'never_gives_up' });
  K.addHero('charon', { attack: 'ferry_pole', ability: 'last_crossing', trait: 'the_fare_trait' });
  K.addHero('persephone', { attack: 'bloom_bolts', ability: 'spring_and_winter', trait: 'half_the_year' });

  /* ============================================================ Sisyphus */
  /** The stone gets bigger and hits harder with each enemy it goes through (King of the Hill). */
  function grow(p, P) {
    const most = num(P.growMax, 2), k0 = p.grown || 1, k = Math.min(most, k0 + num(P.growPerHit, 0.15)); if (k <= k0) return;
    p.grown = k; p.radius *= k / k0; p.damage *= k / k0; p.scale = num(p.scale, 1) * k / k0;
  }
  K.addWeapon('loyal_stone', {
    fire(c) {
      const { S: Sx, P } = c, h = K.handOf(c), sp = num(Sx.speed, 720) * c.ps, ap = K.aimPick(c, K.NR(), 12, sp), t = ap ? ap.t : c.tgt;
      const ang = ap ? ap.ang : t ? K.aimAt(h, t, 0, sp) : 0, n = Math.max(1, num(Sx.count, 1) + c.ca), gap = K.aimBoomGap(ap, num(Sx.spread, 12) * DEG, n);
      const r = num(Sx.radius, num(Sx.area, 11)) * c.am, back = num(Sx.backMult, 0.5);
      for (let k = 0; k < n; k++) {
        const i = K.aimOrder(ap, k, n);
        const p = K.boomerang(c, { kind: K.hintOf(c, 'projectile', 'loyal_stone'), how: 'lob', spin: 13, x: h.x, y: h.y, ang: ang + K.onMark(c, t, n, gap, r) + K.fanA(i, n, gap), speed: sp,
          range: num(Sx.range, 300), radius: r, damage: num(Sx.damage, 20), tick: num(Sx.tick, 0.4), scale: r / (K.l1Size(c.base, 'radius') || 11),
          onReturn: (pp, w2) => { if (!c.mute) K.sfx(w2, 'stone_catch'); } });
        if (!p) continue;
        const upd = p.update; p.home01 = 0;
        // on its way home it hits for its share: once, at the turn, on the road as in the sky (there the second blow is its way home)
        p.update = function (pp, dt, w2) {
          const was = pp.home01;
          if (!was && (pp.air ? pp.af && pp.af.ph >= 1 : pp.bPhase === 1)) { pp.home01 = 1; pp.damage *= back; pp.hits = {}; }
          upd(pp, dt, w2);
          if (!was && !pp.home01 && !pp.air && pp.bPhase === 1) { pp.home01 = 1; pp.damage *= back; pp.hits = {}; }
        };
        if (c.ev) { const hit = p.onHit; p.onHit = function (pp, e, w2) { if (hit) hit(pp, e, w2); grow(pp, P); }; }
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, { aim: 'boomerang', evo: 'hill_king' });

  /* The boulder rolls up the fullest lane, stands for a moment at the far end, and the same boulder comes back. It breaks up a step before the one who rolled it. */
  const BOULDER_WAIT = 0.3, STEP_AHEAD = 34;
  /** A sweep that begins just before the hero: the camera stands behind him, so a thing that came from behind it would jump into the picture. */
  function sweepAhead(c, o) {
    const p = K.sweepShot(c, o); if (!p) return null;
    p.x = p.px = Math.max(-60, c.o.x + STEP_AHEAD); p._x0 = p.x; p.fxT = 0;
    const upd = p.update; p.update = function (pp, dt, w2) { pp.fxT += dt; upd(pp, dt, w2); };
    return p;
  }
  K.addWeapon('the_boulder', {
    fire(c) {
      const { S: Sx, o, world } = c, order = K.laneOrder(world, o); if (!order.length || order[0].n === 0) return false;
      const n = Math.max(1, num(Sx.count, 1) + c.ca), wid = num(Sx.width, num(Sx.radius, 40) * 2) * c.am, r = wid / 2, sp = num(Sx.speed, 520) * c.ps, home = num(Sx.backSpeed, 380) * c.ps;
      const kn = num(Sx.knock, 90) * c.km, back = num(Sx.backMult, 0.5), w = K.viewW(world), far = w + 10;
      for (let i = 0; i < n; i++) {
        const y = clamp(i < order.length ? order[i].y : o.y, K.roadTop(world) + r * 0.6, K.roadBottom(world) - r * 0.6);
        const p = sweepAhead(c, { kind: K.hintOf(c, 'effect', 'the_boulder'), y, speed: sp, r, damage: num(Sx.damage, 36), knock: kn, scale: wid / (K.l1Size(c.base, 'width') || 80),
          onHit: (pp, e, w2) => { if (pp.stage === 2) K.pushEnemy(w2, e, 0, (e.y >= pp.y ? 1 : -1) * kn * 0.5, c.src); } });   // on the way home it shoves them aside, never towards him
        if (!p) continue;
        p.stage = 0; p.roll = 0; p.waitT = 0; p.life = (far + 80) / sp + BOULDER_WAIT + (far + 80) / home + 1;
        const upd = p.update;
        p.update = function (pp, dt, w2) {
          upd(pp, dt, w2);
          if (pp.stage === 0) {
            pp.vx = sp; if (pp.x >= far) { pp.stage = 1; pp.vx = 0; pp._ret = true; }
          } else if (pp.stage === 1) {
            pp.vx = 0; pp.waitT += dt;
            if (pp.waitT >= BOULDER_WAIT) { pp.stage = 2; pp.dmgHome = pp.damage * back; pp.knock = 0; pp.hits = {}; pp.vx = -home; }
          } else {
            // a SPECIAL hits harder in the core for the first 1.5 s only; the way home comes after that and must hit for its share all the same, as the card says
            const A = (D().CONTROLS && D().CONTROLS.actions) || {}; pp.damage = pp.dmgHome * (pp.btn === 'special' && pp.fxT > num(A.specialWindowSec, 1.5) ? num(A.specialDmgMult, 1.6) : 1);
            pp.vx = -home; const h = pp.own || K.runnerOf(w2);
            if (pp.x <= num(h.x, 200) + STEP_AHEAD + r * 0.7) {
              pp.life = 0; if (!K.quiet(w2, pp)) { K.fxAdd(w2, 'stone_shatter', pp.x, pp.y, { r: r * 0.9, life: 0.4, h: r * 0.5 }); K.fxAdd(w2, 'dust', pp.x, pp.y, { r: r * 0.8, life: 0.4 }); if (!c.mute) K.sfx(w2, 'stone_shatter', { vol: 0.6 }); }
              return;
            }
          }
          pp.roll += pp.vx * dt / Math.max(12, r); pp.angle = 0;
        };
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, {});

  /* ============================================================ Charon */
  K.addWeapon('ferry_pole', {
    reach(c) { return num(c.S.range, 190) * c.am + 12; },
    fire(c) {
      const { S: Sx, P, w, world } = c, kn = num(Sx.knock, 30) * c.km;
      const nth = c.ev ? Math.max(2, Math.round(num(P.heavyEvery, 4))) : 0, heavy = nth > 0 && (num(w.mem.pokes, 0) + 1) % nth === 0, coins = c.ev ? num(P.killCoins, 1) : 0;
      const hit = K.coneStrike(c, { len: 190, spread: 24, damage: 21, mult: heavy ? num(P.heavyMult, 2) : 1, stab: true, color: '#8FB9C9', light: 'light_pole',
        onHit: (e, w2) => {
          if (heavy) K.fxOn(w2, fxName('coin_glint', 'hit_spark'), e, 26, { r: 20, life: 0.4 });   // the double poke shows its coin
          if (kn > 0 && !e.isBoss && K.layerOf(e) !== 'air') K.pushEnemy(w2, e, kn, 0, c.src);
          if (!(coins > 0)) return;
          const pay = (ee, w3) => { if (ee.escaped || ee.fleeing || ee.paidObol) return; ee.paidObol = true; K.dropCoins(w3, ee.x, ee.y, coins); };
          if (K.isDead(e)) pay(e, w2); else K.watchKill(w2, e, 0.12, pay);
        } });
      if (!hit) return false;
      w.mem.pokes = num(w.mem.pokes, 0) + 1;
      if (heavy) K.csfx(c, 'pole_heavy');
      return true;
    },
  }, { aim: 'melee', evo: 'golden_obol' });

  K.addWeapon('styx_swell', {
    fire(c) {
      const { S: Sx, o, world } = c; if (!K.laneOrder(world, o).some((l) => l.n > 0)) return false;
      const lanes = K.laneYs(world), m = lanes.length >> 1, mid = [lanes[m]].concat(lanes.filter((y, i) => i !== m));   // the middle one first, the other two after it
      const n = Math.max(1, num(Sx.count, 3) + c.ca), r = num(Sx.width, 70) / 2 * c.am, sp = num(Sx.speed, 600) * c.ps, top = K.roadTop(world) + r * 0.6, bot = K.roadBottom(world) - r * 0.6;
      const st = { slow: K.stSlow(num(Sx.slow, 0.2), num(Sx.slowSec, 1.5) * c.dm) };
      for (let i = 0; i < n; i++) {
        const lap = Math.floor(i / mid.length), y = clamp(mid[i % mid.length] + (lap ? (lap % 2 ? 1 : -1) * 22 : 0), top, bot);
        const go = () => sweepAhead(c, { kind: K.hintOf(c, 'effect', 'styx_swell'), y, speed: sp, r, damage: num(Sx.damage, 30), knock: num(Sx.knock, 60) * c.km, status: st, scale: r * 2 / (K.l1Size(c.base, 'width') || 70) });
        if (i === 0) go(); else K.enqueue(c, num(Sx.gap, 0.15) * i, go);
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, {});

  /* ============================================================ Persephone */
  K.addWeapon('bloom_bolts', {
    fire(c) {
      const { S: Sx, P, w } = c, h = K.handOf(c), sp = num(Sx.speed, 820) * c.ps, ap = K.aimPick(c, K.NR(), 18, sp), t = ap ? ap.t : c.tgt; if (!t && !ap) return false;
      const n = Math.max(1, num(Sx.count, 2) + c.ca), r = num(Sx.radius, 6), gap = K.aimGap(ap, K.fanGap(c, 10), n), base = ap ? ap.ang : K.aimAt(h, t, 0, sp);
      const bloom = (x, y, w2, alt, big) => K.fxAdd(w2, fxName('bloom_flower', 'sprout'), x, y, { r: 12 * c.am, life: 0.4, evolved: c.ev, h: alt, turn: K.rnd(w2), big: !!big });
      const onHit = (pp, e, w2) => {
        if (K.layerOf(e) === 'air') { const q = K.airOf(w2, e); bloom(q.x, q.lat, w2, q.alt); } else if (e.isBoss) bloom(e.x - 14, e.y + 1, w2, 42, true);   // on a boss it opens at his belt, a step before him: higher up it lay over his face, at his feet it stood hidden behind her crown
        else bloom(e.x, e.y + 1, w2, 14);
        pp.bloomed = true;
        if (!c.ev || K.quiet(w2, pp)) return;
        const m = w.mem; m.seeds = num(m.seeds, 0) + 1;   // Eternal Spring: each 10th seed that hits heals
        if (m.seeds % Math.max(1, Math.round(num(P.healEvery, 10))) === 0) K.healRunner(w2, num(P.heal, 1), 'eternal_spring');
      };
      for (let k = 0; k < n; k++) {
        const i = K.aimOrder(ap, k, n);
        const p = K.shot(c, { kind: K.hintOf(c, 'projectile', 'bloom_seed'), x: h.x, y: h.y, ang: base + K.onMark(c, t, n, gap, r) + K.fanA(i, n, gap), speed: sp, radius: r, damage: num(Sx.damage, 10),
          pierce: num(Sx.pierce, 0) + c.pa, life: num(Sx.range, 520) / sp, onHit });
        if (p && !p.air) { const x = p.onExpire; p.onExpire = function (pp, w2) { if (x) x(pp, w2); if (!pp.bloomed && !K.quiet(w2, pp)) bloom(pp.x, pp.y, w2, 0); }; }   // one that meets nobody flowers where it comes down
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, { aim: 'shot', evo: 'eternal_spring' });

  K.addWeapon('thorn_bed', {
    fire(c) {
      const { S: Sx, o, world } = c, n = Math.max(1, num(Sx.count, 1) + c.ca), R = num(Sx.area, 95) * c.am, tick = num(Sx.tick, 0.5);
      const cells = K.densestCells(world, o.x, o.y, 700, n, (e) => e.x >= o.x - 20); if (!cells.length) return false;
      for (let i = 0; i < n && i < cells.length; i++) {
        const q = cells[i], pad = Math.min(R * 0.5, 60);
        const p = K.zone(c, { kind: K.hintOf(c, 'effect', 'thorn_bed'), x: q.x, y: K.clampRoad(world, q.y, pad), r: R, dps: num(Sx.damage, 4.5) / tick, tick, life: num(Sx.duration, 3) * c.dm, slow: num(Sx.slow, 0.25), scale: R / (K.l1Size(c.base, 'area') || 95) });
        if (p) p.fxT = 0;
      }
      K.csfx(c, 'fire_' + c.kind);
      return true;
    },
  }, {});

  /* ============================================================ the ultimates */
  const cast = (a, world, sec) => { a.mem.until = K.nowT(world) + sec; a.active = true; a.timeLeft = sec; };
  const shake = (world, k, sec) => { if (typeof world.shake === 'function') world.shake(k, sec); };
  /** Across the road, where the enemy stands or flies. */
  const latOf = (world, e) => (K.layerOf(e) === 'air' ? K.airOf(world, e).lat : num(e.y, 405));

  K.addAbility('the_whole_hill', {
    use(a, world) {
      const H = UW.hill, n = Math.max(1, Math.round(K.abNum('the_whole_hill', 'count') || 9));
      a.mem.hill = { t0: K.nowT(world), n, list: [], hit: [], down: [], boss: 0 };
      cast(a, world, H.from + (n - 1) * H.every + (K.viewW(world) + H.end - H.x0) / H.speed + 0.1);   // a step longer than the last boulder rolls: the list the pictures read ends empty
      shake(world, 0.35, 0.3);
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.hill;
      if (q) {
        const H = UW.hill, id = 'the_whole_hill', t = K.nowT(world) - q.t0, w = K.viewW(world), lanes = K.laneYs(world), hs = K.abHs(world, id), r = K.abNum(id, 'radius') || 46, dmg = K.abNum(id, 'damage') * K.abilityMult(world);
        q.list.length = 0;
        for (let i = 0; i < q.n; i++) {
          const b = UW.boulder(i, t, w, lanes); if (!b) continue;
          q.list.push(b); const hit = q.hit[i] || (q.hit[i] = new Set()), step = H.speed * dt, down = Math.floor(b.u * (H.bounces + 1));
          if (down > num(q.down[i], 0)) { q.down[i] = down; if (down <= H.bounces) { K.fxAdd(world, 'dust', b.x, b.y, { r: 26, life: 0.35 }); K.sfx(world, 'hill_bounce', { pitch: 0.9 + 0.05 * (i % 4) }); shake(world, 0.12, 0.12); } }
          if (world.inHandoff === true) continue;
          for (const e of K.enemiesOf(world)) {
            if (hit.has(e) || !K.hittable(e)) continue;
            const er = K.eR(e); if (e.x < b.x - step - r * 0.6 - er || e.x > b.x + r * 0.8 + er || Math.abs(latOf(world, e) - b.y) > r * 0.85 + er * 0.6) continue;
            if (e.isBoss && q.boss >= H.bossMax) continue;
            hit.add(e); if (e.isBoss) q.boss++;
            const lat = latOf(world, e), side = Math.abs(lat - b.y) < 4 ? (i & 1 ? 1 : -1) : Math.sign(lat - b.y);
            K.hitE(hs, e, dmg, { knock: { x: 24, y: side * H.aside * K.knockM(world) } });
          }
        }
        if (t > H.from && !q.list.length) a.mem.hill = null;
      }
      K.windowLeft(a, world);
    },
    auto(a, world) { return K.autoGeneric('the_whole_hill', world); },
    noAutoWhileActive: true,
  });

  K.addAbility('last_crossing', {
    use(a, world) {
      a.mem.ferry = { t0: K.nowT(world), hit: new Set() };
      cast(a, world, UW.ferry.dry); shake(world, 0.25, 0.3);
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.ferry;
      if (q) {
        const id = 'last_crossing', t = K.nowT(world) - q.t0, bow = UW.bow(t, K.viewW(world));
        if (bow !== null && world.inHandoff !== true) {
          const hs = K.abHs(world, id), dmg = K.abNum(id, 'damage') * K.abilityMult(world);
          for (const e of K.screenAndBoss(world)) {
            if (q.hit.has(e) || num(e.x, 0) - K.eR(e) > bow) continue;
            q.hit.add(e); K.hitE(hs, e, dmg, {});
          }
          if (!q.shook && bow > K.viewW(world) * 0.3) { q.shook = true; shake(world, 0.4, 0.35); }
        }
        if (t > UW.ferry.to) a.mem.ferry = null;
      }
      K.windowLeft(a, world);
    },
    auto(a, world) { return K.autoGeneric('last_crossing', world); },
    noAutoWhileActive: true,
  });

  K.addAbility('spring_and_winter', {
    use(a, world) {
      const id = 'spring_and_winter', r = K.runnerOf(world);
      a.mem.year = { t0: K.nowT(world), done: false };
      cast(a, world, K.abNum(id, 'duration') || 3);
      K.healRunner(world, (K.abNum(id, 'healFrac') || 0.15) * num(r.maxHp, 100), id);
      return true;
    },
    update(a, dt, world) {
      const q = a.mem.year, id = 'spring_and_winter';
      if (q && !q.done && K.nowT(world) - q.t0 >= UW.winter.frost && world.inHandoff !== true) {
        q.done = true;
        const hs = K.abHs(world, id), dmg = K.abNum(id, 'damage') * K.abilityMult(world), st = { slow: K.stSlow(K.abNum(id, 'slow') || 0.5, (K.abNum(id, 'slowSec') || 3) * K.durM(world)) };
        for (const e of K.screenAndBoss(world)) K.hitE(hs, e, dmg, { status: st });
        shake(world, 0.45, 0.35);
      }
      if (!(K.windowLeft(a, world) > 0)) a.mem.year = null;
    },
    auto(a, world) { return K.autoGeneric('spring_and_winter', world); },
    noAutoWhileActive: true,
  });
})();

/* ==================================================================================================================== THE SOUNDS (D5) */
if (typeof G !== 'undefined' && G.SFX && G.SFX.KIT) (() => {
  const A = G.SFX.KIT, { def, LP, HP, BP, mhz, hitAt, stone, W } = A;

  /* ---------------------------------------------------------------- what they are built from. (b, start, loudness, ...) */
  const knock = (b, t, g) => {   // a stone that leaves the hand, with the gravel under it
    b.tone({ t, f: 90, f1: 60, d: 0.12, g: 0.9 * g, a: 0.002 }); b.tone({ t, type: 'triangle', f: 210, f1: 120, d: 0.07, g: 0.35 * g, a: 0.001 });
    b.noise({ t: t + 0.01, d: 0.11, g: 0.8 * g, a: 0.003, sh: 'lin', filt: BP(400, 1.1, 260) }); for (let i = 0; i < 3; i++) b.noise({ t: t + 0.05 + i * 0.03, d: 0.02, g: 0.35 * g, a: 0.001, filt: BP(1500 + i * 500, 2) });
  };
  const roll = (b, t, d, g, up) => {   // heavy, round, uneven: nine turns a second
    b.noise({ t, c: 'b', d, g: 1.5 * g, a: Math.min(0.12, d * 0.3), sh: 'lin', filt: up ? LP(180, 420, 0.8, d) : LP(180), am: [9, 0.6] });
    b.noise({ t, d, g: 0.34 * g, a: Math.min(0.12, d * 0.3), sh: 'lin', filt: BP(up ? 300 : 420, 1, up ? 700 : 300), am: [9, 0.75] }); b.tone({ t, type: 'triangle', f: 62, f1: up ? 92 : 52, d, g: 0.35 * g, a: 0.08, sh: 'lin', am: [9, 0.4] });
  };
  const gravel = (b, t, g) => { b.noise({ t, d: 0.15, g: 1.1 * g, a: 0.004, sh: 'lin', filt: BP(900, 1.2, 400) }); for (let i = 0; i < 6; i++) b.noise({ t: t + 0.03 + i * 0.028, d: 0.018, g: (0.5 - i * 0.05) * g, a: 0.001, filt: BP(1300 + ((i * 733) % 1400), 2.5) }); };
  const thud = (b, t, g) => { b.tone({ t, f: 78, f1: 40, d: 0.35, g, a: 0.002 }); b.tone({ t, type: 'triangle', f: 150, f1: 70, d: 0.12, g: 0.45 * g, a: 0.001 }); b.noise({ t, d: 0.16, g: 0.6 * g, a: 0.002, filt: LP(520) }); };
  const swish = (b, t, d, g, f, f1) => b.noise({ t, d, g, a: d * 0.45, sh: 'lin', filt: BP(f, 1.4, f1) });
  const wood = (b, t, g, f) => { b.tone({ t, type: 'triangle', f, f1: f * 0.82, d: 0.06, g: 0.8 * g, a: 0.001 }); b.tone({ t, f: f * 2.7, d: 0.025, g: 0.22 * g, a: 0.001 }); b.noise({ t, d: 0.02, g: 0.5 * g, a: 0.0008, filt: BP(f * 3, 1.5) }); };
  const water = (b, t, g, d) => {   // it swells, breaks and runs out
    b.noise({ t, d: d * 0.52, g: g, a: d * 0.4, sh: 'lin', filt: BP(300, 0.9, 900) }); b.noise({ t: t + d * 0.42, d: d * 0.58, g: 0.85 * g, a: 0.03, sh: 'lin', filt: BP(900, 0.9, 250) });
    b.noise({ t: t + d * 0.36, d: d * 0.4, g: 0.22 * g, a: 0.05, sh: 'lin', filt: HP(2600) }); for (let i = 0; i < 4; i++) b.tone({ t: t + d * (0.3 + i * 0.15), f: 330 + ((i * 197) % 260), f1: 620 + ((i * 263) % 300), d: 0.05, g: 0.1 * g, a: 0.006, sh: 'lin' });
  };
  const creak = (b, t, d, g) => { b.tone({ t, type: 'sawtooth', f: 110, f1: 95, d, g: 0.5 * g, a: 0.04, sh: 'lin', filt: BP(520, 3), am: [21, 0.75] }); b.tone({ t: t + d * 0.2, type: 'sawtooth', f: 233, f1: 196, d: d * 0.6, g: 0.18 * g, a: 0.05, sh: 'lin', filt: BP(900, 4), am: [17, 0.8] }); };
  const pop = (b, t, g) => { b.tone({ t, f: 520, f1: 780, d: 0.07, g: 0.55 * g, a: 0.004, sh: 'lin' }); b.tone({ t, type: 'triangle', f: 1040, f1: 1560, d: 0.045, g: 0.12 * g, a: 0.003, sh: 'lin' }); b.noise({ t, d: 0.03, g: 0.25 * g, a: 0.002, filt: BP(1800, 1.2) }); };
  const snaps = (b, t, g, n, gap) => { for (let i = 0; i < n; i++) { b.noise({ t: t + i * gap, d: 0.05, g: (1 - i * 0.14) * g, a: 0.0008, filt: BP(2400 - i * 260, 2.2) }); b.tone({ t: t + i * gap, type: 'square', f: 700 - i * 90, f1: 240, d: 0.02, g: 0.16 * g, a: 0.0008, filt: LP(2600) }); } };
  const earth = (b, t, d, g) => { b.noise({ t, c: 'b', d, g: 1.5 * g, a: 0.05, sh: 'lin', filt: LP(260), am: [13, 0.5] }); b.noise({ t: t + 0.04, d: d * 0.8, g: 0.3 * g, a: 0.05, sh: 'lin', filt: BP(700, 1, 320), am: [19, 0.7] }); };
  const ice = (b, t, g) => {   // three glass notes that sink a third, and the frost that runs over the stones
    [2093, 2637, 3136].forEach((f, i) => b.tone({ t: t + i * 0.03, type: 'triangle', f, f1: f * 0.794, gt: 0.3, d: 0.42 - i * 0.05, g: (0.2 - i * 0.03) * g, a: 0.002 }));
    for (let i = 0; i < 7; i++) b.noise({ t: t + 0.04 + i * 0.035, d: 0.014, g: (0.42 - i * 0.045) * g, a: 0.0006, filt: HP(3400 + ((i * 911) % 2600)) });
  };
  const hiss = (b, t, d, g, f) => { b.noise({ t, d, g: 0.75 * g, a: 0.04, sh: 'lin', filt: HP(f || 3000), am: [31, 0.35] }); b.noise({ t, d: d * 0.8, g: 0.25 * g, a: 0.03, sh: 'lin', filt: BP((f || 3000) * 0.6, 1.4) }); };
  const crackle = (b, t, g) => { b.noise({ t, d: 0.05, g: 0.95 * g, a: 0.0008, filt: BP(1700, 1) }); b.noise({ t: t + 0.03, d: 0.13, g: 0.5 * g, a: 0.002, filt: LP(900) }); b.tone({ t, f: 190, f1: 90, d: 0.09, g: 0.5 * g, a: 0.001 }); for (let i = 0; i < 4; i++) b.noise({ t: t + 0.06 + i * 0.035, d: 0.016, g: (0.4 - i * 0.07) * g, a: 0.0008, filt: BP(1200 + ((i * 577) % 1300), 3) }); };
  const bronze = (b, t, g) => { [[620, 0.2, 0.3], [930, 0.17, 0.2], [1735, 0.09, 0.1]].forEach(([f, d, k]) => b.tone({ t, type: 'triangle', f, d, g: k * g, a: 0.001 })); b.noise({ t, d: 0.025, g: 0.4 * g, a: 0.0008, filt: HP(3000) }); };
  const shout = (b, t, d, g, f) => { for (const q of [f, f * 1.017]) b.tone({ t, type: 'sawtooth', f: q, f1: q * 0.86, gt: d * 0.8, d, g: 0.42 * g, a: 0.05, sh: 'hold', r: d * 0.35, vib: [6, 0.025], filt: BP(700, 1.3) }); b.tone({ t, type: 'sawtooth', f, f1: f * 0.86, gt: d * 0.8, d, g: 0.1 * g, a: 0.05, sh: 'hold', r: d * 0.35, filt: BP(2300, 2) }); b.noise({ t, d, g: 0.16 * g, a: 0.05, sh: 'lin', filt: BP(1100, 1) }); };
  const coin = (b, t, g) => [[1760, 0], [2640, 0.05]].forEach(([f, dt]) => { b.tone({ t: t + dt, f, d: 0.4, g: 0.26 * g, a: 0.001, vib: [15, 0.004] }); b.tone({ t: t + dt, f: f * 2.01, d: 0.12, g: 0.06 * g, a: 0.001 }); });
  const splash = (b, t, g) => { b.tone({ t, f: 160, f1: 60, d: 0.18, g: 0.7 * g, a: 0.002 }); b.noise({ t, d: 0.4, g: 0.9 * g, a: 0.01, sh: 'lin', filt: BP(1400, 0.7, 380) }); b.noise({ t: t + 0.06, d: 0.3, g: 0.3 * g, a: 0.03, sh: 'lin', filt: HP(2800) }); for (let i = 0; i < 6; i++) b.tone({ t: t + 0.18 + i * 0.07, f: 420 + ((i * 313) % 420), f1: 900 + ((i * 211) % 400), d: 0.04, g: 0.12 * g, a: 0.003, sh: 'lin' }); };
  const horn = (b, t, d, g) => A.hornPair(b, t, d, g, 73.42, 110, 620);
  const run4 = (b, t, notes, sp, g, up) => notes.forEach((n, i) => { b.pluck({ t: t + i * sp, f: mhz(n + (up || 0)), dec: i === notes.length - 1 ? 1.3 : 0.7, g: 0.42 * g, br: 0.75 }); b.tone({ t: t + i * sp, type: 'triangle', f: mhz(n + 12 + (up || 0)), d: sp * 1.2, g: 0.09 * g, a: 0.02, sh: 'lin' }); });

  /* ---------------------------------------------------------------- the six weapons and their evolved forms */
  const FW = {
    loyal_stone: [(b) => knock(b, 0, 0.9), 0.55], the_boulder: [(b) => { thud(b, 0, 0.5); roll(b, 0.03, 0.9, 1); }, 0.6],
    ferry_pole: [(b) => { wood(b, 0, 0.9, 420); swish(b, 0.03, 0.12, 0.8, 900, 380); }, 0.5], styx_swell: [(b) => water(b, 0, 1, 0.55), 0.5],
    bloom_bolts: [(b) => { pop(b, 0, 0.8); pop(b, 0.045, 0.5); }, 0.45], thorn_bed: [(b) => { earth(b, 0, 0.22, 0.5); snaps(b, 0.06, 0.9, 3, 0.04); }, 0.5],
  };
  for (const id in FW) { const [fn, vol] = FW[id]; W[id] = fn; def('fire_' + id, fn, { vol, prio: 1, dens: 'w', bus: 'w', jitter: 0.05, gap: 0.045, weapon: id }); }
  for (const [evo, base] of [['hill_king', 'loyal_stone'], ['golden_obol', 'ferry_pole'], ['eternal_spring', 'bloom_bolts']]) { A.APO[evo] = base; A.R['fire_' + evo] = Object.assign({}, A.R['fire_' + base], { name: 'fire_' + evo, evolved: true }); }
  const small = (n, fn, vol, gap) => def(n, fn, { vol, prio: 1, dens: 'w', bus: 'w', jitter: 0.06, gap: gap || 0.08 });
  small('stone_catch', (b) => { b.tone({ f: 240, f1: 150, d: 0.05, g: 0.5, a: 0.001 }); b.noise({ d: 0.03, g: 0.4, a: 0.001, filt: LP(1400) }); }, 0.4);   // it lands in his palm
  small('pole_heavy', (b) => { b.tone({ f: 120, f1: 52, d: 0.18, g: 0.8, a: 0.002 }); coin(b, 0.02, 0.5); }, 0.5, 0.2);
  small('stone_shatter', (b) => crackle(b, 0, 0.9), 0.5, 0.1);
  small('hill_bounce', (b) => { thud(b, 0, 0.8); b.noise({ t: 0.02, d: 0.1, g: 0.35, a: 0.002, filt: BP(900, 1.2, 420) }); }, 0.5, 0.09);

  /* ---------------------------------------------------------------- the three ultimates */
  const AB = {
    sisyphus: (b) => {   // his fist on the road, then the whole hill comes down
      if (!b.rider) b.duck(0.5, 0.02, 1.2, 0.8);
      thud(b, 0, 1); crackle(b, 0.02, 0.5); roll(b, 0.12, 1.5, 1.05, true); roll(b, 1.3, 2.4, 0.8); b.tone({ t: 0.1, type: 'sawtooth', f: 46, f1: 92, d: 1.4, g: 0.3, a: 0.5, sh: 'lin', filt: LP(420) });
    },
    charon: (b) => {   // the pole, a low horn over the water, and the ferry goes by
      if (!b.rider) b.duck(0.5, 0.02, 1.0, 0.8);
      wood(b, 0, 0.9, 260); horn(b, 0.05, 1.15, 0.34); water(b, 0.1, 0.55, 0.7); b.noise({ t: 0.4, d: 1.15, g: 0.95, a: 0.55, sh: 'lin', filt: BP(420, 0.8, 1100) }); creak(b, 0.45, 0.8, 0.7); splash(b, 1.3, 0.5);
    },
    persephone: (b) => {   // spring climbs, stands still, and freezes
      if (!b.rider) b.duck(0.5, 0.02, 1.4, 0.8);
      run4(b, 0, [66, 69, 71, 78], 0.2, 1.05); for (let i = 0; i < 6; i++) pop(b, 0.12 + i * 0.12, 0.22); b.noise({ t: 1.05, d: 0.45, g: 0.32, a: 0.38, sh: 'lin', filt: HP(3200) });
      ice(b, 1.5, 1.5); b.tone({ t: 1.5, f: 120, f1: 48, d: 0.4, g: 0.7, a: 0.002 }); ice(b, 1.62, 0.6);
    },
  };
  for (const id in AB) { A.A[id] = AB[id]; def('ability_' + id, AB[id], { vol: 0.85, prio: 4, gap: 0.3 }); }
  Object.assign(A.ULT_TAG_OF, { sisyphus: 'roar', charon: 'metal', persephone: 'wind' });   // the same three as in the pack's `ult` (they also choose the light on the road while the hero winds up)

  /* ---------------------------------------------------------------- the fights: each move's own sound, at its start like all the others */
  const MV = {
    // Medusa
    viper_reach: (b) => { hiss(b, 0, 0.3, 1); b.tone({ t: 0.05, f: 340, f1: 620, d: 0.1, g: 0.2, a: 0.01, sh: 'lin' }); }, robe_coil: (b) => { hiss(b, 0, 0.25, 0.8); swish(b, 0.1, 0.34, 0.75, 420, 1300); },
    stone_look: (b) => { [988, 1480, 1976].forEach((f, i) => b.tone({ type: 'triangle', f, d: 0.36, g: 0.26 - i * 0.07, a: 0.02, sh: 'hold', r: 0.12 })); b.noise({ d: 0.3, g: 0.16, a: 0.1, sh: 'lin', filt: HP(5000) }); crackle(b, 0.3, 0.95); stone(b, 0.32, 0.3, 0.5, 500, 9); },
    two_heads: (b) => { hiss(b, 0, 0.26, 1, 3600); hiss(b, 0.24, 0.32, 1.05, 2200); b.tone({ t: 0.24, type: 'sawtooth', f: 105, f1: 74, d: 0.3, g: 0.3, a: 0.04, sh: 'lin', filt: BP(420, 1.6), am: [24, 0.7] }); }, belly_wave: (b) => { hiss(b, 0, 0.3, 0.7, 2600); earth(b, 0.08, 0.5, 0.8); thud(b, 0.5, 0.75); },
    // Achilles
    ash_lunge: (b) => { swish(b, 0, 0.14, 1, 1200, 500); wood(b, 0.13, 0.7, 300); }, swift_feet: (b) => { for (let i = 0; i < 4; i++) b.noise({ t: i * 0.055, d: 0.03, g: 0.45, a: 0.001, filt: LP(900) }); swish(b, 0.2, 0.14, 1, 1200, 500); },
    shield_rim: (b) => { swish(b, 0, 0.1, 0.5, 700, 1200); bronze(b, 0.07, 1); }, greave_sweep: (b) => { bronze(b, 0, 0.7); swish(b, 0.05, 0.26, 0.95, 520, 1500); },
    great_shout: (b) => shout(b, 0, 0.62, 1, 180),
    // Sisyphus
    stone_shove: (b) => { knock(b, 0, 1.05); stone(b, 0.04, 0.2, 0.4, 420, 14); }, grit_kick: (b) => gravel(b, 0, 1), there_and_back: (b) => { knock(b, 0, 0.6); roll(b, 0.05, 0.9, 1.05); }, barrel_run: (b) => { knock(b, 0, 0.8); roll(b, 0.06, 0.6, 0.95, true); },
    hill_drop: (b) => { swish(b, 0, 0.16, 0.45, 300, 700); thud(b, 0.14, 1.1); gravel(b, 0.18, 0.5); },
    // Charon
    pole_jab: (b) => { wood(b, 0, 1, 420); swish(b, 0.05, 0.12, 0.85, 900, 360); }, bilge_sweep: (b) => water(b, 0, 1, 0.5), the_fare: (b) => coin(b, 0, 1.1),
    heavy_oar: (b) => { swish(b, 0, 0.32, 1.1, 700, 200); wood(b, 0.3, 0.9, 170); crackle(b, 0.3, 0.7); }, ferry_ram: (b) => { creak(b, 0, 0.4, 1); water(b, 0.1, 1.05, 0.55); }, bow_wave: (b) => { water(b, 0, 0.9, 0.5); splash(b, 0.4, 0.5); },
    // Persephone
    stem_lash: (b) => { swish(b, 0, 0.09, 0.6, 900, 2600); snaps(b, 0.06, 1, 3, 0.04); }, root_ripple: (b) => { earth(b, 0, 0.42, 1.05); snaps(b, 0.22, 0.4, 3, 0.05); }, her_garden: (b) => { [0, 0.09, 0.2].forEach((t, i) => pop(b, t, 0.9 - i * 0.15)); },
    queens_decree: (b) => { swish(b, 0, 0.12, 0.5, 800, 2000); ice(b, 0.06, 1.2); }, last_frost: (b) => { b.noise({ d: 0.3, g: 0.3, a: 0.2, sh: 'lin', filt: HP(2800) }); ice(b, 0.14, 1.35); ice(b, 0.3, 0.6); },
  };
  const OWN = { medusa: 'viper_reach robe_coil stone_look two_heads belly_wave', achilles: 'ash_lunge shield_rim greave_sweep great_shout swift_feet', sisyphus: 'stone_shove grit_kick there_and_back hill_drop barrel_run',
    charon: 'pole_jab bilge_sweep the_fare heavy_oar ferry_ram bow_wave', persephone: 'stem_lash root_ripple her_garden queens_decree last_frost' };
  for (const id in MV) { A.MA[id] = MV[id]; def('atk_' + id, MV[id], { vol: 0.75, prio: 3, gap: 0.25 }); }
  for (const who in OWN) A.owner(OWN[who], who);
  // what the fight file plays in the middle of a move
  def('stone_rumble', (b) => roll(b, 0, 0.95, 1.1, true), { vol: 0.7, prio: 3, gap: 0.4 });
  def('garden_bud', (b) => { pop(b, 0, 1); b.noise({ t: 0.03, d: 0.12, g: 0.25, a: 0.03, sh: 'lin', filt: BP(700, 1.2, 1500) }); }, { vol: 0.55, prio: 3, gap: 0.1 });
  def('garden_thorn', (b) => { snaps(b, 0, 1.05, 3, 0.04); earth(b, 0, 0.16, 0.5); }, { vol: 0.7, prio: 3, gap: 0.12 });

  /* ---------------------------------------------------------------- the mounts, the two rages */
  const MOUNT = {
    amphisbaena: ['medusa', (b) => { hiss(b, 0, 0.4, 1.05, 3800); hiss(b, 0.36, 0.5, 1.1, 2100); b.tone({ t: 0.36, type: 'sawtooth', f: 98, f1: 70, d: 0.45, g: 0.35, a: 0.06, sh: 'lin', filt: BP(400, 1.6), am: [22, 0.75] }); }],
    great_stone: ['sisyphus', (b) => { thud(b, 0, 1.1); stone(b, 0.12, 0.55, 1.1, 380, 8); b.noise({ t: 0.12, d: 0.5, g: 0.35, a: 0.05, sh: 'lin', filt: BP(620, 1.4, 380), am: [8, 0.8] }); }],
    styx_ferry: ['charon', (b) => { water(b, 0, 1, 0.75); creak(b, 0.15, 0.65, 1.1); b.tone({ t: 0.55, f: 392, d: 0.5, g: 0.12, a: 0.002 }); b.tone({ t: 0.55, f: 392 * 2.76, d: 0.25, g: 0.05, a: 0.001 }); }],   // the bell of his lantern
  };
  for (const m in MOUNT) { A.MOUNT_RUNNER[m] = MOUNT[m][0]; def('mount_' + m, MOUNT[m][1], { vol: 0.85, prio: 4, gap: 0.8 }); }
  def('rage_achilles', (b) => { if (!b.rider) b.duck(0.4, 0.02, 0.6, 0.6); shout(b, 0, 0.85, 1.15, 90); b.tone({ t: 0, f: 62, f1: 45, d: 0.6, g: 0.5, a: 0.03, sh: 'lin' }); b.noise({ t: 0.6, d: 0.42, g: 0.95, a: 0.3, sh: 'lin', filt: BP(300, 0.9, 1800) }); b.noise({ t: 0.95, d: 0.6, g: 0.4, a: 0.05, sh: 'lin', filt: BP(1100, 0.8), am: [23, 0.7] }); }, { vol: 0.9, prio: 4, gap: 0.8 });
  def('rage_persephone', (b) => { if (!b.rider) b.duck(0.4, 0.02, 0.8, 0.6); run4(b, 0, [64, 71, 69, 66], 0.17, 1.1); b.noise({ t: 0.5, d: 0.45, g: 0.35, a: 0.4, sh: 'lin', filt: HP(2800) }); ice(b, 0.8, 1.6); b.tone({ t: 0.8, f: 110, f1: 44, d: 0.5, g: 0.7, a: 0.002 }); }, { vol: 0.9, prio: 4, gap: 0.8 });

  /* ---------------------------------------------------------------- the last blows (o.at = core's own moment of the blow) */
  const KV = { vol: 0.85, prio: 5, gap: 1.0 };
  const blow = (b, t, g) => { b.tone({ t, f: 120, f1: 42, d: 0.26, g: 0.9 * g, a: 0.002 }); b.noise({ t, d: 0.09, g: 0.7 * g, a: 0.001, filt: LP(2200) }); };
  def('kill_medusa', (b, o) => { const h = hitAt('medusa', 2.9, o);   // the cloth goes up, light, and he is stone
    swish(b, h - 0.5, 0.22, 0.4, 500, 1500); [988, 1480].forEach((f, i) => b.tone({ t: h - 0.24, type: 'triangle', f, d: 0.4, g: 0.24 - i * 0.06, a: 0.2, sh: 'hold', r: 0.1 })); hiss(b, h - 0.3, 0.3, 0.6); blow(b, h, 0.8); crackle(b, h, 1.2); stone(b, h + 0.04, 0.7, 1, 460, 8); crackle(b, h + 0.5, 0.5); }, KV);
  def('kill_achilles', (b, o) => { const h = hitAt('achilles', 2.9, o);   // one clean thrust and the shield on the road
    bronze(b, h - 0.7, 0.4); swish(b, h - 0.16, 0.17, 1.2, 1300, 480); blow(b, h, 1.25); wood(b, h, 0.8, 300); bronze(b, h + 0.34, 0.8); bronze(b, h + 0.5, 0.4); bronze(b, h + 0.6, 0.22); }, KV);
  def('kill_sisyphus', (b, o) => { const h = hitAt('sisyphus', 2.9, o);   // it comes from far away
    roll(b, Math.max(0, h - 1.5), 1.5, 1.05, true); blow(b, h, 1.3); thud(b, h, 0.9); gravel(b, h + 0.05, 0.8); roll(b, h + 0.15, 1.1, 0.6); }, KV);
  def('kill_charon', (b, o) => { const h = hitAt('charon', 2.9, o);   // the pole sets, a push, and the river
    wood(b, h - 0.45, 0.7, 380); creak(b, h - 0.4, 0.4, 0.8); swish(b, h - 0.12, 0.14, 0.9, 800, 320); blow(b, h, 0.95); wood(b, h, 0.8, 240); splash(b, h + 0.32, 1.25); water(b, h + 0.5, 0.45, 0.8); coin(b, h + 1.05, 0.35); }, KV);
  def('kill_persephone', (b, o) => { const h = hitAt('persephone', 2.9, o);   // a seed, a vine that winds up, a snap, and frost
    pop(b, h - 0.75, 0.8); creak(b, h - 0.65, 0.62, 0.9); earth(b, h - 0.6, 0.5, 0.5); snaps(b, h, 1.25, 4, 0.05); blow(b, h, 0.9); ice(b, h + 0.3, 0.9); [66, 69, 71].forEach((n, i) => b.pluck({ t: h + 0.6 + i * 0.14, f: mhz(n), dec: 0.8, g: 0.24 })); }, KV);

  /* ---------------------------------------------------------------- the tunes. The fight's lead line, the join card and motif_<id> all come from these */
  A.addRunner('sisyphus', [62, 64, 66, 62]);        // up, up, up, and back to the foot of the hill
  A.addRunner('charon', [57, 60, 59, 64]);          // a slow stroke, twice
  A.addRunner('persephone', [66, 69, 71, 64]);      // spring climbs, autumn falls
})();
