/* ROAD TO OLYMPUS: the rivals of the Ocean, their figures, mounts, weapons and effects (RIVALS.md E6). Loads after the other art files: G.ART.KIT, G.ART.FXKIT, G.ART_ROAD.SIGN.
 * Seven parts, each complete in itself: signs, Perseus, Scylla, Andromeda, Jason, Odysseus, weapons. They do nothing while the pack is not ready. */

/* ======================================================================== art_signs ======================================================================== */
/* RIVALS, Ocean: the colours and the signs of its five rivals, for the banner with the health bar on the road (art_road.js) and for the badges.
 * A sign is one closed path, about 34 x 30 round (0, 0): filled in gold with a dark edge, as on a painted vase. No holes: the path is filled "nonzero", and every piece runs the same way round. */
(function (G) {
  'use strict';
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT, S = G.ART_ROAD && G.ART_ROAD.SIGN; if (!K || !S || !(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;
  const TAU = Math.PI * 2;
  const COL = { perseus: '#B23A2E', scylla: '#2E7D74', andromeda: '#23306E', jason: '#3E8A4A', odysseus: '#3A3D44' };
  for (const id in COL) { K.BANNER[id] = COL[id]; if (X && X.hero) X.hero(id, COL[id]); }

  /** A closed outline through points: [x, y] a line, [x, y, x2, y2] a bend over (x, y). It is turned round when it runs the wrong way, so that pieces that overlap never cut holes into each other. */
  function piece(g, L) {
    const E = L.map((q) => (q.length === 4 ? [q[2], q[3]] : q)); let A = 0; for (let i = 0; i < E.length; i++) { const a = E[i], b = E[(i + 1) % E.length]; A += a[0] * b[1] - b[0] * a[1]; }
    if (A >= 0) { L.forEach((q, i) => { if (!i) g.moveTo(E[0][0], E[0][1]); else if (q.length === 4) g.quadraticCurveTo(q[0], q[1], q[2], q[3]); else g.lineTo(q[0], q[1]); }); g.closePath(); return; }
    const n = L.length; g.moveTo(E[n - 1][0], E[n - 1][1]); for (let i = n - 1; i > 0; i--) { const q = L[i], e = E[i - 1]; if (q.length === 4) g.quadraticCurveTo(q[0], q[1], e[0], e[1]); else g.lineTo(e[0], e[1]); } g.closePath();
  }
  const disc = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); g.closePath(); };
  /** A band of half width w(u) along the points P. */
  function band(g, P, w) {
    const n = P.length, L = [], R = []; for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = w(i / (n - 1)), x = -(b[1] - a[1]) / l * q, y = (b[0] - a[0]) / l * q; L.push([P[i][0] + x, P[i][1] + y]); R.push([P[i][0] - x, P[i][1] - y]); }
    piece(g, L.concat(R.reverse()));
  }
  /** Part of a ring, from angle a0 to a1. */
  function arc(g, x, y, r, w, a0, a1, n) { const P = []; n = n || 18; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } band(g, P, () => w); }

  // the round shield, and an eye that looks out of it (the ring is cut above and below, so the gap round the eye stays open)
  S.perseus = (g) => {
    arc(g, 0, 0, 14, 2.1, -Math.PI / 2 + 0.03, Math.PI / 2 - 0.03, 22); arc(g, 0, 0, 14, 2.1, Math.PI / 2 + 0.03, 1.5 * Math.PI - 0.03, 22);
    for (const q of [-1, 1]) band(g, [[-9.6, 0], [-6, q * 3.7], [0, q * 5.6], [6, q * 3.7], [9.6, 0]], (u) => 0.7 + 0.9 * Math.sin(u * Math.PI));
    disc(g, 0, 0, 2.7);
    for (const x of [-5, 0, 5]) piece(g, [[x - 1, -7.6 + Math.abs(x) * 0.3], [x * 1.25, -11.2 + Math.abs(x) * 0.34], [x + 1, -7.6 + Math.abs(x) * 0.3]]);
  };
  // three open mouths on one stem (the eyes are the only holes: small discs that run the other way round)
  S.scylla = (g) => {
    const head = (x, y, a, f, k) => { const c = Math.cos(a) * k, s = Math.sin(a) * k, P = (u, v) => [x + c * u - s * v * f, y + s * u + c * v * f], Q = (u, v, u2, v2) => P(u, v).concat(P(u2, v2));
      piece(g, [P(-3.4, 2.4), Q(-5.2, -1, -3.6, -3.4), P(-8, -5.6), P(-6.2, -7), P(-8, -10), Q(-2.6, -9.6, -0.4, -6.4), Q(2, -6.8, 4, -4.8), Q(8, -6, 11.6, -7), Q(13.6, -5, 11.4, -2.6), P(9.4, -2.4), P(8.6, -0.4), P(7.2, -2.2), P(1.4, -0.2), P(6.4, 3), P(7.4, 1.4), P(8.4, 4.4), Q(9.4, 6.6, 6.6, 7), Q(0, 6.8, -3.4, 2.4)]);
      const e = P(1, -3.6); g.moveTo(e[0] + 0.8, e[1]); g.lineTo(e[0], e[1] - 0.8); g.lineTo(e[0] - 0.8, e[1]); g.lineTo(e[0], e[1] + 0.8); g.closePath(); };
    const curve = (a, b, c) => { const L = []; for (let i = 0; i <= 10; i++) { const u = i / 10, v = 1 - u; L.push([v * v * a[0] + 2 * u * v * b[0] + u * u * c[0], v * v * a[1] + 2 * u * v * b[1] + u * u * c[1]]); } return L; };
    for (const q of [-1, 1]) band(g, curve([q * 2, 15], [q * 2.4, 9], [q * 6, 5.6]), (u) => 2.4 - 0.3 * u); band(g, curve([0, 15], [-1.4, 4], [-2.6, -5]), (u) => 2.4 - 0.2 * u);
    head(-7.6, 4, Math.PI - 0.05, -1, 0.86); head(7.6, 4, 0.05, 1, 0.86); head(-2.2, -7.4, -0.24, 1, 0.9);
  };
  // a broken cuff: two halves of a ring that no longer meet, and the last links of the chain
  S.andromeda = (g) => {
    arc(g, -1.6, 1, 9.6, 3, 1.25, Math.PI + 1.0, 16); arc(g, 2.6, -1.4, 9.6, 3, -Math.PI + 1.15, 0.86, 16);
    piece(g, [[-9.6, -7.6], [-5.6, -12.2], [-5.4, -7.6], [-1.4, -8.4], [-6, -3.2]]); piece(g, [[4.6, 12.6], [1.2, 6.4], [5.4, 8], [6.8, 3.8], [9.6, 9.6]]);   // the torn ends
    for (const [x, y, a] of [[13.6, 8.6, 0.7], [-13.4, -8.4, 0.7]]) { const c = Math.cos(a), s = Math.sin(a); for (const q of [0, 1]) { const L = []; for (let i = 0; i <= 10; i++) { const b = q * Math.PI + 0.05 + (Math.PI - 0.1) * i / 10, u = Math.cos(b) * 4.6, v = Math.sin(b) * 2.7; L.push([x + c * u - s * v, y + s * u + c * v]); } band(g, L, () => 1.25); } }
  };
  // the ship on her legs, running to the right: hull with a high stern, mast and full sail, four legs in a gallop
  S.jason = (g) => {
    piece(g, [[-17, -7.4], [-14.6, -8.6, -13.2, -6], [-11.6, -1.4, -8, -1.4], [9, -1.4], [13.6, -2, 16.6, -6.4], [17.4, 1.4, 11.4, 5.4], [-8.6, 5.4], [-15.4, 3.4, -17, -7.4]]);
    piece(g, [[-0.8, -15], [1, -15], [1, -1], [-0.8, -1]]); piece(g, [[2, -14], [12.6, -11, 9.6, -3.2], [2, -3.2]]); piece(g, [[-1.8, -13.4], [-8.6, -9.4, -8.2, -3.2], [-1.8, -3.2]]);
    for (const [x, k, f, e] of [[-9, -3.4, -6.4, -3.4], [-5, 0.4, 3.2, 3.6], [6, -1.6, -4.6, -3], [10, 3.6, 5.4, 4]]) band(g, [[x, 4], [x + k, 8.6], [x + f, 13], [x + f + Math.sign(e) * 2.6, 13.6]], (u) => 2 - 0.7 * u);
  };
  // the wooden horse's head, its neck on a wheel
  S.odysseus = (g) => {
    piece(g, [[-9, 4], [-10.4, -3.8, -4.6, -9.4], [-5.6, -15], [-1.4, -11.8], [0.6, -15.4], [2.4, -10.6], [8, -8.4, 12.8, -2.2], [14.2, 0.6, 11.6, 2.4], [8.6, 3.4, 7, 0.8], [3.6, 0, 1.6, -0.2], [0.6, 1.6, 2.2, 4]]);
    for (const [x, y] of [[-9.6, -2], [-8, -6.6], [-10, 2.4]]) piece(g, [[x + 1.6, y - 1.6], [x - 4, y - 2.6], [x + 1, y + 2]]);
    for (const q of [0, 1]) arc(g, -3, 9.6, 5.6, 1.3, q * Math.PI + 0.02, q * Math.PI + Math.PI - 0.02, 12); disc(g, -3, 9.6, 1.7); for (let i = 0; i < 2; i++) { const a = 0.4 + i * TAU / 4, c = Math.cos(a) * 4.4, s = Math.sin(a) * 4.4; band(g, [[-3 - c, 9.6 - s], [-3 + c, 9.6 + s]], () => 0.6); }
  };
})(window.G);

/* ======================================================================== art_perseus ======================================================================== */
/* ======================================================================== art_perseus ======================================================================== */
/* RIVALS, Ocean: PERSEUS. His figure for the fight: the mirror shield, a third larger, with his own eyes in it, the sickle sword, wings on cap and shoes that beat, the red cloak.
 * The Bright Shield (light climbs in it, then it burns white with you upside down in it), the rage (his back to you, his eyes in the mirror, the bag with green light and three snake tails:
 * never the head), how he joins, and the two small pictures splinter and guard ring.
 * Cached: his body, shield, blade, wings, bag. Live: cloak, wing beat, the light in the shield, the snake tails. */
(function (G) {
  'use strict';
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X || !(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;   // he is a hero of Summon too: his new look comes with the pack
  const { TOON, FT, RIG, toon, tLine, tInkLine, tLimb, ell, circ, TINK, mix, dk, rgba, lerp, clamp, num, ease, fract, hash, tc, seg } = K, TAU = Math.PI * 2, PI = Math.PI;
  const RED = '#B23A2E', RED2 = '#7E2622', REDT = '#CF3E1D', RED2T = '#922316',   /* …T: the same red for a rival; his violet veil (tc) had made it brown */ GOLD = '#E0B04A', TEAL = '#5CF2D6', STEEL = '#DDE6EE';

  // ------------------------------------------------------------------ tools (as in rivals_concept/concept_o1.js)
  const sway = (t, per, late) => Math.sin(((t || 0) - (late || 0)) / per * TAU), bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * PI));
  const mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };
  /** A smooth path through points [x, y] or [x, y, 1] (1 = a sharp corner). open: not closed. */
  function sp(cc, p, open) {
    const n = p.length, T = (i) => (open ? p[clamp(i, 0, n - 1)] : p[(i + n) % n]);
    cc.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const a = T(i - 1), b = T(i), d = T(i + 1), e = T(i + 2), sx = d[0] - b[0], sy = d[1] - b[1], sl = Math.hypot(sx, sy) || 1;
      const tan = (q, u, v) => { if (q[2]) return [sx * 0.3, sy * 0.3]; const x = v[0] - u[0], y = v[1] - u[1], l = Math.hypot(x, y) || 1, m = Math.min(l / 5.4, sl * 0.42); return [x / l * m, y / l * m]; };
      const t1 = tan(b, a, d), t2 = tan(d, b, e);
      cc.bezierCurveTo(b[0] + t1[0], b[1] + t1[1], d[0] - t2[0], d[1] - t2[1], d[0], d[1]);
    }
    if (!open) cc.closePath();
  }
  const shape = (c, p, col, o) => toon(c, (cc) => sp(cc, p), col, o);
  const inside = (c, p, fn, lw) => { c.save(); c.beginPath(); sp(c, p); c.clip(); fn(); c.restore(); tLine(c, (cc) => sp(cc, p), TINK, lw || 2.6, true); };
  const lines = (c, list, col, w) => tLine(c, (cc) => { for (const p of list) sp(cc, p, true); }, col, w, true);
  const local = (c, x, y, a, sx, sy, fn) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy == null ? sx : sy); fn(c); c.restore(); };
  const star4 = (c, x, y, r) => { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 - TAU / 4, b = a + TAU / 8; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(b) * r * 0.3, y + Math.sin(b) * r * 0.3); } c.closePath(); };
  /** A white four-pointed glint, drawn live. */
  function glint(ctx, x, y, r, col) { if (r < 0.4) return; ctx.beginPath(); star4(ctx, x, y, r); ctx.lineJoin = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = col || '#FFFFFF'; ctx.fill(); }

  // ================================================================== his face, his things
  /** P.F: {dx, dy: the face turned to the side; lx, ly: where he looks; lid 0..1; brow; mouth: smirk | shout | tight | o | bite; shut; wide} */
  function face(c, D, P) {
    if (P.turned) return; const F = P.F || {}, dx = num(F.dx, 0), ey = -60.4 + num(F.dy, 0), lid = num(F.lid, 0.6), shut = F.shut || P.eyes === 'shut';
    for (const sd of [-1, 1]) {
      const near = sd * dx > 0 ? 1 - Math.abs(dx) * 0.07 : 1, x = sd * 4.4 * (1 - Math.abs(dx) * 0.02) + dx, rx = 3.3 * near;
      if (shut) { tLine(c, (cc) => { cc.moveTo(x - 3.4, ey - 0.4); cc.quadraticCurveTo(x, ey + 2.6, x + 3.4, ey - 0.4); }, TINK, 1.8, true); tLine(c, (cc) => { cc.moveTo(x - sd * 2.6, ey - 4 - num(F.brow, 0) * 0.6); cc.quadraticCurveTo(x + sd, ey - 5.6, x + sd * 4, ey - 5); }, D.browCol || TINK, 1.9, true); continue; }
      const ry = F.wide ? 4.7 : 4; toon(c, (cc) => ell(cc, x, ey, rx + (F.wide ? 0.4 : 0), ry, 0), '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
      c.save(); c.beginPath(); ell(c, x, ey, rx, ry, 0); c.clip(); const px = x + num(F.lx, 0), py = ey + 0.6 + num(F.ly, 0), pr = F.wide ? 0.78 : 1;
      c.fillStyle = tc(D.eye); c.beginPath(); ell(c, px, py, 2.05 * pr, 2.4 * pr, 0); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, px, py + 0.1, 1.15 * pr); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, px - 0.8, py - 1, 0.7); c.fill(); c.restore();
      const yi = ey - 4.6 + 5 * lid, yo = ey - 4.6 + 1.6 * lid;
      if (lid > 0) { c.save(); c.beginPath(); ell(c, x, ey, rx + 0.6, 4.6, 0); c.clip(); c.beginPath(); c.moveTo(x - sd * 5, ey - 6); c.lineTo(x + sd * 5, ey - 6); c.lineTo(x + sd * 5, yo - 0.4); c.lineTo(x - sd * 5, yi + 0.4); c.closePath(); c.fillStyle = tc(D.skin); c.fill(); c.restore(); tLine(c, (cc) => { cc.moveTo(x - sd * 3.3, yi); cc.lineTo(x + sd * 3.9, yo); }, TINK, 1.8, true); }
      const b = num(F.brow, 0.8), up = num(sd < 0 ? F.upL : F.upR, 0);
      tLine(c, (cc) => { cc.moveTo(x - sd * 2.6, ey - 5.2 + b - up * 0.4); cc.quadraticCurveTo(x + sd * 1, ey - 6.4 - up, x + sd * 4, ey - 5.6 - b * 0.4 - up); }, D.browCol || TINK, 1.9, true);
    }
    tLine(c, (cc) => { cc.moveTo(dx * 1.3 + 0.2, -58.4); cc.quadraticCurveTo(dx * 1.3 + 1.7, -56.8, dx * 1.3 + 0.1, -56.2); }, TINK, 1.15, true);
    local(c, dx * 1.15, -53.4, 0, 1, 1, () => {
      const m = F.mouth || (P.mouth === 'open' || P.mouth === 'cry' || P.mouth === 'roar' ? 'shout' : P.mouth === 'o' ? 'o' : P.mouth === 'smile' || P.mouth === 'grin' || P.mouth === 'smirk' ? 'smirk' : 'tight');
      if (m === 'smirk') { toon(c, (cc) => { cc.moveTo(-3.4, 0.1); cc.quadraticCurveTo(0.4, 0.7, 4.6, -2); cc.quadraticCurveTo(3.4, 2.6, 0.4, 2.2); cc.quadraticCurveTo(-1.6, 1.8, -3.4, 0.1); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.3, raw: true }); tLine(c, (cc) => { cc.moveTo(4.2, -3); cc.quadraticCurveTo(5.6, -2.2, 5, -0.8); }, TINK, 1.2, true); }
      else if (m === 'shout') { const q = (cc) => { cc.moveTo(-4.4, -1.6); cc.quadraticCurveTo(0, -3.2, 4.4, -1.6); cc.quadraticCurveTo(4, 4.4, 0, 4.4); cc.quadraticCurveTo(-4, 4.4, -4.4, -1.6); cc.closePath(); }; c.beginPath(); q(c); c.fillStyle = tc('#6A1626'); c.fill(); c.save(); c.clip(); c.fillStyle = tc('#D9596A'); c.beginPath(); ell(c, 0, 5, 2.8, 2.3, 0); c.fill(); c.fillStyle = '#FFFFFF'; c.fillRect(-4.4, -4, 8.8, 3.5); c.restore(); tLine(c, q, TINK, 1.3, true); }
      else if (m === 'o') toon(c, (cc) => ell(cc, 0.3, 0.6, 1.9, 2.3, 0), '#6A1626', { sh: 0, lw: 1.3 });
      else if (m === 'bite') { toon(c, (cc) => cc.roundRect(-4.2, -1.8, 8.4, 4, 1.4), '#FFFFFF', { sh: 0, lw: 1.4 }); tLine(c, (cc) => { for (const x of [-2, 0, 2]) { cc.moveTo(x, -1.6); cc.lineTo(x, 2); } cc.moveTo(-4, 0.3); cc.lineTo(4, 0.3); }, TINK, 0.8, true); }
      else tLine(c, (cc) => { cc.moveTo(-3.2, 0.5); cc.quadraticCurveTo(0.2, 0.5, 3.4, -0.5); cc.moveTo(-3.2, 0.5); cc.lineTo(-3.8, 1.3); }, TINK, 1.5, true);
    });
  }
  const FACE = { dx: 2.6, dy: 1, lx: 1.1, ly: 1.3, lid: 0.62, brow: 1, mouth: 'tight' };   // his face turned to the shield: he looks at you in it
  /** The sickle sword: the grip on (0, 0), the blade along +x, the hook to +y. */
  function harpe(c) {
    c.save(); c.scale(1, -1); tInkLine(c, (cc) => { cc.moveTo(-7, 0); cc.lineTo(5, 0); }, '#6A4428', 3); toon(c, (cc) => circ(cc, -8, 0, 2), GOLD, { sh: 0.6, lw: 1.3 });
    shape(c, [[5, 2.4, 1], [18, 3.2], [31, 0.6], [40, -8], [43.5, -22, 1], [36.5, -13], [28, -7], [18, -4.4], [5, -2.8, 1]], STEEL, { sh: 1.5, lw: 1.7 }); if (!K.TV.far) lines(c, [[[8, -0.8], [19, -0.9], [30, -3.6], [38, -11]]], '#FFFFFF', 1.3);
    toon(c, (cc) => cc.roundRect(3.4, -4.8, 3, 9.6, 1.2), GOLD, { sh: 0, lw: 1.3 }); c.restore();
  }
  /** His own head as the mirror shows it: its middle on (x, y), m times its size. */
  function mirrorHead(c, x, y, m, F, teal) {
    const D = TOON.perseus; c.save(); c.translate(x, y); c.scale(-m, m); c.translate(0, 61);
    toon(c, (cc) => { cc.moveTo(-13, -40); cc.quadraticCurveTo(-10, -52, 0, -52); cc.quadraticCurveTo(10, -52, 13, -40); cc.closePath(); }, RED, { sh: 0, lw: 2 });
    toon(c, (cc) => circ(cc, 0, -61, 10.6), D.skin, { sh: 2.4, lw: 2.2 });
    if (!teal) face(c, D, { F }); else tLine(c, (cc) => { cc.moveTo(0.2, -57); cc.quadraticCurveTo(1.7, -55.6, 0.1, -55); cc.moveTo(-3, -52.4); cc.quadraticCurveTo(0, -53.6, 3, -52.4); }, TINK, 1.3, true);
    K.base.key(c, D, 'perseus', 'over', true, { ph: 0.2 }); c.restore();
  }
  /** Two hard glowing eyes. ask: round ones, he does not understand. */
  function hardEyes(c, x, y, s, ask) {
    local(c, x, y, 0, s, s, () => {
      const E = (cc) => { for (const sd of [-1, 1]) { if (ask) { cc.moveTo(sd * 5.4 + 4.2, 0); circ(cc, sd * 5.4, 0, 4.2); continue; } cc.moveTo(sd * 1.6, -0.6); cc.lineTo(sd * 9.2, -4.6); cc.quadraticCurveTo(sd * 10, 2.6, sd * 5.6, 3.6); cc.quadraticCurveTo(sd * 2.2, 3.4, sd * 1.6, -0.6); cc.closePath(); } };
      toon(c, E, TEAL, { sh: 0, lw: 1.7, raw: true }); c.fillStyle = '#F2FFFB'; c.beginPath(); for (const sd of [-1, 1]) ell(c, sd * 5.5, 0.1, ask ? 1.6 : 2, ask ? 1.6 : 1.7, -sd * 0.4); c.fill();
      tLine(c, (cc) => { for (const sd of [-1, 1]) { if (ask) { cc.moveTo(sd * 2, -7.4); cc.lineTo(sd * 8.6, sd > 0 ? -9.4 : -6.8); } else { cc.moveTo(sd * 0.8, -2.2); cc.lineTo(sd * 10.4, -7); } } }, TINK, 2.4, true);
    });
  }
  const SR = 27, IR = SR * 0.84;   // the shield as it is cached: its radius, the radius of the mirror in it
  /** The mirror shield, round like a full moon. o: {teal: the eyes that look out of it; ask; F: his face in it; hx, hy, hs: where and how large} */
  function mirrorShield(c, o) {
    const r = SR, R = IR;
    toon(c, (cc) => circ(cc, 0, 0, r), '#93A5B8', { sh: 1.8, lw: 3 }); c.fillStyle = tc('#5E6E82'); c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2; circ(c, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.03); } c.fill();
    c.save(); c.beginPath(); circ(c, 0, 0, R); c.fillStyle = tc(o.teal ? '#8FB4C4' : '#BBD0E2'); c.fill(); c.clip(); c.fillStyle = tc(o.teal ? '#B4D2DC' : '#D6E5F0'); c.beginPath(); circ(c, -R * 0.22, -R * 0.26, R * 0.98); c.fill();
    mirrorHead(c, num(o.hx, 0), num(o.hy, 0) * r, r / 15.5 * num(o.hs, 1), o.F, o.teal); c.fillStyle = rgba(o.teal ? '#7FB6C8' : '#CFE2F2', o.teal ? 0.2 : 0.26); c.fillRect(-r, -r, 2 * r, 2 * r);
    if (o.teal) hardEyes(c, num(o.hx, 0), num(o.hy, 0) * r + r * 0.03, r / 15.5 * num(o.hs, 1) * 1.02, o.ask);
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.beginPath(); c.moveTo(-R, -R * 0.1); c.lineTo(-R * 0.1, -R); c.lineTo(R * 0.12, -R); c.lineTo(-R, R * 0.12); c.closePath(); c.moveTo(-R, R * 0.24); c.lineTo(R * 0.24, -R); c.lineTo(R * 0.31, -R); c.lineTo(-R, R * 0.31); c.closePath(); c.fill();
    c.restore(); tLine(c, (cc) => circ(cc, 0, 0, R), TINK, 2, true);
  }
  /** The leather bag; its mouth on (0, 0). open: green light in it. */
  function bag(c, open) {
    const B = [[-10, 0, 1], [-14, 9], [-15, 19], [-9, 27], [1, 29], [11, 26], [15, 17], [13, 8], [9.6, 0, 1], [0, 2.6]];
    shape(c, B, '#7A5232', { sh: 3, lw: 2.4, hl: [-7, 12, 2, 4, 0.3] }); inside(c, B, () => { if (open) { c.fillStyle = rgba('#8BFF6E', 0.5); c.beginPath(); ell(c, 0, 0, 13, 6, 0); c.fill(); } lines(c, [[[-6, 4], [-8, 13], [-7, 24]], [[3, 5], [4, 15], [2, 25]]], dk(tc('#7A5232'), 0.42), 1.4); }, 2.4);
    if (!open) shape(c, [[-3, -1], [-10, -8, 1], [-4, -6.4], [0, -10, 1], [4, -6.4], [10, -8, 1], [3, -1]], '#7A5232', { sh: 1, lw: 1.9 });   // tied up
    shape(c, open ? [[-11, -2], [0, 1.4], [10.6, -2], [11, 2.4], [0, 5.8], [-11.6, 2.4]] : [[-5, -2.4], [0, -1], [5, -2.4], [5.4, 1.6], [0, 3], [-5.4, 1.6]], '#C79A4A', { sh: 1, lw: 1.7 });
    for (const [a, b] of [[-5, 16], [6, 13]]) tInkLine(c, (cc) => { cc.moveTo(a < 0 ? -6 : 4, 4); cc.quadraticCurveTo(a, 9, a + 1, b); }, '#C79A4A', 1.4);
  }
  const wing = (c, s, lw) => { toon(c, (cc) => K.wingPath(cc, 0, 0, 1, s, 0.4), '#FFFFFF', { sh: 1.2 * s / 1.42, lw }); if (!K.TV.far) lines(c, [[[3.4 * s / 1.42, -5 * s / 1.42], [7.4 * s / 1.42, -8.6 * s / 1.42]], [[4 * s / 1.42, -2.4 * s / 1.42], [8.4 * s / 1.42, -4.4 * s / 1.42]]], '#B9C6D4', 1); };
  const PC = K.FT_PIECE, SBOX = { x0: -29.4, y0: -29.4, w: 58.8, h: 58.8 };
  PC.per_harpe = [{ x0: -12, y0: -7, w: 59, h: 33 }, harpe]; PC.per_wing = [{ x0: -4, y0: -21, w: 30, h: 27 }, (c) => wing(c, 1.42, 1.5)]; PC.per_shoe = [{ x0: -3, y0: -14, w: 20, h: 18 }, (c) => wing(c, 0.92, 1.2)];
  PC.per_shield = [SBOX, (c) => mirrorShield(c, { hy: -0.08, hx: 0.6, hs: 0.9, F: { dx: 0, lx: 0, lid: 0.72, brow: 1.2, mouth: 'tight' } })]; PC.per_shield_teal = [SBOX, (c) => mirrorShield(c, { teal: true, hx: -1, hy: 0.02, hs: 0.92 })];
  PC.per_shield_ask = [SBOX, (c) => mirrorShield(c, { teal: true, ask: true, hx: -1, hy: 0.02, hs: 0.92 })]; PC.per_bag = [{ x0: -18, y0: -5, w: 36, h: 37 }, (c) => bag(c, true)]; PC.per_bag_shut = [{ x0: -18, y0: -13, w: 36, h: 45 }, (c) => bag(c, false)];
  /** The hero who runs against him, as the white shield shows him: small, seen from in front, in his own colours. */
  let ME = 'alkaios'; const MEI = { ph: 0, up: 0, lean: 0 }; { const old = G.ART.drawRunner; G.ART.drawRunner = function (ctx, id, x, y, s) { if (s && s.view === 'back' && TOON[id] && num(s.alpha, 1) > 0.9) { ME = String(id); MEI.ph = typeof s.runPhase === 'number' ? fract(s.runPhase) : fract(num(s.t, 0) * 1.4); MEI.up = s.anim === 'jump' ? bump(clamp(num(s.animT, 0), 0.02, 0.98)) : 0; MEI.lean = s.anim === 'dash' ? (s.mirror ? 1 : -1) : clamp(num(s.lean, 0), -1, 1); } return old.apply(this, arguments); }; }
  /** Eight pictures of a stride, or his jump: he runs in the mirror in step with the one on the road. */
  function youPiece() { const k = MEI.up > 0.05 ? 'j' : Math.floor(MEI.ph * 8) % 8, n = 'per_you_' + ME + '_' + k; if (!PC[n]) { const id = ME; PC[n] = [{ x0: -30, y0: -52, w: 60, h: 64 }, (c) => { c.beginPath(); circ(c, 0, -18.9, 29.4); c.clip(); const P = Object.assign({}, k === 'j' ? K.footPose(id, 'jump', 2, 'front') : K.footPose(id, 'run', k * 2, 'front')); P.mouth = 'open'; P.eyes = 'wide'; K.figure(c, id, 0, 0, 0.52, P, { view: 'front' }); }]; } return n; }

  // ================================================================== his body
  const live = (P) => !P.closeup && !(P.arms && P.arms.length) && P.pc === 1;   // a body for the fight: cloak, wings, shield and blade are drawn round it every frame
  const capKey = (c, D, id, front, P) => K.base.key(c, D, id, 'over', front, P);
  function key(c, D, id, layer, front, P) {
    const back = !front || P.turned;
    if (layer === 'back') {
      if (!live(P) && front && !P.closeup && P.pc !== 1 && !P.seated) cloakStill(c);
      const L = P.arms; if (front && !P.closeup && L && L.length > 1 && L[0].prop) L[1] = Object.assign({}, L[1], { after(cc, D2, g) { cc.save(); cc.translate(g.hx + 1.5, g.hy - 1); cc.scale(0.52, 0.52); mirrorShield(cc, { hy: -0.06, hx: 0, hs: 0.98, F: { dx: 0, lx: 0, lid: 0.7, brow: 1.2, mouth: 'tight' } }); cc.restore(); } });   // a new object each time: the game puts its small plain disc only on the arm it knows
      return;
    }
    if (!back) {   // a roll of the cloak round the neck, with a gold pin
      shape(c, [[-10, -50.4], [0, -47.4], [10, -50.4], [11.6, -47], [5, -43], [-1, -42], [-8, -43.6], [-12, -47]], RED, { sh: 1.4, lw: 1.8 }); lines(c, [[[-8, -47], [0, -44.8], [8, -47.2]]], dk(tc(RED), 0.4), 1.2); toon(c, (cc) => circ(cc, 7.6, -45.6, 2.5), GOLD, { sh: 0.8, lw: 1.4 });
    }
    if (live(P)) { capKey(c, D, id, !back, P); return; }
    capKey(c, D, id, !back, P); const w = 0.4 + 0.3 * Math.sin((P.ph || 0) * TAU); for (const sd of [-1, 1]) toon(c, (cc) => K.wingPath(cc, sd * 10.6, front ? -68 : -66.4, sd, 1.36, w), '#FFFFFF', { sh: 1.2, lw: 1.4 });
    if (P.closeup) for (const A of P.arms || []) if (A.side > 0) A.after = (cc) => rimPeek(cc, P.closeup.look === 'down');
  }
  /** The stare-down: he holds the shield beside his cheek and looks into it; the eyes in it look at you. */
  function rimPeek(c, low) { c.save(); c.translate(low ? 21 : 21.6, low ? -40 : -37.4); c.scale(0.66, 0.66); mirrorShield(c, { hy: -0.06, hx: 0, hs: 0.98, F: { dx: 0, lx: 0, lid: 0.7, brow: 1.2, mouth: 'tight' } }); c.restore(); c.save(); c.translate(low ? 5.4 : 6, low ? -35 : -32.4); toon(c, (cc) => { for (const [x, y] of [[0, -4], [-0.6, 0], [0, 4]]) { cc.moveTo(x + 4.2, y); ell(cc, x, y, 4.2, 2.3, 0); } }, TOON.perseus.skin, { sh: 0.6, lw: 1.3 }); c.restore(); }
  /** The cloak for the pictures that stand still (Summon, the wardrobe): behind him, to one side. */
  function cloakStill(c) { const C = CLF.map((q) => [q[0] * 0.82, q[1], q[3]]); shape(c, C, RED, { sh: 3.4 }); }
  /** The tunic; turned: his back, with the strap of the bag. */
  function torso(c, D, P, bw, front) { K.base.torso(c, D, P, bw, P.turned ? false : front); if (!front && !P.ghost && !P.closeup) capeBack(c, P); if (P.turned) { tInkLine(c, (cc) => { cc.moveTo(9, -46); cc.quadraticCurveTo(-1, -42, -12, -31); }, '#8A5A34', 2.6); } }
  /** From behind, on the road before you and beside you: the same red cape, from the shoulders to the hollows of his knees, thrown from side to side by the run. The game lays its short shoulder cloth over it. */
  function capeBack(c, P) {
    const a = (P.ph || 0) * TAU, w = (q) => Math.sin(a - q), L = [[-12.4, -50, 1], [0, -52.6], [12.4, -50, 1], [15.4 + 0.6 * w(0.4), -38], [17.6 + 1.6 * w(0.9), -24], [20.4 + 3 * w(1.5), -9.4 + 1.6 * w(2), 1], [13 + 2.4 * w(1.7), -12.6], [8 + 2.8 * w(1.9), -6.6 + 1.6 * w(2.6), 1], [1 + 2.4 * w(2), -11.4], [-7 + 2.8 * w(2.1), -6.6 - 1.6 * w(2.6), 1], [-12.6 + 2.4 * w(2.2), -12.6], [-20 + 3 * w(2.3), -9.4 - 1.6 * w(2), 1], [-17.4 + 1.6 * w(0.9), -24], [-15.4 + 0.6 * w(0.4), -38]];
    shape(c, L, RED, { sh: 3 }); if (!K.TV.far) lines(c, [[[-9, -30], [-10.6 + 1.4 * w(1.2), -21], [-11.4 + 2.2 * w(1.8), -14]], [[1, -29], [1.4 + 1.4 * w(1.2), -20], [0.8 + 2 * w(1.9), -13]], [[10, -30], [11.4 + 1.4 * w(1.2), -21], [13 + 2.2 * w(1.6), -15]]], dk(tc(RED), 0.4), 1.4);
  }
  function legOver(c, D, L, side, w, back, P) { if (live(P) || P.closeup) return; toon(c, (cc) => K.wingPath(cc, L[4] + side * 2.4, L[5] - 1.8, side, 0.86, 0.5 + 0.25 * Math.sin((P.ph || 0) * TAU + side)), '#FFFFFF', { sh: 0, lw: 1.1 }); tLine(c, (cc) => { cc.moveTo(lerp(L[2], L[4], 0.62) - 3, lerp(L[3], L[5], 0.62)); cc.lineTo(lerp(L[2], L[4], 0.62) + 3, lerp(L[3], L[5], 0.62) + 0.6); }, GOLD, 1.6, true); }
  const BOX = { x0: -46, y0: -92, w: 92, h: 102 };
  const heroProp = K.base.prop;
  K.define('perseus', { offProp: 'mirror', cape: RED, box: BOX, rage: 'perseus_mirror', fury() { }, drawKey: key, drawFace: face, drawTorso: torso, overLeg: legOver, drawProp(c, D, g, front, P) { return heroProp(c, Object.assign(Object.create(D), { drawProp: null }), g, front, P); } }, 'perseus');
  K.define('perseus_mirror', { rageRow: 1, rage: null, fury() { } }, 'perseus');
  K.CU_FACE.perseus = { ery: 3, tilt: 0.1, mouth: 'grim', own: 1 };

  // ================================================================== what is drawn live
  /** What is remembered of him between frames. */
  const mem = (A) => A.pe || (A.pe = { x: 0, y: 0, lx: 0, ly: 0, on: 0, beat: 0, w: 4, fl: 0, n: 0, fig: null });
  const RAGE = (D) => !!D.rageRow;
  /* The cloak from in front, blown out to one side by the run: [x, y, how far it swings, 1 = a corner]. */
  const CLF = [[12, -50, 0, 0], [-6, -51, 0, 0], [-19, -49, 0.2, 0], [-30, -51, 0.5, 0], [-41, -46, 0.8, 0], [-46, -36, 1, 1], [-41, -33, 0.9, 0], [-42, -24, 1, 0], [-46, -15, 1.2, 1], [-37, -14, 1, 0], [-32, -7, 1.1, 0], [-34, -1, 1.2, 1], [-23, -5, 0.9, 0], [-14, -10, 0.5, 0], [-8, -6, 0.6, 1], [2, -14, 0.2, 0], [12, -30, 0, 0]];
  /* The same from behind: one great sail of red over the right shoulder. */
  const CLB = [[-12, -50.6, 0, 0], [0, -53, 0, 0], [13, -50, 0, 0], [24, -47, 0.3, 0], [37, -50, 0.6, 0], [49, -46, 0.9, 0], [57, -36, 1.1, 1], [50, -33, 1, 0], [49, -25, 1, 0], [54, -16, 1.2, 1], [43, -17, 1, 0], [37, -12, 0.9, 0], [38, -5, 1.1, 1], [28, -11, 0.8, 0], [21, -16, 0.6, 0], [15, -12, 0.6, 1], [10, -19, 0.3, 0], [3, -32, 0.1, 0], [-5, -42, 0, 0]];
  /** fall 0..1: no wind in it, it hangs down on him. */
  function cloak(ctx, N, A, M, back) {
    const L = back ? CLB : CLF, t = A.t, f = clamp(M.fall, 0, 1), d = back ? 1 : -1, a = 1.9 + 0.12 * Math.abs(M.lx), C = L.map((q, i) => { const w = q[2], k = i * 0.42; let x = q[0] - M.lx * 0.7 * w + 0.7 * a * w * Math.sin(t * 9 - k), y = q[1] - M.ly * 0.8 * w + a * w * Math.sin(t * 9 - k - 1.1); if (f > 0) { x = lerp(x, d * (4 + (Math.abs(q[0]) - 4) * 0.42), f * Math.min(1, w * 1.4)); y = lerp(y, y + 12 * w + (q[1] < -30 ? 10 * w : 0), f); } return [x, y, q[3]]; });
    ctx.beginPath(); sp(ctx, C); ctx.lineJoin = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 5.2; ctx.stroke(); const vl = String(N.mode)[0] === 't'; ctx.fillStyle = K.ftCol(N, vl ? REDT : RED); ctx.fill(); if (N.far) return;
    const e = back ? [4, 5, 7, 8, 9, 10, 11, 12, 13, 14] : [3, 4, 6, 7, 8, 9, 10, 11, 12, 13], S = e.map((i, j) => { const q = C[i], u = j < 2 ? 1 : 0; return [q[0] - d * (u ? 0 : 1.4), q[1] + (u ? 10 + j * 3 : -1.5), q[2]]; });
    ctx.beginPath(); sp(ctx, S); ctx.fillStyle = K.ftCol(N, vl ? RED2T : RED2); ctx.fill();
    const P = (i, j, u, dy) => [lerp(C[i][0], C[j][0], u), lerp(C[i][1], C[j][1], u) + (dy || 0)]; ctx.beginPath(); if (back) { sp(ctx, [P(2, 5, 0.1, 5), P(3, 7, 0.4, 1), P(5, 7, 0.7, 0)], true); sp(ctx, [P(2, 17, 0.4, 0), P(3, 12, 0.55, 0), P(10, 12, 0.6, -3)], true); } else { sp(ctx, [P(1, 2, 0.6, 4), P(3, 6, 0.3, 4), P(4, 6, 0.7, 0)], true); sp(ctx, [P(1, 13, 0.4, 0), P(3, 10, 0.5, 0), P(9, 11, 0.4, -2)], true); } ctx.strokeStyle = K.ftCol(N, dk(RED, 0.4)); ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.stroke();
  }
  /** A wing with its root on (x, y): b 0..1 how far it is folded (down to 60 percent). */
  function flap(ctx, N, name, x, y, sd, b, rot, k) { ctx.save(); ctx.translate(x, y); ctx.rotate(sd * (num(rot, 0) + 0.34 * b)); ctx.scale(sd * k, k * lerp(1, 0.6, b)); K.ftPut(ctx, N, name, 0, 0, 0, 1); ctx.restore(); }
  function capWings(ctx, N, M, back, only) {
    const P = N.pose || {}, r = (P.bend || 0) + (P.headTilt || 0); ctx.save(); ctx.translate(N.head[0], N.head[1]); if (r) ctx.rotate(r); const b = 0.5 - 0.5 * Math.cos(M.beat * TAU); for (const sd of [-1, 1]) if (!only || only === sd) flap(ctx, N, 'per_wing', sd * 9.4, back ? -5.6 : -7, sd, b, -0.06 + 0.05 * M.ly, 1); ctx.restore();
  }
  function shoeWings(ctx, N, D, M) {
    const P = N.pose || {}, gY = -(P.by || 0) / (D.h || 1), b = 0.5 - 0.5 * Math.cos(M.beat * TAU + 0.9); for (const sd of [-1, 1]) { const L = K.legGeo(P, sd, D.build, gY, !!P.turned); if (L) flap(ctx, N, 'per_shoe', L[4] + sd * 2.6, L[5] - 2, sd, b, 0.1, 1); }
  }
  /** The shield on (x, y). light: how far the light has climbed in it; white: it burns; jolt 1..0 after a blow that rang off it. */
  function shield(ctx, N, A, M, s, x, y, rot, k, kx, name, light, white, jolt) {
    const t = A.t, j = num(jolt, 0), still = rot != null && (Math.abs(rot) < 0.05 || Math.abs(rot - LEANS) < 0.05); if (still) rot = Math.abs(rot) < 0.05 ? 0 : LEANS; if (j > 0) { x += 2.6 * j * Math.sin(t * 90); y -= 2.4 * j; k *= 1 + 0.05 * j; }
    if (light > 0.02) { K.haze(ctx, x, y, SR * k * (1.25 + 0.5 * light + (white ? 0.12 * Math.sin(t * 22) : 0)), '#F2FBFF', white ? 0.95 : 0.6 * light); }
    if (white && !N.calm) { ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t * 0.9, l = SR * k * (1.32 + 0.16 * Math.sin(t * 17 + i * 2.3)), w = 0.1; ctx.moveTo(Math.cos(a - w) * SR * k, Math.sin(a - w) * SR * k); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); ctx.lineTo(Math.cos(a + w) * SR * k, Math.sin(a + w) * SR * k); } ctx.fill(); ctx.restore(); }
    if (still) K.ftPut(ctx, N, rot ? name + '_l' : name, x, y, 0, k, kx); else K.ftPut(ctx, N, name, x, y, rot || 0, k, kx);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(k * (kx == null ? 1 : kx), k); const R = IR - 0.9;
    if (white) {
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); circ(ctx, 0, 0, R); ctx.fill(); ctx.save(); ctx.globalAlpha *= 0.85; ctx.rotate(PI - 0.05 * Math.sin(t * 7)); K.ftPut(ctx, Object.assign({}, N, { flash: 0 }), youPiece(), 3 * MEI.lean, 13.6 - 7 * MEI.up, 0.16 * MEI.lean, 0.72); ctx.restore();   // the one who runs at him, upside down
      ctx.beginPath(); circ(ctx, 0, 0, R); ctx.strokeStyle = '#CFEBFA'; ctx.lineWidth = 2.2; ctx.stroke();
    } else if (light > 0.02) {
      const y0 = R - 2 * R * light, w = R * 0.09, a0 = Math.asin(clamp(y0 / R, -1, 1)), wv = (yy, ph) => { const a = Math.asin(clamp(yy / R, -0.999, 0.999)), xx = Math.cos(a) * R; ctx.beginPath(); ctx.arc(0, 0, R, a, PI - a, false); const q = w * Math.min(1, xx / (R * 0.5)); ctx.bezierCurveTo(-xx * 0.5, yy + q * Math.sin(t * 9 + ph), -xx * 0.2, yy - q * Math.sin(t * 9 + ph + 1), 0, yy); ctx.bezierCurveTo(xx * 0.3, yy + q * Math.sin(t * 9 + ph + 1), xx * 0.6, yy - q * Math.sin(t * 9 + ph), xx, yy); ctx.closePath(); }; void a0;
      wv(y0, 0); ctx.fillStyle = '#CFE9F8'; ctx.fill(); wv(Math.min(R * 0.985, y0 + R * 0.13), 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    }
    if (!white && light < 0.02) { const f = fract(t + 0.35) / 0.24; if (f < 1) { const u = bump(f); ctx.save(); ctx.globalAlpha *= 0.75 * u; ctx.fillStyle = '#FFFFFF'; ctx.rotate(0.42); ctx.beginPath(); const xa = lerp(-0.98, 0.72, f) * R, xb = xa + R * 0.2, a0 = Math.acos(clamp(xa / R, -1, 1)), a1 = Math.acos(clamp(xb / R, -1, 1)); ctx.arc(0, 0, R, -a0, -a1, false); ctx.arc(0, 0, R, a1, a0, false); ctx.closePath(); ctx.fill(); ctx.restore(); glint(ctx, R * 0.78, -R * 0.78, 9.6 * u, '#FFFFFF'); } }   // once a second it flashes
    ctx.restore();
  }
  /** Three snake tails that look out of the bag. k 0..1: how far they are out. */
  const TAILS = [[-6, 15, -11], [1, 20, 2], [7, 13, 13]];
  function tails(ctx, N, A, M, x, y, s, k, rot) {
    if (k < 0.03) return; K.haze(ctx, x, y - 6 * s, 38 * s * (0.7 + 0.3 * k) * (1 + 0.06 * Math.sin(A.t * 8)), '#4DF03A', 0.95 * k); K.haze(ctx, x, y - 4 * s, 20 * s, '#C8FF9A', 0.8 * k); ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s, s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    TAILS.forEach(([dx, len, sw], i) => {
      const w = Math.sin(A.t * 5 + i * 1.7) * 2.6 - M.lx * 0.4, g = 0.3 + 0.7 * k, h = (y0) => 6 + (y0 - 6) * g, P = [[dx, 6, 3.3], [dx + sw * 0.05, h(-5), 3.1], [dx + sw * 0.75 * g + w * 0.4, h(-len * 0.7), 2.6], [dx + sw * 0.7 * g + w, h(-len - 4), 2.1], [dx + sw * 0.9 * g + (i ? 3 : -3) + w, h(-len - 8), 1.6], [dx + sw * 0.9 * g + (i ? 7 : -7) + w, h(-len - 5), 0.9]], T = K.along(P, 9).map((q, j) => [q[0], q[1], lerp(3.3, 0.9, j / 9)]);
      ctx.beginPath(); K.rigBand(ctx, T, 1, 0, 0); ctx.strokeStyle = TINK; ctx.lineWidth = 4.2; ctx.stroke(); ctx.fillStyle = K.ftCol(N, '#5DAF5A'); ctx.fill(); if (!N.far) { ctx.beginPath(); K.rigBand(ctx, T, 0.3, -0.5, 0); ctx.fillStyle = K.ftCol(N, '#A8D98A'); ctx.fill(); }
    }); ctx.restore();
  }
  function theBag(ctx, N, A, M, x, y, k, s) { const r = 0.12 + 0.02 * M.lx + 0.05 * Math.sin(A.t * 8.3); if (k > 0.03) tails(ctx, N, A, M, x, y, s, k, r); K.ftPut(ctx, N, k > 0.03 ? 'per_bag' : 'per_bag_shut', x, y, r, s); }
  /* SPEED: a turned picture costs about four times what an upright one does. What only sways (the shield on his arm, the blade while he runs) is drawn from pictures that are already turned: the shield at its
   * one usual tilt, the blade in steps of 6 degrees. In a blow both turn as before. */
  const LEANS = -0.14, STEP = PI / 30; for (const n of ['per_shield', 'per_shield_teal', 'per_shield_ask']) PC[n + '_l'] = [SBOX, (c) => { c.rotate(LEANS); PC[n][1](c); }];
  const turnedBlade = (b) => { const key = 'per_harpe@' + b; if (!PC[key]) { const r = b * STEP, c = Math.cos(r), n = Math.sin(r), P = [[-12, -7], [47, -7], [47, 26], [-12, 26]].map((q) => [q[0] * c - q[1] * n, q[0] * n + q[1] * c]), X0 = Math.min(...P.map((q) => q[0])), Y0 = Math.min(...P.map((q) => q[1])); PC[key] = [{ x0: X0, y0: Y0, w: Math.max(...P.map((q) => q[0])) - X0, h: Math.max(...P.map((q) => q[1])) - Y0 }, (cc) => { cc.rotate(r); harpe(cc); }]; } return key; };
  const SW = { at: null, b: 0 };
  const blade = (ctx, N, x, y, wr, k, kx) => {
    const a = wr - PI / 2, sp = SW.at == null ? 9 : Math.abs(a - SW.at); SW.at = a; if (N.part || SC.on || N.move || sp > 0.05 || kx != null) { K.ftPut(ctx, N, 'per_harpe', x, y, a, k, kx); return; }
    if (Math.abs(a / STEP - SW.b) > 0.7) SW.b = Math.round(a / STEP); K.ftPut(ctx, N, turnedBlade(SW.b), x, y, 0, k);
  };
  /** The path the blade has just cut: a white crescent between two angles round (x, y), thick in the middle, gone after a moment. */
  function cut(ctx, x, y, r0, r1, a0, a1, u, flat) {
    if (u >= 1) return; const ga = ctx.globalAlpha, h = lerp(a0, a1, clamp(u * 1.6 - 0.3, 0, 0.9)); ctx.save(); ctx.translate(x, y); ctx.scale(1, flat || 1); ctx.globalAlpha = ga * (1 - u * u); const n = 14, O = [], I = []; for (let i = 0; i <= n; i++) { const w = i / n, a = lerp(h, a1, w), th = (r1 - r0) * Math.sin(PI * Math.pow(w, 1.6)) * (1 - 0.6 * u); O.push([Math.cos(a) * r1, Math.sin(a) * r1]); I.push([Math.cos(a) * (r1 - th), Math.sin(a) * (r1 - th)]); }
    ctx.beginPath(); O.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1])); for (let i = n; i >= 0; i--) ctx.lineTo(I[i][0], I[i][1]); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(TINK, 0.55); ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore(); ctx.globalAlpha = ga;
  }

  // ================================================================== his poses
  const legs = (by, a, b) => { const f = (q) => [q[0], q[1], q[2], q[3] - by * 0.6, q[4], q[5] - by, q[6] || 0, !!q[7]]; return { '-1': f(a), '1': f(b) }; };
  const F = (o) => Object.assign({}, FACE, o), B0 = { pc: 1 };
  const LOWL = legs(5, [-4.8, -25, -13.5, -17, -25, -3.6, 0.3], [4.8, -25, 13, -17, 9, -2.4]), BACKL = legs(5, [-4.8, -25, -20, -20, -24, -3, 0], [4.8, -25, 16, -14, 25, -5, 0.8]);
  const pose = (o) => Object.assign({ pc: 1 }, o);
  const FIGS = {
    run: (k) => { const a = Math.sin(k / 16 * TAU); return pose({ bend: 0.07 + 0.03 * a, headTilt: 0.1 - 0.03 * a, headDx: 1.2, F: F() }); },
    per_float: ['jump', 1, pose({ legPose: null, legPts: { '-1': [-4.8, -25, -12.4, -28, -9.6, -16.4, 0.3, true], '1': [4.8, -25, 12.8, -26.4, 7.4, -15.4, 0.3, true] }, by: 0, bend: 0.1, headTilt: 0.12, headDx: 1.4, F: F({ mouth: 'smirk' }) })],
    low: ['strike', 4, pose({ legPts: LOWL, by: 5, bend: 0.13, headTilt: 0.12, headDx: 1.5, F: F() })], step: ['strike', 5, pose({ legPose: 'lunge', by: 2, bend: -0.06, headTilt: 0.1, headDx: 1, F: F({ mouth: 'shout' }) })],
    wide: ['strike', 5, pose({ legPose: 'wide', by: 1, bend: 0.04, headTilt: 0.06, F: F() })], air: ['jump', 2, pose({ by: 0, F: F({ mouth: 'shout' }) })],
    rest: ['cast', 0, pose({ legPts: legs(4, [-4.8, -25, -11, -15, -13, -2.6], [4.8, -25, 10, -15, 11, -2.6]), by: 4, bend: -0.05, headTilt: 0.12, headDrop: 2, F: F({ mouth: 'o', lid: 0.4 }) })],
    knee: ['kneel', 0, pose({ legPts: { '-1': [-5, -25, -15.4, -26.4, -15.6, -11.6, 0, true, 1.1], '1': [4.8, -25, 12, -12.4, 25, -11.6, 0.35, false] }, by: 9, drop: false, headDrop: 4, headTilt: 0.16, F: F({ shut: 1, dx: 0.6, mouth: 'o' }) })],
    per_struck: ['kneel', 0, pose({ legPts: { '-1': [-5, -25, -15.4, -26.4, -15.6, -11.6, 0, true, 1.1], '1': [4.8, -25, 12, -12.4, 25, -11.6, 0.35, false] }, by: 9, drop: false, bend: -0.13, headTilt: -0.36, headDx: -1.6, headDrop: 0, F: F({ shut: 1, dx: -1.8, dy: -0.6, mouth: 'shout' }) })],   // struck while he is down: his head flies back, he stays on his knee
    up: ['kneel', 1, pose({ F: F({ dx: 1 }) })], knock: ['knock', 0, pose({ F: F({ mouth: 'shout', dx: 0 }) })], call: ['pose', 1, pose({ legPose: 'wide', by: 1, bend: 0.05, headTilt: -0.08, F: F({ dx: 0, lx: 0, ly: 0, mouth: 'shout' }) })],
    reel: ['hurt', 0, pose({ legPose: 'lift', headTilt: -0.2, bend: 0.1, F: F({ shut: 1, dx: -1, mouth: 'shout' }) })], reel2: ['hurt', 1, pose({ legPose: 'plant', headTilt: -0.08, F: F({ dx: 0, lx: 0 }) })],
    // Harpe Cut: turned away, then the whole body behind the blade
    per_cutw: ['strike', 5, pose({ legPts: legs(4, [-4.8, -25, -14, -16, -19, -2.8], [4.8, -25, 11, -17, 14, -3.4]), by: 4, bend: -0.16, headTilt: 0.2, headDx: 2, F: F({ lid: 0.75 }) })],
    per_cut: ['strike', 5, pose({ legPts: legs(6, [-4.8, -25, -13, -17, -24, -5, 0.5], [4.8, -25, 15, -17, 17, -2.6]), by: 6, bend: 0.2, headTilt: -0.02, headDx: 1, F: F({ mouth: 'shout', dx: 1.4 }) })],
    per_back: ['strike', 5, pose({ legPts: legs(6, [-4.8, -25, -16, -18, -18, -2.6], [4.8, -25, 13, -16, 23, -5, 0.5]), by: 6, bend: -0.18, headTilt: 0.16, headDx: 1, F: F({ mouth: 'shout', dx: 1.4 }) })],
    // Low Hook: down on one heel
    per_low: ['strike', 4, pose({ legPts: legs(13, [-4.8, -25, -17, -16, -13, -3], [4.8, -25, 17, -15, 27, -4, 0.2]), by: 13, bend: -0.1, headTilt: 0.16, headDx: 1.4, F: F({ lid: 0.75 }) })],
    per_low2: ['strike', 4, pose({ legPts: legs(14, [-4.8, -25, -17, -15, -28, -4, 0.3], [4.8, -25, 17, -16, 14, -3]), by: 14, bend: 0.14, headTilt: 0, headDx: 1, F: F({ mouth: 'shout' }) })],
    // Bright Shield: down behind it, only the cap and the shoes look out; then up again, round the rim
    per_ask: ['strike', 4, pose({ legPts: legs(9, [-4.8, -25, -15, -16, -17, -2.6], [4.8, -25, 13, -17, 12, -2.6]), by: 9, bend: -0.2, headTilt: -0.16, headDx: -3, F: { dx: 0, dy: 0, lx: 0, ly: 0.8, lid: 0, wide: 1, brow: -0.4, upL: 2, upR: 0.4, mouth: 'o' } })],
    // the rage begins: his hand in the bag, his face turned away, his eyes shut
    per_dig: ['cast', 0, pose({ legPose: 'wide', by: 2, bend: -0.12, headTilt: -0.22, headDx: -2, F: F({ shut: 1, dx: -2.4, brow: 1, mouth: 'tight' }) })],
    // how he joins
    per_blink: ['cast', 0, pose({ legPose: 'plant', by: 1, bend: 0.02, headTilt: 0.08, F: F({ dx: 0.6, lid: 1, lx: 0, ly: 0, brow: 0.8, mouth: 'tight' }) })], per_blink2: ['cast', 0, pose({ legPose: 'plant', by: 1, bend: 0.02, headTilt: 0.1, F: F({ shut: 1, dx: 0.6, mouth: 'tight' }) })],
    per_bite: ['cast', 0, pose({ legPose: 'wide', by: 1, bend: 0.03, headTilt: 0.1, headDrop: 2, F: F({ dx: 0.8, lid: 0.9, lx: 0.3, ly: 1.6, brow: 1.2, mouth: 'bite' }) })], per_pull: ['cast', 0, pose({ legPose: 'wide', by: 1, bend: 0.08, headTilt: -0.24, headDrop: -1.6, F: F({ shut: 1, dx: -0.6, brow: 1.4, mouth: 'bite' }) })],
    // the betrayal: he pulls his hand back and grins, he lifts the sickle over his head, he looks at what he has done
    per_grin: ['cast', 0, pose({ legPose: 'plant', by: 0, headTilt: -0.08, headDx: -1, F: F({ dx: 2.2, dy: 0.4, lx: 1.4, ly: 0.8, lid: 0.8, brow: 1.4, mouth: 'smirk' }) })],
    per_raise: ['strike', 5, pose({ legPts: legs(5, [-4.8, -25, -15, -18, -21, -2.8], [4.8, -25, 13, -16, 12, -3.4]), by: 5, bend: -0.12, headTilt: 0.12, headDx: 1.4, F: F({ dx: 2.4, lx: 1.4, ly: 1, lid: 0.55, brow: 1.4, mouth: 'shout' }) })],
    per_stand: ['cast', 0, pose({ legPose: 'plant', by: 0, headTilt: 0.06, F: F({ dx: 0.6, lx: 0, ly: 0.4, lid: 0.35, brow: 0.2, mouth: 'smirk' }) })]
  };
  /* The second half: his back to us. His legs are the ones the game gives a runner from behind. */
  const T = (o) => pose(Object.assign({ turned: true, bend: -0.03, headTilt: -0.06, headDx: 1 }, o));
  const TURN = {
    run: (k) => { const P0 = K.footPose('perseus', 'run', k, 'back', { nb: true }), a = Math.sin(k / 16 * TAU), g = (sd) => { const L = K.legGeo(P0, sd, TOON.perseus.build, -(num(P0.by, 0)) / num(TOON.perseus.h, 1), true); return [L[0], L[1], L[2], L[3], L[4], L[5], L[6], !!L[7]]; }; return T({ legPts: { '-1': g(-1), '1': g(1) }, run: null, legRun: false, legPose: 'plant', by: num(P0.by, 0), bend: -0.03 - 0.03 * a, headTilt: -0.05 + 0.03 * a }); },
    per_float: ['jump', 1, T({ legPts: { '-1': [-4.8, -25, -11, -20, -8, -11.6, 0.9, true], '1': [4.8, -25, 11, -18, 9.6, -9, 0.9, true] }, by: 0 })],
    low: ['strike', 4, T({ legPts: BACKL, by: 5 })], step: ['strike', 5, T({ legPts: BACKL, by: 5, bend: -0.1 })], wide: ['strike', 5, T({ legPose: 'wide', by: 1 })], air: ['jump', 2, T({ legPts: { '-1': [-4.8, -25, -9, -15, -9, -4, 0.8, false], '1': [4.8, -25, 9, -15, 10, -6, 0.8, false] }, by: 0 })], call: ['pose', 1, T({ legPts: BACKL, by: 5 })], knock: ['knock', 0, T({ legPose: 'wide', by: 1 })],
    reel: ['hurt', 0, T({ legPose: 'lift', bend: 0.12, headTilt: 0.16 })], reel2: ['hurt', 1, T({ legPose: 'plant', bend: 0.04 })], rest: ['cast', 0, T({ legPts: legs(5, [-4.8, -25, -12, -15, -14, -2.6], [4.8, -25, 11, -15, 12, -2.6]), by: 5, bend: 0.06, headTilt: 0.12, headDrop: 2 })],
    per_cutw: ['strike', 5, T({ legPts: legs(4, [-4.8, -25, -13, -17, -17, -3], [4.8, -25, 14, -16, 20, -3.4]), by: 4, bend: 0.14, headTilt: -0.12 })], per_cut: ['strike', 5, T({ legPts: BACKL, by: 6, bend: -0.18, headTilt: 0.02 })], per_back: ['strike', 5, T({ legPts: legs(6, [-4.8, -25, -16, -14, -26, -5, 0.8], [4.8, -25, 15, -20, 19, -3]), by: 6, bend: 0.16, headTilt: -0.04 })],
    per_low: ['strike', 4, T({ legPts: legs(13, [-4.8, -25, -17, -16, -13, -3], [4.8, -25, 17, -15, 27, -4, 0.6]), by: 13, bend: 0.1 })], per_low2: ['strike', 4, T({ legPts: legs(14, [-4.8, -25, -17, -15, -28, -4, 0.6], [4.8, -25, 17, -16, 14, -3]), by: 14, bend: -0.14 })],
    per_ask: ['strike', 4, T({ legPts: legs(7, [-4.8, -25, -15, -16, -17, -2.6], [4.8, -25, 13, -17, 12, -2.6]), by: 7, bend: 0.08, headTilt: -0.2, headDx: -2 })],
    // Over the Shoulder: he leans away from us, then the whole back bends towards us with the blade
    per_ovw: ['strike', 5, T({ legPts: legs(5, [-4.8, -25, -13, -20, -15, -4], [4.8, -25, 15, -15, 24, -5, 0.8]), by: 5, bend: 0.1, headTilt: 0.1, headDrop: 3 })], per_ovl: ['strike', 5, T({ legPts: legs(8, [-4.8, -25, -17, -17, -24, -3], [4.8, -25, 16, -15, 20, -4, 0.5]), by: 8, bend: -0.16, headTilt: 0.26, headDx: 3 })], per_ovr: ['strike', 5, T({ legPts: legs(8, [-4.8, -25, -15, -15, -20, -4, 0.5], [4.8, -25, 18, -17, 25, -3]), by: 8, bend: 0.14, headTilt: -0.24, headDx: -2 })],
    // Air Stamp
    per_rise: ['jump', 1, T({ legPts: { '-1': [-4.8, -25, -13, -23, -8, -13, 1, true, 1.1], '1': [4.8, -25, 13, -23, 8, -13, 1, true, 1.1] }, by: 0, bend: 0.02, headTilt: 0.04 })], per_drop: ['jump', 3, T({ legPts: { '-1': [-4.8, -25, -6.4, -14, -6.4, -3.6, 0.6, false], '1': [4.8, -25, 6.4, -14, 6.4, -3.6, 0.6, false] }, by: 0 })], per_land: ['jump', 4, T({ legPts: legs(11, [-4.8, -25, -15, -15, -12, -2.4], [4.8, -25, 15, -15, 12, -2.4]), by: 11, bend: 0, headTilt: 0.1, headDrop: 4 })],
    knee: FIGS.knee, up: FIGS.up
  };
  /* Behind the Bright Shield he backs away in small steps: eight pictures of his feet, taken from the clock of his steps. */
  for (let i = 0; i < 8; i++) {
    const st = (sd) => { const a = i / 8 * TAU + (sd > 0 ? PI : 0), l = Math.max(0, Math.sin(a)), o = Math.cos(a); return [sd * 5, -25, sd * (17.4 + 1.4 * l), -20 - 2 * l, sd * (17.5 + 3.5 * o), -2.6 - 5.4 * l, sd * 0.1 * l]; }, y = 20 - 1.4 * Math.abs(Math.sin(i / 8 * TAU)), L = () => legs(y, st(-1), st(1));
    FIGS['per_hide' + i] = ['strike', 4, pose({ legPts: L(), by: y, bend: 0, headDrop: 3, F: F({ dx: 0, dy: 1.6, lx: 0, ly: 1.4 }) })]; TURN['per_hide' + i] = ['strike', 4, T({ legPts: L(), by: y, bend: 0, headTilt: 0, headDx: 0, headDrop: 3 })];
  }
  for (const n in FIGS) if (!TURN[n]) TURN[n] = FIGS[n];

  // ================================================================== his moves
  const tel = (s) => clamp(num(s.telegraph, 0), 0, 1), odd = (s, A) => (num(s.hitI, 0) - (/:windup$/.test(A.M || '') ? 1 : 0)) & 1;
  /** One step back after the other: his body goes from foot to foot, and the shield shakes in both hands while the light is on. */
  const backing = (A, k) => { const a = fract(A.gait) * TAU; return { dx: 2.6 * Math.sin(a), dy: -1.3 * Math.abs(Math.cos(a)), sq: 0.96 + 0.014 * Math.sin(a * 2), hy: -38 + 1.6 * Math.sin(a * 2 + 1), oy: -40 + k * Math.sin(A.t * 47), ox: 9 + k * Math.sin(A.t * 39) }; };
  let CF = 'per_cut', OF = 'per_ovl', KF = 'per_cutw', HF = 'per_hide0';
  const MOVES = {
    harpe_cut: { fs: 0.2, fig: { get w() { return KF; }, get s() { return CF; }, get c() { return CF; }, get f() { return CF; } },
      w: (s) => { const b = num(s.hitI, 0) % 2, e = tel(s); KF = b ? 'per_cut' : 'per_cutw'; return b ? { hx: 15 + 3 * e, hy: -57 - 6 * e, hz: 0.45, wr: 1.25 - 0.5 * e, wk: 1.1, ox: 13 - 3 * e, oy: -24, tw: 0.04 + 0.08 * e, dx: 2 * e } : { hx: -30 - 4 * e, hy: -57 - 9 * e, wr: -0.75 - 0.75 * e, wk: 1, ox: 21 + 5 * e, oy: -36 - 3 * e, tw: -0.04 - 0.09 * e, dx: -2 * e, dy: 1, sq: 1 - 0.04 * e }; },
      s: (s) => { const b = num(s.hitI, 0) % 2; CF = b ? 'per_back' : 'per_cut'; return b ? { hx: 6, hy: -38, hz: 0.8, wr: 3.1, wk: 1.45, ox: 24, oy: -40, tw: 0 } : { hx: -20, hy: -42, hz: 0.7, wr: -2.3, wk: 1.4, ox: 24, oy: -36, tw: -0.02, dy: 2 }; },
      c: (s) => { const b = num(s.hitI, 0) % 2; return b ? { hx: -27, hy: -40, hz: 0.7, wr: 4.35, wk: 1.35, ox: 27, oy: -42, tw: -0.13, dx: -4, dy: 3, sq: 1.02 } : { hx: 17, hy: -33, hz: 1, wr: -4.35, wk: 1.45, ox: 22, oy: -46, tw: 0.13, dx: 5, dy: 4, sq: 0.97 }; },
      f: (s, A) => { const b = odd(s, A); return b ? { hx: -31, hy: -47, hz: 0.4, wr: 4.9, wk: 1.2, ox: 28, oy: -44, tw: -0.16, dx: -5, dy: 3 } : { hx: 23, hy: -39, hz: 0.7, wr: -4.75, wk: 1.25, ox: 20, oy: -46, tw: 0.16, dx: 6, dy: 4, sq: 0.98 }; }, r: { hx: -25, hy: -29, wr: -2.3, ox: 20, oy: -26, sq: 0.95 } },
    low_hook: { fs: 0.26, slam: 24, fig: { w: 'per_low', s: 'per_low', c: 'per_low2', f: 'per_low2' },
      w: (s) => { const e = tel(s); return { hx: -28 - 7 * e, hy: -34 + 9 * e, wr: -1.35 - 0.55 * e, wk: 1.08, ox: 20 + 2 * e, oy: -42 - 5 * e, tw: -0.03 - 0.07 * e, dx: -2 * e, dy: 2 + 2 * e, sq: 1 - 0.05 * e }; },
      s: { hx: -17, hy: -20, hz: 0.7, wr: -2.75, wk: 1.5, ox: 24, oy: -44, tw: -0.04, dy: 4 }, c: { hx: 13, hy: -17, hz: 1, wr: -4.1, wk: 1.6, ox: 22, oy: -50, tw: 0.1, dx: 5, dy: 5, sq: 0.95 }, f: { hx: 24, hy: -24, hz: 0.8, wr: -4.85, wk: 1.35, ox: 20, oy: -52, tw: 0.14, dx: 6, dy: 4, sq: 0.95 }, r: { hx: -25, hy: -29, wr: -2.3, ox: 20, oy: -26, sq: 0.95 } },   // the way back is low, past his knees and up outside his body: never over his face
    bright_shield: { fs: 0.1, fig: { get w() { return HF; }, get s() { return HF; }, get c() { return HF; }, get f() { return HF; }, r: 'per_ask' },
      w: (s, A) => Object.assign({ hx: -27, hy: -38, wr: -0.6, wk: 0.95, ox: 9, oy: -40, oz: 0.6, tw: 0, q: 1 }, backing(A, 0)), s: { hx: -27, hy: -38, wr: -0.6, ox: 9, oy: -40, oz: 0.6, sq: 0.96, q: 1 }, c: (s, A) => Object.assign({ hx: -27, wr: -0.6, oz: 0.6, q: 1 }, backing(A, 0.7)), f: (s, A) => Object.assign({ hx: -27, wr: -0.6, oz: 0.6, q: 1 }, backing(A, 0.7)),
      r: (s, A) => ({ hx: -21, hy: -30, wr: -1.9, ox: 21 + 1.2 * Math.sin(A.t * 6), oy: -22, oz: 0.5, tw: -0.03, dx: 0, sq: 1, q: 0 }) },
    over_shoulder: { fs: 0.2, slam: 20, fig: { w: 'per_ovw', get s() { return OF; }, get c() { return OF; }, get f() { return OF; } },
      w: (s) => { const e = Math.pow(tel(s), 0.85), b = num(s.hitI, 0) % 2; return { hx: -24 - 5 * e, hy: -57 - 9 * e, ox: 25 + (b ? 6 : -15) * e, oy: -61 - 17 * e, wr: 0.55 + (b ? 0.6 : -1.2) * e, wk: 1 - 0.2 * e, tw: 0.02 + (b ? -0.13 : 0.13) * e, dx: (b ? 9 : -9) * e, dy: -1 - 9 * e, sq: 1 + 0.07 * e, wu: 1, q: 0 }; },   // from the rest straight up and over: never down first and back through the same pose
      s: (s) => { const b = num(s.hitI, 0) % 2; OF = b ? 'per_ovr' : 'per_ovl'; return { hx: -25, hy: -52, ox: b ? 17 : 4, oy: -68, oz: 0.5, wr: b ? 0.6 : -0.6, wk: 1.1, dy: -2, wu: 1, q: 0.35 }; }, c: (s) => { const b = num(s.hitI, 0) % 2; return { hx: -26, hy: -50, ox: b ? 19 : -8, oy: -55, oz: 1, wr: PI, wk: 1.5, tw: b ? 0.06 : -0.06, dy: 4, sq: 0.94, wu: 1, q: 1 }; },
      f: (s, A) => { const b = odd(s, A); return { hx: -26, hy: -50, ox: b ? 19 : -8, oy: -53, oz: 1, wr: PI, wk: 1.5, tw: b ? 0.07 : -0.07, dy: 5, sq: 0.94, wu: 1, q: 1 }; }, r: { hx: -26, hy: -46, ox: 23, oy: -26, wr: 1.9, sq: 0.95, wu: 1, q: 0 } },
    air_stamp: { fs: 0.34, slam: 46, fig: { w: 'per_rise', s: 'per_drop', c: 'per_land', f: 'per_land' },
      w: (s, A) => { const e = tel(s), u = Math.pow(e, 0.8); return { hx: -26 - 2 * e, hy: -58 - 6 * e, ox: 26 + 2 * e, oy: -56 - 14 * e, wr: 0.7 - 0.3 * e, dy: -3 - 31 * u + 1.6 * Math.sin(A.t * 11), sq: 1 + 0.05 * e, tw: 0.02 * Math.sin(A.t * 7), wu: 1 }; },
      s: { hx: -27, hy: -66, ox: 27, oy: -74, wr: 0.2, dy: -22, sq: 1.1, wu: 1 }, c: { hx: -26, hy: -48, ox: 27, oy: -46, wr: 1.2, dy: 5, sq: 0.8, wu: 1 }, f: { hx: -27, hy: -50, ox: 28, oy: -50, wr: 1.1, dy: 3, sq: 0.9, wu: 1 }, r: { hx: -26, hy: -46, ox: 23, oy: -26, wr: 1.9, sq: 0.95, wu: 1 } },
    per_scene: { fig: { get c() { return SC.fig; } }, c: () => SC.v }
  };
  /* In the second half the hands change places on the screen: what the moves of the first half say about the blade hand counts for the other side. */
  const flip = (f) => (typeof f === 'function' ? (s, A) => flip(f(s, A)) : f && { hx: -num(f.ox, 20) - 2, hy: num(f.oy, -36) - 14, hz: num(f.oz, 0), ox: -num(f.hx, -27), oy: num(f.hy, -50), oz: num(f.hz, 0), wr: -num(f.wr, 0), wk: num(f.wk, 1), tw: -num(f.tw, 0), dx: -num(f.dx, 0), dy: num(f.dy, 0), sq: num(f.sq, 1), wu: 1, q: 0 });
  const MIRROR = Object.assign({}, MOVES); for (const n of ['harpe_cut', 'low_hook']) { const m = MOVES[n], o = { fs: m.fs, slam: m.slam, fig: m.fig }; for (const p of ['w', 's', 'c', 'f', 'r']) o[p] = flip(m[p]); MIRROR[n] = o; }
  const backing2 = (A, k) => { const b = backing(A, k); return { hx: -11, hy: b.oy - 2, hz: 0.5, ox: 27, oy: b.hy, wr: 0.7, wk: 0.95, dx: b.dx, dy: b.dy, tw: 0, sq: b.sq, wu: 1, q: 1 }; };
  MIRROR.bright_shield = Object.assign({}, MOVES.bright_shield, { w: (s, A) => backing2(A, 0), r: (s, A) => ({ hx: -25 + 1.2 * Math.sin(A.t * 6), hy: -60, ox: 22, oy: -30, wr: 2, tw: 0.02, sq: 1, wu: 1, q: 0 }) });
  MIRROR.bright_shield.s = MIRROR.bright_shield.c = MIRROR.bright_shield.f = (s, A) => backing2(A, 0.7);

  const SC = { on: false, fig: 'per_stand', v: {}, bag: null, tails: 0, shield: 1, harpe: 1, fall: 0, low: null, sling: 0, big: false };
  const hiding = (N) => N.move === 'bright_shield' && N.part !== 'r';
  const BIG = { m: null, t: -1 };   // the sickle in the blow of the betrayal: it is drawn in front of the one it strikes (KILL_X.kill_harpe)
  const ROW = {
    rest: { hx: -28, hy: -56, wr: -0.15, wk: 0.92, ox: 21, oy: -30, step: 1.7, q: 0 }, figs: FIGS, moves: MOVES, live: 1, off() { },
    under(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), P = N.pose || {}, rage = RAGE(D), t = !!P.turned; if (t || (P.F && P.F.shut)) { const b = K.ftBody(rage ? 'perseus_mirror' : 'perseus', N.fig, N.b, N.mode); if (b && b.extra) b.extra.eyes = null; }   // no eyes through the back of his head, none through shut lids
      const e = 1 - Math.exp(-A.dt / 0.09), hx = v.dx + N.head[0] + v.tw * 61, hy = v.dy + N.head[1] * v.sq; if (A.first || !M.on) { M.x = hx; M.y = hy; M.on = 1; } M.x += (hx - M.x) * e; M.y += (hy - M.y) * e; M.lx = clamp((hx - M.x) * 1.4, -11, 11); M.ly = clamp((hy - M.y) * 1.2, -11, 11);
      const w = N.move === 'air_stamp' && N.part === 'w' ? 7 : A.fly ? 5.4 : M.down ? 1.2 : N.part === 'w' ? 3.4 : 2.1; M.w += (w - M.w) * e; M.beat = fract(M.beat + A.dt * M.w); const fall = SC.on ? SC.fall : M.down ? 0.85 : N.part === 'r' ? 0.3 : 0; M.fall = A.first ? fall : lerp(num(M.fall, 0), fall, e);
      M.front = false; if (!t) cloak(ctx, N, A, M, false); if (SC.on && SC.sling > 0) { const z = SC.sling; shield(ctx, N, A, M, s, lerp(O[0] + 3.4, 3, z), lerp(O[1] - 1, -41, z), 0, lerp(0.72, 0.74, z), 1 - 0.7 * bump(z), 'per_shield', 0, 0, 0); }   // the shield hangs on his back shoeWings(ctx, N, D, M); capWings(ctx, N, M, t); void W; void O;
    },
    put(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), t = !!(N.pose || {}).turned;
      if (t) {   // his back to us: the cloak over his shoulder, the bag at his side, the shield beside his head
        const hide = hiding(N), sh = s.art && s.art.shield; if (!hide && SC.shield && num(v.wu, 0) > 0.5) shield(ctx, N, A, M, s, W[0] - 11, W[1] - 7, Math.abs(v.tw) < 0.05 ? 0 : v.tw, 0.87, null, N.move === 'bright_shield' && N.part === 'r' ? 'per_shield_ask' : 'per_shield_teal', num(sh, 0), 0, 0); return;
      }
      if (!SC.harpe && SC.on) return; if (SC.on && SC.big) { Object.assign(BIG, { m: ctx.getTransform(), x: W[0], y: W[1], a: v.wr - PI / 2, k: v.wk, z: v.hz, N: Object.assign({}, N), t: SC.t }); return; } blade(ctx, N, W[0], W[1], v.wr, v.wk); void O;
      if (SC.on && SC.t != null) { const a = v.wr - PI / 2, c = Math.cos(a), n = Math.sin(a); BLT.m = ctx.getTransform(); BLT.x = W[0] + (43 * c - 21 * n) * v.wk; BLT.y = W[1] + (43 * n + 21 * c) * v.wk; BLT.t = SC.t; }
    },
    over(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), P = N.pose || {}, t = !!P.turned, yS = -30.6 - num(P.by, 0) / num(D.h, 1), a = s.art || {}, li = num(a.shield, 0), wh = num(a.white, 0) > 0.5, sp1 = num(a.splint, 0), act = N.part === 'c' || N.part === 'f' || N.part === 's', hide = hiding(N), since = num(A.since, 9);
      if (!t && (!SC.on || SC.shield)) {
        const q = hide ? ease(clamp(num(A.part === 'w' ? A.u * 6 : 1, 1), 0, 1)) : 0, broke = !!M.down; M.q = A.first ? q : lerp(num(M.q, 0), hide ? 1 : 0, 1 - Math.exp(-A.dt / 0.045)); const z = M.q, x = lerp(O[0] + 3.4, 0, z), y = lerp(O[1] - 1, yS, z), k = lerp(0.72 + 0.12 * clamp(v.oz - 0.5, 0, 1), 0.93, z);
        shield(ctx, N, A, M, s, x, y, lerp(-0.14 + 0.6 * v.tw + (broke ? 0.5 : 0), 0, z), k, lerp(1 - 0.5 * clamp(v.q2, 0, 1), 1, z) * (broke ? 0.8 : 1), 'per_shield', li, wh, sp1);
        if (z > 0.4) for (const [hx, hy, a0] of [[W[0] + 1, W[1], -0.5]]) { void hx; void hy; void a0; }
      }
      if (t) {
        const hidden = hide || num(M.q, 0) > 0.05; M.q = A.first ? (hide ? 1 : 0) : lerp(num(M.q, 0), hide ? 1 : 0, 1 - Math.exp(-A.dt / 0.045)); const dust = null; void dust;
        if (hidden) { const z = M.q, x = lerp(W[0] - 11, 0, z), y = lerp(W[1] - 7, yS, z), k = lerp(0.87, 0.95, z); if (z > 0.06) shield(ctx, N, A, M, s, x, y, 0, k, null, 'per_shield_teal', li, wh, sp1); }
      }
      if (N.move === 'harpe_cut' && act && since < 0.17) { const b = odd(s, A) ^ (t ? 1 : 0), hx = t ? O[0] : W[0]; void hx; cut(ctx, 0, -34, 46, 60, b ? 0.3 : 2.85, b ? 2.6 : 0.5, clamp(since / 0.17, 0, 1), 0.72); }
      if (N.move === 'low_hook' && act && since < 0.19) { const b = t; cut(ctx, 0, -14, 52, 67, b ? 0.1 : 3.05, b ? 3.05 : 0.1, clamp(since / 0.19, 0, 1), 0.5); }
      if (M.late) { const f = M.late; M.late = null; f(); }
    }
  };
  /** From behind the blade is in the hand on the screen's right, the cloak and the bag lie on his back under that arm. */
  const ROW2 = Object.assign({}, ROW, { figs: TURN, moves: MIRROR, rest: { hx: -25, hy: -55, ox: 25, oy: -62, wr: 0.55, wk: 0.92, wu: 1, step: 1.7, q: 0 },
    off(ctx, N, D, s, A, v, O, W) {
      const M = mem(A), t = !!(N.pose || {}).turned; if (!t) { if (N.move !== 'per_scene' || SC.bag) { const q = SC.on && SC.bag ? SC.bag : [-16, -29, 0.5]; theBag(ctx, N, A, M, q[0], q[1], SC.on ? SC.tails : 0, q[2]); if (SC.on && SC.string != null) strings(ctx, N, q[0], q[1], SC.string); } return; }
      const by = num(N.pose.by, 0) * 0; cloak(ctx, N, A, M, true); const g = SC.on ? SC.tails : M.glow = A.first ? 1 : lerp(num(M.glow, 1), 1, 0.2); theBag(ctx, N, A, M, -14 + v.tw * 4, -29 + by, s.scene === 'enrage' ? ease(clamp((num(s.sceneT, 0) - 1.55) / 0.3, 0, 1)) : g, 0.6); void W;
      ctx.beginPath(); circ(ctx, -11, -49, 2.5); circ(ctx, 11.4, -49, 2.5); ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = K.ftCol(N, GOLD); ctx.fill();
      if (SC.on && !SC.harpe) return; if (N.move === 'over_shoulder' && (N.part === 'c' || N.part === 'f' || N.part === 's') && v.q > 0.2) { M.late = () => over2(ctx, N, s, A, v, M, O); return; } blade(ctx, N, O[0], O[1], v.wr, v.wk);
    } });
  /** Over the Shoulder: the blade comes back over him, right at us, its point in the middle of the marked lane. */
  function over2(ctx, N, s, A, v, M, O) {
    const R = K.roadPt(ctx, s, num(s.roadX, 0) - 118, num(s.hitLane, s.roadY)), m = clamp((v.q - 0.2) / 0.6, 0, 1), tx = R ? R[0] : 0, ty = R ? R[1] : 30, x1 = lerp(O[0], tx, m), y1 = lerp(O[1] - 46, ty - 6, m), L = Math.hypot(x1 - O[0], y1 - O[1]) || 1, a = Math.atan2(y1 - O[1], x1 - O[0]), k = Math.max(1, L / 45), since = num(A.since, 9), left = O[0] < 6;
    if (since < 0.11 && !N.calm) { const u = clamp(since / 0.11, 0, 1), ga = ctx.globalAlpha; ctx.save(); ctx.globalAlpha = ga * (1 - u * u); ctx.beginPath(); const w = 13 * (1 - 0.7 * u) * (left ? -1 : 1); ctx.moveTo(O[0] + w, O[1] - 16); ctx.quadraticCurveTo(O[0] + w * 3.2, lerp(O[1], ty, 0.4), tx, ty); ctx.quadraticCurveTo(O[0] + w * 1.1, lerp(O[1], ty, 0.42), O[0] + w, O[1] - 16); ctx.closePath(); ctx.strokeStyle = rgba(TINK, 0.55); ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore(); }   // the way it came: down from above him
    ctx.save(); ctx.translate(O[0], O[1]); ctx.rotate(a + (left ? 0.36 : -0.36)); if (left) ctx.scale(1, -1); K.ftPut(ctx, N, 'per_harpe', 0, 0, 0, k, 1); ctx.restore(); K.ftArms(ctx, N, TOON.perseus_mirror, [[1, O[0], O[1], v.oz, -1]]);
    if (since < 0.3) K.mtDust(ctx, tx, ty + 2, 20, since / 0.3, 5, 4);
  }
  FT.perseus = ROW; FT.perseus_mirror = ROW2;

  // ================================================================== the run, turning round, the rage
  /* Two steps, then one long float with drawn-up knees. He turns on his heel (TURNS.k: how wide he is drawn) when he shows his other side. */
  const TURNS = { k: 1, at: -9 };
  const FLOAT = 3;   // of so many strides the last one is flown
  { const aim0 = RIG.afoot.aim; RIG.afoot.aim = function (s, A, Q) {
    if (s.fid !== 'perseus' && s.fid !== 'perseus_mirror') return aim0.call(this, s, A, Q);
    const M = mem(A), rage = s.fid === 'perseus_mirror'; if (SC.on) { A.M = 'per_scene:active'; } HF = 'per_hide' + Math.floor(fract(A.gait) * 8) % 8; aim0.call(this, s, A, Q); if (SC.on) { Object.assign(Q, SC.v); A.fig = SC.fig; Q.fast = true; Q.wu = num(SC.v.wu, 0); M.face = null; return; }
    const g = A.gait, d = fract(g - num(M.g0, g)); M.g0 = g; M.gs = (num(M.gs, 0) + (d > 0.5 ? 0 : d)) % FLOAT; A.fly = false;
    if (A.M === 'run' && s.scene !== 'enrage') { const u = M.gs - (FLOAT - 1); if (u > 0) { const h = bump(clamp(u / 0.94, 0, 1)); if (u < 0.94) { A.fig = 'per_float'; A.fly = true; Q.dy = -17 * h; Q.sq = 1 + 0.04 * (1 - 2 * u); Q.hy -= 5 * h; Q.oy -= 3 * h; } } }
    if (A.v && A.v.wr != null && N0(A.v.wr) && Q.wr != null) { while (A.v.wr - Q.wr > PI + 1.9) A.v.wr -= TAU; while (A.v.wr - Q.wr < -PI - 1.9) A.v.wr += TAU; }
    /* His guard is broken: he stays on his knee with his face to you until it is over, whatever strikes him; the shield arm is knocked aside and comes back, the blade lies on the road beside him. */
    const down = num(s.broken01, 0) > 0; if (down && (A.M === 'hit' || A.M === 'clash')) { const z = 1 - ease(clamp((A.T - 0.05) / 0.16, 0, 1)); A.fig = z > 0.15 ? 'per_struck' : 'knee'; Q.fast = true; Object.assign(Q, { hx: -13 - 9 * z, hy: -21 - 9 * z, hz: 0.3, ox: 12 + 21 * z, oy: -20 - 29 * z, oz: 0.3, dy: 5 - 2 * z, dx: -3 - 3 * z, sq: 0.9 + 0.08 * z, tw: 0.12 - 0.27 * z, wu: 0, q: 0, q2: 0 }); } if (down) Q.wr = A.fig === 'up' ? -1.6 : -1.86;
    if (down) M.down = 1; else M.down = 0;
    if (s.scene === 'enrage') rageScene(s, A, Q, M, rage);
    else if (rage) { const tn = A.fig == null || turnedFig(A.fig); Q.wu = tn ? 1 : 0; if (tn && (A.M === 'hit' || A.M === 'clash' || A.M === 'roar')) { const q = [Q.hx, Q.hy, Q.ox, Q.oy]; Q.hx = -q[2] - 2; Q.hy = q[3] - 4; Q.ox = -q[0]; Q.oy = q[1]; Q.wr = A.M === 'hit' ? 1.7 : 0.4; Q.tw = -Q.tw; } }
    // which side of him we see
    const turned = rage && !!(TURN[A.fig] ? turnedFig(A.fig) : true); if (M.face == null) M.face = turned; if (turned !== M.face) { M.face = turned; M.ft = down || A.first ? 9 : 0; } if (A.M === 'hit' || A.M === 'clash') M.ft = 9; M.ft = num(M.ft, 9) + A.dt; TURNS.k = M.ft < 0.16 ? Math.max(0.3, Math.abs(Math.cos(PI / 2 * (M.ft < 0.05 ? 0.7 + M.ft * 6 : 1 - (M.ft - 0.05) / 0.11)))) : 1; TURNS.at = num(s.now, 0); TURNS.w = Date.now();
  }; }
  const N0 = (x) => typeof x === 'number' && isFinite(x), turnedFig = (n) => { const q = TURN[n]; return typeof q === 'function' || !!(q && q[2] && q[2].turned); };
  /** Half health: his hand goes into the bag, his face turns away, his eyes shut; green light; he spins on his heel; his back to us he lifts the shield beside his head, and his eyes light up in it. */
  function rageScene(s, A, Q, M, rage) {
    const st = num(s.sceneT, 0), at = num(s.sceneCfg && s.sceneCfg.roarAt, 1.2); if (st < at - 0.5) return; Q.fast = true; const g = A.slow || 1;
    if (!rage) { const u = ease(seg(st, at - 0.42, at - 0.24)), w = seg(st, at - 0.24, at + 0.1); A.fig = 'per_dig'; Object.assign(Q, mixv({ hx: -26, hy: -50, wr: -0.4, ox: 21, oy: -30, tw: 0, dx: 0, dy: 1, sq: 0.97 }, { hx: -29, hy: -38, wr: -1.2, ox: 13 + 1.6 * Math.sin(A.t * 24) * w, oy: -22 - 3 * w, oz: 0.4, tw: -0.05, dx: -1, dy: 2, sq: 0.96 }, u)); M.dig = u; return; }
    const u = ease(seg(st, at + 0.3, at + 0.55)), r = 0.8 * Math.sin(A.t * 30) * seg(st, at + 0.5, at + 0.6); A.fig = u < 0.5 ? 'low' : 'call'; Object.assign(Q, mixv({ hx: -20, hy: -34, ox: 25, oy: -34, wr: 1.6, tw: 0.04, dx: 0, dy: 3, sq: 0.94 }, { hx: -25, hy: -60 + r, ox: 26, oy: -69, wr: 0.45, tw: -0.02, dx: 0, dy: 0, sq: 1.02 }, u)); Q.wu = 1; void g;
  }
  /* The bag comes up from behind him while he digs in it (first half's row has no bag otherwise). */
  { const over0 = ROW.over; const digBag = (ctx, N, s, A) => { const M = mem(A), k = num(M.dig, 0); if (s.scene !== 'enrage' || k < 0.05) { M.dig = 0; return; } const l = seg(num(s.sceneT, 0), num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) - 0.22, num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) + 0.1); theBag(ctx, N, A, M, 14, lerp(-8, -20, k), 0.9 * ease(l), 0.62 * lerp(0.7, 1, k)); };
    ROW.over = function (ctx, N, D, s, A, v, W, O) { over0.apply(this, arguments); if (!RAGE(D) && s.scene === 'enrage') digBag(ctx, N, s, A); }; ROW2.over = ROW.over; }
  /* He is drawn narrower while he turns on his heel. */
  for (const nm of ['drawRival', 'drawBoss']) { const old = G.ART[nm]; if (!old) continue; G.ART[nm] = function (ctx, id, x, y, s) {
    if (id !== 'perseus' || !s) return old.apply(this, arguments); if (nm === 'drawRival' && (s.scene === 'join' || (s.scene === 'betray' && num(s.sceneT, 0) < num(BT().awayAt, 3.4)))) { const ga = ctx.globalAlpha; ctx.save(); try { SC.sling = 0; SC.big = false; if (s.scene === 'join') sceneJoin(ctx, x, y, s); else sceneBetray(ctx, x, y, s); } catch (e) { K.report(e); } SC.on = false; ctx.restore(); ctx.globalAlpha = ga; return; }
    let k = Date.now() - num(TURNS.w, 0) < 400 ? TURNS.k : 1; if (s.scene === 'enrage') { const u = num(s.sceneT, 0) - num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) - 0.15; k = u > -0.1 && u < 0.12 ? Math.max(0.16, Math.abs(Math.cos(PI / 2 * (u < 0 ? (u + 0.1) / 0.1 : 1 - u / 0.12)))) : 1; } if (k > 0.985) return old.apply(this, arguments); ctx.save(); ctx.translate(x, 0); ctx.scale(k, 1); ctx.translate(-x, 0); try { return old.apply(this, arguments); } finally { ctx.restore(); }
  }; }

  // ================================================================== how he joins
  const STAND = { hx: -24, hy: -32, wr: 2.5, wk: 0.95, ox: 21, oy: -29, tw: 0, dx: 0, dy: 0, sq: 1 };
  /** The shield falls, he turns round, blinks in the sun and pulls the bag shut with his teeth. */
  function sceneJoin(ctx, x, y, s) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), up = clamp(num(s.rise, 0), 0, 1), row = st < 0.42 ? 'perseus_mirror' : 'perseus_mirror', ri = num(s.riseAt, 1), thr = st < ri ? 1 - seg(st, 0.3, 0.7) : 0; ctx.save(); ctx.translate(x, y); Object.assign(SC, { on: true, shield: 0, harpe: 1, bag: null, tails: 1, fall: 0.9 });
    if (up > 0) { const a = Math.sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
    const br = Math.sin(t * 6); let kx = 1;
    if (st < 0.36) { const u = seg(st, 0, 0.3); SC.fig = st < 0.14 ? 'reel' : 'rest'; SC.v = mixv({ hx: -26, hy: -58, ox: 25, oy: -52, wr: 1, tw: 0.12, sq: 1, dx: 0, dy: -3, wu: 1 }, { hx: -22, hy: -24, ox: 22, oy: -26, wr: 2.5, tw: 0.02, sq: 0.95, dx: 0, dy: 0, wu: 1 }, ease(u)); kx = Math.max(0.16, Math.cos(PI / 2 * seg(st, 0.28, 0.36))); }
    else if (st < 0.86) { const u = ease(seg(st, 0.42, 0.54)), sh = fract(st * 5.2) < 0.55; SC.fig = sh ? 'per_blink2' : 'per_blink'; SC.v = mixv({ hx: -22, hy: -26, wr: 2.5, ox: 21, oy: -28, sq: 0.96, tw: 0, dx: 0, dy: 0 }, { hx: -23, hy: -28 + br, wr: 2.5, ox: 8, oy: -72 + br, oz: 0.4, sq: 1, tw: 0.02, dx: 0, dy: 0 }, u); kx = Math.max(0.16, Math.sin(PI / 2 * seg(st, 0.36, 0.45))); SC.bag = [-15, -28, 0.5]; }   // too much sun
    else if (st < 1.42) { const u = ease(seg(st, 0.86, 0.98)), p = ease(seg(st, 1.1, 1.18)); SC.fig = p > 0.4 ? 'per_pull' : 'per_bite'; SC.tails = 1 - ease(seg(st, 1.08, 1.17)); const bx = lerp(-15, 3, u), by = lerp(-28, -34 + 3 * p, u); SC.bag = [bx, by, lerp(0.5, 0.62, u)]; SC.v = mixv({ hx: -23, hy: -28, wr: 2.5, ox: 8, oy: -72, sq: 1, tw: 0, dx: 0, dy: 0 }, { hx: -23, hy: -27, wr: 2.5, ox: 14, oy: -19 + 4 * p, oz: 0.6, sq: 1 - 0.03 * p, tw: -0.02 - 0.05 * p, dx: 0, dy: p }, u); SC.string = u > 0.9 ? p : null; }
    else { const u = ease(seg(st, 1.42, 1.6)); SC.fig = 'per_stand'; SC.tails = 0; SC.bag = [lerp(3, -16, u), lerp(-31, -27, u), lerp(0.62, 0.5, u)]; SC.v = mixv({ hx: -23, hy: -27, wr: 2.5, ox: 14, oy: -15, oz: 0.6, sq: 0.98, tw: -0.04, dx: 0, dy: 0 }, STAND, u); SC.shield = u; SC.string = null; }
    if (st < 0.86 || st > 1.42) SC.string = null; const k0 = num(s.scale, 1); ctx.scale(kx, 1); drawFoot(ctx, row, s, thr); ctx.scale(1 / kx, 1); void k0; dropped(ctx, s, st);
    ctx.restore();
  }
  // ================================================================== how he betrays you
  const BT = () => (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, KP = { rx: null, ry: 0 };
  /** His free hand, please. Then he pulls it away, lifts the sickle high over his head where you can see it, and brings it down across the picture. */
  function sceneBetray(ctx, x, y, s) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), B = BT(), hand = num(B.handAt, 0.5), take = num(B.takeAt, 1.5), turn = num(B.turnAt, 2), away = num(B.awayAt, 3.4), hit = num(s.hitAt, 2.9), mir = num(s.dirX, 1) > 0 ? -1 : 1, run = st < hand + 0.35 && num(s.alt, 0) <= 2;
    const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)), thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1); ctx.translate(x, y);
    if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
    Object.assign(SC, { on: !run, t, shield: 0, harpe: 1, bag: null, tails: 0, string: null, fall: 0.8, sling: ease(seg(st, hand + 0.35, hand + 0.6)), big: false });
    const far = KP.rx == null ? 50 : clamp(Math.abs(KP.rx) - 13, 24, 96), LOW = { hx: -25, hy: -31, wr: -2.1, wk: 0.95, ox: 21, oy: -30, tw: 0, dx: 0, dy: 0, sq: 1 }, GIVE = Object.assign({}, LOW, { ox: 32, oy: -39, tw: 0.04 }), BACK = { hx: -27, hy: -44, wr: -1.7, wk: 1, ox: 20, oy: -46, tw: -0.05, dx: -6, dy: 0, sq: 1 };
    const UP = { hx: -17, hy: -86, wr: 0.24, wk: 1.2, ox: 25, oy: -50, tw: -0.03, dx: -5, dy: -2, sq: 1.05 }, OVER = { hx: -23, hy: -83, wr: -0.5, wk: 1.4, ox: 28, oy: -56, tw: -0.13, dx: -9, dy: -1, sq: 1.03 }, HIT = { hx: 20, hy: -57, hz: 0.7, wr: 1.72, wk: 1.95, ox: 18, oy: -34, tw: 0.13, dx: 15, dy: 2, sq: 1 }, DONE = { hx: 8, hy: -28, hz: 0.6, wr: 3.5, wk: 1.35, ox: 18, oy: -30, tw: 0.13, dx: 8, dy: 3, sq: 0.97 }, LOOK = { hx: -18, hy: -30, wr: 3.9, wk: 1, ox: 20, oy: -30, tw: 0.03, dx: 6, dy: 0, sq: 1 };
    if (num(s.alt, 0) > 2) { SC.fig = 'air'; SC.v = { hx: -26, hy: -54, wr: -0.2, ox: 27, oy: -58, sq: 1.05 }; SC.shield = 1; SC.sling = 0; }
    else if (run) { SC.v = {}; }
    else if (st < turn) { const u = ease(seg(st, hand + 0.35, hand + 0.6)), k = seg(st, take - 0.1, take), sh = Math.sin((st - take) * 26) * seg(st, take, take + 0.05) * (1 - seg(st, turn - 0.12, turn)); SC.fig = 'per_stand'; SC.v = mixv(LOW, Object.assign({}, GIVE, { ox: lerp(32, Math.min(37, far - 4), k), oy: -39 + 3.4 * sh + Math.sin(t * 5) * (1 - k), hy: -31 + Math.sin(t * 5) }), u); }
    else if (st < turn + 0.26) { const u = ease(seg(st, turn, turn + 0.2)); SC.fig = 'per_grin'; SC.v = mixv(GIVE, BACK, u); }   // the hand is gone
    else if (st < hit - 0.1) {   // up it goes, on the outside, slowly over his head, and further back, trembling
      const u = ease(seg(st, turn + 0.26, turn + 0.54)), w = ease(seg(st, turn + 0.54, hit - 0.12)), q = seg(st, turn + 0.5, hit - 0.1), j = Math.sin(t * 46) * 0.9 * q; SC.fig = u < 0.35 ? 'per_grin' : 'per_raise'; SC.v = mixv(mixv(BACK, UP, u), OVER, w); SC.v.hx += j; SC.v.hy += 0.7 * j; SC.fall = 0.3;
    } else if (st < hit + 0.3) { const u = seg(st, hit - 0.1, hit + 0.02), w = ease(seg(st, hit + 0.03, hit + 0.2)); SC.fig = 'per_cut'; SC.v = mixv(mixv(OVER, HIT, u * u * (1.6 - 0.6 * u)), DONE, w); SC.big = true; SC.fall = 0; }
    else { const u = ease(seg(st, hit + 0.3, hit + 0.46)); SC.fig = 'per_grin'; SC.v = mixv(DONE, LOOK, u); SC.fall = 0.5; }
    ctx.save(); ctx.scale(mir, 1); drawFoot(ctx, 'perseus', s, thr, run); if (!run && st > hit - 0.3 && st < hit - 0.1 && BLT.t === t) { const u = (st - hit + 0.3) / 0.2; ctx.save(); ctx.setTransform(BLT.m); glint(ctx, BLT.x, BLT.y, 13 * bump(u), '#FFFFFF'); ctx.restore(); } ctx.restore();
  }
  const BLT = { m: null, x: 0, y: 0, t: -1 };   // where the point of the blade was drawn last in a scene

  /* What a hero wears on his head, as a thing of its own, seen from behind, and the same hero without it. FULL: the whole key is a hat; HAIR: it is his long hair; of all others the crown over the hair. */
  const FULL = { lion: 1, helmet: 1, war_crest: 1, plumed_helm: 1, dark_helm: 1, petasos: 1, winged_cap: 1 }, HAIR = { braid: 1, ponytail: 1, golden: 1 }, OLD = { alkaios: 1, deianira: 1, atalanta: 1, medea: 1, circe: 1, penthesilea: 1, ariadne: 1, pandora: 1, orpheus: 1, zeus: 1, poseidon: 1, hades: 1, athena: 1, ares: 1, apollo: 1, achilles: 1, hermes: 1, artemis: 1, perseus: 1, medusa: 1 };
  /** The picture of his headgear (its middle on 0, 0), or null for one who has none of the game's own. */
  K.ownHat = function (id) {
    if (!OLD[id] || !TOON[id]) return null; const n = 'own_hat_' + id; if (!PC[n]) PC[n] = [{ x0: -26, y0: -40, w: 52, h: 76 }, (c) => {
      const D = TOON[id], P = { ph: 0.1, slung: false, arms: [] }, draw = (d, l) => (D.drawKey ? D.drawKey : K.base.key)(c, d, id, l, false, P); c.save(); c.translate(0, 61);
      if (FULL[D.key]) { if (D.key === 'lion') { c.fillStyle = tc('#5E3416'); c.beginPath(); ell(c, 0, -55, 9, 4, 0); c.fill(); } draw(D, 'over'); if (D.key === 'lion') { toon(c, (cc) => ell(cc, 0, -52, 8.6, 3.6, 0), '#5E3416', { sh: 0, lw: 1.6 }); } }
      else if (HAIR[D.key]) draw(D, 'back');
      else { c.beginPath(); c.moveTo(-30, -110); c.lineTo(30, -110); c.lineTo(30, -58); c.lineTo(13, -62); c.quadraticCurveTo(0, -67.4, -13, -62); c.lineTo(-30, -58); c.closePath(); c.clip(); draw(Object.assign(Object.create(D), { hair: '#6A5038', beard: '#6A5038' }), 'over'); }
      c.restore();
    }]; return n;
  };
  K.ownHat.hair = (id) => !!(TOON[id] && HAIR[TOON[id].key]);   // his is not a hat but his own long hair: a blade cuts it off, but nobody spits it out
  function bareId(id) {
    if (!OLD[id] || !TOON[id]) return id; const n = id + '_bare'; if (!TOON[n]) { const D = TOON[id], key0 = D.drawKey || K.base.key; K.define(n, { drawKey(c, D2, i2, layer, front, P) { if (layer === 'back') { if (P.slung && D.key === 'lion') P.slungClub = true; if (!HAIR[D.key]) key0(c, D, id, layer, front, P); } else if (layer === 'over') { if (front) K.hairCapFront(c, D, true); else K.hairBack(c, D); } } }, id); } return n;
  }
  const BR = { id: null };
  { const old = G.ART.drawRunner; G.ART.drawRunner = function (ctx, id, x, y, s) { if (BR.id && BR.id === id && s && s.view === 'back') { BR.id = null; return old.call(this, ctx, bareId(id), x, y, s); } return old.apply(this, arguments); }; }
  K.KILL_X.kill_harpe = {
    lies: 1, before(v, o) { KP.rx = o.rx; KP.ry = num(o.ry, 0); return null; },
    victim(v, o, away) {   // the hood is off: he ducks and holds still for a moment, then it knocks him over
      BR.id = String(o.victimId || o.victim || ''); const f = (a, l) => ease(clamp((v - a) / l, 0, 1)), r = { sil: v < 0.04 ? 1 : 0, sx: 1, anim: 'kneel', animT: 0, dx: 0, dy: 0, rot: 0 }; if (v < 0.3) { const k = 1 - f(0.1, 0.2); r.sy = 1 - 0.13 * k; r.dx = away * 3 * f(0, 0.08) + Math.sin(v * 70) * 0.8 * k; return r; }
      const k = f(0.3, 0.3); r.dx = away * (3 + 8 * k); r.anim = k < 1 ? 'hurt' : 'killed'; r.animT = k < 1 ? 0.6 : 0; r.rot = 1.36 * k * away; r.dy = -5 * k; return r;
    },
    draw(ctx, layer, x, y, v, s) {
      const id = String(s.victimId || s.victim || 'alkaios'), away = num(s.away, 0) ? (s.away > 0 ? 1 : -1) : num(s.rx, 0) < 0 ? 1 : -1; if (layer === 'back') { if (!s.reduced) K.killDust(ctx, x + away * 40, y - 2, seg(v, 0.56, 1.0), 7, 44, 4); return; } BR.id = null; const rx = num(s.rx, -80), ry = num(s.ry, -20), rk = num(s.rk, 1), sc = num(s.scale, 1), hd = rx < 0 ? 1 : -1; ctx.translate(x, y); ctx.scale(sc, sc);
      if (s.reduced) { if (v > 0) K.haze(ctx, 0, -40, 70, '#FFFFFF', 0.7 * (1 - seg(v, 0.5, 1.1))); return; }
      // the way the blade came: one white crescent from over his shoulder to the hood
      if (v > -0.03 && v < 0.2) { ctx.save(); ctx.scale(hd, 1); ctx.globalAlpha *= 0.9; cut(ctx, -Math.abs(rx), ry - 56 * rk, Math.abs(rx) + 4, Math.abs(rx) + 34, -1.5, 0.12, clamp((v + 0.03) / 0.23, 0, 1), 0.86); ctx.restore(); }
      if (BIG.m && Math.abs(num(s.t, 0) - BIG.t) < 0.001) { ctx.save(); ctx.setTransform(BIG.m); const N = BIG.N; K.ftPut(ctx, N, 'per_harpe', BIG.x, BIG.y, BIG.a, BIG.k); K.ftArms(ctx, N, TOON.perseus, [[-1, BIG.x, BIG.y, BIG.z, 1]]); ctx.restore(); }
      const px = num(s.px, 2) * sc, N = { far: false, mode: 'n', b: 2, ps: px, flash: 0 }, hat = K.ownHat(id);
      if (v > -0.01 && v < 0.2) glint(ctx, 0, -60, 26 * (1 - v / 0.2), '#FFFFFF');
      if (hat && v >= 0) {   // up it goes, over and over, down in front of him, one hop, and it lies there
        const T1 = 0.72, T2 = 0.98, gy = clamp(num(s.roomB, 60) - 22, 4, 34), u = v / T1, x1 = -away * 20, x2 = -away * 27; let hx, hy, r; if (v < T1) { hx = lerp(0, x1, u); hy = lerp(-61, gy - 10, u) - 430 * u * (1 - u); r = -away * (TAU * 0.96 * u); } else if (v < T2) { const w = (v - T1) / (T2 - T1); hx = lerp(x1, x2, w); hy = gy - 10 - 15 * bump(w); r = -away * (TAU * 0.96 + 0.62 * w); } else { hx = x2; hy = gy - 10; r = -away * (TAU * 0.96 + 0.62); }
        const h01 = clamp((gy - 10 - hy) / 120, 0, 1); ctx.save(); ctx.globalAlpha *= 0.3 * (1 - 0.7 * h01); ctx.fillStyle = '#1A1020'; ctx.beginPath(); ell(ctx, hx, gy, 18 * (1 - 0.4 * h01), 5 * (1 - 0.4 * h01), 0); ctx.fill(); ctx.restore(); K.ftPut(ctx, N, hat, hx, hy, r, 1.12);
        K.mtDust(ctx, x1, gy, 15, seg(v, T1, T1 + 0.4), 4, 5);
      }
    }
  };

  /** The figure on foot in a scene of its own. */
  /* On a short screen he is a little smaller, or the mirror he lifts over his shoulder would run behind the plate with his name. */
  { const B = G.DATA && G.DATA.BOSSES && G.DATA.BOSSES.perseus; if (B) { const k0 = num(B.footScale, 1.7); Object.defineProperty(B, 'footScale', { configurable: true, enumerable: true, get: () => { const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null; return k0 * (f && f.W > 0 && f.H > f.W ? lerp(0.93, 1, clamp((f.H / f.W - 1.7) / 0.44, 0, 1)) : 1); } }); } }
  function drawFoot(ctx, row, s, thr, run) { const old = s._per || (s._per = { uid: 78 }); Object.assign(old, { rival: 'perseus', runner: 'perseus', duelPose: 'idle', view: 'front', t: num(s.t, 0), now: num(s.now, num(s.t, 0)), scene: s.scene, sceneT: num(s.sceneT, 0), reduced: s.reduced, px: s.px, speed: run ? num(s.speed, 300) : 0, telegraph: 0, thrall: thr, lean: 0, attack: null, art: null }); K.footShadow(ctx, num(s.scale, 1), 0.3); K.ftFigure(ctx, row, s, num(s.scale, 1), thr, num(s.flash, 0)); }
  /** The strings of the bag between its mouth and his teeth. */
  function strings(ctx, N, x, y, p) { const P = N.pose || {}, r = (P.bend || 0) + (P.headTilt || 0), mx = N.head[0] - Math.sin(r) * 8.4 + 0.6, my = N.head[1] + Math.cos(r) * 8.4, sag = 5 * (1 - p); for (const [col, w] of [[TINK, 3.8], [GOLD, 1.6]]) { ctx.beginPath(); for (const d of [-4, 4]) { ctx.moveTo(x + d, y + 1); ctx.quadraticCurveTo((x + d + mx) / 2 + d * 0.8 + sag, (y + my) / 2 + sag, mx + d * 0.3, my); } ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); } }
  /** The shield on its way down: it falls on its rim, rolls past his feet, wobbles, lies flat; at the end it is on his arm again. */
  function dropped(ctx, s, st) {
    if (st > 1.5) return; const k = num(s.scale, 1), N = { far: false, mode: 'n', b: 2, ps: num(s.px, 2) * k, flash: 0 }, f = clamp(st / 0.24, 0, 1), y = lerp(-68, -19, f * f) - 9 * bump(seg(st, 0.24, 0.42)), x = -36 + 74 * ease(seg(st, 0.12, 0.62)), lie = ease(seg(st, 0.5, 0.78)), wob = Math.sin(st * 38) * 0.12 * (1 - seg(st, 0.5, 1)); ctx.save(); ctx.scale(k, k); ctx.translate(x, lerp(y, -3, lie)); ctx.scale(1, lerp(1, 0.3, lie)); ctx.rotate(3.4 * ease(seg(st, 0.12, 0.62)) + wob); const a = 1 - seg(st, 1.38, 1.5); ctx.globalAlpha *= a; K.ftPut(ctx, N, st < 0.5 ? 'per_shield_teal' : 'per_shield', 0, 0, 0, 0.8); ctx.restore(); if (st > 0.22 && st < 0.6) { ctx.save(); ctx.scale(k, k); K.mtDust(ctx, x, 1, 18, (st - 0.22) / 0.38, 4, 2); ctx.restore(); }
  }

  // ================================================================== two small pictures
  /** A blow of yours that comes back: one thin white triangle from the shield to you, for its first half in flight, then it breaks on you. */
  X.FX.shield_splinter = (ctx, x, y, s, p) => {
    if (s.x2 == null) return; const life = num(s.life, 0.3), T0 = p * life, u = clamp(T0 / 0.14, 0, 1), ga = ctx.globalAlpha, ax = x, ay = y, bx = num(s.x2, 0), by = num(s.y2, 0), a = Math.atan2(by - ay, bx - ax), L = Math.hypot(bx - ax, by - ay) || 1, near = 1.5; ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
    if (u < 1) { const h = L * u, l = Math.min(h, 0.42 * L), w = lerp(5, 10, u) * near / 1.5; ctx.beginPath(); ctx.moveTo(h, 0); ctx.lineTo(h - l * 0.3, w); ctx.lineTo(h - l, 0); ctx.lineTo(h - l * 0.3, -w); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.beginPath(); ctx.moveTo(h, 0); ctx.lineTo(h - l * 0.3, w); ctx.lineTo(h - l, 0); ctx.closePath(); ctx.fillStyle = '#BFE6F5'; ctx.fill(); if (u < 0.4) glint(ctx, 0, 0, 13 * (1 - u / 0.4), '#FFFFFF'); }
    else { const v = clamp((T0 - 0.14) / Math.max(0.05, life - 0.14), 0, 1), R = num(s.r, 30); ctx.rotate(-a); const cx = bx - ax, cy = by - ay; ctx.translate(cx, cy); ctx.rotate(0); ctx.globalAlpha = ga * (1 - v * v); if (v < 0.4) glint(ctx, 0, 0, R * 0.75 * (1 - v / 0.4), '#FFFFFF'); for (let i = 0; i < 7; i++) { const q = i / 7 * TAU + hash(i * 3.3), r = R * (0.25 + (0.9 + 0.5 * hash(i)) * ease(v)), z = (6 + 5 * hash(i * 7)) * (1 - 0.6 * v); ctx.save(); ctx.translate(Math.cos(q) * r, Math.sin(q) * r + 16 * v * v); ctx.rotate(q + v * 5 * (i % 2 ? 1 : -1)); ctx.beginPath(); ctx.moveTo(z, 0); ctx.lineTo(-z * 0.5, z * 0.42); ctx.lineTo(-z * 0.3, -z * 0.4); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = i % 2 ? '#FFFFFF' : '#BFE6F5'; ctx.fill(); ctx.restore(); } }
    ctx.restore(); ctx.globalAlpha = ga;
  };
  /** What you throw at a closed guard rings off: a white ring that opens, three short dashes that fly back. */
  X.FX.guard_ring = (ctx, x, y, s, p) => {
    const R = num(s.r, 24), u = clamp(p, 0, 1), ga = ctx.globalAlpha; ctx.save(); ctx.translate(x, y); ctx.globalAlpha = ga * (1 - u * u); ctx.lineCap = 'round'; const r = R * lerp(0.35, 1, ease(u)); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = TINK; ctx.lineWidth = lerp(7, 3.6, u); ctx.stroke(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = lerp(4, 1.4, u); ctx.stroke();
    ctx.beginPath(); for (const a of [0.5, 1.4, 2.5]) { const r0 = R * (0.9 + 0.6 * u), r1 = r0 + 9 * (1 - u); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } ctx.strokeStyle = TINK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.restore(); ctx.globalAlpha = ga;
  };
  /* SPEED: while he only runs the whole figure leans by a degree or less, and that alone makes every picture of him a turned one. The first degree and a half of any turn is left out while he is drawn;
   * what is more than that turns as before, without a jump. */
  if (G.ART.drawBoss) { const old = G.ART.drawBoss, turnBy = function (a) { if (a > 0.026) CanvasRenderingContext2D.prototype.rotate.call(this, a - 0.026); else if (a < -0.026) CanvasRenderingContext2D.prototype.rotate.call(this, a + 0.026); };
    G.ART.drawBoss = function (ctx, id) { if (id !== 'perseus' || !ctx || typeof CanvasRenderingContext2D === 'undefined' || !(ctx instanceof CanvasRenderingContext2D) || Object.prototype.hasOwnProperty.call(ctx, 'rotate')) return old.apply(this, arguments); ctx.rotate = turnBy; try { return old.apply(this, arguments); } finally { delete ctx.rotate; } }; }
  void tLimb; void sway;
})(window.G);

/* ======================================================================== art_scylla ======================================================================== */
/* ======================================================================== art_scylla ======================================================================== */
/* RIVALS, Ocean: SCYLLA. A woman in kelp and shell with three long necks out of her belt, half dog, half eel; six of them from half health on.
 * Live, each with its own clock: every neck is a chain of seven joints, and each joint comes a beat after the one before it. Cached pictures: her body, the heads (four openings of the
 * mouth from the side, four from the front, asleep), the fins behind the ears. In a fight the necks are never in the cached body; on portraits and as a hero from behind they are. */
(function (G) {
  'use strict';
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X || !(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;
  const { FT, RIG, toon, tLine, tLimb, ell, circ, TINK, mix, dk, lerp, clamp, num, ease, fract, hash, tc, celOf, seg } = K, TAU = Math.PI * 2, PI = Math.PI;
  const NECK = '#3C5A78', NEW = '#4C7799', PALE = '#C6D6D4', FIN = '#6BB5A8', KELP = '#5E8A3E', KELP2 = '#7BA84A', FOAM = '#DFF5EC', STARF = '#E8674E';

  /* Every rival is drawn through a violet veil (tc: 36% #3B2E57). On so much dark blue and sea green it swallowed what she is; LIT is the colour that comes out of it with only a third of the veil left. */
  const LIT = {}, lit = (h) => LIT[h] || (LIT[h] = (() => { const v = [59, 46, 87], a = parseInt(h.slice(1), 16); return '#' + [a >> 16, a >> 8 & 255, a & 255].map((q, i) => Math.round(clamp(q + 0.66 * ((q - 0.36 * v[i]) / 0.64 - q), 0, 255)).toString(16).padStart(2, '0')).join(''); })());
  const hue = (h) => (K.TV.thrall ? lit(h) : h);   // inside a cached picture
  const dressed = (D) => (K.TV.thrall ? D.litRow || (D.litRow = Object.assign(Object.create(D), { cloth: lit(D.cloth), cloth2: lit(D.cloth2), boot: lit(D.boot), hair: lit(D.hair), belt: lit(D.belt) })) : D);

  // ------------------------------------------------------------------ tools (as in rivals_concept/concept_o1.js)
  /** A smooth path through points [x, y] or [x, y, 1] (1 = a sharp corner). open: not closed. */
  function sp(cc, p, open) {
    const n = p.length, T = (i) => (open ? p[clamp(i, 0, n - 1)] : p[(i + n) % n]); cc.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const a = T(i - 1), b = T(i), d = T(i + 1), e = T(i + 2), sx = d[0] - b[0], sy = d[1] - b[1], sl = Math.hypot(sx, sy) || 1;
      const tan = (q, u, v) => { if (q[2]) return [sx * 0.3, sy * 0.3]; const x = v[0] - u[0], y = v[1] - u[1], l = Math.hypot(x, y) || 1, m = Math.min(l / 5.4, sl * 0.42); return [x / l * m, y / l * m]; };
      const t1 = tan(b, a, d), t2 = tan(d, b, e); cc.bezierCurveTo(b[0] + t1[0], b[1] + t1[1], d[0] - t2[0], d[1] - t2[1], d[0], d[1]);
    }
    if (!open) cc.closePath();
  }
  const shape = (c, p, col, o) => toon(c, (cc) => sp(cc, p), col, o);
  const inside = (c, p, fn, lw) => { c.save(); c.beginPath(); sp(c, p); c.clip(); fn(); c.restore(); tLine(c, (cc) => sp(cc, p), TINK, lw || 2.6, true); };
  const lines = (c, list, col, w) => tLine(c, (cc) => { for (const p of list) sp(cc, p, true); }, col, w, true);
  const local = (c, x, y, a, sx, sy, fn) => { c.save(); c.translate(x, y); if (a) c.rotate(a); c.scale(sx, sy == null ? sx : sy); fn(c); c.restore(); };
  const star5 = (cc, x, y, r1, r2) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? r2 : r1, a = -PI / 2 + i * PI / 5; cc[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } cc.closePath(); };
  const kelp = (c, x, y, l, w, col, sc) => shape(c, [[x - 1.8 * (sc || 1), y, 1], [x - 2.8 * (sc || 1) + w * 0.3, y + l * 0.4], [x - 1.4 + w * 0.7, y + l * 0.75], [x + w, y + l, 1], [x + 1.8 + w * 0.8, y + l * 0.66], [x + 2.4 * (sc || 1) + w * 0.3, y + l * 0.3], [x + 1.8 * (sc || 1), y, 1]], col, { sh: 0.9, lw: 1.5 });
  const legs = (by, a, b) => { const f = (q) => [q[0], q[1], q[2], q[3] - by * 0.6, q[4], q[5] - by, q[6] || 0, !!q[7]]; return { '-1': f(a), '1': f(b) }; };
  const bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * PI));
  function inkFill(c, col, w) { c.lineJoin = 'round'; c.strokeStyle = TINK; c.lineWidth = w; c.stroke(); c.fillStyle = col; c.fill(); }

  // ------------------------------------------------------------------ the heads
  const EARC = '#2F7F76';
  /** The fin behind the ear, side view, its root on (0, 0). */
  const ES = [[3, -1, 1], [-4, -9], [-15, -12, 1], [-13.5, -6], [-16, -1.5, 1], [-10.5, 1], [-9, 5.5, 1], [-1, 5]], EF = [[-1, -3, 1], [6, -8], [14, -8, 1], [11.6, -2], [13, 4, 1], [7.6, 5], [4, 9, 1]];
  function earSide(c) { shape(c, ES, hue(FIN), { sh: 1.6, lw: 2 }); lines(c, [[[0, -1], [-6, -6], [-11, -8.4]], [[-1, 1], [-7, -2], [-11.4, -2.6]]], EARC, 1.3); }
  function earFront(c) { shape(c, EF, hue(FIN), { sh: 1.4, lw: 2 }); lines(c, [[[2, -1], [6, -4], [10, -5]], [[3, 2], [7, 0.6], [9.6, 1]]], EARC, 1.3); }
  const TEETH = (cc, L, y0, y1, w) => { for (const q of L) { cc.moveTo(q - w, y0); cc.lineTo(q + 0.2, y1); cc.lineTo(q + w, y0); cc.closePath(); } };
  /** One head from the side: the throat on (0, 0), the snout along +x. op 0..1 the mouth, shut: the eye. */
  function headSide(c, col, op, shut) {
    const ja = op * 0.85, PALE = hue('#C6D6D4'); col = hue(col);
    c.save(); c.translate(-1, 2.4); c.rotate(ja); shape(c, [[-5, -1], [2, -2.2, 1], [18, -1.8, 1], [20, 1], [16, 4.8], [6, 7], [-4, 5.4]], PALE, { sh: 2, lw: 2.2 }); if (op > 0.12) toon(c, (cc) => TEETH(cc, [6.5, 11, 15.6], -1.4, -5.6, 1.7), '#FFF6E6', { sh: 0, lw: 1.1, raw: true }); c.restore();
    if (op > 0.12) {
      const r = 17.5, e = [-1 + Math.cos(ja) * r + Math.sin(ja) * 1.8, 2.4 + Math.sin(ja) * r - Math.cos(ja) * 1.8]; toon(c, (cc) => { cc.moveTo(-3, 1); cc.lineTo(18, 1); cc.quadraticCurveTo(10, 5, e[0] - 1, e[1] + 0.5); cc.lineTo(1.6, 4.2); cc.closePath(); }, '#6A1626', { sh: 0, lw: 0, raw: true });
      c.save(); c.translate(-1, 2.4); c.rotate(ja * 0.8); shape(c, [[1, -2], [8, -4.6], [15, -5.4 + op], [14, -2.6], [6, -1.2]], '#D9596A', { sh: 0, lw: 1.1 }); c.restore();
      c.save(); c.translate(-1, 2.4); c.rotate(ja); toon(c, (cc) => TEETH(cc, [6.5, 11, 15.6], -1.2, -5.6, 1.7), '#FFF6E6', { sh: 0, lw: 1.1, raw: true }); tLine(c, (cc) => { cc.moveTo(3, -1.7); cc.lineTo(18, -1.5); }, TINK, 1.6, true); c.restore();
    }
    const H = [[-9, 2], [-9, -6], [-3, -11], [4, -11.4], [8, -8], [14, -7.6], [20, -7.4], [22.6, -3.6], [21, 1.4, 1], [16, 3.2], [11, 1.6, 1], [6, 5], [0, 5.2], [-5, 6]];
    toon(c, (cc) => { for (const [q, l] of [[19.2, 4.8], [14.6, 5.6], [8.6, 4.8]]) { cc.moveTo(q - 1.9, 0.6); cc.lineTo(q + 0.1, l + 1.8); cc.lineTo(q + 1.9, 0.6); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 1.1, raw: true });
    shape(c, H, col, { sh: 2.2, lw: 2.3, hl: [-1, -8.4, 2.8, 1.2, -0.1] }); inside(c, H, () => { c.fillStyle = tc(mix(col, PALE, 0.55)); c.beginPath(); ell(c, 17, 2.6, 9, 3.6, -0.1); c.fill(); }, 2.3); lines(c, [[[21, 1.2], [16, 3.2], [11, 1.6], [6, 5]]], TINK, 1.4);
    toon(c, (cc) => ell(cc, 20.8, -6.2, 3.1, 2.4, 0.3), '#241A2C', { sh: 0, lw: 1 }); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); ell(c, 20, -7.2, 1, 0.5, 0); c.fill(); c.fillStyle = dk(col, 0.4); c.beginPath(); circ(c, 14.6, 0, 0.7); circ(c, 17, 0.6, 0.7); circ(c, 13, 1.6, 0.6); c.fill();
    if (shut) tLine(c, (cc) => { cc.moveTo(0.4, -5); cc.quadraticCurveTo(3.6, -2.2, 7.4, -4.4); cc.moveTo(-0.6, -9); cc.quadraticCurveTo(3.4, -10, 7, -7.6); }, TINK, 1.8, true);
    else { toon(c, (cc) => { cc.moveTo(1, -7.4); cc.quadraticCurveTo(5, -7.6, 7.6, -3.6); cc.quadraticCurveTo(3, -1.6, 0.6, -4.2); cc.closePath(); }, '#F4E98A', { sh: 0, lw: 1.3, raw: true }); c.fillStyle = TINK; c.beginPath(); ell(c, 4.4, -4.6, 0.9, 1.7, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(-1.6, -9); cc.quadraticCurveTo(4, -8.8, 9, -4.2); }, TINK, 2.2, true); }
    lines(c, [[[-5.6, -4], [-4.6, -1], [-5.6, 2]], [[-7.8, -3.4], [-7, -0.8], [-7.8, 2]]], dk(col, 0.45), 1.2);
  }
  /** The same head looking straight at us. */
  function headFront(c, col, op, shut) {
    const d = op * 10, PALE = hue('#C6D6D4'); col = hue(col); shape(c, [[-9, 5], [-9.4, 9 + d], [-5, 13.4 + d], [0, 14.4 + d], [5, 13.4 + d], [9.4, 9 + d], [9, 5]], PALE, { sh: 1.6, lw: 2.2 });
    if (op > 0.1) { const M = [[-7.4, 5], [-7, 8 + d * 0.86], [0, 11 + d], [7, 8 + d * 0.86], [7.4, 5]]; shape(c, M, '#6A1626', { sh: 0, lw: 1.4, raw: true }); inside(c, M, () => { c.fillStyle = '#D9596A'; c.beginPath(); ell(c, 0, 11.4 + d, 4.4, 4.6, 0); c.fill(); }, 1.4); toon(c, (cc) => { for (const q of [-5, -1.8, 1.8, 5]) { cc.moveTo(q - 1.4, 10 + d - Math.abs(q) * 0.36); cc.lineTo(q, 6 + d * 0.92 - Math.abs(q) * 0.3); cc.lineTo(q + 1.4, 10 + d - Math.abs(q) * 0.36); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 1.1, raw: true }); }
    const H = [[0, -13.4], [8, -12], [12, -5], [11, 1], [12.4, 6], [9, 10.4], [4, 9.4], [0, 7.4, 1], [-4, 9.4], [-9, 10.4], [-12.4, 6], [-11, 1], [-12, -5], [-8, -12]];
    toon(c, (cc) => { for (const q of [-7.6, 7.6]) { cc.moveTo(q - 2, 8.6); cc.lineTo(q, 15.4); cc.lineTo(q + 2, 8.6); cc.closePath(); } for (const q of [-3.2, 3.2]) { cc.moveTo(q - 1.4, 8); cc.lineTo(q, 11.6); cc.lineTo(q + 1.4, 8); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 1.1, raw: true });
    shape(c, H, col, { sh: 2.4, lw: 2.4, hl: [-4.6, -9.6, 3, 1.4, -0.3] }); inside(c, H, () => { c.fillStyle = tc(mix(col, PALE, 0.55)); c.beginPath(); ell(c, -5.4, 6.8, 6.4, 4.4, 0.2); ell(c, 5.4, 6.8, 6.4, 4.4, -0.2); c.fill(); }, 2.4);
    lines(c, [[[0, 1], [0, 7.4]]], TINK, 1.4); c.fillStyle = dk(col, 0.4); c.beginPath(); for (const sd of [-1, 1]) { circ(c, sd * 5, 5.4, 0.7); circ(c, sd * 7.8, 5.8, 0.7); circ(c, sd * 6.2, 7.6, 0.7); } c.fill();
    toon(c, (cc) => { cc.moveTo(-4.4, -1); cc.quadraticCurveTo(0, -3.6, 4.4, -1); cc.quadraticCurveTo(3, 3.4, 0, 3.6); cc.quadraticCurveTo(-3, 3.4, -4.4, -1); cc.closePath(); }, '#241A2C', { sh: 0, lw: 1 }); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); ell(c, -1.2, -1, 1.3, 0.6, 0); c.fill();
    for (const sd of [-1, 1]) {
      if (shut) { tLine(c, (cc) => { cc.moveTo(sd * 2.4, -5.4); cc.quadraticCurveTo(sd * 5.8, -2.8, sd * 9, -5.6); cc.moveTo(sd * 2.6, -8.6); cc.quadraticCurveTo(sd * 6, -9.8, sd * 9.6, -8.4); }, TINK, 1.8, true); continue; }
      toon(c, (cc) => { cc.moveTo(sd * 2.2, -3.6); cc.quadraticCurveTo(sd * 5, -8.4, sd * 9.4, -7.4); cc.quadraticCurveTo(sd * 8.4, -2.8, sd * 2.2, -3.6); cc.closePath(); }, '#F4E98A', { sh: 0, lw: 1.3, raw: true });
      c.fillStyle = TINK; c.beginPath(); ell(c, sd * 5.8, -5.2, 0.9, 1.7, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(sd * 1, -4.8); cc.quadraticCurveTo(sd * 5, -9, sd * 10.6, -9.4); }, TINK, 2.3, true);
    }
  }
  /** Half turned, between the side and the front: a head never flips from one to the other. The snout to +x, towards us. */
  function headThree(c, col, op) {
    const d = op * 9, PALE = hue('#C6D6D4'); col = hue(col); shape(c, [[-6, 4], [-5, 8 + d * 0.8], [0, 12 + d], [7, 13.8 + d], [14, 12.8 + d], [18.4, 9 + d], [18, 4]], PALE, { sh: 1.6, lw: 2.2 });
    if (op > 0.1) { const M = [[-3, 5], [-1, 8 + d * 0.8], [6, 11 + d], [13, 10.8 + d], [16.4, 7.4 + d * 0.8], [16, 5]]; shape(c, M, '#6A1626', { sh: 0, lw: 1.4, raw: true }); inside(c, M, () => { c.fillStyle = '#D9596A'; c.beginPath(); ell(c, 8.6, 11.6 + d, 4.4, 4.4, 0); c.fill(); }, 1.4); toon(c, (cc) => { for (const q of [2, 6, 10.4, 14]) { cc.moveTo(q - 1.4, 10 + d); cc.lineTo(q, 6 + d * 0.9); cc.lineTo(q + 1.4, 10 + d); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 1.1, raw: true }); }
    toon(c, (cc) => { for (const [q, w, l] of [[2.4, 2, 15], [16.8, 1.8, 14.6], [7.2, 1.4, 11.4], [12.4, 1.4, 11.6]]) { cc.moveTo(q - w, 7.6); cc.lineTo(q, l); cc.lineTo(q + w, 7.6); cc.closePath(); } }, '#FFF6E6', { sh: 0, lw: 1.1, raw: true });
    const H = [[-3, -13], [5, -12.6], [10.6, -9], [13.4, -4.6], [18, -3.4], [21, 0.6], [20.6, 6], [16.6, 9.8], [12, 9], [9.4, 7.4, 1], [5, 9.6], [-1, 9.8], [-6.6, 6], [-9.8, 0], [-10.8, -6], [-8, -11]];
    shape(c, H, col, { sh: 2.4, lw: 2.4, hl: [-4.6, -9.4, 3, 1.4, -0.3] }); inside(c, H, () => { c.fillStyle = tc(mix(col, PALE, 0.55)); c.beginPath(); ell(c, 4, 6.8, 6.4, 4.2, 0.1); ell(c, 15, 6.4, 5.6, 4.2, -0.2); c.fill(); }, 2.4);
    lines(c, [[[10.4, 1.6], [9.6, 7.4]]], TINK, 1.4); c.fillStyle = dk(col, 0.4); c.beginPath(); for (const [x, y] of [[4, 5.2], [1.4, 5.8], [3.2, 7.6], [15.6, 5], [17.6, 5.6]]) circ(c, x, y, 0.7); c.fill();
    toon(c, (cc) => { cc.moveTo(6.4, -1.6); cc.quadraticCurveTo(11, -4, 15.8, -1.4); cc.quadraticCurveTo(14.8, 3, 11.2, 3.2); cc.quadraticCurveTo(7.8, 3, 6.4, -1.6); cc.closePath(); }, '#241A2C', { sh: 0, lw: 1 }); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); ell(c, 9.8, -1.5, 1.3, 0.6, 0); c.fill();
    for (const E of [[0.6, -4, -2.6, -8.8, -7.2, -7.6, -6.2, -3, -2.8, -5.5, 0.9, 2, -5.2, -2.4, -9.6, -8.4, -9.8], [8, -4.6, 9.6, -8, 12, -7.2, 12.2, -3.6, 10.2, -5.6, 0.7, 7, -5.6, 9.6, -9.2, 12.8, -9]]) {
      toon(c, (cc) => { cc.moveTo(E[0], E[1]); cc.quadraticCurveTo(E[2], E[3], E[4], E[5]); cc.quadraticCurveTo(E[6], E[7], E[0], E[1]); cc.closePath(); }, '#F4E98A', { sh: 0, lw: 1.3, raw: true }); c.fillStyle = TINK; c.beginPath(); ell(c, E[8], E[9], E[10], 1.6, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(E[11], E[12]); cc.quadraticCurveTo(E[13], E[14], E[15], E[16]); }, TINK, 2.2, true);
    }
  }
  /** From behind: the skull, two rows of scales, the fins are put on by the caller. */
  function headBack(c, col) {
    col = hue(col); const H = [[0, -13.4], [8, -12], [12, -4], [10.6, 4], [6, 9.4], [0, 10.6], [-6, 9.4], [-10.6, 4], [-12, -4], [-8, -12]]; shape(c, H, col, { sh: 2.6, lw: 2.4, hl: [-4.6, -9, 3, 1.4, -0.3] });
    lines(c, [[[-6, -4], [0, -1.6], [6, -4]], [[-5.4, 1], [0, 3.4], [5.4, 1]]], dk(col, 0.42), 1.4); shape(c, [[-2.6, -11.6, 1], [0, -17.6, 1], [2.6, -11.6, 1], [0, 4]], FIN, { sh: 0.8, lw: 1.5 });
  }
  /** A picture without what lives round it. */
  const PC = K.FT_PIECE, OPS = [0, 0.4, 0.75, 1], FOPS = [0, 0.4, 0.8], SBOX = { x0: -13, y0: -15.4, w: 39, h: 41 }, FBOX = { x0: -15.4, y0: -17, w: 30.8, h: 42 }, QBOX = { x0: -14, y0: -16.4, w: 38, h: 42 };
  for (const [z, col] of [['', NECK], ['n', NEW]]) {
    OPS.forEach((op, i) => { PC['scy_s' + i + z] = [SBOX, (c) => headSide(c, col, op)]; }); FOPS.forEach((op, i) => { PC['scy_f' + i + z] = [FBOX, (c) => headFront(c, col, op)]; });
    PC['scy_sd' + z] = [SBOX, (c) => headSide(c, col, 0, 1)]; PC['scy_fd' + z] = [FBOX, (c) => headFront(c, col, 0, 1)]; PC['scy_fy' + z] = [FBOX, (c) => headFront(c, col, 0.95, 1)]; PC['scy_q0' + z] = [QBOX, (c) => headThree(c, col, 0.05)]; PC['scy_q1' + z] = [QBOX, (c) => headThree(c, col, 0.7)]; PC['scy_b' + z] = [{ x0: -14.4, y0: -20, w: 28.8, h: 33 }, (c) => headBack(c, col)];
  }
  PC.scy_es = [{ x0: -18.4, y0: -14.4, w: 23.4, h: 22 }, earSide]; PC.scy_ef = [{ x0: -3.4, y0: -10.6, w: 19.8, h: 22 }, earFront];
  /** Her open hand, fingers spread, along +x. */
  function hand(c, D, n, sp0) {
    const H = (cc) => { for (let i = 0; i < n; i++) { const b = (i - (n - 1) / 2) * sp0; cc.moveTo(0, 0); ell(cc, Math.cos(b) * 5, Math.sin(b) * 5, 3.9 - Math.abs(i - (n - 1) / 2) * 0.4, 1.9, b); } ell(cc, Math.cos(-1.45) * 4, Math.sin(-1.45) * 4, 3, 1.8, -1.2); cc.moveTo(4.1, 0); circ(cc, 0, 0, 4.1); };
    c.beginPath(); H(c); c.strokeStyle = TINK; c.lineWidth = 4.6; c.lineJoin = 'round'; c.stroke(); c.fillStyle = tc(D.skin); c.fill(); tLine(c, (cc) => { for (let i = 1; i < n; i++) { const b = (i - n / 2) * sp0; cc.moveTo(Math.cos(b) * 4.6, Math.sin(b) * 4.6); cc.lineTo(Math.cos(b) * 7.4, Math.sin(b) * 7.4); } }, dk(D.skin, 0.45), 1);
  }
  PC.scy_sea = [{ x0: -52, y0: -13.4, w: 105, h: 24 }, (c) => { c.beginPath(); ell(c, 0, 0, 46, 8.6, 0); c.fillStyle = 'rgba(92,190,196,0.5)'; c.fill(); for (const [x, y, k, h] of [[24, 0, 1.04, 0.95], [-20, 1.6, 1.12, 1.06]]) { c.save(); c.translate(x, y); c.scale(k, h); PC.scy_surf[1](c); c.restore(); } }];
  PC.scy_surf = [{ x0: -26, y0: -12, w: 52, h: 20 }, (c) => { const L = []; for (let i = 0; i < 7; i++) { const u = i / 6; L.push([lerp(-19, 19, u), 0.8 * Math.sin(u * PI), (3.6 + 4 * Math.sin(u * PI)) * (i % 2 ? 1 : 0.86)]); } c.beginPath(); for (const q of L) { c.moveTo(q[0] + q[2], q[1]); circ(c, q[0], q[1], q[2]); } inkFill(c, '#EAFBF7', 4);
    c.beginPath(); for (const q of L) { c.moveTo(q[0] + q[2] * 0.8, q[1] + 1.6); c.arc(q[0], q[1] + 0.8, q[2] * 0.86, 0.3, PI - 0.6); } c.fillStyle = '#A9D6D0'; c.fill(); }];   // a length of surf: white on top, water in its shade
  PC.scy_hand = [{ x0: -7, y0: -10, w: 19, h: 19 }, (c) => hand(c, K.TOON.scylla, 4, 0.5)];
  /** The belt of kelp once more, over the roots of the necks that come out in front. */
  PC.scy_belt = [{ x0: -16, y0: -39, w: 32, h: 28 }, (c) => beltOf(c, 0, 0)];

  // ------------------------------------------------------------------ her body
  const faceOf = (P) => { if (P.F) return P.F; const m = P.mouth, sh = P.eyes === 'shut'; return { dx: -0.8, lid: sh ? 1 : 0.62, shut: sh, brow: 1, lash: 1, mouth: m === 'open' || m === 'cry' || m === 'roar' ? 'shout' : m === 'grit' ? 'snarl' : m === 'smirk' || m === 'smile' ? 'smirk' : m === 'o' ? 'o' : 'tight' }; };
  function face(c, D, P) {
    const F = faceOf(P), dx = num(F.dx, 0), ey = -60.4 + num(F.dy, 0), lid = num(F.lid, 0.6);
    for (const sd of [-1, 1]) {
      const near = sd * dx > 0 ? 1 - Math.abs(dx) * 0.07 : 1, x = sd * 4.4 * (1 - Math.abs(dx) * 0.02) + dx, rx = 3.3 * near, b = num(F.brow, 0.8), up = num(sd < 0 ? F.upL : F.upR, 0);
      const brow = () => tLine(c, (cc) => { cc.moveTo(x - sd * 2.6, ey - 5.2 + b - up * 0.4); cc.quadraticCurveTo(x + sd * 1, ey - 6.4 - up, x + sd * 4, ey - 5.6 - b * 0.4 - up); }, D.hair, 1.9, true);
      if (F.shut) { tLine(c, (cc) => { cc.moveTo(x - 3.2, ey); cc.quadraticCurveTo(x, ey + 2.4, x + 3.2, ey); cc.moveTo(x + sd * 3, ey + 0.4); cc.lineTo(x + sd * 4.8, ey - 0.8); }, TINK, 1.8, true); brow(); continue; }
      toon(c, (cc) => ell(cc, x, ey, rx, 4, 0), '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
      c.save(); c.beginPath(); ell(c, x, ey, rx, 4, 0); c.clip(); const px = x + num(F.lx, 0), py = ey + 0.6 + num(F.ly, 0.2); c.fillStyle = D.eye; c.beginPath(); ell(c, px, py, 2.05, 2.4, 0); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, px, py + 0.1, 1.15); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, px - 0.8, py - 1, 0.7); c.fill(); c.restore();
      const soft = F.soft ? -1 : 1, yi = ey - 4.6 + (F.soft ? 1.4 : 5 * lid), yo = ey - 4.6 + (F.soft ? 2.6 : 1.6 * lid);
      c.save(); c.beginPath(); ell(c, x, ey, rx + 0.6, 4.6, 0); c.clip(); c.beginPath(); c.moveTo(x - sd * 5, ey - 6); c.lineTo(x + sd * 5, ey - 6); c.lineTo(x + sd * 5, yo - 0.4); c.lineTo(x - sd * 5, yi + 0.4); c.closePath(); c.fillStyle = tc(D.skin); c.fill(); c.restore();
      tLine(c, (cc) => { cc.moveTo(x - sd * 3.3, yi); cc.lineTo(x + sd * (F.lash ? 4.8 : 3.9), yo - (F.lash ? 0.9 * soft : 0)); }, TINK, 1.8, true); brow();
    }
    tLine(c, (cc) => { cc.moveTo(dx * 1.3 + 0.2, -58.4); cc.quadraticCurveTo(dx * 1.3 + 1.7, -56.8, dx * 1.3 + 0.1, -56.2); }, TINK, 1.15, true);
    local(c, dx * 1.15, -53.4, 0, 1, 1, () => {
      const m = F.mouth;
      if (m === 'smirk') { const f = F.mside || 1; toon(c, (cc) => { cc.moveTo(-3.4 * f, 0.1); cc.quadraticCurveTo(0.4 * f, 0.7, 4.6 * f, -2); cc.quadraticCurveTo(3.4 * f, 2.6, 0.4 * f, 2.2); cc.quadraticCurveTo(-1.6 * f, 1.8, -3.4 * f, 0.1); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.3, raw: true }); tLine(c, (cc) => { cc.moveTo(4.2 * f, -3); cc.quadraticCurveTo(5.6 * f, -2.2, 5 * f, -0.8); }, TINK, 1.2, true); }
      else if (m === 'shout' || m === 'snarl') {
        const h = m === 'shout' ? 4.4 : 2.6, w = m === 'shout' ? 4.4 : 4.8, q = (cc) => { cc.moveTo(-w, -1.6); cc.quadraticCurveTo(0, -3.2, w, -1.6); cc.quadraticCurveTo(w * 0.9, h, 0, h); cc.quadraticCurveTo(-w * 0.9, h, -w, -1.6); cc.closePath(); };
        c.beginPath(); q(c); c.fillStyle = '#6A1626'; c.fill(); c.save(); c.clip(); c.fillStyle = '#D9596A'; c.beginPath(); ell(c, 0, h + 0.6, 2.8, 2.3, 0); c.fill(); c.fillStyle = '#FFFFFF'; c.fillRect(-w, -4, 2 * w, 3.5); if (m === 'snarl') c.fillRect(-w, h - 1.9, 2 * w, 3); c.restore(); tLine(c, q, TINK, 1.3, true);
      } else if (m === 'o') toon(c, (cc) => ell(cc, 0.3, 0.6, 1.9, 2.2, 0), '#6A1626', { sh: 0, lw: 1.3, raw: true });
      else tLine(c, (cc) => { cc.moveTo(-3.2, 0.5); cc.quadraticCurveTo(0.2, 0.5, 3.4, -0.5); cc.moveTo(-3.2, 0.5); cc.lineTo(-3.8, 1.3); }, TINK, 1.5, true);
    });
  }
  const beats = (P) => { const a = num(P.ph, 0) * TAU; return [Math.sin(a) * 1.4, Math.sin(a - 1) * 1.8]; };
  function beltOf(c, s1, s2) {
    for (const [x, l, w, col] of [[-9, 15, -5, KELP], [-5.4, 12, -3, KELP2], [7.4, 16, -4, KELP], [9.6, 10, -2, '#4A7034'], [3, 9, -3, KELP2]]) kelp(c, x, -32, l, w + (x < 0 ? s1 : s2), col, 1);
    toon(c, (cc) => { cc.moveTo(-10, -36.4); cc.quadraticCurveTo(0, -33.6, 10, -36.4); cc.lineTo(10.6, -30.4); cc.quadraticCurveTo(0, -27.4, -10.6, -30.4); cc.closePath(); }, KELP, { sh: 1.6, lw: 2 });
    lines(c, [[[-9, -34], [-3, -32.2], [2, -32.6], [9, -33.8]], [[-9.6, -31.6], [-4, -30], [3, -30.4], [9.6, -31.4]]], '#3E6428', 1.1); toon(c, (cc) => star5(cc, 0, -31.6, 5, 2.5), STARF, { sh: 1, lw: 1.5 });
  }
  function hairFront(c, D, s1, s2) {
    shape(c, [[12, -56, 1], [11, -64], [7, -67], [3.4, -61.8, 1], [1, -66.4], [-3.4, -61.4, 1], [-5.6, -65.6], [-9.4, -58], [-10, -51 + s1 * 0.5, 1], [-13.6, -56], [-17, -56.6 + s1, 1], [-14.4, -64], [-18, -68 + s2 * 0.6, 1], [-12, -71], [-11, -77 + s1 * 0.6, 1], [-4, -75.6], [4, -76.4], [11, -72], [14, -64], [13.6, -52, 1]], D.hair, { sh: 1.8, lw: 2.3 });
    lines(c, [[[-9, -69], [-4, -72.6], [2, -73.4]], [[-11.4, -63], [-8, -67.6]], [[7, -71], [10.8, -66]]], '#4E7F7A', 1.6);
    for (const [x, y, l, a, col] of [[12, -68, 13, 0.7, KELP], [12, -68, 9, 0.1, KELP2]]) local(c, x, y, a - 1.2 + s1 * 0.06, 1, 1, () => kelp(c, 0, 0, l, -2 + s1, col, 0.8));
    toon(c, (cc) => { cc.moveTo(-14, -65); cc.quadraticCurveTo(0, -71.6, 13.8, -65); cc.lineTo(13.4, -69); cc.quadraticCurveTo(0, -75.4, -13.6, -69); cc.closePath(); }, KELP, { sh: 1, lw: 1.6 }); toon(c, (cc) => star5(cc, -7.6, -69.8, 3.9, 1.9), STARF, { sh: 0.6, lw: 1.4 });
  }
  /** Her short wet hair from behind, the band of kelp tied into a knot. */
  function hairNape(c, D, s1, s2) {
    shape(c, [[-9, -50], [-13.6, -47 + s1, 1], [-13.4, -55], [-17, -56 + s1, 1], [-14.4, -64], [-17.6, -69 + s2 * 0.6, 1], [-11.6, -71], [-9, -77 + s1 * 0.6, 1], [-3, -75.6], [4, -76.4], [11, -72], [14.4, -64], [13.6, -55], [15, -48 + s2, 1], [9, -50], [6, -45 + s1, 1], [1.6, -49], [-3.4, -44.6 + s2, 1]], D.hair, { sh: 2, lw: 2.3 });
    lines(c, [[[-9, -61], [-8, -54], [-9.4, -50]], [[-2, -61], [-1.4, -54], [-2.8, -49]], [[6, -61], [6.4, -54], [6, -49]]], '#4E7F7A', 1.5);
    for (const [x, y, l, a, col] of [[2, -66, 14, -0.35, KELP], [2, -66, 11, 0.25, KELP2]]) local(c, x, y, a + s1 * 0.05, 1, 1, () => kelp(c, 0, 0, l, s1, col, 0.8));
    toon(c, (cc) => { cc.moveTo(-14, -63); cc.quadraticCurveTo(0, -67.6, 14, -63); cc.lineTo(13.8, -67); cc.quadraticCurveTo(0, -71.6, -13.8, -67); cc.closePath(); }, KELP, { sh: 1, lw: 1.6 }); toon(c, (cc) => ell(cc, 2, -67, 2.8, 2.4, 0), KELP2, { sh: 0.6, lw: 1.4 });
  }
  // ------------------------------------------------------------------ one neck
  /** Draws a chain J = [[x, y, k (how large things are there)], …], half as wide as w0 at the root and w1 at the throat. q: {fl: 1 | -1 the side of the pale belly, col, from: only from this joint on}. P0: the pen {col(hex), far}. */
  function bandGeo(J, w0, w1, q) {
    const n = J.length - 1, from = q.from || 0, B = [], sd = q.fl || 1; for (let i = from; i <= n; i++) B.push([J[i][0], J[i][1], lerp(w0, w1, Math.sin(i / n * PI / 2)) * J[i][2] * (q.w == null ? 1 : q.w)]); const m = B.length; if (m < 3) return null;
    const N = B.map((b, i) => { const a = B[Math.max(0, i - 1)], d = B[Math.min(m - 1, i + 1)], l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1; return [-(d[1] - a[1]) / l, (d[0] - a[0]) / l, (d[0] - a[0]) / l, (d[1] - a[1]) / l]; });
    return { B, N, m, sd, from, col: q.col || NECK, lw: 2.5 * (0.75 + 0.25 * B[m - 1][2] / w1), cap: !from && B[0][2] > 2.4 ? B[0] : null };   // cap: its root is round
  }
  /** The ragged fin along the back of a neck, g wider all round (its ink). It turns the same way round as the band, so that both can lie in one path. */
  function fins(c, G0, g, out) {   // out: only what stands clear of the neck's own ink
    const { B, N, m, sd, from } = G0; for (let i = Math.max(1, 2 - from); i < m - 1; i += G0.plain ? 2 : 1) {
      const b = B[i], p = N[i], h = b[2] * (G0.plain ? 2.3 : 2.15) + g * 1.35, e = b[2] * (G0.plain ? 1.4 : 0.95) + g, x = b[0] - p[0] * sd * 0.5 * b[2], y = b[1] - p[1] * sd * 0.5 * b[2], f = out ? (0.5 * b[2] + G0.lw * 0.9) / (h - 0.5 * b[2]) : 0, tx = b[0] - p[0] * sd * h - p[2] * (b[2] * 1.05 + g * 0.8), ty = b[1] - p[1] * sd * h - p[3] * (b[2] * 1.05 + g * 0.8), qx = b[0] - p[0] * sd * h * 0.95 + p[2] * (e * 0.2 + g * 0.5), qy = b[1] - p[1] * sd * h * 0.95 + p[3] * (e * 0.2 + g * 0.5);
      const ax = lerp(x + p[2] * e, qx, f * 0.8), ay = lerp(y + p[3] * e, qy, f * 0.8), bx = lerp(x - p[2] * e, tx, f), by = lerp(y - p[3] * e, ty, f);
      if (sd > 0) { c.moveTo(ax, ay); c.quadraticCurveTo(qx, qy, tx, ty); c.lineTo(bx, by); } else { c.moveTo(bx, by); c.lineTo(tx, ty); c.quadraticCurveTo(qx, qy, ax, ay); } c.closePath();
    }
  }
  const root = (c, G0, g) => { const q = G0.cap; if (q) { c.moveTo(q[0] + q[2] + g, q[1]); c.arc(q[0], q[1], q[2] + g, 0, TAU, true); } };
  /** The pale belly in plates; the skin between them makes the rings (SPEED: rings drawn over the belly cost more than the belly itself). */
  const CELL = [[0.05, 0.47], [0.55, 0.97]], CELL1 = [[0.06, 0.93]], CELL2 = [[0.05, 0.33], [0.39, 0.67], [0.73, 1]];
  function plates(c, G0) {   // (no lists: it runs for every neck in every frame)
    const { B, N, m, sd } = G0, ex = (i, u) => B[i][0] + N[i][0] * B[i][2] * u * sd, ey = (i, u) => B[i][1] + N[i][1] * B[i][2] * u * sd, mid = (s, p, e, u, v) => s * (1 - u) * (1 - v) + p * (u * (1 - v) + v * (1 - u)) + e * u * v, O = 0.97, I = 0.12;
    let sx = ex(0, O), sy = ey(0, O), tx = ex(0, I), ty = ey(0, I), px = ex(1, O), py = ey(1, O), qx = ex(1, I), qy = ey(1, I);   // s, p, e: the outer edge of the piece round joint i; t, q, f: the inner one
    for (let i = 1; i < m - 1; i++) {
      const ax = ex(i + 1, O), ay = ey(i + 1, O), bx = ex(i + 1, I), by = ey(i + 1, I), last = i === m - 2, ox = last ? ax : (px + ax) / 2, oy = last ? ay : (py + ay) / 2, fx = last ? bx : (qx + bx) / 2, fy = last ? by : (qy + by) / 2, L = G0.plain ? CELL1 : last ? CELL2 : CELL;
      for (let n = 0; n < L.length; n++) {
        const u = L[n][0], v = L[n][1]; c.moveTo(mid(sx, px, ox, u, u), mid(sy, py, oy, u, u)); if (G0.plain) c.quadraticCurveTo(mid(sx, px, ox, u, v), mid(sy, py, oy, u, v), mid(sx, px, ox, v, v), mid(sy, py, oy, v, v)); else c.lineTo(mid(sx, px, ox, v, v), mid(sy, py, oy, v, v));
        c.lineTo(mid(tx, qx, fx, v, v), mid(ty, qy, fy, v, v)); if (G0.plain) c.quadraticCurveTo(mid(tx, qx, fx, u, v), mid(ty, qy, fy, u, v), mid(tx, qx, fx, u, u), mid(ty, qy, fy, u, u)); else c.lineTo(mid(tx, qx, fx, u, u), mid(ty, qy, fy, u, u)); c.closePath();
      }
      sx = ox; sy = oy; tx = fx; ty = fy; px = ax; py = ay; qx = bx; qy = by;
    }
  }
  /** Paints necks that do not cross: first the ink of them all, then the colours. SPEED: necks of one colour share a shape as long as it has few corners for its size (lim); beyond that a shape is filled in a way that costs four times as much. */
  function lump(c, L, n, lim, fn) { let k = 0; c.beginPath(); for (const g of L) { const q = n(g); if (k && k + q > lim) { c.fill(); c.beginPath(); k = 0; } fn(g); k += q; } if (k) c.fill(); }
  function paint(c, L, P0) {
    c.lineJoin = 'round';
    if (P0.rim) { for (const g of L) { c.beginPath(); fins(c, g, 0); c.strokeStyle = P0.rim; c.lineWidth = g.lw * 1.8 + P0.rimW * 2; c.stroke(); c.beginPath(); K.rigBand(c, g.B, 1, 0, g.lw + P0.rimW); c.fillStyle = P0.rim; c.fill(); } return; }
    const lim = 40 * num(P0.ps, 2.6) - 6, nb = (g) => (g.cap ? 46 : 30), cols = [];
    c.fillStyle = TINK; for (const g of L) { c.beginPath(); fins(c, g, g.lw * 0.8); K.rigBand(c, g.B, 1, 0, g.lw); root(c, g, g.lw); earPath(c, g.ears, 'o'); c.fill(); }
    c.fillStyle = P0.col(FIN); lump(c, L, (g) => (g.plain ? 15 : 30) + earPts(g), lim, (g) => { fins(c, g, 0, 1); earPath(c, g.ears, 'i'); }); if (!P0.far) { const E = L.filter((g) => g.ears && !g.plain); if (E.length) { c.fillStyle = P0.col(EARC); c.beginPath(); for (const g of E) earPath(c, g.ears, 'r'); c.fill(); } }
    for (const g of L) if (cols.indexOf(g.col) < 0) cols.push(g.col); for (const h of cols) { c.fillStyle = P0.col(h); lump(c, L.filter((g) => g.col === h), nb, lim, (g) => { K.rigBand(c, g.B, 1, 0, 0); root(c, g, 0); }); }
    c.fillStyle = P0.col(PALE); if (P0.far) { lump(c, L, () => 30, lim, (g) => K.rigBand(c, g.B, 0.44, 0.54 * g.sd, 0)); return; } lump(c, L, (g) => (g.plain ? 36 : 52), lim, (g) => plates(c, g));
    c.fillStyle = 'rgba(16,30,62,0.27)'; lump(c, L.filter((g) => !g.plain), () => 30, lim, ({ B, N, m }) => { const z = N[Math.min(m - 1, 3)]; K.rigBand(c, B, 0.17, 0.83 * ((z[0] + z[1] * 1.2) > 0 ? 1 : -1), 0); });   // the shade on its lower side (not on the three high ones of the six: they stand against the sky)
  }
  function band(c, J, w0, w1, q, P0) { const g = bandGeo(J, w0, w1, q); if (g) paint(c, [g], P0); }
  /** Which picture of a head: v 's' side | 'q' half turned | 'f' front | 'b' back, op the mouth, eye: 1 shut. */
  const pieceOf = (v, op, shut, z) => v === 'b' ? 'scy_b' + z : v === 'q' ? 'scy_q' + (op < 0.35 ? 0 : 1) + z : v === 'f' ? (shut ? (op > 0.5 ? 'scy_fy' : 'scy_fd') + z : 'scy_f' + (op < 0.2 ? 0 : op < 0.6 ? 1 : 2) + z) : shut && op < 0.3 ? 'scy_sd' + z : 'scy_s' + (op < 0.2 ? 0 : op < 0.58 ? 1 : op < 0.88 ? 2 : 3) + z;
  /** A head with its fins on (x, y). put(name, x, y, a, k, my): draws a piece, my -1 = upside down. */
  function headAt(put, x, y, a, k, q, ear) {
    const z = q.col === NEW ? 'n' : '', c = Math.cos(a), n = Math.sin(a), at = (u, w) => [x + (c * u - n * w) * k, y + (n * u + c * w) * k];
    if (q.v === 'q') { const f = q.fl < 0 ? -1 : 1, L = at(-7, -6 * f), R = at(8, -10 * f); put('scy_ef', R[0], R[1], a - 0.5 * f, k * 0.7, f, 1); put('scy_ef', L[0], L[1], a - ear * f, k, f, -1); put(pieceOf('q', q.op, 0, z), x, y, a, k, f, 1); return; }
    if (q.v !== 's') { const L = at(-7, -6), R = at(7, -6); put('scy_ef', R[0], R[1], a + ear, k, 1, 1); put('scy_ef', L[0], L[1], a - ear, k, 1, -1); put(pieceOf(q.v, q.op, q.shut, z), x, y, a, k, 1, 1); return; }
    const f = q.fl < 0 ? -1 : 1, e = at(-4, -4 * f); put('scy_es', e[0], e[1], a + ear * f, k, f, 1); put(pieceOf('s', q.op, q.shut, z), x, y, a, k, f, 1);
  }
  const PEN = { col: null, far: false, N: null, rim: null, rimW: 0 };
  /* Her heads are kept in a small store of their own (2 million dots at most, let go when another boss is drawn): the game's store is full of enemies, and a head would have to be painted again and again.
   * A head that comes close is drawn at most one step sharper than the rest of her. */
  const POOL = new Map(), POOL_MAX = 2e6; let poolPx = 0;
  const sharp = (want) => { let b = 0.5; while (b < 4 && b * 1.08 < want) b *= Math.SQRT2; if (b > 3.9 && b * 1.32 < want) b *= Math.SQRT2; return Math.round(b * 1e4) / 1e4; }, drop = (id, v) => { POOL.delete(id); poolPx -= v.px; if (v.own) v.cv.width = v.cv.height = 0; };
  const kept = (id) => { const e = POOL.get(id); if (!e) return null; if (e.cv.width < 2) { drop(id, e); return null; } POOL.delete(id); POOL.set(id, e); return e; };
  const keep = (id, e) => { POOL.set(id, e); poolPx += e.px; for (const [q, v] of POOL) { if (poolPx <= POOL_MAX || q === id) break; drop(q, v); } return e; };
  const take = (name, b, md) => { const id = name + ':' + b + ':' + md; return kept(id) || keep(id, K.sprite('toon:foot:piece:' + id, PC[name][0], b, (c) => K.withToon(md, K.TOL, () => { c.lineJoin = 'round'; c.lineCap = 'round'; PC[name][1](c); return null; }))); };
  const putLive = (ctx, N) => (name, x, y, a, k, my, mx) => {
    ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (my !== 1 || mx !== 1) ctx.scale(mx, my); if (N.flash > 0.01) K.ftPut(ctx, N, name, 0, 0, 0, k); else { ctx.scale(k, k); K.blit(ctx, take(name, sharp(N.ps * k), N.mode), 0, 0, 1); } ctx.restore();
  };
  /* SPEED: a turned picture costs about four times what an upright one does, and six heads with their fins are eighteen pictures. In the fight a head is therefore drawn from pictures that are
   * already turned, in steps of 7.5 degrees (the neck under it goes on moving smoothly); while it whips round it is turned as before. */
  const HULL = {}, hull = (name) => { if (HULL[name]) return HULL[name]; const [B, f] = PC[name], z = 2, W = Math.ceil(B.w * z) + 4, H = Math.ceil(B.h * z) + 4, cv = document.createElement('canvas'), L = []; cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }); c.setTransform(z, 0, 0, z, 2 - B.x0 * z, 2 - B.y0 * z); c.lineJoin = c.lineCap = 'round'; f(c);
    const d = c.getImageData(0, 0, W, H).data; for (let y = 0; y < H; y++) { let a = -1, b = -1; for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) { if (a < 0) a = x; b = x + 1; } if (a >= 0) for (const x of [a, b]) for (const v of [y, y + 1]) L.push([(x - 2) / z + B.x0, (v - 2) / z + B.y0]); } cv.width = cv.height = 0; return (HULL[name] = L); };   // where a picture has paint, for the smallest box when it is turned
  /** The picture `name` of a head turned by u steps (my -1: upside down). only: just look whether it is there. */
  const STEP = PI / 24, BOX = {}, near = (u, was) => (was == null || Math.abs(u - was) > 0.66 ? Math.round(u) : was), round48 = (u) => (u % 48 + 48) % 48;
  function turned(name, u, my, b, b0, md, only) {   // b: dots to a unit, b0: the size of the upright picture it is made from
    const key = name + '@' + u + '@' + my, id = key + ':' + b + ':' + md, was = kept(id); if (was || only) return was; const r = u * STEP, c = Math.cos(r), n = Math.sin(r);
    let B = BOX[key]; if (!B) { let x0 = 99, y0 = 99, x1 = -99, y1 = -99; for (const [x, y] of hull(name)) { const p = c * x - n * y * my, q = n * x + c * y * my; x0 = Math.min(x0, p); x1 = Math.max(x1, p); y0 = Math.min(y0, q); y1 = Math.max(y1, q); } B = BOX[key] = [x0 - 0.3, y0 - 0.3, x1 - x0 + 0.6, y1 - y0 + 0.6]; }
    const H = take(name, b0, md), W = Math.ceil(B[2] * b) + 2, h = Math.ceil(B[3] * b) + 2, cv = document.createElement('canvas'); cv.width = W; cv.height = h; const g = cv.getContext('2d'); g.setTransform(b, 0, 0, b, 1 - B[0] * b, 1 - B[1] * b); g.rotate(r); g.scale(1, my); K.blit(g, H, 0, 0, 1);
    return keep(id, { own: 1, b, cv, x0: B[0] - 1 / b, y0: B[1] - 1 / b, w: W / b, h: h / b, px: W * h, extra: null, sil: null, cut: null });
  }
  /* The ears as live shapes: they move without steps, and no picture is needed for them. o: with the ink round them, i: the skin, r: the rays. */
  const EAR = {}, earOf = (P) => EAR[P] || (EAR[P] = (() => { const L = []; let X = 0, Y = 0; const to = (x, y) => { const q = L[L.length - 1]; if (!q || Math.hypot(x - q[0], y - q[1]) > 0.4) L.push([x, y]); X = x; Y = y; }; sp({ moveTo: to, lineTo: to, closePath() { }, quadraticCurveTo(a, b, c, d) { this.bezierCurveTo(lerp(X, a, 2 / 3), lerp(Y, b, 2 / 3), lerp(c, a, 2 / 3), lerp(d, b, 2 / 3), c, d); }, bezierCurveTo(a, b, c, d, e, f) { const x = X, y = Y; for (const u of [1 / 3, 2 / 3, 1]) { const v = 1 - u, p = v * v * v, q = 3 * v * v * u, r = 3 * v * u * u, z = u * u * u; to(p * x + q * a + r * c + z * e, p * y + q * b + r * d + z * f); } } }, P === 'scy_es' ? ES : EF); if (Math.hypot(L[0][0] - X, L[0][1] - Y) < 0.4) L.pop(); const n = L.length; if (L.reduce((a, q, i) => { const b = L[(i + 1) % n]; return a + q[0] * b[1] - b[0] * q[1]; }, 0)  > 0) L.reverse(); const ar = -1;const off = (g) => L.map((p, i) => { const a = L[(i + n - 1) % n], b = L[(i + 1) % n], u = Math.hypot(p[0] - a[0], p[1] - a[1]), v = Math.hypot(b[0] - p[0], b[1] - p[1]), x1 = (p[1] - a[1]) / u * ar, y1 = -(p[0] - a[0]) / u * ar, x2 = (b[1] - p[1]) / v * ar, y2 = -(b[0] - p[0]) / v * ar, k = g / Math.max(0.55, 1 + x1 * x2 + y1 * y2); return [p[0] + (x1 + x2) * k, p[1] + (y1 + y2) * k]; });
    return { o: off(1.2), i: off(-0.9), r: P === 'scy_es' ? [[0, -1, -11, -8.4], [-1, 1.4, -11.8, -2.4]] : [[2, -1, 10, -5], [3, 2.4, 10, 1]] }; })());
  const earPts = (g) => (g.ears ? g.ears.length * 4 : 0);
  /** The ears of a neck into the open path: E = [name, x, y, angle, size, my, name, ...]; w 'o' with the ink, 'i' the skin, 'r' the rays. They lie under the neck, in one drawing with its fins. */
  function earPath(c, E, w) {
    if (E) for (let j = 0; j < E.length; j += 6) {
      const x = E[j + 1], y = E[j + 2], k = E[j + 4], my = E[j + 5], cs = Math.cos(E[j + 3]) * k, n = Math.sin(E[j + 3]) * k, P = earOf(E[j])[w];
      if (w === 'r') for (const r of P) { const x0 = x + cs * r[0] - n * r[1] * my, y0 = y + n * r[0] + cs * r[1] * my, x1 = x + cs * r[2] - n * r[3] * my, y1 = y + n * r[2] + cs * r[3] * my, l = Math.hypot(x1 - x0, y1 - y0) || 1, p = (y1 - y0) / l * 0.75 * k, q = (x1 - x0) / l * 0.75 * k; c.moveTo(x0 + p, y0 - q); c.lineTo(x1, y1); c.lineTo(x0 - p, y0 + q); c.closePath(); }
      else { for (let q = 0; q < P.length; q++) { const i = my > 0 ? q : P.length - 1 - q, u = P[i][0], v = P[i][1] * my; if (q) c.lineTo(x + cs * u - n * v, y + n * u + cs * v); else c.moveTo(x + cs * u - n * v, y + n * u + cs * v); } c.closePath(); }   // always the same way round as the neck, or the two would cut holes into each other
    }
  }
  /** Before a head is drawn: its step, its picture, and its ears into the list E. lean: how far the canvas is turned. */
  function headSet(S, lean, x, y, a, k, q, ear, whip, E) {
    const side = q.v === 's', half = q.v === 'q', my = S.my = (side || half) && q.fl < 0 ? -1 : 1; S.name = pieceOf(q.v, q.op, q.shut, q.col === NEW ? 'n' : ''); S.b = near((a + lean) / STEP, S.b);   // when she leans, the lean goes into the step of the picture, and the picture itself is still drawn upright
    const r = whip ? a : S.b * STEP - lean, c = Math.cos(r) * k, n = Math.sin(r) * k; if (half) E.push('scy_ef', x - c * 7 + n * 6 * my, y - n * 7 - c * 6 * my, r - ear * my + PI, k, -my, 'scy_ef', x + c * 8 + n * 10 * my, y + n * 8 - c * 10 * my, r - 0.5 * my, k * 0.7, my); else if (side) E.push('scy_es', x - c * 4 + n * 4 * my, y - n * 4 - c * 4 * my, r + my * ear, k, my); else E.push('scy_ef', x + c * 7 + n * 6, y + n * 7 - c * 6, r + ear, k, 1, 'scy_ef', x - c * 7 + n * 6, y - n * 7 - c * 6, r - ear + PI, k, -1);
  }
  /** The same drawing straight into a cached picture (portraits, the hero). */
  const putStill = (c) => (name, x, y, a, k, my, mx) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k * mx, k * my); PC[name][1](c); c.restore(); };
  const STILL = { col: (h) => tc(h), get far() { return K.TV.far; } };
  /** A still neck: p the curve from belt to throat, head {a, s, v, fl, op, shut}. */
  function stillNeck(c, p, q, ph, i) {
    const J = K.along(p, 7).map((z, j) => [z[0] + Math.sin(ph * TAU + i * 2.1 - j * 0.6) * 1.5 * j / 7, z[1] + Math.cos(ph * TAU * 2 + i - j * 0.5) * 0.9 * j / 7, 1]); band(c, J, num(q.w0, 6.6), num(q.w1, 5.2), { fl: q.belly || 1, col: q.col }, STILL);
    const e = J[7]; headAt(putStill(c), e[0] + num(q.hx, 0), e[1] + num(q.hy, 0), q.a + 0.05 * Math.sin(ph * TAU + i), q.s, q, 0.12 * Math.sin(ph * TAU * 2 + i));
  }
  /** The three as they stand round her on a picture that does not move (portrait, choice of heroes); back: she is seen from behind, they grow along her back. */
  function necksFront(c, ph) {
    stillNeck(c, [[-4, -30], [-20, -34], [-31, -48], [-29, -65], [-31, -78]], { a: PI - 0.02, v: 's', fl: -1, s: 0.94, op: 0.9, belly: 1 }, ph, 0); stillNeck(c, [[4, -30], [17, -44], [24, -64], [19, -82], [7, -93]], { a: -0.06, v: 'f', s: 0.9, op: 0.3, belly: 1 }, ph, 1);
    stillNeck(c, [[7, -28], [25, -24], [37, -32], [36, -49]], { a: -0.22, v: 's', fl: 1, s: 0.92, op: 0.45, belly: -1 }, ph, 2);
  }
  /* From behind, when she runs for you: close to her body, no wider than a man with a ram's fleece, so that the lanes beside her and what comes straight at her stay to be seen. */
  const BACKN = [[[-5, -31], [-14, -28], [-22, -33], [-24, -44], [-20, -54]], [[3, -31], [10, -41], [15, -55], [14, -69], [7, -79]], [[7, -29], [16, -24], [24, -27], [26, -36], [23, -45]]], BACKH = [{ a: PI + 0.16, v: 's', fl: -1, s: 0.6, op: 0.4, belly: 1, w0: 4.3, w1: 3.4 }, { a: 0.05, v: 'b', s: 0.6, op: 0, belly: 1, w0: 4.3, w1: 3.4 }, { a: -0.2, v: 's', fl: 1, s: 0.6, op: 0.75, belly: -1, w0: 4.3, w1: 3.4 }];
  /** The necks go after her: in the jump they are left hanging below and come up again when she falls, in the sidestep they lie back. [dx, dy, how much of dx for each neck, how far the heads turn down] */
  const TRAIL = { jump: [[0, 5, 0.12], [0, 25, 0.75], [0, 9, 0.3], [0, -7, -0.2]], dash: [[-13, 7, 0.35], [6, 3, 0]], land: [[0, 5, 0.12]] };
  function necksBack(c, ph, P) {
    const dn = P.eyes === 'shut' && P.headDrop ? 20 : 0, T = TRAIL[P.fa] && (TRAIL[P.fa][num(P.fk, 0)] || TRAIL[P.fa][0]) || [0, 0, 0];
    BACKN.forEach((p, i) => { const L = p.map((q, j) => { const u = j / (p.length - 1), v = u * u; return [q[0] + T[0] * v * [0.55, 1, 1.3][i] - (T[1] > 20 ? q[0] * 0.18 * v : 0), q[1] + (T[1] * (i === 1 ? 1.25 : 1) + dn) * v]; }), h = BACKH[i]; stillNeck(c, L, T[2] && h.v === 's' ? Object.assign({}, h, { a: h.a - h.fl * -T[2] }) : h, ph, i); });
  }
  /** In the stare-down three snouts come in round her face, their eyes on you. */
  function necksStare(c) {
    const N = [[[-20, -30], [-26, -42], [-21, -53]], [[21, -28], [28, -42], [22.6, -55]], [[-3, -96], [5, -90], [2, -84]]]; void N;
    for (const [x, y, a, k, v, fl, op, L] of [[-22.4, -57, 0.3, 0.86, 's', 1, 0.75, [[-30, -28], [-34, -40], [-33, -52], [-26, -58]]], [23, -50, PI - 0.24, 0.9, 's', -1, 0.4, [[27, -22], [37, -32], [37, -46], [29, -50]]], [6.4, -80, 0.06, 0.66, 'f', 1, 0, [[36, -72], [34, -92], [20, -98], [8, -86]]]]) { band(c, K.along(L, 7).map((z) => [z[0], z[1], 1]), 6, 5, { fl: v === 'f' ? 1 : fl }, STILL); headAt(putStill(c), x, y, a, k, { v, fl, op }, 0); }
  }
  function key(c, D, id, layer, front, P) {
    const [s1, s2] = beats(P), own = !P.fight && !P.closeup && P.wind !== 0.011 && !(P.arms && !P.arms.length), ph = num(P.ph, 0); D = dressed(D);
    if (layer === 'back') {
      if (!front) { if (own) necksBack(c, ph, P); return; }
      if (P.closeup) necksStare(c); else if (own) necksFront(c, ph);
      shape(c, [[-10, -66], [-15, -58], [-17, -50 + s1], [-22, -45 + s2, 1], [-13, -46], [-8, -43 + s1, 1], [-4, -48], [6, -46], [9, -44 + s1, 1], [13, -50], [12, -62], [0, -72]], D.hair, { sh: 2 }); return;   // the wet hair behind her neck, blown to one side
    }
    if (front) hairFront(c, D, s1, s2); else hairNape(c, D, s1, s2);
  }
  function torso(c, D, P, bw, front) {
    D = dressed(D); K.base.torso(c, D, P, bw, front); const [s1, s2] = beats(P);
    if (!front) { toon(c, (cc) => { cc.moveTo(-10, -36.4); cc.quadraticCurveTo(0, -33.6, 10, -36.4); cc.lineTo(10.6, -30.4); cc.quadraticCurveTo(0, -27.4, -10.6, -30.4); cc.closePath(); }, KELP, { sh: 1.6, lw: 2 }); for (const [x, l, w, col] of [[-8, 13, -3, KELP], [-2, 11, 2, KELP2], [5, 14, 3, KELP]]) kelp(c, x, -31, l, w + s1, col, 1); return; }
    const Q = [[0, -34, 1], [-4, -34.6], [-9.4, -40], [-11.4, -46], [-9.2, -49.4], [-6.6, -48.6, 1], [-4.8, -50.4], [-2.4, -49, 1], [0, -51], [2.4, -49, 1], [4.8, -50.4], [6.6, -48.6, 1], [9.2, -49.4], [11.4, -46], [9.4, -40], [4, -34.6]];
    shape(c, Q, '#F1E2C6', { sh: 2.4, lw: 2, hl: [-6, -46.4, 2, 1.2, -0.4] }); lines(c, [-8.2, -4.2, 0, 4.2, 8.2].map((x) => [[x * 0.2, -35.4], [x * 0.75, -42], [x, -47.4]]), '#C08F6E', 1.3);   // one broad scallop shell as a breastplate
    beltOf(c, s1, s2);
  }
  let CUR = null;   // the figure that is being drawn in the fight
  /** Her sleeve with its foam hem; the two turns of kelp round the lower arm. */
  function sleeve(c, D, g, w) { K.sleeve(c, g, w, D.cloth, 0.92); const x = lerp(g.sx, g.ex, 0.92), y = lerp(g.sy, g.ey, 0.92), a = Math.atan2(g.ey - g.sy, g.ex - g.sx); toon(c, (cc) => ell(cc, x, y, 1.7, w * 0.72, a), FOAM, { sh: 0, lw: 1.3 }); }
  function turns(c, g, w) { const x = lerp(g.ex, g.hx, 0.72), y = lerp(g.ey, g.hy, 0.72), a = Math.atan2(g.hy - g.ey, g.hx - g.ex), u = Math.cos(a), v = Math.sin(a); tLine(c, (cc) => { for (const d of [-1.8, 1]) { cc.moveTo(x + u * d - v * w * 0.5, y + v * d + u * w * 0.5); cc.lineTo(x + u * (d + 1) + v * w * 0.5, y + v * (d + 1) - u * w * 0.5); } }, KELP, 1.7); }
  function overArm(c, D, g, A, bw, front, P, w) {
    if (g.live && CUR) {   // SPEED: in the fight two small pictures along the two bones
      const k = w / 5.8, l = Math.hypot(g.ex - g.sx, g.ey - g.sy); K.ftPut(c, CUR, 'scy_slv', g.sx, g.sy, Math.atan2(g.ey - g.sy, g.ex - g.sx), k, l / (12 * k)); K.ftPut(c, CUR, 'scy_trn', lerp(g.ex, g.hx, 0.72), lerp(g.ey, g.hy, 0.72), Math.atan2(g.hy - g.ey, g.hx - g.ex), k); return;
    }
    D = dressed(D); sleeve(c, D, g, w); turns(c, g, w);
  }
  PC.scy_slv = [{ x0: -5, y0: -5.8, w: 19.6, h: 11.6 }, (c) => sleeve(c, dressed(K.TOON.scylla), { sx: 0, sy: 0, ex: 12, ey: 0, hx: 24, hy: 0 }, 5.8)]; PC.scy_trn = [{ x0: -3.6, y0: -4.4, w: 7.4, h: 8.8 }, (c) => turns(c, { ex: -7.92, ey: 0, hx: 3.08, hy: 0 }, 5.8)];
  function overLeg(c, D, L, side, w) { D = dressed(D); tLimb(c, [lerp(L[2], L[4], 0.42), lerp(L[3], L[5], 0.42), L[4], L[5]], w + 1.2, D.boot); const x = lerp(L[2], L[4], 0.36), y = lerp(L[3], L[5], 0.36), a = Math.atan2(L[5] - L[3], L[4] - L[2]); toon(c, (cc) => ell(cc, x, y, 1.9, w * 0.82, a), FOAM, { sh: 0, lw: 1.4 }); }
  K.define('scylla', {
    skin: '#D9A07A', hair: '#2A3E46', cloth: '#2F857A', cloth2: '#28706A', belt: KELP, boot: '#4A9A8E', eye: '#3A9A86', build: 1, h: 1, dress: 0, hem: '#DFF5EC', key: 'kelp_hair', prop: 'necks', rage: 'scylla_six',
    box: { x0: -42, y0: -90, w: 84, h: 100 }, runBox: { x0: -46, y0: -112, w: 92, h: 120 }, drawKey: key, drawTorso: torso, drawFace: face, drawProp() { }, overArm, overLeg
  });
  /* In her second half the sea comes along: a low ring of surf round her feet that rolls towards us, drops thrown up at each step. (ctx: feet on (0, 0), H her height on the screen.) */
  const SF = { v: 1, t: 0 }, sunk = (t, on) => { const d = clamp(t - SF.t, 0, 0.1); SF.t = t; SF.v = clamp(SF.v + (on ? -d / 0.22 : d / 0.35), 0, 1); return ease(SF.v); };   // the water runs off while the green place at her feet is what counts
  function surf(ctx, t, H, s) {
    const k = H / 72, gone = s.scene === 'enrage' ? ease(clamp((num(s.sceneT, 0) - num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) - 0.15) / 0.4, 0, 1)) : sunk(t, CUR && CUR.move === 'long_necks' && CUR.part !== 'r'); if (gone < 0.02) return; ctx.save(); ctx.scale(k, k); ctx.lineJoin = 'round';
    const N = { far: false, mode: 'n', b: CUR ? CUR.b : 2, ps: CUR ? CUR.ps : 2 * k, flash: 0 }, w = Math.sin(t * 6.5);
    ctx.save(); ctx.translate(1.8 * Math.cos(t * 3.2) * gone, 0); ctx.scale(gone * (1 + 0.035 * w), gone * (1.02 + 0.09 * w)); K.ftPut(ctx, N, 'scy_sea', 0, 0, 0, 1); ctx.restore();   // one picture (SPEED) that swells and rolls
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const u = fract(t * 1.35 + i * 0.37), sd = i % 2 ? 1 : -1, x = sd * (10 + 30 * hash(i * 3.7)) * (0.7 + 0.5 * u), y = -4 - 74 * u * (1 - u) * (0.55 + 0.45 * hash(i * 7.1)), q = (1.9 - u) * gone; ctx.moveTo(x + q, y); circ(ctx, x, y, q); } inkFill(ctx, '#EAFBF7', 3); ctx.restore();
  }
  K.define('scylla_six', { rageRow: 1, rage: null, fury: surf }, 'scylla');
  K.CU_FACE.scylla = { ery: 2.9, tilt: 0.16, mouth: 'grim', lash: true, own: 1 };

  /* On a short screen (390 x 664) her highest heads would run behind the plate with her name: she is drawn a little smaller there, and her necks stand lower. */
  const tall = () => { const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null; return f && f.W > 0 && f.H > f.W ? clamp((f.H / f.W - 1.7) / 0.44, 0, 1) : 1; };
  { const B = G.DATA && G.DATA.BOSSES && G.DATA.BOSSES.scylla; if (B) { const k0 = num(B.footScale, 1.7); Object.defineProperty(B, 'footScale', { configurable: true, enumerable: true, get: () => k0 * lerp(0.87, 1, tall()) }); } }
  const stoop = (T) => { const c = lerp(0.72, 1, tall()); if (c < 1) for (const o of T) if (o && o.p && !o.hit) o.p = o.p.map((q) => (q[1] < -60 ? [q[0], -60 + (q[1] + 60) * c].concat(q.slice(2)) : q)); return T; };
  /* SPEED: while she only runs the whole figure leans by a degree or less, and that alone makes every picture of her a turned one, at about four times the cost. A turn of less than three degrees is
   * therefore left out while she is drawn; from seven degrees on every turn is whole, in between it catches up without a jump. */
  if (G.ART.drawBoss) { const old = G.ART.drawBoss, turnBy = function (a) { const q = Math.abs(a); if (q > 0.05) CanvasRenderingContext2D.prototype.rotate.call(this, q > 0.12 ? a : (a < 0 ? -1 : 1) * (q - 0.05) * 12 / 7); };
    G.ART.drawBoss = function (ctx, id) { if (id !== 'scylla' && POOL.size && !QUEUE.length) { for (const [q, v] of POOL) drop(q, v); } if (id !== 'scylla' || !ctx || typeof CanvasRenderingContext2D === 'undefined' || !(ctx instanceof CanvasRenderingContext2D) || Object.prototype.hasOwnProperty.call(ctx, 'rotate')) return old.apply(this, arguments); ctx.rotate = turnBy; try { return old.apply(this, arguments); } finally { delete ctx.rotate; } }; }

  // ------------------------------------------------------------------ the living necks
  /* Where they are when nothing happens: three, and the three that come at half health. p the curve from the belt to the throat, a the head, v which side of it, w how thick, b the pale side. */
  const REST = [
    { p: [[-4, -30], [-20, -34], [-32, -48], [-31, -66], [-34, -80]], a: PI - 0.02, v: 's', op: 0.55, s: 1.02, b: 1 }, { p: [[4, -30], [17, -44], [24, -64], [19, -84], [6, -97]], a: -0.06, v: 'f', op: 0.1, s: 0.95, b: 1 }, { p: [[7, -28], [25, -24], [39, -32], [39, -50]], a: -0.22, v: 's', op: 0.3, s: 0.98, b: -1 }];
  const REST6 = [
    { p: [[-3, -30], [-20, -46], [-27, -68], [-31, -90], [-42, -103]], a: PI + 0.16, v: 's', op: 0.6, s: 0.87, b: 1, w: 0.85 }, { p: [[0, -32], [8, -58], [5, -86], [-1, -108]], a: -0.06, v: 'f', op: 0.2, s: 0.9, b: 1, w: 0.88 }, { p: [[4, -30], [21, -46], [27, -70], [33, -92], [46, -102]], a: -0.34, v: 's', op: 0.5, s: 0.87, b: -1, w: 0.85 },
    { p: [[-6, -30], [-25, -31], [-38, -42], [-45, -56], [-51, -64]], a: PI - 0.06, v: 's', op: 0.6, s: 1.07, b: 1, w: 1.09, col: NEW }, { p: [[7, -28], [27, -21], [41, -26], [47, -42], [50, -52]], a: 0.12, v: 's', op: 0.6, s: 1.09, b: -1, w: 1.1, col: NEW }, { p: [[-7, -29], [-14, -19], [-26, -12], [-39, -12], [-47, -26]], a: 0.12, v: 'f', op: 0.3, s: 1.05, b: -1, w: 1.08, col: NEW, over: 1 }];
  const PER = [2.6, 3.3, 1.9, 2.2, 2.9, 3.7];
  const mem = (A) => A.sc || (A.sc = { N: [], t: -9, x: 0, y: 0, vx: 0, vy: 0, on: 0, grow: [0, 0, 0] });
  const ptsOf = (a, n) => (a.length === n ? a.map((q) => [q[0], q[1], q[2] == null ? 1 : q[2]]) : K.along(a, n - 1).map((q) => [q[0], q[1], 1])), mixP = (a, b, u) => { const n = Math.max(a.length, b.length), A = ptsOf(a, n), B = ptsOf(b, n); return A.map((q, i) => [lerp(q[0], B[i][0], u), lerp(q[1], B[i][1], u), lerp(q[2], B[i][2], u)]); };
  /** What each neck wants now: T[i] = {p: the curve ([x, y, k]), J: or the joints themselves, a, v, op, s, shut, over, t0, t1: how late its first and its last joint come, post: from which joint on it lies in front of the runner}. */
  /** Where the sweeping head is, seconds after the blow has begun: 0 = straight before her, + = her left. */
  const sweepAt = (e) => lerp(1.95, -2.1, 1 - Math.pow(1 - clamp((e + 0.1) / 0.28, 0, 1), 1.5));
  const SC = { on: false, T: null, fig: 'rest', v: {}, grow: null, N: null };
  /** The necks in a knot: as long as a right answer pays (in both halves, whichever blow it was). Without the numbers of the fight (pictures, tests): after Long Necks. */
  const NIL = {}, knotted = (s, part, mv, late) => part === 'r' && (s.art && s.art.paid != null ? num(s.art.paid, 0) > 0 && s.art.paid < 0.88 : mv === 'long_necks' && late < 0.84);
  function wants(ctx, N, D, s, A, v, M) {
    const six = !!D.rageRow, R = six ? REST6 : REST, n = R.length, t = A.t, T = [], part = N.part, tel = clamp(num(s.telegraph, 0), 0, 1), wx0 = num(s.roadX, 0), wy0 = num(s.roadY, 405), since = part === 's' ? 0 : num(A.since, 9), gait = num(A.gait, 0) * TAU;
    const road = (d, y, alt) => { const q = K.roadPt(ctx, s, wx0 - d, y, alt); return q ? [q[0], q[1], q[2]] : [(y - 405) * 0.75, d * 0.42 - num(alt, 0) * (1 + d / 400), 1 + d / 330]; };
    for (let i = 0; i < n; i++) {   // the rest: every one with a clock and a will of its own
      const q = R[i], w = TAU / PER[i], o = { p: q.p, a: q.a + 0.07 * Math.sin(t * w + i * 2), v: q.v, op: q.op, s: q.s, fl: Math.cos(q.a) < 0 ? -1 : 1, b: q.b, w: q.w || 1, col: q.col || NECK, over: q.over, t0: 0.035, t1: 0.2, sway: 1, bob: 2.6 * Math.sin(gait * 2 - i) };
      const f = fract(t / (PER[i] * 2.1) + i * 0.37); if (i % 3 === 0) { const g = f < 0.4 ? bump(f / 0.4) : 0; o.op = 0.3 + 0.65 * g + (g > 0.3 ? 0.16 * Math.sin(t * 31) : 0); o.a += 0.05 * Math.sin(t * 27) * g; }   // it growls
      else if (i % 3 === 1) { const g = f < 0.34 ? bump(f / 0.34) : 0; if (g > 0.05) { o.op = g; o.shut = g > 0.45; o.a -= 0.2 * g; o.up = 5 * g; } }       // it yawns
      else if (f < 0.36) { o.v = 'f'; o.a = 0.16 * Math.sin(t * 2.4); o.op = 0; }                                                                       // it looks at you
      T.push(o);
    }
    const all = (fn) => { for (let i = 0; i < n; i++) fn(T[i], i); }, set = (i, q) => Object.assign(T[i], { sway: 0.4, bob: 0, shut: 0 }, q);
    if (A.M === 'hit') { const h = clamp(1 - A.T / 0.35, 0, 1), sd = num(A.hitS, 1) || 1; all((o, i) => { o.p = o.p.map((q, j) => { const u = j / (o.p.length - 1); return [q[0] + sd * 16 * h * u, q[1] - 7 * h * u * u]; }); o.a -= 0.45 * h * (Math.cos(o.a) < 0 ? -1 : 1); o.op = 0.9 * h; o.shut = h > 0.3; o.t0 = 0.01; o.t1 = 0.05; void i; }); return T; }
    if (A.M === 'clash' || A.M === 'roar' || s.scene === 'enrage' && num(s.sceneT, 0) > num(s.sceneCfg && s.sceneCfg.roarAt, 1.2)) { const c = A.M === 'clash' ? 1 : 0.9 + 0.1 * Math.sin(t * 30); all((o, i) => { const e = o.p.length - 1; o.p = o.p.map((q, j) => [q[0] * (1 + 0.12 * j / e), q[1] - (i === 5 ? 10 : 9) * j / e]); o.op = 1; o.shut = 0; o.a -= (o.v === 'f' ? 0 : Math.cos(o.a) < 0 ? -0.34 : 0.34) * c; o.t0 = 0.015; o.t1 = 0.1; o.a += 0.05 * Math.sin(t * 40 + i); }); }
    if (A.M === 'broken') {   // every chin on the road
      const end = num(s.broken01, 0) > 0 && num(s.broken01, 0) < 0.17, br = Math.sin(t * 2.6), L = [{ p: [[-4, -26], [-22, -36], [-37, -26], [-43, -8], [-50, 1]], a: PI - 0.1, v: 's' }, { p: [[5, -26], [17, -44], [29, -34], [27, -12], [20, 3]], a: 0.2, v: 'f' }, { p: [[7, -24], [24, -30], [40, -24], [46, -9], [53, -2]], a: 0.12, v: 's' }, { p: [[-6, -26], [-28, -26], [-46, -30], [-60, -20], [-68, -9]], a: PI - 0.14, v: 's' }, { p: [[7, -24], [30, -20], [44, -30], [62, -26], [69, -12]], a: 0.16, v: 's' }, { p: [[-7, -25], [-16, -30], [-26, -20], [-26, -4], [-20, 7]], a: -0.2, v: 'f', over: 1 }];
      if (!end) all((o, i) => { const q = L[i], y = i === num(M.nod, 0) ? 9 * bump(fract(t / 1.7)) : 0; set(i, { p: q.p.map((z, j) => [z[0], z[1] - (j < 4 ? br * 1.4 * Math.sin(i + j) : 0) - (j > 2 ? y * (j - 2) / 2 : 0)]), a: q.a - (q.v === 'f' ? 0.02 : 0.05 * y * Math.cos(q.a)) + 0.08 * Math.sin(t * 2.2 + i), v: q.v, op: 0, shut: 1, over: q.over || i === 1, t0: 0.03, t1: 0.16, sway: 0 }); }); return T;
    }
    if (!N.move) { M.side = 0; return T; }
    const mv = N.move, act = part === 's' || part === 'c' || part === 'f', idx = num(s.hitI, 0) - (part === 'f' && /:windup$/.test(A.M || '') ? 1 : 0), late = part === 'r' ? num(s.attackT, 0) : 0;
    if (mv === 'lap_snap') {   // they rear up behind her, higher and higher, then all snap shut in her lap at once
      if (part === 'w') { const u = ease(clamp(tel * 1.02, 0, 1)), tr = 1.4 * clamp((tel - 0.7) / 0.3, 0, 1);
        const W = [[[-4, -30], [-22, -48], [-37, -70], [-34, -96], [-25, -111]], [[3, -31], [9, -58], [15, -84], [9, -108], [1, -123]], [[6, -29], [25, -46], [38, -68], [37, -94], [29, -109]], [[-6, -30], [-30, -38], [-50, -54], [-58, -78], [-52, -95]], [[7, -28], [33, -34], [52, -50], [60, -74], [54, -91]], [[-7, -29], [-26, -24], [-44, -26], [-60, -38], [-58, -55]]];
        all((o, i) => { const k = lerp(1, 0.86, u); set(i, { p: mixP(o.p, W[i].map((q, j) => [q[0] + tr * Math.sin(t * 41 + i * 2), q[1], lerp(1, k, j / 4)]), u), a: lerp(o.v === 'f' ? o.a : 0, [0.24, 0, -0.24, 0.3, -0.3, 0.2][i], u), v: 'f', op: lerp(0.1, 1, u), s: o.s, t0: 0.02, t1: 0.1 }); }); return T; }
      if (act) { const AN = [-1.08, 0.06, 1.08, -0.56, 0.56, -0.02], RR = [98, 92, 98, 112, 112, 128], down = since < 0.05 ? 0 : 1;
        all((o, i) => { const wait = i > 2 ? 0.07 : 0, on = since >= wait, th = AN[i], e = road(Math.cos(th) * RR[i], wy0 + Math.sin(th) * RR[i], 9), sd = th < -0.03 ? -1 : 1; if (!on && part !== 's') { o.v = 'f'; o.op = 1; o.p = o.p.map((q) => [q[0] * 1.1, q[1] - 14]); return; }
          const x = e[0], y = e[1]; set(i, { p: i === 1 || i === 5 ? [[8 * sd, -30, 1], [(i === 5 ? -1 : 1) * 19, -50, 1.1], [(i === 5 ? -1 : 1) * 23 + x * 0.3, lerp(-40, y, 0.35), lerp(1, e[2], 0.5)], [x + (i === 5 ? -7 : 7), y - 24 * e[2], e[2]], [x, y - 7 * e[2], e[2]]] : [[5 * sd, -30, 1], [x * 0.42, -62, 1.1], [x * 0.82, lerp(-62, y, 0.3), lerp(1, e[2], 0.6)], [x * 1.02, y - 25 * e[2], e[2]], [x, y - 7 * e[2], e[2]]], a: -0.18 * sd, v: 'f', op: down && since - wait > 0.05 ? 0.1 : 0.8, s: o.s * 1.02, over: 1, hit: 1, wait, t0: 0.004, t1: 0.012, sway: 0, sort: y }); }); return T; }
    } else if (mv === 'tail_slap') {   // the lowest neck coils far back to her right, then sweeps the road once all the way round
      const z = six ? 4 : 2;
      if (part === 'w') { const u = ease(tel), tr = clamp((tel - 0.7) / 0.3, 0, 1); all((o, i) => { if (i === z) { set(i, { p: mixP(o.p, [[7, -28], [27, -14, 1.02], [47, -7, 1.03], [62, -20, 0.97], [56, -40, 0.92], [38, -43, 0.9]], u), a: lerp(o.a, -3.3, u) + 0.04 * Math.sin(t * 36) * tr, v: 's', op: 0.2 + 0.3 * u, t0: 0.02, t1: 0.09, over: 1 }); } else { o.p = o.p.map((q, j) => [q[0] - 9 * u * j / 4 * (i === 5 ? 0 : 1), q[1] - 3 * u * j / 4]); o.a += 0.1 * u; o.t1 = 0.12; } }); return T; }
      if (act) { const R0 = 172, J = [], e0 = part === 's' ? -0.045 : since, th = sweepAt; for (let j = 0; j <= 7; j++) { const r = lerp(12, R0, j / 7), a = th(e0 - 0.008 * j), q = road(Math.cos(a) * r, wy0 + Math.sin(a) * r, lerp(26, 8, Math.min(1, j / 3))); J.push(j ? q : [6 * Math.sin(a), -27, 1]); }
        const a1 = th(e0 - 0.056), e = J[7], d = J[6], fr = Math.abs(a1) < 1; all((o, i) => { if (i === z) set(i, { J, a: fr ? 0.35 : Math.atan2(e[1] - d[1], e[0] - d[0]), v: fr ? 'f' : 's', op: 0.7, s: o.s, over: Math.cos(a1) > -0.35, t0: 0.004, t1: 0.004, sway: 0, sort: 999, sweep: a1, whip: 1 }); else { o.p = o.p.map((q, j) => [q[0] * 0.96, q[1] - 6 * j / 4]); o.op = 0.9; } }); return T; }
    } else if (mv === 'long_necks') {
      const S = [[[-4, -30], [-25, -44, 1], [-38, -72, 0.95], [-36, -100, 0.88], [-20, -105, 0.84]], [[3, -31], [16, -56, 1], [24, -88, 0.92], [15, -114, 0.86], [1, -112, 0.82]], [[7, -28], [29, -38, 1], [42, -66, 0.95], [40, -96, 0.88], [24, -101, 0.84]], [[-6, -31], [-31, -41, 1], [-55, -58, 0.98], [-63, -80, 0.92], [-48, -86, 0.88]], [[7, -30], [33, -39, 1], [57, -52, 0.98], [66, -76, 0.92], [51, -83, 0.88]], [[-7, -31], [-24, -34, 1], [-44, -39, 0.98], [-56, -52, 0.94], [-43, -60, 0.92]]];   // the three low ones lift off the road: the green place at her feet is what counts now
      if (part === 'w') { const u = lerp(tel, ease(tel), 0.4), tr = 1.3 * clamp((tel - 0.72) / 0.28, 0, 1); all((o, i) => set(i, { p: mixP(o.p, S[i].map((q, j) => [q[0] + tr * Math.sin(t * 43 + i * 1.7) * j / 4, q[1] + 2.5 * u, q[2]]), u), a: lerp(o.v === 'f' ? o.a : 0, [0.16, 0, -0.16, 0.2, -0.2, 0.1][i], u), v: 'f', op: tel > 0.72 ? 0.5 : 0, s: o.s, t0: 0.02, t1: 0.1, sway: 0.5 })); return T; }
      if (act) { const E = [[-66, 200], [34, 224], [70, 194], [-124, 174], [124, 174], [-30, 238]], up = [84, 118, 88, 70, 70, 104];
        if (part === 's' || since < 0.02 || !M.him) { const d = wx0 - num(s.runX, wx0 - 150), y = num(s.runY, wy0) - wy0, r = num((s.art || NIL).right, 0); M.him = { d, y, got: r ? r === 2 : Math.hypot(d, y) > 124 }; }   // whoever stands too far away is bitten: two pairs of jaws shut on HIM. At her feet all of them go past him
        const him = M.him.got && M.him.d > 40; all((o, i) => { const at = him && (i === 0 || i === 2), [dy, d] = at ? [M.him.y + (i ? 34 : -34), M.him.d - 3] : E[i], y = (u) => wy0 + dy * (1 - Math.pow(1 - u, 1.7)), P = [[3 * Math.sign(dy), -30, 1], road(d * 0.26, y(0.2), 28 + up[i] * 0.62), road(d * 0.52, y(0.55), up[i] + 14), road(d * 0.8, y(0.9), at ? 74 : up[i] * 0.62), road(d, y(1), at ? 34 : 12)]; let sp0 = 7; for (let j = 0; j <= 7; j++) if (j / 7 * d > wx0 - num(s.runX, wx0 - 150)) { sp0 = j; break; }
          set(i, { p: P, a: -0.1 * Math.sign(dy), v: 'f', op: since > 0.045 && part !== 's' ? 0.1 : 1, s: o.s * (d > 210 ? 0.8 : 0.9), over: 1, hit: 1, t0: 0.004, t1: 0.01, sway: 0, sort: d, post: part === 's' ? 9 : at ? 5 : Math.max(1, sp0 - 1) }); }); return T; }
    }
    if (knotted(s, part, mv, late)) {   // missed: two of them come home in a knot, the third has its teeth in the road, and she pulls it with both hands
        const k = clamp(num(A.lateT, 0) / 0.3, 0, 1), q = M.heave; void k;
        const KN = [{ p: [[-4, -27], [-15, -17], [-29, -13], [-43, -5], [-49, 5], [-38, 11], [-26, 3], [-29, -9], [-44, -15], [-58, -7]], a: PI - 0.24, v: 's' }, { p: [[2, -27], [-8, -9], [-22, -1], [-35, -6], [-41, -15], [-32, -22], [-22, -14], [-25, 1], [-31, 12], [-24, 17]], a: 0.22, v: 'f' }];
        const e = road(92, wy0 + 50, 5), g = [15 - 5 * q, -44 - 3 * q]; all((o, i) => {
          if (i === 0 || i === 2) { const w = KN[i === 0 ? 0 : 1], j0 = 1.1 * Math.sin(t * 9 + i) * (0.4 + q); set(i, { p: w.p.map((z, j) => [z[0] + (j > 3 ? j0 : 0), z[1] + (j > 3 ? 0.6 * Math.sin(t * 11 + j) : 0)]), a: w.a + 0.1 * Math.sin(t * 5 + i), v: w.v, op: i ? 0 : 0.4, shut: 1, over: 1, knot: 1, t0: 0.02, t1: 0.05, sway: 0, sort: i ? 2 : 1, s: o.s * 0.92, w: 0.86 }); }
          else if (i === 1) set(i, { p: [[4, -30, 1], [9 - 4 * q, -39, 1], [g[0], g[1], 1.02], [lerp(g[0], e[0], 0.5), lerp(g[1], e[1], 0.5) + 11 * (1 - q) - 3 * q, 1.05], [e[0] - 3, e[1] - 6 * e[2], e[2]]], a: 0.5 + 0.1 * q, v: 's', op: 0.4, shut: q > 0.5, over: 1, t0: 0.006, t1: 0.02, sway: 0, sort: 3, stuck: 1 });
          else { const L = i === 3 ? { p: [[-6, -28], [-30, -26], [-50, -20], [-66, -10], [-74, 0]], a: PI - 0.08, v: 's' } : i === 4 ? { p: [[7, -26], [32, -26], [52, -22], [66, -10], [73, -1]], a: 0.1, v: 's' } : { p: [[-7, -27], [-24, -34], [-44, -36], [-60, -30], [-66, -26]], a: PI - 0.3, v: 's' }; set(i, { p: L.p, a: L.a, v: L.v, op: 0, shut: 1, over: i === 3 || i === 4, sort: 0, t0: 0.02, t1: 0.08, sway: 0.3 }); }
        }); return T;
    }
    if (mv === 'three_bites_down') {
      const ord = six ? [3, 1, 4] : [0, 2, 1], z = ord[((idx % 3) + 3) % 3], sd = z === 0 || z === 3 ? -1 : z === 1 ? 0.35 : 1, next = part === 'w' ? z : -1;
      if (part === 'w') { const u = ease(clamp(tel * 1.02, 0, 1)), tr = 1.5 * clamp((tel - 0.66) / 0.34, 0, 1), W = [[7 * sd, -30], [30 * sd, -52, 1], [38 * sd, -86, 0.94], [22 * sd, -114, 0.88], [4 * sd, -119, 0.85]]; all((o, i) => { if (i === next) set(i, { p: mixP(o.p, W.map((q, j) => [q[0] + tr * Math.sin(t * 44) * j / 4, q[1] - 5 * u * j / 4, q[2]]), u), a: 0.12 * sd, v: 'f', op: lerp(0.1, 1, u), t0: 0.015, t1: 0.08, over: 1 }); else { o.p = o.p.map((q, j) => [q[0] * (1 + 0.1 * u), q[1] + (i === 5 ? 0 : 9) * u * j / 4]); o.t1 = 0.13; } }); return T; }
      if (act && since > 0.24 && part !== 's') { T[z].over = since < 0.4 ? 1 : 0; T[z].t1 = 0.14; return T; }   // it has bitten: home it goes, while she calls the next one
      if (act) { const run = ease(clamp(since / 0.13, 0, 1)), d = lerp(138, 194, run), P = [[7 * sd, -30, 1], road(d * 0.24, wy0 + 26 * sd, 62), road(d * 0.52, wy0 + 24 * sd, 56), road(d * 0.8, wy0 + 9 * sd, 32), road(d, wy0, 11)]; let sp0 = 7; for (let j = 0; j <= 7; j++) if (j / 7 * d > wx0 - num(s.runX, wx0 - 150)) { sp0 = j; break; }
        all((o, i) => { if (i === z) set(i, { p: P, a: -0.08 * sd, v: 'f', op: since > 0.1 ? 0.1 : 0.9, over: 1, hit: 1, t0: 0.004, t1: 0.01, sway: 0, sort: 99, post: part === 's' ? 9 : Math.max(1, sp0 - 1) }); else o.op = Math.max(o.op, 0.6); }); return T; }
    }
    if (part === 'r') all((o, i) => { o.t0 = 0.05; o.t1 = 0.22; if (late < 0.7 && mv !== 'long_necks') { o.a += 0.16 * Math.sin(t * 34 + i) * (1 - late / 0.7); } });   // they shake the dust off
    return T;
  }
  const turn = (a, b, u) => { let d = b - a; while (d > PI) d -= TAU; while (d < -PI) d += TAU; return a + d * u; };
  const WAITS = [0, 0.07, 0.13, 0.035, 0.1, 0.15];   // how long each head waits before it turns
  /** One step of all chains towards what they want. */
  function live(ctx, N, D, s, A, v, M, T) {
    const dt = clamp(A.dt, 0, 0.05), first = A.first || !M.on, hx = v.dx + v.tw * 32, hy = v.dy; if (first) { M.x = hx; M.y = hy; M.on = 1; } const e = 1 - Math.exp(-dt / 0.09); M.x += (hx - M.x) * e; M.y += (hy - M.y) * e; const lx = clamp(hx - M.x, -9, 9), ly = clamp(hy - M.y, -9, 9);
    T.forEach((o, i) => {
      let n = M.N[i]; const S = o.J || K.along(o.p, 7), m = o.p ? o.p.length - 1 : 7, kAt = (j) => { if (o.J) return o.J[j][2]; const u = j / 7 * m, a = Math.min(m - 1, Math.floor(u)); return lerp(num(o.p[a][2], 1), num(o.p[a + 1][2], 1), u - a); };
      if (!n || first) { n = M.N[i] = { J: [], a: o.a, op: o.op, s: o.s, v: o.v, sm: null }; for (let j = 0; j <= 7; j++) n.J.push([S[j][0], S[j][1], kAt(j)]); }
      n.last = [n.J[7][0], n.J[7][1], n.J[7][2]];
      for (let j = 0; j <= 7; j++) {
        const u = j / 7, w = TAU / PER[i], sw = num(o.sway, 1), f = 1 - Math.exp(-dt / Math.max(0.001, lerp(o.t0, o.t1, u))), x = S[j][0] + sw * (Math.sin(A.t * w + i * 2.1 - j * 0.55) * 3.4 * u) - lx * 1.1 * u * (o.whip ? 0 : 1), y = S[j][1] + sw * Math.cos(A.t * w * 1.3 + i - j * 0.5) * 1.8 * u + num(o.bob, 0) * u - num(o.up, 0) * u * u - ly * 0.8 * u;
        n.J[j][0] += (x - n.J[j][0]) * f; n.J[j][1] += (y - n.J[j][1]) * f; n.J[j][2] += (kAt(j) - n.J[j][2]) * f;
      }
      const g = 1 - Math.exp(-dt / Math.max(0.012, o.t1 * 0.6)); n.op += (o.op - n.op) * (1 - Math.exp(-dt / 0.03)); n.s = o.s;
      if (n.v === o.v) n.tq = null; else {   // a head turns by way of the half-turned picture, one after the other within 0.2 s; a bite waits for nobody
        const to = (w) => { if (w === 'f') n.a = clamp(turn(0, n.fl < 0 ? n.a - PI : n.a, 1), -0.7, 0.7); else if (n.v === 'f') { n.fl = Math.cos(o.a) < 0 ? -1 : 1; n.a = turn(0, o.a, 1) + clamp(n.a, -0.4, 0.4); if (w === 'q') { const z = n.fl < 0 ? PI : 0; n.a = z + 0.5 * turn(0, n.a - z, 1); } } n.v = w; };
        if (o.hit || o.whip || first) { to(o.v); n.tq = null; } else if (n.v !== 'q') { if (n.tq == null) n.tq = A.t + WAITS[i]; if (A.t >= n.tq || A.t < n.tq - 1) { to('q'); n.tq = A.t + 0.06; } } else if (n.tq == null || A.t >= n.tq || A.t < n.tq - 1) { to(o.v); n.tq = null; }
      }
      n.shut = o.shut; n.o = o; if (n.v !== o.v && !(n.v === 'q' && o.v === 's')) return;
      n.a = turn(n.a, o.a, g); if (o.v === 's') { const c = Math.cos(n.a); if (c < -0.12) n.fl = -1; else if (c > 0.12) n.fl = 1; else if (!n.fl) n.fl = o.fl || 1; }
    });
  }
  const pen = (N) => { const vl = String(N.mode)[0] === 't'; PEN.col = vl ? (h) => K.ftCol(N, lit(h)) : (h) => K.ftCol(N, h); PEN.far = N.far; PEN.ps = N.ps; PEN.rim = null; return PEN; };
  /** Neck i as it is now: its band (geometry) and where its head sits; from: only from this joint on. */
  function neckOf(M, i, from) {
    const n = M.N[i], o = n.o; if (o.hide) return null; const gr = i > 2 ? num(M.grow[i - 3], 1) : 1; if (gr <= 0.02) return null; let J = n.J; const w = o.w || 1, b = o.b || 1;
    if (gr < 1) { const r = J[0]; J = J.map((q) => [lerp(r[0], q[0], gr), lerp(r[1], q[1], gr), q[2]]); } let len = 0; for (let j = 1; j <= 7; j++) len += Math.hypot(J[j][0] - J[j - 1][0], J[j][1] - J[j - 1][1]) / ((J[j][2] + J[j - 1][2]) / 2);
    const thin = clamp(Math.pow(78 / Math.max(40, len), 0.34), 0.66, 1.06) * w, e = J[7], k = e[2] * n.s * (gr < 1 ? clamp(0.35 + 0.65 * gr + 0.14 * bump(gr), 0, 1.15) : 1), q = { fl: b, col: o.col, from: from || 0 };
    return { n, o, e, k, i, g: o.knot ? bandGeo(K.along(J.map((z) => [z[0], z[1]]), 12).map((z) => [z[0], z[1], 1]), 6.2 * thin, 5.2 * thin, q) : bandGeo(J, 6.6 * thin, 5.3 * thin, q) };
  }
  /** What the heads of the necks Z look like now, before anything is drawn: their pictures and steps; their ears go to their necks. */
  function ready(ctx, N, A, Z) {
    const m = ctx.getTransform(), lean = m.a * m.d - m.b * m.c > 0 ? Math.atan2(m.b, m.a) : 0, live = SC.on || N.flash > 0.01;
    for (const z of Z) {
      const { n, o, e, k, i } = z; z.q = { v: n.v, fl: n.fl || 1, op: n.op, shut: n.shut, col: o.col }; z.ear = 0.16 * Math.sin(A.t * (5 + i) + i * 2) + 0.35 * clamp((n.last[1] - n.J[7][1]) * 0.05, -1, 1); z.whip = Math.abs(n.a - num(n.a0, n.a)) / Math.max(0.008, A.dt || 0.016) > 2.6 || n.v === 'q'; n.a0 = n.a;
      if (n.sv !== n.v + n.fl) { n.sv = n.v + n.fl; n.st = {}; } if (!live && z.g) headSet(n.st, lean, e[0], e[1], n.a, k, z.q, z.ear, z.whip, z.g.ears = []);
    }
  }
  /** The heads of the necks Z, when the necks are painted.
   * SPEED: a picture that lies dot on dot costs a fifth of one that is drawn a little larger or smaller. While a head keeps its size (most of a fight) it therefore has pictures of just that size (in steps of
   * 2.5 per cent) and is put on whole dots; while it grows or shrinks it is scaled from the nearest size as before. */
  function heads(ctx, N, A, Z) {
    if (SC.on || N.flash > 0.01) { for (const { n, e, k, q, ear } of Z) headAt(putLive(ctx, N), e[0], e[1], n.a, k, q, ear); return; } const m = ctx.getTransform(), ps = Math.hypot(m.a, m.b), pl = Math.hypot(m.c, m.d); let plain = false;
    for (const { n, e, k, whip, g } of Z) { if (!g) continue;
      const S = n.st, want = ps * k, l = Math.log(want) * 40, rest = S.rest = Math.abs(l - num(S.l, 99)) < 0.02 ? num(S.rest, 0) + 1 : 0, still = rest > 6; if (S.z == null || Math.abs(l - S.z) > 0.7) S.z = Math.round(l); S.l = l; const b = sharp(want), P = turned(S.name, round48(S.b), S.my, still ? Math.round(Math.exp(S.z / 40) * 1e3) / 1e3 : b, b, N.mode, whip);
      if (!P) { if (plain) { ctx.setTransform(m); plain = false; } putLive(ctx, N)(S.name, e[0], e[1], n.a, k, S.my, 1); continue; } const X = m.a * e[0] + m.c * e[1] + m.e, Y = m.b * e[0] + m.d * e[1] + m.f; if (!plain) { ctx.setTransform(1, 0, 0, 1, 0, 0); plain = true; }
      if (still) ctx.drawImage(P.cv, Math.round(X + P.x0 * P.b), Math.round(Y + P.y0 * P.b)); else ctx.drawImage(P.cv, X + P.x0 * want, Y + P.y0 * pl * k, P.w * want, P.h * pl * k);
    } if (plain) ctx.setTransform(m);
  }
  /** Draws neck i; from: only from this joint on. */
  function draw(ctx, N, A, M, i, from, bare) { const z = neckOf(M, i, from); if (!z) return; const Z = [z]; if (!bare) ready(ctx, N, A, Z); if (z.g) paint(ctx, [z.g], pen(N)); if (!bare) heads(ctx, N, A, Z); }
  /** The necks behind her: they fan out and do not cross, so they are one drawing. */
  function drawAll(ctx, N, A, M, L) { const Z = L.map((i) => neckOf(M, i)).filter(Boolean).reverse(), g = Z.map((z) => { if (z.g && Z.length > 3 && z.i < 3) { z.g.plain = 1; z.g.cap = null; } return z.g; }).filter(Boolean), back = g.filter((q) => q.plain), front = g.filter((q) => !q.plain); ready(ctx, N, A, Z); if (back.length) paint(ctx, back, pen(N)); if (front.length) paint(ctx, front, pen(N)); heads(ctx, N, A, Z); }

  /* The pictures of her heads are made one a frame while she is still ahead on the road (core calls prepareBoss some 200 m before): her first frames would have to make eighteen of them at once. */
  const QUEUE = [];
  if (G.ART.prepareBoss && G.ART.drawRunner && typeof document !== 'undefined') {
    const run = G.ART.drawRunner, old = G.ART.prepareBoss, plan = (b) => {
      const L = {}, add = (n, u, my) => { u = round48(u); L[n + '@' + u + my] = () => turned(n, u, my, b, b, 't'); }, one = (n) => { L[n] = () => take(n, b, 't'); }; for (const n of ['scy_s1', 'scy_s2', 'scy_f0', 'scy_f1', 'scy_q0', 'scy_q1', 'scy_q0n', 'scy_q1n']) one(n);
      [REST, REST6].forEach((R) => R.forEach((q) => { const z = q.col === NEW ? 'n' : '', f = Math.cos(q.a) < 0 ? -1 : 1, side = q.v === 's', u = Math.round(q.a / STEP); for (const d of [0, -1, 1]) { for (const o of side ? [1, 2] : [0, 1]) add('scy_' + (side ? 's' : 'f') + o + z, u + d, side ? f : 1); } }));
      for (const n in L) QUEUE.push(L[n]); };
    G.ART.prepareBoss = function (id) { const r = old.apply(this, arguments); if (id === 'scylla' && !QUEUE.length) try { let k = 1.2; if (G.CAM && G.CAM.project) k = num(G.CAM.project(160 + num(((G.DATA.SCENES || {}).catchup || {}).to, 230), 405, 0, {}).k, 1.2); const gc = document.getElementById('game'), dpr = gc && gc.clientWidth > 0 ? clamp(gc.width / gc.clientWidth, 0.5, 3) : 1, px = 0.87 * k * num(G.DATA.BOSSES.scylla.footScale, 1.7) * dpr; plan(Math.round(Math.pow(2, Math.ceil(2 * Math.log2(clamp(px / 1.08, 0.25, 4) * 4) - 1e-6) / 2) / 4 * 1e4) / 1e4); } catch (e) { /* they are made when they are needed */ } return r; };
    G.ART.drawRunner = function () { const f = QUEUE.shift(); if (f) try { f(); } catch (e) { QUEUE.length = 0; } return run.apply(this, arguments); };
  }

  // ------------------------------------------------------------------ her poses
  const PF = { r: null }, LG = {
    wide: legs(3, [-4, -25, -15.6, -19, -20.6, -3.6], [5.4, -25, 16.4, -17.4, 14.6, -2.8]), low: legs(6, [-4.6, -25, -17, -18, -18.6, -2.8], [4.8, -25, 17, -17, 21, -2.8]), lunge: legs(4, [-4.8, -25, -14.6, -21, -13, -5], [4.8, -25, 14, -15, 24.6, -4.6, 0.4]), brace: legs(5, [-4.8, -25, -9.6, -12, -21.6, -2.6], [4.8, -25, 17.6, -19, 22.6, -3.4])
  };
  const FIGS = {
    run: (k) => { const a = Math.sin(k / 16 * TAU); return { fight: 1, bend: 0.03 * a - 0.03, headTilt: 0.08 - 0.03 * a, by: 0, F: { dx: -1.2, lx: -0.2, ly: 0.3, lid: 0.66, brow: 1.2, lash: 1, mouth: 'tight' } }; },
    rest: ['cast', 0, { fight: 1, legPts: LG.wide, by: 3, bend: -0.12, headTilt: 0.2, F: { dx: -1.4, lx: -0.2, ly: 0.3, lid: 0.66, brow: 1.2, lash: 1, mouth: 'tight' } }],
    low: ['strike', 4, { fight: 1, legPts: LG.low, by: 6, bend: -0.08, headTilt: 0.12, F: { dx: -0.8, ly: 0.4, lid: 0.72, brow: 1.4, lash: 1, mouth: 'snarl' } }], step: ['strike', 5, { fight: 1, legPts: LG.lunge, by: 4, bend: 0.06, F: { dx: 0, ly: 0.5, lid: 0.6, brow: 1.3, lash: 1, mouth: 'shout' } }],
    wide: ['strike', 5, { fight: 1, legPts: LG.wide, by: 3, bend: 0.06, F: { dx: 0.4, lid: 0.6, brow: 1.2, lash: 1, mouth: 'snarl' } }], air: ['jump', 2, { fight: 1, by: 0, F: { lid: 0.5, brow: 1, lash: 1, mouth: 'shout' } }],
    reel: ['hurt', 0, { fight: 1, legPose: 'lift', headTilt: -0.2, bend: 0.1, F: { shut: 1, brow: 0, mouth: 'shout' } }], reel2: ['hurt', 1, { fight: 1, legPose: 'plant', headTilt: -0.08, F: { lid: 0.8, brow: 1.4, lash: 1, mouth: 'snarl' } }],
    knee: ['kneel', 0, { fight: 1, legPts: { '-1': [-5, -25, -15.4, -26.4, -15.6, -11.6, 0, true, 1.1], '1': [4.8, -25, 12, -12.4, 25, -11.6, 0.35, false] }, by: 9, drop: false, headDrop: 4, headTilt: 0.16, bend: -0.05, F: { shut: 1, brow: -0.6, mouth: 'o' } }], up: ['kneel', 1, { fight: 1, F: { lid: 0.7, brow: 1.2, lash: 1, mouth: 'snarl' } }], knock: ['knock', 0, { fight: 1, F: { lid: 0.6, brow: 1.3, lash: 1, mouth: 'snarl' } }],
    call: ['pose', 1, { fight: 1, legPts: LG.lunge, by: 4, bend: 0.1, headTilt: -0.14, headDrop: -1, F: { dx: 0.6, ly: 0.3, lid: 0.6, brow: 1.3, lash: 1, mouth: 'shout' } }], dash: ['dash', 0, { fight: 1, F: { lid: 0.6, brow: 1, lash: 1, mouth: 'snarl' } }],
    scy_up: ['pose', 1, { fight: 1, legPts: LG.wide, by: 1, bend: -0.1, headTilt: 0.04, headDrop: -1.6, F: { dx: 0, ly: 0.5, lid: 0.7, brow: 1.4, lash: 1, mouth: 'snarl' } }], scy_slam: ['strike', 5, { fight: 1, legPts: LG.low, by: 6, bend: 0.08, headDrop: 2, F: { dx: 0, ly: 0.8, lid: 0.66, brow: 1.4, lash: 1, mouth: 'shout' } }],
    scy_left: ['strike', 5, { fight: 1, legPts: LG.brace, by: 5, bend: -0.16, headTilt: 0.16, F: { dx: 1.4, lx: 0.5, lid: 0.7, brow: 1.4, lash: 1, mouth: 'snarl' } }], scy_right: ['strike', 5, { fight: 1, legPts: LG.lunge, by: 4, bend: 0.14, headTilt: -0.12, F: { dx: -1.6, lx: -0.6, lid: 0.6, brow: 1.3, lash: 1, mouth: 'shout' } }],
    scy_pull0: ['strike', 4, { fight: 1, legPts: LG.brace, by: 5, bend: -0.1, headTilt: 0.02, F: { dx: 1.6, lx: 0.6, ly: 0.9, lid: 0.5, brow: 0.4, lash: 1, mouth: 'snarl' } }], scy_pull1: ['strike', 4, { fight: 1, legPts: LG.brace, by: 6, bend: -0.26, headTilt: -0.12, headDrop: -1, F: { shut: 1, brow: 1.4, mouth: 'snarl' } }],
    scy_belt: ['strike', 4, { fight: 1, legPts: LG.low, by: 6, bend: 0.02, headDrop: 4.6, headTilt: 0.06, F: { shut: 1, brow: 1.4, mouth: 'snarl' } }],
    // how she joins, and the betrayal
    scy_sit: ['kneel', 0, { fight: 1, legPts: { '-1': [-5, -25, -15, -25.6, -7.4, -18.6, 0, false], '1': [4.8, -25, 13.6, -29, 9.6, -17, 0.4, true, 1.1] }, by: 15, drop: false, headDrop: 3, headTilt: 0.12, F: { dx: -1, lx: -0.4, ly: 0.9, lid: 0.8, brow: -0.6, lash: 1, mouth: 'tight' } }],
    scy_side: ['kneel', 0, { fight: 1, legPts: { '-1': [-5, -25, -15, -25.6, -7.4, -18.6, 0, false], '1': [4.8, -25, 13.6, -29, 9.6, -17, 0.4, true, 1.1] }, by: 15, drop: false, headDrop: 1, headTilt: -0.1, F: { dx: 1.8, lx: 0.9, lid: 0.76, brow: 0.8, upR: 1.6, lash: 1, mouth: 'tight' } }],
    scy_stand: ['cast', 0, { fight: 1, legPose: 'plant', by: 0, headTilt: 0.1, F: { dx: -0.6, lid: 0.5, brow: 0.2, upL: 1, lash: 1, mouth: 'smirk', mside: -1 } }], scy_offer: ['cast', 0, { fight: 1, legPose: 'plant', by: 0, bend: 0.1, headTilt: 0.12, F: { dx: 0.8, lx: 0.5, lid: 0.5, brow: 0, upR: 1, lash: 1, mouth: 'smirk' } }],
    scy_away: ['cast', 0, { fight: 1, legPose: 'plant', by: 0, bend: -0.06, headTilt: -0.12, F: { dx: 2, lx: 0.9, lid: 0.75, brow: 0.6, lash: 1, mouth: 'tight' } }]
  };
  const T1 = (s) => ease(clamp(num(s.telegraph, 0), 0, 1)), side3 = (s, A) => { const i = ((num(s.hitI, 0) - (A && A.part === 'f' && /:windup$/.test(A.M || '') ? 1 : 0)) % 3 + 3) % 3; return i === 0 ? -1 : i === 1 ? 1 : 0; };
  const PULL = (A) => { const q = num(mem(A).heave, 0); return PF.r ? { hx: 12 - 5 * q, hy: -41 - 3 * q, hz: 0.2, ox: 17 - 5 * q, oy: -47 - 3 * q, tw: -0.03 - 0.07 * q, dx: -1 - 4 * q, dy: 1, sq: 1 - 0.03 * q, q: 0 } : null; };   // she heaves at the neck that is stuck
  const MOVES = {
    lap_snap: { fs: 0.2, slam: 38, fig: { w: 'scy_up', s: 'scy_up', c: 'scy_slam', f: 'scy_slam', get r() { return PF.r; } }, w: (s) => { const u = T1(s); return { hx: -24 - 3 * u, hy: -48 - 27 * u, ox: 22 + 4 * u, oy: -46 - 28 * u, sq: 1 + 0.05 * u, dy: -1.5 * u, q: 1, tw: 0 }; }, s: { hx: -14, hy: -60, ox: 14, oy: -60, sq: 1.02, q: 1 }, c: { hx: -19, hy: -22, hz: 0.7, ox: 19, oy: -22, oz: 0.7, sq: 0.88, dy: 3, q: 1 }, f: { hx: -21, hy: -24, hz: 0.5, ox: 21, oy: -24, oz: 0.5, sq: 0.92, dy: 2, q: 1 }, r: (s, A) => PULL(A) || { hx: -25, hy: -36, ox: 18, oy: -30, sq: 0.97 } },
    tail_slap: { fs: 0.24, fig: { w: 'scy_left', s: 'scy_left', c: 'scy_right', f: 'scy_right' }, w: (s) => { const u = T1(s); return { hx: lerp(-24, 3, u), hy: -44 + 6 * u, hz: 0.3, ox: 20 + 9 * u, oy: -38 - 8 * u, tw: 0.04 + 0.1 * u, dx: 4 * u, sq: 1 - 0.07 * u, q: 1 }; }, s: { hx: -4, hy: -48, hz: 0.6, ox: 22, oy: -46, tw: 0.02, q: 1 }, c: { hx: -30, hy: -46, ox: -8, oy: -38, oz: 0.6, tw: -0.13, dx: -5, dy: 2, sq: 1.02, q: 1 }, f: { hx: -31, hy: -50, ox: -10, oy: -40, oz: 0.4, tw: -0.15, dx: -6, dy: 1, q: 1 }, r: { hx: -26, hy: -38, ox: 17, oy: -30, sq: 0.97 } },
    long_necks: { fs: 0.1, slam: 30, fig: { w: 'low', s: 'low', c: 'step', f: 'step', get r() { return PF.r; } }, w: (s) => { const u = T1(s); return { hx: -22 - 7 * u, hy: -44 + 12 * u, ox: 21 + 7 * u, oy: -42 + 11 * u, sq: 1 - 0.1 * u, dy: 1 + 2 * u, dx: 0, tw: 0, q: 0 }; }, s: { hx: -14, hy: -44, hz: 0.6, ox: 14, oy: -44, oz: 0.6, sq: 1.02, q: 1 }, c: { hx: -10, hy: -42, hz: 1, ox: 10, oy: -42, oz: 1, sq: 1.06, dy: 5, q: 1 }, f: { hx: -13, hy: -40, hz: 0.9, ox: 13, oy: -40, oz: 0.9, sq: 1.04, dy: 4, q: 1 },
      r: (s, A) => PULL(A) || { hx: -26, hy: -44, ox: 18, oy: -36, sq: 1, q: 0 } },
    three_bites_down: { fs: 0.18, fig: { w: 'scy_up', s: 'step', c: 'step', f: 'step' }, w: (s) => { const u = T1(s), d = side3(s); return d < 0 ? { hx: -25 - 3 * u, hy: -48 - 28 * u, ox: 18, oy: -34, tw: 0.05 * u, sq: 1 + 0.04 * u, q: 1 } : d > 0 ? { hx: -23, hy: -40, ox: 24 + 3 * u, oy: -48 - 28 * u, tw: -0.05 * u, sq: 1 + 0.04 * u, q: 1 } : { hx: -22, hy: -48 - 30 * u, ox: 21, oy: -48 - 30 * u, sq: 1 + 0.05 * u, q: 1 }; },
      s: { hx: -12, hy: -50, hz: 0.6, ox: 12, oy: -50, oz: 0.6, q: 1 }, c: (s, A) => { const d = side3(s, A); return d < 0 ? { hx: -6, hy: -38, hz: 1, ox: 21, oy: -38, tw: 0.08, dx: 2, dy: 4, sq: 1.05, q: 1 } : d > 0 ? { hx: -24, hy: -42, ox: 6, oy: -38, oz: 1, tw: -0.08, dx: -2, dy: 4, sq: 1.05, q: 1 } : { hx: -9, hy: -38, hz: 1, ox: 9, oy: -38, oz: 1, dy: 5, sq: 1.06, q: 1 }; },
      f: (s, A) => { const d = side3(s, A); return d < 0 ? { hx: -7, hy: -34, hz: 0.9, ox: 21, oy: -36, tw: 0.08, dy: 3, q: 1 } : d > 0 ? { hx: -24, hy: -40, ox: 7, oy: -34, oz: 0.9, tw: -0.08, dy: 3, q: 1 } : { hx: -10, hy: -34, hz: 0.9, ox: 10, oy: -34, oz: 0.9, dy: 4, q: 1 }; }, r: { hx: -25, hy: -38, ox: 17, oy: -31, sq: 0.97 } },
    scy_scene: { fig: { get c() { return SC.fig; } }, c: () => SC.v }
  };
  const PAL = { water: '#A9CFC8' };
  /** Drops thrown up from (x, y): u 0..1 their life, n of them, r how far. */
  function splash(ctx, N, x, y, r, u, n, sd) {
    if (!(u > 0 && u < 1)) return; ctx.beginPath(); for (let i = 0; i < n; i++) { const a = -PI * (0.08 + 0.84 * (i + 0.5) / n) + 0.3 * (hash(sd + i) - 0.5), l = r * (0.55 + 0.6 * hash(sd * 1.7 + i * 3.1)), px = x + Math.cos(a) * l * u, py = y + Math.sin(a) * l * u * 1.35 + r * 1.25 * u * u, q = r * 0.13 * (1 - u * 0.75) * (0.7 + 0.6 * hash(i * 5.3 + sd)); ctx.moveTo(px + q, py); circ(ctx, px, py, q); } inkFill(ctx, '#EAFBF7', 3); void N;
  }
  /** Foam in lumps along points [x, y, r]. */
  function foam(ctx, N, L) { ctx.beginPath(); for (const q of L) { ctx.moveTo(q[0] + q[2], q[1]); circ(ctx, q[0], q[1], q[2]); } inkFill(ctx, '#EAFBF7', 4.4); ctx.beginPath(); for (const q of L) { ctx.moveTo(q[0] + q[2] * 0.9, q[1] + q[2] * 0.4); ctx.arc(q[0], q[1] + q[2] * 0.08, q[2] * 0.86, 0.2, PI - 0.5); } ctx.fillStyle = PAL.water; ctx.fill(); void N; }
  /** The blur of a head that has just shot from a to b: wide where it is now, thin where it came from. */
function smear(ctx, N, a, b, w, u) {
    if (N.calm || u >= 1) return; const p = (q) => { const e = 1 - q; return [e * e * a[0] + 2 * e * q * (a[0] * 0.35 + b[0] * 0.65) + q * q * b[0], e * e * a[1] + 2 * e * q * (Math.min(a[1], b[1]) * 0.8 + b[1] * 0.2) + q * q * b[1]]; }; ctx.save(); ctx.beginPath();
    for (const z of [-0.8, 0, 0.8]) { const L = []; for (let i = 0; i <= 4; i++) { const q = lerp(0.5 + 0.3 * u + 0.06 * Math.abs(z), 0.94, i / 4), c = p(q); L.push([c[0] + z * w * 1.1, c[1], 0.4 + w * 0.3 * (i / 4) * (1 - 0.5 * u)]); } K.rigBand(ctx, L, 1, 0, 0); } inkFill(ctx, '#FFFFFF', 2.6); ctx.restore();
  }
  let PEND = null, seenP = false;   // PEND: what lies over the hero, drawn right after him; seenP: that worked the last time (then those heads are not drawn twice)
  const ROW = {
    rest: { hx: -27, hy: -44, wr: 0, ox: 13, oy: -27, step: 1.7, q: 0 }, figs: FIGS, moves: MOVES, live: 1, off() { }, put() { },
    under(ctx, N, D, s, A, v, W, O) {
      const M = mem(A); PEND = null; if (N.pose && N.pose.F && N.pose.F.shut) { const b = K.ftBody(D.rageRow ? 'scylla_six' : 'scylla', N.fig, N.b, N.mode); if (b && b.extra) b.extra.eyes = null; }   // no light through shut lids
      if (N.part !== 'r') { M.rT = 0; } else M.rT = num(M.rT, 0) + A.dt; A.lateT = M.rT;
      const T = SC.on && SC.T ? SC.T(ctx, N, A, D) : stoop(wants(ctx, N, D, s, A, v, M)); live(ctx, N, D, s, A, v, M, T); if (N.part === 'w') M.from = M.N.map((n) => [n.J[7][0], n.J[7][1]]);
      if (s.scene === 'enrage' && D.rageRow) for (let i = 0; i < 3; i++) M.grow[i] = growAt(s, i); else M.grow[0] = M.grow[1] = M.grow[2] = SC.on && SC.grow != null ? SC.grow : 1;
      ctx.lineJoin = 'round'; CUR = N; if (SC.on || A.M === 'broken') { for (let i = T.length - 1; i >= 0; i--) if (!T[i].over) draw(ctx, N, A, M, i); } else drawAll(ctx, N, A, M, T.map((o, i) => (o.over ? -1 : i)).filter((i) => i >= 0));
      if (O && num(v.ou, 0) < 0) O[0] = 0; void W;
    },
    over(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), T = M.N.map((n) => n.o), since = num(A.since, 9), act = N.part === 's' || N.part === 'c' || N.part === 'f', L = []; if (v.q > 0.5) { K.ftPut(ctx, N, 'scy_hand', W[0], W[1], Math.atan2(W[1] + 42, W[0] + 9) + (v.hz > 0.6 ? 0.5 : 0), 1); ctx.save(); ctx.translate(O[0], O[1]); ctx.rotate(Math.atan2(O[1] + 42, O[0] - 9)); ctx.scale(1, -1); K.ftPut(ctx, N, 'scy_hand', 0, 0, 0, 1); ctx.restore(); }
      T.forEach((o, i) => { if (o && o.over && i < M.N.length) L.push(i); }); if (!L.length) return; L.sort((a, b) => num(T[a].sort, 0) - num(T[b].sort, 0));
      if (N.move === 'tail_slap' && act && since < 0.34) wake(ctx, N, s, since);
      if (act && M.from && since < 0.05 && N.part !== 's' && N.move !== 'tail_slap') for (const i of L) if (T[i].hit && M.from[i]) smear(ctx, N, M.from[i], M.N[i].J[7], 9 * M.N[i].J[7][2], since / 0.05);
      ctx.lineJoin = 'round'; let post = null; for (const i of L) { draw(ctx, N, A, M, i, 0, seenP && T[i].post != null && T[i].post < 6); if (T[i].post != null && T[i].post < 6) (post || (post = [])).push([i, T[i].post]); }
      if (T.some((o, i) => o && o.over && !o.knot && !o.stuck)) K.ftPut(ctx, N, 'scy_belt', 0, 0, 0, 1);
      if (T[1] && T[1].stuck) { const bd = num(M.heave, 0) > 0.45 ? -0.26 : -0.1; K.ftPut(ctx, N, 'scy_belt', -27 * Math.sin(bd), 1, bd, 1); const n = M.N[1], g = [n.J[3], n.J[2]], a = Math.atan2(n.J[4][1] - n.J[2][1], n.J[4][0] - n.J[2][0]); K.ftPut(ctx, N, 'scy_fist', lerp(n.J[2][0], n.J[1][0], 0.35), lerp(n.J[2][1], n.J[1][1], 0.35), a, 1); K.ftPut(ctx, N, 'scy_fist', g[0][0] * 0.35 + n.J[2][0] * 0.65, g[0][1] * 0.35 + n.J[2][1] * 0.65, a, 1); const e = n.J[7], h = num(M.heave, 0); if (!N.calm) K.mtDust(ctx, e[0] + 2, e[1] + 6, 12, fract(A.t * 1.6), 3, 5); foam(ctx, N, [[e[0] - 8, e[1] + 6, 3 + h], [e[0], e[1] + 8, 4], [e[0] + 9, e[1] + 6.6, 3.2 + h]]); }
      if (act && (N.part === 'c' || N.part === 'f') && since < 0.4 && !N.calm) for (const i of L) { if (!T[i].hit || seenP && T[i].post != null && T[i].post < 6) continue; const e = M.N[i].J[7], k = e[2], w = num(T[i].wait, 0); if (since < w) continue; const u = (since - w) / 0.4; splash(ctx, N, e[0], e[1] + 9 * k, (L.length > 4 ? 20 : 27) * k, u, L.length > 4 ? 4 : 6, i * 7 + 3); }
      if (post) { seenP = false; const m = ctx.getTransform(), N2 = Object.assign({}, N, { head: null, eyes: null }); PEND = { ctx, m, run: (c) => { for (const [i, from] of post) draw(c, N2, A, M, i, from); if (since < 0.4 && !N2.calm) for (const [i] of post) { const e = M.N[i].J[7], k = e[2]; splash(c, N2, e[0], e[1] + 9 * k, (post.length > 4 ? 20 : 27) * k, since / 0.4, post.length > 4 ? 4 : 6, i * 7 + 3); } } }; }
    }
  };
  /** The road where the neck has just swept: water thrown out in a curve behind its head. */
  function wake(ctx, N, s, since) {
    const wx0 = num(s.roadX, 0), wy0 = num(s.roadY, 405), h = sweepAt(since - 0.05), t = sweepAt(since - 0.13), n = 9, O = [], I = [], fade = clamp((0.34 - since) / 0.12, 0, 1); if (Math.abs(h - t) < 0.05) return;
    for (let i = 0; i <= n; i++) { const e = i / n, a = lerp(t, h, e), w = 26 * Math.sin(PI * Math.pow(e, 0.7)) + 1, q = K.roadPt(ctx, s, wx0 - Math.cos(a) * (174 + w), wy0 + Math.sin(a) * (174 + w), 0), p = K.roadPt(ctx, s, wx0 - Math.cos(a) * 170, wy0 + Math.sin(a) * 170, 0); if (!q || !p) return; O.push(q); I.push(p); }
    ctx.save(); ctx.globalAlpha *= fade; ctx.beginPath(); O.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); for (let i = n; i >= 0; i--) ctx.lineTo(I[i][0], I[i][1]); ctx.closePath(); inkFill(ctx, FOAM, 3); ctx.restore();
  }
  PC.scy_fist = [{ x0: -7, y0: -7.6, w: 14, h: 15.4 }, (c) => K.grip(c, 0, 0, 4.4, K.TOON.scylla.skin, 0, 1)];
  const growAt = (s, i) => { const t = num(s.sceneT, 0) - ROAR0(s) - i * 0.27; return t <= 0 ? 0 : t >= 0.28 ? 1 : 1 - Math.pow(1 - t / 0.28, 2.2); }, ROAR0 = (s) => num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) + 0.15;   // the row of six comes at 0.15 s after the roar
  FT.scylla = ROW; FT.scylla_six = Object.assign({}, ROW);
  { const run0 = G.ART.drawRunner; G.ART.drawRunner = function (ctx, id, x, y, s) {
    const r = run0.apply(this, arguments), p = PEND; if (p && p.ctx === ctx && s && !s.exact && !s.ghost && s.view !== 'front') { PEND = null; seenP = true; ctx.save(); ctx.setTransform(p.m); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; try { p.run(ctx); } catch (err) { K.report(err); } ctx.restore(); } return r; }; }
  /* What the engine does not know: she holds her belt while the new heads push out, and heaves at the neck that is stuck. */
  { const aim0 = RIG.afoot.aim; RIG.afoot.aim = function (s, A, Q) {
    if (s.fid === 'scylla' || s.fid === 'scylla_six') { const M = mem(A), l = num(s.attackT, 0), pd = num((s.art || NIL).paid, 0); if (knotted(s, s.duelPose === 'recover' || /:recover/.test(A.M || '') ? 'r' : '', /^long_necks/.test(A.M || '') ? 'long_necks' : '', l)) { const u = num(M.rT, 0) / 0.46, f = fract(u), last = pd > 0 ? pd > 0.8 : l > 0.74; M.heave = u < 0.3 ? 0 : last ? 1 : f < 0.45 ? ease(f / 0.45) : f < 0.62 ? 1 : 1 - ease((f - 0.62) / 0.38); PF.r = M.heave > 0.45 ? 'scy_pull1' : 'scy_pull0'; } else { M.heave = 0; PF.r = null; } }
    aim0.call(this, s, A, Q); if (s.fid !== 'scylla' && s.fid !== 'scylla_six') return;
    if (s.scene === 'enrage' && num(s.sceneT, 0) < num(s.sceneCfg && s.sceneCfg.roarAt, 1.2) + 0.1) { const z = Math.sin(A.t * 38) * clamp(num(s.sceneT, 0) * 2, 0, 1) * A.slow; A.fig = 'scy_belt'; Q.fast = true; Object.assign(Q, { hx: -9 + 0.7 * z, hy: -30, hz: 0.3, ox: 9 + 0.7 * z, oy: -30, oz: 0.3, tw: 0.03 * z, dx: z, dy: 2, sq: 0.94 + 0.012 * z, q: 0 }); }
    else if (A.M === 'roar' || s.scene === 'enrage' && A.fig === 'call') { Object.assign(Q, { hx: -27, hy: -66, ox: 26, oy: -65, q: 1 }); Q.hy += 1.5 * Math.sin(A.t * 13); Q.oy += 1.5 * Math.cos(A.t * 13); }
  }; }

  // ------------------------------------------------------------------ scenes on foot: how she joins, and the betrayal
  const mixv = (a, b, u) => { const q = {}; for (const k in b) q[k] = lerp(num(a[k], 0), b[k], u); return q; };
  const FREE = { move: null, part: null }, STAND = { hx: -25, hy: -40, ox: 22, oy: -36, sq: 1, tw: 0, dx: 0, dy: 0 };
  /** Her necks as they are when nothing happens, for a scene to change. */
  const calm = (ctx, A, D, M, s) => wants(ctx, FREE, D, s, { t: A.t, gait: 0, M: '', T: 1 }, {}, M);
  const lay = (o, p, a, v, q) => Object.assign(o, { p, a, v, op: 0, shut: 0, sway: 0.3, bob: 0, t0: 0.03, t1: 0.12, fl: Math.cos(a) < 0 ? -1 : 1 }, q);
  /** Paints what fn draws, tinted to the pale gold of those who have joined you: k 0..1. */
  let GC = null;
  function gild(ctx, k, fn) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { fn(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(200 * z)), H = Math.min(1200, Math.ceil(180 * z));
    if (!GC || GC.width < W || GC.height < H) { GC = document.createElement('canvas'); GC.width = W; GC.height = H; } const g = GC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 26 * z); fn(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.6 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(GC, 0, 0, W, H, -W / 2, -(H - 26 * z), W, H); ctx.restore();
  }
  K.gildRunner = K.gildRunner || gild;
  const fake = (Z, s, run) => { const F = Z.s || (Z.s = { uid: 83, view: 'front' }); F.t = num(s.t, 0); F.attack = run ? null : 'scy_scene'; F.duelPose = run ? null : 'active'; F.attackT = run ? 0 : 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = num(s.sceneT, 0); F.reduced = s.reduced; F.speed = run ? num(s.speed, 300) : 0; F.lean = 0; F.art = null; return F; };
  /** The heads droop. One lays its snout on her shoulder. She pushes it off and gets up. */
  function sceneJoin(ctx, x, y, s) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), Z = s._scy || (s._scy = {}), ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1), thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; ctx.save(); ctx.translate(x, y); SC.on = true; SC.grow = 1 - ease(seg(st, 0.2, 0.55));
    if (up > 0) { const a = Math.sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
    const br = Math.sin(t * 6), SIT = { hx: -21, hy: -7, ox: 19, oy: -7, sq: 1 + 0.015 * br, tw: 0.03, dx: 0, dy: 0 }, push = ease(seg(st, 0.92, 1.02)), off = ease(seg(st, 1.04, 1.14)), rise = ease(seg(st, 1.2, 1.4));
    if (st < 0.26) { SC.fig = 'reel'; SC.v = { hx: -29, hy: -56, ox: 27, oy: -58, tw: -0.14 * (1 - st / 0.26), sq: 1.02, dy: -4 * bump(st / 0.26) }; }
    else if (st < 0.86) { const u = ease(seg(st, 0.26, 0.42)); SC.fig = 'scy_sit'; SC.v = mixv({ hx: -26, hy: -36, ox: 25, oy: -36, sq: 0.88, tw: -0.03, dx: 0, dy: -4 }, SIT, u); }
    else if (st < 1.2) { SC.fig = 'scy_side'; SC.v = mixv(SIT, { hx: -21, hy: -7, ox: 17 + 11 * off, oy: -40 - 6 * off, oz: 0.8, sq: 1, tw: -0.03 - 0.05 * off }, push); }   // off with you
    else { SC.fig = rise < 0.5 ? 'up' : 'scy_stand'; SC.v = mixv({ hx: -22, hy: -20, ox: 24, oy: -34, sq: 0.94, tw: 0.03 }, STAND, rise); }
    SC.T = (c, N, A, D) => {
      const M = mem(A), T = calm(c, A, D, M, s), nod = 2.5 * Math.sin(t * 5); M.sit = st; if (st < 0.24) { T.forEach((o, i) => { if (i < 3) lay(o, o.p.map((q, j) => [q[0] * 1.08, q[1] - 12 * j / 4]), i === 1 ? 0.1 : i ? -0.9 : PI + 0.9, i === 1 ? 'f' : 's', { op: 1, shut: 1, t0: 0.01, t1: 0.05 }); }); return T; }
      const S = REST; for (let i = 0; i < 3; i++) if (T[i].p !== S[i].p && st > 1.2) lay(T[i], S[i].p, S[i].a, S[i].v, { op: S[i].op * 0.5, b: S[i].b, sway: 0.8, t1: 0.16 });   // back to three, and up again
      if (st > 1.2) return T;
      lay(T[0], [[-5, -14], [-22, -26], [-38, -22], [-46, -9], [-55, -2]], PI - 0.1, 's', { shut: 1, over: 1, sort: 1, b: 1 });
      if (st < 0.5) lay(T[1], [[4, -14], [16, -40], [30, -52], [38, -40], [38, -22]], 0.3, 'f', { shut: 1 });
      else if (off < 0.35) lay(T[1], [[4, -14], [22, -26], [36, -44], [37, -58 + nod * 0.4], [30, -61 + nod * 0.4]], PI - 0.5, 's', { shut: st < 0.92, op: 0, b: -1, over: 1, sort: 3, s: 0.92, t0: 0.05, t1: 0.1 });   // its chin on her shoulder
      else lay(T[1], [[4, -14], [24, -22], [42, -34], [52, -52], [58, -62]], -0.7, 's', { op: 0.6, b: -1, over: 1, sort: 3, s: 0.94, t0: 0.01, t1: 0.05 });
      lay(T[2], [[7, -13], [24, -20], [38, -14], [43, -4], [49, 4]], 0.16, 's', { shut: 1, over: 1, sort: 2, b: -1 }); return T;
    };
    const F = fake(Z, s, false); K.footShadow(ctx, 1.1, 1); gild(ctx, up, (c) => K.ftFigure(c, 'scylla_six', F, 1, thr, num(s.flash, 0))); if (st > 0.3 && st < 0.66) K.mtDust(ctx, 0, 3, 22, (st - 0.3) / 0.36, 5, 4); SC.on = false; SC.grow = null; SC.T = null; ctx.restore();
  }
  /* The betrayal. She holds a hand out; then she looks the other way, and one head after the other looks over her shoulder. At the blow all three take him together (kill_necks). */
  const LOOKS = [0.08, 0.3, 0.52], BACKH0 = 0.74;   // when each head looks up after the turn; when the necks are home again after the blow
  function sceneBetray(ctx, x, y, s, old) {
    const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, st = num(s.sceneT, 0), t = num(s.t, 0), hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9), run1 = hand + 0.35, Z = s._scb || (s._scb = {}), mir = num(s.dirX, 1) > 0 ? -1 : 1;
    if (st >= hit + BACKH0 + 0.12) { old.call(G.ART, ctx, 'scylla', x, y, s); return; }
    const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(x - 2200, y - 2400, 4400, 4200); ctx.globalAlpha = ga; }
    const thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1), run = st < run1, w = Math.sin(t * 5); ctx.save(); ctx.translate(x, y); ctx.scale(mir, 1); SC.on = !run; SC.grow = null;
    const OFFER = { hx: -23, hy: -33, ox: 32, oy: -42 + 1.2 * w - (st > take ? 3 * Math.sin(seg(st, take, take + 0.3) * PI) : 0), sq: 1, tw: 0.02, dx: 0, dy: 0 }, FOLD = { hx: 9, hy: -40, hz: 0.7, ox: -8, oy: -37, oz: 0.8, sq: 1, tw: -0.02, dx: 0, dy: 0 }, NAIL = { hx: -9, hy: -38, hz: 0.6, ox: 17, oy: -55 + 1.2 * Math.sin(t * 7), oz: 0.4, sq: 1, tw: -0.03, dx: 0, dy: 0 };
    if (st < turn) { SC.fig = 'scy_offer'; SC.v = mixv(STAND, OFFER, ease(seg(st, run1, run1 + 0.25))); } else if (st < hit + 0.1) { SC.fig = 'scy_away'; SC.v = mixv(OFFER, FOLD, ease(seg(st, turn, turn + 0.2))); } else { SC.fig = 'scy_away'; SC.v = mixv(FOLD, NAIL, ease(seg(st, hit + 0.1, hit + 0.28))); }   // nothing to do with me
    const q = Z.at || [60, 0], gx = clamp(Math.abs(q[0]), 26, 90), gy = clamp(-q[1], -60, 90);
    SC.T = (c, N, A, D) => {
      SC.N = Object.assign(SC.N || {}, N, { head: null, eyes: null }); const M = mem(A), T = calm(c, A, D, M, s); T.length = Math.min(3, T.length);
      if (st < turn) { T.forEach((o, i) => { if (i === 2) lay(o, [[7, -28], [22, -30], [34, -44], [38, -62], [42, -72]], 0.1 + 0.06 * Math.sin(t * 3), 's', { op: 0, b: -1, sway: 0.7 }); }); return T; }
      if (st >= hit - 0.02 && st < hit + BACKH0) { for (const o of T) o.hide = 1; return T; }
      if (st >= hit) return T;
      const pull = ease(seg(st, hit - 0.2, hit - 0.04)), W = [[[-4, -30], [-17, -46], [-22, -68], [-8, -86], [9, -88]], [[2, -31], [13, -50], [17, -76], [18, -94], [27, -104]], [[7, -28], [24, -28], [38, -38], [38, -55], [44, -66]]], AA = [0.12, 0.24, 0.1];
      T.forEach((o, i) => { const j = [2, 0, 1][i], u = ease(seg(st, turn + LOOKS[j], turn + LOOKS[j] + 0.16)); if (u <= 0) { o.op = 0; return; } const tr = seg(st, hit - 0.35, hit - 0.1) * 0.8; lay(o, mixP(o.p, W[i].map((z, k) => [z[0] - 9 * pull * k / 4 + tr * Math.sin(t * 43 + i * 2) * k / 4, z[1] - 5 * pull * k / 4]), u), AA[i] + 0.05 * Math.sin(t * 4 + i), 's', { op: lerp(0.05, 0.95, seg(st, hit - 0.5 + j * 0.06, hit - 0.12)), b: i === 2 ? -1 : 1, sway: 0.4, t0: 0.02, t1: 0.07, fl: 1 }); }); void gx; void gy; return T;
    };
    if (num(s.alt, 0) > 2) { SC.on = true; SC.fig = 'air'; SC.v = { hx: -26, hy: -54, ox: 27, oy: -58, sq: 1.05 }; SC.T = null; }
    const F = fake(Z, s, run && !(num(s.alt, 0) > 2)); if (num(s.alt, 0) > 2) { F.attack = 'scy_scene'; F.duelPose = 'active'; } K.footShadow(ctx, 1, 0); K.ftFigure(ctx, 'scylla', F, 1, thr, num(s.flash, 0)); SC.on = false; SC.T = null; ctx.restore();
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'scylla' || !s || (s.scene !== 'join' && s.scene !== 'betray') || (s.scene === 'betray' && s.reduced)) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { if (s.scene === 'join') sceneJoin(ctx, x, y, s); else sceneBetray(ctx, x, y, s, old); } catch (e) { K.report(e); } SC.on = false; SC.T = null; ctx.restore(); ctx.globalAlpha = ga; }; }
  /* The Necks: one pair of jaws has him by the hood, one by the arm, one by the boot. They lift him off the road and shake him like a rag; then they let go, he comes down on his seat and stays there. All of it stays inside the picture. */
  const LIFT = 50, GO = 0.6, held = (v, away) => { const u = ease(clamp(v / 0.24, 0, 1)), f = clamp((v - GO) / 0.2, 0, 1), out = 30 * num(away, 1), sw = v < GO ? Math.sin(clamp(v - 0.14, 0, 9) * 25) * clamp((v - 0.14) / 0.1, 0, 1) : 0; return { x: out * u + 7 * sw, h: v < GO ? LIFT * u : LIFT * (1 - f * f), sw, down: v - GO - 0.2 }; };
  K.KILL_X.kill_necks = {
    before(v) { return v > -0.75 ? { anim: 'kneel', animT: 0.6, view: v > -0.3 ? 'front' : 'back', dx: v > -0.3 ? Math.sin(v * 66) * 1.1 : 0 } : {}; },   // you look up; then you look at us
    victim(v, o, away, V) {
      const q = held(v, away); V.anim = 'hurt'; V.animT = fract(v * 6) < 0.5 ? 0 : 0.6; V.view = 'front'; V.sil = v < 0.04 ? 1 : 0; V.rot = 0.16 * q.sw; V.dx = q.x - 60 * Math.sin(V.rot); V.dy = -q.h + 60 * (Math.cos(V.rot) - 1);
      if (q.down > 0) { const b = Math.exp(-q.down * 9) * Math.cos(q.down * 26); V.anim = 'jump'; V.animT = 0.5; V.rot = 0.07 * Math.sin(q.down * 6) * Math.exp(-q.down * 1.2); V.dx = q.x; V.dy = 11; V.sy = 1 - 0.24 * b; V.sx = 1 + 0.16 * b; }   // on the seat of his trousers
    },
    draw(ctx, layer, x, y, v, s) {
      if (s.reduced || v < -0.02 || v > 1.5) return; const k = num(s.scale, 1), away = num(s.away, 0) || (num(s.rx, 60) > 0 ? -1 : 1); ctx.translate(x, y); ctx.scale(k, k); const q = held(v, away), rx = num(s.rx, 60), ry = num(s.ry, 0), rk = num(s.rk, 1), sg = rx > q.x ? -1 : 1;
      if (layer === 'back') { if (q.down > 0 && q.down < 0.45) K.mtDust(ctx, q.x, 3, 34, q.down / 0.45, 7, 3); return; }
      if (v < BACKH0 + 0.02 && SC.N) {
        const N = SC.N, out = v < GO ? ease(clamp(v / 0.05, 0, 1)) : 1 - ease(clamp((v - GO) / (BACKH0 - GO + 0.02), 0, 1)), a0 = 0.16 * q.sw, at = (u, w) => [q.x - 60 * Math.sin(a0) + u * Math.cos(a0) - w * Math.sin(a0), -q.h + 60 * (Math.cos(a0) - 1) + u * Math.sin(a0) + w * Math.cos(a0)], root = [rx, ry - 29 * rk], hk = 0.88; ctx.lineJoin = 'round';
        // [the place his teeth hold, which way the head points, how the neck goes there]
        const E = [[[-sg * 10, -9], -0.12, (r, e) => [[lerp(r[0], e[0], 0.34), r[1] + 24], [lerp(r[0], e[0], 0.72), Math.max(r[1], e[1]) + 9]]], [[-sg * 27, -33], 0.1, (r, e) => [[lerp(r[0], e[0], 0.4), lerp(r[1], e[1], 0.3) + 5], [lerp(r[0], e[0], 0.75), lerp(r[1], e[1], 0.8) - 3]]], [[-sg * 5, -77], 0.86, (r, e) => [[r[0] + sg * 25 * rk, r[1] - 26 * rk], [r[0] + sg * 30 * rk, r[1] - 62 * rk], [lerp(r[0], e[0], 0.66), e[1] - 21]]]];
        E.forEach((g, i) => {
          const b = at(g[0][0], g[0][1]), an = sg > 0 ? g[1] : PI - g[1], c = Math.cos(an), n = Math.sin(an), r = [root[0] + (i - 1) * 5 * rk, root[1]], tip = [b[0] - c * 18 * hk, b[1] - n * 18 * hk], home = [r[0] + sg * 20 * rk, r[1] - (6 + 22 * i) * rk], e = [lerp(home[0], tip[0], out), lerp(home[1], tip[1], out)], J = K.along([r].concat(g[2](r, e), [[e[0] - c * 7, e[1] - n * 7], e]), 7).map((z, j) => [z[0], z[1], lerp(rk, hk, j / 7)]);
          band(ctx, J, 6, 4.8, { fl: sg > 0 ? 1 : -1 }, pen(N)); headAt(putLive(ctx, N), e[0], e[1], an + 0.12 * q.sw, hk, { v: 's', fl: sg, op: v < GO ? (v < 0.03 ? 0.9 : 0.42) : 0.7, shut: 0 }, 0.2 * q.sw);
        });
      }
      if (v >= 0 && v < 0.16) { ctx.save(); ctx.globalAlpha *= 1 - v / 0.16; K.killBurst(ctx, 0, -50 - q.h, 30 + 90 * v, 1 - v / 0.16, '#FFF3C4', v); ctx.restore(); }
      if (q.down > 0.02) { ctx.beginPath(); const u = q.down; for (let i = 0; i < 3; i++) { const a = u * 5 + i * TAU / 3, r = 5.2 * clamp(u * 8, 0, 1) * (0.8 + 0.2 * Math.sin(a)); star5(ctx, q.x + 19 * Math.cos(a), -74 + 5.5 * Math.sin(a), r, r * 0.45); } inkFill(ctx, '#FFD23F', 2.6); }   // he sees stars
    }
  };
  K.BETRAY_POSE.scylla = ['cast', 0, 'cast', 0];

  // ------------------------------------------------------------------ as a hero: the necks on her back are live while she attacks or is hit
  K.FINISH.scylla = [{ sy: 0.92, tilt: -0.1, w: { a: 2.5, e: 0.7 }, o: { a: 2.5, e: 0.7 }, legs: 'crouch' }, { sy: 1.08, w: { a: 1.75, e: 0.1 }, o: { a: 1.75, e: 0.1 }, legs: 'lunge' }];
  K.ULT_POSE.scylla = [{ legs: 'crouch', sy: 0.9, tilt: 0.12, w: { a: 0.5, e: 1.6 }, o: { a: 0.5, e: 1.6 }, mouth: 'grit' }, { legs: 'crouch', sy: 0.84, lean: 0.12, w: { a: 0.7, e: 1.9 }, o: { a: 0.7, e: 1.9 }, mouth: 'grit' }, { legs: 'wide', sy: 1.08, w: { a: 1.9, e: 0.15 }, o: { a: 1.9, e: 0.15 }, mouth: 'roar', aura: 1, wind: 0.011 }, { legs: 'wide', sy: 1, tilt: 0.1, wind: 0.011, w: { a: 0.9, e: 1.5 }, o: { a: 0.9, e: 1.5 }, mouth: 'smirk' }];
  X.hero('scylla', '#2E7D74', 'quick_heads'); K.BANNER.scylla = '#2E7D74';
  const HN = { far: false, mode: 'n', b: 1, ps: 1 }, OUT = [-9, -9, -9], now = () => num(X.now, 0), UPN = { t: -9 };
  const smooth1 = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  /** The three on her back while she strikes, a joint at a time later: v 0..1 they coil back towards us, 1..2 they shoot up the road, 2..3 they come home. A head that is out on the road (OUT) is drawn by its own shot. */
  const heroNecks = (c, H, A, o) => {
    const hurt = A.kind === 'hurt', far1 = A.w === 'far_bite', ph = num(A.now, 0), R = BACKN; HN.far = o.far; HN.mode = o.mode; HN.b = o.b; HN.ps = o.b; const P0 = PEN; P0.col = (h) => h; P0.far = o.far; P0.rim = o.rim > 0 ? 'rgba(255,255,255,0.92)' : null; P0.rimW = num(o.rim, 0); c.lineJoin = 'round';
    for (const i of [1, 0, 2]) {
      const b0 = K.along(R[i], 7), sd = [-1, 0.25, 1][i], q = BACKH[i], bites = !far1 || i === 1, lead = far1 ? 0 : i * 0.12, J = []; if (Math.abs(ph - OUT[i]) < 0.03) continue; let sh = 0, co = 0;
      for (let j = 0; j <= 7; j++) {
        const u = j / 7, v = A.v - 0.09 * j / 7 * 2 - lead * 0.6, back = hurt ? 0 : v < 1 ? smooth1(v) : 1 - smooth1((v - 1) / 0.35), go = hurt ? 0 : (v < 1 ? 0 : v < 1.5 ? smooth1((v - 1) / 0.5) : 1 - smooth1((v - 1.9) / 0.9)) * (bites ? 1 : 0.25), fl = hurt ? bump(clamp((A.v - 0.3) / 2.6, 0, 1)) : 0; if (j === 7) { sh = go; co = back; }
        J.push([b0[j][0] + (sd * 9 * back - sd * 11 * go + 14 * sd * fl + 1.6 * Math.sin(ph * 9 + i * 2 - j * 0.6)) * u, b0[j][1] + (17 * back - 30 * go - 9 * fl) * u + 6 * back * Math.sin(u * PI) + 1.4 * Math.cos(ph * 11 + i - j * 0.5) * u, 1 + (0.16 * back - 0.2 * go) * u]);
      }
      band(c, J, num(q.w0, 5.4), num(q.w1, 4.3), { fl: q.belly || 1 }, P0); const side = q.v === 's', a = side ? turn(q.a, q.fl < 0 ? -PI / 2 - 0.35 : -PI / 2 + 0.35, Math.max(sh, 0.35 * co)) : q.a, hk = q.s * J[7][2];
      if (P0.rim) { c.beginPath(); if (side) ell(c, J[7][0] + Math.cos(a) * 7 * hk, J[7][1] + Math.sin(a) * 7 * hk, 16 * hk + P0.rimW, 11 * hk + P0.rimW, a); else circ(c, J[7][0], J[7][1] - 2 * hk, 13 * hk + P0.rimW); c.fillStyle = P0.rim; c.fill(); continue; }
      headAt(putLive(c, HN), J[7][0], J[7][1], a, q.s * J[7][2], { v: q.v, fl: q.fl || 1, op: hurt ? 0.9 : Math.max(0.2, co, sh < 0.7 ? sh * 1.3 : 0.2), shut: hurt ? 1 : 0 }, 0.16 * Math.sin(ph * 8 + i) - 0.3 * sh);
    }
  };
  heroNecks.layer = () => 1;
  K.ACT_OF.quick_heads = K.ACT_OF.nine_heads = ['cast', 'necks', 0, heroNecks]; K.ACT_OF.far_bite = ['cast', 'necks', 0, heroNecks]; K.ACT_OF.all_six = ['pulse', 'necks', 0, heroNecks]; K.ACT_OF.scy_hurt = ['hurt', 'necks', 0, heroNecks];
  /** A neck of hers out on the road, for her shots and her ultimate: from her back (x0, y0, size k0) to the throat (x1, y1, size k1), bent to the side b. q: {op, shut, seed, col, w, over: how high it rises on its way, to bite from above}. */
  function roadNeck(c, x0, y0, k0, x1, y1, k1, b, q) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, J = [], N = HN; for (let j = 0; j <= 7; j++) { const u = j / 7, w = b * Math.sin(PI * Math.pow(u, 0.8)) * (1 - 0.3 * u) + 2.4 * Math.sin(q.seed * 2 + num(q.t, 0) * 16 - j) * u * (1 - u) * 2; J.push([x0 + dx * u + nx * w, y0 + dy * u + ny * w - 4 * u * (1 - u) * num(q.over, 0), lerp(k0, k1, u)]); }
    N.far = false; N.mode = 'n'; N.ps = num(q.ps, 2); N.b = 1; while (N.b < N.ps && N.b < 5) N.b *= Math.SQRT2; PEN.col = (h) => h; PEN.far = L * 0 + k1 < 0.34; PEN.rim = null; c.lineJoin = 'round'; c.lineCap = 'round';
    const fl = J[7][0] < J[5][0] ? -1 : 1, a = Math.atan2(J[7][1] - J[6][1], J[7][0] - J[6][0]); band(c, J, 4.7 * num(q.w, 1), 4.3 * num(q.w, 1), { fl: b > 0 ? -1 : 1, col: q.col || NECK }, PEN); headAt(putLive(c, N), x1, y1, a, 0.86 * k1 * num(q.w, 1), { v: 's', fl, op: q.op, shut: q.shut, col: q.col }, -0.25);
  }
  K.scyllaNeck = roadNeck; K.scyllaOut = (i, t) => { if (i < 3) OUT[i] = t; };
  /* Her own shots: a neck runs from her back to the enemy, the jaw shuts, and it comes home. */
  { const bite = (ctx, x, y, ang, s) => {
      const L = s.lp, p = clamp(num(s.t01, num(s.t, 0) / 0.24), 0, 1), i = clamp(num(s.head, 0), 0, 5); if (!L || !L[1]) return; const H = L[0], P = L[1], shade = s.cRef && s.cRef.world && s.cRef.world.isShade, kT = L[3] ? clamp(Math.hypot(L[3][0] - L[2][0], L[3][1] - L[2][1]) / (2 * Math.max(1, num(s.hw, 14))), 0.2, 1.2) : 0.6;
      const go = 1 - Math.pow(1 - clamp(p / 0.3, 0, 1), 2.4), home = ease(clamp((p - 0.5) / 0.48, 0, 1)), f0 = go * (1 - home), f = f0 * kT / ((1 - f0) + f0 * kT), sd = i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0.3; if (!shade) K.scyllaOut(i % 3 === 0 ? 0 : i % 3 === 1 ? 2 : 1, num(s.now, now())); const k1 = lerp(1, Math.max(0.55, kT), f), x1 = lerp(H[0] + sd * 14, P[0], f), y1 = lerp(H[1] - 16, P[1], f);
      roadNeck(ctx, H[0] + sd * 6 - (shade ? 0 : 0), H[1] + 22, 1, x1, y1, k1, sd * (26 - 12 * f), { op: p < 0.3 ? 1 : p < 0.34 ? 0.5 : p < 0.7 ? 0 : 0.3, seed: i, t: num(s.t, 0), ps: num(s.px, 2), col: i > 2 ? NEW : NECK });
      if (p > 0.27 && p < 0.62) { const u = (p - 0.27) / 0.35; splash(ctx, HN, P[0], P[1] + 6 * kT, 20 * Math.max(0.6, kT), u, 5, i * 5 + 2); }
    };
    const far = (ctx, x, y, ang, s) => {
      const L = s.lp, o = clamp(num(s.reach01, 0), 0, 1); if (!L || !L[1] || o <= 0.01) return; const n = num(s.n, 0), sd = n % 2 ? 1 : -1, shade = s.cRef && s.cRef.world && s.cRef.world.isShade, kT = L[3] ? clamp(Math.hypot(L[3][0] - L[2][0], L[3][1] - L[2][1]) / Math.max(1, num(s.width, 28)), 0.18, 1.2) : clamp(1 - Math.abs(L[1][1] - L[0][1]) / 330, 0.3, 1); if (!shade) K.scyllaOut(n % 2 ? 2 : 1, num(s.now, now()));
      const yN = lerp(L[1][1], Math.min(L[1][1] - (s.prey && s.prey.isBoss ? 34 : 0), L[0][1] - 34), o);   /* a rival is drawn taller than the road says: up to his chest, where the jaws shut. Somebody right before her: the neck rises over her own head and bites down there, or nobody would see it */
      const near = clamp((100 - (L[0][1] - yN)) / 60, 0, 1);   // near = how close he stands: then the neck rises higher and the jaws come down on him
      roadNeck(ctx, L[0][0], L[0][1] + 24, 1, L[1][0], yN, lerp(1, Math.max(0.5, kT), o), sd * lerp(30, 13 + 12 * near, o), { over: 44 * near * o, op: num(s.bite01, 0) > 0.5 ? (o > 0.97 ? 0.32 : 0.12) : 1, seed: n + 1, t: num(s.t, 0), ps: num(s.px, 2), w: 1.12 });
    };
    X.PJ.quick_heads = X.PJ.nine_heads = bite; X.PJ.far_bite = far; for (const k of ['quick_heads', 'nine_heads', 'far_bite']) X.RIB[k] = 0;   // (art_weapons.js may put its own in their place)
  }
  /** All Six: six necks shoot out of her back over the road, each to its own enemy, bite three times and come home. A boss who stands alone gets them all: then they fan out and bite him from six sides, or they would lie on one another like a single neck. Where they are: s.ab.mem.heads.list (kit.js), the numbers the bites use. */
  X.UP_AB.all_six = [1, 1.62];
  X.WFX.ab_all_six = (ctx, s) => {
    const H = s.ab && s.ab.mem && s.ab.mem.heads; if (!H || !H.list) return; OUT[0] = OUT[1] = OUT[2] = OUTA.t = num(s.now, now()); const h0 = X.at3(s, s.hx - 5, s.hy, 34), n = H.list.length, L = H.list.map((h, i) => { const q = X.at3(s, h.x, h.y, num(h.alt, 60)); if (h.e && h.e.isBoss) { const m = i - (n - 1) / 2, u = num(h.out, 0); q[0] += m * 21 * h0[2] * u; q[1] -= (52 - Math.abs(m) * 15) * h0[2] * u; q[2] = Math.max(q[2], lerp(1, 0.72, u) * h0[2]); } return { h, i, q }; }).filter((e) => e.h.out > 0.01).sort((a, b) => b.h.x - a.h.x); ctx.save();
    if (X.marksN && X.marksN() > 0) ctx.globalAlpha *= 0.85; for (const { h, i, q } of L) { const m = i - (n - 1) / 2, k = Math.max(q[2], 0.3); roadNeck(ctx, h0[0] + m * 5 * h0[2], h0[1] - Math.abs(m) * 2 * h0[2], h0[2], q[0], q[1], k, m * (17 - 8 * h.out) * h0[2] * -1, { op: h.open, seed: i, t: s.age, ps: num(s.px, 2) * h0[2], w: 1.05, col: i > 2 ? NEW : NECK }); }
    ctx.restore(); if (X.marksOver) X.marksOver(ctx);   // where the boss strikes stays to be seen
  };
  const OUTA = { t: -9 };
  /* Hit, or with somebody else's weapon in her hand: her run without arms has no necks either, so they are drawn live there too. */
  { const old = G.ART.drawRunner; G.ART.drawRunner = function (ctx, id, x, y, s) {
    if (id === 'scylla' && s && s.anim === 'run' && !(s.act && s.act.hurt != null) && s.view !== 'front' && !s.exact && Math.abs(num(s.now, now()) - OUTA.t) < 0.05) { const b = s.act; s.act = WAIT; try { return old.apply(this, arguments); } finally { s.act = b; } }   // all six are out: both arms up, nothing on her back
    const a = id === 'scylla' && s && s.act; if (!a || (a.hurt == null && K.ACT_OF[a.w] && K.ACT_OF[a.w][3] === heroNecks)) return old.apply(this, arguments);
    if (a.hurt != null) { const v = 0.3 + 2.7 * num(a.hurt, 0), T = a.special ? [0.12, 0.06, 0.25] : [0.07, 0.05, 0.15]; s.act = Object.assign({}, a, { hurt: null, w: 'scy_hurt', tau: v < 1 ? (v - 1) * T[0] : v < 2 ? (v - 1) * T[1] : T[1] + (v - 2) * T[2] }); try { return old.apply(this, arguments); } finally { s.act = a; } }
    // a borrowed weapon: her necks stay as they are behind it
    const px = Math.max(1, num(s.px, 2) * Math.max(1, num(s.scale, 1))), B = OWN; B.b = 1; while (B.b < px && B.b < 5) B.b *= Math.SQRT2; B.mode = 'n'; B.far = false; RA.now = num(s.now, num(s.t, 0)); const go = (rim) => { B.rim = rim; ctx.save(); ctx.translate(x, y); heroNecks(ctx, null, RA, B); ctx.restore(); };
    if (num(s.rim, 0) > 0 && s.view !== 'front') go(num(s.rim, 0) * 0.8); const r = old.apply(this, arguments); if (s.view !== 'front') go(0); return r; }; }
  const WAIT = { special: true, w: 'all_six', tau: 0.075, hurt: null }, RA = { v: 0.3, kind: 'hurt', w: null, now: 0 }, OWN = { b: 1, mode: 'n', far: false, rim: 0 };
})(window.G);

/* ======================================================================== art_andromeda ======================================================================== */
/* ANDROMEDA and CETUS (Ocean): she on foot, on the back of the sea beast and, once she runs for you, from behind; her chain, link by link, never still; Cetus, the ketos of the vases and a whale in one: a high
 * round forehead with a blowhole, a short snout turned up, a great pleated throat, two tusks, fans for ears and gills; two great flippers and a fluke, who heaves himself along and comes up out of the road; the rock on the chain, the finisher, the joining, the ultimate.
 * Drawn after the approved picture (rivals_concept/concept_o1.js); what stands there still, moves here.
 * CH = where her hands, the rock and the chain are on the canvas (px), so that the beast, the shot and she herself draw one and the same chain. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X) return;
  const { TOON, FT, FT_PIECE, SDM, RIG, MOUNTS, KILL_X, toon, tLine, tInkLine, tc, ell, circ, smooth, celOf, dk, mix, rgba, TINK, TAU, lerp, clamp, num, ease, seg, fract, hash, ftPut, ftRope, mtDust } = K, PI = Math.PI;

  /* ============================================================ the pen (from the approved picture) */
  // ---- helpers ------------------------------------------------------------------------------------------------
  /** A smooth path through points [x, y] or [x, y, 1] (1 = a sharp corner). open: not closed. */
  function sp(cc, p, open) {
    const n = p.length, T = (i) => (open ? p[clamp(i, 0, n - 1)] : p[(i + n) % n]);
    cc.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < (open ? n - 1 : n); i++) {
      const a = T(i - 1), b = T(i), d = T(i + 1), e = T(i + 2), sx = d[0] - b[0], sy = d[1] - b[1], sl = Math.hypot(sx, sy) || 1;
      const tan = (q, u, v) => { if (q[2]) return [sx * 0.3, sy * 0.3]; const x = v[0] - u[0], y = v[1] - u[1], l = Math.hypot(x, y) || 1, m = Math.min(l / 5.4, sl * 0.42); return [x / l * m, y / l * m]; };
      const t1 = tan(b, a, d), t2 = tan(d, b, e);
      cc.bezierCurveTo(b[0] + t1[0], b[1] + t1[1], d[0] - t2[0], d[1] - t2[1], d[0], d[1]);
    }
    if (!open) cc.closePath();
  }
  const shape = (c, p, col, o) => toon(c, (cc) => sp(cc, p), col, o);
  /** Draws fn inside the shape p, then lays the ink edge (width lw) over it again, so that no line inside eats into it. */
  const inside = (c, p, fn, lw) => { c.save(); c.beginPath(); sp(c, p); c.clip(); fn(); c.restore(); tLine(c, (cc) => sp(cc, p), TINK, lw || 2.6, true); };
  const lines = (c, list, col, w) => tLine(c, (cc) => { for (const p of list) sp(cc, p, true); }, col, w, true);
  const local = (c, x, y, a, sx, sy, fn) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy == null ? sx : sy); fn(c); c.restore(); };
  /** A soft light without the additive sheen of the game's glow (which turns ink grey). */
  function glint(c, x, y, r, col) { toon(c, (cc) => { for (let i = 0; i < 4; i++) { const a = i * TAU / 4 - TAU / 4, b = a + TAU / 8; cc[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); cc.lineTo(x + Math.cos(b) * r * 0.3, y + Math.sin(b) * r * 0.3); } cc.closePath(); }, col || '#FFFFFF', { sh: 0, lw: 1.3, raw: true }); }

  /** A face with a rival's expression. P.F: {dx, dy: the face turned to the side; lx, ly: where he looks; lid 0..1; brow; lash; mouth: smirk | shout | tight | snarl; eye: colour} */
  function face(c, D, P) {
    const F = P.F || {}, dx = num(F.dx, 0), ey = -60.4 + num(F.dy, 0), lid = num(F.lid, 0.6), B = D.browCol || TINK;
    for (const sd of [-1, 1]) {
      const near = sd * dx > 0 ? 1 - Math.abs(dx) * 0.07 : 1, x = sd * 4.4 * (1 - Math.abs(dx) * 0.02) + dx, rx = 3.3 * near;
      toon(c, (cc) => ell(cc, x, ey, rx, 4, 0), '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
      c.save(); c.beginPath(); ell(c, x, ey, rx, 4, 0); c.clip();
      const px = x + num(F.lx, 0), py = ey + 0.6 + num(F.ly, 0);
      c.fillStyle = F.eye || D.eye; c.beginPath(); ell(c, px, py, 2.05, 2.4, 0); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, px, py + 0.1, 1.15); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, px - 0.8, py - 1, 0.7); c.fill();
      c.restore();
      const yi = ey - 4.6 + 5 * lid, yo = ey - 4.6 + 1.6 * lid;
      c.save(); c.beginPath(); ell(c, x, ey, rx + 0.6, 4.6, 0); c.clip(); c.beginPath(); c.moveTo(x - sd * 5, ey - 6); c.lineTo(x + sd * 5, ey - 6); c.lineTo(x + sd * 5, yo - 0.4); c.lineTo(x - sd * 5, yi + 0.4); c.closePath(); c.fillStyle = D.lidCol || D.skin; c.fill(); c.restore();
      tLine(c, (cc) => { cc.moveTo(x - sd * 3.3, yi); cc.lineTo(x + sd * (F.lash ? 4.8 : 3.9), yo - (F.lash ? 0.9 : 0)); }, TINK, 1.8, true);
      if (F.low) tLine(c, (cc) => { cc.moveTo(x - sd * 2.4, ey + 3); cc.quadraticCurveTo(x, ey + 2, x + sd * 2.8, ey + 2.4); }, TINK, 1.1, true);
      const b = num(F.brow, 0.8), up = num(sd < 0 ? F.upL : F.upR, 0);
      tLine(c, (cc) => { cc.moveTo(x - sd * 2.6, ey - 5.2 + b - up * 0.4); cc.quadraticCurveTo(x + sd * 1, ey - 6.4 - up, x + sd * 4, ey - 5.6 - b * 0.4 - up); }, B, 1.9, true);
    }
    tLine(c, (cc) => { cc.moveTo(dx * 1.3 + 0.2, -58.4); cc.quadraticCurveTo(dx * 1.3 + 1.7, -56.8, dx * 1.3 + 0.1, -56.2); }, TINK, 1.15, true);
    local(c, dx * 1.15, -53.4, 0, 1, 1, () => {
      const m = F.mouth;
      if (m === 'smirk') { const f = F.mside || 1; toon(c, (cc) => { cc.moveTo(-3.4 * f, 0.1); cc.quadraticCurveTo(0.4 * f, 0.7, 4.6 * f, -2); cc.quadraticCurveTo(3.4 * f, 2.6, 0.4 * f, 2.2); cc.quadraticCurveTo(-1.6 * f, 1.8, -3.4 * f, 0.1); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.3, raw: true }); tLine(c, (cc) => { cc.moveTo(4.2 * f, -3); cc.quadraticCurveTo(5.6 * f, -2.2, 5 * f, -0.8); }, TINK, 1.2, true); }
      else if (m === 'shout' || m === 'snarl') {
        const h = m === 'shout' ? 4.4 : 2.6, w = m === 'shout' ? 4.4 : 4.8, q = (cc) => { cc.moveTo(-w, -1.6); cc.quadraticCurveTo(0, -3.2, w, -1.6); cc.quadraticCurveTo(w * 0.9, h, 0, h); cc.quadraticCurveTo(-w * 0.9, h, -w, -1.6); cc.closePath(); };
        c.beginPath(); q(c); c.fillStyle = '#6A1626'; c.fill(); c.save(); c.clip(); c.fillStyle = '#D9596A'; c.beginPath(); ell(c, 0, h + 0.6, 2.8, 2.3, 0); c.fill(); c.fillStyle = '#FFFFFF'; c.fillRect(-w, -4, 2 * w, 3.5); if (m === 'snarl') c.fillRect(-w, h - 1.9, 2 * w, 3); c.restore(); tLine(c, q, TINK, 1.3, true);
      } else tLine(c, (cc) => { cc.moveTo(-3.2, 0.5); cc.quadraticCurveTo(0.2, 0.5, 3.4, -0.5); cc.moveTo(-3.2, 0.5); cc.lineTo(-3.8, 1.3); }, TINK, 1.5, true);
    });
  }

  /* ============================================================ small tools */
  const line = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  const inked = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = TINK; c.lineWidth = lw; c.stroke(); c.fillStyle = col; c.fill(); };
  const toC = (ctx, x, y) => { const m = ctx.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, Math.hypot(m.a, m.b)]; };
  const toL = (ctx, X0, Y0) => { const m = ctx.getTransform(), d = m.a * m.d - m.b * m.c || 1, x = X0 - m.e, y = Y0 - m.f; return [(m.d * x - m.c * y) / d, (m.a * y - m.b * x) / d]; };
  /** Round sand, foam, drops: L = [x, y, r, ...]. The ink is the same discs g larger, filled: it looks like an outline and costs a quarter of one. */
  function discs(ctx, L, col, g) { for (const [c, w] of [[TINK, g], [col, 0]]) { ctx.beginPath(); for (let i = 0; i < L.length; i += 3) { const r = L[i + 2] + w; if (L[i + 2] < 0.4) continue; ctx.moveTo(L[i] + r, L[i + 1]); ctx.arc(L[i], L[i + 1], r, 0, TAU); } ctx.fillStyle = c; ctx.fill(); } }
  /** SPEED: a small thing that keeps its shape is cheaper as two filled outlines than as a picture with empty corners. flat(path, lw) -> { o: ink, i: colour }, each [[x, y], ...]; flats(ctx, [[shape, x, y, turn, size, kx], ...], ink, colour) draws many of one colour with two fills. */
  function flat(path, lw) {
    const P = []; let x = 0, y = 0; const to = (a, b) => { const q = P[P.length - 1]; if (!q || Math.hypot(a - q[0], b - q[1]) > 0.3) P.push([a, b]); x = a; y = b; };
    path({ moveTo: to, lineTo: to, closePath() {}, quadraticCurveTo(a, b, c, d) { const X = x, Y = y; for (let i = 1; i <= 5; i++) { const u = i / 5, v = 1 - u; to(v * v * X + 2 * v * u * a + u * u * c, v * v * Y + 2 * v * u * b + u * u * d); } }, bezierCurveTo(a, b, c, d, e, f) { const X = x, Y = y; for (let i = 1; i <= 6; i++) { const u = i / 6, v = 1 - u; to(v * v * v * X + 3 * v * v * u * a + 3 * v * u * u * c + u * u * u * e, v * v * v * Y + 3 * v * v * u * b + 3 * v * u * u * d + u * u * u * f); } } });
    if (P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.3) P.pop(); let ar = 0; const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
    const sg = ar > 0 ? 1 : -1, off = (g) => P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1, n1 = [(p[1] - a[1]) / l1 * sg, -(p[0] - a[0]) / l1 * sg], n2 = [(b[1] - p[1]) / l2 * sg, -(b[0] - p[0]) / l2 * sg], k = g / Math.max(0.6, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k]; });
    return { o: off(lw / 2), i: off(-lw / 2) };
  }
  function flats(ctx, L, ink, col) {
    for (const [w, h] of [['o', ink], ['i', col]]) { ctx.beginPath(); for (const [S, x, y, a, k, kx] of L) { const c = Math.cos(a), n = Math.sin(a), sx = k * (kx || 1), P = S[w]; for (let i = 0; i < P.length; i++) { const u = P[i][0] * sx, v = P[i][1] * k, X = x + c * u - n * v, Y = y + n * u + c * v; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.closePath(); } ctx.fillStyle = h; ctx.fill(); }
  }
  /** Lines of one width as thin filled bands: bands(ctx, [[[x, y], ...], ...], width, colour). */
  function bands(ctx, L, w, col) {
    ctx.beginPath(); const h = w / 2; for (const P of L) { const n = P.length, N = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = i && i < n - 1 ? h : h * 0.6; return [-(b[1] - a[1]) / l * g, (b[0] - a[0]) / l * g]; }); for (let i = 0; i < n; i++) { const x = P[i][0] + N[i][0], y = P[i][1] + N[i][1]; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } for (let i = n - 1; i >= 0; i--) ctx.lineTo(P[i][0] - N[i][0], P[i][1] - N[i][1]); ctx.closePath(); } ctx.fillStyle = col; ctx.fill();
  }
  const mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };
  /** A wind-up that goes on through the whole warning: from pose a to pose b (b says only what changes). */
  const drawn = (a, b) => (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), o = Object.assign({}, a); for (const k in b) o[k] = lerp(num(a[k], 0), b[k], e); return o; };

  /* ============================================================ the chain */
  const NIGHT = '#23306E', IRON = '#9AA3AD', IRON_L = '#D6DDE4', IRON_D = '#7D8793', GOLD = '#F2C14E', SKIN = '#7A4A2E', SAND = '#DDBE94', SAND_L = '#EBD3AF';
  /** A smooth curve through P = [[x, y, k], ...] in n steps; k (how near it is, 1 = here) runs along with it. */
  function curve(P, n) { const m = P.length - 1, L = []; for (let i = 0; i <= n; i++) { const f = i / n * m, j = Math.min(m - 1, Math.floor(f)), u = f - j, a = P[Math.max(0, j - 1)], b = P[j], c = P[j + 1], d = P[Math.min(m, j + 2)], h = (q) => { const p0 = num(a[q], 1), p1 = num(b[q], 1), p2 = num(c[q], 1), p3 = num(d[q], 1); return p1 + 0.5 * u * (p2 - p0 + u * (2 * p0 - 5 * p1 + 4 * p2 - p3 + u * (3 * (p1 - p2) + p3 - p0))); }; L.push([h(0), h(1), Math.max(0.2, h(2))]); } return L; }
  /** The links of a chain along the points P = [[x, y, k], ...]: every second link is seen from its edge. size: length of a link at k = 1. R gets [x, y, direction x, y, length, 1 = from its edge]. */
  function links(R, P, size) {
    if (P.length < 2) return R; const step = size * 0.74, n0 = R.length; let px = P[0][0], py = P[0][1], pk = num(P[0][2], 1), need = step * 0.4 * pk;
    for (let i = 1; i < P.length; i++) { const q = P[i], k1 = num(q[2], 1), dx = q[0] - px, dy = q[1] - py, l = Math.hypot(dx, dy); if (l < 1e-4) continue; let d = need; while (d <= l) { const u = d / l, k = lerp(pk, k1, u); R.push([px + dx * u, py + dy * u, dx / l, dy / l, k * size, (R.length - n0) % 2]); d += Math.max(1.2, step * k); if (R.length - n0 > 160) break; } need = d - l; px = q[0]; py = q[1]; pk = k1; }
    return R;
  }
  /** Draws links: all rings as one shape of ink and one of iron, then all edges: five fills, however many chains there are.
   * SPEED: filled shapes, not strokes (a stroke of so many small curves costs several times as much). The hole of a ring runs the other way round, so where two rings lie over each other nothing falls out. */
  function forge(ctx, R, col) {
    if (!R.length) return; let lo = 1e9, hi = 0; for (const r of R) { lo = Math.min(lo, r[4]); hi = Math.max(hi, r[4]); }
    const mid = Math.sqrt(lo * hi), parts = hi / lo > 1.4 ? [[0, mid], [mid, hi + 1]] : [[0, hi + 1]], c = tc(col || IRON);
    const oval = (r, h, q) => { const a = r[2] * h, b = r[3] * h, e = -r[3] * q, f = r[2] * q, x = r[0], y = r[1]; ctx.moveTo(x + a, y + b); ctx.quadraticCurveTo(x + a * 0.92 + e, y + b * 0.92 + f, x + e, y + f); ctx.quadraticCurveTo(x - a * 0.92 + e, y - b * 0.92 + f, x - a, y - b); ctx.quadraticCurveTo(x - a * 0.92 - e, y - b * 0.92 - f, x - e, y - f); ctx.quadraticCurveTo(x + a * 0.92 - e, y + b * 0.92 - f, x + a, y + b); };
    const bar = (r, h, q, t, up) => { const a = r[2], b = r[3], x = r[0], y = r[1] - up, g = h - t; ctx.moveTo(x - a * h, y - b * h); ctx.lineTo(x - a * g + b * q, y - b * g - a * q); ctx.lineTo(x + a * g + b * q, y + b * g - a * q); ctx.lineTo(x + a * h, y + b * h); ctx.lineTo(x + a * g - b * q, y + b * g + a * q); ctx.lineTo(x - a * g - b * q, y - b * g + a * q); ctx.closePath(); };
    for (const [a, b] of parts) {   // what is nearer, over what is farther
      const all = (odd, fill, f) => { ctx.beginPath(); for (const r of R) if (r[5] === odd && r[4] > a && r[4] <= b) f(r, r[4]); ctx.fillStyle = fill; ctx.fill(); };
      all(0, TINK, (r, l) => oval(r, l * 0.605 + 1.3, l * 0.435 + 1.3)); all(0, c, (r, l) => { oval(r, l * 0.605, l * 0.435); oval(r, l * 0.395, -l * 0.225); });
      all(1, TINK, (r, l) => bar(r, l * 0.56 + 1.5, l * 0.158 + 1.35, l * 0.12 + 0.6, 0)); all(1, c, (r, l) => bar(r, l * 0.56, l * 0.158, l * 0.12, 0)); all(1, tc(IRON_L), (r, l) => bar(r, l * 0.33, l * 0.05, l * 0.04, l * 0.084));
    }
  }
  const chain = (ctx, P, size, col) => forge(ctx, links([], P, size), col);
  /** The open iron cuff on (x, y): a ring with a gap, its hinge and its lock. */
  function cuff(c, x, y, a, r) {
    local(c, x, y, a, r / 6, r / 6, () => {
      for (const [k, l] of [[TINK, 6], ['#7D8793', 3.2]]) { c.strokeStyle = k; c.lineWidth = l; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 6, 0.5, Math.PI * 1.0); c.moveTo(-1.4 + 6 * Math.cos(Math.PI * 1.02), -2.6 + 6 * Math.sin(Math.PI * 1.02)); c.arc(-1.4, -2.6, 6, Math.PI * 1.02, Math.PI * 1.72); c.stroke(); }
      c.strokeStyle = '#D6DDE4'; c.lineWidth = 1; c.beginPath(); c.arc(-1.4, -2.6, 6.4, Math.PI * 1.08, Math.PI * 1.5); c.stroke(); toon(c, (cc) => circ(cc, -6.6, -1, 2.1), '#7D8793', { sh: 0, lw: 1.5 }); toon(c, (cc) => circ(cc, 5.4, 3.2, 1.8), '#7D8793', { sh: 0, lw: 1.5 });
    });
  }
  /** SPEED, for the arms that are drawn live in every frame: a sleeve down to share u of the upper arm and rings round the arm, as filled shapes (a stroke costs several times a fill). B = [[x, y, angle, half length, half width, colour], ...] */
  function liveArm(c, g, w, col, u, fat, B) {
    const x = lerp(g.sx, g.ex, u), y = lerp(g.sy, g.ey, u), a = Math.atan2(g.ey - g.sy, g.ex - g.sx), sleeve = (cc, h) => { cc.arc(g.sx, g.sy, h, a + Math.PI / 2, a + Math.PI * 1.5); cc.arc(x, y, h, a - Math.PI / 2, a + Math.PI / 2); cc.closePath(); }, h = (w + fat) / 2, O = { sh: 0, lw: 0 };
    const ring = (cc, b, k) => { const cs = Math.cos(b[2]), sn = Math.sin(b[2]), l = b[3] + k, t = b[4] + k; cc.moveTo(b[0] - cs * l + sn * t, b[1] - sn * l - cs * t); cc.lineTo(b[0] + cs * l + sn * t, b[1] + sn * l - cs * t); cc.lineTo(b[0] + cs * l - sn * t, b[1] + sn * l + cs * t); cc.lineTo(b[0] - cs * l - sn * t, b[1] - sn * l + cs * t); cc.closePath(); };
    toon(c, (cc) => sleeve(cc, h + 2.6), TINK, O); toon(c, (cc) => sleeve(cc, h), col, O); c.beginPath(); for (const b of B) ring(c, b, 0.9); c.fillStyle = TINK; c.fill(); for (const b of B) toon(c, (cc) => ring(cc, b, -0.7), b[5], O);
  }
  const twinkle = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 - TAU / 4, q = i % 2 ? r * 0.36 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
  const ROW = {
    skin: '#7A4A2E', hair: '#3A2620', cloth: NIGHT, cloth2: '#2C3C86', belt: GOLD, boot: '#5A3A24', eye: '#8A5A2C', build: 0.98, h: 1.02, dress: 1, drawFace: face, browCol: '#1C1412',
    drawKey(c, D, id, layer, front, P) {
      const s1 = Math.sin((P.ph || 0) * TAU), s2 = Math.sin((P.ph || 0) * TAU - 1), W = num(P.wind, 1);
      const puff = [[-13, -66, 6], [-15.4, -75, 6.6], [-12.6, -84.6, 6.8], [-5, -91, 6.6], [4.4, -92.6 + s1 * 0.4, 6.8], [13 + W, -87.6 + s1 * 0.5, 6.8], [17 + W, -78 + s2 * 0.6, 6.6], [14.4 + W, -68.4, 6]];
      if (layer === 'back') {   // the crown of curls: behind the head, leaning back in the wind
        c.save(); c.translate(P.headDx || 0, -51); c.rotate(P.headTilt || 0); c.translate(0, 51);
        const all = (cc) => { for (const q of puff) { circ(cc, q[0], q[1], q[2]); } cc.moveTo(16, -76); ell(cc, 0.6, -76, 15.6, 14, 0); circ(cc, 21 + W * 2, -70 + s2, 3.4); circ(cc, 20.6 + W * 2.4, -87 + s1, 3.2); };
        c.beginPath(); all(c); c.strokeStyle = TINK; c.lineWidth = 5.2; c.stroke(); c.fillStyle = tc('#251814'); c.fill();
        c.save(); c.clip(); c.translate(-1.8, -2.6); c.beginPath(); for (const q of puff) circ(c, q[0], q[1], q[2] * 0.98); c.moveTo(14, -78); ell(c, 0, -77, 14, 12.6, 0); c.fillStyle = tc(D.hair); c.fill(); c.restore();
        tLine(c, (cc) => { for (const [x, y, r, a] of [[-13, -76, 3.4, 2.4], [-11, -85, 3.4, 3], [-3.6, -90, 3.4, 3.4], [5, -91, 3.2, 3.8], [13, -85, 3.2, 4.4], [15.4, -76, 3, 5], [-4, -81, 3.6, 3], [5, -81.6, 3.6, 3.8], [0.6, -74, 2.8, 3.4], [10, -75, 2.8, 4.4], [-8.6, -72, 2.8, 2.6]]) { cc.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); cc.arc(x, y, r, a, a + 3.4); } }, tc('#6E4A38'), 1.5, true);
        c.restore(); return;
      }
      // hairline, two loose curls, the gold band, ear rings
      const hl = [[-11.4, -57.4, 1], [-12.6, -66], [-8, -73], [0, -75], [8, -73], [12.6, -66], [11.4, -57.4, 1], [9.4, -63.4], [5, -66.6], [0, -67.6], [-5, -66.6], [-9.4, -63.4]];
      shape(c, hl, D.hair, { sh: 1.2, lw: 2 });
      toon(c, (cc) => { circ(cc, -11.8, -57.4, 2.6); circ(cc, -12.4, -53 + s1 * 0.4, 2); circ(cc, 11.8, -57.4, 2.4); }, D.hair, { sh: 0.6, lw: 1.5 });
      toon(c, (cc) => { cc.moveTo(-13.6, -65); cc.quadraticCurveTo(0, -73.4, 13.6, -65); cc.lineTo(13.8, -69.6); cc.quadraticCurveTo(0, -78.6, -13.8, -69.6); cc.closePath(); }, GOLD, { sh: 1.3, lw: 1.8, hl: [-6, -72, 2.4, 0.9, -0.35] });
      toon(c, (cc) => { cc.moveTo(0, -77.6); cc.lineTo(3, -73); cc.lineTo(0, -68.4); cc.lineTo(-3, -73); cc.closePath(); }, '#FFF3C4', { sh: 0.7, lw: 1.5 });
      for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 11.6 - s2 * 0.6, -51.4, 1.9), GOLD, { sh: 0, lw: 1.3 });
    },
    drawTorso(c, D, P, bw, front) {
      const s1 = Math.sin((P.ph || 0) * TAU) * 1.6, s2 = Math.sin((P.ph || 0) * TAU - 1) * 2.4, W = num(P.wind, 1), up = P.seated ? 13 : num(P.hemUp, 0), hip = num(P.hip, 0);
      // the long dress: tight to the hip, then a full skirt thrown to one side by the turn
      const L = -12 + hip * 0.4, S = P.skirt || [[L - 5, -14], [L - 9 + W * -1, -7 - up + s1, 1], [L + 2, -4.6 - up + s1], [-1, -2.8 - up], [9 + W * 3, -4.4 - up + s2], [19 + W * 6, -9 - up + s2, 1], [16 + W * 4, -17], [10.4, -27]];
      const Q = [[-7.4, -50.6], [-12.4, -48.6], [-11.8, -43], [-8.4 + hip * 0.4, -34], [-9.6 + hip, -26]].concat(S, [[8.6 + hip * 0.4, -34], [11.8, -43], [12.4, -48.6], [7.4, -50.6], [0, -49.4]]);
      shape(c, Q, D.cloth, { sh: 3.2, hl: [-6, -42, 2, 3.2, 0.2] });
      inside(c, Q, () => {
        const b = S.filter((q) => q[1] > -13 - up), fold = K.along(b.map((q) => [q[0], q[1]]), 6);
        shape(c, [[4, -30], [12, -20], [fold[4][0] - 1, fold[4][1] + 3], [fold[5][0], fold[5][1] + 4], [30, -16], [16, -30]], '#1A2456', { sh: 0, lw: 0 });
        lines(c, [[[-4 + hip, -30], [fold[1][0] * 0.7, -17], [fold[1][0], fold[1][1]]], [[0 + hip, -30], [fold[2][0] * 0.8 + 1, -18], [fold[2][0], fold[2][1]]], [[4 + hip, -30], [fold[4][0] * 0.6, -20], [fold[4][0], fold[4][1]]]], '#151D48', 1.4);
        tLine(c, (cc) => { sp(cc, S.slice(1, 6).map((q) => [q[0], q[1] - 0.6]), true); }, TINK, 9.4, true); tLine(c, (cc) => { sp(cc, S.slice(1, 6).map((q) => [q[0], q[1] - 0.6]), true); }, GOLD, 7, true);
        c.fillStyle = '#FFF3C4'; for (const [x, y, r] of [[-7, -22, 1.9], [-11, -13, 1.5], [-3, -13.4, 1.3], [2.4, -21, 1.4], [6.6, -11.6, 1.8], [12, -19, 1.3], [16, -12.4, 1.4], [-6.4, -39.6, 1.3], [6, -38, 1.5]]) twinkle(c, x + hip * 0.6, y - up * 0.4, r * 1.25);
      });
      toon(c, (cc) => { cc.moveTo(-9 + hip * 0.5, -36.6); cc.quadraticCurveTo(hip * 0.5, -34, 9 + hip * 0.5, -36.6); cc.lineTo(9.6 + hip * 0.7, -31.6); cc.quadraticCurveTo(hip * 0.7, -28.8, -9.6 + hip * 0.7, -31.6); cc.closePath(); }, GOLD, { sh: 1.2, lw: 1.8 });
      if (!front) return;
      // the broad gold collar
      toon(c, (cc) => { cc.moveTo(-8.6, -51); cc.quadraticCurveTo(0, -47.4, 8.6, -51); cc.quadraticCurveTo(13.4, -47, 10.8, -43.4); cc.quadraticCurveTo(0, -36.4, -10.8, -43.4); cc.quadraticCurveTo(-13.4, -47, -8.6, -51); cc.closePath(); }, GOLD, { sh: 1.4, lw: 1.8 });
      tLine(c, (cc) => { cc.moveTo(-10.4, -47); cc.quadraticCurveTo(0, -41.6, 10.4, -47); }, '#2C8478', 1.9); tLine(c, (cc) => { for (const x of [-7.6, -4, 0, 4, 7.6]) { const y = -42 + Math.abs(x) * 0.28 * -1 + 1.4; cc.moveTo(x, y - 1.4); cc.lineTo(x * 0.98, y + 0.4); } }, '#A9791E', 1.3);
    },
    overArm(c, D, g, A, bw, front, P, w) {
      if (g.live) { const a1 = Math.atan2(g.ey - g.sy, g.ex - g.sx), a2 = Math.atan2(g.hy - g.ey, g.hx - g.ex); liveArm(c, g, w, D.cloth, 0.8, 2.2, [[lerp(g.sx, g.ex, 0.86), lerp(g.sy, g.ey, 0.86), a1, 2, w * 0.8, GOLD], [lerp(g.ex, g.hx, 0.5), lerp(g.ey, g.hy, 0.5), a2, 2.8, w * 0.72, '#8E98A4']]); return; }
      K.sleeve(c, g, w, D.cloth, 0.8, 2.2); let x = lerp(g.sx, g.ex, 0.86), y = lerp(g.sy, g.ey, 0.86), a = Math.atan2(g.ey - g.sy, g.ex - g.sx); toon(c, (cc) => ell(cc, x, y, 2, w * 0.82, a), GOLD, { sh: 0, lw: 1.5 });
      x = lerp(g.ex, g.hx, 0.5); y = lerp(g.ey, g.hy, 0.5); a = Math.atan2(g.hy - g.ey, g.hx - g.ex); local(c, x, y, a, 1, 1, () => { toon(c, (cc) => cc.roundRect(-2.8, -w * 0.72, 5.6, w * 1.44, 1.8), '#7D8793', { sh: 0, lw: 1.8 }); tLine(c, (cc) => { cc.moveTo(-0.9, -w * 0.42); cc.lineTo(-0.9, w * 0.1); }, '#D6DDE4', 1.2); });
    },
    overLeg(c, D, L, side, w) { tLine(c, (cc) => { for (const u of [0.55, 0.82]) { const x = lerp(L[2], L[4], u), y = lerp(L[3], L[5], u); cc.moveTo(x - w * 0.5, y - 0.8); cc.quadraticCurveTo(x, y + 1.4, x + w * 0.5, y - 0.8); } }, GOLD, 1.6); }
  };
  /* ============================================================ how she looks */
  /** Her face from the pose of the game (mouth, eyes) when nothing else is said. */
  function drawFace(c, D, P) {
    if (P.F) return face(c, D, P); const m = P.mouth, shut = P.eyes === 'shut', F = { dx: num(P.fdx, 0.9), lx: num(P.flx, 0.3), ly: num(P.fly2, 0.3), lid: shut ? 0.92 : 0.5, brow: 0.5, upR: 1.6, lash: 1, mouth: 'smirk' };
    if (m === 'open' || m === 'roar' || m === 'cry') Object.assign(F, { mouth: 'shout', brow: 1.2, lid: 0.45, upR: 0 }); else if (m === 'grit') Object.assign(F, { mouth: 'snarl', brow: 1.3, lid: 0.5, upR: 0 }); else if (m === 'o') Object.assign(F, { mouth: 'shout', brow: -0.6, upR: 1.4, upL: 1.4 }); else if (m === 'line') F.mouth = 'tight';
    face(c, D, Object.assign({}, P, { F }));
    if (shut) for (const sd of [-1, 1]) { c.fillStyle = D.skin; c.beginPath(); ell(c, sd * 4.4 + F.dx, -60.2, 3.6, 3.9, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(sd * 4.4 + F.dx - 3.3, -60.4); cc.quadraticCurveTo(sd * 4.4 + F.dx, -57.4, sd * 4.4 + F.dx + 3.3, -60.4); }, TINK, 1.7, true); }
  }
  /** Her hair from behind: the crown of curls down to the neck, the gold band goes round it. */
  function hairBehind(c, D, P) {
    const s1 = Math.sin((P.ph || 0) * TAU), s2 = Math.sin((P.ph || 0) * TAU - 1), q = [[-13.4, -59, 6.4], [-16, -68, 6.6], [-15.6, -78, 6.8], [-11, -87, 6.8], [-2.6, -92 + s1 * 0.4, 7], [7, -90.6 + s1 * 0.5, 6.8], [14.4 + s2 * 0.4, -83, 6.8], [17 + s2 * 0.5, -73, 6.6], [15, -63, 6.4], [6.4, -55.6, 6.2], [-4.6, -55, 6.4]];
    const all = (cc, g) => { for (const p of q) { cc.moveTo(p[0] + p[2] + g, p[1]); circ(cc, p[0], p[1], p[2] + g); } cc.moveTo(17, -72); ell(cc, 0.4, -72.6, 16 + g, 18 + g, 0); };
    c.beginPath(); all(c, 2.5); c.fillStyle = TINK; c.fill(); c.beginPath(); all(c, 0); c.fillStyle = tc('#251814'); c.fill(); c.beginPath(); for (const p of q) { const x = p[0] - 1.7, y = p[1] - 2.3; c.moveTo(x + p[2] * 0.8, y); circ(c, x, y, p[2] * 0.8); } c.moveTo(13, -74); ell(c, -1, -75, 14, 14.6, 0); c.fillStyle = tc(D.hair); c.fill();
    tLine(c, (cc) => { for (const [x, y, r, a] of [[-13, -76, 3.4, 2.4], [-10.6, -85, 3.4, 3], [-2.6, -90, 3.4, 3.4], [6.4, -89, 3.2, 3.8], [13.4, -81, 3.2, 4.4], [15.4, -72, 3, 5], [-4, -82, 3.6, 3], [5, -81, 3.6, 3.8], [-12, -60, 3, 2.2], [-3, -57, 3, 1.6], [6, -58, 3, 1], [13, -62, 2.8, 0.4], [-7, -63, 2.8, 2], [2, -63.4, 3, 1.4]]) { cc.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); cc.arc(x, y, r, a, a + 3.4); } }, tc('#6E4A38'), 1.5, true);
    toon(c, (cc) => { cc.moveTo(-18, -70); cc.quadraticCurveTo(0, -62.4, 18, -70); cc.lineTo(18.4, -74.4); cc.quadraticCurveTo(0, -67, -18.4, -74.4); cc.closePath(); }, GOLD, { sh: 1.2, lw: 1.7 });
    c.beginPath(); for (const [x, y, r] of [[-18, -71.4, 3.6], [18, -71.6, 3.6]]) circ(c, x, y, r + 2.2); c.fillStyle = TINK; c.fill(); c.beginPath(); for (const [x, y, r] of [[-18, -71.4, 3.6], [18, -71.6, 3.6]]) circ(c, x, y, r); c.fillStyle = tc(D.hair); c.fill();
  }
  /** From behind she wears the chain wound up at her hip, the open cuff swinging under it, half a step late. */
  function coilAtHip(c, P) {
    const a = 0.34 * Math.sin((P.ph || 0) * TAU * 2 - 1.2), x = 9.4 + (P.hip || 0) * 0.4, y = -25.6; for (const [r, q, a0] of [[7.6, 9.4, 0.4], [5.2, 6.6, 2.4]]) { const L = []; for (let i = 0; i <= 11; i++) { const b = a0 + i / 11 * TAU; L.push([x + Math.cos(b) * r, y + 1 + Math.sin(b) * q, 1]); } chain(c, L, 6.4); }
    const L = [[x + 2, y + 9, 1]]; for (let i = 1; i <= 2; i++) L.push([L[i - 1][0] + Math.sin(a) * 4.6, L[i - 1][1] + Math.cos(a) * 4.6, 1]); chain(c, L, 6.4); cuff(c, L[2][0] + Math.sin(a) * 5, L[2][1] + 5, 1.2 - a, 4.6);
  }
  { const key0 = ROW.drawKey; Object.assign(ROW, {
    key: 'high_curls', prop: 'chain', drawFace,
    drawKey(c, D, id, layer, front, P) {
      if (front) return key0(c, D, id, layer, front, P); if (layer !== 'back') return;
      if (K.actSize) K.actSize(c, D, P); c.save(); c.translate(P.headDx || 0, -51); c.rotate(P.headTilt || 0); c.translate(0, 51 + num(P.headDrop, 0)); hairBehind(c, D, P); c.restore(); coilAtHip(c, P);
    },
    /** What hangs from her hand in the still pictures: a short end of the chain with the open cuff; it swings half a step late. */
    drawProp(c, D, g, front, P) { if (P.slung || P.ghost && !g) return; const a = 0.5 * Math.sin((P.ph || 0) * TAU - 1.1) + (front ? 0.25 : -0.1), L = [[g.hx, g.hy, 1]]; for (let i = 1; i <= 5; i++) { const b = PI / 2 + a * i / 4.4; L.push([L[i - 1][0] + Math.cos(b) * 5.6, L[i - 1][1] + Math.sin(b) * 5.6, 1]); } chain(c, curve(L, 10), 7.4); const z = L[5]; cuff(c, z[0] + 1, z[1] + 5, 1.2 + a, 5.4); }
  }); }
  K.define('andromeda', ROW);

  /* ============================================================ the chain in her hands, live */
  // CH: canvas places (px): w, o her hands; rock the stone on its way; back, front: pieces of chain that go behind or before the beast she rides
  // SC: her scenes (betrayal, joining). fig, v: her pose; st, t: the time in the scene and on the clock; to = where the other end of the chain is (local; the cuff on your wrist), cut 0..1 it is bitten through, drop 0..1 it slips off her into a heap
  const SC = { fig: 'rest', v: {}, st: 0, t: -9, to: null, cut: 0, drop: -1, sag: 16 };
  const CH = { w: [0, 0, 1], o: [0, 0, 1], rock: null, rockT: -9, back: [], front: [], seen: -9 }, LINK = 8.2, HX = 2, HY = -93;
  const road = (ctx, s, d, dy) => K.roadPt(ctx, s, num(s.roadX, 0) - d, num(s.roadY, 405) + (dy || 0));
  /** The loose end from her left hand (a rope): whirled round over her head (q 1) or hanging (q 0). n + 1 points. */
  function looseEnd(A, s, v, O, n, spin) {
    const q = clamp(v.q, 0, 1), dt = A.dt; A.wh = num(A.wh, 0) + dt * num(spin, 1.15); const th = A.wh * TAU, r = 35 + 17 * clamp(v.q2, 0, 1), P = [], rope = ftRope(A, 'end' + n, n + 1, LINK * 0.95, O[0], O[1], 0, null, 20 * Math.sin(A.t * 3)); 
    for (let i = 0; i <= n; i++) { const a = i / n, b = th - 1.7 * (1 - a), e = ease(clamp(a * 1.5, 0, 1)), sn = Math.sin(b), x = lerp(O[0], HX + Math.cos(b) * r, e), y = lerp(O[1], HY + sn * r * 0.25 - 3 * a, e), z = e > 0.75 ? sn : 0.4; P.push([lerp(rope[i][0], x, q), lerp(rope[i][1], y, q), 1 + 0.16 * sn * e * q, q > 0.5 ? z : 1]); }
    return P;
  }
  /** Splits a chain [[x, y, k, z], ...] where it goes behind her (z < 0) and in front. */
  function split(P, back, front, it) { let run = [P[0]], z = P[0][3] >= 0; const put = () => { if (run.length > 1) (z ? front : back).push(Object.assign({}, it, { p: run, cuff: null })); }; for (let i = 1; i < P.length; i++) { const q = P[i][3] >= 0; run.push(P[i]); if (q !== z) { put(); run = [P[i]]; z = q; } } put(); const n = P.length - 1, e = P[n], d = P[n - 1]; if (it.cuff) (z ? front : back).push({ end: [e[0], e[1], Math.atan2(e[1] - d[1], e[0] - d[0]), num(e[2], 1)], rock: it.rock }); }
  /** Where the middle of the swung chain is at u (0: it has just passed, 1: it strikes) as [x, y, near, z]. T: the place on the road it reaches, B: the ground under her. */
  function belly(u, T, B, r) {
    const Q = [[T[0], T[1], T[2], 1], [lerp(T[0], B[0], 0.55), lerp(T[1], B[1], 0.6), lerp(T[2], 1, 0.6), 1], [B[0], B[1] + 2, 1, 0.4], [B[0] + 2, B[1] - 26, 0.84, -1], [6, -70, 0.76, -1], [4, -112, 0.84, -0.5], [0, -119, 1.02, 0.4], [-2, -96, 1.22, 1], [T[0] * 0.7, lerp(-60, T[1], 0.45), lerp(1.25, T[2], 0.6), 1], [T[0], T[1], T[2], 1]];
    const U = [0, 0.07, 0.15, 0.27, 0.42, 0.57, 0.68, 0.8, 0.92, 1]; let i = 0; while (i < 8 && u > U[i + 1]) i++; const f = clamp((u - U[i]) / (U[i + 1] - U[i]), 0, 1), a = Q[Math.max(0, i - 1)], b = Q[i], c = Q[i + 1], d = Q[Math.min(9, i + 2)]; void r;
    return [0, 1, 2, 3].map((q) => b[q] + 0.5 * f * (c[q] - a[q] + f * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + f * (3 * (b[q] - c[q]) + d[q] - a[q]))));
  }
  function loop(W, O, M, n) { const L = [], mx = (W[0] + O[0]) / 2, my = (W[1] + O[1]) / 2, wide = 25 * M[2]; for (let i = 0; i <= n; i++) { const a = i / n, b = Math.pow(Math.sin(PI * a), 0.75), sg = a < 0.5 ? -1 : 1; L.push([lerp(W[0], O[0], a) + (M[0] - mx) * b + sg * wide * Math.sin(TAU * Math.min(a, 1 - a)) * 1, lerp(W[1], O[1], a) + (M[1] - my) * b, lerp(1, M[2], b)]); } return L; }
  const RING = { round_chain: 1, tide_and_chain: 1 };
  /** Everything her chain does in this frame: A.cq = {back, front, fx}. */
  function chainNow(ctx, N, s, A, v, W, O) {
    const Q = A.cq = { back: [], front: [], fx: null, held: null }, art = s.art || {}, part = N.part, M = N.move, since = num(A.since, 9), T0 = road(ctx, s, 186) || [-6, 60, 1.35], B = N.sad ? road(ctx, s, 0) || [0, 60, 1] : [0, 2, 1], n = 11, E = (P, o) => split(P, Q.back, Q.front, Object.assign({ size: LINK }, o)), low = () => { if (!N.sad) { const L = ftRope(A, 'low', 15, 7.6, W[0], W[1], 0, null, 0, [O[0], O[1]]); Q.front.push({ p: L.map((p, i) => { const y = lerp(W[1], O[1], i / 14), d = p[1] - y; return [p[0], d < 0 ? Math.min(2, y - d * 0.7) : p[1], 1.04]; }), size: LINK * 1.02 }); const m = L[7]; if (m && m[1] > 0.5 && !N.calm && !part) Q.fx = [m[0] + 8, 2]; } };
    if (part === 'r' && num(art.paid, 0) > 0) { tangle(A, Q, W, O); return Q; }
    if (RING[M] && num(art.turning, 0) > 0 && !tailTurn(s, part)) {   // art.turn + art.turn01 = how many rounds it has made; at a whole number it scrapes over the road under the runner
      const n0 = num(art.turn, 0), U = clamp(num(art.turn01, 0), 0, 1), hot = part === 'c' || part === 'f'; let u = U * (0.72 + 0.28 * U); if (n0 === 0) u = 0.15 + 0.85 * u;
      const m = belly(u, T0, B), L = loop(W, O, m, 22); (m[3] < 0 ? Q.back : Q.front).push({ p: L, size: LINK * 1.06, big: 1 });
      if ((u > 0.8 || u < 0.1 && n0 > 0) && !N.calm) { const m2 = belly(u > 0.8 ? u - 0.075 : 0.955, T0, B), L2 = loop(W, O, m2, 22); Q.front.unshift({ smear: [L, L2], a: u > 0.8 ? seg(u, 0.8, 1) : 1 - u / 0.1 }); }
      if (hot && since < 0.3) Q.fx = [T0[0], T0[1], T0[2], since / 0.3, L];
      const P = looseEnd(A, s, Object.assign({}, v, { q: 0 }), O, 5, 0); E(P, { cuff: 1 }); return Q;
    }
    const ct = num(art.caught, 0); if (RING[M] && ct < 1 && !TT.on && (ct > 0 || (part === 'c' || part === 'f') && !(num(art.turning, 0) > 0))) {   // caught: the chain has hit his shins; it stops there, goes slack and is pulled back over the road
      const e = ease(seg(ct, 0.42, 1)), low1 = [(W[0] + O[0]) / 2, 1, 1.04], jolt = 5 * Math.exp(-ct * 7) * Math.sin(ct * 40), m = [lerp(T0[0], low1[0], e), lerp(T0[1] - 5 * T0[2], low1[1], e) - 9 * Math.sin(PI * e) + jolt, lerp(T0[2], low1[2], e)], L = loop(W, O, m, 22); Q.front.push({ p: L, size: LINK * 1.06, big: 1 });
      if (ct < 0.3 && !N.calm) Q.front.unshift({ smear: [L, loop(W, O, belly(0.9, T0, B), 22)], a: 1 - ct / 0.3 }); if (since < 0.3) Q.fx = [T0[0], T0[1], T0[2], since / 0.3, L]; E(looseEnd(A, s, Object.assign({}, v, { q: 0 }), O, 5, 0), { cuff: 1 }); return Q;
    }
    if (M === 'chain_lash' && part && part !== 'w') {
      const T = road(ctx, s, 188) || [-10, 70, 1.45], e = part === 'r' ? 1 - ease(seg(A.T, 0.05, 0.42)) : part === 's' ? 0.62 : 1, L = [], k = lerp(1, T[2], e), wv = part === 'r' ? 9 : 10 * Math.max(0, 1 - since / 0.3), home = [O[0] + 8, 1];
      if (e < 0.03) { low(); E(looseEnd(A, s, v, O, n, 1.1), { cuff: 1 }); return Q; }
      const dx = lerp(home[0], T[0], e) - O[0], dy = lerp(home[1], T[1], e) - O[1], l = Math.hypot(dx, dy) || 1; for (let i = 0; i <= 18; i++) { const a = i / 18, w = wv * Math.sin(a * 9 - A.t * 26) * Math.sin(a * PI) * lerp(1, k, a), sag = part === 'r' ? 14 * Math.sin(a * PI) : -5 * Math.sin(a * PI); L.push([O[0] + dx * a - dy / l * w, O[1] + dy * a + dx / l * w + sag, lerp(1, k, a), 1]); }
      low(); if ((part === 's' || since < 0.17) && !N.calm) Q.front.push({ lens: [O[0], O[1], T[0], T[1], T[2]], a: part === 's' ? 1 : 1 - since / 0.17, e }); E(L, { cuff: 1, size: LINK * 1.08 }); if (part !== 'r' && part !== 's') Q.fx = [T[0], T[1], T[2], since / 0.34, null, 1]; return Q;
    }
    const here = CH.here, rk = CH.home > 0.8 && !here && CH.rock ? 0 : num(art.rock, 0); CH.here = false; if (rk < 1.5) { if (CH.rock && CH.home > 0.8) CH.brk = [CH.rock, A.t]; CH.rock = null; } if (CH.brk) { const u = (A.t - CH.brk[1]) / 0.36; if (u >= 0 && u < 1 && !N.calm) { const q = CH.brk[0], R = toL(ctx, q[0], q[1]); Q.brk = [R[0], R[1], q[2] / N.ps0, u]; } else CH.brk = null; }
    if (rk > 0 && (M === 'rock_throw' || rk > 1.5)) {   // art.rock 0..1: she swings it, 2: it is away (the shot chain_rock is the stone), until it is back in her hand
      const tel = rk * GO; low();
      if (rk < 1.5) {   // the cuff goes down, the stone breaks out of the road, twice round over her head
        const g = seg(tel, 0.1, 0.2), up = ease(seg(tel, 0.14, 0.26)), th = -PI * 0.55 + TAU * 2.05 * Math.pow(seg(tel, 0.14, GO), 1.15), r = 46, sn = Math.sin(th), W1 = [HX + Math.cos(th) * r, -86 + sn * 13], D0 = [O[0] + 9, -2], R = [lerp(D0[0], W1[0], up), lerp(D0[1], W1[1], up), 1 + 0.2 * sn * up, up > 0.6 ? sn : 1], L = []; for (let i = 0; i <= 10; i++) { const a = i / 10; L.push([lerp(O[0], R[0], a), lerp(O[1], R[1], a) + (1 - up) * 10 * Math.sin(a * PI) - up * 4 * Math.sin(a * PI), lerp(1, R[2], a), a > 0.55 ? R[3] : 1]); }
        CH.from = toC(ctx, R[0], R[1]); E(L, { cuff: 1, rock: g > 0 ? 0.35 + 0.65 * g : 0, spin: th }); if (tel > 0.1 && tel < 0.3) Q.dust = [D0[0], 1, seg(tel, 0.1, 0.3)]; return Q;
      }
      const q = CH.rock; if (!q) return Q; const R = toL(ctx, q[0], q[1]), k = q[2] / N.ps0, out = CH.fly < 1, L = []; for (let i = 0; i <= 18; i++) { const a = i / 18, sag = (out ? -9 : CH.home > 0 ? 5 * Math.max(0, 1 - CH.home / 0.12) + 1.6 * Math.sin(A.t * 60) * Math.sin(a * 9) : 5) * Math.sin(a * PI); L.push([lerp(O[0], R[0], a), lerp(O[1], R[1], a) + sag + (out ? 3 * Math.sin(a * 11 - A.t * 30) * Math.sin(a * PI) : 0), lerp(1, k, a), 1]); } E(L, N.sad ? { big: 1 } : {}); return Q;   // from the saddle it goes over the head of the beast
    }
    if (part === 'w' && N.sad && (M === 'big_snap' || M === 'tide_and_chain')) v.q = lerp(v.q, 1, 0.2);
    low(); if (v.tg > 0.5) { tangle(A, Q, W, O); return Q; } E(looseEnd(A, s, v, O, n, M === 'chain_lash' && part === 'w' ? 1.5 + 2.6 * clamp(num(s.telegraph, 0), 0, 1) : A.M === 'broken' ? 0 : 1.15), { cuff: 1 }); return Q;
  }
  const GO = 0.5, ROCK = 16, TT = { on: false, t: -9 };
  /** Tide and Chain: the third turn is his tail, not the chain. */
  const tailTurn = (s, part) => {
    const n = num((s.art || {}).turn, 0); if (s.attack !== 'tide_and_chain') return false; if (part === 'w' || part === 's') { TT.on = n === 2; TT.t = num(s.t, 0); return n >= 2; }
    return n >= 3 || part !== 'r' && TT.on && Math.abs(num(s.t, 0) - TT.t) < 1.2;   // a tail that has caught him does not count as a third turn in the game, so what the warning showed is remembered here
  };
  /** All jumped, all missed: the chain has wound itself round her own arm, the other hand tugs at it. */
  function tangle(A, Q, W, O) {
    const S0 = [11, -46], dx = O[0] - S0[0], dy = O[1] - S0[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, grow = ease(seg(A.T, 0, 0.3)), n = 4;
    for (let i = 0; i < n; i++) { const a = lerp(0.28, 0.9, i / (n - 1)); if (grow < (i + 1) / n - 0.1) continue; const x = S0[0] + dx * a, y = S0[1] + dy * a, h = 6.6, L = []; for (let j = 0; j <= 6; j++) { const b = -PI / 2 + PI * j / 6; L.push([x - uy * h * Math.sin(b) + ux * (3.4 * Math.cos(b) + 1.6 * Math.sin(b)), y + ux * h * Math.sin(b) + uy * (3.4 * Math.cos(b) + 1.6 * Math.sin(b)), 0.94]); } Q.front.push({ p: L, size: LINK * 0.82, over: 1 }); }
    const E0 = [S0[0] + dx * 0.3, S0[1] + dy * 0.3 + 5], pull = 2 + 2 * Math.sin(A.t * 13); Q.front.push({ p: curve([[W[0], W[1], 1], [(W[0] + E0[0]) / 2, (W[1] + E0[1]) / 2 + 7 - pull, 1], [E0[0], E0[1], 1]], 8), size: LINK });
    const L = ftRope(A, 'tg', 8, 7.4, O[0] + 2, O[1] + 3, 0, null, 0); Q.front.push({ p: L.map((p) => [p[0], p[1], 1]), size: LINK }); const z = L[7]; Q.front.push({ end: [z[0], z[1], PI / 2, 1] });
  }
  Object.assign(FT_PIECE, { an_cuff: [{ x0: -11.5, y0: -12, w: 22.5, h: 21.5 }, (c) => cuff(c, 0, 0, 0, 6)] });
  /** The stone on the chain: rough, three light faces, the cuff shut round its waist. r its radius. */
  function rock(ctx, x, y, r, a, dir) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); for (let i = 0; i < 9; i++) { const b = i / 9 * TAU, q = r * (0.9 + 0.16 * hash(i * 3.7)); if (i) ctx.lineTo(Math.cos(b) * q, Math.sin(b) * q); else ctx.moveTo(Math.cos(b) * q, Math.sin(b) * q); } ctx.closePath(); inked(ctx, '#7C766E', 5.2 * Math.min(1.6, r / 14));
    ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.2); ctx.lineTo(-r * 0.2, -r * 0.78); ctx.lineTo(r * 0.45, -r * 0.62); ctx.lineTo(r * 0.12, -r * 0.05); ctx.closePath(); ctx.fillStyle = '#A8A196'; ctx.fill(); ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.34); ctx.lineTo(0, r * 0.2); ctx.lineTo(r * 0.2, r * 0.62); ctx.moveTo(r * 0.12, -r * 0.05); ctx.lineTo(r * 0.7, r * 0.12); line(ctx, '#544E4A', Math.max(1.2, r * 0.1)); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(num(dir, a)); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.36, r * 0.98, 0, 0, TAU); line(ctx, TINK, r * 0.42); line(ctx, IRON_D, r * 0.24); ctx.restore();
  }
  /** The stone falls apart at her feet: five pieces hop off and go to dust. q = [x, y, k, u]. */
  function shards(ctx, q) {
    const [x, y, k, u] = q, L = []; for (let i = 0; i < 5; i++) { const h = hash(i * 4.7), a = -PI * (0.12 + 0.76 * i / 4), d = (18 + 26 * h) * k, r = (8.4 - 3 * h) * k * (1 - 0.55 * u * u), X = x + Math.cos(a) * (10 * k + d * u), Y = Math.min(y + 11 * k, y + Math.sin(a) * (4 * k + 34 * k * u) + 58 * k * u * u); L.push([X, Y, r, a + u * (4 - 8 * h)]); }
    mtDust(ctx, x, y + 13 * k, 20 * k, Math.min(0.99, u * 1.1), 5, 2);
    for (const [w, c] of [[2.4, TINK], [0, '#7C766E'], [-1, '#A8A196']]) { ctx.beginPath(); for (const [X, Y, r, a] of L) for (let j = 0; j < 5; j++) { const b = a + j / 5 * TAU, g = w < 0 ? r * 0.5 : r + w * k, px = X + Math.cos(b) * g - (w < 0 ? r * 0.2 : 0), py = Y + Math.sin(b) * g * 0.86 - (w < 0 ? r * 0.24 : 0); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.fillStyle = c; ctx.fill(); }
  }
  function star5(ctx, x, y, r, a, col) { ctx.beginPath(); for (let i = 0; i < 12; i++) { const b = a + i * TAU / 12, q = i % 2 ? r * 0.45 : r * (0.8 + 0.4 * hash(i * 5.1)); if (i) ctx.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q * 0.7); else ctx.moveTo(x + Math.cos(b) * q, y + Math.sin(b) * q * 0.7); } ctx.closePath(); inked(ctx, col, 3); }
  function paint(ctx, N, L) {
    for (let i = 0; i < L.length; i++) {
      const q = L[i]; if (q.smear) { const [A1, B1] = q.smear, ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.62 * clamp(q.a, 0, 1); ctx.beginPath(); A1.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); for (let i = B1.length - 1; i >= 0; i--) ctx.lineTo(B1[i][0], B1[i][1]); ctx.closePath(); inked(ctx, '#E9EEF6', 2.6); ctx.globalAlpha = ga; continue; }
      if (q.lens) { const [x0, y0, x1, y1, k] = q.lens, dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, w = 9 * k * q.a, mx = x0 + dx * 0.72, my = y0 + dy * 0.72, ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx - dy / l * w * 1.5, my + dx / l * w * 1.5, x0 + dx * q.e, y0 + dy * q.e); ctx.quadraticCurveTo(mx + dy / l * w * 1.5, my - dx / l * w * 1.5, x0, y0); ctx.closePath(); inked(ctx, '#E9EEF6', 2.4); ctx.globalAlpha = ga; continue; }
      if (q.p) { const R = links([], q.p, q.size); while (i + 1 < L.length && L[i + 1].p) { i++; links(R, L[i].p, L[i].size); } forge(ctx, R); continue; }   // chains that lie together are one drawing
      if (q.end) { const [x, y, a, k] = q.end; if (q.rock) rock(ctx, x + Math.cos(a) * 12 * k, y + Math.sin(a) * 12 * k, ROCK * k * q.rock, num(q.spin, a * 2), a); else K.ftPut(ctx, N, 'an_cuff', x + Math.cos(a) * 6 * k, y + Math.sin(a) * 6 * k, a + 1.1, 1.034 * k); }
    }
  }
  /** Sparks, thrown sand and a star where the chain comes down; a few glints where it only scrapes. f = [x, y, k, u, belly points, tip]. */
  function scrape(ctx, N, A, f) {
    if (f.length < 4) { if (fract(A.t * 3.1) < 0.3) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const h = hash(Math.floor(A.t * 3.1) * 7 + i * 3); ctx.moveTo(f[0] - 2 + i * 3, f[1]); ctx.lineTo(f[0] + 4 + 9 * h + i * 2, f[1] - 3 - 9 * h); } line(ctx, '#FFD95E', 1.5); } return; }
    const [x, y, k, u, L, tip] = f; if (!(u >= 0 && u < 1)) return; const o = 1 - (1 - u) * (1 - u); if (tip && u < 0.6) star5(ctx, x, y - 6 * k, 17 * k * (1 - u * 0.9), 0.3, '#FFE98A');
    const P = L ? [6, 9, 11, 13, 16].map((i) => L[i]) : [[x - 9 * k, y], [x + 9 * k, y]]; ctx.beginPath(); for (let i = 0; i < 12; i++) { const p = P[i % P.length], h = hash(i * 5.7), a = -PI / 2 + (h - 0.5) * 2.2, r0 = (6 + 26 * o * (0.6 + h)) * k, r1 = r0 + 9 * k * (1 - u); ctx.moveTo(p[0] + Math.cos(a) * r0, p[1] + Math.sin(a) * r0 * 0.8 + 14 * u * u * k); ctx.lineTo(p[0] + Math.cos(a) * r1, p[1] + Math.sin(a) * r1 * 0.8 + 14 * u * u * k); } line(ctx, TINK, 3.6 * (1 - u) + 0.6); line(ctx, '#FFD95E', 2 * (1 - u) + 0.4);
    if (!N.calm) mtDust(ctx, x, y + 2, (L ? 46 : 18) * k, u, L ? 6 : 4, 5);
  }
  const hooks = {
    under(ctx, N, D, s, A, v, W, O) { N.ps0 = N.ps || 1; const m = ctx.getTransform(); N.ps0 = Math.hypot(m.a, m.b); const Q = chainNow(ctx, N, s, A, v, W, O); if (N.sad) { CH.back = Q.back.filter((q) => q.big).map((q) => ({ C: q.p.map((p) => { const c = toC(ctx, p[0], p[1]); return [c[0], c[1], p[2] * c[2]]; }), size: q.size })); Q.back = Q.back.filter((q) => !q.big); } paint(ctx, N, Q.back); },
    off() { /* the loose end is drawn in put and over */ },
    put(ctx, N, D, s, A) { const Q = A.cq; if (!Q) return; if (N.sad) { const big = Q.front.filter((q) => q.big || q.smear || q.lens); if (big.length || RING[N.move] || Q.brk) { Q.later = Q.front; return; } } paint(ctx, N, Q.front.filter((q) => !q.over)); if (Q.dust) mtDust(ctx, Q.dust[0], Q.dust[1], 15, Q.dust[2], 4, 3); if (Q.brk) shards(ctx, Q.brk); },
    over(ctx, N, D, s, A, v, W, O) {
      const Q = A.cq; if (!Q) return; for (const q of Q.front) if (q.over) paint(ctx, N, [q]); if (!Q.later && Q.fx) scrape(ctx, N, A, Q.fx); CH.w = toC(ctx, W[0], W[1]); CH.o = toC(ctx, O[0], O[1]); CH.seen = A.t;
      if (Q.later) { const m = ctx.getTransform(), n = { calm: N.calm, ps: N.ps, b: N.b, mode: N.mode, flash: N.flash }; A.post = () => { ctx.save(); ctx.setTransform(m); paint(ctx, n, Q.later.filter((q) => !q.over)); if (Q.fx) scrape(ctx, n, A, Q.fx); if (Q.brk) shards(ctx, Q.brk); ctx.restore(); }; }   // over the head of the beast, for it strikes in front of him
    }
  };

  /* ============================================================ on foot and on his back: every blow in five parts */
  const e01 = (s) => clamp(num(s.telegraph, 0), 0, 1);
  const PL = (a, b) => ({ '-1': a, '1': b }), STEP = PL([-4, -25.6, -11, -14.6, -17, -4.4], [5, -25.6, 10, -14.6, 8, -3.6]), BASE = (o) => Object.assign({ wind: 1, hip: 1.2 }, o);
  /** Skipping Chain: hips first, then the arms; low at our side once in every beat, high behind the head in between; a small hop as it passes under her. */
  const ringPose = (s, A) => {
    const a = s.art || {}, ct = (num(a.caught, 0) > 0 || A.part === 'c' || A.part === 'f') && !(num(a.turning, 0) > 0), on = ct || num(a.turning, 0) > 0, U = ct ? 1 : on ? clamp(num(a.turn01, 0), 0, 1) : 0, th = U * TAU, hop = on && num(a.turn, 0) > 0 ? Math.sin(PI * clamp((U - 0.04) / 0.2, 0, 1)) : 0, up = 0.5 - 0.5 * Math.cos(th), fw = Math.max(Math.pow(clamp((U - 0.7) / 0.3, 0, 1), 1.4), num(a.turn, 0) > 0 ? 1 - clamp(U / 0.1, 0, 1) : 0);
    return { hx: -27 - 5 * up + 8 * fw, hy: -38 - 30 * up * (1 - fw) + 8 * fw, hz: 0.7 * fw, ox: 27 + 5 * up - 8 * fw, oy: -38 - 30 * up * (1 - fw) + 8 * fw, oz: 0.7 * fw, q: 0, tw: 0.15 * Math.sin(th - 0.9) - 0.02, dx: 5 * Math.sin(th - 0.5), dy: -11 * hop + 4 * fw, sq: 1 + 0.07 * up - 0.11 * fw + 0.05 * hop };
  };
  const SLACK = { hx: -22, hy: -29, ox: 23, oy: -37, q: 0, tw: -0.03, sq: 0.95 };
  const TUG = (s, A) => { const paid = num((s.art || {}).paid, 0); CH.tug = paid > 0; if (!CH.tug) return SLACK; if (paid > 0.86) return { hx: -14, hy: -34, ox: 28, oy: -50, q: 0, tw: 0, sq: 1.02, tg: 1 }; const p = Math.sin(A.t * 13), u = Math.max(0, p); return { hx: 2 - 5 * u, hy: -31 + 4 * u, hz: 0.5, ox: 32 - 2 * u, oy: -57 + 2 * u, q: 0, tw: 0.05 - 0.07 * u, dx: -2 * u, sq: 0.97 + 0.02 * p, tg: 1 }; };
  const LASHW = drawn({ hx: -22, hy: -30, ox: 22, oy: -60, q: 1, q2: 0, tw: 0, dx: 0, sq: 1 }, { hx: -31, hy: -41, ox: 29, oy: -79, q2: 1, tw: 0.24, dx: 9, dy: -3, sq: 1.08 });
  const ROCKW = (s) => { const rk = num((s.art || {}).rock, 0), e = rk < 1.5 ? rk * GO : lerp(GO, 1, seg(num(s.telegraph, 0), 0.5, 1)), dip = Math.sin(PI * clamp(e / 0.24, 0, 1)), th = -PI * 0.55 + TAU * 2.05 * Math.pow(seg(e, 0.14, GO), 1.15), sp = seg(e, 0.14, 0.26) * (1 - seg(e, GO, GO + 0.08)), th2 = ease(seg(e, GO - 0.02, GO + 0.1)), pull = seg(e, 0.62, 1);
    return { hx: lerp(-22, -29, sp), hy: lerp(-31, -52, sp) + 8 * th2, ox: lerp(23 - 3 * dip, 15 + 9 * Math.cos(th), sp) * (1 - th2) + th2 * lerp(4, 15, pull), oy: lerp(-43 + 20 * dip, -76 + 4 * Math.sin(th), sp) * (1 - th2) + th2 * lerp(-52, -42, pull), oz: 0.6 * th2, q: 0, tw: 0.1 * dip + 0.13 * Math.cos(th - 0.5) * sp - 0.17 * th2 + 0.09 * pull, dx: 4 * Math.cos(th) * sp - 6 * th2, dy: 3 * dip, sq: 1 - 0.09 * dip + 0.05 * sp }; };
  FT.andromeda = {
    live: 1, rest: { hx: -21, hy: -33, ox: 23, oy: -57, wr: 0, q: 1, q2: 0, tg: 0 },
    ride: { stand: true, seated: false, legPose: 'plant', legPts: PL([-4, -25, -7.4, -14, -9, -3.6, 0, false], [5, -25, 11, -14.4, 14, -3.2, 0, false]), bend: 0.05, headTilt: -0.1, hip: -1, hemUp: 2, wind: 1.8, fdx: -1.2, flx: -0.6, fly2: 0.7 },
    figs: {
      run: (k) => { const a = k / 16 * TAU; return BASE({ bend: -0.04 + 0.03 * Math.sin(a * 2), headTilt: 0.1 + 0.04 * Math.sin(a * 2 + 1), hip: 1.8 * Math.sin(a), wind: 1 + 0.6 * Math.sin(a + 0.6) }); },
      low: ['strike', 4, BASE({ hip: 2, bend: -0.08, mouth: 'grit', headTilt: 0.1 })], step: ['strike', 5, BASE({ hip: -1.6, bend: 0.1, mouth: 'open', headTilt: -0.05, wind: -0.6 })], wide: ['strike', 5, BASE({ legPose: 'wide', hip: 1.6, mouth: 'smirk', headTilt: 0.12, fdx: 0.6 })],
      air: ['jump', 2, BASE({ mouth: 'open' })], rest: ['cast', 0, BASE({ legPose: 'plant', hip: 1.8, by: 1, mouth: 'smirk' })], tug: ['cast', 0, BASE({ legPose: 'wide', hip: -1.6, by: 2, mouth: 'tight', bend: 0.06, headTilt: 0.2, fdx: 1.9, flx: 1.1, fly2: 0.2 })],
      knee: ['kneel', 0, BASE({ eyes: 'shut', mouth: 'o', headDrop: 5, bend: 0.16 })], up: ['kneel', 1, BASE({ mouth: 'grit' })], reel: ['hurt', 0, BASE({ legPose: 'lift', eyes: 'shut', mouth: 'open', headTilt: -0.24 })], reel2: ['hurt', 1, BASE({ legPose: 'plant' })],
      knock: ['knock', 0, BASE({ mouth: 'open' })], call: ['pose', 1, BASE({ mouth: 'open', headTilt: 0.14 })], dash: ['dash', 0, BASE({})]
    },
    moves: {
      round_chain: { fig: { w: 'wide', s: 'wide', c: 'wide', f: 'wide', get r() { return CH.tug ? 'tug' : 'low'; } }, fs: 0.15, w: ringPose, s: ringPose, c: ringPose, f: ringPose, r: TUG },
      chain_lash: { fig: { w: 'low', s: 'step', c: 'step', f: 'step' }, fs: 0.26, w: LASHW, s: { hx: -26, hy: -30, ox: 12, oy: -66, oz: 0.5, q: 1, q2: 1, tw: 0, dx: 0, sq: 1.05 }, c: { hx: -30, hy: -40, ox: 5, oy: -39, oz: 0.8, q: 0, tw: -0.19, dx: -7, dy: 4, sq: 1.03 }, f: { hx: -28, hy: -38, ox: 2, oy: -33, oz: 0.8, q: 0, tw: -0.22, dx: -8, dy: 5, sq: 0.97 }, r: (s, A) => { const e = ease(seg(A.T, 0.03, 0.42)); return { hx: -22, hy: -32, ox: lerp(4, 30, e), oy: lerp(-34, -46, e), oz: 0.6 * (1 - e), q: 0, tw: lerp(-0.16, 0.1, e), dx: lerp(-6, 4, e), sq: 0.95 }; } },
      rock_throw: { fig: { w: 'wide', s: 'step', c: 'step', f: 'step' }, fs: 0.24, slam: 0, w: ROCKW, s: { hx: -27, hy: -44, ox: 13, oy: -42, oz: 0.6, q: 0, tw: -0.08, dx: -3 }, c: { hx: -28, hy: -46, ox: 6, oy: -30, oz: 0.8, q: 0, tw: -0.15, dx: -6, dy: 4, sq: 0.95 }, f: { hx: -27, hy: -44, ox: 9, oy: -32, oz: 0.7, q: 0, tw: -0.12, dx: -5, dy: 3, sq: 0.96 }, r: (s, A) => { const e = ease(seg(A.T, 0.1, 0.6)), p = Math.sin(A.t * 11) * (1 - e); return { hx: lerp(-12, -24, e), hy: -35 + p, hz: 0.4, ox: lerp(10, 27, e), oy: lerp(-32, -38, e) + p, oz: 0.5 * (1 - e), q: 0, tw: lerp(-0.1, 0.12, e), dx: lerp(-4, 5, e), sq: 0.95 }; } }
    }, put: hooks.put, off: hooks.off, over: hooks.over, under: hooks.under
  };
  const REIN = { hx: -27, hy: -40, ox: 25, oy: -58, q: 1, q2: 0 };
  const TIDE = (s, A) => {
    if (A.part === 'r') return TUG(s, A); if (!tailTurn(s, A.part)) return ringPose(s, A); const e = A.part === 'w' ? e01(s) : 0;   // the third time it is his tail: she holds on with both hands, leans against the swing, then lets it carry her
    return A.part === 'w' ? { hx: -26 - 5 * e, hy: -40 - 10 * e, ox: 12 + 16 * e, oy: -44 - 20 * e, q: 1, q2: e, tw: 0.04 + 0.26 * e, dx: 2 + 11 * e, sq: 1.02 - 0.12 * e } : { hx: -30, hy: -50, ox: 18, oy: -70, q: 1, q2: 1, tw: -0.24, dx: -9, sq: 1.05 };
  };
  SDM.andromeda = {
    round_chain: { as: 'round_chain', face: 'open', w: ringPose, s: ringPose, c: ringPose, f: ringPose, r: TUG },
    tide_and_chain: { as: 'tide_and_chain', face: 'open', w: TIDE, s: TIDE, c: TIDE, f: TIDE, r: TIDE },
    big_snap: { as: 'big_snap', w: drawn({ hx: -26, hy: -42, ox: 24, oy: -58, q: 1, tw: 0.02, dx: 0, sq: 1.02 }, { hx: -23, hy: -62, ox: 30, oy: -76, q2: 1, tw: 0.27, dx: 10, sq: 0.9 }), s: { hx: -30, hy: -46, ox: 26, oy: -66, q: 1, tw: 0, sq: 1.05 }, c: { hx: -31, hy: -34, hz: 0.5, ox: 28, oy: -78, q: 1, q2: 1, tw: -0.24, dx: -8, sq: 0.98 }, f: (s, A) => ({ hx: -30 + 3 * Math.sin(A.t * 38), hy: -36, ox: 28, oy: -72, q: 1, q2: 1, tw: -0.14 + 0.07 * Math.sin(A.t * 38 - 0.8), dx: -4 }), r: { hx: -25, hy: -38, ox: 25, oy: -54, q: 1, tw: 0.04 } }
  };

  /* ============================================================ Cetus. His own units: the approved picture (feet on y 0, snout to the left at -115, fluke at the right); FK of a unit of the kit */
  const HIDE = '#2A7F86', HIDE_D = '#17525F', HIDE_L = '#6FC0B2', CREAM = '#E4ECDC', CREAM_D = '#8FB0A4', MAW = '#5A1424', TUSK = '#FFF3D6', FINC = '#E3A24B', FINC_D = '#A8602A', HOLE = '#122F38', FK = 0.74, RS = 1.12, LWC = 3.2;
  const barnacle = (c, x, y, r) => { toon(c, (cc) => { cc.moveTo(x - r, y + r * 0.7); cc.lineTo(x - r * 0.55, y - r * 0.7); cc.quadraticCurveTo(x, y - r * 1.05, x + r * 0.55, y - r * 0.7); cc.lineTo(x + r, y + r * 0.7); cc.quadraticCurveTo(x, y + r * 1.2, x - r, y + r * 0.7); cc.closePath(); }, '#D8CDB4', { sh: r * 0.4, lw: 1.8 }); c.fillStyle = '#4A3E44'; c.beginPath(); ell(c, x, y - r * 0.62, r * 0.36, r * 0.2, 0); c.fill(); };
  /** A round eye, no slit: he is no lizard. (lx, ly) where he looks; the brow lies over it like a lid. */
  const LOOK = [-2.4, 1.4], EYE = [-13, -68], eyeOf = (c, x, y, r, lx, ly) => {
    c.fillStyle = dk(HIDE, 0.3); c.beginPath(); ell(c, x + 1, y + r * 0.26, r * 1.42, r * 1.2, 0.1); c.fill(); toon(c, (cc) => circ(cc, x, y, r), '#FFF4C8', { sh: 0, lw: 2.6 }); c.save(); c.beginPath(); circ(c, x, y, r); c.clip();
    c.fillStyle = '#F0A93A'; c.beginPath(); circ(c, x + lx, y + ly, r * 0.62); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, x + lx * 1.1, y + ly * 1.1, r * 0.33); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x + lx - r * 0.26, y + ly - r * 0.28, r * 0.17); c.fill(); c.restore();
  };
  const tuskP = (x, y, h, w, b) => (cc) => { cc.moveTo(x - w, y + 3); cc.quadraticCurveTo(x - w * 0.9 + b * 0.2, y - h * 0.55, x + b, y - h); cc.quadraticCurveTo(x + w * 0.7 + b * 0.55, y - h * 0.42, x + w, y + 3); cc.closePath(); }, tusk = (c, x, y, h, w, b) => toon(c, tuskP(x, y, h, w, b), TUSK, { sh: 1.4, lw: 2.6 });
  /** The comb of baleen in the upper jaw, frayed at its lower edge: a whale has no row of teeth. */
  const BALEEN = [[-93, -74, 1], [-96, -62], [-92, -54], [-82, -50.4], [-70, -46], [-58, -42.4], [-46, -39.6], [-34, -38.6], [-24, -41], [-19, -52, 1], [-58, -66]];
  const SKULL = [[24, -50], [27, -74], [20, -98], [5, -115], [-17, -124], [-42, -123], [-62, -114], [-76, -101], [-85, -95.6], [-94, -98], [-103, -94], [-108, -85], [-106, -75], [-98, -69.4], [-84, -66], [-66, -61], [-46, -55], [-26, -48], [-8, -43], [10, -41]];
  /** Skull and upper jaw, on the hinge (4, -46). The lower lip is drawn over it: his mouth shuts like a scoop. */
  function skull(c) {
    shape(c, BALEEN, '#F3E3B4', { sh: 0, lw: 2.4 }); inside(c, BALEEN, () => lines(c, [-90, -84, -78, -72, -66, -60, -54, -48, -42, -36, -30, -25].map((x) => [[x + 1.6, -76], [x - 1.4, -37]]), '#A87F4C', 1.7), 2.4);
    shape(c, SKULL, HIDE, { sh: 6 });
    inside(c, SKULL, () => {
      shape(c, [[8, -107], [-17, -117], [-40, -116], [-59, -108], [-72, -98], [-68, -112], [-42, -132], [2, -126]], HIDE_L, { sh: 0, lw: 0 }); shape(c, [[-87, -92], [-94, -93.6], [-101, -90], [-103, -83], [-112, -88], [-102, -102], [-88, -100]], HIDE_L, { sh: 0, lw: 0 });
      c.fillStyle = HIDE_D; c.beginPath(); for (const [x, y, r] of [[15, -86, 4], [18, -72, 2.8], [8, -97, 3], [-50, -105, 3], [-40, -108, 2], [-57, -99, 2]]) ell(c, x, y, r, r * 0.75, 0.3); c.fill();
      lines(c, [[[-110, -77], [-88, -72], [-64, -67], [-36, -57], [-10, -49], [14, -46]]], dk(HIDE, 0.36), 2.4); lines(c, [[[-68, -99], [-62, -89], [-66, -80]], [[-77, -96], [-72, -87], [-75, -79]], [[-85, -92], [-81, -85], [-83, -79]]], dk(HIDE, 0.4), 2.6);   // the wrinkles of a snarl
    }, LWC);
    toon(c, (cc) => ell(cc, -99, -87, 4.6, 2.9, -0.6), HOLE, { sh: 0, lw: 1.4 }); shape(c, [[-46, -119], [-40, -128], [-26, -130], [-15, -121], [-22, -116], [-36, -116]], HIDE, { sh: 1.6, lw: 2.6 }); toon(c, (cc) => ell(cc, -31, -127, 6, 2, -0.02), HOLE, { sh: 0, lw: 1.2 });   // nostril, blowhole
    eyeOf(c, EYE[0], EYE[1], 10.4, LOOK[0], LOOK[1]); shape(c, [[-41, -68], [-33, -79], [-14, -87.4], [5, -87], [11, -80], [2, -76], [-14, -74], [-28, -66]], HIDE_D, { sh: 0, lw: 2.8, hl: [-14, -82, 9, 1.8, -0.12] }); barnacle(c, 14, -93, 4.4); barnacle(c, 19, -83, 3.2); barnacle(c, 0, -110, 3.4); return { eyes: [EYE[0], EYE[1] + 1.2] };
  }
  const JAW = [[22, -52], [4, -47], [-18, -49], [-42, -55], [-66, -60], [-88, -61], [-106, -60], [-114, -52], [-113, -34], [-104, -15], [-86, 1], [-58, 11], [-28, 12.6], [0, 7], [20, -8], [30, -30]];
  /** Lower jaw: a scoop with a thick lip, the front of the pleated throat, two tusks that stand up over the snout when the mouth is shut. */
  function lowerJaw(c) {
    shape(c, JAW, CREAM, { sh: 7 });
    inside(c, JAW, () => {
      lines(c, [[[-114, -40], [-92, -28], [-62, -23], [-30, -25], [8, -40]], [[-112, -29], [-88, -16], [-58, -11], [-26, -13], [16, -33]], [[-104, -14], [-78, -3], [-50, 1.4], [-18, -1], [24, -21]], [[-84, 3], [-56, 9], [-26, 9], [6, 2]]], CREAM_D, 2.8);
      shape(c, [[34, -64], [4, -56], [-18, -58], [-42, -64], [-66, -69], [-90, -70], [-124, -68], [-122, -46], [-108, -49], [-88, -48], [-66, -47], [-42, -42], [-18, -37], [4, -36], [32, -42]], HIDE, { sh: 0, lw: 2.6 }); lines(c, [[[-104, -57], [-88, -57], [-66, -56], [-42, -51]]], HIDE_L, 3);
    }, LWC);
    barnacle(c, -97, -42, 3.6);
  }
  const TK1 = [-88, -57, 35, 7.4, -7], TK2 = [-57, -54, 20, 5.6, -3], tusks = (c) => { tusk(c, ...TK1); tusk(c, ...TK2); };   // they stand up over the lip and are drawn live: a picture with them in it would be a third larger
  /** What lies between the jaws, live: the tongue and the tusk on his far side. It is drawn before the skull, the lower lip after it. */
  const TONG = [[4, -38], [-14, -56], [-40, -67], [-64, -69], [-78, -61], [-60, -42], [-14, -32]];
  /** A fan of skin on rays, its root on (0, 0), open to the right: his ear. */
  const EAR = [[-5, 8, 1], [-4, -9], [6, -29], [18, -43, 1], [21, -30], [35, -34, 1], [33, -20], [46, -17, 1], [39, -5], [46, 5, 1], [32, 7], [27, 16, 1], [11, 13]], EARR = [[[2, -3], [9, -21], [17, -38]], [[3, -1], [17, -15], [33, -31]], [[5, 1], [22, -6], [42, -14]], [[5, 4], [22, 4], [42, 6]]];
  /** The blade of a flipper: from the wrist (0, 0) out to the left, scalloped behind, three finger bones under the skin. */
  const BLADE = [[10, -9], [-6, -11], [-26, -9], [-46, -3], [-58, 5, 1], [-46, 7], [-42, 11.4, 1], [-30, 9.6], [-24, 14, 1], [-11, 11], [-3, 14.6, 1], [9, 8.6], [14, -1]], BLADES = [[-3, 14.6, 1], [-11, 11], [-24, 14, 1], [-30, 9.6], [-42, 11.4, 1], [-46, 7], [-58, 5, 1], [-44, 3.4], [-24, 5.4], [-4, 7], [12, 3], [9, 8.6]], BONES = [[[0, -4], [-20, -2], [-46, 5]], [[4, 0], [-10, 4], [-27, 11]], [[8, 1], [3, 7], [-1, 13]]];
  function blade(c, col) {
    const B = BLADE; shape(c, B, col, { sh: 3.6, lw: 3.4, hl: [-18, -6.6, 9, 1.7, -0.1] }); inside(c, B, () => { lines(c, [[[0, -4], [-20, -2], [-46, 5]], [[4, 0], [-10, 4], [-27, 11]], [[8, 1], [3, 7], [-1, 13]]], dk(col, 0.36), 1.9); c.fillStyle = dk(col, 0.22); c.beginPath(); ell(c, -8, -4, 3.4, 2, 0.1); ell(c, -30, -3, 2.8, 1.6, 0.2); c.fill(); }, 3.4);
    c.fillStyle = col; c.beginPath(); ell(c, 5, -2, 8, 6, 0.3); c.fill();
  }
  const FLKL = [[[-5, -6], [-18, -15], [-35, -27]], [[5, -7], [18, -17], [34, -28]], [[0, 2], [0, -10]]], FLK = [[-8, 9], [-9, -4], [-21, -10], [-37, -20], [-47, -36, 1], [-30, -32], [-13, -26], [0, -16, 1], [13, -27], [30, -33], [47, -38, 1], [38, -21], [22, -10], [9, -3], [8, 9], [0, 11.6]], SCT = [[-11, 6, 1], [-5, -6], [4, -12], [15, -15, 1], [9, -6], [10, 6, 1]];
  function fluke(c) {   // the tail comes in at (0, 8); both lobes sweep up and out
    const F = FLK;
    shape(c, F, HIDE, { sh: 3.8, hl: [-24, -20, 8, 2.2, 0.55] }); lines(c, FLKL, dk(HIDE, 0.34), 2);
  }
  const scute = (c) => shape(c, SCT, FINC, { sh: 2.4, lw: 2.8 });
  const BLADEF = flat((c) => sp(c, BLADE), 3.4), BLADED = flat((c) => sp(c, BLADES), 0), FLUKE = flat((c) => sp(c, FLK), 2.8), SCUTE = flat((c) => sp(c, SCT), 2.8), TONGUE = flat((c) => sp(c, TONG), 2.6), FANG = flat(tuskP(-102, -60, 22, 5, -5), 2.6), TUSK1 = flat(tuskP(...TK1), 2.6), TUSK2 = flat(tuskP(...TK2), 2.6), EARF = flat((c) => sp(c, EAR), 3);
  /** Fans on (x, y), turned by a, k large, ky: how far they are spread. One list = one drawing: first the ink of all, then the skin, then the rays. */
  function fans(ctx, C, L) {
    const P = (F, w, x, y, a, k, ky) => { const c = Math.cos(a), n = Math.sin(a); F[w].forEach((q, i) => { const u = q[0] * k, v = q[1] * k * ky; ctx[i ? 'lineTo' : 'moveTo'](x + c * u - n * v, y + n * u + c * v); }); ctx.closePath(); }; for (const [w, h] of [['o', TINK], ['i', C(FINC)]]) { ctx.beginPath(); for (const [F, , x, y, a, k, ky] of L) P(F, w, x, y, a, k, ky); ctx.fillStyle = h; ctx.fill(); }
    const R = []; for (const [, Y, x, y, a, k, ky] of L) { const c = Math.cos(a), n = Math.sin(a); for (const r of Y) R.push(r.map((q) => [x + (c * q[0] - n * q[1] * ky) * k, y + (n * q[0] + c * q[1] * ky) * k])); } bands(ctx, R, 2.3, C(FINC_D));
  }
  /** One heave takes 0.9 s. p 0..1: the flippers swing forward and are set down (to .32), the chest is lifted over them and the throat stretches (to .62), the belly comes down (.76) with a thud, a hump runs back along him and the tail follows. */
  const lift = (p) => (p < 0.3 ? 0 : p < 0.6 ? ease((p - 0.3) / 0.3) : p < 0.78 ? 1 - Math.pow((p - 0.6) / 0.18, 2) : 0), thud = (p) => { const u = p < 0.76 ? p + 0.24 : p - 0.76; return Math.exp(-u * 13) * Math.cos(u * 26); };
  const SPINE = [[-18, -41, 28], [2, -45, 37], [28, -44, 41], [54, -38, 37], [77, -30, 28], [98, -24, 19], [117, -25, 12], [131, -35, 8], [137, -50, 6]];
  /** Edge points of a body along S = [[x, y, half width], ...]: side 1 the back, -1 the belly; a: how far out (1 = the skin), g: so much further. */
  function rimAt(S, i, a, g) { const p = S[i], b = S[Math.max(0, i - 1)], d = S[Math.min(S.length - 1, i + 1)], dx = d[0] - b[0], dy = d[1] - b[1], l = Math.hypot(dx, dy) || 1, q = p[2] * a + g; return [p[0] + dy / l * q, p[1] - dx / l * q]; }
  function hull(ctx, S, a, b, ga, gb, i0, i1, round) {
    const T = [], U = []; for (let i = i0; i <= i1; i++) { T.push(rimAt(S, i, a, ga)); U.push(rimAt(S, i, b, -gb)); } ctx.beginPath(); const run = (P, on) => { if (on) ctx.lineTo(P[0][0], P[0][1]); else ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); const z = P[P.length - 1]; ctx.lineTo(z[0], z[1]); };
    run(T); U.reverse(); run(U, true); if (round) { const p = S[i0], q = U[U.length - 1], r = p[2] * 1.05 + ga; ctx.quadraticCurveTo(q[0] - r * 0.95, q[1] - r * 0.1, p[0] - r * 0.98, p[1]); ctx.quadraticCurveTo(T[0][0] - r * 0.95, T[0][1] + r * 0.1, T[0][0], T[0][1]); } ctx.closePath();
  }
  MOUNTS.cetus = { r() { /* RIG draws it */ }, box: { x0: -110, y0: -130, w: 220, h: 150 }, rate: 2, size: 250, fate: 'crumble', body: [0, -34, 80, 36] }; K.MOUNT_OF.andromeda = 'cetus';

  /** When the chain has come down in front of him: he rides the thud out, head and tail swing after it and die away. */
  const thump = (A, o) => { const q = num(A.since, 0), d = Math.exp(-q * 3.4), c = Math.cos(q * 12.5), n = Math.sin(q * 12.5); return Object.assign({ hv: 0, by: 3 + 9 * d * c, bz: 9 * d * n, bx: -5 * d * n, roll: 0.055 * d * n, hd: 0.02 - 0.16 * d * c, J: 0.36 + 0.42 * d * Math.max(0, n), tl: Math.min(0.1, -0.6 * d * n), sy: 1 - 0.05 * d * c, sx: 1 + 0.035 * d * c }, o); };
  RIG.cetus = {
    h: 112, lw: LWC, seat: [27, -80], tau: { J: 0.035, tl: 0.05, hd: 0.05 }, mode: K.mtMode, rider: K.mtRider, crumble: true, sinks: true, hers: { round_chain: 1, tide_and_chain: 1, chain_lash: 1, rock_throw: 1, big_snap: 1 }, kin: {}, brake: { by: 0, hv: 0.5, hd: 0.12, J: 0.7 },
    pieces: { skull: { box: { x0: -113, y0: -130, w: 143, h: 95 }, draw: skull }, jaw: { box: { x0: -118, y0: -73, w: 151, h: 89 }, draw: lowerJaw }, blade: { box: { x0: -62, y0: -14, w: 79, h: 32 }, draw: (c) => blade(c, HIDE) }, bladeF: { box: { x0: -62, y0: -14, w: 79, h: 32 }, draw: (c) => blade(c, dk(HIDE, 0.2)) }, fluke: { box: { x0: -50, y0: -41, w: 100, h: 56 }, draw: fluke }, barn: { small: true, box: { x0: -14, y0: -13, w: 28, h: 26 }, draw(c) { barnacle(c, -4, 0, 6); barnacle(c, 6.6, -4, 4.4); barnacle(c, 4, 6.4, 3.6); } } },
    rest: K.mtRest({ step: 1.11, gait: 1, hv: 1, pd: 0, J: 0.36, hd: 0, tl: 0, fl: 0 }),   // pd: the flippers go on with the road while the body does something else
    moves: {
      big_snap: { fs: 0.34, w: (s, A) => { const e = e01(s), q = 0.6 * Math.sin(A.t * 34) * e; return { hv: 0, bx: 6 + 16 * e + q, by: 3 - 9 * e, bz: -4 - 46 * e, J: 0.36 + 0.5 * ease(clamp(e * 1.7, 0, 1)) + 0.14 * e, hd: 0.02 + 0.19 * e, tl: -0.5 * e, sy: 1 + 0.06 * e, sx: 1 - 0.03 * e }; },
        s: { hv: 0, J: 1, bz: 22, hd: 0.08, bx: -4 }, c: { hv: 0, J: 0, bz: 62, by: 13, bx: -8, hd: -0.13, sx: 1.07, sy: 0.94, tl: -0.25 }, f: (s, A) => ({ hv: 0, J: 0.03, bz: 50, by: 9, bx: -6 + 7 * Math.sin(A.t * 37), hd: -0.04 + 0.1 * Math.sin(A.t * 37 + 0.9), roll: 0.05 * Math.sin(A.t * 37 - 0.6) }), r: (s, A) => ({ hv: 0, J: 0.12 + 0.1 * Math.max(0, Math.sin(A.t * 11)), bz: 8, by: 2, hd: 0.03 * Math.sin(A.t * 11) }) },
      round_chain: { fs: 0.16, w: (s, A) => { const U = num((s.art || {}).turn01, 0), h = num((s.art || {}).turn, 0) > 0 ? Math.sin(PI * clamp((U - 0.03) / 0.2, 0, 1)) : 0; return { hv: 0, by: -8 * h + 7 * U, bz: -4 + 6 * U - 20 * Math.sin(U * PI), bx: 16 * Math.sin(U * TAU), roll: 0.075 * Math.sin(U * TAU - 0.6), J: 0.32 + 0.2 * Math.sin(U * TAU), hd: 0.05 - 0.13 * U + 0.1 * h, tl: -0.25 * Math.sin(U * PI) }; }, c: { hv: 0, by: 11, sy: 0.94, sx: 1.05, J: 0.12, hd: -0.13 }, f: (s, A) => thump(A), r: (s, A) => thump(A) },
      tide_and_chain: { fs: 0.26, w: (s, A) => (!tailTurn(s, 'w') ? RIG.cetus.moves.round_chain.w(s, A) : ((e, n) => ({ hv: 0, by: 5 * e, bx: -8 * e, roll: -0.07 * e + 0.02 * n, bz: -8 * e, J: 0.36 + 0.3 * e + 0.1 * n, hd: -0.02 - 0.12 * e + 0.05 * n, tl: -0.15 - 0.85 * e }))(e01(s), Math.sin(9 * clamp(num(s.telegraph, 0), 0, 1)))), s: (s) => (!tailTurn(s, 's') ? { hv: 0, by: 7, hd: -0.06 } : { hv: 0, tl: 0.55, roll: 0.02 }), c: (s, A) => (!tailTurn(s, 'c') ? { hv: 0, by: 11, sy: 0.94, sx: 1.05, J: 0.12, hd: -0.13 } : (A.tld = A.t, 0) || { hv: 0, tl: 1, roll: 0.07, bx: 10, by: -3, J: 0.5, hd: 0.08 }), f: (s, A) => (!tailTurn(s, 'f') ? thump(A) : { hv: 0, tl: 1.7, roll: 0.05, bx: 7, J: 0.4, hd: 0.06 }), r: (s, A) => (A.t - num(A.tld, -9) < 1.4 ? { hv: 0, by: 2, J: 0.42, hd: 0.04, tl: 1.7 * (1 - ease(seg(A.T, 0.03, 0.5))) } : thump(A)) },
      chain_lash: { fs: 0.26, w: (s) => { const e = e01(s); return { hv: 0, bx: 2 + 17 * e, by: 1 + 5 * e, bz: 4 - 42 * e, roll: 0.09 * e, hd: 0.01 + 0.19 * e, J: 0.24 + 0.4 * e, tl: -0.6 * e, sy: 1 - 0.03 * e }; }, s: { hv: 0, by: -3 }, c: { hv: 0, by: 8, bz: 12, roll: -0.045, hd: -0.16, J: 0.05, bx: -5 }, f: { hv: 0, by: 6, bz: 8, roll: -0.03, hd: -0.12, J: 0.1 }, r: { hv: 0, by: 2, J: 0.3 } },   // his head goes down so that her chain passes over it
      rider: { w: (s) => { const e = e01(s), n = Math.sin(9 * clamp(num(s.telegraph, 0), 0, 1)); return { hv: 0, by: 1 + 5 * e, bz: -32 * e, bx: 18 * e, roll: 0.08 * e + 0.025 * n, tl: -0.65 * e, hd: 0.03 + 0.06 * e + 0.07 * n, J: 0.3 + 0.14 * e + 0.16 * n }; }, /* n: he tosses his head and never stands still under her */ s: { hv: 0, by: -3 }, c: { hv: 0, by: 6, bz: 6, roll: -0.03, hd: -0.12, J: 0.1 }, f: { hv: 0, by: 3, hd: -0.08, J: 0.2 }, r: { hv: 0, by: 1, J: 0.36 } }
    },
    aim(s, A, Q) {
      if (!K.mtAim(this, s, A, Q)) { if (A.M === 'broken') Object.assign(Q, { hv: 0, by: 9 + 1.4 * Math.sin(A.t * 2.6), hd: -0.13 + 0.02 * Math.sin(A.t * 2.6), J: 0.3 + 0.05 * Math.sin(A.t * 2.6 + 1), sy: 0.93, sx: 1.04, fl: 0 }); else if (A.M === 'roar') Object.assign(Q, { hv: 0, by: -7, hd: 0.2 + 0.02 * Math.sin(A.t * 23), J: 0.9 + 0.06 * Math.sin(A.t * 31), bz: 5, sy: 1.04, tl: -0.6 }); else if (A.M === 'freed') Object.assign(Q, { hv: 0, J: 0.1, hd: 0 }); }
      Q.pd = A.part === 'w' || A.part === 'r' && !(A.M.indexOf('big_snap') === 0 && A.T < 0.5) ? 0.8 : 0;
      const paid = num((s.art || {}).paid, 0), bt = A.beat = paid > 0 && A.part !== 'w' && A.part !== 's' && A.part !== 'c' ? ease(seg(paid, 0.03, 0.17)) * (1 - ease(seg(paid, 0.84, 0.97))) : 0;   // a right answer: he lies there, his chin on the sand and his tongue out, until he looks up again
      if (bt > 0) { const w = Math.sin(A.t * 4.4), L = { hv: 0, pd: 0, by: 13 + 1.6 * w, bz: 6, hd: -0.17 + 0.014 * w, J: 0.46 + 0.05 * w, sy: 0.92 - 0.012 * w, sx: 1.05 + 0.008 * w, roll: 0.035 + 0.008 * Math.sin(A.t * 2.2), bx: 2, gait: 0.2 }; for (const k in L) Q[k] = lerp(num(Q[k], 0), L[k], bt); }
      K.mtLazy(this, s, A, Q);
    },
    draw(ctx, id, s, A, R, o) {
      { const need = clamp(R.ps * FK / 1.08, 0.25, 4), to = Math.pow(2, Math.ceil(2 * Math.log2(need * 4) - 1e-6) / 2) / 4; if (A.b > need * 1.45) { A.b = to; R.b = to; } if (A.rb && A.rb.b > need * 2.4) A.rb.b = to; }
      const v = A.v, t = A.t, H = this.h, hid = s.dim && Math.abs(SC.t - A.t) < 0.3 && s.scene !== 'join' ? seg(SC.st, 0.75, 1.55) : 0, gone = Math.max(num(o.gone, 0), hid), rise = s.rise01 != null ? clamp(num(s.rise01, 1), 0, 1) : 1, wet = gone > 0 || rise < 1, low = gone > 0 ? ease(seg(gone, 0.03, 0.62)) * H * 1.3 : rise < 1 ? H * 1.3 * (1 - ease(seg(rise, 0.14, 0.94))) : 0, big = gone > 0 ? 1 - ease(seg(gone, 0.86, 1)) : ease(clamp(rise * 5, 0, 1)), ga = ctx.globalAlpha, C = (h) => K.rigCol(h, R.fl); if (hid >= 1) { K.rigOut(s, 0.2, 0).span01 = 0; return; }   // her betrayal: while she gives you her hand he goes down, one eye last, and swims under the road to you
      A.wt = rise < 1 ? 1 : gone > 0 ? Math.min(1, gone * 8) : Math.max(0, num(A.wt, 0) - A.dt * 3); const PW = 92 * (gone > 0 ? big : Math.max(big * (rise < 1 ? 1 : 0), 0) || ease(num(A.wt, 0)) * 0.9), PH = PW * 0.2, PX = 2, PY = 7;
      if (PW > 4 && num(A.wt, 0) > 0.01) pit(ctx, C, PX, PY, PW, PH, t, clamp(low / H, 0, 1));
      const beast = () => {
        const F = fitOf(), am = A.slow * v.hv, pd = Math.max(am, A.slow * num(v.pd, 0)), p = fract(A.gait), up = lift(p) * am, th = thud(p) * am, br = Math.sin(t * 2.9) * 1.2; ctx.save(); const k = FK * F * (1 + v.bz * 0.0065); ctx.translate(v.bx + A.hitK * 5 * A.hitS, v.by + v.bz * 0.16); ctx.scale(k * v.sx, k * v.sy); ctx.rotate(v.roll + A.hitK * 0.05 * A.hitS);
        // the spine: chest up first, the hump runs back, the tail last
        const tl = v.tl, S = SPINE.map((q, i) => { const u = i / 8, h = lift(fract(p - u * 0.42 + 1)) * am, wag = i > 5 ? (i - 5) * (1.6 * Math.sin(t * 3.1 - i * 0.6) + 5 * lift(fract(p - 0.5 + 1)) * am) : 0, rs = tl < 0 ? -tl * Math.pow(Math.max(0, (i - 3.4) / 4.6), 1.6) : 0; return [q[0] - (i < 4 ? 9 * up * (1 - u) : 0) + rs * 24, q[1] - 17 * h * (1 - 0.35 * u) + th * 2 + br * (i > 0 && i < 5 ? 0.7 : 0) - wag - rs * 74, q[2] * (1 + 0.05 * th) * (i < 5 ? 1 : 1 - 0.1 * rs)]; });
        const J = clamp(v.J + 0.16 * up - 0.16 * Math.max(0, th) + 0.03 * Math.sin(t * 2.9), 0, 1.05), dx = -10 * up, dy = -19 * up + th * 3 + br * 0.5 - 25 * J * J, hd = v.hd + 0.1 * up - 0.04 * Math.max(0, th), sweep = tl > 0.12;
        const spot = (q) => { ctx.save(); ctx.translate(4 + dx, -46 + dy); ctx.rotate(hd); ctx.translate(-4, 46); q(); ctx.restore(); };
        // what the chain does behind him was told by her last frame
        if (A.t - CH.seen < 0.2 && CH.back.length && !(gone > 0)) { const z = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1, L = []; for (const q of CH.back) links(L, q.C.map((c) => { const l = toL(ctx, c[0], c[1]); return [l[0], l[1], c[2] / z]; }), q.size); forge(ctx, L); }
        limb(ctx, R, A, 0, p, pd, v, dx, dy, t);
        // tail and body in one drawing
        if (!sweep) flukeAt(ctx, R, S, 8, 1); const last = sweep ? 5 : 8, wide = LWC * 0.94; hull(ctx, S, 1, -1, wide, wide, 0, last, 1); ctx.fillStyle = TINK; ctx.fill(); hull(ctx, S, 0.06, -0.34, 0, 0, 0, last, 0); ctx.fillStyle = C(HIDE_D); ctx.fill(); if (last > 6) { hull(ctx, S, -0.3, -1, 0, 0, 6, last, 0); ctx.fill(); } hull(ctx, S, 1, 0.02, 0, 0, 0, last, 1); ctx.fillStyle = C(HIDE); ctx.fill(); if (!R.far) { hull(ctx, S, 0.86, 0.66, 0, 0, 1, 5); ctx.fillStyle = C(HIDE_L); ctx.fill(); }
        hull(ctx, S, -0.3, -1, 0, 0, 0, Math.min(last, 6), 0); ctx.fillStyle = C(CREAM); ctx.fill(); hull(ctx, S, -0.86, -1, 0, 0, 1, 5); ctx.fillStyle = C(CREAM_D); ctx.fill();
        { const Q = []; for (const [i, u, z] of [[3, 0.2, 1], [4, 0, 0.94], [4, 0.75, 0.8], [5, 0.5, 0.64]]) { if (i + 1 > last) continue; const a = rimAt(S, i, 1, -3), b = rimAt(S, i + 1, 1, -3); Q.push([SCUTE, lerp(a[0], b[0], u), lerp(a[1], b[1], u), Math.atan2(b[1] - a[1], b[0] - a[0]), z]); } flats(ctx, Q, TINK, C(FINC)); }
        if (v.hv > 0.4 && !(low > 0) && A.slow > 0.9) { const u = fract(p - 0.76 + 1); if (u < 0.5) mtDust(ctx, 58, 5, 34, u * 2, 6, 3); }   // the belly lands
        if (low <= 0) { const D = [], w = 0.6 + 0.4 * lift(fract(p - 0.12 + 1)) * am; for (let i = 0; i < 9; i++) D.push(62 + i * 7.4, 5 + (i % 2) * 2 - i * 0.7, (5 + 3.6 * hash(i * 5.3)) * w); discs(ctx, D, C(SAND), 2.4); }   // the furrow he ploughs
        if (o.rider) { const q0 = rimAt(S, 2, 1, 0), q1 = rimAt(S, 3, 1, 0), x = lerp(q0[0], q1[0], 0.42), y = lerp(q0[1], q1[1], 0.42); K.mtSeat(ctx, id, s, A, R, [x, y - 25.5 * RS + 3, 0], -v.roll * 0.7 + 0.02 * th, null, RS); }
        // throat, open mouth, jaws
        const U = -0.17 + 0.76 * J, Lr = -0.52 * J * J, flare = 0.5 + 0.5 * Math.sin(t * 5.8) + 1.2 * J, rot = (x, y, a) => { const X0 = x - 4, Y0 = y + 46, c = Math.cos(a), n = Math.sin(a); return [4 + X0 * c - Y0 * n, -46 + X0 * n + Y0 * c]; }, hp = (x, y) => { const q = rot(x, y, hd); return [q[0] + dx, q[1] + dy]; };
        { const a = hp(...rot(-46, -9, Lr)), b = hp(...rot(-12, -12, Lr)), T = [[a[0], a[1], 13 + 5 * J], [b[0], b[1] + 2, 20 + 5 * J], [16, -24 - 5 * up - 5 * J * J, 25 + 3 * J], [38, -17, 17]]; hull(ctx, T, 1, -1, 0, wide, 0, 3, 1); ctx.fillStyle = TINK; ctx.fill(); T[3] = [42, -17, 17]; hull(ctx, T, 1, -1, -wide, 0, 0, 3, 1); ctx.fillStyle = C(CREAM); ctx.fill(); bands(ctx, [-0.1, -0.42, -0.74].map((f) => [0, 1, 2, 3].map((i) => rimAt(T, i, f, 0))), 2.3, C(CREAM_D)); }
        spot(() => {
          const a = rot(10, -56, U), b = rot(-30, -54, U), c = rot(-92, -72, U), d = rot(-98, -54, Lr), e = rot(-20, -34, Lr); ctx.beginPath(); ctx.moveTo(12, -46); ctx.lineTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.quadraticCurveTo(lerp(c[0], d[0], 0.5) + 44 + 16 * J, lerp(c[1], d[1], 0.5), d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath(); inked(ctx, C(MAW), 5);
          const hinge = (w, f) => { ctx.save(); ctx.translate(4, -46); ctx.rotate(w); ctx.translate(-4, 46); f(); ctx.restore(); };
          if (J > 0.2) hinge(Lr, () => { flats(ctx, [[TONGUE, 0, 2 - 3 * J, 0, 1]], TINK, C('#D0596A')); }); hinge(Lr, () => flats(ctx, [[FANG, 0, 0, 0, 1]], TINK, C('#E2CFA0')));
          ctx.save(); ctx.translate(4, -46); ctx.rotate(U); ctx.translate(-4, 46); const e0 = K.rigPut(ctx, R, 'skull', 0, 0, 0, 1), bl = fract(t / 3.1) < 0.05 && !A.part, dz = A.M === 'broken' || gone > 0.02 || A.beat > 0.5; if (bl || dz) K.mtLids(ctx, R, e0, HIDE, 13); else if (num(s.telegraph, 0) > 0.02 || num(s.thrall, 1) > 0.05) K.mtEyes(ctx, e0, s, 7);
          if (o.rider) { A.rs = [[-70, lerp(-72, -52, clamp(J * 4, 0, 1))], [-75, lerp(-75, -60, clamp(J * 4, 0, 1))], [-79, -76], [-79, -89], [-76, -98]].map((q) => toC(ctx, q[0], q[1])); A.rn = toC(ctx, -78, -97); } else A.rn = null; ctx.restore();
          hinge(Lr, () => { K.rigPut(ctx, R, 'jaw', 0, 0, 0, 1); if (A.beat > 0.02) lolling(ctx, C, A.beat, t); flats(ctx, [[TUSK1, 0, 0, 0, 1], [TUSK2, 0, 0, 0, 1]], TINK, C(TUSK)); }); hinge(U * 0.5, () => fans(ctx, C, [[EARF, EARR, 14, -66, 0.42 - 0.2 * flare + 0.1 * Math.sin(t * 5.8 - 1.4), 1.1, 0.8 + 0.2 * flare]]));
        });
        if (v.hv > 0.4 && A.slow > 0.9 && low <= 0 || A.M === 'roar') spout(ctx, C, A, p, hp(...rot(-31, -129, U)));
        if (sweep) tailSweep(ctx, R, C, S, s, A, tl); limb(ctx, R, A, 1, p, pd, v, dx, dy, t);
        if (A.rn) {   // the rein: round his snout, and from there to her hand
          const L = links([], curve(A.rs.map((q, i) => { const l = toL(ctx, q[0], q[1]); return [l[0], l[1], i % 4 ? 1 : 0.9]; }), 10), 10); if (A.t - CH.seen < 0.2) { const a = toL(ctx, A.rn[0], A.rn[1]), b = toL(ctx, CH.w[0], CH.w[1]), slack = 6 + 5 * Math.sin(p * TAU); links(L, curve([[b[0], b[1], 1], [lerp(b[0], a[0], 0.5), lerp(b[1], a[1], 0.5) + slack, 1], [a[0], a[1], 1]], 10), 10); forge(ctx, L); discs(ctx, [b[0], b[1], 4.4], C(SKIN), 2.2); } else forge(ctx, L);
        }
        if (A.post) { const f = A.post; A.post = null; f(); }
        if ((A.part === 'c' || A.part === 'f') && A.M.indexOf('big_snap') === 0) { const u = A.since / 0.32; if (u < 1) { const q = hp(-84, -54); biteArcs(ctx, C, q[0], q[1], u); mtDust(ctx, q[0] + 20, 8, 46, u, 7, 5); } }
        ctx.restore();
      };
      if (wet) { ctx.save(); lipLine(ctx, PX, PY, Math.max(PW, 4), PH, t); ctx.lineTo(PX + 180, -420); ctx.lineTo(PX - 180, -420); ctx.closePath(); ctx.clip(); if (low < H * 1.28) { ctx.translate(0, low); beast(); } ctx.restore(); if (gone > 0.5) lastEye(ctx, R, C, PX, PY, gone, t); frontSand(ctx, C, PX, PY, PW, PH, t, low / H, rise < 1 ? rise : 0); } else beast();
      ctx.globalAlpha = ga; K.mtScene(ctx, s, A, 60); K.rigOut(s, 0.95, 0);
    }
  };
  /** His tongue hangs out over the lip, between the two tusks. u 0..1 how far. */
  function lolling(ctx, C, u, t) { const h = 50 * u, w = 3 * Math.sin(t * 4.4); ctx.beginPath(); ctx.moveTo(-58, -58); ctx.quadraticCurveTo(-66, -70, -76, -62); ctx.quadraticCurveTo(-88 + w * 0.4, -62 + h * 0.6, -83 + w, -62 + h); ctx.quadraticCurveTo(-72 + w, -52 + h, -62 + w, -62 + h); ctx.quadraticCurveTo(-56 + w * 0.4, -62 + h * 0.5, -58, -58); ctx.closePath(); inked(ctx, C('#D0596A'), 5); ctx.beginPath(); ctx.moveTo(-68, -56); ctx.quadraticCurveTo(-73 + w * 0.4, -62 + h * 0.5, -72 + w, -64 + h * 0.9); line(ctx, C('#9C3548'), 2.2); }
  const a0 = (C, h) => C(h);
  const fitOf = () => { const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null; return f && f.W > 0 && f.H > f.W ? clamp(lerp(0.86, 1, (f.H / f.W - 1.7) / 0.44), 0.86, 1) : 1; };
  /** The blade of a flipper as it lies: ink, skin, the shade at its hind edge, the finger bones, on our side a wet light. */
  function bladeAt(ctx, h, fl, x, y, a, k, kx, near) {
    const c = Math.cos(a), n = Math.sin(a), at = (q) => { const u = q[0] * k * kx, v = q[1] * k; return [x + c * u - n * v, y + n * u + c * v]; }; flats(ctx, [[BLADEF, x, y, a, k, kx]], TINK, K.rigCol(h, fl)); if (!near) return; ctx.beginPath(); BLADED.i.forEach((q, i) => { const p = at(q); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.fillStyle = K.rigCol(dk(h, 0.26), fl); ctx.fill();
    bands(ctx, BONES.map((P) => P.map(at)), 1.9 * k, K.rigCol(dk(h, 0.36), fl)); { const q = at([-20, -6.4]); ctx.beginPath(); ell(ctx, q[0], q[1], 9 * k, 1.6 * k, a - 0.1); ctx.fillStyle = K.rigCol(HIDE_L, fl); ctx.fill(); }
  }
  /** A flipper: shoulder, elbow, wrist, blade. near 1: the one on our side. */
  function limb(ctx, R, A, near, p, am, v, dx, dy, t) {
    const q = fract(p + (near ? 0 : 0.05)), st = q >= 0.3 && q < 0.8, u = st ? (q - 0.3) / 0.5 : fract(q - 0.8 + 1) / 0.5, sw = st ? 0 : Math.sin(u * PI), fw = st ? lerp(-1, 1, u) : lerp(1, -1, ease(u)), mid = 1 - am, X0 = (near ? 60 : -76) + (near ? 19 : 15) * fw * am, Y0 = (near ? 3 : -5) - (near ? 27 : 22) * sw * am - 20 * v.fl, S0 = near ? [27 + dx * 0.6, -39 + dy * 0.6] : [-14 + dx, -33 + dy * 0.8];
    const E = near ? [lerp(S0[0], X0, 0.8) + 12, Math.min(S0[1] + 6, Y0 - 33) - 6 * (st ? Math.sin(u * PI) * am : 0)] : [lerp(S0[0], X0, 0.55) - 5, Math.min(S0[1], Y0 - 25) - 4], Wr = [X0, Y0 - 6], tilt = (st ? -0.02 + 0.1 * Math.max(0, u - 0.6) : lerp(0.5, -0.32, u)) * am + 0.03 * mid * Math.sin(t * 2.9), k = near ? 1.42 : 1.2;
    if (am > 0.4 && q > 0.3 && q < 0.72) { const g = Math.sin(PI * seg(q, 0.3, 0.72)), D = [], bx = X0 - (near ? 62 : 54); for (let i = 0; i < 5; i++) D.push(bx + i * 7 - 9, Y0 + 7 - 3.4 * g * (1.4 - Math.abs(i - 1.8) * 0.5), (4.4 + 3.2 * hash(i * 3.1 + near)) * g); discs(ctx, D, K.rigCol(SAND, R.fl), 2.2); }   // the sand it pushes up
    // shoulder, elbow, wrist in one bent band, thick to thin; the blade lies between its ink and its colour, so that no seam shows
    const J = curve([[S0[0], S0[1]], [lerp(S0[0], E[0], 0.62), lerp(S0[1], E[1], 0.62) - 4], [E[0], E[1]], [lerp(E[0], Wr[0], 0.5) + (near ? 5 : -3), lerp(E[1], Wr[1], 0.5)], [Wr[0] - 3, Wr[1] - 1], [Wr[0] - 14, Wr[1] + 3]], 10).map((q2, i) => [q2[0], q2[1], (near ? lerp(20, 9.6, Math.pow(i / 10, 0.85)) : lerp(15, 8.4, i / 10))]), col = near ? HIDE : dk(HIDE, 0.2), wide = LWC * 0.94;
    hull(ctx, J, 1, -1, wide, wide, 0, 8, 1); ctx.fillStyle = TINK; ctx.fill(); bladeAt(ctx, near ? HIDE : dk(HIDE, 0.2), R.fl, X0 - 4, Y0 - 2, tilt, k, 1 - 0.1 * sw * am, near); hull(ctx, J, 1, -1, 0, 0, 0, 10, 1); ctx.fillStyle = K.rigCol(near ? mix(HIDE, HIDE_D, 0.55) : col, R.fl); ctx.fill(); if (near) { hull(ctx, J, 0.94, -0.42, 0, 0, 0, 10, 1); ctx.fillStyle = K.rigCol(col, R.fl); ctx.fill(); hull(ctx, J, 0.74, 0.46, 0, 0, 1, 5); ctx.fillStyle = K.rigCol(HIDE_L, R.fl); ctx.fill(); K.rigPut(ctx, R, 'barn', J[6][0] - 1, J[6][1] + 3, 0.5, 0.62); }
  }
  function flukeAt(ctx, R, S, i, k) { const a = S[i], b = S[i - 1], d = Math.atan2(a[1] - b[1], a[0] - b[0]) + PI / 2; const x = a[0], y = a[1] - 2 * k, t = d * 0.75 - 0.12, c = Math.cos(t), n = Math.sin(t); flats(ctx, [[FLUKE, x, y, t, k]], TINK, K.rigCol(HIDE, R.fl)); bands(ctx, FLKL.map((P) => P.map((q) => [x + k * (c * q[0] - n * q[1]), y + k * (n * q[0] + c * q[1])])), 2 * k, K.rigCol(dk(HIDE, 0.34), R.fl)); }
  /** The third turn: his tail, low over the whole road from the right to the left, a crescent of thrown sand behind it. tl .. 1: it strikes, 1.7: it has gone by. */
  function tailSweep(ctx, R, C, S, s, A, tl) {
    const T = road(ctx, s, 200) || [-6, 60, 1.35], a = S[5], P0 = [137, -50, 1], P1 = [184, T[1] * 0.45, 1.2], P2 = [T[0], T[1] + 2, T[2] * 1.02], P3 = [-128, T[1] * 0.7, T[2] * 0.92], u = clamp(tl, 0, 1), w = clamp((tl - 1) / 0.7, 0, 1), at = (f, g) => (g > 0 ? [0, 1, 2].map((q) => lerp(P2[q], P3[q], ease(g)) + (q === 1 ? 14 * Math.sin(g * PI) : 0)) : [0, 1, 2].map((q) => (1 - f) * (1 - f) * P0[q] + 2 * f * (1 - f) * P1[q] + f * f * P2[q])), z = at(u, w);
    if (A.dt > 0) { const L = A.tls || (A.tls = []); L.push([z[0], z[1], z[2], A.t]); while (L.length > 1 && A.t - L[0][3] > 0.13) L.shift(); }
    const L = A.tls || [], strike = A.part === 's' || A.part === 'c' || A.part === 'f'; if (strike && L.length > 1 && A.since < 0.3) { const n = 10, h = 30 * z[2], O1 = [], I1 = [], from = L[0]; void from; for (let i = 0; i <= n; i++) { const f = i / n, q = w > 0 ? (f * 1.5 < 0.5 ? at(lerp(0.5, 1, f * 3), 0) : at(1, w * (f * 1.5 - 0.5))) : at(u * lerp(0.35, 1, f), 0), g = Math.sin(f * PI * 0.5) * h * (1 - seg(A.since, 0.1, 0.3)); O1.push([q[0], q[1] + g * 0.34]); I1.push([q[0], q[1] - g * 0.6]); } const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.85; ctx.beginPath(); O1.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); for (let i = n; i >= 0; i--) ctx.lineTo(I1[i][0], I1[i][1]); ctx.closePath(); inked(ctx, C(SAND_L), 4); ctx.globalAlpha = ga; }
    // the tail leaves the body as its own next piece (same middle, same width), swings out to the right and hooks round to the front
    const A0 = S[4], S6 = S[6], dl = Math.hypot(S6[0] - A0[0], S6[1] - A0[1]) || 1, far = 62 + 34 * Math.min(1, u * 1.3), C1 = [A0[0] + (S6[0] - A0[0]) / dl * far, A0[1] + (S6[1] - A0[1]) / dl * far + 14 * u], C2 = [z[0] + (74 + 60 * w) * u + 6 * (1 - u), z[1] - 26 * (1 - w) - 40 * (1 - u) + 6 * w], B = [], N1 = 10;
    for (let i = 0; i <= N1; i++) { const f = i / N1, g = 1 - f, q = (j) => g * g * g * A0[j] + 3 * g * g * f * C1[j] + 3 * g * f * f * C2[j] + f * f * f * z[j]; B.push([q(0), q(1), lerp(A0[2], 8.5, Math.pow(f, 0.62)) * lerp(1, z[2], f)]); }
    const wide = LWC * 0.94; hull(ctx, B, 1, -1, wide, wide, 0, N1); ctx.fillStyle = TINK; ctx.fill(); hull(ctx, B, 1, -1, 0, 0, 0, N1); ctx.fillStyle = C(HIDE_D); ctx.fill(); hull(ctx, B, 1, 0.02, 0, 0, 0, N1); ctx.fillStyle = C(HIDE); ctx.fill(); hull(ctx, B, 0.84, 0.6, 0, 0, 2, 8); ctx.fillStyle = C(HIDE_L); ctx.fill();
    { const b = B[N1 - 1], d = Math.atan2(z[1] - b[1], z[0] - b[0]) + PI / 2; K.rigPut(ctx, R, 'fluke', z[0], z[1], d, 1.06 * z[2], 1.06 * z[2]); }
    if (strike && A.since < 0.4) { const u2 = A.since / 0.4; mtDust(ctx, z[0] + 20, z[1] + 6, 60, u2, 7, 8); const D = []; for (let i = 0; i < 9; i++) { const h = hash(i * 4.1); D.push(lerp(z[0], T[0] + 70, i / 9), z[1] - 60 * h * Math.sin(u2 * PI) + 4, (2.4 + 3 * h) * (1 - u2 * 0.7) * z[2]); } discs(ctx, D, C(SAND_L), 1.8); }
  }
  /** The shut mouth: two bent streaks meet where it closed, drops fly. */
  function biteArcs(ctx, C, x, y, u) { const o = 1 - (1 - u) * (1 - u), k = 1 - u; ctx.save(); ctx.translate(x - 10, y); ctx.beginPath(); for (const sg of [-1, 1]) { const r = 60 + 16 * o; ctx.moveTo(-r, sg * 4); ctx.quadraticCurveTo(-r * 0.75, sg * (54 + 14 * o), r * 0.2, sg * (58 + 18 * o)); ctx.quadraticCurveTo(-r * 0.55, sg * (54 + 14 * o - 15 * k), -r, sg * 4); } inked(ctx, '#FFF6E0', 4 * k + 0.5); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = PI * 0.62 + i / 6 * PI * 0.76, r0 = 48 + 34 * o, r1 = r0 + 22 * k; ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.8); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.8); } line(ctx, TINK, 7 * k + 0.5); line(ctx, '#FFE98A', 3.6 * k + 0.3); ctx.restore(); }
  /** A whale breathes: sand and spray out of the hole behind his brow, when the belly has come down. */
  function spout(ctx, C, A, p, q) { const u = A.M === 'roar' ? fract(A.t * 1.6) : fract(p - 0.8 + 1) / 0.42, on = A.M === 'roar' || Math.floor(num(A.gait, 0) - 0.8) % 3 === 0; if (!on || u >= 1) return; const D = []; for (let i = 0; i < 7; i++) { const h = hash(i * 3.3), a = -PI / 2 + (i / 6 - 0.5) * 0.9, r = 40 * (0.6 + 0.6 * h) * u; D.push(q[0] + Math.cos(a) * r * 1.1 + 6 * u, q[1] + Math.sin(a) * r * 1.5 + 44 * u * u, (4.2 + 2 * h) * (1 - 0.7 * u)); } discs(ctx, D, C('#EAF3EE'), 1.8); }

  /* ------------------------------------------------------------ the hole in the road he comes out of and goes back into */
  function pit(ctx, C, x, y, w, h, t, deep) {
    const n = 16, rim = (g, z, col) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 1 + 0.05 * Math.sin(i * 2.4) + 0.03 * Math.sin(i * 5.1); P.push(x + Math.cos(a) * (w * r + g), y + Math.sin(a) * (h * r + z)); } ctx.beginPath(); smooth(ctx, P, true); ctx.fillStyle = col; ctx.fill(); };
    rim(5.4, 4.6, TINK); rim(2.8, 2, C(SAND)); rim(-3.4, -2.6, C('#8A6B47')); rim(-9, -5.4, C('#4C3828')); const D = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2, m = 0.7 + 0.5 * Math.sin(t * 9 + i * 2.1) * (deep > 0.02 && deep < 0.99 ? 1 : 0.2); if (Math.sin(a) > 0.2) continue; D.push(x + Math.cos(a) * w, y + Math.sin(a) * h - 2, (3.4 + 3 * hash(i * 7.7)) * Math.max(0.4, m)); } discs(ctx, D, C(SAND_L), 2);
  }
  /** Where the sand lies against him: a bent line from the left end of the hole through its near half to the right end. */
  function lipLine(ctx, x, y, w, h, t) { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, X0 = x + lerp(-1, 1, u) * w, Y0 = y + h * 0.9 * Math.sin(u * PI) + 1.4 * Math.sin(i * 1.7 + t * 6) * Math.sin(u * PI); if (i) ctx.lineTo(X0, Y0); else ctx.moveTo(X0, Y0); } }
  function frontSand(ctx, C, x, y, w, h, t, deep, rise) {
    if (w < 6) return; const D = [], f = deep > 0.01 && deep < 1.2 ? 1 : 0.55; for (let i = 0; i < 15; i++) { const u = i / 14, j = hash(i * 5.3), hop = f * 7 * Math.abs(Math.sin(t * (8 + 3 * j) + i * 2)); D.push(x + lerp(-1, 1, u) * w, y + h * 0.9 * Math.sin(u * PI) + 1 - hop * 0.5, (4 + 4.4 * j) * (0.7 + 0.3 * f)); } discs(ctx, D, C(SAND), 2.2);
    if (f > 0.9 && (rise > 0.1 || deep > 0.05)) { const L = []; for (let i = 0; i < 9; i++) { const u = fract(t * 1.5 + hash(i * 3.3)), h1 = hash(i * 9.1), sg = i % 2 ? 1 : -1; L.push(x + sg * w * (0.3 + 0.7 * h1) + sg * 18 * u, y + h * 0.4 - 78 * u * (1 - u) * (0.6 + h1), 4.4 * (1 - 0.6 * u)); } discs(ctx, L, C(SAND_L), 1.8); }
  }
  /** Last of all one eye: a brow comes up once more out of the sand, looks left and right, shuts, is gone. */
  function lastEye(ctx, R, C, x, y, g, t) {
    const up = ease(seg(g, 0.6, 0.69)) * (1 - ease(seg(g, 0.86, 0.95))); if (up < 0.02) return; const Y0 = y + 6 + 26 * (1 - up), lx = 2.6 * Math.sin(seg(g, 0.68, 0.84) * TAU), shut = g > 0.845 || g > 0.755 && g < 0.775; ctx.save(); ctx.translate(x - 6, Y0); ctx.beginPath(); ctx.moveTo(-25, 6); ctx.quadraticCurveTo(-23, -20, -2, -25); ctx.quadraticCurveTo(20, -24, 25, 6); ctx.closePath(); inked(ctx, C(HIDE), 5.4); ctx.beginPath(); circ(ctx, 0, -9, 10); inked(ctx, C(shut ? HIDE_D : '#FFF4C8'), 4); if (shut) { ctx.beginPath(); ctx.moveTo(-10, -9); ctx.quadraticCurveTo(0, -2, 10, -9); line(ctx, TINK, 2.6); } else { ctx.beginPath(); circ(ctx, lx, -8.4, 6.2); ctx.fillStyle = C('#F0A93A'); ctx.fill(); ctx.beginPath(); circ(ctx, lx * 1.15, -8.2, 3.3); ctx.fillStyle = TINK; ctx.fill(); ctx.beginPath(); circ(ctx, lx - 3, -11.6, 1.9); ctx.fillStyle = '#FFFFFF'; ctx.fill(); } ctx.beginPath(); ctx.moveTo(-13, -15); ctx.quadraticCurveTo(0, -23, 13, -18); line(ctx, TINK, 6.4); line(ctx, C(HIDE_D), 3); ctx.restore(); void t;
  }

  /* ============================================================ the stone on its way (fight.js: fly 0..1 to its mark, back 0..1 home on its chain, roll) */
  X.PJ.chain_rock = (ctx, x, y, ang, s) => {
    const fly = clamp(num(s.fly, num(s.u01, 1)), 0, 1), back = clamp(num(s.back, 0), 0, 1), lies = fly >= 1 && !(back > 0), z = ctx.getTransform ? ctx.getTransform() : null; let px = x, py = y + (fly >= 1 ? 7 : 0) - 7 * Math.abs(Math.sin(back * PI * 3)) * (1 - back); if (back > 0) { const H = s._hand, u1 = 1 - num(s.u01, 1); py += Math.max(0, num(s.dalt, 17) - 17) + (H && H.got ? num(H.alt, 0) * u1 * u1 : 0); }   // home again on the road, dragged by the tight chain; at her feet it breaks and the cuff is free (Q.brk)
    if (z) { const mix2 = (C, u) => { if (!C) return; const l = toL(ctx, C[0], C[1]); px = lerp(l[0], px, u); py = lerp(l[1], py, u); }; if (fly < 0.3 && !(back > 0)) mix2(CH.from, ease(fly / 0.3)); }
    const r = ROCK * 1.12; if (z) { const c = toC(ctx, px, py); CH.rock = [c[0], c[1], c[2] * 1.12]; } CH.fly = fly; CH.home = back; CH.here = true;
    if (lies || back > 0) { ctx.save(); ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, px, py + 15, r * 1.05, r * 0.26, 0); ctx.fill(); ctx.restore(); }
    rock(ctx, px, py, r, num(s.roll, 0), num(s.roll, 0) * 0.3 + 1);
  };
  X.HAND_SHOT.chain_rock = 'o'; X.RIB.chain_rock = 0;

  /* ============================================================ her betrayal, and how she joins: on foot, live */
  Object.assign(FT.andromeda.figs, {
    an_give: ['cast', 0, BASE({ legPose: 'plant', by: 0, hip: 1.6, mouth: 'smirk', headTilt: 0.08 })], an_bye: ['cast', 0, BASE({ legPose: 'plant', by: 0, hip: -1.8, mouth: 'smirk', eyes: 'shut', headTilt: -0.2 })],
    an_look: ['cast', 0, BASE({ legPose: 'plant', by: 0, hip: 1, mouth: 'o', headTilt: 0.12 })], an_free: ['cast', 0, BASE({ legPose: 'wide', by: 0, mouth: 'open', headTilt: 0.05 })]
  });
  FT.andromeda.moves.an_scene = { fig: { get c() { return SC.fig; } }, c: () => SC.v };
  /** The chain while a scene plays: from her hand to your wrist, or off her and into a heap at her feet. */
  function sceneChain(ctx, A, Q, W, O) {
    if (SC.drop >= 0) {
      const u = SC.drop, n = 20, L = []; if (u >= 1) { heap(ctx, -4, 1, 1); return; } const e = u * u; for (let i = 0; i <= n; i++) { const a = i / n, b = a * PI, x = lerp(lerp(W[0], O[0], a), -22 + 36 * a + 5 * Math.sin(a * 17), Math.min(1, e * 1.4)), y0 = lerp(W[1], O[1], a) + 34 * Math.sin(b); L.push([x, Math.min(0, lerp(y0, 40 - 24 * Math.sin(b), e)) + 2.4 * Math.sin(a * 23) * e, 1]); } Q.front.push({ p: L, size: LINK * 1.04 }); return;
    }
    const T = SC.to; if (!T) return; const L = [], c = SC.cut; for (let i = 0; i <= 14; i++) { const a = i / 14, x = lerp(W[0], T[0], a), y = lerp(W[1], T[1], a) + (SC.sag + 2 * Math.sin(A.t * 9 + a * 5)) * Math.sin(a * PI); L.push([lerp(x, W[0] + 5 * Math.sin(a * 5 + A.t * 8) * a, c), lerp(y, W[1] + 34 * a, c), 1]); } Q.front.push({ p: L, size: LINK });
  }
  /** Her chain lying in a heap on the road: three flat rings of links over one another, the open cuff in front. */
  function heap(c, x, y, k) { for (const [dx, dy, rx, ry, a0] of [[-3, -1, 17, 4.6, 0.3], [5, -4.6, 13, 3.8, 2.2], [-2, -8.4, 9, 3, 4]]) { const L = []; for (let i = 0; i <= 14; i++) { const a = a0 + i / 14 * 5.9; L.push([x + (dx + Math.cos(a) * rx) * k, y + (dy + Math.sin(a) * ry) * k, 1]); } chain(c, L, LINK * k); } cuff(c, x + 25 * k, y - 4 * k, -0.5, 6.2 * k); }
  { const now0 = chainNow, under0 = hooks.under; void now0;
    FT.andromeda.under = (ctx, N, D, s, A, v, W, O) => { if (N.move !== 'an_scene') return under0(ctx, N, D, s, A, v, W, O); const Q = A.cq = { back: [], front: [], fx: null, held: null }; if (SC.to || SC.drop >= 0) sceneChain(ctx, A, Q, W, O); else { Q.front.push({ p: ftRope(A, 'low', 15, 7.6, W[0], W[1], 0, null, 0, [O[0], O[1]]).map((p) => [p[0], p[1], 1.04]), size: LINK * 1.02 }); } }; }
  /** Paints what draw draws, tinted to the pale gold of those who have joined you: k 0..1. */
  let GC = null;
  function gild(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(200 * z)), H = Math.min(1200, Math.ceil(180 * z));
    if (!GC || GC.width < W || GC.height < H) { GC = document.createElement('canvas'); GC.width = W; GC.height = H; } const g = GC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 26 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.6 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(GC, 0, 0, W, H, -W / 2, -(H - 26 * z), W, H); ctx.restore();
  }
  const BETRAY = () => (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, KP = { rx: null, ry: 0 }, CLICK = -1.15;
  function sceneAndromeda(ctx, x, y, s, old) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), join = s.scene === 'join', Z = s._andr || (s._andr = {}), B0 = BETRAY(); SC.st = st; SC.t = t; let thr = 0, tint = 0, mir = 1, run = false; SC.to = null; SC.cut = 0; SC.drop = -1; SC.sag = 16;
    if (!join && st >= num(B0.awayAt, 3.4)) return old.call(G.ART, ctx, 'andromeda', x, y, s);
    ctx.save(); ctx.translate(x, y);
    if (join) {
      const ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1); thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; tint = up;
      if (up > 0) { const a = Math.sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
      if (st < 0.3) { SC.fig = 'reel'; SC.v = { hx: -28, hy: -50, ox: 26, oy: -54, tw: -0.12 * (1 - st / 0.3), sq: 1.02 }; }
      else if (st < 0.95) { const u = ease(seg(st, 0.3, 0.56)), p = Math.sin(st * 34) * seg(st, 0.5, 0.6); SC.fig = 'knee'; SC.v = mixv({ hx: -26, hy: -42, ox: 20, oy: -40, sq: 0.9, tw: 0 }, { hx: 3 + 2 * p, hy: -31, hz: 0.5, ox: 11 - 2 * p, oy: -35, oz: 0.5, sq: 1, tw: 0.04 }, u); }   // on one knee: she works at the cuff on her wrist
      else { const u = ease(seg(st, 0.95, 1.12)), w = Math.sin((st - 1.3) * 11) * seg(st, 1.3, 1.4); SC.fig = u < 0.5 ? 'up' : 'an_free'; SC.v = mixv({ hx: 3, hy: -31, ox: 11, oy: -35, sq: 0.95 }, { hx: -29, hy: -62, ox: 27 + 4 * w, oy: -70 + 1.5 * w, sq: 1.04, tw: 0.03 * w }, u); SC.drop = seg(st, 1.0, 1.26); }   // off! it falls from her and lies there; both arms up
    } else {
      const hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9), snap = hit + CLICK; mir = num(s.dirX, 1) > 0 ? -1 : 1;
      const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
      thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1); const REST = { hx: -22, hy: -32, ox: 23, oy: -33, sq: 1, tw: 0 }, GIVE = { hx: -22, hy: -32, ox: 31, oy: -39, sq: 1, tw: 0.04 };
      // your wrist, from where she stands: she looks at you, her loose hand is the one on your side
      const e = KP.rx == null ? [50, 0] : [clamp(Math.abs(KP.rx) - 13, 24, 96), clamp(-KP.ry, -20, 74) - 28];
      if (num(s.alt, 0) > 2) { SC.fig = 'air'; SC.v = { hx: -26, hy: -54, ox: 27, oy: -58, sq: 1.05 }; }
      else if (st < hand + 0.35) run = true;
      else if (st < snap) { const u = ease(seg(st, hand + 0.35, hand + 0.6)), k = seg(st, take - 0.1, take), sh = Math.sin((st - take) * 26) * seg(st, take, take + 0.05); SC.fig = 'an_give'; SC.v = mixv(REST, Object.assign({}, GIVE, { ox: lerp(31, Math.min(36, e[0] - 4), k), oy: -39 + 4 * sh + Math.sin(t * 5) * (1 - k) }), u); }   // her hand, please: a hearty shake
      else if (st < hit) { const u = st - snap, back = ease(seg(u, 0.1, 0.34)), w = Math.sin(u * 15) * seg(u, 0.4, 0.5); SC.fig = u < 0.22 ? 'an_give' : 'an_bye'; SC.v = mixv({ hx: 8, hy: -36, hz: 0.6, ox: 30, oy: -40, sq: 1, tw: 0.06 }, { hx: -26, hy: -44, hz: 0, ox: 23 + 5 * w, oy: -70 + 1.6 * Math.abs(w), sq: 1.02, tw: -0.07 + 0.02 * w, dx: -4 }, back); SC.to = e; SC.sag = lerp(12, 20, back); }   // click. One step back, and a little wave with the fingers
      else { const u = st - hit, r = ease(seg(u, 0.12, 0.34)); SC.fig = u < 0.3 ? 'reel2' : 'an_look'; SC.v = mixv({ hx: -30, hy: -54, ox: 27, oy: -58, sq: 1.04, tw: -0.12, dx: -5 }, { hx: -18, hy: -42 - 3 * Math.sin(u * 9) * (1 - seg(u, 0.3, 0.5)), hz: 0.4, ox: 21, oy: -34, sq: 1, tw: 0.02, dx: 0 }, r); SC.to = e; SC.cut = Math.min(1, 1 - Math.exp(-u * 16) * Math.cos(u * 24)); }   // bitten through: the end whips back, she looks at what is left of it
    }
    ctx.scale(mir, 1); const F = Z.s || (Z.s = { uid: 79, view: 'front' }); F.t = t; F.attack = run ? null : 'an_scene'; F.duelPose = run ? null : 'active'; F.attackT = run ? 0 : 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = st; F.reduced = s.reduced; F.speed = run ? num(s.speed, 300) : 0; F.lean = 0; F.art = null;
    K.footShadow(ctx, 1, 0); if (SC.drop >= 1) heap(ctx, -2, 3, 1); gild(ctx, tint, (c) => { K.ftFigure(c, 'andromeda', F, 1, thr, num(s.flash, 0)); }); ctx.restore();
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'andromeda' || !s || (s.scene !== 'join' && s.scene !== 'betray')) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneAndromeda(ctx, x, y, s, old); } catch (e) { K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }
  K.BETRAY_POSE.andromeda = ['strike', 4, 'cast', 0]; K.CU_FACE.andromeda = { ery: 3.2, tilt: 0.16, mouth: 'smirk', lash: true, own: 1 };

  /* ============================================================ the finisher: click, and somebody behind you
   * Origin = where you stand. A hole opens in the sand behind you; then the head of Cetus comes up out of it, the same head as in the fight, nose to the sky, and has a look at you. He ducks; you turn round and nobody is there. Then he comes from below, one jaw on either side of you, and shuts them. He chews, lays his head down on the road, burps, and what you wore on your head rolls out. */
  const GY = 9, UP = PI / 2;
  /** His head and neck, live. x, y the hinge of the jaws, a how far it is turned (0 = nose to the left, UP = nose to the sky), J 0..1.05 mouth, k size, Hx, Hy the hole the neck goes into, look [x, y] and lid 0..1 of his eye. part 0 all, 1 what is behind you, 2 what is before you; under: the clip of the hole for the neck; 3 the neck alone, 4 the head alone (the sand of the rim lies between them when he has put his head down). */
  function rear(ctx, t, o, part, under) {
    const { x, y, a, J, k } = o, U = -0.17 + 0.76 * J, Lr = -0.52 * J * J, rot = (X, Y, w) => { const X0 = X - 4, Y0 = Y + 46, c = Math.cos(w), n = Math.sin(w); return [4 + X0 * c - Y0 * n, -46 + X0 * n + Y0 * c]; }, out = (X, Y) => { const q = rot(X, Y, a); return [x + (q[0] - 4) * k, y + (q[1] + 46) * k]; };
    const hinge = (w, f) => { ctx.save(); ctx.translate(4, -46); ctx.rotate(w); ctx.translate(-4, 46); f(ctx); ctx.restore(); }, head = (f) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k); ctx.translate(-4, 46); f(); ctx.restore(); };
    if (part !== 2) {
      if (part !== 4) { const p = out(16, -54), q = out(56, -56), S = curve([[p[0], p[1], 40 * k], [q[0], q[1], 42 * k], [lerp(q[0], o.Hx, 0.72), lerp(q[1], o.Hy, 0.66), 44 * k], [o.Hx, o.Hy + 40, 46 * k], [o.Hx, o.Hy + 110, 46 * k]], 10).map((r) => [r[0], r[1], r[2]]), lw = 4.4; ctx.save(); if (under) under();
      hull(ctx, S, 1, -1, lw * 0.6, lw * 0.6, 0, 10, 0); ctx.fillStyle = TINK; ctx.fill(); hull(ctx, S, 1, -1, 0, 0, 0, 10, 0); ctx.fillStyle = HIDE_D; ctx.fill(); hull(ctx, S, 1, 0.05, 0, 0, 0, 10, 0); ctx.fillStyle = HIDE; ctx.fill(); hull(ctx, S, -0.25, -1, 0, 0, 0, 10, 0); ctx.fillStyle = CREAM; ctx.fill(); hull(ctx, S, 0.86, 0.62, 0, 0, 1, 8); ctx.fillStyle = HIDE_L; ctx.fill(); bands(ctx, [-0.48, -0.72].map((f) => S.map((r, i) => rimAt(S, i, f, 0))), 2.4, CREAM_D);
      { const Q = []; for (let i = 1; i < 8; i += 2) { const u = rimAt(S, i, 1, -3), w = rimAt(S, i + 1, 1, -3); Q.push([SCUTE, (u[0] + w[0]) / 2, (u[1] + w[1]) / 2, Math.atan2(w[1] - u[1], w[0] - u[0]), 1.25 * k]); } flats(ctx, Q, TINK, FINC); } ctx.restore(); } if (part === 3) return;
      ctx.save(); if (under && a > 0.8) under(); head(() => {
        const A1 = rot(10, -56, U), b = rot(-30, -54, U), c = rot(-92, -72, U), d = rot(-98, -54, Lr), e = rot(-20, -34, Lr); ctx.beginPath(); ctx.moveTo(12, -46); ctx.lineTo(A1[0], A1[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.quadraticCurveTo(lerp(c[0], d[0], 0.5) + 44 + 16 * J, lerp(c[1], d[1], 0.5), d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath(); inked(ctx, MAW, 5);
        hinge(Lr, () => { if (J > 0.12) flats(ctx, [[TONGUE, 0, 2 - 3 * J, 0, 1]], TINK, '#D0596A'); flats(ctx, [[FANG, 0, 0, 0, 1]], TINK, '#E2CFA0'); });
        hinge(U, () => {
          LOOK[0] = num(o.look && o.look[0], -2.4); LOOK[1] = num(o.look && o.look[1], 1.4); skull(ctx); LOOK[0] = -2.4; LOOK[1] = 1.4;
          if (o.lid > 0.02) { ctx.save(); ctx.beginPath(); circ(ctx, EYE[0], EYE[1], 11.6); ctx.clip(); ctx.beginPath(); ctx.rect(EYE[0] - 14, EYE[1] - 14, 28, 2 + 26 * o.lid); inked(ctx, HIDE_D, 3.4); ctx.restore(); ctx.beginPath(); ctx.moveTo(EYE[0] - 22, EYE[1] - 4); ctx.quadraticCurveTo(EYE[0] - 6, EYE[1] - 16, EYE[0] + 18, EYE[1] - 14); line(ctx, TINK, 7); line(ctx, HIDE_D, 4); }
          chain(ctx, curve([[-69, -62, 0.9], [-75, -72, 1], [-79, -86, 1], [-74, -100, 1], [-54, -117, 1], [-24, -127, 1], [6, -118, 1], [24, -98, 0.9]], 18), 10);   // her chain: round the snout and back over his head
        });
      }); ctx.restore();
    }
    if (part !== 1) { ctx.save(); if (under && a > 0.8) under(); head(() => { hinge(Lr, () => { lowerJaw(ctx); tusks(ctx); }); hinge(U * 0.5, () => fans(ctx, (h) => h, [[EARF, EARR, 14, -66, 0.4 + 0.12 * Math.sin(t * 9) - 0.2 * J, 1.1, 0.9 + 0.16 * Math.sin(t * 9 + 1)]])); }); ctx.restore(); }
  }
  /** What rolls out of his mouth when you wore nothing on your head: one of your sandals. */
  function sandal(ctx) { shape(ctx, [[-15, 7], [-13, 2], [-2, 1], [10, 3], [17, 7], [16, 11, 1], [-15, 11, 1]], '#8A5A34', { sh: 1.6, lw: 3 }); ctx.beginPath(); ctx.moveTo(-12, 3); ctx.quadraticCurveTo(-13, -10, -4, -10); ctx.quadraticCurveTo(3, -9, 1, 2); ctx.moveTo(4, 3); ctx.quadraticCurveTo(8, -5, 13, 5); line(ctx, TINK, 5.6); line(ctx, '#C98A4E', 2.8); }
  KILL_X.kill_chain = {
    before(v, o) {
      KP.rx = num(o.rx, 0); KP.ry = num(o.ry, -70); if (v < CLICK - 0.3) return {}; if (v < -0.44) return { anim: 'kneel', animT: 0.6, view: 'back', dx: v > CLICK && v < CLICK + 0.3 ? Math.sin(v * 70) * 1.6 : 0 };   // what is this on my wrist?
      const f = seg(v, -0.24, -0.03); return { anim: v > -0.24 ? 'hurt' : 'kneel', animT: 0.6, view: 'front', dx: Math.sin(v * 64) * (v > -0.24 ? 1.2 : 0.4), dy: -16 * f };   // and what was that behind me?
    },
    victim(v, o, away, V) { V.hide = true; V.alpha = 0; },
    draw(ctx, layer, x, y, v, s) {
      KP.rx = num(s.rx, KP.rx == null ? 60 : KP.rx); KP.ry = num(s.ry, KP.ry); if (s.reduced) return; const away = K.awayOf ? K.awayOf(s, s.rx) : num(s.away, num(s.rx, 0) > 0 ? -1 : 1), t = num(s.t, 0), k = num(s.scale, 1); ctx.translate(x, y); ctx.scale(k, k); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const front = layer !== 'back', C = (h) => h, big = ease(seg(v, -0.44, -0.28)), w = lerp(ease(seg(v, CLICK, -0.92)) * 64, 92, big) * (1 - 0.14 * ease(seg(v, 0.5, 0.8))), hx = lerp(32, 0, big), hy = lerp(-24, GY - 2, big), h = w * 0.19;
      if (v > CLICK && w > 1) {
        const all = v >= 0, duck = v > -0.5 && v < -0.27, o = { Hx: hx, Hy: hy, k: 1, lid: 0.12 }; let show = v > -0.94 && !duck;
        if (v < -0.27) { const u = ease(seg(v, -0.94, -0.72)) * (1 - Math.pow(seg(v, -0.52, -0.4), 1.6)), g = Math.sin(t * 9); show = u > 0.01; Object.assign(o, { k: 0.84, x: hx - 9 + 1.4 * g, y: hy + 118 - 146 * u, a: UP - 0.1 + 0.03 * g, J: 0.12 + 0.34 * seg(v, -0.72, -0.6), look: [3.4 * seg(v, -0.8, -0.7) - 2, 4.4], lid: v > -0.66 && v < -0.61 ? 0.95 : 0.2 }); }
        else if (v < 0) { const u = ease(seg(v, -0.27, -0.09)), c = Math.pow(seg(v, -0.07, 0), 1.7); Object.assign(o, { k: 1.12, x: -5, y: lerp(150, 16, u) - 14 * c, a: UP, J: (0.5 + 0.55 * u) * (1 - c), look: [2, 3], lid: 0.1 }); }
        else {
          const pop = Math.exp(-v * 7) * Math.sin(v * 26), ch = seg(v, 0.12, 0.18) * (1 - seg(v, 0.48, 0.54)), m = Math.max(0, Math.sin((v - 0.12) * 25)) * ch, f = ease(seg(v, 0.52, 0.76)), th = v > 0.76 ? Math.exp(-(v - 0.76) * 9) * Math.cos((v - 0.76) * 30) : 0, burp = v > 0.82 && v < 1.08 ? Math.sin(seg(v, 0.82, 1.08) * PI) : 0;
          Object.assign(o, { k: lerp(1.12, 0.88, f), x: lerp(-5, 30, f) + 3 * Math.sin(v * 25) * ch, y: lerp(2 - 26 * pop - 4 * m, -36 + 3 * th - 3 * burp, f) - 26 * Math.sin(f * PI), a: lerp(UP, 0.05, f) + 0.1 * burp - 0.05 * Math.sin(v * 25) * ch, J: 0.14 * m + 0.17 * seg(v, 0.7, 0.8) + 0.4 * burp + 0.05 * Math.abs(th), look: f > 0.5 ? [-4.2, lerp(1, 3.6, seg(v, 1, 1.2))] : [-2, 1], lid: v < 0.1 ? 0.8 : ch > 0.4 ? 0.42 : v > 1.38 && v < 1.44 ? 0.95 : 0.16 });
        }
        const under = () => { lipLine(ctx, hx, hy, Math.max(w, 4), h, t); ctx.lineTo(hx + 240, hy - 420); ctx.lineTo(hx - 240, hy - 420); ctx.closePath(); ctx.clip(); }, sand = () => frontSand(ctx, C, hx, hy, w, h, t, v < 0.1 ? 0.6 : 0, v < 0.1 ? 0.5 : 0);
        ctx.save(); if (v < -0.27 ? away < 0 : away > 0) ctx.scale(-1, 1);   // he looks at you from your free side and lies down on the side away from her
        if (all ? front : !front) pit(ctx, C, hx, hy, w, h, t, v < 0.1 ? 0.6 : 0);
        if (all && front) { const flat = o.a <= 0.8; if (show) rear(ctx, t, o, flat ? 3 : 0, under); sand(); if (show && flat) rear(ctx, t, o, 4); }
        else if (!all && !front) { if (show) rear(ctx, t, o, v < -0.27 ? 0 : 1, under); if (v < -0.36) sand(); }
        else if (!all && front && v >= -0.36) { if (v > -0.27) rear(ctx, t, o, 2, under); sand(); }
        ctx.restore();
        if (!front && v < -0.7) mtDust(ctx, away * hx, hy + 2, 52, seg(v, CLICK, -0.7), 7, 5); if (front && v > -0.27 && v < 0.15) mtDust(ctx, 0, GY, 90, seg(v, -0.27, 0.15), 9, 6); if (front && v > 0.72 && v < 1.1) mtDust(ctx, away * 44, GY + 6, 52, seg(v, 0.72, 1.1), 7, 5);
      }
      if (!front) return; if (v < 0) { if (v > CLICK) cuffOn(ctx, away, v); return; }
      if (v < 0.3) { const u = v / 0.3; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = -PI * (0.06 + 0.88 * i / 8), r0 = 78 + 26 * u, r1 = r0 + 20 * (1 - u), c = Math.cos(a), n = Math.sin(a) * 1.1; ctx.moveTo(c * r0, -44 + n * r0); ctx.lineTo(c * r1, -44 + n * r1); } line(ctx, TINK, 7 * (1 - u) + 1); line(ctx, '#FFF2CC', 3.6 * (1 - u) + 0.6); }
      if (v > 0.86 && v < 1.4) { const u = seg(v, 0.86, 1.4), D = []; for (let i = 0; i < 4; i++) D.push(away * (78 + (16 + 8 * i) * ease(u)), -36 - 40 * u - 7 * Math.sin(i * 2.4) - i * 5 * u, (4 + 3.4 * hash(i * 3)) * Math.sin(PI * Math.min(1, 0.2 + u * 0.8))); discs(ctx, D, '#DDE8C4', 2.2); }   // the burp
      if (v > 0.86) {
        const HX0 = away * lerp(66, clamp(num(away > 0 ? s.roomR : s.roomL, 162) - 34, 84, 110), ease(seg(v, 0.86, 1.3))), u = seg(v, 0.86, 1.36), hop = v < 1.1 ? Math.sin(seg(v, 0.86, 1.1) * PI) * 30 : Math.abs(Math.sin(seg(v, 1.1, 1.36) * PI)) * 9, wb = v > 1.36 ? 0.24 * Math.exp(-(v - 1.36) * 5) * Math.sin((v - 1.36) * 22) : 0, yy = lerp(-34, GY + 6, ease(seg(v, 0.86, 1.08))) - hop, id = String(s.victimId || s.victim || 'alkaios'), hat = K.ownHat && !K.ownHat.hair(id) && K.ownHat(id), px = num(s.px, 2) * k, ra = away * (-2 + 2.02 * ease(u)) * PI + wb + away * 0.08;
        ctx.beginPath(); ell(ctx, HX0, GY + 21, 17, 4, 0); ctx.fillStyle = 'rgba(26,16,32,' + (0.3 * seg(v, 1.0, 1.1)).toFixed(3) + ')'; ctx.fill(); if (hat) K.ftPut(ctx, { far: false, mode: 'n', b: 2, ps: px, flash: 0 }, hat, HX0, yy, ra, 1.12); else { ctx.save(); ctx.translate(HX0, yy + 4); ctx.rotate(ra); sandal(ctx); ctx.restore(); }   // what is left of you
      }
    }
  };
  /** The cuff that has just shut round your wrist: a flash at the click, then it hangs there with its chain (she holds the other end). */
  function cuffOn(ctx, away, v) {
    const x = -away * 13 + (v > -0.62 ? Math.sin(v * 64) * 0.9 : 0), y = -28, u = seg(v, CLICK, CLICK + 0.2); ctx.beginPath(); ell(ctx, x, y, 6, 4.6, 0); line(ctx, TINK, 7); line(ctx, IRON, 3.8); if (u < 1) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, r0 = 9 + 9 * u, r1 = r0 + 9 * (1 - u); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } line(ctx, TINK, 5 * (1 - u) + 1); line(ctx, '#FFE07A', 2.6 * (1 - u) + 0.5); }
  }

  /* ============================================================ as a heroine */
  K.FINISH.andromeda = [{ sy: 0.94, tilt: -0.12, w: { a: 2.5, e: 0.5 }, o: { a: 0.8, e: 1.2 }, legs: 'crouch' }, { sy: 1.08, tilt: 0.12, w: { a: 1.7, e: 0.1, len: 1.05 }, o: { a: 1.2, e: 0.5 }, legs: 'lunge' }];
  K.ULT_POSE.andromeda = [
    { legs: 'wide', sy: 1.04, w: { a: 2.4, e: 0.4 }, o: { a: 2.4, e: 0.4 }, mouth: 'open' }, { legs: 'crouch', sy: 0.86, w: { a: 0.6, e: 1.0 }, o: { a: 0.6, e: 1.0 }, mouth: 'grit' },
    { legs: 'wide', sy: 1.08, tilt: 0.08, w: { a: 2.75, e: 0.15 }, o: { a: 2.2, e: 0.7 }, mouth: 'roar', aura: 1 }, { legs: 'wide', w: { a: 1.6, e: 0.5 }, o: { a: 0.7, e: 1.1 }, mouth: 'smirk' }];   // she whistles him up: both arms high, then one points where he is to land
  /** Her chain while she strikes: a coil slides off her hip into the hand (v to 1), the arm swings it round (the long end is the shot itself), then she winds it up again. H the hand, A the attack, o.rim > 0: only the white line round it. */
  function heroChain(c, H, A, o) {
    const v = A.v, u = v < 0.9 ? ease(v / 0.9) : v > 2.3 ? 1 - ease((v - 2.3) / 0.7) : 1, hot = v > 1 && v < 2, Z = o.aim ? o.aim(c, 0.5) : null, a = hot && Z ? Math.atan2(Z.y - H.y, Z.x - H.x) : PI / 2 + 0.5 * Math.sin(num(A.now, 0) * 9), l = lerp(4, hot ? 34 : 22, u), P = []; for (let i = 0; i <= 8; i++) { const f = i / 8, w = (hot ? 2 : 4) * Math.sin(f * 5 + num(A.now, 0) * 13) * f; P.push([H.x + Math.cos(a) * l * f - Math.sin(a) * w, H.y + Math.sin(a) * l * f + Math.cos(a) * w, 1]); }
    const R = []; for (let i = 0; i <= 9; i++) { const b = 0.6 + i / 9 * 5.6; R.push([H.x + Math.cos(b) * 7.6, H.y + 3 + Math.sin(b) * 5.6, 1]); }
    const B = K.blowTo && K.blowTo(c, num(A.now, 0)); if (B) {   // in a duel: one chain, out of her hand to the place it holds (blow_chain)
      if (o.rim > 0) return; const Q = [], sd = B.i % 2 ? -1 : 1, bow = (B.last ? 30 : 26) * (B.h < 0.2 ? 1 : Math.max(0, 1 - (B.h - 0.2) / 0.12)), n = 14; for (let i = 0; i <= n; i++) { const f = i / n, g = Math.sin(f * PI), w = 3.4 * Math.sin(f * 9 - B.h * 46) * g * Math.exp(-B.h * 9); Q.push([lerp(H.x, B.x, f) + sd * bow * g + w, lerp(H.y, B.y, f) - 8 * g, lerp(1, B.k, f)]); } chain(c, R, 6.6); chain(c, Q, 12.4); return;
    }
    if (o.rim > 0) { c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 6.4 + o.rim * 2; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); R.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); return; }
    chain(c, R, 6.6); chain(c, P, 7); if (!hot) { const z = P[8]; cuff(c, z[0], z[1] + 4, a - 0.4, 4.8); }
  }
  heroChain.layer = (v, over) => (K.blowOut && K.blowOut() ? 0 : over || v < 0.5 || v > 2.55);
  K.ACT_OF.free_chain = K.ACT_OF.tide_chain = K.ACT_OF.rock_and_chain = ['swing', 'chain', 0, heroChain];
  X.MOUNT.cetus = ['andromeda', (g) => { g.lineJoin = 'round'; g.lineCap = 'round'; K.withToon('n', 3.2, () => {
    const hinge = (a, f) => { g.save(); g.translate(4, -46); g.rotate(a); g.translate(-4, 46); f(g); g.restore(); }; g.save(); g.translate(70, 88); g.scale(0.58, 0.58); shape(g, [[0, -40], [22, -74], [44, -66], [54, -30], [44, 4], [10, 14], [-20, 6]], HIDE, { sh: 5 }); shape(g, [[-20, 0], [14, -20], [44, -6], [40, 10], [10, 16]], CREAM, { sh: 3 });
    shape(g, [[12, -46], [-20, -60], [-94, -78], [-84, -44], [-12, -30]], MAW, { sh: 0 }); hinge(-0.12, () => { shape(g, TONG, '#D0596A', { sh: 3, lw: 2.4 }); tusk(g, -102, -60, 22, 5, -5); }); hinge(0.2, skull); hinge(-0.12, () => { lowerJaw(g); tusks(g); }); hinge(0.1, () => fans(g, (h) => h, [[EARF, EARR, 13, -68, 0.2, 1, 1.05]])); g.restore();
  }); }];

  /* ============================================================ Call Cetus: where the crowd is thickest the road swells, he leaps out of it, over them and down on them, and is gone; then once more.
   * Places and times come from the kit (G.WEAPONS_KIT.OW.ketos and what the ultimate keeps in mind); without them he leaps up the road before her. He crosses the road as he leaps, so all of him is to be seen: jaws, belly, flippers, the great fluke last. */
  X.UP_AB.call_ketos = [4, 2.5];
  // side: he leaps from the kerb across the road, so that we see all of him; len: how much of the way his body is long; KW: how thick he is, from the neck to the fluke
  const KET = { from: 150, high: 210, side: 118, len: 0.5 }, KW = [[0, 30], [0.12, 40], [0.28, 45], [0.45, 41], [0.62, 29], [0.78, 17], [0.9, 10], [1, 6.5]];
  /** A pit in the sand with its bank, or the swelling before it opens. g 0..1, near: only the near bank. */
  function hole(ctx, q, r, g, t, near) {
    if (g <= 0.02) return; const k = q[2], rx = r * k * g, ry = rx * 0.34; if (!near) { ctx.beginPath(); ell(ctx, q[0], q[1], rx, ry, 0); inked(ctx, '#5B4326', 4.4 * k); } const D = []; for (let i = 0; i <= 10; i++) { const a = (near ? 0 : PI) + i / 10 * PI; D.push(q[0] + Math.cos(a) * rx, q[1] + Math.sin(a) * ry, (6 + 5 * hash(i * 3.1 + (near ? 4 : 0))) * k * Math.min(1, g * 1.4)); } discs(ctx, D, SAND, 2.6 * k); void t;
  }
  function spray(ctx, q, u, r, n) { if (u <= 0 || u >= 1) return; const D = []; for (let i = 0; i < n; i++) { const a = -PI * (0.1 + 0.8 * (i + 0.5) / n), h = 0.55 + 0.45 * hash(i * 5.3), d = r * q[2] * h * (1 - (1 - u) * (1 - u)); D.push(q[0] + Math.cos(a) * d * 0.9, q[1] + Math.sin(a) * d * 1.1 + r * q[2] * 1.25 * u * u, (5 + 6 * hash(i * 2.7)) * q[2] * (1 - u * 0.75)); } discs(ctx, D, SAND_L, 2.4 * q[2]); }
  /** One picture of the leap: u 0 = his nose breaks through the sand, 1 = it goes down again; sd +1 he flies to our left, -1 to our right. What is still (or again) under the road is cut off by the two holes. */
  function leaper(ctx, Q, k, u, t, sd, q0, q1) {
    const at = (w) => { const q = Q(k.x + (w - 1) * KET.from, k.y + sd * KET.side * (1 - w), Math.max(-60, KET.high * 4 * w * (1 - w))); return [q[0] * sd, q[1], q[2]]; }, S = [], n = 12, w0 = u * 1.12 - 0.12;
    for (let i = 0; i <= n; i++) { const f = i / n, w = w0 - f * KET.len, q = at(w); let r = 6; for (let j = 0; j < KW.length - 1; j++) if (f >= KW[j][0] && f <= KW[j + 1][0]) r = lerp(KW[j][1], KW[j + 1][1], (f - KW[j][0]) / (KW[j + 1][0] - KW[j][0])); S.push([q[0], q[1], r * q[2]]); }
    const z = at(w0)[2], h0 = S[0], h1 = S[1], hd = Math.atan2(h1[1] - h0[1], h1[0] - h0[0]), op = u < 0.45 ? 0.35 : u < 0.86 ? 0.35 + 0.6 * ease(seg(u, 0.45, 0.8)) : 0.95 * (1 - ease(seg(u, 0.88, 1))); ctx.save(); if (sd < 0) ctx.scale(-1, 1);
    // only what is out of the road: over the near half of either hole and over the straight line between them
    { const a = q1[0] * sd, b = q0[0] * sd, ra = 60 * q1[2], rb = 56 * q0[2]; ctx.beginPath(); ctx.moveTo(a - 900, -900); ctx.lineTo(a - 900, q1[1]); ctx.lineTo(a - ra, q1[1]); ctx.quadraticCurveTo(a - ra * 0.8, q1[1] + ra * 0.33, a, q1[1] + ra * 0.33); ctx.quadraticCurveTo(a + ra * 0.6, q1[1] + ra * 0.33, a + ra, q1[1]); ctx.lineTo(Math.max(a + ra, b - rb), q0[1]); ctx.quadraticCurveTo(b - rb * 0.6, q0[1] + rb * 0.33, b, q0[1] + rb * 0.33); ctx.quadraticCurveTo(b + rb * 0.8, q0[1] + rb * 0.33, b + rb, q0[1]); ctx.lineTo(b + 900, q0[1]); ctx.lineTo(b + 900, -900); ctx.closePath(); ctx.clip(); }
    const lw = 5 * z, flip = (near) => { const p = rimAt(S, 2, near ? -0.55 : -0.2, 0), a = hd + 0.9 + 0.45 * Math.sin(t * 15 + (near ? 0 : 1.4)); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a - PI * 0.5); ctx.scale(1.18 * z, 1.18 * z); ctx.rotate(-PI * 0.12); blade(ctx, near ? HIDE : HIDE_D); ctx.restore(); };
    flip(false); { const e = S[n], d = S[n - 1]; ctx.save(); ctx.translate(e[0], e[1]); ctx.rotate(Math.atan2(e[1] - d[1], e[0] - d[0]) + PI / 2 + 0.3 * Math.sin(t * 17)); ctx.scale(1.35 * z, 1.35 * z); fluke(ctx); ctx.restore(); }
    hull(ctx, S, 1, -1, lw * 0.6, lw * 0.6, 0, n, 0); ctx.fillStyle = TINK; ctx.fill(); hull(ctx, S, 1, -1, 0, 0, 0, n, 0); ctx.fillStyle = HIDE_D; ctx.fill(); hull(ctx, S, 1, 0.05, 0, 0, 0, n, 0); ctx.fillStyle = HIDE; ctx.fill(); hull(ctx, S, -0.25, -1, 0, 0, 0, n, 0); ctx.fillStyle = CREAM; ctx.fill(); hull(ctx, S, 0.86, 0.62, 0, 0, 1, 8); ctx.fillStyle = HIDE_L; ctx.fill();
    ctx.beginPath(); for (const a of [-0.45, -0.68]) for (let i = 0; i <= 7; i++) { const q = rimAt(S, i, a, 0); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } line(ctx, CREAM_D, 2.4 * z);
    for (let i = 2; i < 8; i++) { const p = rimAt(S, i, 1, -3 * z), q = rimAt(S, i + 1, 1, -3 * z); ctx.save(); ctx.translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); ctx.rotate(Math.atan2(q[1] - p[1], q[0] - p[0])); ctx.scale(1.15 * z * (1 - i * 0.06), 1.15 * z * (1 - i * 0.06)); scute(ctx); ctx.restore(); }
    // the head: hinge of the jaws a little before the neck; the mouth opens on the way down and shuts on them
    ctx.save(); ctx.translate(h0[0], h0[1]); ctx.rotate(hd); ctx.scale(0.92 * z, 0.92 * z); ctx.translate(-2, 58); { const hinge = (a, f) => { ctx.save(); ctx.translate(4, -46); ctx.rotate(a); ctx.translate(-4, 46); f(ctx); ctx.restore(); }; ctx.beginPath(); ctx.moveTo(14, -58); ctx.lineTo(-20 - 40 * op, -60 - 26 * op); ctx.lineTo(-64, -48 + 10 * op); ctx.lineTo(-20, -24); ctx.lineTo(14, -30); ctx.closePath(); inked(ctx, MAW, 4); hinge(-0.34 * op, (c) => { if (op > 0.1) shape(c, TONG, '#D0596A', { sh: 3, lw: 2.4 }); tusk(c, -102, -60, 22, 5, -5); }); hinge(0.62 * op - 0.17, skull); hinge(-0.34 * op, (c) => { lowerJaw(c); tusks(c); }); hinge(0.3 * op, (c) => fans(c, (h) => h, [[EARF, EARR, 13, -70, 0.1 + 0.2 * Math.sin(t * 15), 1, 1.1]])); } ctx.restore();
    flip(true); ctx.restore();
  }
  X.WFX.ab_call_ketos = (ctx, s) => {
    const OW = G.WEAPONS_KIT && G.WEAPONS_KIT.OW, W = (OW && OW.ketos) || {}, LS = W.leaps || [[0, 0.4, 0.9], [1, 1.3, 1.9]], mem = s.ab && s.ab.mem && s.ab.mem.ketos, list = (mem && mem.list) || [], now = num(s.now, 0); if (list[0]) s._k0 = now - num(list[0].t, 0) - LS[0][0]; const t = s._k0 != null && now - s._k0 < 3 ? now - s._k0 : num(s.age, -1); if (t < 0 || t > 2.6) return; if (W.from) KET.from = W.from; if (W.high) KET.high = W.high;
    const Q = (x, y, a) => X.at3(s, x, y, a || 0).slice(), keep = s._kt || (s._kt = []); if (!s.front) s._mk = X.marksOver ? X.marksOver(ctx, true) : 0; if (t < 0.05) keep.length = 0;
    LS.forEach(([b, l, e], i) => {
      if (t < b || t > e + 0.72) return; const live = list[i]; if (live) { const o = keep[i]; keep[i] = { x: live.x, y: live.y, sd: o && o.sd }; } const k = keep[i] || (keep[i] = { x: s.hx + 230 + 60 * i, y: 405 }), sd = k.sd || (k.sd = k.y < 392 ? 1 : k.y > 418 ? -1 : i % 2 ? -1 : 1), front = k.x - KET.from * 0.6 < s.hx - 12; if (front !== !!s.front) return;
      const u = (t - l) / (e - l), q0 = Q(k.x - KET.from, k.y + sd * KET.side, 0), q1 = Q(k.x, k.y, 0), swell = seg(t, b, l), gone0 = 1 - ease(seg(t, l + 0.5, l + 0.85)), g1 = ease(seg(u, 0.82, 1)) * (1 - ease(seg(t, e + 0.3, e + 0.66)));
      const wd = 190 * q0[2], B = [Math.min(q0[0], q1[0]) - wd, Q(k.x - KET.from / 2, k.y, KET.high + 90)[1], Math.max(q0[0], q1[0]) + wd, q0[1] + 60 * q0[2]];
      { const c = ctx; c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
        if (u < 0) { const h = 26 * ease(swell) * q0[2] * (1 + 0.08 * Math.sin(t * 50)), r = 62 * q0[2] * ease(Math.min(1, swell * 1.6)); c.beginPath(); c.moveTo(q0[0] - r, q0[1] + 4); c.bezierCurveTo(q0[0] - r * 0.6, q0[1] - h * 1.5, q0[0] + r * 0.6, q0[1] - h * 1.5, q0[0] + r, q0[1] + 4); c.quadraticCurveTo(q0[0], q0[1] + r * 0.3, q0[0] - r, q0[1] + 4); c.closePath(); inked(c, SAND, 5 * q0[2]); c.beginPath(); for (let j = 0; j < 5; j++) { const a = -0.8 + j * 0.4; c.moveTo(q0[0] + a * r * 0.2, q0[1] - h * 1.02); c.lineTo(q0[0] + a * r * 0.62, q0[1] - h * 0.62 + 3 * (j % 2)); c.lineTo(q0[0] + a * r * 0.94, q0[1] - h * 0.1); } line(c, '#7A5A34', 3 * q0[2] * swell); }
        else {
          const past = u > 0.96; if (gone0 > 0) hole(c, q0, 58, Math.min(1, u * 6 + 0.4) * gone0, t); if (g1 > 0) hole(c, q1, 62, g1, t);
          if (u < 1.62) leaper(c, Q, k, u, t, sd, q0, q1); if (gone0 > 0) hole(c, q0, 58, Math.min(1, u * 6 + 0.4) * gone0, t, true); if (g1 > 0) hole(c, q1, 62, g1, t, true);
          spray(c, q0, u / 0.7, 120, 13); if (past) spray(c, q1, (t - e + 0.02) / 0.5, 165, 17);
        }
        c.restore(); if (s._mk) for (const q of [q0, q1]) X.marksTop(ctx, [q[0] - 74 * q[2], q[1] - 34 * q[2], q[0] + 74 * q[2], q[1] + 34 * q[2]], 0.8, true);   // where the boss strikes lies on top of him: he stays solid
      }
      const o = seg(t, e, e + 0.3); if (o > 0 && o < 1) { const R = num(W.r, 150) * (0.35 + 0.65 * ease(o)); ctx.save(); ctx.beginPath(); for (let j = 0; j <= 26; j++) { const a = j / 26 * TAU, p = Q(k.x + Math.cos(a) * R, k.y + Math.sin(a) * R, 0); if (j) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } line(ctx, TINK, (9 * (1 - o) + 1) * q1[2]); line(ctx, SAND_L, (5.4 * (1 - o) + 0.6) * q1[2]); ctx.restore(); }   // the ring of sand: that far his fall reaches
    });
  };
  if (X.hero) X.hero('andromeda', '#2B3A86', 'free_chain'); if (K.BANNER && !K.BANNER.andromeda) K.BANNER.andromeda = '#2B3A86';
})(window.G = window.G || {});

/* ======================================================================== art_jason ======================================================================== */
/* ======================================================================== art_jason ======================================================================== */
/* JASON (Ocean): the golden fleece on his shoulders with the ram's head beside his own, one bare foot, the stone anchor on its rope; the Argo that runs on the sixteen bare legs of her crew;
 * the dove and the clashing rocks, the rope across a lane, the bank of oars; the finisher, how he joins, the ultimate aboard. Drawn after the approved picture (rivals_concept/concept_o2.js); what stands there still, moves here.
 * On foot and aboard the fleece, the rope and the stone are live: K.FT.jason.under (fleece, a beat late), put (rope and stone on a spring), over (sleeves, wool, the ram's head).
 * RK = where the clashing rocks are, ST = where the thrown stone is: the pictures of the lanes and he himself read them. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X) return;
  const { TOON, FT, FT_PIECE, SDM, RIG, MOUNTS, KILL_X, toon, tLine, tInkLine, tLimb, ell, circ, celOf, dk, mix, TINK, TAU, lerp, clamp, num, ease, seg, fract, hash, ftPut, ftCol, mtDust } = K, PI = Math.PI, sin = Math.sin, cos = Math.cos, NONE = {};

  /* ============================================================ the pen */
  /** Live drawing: fill and ink of the path just laid (the ink first, half of it covered). */
  const inked = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = TINK; c.lineWidth = lw; c.stroke(); c.fillStyle = col; c.fill(); };
  const line = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  /** Round things L = [x, y, r, …]: the ink is the same discs g larger, filled. It looks like an outline and costs a quarter of one. */
  function discs(ctx, L, col, g) { for (const [c, w] of [[TINK, g], [col, 0]]) { ctx.beginPath(); for (let i = 0; i < L.length; i += 3) { const r = L[i + 2] + w; if (r <= 0) continue; ctx.moveTo(L[i] + r, L[i + 1]); ctx.arc(L[i], L[i + 1], r, 0, TAU); } ctx.fillStyle = c; ctx.fill(); } }
  /** A point of the canvas in the units of ctx now, and back. */
  function unmap(ctx, X0, Y0) { const m = ctx.getTransform(), d = m.a * m.d - m.b * m.c || 1, x = X0 - m.e, y = Y0 - m.f; return [(m.d * x - m.c * y) / d, (m.a * y - m.b * x) / d]; }
  function onCanvas(ctx, x, y) { const m = ctx.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; }
  /** A closed outline of small round bumps along pts (wool); bump = how far they stand out, size = width of one. */
  function scallop(cc, pts, size, bump) {
    const P = pts.concat([pts[0]]); let d = 0; for (let i = 1; i < P.length; i++) d += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    const n = Math.max(6, Math.round(d / size)), L = K.along(P, n); cc.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i <= n; i++) { const a = L[i - 1], b = L[i], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = bump * (i % 2 ? 1.15 : 0.9); cc.quadraticCurveTo(mx + dy / l * k * 2, my - dx / l * k * 2, b[0], b[1]); }
    cc.closePath();
  }
  function polyg(cc, pts) { pts.forEach((p, i) => (i ? cc.lineTo(p[0], p[1]) : cc.moveTo(p[0], p[1]))); cc.closePath(); }
  function clipTo(c, path, fn) { c.save(); c.beginPath(); path(c); c.clip(); fn(); c.restore(); }
  /** A lock of hair or wool: from (x, y) to a tip, w wide at the root, bent by b. */
  function lock(cc, x, y, tx, ty, w, b) { const dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = (x + tx) / 2, my = (y + ty) / 2; cc.moveTo(x + nx * w / 2, y + ny * w / 2); cc.quadraticCurveTo(mx + nx * (b + w * 0.55), my + ny * (b + w * 0.55), tx, ty); cc.quadraticCurveTo(mx + nx * (b - w * 0.45), my + ny * (b - w * 0.45), x - nx * w / 2, y - ny * w / 2); cc.closePath(); }
  /** A rope along points for a still picture, w thick, with its twist. */
  function rope(c, pts, w, col, lw) {
    const L = K.along(pts, Math.max(12, pts.length * 10)), path = () => { c.beginPath(); L.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); };
    c.save(); path(); line(c, TINK, w + (lw || 1.7) * 2); path(); line(c, col, w); let d = 0; for (let i = 1; i < L.length; i++) d += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    const M = K.along(pts, Math.max(4, Math.round(d / (w * 1.25)))); c.beginPath(); for (let i = 1; i < M.length - 1; i++) { const [x, y, a] = M[i], ca = cos(a), sa = sin(a), u = w * 0.34, v = w * 0.42; c.moveTo(x - ca * u + sa * v, y - sa * u - ca * v); c.lineTo(x + ca * u - sa * v, y + sa * u + ca * v); }
    line(c, dk(col, 0.36), Math.max(0.6, w * 0.26)); c.restore();
  }
  /** A live rope: path() lays it (one or more pieces). Its twist is a dashed line on it. */
  function liveRope(ctx, path, w, col, lw, far) { ctx.beginPath(); path(); line(ctx, TINK, w + lw * 2); line(ctx, col, w); if (far) return; ctx.save(); ctx.setLineDash([w * 0.5, w * 0.75]); ctx.lineCap = 'butt'; ctx.strokeStyle = dk(col, 0.32); ctx.lineWidth = w * 0.62; ctx.stroke(); ctx.restore(); }

  /* ============================================================ the man */
  const GOLD = '#F6BE3C', GOLD_L = '#FFDD7A', GOLD_D = '#C98A22', HORN = '#EADBB6', HORN_D = '#9A7440', ROPE = '#D9B26A', ST_COL = '#AEB6C2', HOOF = '#5A4030';
  /** A bare foot. kind 'sole': kicked up at us, toes spread, a = turn; 'stand': on the ground, toes to us; 'heel': from behind. */
  function bareFoot(c, x, y, s, col, kind, a, side) {
    c.save(); c.translate(x, y); c.rotate(a || 0); c.scale(s * (side || 1), s); const far = K.TV.far;
    if (kind === 'sole') {
      const T = [[-4.6, -7.4, 2.7], [-0.9, -9.2, 2.0], [2.3, -8.8, 1.8], [4.9, -7.2, 1.65], [6.7, -4.7, 1.5]], sole = mix(col, '#FFE3C4', 0.42);
      toon(c, (cc) => { for (const q of T) circ(cc, q[0], q[1], q[2]); }, col, { sh: 0.8, lw: 1.9 });
      toon(c, (cc) => { cc.moveTo(-6.6, -4.6); cc.quadraticCurveTo(-5.2, -8, 0.4, -7.2); cc.quadraticCurveTo(7.4, -5.6, 7, -1.2); cc.quadraticCurveTo(6.2, 2.4, 5, 5); cc.quadraticCurveTo(4.6, 9.4, 0.4, 9.4); cc.quadraticCurveTo(-4, 9.2, -4.2, 5); cc.quadraticCurveTo(-3.6, 1, -5.6, -1); cc.quadraticCurveTo(-7, -2.8, -6.6, -4.6); cc.closePath(); }, col, { sh: 1.4, lw: 1.9 });
      if (!far) { c.fillStyle = K.tc(sole); c.beginPath(); ell(c, 0.6, -3.5, 4.9, 2.5, 0.2); ell(c, 0.5, 5.6, 2.9, 2.6, 0); c.fill(); c.beginPath(); for (const q of T) circ(c, q[0], q[1], q[2] * 0.52); c.fill(); tLine(c, (cc) => { cc.moveTo(-2.8, 0.7); cc.quadraticCurveTo(0, 2.4, 3.4, 0.8); }, dk(col, 0.24), 0.9); }
    } else if (kind === 'heel') {
      toon(c, (cc) => { cc.moveTo(-2.8, -8); cc.quadraticCurveTo(-3, -4, -4.4, -0.4); cc.quadraticCurveTo(-4.8, 4.4, 0, 4.6); cc.quadraticCurveTo(4.8, 4.4, 4.4, -0.4); cc.quadraticCurveTo(3, -4, 2.8, -8); cc.closePath(); }, col, { sh: 1.2, lw: 1.9 });
      if (!far) tLine(c, (cc) => { cc.moveTo(-2.2, 0.8); cc.quadraticCurveTo(0, 2.2, 2.2, 0.8); }, dk(col, 0.24), 0.9);
    } else {
      const T = [[-5.2, 4.2, 2.5], [-1.4, 5.4, 1.9], [1.7, 5.5, 1.7], [4.4, 4.9, 1.55], [6.8, 3.7, 1.4]];
      toon(c, (cc) => { for (const q of T) circ(cc, q[0], q[1], q[2]); }, col, { sh: 0.8, lw: 1.9 });
      toon(c, (cc) => { cc.moveTo(-3.2, -8); cc.quadraticCurveTo(-3.8, -3, -6.8, 1.4); cc.quadraticCurveTo(-6.4, 4, -3, 4.2); cc.quadraticCurveTo(3, 5.4, 7.6, 2.6); cc.quadraticCurveTo(7.4, -2, 3.8, -8); cc.closePath(); }, col, { sh: 1.4, lw: 1.9 });
      c.fillStyle = K.tc(col); c.beginPath(); c.rect(-2.2, -11, 5, 5); c.fill();
      if (!far) { c.fillStyle = K.tc(mix(col, '#FFF1E0', 0.6)); c.beginPath(); for (const q of T) ell(c, q[0] - 0.1, q[1] + 0.5, q[2] * 0.5, q[2] * 0.42, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(-1.6, 1.4); cc.lineTo(-1.2, -2.6); cc.moveTo(1.8, 1.6); cc.lineTo(1.4, -2.4); }, dk(col, 0.22), 0.9); }
    }
    c.restore();
  }
  /** The raised leg from the knee down with the bare foot on a rail, in one piece; (x, y) = under the arch. */
  function legOnRail(c, x, y, col) {
    c.save(); c.translate(x, y); const T = [[-5.6, 4, 2.6], [-1.7, 5.2, 2], [1.5, 5.3, 1.8], [4.3, 4.7, 1.6], [6.8, 3.4, 1.45]];
    toon(c, (cc) => { for (const q of T) circ(cc, q[0], q[1], q[2]); }, col, { sh: 0.8, lw: 2 });
    toon(c, (cc) => { cc.moveTo(-8, -19); cc.quadraticCurveTo(-3, -23.6, 2.6, -21); cc.quadraticCurveTo(6.6, -18, 5.4, -12.6); cc.quadraticCurveTo(4, -8.6, 4.2, -6.4); cc.quadraticCurveTo(7.4, -2, 7.8, 2.2); cc.quadraticCurveTo(2, 5.2, -3.4, 4); cc.quadraticCurveTo(-7.4, 3.6, -7, 0.8); cc.quadraticCurveTo(-3.8, -3.4, -3.4, -7); cc.quadraticCurveTo(-4.4, -12, -8, -15); cc.closePath(); }, col, { sh: 1.9, lw: 2.5 });
    if (!K.TV.far) { c.fillStyle = K.tc(mix(col, '#FFF1E0', 0.6)); c.beginPath(); for (const q of T) ell(c, q[0] - 0.1, q[1] + 0.6, q[2] * 0.5, q[2] * 0.42, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(-1.6, 0.8); cc.lineTo(-1, -3); cc.moveTo(2, 1); cc.lineTo(1.6, -2.8); cc.moveTo(-1.8, -16.6); cc.quadraticCurveTo(0.8, -14, 3.6, -16.4); }, dk(col, 0.24), 1.1); }
    c.restore();
  }
  function woolCurls(c, pts, r, col) { tLine(c, (cc) => { for (const [x, y] of pts) { cc.moveTo(x + r, y + r * 0.5); cc.arc(x, y, r, 0.5, -2.6, true); } }, col || GOLD_D, r * 0.55); }
  /** A ram's horn: a coil of a turn and a half; sd = side, u = size. */
  function ramHorn(c, x, y, u, sd, col) {
    const P = []; for (let i = 0; i <= 24; i++) { const k = i / 24, a = -2.95 + k * 8.35, r = (8.6 - 6.4 * k) * u; P.push([x + sd * (cos(a) * r + 2.2 * u * (1 - k)), y + sin(a) * r, (3.5 - 2.7 * k) * u]); }
    K.band(c, P, col, { belly: mix(col, '#FFFFFF', 0.4), off: sd > 0 ? 0.45 : -0.45, w: 0.24, lw: 1.9 }); if (K.TV.far) return;
    tLine(c, (cc) => { for (let i = 2; i < 21; i += 2) { const p = P[i], q = P[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l * p[2] * 0.82, ny = (q[0] - p[0]) / l * p[2] * 0.82; cc.moveTo(p[0] + nx, p[1] + ny); cc.lineTo(p[0] - nx, p[1] - ny); } }, HORN_D, 0.95 * u);
  }
  /** The ram's head of the golden fleece with its glass eyes; (0, 0) = between the eyes, about as large as Jason's own head. look null: the bars of its eyes come later (they follow you, ramEyes). */
  function ramHead(c, look) {
    for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 6, 0.4); cc.quadraticCurveTo(sd * 13, 1.2, sd * 15.6, 7.4); cc.quadraticCurveTo(sd * 9, 8, sd * 6, 4.4); cc.closePath(); }, '#E8A23A', { sh: 0.8, lw: 1.6 });   // ears under the horns
    for (const sd of [-1, 1]) ramHorn(c, sd * 10.4, -2.4, 1, sd, HORN);
    toon(c, (cc) => { cc.moveTo(-7.8, -5); cc.quadraticCurveTo(-8.4, 3, -5.4, 8); cc.quadraticCurveTo(-5.6, 14.6, 0, 15.4); cc.quadraticCurveTo(5.6, 14.6, 5.4, 8); cc.quadraticCurveTo(8.4, 3, 7.8, -5); cc.quadraticCurveTo(0, -10, -7.8, -5); cc.closePath(); }, '#E9A53C', { sh: 2.2, hl: [-2, 5.6, 1.5, 3, 0.2] });
    toon(c, (cc) => { cc.moveTo(-3.6, 9.6); cc.quadraticCurveTo(0, 8, 3.6, 9.6); cc.quadraticCurveTo(3, 13, 0, 13.2); cc.quadraticCurveTo(-3, 13, -3.6, 9.6); cc.closePath(); }, '#7A3E2A', { sh: 0, lw: 1.1 });
    tLine(c, (cc) => { cc.moveTo(-2, 10.8); cc.lineTo(-1, 11.6); cc.moveTo(2, 10.8); cc.lineTo(1, 11.6); }, TINK, 1.1);
    for (const sd of [-1, 1]) { toon(c, (cc) => ell(cc, sd * 5, 0.4, 3.3, 3, sd * 0.2), '#FFF3C2', { sh: 0, lw: 1.3 }); tLine(c, (cc) => { cc.moveTo(sd * 1.9, -1.2); cc.lineTo(sd * 8, -3.4); }, TINK, 1.7); }
    if (look != null) ramEyes(c, look, 0);
    toon(c, (cc) => scallop(cc, [[-7.6, -4.6], [-6.6, -9.6], [0, -12.4], [6.6, -9.6], [7.6, -4.6], [3.6, -4], [0, -2.2], [-3.6, -4]], 4.2, 1.1), GOLD_L, { sh: 1.4, lw: 1.7 });
    if (!K.TV.far) woolCurls(c, [[-3.4, -7.6], [2.6, -8.4], [0, -5]], 1.5);
  }
  /** The pupils of the glass eyes, two bars that turn to whoever stands before them: lx, ly -1..1. */
  function ramEyes(c, lx, ly) { c.fillStyle = TINK; c.beginPath(); for (const sd of [-1, 1]) c.rect(sd * 5 - 1.8 + lx * 1.2, -0.3 + ly, 3.6, 1.9); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); for (const sd of [-1, 1]) circ(c, sd * 5 - 1.2, -0.8, 0.75); c.fill(); }
  /** Fleece lying over one shoulder. */
  function woolShoulder(c, sd, s) {
    const S = [[-8.6, -3.4], [-3, -7.6], [4.4, -6.6], [8.4, -0.6], [7.4, 6], [1, 8.6], [-5.4, 6.6]].map((q) => [sd * q[0] * s, q[1] * s]); if (sd < 0) S.reverse();
    toon(c, (cc) => scallop(cc, S, 5.2, 1.5), GOLD, { sh: 2.2 }); if (!K.TV.far) woolCurls(c, [[-2.4 * s, -2 * s], [3 * s, 1.4 * s], [-2.6 * s, 3.6 * s]], 1.7);
  }
  const CAPE = [[-12, -51], [0, -54], [15, -52], [25, -43], [32, -31], [36, -18], [31, -13], [24, -17], [16, -13], [7, -18], [-4, -17], [-14, -19], [-19, -27], [-17, -40]], CAPE_K = [0, 0, 0, 0.15, 0.5, 1, 1, 0.8, 0.7, 0.45, 0.35, 0.3, 0.2, 0.05];
  const CURLS = [[27, -36, 0.4], [32, -25, 0.7], [23, -25, 0.5], [29, -17, 0.9], [20, -15, 0.7], [12, -14, 0.5], [-13, -36, 0.1], [-14, -24, 0.3], [3, -14, 0.4], [19, -43, 0.1]];
  /** The golden fleece as a cape for a still picture, blown to the right; sw = swing. */
  function fleeceCape(c, sw) {
    const S = CAPE.map((q, i) => [q[0] + sw * CAPE_K[i], q[1]]);
    const leg = (x, y, a, l) => { const ex = x + cos(a) * l, ey = y + sin(a) * l; tLimb(c, [x, y, ex, ey], 4.4, GOLD); toon(c, (cc) => { cc.save(); cc.translate(ex, ey); cc.rotate(a); cc.rect(-1.6, -2.9, 6, 5.8); cc.restore(); }, HOOF, { sh: 0.6, lw: 1.5 }); };
    leg(34 + sw, -17, 0.5 + sw * 0.05, 5); leg(-17, -20, 2.5 + sw * 0.06, 6);
    toon(c, (cc) => scallop(cc, S, 6.4, 1.7), GOLD, { sh: 4 }); if (!K.TV.far) clipTo(c, (cc) => scallop(cc, S, 6.4, 1.7), () => woolCurls(c, CURLS.map((q) => [q[0] + sw * q[2], q[1]]), 2.1));
  }
  /** The stone anchor: a slab with holes, a bent wood tied across it, barnacles, hanging on its rope; the rope's end is (0, 0), the stone lies along +x, about 30 long. */
  function stoneAnchor(c) {
    toon(c, (cc) => { cc.moveTo(-1.6, -4.4); cc.quadraticCurveTo(0.4, -7, 4, -7); cc.lineTo(20.6, -12.6); cc.quadraticCurveTo(24, -12.6, 24.2, -9); cc.quadraticCurveTo(25, 0, 24, 9.4); cc.quadraticCurveTo(23.6, 12.8, 20.2, 12.2); cc.lineTo(3.6, 7); cc.quadraticCurveTo(0, 6.4, -1.6, 4); cc.closePath(); }, ST_COL, { sh: 3.2, hl: [9, -5.4, 3.4, 1.3, -0.3] });
    if (!K.TV.far) tLine(c, (cc) => { cc.moveTo(23, -4); cc.lineTo(18.4, -2.6); cc.lineTo(16.6, 0.4); cc.moveTo(11, 8.4); cc.lineTo(12.6, 5); }, dk(ST_COL, 0.42), 1.1);
    toon(c, (cc) => { cc.moveTo(29, 0); cc.quadraticCurveTo(29, -13, 21, -18.4); cc.lineTo(21.4, -21.6); cc.quadraticCurveTo(13, -23, 6.4, -18.6); cc.lineTo(11.6, -14.6); cc.lineTo(14.4, -15.4); cc.quadraticCurveTo(22.6, -11, 22.6, 0); cc.quadraticCurveTo(22.6, 11, 14.4, 15.4); cc.lineTo(11.6, 14.6); cc.lineTo(6.4, 18.6); cc.quadraticCurveTo(13, 23, 21.4, 21.6); cc.lineTo(21, 18.4); cc.quadraticCurveTo(29, 13, 29, 0); cc.closePath(); }, '#A06C38', { sh: 1.8, lw: 2 });
    if (!K.TV.far) { for (const v of [-2.8, 0, 2.8]) tInkLine(c, (cc) => { cc.moveTo(21.4, v - 0.6); cc.lineTo(30, v + 0.6); }, ROPE, 1.7); toon(c, (cc) => { circ(cc, 13.4, -1.2, 1.5); circ(cc, 10.6, 2.2, 1.1); circ(cc, 14.6, 2.4, 1); }, '#F4EFE2', { sh: 0, lw: 0.9 }); }
    toon(c, (cc) => circ(cc, 3.8, 0, 2.7), '#59606E', { sh: 0, lw: 1.4 }); rope(c, [[-5, 0], [-1, 0], [3.8, 0.3]], 2.6, ROPE, 1.5); toon(c, (cc) => ell(cc, -2.4, 0, 2.6, 3.3, 0), ROPE, { sh: 0.8, lw: 1.5 });
  }
  /** His hair at the back of the head blown to the left; sw = swing. */
  function hairTail(c, H, sw) {
    const a = sw, b = sw * 1.4, tail = (cc) => { cc.moveTo(-3, -75); cc.bezierCurveTo(-9, -79.6, -14 - a, -80 + a, -20 - b, -76.4 + b); cc.bezierCurveTo(-17 - a, -75.4, -16, -73, -15.4, -71); cc.bezierCurveTo(-18, -72, -21 - a, -70, -24.6 - b, -65 + b); cc.bezierCurveTo(-21, -66.6, -18, -65.6, -16.6, -63.6); cc.bezierCurveTo(-19, -63, -21 - a, -60, -22 - b, -54.6 + b); cc.bezierCurveTo(-19, -57.6, -16, -57, -14.4, -56); cc.bezierCurveTo(-15.4, -53, -15.4 - a, -50, -14.4 - b, -46.6); cc.bezierCurveTo(-11, -48, -8.6, -51, -8, -56); cc.closePath(); };
    toon(c, tail, H, { sh: 2, lw: 2.2 }); if (!K.TV.far) clipTo(c, tail, () => tLine(c, (cc) => { cc.moveTo(-8, -73); cc.quadraticCurveTo(-13, -77, -18 - b, -76 + b); cc.moveTo(-10, -66); cc.quadraticCurveTo(-17, -69, -22 - b, -66 + b); cc.moveTo(-10, -61); cc.quadraticCurveTo(-16, -61.6, -20 - b, -57 + b); }, mix(H, '#FFFFFF', 0.18), 1.2));
  }
  function jasonHead(c, D, P) {
    const sw = sin(((P.ph || 0) - 0.12) * TAU) * 1.6, H = D.hair, shut = P.mouth === 'grit' || P.mouth === 'o';
    // short boxed beard round the grin
    toon(c, (cc) => { cc.moveTo(-10.6, -61); cc.quadraticCurveTo(-11.6, -52.6, -7.4, -49.4); cc.lineTo(-5, -48.8); cc.lineTo(-3.4, -46.6); cc.lineTo(-0.6, -47.8); cc.lineTo(1.6, -45.8); cc.lineTo(3.8, -48); cc.lineTo(6.6, -48.6); cc.quadraticCurveTo(11.6, -52.4, 10.6, -61); cc.lineTo(8.8, -59.4); cc.quadraticCurveTo(8.6, -56.8, 6.4, -56.6); cc.quadraticCurveTo(0, -58.6, -6.2, -56.8); cc.quadraticCurveTo(-8.6, -57, -8.8, -59.4); cc.closePath(); }, H, { sh: 1.4, lw: 1.8 });
    if (P.sad) { toon(c, (cc) => ell(cc, 0.6, -52, 2.6, 2.1, 0), '#7A1E2A', { sh: 0, lw: 1.3 }); }
    else {   // the grin: white teeth and one gap; wide open when he shouts
      const op = P.mouth === 'open' || P.mouth === 'roar', m = (cc) => { cc.moveTo(-5.4, -55.4); cc.quadraticCurveTo(0, -53.8, 6, -56.2); cc.quadraticCurveTo(5.6, op ? -47 : -50.2, 0.6, op ? -46.8 : -49.8); cc.quadraticCurveTo(-4.4, op ? -47 : -50, -5.4, -55.4); cc.closePath(); };
      toon(c, m, op ? '#7A1E2A' : '#FFFFFF', { sh: 0, lw: 1.5 });
      clipTo(c, m, () => { if (op) { c.fillStyle = '#FFFFFF'; c.fillRect(-6, -57, 13, 4.6); c.fillStyle = '#D8706A'; c.beginPath(); ell(c, 1, -46.6, 3.4, 2, 0); c.fill(); } else { c.fillStyle = '#7A1E2A'; c.fillRect(-6, -51.7 + (shut ? 1 : 0), 13, 3); } c.fillStyle = op ? '#7A1E2A' : TINK; c.beginPath(); c.roundRect(-3.2, -56.6, 2.5, op ? 4.2 : 4.9, 0.5); c.fill(); if (!K.TV.far) tLine(c, (cc) => { for (const x of [0.9, 2.9, 4.6]) { cc.moveTo(x, -56.4); cc.lineTo(x, op ? -52.6 : -51.8); } }, TINK, 0.7); });
    }
    hairTail(c, H, sw);
    toon(c, (cc) => { cc.moveTo(-11.8, -57.4); cc.quadraticCurveTo(-14.6, -75.6, 0, -75.8); cc.quadraticCurveTo(13.6, -75.8, 11.8, -58); cc.quadraticCurveTo(11, -63.4, 7.6, -66.8); cc.quadraticCurveTo(2.4, -65.6, -1.6, -68.8); cc.quadraticCurveTo(-4.4, -64.8, -9, -64.4); cc.quadraticCurveTo(-10.6, -62, -11.8, -57.4); cc.closePath(); }, H, { sh: 1.8, hl: [-4.4, -72, 3, 1.3, -0.3] });
    toon(c, (cc) => { cc.moveTo(-12.2, -66.6); cc.quadraticCurveTo(0, -72.4, 12, -66.4); cc.lineTo(12.2, -69.4); cc.quadraticCurveTo(0, -75.4, -11.8, -69.6); cc.closePath(); }, D.belt, { sh: 0, lw: 1.3 });   // gold band
  }
  function jasonFace(c, D, P) { K.base.face(c, D, P); if (P.eyes === 'shut') return; tLine(c, (cc) => { cc.moveTo(-7.6, -66.2); cc.lineTo(-2, -64.4); cc.moveTo(2.2, -65.2); cc.quadraticCurveTo(5, -68.4, 8, -67.2); }, D.hair, 2.3); }
  /** Body and skirt that the wind moves. */
  function tunic(c, D, P, bw, o) {
    const w = 8.4 * bw, hem = o.hem, hw = o.hw * bw, wd = o.wind || 0, xl = -hw + wd * 0.55, xr = hw + wd, yl = hem, yr = hem - Math.abs(wd) * 0.35, n = 4, up = [0, 0, 0, 0, 0];
    if (P.run != null && o.front) for (const sd of [-1, 1]) { const L = K.runLegGeo(P, sd, bw, 0, false), u = clamp((L[10] - 3) / 5, 0, 1) * clamp((L[3] + 21) / -3 + 1.6, 0.6, 1); if (L[9] > -2 && u > 0) for (let i = 0; i <= n; i++) up[i] = Math.max(up[i], 7 * u * clamp(1.25 - Math.abs(lerp(xl, xr, i / n) - L[2]) / 9, 0, 1)); }   // a knee that comes up pushes the cloth up with it
    toon(c, K.torsoPath(bw, -24, 9.4 * bw), D.cloth, { sh: 3, hl: [-5 * bw, -44, 3.2, 2] });
    const hemAt = (u) => { const i = Math.min(n - 1, Math.floor(u * n)), f = u * n - i; return [lerp(xl, xr, u), lerp(yl, yr, u) + sin(u * PI) * 2.6 - lerp(up[i], up[i + 1], f)]; };
    const hemLine = (cc) => { for (let i = 1; i <= n; i++) { const m = hemAt((i - 0.5) / n), e = hemAt(i / n); cc.quadraticCurveTo(m[0], m[1] + (i % 2 ? 3 : -0.6), e[0], e[1]); } };
    const h0 = hemAt(0), skirt = (cc) => { cc.moveTo(-w - 0.3, -32); cc.quadraticCurveTo(-w - 1.4, -27, h0[0], h0[1]); hemLine(cc); cc.quadraticCurveTo(w + 1.8 + wd * 0.25, -28, w + 0.3, -32); cc.closePath(); };
    toon(c, skirt, D.cloth, { sh: 2.6 });
    clipTo(c, skirt, () => {
      c.save(); c.translate(0, -2.6); tLine(c, (cc) => { cc.moveTo(h0[0] - 1, h0[1]); hemLine(cc); }, D.belt, 2.2); c.restore();
      if (!K.TV.far) tLine(c, (cc) => { for (const u of [0.2, 0.44, 0.7, 0.88]) { const e = hemAt(u); cc.moveTo(lerp(-w, w, u), -31); cc.quadraticCurveTo(lerp(-w, w, u) * 1.1, -24, e[0], e[1] - 4); } }, celOf(D.cloth), 1.3);
    });
    toon(c, (cc) => cc.roundRect(-w - 0.9, -35.2, 2 * w + 1.8, 4.6, 1.8), D.belt, { sh: 1, lw: 1.6 });
    if (o.front) toon(c, (cc) => { cc.moveTo(-4, -50.6); cc.lineTo(4, -50.6); cc.lineTo(0.4, -44.6); cc.closePath(); }, D.skin, { sh: 0, lw: 1.3 });
  }
  const FOOT = 1.0;
  K.define('jason', {
    skin: '#CF9263', hair: '#5A3A22', cloth: '#3E8A4A', cloth2: '#F2C95A', belt: '#E8B84A', boot: '#7A5230', eye: '#3E5A2E', build: 1.05, h: 1.03, dress: 0, key: 'ram_hood', prop: 'anchor', cape: GOLD, hem: true,
    box: { x0: -46, y0: -92, w: 92, h: 106 }, runBox: { x0: -48, y0: -114, w: 96, h: 124 },
    drawFace: jasonFace,
    drawKey(c, D, id, layer, front, P) {
      if (!front && layer === 'back' && K.actSize) K.actSize(c, D, P);
      if (!front) { if (layer === 'back') fromBehind(c, D, P); else headBehind(c, D, P); return; }
      if (layer === 'back') { if (!P.live) { fleeceCape(c, sin(((P.ph || 0) - 0.12) * TAU) * 2); if (P.slung && !P.closeup) { c.save(); c.translate(-6, -58); c.rotate(-2.2); c.scale(0.8, 0.8); stoneAnchor(c); c.restore(); } } return; }
      jasonHead(c, D, P);
      if (P.closeup) for (const sd of [-1, 1]) { c.save(); c.translate(sd * 14, -46); woolShoulder(c, sd, sd < 0 ? 1 : 1.3); if (sd > 0) { c.translate(13.4, -11.6); c.rotate(0.1); c.scale(0.92, 0.92); ramHead(c, -0.6); } c.restore(); }
    },
    drawTorso(c, D, P, bw, front) {
      tunic(c, D, P, bw, { hem: -14.4, hw: 13.4, front, wind: (P.wind == null ? 3 : P.wind) * (front ? 1 : -1) + sin((P.ph || 0) * TAU) * 1.2 });
      if (!front) return;
      for (const sd of [-1, 1]) tLimb(c, [sd * 11.5, -49, sd * 6, -44.4, 0.8, -41.4], 3.8, GOLD);     // the fore legs of the fleece, knotted on his chest
      toon(c, (cc) => { lock(cc, 0, -41, -4.6, -32.4, 4.2, 0.6); lock(cc, 1.4, -41, 5.4, -33.6, 4.2, -0.6); }, GOLD, { sh: 0.8, lw: 1.5 }); toon(c, (cc) => { ell(cc, -4.9, -31.6, 1.9, 1.9, 0); ell(cc, 5.8, -32.8, 1.9, 1.9, 0); }, HOOF, { sh: 0, lw: 1.2 });
      toon(c, (cc) => circ(cc, 0.8, -41.4, 3), GOLD_L, { sh: 0.9, lw: 1.5 });
    },
    overLeg(c, D, L, side, w, back) {
      const bare = side === (back ? -1 : 1);                               // his left foot: never a sandal on it
      if (bare) { const sole = L[6] > 0.5, k = (L[8] || 1) * FOOT; bareFoot(c, L[4], L[5] + (sole ? 1 : 0), k * (sole ? 0.9 : 0.86), D.skin, sole ? 'sole' : back ? 'heel' : 'stand', 0, 1); L[4] = NaN; return; }
      if (K.TV.far) return; tLine(c, (cc) => { for (let i = 0; i < 3; i++) { const u = 0.3 + i * 0.24, x = lerp(L[2], L[4], u), y = lerp(L[3], L[5], u); cc.moveTo(x - w * 0.5, y - 1.8); cc.lineTo(x + w * 0.5, y + 1.6); cc.moveTo(x + w * 0.5, y - 1.8); cc.lineTo(x - w * 0.5, y + 1.6); } }, D.boot, 1.6);   // the one sandal is laced to the knee
    },
    overArm(c, D, g, A, bw, front, P, w) {
      if (g.live) return;
      if (P && P.closeup) { g.sx = NaN; return; }
      K.sleeve(c, g, w, D.cloth, 0.55); const x = lerp(g.ex, g.hx, 0.55), y = lerp(g.ey, g.hy, 0.55), a = Math.atan2(g.hy - g.ey, g.hx - g.ex); c.save(); c.translate(x, y); c.rotate(a); toon(c, (cc) => cc.roundRect(-2.4, -w * 0.62, 4.8, w * 1.24, 1), D.belt, { sh: 0.6, lw: 1.3 }); c.restore();
      if (front) { const sd = g.sx < 0 ? -1 : 1; c.save(); c.translate(g.sx + (sd > 0 ? 1.5 : 0), g.sy + (sd > 0 ? 0.6 : 0)); woolShoulder(c, sd, sd < 0 ? 0.82 : 1.12); if (sd > 0) { c.translate(8.7, -14); c.rotate(0.1); c.scale(0.84, 0.84); ramHead(c, -0.5); } c.restore(); g.sx = NaN; }
    },
    drawProp(c, D, g, front, P) {                                          // hand -> rope -> stone, for the still pictures
      if (P.closeup) return; const l = 13, a = front ? g.ang : g.ang, ex = g.hx + cos(a) * l, ey = g.hy + sin(a) * l; rope(c, [[g.hx, g.hy], [lerp(g.hx, ex, 0.5) - sin(a) * 1.6, lerp(g.hy, ey, 0.5) + cos(a) * 1.6], [ex, ey]], 2.6, ROPE, 1.5); c.save(); c.translate(ex + cos(a) * 3, ey + sin(a) * 3); c.rotate(a); c.scale(0.74, 0.74); stoneAnchor(c); c.restore();
    }
  });
  Object.assign(FT_PIECE, {
    ja_stone: [{ x0: -9, y0: -26, w: 43, h: 52 }, stoneAnchor],
    ja_ram: [{ x0: -24, y0: -17, w: 48, h: 35 }, (c) => ramHead(c, null)],
    ja_wool0: [{ x0: -11, y0: -11, w: 22, h: 22 }, (c) => woolShoulder(c, -1, 0.82)],
    ja_wool1: [{ x0: -14, y0: -14, w: 28, h: 28 }, (c) => woolShoulder(c, 1, 1.12)],
    ja_leg: [{ x0: -6, y0: -36, w: 34, h: 46 }, (c) => {   // the raised leg on the rail with the piece of tunic that hangs over the knee
      const D = TOON.jason; legOnRail(c, 15.6, -3.4, D.skin); const hem = (cc) => { cc.moveTo(3, -31); cc.quadraticCurveTo(10, -30, 13.4, -26.6); cc.quadraticCurveTo(16, -21, 14, -14.8); cc.quadraticCurveTo(8, -11.6, 2.4, -13); cc.quadraticCurveTo(1, -22, 3, -31); cc.closePath(); }; toon(c, hem, D.cloth, { sh: 1.8, lw: 0 });
      clipTo(c, hem, () => { tLine(c, (cc) => { cc.moveTo(6, -30); cc.quadraticCurveTo(7, -22, 9.4, -15.6); }, celOf(D.cloth), 1.8); tLine(c, (cc) => { cc.moveTo(14.4, -28); cc.quadraticCurveTo(15, -21, 12.8, -15.8); cc.quadraticCurveTo(7.4, -13, 0, -14.4); }, D.belt, 2.6); });
      c.beginPath(); c.moveTo(12.4, -27.4); c.quadraticCurveTo(16.4, -22, 14, -14.8); c.quadraticCurveTo(8, -11.6, 1.6, -13); line(c, TINK, 2.4);
    }],
    ja_coil: [{ x0: -9, y0: -4, w: 18, h: 24 }, (c) => { for (const [x, r, a] of [[-1.4, 6.6, 0.12], [1.2, 6, -0.1]]) { const e = (cc) => ell(cc, x, 8, r * 0.62, r + 1.6, a); c.beginPath(); e(c); line(c, TINK, 5.2); c.beginPath(); e(c); line(c, ROPE, 2.4); } if (!K.TV.far) { c.beginPath(); for (const [x, y] of [[-5, 7], [4.8, 6], [-3.6, 12], [3.6, 12], [0.4, 15.6]]) { c.moveTo(x - 1, y - 0.9); c.lineTo(x + 1, y + 0.9); } line(c, dk(ROPE, 0.32), 0.9); } }],
    ja_fist: [{ x0: -7, y0: -7, w: 14, h: 14 }, (c) => K.grip(c, 0, 0, 4.2, TOON.jason.skin, 0)]
  });
  /** Wool from discs: S = the outline (clockwise), size = how far the bumps lie apart, r = their size. Three fills and no stroke. */
  function wool(ctx, S, size, r, main, cel, g) {
    const L = []; for (let i = 0; i < S.length; i++) { const a = S[i], b = S[(i + 1) % S.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / size)); for (let j = 0; j < n; j++) L.push(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)); }
    const go = (col, q, ox, oy) => { ctx.beginPath(); for (let i = 0; i < S.length; i++) { if (i) ctx.lineTo(S[i][0] + ox, S[i][1] + oy); else ctx.moveTo(S[i][0] + ox, S[i][1] + oy); } ctx.closePath(); for (let i = 0; i < L.length; i += 2) { const k = q * (i % 4 ? 1.12 : 0.92) + (q > r ? 0 : 0); ctx.moveTo(L[i] + ox + k, L[i + 1] + oy); ctx.arc(L[i] + ox, L[i + 1] + oy, k, 0, TAU); } ctx.fillStyle = col; ctx.fill(); };
    go(TINK, r + g, 0, 0); if (cel !== main) go(cel, r, 0, 0); go(main, cel !== main ? r * 0.7 : r, cel !== main ? -0.9 : 0, cel !== main ? -1.1 : 0);
  }

  /** The cape of wool with two hanging legs, wave i of CAPE_N: cached pictures, the spring in under() pulls and leans them. Live it cost as much as the whole man. */
  const CAPE_N = 12;
  function capeArt(c, i) {
    const p = i / CAPE_N * TAU, w = 1.25, far = K.TV.far, Q = CAPE.map((q, j) => { const k = CAPE_K[j], a = p - j * 0.62; return [q[0] + w * 2.2 * sin(a) * k, q[1] + w * 2.4 * sin(a + 1 - j * 0.12) * k]; }), leg = (j, x, y, a) => { const q = Q[j]; return [q[0] + x, q[1] + y, a + 0.25 * sin(p - j) * w]; };
    { const B = [leg(5, -1, 1, 0.5), leg(12, 2, 6, 2.5)]; for (const pass of [0, 1, 2, 3]) { c.beginPath(); for (const q of B) { const ca = cos(q[2]), sa = sin(q[2]), l = pass > 1 ? 5 : 0, e = pass > 1 ? 10 : 6; c.moveTo(q[0] + ca * l, q[1] + sa * l); c.lineTo(q[0] + ca * e, q[1] + sa * e); } c.lineCap = pass ? 'butt' : 'round'; c.strokeStyle = pass === 1 ? K.tc(GOLD) : pass === 3 ? K.tc(HOOF) : TINK; c.lineWidth = [8, 4.6, 8.4, 5][pass]; c.stroke(); } }
    wool(c, Q, 7.4, 3.3, K.tc(GOLD), far ? K.tc(GOLD) : K.tc(celOf(GOLD)), 2); if (far) return;
    c.beginPath(); for (const q of CURLS) { const x = q[0] + w * 1.6 * sin(p - q[0] * 0.16) * q[2], y = q[1]; c.moveTo(x + 2.1, y + 1); c.arc(x, y, 2.1, 0.5, -2.6, true); } line(c, K.tc(GOLD_D), 1.15);
  }
  for (let i = 0; i < CAPE_N; i++) FT_PIECE['ja_cape' + i] = [{ x0: -34, y0: -63, w: 86, h: 63 }, (c) => capeArt(c, i)];
  /** Puts wave i of the cape without its empty corners, and without the piece his body hides (all: it swings so far that one could see it). */
  const CAPE_R = [[-31, -60, 24, 51], [6, -60, 31, 57], [36, -41, 15, 38], [-8, -18, 19, 10]], CAPE_M = [-8, -60, 19, 43];
  function capePut(ctx, N, i, all) {
    let b = N.b; while (b < 4.1 && b * 1.08 < N.ps) b *= Math.SQRT2; b = Math.round(b * 1e4) / 1e4; const P = FT_PIECE['ja_cape' + i], e = K.sprite('toon:foot:piece:ja_cape' + i + ':' + b + ':' + N.mode, P[0], b, (c) => K.withToon(N.mode, K.TOL, () => { c.lineJoin = 'round'; c.lineCap = 'round'; P[1](c); return null; })); if (!e.cv.width) return;
    const go = () => { for (const q of all ? CAPE_R.concat([CAPE_M]) : CAPE_R) ctx.drawImage(e.cv, (q[0] - e.x0) * b, (q[1] - e.y0) * b, q[2] * b, q[3] * b, q[0], q[1], q[2], q[3]); }; go();
    if (N.flash > 0.01) { const ga = ctx.globalAlpha, op = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; for (const k of [1, 0.7]) { ctx.globalAlpha = ga * clamp(N.flash * k, 0, 1); go(); } ctx.globalAlpha = ga; ctx.globalCompositeOperation = op; }
  }
  /* His arms: the forearm with the gold band lies along +x from the elbow, the upper arm with the green sleeve from the shoulder; the upper one has no ink at its end, so the elbow is one piece of skin. */
  { const D = TOON.jason, w = 5.8 * Math.sqrt(D.build), ln = (c, x0, x1, dy) => { c.beginPath(); c.moveTo(x0, dy || 0); c.lineTo(x1, dy || 0); }, st = (c, col, lw, cap) => { c.lineCap = cap || 'round'; c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }, skin = (c, l) => { const far = K.TV.far; ln(c, 0, l); st(c, K.tc(far ? D.skin : celOf(D.skin)), w); if (!far) { ln(c, 0, l, 0.9); st(c, K.tc(D.skin), w * 0.66); } };
    FT_PIECE.ja_fore = [{ x0: -6, y0: -6.5, w: 25, h: 13 }, (c) => { ln(c, 0, 11); st(c, TINK, w + 4.2); skin(c, 11); if (K.TV.far) return; ln(c, 4.9, 7.4); st(c, TINK, w + 4.6, 'butt'); ln(c, 5.6, 6.7); st(c, K.tc(D.belt), w + 1.4, 'butt'); }];
    FT_PIECE.ja_upper = [{ x0: -7, y0: -7, w: 25, h: 14 }, (c) => { ln(c, 0, 12); st(c, TINK, w + 4.2, 'butt'); skin(c, 12); ln(c, 0, 8.2); st(c, TINK, w + 5.4); st(c, K.tc(D.cloth), w + 1.8); if (!K.TV.far) { ln(c, 0, 7.6, -1.6); st(c, K.tc(celOf(D.cloth)), 1.6); } }];
    FT_PIECE.ja_hand = [{ x0: -7, y0: -7, w: 14, h: 14 }, (c) => toon(c, (cc) => circ(cc, 0, 0, 3.9), D.skin, { sh: 0.8, lw: 1.9 })];
    FT_PIECE.ja_line = [{ x0: -3, y0: -4, w: 22, h: 8 }, (c) => liveRope(c, () => { c.moveTo(0, 0); c.lineTo(16, 0); }, 2.6, K.tc(ROPE), 1.6, K.TV.far)]; }
  const AK = [0, 0, 0, 0, 0, 0];
  /** One arm: side -1 | 1, to the hand (hx, hy), z = how much it comes at us, bend. The same bones as the arms of the game (ftArms). */
  function armOf(ctx, N, D, side, hx, hy, z, bend) {
    const sx = side * 11.2 * D.build, sy = -46.5; z = clamp(z, 0, 1); const l = lerp(1, 0.62, z), st = clamp(Math.hypot(hx - sx, hy - sy) / (22.4 * l), 1, 1.3), q = K.rigKnee(sx, sy, hx, hy, 12 * l * st, 11 * l * st, bend, AK);
    const ex = q[0], ey = q[1], a1 = q[2], a2 = q[3], X1 = q[4], Y1 = q[5]; ftPut(ctx, N, 'ja_fore', ex, ey, a2, 1, l * st); ftPut(ctx, N, 'ja_upper', sx, sy, a1, 1, l * st); return [X1, Y1, z];
  }

  /* ============================================================ on foot and aboard: the live parts
   * Channels: hx hy hz the hand with the rope, ox oy oz the other one, wr the way from the hand to the stone, wk how long the rope is let out (below 0.2: the stone hangs on his back), wf 0..1 the stone comes at us,
   * q 1 = he whirls it over his head, q2 1 = the rest of the rope hangs as a coil in the other hand. */
  const ST = { seen: -9e9, hx: 0, hy: 0, hk: 0, tx: null, ty: 0, wx: 0, wseen: -9e9 };   // on the canvas: the hand that holds the rope (hx hy, hk = the size of the stone there), where the stone left it (tx ty); the shot anchor_stone reads it. wx = where on the road the stone drags
  const RUNP = 13, away = (s) => num((s.art || NONE).anchor, 0) >= 2;   // the anchor is out on its rope (fight.js): he has only this one. Until it is home his back is empty and in his hand is nothing but the rope
  function under(ctx, N, D, s, A, v, W, O) {
    const P = N.pose || NONE, dt = Math.min(0.05, A.dt || 0), px = v.dx + v.tw * 46, py = v.dy - (v.sq - 1) * 46, S = A.ck || (A.ck = { x: px, y: py, vx: 0, vy: 0, r: 0, rv: 0 }); if (A.first) { S.x = px; S.y = py; S.vx = S.vy = S.r = S.rv = 0; }
    if (dt > 0) for (let i = 0; i < 2; i++) { S.vx += ((px - S.x) * 110 - S.vx * 8) * dt / 2; S.vy += ((py - S.y) * 140 - S.vy * 9) * dt / 2; S.x += S.vx * dt / 2; S.y += S.vy * dt / 2; S.rv += (((px - S.x) * -0.035 - S.r) * 170 - S.rv * 9) * dt / 2; S.r = clamp(S.r + S.rv * dt / 2, -0.5, 0.5); }
    const lazy = A.M === 'broken' ? 0.3 : 1, sink = A.M === 'broken' ? 7 : 0, lx = clamp((S.x - px) * 1.5, -22, 18) * 0.85 - (1 - lazy) * 8, ly = clamp((S.y - py) * 1.6, -14, 12) * 0.85 + sink, t = N.calm ? 0 : A.t;
    if (Math.abs(v.tw) < 2e-4) v.tw = 0;
    A.cp = A.first || A.cp == null ? t * 1.34 : A.cp + (N.calm ? 0 : dt * 1.34 * lazy); if (!(A.jx && A.jx.length)) A.jx = [0, 0]; A.jx[0] = W[0]; A.jx[1] = O[0]; W[0] = O[0] = NaN;   // his arms are his own (over): pictures, no strokes
    if (v.wk < 0.5 && !away(s) && !(P.slung)) { const u = clamp((0.5 - v.wk) / 0.25, 0, 1); ftPut(ctx, N, 'ja_stone', lerp(-20, -7, u), lerp(-46, -60, u), -2.1 + 0.04 * sin(t * 8), 0.82 * u); }   // slung over his back
    ctx.save(); { const sh = Math.abs(lx) < 0.3 ? 0 : lx / 30, sy = 1 + ly / 34; ctx.transform(1, 0, sh, sy, sh * 46, 46 * sy - 46); } capePut(ctx, N, Math.floor(fract(A.cp) * CAPE_N) % CAPE_N, Math.abs(lx) > 4 || Math.abs(v.tw) > 0.05 || Math.abs(v.sq - 1) > 0.09); ctx.restore();
  }
  /** A streak behind something heavy that is swung: from angle a0 to a1 round (x, y), r0..r1 wide, thin at its old end. */
  function streak(ctx, x, y, rx, ry, a0, a1, w, col, al) {
    const n = 9, ga = ctx.globalAlpha; ctx.globalAlpha = ga * al; ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n), k = 1 + w * i / n; ctx.lineTo(x + cos(a) * rx * k, y + sin(a) * ry * k); } for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n), k = 1 - w * i / n; ctx.lineTo(x + cos(a) * rx * k, y + sin(a) * ry * k); } ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = ga;
  }
  function put(ctx, N, D, s, A, v, W0, O0) {
    const W = [A.jx[0], W0[1]], O = [A.jx[1], O0[1]], p = N.part, M = N.move, dt = Math.min(0.05, A.dt || 0), t = A.t, S = A.an || (A.an = { a: v.wr, w: 0, wa: 0, sp: 0, k: 1, sag: 0 }); if (A.first) { S.a = v.wr; S.w = S.wa = S.sp = 0; S.k = 1; }
    if (M === 'anchor_drop' && !away(s)) { const c = onCanvas(ctx, W[0], W[1]); ST.hx = c[0]; ST.hy = c[1]; ST.seen = performance.now(); ST.hk = K.pxScale(ctx) * 0.74; }
    const out = away(s), swing = p === 's' || p === 'c' || p === 'f', whip = M === 'rope_sweep' && (p === 'c' || p === 'f') && N.arc !== false; S.k = out ? 0 : 1;
    if (out) { const c = onCanvas(ctx, W[0], W[1]); ST.hx = c[0]; ST.hy = c[1]; ST.seen = performance.now(); ST.hk = K.pxScale(ctx) * 0.74; if (!whip) { A.grip = 2.4; return; } }
    if (v.wk < 0.25) return;
    let ex, ey, ang, k = 0.74 * (1 + 0.95 * clamp(v.wf, 0, 1.6)), len = RUNP * v.wk;
    const wh = clamp(v.q, 0, 1);
    if (wh > 0.02 && dt > 0) { S.sp = lerp(S.sp, (8 + 13 * clamp(num((s.art || NONE).anchor, 0), 0, 1)) * (0.45 + 0.55 * A.slow), 1 - Math.exp(-dt * 9)); S.wa += S.sp * dt; } else if (wh <= 0.02) { S.sp = 4; S.wa = PI * 0.75; }
    const sw = N.sad ? 0.10 : 0.2, want = v.wr + (p || A.fig ? 0 : sw * sin(A.gait * TAU - 0.9)) + clamp(-(v.dx - num(S.dx, v.dx)) / Math.max(0.008, dt) * 0.0016, -0.5, 0.5); S.dx = v.dx;
    if (swing) { S.w = (v.wr - S.a) / Math.max(0.01, dt) * 0.3; S.a = v.wr; } else if (dt > 0) for (let i = 0; i < 2; i++) { S.w += ((want - S.a) * 95 - S.w * 8) * dt / 2; S.a += S.w * dt / 2; }
    ang = S.a - v.tw * (p ? 0 : 1); ex = W[0] + cos(ang) * len; ey = W[1] + sin(ang) * len; let sa = ang;
    if (whip) {   // the stone goes round low over the road, from one side of him to the other: its place is a place of the world
      const u = p === 'c' ? 0.44 + 0.56 * (1 - Math.pow(1 - clamp(A.since / 0.14, 0, 1), 2)) : 1, th = (q) => lerp(-1.42, 1.42, q), R0 = clamp(num(s.roadX, 438) - num(s.runX, 288) + 16, 120, 214), at = (q) => { const g = K.roadPt(ctx, s, num(s.roadX, 0) - cos(th(q)) * R0, num(s.roadY, 405) + sin(th(q)) * 170, 9); return g || [sin(th(q)) * 120, 8 + 44 * cos(th(q))]; }, e = at(u);
      const old = (p === 'f' ? 0.12 : 0) + A.since; if (old < 0.3 && !N.calm) { const q0 = clamp(u - 0.6, 0, 1) + clamp((old - 0.1) / 0.2, 0, 1) * 0.62, n = 12, L = [], R = []; if (q0 < u - 0.03) { const ga = ctx.globalAlpha, z = 1 - clamp((old - 0.1) / 0.2, 0, 1); for (const [k1, col, al] of [[1, '#FFF3CC', 0.5], [0.5, '#FFFFFF', 0.75]]) { ctx.beginPath(); for (let i = 0; i <= n; i++) { const g = at(lerp(q0, u, i / n)), w = 17 * k1 * z * Math.pow(i / n, 0.8); if (i) ctx.lineTo(g[0], g[1] - 7 - w); else ctx.moveTo(g[0], g[1] - 7 - w); } for (let i = n; i >= 0; i--) { const g = at(lerp(q0, u, i / n)), w = 11 * k1 * z * Math.pow(i / n, 0.8); ctx.lineTo(g[0], g[1] - 7 + w); } ctx.closePath(); ctx.globalAlpha = ga * al; ctx.fillStyle = col; ctx.fill(); } ctx.globalAlpha = ga; } }
      ex = e[0]; ey = e[1] - 9; const zt = 1 + 0.55 * cos(th(u)); k = 0.92 * zt; sa = Math.atan2(ey - W[1], ex - W[0]);
      liveRope(ctx, () => { ctx.moveTo(W[0], W[1]); ctx.quadraticCurveTo(lerp(W[0], ex, 0.5) - 14 * cos(u * PI), lerp(W[1], ey, 0.62) + 9, ex, ey); }, 2.8, ftCol(N, ROPE), 1.6, N.far); if (out) ftPut(ctx, N, 'ja_coil', ex, ey, sa, k * 0.8); else ftPut(ctx, N, 'ja_stone', ex, ey, sa, k); A.grip = sa; return;   // (the anchor still lies out there: only the loose end of the rope)
    }
    if (N.sad && M === 'one_sandal' && p) {   // from her deck he throws the stone on its rope down on the runner and hauls it back; it flies before her side, so the ship puts it on the picture (RIG.the_argo.draw)
      if (p === 'w') A.ot = 0; else if (p === 's') A.ot = num(A.ot, 0) + dt; const u = p === 's' ? Math.pow(clamp((num(A.ot, 0) + 0.02) / 0.13, 0, 1), 1.4) : p === 'c' || p === 'f' ? 1 - ease(clamp((A.since - 0.14) / 0.2, 0, 1)) : 0, g = u > 0.01 ? K.roadPt(ctx, s, num(s.runX, 288) + 16, num(s.roadY, 405), 24) : null;
      if (g) { const X = lerp(ex, g[0], u), Y = lerp(ey, g[1], u) - 26 * sin(u * PI) * (p === 's' ? 1 : 0.4); A.flung = { m: ctx.getTransform(), n: { ps: N.ps, b: N.b, mode: N.mode, far: N.far, flash: N.flash }, x0: W[0], y0: W[1], x: X, y: Y, k: lerp(k, 1.2, u), a: lerp(sa, Math.atan2(Y - W[1], X - W[0]), Math.min(1, u * 2)), u, hit: p !== 's' && A.since < 0.16 ? A.since / 0.16 : -1 }; A.grip = A.flung.a; return; }
    }
    if (wh > 0.02) {   // round over his head: in front of him low and large, behind him high and small
      const a = S.wa, R0 = 30, cx = W[0] + 5, cy = W[1] - 11, wx = cx + cos(a) * R0, wy = cy + sin(a) * 8.5, z = 1 + 0.26 * sin(a); if (!N.calm && S.sp > 7) for (const [d0, r, w] of [[1.5, 1.18, 0.11], [1.15, 0.86, 0.07]]) streak(ctx, cx, cy, R0 * r, 8.5 * r + 3, a - d0 * clamp(S.sp / 16, 0.4, 1.1), a - 0.22, w, '#FFFDF2', 0.75 * wh);
      ex = lerp(ex, wx, wh); ey = lerp(ey, wy, wh); k = lerp(k, 0.74 * z, wh); sa = Math.atan2(ey - W[1] + 3, ex - W[0]); S.a = sa; S.w = 0; const c = onCanvas(ctx, ex, ey); ST.tx = c[0]; ST.ty = c[1];
    }
    if (M === 'one_sandal' && (p === 'c' || (p === 'f' && A.since < 0.22)) && !N.calm) { const u = clamp(A.since / 0.2, 0, 1); streak(ctx, W[0] + 6, W[1] - 4, len + 26, len + 20, lerp(3.3, 2.1, u), 1.7, 0.42, '#FFF3CC', 0.85 * (1 - u * u)); }   // the way it came
    const bx = -sin(ang) * 3 * (wh > 0 ? 0 : clamp(S.w * 0.3, -1.4, 1.4));
    if (wh < 0.02 && len < 24) ftPut(ctx, N, 'ja_line', W[0], W[1], ang, 1, len / 16);
    else liveRope(ctx, () => { ctx.moveTo(W[0], W[1]); ctx.quadraticCurveTo((W[0] + ex) / 2 + bx, (W[1] + ey) / 2 - (wh > 0.5 ? 2 : 0), ex, ey); }, 2.6, ftCol(N, ROPE), 1.6, N.far);
    if (S.k > 0.02) ftPut(ctx, N, 'ja_stone', ex, ey, sa, k * Math.min(1, S.k * (1.6 - 0.6 * S.k)));
    A.grip = sa;
  }
  /** Over everything: the green sleeves with their gold bands, the wool on both shoulders, the ram's head that looks at you, his fists. */
  function over(ctx, N, D, s, A, v, W, O) {
    W[0] = A.jx[0]; O[0] = A.jx[1]; const HO = armOf(ctx, N, D, 1, O[0], O[1], v.oz, O[1] < -58 ? 1 : -1), HW = armOf(ctx, N, D, -1, W[0], W[1], v.hz, W[1] < -58 ? -1 : 1), coil = v.q2 > 0.5 || (away(s) && !A.part);
    const sx = 11.2 * D.build, S = A.ck || NONE, r = num(S.r, 0) + (N.calm ? 0 : 0.05 * sin(A.gait * TAU * 2 - 0.8)), dip = 1.2 * sin(A.gait * TAU * 2 - 0.5);
    ftPut(ctx, N, 'ja_wool0', -sx, -46.5, r * 0.5, 1); ftPut(ctx, N, 'ja_wool1', sx + 1.5, -45.9, r * 0.5, 1);
    { const x = sx + 15.4 + num(S.r, 0) * 6, y = -58.4 + dip * (A.fig ? 0.3 : 1) + (A.M === 'broken' ? 5 : 0), a = 0.1 + r * 1.2; ftPut(ctx, N, 'ja_ram', x, y, a, 0.86); if (!N.far && !(N.flash > 0.3)) { const bx = num(s.runX, 0), l = N.sad ? -0.5 : clamp((num(s.roadY, 405) - num(s.seeY, 405)) / 60, -1, 1); void bx; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(0.86, 0.86); ramEyes(ctx, -0.35 + l + 0.5 * sin(A.t * 0.9), 0.3 * sin(A.t * 1.3)); ctx.restore(); } }
    if (N.far) { ftPut(ctx, N, 'ja_hand', HW[0], HW[1], 0, 1 + 0.45 * HW[2]); ftPut(ctx, N, 'ja_hand', HO[0], HO[1], 0, 1 + 0.45 * HO[2]); }
    else { ftPut(ctx, N, 'ja_fist', W[0], W[1], num(A.grip, 1.6) - PI / 2, 0.84 + 0.34 * v.hz); if (coil) { ftPut(ctx, N, 'ja_coil', O[0], O[1], num(S.r, 0) * 0.8 + 0.1 * sin(A.t * 6), 0.84 + 0.3 * v.oz); ftPut(ctx, N, 'ja_fist', O[0], O[1], 0.3, 0.84 + 0.34 * v.oz); } else ftPut(ctx, N, 'ja_hand', HO[0], HO[1], 0, 1 + 0.45 * HO[2]); }
    if (N.sad && ctx.getTransform) { A.jm = ctx.getTransform(); A.jn = N; }
  }
  const N1 = (o) => Object.assign({ live: true, wind: 4, lid: 0.45, brow: 0.5, look: -0.3, mouth: 'smile', headTilt: -0.05 }, o);
  /** A wind-up that goes on through the whole warning: from pose a to pose b (b says only what changes). */
  const drawn = (a, b) => (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), o = Object.assign({}, a); for (const k in b) o[k] = lerp(num(a[k], 0), b[k], e); return o; };
  const legs = (L, R) => ({ get '-1'() { return L.slice(); }, get '1'() { return R.slice(); } });
  /** The throw: he whirls the stone faster and faster over his head, lets it go, and the arm follows it. */
  const gone = away, SWEEPW = drawn({ hx: -24, hy: -40, wr: 1.9, wk: 1, ox: 14, oy: -34, q2: 1, tw: 0, dx: 0, sq: 0.98 }, { hx: -33, hy: -31, wr: 3.05, wk: 1.5, wf: 0, ox: -6, oy: -30, tw: -0.3, dx: -12, dy: 5, sq: 0.84 });
  const hurl = (lift) => (s, A) => { const e = clamp(num((s.art || NONE).anchor, 0), 0, 1); if (!gone(s)) { A.let = null; return { hx: -13 - 3 * e, hy: -70 - lift - 6 * e, ox: 25, oy: -44 - 14 * e, wr: -1.6, wk: 1, q: 1, tw: -0.03 - 0.13 * e, dx: -5 * e, dy: 2 * e, sq: 0.99 + 0.05 * e }; }
    if (A.let == null) A.let = A.t; const u = clamp((A.t - A.let) / 0.16, 0, 1), w = ease(clamp((A.t - A.let - 0.12) / 0.3, 0, 1)); return { hx: lerp(-2, -14, w), hy: lerp(-58, -42, w), hz: lerp(0.8 * u, 0.4, w), ox: lerp(20, 2, w), oy: lerp(-40, -36, w), q: 0, wr: 1.4, tw: lerp(0.16, -0.08, w), dx: lerp(8, -3, w), dy: 2, sq: lerp(1.06, 0.95, w) }; };
  /** His arms hang and he gapes at the rocks; was your answer right, he is quite undone: he sways, his head turns after the dove, the anchor hand drags, until he looks up again. */
  const gaping = (s, A) => { const p = num((s.art || NONE).paid, 0), w = sin(A.t * 5); if (!(p > 0)) return { hx: -19, hy: -24 + 1.6 * w, ox: 19, oy: -24 - 1.6 * w, wk: 0, q2: 0, tw: -0.05 + 0.03 * sin(A.t * 2.6), sq: 0.97 }; const u = clamp((p - 0.9) / 0.1, 0, 1), q = sin(A.t * 3.4); return { hx: -15 - 2 * q, hy: lerp(-16, -40, u) + 1.5 * w, ox: 17 - 2 * q, oy: lerp(-15, -38, u) - 1.5 * w, wk: 0, q2: 0, tw: (0.13 * q - 0.02) * (1 - u), dx: 4.5 * q * (1 - u), dy: lerp(4, 0, u), sq: lerp(0.89, 1.02, u) + 0.015 * w }; };
  FT.jason = {
    live: true,
    rest: { hx: -25, hy: -42, ox: 21, oy: -37, wr: 1.62, ou: 0, q: 0, q2: 1, wk: 1, wf: 0 },
    ride: { live: true, wind: 5, seated: false, legPose: 'plant', legRun: null, legPts: legs([-4.8, -25, -9, -14, -9, -3, 0, false], [4.8, -25, 7, -20, 7, -20, 0, false]), headTilt: -0.05, lid: 0.45, brow: 0.5, look: -0.4, mouth: 'smile', onRail: true },
    figs: {
      run: (k) => N1({ bend: 0.05 + 0.02 * sin(k / 16 * TAU * 2), headTilt: -0.07 + 0.03 * sin(k / 16 * TAU * 2 + 1) }),
      low: ['strike', 4, N1({ legPose: 'crouch', by: 3 })], step: ['strike', 5, N1({ legPose: 'lunge', by: 1, mouth: 'open' })], wide: ['strike', 5, N1({ legPose: 'wide', by: 1, mouth: 'open' })], air: ['jump', 2, N1({ mouth: 'open' })],
      rest: ['cast', 0, N1({ legPose: 'plant', by: 1, mouth: 'open', sad: true, headTilt: 0.08 })], knee: ['kneel', 0, N1({ eyes: 'shut', mouth: 'o', sad: true, headDrop: 5, bend: 0.12, drop: true })], up: ['kneel', 1, N1({})],
      reel: ['hurt', 0, N1({ legPose: 'lift', bend: -0.06, headTilt: 0.12, eyes: 'shut', sad: true })], reel2: ['hurt', 1, N1({ legPose: 'plant', sad: true })], knock: ['knock', 0, N1({ sad: true })], call: ['pose', 1, N1({ mouth: 'open', headTilt: -0.12 })], dash: ['dash', 0, N1({})],
      kick: ['strike', 4, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -9.4, -13.6, -8.6, -2.6, 0, false], [4.8, -25, 14, -22, 21, -12, 0.9, true]), by: 0, headTilt: -0.16, mouth: 'smile' })],   // he stands on the sandal and shows us the bare foot
      kick2: ['strike', 4, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -9.8, -12.6, -7.6, -2.6, 0, false], [4.8, -25, 15.4, -26, 23.5, -19.5, 0.9, true]), by: 0, headTilt: -0.22, mouth: 'open' })],
      leap: ['strike', 5, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -15, -18.4, -22, -10.4, 0.3, false], [4.8, -25, 13, -15, 14.4, -1.6, 0, false]), by: 0, mouth: 'open', headTilt: 0.02 })],   // the long lunge, down on the bare foot
      hop: ['cast', 0, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -12.6, -21.4, -8, -12.6, 0.3, true], [4.8, -25, 5.6, -13.6, 4.6, -2.6, 0, false]), by: 0, mouth: 'o', sad: true, eyes: 'shut', headTilt: 0.1 })],      // on one leg, the bare one; the sandal in the air
      hop2: ['cast', 0, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -13, -20, -9.4, -10.4, 0.3, true], [4.8, -25, 8.6, -14.4, 5.2, -2.6, 0, false]), by: 0, mouth: 'open', headTilt: -0.1 })],
      haul: ['strike', 5, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -13, -15, -17, -2.6, 0, false], [4.8, -25, 11.4, -14.6, 15, -2.6, 0, false]), by: 0, mouth: 'smile', headTilt: -0.12 })],                 // heels in the road, against the pull of the rope
      daze: ['cast', 0, N1({ legPose: 'plant', by: 1, mouth: 'open', headTilt: 0.26, headDx: 3, headDrop: 3, look: -0.7, sad: true })], daze2: ['cast', 0, N1({ legPose: 'plant', by: 1, mouth: 'open', headTilt: -0.26, headDx: -3, headDrop: 3, look: 0.7, sad: true })],
      gape: ['cast', 0, N1({ legPose: 'plant', by: 1, mouth: 'open', headTilt: -0.24, look: 0.2, sad: true })]
    },
    moves: {
      one_sandal: { fig: { get w() { return NOW.tel > 0.5 ? 'kick2' : 'kick'; }, s: 'leap', c: 'leap', f: 'leap', get r() { return fract(NOW.T * 1.9) < 0.5 ? 'hop' : 'hop2'; } }, slam: 24, fs: 0.2,
        w: drawn({ hx: -26, hy: -44, wr: 2.3, wk: 1, ox: 24, oy: -31, q2: 0, tw: -0.03, dx: 0, sq: 1 }, { hx: -31, hy: -66, wr: 3.7, ox: 33, oy: -29, tw: -0.24, dx: -11, dy: 1, sq: 0.95 }), s: { hx: -22, hy: -46, hz: 0.3, wr: 2.5, wk: 1, wf: 0.4, ox: 32, oy: -30, q2: 0, tw: 0, dy: -10, sq: 1.06 },
        c: { hx: -5, hy: -35, hz: 0.8, wr: 1.6, wk: 0.9, wf: 1.15, ox: 31, oy: -30, q2: 0, tw: 0.13, dx: 5, dy: 3, sq: 1 }, f: { hx: -4, hy: -32, hz: 0.7, wr: 1.55, wk: 0.9, wf: 1.05, ox: 31, oy: -28, q2: 0, tw: 0.15, dx: 6, dy: 4, sq: 0.95 },
        r: (s, A) => { NOW.T = A.T; const h = Math.abs(sin(A.T * 1.9 * PI)); return { hx: -26, hy: -38 - 6 * h, ox: 30, oy: -30 - 5 * h, wr: 1.7, q2: 0, dy: -9 * h, dx: 7 * sin(A.T * 1.9 * PI), tw: 0.09 * sin(A.T * 1.9 * PI + 0.6), sq: 0.94 + 0.09 * h }; } },
      clashing_rocks: { fig: { w: 'wide', s: 'low', c: 'low', f: 'low', get r() { return NOW.paid > 0 ? (NOW.paid > 0.9 ? 'gape' : fract(NOW.t * 0.54) < 0.5 ? 'daze' : 'daze2') : 'gape'; } }, fs: 0.26,   // he takes hold of the cliffs from afar, draws them apart, and claps his hands
        w: drawn({ hx: -9, hy: -34, ox: 10, oy: -30, wk: 0, q2: 0, sq: 0.87, tw: 0.13, dy: 3 }, { hx: -36, hy: -66, ox: 40, oy: -30, sq: 1.14, tw: -0.15, dy: -4 }), s: { hx: -20, hy: -60, hz: 0.4, ox: 30, oy: -34, oz: 0.4, wk: 0, q2: 0, sq: 1.03 },
        c: { hx: -3, hy: -45, hz: 0.8, ox: 4, oy: -45, oz: 0.8, wk: 0, q2: 0, sq: 0.9, dy: 4 }, f: { hx: -4, hy: -43, hz: 0.7, ox: 5, oy: -43, oz: 0.7, wk: 0, q2: 0, sq: 0.94, dy: 3 }, r: gaping },
      rope_sweep: { fig: { w: 'low', s: 'low', c: 'wide', f: 'wide' }, fs: 0.26,
        w: (s, A) => { if (!gone(s)) return SWEEPW(s); const u = fract(A.t * 3.2), q = u < 0.6 ? ease(u / 0.6) : 1 - ease((u - 0.6) / 0.4); return { hx: -12 - 7 * q, hy: -41, hz: 0.4 - 0.3 * q, ox: 3 - 8 * q, oy: -37 - 2 * q, wr: 1.4, wk: 1, q2: 0, tw: -0.1 - 0.12 * q, dx: -4 - 6 * q, dy: 3, sq: 0.95 - 0.03 * q }; },   // first he hauls his anchor in, hand over hand; it is the only one he has s: { hx: -28, hy: -30, wr: 2.9, wk: 1.6, ox: 4, oy: -30, q2: 1, tw: -0.12, dx: -4, dy: 5, sq: 0.88 },
        c: (s, A) => { const u = clamp(0.44 + A.T / 0.24, 0, 1); return { hx: lerp(-22, 16, u), hy: -30, hz: 0.6 * sin(u * PI), ox: lerp(12, 26, u), oy: -46, wr: 1.5, wk: 1, q2: 0, tw: lerp(-0.12, 0.2, u), dx: lerp(-4, 9, u), dy: 3, sq: 0.94 }; }, f: { hx: 20, hy: -36, ox: 27, oy: -52, wr: 0.2, wk: 1, q2: 0, tw: 0.24, dx: 9, dy: 1, sq: 1 }, r: { hx: -21, hy: -32, ox: 16, oy: -28, wr: 1.7, q2: 1, tw: 0.04, sq: 0.95 } },
      anchor_drop: { fig: { get w() { return NOW.let ? 'step' : 'wide'; }, r: 'haul' }, slam: 0, fs: 0.1, w: hurl(0), s: { hx: -14, hy: -42, ox: 2, oy: -36, q: 0, q2: 0, wr: 1.4, tw: -0.08, dx: -3, sq: 0.95 }, c: { hx: -14, hy: -42, ox: 2, oy: -36 },
        r: (s, A) => { const j = 1.3 * sin(A.t * 23); return { hx: -15 + j, hy: -39, ox: -1 + j, oy: -34, q: 0, q2: 0, wr: 1.4, tw: -0.17 - 0.03 * sin(A.t * 5), dx: -9, dy: 3, sq: 0.93 }; } }
    },
    put, over, under
  };
  /** What the poses of the picture ask (figs are names, chosen before the clocks of this frame run). */
  const NOW = { tel: 0, T: 0, let: false, paid: 0, t: 0 };
  { const w0 = FT.jason.moves.one_sandal.w; FT.jason.moves.one_sandal.w = (s, A) => { NOW.tel = num(s.telegraph, 0); return w0(s, A); }; const h0 = FT.jason.moves.anchor_drop.w; FT.jason.moves.anchor_drop.w = (s, A) => { NOW.let = gone(s); return h0(s, A); }; const c0 = FT.jason.moves.clashing_rocks; for (const k of ['c', 'f']) { const v0 = c0[k]; c0[k] = () => { NOW.paid = 0; return v0; }; } c0.r = (s, A) => { NOW.paid = num((s.art || NONE).paid, 0); NOW.t = A.t; return gaping(s, A); }; }
  /** The boss's own state has more moves than the pose knows: his eyes. */
  const JM = FT.jason.moves;
  SDM.jason = {   // aboard: he stands on the fore deck, the bare foot on the rail
    one_sandal: Object.assign({}, JM.one_sandal, { as: 'one_sandal' }),
    clashing_rocks: { as: 'clashing_rocks', w: drawn({ hx: -20, hy: -40, ox: 20, oy: -31, wk: 0, q2: 0, sq: 0.96 }, { hx: -34, hy: -66, ox: 38, oy: -31, sq: 1.1, tw: -0.07, dy: -3 }), s: { hx: -20, hy: -62, ox: 30, oy: -34, wk: 0, q2: 0 }, c: { hx: -3, hy: -48, hz: 0.8, ox: 4, oy: -48, oz: 0.8, wk: 0, q2: 0, sq: 0.91, dy: 3 }, f: { hx: -4, hy: -46, hz: 0.7, ox: 5, oy: -46, oz: 0.7, wk: 0, q2: 0, sq: 0.95 }, r: JM.clashing_rocks.r },
    anchor_drop: { as: 'anchor_drop', w: hurl(3), c: { hx: -14, hy: -44, ox: 2, oy: -38, q2: 0 }, r: (s, A) => { const j = 1.3 * sin(A.t * 23); return { hx: -15 + j, hy: -43, ox: -1 + j, oy: -38, q: 0, q2: 0, wr: 1.4, tw: -0.19 - 0.03 * sin(A.t * 5), dx: -7, sq: 0.94 }; } },
    bronze_ram: { as: 'bronze_ram', w: drawn({ hx: -20, hy: -60, ox: 20, oy: -44, wr: -2.2, wk: 1, q: 0, q2: 1, tw: 0, sq: 1.02 }, { hx: -31, hy: -70, wr: -2.7, ox: 24, oy: -58, tw: -0.24, dx: -9, sq: 0.93 }), s: { hx: -16, hy: -64, wr: -1.9, wk: 1, ox: 20, oy: -46, q2: 1, tw: 0.02 }, c: { hx: -8, hy: -52, hz: 0.7, wr: 1.9, wk: 1, wf: 0.3, ox: 24, oy: -44, q2: 1, tw: 0.2, dx: 7, sq: 1.02 }, f: { hx: -10, hy: -48, hz: 0.5, wr: 1.8, wk: 1, ox: 23, oy: -42, q2: 1, tw: 0.17, dx: 5 }, r: { hx: -24, hy: -42, ox: 20, oy: -36, wr: 1.65, q2: 1, tw: 0.05, sq: 0.96 } },
    bank_of_oars: { as: 'bank_of_oars', w: drawn({ hx: -20, hy: -52, ox: 22, oy: -50, wr: 1.7, wk: 1, q2: 1, tw: 0, sq: 1 }, { hx: -24, hy: -74, ox: 26, oy: -72, wr: 1.65, q2: 0, tw: -0.08, sq: 1.08, dy: -3 }), s: { hx: -22, hy: -66, ox: 24, oy: -64, wr: 1.7, q2: 0 }, c: { hx: -26, hy: -40, hz: 0.4, ox: 27, oy: -40, oz: 0.4, wr: 1.7, q2: 0, sq: 0.9, dy: 3 }, f: { hx: -26, hy: -42, ox: 27, oy: -42, wr: 1.7, q2: 0, sq: 0.94 }, r: { hx: -24, hy: -42, ox: 20, oy: -36, wr: 1.65, q2: 1, sq: 0.96 } }   // the coxswain: up go the oars, down
  };

  /* ============================================================ what lies and flies on the road (fight.js says where: the shots anchor_stone, clash_rock, white_dove; the zone anchor_rope; two lane pictures) */
  const pen = (ctx, f) => { const ps = K.pxScale(ctx); return { mode: 'n', far: false, b: K.hob(ps * (f || 0.9)), ps, flash: 0, sad: true, calm: true }; };
  /** A rope drawn from (x0, y0) to (x1, y1), w0 thick at one end and w1 at the other; bow = how far its middle hangs down. */
  function ropeTo(ctx, x0, y0, w0, x1, y1, w1, bow, col) {
    const n = 9, L = [], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l; for (let i = 0; i <= n; i++) { const u = i / n; L.push([lerp(x0, x1, u), lerp(y0, y1, u) + bow * 4 * u * (1 - u), lerp(w0, w1, u) / 2]); }
    const strip = (g) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const p = L[i], r = p[2] + g * (0.45 + 0.55 * p[2] / Math.max(w0, w1) * 2); if (i) ctx.lineTo(p[0] + nx * r, p[1] + ny * r); else ctx.moveTo(p[0] + nx * r, p[1] + ny * r); } for (let i = n; i >= 0; i--) { const p = L[i], r = p[2] + g * (0.45 + 0.55 * p[2] / Math.max(w0, w1) * 2); ctx.lineTo(p[0] - nx * r, p[1] - ny * r); } ctx.closePath(); };
    strip(1.8); ctx.fillStyle = TINK; ctx.fill(); strip(0); ctx.fillStyle = col || ROPE; ctx.fill();
    const m = Math.min(26, Math.floor(l / 9)); if (m < 3) return; ctx.beginPath(); for (let i = 1; i < m; i++) { const u = i / m, r = lerp(w0, w1, u) * 0.42, x = lerp(x0, x1, u), y = lerp(y0, y1, u) + bow * 4 * u * (1 - u), tx = ny, ty = -nx; ctx.moveTo(x + nx * r - tx * r, y + ny * r - ty * r); ctx.lineTo(x - nx * r + tx * r, y - ny * r + ty * r); } ctx.lineCap = 'butt'; ctx.strokeStyle = dk(col || ROPE, 0.34); ctx.lineWidth = Math.max(0.8, Math.min(w0, w1) * 0.4); ctx.stroke(); ctx.lineCap = 'round';
  }
  /** Sand thrown up: n clods on arcs of w wide and h high, u 0..1 over their flight. One path. */
  function clods(ctx, x, y, w, h, u, n, sd, r, col) { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = hash(sd + i * 3.7), b = hash(sd + i * 5.1 + 2), v = clamp(u * (1.1 + 0.5 * b), 0, 1); if (v <= 0 || v >= 1) continue; const X0 = x + (a * 2 - 1) * w * (0.35 + 0.65 * v), Y0 = y - h * (0.55 + 0.5 * b) * 4 * v * (1 - v), q = r * (0.7 + 0.6 * b) * (1 - 0.45 * v), c = i * 1.7 + v * 5; for (let j = 0; j < 5; j++) { const e = c + j * TAU / 5, m = q * (0.8 + 0.35 * hash(i + j * 2.3)); if (j) ctx.lineTo(X0 + cos(e) * m, Y0 + sin(e) * m); else ctx.moveTo(X0 + cos(e) * m, Y0 + sin(e) * m); } ctx.closePath(); } inked(ctx, col, 2.6); }
  const SAND = '#E9CB8E', SAND_D = '#C79F62', ROCK = '#8794A6', ROCK_L = '#B4C0CE', ROCK_D = '#5E6A7E';

  /** The anchor: flies on its rope, drags along the lane and ploughs up the sand, comes home. */
  X.PJ.anchor_stone = (ctx, x, y, ang, s) => {
    const N = pen(ctx), fly = clamp(num(s.fly, 1), 0, 1), back = clamp(num(s.back, 0), 0, 1), home = back > 0 || !!s.home, lies = fly >= 1 && !home, T = num(s.t, 0), gy = y + 22, on = performance.now() - ST.seen < 250, h = on ? unmap(ctx, ST.hx, ST.hy) : [x + 6, y - 120], kh = on && ST.hk > 0 ? clamp(ST.hk / N.ps, 0.3, 1.3) : 0.6, k1 = 1.22;
    let X0 = x, Y0 = y - 16, k = k1; const still = !!s.reduced;
    if (home) { const e = back * back; k = lerp(k1, kh, e); X0 = lerp(x, h[0], e * e); Y0 = lerp(y - 16, h[1], e * e); }
    else if (fly < 1) { const e = ease(clamp(fly / 0.55, 0, 1)); k = lerp(kh, k1, fly); if (on && ST.tx != null) { const q = unmap(ctx, ST.tx, ST.ty); X0 = lerp(q[0], x, e); Y0 = lerp(q[1], y - 16 * e, e); } }
    else { const age = s._land == null ? 0 : T - s._land; if (s._land == null) s._land = T; k = k1 * (1 + 0.1 * Math.exp(-age * 9)); X0 = x + (still ? 0 : 1.6 * sin(T * 23) + 1.2 * sin(T * 37)); Y0 = gy - 25 + (still ? 0 : 1.6 * sin(T * 31)); }
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const a = Math.atan2(Y0 - h[1], X0 - h[0]), rot = lies ? lerp(PI / 2, a, 0.4) + (still ? 0 : 0.06 * sin(T * 19)) : a;
    if (lies) {   // the furrow's shadow, the sand it pushes before it
      ctx.fillStyle = 'rgba(40,24,14,0.4)'; ctx.beginPath(); ell(ctx, x, gy + 1, 26, 8, 0); ctx.fill(); const j = still ? 0 : 1; discs(ctx, [x - 17, gy - 3 + j * sin(T * 21), 8, x - 8, gy - 8 + j * sin(T * 26 + 1), 9.5, x + 3, gy - 9 + j * sin(T * 24 + 2), 10, x + 14, gy - 5 + j * sin(T * 28 + 3), 8.5, x + 21, gy, 5.5], SAND, 2.4);
    }
    ropeTo(ctx, h[0], h[1], 2.6 * kh / 0.74, X0, Y0, 2.9 * k, lies ? (still ? 0 : 2.2 * sin(T * 70)) : (home ? 14 * (1 - back) : 18 * sin(fly * PI)));
    if (lies && !still) {   // it hums: the light on both sides of the rope
      const mx = (h[0] + X0) / 2, my = (h[1] + Y0) / 2, l = Math.hypot(X0 - h[0], Y0 - h[1]) || 1, nx = -(Y0 - h[1]) / l, ny = (X0 - h[0]) / l, w = 5 + 2.4 * sin(T * 31); ctx.beginPath(); for (const q of [-1, 1]) { ctx.moveTo(lerp(h[0], X0, 0.2), lerp(h[1], Y0, 0.2)); ctx.quadraticCurveTo(mx + nx * w * 2 * q, my + ny * w * 2 * q, lerp(h[0], X0, 0.86), lerp(h[1], Y0, 0.86)); } ctx.strokeStyle = 'rgba(255,250,224,0.75)'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (!lies && !still) { const l = 26 * k; ctx.globalAlpha *= 0.55; ctx.beginPath(); for (const q of [-1, 0, 1]) { const px = -sin(a) * q * 9 * k, py = cos(a) * q * 9 * k; ctx.moveTo(X0 + px, Y0 + py); ctx.lineTo(X0 + px - cos(a) * l * (home ? -1.6 : 1), Y0 + py - sin(a) * l * (home ? -1.6 : 1)); } line(ctx, '#FFFDF2', 2.6 * k); ctx.globalAlpha /= 0.55; }
    ftPut(ctx, N, 'ja_stone', X0, Y0, rot, k, lies ? k * 0.96 / k : null);
    if (lies) { const j = still ? 0 : 1; discs(ctx, [x - 22, gy + 6 + j * sin(T * 24 + 2), 6.6, x - 13, gy + 9 + j * sin(T * 22), 7.4, x + 12, gy + 9.4 + j * sin(T * 27), 7.6, x + 21, gy + 5 + j * sin(T * 23 + 1), 6.4], SAND, 2.4); if (!still) for (const q of [0, 0.5]) clods(ctx, x, gy + 4, 44, 30, fract(T * 2.6 + q), 5, Math.floor(T * 2.6 + q) * 3.1 + q * 9, 3.2, SAND_D); }
    ctx.restore(); if (lies) { ST.wx = num(s.x, 0); ST.wy = num(s.y, 405); ST.wseen = performance.now(); }
  };
  /** The lane the anchor closes: a deep furrow with torn edges behind the stone, and the red edge that hurts as long as the rope is tight. */
  X.LOOK.anchor_rope = (ctx, x, y, s, p, sd) => {
    const st = num(s.stage, 0), w = num(s.w, 300), h = num(s.h, 66), x0 = x - w / 2, x1 = x + w / 2; if (st < 1 || w < 20) return; X.warpOn(s); const run = num(s.len, 0), now = num(s.now, 0), out = st < 9 ? clamp((st - 1) / 0.18, 0, 1) : 1, off = st >= 9 ? clamp(num(s.left, 0) / 0.4, 0, 1) : 1, F = X.FLAT > 0, u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), ga = ctx.globalAlpha, sx = performance.now() - num(ST.wseen, -9e9) < 300 ? clamp(num(ST.wx, 0) - num(s.wx, 0), x0 + 10, x1) : lerp(x0, x1, 0.4), hot = st < 9 ? 1 : 0; ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const gap = 15, a0 = Math.ceil(run / gap), wx = (i) => x0 + i * gap - run, strip = (from, to, half, seed, tooth, dy) => { dy = dy || 0; const L = [], i0 = Math.max(a0, Math.ceil((from - x0 + run) / gap)), i1 = Math.floor((to - x0 + run) / gap); if (i1 - i0 < 1) return false; for (let i = i0; i <= i1; i++) L.push(wx(i), y + dy - half * (1 - tooth + tooth * 2 * hash(i * 1.7 + seed))); for (let i = i1; i >= i0; i--) L.push(wx(i), y + dy + half * (1 - tooth + tooth * 2 * hash(i * 2.3 + seed + 5))); ctx.beginPath(); for (let i = 0; i < L.length; i += 2) { const q = X.onRoad(L[i], L[i + 1]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); return true; };
    if (strip(lerp(x1, x0, out), x1, h / 2 * 0.92, 3, 0.1)) { ctx.globalAlpha = ga * off * 0.34; ctx.fillStyle = '#7A3A3A'; ctx.fill(); if (hot) { ctx.globalAlpha = ga * (0.72 + 0.28 * sin(now * 11)); ctx.strokeStyle = X.MAG; ctx.lineWidth = 3.6 * u1; ctx.stroke(); } }
    ctx.globalAlpha = ga * off; const dy = num(ST.wy, 0) && s.ry0 != null ? clamp(ST.wy - (300 - s.ry0), -34, 34) : 0; if (strip(x0, sx, h * 0.27, 9, 0.28, dy)) { ctx.strokeStyle = TINK; ctx.lineWidth = 6 * u1; ctx.stroke(); ctx.fillStyle = SAND; ctx.fill(); } if (strip(x0, sx, h * 0.15, 21, 0.3, dy)) { ctx.fillStyle = '#7A5230'; ctx.fill(); }
    ctx.beginPath(); for (let i = Math.max(a0, 0); wx(i) < sx; i++) { if (hash(i * 3.3) < 0.35) continue; for (const q of [-1, 1]) { const P = X.onRoad(wx(i) + 5 * q, y + q * h * (0.3 + 0.07 * hash(i * 4.1 + q))), r = (2.4 + 2.6 * hash(i * 7.7 + q)) * P[2]; ctx.moveTo(P[0] + r * (F ? 1 / Math.max(0.3, X.FLAT) : 1), P[1]); ctx.ellipse(P[0], P[1], r * (F ? 1 / Math.max(0.3, X.FLAT) : 1), r, 0, 0, TAU); } } inked(ctx, SAND_D, 2.6 * u1); ctx.restore(); void sd; void p;
  };

  /* the clashing rocks */
  const CLIFF = [[-33, 3], [-37, -24], [-31, -46], [-36, -72], [-29, -98], [-31, -120], [-14, -146], [6, -153], [27, -146], [40, -128], [35, -112], [39, -92], [31, -72], [35, -50], [31, -28], [35, 3]];
  FT_PIECE.ja_cliff = [{ x0: -44, y0: -160, w: 92, h: 170 }, (c) => {
    const shape = (cc) => polyg(cc, CLIFF); toon(c, shape, ROCK, { sh: 0, lw: 3.2 });
    clipTo(c, shape, () => {
      c.fillStyle = K.tc(ROCK_L); c.beginPath(); polyg(c, [[-40, 6], [-40, -160], [-6, -158], [-12, -128], [-20, -104], [-13, -78], [-23, -48], [-15, -22], [-20, 6]]); c.fill();
      c.fillStyle = K.tc(ROCK_D); c.beginPath(); polyg(c, [[44, 6], [44, -160], [22, -150], [27, -124], [17, -108], [24, -84], [13, -62], [20, -40], [14, -16], [19, 6]]); c.fill();
      c.fillStyle = K.tc('#3F5A5E'); c.beginPath(); c.moveTo(-44, 8); c.lineTo(-44, -15); for (let i = 0; i <= 11; i++) c.lineTo(-40 + i * 8, -15 - (i % 2 ? 7 : 0) - 4 * hash(i)); c.lineTo(46, 8); c.closePath(); c.fill();   // wet to the line of the water, green with weed
      tLine(c, (cc) => { for (const x of [-30, -17, -3, 9, 25]) { cc.moveTo(x, -15); cc.quadraticCurveTo(x + 3, -9, x - 1, -2); } }, '#6FA86A', 2.6);
      tLine(c, (cc) => { cc.moveTo(-33, -46); cc.lineTo(-13, -51); cc.lineTo(4, -44); cc.lineTo(24, -52); cc.moveTo(-36, -98); cc.lineTo(-18, -102); cc.lineTo(-1, -94); cc.lineTo(20, -101); cc.lineTo(38, -95); cc.moveTo(-6, -148); cc.lineTo(-2, -130); cc.lineTo(-10, -118); cc.moveTo(4, -44); cc.lineTo(8, -28); cc.lineTo(2, -18); cc.moveTo(-1, -94); cc.lineTo(5, -78); }, TINK, 1.9);
      tLine(c, (cc) => { cc.moveTo(-27, -60); cc.lineTo(-25, -84); cc.moveTo(-22, -112); cc.lineTo(-18, -132); }, '#E2E9F0', 2);
      toon(c, (cc) => { for (const q of [[-24, -21, 3], [-16.6, -25, 2.4], [6, -23, 3], [13.6, -20, 2.2], [27, -24, 2.6]]) circ(cc, q[0], q[1], q[2]); }, '#F4EFE2', { sh: 0, lw: 1.3 });
    });
    c.beginPath(); polyg(c, CLIFF); line(c, TINK, 3.2);
  }];
  FT_PIECE.ja_rubble = [{ x0: -52, y0: -24, w: 104, h: 36 }, (c) => { for (const [x, y, r, col] of [[-36, -4, 10, ROCK], [31, -5, 11, ROCK], [-18, 0, 12, ROCK_L], [9, 0, 13, ROCK], [-3, 4, 8, ROCK_L], [24, 4, 8, ROCK_L], [-43, 5, 6, ROCK_L], [44, 5, 6.4, ROCK]]) toon(c, (cc) => { for (let j = 0; j < 7; j++) { const a = j * TAU / 7 + x, q = r * (0.86 + 0.26 * hash(x + j)); if (j) cc.lineTo(x + cos(a) * q, y + sin(a) * q * 0.72); else cc.moveTo(x + cos(a) * q, y + sin(a) * q * 0.72); } cc.closePath(); }, col, { sh: r * 0.24, lw: 1.9 }); }];
  Object.assign(X.RIB, { anchor_stone: 0, clash_rock: 0, white_dove: 0 });
  const RK = { wave: -1, t: 0, l: 0 };
  /** One of the two rocks: draws back during the warning, then leaps in; over one lane they lean on each other, over a free middle lane their heads meet high above it. */
  X.PJ.clash_rock = (ctx, x, y, ang, s) => {
    const N = pen(ctx, 1), sd = num(s.side, 1) < 0 ? -1 : 1, come = num(s.come, 0), hit = num(s.hit, 0), back = clamp(num(s.back, 0), 0, 1), rise = clamp(num(s.rise, 1), 0, 1), T = num(s.t, 0), left = num(s.left, 0), off = num(s.gone, 0), gy = y + 22, calm = !!s.reduced, wave = num(s.wave, 1), now = num(s.now, 0); if (RK.wave !== wave || Math.abs(now - RK.t) > 1.2) { RK.wave = wave; RK.l = 0; } RK.t = now; RK.l |= 1 << num(s.lane, 1);
    const arch = RK.l === 5, lean = arch ? 0.27 : 0.085, wind = hit > 0 || off > 0 ? 0 : clamp((1 - left) / 0.7, 0, 1) * (1 - come), shut = hit > 0 ? 1 - ease(back) : come, jar = hit > 0 ? Math.exp(-hit * 11) : 0, shake = calm ? 0 : (wind * 1.1 + (hit > 0 && back < 1 ? 1.5 * sin(back * PI) : 0) + jar * 3) * sin(T * 61 + sd);
    const sink = num(s.up, 0) && hit > 0 ? ease(clamp((hit - 0.2) / 0.36, 0, 1)) : 0, a = -sd * (lean * shut - 0.11 * wind + 0.05 * jar * cos(hit * 40)), dx = sd * 9 * wind + shake, k = 0.93, kx = -sd * k * (1 - 0.05 * jar) * (hit > 0 && back > 0 && back < 1 ? 0.94 + 0.06 * cos(back * 9) : 1), sy = 1 + 0.05 * jar, high = 153 * k; ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(30,24,40,0.34)'; ctx.beginPath(); ell(ctx, x + dx - sd * 6, gy + 2, 46 * (0.4 + 0.6 * rise), 9, 0); ctx.fill();
    ctx.save(); if (rise < 1 || sink > 0) { ctx.beginPath(); ctx.rect(x - 120, gy - 400, 240, 404); ctx.clip(); } ctx.translate(x + dx + (sink > 0 && sink < 1 && !calm ? 2.4 * sin(T * 70) : 0), gy + 3 + (1 - ease(rise) + sink) * high * 1.02); ctx.rotate(a); ctx.scale(1, sy); if (sink < 1) ftPut(ctx, N, 'ja_cliff', 0, 0, 0, k, kx / k); ctx.restore();
    const move = hit > 0 ? (back > 0 && back < 1 ? 1 : jar) : come > 0 ? 1 : wind * 0.35 + (rise < 1 ? 1 : 0); ftPut(ctx, N, 'ja_rubble', x + dx, gy + 2 + (calm ? 0 : 1.2 * move * sin(T * 47)), 0, 0.92 + 0.12 * move, sd);
    if (!calm) { if (come > 0.02 && hit <= 0) mtDust(ctx, x + sd * 34, gy + 4, 40, come, 4, 3 + sd); if (hit > 0 && back > 0 && back < 1) mtDust(ctx, x - sd * 30, gy + 4, 40, back, 4, 8 + sd); if (rise < 1) clods(ctx, x, gy, 60, 70, rise, 9, 4 + wave, 5.4, SAND_D); if (sink > 0 && sink < 1) { mtDust(ctx, x, gy + 5, 62, sink, 6, 5 + wave); clods(ctx, x, gy, 56, 46, sink, 8, 14 + wave, 6.4, ROCK_L); }
      if (hit > 0 && hit < 0.75 && sd > 0) { if (!s._c && ctx.getTransform) s._c = onCanvas(ctx, x - (arch ? 72 : 33), gy - (arch ? 118 : 96) * k); const c0 = s._c ? unmap(ctx, s._c[0], s._c[1]) : [x - 33, gy - 90], X0 = c0[0], Y0 = c0[1], u = hit / 0.75, L = [[-1, 90, 9], [0.9, 120, 8], [-0.4, 160, 6.5], [0.5, 60, 7.5], [1.5, 150, 5.4], [-1.6, 130, 5.4]]; ctx.beginPath(); L.forEach((q, i) => { const PX = X0 + q[0] * 62 * u, PY = Math.min(gy + 6, Y0 - q[1] * u + 330 * u * u), r = q[2] * (u > 0.85 ? (1 - u) / 0.15 : 1); for (let j = 0; j < 6; j++) { const e = i * 2 + j * TAU / 6 + u * 7 * (i % 2 ? 1 : -1), m = r * (0.8 + 0.4 * hash(i * 6 + j)); if (j) ctx.lineTo(PX + cos(e) * m, PY + sin(e) * m); else ctx.moveTo(PX + cos(e) * m, PY + sin(e) * m); } ctx.closePath(); }); inked(ctx, ROCK_L, 3.2);
        if (hit < 0.16) { const v = hit / 0.16; ctx.save(); ctx.translate(X0, Y0 + 6); ctx.globalAlpha *= 1 - v * v; ctx.beginPath(); K.star(ctx, 0, 0, 40 + 24 * v, 14, 9, 0.2); ctx.closePath(); inked(ctx, '#FFF6C8', 4); ctx.restore(); } } }
    ctx.restore();
  };
  /** All along the lane they have shut: the road cracks from the runner's feet up to him, slabs jump, gravel flies. */
  X.lane('clashing_rocks', (ctx, kind, u, s) => {
    const q = s.q; if (!q) return; const T = num(s.t, u * 0.3), l = num(s.lane, 1), W = Math.abs(q[6] - q[0]) || 60, calm = !!s.reduced, at = (m, v) => [lerp(lerp(q[0], q[6], m), lerp(q[2], q[4], m), v), lerp(lerp(q[1], q[7], m), lerp(q[3], q[5], m), v)], kz = (v) => Math.abs(at(1, v)[0] - at(0, v)[0]) / W, e = ease(clamp(T / 0.07, 0, 1)), fade = 1 - clamp((T - 0.2) / 0.1, 0, 1), n = 12; ctx.globalAlpha *= fade;
    const vv = (i) => Math.pow(i / n, 1.7), J = (i) => 0.5 + (hash(l * 7 + i * 3.1) - 0.5) * 0.36, line0 = (w) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { if (i / n > e) break; const p = at(J(i) - w * (0.5 + hash(i * 2.7 + l)) * (1 - i / n * 0.6), vv(i)); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } for (let i = n; i >= 0; i--) { if (i / n > e) continue; const p = at(J(i) + w * (0.5 + hash(i * 1.9 + l + 4)) * (1 - i / n * 0.6), vv(i)); ctx.lineTo(p[0], p[1]); } ctx.closePath(); };
    line0(0.085); inked(ctx, '#3A2A2A', 3); ctx.beginPath(); for (let i = 1; i < n - 1; i++) { if (i / n > e) break; const p = at(J(i), vv(i)), z = kz(vv(i)); for (const sd of [-1, 1]) { ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + sd * (14 + 14 * hash(i + sd)) * z, p[1] + (hash(i * 3 + sd) - 0.6) * 10 * z); } } line(ctx, '#3A2A2A', 2.4);
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const v = vv(i + 0.6), p = at(J(i) + (i % 2 ? 0.24 : -0.24), v), z = kz(v), h = calm ? 6 : 34 * sin(clamp((T - i * 0.008) / 0.27, 0, 1) * PI) * (0.6 + 0.5 * hash(i * 5 + l)), r = (7 + 4 * hash(i * 9)) * z, a = T * 9 * (i % 2 ? 1 : -1) + i; for (let j = 0; j < 5; j++) { const b = a + j * TAU / 5, m = r * (0.75 + 0.4 * hash(i + j * 4)); if (j) ctx.lineTo(p[0] + cos(b) * m, p[1] - h * z + sin(b) * m * 0.8); else ctx.moveTo(p[0] + cos(b) * m, p[1] - h * z + sin(b) * m * 0.8); } ctx.closePath(); } inked(ctx, SAND, 3);
  });

  /* the dove, seen from behind: she always flies ahead of you, down the lane that stays free */
  function doveWings(c, f) {
    const ph = f / 8 * TAU, up = cos(ph), fold = 0.80 + 0.20 * (sin(ph) > 0 ? 1 : cos(ph * 2) * 0.5 + 0.5), W0 = '#FFFFFF', el = (sd) => [sd * 13 * fold, -3 - 11 * up], tip = (sd) => [sd * (33 * fold - 5 * Math.abs(up)), -2 - 25 * (up * 0.8 + 0.42 * sin(ph))];
    for (const sd of [-1, 1]) { const E = el(sd), P = tip(sd), n = 5, w = (cc) => { cc.moveTo(sd * 2, -7); cc.quadraticCurveTo(E[0] * 0.6, E[1] - 5, E[0], E[1] - 4); cc.quadraticCurveTo((E[0] + P[0]) / 2, (E[1] + P[1]) / 2 - 4, P[0], P[1]); for (let i = 1; i <= n; i++) { const u = i / n, bx = lerp(P[0], sd * 3, u), by = lerp(P[1], 4, u) + sin(u * PI) * (6 + 3 * up), v = u - 0.5 / n, mx = lerp(P[0], sd * 3, v), my = lerp(P[1], 4, v) + sin(v * PI) * (6 + 3 * up); cc.quadraticCurveTo(mx + sd * 1.4, my + 6.4, bx, by); } cc.closePath(); }; toon(c, w, W0, { sh: 2, lw: 2.2 }); if (!K.TV.far) clipTo(c, w, () => tLine(c, (cc) => { for (let i = 1; i < 5; i++) { const u = i / 5; cc.moveTo(lerp(P[0], sd * 5, u), lerp(P[1], 3, u) + 4 + sin(u * PI) * 7); cc.lineTo(lerp(P[0], E[0], u * 0.9), lerp(P[1], E[1], u * 0.9) + 1); } }, '#B9C6DC', 1.2)); }
  }
  function doveBody(c, lost) {
    const T = [-0.56, -0.28, 0, 0.28, 0.56]; T.forEach((a, i) => { if (lost && i === 3) return; toon(c, (cc) => { cc.save(); cc.translate(0, 3); cc.rotate(-a); cc.moveTo(-2, 0); cc.quadraticCurveTo(-4.4, 12, 0, 17); cc.quadraticCurveTo(4.4, 12, 2, 0); cc.closePath(); cc.restore(); }, '#EDF2FA', { sh: 1, lw: 1.7 }); });
    toon(c, (cc) => { circ(cc, 0.8, -13.4, 5); }, '#FFFFFF', { sh: 1.4, lw: 2 }); toon(c, (cc) => { cc.moveTo(5, -14.6); cc.lineTo(10.6, -12.8); cc.lineTo(5, -11.2); cc.closePath(); }, '#F2953C', { sh: 0, lw: 1.4 }); toon(c, (cc) => { cc.moveTo(-5.4, -8); cc.quadraticCurveTo(0, -15, 5.4, -8); cc.quadraticCurveTo(8, 0, 0, 8.4); cc.quadraticCurveTo(-8, 0, -5.4, -8); cc.closePath(); }, '#FFFFFF', { sh: 2, lw: 2.1 }); c.fillStyle = TINK; c.beginPath(); circ(c, 3.4, -14.4, 1.1); c.fill();
  }
  for (let f = 0; f < 8; f++) FT_PIECE['ja_wing' + f] = [{ x0: -38, y0: -38, w: 76, h: 70 }, (c) => doveWings(c, f)];
  FT_PIECE.ja_dove0 = [{ x0: -14, y0: -22, w: 28, h: 46 }, (c) => doveBody(c, false)]; FT_PIECE.ja_dove1 = [{ x0: -14, y0: -22, w: 28, h: 46 }, (c) => doveBody(c, true)];
  FT_PIECE.ja_feather = [{ x0: -5, y0: -3, w: 10, h: 24 }, (c) => { toon(c, (cc) => { cc.moveTo(0, -1); cc.quadraticCurveTo(-4.6, 9, 0, 17); cc.quadraticCurveTo(4.6, 9, 0, -1); cc.closePath(); }, '#FFFFFF', { sh: 1, lw: 1.6 }); tLine(c, (cc) => { cc.moveTo(0, 1); cc.lineTo(0, 19.6); }, '#9AA6BC', 1.2); }];
  /** The dove at (x, y): t her clock, beat how fast she beats her wings (0 = she glides), lost = she has lost a feather. */
  function dove(ctx, N, x, y, t, rot, k, beat, lost) { const f = beat > 0 ? ((Math.floor(t * beat * 8) % 8) + 8) % 8 : 1, lift = beat > 0 ? 2.4 * cos((f - 1) / 8 * TAU) : 0; ftPut(ctx, N, 'ja_dove' + (lost ? 1 : 0), x, y + lift, rot, k); ftPut(ctx, N, 'ja_wing' + f, x, y + lift, rot, k); }
  X.PJ.white_dove = (ctx, x, y, ang, s) => {
    const N = pen(ctx, 1), T = num(s.t, 0), off = num(s.off, 0), dart = num(s.dart, 0), lost = num(s.feather, 0) > 0, u = clamp(num(s.u, 1), 0, 1), k = 1.18 * (0.45 + 0.55 * u), rot = 0.5 * num(s.bank, 0), beat = off > 0 ? 7 : dart > 0.4 ? 8.5 : u < 1 ? 7 : T % 1.7 < 1.15 ? 5.2 : 0; ctx.save(); if (off > 0.9) ctx.globalAlpha *= clamp((1.3 - off) / 0.4, 0, 1);
    K.haze(ctx, x, y - 2, 46 * k, '#FFFFFF', 0.55); if (dart > 0.05 && !s.reduced) { ctx.save(); ctx.globalAlpha *= dart; ctx.beginPath(); for (const q of [-1, 0, 1]) { ctx.moveTo(x + q * 13, y + 12); ctx.lineTo(x + q * 17, y + 30 + 22 * dart); } line(ctx, '#FFFFFF', 3); ctx.restore(); }
    dove(ctx, N, x, y, T, rot, k, s.reduced ? 0 : beat, lost);
    if (lost && ctx.getTransform) { if (!s._ff) s._ff = { t: T, p: onCanvas(ctx, x, y + 16), k: N.ps }; const v = clamp((T - s._ff.t) / 1.5, 0, 1); if (v < 1) { const q = unmap(ctx, s._ff.p[0], s._ff.p[1]); ftPut(ctx, N, 'ja_feather', q[0] + 20 * sin(v * 9) * (0.4 + v), q[1] + 62 * v, 1.2 * cos(v * 9), 1.25 * (v > 0.9 ? (1 - v) / 0.1 : 1)); } } ctx.restore();
  };

  /* ============================================================ the Argo: black hull with a painted eye, bronze ram, oars, sail; eight men carry her, sixteen bare legs run in a wave from bow to stern
   * Her own space: x to the bow, y to our side, z up, feet on z = 3; Q3 puts a point on the picture. Only the ground lies still: hull, crew and Jason ride on the men's shoulders. */
  const HULL = '#3D3746', WOOD = '#A9713A', RIM = '#D59E52', BR = '#D89A38', SAIL = '#F6EBD0', AN = 0.84, HL = 116, BW = 47, FK = 0.6, RS = 1.66, LEGC = '#CF9263', LEGL = 27.5;
  const proj = (an) => { const ca = cos(an), sa = sin(an), cp = cos(0.2), sp = sin(0.2); return (x, y, z, o) => { const X0 = -x * sa + y * ca, D = x * ca + y * sa, k = 640 / (640 - D * cp - z * sp); o = o || [0, 0, 1]; o[0] = X0 * k; o[1] = (D * sp - z * cp) * k; o[2] = k; return o; }; };
  let Q3 = proj(AN);                                                       // turned to another angle only while she turns round (argoTurn)
  const plan = (u, k, sd) => { const v = u < 1 ? [HL * (1 - u), BW * (1 - Math.pow(1 - u, 2.1))] : [-HL * sin((u - 1) * PI / 2), BW * Math.pow(Math.max(0, cos((u - 1) * PI / 2)), 0.75)]; return [v[0], v[1] * (k == null ? 1 : k) * (sd || 1)]; };   // u 0 = bow, 1 = midships, 2 = stern
  const railZ = (x) => 94 + (x > 0 ? 25 * Math.pow(x / HL, 2.2) : 30 * Math.pow(-x / HL, 2.4)), keelZ = (x) => 53 + (x > 0 ? 10 : 26) * Math.pow(Math.abs(x) / HL, 2.6);
  const hullAt = (u, w, sd, out) => { const P = plan(u, lerp(0.6, 1, Math.pow(w, 0.6)) + (out || 0), sd), x = P[0] * lerp(0.95, 1, w); return Q3(x, P[1], lerp(keelZ(P[0]), railZ(P[0]), w)); };   // w 0 = keel, 1 = rail
  let U1 = 1.5; for (let u = 1.5, b = -1e9; u <= 2; u += 0.02) { const X0 = hullAt(u, 1, 1)[0]; if (X0 > b) { b = X0; U1 = u; } }
  /** Where the near rail runs: its height on the picture at x. */
  const RAIL = []; for (let i = 0; i <= 60; i++) { const p = hullAt(U1 * i / 60, 1, 1); RAIL.push([p[0], p[1]]); }
  const railY = (x) => { for (let i = 1; i < RAIL.length; i++) if (x <= RAIL[i][0]) { const a = RAIL[i - 1], b = RAIL[i]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0] || 1), 0, 1)); } return RAIL[60][1]; };
  const FOOTX = -8, FEET = [FOOTX - 15.6 * RS, railY(FOOTX) + 1.4 + 3.4 * RS];       // his bare foot on the rail, his other one on the deck behind it
  const HX = [[1.5, 0], [1.2, 1]], SKINS = ['#A86C44', '#D9A070', '#7A4A2E', '#C08058'];
  const OARS = [0, 1, 2, 3, 4].map((i) => { const P = plan(0.72 + i * 0.19, 0.94), z = lerp(keelZ(P[0]), railZ(P[0]), 0.5), a = Q3(P[0], P[1], z); return [a[0], a[1]]; });
  function crewHead(c, k) {
    const skin = SKINS[k], hair = ['#2A1E1A', '#B5672E'][k], o = { sh: 0.8, lw: 1.8 }; toon(c, (cc) => { circ(cc, -9.6, 1, 2.4); circ(cc, 9.6, 1, 2.4); }, skin, o); toon(c, (cc) => circ(cc, 0, 0, 10), skin, { sh: 2.2, lw: 2.4 });
    for (const sd of [-1, 1]) { toon(c, (cc) => ell(cc, sd * 4, -0.6, 2.9, k === 1 ? 3.7 : 3.1, 0), '#FFFFFF', { sh: 0, lw: 1.3 }); c.fillStyle = TINK; c.beginPath(); circ(c, sd * 4 - 1.1, k === 1 ? 0.9 : 0.1, 1.4); c.fill(); }
    tLine(c, (cc) => { const b = [1.4, -1.2][k]; cc.moveTo(-7, -5 - b * 0.6); cc.lineTo(-2, -5 + b); cc.moveTo(2, -5 + b); cc.lineTo(7, -5 - b * 0.6); }, TINK, 1.7);
    if (k === 0) { toon(c, (cc) => { cc.moveTo(-10, -3); cc.quadraticCurveTo(-13, -14, 0, -14); cc.quadraticCurveTo(13, -14, 10, -3); cc.quadraticCurveTo(0, -9, -10, -3); cc.closePath(); }, '#C9A24A', { sh: 1.6, lw: 2, hl: [-4, -11, 2.6, 1.1, -0.3] }); toon(c, (cc) => { cc.moveTo(-2, -12.6); cc.quadraticCurveTo(2, -23, 14, -19); cc.quadraticCurveTo(9, -16, 7, -11.6); cc.closePath(); }, '#7C6A9A', { sh: 1, lw: 1.8 }); }
    else { toon(c, (cc) => { for (let i = 0; i < 7; i++) { const a = PI + 0.1 + i / 6 * (PI - 0.2); circ(cc, cos(a) * 9.6, sin(a) * 9 - 1.4, 3.5); } }, hair, { sh: 0.8, lw: 1.7 }); toon(c, (cc) => { cc.moveTo(-10.4, -5.4); cc.quadraticCurveTo(0, -11.4, 10.4, -5.4); cc.lineTo(10.6, -8.4); cc.quadraticCurveTo(0, -14.6, -10.6, -8.4); cc.closePath(); }, '#F3E7CC', { sh: 0, lw: 1.3 }); }
    toon(c, (cc) => ell(cc, 0, 5.4, k === 1 ? 2 : 3, k === 1 ? 2.4 : 1.7, 0), '#7A1E2A', { sh: 0, lw: 1.2 });
  }
  /** The stern that curls over her like a fan of feathers. The deck with the rail of the far side is one plain shape, drawn live (deckPart). */
  function farPart(c) {
    const SX = -HL * 0.97, sz = railZ(-HL); for (const [dx, l, w, col] of [[-8, 0.8, 4.6, dk(BR, 0.24)], [0, 1.12, 5.6, BR], [8, 0.92, 4.8, RIM]]) { const P = [[SX + 8, sz - 24], [SX - 8 + dx, sz + 4], [SX - 12 + dx, sz + 26 * l], [SX + 4 + dx * 1.4, sz + 48 * l], [SX + 24 + dx * 1.6, sz + 50 * l], [SX + 32 + dx * 1.4, sz + 36 * l]].map((v) => Q3(v[0], 0, v[1]).slice(0, 2)), L = K.along(P, 14); K.band(c, L.map((v, i) => [v[0], v[1], w * (1 - 0.62 * i / 14)]), col, { lw: 2.6 }); }
  }
  const DECK = []; for (let i = 0; i < 30; i++) { const u = i / 30 * 4, p = u <= 2 ? hullAt(u, 1, 1) : hullAt(4 - u, 1, -1); DECK.push([p[0], p[1]]); }
  const DECK2 = (() => { let X = 0, Y = 0; for (const p of DECK) { X += p[0] / DECK.length; Y += p[1] / DECK.length; } return DECK.map((p) => { const dx = p[0] - X, dy = p[1] - Y; return [p[0] + 3 * Math.sign(dx) * Math.min(1, Math.abs(dx) / 20), p[1] + 3 * Math.sign(dy) * Math.min(1, Math.abs(dy) / 6)]; }); })(), deckPart = (c, col) => { for (const [P, h] of [[DECK2, TINK], [DECK, col]]) { c.beginPath(); polyg(c, P); c.fillStyle = h; c.fill(); } };
  const MX = -26, E0 = [-0.5, 0.87], yard = (v, z, f) => Q3(MX + E0[0] * v + (f || 0), E0[1] * v, z), MAST = Q3(MX, 0, 70);
  /** Mast, yard and a plain sail with two green stripes: a calm ground for the man before it. (0, 0) = the foot of the mast. */
  function sailPart(c) {
    c.save(); c.translate(-MAST[0], -MAST[1]); const m1 = yard(0, 188); tInkLine(c, (cc) => { cc.moveTo(MAST[0], MAST[1]); cc.lineTo(m1[0], m1[1]); }, WOOD, 6);
    const TL = yard(-50, 180), TR = yard(50, 176), B1 = yard(45, 122, 14), B0 = yard(-45, 124, 14), sail = (cc) => { cc.moveTo(TL[0], TL[1]); cc.quadraticCurveTo((TL[0] + TR[0]) / 2, (TL[1] + TR[1]) / 2 + 5, TR[0], TR[1]); cc.quadraticCurveTo(TR[0] + 15, (TR[1] + B1[1]) / 2, B1[0], B1[1]); cc.quadraticCurveTo((B0[0] + B1[0]) / 2, (B0[1] + B1[1]) / 2 - 17, B0[0], B0[1]); cc.quadraticCurveTo(TL[0] - 13, (TL[1] + B0[1]) / 2, TL[0], TL[1]); cc.closePath(); };
    toon(c, sail, SAIL, { sh: 6 }); clipTo(c, sail, () => { for (const u of [0.14, 0.86]) { const xt = lerp(TL[0], TR[0], u), xb = lerp(B0[0], B1[0], u), xm = (xt + xb) / 2 + (u - 0.5) * 34; tLine(c, (cc) => { cc.moveTo(xt, TL[1] - 6); cc.quadraticCurveTo(xm, (TL[1] + B0[1]) / 2, xb, B0[1] + 8); }, '#7FB186', 12); } }); c.beginPath(); sail(c); line(c, TINK, 3);
    { const a = yard(-57, 181), b = yard(57, 177); tInkLine(c, (cc) => { cc.moveTo(a[0], a[1]); cc.lineTo(b[0], b[1]); }, WOOD, 5); } c.restore();
  }
  /** Her side towards us, with the painted eye, the rail with the hands of the crew, the stem and the bronze ram. */
  function nearPart(c) {
    const n = 44, ln = (cc, w, u0, u1, out) => { for (let i = 0; i <= 26; i++) { const p = hullAt(lerp(u0, u1, i / 26), w, 1, out); if (i) cc.lineTo(p[0], p[1]); else cc.moveTo(p[0], p[1]); } }, hull = (cc) => { for (let i = 0; i <= n; i++) { const p = hullAt(U1 * i / n, 1, 1); if (i) cc.lineTo(p[0], p[1]); else cc.moveTo(p[0], p[1]); } for (let i = n; i >= 0; i--) { const p = hullAt(U1 * i / n, 0, 1); cc.lineTo(p[0], p[1]); } cc.closePath(); };
    toon(c, hull, HULL, { sh: 8 }); clipTo(c, hull, () => { tLine(c, (cc) => { for (const w of [0.27, 0.5]) ln(cc, w, 0, U1); }, dk(HULL, 0.42), 2.2); tLine(c, (cc) => ln(cc, 0.77, 0, U1), '#C9553F', 7); tLine(c, (cc) => { for (const w of [0.71, 0.83]) ln(cc, w, 0, U1); }, SAIL, 1.7); });
    const e = hullAt(0.3, 0.46, 1); c.save(); c.translate(e[0] + 3, e[1] - 1); c.rotate(0.16); c.scale(1.12, 1.12); toon(c, (cc) => ell(cc, 6, 15, 7.6, 4.6, 0.1), '#D0604A', { sh: 0, lw: 1.8 });
    toon(c, (cc) => { cc.moveTo(-15, 3); cc.quadraticCurveTo(-6, -13, 8, -9.6); cc.quadraticCurveTo(18, -6.4, 23, -3); cc.quadraticCurveTo(14, 11.6, 0, 11); cc.quadraticCurveTo(-9, 10, -15, 3); cc.closePath(); }, '#FFF6E0', { sh: 1.6, lw: 2.6 }); toon(c, (cc) => circ(cc, 1, 1, 7), '#4FA59A', { sh: 0, lw: 2.2 }); c.fillStyle = TINK; c.beginPath(); circ(c, 0, 1.6, 3.7); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, -2, -1.4, 1.9); c.fill();
    toon(c, (cc) => { cc.moveTo(-19, 4.4); cc.quadraticCurveTo(-13, -8.6, 2, -12.4); cc.quadraticCurveTo(15, -16.6, 29, -15); cc.quadraticCurveTo(17, -9.6, 7, -5.4); cc.quadraticCurveTo(-5, -1.4, -19, 4.4); cc.closePath(); }, RIM, { sh: 0, lw: 2.3 }); c.restore();
    tInkLine(c, (cc) => ln(cc, 1, 0, U1), RIM, 6.4); tLine(c, (cc) => ln(cc, 1.03, 0, U1 * 0.98), '#F2C88A', 1.6); for (const [u, k] of HX) for (const d of [-0.075, 0.075]) { const p = hullAt(u + d, 1, 1); toon(c, (cc) => ell(cc, p[0], p[1] - 0.6, 3.9, 4.4, 0), SKINS[k], { sh: 0.8, lw: 2 }); }
    { const S = [[HL * 0.9, keelZ(HL) - 5], [HL * 0.985, 72], [HL * 1.01, 97], [HL * 1.0, 124], [HL * 0.95, 143], [HL * 0.84, 147], [HL * 0.76, 139], [HL * 0.79, 129]].map((v) => Q3(v[0], 0, v[1]).slice(0, 2)), L = K.along(S, 18); K.band(c, L.map((v, i) => [v[0], v[1], i < 9 ? 6.4 : 6.4 * (1 - (i - 9) * 0.088)]), RIM, { lw: 2.8 }); toon(c, (cc) => circ(cc, L[18][0], L[18][1], 4.6), '#F0BC5A', { sh: 1.2, lw: 2.4 }); }
    { const a = Q3(HL * 0.93, 0, 74), b = Q3(HL * 0.86, 4, 50), g = Q3(HL + 24, 0, 58), r = Q3(HL * 0.72, 22, 66), ram = (cc) => { cc.moveTo(r[0], r[1] - 5); cc.quadraticCurveTo(a[0] + 6, a[1] - 3, a[0] - 8, a[1] - 3); cc.lineTo(g[0] + 4, g[1] - 8); cc.lineTo(g[0] - 3, g[1] - 11); cc.lineTo(g[0] - 7, g[1] + 9); cc.lineTo(g[0] + 2, g[1] + 9); cc.quadraticCurveTo(b[0] - 8, b[1] + 6, b[0] + 6, b[1] + 3); cc.quadraticCurveTo(r[0] - 2, r[1] + 11, r[0], r[1] - 5); cc.closePath(); };
      toon(c, ram, BR, { sh: 4.4, hl: [lerp(a[0], g[0], 0.4), lerp(a[1], g[1], 0.4) - 1, 7, 1.8, 0.12] }); clipTo(c, ram, () => tLine(c, (cc) => { cc.moveTo(g[0] - 6, g[1] - 1); cc.quadraticCurveTo(a[0], a[1] + 12, r[0] + 2, r[1] + 3); }, dk(BR, 0.4), 2.4));
      const T = Q3(HL + 41, 0, 56); for (const v of [-10, 10, 0]) toon(c, (cc) => { const x0 = lerp(g[0], a[0], 0.62), y0 = lerp(g[1], (a[1] + b[1]) / 2, 0.62) + v * 1.02; cc.moveTo(x0, y0 - 1.4); cc.quadraticCurveTo(g[0] + 4, g[1] - 4.4 + v, T[0] + (v ? 5 : 0), T[1] + v * 1.16); cc.quadraticCurveTo(g[0] + 4, g[1] + 4.4 + v, x0, y0 + 1.6); cc.closePath(); }, '#F0BC5A', { sh: 1.4, lw: 2 }); }
    return { eyes: [e[0] + 4, e[1] + 1, e[0] + 4, e[1] + 1] };
  }
  /** One oar out of its port: (0, 0) = the port, along +x. */
  function oarPart(c) {
    toon(c, (cc) => ell(cc, 0, 0, 5, 5.4, 0), RIM, { sh: 0, lw: 2 }); c.fillStyle = TINK; c.beginPath(); circ(c, 0, 0, 2.8); c.fill(); tInkLine(c, (cc) => { cc.moveTo(0, 0); cc.lineTo(36, 0); }, '#C98F4E', 3.6);
    c.save(); c.translate(36, 0); toon(c, (cc) => { cc.moveTo(-3, -2.4); cc.quadraticCurveTo(17, -6.4, 38, -6); cc.quadraticCurveTo(45, 0, 38, 6); cc.quadraticCurveTo(17, 6.4, -3, 2.4); cc.closePath(); }, '#E9C88E', { sh: 1.8, lw: 2.4 }); tLine(c, (cc) => { cc.moveTo(2, 0); cc.lineTo(30, 0); }, '#B98848', 1.4); c.restore();
  }

  /** Eight men in two rows; each pair of legs is an eighth of a stride behind the one before it, so the step runs along her like a wave. One of them trips on every fourth stride.
   *  S: {t strides, dz(x) how much lower the hull is at x, amp 0..1 how wide the steps are, wide how far the feet are apart}. Draws four groups that never touch: far row, near row, each man's inner and outer leg. */
  const MEN = []; for (let i = 0; i < 4; i++) for (const row of [-1, 1]) MEN.push([-70 + i * 45 + (row < 0 ? 16 : 0), row * 22, i * 2 + (row > 0 ? 1 : 0), row]);
  const KN = [0, 0, 0, 0, 0, 0], H3 = [0, 0, 1], N3 = [0, 0, 1], F3 = [0, 0, 1], T3 = [0, 0, 1];
  function crewLegs(ctx, R, S) {
    const st = Math.floor(S.t), kiltP = [[], []];
    for (const row of [-1, 1]) for (const L of [-1, 1]) {
      const chains = []; for (const m of MEN) if (m[3] === row) {
        const trip = m[2] === 5 && ((st % 4) + 4) % 4 === 3 ? sin(clamp(S.t - st, 0, 1) * PI) : 0, ph = S.t + m[2] / 8 + (L > 0 ? 0.5 : 0) - 0.22 * trip, a = ph * TAU, s = sin(a), k = cos(a), amp = S.amp, hx = m[0] + 1, hy = m[1] + L * (5.6 + S.wide), hz = 57 - S.dz(m[0]) - 5 * trip, reach = LEGL * 1.02 * amp, lift = (Math.max(0, k) * LEGL * 0.85 + Math.max(0, -s) * LEGL * 0.35) * amp, fx = hx + s * reach + S.wide * L * 0.7;
        const r = K.rigKnee(hx, -hz, fx, -(3 + lift), LEGL, LEGL, -1, KN), H = Q3(hx, hy, hz, H3), Nn = Q3(r[0], hy + S.wide * L, -r[1], N3), F = Q3(r[4], hy + S.wide * L * 1.4, -r[5], F3), T = Q3(r[4] + 9.5, hy + S.wide * L * 1.4, -r[5] - (lift > 4 ? 3.8 : 0.4), T3), z = (H[2] + F[2]) / 2;
        chains.push([[H[0], H[1], 5 * z], [Nn[0], Nn[1], 4.6 * z], [F[0], F[1], 3.7 * z], [T[0], T[1], 3 * z]]); if (L > 0) { const q = Q3(m[0], m[1], 62 - S.dz(m[0]) - 5 * trip); kiltP[row > 0 ? 1 : 0].push([q[0], q[1], q[2], s * amp]); }
      }
      K.mtLimb(ctx, R, chains[0], row < 0 ? dk(LEGC, 0.42) : L < 0 ? dk(LEGC, 0.12) : LEGC, row < 0 || L < 0, chains.slice(1));
      if (L > 0) for (const g of [2.5, 0]) { ctx.beginPath(); for (const [x, y, z, s] of kiltP[row > 0 ? 1 : 0]) { ctx.moveTo(x - 11 * z - g, y - 9 - g); ctx.lineTo(x + 11 * z + g, y - 9 - g); ctx.quadraticCurveTo(x + (14 - 2 * s) * z + g, y + 5, x + (14.6 - 3 * s) * z + g, y + 12 * z + g); ctx.quadraticCurveTo(x + 7, y + 16.4 * z + g, x, y + 13 * z + g); ctx.quadraticCurveTo(x - 8, y + 16.4 * z + g, x - (14.6 + 3 * s) * z - g, y + 12 * z + g); ctx.quadraticCurveTo(x - (14 + 2 * s) * z - g, y + 4, x - 11 * z - g, y - 9 - g); ctx.closePath(); } ctx.fillStyle = g ? TINK : K.rigCol(row < 0 ? '#8C8474' : '#D8CBB0', R.fl); ctx.fill(); }
    }
  }
  /** The plain run, which is what one sees most, comes from sixteen pictures of a stride; every other step (a wind-up, a turn, the man who trips) is drawn live. */
  const LEG_N = 16, bobAt = (T) => 2.0 * sin(T * TAU * 2);
  const legPart = (i) => (c) => { const T = i / LEG_N, R = { mid: 'the_argo', far: K.TV.far, fl: 0 }, b = bobAt(T); crewLegs(c, R, { t: T, dz: () => b, amp: 1, wide: 0 }); };
  const OAR = { t: -9, n: 0, seen: -9e9 }, SHIP = { seen: -9e9 };
  /** From behind: she runs up the road with him, or away: the round stern under its fan, the sail, oars on both sides, the heels of eight legs, two hands that wave. */
  function rearPart(c) {
    { const m = [0, -196]; tInkLine(c, (cc) => { cc.moveTo(0, -70); cc.lineTo(m[0], m[1]); }, WOOD, 6); const sail = (cc) => { cc.moveTo(-58, -186); cc.quadraticCurveTo(0, -181, 58, -186); cc.quadraticCurveTo(46, -158, 54, -130); cc.quadraticCurveTo(0, -116, -54, -130); cc.quadraticCurveTo(-46, -158, -58, -186); cc.closePath(); }; toon(c, sail, SAIL, { sh: 5 }); clipTo(c, sail, () => tLine(c, (cc) => { for (const x of [-38, 38]) { cc.moveTo(x, -190); cc.quadraticCurveTo(x * 0.86, -158, x, -118); } }, '#7FB186', 12)); c.beginPath(); sail(c); line(c, TINK, 3); tInkLine(c, (cc) => { cc.moveTo(-66, -187); cc.lineTo(66, -187); }, WOOD, 5); }
    toon(c, (cc) => { ell(cc, 0, -99, 50, 10, 0); }, '#6E4726', { sh: 0, lw: 2.6 });
    const hull = (cc) => { cc.moveTo(-51, -102); cc.quadraticCurveTo(-50, -64, -20, -52); cc.quadraticCurveTo(0, -47, 20, -52); cc.quadraticCurveTo(50, -64, 51, -102); cc.quadraticCurveTo(0, -84, -51, -102); cc.closePath(); }; toon(c, hull, HULL, { sh: 6 });
    clipTo(c, hull, () => { tLine(c, (cc) => { for (const y of [0, 14]) { cc.moveTo(-52, -84 + y); cc.quadraticCurveTo(0, -60 + y, 52, -84 + y); } }, dk(HULL, 0.42), 2.2); tLine(c, (cc) => { cc.moveTo(-54, -93); cc.quadraticCurveTo(0, -74, 54, -93); }, '#C9553F', 6.4); }); tInkLine(c, (cc) => { cc.moveTo(-51, -102); cc.quadraticCurveTo(0, -84, 51, -102); }, RIM, 6);
    for (const [dx, l, w, col] of [[-13, 0.8, 5, dk(BR, 0.24)], [13, 0.8, 5, RIM], [0, 1.06, 6.4, BR]]) { const L = K.along([[0, -62], [dx * 0.4, -88], [dx, -112 * (0.9 + 0.1 * l)], [dx * 1.9, -126 - 14 * l]], 12); K.band(c, L.map((v, i) => [v[0], v[1], w * (1 - 0.55 * i / 12)]), col, { lw: 2.6 }); }
  }
  function argoRear(ctx, R, o) {
    const t = o.t, bob = o.bob; ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 0, 0, 62, 13, 0); ctx.fill();
    // heels: two rows, the far one inside; each leg swings back towards us and up
    for (const row of [0, 1]) { const chains = [], kl = []; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * (row ? 23 : 17), ph = (t + i / 8 * (row ? 2 : 2) + (i % 2 ? 0.5 : 0) + (row ? 0.25 : 0)) * TAU, s = sin(ph), up = Math.max(0, cos(ph)), y0 = -56 + bob, gy = row ? 0 : -6, fy = gy - 3 - up * 25, ky = lerp(y0, fy, 0.5) - 3 * up, z = row ? 1 : 0.86; chains.push([[x, y0, 5.4 * z], [x + (x > 0 ? 1.6 : -1.6), ky + 2, 5 * z], [x + s * 1.6, fy - 4, 4 * z], [x + s * 1.6, fy, 4.4 * z]]); kl.push(x, y0, z); } K.mtLimb(ctx, R, chains[0], row ? LEGC : dk(LEGC, 0.42), !row, chains.slice(1)); if (row) discs(ctx, chains.reduce((L, q) => { L.push(q[3][0], q[3][1] + 0.6, 3); return L; }, []), K.rigCol(mix(LEGC, '#FFE3C4', 0.4), R.fl), 0); }
    for (const sd of [-1, 1]) for (let i = 2; i >= 0; i--) { const a = 0.42 - i * 0.36 + 0.13 * sin((t + i * 0.16) * TAU) - num(o.row, 0) * 0.9, k = 0.9 - i * 0.12; ctx.save(); ctx.translate(sd * (46 - i * 3), -82 - i * 7 + bob); ctx.scale(sd, 1); K.rigPut(ctx, R, 'oar', 0, 0, a, k); ctx.restore(); }
    K.rigPut(ctx, R, 'rear', 0, bob, 0.012 * sin(t * TAU), 1);
    if (o.wave) for (const sd of [-1, 1]) { const x = sd * 33, y = -101 + bob, a = -PI / 2 + sd * 0.25 + 0.42 * sin(t * TAU * 1.1 + sd); K.mtLimb(ctx, R, [[x, y, 4.4], [x + cos(a) * 14, y + sin(a) * 14, 4], [x + cos(a + 0.2 * sd) * 26, y + sin(a + 0.2 * sd) * 26, 5]], SKINS[sd > 0 ? 1 : 0], false); }
  }

  /** She turns round on the spot, seen in the round and in plain colours: u 0 = as the pictures show her, 1 = her stern to us. The bow swings away, the sail turns with the mast, the stern with its fan comes to the front. */
  function argoTurn(ctx, R, o, u) {
    const yaw = lerp(AN, PI, u), keep = Q3, col = (h) => K.rigCol(h, R.fl), away2 = yaw > PI / 2; Q3 = proj(yaw);
    try {
      ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ctx.ellipse(0, 3, lerp(103, 62, u), lerp(30, 13, u), -0.24 * (1 - u), 0, TAU); ctx.fill(); crewLegs(ctx, R, { t: o.t, dz: () => o.bob, amp: 0.7, wide: 0 }); ctx.save(); ctx.translate(0, o.bob);
      const side = (sd) => { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const p = hullAt(i / 7, 1, sd); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } for (let i = 14; i >= 0; i--) { const p = hullAt(i / 7, 0, sd); ctx.lineTo(p[0], p[1]); } ctx.closePath(); inked(ctx, col(HULL), 5.6); }, along = (w, c0, lw) => { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const p = hullAt(i / 7, w, 1); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } line(ctx, c0, lw); };
      const stern = () => { const SX = -HL * 0.97, sz = railZ(-HL); for (const [dx, l, w, c0] of [[-8, 0.8, 4.6, dk(BR, 0.24)], [0, 1.12, 5.6, BR], [8, 0.92, 4.8, RIM]]) { const P = [[SX + 8, sz - 24], [SX - 8 + dx, sz + 4], [SX - 12 + dx, sz + 26 * l], [SX + 4 + dx * 1.4, sz + 48 * l], [SX + 24 + dx * 1.6, sz + 50 * l]].map((v) => Q3(v[0], dx * 1.2 * u, v[1]).slice(0, 2)), L = K.along(P, 8); ctx.beginPath(); K.rigBand(ctx, L.map((v, i) => [v[0], v[1], w * (1 - 0.6 * i / 8)]), 1, 0, 2.6); ctx.fillStyle = TINK; ctx.fill(); ctx.beginPath(); K.rigBand(ctx, L.map((v, i) => [v[0], v[1], w * (1 - 0.6 * i / 8)]), 1, 0, 0); ctx.fillStyle = col(c0); ctx.fill(); } };
      const bow = () => { const S = [[HL * 0.9, keelZ(HL) - 5], [HL * 1.0, 84], [HL * 1.0, 124], [HL * 0.9, 146], [HL * 0.77, 138]].map((v) => Q3(v[0], 0, v[1]).slice(0, 2)), M = [[HL * 0.74, 64], [HL, 61], [HL + 40, 56]].map((v) => Q3(v[0], 0, v[1])); for (const g of [2.6, 0]) { ctx.beginPath(); K.rigBand(ctx, M.map((v, i) => [v[0], v[1], [13, 11, 8][i] * v[2]]), 1, 0, g); ctx.fillStyle = g ? TINK : col(BR); ctx.fill(); } for (const g of [2.6, 0]) { ctx.beginPath(); K.rigBand(ctx, S.map((v, i) => [v[0], v[1], [6.4, 6.4, 6, 4.4, 3][i]]), 1, 0, g); ctx.fillStyle = g ? TINK : col(RIM); ctx.fill(); } };
      if (away2) bow(); else stern(); side(-1); ctx.beginPath(); for (let i = 0; i < 28; i++) { const v = i / 28 * 4, p = v <= 2 ? hullAt(v, 1, 1) : hullAt(4 - v, 1, -1); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } ctx.closePath(); inked(ctx, col('#6E4726'), 5);
      { const m0 = Q3(MX, 0, 74), m1 = yard(0, 188), a = yard(-50, 180), b = yard(50, 180), c = yard(45, 124, 14), d = yard(-45, 124, 14), ya = yard(-57, 181), yb = yard(57, 181); ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); line(ctx, TINK, 11); line(ctx, col(WOOD), 6); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.quadraticCurveTo((b[0] + c[0]) / 2 + (b[0] - a[0]) * 0.14, (b[1] + c[1]) / 2, c[0], c[1]); ctx.quadraticCurveTo((c[0] + d[0]) / 2, (c[1] + d[1]) / 2 - 12, d[0], d[1]); ctx.quadraticCurveTo((a[0] + d[0]) / 2 - (b[0] - a[0]) * 0.13, (a[1] + d[1]) / 2, a[0], a[1]); ctx.closePath(); inked(ctx, col(SAIL), 6);
        ctx.beginPath(); for (const k of [0.16, 0.84]) { ctx.moveTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + 3); ctx.lineTo(lerp(d[0], c[0], k), lerp(d[1], c[1], k) - 5); } ctx.lineCap = 'butt'; ctx.strokeStyle = col('#7FB186'); ctx.lineWidth = 11 * clamp(Math.abs(b[0] - a[0]) / 90, 0.1, 1); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ya[0], ya[1]); ctx.lineTo(yb[0], yb[1]); line(ctx, TINK, 10); line(ctx, col(WOOD), 5); }
      for (const [v, i] of HX) { const p = hullAt(v, 1, 0.72); K.rigPut(ctx, R, 'head' + i, p[0], p[1] - 11, 0.1 * sin(o.t * TAU + i), 1.24 * p[2]); }
      side(1); along(0.77, col('#C9553F'), 7); along(1, TINK, 11); along(1, col(RIM), 6);
      const eye = clamp((hullAt(0.45, 0.46, 1)[0] - hullAt(0.15, 0.46, 1)[0]) / 34, 0, 1); if (eye > 0.12) { const p = hullAt(0.3, 0.46, 1); ctx.beginPath(); ell(ctx, p[0] + 3, p[1], 18 * eye, 11, 0.1); inked(ctx, '#FFF6E0', 5); ctx.beginPath(); ell(ctx, p[0] + 3, p[1], 7.4 * eye, 7.4, 0); inked(ctx, '#4FA59A', 4); }
      ctx.beginPath(); for (let i = 0; i < 5; i++) { const P = plan(0.72 + i * 0.19, 0.94), z = lerp(keelZ(P[0]), railZ(P[0]), 0.5), a = Q3(P[0], P[1], z).slice(), b = Q3(P[0] - 14, P[1] + 58, z - 30); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } line(ctx, TINK, 9.5); line(ctx, col('#E0B676'), 4.6);
      if (away2) stern(); else bow(); ctx.restore();
    } finally { Q3 = keep; }
  }

  MOUNTS.the_argo = { r() { /* RIG draws it */ }, box: { x0: -110, y0: -150, w: 230, h: 165 }, rate: 2, size: 250, fate: 'flee', body: [0, -44, 84, 40] }; K.MOUNT_OF.jason = 'the_argo';
  const OUP = -0.62;                                                       // how far the oars stand up when they draw back for a stroke
  RIG.the_argo = {
    h: 118, lw: 3.2, seat: [FEET[0] * FK, FEET[1] * FK - 25 * 1.03 * RS * FK], tau: { row: 0.07, step: 0.15, amp: 0.1, spr: 0.03 }, mode: K.mtMode, rider: K.mtRider, rear: true, hers: { bronze_ram: 1, bank_of_oars: 1, clashing_rocks: 1, anchor_drop: 1, one_sandal: 1 }, kin: {}, brake: { by: 3, pitch: 0.1, amp: 0.25, row: 0.7 },
    pieces: { far: { box: { x0: 42, y0: -190, w: 58, h: 101 }, draw: farPart },
      sail0: { box: { x0: -63, y0: -121, w: 57, h: 71 }, draw: sailPart }, sail1: { box: { x0: -9, y0: -131, w: 17, h: 139 }, draw: sailPart }, sail2: { box: { x0: 5, y0: -121, w: 62, h: 73 }, draw: sailPart },   // the large things lie in tight strips that overlap by a hair: an empty dot costs as much as a painted one
      near0: { box: { x0: -147, y0: -65, w: 34, h: 40 }, draw: nearPart }, near1: { box: { x0: -115, y0: -162, w: 57, h: 132 }, draw: nearPart }, near2: { box: { x0: -60, y0: -130, w: 160, h: 87 }, draw: nearPart }, oar: { box: { x0: -7, y0: -9, w: 90, h: 18 }, draw: oarPart }, head0: { box: { x0: -14, y0: -23, w: 30, h: 36 }, draw: (c) => crewHead(c, 0) }, head1: { box: { x0: -15, y0: -17, w: 30, h: 30 }, draw: (c) => crewHead(c, 1) }, rear: { box: { x0: -72, y0: -200, w: 144, h: 156 }, draw: rearPart },
      ...Object.fromEntries(Array.from({ length: LEG_N }, (_, i) => ['legs' + i, { box: { x0: -124, y0: -78, w: 218, h: 108 }, draw: legPart(i) }])) },
    rest: K.mtRest({ step: 1.9, amp: 1, row: 0, spr: 0, wide: 0 }),
    moves: {   // only the ram tips the whole ship (a tipped picture costs twice a straight one); in Jason's own moves she backs off, sinks under his weight and heaves
      bronze_ram: { fs: 0.3, w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1), h = Math.pow(e, 0.7), p = ease(clamp((e - 0.45) / 0.55, 0, 1)); return { bx: 36 * Math.sqrt(e) + 24 * e, by: 2 * Math.sqrt(e) + 4 * e, bz: -28 * Math.sqrt(e) - 36 * e, pitch: -0.15 * p, step: 1.9 + 2.2 * e, amp: 1 - 0.25 * e, row: -0.9 * h, roll: 0.012 * sin(A.t * 41) * p, sx: 1 + 0.05 * h, sy: 1 - 0.1 * h }; }, s: { bx: 58, bz: 14, by: 2, step: 3.4, sx: 1.05, sy: 0.98 }, c: { bx: 54, by: 12, bz: 30, step: 3.4, row: 0.6, sx: 0.93, sy: 1.06, spr: 1 }, f: { bx: 53, by: 4, bz: 24, step: 2.6, row: 0.5 }, r: { bx: 26, by: 3, bz: 8, step: 1.2, amp: 0.8 } },   // she crouches as she backs off, dips her bow at the end, and drives the ram in level
      bank_of_oars: { fs: 0.3, w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1), h = Math.sqrt(e); return { row: 1.1 * h + 0.9 * e, by: -5 * e + 0.7 * sin(A.t * 19) * e, bz: -28 * h - 22 * e, bx: 16 * h + 18 * e, step: 1.9 - 0.4 * e, sx: 1 - 0.1 * h, sy: 1 + 0.12 * h + 0.12 * e }; }, s: { row: 0.4 }, c: { row: -0.7, by: 7, bz: 8, step: 1.6 }, f: { row: -0.9, by: 4, bz: 6, step: 1.8 }, r: { row: 0, by: 1 } },
      clashing_rocks: { fs: 0.3, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), h = Math.sqrt(e); return { by: -4 * e, bz: -28 * h - 22 * e, bx: 26 * h + 42 * e, row: 1.1 * h + 1.1 * e, sx: 1 - 0.1 * h, sy: 1 + 0.12 * h + 0.16 * e }; }, s: { by: 2 }, c: { by: 9, bz: 7, row: -0.3 }, f: { by: 5 }, r: { by: 1 } },
      anchor_drop: { fs: 0.3, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { by: 1 + 3 * e + 1.4 * sin(e * 26) * e, bz: -24 * e }; }, s: { by: 2 }, c: { by: 6, bz: 6 }, f: { by: 3 }, r: (s, A) => ({ by: 3 + sin(A.t * 23) * 0.5, pitch: -0.045, bz: 4, amp: 0.8, step: 2.4 }) },   // the rope pulls at her bow
      rider: { w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { by: 1 + 5 * e, bz: -30 * e }; }, s: { by: -3 }, c: { by: 7, bz: 7 }, f: { by: 3 }, r: { by: 1 } }
    },
    aim(s, A, Q) {
      if (!K.mtAim(this, s, A, Q)) { if (A.M === 'broken') Object.assign(Q, { by: 17 + 1.2 * sin(A.t * 3), pitch: -0.05, roll: 0.05 + 0.02 * sin(A.t * 2.4), step: 0.45, amp: 0.3, wide: 7, row: -1.0 }); else if (A.M === 'roar') Object.assign(Q, { pitch: 0.1, by: -3, row: 0.8 + 0.35 * sin(A.t * 14), step: 2.4 }); }
      const paid = num((s.art || NONE).paid, 0); A.beat = 0; if (paid > 0 && A.part !== 'w' && A.part !== 's' && A.part !== 'c') { const u = A.beat = ease(seg(paid, 0.02, 0.16)) * (1 - ease(seg(paid, 0.86, 0.98))), L = { row: -0.95, amp: 0.12, step: 0.5, by: 17 + sin(A.t * 3.1), bx: 0, pitch: -0.03, roll: 0.24 + 0.014 * sin(A.t * 3.1), wide: 8 }; for (const n in L) Q[n] = lerp(num(Q[n], 0), L[n], u); }   // a right answer: she has gone over on her side, the men under her are on their knees, the crew lies in a heap, the oars hang
      K.mtLazy(this, s, A, Q);
    },
    draw(ctx, id, s, A, R, o) {
      { const need = clamp(R.ps * FK / 1.08, 0.25, 4), to = Math.pow(2, Math.ceil(2 * Math.log2(need * 4) - 1e-6) / 2) / 4; if (A.b > need * 1.5 || A.b < need * 0.7) { A.b = to; R.b = to; } if (A.rb) { const n2 = clamp(R.ps / 1.02, 0.25, 4); if (A.rb.b > n2 * 1.95) A.rb.b = Math.pow(2, Math.ceil(2 * Math.log2(n2 * 4) - 1e-6) / 2) / 4; } }
      const v = A.v, t = A.t, g = A.slow, gone = num(o.gone, 0); { const f = A.gait; if (A.g0 != null && f < A.g0 - 0.3) A.sn = num(A.sn, 0) + 1; A.g0 = f; } const T = num(A.sn, 0) + A.gait, ga = ctx.globalAlpha;
      const trip = ((Math.floor(T) % 4) + 4) % 4 === 3 ? sin(fract(T) * PI) : 0, bob = (2.0 * sin(T * TAU * 2) * v.amp + 2.6 * trip) * g, wob = trip > 0 ? 1 : clamp((Math.abs(v.roll) + Math.abs(v.pitch) - 0.002) * 25, 0, 1), still = wob === 0 && !(Math.abs(A.hitK) > 0.004), roll = still ? 0 : v.roll + 0.016 * sin(T * TAU) * g * wob - 0.026 * trip + A.hitK * 0.05 * A.hitS, pitch = still ? 0 : v.pitch + 0.014 * sin(T * TAU) * g * wob, k = FK * (1 + v.bz * 0.0062);
      // in the plain run she only heaves and does not turn (a picture that lies straight costs half of one that is turned); when the man trips, in every move and at a hit she rolls and pitches
      ctx.save(); ctx.translate(v.bx - 9 + A.hitK * 5 * A.hitS, v.bz * 0.16); ctx.scale(k, k);
      // freed she turns round on the spot as soon as she runs, and shows us her stern
      { const rx = num(s.roadX, 438); if (o.m0 && !o.rider && s.scene !== 'mount') { if (A.rx0 != null && rx - A.rx0 > 34 * A.dt && A.dt > 0) A.leave = true; } if (o.rider) { A.leave = false; A.turn = 0; } A.rx0 = rx; if (A.leave) A.turn = Math.min(1, num(A.turn, 0) + A.dt / 0.4); }
      const turn = num(A.turn, 0); if (turn > 0 && turn < 1 && !o.rear) { argoTurn(ctx, R, { t: T, bob }, ease(turn)); ctx.restore(); ctx.globalAlpha = ga; K.rigOut(s, 0.9, 0); return; }
      if (o.rear || turn >= 1) { argoRear(ctx, R, { t: T, bob, row: v.row, wave: true }); ctx.restore(); ctx.globalAlpha = ga; K.rigOut(s, 0.9, 0); return; }
      const lowY = v.by / FK + bob, dz = (x) => lowY - pitch * x * 0.8;
      if (o.m0) { SHIP.seen = performance.now(); SHIP.x = num(s.roadX, 438); SHIP.y = num(s.roadY, 405); SHIP.rx = num(s.runX, 288); SHIP.ry = num(s.runY, 405); }
      ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ctx.ellipse(2, 3, 103, 30, -0.24, 0, TAU); ctx.fill();
      if (!R.far && g > 0.3) { const L = []; for (let i = 0; i < 5; i++) { const u = fract(T * 1.0 + i * 0.37), p = Q3(-70 - 62 * u + (i % 2) * 40, 24 - 34 * hash(i * 3 + Math.floor(T + i * 0.37)), 0), r = 9.5 * sin(clamp(u * 1.15, 0, 1) * PI); if (r > 1) L.push(p[0], p[1] - 3 - 12 * u, r, p[0] + r * 0.95, p[1] - 1 - 9 * u, r * 0.62); } discs(ctx, L, K.rigCol('#F1E5C8', R.fl), 2.6); }
      if ((trip === 0 || A.part) && g === 1 && v.amp > 0.7 && v.wide < 0.6 && R.b <= 2.9) { ctx.save(); ctx.scale(1, clamp((57 - lowY + bobAt(T) * v.amp + 38 * Math.abs(pitch)) / 57, 0.7, 1.3)); K.rigPut(ctx, R, 'legs' + Math.floor(fract(T) * LEG_N) % LEG_N, 0, 0, 0, 1); ctx.restore(); }   // the bow rises, the legs under her stretch
      else crewLegs(ctx, R, { t: T, dz, amp: v.amp, wide: v.wide });
      ctx.save(); const PV = Q3(-46, 0, 60); ctx.translate(PV[0], PV[1]); ctx.rotate(pitch); ctx.translate(-PV[0], -PV[1] + lowY); ctx.rotate(roll); ctx.scale(v.sx, v.sy);
      K.rigPut(ctx, R, 'far', 0, 0, 0, 1); deckPart(ctx, K.rigCol('#6E4726', R.fl)); { const a = still ? 0 : (0.018 * sin(T * TAU) * g + 0.02 * sin(t * 1.7) * g) * wob - roll * 0.5, kx = 1 + 0.03 * sin(T * TAU * 2 - 0.7) * g; for (const n of ['sail0', 'sail2', 'sail1']) K.rigPut(ctx, R, n, MAST[0], MAST[1], a, 1, kx); }
      if (o.rider) { A.sdSkip = 0; A.jm = null; A.flung = null; K.mtSeat(ctx, id, s, A, R, [FEET[0], FEET[1] - 25 * 1.03 * RS, 0], -roll * 0.6 - pitch * 0.5, null, RS); }
      const bt = num(A.beat, 0); if (bt > 0.3) for (let n = 0; n < 2; n++) { const p = hullAt(1.62 - 0.2 * n, 1, 0.8); K.rigPut(ctx, R, 'head' + (n ? 0 : 1), p[0] + 2, p[1] - 16 * bt - 9 * n, 1.1 - 2 * n + 0.05 * sin(t * 5 + n), 1.1 * p[2]); }   // a heap of men at the low rail
      for (const [u, i] of HX) { const p = hullAt(u + 0.22 * bt * (i ? 1 : 0.3), 1, 0.72); K.rigPut(ctx, R, 'head' + i, p[0] + 1, p[1] - 11 + 1.8 * sin((T + i * 0.25) * TAU) * g - (A.part === 'w' ? 2 : 0), [0.12, -0.1][i] + 0.06 * sin(T * TAU + i) + bt * [0.7, -0.5][i], 1.24 * p[2]); }
      K.rigPut(ctx, R, 'near0', 0, 0, 0, 1); K.rigPut(ctx, R, 'near2', 0, 0, 0, 1); const e = K.rigPut(ctx, R, 'near1', 0, 0, 0, 1); if (num(s.telegraph, 0) > 0.02 || num(s.thrall, 1) > 0.05) K.mtEyes(ctx, e, s, 8);
      if (OAR.no !== A.oNo) { if (A.oNo != null) A.oT = OAR.T; A.oNo = OAR.no; } else A.oT = num(A.oT, 9) + A.dt; const st = num(A.oT, 9) < 0.34 && !o.gone ? strokeAt(A.oT) : null, stroke = st && st.out > 0.02 ? st : null;
      for (let i = 4; i >= 0; i--) { const a = OARS[i], w = v.row, an = 0.5 - i * 0.235 - 0.078 * sin((T + i * 0.16) * TAU) * (1 - Math.min(1, Math.abs(w))) * g + (w > 0 ? w * (OUP - 0.26 * (4 - i) * 0.5) : -w * (0.5 + 0.07 * i)); const ok = 1 - i * 0.085, g1 = stroke ? K.roadPt(ctx, s, bladeX(i, num(s.roadX, 438), num(s.runX, 288)), bladeY(i, stroke.e, OAR.sd), 10 + 30 * (1 - Math.min(1, A.oT / 0.04))) : null;
        if (!g1) { K.rigPut(ctx, R, 'oar', a[0], a[1], an, ok); continue; }
        const tx = a[0] + cos(an) * 82 * ok, ty = a[1] + sin(an) * 82 * ok, z = g1[2] / FK; longOar(ctx, a[0], a[1], ok, lerp(tx, g1[0], stroke.out), lerp(ty, g1[1], stroke.out), lerp(ok, Math.max(1, z * 0.9), stroke.out), R.fl, 1); ctx.beginPath(); ell(ctx, a[0], a[1], 5 * ok, 5.4 * ok, 0); inked(ctx, K.rigCol(RIM, R.fl), 4); ctx.beginPath(); circ(ctx, a[0], a[1], 2.8 * ok); ctx.fillStyle = TINK; ctx.fill(); }   // the bank: every oar runs out of its own port
      if (o.rider && A.jm && ctx.getTransform) footOnRail(ctx, R, A, s);
      if (o.rider && A.flung) { const q = A.flung; ctx.save(); ctx.setTransform(q.m); if (q.hit >= 0 && !s.reduced) { ctx.save(); ctx.globalAlpha *= 1 - q.hit * q.hit; ctx.beginPath(); K.star(ctx, q.x + 8 * cos(q.a), q.y + 8 * sin(q.a), 21 + 15 * q.hit, 9, 9, 0.2); ctx.closePath(); inked(ctx, '#FFF0B8', 3); ctx.restore(); } liveRope(ctx, () => { ctx.moveTo(q.x0, q.y0); ctx.quadraticCurveTo(lerp(q.x0, q.x, 0.5), Math.min(q.y0, q.y) - 6 + 22 * (1 - q.u), q.x, q.y); }, 2.6, ftCol(q.n, ROPE), 1.6, R.far); ftPut(ctx, q.n, 'ja_stone', q.x, q.y, q.a, q.k); ftPut(ctx, q.n, 'ja_fist', q.x0, q.y0, q.a - PI / 2, 1); ctx.restore(); }
      ctx.restore();
      if (A.part === 'c' || A.part === 'f') { if (A.M.indexOf('bronze_ram') === 0) { const p = Q3(HL + 30, 0, 0); { const q = Q3(HL + 40, 0, 56), u = clamp(A.since / 0.16, 0, 1); if (u < 1 && !s.reduced) { ctx.save(); ctx.translate(q[0] + 30, q[1] + lowY + 4); ctx.globalAlpha *= 1 - u * u; ctx.beginPath(); K.star(ctx, 0, 0, 34 + 26 * u, 13, 9, 0.2); ctx.closePath(); inked(ctx, '#FFF0B8', 4.4); ctx.restore(); } } mtDust(ctx, p[0] + 10, p[1] + 6, 60, clamp(A.since / 0.4, 0, 1), 5, 5); clods(ctx, p[0], p[1] + 4, 88, 78, A.since / 0.5, 8, 3, 6, SAND_D); } }
      K.mtScene(ctx, s, A, 100); ctx.restore(); ctx.globalAlpha = ga; K.rigOut(s, 0.95, 0);
    }
  };
  /** His bare foot stands on the rail whatever he does above it: the leg is drawn over the side of the ship, its knee goes with his hip. */
  function footOnRail(ctx, R, A, s) {
    const p = onHip(ctx, A.jm), nx = FEET[0] + 7 * RS, ny = FEET[1] - 30 * RS * 1.03, dx = clamp(p[0] - nx, -26, 26), dy = clamp(p[1] - ny, -16, 26), h = 27 * RS; ctx.save(); ctx.translate(FOOTX, FEET[1] - 3.4 * RS); ctx.transform(1, 0, -dx / h, 1 - dy / h, 0, 0); ctx.scale(RS, RS * 1.03); const N = pen(ctx, 0.95); N.mode = R.far ? 'far' : num(s.thrall, 1) > 0.5 ? 'n' : 'n'; N.fl = R.fl; ftPut(ctx, legPen(N, A), 'ja_leg', -15.6, 3.4, 0, 1); ctx.restore();
  }
  function onHip(ctx, m) { const x = m.a * 7 + m.c * -30 + m.e, y = m.b * 7 + m.d * -30 + m.f; return unmap(ctx, x, y); }
  const legPen = (N, A) => { if (A.jn) { N.mode = A.jn.mode; N.far = A.jn.far; N.flash = A.jn.flash; } return N; };
  X.MOUNT.the_argo = ['jason', (g) => K.withToon('n', 3.2, () => { g.save(); g.translate(54, 92); g.scale(0.56, 0.56); farPart(g); deckPart(g, '#6E4726'); g.save(); g.translate(MAST[0], MAST[1]); sailPart(g); g.restore(); iconLegs(g); nearPart(g); for (let i = 4; i >= 0; i--) { g.save(); g.translate(OARS[i][0], OARS[i][1]); g.rotate(0.5 - i * 0.235); oarPart(g); g.restore(); } g.restore(); })];
  function iconLegs(g) { for (const m of MEN) if (m[3] > 0) for (const L of [-1, 1]) { const a = (m[2] / 8 + (L > 0 ? 0.5 : 0)) * TAU, s = sin(a), up = Math.max(0, cos(a)) * 22 + Math.max(0, -s) * 9, r = K.rigKnee(m[0], -57, m[0] + s * 28, -(3 + up), LEGL, LEGL, -1, KN), H = Q3(m[0], m[1] + L * 5.6, 57), N = Q3(r[0], m[1] + L * 5.6, -r[1]), F = Q3(r[4], m[1] + L * 5.6, -r[5]), T = Q3(r[4] + 11, m[1] + L * 5.6, -r[5] - 1); tLimb(g, [H[0], H[1], N[0], N[1], F[0], F[1], T[0], T[1]], 8.6, LEGC); } }

  /* the bank of oars: her own five run out of their ports, each to its own strip of the road, sweep across it at the height of a shin and are pulled in again (drawn with the ship). Here: the air they cut. */
  const strokeAt = (T) => ({ e: 1 - Math.pow(1 - clamp(T / 0.2, 0, 1), 1.7), out: T < 0 ? 0 : T < 0.2 ? 1 - 0.5 * Math.pow(1 - clamp(T / 0.045, 0, 1), 2) : 1 - ease(clamp((T - 0.2) / 0.12, 0, 1)) });
  X.lane('bank_of_oars', (ctx, kind, u, s) => {
    const q = s.q; if (!q) return; const now = num(s.now, 0), l = num(s.lane, 1), T = num(s.t, u * 0.3); if (now - OAR.t > 0.5 || now < OAR.t) { OAR.n = now - OAR.t > 3 || now < OAR.t ? 0 : OAR.n + 1; OAR.first = l; } OAR.t = now; if (l !== OAR.first || !G.CAM || !G.CAM.project) return; OAR.seen = performance.now(); OAR.T = T; OAR.no = num(OAR.no, 0) + 1; OAR.sd = OAR.n % 2 ? -1 : 1;
    const V = (G.DATA && G.DATA.VIEW && G.DATA.VIEW.lanes) || [335, 405, 475], w2 = num(s.w, 70) / 2, P1 = G.CAM.project(-30, V[l] - w2, 0, {}), P2 = G.CAM.project(-30, V[l] + w2, 0, {}), k = (P2.sx - P1.sx) / ((q[6] - q[0]) || 1), bx = P1.sx - q[0] * k, by = P1.sy - q[1] * k, C = {}, at = (x, y, h) => { const p = G.CAM.project(x, y, h, C); return [(p.sx - bx) / k, (p.sy - by) / k, p.k / k]; };
    const on = performance.now() - SHIP.seen < 400, BX = on ? SHIP.x : 438, RX = on ? SHIP.rx : 288, sd = OAR.sd, S = strokeAt(T), fade = 1 - clamp((T - 0.1) / 0.12, 0, 1), ga = ctx.globalAlpha;
    if (fade > 0) { ctx.beginPath(); for (let i = 0; i < 5; i++) { const y1 = bladeY(i, S.e, sd), y0 = bladeY(i, Math.max(0, S.e - 0.6), sd), x = bladeX(i, BX, RX), a = at(x + 9, y0, 6), b = at(x + 11, y1, 6), c = at(x - 13, y1, 6); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); } ctx.globalAlpha = ga * 0.6 * fade; ctx.fillStyle = '#FFF6D8'; ctx.fill(); ctx.globalAlpha = ga; }
    if (!on) for (let i = 4; i >= 0; i--) { const y = bladeY(i, S.e, sd), p = at(BX - 20, 340 + 32 * i, 46), t = at(bladeX(i, BX, RX), y, 10); longOar(ctx, p[0], p[1], p[2], lerp(p[0], t[0], S.out), lerp(p[1], t[1], S.out), lerp(p[2], t[2], S.out), 0, 0.4 + 0.6 * S.out); }   // (no ship to be seen: a picture of the lanes alone)
  });
  /** Where blade i strikes: x along the road (at the runner's shins, the outer ones a little nearer to her), y across it, 0..1 of the stroke. */
  const bladeX = (i, BX, RX) => Math.min(BX - 70, RX + 8 + 5 * Math.abs(i - 2)), bladeY = (i, e, sd) => 405 + (i - 2) * 46 + sd * lerp(-52, 44, e);
  /** One long oar from its port (x0, y0) to the tip of its blade (x1, y1), k0 and k1 how large things are there; w how wide the blade is (0..1). One drawing in three colours. */
  function longOar(ctx, x0, y0, k0, x1, y1, k1, fl, w) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, B = Math.min(0.62 * l, 40 * k1), nx = -uy, ny = ux, xb = x1 - ux * B, yb = y1 - uy * B, W = 6.6 * k1 * w, shaft = (g) => { const a = 1.9 * k0 + g, b = lerp(1.9 * k0, 2.2 * k1, 0.7) + g; ctx.moveTo(x0 + nx * a, y0 + ny * a); ctx.lineTo(xb + ux * 4 + nx * b, yb + uy * 4 + ny * b); ctx.lineTo(xb + ux * 4 - nx * b, yb + uy * 4 - ny * b); ctx.lineTo(x0 - nx * a, y0 - ny * a); ctx.closePath(); };
    const blade = (g) => { const r = W + g; ctx.moveTo(xb - ux * g + nx * (1.8 * k1 + g * 0.6), yb - uy * g + ny * (1.8 * k1 + g * 0.6)); ctx.quadraticCurveTo(lerp(xb, x1, 0.45) + nx * r, lerp(yb, y1, 0.45) + ny * r, x1 - ux * 3 + nx * r * 0.94, y1 - uy * 3 + ny * r * 0.94); ctx.quadraticCurveTo(x1 + ux * (4 * k1 + g), y1 + uy * (4 * k1 + g), x1 - ux * 3 - nx * r * 0.94, y1 - uy * 3 - ny * r * 0.94); ctx.quadraticCurveTo(lerp(xb, x1, 0.45) - nx * r, lerp(yb, y1, 0.45) - ny * r, xb - ux * g - nx * (1.8 * k1 + g * 0.6), yb - uy * g - ny * (1.8 * k1 + g * 0.6)); ctx.closePath(); };
    ctx.beginPath(); shaft(2.2); blade(2.4); ctx.fillStyle = TINK; ctx.fill(); ctx.beginPath(); shaft(0); ctx.fillStyle = K.rigCol('#C98F4E', fl); ctx.fill(); ctx.beginPath(); blade(0); ctx.fillStyle = K.rigCol('#E9C88E', fl); ctx.fill(); ctx.beginPath(); ctx.moveTo(lerp(xb, x1, 0.12), lerp(yb, y1, 0.12)); ctx.lineTo(lerp(xb, x1, 0.84), lerp(yb, y1, 0.84)); line(ctx, K.rigCol('#B98848', fl), 1.7);
  }

  /* ============================================================ his betrayal, and how he joins: on foot, live */
  const SC = { fig: 'rest', v: {}, stone: false }, mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };
  Object.assign(FT.jason.figs, {
    ja_bow: ['cast', 0, N1({ legPose: 'plant', legPts: legs([-4.8, -25, -9, -13.6, -9, -2.6, 0, false], [4.8, -25, 12, -14.6, 15, -2.6, 0, false]), by: 0, mouth: 'smile', headTilt: 0.16, headDrop: 4, bend: 0.2, look: 0.6 })],
    ja_sly: ['cast', 0, N1({ legPose: 'plant', by: 0, mouth: 'smile', headTilt: -0.2, look: 0.6, lid: 0.6 })], ja_sly2: ['cast', 0, N1({ legPose: 'plant', by: 0, mouth: 'open', headTilt: 0.12, look: 0.4 })], ja_hey: ['cast', 0, N1({ legPose: 'plant', by: 0, mouth: 'open', headTilt: 0.18, look: -0.5 })]
  });
  FT.jason.moves.ja_scene = { fig: { get c() { return SC.fig; } }, c: () => SC.v };
  let GC = null;
  /** Paints what draw draws, tinted to the pale gold of those who have joined you: k 0..1. */
  function gild(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(200 * z)), H = Math.min(1200, Math.ceil(180 * z));
    if (!GC || GC.width < W || GC.height < H) { GC = document.createElement('canvas'); GC.width = W; GC.height = H; } const g = GC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 26 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.6 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(GC, 0, 0, W, H, -W / 2, -(H - 26 * z), W, H); ctx.restore();
  }
  function sceneJason(ctx, x, y, s, old) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), join = s.scene === 'join', Z = s._jas || (s._jas = {}); let thr = 0, tint = 0, mir = 1, run = false, dx = 0, dy = 0;
    const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}; if (!join && st >= num(B0.awayAt, 3.4)) return old.call(G.ART, ctx, 'jason', x, y, s);
    const R0 = { hx: -25, hy: -42, ox: 21, oy: -37, sq: 1, tw: 0, wk: 1, wr: 1.62, q2: 0, dx: 0, dy: 0 }, V = (o) => Object.assign({}, R0, o); ctx.save(); ctx.translate(x, y);
    if (join) {
      const ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1); thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; tint = up;
      if (up > 0) { const a = sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
      if (st < 0.3) { SC.fig = 'reel'; SC.v = V({ hx: -29, hy: -52, ox: 26, oy: -56, tw: -0.12 * (1 - st / 0.3), sq: 1.02 }); }
      else if (st < 0.94) { const u = ease(seg(st, 0.3, 0.5)) * (1 - 0.5 * seg(st, 0.8, 0.94)); SC.fig = 'knee'; SC.v = mixv(V({ hx: -28, hy: -44, ox: 20, oy: -40, sq: 0.9 }), V({ hx: -24, hy: -36, ox: 17, oy: -30, sq: 0.98, tw: 0.03 }), u); }
      else if (st < 1.44) { const u = seg(st, 0.94, 1.44), h = Math.abs(sin(u * 2 * PI)); dx = 17 * sin(u * PI); dy = -10 * h; SC.fig = u < 0.5 ? 'hop' : 'hop2'; SC.v = V({ hx: -24, hy: -40 - 5 * h, ox: 25, oy: -56 - 7 * h, tw: 0.1 * sin(u * 2 * PI + 0.5), sq: 0.93 + 0.11 * h }); }       // "wait!": two hops after her on the bare foot
      else { const u = ease(seg(st, 1.44, 1.56)), w = sin((st - 1.5) * 15) * seg(st, 1.5, 1.6) * (1 - seg(st, 1.95, 2.1)); SC.fig = st < 1.98 ? 'ja_sly2' : 'ja_sly'; SC.v = mixv(V({ hx: -24, hy: -40, ox: 25, oy: -54, sq: 0.95 }), V({ hx: -25, hy: -42, ox: 26 + 3.4 * w, oy: -66, tw: 0.03 + 0.02 * w, sq: 1 }), u); }   // then he turns to you and lifts his hand
    } else {
      const hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9); mir = num(s.dirX, 1) > 0 ? -1 : 1;
      const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
      thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1); const PALM = V({ hx: -25, hy: -42, ox: 31, oy: -40, tw: 0.05 }), AFTER = V({ hx: -22, hy: -34, ox: 35, oy: -46, tw: 0.17, dy: 2, sq: 0.96, wk: 1 }), WIDE = V({ hx: -34, hy: -60, ox: 34, oy: -60, wk: 0, tw: -0.03, sq: 1.08, dy: -3 }), CLAP = V({ hx: -3, hy: -46, hz: 0.8, ox: 4, oy: -46, oz: 0.8, wk: 0, sq: 0.9, dy: 3 });
      if (num(s.alt, 0) > 2) { SC.fig = 'air'; SC.v = V({ hx: -27, hy: -56, ox: 27, oy: -58, sq: 1.05 }); }
      else if (st < hand + 0.35) run = true;
      else if (st < turn - 0.1) { const u = ease(seg(st, hand + 0.35, hand + 0.6)), w = sin(t * 5); SC.fig = 'ja_sly2'; SC.v = mixv(R0, Object.assign({}, PALM, { oy: -40 + 1.2 * w - (st > take ? 5 * sin(seg(st, take, take + 0.35) * PI) : 0) }), u); }                              // a hand, and up you come
      else if (st < hit - 0.42) { const u = ease(seg(st, turn - 0.1, turn + 0.12)), w = sin((st - turn) * 9); SC.fig = 'ja_bow'; SC.v = mixv(PALM, Object.assign({}, AFTER, { ox: 35 + 1.5 * w, oy: -46 + 1.6 * w }), u); }                                                               // after you!
      else if (st < hit - 0.03) { const u = ease(seg(st, hit - 0.42, hit - 0.1)), j = 0.7 * sin(t * 57) * u; SC.fig = 'ja_sly'; SC.v = mixv(AFTER, Object.assign({}, WIDE, { hx: -34 + j, ox: 34 - j }), u); }                                                                              // he opens his arms
      else { const u = st - hit; if (u < 0.2) { SC.fig = 'low'; SC.v = Object.assign({}, CLAP, { sq: 0.9 + 0.05 * seg(u, 0.05, 0.2) }); } else { const q = ease(seg(u, 0.2, 0.38)); SC.fig = 'ja_sly2'; SC.v = mixv(CLAP, V({ hx: -24, hy: -36, ox: 25, oy: -50, wk: q, sq: 0.98 + 0.03 * sin(u * 26), tw: 0.05 }), q); } }   // clap
    }
    ctx.scale(mir, 1); const F = Z.s || (Z.s = { uid: 79, view: 'front' }); F.t = t; F.attack = run ? null : 'ja_scene'; F.duelPose = run ? null : 'active'; F.attackT = run ? 0 : 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = st; F.reduced = s.reduced; F.speed = run ? num(s.speed, 300) : 0; F.lean = 0; F.art = null;
    ctx.save(); ctx.translate(dx, 0); K.footShadow(ctx, 1, dy ? 0.3 : 0); ctx.translate(0, dy); gild(ctx, tint, (c) => { K.ftFigure(c, 'jason', F, 1, thr, num(s.flash, 0)); }); ctx.restore(); ctx.restore();
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'jason' || !s || (s.scene !== 'join' && s.scene !== 'betray')) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneJason(ctx, x, y, s, old); } catch (e) { K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }
  K.BETRAY_POSE.jason = ['strike', 4, 'strike', 5]; K.CU_FACE.jason = { ery: 2.4, tilt: -0.05, mouth: 'smile', own: 1 };

  /* The Clashing Rocks: "after you". Two cliffs come up out of the road, one on each side of you; the dove sits on one of them, looks at you, looks at the other cliff, and leaves. They clap together: out at the top pops something flat,
   * sails down to and fro like a leaf and lies down on the road. All of it within 120 units of the runner on both sides. */
  FT_PIECE.ja_perch = [{ x0: -24, y0: -22, w: 40, h: 28 }, (c) => {   // she sits, seen from the side, looking to the right: body, folded wing, tail, feet; (0, 0) = her feet
    tLine(c, (cc) => { cc.moveTo(-1, -4); cc.lineTo(-1.6, 1); cc.moveTo(3, -4); cc.lineTo(3, 1); }, '#E8674E', 1.8); toon(c, (cc) => { cc.moveTo(9, -17); cc.quadraticCurveTo(13, -8, 5, -3.6); cc.quadraticCurveTo(-3, -1, -9, -4.4); cc.lineTo(-21, -1.6); cc.lineTo(-20, -5.4); cc.lineTo(-22.4, -7.4); cc.quadraticCurveTo(-12, -9, -7, -12.4); cc.quadraticCurveTo(0, -17, 9, -17); cc.closePath(); }, '#FFFFFF', { sh: 2.4, lw: 2.2 });
    toon(c, (cc) => { cc.moveTo(4, -13.4); cc.quadraticCurveTo(5, -6, -3, -5.4); cc.lineTo(-17, -5.6); cc.quadraticCurveTo(-8, -9, -4, -12.6); cc.quadraticCurveTo(0, -15, 4, -13.4); cc.closePath(); }, '#EEF3FA', { sh: 1.4, lw: 1.7 }); tLine(c, (cc) => { cc.moveTo(-1, -8.4); cc.lineTo(-10, -6.6); }, '#A9B6CC', 1.2);
  }];
  FT_PIECE.ja_dhead = [{ x0: -9, y0: -11, w: 24, h: 18 }, (c) => { toon(c, (cc) => { cc.moveTo(-5.4, 4.4); cc.quadraticCurveTo(-8, -8, 0.6, -8.4); cc.quadraticCurveTo(8, -8, 7, -0.6); cc.quadraticCurveTo(6, 4, 3.4, 5.4); }, '#FFFFFF', { sh: 1.6, lw: 2.1 }); toon(c, (cc) => { cc.moveTo(6.4, -3.6); cc.lineTo(12.6, -0.6); cc.lineTo(6.2, 1.4); cc.closePath(); }, '#F2A23C', { sh: 0, lw: 1.4 }); c.fillStyle = TINK; c.beginPath(); circ(c, 2.4, -2.6, 1.9); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, 1.8, -3.4, 0.7); c.fill(); }];
  FT_PIECE.ja_feather = [{ x0: -11, y0: -5, w: 22, h: 10 }, (c) => { toon(c, (cc) => { cc.moveTo(-9, 0.6); cc.quadraticCurveTo(-2, -4.4, 8, -2.6); cc.quadraticCurveTo(10, 0, 7, 1.8); cc.quadraticCurveTo(-1, 3.6, -9, 0.6); cc.closePath(); }, '#FFFFFF', { sh: 1, lw: 1.6 }); tLine(c, (cc) => { cc.moveTo(-9.6, 0.8); cc.lineTo(6, -0.4); }, '#A9B6CC', 1.1); }];
  const RCK = 0.66, UP0 = -1.45, UP1 = -0.95, OFF = -0.36;
  KILL_X.kill_rocks = {
    before(v) { return v > -0.95 ? { anim: 'idle', view: 'back', dx: v > -0.5 ? 0.9 * sin(v * 55) : 0, rot: v > -0.8 ? 0.05 * sin(v * 8) : 0 } : {}; },
    victim(v, o, away, V) { V.hide = true; V.alpha = 0; V.sil = 0; },                                                                        // from the clap on he is drawn below
    draw(ctx, layer, x, y, v, s) {
      if (s.reduced || layer === 'back' && v > -1.5) { if (s.reduced) return; } const N = pen(ctx), away = K.awayOf ? K.awayOf(s, s.rx) : num(s.rx, 0) > 0 ? -1 : 1, room = (sd) => Math.min(sd === away ? 108 : 130, num(sd > 0 ? s.roomR : s.roomL, 162) - (sd === away ? 44 : 32)), t = num(s.t, 0); ctx.translate(x, y); ctx.scale(num(s.scale, 1), num(s.scale, 1)); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const rise = ease(seg(v, UP0, UP1)), come = v < -0.15 ? 0 : v < 0 ? Math.pow((v + 0.15) / 0.15, 2) : 1, open = ease(seg(v, 0.5, 0.86)), sink = ease(seg(v, 0.74, 1.3)), jar = v >= 0 ? Math.exp(-v * 9) : 0, high = 153 * RCK, wait = v > UP1 && v < 0 ? 1 : 0;
      if (layer === 'back') return;
      if (rise > 0 && sink < 0.97) for (const sd of [-away, away]) {
        const X0 = room(sd), X = sd * lerp(X0, 20.5, come * (1 - open)), a = -sd * (0.08 * come * (1 - open) - 0.1 * wait * seg(v, -0.5, -0.17) * (1 - come) + 0.05 * jar * cos(v * 40)), sh = (wait * 0.7 * seg(v, -0.6, -0.2) + jar * 3 + (open > 0 && open < 1 ? 1.2 : 0)) * sin(t * 61 + sd);
        ctx.fillStyle = 'rgba(30,24,40,0.34)'; ctx.beginPath(); ell(ctx, X, 3, 31 * (0.4 + 0.6 * rise) * (1 - sink), 7, 0); ctx.fill(); ctx.save(); if (rise < 1 || sink > 0) { ctx.beginPath(); ctx.rect(X - 90, -300, 180, 303.6); ctx.clip(); } ctx.translate(X + sh, 4 + (1 - rise + sink) * (high + 4)); ctx.rotate(a); ftPut(ctx, N, 'ja_cliff', 0, 0, 0, RCK, -sd * RCK * (1 - 0.06 * jar)); ctx.restore();
        ftPut(ctx, N, 'ja_rubble', X, 3, 0, 0.66 * (1 - 0.9 * sink), sd); if (rise < 1) clods(ctx, X, 0, 38, 46, rise, 8, 4 + sd, 3.8, SAND_D); if (come > 0.05 && v < 0) mtDust(ctx, X + sd * 24, 2, 28, come, 4, 3 + sd); if (sink > 0) mtDust(ctx, X, 4, 36, sink, 5, 9 + sd);
        if (sd === away && v < OFF + 0.02 && rise > 0) {   // the dove on her rock
          const top = 4 - high * 0.985 + (1 - rise) * (high + 4), PX = X - sd * 3 + sh, at = v < -0.78 ? -1 : v < -0.74 ? 0 : v < -0.52 ? 1 : v < -0.47 ? 0 : -1, hop = v > -0.74 && v < -0.6 ? -4 * sin(seg(v, -0.74, -0.6) * PI) : 0;
          ctx.save(); ctx.beginPath(); ctx.rect(PX - 60, -300, 120, 303); ctx.clip(); ctx.translate(PX, top + hop); ctx.scale(-sd, 1); ftPut(ctx, N, 'ja_perch', 0, 0, 0, 1); const lk = at < 0 ? 0.62 : at > 0 ? -0.06 : 0.2; ftPut(ctx, N, 'ja_dhead', 7.4, -20.4 - (at > 0 ? 2.4 : 0), lk, 1, at === 0 ? 0.55 : 1); ctx.restore();   // at you, at the other cliff, at you
        }
      }
      if (v >= OFF && v < 0.6) { const u = seg(v, OFF, 0.6), sd = away, X = lerp(sd * (room(sd) - 3), sd * 40, u), Y = -high - 14 - 190 * u * u - 40 * u; dove(ctx, N, X, Y, t, -sd * 0.12, 1.05 * (1 - 0.6 * u), 2.4, true); }   // off she goes, up and away
      if (v >= 0) {
        if (v < 0.75) { const u = v / 0.75, L = [[-1, 60, 6], [0.9, 80, 5.4], [-0.4, 110, 4.6], [0.5, 40, 5], [1.5, 100, 3.8], [-1.6, 88, 3.8]]; ctx.beginPath(); L.forEach((q, i) => { const PX = q[0] * 46 * u, PY = Math.min(4, -66 - q[1] * u + 250 * u * u), r = q[2] * (u > 0.85 ? (1 - u) / 0.15 : 1); for (let j = 0; j < 6; j++) { const e = i * 2 + j * TAU / 6 + u * 7 * (i % 2 ? 1 : -1), m = r * (0.8 + 0.4 * hash(i * 6 + j)); if (j) ctx.lineTo(PX + cos(e) * m, PY + sin(e) * m); else ctx.moveTo(PX + cos(e) * m, PY + sin(e) * m); } ctx.closePath(); }); inked(ctx, ROCK_L, 3); }
        if (v < 0.17) { const q = v / 0.17; ctx.save(); ctx.translate(0, -62); ctx.globalAlpha *= 1 - q * q; ctx.beginPath(); K.star(ctx, 0, 0, 34 + 22 * q, 12, 9, 0.2); ctx.closePath(); inked(ctx, '#FFF6C8', 4); ctx.restore(); }
        if (v > 0.1) leafMan(ctx, String(s.runnerId || s.victimId || 'alkaios'), v - 0.1, away, high, t, s.px);
        { const u = seg(v, 0.3, 1.42), a = u * 8.2, X = away * 40 * (1 - u) + 20 * sin(a) * (1 - u * 0.8) - away * 5, Y = lerp(-high - 78, -3, u); if (u > 0) ftPut(ctx, N, 'ja_feather', X, Y, u < 1 ? 0.5 * cos(a) : 0.1, 1); }   // her feather is the last to come down, on him
      }
    }
  };
  /** He, flat as a leaf: w seconds since he came out at the top. Up edge on, over at the top, down in three swings, and flat on the road. */
  function leafMan(ctx, id, w, dir, high, t, px) {
    const up = 0.3, down = 0.86, u = seg(w, 0, up), f = seg(w, up, up + down), Y0 = -high * 0.72, top = -high - 58, e = f < 1 ? Math.pow(f, 1.12) : 1, sw = sin(f * PI * 3), y = w < up ? lerp(Y0, top, 1 - (1 - u) * (1 - u)) : lerp(top, 0, e), X = w < up ? 0 : dir * 32 * sw * (1 - 0.5 * f), a = w < up ? 0 : dir * 0.62 * cos(f * PI * 3) * (1 - f * f) * seg(f, 0, 0.1), lie = seg(w, up + down, up + down + 0.07);
    if (f > 0.25) { ctx.fillStyle = 'rgba(30,24,40,' + (0.32 * seg(f, 0.25, 1)).toFixed(2) + ')'; ctx.beginPath(); ell(ctx, X, 1, 40 * (0.4 + 0.6 * f), 7, 0); ctx.fill(); }
    ctx.save(); if (w < 0.42 && w < up) { ctx.beginPath(); ctx.rect(-80, -400, 160, 400 - high * 0.93); ctx.clip(); } ctx.translate(X, y); 
    if (w < up) { ctx.scale(lerp(0.12, 0.5, u * u), 1.12); ctx.translate(0, 42); }                                                                  // out of the crack: straight up, thin as a sheet
    else { const turn = ease(seg(f, 0, 0.12)); ctx.rotate(a); ctx.scale(lerp(0.5, 1, turn), lerp(1.12, 0.3 + 0.12 * Math.abs(sin(f * PI * 3 + 0.4)) * (1 - f) - 0.05 * lie * (1 - lie) * 4, turn)); ctx.rotate(-dir * PI / 2 * turn); ctx.translate(0, 42); }
    G.ART.drawRunner(ctx, id, 0, 0, { anim: 'hurt', animT: 0.6, view: 'back', t, onFoot: true, rim: 2.4, px, exact: true }); ctx.restore(); if (lie > 0 && lie < 1 || (w > up + down && w < up + down + 0.22)) mtDust(ctx, 0, 3, 44, seg(w, up + down, up + down + 0.22), 5, 12);
  }

  /* ============================================================ as a hero */
  if (X.hero) X.hero('jason', '#1E4A2A', 'stone_anchor'); if (K.BANNER) K.BANNER.jason = K.BANNER.jason || '#1E4A2A';
  K.FINISH.jason = [{ sy: 0.96, tilt: 0.1, w: { a: 1.5, e: 0.2, len: 1.04 }, o: { a: 0.5, e: 1.2 }, legs: 'crouch' }, { sy: 0.94, tilt: 0, w: { a: 1.5, e: 0.9, len: 0.8 }, o: { a: 1.5, e: 0.9, len: 0.8 }, legs: 'wide' }];
  K.ULT_POSE.jason = [
    { legs: 'wide', sy: 1.06, w: { a: 2.5, e: 0.3 }, o: { a: 2.5, e: 0.3 }, mouth: 'open' }, { legs: 'crouch', sy: 0.86, w: { a: 0.7, e: 0.8 }, o: { a: 0.6, e: 0.9 }, mouth: 'grit' },
    { legs: 'lunge', sy: 1.05, lean: 0.16, w: { a: 2.0, e: 0.1, fwd: true, len: 0.95 }, o: { a: 1.4, e: 0.4 }, mouth: 'roar', aura: 1 }, { legs: 'wide', w: { a: 0.8, e: 0.9 }, o: { a: 1.2, e: 0.7 }, mouth: 'smirk' }];
  /** The stone in his hand while he strikes: from his back up over his shoulder, let go with the blow; then the rope runs after it, and a coil hangs from his hand. H the hand, A the attack (v 0..1 into the hand, 1..2 the blow, 2..3 back), o.rim > 0: only the white line round it. */
  const HAN = { mode: 'n', far: false, b: 1, ps: 1, flash: 0, sad: true, calm: true };
  function heroAnchor(c, H, A, o) {
    const v = A.v, N = HAN; N.mode = o.mode; N.far = o.far; N.b = o.b; N.ps = o.b; c.lineCap = c.lineJoin = 'round'; const thrown = A.kind === 'throw', B = thrown && K.blowTo ? K.blowTo(c, num(A.now, 0)) : null;
    if (B) { if (o.rim > 0) return; ropeTo(c, H.x, H.y, 3, B.x, B.y, 3 * B.k, B.h > 0.12 ? 0 : 5 * (1 - B.h / 0.12)); return; }   // in a duel the stone is at the boss (blow_anchor), the rope runs to it out of his hand
    if (thrown && v > 1.16) { if (o.rim > 0) return; const Z = o.aim ? o.aim(c, 1.5) : null, up = clamp((v - 1.16) / 0.3, 0, 1) * (1 - clamp((v - 2.3) / 0.6, 0, 1)); if (Z && up > 0.02) { const dx = Z.x - H.x, dy = Z.y - H.y, l = Math.hypot(dx, dy) || 1, L = 26 * up; const x1 = H.x + dx / l * L, y1 = H.y + dy / l * L; ropeTo(c, H.x, H.y, 2.4, x1, y1, 1.8, 0); } ftPut(c, N, 'ja_coil', H.x, H.y, 0.12 * sin(v * 6), 0.62); return; }
    const u = ease(clamp(v / 0.85, 0, 1)) * (thrown ? 1 : 1 - ease(clamp((v - 2.3) / 0.7, 0, 1))), sp = thrown ? -3.4 * ease(clamp((v - 0.2) / 0.95, 0, 1)) : 0, a = lerp(1.05, thrown ? 1.7 : -1.2, u) + sp, x = lerp(-3, H.x, u), y = lerp(-41, H.y, u), k = lerp(0.72, 0.86, u);
    if (o.rim > 0) { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 3.4 + o.rim * 2 / k; c.beginPath(); c.moveTo(0, 0); c.lineTo(4, -7); c.lineTo(7, -18.6); c.lineTo(21.4, -21.6); c.quadraticCurveTo(29, -13, 29, 0); c.quadraticCurveTo(29, 13, 21.4, 21.6); c.lineTo(7, 18.6); c.lineTo(4, 7); c.closePath(); c.stroke(); c.restore(); return; }
    if (thrown && v > 0.35) { c.save(); c.strokeStyle = 'rgba(255,253,242,0.7)'; c.lineWidth = 2.2; c.beginPath(); c.arc(x, y, 25 * k, a + 0.5, a + 1.7); c.stroke(); c.beginPath(); c.arc(x, y, 18 * k, a + 0.6, a + 1.4); c.stroke(); c.restore(); }
    ftPut(c, N, 'ja_stone', x, y, a, k);
  }
  heroAnchor.layer = (v, over) => (K.blowOut && K.blowOut() ? 0 : v < 0.4 || v > 2.6 || over);
  K.ACT_OF.stone_anchor = K.ACT_OF.iron_anchor = ['throw', 'anchor', 0, heroAnchor];
  K.ACT_OF.symplegades = K.ACT_OF.aboard_the_argo = ['pulse', 'anchor', 0, heroAnchor];

  /** Aboard the Argo: she comes from behind you in 0.4 s, you stand in her and she runs with you, sixteen heels in a wave, five oars on each side, six rowers; at the end she runs on alone, up the road. */
  X.UP_AB.aboard_the_argo = [4, 6.4];
  X.WFX.ab_aboard_the_argo = (ctx, s) => {
    const t = num(s.age, 0), OW = G.WEAPONS_KIT && G.WEAPONS_KIT.OW, W = (OW && OW.argo) || { come: 0.4, out: 0.6, back: 70, bow: 120, half: 46 }, q = s.ab && s.ab.mem && s.ab.mem.argo, over = num(s.left, 9) < 0 ? -s.left : 0; if (t < 0.02 || over > 0.62 || (!over && t > 7)) return;
    const come = ease(seg(t, 0.02, W.come)), off = over > 0 ? 900 * Math.pow(over / W.out, 1.7) : -230 * (1 - come), y0 = num(s.hy, 405), Q = (x, y, a) => X.at3(s, x, y, a || 0).slice(); if (over > 0 && s.front && off > 60) return;
    const a = over > 0 ? 1 - seg(over, 0.5, 0.62) : 1;
    const e = Q(Math.max(s.hx - 120, s.hx + off - W.back), y0, 0), wd = 150 * e[2]; argoUp(ctx, s, Q, off, t, W, a, q, y0);
    if (!s.front) s._mk = X.marksOver ? X.marksOver(ctx, true) : 0; if (s._mk) { const b = Q(s.hx + off + W.bow, y0, 0); X.marksTop(ctx, [e[0] - wd * 0.6, s.front ? e[1] - 50 * e[2] : b[1] - 16 * b[2], e[0] + wd * 0.6, e[1] + 40 * e[2]]); }   // where the boss strikes lies on top of her: she stays solid
  };
  function argoUp(ctx, s, Q, off, t, W, al, q, y0) {
    const LEN = W.back + W.bow, x0 = s.hx + off - W.back, HW = W.half, zc = s.hx - 170, cut = s.hx + 4, U = (x) => (x - x0) / LEN, lo = Math.max(0, U(s.front ? zc : Math.max(zc, cut))), hi = Math.min(1, s.front ? U(cut) : 1); if (hi - lo < 0.02 || al <= 0) return;
    const T = t * 2.5, calm = s.reduced ? 0.3 : 1, bob = 2.6 * sin(T * TAU * 2) * calm, roll = 0.05 * sin(T * TAU) * calm, sec = (u) => { const x = x0 + LEN * u, w = HW * (u > 0.5 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.5) / 0.5, 2.3))) : lerp(0.74, 1, sin(u / 0.5 * PI / 2))), h = 42 + 34 * Math.pow(Math.max(0, u - 0.62) / 0.38, 2) + 5 * Math.pow(Math.max(0, 0.25 - u) / 0.25, 2) + bob, f = w * 0.66; return { u, x, w, a: Q(x, y0 - f, 27 + bob), b: Q(x, y0 + f, 27 + bob), A: Q(x, y0 - w, h * (1 + roll)), B: Q(x, y0 + w, h * (1 - roll)) }; };
    const n = 9, P = []; for (let i = 0; i <= n; i++) P.push(sec(lerp(lo, hi, i / n))); const k = P[0].A[2], lw = clamp(4.4 * k, 2, 8), on = (u) => u >= lo && u < hi + (hi >= 1 ? 0.001 : 0), mid = (p, r, v) => [lerp(p[0], r[0], v), lerp(p[1], r[1], v), p[2]], band = (I, J) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[I][0], p[I][1]) : ctx.moveTo(p[I][0], p[I][1]))); for (let i = n; i >= 0; i--) ctx.lineTo(P[i][J][0], P[i][J][1]); ctx.closePath(); };
    ctx.save(); ctx.globalAlpha *= al; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    { // her shadow and the legs: eight men, each an eighth of a stride behind the one before him; the bare heels fly up towards us
      if (s.front || lo < 0.3) { const c0 = Q(x0 + LEN * lerp(lo, hi, 0.5), y0, 0), c1 = Q(x0 + LEN * lerp(lo, hi, 0.5), y0 + HW, 0); ctx.fillStyle = 'rgba(26,16,32,0.26)'; ctx.beginPath(); ell(ctx, c0[0], c0[1], Math.abs(c1[0] - c0[0]) * 1.05, 14 * c0[2], 0); ctx.fill(); }
      const L = [], S = []; for (let i = 3; i >= 0; i--) for (const sd of [-1, 1]) { const u = 0.1 + i * 0.24; if (!on(u)) continue; const p = sec(u); for (const g of [-1, 1]) { const ph = (T + (i * 2 + (sd > 0 ? 1 : 0)) / 8 + (g > 0 ? 0.5 : 0)) * TAU, sw = sin(ph), up = Math.max(0, cos(ph)) * calm, lat = y0 + sd * (p.w * 0.84) + g * 7, fx = p.x + sw * 15, H = Q(p.x, lat, 36 + bob), Kn = Q(p.x + 5 + sw * 9, lat + sd * 2, 20 + 5 * up), F = Q(fx - 12 * up, lat, 3 + 21 * up), Z = p.A[2]; L.push([H, Kn, F, Z]); if (up > 0.15) S.push(F[0], F[1] + 1, 3.6 * Z); else if (sw < -0.6) S.dust = (S.dust || []).concat([F[0], F[1] + 3 * Z, 6 * Z * -sw]); } }
      if (L.length) { const run = (g, w) => { ctx.beginPath(); for (const q2 of L) { ctx.moveTo(q2[0][0], q2[0][1]); ctx.lineTo(q2[1][0], q2[1][1]); ctx.lineTo(q2[2][0], q2[2][1]); } ctx.lineWidth = w * k + g; ctx.stroke(); }; ctx.strokeStyle = TINK; run(lw * 1.1, 9); ctx.strokeStyle = LEGC; run(0, 9); if (S.length) discs(ctx, S, '#F0C49A', 1.6 * k); if (S.dust) discs(ctx, S.dust, '#F1E5C8', 1.6 * k); }
    }
    band('a', 'b'); inked(ctx, '#7A5230', lw); ctx.beginPath(); for (const v of [0.3, 0.7]) P.forEach((p, i) => { const r = mid(p.a, p.b, v); if (i) ctx.lineTo(r[0], r[1]); else ctx.moveTo(r[0], r[1]); }); line(ctx, '#5A3A22', 2 * k);
    for (const [I, J, col] of [['a', 'A', mix(HULL, '#FFFFFF', 0.16)], ['b', 'B', mix(HULL, '#FFFFFF', 0.06)]]) { band(I, J); inked(ctx, col, lw); ctx.beginPath(); P.forEach((p, i) => { const r = mid(p[I], p[J], 0.72); if (i) ctx.lineTo(r[0], r[1]); else ctx.moveTo(r[0], r[1]); }); line(ctx, '#C9553F', 5 * k); }
    if (hi >= 1) {   // bow: the curled stem; the bronze ram before it
      const e = P[n], b = Q(e.x + 4, y0, 100 + bob), c1 = Q(e.x + 6, y0, 132 + bob), z = b[2], X1 = (e.A[0] + e.B[0]) / 2, Y1 = (e.A[1] + e.B[1]) / 2, r1 = Q(e.x + 42, y0, 40 + bob); ctx.beginPath(); for (const v of [-9, 0, 9]) { ctx.moveTo(X1 + v * z * 0.6, Y1 + 8 * z); ctx.lineTo(r1[0] + v * z, r1[1] - (v ? 0 : 3 * z)); } line(ctx, TINK, 8 * z); line(ctx, '#F0BC5A', 4.6 * z);
      ctx.beginPath(); ctx.moveTo(X1, Y1 + 14 * z); ctx.quadraticCurveTo(b[0], b[1], c1[0], c1[1]); ctx.quadraticCurveTo(c1[0] + 13 * z, c1[1] - 11 * z, c1[0] + 17 * z, c1[1] + 6 * z); line(ctx, TINK, 13 * z); line(ctx, RIM, 8.4 * z);
      if (q && q.touch > 0 && s._tch !== q.touch) { s._tch = q.touch; s._tcAt = t; } const u = (t - num(s._tcAt, -9)) / 0.2; if (u >= 0 && u < 1 && !s.reduced) { ctx.save(); ctx.translate(r1[0], r1[1] - 6 * z); ctx.globalAlpha *= 1 - u * u; ctx.beginPath(); K.star(ctx, 0, 0, (30 + 26 * u) * z, 12 * z, 9, 0.2 + t); ctx.closePath(); inked(ctx, '#FFF0B8', 4 * z); ctx.restore(); }
    }
    const stroke = (T * 0.5) % 1, pull = sin(stroke * TAU);
    for (let i = 4; i >= 0; i--) for (const sd of [-1, 1]) { const u = 0.16 + i * 0.16; if (!on(u)) continue; const p = sec(u), I = sd < 0 ? p.a : p.b, J = sd < 0 ? p.A : p.B, h0 = mid(I, J, 0.62), lift = Math.max(0, cos(stroke * TAU + i * 0.3)), bl = Q(p.x + 26 * sin(stroke * TAU + i * 0.3) + 8, y0 + sd * (p.w + 38), 10 + 20 * lift), md = [lerp(h0[0], bl[0], 0.5), lerp(h0[1], bl[1], 0.5)], z = J[2]; ctx.beginPath(); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(bl[0], bl[1]); line(ctx, TINK, 6.4 * z); line(ctx, '#C98F4E', 3.4 * z); ctx.beginPath(); ctx.moveTo(md[0], md[1]); ctx.lineTo(bl[0], bl[1]); line(ctx, TINK, 12 * z); line(ctx, '#E9C88E', 8.4 * z); }
    for (const [u, sd, hat] of [[0.86, -0.36, 0], [0.86, 0.36, 1], [0.66, -0.62, 1], [0.66, 0.62, 0], [0.2, -0.86, 2], [0.2, 0.86, 1]]) { if (!on(u)) continue; const p = sec(u), g = Q(p.x + 4 * pull, y0 + sd * p.w * 0.86, 30 + bob); rower(ctx, g[0], g[1], g[2] * 0.92, 0.13 * pull * (sd < 0 ? 1 : -1), hat); }
    ctx.beginPath(); for (const I of ['A', 'B']) P.forEach((p, i) => (i ? ctx.lineTo(p[I][0], p[I][1]) : ctx.moveTo(p[I][0], p[I][1]))); line(ctx, TINK, 11 * k); line(ctx, RIM, 6.6 * k); line(ctx, '#F2C88A', 1.8 * k);
    if (lo <= 0) {   // the stern: round, with the red stripe, and two of her feathers left and right of you
      const p = sec(0), z = p.A[2], l = Q(p.x, y0 - p.w * 0.6, 20 + bob), r = Q(p.x, y0 + p.w * 0.6, 20 + bob), board = () => { ctx.beginPath(); ctx.moveTo(p.A[0], p.A[1]); ctx.quadraticCurveTo((p.A[0] + p.B[0]) / 2, (p.A[1] + p.B[1]) / 2 + 9 * z, p.B[0], p.B[1]); ctx.quadraticCurveTo(p.B[0] + 3 * z, lerp(p.B[1], r[1], 0.7), r[0], r[1]); ctx.quadraticCurveTo((l[0] + r[0]) / 2, l[1] + 10 * z, l[0], l[1]); ctx.quadraticCurveTo(p.A[0] - 3 * z, lerp(p.A[1], l[1], 0.7), p.A[0], p.A[1]); ctx.closePath(); };
      board(); inked(ctx, HULL, lw * 1.2); ctx.save(); board(); ctx.clip(); ctx.beginPath(); for (const [v, o] of [[0.62, 0], [0.86, 0]]) { ctx.moveTo(lerp(p.A[0], l[0], v) - 9, lerp(p.A[1], l[1], v)); ctx.quadraticCurveTo((p.A[0] + p.B[0]) / 2, lerp(p.A[1], l[1], v) + 11 * z + o, lerp(p.B[0], r[0], v) + 9, lerp(p.B[1], r[1], v)); } line(ctx, dk(HULL, 0.45), 2 * z); ctx.beginPath(); ctx.moveTo(lerp(p.A[0], l[0], 0.3) - 9, lerp(p.A[1], l[1], 0.3)); ctx.quadraticCurveTo((p.A[0] + p.B[0]) / 2, lerp(p.A[1], l[1], 0.3) + 11 * z, lerp(p.B[0], r[0], 0.3) + 9, lerp(p.B[1], r[1], 0.3)); line(ctx, '#C9553F', 6.4 * z); ctx.restore();
      ctx.beginPath(); ctx.moveTo(p.A[0], p.A[1]); ctx.quadraticCurveTo((p.A[0] + p.B[0]) / 2, (p.A[1] + p.B[1]) / 2 + 9 * z, p.B[0], p.B[1]); line(ctx, TINK, 11 * z); line(ctx, RIM, 6.6 * z); line(ctx, '#F2C88A', 1.8 * z);
      for (const sd of [-1, 1]) { const g = sd < 0 ? p.A : p.B, sw = 2 * sin(t * 9 + sd) * z; ctx.beginPath(); ctx.moveTo(g[0], g[1] + 2 * z); ctx.quadraticCurveTo(g[0] + sd * 12 * z, g[1] - 14 * z, g[0] + sd * 5 * z + sw, g[1] - 32 * z); line(ctx, TINK, 11 * z); line(ctx, BR, 6.6 * z); }
    }
    ctx.restore();
  }
  /** A rower from behind: head with cap, band or curls, broad back; lean = how far he lies in the stroke. */
  function rower(ctx, x, y, z, lean, hat) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.scale(z, z); ctx.beginPath(); ctx.moveTo(-11, 2); ctx.quadraticCurveTo(-12, -17, 0, -17); ctx.quadraticCurveTo(12, -17, 11, 2); ctx.closePath(); inked(ctx, '#EADFC4', 4); ctx.beginPath(); circ(ctx, 0, -23, 7.6); inked(ctx, SKINS[hat], 4);
    if (hat === 0) { ctx.beginPath(); ctx.moveTo(-8.4, -22); ctx.quadraticCurveTo(-8, -33, 0, -33); ctx.quadraticCurveTo(8, -33, 8.4, -22); ctx.closePath(); inked(ctx, '#C9A24A', 3.6); ctx.beginPath(); ctx.moveTo(-1, -32); ctx.quadraticCurveTo(3, -41, 11, -38); ctx.quadraticCurveTo(6, -35, 4, -31); ctx.closePath(); inked(ctx, '#7C6A9A', 3); }
    else { ctx.beginPath(); ctx.arc(0, -24.6, 8, PI * 0.92, PI * 2.08); ctx.closePath(); inked(ctx, hat === 1 ? '#B5672E' : '#2A1E1A', 3.6); ctx.beginPath(); ctx.moveTo(-8, -24); ctx.lineTo(8, -24); line(ctx, '#F3E7CC', 2.4); }
    ctx.restore();
  }

  /* ============================================================ from behind: once he runs for you */
  function headBehind(c, D, P) {
    const sw = sin((P.ph || 0) * TAU + 0.9) * 1.3, H = D.hair;
    c.save(); c.scale(-1, 1); hairTail(c, H, -sw); c.restore();
    toon(c, (cc) => { cc.moveTo(-11.6, -58); cc.quadraticCurveTo(-14.4, -75.8, 0, -75.8); cc.quadraticCurveTo(14.4, -75.8, 11.6, -58); cc.quadraticCurveTo(9.6, -52, 5 + sw * 0.4, -50.6); cc.lineTo(1.6, -53); cc.lineTo(-2.4 + sw * 0.4, -50); cc.lineTo(-5, -53); cc.quadraticCurveTo(-10, -53, -11.6, -58); cc.closePath(); }, H, { sh: 1.8, hl: [-4.4, -72, 3, 1.3, -0.3] });
    toon(c, (cc) => { cc.moveTo(-12.2, -66); cc.quadraticCurveTo(0, -62.6, 12.2, -66); cc.lineTo(12.2, -69); cc.quadraticCurveTo(0, -65.6, -12.2, -69); cc.closePath(); }, D.belt, { sh: 0, lw: 1.3 }); tInkLine(c, (cc) => { cc.moveTo(0.4, -64); cc.lineTo(3.4 + sw, -58.6); cc.moveTo(-0.4, -64); cc.lineTo(-2.4 + sw, -57.6); }, D.belt, 1.5);
  }
  /** The ram's head from behind: two horns and a ball of wool between them. */
  function ramBehind(c) {
    for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 6, 0.4); cc.quadraticCurveTo(sd * 13, 1.2, sd * 15.6, 7.4); cc.quadraticCurveTo(sd * 9, 8, sd * 6, 4.4); cc.closePath(); }, '#E8A23A', { sh: 0.8, lw: 1.6 });
    toon(c, (cc) => scallop(cc, [[-8.4, 2], [-8.6, -7], [0, -11.4], [8.6, -7], [8.4, 2], [5, 9.4], [-5, 9.4]], 4.6, 1.2), GOLD, { sh: 1.8 }); for (const sd of [-1, 1]) ramHorn(c, sd * 10, -3, 0.95, sd, HORN); if (!K.TV.far) woolCurls(c, [[-3, -5], [3, -6], [0, 0], [-3.4, 4.4], [3.6, 4]], 1.6);
  }
  /** The whole golden fleece over his back: four legs with their hooves, the tail, the ram's head on his left shoulder. */
  function fromBehind(c, D, P) {
    if (P.closeup) return; const ph = (P.ph || 0) * TAU, sw = sin(ph) * 1.8, sw2 = sin(ph - 0.8) * 1.6, f = clamp(P.flare || 0, 0, 1), up = 6 + 7 * f;
    const S = [[-13, -51], [0, -54], [13, -51], [17.4, -41], [19.4, -30], [21 + sw, -17 - up], [13 + sw, -13 - up], [7.4 + sw * 0.8, -16 - up], [1 + sw, -8.6 - up], [-5.4 + sw * 0.8, -16 - up], [-12 + sw2, -13 - up], [-20.4 + sw2, -17 - up], [-19.4, -30], [-17.4, -41]];
    const leg = (x, y, a, l) => { const ex = x + cos(a) * l, ey = y + sin(a) * l; tLimb(c, [x, y, ex, ey], 4.6, GOLD); toon(c, (cc) => { cc.save(); cc.translate(ex, ey); cc.rotate(a); cc.rect(-1.4, -3, 5.4, 6); cc.restore(); }, HOOF, { sh: 0.6, lw: 1.5 }); };
    leg(18 + sw, -18 - up, 0.95 + sw * 0.06 - f * 0.5, 6.4); leg(-18 + sw2, -18 - up, PI - 0.95 + sw2 * 0.06 + f * 0.5, 6.4);
    toon(c, (cc) => scallop(cc, S, 6.4, 1.7), GOLD, { sh: 4 }); if (!K.TV.far) clipTo(c, (cc) => scallop(cc, S, 6.4, 1.7), () => { woolCurls(c, [[-8, -44], [3, -46], [11, -41], [-12, -33], [-2, -36], [7, -33], [14 + sw * 0.4, -26], [-6 + sw * 0.4, -26], [3 + sw * 0.5, -23], [-15 + sw2 * 0.6, -22], [11 + sw * 0.8, -17], [1 + sw * 0.9, -14]], 2.1); tLine(c, (cc) => { cc.moveTo(0, -52); cc.quadraticCurveTo(1.4, -36, 1 + sw * 0.8, -14); }, GOLD_D, 1); });
    toon(c, (cc) => { circ(cc, 1.4 + sw * 1.1, -8.4 - up, 3); }, GOLD_L, { sh: 0.8, lw: 1.6 });                                                       // the tail
    if (!P.noRam) { c.save(); c.translate(-20, -57 + sw * 0.4); c.rotate(-0.12); c.scale(0.8, 0.8); ramBehind(c); c.restore(); }
    if (P.slung && !P.ghost) { rope(c, [[-10, -47], [4, -36], [12, -24]], 2.4, ROPE, 1.4); c.save(); c.translate(-3, -41); c.rotate(1.05); c.scale(0.72, 0.72); stoneAnchor(c); c.restore(); }
  }

  // MORE
  K.JA = { dove, ropeTo, clods, hullPieces: { farPart, deckPart, sailPart, nearPart, oarPart, iconLegs, MAST, OARS }, stoneAnchor, rope, liveRope, inked, line, discs, wool, ramHead, bareFoot, streak, unmap, onCanvas, GOLD, GOLD_L, GOLD_D, ROPE };
  void mtDust; void RIG; void MOUNTS; void KILL_X; void seg; void hash; void polyg; void NONE;
})(window.G);

/* ======================================================================== art_odysseus ======================================================================== */
/* ODYSSEUS and the WOODEN HORSE (Ocean): the beggar with the bag of winds on foot, the king with the great bow once the rags are off, the horse of tarred planks on four crooked wheels; his shots,
 * the two winds, the twelve axes, the finisher with the toy horse, the joining, the ultimate and he himself from behind. Drawn after the approved picture (rivals_concept/concept_o2.js); what stands
 * there still, moves here. The king is a row of his own (odysseus_king): only the horse's draw puts him in the saddle. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X) return;
  const { TOON, FT, FT_PIECE, SDM, RIG, MOUNTS, KILL_X, toon, tLine, tInkLine, tLimb, ell, circ, dk, mix, TINK, TAU, lerp, clamp, num, ease, seg, fract, hash, ftPut, mtDust } = K, PI = Math.PI, sin = Math.sin, cos = Math.cos, NONE = {};

  /* ============================================================ the pen (from the approved picture) */
  function polyg(cc, pts) { pts.forEach((p, i) => (i ? cc.lineTo(p[0], p[1]) : cc.moveTo(p[0], p[1]))); cc.closePath(); }
  /** A smooth closed shape through points. */
  function blob(cc, pts) { const N = pts.length; cc.moveTo((pts[N - 1][0] + pts[0][0]) / 2, (pts[N - 1][1] + pts[0][1]) / 2); for (let i = 0; i < N; i++) { const p = pts[i], q = pts[(i + 1) % N]; cc.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } cc.closePath(); }
  function clipTo(c, path, fn) { c.save(); c.beginPath(); path(c); c.clip(); fn(); c.restore(); }
  /** A lock of hair, a loose end of cloth: from (x, y) to a tip, w wide at the root, bent by b. */
  function lock(cc, x, y, tx, ty, w, b) { const dx = tx - x, dy = ty - y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = (x + tx) / 2, my = (y + ty) / 2; cc.moveTo(x + nx * w / 2, y + ny * w / 2); cc.quadraticCurveTo(mx + nx * (b + w * 0.55), my + ny * (b + w * 0.55), tx, ty); cc.quadraticCurveTo(mx + nx * (b - w * 0.45), my + ny * (b - w * 0.45), x - nx * w / 2, y - ny * w / 2); cc.closePath(); }
  /** A rope along points, w thick, with its twist. */
  function rope(c, pts, w, col, lw) {
    const n = Math.max(6, Math.round(pts.length * 5)), L = K.along(pts, n * 2); c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); L.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.strokeStyle = TINK; c.lineWidth = w + (lw || 1.7) * 2; c.stroke(); c.strokeStyle = K.tc(col); c.lineWidth = w; c.stroke();
    let d = 0; for (let i = 1; i < L.length; i++) d += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    const M = K.along(pts, Math.max(4, Math.round(d / (w * 1.25)))); c.beginPath(); for (let i = 1; i < M.length - 1; i++) { const [x, y, a] = M[i], ca = cos(a), sa = sin(a), u = w * 0.34, v = w * 0.42; c.moveTo(x - ca * u + sa * v, y - sa * u - ca * v); c.lineTo(x + ca * u - sa * v, y + sa * u + ca * v); }
    c.strokeStyle = K.tc(dk(col, 0.36)); c.lineWidth = Math.max(0.6, w * 0.26); c.stroke(); c.restore();
  }
  const line = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  const inked = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = TINK; c.lineWidth = lw; c.stroke(); c.fillStyle = col; c.fill(); };
  /** Round sand, clouds, foam: L = [x, y, r, ...]. The ink is the same discs g larger, filled: it looks like an outline and costs a quarter of one. */
  function discs(ctx, L, col, g) { for (const [c, w] of [[TINK, g], [col, 0]]) { ctx.beginPath(); for (let i = 0; i < L.length; i += 3) { const r = L[i + 2] + w; if (L[i + 2] < 0.4) continue; ctx.moveTo(L[i] + r, L[i + 1]); ctx.arc(L[i], L[i + 1], r, 0, TAU); } ctx.fillStyle = c; ctx.fill(); } }
  const toC = (ctx, x, y) => { const m = ctx.getTransform(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f, Math.hypot(m.a, m.b)]; };
  const toL = (ctx, X0, Y0) => { const m = ctx.getTransform(), d = m.a * m.d - m.b * m.c || 1, x = X0 - m.e, y = Y0 - m.f; return [(m.d * x - m.c * y) / d, (m.a * y - m.b * x) / d]; };
  const mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };
  const e01 = (s) => clamp(num(s.telegraph, 0), 0, 1);
  /** A wind-up that goes on through the whole warning: from pose a to pose b (b says only what changes). */
  const drawn = (a, b) => (s) => { const e = e01(s), o = Object.assign({}, a); for (const k in b) o[k] = lerp(num(a[k], 0), b[k], e); return o; };
  /** What a picture that is put with ftPut needs to know when no figure is being drawn (shots, effects). */
  const PEN = {}; const pen = (ctx, k) => { PEN.ps = (K.pxScale(ctx) || 1) * (k || 1); PEN.far = false; PEN.b = K.hob ? K.hob(clamp(PEN.ps, 0.25, 4)) : 1; PEN.mode = 'n'; PEN.flash = 0; PEN.ps = K.pxScale(ctx) || 1; return PEN; };

  const FELT = '#E6D8B8', CHAR = '#4C505C', RAG = '#6E7486', RAG_D = '#51566A', BURLAP = '#C9A468', GREY = '#756A66', SKIN = '#C08A62', LINEN = '#D9CDB2', HEMP = '#D9BE86', SAND = '#F1E5C8', SAND_D = '#D9BF93';

  /* ============================================================ the pieces he carries, each one picture */
  /** Scraps sewn on: [[x, y, w, h, turn, colour], …] with their stitches. */
  function patches(c, L, k) {
    for (const [x, y, w, h, a, col] of L) { c.save(); c.translate(x, y); c.rotate(a); toon(c, (cc) => { cc.moveTo(-w / 2, -h / 2 + 0.4); cc.lineTo(w / 2 - 0.6, -h / 2); cc.lineTo(w / 2, h / 2 - 0.5); cc.lineTo(-w / 2 + 0.7, h / 2); cc.closePath(); }, col, { sh: 0, lw: 1.1 * (k || 1) });
      tLine(c, (cc) => { for (const u of [-0.28, 0.1, 0.4]) { cc.moveTo(w * u, -h / 2 - 1.3); cc.lineTo(w * u + 0.5, -h / 2 + 1.3); cc.moveTo(w * u, h / 2 - 1.3); cc.lineTo(w * u - 0.5, h / 2 + 1.3); } for (const u of [-0.15, 0.25]) { cc.moveTo(-w / 2 - 1.2, h * u); cc.lineTo(-w / 2 + 1.2, h * u + 0.5); cc.moveTo(w / 2 - 1.2, h * u); cc.lineTo(w / 2 + 1.2, h * u + 0.5); } }, '#EFE4C8', 0.95 * (k || 1)); c.restore(); }
  }
  function windCurl(c, x, y, a, l, sd, col) { c.save(); c.translate(x, y); c.rotate(a); c.scale(1, sd); tInkLine(c, (cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(l * 0.35, -l * 0.22, l * 0.6, l * 0.16, l * 0.86, -l * 0.08); cc.bezierCurveTo(l * 1.12, -l * 0.34, l * 0.86, -l * 0.62, l * 0.68, -l * 0.42); cc.quadraticCurveTo(l * 0.6, -l * 0.3, l * 0.74, -l * 0.24); }, col || '#E6F2F6', 2.1); c.restore(); }
  const SACK = [[-9, -33], [2, -36], [13, -31], [22, -23], [27, -9], [25, 5], [27, 17], [20, 29], [7, 33.5], [-6, 31], [-17, 33], [-25, 24], [-26, 9], [-22, -3], [-24, -15], [-18, -26]];
  /** The bag of winds round (0, 0); open: its mouth stands open towards us at the top. */
  function sackPic(c, open) {
    toon(c, (cc) => blob(cc, SACK), BURLAP, { sh: 6, hl: open ? null : [-10, -24, 4.4, 2.2, -0.6] });
    clipTo(c, (cc) => blob(cc, SACK), () => {
      tLine(c, (cc) => { cc.moveTo(23, 3); cc.quadraticCurveTo(12, 7, 6, 1); cc.moveTo(-23, -5); cc.quadraticCurveTo(-13, -1, -8, -8); cc.moveTo(-6, 30); cc.quadraticCurveTo(-4, 20, -10, 14); cc.moveTo(4, -33); cc.quadraticCurveTo(1, -24, 7, -16); }, dk(BURLAP, 0.34), 1.7);
      tLine(c, (cc) => { for (const [u, v] of [[-2, 8], [1, 12], [-3, 17], [14, -6], [17, -2]]) { cc.moveTo(u - 1.2, v); cc.lineTo(u + 1.4, v - 1); } }, dk(BURLAP, 0.24), 1.1);
    });
    patches(c, [[14, 18, 12, 10.6, 0.2, '#7F8F78'], [13, -11, 9, 8, -0.24, '#A8705A']], 1.15);
    if (open) { toon(c, (cc) => blob(cc, [[-17, -30], [-8, -38], [6, -39], [17, -31], [13, -24], [2, -21], [-12, -23]]), mix(BURLAP, '#FFFFFF', 0.16), { sh: 0, lw: 2.2 }); toon(c, (cc) => ell(cc, 0, -30.4, 11.4, 5.4, 0), '#3E2E2C', { sh: 0, lw: 1.8 }); }
  }
  /** The twisted neck of the sack: out of the sack, over the shoulder, through the fist, a loose tuft behind it. */
  function sackNeck(c, pts) {
    const L = K.along(pts, 16), W = (i) => (i < 12 ? 9 - i * 0.44 : 3.7 + (i - 12) * 0.9), l = [], r = []; L.forEach((q, i) => { const w = W(i); l.push([q[0] + sin(q[2]) * w, q[1] - cos(q[2]) * w]); r.push([q[0] - sin(q[2]) * w, q[1] + cos(q[2]) * w]); });
    const path = (cc, open) => { l.forEach((q, i) => (i ? cc.lineTo(q[0], q[1]) : cc.moveTo(q[0], q[1]))); const e = L[16], f = L[15]; cc.lineTo((l[16][0] + e[0]) / 2 + (e[0] - f[0]) * 1.2, (l[16][1] + e[1]) / 2 + (e[1] - f[1]) * 1.2); cc.lineTo(e[0], e[1]); cc.lineTo((r[16][0] + e[0]) / 2 + (e[0] - f[0]) * 1.3, (r[16][1] + e[1]) / 2 + (e[1] - f[1]) * 1.3); for (let i = 16; i >= 0; i--) cc.lineTo(r[i][0], r[i][1]); if (!open) cc.closePath(); };
    toon(c, (cc) => path(cc), BURLAP, { sh: 2.4, lw: 0 }); c.beginPath(); path(c, true); c.strokeStyle = TINK; c.lineWidth = 2.4; c.stroke();
    tLine(c, (cc) => { for (const k of [-0.4, 0.3]) { L.forEach((q, i) => { if (i < 3 || i > 12) return; const w = W(i) * (k + (i - 3) * 0.05), x = q[0] - sin(q[2]) * w, y = q[1] + cos(q[2]) * w; if (i === 3) cc.moveTo(x, y); else cc.lineTo(x, y); }); } }, dk(BURLAP, 0.34), 1.3);
  }
  /** The olive stake; (0, 0) = the hand, along +x to the glowing point. */
  function hotStake(c, b0) {
    toon(c, (cc) => { cc.moveTo(-b0, -2.4); cc.quadraticCurveTo(-14, -3.4, 6, -2.8); cc.lineTo(28, -3.4); cc.quadraticCurveTo(36, -2.2, 43, 0.2); cc.quadraticCurveTo(36, 2.6, 28, 3.4); cc.lineTo(4, 3); cc.quadraticCurveTo(-14, 2.2, -b0, 2.8); cc.closePath(); }, '#8A5E38', { sh: 1.4, lw: 2.2 });
    tLine(c, (cc) => { cc.moveTo(-b0 + 5, 0.4); cc.lineTo(-b0 + 13, 0.2); cc.moveTo(8, -0.8); cc.lineTo(18, -1); }, '#56381F', 1.1);
    toon(c, (cc) => { cc.moveTo(12, -3); cc.lineTo(9, -7); cc.lineTo(16, -3.2); cc.closePath(); }, '#7A5232', { sh: 0, lw: 1.5 });
    toon(c, (cc) => { cc.moveTo(27, -3.4); cc.lineTo(29.5, -1.4); cc.lineTo(28, 0.4); cc.lineTo(30, 1.8); cc.lineTo(27.6, 3.4); cc.quadraticCurveTo(36, 2.8, 43, 0.2); cc.quadraticCurveTo(36, -2.4, 27, -3.4); cc.closePath(); }, '#FF8A2E', { sh: 0, lw: 1.9 });
    toon(c, (cc) => { cc.moveTo(33, -1); cc.quadraticCurveTo(38, -1, 41, 0.2); cc.quadraticCurveTo(38, 1.4, 33, 1.2); cc.closePath(); }, '#FFE08A', { sh: 0, lw: 0 });
  }
  /** Both limbs of the great bow; the string is live. (0, 0) = the grip, +x = where it shoots. */
  const TIPX = -17, TIPY = 47.5;
  function bowPic(c) {
    for (const sd of [-1, 1]) {
      const L = K.along([[0.5, sd], [2.4, sd * 10], [-3, sd * 24], [-13, sd * 36], [-17.6, sd * 43], [-14.6, sd * 49.5]], 16);
      K.band(c, L.map((q, i) => [q[0], q[1], i < 4 ? 2.2 + i * 0.36 : 3.4 - (i - 4) * 0.17]), '#A35E2C', { lw: 2.2, belly: '#D89A5A', off: sd > 0 ? 0.3 : -0.3, w: 0.26 });
      for (const i of [5, 11]) { const q = L[i]; c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); toon(c, (cc) => cc.rect(-1.5, -3.7, 3, 7.4), '#F3E7CC', { sh: 0, lw: 1.2 }); c.restore(); }
      toon(c, (cc) => circ(cc, L[16][0], L[16][1], 2.1), '#E8B84A', { sh: 0, lw: 1.4 });
    }
    toon(c, (cc) => cc.roundRect(-2.6, -5.6, 5, 11.2, 1.6), '#7A2F2A', { sh: 0.8, lw: 1.5 });
  }
  function arrowPic(c) { tInkLine(c, (cc) => { cc.moveTo(-26, 0); cc.lineTo(4, 0); }, '#E9C88E', 1.9); toon(c, (cc) => { cc.moveTo(-27, 0); cc.lineTo(-30, -4); cc.lineTo(-23, -3.6); cc.lineTo(-19, 0); cc.lineTo(-23, 3.6); cc.lineTo(-30, 4); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.3 }); toon(c, (cc) => { cc.moveTo(3, -1.8); cc.lineTo(0.6, -5); cc.lineTo(15, 0); cc.lineTo(0.6, 5); cc.lineTo(3, 1.8); cc.closePath(); }, '#FFE27A', { sh: 0, lw: 1.8 }); }
  /** An oar from the hand (0, 0) to its blade at +x. */
  function oarPic(c) { toon(c, (cc) => { cc.moveTo(-24, -2); cc.lineTo(36, -2.2); cc.lineTo(36, 2.2); cc.lineTo(-24, 2); cc.closePath(); }, '#A87046', { sh: 1, lw: 2 }); toon(c, (cc) => { cc.moveTo(33, -2.4); cc.quadraticCurveTo(38, -8.6, 50, -8.4); cc.quadraticCurveTo(66, -8, 69, -3); cc.quadraticCurveTo(70, 0, 69, 3); cc.quadraticCurveTo(66, 8, 50, 8.4); cc.quadraticCurveTo(38, 8.6, 33, 2.4); cc.closePath(); }, '#C08A58', { sh: 2.2, lw: 2.2 }); tLine(c, (cc) => { cc.moveTo(38, 0); cc.lineTo(62, 0); cc.moveTo(47, -4.6); cc.lineTo(60, -4.4); }, dk('#C08A58', 0.34), 1.3); toon(c, (cc) => { cc.rect(29, -3, 3, 6); cc.rect(-24, -2.8, 4, 5.6); }, '#7A2F2A', { sh: 0, lw: 1.3 }); }
  /** The cloak of the king, blown to the right; f = one of eight pictures of its wave. */
  function kingCloak(c, f) {
    const a = f / 8 * TAU, w = (k) => 3.2 * sin(a - k), S = [[-10, -52], [10, -52], [22, -46 + w(0.4) * 0.4], [36, -47 + w(1)], [51 + w(2) * 0.5, -40 + w(1.8) * 1.4], [45, -32 + w(2)], [50 + w(2.6) * 0.6, -22 + w(2.6) * 1.2], [40, -20 + w(2.4)], [38 + w(3) * 0.6, -10 + w(3)], [27, -15 + w(2.8) * 0.7], [18 + w(3.2) * 0.5, -8 + w(3) * 0.5], [6, -14], [-6, -12], [-14, -26], [-15, -42]];
    toon(c, (cc) => blob(cc, S), CHAR, { sh: 4 }); clipTo(c, (cc) => blob(cc, S), () => { tLine(c, (cc) => { cc.moveTo(8, -46); cc.quadraticCurveTo(26, -42 + w(0.8), 47, -38 + w(1.8)); cc.moveTo(8, -40); cc.quadraticCurveTo(24, -32 + w(1.2), 46, -26 + w(2.4)); cc.moveTo(8, -32); cc.quadraticCurveTo(18, -22 + w(1.6), 34, -14 + w(3)); }, dk(CHAR, 0.34), 1.7); });
  }
  /** His cap alone, for what flies off and for the pictures from behind. */
  /** SPEED, for the arms that are drawn live in every frame: a sleeve down to share u of the upper arm and rings round the arm, as filled shapes (a stroke costs several times a fill). B = [[x, y, angle, half length, half width, colour], ...] */
  function liveArm(c, g, w, col, u, fat, B) {
    const x = lerp(g.sx, g.ex, u), y = lerp(g.sy, g.ey, u), a = Math.atan2(g.ey - g.sy, g.ex - g.sx), sleeve = (cc, h) => { cc.arc(g.sx, g.sy, h, a + Math.PI / 2, a + Math.PI * 1.5); cc.arc(x, y, h, a - Math.PI / 2, a + Math.PI / 2); cc.closePath(); }, h = (w + fat) / 2, O = { sh: 0, lw: 0 };
    const ring = (cc, b, k) => { const cs = Math.cos(b[2]), sn = Math.sin(b[2]), l = b[3] + k, t = b[4] + k; cc.moveTo(b[0] - cs * l + sn * t, b[1] - sn * l - cs * t); cc.lineTo(b[0] + cs * l + sn * t, b[1] + sn * l - cs * t); cc.lineTo(b[0] + cs * l - sn * t, b[1] + sn * l + cs * t); cc.lineTo(b[0] - cs * l - sn * t, b[1] - sn * l + cs * t); cc.closePath(); };
    toon(c, (cc) => sleeve(cc, h + 2.6), TINK, O); toon(c, (cc) => sleeve(cc, h), col, O); c.beginPath(); for (const b of B) ring(c, b, 0.9); c.fillStyle = TINK; c.fill(); for (const b of B) toon(c, (cc) => ring(cc, b, -0.7), b[5], O);
  }
  Object.assign(FT_PIECE, {
    od_sack: [{ x0: -30, y0: -40, w: 60, h: 77 }, (c) => sackPic(c, false)], od_sacko: [{ x0: -30, y0: -43, w: 60, h: 80 }, (c) => sackPic(c, true)],
    od_neck: [{ x0: -10, y0: -40, w: 42, h: 56 }, (c) => sackNeck(c, [[20.6, -26.4], [12.6, -20.9], [5.6, -12.9], [0, 0], [-3.6, 8.6]])],
    od_curl: [{ x0: -4, y0: -14, w: 26, h: 24 }, (c) => windCurl(c, 0, 0, 0, 15, 1)],
    od_stake: [{ x0: -26, y0: -9, w: 72, h: 16 }, (c) => hotStake(c, 21)], od_pole: [{ x0: -44, y0: -9, w: 90, h: 16 }, (c) => hotStake(c, 40)], od_bow: [{ x0: -23, y0: -55, w: 32, h: 110 }, bowPic], od_arrow: [{ x0: -33, y0: -7, w: 51, h: 14 }, arrowPic], od_oar: [{ x0: -27, y0: -11, w: 99, h: 22 }, oarPic],
    od_smoke: [{ x0: -8, y0: -26, w: 20, h: 30 }, (c) => tInkLine(c, (cc) => { cc.moveTo(0.6, 0); cc.bezierCurveTo(-4.4, -5, 5.4, -8, 1, -13); cc.bezierCurveTo(-3, -18, 6, -21, 7.4, -17.4); }, '#E4E0EA', 2.4)],
    od_leaf: [{ x0: -6, y0: -4, w: 12, h: 8 }, (c) => { toon(c, (cc) => { cc.moveTo(-5, 0); cc.quadraticCurveTo(0, -4.4, 5, 0); cc.quadraticCurveTo(0, 4.4, -5, 0); cc.closePath(); }, '#7F9A5A', { sh: 0, lw: 1.3 }); tLine(c, (cc) => { cc.moveTo(-4, 0); cc.lineTo(3, 0); }, '#4F6636', 0.9); }]
  });
  for (let f = 0; f < 8; f++) FT_PIECE['od_cloak' + f] = [{ x0: -18, y0: -57, w: 75, h: 55 }, (c) => kingCloak(c, f)];

  /* ============================================================ his two rows: the beggar, the king */
  /** Body and skirt that the wind moves. o: {hem, hw: half width of the hem, wind: + = to the right, trim, rag: torn hem} */
  function tunic(c, D, P, bw, o) {
    const w = 8.4 * bw, hem = o.hem == null ? -14 : o.hem, hw = (o.hw || 13) * bw, wd = o.wind || 0, xl = -hw + wd * 0.55, xr = hw + wd, yl = hem + (o.dl || 0), yr = hem - Math.abs(wd) * 0.35 + (o.dr || 0), n = o.rag ? 6 : 4;
    toon(c, K.torsoPath(bw, -24, 9.4 * bw), D.cloth, { sh: 3, hl: [-5 * bw, -44, 3.2, 2] });
    const hemAt = (u) => [lerp(xl, xr, u), lerp(yl, yr, u) + sin(u * PI) * 2.6];
    const hemLine = (cc) => { for (let i = 1; i <= n; i++) { const u0 = (i - 1) / n, u1 = i / n, m = hemAt((u0 + u1) / 2), e = hemAt(u1); if (o.rag) { cc.lineTo(m[0] - 0.6, m[1] + (i % 2 ? 3.4 : 1.6)); cc.lineTo(e[0], e[1] - (i % 3 === 1 ? 2.8 : 0.8)); } else cc.quadraticCurveTo(m[0], m[1] + (i % 2 ? 3 : -0.6), e[0], e[1]); } };
    const skirt = (cc) => { cc.moveTo(-w - 0.3, -32); cc.quadraticCurveTo(-w - 1.4, -27, xl, yl); hemLine(cc); cc.quadraticCurveTo(w + 1.8 + wd * 0.25, -28, w + 0.3, -32); cc.closePath(); };
    toon(c, skirt, o.skirt || D.cloth, { sh: 2.6 });
    clipTo(c, skirt, () => {
      if (o.trim) { c.save(); c.translate(0, -2.6); tLine(c, (cc) => { const s = hemAt(0); cc.moveTo(s[0] - 1, s[1]); hemLine(cc); }, o.trim, 2.2); c.restore(); }
      tLine(c, (cc) => { for (const u of [0.2, 0.44, 0.7, 0.88]) { const e = hemAt(u); cc.moveTo(lerp(-w, w, u), -31); cc.quadraticCurveTo(lerp(-w, w, u) * 1.1, -24, e[0], e[1] - (o.trim ? 4 : -1)); } }, K.celOf(o.skirt || D.cloth), 1.3);
    });
    toon(c, (cc) => cc.roundRect(-w - 0.9, -35.2, 2 * w + 1.8, 4.6, 1.8), D.belt, { sh: 1, lw: 1.6 });
    toon(c, (cc) => { cc.moveTo(-4, -50.6); cc.lineTo(4, -50.6); cc.lineTo(0.4, -44.6); cc.closePath(); }, D.skin, { sh: 0, lw: 1.3 });
  }
  /** His face: heavy lids, a strong nose; wink: his left eye is shut (on the road always: he is up to something); shut: both. */
  function odyFace(c, D, P) {
    const ey = -60.4, shut = P.eyes === 'shut' || P.shut, wide = P.wide;
    for (const sd of [-1, 1]) {
      const x = sd * 4.4;
      if (shut) { tLine(c, (cc) => { cc.moveTo(x - 3.4, ey); cc.quadraticCurveTo(x, ey + 3, x + 3.4, ey); }, TINK, 1.8); continue; }
      if (sd > 0 && P.wink) { tLine(c, (cc) => { cc.moveTo(x - 3, ey + 0.4); cc.quadraticCurveTo(x + 0.4, ey + 3.2, x + 3.6, ey - 0.6); cc.moveTo(x + 3.2, ey + 1); cc.lineTo(x + 5, ey + 2); }, TINK, 1.8); continue; }
      const eye = (cc) => ell(cc, x, ey, 3.4, wide ? 4.3 : 3.8, 0); toon(c, eye, '#FFFFFF', { sh: 0, lw: 1.4 });
      clipTo(c, eye, () => { c.fillStyle = K.tc('#4A7A6E'); c.beginPath(); circ(c, x + 0.3 + (P.look || 0), ey + 0.8 + (P.lookY || 0), 2.4); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, x + 0.3 + (P.look || 0), ey + 0.9 + (P.lookY || 0), 1.35); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x - 0.6 + (P.look || 0), ey + (P.lookY || 0), 0.7); c.fill();
        if (!wide) { c.fillStyle = K.tc(D.skin); c.beginPath(); c.moveTo(x - 5, ey - 6); c.lineTo(x + 5, ey - 6); c.lineTo(x + 5, ey - (sd > 0 ? 2.6 : 0.6)); c.lineTo(x - 5, ey - (sd > 0 ? 0.6 : 2.6)); c.closePath(); c.fill(); } });
      if (!wide) tLine(c, (cc) => { cc.moveTo(x - 3.7, ey - (sd > 0 ? 1 : 2.2)); cc.lineTo(x + 3.7, ey - (sd > 0 ? 2.2 : 1)); }, TINK, 1.6);
    }
    toon(c, (cc) => { cc.moveTo(-1.4, -61); cc.quadraticCurveTo(-1, -58, -2.6, -55.8); cc.quadraticCurveTo(0, -53.8, 2.9, -55.6); cc.quadraticCurveTo(1.6, -58, 1.5, -61); }, mix(D.skin, '#C8553A', 0.16), { sh: 0, lw: 1.2 });
  }
  /** Beard, brows, moustache and the cap; the mouth follows the game's own (open, grit, o). */
  function odyHead(c, D, P) {
    const sw = sin(((P.ph || 0) - 0.12) * TAU), B = D.beard, king = D.king, o = { sh: 1.5, lw: 1.9 }, s = sw * 0.8, g = king ? 0 : 1, m = P.mouth;
    toon(c, (cc) => { cc.moveTo(-9.4, -64); cc.lineTo(-13.4, -66); cc.quadraticCurveTo(-15.4 - sw, -61, -13.4 - sw, -56.6); cc.lineTo(-11.4, -57); cc.quadraticCurveTo(-12.6, -53, -12 - sw * 0.4, -51); cc.lineTo(-8, -55); cc.closePath(); }, B, o);
    toon(c, (cc) => { cc.moveTo(9.4, -64); cc.lineTo(12.6, -66); cc.quadraticCurveTo(15, -61, 12.6, -57.4); cc.lineTo(11, -57.6); cc.quadraticCurveTo(12, -54, 10.4, -52); cc.lineTo(8, -55); cc.closePath(); }, B, o);
    toon(c, (cc) => { cc.moveTo(-10.4, -59.4); cc.quadraticCurveTo(-13.4, -51, -10 - s, -46.6); cc.lineTo(-7.6, -47.2); cc.quadraticCurveTo(-7.8, -44, -6.2 - s, -42.6 + g); cc.lineTo(-3.6, -44.4); cc.lineTo(-1.6 - s, -41.4 + g * 1.2); cc.lineTo(1, -43.8); cc.lineTo(3.6 - s, -42 + g); cc.lineTo(5.6, -45.4); cc.lineTo(8.4 - s, -45); cc.quadraticCurveTo(12.8, -51, 10.4, -59.4); cc.lineTo(8.4, -56.6); cc.quadraticCurveTo(4, -53.6, 0, -54.6); cc.quadraticCurveTo(-4, -53.6, -8.4, -56.6); cc.closePath(); }, B, { sh: 1.8, lw: 2 });
    tLine(c, (cc) => { cc.moveTo(-7.4, -52); cc.quadraticCurveTo(-7.8, -49, -6.6, -46.4); cc.moveTo(7.6, -52); cc.quadraticCurveTo(8, -49.6, 7, -47.4); }, mix(B, '#FFFFFF', 0.34), 1.4);
    if (m === 'open' || m === 'roar' || m === 'cry' || m === 'o') { const r = m === 'o' ? 2.6 : 3.6, h = m === 'o' ? 2.8 : 3.4; toon(c, (cc) => ell(cc, 0.6, -49.4, r, h, 0), '#5A1424', { sh: 0, lw: 1.5 }); if (m !== 'o') { c.fillStyle = '#FFFFFF'; c.beginPath(); c.rect(-1.8, -52.2, 4.8, 1.7); c.fill(); } }
    else if (m === 'grit') toon(c, (cc) => { cc.moveTo(-3.8, -51.4); cc.quadraticCurveTo(0.8, -50.4, 5.4, -51.8); cc.quadraticCurveTo(5, -47.6, 0.6, -47.2); cc.quadraticCurveTo(-3, -47.4, -3.8, -51.4); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.4 });
    else toon(c, (cc) => { cc.moveTo(-3, -51); cc.quadraticCurveTo(1.4, -48.6, 6.2, -52.6); cc.quadraticCurveTo(3.6, -46.8, 0, -47.6); cc.quadraticCurveTo(-2.4, -48.2, -3, -51); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.4 });   // a crooked grin
    toon(c, (cc) => { cc.moveTo(0, -54.8); cc.quadraticCurveTo(-4.6, -56.4, -8.6 - s, -50.4); cc.quadraticCurveTo(-3.4, -50.6, 0, -52.4); cc.quadraticCurveTo(3.6, -51.4, 9 - s * 0.6, -52.8); cc.quadraticCurveTo(4.8, -57, 0, -54.8); cc.closePath(); }, B, { sh: 0.6, lw: 1.6 });
    const up = P.wide || m === 'o' ? -2.4 : 0; for (const sd of [-1, 1]) toon(c, (cc) => { const u = sd > 0 && P.wink ? -1 : up; cc.moveTo(sd * 1.4, -63.4 + u); cc.quadraticCurveTo(sd * 5, -67.8 + u * 2, sd * 10, -65.8 + u * (up ? 1 : 2)); cc.quadraticCurveTo(sd * 6, -64.4 + u, sd * 1.8, -61.6 + u); cc.closePath(); }, B, { sh: 0, lw: 1.5 });
    if (!P.bare) capFront(c, king, sw);
  }
  /** The sailor's felt cap: a low cone, pushed to one side; the king's stands up and has a gold band. */
  function capFront(c, king, sw) {
    c.save(); c.translate(0, -66); c.rotate(king ? 0.03 : -0.05); c.translate(0, 66);
    const tx = king ? 1.4 : 13.4 + sw, ty = king ? -88.4 : -86.6, cap = (cc) => { cc.moveTo(-12.6, -65.4); cc.quadraticCurveTo(-13.6, -76, king ? -5.4 : -6, -82.6); if (king) { cc.quadraticCurveTo(-1.6, -85.6, tx, ty); cc.quadraticCurveTo(4, -87.6, 5, -84.6); } else { cc.quadraticCurveTo(-0.6, -89.6, tx - 5, ty - 1.6); cc.quadraticCurveTo(tx + 2.6, ty - 1, tx + 5, ty + 6.4); cc.quadraticCurveTo(tx + 5, ty + 9.6, tx + 2.2, ty + 8.4); cc.quadraticCurveTo(tx - 1, ty + 5, 8.8, -79.6); } cc.quadraticCurveTo(13.8, -75, 12.8, -65.6); cc.quadraticCurveTo(0, -71, -12.6, -65.4); cc.closePath(); };
    toon(c, cap, FELT, { sh: 3, hl: king ? [-6, -76.6, 2, 3.6, 0.6] : null });
    if (king) tLine(c, (cc) => { cc.moveTo(1.6, -84); cc.quadraticCurveTo(3.4, -78, 2.4, -71); }, dk(FELT, 0.24), 1.3);
    else { tLine(c, (cc) => { cc.moveTo(9.4, -83.4); cc.quadraticCurveTo(2.6, -84.4, 0.4, -79.2); cc.moveTo(8.8, -79.4); cc.quadraticCurveTo(6.6, -80.6, 4.4, -80); cc.moveTo(11, -72.4); cc.lineTo(9.6, -75.4); cc.moveTo(-9.4, -73); cc.lineTo(-7.8, -75.6); cc.moveTo(-6, -71.6); cc.lineTo(-4.8, -74); cc.moveTo(-3.4, -77.6); cc.lineTo(-1.8, -79.4); }, dk(FELT, 0.28), 1.3); patches(c, [[6.4, -75, 6, 5.6, 0.3, '#A8705A']]); }
    if (king) toon(c, (cc) => { cc.moveTo(-14, -64.2); cc.quadraticCurveTo(0, -70.4, 14, -64.4); cc.lineTo(13.6, -68.8); cc.quadraticCurveTo(0, -74.6, -13.6, -68.6); cc.closePath(); }, '#E8B84A', { sh: 0.9, lw: 1.7 });
    else { const E = [[-14.6, -65], [-10.6, -63.4], [-6.4, -66.2], [-1.6, -65], [3, -67.4], [7.6, -64.6], [11.4, -65.4], [15, -62.6], [15, -67.6], [11.4, -70.6], [6, -71], [1.4, -73.2], [-4, -71.4], [-9, -71.6], [-14, -69.4]]; toon(c, (cc) => blob(cc, E), mix(FELT, '#FFFFFF', 0.3), { sh: 1.2, lw: 1.8 }); tLine(c, (cc) => { for (const [u, v] of [[-10.6, -67.4], [-5, -69], [1, -70], [7, -68.4], [11.8, -67.2]]) { cc.moveTo(u - 0.9, v - 1.6); cc.lineTo(u + 0.7, v + 1.5); } }, dk(FELT, 0.42), 1.1); }
    c.restore();
  }
  function raggedCloak(c, sw) {
    const S = [[-9, -52], [9, -52], [15, -40], [18 + sw, -26], [15 + sw, -13], [11.4 + sw, -18], [8.6 + sw, -9.4], [4 + sw, -16], [-2 + sw, -8.4], [-6 + sw, -15], [-12.6 + sw, -8], [-15 + sw, -16], [-21.4 + sw, -12.4], [-20 + sw * 0.6, -27], [-15.6, -42]];
    toon(c, (cc) => polyg(cc, S), RAG_D, { sh: 3.4 }); tLine(c, (cc) => { cc.moveTo(-13, -40); cc.lineTo(-15.6 + sw, -20); cc.moveTo(12, -40); cc.lineTo(12 + sw, -22); }, dk(RAG_D, 0.35), 1.5);
  }
  /** From behind: the pointed cap down to the neck, grey hair under it, and the bag of winds over the whole back. */
  function odyBack(c, P) {
    const sw = sin((P.ph || 0) * TAU), s2 = sin((P.ph || 0) * TAU - 1.1);
    toon(c, (cc) => { cc.moveTo(-13, -44); cc.quadraticCurveTo(0, -53, 13, -44); cc.lineTo(14.6, -36); cc.lineTo(9, -40); cc.lineTo(3, -34.6); cc.lineTo(-4, -40); cc.lineTo(-10, -35); cc.lineTo(-14.6, -38); cc.closePath(); }, RAG, { sh: 1.8, lw: 2 });
    c.save(); c.translate(P.headDx || 0, -51); c.rotate(P.headTilt || 0); c.translate(0, 51 + num(P.headDrop, 0));
    toon(c, (cc) => { cc.moveTo(-12.4, -64); cc.quadraticCurveTo(-14 - sw * 0.4, -55, -9.6, -50.4); cc.lineTo(-6.6, -52); cc.lineTo(-3.6, -48.6); cc.lineTo(-0.6, -51.4); cc.lineTo(3, -48.4); cc.lineTo(6, -51.6); cc.lineTo(9.6, -50); cc.quadraticCurveTo(14 - sw * 0.4, -55, 12.4, -64); cc.closePath(); }, GREY, { sh: 1.6, lw: 2 });
    const tx = 10 + s2 * 1.6, ty = -90; toon(c, (cc) => { cc.moveTo(-14.4, -62.6); cc.quadraticCurveTo(-15, -76, -6, -83.4); cc.quadraticCurveTo(0, -90, tx - 4, ty); cc.quadraticCurveTo(tx + 3, ty + 1, tx + 5, ty + 7.6); cc.quadraticCurveTo(tx + 4, ty + 9.6, tx + 1, ty + 7.6); cc.quadraticCurveTo(tx - 1, ty + 7, 9.4, -80.4); cc.quadraticCurveTo(15, -74, 14.4, -62.6); cc.quadraticCurveTo(0, -57.4, -14.4, -62.6); cc.closePath(); }, FELT, { sh: 3 });
    tLine(c, (cc) => { cc.moveTo(8, -84); cc.quadraticCurveTo(1, -83, -0.6, -74); cc.moveTo(-8.4, -77); cc.lineTo(-7, -72); cc.moveTo(9, -76); cc.lineTo(7.4, -71); }, dk(FELT, 0.28), 1.3); patches(c, [[-3.4, -73, 6, 5.4, -0.2, '#A8705A']]);
    toon(c, (cc) => { cc.moveTo(-15.4, -61.4); cc.quadraticCurveTo(0, -55.6, 15.4, -61.4); cc.lineTo(15.2, -66.6); cc.quadraticCurveTo(0, -61.4, -15.2, -66.6); cc.closePath(); }, mix(FELT, '#FFFFFF', 0.3), { sh: 1, lw: 1.8 }); c.restore();
    const px = num(P.sackX, 0), py = num(P.sackY, 0); c.save(); c.translate(1.5 + px + s2 * 0.7, -30.4 + py + Math.abs(sw) * 0.8); c.rotate(0.06 + s2 * 0.05); c.scale(0.64, 0.64); windCurl(c, 14, -25, -0.6, 14, 1); windCurl(c, 20, -15, -0.1, 11, -1); toon(c, (cc) => { cc.moveTo(-6, -31); cc.quadraticCurveTo(-7, -40, -13, -46); cc.lineTo(-4, -47); cc.quadraticCurveTo(3, -40, 5, -32); cc.closePath(); }, BURLAP, { sh: 1, lw: 2.4 }); sackPic(c, false); c.restore();
  }
  const BEGGAR = {
    skin: SKIN, hair: '#77706A', beard: GREY, cloth: RAG, cloth2: '#E8DFC8', belt: '#7A2F2A', boot: '#5E4630', eye: '#4A3A2A', build: 1.0, h: 1.0, dress: 0, key: 'sailor_cap', prop: 'sack', drawFace: odyFace,
    drawKey(c, D, id, layer, front, P) {
      if (!front) { if (layer === 'back') { if (K.actSize) K.actSize(c, D, P); odyBack(c, P); } return; }
      if (layer === 'back') { const sw = sin(((P.ph || 0) - 0.12) * TAU); if (!P.live) { c.save(); c.translate(15.5 + sw * 0.6, -45); c.rotate(0.12 + sw * 0.03); c.scale(0.82, 0.82); sackPic(c, false); c.restore(); } raggedCloak(c, sw); return; }
      odyHead(c, D, P);
    },
    drawTorso(c, D, P, bw, front) {
      tunic(c, D, P, bw, { hem: -13, hw: 13.6, wind: P.wind == null ? -3 : P.wind, rag: true, skirt: RAG_D }); patches(c, [[-5, -21.5, 7, 6.4, 0.16, '#7D7466'], [6.8, -25, 5, 5, -0.2, '#5F7263']]);
      if (!front) return;
      toon(c, (cc) => { cc.moveTo(-14, -47); cc.quadraticCurveTo(-13, -53, -4, -52.4); cc.lineTo(6, -52.4); cc.quadraticCurveTo(13, -52.6, 14, -47); cc.quadraticCurveTo(10, -43, 5, -43.6); cc.lineTo(1.6, -39.4); cc.lineTo(-2.4, -42.6); cc.lineTo(-7, -38.6); cc.quadraticCurveTo(-12, -41, -14, -47); cc.closePath(); }, RAG, { sh: 1.8, lw: 2 });
      toon(c, (cc) => { lock(cc, 7.6, -31.6, 11.4, -20.4, 4.4, 1); lock(cc, 7, -32, 5.6, -21, 4, -0.8); circ(cc, 7.4, -32.6, 2.5); }, D.belt, { sh: 0, lw: 1.4 });
    },
    overLeg(c, D, L, side, w) { tLine(c, (cc) => { for (let i = 0; i < 4; i++) { const u = 0.18 + i * 0.2, x = lerp(L[2], L[4], u), y = lerp(L[3], L[5], u); cc.moveTo(x - w * 0.46, y + (i % 2 ? 1.6 : -0.8)); cc.lineTo(x + w * 0.46, y + (i % 2 ? -0.8 : 1.4)); } }, LINEN, 2.3); },
    overArm(c, D, g, A, bw, front, P, w) {
      K.sleeve(c, g, w, RAG, 0.72, 2); const a = Math.atan2(g.ey - g.sy, g.ex - g.sx); c.save(); c.translate(lerp(g.sx, g.ex, 0.8), lerp(g.sy, g.ey, 0.8)); c.rotate(a); toon(c, (cc) => { cc.moveTo(-1, -w * 0.72); cc.lineTo(4.6, -w * 0.9); cc.lineTo(2.6, -w * 0.3); cc.lineTo(5.6, 0.4); cc.lineTo(2.4, w * 0.36); cc.lineTo(4.4, w * 0.92); cc.lineTo(-1, w * 0.72); cc.closePath(); }, RAG, { sh: 0.8, lw: 1.5 }); c.restore();
      if (A.side < 0) tLine(c, (cc) => { for (const u of [0.42, 0.62]) { const x = lerp(g.ex, g.hx, u), y = lerp(g.ey, g.hy, u), b = Math.atan2(g.hy - g.ey, g.hx - g.ex) + 1.4; cc.moveTo(x - cos(b) * w * 0.46, y - sin(b) * w * 0.46); cc.lineTo(x + cos(b) * w * 0.46, y + sin(b) * w * 0.46); } }, LINEN, 2.2);
    },
    drawProp(c, D, g, front, P) { if (P.slung || P.ghost && !g || !front) return; c.save(); c.translate(g.hx, g.hy); c.rotate(g.ang == null ? -2.02 : g.ang); hotStake(c, 21); c.restore(); }
  };
  K.define('odysseus', BEGGAR);
  // the king under the rags: cream tunic with a dark red border, a leather corselet, greaves; the cloak and the bow are live
  K.define('odysseus_king', {
    king: true, cloth: '#E8DFC8', belt: '#E8B84A', beard: '#6A5A50', boot: '#6A4A30', prop: 'none', key: 'none',
    drawKey(c, D, id, layer, front, P) { if (layer !== 'back' && front) odyHead(c, D, P); }, drawProp() { /* live */ },
    drawTorso(c, D, P, bw, front) {
      tunic(c, D, P, bw, { hem: -14, hw: 13.4, wind: P.wind == null ? 4 : P.wind, trim: '#7A2F2A', skirt: '#E8DFC8' }); if (!front) return;
      const w = 8.4 * bw, plate = (cc) => { cc.moveTo(-10.8 * bw, -49); cc.quadraticCurveTo(0, -45.4, 10.8 * bw, -49); cc.quadraticCurveTo(11.4 * bw, -42, w + 0.6, -34); cc.lineTo(-w - 0.6, -34); cc.quadraticCurveTo(-11.4 * bw, -42, -10.8 * bw, -49); cc.closePath(); };
      toon(c, plate, '#8A5A34', { sh: 2.4, hl: [-5, -43.6, 2.4, 1.4, 0.2], lw: 2.2 }); clipTo(c, plate, () => tLine(c, (cc) => { cc.moveTo(-9, -42.6); cc.quadraticCurveTo(-4, -39.4, 0, -42.4); cc.quadraticCurveTo(4, -39.4, 9, -42.6); cc.moveTo(0, -42); cc.lineTo(0, -35); }, dk('#8A5A34', 0.42), 1.5));
      toon(c, (cc) => { for (let i = 0; i < 5; i++) { const x = -8.6 + i * 4.3; cc.moveTo(x - 1.9, -30.6); cc.lineTo(x + 1.9, -30.6); cc.lineTo(x + 2 + (P.wind || 4) * 0.25, -22.6); cc.lineTo(x - 1.6 + (P.wind || 4) * 0.25, -22.6); cc.closePath(); } }, '#8A5A34', { sh: 0, lw: 1.4 });
      toon(c, (cc) => cc.roundRect(-w - 0.9, -35.2, 2 * w + 1.8, 4.6, 1.8), D.belt, { sh: 1, lw: 1.6 });
    },
    overLeg(c, D, L, side, w) { tLimb(c, [lerp(L[2], L[4], 0.1), lerp(L[3], L[5], 0.1), lerp(L[2], L[4], 0.82), lerp(L[3], L[5], 0.82)], w * 0.9, '#C79B3B'); },
    overArm(c, D, g, A, bw, front, P, w) { if (g.live) { liveArm(c, g, w, D.cloth, 0.5, 1.6, [[lerp(g.ex, g.hx, 0.5), lerp(g.ey, g.hy, 0.5), Math.atan2(g.hy - g.ey, g.hx - g.ex), 3.6, w * 0.62, '#8A5A34']]); return; } K.sleeve(c, g, w, D.cloth, 0.5); const a = Math.atan2(g.hy - g.ey, g.hx - g.ex); c.save(); c.translate(lerp(g.ex, g.hx, 0.5), lerp(g.ey, g.hy, 0.5)); c.rotate(a); toon(c, (cc) => cc.roundRect(-3.6, -w * 0.62, 7.2, w * 1.24, 1.4), '#8A5A34', { sh: 0, lw: 1.4 }); c.restore(); }
  }, 'odysseus');

  /* ============================================================ what he holds and what blows, live */
  const road = (ctx, s, d, dy, alt) => K.roadPt(ctx, s, num(s.roadX, 0) - d, num(s.roadY, 405) + (dy || 0), alt || 0);
  const WANT = { inland_oar: 'oar', twelve_axes: 'bow', bag_of_winds: 'bag' }, OWN = (D) => (D.king ? 'bow' : 'stake'), LN = { t: -9, on: [] };
  /** The things he changes: a hand goes to the sack behind his shoulder and comes back with the next one. A.hp what he holds, A.hq 0..1 the change, A.sf how far the sack has come round to his front. */
  function hold(N, D, s, A, W) {
    const M = N.move, own = OWN(D), want = M === 'hot_stake' || M === 'od_king_stake' ? 'stake' : M && A.part && WANT[M] ? WANT[M] : M === 'od_scene' ? SC.hold || own : own;
    if (A.first || A.hp == null) { A.hp = A.hw = want; A.hq = 1; A.sf = want === 'bag' ? 1 : 0; } if (want !== A.hw) { A.hw = want; A.hq = 0; }
    if (A.hq < 1) { A.hq = Math.min(1, A.hq + A.dt / 0.2); if (A.hq >= 0.5) A.hp = A.hw; const g = sin(A.hq * PI), b = D.king ? [8, -42] : [12, -51]; W[0] = lerp(W[0], b[0], g); W[1] = lerp(W[1], b[1], g); }
    A.hk = A.hq < 1 ? Math.max(0.05, Math.abs(1 - 2 * A.hq)) : 1; A.sf = clamp(A.sf + (want === 'bag' ? 1 : -1) * A.dt / 0.24, 0, 1);
    const tw = num(A.v && A.v.tw, 0); if (A.first || A.sa == null) { A.sa = 0; A.sw = 0; A.tw0 = tw; } if (A.dt > 0) { const n = A.dt > 0.02 ? 2 : 1, h = A.dt / n; for (let i = 0; i < n; i++) { A.sw += (-A.sa * 150 - A.sw * 9 - (tw - A.tw0) / A.dt * 14 * (i ? 0 : 1)) * h; A.sa = clamp(A.sa + A.sw * h, -0.5, 0.5); } A.tw0 = tw; }   // the sack swings by itself, a beat late
  }
  /** The bag of winds: on his back, or before him between both hands. swell 0..1 the winds press from inside, open 0..1 its mouth stands open, limp 0..1 it is empty. */
  function sack(ctx, N, D, A, v, W, O, front) {
    const e = ease(A.sf), arc = sin(A.sf * PI), kg = D.king, x = lerp(kg ? 6 : 25, 0, e) + 15 * arc, y = lerp(kg ? -34 : -47, -25, e) - 12 * arc, k = lerp(kg ? 0.3 : 1, kg ? 0.7 : 0.82, e), g = A.slow, t = A.t, sw = clamp(v.q2, 0, 1), op = N.part === 'c' || N.part === 'f' || windOut(), limp = clamp(num(v.q, 0) - 1, 0, 1), ph = fract(A.gait) * TAU;
    const bob = front ? 0 : 1.6 * Math.abs(sin(ph)) * g, rot = (1 - e) * (0.12 + 0.04 * sin(ph - 0.9) * g + A.sa) + e * 0.05 * sin(t * 26) * sw, p = sw * (1 + 0.5 * sin(t * 31)), kx = k * (1 + 0.1 * p + 0.16 * limp), ky = k * (1 + 0.05 * sw * sin(t * 27 + 2) - 0.36 * limp);
    if (front && sw > 0.05) { const r = (7 + 7 * sw) * k, a = 2.2 * sin(t * 34) * sw; discs(ctx, [x - 21 * k - 5 * sw - a, y - 2 * k, r + a * 0.6, x + 21 * k + 5 * sw - a, y + 3 * k, r - a * 0.6], ftCol(N, BURLAP), 2.2); }   // two winds blow up their cheeks
    ctx.save(); ctx.translate(x, y + bob + 26 * k * limp * 0.6); ctx.rotate(rot); ctx.scale(kx / k, ky / k); ftPut(ctx, N, front && N.move === 'bag_of_winds' && (op || N.part === 'r') ? 'od_sacko' : 'od_sack', 0, 0, 0, k); if (!front && !N.far) { const w = 0.16 * sin(t * 7), q = 1 + 0.12 * sin(t * 9); ftPut(ctx, N, 'od_curl', 16, -26, -0.6 + w, q); ftPut(ctx, N, 'od_curl', 21, -17, -0.1 - w, 0.8 / q); } ctx.restore();
  }
  const ftCol = (N, h) => K.ftCol(N, h);
  const thread = (ctx, P) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#FFF6E0'; ctx.lineWidth = 1.2; ctx.stroke(); };
  /** The bow in the fist W: q 0..1 how far it is drawn (the string is in the hand O), broken: the string has snapped. */
  function bow(ctx, N, A, v, W, O, where) {
    const k = 0.84 * A.hk, q = clamp(v.q, 0, 1), sx = (0.62 + 0.38 * q) * k, sy = (1 - 0.05 * q) * k, c = cos(v.wr), n = sin(v.wr), at = (x, y) => [W[0] + c * x - n * y, W[1] + n * x + c * y], U = at(TIPX * sx, -TIPY * sy), L = at(TIPX * sx, TIPY * sy), up = U[1] < L[1] ? U : L, lo = up === U ? L : U, pull = q > 0.12, H = pull ? [O[0], O[1]] : null;
    if (where === 'under') { if (pull && !v.sn) thread(ctx, [up, H]); return; }
    if (v.sn > 0.5) { const w = sin(A.t * 9) * 3; for (const [P, d] of [[up, 1], [lo, -1]]) { ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.bezierCurveTo(P[0] + 9 + w, P[1] + 6, P[0] + 4 - w, P[1] + (d > 0 ? 20 : 11), P[0] + 11 + w * 1.6, P[1] + (d > 0 ? 27 : 14)); ctx.lineCap = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#FFF6E0'; ctx.lineWidth = 1.2; ctx.stroke(); } }
    else if (pull) thread(ctx, [H, lo]); else { const z = A.since < 0.4 && N.part !== 'w' ? sin(A.t * 95) * 5 * (1 - A.since / 0.4) : 0, m = at(TIPX * sx + z, 0); thread(ctx, [U, m, L]); }   // it sings on
    ctx.save(); ctx.translate(W[0], W[1]); ctx.rotate(v.wr); ftPut(ctx, N, 'od_bow', 0, 0, 0, sy, sx); ctx.restore();
    if (pull && !v.sn) { const a = Math.atan2(W[1] - H[1], W[0] - H[0]); ftPut(ctx, N, 'od_arrow', H[0] + cos(a) * 26, H[1] + sin(a) * 26, a, 1, Math.max(0.6, (Math.hypot(W[0] - H[0], W[1] - H[1]) + 12) / 41)); }
  }
  /** Smoke and glow at the point of the stake (x, y); hot 0..1. */
  function smoulder(ctx, N, A, x, y, hot) {
    const t = A.t, ga = ctx.globalAlpha; if (hot > 0.05) { ctx.globalAlpha = ga * 0.34 * hot; ctx.fillStyle = '#FFB347'; ctx.beginPath(); circ(ctx, x, y, 8 + 5 * hot + 1.4 * sin(t * 23)); ctx.fill(); }
    if (!N.far) for (const f of [0, 0.5]) { const u = fract(t * 0.9 + f), i = Math.floor(t * 0.9 + f) % 2 ? -1 : 1; ctx.globalAlpha = ga * clamp(u * 5, 0, 1) * clamp((1 - u) * 2.4, 0, 1); ftPut(ctx, N, 'od_smoke', x + 2 * i * u + 3 * u, y - 3 - 15 * u, 0, 0.62 + 0.5 * u, (0.62 + 0.5 * u) * i); } ctx.globalAlpha = ga;
  }
  /** The stake at full length in space: from its butt (x0, y0) to its point (x1, y1), w0 and w1 thick; what comes at us is thicker. */
  function bigStake(ctx, x0, y0, x1, y1, w0, w1, hot) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, P = (u, k) => { const w = lerp(w0, w1, u) * k; return [x0 + dx * u + nx * w, y0 + dy * u + ny * w]; }, put = (L) => { ctx.beginPath(); L.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
    put([P(0, -1), P(0.7, -1.06), P(0.84, -0.86), P(1, -0.06), P(1, 0.06), P(0.84, 0.86), P(0.7, 1.06), P(0, 1)]); inked(ctx, '#8A5E38', 4.6); put([P(0, 0.35), P(0.7, 0.4), P(0.7, 1.06), P(0, 1)]); ctx.fillStyle = '#6A4426'; ctx.fill();
    put([P(0.66, -1.05), P(0.71, -0.5), P(0.67, 0), P(0.72, 0.5), P(0.66, 1.05), P(0.84, 0.86), P(1, 0.06), P(1, -0.06), P(0.84, -0.86)]); ctx.fillStyle = hot > 0.3 ? '#FF8A2E' : '#9A4A2A'; ctx.fill(); put([P(0.78, -0.36), P(0.99, 0), P(0.78, 0.36), P(0.74, 0)]); ctx.fillStyle = hot > 0.3 ? '#FFE08A' : '#D9713A'; ctx.fill();
  }
  function bigOar(ctx, x0, y0, x1, y1, w0, k) {
    const a = Math.atan2(y1 - y0, x1 - x0), nx = -sin(a), ny = cos(a), r = 11 * k, l = 30 * k, bx = x1 - cos(a) * l, by = y1 - sin(a) * l; ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.lineTo(bx + nx * 3 * k, by + ny * 3 * k); ctx.lineTo(bx - nx * 3 * k, by - ny * 3 * k); ctx.lineTo(x0 - nx * w0, y0 - ny * w0); ctx.closePath(); inked(ctx, '#A87046', 4.4);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-4 * k, 0); ctx.quadraticCurveTo(4 * k, -r, l * 0.6, -r * 0.94); ctx.quadraticCurveTo(l * 1.06, -r * 0.8, l * 1.06, 0); ctx.quadraticCurveTo(l * 1.06, r * 0.8, l * 0.6, r * 0.94); ctx.quadraticCurveTo(4 * k, r, -4 * k, 0); ctx.closePath(); inked(ctx, '#C98F5A', 4.6); ctx.beginPath(); ctx.moveTo(4 * k, 0); ctx.lineTo(l * 0.9, 0); ctx.moveTo(l * 0.36, -r * 0.5); ctx.lineTo(l * 0.8, -r * 0.46); ctx.strokeStyle = '#8A5A34'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
  }
  /** Sand thrown up where something strikes the road. */
  function burst(ctx, x, y, u, k, seed) { if (!(u >= 0 && u < 1)) return; const o = 1 - (1 - u) * (1 - u), D = []; for (let i = 0; i < 9; i++) { const a = -PI * (0.06 + 0.88 * (i + 0.5) / 9), h = 0.6 + 0.5 * hash(i * 3.7 + seed), d = 34 * k * h * o; D.push(x + cos(a) * d * 1.2, y + sin(a) * d + 26 * k * u * u, (3.4 + 3 * hash(i * 5 + seed)) * k * (1 - u * 0.8)); } discs(ctx, D, SAND, 2.2); }
  function star(ctx, x, y, r, a, col) { ctx.beginPath(); for (let i = 0; i < 14; i++) { const b = a + i * TAU / 14, q = i % 2 ? r * 0.45 : r * (0.8 + 0.4 * hash(i * 2.3)); ctx[i ? 'lineTo' : 'moveTo'](x + cos(b) * q, y + sin(b) * q); } ctx.closePath(); inked(ctx, col, 3.4); }
  /** The oar's way over the road before him: a = where it points (−1.2 his right, our left .. 1.2), at arm's length over the marked field. */
  const SW = (ctx, s, a, R) => { const p = road(ctx, s, 26 + cos(a) * R, sin(a) * R * 0.92, 12); return p; };
  function sweep(ctx, N, s, A, W, O) {
    const T = A.since, u = clamp(T / 0.24, 0, 1), a = lerp(0.12, -1.05, ease(u)), b = lerp(1.25, a, clamp(T / 0.2 - 0.25, 0, 1)), R = 82, hx = (W[0] + O[0]) / 2, hy = (W[1] + O[1]) / 2, p = SW(ctx, s, a, R); if (u < 1 && !s.reduced) { const E = [], I = []; for (let i = 0; i <= 10; i++) { const c = lerp(b, a, i / 10), q = SW(ctx, s, c, R + 7), r = SW(ctx, s, c, R - 26 * sin(PI * Math.pow(i / 10, 0.7))); E.push(q); I.unshift(r); } if (Math.abs(a - b) > 0.08) { ctx.save(); ctx.globalAlpha *= 0.78 * (1 - u * u); ctx.beginPath(); E.concat(I).forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); inked(ctx, '#F4E6C8', 3); ctx.restore(); } }
    bigOar(ctx, hx + (hx - p[0]) * 0.16, hy + (hy - p[1]) * 0.16, p[0], p[1], 2.4, clamp(p[2], 0.8, 1.7)); if (!s.reduced) { const D = []; for (let i = 0; i < 6; i++) { const c = lerp(1.0, a, i / 5), q = SW(ctx, s, c, R), o = clamp(T * 5 - (1 - i / 5) * 0.2, 0, 1); D.push(q[0] + 4 * i, q[1] + 6 - 13 * o, 6 * q[2] * sin(PI * clamp(T / 0.5 + 0.1, 0, 1)) * (0.6 + 0.5 * hash(i))); } discs(ctx, D, SAND, 2.2); }
  }
  /** The winds that are out (WIND.on by lane: where on the road, how old), told by their own pictures: as long as one is out the bag stands open. */
  const WIND = { seen: -9e9, on: [] }, windOut = () => performance.now() - WIND.seen < 170;
  /** Out of the neck of the sack a wind shoots for each roll on the road: thin at the neck, past the side of his face, down to its lane; it feeds the roll there, and when the last of it is out of the bag its tail runs after it. */
  function gusts(ctx, N, s, A, x, y) {
    if (s.reduced) return; const now = performance.now(), L = WIND.on.filter((w) => w && now - w.seen < 170 && w.t < 0.34).sort((a, b) => a.y - b.y); if (!L.length) return; const mid = num(s.roadY, 405);
    L.forEach((w, i) => {
      const sd = L.length > 1 ? (i < L.length / 2 ? -1 : 1) : w.y < mid ? -1 : 1, e = K.roadPt(ctx, s, Math.max(w.x, num(s.runX, w.x) - 30), w.y, 16); if (!e) return; const head = ease(clamp(w.t / 0.07, 0, 1)), tail = Math.pow(clamp((w.t - 0.15) / 0.19, 0, 1), 1.5), k = clamp(e[2], 0.8, 2), P = [], c1 = [x + sd * 42, y - 24], c2 = [x + sd * 52 + (e[0] - x) * 0.5, lerp(y, e[1], 0.34)]; if (head - tail < 0.04) return;
      for (let j = 0; j <= 14; j++) { const f = lerp(tail, head, j / 14), g = 1 - f, wv = 5 * sin(f * 9 - A.t * 30 + i * 2) * sin(f * PI) * (0.5 + f); P.push([g * g * g * (x + sd * 4) + 3 * g * g * f * c1[0] + 3 * g * f * f * c2[0] + f * f * f * e[0] + wv, g * g * g * y + 3 * g * g * f * c1[1] + 3 * g * f * f * c2[1] + f * f * f * e[1], (1.2 + 6.4 * Math.pow(f, 0.8) * Math.sqrt(k)) * Math.min(1, (j + (tail > 0 ? 0 : 1.5)) / 5, head < 1 ? (14.6 - j) / 5 : 1)]); }
      ctx.beginPath(); K.rigBand(ctx, P, 1, 0, 2.4); ctx.fillStyle = TINK; ctx.fill(); ctx.beginPath(); K.rigBand(ctx, P, 1, 0, 0); ctx.fillStyle = '#D6E6EE'; ctx.fill(); ctx.beginPath(); K.rigBand(ctx, P, 0.34, 0.3, 0); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    });
  }
  /** The thrust itself: contact is one picture, from the hands to the marked road; then the point stands in the sand and smokes. */
  function thrust(ctx, N, s, A, W, O, far) {
    const T = A.since, u = clamp(T / 0.3, 0, 1), p = road(ctx, s, far, 0, 5), back = N.part === 'f' ? 0 : 0, k = clamp(p[2], 0.9, 2), bx = O[0] + (O[0] - W[0]) * 0.7, by = O[1] + (O[1] - W[1]) * 0.7; void back;
    if (T < 0.13 && !s.reduced) { const q = 1 - T / 0.13, w = 15 * k, a = Math.atan2(p[1] - by, p[0] - bx), nx = -sin(a), ny = cos(a), mx = lerp(bx, p[0], 0.62), my = lerp(by, p[1], 0.62); ctx.save(); ctx.globalAlpha *= 0.85 * q; ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(mx + nx * w, my + ny * w, p[0], p[1]); ctx.quadraticCurveTo(mx - nx * w, my - ny * w, bx, by); ctx.closePath(); inked(ctx, '#FFD9A0', 3); ctx.restore(); }   // the whole way in one stroke
    const j = T < 0.35 ? sin(T * 62) * 2.4 * (1 - T / 0.35) : 0; bigStake(ctx, bx, by + j, p[0], p[1], 2.8, 5.2 * k, 1); if (T < 0.12) star(ctx, p[0], p[1] - 4, 25 * k * (1 - T * 4), 0.3, '#FFE08A'); burst(ctx, p[0], p[1], T / 0.42, k, 3); smoulder(ctx, N, A, p[0], p[1] - 3, 1 - u * 0.6);
  }
  const NEARD = 92, SADD = 132;
  const hooks = {
    under(ctx, N, D, s, A, v, W, O) { hold(N, D, s, A, W); if (D.king) { const f = ((Math.floor(A.t * 13) % 8) + 8) % 8; ftPut(ctx, N, 'od_cloak' + f, 0, -48, -v.tw * 0.6 + A.sa * 0.4, 1); } if (A.sf < 0.5 && !(D.king && A.sf <= 0) && !SC.nosack) sack(ctx, N, D, A, v, W, O, false); if (A.hp === 'bow') bow(ctx, N, A, v, W, O, 'under'); },
    off(ctx, N, D, s, A, v, O) { if (D.king || SC.nosack && N.move === 'od_scene') return; if (A.sf < 0.3) ftPut(ctx, N, 'od_neck', 12.4 + A.sa * 6, -39.6, A.sa * 0.3, 1 - A.sf); },
    put(ctx, N, D, s, A, v, W, O) {
      const M = N.move, p = N.part, hit = p === 'c' || p === 'f'; if (A.sf >= 0.5) { sack(ctx, N, D, A, v, W, O, true); return; }
      if (A.hp === 'bow') { bow(ctx, N, A, v, W, O, 'front'); return; }
      if (A.hp === 'oar') { if (hit && M === 'inland_oar') { if (!N.sad) sweep(ctx, N, s, A, W, O); return; } ctx.save(); ctx.translate(W[0], W[1]); ftPut(ctx, N, 'od_oar', 0, 0, v.wr, A.hk); ctx.restore(); return; }
      if (A.hp !== 'stake') return; if (hit && M === 'hot_stake') { if (!N.sad) thrust(ctx, N, s, A, W, O, NEARD); return; }
      const hot = M === 'hot_stake' && p === 'w' ? e01(s) : 0.25, k = A.hk * num(v.wk, 1), L = (D.king ? 44 : 43) * k; ftPut(ctx, N, D.king ? 'od_pole' : 'od_stake', W[0], W[1], v.wr, k, k * lerp(1, 0.72, clamp(v.wf, 0, 1))); smoulder(ctx, N, A, W[0] + cos(v.wr) * L * lerp(1, 0.72, clamp(v.wf, 0, 1)), W[1] + sin(v.wr) * L * lerp(1, 0.72, clamp(v.wf, 0, 1)), hot);
    },
    over(ctx, N, D, s, A, v, W, O) {
      const M = N.move, hit = N.part === 'c' || N.part === 'f'; if (M === 'od_scene') { if (SC.over) SC.over(ctx, N, A, v, W, O); return; } if (A.sf > 0.5 && M === 'bag_of_winds' && windOut()) { const m = ctx.getTransform(); const f = () => { ctx.save(); ctx.setTransform(m); gusts(ctx, N, s, A, 0, D.king ? -46 : -50); ctx.restore(); }; if (N.sad) A.post = f; else f(); return; }
      if (N.sad && hit && M === 'hot_stake') { const m = ctx.getTransform(), w = W.slice(), o = O.slice(), n = Object.assign({}, N); A.post = () => { ctx.save(); ctx.setTransform(m); thrust(ctx, n, s, A, w, o, SADD); ctx.restore(); }; }   // over the head of the horse, for the point lands before it
    }
  };

  /* ============================================================ on foot and in the saddle: every blow in five parts */
  const SC = { fig: 'rest', v: {}, hold: null, nosack: false, over: null };
  const PL = (a, b) => ({ '-1': a, '1': b }), BASE = (o) => Object.assign({ live: 1, wink: true, look: -0.5, bend: -0.12, headTilt: 0.14, headDx: -2.4, headDrop: 1.6, wind: -4, mouth: 'smile' }, o);
  const AIM = { hx: -31, hy: -47.5, ox: 15, oy: -46.6, wr: 3.08, q: 1, tw: 0, sq: 1 };
  /** Twelve Axes: a hand to the sack, the bow comes out, he draws it all through the falling of the axes, holds, lets go. */
  const AXW = (king) => (s) => { const e = clamp(num((s.art || NONE).axes, 0) || e01(s), 0, 1), a = king ? 0 : seg(e, 0.1, 0.26), d = king ? 0.45 + 0.55 * ease(seg(e, 0.05, 0.92)) : ease(seg(e, 0.24, 0.92)) * 1; return { hx: lerp(-18, -31.5 - 2 * e, king ? 1 : a), hy: lerp(-36, -47.5, king ? 1 : a) - 2 * e, ox: lerp(-14, 15.6 + 1.6 * e, d), oy: lerp(-45, -47.6, d), oz: 0.3 * (1 - d), wr: 3.1 - 0.05 * e, q: d * (king ? 1 : a), tw: 0.03 + 0.09 * e, dx: 2 + 4 * e, sq: 1.01 + 0.03 * e, dy: 0 }; };
  const AXR = (king) => (s, A) => { const paid = num((s.art || NONE).paid, 0); SC.paid = paid > 0; if (!(paid > 0)) return { hx: -27, hy: -38, ox: 19, oy: -34, wr: 2.8, q: 0, tw: -0.03, sq: 0.96, sn: 0 }; const p = sin(A.t * 7), up = paid > 0.88 ? 1 : 0; if (king && !up) return { hx: -27, hy: -22 + 1.4 * p, ox: -9 + p, oy: -21 - 1.2 * p, wr: 2.2 + 0.05 * p, q: 0, tw: -0.2 + 0.02 * p, dx: -7, dy: 3, sq: 0.88 + 0.012 * p, sn: 1 }; return { hx: -21, hy: -36 + 1.4 * p - 8 * up, ox: lerp(11, 16, up), oy: lerp(-71, -44, up) + 1.6 * sin(A.t * 15) * (1 - up), oz: 0.2, wr: 2.72 + 0.05 * p, q: 0, tw: -0.07 + 0.02 * p, dx: -2, sq: 0.93 + 0.012 * p, sn: 1 - up }; };   // the string has snapped: he scratches his head over it; in the saddle his horse has gone down, and he clings to its neck
  const BAGS = { hx: -9, hy: -54, ox: 10, oy: -54, q2: 1, tw: 0.02, sq: 1.08 }, BAGC = { hx: -26, hy: -58, ox: 26, oy: -60, q2: 0.5, q: 0, tw: -0.12, dx: -3, sq: 0.95 }, BAGO = (f) => (s, A) => (windOut() ? BAGC : f(s, A));   // he tears the bag open the moment the winds are to be on the road
  const BAGW = (king) => (s) => { const e = e01(s), a = ease(seg(e, 0.12, 0.34)), p = seg(e, 0.3, 1); return { hx: lerp(-18, -7, a) - 1.5 * p, hy: lerp(-36, -52, a) - 3 * p, ox: lerp(13, 8, a) + 1.5 * p, oy: lerp(-42, -52, a) - 3 * p, hz: 0.3 * a, oz: 0.3 * a, wr: -2, q: 0, q2: p, tw: 0.03 + 0.19 * e, dx: 11 * e, dy: 0, sq: 1.01 + 0.09 * e }; };
  FT.odysseus = {
    live: 1, rest: { hx: -18, hy: -31, ox: 12.4, oy: -39.6, wr: -2.02, wf: 0, q: 0, q2: 0, sn: 0 },
    figs: {
      run: (k) => { const a = k / 16 * TAU; return BASE({ bend: -0.13 + 0.03 * sin(a * 2), headTilt: 0.15 + 0.05 * sin(a * 2 + 1), headDx: -2.6 + 0.6 * sin(a), wind: -3.4 - 1.4 * sin(a + 0.6), mouth: undefined }); },
      low: ['strike', 4, BASE({ legPose: 'crouch', by: 3, mouth: 'grit', wink: false, bend: 0.1, headTilt: 0.06, headDx: 1 })], step: ['strike', 5, BASE({ legPose: 'lunge', by: 1, mouth: 'open', wink: false, bend: -0.2 })], wide: ['strike', 5, BASE({ legPose: 'wide', by: 1, mouth: 'grit', bend: 0.02, headTilt: -0.04, headDx: 0 })], blow: ['strike', 5, BASE({ legPose: 'wide', by: 1, mouth: 'open', bend: -0.06, headTilt: 0.1 })],
      air: ['jump', 2, BASE({ mouth: 'open', wink: false })], rest: ['cast', 0, BASE({ legPose: 'plant', by: 1, mouth: 'o', wink: false })], gape: ['cast', 0, BASE({ legPose: 'plant', by: 1, mouth: 'o', wink: false, wide: true, look: -1.2, lookY: 0.4, bend: 0, headTilt: -0.12, headDx: -1 })],
      knee: ['kneel', 0, BASE({ eyes: 'shut', mouth: 'o', headDrop: 6, bend: 0.06, wink: false })], up: ['kneel', 1, BASE({ mouth: 'grit', wink: false })], reel: ['hurt', 0, BASE({ legPose: 'lift', eyes: 'shut', mouth: 'open', headTilt: -0.2, wink: false })], reel2: ['hurt', 1, BASE({ legPose: 'plant', wink: false, eyes: 'shut' })], knock: ['knock', 0, BASE({ mouth: 'open', wink: false, wide: true })],
      call: ['pose', 1, BASE({ mouth: 'open', wink: false, bend: 0.04, headTilt: -0.1, headDx: 0 })], dash: ['dash', 0, BASE({})]
    },
    moves: {
      hot_stake: { fig: { w: 'low', s: 'step', c: 'step', f: 'step', r: 'low' }, fs: 0.34, w: drawn({ hx: -14, hy: -33, ox: 9, oy: -41, wr: 2.75, wf: 0.1, tw: -0.02, dx: 0, sq: 1 }, { hx: 1, hy: -45, hz: 0.2, ox: 28, oy: -51, wr: 2.93, wf: 0, wk: 1.2, tw: 0.2, dx: 11, dy: 2, sq: 0.92 }), s: { hx: -9, hy: -39, ox: 20, oy: -47, wr: 2.5, wk: 1.3, tw: 0.02, dx: 0, sq: 1.06 }, c: { hx: -13, hy: -30, hz: 0.8, ox: 5, oy: -38, oz: 0.5, tw: -0.2, dx: -7, dy: 4, sq: 1.03 }, f: { hx: -12, hy: -31, hz: 0.8, ox: 6, oy: -39, oz: 0.5, tw: -0.18, dx: -6, dy: 4, sq: 0.98 },
        r: (s, A) => { const b = sin(A.t * 9); return { hx: -7, hy: -36, hz: 0.5, ox: 13, oy: -29 + b, wr: -2.25 + 0.03 * b, tw: 0.05, dx: 2, sq: 0.94 + 0.015 * b }; } },   // out of the sand again, he pants over it
      inland_oar: { fig: { w: 'wide', s: 'step', c: 'step', f: 'blow', r: 'low' }, fs: 0.28, w: (s) => { const e = e01(s), a = ease(seg(e, 0.1, 0.34)); return { hx: lerp(-18, 7, a) + 7 * e, hy: lerp(-34, -50, a) - 6 * e, hz: 0.3, ox: lerp(13, 24, a) + 4 * e, oy: lerp(-40, -50, a) - 8 * e, wr: lerp(-1.9, -1.32, a) + 0.34 * e, tw: 0.04 + 0.2 * e, dx: 2 + 6 * e, sq: 1 - 0.06 * e }; }, s: { hx: 6, hy: -46, ox: 24, oy: -44, wr: 0.5, tw: 0.06, dx: 2, sq: 1.05 }, c: { hx: -10, hy: -34, hz: 0.7, ox: 7, oy: -36, oz: 0.6, tw: -0.16, dx: -4, dy: 3, sq: 1.02 }, f: { hx: -24, hy: -36, hz: 0.4, ox: -8, oy: -38, oz: 0.5, tw: -0.3, dx: -9, dy: 2, sq: 1 }, r: { hx: -23, hy: -30, ox: -6, oy: -33, oz: 0.4, wr: -2.5, tw: -0.08, dx: -3, sq: 0.94 } },
      twelve_axes: { fig: { w: 'wide', s: 'wide', c: 'wide', f: 'wide', get r() { return SC.paid ? 'gape' : 'low'; } }, fs: 0.2, w: AXW(false), s: { q: 1, ox: 18, oy: -48, hx: -33, hy: -49, wr: 3.05 }, c: { hx: -34, hy: -47, ox: 27, oy: -53, wr: 2.86, q: 0, tw: -0.08, dx: -2, sq: 1.03 }, f: { hx: -33, hy: -45, ox: 28, oy: -50, wr: 2.7, q: 0, tw: -0.06, dx: -1 }, r: AXR(false) },
      bag_of_winds: { fig: { get w() { return windOut() ? 'blow' : 'wide'; }, s: 'blow', c: 'blow', f: 'blow', r: 'rest' }, fs: 0.36, w: BAGO(BAGW(false)), s: BAGO(() => BAGS), c: BAGC, f: (s, A) => ({ hx: -26, hy: -56 + 2 * sin(A.t * 40), ox: 26, oy: -58 - 2 * sin(A.t * 40), q2: 0.2, q: 1.3, tw: -0.08 + 0.02 * sin(A.t * 47), sq: 0.97 }), r: { hx: -10, hy: -40, hz: 0.4, ox: 11, oy: -40, oz: 0.4, q: 1.9, q2: 0, tw: 0.02, sq: 0.94 } }
    }, under: hooks.under, off: hooks.off, put: hooks.put, over: hooks.over
  };
  FT.odysseus_king = {
    live: 1, rest: Object.assign({ q2: 0, sn: 0, wf: 0 }, AIM, { q: 0.62, ox: 9 }), ride: { stand: true, seated: false, legPose: 'plant', legPts: PL([-4.6, -25, -13, -15, -14, -3, 0, false], [4.6, -25, 10, -13, 15.4, -3.4, 0, false]), bend: -0.1, headTilt: 0.02, headDx: -1, look: -0.7, wind: 6 },
    moves: {}, under: hooks.under, off: hooks.off, put: hooks.put, over: hooks.over
  };
  SDM.odysseus_king = {
    twelve_axes: { as: 'twelve_axes', w: AXW(true), s: { hx: -33, hy: -49, ox: 18, oy: -48, q: 1, wr: 3.05 }, c: { hx: -34, hy: -47, ox: 27, oy: -54, wr: 2.86, q: 0, tw: -0.09, dx: -2, sq: 1.03 }, f: { hx: -33, hy: -45, ox: 28, oy: -50, wr: 2.7, q: 0, tw: -0.06 }, r: AXR(true) },
    hot_stake: { as: 'hot_stake', face: 'grit', w: drawn({ hx: -14, hy: -44, ox: 9, oy: -50, wr: 2.75, wf: 0.1, q: 0, tw: 0, dx: 0, sq: 1 }, { hx: 0, hy: -58, hz: 0.3, ox: 27, oy: -72, wr: 2.55, wf: 0.5, wk: 1.1, tw: 0.27, dx: 9, sq: 0.93 }), s: { hx: -10, hy: -50, ox: 19, oy: -58, wr: 2.4, q: 0, sq: 1.06 }, c: { hx: -21, hy: -31, hz: 0.7, ox: -4, oy: -42, oz: 0.5, q: 0, tw: -0.27, dx: -8, sq: 1.02 }, f: { hx: -20, hy: -32, hz: 0.7, ox: -3, oy: -43, oz: 0.5, q: 0, tw: -0.24, dx: -7 }, r: { hx: -16, hy: -36, hz: 0.4, ox: 9, oy: -34, wr: -2.4, q: 0, tw: 0.02, sq: 0.96 } },
    bag_of_winds: { as: 'bag_of_winds', w: BAGO(BAGW(true)), s: BAGO(() => BAGS), c: BAGC, f: (s, A) => ({ hx: -26, hy: -56 + 2 * sin(A.t * 40), ox: 26, oy: -58 - 2 * sin(A.t * 40), q2: 0.2, q: 1.3, tw: -0.08, sq: 0.97 }), r: { hx: -10, hy: -40, hz: 0.4, ox: 11, oy: -40, oz: 0.4, q: 1.9, q2: 0, tw: 0.02, sq: 0.95 } },
    /** The men in the horse do it: he gives the word. The arm with the bow goes up and comes down with every spear. */
    men_inside: { as: 'men_inside', face: 'open', w: drawn({ hx: -29, hy: -52, wr: 2.6, ox: 12, oy: -40, q: 0, tw: 0.02, sq: 1 }, { hx: -24, hy: -76, wr: 2.0, ox: 17, oy: -34, tw: 0.17, dx: 5, sq: 1.05 }), s: { hx: -30, hy: -62, wr: 2.6, q: 0, tw: 0 }, c: { hx: -34, hy: -42, hz: 0.3, wr: 3.3, ox: 20, oy: -34, q: 0, tw: -0.18, dx: -5, sq: 0.96 }, f: { hx: -33, hy: -40, wr: 3.4, ox: 20, oy: -34, q: 0, tw: -0.15, dx: -4 }, r: { hx: -26, hy: -36, wr: 2.8, ox: 17, oy: -30, q: 0, sq: 0.96 } },
    ramp_drop: { as: 'ramp_drop', face: 'grit', w: drawn({ hx: -28, hy: -46, wr: 2.8, ox: 14, oy: -40, q: 0, tw: 0.02, sq: 1 }, { hx: -30, hy: -66, wr: 2.2, ox: 27, oy: -58, tw: -0.2, dx: -6, sq: 1.05 }), s: { hx: -31, hy: -60, wr: 2.6, q: 0, tw: 0 }, c: { hx: -25, hy: -30, wr: 3.5, ox: 22, oy: -28, q: 0, tw: 0.16, dx: 4, sq: 0.86 }, f: { hx: -28, hy: -40, wr: 3.2, ox: 23, oy: -40, q: 0, tw: 0.08, sq: 1.02 }, r: { hx: -27, hy: -38, wr: 2.9, ox: 16, oy: -32, q: 0, sq: 0.97 } }
  };

  /* ============================================================ the Wooden Horse */
  const FK = 0.7, RS = 1.16, W1 = '#96603A', W2 = '#824F2E', W3 = '#A87046', FRONT = '#B07A4C', GLOW = '#FFD23F', RIB = '#A8443A', PALE = mix(W3, '#FFE3B0', 0.24);
  /** The camera of the approved picture: x forward (to our left and towards us), y to his near side, z up. */
  const Q3 = (() => { const f = 620, ca = cos(0.92), sa = sin(0.92), cp = cos(0.2), sp = sin(0.2); return (x, y, z) => { const x0 = -x * sa + y * ca, D = x * ca + y * sa, d = D * cp + z * sp, k = f / (f - d); return [x0 * k, (D * sp - z * cp) * k, k]; }; })();
  const CZ = 74, XB = -76, XF = 56, TB = (() => { const cp = cos(0.13), sp = sin(0.13); return (x, y, z) => { const dx = x + 56, dz = z - 22; return [-56 + dx * cp - dz * sp, y, 22 + dx * sp + dz * cp]; }; })(), B3 = (x, y, z) => { const p = TB(x, y, z); return Q3(p[0], p[1], p[2]); }, fp = (y, z) => B3(XF, y, CZ + z);
  function hullOf(P) { const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), Z = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = []; for (const p of S) { while (lo.length > 1 && Z(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of S.reverse()) { while (up.length > 1 && Z(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } lo.pop(); up.pop(); return lo.concat(up); }
  /** A timber from a to b, wa and wb thick, with grain. */
  function timber(c, a, b, wa, wb, col) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; toon(c, (cc) => polyg(cc, [[a[0] + nx * wa, a[1] + ny * wa], [b[0] + nx * wb, b[1] + ny * wb], [b[0] - nx * wb, b[1] - ny * wb], [a[0] - nx * wa, a[1] - ny * wa]]), col, { sh: 2.6 }); tLine(c, (cc) => { for (const [k, u, v] of [[-0.34, 0.16, 0.6], [0.3, 0.36, 0.84]]) { cc.moveTo(lerp(a[0], b[0], u) + nx * wa * k, lerp(a[1], b[1], u) + ny * wa * k); cc.lineTo(lerp(a[0], b[0], v) + nx * wb * k, lerp(a[1], b[1], v) + ny * wb * k); } }, dk(col, 0.32), 1.5); }
  const nail = (c, x, y, r) => toon(c, (cc) => circ(cc, x, y, r || 2), '#D9C9A2', { sh: 0, lw: 1.4 });
  const sec = (x) => 0.8 + 0.2 * Math.sqrt(Math.max(0, 1 - Math.pow((x + 8) / 72, 2))), ringAt = (x, a) => { const k = sec(x), ca = cos(a), sa = sin(a); return B3(x, Math.sign(ca) * Math.pow(Math.abs(ca), 0.7) * 38 * k, CZ + Math.sign(sa) * Math.pow(Math.abs(sa), 0.7) * 31 * k); }, ring = (x) => { const L = []; for (let i = 0; i < 28; i++) L.push(ringAt(x, i / 28 * TAU)); return L; };
  const HOLE = [fp(-20, 15), fp(20, 15), fp(20, -15), fp(-20, -15)], FRAME = [fp(-24.6, 19.6), fp(24.6, 19.6), fp(24.6, -19), fp(-24.6, -19)];
  /** The barrel: boards from end to end, light in the gaps, two ropes, a mended place, the round chest with the hatch shut. */
  function barrelPart(c) {
    const sil = hullOf(ring(XB).concat(ring(-60), ring(-36), ring(-8), ring(24), ring(XF))), barrel = (cc) => polyg(cc, sil); toon(c, barrel, W1, { sh: 0 });
    const AS = [1.86, 1.36, 0.92, 0.5, 0.08, -0.36, -0.86, -1.4], strip = (cc, a0, a1) => { for (let i = 0; i <= 10; i++) { const p = ringAt(lerp(XB, XF, i / 10), a0); if (i) cc.lineTo(p[0], p[1]); else cc.moveTo(p[0], p[1]); } for (let i = 10; i >= 0; i--) { const p = ringAt(lerp(XB, XF, i / 10), a1); cc.lineTo(p[0], p[1]); } cc.closePath(); }, along = (cc, a, x0, x1, n) => { for (let j = 0; j <= n; j++) { const p = ringAt(lerp(x0, x1, j / n), a); if (j) cc.lineTo(p[0], p[1]); else cc.moveTo(p[0], p[1]); } };
    clipTo(c, barrel, () => {
      AS.slice(0, -1).forEach((a, i) => { c.fillStyle = K.tc(dk([W3, W1, W3, W2, W1, W2, W2][i], i > 4 ? 0.16 : 0)); c.beginPath(); strip(c, a, AS[i + 1]); c.fill(); });
      AS.slice(1, -1).forEach((a, i) => tLine(c, (cc) => along(cc, a, XB, XF, 10), TINK, i === 1 || i === 3 ? 5.4 : 2.4)); for (const [a, x0, x1] of [[0.92, -44, 14], [0.08, -66, 14], [0.08, 34, 46]]) tLine(c, (cc) => along(cc, a, x0, x1, 8), GLOW, 2.4);
      tLine(c, (cc) => { for (const [a, x0, x1] of [[1.14, -40, -8], [0.7, -10, 24], [0.3, -46, -20], [0.26, 10, 34], [-0.12, -22, 6], [-0.6, -40, -16], [-0.6, 6, 30]]) { const p = ringAt(x0, a), n = ringAt(x1, a), m = ringAt((x0 + x1) / 2, a + 0.05); cc.moveTo(p[0], p[1]); cc.quadraticCurveTo(m[0], m[1], n[0], n[1]); } }, dk(W2, 0.3), 1.5);
      const e0 = B3(XB, 0, CZ), e1 = B3(XF, 0, CZ), l = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]), nx = -(e1[1] - e0[1]) / l, ny = (e1[0] - e0[0]) / l, far = (x, a) => { const p = ringAt(x, a); return p[0] * nx + p[1] * ny; };
      for (const x of [-46, 26]) { let hi = 0, lo = 0; for (let a = -3; a <= 3; a += 0.05) { if (far(x, a) > far(x, hi)) hi = a; if (far(x, a) < far(x, lo)) lo = a; } const L = []; for (let i = 0; i <= 9; i++) { const p = ringAt(x, lerp(lo, hi, i / 9)), k = i === 0 ? -9 : i === 9 ? 9 : 0; L.push([p[0] + nx * k, p[1] + ny * k]); } rope(c, L, 5, HEMP, 2); }
    });
    c.beginPath(); barrel(c); line(c, TINK, 3.2);
    { const p = [ringAt(-22, 0.68), ringAt(-2, 0.62), ringAt(-1, 0.3), ringAt(-21, 0.36)]; toon(c, (cc) => polyg(cc, p), PALE, { sh: 1.4, lw: 2.2 }); for (const [u, v] of [[0.14, 0.24], [0.86, 0.2], [0.14, 0.78], [0.86, 0.76]]) nail(c, lerp(lerp(p[0][0], p[1][0], u), lerp(p[3][0], p[2][0], u), v), lerp(lerp(p[0][1], p[1][1], u), lerp(p[3][1], p[2][1], u), v), 1.6); }
    const front = (cc) => polyg(cc, ring(XF)); toon(c, front, FRONT, { sh: 5 });
    clipTo(c, front, () => { for (const y of [-20, 20]) tLine(c, (cc) => { const p = fp(y, 40), n = fp(y, -40); cc.moveTo(p[0], p[1]); cc.lineTo(n[0], n[1]); }, TINK, 2.4); tLine(c, (cc) => { for (const [y, z0, z1] of [[-27, 12, -8], [27, 16, -6], [28.6, -2, -18]]) { const p = fp(y, z0), n = fp(y, z1); cc.moveTo(p[0], p[1]); cc.lineTo(n[0], n[1]); } }, dk(FRONT, 0.3), 1.5); });
    toon(c, (cc) => polyg(cc, FRAME), '#7A4A2A', { sh: 0, lw: 2.6 }); toon(c, (cc) => polyg(cc, HOLE), W3, { sh: 2, lw: 2.6 }); tLine(c, (cc) => { for (const y of [-6.6, 6.6]) { const p = fp(y, 15), n = fp(y, -15); cc.moveTo(p[0], p[1]); cc.lineTo(n[0], n[1]); } }, TINK, 1.8);
    tLine(c, (cc) => { const p = fp(-18.4, -12), n = fp(-18.4, 13.4), m = fp(18.4, 13.4); cc.moveTo(p[0], p[1]); cc.lineTo(n[0], n[1]); cc.lineTo(m[0], m[1]); }, GLOW, 1.7); { const p = fp(11, 3); toon(c, (cc) => circ(cc, p[0], p[1], 2.6), '#D9C9A2', { sh: 0, lw: 1.4 }); }   // it does not shut well: a crack of light
  }
  /** What is behind the hatch: light and two men with helmets. */
  function insidePart(c) {
    toon(c, (cc) => polyg(cc, FRAME), '#7A4A2A', { sh: 0, lw: 2.6 }); const H = (cc) => polyg(cc, HOLE); toon(c, H, '#FFC93A', { sh: 0, lw: 2.6 });
    clipTo(c, H, () => { const m = fp(0, 6); c.fillStyle = '#FFE896'; c.beginPath(); ell(c, m[0], m[1], 13, 9, 0); c.fill(); });
    c.beginPath(); H(c); line(c, TINK, 2.6);
  }
  function manPart(c) { const r = 7, D = '#4A3444'; toon(c, (cc) => { cc.moveTo(-r, r * 2.4); cc.lineTo(-r, 0); cc.quadraticCurveTo(-r, -r, -1.6, -r); cc.quadraticCurveTo(1, -r - 6, 7, -r - 3.4); cc.quadraticCurveTo(4.6, -r - 1.4, 4, -r * 0.86); cc.quadraticCurveTo(r, -r * 0.5, r, 0); cc.lineTo(r, r * 2.4); cc.closePath(); }, D, { sh: 0, lw: 1.7 });
    for (const sd of [-1, 1]) { c.fillStyle = '#FFFFFF'; c.beginPath(); ell(c, -1 + sd * 3, 0.4, 2.5, 2.8, 0); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, -1.7 + sd * 3, 0.9, 1.3); c.fill(); } tLine(c, (cc) => { cc.moveTo(-6.4, -4); cc.lineTo(-1, -1.6); cc.lineTo(4.6, -4); }, D, 2.4); }
  const lancePart = (c) => { tInkLine(c, (cc) => { cc.moveTo(0, 0); cc.lineTo(64, 0); }, '#B98A54', 3.4); toon(c, (cc) => { cc.moveTo(62, -4.4); cc.lineTo(80, 0); cc.lineTo(62, 4.4); cc.quadraticCurveTo(65, 0, 62, -4.4); cc.closePath(); }, '#E6EDF4', { sh: 0, lw: 2 }); tInkLine(c, (cc) => { cc.moveTo(56, 0); cc.lineTo(61, 0); }, RIB, 4.4); };
  // the neck: boards on top of each other; n = [x, z, half length, half width]
  const nk = (i) => { const u = i / 5; return [lerp(40, 90, Math.pow(u, 0.9)), lerp(CZ + 19, CZ + 52, u), lerp(24, 15, u), lerp(23, 14, u)]; }, NP = B3(40, 0, CZ + 14), KN = (() => { const n = nk(1.5), a = B3(n[0] + n[2] + 2, n[3] + 1, n[1] + 4), e = B3(n[0] - n[2] - 1, n[3] + 1, n[1] + 6); return [lerp(a[0], e[0], 0.3), lerp(a[1], e[1], 0.3)]; })();
  function neckPart(c) {
    for (let i = 0; i < 5; i++) { const n = nk(i), m = nk(i + 1), j = [0, 2.6, -1.6, 2, 0][i], P = []; for (const [q, z] of [[n, n[1] - 1], [m, m[1]]]) for (const u of [-1, 1]) for (const v of [-1, 1]) P.push(B3(q[0] + u * (q[2] + j), v * q[3], z)); toon(c, (cc) => polyg(cc, hullOf(P)), [W1, W3, W2][i % 3], { sh: 3, lw: 2.6 }); const f = B3(n[0] + n[2] + j, n[3], (n[1] + m[1]) / 2), g = B3(n[0] - n[2] - j + 5, n[3], (n[1] + m[1]) / 2); nail(c, f[0] + 4.4, f[1], 1.5); nail(c, g[0] - 2, g[1], 1.5); }
    const n = nk(1.5), a = B3(n[0] + n[2] + 2, -n[3], n[1] + 5), b = B3(n[0] + n[2] + 2, n[3] + 1, n[1] + 4), e = B3(n[0] - n[2] - 1, n[3] + 1, n[1] + 6), w = 5.4; toon(c, (cc) => polyg(cc, [[a[0] - 1, a[1] - w], [b[0], b[1] - w], [e[0] + 1, e[1] - w], [e[0] + 1, e[1] + w], [b[0], b[1] + w], [a[0] - 1, a[1] + w]]), RIB, { sh: 2, lw: 2.5 });
  }
  const tailsPart = (c) => { toon(c, (cc) => lock(cc, 0, 0, 24, 20, 9, -5), RIB, { sh: 1, lw: 2.3 }); toon(c, (cc) => lock(cc, 0, 0, 10, 27, 9, 4), RIB, { sh: 1, lw: 2.3 }); };
  function bowTie(c) { for (const [sd, r] of [[-1, 0.3], [1, -0.16]]) toon(c, (cc) => { cc.save(); cc.rotate(r); cc.moveTo(0, 0); cc.bezierCurveTo(sd * 8, -15, sd * 23, -13, sd * 21, -2); cc.bezierCurveTo(sd * 21, 8, sd * 8, 7, 0, 0); cc.closePath(); cc.restore(); }, RIB, { sh: 1.8, lw: 2.4, hl: [sd * 13, -6, 3, 1.4, sd * 0.4] }); toon(c, (cc) => circ(cc, 0, 0, 4.8), mix(RIB, '#FFFFFF', 0.14), { sh: 1, lw: 2.2 }); }
  // the head: a long box of boards that looks at us; l along the nose, z up from the nose line
  const HP = (() => { const n = nk(5); return [n[0] - 2, n[1] + 5]; })(), H3 = (l, y, z) => { const cs = cos(0.5), ss = sin(0.5), x = l * cs + z * ss, z1 = -l * ss + z * cs; return B3(HP[0] + x * cs - y * ss, x * ss + y * cs, HP[1] + z1); }, HB = H3(-8, 0, -6), box = (l0, l1, y0, y1, a0, a1, b0, b1) => [H3(l0, -y0, a0), H3(l0, y0, a0), H3(l1, -y1, a1), H3(l1, y1, a1), H3(l0, -y0, b0), H3(l0, y0, b0), H3(l1, -y1, b1), H3(l1, y1, b1)], FORE = H3(-13, 0, 15), JAW = H3(2, 0, -10);
  const jawPart = (c) => toon(c, (cc) => polyg(cc, hullOf(box(0, 50, 11, 9, -8, -13, -20, -22))), W2, { sh: 2.4, lw: 2.8 });
  function headPart(c) {
    for (const sd of [-1, 1]) { const p = H3(-11, sd * 12, 14), a = sd < 0 ? -0.34 : 0.42, ear = (k) => (cc) => { cc.save(); cc.translate(p[0], p[1] - (1 - k) * 9); cc.rotate(a); cc.scale(k, k); cc.moveTo(-7.4, 5); cc.lineTo(-7.8, -9); cc.lineTo(-0.6, -26); cc.lineTo(7.4, -10); cc.lineTo(7, 5); cc.closePath(); cc.restore(); }; toon(c, ear(1), sd < 0 ? W2 : W3, { sh: 2, lw: 2.8 }); c.fillStyle = K.tc(dk(W2, 0.42)); c.beginPath(); ear(0.5)(c); c.fill(); }
    const S = box(-16, 60, 18, 12, 16, 9, -16, -11), side = (idx) => (cc) => polyg(cc, idx.map((i) => S[i])); toon(c, (cc) => polyg(cc, hullOf(S)), W1, { sh: 0, lw: 3 }); toon(c, side([1, 3, 7, 5]), W1, { sh: 3, lw: 2.2 }); toon(c, side([0, 1, 3, 2]), FRONT, { sh: 2.4, lw: 2.2 }); toon(c, side([2, 3, 7, 6]), W3, { sh: 2.4, lw: 2.4 });
    for (const [y0, y1] of [[-6, -4], [7, 4.6]]) { const p = H3(-14, y0, 16.4), n = H3(58, y1, 9.4); tLine(c, (cc) => { cc.moveTo(p[0], p[1]); cc.lineTo(n[0], n[1]); }, TINK, 2); }
    const f = (y, z) => H3(60, y, z); for (const sd of [-1, 1]) { const p = f(sd * 6, 3.4); toon(c, (cc) => ell(cc, p[0], p[1], 3, 3.8, sd * 0.3), '#2A1A20', { sh: 0, lw: 1.4 }); }
    const m = [f(-10, -5), f(10, -5), f(10, -11), f(-10, -11)]; toon(c, (cc) => polyg(cc, m), '#FFF6E0', { sh: 0, lw: 2 }); tLine(c, (cc) => { for (const u of [0.25, 0.5, 0.75]) { cc.moveTo(lerp(m[0][0], m[1][0], u), lerp(m[0][1], m[1][1], u)); cc.lineTo(lerp(m[3][0], m[2][0], u), lerp(m[3][1], m[2][1], u)); } }, TINK, 1.6);
    const E = []; for (const sd of [-1, 1]) { const p = H3(6, sd * 14.6, 13), k = p[2]; E.push(p[0], p[1]); toon(c, (cc) => ell(cc, p[0], p[1], 7.6 * k, 8.4 * k, sd * 0.2), GLOW, { sh: 0, lw: 2.8 }); c.fillStyle = '#FFF3B8'; c.beginPath(); circ(c, p[0] - 1.6, p[1] - 1.8, 3.2 * k); c.fill(); c.fillStyle = TINK; c.beginPath(); ell(c, p[0] - sd * 1.2, p[1] + 1.8, 2.7 * k, 3.4 * k, 0); c.fill(); brow(c, sd, 0); }
    { const p = H3(2, 13, -13); nail(c, p[0], p[1], 3); } return { eyes: E };
  }
  function brow(c, sd, dn) { const i0 = H3(9, sd * 2.6, 17 - dn), i1 = H3(-4, sd * 24, 17 - dn * 0.8); timber(c, i0, i1, 4.2, 5, W3); nail(c, lerp(i0[0], i1[0], 0.2), lerp(i0[1], i1[1], 0.2), 1.6); nail(c, lerp(i0[0], i1[0], 0.8), lerp(i0[1], i1[1], 0.8), 1.6); }
  /** Shut lids of board: he is dazed, or gapes after the arrow. */
  function lidsPart(c) { for (const sd of [-1, 1]) { const p = H3(6, sd * 14.6, 13), k = p[2]; toon(c, (cc) => { cc.ellipse(p[0], p[1], 7.8 * k, 8.6 * k, sd * 0.2, PI, TAU); cc.closePath(); }, W2, { sh: 0, lw: 2.4 }); } }
  const maneLock = (c) => { rope(c, [[-3, 0], [10, -9], [20, -5], [26, 6]], 7, HEMP, 2.4); toon(c, (cc) => { lock(cc, 26, 4, 31, 15, 5, 1); lock(cc, 25.6, 4, 23, 16, 5, -1); }, HEMP, { sh: 0.6, lw: 1.8 }); };
  const forePart = (c) => { for (const q of [[14, -13, 25, -7, 34, 4], [10, -8, 21, -1, 28, 10], [15, -5, 24, 5, 28, 17]]) rope(c, [[0, 0], [q[0], q[1]], [q[2], q[3]], [q[4], q[5]]], 6.4, HEMP, 2.3); };
  // the wheels: nailed boards, out of round, the hub not in the middle
  const WR = 24, OFFC = 2.3, wob = (a) => WR * (1 + 0.062 * cos(2 * a) + 0.03 * sin(5 * a + 1)), WOUT = (() => { const L = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; L.push([OFFC + cos(a) * wob(a), sin(a) * wob(a)]); } return L; })(), SUP = (() => { const T = []; for (let j = 0; j < 48; j++) { const r = j / 48 * TAU, ca = cos(r), sa = sin(r); T.push(Math.max.apply(null, WOUT.map((p) => p[0] * sa + p[1] * ca))); } return T; })();
  const sup = (r) => { const f = fract(r / TAU) * 48, i = Math.floor(f); return lerp(SUP[i % 48], SUP[(i + 1) % 48], f - i); };   // how high the hub stands at this turn
  const wheelPart = (dark) => (c) => {
    const col = dark ? dk(W2, 0.2) : W2, F = (cc) => polyg(cc, WOUT); toon(c, F, col, { sh: 0, lw: 3 });
    clipTo(c, F, () => { c.fillStyle = K.tc(dk(col, 0.14)); c.fillRect(-30, -9, 60, 17); tLine(c, (cc) => { for (const v of [-9, 8]) { cc.moveTo(-28, v); cc.lineTo(30, v * 0.96); } }, TINK, 2.2); tLine(c, (cc) => { for (const [u0, u1, v] of [[-17, -3, 15], [2, 17, -1], [-12, 5, -16]]) { cc.moveTo(u0, v); cc.lineTo(u1, v); } }, dk(col, 0.34), 1.5); });
    for (const u of [-12, 13]) { toon(c, (cc) => cc.rect(u - 3.2, -18, 6.4, 36), mix(col, '#FFE3B0', 0.3), { sh: 0, lw: 2 }); for (const v of [-13, 0, 13]) nail(c, u, v, 1.6); }
    toon(c, (cc) => circ(cc, 0, 0, 5.6), '#5A4636', { sh: 1, lw: 2 }); nail(c, 0, 0, 2.2);
  };
  const rimPart = (dark) => (c) => toon(c, (cc) => polyg(cc, WOUT), dk(dark ? dk(W2, 0.2) : W2, 0.4), { sh: 0, lw: 3 });   // for the picture on the card only
  const LB = 40, thighPart = (d) => (c) => { const f = (h) => (d ? dk(h, 0.24) : h); timber(c, [0, 0], [LB, 0], 11, 9.4, d ? f(W2) : W3); toon(c, (cc) => circ(cc, LB, 0, 9.2), d ? f(W3) : mix(W3, '#FFE3B0', 0.2), { sh: 1.6 }); nail(c, LB, 0, 2.6); }, shankPart = (d) => (c) => timber(c, [0, 0], [LB, 0], 8.6, 7.2, d ? dk(W1, 0.24) : W1);
  /** Where his legs hang and his wheels stand: hip on the body, hub [x, y, z, radius]; ph = the turn his wheel is ahead. */
  const LEGS = (() => { const L = { bf: [-52, -1, -64, 46, -58, -34, 23, 23, 0.36], ff: [30, -1, 48, 50, 44, -34, 23, 22.4, 0.72], bn: [-52, 1, -68, 48, -60, 42.6, 24, 24, 0], fn: [28, 1, 52, 66, 60, 42.6, 25, 25, 0.5] }, R = {};
    for (const n in L) { const q = L[n], sd = q[1], h = TB(q[0], sd * 26, CZ - 14), a = Q3(h[0], h[1], h[2]), k = Q3(q[2], sd * 30, q[3]), z0 = n === 'fn' ? 47 : q[6], e0 = Q3(q[4], sd * 30, z0), hub = Q3(q[4], q[5], q[6]), fx = Q3(q[4] + 1, q[5], q[6]), dn = Q3(q[4], q[5], q[6] - 1), th = Q3(q[4], q[5] - 11, q[6]), cr = (e0[0] - a[0]) * (k[1] - a[1]) - (e0[1] - a[1]) * (k[0] - a[0]); R[n] = { hip: a, l1: Math.hypot(k[0] - a[0], k[1] - a[1]), l2: Math.hypot(e0[0] - k[0], e0[1] - k[1]), bend: cr > 0 ? 1 : -1, hub, fx: [fx[0] - hub[0], fx[1] - hub[1]], dn: [dn[0] - hub[0], dn[1] - hub[1]], th: [th[0] - hub[0], th[1] - hub[1]], in: [(e0[0] - Q3(q[4], q[5], z0)[0]), (e0[1] - Q3(q[4], q[5], z0)[1])], r: q[7] / WR, ph: q[8], far: sd < 0 }; }
    return R; })();
  const P0 = Q3(-56, 0, 22), TAILB = B3(XB + 2, 0, CZ + 20), FEET = B3(-30, 4, 104), HATCH = fp(0, 0);
  /** Rope ends that hang live, all in one drawing: L = lists of points, w thick. */
  // SPEED: filled bands, not strokes. T: the tufts at their ends, [x, y, tip x, tip y, width, bend].
  function ropes(ctx, R, L, w, T) {
    const C = L.map((P) => { const Q = [], n = P.length; for (let i = 0; i <= 9; i++) { const f = i / 9 * (n - 1), k = Math.min(n - 2, Math.floor(f)), u = f - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(n - 1, k + 2)], h = (z) => b[z] + 0.5 * u * (c[z] - a[z] + u * (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z] + u * (3 * (b[z] - c[z]) + d[z] - a[z]))); Q.push([h(0), h(1)]); } return Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(9, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [q[0], q[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l]; }); });
    const band = (h, g) => { ctx.beginPath(); for (const Q of C) { for (let i = 0; i <= 9; i++) { const q = Q[i], x = q[0] - q[3] * h, y = q[1] + q[2] * h; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } for (let i = 9; i >= 0; i--) ctx.lineTo(Q[i][0] + Q[i][3] * h, Q[i][1] - Q[i][2] * h); ctx.closePath(); } for (const t of T || []) { const l = Math.hypot(t[2] - t[0], t[3] - t[1]) || 1, a = (t[2] - t[0]) / l * g, b = (t[3] - t[1]) / l * g; lock(ctx, t[0] - a, t[1] - b, t[2] + a * 1.8, t[3] + b * 1.8, t[4] + g * 2, t[5]); } };
    band(w / 2 + 2.6, 2); ctx.fillStyle = TINK; ctx.fill(); band(w / 2, 0); ctx.fillStyle = K.rigCol(HEMP, R.fl); ctx.fill(); if (R.far) return;
    ctx.beginPath(); for (const Q of C) for (let i = 1; i < 9; i += 1) { const q = Q[i], ux = q[2] * w * 0.4, uy = q[3] * w * 0.4, x0 = q[0] - ux - uy, y0 = q[1] - uy + ux, x1 = q[0] + ux + uy, y1 = q[1] + uy - ux, a = q[2] * w * 0.13, b = q[3] * w * 0.13; ctx.moveTo(x0 - a, y0 - b); ctx.lineTo(x1 - a, y1 - b); ctx.lineTo(x1 + a, y1 + b); ctx.lineTo(x0 + a, y0 + b); ctx.closePath(); } ctx.fillStyle = K.rigCol(dk(HEMP, 0.36), R.fl); ctx.fill();
  }

  const bump = (p, a, b) => (p <= a || p >= b ? 0 : sin(PI * (p - a) / (b - a))), H = {};
  const pc = (x0, y0, w, h, draw, more) => Object.assign({ box: { x0, y0, w, h }, draw }, more);
  MOUNTS.wooden_horse = { r() { /* RIG draws it */ }, box: { x0: -110, y0: -150, w: 220, h: 165 }, rate: 2, size: 250, fate: 'flee', body: [2, -58, 66, 34] }; K.MOUNT_OF.odysseus = 'wooden_horse';
  // SPEED: a picture put down costs as much as a hundred dots of width whatever its size, so what moves together is one picture: the mane in two bunches, the two men, the barrel with its hatch open.
  const MP = (i) => { const n = nk(i + 0.8); return B3(n[0] - n[2] + 3, 0, n[1] + 4); }, bunch = (L, P) => ({ L, P, box: (() => { const X = L.map((i) => MP(i)[0] - P[0]), Y = L.map((i) => MP(i)[1] - P[1]); return [Math.min(...X) - 9, Math.min(...Y) - 17, Math.max(...X) - Math.min(...X) + 46, Math.max(...Y) - Math.min(...Y) + 38]; })(), draw(c) { for (const i of L) { const p = MP(i); c.save(); c.translate(p[0] - P[0], p[1] - P[1]); c.rotate(0.05 * sin(i * 2.4)); maneLock(c); c.restore(); } } }), MA = bunch([4, 3, 2], MP(3)), MB = bunch([1, 0], MP(0.5)), MEN = fp(2.1, -1.5);
  const menPart = (c) => { for (const [y, z, k] of [[-7.4, 0.4, 0.96], [11.6, -3.4, 1.04]]) { const p = fp(y, z); c.save(); c.translate(p[0] - MEN[0], p[1] - MEN[1]); c.scale(k, k); manPart(c); c.restore(); } };
  const JUT = hullOf(HOLE.concat(HOLE.map((q) => { const a = B3(XF, 0, CZ), b = B3(XF + 140, 0, CZ); return [q[0] + b[0] - a[0], q[1] + b[1] - a[1]]; }), HOLE.map((q) => { const a = B3(XF, 0, CZ), b = B3(XF + 140, 40, CZ + 30); return [q[0] + b[0] - a[0], q[1] + b[1] - a[1]]; }), HOLE.map((q) => { const a = B3(XF, 0, CZ), b = B3(XF + 140, -40, CZ - 40); return [q[0] + b[0] - a[0], q[1] + b[1] - a[1]]; })));   // out of the hole and forward: where a spear can be seen
  RIG.wooden_horse = {
    h: 108, lw: 3.2, seat: [FEET[0] * FK, (FEET[1] - 25 * RS) * FK], tau: { step: 0.15, op: 0.05, rp: 0.035, up: 0.06, nk: 0.09, hd: 0.07, jaw: 0.05, amp: 0.1 }, mode: K.mtMode, rider: K.mtRider, rear: true, hers: { men_inside: 1, ramp_drop: 1, twelve_axes: 1, hot_stake: 1, bag_of_winds: 1 }, kin: {}, brake: { by: 3, pitch: -0.05, up: 0.25, amp: 0.2, nk: 0.12 },
    pieces: {
      barrel: pc(-84, -142, 178, 122, barrelPart), barrelo: pc(-84, -142, 178, 122, (c) => { barrelPart(c); insidePart(c); }), men: pc(-27, -21, 54, 44, menPart), lance: pc(-4, -8, 88, 16, lancePart), neck: pc(-96, -168, 118, 88, neckPart), bowtie: pc(-26, -18, 52, 34, bowTie), tails: pc(-8, -8, 40, 42, tailsPart), jaw: pc(-134, -152, 80, 62, jawPart), head: pc(-144, -206, 112, 112, headPart), lids: pc(-130, -178, 84, 56, lidsPart),
      mane: pc(...MA.box, MA.draw), mane2: pc(...MB.box, MB.draw), fore: pc(-6, -20, 48, 46, forePart), wheel: pc(-31, -31, 64, 62, wheelPart(false)), wheelf: pc(-31, -31, 64, 62, wheelPart(true)), thigh: pc(-4, -15, 58, 30, thighPart(false)), thighf: pc(-4, -15, 58, 30, thighPart(true)),
      rump: pc(-46, -118, 92, 90, (c) => rumpPart(c, false)), rneck: pc(-44, -212, 88, 122, rearNeck), owl: pc(-13, -16, 26, 28, owlPart)
    },
    rest: K.mtRest({ step: 2.0, amp: 1, up: 0, op: 0, rp: 0, nk: 0, hd: 0, wide: 0 }),
    moves: {
      // the men inside: he throws out his chest, a crack of light, the hatch falls open, then he lunges with every spear
      men_inside: { fs: 0.2, w: (s, A) => { const e = e01(s), g = num(s.hitI, 0) > 0 || H.open ? 1 : ease(seg(e, 0.12, 0.62)); return { up: 0.12 + 0.16 * e, bz: -14 - 16 * e, pitch: 0.03 * e, nk: 0.1 + 0.16 * e, hd: 0.06 + 0.1 * e, jaw: 0.2 * e, op: g, step: 2 - 0.5 * e, amp: 0.4, roll: 0.012 * sin(A.t * 37) * e }; }, s: { op: 1, up: 0.1, bz: 0, nk: 0.1, amp: 0.2 }, c: { op: 1, up: 0, bz: 26, by: 5, pitch: -0.09, nk: 0.2, hd: 0.2, jaw: 0.45, step: 2.8, amp: 0.2, sx: 1.03 }, f: { op: 1, bz: 18, by: 3, pitch: -0.06, nk: 0.16, hd: 0.14, jaw: 0.3, amp: 0.3 }, r: (s, A) => ({ op: 0.86 + 0.07 * sin(A.t * 9), by: 3, pitch: -0.03, nk: -0.06, step: 1.2, amp: 0.5 }) },
      // the ramp: he rears, the board slides up out of the hatch, then both front wheels and the board come down at once
      ramp_drop: { fs: 0.34, w: (s, A) => { const e = e01(s); return { up: 0.2 + 0.8 * e, bz: -10 - 22 * e, nk: 0.05 + 0.1 * e, hd: -0.1 - 0.12 * e, jaw: 0.5 * seg(e, 0.4, 0.8), op: 0.06 + 0.1 * seg(e, 0.05, 0.3), rp: 0.12 + 0.33 * seg(e, 0.15, 1), step: 1.6, amp: 0.15, roll: 0.02 * sin(A.t * 23) * e }; }, s: { up: 0.6, op: 0.5, rp: 0.6, bz: 0 }, c: { up: 0, by: 11, bz: 22, pitch: -0.1, op: 1, rp: 1, nk: -0.12, hd: 0.12, jaw: 0.3, amp: 0, sx: 1.04, sy: 0.95 }, f: { up: 0.05, by: 5, bz: 16, pitch: -0.04, op: 1, rp: 1, nk: -0.05, amp: 0.2 }, r: (s, A) => { const k = ease(seg(A.T, 0.7, 1.0)); return { by: 4, bz: 10, pitch: -0.04, op: 1 - k, rp: 1 - k, nk: -0.08, step: 1.2, amp: 0.4 }; } },
      // for the king's own blows he keeps his head out of the way
      twelve_axes: { fs: 0.3, w: (s) => { const e = Math.max(e01(s), num((s.art || NONE).axes, 0)); return { by: 4 * e, bz: -24 * e, nk: -0.05 - 0.29 * e, hd: -0.02 - 0.09 * e, pitch: 0.045 * e, amp: 1 - 0.8 * e, step: 2 }; }, s: { nk: -0.24 }, c: { nk: -0.1, bz: -20, pitch: 0.06, up: 0.1, by: 2, amp: 0.1 }, f: { nk: -0.02, bz: -12, pitch: 0.03, amp: 0.3 }, r: { nk: 0.05, by: 2, step: 1.5 } },
      hot_stake: { fs: 0.34, w: (s, A) => { const e = e01(s); return { bz: -8 - 26 * e, up: 0.1 + 0.32 * e, nk: 0.06 + 0.1 * e, hd: 0.1 * e, amp: 0.4, jaw: 0.3 * e, roll: 0.012 * sin(A.t * 39) * e, step: 1.7 }; }, s: { bz: 16, up: 0.1, step: 3 }, c: { bz: 34, by: 9, pitch: -0.1, nk: -0.22, hd: 0.05, step: 3.2, amp: 0, sx: 1.03 }, f: { bz: 28, by: 5, pitch: -0.05, nk: -0.16, step: 2.6, amp: 0.2 }, r: { bz: 8, by: 3, nk: -0.05, step: 1.3 } },
      bag_of_winds: { fs: 0.4, w: (s, A) => { const e = e01(s); return { by: 5 * e, bz: -6 * e, nk: -0.08 - 0.12 * e, hd: 0.06 * e, amp: 1 - 0.8 * e, roll: 0.02 * sin(A.t * 29) * e, wide: 0.5 * e }; }, s: { by: 4 }, c: { by: 7, bz: -26, pitch: 0.05, nk: -0.2, hd: -0.1, jaw: 0.4, amp: 0, wide: 1 }, f: { by: 5, bz: -20, pitch: 0.03, nk: -0.14, amp: 0.2, wide: 0.7 }, r: { by: 2, bz: -6, step: 1.5 } },
      rider: { w: (s) => { const e = e01(s); return { by: 3 * e, bz: -18 * e, up: 0.2 * e, nk: 0.08 * e }; }, s: { by: -2 }, c: { by: 6, bz: 10, pitch: -0.05 }, f: { by: 3 }, r: { by: 2 } }
    },
    aim(s, A, Q) {
      if (!K.mtAim(this, s, A, Q)) { H.open = 0; if (A.M === 'broken') Object.assign(Q, { by: 9 + 0.8 * sin(A.t * 3), up: 0, pitch: -0.05, nk: -0.42 + 0.05 * sin(A.t * 2.1), hd: -0.16 + 0.05 * sin(A.t * 2.1 - 0.7), jaw: 0.35 + 0.1 * sin(A.t * 2.1 - 1), op: 0.62 + 0.12 * sin(A.t * 5), step: 0.4, amp: 0, wide: 1, roll: 0.03 * sin(A.t * 2.1) }); else if (A.M === 'roar') Object.assign(Q, { up: 0.75 + 0.1 * sin(A.t * 8), nk: 0.16, hd: -0.1 + 0.08 * sin(A.t * 14), jaw: 0.75 + 0.35 * sin(A.t * 14), amp: 0.2, step: 1.2 }); }
      if (A.part === 'c' && s.attack === 'men_inside') H.open = 1;
      const paid = num((s.art || NONE).paid, 0); A.beat = 0; if (paid > 0 && A.part !== 'w' && A.part !== 's' && A.part !== 'c') { const u = A.beat = ease(seg(paid, 0.02, 0.15)) * (1 - ease(seg(paid, 0.86, 0.98))), z = sin(A.t * 2.6), L = { nk: -0.34 + 0.05 * z, hd: -0.1 + 0.06 * sin(A.t * 2.6 - 0.7), jaw: 0.5 + 0.12 * z, op: 0.5 + 0.1 * z, amp: 0, step: 0.3, by: 15 + 0.8 * z, bx: 14, up: 0, pitch: -0.27 + 0.012 * z, roll: 0, wide: 1 }; for (const n in L) Q[n] = lerp(num(Q[n], 0), L[n], u); }   // a right answer: he has gone down on his front knees, his jaw hangs, his lids are shut
      K.mtLazy(this, s, A, Q);
    },
    draw: horseDraw
  };
  function owlPart(c) { toon(c, (cc) => { cc.moveTo(-10, 8); cc.quadraticCurveTo(-12.6, -6, -8.6, -14); cc.lineTo(-4, -10); cc.quadraticCurveTo(0, -11.6, 4, -10); cc.lineTo(8.6, -14); cc.quadraticCurveTo(12.6, -6, 10, 8); cc.quadraticCurveTo(0, 12, -10, 8); cc.closePath(); }, '#A98A66', { sh: 2, lw: 2.4 }); toon(c, (cc) => { circ(cc, -4.6, -3, 4.8); circ(cc, 4.6, -3, 4.8); }, '#F2E3C4', { sh: 0, lw: 1.5 }); for (const sd of [-1, 1]) { c.fillStyle = TINK; c.beginPath(); circ(c, sd * 4.4, -1.6, 2.5); c.fill(); toon(c, (cc) => { cc.arc(sd * 4.6, -3, 4.9, PI + 0.06, TAU - 0.06); cc.quadraticCurveTo(sd * 4.6, -0.6, sd * 4.6 - 4.8, -2.6); cc.closePath(); }, '#8C6F4E', { sh: 0, lw: 1.3 }); } toon(c, (cc) => { cc.moveTo(-1.8, -1); cc.lineTo(1.8, -1); cc.lineTo(0, 3.4); cc.closePath(); }, '#F2A23C', { sh: 0, lw: 1.3 }); }
  /** From behind: the round end of the barrel with its flap, and beyond it neck, ears and mane. */
  function rumpPart(c, shut) {
    const R0 = (cc) => { for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, x = Math.sign(cos(a)) * Math.pow(Math.abs(cos(a)), 0.7) * 38, y = -74 + Math.sign(sin(a)) * Math.pow(Math.abs(sin(a)), 0.7) * 35; if (i) cc.lineTo(x, y); else cc.moveTo(x, y); } cc.closePath(); }; toon(c, R0, FRONT, { sh: 5, lw: 3 });
    clipTo(c, R0, () => { tLine(c, (cc) => { for (const x of [-22, 22]) { cc.moveTo(x, -116); cc.lineTo(x, -34); } }, TINK, 2.4); tLine(c, (cc) => { for (const [x, a, b] of [[-30, -90, -64], [30, -84, -56], [-8, -48, -40], [12, -46, -40]]) { cc.moveTo(x, a); cc.lineTo(x, b); } }, dk(FRONT, 0.3), 1.5); }); rope(c, [[-37, -92], [-12, -100], [12, -100], [37, -92]], 5, HEMP, 2);
    if (shut) { toon(c, (cc) => cc.rect(-15, -88, 30, 30), '#7A4A2A', { sh: 0, lw: 2.6 }); toon(c, (cc) => cc.rect(-11.4, -84.6, 22.8, 23.4), W3, { sh: 2, lw: 2.2 }); tLine(c, (cc) => { for (const x of [-4, 4]) { cc.moveTo(x, -84); cc.lineTo(x, -62); } }, TINK, 1.6); tLine(c, (cc) => { cc.moveTo(-9.6, -64); cc.lineTo(-9.6, -83); cc.lineTo(9.6, -83); }, GLOW, 1.6); nail(c, 7.6, -72, 1.8); return; }
    toon(c, (cc) => cc.rect(-15, -88, 30, 30), '#7A4A2A', { sh: 0, lw: 2.6 }); toon(c, (cc) => cc.rect(-11.4, -84.6, 22.8, 23.4), '#FFC93A', { sh: 0, lw: 2.2 }); toon(c, (cc) => { cc.moveTo(-12.6, -60); cc.lineTo(12.6, -60); cc.lineTo(14.6, -42); cc.lineTo(-14.6, -42); cc.closePath(); }, W3, { sh: 2, lw: 2.6 }); tLine(c, (cc) => { cc.moveTo(-4.4, -59); cc.lineTo(-5, -43); cc.moveTo(4.4, -59); cc.lineTo(5, -43); }, TINK, 1.6);
  }
  function rearNeck(c) {
    for (let i = 0; i < 5; i++) { const y = -104 - i * 12, w = 24 - i * 2.4; toon(c, (cc) => cc.rect(-w + (i % 2 ? 1.6 : -1), y - 12.6, w * 2, 13.4), [W1, W3, W2][i % 3], { sh: 2, lw: 2.6 }); } toon(c, (cc) => cc.rect(-25, -128, 50, 10), RIB, { sh: 2, lw: 2.5 });
    for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 6, -180); cc.lineTo(sd * 9, -198); cc.lineTo(sd * 15, -206); cc.lineTo(sd * 20, -192); cc.lineTo(sd * 18, -178); cc.closePath(); }, W2, { sh: 2, lw: 2.8 }); toon(c, (cc) => { cc.moveTo(-19, -160); cc.lineTo(-18, -184); cc.lineTo(18, -184); cc.lineTo(19, -160); cc.closePath(); }, W1, { sh: 3, lw: 3 });
    for (let i = 0; i < 6; i++) { const y = -180 + i * 13; rope(c, [[-1, y], [i % 2 ? 9 : -9, y + 5], [i % 2 ? 11 : -11, y + 17]], 7, i % 2 ? HEMP : '#C7A96C', 2.3); }
  }
  // SPEED: the thickness of a wheel is two filled shapes, not a picture; and a wheel that turns fast is put down dot by dot, without smoothing (a smoothed, turned picture is the dearest thing on this horse). It is smooth when it stands.
  const SHANK = [W1, dk(W1, 0.24)], WO2 = WOUT.filter((q, i) => i % 2 === 0), RIMS = [W2, dk(W2, 0.2)].map((h) => [[WO2.map((q) => { const l = Math.hypot(q[0], q[1]), k = (l + 1.5) / l; return [q[0] * k, q[1] * k]; }), TINK], [WO2.map((q) => { const l = Math.hypot(q[0], q[1]), k = (l - 1.5) / l; return [q[0] * k, q[1] * k]; }), dk(h, 0.4)]]);
  /** One leg with its wheel: hip as the body holds it, the hub on the road plus lift; fold: the knee gives. */
  function leg(ctx, R, n, hip, T, lift, wide, g) {
    const L = LEGS[n], rot = (T + L.ph) * TAU, h = sup(rot) * L.r - (Math.abs(LEGS[n].r * WR) - 0) + lift, hx = L.hub[0] - L.dn[0] * h + wide * (L.far ? -3 : 7), hy = L.hub[1] - L.dn[1] * h, f = L.far ? 'f' : '', ex = hx + L.in[0], ey = hy + L.in[1], d = Math.hypot(ex - hip[0], ey - hip[1]), st = Math.max(1, d / (L.l1 + L.l2 - 1)), k = K.rigKnee(hip[0], hip[1], ex, ey, L.l1 * st, L.l2 * st, L.bend), w = 0.1 * sin(rot + L.ph * 5) * g + wide * 0.18 * sin(rot * 0.5 + L.ph * 9);
    const kx = k[0], ky = k[1], a1 = k[2], a2 = k[3]; { const c = cos(a2), n = sin(a2), l = L.l2 * st, q = (e, o) => [[-e, 8.6 + o], [l + e, 7.2 + o], [l + e, -7.2 - o], [-e, -8.6 - o]].map((z) => [kx + c * z[0] - n * z[1], ky + n * z[0] + c * z[1]]); ctx.beginPath(); polyg(ctx, q(1.5, 1.5)); ctx.fillStyle = TINK; ctx.fill(); ctx.beginPath(); polyg(ctx, q(-1.5, -1.5)); ctx.fillStyle = K.rigCol(SHANK[L.far ? 1 : 0], R.fl); ctx.fill(); } K.rigPut(ctx, R, 'thigh' + f, hip[0], hip[1], a1, 1, L.l1 * st / LB);
    const put = (p, x, y) => { ctx.save(); ctx.transform(L.fx[0] * (1 - Math.abs(w)), L.fx[1] + w * 0.5, L.dn[0] + w * 0.35, L.dn[1], x, y); if (p) { const q = ctx.imageSmoothingEnabled; if (g > 0.6) ctx.imageSmoothingEnabled = false; K.rigPut(ctx, R, p, 0, 0, rot, L.r); ctx.imageSmoothingEnabled = q; } else { ctx.rotate(rot); ctx.scale(L.r, L.r); for (const [z, c] of RIMS[L.far ? 1 : 0]) { ctx.beginPath(); polyg(ctx, z); ctx.fillStyle = K.rigCol(c, R.fl); ctx.fill(); } } ctx.restore(); };
    put(null, hx + L.th[0], hy + L.th[1]); put('wheel' + f, hx, hy); return [hx, hy, kx, ky];
  }
  /** The ramp or the hatch door: it hangs on the lower edge of the hole; th 0 = shut, up; l = how long it is. */
  function board(ctx, R, th, l, w, slats) { const a = fp(-w, -15), b = fp(w, -15), P = (u, y) => B3(XF + sin(th) * l * u, y * w * (1 + 0.1 * u), CZ - 15 + cos(th) * l * u), c = P(1, 1), d = P(1, -1), g = [mixP(a, d, 0), a]; void g; const p1 = [3 * cos(th), 5]; void p1; ctx.beginPath(); polyg(ctx, [a, b, c, d]); inked(ctx, K.rigCol(sin(th) > 0.5 ? mix(W3, '#FFE3B0', 0.12) : W3, R.fl), 5.6); ctx.beginPath(); for (const y of [-0.33, 0.33]) { const p = P(0, y), q = P(1, y); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } if (slats) for (const u of [0.22, 0.42, 0.62, 0.82]) { const p = P(u, -0.94), q = P(u, 0.94); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } line(ctx, TINK, 1.9); return [lerp(c[0], d[0], 0.5), lerp(c[1], d[1], 0.5)]; }
  const mixP = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
  const RAGS = [[-10, -46, -150, -170, 13, 0], [8, -40, 120, -190, 11, 1], [2, -28, 190, -120, 12, 2], [-4, -58, -70, -230, 10, 3], [12, -56, 210, -210, 9, 4]];
  function horseDraw(ctx, id, s, A, R, o) {
    // pictures one step finer than needed at most: he stands still in size, so the choice is made once
    { const need = clamp(R.ps * FK * 1.05, 0.25, 4), to = Math.pow(2, Math.ceil(2 * Math.log2(need * 4) - 1e-6) / 2) / 4; if (A.b > need * 1.5 || A.b < need * 0.7) { A.b = to; R.b = to; } }
    const v = A.v, t = A.t, g = A.slow, gone = num(o.gone, 0), ga = ctx.globalAlpha; { const f = A.gait; if (A.g0 != null && f < A.g0 - 0.3) A.sn = num(A.sn, 0) + 1; A.g0 = f; } const T = num(A.sn, 0) + A.gait;
    ctx.save(); const k0 = FK * (1 + v.bz * 0.006); ctx.translate(v.bx + 4 + A.hitK * 5 * A.hitS, v.bz * 0.14); ctx.scale(k0, k0);
    { const rx = num(s.roadX, 438); if (o.m0 && !o.rider && s.scene !== 'mount') { if (A.rx0 != null && rx - A.rx0 > 34 * A.dt && A.dt > 0) A.leave = true; } if (o.rider) { A.leave = false; A.turn = 0; } A.rx0 = rx; if (A.leave) A.turn = Math.min(1, num(A.turn, 0) + A.dt / 0.26); }
    const turn = num(A.turn, 0); if (turn > 0 && !o.rear) { const q = turn < 0.5 ? 1 - 1.5 * turn : 1.5 * turn - 0.5; ctx.scale(Math.max(0.24, q), 1 + 0.05 * sin(turn * PI)); }
    if (o.rear || turn >= 0.5) { horseRear(ctx, R, T, t, g); ctx.restore(); ctx.globalAlpha = ga; K.rigOut(s, 0.8, 0); return; }
    // the wheels: how high each hub stands, the near front one beats the air in every second turn
    const G2 = fract(T / 2), pr = v.amp * g, lf = 27 * pr * bump(G2, 0.02, 0.46) + 50 * v.up, lff = 9 * pr * bump(G2, 0.5, 0.86) + 42 * v.up, up = (n) => sup((T + LEGS[n].ph) * TAU) * LEGS[n].r - LEGS[n].r * WR, hb = (up('bf') + up('bn')) / 2, hf = (up('ff') + up('fn')) / 2, land = pr * Math.exp(-Math.max(0, G2 - 0.46) * 16) * (G2 > 0.46 ? 1 : 0);
    const phi = v.pitch + (hf - hb) * 0.014 * g + 0.055 * pr * bump(G2, 0, 0.5) - 0.045 * land + 0.4 * v.up + A.hitK * 0.05 * A.hitS + v.roll, dy = v.by / FK - (hb + hf) * 0.45 * g + 3 * land, dx = 1.2 * sin(T * TAU + 1) * g, cp = cos(phi), sp = sin(phi), P = (q) => { const x = q[0] - P0[0], y = q[1] - P0[1]; return [P0[0] + dx + x * cp - y * sp, P0[1] + dy + x * sp + y * cp]; };
    ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 6, 4, 96 - 16 * v.up, 24, -0.12); ctx.fill();
    if (!R.far && g > 0.3 && v.step > 0.7) { const L = []; for (let i = 0; i < 4; i++) { const u = fract(T * 0.9 + i * 0.27), p = Q3(-74 - 60 * u, i % 2 ? 40 : -34, 0), r = 9 * sin(clamp(u * 1.15, 0, 1) * PI); if (r > 1) L.push(p[0], p[1] - 3 - 12 * u, r, p[0] + r * 0.95, p[1] - 1 - 9 * u, r * 0.62); } discs(ctx, L, K.rigCol(SAND, R.fl), 2.6); }
    leg(ctx, R, 'bf', P(LEGS.bf.hip), T, 0, v.wide, g); leg(ctx, R, 'ff', P(LEGS.ff.hip), T, lff, v.wide, g);
    const seatRot = -phi * 0.55, body = () => { ctx.save(); ctx.translate(P0[0] + dx, P0[1] + dy); ctx.rotate(phi); ctx.scale(v.sx, v.sy); ctx.translate(-P0[0], -P0[1]); }; body();
    { const L = [], sw = sin((T - 0.15) * TAU) * 4 * g, s2 = sin((T - 0.32) * TAU) * 6 * g, wd = 1 + 0.12 * sin(t * 3); for (const [x, y, e] of [[44, -8, 12], [40, 14, 14], [30, 32, 10]]) L.push([[TAILB[0], TAILB[1]], [TAILB[0] + x * 0.4 * wd, TAILB[1] - 16 + y * 0.3], [TAILB[0] + x * 0.85 * wd, TAILB[1] - 8 + y * 0.8 + sw], [TAILB[0] + x * wd + s2 * 0.4, TAILB[1] + e + y + s2]]); const TT = []; for (const q of L) { const n = q[3]; TT.push([n[0], n[1] - 2, n[0] + 4 + s2 * 0.3, n[1] + 12, 5, 1], [n[0] - 1, n[1] - 2, n[0] - 5 + s2 * 0.3, n[1] + 11, 5, -1]); } ropes(ctx, R, L, 6.4, TT); }
    K.rigPut(ctx, R, v.op > 0.02 || v.rp > 0.02 ? 'barrelo' : 'barrel', 0, 0, 0, 1);
    // the hatch: light first, then the door falls, the men look out, their spears come through
    const op = clamp(v.op, 0, 1.05), rp = clamp(v.rp, 0, 1.05); H.t = t; if (op > 0.02 || rp > 0.02) {
      const men = (s.attack === 'men_inside' || A.M === 'broken' || A.part === 'r') && op > 0.3, M = s.attack === 'men_inside';
      if (men) { ctx.save(); ctx.beginPath(); polyg(ctx, HOLE); ctx.clip(); K.rigPut(ctx, R, 'men', MEN[0], MEN[1] + (1 - op) * 16 + 2.4 * sin(t * 9) * g, 0.09 * sin(t * 9 + 1.6) * g, 1); ctx.restore(); }
      if (M && op > 0.4) { const w = A.part === 'w', left = w ? (1 - e01(s)) / Math.max(0.6, num(A.telV, 1.3)) : 0, th = w ? ease(seg(left, 0.24, 0.17)) : A.part === 'c' ? 1 : 0, n0 = num(s.hitI, 0); ctx.save(); ctx.beginPath(); polyg(ctx, JUT); ctx.clip(); [[-16, 9, 5, 0], [2, 12, 12, 1], [-4, -12.6, -12, 2]].forEach(([y, z, dz, i]) => { const a = B3(XF - 2, y, CZ + z), e = B3(XF + 40, y * 1.5, CZ + z + dz), an = Math.atan2(e[1] - a[1], e[0] - a[0]), mine = i === n0 % 3, out = (w ? 0.42 + 0.1 * sin(t * 19 + i * 2) - (mine ? 0.3 * e01(s) : 0) : 0.6) + (mine ? th * 0.5 : 0); if (mine && w && left < 0.15) return; K.rigPut(ctx, R, 'lance', a[0] - cos(an) * (78 - 78 * out), a[1] - sin(an) * (78 - 78 * out), an, 0.94); }); ctx.restore(); }
      if (rp > 0.02) { const up1 = clamp(rp / 0.45, 0, 1), dn = seg(rp, 0.45, 1), l = rp <= 0.45 ? lerp(20, 78, up1) : lerp(78, 92, dn); H.ramp = board(ctx, R, rp <= 0.45 ? 0.16 - 0.1 * up1 : 0.06 + 2.42 * Math.pow(dn, 1.6), l, 21, true); } else board(ctx, R, op * 2.25, 30, 20, false);
    }
    if (o.m0 && K.rigMouth) K.rigMouth(ctx, s, o, HATCH[0] - 12, HATCH[1]); ctx.restore();
    leg(ctx, R, 'bn', P(LEGS.bn.hip), T, 0, v.wide, g); body();
    // the neck nods half a beat late, the ropes of the mane later still
    const nod = v.nk + 0.045 * sin((T - 0.2) * TAU) * g - 0.05 * land, hn = v.hd + 0.05 * sin((T - 0.32) * TAU) * g - 0.05 * land, turnAt = (p, a) => { ctx.translate(p[0], p[1]); ctx.rotate(a); ctx.translate(-p[0], -p[1]); }; ctx.save(); turnAt(NP, nod);
    for (const [n, m, i] of [['mane', MA, 3], ['mane2', MB, 0.5]]) { const q = sin((T - 0.12 - i * 0.08) * TAU) * g; K.rigPut(ctx, R, n, m.P[0], m.P[1], 0.13 * q - nod * 0.6 + 0.04 * sin(t * 5 + i), 1, 1 + 0.05 * q); }
    K.rigPut(ctx, R, 'neck', 0, 0, 0, 1); { const q = sin((T - 0.2) * TAU) * g; K.rigPut(ctx, R, 'tails', KN[0], KN[1], -0.14 * q - nod * 0.7, 1); K.rigPut(ctx, R, 'bowtie', KN[0], KN[1], 0.05 * q, 1, 1 - 0.05 * q); } ctx.restore();
    if (o.rider) { K.mtSeat(ctx, 'odysseus_king', s, A, R, [FEET[0], FEET[1] - 25 * RS, 0], seatRot, null, RS); if (s.scene === 'mount' && num(A.sat, 9) < 0.7) ragsOff(ctx, A, FEET[0], FEET[1]); }
    if (s.attack === 'men_inside' && s.handOut && s.mouthOut && s.mouthOut.t === num(s.t, 0)) { const h = s.handOut, q = s.mouthOut; h.wx = h.ox = q.x; h.wy = h.oy = q.y; }   // the spears leave the hatch, not his hands
    ctx.restore(); leg(ctx, R, 'fn', P(LEGS.fn.hip), T, lf, v.wide, g); body(); turnAt(NP, nod); turnAt(HB, hn);
    { const q = sin((T - 0.3) * TAU) * g; K.rigPut(ctx, R, 'fore', FORE[0], FORE[1], 0.12 * q - nod * 0.5 - hn * 0.5, 1); } ctx.save(); turnAt(JAW, -0.5 * v.jaw); K.rigPut(ctx, R, 'jaw', 0, 0, 0, 1); ctx.restore(); { const e = K.rigPut(ctx, R, 'head', 0, 0, 0, 1); if (num(s.telegraph, 0) > 0.02 || num(s.thrall, 1) > 0.05) K.mtEyes(ctx, e, s, 8); }
    if (A.M === 'broken' || num(A.beat, 0) > 0.5 && fract(t * 0.6) > 0.16 || !o.rider && s.scene !== 'mount' && fract(t * 0.5) < 0.1) K.rigPut(ctx, R, 'lids', 0, 0, 0, 1); ctx.restore();
    if (gone > 0 || !o.rider && s.scene !== 'mount') { /* the little owl has been asleep in there all the time */ const p = P(fp(0, -2)); K.rigPut(ctx, R, 'owl', p[0], p[1] + 2 + 1.5 * sin(t * 4), 0.06 * sin(t * 3), 1); }
    if ((A.part === 'c' || A.part === 'f') && s.attack === 'ramp_drop' && H.ramp) { const u = A.since, p = P(H.ramp), q = Q3(60, 42, 0); if (u < 0.14 && !s.reduced) { ctx.save(); ctx.globalAlpha *= 1 - u / 0.14; star(ctx, p[0], p[1] - 6, 36 + 120 * u, 0.2, '#FFF0B8'); ctx.restore(); } mtDust(ctx, p[0], p[1] + 6, 74, clamp(u / 0.45, 0, 1), 8, 5); mtDust(ctx, q[0], q[1] + 4, 44, clamp(u / 0.4, 0, 1), 5, 3); burst(ctx, p[0], p[1] + 4, u / 0.5, 1.9, 9); }
    if (land > 0.12 && !R.far && v.up < 0.1) { const q = Q3(60, 42, 0); mtDust(ctx, q[0], q[1] + 4, 30, clamp((G2 - 0.46) / 0.2, 0, 1), 4, 2); }
    K.mtScene(ctx, s, A, 100); ctx.restore(); ctx.globalAlpha = ga; K.rigOut(s, 0.9, 0);
  }
  /** The rags burst off him the moment he stands on the horse: under them was a king. */
  function ragsOff(ctx, A, x, y) {
    const u = clamp(num(A.sat, 0) / 0.62, 0, 1), q = u * 0.62; ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= 1 - Math.pow(u, 3); ctx.beginPath(); for (const [x0, y0, vx, vy, r, i] of RAGS) { const px = (x0 + vx * q) * 1.2, py = (y0 + vy * q + 420 * q * q) * 1.2, a = i * 1.3 + q * (i % 2 ? 9 : -8), w = r * (1 + 0.4 * sin(q * 20 + i)); for (let j = 0; j < 7; j++) { const b = a + j * TAU / 7, m = w * (j % 2 ? 0.62 : 1.15); if (j) ctx.lineTo(px + cos(b) * m, py + sin(b) * m * 0.75); else ctx.moveTo(px + cos(b) * m, py + sin(b) * m * 0.75); } ctx.closePath(); } inked(ctx, RAG, 4); if (u < 0.35) { ctx.globalAlpha *= 1 - u / 0.35; star(ctx, 0, -46, 34 + 60 * u, 0.1, '#FFF0B8'); } ctx.restore();
  }
  /** Without a rider he rolls on by himself, up the road, a squeak in every wheel; out of the flap at the back looks a sleepy owl. */
  function horseRear(ctx, R, T, t, g, put, shut) {
    put = put || ((n, x, y, r, k, kx) => K.rigPut(ctx, R, n, x, y, r, k, kx));
    const lb = [sup(T * TAU) - WR, sup((T + 0.4) * TAU) - WR], bob = -(lb[0] + lb[1]) * 0.6 * g, roll = (lb[1] - lb[0]) * 0.02 * g + 0.02 * sin(T * TAU); ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 0, 1, 56, 12, 0); ctx.fill();
    const wh = (x, y, k, i, dark) => { const r = WR * k, w = 7.6 * k, l = (sup((T + i) * TAU) - WR) * k, c = 0.05 * sin((T + i) * TAU), h = r * (1 + 0.04 * sin((T + i) * TAU * 2)); ctx.save(); ctx.translate(x, y - r - l); ctx.rotate(c); ctx.beginPath(); ctx.roundRect(-w, -h, 2 * w, 2 * h, 4 * k); inked(ctx, R.fl ? K.rigCol(dark ? dk(W2, 0.3) : W2, R.fl) : dark ? dk(W2, 0.3) : W2, 5.6); ctx.beginPath(); for (let j = 0; j < 4; j++) { const a = fract(-(T + i) + j / 4), yy = -cos(a * PI) * h; if (Math.abs(yy) < h * 0.94) { ctx.moveTo(-w, yy); ctx.lineTo(w, yy); } } line(ctx, TINK, 2); ctx.restore(); };
    wh(-34, -13, 0.8, 0.7, true); wh(34, -13, 0.8, 0.2, true); for (const sd of [-1, 1]) { put('thigh', sd * 26, -60 + bob, PI / 2 - sd * 0.2, 0.92, 0.72); } wh(-38, 0, 1, 0, false); wh(38, 0, 1, 0.4, false);
    ctx.save(); ctx.translate(0, bob); ctx.rotate(roll); put('rneck', 0, 0, 0.03 * sin((T - 0.2) * TAU) * g, 0.9); put(shut ? 'rumps' : 'rump', 0, 0, 0, 1);
    const blink = fract(t * 0.35) < 0.5 ? 0.92 : 1; if (shut == null) put('owl', 0, -71 + 1.6 * sin(t * 3), 0.09 * sin(t * 2.2), 0.95 * blink, 0.95); const L = [], q = sin((T - 0.2) * TAU) * 5 * g; for (const [x, y] of [[-30, 26], [-36, 40], [-22, 46]]) L.push([[-8, -104], [-24, -112], [x - 6 + q * 0.5, -88 + y * 0.3], [x - 6 + q, -82 + y]]); ropes(ctx, R, L, 6.4); ctx.restore();
  }

  /* ============================================================ what they send down the road */
  /** A spear out of the horse: long, whirling round its own axis, a white line behind it; gone > 0: it falls and lies on the road. */
  X.PJ.men_inside = (ctx, x, y, ang, s) => {
    const N = pen(ctx, 1), T = num(s.t, 0), off = num(s.gone, 0); ctx.save(); if (off > 0) { const u = clamp(off / 0.22, 0, 1), a = lerp(ang, ang + 0.5, u); ctx.globalAlpha *= clamp((0.75 - off) / 0.25, 0, 1); ftPut(ctx, N, 'od_spear', x, y + 20 * u * u - (off < 0.4 && off > 0.22 ? 5 * sin((off - 0.22) / 0.18 * PI) : 0), a, 1, 1); ctx.restore(); return; }
    const p1 = toC(ctx, x, y); if (!s._p0) s._p0 = p1; else if (Math.hypot(p1[0] - s._p0[0], p1[1] - s._p0[1]) > 14 * p1[2]) ang = Math.atan2(p1[1] - s._p0[1], p1[0] - s._p0[0]);   // it points the way it flies: from the hatch to you
    const k = 1.12, c = cos(ang), n = sin(ang); if (!s.reduced) { ctx.save(); ctx.globalAlpha *= 0.66; ctx.beginPath(); for (const q of [-1, 1]) { const w = 4 * q + 1.6 * sin(T * 50 + q); ctx.moveTo(x - c * 20 - n * w, y - n * 20 + c * w); ctx.lineTo(x - c * 70 - n * w * 0.3, y - n * 70 + c * w * 0.3); } line(ctx, '#FFFDF2', 2.6); ctx.restore(); }
    ctx.save(); ctx.globalAlpha *= 0.3; ctx.fillStyle = '#1A1020'; ctx.beginPath(); ctx.translate(x, y + 24); ctx.rotate(ang); ell(ctx, -8, 0, 40, 4.6, 0); ctx.fill(); ctx.restore(); ftPut(ctx, N, 'od_spear', x + c * 14, y + n * 14, ang + (s.reduced ? 0 : 0.035 * sin(T * 47)), k); ctx.restore();
  };
  FT_PIECE.od_spear = [{ x0: -62, y0: -8, w: 90, h: 16 }, (c) => { tInkLine(c, (cc) => { cc.moveTo(-58, 0); cc.lineTo(10, 0); }, '#B98A54', 3.6); tLine(c, (cc) => { cc.moveTo(-54, -0.8); cc.lineTo(4, -0.8); }, '#DDB47C', 1.1); toon(c, (cc) => { cc.moveTo(8, -5.4); cc.lineTo(26, 0); cc.lineTo(8, 5.4); cc.quadraticCurveTo(12, 0, 8, -5.4); cc.closePath(); }, '#E6EDF4', { sh: 1, lw: 2.2 }); tInkLine(c, (cc) => { cc.moveTo(1, 0); cc.lineTo(7, 0); }, RIB, 5); }];
  /** The one arrow, through all the holes: a streak of light with a bronze point; gone > 0: it falls and lies. */
  X.PJ.axe_arrow = (ctx, x, y, ang, s) => {
    const N = pen(ctx, 1), off = num(s.gone, 0); ctx.save(); if (off > 0) { const u = clamp(off / 0.2, 0, 1); ctx.globalAlpha *= clamp((0.7 - off) / 0.25, 0, 1); ftPut(ctx, N, 'od_arrow', x, y + 20 * u * u, ang + 0.7 * u, 1.3); ctx.restore(); return; }
    const c = cos(ang), n = sin(ang), L = 150, w = 6; if (!s.reduced) { ctx.beginPath(); ctx.moveTo(x + c * 24, y + n * 24); ctx.lineTo(x - n * w, y + c * w); ctx.lineTo(x - c * L, y - n * L); ctx.lineTo(x + n * w, y - c * w); ctx.closePath(); ctx.save(); ctx.globalAlpha *= 0.85; ctx.strokeStyle = TINK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#FFE08A'; ctx.fill(); ctx.restore(); ctx.beginPath(); ctx.moveTo(x + c * 20, y + n * 20); ctx.lineTo(x - n * w * 0.4, y + c * w * 0.4); ctx.lineTo(x - c * L * 0.8, y - n * L * 0.8); ctx.lineTo(x + n * w * 0.4, y - c * w * 0.4); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    ftPut(ctx, N, 'od_arrow', x + c * 6, y + n * 6, ang, 1.5); ctx.restore();
  };
  X.HAND_SHOT.men_inside = 'm'; X.HAND_SHOT.axe_arrow = 'w'; X.RIB.men_inside = 0; X.RIB.axe_arrow = 0;
  /* the axes: two blades on a stout shaft, a hole through the middle, standing on its foot */
  FT_PIECE.od_axe = [{ x0: -27, y0: -76, w: 54, h: 82 }, (c) => {
    timber(c, [0, 4], [0, -34], 3.6, 3.2, '#A8743F'); const bl = (cc) => { cc.moveTo(0, -44); cc.quadraticCurveTo(12, -46, 18, -34); cc.quadraticCurveTo(27, -51, 18, -70); cc.quadraticCurveTo(12, -60, 0, -61); cc.quadraticCurveTo(-12, -60, -18, -70); cc.quadraticCurveTo(-27, -51, -18, -34); cc.quadraticCurveTo(-12, -46, 0, -44); cc.closePath(); }; toon(c, bl, '#D29A3C', { sh: 3, lw: 2.8 });
    tLine(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 18, -37); cc.quadraticCurveTo(sd * 23.6, -52, sd * 18, -67); } }, '#FFE9B0', 2.6); toon(c, (cc) => circ(cc, 0, -52.5, 10.4), '#B87C2A', { sh: 0, lw: 2.6 }); c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); circ(c, 0, -52.5, 6); c.fill(); c.restore(); c.beginPath(); circ(c, 0, -52.5, 6); line(c, TINK, 2.6); rope(c, [[-4, -36], [4, -34]], 3.4, RIB, 1.6);
  }];
  /** The row: they fall from the far end to the near one while the lane is red, stand with the road under them, and at the end topple over one another like dominoes. */
  X.LOOK.axe_row = (ctx, x, y, s, p, sd) => {
    const st = num(s.stage, 0), w = num(s.w, 440), h = num(s.h, 66), x0 = x - w / 2, x1 = x + w / 2, run = num(s.len, 0), now = num(s.now, 0), off = st >= 9 ? clamp(1 - num(s.left, 0) / 0.5, 0, 1) : 0, u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), ga = ctx.globalAlpha, GAP = 44, FAR = x1 - 26; if (w < 60) return; X.warpOn(s); ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    if (st >= 1) { const hot = st < 9, L = []; for (let i = 0; i <= 12; i++) L.push([lerp(x0, x1, i / 12), y - h * 0.46]); for (let i = 12; i >= 0; i--) L.push([lerp(x0, x1, i / 12), y + h * 0.46]); ctx.beginPath(); L.forEach((q, i) => { const P = X.onRoad(q[0], q[1]); if (i) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]); }); ctx.closePath(); ctx.globalAlpha = ga * (1 - off) * 0.3; ctx.fillStyle = '#7A3A3A'; ctx.fill(); if (hot) { ctx.globalAlpha = ga * (0.72 + 0.28 * sin(now * 11)); ctx.strokeStyle = X.MAG; ctx.lineWidth = 3.6 * u1; ctx.stroke(); } }
    const m = ctx.getTransform(), kz = Math.hypot(m.c, m.d), N = pen(ctx, 1), D = [], first = -Math.floor((run - 4) / GAP) - 1, last = 4; N.ps = kz; N.b = K.hob ? K.hob(clamp(kz * 1.5, 0.25, 4)) : 1; let near = 0;
    for (let i = first; i <= last; i++) {
      const X0 = FAR - i * GAP - run; if (X0 > FAR + 4 || X0 < x0 - 10) continue; const u = i >= 0 && st < 9 && st < 1 ? clamp((st - 0.06 - i * 0.15) / 0.15, 0, 1) : i < 0 ? clamp((FAR + 4 - X0) / 26, 0, 1) : 1; if (u <= 0) continue; const P = X.onRoad(X0, y), c = toC(ctx, P[0], P[1]), k = kz * P[2] * 0.7; D.push([X0, c[0], c[1], k, u, i]);
    }
    const n = D.length; D.forEach((q, j) => { const [, cx, cy, k, u, i] = q, up = (1 - u * u) * 90, sh = u >= 1 && i >= 0 && st < 1 ? 0.16 * Math.exp(-(st - 0.21 - i * 0.15) * 22) * sin((st) * 130) : 0, t = off > 0 ? clamp(off * 2.1 - 1.1 * (j / Math.max(1, n - 1)), 0, 1) : 0, hum = st >= 1 && st < 1.25 ? 0.05 * sin((st - 1) * 90 + i) * (1.25 - st) * 4 : 0;
      ctx.setTransform(k, 0, 0, k, cx, cy); ctx.globalAlpha = ga * (t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1) * clamp(u * 3, 0, 1); if (u >= 1 || u > 0.3) { ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 0, 1, 16 * u, 4 * u, 0); ctx.fill(); }
      ctx.translate(0, -up); ctx.rotate(sh + hum + (1 - u) * (i % 2 ? 0.5 : -0.5)); const f = t * t; ctx.scale(1, 1 - 1.25 * Math.min(0.8, f)); ftPut(ctx, N, 'od_axe', 0, 0, 0, 1); ctx.scale(1, 1 / (1 - 1.25 * Math.min(0.8, f)));
      if (u >= 1 && t < 0.5) { const a = i >= 0 && st < 1 ? (st - 0.21 - i * 0.15) / 0.2 : 1; if (a >= 0 && a < 1) mtDust(ctx, 0, 2, 20, a, 4, i + 3); else { const F = hash(i * 3 + 1); discs(ctx, [-7, 2, 3.4 + F, 0, 3.4, 4.2, 7, 2, 3 + F], SAND, 1.8); } } });
    ctx.setTransform(m); ctx.globalAlpha = ga; ctx.restore(); void near; void sd; void p;
  };
  /** The winds let loose in a lane: one grey-white roll behind the other tears down to us, leaves and a hat in it. */
  X.lane('bag_of_winds', (ctx, kind, u, s) => {
    const q = s.q; if (!q) { windRoll(ctx, s); return; } LN.t = LN.t < performance.now() - 200 ? (LN.on = [], performance.now()) : LN.t; const l = num(s.lane, 1); if (!LN.on.includes(l)) LN.on.push(l);
    const T = num(s.t, u * 0.3), W = Math.abs(q[6] - q[0]) || 60, calm = !!s.reduced, at = (m, v) => [lerp(lerp(q[0], q[6], m), lerp(q[2], q[4], m), v), lerp(lerp(q[1], q[7], m), lerp(q[3], q[5], m), v)], kz = (v) => Math.abs(at(1, v)[0] - at(0, v)[0]) / W, fade = 1 - clamp((T - 0.18) / 0.12, 0, 1), go = clamp(T / 0.16, 0, 1); ctx.globalAlpha *= fade;
    { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const v = 1 - go * i / 8, p = at(0.06 + 0.05 * sin(v * 20 + T * 40), v * v); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); } for (let i = 8; i >= 0; i--) { const v = 1 - go * i / 8, p = at(0.94 + 0.05 * sin(v * 18 - T * 40), v * v); ctx.lineTo(p[0], p[1]); } ctx.closePath(); ctx.save(); ctx.globalAlpha *= 0.55; ctx.fillStyle = '#DCEAF0'; ctx.fill(); ctx.restore(); }
    for (let i = 4; i >= 0; i--) { const v0 = 1 - (go * 1.25 - i * 0.2), v = clamp(v0, 0, 1); if (v0 > 1) continue; const c = at(0.5, v * v), k = kz(v * v), r = W * 0.42 * k * (0.8 + 0.2 * sin(i * 3)), a = -T * (calm ? 3 : 26) + i; ctx.beginPath(); ctx.moveTo(c[0] - r, c[1] + r * 0.2); ctx.bezierCurveTo(c[0] - r * 1.1, c[1] - r * 1.05, c[0] + r * 1.1, c[1] - r * 1.05, c[0] + r, c[1] + r * 0.2); ctx.quadraticCurveTo(c[0], c[1] + r * 0.62, c[0] - r, c[1] + r * 0.2); ctx.closePath(); inked(ctx, i % 2 ? '#C9DCE6' : '#EAF3F6', 4.2); ctx.beginPath(); for (let j = 0; j <= 12; j++) { const e = j / 12, b = a + e * 5.2, m = r * 0.6 * (1 - e * 0.8), X1 = c[0] + cos(b) * m, Y1 = c[1] - r * 0.22 + sin(b) * m * 0.56; if (j) ctx.lineTo(X1, Y1); else ctx.moveTo(X1, Y1); } line(ctx, '#7D97A8', 2.6 * k + 0.6); }
    const N = pen(ctx, 1); for (let i = 0; i < 5; i++) { const v = clamp(1 - go * 1.2 + i * 0.17, 0, 1); if (v >= 1) continue; const c = at(0.16 + 0.17 * i, v * v), k = kz(v * v); ftPut(ctx, N, 'od_leaf', c[0], c[1] - (16 + 18 * hash(i * 5)) * k, T * (i % 2 ? 21 : -17) + i, 1.15 * k); }
  });
  { const lane0 = X.PJ.bag_of_winds; X.PJ.bag_of_winds = (ctx, x, y, ang, s) => { if (!s.strike && Number.isFinite(s.x)) { const n = WIND.seen = performance.now(), l = num(s.lane, 1), w = WIND.on[l] || (WIND.on[l] = {}); w.x = s.x; w.y = s.y; w.t = num(s.t, 0); w.seen = n; } lane0(ctx, x, y, ang, s); }; }
  /** One wind on its way down a lane: a fat roll that turns over itself, two smaller ones after it, leaves and a sandal in the air. */
  function windRoll(ctx, s) {
    const N = pen(ctx, 1), T = num(s.t, 0) % 60, W = num(s.w, 66), calm = !!s.reduced, R = W * 0.5; ctx.save(); if (T < 0.13 && !calm) { const u = ease(clamp(T / 0.13, 0, 1)); ctx.scale(lerp(0.45, 1, u), lerp(0.2, 1, u)); }   // the wind that comes down there rolls up ctx.fillStyle = 'rgba(26,16,32,0.24)'; ctx.beginPath(); ell(ctx, 0, 2, R * 1.1, R * 0.26, 0); ctx.fill();
    // three rolls behind one another, each a spiral that unwinds towards us; between them you see the road
    ctx.save(); ctx.globalAlpha *= 0.5; ctx.fillStyle = '#D5E6EE'; ctx.beginPath(); ctx.moveTo(-R * 1.05, 2); ctx.bezierCurveTo(-R * 1.3, -R * 1.2, -R * 0.7, -R * 1.9, 0, -R * 1.9); ctx.bezierCurveTo(R * 0.7, -R * 1.9, R * 1.3, -R * 1.2, R * 1.05, 2); ctx.quadraticCurveTo(0, R * 0.36, -R * 1.05, 2); ctx.fill(); ctx.restore();
    for (const [dy, k, i] of [[-R * 1.2, 0.68, 2], [-R * 0.62, 0.86, 1], [0, 1, 0]]) {
      const r = R * k, sd = i % 2 ? -1 : 1, q = calm ? 0 : fract(T * 2.6 + i * 0.37), wv = calm ? 0 : 2.4 * sin(T * 21 + i * 2), y = dy - r * 0.42, P = []; for (let j = 0; j <= 16; j++) { const e = j / 16, b = PI * 0.62 + e * PI * 1.55 + (e > 0.55 ? (e - 0.55) * 9 : 0) + q * 0.5, m = e < 0.55 ? 1 : 1 - (e - 0.55) * 1.9; P.push([sd * (cos(b) * r * 1.12 * m + (e > 0.55 ? r * 0.5 * (e - 0.55) * 2 : 0)) + wv, y + sin(b) * r * 0.62 * m, (2.2 + 6.4 * sin(PI * Math.min(1, e * 0.92 + 0.08))) * k]); }
      ctx.beginPath(); K.rigBand(ctx, P, 1, 0, 2.6); ctx.fillStyle = TINK; ctx.fill(); ctx.beginPath(); K.rigBand(ctx, P, 1, 0, 0); ctx.fillStyle = ['#FFFFFF', '#E2EEF4', '#C6DAE5'][i]; ctx.fill(); ctx.beginPath(); K.rigBand(ctx, P, 0.3, -0.34, 0); ctx.fillStyle = '#A9C3D2'; ctx.fill();
      ctx.beginPath(); const l = sd * r * (0.35 + 0.2 * q); ctx.moveTo(-l - sd * r * 0.4 + wv, dy + 1); ctx.quadraticCurveTo(wv, dy + r * 0.24, l + sd * r * 0.62 + wv, dy - r * 0.02); line(ctx, TINK, 7.4 * k); line(ctx, '#EAF3F6', 3.4 * k);
    }
    for (let i = 0; i < 5; i++) { const a = T * (calm ? 2 : 9) + i * 1.26, r = R * (1.05 + 0.2 * sin(i * 5)); ftPut(ctx, N, 'od_leaf', cos(a) * r, -R * 0.7 + sin(a) * r * 0.62, a * 2 + i, 1.5); } ctx.restore();
  }

  /* ============================================================ the toy: the same horse, as long as a hand; and a loaf of bread */
  Object.assign(FT_PIECE, {
    od_toy: [{ x0: -24, y0: -52, w: 56, h: 50 }, (c) => {
      tInkLine(c, (cc) => { cc.moveTo(-14, -30); cc.quadraticCurveTo(-23, -28, -20, -16); }, HEMP, 3); for (const x of [-11, 8]) toon(c, (cc) => cc.rect(x - 2.4, -20, 4.8, 13), W2, { sh: 0, lw: 2 }); toon(c, (cc) => cc.rect(-17, -10, 34, 4.4), W2, { sh: 1, lw: 2.2 });
      toon(c, (cc) => { cc.moveTo(-15, -17); cc.quadraticCurveTo(-17, -31, -11, -32); cc.lineTo(10, -32); cc.quadraticCurveTo(15, -30, 13, -17); cc.closePath(); }, W1, { sh: 3, lw: 2.6 }); tLine(c, (cc) => { cc.moveTo(-14, -21.6); cc.lineTo(12, -21.6); }, dk(W1, 0.34), 1.4);
      toon(c, (cc) => polyg(cc, [[3, -28], [9, -46], [21, -46], [30, -40], [30, -33], [18, -34], [14, -26]]), W3, { sh: 2, lw: 2.6 }); toon(c, (cc) => polyg(cc, [[10, -45], [11.4, -51.4], [15.6, -45.6]]), W2, { sh: 0, lw: 2 }); rope(c, [[9, -47], [4, -39], [1, -30]], 4, HEMP, 1.8);
      toon(c, (cc) => circ(cc, 18.6, -41, 2.6), GLOW, { sh: 0, lw: 1.7 }); c.fillStyle = TINK; c.beginPath(); circ(c, 19.4, -40.7, 1.2); c.fill(); toon(c, (cc) => polyg(cc, [[24, -35.6], [30, -36], [30, -33.4], [24, -33.6]]), '#FFF6E0', { sh: 0, lw: 1.2 });
      for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(9, -29); cc.quadraticCurveTo(9 + sd * 5, -36, 9 + sd * 9, -31); cc.quadraticCurveTo(9 + sd * 8, -25, 9, -29); cc.closePath(); }, RIB, { sh: 0, lw: 1.7 }); toon(c, (cc) => cc.rect(-9.4, -30, 11, 10), W3, { sh: 0, lw: 1.8 });
    }],
    od_toyin: [{ x0: -12, y0: -33, w: 18, h: 15 }, (c) => { toon(c, (cc) => cc.rect(-9.4, -30, 11, 10), '#3A2418', { sh: 0, lw: 1.9 }); }],
    od_toydoor: [{ x0: -7, y0: -2, w: 14, h: 13 }, (c) => toon(c, (cc) => cc.rect(-5.5, 0, 11, 9), W3, { sh: 1, lw: 1.9 })],
    od_toyw: [{ x0: -8, y0: -8, w: 16, h: 16 }, (c) => { toon(c, (cc) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 6 * (1 + 0.07 * cos(2 * a)); if (i) cc.lineTo(cos(a) * r, sin(a) * r); else cc.moveTo(cos(a) * r, sin(a) * r); } cc.closePath(); }, W2, { sh: 0, lw: 2.2 }); tLine(c, (cc) => { cc.moveTo(-5, 0); cc.lineTo(5, 0); cc.moveTo(0, -5); cc.lineTo(0, 5); }, mix(W2, '#FFE3B0', 0.4), 1.7); }],
    od_loaf: [{ x0: -17, y0: -11, w: 34, h: 20 }, (c) => { toon(c, (cc) => { cc.moveTo(-14, 5); cc.quadraticCurveTo(-17, -8, 0, -8.4); cc.quadraticCurveTo(17, -8, 14, 5); cc.quadraticCurveTo(0, 8.4, -14, 5); cc.closePath(); }, '#C98A44', { sh: 3, lw: 2.4 }); tLine(c, (cc) => { for (const x of [-6, 0, 6]) { cc.moveTo(x - 2, -5.6); cc.lineTo(x + 1.4, -1); } }, '#F1D29A', 2); }],
    od_half: [{ x0: -5, y0: -11, w: 22, h: 20 }, (c) => { toon(c, (cc) => { cc.moveTo(0, 6); cc.lineTo(-2, 2); cc.lineTo(1, -1); cc.lineTo(-2.6, -4); cc.lineTo(0, -8.4); cc.quadraticCurveTo(17, -8, 14, 5); cc.quadraticCurveTo(7, 7.6, 0, 6); cc.closePath(); }, '#C98A44', { sh: 2.4, lw: 2.4 }); toon(c, (cc) => { cc.moveTo(0, 6); cc.lineTo(-2, 2); cc.lineTo(1, -1); cc.lineTo(-2.6, -4); cc.lineTo(0, -8.4); cc.quadraticCurveTo(5.4, -7, 5, -1); cc.quadraticCurveTo(5, 5, 0, 6); cc.closePath(); }, '#F8E6BE', { sh: 0, lw: 1.6 }); }]
  });
  /** The toy at (x, y) = where its wheels stand; dir 1 looks to the right; T turns of its wheels, op 0..1 its hatch, eyes 0..1 who looks out of it. */
  function toy(ctx, N, x, y, dir, k, T, op, eyes, tilt, lx, ly) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0); ctx.scale(dir * k, k); const b = 0.7 * Math.abs(sin(T * TAU)); ctx.save(); ctx.translate(0, -b); ctx.rotate(0.03 * sin(T * TAU)); ftPut(ctx, N, 'od_toy', 0, 0, 0, 1);
    if (op > 0.02) { ftPut(ctx, N, 'od_toyin', 0, 0, 0, 1); if (eyes > 0.05) { ctx.fillStyle = '#FFF3C4'; ctx.beginPath(); for (const q of [-6.6, -1.6]) ell(ctx, q, -25, 1.9, 2.1 * eyes, 0); ctx.fill(); ctx.fillStyle = TINK; ctx.beginPath(); for (const q of [-6.6, -1.6]) circ(ctx, q + num(lx, 0) * 0.8 * dir, -25 + num(ly, 0) * 0.9, 0.95); ctx.fill(); } ftPut(ctx, N, 'od_toydoor', -3.9, -20.4, 0, Math.max(0.12, Math.abs(cos(PI * (1 - op))) * (op > 0.5 ? 1 : -1)), 1); } ctx.restore();
    for (const q of [-11, 9]) ftPut(ctx, N, 'od_toyw', q, -6 - (q < 0 ? b : 0), T * TAU, 1); ctx.restore();
  }

  /* ============================================================ his betrayal, and how he joins */
  const BETRAY = () => (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, KP = { rx: null, ry: 0 }, NOSC = () => { SC.over = null; SC.hold = 'none'; SC.nosack = false; };
  Object.assign(FT.odysseus.figs, {
    od_give: ['cast', 0, BASE({ legPose: 'plant', by: 0, mouth: 'smile', wink: false, headTilt: 0.18, look: 0.5, bend: 0.02 })], od_push: ['strike', 4, BASE({ legPose: 'crouch', by: 4, mouth: 'smile', wink: false, bend: 0.3, headTilt: 0.2, headDx: 5, headDrop: 5, look: 0.7, lookY: 0.4 })],
    od_wait: ['cast', 0, BASE({ legPose: 'plant', by: 0, mouth: 'smile', headTilt: -0.06, look: 0.7, bend: -0.04 })], od_who: ['cast', 0, BASE({ legPose: 'plant', by: 0, mouth: 'open', wink: false, headTilt: -0.24, look: 0.5, bend: -0.06 })], od_eat: ['cast', 0, BASE({ legPose: 'plant', by: 0, mouth: 'open', wink: false, headTilt: 0.1, look: 0.4 })]
  });
  FT.odysseus.moves.od_scene = { fig: { get c() { return SC.fig; } }, c: () => SC.v };
  const mir1 = (N, f) => f(N);
  let GC = null;
  /** Paints what draw draws, tinted to the pale gold of those who have joined you: k 0..1. */
  function gild(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(210 * z)), H2 = Math.min(1200, Math.ceil(180 * z));
    if (!GC || GC.width < W || GC.height < H2) { GC = document.createElement('canvas'); GC.width = W; GC.height = H2; } const g = GC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H2); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H2 - 26 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.6 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(GC, 0, 0, W, H2, -W / 2, -(H2 - 26 * z), W, H2); ctx.restore();
  }
  const V0 = { hx: -20, hy: -33, ox: 12.4, oy: -39.6, wr: -2, sq: 1, tw: 0, dx: 0, dy: 0, q: 0, q2: 0, sn: 0 }, VV = (o) => Object.assign({}, V0, o);
  /** The loaf in his hands: whole until br, then a half in each. */
  const bread = (br, off) => (ctx, N, A, v, W, O) => { const mx = (W[0] + O[0]) / 2, my = (W[1] + O[1]) / 2 - 3; if (br <= 0) { ftPut(ctx, N, 'od_loaf', mx, my, 0, 1); return; } ftPut(ctx, N, 'od_half', W[0] + 2, W[1] - 3, 0.2, 1, -1); ftPut(ctx, N, 'od_half', O[0] - 2, O[1] - 3, off || -0.2, 1); if (br < 1) { const D = []; for (let i = 0; i < 6; i++) D.push(mx + (i - 2.5) * 6 * br, my - 6 * sin(br * PI) * (1 + hash(i)) + 24 * br * br, 1.7 * (1 - br) + 0.4); discs(ctx, D, '#F8E6BE', 1.4); } };
  function sceneOdysseus(ctx, x, y, s, old) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), join = s.scene === 'join', Z = s._odys || (s._odys = {}), B0 = BETRAY(); let thr = 0, tint = 0, mir = 1, run = false; if (!join && st >= num(B0.awayAt, 3.4)) { NOSC(); return old.call(G.ART, ctx, 'odysseus', x, y, s); } NOSC(); ctx.save(); ctx.translate(x, y);
    if (join) {
      const ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1); thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; tint = up;
      if (up > 0) { const a = sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
      if (st < 0.3) { SC.fig = 'reel'; SC.v = VV({ hx: -28, hy: -50, ox: 26, oy: -54, tw: -0.12 * (1 - st / 0.3), sq: 1.02 }); }
      else if (st < 0.62) { const u = ease(seg(st, 0.3, 0.46)), p = sin(seg(st, 0.42, 0.62) * PI); SC.fig = 'knee'; SC.v = mixv(VV({ hx: -26, hy: -42, ox: 20, oy: -40, sq: 0.9 }), VV({ hx: -20, hy: -26, ox: 13 + 2 * p, oy: -34 - 14 * p, sq: 0.99, tw: 0.03 }), u); }   // on one knee; the free hand feels for something in the sack
      else { const u = ease(seg(st, 0.62, 0.75)), b = seg(st, 0.86, 0.94), e = ease(b), g = ease(seg(st, 1, 1.12)), w = sin(st * 9) * seg(st, 1.08, 1.2), c = sin(st * 21) * seg(st, 1.12, 1.24); SC.fig = st < 1 ? 'od_wait' : 'od_eat'; SC.v = mixv(VV({ hx: -20, hy: -26, ox: 14, oy: -44, sq: 0.92 }), VV({ hx: lerp(-7 + 0.8 * sin(t * 40) * (b > 0 ? 0 : 1), -18, e) + 5 * g, hy: lerp(-42, -46, e) - 11 * g + 1.6 * c, hz: 0.5, ox: lerp(9, 22, e) + 9 * g, oy: lerp(-42, -46, e) + 2 * g + 1.4 * w, oz: 0.5, sq: 1, tw: 0.02 + 0.03 * g }), u); SC.over = bread(st > 0.86 ? seg(st, 0.86, 1.2) + 0.01 : 0, -0.15); }   // a loaf. He breaks it, bites into his half and holds the other out to you
    } else {
      const hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9); mir = num(s.dirX, 1) > 0 ? -1 : 1;
      const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
      thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1); const PALM = VV({ hx: -24, hy: -40, ox: 30, oy: -42, tw: 0.04 }), DOWN = VV({ hx: -20, hy: -30, ox: 36, oy: -14, tw: 0.2, dy: 4, dx: 4, sq: 0.95 }), HANDS = VV({ hx: -4, hy: -38, hz: 0.6, ox: 6, oy: -37, oz: 0.6, tw: -0.02 }), SHRUG = VV({ hx: -33, hy: -52, ox: 33, oy: -53, tw: -0.03, sq: 0.97 });
      if (num(s.alt, 0) > 2) { SC.fig = 'air'; SC.v = VV({ hx: -26, hy: -54, ox: 27, oy: -58, sq: 1.05 }); }
      else if (st < hand + 0.35) run = true;
      else if (st < take - 0.24) { const u = ease(seg(st, hand + 0.35, hand + 0.6)); SC.fig = 'od_give'; SC.v = mixv(V0, Object.assign({}, PALM, { oy: -42 + 1.4 * sin(t * 5) }), u); if (u > 0.3) SC.over = (c, N, A, v, W, O) => toy(c, N, O[0] + 2, O[1] - 2, 1, 0.9 * seg(u, 0.3, 0.8), 0.05, 0, 0, 0.05 * sin(t * 5)); }   // look what I have for you
      else if (st < turn) { const d = ease(seg(st, take - 0.24, take - 0.02)), b = ease(seg(st, take + 0.14, turn - 0.04)); SC.fig = st < take - 0.16 || st > take + 0.24 ? 'od_give' : 'od_push'; SC.v = b > 0 ? mixv(Object.assign({}, DOWN, { ox: 40 }), HANDS, b) : mixv(PALM, DOWN, d); if (st < take) SC.over = (c, N, A, v, W, O) => toy(c, N, O[0] + 2, O[1] - 2 + 6 * d, 1, 0.9, 0.05, 0, 0, 0.1 * (1 - d)); }   // down on the road with it, and a push
      else if (st < hit - 0.03) { const u = st - turn, w = sin(u * 13) * seg(u, 0.1, 0.2); SC.fig = 'od_wait'; SC.v = Object.assign({}, HANDS, { ox: 6 + 1.6 * w, hx: -4 - 1.6 * w, dy: -1.2 * Math.abs(sin(u * 6.5)) }); }   // he rubs his hands and waits
      else { const u = ease(seg(st, hit, hit + 0.16)); SC.fig = 'od_who'; SC.v = mixv(HANDS, Object.assign({}, SHRUG, { hy: -52 - 3 * sin(seg(st, hit + 0.1, hit + 0.34) * PI), oy: -53 - 3 * sin(seg(st, hit + 0.1, hit + 0.34) * PI) }), u); }   // who, me?
    }
    ctx.scale(mir, 1); const F = Z.s || (Z.s = { uid: 79, view: 'front' }); F.t = t; F.attack = run ? null : 'od_scene'; F.duelPose = run ? null : 'active'; F.attackT = run ? 0 : 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = st; F.reduced = s.reduced; F.speed = run ? num(s.speed, 300) : 0; F.lean = 0; F.art = null;
    K.footShadow(ctx, 1, 0); gild(ctx, tint, (c) => { K.ftFigure(c, 'odysseus', F, 1, thr, num(s.flash, 0)); }); ctx.restore(); SC.over = null;
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'odysseus' || !s || (s.scene !== 'join' && s.scene !== 'betray')) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneOdysseus(ctx, x, y, s, old); } catch (e) { K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }
  K.BETRAY_POSE.odysseus = ['strike', 4, 'cast', 0]; K.CU_FACE.odysseus = { ery: 2.8, tilt: 0.1, mouth: 'smirk', own: 1 };

  /* ============================================================ the finisher: a gift for you
   * Origin = where you stand. The toy horse rolls to your feet and stops with a squeak; you bend over it, how sweet; its hatch falls open, two eyes, and tock: an arrow as long as a finger. You topple over like a board. The hatch shuts, the toy turns and rolls home. */
  KILL_X.kill_horse = {
    lies: 1,
    before(v, o) { KP.rx = num(o.rx, 0); KP.ry = num(o.ry, -70); const a = K.awayOf ? K.awayOf(o, KP.rx) : 1; if (v < -1.3) return {}; if (v < -0.98) return { view: 'front', dy: -7 * Math.abs(sin(seg(v, -1.3, -0.98) * PI * 2)) }; if (v < -0.2) return { view: 'front', anim: 'kneel', animT: 0.6, dx: -a * 4 * ease(seg(v, -0.98, -0.8)), rot: -a * 0.1 * ease(seg(v, -0.98, -0.8)) }; return { view: 'front', anim: 'hurt', animT: 0.2, dx: -a * 4 * (1 - seg(v, -0.2, -0.12)) + 0.8 * sin(v * 70), sy: 1.05 }; },
    victim(v, o, away, V) { const f = seg(v, 0.1, 0.46), e = f * f, b = v > 0.46 ? Math.exp(-(v - 0.46) * 9) * Math.abs(sin((v - 0.46) * 22)) * 0.09 : 0; V.view = 'front'; V.anim = 'hurt'; V.animT = 0.2; V.rot = away * (1.46 * e - b) + away * 0.05 * sin(v * 60) * (1 - seg(v, 0.02, 0.1)); V.dy = -7 * e; V.sy = 1.04; V.sx = 0.97; V.sil = 0; },
    draw(ctx, layer, x, y, v, s) {
      if (s.reduced) return; KP.rx = num(s.rx, 60); KP.ry = num(s.ry, -70); const away = K.awayOf ? K.awayOf(s, s.rx) : KP.rx > 0 ? -1 : 1, t = num(s.t, 0), k = num(s.scale, 1); ctx.translate(x, y); ctx.scale(k, k); ctx.lineJoin = ctx.lineCap = 'round'; const N = pen(ctx, 1);
      if (layer === 'back') { if (v > 0.4 && v < 0.9) mtDust(ctx, away * 44, 0, 52, seg(v, 0.4, 0.9), 7, 6); return; } if (v < -1.4) return;
      const far = [KP.rx + away * 34, Math.min(-14, KP.ry * 0.86)], at = [-away * 47, 10], end = [-away * 46, -42], go = ease(seg(v, -1.4, -0.98)), home = Math.pow(seg(v, 0.84, 1.5), 1.35), X = v < 0.8 ? lerp(far[0], at[0], go) : lerp(at[0], end[0], home), Y = v < 0.8 ? lerp(far[1], at[1], go) : lerp(at[1], end[1], home), z = 1.24 * (v < 0.8 ? lerp(0.72, 1, go) : lerp(1, 0.66, home)), turn = seg(v, 0.66, 0.84), dir = away * (turn < 0.5 ? 1 : -1), T = v < 0.8 ? 2.2 * go : 2.2 - 2.4 * home;
      const stop = v > -0.98 && v < -0.7 ? -away * 0.1 * Math.exp(-(v + 0.98) * 12) * cos((v + 0.98) * 34) : 0, kick = v > 0 && v < 0.3 ? away * -0.16 * Math.exp(-v * 12) * cos(v * 40) : 0, creak = v > 0.84 ? 0.05 * sin(v * 26) : v < -1 ? 0.05 * sin(v * 24) : 0, op = ease(seg(v, -0.72, -0.6)) * (1 - ease(seg(v, 0.5, 0.6)));
      ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, X, Y + 1, 24 * z, 5 * z, 0); ctx.fill(); ctx.save(); ctx.translate(X, Y); if (turn > 0 && turn < 1) ctx.scale(Math.max(0.2, Math.abs(cos(turn * PI))), 1); toy(ctx, N, 0, 0, dir, z, T, op, seg(v, -0.56, -0.48) * (fract(v * 2.1) < 0.08 ? 0.1 : 1), stop + kick + creak, -0.2, v < 0.05 ? -1 : 0.2); ctx.restore();
      const HX = -away * 5, HY = -64, hx = at[0] - away * 4 * 1.24, hy = at[1] - 25 * 1.24; if (v < -1 && v > -1.4) mtDust(ctx, X - away * 16, Y, 14, fract(v * 4), 3, 2);
      if (v > -0.42 && v < 0) { const a = Math.atan2(HY - hy, HX - hx), out = ease(seg(v, -0.42, -0.2)) - 0.35 * seg(v, -0.18, -0.03); ctx.save(); ctx.translate(hx, hy); ctx.rotate(a); ftPut(ctx, N, 'od_arrow', -4 + 12 * out, 0, 0, 0.5); ctx.restore(); }   // the point of an arrow looks out, draws back
      if (v >= 0 && v < 0.07) { const u = v / 0.07; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lerp(hx, HX, 0.4 + 0.6 * u), lerp(hy, HY, 0.4 + 0.6 * u)); line(ctx, TINK, 5); line(ctx, '#FFF3C4', 2.4); }
      if (v >= 0 && v < 0.2) { const u = v / 0.2; ctx.save(); ctx.globalAlpha *= 1 - u * u; star(ctx, HX, HY, 13 + 17 * u, 0.2, '#FFE07A'); ctx.restore(); }
      if (v >= 0.03) { const u = seg(v, 0.03, 0.4), a0 = Math.atan2(HY - hy, HX - hx), px = HX - away * 22 * u, py = HY - 26 * sin(u * PI * 0.8) + (HY * -1 + 12) * u * u, rot = a0 + away * -7 * u; ftPut(ctx, N, 'od_arrow', px, Math.min(py, 12), u < 1 ? rot : a0 + away * -7, 0.5); }   // it bounces off his nose and lies on the road
      if (v > 0.46 && v < 1.4) { const u = seg(v, 0.5, 1.4); for (let i = 0; i < 3; i++) { const a = v * 6 + i * TAU / 3, sx = away * 72 + cos(a) * 15, sy = -22 + sin(a) * 5; ctx.save(); ctx.globalAlpha *= 1 - Math.pow(u, 4); ctx.beginPath(); K.star(ctx, sx, sy, 5.4, 2.4, 5, a); ctx.closePath(); inked(ctx, '#FFD766', 2.4); ctx.restore(); } }
      if (v > 0.44 && v < 0.8) mtDust(ctx, away * 62, 4, 40, seg(v, 0.44, 0.8), 6, 9);
    }
  };
  void mir1;

  /* ============================================================ as a hero */
  if (X.hero) X.hero('odysseus', '#8A3B2E', 'four_winds'); if (K.BANNER) K.BANNER.odysseus = K.BANNER.odysseus || '#8A3B2E';
  K.FINISH.odysseus = [{ sy: 0.94, tilt: -0.1, w: { a: 2.3, e: 0.6 }, o: { a: 1.0, e: 1.1 }, legs: 'crouch' }, { sy: 1.06, tilt: 0.1, w: { a: 1.6, e: 0.15, len: 1.05 }, o: { a: 1.4, e: 0.4 }, legs: 'lunge' }];
  K.ULT_POSE.odysseus = [
    { legs: 'wide', sy: 1.02, w: { a: 1.2, e: 1.2 }, o: { a: 1.2, e: 1.2 }, mouth: 'smirk' }, { legs: 'crouch', sy: 0.86, w: { a: 0.6, e: 1.0 }, o: { a: 0.5, e: 1.1 }, mouth: 'grit' },
    { legs: 'lunge', sy: 1.06, lean: 0.12, w: { a: 1.7, e: 0.1, fwd: true, len: 1 }, o: { a: 1.1, e: 0.9 }, mouth: 'roar', aura: 1 }, { legs: 'wide', w: { a: 0.8, e: 1.1 }, o: { a: 2.4, e: 0.5 }, mouth: 'smirk' }];   // he pushes it forward with one hand, and then he waves after it
  const HAN = { mode: 'n', far: false, b: 1, ps: 1, flash: 0, sad: true, calm: true }, hp = (o) => { HAN.mode = o.mode; HAN.far = o.far; HAN.b = o.b; HAN.ps = o.b; return HAN; };
  /** The bag of winds in his hand: from his shoulder forward (v to 1), its mouth open while the wind leaves it (1..2), limp on the way back. H the hand, A the attack, o.rim > 0: only the white line round it. */
  function heroBag(c, H, A, o) {
    const v = A.v, N = hp(o), u = v < 0.85 ? ease(v / 0.85) : v > 2.25 ? 1 - ease((v - 2.25) / 0.75) : 1, open = v > 0.9 && v < 2.3, Z = o.aim ? o.aim(c, 0.4) : null, a0 = Z ? Math.atan2(Z.y - H.y, Z.x - H.x) + PI / 2 : 0, a = lerp(0.3, clamp(a0, -1.2, 1.2), u), kick = open ? Math.exp(-(v - 1) * 4) : 0, k = 0.42 + 0.05 * u, sx = k * (1 + 0.22 * kick - 0.12 * clamp((v - 1.4) / 0.8, 0, 1)), sy = k * (1 - 0.12 * kick), x = lerp(-5, H.x, u), y = lerp(-44, H.y, u);
    c.save(); c.translate(x, y); c.rotate(a); c.translate(0, 19 * k + 5 * kick); if (o.rim > 0) { c.scale(sx, sy); c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = (4 + o.rim * 2) / k; c.beginPath(); c.ellipse(0, 6, 25, 27, 0, 0, TAU); c.moveTo(-9, -22); c.lineTo(-11, -34); c.lineTo(11, -34); c.lineTo(9, -22); c.stroke(); c.restore(); return; }
    c.scale(sx / k, sy / k); ftPut(c, N, open ? 'od_sacko' : 'od_sack', 0, 0, 0, k); if (open && !o.far) { const q = (v - 0.9) / 1.4; for (const sd of [-1, 1]) ftPut(c, N, 'od_curl', sd * (3 + 8 * q), -14 - 13 * q, -1.2 * sd + (sd < 0 ? 3.1 : 0), 0.66 * sin(clamp(q, 0, 1) * PI) + 0.05); } c.restore();
  }
  heroBag.layer = (v, over) => v < 0.4 || v > 2.6 || over;
  /** The great bow: up from his shoulder, drawn towards the row, let go. */
  function heroBow(c, H, A, o) {
    const v = A.v, N = hp(o), Z = o.aim ? o.aim(c, 1) : null, dir = Z ? Math.atan2(Z.y - H.y, Z.x - H.x) : -PI / 2, up = v < 0.35 ? ease(v / 0.35) : v > 2.5 ? 1 - ease((v - 2.5) / 0.5) : 1, q = v < 1 ? ease(clamp((v - 0.25) / 0.7, 0, 1)) : 0, k = lerp(0.3, 0.62, up), cs = cos(dir), sn = sin(dir), at = (x, y) => [H.x + (cs * x - sn * y) * k, H.y + (sn * x + cs * y) * k], sing = v >= 1 && v < 2 ? sin(v * 60) * 4 * (2 - v) : 0, nx = lerp(TIPX, TIPX - 21, q) + sing;
    if (o.rim > 0) { c.save(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 6 + o.rim * 2; const a = at(TIPX, -TIPY), b = at(TIPX, TIPY), m = at(4, 0); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2, b[0], b[1]); c.stroke(); c.restore(); return; }
    const a = at(TIPX, -TIPY), b = at(TIPX, TIPY), n = at(nx, 0); if (!o.far) { c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(n[0], n[1]); c.lineTo(b[0], b[1]); c.strokeStyle = TINK; c.lineWidth = 2.6; c.stroke(); c.strokeStyle = '#FFF6E0'; c.lineWidth = 1.2; c.stroke(); }
    ftPut(c, N, 'od_bow', H.x, H.y, dir, k); if (v < 1 && up > 0.5) { const p = at(nx + 27, 0); ftPut(c, N, 'od_arrow', p[0], p[1], dir, k * 1.15); }
  }
  heroBow.layer = (v, over) => over || v > 2.6;
  K.ACT_OF.four_winds = K.ACT_OF.open_bag = ['throw', 'bag', 0, heroBag]; K.ACT_OF.through_the_axes = ['bow', 'greatbow', 0, heroBow]; K.ACT_OF.gift_horse = ['pulse', 'bag', 0, heroBag];
  X.MOUNT.wooden_horse = ['odysseus', (g) => K.withToon('n', 3.2, () => { g.lineJoin = g.lineCap = 'round'; g.save(); g.translate(51.4, 87.5); g.scale(0.405, 0.405); const wh = (n) => { const L = LEGS[n], h = L.hip, e = [L.hub[0] + L.in[0], L.hub[1] + L.in[1]], k = K.rigKnee(h[0], h[1], e[0], e[1], L.l1, L.l2, L.bend); g.save(); g.translate(k[0], k[1]); g.rotate(k[3]); shankPart(L.far)(g); g.restore(); g.save(); g.translate(h[0], h[1]); g.rotate(k[2]); thighPart(L.far)(g); g.restore(); for (const p of [rimPart, wheelPart]) { g.save(); g.transform(L.fx[0], L.fx[1], L.dn[0], L.dn[1], L.hub[0] + (p === rimPart ? L.th[0] : 0), L.hub[1] + (p === rimPart ? L.th[1] : 0)); g.rotate(L.ph * TAU); g.scale(L.r, L.r); p(L.far)(g); g.restore(); } }; wh('bf'); wh('ff'); rope(g, [[TAILB[0], TAILB[1]], [TAILB[0] + 18, TAILB[1] - 14], [TAILB[0] + 38, TAILB[1] + 6], [TAILB[0] + 42, TAILB[1] + 34]], 9, HEMP, 2.4); barrelPart(g); wh('bn'); neckPart(g); g.save(); g.translate(KN[0], KN[1]); tailsPart(g); bowTie(g); g.restore(); wh('fn'); g.save(); g.translate(FORE[0], FORE[1]); forePart(g); g.restore(); jawPart(g); headPart(g); g.restore(); })];

  /* ============================================================ The Gift Horse: he pushes it out before him; it rolls up the road on four crooked wheels and stops. Everybody has to have a look and a knock. Then the flap falls down. */
  Object.assign(FT_PIECE, { od_hrump: [RIG.wooden_horse.pieces.rump.box, (c) => rumpPart(c, false)], od_hrumps: [RIG.wooden_horse.pieces.rump.box, (c) => rumpPart(c, true)], od_hrneck: [RIG.wooden_horse.pieces.rneck.box, rearNeck], od_hthigh: [RIG.wooden_horse.pieces.thigh.box, thighPart(false)] });
  /** One of the eight, from behind, running: helmet with a crest, round shield on his back arm, spear; f 0..5 = where he is in his stride. */
  function soldier(c, f) {
    const a = f / 6 * TAU, s1 = sin(a), b = -2.4 * Math.abs(cos(a)), leg1 = (sd) => { const q = sd * s1, up = Math.max(0, q) * 9; tLimb(c, [sd * 4, -17 + b, sd * 5.4, -9 - up * 0.4 + b * 0.4, sd * 4.6, -1 - up], 5.4, '#C98A5E'); toon(c, (cc) => ell(cc, sd * 4.8, -0.6 - up, 4, 2.8, 0), '#6A4426', { sh: 0, lw: 1.8 }); }; leg1(-1); leg1(1);
    toon(c, (cc) => { cc.moveTo(-8.4, -34 + b); cc.lineTo(8.4, -34 + b); cc.lineTo(10, -14 + b); cc.lineTo(-10, -14 + b); cc.closePath(); }, '#A8443A', { sh: 2.4, lw: 2.2 }); tLine(c, (cc) => { for (const x of [-5, 0, 5]) { cc.moveTo(x, -19 + b); cc.lineTo(x * 1.1, -15 + b); } }, '#6E2A26', 1.4); toon(c, (cc) => cc.rect(-9.4, -24 + b, 18.8, 3.6), '#D9A04E', { sh: 0, lw: 1.6 });
    tLimb(c, [-8, -31 + b, -14, -25 + b, -12 - 2 * s1, -19 + b], 4.8, '#C98A5E'); toon(c, (cc) => ell(cc, -14, -22 + b, 8.4, 9.4, 0.1), '#D9A04E', { sh: 2.4, lw: 2.3 }); tLine(c, (cc) => { circ(cc, -14, -22 + b, 3.4); }, '#8A5A24', 1.6);
    tLimb(c, [8, -31 + b, 14, -28 + b, 13 + 2 * s1, -34 + b], 4.8, '#C98A5E'); toon(c, (cc) => { cc.moveTo(-7.4, -34 + b); cc.quadraticCurveTo(-9, -50 + b, 0, -50.4 + b); cc.quadraticCurveTo(9, -50 + b, 7.4, -34 + b); cc.quadraticCurveTo(0, -31 + b, -7.4, -34 + b); cc.closePath(); }, '#D9A04E', { sh: 2.6, lw: 2.3 }); toon(c, (cc) => { cc.moveTo(-2.4, -36 + b); cc.lineTo(-2.8, -51 + b); cc.quadraticCurveTo(0, -57 + b, 2.8, -51 + b); cc.lineTo(2.4, -36 + b); cc.closePath(); }, '#F1E6CC', { sh: 0, lw: 1.9 });
  }
  for (let f = 0; f < 6; f++) FT_PIECE['od_sold' + f] = [{ x0: -25, y0: -62, w: 46, h: 66 }, (c) => soldier(c, f)];
  X.UP_AB.gift_horse = [4, 8.2]; let SEE = null;
  function seeThrough(ctx, a, B, draw) {
    const m = a < 0.97 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const q = 2.6, x0 = Math.max(0, Math.floor((m.a * B[0] + m.e) / q)), y0 = Math.max(0, Math.floor((m.d * B[1] + m.f) / q)), x1 = Math.min(Math.ceil(ctx.canvas.width / q), Math.ceil((m.a * B[2] + m.e) / q)), y1 = Math.min(Math.ceil(ctx.canvas.height / q), Math.ceil((m.d * B[3] + m.f) / q)), w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return;
    if (!SEE) SEE = document.createElement('canvas'); if (SEE.width < w || SEE.height < h) { SEE.width = Math.max(SEE.width, w); SEE.height = Math.max(SEE.height, h); } const g = SEE.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.setTransform(m.a / q, m.b / q, m.c / q, m.d / q, m.e / q - x0, m.f / q - y0); draw(g);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= a; ctx.drawImage(SEE, 0, 0, w, h, x0 * q, y0 * q, w * q, h * q); ctx.restore();
  }
  const HRN = { rump: 'od_hrump', rumps: 'od_hrumps', rneck: 'od_hrneck', thigh: 'od_hthigh' }, RNO = { fl: 0, far: false };
  X.WFX.ab_gift_horse = (ctx, s) => {
    const now = num(s.now, 0), OW = G.WEAPONS_KIT && G.WEAPONS_KIT.OW, W = (OW && OW.horse) || { come: 0.4, stay: 2.4, gap: 0.45 }, live = s.ab && s.ab.mem && s.ab.mem.horse, Z = s._gh || (s._gh = {}); if (live) { Z.q = live; Z.gone = null; } const q = Z.q; if (!q) return; const t = q.t0 != null ? now - q.t0 : num(s.age, 0), T = t; if (t < 0.02 || t > 30) return; const over = live ? 0 : (Z.gone == null ? (Z.gone = t, 0) : t - Z.gone); if (over > 0.7) return;
    const open = num(q.open, W.come + 4), To = T - open, Q = (x, y, a) => X.at3(s, x, y, a || 0).slice(); const end = num(W.stay, 2.4), leave = clamp((To - end + 0.5) / 0.9, 0, 1) + over * 0.6;
    // the horse, seen from behind, solid; where the boss strikes lies on top of its wheels: it comes from beside him, stops where the crowd is to gather, and rolls on when all are out
    if (!s.front) s._mk = X.marksOver ? X.marksOver(ctx, true) : 0; const e = ease(clamp(T / Math.max(0.1, W.come + 0.12), 0, 1)), hx = lerp(num(s.hx, 200) - 60, q.x, e) + 520 * leave * leave, hy = lerp(num(s.hy, 405), q.y, ease(clamp(T / W.come, 0, 1))), front = hx < num(s.hx, 200) + 6; if (!!s.front === front && leave < 1) {
      const P = Q(hx, hy, 0), k = P[2] * 0.74, kt = num(q.knockT, -9), kn = kt > 0 ? Math.exp(-Math.max(0, now - kt) * 14) : 0, roll = e < 1 || leave > 0 ? 1 : 0, stop = e >= 1 && T < W.come + 0.6 ? Math.exp(-(T - W.come - 0.12) * 9) * cos((T - W.come) * 30) : 0, burst1 = To > 0 && To < 0.4 ? Math.exp(-To * 9) : 0, pre = To < 0 && To > -0.5 ? 0.6 * sin(t * 60) * (1 + To * 2) : 0;
      if (P[2] > 0.05) seeThrough(ctx, 1 - clamp((leave - 0.7) / 0.3, 0, 1), [P[0] - 90 * k, P[1] - 235 * k, P[0] + 90 * k, P[1] + 24 * k], (c) => {
        c.save(); c.translate(P[0] + pre + kn * 2.4 * sin(t * 80), P[1]); c.scale(k * (1 + 0.03 * kn + 0.05 * burst1), k * (1 - 0.03 * kn - 0.05 * burst1)); c.rotate(0.05 * stop + 0.03 * kn * (q.knocks % 2 ? 1 : -1)); c.lineJoin = c.lineCap = 'round'; const N = pen(c, 1); horseRear(c, RNO, e * 1.9 + leave * 4, s.reduced ? 0 : t, roll ? 1 : 0.25, (n, x, y, r, z, kx) => { if (HRN[n]) ftPut(c, N, HRN[n], x, y, r, z, kx); }, To < 0);
        if (To >= 0 && To < 0.5) { /* the light falls out on the road */ c.save(); c.globalAlpha *= 1 - To * 2; c.beginPath(); c.moveTo(-12, -62); c.lineTo(12, -62); c.lineTo(30, 12); c.lineTo(-30, 12); c.closePath(); c.fillStyle = '#FFD766'; c.fill(); c.restore(); } c.restore();
      }); if (s._mk) X.marksTop(ctx, [P[0] - 78 * k, P[1] - 58 * k, P[0] + 78 * k, P[1] + 26 * k]);
      if (T < W.come + 0.4) mtDust(ctx, P[0], P[1], 60 * P[2], clamp(T / (W.come + 0.4), 0, 1), 7, 4); if (To > 0 && To < 0.45) mtDust(ctx, P[0], P[1] + 4, 74 * P[2], To / 0.45, 8, 7);
    }
    if (To > 0 && q.men) {
      const L = q.men.filter((m) => m.out > 0 && num(m.gone, 0) < 1 && (num(m.x, 0) < num(s.hx, 200)) === !!s.front).sort((a, b) => b.x - a.x);
      for (const m of L) { const P = Q(m.x, m.y, 0); if (P[2] < 0.05 || P[2] > 3) continue; const k = P[2] * 1.02, hop = m.out < 1 ? sin(m.out * PI) * 26 + (1 - m.out) * 34 : 0, hot = num(m.hitT, -9) > 0 && t - m.hitT < 0.2 ? 1 - (t - m.hitT) / 0.2 : 0, f = s.reduced ? 1 : ((Math.floor(t * 13 + m.i * 1.7) % 6) + 6) % 6, tx = m.e ? Q(num(m.e.x, m.x + 30), num(m.e.y, m.y), 22) : null, a = hot && tx ? Math.atan2(tx[1] - (P[1] - 34 * k), tx[0] - (P[0] + 13 * k)) : -PI / 2 + 0.12 * sin(t * 13 + m.i);
        ctx.save(); ctx.globalAlpha *= (1 - num(m.gone, 0)) * Math.min(1, m.out * 3); ctx.translate(P[0], P[1]); ctx.scale(k, k); const N = pen(ctx, 1); ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 0, 1, 13, 3.6, 0); ctx.fill(); ctx.translate(0, -hop); const j = 15 * sin(hot * PI);
        if (hot > 0.35) { ctx.save(); ctx.globalAlpha *= 0.8; ctx.beginPath(); ctx.moveTo(13, -34); ctx.lineTo(13 + cos(a - 0.09) * 50, -34 + sin(a - 0.09) * 50); ctx.lineTo(13 + cos(a) * 66, -34 + sin(a) * 66); ctx.lineTo(13 + cos(a + 0.09) * 50, -34 + sin(a + 0.09) * 50); ctx.closePath(); inked(ctx, '#FFF3C4', 2.4); ctx.restore(); }
        ftPut(ctx, N, 'od_spear', 13 + cos(a) * (12 + j), -34 + sin(a) * (12 + j), a, 0.7); ftPut(ctx, N, 'od_sold' + f, 0, 0, hot * 0.12 * cos(a), 1); ctx.restore(); }
    }
      };
})(window.G = window.G || {});

/* ======================================================================== art_weapons ======================================================================== */
/* ART C, Ocean: the pictures of the eight new weapons of the third world, their icons, the icons of the four ultimates and traits, and what plays round Scylla, Andromeda, Jason and Odysseus when Summon shows them.
 * Scylla: Quick Heads (Nine Heads), Far Bite. Andromeda: Free Chain (Tide Chain), Rock and Chain. Jason: Stone Anchor (Iron Anchor), Symplegades. Odysseus: Four Winds (Open Bag), Through the Axes.
 * Where a figure's own file brings something better (Scylla's living necks, Jason's stone, the cliffs), that is used: it is looked up when a picture is drawn, never before, so the files may be joined in any order. Everything has a plain stand-in here, so the file also runs alone. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'ocean' && p.ready)) return;
  const X = G.ART && G.ART.FXKIT, K = G.ART && G.ART.KIT; if (!X || !K) return;
  const { num, clamp, clamp01, lerp, eOut, rnd, TAU, PI } = X, INK = X.INK || '#1A1020', sin = Math.sin, cos = Math.cos, JA = () => K.JA || {};
  const SEA = '#2F8FB0', SEA_L = '#6CC4D6', SEA_D = '#1F6680', FOAM = '#E4F7F3', IRON = '#9AA3AD', IRON_L = '#DCE3EA', IRON_D = '#6A7480', GOLD = '#F2C14E', GOLD_L = '#FFEBA6', BRONZE = '#C58A3C', BRONZE_L = '#F0C878', ROPE = '#D9B77E', ROPE_D = '#8E6A3A', ROCK = '#8794A6', ROCK_L = '#B4C0CE', ROCK_D = '#5E6A7E', SAND = '#E9CB8E', CREAM = '#FFF6D8', WOOD = '#A8733F', WOOD_L = '#D6A468', WOOD_D = '#74491F';
  const WIND = [['#BFE3FF', '#7DB4E4', '#FFFFFF'], ['#F0A24E', '#C8692A', '#FFD79A'], ['#8CCB74', '#4E8E48', '#D3F0BE'], ['#C9B8F0', '#8A74C4', '#F0E8FF']];
  const seg = (v, a, b) => clamp01((v - a) / (b - a)), fr = (v) => v - Math.floor(v), hs = (n) => fr(Math.sin(n * 91.7 + 3.1) * 4371.3), ease = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); }, backOut = (u) => { u = clamp01(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
  const inked = (g, col, w) => { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w; g.stroke(); if (col) { g.fillStyle = col; g.fill(); } }, line = (g, col, w) => { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const two = (g, path, col, w, o) => { path(); line(g, INK, w + (o || 2.6)); path(); line(g, col, w); };
  const poly = (g, L) => { g.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) g.lineTo(L[i], L[i + 1]); g.closePath(); }, discs = (g, D, col, w) => { g.beginPath(); for (const q of D) { g.moveTo(q[0] + q[2], q[1]); g.arc(q[0], q[1], q[2], 0, TAU); } inked(g, null, w); g.fillStyle = col; g.fill(); };
  const clear = (fn) => (K.withToon ? K.withToon('n', 2.4, fn) : fn()), pxs = (c) => (K.pxScale ? K.pxScale(c) : 1), NOP = X.pal([ROCK, ROCK_D, ROCK_L]);

  /* ============================================================ places: a shot is drawn where it is, in its own units; loc() says where another place of the road lies then */
  const PA = {}, PB = {};
  function loc(s, wx, wy, alt) {
    const C = G.CAM, k = num(s.cssK, 0), p = Object.getPrototypeOf(s) || s, oy = clamp(num(p.groundY, num(s.y, 405)), 306, 504), ox = num(s.x, 288);
    if (!(k > 0) || !C || typeof C.project !== 'function') return [(wy - oy) * 0.9, -(wx - ox) * 0.42 - (alt - 22) * 0.9, clamp(1 - (wx - ox) / 700, 0.4, 1.2)];
    let a = num(p.alt, null); if (a == null || a !== a) { const t = num(p.t, 9), u = clamp01(t / 0.25), T = num(p.fl, 0) > 0 ? p.fl : num(p._life0, 0); a = p.alt0 > 0 && t < 0.25 ? lerp(p.alt0, 22, u * u * (3 - 2 * u)) : 22; if ((p.arc || num(p.ay, 0) > 0) && T > 0) { const v = clamp01(t / T); a += Math.min(56, 60 * num(p.scale, 1)) * 4 * v * (1 - v); } }
    const O = C.project(ox, oy, a, PA), P = C.project(wx, wy, alt, PB); return [(P.sx - O.sx) / k, (P.sy - O.sy) / k, P.k / k];
  }

  /* ============================================================ things */
  /** The anchor: the ring of its rope at (0, 0), it lies along +x. Jason's own stone, or the iron one it becomes. */
  function stone(g) { const J = JA(); if (J.stoneAnchor) { clear(() => J.stoneAnchor(g)); return; } g.beginPath(); poly(g, [0, 0, 4, -7, 8, -18, 21, -21, 29, 0, 21, 21, 8, 18, 4, 7]); inked(g, ROCK, 4); }
  function iron(g) {
    const shank = () => { g.beginPath(); g.moveTo(3, 0); g.lineTo(31, 0); }, arms = () => { g.beginPath(); g.moveTo(15, -21); g.quadraticCurveTo(35, -16, 33, 0); g.quadraticCurveTo(35, 16, 15, 21); };
    g.beginPath(); for (const q of [-1, 1]) poly(g, [8, q * 17.4, 21.6, q * 15, 14.4, q * 27.4]); inked(g, IRON, 5); arms(); line(g, INK, 11); shank(); line(g, INK, 11); g.beginPath(); g.moveTo(8, -12); g.lineTo(8, 12); line(g, INK, 9); g.beginPath(); for (const q of [-1, 1]) poly(g, [8, q * 17.4, 21.6, q * 15, 14.4, q * 27.4]); g.fillStyle = IRON; g.fill();
    arms(); line(g, IRON, 6.4); shank(); line(g, IRON, 6.4); g.beginPath(); g.moveTo(8, -12); g.lineTo(8, 12); line(g, WOOD, 5); arms(); g.save(); g.translate(-1.4, -0.6); line(g, IRON_L, 1.8); g.restore(); g.beginPath(); g.moveTo(5, -1.6); g.lineTo(28, -1.6); line(g, IRON_L, 1.7); g.beginPath(); g.arc(0, 0, 5, 0, TAU); line(g, INK, 6.6); g.beginPath(); g.arc(0, 0, 5, 0, TAU); line(g, GOLD, 3.2);
  }
  X.def('o_anchor', 58, 62, 14, 31, 1, (g) => stone(g), NOP, { fit: 46 }); X.def('o_iron', 58, 66, 14, 33, 1, (g) => iron(g), NOP, { fit: 46 });
  /** A rope or a chain from here to there, thinner with the distance. */
  const ropeTo = (g, x0, y0, w0, x1, y1, w1, bow) => { const J = JA(); if (J.ropeTo) { J.ropeTo(g, x0, y0, w0, x1, y1, w1, bow); return; } g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bow * 2, x1, y1); line(g, INK, w1 + 2.6); line(g, ROPE, w1); };
  /** Links along the points P ([x, y, size]); w = how wide the chain is at size 1. */
  function links(g, P, w, col) {
    const L = []; let left = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let at = left; while (at < d) { const u = at / d, k = Math.max(0.2, lerp(a[2], b[2], u)); L.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), k, Math.atan2(b[1] - a[1], b[0] - a[0])]); at += w * 1.12 * k; } left = at - d; if (L.length > 90) break; }
    const path = (f) => { g.beginPath(); L.forEach((q, i) => { const k = q[2] * w, side = i % 2; g.moveTo(q[0] + cos(q[3]) * k * 0.78, q[1] + sin(q[3]) * k * 0.78); g.ellipse(q[0], q[1], k * 0.78, k * (side ? 0.16 : 0.46) * f, q[3], 0, TAU); }); };
    const m = L.length ? L[Math.floor(L.length / 2)][2] : 1; path(1); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(1.6, w * 0.62 * m + 1.6); g.stroke(); g.strokeStyle = col || IRON; g.lineWidth = Math.max(0.9, w * 0.34 * m); g.stroke(); return L;
  }
  /** The open cuff at the end of her chain. */
  const cuff = (g, x, y, a, r, col) => { const p = () => { g.beginPath(); g.arc(x + cos(a) * r, y + sin(a) * r, r, a + 0.75, a + TAU - 0.55); }; p(); line(g, INK, r * 0.62 + 2.8); p(); line(g, col || IRON, r * 0.62); g.beginPath(); g.arc(x + cos(a) * r, y + sin(a) * r, r, a + 2.4, a + 3.6); g.save(); g.translate(-0.4, -0.6); line(g, IRON_L, r * 0.2); g.restore(); };
  /** The rock she was chained to. */
  const boulder = (g, r) => { const L = [], n = 9; for (let i = 0; i < n; i++) { const a = i * TAU / n + 0.2, q = r * (0.88 + 0.2 * rnd(41, i)); L.push(cos(a) * q, sin(a) * q); } g.beginPath(); poly(g, L); inked(g, ROCK, r * 0.24); g.save(); g.beginPath(); poly(g, L); g.clip(); g.fillStyle = ROCK_D; g.beginPath(); g.ellipse(r * 0.36, r * 0.5, r * 1.1, r * 0.72, 0.5, 0, TAU); g.fill(); g.fillStyle = ROCK_L; g.beginPath(); g.ellipse(-r * 0.4, -r * 0.5, r * 0.48, r * 0.26, -0.5, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-r * 0.2, -r * 0.9); g.lineTo(r * 0.05, -r * 0.3); g.lineTo(-r * 0.25, r * 0.1); g.moveTo(r * 0.05, -r * 0.3); g.lineTo(r * 0.6, -r * 0.1); line(g, INK, r * 0.08); g.fillStyle = '#4E7A56'; g.beginPath(); g.ellipse(r * 0.2, r * 0.92, r * 0.8, r * 0.3, 0, 0, TAU); g.fill(); g.restore(); for (const q of [[-0.45, 0.3, 0.13], [-0.2, 0.46, 0.1], [0.55, 0.28, 0.12]]) { g.beginPath(); g.arc(q[0] * r, q[1] * r, q[2] * r, 0, TAU); inked(g, '#F4EFE2', r * 0.07); } const band = () => { g.beginPath(); g.ellipse(0, 0, r * 0.3, r * 0.99, 0.5, -PI * 0.5, PI * 0.5); }; band(); line(g, INK, r * 0.3); band(); line(g, IRON, r * 0.17); };
  X.def('o_rock', 56, 56, 28, 28, 1, (g) => boulder(g, 22), NOP, { fit: 50 });
  /** A double axe standing on its stick, a hole for the arrow through the head. y 0 is the road. */
  const axe = (g, h) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h * 0.94); line(g, INK, 6.4); line(g, WOOD, 3.6); const y = -h * 0.76, b = () => { g.beginPath(); for (const q of [-1, 1]) { g.moveTo(q * 3, y - 4); g.quadraticCurveTo(q * 9, y - 5, q * 14, y - 13); g.quadraticCurveTo(q * 20, y, q * 14, y + 13); g.quadraticCurveTo(q * 9, y + 5, q * 3, y + 4); g.closePath(); } }; b(); inked(g, BRONZE, 4); g.beginPath(); for (const q of [-1, 1]) { g.moveTo(q * 13.4, y - 10); g.quadraticCurveTo(q * 17.6, y, q * 13.4, y + 10); } line(g, BRONZE_L, 2); g.beginPath(); g.arc(0, y, 5.4, 0, TAU); line(g, INK, 6); g.beginPath(); g.arc(0, y, 5.4, 0, TAU); line(g, GOLD, 3); };
  X.def('o_axe', 44, 60, 22, 56, 1, (g) => axe(g, 50), NOP, { fit: 52 });
  const arrow = (g) => { g.beginPath(); g.moveTo(-26, 0); g.lineTo(17, 0); line(g, INK, 5.6); line(g, WOOD_L, 3); g.beginPath(); for (const q of [-1, 1]) poly(g, [-15, 0, -20, q * 6.4, -31, q * 7, -26, 0]); inked(g, '#F4EFE2', 2.8); g.beginPath(); for (const q of [-1, 1]) { g.moveTo(-19, q * 1); g.lineTo(-23, q * 5.4); g.moveTo(-23, q * 1); g.lineTo(-27, q * 5.6); } line(g, '#C8553F', 1.5); g.beginPath(); poly(g, [30, 0, 14, -6.4, 17.4, 0, 14, 6.4]); inked(g, BRONZE_L, 3.2); g.beginPath(); poly(g, [28, 0.6, 15.4, 5, 18, 0.6]); g.fillStyle = BRONZE; g.fill(); };
  /** One leaf, one feather of wind. */
  const leaf = (g, x, y, a, l, col) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -l * 0.72, l, 0); g.quadraticCurveTo(-l * 0.1, l * 0.72, -l, 0); inked(g, col, 2.4); g.beginPath(); g.moveTo(-l * 0.7, 0); g.lineTo(l * 0.6, 0); line(g, '#3E6E38', 1); g.restore(); };
  /** A head of Scylla's on a piece of neck, nose to +x: her own, or a plain eel. open 0..1. */
  function eel(g, x0, y0, k0, x1, y1, k1, bow, open, seed) {
    if (K.scyllaNeck) { K.scyllaNeck(g, x0, y0, k0, x1, y1, k1, bow, { op: open, shut: open < 0.1 ? 1 : 0, seed: seed || 0, t: 0, ps: 3 }); return; }
    const mx = (x0 + x1) / 2 - (y1 - y0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * bow * 1.6, my = (y0 + y1) / 2 + (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1) * bow * 1.6, nk = () => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); }; nk(); line(g, INK, 10.5 * k1 + 3); nk(); line(g, '#3C5A78', 10.5 * k1);
    g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y1 - my, x1 - mx)); g.scale(k1, k1); for (const q of [-1, 1]) { g.save(); g.rotate(q * 0.42 * open); g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(-4, q * 10, 8, q * 8); g.quadraticCurveTo(20, q * 5, 23, q * 0.6); g.closePath(); inked(g, '#3C5A78', 3.4); g.beginPath(); for (let i = 0; i < 4; i++) poly(g, [6 + i * 4, q * 0.4, 10 + i * 4, q * 0.4, 8.6 + i * 4, -q * 4.4]); g.fillStyle = '#FFFFFF'; g.fill(); if (q < 0) { g.beginPath(); g.arc(4, -5, 2.6, 0, TAU); inked(g, '#FFE27A', 1.8); } g.restore(); } g.restore();
  }

  /* ============================================================ Jason's shots */
  const L1 = {};
  /** Stone Anchor: thrown on its rope with the stone ahead; it slams down, digs in and holds whoever is near, then the rope snaps tight and it comes home. The evolved one is of iron. */
  X.PJ.stone_anchor = X.PJ.iron_anchor = (ctx, x, y, ang, s) => {
    if (K.backOut && !s.shade && !s.borrowed && s.hand) K.backOut('jason');   // his back is empty until it is home
    const st = num(s.stage, 0), ev = /iron/.test(s.kind || '') || !!s.evolved, nm = ev ? 'o_iron' : 'o_anchor', k = clamp(num(s.scale, 1), 0.7, 1.7) * 0.78, H = s.hand, T = num(s.t, 0), calm = !!s.reduced, h = H ? loc(s, H[0], H[1], H[2]) : [x + 4, y + 60, 1], px = pxs(ctx), lie = st === 1, u = clamp01(num(s.lie01, 0));
    let X0 = x, Y0 = y - 4 * k, a = Math.atan2(Y0 - h[1], X0 - h[0]); const age = num(s.lieT, 0); if (lie) { Y0 = y + 22 - 9 * k; const j = calm ? 0 : 1; X0 += 1.1 * j * sin(T * 31) * (0.4 + u); Y0 += 0.8 * j * sin(T * 43) - 7 * Math.exp(-age * 16) * Math.abs(cos(age * 26)); a = lerp(a, a < 0 ? -PI / 2 : PI / 2, 0.35) + 0.06 * j * sin(T * 21); }
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const ga = ctx.globalAlpha;
    if (lie && H) {   // where it holds: a trodden ring in the sand, the prongs' furrow, sand heaped before it
      const R = num(s.hold, 60), out = eOut(clamp01(age / 0.14)), n = 26; ctx.beginPath(); for (let i = 0; i <= n; i++) { const b = i / n * TAU, q = loc(s, s.x + cos(b) * R * out, clamp(s.y + sin(b) * R * out, 300, 510), 0); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.globalAlpha = ga * 0.26; ctx.fillStyle = '#8A5F34'; ctx.fill(); ctx.globalAlpha = ga * 0.9; ctx.lineWidth = 2; ctx.strokeStyle = '#FFF3CE'; ctx.setLineDash([7, 6]); ctx.lineDashOffset = T * 26; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = ga;
      ctx.fillStyle = 'rgba(40,24,14,0.42)'; ctx.beginPath(); ctx.ellipse(x, y + 22, 21 * k, 6 * k, 0, 0, TAU); ctx.fill();
    }
    if (h) { const w = 3.1, slack = st === 0 ? 10 * sin(clamp01(T * 2) * PI) : lie ? (1 - u) * 5 + (calm ? 0 : 1.6 * sin(T * 66) * u) : -1; const J0 = Math.min(1.5, Math.max(0.3, h[2])); if (h[2] < 2.2) ropeTo(ctx, h[0], h[1], w * J0, X0, Y0, w * k * 1.05, slack); }
    if (!lie && !calm) { const l = 30 * k, sg = st === 2 ? -1 : 1; ctx.globalAlpha = ga * 0.6; ctx.beginPath(); for (const q of [-1, 0, 1]) { const nx = -sin(a) * q * 12 * k, ny = cos(a) * q * 12 * k, c = q ? 0 : 1; ctx.moveTo(X0 + nx - cos(a) * 4 * sg * c, Y0 + ny - sin(a) * 4 * sg * c); ctx.lineTo(X0 + nx - cos(a) * l * sg, Y0 + ny - sin(a) * l * sg); } line(ctx, ev ? GOLD_L : '#FFFDF2', 2.6); ctx.globalAlpha = ga; }
    X.put(ctx, nm, false, 0, X0 - cos(a) * 8 * k, Y0 - sin(a) * 8 * k, a + (st === 0 && !calm ? 0.16 * sin(T * 19) : 0), k);
    if (lie) { const D = [], j = calm ? 0 : 1; for (let i = 0; i < 6; i++) D.push([x + (i - 2.5) * 8.4 * k, y + 22 + (1.5 - Math.abs(i - 2.5)) * 1.8 * k + j * 0.8 * sin(T * 25 + i * 2), (5.4 - 0.7 * Math.abs(i - 2.5)) * k]); discs(ctx, D, SAND, 2.6); if (!calm && u > 0.05) for (let i = 0; i < 2; i++) { const v = fr(T * 2.2 + i * 0.5); X.puffLive(ctx, x + (i ? 1 : -1) * (16 + 10 * v) * k, y + 20 - 5 * v, 5.4 * k, i + 3, v, 'dust', px); } }
    ctx.restore();
  };
  X.RIB.stone_anchor = X.RIB.iron_anchor = 0;

  /** Symplegades: two cliffs come in from the kerbs, wet and rumbling, and meet over the crowd; then they fall back, crumble and stay behind. */
  X.PJ.symplegades = (ctx, x, y, ang, s) => {
    const u = clamp01(num(s.k01, 0)), gone = clamp01(num(s.gone01, 0)), age = num(s.age, num(s.t, 0)), W = num(s.width, 90), k = clamp(W / 90, 0.8, 1.7) * 0.9, wx = num(s.x, 400), n = num(s.n, 0), rise = backOut(age / 0.16), shut = n > 0 && u > 0.985, jar = calmly(s) ? 0 : 1, T = age, px = pxs(ctx), F = K.FT_PIECE && K.FT_PIECE.ja_cliff && K.ftPut;
    if (shut && s._hit !== n) { s._hit = n; s._at = age; } const hit = s._at != null ? age - s._at : 9, m = loc(s, wx, 405, 0); ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const N = F ? { mode: 'n', far: false, b: K.hob ? K.hob(px * m[2]) : 1, ps: px, flash: 0, sad: true, calm: true } : null, high = 150 * k * 0.92 * m[2];
    for (const sd of [-1, 1]) {
      const gap = lerp(108, 30 * k * 0.92, u) + 14 * gone, p = loc(s, wx, 405 + sd * gap, 0), z = p[2] * k * 0.92, up = clamp01(rise) * (1 - ease(gone)), sh = jar * (u < 0.98 ? 1.3 : Math.exp(-hit * 12) * 3) * sin(T * 71 + sd), a = -sd * (0.09 * u - 0.07 * (1 - u)), pop = rise > 1 ? rise : 1; if (up <= 0.02) continue;
      ctx.fillStyle = 'rgba(30,24,40,0.32)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 2, 44 * z * up, 8 * z, 0, 0, TAU); ctx.fill();
      ctx.save(); if (up < 1) { ctx.beginPath(); ctx.rect(p[0] - 90 * z, p[1] - 220 * z, 180 * z, 222 * z); ctx.clip(); } ctx.translate(p[0] + sh, p[1] + 2 + (1 - up) * 158 * z); ctx.rotate(a); ctx.scale(1, pop); if (F) K.ftPut(ctx, N, 'ja_cliff', 0, 0, 0, z, -sd); else { ctx.scale(z * -sd, z); ctx.beginPath(); poly(ctx, [-33, 3, -36, -46, -30, -98, -30, -120, -14, -146, 27, -146, 39, -110, 33, -60, 35, 3]); inked(ctx, ROCK, 5); } ctx.restore();
      if (F) { ctx.save(); ctx.globalAlpha *= clamp01(up * 2); K.ftPut(ctx, N, 'ja_rubble', p[0] + sh * 0.7, p[1] + 2, 0, z * 0.96, sd); ctx.restore(); }
      if (jar && (u < 0.97 || gone > 0)) for (let i = 0; i < 3; i++) { const v = fr(T * 3.1 + i / 3 + (sd > 0 ? 0.2 : 0)); X.puffLive(ctx, p[0] + sd * (gone > 0 ? -1 : 1) * (30 + 26 * v) * z + (i - 1) * 9, p[1] + 2 - 7 * v * z, 11 * z, i + 5, v, 'dust', px); }
    }
    if (hit < 0.4) {   // they meet: a flash high between them, stones fly out, and dust goes to both sides
      const z = m[2] * k, v = hit / 0.4, cy = m[1] - high * 0.56; if (hit < 0.17) { const q = hit / 0.17; ctx.save(); ctx.translate(m[0], cy); ctx.globalAlpha *= 1 - q * q; ctx.beginPath(); K.star(ctx, 0, 0, (42 + 26 * q) * z, (15 + 6 * q) * z, 9, 0.2); ctx.closePath(); inked(ctx, '#FFF6C8', 4 * z); ctx.restore(); }
      ctx.beginPath(); for (let i = 0; i < 9; i++) { const b = rnd(3, i) * 2 - 1, r = (5 + 5 * rnd(4, i)) * z * (1 - v * v), X1 = m[0] + b * 88 * z * v, Y1 = Math.min(m[1] + 4, cy - (60 + 90 * rnd(5, i)) * z * v + 260 * z * v * v + (rnd(6, i) - 0.5) * 60 * z); for (let j = 0; j < 6; j++) { const e = i + j * TAU / 6 + v * 8 * b, q = r * (0.8 + 0.4 * rnd(7 + i, j)); if (j) ctx.lineTo(X1 + cos(e) * q, Y1 + sin(e) * q); else ctx.moveTo(X1 + cos(e) * q, Y1 + sin(e) * q); } ctx.closePath(); } inked(ctx, ROCK_L, 2.8);
      if (jar) for (let i = 0; i < 6; i++) X.puffLive(ctx, m[0] + (i - 2.5) * (22 + 26 * v) * z, m[1] + 3 - 3 * v, 13 * z, i, v, 'dust', px);
    }
    ctx.restore();
  };
  function calmly(s) { return !!s.reduced; }
  X.RIB.symplegades = 0;

  /* ============================================================ the four winds: ice, heat, leaves, ribbons; a shape and a colour each */
  X.def('o_wind0', 62, 34, 36, 17, 4, (g, P, f) => {   // north: a long spike of ice, frost breaking off behind it
    const w = f / 4 * TAU; discs(g, [[-24 - (f % 2) * 2, -5, 3.6], [-28, 4 + (f % 3), 2.6], [-19, 6, 3.4]], P.aL, 2.4); g.beginPath(); for (const q of [-1, 1]) poly(g, [-14, q * 2, -20 + 2 * sin(w + q), q * 11, -2, q * 5]); inked(g, P.aD, 3); const b = () => { g.beginPath(); poly(g, [24, 0, 4, -6.6, -14, -5, -19, 1, -12, 5.6, 5, 6]); }; b(); inked(g, P.a, 3.4); g.beginPath(); poly(g, [22, 0.4, 5, 5, -11, 4.6, -16, 1.4, 2, 1.2]); g.fillStyle = P.aD; g.fill(); g.beginPath(); g.moveTo(-10, -2.4); g.lineTo(9, -3); line(g, P.aL, 2); g.beginPath(); const e = [6, 15, -4, 2][f]; g.moveTo(e - 4, -8); g.lineTo(e + 4, -8); g.moveTo(e, -12); g.lineTo(e, -4); line(g, '#FFFFFF', 1.7);
  }, X.pal(WIND[0]), { fit: 42 });
  X.def('o_wind1', 62, 38, 36, 19, 4, (g, P, f) => {   // south: hot dust that curls over itself
    const w = -f / 4 * TAU, tail = () => { g.beginPath(); g.moveTo(-30, 5 + 2 * sin(w)); g.quadraticCurveTo(-16, 14, 2, 12.6); g.lineTo(6, -12); g.quadraticCurveTo(-12, -11, -22, -4 - 2 * cos(w)); g.quadraticCurveTo(-14, -1, -30, 5 + 2 * sin(w)); g.closePath(); }; tail(); inked(g, P.a, 3.4); g.beginPath(); g.arc(8, 0, 13.4, 0, TAU); inked(g, P.a, 3.4); tail(); g.fillStyle = P.a; g.fill(); g.beginPath(); for (let i = 0; i <= 26; i++) { const u = i / 26, r = 11.6 * (1 - u * 0.9), a = w + 2.6 - u * 9; g[i ? 'lineTo' : 'moveTo'](8 + cos(a) * r, sin(a) * r); } line(g, P.aD, 3.4); g.beginPath(); g.moveTo(-24, 3); g.quadraticCurveTo(-12, 8, -2, 6); line(g, P.aD, 2.4); g.beginPath(); g.arc(8, 0, 11.4, -2.6, -1.2); line(g, P.aL, 2.6); discs(g, [[-26, -7, 2.2], [-12 + f, -15, 1.9]], P.aL, 2);
  }, X.pal(WIND[1]), { fit: 42 });
  X.def('o_wind2', 66, 34, 38, 17, 4, (g, P, f) => {   // east: a flat gust, three lines with curled ends, two leaves in it
    const d = [0, 1.4, 0, -1.4][f], L = [[-30, -7 + d, 14, -7, 5, 1], [-24, 1 - d, 23, 1, 5.4, -1], [-32, 8 + d * 0.6, 8, 8, 4.2, 1]], p = () => { g.beginPath(); for (const q of L) { g.moveTo(q[0], q[1]); g.quadraticCurveTo((q[0] + q[2]) / 2, q[1] + 3 * d, q[2], q[3]); g.arc(q[2], q[3] - q[5] * q[4] * 0.72, q[4] * 0.72, q[5] * PI / 2, q[5] * (PI / 2 - 4.1), q[5] > 0); } }; p(); line(g, INK, 6.8); p(); line(g, P.a, 3.8); g.save(); g.translate(0, -0.9); p(); line(g, P.aL, 1.1); g.restore(); leaf(g, -10 + 3 * f, -3 + 3 * sin(f * 1.6), f * 1.57 + 0.4, 6.6, P.a); leaf(g, -22 + 2 * f, 4 - 3 * sin(f * 1.6), -f * 1.57 + 1, 5.4, P.aD);
  }, X.pal(WIND[2]), { fit: 42 });
  X.def('o_wind3', 66, 34, 38, 17, 4, (g, P, f) => {   // west: two thin ribbons wound round each other
    const w = f / 4 * TAU, rib = (o) => { g.beginPath(); for (let i = 0; i <= 18; i++) { const u = i / 18; g[i ? 'lineTo' : 'moveTo'](-31 + 53 * u, sin(w + o + u * 8.4) * 9 * (1 - 0.72 * u)); } }; rib(0); line(g, INK, 7); rib(PI); line(g, INK, 7); rib(PI); line(g, P.aD, 4); rib(0); line(g, INK, 6); rib(0); line(g, P.a, 4); g.save(); g.translate(0, -0.8); rib(0); line(g, P.aL, 1.2); g.restore(); g.beginPath(); poly(g, [28, 0, 15, -6, 18, 0, 15, 6]); inked(g, P.aL, 3);
  }, X.pal(WIND[3]), { fit: 42 });
  { const F = [0, 1, 2, 3].map((i) => X.flyer('o_wind' + i, 4, i === 1 ? 20 : 15, { turn: 1 })), P = {};
    /** A wind is let out of the bag at his side: it starts small and swells on the way. */
    X.PJ.four_winds = X.PJ.open_bag = (ctx, x, y, ang, s, sub, H) => { const T = num(s.t, 1), u = s.hostile || s.air ? 1 : clamp01(T / 0.18), w = ((num(s.wind, 0) % 4) + 4) % 4; void P; if (u < 1) { ctx.save(); ctx.translate(x + 9 * (1 - u) * (w < 2 ? -1 : 1), y + 7 * (1 - u)); const k = 0.45 + 0.6 * backOut(u); ctx.scale(k, k); F[w](ctx, 0, 0, ang, s, sub, H); ctx.restore(); } else F[w](ctx, x, y, ang, s, sub, H); }; X.RIB.four_winds = X.RIB.open_bag = 0; }

  /** Through the Axes: twelve axes stand in the lane, a hole in each; the arrow goes through them all, and burns brighter with everyone it has met. s.met 0..11. */
  X.PJ.through_the_axes = (ctx, x, y, ang, s) => {
    const T = num(s.fxT, num(s.t, 0)), met = clamp(num(s.met, 0), 0, 11), wx = num(s.x, 400), wy = num(s.wy, num(s.y, 405)), p = Object.getPrototypeOf(s) || s; if (s._axes0 == null || T < 0.02) s._axes0 = wx - num(p.vx, 1000) * T; const x0 = s._axes0 + 30, step = 78, hot = met / 11, k0 = 1 + 0.05 * met; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const ga = ctx.globalAlpha, col = met > 7 ? '#FFB23E' : met > 3 ? '#FFD766' : '#FFF3C4';
    const now = Math.floor((wx - x0) / step), AX = (i) => { const ax = x0 + i * step, d = (wx - ax) / Math.max(200, num(p.vx, 1000)); if (d < -0.13 || d > 0.24 || i < 1 || i > 11) return; const q = loc(s, ax, wy, 0), up = d < 0 ? backOut((d + 0.13) / 0.1) : 1, off = clamp01((d - 0.05) / 0.13), gone = seg(d, 0.17, 0.24), sd = i % 2 ? 1 : -1; if (q[2] < 0.05 || q[2] > 1.7) return; ctx.globalAlpha = ga; if (off >= 1) X.puffLive(ctx, q[0] + sd * 16 * q[2], q[1] - 3 * q[2], 9 * q[2], i, 0.2 + 0.7 * gone, 'dust', pxs(ctx)); X.put(ctx, 'o_axe', false, 0, q[0], q[1], sd * 1.5 * off * off + (d > 0 && d < 0.06 && !s.reduced ? 0.12 * sin(d * 160) : 0), q[2] * 1.06 * Math.max(0.05, up) * (1 - gone)); if (d > 0 && d < 0.1) { const v = d / 0.1; ctx.globalAlpha = ga * (1 - v); ctx.beginPath(); ctx.arc(q[0], q[1] - 40 * q[2], (7 + 13 * v) * q[2], 0, TAU); line(ctx, INK, 4.4 * q[2]); line(ctx, col, 2.4 * q[2]); } };
    for (let i = now + 2; i > now; i--) AX(i);   // the ones it has still before it
    const A = loc(s, wx + 34, wy, 38), B = loc(s, wx - 46, wy, 38), C = loc(s, wx - Math.min(150 + 14 * met, Math.max(50, wx - s._axes0 + 10)), wy, 38), a = Math.atan2(A[1] - B[1], A[0] - B[0]), l = Math.hypot(A[0] - B[0], A[1] - B[1]), z = A[2] / Math.max(0.2, (A[2] + B[2]) / 2); void z; ctx.globalAlpha = ga;
    { const nx = -sin(a), ny = cos(a), w = (5 + 5 * hot) * k0, wC = w * 0.5 * C[2] / Math.max(0.2, A[2]); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0] + nx * w, B[1] + ny * w); ctx.lineTo(C[0] + nx * wC, C[1] + ny * wC); ctx.lineTo(C[0] - nx * wC, C[1] - ny * wC); ctx.lineTo(B[0] - nx * w, B[1] - ny * w); ctx.closePath(); ctx.globalAlpha = ga * 0.75; line(ctx, INK, 2.6); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = ga; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0] + nx * w * 0.4, B[1] + ny * w * 0.4); ctx.lineTo(C[0], C[1]); ctx.lineTo(B[0] - nx * w * 0.4, B[1] - ny * w * 0.4); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    { const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], kk = Math.max(0.66, l / 62) * k0; ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(a); ctx.scale(kk, Math.max(kk, 0.92)); arrow(ctx); ctx.restore(); if (met > 0) { const r = (6 + 9 * hot) * (1 + 0.16 * sin(T * 60)); ctx.save(); ctx.translate(A[0], A[1]); ctx.beginPath(); K.star(ctx, 0, 0, r, r * 0.42, 6, T * 9); ctx.closePath(); inked(ctx, col, 2.6); ctx.restore(); } }
    for (let i = now; i > now - 4; i--) AX(i);   // and the ones it is through
    ctx.globalAlpha = ga; ctx.restore();
  };
  X.RIB.through_the_axes = 0;

  /* ============================================================ Andromeda's */
  /** Where the end of the chain is on its way round her: b the angle (0 = straight on up the road), r how far out, alt how high. In front it rises over the road, so that it is seen above her head; the way back goes over her like a lasso, so nothing of it is ever behind her or at the camera. Beside her it stays in the picture. */
  function way(s, b, r, alt) { const c = cos(b), n = sin(b), q = c < 0 ? -c : 0; return loc(s, num(s.ox, num(s.x, 288)) + (c < 0 ? 12 * q : c * r), num(s.y, 405) + n * Math.min(r, 34 + 0.5 * r) * (1 - 0.5 * q), alt + (108 - alt) * q * (2 - q) + (c > 0 ? 42 * c * c * clamp01(r / 150) * clamp01(alt / 30) : 0)); }
  /** Points of the chain from her hand to its end; the outer part lags behind the turn. */
  function sweepPts(s, a, len, alt, lag, dir, n) { const P = [], H = loc(s, num(s.ox, num(s.x, 288)) + 8, num(s.y, 405) + 13, 44); for (let i = 0; i <= n; i++) { const u = i / n, q = way(s, a - dir * lag * u * u, 10 + (len - 10) * u, lerp(44, alt, u) + 9 * sin(u * PI)), w = Math.pow(1 - u, 2.4); P.push([lerp(q[0], H[0], w), lerp(q[1], H[1], w), lerp(q[2], H[2], w)]); } return P; }
  /** The light the chain drags behind its end: a sickle from where it was to where it is, thick at the end of the chain. Only over the road before her. */
  function sickle(ctx, s, a0, a1, len, alt, col, edge, wd) { const n = 12, O = [], I = []; if (Math.abs(a1 - a0) < 0.06) return; for (let i = 0; i <= n; i++) { const u = i / n, b = lerp(a0, a1, u); if (cos(b) < 0.12) { if (O.length > 3) break; O.length = I.length = 0; continue; } O.push(way(s, b, len, alt)); I.push(way(s, b, len - wd * Math.pow(u, 1.4) - 1, alt)); } if (O.length < 4) return; ctx.beginPath(); O.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); for (let i = I.length - 1; i >= 0; i--) ctx.lineTo(I[i][0], I[i][1]); ctx.closePath(); const ga = ctx.globalAlpha; if (edge) line(ctx, INK, 3); ctx.globalAlpha = ga * (edge ? 0.86 : 0.6); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = ga; return O; }
  /** The tide that comes with the full turn: it stands up out of the road where the chain has just passed, before her from one side to the other, and falls down again behind it. T s since the turn began, sec how long it takes. */
  function tideWave(ctx, s, len, dir, T, sec) {
    const n = 22, a0 = num(s.a0, 0), B = [], C = [], F = []; const lay = () => { if (B.length > 2) { ctx.beginPath(); B.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); for (let i = C.length - 1; i >= 0; i--) ctx.lineTo(C[i][0], C[i][1]); ctx.closePath(); inked(ctx, SEA, 4); ctx.beginPath(); B.forEach((q, i) => { const x = lerp(q[0], C[i][0], 0.5), y = lerp(q[1], C[i][1], 0.5); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); line(ctx, SEA_L, 2.6); } B.length = C.length = 0; };
    for (let i = 0; i <= n; i++) { const b = dir * lerp(-1.62, 1.62, i / n), at = ((((dir * (b - a0)) % TAU) + TAU) % TAU) / TAU * sec, g = T - at, h = g <= 0 ? 0 : Math.min(1, g / 0.035) * Math.pow(1 - clamp01((g - 0.05) / 0.17), 1.3) * (0.62 + 0.38 * cos(b)); if (h < 0.03) { lay(); continue; } const r = len * (0.86 + 0.16 * clamp01(g / 0.2)); B.push(way(s, b, r, 0)); const q = way(s, b, r - 5 * h, 36 * h * (1 + 0.1 * sin(i * 2 + T * 30))); C.push(q); F.push([q[0], q[1], (2.2 + 3.4 * h) * q[2] * (0.85 + 0.3 * Math.abs(sin(i * 2.3 + T * 24)))]); } lay(); if (F.length) discs(ctx, F, FOAM, 2.6);
  }
  X.PJ.free_chain = X.PJ.tide_chain = (ctx, x, y, ang, s) => {
    const len = num(s.len, num(s.radius, 170)), a = num(s.a, 0), a0 = num(s.a0, a - 1), dir = num(s.dir, 1) < 0 ? -1 : 1, left = clamp01(num(s.left01, 1)), full = !!s.full, tide = full || /tide/.test(s.kind || ''), T = num(s.age, num(s.t, 0)), t01 = clamp01(num(s.t01, 0)), done = t01 >= 1; if (left <= 0) return; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const ga = ctx.globalAlpha, home = done ? 1 - Math.pow(left, 1.5) : 0, L = lerp(len * (0.5 + 0.5 * eOut(clamp01(t01 / (full ? 0.16 : 0.4)))), 12, home), tr = Math.min(Math.abs(a - a0), full ? 1.7 : 1) * (done ? Math.max(0, 1 - home * 2) : 1), alt = lerp(38, 46, home); void x; void y; void ang;
    if (full) tideWave(ctx, s, len, dir, T, num(s.sec, 0.3));
    if (tr > 0.08) { sickle(ctx, s, a - dir * tr, a, L, alt, tide ? '#CFF3F0' : CREAM, true, L * 0.3); sickle(ctx, s, a - dir * tr * 0.6, a, L * 0.97, alt, '#FFFFFF', false, L * 0.12); }
    const P = sweepPts(s, a, L, alt, done ? 0.3 * (1 - home) : 0.3, dir, 9), e = P[9], d = P[8], C = K.andromedaChain; if (C) C(ctx, P, 9.6); else links(ctx, P, 10, tide ? '#B9D3DA' : IRON); cuff(ctx, e[0], e[1], Math.atan2(e[1] - d[1], e[0] - d[0]), Math.max(5, 11 * e[2]), tide ? GOLD : IRON);
    if (!done && !s.reduced) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const q = way(s, a - dir * (0.12 + 0.16 * i), L * (1.05 + 0.05 * i), alt); X.dropP(ctx, q[0], q[1], Math.max(1.2, (3 - 0.6 * i) * q[2]), Math.atan2(e[1] - d[1], e[0] - d[0]) + 1.2 * dir); } inked(ctx, tide ? FOAM : '#FFE9A8', 2.4); }   // sparks of iron, or drops
    ctx.globalAlpha = ga; ctx.restore();
  };
  X.PJ.rock_and_chain = (ctx, x, y, ang, s) => {
    const len = num(s.len, num(s.radius, 150)), a = num(s.a, 0), dir = num(s.dir, 1) < 0 ? -1 : 1, left = clamp01(num(s.left01, 1)), t01 = clamp01(num(s.t01, 0)), done = t01 >= 1, T = num(s.age, num(s.t, 0)); if (left <= 0) return; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const ga = ctx.globalAlpha, home = done ? 1 - left * left : 0, R = lerp((len - 14) * (0.3 + 0.7 * eOut(clamp01(T / 0.09))), 10, home), alt = lerp(36, 40, home), gone = Math.min(1.3, Math.abs(a - num(s.a0, a - 1.3))) * (1 - home), c = cos(a), q = way(s, a, R, alt), k = Math.min(1.5, q[2]) * clamp(num(s.width, 40) / 40, 0.8, 1.6) * lerp(1, 0.5, home), P = sweepPts(s, a, R, alt, 0.26 * (1 - home), dir, 8); void x; void y; void ang; P.forEach((o, i) => { const w = Math.pow(i / 8, 2); for (let j = 0; j < 3; j++) o[j] = lerp(o[j], q[j], w); });   // the chain always ends at the rock
    if (c > 0.05) { const g0 = way(s, a, R, 0); ctx.fillStyle = 'rgba(26,16,32,' + (0.3 * Math.min(1, c * 4)).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(g0[0], g0[1], 21 * k, 6 * k, 0, 0, TAU); ctx.fill(); } if (gone > 0.1) { sickle(ctx, s, a - dir * gone, a - dir * 0.05, R + 15, alt, '#F3E6C8', true, 32); sickle(ctx, s, a - dir * gone * 0.55, a - dir * 0.05, R + 6, alt, '#FFFFFF', false, 12); }
    if (!s.reduced && !done) for (let i = 0; i < 3; i++) { const b = a - dir * (0.24 + 0.2 * i); if (cos(b) < 0.1) continue; const g = way(s, b, R, 3); X.puffLive(ctx, g[0], g[1], 9 * Math.min(1.4, g[2]), i + 2, 0.2 + 0.25 * i, 'dust', pxs(ctx)); }
    if (K.andromedaChain) K.andromedaChain(ctx, P, 9.6); else links(ctx, P, 10, IRON); X.put(ctx, 'o_rock', false, 0, q[0], q[1], a * 1.0 + T * 5 * dir * (done ? 0 : 1), k);
    ctx.globalAlpha = ga; ctx.restore();
  };
  /** Where her chain meets somebody: it goes round him twice, pulls tight and springs off, iron sparks. */
  X.FX.chain_wrap = (ctx, x, y, s, p) => {
    const r = num(s.r, 22), cy = y - num(s.h, 26), t = clamp01(p / 0.3), off = seg(p, 0.55, 1), w = r * (1.35 - 0.4 * eOut(t) + 0.5 * off); if (p >= 1) return; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    for (const j of [0, 1]) { const n = 12, m = Math.max(3, Math.round(n * (0.35 + 0.65 * t))), P = []; for (let i = 0; i <= m; i++) { const b = PI * (1.02 - 1.04 * i / n) + off * (j ? 1 : -1) * 0.5; P.push([x + cos(b) * w, cy + (j ? 9 : -6) + sin(b) * r * 0.36 + off * off * 26, 1 - 0.55 * off]); } if (K.andromedaChain) K.andromedaChain(ctx, P, 7.4); else links(ctx, P, 7.4, s.tide ? '#B9D3DA' : IRON); }
    if (p > 0.12 && p < 0.62) { const u = (p - 0.12) / 0.5; ctx.beginPath(); for (let i = 0; i < 8; i++) { const b = i / 8 * TAU + 0.3, r0 = r * (0.95 + 0.5 * eOut(u)), r1 = r0 + r * 0.42 * (1 - u); ctx.moveTo(x + cos(b) * r0, cy + sin(b) * r0 * 0.8); ctx.lineTo(x + cos(b) * r1, cy + sin(b) * r1 * 0.8); } line(ctx, INK, 5 * (1 - u) + 0.8); line(ctx, s.tide ? '#BFE9E2' : '#DCE6FF', 2.6 * (1 - u) + 0.2); } ctx.restore();
  };
  X.RIB.free_chain = X.RIB.tide_chain = X.RIB.rock_and_chain = 0;
  /** In the sky her chain flies as a loop of itself, the cuff first. */
  X.def('o_lchain', 66, 40, 38, 20, 4, (g, P, f) => { const w = f / 4 * TAU, L = []; for (let i = 0; i <= 12; i++) { const u = i / 12; L.push([-30 + 44 * u, sin(w + u * 5.6) * 8 * (1 - 0.6 * u), 1]); } g.beginPath(); g.moveTo(-32, 12); g.quadraticCurveTo(12, 20, 24, 0); g.quadraticCurveTo(12, -20, -32, -12); g.quadraticCurveTo(4, -11, 9, 0); g.quadraticCurveTo(4, 11, -32, 12); inked(g, CREAM, 3); links(g, L, 7.4, IRON); cuff(g, 14, L[12][1], 0, 5.4, IRON); }, NOP, { fit: 46 });
  X.PJ.light_chain = X.flyer('o_lchain', 4, 16, { turn: 1 });

  /* ============================================================ Scylla's, for as long as her own file does not bring them (her necks are alive there) */
  const kHalf = (s, L, w) => (L[3] ? clamp(Math.hypot(L[3][0] - L[2][0], L[3][1] - L[2][1]) / Math.max(1, w), 0.2, 1.2) : 0.6);
  if (!X.PJ.quick_heads) X.PJ.quick_heads = X.PJ.nine_heads = (ctx, x, y, ang, s) => { const L = s.lp, p = clamp01(num(s.t01, num(s.t, 0) / 0.24)); if (!L || !L[1]) return; const i = num(s.head, 0), kT = kHalf(s, L, 2 * num(s.hw, 14)), sd = i % 3 === 0 ? -1 : i % 3 === 1 ? 1 : 0.3, f0 = (1 - Math.pow(1 - clamp01(p / 0.3), 2.4)) * (1 - ease((p - 0.5) / 0.48)), f = f0 * kT / ((1 - f0) + f0 * kT); eel(ctx, L[0][0] + sd * 6, L[0][1] + 18, 1, lerp(L[0][0] + sd * 14, L[1][0], f), lerp(L[0][1] - 16, L[1][1], f), lerp(1, Math.max(0.55, kT), f), sd * (24 - 12 * f), p < 0.3 ? 1 : p < 0.7 ? 0 : 0.3, i); };
  if (!X.PJ.far_bite) X.PJ.far_bite = (ctx, x, y, ang, s) => { const L = s.lp, o = clamp01(num(s.reach01, 0)); if (!L || !L[1] || o < 0.02) return; const n = num(s.n, 0), z = lerp(1, clamp(1 - Math.abs(L[1][1] - L[0][1]) / 330, 0.5, 1), o); eel(ctx, L[0][0], L[0][1] + 20, 1, L[1][0], L[1][1], z, (n % 2 ? 1 : -1) * lerp(28, 12, o), num(s.bite01, 0) > 0.5 ? 0 : 1, n + 1); };
  for (const q of ['quick_heads', 'nine_heads', 'far_bite']) if (X.RIB[q] == null) X.RIB[q] = 0;
  /** In the sky a head flies on its own: the neck behind it runs out into spray. */
  X.def('o_lhead', 78, 44, 46, 22, 4, (g, P, f) => { const w = f / 4 * TAU; g.beginPath(); g.moveTo(-42, 6 * sin(w)); g.quadraticCurveTo(-26, -13, -6, -9); g.lineTo(-6, 9); g.quadraticCurveTo(-26, 13, -42, 6 * sin(w)); g.closePath(); inked(g, '#A9DCD6', 3); discs(g, [[-34, -9 + 2 * sin(w), 2.4], [-29, 11 - 2 * sin(w), 2], [-39, 2, 1.8]], FOAM, 2); eel(g, -30, 5 * sin(w + 1), 0.5, 6, 0, 1.02, 6 * cos(w), [1, 0.8, 0.3, 0.7][f], 1); }, NOP, { fit: 52 });
  X.PJ.light_head = X.flyer('o_lhead', 4, 15, { turn: 1 });

  // who asks for a shot as an effect gets the same picture
  for (const q of ['stone_anchor', 'iron_anchor', 'symplegades', 'four_winds', 'open_bag', 'through_the_axes', 'free_chain', 'tide_chain', 'rock_and_chain', 'quick_heads', 'nine_heads', 'far_bite']) if (!X.FX[q]) X.FX[q] = (ctx, x, y, s) => X.PJ[q](ctx, x, y, 0, s);

  /* ============================================================ the last word of a duel: ATTACK against a boss. core tells when a blow begins, whether it lands and how far it goes (FXKIT.BLOWS); here is what is seen of it: his own weapon goes from his hand to the
   * place on the boss, does there what only it can do, and comes home. In css px. s.bI 0, 1, 2 the step, s.bLast, s.bLead seconds of lunge before it, s.bHit 0 nothing met, 1 a hit, 2 it rings off a shield; s.sx, s.sy, s.sk the place on him, drawn where he is drawn.
   * K.BLOW passes that place to the live arm, which is drawn right after it (heroChain, heroAnchor, heroBow): rope, chain and string are drawn out of the real hand. */
  const BL = K.BLOW = { x: 0, y: 0, k: 1, h: -9, i: 0, last: false, at: -9, stone: false }, BLO = { x: 0, y: 0, k: 1, h: 0, i: 0, last: false };
  /** The place in the units of c, or null when no blow is out. */
  K.blowTo = (c, now) => { if (!(Math.abs(now - BL.at) < 0.05) || BL.h < 0 || !c.getTransform) return null; const m = c.getTransform(), d = m.a * m.d - m.b * m.c; if (Math.abs(d) < 1e-9) return null; const x = BL.x - m.e, y = BL.y - m.f; BLO.x = (m.d * x - m.c * y) / d; BLO.y = (m.a * y - m.b * x) / d; BLO.k = BL.k; BLO.h = BL.h; BLO.i = BL.i; BLO.last = BL.last; return BLO; };
  K.blowOut = () => Math.abs(num(X.now, -1) - BL.at) < 0.05 && BL.h >= 0;
  function blowSay(ctx, s, h, E, H) { const m = ctx.getTransform(); BL.x = m.a * E[0] + m.c * E[1] + m.e; BL.y = m.b * E[0] + m.d * E[1] + m.f; BL.k = E[2] / Math.max(0.01, H[2]); BL.h = h; BL.i = num(s.bI, 0); BL.last = !!s.bLast; BL.at = num(s.now, 0); }
  /** Where he stands (H, the height of his shoulders) and the place that is struck (T), as far as his reach goes. */
  function blowPl(s, up) { const H = X.at3(s, s.hx, s.hy, up + num(s.hz, 0)), T = [num(s.sx, H[0]), num(s.sy, H[1] - 90), Math.max(0.2, num(s.sk, H[2]))], far = num(s.x0, s.hx + 100) - s.hx, r = num(s.bReach, 170) + 10; if (far > r + 60 && !num(s.bHit, 0)) for (let i = 0; i < 3; i++) T[i] = lerp(H[i], T[i], r / far); return [H, T]; }
  /** It rings off the shield: short hard strokes, nothing of the weapon's own mark. */
  const clank = (g, T, u) => { if (u <= 0 || u >= 1) return; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3, r0 = (13 + 20 * u) * T[2], r1 = r0 + 13 * (1 - u) * T[2]; g.moveTo(T[0] + cos(a) * r0, T[1] + sin(a) * r0); g.lineTo(T[0] + cos(a) * r1, T[1] + sin(a) * r1); } line(g, INK, 5.6 * T[2] * (1 - u) + 1); line(g, '#FFFFFF', 3 * T[2] * (1 - u)); };
  /** Bits that fly off: L = colours. */
  const bits = (g, T, u, n, R, L, r, seed) => { if (u <= 0 || u >= 1) return; const k = T[2]; for (let q = 0; q < L.length; q++) { g.beginPath(); for (let i = q; i < n; i += L.length) { const a = -PI / 2 + (i / (n - 1) - 0.5) * 4.3 + 0.3 * hs(seed + i), v = R * (0.6 + 0.6 * hs(seed + i * 2.3)) * k, d = v * (1 - (1 - u) * (1 - u)), x = T[0] + cos(a) * d, y = T[1] + sin(a) * d + 46 * k * u * u, z = r * k * (0.7 + 0.6 * hs(i * 5.1)) * (1 - 0.7 * u), w = u * 7 + i; poly(g, [x + cos(w) * z, y + sin(w) * z, x + cos(w + 2) * z, y + sin(w + 2) * z, x + cos(w + 3.4) * z * 1.1, y + sin(w + 3.4) * z * 1.1, x + cos(w + 5) * z, y + sin(w + 5) * z]); } inked(g, L[q], 2.6 * Math.max(0.7, k)); } };
  /** The light behind a blow that came round: a sickle from (x0, y0) over the control point to (x1, y1), thick at the end where it hits. */
  const sweepLight = (g, x0, y0, cx, cy, x1, y1, w, a, col, core) => { if (a >= 0.98) return; const O = [], I = [], n = 12; for (let i = 0; i <= n; i++) { const u = lerp(a, 1, i / n), v = 1 - u, x = v * v * x0 + 2 * v * u * cx + u * u * x1, y = v * v * y0 + 2 * v * u * cy + u * u * y1, tx = 2 * v * (cx - x0) + 2 * u * (x1 - cx), ty = 2 * v * (cy - y0) + 2 * u * (y1 - cy), l = Math.hypot(tx, ty) || 1, b = w * Math.pow(i / n, 1.3); O.push([x - ty / l * b, y + tx / l * b]); I.push([x + ty / l * b * 0.35, y - tx / l * b * 0.35]); } const p = (f) => { g.beginPath(); O.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); for (let i = n; i >= 0; i--) g.lineTo(lerp(O[i][0], I[i][0], f), lerp(O[i][1], I[i][1], f)); g.closePath(); }; p(1); inked(g, col, 3); p(0.45); g.fillStyle = core; g.fill(); };
  /** The dust a heavy thing knocks off him, out to all sides. */
  const cloud = (g, C, k, h) => { const u = seg(h, 0, 0.32); if (u >= 1) return; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + 0.4, d = (20 + 30 * eOut(u)) * k; X.puffLive(g, C[0] + cos(a) * d * 1.15, C[1] + sin(a) * d * 0.8 - 8 * u * k, (9 + 3 * (j % 2)) * k, j, 0.15 + 0.85 * u, 'dust', pxs(g)); } };
  const star = (g, x, y, r, q, n, a, col, w) => { g.beginPath(); K.star(g, x, y, r, q, n, a); g.closePath(); inked(g, col, w); };

  /** Andromeda. One and two: the chain flies out of her hand, goes twice round the boss, the cuff snaps shut, it pulls tight and lets go. The last: the rock on its end comes over her shoulder and into him. */
  X.WFX.blow_chain = (ctx, s) => {
    const h = s.age - num(s.bLead, 0); if (h < 0) return; const [H, T0] = blowPl(s, 46), k = T0[2], last = !!s.bLast, tide = /tide/.test(s.bW || ''), hit = num(s.bHit, 0), i = num(s.bI, 0), sd = i % 2 ? -1 : 1, calm = !!s.reduced, end = last ? 0.44 : 0.33, T = [T0[0], T0[1], k]; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    const steel = tide ? '#B9D3DA' : IRON, put = (P, w) => (K.andromedaChain ? K.andromedaChain(ctx, P, w) : links(ctx, P, w, steel));
    if (!last) {
      const W = 38 * k * (h < 0.1 ? 1.12 - 1.2 * h : h < 0.2 ? 1 - 0.7 * (h - 0.1) + (calm ? 0 : 0.03 * sin(h * 160)) : 1 + 2.2 * (h - 0.2)), home = ease(seg(h, 0.21, end)), g = clamp01((h + 0.035) / 0.12), way = hit === 2 ? 0.5 : 2.1 * TAU, th = way * g, E = [lerp(T[0] + sd * W, H[0] + 20 * H[2] * sd, home), lerp(T[1] + 9 * k, H[1] - 12 * H[2], home), lerp(k, H[2], home)];
      if (h < 0.09) sweepLight(ctx, H[0] + sd * 74 * H[2], H[1] - 6 * H[2], H[0] + sd * 96 * H[2], T[1] - 26 * k, T[0] + sd * W * 0.9, T[1] + 6 * k, 17 * k, clamp01(h / 0.09), tide ? '#CFF3F0' : CREAM, '#FFFFFF');
      if (home < 0.02) {   // round him: only what lies before him is seen
        const at = (a) => [T[0] + sd * cos(a) * W, T[1] + 9 * k + sin(a) * W * 0.3 - a / TAU * 21 * k, k * (1 + 0.1 * sin(a))]; let L = [], tip = null; const n = Math.max(2, Math.ceil(th / 0.3)); for (let j = 0; j <= n; j++) { const a = th * j / n, q = at(a); if (sin(a) > -0.12) L.push(q); else { if (L.length > 2) put(L, 10.5); L = []; } tip = [q, a]; } if (L.length > 2) put(L, 10.5);
        if (tip) { const q = tip[0], f = sin(tip[1]) >= -0.12 || g >= 1; if (f) cuff(ctx, q[0], q[1], sd > 0 ? tip[1] + PI / 2 : PI / 2 - tip[1], 10 * k, tide ? GOLD : IRON_L); if (g >= 1 && hit === 1) { const u = seg(h, 0.085, 0.24); if (u < 1) { star(ctx, q[0], q[1] - 4 * k, (10 + 15 * u) * k, (4 + 5 * u) * k * (1 - u), 6, 0.3 + u, tide ? FOAM : '#CFE0FF', 3 * k); } } }
        if (hit === 1) bits(ctx, [T[0], T[1], k], seg(h, 0, 0.21), 10, 54, tide ? [FOAM, SEA_L] : ['#DCE3EA', '#7E9BE0'], 5, i * 7);
      } else { const P = [], q0 = [E[0], E[1], E[2]]; for (let j = 0; j <= 6; j++) { const u = j / 6; P.push([q0[0] + sd * (16 * u + 8 * sin(u * 5 + h * 40)) * E[2] * (1 - home), q0[1] - (22 * u - 26 * u * u * home) * E[2] * (1 - home), q0[2]]); } put(P, 10); const e = P[6], d = P[5]; cuff(ctx, e[0], e[1], Math.atan2(e[1] - d[1], e[0] - d[0]), 9 * E[2], tide ? GOLD : IRON_L); }
      if (hit === 2) clank(ctx, T, seg(h, 0, 0.18)); blowSay(ctx, s, h, E, H);
    } else {
      const u = clamp01(h / 0.09), back = ease(seg(h, 0.14, end)), C = [T[0] - 4 * k, T[1] - 6 * k], jump = hit === 2 ? 1.5 : 1, x = lerp(C[0] + 16 * k * sin(clamp01(h / 0.14) * PI * 0.5) * jump, H[0] + 13 * H[2], back), y = lerp(C[1] + 3 * k * u, H[1] + 28 * H[2], back) - 26 * k * sin(clamp01((h - 0.05) / 0.3) * PI) * (h > 0.05 ? 1 : 0), z = lerp(k, H[2], back) * 1.36 * (1 - 0.62 * back);
      if (h < 0.12) sweepLight(ctx, H[0] + 30 * H[2], H[1] - 30 * H[2], H[0] + 84 * H[2], T[1] - 92 * k, C[0] + 6 * k, C[1] - 8 * k, 30 * k, clamp01(h / 0.12), tide ? '#CFF3F0' : '#F3E6C8', '#FFFFFF');
      if (hit === 1 && h < 0.2) { const v = seg(h, 0, 0.2); ctx.save(); ctx.globalAlpha *= 1 - v * v * v; star(ctx, C[0], C[1], (40 + 26 * eOut(v)) * k, (20 + 12 * v) * k * (1 - v), 10, 0.16, '#CFE0FF', 4 * k); ctx.restore(); }
      if (hit === 1) { cloud(ctx, C, k, h); bits(ctx, [C[0], C[1], k], seg(h, 0, 0.34), 13, 92, [ROCK_L, ROCK_D, '#7E9BE0'], 8, 3); } X.put(ctx, 'o_rock', false, 0, x, y, 0.5 + h * (calm ? 2 : 9), z); if (hit === 2) clank(ctx, T, seg(h, 0, 0.2)); blowSay(ctx, s, h, [x, y, z], H);
    }
    ctx.restore();
  };
  /** Scylla. One: the head on her left, two: the head on her right, the last: all three. A neck shoots out of her back, the jaw shuts on him and shakes him, water flies, it comes home. */
  X.WFX.blow_heads = (ctx, s) => {
    const h = s.age - num(s.bLead, 0); if (h < -0.06) return; const [, T] = blowPl(s, 60), R0 = X.at3(s, s.hx - 5, s.hy, 34 + num(s.hz, 0)), k = T[2], last = !!s.bLast, hit = num(s.bHit, 0), i = num(s.bI, 0), end = last ? 0.44 : 0.32, calm = !!s.reduced, now = num(s.now, 0), W = last ? [[0, -34, 4, -1], [2, 34, 2, 1], [1, 3, 30, 0.5]] : i % 2 ? [[2, 24, 8, 1]] : [[0, -26, 6, -1]]; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    W.forEach((w, n) => {
      const g = h - (last ? n * 0.02 : 0), out = g < 0 ? clamp01((g + 0.06) / 0.06) * 0.9 : hit === 2 ? 1 - 0.3 * ease(g / 0.08) : 1, home = ease(seg(g, last ? 0.22 : 0.15, end - 0.01)), f = out * (1 - home), tug = g > 0.04 && home < 0.02 && !calm ? 3.4 * sin(g * 74) * k : 0, B = [T[0] + w[1] * k + tug, T[1] - w[2] * k + Math.abs(tug) * 0.4]; if (K.scyllaOut) K.scyllaOut(w[0], now);
      const x0 = R0[0] + w[3] * 7 * R0[2], y0 = R0[1], x1 = lerp(x0 + w[3] * 18 * R0[2], B[0], f), y1 = lerp(y0 - 44 * R0[2], B[1], f), k1 = lerp(R0[2], k * 1.12, f), open = g < 0.012 ? 1 : g < 0.03 ? 0.5 : home > 0.1 ? 0.35 : g < 0.09 ? 0 : 0.1;
      if (hit === 1 && g >= 0 && g < 0.24) {   // what he leaves on him: a ring of water jumps up, two rows of teeth stay as long as he holds
        const u = seg(g, 0, 0.24), r = (13 + 25 * eOut(u)) * k * (last ? 1.12 : 1), v = seg(u, 0.4, 1); ctx.beginPath(); if (v <= 0) { for (let j = 0; j <= 18; j++) { const a = j / 18 * TAU, q = r * (j % 2 ? 0.68 : 1.06 + 0.2 * hs(j + n)); if (j) ctx.lineTo(B[0] + cos(a) * q, B[1] + sin(a) * q * 0.86); else ctx.moveTo(B[0] + cos(a) * q, B[1] + sin(a) * q * 0.86); } ctx.closePath(); inked(ctx, SEA_L, 3.4 * k); ctx.beginPath(); ctx.ellipse(B[0], B[1], r * 0.62, r * 0.52, 0, 0, TAU); ctx.fillStyle = FOAM; ctx.fill(); } else { for (let j = 0; j < 9; j++) { const a = j / 9 * TAU, q = r * (0.98 + 0.5 * v + 0.2 * hs(j * 2 + n)); X.dropP(ctx, B[0] + cos(a) * q, B[1] + sin(a) * q * 0.86 + 22 * v * v * k, 7 * (1 - v) * k, a); } inked(ctx, SEA_L, 3.2 * k * (1 - 0.6 * v)); }
      }
      eel(ctx, x0, y0, R0[2], x1, y1, k1, w[3] * (last ? 20 : 26) * R0[2] * (1 - 0.45 * f), open, i + n);
      if (hit === 1 && g >= 0) { const u = seg(g, 0.01, 0.28); if (u > 0 && u < 1) { ctx.beginPath(); for (let j = 0; j < 7; j++) { const a = -PI / 2 + (j - 3) * 0.55, d = (20 + 40 * u) * k; X.dropP(ctx, B[0] + cos(a) * d, B[1] + sin(a) * d + 40 * u * u * k, (4.4 - 2.6 * u) * k, a); } inked(ctx, j3(n), 2.6 * k); } } else if (hit === 2) clank(ctx, [B[0], B[1], k], seg(g, 0, 0.18));
    });
    ctx.restore();
  };
  const j3 = (n) => (n === 1 ? SEA_L : FOAM);
  /** Jason. The last blow: the stone goes round over his head on its rope and into the boss; it cracks something, falls and is pulled home. */
  X.WFX.blow_anchor = (ctx, s) => {
    const h = s.age - num(s.bLead, 0); if (h < 0) return; const [H, T] = blowPl(s, 46), k = T[2], ev = /iron/.test(s.bW || ''), hit = num(s.bHit, 0), end = 0.44, calm = !!s.reduced, back = ease(seg(h, 0.17, end)), C = [T[0], T[1] - 10 * k], fall = clamp01((h - 0.06) / 0.16), x = lerp(C[0] + 5 * k * fall, H[0] + 17 * H[2], back), y = lerp(C[1] + 34 * k * fall * fall, H[1] - 4 * H[2], back) - 12 * k * sin(back * PI), z = lerp(k * 1.42, H[2] * 0.86, back), a = lerp(-2.15 + (hit === 2 ? 0.8 * fall : 0), -1.25, Math.max(back, fall * 0.4)); ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    if (h < 0.12) sweepLight(ctx, H[0] - 66 * H[2], H[1] - 42 * H[2], H[0] - 30 * H[2], T[1] - 116 * k, C[0] - 2 * k, C[1] - 12 * k, 30 * k, clamp01(h / 0.12), '#F6D58A', '#FFFDF2');
    if (hit === 1 && h < 0.24) { const u = seg(h, 0, 0.24), e = eOut(clamp01(u * 2)); ctx.save(); ctx.globalAlpha *= 1 - u * u * u; ctx.beginPath(); for (let i = 0; i < 6; i++) { const b = i / 6 * TAU + 0.35, l = (34 + 22 * hs(i)) * k * e, m = b + 0.3 * (i % 2 ? 1 : -1); ctx.moveTo(C[0] + cos(b) * 9 * k, C[1] + sin(b) * 9 * k); ctx.lineTo(C[0] + cos(m) * l * 0.55, C[1] + sin(m) * l * 0.55); ctx.lineTo(C[0] + cos(b) * l, C[1] + sin(b) * l); } line(ctx, INK, 7 * k); line(ctx, GOLD, 3.4 * k); ctx.beginPath(); ctx.arc(C[0], C[1], (22 + 34 * eOut(u)) * k, 0, TAU); line(ctx, INK, 6.4 * k * (1 - u) + 1); line(ctx, BRONZE_L, 3.6 * k * (1 - u) + 0.4); ctx.restore(); }   // cracks and the ring of a gong
    if (hit === 1) { cloud(ctx, C, k, h); bits(ctx, [C[0], C[1], k], seg(h, 0, 0.32), 12, 84, [ROCK_L, SAND, ROCK_D], 7, 11); }
    X.put(ctx, ev ? 'o_iron' : 'o_anchor', false, 0, x - cos(a) * 15 * z, y - sin(a) * 15 * z, a + (h > 0.02 && h < 0.09 && !calm ? 0.12 * sin(h * 150) : 0), z);
    if (hit === 2) clank(ctx, T, seg(h, 0, 0.2));
    blowSay(ctx, s, h, [x - cos(a) * 15 * z, y - sin(a) * 15 * z, z / 1.42], H); ctx.restore();
  };
  /** Odysseus. The last blow: the great bow; the arrow leaves a ring of gold behind it, as once in the axes, springs a second one open where it lands, and stands in him, trembling. */
  X.WFX.blow_arrow = (ctx, s) => {
    const h = s.age - num(s.bLead, 0); if (h < 0) return; const [H, T] = blowPl(s, 62), k = T[2], hit = num(s.bHit, 0), end = 0.44, calm = !!s.reduced, S = [H[0] - 4 * H[2], H[1] - 22 * H[2], H[2]], a = Math.atan2(T[1] - S[1], T[0] - S[0]), fall = seg(h, 0.27, end), l = Math.hypot(T[0] - S[0], T[1] - S[1]); ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) { const u = clamp01((h + 0.03 - 0.03 * i) / (i ? 0.26 : 0.16)); if (u >= 1 || (i && hit !== 1)) continue; const v = i ? 1 : 0.42, z = lerp(S[2], k, v), x = lerp(S[0], T[0], v), y = lerp(S[1], T[1], v), r = (i ? 24 + 26 * eOut(u) : 13 + 9 * u) * z, p = () => { ctx.beginPath(); ctx.ellipse(x, y, r, r * (i ? 0.92 : 0.42), a + PI / 2, 0, TAU); }; p(); line(ctx, INK, 8 * z * (1 - u) + 1.2); p(); line(ctx, i ? '#FFB23E' : GOLD, 5 * z * (1 - u) + 0.4); }
    if (h < 0.1) { const u = h / 0.1, x0 = lerp(S[0], T[0], u * 0.9), y0 = lerp(S[1], T[1], u * 0.9), nx = -sin(a), ny = cos(a), w = 9 * k * (1 - u * 0.6); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(T[0] - cos(a) * 14 * k + nx * w, T[1] - sin(a) * 14 * k + ny * w); ctx.lineTo(T[0], T[1]); ctx.lineTo(T[0] - cos(a) * 14 * k - nx * w, T[1] - sin(a) * 14 * k - ny * w); ctx.closePath(); inked(ctx, '#FFE08A', 3); }
    if (hit === 1 && h < 0.2) { const u = seg(h, 0, 0.2); ctx.save(); ctx.globalAlpha *= 1 - u * u * u; star(ctx, T[0], T[1], (30 + 14 * eOut(u)) * k, (15 + 5 * u) * k * (1 - 0.8 * u), 8, 0.39, GOLD_L, 3.4 * k); ctx.restore(); }
    { const tr = h < 0.27 && !calm ? 0.09 * sin(h * 95) * Math.exp(-h * 7) : 0, bounce = hit === 2 ? -30 * k * sin(clamp01(h / 0.44) * PI) : 0, z = Math.max(1.05 * k, 0.9), b = a + tr + (hit === 2 ? h * 9 : 0) + 1.5 * fall * fall; ctx.save(); ctx.translate(T[0] + 7 * cos(a) * k - bounce, T[1] + 7 * sin(a) * k + 70 * k * fall * fall + bounce); ctx.rotate(b); ctx.scale(z * 1.5, z * 1.5); ctx.translate(-27, 0); arrow(ctx); ctx.restore(); }
    if (hit === 1) bits(ctx, [T[0], T[1], k], seg(h, 0, 0.28), 9, 58, [GOLD, BRONZE], 5, 5); else if (hit === 2) clank(ctx, T, seg(h, 0, 0.2));
    blowSay(ctx, s, h, [T[0], T[1], k], H); void l; ctx.restore();
  };
  Object.assign(X.UP_FX, { blow_chain: 1, blow_heads: 1, blow_anchor: 1, blow_arrow: 1 });
  Object.assign(X.BLOWS || (X.BLOWS = {}), { andromeda: { fx: 'blow_chain', w: 'free_chain', last: 'rock_and_chain', h: 74 }, scylla: { fx: 'blow_heads', w: 'quick_heads', last: 'quick_heads', h: 74, many: true, ring: '#6CC4D6' }, jason: { fx: 'blow_anchor', w: 'stone_anchor', last: 'stone_anchor', h: 84 }, odysseus: { fx: 'blow_arrow', w: 'through_the_axes', last: 'through_the_axes', h: 88, ring: '#FFD766' } });

  /* ============================================================ the small effects of the blows */
  /** The anchor strikes the road: sand jumps in a ring, clods fly. s.r = how wide. */
  X.FX.anchor_dust = (ctx, x, y, s, p, sd) => {
    const R = num(s.r, 36), px = pxs(ctx), u = eOut(p), n = 9; ctx.save(); const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p); ctx.beginPath(); ctx.ellipse(x, y, R * (0.4 + 0.7 * u), R * (0.4 + 0.7 * u) * 0.3, 0, 0, TAU); line(ctx, INK, 5 * (1 - p) + 1); line(ctx, CREAM, 3 * (1 - p) + 0.6); ctx.globalAlpha = ga;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + num(sd, 0), c = cos(a), z = sin(a); X.puffLive(ctx, x + c * R * (0.35 + 0.75 * u), y + z * R * 0.26 - 4 * u, R * 0.2 * (1 + 0.2 * z), i, p, 'dust', px); }
    if (p < 0.85) { ctx.beginPath(); for (let i = 0; i < 7; i++) { const b = (i - 3) / 3, v = p / 0.85, X0 = x + b * R * 0.95 * v, Y0 = y - (16 + 34 * hs(num(sd, 0) + i * 2.3)) * 4 * v * (1 - v) * (R / 36), r = (2.4 + 2.2 * hs(i * 5.1)) * (1 - 0.4 * v); poly(ctx, [X0 + r, Y0, X0 + r * 0.2, Y0 - r, X0 - r, Y0 - r * 0.3, X0 - r * 0.4, Y0 + r]); } inked(ctx, '#C79F62', 2.2); } ctx.restore();
  };
  /** A wind meets someone: ice breaks, dust curls out, leaves fly, two ribbons whirl off. s.wind 0..3, s.h = how high. */
  X.FX.wind_puff = (ctx, x, y, s, p, sd) => {
    const w = ((num(s.wind, 0) % 4) + 4) % 4, C = WIND[w], r = num(s.r, 18), cy = y - num(s.h, 20), u = eOut(p), ga = ctx.globalAlpha, seed = num(sd, 0); ctx.save(); ctx.translate(x, cy); ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalAlpha = ga * (1 - Math.pow(p, 3));
    if (w === 0) { ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed, d = r * (0.2 + 1.15 * u), l = r * 0.6 * (1 - 0.6 * p), c = cos(a), n = sin(a); poly(ctx, [c * (d + l), n * (d + l), c * d - n * l * 0.3, n * d + c * l * 0.3, c * (d - l * 0.4), n * (d - l * 0.4), c * d + n * l * 0.3, n * d - c * l * 0.3]); } inked(ctx, C[0], 3); if (p < 0.5) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * PI / 3 + seed; ctx.moveTo(cos(a) * r * 0.6, sin(a) * r * 0.6); ctx.lineTo(-cos(a) * r * 0.6, -sin(a) * r * 0.6); } line(ctx, '#FFFFFF', 2.6 * (1 - p)); } }
    else if (w === 1) { const px = pxs(ctx); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + seed + u * 1.6; discs(ctx, [[cos(a) * r * (0.3 + 0.8 * u), sin(a) * r * (0.3 + 0.7 * u) - 5 * u, r * 0.36 * (1 - 0.75 * p)]], i % 2 ? C[0] : C[2], 2.6); } ctx.beginPath(); for (let i = 0; i <= 16; i++) { const q = i / 16, a = seed + p * 5 + q * 6, d = r * (0.2 + 0.9 * u) * q; ctx[i ? 'lineTo' : 'moveTo'](cos(a) * d, sin(a) * d); } line(ctx, INK, 5.4 * (1 - p) + 1); line(ctx, C[1], 3 * (1 - p)); void px; }
    else if (w === 2) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = seed + i * TAU / 3 + p * 1.1, d = r * (0.45 + 0.75 * u), cx = cos(a) * d * 0.7, cy2 = sin(a) * d * 0.55; for (let j = 0; j <= 9; j++) { const v = j / 9, b = a - 1.9 + v * 4.4, l = r * (0.62 - 0.46 * v); ctx[j ? 'lineTo' : 'moveTo'](cx + cos(b) * l, cy2 + sin(b) * l * 0.8); } } line(ctx, INK, 6 * (1 - p) + 1); line(ctx, C[0], 3.4 * (1 - p)); for (let i = 0; i < 4; i++) { const b = i * 1.7 + seed; leaf(ctx, cos(b) * r * (0.3 + u), sin(b) * r * 0.6 * (0.3 + u) - r * 0.7 * u, b + p * 7, 5.4 * (1 - 0.4 * p), i % 2 ? C[0] : C[1]); } }
    else for (const q of [0, 1]) { const f = () => { ctx.beginPath(); for (let i = 0; i <= 12; i++) { const v = i / 12, a = seed + q * PI + v * 2.6 + p * 4, d = r * (0.35 + 0.95 * u) * (0.6 + 0.4 * v); ctx[i ? 'lineTo' : 'moveTo'](cos(a) * d, sin(a) * d * 0.85); } }; f(); line(ctx, INK, 6 * (1 - p) + 1); f(); line(ctx, q ? C[1] : C[0], 3.6 * (1 - p) + 0.2); }
    ctx.restore();
  };
  /** The arrow has met one more: a gold ring springs open, the more of them, the wider and hotter. s.n = how many. */
  X.FX.axe_ping = (ctx, x, y, s, p) => { const n = clamp(num(s.n, 1), 1, 11), r = num(s.r, 17), cy = y - num(s.h, 34), u = eOut(p), col = n > 7 ? '#FF9A2E' : n > 3 ? '#FFC93F' : GOLD_L; ctx.save(); const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p * p); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, cy, r * (0.35 + 0.95 * u), 0, TAU); line(ctx, INK, 6 * (1 - p) + 1.6); line(ctx, col, 3.6 * (1 - p) + 0.4); const m = 4 + Math.min(4, Math.floor(n / 2)); ctx.beginPath(); for (let i = 0; i < m; i++) { const a = i / m * TAU - PI / 2 + n * 0.4, a0 = r * (0.6 + 0.9 * u), a1 = a0 + r * 0.6 * (1 - p); ctx.moveTo(x + cos(a) * a0, cy + sin(a) * a0); ctx.lineTo(x + cos(a) * a1, cy + sin(a) * a1); } line(ctx, INK, 5 * (1 - p) + 1); line(ctx, CREAM, 2.6 * (1 - p) + 0.3); if (p < 0.45) { ctx.beginPath(); K.star(ctx, x, cy, r * 0.7 * (1 - p), r * 0.26, 4, 0.4 + p); ctx.closePath(); inked(ctx, '#FFFFFF', 2.4); } ctx.restore(); };
  /** Jaws have shut on someone (the head itself is drawn with its neck): short sparks fly off to both sides of it, spittle drops. Nothing lies over head or prey. */
  X.FX.jaw_snap = (ctx, x, y, s, p, sd) => {
    const r = num(s.r, 24), cy = y - num(s.h, 26), u = eOut(p); ctx.save(); ctx.translate(x, cy); ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath();
    if (p < 0.7) { const v = p / 0.7, L = r * 0.55 * sin(PI * Math.min(1, 0.25 + v * 0.75)); for (const q of [-1, 1]) for (const a of [-0.62, 0, 0.55]) { const c = q * cos(a), n = sin(a), d = r * (1.02 + 0.6 * eOut(v) + (a ? 0 : 0.12)), w = 2.7 * (1 - v * 0.6); ctx.moveTo(c * d + n * w, n * d - c * w); ctx.lineTo(c * (d + L), n * (d + L)); ctx.lineTo(c * d - n * w, n * d + c * w); ctx.lineTo(c * (d - 3), n * (d - 3)); ctx.closePath(); } inked(ctx, '#FFE79A', 2.6); }
    if (p > 0.1) { ctx.beginPath(); for (let i = 0; i < 4; i++) { const q = i % 2 ? 1 : -1, d = r * (0.7 + (i > 1 ? 0.55 : 0.3) * u); X.dropP(ctx, q * d, -r * 0.3 - r * (0.5 + 0.2 * i) * u + r * 2 * u * u, 2.5 * (1 - 0.75 * p), PI / 2 + num(sd, 0) * 0.1); } inked(ctx, '#BFE9E2', 1.8); } ctx.restore();
  };

  /* ============================================================ the icons of the weapons */
  const water = (g, x0, x1, y, h, seed) => { const n = 5, w = (x1 - x0) / n; g.beginPath(); g.moveTo(x0, y + h); g.lineTo(x0, y); for (let i = 0; i < n; i++) g.quadraticCurveTo(x0 + w * (i + 0.5), y - 8 + 3 * ((i + (seed || 0)) % 2), x0 + w * (i + 1), y); g.lineTo(x1, y + h); g.quadraticCurveTo((x0 + x1) / 2, y + h + 5, x0, y + h); g.closePath(); inked(g, SEA, 4); g.beginPath(); for (let i = 0; i < n; i++) { g.moveTo(x0 + w * i + 2, y + 1); g.quadraticCurveTo(x0 + w * (i + 0.5), y - 5 + 3 * ((i + (seed || 0)) % 2), x0 + w * (i + 1) - 2, y + 1); } line(g, FOAM, 2.8); };
  const heads = (g, L, k) => { for (const q of L) eel(g, q[0], q[1], k * 0.86, q[2], q[3], k * (q[6] || 1), q[4], q[5], q[0]); };
  X.def('o_heads', 74, 66, 37, 40, 1, (g) => { heads(g, [[0, 20, -20, -12, 9, 1], [2, 20, 21, -10, -9, 1], [1, 22, 2, -23, 4, 1]], 0.74); }, NOP, { fit: 62 });
  X.def('o_nine', 84, 74, 42, 46, 1, (g) => { g.beginPath(); g.arc(0, -8, 25, 0, TAU); g.fillStyle = 'rgba(255,210,90,0.5)'; g.fill(); heads(g, [[-3, 22, -30, 4, 10, 0.9], [3, 22, 30, 6, -10, 0.9], [-2, 22, -22, -20, 8, 1], [3, 22, 23, -18, -8, 1], [0, 24, 1, -30, 4, 1]], 0.66); g.beginPath(); poly(g, [-10, -33, -12, -44, -5, -39, 0, -47, 5, -39, 12, -44, 10, -33]); g.save(); g.translate(2, 2); inked(g, GOLD, 3); g.restore(); }, NOP, { fit: 68 });
  X.def('o_far', 78, 62, 39, 31, 1, (g) => { eel(g, -30, 24, 0.8, 9, -4, 1.22, -15, 1, 1); g.beginPath(); for (const q of [[-20, -20, -6, -21], [-27, -10, -16, -11]]) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } line(g, INK, 5.6); line(g, CREAM, 2.8); }, NOP, { fit: 68 });
  const spiral = (r0, r1, a0, a1, n, ky) => { const P = []; for (let i = 0; i <= n; i++) { const u = i / n, a = lerp(a0, a1, u), r = lerp(r0, r1, u); P.push([cos(a) * r, sin(a) * r * (ky || 1), 1]); } return P; };
  X.def('o_chain', 70, 66, 35, 33, 1, (g) => { const P = spiral(24, 11, -0.5, 6.2, 30, 0.9); g.beginPath(); g.arc(0, 0, 27, 2.4, 5.4); g.arc(-2, -2, 18, 5.2, 2.6, true); g.closePath(); inked(g, CREAM, 3.4); links(g, P, 8.6, IRON); cuff(g, P[0][0], P[0][1], -1.0, 7.4, IRON); }, NOP, { fit: 60 });
  X.def('o_tide', 76, 72, 38, 37, 1, (g) => { const P = spiral(25, 12, -0.5, 6.0, 30, 0.88); water(g, -33, 33, 14, 16, 1); g.save(); g.translate(0, -5); links(g, P, 8.6, '#C4DDE2'); cuff(g, P[0][0], P[0][1], -1.0, 7.8, GOLD); g.restore(); discs(g, [[-26, 15, 4.6], [-17, 18, 5.4], [-6, 19, 5.8], [6, 19, 5.8], [17, 18, 5.4], [27, 15, 4.4]], FOAM, 3.4); }, NOP, { fit: 64 });
  X.def('o_rockchain', 76, 68, 38, 34, 1, (g) => { const P = []; for (let i = 0; i <= 14; i++) { const u = i / 14; P.push([lerp(-31, -2, u), lerp(-22, 4, u) - 9 * sin(u * PI), 1]); } g.beginPath(); g.arc(8, 6, 28, -0.5, 1.5); g.arc(4, 4, 23, 1.4, -0.4, true); g.closePath(); inked(g, CREAM, 3.2); g.save(); g.translate(9, 8); boulder(g, 19.5); g.restore(); links(g, P, 8.6, IRON); }, NOP, { fit: 66 });
  const coil = (g, x, y, r) => { for (let i = 0; i < 3; i++) { const p = () => { g.beginPath(); g.ellipse(x + i * 1.6, y + i * 3.8, r, r * 0.42, 0.1, 0, TAU); }; p(); line(g, INK, 6.6); p(); line(g, ROPE, 3.8); } }, hangRope = (g) => { const p = () => { g.beginPath(); g.moveTo(-20, -23); g.quadraticCurveTo(-32, -10, -22, 6); g.quadraticCurveTo(-14, 16, -20, 22); }; p(); line(g, INK, 6.8); p(); line(g, ROPE, 4); g.setLineDash([2, 3.4]); p(); line(g, ROPE_D, 1.4); g.setLineDash([]); };
  X.def('o_ianchor', 70, 72, 35, 36, 1, (g) => { hangRope(g); coil(g, -15, 19, 11); g.save(); g.translate(-16, -24); g.rotate(0.92); g.scale(1.42, 1.42); stone(g); g.restore(); }, NOP, { fit: 64 });
  X.def('o_iiron', 72, 74, 36, 37, 1, (g) => { g.beginPath(); g.arc(3, 2, 25, 0, TAU); g.fillStyle = 'rgba(255,210,90,0.45)'; g.fill(); hangRope(g); coil(g, -15, 20, 11); g.save(); g.translate(-15, -23); g.rotate(0.9); g.scale(1.36, 1.36); iron(g); g.restore(); }, NOP, { fit: 64 });
  const cliffs = (g, x, y, k) => { for (const sd of [-1, 1]) { g.save(); g.translate(x + sd * 17 * k, y); g.rotate(-sd * 0.12); g.scale(-sd * k, k); g.beginPath(); const L = [-16, 24, -18, 4, -15, -14, -9, -30, 4, -34, 13, -27, 11, -18, 15, -8, 11, 4, 14, 12, 12, 24]; poly(g, L); inked(g, ROCK, 4 / k); g.save(); g.beginPath(); poly(g, L); g.clip(); g.fillStyle = ROCK_L; g.beginPath(); poly(g, [-22, 30, -22, -36, -4, -36, -7, -20, -12, -4, -8, 12, -12, 30]); g.fill(); g.fillStyle = '#4E7A72'; g.fillRect(-22, 15, 44, 14); g.beginPath(); g.moveTo(-14, -8); g.lineTo(-2, -11); g.lineTo(8, -7); g.moveTo(0, 14); g.lineTo(3, 2); line(g, INK, 1.6); g.restore(); g.restore(); } };
  X.def('o_clash', 80, 72, 40, 40, 1, (g) => { cliffs(g, 0, 2, 0.96); g.beginPath(); K.star(g, 0, -17, 15, 6.4, 8, 0.2); g.closePath(); inked(g, '#FFE98C', 3.6); water(g, -35, 35, 23, 8); g.beginPath(); for (const q of [[-35, -14, -28, -14], [-37, -4, -30, -4], [35, -14, 28, -14], [37, -4, 30, -4]]) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } line(g, INK, 5.2); line(g, CREAM, 2.4); }, NOP, { fit: 70 });
  const gust = (g, i, x, y, a, k) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); const d = X.SDEF && X.SDEF['o_wind' + i]; if (d) d.fn(g, X.pal(WIND[i]), 0); g.restore(); };
  X.def('o_fourw', 78, 78, 39, 39, 1, (g) => { for (let i = 0; i < 4; i++) { const a = -PI / 2 + i * PI / 2, q = [0, 2, 1, 3][i]; gust(g, q, cos(a) * 17 + cos(a + PI / 2) * 5, sin(a) * 17 + sin(a + PI / 2) * 5, a + 0.42, 0.74); } g.beginPath(); g.arc(0, 0, 6.6, 0, TAU); inked(g, WOOD_L, 3.6); g.beginPath(); g.moveTo(-3, 0); g.lineTo(3, 0); g.moveTo(0, -3); g.lineTo(0, 3); line(g, '#C23B3B', 2.2); }, NOP, { fit: 72 });
  const bag = (g, open) => { const b = () => { g.beginPath(); g.moveTo(-9, -6); g.bezierCurveTo(-27, 2, -25, 30, 0, 30); g.bezierCurveTo(25, 30, 27, 2, 9, -6); g.closePath(); }; b(); inked(g, '#B07A48', 4.6); g.save(); b(); g.clip(); g.fillStyle = '#8A5A30'; g.beginPath(); g.ellipse(9, 24, 24, 15, -0.3, 0, TAU); g.fill(); g.fillStyle = '#D6A468'; g.beginPath(); g.ellipse(-11, 8, 4.4, 8, 0.4, 0, TAU); g.fill(); g.restore(); g.beginPath(); if (open) { g.ellipse(0, -8, 13.6, 5, 0, 0, TAU); inked(g, '#D6A468', 4.4); g.beginPath(); g.ellipse(0, -8, 9.4, 2.9, 0, 0, TAU); g.fillStyle = '#3A2414'; g.fill(); } else { poly(g, [-6, -8, -12, -20, 0, -17, 12, -20, 6, -8]); inked(g, '#D6A468', 4.4); } const t = () => { g.beginPath(); g.moveTo(-10, -4); g.quadraticCurveTo(0, 0, 10, -4); g.lineTo(17, 3); }; t(); line(g, INK, 5.4); t(); line(g, '#E9E4F2', 2.8); };
  X.def('o_bag', 84, 82, 42, 46, 1, (g) => { gust(g, 0, -20, -23, -2.45, 0.66); gust(g, 1, 20, -22, -0.62, 0.62); gust(g, 3, 7, -30, -1.35, 0.6); gust(g, 2, -6, -28, -1.85, 0.6); bag(g, true); }, NOP, { fit: 72 });
  X.def('o_axes', 82, 66, 41, 40, 1, (g) => { for (const q of [[21, 9, 0.86], [-15, 24, 1.22]]) { g.save(); g.translate(q[0], q[1]); g.scale(q[2] * 0.86, q[2]); axe(g, 46); g.restore(); } g.beginPath(); poly(g, [-38, -5, 8, -23, 12, -15]); inked(g, '#FFE08A', 2.8); g.save(); g.translate(6, -19.5); g.rotate(-0.36); g.scale(1.08, 1.08); arrow(g); g.restore(); }, NOP, { fit: 72 });
  X.weaponIcon('quick_heads', ['o_heads', 0, 0, 74, 'A']); X.weaponIcon('nine_heads', ['o_nine', 0, 0, 72, 'A'], true); X.weaponIcon('far_bite', ['o_far', 0, 0, 78, 'B']);
  X.weaponIcon('free_chain', ['o_chain', 0, 0, 72, 'A']); X.weaponIcon('tide_chain', ['o_tide', 0, 0, 70, 'A'], true); X.weaponIcon('rock_and_chain', ['o_rockchain', 0, 0, 78, 'B']);
  X.weaponIcon('stone_anchor', ['o_ianchor', 0, 0, 74, 'A']); X.weaponIcon('iron_anchor', ['o_iiron', 0, 0, 72, 'A'], true); X.weaponIcon('symplegades', ['o_clash', 0, 0, 80, 'B']);
  X.weaponIcon('four_winds', ['o_fourw', 0, 0, 78, 'A']); X.weaponIcon('open_bag', ['o_bag', 0, 0, 76, 'A'], true); X.weaponIcon('through_the_axes', ['o_axes', 0, 0, 80, 'B']);
  if (X.hero) for (const q of [['scylla', '#2E7D74', 'quick_heads'], ['andromeda', '#23306E', 'free_chain'], ['jason', '#1E4A2A', 'stone_anchor'], ['odysseus', '#8A3B2E', 'four_winds']]) if (!(X.RUNNER_A || {})[q[0]]) X.hero(q[0], (X.BANNER || {})[q[0]] || q[1], q[2]);

  /* ---- ultimates and traits, in a box of 100 x 100 */
  const once = (T, id, row) => { if (T && !T[id]) T[id] = row; };
  once(X.ABIL, 'all_six', ['scylla', (g) => {   // six heads at once, out of dark water
    heads(g, [[42, 88, 13, 52, 10, 1], [58, 88, 87, 52, -10, 1], [44, 86, 22, 24, 9, 1], [56, 86, 78, 24, -9, 1], [48, 86, 42, 12, 5, 1, 0.9], [54, 90, 58, 44, -5, 1, 1.05]], 0.98); water(g, 4, 96, 84, 13);
  }]);
  once(X.ABIL, 'call_ketos', ['andromeda', (g) => {   // he comes out of the water with his mouth wide open, she only has to whistle
    const M = X.MOUNT && X.MOUNT.cetus; if (M) { g.save(); g.translate(6, -4); g.rotate(-0.2); g.scale(0.92, 0.92); g.translate(0, 12); clear(() => M[1](g)); g.restore(); } else { const b = () => { g.beginPath(); g.moveTo(94, 84); g.bezierCurveTo(98, 40, 70, 18, 38, 16); g.lineTo(6, 24); g.quadraticCurveTo(14, 38, 32, 40); g.lineTo(10, 52); g.quadraticCurveTo(24, 68, 44, 62); g.quadraticCurveTo(54, 72, 52, 88); g.closePath(); }; b(); inked(g, '#4E8F86', 7); g.beginPath(); g.arc(44, 27, 5.4, 0, TAU); inked(g, '#FFE27A', 3.6); g.beginPath(); for (let i = 0; i < 4; i++) poly(g, [12 + i * 6, 30 + i * 2, 18 + i * 6, 32 + i * 2, 14 + i * 6, 39 + i * 2]); inked(g, '#FFFFFF', 2.4); }
    water(g, 3, 97, 82, 15, 1); g.beginPath(); for (const q of [[14, 68, 4, -2.3], [27, 72, 3.2, -1.9], [84, 64, 4, -0.8], [92, 72, 3, -0.6]]) X.dropP(g, q[0], q[1], q[2], q[3]); inked(g, FOAM, 3.4);
  }]);
  once(X.ABIL, 'aboard_the_argo', ['jason', (g) => {   // she runs straight at you: two painted eyes, the ram, oars out on both sides, bare feet under her
    const sail = () => { g.beginPath(); g.moveTo(22, 6); g.lineTo(78, 6); g.quadraticCurveTo(83, 26, 76, 42); g.quadraticCurveTo(50, 50, 24, 42); g.quadraticCurveTo(17, 26, 22, 6); g.closePath(); }; g.beginPath(); g.moveTo(50, 2); g.lineTo(50, 60); line(g, INK, 9); line(g, WOOD, 5); sail(); inked(g, '#F6EEDA', 6); g.save(); sail(); g.clip(); g.fillStyle = '#4E9A62'; g.fillRect(30, 0, 9, 60); g.fillRect(61, 0, 9, 60); g.restore(); g.beginPath(); g.moveTo(17, 6); g.lineTo(83, 6); line(g, INK, 8); line(g, WOOD, 4.4);
    for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const x0 = 50 + sd * 20, y0 = 60, a = 0.12 + i * 0.36, x1 = 50 + sd * (47 - 3 * i), y1 = 50 + i * 14, mx = lerp(x0, x1, 0.62), my = lerp(y0, y1, 0.62); void a; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); line(g, INK, 6.6); line(g, '#C98F4E', 3.4); g.beginPath(); g.moveTo(mx, my); g.lineTo(x1, y1); line(g, INK, 11); line(g, '#E9C88E', 7); }
    for (const q of [[37, 84, 32, 95], [63, 84, 70, 93], [45, 86, 46, 97], [56, 86, 55, 97]]) { g.beginPath(); g.moveTo(q[0], q[1] - 8); g.lineTo(q[2], q[3] - 2); line(g, INK, 10.6); line(g, '#C98A5E', 6.4); g.beginPath(); g.ellipse(q[2] + (q[2] > 50 ? 1.6 : -1.6), q[3] - 1, 5, 3.2, 0, 0, TAU); inked(g, '#C98A5E', 3); }
    const hull = () => { g.beginPath(); g.moveTo(20, 48); g.quadraticCurveTo(34, 57, 50, 45); g.quadraticCurveTo(66, 57, 80, 48); g.bezierCurveTo(78, 68, 68, 82, 50, 90); g.bezierCurveTo(32, 82, 22, 68, 20, 48); g.closePath(); }; hull(); inked(g, '#3E3A52', 6.4); g.save(); hull(); g.clip(); g.fillStyle = '#2B2840'; g.fillRect(50, 30, 50, 70); g.beginPath(); g.moveTo(16, 56); g.quadraticCurveTo(34, 66, 50, 54); g.quadraticCurveTo(66, 66, 84, 56); line(g, '#C9553F', 4); g.restore(); g.beginPath(); g.moveTo(20, 48); g.quadraticCurveTo(34, 57, 50, 45); g.quadraticCurveTo(66, 57, 80, 48); line(g, INK, 8.6); line(g, '#D9A04E', 4.8);
    for (const sd of [-1, 1]) { const x = 50 + sd * 15; g.beginPath(); g.ellipse(x, 68, 8, 5.6, sd * -0.24, 0, TAU); inked(g, '#F6EEDA', 3.6); g.beginPath(); g.arc(x, 68, 3, 0, TAU); inked(g, '#3FA0C8', 1.8); } g.beginPath(); for (const v of [-8, 0, 8]) { g.moveTo(50 + v * 0.4, 78); g.lineTo(50 + v, 91); } line(g, INK, 7.4); line(g, '#F0BC5A', 4);
  }]);
  const ribbon = (g, x, y, k) => { for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + sd * 6 * k, y - 13 * k, x + sd * 18 * k, y - 11 * k, x + sd * 15 * k, y - 1 * k); g.quadraticCurveTo(x + sd * 8 * k, y + 5 * k, x, y); inked(g, '#D8432E', 3.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + sd * 9 * k, y + 14 * k); g.lineTo(x + sd * 4 * k, y + 13 * k); g.closePath(); inked(g, '#B02E22', 3); } g.beginPath(); g.arc(x, y, 3.6 * k, 0, TAU); inked(g, '#F06A4E', 3); };
  once(X.ABIL, 'gift_horse', ['odysseus', (g) => {   // a horse of planks on wheels, a bow round its neck, and two eyes behind the hatch
    g.beginPath(); g.moveTo(88, 40); g.quadraticCurveTo(99, 50, 93, 68); line(g, INK, 11); line(g, ROPE, 6.6); for (const x of [31, 44, 68, 80]) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 82); line(g, INK, 12); line(g, x === 44 || x === 80 ? WOOD_D : WOOD, 7.6); } g.beginPath(); g.rect(20, 80, 70, 7); inked(g, WOOD_D, 5); for (const x of [31, 79]) { g.beginPath(); g.arc(x, 90, 8, 0, TAU); inked(g, WOOD_L, 5); g.beginPath(); g.moveTo(x - 5, 90); g.lineTo(x + 5, 90); g.moveTo(x, 85); g.lineTo(x, 95); line(g, WOOD_D, 2.2); }
    const body = () => { g.beginPath(); g.moveTo(26, 64); g.lineTo(28, 40); g.lineTo(90, 37); g.quadraticCurveTo(95, 52, 88, 66); g.closePath(); }; const neck = () => { g.beginPath(); g.moveTo(26, 58); g.lineTo(23, 34); g.lineTo(6, 33); g.lineTo(3, 23); g.lineTo(26, 8); g.lineTo(27, 1); g.lineTo(34, 7); g.quadraticCurveTo(47, 18, 50, 42); g.closePath(); }; body(); inked(g, WOOD, 6); g.save(); body(); g.clip(); g.beginPath(); for (const y of [47, 56]) { g.moveTo(20, y); g.lineTo(98, y - 2); } g.moveTo(74, 36); g.lineTo(75, 70); line(g, WOOD_D, 2.4); g.restore(); neck(); inked(g, WOOD_L, 6); g.save(); neck(); g.clip(); g.beginPath(); g.moveTo(24, 22); g.lineTo(52, 32); g.moveTo(22, 40); g.lineTo(52, 44); g.moveTo(3, 28); g.lineTo(20, 27); line(g, WOOD, 2.6); g.restore(); g.beginPath(); for (let i = 0; i < 5; i++) { g.moveTo(33 + i * 4.4, 5 + i * 7); g.lineTo(41 + i * 3.6, 4 + i * 7.4); } line(g, INK, 7); line(g, '#F1E0B4', 3.8); g.beginPath(); g.arc(22, 19, 3.6, 0, TAU); inked(g, '#FFFFFF', 3); g.beginPath(); g.arc(21, 19.6, 1.4, 0, TAU); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(8, 28, 1.6, 0, TAU); g.fill();
    g.beginPath(); g.rect(54, 41, 17, 15); inked(g, '#2A1A12', 4); g.beginPath(); for (const x of [59, 66]) { g.moveTo(x + 2.6, 48); g.arc(x, 48, 2.6, 0, TAU); } g.fillStyle = '#FFF3C4'; g.fill(); g.beginPath(); for (const x of [59.6, 66.6]) { g.moveTo(x + 1, 48.4); g.arc(x, 48.4, 1, 0, TAU); } g.fillStyle = INK; g.fill(); ribbon(g, 37, 50, 0.86);
  }]);
  once(X.TRAIT, 'six_mouths', ['scylla', (g) => {   // six mouths in a ring, and one fish between them
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 - PI / 2; g.save(); g.translate(50 + cos(a) * 47, 50 + sin(a) * 47); g.rotate(a + PI); eel(g, -6, 0, 0.9, 6, 0, 1.24, 0, 1, i); g.restore(); }
    g.save(); g.translate(50, 50); g.rotate(-0.4); g.beginPath(); poly(g, [8, 0, 17, -8, 17, 8]); inked(g, '#F0A24E', 4); g.beginPath(); g.ellipse(0, 0, 12, 7.4, 0, 0, TAU); inked(g, '#F0A24E', 4.6); g.beginPath(); g.ellipse(0, 3, 9, 3, 0, 0, TAU); g.fillStyle = '#C8692A'; g.fill(); g.beginPath(); g.arc(-6, -1.4, 2.6, 0, TAU); inked(g, '#FFFFFF', 1.8); g.beginPath(); g.arc(-6.4, -1.2, 1, 0, TAU); g.fillStyle = INK; g.fill(); g.restore();
  }]);
  once(X.TRAIT, 'unchained', ['andromeda', (g) => {   // a cuff burst open, the last links fly
    g.beginPath(); K.star(g, 51, 45, 45, 27, 11, 0.1); g.closePath(); inked(g, '#FFE08A', 5); const ring = (d) => { g.save(); g.translate(50 + d * 11, 48); g.rotate(d * 0.46); const p = () => { g.beginPath(); g.arc(0, 0, 22, d > 0 ? -PI * 0.46 : PI * 0.54, d > 0 ? PI * 0.46 : PI * 1.46); }; p(); line(g, INK, 17); p(); line(g, IRON, 11); p(); g.save(); g.translate(-1.6, -2); line(g, IRON_L, 3); g.restore(); g.beginPath(); g.arc(cos(d > 0 ? 0 : PI) * 22, 0, 2.6, 0, TAU); inked(g, IRON_D, 2); g.restore(); }; ring(-1); ring(1);
    links(g, [[14, 80, 1.7], [30, 73, 1.7], [38, 78, 1.7]], 8.6, IRON); links(g, [[64, 82, 1.7], [82, 87, 1.7], [94, 80, 1.7]], 8.6, IRON); g.beginPath(); for (const q of [[50, 14, 50, 4], [40, 17, 34, 8], [60, 17, 66, 8]]) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } line(g, INK, 6.6); line(g, '#FFFFFF', 3.2);
  }]);
  const mate = (g, x, y, k, skin, hat, hair) => { g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.moveTo(-19, 34); g.quadraticCurveTo(-20, 12, 0, 12); g.quadraticCurveTo(20, 12, 19, 34); g.closePath(); inked(g, '#F1E6CC', 5); g.beginPath(); g.arc(0, 0, 14.4, 0, TAU); inked(g, skin, 5); if (hat === 0) { g.beginPath(); g.moveTo(-15.4, -3); g.quadraticCurveTo(-15, -21, 0, -21); g.quadraticCurveTo(15, -21, 15.4, -3); g.closePath(); inked(g, GOLD, 4.4); g.beginPath(); g.moveTo(-3, -20); g.quadraticCurveTo(6, -35, 18, -29); g.quadraticCurveTo(10, -25, 7, -18); g.closePath(); inked(g, '#C8432E', 3.6); } else { g.beginPath(); g.arc(0, -2.4, 15, PI * 0.96, PI * 2.04); g.closePath(); inked(g, hair, 4.4); g.beginPath(); g.moveTo(-15, -3.4); g.lineTo(15, -3.4); line(g, hat === 1 ? '#C8432E' : '#4E9A62', 4); } g.beginPath(); for (const v of [-5, 5]) { g.moveTo(v + 1.8, 2.4); g.arc(v, 2.4, 1.8, 0, TAU); } g.fillStyle = INK; g.fill(); g.beginPath(); g.moveTo(-5, 7.4); g.quadraticCurveTo(0, 12.4, 5, 7.4); line(g, INK, 2.2); g.restore(); };
  once(X.TRAIT, 'good_crew', ['jason', (g) => {   // three men and three oars
    for (const q of [[8, 92, 26, 6], [50, 96, 58, 2], [92, 92, 90, 10]]) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); line(g, INK, 8.4); line(g, '#C98F4E', 4.6); g.beginPath(); g.moveTo(lerp(q[0], q[2], 0.74), lerp(q[1], q[3], 0.74)); g.lineTo(q[2], q[3]); line(g, INK, 14.6); line(g, '#E9C88E', 9.4); } mate(g, 24, 50, 0.92, '#C98A5E', 1, '#6B3A1E'); mate(g, 78, 50, 0.92, '#8A5636', 2, '#1E1614'); mate(g, 51, 56, 1.12, '#E0A878', 0, '#B5672E');
    g.beginPath(); g.moveTo(3, 86); g.quadraticCurveTo(50, 76, 97, 86); g.lineTo(94, 99); g.quadraticCurveTo(50, 103, 6, 99); g.closePath(); inked(g, '#3E3A52', 6); g.beginPath(); g.moveTo(3, 86); g.quadraticCurveTo(50, 76, 97, 86); line(g, INK, 8.4); line(g, '#D9A04E', 4.6);
  }]);
  once(X.TRAIT, 'no_name', ['odysseus', (g) => {   // a name plate without a name; the man behind it is not there
    const cloak = () => { g.beginPath(); g.moveTo(16, 72); g.quadraticCurveTo(16, 8, 50, 6); g.quadraticCurveTo(84, 8, 84, 72); g.closePath(); }; cloak(); inked(g, '#7A5C9C', 6.6); g.save(); cloak(); g.clip(); g.fillStyle = '#5C437A'; g.beginPath(); g.ellipse(78, 60, 22, 50, 0.1, 0, TAU); g.fill(); g.restore(); g.beginPath(); g.ellipse(50, 39, 20.5, 23, 0, 0, TAU); inked(g, '#1F1630', 5); g.beginPath(); for (const x of [42, 58]) { g.moveTo(x + 4.4, 38); g.ellipse(x, 38, 4.4, 5.6, 0, 0, TAU); } g.fillStyle = '#FFF3C4'; g.fill(); g.beginPath(); for (const x of [43.4, 59.4]) { g.moveTo(x + 1.8, 39); g.arc(x, 39, 1.8, 0, TAU); } g.fillStyle = INK; g.fill();
    g.beginPath(); poly(g, [5, 60, 95, 57, 97, 88, 7, 92]); inked(g, WOOD_L, 6.4); g.beginPath(); poly(g, [12, 66, 88, 63.6, 89.6, 82, 13, 85.6]); g.fillStyle = '#F6EEDA'; g.fill(); line(g, WOOD_D, 2.4); g.setLineDash([9, 7]); g.beginPath(); g.moveTo(22, 76); g.lineTo(80, 74); line(g, '#9A8562', 5); g.setLineDash([]); for (const q of [[10, 64], [91, 61], [11.6, 87.6], [92.4, 84]]) { g.beginPath(); g.arc(q[0], q[1], 1.9, 0, TAU); g.fillStyle = INK; g.fill(); } for (const sd of [-1, 1]) { const x = 50 + sd * 32; g.beginPath(); g.ellipse(x, 58.6, 8, 6, 0, 0, TAU); inked(g, '#C98A5E', 4.4); }
  }]);

  /* ============================================================ in the hands of a hero whose own file is not there (the figures' own files come first) */
  { const A = K.ACT_OF, set = (k, v) => { if (!A[k]) A[k] = v; }; if (A) { set('quick_heads', ['cast', 'gaze']); set('nine_heads', A.quick_heads); set('far_bite', ['pulse', 'gaze']); set('free_chain', ['cast', 'gaze']); set('tide_chain', A.free_chain); set('rock_and_chain', ['pulse', 'gaze']); set('stone_anchor', ['throw', 'gaze']); set('iron_anchor', A.stone_anchor); set('symplegades', ['pulse', 'gaze']); set('four_winds', ['cast', 'gaze']); set('open_bag', A.four_winds); set('through_the_axes', ['cast', 'gaze']); } }

  /* ============================================================ Summon shows them. L 0 behind the figure, 1 before it; feet (0, 0), he is 72 high; e.u 0..1 since the blow (below 0: the wind-up), e.step 1, 2, 4 */
  const RV = K.RVFX; if (!RV) return;
  /** Scylla: with every blow heads shoot out behind her like a fan and snap: two, then four, at the last blow all six. */
  RV.neck_fan = (c, e, L) => {
    if (L) return; const n = e.u < 0 ? 0 : e.step === 4 ? 6 : e.step === 2 ? 4 : 2; if (!n) return; const u = e.u, out = eOut(clamp01(u / 0.24)) * (1 - ease((u - 0.72) / 0.28)); if (out < 0.04) return;
    for (let i = 0; i < n; i++) { const f = n === 1 ? 0 : i / (n - 1) * 2 - 1, a = -PI / 2 + f * 1.32, R = (54 + 12 * Math.abs(cos(i * 2.1))) * out, x = cos(a) * R * 0.98, y = -42 + sin(a) * R * 0.74 + 2.2 * sin(e.t * 9 + i * 2), op = u < 0.24 ? 1 : u < 0.36 ? 0 : u < 0.6 ? 0.8 * Math.abs(sin((u - 0.36) * 13 + i)) : 0.2; eel(c, f * 9, -30, 0.8, x, y, 0.62 + 0.2 * out, (f < 0 ? 1 : -1) * 11 * (1 - 0.3 * out), op, i); if (u > 0.24 && u < 0.4) { const v = (u - 0.24) / 0.16, q = 9 + 9 * v; c.save(); c.globalAlpha *= 1 - v; c.beginPath(); K.star(c, x + cos(a) * 16, y + sin(a) * 16, q, q * 0.4, 6, i); c.closePath(); inked(c, '#FFF0B8', 2.4); c.restore(); } }
  };
  /** Water jumps in a ring round the feet: small at each blow, a crown of it at the last. */
  RV.water_ring = (c, e, L) => {
    const T = e.t; if (!L) { c.beginPath(); for (let i = 0; i <= 24; i++) { const b = i / 24 * TAU, q = 1 + 0.05 * sin(b * 5 + T * 3); c[i ? 'lineTo' : 'moveTo'](cos(b) * 37 * q, sin(b) * 6.4 * q); } c.closePath(); inked(c, SEA, 4);   /* the box of the picture ends 11.9 below his feet */ c.save(); c.clip(); for (let i = 0; i < 3; i++) { const u = fr(T * 0.6 + i / 3), ga = c.globalAlpha; c.globalAlpha = ga * (1 - u); c.beginPath(); c.ellipse(0, 0, 5 + 32 * u, 1 + 5.6 * u, 0, 0, TAU); line(c, SEA_L, 2.2); c.globalAlpha = ga; } c.restore(); }
    if (e.u < 0 || e.u > 0.95) return; const big = e.step === 4, u = e.u / 0.95, n = big ? 13 : 9, h = big ? 34 : 17, D = []; for (let i = 0; i < n; i++) { const b = i / n * TAU + 0.2, z = sin(b); if ((z < 0) !== (L === 0)) continue; const d = 0.05 * Math.abs(sin(i * 2.7)), v = clamp01((u - d) / 0.8), H = 4 * v * (1 - v) * h * (0.7 + 0.5 * rnd(5, i)); if (v <= 0 || v >= 1) continue; const x = cos(b) * (31 + 13 * v), y = z * (5.4 + 0.9 * v) - 1.4, w = (big ? 5.4 : 4.2) * (1 - 0.4 * v); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.3 + cos(b) * 3, y - H * 0.5, x + cos(b) * 5 * v, y - H - 4); c.quadraticCurveTo(x + w * 0.4 + cos(b) * 3, y - H * 0.4, x + w, y); c.quadraticCurveTo(x, y + 3.4, x - w, y); c.closePath(); inked(c, i % 2 ? SEA_L : SEA, 3); D.push([x + cos(b) * (5 + 7 * v), y - H - 6 * (1 - v) - 2, (big ? 3 : 2.2) * (1 - 0.5 * v)]); } if (D.length) discs(c, D, FOAM, 2.4);
  };
  /** Andromeda: her chain runs round her in a screw, wider with each blow; at the last one it stands up like a cage and opens. */
  RV.chain_spiral = (c, e, L) => {
    const go = e.u < 0 ? 0.25 * e.w : e.step === 4 ? 1 : 0.62, fade = e.step === 4 && e.u > 0.7 ? 1 - seg(e.u, 0.72, 1) : 1, turn = e.t * 4.2 * (e.step === 2 ? -1 : 1), open = e.step === 4 && e.u > 0 ? eOut(e.u) : e.u > 0 ? 0.5 * sin(clamp01(e.u) * PI) : 0, n = 34, tall = 74 * go, S = [[]]; c.save(); c.globalAlpha *= fade;
    for (let i = 0; i <= n; i++) { const v = i / n, a = turn + v * 11, z = sin(a), R = 24 + 13 * open + 7 * sin(v * PI); if ((z >= 0) === (L === 1)) S[S.length - 1].push([cos(a) * R, 1 - v * tall + z * 7, 1 + 0.18 * z]); else if (S[S.length - 1].length) S.push([]); } for (const P of S) if (P.length > 1) links(c, P, 7.2, IRON); const a = turn + 11, z = sin(a); if ((z >= 0) === (L === 1)) { const R = 24 + 13 * open; cuff(c, cos(a) * R, 1 - tall + z * 7, a + (turn > 0 ? 1.6 : -1.6), 5.6, IRON); } c.restore();
  };
  /** The stars that were given her: they flash up round her head, one with each blow, at the last her whole picture in the sky. */
  RV.star_burst = (c, e, L) => {
    if (L || e.u < 0) return; const P = [[-46, -66], [-24, -92], [6, -84], [30, -100], [50, -70], [38, -40], [-44, -30]], n = e.step === 4 ? 7 : e.step === 2 ? 5 : 3, u = e.u, fade = 1 - seg(u, 0.76, 1); c.save(); c.globalAlpha *= fade; if (e.step === 4) { const v = eOut(clamp01((u - 0.12) / 0.4)) * 6; c.beginPath(); for (let i = 0; i < 6; i++) { const q = clamp01(v - i); if (q <= 0) break; c.moveTo(P[i][0], P[i][1]); c.lineTo(lerp(P[i][0], P[i + 1][0], q), lerp(P[i][1], P[i + 1][1], q)); } line(c, INK, 4); line(c, '#CFE0FF', 1.8); }
    for (let i = 0; i < n; i++) { const k = backOut((u - 0.05 * i) / 0.22) * (1 + 0.14 * sin(e.t * 11 + i * 2)); if (u < 0.05 * i) continue; const r = (6.4 + 3.4 * rnd(8, i)) * k; c.beginPath(); K.star(c, P[i][0], P[i][1], Math.max(0.1, r), Math.max(0.05, r * 0.4), i % 3 === 0 ? 8 : 5, e.t * 0.8 + i); c.closePath(); inked(c, i % 2 ? '#FFFFFF' : '#FFE27A', 3); } c.restore();
  };
  /** Jason: the fleece shines, rays turn behind him, golden flocks go up. */
  RV.fleece_shine = (c, e, L) => {
    const k = e.u < 0 ? 0.35 * e.w : 0.45 + 0.55 * sin(clamp01(e.u) * PI) * (e.step === 4 ? 1.25 : 1); if (!L) { const n = 11, far = (a, r) => { const y = sin(a) * r; return y > 47 ? r * 47 / y : r; }, R = 62 * k + 12; c.save(); c.translate(0, -44); c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU + e.t * 0.5, w = 0.13; c.moveTo(cos(a - w) * 16, sin(a - w) * 16); const r1 = far(a - w * 0.7, R * (i % 2 ? 0.8 : 1)), r2 = far(a + w * 0.7, R * (i % 2 ? 0.8 : 1)); c.lineTo(cos(a - w * 0.7) * r1, sin(a - w * 0.7) * r1); c.lineTo(cos(a + w * 0.7) * r2, sin(a + w * 0.7) * r2); c.lineTo(cos(a + w) * 16, sin(a + w) * 16); c.closePath(); } inked(c, '#FFD766', 3.2); c.beginPath(); c.arc(0, 0, 21 + 7 * k, 0, TAU); c.fillStyle = '#FFF0B0'; c.fill(); c.restore(); return; }
    for (let i = 0; i < 8; i++) { const v = fr(e.t * 0.62 + i / 8), a = i * 2.4 + e.t, x = cos(a) * (26 + 16 * v), y = -8 - 82 * v, r = (3 + 2.4 * rnd(9, i)) * sin(v * PI) * k; if (r < 0.7) continue; c.beginPath(); for (const q of [[-0.6, 0.2, 0.8], [0.6, 0.2, 0.8], [0, -0.5, 0.9]]) { c.moveTo(x + (q[0] + q[2]) * r, y + q[1] * r); c.arc(x + q[0] * r, y + q[1] * r, q[2] * r, 0, TAU); } inked(c, i % 3 ? '#F6C443' : '#FFF0B0', 2.4); c.fill(); }
  };
  /** Odysseus: the four winds run round him, each in its own shape, more of them with every cast. */
  RV.wind_spiral = (c, e, L) => {
    const go = e.u < 0 ? 0.3 * e.w : 0.4 + 0.6 * sin(clamp01(e.u * 1.05) * PI * 0.94), n = e.step >= 2 ? 8 : 4; for (let i = 0; i < n; i++) { const a = e.t * 3.4 + i / n * TAU, z = sin(a); if ((z < 0) !== (L === 0)) continue; const v = fr(e.t * 0.34 + i * 0.29), R = 27 + 14 * go, x = cos(a) * R, y = -8 - 70 * v + z * 9, k = Math.sqrt(go) * (0.35 + 0.65 * sin(clamp01(v * 1.06) * PI)) * Math.min(1, Math.min(v, 1 - v) * 8) * (0.8 + 0.14 * z); if (k < 0.08) continue; X.put(c, 'o_wind' + (i % 4), false, Math.floor(e.t * 15 + i) & 3, x, y, Math.atan2(cos(a) * 9 - 8, -sin(a) * R), k); }
  };
  /** Odysseus: at the last cast one arrow goes through a row of axe rings, from one side of the picture to the other. */
  RV.arrow_streak = (c, e, L) => {
    if (!e.last || e.u < 0) return; const sd = e.sd || 1, u = e.u, D = [-54, -30, 30, 54], fly = lerp(-90, 98, clamp01(u / 0.42)), y = -47, fade = 1 - seg(u, 0.74, 1); c.save(); c.globalAlpha *= fade; if (!L) { D.forEach((d, i) => { const up = backOut((u + 0.12 - 0.02 * i) / 0.14); if (up <= 0.02) return; const past = fly > d ? clamp01((fly - d) / 60) : 0; X.put(c, 'o_axe', false, 0, sd * d, 3, past > 0 && past < 1 ? 0.13 * sin(past * 16) * (1 - past) : 0, Math.max(0.05, up) * 1.06); }); }
    else if (u < 0.5) { const x = fly; c.save(); c.scale(sd, 1); c.beginPath(); poly(c, [x, y, x - 26, y - 5, x - 96, y, x - 26, y + 5]); inked(c, '#FFE08A', 2.8); c.translate(x - 8, y); c.scale(1.05, 1.05); arrow(c); c.restore(); }
    if (L) for (const d of D) { const v = (fly - d) / 60; if (v > 0 && v < 1) { c.save(); c.globalAlpha *= 1 - v; c.beginPath(); c.arc(sd * d, -38, 6 + 14 * v, 0, TAU); line(c, INK, 4.6); line(c, '#FFD766', 2.4); c.restore(); } } c.restore();
  };
  void L1; void PA;
})(window.G);
