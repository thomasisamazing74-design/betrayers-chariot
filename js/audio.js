/* BETRAYER'S ROAD: js/audio.js
 * G.SFX: every sound effect and the procedural music, synthesised with WebAudio (DESIGN §13).
 * No audio files. Calls made before unlock() do nothing and create no AudioContext.
 *
 * Public (CONTRACT): unlock(), play(name, opts), music(trackId|null), setVolumes({master,sfx,music}),
 *                    setMuted(bool), isMuted().
 * RESTYLE §5.1 adds the hit, impact and heart sounds (table HIT below); `hurt` is redefined there, `hit` stays.
 * DUEL §2.2, §3.10 and §4.7 add the stare-down, duel and Loom sounds (table DUEL_SFX below).
 * Hit sounds in the 'h' density group are thinned in volume (DENS_REF) and in count (DENS_CAP).
 * Extras (optional): stop(name) ends a looping sound, or a one-shot that still plays; duck(level, attack, hold, release) lowers the music; setMusicState({leg, runnerId, bossId, enemies, airborne});
 *                    isUnlocked(); names(); and test hooks _renderTest / _renderScript / _names / _state.
 */
window.G = window.G || {};
(() => {
  'use strict';
  const G = window.G;

  // ------------------------------------------------------------------ helpers
  const fin = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ST = (n) => Math.pow(2, n / 12);
  const mhz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const LP = (f, f1, q, ft) => ({ type: 'lowpass', f, f1, q, ft });
  const HP = (f, f1, q, ft) => ({ type: 'highpass', f, f1, q, ft });
  const BP = (f, q, f1, ft) => ({ type: 'bandpass', f, q, f1, ft });
  const ABS = (o) => Object.assign(o, { abs: true }); // filter frequency not moved by pitch

  const MAX_VOICES = 24; // §13.1
  const BUS = { master: 0.8, music: 0.35, sfx: 0.6 }; // §13.1
  const VOL = { master: 1, sfx: 1, music: 1 }; // user settings, 0..1
  const DENS_REF = { w: 6, h: 8, p: 10 }; // plays per second above which a group is thinned (constant power)
  // RESTYLE §5.1: hit sounds are also thinned in count. At most this many 'h' voices start per 0.5 s
  // (×1.5 for prio ≥ 3 hits such as crits and boss hits), so a horde never becomes a wall of noise.
  const DENS_CAP = { h: 12 };
  let MUTED = false;
  let live = null; // the live engine, created by unlock()
  let wanted = { id: null, opts: null }; // music asked for before unlock
  let timer = null;

  // Drive curve for the dragon's roar, built once at load (§13.5).
  const DRIVE = (() => {
    const n = 1024;
    const c = new Float32Array(n);
    const k = Math.tanh(2.6);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(2.6 * x) / k;
    }
    return c;
  })();
  // Safety curve on the very end of the chain: linear to 0.7, soft knee above, never past 0.93.
  const SAFE = (() => {
    const n = 2049;
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      const ax = Math.abs(x);
      const y = ax <= 0.7 ? ax : 0.7 + 0.29 * Math.tanh((ax - 0.7) / 0.29);
      c[i] = x < 0 ? -y : y;
    }
    return c;
  })();

  // ------------------------------------------------------------------ data tables
  const RUNNERS = ['alkaios', 'deianira', 'atalanta', 'medea', 'circe', 'penthesilea', 'ariadne', 'pandora', 'orpheus'];
  const MOUNT_RUNNER = {
    nessus: 'deianira', calydonian_boar: 'atalanta', colchian_drakon: 'medea', aiaian_lion: 'circe',
    amazon_warhorse: 'penthesilea', minotaur: 'ariadne', pithos_of_ills: 'pandora', cerberus: 'orpheus',
  };
  const ATTACK_RUNNER = {};
  [
    ['deianira', 'dart_fan robe_toss nessus_trample black_blood dead_pack'],
    ['atalanta', 'arrow_stream boar_rush thrall_dash rotten_apples tusk_spear'],
    ['medea', 'fire_sweep tail_swipe sown_teeth take_off strafing_run wing_gust crash_landing twin_sweep hecate_orbs'],
    ['circe', 'wand_bolts lion_pounce kykeon_spill swine_hex loom_snare'],
    ['penthesilea', 'whirling_labrys pelta_throw warhorse_charge spectral_riders queens_cry'],
    ['ariadne', 'horn_charge thread_snare star_shards labyrinth_walls double_charge'],
    ['pandora', 'jar_wisps woe_swarm scuttle_stomp lift_the_lid plague_rain frost_breath chaos_spirits'],
    ['orpheus', 'note_ring triple_bite skipping_note dirge_cone gate_howl'],
  ].forEach(([r, list]) => list.split(' ').forEach((a) => { ATTACK_RUNNER[a] = r; }));

  // Apotheosis id -> base weapon id (§4); also read from G.DATA when present.
  const APO = {
    twelve_labours: 'nemean_club', shirt_of_fire: 'robe_of_nessus', bow_of_the_moon: 'calydonian_bow',
    army_of_colchis: 'dragon_teeth', aeaean_sorcery: 'swine_wand', queens_cyclone: 'labrys_whirl',
    labyrinth_unwound: 'red_thread', all_the_gifts: 'jar_of_ills', lyre_of_the_gods: 'lyre_pulse',
  };

  // Runner motifs (§13.6), MIDI with D4 = 62; D' = 74.
  const MOTIF = {
    alkaios: [62, 69, 74, 72], deianira: [66, 67, 63, 62], atalanta: [74, 72, 69, 67], medea: [69, 70, 69, 66],
    circe: [67, 70, 69, 63], penthesilea: [62, 62, 69, 67], ariadne: [69, 67, 66, 63], pandora: [63, 66, 67, 70],
    orpheus: [62, 66, 69, 74],
  };
  const MOTIF_SP = { atalanta: 0.13, orpheus: 0.15 }; // seconds per note on the hand-off card (others 0.24)
  const PENTA = [74, 76, 78, 81, 83]; // D major pentatonic, D5..B5

  // ------------------------------------------------------------------ engine
  function makeNoise(ctx, kind) {
    const sr = ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * 2));
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    if (kind === 'w') {
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } else if (kind === 'b') {
      let last = 0;
      let peak = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last;
        const a = Math.abs(last);
        if (a > peak) peak = a;
      }
      const k = peak > 0 ? 0.9 / peak : 1;
      for (let i = 0; i < len; i++) d[i] *= k;
    } else {
      // crackle: sparse decaying spikes (noise with random gain spikes)
      let i = 0;
      while (i < len) {
        i += 40 + Math.floor(Math.random() * Math.random() * sr * 0.05);
        const amp = 0.25 + Math.random() * 0.75;
        const tau = 20 + Math.random() * 160;
        const n = Math.min(len - i, Math.floor(tau * 5));
        for (let k = 0; k < n; k++) d[i + k] += amp * Math.exp(-k / tau) * (Math.random() * 2 - 1);
      }
      for (let k = 0; k < len; k++) d[k] = clamp(d[k], -1, 1);
    }
    return buf;
  }

  function makeEngine(ctx, isLive) {
    const E = {
      ctx, live: isLive, sr: ctx.sampleRate, clock: 0,
      voices: [], loops: {}, dying: [], last: {}, dens: { w: [], h: [], p: [] }, densOn: { h: [] }, coin: { t: -9, step: 0 },
      ks: new Map(), tracks: [], cur: null, duckUntil: -1, duckLevel: 1,
      ms: { leg: 1, runner: null, boss: null, enemies: undefined, airborne: false, exp: {}, lastBoss: null, lastBossAt: -1e9, betrayAt: -1e9, betrayer: null },
      stats: { played: 0, merged: 0, dropped: 0, stolen: 0, thinned: 0, maxVoices: 0 },
      log: isLive ? null : [], // offline renders record what played, for tests
    };
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    E.safe = ctx.createWaveShaper();
    E.safe.curve = SAFE;
    E.safe.connect(ctx.destination);
    E.comp = ctx.createDynamicsCompressor();
    E.comp.threshold.value = -18;
    E.comp.ratio.value = 4;
    E.comp.knee.value = 10;
    E.comp.attack.value = 0.004;
    E.comp.release.value = 0.2;
    E.comp.connect(E.safe);
    E.master = g(BUS.master * VOL.master * (MUTED ? 0 : 1), E.comp);
    E.sfx = g(BUS.sfx * VOL.sfx, E.master);
    E.wlp = ctx.createBiquadFilter(); // weapon bus: soften the top end of rapid fire
    E.wlp.type = 'lowpass';
    E.wlp.frequency.value = 7000;
    E.wlp.Q.value = 0.5;
    E.wlp.connect(E.sfx);
    E.wbus = g(1.5, E.wlp);
    E.duckG = g(1, E.master);
    E.mus = g(BUS.music * VOL.music, E.duckG);
    E.buf = { w: makeNoise(ctx, 'w'), b: makeNoise(ctx, 'b'), c: makeNoise(ctx, 'c') };
    return E;
  }

  // Karplus-Strong pluck, rendered once per (note, decay, brightness) into a buffer.
  function ksGet(E, m, dec, br) {
    const dk = dec <= 0.35 ? 0.3 : dec <= 0.9 ? 0.8 : dec <= 1.7 ? 1.5 : 2.5;
    const bk = br >= 0.75 ? 0.9 : br >= 0.45 ? 0.6 : 0.3;
    const key = m + ':' + dk + ':' + bk;
    let ks = E.ks.get(key);
    if (ks) return ks;
    const sr = E.sr;
    const f = mhz(m);
    const N = Math.max(2, Math.round(sr / f));
    const fAct = sr / N;
    const len = Math.max(N * 2, Math.ceil(sr * dk));
    const out = new Float32Array(len);
    const ring = new Float32Array(N);
    let prev = 0;
    let mean = 0;
    for (let i = 0; i < N; i++) {
      prev += bk * ((Math.random() * 2 - 1) - prev);
      ring[i] = prev;
      mean += prev;
    }
    mean /= N;
    for (let i = 0; i < N; i++) ring[i] -= mean;
    const gPer = Math.pow(10, -3 / (dk * fAct));
    const c = Math.cos((Math.PI * fAct) / sr);
    const s = Math.min(0.99995, gPer / Math.max(0.5, c));
    let idx = 0;
    let peak = 1e-6;
    for (let i = 0; i < len; i++) {
      const a = ring[idx];
      const nIdx = idx + 1 === N ? 0 : idx + 1;
      out[i] = a;
      ring[idx] = s * 0.5 * (a + ring[nIdx]);
      idx = nIdx;
      if (i < N * 3) { const aa = Math.abs(a); if (aa > peak) peak = aa; }
    }
    const k = 0.9 / peak;
    const fade = Math.min(len, Math.max(64, Math.floor(len * 0.12)));
    for (let i = 0; i < len; i++) {
      let v = out[i] * k;
      const r = len - i;
      if (r < fade) v *= r / fade;
      out[i] = v;
    }
    const buf = E.ctx.createBuffer(1, len, sr);
    buf.getChannelData(0).set(out);
    ks = { buf, f: fAct };
    if (E.ks.size > 96) {
      let n = 0;
      for (const kk of E.ks.keys()) { E.ks.delete(kk); if (++n >= 24) break; }
    }
    E.ks.set(key, ks);
    return ks;
  }

  // ------------------------------------------------------------------ voice builder
  // b.t0 is the voice start; every o.t is relative to it. Frequencies scale by b.pitch unless abs.
  function mkB(E, voice, dest, t0, pitch) {
    const ctx = E.ctx;
    const b = { E, ctx, t0, pitch, dest, end: t0, rider: false };
    const reg = (src, stopT) => {
      if (voice) voice.srcs.push(src);
      if (stopT !== Infinity && stopT > b.end) b.end = stopT;
    };
    b.reg = reg;
    b.hz = (f, abs) => clamp((abs ? 1 : pitch) * fin(f, 440), 10, E.sr * 0.45);
    b.env = (t, d, g, a, sh, r) => {
      const e = ctx.createGain();
      const p = e.gain;
      a = Math.min(fin(a, 0.003), d * 0.6);
      p.setValueAtTime(0, t);
      if (sh === 'swell') {
        const dd = Math.max(0.03, d);
        p.linearRampToValueAtTime(g, t + dd - 0.012);
        p.linearRampToValueAtTime(0, t + dd);
      } else if (sh === 'hold') {
        const rr = clamp(fin(r, 0.05), 0.005, Math.max(0.005, d - a));
        p.linearRampToValueAtTime(g, t + a);
        p.setValueAtTime(g, t + Math.max(a, d - rr));
        p.linearRampToValueAtTime(0, t + d);
      } else if (sh === 'lin') {
        p.linearRampToValueAtTime(g, t + a);
        p.linearRampToValueAtTime(0, t + d);
      } else {
        p.linearRampToValueAtTime(g, t + a);
        p.exponentialRampToValueAtTime(g * 0.001, t + d);
        p.linearRampToValueAtTime(0, t + d + 0.008);
      }
      return e;
    };
    b.filt = (node, list, t, d) => {
      if (!list) return node;
      const arr = Array.isArray(list) ? list : [list];
      for (let i = 0; i < arr.length; i++) {
        const fd = arr[i];
        const q = ctx.createBiquadFilter();
        q.type = fd.type;
        q.frequency.setValueAtTime(b.hz(fd.f, fd.abs), t);
        if (fd.f1) q.frequency.exponentialRampToValueAtTime(b.hz(fd.f1, fd.abs), t + Math.max(0.005, fin(fd.ft, d)));
        if (fd.q !== undefined && fd.q !== null) q.Q.setValueAtTime(fd.q, t);
        node.connect(q);
        node = q;
      }
      return node;
    };
    // LFO onto an AudioParam. d = null: runs until the voice is stopped.
    b.lfo = (param, rate, depth, t, d, type) => {
      const o = ctx.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(0.01, rate), t);
      const lg = ctx.createGain();
      lg.gain.value = depth;
      o.connect(lg);
      lg.connect(param);
      o.start(t);
      if (d === null || d === undefined) reg(o, Infinity);
      else { const st = t + d + 0.03; o.stop(st); reg(o, st); }
      return o;
    };
    // Amplitude modulation: level swings between 1-amt and 1.
    b.am = (node, rate, amt, t, d, type) => {
      const g = ctx.createGain();
      amt = clamp(fin(amt, 0.5), 0, 1);
      g.gain.value = 1 - amt / 2;
      b.lfo(g.gain, rate, amt / 2, t, d, type);
      node.connect(g);
      return g;
    };
    b.tone = (o) => {
      const t = t0 + fin(o.t, 0);
      const d = Math.max(0.004, fin(o.d, 0.1));
      const g = fin(o.g, 0.3);
      if (!(g > 0)) return null;
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      const f0 = b.hz(o.f, o.abs);
      osc.frequency.setValueAtTime(f0, t);
      if (o.f1) {
        const f1 = b.hz(o.f1, o.abs);
        const gt = t + Math.max(0.004, fin(o.gt, d));
        if (o.lin) osc.frequency.linearRampToValueAtTime(f1, gt);
        else osc.frequency.exponentialRampToValueAtTime(f1, gt);
      }
      if (o.det) osc.detune.setValueAtTime(o.det, t);
      if (o.vib) b.lfo(osc.frequency, o.vib[0], f0 * o.vib[1], t, d);
      let node = b.filt(osc, o.filt, t, d);
      if (o.am) node = b.am(node, o.am[0], o.am[1], t, d, o.am[2]);
      const e = b.env(t, d, g, o.a, o.sh, o.r);
      node.connect(e);
      e.connect(o.out || b.dest);
      osc.start(t);
      const st = t + d + 0.03;
      osc.stop(st);
      reg(osc, st);
      return e;
    };
    b.noise = (o) => {
      const t = t0 + fin(o.t, 0);
      const d = Math.max(0.004, fin(o.d, 0.1));
      const g = fin(o.g, 0.3);
      if (!(g > 0)) return null;
      const src = ctx.createBufferSource();
      src.buffer = E.buf[o.c || 'w'];
      src.loop = true;
      if (o.rate) src.playbackRate.setValueAtTime(o.rate, t);
      let node = b.filt(src, o.filt, t, d);
      if (o.am) node = b.am(node, o.am[0], o.am[1], t, d, o.am[2]);
      const e = b.env(t, d, g, o.a, o.sh, o.r);
      node.connect(e);
      e.connect(o.out || b.dest);
      src.start(t, Math.random() * Math.max(0, 1.9 - d));
      const st = t + d + 0.03;
      src.stop(st);
      reg(src, st);
      return e;
    };
    b.pluck = (o) => {
      const t = t0 + fin(o.t, 0);
      const g = fin(o.g, 0.4);
      if (!(g > 0)) return null;
      const f = b.hz(o.f, o.abs);
      const m = clamp(Math.round(69 + 12 * Math.log2(f / 440)), 24, 108);
      const ks = ksGet(E, m, fin(o.dec, 0.8), fin(o.br, 0.7));
      const rate = clamp(f / ks.f, 0.25, 4);
      const src = ctx.createBufferSource();
      src.buffer = ks.buf;
      src.playbackRate.setValueAtTime(rate, t);
      const e = ctx.createGain();
      e.gain.setValueAtTime(g, t);
      let st = t + ks.buf.duration / rate;
      if (o.cut) {
        e.gain.setValueAtTime(g, t + o.cut);
        e.gain.linearRampToValueAtTime(0, t + o.cut + 0.008);
        st = Math.min(st, t + o.cut + 0.02);
      }
      src.connect(e);
      const node = b.filt(e, o.filt, t, 0.5);
      node.connect(o.out || b.dest);
      src.start(t);
      if (o.cut) src.stop(st);
      reg(src, st);
      return e;
    };
    // Endless sources for loops: stopped by the loop's fade.
    b.ln = (o) => {
      const src = ctx.createBufferSource();
      src.buffer = E.buf[o.c || 'w'];
      src.loop = true;
      let node = b.filt(src, o.filt, t0, 1);
      if (o.am) node = b.am(node, o.am[0], o.am[1], t0, null, o.am[2]);
      const g = ctx.createGain();
      g.gain.value = fin(o.g, 0.5);
      node.connect(g);
      g.connect(o.out || b.dest);
      src.start(t0, Math.random());
      reg(src, Infinity);
      return g;
    };
    b.lt = (o) => {
      const osc = ctx.createOscillator();
      osc.type = o.type || 'sine';
      const f0 = b.hz(o.f, o.abs);
      osc.frequency.setValueAtTime(f0, t0);
      if (o.vib) b.lfo(osc.frequency, o.vib[0], f0 * o.vib[1], t0, null);
      const node = b.filt(osc, o.filt, t0, 1);
      const g = ctx.createGain();
      g.gain.value = fin(o.g, 0.3);
      node.connect(g);
      g.connect(o.out || b.dest);
      osc.start(t0);
      reg(osc, Infinity);
      return g;
    };
    b.panner = (from, to, tRel, d) => {
      if (!ctx.createStereoPanner) return b.dest;
      const p = ctx.createStereoPanner();
      const t = t0 + tRel;
      p.pan.setValueAtTime(clamp(from, -1, 1), t0);
      p.pan.setValueAtTime(clamp(from, -1, 1), t);
      p.pan.linearRampToValueAtTime(clamp(to, -1, 1), t + d);
      p.connect(b.dest);
      return p;
    };
    // A builder on the same voice at another pitch (Apotheosis octave layer, Borrowed Gift).
    b.child = (mul, dest2) => {
      const c = mkB(E, voice, dest2 || b.dest, t0, pitch * mul);
      c.rider = b.rider;
      c.done = () => { if (c.end > b.end) b.end = c.end; };
      return c;
    };
    b.sub = (name, dt, opts) => {
      const n = E.voices.length, r = playAt(E, name, opts || {}, t0 + fin(dt, 0)), v = E.voices[E.voices.length - 1];
      if (r && E.voices.length > n && v && v.name === name) v.of = voice.of || voice.name;   // BOSSES2 PA: stop(name) takes its sub-sounds with it
      return r;
    };
    b.duck = (level, a, h, r) => duck(E, t0, level, a, h, r);
    return b;
  }

  // ------------------------------------------------------------------ shared sound pieces
  const hoof = (b, t, g, lp) => {
    b.noise({ t, d: 0.05, g, a: 0.002, filt: LP(lp || 500) });
    b.tone({ t, f: 85, f1: 55, d: 0.05, g: g * 0.35, a: 0.002 });
  };
  const hoofRoll = (b, t, n, g, lp) => {
    const gal = [0, 0.08, 0.2, 0.28, 0.4, 0.48, 0.6, 0.68, 0.8, 0.88, 1.0, 1.08];
    for (let i = 0; i < n; i++) hoof(b, t + gal[i % gal.length] + Math.floor(i / gal.length) * 1.2, g * (i % 2 ? 0.75 : 1), lp);
  };
  const oink = (b, t, g, s) => {
    s = s || 1;
    b.tone({ t, type: 'square', f: 700 * s, f1: 400 * s, d: 0.07, g, a: 0.003, filt: BP(900 * s, 2) });
  };
  const bell = (b, t, f) => {
    f = f || 1047;
    [[1, 0.3, 0.9], [2.0, 0.1, 0.6], [2.76, 0.08, 0.5], [5.4, 0.03, 0.3]].forEach(([r, g, d]) => b.tone({ t, f: f * r, d, g, a: 0.002 }));
  };
  const snarl = (b, t, d, g, lp, rate) => b.noise({ t, d, g, a: 0.03, sh: 'lin', filt: LP(lp), am: [rate, 0.85] });
  const groan = (b, t, f, g) => b.tone({ t, type: 'sawtooth', f, d: 0.5, g, a: 0.08, sh: 'lin', vib: [3, 0.04], filt: BP(300, 2) });
  const stone = (b, t, d, g, lp, rate) => b.noise({ t, c: 'b', d, g, a: 0.04, sh: 'lin', filt: LP(lp), am: [rate, 0.5] });
  const snort = (b, t, g) => b.noise({ t, d: 0.22, g, a: 0.02, sh: 'lin', filt: BP(900, 1.2, 400) });
  const hornPair = (b, t, d, g, f1, f2, lp) => {
    b.tone({ t, type: 'sawtooth', f: f1, d, g, a: 0.05, sh: 'hold', r: Math.min(0.15, d * 0.3), filt: LP(lp || 1000) });
    b.tone({ t, type: 'sawtooth', f: f2, d, g: g * 0.8, a: 0.05, sh: 'hold', r: Math.min(0.15, d * 0.3), filt: LP(lp || 1000), det: 4 });
  };
  const curMode = (E) => (E.cur && (E.cur.id === 'title' || E.cur.id === 'results') ? 'dorian' : 'phryg');

  // ------------------------------------------------------------------ weapon sounds (§13.3)
  const W = {
    // Alkaios
    nemean_club: (b) => b.noise({ d: 0.12, g: 1.0, a: 0.03, sh: 'lin', filt: BP(800, 1.2, 300) }),
    hoplite_javelin: (b) => {
      b.tone({ type: 'sawtooth', f: 220, f1: 110, d: 0.08, g: 0.3, a: 0.002, filt: LP(1600) });
      b.noise({ d: 0.012, g: 0.35, a: 0.001, filt: HP(3000) });
    },
    olympic_discus: (b, o) => b.tone({ type: 'triangle', f: 900 * ST(clamp(Math.round(fin(o.bounce, 0)), 0, 12)), d: 0.06, g: 0.32, a: 0.001 }),
    hoplon_bash: (b) => {
      b.tone({ type: 'square', f: 520, d: 0.1, g: 0.08, a: 0.001, filt: LP(3000) });
      b.tone({ type: 'square', f: 530, d: 0.1, g: 0.08, a: 0.001, filt: LP(3000) });
      b.tone({ f: 90, f1: 60, d: 0.14, g: 0.6, a: 0.002 });
    },
    // Deianira
    robe_of_nessus: (b) => { // a thrown bottle: a short rising arm-swing whoosh with a faint glass ring
      b.noise({ d: 0.22, g: 0.75, a: 0.05, sh: 'lin', filt: BP(900, 0.9) });
      b.noise({ t: 0.05, d: 0.14, g: 0.4, a: 0.03, sh: 'lin', filt: HP(2200) });
      b.tone({ t: 0.02, f: 2600, f1: 3100, d: 0.07, g: 0.07, a: 0.004 });
    },
    hydra_darts: (b) => {
      b.noise({ d: 0.04, g: 0.32, a: 0.001, filt: HP(3000) });
      b.tone({ f: 1800, d: 0.02, g: 0.1, a: 0.001 });
    },
    centaur_blood: (b) => { // a thrown vial: a lighter, higher whoosh and a clink
      b.noise({ d: 0.18, g: 0.6, a: 0.04, sh: 'lin', filt: BP(1300, 0.9) });
      b.tone({ f: 3000, d: 0.05, g: 0.09, a: 0.001 });
      b.tone({ t: 0.03, f: 3900, d: 0.05, g: 0.06, a: 0.001 });
    },
    // Atalanta
    calydonian_bow: (b) => {
      b.pluck({ f: 330, dec: 0.3, g: 0.5, br: 0.9, cut: 0.15 });
      b.noise({ d: 0.04, g: 0.16, a: 0.002, filt: BP(2500, 0.7) });
    },
    boar_tusk_spear: (b) => {
      b.noise({ d: 0.16, g: 1.1, a: 0.03, sh: 'lin', filt: BP(400, 1.4, 150) });
      b.tone({ f: 130, f1: 70, d: 0.1, g: 0.16, a: 0.003 });
    },
    golden_apples: (b, o) => {
      if (o.burst) { bell(b, 0); return; }
      b.noise({ d: 0.3, g: 1.0, a: 0.03, sh: 'lin', filt: LP(300), am: [11, 0.6] });
    },
    hunters_mark: (b) => b.tone({ f: 500, f1: 1500, d: 0.12, g: 0.22, a: 0.01, sh: 'lin' }),
    // Medea
    dragon_teeth: (b) => {
      b.tone({ f: 90, f1: 60, d: 0.1, g: 0.6, a: 0.002 });
      b.tone({ t: 0.01, type: 'square', f: 1500, d: 0.02, g: 0.07, a: 0.001 });
    },
    hecates_bolt: (b) => b.tone({ f: 600, d: 0.15, g: 0.26, a: 0.015, sh: 'lin', vib: [10, 0.04] }),
    cauldron_splash: (b) => {
      for (let i = 0; i < 4; i++) b.tone({ t: i * 0.045, f: rnd(300, 450) + i * 60, f1: rnd(700, 900), d: 0.035, g: 0.14, a: 0.002 });
      b.noise({ t: 0.12, d: 0.25, g: 0.75, a: 0.01, filt: LP(1000) });
    },
    fleece_ward: (b) => {
      b.tone({ f: 1320, d: 0.25, g: 0.16, a: 0.003 });
      b.tone({ f: 2640, d: 0.12, g: 0.035, a: 0.003 });
    },
    // Circe
    swine_wand: (b, o) => {
      b.tone({ f: 600, f1: 1400, d: 0.12, g: 0.24, a: 0.01, sh: 'lin', vib: [8, 0.03] });
      if (o.pig) b.sub('pig_pop', 0.05);
    },
    kykeon_goblet: (b) => [523, 659, 784].forEach((f, i) => b.tone({ t: i * 0.04, type: 'triangle', f, d: 0.06, g: 0.2, a: 0.002 })),
    loom_threads: (b) => {
      b.pluck({ f: 220, dec: 0.8, g: 0.42 });
      b.pluck({ t: 0.07, f: 220, dec: 0.8, g: 0.36 });
    },
    moly_bloom: (b) => {
      b.tone({ f: 880, d: 0.3, g: 0.15, a: 0.004 });
      b.tone({ f: 1320, d: 0.26, g: 0.08, a: 0.004 });
    },
    // Penthesilea
    pelta_rush: (b) => {
      b.tone({ type: 'square', f: 1200, d: 0.09, g: 0.06, a: 0.001, filt: LP(5000) });
      b.tone({ type: 'square', f: 1270, d: 0.09, g: 0.06, a: 0.001, filt: LP(5000) });
      b.noise({ d: 0.02, g: 0.22, a: 0.001, filt: HP(3000) });
    },
    amazon_riders: (b) => {
      for (let i = 0; i < 4; i++) hoof(b, i * 0.1, 0.5, 600);
      b.tone({ type: 'sawtooth', f: 110, d: 0.45, g: 0.15, a: 0.04, sh: 'hold', r: 0.12, filt: LP(900) });
    },
    war_cry: (b) => b.tone({ type: 'sawtooth', f: 180, d: 0.4, g: 0.6, a: 0.04, sh: 'lin', vib: [6, 0.03], filt: BP(700, 2) }),
    // Ariadne
    red_thread: (b) => b.tone({ f: 400, f1: 1200, d: 0.09, g: 0.24, a: 0.005, sh: 'lin' }),
    corona_burst: (b) => {
      for (let i = 0; i < 8; i++) b.tone({ t: Math.random() * 0.12, type: 'triangle', f: rnd(2000, 3000), d: 0.05, g: 0.06, a: 0.001 });
    },
    ghost_bull: (b) => {
      b.tone({ type: 'sawtooth', f: 55, d: 0.5, g: 0.45, a: 0.3, sh: 'lin', filt: LP(500) });
      b.noise({ d: 0.5, g: 0.3, a: 0.3, sh: 'lin', filt: LP(800) });
    },
    dionysus_vine: (b) => {
      b.noise({ c: 'b', d: 0.25, g: 1.0, a: 0.02, sh: 'lin', filt: LP(1200), am: [15, 0.7] });
      b.tone({ t: 0.23, f: 500, f1: 150, d: 0.05, g: 0.28, a: 0.002 });
    },
    // Pandora
    jar_of_ills: (b) => {
      for (let i = 0; i < 3; i++) b.tone({ t: i * 0.06, f: mhz(pick(PENTA)), d: 0.06, g: 0.16, a: 0.004 });
    },
    swarm_of_woes: (b) => b.noise({ d: 0.4, g: 0.7, a: 0.08, sh: 'lin', filt: BP(2500, 0.8), am: [30, 0.9] }),
    hopes_light: (b) => b.tone({ f: 523, d: 0.4, g: 0.22, a: 0.05, sh: 'lin', am: [5, 0.5] }),
    // Orpheus
    lyre_pulse: (b) => {
      const chords = curMode(b.E) === 'dorian'
        ? [[62, 65, 69], [60, 64, 67], [57, 60, 64]]
        : [[62, 66, 69], [63, 67, 70], [60, 63, 67]];
      pick(chords).forEach((m, i) => b.pluck({ t: i * 0.018, f: mhz(m), dec: 0.8, g: 0.28 }));
    },
    skipping_song: (b, o) => b.tone({ type: 'triangle', f: 880 * ST(2 * clamp(Math.round(fin(o.bounce, 0)), 0, 10)), d: 0.07, g: 0.24, a: 0.002 }),
    echo_choir: (b) => b.tone({ f: 1047, d: 0.06, g: 0.15, a: 0.004 }),
  };
  // Looping weapon sounds (kept alive while play() keeps being called, §13.3).
  const WL = {
    pyre_of_oeta: (b) => {
      b.ln({ c: 'c', g: 1.0, filt: [HP(700), LP(5000)] });
      b.ln({ c: 'b', g: 0.3, filt: LP(300) });
    },
    labrys_whirl: (b) => b.ln({ c: 'w', g: 0.9, filt: BP(900, 1.6), am: [1.75, 0.85] }),
    lament: (b) => {
      b.lt({ f: 220, g: 0.5, vib: [4, 0.012] });
      b.lt({ f: 330, g: 0.34, vib: [4, 0.012] });
    },
  };
  // One-shot stand-ins for the loops, used by boss cues and Borrowed Gift.
  const W1 = {
    pyre_of_oeta: (b) => b.noise({ c: 'c', d: 0.6, g: 1.0, a: 0.05, sh: 'lin', filt: [HP(700), LP(5000)] }),
    labrys_whirl: (b) => b.noise({ d: 0.8, g: 1.0, a: 0.1, sh: 'lin', filt: BP(900, 1.6), am: [3.5, 0.85] }),
    lament: (b) => {
      b.tone({ f: 220, d: 1.4, g: 0.3, a: 0.2, sh: 'hold', r: 0.4, vib: [4, 0.012] });
      b.tone({ f: 330, d: 1.4, g: 0.2, a: 0.2, sh: 'hold', r: 0.4, vib: [4, 0.012] });
    },
  };
  const weaponFn = (id) => W1[id] || W[id] || null;

  // Borrowed Gift: the borrowed weapon's sound +5 semitones (opts.weapon), else a gift sparkle.
  const borrowedGift = (b, o) => {
    let id = o.weapon || o.source || o.borrowed || o.id;
    if (id && APO[id]) id = APO[id];
    const fn = id && id !== 'borrowed_gift' ? weaponFn(id) : null;
    if (fn) {
      const c = b.child(ST(5));
      fn(c, o);
      c.done();
      return;
    }
    b.noise({ d: 0.25, g: 0.3, sh: 'swell', filt: BP(3000, 0.8) });
    MOTIF.pandora.forEach((m, i) => b.tone({ t: 0.2 + i * 0.035, type: 'triangle', f: mhz(m + 12), d: 0.12, g: 0.13, a: 0.002 }));
  };

  // ------------------------------------------------------------------ abilities (§13.4)
  const A = {
    alkaios: (b) => {
      b.tone({ f: 70, d: 0.6, g: 0.6, a: 0.02, sh: 'lin' });
      b.tone({ type: 'sawtooth', f: 140, d: 0.6, g: 0.45, a: 0.02, sh: 'lin', filt: LP(900), am: [30, 0.8] });
    },
    deianira: (b) => {
      b.tone({ type: 'sawtooth', f: 200, f1: 600, d: 0.6, g: 0.3, a: 0.03, sh: 'lin', filt: LP(2000), vib: [7, 0.05] });
      b.noise({ d: 0.6, g: 0.22, a: 0.15, sh: 'lin', filt: HP(4000) });
    },
    atalanta: (b) => b.noise({ d: 0.18, g: 1.0, a: 0.02, sh: 'lin', filt: BP(400, 1.5, 3000) }),
    medea: (b) => {
      b.noise({ d: 0.3, g: 0.35, a: 0.04, sh: 'lin', filt: HP(3000) });
      b.noise({ t: 0.2, d: 0.3, g: 0.35, a: 0.04, sh: 'lin', filt: HP(3000) });
      b.noise({ t: 0.42, d: 0.45, g: 0.9, a: 0.06, filt: LP(200, 2000, 0.8, 0.2) });
      b.tone({ t: 0.42, f: 85, f1: 50, d: 0.45, g: 0.5, a: 0.03 });
    },
    circe: (b) => {
      [392, 466.16, 587.33].forEach((f, i) => b.tone({ type: 'triangle', f, det: (i - 1) * 9, d: 0.75, g: 0.13, a: 0.05, sh: 'lin' }));
      for (let i = 0; i < 5; i++) oink(b, 0.12 + i * 0.1 + rnd(0, 0.04), 0.09, 1.35);
    },
    penthesilea: (b) => {
      hoofRoll(b, 0, 8, 0.5, 500);
      hornPair(b, 0.2, 0.5, 0.2, 110, 165, 1100);
    },
    ariadne: (b) => {
      stone(b, 0, 0.6, 1.1, 400, 9);
      [69, 67, 66, 63].forEach((m, i) => b.pluck({ t: 0.2 + i * 0.1, f: mhz(m), dec: 0.8, g: 0.33 }));
    },
    pandora: (b) => {
      b.noise({ d: 0.4, g: 0.5, sh: 'swell', filt: BP(2000, 0.7) });
      [74, 78, 81].forEach((m, i) => {
        b.tone({ t: 0.4, type: 'triangle', f: mhz(m), d: 0.7, g: 0.1, a: 0.005 });
        b.pluck({ t: 0.4 + i * 0.012, f: mhz(m), dec: 0.8, g: 0.24 });
      });
    },
    orpheus: (b) => {
      [74, 69, 66, 62, 57].forEach((m, i) => b.pluck({ t: i * 0.08, f: mhz(m), dec: 1.5, g: 0.36 }));
      if (!b.rider) b.duck(0.3, 0.2, 2.6, 0.4); // music to 30% for 3 s
    },
  };

  // ------------------------------------------------------------------ enemy cues (§13.5)
  const EN = {
    spartos: (b) => [0, 0.05, 0.11].forEach((t) => b.noise({ t: t + rnd(0, 0.015), d: 0.02, g: 0.9, a: 0.001, filt: BP(2500, 3) })),
    harpy: (b) => b.tone({ type: 'sawtooth', f: 1200, f1: 900, d: 0.2, g: 0.22, a: 0.01, sh: 'lin', vib: [9, 0.03], filt: BP(1400, 1) }),
    vrykolakas: (b) => groan(b, 0, 90, 0.6),
    monokeros: (b) => {
      b.tone({ type: 'sawtooth', f: 700, f1: 400, d: 0.4, g: 0.3, a: 0.02, sh: 'lin', vib: [12, 0.04], filt: BP(1000, 1) });
      b.tone({ f: 2637, d: 0.3, g: 0.06, a: 0.01 });
      b.tone({ f: 3136, d: 0.3, g: 0.05, a: 0.01 });
    },
    centaur: (b) => b.tone({ type: 'triangle', f: 300, f1: 285, d: 0.18, g: 0.4, a: 0.001 }),
    hellhound: (b) => snarl(b, 0, 0.3, 1.0, 400, 20),
    gorgon: (b) => b.noise({ d: 0.5, g: 0.35, a: 0.05, sh: 'lin', filt: HP(4000) }),
    pegasos: (b) => [0, 0.25].forEach((t) => b.noise({ t, d: 0.25, g: 0.8, a: 0.12, sh: 'lin', filt: BP(600, 1.5) })),
    stymphalian: (b) => [0, 0.06, 0.12].forEach((t) => b.tone({ t, type: 'square', f: 2200, d: 0.03, g: 0.1, a: 0.001, filt: LP(5000) })),
    cyclops: (b) => {
      b.tone({ type: 'square', f: 90, d: 0.12, g: 0.5, a: 0.005, filt: LP(300) });
      b.noise({ t: 0.05, d: 0.8, g: 1.3, a: 0.15, sh: 'lin', filt: LP(150) });
    },
    khalkeos: (b) => {
      b.noise({ d: 0.2, g: 0.3, a: 0.001, filt: LP(3000) });
      b.tone({ f: 311, d: 0.2, g: 0.18, a: 0.001 });
      b.tone({ f: 622, d: 0.2, g: 0.12, a: 0.001 });
    },
    bone_chariot: (b) => {
      for (let i = 0; i < 6; i++) b.noise({ t: i * 0.125, d: 0.035, g: 0.45, a: 0.002, filt: BP(1500, 1.5) });
      b.noise({ t: 0.75, d: 0.02, g: 0.9, a: 0.001, filt: HP(2000) });
      b.tone({ t: 0.75, f: 2000, d: 0.02, g: 0.1, a: 0.001 });
    },
    hydra_spawn: (b) => [0, 0.15, 0.3].forEach((t) => b.noise({ t, d: 0.22, g: 0.4, a: 0.03, sh: 'lin', filt: HP(3500) })),
    ker_reaper: (b) => {
      b.noise({ d: 0.3, g: 0.3, sh: 'swell', filt: HP(5000) });
      b.tone({ f: 3136, d: 0.3, g: 0.05, sh: 'swell' });
      b.tone({ f: 3520, d: 0.3, g: 0.04, sh: 'swell' });
      b.noise({ t: 0.3, d: 0.25, g: 0.9, a: 0.02, sh: 'lin', filt: BP(3000, 2, 800) });
    },
  };

  // ------------------------------------------------------------------ boss rider cues and mount cues (§13.5)
  // Rider attack -> source ('@runner' = that runner's ability).
  const RIDER = {
    dart_fan: 'hydra_darts', robe_toss: 'robe_of_nessus', black_blood: 'centaur_blood',
    arrow_stream: 'calydonian_bow', thrall_dash: '@atalanta', rotten_apples: 'golden_apples', tusk_spear: 'boar_tusk_spear',
    sown_teeth: 'dragon_teeth', hecate_orbs: 'hecates_bolt',
    wand_bolts: 'swine_wand', kykeon_spill: 'kykeon_goblet', swine_hex: '@circe', loom_snare: 'loom_threads',
    whirling_labrys: 'labrys_whirl', pelta_throw: 'pelta_rush', spectral_riders: 'amazon_riders', queens_cry: 'war_cry',
    thread_snare: 'red_thread', star_shards: 'corona_burst',
    jar_wisps: 'jar_of_ills', woe_swarm: 'swarm_of_woes', lift_the_lid: '@pandora',
    note_ring: 'lyre_pulse', skipping_note: 'skipping_song', dirge_cone: 'lament',
  };
  // Mount attacks and Lift the Lid's three plagues (own recipes; replace the pitched-down rule).
  const MA = {
    nessus_trample: (b) => hoofRoll(b, 0, 8, 0.7, 500),
    dead_pack: (b) => { groan(b, 0, 90, 0.5); groan(b, 0.22, 76, 0.45); },
    boar_rush: (b) => {
      b.tone({ type: 'sawtooth', f: 220, f1: 120, d: 0.3, g: 0.55, a: 0.02, sh: 'lin', filt: BP(500, 2) });
      hoofRoll(b, 0.3, 8, 0.65, 500);
    },
    lion_pounce: (b) => {
      snarl(b, 0, 0.25, 1.0, 500, 25);
      b.tone({ t: 1.5, f: 75, f1: 40, d: 0.25, g: 0.7, a: 0.003 });
      b.noise({ t: 1.5, d: 0.15, g: 0.6, a: 0.002, filt: LP(300) });
    },
    warhorse_charge: (b) => {
      hornPair(b, 0, 0.3, 0.22, 110, 165, 1000);
      hoofRoll(b, 0.2, 10, 0.6, 550);
    },
    horn_charge: (b) => {
      snort(b, 0, 0.9);
      b.noise({ t: 0.3, c: 'b', d: 0.35, g: 1.0, a: 0.03, sh: 'lin', filt: BP(400, 1, 200), am: [14, 0.6] });
    },
    double_charge: (b) => {
      snort(b, 0, 0.9);
      b.noise({ t: 0.25, c: 'b', d: 0.3, g: 1.0, a: 0.03, sh: 'lin', filt: BP(400, 1, 200), am: [14, 0.6] });
      snort(b, 0.4, 0.8);
      b.noise({ t: 0.65, c: 'b', d: 0.3, g: 0.9, a: 0.03, sh: 'lin', filt: BP(400, 1, 200), am: [14, 0.6] });
    },
    labyrinth_walls: (b) => stone(b, 0, 0.6, 1.2, 300, 7),
    scuttle_stomp: (b) => [0, 0.14].forEach((t) => {
      b.tone({ t, f: 180, d: 0.06, g: 0.55, a: 0.002 });
      b.noise({ t, d: 0.012, g: 0.4, a: 0.001, filt: HP(2000) });
    }),
    triple_bite: (b) => {
      snarl(b, 0, 0.4, 0.7, 350, 22);
      [0.9, 1.1, 1.3].forEach((t) => b.noise({ t, d: 0.03, g: 1.2, a: 0.001, filt: BP(1500, 2) }));
    },
    gate_howl: (b) => [-15, 0, 15].forEach((det, i) => b.tone({
      t: i * 0.06, type: 'sawtooth', f: 300, f1: 450, gt: 1.2, d: 1.4, g: 0.16, a: 0.15, sh: 'hold', r: 0.35, det, vib: [5, 0.01], filt: LP(1300),
    })),
    plague_rain: (b) => {
      for (let i = 0; i < 10; i++) b.tone({ t: rnd(0, 0.8), f: rnd(900, 1300), f1: 500, d: 0.04, g: 0.13, a: 0.002 });
      b.noise({ d: 0.9, g: 0.3, a: 0.2, sh: 'lin', filt: BP(1800, 0.8) });
    },
    frost_breath: (b) => {
      b.noise({ d: 0.8, g: 0.45, a: 0.3, sh: 'lin', filt: HP(2500) });
      b.tone({ f: 2637, d: 0.7, g: 0.05, a: 0.2, sh: 'lin', vib: [7, 0.01] });
      b.tone({ f: 3520, d: 0.7, g: 0.04, a: 0.25, sh: 'lin', vib: [6, 0.012] });
    },
    chaos_spirits: (b) => {
      b.noise({ d: 0.6, g: 0.5, a: 0.1, sh: 'lin', filt: BP(1600, 0.8), am: [26, 0.9] });
      for (let i = 0; i < 4; i++) b.tone({ t: i * 0.09, f: mhz(pick(PENTA) - 12), d: 0.08, g: 0.13, a: 0.003 });
    },
  };

  // Mount voices (§13.5): at the boss intro and on each phase change.
  const MV = {
    nessus: (b) => {
      [140, 132, 124].forEach((f, i) => b.tone({ t: i * 0.16, type: 'sawtooth', f, d: 0.12, g: 0.5, a: 0.01, sh: 'lin', filt: BP(600, 2) }));
      [0.55, 0.65, 0.8, 0.9].forEach((t) => hoof(b, t, 0.55, 500));
    },
    calydonian_boar: (b) => {
      b.tone({ type: 'sawtooth', f: 220, f1: 120, d: 0.3, g: 0.6, a: 0.02, sh: 'lin', filt: BP(500, 2) });
      b.noise({ t: 0.3, d: 0.15, g: 0.6, a: 0.01, sh: 'lin', filt: BP(900, 1) });
    },
    aiaian_lion: (b) => {
      b.tone({ type: 'sawtooth', f: 90, d: 0.9, g: 0.55, a: 0.15, sh: 'lin', vib: [3, 0.05], filt: BP(350, 1.2) });
      b.noise({ d: 0.9, g: 0.7, a: 0.15, sh: 'lin', filt: BP(350, 1.2) });
    },
    amazon_warhorse: (b) => {
      b.tone({ type: 'sawtooth', f: 800, f1: 500, d: 0.45, g: 0.3, a: 0.02, sh: 'lin', vib: [12, 0.04], filt: BP(1200, 1) });
      b.noise({ t: 0.2, d: 0.6, g: 0.5, a: 0.25, sh: 'lin', filt: LP(700) });
    },
    minotaur: (b) => b.tone({ type: 'sawtooth', f: 80, d: 0.8, g: 0.55, a: 0.1, sh: 'lin', vib: [6, 0.04], filt: LP(600) }),
    pithos_of_ills: (b) => {
      b.tone({ f: 110, d: 0.4, g: 0.6, a: 0.005 });
      b.tone({ type: 'sawtooth', f: 110, d: 0.4, g: 0.35, a: 0.005, filt: BP(220, 8) });
      b.noise({ t: 0.2, d: 0.5, g: 0.35, a: 0.05, sh: 'lin', filt: BP(3000, 0.8), am: [30, 0.9] });
    },
    cerberus: (b) => [160, 190, 220].forEach((f, i) => b.tone({ t: i * 0.12, type: 'square', f, d: 0.08, g: 0.35, a: 0.003, filt: BP(700, 1.5) })),
  };

  // ------------------------------------------------------------------ the dragon (§13.5)
  const dragonRoar = (b) => {
    const pre = b.ctx.createGain();
    pre.gain.value = 0.9;
    const sh = b.ctx.createWaveShaper();
    sh.curve = DRIVE;
    const lp = b.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    pre.connect(sh);
    sh.connect(lp);
    lp.connect(b.dest);
    b.tone({ type: 'sawtooth', f: 55, d: 1.4, g: 0.42, a: 0.2, sh: 'hold', r: 0.5, out: pre });
    b.tone({ type: 'sawtooth', f: 58, d: 1.4, g: 0.42, a: 0.2, sh: 'hold', r: 0.5, out: pre });
    b.noise({ d: 1.4, g: 1.2, a: 0.2, sh: 'hold', r: 0.5, filt: BP(300, 1.4, 120, 1.4), out: pre });
    b.noise({ d: 0.04, g: 0.7, a: 0.001, filt: HP(1200) });
  };
  const dragonFire = (b, o) => {
    const T = clamp(fin(o.tele, 1.2), 0.3, 3);
    const B = clamp(fin(o.breath, 1.0), 0.3, 3);
    b.noise({ d: T + 0.05, g: 0.6, a: T * 0.9, sh: 'lin', filt: LP(200, 2000, 0.9, T) });
    b.tone({ f: 70, d: T + B + 0.1, g: 0.45, a: T, sh: 'hold', r: 0.15 });
    const out = o.sweep ? b.panner(o.sweep[0], o.sweep[1], T, B) : b.dest;
    b.noise({ t: T, d: B, g: 1.0, a: 0.04, sh: 'hold', r: 0.12, filt: BP(900, 0.8), am: [18, 0.6], out });
    b.noise({ t: T, d: B, g: 0.4, a: 0.04, sh: 'hold', r: 0.12, filt: LP(300), out });
    b.noise({ t: T + B - 0.05, d: 0.45, g: 0.9, a: 0.01, sh: 'lin', c: 'c', filt: HP(600), out });
  };
  const dragonWings = (b) => [0, 0.33, 0.66].forEach((t) => {
    b.noise({ t, d: 0.25, g: 1.1, a: 0.14, sh: 'lin', filt: BP(350, 1.2) });
    b.tone({ t: t + 0.12, f: 60, f1: 42, d: 0.2, g: 0.5, a: 0.004 });
  });
  const dragonTail = (b) => {
    b.tone({ type: 'sawtooth', f: 120, d: 0.3, g: 0.3, a: 0.03, sh: 'lin', vib: [4, 0.06], filt: LP(800) });
    b.noise({ t: 0.9, d: 0.25, g: 1.1, a: 0.02, sh: 'lin', filt: BP(1500, 1.5, 300) });
    b.tone({ t: 1.0, f: 60, f1: 40, d: 0.25, g: 0.6, a: 0.003 });
  };
  const dragonLand = (b) => {
    b.tone({ f: 50, f1: 40, d: 0.6, g: 0.9, a: 0.005 });
    b.noise({ d: 0.8, g: 1.4, a: 0.01, filt: LP(200) });
  };

  // ------------------------------------------------------------------ betrayal tails (§13.2)
  const TAIL = {
    deianira: (b) => {
      b.noise({ d: 0.4, g: 0.35, a: 0.05, sh: 'lin', c: 'c', filt: HP(3000) });
      b.noise({ d: 0.4, g: 0.15, a: 0.1, sh: 'lin', filt: HP(5000) });
      b.tone({ t: 0.42, f: 600, f1: 150, d: 0.08, g: 0.45, a: 0.002 });
      b.noise({ t: 0.42, d: 0.02, g: 0.5, a: 0.001, filt: BP(1500, 1) });
    },
    atalanta: (b) => {
      b.tone({ f: 2400, f1: 600, d: 0.7, g: 0.22, a: 0.02, sh: 'lin', vib: [6, 0.01] });
      b.tone({ t: 0.75, type: 'triangle', f: 2637, d: 0.18, g: 0.12, a: 0.002 });
      b.tone({ t: 0.85, type: 'triangle', f: 3136, d: 0.22, g: 0.1, a: 0.002 });
    },
    medea: (b) => {
      for (let i = 0; i < 6; i++) b.tone({ t: i * 0.06 + rnd(0, 0.02), f: rnd(300, 450) + i * 40, f1: rnd(650, 800), d: 0.04, g: 0.16, a: 0.002 });
      for (let i = 0; i < 4; i++) b.tone({ t: 0.5 + i * 0.09, type: 'triangle', f: 920 - i * 40, f1: 760 - i * 40, d: 0.07, g: 0.2, a: 0.006, sh: 'lin', am: [14, 0.6] });
    },
    circe: (b) => b.tone({ type: 'square', f: 1100, f1: 1700, gt: 0.15, d: 0.38, g: 0.2, a: 0.01, sh: 'lin', vib: [20, 0.04], filt: BP(1500, 1.5) }),
    penthesilea: (b) => b.tone({ f: 200, f1: 330, d: 0.6, g: 0.45, a: 0.004, vib: [14, 0.25] }),
    ariadne: (b) => {
      b.tone({ f: 300, f1: 200, d: 0.06, g: 0.45, a: 0.002 });
      b.noise({ d: 0.03, g: 0.5, a: 0.001, filt: LP(1500) });
      b.tone({ t: 0.12, type: 'triangle', f: 2093, d: 0.25, g: 0.18, a: 0.002 });
    },
    pandora: (b) => {
      b.noise({ d: 0.3, g: 0.8, a: 0.05, sh: 'lin', filt: BP(300, 3, 2500) });
      b.tone({ f: 200, f1: 800, d: 0.25, g: 0.25, a: 0.02, sh: 'lin' });
      b.tone({ t: 0.42, type: 'sawtooth', f: 90, f1: 75, d: 0.25, g: 0.5, a: 0.01, sh: 'lin', filt: BP(400, 1.5), am: [25, 0.8] });
      b.tone({ t: 0.75, f: 2637, d: 0.2, g: 0.12, a: 0.002 });
    },
    orpheus: (b) => [62, 65, 69].forEach((m) => b.tone({ type: 'triangle', f: mhz(m), f1: mhz(m) * 0.84, gt: 1.2, d: 1.3, g: 0.16, a: 0.05, sh: 'hold', r: 0.5, filt: LP(1800) })),
  };

  // ------------------------------------------------------------------ general sounds (§13.2)
  const GEN = {
    hit: [(b) => b.tone({ type: 'square', f: 180, d: 0.03, g: 0.4, a: 0.001, filt: LP(2600) }), { vol: 0.6, prio: 1, dens: 'h', jitter: 0.1 }],
    enemy_die: [(b) => {
      b.noise({ d: 0.06, g: 0.5, a: 0.001, filt: BP(1800, 0.7) });
      b.tone({ f: 400, f1: 120, d: 0.12, g: 0.3, a: 0.002 });
    }, { vol: 0.55, prio: 2, dens: 'h', jitter: 0.06 }],
    elite_die: [(b) => {
      b.noise({ d: 0.14, g: 0.8, a: 0.001, filt: LP(2800) });
      b.tone({ f: 300, f1: 70, d: 0.25, g: 0.45, a: 0.002 });
      b.noise({ t: 0.01, d: 0.3, g: 2.2, a: 0.002, filt: BP(2000, 14) });
    }, { vol: 0.75, prio: 3, gap: 0.06 }],
    coin: [(b) => b.tone({ f: 1320, d: 0.04, g: 0.36, a: 0.002 }), { vol: 0.7, prio: 1, dens: 'p', gap: 0.03 }],
    xp: [(b) => b.tone({ f: 880, d: 0.03, g: 0.3, a: 0.002 }), { vol: 0.65, prio: 1, dens: 'p', gap: 0.03 }],
    level_up: [(b) => [62, 65, 69, 71, 74].forEach((m, i) => b.pluck({ t: i * 0.07, f: mhz(m), dec: 1.5, g: 0.42 })), { vol: 0.8, prio: 4, gap: 0.25 }],
    // hurt: redefined in the RESTYLE table below (§5.1)
    heal: [(b) => [0, 0.06].forEach((t) => b.tone({ t, f: 660, f1: 990, d: 0.12, g: 0.2, a: 0.02, sh: 'lin' })), { vol: 0.6, prio: 3, gap: 0.1 }],
    boss_warn: [(b) => hornPair(b, 0, 1.2, 0.3, 73.42, 110, 700), { vol: 0.9, prio: 4, gap: 1.0 }],
    boss_defeated: [(b) => {
      b.pluck({ f: 1100, dec: 0.8, g: 0.6, cut: 0.04 });
      b.noise({ d: 0.012, g: 0.6, a: 0.001, filt: HP(2000) });
      b.noise({ t: 0.06, d: 0.3, g: 1.6, a: 0.002, filt: BP(3000, 3) });
      for (let i = 0; i < 5; i++) b.tone({ t: 0.06 + rnd(0, 0.12), f: rnd(3000, 5200), d: 0.12, g: 0.05, a: 0.001 });
      b.noise({ t: 0.1, d: 1.2, g: 0.7, a: 0.5, sh: 'lin', filt: LP(5000, 250, 0.7, 1.2) });
      for (let i = 0; i < 14; i++) b.tone({ t: 0.25 + Math.random() * 0.85, f: mhz(pick([86, 88, 90, 93, 95, 98])), d: 0.06, g: 0.1, a: 0.002 });
    }, { vol: 0.9, prio: 5, gap: 1.0 }],
    betrayal: [(b, o) => {
      b.duck(0, 0.15, 1.4, 0.6);
      [0.35, 0.4].forEach((t) => b.noise({ t, d: 0.012, g: 0.8, a: 0.001, filt: HP(4000) }));
      b.tone({ t: 0.35, f: 2000, d: 0.015, g: 0.2, a: 0.001 });
      [-7, 7].forEach((det) => b.tone({ t: 0.42, type: 'sawtooth', f: mhz(62), f1: mhz(56), d: 0.8, g: 0.3, a: 0.02, sh: 'hold', r: 0.12, det, filt: LP(1200) }));
      b.noise({ t: 0.62, d: 0.6, g: 0.5, sh: 'swell', filt: HP(3000) });
      const who = b.betrayer;
      if (who && TAIL[who]) b.sub('betray_' + who, 1.25);
    }, { vol: 0.9, prio: 5, gap: 1.5 }],
    runner_die: [(b) => [62, 60, 58, 57].forEach((m, i) => b.pluck({ t: i * 0.45, f: mhz(m), dec: 2.5, g: 0.5, br: 0.6 })), { vol: 0.9, prio: 5, gap: 1.0 }],
    run_over: [(b) => {
      b.sub('runner_die', 0);
      [-7, 7].forEach((det) => b.tone({ type: 'sawtooth', f: 73.42, d: 3.8, g: 0.16, a: 0.4, sh: 'hold', r: 2.0, det, filt: LP(400) }));
    }, { vol: 0.9, prio: 5, gap: 2.0 }],
    ui_click: [(b) => b.tone({ type: 'triangle', f: 1000, d: 0.015, g: 0.3, a: 0.001 }), { vol: 0.9, prio: 3, gap: 0.03 }],
    ui_buy: [(b) => {
      b.tone({ type: 'triangle', f: 1568, d: 0.12, g: 0.28, a: 0.002 });
      b.tone({ t: 0.08, type: 'triangle', f: 2093, d: 0.25, g: 0.28, a: 0.002 });
    }, { vol: 0.7, prio: 3, gap: 0.06 }],
    ui_deny: [(b) => [0, 0.11].forEach((t) => b.tone({ t, type: 'square', f: 140, d: 0.08, g: 0.2, a: 0.002, filt: LP(1200) })), { vol: 0.6, prio: 3, gap: 0.1 }],
    telegraph: [(b) => [0, 0.09].forEach((t) => b.tone({ t, f: 1600, d: 0.05, g: 0.14, a: 0.004 })), { vol: 0.8, prio: 3, gap: 0.12 }],
    phase_change: [(b) => {
      b.noise({ d: 0.9, g: 0.6, a: 0.002, filt: LP(7000, 1500, 0.7, 0.9) });
      [311, 587, 1013].forEach((f, i) => b.tone({ f, d: 1.2, g: 0.18 - i * 0.03, a: 0.002 }));
    }, { vol: 0.85, prio: 4, gap: 0.3 }],
    surge: [(b) => b.noise({ d: 0.4, g: 0.9, a: 0.2, sh: 'lin', filt: BP(300, 2, 1200) }), { vol: 0.7, prio: 3, gap: 0.5 }],
    shade_rise: [(b) => {
      b.noise({ d: 0.4, g: 0.45, sh: 'swell', filt: HP(800) });
      b.pluck({ t: 0.4, f: 440, dec: 1.5, g: 0.45 });
    }, { vol: 0.8, prio: 5, gap: 0.5 }],
    card_slam: [(b, o) => {
      b.tone({ f: 70, f1: 40, d: 0.4, g: 0.8, a: 0.002 });
      b.noise({ d: 0.4, g: 0.25, a: 0.001, filt: HP(5000) });
      const who = o.runner || o.runnerId || b.motifFor;
      if (who && MOTIF[who]) b.sub('motif_' + who, 0.12);
    }, { vol: 0.85, prio: 5, gap: 0.2 }],
    pig_pop: [(b) => [0, 0.09].forEach((t) => oink(b, t, 0.28, 1)), { vol: 0.6, prio: 2, gap: 0.05, jitter: 0.06 }],
    heartbeat: [(b) => {
      b.tone({ f: 58, f1: 40, d: 0.14, g: 0.55, a: 0.004 });
      b.tone({ t: 0.17, f: 52, f1: 38, d: 0.14, g: 0.38, a: 0.004 });
    }, { vol: 0.6, prio: 3, gap: 0.4 }],
  };

  // ------------------------------------------------------------------ registry
  const R = {};
  const MISS = {};
  function def(name, fn, o) {
    R[name] = Object.assign({
      name, fn, vol: 0.7, prio: 3, gap: 0.04, jitter: 0, dens: null, bus: 's',
      loop: false, hold: 0.6, rider: false, evolved: false, weapon: null,
    }, o || {});
  }
  // ------------------------------------------------------------------ GODS §1.4, §1.5: the 11 gacha-only runners
  // Their 22 weapons (fire_<id>), 11 ultimates (ability_<id>) and motifs; evolutions alias their base (APO).
  const crack = (b, t, g) => { // a lightning crack: bright noise burst, a falling square zap and a low thump
    b.noise({ t, d: 0.07, g: 1.0 * g, a: 0.0008, sh: 'lin', filt: HP(2600) });
    b.tone({ t, type: 'square', f: 1900, f1: 260, d: 0.09, g: 0.16 * g, a: 0.001, sh: 'lin', filt: LP(5200) });
    b.tone({ t: t + 0.01, f: 120, f1: 48, d: 0.14, g: 0.55 * g, a: 0.002 });
  };
  const rumble = (b, t, d, g, lp, rate) => b.noise({ t, c: 'b', d, g, a: 0.06, sh: 'lin', filt: LP(lp), am: [rate, 0.6] });
  const GW = {
    thunderbolt_cast: (b) => crack(b, 0, 0.8),
    chain_lightning: (b) => {
      [0, 0.055, 0.11, 0.165, 0.22].forEach((t, i) => b.noise({ t, d: 0.05, g: 0.9 - i * 0.12, a: 0.0008, sh: 'lin', filt: BP(3200 - i * 300, 1.2) }));
      b.tone({ type: 'sawtooth', f: 95, d: 0.3, g: 0.22, a: 0.004, sh: 'lin', am: [60, 0.9], filt: LP(1800) });
    },
    trident_throw: (b) => {
      b.noise({ d: 0.18, g: 0.9, a: 0.03, sh: 'lin', filt: BP(500, 1.3, 1600) });
      b.tone({ type: 'triangle', f: 1250, d: 0.12, g: 0.16, a: 0.002 });
      b.tone({ type: 'triangle', f: 1873, d: 0.08, g: 0.08, a: 0.002 });
    },
    tidal_wave: (b) => {
      b.noise({ d: 0.7, g: 1.0, a: 0.25, sh: 'lin', filt: LP(400, 1800, 1, 0.45) });
      b.noise({ t: 0.35, d: 0.45, g: 0.6, a: 0.02, sh: 'lin', filt: HP(2500) });
      b.tone({ f: 70, f1: 50, d: 0.5, g: 0.35, a: 0.1, sh: 'lin' });
    },
    bident_strike: (b) => {
      b.noise({ d: 0.13, g: 1.0, a: 0.02, sh: 'lin', filt: BP(700, 1.4, 260) });
      b.tone({ type: 'sawtooth', f: 110, f1: 80, d: 0.14, g: 0.25, a: 0.004, sh: 'lin', filt: LP(900) });
    },
    soul_reap: (b) => [0, 0.06, 0.12].forEach((t, i) => b.tone({ t, type: 'triangle', f: 620 + i * 90, f1: 980 + i * 90, d: 0.26, g: 0.16, a: 0.04, sh: 'lin', vib: [7, 0.03] })),
    owl_spear: (b) => {
      b.noise({ d: 0.1, g: 0.9, a: 0.01, sh: 'lin', filt: BP(1400, 1.6, 600) });
      b.tone({ type: 'triangle', f: 540, f1: 470, d: 0.09, g: 0.14, a: 0.01 });
    },
    aegis_bash: (b) => {
      [523, 785, 1180, 1610].forEach((f, i) => b.tone({ type: i < 3 ? 'square' : 'sine', f, d: 0.45 - i * 0.07, g: 0.11 - i * 0.02, a: 0.001, filt: LP(4000) }));
      b.tone({ f: 90, f1: 50, d: 0.2, g: 0.6, a: 0.002 });
    },
    ares_sword: (b) => {
      b.noise({ d: 0.11, g: 1.0, a: 0.015, sh: 'lin', filt: BP(900, 1.4, 2600) });
      b.tone({ f: 2240, d: 0.1, g: 0.08, a: 0.001 });
    },
    phobos_deimos: (b) => {
      snarl(b, 0, 0.28, 0.9, 500, 22);
      [0.12, 0.24].forEach((t) => b.tone({ t, type: 'square', f: 420, f1: 260, d: 0.07, g: 0.25, a: 0.002, filt: BP(800, 1.4) }));
    },
    sun_arrows: (b) => {
      b.tone({ type: 'triangle', f: 1320, f1: 1760, d: 0.05, g: 0.2, a: 0.002, sh: 'lin' });
      b.noise({ d: 0.05, g: 0.5, a: 0.001, sh: 'lin', filt: HP(3500) });
    },
    plague_volley: (b) => {
      b.tone({ f: 110, f1: 60, d: 0.12, g: 0.5, a: 0.002 });
      b.noise({ t: 0.05, d: 0.45, g: 0.6, a: 0.05, sh: 'lin', filt: BP(2400, 1), am: [32, 0.9] });
    },
    pelian_spear: (b) => {
      b.noise({ d: 0.06, g: 1.0, a: 0.004, sh: 'lin', filt: BP(1500, 1.4, 500) });
      b.tone({ f: 300, f1: 140, d: 0.08, g: 0.3, a: 0.002 });
    },
    myrmidons: (b) => {
      [0, 0.09, 0.18].forEach((t) => { b.tone({ t, f: 95, f1: 55, d: 0.1, g: 0.5, a: 0.002 }); b.noise({ t, d: 0.04, g: 0.4, a: 0.001, filt: LP(900) }); });
      b.tone({ t: 0.22, type: 'sawtooth', f: 200, f1: 240, d: 0.3, g: 0.2, a: 0.03, sh: 'lin', vib: [6, 0.03], filt: BP(700, 2) });
    },
    caduceus_bolt: (b) => {
      b.tone({ f: 1200, f1: 1500, d: 0.07, g: 0.14, a: 0.002, sh: 'lin' });
      b.tone({ t: 0.02, f: 1800, f1: 2200, d: 0.06, g: 0.09, a: 0.002, sh: 'lin' });
    },
    stolen_cattle: (b) => {
      hoofRoll(b, 0, 6, 0.55, 500);
      b.tone({ t: 0.05, type: 'sawtooth', f: 150, f1: 112, d: 0.45, g: 0.22, a: 0.05, sh: 'lin', vib: [5, 0.02], filt: LP(700) });
    },
    silver_arrows: (b) => {
      b.pluck({ f: 880, dec: 0.25, g: 0.3 });
      b.noise({ d: 0.05, g: 0.4, a: 0.001, sh: 'lin', filt: HP(4000) });
    },
    hind_of_ceryneia: (b) => {
      hoofRoll(b, 0, 5, 0.4, 900);
      bell(b, 0.05, 1568);
    },
    harpe_slash: (b) => b.noise({ d: 0.2, g: 1.0, a: 0.02, sh: 'lin', filt: BP(1100, 1.6), am: [22, 0.8] }),
    mirror_shield: (b) => {
      [2640, 3520, 4400].forEach((f, i) => b.tone({ t: i * 0.03, f, d: 0.4, g: 0.09, a: 0.01, vib: [9, 0.004] }));
      b.noise({ d: 0.2, g: 0.3, a: 0.05, sh: 'lin', filt: HP(5000) });
    },
    serpent_spit: (b) => {
      b.noise({ d: 0.12, g: 0.7, a: 0.01, sh: 'lin', filt: HP(4200) });
      b.tone({ t: 0.08, f: 500, f1: 900, d: 0.04, g: 0.18, a: 0.002, sh: 'lin' });
    },
    stone_gaze: (b) => {
      stone(b, 0, 0.35, 0.9, 500, 9);
      b.noise({ d: 0.3, g: 0.4, a: 0.04, sh: 'lin', filt: HP(4500) });
    },
  };
  const GWVOL = { chain_lightning: 0.4, tidal_wave: 0.5, aegis_bash: 0.5, phobos_deimos: 0.5, myrmidons: 0.5, stolen_cattle: 0.5, hind_of_ceryneia: 0.5, mirror_shield: 0.6, stone_gaze: 0.5, soul_reap: 0.55 };
  const GAPO = {
    king_of_the_sky: 'thunderbolt_cast', lord_of_the_deep: 'trident_throw', twin_forked_doom: 'bident_strike', spear_of_wisdom: 'owl_spear',
    sword_of_war: 'ares_sword', sunlord_volley: 'sun_arrows', wrath_of_peleus: 'pelian_spear', herald_of_olympus: 'caduceus_bolt',
    moonlit_hunt: 'silver_arrows', sickle_of_kronos: 'harpe_slash', gorgons_venom: 'serpent_spit',
  };
  const GA = {
    zeus: (b) => { // Wrath of Olympus: a sky-splitting crack and a long rolling thunder (the storm loop is core's)
      crack(b, 0, 1.2);
      crack(b, 0.32, 0.8);
      rumble(b, 0.08, 1.6, 1.0, 260, 3);
      b.tone({ f: 55, f1: 38, d: 1.2, g: 0.5, a: 0.05, sh: 'lin' });
      if (!b.rider) b.duck(0.4, 0.05, 1.2, 0.5);
    },
    poseidon: (b) => { // Earthshaker: three quake thumps, then the flood
      [0, 0.28, 0.56].forEach((t) => { b.tone({ t, f: 60, f1: 32, d: 0.35, g: 0.8, a: 0.004 }); rumble(b, t, 0.35, 0.7, 220, 14); });
      b.noise({ t: 0.75, d: 1.1, g: 0.9, a: 0.3, sh: 'lin', filt: LP(500, 2000, 1, 0.6) });
      if (!b.rider) b.duck(0.4, 0.05, 1.4, 0.5);
    },
    hades: (b) => { // Gates of Hades: a deep drone pulled downward, whispering wind
      [-8, 8].forEach((det) => b.tone({ type: 'sawtooth', f: 73.4, f1: 55, det, d: 1.4, g: 0.22, a: 0.2, sh: 'lin', vib: [3, 0.02], filt: LP(500) }));
      b.noise({ d: 1.3, g: 0.6, a: 0.4, sh: 'lin', filt: BP(1800, 2, 600) });
    },
    athena: (b) => { // Owl's Counsel: two owl hoots and a bronze chord
      [0, 0.22].forEach((t) => b.tone({ t, type: 'triangle', f: 520, f1: 440, d: 0.18, g: 0.25, a: 0.03 }));
      [65, 69, 72].forEach((m, i) => b.pluck({ t: 0.42 + i * 0.03, f: mhz(m), dec: 1.4, g: 0.32 }));
    },
    ares: (b) => { // Bloodlust: a war roar over war drums
      b.tone({ type: 'sawtooth', f: 150, f1: 120, d: 0.7, g: 0.5, a: 0.05, sh: 'lin', vib: [7, 0.04], filt: BP(600, 1.5) });
      [0, 0.18, 0.36, 0.45].forEach((t) => b.tone({ t, f: 85, f1: 45, d: 0.16, g: 0.7, a: 0.002 }));
    },
    apollo: (b) => { // High Noon: a bright major chord swelling up like sunrise
      [60, 64, 67, 72, 76].forEach((m) => b.tone({ type: 'triangle', f: mhz(m), d: 1.1, g: 0.12, a: 0.5, sh: 'lin' }));
      b.noise({ t: 0.45, d: 0.5, g: 0.4, a: 0.01, sh: 'lin', filt: HP(5000) });
    },
    achilles: (b) => { // Wrath of Achilles: a shout and a shield clang
      b.tone({ type: 'sawtooth', f: 220, f1: 180, d: 0.45, g: 0.35, a: 0.03, sh: 'lin', vib: [6, 0.03], filt: BP(800, 2) });
      [523, 785, 1180].forEach((f, i) => b.tone({ t: 0.2, type: 'square', f, d: 0.5, g: 0.1 - i * 0.02, a: 0.001, filt: LP(3500) }));
      b.tone({ t: 0.2, f: 80, f1: 45, d: 0.25, g: 0.6, a: 0.002 });
    },
    hermes: (b) => { // Winged Sprint: a rising whoosh and fluttering wings
      b.noise({ d: 0.45, g: 1.0, a: 0.1, sh: 'lin', filt: BP(400, 1.4, 3000) });
      b.noise({ d: 0.5, g: 0.5, a: 0.02, sh: 'lin', filt: BP(1800, 1.2), am: [24, 0.9] });
    },
    artemis: (b) => { // Moonfall: a rain of silver twangs
      for (let i = 0; i < 8; i++) b.pluck({ t: i * 0.07, f: mhz(PENTA[i % 5] + 12), dec: 0.5, g: 0.2 });
      b.tone({ f: 1760, d: 0.9, g: 0.06, a: 0.3, sh: 'lin', vib: [5, 0.004] });
    },
    perseus: (b) => { // Gorgon's Gaze: a hiss and stone setting hard
      b.noise({ d: 0.4, g: 0.6, a: 0.03, sh: 'lin', filt: HP(4200) });
      stone(b, 0.25, 0.6, 1.0, 400, 8);
      b.tone({ t: 0.25, f: 70, f1: 40, d: 0.4, g: 0.6, a: 0.004 });
    },
    medusa: (b) => { // Gorgon's Shriek: a cartoon shriek, hissing snakes, stone
      b.tone({ type: 'sawtooth', f: 1400, f1: 1700, d: 0.5, g: 0.15, a: 0.02, sh: 'lin', vib: [12, 0.04], filt: BP(1600, 2) });
      b.noise({ d: 0.6, g: 0.5, a: 0.03, sh: 'lin', filt: HP(4000), am: [16, 0.6] });
      stone(b, 0.4, 0.5, 0.8, 400, 8);
    },
  };
  const GMOTIF = {
    zeus: [60, 67, 72, 76], poseidon: [57, 64, 69, 72], hades: [62, 65, 63, 57], athena: [64, 67, 71, 76],
    ares: [64, 64, 70, 69], apollo: [67, 71, 74, 79], achilles: [69, 69, 76, 74], hermes: [76, 74, 71, 67],
    artemis: [71, 69, 66, 64], perseus: [62, 69, 65, 64], medusa: [61, 62, 69, 68],
  };
  Object.keys(GW).forEach((id) => { W[id] = GW[id]; });
  Object.keys(GAPO).forEach((id) => { APO[id] = GAPO[id]; });
  Object.keys(GA).forEach((id) => {
    A[id] = GA[id];
    if (RUNNERS.indexOf(id) < 0) RUNNERS.push(id);
    let m = GMOTIF[id];
    try { // the data's motif wins when it is there (G1 owns the notes)
      const r = G.DATA && G.DATA.RUNNERS && G.DATA.RUNNERS[id];
      const mm = r && r.motif && r.motif.midi;
      if (Array.isArray(mm) && mm.length >= 2 && mm.every((v) => typeof v === 'number' && v > 20 && v < 110)) m = mm.slice(0, 6);
      if (r && r.motif && r.motif.fast) MOTIF_SP[id] = 0.15;
    } catch (e) { /* keep the table */ }
    MOTIF[id] = m;
  });
  ['hermes', 'ares', 'achilles', 'artemis'].forEach((id) => { if (!MOTIF_SP[id]) MOTIF_SP[id] = 0.15; });

  // GODS §4.7: the Teumessian Fox and the heart coming back
  const FOX_SFX = {
    fox_appear: [(b) => { // a soft rising C6-E6-G6 chime over a faint pitter-patter of paws
      [84, 88, 91].forEach((m, i) => b.tone({ t: i * 0.08, type: 'triangle', f: mhz(m), d: 0.22, g: 0.18, a: 0.004 }));
      for (let i = 0; i < 6; i++) b.noise({ t: i * 0.06, d: 0.025, g: 0.35, a: 0.001, filt: BP(1800, 2) });
    }, { vol: 0.6, prio: 4, gap: 0.6 }],
    fox_yip: [(b) => { // a short bark-like chirp: square 900 -> 500 Hz, 0.12 s
      b.tone({ type: 'square', f: 900, f1: 500, d: 0.12, g: 0.22, a: 0.004, sh: 'lin', filt: BP(1100, 1.2) });
      b.noise({ d: 0.04, g: 0.3, a: 0.001, filt: BP(2200, 2) });
    }, { vol: 0.6, prio: 3, gap: 0.2 }],
    fox_escape: [(b) => { // a mocking two-note yip that runs off to the right and fades
      const out = b.panner(0, 0.9, 0, 0.6);
      [[900, 560, 0], [1100, 650, 0.2]].forEach(([f, f1, t], i) => b.tone({ t, type: 'square', f, f1, d: 0.13, g: 0.2 - i * 0.07, a: 0.004, sh: 'lin', filt: BP(1100, 1.2), out }));
      for (let i = 0; i < 5; i++) b.noise({ t: 0.3 + i * 0.055, d: 0.02, g: 0.25 - i * 0.045, a: 0.001, filt: BP(1800, 2), out });
    }, { vol: 0.6, prio: 4, gap: 0.6 }],
    heart_regain: [(b) => { // a warm A-major swell (A4, C#5, E5) with a heartbeat thump under it
      [69, 73, 76].forEach((m, i) => b.tone({ t: i * 0.02, type: 'triangle', f: mhz(m), d: 0.6, g: 0.16, a: 0.12, sh: 'lin' }));
      b.tone({ f: mhz(81), d: 0.4, g: 0.05, a: 0.1, sh: 'lin', vib: [6, 0.004] });
      b.tone({ f: 70, d: 0.12, g: 0.8, a: 0.004 });
      b.tone({ t: 0.16, f: 58, d: 0.12, g: 0.6, a: 0.004 });
    }, { vol: 0.75, prio: 4, gap: 0.4 }],
  };

  // Per-weapon trims so every shot sits in the same band (single-shot peaks of about 0.035 to 0.1 after the mix).
  const WVOL = {
    amazon_riders: 0.6, ghost_bull: 0.4, war_cry: 0.5, dragon_teeth: 0.5, golden_apples: 0.55, cauldron_splash: 0.5,
    corona_burst: 1.0, echo_choir: 1.0, fleece_ward: 0.8, skipping_song: 0.72, moly_bloom: 0.7, pelta_rush: 0.7,
    red_thread: 0.6, hunters_mark: 0.6,
  };
  Object.keys(GWVOL).forEach((id) => { WVOL[id] = GWVOL[id]; });
  Object.keys(W).forEach((id) => def('fire_' + id, W[id], { vol: WVOL[id] || 0.45, prio: 1, dens: 'w', bus: 'w', jitter: 0.05, gap: id === 'calydonian_bow' ? 0.06 : 0.045, weapon: id }));
  def('fire_pyre_of_oeta', WL.pyre_of_oeta, { loop: true, hold: 4.0, vol: 0.18, prio: 1, bus: 'w', weapon: 'pyre_of_oeta' });
  def('fire_labrys_whirl', WL.labrys_whirl, { loop: true, hold: 0.6, vol: 0.22, prio: 1, bus: 'w', weapon: 'labrys_whirl' });
  def('fire_lament', WL.lament, { loop: true, hold: 0.6, vol: 0.2, prio: 1, bus: 'w', weapon: 'lament' });
  def('fire_borrowed_gift', borrowedGift, { vol: 0.5, prio: 1, dens: 'w', bus: 'w', jitter: 0.03, gap: 0.08, weapon: 'borrowed_gift' });
  def('fire_golden_apples_burst', (b) => bell(b, 0), { vol: 0.5, prio: 1, dens: 'w', bus: 'w', jitter: 0.02, gap: 0.06, weapon: 'golden_apples' });
  Object.keys(APO).forEach((apo) => { R['fire_' + apo] = Object.assign({}, R['fire_' + APO[apo]], { name: 'fire_' + apo, evolved: true }); });

  RUNNERS.forEach((id) => def('ability_' + id, A[id], { vol: 0.85, prio: 4, gap: 0.3 }));

  Object.keys(EN).forEach((id) => def('atk_' + id, EN[id], { vol: 0.65, prio: 2, gap: 0.15 }));
  R.atk_harpy.vol = 1.0;
  R.atk_stymphalian.vol = 1.0;
  R.atk_vrykolakas.gap = 1.5; // at most one groan per 1.5 s
  R.atk_khalkeos.gap = 0.25;
  def('siren_song', (b) => { b.lt({ f: 520, g: 0.3, vib: [6, 0.01] }); b.lt({ f: 523, g: 0.3, vib: [6, 0.01] }); }, { loop: true, hold: 6.0, vol: 0.3, prio: 2 });
  R.atk_siren_song = Object.assign({}, R.siren_song, { name: 'atk_siren_song' });
  R.atk_sirens_rock = Object.assign({}, R.siren_song, { name: 'atk_sirens_rock' });

  Object.keys(RIDER).forEach((a) => {
    const s = RIDER[a];
    const fn = s[0] === '@' ? A[s.slice(1)] : weaponFn(s);
    def('atk_' + a, fn, { rider: true, vol: 1.8, prio: 3, gap: 0.2 }); // the 1.5 kHz rider filter takes most of the top
  });
  Object.keys(MA).forEach((a) => def('atk_' + a, MA[a], { vol: 0.75, prio: 3, gap: 0.25 }));
  Object.keys(MV).forEach((m) => def('mount_' + m, MV[m], { vol: 0.85, prio: 4, gap: 0.8 }));
  def('mount_colchian_drakon', (b) => b.sub('dragon_roar', 0), { prio: 4, gap: 0.8 });

  def('dragon_roar', dragonRoar, { vol: 0.95, prio: 4, gap: 0.6 });
  def('dragon_fire', dragonFire, { vol: 0.9, prio: 4, gap: 0.5 });
  def('dragon_wings', dragonWings, { vol: 0.85, prio: 4, gap: 0.6 });
  def('dragon_tail', dragonTail, { vol: 0.85, prio: 4, gap: 0.5 });
  def('dragon_land', dragonLand, { vol: 0.95, prio: 4, gap: 0.3 });
  def('atk_fire_sweep', (b, o) => b.sub('dragon_fire', 0, o), { prio: 4, gap: 0.5 });
  def('atk_twin_sweep', (b, o) => {
    b.sub('dragon_fire', 0, o);
    b.sub('dragon_fire', fin(o.tele, 1.2) + fin(o.breath, 1.0), { tele: fin(o.tele2, 1.0), breath: o.breath });
  }, { prio: 4, gap: 0.5 });
  def('atk_strafing_run', (b, o) => b.sub('dragon_fire', 0, { tele: fin(o.tele, 1.2), breath: fin(o.breath, 1.3), sweep: [0.85, -0.85] }), { prio: 4, gap: 0.5 });
  def('atk_take_off', (b) => b.sub('dragon_wings', 0), { prio: 4, gap: 0.6 });
  def('atk_wing_gust', (b) => {
    b.sub('dragon_wings', 0);
    b.noise({ t: 0.9, d: 1.5, g: 0.7, a: 0.4, sh: 'hold', r: 0.45, filt: LP(500) });
  }, { vol: 0.85, prio: 4, gap: 0.6 });
  def('atk_tail_swipe', (b) => b.sub('dragon_tail', 0), { prio: 4, gap: 0.5 });
  def('atk_crash_landing', (b) => {
    b.noise({ d: 1.0, g: 0.6, a: 0.3, sh: 'lin', filt: BP(600, 1, 250), am: [11, 0.7] });
    b.sub('dragon_land', 1.0);
  }, { vol: 0.85, prio: 4, gap: 0.6 });

  Object.keys(TAIL).forEach((id) => def('betray_' + id, TAIL[id], { vol: 0.85, prio: 5, gap: 2.0 }));

  function defMotif(id) { def('motif_' + id, (b) => {
    const m = MOTIF[id];
    const sp = MOTIF_SP[id] || 0.24;
    m.forEach((n, i) => {
      const last = i === m.length - 1;
      b.pluck({ t: i * sp, f: mhz(n), dec: last ? 1.5 : 0.8, g: 0.36 });
      b.tone({ t: i * sp, type: 'square', f: mhz(n + 12), d: last ? 0.6 : sp * 0.95, g: 0.1, a: 0.02, sh: 'hold', r: 0.06, vib: [5, 0.006], filt: [ABS(BP(1200, 1.3)), ABS(LP(3500))] });
    });
    [-7, 7].forEach((det) => b.tone({ type: 'sawtooth', f: 73.42, det, d: m.length * sp + 0.7, g: 0.08, a: 0.1, sh: 'hold', r: 0.4, filt: ABS(LP(400)) }));
  }, { vol: 0.8, prio: 5, gap: 2.0 }); }
  Object.keys(MOTIF).forEach(defMotif);

  Object.keys(GEN).forEach((n) => def(n, GEN[n][0], GEN[n][1]));

  // ------------------------------------------------------------------ RESTYLE §5.1: hit, impact and heart sounds
  // Shared layers, called directly (not through sub()) so a hit's layers can never be thinned apart.
  const L5 = {
    heavy: (b, t, g) => { // sine 130 -> 45 Hz 140 ms, noise 70 ms LP 900 Hz, 2 ms click
      b.tone({ t, f: 130, f1: 45, d: 0.14, g: 0.8 * g, a: 0.002 });
      b.noise({ t, d: 0.07, g: 0.55 * g, a: 0.001, filt: LP(900) });
      b.noise({ t, d: 0.004, g: 0.5 * g, a: 0.0005, filt: HP(2500) });
    },
    boss: (b, t, g) => { // sine 95 -> 38 Hz 160 ms plus a metal clank (squares 410/593/817 Hz, BP 1.2 kHz, 180 ms)
      b.tone({ t, f: 95, f1: 38, d: 0.16, g: 0.85 * g, a: 0.002 });
      [410, 593, 817].forEach((f, i) => b.tone({ t, type: 'square', f, d: 0.18, g: (0.12 - i * 0.025) * g, a: 0.001, filt: BP(1200, 1.4) }));
      b.noise({ t, d: 0.012, g: 0.35 * g, a: 0.0005, filt: HP(3000) });
    },
    hurt: (b, t, g) => { // sine 150 -> 60 Hz 180 ms, noise crunch BP 800 Hz 90 ms, wood creak (square 90 Hz AM 30 Hz, 120 ms)
      b.tone({ t, f: 150, f1: 60, d: 0.18, g: 0.75 * g, a: 0.003 });
      b.noise({ t, d: 0.09, g: 0.9 * g, a: 0.002, filt: BP(800, 1.5) });
      b.tone({ t: t + 0.02, type: 'square', f: 90, d: 0.12, g: 0.14 * g, a: 0.004, sh: 'lin', am: [30, 0.9], filt: LP(1400) });
    },
    stab: (b, t, mul, d, g) => [220, 277, 330].forEach((f) => b.tone({ t, type: 'sawtooth', f: f * mul, d, g: 0.1 * g, a: 0.006, sh: 'hold', r: d * 0.5, filt: LP(2000) })),
    bell: (b, t, f, parts, d, g) => parts.forEach(([r, gg, dd]) => b.tone({ t, f: f * r, d: d * dd, g: gg * g, a: 0.002 })),
  };
  const HIT = {
    hit_light: [(b) => {
      b.noise({ d: 0.04, g: 1.3, a: 0.001, filt: BP(2200, 2) });
      b.tone({ type: 'square', f: 240, f1: 120, d: 0.05, g: 0.24, a: 0.001, filt: LP(2400) });
    }, { vol: 0.45, prio: 2, gap: 0.03, dens: 'h', jitter: 0.12 }],
    hit_heavy: [(b) => L5.heavy(b, 0, 1), { vol: 0.6, prio: 3, gap: 0.05, dens: 'h', jitter: 0.05 }],
    hit_crit: [(b) => {
      L5.heavy(b, 0, 0.9);
      b.tone({ type: 'triangle', f: 1760, d: 0.09, g: 0.22, a: 0.001 });
      b.tone({ type: 'triangle', f: 2640, d: 0.09, g: 0.09, a: 0.001 });
    }, { vol: 0.6, prio: 3, gap: 0.06, dens: 'h', jitter: 0.03 }],
    hit_boss: [(b) => L5.boss(b, 0, 1), { vol: 0.6, prio: 3, gap: 0.07, dens: 'h', jitter: 0.04 }],
    hit_boss_big: [(b) => {
      L5.boss(b, 0, 0.7);
      b.tone({ f: 55, d: 0.32, g: 1.0, a: 0.003 });
      b.noise({ d: 0.25, g: 0.6, a: 0.003, filt: LP(400) });
      if (!b.rider) b.duck(0.5, 0.01, 0.1, 0.3);
    }, { vol: 0.85, prio: 4, gap: 0.12 }],
    hit_special: [(b) => {
      b.noise({ d: 0.06, g: 0.7, a: 0.001, filt: HP(1500) });
      b.tone({ type: 'sawtooth', f: 300, f1: 90, d: 0.12, g: 0.22, a: 0.002, filt: LP(2500) });
      b.tone({ f: 70, d: 0.2, g: 0.8, a: 0.003 });
    }, { vol: 0.7, prio: 4, gap: 0.08 }],
    hit_dot_burn: [(b) => b.noise({ d: 0.03, g: 1.2, a: 0.002, sh: 'lin', filt: HP(3000) }), { vol: 0.2, prio: 1, gap: 0.15, dens: 'h', jitter: 0.08 }],
    hit_dot_poison: [(b) => b.tone({ f: 600, f1: 900, d: 0.035, g: 1.1, a: 0.003, sh: 'lin' }), { vol: 0.2, prio: 1, gap: 0.15, dens: 'h', jitter: 0.08 }],
    hit_ally: [(b) => {
      b.noise({ d: 0.035, g: 1.0, a: 0.001, filt: BP(1600, 2) });
      b.tone({ type: 'triangle', f: 330, f1: 180, d: 0.06, g: 0.55, a: 0.002 });
    }, { vol: 0.35, prio: 1, gap: 0.05, dens: 'h', jitter: 0.08 }],
    hurt: [(b) => {
      L5.hurt(b, 0, 1);
      if (!b.rider) b.duck(0.6, 0.01, 0.08, 0.15);
    }, { vol: 0.8, prio: 5, gap: 0.08 }],
    hurt_heavy: [(b) => {
      L5.hurt(b, 0, 0.9);
      b.tone({ f: 45, d: 0.3, g: 0.9, a: 0.004 });
      if (!b.rider) b.duck(0.5, 0.01, 0.12, 0.25);
    }, { vol: 0.9, prio: 5, gap: 0.15 }],
    block: [(b) => L5.bell(b, 0, 1, [[1200, 0.2, 1], [1810, 0.12, 0.8], [2650, 0.07, 0.6]], 0.22, 1), { vol: 0.55, prio: 3, gap: 0.08 }],
    dodge: [(b) => b.noise({ d: 0.12, g: 0.9, a: 0.03, sh: 'lin', filt: BP(600, 1.6, 3000) }), { vol: 0.4, prio: 2, gap: 0.1 }],
    knock: [(b) => {
      b.tone({ f: 110, f1: 60, d: 0.09, g: 0.7, a: 0.002 });
      b.noise({ d: 0.06, g: 0.4, a: 0.001, filt: LP(600) });
    }, { vol: 0.4, prio: 2, gap: 0.06, dens: 'h', jitter: 0.06 }],
    slam_land: [(b) => {
      b.tone({ f: 50, d: 0.42, g: 1.0, a: 0.003 });
      b.noise({ d: 0.5, g: 0.55, a: 0.006, filt: LP(300) });
      b.noise({ d: 0.02, g: 0.35, a: 0.0005, filt: HP(4000) });
      if (!b.rider) b.duck(0.4, 0.01, 0.2, 0.4);
    }, { vol: 0.9, prio: 5, gap: 0.2 }],
    puff: [(b) => b.noise({ d: 0.05, g: 1.5, a: 0.004, sh: 'lin', filt: LP(1200) }), { vol: 0.25, prio: 1, gap: 0.08, dens: 'h', jitter: 0.1 }],
    ult_cast: [(b) => {
      b.noise({ d: 0.35, g: 0.6, sh: 'swell', filt: BP(300, 1.4, 4000) });
      b.tone({ t: 0.35, f: 60, d: 0.4, g: 0.9, a: 0.003 });
      L5.stab(b, 0.35, 1, 0.25, 1);
    }, { vol: 0.9, prio: 5, gap: 0.5 }],
    boss_intro_slam: [(b) => {
      b.tone({ f: 45, d: 0.6, g: 1.0, a: 0.004 });
      L5.stab(b, 0, ST(-3), 0.35, 1);
      b.noise({ d: 0.8, g: 0.35, a: 0.002, filt: HP(6000) });
      if (!b.rider) b.duck(0.4, 0.01, 0.3, 0.5);
    }, { vol: 0.9, prio: 5, gap: 1 }],
    finisher: [(b) => {
      b.noise({ d: 0.4, g: 0.5, sh: 'swell', filt: HP(2500, 7000, 0.7, 0.4) });
      b.tone({ t: 0.4, f: 40, d: 0.8, g: 1.0, a: 0.004 });
      b.noise({ t: 0.4, d: 0.3, g: 0.3, a: 0.002, filt: LP(500) });
      for (let i = 0; i < 9; i++) b.tone({ t: 0.4 + Math.random() * 0.2, type: 'square', f: rnd(2000, 5000), d: rnd(0.06, 0.1), g: 0.025, a: 0.001 });
      b.tone({ t: 0.4, type: 'square', f: rnd(2000, 5000), d: 0.3, g: 0.015, a: 0.001 });
      if (!b.rider) b.duck(0.2, 0.05, 0.9, 0.6);
    }, { vol: 1.0, prio: 5, gap: 1 }],
    heart_lose: [(b) => b.tone({ f: 880, f1: 440, d: 0.15, g: 0.35, a: 0.01 }), { vol: 0.5, prio: 4, gap: 0.5 }],
    heart_fly: [(b) => b.noise({ d: 0.38, g: 0.8, a: 0.08, sh: 'lin', filt: BP(400, 1.6, 2400) }), { vol: 0.5, prio: 4, gap: 0.5 }],
    heart_thump: [(b) => {
      b.tone({ f: 70, d: 0.12, g: 0.9, a: 0.004 });
      b.tone({ t: 0.11, f: 55, d: 0.12, g: 0.7, a: 0.004 });
    }, { vol: 0.8, prio: 4, gap: 0.1 }],
    heart_crack: [(b) => {
      b.noise({ d: 0.025, g: 0.9, a: 0.0005, filt: HP(2500) });
      b.tone({ type: 'square', f: 1500, d: 0.015, g: 0.14, a: 0.0005 });
    }, { vol: 0.7, prio: 4, gap: 0.05 }],
    heart_shatter: [(b) => {
      for (let i = 0; i < 8; i++) b.tone({ t: rnd(0, 0.06), f: rnd(2000, 6000), d: rnd(0.08, 0.4), g: 0.07, a: 0.001 });
      b.noise({ d: 0.3, g: 0.5, a: 0.001, filt: HP(3000) });
      b.tone({ f: 60, d: 0.2, g: 0.8, a: 0.003 });
    }, { vol: 1.0, prio: 5, gap: 0.5 }],
    glass_shatter: [(b) => { // a bottle breaking on the road: a sharp crack, a spray of high shards, a small wet thud
      b.noise({ d: 0.03, g: 0.9, a: 0.0005, filt: HP(2000) });
      for (let i = 0; i < 9; i++) b.tone({ t: rnd(0.005, 0.09), f: rnd(2400, 7000), d: rnd(0.06, 0.28), g: 0.06, a: 0.001 });
      b.noise({ t: 0.02, d: 0.22, g: 0.4, a: 0.002, filt: HP(3500) });
      b.tone({ f: 140, f1: 80, d: 0.09, g: 0.3, a: 0.002 });
    }, { vol: 0.75, prio: 3, gap: 0.06 }],
    game_over_toll: [(b) => L5.bell(b, 0, 196, [[1, 0.4, 1], [2.76, 0.16, 0.7], [5.4, 0.06, 0.45]], 2.5, 1), { vol: 0.8, prio: 5, gap: 2 }],
  };
  Object.keys(HIT).forEach((n) => def(n, HIT[n][0], HIT[n][1]));
  Object.keys(FOX_SFX).forEach((n) => def(n, FOX_SFX[n][0], FOX_SFX[n][1]));
  // In G.DATA.SOUNDS since before the restyle but never given a recipe: a boss-intro sting and a pickup chime.
  def('boss_intro', (b) => {
    hornPair(b, 0, 0.7, 0.28, 73.42, 110, 900);
    b.tone({ f: 55, d: 0.5, g: 0.6, a: 0.004 });
  }, { vol: 0.85, prio: 4, gap: 1.0 });
  def('pickup', (b) => {
    b.tone({ type: 'triangle', f: 988, d: 0.06, g: 0.3, a: 0.002 });
    b.tone({ t: 0.05, type: 'triangle', f: 1480, d: 0.09, g: 0.26, a: 0.002 });
  }, { vol: 0.6, prio: 2, dens: 'p', gap: 0.04 });
  def('storm', (b) => b.ln({ c: 'w', g: 0.9, filt: LP(600), am: [0.2, 0.7] }), { loop: true, hold: 12.0, vol: 0.4, prio: 3 });

  // ------------------------------------------------------------------ PLAYTEST1 §5.4, §7.4: the ultimate wind-up, aiming, tutorials
  // ult_windup: a 0.28 s rising whoosh plus one tag per archetype, picked by opts.runnerId through ULT_ANIM.runners[id].sound
  // (or the table below when data is missing). It sits 6 dB under ult_cast (vol 0.45 vs 0.9); ult_cast still plays at release.
  const ULT_TAG_OF = {
    alkaios: 'roar', ares: 'roar', medusa: 'roar', medea: 'magic', circe: 'magic', ariadne: 'magic', pandora: 'magic', apollo: 'magic',
    hades: 'magic', atalanta: 'wind', hermes: 'wind', penthesilea: 'wind', orpheus: 'string', artemis: 'string', athena: 'metal',
    achilles: 'metal', perseus: 'metal', deianira: 'metal', zeus: 'storm', poseidon: 'storm',
  };
  function ultTag(opts) {
    if (opts && typeof opts.tag === 'string' && ULT_TAGS[opts.tag]) return opts.tag;
    const id = opts && (opts.runnerId || opts.runner || opts.id);
    const UA = G.DATA && G.DATA.ULT_ANIM;
    const fromData = id && UA && UA.runners && UA.runners[id] && UA.runners[id].sound;
    if (fromData && ULT_TAGS[fromData]) return fromData;
    return (id && ULT_TAG_OF[id]) || 'magic';
  }
  const ULT_TAGS = {
    roar: (b) => { // a short growl swelling into the release
      b.tone({ t: 0.06, type: 'sawtooth', f: 95, f1: 150, d: 0.22, g: 0.32, a: 0.05, sh: 'lin', vib: [7, 0.06], filt: BP(500, 1.1) });
      b.noise({ t: 0.06, d: 0.22, g: 0.35, a: 0.05, sh: 'lin', filt: BP(420, 1.3) });
    },
    magic: (b) => { // a rising shimmer of three sine partials
      [880, 1320, 1760].forEach((f, i) => b.tone({ t: 0.04 + i * 0.04, f, f1: f * 1.5, d: 0.2 - i * 0.03, g: 0.12, a: 0.02, sh: 'lin', vib: [12, 0.01] }));
    },
    wind: (b) => b.noise({ t: 0.02, d: 0.26, g: 0.5, sh: 'swell', filt: BP(900, 1.4, 3400) }),
    string: (b) => { // a drawn string (bow or lyre): a plucked note bending up
      b.pluck({ t: 0.03, f: 392, dec: 0.3, g: 0.28 });
      b.tone({ t: 0.03, type: 'triangle', f: 392, f1: 587.33, d: 0.24, g: 0.12, a: 0.01, sh: 'lin' });
    },
    metal: (b) => { // a blade or shield ring
      L5.bell(b, 0.05, 880, [[1, 0.18, 1], [2.41, 0.1, 0.7], [3.9, 0.05, 0.5]], 0.24, 1);
      b.noise({ t: 0.05, d: 0.01, g: 0.3, a: 0.0005, filt: HP(3500) });
    },
    storm: (b) => { // a building rumble with a crackle
      b.noise({ c: 'b', d: 0.28, g: 0.6, sh: 'swell', filt: LP(500) });
      b.noise({ t: 0.18, d: 0.06, g: 0.4, a: 0.001, sh: 'lin', filt: HP(2600) });
    },
  };
  def('ult_windup', (b, o) => {
    b.noise({ d: 0.28, g: 0.55, sh: 'swell', filt: BP(400, 1.2, 3200) });   // the rising whoosh
    b.tone({ type: 'triangle', f: 220, f1: 440, d: 0.28, g: 0.12, a: 0.03, sh: 'lin', filt: LP(2400) });
    ULT_TAGS[ultTag(o)](b);
  }, { vol: 0.45, prio: 5, gap: 0.3 });
  // aim_on: a soft click at the first aimMove; aim_lock: a soft tick once per new lock
  def('aim_on', (b) => {
    b.tone({ type: 'triangle', f: 1400, d: 0.02, g: 0.3, a: 0.001 });
    b.noise({ d: 0.012, g: 0.25, a: 0.0005, filt: BP(3000, 2) });
  }, { vol: 0.65, prio: 2, gap: 0.12 });
  def('aim_lock', (b) => {
    b.tone({ type: 'triangle', f: 1760, d: 0.03, g: 0.22, a: 0.001 });
    b.tone({ t: 0.035, type: 'triangle', f: 2349, d: 0.04, g: 0.16, a: 0.001 });
  }, { vol: 0.65, prio: 2, gap: 0.08 });
  // tut_step: the tutorial's step sound, an alias of ui_click (PLAYTEST1's "ui_tick")
  def('tut_step', (b, o) => { if (R.ui_click) R.ui_click.fn(b, o); else b.tone({ type: 'triangle', f: 1000, d: 0.015, g: 0.3, a: 0.001 }); }, { vol: 0.8, prio: 3, gap: 0.05 });

  // ------------------------------------------------------------------ DUEL §2.2, §3.10: stare-down and duel sounds
  // Every recipe is the DUEL.md table's; vol / prio / gap / dens as listed there. `pitch` opts scale every layer.
  const DUEL_SFX = {
    stare_sting: [(b) => { // taiko (sine 70 -> 45 Hz 300 ms + noise LP 500 Hz 120 ms), then a rising string chord
      b.tone({ f: 70, f1: 45, d: 0.3, g: 1.0, a: 0.003 });
      b.noise({ d: 0.12, g: 0.6, a: 0.001, filt: LP(500) });
      [220, 262, 330].forEach((f, i) => b.tone({
        t: 0.1, type: 'sawtooth', f, d: 0.9, g: 0.09, a: 0.25, sh: 'hold', r: 0.3, det: (i - 1) * 7, filt: LP(600, 3000, 0.8, 0.9),
      }));
      if (!b.rider) b.duck(0.5, 0.01, 0.6, 0.4);
    }, { vol: 0.9, prio: 5, gap: 1 }],
    stare_slam: [(b) => { // sine 55 Hz 250 ms + noise BP 1.2 kHz 60 ms + a metal clank (squares 410/593 Hz 120 ms)
      b.tone({ f: 55, d: 0.25, g: 1.0, a: 0.003 });
      b.noise({ d: 0.06, g: 0.7, a: 0.001, filt: BP(1200, 1.2) });
      [410, 593].forEach((f, i) => b.tone({ type: 'square', f, d: 0.12, g: 0.1 - i * 0.03, a: 0.001, filt: BP(1200, 1.4) }));
    }, { vol: 0.85, prio: 5, gap: 0.1 }],
    stare_glint: [(b) => { // triangle 2640 Hz 120 ms + 3960 Hz at 40%, fast attack
      b.tone({ type: 'triangle', f: 2640, d: 0.12, g: 0.5, a: 0.001 });
      b.tone({ type: 'triangle', f: 3960, d: 0.12, g: 0.2, a: 0.001 });
    }, { vol: 0.4, prio: 3, gap: 0.2 }],
    stare_whoosh: [(b) => b.noise({ d: 0.26, g: 1.0, a: 0.04, sh: 'lin', filt: BP(3000, 1.4, 400) }), { vol: 0.5, prio: 3, gap: 0.3 }],
    cloth_rip: [(b) => { // the rival's banner tears (ROADPLAN B7): 250 ms of cloth, coarse and rising, over seven quick ticks of threads; a low flap at the end
      b.noise({ d: 0.23, g: 0.9, a: 0.006, sh: 'lin', filt: BP(1100, 1.1, 3600) });
      b.noise({ d: 0.16, t: 0.03, g: 0.45, a: 0.004, sh: 'lin', filt: HP(4200) });
      for (let i = 0; i < 7; i++) b.noise({ d: 0.012, t: 0.012 + i * 0.027 + (i % 3) * 0.004, g: 0.85 - i * 0.05, a: 0.0005, filt: BP(1500 + 320 * i, 3) });
      b.tone({ f: 150, f1: 70, d: 0.09, t: 0.16, g: 0.4, a: 0.004 });
    }, { vol: 0.75, prio: 4, gap: 0.08, jitter: 0.04 }],
    rope_snap: [(b) => { // a rope under load gives way: the whip crack of combo_final alone, with the twang of what is left of it
      b.noise({ d: 0.018, g: 1.0, a: 0.0005, filt: HP(4200) });
      b.noise({ d: 0.05, g: 0.5, a: 0.001, filt: BP(1500, 1.6) });
      b.tone({ type: 'triangle', f: 330, f1: 140, d: 0.1, g: 0.4, a: 0.001 });
    }, { vol: 0.8, prio: 4, gap: 0.08, jitter: 0.03 }],
    combo_swish: [(b) => b.noise({ d: 0.11, g: 1.0, a: 0.02, sh: 'lin', filt: BP(800, 1.6, 2400) }), { vol: 0.45, prio: 2, gap: 0.05, dens: 'h' }],
    combo_final: [(b) => { // sub('hit_boss_big') + a whip crack (noise HP 5 kHz 15 ms)
      b.sub('hit_boss_big', 0);
      b.noise({ d: 0.015, g: 1.0, a: 0.0005, filt: HP(5000) });
      b.tone({ f: 90, f1: 45, d: 0.12, g: 0.4, a: 0.002 });
    }, { vol: 0.9, prio: 4, gap: 0.2 }],
    clash: [(b) => { // bronze clang: squares 523/785/1180 Hz + inharmonic 1610 Hz, decay 600 ms, plus noise HP 4 kHz 40 ms
      [[523, 0.11, 1], [785, 0.08, 0.85], [1180, 0.06, 0.7], [1610, 0.05, 0.55]].forEach(([f, g, dd]) =>
        b.tone({ type: 'square', f, d: 0.6 * dd, g, a: 0.001, filt: LP(5000) }));
      b.noise({ d: 0.04, g: 0.9, a: 0.0005, filt: HP(4000) });
      if (!b.rider) b.duck(0.5, 0.005, 0.15, 0.3);
    }, { vol: 0.95, prio: 5, gap: 0.15 }],
    dash: [(b) => { // noise BP sweep 400 -> 2200 Hz 150 ms, plus sine 160 -> 90 Hz 80 ms
      b.noise({ d: 0.15, g: 1.0, a: 0.02, sh: 'lin', filt: BP(400, 1.5, 2200) });
      b.tone({ f: 160, f1: 90, d: 0.08, g: 0.5, a: 0.003 });
    }, { vol: 0.45, prio: 2, gap: 0.1 }],
    perfect_dodge: [(b) => { // sub('dash') + a reversed bell (triangle 1320 Hz swelling 200 ms)
      b.sub('dash', 0);
      b.tone({ type: 'triangle', f: 1320, d: 0.2, g: 0.35, sh: 'swell' });
      b.tone({ type: 'triangle', f: 1980, d: 0.2, g: 0.12, sh: 'swell' });
    }, { vol: 0.7, prio: 4, gap: 0.3 }],
    poise_break: [(b) => { // glass and bronze: 6 sines 1.5-4 kHz, decays 100-300 ms, plus sine 60 Hz 400 ms
      for (let i = 0; i < 6; i++) b.tone({ t: i * 0.008, f: 1500 + i * 500 + rnd(-80, 80), d: 0.1 + i * 0.04, g: 0.07, a: 0.001 });
      b.tone({ f: 60, d: 0.4, g: 1.0, a: 0.003 });
      b.tone({ f: 120, f1: 70, d: 0.12, g: 0.35, a: 0.002 });
      if (!b.rider) b.duck(0.4, 0.01, 0.2, 0.4);
    }, { vol: 1.0, prio: 5, gap: 0.5 }],
    opening: [(b) => { // two triangles 660 -> 880 Hz, 90 ms each
      b.tone({ type: 'triangle', f: 660, d: 0.09, g: 0.5, a: 0.002 });
      b.tone({ t: 0.09, type: 'triangle', f: 880, d: 0.09, g: 0.5, a: 0.002 });
    }, { vol: 0.4, prio: 3, gap: 0.5 }],
    boss_swing: [(b) => b.noise({ d: 0.2, g: 1.2, a: 0.03, sh: 'lin', filt: LP(300, 1500) }), { vol: 0.55, prio: 3, gap: 0.15 }],
    boss_strike_hit: [(b) => { // sine 90 -> 40 Hz 200 ms + noise BP 600 Hz 90 ms + crunch (square 140 Hz AM 40 Hz 80 ms)
      b.tone({ f: 90, f1: 40, d: 0.2, g: 1.0, a: 0.002 });
      b.noise({ d: 0.09, g: 0.8, a: 0.001, filt: BP(600, 1.3) });
      b.tone({ type: 'square', f: 140, d: 0.08, g: 0.16, a: 0.002, am: [40, 0.9], filt: LP(1800) });
    }, { vol: 0.9, prio: 5, gap: 0.1 }],
    interrupt: [(b) => { // sub('block') + a falling saw 600 -> 200 Hz 150 ms
      b.sub('block', 0);
      b.tone({ type: 'sawtooth', f: 600, f1: 200, d: 0.15, g: 0.18, a: 0.002, filt: LP(2500) });
    }, { vol: 0.7, prio: 4, gap: 0.2 }],
    final_blow: [(b) => { // 300 ms rising swell, then sub 35 Hz 900 ms + glass (heart_shatter at 60%)
      b.noise({ d: 0.3, g: 0.45, sh: 'swell', filt: HP(1500, 6000, 0.7, 0.3) });
      b.tone({ t: 0.3, f: 35, d: 0.9, g: 1.0, a: 0.004 });
      b.tone({ t: 0.3, f: 70, f1: 40, d: 0.25, g: 0.5, a: 0.002 });
      b.sub('heart_shatter', 0.3, { vol: 0.6 });
      if (!b.rider) b.duck(0.2, 0.05, 0.9, 0.6);
    }, { vol: 1.0, prio: 5, gap: 1 }],
    footstep: [(b) => { // noise LP 400 Hz 30 ms + sine 80 Hz 30 ms, pitch jitter 15%
      b.noise({ d: 0.03, g: 2.2, a: 0.002, filt: LP(400) });
      b.tone({ f: 80, d: 0.03, g: 1.5, a: 0.002 });
    }, { vol: 0.12, prio: 1, gap: 0.12, dens: 'h', jitter: 0.15 }],
    armor_clank: [(b) => { // squares 300/430 Hz 90 ms + noise HP 3 kHz 30 ms
      [300, 430].forEach((f, i) => b.tone({ type: 'square', f, d: 0.09, g: 0.16 - i * 0.04, a: 0.001, filt: LP(3500) }));
      b.noise({ d: 0.03, g: 0.7, a: 0.0005, filt: HP(3000) });
    }, { vol: 0.5, prio: 3, gap: 0.15 }],
    clash_cue: [(b) => b.tone({ type: 'triangle', f: 1760, d: 0.06, g: 0.5, a: 0.004 }), { vol: 0.3, prio: 2, gap: 0.4 }],

    // ---- DUEL §4.7: the Loom of the Fates (all under 1 s except reveal_legendary)
    loom_spin: [(b) => { // a wooden spindle whirr: square 120 -> 300 Hz, AM 18 -> 40 Hz, 300 ms
      b.tone({ type: 'square', f: 120, f1: 300, d: 0.3, g: 0.2, a: 0.02, sh: 'hold', r: 0.08, filt: LP(1400), am: [26, 0.8, 'triangle'] });
      b.noise({ d: 0.3, g: 0.25, a: 0.02, sh: 'hold', r: 0.08, filt: BP(900, 1.2, 1800), am: [30, 0.7] });
    }, { vol: 0.6, prio: 3, gap: 0.25 }],
    thread_drop: [(b) => b.tone({ type: 'triangle', f: 880, d: 0.2, g: 0.5, a: 0.002 }), { vol: 0.5, prio: 3, gap: 0.05 }],
    urn_shake: [(b) => { // clay rattle: noise BP 900 Hz, 80 ms in jittered grains
      for (let i = 0; i < 3; i++) b.noise({ t: i * 0.024 + rnd(0, 0.006), d: 0.026 + rnd(0, 0.01), g: 2.0, a: 0.001, filt: BP(900 * rnd(0.85, 1.15), 2) });
    }, { vol: 0.5, prio: 3, gap: 0.1 }],
    urn_burst: [(b) => { // heart_shatter's glass at 70% (layered here, so the length is fixed) plus a clay thump
      for (let i = 0; i < 8; i++) b.tone({ t: i * 0.008, f: 2000 + i * 520 + rnd(-90, 90), d: 0.08 + i * 0.045, g: 0.05, a: 0.001 });
      b.noise({ d: 0.3, g: 0.35, a: 0.001, filt: HP(3000) });
      b.noise({ d: 0.46, g: 0.25, a: 0.002, sh: 'lin', filt: BP(1400, 0.8) });
      b.tone({ f: 110, f1: 50, d: 0.2, g: 0.9, a: 0.002 });
      b.noise({ d: 0.12, g: 0.6, a: 0.001, filt: LP(700) });
    }, { vol: 0.85, prio: 5, gap: 0.3 }],
    reveal_common: [(b) => L5.bell(b, 0, 660, [[1, 0.35, 1], [2.76, 0.08, 0.5]], 0.6, 1), { vol: 0.5, prio: 4, gap: 0.3 }],
    reveal_rare: [(b) => {
      L5.bell(b, 0, 660, [[1, 0.3, 1], [2.76, 0.06, 0.5]], 0.55, 1);
      L5.bell(b, 0.14, 990, [[1, 0.3, 1], [2.76, 0.06, 0.5]], 0.6, 1);
    }, { vol: 0.55, prio: 4, gap: 0.3 }],
    reveal_epic: [(b) => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      b.tone({ t: i * 0.08, type: 'triangle', f, d: 0.45, g: 0.28, a: 0.003 });
      b.tone({ t: i * 0.08, f: f * 2, d: 0.25, g: 0.06, a: 0.002 });
    }), { vol: 0.6, prio: 4, gap: 0.3 }],
    reveal_legendary: [(b) => { // a brass chord swell 220/277/330/440 Hz over 900 ms plus a cymbal
      [220, 277.18, 329.63, 440].forEach((f, i) => b.tone({
        type: 'sawtooth', f, d: 0.9, g: 0.08, a: 0.35, sh: 'hold', r: 0.35, det: (i & 1 ? 5 : -5), filt: LP(900, 2600, 0.7, 0.5),
      }));
      b.tone({ f: 110, d: 0.9, g: 0.45, a: 0.3, sh: 'hold', r: 0.35 });
      b.noise({ t: 0.45, d: 0.85, g: 0.3, a: 0.003, filt: HP(6000) });
      if (!b.rider) b.duck(0.5, 0.05, 0.8, 0.5);
    }, { vol: 0.85, prio: 5, gap: 1 }],
    dupe_convert: [(b) => [0, 0.07, 0.14].forEach((t, i) => b.sub('coin', t, { pitch: ST(5 + i * 4) })), { vol: 0.8, prio: 3, gap: 0.3 }],
    ui_pull: [(b) => { // a short thread zip
      b.noise({ d: 0.08, g: 1.0, a: 0.005, sh: 'lin', filt: BP(1500, 2, 5000) });
      b.tone({ type: 'triangle', f: 1200, f1: 1800, d: 0.04, g: 0.2, a: 0.001 });
    }, { vol: 0.5, prio: 3, gap: 0.08 }],
  };
  Object.keys(DUEL_SFX).forEach((n) => def(n, DUEL_SFX[n][0], DUEL_SFX[n][1]));

  // ------------------------------------------------------------------ PLAYTEST2 §3-§5, items 11 and 13
  const PT2_SFX = {
    tap_move: [(b) => b.tone({ type: 'triangle', f: 620, f1: 820, d: 0.06, g: 0.8, a: 0.004 }), { vol: 0.2, prio: 1, gap: 0.08 }],   // −14 dB
    reveal_rise: [(b) => { // the figure rises out of the light: a swelling air sweep under four harp notes
      b.noise({ d: 0.6, g: 0.5, a: 0.4, sh: 'swell', filt: BP(400, 1.2, 2600) });
      [392, 523.25, 659.26, 783.99].forEach((f, i) => b.pluck({ t: 0.08 + i * 0.1, f, dec: 0.7, g: 0.4, br: 0.7 }));
    }, { vol: 0.7, prio: 4, gap: 0.2 }],
    reveal_star: [(b) => { // one rarity star stamps in (opts.pitch climbs star by star)
      b.tone({ type: 'triangle', f: 1318.5, d: 0.2, g: 0.32, a: 0.001 });
      b.tone({ t: 0.03, f: 2637, d: 0.14, g: 0.12, a: 0.001 });
      b.tone({ f: 180, f1: 90, d: 0.06, g: 0.35, a: 0.001 });
    }, { vol: 0.55, prio: 3, gap: 0.05 }],
    boss_escalate: [(b) => { // the BOSS n tag: a soft low hit with a dark fifth
      b.tone({ f: 92, f1: 44, d: 0.32, g: 0.75, a: 0.003 });
      [110, 164.81].forEach((f) => b.tone({ type: 'sawtooth', f, d: 0.42, g: 0.1, a: 0.02, filt: LP(620) }));
      b.noise({ d: 0.08, g: 0.3, a: 0.001, filt: LP(900) });
    }, { vol: 0.7, prio: 4, gap: 0.3 }],
    heal_boss: [(b) => { // a warm rising F-major chord
      [349.23, 440, 523.25, 698.46].forEach((f, i) => {
        b.tone({ t: i * 0.09, type: 'triangle', f, d: 0.75 - i * 0.08, g: 0.24, a: 0.03 });
        b.tone({ t: i * 0.09, f: f * 2, d: 0.35, g: 0.06, a: 0.02 });
      });
      b.tone({ f: 174.61, d: 0.8, g: 0.25, a: 0.06 });
    }, { vol: 0.75, prio: 5, gap: 0.3 }],
    heal_pickup: [(b) => { // a short bright sip: a bubble rising, then a small bell
      b.tone({ f: 420, f1: 1150, d: 0.1, g: 0.4, a: 0.008 });
      b.tone({ t: 0.09, type: 'triangle', f: 1318.5, d: 0.22, g: 0.28, a: 0.002 });
      b.tone({ t: 0.13, type: 'triangle', f: 1760, d: 0.18, g: 0.16, a: 0.002 });
    }, { vol: 0.6, prio: 4, gap: 0.08 }],
    jump: [(b) => { // a short whoosh up
      b.noise({ d: 0.18, g: 0.75, a: 0.02, sh: 'lin', filt: BP(500, 1.3, 2400) });
      b.tone({ type: 'triangle', f: 240, f1: 560, d: 0.13, g: 0.22, a: 0.004 });
    }, { vol: 0.5, prio: 3, gap: 0.08 }],
    land: [(b) => { // a soft thud
      b.tone({ f: 130, f1: 55, d: 0.11, g: 0.7, a: 0.002 });
      b.noise({ d: 0.07, g: 0.35, a: 0.002, filt: LP(700) });
    }, { vol: 0.42, prio: 2, gap: 0.08 }],
    wave_low: [(b) => { // the blue warning: a round, wobbling low hum that climbs (the red warnings are 1600 Hz beeps)
      b.tone({ type: 'triangle', f: 165, f1: 247, d: 0.5, g: 0.5, a: 0.05, sh: 'lin', vib: [9, 0.04] });
      b.tone({ type: 'sawtooth', f: 82.5, f1: 123.5, d: 0.5, g: 0.18, a: 0.05, sh: 'lin', filt: LP(700) });
      b.tone({ t: 0.36, type: 'triangle', f: 330, f1: 494, d: 0.16, g: 0.24, a: 0.02 });
    }, { vol: 0.62, prio: 4, gap: 0.2 }],
  };
  Object.keys(PT2_SFX).forEach((n) => def(n, PT2_SFX[n][0], PT2_SFX[n][1]));

  // ------------------------------------------------------------------ PLAYTEST3 C6: resurrection, kills, gate and portal, Ares
  // The kill_ sounds start with the animation; the blow falls at the animation's hitAt (G.DATA.BOSS_KILLS), so do they.
  const P3A = {
    // the blow: a chest thump, a crack and a short ring
    blow: (b, t, g, f) => { b.tone({ t, f: 120, f1: 42, d: 0.26, g: 0.9 * g, a: 0.002 }); b.noise({ t, d: 0.09, g: 0.7 * g, a: 0.001, filt: LP(2200) }); if (f) b.tone({ t, type: 'triangle', f, d: 0.22, g: 0.16 * g, a: 0.001 }); },
    whoosh: (b, t, d, g, f, f1) => b.noise({ t, d, g, a: d * 0.55, sh: 'lin', filt: BP(f, 1.2, f1) }),
    drum: (b, t, g) => { b.tone({ t, f: 88, f1: 46, d: 0.24, g, a: 0.002 }); b.noise({ t, d: 0.05, g: 0.4 * g, a: 0.001, filt: LP(900) }); },
    metal: (b, t, g) => { [410, 593, 817].forEach((f) => b.tone({ t, type: 'square', f, d: 0.2, g: 0.09 * g, a: 0.001, filt: BP(1200, 0.8) })); b.noise({ t, d: 0.05, g: 0.5 * g, a: 0.001, filt: HP(3000) }); },
    bark: (b, t, f, g) => { b.tone({ t, type: 'sawtooth', f, f1: f * 0.55, d: 0.13, g: 0.5 * g, a: 0.006, sh: 'lin', filt: BP(720, 1.4) }); b.noise({ t, d: 0.08, g: 0.45 * g, a: 0.003, filt: BP(1300, 1.4) }); },
    howl: (b, t, f, d, g) => b.tone({ t, type: 'sawtooth', f, f1: f * 1.45, gt: d * 0.35, d, g: 0.3 * g, a: 0.08, sh: 'hold', r: d * 0.35, vib: [5, 0.015], filt: BP(760, 1.8) }),
  };
  const hitAt = (id, d, o) => { const K = G.DATA && G.DATA.BOSS_KILLS && G.DATA.BOSS_KILLS[id]; return o && o.at > 0 ? o.at : fin(K && K.hitAt, d); };   // o.at (BOSSES2 PA): core's own moment of the blow (sooner with reduced motion)
  const KILLV = { vol: 0.85, prio: 5, gap: 1.0 };
  const PT3_SFX = {
    resurrect_rise: [(b) => { // light falls (an airy sweep down), then a rising A-major harp to the boom at 0.8 s
      b.noise({ d: 0.3, g: 0.4, a: 0.02, sh: 'lin', filt: BP(4200, 1.1, 900) });
      [440, 554.37, 659.26, 880, 1108.73, 1318.5].forEach((f, i) => b.pluck({ t: 0.12 + i * 0.105, f, dec: 0.8, g: 0.34 + i * 0.03, br: 0.8 }));
      [220, 277.18, 329.63].forEach((f) => b.tone({ type: 'triangle', f, f1: f * 2, d: 0.8, g: 0.12, a: 0.5, sh: 'lin' }));
      b.noise({ t: 0.35, d: 0.45, g: 0.5, a: 0.4, sh: 'swell', filt: BP(500, 1.1, 3400) });
    }, { vol: 0.8, prio: 5, gap: 0.5 }],
    resurrect_boom: [(b) => { // the biggest friendly hit in the game: sub drop, crack, a bright A chord rolling away with the ring
      if (!b.rider) b.duck(0, 0.03, 0.35, 0.5);
      b.tone({ f: 130, f1: 32, d: 0.75, g: 1.0, a: 0.002 });
      b.noise({ d: 0.12, g: 0.9, a: 0.001, filt: LP(3200) });
      b.noise({ t: 0.03, d: 0.95, g: 0.75, a: 0.04, filt: LP(2600, 220, 0.8, 0.9) });
      [440, 659.26, 880, 1108.73].forEach((f, i) => b.tone({ t: 0.02 + i * 0.012, type: 'triangle', f, d: 0.9, g: 0.13, a: 0.004 }));
    }, { vol: 0.95, prio: 5, gap: 0.5 }],
    kill_deianira: [(b, o) => { const h = hitAt('deianira', 2.9, o); // the robe whips through the air, sizzles, then a pop into stars
      P3A.whoosh(b, h - 0.45, 0.45, 0.6, 700, 1900); b.noise({ t: h, d: 0.7, g: 0.4, a: 0.04, sh: 'lin', filt: HP(3200) }); b.sub('betray_deianira', h + 0.32);
      b.tone({ t: h, f: 300, f1: 520, d: 0.7, g: 0.22, a: 0.05, sh: 'lin', vib: [16, 0.08] }); }, KILLV],
    kill_atalanta: [(b, o) => { const h = hitAt('atalanta', 2.9, o); // BOSSES2 PA: the bow creaks, the string sings, the arrow lands, leaves come down
      b.noise({ t: h - 0.62, d: 0.5, g: 0.34, a: 0.4, sh: 'lin', filt: BP(620, 5, 1250) }); b.tone({ t: h - 0.6, type: 'sawtooth', f: 92, f1: 138, d: 0.5, g: 0.16, a: 0.3, sh: 'lin', filt: BP(520, 2) });
      b.pluck({ t: h - 0.09, f: 220, dec: 0.4, g: 0.6 }); P3A.whoosh(b, h - 0.09, 0.12, 0.7, 1500, 4200); P3A.blow(b, h, 1, 494); for (let i = 0; i < 5; i++) b.noise({ t: h + 0.3 + i * 0.13, d: 0.08, g: 0.2, a: 0.03, sh: 'lin', filt: BP(3000 + (i * 733) % 1500, 2.5) }); }, KILLV],
    kill_medea: [(b, o) => { const h = hitAt('medea', 2.9, o); // BOSSES2 PA: the flask turns in the air, breaks, and the smoke boils up
      P3A.whoosh(b, h - 0.24, 0.24, 0.5, 700, 1700); for (let i = 0; i < 5; i++) b.tone({ t: h + i * 0.018, type: 'triangle', f: 2100 + (i * 911) % 2300, d: 0.12, g: 0.22, a: 0.001 }); b.noise({ t: h, d: 0.1, g: 0.8, a: 0.001, filt: HP(2600) }); P3A.blow(b, h, 0.7);
      b.noise({ t: h + 0.04, d: 1.0, g: 0.55, a: 0.12, sh: 'lin', filt: LP(1900, 420, 0.8, 0.9) }); for (let i = 0; i < 9; i++) b.tone({ t: h + 0.15 + i * 0.08, f: 240 + (i * 197) % 260, f1: 480 + (i * 263) % 420, d: 0.07, g: 0.2, a: 0.006, sh: 'lin' }); }, KILLV],
    kill_circe: [(b, o) => { const h = hitAt('circe', 2.9, o); // the wand's chime, a poof, a squeal, and little trotters running off
      [1318.5, 1760, 2093].forEach((f, i) => b.tone({ t: h - 0.3 + i * 0.09, type: 'triangle', f, d: 0.22, g: 0.2, a: 0.002 })); b.noise({ t: h, d: 0.22, g: 0.8, a: 0.004, filt: LP(2400, 500, 0.7, 0.2) });
      b.sub('betray_circe', h + 0.18); for (let i = 0; i < 8; i++) b.tone({ t: h + 0.62 + i * 0.075, type: 'triangle', f: 420, f1: 260, d: 0.03, g: 0.3 - i * 0.03, a: 0.001 }); }, KILLV],
    kill_penthesilea: [(b, o) => { const h = hitAt('penthesilea', 2.9, o); // BOSSES2 PA: the axe goes up, comes down, and the road splits
      P3A.whoosh(b, h - 0.6, 0.35, 0.35, 300, 700); P3A.whoosh(b, h - 0.2, 0.22, 1, 420, 1900); P3A.blow(b, h, 1.2); P3A.metal(b, h, 1.2);
      b.tone({ t: h, f: 70, f1: 30, d: 0.7, g: 0.9, a: 0.002 }); b.noise({ t: h + 0.03, d: 0.5, g: 0.6, a: 0.02, filt: LP(900, 220, 0.8, 0.45) }); for (let i = 0; i < 5; i++) b.noise({ t: h + 0.08 + i * 0.07, d: 0.04, g: 0.4 - i * 0.05, a: 0.001, filt: BP(700 + (i * 433) % 900, 2) }); b.tone({ t: h + 0.62, f: 120, f1: 55, d: 0.18, g: 0.6, a: 0.002 }); }, KILLV],
    kill_ariadne: [(b, o) => { const h = hitAt('ariadne', 2.9, o); // BOSSES2 PA: the thread tightens, one yank, a long slide away
      b.tone({ t: h - 0.6, type: 'triangle', f: 330, f1: 660, d: 0.55, g: 0.2, a: 0.3, sh: 'lin', vib: [11, 0.02] }); b.pluck({ t: h - 0.02, f: 587.33, dec: 0.4, g: 0.7 }); P3A.whoosh(b, h - 0.05, 0.25, 0.9, 700, 2600); P3A.blow(b, h + 0.16, 0.9);
      b.noise({ t: h + 0.25, d: 0.7, g: 0.5, a: 0.06, sh: 'lin', filt: BP(900, 1, 380) }); b.tone({ t: h + 0.3, f: 900, f1: 300, d: 0.6, g: 0.16, a: 0.02, sh: 'lin', vib: [8, 0.03] }); }, KILLV],
    kill_pandora: [(b, o) => { const h = hitAt('pandora', 2.9, o); // the lid pops, a slurp up the scale, the lid clamps, a burp
      b.tone({ t: h - 0.35, f: 300, f1: 900, d: 0.06, g: 0.5, a: 0.002 }); b.noise({ t: h - 0.1, d: 0.55, g: 0.85, a: 0.2, sh: 'swell', filt: BP(400, 2, 3000) }); b.tone({ t: h - 0.1, f: 260, f1: 1300, d: 0.5, g: 0.25, a: 0.05, sh: 'lin' });
      P3A.blow(b, h + 0.46, 0.8, 392); b.tone({ t: h + 0.85, type: 'sawtooth', f: 105, f1: 78, d: 0.3, g: 0.6, a: 0.01, sh: 'lin', filt: BP(420, 1.5), am: [24, 0.8] }); b.tone({ t: h + 1.12, f: 2349, d: 0.18, g: 0.16, a: 0.002 }); }, KILLV],
    kill_orpheus: [(b, o) => { const h = hitAt('orpheus', 2.9, o); // BOSSES2 PA: one string, held; then the terrible chord and its echo
      b.pluck({ t: h - 0.75, f: 220, dec: 0.8, g: 0.45, br: 0.5 }); [220, 233.08, 329.63, 466.16, 659.26].forEach((f, i) => b.pluck({ t: h - 0.05 + i * 0.012, f, dec: 1.3, g: 0.5, br: 0.8 }));
      [220, 233.08, 329.63].forEach((f) => b.tone({ t: h, type: 'sawtooth', f, f1: f * 0.94, d: 0.9, g: 0.14, a: 0.01, sh: 'lin', filt: LP(1500), am: [19, 0.5] })); P3A.blow(b, h, 1.1); P3A.whoosh(b, h + 0.02, 0.6, 0.7, 1800, 400); b.tone({ t: h + 0.7, f: 130, f1: 58, d: 0.2, g: 0.7, a: 0.002 }); }, KILLV],
    defeat_strike: [(b) => { // the great spear comes down: iron, stone and a low toll. No joke in this one
      if (!b.rider) b.duck(0, 0.02, 0.9, 0.7);
      b.tone({ f: 140, f1: 30, d: 0.95, g: 1.0, a: 0.001 }); b.noise({ d: 0.14, g: 1.0, a: 0.001, filt: LP(2600) }); P3A.metal(b, 0, 1.6);
      b.noise({ t: 0.05, d: 0.7, g: 0.45, a: 0.02, filt: LP(900, 160, 0.8, 0.7) });
      [73.42, 110, 116.54].forEach((f) => b.tone({ t: 0.12, type: 'sawtooth', f, d: 1.5, g: 0.13, a: 0.03, filt: LP(520, 200, 0.7, 1.4) }));
    }, { vol: 0.95, prio: 5, gap: 1.0 }],
    portal_open: [(b) => { // a slow swirl opening into a bright, open fifth
      b.noise({ d: 1.1, g: 0.55, a: 0.7, sh: 'swell', filt: BP(300, 1.4, 2800), am: [7, 0.45] });
      [293.66, 440, 587.33, 880].forEach((f, i) => b.tone({ t: 0.12 + i * 0.11, type: 'triangle', f, d: 1.1, g: 0.15, a: 0.25, sh: 'lin', vib: [4.5, 0.008] }));
      b.tone({ f: 73.42, f1: 146.83, d: 1.1, g: 0.4, a: 0.5, sh: 'lin' });
    }, { vol: 0.75, prio: 5, gap: 0.8 }],
    portal_enter: [(b) => { // sucked in: a fast rising swirl, a pop, a glitter tail
      b.noise({ d: 0.42, g: 0.9, a: 0.36, sh: 'swell', filt: BP(500, 1.6, 5200) }); b.tone({ f: 220, f1: 1760, d: 0.4, g: 0.26, a: 0.05, sh: 'lin', vib: [14, 0.05] });
      b.tone({ t: 0.4, f: 180, f1: 50, d: 0.3, g: 0.8, a: 0.002 }); [1174.66, 1567.98, 2349.32].forEach((f, i) => b.tone({ t: 0.42 + i * 0.06, type: 'triangle', f, d: 0.4, g: 0.16, a: 0.002 }));
    }, { vol: 0.85, prio: 5, gap: 0.5 }],
    portal_die: [(b) => { // the light stutters three times and falls away
      [0, 0.24, 0.48].forEach((t, i) => b.tone({ t, type: 'triangle', f: 587 - i * 90, f1: 440 - i * 90, d: 0.17, g: 0.3 - i * 0.04, a: 0.01, sh: 'lin', am: [28, 0.6] }));
      b.tone({ t: 0.66, f: 330, f1: 55, d: 0.5, g: 0.45, a: 0.02, sh: 'lin' }); b.noise({ t: 0.6, d: 0.5, g: 0.35, a: 0.02, sh: 'lin', filt: BP(1600, 1.2, 200) });
    }, { vol: 0.8, prio: 5, gap: 0.8 }],
    gate_open: [(b) => { // a bolt thrown, two big doors groaning on iron
      P3A.metal(b, 0, 0.9); b.tone({ t: 0.02, f: 100, f1: 60, d: 0.14, g: 0.7, a: 0.002 });
      b.tone({ t: 0.1, type: 'sawtooth', f: 62, f1: 92, d: 0.75, g: 0.4, a: 0.12, sh: 'lin', filt: BP(420, 2.2, 700), am: [13, 0.55] }); b.noise({ t: 0.1, d: 0.75, g: 0.4, a: 0.2, sh: 'lin', filt: BP(240, 1.1) });
    }, { vol: 0.8, prio: 5, gap: 0.5 }],
    gate_shut: [(b) => { // the doors meet: a wooden boom, the bolt drops
      b.tone({ f: 95, f1: 34, d: 0.5, g: 1.0, a: 0.002 }); b.noise({ d: 0.16, g: 0.9, a: 0.001, filt: LP(1300) }); b.noise({ t: 0.04, d: 0.4, g: 0.3, a: 0.02, filt: LP(500) }); P3A.metal(b, 0.24, 0.8);
    }, { vol: 0.9, prio: 5, gap: 0.4 }],
    world_clear: [(b) => { // the race's first fanfare: D major, three pushes and a long top note
      if (!b.rider) b.duck(0, 0.03, 1.6, 0.6);
      const br = (t, m, d, g) => { b.tone({ t, type: 'sawtooth', f: mhz(m), d, g, a: 0.02, sh: 'hold', r: 0.12, filt: LP(1100, 3000, 0.7, 0.12) }); b.tone({ t, type: 'triangle', f: mhz(m + 12), d, g: g * 0.6, a: 0.01, sh: 'hold', r: 0.12 }); };
      [[0, 62], [0.14, 62], [0.28, 66], [0.46, 69]].forEach((q) => { br(q[0], q[1], 0.13, 0.13); br(q[0], q[1] - 12, 0.13, 0.1); });
      [50, 62, 66, 69, 74].forEach((m) => br(0.66, m, 1.15, 0.09)); [0, 0.28, 0.66].forEach((t) => P3A.drum(b, t, 0.8)); b.noise({ t: 0.66, d: 1.0, g: 0.3, a: 0.003, filt: HP(6000) });
    }, { vol: 0.9, prio: 5, gap: 1.0 }],
    // Ares and his hounds: the wind-up is short, so each of these is the blow itself
    mount_war_hounds: [(b) => { P3A.bark(b, 0, 260, 0.9); P3A.bark(b, 0.17, 215, 1); P3A.howl(b, 0.36, 230, 0.85, 1); P3A.howl(b, 0.48, 292, 0.75, 0.8); }, { vol: 0.85, prio: 4, gap: 0.8 }],
    atk_spear_thrust: [(b) => { P3A.whoosh(b, 0, 0.16, 1, 900, 3600); P3A.blow(b, 0.12, 0.7, 880); P3A.metal(b, 0.12, 0.6); }, { vol: 0.8, prio: 3, gap: 0.2 }],
    atk_shield_wall: [(b) => { b.tone({ f: 110, f1: 60, d: 0.3, g: 0.8, a: 0.002 }); [262, 397, 523, 791].forEach((f, i) => b.tone({ type: i & 1 ? 'square' : 'triangle', f, d: 0.6 - i * 0.09, g: i & 1 ? 0.07 : 0.22, a: 0.001, filt: LP(3000) })); b.noise({ d: 0.06, g: 0.7, a: 0.001, filt: BP(1700, 1) }); }, { vol: 0.8, prio: 3, gap: 0.2 }],
    atk_spear_reap: [(b) => { P3A.whoosh(b, 0, 0.38, 1.1, 320, 1500); b.tone({ type: 'triangle', f: 165, f1: 290, d: 0.34, g: 0.35, a: 0.08, sh: 'lin' }); P3A.metal(b, 0.26, 0.35); }, { vol: 0.8, prio: 3, gap: 0.2 }],
    atk_hound_rush: [(b) => { P3A.bark(b, 0, 300, 1); P3A.bark(b, 0.12, 250, 1); for (let i = 0; i < 6; i++) b.tone({ t: 0.05 + i * 0.07, f: 135, f1: 75, d: 0.045, g: 0.45, a: 0.002 }); b.tone({ t: 0.3, type: 'sawtooth', f: 105, f1: 85, d: 0.32, g: 0.4, a: 0.03, sh: 'lin', filt: BP(520, 1.5), am: [31, 0.7] }); }, { vol: 0.8, prio: 3, gap: 0.2 }],
    atk_war_stomp: [(b) => { b.tone({ f: 120, f1: 32, d: 0.6, g: 1.0, a: 0.002 }); b.noise({ d: 0.12, g: 0.8, a: 0.001, filt: LP(1500) }); b.noise({ t: 0.06, d: 0.6, g: 0.5, a: 0.03, filt: LP(700, 160, 0.8, 0.6) }); }, { vol: 0.9, prio: 4, gap: 0.2 }],
    atk_war_shout: [(b) => { b.tone({ type: 'sawtooth', f: 150, f1: 112, d: 0.75, g: 0.6, a: 0.04, sh: 'lin', vib: [8, 0.05], filt: BP(620, 1.3) }); b.tone({ type: 'sawtooth', f: 226, f1: 168, d: 0.65, g: 0.3, a: 0.05, sh: 'lin', vib: [7, 0.04], filt: BP(1100, 1.6) }); b.noise({ d: 0.6, g: 0.3, a: 0.05, sh: 'lin', filt: BP(1500, 1.2) }); P3A.drum(b, 0, 0.7); }, { vol: 0.85, prio: 4, gap: 0.3 }],
  };
  Object.keys(PT3_SFX).forEach((n) => def(n, PT3_SFX[n][0], PT3_SFX[n][1]));

  // ------------------------------------------------------------------ WORLDS C.1-C.3: Hades, Poseidon and Zeus
  // As with Ares, each attack sound is the blow itself. The three share a voice each: hollow fifths and breath for the dead,
  // filtered water for the sea, cracks and long low rolls for the sky.
  const W4A = {
    // a hollow, breathy wail gliding from f to f1
    wail: (b, t, f, f1, d, g) => { b.tone({ t, type: 'triangle', f, f1, d, g: 0.3 * g, a: d * 0.35, sh: 'lin', vib: [6, 0.03] }); b.tone({ t, f: f * 1.5, f1: f1 * 1.5, d: d * 0.9, g: 0.12 * g, a: d * 0.4, sh: 'lin', vib: [5, 0.04] }); b.noise({ t, d, g: 0.3 * g, a: d * 0.4, sh: 'lin', filt: BP(f * 2.2, 2.4, f1 * 2.2) }); },
    splash: (b, t, d, g) => { b.noise({ t, d, g: 0.9 * g, a: 0.012, filt: LP(4200, 500, 0.8, d * 0.8) }); b.noise({ t: t + d * 0.15, d: d * 0.8, g: 0.35 * g, a: 0.03, filt: HP(3200) }); },
    swell: (b, t, d, g) => { b.noise({ t, d, g, a: d * 0.6, sh: 'swell', filt: LP(260, 1500, 0.9, d) }); b.tone({ t, f: 52, f1: 78, d, g: 0.4 * g, a: d * 0.6, sh: 'lin' }); },
    quake: (b, t, g) => { b.tone({ t, f: 116, f1: 30, d: 0.65, g: 1.0 * g, a: 0.002 }); b.noise({ t, d: 0.13, g: 0.8 * g, a: 0.001, filt: LP(1500) }); b.noise({ t: t + 0.05, d: 0.6, g: 0.42 * g, a: 0.03, filt: LP(620, 150, 0.8, 0.6) }); },
    bubbles: (b, t, n, g) => { for (let i = 0; i < n; i++) b.tone({ t: t + i * 0.055, f: 300 + (i * 197) % 420, f1: 620 + (i * 263) % 640, d: 0.06, g: g * 0.3, a: 0.004, sh: 'lin' }); },
    roll: (b, t, d, g) => { rumble(b, t, d, g, 260, 9); b.tone({ t, f: 62, f1: 34, d: d * 0.8, g: 0.45 * g, a: 0.03, sh: 'lin' }); },
    neigh: (b, t, f, g) => b.tone({ t, type: 'sawtooth', f, f1: f * 0.58, d: 0.42, g: 0.28 * g, a: 0.02, sh: 'lin', vib: [13, 0.05], filt: BP(1300, 1.1) }),
    screech: (b, t, f, d, g) => { b.tone({ t, type: 'sawtooth', f, f1: f * 0.62, d, g: 0.22 * g, a: 0.02, sh: 'lin', vib: [24, 0.03], filt: BP(2600, 1.3) }); b.noise({ t, d: d * 0.8, g: 0.3 * g, a: 0.02, sh: 'lin', filt: BP(3400, 2) }); },
    wing: (b, t, g) => b.noise({ t, d: 0.17, g: 0.8 * g, a: 0.07, sh: 'lin', filt: BP(420, 1, 190) }),
  };
  const ATKV = { vol: 0.8, prio: 3, gap: 0.2 }, ATKH = { vol: 0.88, prio: 4, gap: 0.2 };
  const W24_SFX = {
    // Hades
    mount_gate_hound: [(b) => { [[0, 118], [0.13, 98], [0.27, 132]].forEach((q) => P3A.bark(b, q[0], q[1], 1.1)); b.tone({ t: 0.4, type: 'sawtooth', f: 62, f1: 48, d: 0.95, g: 0.5, a: 0.1, sh: 'lin', filt: BP(300, 1.3), am: [27, 0.7] }); P3A.howl(b, 0.55, 150, 0.8, 0.8); }, { vol: 0.85, prio: 4, gap: 0.8 }],
    atk_fork_lunge: [(b) => { P3A.whoosh(b, 0, 0.16, 1, 520, 2400); P3A.blow(b, 0.12, 0.75, 466.16); b.tone({ t: 0.13, type: 'triangle', f: 698.46, d: 0.34, g: 0.16, a: 0.001 }); }, ATKV],
    atk_fork_reap: [(b) => { P3A.whoosh(b, 0, 0.4, 1.1, 240, 1200); W4A.wail(b, 0.02, 220, 330, 0.4, 0.8); P3A.metal(b, 0.28, 0.3); }, ATKV],
    atk_cerberus_bites: [(b) => { P3A.bark(b, 0, 130, 1); b.noise({ t: 0.09, d: 0.035, g: 1.0, a: 0.0008, filt: BP(1900, 1.6) }); b.tone({ t: 0.09, f: 190, f1: 70, d: 0.12, g: 0.8, a: 0.001 }); snarl(b, 0.12, 0.24, 0.6, 380, 26); }, ATKV],
    atk_soul_tide: [(b) => { [[0, 330, 247], [0.09, 392, 294], [0.18, 294, 220]].forEach((q) => W4A.wail(b, q[0], q[1], q[2], 0.8, 0.8)); b.noise({ d: 0.95, g: 0.5, a: 0.35, sh: 'lin', filt: BP(500, 0.9, 1100), am: [9, 0.4] }); }, ATKH],
    atk_grave_quake: [(b) => { W4A.quake(b, 0, 1); for (let i = 0; i < 6; i++) b.noise({ t: 0.14 + i * 0.06, d: 0.03, g: 0.5, a: 0.001, filt: BP(700 + (i * 431) % 900, 3) }); W4A.wail(b, 0.12, 196, 147, 0.6, 0.5); }, ATKH],
    atk_dead_wail: [(b) => { [[0, 440, 349], [0.05, 523, 415], [0.1, 311, 233]].forEach((q) => W4A.wail(b, q[0], q[1], q[2], 0.85, 1.05)); b.tone({ f: 73.42, f1: 55, d: 0.9, g: 0.5, a: 0.06, sh: 'lin' }); }, ATKH],
    atk_helm_veil: [(b) => { P3A.metal(b, 0, 0.5); b.noise({ t: 0.03, d: 0.55, g: 0.75, a: 0.05, sh: 'lin', filt: LP(2600, 200, 0.9, 0.5) }); b.tone({ t: 0.03, f: 392, f1: 98, d: 0.55, g: 0.28, a: 0.02, sh: 'lin' }); }, { vol: 0.75, prio: 4, gap: 0.3 }],
    // Poseidon
    mount_sea_steeds: [(b) => { W4A.neigh(b, 0, 760, 1); W4A.neigh(b, 0.18, 640, 0.9); W4A.splash(b, 0.3, 0.5, 0.7); W4A.bubbles(b, 0.42, 7, 0.8); }, { vol: 0.85, prio: 4, gap: 0.8 }],
    atk_tide_lunge: [(b) => { P3A.whoosh(b, 0, 0.16, 1, 700, 2600); P3A.blow(b, 0.12, 0.7, 587.33); W4A.splash(b, 0.12, 0.32, 0.6); }, ATKV],
    atk_tide_reap: [(b) => { P3A.whoosh(b, 0, 0.36, 0.9, 300, 1300); W4A.splash(b, 0.1, 0.42, 0.75); b.tone({ type: 'triangle', f: 147, f1: 247, d: 0.34, g: 0.3, a: 0.08, sh: 'lin' }); }, ATKV],
    atk_breaker: [(b) => { W4A.swell(b, 0, 0.42, 0.9); W4A.splash(b, 0.4, 0.75, 1); b.tone({ t: 0.4, f: 96, f1: 36, d: 0.5, g: 0.8, a: 0.003 }); }, ATKH],
    atk_steed_charge: [(b) => { W4A.neigh(b, 0, 700, 1); for (let i = 0; i < 6; i++) { b.tone({ t: 0.06 + i * 0.075, f: 130, f1: 70, d: 0.05, g: 0.45, a: 0.002 }); b.noise({ t: 0.06 + i * 0.075, d: 0.05, g: 0.35, a: 0.002, filt: HP(2400) }); } }, ATKV],
    atk_geysers: [(b) => { W4A.bubbles(b, 0, 3, 0.9); b.noise({ t: 0.06, d: 0.5, g: 0.95, a: 0.03, sh: 'lin', filt: BP(600, 0.7, 2400) }); b.tone({ t: 0.05, f: 85, f1: 170, d: 0.3, g: 0.6, a: 0.01, sh: 'lin' }); }, ATKV],
    atk_earth_shaker: [(b) => { W4A.quake(b, 0, 1.05); W4A.roll(b, 0.1, 0.8, 0.7); W4A.splash(b, 0.16, 0.45, 0.45); }, ATKH],
    atk_deep_call: [(b) => { [[73.42, 0.5], [110, 0.34], [146.83, 0.2]].forEach((q) => b.tone({ type: 'sawtooth', f: q[0], f1: q[0] * 0.94, d: 0.95, g: q[1], a: 0.12, sh: 'hold', r: 0.35, vib: [4, 0.01], filt: LP(520, 900, 0.8, 0.4) })); b.noise({ d: 0.9, g: 0.3, a: 0.3, sh: 'lin', filt: BP(380, 1.1) }); W4A.bubbles(b, 0.3, 6, 0.6); }, ATKH],
    // Zeus
    mount_sky_eagle: [(b) => { W4A.screech(b, 0, 2300, 0.5, 1.2); W4A.screech(b, 0.38, 1950, 0.55, 1); [0.12, 0.34, 0.56].forEach((t) => W4A.wing(b, t, 0.9)); }, { vol: 0.85, prio: 4, gap: 0.8 }],
    atk_bolt_lance: [(b) => { P3A.whoosh(b, 0, 0.1, 0.8, 1200, 4200); crack(b, 0.08, 0.95); W4A.roll(b, 0.14, 0.45, 0.4); }, ATKV],
    atk_sky_sweep: [(b) => { P3A.whoosh(b, 0, 0.36, 1, 380, 1900); b.tone({ type: 'sawtooth', f: 98, d: 0.36, g: 0.26, a: 0.03, sh: 'lin', am: [58, 0.9], filt: LP(1900) }); crack(b, 0.26, 0.4); }, ATKV],
    atk_eagle_dive: [(b) => { W4A.screech(b, 0, 2500, 0.42, 1.2); b.noise({ d: 0.44, g: 0.8, a: 0.34, sh: 'lin', filt: BP(600, 1.2, 2600) }); P3A.blow(b, 0.4, 0.7); W4A.wing(b, 0.44, 0.8); }, ATKV],
    atk_falling_bolts: [(b) => { crack(b, 0, 1); crack(b, 0.05, 0.5); W4A.roll(b, 0.06, 0.55, 0.55); }, ATKV],
    atk_storm_lanes: [(b) => { [0, 0.045, 0.1].forEach((t, i) => crack(b, t, 0.85 - i * 0.15)); W4A.roll(b, 0.08, 0.9, 0.8); }, ATKH],
    atk_thunderclap: [(b) => { b.noise({ d: 0.1, g: 1.0, a: 0.0008, filt: HP(900) }); W4A.quake(b, 0, 1); W4A.roll(b, 0.08, 1.0, 0.9); }, ATKH],
    atk_ground_current: [(b) => { b.tone({ type: 'sawtooth', f: 73.42, f1: 110, d: 0.6, g: 0.4, a: 0.02, sh: 'lin', am: [50, 0.95], filt: LP(1500) }); for (let i = 0; i < 7; i++) b.noise({ t: i * 0.07, d: 0.035, g: 0.6, a: 0.0008, filt: BP(2300 + (i * 617) % 1900, 1.6) }); b.tone({ f: 100, f1: 44, d: 0.3, g: 0.7, a: 0.002 }); }, ATKH],
    atk_gather_storm: [(b) => { b.noise({ d: 0.55, g: 0.7, a: 0.5, sh: 'swell', filt: BP(280, 1.1, 2200), am: [11, 0.4] }); b.tone({ f: 55, f1: 110, d: 0.55, g: 0.5, a: 0.4, sh: 'lin' }); crack(b, 0.54, 0.9); W4A.roll(b, 0.6, 0.7, 0.7); }, ATKH],
    // the three endings of the road: no joke in these
    defeat_hades: [(b) => { const h = hitAt('hades', 1.1); // the ground opens, hands of the dead rise, one long fall, and it closes
      if (!b.rider) b.duck(0, 0.02, 1.8, 0.7);
      W4A.quake(b, h * 0.45, 0.8); b.tone({ t: h * 0.45, type: 'sawtooth', f: 48, f1: 70, d: 0.9, g: 0.4, a: 0.2, sh: 'lin', filt: LP(320), am: [15, 0.5] });
      [[0, 349, 262], [0.12, 415, 311], [0.24, 294, 196]].forEach((q) => W4A.wail(b, h - 0.35 + q[0], q[1], q[2], 1.1, 0.9)); b.tone({ t: h, f: 220, f1: 41, d: 1.2, g: 0.55, a: 0.03, sh: 'lin' });
      b.tone({ t: h + 1.45, f: 105, f1: 30, d: 0.6, g: 1.0, a: 0.002 }); b.noise({ t: h + 1.45, d: 0.2, g: 0.85, a: 0.001, filt: LP(1100) }); P3A.metal(b, h + 1.5, 0.6); }, KILLV],
    defeat_poseidon: [(b) => { const h = hitAt('poseidon', 1.1); // the wave stands up, falls, drags back out over the stones
      if (!b.rider) b.duck(0, 0.02, 1.8, 0.7);
      W4A.swell(b, h - 0.75, 0.75, 1); W4A.splash(b, h, 1.1, 1.15); b.tone({ t: h, f: 110, f1: 30, d: 0.85, g: 1.0, a: 0.002 });
      b.noise({ t: h + 0.6, d: 1.3, g: 0.4, a: 0.4, sh: 'lin', filt: BP(1500, 0.8, 420), am: [18, 0.35] }); W4A.bubbles(b, h + 0.9, 9, 0.7); [73.42, 110].forEach((f) => b.tone({ t: h + 0.1, type: 'sawtooth', f, d: 1.6, g: 0.12, a: 0.05, filt: LP(480, 200, 0.7, 1.4) })); }, KILLV],
    defeat_zeus: [(b) => { const h = hitAt('zeus', 1.1); // the air goes still, one bolt, a long roll and ash falling
      if (!b.rider) b.duck(0, 0.02, 1.8, 0.7);
      b.noise({ t: h - 0.8, d: 0.78, g: 0.5, a: 0.7, sh: 'swell', filt: BP(300, 1.2, 3000) }); b.tone({ t: h - 0.8, f: 55, f1: 165, d: 0.78, g: 0.35, a: 0.6, sh: 'lin' });
      crack(b, h, 1.2); crack(b, h + 0.03, 0.7); b.tone({ t: h, f: 130, f1: 28, d: 0.9, g: 1.0, a: 0.001 }); W4A.roll(b, h + 0.08, 1.9, 1); for (let i = 0; i < 8; i++) b.noise({ t: h + 1.15 + i * 0.09, d: 0.04, g: 0.34 - i * 0.03, a: 0.002, filt: BP(1200 + (i * 733) % 1500, 2.5) }); }, KILLV],
    portal_arrive: [(b) => { // out of the light and onto new ground: the swirl unwinds, two feet land, an open fifth
      b.noise({ d: 0.5, g: 0.8, a: 0.02, sh: 'lin', filt: BP(4600, 1.4, 420) }); b.tone({ f: 1480, f1: 240, d: 0.42, g: 0.24, a: 0.01, sh: 'lin', vib: [14, 0.04] });
      b.tone({ t: 0.42, f: 130, f1: 52, d: 0.22, g: 0.9, a: 0.002 }); b.noise({ t: 0.42, d: 0.09, g: 0.5, a: 0.001, filt: LP(1400) }); [293.66, 440, 587.33, 880].forEach((f, i) => b.tone({ t: 0.5 + i * 0.05, type: 'triangle', f, d: 0.85, g: 0.17, a: 0.01 }));
    }, { vol: 0.85, prio: 5, gap: 0.5 }],
  };
  Object.keys(W24_SFX).forEach((n) => def(n, W24_SFX[n][0], W24_SFX[n][1]));

  // ------------------------------------------------------------------ BOSSES2 PA: the duel scenes
  const B2_SFX = {
    betray_turn: [(b) => { // the hand is pulled away: the music drops to a third, a low string turns sour, a blade slides out
      if (!b.rider) b.duck(0.3, 0.06, 1.0, 0.7);
      b.tone({ type: 'sawtooth', f: 146.83, f1: 138.59, d: 0.8, g: 0.3, a: 0.04, sh: 'lin', filt: LP(760), vib: [6, 0.012] }); b.tone({ type: 'sawtooth', f: 155.56, d: 0.8, g: 0.22, a: 0.05, sh: 'lin', filt: LP(700) });
      b.tone({ f: 98, f1: 46, d: 0.5, g: 0.9, a: 0.003 }); b.noise({ t: 0.16, d: 0.26, g: 0.42, a: 0.1, sh: 'lin', filt: BP(2600, 2.4, 5200) }); b.tone({ t: 0.34, type: 'triangle', f: 1976, d: 0.24, g: 0.14, a: 0.002 });
    }, { vol: 0.85, prio: 5, gap: 0.8 }],
    join_rise: [(b) => { // light comes up from the road and lifts them: a warm chord that climbs
      b.noise({ d: 0.6, g: 0.3, a: 0.3, sh: 'swell', filt: BP(700, 1.1, 3600) });
      [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) => b.pluck({ t: 0.05 + i * 0.1, f, dec: 0.8, g: 0.36, br: 0.7 }));
      [146.83, 220].forEach((f) => b.tone({ type: 'triangle', f, f1: f * 2, d: 0.62, g: 0.12, a: 0.4, sh: 'lin' }));
    }, { vol: 0.75, prio: 5, gap: 0.4 }],
    join_land: [(b) => { // the badge drops into its slot: a click, a bright double bell
      b.noise({ d: 0.03, g: 0.5, a: 0.001, filt: HP(2600) }); b.tone({ f: 220, f1: 130, d: 0.1, g: 0.45, a: 0.002 });
      [[0.02, 1174.66], [0.1, 1760]].forEach((q) => { b.tone({ t: q[0], type: 'triangle', f: q[1], d: 0.4, g: 0.28, a: 0.002 }); b.tone({ t: q[0], f: q[1] * 2, d: 0.18, g: 0.06, a: 0.002 }); });
    }, { vol: 0.7, prio: 5, gap: 0.3 }],
    mount_call: [(b) => { // two fingers in the mouth: a rising whistle, and an answer far up the road
      b.tone({ t: 0, f: 1250, f1: 2350, d: 0.2, g: 0.34, a: 0.02, sh: 'lin' }); b.tone({ t: 0.21, f: 2350, f1: 1750, d: 0.24, g: 0.3, a: 0.01, sh: 'lin', vib: [16, 0.02] }); b.noise({ d: 0.42, g: 0.12, a: 0.03, filt: BP(2100, 3, 2600) });
      b.tone({ t: 0.5, type: 'sawtooth', f: 165, f1: 233, d: 0.45, g: 0.18, a: 0.12, sh: 'lin', vib: [5, 0.02], filt: BP(620, 1.6) });
    }, { vol: 0.8, prio: 5, gap: 0.5 }],
    shield_drop: [(b) => { // bronze flung away: a whoosh, a clang, a rolling ring that rattles flat
      P3A.whoosh(b, 0, 0.24, 0.7, 500, 1700); P3A.metal(b, 0.22, 1.6); b.tone({ t: 0.22, f: 140, f1: 60, d: 0.24, g: 0.8, a: 0.002 });
      for (let i = 0; i < 9; i++) { const t = 0.48 + 0.62 * (1 - Math.pow(0.78, i)); b.tone({ t, type: 'square', f: 420 + (i % 2) * 40, d: 0.07, g: 0.1 * (1 - i * 0.07), a: 0.001, filt: BP(1100, 0.9) }); }
      b.noise({ t: 0.6, d: 0.7, g: 0.55, a: 0.12, sh: 'swell', filt: LP(900, 260, 0.8, 0.6) });
    }, { vol: 0.85, prio: 5, gap: 0.8 }],
    helm_vanish: [(b) => { // the Helm closes and he is gone: air sucked in, one low bell, whispers
      b.noise({ d: 0.5, g: 0.6, a: 0.42, sh: 'swell', filt: BP(2400, 1.6, 300) }); b.tone({ f: 330, f1: 82, d: 0.55, g: 0.35, a: 0.05, sh: 'lin' });
      [98, 233.08, 277.18].forEach((f, i) => b.tone({ t: 0.5, type: i ? 'triangle' : 'sine', f, d: 1.1, g: i ? 0.13 : 0.6, a: 0.004 }));
      for (let i = 0; i < 6; i++) b.noise({ t: 0.75 + i * 0.13, d: 0.12, g: 0.18, a: 0.05, sh: 'lin', filt: BP(3200 + (i * 517) % 1700, 5) });
    }, { vol: 0.85, prio: 5, gap: 0.8 }],
    sea_rise: [(b) => { // the sea comes over the road
      W4A.swell(b, 0, 0.8, 0.9); W4A.splash(b, 0.7, 0.8, 1); b.tone({ t: 0.7, f: 92, f1: 34, d: 0.8, g: 0.9, a: 0.003 }); W4A.bubbles(b, 1.0, 8, 0.5);
    }, { vol: 0.88, prio: 5, gap: 0.8 }],
    sky_black: [(b) => { // the light goes out of the sky, then two cracks and a long roll
      b.tone({ f: 196, f1: 49, d: 0.7, g: 0.4, a: 0.05, sh: 'lin' }); b.noise({ d: 0.5, g: 0.4, a: 0.4, sh: 'swell', filt: BP(2200, 1.2, 400) });
      crack(b, 0.5, 1); crack(b, 0.72, 0.8); W4A.roll(b, 0.56, 1.4, 1);
    }, { vol: 0.9, prio: 5, gap: 0.8 }],
  };
  Object.keys(B2_SFX).forEach((n) => def(n, B2_SFX[n][0], B2_SFX[n][1]));

  // ------------------------------------------------------------------ TUTORIAL C.5: the prologue
  const PRO_SFX = {
    pro_ok: [(b) => { // a step done: two short notes going up
      [[0, 659.26], [0.075, 987.77]].forEach((q) => { b.tone({ t: q[0], type: 'triangle', f: q[1], d: 0.2, g: 0.42, a: 0.003 }); b.tone({ t: q[0], f: q[1] * 2, d: 0.1, g: 0.08, a: 0.003 }); });
    }, { vol: 0.6, prio: 4, gap: 0.12 }],
    pro_retry: [(b) => { // not this one: two soft low notes, a question more than a punishment
      [[0, 246.94], [0.13, 207.65]].forEach((q) => b.tone({ t: q[0], type: 'triangle', f: q[1], d: 0.24, g: 0.5, a: 0.012, filt: LP(900) }));
      b.noise({ d: 0.05, g: 0.12, a: 0.004, filt: LP(600) });
    }, { vol: 0.55, prio: 4, gap: 0.25 }],
    pro_strike: [(b) => { // the biggest thunder on the road: three cracks in one, the ground answers, a long roll away
      if (!b.rider) b.duck(0, 0.02, 1.6, 0.8);
      crack(b, 0, 1.25); crack(b, 0.035, 0.9); crack(b, 0.12, 0.6);
      b.tone({ f: 150, f1: 26, d: 1.1, g: 1.1, a: 0.001 }); b.tone({ t: 0.02, type: 'sawtooth', f: 62, f1: 34, d: 0.8, g: 0.35, a: 0.004, filt: LP(420) });
      W4A.quake(b, 0.04, 1); W4A.roll(b, 0.12, 2.1, 1.05); W4A.roll(b, 0.75, 1.3, 0.5);
    }, { vol: 1.0, prio: 6, gap: 1 }],
    pro_fall: [(b) => { // 2.6 s of wind: it swells, whistles past the ears and drops
      b.noise({ d: 2.6, g: 0.75, a: 0.7, sh: 'lin', filt: BP(420, 0.9, 1500), am: [7, 0.25] });
      b.noise({ t: 0.15, d: 2.3, g: 0.3, a: 1.1, sh: 'lin', filt: BP(1900, 3.2, 3400), am: [4.5, 0.4] });
      b.tone({ t: 0.1, f: 520, f1: 150, d: 2.3, g: 0.12, a: 0.5, sh: 'lin', vib: [5, 0.03] });
    }, { vol: 0.75, prio: 5, gap: 1 }],
    pro_gear: [(b) => { // a strap gives: a small metal ping that rings on
      [[1318.5, 0.3, 0.5], [2093, 0.13, 0.34], [3322, 0.07, 0.2]].forEach((q) => b.tone({ type: 'triangle', f: q[0], d: q[2], g: q[1], a: 0.001 }));
      b.noise({ d: 0.03, g: 0.4, a: 0.0008, filt: HP(4200) });
    }, { vol: 0.6, prio: 4, gap: 0.1 }],
    pro_land: [(b) => { // flat on the road: a thud, a little bounce, dust and pebbles
      b.tone({ f: 120, f1: 40, d: 0.32, g: 1.0, a: 0.002 }); b.noise({ d: 0.12, g: 0.75, a: 0.001, filt: LP(900) });
      b.tone({ t: 0.2, f: 95, f1: 50, d: 0.14, g: 0.45, a: 0.002 }); b.noise({ t: 0.06, d: 0.5, g: 0.3, a: 0.05, sh: 'lin', filt: BP(1500, 0.7, 700) });
      for (let i = 0; i < 5; i++) b.noise({ t: 0.26 + i * 0.075, d: 0.025, g: 0.3 - i * 0.045, a: 0.001, filt: BP(2100 + (i * 541) % 1300, 3) });
    }, { vol: 0.9, prio: 5, gap: 0.5 }],
  };
  Object.keys(PRO_SFX).forEach((n) => def(n, PRO_SFX[n][0], PRO_SFX[n][1]));

  // ------------------------------------------------------------------ ECONOMY §1.3, §7.1: Fate Thread pickups, hero training
  // All under 0.7 s. fate_pickup honours the `pitch` opt (core raises it for a quick run of pickups).
  const ECON_SFX = {
    fate_pickup: [(b) => { // a harp pluck: triangle 1175 Hz, 180 ms exponential decay, plus a sine 2350 Hz at 30% for 120 ms
      b.tone({ type: 'triangle', f: 1175, d: 0.18, g: 0.5, a: 0.002 });
      b.tone({ f: 2350, d: 0.12, g: 0.15, a: 0.002 });
    }, { vol: 0.55, prio: 3, gap: 0.04 }],
    fate_skein: [(b) => { // a harp glissando 784/988/1175/1568 Hz, 70 ms apart (500 ms in all), plus a high noise shimmer
      [784, 987.77, 1174.66, 1567.98].forEach((f, i) => {
        b.tone({ t: i * 0.07, type: 'triangle', f, d: 0.5 - i * 0.07, g: 0.34, a: 0.002 });
        b.tone({ t: i * 0.07, f: f * 2, d: 0.12, g: 0.06, a: 0.002 });
      });
      b.noise({ t: 0.05, d: 0.3, g: 0.15, a: 0.02, sh: 'lin', filt: HP(6000) });
    }, { vol: 0.7, prio: 4, gap: 0.3 }],
    hero_train: [(b) => { // an anvil: band-passed noise 2.5 kHz 40 ms + square 880 Hz 150 ms + sine 1320 Hz 250 ms
      b.noise({ d: 0.04, g: 1.2, a: 0.0005, filt: BP(2500, 1.4) });
      b.tone({ type: 'square', f: 880, d: 0.15, g: 0.12, a: 0.001, filt: LP(4000) });
      b.tone({ f: 1320, d: 0.25, g: 0.3, a: 0.001 });
      b.tone({ f: 2640, d: 0.08, g: 0.06, a: 0.001 });
    }, { vol: 0.7, prio: 3, gap: 0.08 }],
    hero_max: [(b) => { // a brass swell 392/494/587/784 Hz over 600 ms, plus two coins pitched 1.3 and 1.5
      [392, 493.88, 587.33, 783.99].forEach((f, i) => b.tone({
        type: 'sawtooth', f, d: 0.6, g: 0.07, a: 0.18, sh: 'hold', r: 0.2, det: (i & 1 ? 5 : -5), filt: LP(900, 2800, 0.7, 0.4),
      }));
      b.tone({ f: 196, d: 0.6, g: 0.3, a: 0.15, sh: 'hold', r: 0.2 });
      b.sub('coin', 0.1, { pitch: 1.3 });
      b.sub('coin', 0.22, { pitch: 1.5 });
    }, { vol: 0.8, prio: 4, gap: 0.4 }],
  };
  Object.keys(ECON_SFX).forEach((n) => def(n, ECON_SFX[n][0], ECON_SFX[n][1]));

  // ROAD GOALS: a streak tier (opts.pitch climbs with the tier), a streak lost, a new best distance
  const GOAL_SFX = {
    streak_up: [(b) => { // two quick lyre notes an octave apart (they fit every chord at every pitch: D, G, A, D, G) over a soft drum: 0.35 s
      b.pluck({ f: 293.66, dec: 0.5, g: 0.5, br: 0.75 }); b.pluck({ t: 0.06, f: 587.33, dec: 0.6, g: 0.55, br: 0.8 });
      b.tone({ t: 0.06, type: 'triangle', f: 1174.66, d: 0.18, g: 0.14, a: 0.002 });
      b.tone({ f: 98, f1: 60, d: 0.12, g: 0.35, a: 0.002 });
    }, { vol: 0.6, prio: 4, gap: 0.15 }],
    surge_horn: [(b) => { // the bearer's war horn: D, then A, over one drum: 0.9 s
      hornPair(b, 0, 0.35, 0.3, 73.42, 146.83, 700); hornPair(b, 0.38, 0.5, 0.34, 110, 220, 900);
      b.tone({ f: 80, f1: 44, gt: 0.18, d: 0.3, g: 0.6, a: 0.002 });
    }, { vol: 0.8, prio: 5, gap: 1 }],
    surge_break: [(b) => { // the pole snaps, a deep drum, and the wave runs out: 0.9 s
      b.noise({ d: 0.05, g: 1.1, a: 0.0005, filt: BP(1900, 1.2) }); b.noise({ t: 0.05, d: 0.04, g: 0.7, a: 0.0005, filt: BP(1200, 1.2) });
      b.tone({ t: 0.04, f: 120, f1: 38, gt: 0.3, d: 0.55, g: 0.9, a: 0.002 });
      b.noise({ t: 0.06, d: 0.7, g: 0.9, a: 0.12, sh: 'lin', filt: BP(400, 1.1, 3200) });
      [293.66, 440, 587.33].forEach((f, i) => b.pluck({ t: 0.1 + i * 0.07, f, dec: 0.9, g: 0.4, br: 0.8 }));
    }, { vol: 0.7, prio: 5, gap: 0.5 }],
    new_best: [(b) => { // a short fanfare: D F# A D, the last one held with a shimmer: 0.9 s
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        b.tone({ t: i * 0.09, type: 'triangle', f, d: i === 3 ? 0.55 : 0.2, g: 0.34, a: 0.003 });
        b.tone({ t: i * 0.09, type: 'square', f: f / 2, d: i === 3 ? 0.5 : 0.16, g: 0.07, a: 0.006, filt: LP(2200) });
      });
      b.noise({ t: 0.27, d: 0.5, g: 0.16, a: 0.02, sh: 'lin', filt: HP(6000) });
    }, { vol: 0.75, prio: 5, gap: 1 }],
  };
  Object.keys(GOAL_SFX).forEach((n) => def(n, GOAL_SFX[n][0], GOAL_SFX[n][1]));

  // Names not in the tables: look them up in G.DATA and give them a fitting generic sound.
  const GENERIC = {
    shot: (b) => { b.noise({ d: 0.04, g: 0.3, a: 0.001, filt: BP(2200, 1) }); b.tone({ f: 700, f1: 500, d: 0.05, g: 0.12, a: 0.002 }); },
    whoosh: (b) => b.noise({ d: 0.14, g: 0.9, a: 0.03, sh: 'lin', filt: BP(700, 1.2, 300) }),
    thud: (b) => { b.tone({ f: 100, f1: 60, d: 0.12, g: 0.5, a: 0.002 }); b.noise({ d: 0.05, g: 0.3, a: 0.001, filt: LP(900) }); },
    chime: (b) => b.tone({ f: 990, d: 0.2, g: 0.18, a: 0.003 }),
    ability: (b) => { b.noise({ d: 0.35, g: 0.4, sh: 'swell', filt: BP(1500, 0.8) }); b.pluck({ t: 0.35, f: 587.33, dec: 0.8, g: 0.35 }); },
    growl: (b) => snarl(b, 0, 0.3, 0.8, 500, 18),
    roar: (b) => { b.tone({ type: 'sawtooth', f: 85, d: 0.8, g: 0.5, a: 0.1, sh: 'lin', vib: [4, 0.05], filt: BP(400, 1.2) }); b.noise({ d: 0.8, g: 0.5, a: 0.1, sh: 'lin', filt: BP(400, 1.2) }); },
  };
  const ARCH = {
    straight: 'shot', homing: 'shot', ricochet: 'shot', radial: 'shot', mark: 'chime', tether: 'chime',
    boomerang: 'whoosh', sweep: 'whoosh', orbit: 'whoosh', cone: 'whoosh',
    lob: 'thud', zone: 'thud', burst: 'thud', strip: 'thud', summon: 'thud', pulse: 'chime', aura: 'chime', special: 'shot',
  };
  function dyn(name) {
    if (MISS[name]) return null;
    let res = null;
    try {
      const D = G.DATA || {};
      const i = name.indexOf('_');
      const pre = i > 0 ? name.slice(0, i) : '';
      const id = i > 0 ? name.slice(i + 1) : '';
      if (pre === 'fire' && D.WEAPONS) {
        const own = D.WEAPONS[id];
        let base = own && (own.evolvedFrom || own.base || own.baseId);
        if (!base) {
          for (const k in D.WEAPONS) {
            const ev = D.WEAPONS[k] && D.WEAPONS[k].evolution;
            if (ev && (ev.id === id || ev.evolvedId === id)) { base = k; break; }
          }
        }
        if (base && R['fire_' + base] && !R['fire_' + base].loop) res = Object.assign({}, R['fire_' + base], { name, evolved: true });
        else if (own) {
          const kind = ARCH[String(own.behaviour || own.archetype || '').split(/[^a-z]/)[0]] || 'shot';
          def(name, GENERIC[kind], { vol: 0.4, prio: 1, dens: 'w', bus: 'w', jitter: 0.05, gap: 0.05, weapon: id });
          res = R[name];
        }
      } else if (pre === 'ability' && D.RUNNERS && D.RUNNERS[id]) {
        def(name, GENERIC.ability, { vol: 0.8, prio: 4, gap: 0.3 });
        res = R[name];
      } else if (pre === 'atk') {
        let src = null;
        if (D.BOSSES) {
          for (const r in D.BOSSES) {
            const at = D.BOSSES[r] && D.BOSSES[r].attacks;
            const a = at && at[id];
            if (a) { ATTACK_RUNNER[id] = r; src = a.source || a.src || a.weapon || a.from || ''; break; }
          }
        }
        if (src !== null) {
          const s = String(src).replace(/^fire_|^ability_/, '');
          const fn = weaponFn(s) || A[s] || GENERIC.growl;
          def(name, fn, { rider: !!(weaponFn(s) || A[s]), vol: 0.75, prio: 3, gap: 0.2 });
          res = R[name];
        } else if (D.ENEMIES && D.ENEMIES[id]) {
          def(name, GENERIC.growl, { vol: 0.5, prio: 2, gap: 0.2 });
          res = R[name];
        }
      } else if (pre === 'mount' && D.BOSSES) {
        for (const r in D.BOSSES) {
          if (D.BOSSES[r] && D.BOSSES[r].mountId === id) { MOUNT_RUNNER[id] = r; def(name, GENERIC.roar, { vol: 0.8, prio: 4, gap: 0.8 }); res = R[name]; break; }
        }
      } else if ((pre === 'betray' || pre === 'motif') && D.RUNNERS && D.RUNNERS[id]) {
        def(name, GENERIC.chime, { vol: 0.7, prio: 5, gap: 2.0 });
        res = R[name];
      }
    } catch (e) { res = null; }
    if (!res) MISS[name] = true;
    else R[name] = res;
    return res;
  }

  // ------------------------------------------------------------------ playing
  function prune(E) {
    const t = E.clock;
    const v = E.voices;
    let j = 0;
    for (let i = 0; i < v.length; i++) {
      if (v[i].end > t) v[j++] = v[i];
      else if (E.live) { try { v[i].g.disconnect(); } catch (e) { /* already gone */ } } // offline: keep it in the render
    }
    v.length = j;
  }
  function killVoice(E, v, t) {
    try {
      const p = v.g.gain;
      p.cancelScheduledValues(t);
      p.setValueAtTime(v.vol, t);
      p.linearRampToValueAtTime(0, t + 0.015);
    } catch (e) { /* ignore */ }
    for (let i = 0; i < v.srcs.length; i++) { try { v.srcs[i].stop(t + 0.02); } catch (e) { /* ignore */ } }
  }
  function steal(E, prio) {
    let vi = -1;
    for (let i = 0; i < E.voices.length; i++) {
      const v = E.voices[i];
      if (v.prio > prio) continue;
      const c = vi < 0 ? null : E.voices[vi];
      if (!c || v.prio < c.prio || (v.prio === c.prio && v.t0 < c.t0)) vi = i;
    }
    if (vi < 0) return false;
    killVoice(E, E.voices[vi], E.clock);
    E.voices.splice(vi, 1);
    E.stats.stolen++;
    return true;
  }
  function densFactor(E, grp, t) {
    const arr = E.dens[grp];
    while (arr.length && arr[0] < t - 0.5) arr.shift();
    arr.push(t);
    const rate = arr.length * 2;
    const ref = DENS_REF[grp] || 8;
    return rate > ref ? Math.sqrt(ref / rate) : 1;
  }
  // Count thinning: true when the group already started `cap` voices in the last 0.5 s.
  function densFull(E, grp, t, cap) {
    const arr = E.densOn[grp];
    while (arr.length && arr[0] < t - 0.5) arr.shift();
    return arr.length >= cap;
  }
  // Same-name calls within the sound's gap merge into the voice already playing (a small boost, no new voice).
  function recent(E, name, t, gap) {
    let arr = E.last[name];
    if (!arr) { arr = []; E.last[name] = arr; }
    for (let i = arr.length - 1; i >= 0; i--) if (arr[i] < t - 12) arr.splice(i, 1);
    for (let i = 0; i < arr.length; i++) if (Math.abs(t - arr[i]) < gap) return true;
    arr.push(t);
    if (arr.length > 6) arr.shift();
    return false;
  }
  function mergeBoost(E, name, t) {
    for (let i = E.voices.length - 1; i >= 0; i--) {
      const v = E.voices[i];
      if (v.name !== name) continue;
      if (v.boost < 1.45 && t >= v.t0 && t < v.end) {
        v.boost *= 1.1;
        try { v.g.gain.setTargetAtTime(v.vol * v.boost, Math.max(t, v.t0), 0.004); } catch (e) { /* ignore */ }
      }
      return;
    }
  }
  function infer(E, name, opts, t) {
    const ms = E.ms;
    let r = null;
    if (name.indexOf('mount_') === 0) r = MOUNT_RUNNER[name.slice(6)];
    else if (name.indexOf('atk_') === 0) r = ATTACK_RUNNER[name.slice(4)];
    else if (name.indexOf('dragon_') === 0) r = 'medea';
    if (r) { ms.lastBoss = r; ms.lastBossAt = t; }
    const airFresh = ms.exp.airborne !== undefined && t - ms.exp.airborne < 10;
    if (!airFresh) {
      if (name === 'atk_take_off' || name === 'atk_strafing_run') ms.airborne = true;
      else if (name === 'atk_crash_landing' || name === 'dragon_land' || name === 'boss_defeated' || name.indexOf('mount_') === 0) ms.airborne = false;
    }
  }

  // The heart of it: schedule sound `name` at time t on engine E.
  function playAt(E, name, opts, t) {
    if (typeof name !== 'string' || !name) return false;
    const d = R[name] || dyn(name);
    if (!d || typeof d.fn !== 'function') return false;
    opts = opts && typeof opts === 'object' ? opts : {};
    if (!isFinite(t)) return false;
    if (d.loop) return loopPlay(E, name, d, opts, t);
    if (recent(E, name, t, d.gap)) { E.stats.merged++; mergeBoost(E, name, t); return false; }
    infer(E, name, opts, t);
    // betrayal and the hand-off card remember who betrayed, for the cartoon tail and the motif
    let betrayer = null;
    let motifFor = null;
    if (name === 'betrayal') {
      betrayer = opts.runner || opts.betrayer || opts.runnerId || opts.id || null;
      if (!betrayer && E.ms.lastBoss && t - E.ms.lastBossAt < 600) betrayer = E.ms.lastBoss;
      E.ms.betrayAt = t;
      E.ms.betrayer = betrayer;
      if (betrayer && (E.ms.exp.runner === undefined || t - E.ms.exp.runner > 10)) E.ms.runner = betrayer;
    } else if (name === 'card_slam' && t - E.ms.betrayAt < 25 && E.ms.betrayer) {
      motifFor = E.ms.betrayer;
      E.ms.betrayAt = -1e9;
    }
    if (MUTED && E.live) return false;
    prune(E);
    if (d.dens && DENS_CAP[d.dens] && densFull(E, d.dens, t, DENS_CAP[d.dens] * (d.prio >= 3 ? 1.5 : 1))) { E.stats.thinned++; return false; }
    if (E.voices.length >= MAX_VOICES && !steal(E, d.prio)) { E.stats.dropped++; return false; }
    let vol = d.vol * clamp(fin(opts.vol, 1), 0, 2);
    if (d.dens) vol *= densFactor(E, d.dens, t);
    if (!(vol > 0.0005)) return false;
    let pitch = clamp(fin(opts.pitch, 1), 0.25, 4);
    if (d.jitter) pitch *= 1 + (Math.random() * 2 - 1) * d.jitter;
    if (name === 'coin') {
      const c = E.coin;
      c.step = t - c.t < 0.4 ? Math.min(12, c.step + 1) : 0;
      c.t = t;
      pitch *= ST(c.step);
    }
    const evolved = d.evolved || (opts.evolved && d.weapon);
    if (d.rider) pitch *= ST(-5);
    if (evolved) pitch *= ST(3);
    const ctx = E.ctx;
    const vg = ctx.createGain();
    vg.gain.value = vol;
    let node = vg;
    if (d.rider) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1500;
      lp.Q.value = 0.6;
      node.connect(lp);
      node = lp;
    }
    let pan = fin(opts.pan, NaN);
    if (!isFinite(pan) && isFinite(fin(opts.x, NaN))) {
      const vw = (G.DATA && G.DATA.VIEW && fin(G.DATA.VIEW.w, 960)) || 960;
      pan = (clamp(opts.x / vw, 0, 1) * 2 - 1) * 0.6;
    }
    if (isFinite(pan) && Math.abs(pan) > 0.01 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p);
      node = p;
    }
    node.connect(d.bus === 'w' ? E.wbus : E.sfx);
    const voice = { name, prio: d.prio, t0: t, end: t + 0.05, srcs: [], g: vg, vol, boost: 1 };
    E.voices.push(voice); // pushed first so nested sub-sounds count it
    try {
      const b = mkB(E, voice, vg, t, pitch);
      b.rider = d.rider;
      b.betrayer = betrayer;
      b.motifFor = motifFor;
      d.fn(b, opts);
      if (evolved) {
        const g2 = ctx.createGain();
        g2.gain.value = 0.4;
        g2.connect(vg);
        const c = b.child(2, g2);
        d.fn(c, opts);
        c.done();
      }
      voice.end = Math.max(b.end, t) + 0.05;
    } catch (e) {
      killVoice(E, voice, t);
      voice.end = t;
    }
    E.stats.played++;
    if (d.dens && E.densOn[d.dens]) E.densOn[d.dens].push(t);
    if (E.voices.length > E.stats.maxVoices) E.stats.maxVoices = E.voices.length;
    if (E.log && E.log.length < 5000) E.log.push([name, Math.round(t * 1000) / 1000]);
    return true;
  }

  // ------------------------------------------------------------------ loops
  function loopPlay(E, name, d, opts, t) {
    const hold = clamp(fin(opts.dur, d.hold), 0.1, 600);
    const L0 = E.loops[name];
    if (L0) { L0.end = Math.max(L0.end, t + hold); return true; }
    if (MUTED && E.live) return false;
    const vol = clamp(d.vol * clamp(fin(opts.vol, 1), 0, 2), 0, 2);
    if (!(vol > 0.0005)) return false;
    const ctx = E.ctx;
    const L = { name, end: t + hold, srcs: [], vol, t0: t };
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(vol, t + 0.25);
    lg.connect(d.bus === 'w' ? E.wbus : E.sfx);
    L.g = lg;
    let pitch = clamp(fin(opts.pitch, 1), 0.25, 4);
    const evolved = d.evolved || (opts.evolved && d.weapon);
    if (evolved) pitch *= ST(3);
    try {
      const b = mkB(E, L, lg, t, pitch);
      d.fn(b, opts);
      if (evolved) {
        const g2 = ctx.createGain();
        g2.gain.value = 0.4;
        g2.connect(lg);
        d.fn(b.child(2, g2), opts);
      }
    } catch (e) {
      for (let i = 0; i < L.srcs.length; i++) { try { L.srcs[i].stop(t); } catch (e2) { /* ignore */ } }
      return false;
    }
    E.loops[name] = L;
    if (!E.live) fadeLoop(E, L, L.end); // offline renders know the end up front
    else ensureTicker();
    return true;
  }
  function fadeLoop(E, L, t) {
    if (E.loops[L.name] === L) delete E.loops[L.name];
    try {
      const p = L.g.gain;
      if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
      else { p.cancelScheduledValues(t); p.setValueAtTime(t < L.t0 + 0.25 ? L.vol * Math.max(0, (t - L.t0) / 0.25) : L.vol, t); }
      p.linearRampToValueAtTime(0, t + 0.35);
    } catch (e) { /* ignore */ }
    for (let i = 0; i < L.srcs.length; i++) { try { L.srcs[i].stop(t + 0.4); } catch (e) { /* ignore */ } }
    L.stopAt = t + 0.5;
    E.dying.push(L);
  }
  function loopTick(E, now) {
    for (const k in E.loops) { const L = E.loops[k]; if (now >= L.end) fadeLoop(E, L, now); }
    for (let i = E.dying.length - 1; i >= 0; i--) {
      if (now > E.dying[i].stopAt) { try { E.dying[i].g.disconnect(); } catch (e) { /* ignore */ } E.dying.splice(i, 1); }
    }
  }

  // ------------------------------------------------------------------ music ducking
  function duck(E, t, level, attack, hold, release) {
    const until = t + attack + hold;
    if (E.duckUntil > until && E.duckLevel <= level) return; // a deeper, longer duck is already on
    const p = E.duckG.gain;
    try {
      if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
      else { p.cancelScheduledValues(t); p.setValueAtTime(E.duckUntil > t ? E.duckLevel : 1, t); }
      p.linearRampToValueAtTime(level, t + attack);
      p.setValueAtTime(level, until);
      p.linearRampToValueAtTime(1, until + release);
    } catch (e) { /* ignore */ }
    E.duckUntil = until;
    E.duckLevel = level;
  }

  // ------------------------------------------------------------------ music (§13.6)
  // Pre-written 4-bar lead motifs for the aulos: [step (16ths), semitones from D, length in steps].
  const PHRASES_RAW = [
    [[0, 7, 4], [4, 8, 2], [6, 7, 2], [8, 5, 4], [12, 4, 4], [16, 5, 2], [18, 4, 2], [20, 1, 4], [24, 0, 8], [32, 7, 4], [36, 8, 2], [38, 10, 2], [40, 12, 6], [46, 10, 2], [48, 8, 4], [52, 7, 4], [56, 4, 4], [60, 1, 2], [62, 0, 2]],
    [[0, 0, 2], [2, 1, 2], [4, 4, 4], [8, 5, 2], [10, 4, 2], [12, 1, 4], [16, 0, 8], [24, -2, 4], [28, 0, 4], [32, 4, 2], [34, 5, 2], [36, 7, 4], [40, 8, 2], [42, 7, 2], [44, 5, 4], [48, 4, 4], [52, 1, 4], [56, 0, 8]],
    [[0, 12, 6], [6, 10, 2], [8, 8, 4], [12, 7, 4], [16, 8, 2], [18, 7, 2], [20, 5, 2], [22, 4, 2], [24, 5, 8], [32, 4, 4], [36, 1, 4], [40, 4, 4], [44, 5, 4], [48, 7, 12], [60, 5, 4]],
    [[0, 7, 2], [2, 7, 2], [4, 8, 2], [6, 7, 2], [8, 5, 2], [10, 4, 2], [12, 5, 4], [16, 4, 2], [18, 4, 2], [20, 5, 2], [22, 4, 2], [24, 1, 2], [26, 0, 2], [28, 1, 4], [32, 0, 2], [34, 1, 2], [36, 4, 2], [38, 5, 2], [40, 7, 4], [44, 8, 4], [48, 7, 2], [50, 5, 2], [52, 4, 2], [54, 1, 2], [56, 0, 8]],
    [[0, 4, 8], [8, 5, 4], [12, 7, 4], [16, 8, 8], [24, 7, 8], [32, 10, 4], [36, 8, 4], [40, 7, 4], [44, 5, 4], [48, 4, 8], [56, 0, 8]],
    [[0, -5, 4], [4, 0, 4], [8, 1, 4], [12, 4, 4], [16, 5, 6], [22, 4, 2], [24, 1, 8], [32, 0, 2], [34, 1, 2], [36, 4, 2], [38, 5, 2], [40, 7, 2], [42, 8, 2], [44, 10, 2], [46, 8, 2], [48, 7, 8], [56, 4, 4], [60, 1, 4]],
  ];
  const indexPhrase = (arr) => { const o = {}; arr.forEach((n) => { o[n[0]] = n; }); return o; };
  const PHRASES = PHRASES_RAW.map(indexPhrase);
  function motifRel(id) { return (MOTIF[id] || MOTIF.alkaios).map((x) => x - 62); }
  function motifPhrase(id) { // run lead: the driver's motif, answered by half of a pre-written motif
    const m = motifRel(id);
    const head = [[0, m[0], 3], [4, m[1], 3], [8, m[2], 3], [12, m[3], 4], [16, m[0], 2], [18, m[1], 2], [20, m[2], 4], [24, m[3], 8]];
    return indexPhrase(head.concat(pick(PHRASES_RAW).filter((n) => n[0] >= 32)));
  }
  function bossPhrase(id) { // boss lead: the boss's own motif, all four bars
    const m = motifRel(id);
    return indexPhrase([[0, m[0], 3], [4, m[1], 3], [8, m[2], 3], [12, m[3], 4], [16, m[0], 2], [18, m[1], 2], [20, m[2], 4], [24, m[3], 8],
      [32, m[3], 2], [34, m[2], 2], [36, m[1], 2], [38, m[0], 2], [40, m[0], 4], [44, m[1], 4], [48, m[2], 4], [52, m[3], 4], [56, 0, 8]]);
  }

  // Chords as semitones from D3 (MIDI 50).
  const RUN_PROG = [[0, 4, 7], [1, 5, 8], [0, 4, 7], [-2, 1, 5]]; // D, Eb, D, Cm (Phrygian dominant)
  const BOSS_PROG = [[0, 4, 7], [1, 5, 8], [5, 8, 12], [0, 4, 7]]; // D, Eb, Gm, D
  const TITLE_PROG = [[0, 3, 7], [-2, 2, 5], [0, 3, 7], [5, 9, 12], [0, 3, 7], [-2, 2, 5], [7, 10, 14], [0, 3, 7]]; // Dorian
  const RESULTS_PROG = [[0, 3, 7], [-5, -2, 2], [5, 9, 12], [0, 3, 7]]; // Dm Am G Dm
  const RUN_ARP = [0, 2, 3, 2, 4, 2, 3, 1];
  const BOSS_ARP = [0, 2, 3, 2, 0, 2, 4, 2];
  const TITLE_ARP = [0, 1, 2, 3, 4, 3, 2, 1];
  const RUN_DRUM = 'D.T.s.T.D.s.T.s.'; // maqsum on a frame drum
  const BOSS_DRUM = 'DT.TD.T.DT.TD.T.'; // double time
  const WAR_DRUM = ['K..K..K.K..K..KK', 'K..K..K.K.KKK.K.']; // PLAYTEST3: the final boss's own war drums, under the rest
  const AIR_DRUM = ['D.......T.....s.', '....T.......T...']; // half time over two bars
  const chordTone = (ch, i) => { const k = i % 3; return ch[k] + 12 * Math.floor(i / 3); };

  // ---- WORLDS: the same tracks in each world, with another scale, lead sound and drum colour. World 1 (null) plays as written.
  // map: what each semitone above D becomes; lead: oscillator, filters, vibrato; thump / tek: drum pitches; bed: a quiet noise under it
  const WMUSIC = {
    underworld: { map: [0, 1, 2, 3, 3, 5, 6, 7, 8, 8, 10, 10], lead: ['triangle', 0.62, [LP(1500)], [4, 0.014]], thump: [52, 34, 420], tek: [1300, 210], jingle: BP(3200, 2), dec: 1.35, bed: 'drips' },
    ocean: { map: [0, 2, 2, 4, 4, 5, 7, 7, 9, 9, 10, 10], lead: ['sine', 0.75, [LP(2600)], [5.5, 0.012]], thump: [58, 46, 700], tek: [1900, 430], jingle: HP(5200), dec: 1.5, bed: 'bubbles' },
    olympus: { map: [0, 2, 2, 4, 4, 5, 7, 7, 9, 9, 11, 11], lead: ['sawtooth', 0.26, [LP(1500, 2900, 0.8, 0.1)], [5, 0.005]], thump: [74, 48, 1900], tek: [3200, 390], jingle: HP(8200), dec: 1.15, bed: 'wind' },
  };
  let WM = null;
  const inScale = (m) => { if (!WM) return m; const o = Math.floor((m - 50) / 12); return 50 + o * 12 + WM.map[((m - 50) % 12 + 12) % 12]; };
  // at most -30 dB on the music bus: wind, water or drips, one stretch a bar, overlapping the next
  function mBed(inst, t, bar) {
    if (!WM) return;
    const T = stepDur(inst) * 16, d = T * 1.7, o = inst.g, r = Math.random;
    if (WM.bed === 'wind') inst.b.noise({ t, d, g: 0.021, a: d * 0.45, sh: 'lin', filt: BP(420 + 160 * (bar % 3), 1.3, 700 - 120 * (bar % 2)), out: o });
    else if (WM.bed === 'bubbles') { inst.b.noise({ t, d, g: 0.02, a: d * 0.45, sh: 'lin', filt: LP(340), out: o }); for (let i = 0; i < 5; i++) { const f = 260 + r() * 500; inst.b.tone({ t: t + r() * T, f, f1: f * 1.8, d: 0.07, g: 0.02, a: 0.01, sh: 'lin', out: o }); } }
    else { inst.b.noise({ t, d, g: 0.016, a: d * 0.45, sh: 'lin', filt: LP(240), out: o }); for (let i = 0; i < 3; i++) { const f = 900 + r() * 900; inst.b.tone({ t: t + r() * T, f, f1: f * 0.7, d: 0.09, g: 0.026, a: 0.002, out: o }); } }
  }

  function mThump(inst, t, v) {
    if (WM) { const D = WM.thump; inst.b.tone({ t, f: D[0], f1: D[1], gt: 0.18, d: 0.32, g: 0.9 * v, a: 0.002, out: inst.drums }); inst.b.noise({ t, d: 0.04, g: 0.3 * v, a: 0.001, filt: BP(D[2], 0.9), out: inst.drums }); return; }
    inst.b.tone({ t, f: 64, f1: 44, gt: 0.18, d: 0.3, g: 0.9 * v, a: 0.002, out: inst.drums });
    inst.b.noise({ t, d: 0.035, g: 0.3 * v, a: 0.001, filt: BP(1500, 0.8), out: inst.drums });
  }
  function mTek(inst, t, v) {
    if (WM) { const D = WM.tek; inst.b.noise({ t, d: 0.055, g: 0.6 * v, a: 0.001, filt: BP(D[0], 1.4), out: inst.drums }); inst.b.tone({ t, f: D[1], d: 0.04, g: 0.16 * v, a: 0.001, out: inst.drums }); return; }
    inst.b.noise({ t, d: 0.05, g: 0.6 * v, a: 0.001, filt: BP(2600, 1.4), out: inst.drums });
    inst.b.tone({ t, f: 330, d: 0.03, g: 0.12 * v, a: 0.001, out: inst.drums });
  }
  function mJingle(inst, t, v) { inst.b.noise({ t, d: 0.04, g: 0.4 * v, a: 0.001, filt: WM ? WM.jingle : HP(7000), out: inst.drum2 }); }
  function drum(inst, t, ch) {
    if (ch === 'D') mThump(inst, t, 1);
    else if (ch === 'T') mTek(inst, t, 0.8);
    else if (ch === 's') mTek(inst, t, 0.35);
  }
  function mPluck(inst, t, m, v, dec) { inst.b.pluck({ t, f: mhz(inScale(m)), dec: (dec || 1.5) * (WM ? WM.dec : 1), g: 0.6 * v, br: 0.7, out: inst.lyre }); }
  function mLead(inst, t, m, dur) {
    if (WM) { const L = WM.lead; inst.b.tone({ t, type: L[0], f: mhz(inScale(m)), d: Math.max(0.08, dur), g: L[1], a: 0.035, sh: 'hold', r: 0.08, vib: L[3], filt: L[2], out: inst.lead }); return; }
    inst.b.tone({ t, type: 'square', f: mhz(m), d: Math.max(0.08, dur), g: 0.35, a: 0.03, sh: 'hold', r: 0.07, vib: [5, 0.006], filt: [BP(1200, 1.3), LP(3500)], out: inst.lead });
  }
  function mHorn(inst, t, dur) { hornPair(inst.b, t, dur, 0.22, 73.42, 110, 600); }

  function stepDur(inst) { return 60 / inst.bpm / 4; }
  function runBpm(E) { return Math.min(150, 120 + 3 * (Math.max(1, Math.round(fin(E.ms.leg, 1))) - 1)); }

  function setLayers(inst, on, t) {
    if (on === inst.leadOn) return;
    inst.leadOn = on;
    if (!on) inst.leadOffAt = t;
    try {
      inst.lead.gain.setTargetAtTime(on ? 1 : 0, t, 0.7);
      inst.drum2.gain.setTargetAtTime(on ? 1 : 0, t, 0.7);
    } catch (e) { /* ignore */ }
  }
  function leadStep(inst, t, bar, s) {
    if (!inst.phrase) return;
    const n = inst.phrase[(bar - inst.phraseBar) * 16 + s];
    if (n) mLead(inst, t, 74 + n[1], n[2] * stepDur(inst));
  }

  const TRACKS = {
    title: {
      drone: 0.1, pulse: 0,
      bpm: () => 84,
      step(E, inst, t, bar, s) {
        const ch = TITLE_PROG[bar % 8];
        if ((s & 1) === 0) {
          const i = s >> 1;
          mPluck(inst, t, 50 + chordTone(ch, TITLE_ARP[i]), i === 0 ? 0.55 : 0.36 + Math.random() * 0.06);
        }
        if (s === 0) mPluck(inst, t, 38 + ch[0], 0.5, 2.5);
        if (s === 12 && bar % 2 === 1) mPluck(inst, t, 62 + pick([0, 2, 3, 5, 7, 9, 10]), 0.3);
      },
    },
    run: {
      drone: 0.12, pulse: 0.12,
      bpm: runBpm,
      step(E, inst, t, bar, s) {
        const ms = E.ms;
        if (s === 0) {
          setLayers(inst, fin(ms.streak, 0) >= 2 || (typeof ms.enemies === 'number' ? ms.enemies > 25 : (bar % 16) >= 8), t);
          inst.war = fin(ms.streak, 0) >= 3;
          if (bar % 4 === 0) {
            inst.phraseBar = bar;
            inst.motifTurn = !inst.motifTurn;
            inst.phrase = inst.motifTurn ? motifPhrase(ms.runner || 'alkaios') : pick(PHRASES);
          }
        }
        if (s === 0) mBed(inst, t, bar);
        drum(inst, t, RUN_DRUM[s]);
        if (inst.war && WAR_DRUM[bar % 2][s] === 'K') { inst.b.tone({ t, f: 78, f1: 40, gt: 0.2, d: 0.26, g: s % 8 === 0 ? 0.7 : 0.45, a: 0.002, out: inst.drums }); inst.b.noise({ t, d: 0.03, g: 0.2, a: 0.001, filt: LP(800), out: inst.drums }); }
        const leadLive = inst.leadOn || t < inst.leadOffAt + 2.5;
        if (leadLive) {
          mJingle(inst, t, s % 4 === 2 ? 0.9 : 0.45);
          if (s === 14) mThump(inst, t, 0.5);
          leadStep(inst, t, bar, s);
        }
        // the lyre ostinato; every 8 bars it states the driver's motif instead
        if (bar % 8 === 4) {
          if (s % 4 === 0) mPluck(inst, t, motifRel(ms.runner || 'alkaios')[s >> 2] + 62, 0.5, 0.8);
        } else if ((s & 1) === 0) {
          const i = s >> 1;
          mPluck(inst, t, 50 + chordTone(RUN_PROG[bar % 4], RUN_ARP[i]), i === 0 ? 0.5 : 0.34 + Math.random() * 0.06, 0.8);
        }
      },
    },
    boss: {
      drone: 0.13, pulse: 0.12, lead: true,
      bpm: runBpm,
      step(E, inst, t, bar, s) {
        const ms = E.ms;
        if (s === 0) {
          const air = !!ms.airborne;
          if (air !== inst.air) {
            inst.air = air;
            inst.drone.forEach((o) => { try { o.frequency.setTargetAtTime(air ? 110 : 73.42, t, 0.4); } catch (e) { /* ignore */ } });
          }
          if (bar % 4 === 0) {
            inst.phraseBar = bar;
            inst.phrase = bossPhrase(ms.boss || ms.lastBoss || 'deianira');
          }
          mHorn(inst, t, Math.min(1.6, stepDur(inst) * 12));
          mBed(inst, t, bar);
        }
        drum(inst, t, inst.air ? AIR_DRUM[bar % 2][s] : BOSS_DRUM[s]);
        if (ms.boss && ((G.DATA && G.DATA.FINAL_BOSSES) || ['ares']).includes(ms.boss)) {
          if (WAR_DRUM[bar % 2][s] === 'K') { inst.b.tone({ t, f: 78, f1: 40, gt: 0.2, d: 0.26, g: s % 8 === 0 ? 0.75 : 0.5, a: 0.002, out: inst.drums }); inst.b.noise({ t, d: 0.03, g: 0.22, a: 0.001, filt: LP(800), out: inst.drums }); }
        }
        if (!inst.air && (s & 1) === 1) mJingle(inst, t, 0.35);
        leadStep(inst, t, bar, s);
        if ((s & 1) === 0) {
          const i = s >> 1;
          mPluck(inst, t, 50 + chordTone(BOSS_PROG[bar % 4], BOSS_ARP[i]), i === 0 ? 0.5 : 0.34, 0.8);
        }
      },
    },
    // test only: a world's quiet bed alone
    _bed: { drone: 0, pulse: 0, bpm: () => 120, step(E, inst, t, bar, s) { if (s === 0) mBed(inst, t, bar); } },
    betrayal: {
      drone: 0, pulse: 0,
      bpm: () => 60,
      start(E, inst, t) { // the drone alone, falling, then silence for the sting
        const ctx = E.ctx;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(420, t);
        lp.frequency.exponentialRampToValueAtTime(160, t + 2.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.2, t + 0.3);
        g.gain.setValueAtTime(0.2, t + 1.0);
        g.gain.linearRampToValueAtTime(0, t + 2.8);
        lp.connect(g);
        g.connect(inst.g);
        [-7, 7].forEach((det) => {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.detune.value = det;
          o.frequency.setValueAtTime(73.42, t);
          o.frequency.exponentialRampToValueAtTime(55, t + 2.6);
          o.connect(lp);
          o.start(t);
          o.stop(t + 2.9);
          inst.cont.push(o);
        });
      },
      step: null,
    },
    results: {
      drone: 0, pulse: 0,
      bpm: () => 72,
      step(E, inst, t, bar, s) {
        if (s % 4 !== 0) return;
        const ch = RESULTS_PROG[bar % 4];
        const q = s >> 2;
        if (q === 0) mPluck(inst, t, 38 + ch[0], 0.5, 2.5);
        mPluck(inst, t, 50 + chordTone(ch, [0, 1, 2, 3][q]), q === 0 ? 0.48 : 0.36, 2.5);
        if (q === 2 && bar % 2 === 1) mPluck(inst, t, 62 + pick([7, 5, 3, 2]), 0.3, 2.5);
      },
    },
  };

  function trackStart(E, id, t, fadeIn) {
    const spec = TRACKS[id];
    const ctx = E.ctx;
    const inst = { id, spec, t0: t, fadeIn, next: t + 0.06, step: 0, stopAt: Infinity, cont: [], drone: [], leadOn: false, leadOffAt: -1e9, air: false, phrase: null, phraseBar: 0 };
    inst.bpm = spec.bpm(E);
    inst.g = ctx.createGain();
    inst.g.gain.setValueAtTime(0, t);
    inst.g.gain.linearRampToValueAtTime(1, t + fadeIn);
    inst.g.connect(E.mus);
    const layer = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to || inst.g); return n; };
    inst.drums = layer(0.5);
    inst.lyre = layer(0.55);
    // The lead and the second drum layer each have a gate (0..1, faded by enemy count) above a fixed level.
    inst.lead = layer(spec.lead ? 1 : 0, layer(0.32));
    inst.drum2 = layer(spec.lead ? 1 : 0, layer(0.35));
    inst.b = mkB(E, null, inst.g, 0, 1);
    if (spec.drone) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 400;
      lp.Q.value = 0.7;
      const dg = ctx.createGain();
      dg.gain.value = spec.drone;
      lp.connect(dg);
      dg.connect(inst.g);
      [-7, 7].forEach((det) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(73.42, t);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        inst.cont.push(o);
        inst.drone.push(o);
      });
    }
    if (spec.pulse) { // chariot pulse: 45 Hz, volume swung at half the tempo
      const o = ctx.createOscillator();
      o.frequency.value = 45;
      const pg = ctx.createGain();
      pg.gain.value = spec.pulse;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = inst.bpm / 120;
      const lg = ctx.createGain();
      lg.gain.value = spec.pulse;
      lfo.connect(lg);
      lg.connect(pg.gain);
      o.connect(pg);
      pg.connect(inst.g);
      o.start(t);
      lfo.start(t);
      inst.cont.push(o, lfo);
      inst.pulseLfo = lfo;
    }
    if (spec.start) spec.start(E, inst, t);
    E.tracks.push(inst);
    return inst;
  }
  function trackStop(E, inst, t, fade) {
    if (inst.stopAt !== Infinity) return;
    inst.stopAt = t + fade;
    const p = inst.g.gain;
    try {
      p.cancelScheduledValues(t);
      p.setValueAtTime(t < inst.t0 + inst.fadeIn ? clamp((t - inst.t0) / inst.fadeIn, 0, 1) : 1, t);
      p.linearRampToValueAtTime(0, t + fade);
    } catch (e) { /* ignore */ }
    for (let i = 0; i < inst.cont.length; i++) { try { inst.cont[i].stop(t + fade + 0.05); } catch (e) { /* ignore */ } }
  }
  function musicSet(E, id, t, opts) {
    if (opts) applyMusicOpts(E, opts, t);
    if (id !== null && !TRACKS[id]) return; // unknown track ids are ignored
    const cur = E.cur;
    if (cur && cur.id === id && cur.stopAt === Infinity) return;
    if (cur) trackStop(E, cur, t, id === 'betrayal' ? 0.25 : 1.2);
    E.cur = null;
    if (id) E.cur = trackStart(E, id, t + (cur ? 0.03 : 0), id === 'betrayal' || (cur && cur.id === 'betrayal') ? 0.3 : 1.0);
    if (E.live) ensureTicker();
  }
  function applyMusicOpts(E, o, t) {
    if (!o || typeof o !== 'object') return;
    const ms = E.ms;
    const set = (k, v) => { ms[k] = v; ms.exp[k] = t; };
    if (isFinite(fin(o.leg, NaN))) set('leg', o.leg);
    const r = o.runnerId || o.runner;
    if (typeof r === 'string') set('runner', r);
    const bo = o.bossId || o.boss || o.bossRunner;
    if (typeof bo === 'string') { set('boss', bo); ms.lastBoss = bo; ms.lastBossAt = t; }
    if (isFinite(fin(o.enemies, NaN))) set('enemies', o.enemies);
    if (isFinite(fin(o.streak, NaN))) set('streak', o.streak);
    if (typeof o.airborne === 'boolean') set('airborne', o.airborne);
  }
  // Live only: fill what nobody told us from the game's own HUD state (CONTRACT getHud, debug getState).
  function poll(E) {
    const ms = E.ms;
    const t = E.clock;
    const fresh = (k) => ms.exp[k] !== undefined && t - ms.exp[k] < 10;
    try {
      const hud = G.Game && typeof G.Game.getHud === 'function' ? G.Game.getHud() : null;
      if (hud) {
        if (!fresh('leg') && fin(hud.leg, 0) > 0) ms.leg = hud.leg;
        if (!fresh('runner') && hud.runner && typeof hud.runner.id === 'string') ms.runner = hud.runner.id;
        if (!fresh('boss') && hud.boss) {
          const bid = hud.boss.runnerId || hud.boss.id;
          if (typeof bid === 'string') { ms.boss = bid; ms.lastBoss = bid; ms.lastBossAt = t; }
        }
      }
    } catch (e) { /* the game may not be running */ }
    try {
      const dbg = window.__GAME_DEBUG;
      const s = dbg && typeof dbg.getState === 'function' ? dbg.getState() : null;
      if (s) {
        if (!fresh('enemies')) {
          const n = typeof s.enemies === 'number' ? s.enemies : Array.isArray(s.enemies) ? s.enemies.length : undefined;
          if (n !== undefined) ms.enemies = n;
        }
        if (!fresh('airborne') && typeof s.bossAirborne === 'boolean') ms.airborne = s.bossAirborne;
      }
    } catch (e) { /* ignore */ }
  }
  function musicSchedule(E, until) {
    for (let k = 0; k < E.tracks.length; k++) {
      const inst = E.tracks[k];
      const spec = inst.spec;
      if (!spec.step) continue;
      if (E.live && inst.next < E.clock - 0.15) { // after a stall, skip ahead instead of bursting notes
        const sd = stepDur(inst);
        const skip = Math.ceil((E.clock - inst.next) / sd);
        inst.next += skip * sd;
        inst.step += skip;
      }
      let guard = E.live ? 64 : 1e6;
      while (inst.next < until && inst.next < inst.stopAt && guard-- > 0) {
        const s = inst.step % 16;
        const bar = (inst.step / 16) | 0;
        if (s === 0) {
          if (E.live && (inst.id === 'run' || inst.id === 'boss')) poll(E);
          inst.bpm = spec.bpm(E);
          if (inst.pulseLfo) { try { inst.pulseLfo.frequency.setValueAtTime(inst.bpm / 120, inst.next); } catch (e) { /* ignore */ } }
        }
        const wm = WM; if (inst.id === 'title' || inst.id === 'results') WM = null;
        try { spec.step(E, inst, inst.next, bar, s); } catch (e) { /* a bad step never stops the music */ }
        WM = wm;
        inst.next += stepDur(inst);
        inst.step++;
      }
    }
    for (let k = E.tracks.length - 1; k >= 0; k--) {
      const inst = E.tracks[k];
      if (inst.stopAt !== Infinity && E.clock > inst.stopAt + 0.3) {
        // Its gain is already at zero. An offline render keeps the node: a disconnect there would
        // take the track out of the whole render, not just its end.
        if (E.live) { try { inst.g.disconnect(); } catch (e) { /* ignore */ } }
        E.tracks.splice(k, 1);
      }
    }
  }

  // ------------------------------------------------------------------ live plumbing
  function ensureTicker() {
    if (timer || !live) return;
    timer = setInterval(tick, 25);
  }
  function tick() {
    const E = live;
    if (!E) return;
    try {
      const now = E.ctx.currentTime;
      E.clock = now;
      if (E.ctx.state === 'running') musicSchedule(E, now + 0.1);
      loopTick(E, now);
      if (!E.cur && !E.tracks.length && !E.dying.length && !Object.keys(E.loops).length) {
        clearInterval(timer);
        timer = null;
      }
    } catch (e) { /* ignore */ }
  }
  function now() { // the time at which a sound asked for now should start
    live.clock = live.ctx.currentTime;
    return live.clock + 0.008;
  }
  function applyBusVolumes(E) {
    const t = E.ctx.currentTime;
    try {
      E.master.gain.setTargetAtTime(MUTED ? 0 : BUS.master * VOL.master, t, 0.03);
      E.sfx.gain.setTargetAtTime(BUS.sfx * VOL.sfx, t, 0.03);
      E.mus.gain.setTargetAtTime(BUS.music * VOL.music, t, 0.03);
    } catch (e) { /* ignore */ }
  }
  let gestureArmed = false;
  function armGestureResume() {
    if (gestureArmed || typeof window === 'undefined' || !window.addEventListener) return;
    gestureArmed = true;
    const h = () => {
      if (!live) return;
      try {
        if (live.ctx.state !== 'running') live.ctx.resume().catch(() => {});
        else {
          gestureArmed = false;
          ['pointerdown', 'keydown', 'touchend'].forEach((ev) => window.removeEventListener(ev, h, true));
        }
      } catch (e) { /* ignore */ }
    };
    ['pointerdown', 'keydown', 'touchend'].forEach((ev) => window.addEventListener(ev, h, true));
  }
  function onVisibility() {
    if (!live || typeof document === 'undefined') return;
    const ctx = live.ctx;
    try {
      if (document.hidden) {
        if (ctx.state === 'running') { live.hidSuspended = true; ctx.suspend().catch(() => {}); }
      } else if (live.hidSuspended || ctx.state === 'interrupted' || ctx.state === 'suspended') {
        // back in front (visibilitychange, or pageshow from the iOS app switcher): iOS may have suspended or
        // interrupted the context itself; if resume() needs a gesture, the next touchend does it
        live.hidSuspended = false;
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
        if (ctx.state !== 'running') armGestureResume();
      }
    } catch (e) { /* ignore */ }
  }
  // Volumes are 0..1; a 0..100 slider value is accepted too.
  const normVol = (v, d) => { v = fin(Number(v), d); if (v > 2) v /= 100; return clamp(v, 0, 1); };

  // ------------------------------------------------------------------ public API
  const SFX = {
    unlock() {
      try {
        if (!live) {
          const C = window.AudioContext || window.webkitAudioContext;
          if (!C) return;
          let ctx;
          try { ctx = new C({ latencyHint: 'interactive' }); } catch (e) { ctx = new C(); }
          live = makeEngine(ctx, true);
          live.clock = ctx.currentTime;
          try { // iOS: a silent buffer inside the gesture opens the output
            const sb = ctx.createBuffer(1, 1, ctx.sampleRate);
            const s = ctx.createBufferSource();
            s.buffer = sb;
            s.connect(ctx.destination);
            s.start(0);
          } catch (e) { /* ignore */ }
          if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVisibility);
          if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('pageshow', onVisibility);
          if (wanted.id || wanted.opts) musicSet(live, wanted.id, ctx.currentTime + 0.05, wanted.opts);
          wanted = { id: null, opts: null };
        }
        const ctx = live.ctx;
        if (ctx.state !== 'running' && !(typeof document !== 'undefined' && document.hidden)) {
          const p = ctx.resume();
          if (p && p.catch) p.catch(() => {});
        }
        if (ctx.state !== 'running') armGestureResume();
      } catch (e) { /* audio is optional */ }
    },
    play(name, opts) {
      if (!live) return;
      try {
        // While the context is suspended (hidden tab, not yet resumed) its clock is frozen: drop the call,
        // or a backlog would burst out on resume.
        if (live.ctx.state !== 'running') return;
        playAt(live, name, opts, now());
      } catch (e) { /* never break the game */ }
    },
    stop(name) {
      if (!live) return;
      try {
        const L = live.loops[name];
        if (L) fadeLoop(live, L, live.ctx.currentTime);
        // BOSSES2 PA: a one-shot too, with what it still has scheduled (a skipped betrayal must not strike two seconds later)
        for (let i = live.voices.length - 1; i >= 0; i--) {
          const v = live.voices[i];
          if (v.name === name || v.of === name) { killVoice(live, v, live.ctx.currentTime); live.voices.splice(i, 1); }
        }
      } catch (e) { /* ignore */ }
    },
    /** BOSSES2 PA: the music drops to `level` (0..1) for `hold` seconds, now. */
    duck(level, attack, hold, release) {
      if (!live || live.ctx.state !== 'running') return;
      try { duck(live, live.ctx.currentTime, clamp(fin(level, 0.3), 0, 1), fin(attack, 0.1), fin(hold, 1), fin(release, 0.5)); } catch (e) { /* ignore */ }
    },
    music(trackId, opts) {
      try {
        const id = trackId === undefined || trackId === null ? null : String(trackId);
        if (id !== null && !TRACKS[id]) return;
        if (!live) {
          wanted.id = id;
          if (opts && typeof opts === 'object') wanted.opts = Object.assign(wanted.opts || {}, opts);
          return;
        }
        musicSet(live, id, now() + 0.012, opts);
      } catch (e) { /* ignore */ }
    },
    setMusicState(o) {
      try {
        if (!o || typeof o !== 'object') return;
        if (!live) { wanted.opts = Object.assign(wanted.opts || {}, o); return; }
        applyMusicOpts(live, o, live.ctx.currentTime);
      } catch (e) { /* ignore */ }
    },
    // WORLDS: colours the run and boss music for a world; an unknown id (or none) is World 1. Title and results stay as they are.
    setWorld(worldId) { WM = Object.prototype.hasOwnProperty.call(WMUSIC, worldId) ? WMUSIC[worldId] : null; },
    setVolumes(v) {
      try {
        if (!v || typeof v !== 'object') return;
        if (v.master !== undefined) VOL.master = normVol(v.master, VOL.master);
        if (v.sfx !== undefined) VOL.sfx = normVol(v.sfx, VOL.sfx);
        if (v.music !== undefined) VOL.music = normVol(v.music, VOL.music);
        if (live) applyBusVolumes(live);
      } catch (e) { /* ignore */ }
    },
    setMuted(b) {
      MUTED = !!b;
      try {
        if (live) {
          applyBusVolumes(live);
          if (MUTED) for (const k in live.loops) fadeLoop(live, live.loops[k], live.ctx.currentTime);
        }
      } catch (e) { /* ignore */ }
    },
    isMuted() { return MUTED; },
    isUnlocked() { return !!live; },
    names() { return Object.keys(R); },

    // ---- test hooks (harmless in play) ----
    _names() { return Object.keys(R).sort(); },
    // Render one sound (or 'music:<track>') into the given (Offline)AudioContext through the full mix chain.
    _renderTest(ctx, name, opts) {
      opts = opts || {};
      const E = makeEngine(ctx, false);
      E.clock = 0;
      if (typeof name === 'string' && name.indexOf('music:') === 0) {
        const id = name.slice(6);
        if (!TRACKS[id]) return { ok: false, end: 0 };
        applyMusicOpts(E, opts, 0);
        const stopAt = fin(opts.stopAt, 4);
        musicSet(E, id, 0.02, null);
        E.clock = stopAt;
        musicSchedule(E, stopAt);
        musicSet(E, null, stopAt, null);
        musicSchedule(E, stopAt + 2);
        return { ok: true, end: stopAt + 1.3 };
      }
      const ok = playAt(E, name, opts, 0.02);
      let end = 0.02;
      E.voices.forEach((v) => { end = Math.max(end, v.end); });
      E.dying.forEach((L) => { end = Math.max(end, L.stopAt); });
      return { ok, end, voices: E.voices.length, loop: !!(R[name] && R[name].loop) };
    },
    // Render a timed script: [{t, name, opts} | {t, music: id|null, opts} | {t, state: {...}} | {t, stop: name}].
    _renderScript(ctx, events) {
      const E = makeEngine(ctx, false);
      const evs = (events || []).slice().sort((a, b) => a.t - b.t);
      let maxVoices = 0;
      for (const ev of evs) {
        const t = fin(ev.t, 0);
        E.clock = t;
        musicSchedule(E, t);
        if (Object.prototype.hasOwnProperty.call(ev, 'music')) musicSet(E, ev.music, t, ev.opts);
        else if (ev.state) applyMusicOpts(E, ev.state, t);
        else if (ev.stop) { const L = E.loops[ev.stop]; if (L) fadeLoop(E, L, t); }
        else playAt(E, ev.name, ev.opts || {}, t);
        prune(E);
        if (E.voices.length > maxVoices) maxVoices = E.voices.length;
      }
      const endT = ctx.length / ctx.sampleRate;
      E.clock = endT;
      musicSchedule(E, endT);
      return Object.assign({ maxVoicesSeen: maxVoices, log: E.log.slice() }, E.stats);
    },
    _state() {
      if (!live) return { unlocked: false, muted: MUTED, wanted: wanted.id };
      return {
        unlocked: true, state: live.ctx.state, muted: MUTED, time: live.ctx.currentTime,
        voices: live.voices.length, loops: Object.keys(live.loops), dying: live.dying.length,
        tracks: live.tracks.map((x) => x.id + (x.stopAt === Infinity ? '' : ':stopping')), current: live.cur ? live.cur.id : null,
        music: Object.assign({}, live.ms, { exp: undefined }), stats: Object.assign({}, live.stats), ticking: !!timer,
      };
    },
  };

  /* RIVALS (RIVALS.md C5, M1): the kit for the sounds of the worlds' own rivals (js/fight_*.js). Used only when such a file registers something.
   *   K.def(name, (b, o) => { b.tone({…}); b.noise({…}); }, { vol, prio, gap })    names: atk_<move>, fire_<weapon>, mount_<mount>, ability_<hero>, kill_<rival>, rage_<rival>, anything a fight file plays
   *   K.addRunner(id, notes, fast)    his four or more notes (MIDI, D4 = 62): the tune of his fight, his join card and motif_<id>; without notes the data row's motif is taken
   *   K.owner(attackIds, runnerId)    whose moves these are (their voice, prio and tune in the fight) */
  SFX.KIT = { R, MISS, def, MOTIF, MOTIF_SP, ATTACK_RUNNER, MOUNT_RUNNER, RUNNERS, W, A, APO, MA, MV, WVOL, RIDER, ULT_TAG_OF, LP, HP, BP, ABS, ST, mhz, rnd, pick, clamp, fin,
    stone, hoof, hoofRoll, snarl, groan, snort, oink, bell, hornPair, crack, rumble, weaponFn, hitAt, addRunner, owner };
  function addRunner(id, notes, fast) {
    const d = G.DATA && G.DATA.RUNNERS && G.DATA.RUNNERS[id], m = Array.isArray(notes) ? notes : d && d.motif && d.motif.midi;
    if (RUNNERS.indexOf(id) < 0) RUNNERS.push(id);
    if (Array.isArray(m) && m.length > 1) MOTIF[id] = m.slice(0, 6);
    if (fast || (d && d.motif && d.motif.fast)) MOTIF_SP[id] = 0.15;
    if (MOTIF[id]) defMotif(id);
  }
  function owner(ids, runnerId) { for (const a of typeof ids === 'string' ? ids.split(' ') : ids) ATTACK_RUNNER[a] = runnerId; }

  G.SFX = SFX;
})();
